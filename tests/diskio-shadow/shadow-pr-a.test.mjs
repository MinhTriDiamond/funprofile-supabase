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
await db.exec(readFileSync(new URL('../../supabase/migrations/20261229223000_diskio_shadow_infrastructure_pr_a.sql', import.meta.url),'utf8'));
// kill switch default: worker disabled
await db.exec(`insert into donations values('d1','a','b',100,'confirmed')`);
t('capture enqueues on insert', (await q(`select count(*)::int c from stats_dirty_keys`))[0].c===1);
t('kill switch default worker off returns 0', (await q(`select process_stats_dirty_keys() n`))[0].n===0);
await db.exec(`select shadow_kill_switch(false)`);
t('worker processes and clears', (await q(`select process_stats_dirty_keys() n`))[0].n===1 &&
  (await q(`select count(*)::int c from unified_transactions_snapshot`))[0].c===1);
t('rerun idempotent no duplicate', (await q(`select process_stats_dirty_keys() n`))[0].n===0 &&
  (await q(`select count(*)::int c from unified_transactions_snapshot`))[0].c===1);
// update sender/recipient OLD+NEW, status confirmed->invalid reflected
await db.exec(`update donations set sender='x', recipient='y', status='invalid', amount=50 where id='d1'`);
await db.exec(`select process_stats_dirty_keys()`);
let r=(await q(`select sender,recipient,amount::float8 amount,status from unified_transactions_snapshot`))[0];
t('update OLD/NEW parties+status+amount', r.sender==='x'&&r.recipient==='y'&&r.amount===50&&r.status==='invalid');
// delete last row -> snapshot empty
await db.exec(`delete from donations where id='d1'; select process_stats_dirty_keys()`);
t('delete removes snapshot row', (await q(`select count(*)::int c from unified_transactions_snapshot`))[0].c===0);
// rollback: no dirty key, no snapshot change
await db.exec(`begin; insert into donations values('d2','a','b',1,'confirmed'); rollback;`);
t('rollback leaves no queue row', (await q(`select count(*)::int c from stats_dirty_keys where dirty_key='donations:d2'`))[0].c===0);
// crash recovery: worker tx rollback keeps queue
await db.exec(`insert into donations values('d3','a','b',2,'confirmed')`);
await db.exec(`begin; select process_stats_dirty_keys(); rollback;`);
t('worker crash/rollback keeps queue', (await q(`select count(*)::int c from stats_dirty_keys where dirty_key='donations:d3'`))[0].c===1);
await db.exec(`select process_stats_dirty_keys()`);
// mid-processing change: trigger on snapshot insert bumps version -> key survives
await db.exec(`
create function bump() returns trigger language plpgsql as $$ begin
  perform enqueue_stats_dirty('unified_source','donations:d4'); return new; end $$;
create trigger trg_bump after insert on unified_transactions_snapshot
  for each row when (new.source_id='d4') execute function bump();
insert into donations values('d4','a','b',3,'confirmed');
select process_stats_dirty_keys();`);
t('change during processing not lost (version guard)',
  (await q(`select count(*)::int c from stats_dirty_keys where dirty_key='donations:d4'`))[0].c===1);
await db.exec(`drop trigger trg_bump on unified_transactions_snapshot; select process_stats_dirty_keys()`);
// backfill batched cursor + concurrent new row captured
await db.exec(`insert into donations select 'b'||g,'a','b',g,'confirmed' from generate_series(1,5) g`);
let n1=(await q(`select shadow_backfill_enqueue('donations',2) n`))[0].n;
await db.exec(`insert into donations values('b9','a','b',9,'confirmed')`);
let n2=(await q(`select shadow_backfill_enqueue('donations',100) n`))[0].n;
t('backfill batched cursor resumes', n1===2 && n2>=3);
await db.exec(`select process_stats_dirty_keys(5000)`);
t('backfill+concurrent captured in snapshot',
  (await q(`select count(*)::int c from unified_transactions_snapshot where source_id='b9'`))[0].c===1);
// reconcile: clean = integrity 0; tamper snapshot unqueued = integrity 1; queued diff = freshness
let rec=(await q(`select * from shadow_reconcile_unified_snapshot()`))[0];
t('reconcile clean integrity=0', Number(rec.integrity_diff)===0);
let rateLimited=false;
try{ await q(`select * from shadow_reconcile_unified_snapshot()`);}catch(e){ rateLimited=/rate limited/.test(e.message); }
t('reconcile rate limited', rateLimited);
await db.exec(`update stats_shadow_config set last_reconcile_at=null;
  update unified_transactions_snapshot set amount=999 where source_id='b1'`);
rec=(await q(`select * from shadow_reconcile_unified_snapshot()`))[0];
t('tampered row integrity_diff=1', Number(rec.integrity_diff)===1);
await db.exec(`update stats_shadow_config set last_reconcile_at=null;
  select enqueue_stats_dirty('unified_source','donations:b1')`);
rec=(await q(`select * from shadow_reconcile_unified_snapshot()`))[0];
t('queued diff classified freshness not integrity',
  Number(rec.freshness_diff)===1 && Number(rec.integrity_diff)===0);
await db.exec(`select process_stats_dirty_keys()`);
// security: anon/authenticated cannot execute worker/reconcile or read queue
let sec=(await q(`select
  has_function_privilege('anon','public.process_stats_dirty_keys(integer)','execute') a,
  has_function_privilege('authenticated','public.shadow_reconcile_unified_snapshot()','execute') b,
  has_table_privilege('anon','public.stats_dirty_keys','select') c,
  has_table_privilege('authenticated','public.stats_shadow_config','update') d`))[0];
t('RPC/table privileges denied anon+authenticated', !sec.a&&!sec.b&&!sec.c&&!sec.d);
// capture disabled marks shadow untrusted
await db.exec(`update stats_shadow_config set capture_enabled=false, shadow_trusted=true;
  insert into donations values('d9','a','b',1,'confirmed')`);
t('capture off marks shadow untrusted',
  (await q(`select shadow_trusted from stats_shadow_config`))[0].shadow_trusted===false);
console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
