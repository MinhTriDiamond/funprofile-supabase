import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const db = new PGlite();
let pass=0, fail=0;
const t=(name,cond)=>{ cond?pass++:fail++; console.log((cond?'PASS':'FAIL')+' '+name); };
const q=async(s)=>(await db.query(s)).rows;
const mig=readFileSync(new URL('../../supabase/migrations/20261229213000_diskio_shadow_pr_a.sql',import.meta.url),'utf8');
await db.exec(`
create role anon; create role authenticated; create role service_role;
create table donations(id text primary key, sender text, recipient text, amount numeric, status text);
create table transactions(id text primary key, amount numeric);
create table wallet_transfers(id text primary key, amount numeric);
create table swap_transactions(id text primary key, amount numeric);
create table light_actions(id text primary key, points numeric);
create table unified_transactions_snapshot(source_table text, source_id text, id text, sender text, recipient text, amount numeric, status text);
insert into unified_transactions_snapshot values('donations','live1','live1','a','b',777,'confirmed');
create view v_unified_transactions_primary as
  select 'donations'::text source_table, id source_id, id, sender, recipient, amount, status from donations;
`);
// R6-02 full chain = single consolidated migration applies cleanly
await db.exec(mig);
t('consolidated migration applies cleanly', true);
t('shadow table exists independent', (await q(`select to_regclass('public.unified_transactions_snapshot_shadow') r`))[0].r!==null);
// default PAUSED: capture on, worker off
await db.exec(`insert into donations values('d1','a','b',100,'confirmed')`);
t('capture enqueues structured key', (await q(`select count(*)::int c from stats_dirty_keys where source_table='donations' and source_id='d1'`))[0].c===1);
t('worker off in PAUSED', (await q(`select process_stats_dirty_keys() n`))[0].n===0);
await db.exec(`select shadow_set_state('RUNNING')`);
t('worker processes into shadow', (await q(`select process_stats_dirty_keys() n`))[0].n===1 &&
  (await q(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='d1'`))[0].c===1);
// R6-01 live snapshot untouched
let live=(await q(`select count(*)::int c, coalesce(sum(amount),0)::float8 s from unified_transactions_snapshot`))[0];
t('R6-01 live snapshot untouched by worker', live.c===1 && live.s===777);
await db.exec(`update donations set sender='x',recipient='y',amount=50,status='invalid' where id='d1';
  select process_stats_dirty_keys()`);
let r=(await q(`select sender,recipient,amount::float8 amount,status from unified_transactions_snapshot_shadow where source_id='d1'`))[0];
t('update OLD/NEW reflected in shadow', r.sender==='x'&&r.recipient==='y'&&r.amount===50&&r.status==='invalid');
live=(await q(`select count(*)::int c from unified_transactions_snapshot`))[0];
t('live still untouched after update', live.c===1);
// R6-04 first_enqueued_at preserved, last_changed_at moves
await db.exec(`insert into donations values('d2','a','b',1,'confirmed');
  update stats_dirty_keys set first_enqueued_at=now()-interval '20 minutes', last_changed_at=now()-interval '20 minutes' where source_id='d2';
  update donations set amount=2 where id='d2'`);
r=(await q(`select extract(epoch from now()-first_enqueued_at)::int age,
  extract(epoch from now()-last_changed_at)::int changed, version::int v
  from stats_dirty_keys where source_id='d2'`))[0];
t('R6-04 first_enqueued_at preserved, last_changed_at updated', r.age>1000 && r.changed<60 && r.v>=2);
await db.exec(`select process_stats_dirty_keys()`);
// delete removes shadow row only
await db.exec(`delete from donations where id='d1'; select process_stats_dirty_keys()`);
t('delete removes shadow row', (await q(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='d1'`))[0].c===0);
// rollback + worker crash keep queue
await db.exec(`begin; insert into donations values('rb','a','b',1,'confirmed'); rollback;`);
t('rollback leaves no queue row', (await q(`select count(*)::int c from stats_dirty_keys where source_id='rb'`))[0].c===0);
await db.exec(`insert into donations values('d3','a','b',2,'confirmed')`);
try{ await db.transaction(async(tx)=>{ await tx.query(`select process_stats_dirty_keys()`); throw new Error('crash'); }); }catch(e){}
t('worker rollback keeps queue, shadow unchanged',
  (await q(`select count(*)::int c from stats_dirty_keys where source_id='d3'`))[0].c===1 &&
  (await q(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='d3'`))[0].c===0);
await db.exec(`select process_stats_dirty_keys()`);
// mid-processing change survives (version guard) + ABA generation
await db.exec(`
create function bump() returns trigger language plpgsql as $$ begin
  perform enqueue_stats_dirty('unified_source','donations','d4'); return new; end $$;
create trigger trg_bump after insert on unified_transactions_snapshot_shadow
  for each row when (new.source_id='d4') execute function bump();
insert into donations values('d4','a','b',3,'confirmed');
select process_stats_dirty_keys();`);
t('change during processing not lost', (await q(`select count(*)::int c from stats_dirty_keys where source_id='d4'`))[0].c===1);
await db.exec(`drop trigger trg_bump on unified_transactions_snapshot_shadow; select process_stats_dirty_keys()`);
// R6-05 unified kill switch: CAPTURE_DISABLED stops worker+capture, gap set
await db.exec(`select shadow_set_state('CAPTURE_DISABLED');
  insert into donations values('d5','a','b',5,'confirmed')`);
r=(await q(`select shadow_state,worker_enabled,capture_enabled,capture_gap,shadow_trusted from stats_shadow_config`))[0];
t('R6-05 CAPTURE_DISABLED: worker off, capture off, gap, untrusted',
  r.shadow_state==='CAPTURE_DISABLED'&&!r.worker_enabled&&!r.capture_enabled&&r.capture_gap&&!r.shadow_trusted);
t('no queue row while capture disabled', (await q(`select count(*)::int c from stats_dirty_keys where source_id='d5'`))[0].c===0);
let bfBlocked=false;
try{ await q(`select shadow_backfill_enqueue('donations',10)`);}catch(e){ bfBlocked=/requires RUNNING/.test(e.message); }
t('backfill blocked outside RUNNING/DRAINING', bfBlocked);
// RUNNING does not restore trust
await db.exec(`select shadow_set_state('RUNNING')`);
r=(await q(`select shadow_trusted,capture_gap from stats_shadow_config`))[0];
t('RUNNING alone does not restore trust', !r.shadow_trusted && r.capture_gap);
// reconcile cannot PASS with capture gap / incomplete backfill (R6-03)
await db.exec(`select process_stats_dirty_keys()`);
let rec=(await q(`select * from shadow_reconcile_states()`))[0];
t('R6-03 no PASS with capture gap', rec.pass===false && rec.capture_gap===true);
await db.exec(`update stats_shadow_config set last_reconcile_at=null; select shadow_begin_resync()`);
// backfill all source tables to done
for(const tbl of ['donations','transactions','wallet_transfers','swap_transactions','light_actions']){
  let n; do{ n=(await q(`select shadow_backfill_enqueue('${tbl}',100) n`))[0].n; }while(n>0);
}
await db.exec(`select process_stats_dirty_keys(5000)`);
rec=(await q(`select * from shadow_reconcile_states()`))[0];
t('R6-03 PASS after resync+backfill+clean reconcile',
  rec.pass===true && rec.backfill_complete===true && Number(rec.integrity_mismatch)===0 &&
  Number(rec.pending)===0 && Number(rec.duplicate_rows)===0 && rec.shadow_trusted===true);
// duplicate shadow row blocks PASS
await db.exec(`update stats_shadow_config set last_reconcile_at=null;
  insert into unified_transactions_snapshot_shadow select * from unified_transactions_snapshot_shadow where source_id='d2'`);
rec=(await q(`select * from shadow_reconcile_states()`))[0];
t('R6-03 duplicate row blocks PASS', rec.pass===false && Number(rec.duplicate_rows)>=1);
t('R7-01 duplicate mismatch revokes shadow_trusted', rec.shadow_trusted===false);
await db.exec(`delete from unified_transactions_snapshot_shadow where ctid in
  (select ctid from unified_transactions_snapshot_shadow where source_id='d2' limit 1);
  update stats_shadow_config set last_reconcile_at=null`);
// tampered unqueued row = integrity mismatch, no PASS
await db.exec(`update unified_transactions_snapshot_shadow set amount=999 where source_id='d2'`);
rec=(await q(`select * from shadow_reconcile_states()`))[0];
t('tampered row integrity mismatch no PASS', rec.pass===false && Number(rec.integrity_mismatch)>=1 && rec.shadow_trusted===false);
await db.exec(`update stats_shadow_config set last_reconcile_at=null;
  select enqueue_stats_dirty('unified_source','donations','d2')`);
rec=(await q(`select * from shadow_reconcile_states()`))[0];
t('queued diff is pending, still no PASS', rec.pass===false && Number(rec.pending)>=1);
await db.exec(`select process_stats_dirty_keys(); update stats_shadow_config set last_reconcile_at=null`);
rec=(await q(`select * from shadow_reconcile_states()`))[0];
t('clean again PASS', rec.pass===true);
// rate limit
let rl=false; try{ await q(`select * from shadow_reconcile_states()`);}catch(e){ rl=/rate limited/.test(e.message); }
t('reconcile rate limited', rl);
// EMERGENCY_STOP blocks reconcile + worker
await db.exec(`select shadow_set_state('EMERGENCY_STOP'); update stats_shadow_config set last_reconcile_at=null`);
let em=false; try{ await q(`select * from shadow_reconcile_states()`);}catch(e){ em=/EMERGENCY_STOP/.test(e.message); }
t('EMERGENCY_STOP blocks reconcile', em && (await q(`select process_stats_dirty_keys() n`))[0].n===0);
await db.exec(`select shadow_set_state('RUNNING'); select shadow_begin_resync()`);
// R7-02 Delete During Capture Gap -> Resync -> No Orphan Shadow Rows
await db.exec(`insert into donations values('orphan1','a','b',42,'confirmed');
  select process_stats_dirty_keys()`);
t('orphan setup shadow row present', (await q(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='orphan1'`))[0].c===1);
await db.exec(`select shadow_set_state('CAPTURE_DISABLED');
  delete from donations where id='orphan1';
  select shadow_set_state('RUNNING')`);
