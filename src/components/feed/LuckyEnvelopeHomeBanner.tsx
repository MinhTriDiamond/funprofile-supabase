import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { luckyEnvelopeWelcomeImage } from '@/assets/lucky-envelope-welcome';
import { luckyEnvelopeOpenImage } from '@/assets/lucky-envelope-open';
import { luckyEnvelopeOpenBgImage } from '@/assets/lucky-envelope-open-bg';
import { camlyCoinLuckyImage as camlyCoinImage } from '@/assets/camly-coin-lucky';
import { bitcoinCoinLuckyImage as bitcoinCoinImage } from '@/assets/bitcoin-coin-lucky';
import { usdtCoinLuckyImage as usdtCoinImage } from '@/assets/usdt-coin-lucky';
import { funMoneyCoinImage } from '@/assets/fun-money-coin-lucky';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useAccountCapabilities } from '@/hooks/useAccountCapabilities';
import { GIFT_REGISTRATION_REQUIRED_MESSAGE } from '@/lib/giftEligibility';
import { supabase } from '@/integrations/supabase/client';
import { useAccount, useConnect, useSwitchChain, useWriteContract } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { createPublicClient, fallback, http } from 'viem';
import { bsc } from 'viem/chains';
import {
  LUCKY_ENVELOPE_AUTO_ESCROW_LOCKED_MESSAGE, LUCKY_ENVELOPE_AUTO_ESCROW_READY,
  LUCKY_ENVELOPE_CHAIN_ID, LUCKY_ENVELOPE_ESCROW_ABI, LUCKY_ENVELOPE_ESCROW_ADDRESS,
  LUCKY_ENVELOPE_TOKENS, formatRawAmount,
} from '@/lib/luckyEnvelopeReal';
import { LuckyRoundList, fmtRoundAmount, markRoundClaimed, scopeLabel, useLuckyEnvelopeRounds, type LuckyRound } from './LuckyEnvelopeRounds';
import { cancelLuckyOpenRequest, requestOpenLuckyEnvelope, type LuckyOpenRequest } from '@/lib/luckyEnvelopeRequests';
import { isWrongAngelHuuKietAccount } from '@/lib/loveHubMembers';

/**
 * Bao Lì Xì Yêu Thương trên trang chủ .
 *
 * Vị trí cố định thay cho slot banner Giáng Sinh cũ:
 * - Máy tính: dưới vòng FUN Ecosystem ở cột trái (slot #lucky-envelope-home-slot).
 * - Điện thoại: đầu cột giữa trang chủ.
 * Vừa mở trang chủ, hình chào đón hiện giữa màn hình một lần mỗi phiên;
 * bấm Đóng (X), hình thu nhỏ chạy xuống đúng vị trí cố định đó.
 * Bấm vào hình đã nằm yên để mở bao tung tóe CAMLY/USDT.
 */

type Asset = 'CAMLY' | 'USDT';
type Phase = 'intro' | 'flying' | 'settled';
type OpenMode = 'reveal' | 'hung';

const SEEN_KEY = 'fun-lucky-envelope-home-seen-v1';
const FLY_MS = 820;
type HungEnvelope = { usdt: number; camly: number; recipients: number; remaining: number; split: string; scope?: string; wish?: string; selectedPeople?: string[]; txHash?: string };
const HUNG_KEY = 'fun-lucky-envelope-hung-v1';

function safeRawBigInt(value: unknown): bigint {
  try {
    if (typeof value === 'bigint') return value;
    if (typeof value === 'number') return Number.isFinite(value) ? BigInt(Math.trunc(value)) : 0n;
    if (typeof value === 'string') {
      const clean = value.trim();
      return /^-?\d+$/.test(clean) ? BigInt(clean) : 0n;
    }
  } catch { return 0n; }
  return 0n;
}
const fmtNum = (n: number, max = 2) => n.toLocaleString('vi-VN', { maximumFractionDigits: max });
function readHung(): HungEnvelope | null {
  try {
    const raw = window.sessionStorage.getItem(HUNG_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as HungEnvelope;
    return v && /^0x[a-fA-F0-9]{64}$/.test(v.txHash || '') && (v.usdt > 0 || v.camly > 0) && v.recipients > 0 ? v : null;
  } catch { return null; }
}
function playCelebrationSound() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.09;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(gain).connect(ctx.destination); osc.start(t); osc.stop(t + 0.45);
    });
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.18, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const noise = ctx.createBufferSource(); noise.buffer = buffer;
    const ng = ctx.createGain(); ng.gain.value = 0.08;
    const filter = ctx.createBiquadFilter(); filter.type = 'highpass'; filter.frequency.value = 1800;
    noise.connect(filter).connect(ng).connect(ctx.destination); noise.start();
  } catch { /* Không phát được âm thanh thì bao vẫn mở bình thường. */ }
}

function playRichCelebration() {
  // Tiếng xu leng keng rich rich rich nhiều lớp như nhận quà, không giọng đọc.
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    const master = ctx.createGain(); master.gain.value = 1; master.connect(comp);
    // Mưa xu rich rich rich ba đợt như nhận gift: mỗi xu hai lớp kim loại, tỏa hai tai
    for (let wave = 0; wave < 3; wave++) {
      for (let i = 0; i < 26; i++) {
        const t = ctx.currentTime + wave * 0.38 + i * 0.032 + Math.random() * 0.025;
        const base = 2600 + Math.random() * 2800;
        const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        if (pan) { pan.pan.value = Math.random() * 1.4 - 0.7; pan.connect(master); }
        [1, 1.51].forEach((mult, k) => {
          const osc = ctx.createOscillator(); const gain = ctx.createGain();
          osc.type = 'sine'; osc.frequency.value = base * mult;
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.exponentialRampToValueAtTime((k ? 0.05 : 0.11) + Math.random() * 0.05, t + 0.006);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2 + Math.random() * 0.16);
          osc.connect(gain).connect(pan || master); osc.start(t); osc.stop(t + 0.42);
        });
      }
    }
    // Lớp chuông vàng ngân vang
    [1318.5, 1568, 2093, 2637].forEach((freq, i) => {
      const t = ctx.currentTime + 0.08 + i * 0.13;
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      osc.connect(gain).connect(master); osc.start(t); osc.stop(t + 1.15);
    });
    // Lớp pháo giấy pop
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const noise = ctx.createBufferSource(); noise.buffer = buffer;
    const ng = ctx.createGain(); ng.gain.value = 0.1;
    const filter = ctx.createBiquadFilter(); filter.type = 'highpass'; filter.frequency.value = 1600;
    noise.connect(filter).connect(ng).connect(master); noise.start();
  } catch { /* Không phát được thì bao vẫn mở bình thường. */ }
  try { window.speechSynthesis?.cancel(); } catch { /* Chỉ giữ tiếng rich rich rich, không giọng đọc. */ }
}

