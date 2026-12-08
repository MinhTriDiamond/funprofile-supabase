import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PencilLine, CirclePlus, Clapperboard, Video, Wallet } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { GiftNavButton } from '@/components/donations/GiftNavButton';
import { ValentineMusicButton } from './ValentineMusicButton';

export function HeaderGridMenu({ isLoggedIn, onStartLive }: { isLoggedIn: boolean; onStartLive: () => void }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { t, tDynamic } = useLanguage();
  const go = (path: string) => { setOpen(false); navigate(path); };
  const createItems = [
    { label: t('navCreatePostMenu'), icon: PencilLine, action: () => go('/?compose=post') },
    { label: t('navCreateStoryMenu'), icon: CirclePlus, action: () => go('/?compose=story_media') },
    { label: t('navCreateReelMenu'), icon: Clapperboard, action: () => go('/reels?create=1') },
    { label: t('navGoLiveMenu'), icon: Video, action: () => { setOpen(false); onStartLive(); } },
  ];
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <button type="button" className="fun-icon-btn shrink-0" aria-label="Menu" title="Menu">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-primary" aria-hidden="true" focusable="false">
          {[2, 10, 18].flatMap(y => [2, 10, 18].map(x => <rect key={`${x}-${y}`} x={x} y={y} width="5" height="5" rx="1" fill="currentColor" />))}
        </svg>
      </button>
    </PopoverTrigger>
    <PopoverContent forceMount align="end" sideOffset={8} aria-label="Menu"
      className="w-[360px] max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain p-4 rounded-2xl data-[state=closed]:hidden">
      <h2 className="text-lg font-bold text-foreground">Menu</h2>
      <h3 className="mt-3 mb-2 text-sm font-semibold text-muted-foreground">{tDynamic({vi: 'Tạo mới', en: 'Create'})}</h3>
      <div className="grid grid-cols-2 gap-2">
        {createItems.map(({label, icon: Icon, action}) => <button key={label} type="button" onClick={action}
          className="flex min-h-20 min-w-0 flex-col items-start justify-center gap-2 rounded-xl border border-border bg-muted/40 p-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Icon className="h-5 w-5 shrink-0 text-primary" /><span className="break-words">{label}</span>
        </button>)}
      </div>
      <h3 className="mt-4 mb-3 border-t border-border pt-3 text-sm font-semibold text-muted-foreground">{tDynamic({vi: 'Khám phá & công cụ', en: 'Explore & tools'})}</h3>
      <div className="flex items-start justify-around gap-3 text-center text-xs">
        {isLoggedIn && <div className="flex min-w-0 flex-col items-center gap-2"><GiftNavButton variant="desktop" /><span>{t('gift')}</span></div>}
        <div className="flex min-w-0 flex-col items-center gap-2">
          <button type="button" className="fun-icon-btn-gold" aria-label={t('navWallet')} onClick={() => go('/wallet')}><Wallet className="h-5 w-5 text-gold" /></button>
          <span>{t('navWallet')}</span>
        </div>
        <div className="flex min-w-0 flex-col items-center gap-2"><ValentineMusicButton variant="desktop" /><span>{t('musicControl')}</span></div>
      </div>
    </PopoverContent>
  </Popover>;
}
