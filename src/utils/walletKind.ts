/** Pure wallet-kind recognition, no browser or wagmi imports. */

export type WalletKind = 'metamask' | 'trust' | 'rainbow' | 'bitget' | 'coinbase' | 'unknown';

function normalizeWalletLabel(v?: string | null): string {
  return (v || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
}

function kindFromLabel(v: string): WalletKind {
  if (!v) return 'unknown';
  if (v.includes('metamask') || v === 'io.metamask') return 'metamask';
  if (v.includes('trust')) return 'trust';
  if (v.includes('rainbow')) return 'rainbow';
  if (v.includes('bitget') || v.includes('bitkeep')) return 'bitget';
  if (v.includes('coinbase')) return 'coinbase';
  return 'unknown';
}

/**
 * Nhận diện loại ví theo thứ tự: connector id, tên connector đã chuẩn hóa,
 * rồi metadata phiên WalletConnect. Trước đây `connectorId || connectorName`
 * làm tên ví bị bỏ qua khi id chỉ là "walletConnect" chung chung.
 * Ví không xác định được thì không đoán deep-link, hướng dẫn mở thủ công.
 */
export function detectWalletKind(
  connectorId?: string | null,
  connectorName?: string | null,
  sessionWalletName?: string | null,
): WalletKind {
  for (const label of [connectorId, connectorName, sessionWalletName]) {
    const kind = kindFromLabel(normalizeWalletLabel(label));
    if (kind !== 'unknown') return kind;
  }
  return 'unknown';
}


/**
 * Reopen-wallet kind resolution after a page reload: the live connector
 * wins, then the wallet kind remembered from the earlier send on this
 * device. A remembered kind is evidence from this device's own earlier
 * connection, never a guess; with neither, stay unknown and do not
 * fabricate a deep link.
 */
export function resolveReopenWalletKind(
  detected: WalletKind,
  remembered?: string | null,
): WalletKind {
  if (detected !== 'unknown') return detected;
  const kind = kindFromLabel(normalizeWalletLabel(remembered));
  return kind;
}