const styles = `
  .leh-overlay{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;height:100dvh;max-height:100dvh;padding:max(8px,env(safe-area-inset-top)) 8px max(8px,env(safe-area-inset-bottom));box-sizing:border-box;background:rgba(4,60,42,.78);backdrop-filter:none;-webkit-backdrop-filter:none;overscroll-behavior:contain}
  .leh-list-card{width:min(620px,100%);height:min(100%,760px);max-height:100%;min-height:0;overflow:hidden;display:flex;flex-direction:column;align-items:stretch;text-align:center}
  .leh-list-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:2px 2px 6px;scrollbar-gutter:stable}
  .leh-list-actions{flex:none;display:grid;gap:0;padding-top:6px}.leh-list-actions .leh-send{width:100%;min-width:0;margin-top:0;padding:9px 14px;font-size:15px;line-height:1.15;white-space:nowrap}
  @media(max-width:640px){.leh-list-card{border-radius:20px;padding:12px 10px 10px}.leh-list-card .leh-hny{font-size:clamp(22px,7vw,30px);margin-top:2px;padding:0 42px}.leh-list-card .leh-wish{font-size:13px;line-height:1.4}.leh-list-actions .leh-send{padding:9px 12px;font-size:15px}}
  .leh-overlay .leh-list-card{position:relative;z-index:1;opacity:1;visibility:visible;transform:none;filter:none;width:min(620px,calc(100vw - 16px));height:min(860px,calc(100dvh - 16px));max-height:calc(100dvh - 16px);overflow:hidden;flex-direction:column;flex-wrap:nowrap;align-items:stretch;justify-content:flex-start;column-gap:0}
  @media(max-width:640px){.leh-overlay .leh-list-card{width:calc(100vw - 16px);height:calc(100dvh - 16px);max-height:calc(100dvh - 16px)}}
  .leh-card{width:min(920px,calc(100vw - 16px));max-height:calc(100dvh - 16px);text-align:center;background:transparent;border:0;border-radius:0;padding:0;box-shadow:none;animation:none}
  .leh-card-opened{position:relative;width:min(700px,100%);max-height:calc(100dvh - 16px);overflow:hidden;display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:center;column-gap:12px;background:radial-gradient(circle at 50% -10%,rgba(87,168,92,.55),transparent 55%),linear-gradient(165deg,#1a7d45 0%,#166534 45%,#0d4a2a 100%);border:3px solid #f6d365;border-radius:24px;padding:8px 14px 10px;box-shadow:0 24px 60px rgba(0,0,0,.42),0 0 38px rgba(246,211,101,.6),inset 0 2px 0 rgba(255,255,255,.7),inset 0 -18px 34px rgba(4,80,55,.45);box-sizing:border-box}
  .leh-open-art{position:relative;flex:0 0 auto;width:min(100%,max(150px,calc((100dvh - 330px)*16/9)));margin:0 auto;border-radius:18px;overflow:hidden;border:2px solid #f6d365;box-shadow:0 14px 34px rgba(4,80,55,.45),0 0 24px rgba(246,211,101,.5);cursor:pointer;flex:none}
  .leh-open-art img{display:block;width:100%;height:auto;max-height:calc(100dvh - 330px);object-fit:contain;object-position:center}
  .leh-open-art .leh-reveal-send{left:40.4%;bottom:24.2%;width:19.2%;min-height:7.6%}
  .leh-open-spacer{flex:1;width:100%;cursor:pointer;position:relative}
  .leh-open-send{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:9;width:min(340px,62%);padding:13px 20px;border:2px solid #fff7cc;border-radius:999px;background:linear-gradient(180deg,#fff3b0,#ffd93b 55%,#f5a623);color:#b91c1c;font-size:clamp(20px,4vw,28px);font-weight:1000;cursor:pointer;box-shadow:0 10px 26px rgba(0,0,0,.4),0 0 24px rgba(255,205,46,.8);animation:leh-send-breathe 1.8s ease-in-out infinite}
  .leh-open-send:active{transform:translateX(-50%) scale(.97)}
  .leh-card-opened .leh-hny{flex-basis:100%;margin-top:2px;font-size:clamp(18px,3.4dvh,26px);line-height:1.1;color:#ffe45c;text-shadow:0 2px 0 #7c2d12,0 4px 16px rgba(0,0,0,.55)}
  .leh-card-opened .leh-amount{flex-basis:100%;margin-top:0;font-size:clamp(21px,4.2dvh,31px);line-height:1.1;color:#ffe45c;text-shadow:0 2px 0 #7c2d12,0 4px 16px rgba(0,0,0,.55)}
  .leh-card-opened .leh-wish{flex-basis:100%;margin-top:2px;font-size:12.5px;line-height:1.32;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.75);max-width:620px}
  .leh-card-opened>.leh-later,.leh-card-opened>.leh-send{flex:0 0 calc(50% - 6px);width:calc(50% - 6px);min-width:0;margin-top:6px;min-height:40px;padding:7px 8px;font-size:13.5px;line-height:1.15;background:linear-gradient(180deg,#57a85c 0%,#1a7d45 45%,#1f6230 100%);border:2px solid #ffe98a;box-shadow:0 8px 22px rgba(4,80,55,.4),inset 0 2px 0 rgba(255,255,255,.45),inset 0 -4px 0 rgba(13,74,42,.6),0 0 18px rgba(87,168,92,.5)}
  .leh-art{position:relative;display:block;width:min(100%,calc((100dvh - 32px)*16/9));max-width:100%;margin:0 auto;padding:0;cursor:pointer;border-radius:18px;overflow:hidden;border:0;box-shadow:0 18px 44px rgba(0,0,0,.38);background:transparent}
  .leh-art img{display:block;width:100%;max-width:100%;height:auto;max-height:calc(100dvh - 32px);object-fit:contain;object-position:center}
  .leh-open-art .leh-burst{top:42%}
  .leh-art-wrap{position:relative;border-radius:18px;overflow:hidden;border:2px solid rgba(253,230,138,.95);box-shadow:0 16px 36px rgba(127,29,29,.35);background:#7f1d1d;cursor:pointer}
  .leh-art-wrap{width:min(100%,calc((100dvh - 32px)*16/9));max-width:100%;margin:0 auto}.leh-art-wrap img{display:block;width:100%;max-width:100%;height:auto;max-height:calc(100dvh - 32px);object-fit:contain;object-position:center}
  .leh-art-wrap .leh-burst{top:42%}
  @keyframes leh-reveal-breathe{0%,100%{transform:translateY(4px) scale(.985);box-shadow:0 0 30px 10px rgba(255,205,46,.98),0 0 76px 26px rgba(255,150,0,.72),inset 0 0 26px rgba(255,255,210,.9)}50%{transform:translateY(-7px) scale(1.035);box-shadow:0 0 50px 18px rgba(255,240,140,1),0 0 110px 42px rgba(255,150,0,.95),inset 0 0 40px rgba(255,255,230,1)}}
  .leh-reveal-send{position:absolute;left:40.4%;bottom:24.2%;z-index:9;width:19.2%;min-height:7.6%;overflow:visible;border:0;border-radius:999px;background:transparent;color:transparent;cursor:pointer;animation:leh-reveal-breathe 1.05s ease-in-out infinite}
  .leh-reveal-send:before{content:"";position:absolute;top:0;bottom:0;left:-70%;width:45%;background:linear-gradient(105deg,transparent,rgba(255,255,230,.9),transparent);transform:skewX(-18deg);animation:leh-sheen 1.8s ease-in-out infinite;pointer-events:none}
  .leh-reveal-send:active{transform:scale(.97)}
  .leh-welcome-open{position:absolute;left:39%;top:81.5%;z-index:9;width:20.5%;height:9%;border:0;border-radius:999px;background:transparent;color:transparent;cursor:pointer;box-shadow:0 0 18px 4px rgba(255,205,46,.55);animation:leh-glow 1.05s ease-in-out infinite}@keyframes leh-glow{0%,100%{transform:translateY(4px) scale(.985);box-shadow:0 0 26px 8px rgba(255,205,46,.95),0 0 64px 22px rgba(255,150,0,.65),inset 0 0 22px rgba(255,255,210,.85)}50%{transform:translateY(-7px) scale(1.035);box-shadow:0 0 44px 16px rgba(255,240,140,1),0 0 96px 36px rgba(255,150,0,.9),inset 0 0 34px rgba(255,255,230,1)}}.leh-tap-hand{position:absolute;right:-4%;top:38%;z-index:10;font-size:clamp(26px,4.5vw,46px);line-height:1;pointer-events:none;filter:drop-shadow(0 3px 5px rgba(0,0,0,.45)) drop-shadow(0 0 10px rgba(255,220,90,.95));animation:leh-tap-press 1.05s ease-in-out infinite}@keyframes leh-tap-press{0%,100%{transform:translate(6px,-4px) rotate(-18deg) scale(1)}45%{transform:translate(-3px,4px) rotate(-18deg) scale(.86)}60%{transform:translate(-3px,4px) rotate(-18deg) scale(.9)}}.leh-sample{margin-top:12px;color:#ecfdf5;font-size:13px;font-weight:800}
  .leh-assets{display:flex;gap:10px;margin:12px 0 0}
  .leh-assets button{flex:1;padding:12px;border-radius:999px;border:2px solid rgba(253,230,138,.75);background:rgba(255,255,255,.14);color:#fff;font-weight:1000;cursor:pointer;font-size:15px}
  .leh-assets button.leh-on{background:linear-gradient(180deg,#fde68a,#d9a441);color:#713f12}
  .leh-cta{position:relative;overflow:hidden;width:100%;margin-top:14px;border:2px solid #fde68a;border-radius:999px;padding:15px;background:linear-gradient(180deg,#f87171,#dc2626 55%,#991b1b);color:#fff;font-size:17px;font-weight:1000;cursor:pointer;animation:leh-breathe 1.8s ease-in-out infinite}
  .leh-cta:before{content:"";position:absolute;top:0;bottom:0;left:-70%;width:45%;background:linear-gradient(105deg,transparent,rgba(255,247,204,.75),transparent);transform:skewX(-18deg);animation:leh-sheen 1.8s ease-in-out infinite;pointer-events:none}
  .leh-cta:active{transform:scale(.97)}
  .leh-send{position:relative;overflow:hidden;width:100%;margin-top:14px;border:2px solid #fde68a;border-radius:999px;padding:15px;background:linear-gradient(180deg,#059669,#065f46);color:#fff;font-size:17px;font-weight:1000;cursor:pointer;animation:leh-send-breathe 2.4s ease-in-out infinite}
  .leh-send:active{transform:scale(.97)}
  .leh-claim-cta{position:relative;overflow:hidden;flex:0 0 min(560px,94%);width:min(560px,94%);margin-top:7px;border:3px solid #fff7cc;border-radius:999px;padding:8px 16px;background:linear-gradient(180deg,#fff3b0,#ffd93b 48%,#f59e0b);color:#991b1b;font-size:clamp(17px,3dvh,22px);line-height:1.15;font-weight:1000;cursor:pointer;box-shadow:0 0 24px 6px rgba(255,205,46,.95),0 0 58px 16px rgba(255,150,0,.65),inset 0 2px 0 #fff;animation:leh-claim-glow 1.05s ease-in-out infinite}
  .leh-claim-cta:before{content:"";position:absolute;top:0;bottom:0;left:-70%;width:45%;background:linear-gradient(105deg,transparent,rgba(255,255,255,.95),transparent);transform:skewX(-18deg);animation:leh-sheen 1.8s ease-in-out infinite;pointer-events:none}
  .leh-claim-cta:active{transform:scale(.97)}
  .leh-claim-cta:disabled{cursor:default;filter:saturate(.75);animation:none}
  .leh-back-choose{flex:0 0 min(560px,94%);width:min(560px,94%);margin-top:8px;border:3px solid #fff7cc;border-radius:999px;padding:11px 18px;background:linear-gradient(180deg,#22c55e,#15803d 55%,#14532d);color:#fff;font-size:clamp(18px,3.2dvh,23px);line-height:1.15;font-weight:1000;cursor:pointer;box-shadow:0 10px 24px rgba(0,0,0,.35),0 0 24px rgba(34,197,94,.75),inset 0 2px 0 rgba(255,255,255,.65)}
  .leh-back-choose:active{transform:scale(.97)}
  @keyframes leh-claim-glow{0%,100%{transform:translateY(2px) scale(.99);box-shadow:0 0 22px 5px rgba(255,205,46,.9),0 0 48px 12px rgba(255,150,0,.55),inset 0 2px 0 #fff}50%{transform:translateY(-3px) scale(1.025);box-shadow:0 0 38px 12px rgba(255,240,140,1),0 0 78px 24px rgba(255,150,0,.85),inset 0 2px 0 #fff}}
  .leh-card-opened>div{flex-basis:100%}.leh-card-opened>.leh-open-art{flex-basis:auto}.leh-list-card>div,.leh-list-card .leh-hny,.leh-list-card .leh-wish{flex-basis:auto}.leh-list-card>.leh-list-scroll{flex:1 1 auto;min-height:0}
  @media(max-width:640px){.leh-overlay{padding:max(6px,env(safe-area-inset-top)) 6px max(6px,env(safe-area-inset-bottom))}.leh-card-opened:not(.leh-list-card){width:calc(100vw - 12px);max-height:calc(100dvh - 12px);padding:6px 8px 8px;border-radius:20px}.leh-open-art{width:min(100%,calc(19dvh*16/9))}.leh-card-opened:not(.leh-list-card) .leh-hny{font-size:clamp(18px,3.1dvh,23px)}.leh-card-opened:not(.leh-list-card) .leh-amount{font-size:clamp(21px,3.9dvh,27px);overflow-wrap:anywhere}.leh-card-opened:not(.leh-list-card) .leh-wish{font-size:12.5px;line-height:1.28;overflow-wrap:anywhere}.leh-claim-cta,.leh-back-choose{width:min(560px,100%);flex-basis:min(560px,100%);padding:8px 12px;font-size:19px}.leh-card-opened:not(.leh-list-card)>.leh-later,.leh-card-opened:not(.leh-list-card)>.leh-send{min-height:44px;padding:6px 4px;font-size:12.5px;white-space:normal}.leh-close{right:6px;top:6px;height:38px;width:38px}.leh-list-card .leh-hny{padding:0 38px}.leh-hung-actions button{white-space:normal;line-height:1.15}}
  @media(max-height:560px){.leh-card-opened:not(.leh-list-card){padding:6px 12px 8px}.leh-open-art{width:min(100%,max(140px,calc((100dvh - 300px)*16/9)))}.leh-card-opened:not(.leh-list-card) .leh-hny{font-size:20px}.leh-card-opened:not(.leh-list-card) .leh-amount{font-size:24px}.leh-card-opened:not(.leh-list-card) .leh-wish{font-size:12px;line-height:1.28}.leh-claim-cta{margin-top:6px;padding:8px 16px;font-size:19px}.leh-card-opened:not(.leh-list-card)>.leh-later,.leh-card-opened:not(.leh-list-card)>.leh-send{margin-top:5px;padding:6px 8px;font-size:13px}}
  .leh-later{width:auto;min-width:180px;margin-top:10px;padding:9px 26px;border:2px solid rgba(253,230,138,.8);border-radius:999px;padding:12px;background:rgba(255,255,255,.12);color:#fff;font-size:15px;font-weight:900;cursor:pointer}
  .leh-close{position:absolute;right:10px;top:10px;z-index:5;display:inline-flex;height:40px;width:40px;align-items:center;justify-content:center;border:0;border-radius:999px;background:rgba(255,255,255,.92);color:#064e3b;box-shadow:0 6px 16px rgba(0,0,0,.3);cursor:pointer}
  .leh-hung{margin-top:10px;border:2px solid #fbbf24;border-radius:16px;padding:8px;background:radial-gradient(circle at 50% 0%,rgba(253,230,138,.75),transparent 55%),linear-gradient(165deg,#7f1d1d,#dc2626 55%,#991b1b);box-shadow:0 10px 24px rgba(153,27,27,.38),0 0 18px rgba(251,191,36,.45);animation:leh-breathe 2s ease-in-out infinite;text-align:center}
  .leh-hung .leh-art{display:block;width:100%;padding:0;border:0;background:transparent;cursor:pointer}
  .leh-hung .leh-art img{display:block;width:100%;height:auto;aspect-ratio:1671/941;object-fit:contain;object-position:center;border-radius:12px}
  .leh-hung-info{color:#fff7cc;font-weight:1000;line-height:1.4;margin-top:6px;font-size:12.5px}
  .leh-hung-actions{display:flex;gap:6px;margin-top:7px;width:100%;min-width:0;overflow:hidden}
  .leh-hung-actions button{flex:1 1 0;min-width:0;width:auto;margin-top:0;padding:8px 4px;font-size:clamp(11px,3.4vw,13px);line-height:1.15;white-space:normal;overflow-wrap:anywhere}
  .leh-hny{margin-top:14px;font-size:clamp(26px,6vw,40px);font-weight:1000;color:#fde68a;text-shadow:0 3px 14px rgba(0,0,0,.4)}
  .leh-amount{margin-top:14px;font-size:clamp(30px,7vw,44px);font-weight:1000;color:#fde68a;text-shadow:0 3px 12px rgba(0,0,0,.35)}
  .leh-wish{margin-top:6px;color:#ecfdf5;font-size:15px;line-height:1.55}
  .leh-settled{margin-top:12px}
  .leh-settled .leh-art{border-radius:16px}
  .leh-send-next{width:100%;margin-top:8px;border:2px solid #fff7cc;border-radius:999px;padding:11px 8px;background:linear-gradient(180deg,#fff3b0,#ffd93b 55%,#f5a623);color:#7c2d12;font-size:15px;font-weight:1000;cursor:pointer;animation:leh-send-breathe 1.8s ease-in-out infinite}
  .leh-settled-cta{width:100%;margin-top:8px;border:2px solid #fde68a;border-radius:999px;padding:10px 8px;background:linear-gradient(180deg,#f87171,#991b1b);color:#fff;font-size:14px;font-weight:1000;cursor:pointer;animation:leh-breathe 2.2s ease-in-out infinite}
  .leh-placeholder{margin-top:12px}
  .leh-placeholder div:first-child{aspect-ratio:1952/1088;border-radius:16px;background:rgba(6,78,59,.12)}
  .leh-placeholder div:last-child{height:42px;margin-top:8px;border-radius:999px;background:rgba(220,38,38,.12)}
  .leh-burst{position:absolute;left:50%;top:58%;width:0;height:0;z-index:8;pointer-events:none}
  .leh-coin{position:absolute;background:transparent;animation:leh-coin-fly 1.55s cubic-bezier(.15,.75,.3,1) forwards}
  .leh-coin img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 5px 8px rgba(0,0,0,.35)) drop-shadow(0 0 7px rgba(251,191,36,.75))}
  @keyframes leh-pop{from{transform:scale(.72) translateY(36px);opacity:0}to{transform:scale(1) translateY(0);opacity:1}}
  @keyframes leh-breathe{0%,100%{border-color:#fbbf24;box-shadow:0 10px 20px rgba(153,27,27,.32),0 0 0 0 rgba(251,191,36,.45)}50%{border-color:#fff7cc;box-shadow:0 12px 26px rgba(153,27,27,.42),0 0 30px 8px rgba(251,191,36,.55)}}
  @keyframes leh-send-breathe{0%,100%{box-shadow:0 10px 20px rgba(6,95,70,.3),0 0 0 0 rgba(251,191,36,.35)}50%{box-shadow:0 12px 24px rgba(6,95,70,.38),0 0 22px 5px rgba(251,191,36,.42)}}
  @keyframes leh-sheen{0%,55%{left:-70%}90%,100%{left:125%}}
  @keyframes leh-coin-fly{0%{transform:translate(0,0) rotate(0deg) scale(.45);opacity:0}12%{opacity:1}70%{opacity:1}100%{transform:translate(var(--leh-x),var(--leh-y)) rotate(var(--leh-r)) scale(1);opacity:0}}
  @media(prefers-reduced-motion:reduce){.leh-card,.leh-cta,.leh-cta:before,.leh-send,.leh-settled-cta,.leh-reveal-send,.leh-welcome-open,.leh-tap-hand{animation:none}.leh-burst{display:none}}
`;

