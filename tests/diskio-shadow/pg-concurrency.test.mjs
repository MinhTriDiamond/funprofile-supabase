// Real PostgreSQL multi-connection tests (R6-07).
// SAFETY GUARD: refuses to run unless DATABASE_URL points at a disposable
// test database: host localhost/127.0.0.1 OR database name contains 'test',
// AND env DISKIO_TEST_DB_CONFIRM=disposable is set. Never production.
import pg from 'pg';
import { readFileSync } from 'node:fs';
const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL required (disposable test DB only)'); process.exit(2); }
let u; try { u = new URL(url); } catch { console.error('DATABASE_URL invalid'); process.exit(2); }
const hostOk = ['localhost','127.0.0.1','::1'].includes(u.hostname);
const nameOk = /test/i.test(u.pathname);
if (process.env.DISKIO_TEST_DB_CONFIRM !== 'disposable' || (!hostOk && !nameOk)) {
  console.error('REFUSING: set DISKIO_TEST_DB_CONFIRM=disposable and use a localhost or *test* database. Never production.');
  process.exit(2);
}
const mig = readFileSync(new URL('../../supabase/migrations/20261229213000_diskio_shadow_pr_a.sql', import.meta.url), 'utf8');
let pass=0, fail=0;
const t=(n,c)=>{ c?pass++:fail++; console.log((c?'PASS':'FAIL')+' '+n); };
const A=new pg.Client(url), B=new pg.Client(url);
await A.connect(); await B.connect();
await A.query(`
create role anon; create role authenticated; create role service_role;
create table donations(id text primary key, sender text, recipient text, amount numeric, status text);
create table transactions(id text primary key, amount numeric);
create table wallet_transfers(id text primary key, amount numeric);
create table swap_transactions(id text primary key, amount numeric);
create table light_actions(id text primary key, points numeric);
create table unified_transactions_snapshot(source_table text, source_id text, id text, sender text, recipient text, amount numeric, status text);
insert into unified_transactions_snapshot values('donations','live1','live1','a','b',777,'confirmed');
create view v_unified_transactions_primary as
  select 'donations'::text source_table, id source_id, id, sender, recipient, amount, status from donations;`);
