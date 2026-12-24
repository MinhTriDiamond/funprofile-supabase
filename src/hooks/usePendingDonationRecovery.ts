import { useEffect, useRef } from 'react';
import { createPublicClient, http, parseUnits, parseAbiItem } from 'viem';
import { bsc, bscTestnet } from 'viem/chains';
import { supabase } from '@/integrations/supabase/client';
import logger from '@/lib/logger';
import { listGiftRecordIntents, attachGiftRecordIntentHash, clearGiftRecordIntent, type PendingDonationPayload } from '@/utils/pendingDonation';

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
  const hasRun = useRef(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session?.user && !hasRun.current) {
        hasRun.current = true;
        await recoverPendingDonations(session.user.id, session.access_token);
      }
    });

    return () => subscription.unsubscribe();
  }, []);
}

function getPublicClient(chainId: number) {
  const chain = chainId === 97 ? bscTestnet : bsc;
  return createPublicClient({ chain, transport: http() });
}

async function resolveGiftIntentsWithoutHash() {
  for (const intent of listGiftRecordIntents()) {
    if (Date.now() - intent.timestamp > MAX_AGE_MS) { clearGiftRecordIntent(intent.intentId); continue; }
    if (intent.txHash) { attachGiftRecordIntentHash(intent.intentId, intent.txHash); continue; }
    // Tab bị giết khi ký ví: chưa có hash. Quét Transfer on-chain từ startBlock
    // khớp ví gửi/nhận/token/số tiền để tìm hash, rồi ghi nhận kèm nguyên văn
    // message biết ơn đã lưu trong intent. Không tìm thấy thì giữ intent 7 ngày.
    if (!intent.tokenAddress || !intent.senderWallet || !intent.recipientWallet || !intent.startBlock) continue;
    try {
      const client = getPublicClient(intent.chainId || 56);
      const latest = await client.getBlockNumber();
      const expected = parseUnits(intent.amount, intent.tokenDecimals ?? 18);
      let from = BigInt(intent.startBlock);
      while (from <= latest) {
        const to = from + 4999n > latest ? latest : from + 4999n;
        const logs = await client.getLogs({
          address: intent.tokenAddress as `0x${string}`,
          event: parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)'),
          args: { from: intent.senderWallet as `0x${string}`, to: intent.recipientWallet as `0x${string}` },
          fromBlock: from, toBlock: to,
        });
        const hit = logs.find(l => l.args.value === expected && l.transactionHash);
        if (hit?.transactionHash) { attachGiftRecordIntentHash(intent.intentId, hit.transactionHash); break; }
        from = to + 1n;
      }
    } catch (e) { logger.warn('[DonationRecovery] intent scan failed, keep intent', e); }
  }
}

async function recoverPendingDonations(userId: string, accessToken: string) {
  await resolveGiftIntentsWithoutHash();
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
    try {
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

      // 1) Verify on-chain receipt trước khi ghi DB (chỉ EVM)
      const tokenSymbol = (payload.tokenSymbol || '').toUpperCase();
      if (tokenSymbol !== 'BTC') {
        try {
          const client = getPublicClient(payload.chainId || 56);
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

      // 2) Gọi record-donation (thử tối đa 3 lần, giữ pending/intent nếu chưa xong)
      let error: any = null;
      for (let attempt = 0; attempt < 3; attempt++) {
      const res = await supabase.functions.invoke('record-donation', {
        body: {
          sender_id: payload.senderId || userId,
          recipient_id: payload.recipientId,
          amount: payload.amount,
          token_symbol: payload.tokenSymbol,
          token_address: payload.tokenAddress || null,
          chain_id: payload.chainId || 56,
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
      error = res.error;
      if (!error || error.message?.includes('409') || error.message?.includes('already recorded')) break;
      if (attempt < 2) await new Promise(r => setTimeout(r, 2000 * (attempt + 1)));
      }

      if (!error) {
        logger.info(`[DonationRecovery] Successfully recovered donation: ${payload.txHash}`);
        localStorage.removeItem(key);
        listGiftRecordIntents().filter(i=>i.txHash===payload.txHash).forEach(i=>clearGiftRecordIntent(i.intentId));
      } else {
        // 409 = duplicate — giao dịch đã được ghi nhận rồi
        if (error.message?.includes('409') || error.message?.includes('already recorded')) {
          logger.info(`[DonationRecovery] Donation already exists: ${payload.txHash}`);
          localStorage.removeItem(key);
          listGiftRecordIntents().filter(i=>i.txHash===payload.txHash).forEach(i=>clearGiftRecordIntent(i.intentId));
        } else {
          console.warn(`[DonationRecovery] Failed to recover donation ${payload.txHash}:`, error);
        }
      }
    } catch (err) {
      console.error(`[DonationRecovery] Error processing key ${key}:`, err);
    }
  }
}
