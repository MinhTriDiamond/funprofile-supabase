// Fail-closed: chỉ ký voucher khi dashboard đã đặt đủ secret/cấu hình và
// indexer đã phân bổ sẵn claim (số tiền không lấy từ client).
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { ethers } from "https://esm.sh/ethers@6.13.4";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
serve(async(req)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
  const signerKey=Deno.env.get("LUCKY_ENVELOPE_VOUCHER_SIGNER_KEY");
  const escrow=Deno.env.get("LUCKY_ENVELOPE_ESCROW_ADDRESS");
  if(!signerKey||!escrow||!/^0x[a-fA-F0-9]{40}$/.test(escrow)) return json({error:"LUCKY_ENVELOPE_NOT_CONFIGURED"},503);
  const auth=req.headers.get("Authorization"); if(!auth) return json({error:"unauthorized"},401);
  const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SECRET_KEY")??Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const {data:{user},error}=await db.auth.getUser(auth.replace("Bearer ",""));
  if(error||!user) return json({error:"unauthorized"},401);
  const {round_id,wallet}=await req.json().catch(()=>({}));
  if(!round_id||!/^0x[a-fA-F0-9]{40}$/.test(wallet??"")) return json({error:"invalid_request"},400);
  const {data:profile}=await db.from("profiles").select("id,created_at,public_wallet_address,external_wallet_address,wallet_address").eq("id",user.id).single();
  const linked=[profile?.public_wallet_address,profile?.external_wallet_address,profile?.wallet_address].filter(Boolean).map((x:string)=>x.toLowerCase());
  if(!linked.includes(wallet.toLowerCase())) return json({error:"wallet_not_linked"},403);
  const minAgeDays=Number(Deno.env.get("LUCKY_ENVELOPE_MIN_ACCOUNT_AGE_DAYS")??"7");
  if(Date.now()-new Date(profile.created_at).getTime()<minAgeDays*86400000) return json({error:"account_too_new"},403);
  const {data:round}=await db.from("lucky_envelope_rounds").select("*").eq("id",round_id).eq("status","open").single();
  if(!round||round.sender_id===user.id||new Date(round.expires_at)<=new Date()) return json({error:"round_not_open"},409);
  const {data:claim}=await db.from("lucky_envelope_claims").select("*").eq("round_id",round_id).eq("recipient_id",user.id).single();
  if(!claim||claim.recipient_wallet.toLowerCase()!==wallet.toLowerCase()||claim.status!=="voucher_issued"||!claim.voucher_nonce) return json({error:"claim_not_allocated"},409);
  const deadline=Math.min(Math.floor(new Date(round.expires_at).getTime()/1000),Math.floor(Date.now()/1000)+900);
  const profileHash=ethers.keccak256(ethers.toUtf8Bytes(user.id));
  const inner=ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(
    ["address","uint256","uint256","address","bytes32","uint256","uint256","uint256","uint64"],
    [escrow,56,round.onchain_round_id,wallet,profileHash,claim.usdt_amount_raw,claim.camly_amount_raw,claim.voucher_nonce,deadline]));
  const signature=await new ethers.Wallet(signerKey).signMessage(ethers.getBytes(inner));
  return json({round_id:round.onchain_round_id,profile_hash:profileHash,usdt_amount_raw:String(claim.usdt_amount_raw),camly_amount_raw:String(claim.camly_amount_raw),nonce:String(claim.voucher_nonce),deadline,signature});
});