function matchMediaSafe(query: string): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : false;
  } catch {
    return false;
  }
}

function CoinBurst({ asset, burstKey, mixed = false }: { asset: Asset; burstKey: number; mixed?: boolean }) {
  if (!burstKey) return null;
  const coins = Array.from({ length: 24 }, (_, index) => {
    const angle = (index / 24) * Math.PI * 2 + (index % 4) * 0.09;
    const distance = 118 + (index % 4) * 30;
    return {
      x: `${Math.cos(angle) * distance}px`,
      y: `${Math.sin(angle) * distance - 46}px`,
      r: `${(index % 2 ? 1 : -1) * (120 + (index % 5) * 18)}deg`,
      delay: `${(index % 7) * 28}ms`,
    };
  });
  const coinImages = [bitcoinCoinImage, camlyCoinImage, funMoneyCoinImage, usdtCoinImage];
  return (
    <span className="leh-burst" key={burstKey} aria-hidden="true">
      {coins.map((coin, index) => (
        <span
          key={index}
          className="leh-coin"
          style={
            {
              '--leh-x': coin.x,
              '--leh-y': coin.y,
              '--leh-r': coin.r,
              animationDelay: coin.delay,
              width: 46 + (index % 4) * 6,
              height: 46 + (index % 4) * 6,
              marginLeft: -(23 + (index % 4) * 3),
              marginTop: -(23 + (index % 4) * 3),
              left: 0,
              top: 0,
            } as CSSProperties
          }
        >
          <img src={coinImages[index % coinImages.length]} alt="" draggable={false} />
        </span>
      ))}
    </span>
  );
}

