import pg from 'pg'; import {readFileSync} from 'node:fs';
const url=process.env.DATABASE_URL; const mig=f=>readFileSync(new URL('../../supabase/migrations/'+f,import.meta.url),'utf8');
let pass=0,fail=0; const t=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const A=new pg.Client(url),B=new pg.Client(url); await A.connect(); await B.connect();
await A.query(`create role anon;create role authenticated;create role service_role;
create table donations(id text primary key,sender text,recipient text,amount numeric,status text);
create table transactions(id text primary key,amount numeric);
create table wallet_transfers(id text primary key,amount numeric);
create table swap_transactions(id text primary key,amount numeric);
create table light_actions(id text primary key,points numeric);
create table unified_transactions_snapshot(source_table text,source_id text,id text,sender text,recipient text,amount numeric,status text);
create view v_unified_transactions_primary as select 'donations'::text source_table,id source_id,id,sender,recipient,amount,status from donations;`);
for(const f of ['20261229213000_diskio_dirty_key_shadow.sql','20261229223000_diskio_shadow_infrastructure_pr_a.sql','20261229233000_diskio_shadow_round3_locks.sql','20261229234000_diskio_shadow_round4_locks.sql']) await A.query(mig(f));
await A.query(`select shadow_kill_switch(false)`);
// late commit: B tx open, A worker runs, B commits, worker again
await B.query('begin'); await B.query(`insert into donations values('late','a','b',10,'confirmed')`);
await A.query(`select process_stats_dirty_keys()`);
await B.query('commit'); await A.query(`select process_stats_dirty_keys()`);
let r=await A.query(`select count(*)::int c from unified_transactions_snapshot where source_id='late'`);
t('late commit not lost',r.rows[0].c===1);
// concurrent same-key updates two connections
await Promise.all([A.query(`update donations set amount=11 where id='late'`),B.query(`update donations set amount=12 where id='late'`)]);
await A.query(`select process_stats_dirty_keys()`);
r=await A.query(`select amount::float8 a from unified_transactions_snapshot where source_id='late'`);
t('concurrent same-key final amount',r.rows[0].a===11||r.rows[0].a===12);
// two workers simultaneous: advisory lock, no error/dup
await A.query(`insert into donations select 'w'||g,'a','b',g,'confirmed' from generate_series(1,50) g`);
await Promise.all([A.query(`select process_stats_dirty_keys()`),B.query(`select process_stats_dirty_keys()`)]);
await A.query(`select process_stats_dirty_keys()`);
r=await A.query(`select count(*)::int c,count(distinct source_id)::int d from unified_transactions_snapshot`);
t('two workers no duplicates',r.rows[0].c===r.rows[0].d && r.rows[0].c>=51);
// rollback leaves nothing
await B.query('begin'); await B.query(`insert into donations values('rb','a','b',1,'confirmed')`); await B.query('rollback');
r=await A.query(`select count(*)::int c from stats_dirty_keys where dirty_key='donations:rb'`);
t('rollback no queue row',r.rows[0].c===0);
console.log(`TOTAL ${pass} pass ${fail} fail`); await A.end(); await B.end(); process.exit(fail?1:0);
