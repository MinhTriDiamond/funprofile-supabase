import { useEffect, useMemo, useState } from "react";
import { useAccount, useConnect, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { injected } from "wagmi/connectors";
import { keccak256, stringToBytes } from "viem";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { buildProfileSearchOrSets, mergeProfileSearchCandidates, rankProfileSearchResults } from "@/lib/profileSearch";
import { ERC20_APPROVE_ABI, LUCKY_ENVELOPE_CHAIN_ID, LUCKY_ENVELOPE_ESCROW_ABI, LUCKY_ENVELOPE_ESCROW_ADDRESS, LUCKY_ENVELOPE_TOKENS, parseTokenAmount, splitExact } from "@/lib/luckyEnvelopeReal";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { luckyEnvelopeWelcomeImage } from "../assets/lucky-envelope-welcome";
import { luckyEnvelopeOpenImage } from "../assets/lucky-envelope-open";
import { camlyCoinLuckyImage as camlyCoinImage } from "../assets/camly-coin-lucky";
import { bitcoinCoinLuckyImage as bitcoinCoinImage } from "../assets/bitcoin-coin-lucky";
import { usdtCoinLuckyImage as usdtCoinImage } from "../assets/usdt-coin-lucky";
import { funMoneyCoinImage } from "../assets/fun-money-coin-lucky";
import { luckyEnvelopeGiveBgImage } from "../assets/lucky-envelope-give-bg";

/**
 * Bao Lì Xì Yêu Thương — bản xem trước đơn giản đúng 3 bước (Ái Vân chốt 15:25 KL 31/12/2026):
 * 1) Hình chào đón Cha Vũ Trụ + bé Ly, nút "Mở Bao Ngay!" thở.
 * 2) Bao rực rỡ, nút vàng sáng "Phát lì xì" trên bao.
 * 3) Chỗ tặng quà một màn hình gọn: tổng USDT + CAMLY, số người nhận,
 *    chia đều/ngẫu nhiên, Xác nhận → MetaMask duyệt escrow → giao dịch thành công mới treo bao.
 * Không thanh tab, không màn hình trung gian. Tiền thật mặc định khóa tới khi escrow testnet + bé Trí duyệt.
 */

type Step = "welcome" | "reveal" | "give";
type Scope = "Trang chủ" | "Nhóm LoveHUB" | "Chọn người nhận";
type Split = "Ngẫu nhiên may mắn" | "Chia đều";
type RealPerson = { id: string; name: string; username: string; avatarUrl: string | null; walletAddress: string | null };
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
  .le-page-give{box-sizing:border-box;display:flex;flex-direction:column;background-color:#0b1e4b;background-size:cover;background-position:center top;background-repeat:no-repeat;background-attachment:fixed;padding:16px 12px}
  .le-page-give .le-shell-give{position:relative;z-index:1;width:100%;margin:auto}
  .le-page-give .le-back{position:fixed;top:12px;left:12px;z-index:50;display:inline-block;background:linear-gradient(180deg,#fbbf24,#d97706);color:#451a03;border:2px solid #fde68a;border-radius:999px;padding:7px 16px;box-shadow:0 6px 16px rgba(0,0,0,.35)}
  .le-page-give .le-give{margin-top:0;border:3px solid #d4af37;border-radius:22px;box-shadow:0 0 0 2px #fff7cc,0 0 0 5px #b8860b,0 24px 60px rgba(0,0,0,.45)}
  .le-back{color:#fde68a;font-weight:800;text-decoration:none;font-size:15px}
  .le-card{margin-top:14px;background:radial-gradient(circle at 50% 0%,rgba(253,230,138,.55),transparent 52%),linear-gradient(165deg,#065f46,#047857);border:2px solid #e7c66a;border-radius:26px;padding:14px 14px 18px;box-shadow:0 24px 60px rgba(0,0,0,.35);text-align:center;animation:none}
  .le-card-welcome{background:transparent;border:0;border-radius:0;padding:0;box-shadow:none}
  .le-art{position:relative;display:block;width:fit-content;max-width:100%;margin:0 auto;padding:0;cursor:pointer;border-radius:20px;overflow:hidden;border:0;box-shadow:0 18px 44px rgba(0,0,0,.38);background:transparent}
  .le-art img{display:block;width:auto;max-width:100%;height:auto;max-height:76dvh;object-fit:contain}
  .le-art-wrap{position:relative;border-radius:20px;overflow:hidden;border:2px solid rgba(253,230,138,.95);box-shadow:0 16px 36px rgba(127,29,29,.35);background:#7f1d1d;cursor:pointer}
  .le-art-wrap{width:fit-content;max-width:100%;margin:0 auto}.le-art-wrap img{display:block;width:auto;max-width:100%;height:auto;max-height:76dvh;object-fit:contain}
  .le-art-wrap .le-burst{top:42%}
  @keyframes le-reveal-breathe{0%,100%{transform:translateY(4px) scale(.985);box-shadow:0 0 30px 10px rgba(255,205,46,.98),0 0 76px 26px rgba(255,150,0,.72),inset 0 0 26px rgba(255,255,210,.9)}50%{transform:translateY(-7px) scale(1.035);box-shadow:0 0 50px 18px rgba(255,240,140,1),0 0 110px 42px rgba(255,150,0,.95),inset 0 0 40px rgba(255,255,230,1)}}
  .le-reveal-send{position:absolute;left:26.8%;bottom:1.2%;z-index:9;width:41%;min-height:10.8%;overflow:visible;border:0;border-radius:999px;background:transparent;color:transparent;cursor:pointer;animation:le-reveal-breathe 1.05s ease-in-out infinite}
  .le-reveal-send:before{content:"";position:absolute;top:0;bottom:0;left:-70%;width:45%;background:linear-gradient(105deg,transparent,rgba(255,255,230,.9),transparent);transform:skewX(-18deg);animation:le-cta-sheen 1.8s ease-in-out infinite;pointer-events:none}
  .le-reveal-send:active{transform:scale(.97)}
  .le-cta{position:relative;overflow:hidden;width:100%;margin-top:16px;border:2px solid #fde68a;border-radius:999px;padding:16px;background:linear-gradient(180deg,#f87171,#dc2626 55%,#991b1b);color:#fff;font-size:18px;font-weight:1000;cursor:pointer;animation:le-cta-breathe 1.8s ease-in-out infinite}
  .le-cta:before{content:"";position:absolute;top:0;bottom:0;left:-70%;width:45%;background:linear-gradient(105deg,transparent,rgba(255,247,204,.75),transparent);transform:skewX(-18deg);animation:le-cta-sheen 1.8s ease-in-out infinite;pointer-events:none}
  .le-cta:active{transform:scale(.97)}
  @keyframes le-cta-breathe{0%,100%{transform:scale(1);border-color:#fbbf24;box-shadow:0 10px 20px rgba(153,27,27,.32),0 0 0 0 rgba(251,191,36,.45)}50%{transform:scale(1.03);border-color:#fff7cc;box-shadow:0 12px 26px rgba(153,27,27,.42),0 0 30px 8px rgba(251,191,36,.55)}}
  @keyframes le-cta-sheen{0%,55%{left:-70%}90%,100%{left:125%}}
  @keyframes le-pop{from{transform:scale(.82) translateY(28px);opacity:0}to{transform:scale(1) translateY(0);opacity:1}}
  .le-later{width:auto;min-width:180px;margin-top:10px;padding:9px 26px;border:2px solid rgba(253,230,138,.8);border-radius:999px;padding:12px;background:rgba(255,255,255,.12);color:#fff;font-size:15px;font-weight:900;cursor:pointer}
  .le-welcome-open{position:absolute;left:39%;top:81.5%;z-index:9;width:20.5%;height:9%;border:0;border-radius:999px;background:transparent;color:transparent;cursor:pointer;box-shadow:0 0 18px 4px rgba(255,205,46,.55);animation:le-glow 1.05s ease-in-out infinite}@keyframes le-glow{0%,100%{transform:translateY(4px) scale(.985);box-shadow:0 0 26px 8px rgba(255,205,46,.95),0 0 64px 22px rgba(255,150,0,.65),inset 0 0 22px rgba(255,255,210,.85)}50%{transform:translateY(-7px) scale(1.035);box-shadow:0 0 44px 16px rgba(255,240,140,1),0 0 96px 36px rgba(255,150,0,.9),inset 0 0 34px rgba(255,255,230,1)}}.le-tap-hand{position:absolute;right:-4%;top:38%;z-index:10;font-size:clamp(26px,4.5vw,46px);line-height:1;pointer-events:none;filter:drop-shadow(0 3px 5px rgba(0,0,0,.45)) drop-shadow(0 0 10px rgba(255,220,90,.95));animation:le-tap-press 1.05s ease-in-out infinite}@keyframes le-tap-press{0%,100%{transform:translate(6px,-4px) rotate(-18deg) scale(1)}45%{transform:translate(-3px,4px) rotate(-18deg) scale(.86)}60%{transform:translate(-3px,4px) rotate(-18deg) scale(.9)}}.le-sample{margin-top:12px;color:#ecfdf5;font-size:13px;font-weight:800}
  .le-burst{position:absolute;left:50%;top:58%;width:0;height:0;z-index:8;pointer-events:none}
  .le-coin{position:absolute;background:transparent;animation:le-coin-fly 1.55s cubic-bezier(.15,.75,.3,1) forwards}
  .le-coin img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 5px 8px rgba(0,0,0,.35)) drop-shadow(0 0 7px rgba(251,191,36,.75))}
  @keyframes le-coin-fly{0%{transform:translate(0,0) rotate(0deg) scale(.45);opacity:0}12%{opacity:1}70%{opacity:1}100%{transform:translate(var(--le-x),var(--le-y)) rotate(var(--le-r)) scale(1);opacity:0}}
  .le-give{margin-top:6px;background:#fff;color:#12352a;border:2px solid #e7c66a;border-radius:18px;padding:11px 13px 10px;box-shadow:0 10px 24px rgba(4,47,46,.22);animation:none;transform:none;filter:none}
  .le-give h1{margin:0;font-size:20px;font-weight:1000;color:#065f46;text-align:center}
  .le-give-sub{text-align:center;color:#5b6b63;font-size:12px;font-weight:700;margin:2px 0 2px}
  .le-field{margin:6px 0}
  .le-field label{display:block;font-size:13px;font-weight:1000;color:#065f46;margin-bottom:3px}
  .le-input{width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:10px;padding:8px 10px;background:#fff;font-weight:800;color:#12352a;font-size:15px;animation:none;transform:none;filter:none}
  textarea.le-input{min-height:38px;resize:vertical;line-height:1.35;font-size:13px;padding:7px 10px}
  .le-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .le-pills{display:flex;gap:6px;flex-wrap:wrap}
  .le-pill{border:1px solid #a7f3d0;background:#ecfdf5;color:#065f46;border-radius:999px;padding:7px 12px;font-weight:900;cursor:pointer;font-size:13px;animation:none;transform:none}
  .le-pill-on{background:#065f46;color:#fff}
  .le-per{margin-top:6px;background:#ecfdf5;border:1px solid #6ee7b7;border-radius:10px;padding:7px;line-height:1.4;font-weight:800;color:#065f46;text-align:center;font-size:14px}
  .le-scope-note{margin-top:6px;background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:7px 9px;line-height:1.4;font-weight:700;color:#92400e;font-size:13px}
  .le-people{position:relative;margin-top:6px}
  .le-people-dropdown{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:40;background:#fff;border:2px solid #6ee7b7;border-radius:14px;box-shadow:0 16px 36px rgba(6,78,59,.28);max-height:248px;overflow:auto;padding:5px}
  .le-person{display:flex;align-items:center;gap:8px;background:#fff;border:1px solid transparent;border-radius:10px;padding:7px 8px;font-size:13px;font-weight:800;color:#065f46;cursor:pointer;text-align:left}
  .le-person:hover{background:#ecfdf5}
  .le-person input{width:17px;height:17px;accent-color:#059669;flex:0 0 auto}
  .le-person-on{border-color:#059669;background:#ecfdf5}
  .le-person-avatar{width:32px;height:32px;border-radius:50%;object-fit:cover;flex:0 0 auto;background:#d1fae5;display:grid;place-items:center;font-weight:1000}
  .le-selected{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
  .le-selected-chip{display:inline-flex;align-items:center;gap:5px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;border-radius:999px;padding:3px 5px 3px 9px;font-size:12px;font-weight:900}
  .le-selected-chip button{border:0;background:#059669;color:#fff;border-radius:50%;width:18px;height:18px;line-height:18px;cursor:pointer;font-weight:1000;padding:0}
  .le-error{margin-top:10px;color:#b91c1c;font-weight:900;text-align:center}
  .le-note{font-size:12px;line-height:1.4;color:#5b6b63;margin-top:8px;text-align:center}
  .le-approve{position:fixed;inset:0;z-index:80;display:grid;place-items:center;padding:18px;background:rgba(4,47,46,.72)}
  .le-approve-card{width:min(520px,100%);background:#fff;color:#12352a;border:3px solid #f59e0b;border-radius:24px;padding:22px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.4)}
  .le-approve-sample{margin:12px auto;max-width:420px;background:rgba(255,251,235,.96);color:#92400e;border:1px solid #f59e0b;border-radius:999px;padding:8px 14px;font-size:13px;font-weight:800}
  .le-confirm{width:100%;margin-top:8px;border:2px solid #fde68a;border-radius:999px;padding:11px;background:linear-gradient(180deg,#ef4444,#dc2626 55%,#991b1b);color:#fff;font-size:17px;font-weight:1000;cursor:pointer;animation:none;transform:none;filter:none}
  @media(max-width:560px){.le-page{padding:8px 10px 12px}.le-page-give{background-attachment:scroll;background-position:center top;padding:12px 10px}.le-give{padding:10px 11px 9px}.le-two{gap:7px}.le-pill{padding:7px 10px;font-size:12px}.le-people-dropdown{max-height:220px}}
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
};

export default function LuckyEnvelopePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialStep: Step =
    searchParams.get("tab") === "send" ? "give" : searchParams.get("tab") === "open" ? "reveal" : "welcome";
  const [step, setStep] = useState<Step>(initialStep);
  const [scope, setScope] = useState<Scope>(DEFAULT_GIVE.scope);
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
  const { userId } = useCurrentUser();
  const { address, isConnected, chainId } = useAccount();
  const { connectAsync } = useConnect();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient({ chainId: LUCKY_ENVELOPE_CHAIN_ID });
  const [peopleSearch, setPeopleSearch] = useState("");
  const [peopleOpen, setPeopleOpen] = useState(false);

  const openGiveDefault = () => {
    setScope(DEFAULT_GIVE.scope);
    setSplit(DEFAULT_GIVE.split);
    setWish(DEFAULT_GIVE.wish);
    setTotalUsdt(DEFAULT_GIVE.totalUsdt);
    setTotalCamly(DEFAULT_GIVE.totalCamly);
    setRecipients(DEFAULT_GIVE.recipients);
    setSelectedPeople([]);
    setPeopleSearch(""); setPeopleOpen(false);
    setShowApprove(false);
    setTxStatus(""); setTxError("");
    setStep("give");
  };

  useEffect(() => {
    if (scope !== "Chọn người nhận" || !peopleOpen) return;
    const query = peopleSearch.trim().replace(/^@/, "");
    let cancelled = false;
    setPeopleLoading(true); setPeopleError("");
    const timer = window.setTimeout(async () => {
      try {
        const fields = "id, username, full_name, display_name, avatar_url, wallet_address, public_wallet_address, external_wallet_address";
        let ranked: any[];
        if (query.length < 2) {
          const { data, error } = await supabase.from("profiles").select(fields).limit(30);
          if (error) throw error;
          ranked = data ?? [];
        } else {
          const groups = await Promise.all(buildProfileSearchOrSets(query).map(async (or) => {
            const { data, error } = await supabase.from("profiles").select(fields).or(or).limit(30);
            if (error) throw error;
            return data ?? [];
          }));
          ranked = rankProfileSearchResults(mergeProfileSearchCandidates(groups as Array<Array<{id:string}>>), query,
            (row: any) => [row.username, row.full_name, row.display_name], 30) as any[];
        }
        if (cancelled) return;
        setPeopleResults(ranked.filter((row) => row.id !== userId).map((row) => ({
          id: row.id,
          name: row.full_name || row.display_name || row.username,
          username: row.username,
          avatarUrl: row.avatar_url ?? null,
          walletAddress: row.public_wallet_address || row.external_wallet_address || row.wallet_address || null,
        })));
      } catch {
        if (!cancelled) { setPeopleResults([]); setPeopleError("Chưa tìm được user thật lúc này, bé thử lại giúp Muse nhé."); }
      } finally { if (!cancelled) setPeopleLoading(false); }
    }, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [peopleSearch, peopleOpen, scope, userId]);

  const usdtTotal = parseAmount(totalUsdt);
  const camlyTotal = parseAmount(totalCamly);
  const recipientCount = scope === "Chọn người nhận" ? selectedPeople.length : Math.max(0, Math.floor(parseAmount(recipients)));
  const sendValid = (usdtTotal > 0 || camlyTotal > 0) && recipientCount > 0;
  const perUsdt = recipientCount ? usdtTotal / recipientCount : 0;
  const perCamly = recipientCount ? camlyTotal / recipientCount : 0;
  const perText = [
    perUsdt > 0 ? `${fmt(perUsdt)} USDT` : "",
    perCamly > 0 ? `${fmt(perCamly, 0)} CAMLY` : "",
  ].filter(Boolean).join(" + ");
  const totalText = [
    usdtTotal > 0 ? `${fmt(usdtTotal)} USDT` : "",
    camlyTotal > 0 ? `${fmt(camlyTotal, 0)} CAMLY` : "",
  ].filter(Boolean).join(" + ");

  const confirmRealGift = async () => {
    setTxError(""); setTxStatus("");
    if (!userId) { setTxError("Bé đăng nhập FUN Profile trước giúp Muse nhé."); return; }
    if (scope === "Chọn người nhận" && selectedPeople.some((p) => !p.walletAddress)) {
      setTxError("Có người nhận chưa có ví nhận tiền, bé chọn người đã có ví giúp Muse nhé."); return;
    }
    if (!LUCKY_ENVELOPE_ESCROW_ADDRESS || !LUCKY_ENVELOPE_TOKENS.USDT.testnet || !LUCKY_ENVELOPE_TOKENS.CAMLY.testnet) {
      setTxError("Chưa mở tiền thật: contract escrow và token testnet chưa sẵn sàng, cần test số tiền nhỏ và bé Trí nghiệm thu duyệt. Bao chưa treo và chưa trừ tiền của bé.");
      return;
    }
    setIsSigning(true);
    try {
      let wallet = address;
      if (!isConnected || !wallet) {
        setTxStatus("Đang mở MetaMask để kết nối ví…");
        const connected = await connectAsync({ connector: injected(), chainId: LUCKY_ENVELOPE_CHAIN_ID });
        wallet = connected.accounts[0];
      }
      if (chainId !== LUCKY_ENVELOPE_CHAIN_ID) {
        setTxStatus("Đang chuyển MetaMask sang mạng thử nghiệm…");
        await switchChainAsync({ chainId: LUCKY_ENVELOPE_CHAIN_ID });
      }
      const totalUsdtRaw = parseTokenAmount(totalUsdt, LUCKY_ENVELOPE_TOKENS.USDT.decimals);
      const totalCamlyRaw = parseTokenAmount(totalCamly, LUCKY_ENVELOPE_TOKENS.CAMLY.decimals);
      const lucky = split === "Ngẫu nhiên may mắn";
      const usdtAmounts = splitExact(totalUsdtRaw, recipientCount, lucky, Date.now());
      const camlyAmounts = splitExact(totalCamlyRaw, recipientCount, lucky, Date.now() + 1);
      const approvals = [
        { token: LUCKY_ENVELOPE_TOKENS.USDT.testnet, amount: totalUsdtRaw, label: "USDT" },
        { token: LUCKY_ENVELOPE_TOKENS.CAMLY.testnet, amount: totalCamlyRaw, label: "CAMLY" },
      ].filter((x) => x.amount > 0n && x.token);
      for (const item of approvals) {
        setTxStatus(`Mở MetaMask duyệt đúng số ${item.label} vào escrow…`);
        const hash = await writeContractAsync({ address: item.token as `0x${string}`, abi: ERC20_APPROVE_ABI, functionName: "approve", args: [LUCKY_ENVELOPE_ESCROW_ADDRESS, item.amount], chainId: LUCKY_ENVELOPE_CHAIN_ID, account: wallet });
        const receipt = await publicClient?.waitForTransactionReceipt({ hash, confirmations: 1 });
        if (!receipt || receipt.status !== "success") throw new Error(`Duyệt ${item.label} chưa thành công.`);
      }
      setTxStatus("Mở MetaMask ký tạo đợt lì xì vào escrow…");
      const scopeCode = scope === "Trang chủ" ? 0 : scope === "Nhóm LoveHUB" ? 1 : 2;
      const metadataHash = keccak256(stringToBytes(JSON.stringify({ senderId: userId, scope, split, wish, recipientIds: selectedPeople.map((p) => p.id) })));
      const hash = await writeContractAsync({
        address: LUCKY_ENVELOPE_ESCROW_ADDRESS, abi: LUCKY_ENVELOPE_ESCROW_ABI, functionName: "createRound",
        args: [LUCKY_ENVELOPE_TOKENS.USDT.testnet as `0x${string}`, LUCKY_ENVELOPE_TOKENS.CAMLY.testnet as `0x${string}`,
          totalUsdtRaw, totalCamlyRaw, recipientCount, BigInt(Math.floor(Date.now()/1000) + 7*24*3600), scopeCode, metadataHash,
          scope === "Chọn người nhận" ? selectedPeople.map((p) => p.walletAddress as `0x${string}`) : [],
          scope === "Chọn người nhận" ? usdtAmounts : [], scope === "Chọn người nhận" ? camlyAmounts : []],
        chainId: LUCKY_ENVELOPE_CHAIN_ID, account: wallet,
      });
      setTxStatus("Đã ký, đang chờ giao dịch thành công trên chain…");
      const receipt = await publicClient?.waitForTransactionReceipt({ hash, confirmations: 1 });
      if (!receipt || receipt.status !== "success") throw new Error("Giao dịch tạo đợt chưa thành công, bao chưa treo.");
      try {
        window.sessionStorage.setItem(HUNG_ENVELOPE_KEY, JSON.stringify({
          usdt: usdtTotal, camly: camlyTotal, recipients: recipientCount, remaining: recipientCount,
          split, scope, wish, selectedPeople: selectedPeople.map((p) => p.name), txHash: hash, createdAt: Date.now(),
        }));
      } catch { /* Giao dịch đã thành công; trang chủ sẽ đọc từ indexer khi backend hoàn thiện. */ }
      setShowApprove(false); navigate("/");
    } catch (error) {
      setTxError(error instanceof Error ? error.message : "MetaMask chưa hoàn tất, bao chưa treo và chưa hiện quà.");
    } finally { setIsSigning(false); }
  };

  const openBao = () => {
    setStep("reveal");
    setBurstKey((value) => value + 1);
    if (soundOn) playCelebrationSound();
  };

  return (
    <main className={`le-page ${step === "give" ? "le-page-give" : ""}`} style={step === "give" ? { backgroundImage: `linear-gradient(rgba(2,32,71,.08),rgba(2,32,71,.08)), url(${luckyEnvelopeGiveBgImage})` } : undefined}>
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
                alt="Bao Lì Xì Yêu Thương đỏ vàng, nơ vàng tim xanh, đồng CAMLY FUN Money Bitcoin USDT tung tóe"
                width={1600}
                height={975}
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
            <div className="le-give-sub">Tìm user thật · MetaMask duyệt escrow · Chỉ treo bao sau giao dịch thành công</div>

            <div className="le-two">
              <div className="le-field">
                <label htmlFor="le-total-usdt">Tổng USDT</label>
                <input id="le-total-usdt" className="le-input" inputMode="decimal" value={totalUsdt} onChange={(e) => setTotalUsdt(e.target.value)} />
              </div>
              <div className="le-field">
                <label htmlFor="le-total-camly">Tổng CAMLY</label>
                <input id="le-total-camly" className="le-input" inputMode="numeric" value={totalCamly} onChange={(e) => setTotalCamly(e.target.value)} />
              </div>
            </div>

            <div className="le-field">
              <label htmlFor="le-recipients">Số người nhận</label>
              <input id="le-recipients" className="le-input" inputMode="numeric" value={scope === "Chọn người nhận" ? String(selectedPeople.length) : recipients} disabled={scope === "Chọn người nhận"} onChange={(e) => setRecipients(e.target.value)} />
              {scope === "Chọn người nhận" && <div className="le-note" style={{ textAlign: "left", marginTop: 3 }}>Số người nhận tự khớp số người bé đã chọn.</div>}
            </div>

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
              <label>Phát ở đâu?</label>
              <div className="le-pills">
                {(["Trang chủ", "Nhóm LoveHUB", "Chọn người nhận"] as Scope[]).map((item) => (
                  <button key={item} type="button" className={`le-pill ${scope === item ? "le-pill-on" : ""}`} onClick={() => { setScope(item); setPeopleOpen(item === "Chọn người nhận"); }}>{item}</button>
                ))}
              </div>
              {scope === "Trang chủ" && <div className="le-scope-note">🧧 Phát trên Trang chủ: mọi người vào FUN Profile đều thấy bao và mở nhận, ai đến trước nhận trước. {recipientCount} bao cho {recipientCount} người nhận.</div>}
              {scope === "Nhóm LoveHUB" && <div className="le-scope-note">💚 Chỉ thành viên Nhóm LoveHUB mới thấy và mở được bao này. {recipientCount} bao cho {recipientCount} thành viên LoveHUB.</div>}
              {scope === "Chọn người nhận" && (
                <div className="le-people" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setPeopleOpen(false); }}>
                  <input className="le-input" placeholder="Nhấp để chọn, hoặc gõ tên / username thật…" value={peopleSearch}
                    onFocus={() => setPeopleOpen(true)} onClick={() => setPeopleOpen(true)}
                    onChange={(e) => { setPeopleSearch(e.target.value); setPeopleOpen(true); }}
                    onKeyDown={(e) => { if (e.key === "Escape") setPeopleOpen(false); }}
                    aria-label="Tìm người nhận" aria-expanded={peopleOpen} />
                  {peopleOpen && (
                    <div className="le-people-dropdown" role="listbox" aria-label="Danh sách user thật">
                      {peopleLoading && <div className="le-note" style={{ textAlign: "left", margin: 6 }}>Đang tìm user thật…</div>}
                      {peopleError && <div className="le-error" style={{ textAlign: "left", margin: 6 }}>{peopleError}</div>}
                      {!peopleLoading && !peopleError && peopleResults.length === 0 && <div className="le-note" style={{ textAlign: "left", margin: 6 }}>Không thấy user thật này, bé thử gõ tên hoặc username khác nhé.</div>}
                      {peopleResults.map((person) => {
                        const on = selectedPeople.some((p) => p.id === person.id);
                        return (
                          <label key={person.id} className={`le-person ${on ? "le-person-on" : ""}`} title={person.walletAddress ? `@${person.username}` : `@${person.username} chưa có ví`}>
                            <input type="checkbox" checked={on} disabled={!person.walletAddress} onChange={() => setSelectedPeople((prev) => on ? prev.filter((p) => p.id !== person.id) : [...prev, person])} />
                            {person.avatarUrl ? <img className="le-person-avatar" src={person.avatarUrl} alt="" /> : <span className="le-person-avatar">{person.name.slice(0, 1).toUpperCase()}</span>}
                            <span>{person.name}<br /><small>@{person.username}{person.walletAddress ? "" : " · chưa có ví"}</small></span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  {selectedPeople.length > 0 && (
                    <div className="le-selected" aria-label="Người đã chọn">
                      {selectedPeople.map((person) => (
                        <span key={person.id} className="le-selected-chip">{person.name} (@{person.username})
                          <button type="button" aria-label={`Bỏ chọn ${person.name}`} onClick={() => setSelectedPeople((prev) => prev.filter((p) => p.id !== person.id))}>×</button>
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
              <textarea id="le-wish" className="le-input" value={wish} onChange={(e) => setWish(e.target.value)} />
            </div>

            {!sendValid && <div className="le-error">{scope === "Chọn người nhận" && selectedPeople.length === 0 ? "Bé chọn ít nhất một người nhận giúp Muse nhé." : "Bé nhập tổng tiền lớn hơn 0 và số người nhận lớn hơn 0 giúp Muse nhé."}</div>}
            <button
              type="button"
              className="le-confirm"
              disabled={!sendValid}
              style={!sendValid ? { opacity: 0.55 } : undefined}
              onClick={() => sendValid && setShowApprove(true)}
            >
              Xác nhận
            </button>
            <div className="le-note">{scope} · Tổng {totalText || "0"} · {recipientCount} người nhận · {split}</div>

            {showApprove && (
              <div className="le-approve" role="dialog" aria-modal="true" aria-label="Mở MetaMask duyệt Bao Lì Xì">
                <div className="le-approve-card">
                  <div style={{ fontSize: 44 }} aria-hidden="true">🦊</div>
                  <h2 style={{ margin: "8px 0" }}>Mở MetaMask ký Approve</h2>
                  <p style={{ lineHeight: 1.6 }}>
                    Tóm tắt thật: <b>{totalText}</b> cho <b>{recipientCount} người nhận</b>, {split.toLowerCase()}, phát ở <b>{scope}</b>.{scope === "Chọn người nhận" && selectedPeople.length > 0 && <><br />Người nhận: {selectedPeople.map((p) => `${p.name} (@${p.username})`).join(", ")}.</>}
                    {split === "Chia đều" && <><br />Mỗi người nhận {perText}.</>}
                  </p>
                  <p className="le-approve-sample">{LUCKY_ENVELOPE_ESCROW_ADDRESS ? "MetaMask sẽ mở để duyệt đúng số tiền vào escrow." : "Chưa mở tiền thật: chờ escrow testnet, test nhỏ và bé Trí duyệt."}</p>{txStatus && <p className="le-note">{txStatus}</p>}{txError && <p className="le-error">{txError}</p>}
                  <button type="button" className="le-confirm" onClick={confirmRealGift} disabled={isSigning}>
                    Mở MetaMask duyệt
                  </button>
                  <button type="button" className="le-later" style={{ color: "#065f46", borderColor: "#059669" }} onClick={() => setShowApprove(false)}>Hủy</button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
