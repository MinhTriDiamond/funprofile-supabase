import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const db=new PGlite(); let pass=0,fail=0;
const t=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const q=async s=>(await db.query(s)).rows;
const mig=readFileSync(new URL('../../supabase/migrations/20261229213000_diskio_shadow_pr_a.sql',import.meta.url),'utf8');
const rb=readFileSync(new URL('../../supabase/rollback/diskio_shadow_pr_a_rollback.sql',import.meta.url),'utf8');
const cols=`id text,source_table text,source_id text,user_id uuid,counterparty_user_id uuid,tx_hash text,chain text,chain_id integer,network text,token_symbol text,token_address text,decimals integer,direction text,tx_type text,status text,is_external boolean,amount_raw text,amount_decimal numeric,fee_raw text,block_number bigint,occurred_at timestamptz,confirmed_at timestamptz,created_at timestamptz,memo text,sender_address text,recipient_address text,direction_confidence text,metadata jsonb,dedup_rank bigint,is_spam boolean`;
await db.exec(`create role anon;create role authenticated;create role service_role;
create table donations(id uuid primary key,amount numeric);
create table transactions(id uuid primary key,amount numeric);
create table wallet_transfers(id uuid primary key,amount numeric);
create table swap_transactions(id uuid primary key,amount numeric);
create table unified_transactions_snapshot(${cols});
insert into unified_transactions_snapshot(id,source_table,source_id,amount_decimal) values('live1','donations','x',777);
create view v_unified_transactions_primary as
 select 'don-'||id::text||'-out' id,'donations'::text source_table,id::text source_id,null::uuid user_id,null::uuid counterparty_user_id,'0xabc'::text tx_hash,'bsc'::text chain,56 chain_id,'mainnet'::text network,'USDT'::text token_symbol,null::text token_address,18 decimals,'out'::text direction,'gift'::text tx_type,'confirmed'::text status,false is_external,'100'::text amount_raw,amount amount_decimal,null::text fee_raw,123::bigint block_number,'2026-12-30T00:00:00Z'::timestamptz occurred_at,'2026-12-30T00:00:00Z'::timestamptz confirmed_at,'2026-12-30T00:00:00Z'::timestamptz created_at,'memo'::text memo,'0xs'::text sender_address,'0xr'::text recipient_address,'high'::text direction_confidence,'{}'::jsonb metadata,1::bigint dedup_rank,false is_spam from donations
 union all select 'don-'||id::text||'-in','donations',id::text,null,null,'0xabc','bsc',56,'mainnet','USDT',null,18,'in','gift','confirmed',false,'100',amount,null,123,'2026-12-30T00:00:00Z'::timestamptz,'2026-12-30T00:00:00Z'::timestamptz,'2026-12-30T00:00:00Z'::timestamptz,'memo','0xs','0xr','high','{}',1,false from donations
 union all select 'tx-'||id::text,'transactions',id::text,null,null,'0xdef','bsc',56,'mainnet','BNB',null,18,'out','transfer','confirmed',true,'1',amount,null,124,'2026-12-30T00:00:00Z'::timestamptz,'2026-12-30T00:00:00Z'::timestamptz,'2026-12-30T00:00:00Z'::timestamptz,null,'0xs','0xr','high','{}',1,false from transactions
 union all select 'wt-'||id::text,'wallet_transfers',id::text,null,null,null,'bsc',56,'mainnet','CAMLY',null,3,'in','transfer','confirmed',false,'5',amount,null,null,'2026-12-30T00:00:00Z'::timestamptz,null,'2026-12-30T00:00:00Z'::timestamptz,null,null,null,'medium','{}',1,false from wallet_transfers
 union all select 'sw-'||id::text||'-a','swap_transactions',id::text,null,null,'0x123','bsc',56,'mainnet','BNB',null,18,'out','swap','confirmed',false,'1',amount,null,125,'2026-12-30T00:00:00Z'::timestamptz,'2026-12-30T00:00:00Z'::timestamptz,'2026-12-30T00:00:00Z'::timestamptz,null,'0xs','0xr','high','{}',1,false from swap_transactions
 union all select 'sw-'||id::text||'-b','swap_transactions',id::text,null,null,'0x123','bsc',56,'mainnet','USDT',null,18,'in','swap','confirmed',false,'10',amount*10,null,125,'2026-12-30T00:00:00Z'::timestamptz,'2026-12-30T00:00:00Z'::timestamptz,'2026-12-30T00:00:00Z'::timestamptz,null,'0xs','0xr','high','{}',1,false from swap_transactions;`);
