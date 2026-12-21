/**
 * MultiSendModeBanner — Banner hiện ở step Confirm khi gửi nhiều người.
 *
 * - Nếu FunDisperse đã deploy trên chain hiện tại: banner xanh "1 chữ ký cho cả lô".
 * - Nếu chưa deploy: banner amber "ký tuần tự (N lần)".
 */

import { Zap, AlertTriangle } from 'lucide-react';
import { MAX_RECIPIENTS_PER_TX, isDisperseAvailable } from '@/config/disperse';
import { useLanguage } from '@/i18n/LanguageContext';

interface MultiSendModeBannerProps {
  chainId: number;
  recipientCount: number;
  /** Có cần approve token trước không (lần đầu/allowance không đủ). */
  needsApproval?: boolean;
}

export function MultiSendModeBanner({
  chainId,
  recipientCount,
  needsApproval = false,
}: MultiSendModeBannerProps) {
  const { language } = useLanguage();
  if (recipientCount <= 1) return null;

  const disperseOn = isDisperseAvailable(chainId);

  if (disperseOn) {
    const batches = Math.ceil(recipientCount / MAX_RECIPIENTS_PER_TX);
    const totalSigs = batches + (needsApproval ? 1 : 0);
    return (
      <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40">
        <Zap className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
        <div className="text-xs text-emerald-700 dark:text-emerald-300">
          <p className="font-medium">
            {language === 'vi' ? <>Gửi nhanh: chỉ cần ký <strong>{totalSigs}</strong> lần cho cả{' '}
            <strong>{recipientCount}</strong> ví</> : <>Fast send: only <strong>{totalSigs}</strong> signature(s) for all{' '}
            <strong>{recipientCount}</strong> wallets</>}
          </p>
          <p className="text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">
            {needsApproval && (language === 'vi' ? <>1 lần cấp quyền token + </> : <>1 token approval + </>)}
            {batches > 1
              ? (language === 'vi' ? `${batches} chữ ký disperse (mỗi lô tối đa ${MAX_RECIPIENTS_PER_TX} ví)` : `${batches} disperse signatures (max ${MAX_RECIPIENTS_PER_TX} wallets per batch)`)
              : (language === 'vi' ? '1 chữ ký disperse duy nhất' : '1 single disperse signature')}{' '}
            {language === 'vi' ? 'qua hợp đồng FunDisperse. Mỗi ví vẫn nhận Transfer event chuẩn.' : 'via the FunDisperse contract. Each wallet still receives a standard Transfer event.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/40">
      <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
      <div className="text-xs text-amber-700 dark:text-amber-300">
        <p className="font-medium">
          {language === 'vi' ? <>Đang dùng chế độ ký tuần tự — cần ký <strong>{recipientCount}</strong> lần</> : <>Using sequential signing mode — <strong>{recipientCount}</strong> signatures needed</>}
        </p>
        <p className="text-amber-700/80 dark:text-amber-300/80 mt-0.5">
          {language === 'vi' ? 'Để bật chế độ "1 chữ ký cho cả lô", contract FunDisperse cần được deploy trên chain này.' : 'To enable "1 signature for the whole batch" mode, the FunDisperse contract needs to be deployed on this chain.'}
        </p>
      </div>
    </div>
  );
}
