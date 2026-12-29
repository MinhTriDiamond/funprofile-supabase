import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const db = new PGlite();
let pass=0, fail=0;
const t=(n,c)=>{ c?pass++:fail++; console.log((c?'PASS':'FAIL')+' '+n); };
const q=async(s)=>(await db.query(s)).rows;
await db.exec(`
create role anon; create role authenticated; create role service_role;
create table donations(id text primary key, sender text, recipient text, amount numeric, status text);
create table transactions(id text primary key, amount numeric);
create table wallet_transfers(id text primary key, amount numeric);
create table swap_transactions(id text primary key, amount numeric);
create table light_actions(id text primary key, points numeric);
create table unified_transactions_snapshot(source_table text, source_id text, id text, sender text, recipient text, amount numeric, status text);
create view v_unified_transactions_primary as
  select 'donations'::text source_table, id source_id, id, sender, recipient, amount, status from donations;`);
const mig=f=>readFileSync(new URL('../../supabase/migrations/'+f, import.meta.url),'utf8');
await db.exec(mig('20261229223000_diskio_shadow_infrastructure_pr_a.sql'));
await db.exec(mig('20261229233000_diskio_shadow_round3_locks.sql'));
await db.exec(mig('20261229234000_diskio_shadow_round4_locks.sql'));
await db.exec(`select shadow_set_state('RUNNING');
  insert into donations select 'd'||g,'a','b',g,'confirmed' from generate_series(1,120) g;
  update stats_shadow_config set draining_batch=50;
  update stats_dirty_keys set enqueued_at=now()-interval '2 hours'`);
let g=(await q(`select * from shadow_guardrail_check()`))[0];
let cfg=(await q(`select shadow_state, worker_enabled from stats_shadow_config`))[0];
t('high backlog -> DRAINING alert, worker NOT paused (no self-lock)',
  g.action==='DRAINING_BACKLOG_ALERT' && cfg.shadow_state==='DRAINING' && cfg.worker_enabled===true);
let n=(await q(`select process_stats_dirty_keys() n`))[0].n;
t('DRAINING caps batch at 50 oldest-first', n===50);
await db.exec(`select process_stats_dirty_keys(); select process_stats_dirty_keys()`);
t('backlog fully drained by worker', (await q(`select count(*)::int c from stats_dirty_keys`))[0].c===0);
g=(await q(`select * from shadow_guardrail_check()`))[0];
cfg=(await q(`select shadow_state from stats_shadow_config`))[0];
t('recovery DRAINING -> RUNNING when within limits', g.ok===true && cfg.shadow_state==='RUNNING');
// resource emergency is the only auto-stop
g=(await q(`select * from shadow_guardrail_check(true)`))[0];
cfg=(await q(`select shadow_state, worker_enabled, shadow_trusted from stats_shadow_config`))[0];
t('resource emergency -> EMERGENCY_STOP untrusted',
  g.action==='EMERGENCY_STOP_RESOURCE' && cfg.shadow_state==='EMERGENCY_STOP' && !cfg.worker_enabled && !cfg.shadow_trusted);
// timeout proof: config timeout aborts worker txn, queue survives, no partial snapshot
await db.exec(`select shadow_set_state('RUNNING');
  update stats_shadow_config set max_worker_seconds=1, shadow_trusted=true;
  insert into donations values('slow1','a','b',1,'confirmed');
  create function slow() returns trigger language plpgsql as $$ begin perform pg_sleep(2); return new; end $$;
  create trigger trg_slow after insert on unified_transactions_snapshot
    for each row when (new.source_id='slow1') execute function slow();`);
let timedOut=false;
try{ await q(`select process_stats_dirty_keys()`); }catch(e){ timedOut=/timeout|deadline/i.test(e.message); }
t('worker statement_timeout fires on real call', timedOut);
t('timeout rollback: queue row survives, no partial snapshot',
  (await q(`select count(*)::int c from stats_dirty_keys where dirty_key='donations:slow1'`))[0].c===1 &&
  (await q(`select count(*)::int c from unified_transactions_snapshot where source_id='slow1'`))[0].c===0);
await db.exec(`drop trigger trg_slow on unified_transactions_snapshot;
  update stats_shadow_config set max_worker_seconds=60;
  select process_stats_dirty_keys()`);
t('retry after timeout succeeds exactly once',
  (await q(`select count(*)::int c from unified_transactions_snapshot where source_id='slow1'`))[0].c===1);
let sec=(await q(`select has_function_privilege('anon','public.shadow_guardrail_check(boolean)','execute') a`))[0];
t('guardrail RPC denied anon', !sec.a);
console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
