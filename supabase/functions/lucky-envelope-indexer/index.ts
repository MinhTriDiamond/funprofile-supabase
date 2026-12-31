// Fail-closed indexer skeleton: cron secret + RPC + escrow bắt buộc.
// Chỉ đánh dấu finality sau đủ confirmations; ghi biên nhận/Honor phải qua
// luồng donation đã xác minh, không tin dữ liệu client và không tính Connector.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
serve(async(req)=>{
  const cron=Deno.env.get("LUCKY_ENVELOPE_INDEXER_CRON_SECRET");
  const rpc=Deno.env.get("BSC_RPC_URL"); const escrow=Deno.env.get("LUCKY_ENVELOPE_ESCROW_ADDRESS");
  if(!cron||req.headers.get("x-cron-secret")!==cron) return json({error:"unauthorized"},401);
  if(!rpc||!escrow) return json({error:"LUCKY_ENVELOPE_NOT_CONFIGURED"},503);
  return json({ok:true,mode:"ready_for_finality_scan",chain_id:56,escrow,confirmations:Number(Deno.env.get("LUCKY_ENVELOPE_CONFIRMATIONS")??"15")});
});