t('delete during capture gap leaves orphan shadow row',
  (await q(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='orphan1'`))[0].c===1 &&
  (await q(`select capture_gap from stats_shadow_config`))[0].capture_gap===true);
await db.exec(`update stats_shadow_config set last_reconcile_at=null; select shadow_begin_resync()`);
r=(await q(`select capture_gap,resync_pending,shadow_trusted from stats_shadow_config`))[0];
t('R7-02 begin_resync keeps capture_gap until passing reconcile',
  r.capture_gap===true && r.resync_pending===true && !r.shadow_trusted);
t('R7-02 orphan key enqueued by resync',
  (await q(`select count(*)::int c from stats_dirty_keys where source_id='orphan1'`))[0].c===1);
for(const tbl of ['donations','transactions','wallet_transfers','swap_transactions','light_actions']){
  let n; do{ n=(await q(`select shadow_backfill_enqueue('${tbl}',100) n`))[0].n; }while(n>0);
}
await db.exec(`select process_stats_dirty_keys(5000)`);
t('R7-02 orphan shadow row deleted after resync drain',
  (await q(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='orphan1'`))[0].c===0);
rec=(await q(`select * from shadow_reconcile_states()`))[0];
t('R7-02 passing reconcile clears gap, restores trust',
  rec.pass===true && rec.capture_gap===false && rec.shadow_trusted===true);
