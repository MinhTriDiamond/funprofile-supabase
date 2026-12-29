-- Gift memo + Honor Board totals: include paired transaction gifts, not only donations.
-- Refresh snapshot memo from donations message by tx_hash.
update public.unified_transactions_snapshot s
set memo = coalesce(nullif(s.memo,''), d.message)
from public.donations d
where lower(d.tx_hash)=lower(s.tx_hash) and nullif(d.message,'') is not null;

create or replace function public.get_user_gift_breakdown(p_user_id uuid, p_direction text, p_prices jsonb default null)
returns table(token_symbol text, cnt bigint, total_amount numeric, price_usd numeric, usd_value numeric)
language sql stable security definer set search_path=public as $$
  with gifts as (
    select upper(s.token_symbol) sym, s.amount_decimal amt
    from public.unified_transactions_snapshot s
    where s.user_id=p_user_id
      and ((p_direction='sent' and s.direction='out') or (p_direction='received' and s.direction='in'))
      and coalesce(s.status,'confirmed') in ('confirmed','success','completed')
      and s.amount_decimal > 0
  ), agg as (
    select sym, count(*) cnt, sum(amt) total from gifts group by sym
  )
  select sym, cnt, total,
    case when p_prices ? sym then (p_prices->>sym)::numeric
         when sym in ('USDT','USDC','BUSD') then 1
         else null end,
    total * case when p_prices ? sym then (p_prices->>sym)::numeric
         when sym in ('USDT','USDC','BUSD') then 1 else null end
  from agg;
$$;
revoke all on function public.get_user_gift_breakdown(uuid,text,jsonb) from public;
grant execute on function public.get_user_gift_breakdown(uuid,text,jsonb) to anon, authenticated;
