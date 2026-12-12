/** @vitest-environment jsdom */
import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {recoverPendingDonations} from '../usePendingDonationRecovery';
import {clearPendingBtcIntent} from '@/utils/pendingDonation';
const m=vi.hoisted(()=>({invoke:vi.fn(),userId:'sender',receipt:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getSession:async()=>({data:{session:{user:{id:m.userId}}}})},functions:{invoke:m.invoke}}}));
vi.mock('viem',()=>({createPublicClient:()=>({getTransactionReceipt:m.receipt}),http:()=>({})}));
beforeEach(()=>{const values=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>values.set(k,v),removeItem:(k:string)=>values.delete(k),get length(){return values.size;},key:(i:number)=>[...values.keys()][i]});m.userId='sender';});
afterEach(()=>{vi.clearAllMocks();vi.unstubAllGlobals();});
const pending={senderId:'sender',recipientId:'receiver',amount:'0.0001',tokenSymbol:'BTC',chainId:0,btcIntent:'signed-intent',txHash:'ab'.repeat(32),timestamp:Date.now()};
const key=`pending_donation_${pending.txHash}`;
it('keeps Bitcoin chain 0 and intent through recovery without any EVM receipt call',async()=>{
 localStorage.setItem(key,JSON.stringify(pending));localStorage.setItem('btc_send_intent:sender',JSON.stringify({token:'signed-intent'}));m.invoke.mockResolvedValue({data:{donation:{id:'record'}},error:null});
 await recoverPendingDonations('sender','synthetic-access');
 expect(m.invoke.mock.calls[0][1].body).toMatchObject({chain_id:0,btc_intent:'signed-intent',sender_id:'sender'});expect(m.receipt).not.toHaveBeenCalled();expect(localStorage.getItem(key)).toBeNull();expect(localStorage.getItem('btc_send_intent:sender')).toBeNull();
});
it('retains proof on BTC conflict and only removes drafts after an explicit success acknowledgment',async()=>{
 localStorage.setItem(key,JSON.stringify(pending));m.invoke.mockResolvedValue({data:null,error:new Error('409 different parties')});await recoverPendingDonations('sender','test');expect(localStorage.getItem(key)).not.toBeNull();
 m.invoke.mockResolvedValue({data:{},error:null});await recoverPendingDonations('sender','test');expect(localStorage.getItem(key)).not.toBeNull();
});
it('does not process another account or unsigned legacy BTC payload',async()=>{
 localStorage.setItem(key,JSON.stringify({...pending,senderId:'other'}));await recoverPendingDonations('sender','test');expect(m.invoke).not.toHaveBeenCalled();
 localStorage.setItem(key,JSON.stringify({...pending,btcIntent:undefined}));await recoverPendingDonations('sender','test');expect(m.invoke).not.toHaveBeenCalled();
});
it('does not erase a newer request created in another tab',()=>{
 localStorage.setItem('btc_send_intent:sender',JSON.stringify({token:'new-token'}));clearPendingBtcIntent('sender','old-token');expect(localStorage.getItem('btc_send_intent:sender')).not.toBeNull();
});