// DRAINING guardrail: backlog -> DRAINING, drains, recovers
await db.exec(`insert into donations select 'g'||x,'a','b',x,'confirmed' from generate_series(1,120) x;
  update stats_shadow_config set max_backlog_keys=10`);
let g=(await q(`select * from shadow_guardrail_check(false)`))[0];
t('backlog -> DRAINING not pause', g.action==='DRAINING_BACKLOG_ALERT' &&
  (await q(`select shadow_state from stats_shadow_config`))[0].shadow_state==='DRAINING');
let drained=0; for(let i=0;i<10;i++){ drained+=(await q(`select process_stats_dirty_keys() n`))[0].n; }
t('DRAINING drains backlog in capped batches', drained>=120 &&
  (await q(`select count(*)::int c from stats_dirty_keys`))[0].c===0);
await db.exec(`update stats_shadow_config set max_backlog_keys=50000`);
g=(await q(`select * from shadow_guardrail_check(false)`))[0];
t('guardrail recovers DRAINING -> RUNNING', g.action==='OK' &&
  (await q(`select shadow_state from stats_shadow_config`))[0].shadow_state==='RUNNING');
// deadline backstop: slow trigger aborts, queue survives, retry exact once
await db.exec(`update stats_shadow_config set max_worker_seconds=1;
create function slow() returns trigger language plpgsql as $$ begin perform pg_sleep(2); return new; end $$;
create trigger trg_slow after insert on unified_transactions_snapshot_shadow
  for each row when (new.source_id='slow1') execute function slow();
insert into donations values('slow1','a','b',1,'confirmed')`);
let aborted=false; try{ await q(`select process_stats_dirty_keys()`);}catch(e){ aborted=/deadline/.test(e.message); }
t('deadline aborts worker, queue survives, no partial shadow', aborted &&
  (await q(`select count(*)::int c from stats_dirty_keys where source_id='slow1'`))[0].c===1 &&
  (await q(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='slow1'`))[0].c===0);
await db.exec(`drop trigger trg_slow on unified_transactions_snapshot_shadow;
  update stats_shadow_config set max_worker_seconds=60; select process_stats_dirty_keys()`);
t('retry succeeds exactly once', (await q(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id='slow1'`))[0].c===1);

