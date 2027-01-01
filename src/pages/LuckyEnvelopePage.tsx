import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useAccount, useConnect, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { injected } from "wagmi/connectors";
import { createPublicClient, decodeEventLog, fallback, formatUnits, http, keccak256, parseAbiItem, stringToBytes } from "viem";
import { bsc } from "viem/chains";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { buildProfileSearchOrSets, mergeProfileSearchCandidates, profileDisplayName, rankProfileSearchResults } from "@/lib/profileSearch";
import { ERC20_APPROVE_ABI, ERC20_READ_ABI, ERC20_TRANSFER_ABI, LUCKY_ENVELOPE_AUTO_ESCROW_LOCKED_MESSAGE, LUCKY_ENVELOPE_AUTO_ESCROW_READY, LUCKY_ENVELOPE_CHAIN_ID, LUCKY_ENVELOPE_DIRECT_CHAIN_ID, LUCKY_ENVELOPE_ESCROW_ABI, LUCKY_ENVELOPE_ESCROW_ADDRESS, LUCKY_ENVELOPE_EXPIRY_DAYS, LUCKY_ENVELOPE_SCOPE, LUCKY_ENVELOPE_TOKENS, formatRawAmount, luckyEnvelopeMetadataHash, maxEnvelopesForScope, parseEnvelopeCount, parseTokenAmount, splitExact, type LuckyEnvelopeDeliveryMode } from "@/lib/luckyEnvelopeReal";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { luckyEnvelopeWelcomeImage } from "../assets/lucky-envelope-welcome";
import { luckyEnvelopeOpenImage } from "../assets/lucky-envelope-open";
import { camlyCoinLuckyImage as camlyCoinImage } from "../assets/camly-coin-lucky";
import { bitcoinCoinLuckyImage as bitcoinCoinImage } from "../assets/bitcoin-coin-lucky";
import { usdtCoinLuckyImage as usdtCoinImage } from "../assets/usdt-coin-lucky";
import { funMoneyCoinImage } from "../assets/fun-money-coin-lucky";
import { luckyEnvelopeGiveBgImage } from "../assets/lucky-envelope-give-bg";
import { ANGEL_HUU_KIET_CANONICAL, LOVEHUB_MEMBER_NAMES, LOVEHUB_MEMBER_USERNAMES, LOVEHUB_MEMBER_WALLETS, LOVEHUB_PROFILE_LOOKUP_USERNAMES, canonicalizeLoveHubProfileRow, isLoveHubMemberIdentity, isWrongAngelHuuKietAccount, resolveConfirmedLoveHubWallet } from "@/lib/loveHubMembers";
import { createLuckyRequestRound, isExcludedFromLuckyRound, LUCKY_REQUEST_PAYMENT_PREFIX, parseLuckyExcludedPeople } from "@/lib/luckyEnvelopeRequests";
import { GIFT_REGISTRATION_REQUIRED_MESSAGE, isGiftEligibleProfile, selectPublicProfilesWithGiftEligibility } from "@/lib/giftEligibility";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

/**
 * Bao Lì Xì Yêu Thương — bản xem trước đơn giản đúng 3 bước (Ái Vân chốt 15:25 KL 31/12/2026):
 * 1) Hình chào đón Cha Vũ Trụ + bé Ly, nút "Mở Bao Ngay!" thở.
 * 2) Bao rực rỡ, nút vàng sáng "Phát lì xì" trên bao.
 * 3) Chỗ tặng quà một màn hình gọn: tổng USDT + CAMLY, số người nhận,
 *    chia đều/ngẫu nhiên, Xác nhận → kết nối MetaMask → ký chuyển thẳng từng ví.
 * Hai cách tặng: Thủ công (người nhận mở bao, người tặng xác nhận chuyển thẳng)
 * và Tự động qua hộp giữ tiền (người tặng nạp hộp một lần, người nhận mở là
 * hộp tự trả, không duyệt thủ công). Tự động chỉ mở tiền thật khi đã deploy/test.
 */

type Step = "welcome" | "reveal" | "give";
type Scope = "Trang chủ" | "Nhóm LoveHUB" | "Chọn người nhận";
type Split = "Ngẫu nhiên may mắn" | "Chia đều";
type RealPerson = { id: string; name: string; username: string; avatarUrl: string | null; walletAddress: string | null };
const personLabel = (person: Pick<RealPerson, "name" | "username">) => person.name ? `${person.name} (@${person.username})` : `@${person.username}`;
const personInitial = (person: Pick<RealPerson, "name" | "username">) => (person.name || person.username).replace(/^@/, "").slice(0, 1).toUpperCase() || "♡";
export const HUNG_ENVELOPE_KEY = "fun-lucky-envelope-hung-v1";
const parseAmount = (value: string) => {
  const n = Number(String(value).replace(/[^0-9.,]/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const fmt = (n: number, max = 2) =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: max });
function playCelebrationSound() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = "triangle"; osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.09;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(gain).connect(ctx.destination); osc.start(t); osc.stop(t + 0.45);
    });
    // Mưa xu rich rich rich ba đợt như nhận gift ngoài FUN Rich
    for (let wave = 0; wave < 3; wave++) for (let i = 0; i < 24; i++) {
      const t = ctx.currentTime + wave * 0.38 + i * 0.034 + Math.random() * 0.025;
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = "sine"; osc.frequency.value = 2600 + Math.random() * 2800;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.1 + Math.random() * 0.05, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22 + Math.random() * 0.15);
      osc.connect(gain).connect(ctx.destination); osc.start(t); osc.stop(t + 0.42);
    }
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.18, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const noise = ctx.createBufferSource(); noise.buffer = buffer;
    const ng = ctx.createGain(); ng.gain.value = 0.08;
    const filter = ctx.createBiquadFilter(); filter.type = "highpass"; filter.frequency.value = 1800;
    noise.connect(filter).connect(ng).connect(ctx.destination); noise.start();
  } catch { /* Âm thanh mẫu không phát được thì giao diện vẫn mở bình thường. */ }
}

const styles = `
  .le-page{min-height:100dvh;background:linear-gradient(160deg,#064e3b 0%,#047857 48%,#065f46 100%);color:#fff;padding:10px 12px 16px;font-family:inherit}
  .le-shell{max-width:680px;margin:0 auto}.le-shell-give{max-width:560px}
  .le-page-give{position:relative;isolation:isolate;box-sizing:border-box;display:flex;flex-direction:column;background:radial-gradient(circle at 50% 0%,#1d4ed8 0%,#0b1e4b 52%,#071633 100%);padding:16px 12px}
  .le-page-give:before{content:"";position:fixed;inset:0;z-index:-1;background-image:linear-gradient(rgba(2,32,71,.04),rgba(2,32,71,.04)),var(--le-give-bg);background-size:100% 100%,contain;background-position:center;background-repeat:no-repeat;pointer-events:none}
  .le-page-give .le-shell-give{position:relative;z-index:1;width:100%;margin:auto}
  .le-page-give .le-back{position:fixed;top:12px;left:12px;z-index:50;display:inline-block;background:linear-gradient(180deg,#fbbf24,#d97706);color:#451a03;border:2px solid #fde68a;border-radius:999px;padding:7px 16px;box-shadow:0 6px 16px rgba(0,0,0,.35)}
  .le-page-give .le-give{margin-top:0;border:3px solid #d4af37;border-radius:22px;box-shadow:0 0 0 2px #fff7cc,0 0 0 5px #b8860b,0 24px 60px rgba(0,0,0,.45)}
  .le-back{color:#fde68a;font-weight:800;text-decoration:none;font-size:15px}
  .le-card{margin-top:14px;background:radial-gradient(circle at 50% 0%,rgba(253,230,138,.55),transparent 52%),linear-gradient(165deg,#065f46,#047857);border:2px solid #e7c66a;border-radius:26px;padding:14px 14px 18px;box-shadow:0 24px 60px rgba(0,0,0,.35);text-align:center;animation:none}
  .le-card-welcome{background:transparent;border:0;border-radius:0;padding:0;box-shadow:none}
  .le-art{position:relative;display:block;width:min(100%,calc((100dvh - 120px)*16/9));max-width:100%;margin:0 auto;padding:0;cursor:pointer;border-radius:20px;overflow:hidden;border:0;box-shadow:0 18px 44px rgba(0,0,0,.38);background:transparent}
  .le-art img{display:block;width:100%;max-width:100%;height:auto;max-height:calc(100dvh - 120px);object-fit:contain;object-position:center}
  .le-art-wrap{position:relative;border-radius:20px;overflow:hidden;border:2px solid rgba(253,230,138,.95);box-shadow:0 16px 36px rgba(127,29,29,.35);background:#7f1d1d;cursor:pointer}
  .le-art-wrap{width:min(100%,calc((100dvh - 120px)*16/9));max-width:100%;margin:0 auto}.le-art-wrap img{display:block;width:100%;max-width:100%;height:auto;max-height:calc(100dvh - 120px);object-fit:contain;object-position:center}
  .le-art-wrap .le-burst{top:42%}
  @keyframes le-reveal-breathe{0%,100%{transform:translateY(4px) scale(.985);box-shadow:0 0 30px 10px rgba(255,205,46,.98),0 0 76px 26px rgba(255,150,0,.72),inset 0 0 26px rgba(255,255,210,.9)}50%{transform:translateY(-7px) scale(1.035);box-shadow:0 0 50px 18px rgba(255,240,140,1),0 0 110px 42px rgba(255,150,0,.95),inset 0 0 40px rgba(255,255,230,1)}}
  .le-reveal-send{position:absolute;left:40.4%;bottom:24.2%;z-index:9;width:19.2%;min-height:7.6%;overflow:visible;border:0;border-radius:999px;background:transparent;color:transparent;cursor:pointer;animation:le-reveal-breathe 1.05s ease-in-out infinite}
  .le-reveal-send:before{content:"";position:absolute;top:0;bottom:0;left:-70%;width:45%;background:linear-gradient(105deg,transparent,rgba(255,255,230,.9),transparent);transform:skewX(-18deg);animation:le-cta-sheen 1.8s ease-in-out infinite;pointer-events:none}
  .le-reveal-send:active{transform:scale(.97)}
  .le-cta{position:relative;overflow:hidden;width:100%;margin-top:16px;border:2px solid #fde68a;border-radius:999px;padding:16px;background:linear-gradient(180deg,#f87171,#dc2626 55%,#991b1b);color:#fff;font-size:18px;font-weight:1000;cursor:pointer;animation:le-cta-breathe 1.8s ease-in-out infinite}
  .le-cta:before{content:"";position:absolute;top:0;bottom:0;left:-70%;width:45%;background:linear-gradient(105deg,transparent,rgba(255,247,204,.75),transparent);transform:skewX(-18deg);animation:le-cta-sheen 1.8s ease-in-out infinite;pointer-events:none}
  .le-cta:active{transform:scale(.97)}
  @keyframes le-cta-breathe{0%,100%{transform:scale(1);border-color:#fbbf24;box-shadow:0 10px 20px rgba(153,27,27,.32),0 0 0 0 rgba(251,191,36,.45)}50%{transform:scale(1.03);border-color:#fff7cc;box-shadow:0 12px 26px rgba(153,27,27,.42),0 0 30px 8px rgba(251,191,36,.55)}}
  @keyframes le-cta-sheen{0%,55%{left:-70%}90%,100%{left:125%}}
  @keyframes le-pop{from{transform:scale(.82) translateY(28px);opacity:0}to{transform:scale(1) translateY(0);opacity:1}}
  .le-later{width:auto;min-width:180px;margin-top:10px;padding:9px 26px;border:2px solid rgba(253,230,138,.8);border-radius:999px;padding:12px;background:rgba(255,255,255,.12);color:#fff;font-size:15px;font-weight:900;cursor:pointer}
  .le-approve-card .le-later,.le-give .le-later{background:#ecfdf5;color:#065f46;border-color:#059669;min-height:44px}
  .le-welcome-open{position:absolute;left:39%;top:81.5%;z-index:9;width:20.5%;height:9%;border:0;border-radius:999px;background:transparent;color:transparent;cursor:pointer;box-shadow:0 0 18px 4px rgba(255,205,46,.55);animation:le-glow 1.05s ease-in-out infinite}@keyframes le-glow{0%,100%{transform:translateY(4px) scale(.985);box-shadow:0 0 26px 8px rgba(255,205,46,.95),0 0 64px 22px rgba(255,150,0,.65),inset 0 0 22px rgba(255,255,210,.85)}50%{transform:translateY(-7px) scale(1.035);box-shadow:0 0 44px 16px rgba(255,240,140,1),0 0 96px 36px rgba(255,150,0,.9),inset 0 0 34px rgba(255,255,230,1)}}.le-tap-hand{position:absolute;right:-4%;top:38%;z-index:10;font-size:clamp(26px,4.5vw,46px);line-height:1;pointer-events:none;filter:drop-shadow(0 3px 5px rgba(0,0,0,.45)) drop-shadow(0 0 10px rgba(255,220,90,.95));animation:le-tap-press 1.05s ease-in-out infinite}@keyframes le-tap-press{0%,100%{transform:translate(6px,-4px) rotate(-18deg) scale(1)}45%{transform:translate(-3px,4px) rotate(-18deg) scale(.86)}60%{transform:translate(-3px,4px) rotate(-18deg) scale(.9)}}.le-sample{margin-top:12px;color:#ecfdf5;font-size:13px;font-weight:800}
  .le-burst{position:absolute;left:50%;top:58%;width:0;height:0;z-index:8;pointer-events:none}
  .le-coin{position:absolute;background:transparent;animation:le-coin-fly 1.55s cubic-bezier(.15,.75,.3,1) forwards}
  .le-coin img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 5px 8px rgba(0,0,0,.35)) drop-shadow(0 0 7px rgba(251,191,36,.75))}
  @keyframes le-coin-fly{0%{transform:translate(0,0) rotate(0deg) scale(.45);opacity:0}12%{opacity:1}70%{opacity:1}100%{transform:translate(var(--le-x),var(--le-y)) rotate(var(--le-r)) scale(1);opacity:0}}
  .le-give{margin-top:6px;background:#fff;color:#12352a;border:2px solid #e7c66a;border-radius:18px;padding:11px 13px 10px;box-shadow:0 10px 24px rgba(4,47,46,.22);animation:none;transform:none;filter:none}
  .le-give h1{margin:0;font-size:28px;line-height:1.15;font-weight:1000;color:#065f46;text-align:center}
  .le-give-sub{text-align:center;color:#5b6b63;font-size:12px;font-weight:700;margin:2px 0 2px}
  .le-field{margin:6px 0}
  .le-field label{display:block;font-size:13px;font-weight:1000;color:#065f46;margin-bottom:3px}
  .le-input{width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:10px;padding:8px 10px;background:#fff;font-weight:800;color:#12352a;font-size:15px;animation:none;transform:none;filter:none}
  textarea.le-input{min-height:38px;resize:vertical;line-height:1.35;font-size:13px;padding:7px 10px}
  .le-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .le-three{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr) minmax(0,.8fr);gap:8px}
  .le-three .le-field{min-width:0}
  .le-three .le-field label{white-space:nowrap}
  .le-three .le-input{min-width:0}
  .le-pills{display:flex;gap:6px;flex-wrap:wrap}
  .le-pill{border:1px solid #a7f3d0;background:#ecfdf5;color:#065f46;border-radius:999px;padding:7px 12px;font-weight:900;cursor:pointer;font-size:13px;animation:none;transform:none}
  .le-pill-on{background:#065f46;color:#fff}
  .le-per{margin-top:6px;background:#ecfdf5;border:1px solid #6ee7b7;border-radius:10px;padding:7px;line-height:1.4;font-weight:800;color:#065f46;text-align:center;font-size:14px}
  .le-scope-note{margin-top:6px;background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:7px 9px;line-height:1.4;font-weight:700;color:#92400e;font-size:13px}
  .le-people{position:relative;margin-top:6px}
  .le-people-dropdown{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:30;background:#fff;border:2px solid #6ee7b7;border-radius:14px;box-shadow:0 16px 36px rgba(6,78,59,.28);max-height:min(220px,42dvh);overflow:auto;padding:4px}
  .le-person{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;background:#fff;border:1px solid transparent;border-radius:10px;padding:5px 7px;font-size:13px;font-weight:800;color:#065f46;cursor:pointer;text-align:left}.le-person-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.25}.le-person-name small{color:#047857;font-weight:700}.le-person-username-main{font-size:14px;font-weight:900;color:#065f46}
  .le-person:hover{background:#ecfdf5}
  .le-person input{width:17px;height:17px;accent-color:#059669;flex:0 0 auto}
  .le-person-on{border-color:#059669;background:#ecfdf5}
  .le-person-avatar{width:32px;height:32px;border-radius:50%;object-fit:cover;flex:0 0 auto;background:#d1fae5;display:grid;place-items:center;font-weight:1000}
  .le-selected{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
  .le-selected-chip{display:inline-flex;align-items:center;gap:5px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;border-radius:999px;padding:3px 5px 3px 9px;font-size:12px;font-weight:900}
  .le-selected-chip button{border:0;background:#059669;color:#fff;border-radius:50%;width:24px;height:24px;line-height:24px;cursor:pointer;font-weight:1000;padding:0}
  .le-error{margin-top:10px;color:#b91c1c;font-weight:900;text-align:center}
  .le-note{font-size:12px;line-height:1.4;color:#5b6b63;margin-top:8px;text-align:center}
  .le-approve{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));background:rgba(4,47,46,.72);overflow-y:auto}
  .le-approve-card{width:min(520px,100%);max-height:92dvh;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#fff;color:#12352a;border:3px solid #f59e0b;border-radius:24px;padding:18px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.4)}
  .le-approve-sample{margin:12px auto;max-width:420px;background:rgba(255,251,235,.96);color:#92400e;border:1px solid #f59e0b;border-radius:999px;padding:8px 14px;font-size:13px;font-weight:800}
  .le-confirm{width:100%;margin-top:8px;border:2px solid #fde68a;border-radius:999px;padding:11px;background:linear-gradient(180deg,#ef4444,#dc2626 55%,#991b1b);color:#fff;font-size:17px;font-weight:1000;cursor:pointer;animation:none;transform:none;filter:none}
  @media(max-width:560px){.le-page{padding:max(8px,env(safe-area-inset-top)) 8px max(12px,env(safe-area-inset-bottom))}.le-page-give{padding:calc(env(safe-area-inset-top,0px) + 56px) 8px max(12px,env(safe-area-inset-bottom))}.le-page-give:before{background-size:100% 100%,contain;background-position:center}.le-page-give .le-back{top:max(8px,env(safe-area-inset-top));left:8px;padding:7px 12px;font-size:14px}.le-give{padding:10px 10px 9px;border-radius:18px}.le-give h1{font-size:26px}.le-two{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:7px}.le-three{grid-template-columns:minmax(0,1fr) minmax(0,1.25fr) minmax(0,.8fr);gap:6px}.le-three .le-field label{font-size:12px;letter-spacing:-.02em}.le-three .le-input{padding:8px 7px}.le-field{min-width:0}.le-input{min-height:44px;font-size:16px}.le-pill{min-height:40px;padding:7px 9px;font-size:12px}.le-pills{gap:5px}.le-scope-note,.le-per{font-size:12.5px;overflow-wrap:anywhere}.le-people-dropdown{max-height:min(220px,42dvh)}.le-person{min-height:48px}.le-selected-chip{max-width:100%;overflow-wrap:anywhere}.le-approve{padding:max(8px,env(safe-area-inset-top)) 8px max(8px,env(safe-area-inset-bottom))}.le-approve-card{width:100%;max-height:calc(100dvh - 16px);padding:14px 12px;border-radius:20px}.le-confirm{min-height:50px;padding:10px 8px;font-size:16px}.le-later{min-width:0;width:min(100%,240px)}}
  @media(max-width:380px){.le-three{gap:5px}.le-three .le-field label{font-size:11px}.le-three .le-input{padding:8px 6px}}
  @media(prefers-reduced-motion:reduce){.le-card,.le-cta,.le-cta:before,.le-reveal-send,.le-welcome-open,.le-tap-hand{animation:none}.le-burst{display:none}}
`;