export function LuckyEnvelopeHomeBanner() {
  const navigate = useNavigate();
  const asset: Asset = 'CAMLY';
  const [phase, setPhase] = useState<Phase>(() => {
    try {
      return readHung() || window.sessionStorage.getItem(SEEN_KEY) === '1' ? 'settled' : 'intro';
    } catch {
      return 'intro';
    }
  });
  const [openMode, setOpenMode] = useState<OpenMode | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [listTab, setListTab] = useState<'rounds' | 'pending' | 'mine'>('rounds');
  const [selectedRound, setSelectedRound] = useState<LuckyRound | null>(null);
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimStatus, setClaimStatus] = useState('');
  const [claimError, setClaimError] = useState('');
  const [showRegistrationPrompt, setShowRegistrationPrompt] = useState(false);
  const [claimResult, setClaimResult] = useState('');
  const [deletingRequestId, setDeletingRequestId] = useState('');
  const [deletedPendingIds, setDeletedPendingIds] = useState<Set<string>>(new Set());
  const [pendingDeleteMessage, setPendingDeleteMessage] = useState('');
  const [pendingDeleteError, setPendingDeleteError] = useState('');
  const { userId } = useCurrentUser();
  const { canReceiveGifts, giftRegistrationIncomplete, isLoading: capabilitiesLoading } = useAccountCapabilities();
  const { address, isConnected, chainId } = useAccount();
  const { connectAsync } = useConnect();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const { rounds, claimableRounds, ownRounds } = useLuckyEnvelopeRounds(userId);
  const [hung, setHung] = useState<HungEnvelope | null>(() => readHung());
  const [soundOn, setSoundOn] = useState(true);
  const [burstKey, setBurstKey] = useState(1);
  const [isDesktop, setIsDesktop] = useState(() => matchMediaSafe('(min-width: 900px)'));
  const [slotEl, setSlotEl] = useState<HTMLElement | null>(null);
  const [flyStyle, setFlyStyle] = useState<CSSProperties | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const mobileSlotRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const backTimerRef = useRef<number | null>(null);

  const markSeen = useCallback(() => {
    try {
      window.sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      // Không ghi nhớ được thì chỉ ẩn chào đón trong lần xem này.
    }
  }, []);

  const settle = useCallback(() => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
    setFlyStyle(null);
    setPhase('settled');
  }, []);

  useEffect(() => {
    const refresh = () => { const next = readHung(); if (next) { setHung(next); setPhase('settled'); } };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);
  useEffect(() => () => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(min-width: 900px)');
    const onChange = () => setIsDesktop(query.matches);
    onChange();
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const nextSlot = isDesktop ? document.getElementById('lucky-envelope-home-slot') : null;
    setSlotEl((prev) => prev === nextSlot ? prev : nextSlot);
  }, [isDesktop, phase]);

  useEffect(() => {
    if (!listOpen && !openMode && phase !== 'intro') return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [listOpen, openMode, phase]);

  // Đóng (X): hình thu nhỏ chạy xuống đúng vị trí cố định cũ.
  const closeToSlot = useCallback(() => {
    markSeen();
    setOpenMode(null);
    if (matchMediaSafe('(prefers-reduced-motion: reduce)')) {
      settle();
      return;
    }
    const card = cardRef.current;
    const target = isDesktop ? slotEl : mobileSlotRef.current;
    if (!card || !target) {
      settle();
      return;
    }
    const from = card.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    if (!from.width || !to.width || to.bottom < 0 || to.top > window.innerHeight) {
      settle();
      return;
    }
    setFlyStyle({
      position: 'fixed',
      left: from.left,
      top: from.top,
      width: from.width,
      height: from.height,
      zIndex: 195,
      margin: 0,
      overflow: 'hidden',
      borderRadius: 22,
    });
    setPhase('flying');
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setFlyStyle({
          position: 'fixed',
          left: to.left,
          top: to.top,
          width: to.width,
          height: to.height,
          zIndex: 195,
          margin: 0,
          overflow: 'hidden',
          borderRadius: 16,
          transition: `left ${FLY_MS}ms cubic-bezier(0.22, 1, 0.36, 1), top ${FLY_MS}ms cubic-bezier(0.22, 1, 0.36, 1), width ${FLY_MS}ms cubic-bezier(0.22, 1, 0.36, 1), height ${FLY_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        });
      });
    });
    timersRef.current.push(window.setTimeout(settle, FLY_MS + 60));
  }, [isDesktop, markSeen, settle, slotEl]);

  // Chào đón hiện vài giây; không bấm thì tự chạy xuống dưới vòng FUN Ecosystem.
  // Bấm Mở Bao Ngay trước thời gian này thì mở bao ngay, hẹn giờ bị hủy.
  useEffect(() => {
    if (phase !== 'intro') return;
    const timer = window.setTimeout(closeToSlot, 4500);
    return () => window.clearTimeout(timer);
  }, [phase, closeToSlot]);

  const openEnvelope = useCallback((mode: OpenMode = 'reveal') => {
    markSeen();
    setPhase('settled');
    // Mở bao từ hình/thẻ bao lì xì treo mà chưa chọn đợt: tự chọn đợt còn bao đầu tiên
    // để nút Nhận tiền lì xì hiện ngay, không để màn mở bao trống nút nhận.
    if (mode === 'hung') {
      setSelectedRound((current) => current || claimableRounds[0] || null);
    }
    // Đợt thật chỉ giảm còn lại sau claim thành công trên chain/indexer; mở xem không tự trừ bao.
    setOpenMode(mode);
    setBurstKey((value) => value + 1);
    if (soundOn) playRichCelebration();
  }, [markSeen, claimableRounds, soundOn]);
  // Bao nhỏ nằm thẳng trên thanh trên, ngay trái nút nhạc (FacebookNavbar).
  // Bấm bao nhỏ: mở danh sách đợt thật; chưa có đợt thật thì hiện danh sách trống.
  const selectRound = useCallback((round: LuckyRound) => {
    setSelectedRound(round); setListOpen(false);
    setClaimStatus(''); setClaimError(''); setClaimResult('');
    openEnvelope('hung');
  }, [openEnvelope]);
  // Sau khi bấm nhận, quay lại danh sách trong cùng popup để chọn đợt tiếp;
  // không đóng popup/trình duyệt. Đợt vừa nhận được làm mới để ẩn khỏi danh sách của bé.
  const backToChooseNext = useCallback(() => {
    setOpenMode(null); setSelectedRound(null);
    setClaimStatus(''); setClaimError(''); setClaimResult('');
    setListTab('rounds'); setListOpen(true);
    window.dispatchEvent(new CustomEvent('fun-lucky-envelope:rounds-changed'));
  }, []);
  // Nhận xong: đợt đã ẩn ngay khỏi danh sách/badge; hiện kết quả ngắn rồi
  // tự quay về danh sách còn lại trong cùng popup, không hiện lại đợt vừa nhận.
  const scheduleBackToChooseNext = useCallback(() => {
    if (backTimerRef.current) window.clearTimeout(backTimerRef.current);
    backTimerRef.current = window.setTimeout(() => { backTimerRef.current = null; backToChooseNext(); }, 1800);
  }, [backToChooseNext]);
  useEffect(() => () => { if (backTimerRef.current) window.clearTimeout(backTimerRef.current); }, []);
  useEffect(() => {
    const openAllRounds = () => {
      try { window.sessionStorage.removeItem('fun-lucky-envelope:open-list'); } catch { /* không sao */ }
      markSeen(); setPhase('settled');
      setOpenMode(null); setSelectedRound(null);
      setClaimStatus(''); setClaimError(''); setClaimResult('');
      setListOpen(true);
    };
    try {
      if (window.sessionStorage.getItem('fun-lucky-envelope:open-list') === '1' || new URLSearchParams(window.location.search).get('luckyEnvelope') === 'list') openAllRounds();
    } catch { /* sự kiện trực tiếp vẫn mở danh sách */ }
    const onOpenMini = openAllRounds;
    window.addEventListener('fun-lucky-envelope:open-mini', onOpenMini);
    // Bấm Tặng quà cho một user là tặng thường: đóng mọi lớp Bao Lì Xì đang
    // phủ trên màn hình để hộp tặng thường hiện rõ, không hiện tạo bao.
    const onGiftDialogOpen = () => {
      try { window.sessionStorage.removeItem('fun-lucky-envelope:open-list'); } catch { /* không sao */ }
      setListOpen(false); setOpenMode(null); setSelectedRound(null); markSeen(); settle();
    };
    window.addEventListener('fun-gift-dialog:open', onGiftDialogOpen);
    return () => {
      window.removeEventListener('fun-lucky-envelope:open-mini', onOpenMini);
      window.removeEventListener('fun-gift-dialog:open', onGiftDialogOpen);
    };
  }, [hung, openEnvelope, rounds.length, markSeen]);


  const escrowClient = () => createPublicClient({ chain: bsc, transport: fallback([
    http('https://bsc-dataseed.binance.org'), http('https://bsc-dataseed1.defibit.io'),
    http('https://bsc-rpc.publicnode.com'), http(),
  ]) });
  const connectEscrowWallet = async () => {
    if (!(window as unknown as { ethereum?: unknown }).ethereum) {
      throw new Error('Chưa thấy MetaMask trên trình duyệt này. Bé mở fun.rich bằng trình duyệt có MetaMask rồi bấm lại nhé.');
    }
    let wallet = address;
    if (!isConnected || !wallet) {
      setClaimStatus('Đang mở MetaMask để kết nối ví…');
      const connected = await connectAsync({ connector: injected(), chainId: LUCKY_ENVELOPE_CHAIN_ID });
      wallet = connected.accounts[0];
    }
    if (!wallet) throw new Error('Chưa kết nối được ví MetaMask.');
    if (chainId !== LUCKY_ENVELOPE_CHAIN_ID) {
      setClaimStatus('Đang chuyển MetaMask sang BSC thật…');
      await switchChainAsync({ chainId: LUCKY_ENVELOPE_CHAIN_ID });
    }
    return wallet;
  };

  const requireGiftRegistration = () => {
    if (!capabilitiesLoading && giftRegistrationIncomplete && !canReceiveGifts) {
      setClaimStatus('');
      setClaimError(GIFT_REGISTRATION_REQUIRED_MESSAGE);
      setShowRegistrationPrompt(true);
      return false;
    }
    setShowRegistrationPrompt(false);
    return true;
  };

  // Mở bao tự động: backend cấp voucher (Trang chủ/LoveHUB) hoặc xác nhận
  // người được chọn; người nhận ký claim một lần, hộp tự trả ngay. Người
  // tặng không duyệt thủ công. Mỗi profile/ví chỉ nhận một lần/đợt.
  const claimEscrowRound = async () => {
    const round = selectedRound;
    if (!round?.escrowRound || claimBusy) return;
    setClaimError(''); setClaimResult(''); setShowRegistrationPrompt(false);
    if (!LUCKY_ENVELOPE_AUTO_ESCROW_READY || !LUCKY_ENVELOPE_ESCROW_ADDRESS) {
      setClaimError(LUCKY_ENVELOPE_AUTO_ESCROW_LOCKED_MESSAGE); return;
    }
    if (round.escrowRound.escrowAddress.toLowerCase() !== LUCKY_ENVELOPE_ESCROW_ADDRESS.toLowerCase()) {
      setClaimError('Đợt này thuộc hộp giữ tiền khác, Muse dừng để tránh mở nhầm.'); return;
    }
    const { data: { session } } = await supabase.auth.getSession();
    const claimerId = session?.user.id || userId;
    if (!claimerId) { setClaimError(GIFT_REGISTRATION_REQUIRED_MESSAGE); setShowRegistrationPrompt(true); return; }
    if (!requireGiftRegistration()) return;
    if (round.myPaid) { markRoundClaimed(round.id); setClaimResult('Bé đã nhận bao đợt này rồi ạ 🧧 Mỗi bé chỉ nhận một lần cho mỗi đợt.'); return; }
    setClaimBusy(true);
    try {
      setClaimStatus('Đang kiểm tra quyền mở bao tự động…');
      const { data, error } = await supabase.functions.invoke('lucky-envelope-voucher', {
        body: { round_id: round.escrowRound.id },
      });
      if (error || !data?.ok) {
        throw new Error(data?.message || 'Chưa mở được bao tự động lúc này, bé thử lại giúp Muse nhé.');
      }
      if (data.already_claimed) {
        markRoundClaimed(round.id); setClaimStatus(''); setClaimResult('Bé đã nhận bao đợt này rồi ạ 🧧 Mỗi bé chỉ nhận một lần cho mỗi đợt.'); return;
      }
      const wallet = await connectEscrowWallet();
      if (String(data.recipient_wallet).toLowerCase() !== wallet.toLowerCase()) {
        throw new Error('Ví MetaMask đang kết nối chưa khớp ví liên kết hồ sơ. Bé chuyển đúng ví rồi bấm mở lại nhé.');
      }
      const client = escrowClient();
      const escrow = LUCKY_ENVELOPE_ESCROW_ADDRESS;
      setClaimStatus('Bé ký mở bao trong MetaMask nhé, hộp sẽ tự chuyển tiền vào ví của bé…');
      const hash = data.mode === 'preselected'
        ? await writeContractAsync({
            address: escrow, abi: LUCKY_ENVELOPE_ESCROW_ABI, functionName: 'claimPreselected',
            args: [safeRawBigInt(data.onchain_round_id)], chainId: LUCKY_ENVELOPE_CHAIN_ID, account: wallet,
          })
        : await writeContractAsync({
            address: escrow, abi: LUCKY_ENVELOPE_ESCROW_ABI, functionName: 'claimWithVoucher',
            args: [
              safeRawBigInt(data.onchain_round_id), data.profile_id_hash,
              safeRawBigInt(data.usdt_raw), safeRawBigInt(data.camly_raw), safeRawBigInt(data.nonce),
              safeRawBigInt(data.deadline), data.signature,
            ],
            chainId: LUCKY_ENVELOPE_CHAIN_ID, account: wallet,
          });
      setClaimStatus('Đã ký mở bao, đang xác nhận trên BSC…');
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== 'success') throw new Error('Giao dịch mở bao chưa thành công.');
      const amountText = [
        safeRawBigInt(data.usdt_raw) > 0n ? `${formatRawAmount(data.usdt_raw, 18)} USDT` : '',
        safeRawBigInt(data.camly_raw) > 0n ? `${formatRawAmount(data.camly_raw, 3)} CAMLY` : '',
      ].filter(Boolean).join(' + ');
      // Ghi biên nhận/Honor sau claim thành công, không tính Connector.
      const recordJobs = [
        { symbol: 'USDT', raw: data.usdt_raw, decimals: 18, token: LUCKY_ENVELOPE_TOKENS.USDT.mainnet },
        { symbol: 'CAMLY', raw: data.camly_raw, decimals: 3, token: LUCKY_ENVELOPE_TOKENS.CAMLY.mainnet },
      ].filter((j) => safeRawBigInt(j.raw) > 0n).map(async (j) => {
        const { error: recordError } = await supabase.functions.invoke('record-donation', {
          body: {
            sender_id: data.sender_id, recipient_id: claimerId,
            amount: formatRawAmount(j.raw, j.decimals).replace(/\./g, '').replace(',', '.'),
            token_symbol: j.symbol, token_address: j.token, chain_id: LUCKY_ENVELOPE_CHAIN_ID,
            tx_hash: hash, message: `🧧 Bao Lì Xì tự động qua hộp: ${round.wish}`,
            lucky_envelope_claim_id: data.claim_id,
          },
        });
        return !recordError;
      });
      const recorded = (await Promise.all(recordJobs)).every(Boolean);
      setClaimStatus('');
      setClaimResult(recorded
        ? `Bé đã mở bao và nhận ${amountText} rồi ạ 🧧🎊 Biên nhận đã ghi.`
        : `Bé đã nhận ${amountText} vào ví rồi ạ 🧧 Biên nhận đang chờ ghi lại, bé không mở lại đợt này nhé.`);
      markRoundClaimed(round.id);
      if (soundOn) playRichCelebration();
      window.dispatchEvent(new CustomEvent('fun-lucky-envelope:rounds-changed'));
      scheduleBackToChooseNext();
    } catch (error) {
      setClaimStatus('');
      const message = error instanceof Error ? error.message : 'Chưa mở được bao tự động, bé thử lại giúp Muse nhé.';
      setClaimError(message);
      if (message.includes(GIFT_REGISTRATION_REQUIRED_MESSAGE)) setShowRegistrationPrompt(true);
    } finally { setClaimBusy(false); }
  };

  const refundEscrowRound = async () => {
    const round = selectedRound;
    if (!round?.escrowRound || claimBusy) return;
    setClaimError(''); setClaimResult('');
    if (!LUCKY_ENVELOPE_AUTO_ESCROW_READY || !LUCKY_ENVELOPE_ESCROW_ADDRESS) {
      setClaimError(LUCKY_ENVELOPE_AUTO_ESCROW_LOCKED_MESSAGE); return;
    }
    setClaimBusy(true);
    try {
      const wallet = await connectEscrowWallet();
      setClaimStatus('Bé ký rút phần tiền còn lại trong hộp về ví nhé…');
      const hash = await writeContractAsync({
        address: LUCKY_ENVELOPE_ESCROW_ADDRESS, abi: LUCKY_ENVELOPE_ESCROW_ABI,
        functionName: 'refundExpired', args: [safeRawBigInt(round.escrowRound.onchainRoundId)],
        chainId: LUCKY_ENVELOPE_CHAIN_ID, account: wallet,
      });
      const receipt = await escrowClient().waitForTransactionReceipt({ hash });
      if (receipt.status !== 'success') throw new Error('Giao dịch rút tiền thừa chưa thành công.');
      setClaimStatus(''); setClaimResult('Phần tiền còn lại trong hộp đã quay về ví của bé rồi ạ 🧧');
      window.dispatchEvent(new CustomEvent('fun-lucky-envelope:rounds-changed'));
    } catch (error) {
      setClaimStatus('');
      setClaimError(error instanceof Error ? error.message : 'Chưa rút được tiền thừa, bé thử lại giúp Muse nhé.');
    } finally { setClaimBusy(false); }
  };

  // Mở bao đợt thật không hộp giữ tiền: người nhận bấm mở -> thông báo
  // người tặng -> người tặng xác nhận MetaMask chuyển thẳng -> biên nhận.
  const claimRealRound = async () => {
    const round = selectedRound;
    if (!round || claimBusy) return;
    setClaimError(''); setClaimResult(''); setShowRegistrationPrompt(false);
    if (round.escrowRound) { await claimEscrowRound(); return; }
    if (round.requestRound) {
      const { data: { session } } = await supabase.auth.getSession();
      const claimerId = session?.user.id || userId;
      if (!claimerId) { setClaimError(GIFT_REGISTRATION_REQUIRED_MESSAGE); setShowRegistrationPrompt(true); return; }
      if (!requireGiftRegistration()) return;
      if (round.myPaid) { markRoundClaimed(round.id); setClaimResult('Bé đã nhận bao đợt này rồi ạ 🧧 Biên nhận đã ghi.'); return; }
      if (round.myRequest) { markRoundClaimed(round.id); setClaimResult('Bé đã bấm mở bao rồi ạ 🧧 Đang chờ người tặng vào xác nhận MetaMask chuyển thẳng.'); return; }
      setClaimBusy(true);
      try {
        setClaimStatus('Đang gửi yêu cầu mở bao tới người tặng…');
        const result = await requestOpenLuckyEnvelope(round.requestRound, claimerId);
        setClaimStatus('');
        setClaimResult(result.alreadyPaid
          ? 'Bé đã nhận bao đợt này rồi ạ 🧧 Biên nhận đã ghi.'
          : result.notificationSent ? 'Bé đã bấm mở bao rồi ạ 🧧 Thông báo đã gửi tới người tặng; khi người tặng bấm xác nhận và ký MetaMask, tiền sẽ chuyển thẳng vào ví của bé.' : 'Bé đã bấm mở bao rồi ạ 🧧 Yêu cầu đã vào danh sách chờ duyệt của người tặng; khi người tặng bấm xác nhận và ký MetaMask, tiền sẽ chuyển thẳng vào ví của bé.');
        markRoundClaimed(round.id);
        if (soundOn) playRichCelebration();
        scheduleBackToChooseNext();
      } catch (error) {
        setClaimStatus('');
        const message = error instanceof Error ? error.message : 'Chưa gửi được yêu cầu mở bao, bé thử lại giúp Muse nhé.';
        setClaimError(message);
        if (message.includes(GIFT_REGISTRATION_REQUIRED_MESSAGE)) setShowRegistrationPrompt(true);
      } finally { setClaimBusy(false); }
      return;
    }
    // Đợt tặng thẳng đã xong không mở lại.
    setClaimError('Đợt này đã tặng thẳng xong rồi ạ 🧧 Bé bấm Phát lì xì tiếp để treo đợt bao lì xì mới nhé.');
  };

  const hungTotal = hung ? [hung.usdt > 0 ? `${fmtNum(hung.usdt)} USDT` : '', hung.camly > 0 ? `${fmtNum(hung.camly, 0)} CAMLY` : ''].filter(Boolean).join(' + ') : '';
  const hungPer = hung ? (() => {
    const factor = hung.split === 'Chia đều' ? 1 : 1.25;
    return [hung.usdt > 0 ? `${fmtNum((hung.usdt / hung.recipients) * factor)} USDT` : '', hung.camly > 0 ? `${fmtNum((hung.camly / hung.recipients) * factor, 0)} CAMLY` : ''].filter(Boolean).join(' + ');
  })() : '';


  const artButton = (onClick: () => void, label: string, withBurst = false, openArt = false, mixedBurst = false) => (
    <button type="button" className={`leh-art${openArt ? ' leh-open-art' : ''}`} onClick={onClick} aria-label={label}>
      <img
        src={openArt ? luckyEnvelopeOpenImage : luckyEnvelopeWelcomeImage}
        alt={openArt ? 'Bao Lì Xì Yêu Thương đỏ vàng, nơ vàng tim xanh, đồng tiền tung tóe' : 'FUN Lucky Envelope – Bao Lì Xì Yêu Thương. Trao tặng bằng yêu thương, đón nhận bằng lòng biết ơn.'}
        width={openArt ? 1671 : 1952}
        height={openArt ? 941 : 1088}
        draggable={false}
      />
      {withBurst && <CoinBurst asset={asset} burstKey={burstKey} mixed={mixedBurst || Boolean(hung)} />}
    </button>
  );


  const deletePendingRequest = async (round: LuckyRound, request: LuckyOpenRequest) => {
    if (!round.requestRound || deletingRequestId) return;
    const amount = [safeRawBigInt(request.usdtRaw) > 0n ? `${formatRawAmount(request.usdtRaw, LUCKY_ENVELOPE_TOKENS.USDT.decimals)} USDT` : '', safeRawBigInt(request.camlyRaw) > 0n ? `${formatRawAmount(request.camlyRaw, LUCKY_ENVELOPE_TOKENS.CAMLY.decimals)} CAMLY` : ''].filter(Boolean).join(' + ');
    if (!window.confirm(`Xoá yêu cầu chờ duyệt của ${request.name} (@${request.username})${amount ? ` · ${amount}` : ''}?\n\nYêu cầu này chưa chuyển tiền. Xoá chỉ bỏ yêu cầu chờ, không xoá giao dịch hay tiền đã chuyển ạ.`)) return;
    setDeletingRequestId(request.requestId);
    setPendingDeleteMessage(''); setPendingDeleteError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const senderId = session?.user.id || userId;
      if (!senderId) throw new Error('Bé đăng nhập FUN Profile trước giúp Muse nhé.');
      await cancelLuckyOpenRequest(round.requestRound, request, senderId);
      setDeletedPendingIds((prev) => new Set(prev).add(request.requestId));
      setSelectedRound((current) => current?.id === round.id ? {
        ...current,
        remaining: Math.min(current.recipients, current.remaining + 1),
        pendingRequests: (current.pendingRequests || []).filter((item) => item.requestId !== request.requestId),
        requestRound: current.requestRound ? {
          ...current.requestRound,
          requests: current.requestRound.requests.filter((item) => item.requestId !== request.requestId),
        } : current.requestRound,
      } : current);
      setPendingDeleteMessage(`Đã xoá yêu cầu chờ duyệt của ${request.name} (@${request.username}) ạ 🧧`);
    } catch (error) {
      setPendingDeleteError(error instanceof Error ? error.message : 'Chưa xoá được yêu cầu chờ duyệt, bé thử lại giúp Muse nhé.');
    } finally { setDeletingRequestId(''); }
  };
  const pendingApprovalRow = (round: LuckyRound, request: LuckyOpenRequest, prefix: string) => (
    <div key={`${round.id}-${request.requestId}`} style={{ display: 'flex', gap: 8, alignItems: 'stretch', width: '100%' }}>
      <div className="leh-send" style={{ marginTop: 0, flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', padding: '7px 12px', fontSize: 13, lineHeight: 1.2, whiteSpace: 'normal', overflow: 'hidden' }}>
        <Link to={`/${request.username}`} onClick={(event) => event.stopPropagation()} aria-label={`Xem trang cá nhân của ${request.name} (@${request.username})`}
          style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, color: 'inherit', textDecoration: 'none' }}>
          {request.avatarUrl
            ? <img src={request.avatarUrl} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', flex: '0 0 auto', border: '2px solid #f6d365', background: '#fff' }} />
            : <span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: '50%', flex: '0 0 auto', display: 'grid', placeItems: 'center', background: '#fff7cc', fontSize: 19 }}>🧧</span>}
          <span style={{ minWidth: 0, overflowWrap: 'anywhere', textDecoration: 'underline', textUnderlineOffset: 2 }}>{prefix} {request.name} (@{request.username})</span>
        </Link>
        <button type="button" aria-label={`Xác nhận tặng cho ${request.name}`}
          onClick={() => navigate(`/lucky-envelope?tab=send&requestRound=${encodeURIComponent(round.requestRound!.id)}&requester=${encodeURIComponent(request.id)}&usdtRaw=${request.usdtRaw}&camlyRaw=${request.camlyRaw}&scopeLabel=${encodeURIComponent(scopeLabel(round.scope))}&wish=${encodeURIComponent(round.wish)}`)}
          style={{ flex: '0 1 auto', border: 'none', background: 'transparent', color: '#fef3c7', fontWeight: 1000, fontSize: 13, lineHeight: 1.2, textAlign: 'right', cursor: 'pointer', overflowWrap: 'anywhere', padding: '4px 2px' }}>
          {[safeRawBigInt(request.usdtRaw) > 0n ? `${formatRawAmount(request.usdtRaw, LUCKY_ENVELOPE_TOKENS.USDT.decimals)} USDT` : '', safeRawBigInt(request.camlyRaw) > 0n ? `${formatRawAmount(request.camlyRaw, LUCKY_ENVELOPE_TOKENS.CAMLY.decimals)} CAMLY` : ''].filter(Boolean).join(' + ')}<br />Xác nhận tặng ›
        </button>
      </div>
      <button type="button" aria-label={`Xoá yêu cầu chờ duyệt của ${request.name}`} title="Xoá yêu cầu chờ duyệt"
        disabled={deletingRequestId === request.requestId}
        onClick={(event) => { event.stopPropagation(); void deletePendingRequest(round, request); }}
        style={{ flex: '0 0 42px', border: '2px solid #fecaca', borderRadius: 999, background: '#fff1f2', color: '#be123c', fontSize: 20, fontWeight: 1000, cursor: deletingRequestId === request.requestId ? 'wait' : 'pointer', boxShadow: '0 6px 16px rgba(190,18,60,.22)' }}>
        {deletingRequestId === request.requestId ? '…' : '×'}
      </button>
    </div>
  );

  const pendingApprovals = ownRounds.filter((round) => !isWrongAngelHuuKietAccount(round.senderId)).flatMap((round) => (round.pendingRequests || [])
    .filter((request) => !deletedPendingIds.has(request.requestId) && !isWrongAngelHuuKietAccount(request.id))
    .map((request) => ({ round, request })));
  const settledBlock = claimableRounds.length || pendingApprovals.length || ownRounds.length ? (
    <section aria-label="Bao Lì Xì đang treo" data-testid="lucky-envelope-home-round-summary" className="leh-hung" style={{ position: 'relative' }}>
      <div className="leh-hung-info" style={{ fontSize: 14 }}>🧧 {claimableRounds.length} đợt Bao Lì Xì bé nhận được{ownRounds.length ? ` · ❤️ ${ownRounds.length} bao của bé` : ''}{ownRounds.some((r) => r.pendingRequests?.length) ? ` · 🔔 ${ownRounds.reduce((sum, r) => sum + (r.pendingRequests?.length || 0), 0)} yêu cầu mở bao chờ bé xác nhận` : ''}</div>
      <div className="leh-hung-actions">
        <button type="button" className="leh-settled-cta" onClick={() => { setListTab(pendingApprovals.length ? 'pending' : 'rounds'); setListOpen(true); }}>{pendingApprovals.length ? `🔔 ${pendingApprovals.length} chờ duyệt` : 'Xem bao 🧧'}</button>
        {ownRounds.length > 0 && (
          <button type="button" className="leh-settled-cta" onClick={() => { setListTab('mine'); setListOpen(true); }}>❤️ Bao của bé ({ownRounds.length})</button>
        )}
        <button type="button" className="leh-send-next" onClick={() => navigate('/lucky-envelope?tab=send')}>Phát lì xì tiếp 🧧</button>
      </div>
    </section>
  ) : hung && hung.remaining <= 0 ? (
    <section aria-label="Đợt lì xì đã hết" data-testid="lucky-envelope-home-ended" className="leh-hung">
      <div className="leh-hung-info" style={{ fontSize: 13 }}>
        🧧 Đợt lì xì đã hết
        <br />Đã nhận đủ {hung.recipients}/{hung.recipients} người nhận · {hung.split}{hung.scope ? ` · ${hung.scope}` : ''}
        <br />Bao lì xì không treo mãi — hết bao là đợt kết thúc.
      </div>
      <button type="button" className="leh-send-next" onClick={() => navigate('/lucky-envelope?tab=send')}>
        Phát lì xì tiếp 🧧
      </button>
    </section>
  ) : hung ? (
    <section aria-label="Bao lì xì đỏ đang treo trên Trang chủ" data-testid="lucky-envelope-home-hung" className="leh-hung">
      {artButton(() => openEnvelope('hung'), 'Bấm vào bao lì xì đỏ đang treo để mở', false, true)}
      <div className="leh-hung-info">
        🧧 Bao lì xì đang treo · Tổng {hungTotal}
        <br />Còn {hung.remaining}/{hung.recipients} người nhận · {hung.split}{hung.scope ? ` · ${hung.scope}` : ''}</div>
      <div className="leh-hung-actions">
        <button type="button" className="leh-settled-cta" onClick={() => openEnvelope('hung')}>
          Mở Bao Ngay! 🧧
        </button>
        <button type="button" className="leh-send-next" onClick={() => navigate('/lucky-envelope?tab=send')}>
          Phát lì xì tiếp 🧧
        </button>
      </div>
    </section>
  ) : (
    <section aria-label="Bao Lì Xì Yêu Thương" data-testid="lucky-envelope-home-settled" className="leh-settled">
      <div style={{ position: 'relative', width: 'fit-content', maxWidth: '100%', margin: '0 auto' }}>
        {artButton(() => openEnvelope('reveal'), 'Bấm vào bao để hiện bao lì xì rực rỡ')}
        <button type="button" className="leh-welcome-open" aria-label="Mở Bao Ngay!" onClick={() => openEnvelope('reveal')}>Mở Bao Ngay! 🧧<span className="leh-tap-hand" aria-hidden="true">👆</span></button>
      </div>
    </section>
  );

  const placeholder = (
    <div aria-hidden="true" className="leh-placeholder">
      <div />
      <div />
    </div>
  );

  return (
    <>
      <style>{styles}</style>

      {/* Chỗ nằm cố định: máy tính portal vào slot dưới vòng FUN Ecosystem,
          điện thoại nằm ngay đầu cột giữa trang chủ. */}
      {isDesktop && slotEl
        ? createPortal(phase === 'settled' ? settledBlock : placeholder, slotEl)
        : null}
      {!isDesktop && (
        <div ref={mobileSlotRef} className="px-3 pt-3 sm:px-0">
          {phase === 'settled' ? settledBlock : placeholder}
        </div>
      )}

      {phase === 'intro' && createPortal(
        <div className="leh-overlay" role="dialog" aria-modal="true" aria-label="Bao Lì Xì Yêu Thương chào đón">
          <div className="leh-card" ref={cardRef} data-testid="lucky-envelope-home-intro">
            <div style={{ position: 'relative', width: 'fit-content', maxWidth: '100%', margin: '0 auto' }}>
              {artButton(() => openEnvelope('reveal'), 'Bấm vào bao để hiện bao lì xì rực rỡ', true)}
              <button type="button" className="leh-welcome-open" aria-label="Mở Bao Ngay!" onClick={() => openEnvelope('reveal')}>Mở Bao Ngay! 🧧<span className="leh-tap-hand" aria-hidden="true">👆</span></button>
              <button type="button" className="leh-close" onClick={closeToSlot} aria-label="Đóng, đưa Bao lì xì xuống dưới vòng FUN Ecosystem">
                <X size={20} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {phase === 'flying' && (
        <section
          aria-label="Bao Lì Xì Yêu Thương đang chạy xuống vị trí dưới vòng FUN Ecosystem"
          data-testid="lucky-envelope-home-flying"
          style={flyStyle ?? undefined}
        >
          <img
            src={luckyEnvelopeWelcomeImage}
            alt=""
            width={1952}
            height={1088}
            draggable={false}
            style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain', background: 'transparent' }}
          />
        </section>
      )}

      {listOpen && createPortal(
        <div className="leh-overlay" role="dialog" aria-modal="true" aria-label="Danh sách Bao Lì Xì đang treo" onClick={() => setListOpen(false)}>
          <div className="leh-card leh-card-opened leh-list-card" data-testid="lucky-envelope-round-list" data-mobile-list-version="v3-no-blur" onClick={(event) => event.stopPropagation()}>
            <div className="leh-hny">🧧 Bao Lì Xì thật ({claimableRounds.length})</div>
            <div className="leh-wish" style={{ marginBottom: 4 }}>Bé bấm chọn một đợt, rồi bấm Nhận tiền lì xì 🧧 ở màn hình bao ạ</div>
            <div role="tablist" aria-label="Chuyển danh sách Bao Lì Xì" style={{ display: 'flex', gap: 6, width: '100%', margin: '4px 0 8px', padding: 4, borderRadius: 999, background: 'rgba(255,247,204,.22)', boxSizing: 'border-box' }}>
              <button type="button" role="tab" aria-selected={listTab === 'pending'} onClick={() => setListTab('pending')}
                style={{ flex: 1, border: listTab === 'pending' ? '2px solid #f6d365' : '2px solid transparent', borderRadius: 999, padding: '7px 8px', background: listTab === 'pending' ? 'linear-gradient(180deg,#fff3b0,#ffd93b)' : 'transparent', color: listTab === 'pending' ? '#991b1b' : '#fff7cc', fontWeight: 1000, fontSize: 12.5, cursor: 'pointer', whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                🔔 {pendingApprovals.length} chờ duyệt
              </button>
              <button type="button" role="tab" aria-selected={listTab === 'rounds'} onClick={() => setListTab('rounds')}
                style={{ flex: 1, border: listTab === 'rounds' ? '2px solid #f6d365' : '2px solid transparent', borderRadius: 999, padding: '7px 8px', background: listTab === 'rounds' ? 'linear-gradient(180deg,#fff3b0,#ffd93b)' : 'transparent', color: listTab === 'rounds' ? '#991b1b' : '#fff7cc', fontWeight: 1000, fontSize: 12.5, cursor: 'pointer', whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                🧧 {claimableRounds.length} đang treo
              </button>
              <button type="button" role="tab" aria-selected={listTab === 'mine'} onClick={() => setListTab('mine')}
                style={{ flex: 1, border: listTab === 'mine' ? '2px solid #f6d365' : '2px solid transparent', borderRadius: 999, padding: '7px 8px', background: listTab === 'mine' ? 'linear-gradient(180deg,#fff3b0,#ffd93b)' : 'transparent', color: listTab === 'mine' ? '#991b1b' : '#fff7cc', fontWeight: 1000, fontSize: 12.5, cursor: 'pointer', whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                ❤️ {ownRounds.length} bao của bé
              </button>
            </div>
            {listTab === 'pending' ? (
              <div className="leh-list-scroll">
                <section aria-label="Danh sách chờ duyệt Bao Lì Xì" style={{ width: '100%', display: 'grid', gap: 6, padding: 8, borderRadius: 16, border: '2px solid #f6d365', background: 'linear-gradient(165deg,#fff7cc,#fef3c7)', boxSizing: 'border-box' }}>
                  {pendingApprovals.length
                    ? pendingApprovals.map(({ round, request }) => pendingApprovalRow(round, request, '✅'))
                    : <div style={{ color: '#065f46', fontWeight: 900, padding: '14px 8px' }}>Chưa có yêu cầu nào chờ bé duyệt ạ 🧧</div>}
                  {pendingDeleteMessage && <div style={{ color: '#065f46', fontWeight: 900 }}>{pendingDeleteMessage}</div>}
                  {pendingDeleteError && <div style={{ color: '#b91c1c', fontWeight: 900 }}>{pendingDeleteError}</div>}
                </section>
              </div>
            ) : listTab === 'mine' ? (
              <div className="leh-list-scroll">
                <div style={{ color: '#fff7cc', fontWeight: 900, fontSize: 13, margin: '0 2px 8px', lineHeight: 1.45 }}>
                  Đây là các bao do bé tạo ạ. Bé bấm “Xoá bao của bé ×” dưới từng bao để xoá bao đó; giao dịch và tiền đã chuyển không bị xoá.
                </div>
                <LuckyRoundList rounds={ownRounds} isSample={false} onSelect={selectRound} dedupe={false} emptyText="Bé chưa có bao lì xì nào đang treo ạ" />
              </div>
            ) : (
              <div className="leh-list-scroll">
                <LuckyRoundList rounds={claimableRounds} isSample={false} onSelect={selectRound} />
              </div>
            )}
            <div className="leh-list-actions">
              <button type="button" className="leh-send" onClick={() => navigate('/lucky-envelope?tab=send')}>Phát lì xì tiếp 🧧</button>
            </div>
            <button type="button" className="leh-close" onClick={() => setListOpen(false)} aria-label="Đóng danh sách bao lì xì"><X size={20} aria-hidden="true" /></button>
          </div>
        </div>,
        document.body,
      )}

      {openMode && createPortal(
        <div className="leh-overlay" role="dialog" aria-modal="true" aria-label={openMode === 'reveal' ? 'Bao lì xì rực rỡ, bấm Phát lì xì để tặng quà' : 'Đã mở Bao Lì Xì Yêu Thương'}>
          <div className={`leh-card ${openMode === 'reveal' ? '' : 'leh-card-opened'}`} data-testid={openMode === 'reveal' ? 'lucky-envelope-home-reveal' : 'lucky-envelope-home-opened'}>
            <div style={openMode === 'reveal' ? { position: 'relative' } : { display: 'contents' }}>
              {openMode === 'reveal' ? (
                <div className="leh-art-wrap" onClick={() => setBurstKey((value) => value + 1)} aria-label="Bao Lì Xì Yêu Thương rực rỡ, đồng tiền tung tóe">
                  <img src={luckyEnvelopeOpenImage} alt="Cha Vũ Trụ và bé Ly treo Bao Lì Xì Yêu Thương, đồng CAMLY FUN Money Bitcoin USDT" width={1672} height={941} draggable={false} />
                  <CoinBurst asset={asset} burstKey={burstKey} mixed />
                  <button type="button" className="leh-reveal-send" aria-label="Phát lì xì" onClick={(event) => { event.stopPropagation(); navigate('/lucky-envelope?tab=send'); }}>
                    Phát lì xì 🧧
                  <span className="leh-tap-hand" aria-hidden="true">👆</span></button>
                </div>
              ) : (<div className="leh-open-art" onClick={() => setBurstKey((value) => value + 1)} role="button" aria-label="Bao Lì Xì Yêu Thương, bấm vào bao để xem đồng tiền tung tóe lại"><img src={luckyEnvelopeOpenBgImage} alt="Cha Vũ Trụ và bé Ly treo Bao Lì Xì Yêu Thương, đồng CAMLY FUN Money Bitcoin USDT" width={1672} height={941} draggable={false} /><CoinBurst asset={asset} burstKey={burstKey} mixed /><button type="button" className="leh-reveal-send" aria-label="Phát lì xì" onClick={(event) => { event.stopPropagation(); navigate('/lucky-envelope?tab=send'); }}>Phát lì xì<span className="leh-tap-hand" aria-hidden="true">👆</span></button></div>)}
              <button type="button" className="leh-close" onClick={() => setOpenMode(null)} aria-label="Đóng bao lì xì">
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            {openMode === 'reveal' ? null : (
              <>
              <div className="leh-hny">Happy New Year 2027 🎊 🎊 🎊</div>
              <div className="leh-amount">{selectedRound ? fmtRoundAmount(selectedRound) : hung ? hungPer : 'Chưa có bao lì xì nào đang treo'}</div>
              <div className="leh-wish">
  {selectedRound ? (<>{selectedRound.senderUsername ? (<Link to={`/${selectedRound.senderUsername}`} onClick={(event) => event.stopPropagation()} style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 2 }}>{selectedRound.senderAvatarUrl ? <img src={selectedRound.senderAvatarUrl} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" style={{ width: 26, height: 26, borderRadius: '50%', objectFit: 'cover', verticalAlign: 'middle', marginRight: 6, border: '2px solid #f6d365' }} /> : null}{selectedRound.senderName} @{selectedRound.senderUsername}</Link>) : selectedRound.senderName}{` tặng · ${scopeLabel(selectedRound.scope)} · ${selectedRound.wish}`}</>) : hung?.wish || 'Chúc cả nhà hạnh phúc và giàu có trong Ánh Sáng Yêu Thương Thuần Khiết của Cha Vũ Trụ.'}
                <br />
                {selectedRound ? (selectedRound.direct ? `Đã chuyển thẳng đủ ${selectedRound.recipients}/${selectedRound.recipients} người nhận · ${selectedRound.split}` : selectedRound.requestRound ? `Còn ${selectedRound.remaining}/${selectedRound.recipients} bao · ${selectedRound.pendingRequests?.length || 0} yêu cầu chờ người tặng xác nhận · ${selectedRound.split}` : selectedRound.escrowRound ? `Còn ${selectedRound.remaining}/${selectedRound.recipients} bao tự động · ${selectedRound.split}` : `Còn ${selectedRound.remaining}/${selectedRound.recipients} người nhận · ${selectedRound.split}`) : hung ? (hung.remaining > 0 ? `Còn ${hung.remaining}/${hung.recipients} bao` : 'Đợt lì xì đã hết') : 'Chưa có đợt thật'} · {selectedRound?.direct ? 'Tiền đã vào ví người nhận, biên nhận đã ghi' : selectedRound?.requestRound ? 'Bé bấm mở bao, người tặng nhận thông báo rồi xác nhận MetaMask chuyển thẳng' : selectedRound ? 'Nhận tiền thật chỉ sau giao dịch thành công trên chain' : 'Bé bấm Phát lì xì tiếp để tặng nhé'}
              </div>
              {selectedRound && !selectedRound.isOwn && !selectedRound.direct && (
                <>
                  <button type="button" className="leh-claim-cta" disabled={claimBusy || selectedRound.myPaid || Boolean(selectedRound.myRequest) || Boolean(claimResult)} onClick={claimRealRound}>
                    {claimBusy ? 'Đang gửi yêu cầu nhận tiền…' : selectedRound.myPaid || claimResult.includes('đã nhận') ? 'Đã nhận tiền lì xì rồi 🧧' : selectedRound.myRequest || claimResult ? 'Đang chờ người tặng xác nhận 🧧' : selectedRound.escrowRound ? 'Nhận tiền lì xì tự động 🧧' : 'Nhận tiền lì xì 🧧'}
                  </button>
                </>
              )}
              {selectedRound?.direct && <div className="leh-wish" style={{ fontWeight: 1000 }}>Đợt này đã tặng thẳng xong rồi ạ 🧧 Bé chọn đợt khác để nhận tiền lì xì nhé.</div>}
              {claimStatus && <div className="leh-wish">{claimStatus}</div>}
              {claimError && <div className="leh-wish" style={{ color: '#fecaca', fontWeight: 900 }}>{claimError}</div>}
              {showRegistrationPrompt && (
                <button type="button" className="leh-send" onClick={() => navigate(userId ? '/settings/security' : '/auth')}>
                  Đăng ký / hoàn tất tài khoản
                </button>
              )}
              <button type="button" className="leh-later" onClick={() => setSoundOn((v) => !v)}>
                {soundOn ? '🔊 Âm thanh: Bật' : '🔇 Âm thanh: Tắt'}
              </button>
              {selectedRound?.requestRound && selectedRound.isOwn && (
                <div style={{ width: 'min(560px,94%)', display: 'grid', gap: 6, marginTop: 6, maxHeight: 132, overflowY: 'auto' }}>
                  {(selectedRound.pendingRequests || []).filter((request) => !deletedPendingIds.has(request.requestId) && !isWrongAngelHuuKietAccount(request.id)).length
                    ? (selectedRound.pendingRequests || []).filter((request) => !deletedPendingIds.has(request.requestId) && !isWrongAngelHuuKietAccount(request.id)).map((request) => pendingApprovalRow(selectedRound, request, '🔔'))
                    : <div className="leh-wish">Bao lì xì của bé đang treo ạ 🧧 Khi có bé bấm mở bao, thông báo và nút xác nhận sẽ hiện tại đây.</div>}
                  {pendingDeleteMessage && <div className="leh-wish" style={{ fontWeight: 1000 }}>{pendingDeleteMessage}</div>}
                  {pendingDeleteError && <div className="leh-wish" style={{ color: '#fecaca', fontWeight: 900 }}>{pendingDeleteError}</div>}
                </div>
              )}
              {selectedRound?.escrowRound && selectedRound.isOwn && (
                selectedRound.escrowRound.status === 'expired' && selectedRound.remaining > 0 ? (
                  <button type="button" className="leh-send" disabled={claimBusy} onClick={refundEscrowRound}>
                    {claimBusy ? 'Đang rút tiền thừa…' : 'Rút tiền còn lại trong hộp về ví 🧧'}
                  </button>
                ) : <div className="leh-wish">Bao lì xì tự động của bé đang treo trong hộp giữ tiền ạ 🧧 Người nhận mở bao là hộp tự trả, bé không cần duyệt từng người.</div>
              )}
              <button type="button" className="leh-send" onClick={backToChooseNext}>
                ← Quay về chọn tiếp 🧧
              </button>
              <button type="button" className="leh-send" onClick={() => navigate('/lucky-envelope?tab=send')}>
                Phát lì xì tiếp 🧧
              </button>
              <button type="button" className="leh-later" onClick={() => setOpenMode(null)}>
                Đóng
              </button>
              </>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

export default LuckyEnvelopeHomeBanner;