// FINAL-04 guardrail never overrides operator PAUSED / EMERGENCY_STOP
await db.exec(`select shadow_set_state('PAUSED');
  insert into donations select 'f'||x,'a','b',x,'confirmed' from generate_series(1,20) x;
  update stats_shadow_config set max_backlog_keys=5`);
g=(await q(`select * from shadow_guardrail_check(false)`))[0];
t('FINAL-04 guardrail preserves PAUSED under backlog', g.action==='OPERATOR_STATE_PRESERVED_PAUSED' &&
  (await q(`select shadow_state from stats_shadow_config`))[0].shadow_state==='PAUSED');
g=(await q(`select * from shadow_guardrail_check(true)`))[0];
t('FINAL-04 resource emergency does not override PAUSED', g.action==='OPERATOR_STATE_PRESERVED_PAUSED' &&
  (await q(`select shadow_state from stats_shadow_config`))[0].shadow_state==='PAUSED');
await db.exec(`select shadow_set_state('EMERGENCY_STOP')`);
g=(await q(`select * from shadow_guardrail_check(false)`))[0];
t('FINAL-04 guardrail preserves EMERGENCY_STOP', g.action==='OPERATOR_STATE_PRESERVED_EMERGENCY_STOP' &&
  (await q(`select shadow_state from stats_shadow_config`))[0].shadow_state==='EMERGENCY_STOP');
// FINAL-02 resync requires capture; toggle-off mid-resync invalidates it
let rsBlocked=false; try{ await q(`select shadow_begin_resync()`);}catch(e){ rsBlocked=/requires capture/.test(e.message); }
t('FINAL-02 resync blocked while capture disabled', rsBlocked);
await db.exec(`select shadow_set_state('RUNNING'); select shadow_begin_resync()`);
t('FINAL-02 resync pending after begin', (await q(`select resync_pending from stats_shadow_config`))[0].resync_pending===true);
await db.exec(`select shadow_set_state('CAPTURE_DISABLED')`);
r=(await q(`select resync_pending,capture_gap from stats_shadow_config`))[0];
t('FINAL-02 capture toggle-off invalidates in-flight resync', r.resync_pending===false && r.capture_gap===true);
await db.exec(`select shadow_set_state('RUNNING'); select shadow_begin_resync()`);
// FINAL-03 duplicate orphan rows sharing a key: resync UPSERT must not error
await db.exec(`insert into unified_transactions_snapshot_shadow
  select 'donations','duporphan','duporphan','a','b',1,'confirmed' from generate_series(1,3)`);
