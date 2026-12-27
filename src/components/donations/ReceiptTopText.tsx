import { useLanguage } from '@/i18n/LanguageContext';

/**
 * Translated text over the receipt top art (Ái Vân 27/12 21:24–21:42).
 * Vietnamese keeps the approved art with its baked banner words; every
 * other language uses the same art with those words removed, and the
 * translated banner sits inside the green ribbon itself — no overlay box.
 * The receipt code no longer sits here — it lives at the very bottom.
 */
export const ReceiptTopText = () => {
  const { t, language } = useLanguage();
  const bannerTitle = t('giftBannerTitle').replace(/🎁/g, '').trim();

  return (
    <>
      <div className="absolute inset-x-0 top-[36%] sm:top-[37%] text-center px-3">
        <div
          className="font-extrabold leading-tight"
          style={{ color: '#065f46', fontSize: 'clamp(14px, 4.6vw, 24px)', letterSpacing: '0.01em' }}
        >
          {t('donationReceiptHeader')}
        </div>
      </div>

      {language !== 'vi' && (
        <div
          data-receipt-banner-translated
          className="absolute inset-x-0 top-[61%] bottom-[13%] flex items-center justify-center text-center"
          style={{ paddingLeft: '21%', paddingRight: '14%' }}
        >
          <div
            className="font-extrabold uppercase leading-tight"
            style={{
              color: '#ffe9a8',
              fontSize: 'clamp(11px, 3.2vw, 19px)',
              letterSpacing: '0.02em',
              textShadow: '0 1px 2px rgba(4,47,36,0.55)',
            }}
          >
            {bannerTitle}
          </div>
        </div>
      )}

      <div
        className="absolute left-1/2 -translate-x-1/2 top-[87.5%] whitespace-nowrap rounded-full border border-amber-400 px-4 py-[2px] font-semibold"
        style={{
          background: 'linear-gradient(180deg,#fffef6,#fdf3d7)',
          color: '#b45309',
          fontSize: 'clamp(10px, 2.8vw, 14px)',
          boxShadow: '0 1px 4px rgba(180,130,40,0.25)',
        }}
      >
        ♡ {t('giftBannerSubtitle')} ♡
      </div>
    </>
  );
};

/** Receipt code pill, shown at the very bottom of the card. */
export const ReceiptCodePill = ({ code, className = '' }: { code: string; className?: string }) => (
  <div
    data-receipt-code-bottom
    className={`inline-flex items-center justify-center gap-1.5 rounded-full border border-amber-400 px-2.5 py-[3px] text-[10px] sm:text-[11px] font-semibold whitespace-nowrap ${className}`}
    style={{ background: 'linear-gradient(180deg,#fffef6,#fdf3d7)', color: '#7c5a12' }}
  >
    <span aria-hidden="true" className="text-amber-500 text-[9px]">✦</span>
    #{code.slice(0, 16)}
    <span aria-hidden="true" className="text-amber-500 text-[9px]">✦</span>
  </div>
);