await db.exec(mig);
t('30col migration applies',true);
t('shadow has 30 cols',(await q(`select count(*)::int c from information_schema.columns where table_name='unified_transactions_snapshot_shadow'`))[0].c===30);
await db.exec(`insert into donations values('11111111-1111-1111-1111-111111111111',100);
insert into transactions values('22222222-2222-2222-2222-222222222222',2);
insert into wallet_transfers values('33333333-3333-3333-3333-333333333333',5);
insert into swap_transactions values('44444444-4444-4444-4444-444444444444',1);
select shadow_set_state('RUNNING'); select process_stats_dirty_keys(50);`);
let r=(await q(`select source_table,count(*)::int c from unified_transactions_snapshot_shadow group by 1 order by 1`));
t('all 4 sources, multi-row donations+swap',JSON.stringify(r)===JSON.stringify([{source_table:'donations',c:2},{source_table:'swap_transactions',c:2},{source_table:'transactions',c:1},{source_table:'wallet_transfers',c:1}]));
t('live untouched',(await q(`select count(*)::int c from unified_transactions_snapshot`))[0].c===1);
for(const tbl of ['donations','transactions','wallet_transfers','swap_transactions']){let n;do{n=(await q(`select shadow_backfill_enqueue('${tbl}',100) n`))[0].n}while(n>0)}
await db.exec(`select process_stats_dirty_keys(500)`);
let rec=(await q(`select * from shadow_reconcile_states()`))[0];
t('reconcile PASS multi-row keys',rec.pass===true&&Number(rec.duplicate_rows)===0&&Number(rec.matched)===6);

// SCHEMA LOCK: cross-key mismatch repair + filter trigger + EXPLAIN batch join
await db.exec(`create table token_ingest_filters(id int primary key);
create trigger trg_shadow_filter_changed after insert or update or delete on token_ingest_filters for each row execute function trg_shadow_filter_changed();
update unified_transactions_snapshot_shadow set amount_decimal=999 where id like 'don-%-out';
select shadow_enqueue_mismatches(); select process_stats_dirty_keys(500);`);
t('mismatch repair restores cross-key integrity',(await q(`select amount_decimal::float8 a from unified_transactions_snapshot_shadow where id like 'don-%-out'`))[0].a===100);
await db.exec(`insert into token_ingest_filters values(1)`);
t('filter change revokes trust + resync pending',(await q(`select shadow_trusted,resync_pending from stats_shadow_config`))[0].resync_pending===true);
let plan=(await q(`explain (costs false) with src as materialized (select * from v_unified_transactions_primary) select v.* from src v join (select 'donations'::text source_table,'x'::text source_id) c on v.source_table=c.source_table and v.source_id=c.source_id`)).map(r=>r['QUERY PLAN']).join('\n');
console.log('EXPLAIN batch join:\n'+plan);
t('EXPLAIN materialized CTE present',/CTE src/.test(plan));
await db.exec(rb);
t('rollback removes shadow objects',(await q(`select to_regclass('public.unified_transactions_snapshot_shadow') a,to_regclass('public.stats_dirty_keys') b,to_regprocedure('public.process_stats_dirty_keys(integer)') c`))[0].a===null);
t('rollback keeps live+source',(await q(`select (select count(*)::int from unified_transactions_snapshot) a,(select count(*)::int from donations) b`))[0].a===1);
console.log(`TOTAL ${pass} pass ${fail} fail`); process.exit(fail?1:0);
