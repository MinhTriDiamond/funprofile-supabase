import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import logger from '@/lib/logger';
import { queryClient } from '@/lib/queryClient';
import {
  listGiftRecordIntents,
  attachGiftRecordIntentHash,
  clearGiftRecordIntent,
  isUnresolvedGiftIntent,
  claimedGiftTxHashes,
  markGiftIntentReconciliation,
  type PendingDonationPayload,
} from '@/utils/pendingDonation';
import {
  scanGiftTransferDetailed,
  decideGiftCandidate,
  verifyGiftTransferOnChain,
  createGiftPublicClient,
  type GiftScanClient,
} from '@/utils/giftChainScan';
import { createRecoveryScheduler } from '@/utils/giftRecoverySchedule';

const PENDING_PREFIX = 'pending_donation_';
const MAX_ITEMS_PER_RUN = 10;
/** Bounded recovery scan: a gift broadcasts shortly after signing, so scan
 * from the captured startBlock forward at most this many blocks per run. */
const RECOVERY_MAX_BLOCKS = 20_000;
const REQUEST_TIMEOUT_MS = 8_000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`${label} timeout`)), ms)),
  ]);
}

function listPendingDonations(): Array<{ key: string; payload: PendingDonationPayload }> {
  const out: Array<{ key: string; payload: PendingDonationPayload }> = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(PENDING_PREFIX)) continue;
      try {
        out.push({ key, payload: JSON.parse(localStorage.getItem(key) || '') });
      } catch {
        localStorage.removeItem(key);
      }
    }
  } catch {}
  return out.sort((a, b) => (b.payload.timestamp || 0) - (a.payload.timestamp || 0));
}

export function hasUnresolvedGiftRecovery(): boolean {
  if (listGiftRecordIntents().some((intent) => isUnresolvedGiftIntent(intent))) return true;
  return listPendingDonations().length > 0;
}

function invalidateDonationCache() {
  for (const key of [
    'donation-history', 'public-donation-history', 'transaction-history',
    'wallet-transfers', 'btc-transactions', 'reward-stats', 'notifications',
    'feed-posts', 'admin-donation-history',
  ]) {
    queryClient.invalidateQueries({ queryKey: [key] }).catch(() => {});
  }
  try {
    window.dispatchEvent(new Event('invalidate-feed'));
    window.dispatchEvent(new Event('invalidate-donations'));
    window.dispatchEvent(new Event('wallet-transactions-updated'));
  } catch {}
}

let lastCheckingToastAt = 0;
function toastChecking() {
  const now = Date.now();
  if (now - lastCheckingToastAt < 180_000) return;
  lastCheckingToastAt = now;
  toast.info(
    'Đang kiểm tra giao dịch quà đã gửi trên mạng. Không gửi lại giao dịch. / Checking your sent gift transaction on-chain. Do not send it again.',
    { id: 'gift-recovery', duration: 8000 },
  );
}

/**
 * Recovery for gifts whose wallet response or recording was interrupted
 * (iOS backgrounding, tab kill, reload). Runs on mount, auth changes,
 * visibility return, pageshow, online, and every 30s while anything is
 * unresolved - mutex + 15s throttle, never a one-shot latch.
 *
 * Scanning and attaching a found hash needs no session. Recording needs a
 * fresh session whose user matches the intent sender; a mismatched or absent
 * session leaves the pending record untouched for the right account.
 */
export function usePendingDonationRecovery() {
  const schedulerRef = useRef<ReturnType<typeof createRecoveryScheduler> | null>(null);
  if (!schedulerRef.current) {
    schedulerRef.current = createRecoveryScheduler(
      async (reason) => { await recoverPendingDonations(reason); },
      { throttleMs: 15_000 },
    );
  }

  useEffect(() => {
    const scheduler = schedulerRef.current!;
    const trigger = (reason: string, force = false) => {
      void scheduler.trigger(reason, { force });
    };

    trigger('mount');

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        trigger(`auth:${event}`, true);
      }
    });

    const onVisibility = () => {
      if (document.visibilityState === 'visible') trigger('visibility');
    };
    const onPageShow = () => trigger('pageshow');
    const onOnline = () => trigger('online');
    const onManualCheck = () => trigger('manual-check', true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('online', onOnline);
    window.addEventListener('gift-recovery-check', onManualCheck);

    const interval = setInterval(() => {
      if (hasUnresolvedGiftRecovery()) trigger('retry-30s');
    }, 30_000);

    return () => {
      subscription.unsubscribe();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('gift-recovery-check', onManualCheck);
      clearInterval(interval);
    };
  }, []);
}

