export interface PendingDonationPayload {
  txHash: string;
  recipientId: string;
  senderId?: string;
  amount: string;
  tokenSymbol: string;
  tokenAddress?: string;
  chainId?: number;
  message?: string;
  messageTemplate?: string;
  postId?: string;
  cardTheme?: string;
  cardSound?: string;
  timestamp: number;
}


/** Persist as soon as a broadcast hash exists, before waiting for its receipt. */
export function rememberPendingDonation(payload: PendingDonationPayload): boolean {
  try {
    window.localStorage.setItem(`pending_donation_${payload.txHash}`, JSON.stringify(payload));
    return true;
  } catch {
    // Storage restrictions must never prevent presenting the transaction card.
    return false;
  }
}

export interface GiftRecordIntent {
  intentId: string;
  recipientId: string;
  recipientWallet?: string;
  senderId?: string;
  senderWallet?: string;
  amount: string;
  tokenSymbol: string;
  tokenAddress?: string;
  tokenDecimals?: number;
  chainId?: number;
  /** Nguyên văn lời nhắn quà tặng, gồm câu biết ơn + 8 câu thần chú của mẫu đã chọn. */
  message?: string;
  messageTemplate?: string;
  postId?: string;
  startBlock?: string;
  txHash?: string;
  timestamp: number;
}
const INTENT_PREFIX = 'gift_record_intent_';
export function rememberGiftRecordIntent(payload: Omit<GiftRecordIntent,'intentId'|'timestamp'>): string {
  const intentId = (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`);
  try { window.localStorage.setItem(INTENT_PREFIX+intentId, JSON.stringify({...payload,intentId,timestamp:Date.now()})); } catch {}
  return intentId;
}
export function attachGiftRecordIntentHash(intentId: string|undefined, txHash: string) {
  if (!intentId) return;
  try {
    const raw=window.localStorage.getItem(INTENT_PREFIX+intentId); if(!raw) return;
    const intent=JSON.parse(raw); intent.txHash=txHash;
    window.localStorage.setItem(INTENT_PREFIX+intentId, JSON.stringify(intent));
    // Đồng thời tạo pending_donation để recovery ghi nhận kèm nguyên văn message biết ơn.
    rememberPendingDonation({txHash,recipientId:intent.recipientId,senderId:intent.senderId,amount:intent.amount,tokenSymbol:intent.tokenSymbol,tokenAddress:intent.tokenAddress,chainId:intent.chainId,message:intent.message,messageTemplate:intent.messageTemplate,postId:intent.postId,timestamp:intent.timestamp});
  } catch {}
}
export function clearGiftRecordIntent(intentId?: string) { if(intentId){try{window.localStorage.removeItem(INTENT_PREFIX+intentId)}catch{}} }
export function listGiftRecordIntents(): GiftRecordIntent[] {
  const out:GiftRecordIntent[]=[];
  try{for(let i=0;i<window.localStorage.length;i++){const k=window.localStorage.key(i);if(k?.startsWith(INTENT_PREFIX)){try{out.push(JSON.parse(window.localStorage.getItem(k)||''))}catch{}}}}catch{}
  return out;
}
export function removeGiftRecordIntentById(intentId:string){clearGiftRecordIntent(intentId)}