// Full migration chain = single consolidated migration (R6-02)
await A.query(mig);
await A.query(`select shadow_set_state('RUNNING')`);
// Late commit: B tx open, A worker runs, B commits, worker again
await B.query('begin');
await B.query(`insert into donations values('late','a','b',10,'confirmed')`);
await A.query(`select process_stats_dirty_keys()`);
await B.query('commit');
await A.query(`select process_stats_dirty_keys()`);
let r=await A.query(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='late'`);
t('late commit not lost (shadow)', r.rows[0].c===1);
// Concurrent same-key updates: shadow must equal exact final source truth
await Promise.all([
  A.query(`update donations set amount=11 where id='late'`),
  B.query(`update donations set amount=12 where id='late'`)]);
await A.query(`select process_stats_dirty_keys()`);
const truth=await A.query(`select amount::float8 a from donations where id='late'`);
r=await A.query(`select amount::float8 a from unified_transactions_snapshot_shadow where source_id='late'`);
t('concurrent same-key shadow equals exact source truth', r.rows[0].a===truth.rows[0].a);
// Two workers simultaneous: advisory lock, no duplicates
await A.query(`insert into donations select 'w'||g,'a','b',g,'confirmed' from generate_series(1,50) g`);
await Promise.all([A.query(`select process_stats_dirty_keys()`), B.query(`select process_stats_dirty_keys()`)]);
await A.query(`select process_stats_dirty_keys()`);
r=await A.query(`select count(*)::int c, count(distinct source_id)::int d from unified_transactions_snapshot_shadow`);
t('two workers no duplicates', r.rows[0].c===r.rows[0].d && r.rows[0].c>=51);
// ABA multi-connection (R7-03 lock-safe orchestration): queue drained first
// so worker claim is deterministic; B runs WITHOUT awaiting (barrier), A
// commits after a fixed delay, every connection has lock/statement timeouts
// so a lock wait can never hang the suite indefinitely.
const withTimeout=(p,ms,label)=>Promise.race([p,
  new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout: '+label)),ms))]);
await A.query(`set lock_timeout='5s'; set statement_timeout='15s'`);
await B.query(`set lock_timeout='5s'; set statement_timeout='15s'`);
await A.query(`select process_stats_dirty_keys(5000)`);
await A.query(`insert into donations values('aba','a','b',1,'confirmed')`);
await A.query('begin');
await A.query(`select process_stats_dirty_keys(1)`); // claims+deletes aba queue row, uncommitted
const bWork=(async()=>{
  await B.query(`delete from stats_dirty_keys where source_id='aba'`);
  await B.query(`update donations set amount=99 where id='aba'`); // recreates queue row, new generation
})();
await new Promise(res=>setTimeout(res,300)); // barrier: let B reach the lock wait
await A.query('commit');                     // release before awaiting B
await withTimeout(bWork,10000,'ABA B delete+update');
await A.query(`select process_stats_dirty_keys(5000)`);
r=await A.query(`select amount::float8 a from unified_transactions_snapshot_shadow where source_id='aba'`);
t('ABA delete+recreate not lost, exact truth 99', r.rows[0]?.a===99);
// Concurrent backfill + new rows
await A.query(`select shadow_begin_resync()`);
await Promise.all([
  (async()=>{ let n; do{ n=(await A.query(`select shadow_backfill_enqueue('donations',10) n`)).rows[0].n; }while(n>0); })(),
  B.query(`insert into donations values('bfnew','a','b',5,'confirmed')`)]);
await A.query(`select process_stats_dirty_keys(5000)`);
r=await A.query(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='bfnew'`);
t('concurrent backfill captures new row', r.rows[0].c===1);
// Caller statement_timeout: set before call, slow trigger, queue survives
await A.query(`create function slow() returns trigger language plpgsql as $$ begin perform pg_sleep(2); return new; end $$;
create trigger trg_slow after insert on unified_transactions_snapshot_shadow
  for each row when (new.source_id='slow1') execute function slow();
insert into donations values('slow1','a','b',1,'confirmed')`);
let timedOut=false;
try {
  await A.query(`set statement_timeout='1000ms'`);
  await A.query(`select process_stats_dirty_keys()`);
} catch(e) { timedOut=/statement timeout|canceling/.test(e.message); }
await A.query(`set statement_timeout='0'`);
r=await A.query(`select count(*)::int c from stats_dirty_keys where source_id='slow1'`);
t('caller timeout aborts, queue survives', timedOut && r.rows[0].c===1);
await A.query(`drop trigger trg_slow on unified_transactions_snapshot_shadow;
  select process_stats_dirty_keys(5000)`);
r=await A.query(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='slow1'`);
t('retry after timeout exactly once', r.rows[0].c===1);
// Rollback leaves nothing
await B.query('begin');
await B.query(`insert into donations values('rb','a','b',1,'confirmed')`);
await B.query('rollback');
r=await A.query(`select count(*)::int c from stats_dirty_keys where source_id='rb'`);
t('rollback no queue row', r.rows[0].c===0);
// Live snapshot never written (R6-01)
r=await A.query(`select count(*)::int c, coalesce(sum(amount),0)::float8 s from unified_transactions_snapshot`);
t('live snapshot untouched whole suite', r.rows[0].c===1 && r.rows[0].s===777);
try{ const {execFileSync}=await import('node:child_process');
  execFileSync(process.execPath,[new URL('./schema-compat-30col.test.mjs',import.meta.url).pathname],{stdio:'inherit'});
  t('schema-compat 30col + rollback suite',true);
}catch(e){ t('schema-compat 30col + rollback suite',false); }
console.log(`TOTAL ${pass} pass ${fail} fail`);
await A.end(); await B.end();
process.exit(fail?1:0);
