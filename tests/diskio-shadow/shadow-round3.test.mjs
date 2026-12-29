import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const db = new PGlite();
let pass=0, fail=0;
const t=(name,cond)=>{ cond?pass++:fail++; console.log((cond?'PASS':'FAIL')+' '+name); };
const q=async(s)=> (await db.query(s)).rows;
await db.exec(`
create role anon; create role authenticated; create role service_role;
create table donations(id text primary key, sender text, recipient text, amount numeric, status text);
create table transactions(id text primary key, amount numeric);
create table wallet_transfers(id text primary key, amount numeric);
create table swap_transactions(id text primary key, amount numeric);
create table light_actions(id text primary key, points numeric);
create table unified_transactions_snapshot(source_table text, source_id text, id text, sender text, recipient text, amount numeric, status text);
create view v_unified_transactions_primary as
  select 'donations'::text source_table, id source_id, id, sender, recipient, amount, status from donations;
`);
const mig=(f)=>readFileSync(new URL('../../supabase/migrations/'+f, import.meta.url),'utf8');
await db.exec(mig('20261229223000_diskio_shadow_infrastructure_pr_a.sql'));
await db.exec(mig('20261229233000_diskio_shadow_round3_locks.sql'));
await db.exec(`select shadow_set_state('RUNNING');
  insert into donations values('d1','a','b',100,'confirmed');
  select process_stats_dirty_keys()`);
let st=(await q(`select * from shadow_reconcile_states()`))[0];
t('states clean MATCHED pass=true', Number(st.matched)===1 && st.pass===true);
// tamper unqueued -> INTEGRITY_MISMATCH, pass=false
await db.exec(`update stats_shadow_config set last_reconcile_at=null;
  update unified_transactions_snapshot set amount=999 where source_id='d1'`);
st=(await q(`select * from shadow_reconcile_states()`))[0];
t('tampered INTEGRITY_MISMATCH pass=false', Number(st.integrity_mismatch)===1 && st.pass===false);
// queued fresh diff -> PENDING, integrity 0 but pass still false (P0-R3-02)
await db.exec(`update stats_shadow_config set last_reconcile_at=null;
  select enqueue_stats_dirty('unified_source','donations:d1')`);
st=(await q(`select * from shadow_reconcile_states()`))[0];
t('pending blocks pass despite integrity=0',
  Number(st.pending)===1 && Number(st.integrity_mismatch)===0 && st.pass===false);
// stale queued diff -> RECHECK_REQUIRED
await db.exec(`update stats_shadow_config set last_reconcile_at=null;
  update stats_dirty_keys set enqueued_at=now()-interval '2 hours' where dirty_key='donations:d1'`);
st=(await q(`select * from shadow_reconcile_states()`))[0];
t('stale queued RECHECK_REQUIRED pass=false', Number(st.recheck_required)===1 && st.pass===false);
await db.exec(`select process_stats_dirty_keys()`);
// ABA: during worker, queue row deleted and recreated (version resets to 1,
// generation differs) -> new request must survive worker delete.
await db.exec(`
create function aba() returns trigger language plpgsql as $$ begin
  delete from stats_dirty_keys where dirty_key='donations:d2';
  perform enqueue_stats_dirty('unified_source','donations:d2');
  return new; end $$;
create trigger trg_aba after insert on unified_transactions_snapshot
  for each row when (new.source_id='d2') execute function aba();
insert into donations values('d2','a','b',5,'confirmed');
select process_stats_dirty_keys();`);
t('ABA delete+recreate during worker not lost',
  (await q(`select count(*)::int c from stats_dirty_keys where dirty_key='donations:d2'`))[0].c===1);
await db.exec(`drop trigger trg_aba on unified_transactions_snapshot; select process_stats_dirty_keys()`);
// kill switch semantics
await db.exec(`select shadow_set_state('PAUSED');
  insert into donations values('d3','a','b',1,'confirmed')`);
t('PAUSED capture continues, worker returns 0',
  (await q(`select process_stats_dirty_keys() n`))[0].n===0 &&
  (await q(`select count(*)::int c from stats_dirty_keys where dirty_key='donations:d3'`))[0].c===1);
await db.exec(`select shadow_set_state('EMERGENCY_STOP')`);
let cfg=(await q(`select worker_enabled, capture_enabled, shadow_trusted from stats_shadow_config`))[0];
t('EMERGENCY_STOP worker+capture off, untrusted',
  !cfg.worker_enabled && !cfg.capture_enabled && !cfg.shadow_trusted);
let bad=false; try{ await q(`select shadow_set_state('NOPE')`);}catch(e){ bad=true; }
t('unknown state rejected', bad);
// guardrail auto-pause on backlog age
await db.exec(`select shadow_set_state('RUNNING');
  update stats_dirty_keys set enqueued_at=now()-interval '2 hours'`);
let g=(await q(`select * from shadow_guardrail_check()`))[0];
t('guardrail auto-pauses stale backlog', g.ok===false && g.action==='AUTO_PAUSED_BACKLOG_LIMIT' &&
  (await q(`select worker_enabled from stats_shadow_config`))[0].worker_enabled===false);
// security on new functions
let sec=(await q(`select
  has_function_privilege('anon','public.shadow_set_state(text)','execute') a,
  has_function_privilege('authenticated','public.shadow_reconcile_states(integer)','execute') b,
  has_function_privilege('anon','public.shadow_guardrail_check()','execute') c`))[0];
t('new RPC denied anon+authenticated', !sec.a&&!sec.b&&!sec.c);
// rollback execution: drop round3 + PR A objects, source data untouched
await db.exec(`
drop function public.shadow_guardrail_check();
drop function public.shadow_set_state(text);
drop function public.shadow_reconcile_states(integer);
drop trigger trg_stats_dirty on donations;
drop trigger trg_stats_dirty on transactions;
drop trigger trg_stats_dirty on wallet_transfers;
drop trigger trg_stats_dirty on swap_transactions;
drop trigger trg_stats_dirty on light_actions;
drop function public.process_stats_dirty_keys(integer);
drop function public.shadow_backfill_enqueue(text, integer);
drop function public.shadow_reconcile_unified_snapshot();
drop function public.stats_dirty_backlog();
drop function public.shadow_kill_switch(boolean);
drop function public.trg_enqueue_stats_dirty();
drop function public.enqueue_stats_dirty(text, text);
drop table public.stats_dirty_keys;
drop table public.stats_shadow_backfill_state;
drop table public.stats_shadow_config;
drop sequence public.stats_dirty_generation_seq;`);
t('rollback removes shadow objects, source intact',
  (await q(`select count(*)::int c from donations`))[0].c>=3 &&
  (await q(`select to_regclass('public.stats_dirty_keys') is null ok`))[0].ok===true);
console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
