import { useEffect } from 'react';
import { createPublicClient, http } from 'viem';
import { bsc, bscTestnet } from 'viem/chains';
import { supabase } from '@/integrations/supabase/client';
import logger from '@/lib/logger';
import { clearPendingBtcIntent, type PendingDonationPayload } from '@/utils/pendingDonation';

const PENDING_PREFIX = 'pending_donation_';
const MAX_AGE_DAYS = 7;
const MAX_AGE_MS = MAX_AGE_DAYS * 24 * 60 * 60 * 1000;


/**
 * Hook chạy khi user đăng nhập để tự động retry các pending donations bị gián đoạn
 * (network error, browser đóng, mobile suspend trước khi record-donation hoàn tất).
 *
 * QUY TRÌNH:
 *  1. Đọc tất cả pending_donation_* trong localStorage
 *  2. Với mỗi tx: lấy receipt on-chain
 *      - Nếu chưa có receipt (vẫn pending) → giữ key, lần mở app sau retry
 *      - Nếu fail → xoá key + log
 *      - Nếu success → gọi record-donation
 *  3. Xoá key sau khi record-donation thành công hoặc duplicate
 */
export function usePendingDonationRecovery() {
  useEffect(() => {
    let live=true, busy=false, lastRun=0, lastUser='';
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run=async()=>{
      if(!live || busy) return;
      busy=true;
      try {
        const {data:{session}}=await supabase.auth.getSession();
        if(!live || !session?.user) return;
        if(lastUser===session.user.id && Date.now()-lastRun<30000) return;
        lastRun=Date.now();lastUser=session.user.id;
        await recoverPendingDonations(session.user.id,session.access_token,()=>live);
      } catch(err) {logger.warn('[DonationRecovery] recovery deferred',err);}
      finally {busy=false;}
    };
    const schedule=()=>{if(timer)clearTimeout(timer);timer=setTimeout(()=>void run(),0);};
    // Do not await auth SDK work inside its event callback (SDK lock).
    const {data:{subscription}}=supabase.auth.onAuthStateChange(event=>{
      if(['SIGNED_IN','INITIAL_SESSION','TOKEN_REFRESHED'].includes(event)) schedule();
    });
    const visible=()=>{if(!document.hidden)schedule();};
    schedule();window.addEventListener('online',schedule);window.addEventListener('focus',visible);document.addEventListener('visibilitychange',visible);
    return ()=>{live=false;if(timer)clearTimeout(timer);subscription.unsubscribe();window.removeEventListener('online',schedule);window.removeEventListener('focus',visible);document.removeEventListener('visibilitychange',visible);};
  },[]);
}

function getPublicClient(chainId: number) {
  const chain = chainId === 97 ? bscTestnet : bsc;
  return createPublicClient({ chain, transport: http() });
}

export async function recoverPendingDonations(userId: string, accessToken: string, active:()=>boolean=()=>true) {
  const pendingKeys: string[] = [];

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(PENDING_PREFIX)) {
      pendingKeys.push(key);
    }
  }

  if (pendingKeys.length === 0) return;

  logger.info(`[DonationRecovery] Found ${pendingKeys.length} pending donations to retry`);

  const now = Date.now();

  for (const key of pendingKeys) {
    if(!active()) return;
    try {
      const {data:{session}}=await supabase.auth.getSession();
      if(!active() || session?.user.id!==userId) return;
      const raw = localStorage.getItem(key);
      if (!raw) {
        localStorage.removeItem(key);
        continue;
      }

      const payload: PendingDonationPayload = JSON.parse(raw);

      // Bỏ qua nếu quá 7 ngày
      if (now - payload.timestamp > MAX_AGE_MS) {
        logger.info(`[DonationRecovery] Removing stale pending donation: ${payload.txHash}`);
        localStorage.removeItem(key);
        continue;
      }

      if (payload.senderId && payload.senderId !== userId) continue;
      // Legacy BTC entries have no signed send intent: retain for support, never forge one.
      if (payload.tokenSymbol === "BTC" && !payload.btcIntent) continue;

      // 1) Verify on-chain receipt trước khi ghi DB (chỉ EVM)
      const tokenSymbol = (payload.tokenSymbol || '').toUpperCase();
      if (tokenSymbol !== "BTC") {
        try {
          const client = getPublicClient(payload.chainId ?? 56);
          const receipt = await client.getTransactionReceipt({
            hash: payload.txHash as `0x${string}`,
          });
          if (receipt.status !== 'success') {
            logger.info(`[DonationRecovery] TX failed on-chain, removing: ${payload.txHash}`);
            localStorage.removeItem(key);
            continue;
          }
        } catch {
          // Receipt chưa có (TX vẫn pending hoặc RPC lỗi) → giữ key, retry lần sau
          logger.info(`[DonationRecovery] Receipt not available yet for ${payload.txHash}, will retry later`);
          continue;
        }
      }

      // 2) Gọi record-donation
      const { data, error } = await supabase.functions.invoke("record-donation", {
        body: {
          sender_id: payload.senderId || userId,
          btc_intent: payload.btcIntent,
          recipient_id: payload.recipientId,
          amount: payload.amount,
          token_symbol: payload.tokenSymbol,
          token_address: payload.tokenAddress || null,
          chain_id: payload.chainId ?? 56,
          tx_hash: payload.txHash,
          message: payload.message,
          message_template: payload.messageTemplate,
          post_id: payload.postId,
          card_theme: payload.cardTheme || 'celebration',
          card_sound: payload.cardSound || 'rich-1',
        },
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!error && (tokenSymbol!=='BTC' || data?.donation?.id)) {
        logger.info(`[DonationRecovery] Successfully recovered donation: ${payload.txHash}`);
        localStorage.removeItem(key);
        if(tokenSymbol==='BTC' && payload.btcIntent) clearPendingBtcIntent(userId,payload.btcIntent);
        window.dispatchEvent(new Event('invalidate-donations'));
      } else if(error) {
        // 409 = duplicate — giao dịch đã được ghi nhận rồi
        if (tokenSymbol!=='BTC' && (error.message?.includes('409') || error.message?.includes('already recorded'))) {
          logger.info(`[DonationRecovery] Donation already exists: ${payload.txHash}`);
          localStorage.removeItem(key);
        } else {
          console.warn(`[DonationRecovery] Failed to recover donation ${payload.txHash}:`, error);
        }
      }
    } catch (err) {
      console.error(`[DonationRecovery] Error processing key ${key}:`, err);
    }
  }
}
