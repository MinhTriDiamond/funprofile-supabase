import { Copy } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useLanguage } from '@/i18n/LanguageContext';
import { BTC_MAINNET } from '@/lib/chainTokenMapping';
import type { ResolvedRecipient } from './types';

interface RecipientDetailsProps {
  recipient: ResolvedRecipient;
  selectedChainId: number;
  onCopyAddress: (address: string) => void;
  onSelect?: () => void;
}

/** Chỉ hiển thị rút gọn (đầu + cuối); nút sao chép vẫn copy đầy đủ địa chỉ dùng để giao dịch. */
const shortAddr = (addr: string) =>
  addr.length > 12 ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : addr;

export function RecipientDetails({ recipient, selectedChainId, onCopyAddress, onSelect }: RecipientDetailsProps) {
  const { tDynamic } = useLanguage();
  const isBtc = selectedChainId === BTC_MAINNET;
  const address = isBtc ? recipient.btcAddress : recipient.walletAddress;
  const identityLabel = recipient.isExternal ? address || recipient.id : `@${recipient.username}`;
  const identity = <>
    <Avatar className="h-10 w-10 shrink-0">
      <AvatarImage src={recipient.avatarUrl || ''} alt="" />
      <AvatarFallback className="bg-primary/10 text-primary">{recipient.username?.[0]?.toUpperCase() || '?'}</AvatarFallback>
    </Avatar>
    <div className="min-w-0 flex-1">
      <p className="break-words text-sm font-medium text-foreground">{recipient.displayName || recipient.username}</p>
      <p className="break-all text-xs text-muted-foreground">{recipient.isExternal ? tDynamic({vi:'Chưa liên kết tài khoản FUN.Rich',en:'Not linked to a FUN.Rich account'}) : `@${recipient.username}`}</p>
    </div>
  </>;
  return <div className="min-w-0 flex-1 space-y-2">
    {onSelect ? <button type="button" onClick={onSelect} className="flex w-full items-center gap-3 rounded-md text-left hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" aria-label={tDynamic({vi:`Chọn ${identityLabel}`,en:`Select ${identityLabel}`})}>{identity}</button>
      : <div className="flex items-center gap-3">{identity}</div>}
    {address ? <div className="flex min-w-0 items-start gap-1">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{tDynamic({vi:isBtc ? 'Ví nhận BTC' : 'Ví nhận EVM',en:isBtc ? 'BTC receiving wallet' : 'EVM receiving wallet'})}</p>
        <p className="break-all font-mono text-xs leading-relaxed text-foreground">{shortAddr(address)}</p>
      </div>
      <button type="button" onClick={(event) => { event.stopPropagation(); onCopyAddress(address); }} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" aria-label={tDynamic({vi:`Sao chép địa chỉ ví ${identityLabel}`,en:`Copy wallet address ${identityLabel}`})}>
        <Copy className="h-4 w-4" />
      </button>
    </div> : <p className="text-xs text-destructive">{tDynamic({vi:isBtc ? 'Chưa có ví nhận BTC cho mạng đã chọn' : 'Chưa có ví nhận EVM cho mạng đã chọn',en:isBtc ? 'No BTC receiving wallet for the selected network' : 'No EVM receiving wallet for the selected network'})}</p>}
  </div>;
}