let dupOk=true; try{ await q(`select shadow_begin_resync()`);}catch(e){ dupOk=false; console.log(e.message); }
t('FINAL-03 duplicate orphan keys deduped before UPSERT', dupOk &&
  (await q(`select count(*)::int c from stats_dirty_keys where source_id='duporphan'`))[0].c===1);
// FINAL-05 orphan scan cost: 5000 orphan rows, resync enqueues distinct keys
await db.exec(`insert into unified_transactions_snapshot_shadow
  select 'donations','bulk'||x,'bulk'||x,'a','b',1,'confirmed' from generate_series(1,5000) x`);
let t0=Date.now(); await db.exec(`select shadow_begin_resync()`);
let scanMs=Date.now()-t0;
console.log('FINAL-05 orphan scan 5000 rows ms='+scanMs);
t('FINAL-05 orphan scan enqueues 5000 distinct keys', scanMs<30000 &&
  (await q(`select count(*)::int c from stats_dirty_keys where source_id like 'bulk%'`))[0].c===5000);
// drain everything, backfill, reconcile PASS (also FINAL-01 inline bf check)
for(const tbl of ['donations','transactions','wallet_transfers','swap_transactions','light_actions']){
  let n; do{ n=(await q(`select shadow_backfill_enqueue('${tbl}',1000) n`))[0].n; }while(n>0);
}
let proc=0; do{ proc=(await q(`select process_stats_dirty_keys(5000) n`))[0].n; }while(proc>0);
await db.exec(`update stats_shadow_config set max_backlog_keys=50000, last_reconcile_at=null`);
rec=(await q(`select * from shadow_reconcile_states()`))[0];
t('FINAL-01/02/03/05 clean PASS after resync drain, orphans gone',
  rec.pass===true && rec.backfill_complete===true &&
  (await q(`select count(*)::int c from unified_transactions_snapshot_shadow where source_id like 'bulk%' or source_id='duporphan'`))[0].c===0);

// security privileges
let sec=(await q(`select
  has_function_privilege('anon','public.process_stats_dirty_keys(integer)','execute') a,
  has_function_privilege('authenticated','public.shadow_reconcile_states(integer)','execute') b,
  has_function_privilege('anon','public.shadow_set_state(text)','execute') c,
  has_table_privilege('anon','public.stats_dirty_keys','select') d,
  has_table_privilege('authenticated','public.unified_transactions_snapshot_shadow','select') e,
  has_table_privilege('anon','public.stats_shadow_config','update') f`))[0];
t('anon/authenticated denied everywhere', !sec.a&&!sec.b&&!sec.c&&!sec.d&&!sec.e&&!sec.f);
// live snapshot final check
live=(await q(`select count(*)::int c, coalesce(sum(amount),0)::float8 s from unified_transactions_snapshot`))[0];
t('R6-01 live snapshot never written in whole suite', live.c===1 && live.s===777);
// rollback removes shadow objects, source + live intact
await db.exec(`
drop trigger if exists trg_stats_dirty on donations;
drop trigger if exists trg_stats_dirty on transactions;
drop trigger if exists trg_stats_dirty on wallet_transfers;
drop trigger if exists trg_stats_dirty on swap_transactions;
drop trigger if exists trg_stats_dirty on light_actions;
drop function public.shadow_reconcile_states(integer);
drop function public.shadow_guardrail_check(boolean);
drop function public.stats_dirty_backlog();
drop function public.shadow_begin_resync();
drop function public.shadow_backfill_complete();
drop function public.shadow_backfill_enqueue(text,integer);
drop function public.process_stats_dirty_keys(integer);
drop function public.trg_enqueue_stats_dirty();
drop function public.enqueue_stats_dirty(text,text,text);
drop function public.shadow_set_state(text);
drop table public.unified_transactions_snapshot_shadow;
drop table public.stats_dirty_keys;
drop table public.stats_shadow_backfill_state;
drop table public.stats_shadow_config;
drop sequence public.stats_dirty_generation_seq;`);
t('rollback clean, live+source intact',
  (await q(`select count(*)::int c from unified_transactions_snapshot`))[0].c===1 &&
  (await q(`select count(*)::int c from donations`))[0].c>100);
console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