function CoinBurst({ burstKey }: { burstKey: number }) {
  if (!burstKey) return null;
  const coinImages = [bitcoinCoinImage, camlyCoinImage, funMoneyCoinImage, usdtCoinImage];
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
  return (
    <span className="le-burst" key={burstKey} aria-hidden="true">
      {coins.map((coin, index) => (
        <span
          key={index}
          className="le-coin"
          style={
            {
              "--le-x": coin.x,
              "--le-y": coin.y,
              "--le-r": coin.r,
              animationDelay: coin.delay,
              width: 46 + (index % 4) * 6,
              height: 46 + (index % 4) * 6,
              marginLeft: -(23 + (index % 4) * 3),
              marginTop: -(23 + (index % 4) * 3),
              left: 0,
              top: 0,
            } as React.CSSProperties
          }
        >
          <img src={coinImages[index % coinImages.length]} alt="" draggable={false} />
        </span>
      ))}
    </span>
  );
}

// Giao diện mặc định chốt theo ảnh Ái Vân chụp 17:27 KL 31/12/2026.
// Mỗi lần mở chỗ tặng quà đều trở về đúng mặc định này, không nhớ lựa chọn cũ.
const DEFAULT_GIVE = {
  scope: "Trang chủ" as Scope,
  split: "Chia đều" as Split,
  wish: "Chúc cả nhà hạnh phúc và giàu có trong Ánh Sáng Yêu Thương Thuần Khiết của Cha Vũ Trụ.",
  totalUsdt: "100",
  totalCamly: "1000000",
  recipients: "20",
  deliveryMode: "manual" as LuckyEnvelopeDeliveryMode,
};

