/**
 * SR-2: Gift Dialog — Shared types
 */

export interface ResolvedRecipient {
  isExternal?: boolean;
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  walletAddress: string | null;
  btcAddress?: string | null;
  hasVerifiedWallet?: boolean;
}

export interface MultiSendResult {
  recipient: ResolvedRecipient;
  success: boolean;
  txHash?: string;
  error?: string;
}

export interface GiftDialogFlowState {
  flowStep: 'form' | 'confirm' | 'celebration';
  resolvedRecipients: ResolvedRecipient[];
  multiSendProgress: {
    current: number;
    total: number;
    results: MultiSendResult[];
  } | null;
  isMultiSending: boolean;
  currentSendingIndex: number;
}

export function getStepConfig(language: string): Record<string, { label: string; progress: number }> {
  const vi = language === 'vi';
  return {
    idle: { label: '', progress: 0 },
    signing: { label: vi ? 'Vui lòng xác nhận trong ví...' : 'Please confirm in your wallet...', progress: 15 },
    broadcasted: { label: vi ? 'Giao dịch đã được gửi lên mạng' : 'Transaction broadcast to the network', progress: 35 },
    confirming: { label: vi ? 'Đang chờ xác nhận từ blockchain...' : 'Waiting for blockchain confirmation...', progress: 60 },
    finalizing: { label: vi ? 'Đang ghi nhận vào hệ thống...' : 'Recording in the system...', progress: 85 },
    success: { label: vi ? 'Hoàn tất!' : 'Done!', progress: 100 },
    timeout: { label: vi ? 'Chưa nhận được xác nhận kịp thời' : 'Confirmation not received in time', progress: 70 },
  };
}

export const STEP_CONFIG: Record<string, { label: string; progress: number }> = getStepConfig('vi');
