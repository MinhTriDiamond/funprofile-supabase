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
const supp = readFileSync(new URL('../../supabase/migrations/20261230103000_diskio_shadow_gate2b1a_supplementary.sql', import.meta.url), 'utf8');
const suppRollback = readFileSync(new URL('../../supabase/rollback/diskio_shadow_gate2b1a_rollback.sql', import.meta.url), 'utf8');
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
create table profiles(id text primary key, public_wallet_address text, wallet_address text, avatar_url text, display_name text);
insert into profiles values('p1','0xaaa','0xaaa','a.png','P1');
create table unified_transactions_snapshot(source_table text, source_id text, id text, sender text, recipient text, amount numeric, status text);
insert into unified_transactions_snapshot values('donations','live1','live1','a','b',777,'confirmed');
create view v_unified_transactions_primary as
  select 'donations'::text source_table, id source_id, id, sender, recipient, amount, status from donations;`);
// Full migration chain = single consolidated migration (R6-02)
await A.query(mig);
await A.query(supp);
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

// GATE 2B.1A: mismatch state guards + OLD/NEW keys
await A.query(`select shadow_set_state('PAUSED')`);
let blocked=false;
try{ await A.query(`select shadow_enqueue_mismatches()`); }catch(e){ blocked=/blocked in PAUSED/.test(e.message); }
t('mismatch repair blocked in PAUSED', blocked);
await A.query(`update unified_transactions_snapshot_shadow set source_table='transactions', source_id='oldkey' where source_id='late'`);
await A.query(`select shadow_set_state('DRAINING')`);
await A.query(`select shadow_enqueue_mismatches()`);
r=await A.query(`select count(*)::int c from stats_dirty_keys where (source_table='transactions' and source_id='oldkey') or (source_table='donations' and source_id='late')`);
t('mismatch enqueues BOTH old and new keys', r.rows[0].c===2);
await A.query(`select process_stats_dirty_keys(5000)`);
r=await A.query(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='oldkey'`);
t('old key row removed after repair, no residue', r.rows[0].c===0);
// Narrow profiles wallet trigger
await A.query(`update stats_shadow_config set shadow_trusted=true, resync_pending=false where id`);
await A.query(`update profiles set avatar_url='b.png', display_name='P2' where id='p1'`);
r=await A.query(`select shadow_trusted, resync_pending from stats_shadow_config where id`);
t('profile avatar/name change does NOT revoke trust', r.rows[0].shadow_trusted===true && r.rows[0].resync_pending===false);
await A.query(`update profiles set public_wallet_address='0xbbb' where id='p1'`);
r=await A.query(`select shadow_trusted, resync_pending from stats_shadow_config where id`);
t('profile wallet change revokes trust + resync pending', r.rows[0].shadow_trusted===false && r.rows[0].resync_pending===true);
// Canary wrapper: requires caller hard timeout <=60s
await A.query(`set statement_timeout='0'`);
blocked=false;
try{ await A.query(`select shadow_canary(25)`); }catch(e){ blocked=/statement_timeout/.test(e.message); }
t('canary rejects missing hard timeout', blocked);
await A.query(`insert into donations values('canary1','a','b',3,'confirmed')`);
await A.query(`begin; set local statement_timeout='60s'; select shadow_canary(25); commit;`);
r=await A.query(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='canary1'`);
t('canary batch<=25 under 60s hard timeout succeeds', r.rows[0].c===1);
// Hard timeout mechanism (1s stand-in for 60s): cancel, queue preserved, retry once
await A.query(`create function slow2() returns trigger language plpgsql as $$ begin perform pg_sleep(2); return new; end $$;
create trigger trg_slow2 after insert on unified_transactions_snapshot_shadow
  for each row when (new.source_id='slow2') execute function slow2();
insert into donations values('slow2','a','b',1,'confirmed')`);
let tmo=false;
try{ await A.query(`begin; set local statement_timeout='1s'; select shadow_canary(25); commit;`); }
catch(e){ tmo=/statement timeout|canceling/.test(e.message); await A.query('rollback'); }
r=await A.query(`select count(*)::int c from stats_dirty_keys where source_id='slow2'`);
let r2=await A.query(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='slow2'`);
t('hard timeout cancels, queue preserved, no partial shadow', tmo && r.rows[0].c===1 && r2.rows[0].c===0);
await A.query(`drop trigger trg_slow2 on unified_transactions_snapshot_shadow`);
await A.query(`begin; set local statement_timeout='60s'; select shadow_canary(25); commit;`);
r=await A.query(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='slow2'`);
t('retry after hard timeout exactly once', r.rows[0].c===1);
// Supplementary rollback clean, base objects intact
await A.query(suppRollback);
r=await A.query(`select to_regprocedure('public.shadow_canary(integer)') is null as gone,
  (select count(*)::int from pg_trigger where tgname='trg_shadow_profile_wallet_changed') as trg`);
t('supplementary rollback drops canary + profile trigger', r.rows[0].gone===true && r.rows[0].trg===0);
await A.query(`select shadow_set_state('PAUSED')`);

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