/** Scan unresolved intents without a hash and attach any matching transfer. */
async function resolveGiftIntentsWithoutHash(): Promise<boolean> {
  let foundAny = false;
  const intents = listGiftRecordIntents()
    .filter((intent) => isUnresolvedGiftIntent(intent))
    .slice(0, MAX_ITEMS_PER_RUN);

  for (const intent of intents) {
    // Evidence never expires by age (P0-01): old unknown-outcome intents
    // stay in reconciliation and keep being checked.
    if (intent.txHash) {
      attachGiftRecordIntentHash(intent.intentId, intent.txHash);
      continue;
    }
    if (intent.scanExcluded) continue;
    if (!intent.tokenAddress || !intent.senderWallet || !intent.recipientWallet) continue;
    try {
      const descriptor = {
        intentId: intent.intentId,
        chainId: intent.chainId || 56,
        tokenAddress: intent.tokenAddress,
        tokenDecimals: intent.tokenDecimals ?? 18,
        amount: intent.amount,
        from: intent.senderWallet,
        to: intent.recipientWallet,
        startBlock: intent.startBlock,
        excludeTxHashes: [
          ...(intent.excludedTxHashes || []),
          ...claimedGiftTxHashes(intent.intentId),
        ],
      };
      const { candidates, coverage } = await scanGiftTransferDetailed(
        descriptor, { maxBlocks: RECOVERY_MAX_BLOCKS, timeoutMs: REQUEST_TIMEOUT_MS },
      );
      let recordedHashes: string[] = [];
      if (candidates.length > 0) {
        const { data: recordedRows } = await supabase
          .from('donations').select('tx_hash')
          .in('tx_hash', candidates.map((c) => c.txHash.toLowerCase()));
        recordedHashes = (recordedRows || []).map((r: { tx_hash: string }) => r.tx_hash);
      }
      const decision = decideGiftCandidate(candidates, {
        recordedTxHashes: recordedHashes, hasStartBlock: coverage.hasStartBlock,
      });
      if (decision.kind === 'ambiguous') {
        markGiftIntentReconciliation(intent.intentId, 'ambiguous_candidates', decision.candidates.map((c) => c.txHash));
      } else if (decision.kind === 'unique') {
        // Verify receipt + exact Transfer before attaching (P0-05).
        const verified = await verifyGiftTransferOnChain(descriptor, decision.hit.txHash).catch(() => false);
        if (!verified) {
          markGiftIntentReconciliation(intent.intentId, 'recovery_hash_unverified', [decision.hit.txHash]);
        } else if (attachGiftRecordIntentHash(intent.intentId, decision.hit.txHash)) {
          foundAny = true;
          toast.success(
            'Đã tìm thấy giao dịch quà trên mạng. Đang ghi nhận món quà. / Found your gift transaction on-chain. Recording your gift.',
            { id: 'gift-recovery', duration: 8000 },
          );
        }
      }
      // none / already_recorded: not observed is not cancellation (P0-02);
      // evidence stays for the next reconciliation run.
    } catch (e) {
      // Incomplete scan is not "not sent": keep the intent and retry.
      logger.warn('[DonationRecovery] intent scan incomplete, keep intent', e);
    }
  }
  return foundAny;
}

async function recoverPendingDonations(reason: string) {
  const hadUnresolved = hasUnresolvedGiftRecovery();
  if (!hadUnresolved) return;
  logger.info(`[DonationRecovery] run (${reason})`);
  toastChecking();

  await resolveGiftIntentsWithoutHash();

  // Fresh session every run; recording only for the matching sender.
  let session: { user: { id: string }; access_token: string } | null = null;
  try {
    const { data } = await withTimeout(supabase.auth.getSession(), REQUEST_TIMEOUT_MS, 'AUTH_SESSION');
    session = data.session as typeof session;
  } catch {
    session = null;
  }

  const pending = listPendingDonations().slice(0, MAX_ITEMS_PER_RUN);
  if (pending.length === 0) return;

  for (const { key, payload } of pending) {
    try {
      // Pending evidence never expires by age (P0-01).
      if (!session) continue; // attach already done; record waits for sign-in
      if (payload.senderId && payload.senderId !== session.user.id) continue;

      const tokenSymbol = (payload.tokenSymbol || '').toUpperCase();
      if (tokenSymbol !== 'BTC') {
        try {
          const client = createGiftPublicClient(payload.chainId || 56) as unknown as GiftScanClient;
          const receipt = await withTimeout(
            client.getTransactionReceipt!({ hash: payload.txHash as `0x${string}` }),
            REQUEST_TIMEOUT_MS,
            'RECEIPT',
          );
          if (payload.reconciliationNeeded && payload.tokenAddress && payload.senderWallet) {
            const recipientWallet = listGiftRecordIntents().find((i) => i.recipientId === payload.recipientId)?.recipientWallet;
            if (recipientWallet) {
              const okTransfer = await verifyGiftTransferOnChain({
                chainId: payload.chainId || 56, tokenAddress: payload.tokenAddress,
                tokenDecimals: payload.tokenDecimals ?? 18, amount: payload.amount,
                from: payload.senderWallet, to: recipientWallet,
              }, payload.txHash).catch(() => false);
              if (!okTransfer) continue; // stays in reconciliation, no effects
            }
          }
          if (receipt.status !== 'success') {
            localStorage.removeItem(key);
            listGiftRecordIntents()
              .filter((i) => i.txHash === payload.txHash)
              .forEach((i) => clearGiftRecordIntent(i.intentId));
            continue;
          }
        } catch {
          continue; // receipt not available / RPC error: retry next run
        }
      }

      let recorded = false;
      for (let attempt = 0; attempt < 3; attempt++) {
        const res = await supabase.functions.invoke('record-donation', {
          body: {
            sender_id: payload.senderId || session.user.id,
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
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        const status = (res.error as { context?: { status?: number } } | null)?.context?.status;
        if (!res.error || status === 409 || res.error.message?.includes('409')
          || res.error.message?.includes('already recorded')
          || (res as { data?: { duplicate?: boolean } | null }).data?.duplicate === true) {
          recorded = true;
          break;
        }
        if (attempt < 2) await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      }

      if (recorded) {
        localStorage.removeItem(key);
        listGiftRecordIntents()
          .filter((i) => i.txHash === payload.txHash)
          .forEach((i) => clearGiftRecordIntent(i.intentId));
        invalidateDonationCache();
        toast.success(
          'Món quà đã được ghi nhận. Cảm ơn bạn. / Your gift has been recorded. Thank you.',
          { id: 'gift-recovery', duration: 8000 },
        );
      }
    } catch (err) {
      logger.warn('[DonationRecovery] item failed, will retry', err);
    }
  }
}