export default function LuckyEnvelopePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialStep: Step =
    searchParams.get("tab") === "send" ? "give" : searchParams.get("tab") === "open" ? "reveal" : "welcome";
  const [step, setStep] = useState<Step>(initialStep);
  const [scope, setScope] = useState<Scope>(DEFAULT_GIVE.scope);
  const [deliveryMode, setDeliveryMode] = useState<LuckyEnvelopeDeliveryMode>(DEFAULT_GIVE.deliveryMode);
  const [split, setSplit] = useState<Split>(DEFAULT_GIVE.split);
  const [wish, setWish] = useState(DEFAULT_GIVE.wish);
  const [burstKey, setBurstKey] = useState(1);
  const [totalUsdt, setTotalUsdt] = useState(DEFAULT_GIVE.totalUsdt);
  const [totalCamly, setTotalCamly] = useState(DEFAULT_GIVE.totalCamly);
  const [recipients, setRecipients] = useState(DEFAULT_GIVE.recipients);
  const [showApprove, setShowApprove] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [selectedPeople, setSelectedPeople] = useState<RealPerson[]>([]);
  const [peopleResults, setPeopleResults] = useState<RealPerson[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [peopleError, setPeopleError] = useState("");
  const [txStatus, setTxStatus] = useState("");
  const [txError, setTxError] = useState("");
  const [isSigning, setIsSigning] = useState(false);
  const signingRef = useRef(false);
  const [txResults, setTxResults] = useState<Array<{label:string;hash?:string;status:string;recipient?:RealPerson;amountText?:string;successful?:boolean;recorded?:boolean}>>([]);
  const [senderIdentity, setSenderIdentity] = useState<RealPerson | null>(null);
  const [txDone, setTxDone] = useState(false);
  const [directUncertain, setDirectUncertain] = useState<{lockKey:string;jobKey:string;label:string}|null>(null);
  const { userId } = useCurrentUser();
  const { address, isConnected, chainId } = useAccount();
  const { connectAsync } = useConnect();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const [peopleSearch, setPeopleSearch] = useState("");
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [loveHubOpen, setLoveHubOpen] = useState(false);
  const [loveHubNames, setLoveHubNames] = useState<Record<string, string>>(LOVEHUB_MEMBER_NAMES);
  const [loveHubWallets, setLoveHubWallets] = useState<Record<string, string>>({ ...LOVEHUB_MEMBER_WALLETS });
  const [loveHubAvatars, setLoveHubAvatars] = useState<Record<string, string>>({});
  const [loveHubIds, setLoveHubIds] = useState<Record<string, string>>({});
  const [excludedLoveHubUsernames, setExcludedLoveHubUsernames] = useState<string[]>([]);
  const [copiedLoveHubWallet, setCopiedLoveHubWallet] = useState("");
  const [brokenAvatarIds, setBrokenAvatarIds] = useState<Set<string>>(new Set());
  const [desiredRecipients, setDesiredRecipients] = useState("");
  const [randomPicking, setRandomPicking] = useState(false);
  const [directSeed, setDirectSeed] = useState(() => Math.floor(Math.random() * 0xffffffff) >>> 0);
  const [formError, setFormError] = useState("");
  const [requestContext, setRequestContext] = useState<{ roundId: string; requesterId: string; scopeLabel: string } | null>(null);
  const [creatingRound, setCreatingRound] = useState(false);
  const [senderProfileWallet, setSenderProfileWallet] = useState<string | null>(null);
  const [senderWalletLoading, setSenderWalletLoading] = useState(true);
  const [connectingWallet, setConnectingWallet] = useState(false);
  // Mỗi lượt tặng mới có mã riêng. Khóa chống trùng chỉ bảo vệ đúng lượt
  // đang ký/dở dang, không khóa lượt tặng tiếp theo dù cùng người/cùng số tiền.
  const [giftAttemptId, setGiftAttemptId] = useState(() => `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const hasProfileWallet = !!senderProfileWallet && /^0x[a-fA-F0-9]{40}$/.test(senderProfileWallet);
  const walletMatchesProfile = hasProfileWallet && !!address && address.toLowerCase() === senderProfileWallet!.toLowerCase();
  const autoWalletReady = hasProfileWallet && isConnected && walletMatchesProfile;
  const shortWallet = (value?: string | null) => value ? `${value.slice(0, 6)}…${value.slice(-4)}` : "";
  const connectSenderWallet = async () => {
    setConnectingWallet(true); setTxError("");
    try {
      const connected = isConnected && address ? { accounts: [address] } : await connectAsync({ connector: injected(), chainId: LUCKY_ENVELOPE_CHAIN_ID });
      const wallet = connected.accounts[0];
      if (!wallet) throw new Error("Chưa kết nối được ví MetaMask.");
      if (chainId !== LUCKY_ENVELOPE_CHAIN_ID) await switchChainAsync({ chainId: LUCKY_ENVELOPE_CHAIN_ID }).catch(() => undefined);
      if (hasProfileWallet && wallet.toLowerCase() !== senderProfileWallet!.toLowerCase()) {
        setDeliveryMode("manual");
        setTxError(`Ví MetaMask đang kết nối (${shortWallet(wallet)}) khác ví đã cập nhật trên hồ sơ (${shortWallet(senderProfileWallet)}). Bé kết nối đúng ví hồ sơ để tặng tự động, hoặc treo bao lì xì thủ công nhé.`);
      }
    } catch (error) {
      setDeliveryMode("manual");
      setTxError(error instanceof Error ? error.message : "Chưa kết nối được ví MetaMask, bé treo bao lì xì thủ công nhé.");
    } finally { setConnectingWallet(false); }
  };
  useEffect(() => {
    let cancelled = false;
    if (!userId) { setSenderProfileWallet(null); setSenderIdentity(null); setSenderWalletLoading(false); return; }
    setSenderWalletLoading(true);
    supabase.from("public_profiles").select("id,username,full_name,display_name,avatar_url,public_wallet_address").eq("id", userId).maybeSingle()
      .then(({ data }) => { if (!cancelled) { setSenderProfileWallet(data?.public_wallet_address || null); setSenderIdentity(data ? { id: data.id, name: profileDisplayName(data), username: data.username, avatarUrl: data.avatar_url ?? null, walletAddress: data.public_wallet_address ?? null } : null); } })
      .catch(() => { if (!cancelled) setSenderProfileWallet(null); })
      .finally(() => { if (!cancelled) setSenderWalletLoading(false); });
    return () => { cancelled = true; };
  }, [userId]);
  useEffect(() => {
    if (!senderWalletLoading && deliveryMode === "auto-escrow" && !autoWalletReady) setDeliveryMode("manual");
  }, [senderWalletLoading, deliveryMode, autoWalletReady]);

  const openGiveDefault = () => {
    setScope(DEFAULT_GIVE.scope);
    setDeliveryMode(DEFAULT_GIVE.deliveryMode);
    setSplit(DEFAULT_GIVE.split);
    setWish(DEFAULT_GIVE.wish);
    setTotalUsdt(DEFAULT_GIVE.totalUsdt);
    setTotalCamly(DEFAULT_GIVE.totalCamly);
    setRecipients(DEFAULT_GIVE.recipients);
    setSelectedPeople([]); setDesiredRecipients("");
    setExcludedLoveHubUsernames([]); setLoveHubOpen(false);
    setPeopleSearch(""); setPeopleOpen(false);
    setShowApprove(false);
    setTxStatus(""); setTxError(""); setTxResults([]); setTxDone(false);
    setRequestContext(null); setDirectUncertain(null); setCreatingRound(false);
    setGiftAttemptId(`${Date.now()}-${Math.random().toString(36).slice(2)}`);
    setStep("give");
  };

  // Vào lại chỗ tặng lần 2/3... (kể cả cùng URL ?tab=send) luôn mở form mới,
  // không giữ modal/state/khóa của lượt trước làm bấm tặng không hiện gì.
  useEffect(() => {
    if (searchParams.get("tab") === "send" && !searchParams.get("requestRound")) openGiveDefault();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  useEffect(() => {
    const roundId = searchParams.get("requestRound");
    const requesterId = searchParams.get("requester");
    if (!roundId || !requesterId) return;
    let cancelled = false;
    (async () => {
      const { data } = await selectPublicProfilesWithGiftEligibility(
        (fields) => supabase.from("public_profiles").select(fields).eq("id", requesterId).maybeSingle(),
        "id,username,username_normalized,full_name,display_name,avatar_url,public_wallet_address,is_banned",
      );
      if (cancelled || !data || data.is_banned || isWrongAngelHuuKietAccount(data.id) || !isGiftEligibleProfile(data) || !/^0x[a-fA-F0-9]{40}$/.test(data.public_wallet_address || "")) {
        if (!cancelled) setFormError(isWrongAngelHuuKietAccount(requesterId) ? "Yêu cầu này thuộc tài khoản ví đuôi 089 đã bị chặn nên không xác nhận tặng vào đó nữa ạ." : data && !isGiftEligibleProfile(data) ? `${GIFT_REGISTRATION_REQUIRED_MESSAGE}. Yêu cầu chờ của hồ sơ tạm này không được xác nhận tặng ạ.` : "Chưa đọc được người vừa bấm mở bao hoặc người đó chưa có ví BSC hợp lệ ạ.");
        return;
      }
      const usdtRaw = /^\d+$/.test(searchParams.get("usdtRaw") || "") ? BigInt(searchParams.get("usdtRaw") as string) : 0n;
      const camlyRaw = /^\d+$/.test(searchParams.get("camlyRaw") || "") ? BigInt(searchParams.get("camlyRaw") as string) : 0n;
      setRequestContext({ roundId, requesterId, scopeLabel: searchParams.get("scopeLabel") || scope });
      setScope("Chọn người nhận");
      setSplit("Chia đều");
      setWish((searchParams.get("wish") || wish).slice(0, 500));
      setTotalUsdt(usdtRaw > 0n ? formatUnits(usdtRaw, LUCKY_ENVELOPE_TOKENS.USDT.decimals) : "");
      setTotalCamly(camlyRaw > 0n ? formatUnits(camlyRaw, LUCKY_ENVELOPE_TOKENS.CAMLY.decimals) : "");
      const { data: roundPost } = await (supabase as any).from("posts").select("metadata").eq("id", roundId).maybeSingle();
      if (cancelled) return;
      const excluded = parseLuckyExcludedPeople(roundPost?.metadata?.excluded);
      if (isExcludedFromLuckyRound({ excluded }, requesterId, [data.username, data.username_normalized])) {
        setFormError("Người này đã bị loại khỏi danh sách nhận của riêng đợt Bao Lì Xì này nên không xác nhận tặng được ạ.");
        return;
      }
      const requester = canonicalizeLoveHubProfileRow(data as any);
      if (!requester) { setFormError("Yêu cầu này đã bị chặn, không xác nhận tặng vào tài khoản đó nữa ạ."); return; }
      setSelectedPeople([{ id: requester.id, name: profileDisplayName(requester), username: requester.username, avatarUrl: requester.avatar_url ?? null, walletAddress: requester.public_wallet_address }]);
      setDesiredRecipients("1");
      setStep("give");
      setShowApprove(true);
    })();
    return () => { cancelled = true; };
    // Chỉ nạp một lần từ thông báo yêu cầu mở bao.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (scope !== "Chọn người nhận" || !peopleOpen) return;
    const query = peopleSearch.trim().replace(/^@/, "");
    let cancelled = false;
    setPeopleLoading(true); setPeopleError("");
    const timer = window.setTimeout(async () => {
      try {
        // Đúng nguồn tìm kiếm công khai của FUN Profile. Bảng profiles bị RLS
        // chặn với nhiều phiên nên không dùng để tìm người nhận nữa.
        const fields = "id, username, username_normalized, full_name, display_name, avatar_url, public_wallet_address, is_banned";
        let ranked: any[];
        if (query.length < 2) {
          const { data, error } = await selectPublicProfilesWithGiftEligibility((selectFields) => supabase.from("public_profiles").select(selectFields).not("public_wallet_address", "is", null).limit(50), fields);
          if (error) throw error;
          ranked = data ?? [];
        } else {
          const settled = await Promise.allSettled(buildProfileSearchOrSets(query).map(async (or) => {
            const { data, error } = await selectPublicProfilesWithGiftEligibility((selectFields) => supabase.from("public_profiles").select(selectFields).not("public_wallet_address", "is", null).or(or).limit(100), fields);
            if (error) throw error;
            return data ?? [];
          }));
          const groups = settled.filter((r): r is PromiseFulfilledResult<any[]> => r.status === "fulfilled").map((r) => r.value);
          if (!groups.length) throw new Error("public_profiles search failed");
          ranked = rankProfileSearchResults(mergeProfileSearchCandidates(groups as Array<Array<{id:string}>>), query,
            (row: any) => [row.username, row.username_normalized, row.full_name, row.display_name], 50) as any[];
        }
        ranked = ranked.map((row: any) => canonicalizeLoveHubProfileRow(row)).filter(Boolean);
        if (/huu\s*kiet|huukiet/i.test(query) && !ranked.some((row: any) => row.id === ANGEL_HUU_KIET_CANONICAL.userId)) {
          const { data: canonical } = await selectPublicProfilesWithGiftEligibility((selectFields) => supabase.from("public_profiles").select(selectFields).eq("id", ANGEL_HUU_KIET_CANONICAL.userId).maybeSingle(), fields);
          const row = canonical ? canonicalizeLoveHubProfileRow(canonical as any) : null;
          if (row) ranked = [row, ...ranked];
        }
        if (cancelled) return;
        setPeopleResults(ranked.filter((row, index, all) => row.id && row.username && row.id !== userId && !row.is_banned && isGiftEligibleProfile(row) && /^0x[a-fA-F0-9]{40}$/.test(row.public_wallet_address || "") && all.findIndex((r) => r.id === row.id || String(r.username).toLowerCase() === String(row.username).toLowerCase() || String(r.public_wallet_address).toLowerCase() === String(row.public_wallet_address).toLowerCase()) === index).slice(0, 30).map((row) => ({
          id: row.id,
          name: profileDisplayName(row),
          username: row.username,
          avatarUrl: row.avatar_url ?? null,
          walletAddress: row.public_wallet_address || null,
        })));
      } catch {
        if (!cancelled) { setPeopleResults([]); setPeopleError("Chưa tìm được user thật lúc này, bé thử lại giúp Muse nhé."); }
      } finally { if (!cancelled) setPeopleLoading(false); }
    }, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [peopleSearch, peopleOpen, scope, userId]);

  useEffect(() => {
    if (scope !== "Nhóm LoveHUB" || !loveHubOpen) return;
    let cancelled = false;
    (async () => {
      try {
        const fields = "id, username, username_normalized, full_name, display_name, avatar_url, public_wallet_address";
        const [byUsername, byNormalized] = await Promise.all([
          selectPublicProfilesWithGiftEligibility((selectFields) => supabase.from("public_profiles").select(selectFields).in("username", [...LOVEHUB_PROFILE_LOOKUP_USERNAMES]), fields),
          selectPublicProfilesWithGiftEligibility((selectFields) => supabase.from("public_profiles").select(selectFields).in("username_normalized", [...LOVEHUB_PROFILE_LOOKUP_USERNAMES]), fields),
        ]);
        if (cancelled) return;
        const names: Record<string, string> = {};
        const wallets: Record<string, string> = {};
        const avatars: Record<string, string> = {};
        const ids: Record<string, string> = {};
        [...(byUsername.data ?? []), ...(byNormalized.data ?? [])].map((row: any) => canonicalizeLoveHubProfileRow(row)).filter(Boolean).forEach((row: any) => {
          if (!isLoveHubMemberIdentity(row.username, row.id) && !isLoveHubMemberIdentity(row.username_normalized, row.id)) return;
          const key = String(row.username_normalized || row.username || "").trim().replace(/^@/, "").toLowerCase();
          const rawKey = String(row.username || "").trim().replace(/^@/, "").toLowerCase();
          const name = profileDisplayName(row);
          const wallet = resolveConfirmedLoveHubWallet(row.username_normalized || row.username, row.public_wallet_address) || "";
          if (key && name) names[key] = name;
          if (rawKey && name) names[rawKey] = name;
          if (key && wallet) wallets[key] = wallet;
          if (rawKey && wallet) wallets[rawKey] = wallet;
          if (key && row.avatar_url) avatars[key] = row.avatar_url;
          if (rawKey && row.avatar_url) avatars[rawKey] = row.avatar_url;
          if (key && row.id) ids[key] = row.id;
          if (rawKey && row.id) ids[rawKey] = row.id;
        });
        setLoveHubNames({ ...names, ...LOVEHUB_MEMBER_NAMES });
        setLoveHubAvatars(avatars);
        setLoveHubIds(ids);
        // Hồ sơ thật thắng mã dự phòng sheet; riêng @father/@camlyd dùng mã
        // Ái Vân đã xác nhận cho tới khi migration hồ sơ thật được chạy.
        setLoveHubWallets({ ...LOVEHUB_MEMBER_WALLETS, ...wallets, father: LOVEHUB_MEMBER_WALLETS.father, camlyd: LOVEHUB_MEMBER_WALLETS.camlyd });
      } catch { /* vẫn hiện đủ 37 @username từ sheet */ }
    })();
    return () => { cancelled = true; };
  }, [scope, loveHubOpen]);

  const copyLoveHubWallet = async (username: string, wallet: string) => {
    try {
      await navigator.clipboard.writeText(wallet);
    } catch {
      const area = document.createElement("textarea");
      area.value = wallet;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopiedLoveHubWallet(username);
    window.setTimeout(() => setCopiedLoveHubWallet((current) => current === username ? "" : current), 1800);
  };
  const toggleLoveHubExcluded = (username: string) => {
    setExcludedLoveHubUsernames((current) => {
      const excluded = current.includes(username);
      const next = excluded ? current.filter((item) => item !== username) : [...current, username];
      const eligibleCount = Math.max(0, LOVEHUB_MEMBER_USERNAMES.length - next.length);
      if (!excluded && parseEnvelopeCount(recipients) > eligibleCount) {
        setRecipients(String(eligibleCount));
      }
      return next;
    });
    setTxError("");
  };
  const syncSelectedPeople = (input: RealPerson[]) => {
    const next = input.filter((person) => !isWrongAngelHuuKietAccount(person.id));
    setSelectedPeople(next);
    setDesiredRecipients(next.length ? String(next.length) : "");
    setDirectSeed(Math.floor(Math.random() * 0xffffffff) >>> 0);
  };
  const fetchRandomPeople = async (wanted: number, forScope: Scope): Promise<RealPerson[]> => {
    const fields = "id, username, username_normalized, full_name, display_name, avatar_url, public_wallet_address, is_banned";
    let rows: any[] = [];
    if (forScope === "Nhóm LoveHUB") {
      const [byUsername, byNormalized] = await Promise.all([
        selectPublicProfilesWithGiftEligibility((selectFields) => supabase.from("public_profiles").select(selectFields).in("username", [...LOVEHUB_PROFILE_LOOKUP_USERNAMES]), fields),
        selectPublicProfilesWithGiftEligibility((selectFields) => supabase.from("public_profiles").select(selectFields).in("username_normalized", [...LOVEHUB_PROFILE_LOOKUP_USERNAMES]), fields),
      ]);
      if (byUsername.error && byNormalized.error) throw byUsername.error;
      rows = [...(byUsername.data ?? []), ...(byNormalized.data ?? [])].map((row: any) => canonicalizeLoveHubProfileRow(row)).filter(Boolean).filter((row: any) => isLoveHubMemberIdentity(row.username, row.id));
    } else {
      // Lấy nhiều trang rồi xáo trộn để không chỉ chọn quanh nhóm đầu danh sách.
      const pages = await Promise.all([0, 500, 1000, 1500].map((from) =>
        selectPublicProfilesWithGiftEligibility((selectFields) => supabase.from("public_profiles").select(selectFields).not("public_wallet_address", "is", null).range(from, from + 499), fields)));
      if (pages.every((page) => page.error)) throw pages[0].error;
      rows = pages.flatMap((page) => page.data ?? []);
    }
    rows = rows.map((row: any) => canonicalizeLoveHubProfileRow(row)).filter(Boolean);
    const pool = rows.filter((row: any) => row.id && row.username && row.id !== userId && !row.is_banned && isGiftEligibleProfile(row)
      && /^0x[a-fA-F0-9]{40}$/.test(row.public_wallet_address || ""))
      .map((row: any) => ({ id: row.id, name: profileDisplayName(row),
        username: row.username, avatarUrl: row.avatar_url ?? null, walletAddress: row.public_wallet_address }));
    const unique = Array.from(new Map(pool.map((person: RealPerson) => [person.id, person])).values())
      .filter((person, index, all) => all.findIndex((p) => p.walletAddress?.toLowerCase() === person.walletAddress?.toLowerCase()) === index);
    for (let i = unique.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [unique[i], unique[j]] = [unique[j], unique[i]];
    }
    return unique.slice(0, wanted);
  };
  const pickRandomRecipients = async () => {
    const wanted = parseEnvelopeCount(desiredRecipients);
    if (wanted < 1 || wanted > 999) { setPeopleError("Bé nhập số người nhận từ 1 tới 999 rồi bấm chọn ngẫu nhiên nhé."); return; }
    setRandomPicking(true); setPeopleError("");
    try {
      const picked = await fetchRandomPeople(wanted, "Chọn người nhận");
      syncSelectedPeople(picked);
      setPeopleOpen(false);
      if (picked.length < wanted) setPeopleError(`Chỉ tìm thấy ${picked.length} user có ví hợp lệ, chưa đủ ${wanted} người bé nhé.`);
    } catch {
      setPeopleError("Chưa chọn ngẫu nhiên được lúc này, bé thử lại giúp Muse nhé.");
    } finally { setRandomPicking(false); }
  };
  const directSelectionKey = () => `lucky-direct-selection-${userId || "guest"}-${scope}-${recipientCount}-${totalUsdtRaw}-${totalCamlyRaw}-${split}-${wish.trim()}`;
  const prepareApprove = async () => {
    // Sau một lượt đã xong, lần bấm Xác nhận kế tiếp luôn là lượt tặng mới:
    // xóa ngữ cảnh yêu cầu cũ và cấp mã lượt mới để không bị khóa chống trùng
    // của lượt trước chặn (kể cả tặng lại đúng người/đúng số tiền).
    if (txDone) {
      setRequestContext(null);
      setGiftAttemptId(`${Date.now()}-${Math.random().toString(36).slice(2)}`);
    }
    setFormError(""); setPeopleOpen(false); setTxError(""); setTxStatus(""); setTxResults([]); setTxDone(false); setDirectUncertain(null);
    setDirectSeed(Math.floor(Math.random() * 0xffffffff) >>> 0);
    setShowApprove(true);
  };

  const usdtTotal = parseAmount(totalUsdt);
  const camlyTotal = parseAmount(totalCamly);
  const recipientCount = scope === "Chọn người nhận" ? selectedPeople.length : parseEnvelopeCount(recipients);
  const totalUsdtRaw = parseTokenAmount(totalUsdt, LUCKY_ENVELOPE_TOKENS.USDT.decimals);
  const totalCamlyRaw = parseTokenAmount(totalCamly, LUCKY_ENVELOPE_TOKENS.CAMLY.decimals);
  const loveHubEligibleCount = Math.max(0, LOVEHUB_MEMBER_USERNAMES.length - excludedLoveHubUsernames.length);
  const maxRecipients = scope === "Nhóm LoveHUB" ? Math.min(maxEnvelopesForScope("lovehub"), loveHubEligibleCount) : 999;
  const desiredCount = parseEnvelopeCount(desiredRecipients);
  const tokenInputInvalid = (usdtTotal > 0 && totalUsdtRaw === 0n) || (camlyTotal > 0 && totalCamlyRaw === 0n);
  const sendValid = !tokenInputInvalid && (totalUsdtRaw > 0n || totalCamlyRaw > 0n) && recipientCount > 0 && recipientCount <= maxRecipients
    && !(scope === "Nhóm LoveHUB" && deliveryMode === "auto-escrow" && excludedLoveHubUsernames.length > 0)
    && (scope !== "Chọn người nhận" || desiredCount === selectedPeople.length);
  const perUsdt = recipientCount ? usdtTotal / recipientCount : 0;
  const perCamly = recipientCount ? camlyTotal / recipientCount : 0;
  const perText = [
    perUsdt > 0 ? `${fmt(perUsdt)} USDT` : "",
    perCamly > 0 ? `${fmt(perCamly, 0)} CAMLY` : "",
  ].filter(Boolean).join(" + ");
  const totalText = [
    totalUsdtRaw > 0n ? `${formatRawAmount(totalUsdtRaw, LUCKY_ENVELOPE_TOKENS.USDT.decimals)} USDT` : "",
    totalCamlyRaw > 0n ? `${formatRawAmount(totalCamlyRaw, LUCKY_ENVELOPE_TOKENS.CAMLY.decimals)} CAMLY` : "",
  ].filter(Boolean).join(" + ");
  // Xem trước đúng số từng người trước khi ký: cùng seed/cách chia lúc chuyển,
  // hiển thị nguyên tử chính xác (không làm tròn) nên cộng lại khớp tổng tuyệt đối.
  const directPreview = selectedPeople.length ? (() => {
    const lucky = split === "Ngẫu nhiên may mắn";
    const seed = directSeed;
    const u = splitExact(totalUsdtRaw, selectedPeople.length, lucky, seed);
    const c = splitExact(totalCamlyRaw, selectedPeople.length, lucky, seed + 1);
    return selectedPeople.map((person,i)=>({ person, usdt:u[i], camly:c[i],
      label:[u[i]>0n?`${formatRawAmount(u[i],18)} USDT`:"", c[i]>0n?`${formatRawAmount(c[i],3)} CAMLY`:""].filter(Boolean).join(" + ") }));
  })() : [];

  const createOpenRequestRound = async () => {
    if (creatingRound) return;
    setTxError(""); setTxStatus("");
    const { data: { session } } = await supabase.auth.getSession();
    const senderId = session?.user.id || userId;
    if (!senderId) { setTxError("Bé đăng nhập FUN Profile trước giúp Muse nhé."); return; }
    if (isWrongAngelHuuKietAccount(senderId) || selectedPeople.some((person) => isWrongAngelHuuKietAccount(person.id)) || isWrongAngelHuuKietAccount(requestContext?.requesterId)) { setTxError("Tài khoản ví đuôi 089 đã bị chặn tặng/nhận Bao Lì Xì, không gửi vào đó nữa ạ."); return; }
    if (scope === "Chọn người nhận" && !selectedPeople.length) { setTxError("Bé chọn người nhận trước giúp Muse nhé."); return; }
    setCreatingRound(true);
    try {
      const scopeKey = scope === "Nhóm LoveHUB" ? "lovehub" : scope === "Chọn người nhận" ? "preselected" : "homepage";
      let notifyPeople = selectedPeople;
      if (scope === "Nhóm LoveHUB") {
        const fields = "id,username,username_normalized,full_name,display_name,avatar_url,public_wallet_address,is_banned";
        const [byUsername, byNormalized] = await Promise.all([
          selectPublicProfilesWithGiftEligibility((selectFields) => supabase.from("public_profiles").select(selectFields).in("username", [...LOVEHUB_PROFILE_LOOKUP_USERNAMES]), fields),
          selectPublicProfilesWithGiftEligibility((selectFields) => supabase.from("public_profiles").select(selectFields).in("username_normalized", [...LOVEHUB_PROFILE_LOOKUP_USERNAMES]), fields),
        ]);
        const unique = new Map<string, RealPerson>();
        [...(byUsername.data ?? []), ...(byNormalized.data ?? [])].map((row: any) => canonicalizeLoveHubProfileRow(row)).filter(Boolean).forEach((row: any) => {
          if (isLoveHubMemberIdentity(row.username, row.id) && row.id && row.id !== senderId && !row.is_banned && isGiftEligibleProfile(row) && /^0x[a-fA-F0-9]{40}$/.test(row.public_wallet_address || "")) {
            unique.set(row.id, { id: row.id, name: profileDisplayName(row), username: row.username, avatarUrl: row.avatar_url ?? null, walletAddress: row.public_wallet_address });
          }
        });
        notifyPeople = Array.from(unique.values()).filter((person) => !excludedLoveHubUsernames.includes(person.username.toLowerCase()));
      }
      const createdRoundId = await createLuckyRequestRound({
        senderId,
        scope: scopeKey,
        split: split === "Ngẫu nhiên may mắn" ? "lucky" : "equal",
        totalUsdtRaw,
        totalCamlyRaw,
        envelopeCount: recipientCount,
        seed: directSeed,
        wish: wish.trim(),
        preselected: scope === "Chọn người nhận" ? selectedPeople.map((p) => ({ ...p, walletAddress: p.walletAddress || "" })) : [],
        excluded: scope === "Nhóm LoveHUB" ? excludedLoveHubUsernames.map((username) => ({ username, id: loveHubIds[username] })) : [],
        scopeLabel: scope,
        totalLabel: totalText,
      });
      // createLuckyRequestRound tự thông báo preselected; LoveHUB thông báo thêm tại đây.
      if (scope === "Nhóm LoveHUB" && notifyPeople.length) {
        await (supabase as any).from("notifications").insert(notifyPeople.map((person) => ({
          user_id: person.id, actor_id: senderId, post_id: createdRoundId, type: "lucky_envelope_available",
          metadata: { kind: "lucky_envelope_open_request_round_v1", round_id: createdRoundId, scope: "lovehub", wish: wish.trim() },
        }))).then(() => undefined, () => undefined);
      }
      setTxDone(true);
      setTxStatus(`Bao lì xì đã treo ở ${scope} rồi bé ơi 🧧🎊 Bao lì xì đã hiện ngay ở bao lì xì nhỏ trên thanh trên và trong danh sách bao lì xì. Người nhận bấm mở bao thì bé sẽ thấy thông báo/yêu cầu chờ xác nhận; bé vào bấm xác nhận rồi ký MetaMask chuyển thẳng. Chưa trừ tiền lúc treo bao lì xì.`);
      if (soundOn) playCelebrationSound();
    } catch (error) {
      setTxError(error instanceof Error ? error.message : "Chưa treo được bao lì xì lúc này, bé thử lại giúp Muse nhé. Chưa trừ tiền.");
    } finally { setCreatingRound(false); }
  };

  const createAutoEscrowRound = async () => {
    if (creatingRound || isSigning) return;
    setTxError(""); setTxStatus("");
    if (!LUCKY_ENVELOPE_AUTO_ESCROW_READY || !LUCKY_ENVELOPE_ESCROW_ADDRESS) {
      setTxError(LUCKY_ENVELOPE_AUTO_ESCROW_LOCKED_MESSAGE);
      return;
    }
    if (scope === "Nhóm LoveHUB" && excludedLoveHubUsernames.length) {
      setTxError("Đợt LoveHUB có người bị loại riêng chỉ treo thủ công được lúc này, để người bị loại không mở được bao. Bé chọn Treo bao lì xì thủ công hoặc khôi phục người đã loại nhé. Chưa trừ tiền.");
      return;
    }
    const { data: { session } } = await supabase.auth.getSession();
    const senderId = session?.user.id || userId;
    if (!senderId) { setTxError("Bé đăng nhập FUN Profile trước giúp Muse nhé."); return; }
    if (isWrongAngelHuuKietAccount(senderId) || selectedPeople.some((person) => isWrongAngelHuuKietAccount(person.id)) || isWrongAngelHuuKietAccount(requestContext?.requesterId)) { setTxError("Tài khoản ví đuôi 089 đã bị chặn tặng/nhận Bao Lì Xì, không gửi vào đó nữa ạ."); return; }
    if (scope === "Chọn người nhận" && (!selectedPeople.length || selectedPeople.some((p) => !p.walletAddress))) {
      setTxError("Bé chọn người nhận có ví BSC hợp lệ trước giúp Muse nhé."); return;
    }
    const scopeKey = scope === "Nhóm LoveHUB" ? "lovehub" : scope === "Chọn người nhận" ? "preselected" : "homepage";
    const lucky = split === "Ngẫu nhiên may mắn";
    const seed = directSeed;
    const usdtAmounts = splitExact(totalUsdtRaw, recipientCount, lucky, seed);
    const camlyAmounts = splitExact(totalCamlyRaw, recipientCount, lucky, seed + 1);
    if (usdtAmounts.some((v, i) => v === 0n && camlyAmounts[i] === 0n)) {
      setTxError("Có bao sẽ trống vì tổng quá nhỏ. Bé tăng tổng tiền hoặc giảm số bao nhé, chưa trừ tiền."); return;
    }
    setCreatingRound(true); setIsSigning(true);
    try {
      if (!(window as unknown as { ethereum?: unknown }).ethereum) throw new Error("Chưa thấy MetaMask trên trình duyệt này. Bé mở fun.rich bằng trình duyệt có MetaMask rồi bấm lại nhé.");
      let wallet = address;
      if (!isConnected || !wallet) {
        setTxStatus("Đang mở MetaMask để kết nối ví…");
        const connected = await connectAsync({ connector: injected(), chainId: LUCKY_ENVELOPE_CHAIN_ID });
        wallet = connected.accounts[0];
      }
      if (!wallet) throw new Error("Chưa kết nối được ví MetaMask.");
      if (selectedPeople.some((p) => p.walletAddress?.toLowerCase() === wallet?.toLowerCase())) {
        throw new Error("Ví người tặng trùng ví người nhận, Muse dừng để tránh gửi nhầm.");
      }
      if (chainId !== LUCKY_ENVELOPE_CHAIN_ID) {
        setTxStatus("Đang chuyển MetaMask sang BSC thật…");
        await switchChainAsync({ chainId: LUCKY_ENVELOPE_CHAIN_ID });
      }
      const client = createPublicClient({ chain: bsc, transport: fallback([
        http("https://bsc-dataseed.binance.org"), http("https://bsc-dataseed1.defibit.io"),
        http("https://bsc-rpc.publicnode.com"), http(),
      ]) });
      const escrow = LUCKY_ENVELOPE_ESCROW_ADDRESS;
      const tokenJobs = [
        { symbol: "USDT", token: LUCKY_ENVELOPE_TOKENS.USDT.mainnet, total: totalUsdtRaw },
        { symbol: "CAMLY", token: LUCKY_ENVELOPE_TOKENS.CAMLY.mainnet, total: totalCamlyRaw },
      ].filter((j) => j.total > 0n);
      for (const job of tokenJobs) {
        const [balance, allowance] = await Promise.all([
          client.readContract({ address: job.token as `0x${string}`, abi: ERC20_READ_ABI, functionName: "balanceOf", args: [wallet] }),
          client.readContract({ address: job.token as `0x${string}`, abi: ERC20_READ_ABI, functionName: "allowance", args: [wallet, escrow] }),
        ]);
        if (balance < job.total) throw new Error(`Ví chưa đủ ${job.symbol} để nạp hộp giữ tiền, chưa trừ tiền.`);
        if (allowance < job.total) {
          setTxStatus(`Bé duyệt đúng số ${job.symbol} cho hộp giữ tiền trong MetaMask nhé…`);
          const approveHash = await writeContractAsync({
            address: job.token as `0x${string}`, abi: ERC20_APPROVE_ABI, functionName: "approve",
            args: [escrow, job.total], chainId: LUCKY_ENVELOPE_CHAIN_ID, account: wallet,
          });
          const approveReceipt = await client.waitForTransactionReceipt({ hash: approveHash });
          if (approveReceipt.status !== "success") throw new Error(`Duyệt ${job.symbol} chưa thành công, chưa nạp hộp.`);
        }
      }
      const expiresAt = BigInt(Math.floor(Date.now() / 1000) + LUCKY_ENVELOPE_EXPIRY_DAYS * 24 * 60 * 60);
      const metadataHash = luckyEnvelopeMetadataHash({
        scope: scopeKey, splitMode: lucky ? "lucky" : "equal",
        wish: wish.trim(), seed, senderId,
      });
      const args = [
        totalUsdtRaw, totalCamlyRaw, recipientCount, expiresAt,
        LUCKY_ENVELOPE_SCOPE[scopeKey], metadataHash,
        scopeKey === "preselected" ? selectedPeople.map((p) => p.walletAddress as `0x${string}`) : [],
        scopeKey === "preselected" ? usdtAmounts : [],
        scopeKey === "preselected" ? camlyAmounts : [],
      ] as const;
      setTxStatus("Đang kiểm tra giao dịch nạp hộp trước khi ký…");
      await client.simulateContract({
        address: escrow, abi: LUCKY_ENVELOPE_ESCROW_ABI, functionName: "createRound",
        args: args as never, account: wallet,
      });
      setTxStatus("Bé ký nạp hộp giữ tiền trong MetaMask nhé. Nạp xong người nhận mở bao là hộp tự trả, bé không duyệt từng người nữa.");
      const hash = await writeContractAsync({
        address: escrow, abi: LUCKY_ENVELOPE_ESCROW_ABI, functionName: "createRound",
        args: args as never, chainId: LUCKY_ENVELOPE_CHAIN_ID, account: wallet,
      });
      setTxResults([{ label: `Nạp hộp giữ tiền · ${totalText}`, hash, status: "Đã phát giao dịch · đang xác nhận trên BSC" }]);
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("Giao dịch nạp hộp chưa thành công.");
      let onchainRoundId = "";
      for (const log of receipt.logs) {
        try {
          const decoded = decodeEventLog({ abi: LUCKY_ENVELOPE_ESCROW_ABI, data: log.data, topics: log.topics });
          if (decoded.eventName === "RoundCreated") onchainRoundId = String((decoded.args as { roundId?: unknown }).roundId ?? "");
        } catch { /* log token khác */ }
      }
      setTxStatus("Tiền đã vào hộp giữ tiền. Muse đang đăng ký đợt để người nhận thấy bao…");
      const { data, error } = await supabase.functions.invoke("lucky-envelope-register-round", {
        body: {
          tx_hash: hash, scope: scopeKey, split_mode: lucky ? "lucky" : "equal",
          wish: wish.trim(), seed,
          recipient_ids: scopeKey === "preselected" ? selectedPeople.map((p) => p.id) : undefined,
        },
      });
      if (error || !data?.ok) {
        throw new Error(`Tiền đã vào hộp (đợt ${onchainRoundId || "đang kiểm tra"}) nhưng đăng ký hiển thị chưa xong. Bé không nạp lại; gửi Muse mã giao dịch để Muse đăng ký tiếp.`);
      }
      setTxResults([{ label: `Nạp hộp giữ tiền · ${totalText}`, hash, status: "Thành công · bao lì xì tự động đã treo" }]);
      setTxDone(true);
      setTxStatus(`Bao lì xì tự động đã treo ở ${scope} rồi bé ơi 🧧🎊 Người nhận bấm mở bao là hộp tự chuyển tiền, bé không cần duyệt thủ công nữa.`);
      if (soundOn) playCelebrationSound();
    } catch (error) {
      setTxError(error instanceof Error ? error.message : "Chưa nạp được hộp giữ tiền, bé kiểm tra MetaMask rồi thử lại nhé.");
    } finally { setCreatingRound(false); setIsSigning(false); }
  };

  const confirmRealGiftOnce = async () => {
    setTxError(""); setTxStatus(""); setTxDone(false); setDirectUncertain(null);
    const { data: { session: liveSession } } = await supabase.auth.getSession();
    const senderId = liveSession?.user.id || userId;
    if (!senderId) { setTxError("Bé đăng nhập FUN Profile trước giúp Muse nhé."); return; }
    if (isWrongAngelHuuKietAccount(senderId) || selectedPeople.some((person) => isWrongAngelHuuKietAccount(person.id)) || isWrongAngelHuuKietAccount(requestContext?.requesterId)) { setTxError("Tài khoản ví đuôi 089 đã bị chặn tặng/nhận Bao Lì Xì, không gửi vào đó nữa ạ."); return; }
    if (isSigning) return;
    if (!selectedPeople.length || selectedPeople.some((p) => !p.walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(p.walletAddress))) {
      setTxError("Có người nhận chưa có ví BSC hợp lệ, bé chọn người đã có ví giúp Muse nhé."); return;
    }
    if ((usdtTotal > 0 && totalUsdtRaw === 0n) || (camlyTotal > 0 && totalCamlyRaw === 0n)) { setTxError("Số tiền quá nhỏ hoặc chưa đúng, bé kiểm tra lại giúp Muse nhé."); return; }
    const lucky = split === "Ngẫu nhiên may mắn";
    const seed = directSeed;
    const peopleCount = selectedPeople.length;
    const usdtAmounts = splitExact(totalUsdtRaw, peopleCount, lucky, seed);
    const camlyAmounts = splitExact(totalCamlyRaw, peopleCount, lucky, seed + 1);
    if (usdtAmounts.some((v,i)=>v===0n && camlyAmounts[i]===0n)) { setTxError("Có người nhận sẽ nhận 0 vì tổng quá nhỏ. Bé tăng tổng tiền hoặc giảm số người nhé, chưa trừ tiền."); return; }
    type Job = { key:string; person:RealPerson; symbol:"USDT"|"CAMLY"; token:`0x${string}`; decimals:number; raw:bigint; label:string };
    const jobs: Job[] = [];
    selectedPeople.forEach((person,i)=>{
      if (usdtAmounts[i] > 0n) jobs.push({key:`${person.id}:USDT:${usdtAmounts[i]}`,person,symbol:"USDT",token:LUCKY_ENVELOPE_TOKENS.USDT.mainnet,decimals:18,raw:usdtAmounts[i],label:`${formatRawAmount(usdtAmounts[i],18)} USDT → ${personLabel(person)}`});
      if (camlyAmounts[i] > 0n) jobs.push({key:`${person.id}:CAMLY:${camlyAmounts[i]}`,person,symbol:"CAMLY",token:LUCKY_ENVELOPE_TOKENS.CAMLY.mainnet,decimals:3,raw:camlyAmounts[i],label:`${formatRawAmount(camlyAmounts[i],3)} CAMLY → ${personLabel(person)}`});
    });
    if (!jobs.length) { setTxError("Chưa có khoản tặng hợp lệ."); return; }
    const fingerprint = keccak256(stringToBytes(JSON.stringify({userId:senderId,scope,wish,split,requestRound:requestContext?.roundId,attempt:requestContext ? undefined : giftAttemptId,jobs:jobs.map(j=>[j.key,j.person.walletAddress])})));
    const roundMessage = requestContext ? `${LUCKY_REQUEST_PAYMENT_PREFIX}${requestContext.roundId}: ${wish}` : `🧧 Bao Lì Xì Yêu Thương · ${scope} · Đợt ${fingerprint.slice(2, 10)}: ${wish}`;
    if (requestContext) {
      const { data: paidRows } = await (supabase as any).from("donations")
        .select("id,amount,token_symbol,tx_hash,created_at").eq("sender_id", senderId).eq("recipient_id", requestContext.requesterId)
        .ilike("message", `${LUCKY_REQUEST_PAYMENT_PREFIX}${requestContext.roundId}:%`);
      if (paidRows?.length) {
        const recipient = selectedPeople.find((person) => person.id === requestContext.requesterId) || selectedPeople[0];
        setTxResults((paidRows as any[]).map((row) => ({
          label: `${Number(row.amount).toLocaleString("vi-VN", { maximumFractionDigits: row.token_symbol === "CAMLY" ? 3 : 6 })} ${row.token_symbol} → ${personLabel(recipient)}`,
          hash: row.tx_hash || undefined,
          status: "Thành công · đã ghi biên nhận",
          recipient,
          amountText: `${Number(row.amount).toLocaleString("vi-VN", { maximumFractionDigits: row.token_symbol === "CAMLY" ? 3 : 6 })} ${row.token_symbol}`,
          successful: true,
          recorded: true,
        })));
        setTxDone(true);
        setTxStatus("Yêu cầu mở bao này đã tặng thành công và ghi biên nhận rồi ạ 🧧 Muse không chuyển trùng.");
        return;
      }
    }
    const lockKey = `lucky-direct-${fingerprint}`;
    const hashKey = `${lockKey}-hashes`;
    const intentKey = `${lockKey}-intents`;
    const readRecord = <T,>(key:string, fallback:T):T => { try { return JSON.parse(window.localStorage.getItem(key) || "") as T; } catch { return fallback; } };
    const saveRecord = (key:string, value:unknown) => { try { window.localStorage.setItem(key, JSON.stringify(value)); } catch {} };
    let completed: Record<string,string> = readRecord(lockKey, {});
    let recordedHashes: Record<string,string> = readRecord(`${lockKey}-recorded`, {});
    let hashes: Record<string,string> = readRecord(hashKey, {});
    type Intent = { startBlock:string; at:number; wallet:string };
    let intents: Record<string,Intent> = readRecord(intentKey, {});
    const globalKey = (job:Job) => `lucky-direct-sent-${senderId}-${job.person.id}-${job.symbol}-${job.raw.toString()}`;
    // Không tái dùng khóa theo người nhận+số tiền của lượt trước: tặng lại
    // cùng người/cùng số tiền là lượt mới hợp lệ. Chống trùng nằm ở
    // fingerprint của đúng lượt (giftAttemptId) + intent/hash đã lưu.
    const updateJob = (job:Job, patch:{hash?:string;status:string;successful?:boolean;recorded?:boolean}) =>
      setTxResults(prev=>prev.map(r=>r.label===job.label?{...r,...patch,successful:patch.successful ?? r.successful ?? /Thành công|Tiền đã tới ví|Đã tìm thấy giao dịch thành công/.test(patch.status),recorded:patch.recorded ?? r.recorded ?? patch.status.includes("đã ghi biên nhận")}:r));
    setTxResults(jobs.map(j=>({label:j.label,hash:completed[j.key]||hashes[j.key],status:completed[j.key]?"Thành công · đã ghi biên nhận":hashes[j.key]?"Đã phát giao dịch · đang xác nhận trên BSC":intents[j.key]?"Đang kiểm tra giao dịch đã ký, không gửi lại":"Chờ ký",recipient:j.person,amountText:`${formatRawAmount(j.raw,j.decimals)} ${j.symbol}`,successful:Boolean(completed[j.key]),recorded:Boolean(completed[j.key])})));
    setIsSigning(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || session.user.id !== senderId) throw new Error("Phiên đăng nhập đã đổi, bé đăng nhập lại giúp Muse nhé.");
      if (!(window as unknown as { ethereum?: unknown }).ethereum) throw new Error("Chưa thấy MetaMask trên trình duyệt này. Bé mở fun.rich bằng trình duyệt có MetaMask rồi bấm lại nhé.");
      let wallet = address;
      if (!isConnected || !wallet) {
        setTxStatus("Đang mở MetaMask để kết nối ví…");
        const connected = await connectAsync({ connector: injected(), chainId: LUCKY_ENVELOPE_DIRECT_CHAIN_ID });
        wallet = connected.accounts[0];
      }
      if (!wallet) throw new Error("Chưa kết nối được ví MetaMask.");
      if (selectedPeople.some(p=>p.walletAddress?.toLowerCase()===wallet?.toLowerCase())) throw new Error("Ví người tặng trùng ví người nhận, Muse dừng để tránh gửi nhầm.");
      if (chainId !== LUCKY_ENVELOPE_DIRECT_CHAIN_ID) {
        setTxStatus("Đang chuyển MetaMask sang BSC thật…");
        await switchChainAsync({ chainId: LUCKY_ENVELOPE_DIRECT_CHAIN_ID });
      }
      const receiptClient = createPublicClient({ chain: bsc, transport: fallback([
        http("https://bsc-dataseed.binance.org"),
        http("https://bsc-dataseed1.defibit.io"),
        http("https://bsc-rpc.publicnode.com"),
        http(),
      ]) });
      const transferEvent = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
      const findTransfer = async (job:Job, fromBlock:bigint):Promise<string|undefined> => {
        const latest = await receiptClient.getBlockNumber();
        const used = new Set([...Object.values(completed), ...Object.values(hashes)].map(h=>h.toLowerCase()));
        for (let start = fromBlock; start <= latest; start += 2000n) {
          const end = start + 1999n > latest ? latest : start + 1999n;
          const logs = await receiptClient.getLogs({
            address: job.token, event: transferEvent,
            args: { from: wallet as `0x${string}`, to: job.person.walletAddress as `0x${string}` },
            fromBlock: start, toBlock: end,
          });
          const hit = logs.find(log=>log.args.value === job.raw && log.transactionHash && !used.has(log.transactionHash.toLowerCase()));
          if (hit?.transactionHash) return hit.transactionHash;
        }
        return undefined;
      };
      const rememberHash = (job:Job, hash:string) => {
        hashes = {...hashes, [job.key]:hash}; saveRecord(hashKey, hashes);
        saveRecord(globalKey(job), {hash, at:Date.now()});
        if (intents[job.key]) { const next={...intents}; delete next[job.key]; intents=next; saveRecord(intentKey,intents); }
        updateJob(job,{hash,status:"Đã phát giao dịch · đang xác nhận trên BSC"});
      };
      // Trước khi kiểm tra số dư/ký mới: tìm lại mọi giao dịch đã ký mà
      // MetaMask chưa trả mã về trang. Tìm thấy thì khóa chặt, không ký lại.
      for (const job of jobs) {
        if (completed[job.key] || hashes[job.key] || !intents[job.key]) continue;
        updateJob(job,{status:"Đang tìm giao dịch đã ký trên BSC, không gửi lại…"});
        const found = await findTransfer(job, (/^-?\d+$/.test(String(intents[job.key].startBlock || "")) ? BigInt(intents[job.key].startBlock) : 0n)).catch(()=>undefined);
        if (found) rememberHash(job, found);
      }
      // Cứu giao dịch đã thành công ở bản cũ trước khi trang lưu được mã:
      // quét Transfer gần đây từ ví người tặng, khớp đúng người nhận + số tiền
      // thì khóa khoản đó và chỉ tiếp tục phần còn lại.
      if (requestContext) {
        const unresolved = jobs.filter(j=>!completed[j.key] && !hashes[j.key]);
        if (unresolved.length) {
          setTxStatus("Muse đang kiểm tra BSC để nhận diện khoản đã gửi thành công, tránh gửi trùng…");
          const latest = await receiptClient.getBlockNumber().catch(()=>0n);
          const fromBlock = latest > 10000n ? latest - 10000n : 0n;
          for (const token of [...new Set(unresolved.map(j=>j.token))]) {
            const tokenJobs = unresolved.filter(j=>j.token===token);
            for (let start=fromBlock; start<=latest && tokenJobs.some(j=>!hashes[j.key]); start+=2000n) {
              const end = start+1999n>latest?latest:start+1999n;
              const logs = await receiptClient.getLogs({address:token,event:transferEvent,args:{from:wallet as `0x${string}`},fromBlock:start,toBlock:end}).catch(()=>[]);
              for (const job of tokenJobs) {
                if (hashes[job.key]) continue;
                const used=new Set([...Object.values(completed),...Object.values(hashes)].map(h=>h.toLowerCase()));
                const hit=logs.find(log=>log.transactionHash && !used.has(log.transactionHash.toLowerCase()) && log.args.to?.toLowerCase()===job.person.walletAddress?.toLowerCase() && log.args.value===job.raw);
                if (hit?.transactionHash) {
                  rememberHash(job,hit.transactionHash);
                  updateJob(job,{hash:hit.transactionHash,status:"Đã tìm thấy giao dịch thành công gần đây trên BSC · không gửi lại"});
                }
              }
            }
          }
        }
      }
      const bnbBalance = await receiptClient.getBalance({ address: wallet });
      if (bnbBalance === 0n) throw new Error("Ví MetaMask chưa có BNB để trả phí mạng BSC. Bé nạp một ít BNB rồi bấm lại nhé, chưa trừ CAMLY/USDT.");
      for (const symbol of ["USDT","CAMLY"] as const) {
        const tokenJobs = jobs.filter((j) => j.symbol === symbol && !completed[j.key] && !hashes[j.key] && !intents[j.key]);
        if (!tokenJobs.length) continue;
        const needed = tokenJobs.reduce((sum,j) => sum + j.raw, 0n);
        const balance = await receiptClient.readContract({ address: tokenJobs[0].token, abi: [{type:"function",name:"balanceOf",stateMutability:"view",inputs:[{name:"account",type:"address"}],outputs:[{name:"",type:"uint256"}]}], functionName: "balanceOf", args: [wallet] }) as bigint;
        if (balance < needed) throw new Error(`Ví MetaMask chưa đủ ${symbol} cho phần còn lại. Bé kiểm tra số dư ${symbol} rồi bấm lại nhé; khoản đã thành công không gửi lại.`);
      }
      const waitReceipt = async (job:Job, hash:string, index:number) => {
        const started = Date.now();
        while (Date.now() - started < 240_000) {
          const receipt = await receiptClient.getTransactionReceipt({hash:hash as `0x${string}`}).catch(()=>null);
          if (receipt) {
            if (receipt.status !== "success") throw new Error(`Giao dịch ${index+1}/${jobs.length} đã thất bại trên BSC. Muse không tự gửi lại khoản này.`);
            return receipt;
          }
          const seconds = Math.max(1, Math.round((Date.now()-started)/1000));
          updateJob(job,{hash,status:`Đang xác nhận trên BSC · đã chờ ${seconds} giây · không gửi lại`});
          setTxStatus(`Giao dịch ${index+1}/${jobs.length} đã phát rồi bé 🧧 Đang xác nhận trên BSC (${seconds} giây). Bé bấm “Xem giao dịch” ở khoản này để xem mã; Muse tự đi tiếp khi thành công.`);
          await new Promise(r=>setTimeout(r,5000));
        }
        throw new Error(`RECEIPT_TIMEOUT:${hash}:${index}`);
      };
      const recordReceipt = async (job:Job, hash:string) => {
        const amount = formatUnits(job.raw, job.decimals);
        try { window.localStorage.setItem(`pending_donation_${hash}`, JSON.stringify({txHash:hash,recipientId:job.person.id,senderId,amount,tokenSymbol:job.symbol,tokenAddress:job.token,chainId:56,message:roundMessage,timestamp:Date.now()})); } catch {}
        updateJob(job,{hash,status:"Thành công trên BSC · đang ghi biên nhận…"});
        for (let attempt=0; attempt<3; attempt++) {
          const invoke = supabase.functions.invoke("record-donation", { body: {
            sender_id:senderId, recipient_id:job.person.id, amount, token_symbol:job.symbol,
            token_address:job.token, chain_id:56, tx_hash:hash,
            message:roundMessage, card_theme:"celebration", card_sound:"rich-1",
          }});
          const result = await Promise.race([
            invoke,
            new Promise<null>(r=>setTimeout(()=>r(null),45_000)),
          ]);
          if (!result) {
            // Timeout không hủy request phía server. Không invoke trùng;
            // pending_donation sẽ được cơ chế khôi phục ghi lại an toàn.
            return false;
          }
          if (result) {
            const { data, error } = result;
            const status = (error as {context?:{status?:number}}|null)?.context?.status;
            if (status === 409 || data?.duplicate === true || (!error && !!data?.donation?.id)) {
              try { window.localStorage.removeItem(`pending_donation_${hash}`); } catch {}
              return true;
            }
          }
          if (attempt < 2) await new Promise(r=>setTimeout(r,3000*(attempt+1)));
        }
        return false;
      };
      const recordingJobs: Promise<boolean>[] = [];
      let recordingActive = 0;
      const recordingWaiters: Array<() => void> = [];
      const queueRecordReceipt = async (job:Job, hash:string) => {
        if (recordingActive >= 2) await new Promise<void>((resolve) => recordingWaiters.push(resolve));
        recordingActive += 1;
        try { return await recordReceipt(job, hash); }
        finally {
          recordingActive -= 1;
          recordingWaiters.shift()?.();
        }
      };
      for (let jobIndex = 0; jobIndex < jobs.length; jobIndex++) {
        const job = jobs[jobIndex];
        let hash = completed[job.key] || hashes[job.key];
        if (!hash) {
          if (intents[job.key]) {
            setDirectUncertain({lockKey,jobKey:job.key,label:job.label});
            updateJob(job,{status:"Chưa tìm thấy mã giao dịch đã ký · khóa gửi lại để tránh trùng"});
            throw new Error(`Muse chưa tìm thấy mã của giao dịch ${jobIndex+1}/${jobs.length} trên BSC nên khóa gửi lại để tránh trùng. Bé kiểm tra mục Hoạt động trong MetaMask giúp Muse nhé.`);
          }
          const startBlock = await receiptClient.getBlockNumber().catch(()=>0n);
          intents = {...intents,[job.key]:{startBlock:(startBlock>5n?startBlock-5n:0n).toString(),at:Date.now(),wallet}};
          saveRecord(intentKey,intents);
          setTxStatus(`Giao dịch ${jobIndex+1}/${jobs.length}: MetaMask đang mở cửa sổ ký ${job.label}. Nếu chưa thấy cửa sổ, bé bấm biểu tượng MetaMask 🦊 ở góc trên trình duyệt nhé.`);
          updateJob(job,{status:`Đang chờ bé ký giao dịch ${jobIndex+1}/${jobs.length} trong MetaMask`});
          let walletHash = "";
          let walletError: unknown = null;
          const signing = writeContractAsync({ address: job.token, abi: ERC20_TRANSFER_ABI, functionName: "transfer", args: [job.person.walletAddress as `0x${string}`, job.raw], chainId: LUCKY_ENVELOPE_DIRECT_CHAIN_ID, account: wallet })
            .then(h=>{walletHash=h;}).catch(e=>{walletError=e;});
          const started = Date.now();
          let errorAt = 0;
          while (!hash && Date.now()-started < 300_000) {
            if (walletHash) { hash = walletHash; break; }
            if (Date.now()-started > 10_000) {
              const found = await findTransfer(job, (/^-?\d+$/.test(String(intents[job.key].startBlock || "")) ? BigInt(intents[job.key].startBlock) : 0n)).catch(()=>undefined);
              if (found) { hash = found; break; }
            }
            if (walletError) {
              if (!errorAt) errorAt = Date.now();
              if (Date.now()-errorAt > 15_000) break;
            }
            const seconds = Math.max(1,Math.round((Date.now()-started)/1000));
            updateJob(job,{status:`Đang chờ MetaMask trả mã giao dịch ${jobIndex+1}/${jobs.length} · ${seconds} giây · Muse đang tự kiểm tra BSC`});
            await Promise.race([signing,new Promise(r=>setTimeout(r,5000))]);
          }
          if (!hash && walletHash) hash = walletHash;
          if (!hash) {
            if (walletError) {
              const next={...intents}; delete next[job.key]; intents=next; saveRecord(intentKey,intents);
              throw walletError;
            }
            setDirectUncertain({lockKey,jobKey:job.key,label:job.label});
            updateJob(job,{status:"MetaMask chưa trả mã · khóa gửi lại, Muse sẽ tìm trên BSC khi bé bấm tiếp tục"});
            throw new Error(`MetaMask chưa trả mã giao dịch ${jobIndex+1}/${jobs.length}. Muse khóa gửi lại để tránh trùng; bé kiểm tra Hoạt động trong MetaMask, rồi bấm “Tiếp tục / kiểm tra giao dịch” để Muse tìm trên BSC.`);
          }
          rememberHash(job,hash);
        } else {
          updateJob(job,{hash,status:completed[job.key]?"Thành công · đã ghi biên nhận":"Đã có mã giao dịch · đang xác nhận, không gửi lại"});
        }
        if (!completed[job.key]) {
          await waitReceipt(job,hash,jobIndex);
          completed = {...completed,[job.key]:hash}; saveRecord(lockKey,completed);
        }
        if (recordedHashes[job.key] === hash) {
          updateJob(job,{hash,status:"Thành công · đã ghi biên nhận"});
        } else {
          // Ghi biên nhận chạy nền để không chặn cửa sổ ký giao dịch sau;
          // cuối luồng vẫn chờ đủ biên nhận trước khi báo hoàn tất.
          updateJob(job,{hash,status:"Thành công trên BSC · đang ghi biên nhận, Muse đi tiếp giao dịch sau"});
          recordingJobs.push(queueRecordReceipt(job,hash).then((recorded)=>{
            if (recorded) { recordedHashes={...recordedHashes,[job.key]:hash}; saveRecord(`${lockKey}-recorded`,recordedHashes); }
            updateJob(job,{hash,status:recorded?"Thành công · đã ghi biên nhận":"Tiền đã tới ví · biên nhận đang chờ ghi lại, không gửi lại"});
            window.dispatchEvent(new Event("invalidate-donations"));
            return recorded;
          }).catch(()=>false));
        }
        if (jobIndex < jobs.length-1) setTxStatus(`Giao dịch ${jobIndex+1}/${jobs.length} thành công rồi bé 🧧 Muse tự tiếp tục giao dịch ${jobIndex+2}/${jobs.length}, không gửi lại khoản đã xong.`);
      }
      const allRecorded = (await Promise.all(recordingJobs)).every(Boolean);
      try { window.sessionStorage.setItem(HUNG_ENVELOPE_KEY, JSON.stringify({usdt:usdtTotal,camly:camlyTotal,recipients:peopleCount,remaining:0,split,scope,wish,selectedPeople:selectedPeople.map(p=>personLabel(p)),txHashes:Object.values(completed),createdAt:Date.now()})); } catch {}
      setTxStatus(allRecorded ? "Tặng thật thành công rồi bé ơi 🧧🎊 Tiền đã vào ví người nhận và biên nhận đã ghi." : "Tiền đã vào ví người nhận rồi bé ơi 🧧 Biên nhận đang chờ ghi lại, bé đừng gửi lại khoản này nhé.");
      try { window.localStorage.removeItem(directSelectionKey()); } catch {}
      window.dispatchEvent(new CustomEvent("fun-lucky-envelope:rounds-changed"));
      setTxDone(true); if (soundOn) playCelebrationSound();
    } catch (error) {
      const raw = error instanceof Error ? error.message : "";
      const doneCount = jobs.filter((j) => completed[j.key]).length;
      if (raw.startsWith("RECEIPT_TIMEOUT:")) {
        const [,hash,indexText] = raw.split(":");
        setTxError(`Giao dịch ${Number(indexText)+1}/${jobs.length} đã phát và đang chờ xác nhận lâu hơn bình thường. Muse khóa gửi lại khoản này. Bé bấm “Xem giao dịch” để xem mã ${hash.slice(0,10)}…${hash.slice(-6)}, rồi bấm “Tiếp tục / kiểm tra giao dịch” — Muse chỉ kiểm tra mã cũ và ký tiếp phần còn lại.`);
      } else {
        setTxError(/reject|denied|cancel/i.test(raw)
          ? doneCount ? `Bé vừa hủy ký trong MetaMask. ${doneCount}/${jobs.length} giao dịch đã thành công và không gửi lại; bé bấm Tiếp tục để ký phần còn lại nhé.` : "Bé vừa hủy ký trong MetaMask nên chưa trừ tiền. Muốn tặng thì bấm Mở MetaMask duyệt lại nhé."
          : /insufficient|exceeds balance/i.test(raw) ? "Ví chưa đủ tiền hoặc phí mạng BSC. Bé kiểm tra số dư rồi bấm lại nhé; khoản đã thành công không gửi lại."
          : raw || "MetaMask chưa hoàn tất. Khoản đã thành công sẽ không bị gửi lại.");
      }
    } finally { setIsSigning(false); }
  };

  const confirmRealGift = async () => {
    if (signingRef.current) return;
    signingRef.current = true;
    try {
      const locks = (navigator as Navigator & { locks?: { request: (name: string, callback: () => Promise<void>) => Promise<void> } }).locks;
      if (requestContext && locks) {
        await locks.request(
          `lucky-envelope-pay:${requestContext.roundId}:${requestContext.requesterId}`,
          confirmRealGiftOnce,
        );
      } else {
        await confirmRealGiftOnce();
      }
    } finally {
      signingRef.current = false;
    }
  };

  return (
    <main className={`le-page ${step === "give" ? "le-page-give" : ""}`} style={step === "give" ? ({ "--le-give-bg": `url(${luckyEnvelopeGiveBgImage})` } as CSSProperties) : undefined}>
      <style>{styles}</style>
      <div className={`le-shell ${step === "give" ? "le-shell-give" : ""}`}>
        <Link className="le-back" to="/">
          ← Về FUN Profile
        </Link>

        {step === "welcome" && (
          <section className="le-card le-card-welcome" aria-label="Bao Lì Xì Yêu Thương chào đón">
            <div className="le-art" onClick={openBao} role="button" aria-label="Bấm vào bao để mở">
              <img
                src={luckyEnvelopeWelcomeImage}
                alt="FUN Lucky Envelope – Bao Lì Xì Yêu Thương. Trao tặng bằng yêu thương, đón nhận bằng lòng biết ơn."
                width={1952}
                height={1088}
                draggable={false}
              />
              <CoinBurst burstKey={burstKey} />
              <button type="button" className="le-welcome-open" aria-label="Mở Bao Ngay!" onClick={(event) => { event.stopPropagation(); openBao(); }}>Mở Bao Ngay! 🧧<span className="le-tap-hand" aria-hidden="true">👆</span></button>
            </div>
                      </section>
        )}

        {step === "reveal" && (
          <section className="le-card" aria-label="Bao lì xì rực rỡ, bấm Phát lì xì để tặng quà">
            <div className="le-art-wrap" onClick={() => setBurstKey((value) => value + 1)}>
              <img
                src={luckyEnvelopeOpenImage}
                alt="Cha Vũ Trụ và bé Ly treo Bao Lì Xì Yêu Thương, đồng CAMLY FUN Money Bitcoin USDT"
                width={1672}
                height={941}
                draggable={false}
              />
              <CoinBurst burstKey={burstKey} />
              <button
                type="button"
                className="le-reveal-send"
                aria-label="Phát lì xì"
                onClick={(event) => { event.stopPropagation(); openGiveDefault(); }}
              >
                Phát lì xì 🧧
              <span className="le-tap-hand" aria-hidden="true">👆</span></button>
            </div>
            <button type="button" className="le-later" onClick={() => setSoundOn((v) => !v)}>
              {soundOn ? "🔊 Âm thanh: Bật" : "🔇 Âm thanh: Tắt"}
            </button>
          </section>
        )}

        {step === "give" && (
          <section className="le-give" aria-label="Phát bao lì xì yêu thương">
            <h1>Phát lì xì 🧧</h1>
            <div className="le-give-sub">{deliveryMode === "auto-escrow" ? "Tự động qua hộp giữ tiền · Người nhận mở bao là hộp tự trả" : scope === "Trang chủ" ? "Thủ công · Bao lì xì treo Trang chủ · Người nhận mở, bé xác nhận chuyển thẳng" : scope === "Nhóm LoveHUB" ? "Thủ công · Bao lì xì treo LoveHUB · Người nhận mở, bé xác nhận chuyển thẳng" : "Thủ công · Chọn người nhận mở bao, bé xác nhận MetaMask chuyển thẳng"}</div>

            <div className="le-three">
              <div className="le-field">
                <label htmlFor="le-total-usdt">Tổng USDT</label>
                <input id="le-total-usdt" className="le-input" inputMode="decimal" value={totalUsdt} onChange={(e) => setTotalUsdt(e.target.value)} />
              </div>
              <div className="le-field">
                <label htmlFor="le-total-camly">Tổng CAMLY</label>
                <input id="le-total-camly" className="le-input" inputMode="numeric" value={totalCamly} onChange={(e) => setTotalCamly(e.target.value)} />
              </div>
              <div className="le-field">
                <label htmlFor="le-recipients">{scope === "Chọn người nhận" ? "Số người nhận" : "Số bao lì xì"}</label>
                <input id="le-recipients" className="le-input" inputMode="numeric" pattern="[0-9]*" placeholder={scope === "Chọn người nhận" ? "Ví dụ 4" : "Số bao"} value={scope === "Chọn người nhận" ? desiredRecipients : recipients} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, "").slice(0, 3); if (scope === "Chọn người nhận") setDesiredRecipients(v); else setRecipients(v); }} style={{ minHeight: 48, fontSize: 16 }} />
              </div>
            </div>

            {scope === "Chọn người nhận" ? <div className="le-field" style={{ marginTop: 0 }}><div className="le-note" style={{ textAlign: "left", marginTop: 3 }}>Bé nhập số người rồi bấm chọn ngẫu nhiên, hoặc tick chọn tay ở dưới. Đã chọn <b>{selectedPeople.length}/{desiredCount || 0} người</b>.</div><button type="button" className="le-pill" disabled={randomPicking || desiredCount < 1} onClick={pickRandomRecipients} style={{ width: "100%", minHeight: 48, marginTop: 6, fontSize: 15, opacity: randomPicking || desiredCount < 1 ? .55 : 1 }}>{randomPicking ? "Đang chọn ngẫu nhiên…" : `🎲 Chọn ngẫu nhiên đủ ${desiredCount || ""} người có ví`}</button>{peopleError && <div className="le-error" style={{ textAlign: "left" }}>{peopleError}</div>}</div> : <div className="le-note" style={{ textAlign: "left", marginTop: 3 }}>{recipientCount} bao đang chờ người nhận bấm mở, mỗi người 1 bao.</div>}

            <div className="le-field">
              <label>Mỗi người nhận như nhau hay ngẫu nhiên?</label>
              <div className="le-pills">
                {(["Chia đều", "Ngẫu nhiên may mắn"] as Split[]).map((item) => (
                  <button key={item} type="button" className={`le-pill ${split === item ? "le-pill-on" : ""}`} onClick={() => setSplit(item)}>{item}</button>
                ))}
              </div>
              {sendValid && (
                <div className="le-per">
                  {split === "Chia đều"
                    ? <>Mỗi người nhận: <b>{perText}</b></>
                    : <>Mỗi người dự kiến khoảng <b>{[perUsdt > 0 ? `${fmt(perUsdt * 0.5)}–${fmt(perUsdt * 1.5)} USDT` : "", perCamly > 0 ? `${fmt(perCamly * 0.5, 0)}–${fmt(perCamly * 1.5, 0)} CAMLY` : ""].filter(Boolean).join(" + ")}</b> · Tổng vẫn khớp {totalText}</>}
                </div>
              )}
            </div>

            <div className="le-field">
              <label>Cách tặng — 2 lựa chọn</label>
              <div className="le-scope-note" style={{marginBottom:8}}>
                {senderWalletLoading ? "🦊 Đang kiểm tra ví của bé…"
                  : autoWalletReady ? <>✅ <b>Ví đã sẵn sàng:</b> hồ sơ {shortWallet(senderProfileWallet)} · MetaMask đã kết nối đúng ví. Bé chọn được <b>Tặng tự động qua hộp</b>.</>
                  : !hasProfileWallet ? <>⚠️ <b>Chưa cập nhật ví trên hồ sơ.</b> Bé cập nhật ví rồi kết nối MetaMask để tặng tự động; chưa kết nối thì <b>Treo bao lì xì thủ công</b> nhé.</>
                  : !isConnected || !address ? <>🦊 <b>Đã có ví hồ sơ {shortWallet(senderProfileWallet)}, chưa kết nối MetaMask.</b> Kết nối đúng ví này để tặng tự động, hoặc treo bao lì xì thủ công.</>
                  : <>⚠️ <b>Ví MetaMask {shortWallet(address)} khác ví hồ sơ {shortWallet(senderProfileWallet)}.</b> Kết nối đúng ví hồ sơ để tặng tự động, hoặc treo bao lì xì thủ công.</>}
                {!senderWalletLoading && !autoWalletReady && hasProfileWallet && <><br /><button type="button" className="le-pill" style={{marginTop:6}} disabled={connectingWallet} onClick={connectSenderWallet}>{connectingWallet ? "Đang kết nối MetaMask…" : "🦊 Kết nối MetaMask"}</button></>}
              </div>
              <div className="le-pills">
                <button type="button" className={`le-pill ${deliveryMode === "manual" ? "le-pill-on" : ""}`} onClick={() => { setDeliveryMode("manual"); setTxError(""); }}>🧧 Treo bao lì xì thủ công</button>
                <button type="button" disabled={!autoWalletReady} title={autoWalletReady ? "Tặng tự động qua hộp" : "Cập nhật ví hồ sơ và kết nối đúng MetaMask trước nhé"} style={{opacity:autoWalletReady?1:.55}} className={`le-pill ${deliveryMode === "auto-escrow" ? "le-pill-on" : ""}`} onClick={() => { if (autoWalletReady) { setDeliveryMode("auto-escrow"); setTxError(""); } }}>⚡ Tặng tự động qua hộp</button>
              </div>
              <div className="le-scope-note">{deliveryMode === "manual"
                ? "Treo bao lì xì thủ công: treo bao lì xì chưa trừ tiền. Người nhận bấm nhận quà/mở bao, bên tặng nhận thông báo rồi bấm duyệt xác nhận MetaMask chuyển thẳng từng người."
                : LUCKY_ENVELOPE_AUTO_ESCROW_READY
                  ? "Tặng tự động qua hộp: bé nạp tiền vào hộp giữ tiền một lần. Người nhận bấm mở bao là hộp tự chuyển tiền, bé không duyệt từng người nữa. Bao hết hạn chưa nhận thì bé rút phần còn lại về ví."
                  : "Tặng tự động qua hộp: ví của bé đã sẵn sàng. Bé nạp tiền vào hộp một lần, người nhận mở bao là hộp tự trả, không duyệt thủ công. Hộp đang chờ ví đội deploy và test khoản nhỏ nên chưa mở tiền thật, chưa ký, chưa trừ tiền."}</div>
            </div>

            <div className="le-field">
              <label>Phát ở đâu?</label>
              <div className="le-pills">
                {(["Trang chủ", "Nhóm LoveHUB", "Chọn người nhận"] as Scope[]).map((item) => (
                  <button key={item} type="button" className={`le-pill ${scope === item ? "le-pill-on" : ""}`} onClick={() => { setScope(item); setPeopleOpen(item === "Chọn người nhận"); if (item !== "Chọn người nhận") { setSelectedPeople([]); setDesiredRecipients(""); setPeopleSearch(""); } setTxError(""); }}>{item}</button>
                ))}
              </div>
              {scope === "Trang chủ" && <div className="le-scope-note">🧧 Phát trên Trang chủ: bao lì xì treo cho mọi người thấy, <b>{recipientCount} người bấm mở trước</b> sẽ nhận bao. {deliveryMode === "auto-escrow" ? "Người mở trước nhận tự động từ hộp giữ tiền." : "Bé nhận thông báo, vào bấm xác nhận rồi ký MetaMask chuyển thẳng từng người. Chưa trừ tiền lúc treo bao lì xì."}</div>}
              {scope === "Nhóm LoveHUB" && <div className="le-scope-note">💚 Bao lì xì treo riêng cho <b>{loveHubEligibleCount}/{LOVEHUB_MEMBER_USERNAMES.length} thành viên LoveHUB còn được nhận trong đợt này</b>{excludedLoveHubUsernames.length ? <> · đã loại <b>{excludedLoveHubUsernames.length} người</b> chỉ khỏi đợt này</> : null}; {recipientCount} thành viên bấm mở trước sẽ nhận bao. {deliveryMode === "auto-escrow" ? "Người mở trước nhận tự động từ hộp giữ tiền." : "Bé nhận thông báo, vào bấm xác nhận rồi ký MetaMask chuyển thẳng từng người. Chưa trừ tiền lúc treo bao lì xì."}<br /><button type="button" className="le-pill" style={{marginTop:6}} onClick={() => setLoveHubOpen((v) => !v)}>{loveHubOpen ? "Ẩn danh sách" : `Xem danh sách ${LOVEHUB_MEMBER_USERNAMES.length} thành viên`}</button>{loveHubOpen && <div style={{marginTop:8,maxHeight:340,overflowY:"auto",overflowX:"hidden",background:"#fffdf5",border:"1px solid #d9b45b",borderRadius:12,padding:"8px 10px",textAlign:"left",boxSizing:"border-box"}}><div style={{fontSize:12.5,lineHeight:1.45,color:"#52665a",padding:"2px 0 8px"}}>Danh sách đối chiếu đủ {LOVEHUB_MEMBER_USERNAMES.length} người; còn <b>{loveHubEligibleCount} người</b> được nhận đợt này. Bấm hình, tên hoặc @username để xem trang cá nhân. <b>Sao chép</b> chỉ lấy mã ví đầy đủ. <b>Xoá</b> chỉ loại người đó khỏi đợt bao này, không xoá tài khoản/LoveHUB; bấm <b>Khôi phục</b> nếu bấm nhầm.</div>{LOVEHUB_MEMBER_USERNAMES.map((username, i) => { const wallet = loveHubWallets[username] || ""; const walletText = wallet ? `${wallet.slice(0, 10)}…${wallet.slice(-6)}` : "Chưa cập nhật mã ví trên hồ sơ"; const displayName = loveHubNames[username] || ""; const personDisplayLabel = displayName ? `${displayName} @${username}` : `@${username}`; const avatarUrl = loveHubAvatars[username] || ""; const excluded = excludedLoveHubUsernames.includes(username); const actionStyle: CSSProperties = {flex:"0 0 auto",height:30,minHeight:30,borderRadius:999,padding:"0 7px",fontSize:11.5,lineHeight:1,fontWeight:900,cursor:"pointer",whiteSpace:"nowrap",display:"inline-flex",alignItems:"center",justifyContent:"center"}; const avatarInitials = (displayName || username).trim().split(/\s+/).filter(Boolean).slice(-2).map((part) => part.charAt(0).toUpperCase()).join("") || "♡"; return <div key={username} style={{display:"flex",alignItems:"center",gap:6,padding:"6px 0",borderTop:i ? "1px solid #ecfdf5" : "none",minWidth:0,opacity:excluded ? .62 : 1,background:excluded ? "#fff1f2" : "transparent",borderRadius:10}}><span style={{flex:"0 0 24px",fontWeight:900,color:"#047857"}}>{i + 1}.</span><Link to={`/${username}`} aria-label={`Xem trang cá nhân của ${personDisplayLabel}`} style={{display:"flex",alignItems:"center",gap:8,flex:"1 1 auto",minWidth:0,minHeight:40,color:"inherit",textDecoration:"none",borderRadius:10,padding:"2px 0"}}><Avatar aria-hidden="true" style={{flex:"0 0 34px",width:34,height:34,border:"1px solid #bbf7d0",background:"#ecfdf5"}}><AvatarImage src={avatarUrl || undefined} alt="" sizeHint="sm" loading="lazy" decoding="async" referrerPolicy="no-referrer" /><AvatarFallback delayMs={0} style={{background:"linear-gradient(145deg,#d1fae5,#fef3c7)",color:"#047857",fontSize:12,fontWeight:1000}}>{avatarInitials}</AvatarFallback></Avatar><span style={{flex:"1 1 auto",minWidth:0,lineHeight:1.3}}>{displayName ? <><b style={{overflowWrap:"anywhere",textDecoration:excluded ? "line-through" : "none"}}>{displayName}</b> <span style={{color:"#047857",fontWeight:800,overflowWrap:"anywhere"}}>@{username}</span></> : <b style={{overflowWrap:"anywhere",textDecoration:excluded ? "line-through" : "none"}}>@{username}</b>}{excluded && <span style={{display:"inline-block",marginLeft:6,borderRadius:999,background:"#ffe4e6",color:"#9f1239",padding:"1px 6px",fontSize:11,fontWeight:900}}>Đã loại khỏi đợt này</span>}<span style={{display:"block",fontFamily:"ui-monospace, SFMono-Regular, Menlo, monospace",fontSize:12,color:"#334155",overflowWrap:"anywhere"}}>Ví: {walletText}</span></span></Link><span style={{display:"flex",flex:"0 0 auto",flexWrap:"wrap",justifyContent:"flex-end",gap:3,maxWidth:138}}>{wallet ? <button type="button" onClick={(event) => { event.preventDefault(); event.stopPropagation(); void copyLoveHubWallet(username, wallet); }} aria-label={`Sao chép mã ví của ${personDisplayLabel}`} style={{...actionStyle,border:"1px solid #a7f3d0",background:copiedLoveHubWallet === username ? "#047857" : "#ecfdf5",color:copiedLoveHubWallet === username ? "#fff" : "#065f46"}}>{copiedLoveHubWallet === username ? "Đã chép ✓" : "Sao chép"}</button> : null}<button type="button" onClick={(event) => { event.preventDefault(); event.stopPropagation(); toggleLoveHubExcluded(username); }} aria-label={excluded ? `Khôi phục ${personDisplayLabel} vào đợt Bao Lì Xì này` : `Xoá ${personDisplayLabel} khỏi đợt Bao Lì Xì này`} style={{...actionStyle,border:excluded ? "1px solid #6ee7b7" : "1px solid #fda4af",background:excluded ? "#d1fae5" : "#fff1f2",color:excluded ? "#065f46" : "#9f1239"}}>{excluded ? "Khôi phục" : "Xoá"}</button></span></div>; })}</div>}</div>}
              {scope === "Chọn người nhận" && (
                <div className="le-people" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setPeopleOpen(false); }}>
                  <input className="le-input" placeholder="Nhấp để chọn, hoặc gõ tên / username thật…" value={peopleSearch}
                    onFocus={() => setPeopleOpen(true)} onClick={() => setPeopleOpen(true)}
                    onChange={(e) => { setPeopleSearch(e.target.value); setPeopleOpen(true); }}
                    onKeyDown={(e) => { if (e.key === "Escape") setPeopleOpen(false); }}
                    aria-label="Tìm người nhận" aria-expanded={peopleOpen} />
                  {peopleOpen && (
                    <div className="le-people-dropdown" role="listbox" aria-label="Danh sách user thật" onMouseDown={(e) => e.preventDefault()}>
                      {peopleLoading && <div className="le-note" style={{ textAlign: "left", margin: 6 }}>Đang tìm user thật…</div>}
                      {peopleError && <div className="le-error" style={{ textAlign: "left", margin: 6 }}>{peopleError}</div>}
                      {!peopleLoading && !peopleError && peopleResults.length === 0 && <div className="le-note" style={{ textAlign: "left", margin: 6 }}>Không thấy user có ví này, bé thử gõ tên hoặc username khác nhé.</div>}
                      {peopleResults.map((person) => {
                        const on = selectedPeople.some((p) => p.id === person.id);
                        return (
                          <button type="button" key={person.id} className={`le-person ${on ? "le-person-on" : ""}`} title={personLabel(person)} onClick={() => syncSelectedPeople(on ? selectedPeople.filter((p) => p.id !== person.id) : [...selectedPeople, person])}>
                            <input type="checkbox" checked={on} readOnly tabIndex={-1} style={{pointerEvents:"none"}} />
                            {person.avatarUrl && !brokenAvatarIds.has(person.id) ? <img className="le-person-avatar" src={person.avatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setBrokenAvatarIds((prev) => new Set(prev).add(person.id))} /> : <span className="le-person-avatar">{personInitial(person)}</span>}
                            <span className="le-person-name">{person.name ? <>{person.name}<br /><small>@{person.username} · có ví</small></> : <span className="le-person-username-main">@{person.username} <small>· có ví</small></span>}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {selectedPeople.length > 0 && (
                    <div className="le-selected" aria-label="Người đã chọn">
                      {selectedPeople.map((person) => (
                        <span key={person.id} className="le-selected-chip">{personLabel(person)}
                          <button type="button" aria-label={`Bỏ chọn ${personLabel(person)}`} onClick={() => syncSelectedPeople(selectedPeople.filter((p) => p.id !== person.id))}>×</button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="le-note" style={{ textAlign: "left" }}>Đã chọn <b>{selectedPeople.length} người</b>{selectedPeople.length ? " — số người nhận tự khớp ở trên." : " — bé nhấp ô tìm để chọn người nhận nhé."}</div>
                </div>
              )}
            </div>

            <div className="le-field">
              <label htmlFor="le-wish">Lời chúc yêu thương</label>
              <textarea id="le-wish" className="le-input" maxLength={500} value={wish} onChange={(e) => setWish(e.target.value.slice(0, 500))} />
            </div>

            {formError && <div className="le-error">{formError}</div>}
            {!sendValid && <div className="le-error">{scope === "Chọn người nhận" && selectedPeople.length === 0 ? "Bé nhập số người rồi bấm chọn ngẫu nhiên, hoặc tick chọn tay giúp Muse nhé." : scope === "Chọn người nhận" && desiredCount !== selectedPeople.length ? `Bé đã nhập ${desiredCount} người nhưng mới chọn ${selectedPeople.length}. Bé bấm chọn ngẫu nhiên đủ ${desiredCount} người nhé.` : tokenInputInvalid ? "Có ô tiền nhập chưa đúng, bé kiểm tra lại giúp Muse nhé." : scope === "Chọn người nhận" ? "Bé nhập tổng tiền lớn hơn 0 và số người nhận lớn hơn 0 giúp Muse nhé." : scope === "Nhóm LoveHUB" && deliveryMode === "auto-escrow" && excludedLoveHubUsernames.length ? "Đợt LoveHUB có người bị loại riêng chỉ treo thủ công được lúc này. Bé chọn Treo bao lì xì thủ công hoặc khôi phục người đã loại nhé." : scope === "Nhóm LoveHUB" && recipientCount > loveHubEligibleCount ? `Đợt này còn ${loveHubEligibleCount}/${LOVEHUB_MEMBER_USERNAMES.length} thành viên được nhận nên bé phát tối đa ${loveHubEligibleCount} bao nhé.` : "Bé nhập tổng tiền lớn hơn 0 và số bao từ 1 tới 999 giúp Muse nhé."}</div>}
            <button
              type="button"
              className="le-confirm"
              style={{ opacity: 1, minHeight: 52 }}
              disabled={randomPicking}
              onClick={() => {
                if (!sendValid) {
                  setFormError(scope === "Chọn người nhận" && desiredCount !== selectedPeople.length
                    ? `Bé đã nhập ${desiredCount || 0} người nhưng mới chọn ${selectedPeople.length}. Bé bấm chọn ngẫu nhiên đủ số người nhé.`
                    : tokenInputInvalid ? "Có ô tiền nhập chưa đúng, bé kiểm tra lại giúp Muse nhé."
                    : "Bé nhập tổng tiền lớn hơn 0 và chọn đủ người nhận giúp Muse nhé.");
                  return;
                }
                void prepareApprove();
              }}
            >
              {randomPicking ? "Đang chọn người nhận thật…" : "Xác nhận"}
            </button>
            <div className="le-note">{scope} · Tổng {totalText || "0"} · {recipientCount} người nhận · {split} · {deliveryMode === "auto-escrow" ? "Nạp hộp một lần → người nhận mở là tự trả" : "Người nhận mở bao → bé xác nhận MetaMask"}</div>

            {showApprove && (
              <div className="le-approve" role="dialog" aria-modal="true" aria-label="Mở MetaMask duyệt Bao Lì Xì" onClick={() => { if (!isSigning) setShowApprove(false); }}>
                <div className="le-approve-card" onClick={(e) => e.stopPropagation()}>
                  <div style={{ position: "sticky", top: -18, zIndex: 2, display: "flex", justifyContent: "flex-start", margin: "-18px -18px 4px", padding: "12px 18px 8px", background: "rgba(255,255,255,.96)", borderBottom: "1px solid #fde68a" }}>
                    <button type="button" disabled={isSigning} aria-label="Quay trở về form Phát lì xì trước đó" title="Quay trở về" style={{ width: 40, height: 40, display: "grid", placeItems: "center", border: "2px solid #059669", borderRadius: 999, background: "#ecfdf5", color: "#065f46", padding: 0, fontSize: 22, lineHeight: 1, fontWeight: 900, cursor: isSigning ? "not-allowed" : "pointer", opacity: isSigning ? .55 : 1 }} onClick={() => setShowApprove(false)}>←</button>
                  </div>
                  <div style={{ fontSize: 44 }} aria-hidden="true">🦊</div>
                  <h2 style={{ margin: "8px 0" }}>{requestContext ? "Xác nhận yêu cầu mở bao" : deliveryMode === "auto-escrow" ? "Tự động qua hộp giữ tiền" : "Treo Bao Lì Xì"}</h2>
                  <p style={{ lineHeight: 1.6 }}>
                    Tóm tắt: <b>{totalText}</b> · <b>{recipientCount} bao</b> cho <b>{recipientCount} người</b>, mỗi người 1 bao, {split.toLowerCase()}, phát ở <b>{requestContext?.scopeLabel || scope}</b>.{selectedPeople.length > 0 && <><br />Người nhận: {selectedPeople.map((p) => personLabel(p)).join(", ")}.</>}
                    {split === "Chia đều" && <><br />Mỗi bao: {perText}.</>}
                  </p>
                  {txResults.length > 0 && (
                    <div aria-label="Thẻ quà Bao Lì Xì" style={{ marginTop: 14, display: 'grid', gap: 10 }}>
                      {txResults.map((result, index) => (
                        <div key={`${result.label}-${index}`} style={{ border: '2px solid #f6d365', borderRadius: 20, padding: 14, background: 'linear-gradient(165deg,#ecfdf5,#fff7cc)', textAlign: 'center' }}>
                          <div style={{ fontSize: 28 }} aria-hidden="true">🧧🎁</div>
                          <b style={{ color: '#065f46' }}>{senderIdentity ? personLabel(senderIdentity) : 'Người tặng'} → {result.recipient ? personLabel(result.recipient) : 'Người nhận'}</b>
                          {result.recipient?.avatarUrl && <img src={result.recipient.avatarUrl} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" style={{ width: 54, height: 54, borderRadius: '50%', objectFit: 'cover', display: 'block', margin: '8px auto', border: '3px solid #f6d365' }} />}
                          <div style={{ color: '#991b1b', fontSize: 20, fontWeight: 1000 }}>{result.amountText || result.label}</div>
                          <div style={{ color: '#065f46', fontWeight: 800 }}>{result.status}</div>
                          <div style={{ color: '#374151', marginTop: 4 }}>“{wish}”</div>
                          {result.hash && <a href={`https://bscscan.com/tx/${result.hash}`} target="_blank" rel="noreferrer" style={{ color: '#047857', fontWeight: 900 }}>Xem giao dịch</a>}
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="le-approve-sample">{requestContext ? "Bé bấm xác nhận, kết nối MetaMask và ký từng giao dịch. Tiền chuyển thẳng tới ví người vừa mở bao. Chỉ báo thành công sau khi giao dịch thành công và biên nhận đã ghi." : deliveryMode === "auto-escrow" ? (LUCKY_ENVELOPE_AUTO_ESCROW_READY ? "Bé duyệt đúng số tiền rồi ký nạp hộp một lần. Sau đó người nhận bấm mở bao là hộp tự chuyển tiền, bé không duyệt thủ công từng người nữa." : LUCKY_ENVELOPE_AUTO_ESCROW_LOCKED_MESSAGE) : "Bé bấm treo bao lì xì trước, chưa trừ tiền. Người nhận bấm mở bao thì bé nhận thông báo/yêu cầu chờ xác nhận; bé vào bấm xác nhận rồi ký MetaMask chuyển thẳng từng khoản."}</p>{requestContext && txResults.length === 0 && directPreview.length > 0 && <div style={{textAlign:"left",margin:"10px 0",display:"grid",gap:6}}>{directPreview.map((r,i)=><div key={r.person.id} style={{background:"#fffbeb",border:"1px solid #fcd34d",borderRadius:10,padding:"7px 9px",fontSize:13}}><b>{i+1}. {r.label}</b> → <Link to={`/${r.person.username}`} style={{color:"#065f46",fontWeight:800}}>{personLabel(r.person)}</Link></div>)}<div className="le-note" style={{textAlign:"left"}}>Cộng lại đúng tổng <b>{totalText}</b> · {directPreview.length} giao dịch, bé ký lần lượt từng giao dịch trong MetaMask.</div></div>}{txResults.some((r) => r.successful && r.recipient) && <div aria-label="Thẻ quà và biên nhận Bao Lì Xì" style={{textAlign:"left",margin:"12px 0",display:"grid",gap:10}}>{Array.from(new Map(txResults.filter((r) => r.successful && r.recipient).map((r) => [r.recipient!.id, r.recipient!])).values()).map((recipient) => { const rows = txResults.filter((r) => r.successful && r.recipient?.id === recipient.id); return <section key={recipient.id} style={{border:"3px solid #f6d365",borderRadius:22,padding:16,color:"#fff",background:"radial-gradient(circle at 50% -10%,rgba(253,230,138,.55),transparent 55%),linear-gradient(165deg,#047857,#065f46 55%,#064e3b)",boxShadow:"0 16px 36px rgba(6,78,59,.35)"}}><div style={{textAlign:"center",fontWeight:1000,color:"#ffe45c",fontSize:20}}>🧧 THẺ QUÀ · BIÊN NHẬN BAO LÌ XÌ 🧧</div><div style={{display:"flex",alignItems:"center",gap:12,marginTop:14}}>{senderIdentity?.avatarUrl && senderIdentity.username ? <Link to={`/${senderIdentity.username}`} aria-label={`Xem trang cá nhân của ${personLabel(senderIdentity)}`}><img src={senderIdentity.avatarUrl} alt="" referrerPolicy="no-referrer" style={{width:52,height:52,borderRadius:"50%",objectFit:"cover",border:"3px solid #f6d365"}} /></Link> : <span style={{width:52,height:52,borderRadius:"50%",display:"grid",placeItems:"center",background:"#fff7cc",fontSize:28}}>🧧</span>}<div style={{flex:1,minWidth:0}}><b>{senderIdentity?.username ? <Link to={`/${senderIdentity.username}`} style={{color:"#fff",textDecoration:"underline",textUnderlineOffset:2}}>{personLabel(senderIdentity)}</Link> : "Người tặng"}</b><div style={{color:"#fef3c7",fontWeight:900}}>tặng Bao Lì Xì Yêu Thương →</div></div>{recipient.avatarUrl ? <Link to={`/${recipient.username}`} aria-label={`Xem trang cá nhân của ${personLabel(recipient)}`}><img src={recipient.avatarUrl} alt="" referrerPolicy="no-referrer" style={{width:52,height:52,borderRadius:"50%",objectFit:"cover",border:"3px solid #f6d365"}} /></Link> : <span style={{width:52,height:52,borderRadius:"50%",display:"grid",placeItems:"center",background:"#fff7cc",fontSize:28}}>🧧</span>}</div><div style={{textAlign:"center",marginTop:12}}><b style={{fontSize:18}}><Link to={`/${recipient.username}`} style={{color:"#fff",textDecoration:"underline",textUnderlineOffset:2}}>{personLabel(recipient)}</Link></b><div style={{fontSize:28,fontWeight:1000,color:"#ffe45c",lineHeight:1.2}}>{rows.map((r) => r.amountText).filter(Boolean).join(" + ")}</div><div style={{lineHeight:1.5}}>“{wish}”</div><div style={{fontWeight:900,color:"#d1fae5"}}>{rows.every((r) => r.recorded) ? "✅ Giao dịch thành công · biên nhận đã ghi" : "✅ Giao dịch thành công · biên nhận đang ghi, không gửi lại"}</div>{rows.map((r,i) => r.hash ? <div key={i}><a href={`https://bscscan.com/tx/${r.hash}`} target="_blank" rel="noreferrer" style={{color:"#fef3c7",fontWeight:900}}>Xem giao dịch {r.amountText} trên BscScan</a></div> : null)}</div></section>; })}</div>}{txResults.length > 0 && <div style={{textAlign:"left",margin:"10px 0",display:"grid",gap:6}}>{txResults.map((r,i)=><div key={i} style={{background:"#ecfdf5",border:"1px solid #6ee7b7",borderRadius:10,padding:"7px 9px",fontSize:13}}><b>{r.label}</b><br/>{r.status}{r.hash && <><br/><a href={`https://bscscan.com/tx/${r.hash}`} target="_blank" rel="noreferrer">Xem giao dịch</a></>}</div>)}</div>}{isSigning && <p className="le-note">🦊 Cửa sổ ký nằm trong MetaMask. Chưa thấy thì bé bấm biểu tượng MetaMask ở góc trên trình duyệt; ký xong giao dịch này, MetaMask sẽ mở tiếp giao dịch sau.</p>}{txStatus && <p className="le-note">{txStatus}</p>}{txError && <p className="le-error">{txError}</p>}
                  <button type="button" className="le-confirm" disabled={isSigning || creatingRound} onClick={txDone ? () => { openGiveDefault(); navigate("/lucky-envelope?tab=send", { replace: true }); } : requestContext ? confirmRealGift : deliveryMode === "auto-escrow" ? createAutoEscrowRound : createOpenRequestRound}>
                    {txDone ? "Phát lì xì tiếp 🧧" : creatingRound ? (deliveryMode === "auto-escrow" ? "Đang nạp hộp…" : "Đang treo bao lì xì…") : isSigning ? "Đang kiểm tra giao dịch 🦊" : txResults.length ? "Tiếp tục / kiểm tra giao dịch" : requestContext ? "Xác nhận · Kết nối MetaMask và ký tặng" : deliveryMode === "auto-escrow" ? (LUCKY_ENVELOPE_AUTO_ESCROW_READY ? "Kết nối MetaMask · Nạp hộp tự động 🧧" : "Hộp tự động chưa mở tiền thật") : "Treo bao lì xì 🧧"}
                  </button>
                  {txDone && <button type="button" className="le-later" onClick={() => { setShowApprove(false); navigate("/"); }}>Hoàn tất, về Trang chủ</button>}
                  {directUncertain && !isSigning && <button type="button" className="le-later" style={{ color: "#92400e", borderColor: "#f59e0b" }} onClick={() => {
                    try {
                      const key = `${directUncertain.lockKey}-intents`;
                      const intents = JSON.parse(window.localStorage.getItem(key) || "{}");
                      delete intents[directUncertain.jobKey];
                      window.localStorage.setItem(key, JSON.stringify(intents));
                    } catch {}
                    setDirectUncertain(null);
                    setTxError("Bé đã xác nhận không thấy giao dịch này trong MetaMask. Bé bấm “Tiếp tục / kiểm tra giao dịch” để ký lại khoản chưa phát; khoản đã thành công vẫn không gửi lại.");
                  }}>Bé đã kiểm tra MetaMask: không có giao dịch này</button>}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
