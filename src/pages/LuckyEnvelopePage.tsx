import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { luckyEnvelopeWelcomeImage } from "../assets/lucky-envelope-welcome";
import { luckyEnvelopeOpenImage } from "../assets/lucky-envelope-open";
import camlyCoinImage from "../assets/camly-coin.png";
import bitcoinCoinImage from "../assets/tokens/btc-logo.png";
import usdtCoinImage from "../assets/tokens/usdt-logo.webp";
import { funMoneyCoinImage } from "../assets/fun-money-coin-lucky";

type Asset = "CAMLY" | "USDT";
type Tab = "home" | "open" | "send";
type Scope = "Trang chủ" | "Nhóm LoveHUB" | "Chọn người nhận";
type Split = "Chia may mắn" | "Chia đều";

const SAMPLE = {
  CAMLY: {
    total: "5.000.000 CAMLY",
    range: "10.000–100.000 CAMLY",
    left: "68/100 bao",
    result: "88.888 CAMLY",
    budget: "5000000",
    envelopes: "100",
  },
  USDT: {
    total: "250 USDT",
    range: "1–10 USDT",
    left: "36/50 bao",
    result: "8,88 USDT",
    budget: "250",
    envelopes: "50",
  },
} as const;

const styles = `
  .le-page{min-height:100vh;background:linear-gradient(160deg,#064e3b 0%,#047857 48%,#065f46 100%);color:#fff;padding:24px 14px 44px;font-family:inherit}
  .le-shell{max-width:760px;margin:0 auto}
  .le-back{color:#fde68a;font-weight:800;text-decoration:none}
  .le-hero{text-align:center;padding:22px 10px 14px;background:radial-gradient(circle at 50% -20%,rgba(255,236,170,.75),transparent 58%)}
  .le-kicker{letter-spacing:.18em;font-size:12px;font-weight:900;color:#fde68a}
  .le-title{font-size:clamp(30px,7vw,46px);line-height:1.08;font-weight:1000;margin:8px 0}
  .le-sub{color:#ecfdf5;font-size:15px}
  .le-sample{margin:14px auto 0;max-width:620px;background:rgba(255,251,235,.96);color:#92400e;border:1px solid #f59e0b;border-radius:999px;padding:8px 14px;font-size:13px;font-weight:800}
  .le-tabs{display:flex;gap:8px;margin:18px 0}
  .le-tab{flex:1;border:1px solid rgba(253,230,138,.7);background:rgba(255,255,255,.13);color:#fff;border-radius:999px;padding:12px 6px;font-weight:900;cursor:pointer}
  .le-tab-on{background:linear-gradient(180deg,#fde68a,#d9a441);color:#713f12}
  .le-panel{background:rgba(255,255,255,.97);color:#12352a;border:2px solid #e7c66a;border-radius:24px;padding:20px;box-shadow:0 18px 38px rgba(4,47,46,.28)}
  .le-row{display:flex;align-items:center;gap:12px}
  .le-avatar{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(145deg,#fde68a,#b45309);color:#fff;font-weight:1000;border:2px solid #fff;box-shadow:0 0 0 2px #d9b45b;flex:none}
  .le-name{font-weight:1000;font-size:18px}
  .le-muted{color:#5b6b63;font-size:13px;line-height:1.45}
  .le-badge{margin-left:auto;background:#fef3c7;color:#92400e;border:1px solid #f59e0b;padding:5px 10px;border-radius:999px;font-size:12px;font-weight:900;white-space:nowrap}
  .le-asset{display:flex;gap:10px;margin:16px 0}
  .le-asset button{flex:1;padding:13px;border-radius:16px;border:2px solid #d1d5db;background:#fff;font-weight:1000;cursor:pointer;color:#374151;font-size:16px}
  .le-asset button.le-on{border-color:#059669;background:#ecfdf5;color:#065f46}
  .le-wish{margin:14px 0;padding:15px;border-radius:16px;background:#ecfdf5;border:1px solid #a7f3d0;line-height:1.55}
  .le-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;text-align:center}
  .le-stat{background:#fffbeb;border:1px solid #fde68a;border-radius:16px;padding:13px 6px}
  .le-stat b{display:block;color:#065f46;font-size:16px}
  .le-stat span{font-size:12px;color:#6b5a2a}
  .le-cta{width:100%;margin-top:16px;border:0;border-radius:999px;padding:15px;background:linear-gradient(180deg,#dc2626,#991b1b);color:#fff;font-size:17px;font-weight:1000;cursor:pointer;box-shadow:0 10px 20px rgba(153,27,27,.32)}
  .le-secondary{width:100%;margin-top:10px;border:2px solid #059669;border-radius:999px;padding:13px;background:#fff;color:#065f46;font-size:15px;font-weight:900;cursor:pointer}
  .le-note{font-size:13px;line-height:1.5;color:#5b6b63;margin-top:12px;text-align:center}
  .le-env{width:210px;height:278px;margin:10px auto;position:relative;filter:drop-shadow(0 18px 20px rgba(127,29,29,.35));transition:transform .5s}
  .le-env-open{transform:translateY(-5px) scale(1.03)}
  .le-env-body{position:absolute;inset:38px 0 0;border-radius:20px;background:linear-gradient(160deg,#ef4444,#991b1b);border:2px solid #fbbf24;overflow:hidden}
  .le-env-body:before{content:"";position:absolute;inset:0;background:radial-gradient(circle at 50% 28%,rgba(253,230,138,.55),transparent 44%)}
  .le-flap{position:absolute;left:9px;right:9px;top:38px;height:92px;background:linear-gradient(180deg,#b91c1c,#7f1d1d);clip-path:polygon(0 0,100% 0,50% 100%);transform-origin:top;transition:transform .6s;z-index:3}
  .le-env-open .le-flap{transform:rotateX(62deg)}
  .le-seal{position:absolute;z-index:4;left:50%;top:108px;transform:translateX(-50%);width:80px;height:80px;border-radius:50%;display:grid;place-items:center;text-align:center;background:radial-gradient(circle,#fff7cc,#f59e0b 68%,#b45309);color:#7c2d12;font-weight:1000;border:3px solid #fde68a;line-height:1.05}
  .le-amount{text-align:center;font-size:36px;font-weight:1000;color:#b45309;margin:10px 0 4px}
  .le-center{text-align:center}
  .le-field{margin:14px 0}
  .le-field label{display:block;font-size:13px;font-weight:1000;color:#065f46;margin-bottom:6px}
  .le-input{width:100%;border:1px solid #cbd5e1;border-radius:14px;padding:13px;background:#fff;font-weight:700;color:#12352a;font-size:15px}
  textarea.le-input{min-height:92px;resize:vertical;line-height:1.5}
  .le-pills{display:flex;gap:8px;flex-wrap:wrap}
  .le-pill{border:1px solid #a7f3d0;background:#ecfdf5;color:#065f46;border-radius:999px;padding:9px 13px;font-weight:900;cursor:pointer}
  .le-pill-on{background:#065f46;color:#fff}
  .le-review{margin-top:16px;background:#fffbeb;border:1px solid #f59e0b;border-radius:16px;padding:15px;line-height:1.6}
  @media(max-width:560px){.le-stats{grid-template-columns:1fr 1fr}.le-stat:last-child{grid-column:span 2}.le-panel{padding:16px}.le-badge{display:none}}

  .le-welcome{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:18px;background:rgba(4,47,46,.72);backdrop-filter:blur(3px)}
  .le-welcome-card{width:min(980px,100%);max-height:94vh;overflow:auto;text-align:center;background:radial-gradient(circle at 50% 0%,rgba(253,230,138,.55),transparent 52%),linear-gradient(165deg,#065f46,#047857);border:2px solid #e7c66a;border-radius:28px;padding:14px 14px 18px;box-shadow:0 24px 60px rgba(0,0,0,.4);animation:le-pop .55s cubic-bezier(.2,1.4,.4,1)}
  .le-welcome-art{position:relative;width:100%;padding:0;cursor:pointer;text-align:left;border-radius:20px;overflow:hidden;border:2px solid rgba(253,230,138,.9);box-shadow:0 14px 34px rgba(0,0,0,.35);background:#064e3b}
  .le-welcome-art img{display:block;width:100%;height:auto;aspect-ratio:1952/1088;object-fit:contain}
  .le-welcome-art .le-burst{top:60%}
  .le-open-art{position:relative;display:block;width:100%;padding:0;cursor:pointer;border-radius:20px;overflow:hidden;border:2px solid rgba(253,230,138,.95);box-shadow:0 16px 36px rgba(127,29,29,.35);background:#7f1d1d}
  .le-open-art img{display:block;width:100%;height:auto;aspect-ratio:1004/630;object-fit:contain}
  .le-open-art .le-burst{top:42%}
  .le-welcome-cta{position:relative;overflow:hidden;border:2px solid #fde68a;background:linear-gradient(180deg,#f87171,#dc2626 55%,#991b1b);animation:le-cta-breathe 1.8s ease-in-out infinite}
  .le-welcome-cta:before{content:"";position:absolute;top:0;bottom:0;left:-70%;width:45%;background:linear-gradient(105deg,transparent,rgba(255,247,204,.75),transparent);transform:skewX(-18deg);animation:le-cta-sheen 1.8s ease-in-out infinite;pointer-events:none}
  .le-welcome-cta:active{transform:scale(.97)}
  .le-send-cta{position:relative;overflow:hidden;border:2px solid #fde68a;background:linear-gradient(180deg,#059669,#065f46);animation:le-send-breathe 2.4s ease-in-out infinite}
  .le-send-cta:active{transform:scale(.97)}
  @keyframes le-send-breathe{0%,100%{transform:scale(1);box-shadow:0 10px 20px rgba(6,95,70,.3),0 0 0 0 rgba(251,191,36,.35)}50%{transform:scale(1.018);box-shadow:0 12px 24px rgba(6,95,70,.38),0 0 22px 5px rgba(251,191,36,.42)}}
  @keyframes le-cta-breathe{0%,100%{transform:scale(1);border-color:#fbbf24;box-shadow:0 10px 20px rgba(153,27,27,.32),0 0 0 0 rgba(251,191,36,.45)}50%{transform:scale(1.03);border-color:#fff7cc;box-shadow:0 12px 26px rgba(153,27,27,.42),0 0 30px 8px rgba(251,191,36,.55)}}
  @keyframes le-cta-sheen{0%,55%{left:-70%}90%,100%{left:125%}}
  .le-welcome-env{width:150px;height:198px;margin:8px auto 4px;animation:le-wiggle 1.6s ease-in-out infinite;filter:drop-shadow(0 0 22px rgba(251,191,36,.75))}
  .le-welcome-env .le-seal{width:62px;height:62px;top:82px;font-size:13px}
  .le-welcome-env .le-flap{height:66px;top:28px}
  .le-welcome-env .le-env-body{inset:28px 0 0}
  @keyframes le-pop{from{transform:scale(.7) translateY(36px);opacity:0}to{transform:scale(1) translateY(0);opacity:1}}
  @keyframes le-wiggle{0%,100%{transform:rotate(-2deg) translateY(0)}50%{transform:rotate(2deg) translateY(-9px)}}
  .le-burst{position:absolute;left:50%;top:46%;width:0;height:0;z-index:8;pointer-events:none}
  .le-burst-wrap{position:relative}
  .le-coin{position:absolute;left:-24px;top:-24px;width:48px;height:48px;border-radius:50%;display:grid;place-items:center;font-size:10px;font-weight:1000;letter-spacing:.02em;border:2px solid #fde68a;box-shadow:0 6px 14px rgba(0,0,0,.28),inset 0 0 0 3px rgba(255,255,255,.35);animation:le-coin-fly 1.35s cubic-bezier(.15,.75,.3,1) forwards}
  .le-coin-camly{background:radial-gradient(circle at 32% 28%,#fff7cc,#f59e0b 62%,#b45309);color:#7c2d12}
  .le-coin-usdt{background:radial-gradient(circle at 32% 28%,#d1fae5,#10b981 62%,#065f46);color:#ecfdf5}
  .le-coin img{width:100%;height:100%;object-fit:contain;border-radius:50%;filter:drop-shadow(0 0 6px rgba(251,191,36,.8))}
  @keyframes le-coin-fly{0%{transform:translate(0,0) rotate(0deg) scale(.45);opacity:0}12%{opacity:1}70%{opacity:1}100%{transform:translate(var(--le-x),var(--le-y)) rotate(var(--le-r)) scale(1);opacity:0}}
  .le-sent{margin-top:16px;background:#ecfdf5;border:2px solid #10b981;border-radius:16px;padding:16px;text-align:center;line-height:1.55}
  @media(prefers-reduced-motion:reduce){.le-env,.le-flap{transition:none}.le-welcome-card,.le-welcome-env,.le-welcome-cta,.le-welcome-cta:before,.le-send-cta{animation:none}.le-burst{display:none}}
`;


function CoinBurst({ asset, burstKey }: { asset: Asset; burstKey: number }) {
  if (!burstKey) return null;
  const coins = Array.from({ length: 30 }, (_, index) => {
    const angle = (index / 30) * Math.PI * 2 + (index % 5) * 0.13;
    const distance = 105 + (index % 6) * 24;
    return {
      x: `${Math.cos(angle) * distance}px`,
      y: `${Math.sin(angle) * distance - 46}px`,
      r: `${(index % 2 ? 1 : -1) * (220 + index * 17)}deg`,
      delay: `${(index % 7) * 28}ms`,
    };
  });
  const coinImages =
    asset === "CAMLY"
      ? [camlyCoinImage, funMoneyCoinImage, bitcoinCoinImage, camlyCoinImage, funMoneyCoinImage, camlyCoinImage]
      : [usdtCoinImage, camlyCoinImage, funMoneyCoinImage, bitcoinCoinImage];
  return (
    <div className="le-burst" key={burstKey} aria-hidden="true">
      {coins.map((coin, index) => (
        <span
          key={index}
          className={`le-coin ${asset === "CAMLY" ? "le-coin-camly" : "le-coin-usdt"}`}
          style={
            {
              "--le-x": coin.x,
              "--le-y": coin.y,
              "--le-r": coin.r,
              animationDelay: coin.delay,
              width: 38 + (index % 4) * 5,
              height: 38 + (index % 4) * 5,
              marginLeft: -(19 + (index % 4) * 2.5),
              marginTop: -(19 + (index % 4) * 2.5),
              left: 0,
              top: 0,
            } as React.CSSProperties
          }
        >
          <img src={coinImages[index % coinImages.length]} alt="" draggable={false} />
        </span>
      ))}
    </div>
  );
}

export default function LuckyEnvelopePage() {
  const [searchParams] = useSearchParams();
  const initialTab: Tab = searchParams.get("tab") === "send" ? "send" : searchParams.get("tab") === "open" ? "open" : "home";
  const [tab, setTab] = useState<Tab>(initialTab);
  const [asset, setAsset] = useState<Asset>("CAMLY");
  const [opened, setOpened] = useState(false);
  const [scope, setScope] = useState<Scope>("Trang chủ");
  const [split, setSplit] = useState<Split>("Chia may mắn");
  const [budget, setBudget] = useState<string>(SAMPLE.CAMLY.budget);
  const [envelopes, setEnvelopes] = useState<string>(SAMPLE.CAMLY.envelopes);
  const [wish, setWish] = useState(
    "Chúc cả nhà hạnh phúc và giàu có trong Ánh Sáng Yêu Thương Thuần Khiết của Cha Vũ Trụ.",
  );
  const [reviewed, setReviewed] = useState(false);
  const [showWelcome, setShowWelcome] = useState(initialTab === "home");
  const [openBurst, setOpenBurst] = useState(0);
  const [welcomeBurst, setWelcomeBurst] = useState(1);
  const [sendBurst, setSendBurst] = useState(0);
  const [sent, setSent] = useState(false);

  const sample = SAMPLE[asset];
  const tabs: Array<[Tab, string]> = [
    ["home", "Trang chủ"],
    ["open", "Mở bao"],
    ["send", "Phát lì xì"],
  ];

  const summary = useMemo(
    () =>
      `${scope} · ${asset} · Ngân sách mẫu ${budget || "0"} ${asset} · ${envelopes || "0"} bao · ${split} · 24 giờ`,
    [asset, budget, envelopes, scope, split],
  );

  const chooseAsset = (next: Asset) => {
    setAsset(next);
    setOpened(false);
    setBudget(SAMPLE[next].budget);
    setEnvelopes(SAMPLE[next].envelopes);
    setReviewed(false);
    setSent(false);
    setWelcomeBurst((value) => value + 1);
  };

  const openFromWelcome = () => {
    setShowWelcome(false);
    setTab("open");
    setOpened(true);
    setOpenBurst((value) => value + 1);
  };

  const assetButtons = (
    <div className="le-asset" aria-label="Chọn tài sản mẫu">
      {(["CAMLY", "USDT"] as Asset[]).map((item) => (
        <button
          key={item}
          type="button"
          className={asset === item ? "le-on" : ""}
          onClick={() => chooseAsset(item)}
        >
          {item}
        </button>
      ))}
    </div>
  );

  return (
    <main className="le-page">
      <style>{styles}</style>
      {showWelcome && (
        <div className="le-welcome" role="dialog" aria-modal="true" aria-label="Bao lì xì chào đón mẫu">
          <div className="le-welcome-card">
            <button type="button" className="le-welcome-art" onClick={openFromWelcome} aria-label="Bấm vào bao để mở bao lì xì mẫu">
              <img
                src={luckyEnvelopeWelcomeImage}
                alt="FUN Lucky Envelope – Bao Lì Xì Yêu Thương. Trao tặng bằng yêu thương, đón nhận bằng lòng biết ơn."
              />
              <CoinBurst asset={asset} burstKey={welcomeBurst} />
            </button>
            <div className="le-sub" style={{ marginTop: 12 }}>Số liệu mẫu · Chưa dùng tiền thật</div>
            {assetButtons}
            <button
              type="button"
              className="le-cta le-welcome-cta"
              onClick={openFromWelcome}
            >
              Mở Bao Ngay!
            </button>
            <button type="button" className="le-secondary" onClick={() => setShowWelcome(false)}>
              Để sau
            </button>
          </div>
        </div>
      )}
      <div className="le-shell">
        <Link className="le-back" to="/">
          ← Về FUN Profile
        </Link>
        <header className="le-hero">
          <div className="le-kicker">FUN LUCKY ENVELOPE</div>
          <h1 className="le-title">Bao Lì Xì Yêu Thương</h1>
          <div className="le-sub">
            Trao tặng bằng yêu thương · Đón nhận bằng lòng biết ơn
          </div>
          <div className="le-sample">
            Bản xem trước chặng 1 · Số liệu mẫu · Chưa dùng tiền thật
          </div>
        </header>

        <nav className="le-tabs" aria-label="Màn hình Bao lì xì mẫu">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`le-tab ${tab === key ? "le-tab-on" : ""}`}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </nav>

        {tab === "home" && (
          <section className="le-panel">
            <div className="le-row">
              <div className="le-avatar">AV</div>
              <div>
                <div className="le-name">Angel Ái Vân</div>
                <div className="le-muted">
                  Đang phát lì xì mẫu · Trang chủ FUN Profile
                </div>
              </div>
              <div className="le-badge">Còn 23 giờ</div>
            </div>
            {assetButtons}
            <div className="le-wish">
              Chúc cả nhà một ngày tràn ngập Ánh Sáng Yêu Thương Thuần Khiết
              của Cha Vũ Trụ, hạnh phúc và giàu có trong tình yêu thương.
            </div>
            <div className="le-stats">
              <div className="le-stat">
                <b>{sample.total}</b>
                <span>Tổng ngân sách mẫu</span>
              </div>
              <div className="le-stat">
                <b>{sample.range}</b>
                <span>Mỗi bao mẫu</span>
              </div>
              <div className="le-stat">
                <b>{sample.left}</b>
                <span>Còn lại mẫu</span>
              </div>
            </div>
            <button
              type="button"
              className="le-cta"
              onClick={() => {
                setOpened(false);
                setTab("open");
              }}
            >
              Mở bao lì xì
            </button>
            <div className="le-note">
              Mỗi hồ sơ và mỗi ví nhận một bao trong đợt này · Tối đa 3 bao
              mỗi ngày
            </div>
          </section>
        )}

        {tab === "open" && (
          <section className="le-panel">
            {assetButtons}
            <div className="le-burst-wrap">
              <CoinBurst asset={asset} burstKey={openBurst} />
            <button
              type="button"
              className="le-open-art"
              aria-label={opened ? "Bấm vào bao để xem đồng tiền tung tóe lại" : "Bấm vào bao để mở bao lì xì mẫu"}
              onClick={() => { setOpened(true); setOpenBurst((value) => value + 1); }}
            >
              <img
                src={luckyEnvelopeOpenImage}
                alt="Bao Lì Xì Yêu Thương đỏ vàng, nơ vàng tim xanh, đồng tiền tung tóe"
                width={1004}
                height={630}
                draggable={false}
              />
            </button>
            {opened ? (
              <div className="le-center">
                <div className="le-muted">Bạn nhận được số tiền mẫu</div>
                <div className="le-amount">{sample.result}</div>
                <div>
                  Chúc bạn hạnh phúc, giàu có và tràn ngập tình yêu thương.
                </div>
                <button
                  type="button"
                  className="le-cta le-send-cta"
                  onClick={() => setTab("send")}
                >
                  Phát lì xì
                </button>
                <button
                  type="button"
                  className="le-secondary"
                  onClick={() => setOpened(false)}
                >
                  Gửi lời tri ân mẫu
                </button>
                <button
                  type="button"
                  className="le-secondary"
                  onClick={() => { setOpened(false); setTab("home"); }}
                >
                  Đóng
                </button>
                <div className="le-note">
                  Bản thật chỉ hiện thành công sau khi giao dịch được xác minh
                  chắc chắn.
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  className="le-cta le-welcome-cta"
                  onClick={() => { setOpened(true); setOpenBurst((value) => value + 1); }}
                >
                  Chạm để mở bao
                </button>
                <button
                  type="button"
                  className="le-secondary"
                  onClick={() => setTab("home")}
                >
                  Để sau
                </button>
                <div className="le-note">
                  Không cần nạp tiền · Không trả phí để nhận quà
                </div>
              </>
            )}
            </div>
          </section>
        )}

        {tab === "send" && (
          <section className="le-panel">
            <div className="le-name">Phát bao lì xì yêu thương</div>
            <div className="le-muted">
              Luồng mẫu để xem và góp ý, chưa ký quỹ tiền thật.
            </div>
            {assetButtons}
            <div className="le-field">
              <label>Phạm vi trao tặng</label>
              <div className="le-pills">
                {(["Trang chủ", "Nhóm LoveHUB", "Chọn người nhận"] as Scope[]).map(
                  (item) => (
                    <button
                      key={item}
                      type="button"
                      className={`le-pill ${scope === item ? "le-pill-on" : ""}`}
                      onClick={() => {
                        setScope(item);
                        setReviewed(false);
                        setSent(false);
                      }}
                    >
                      {item}
                    </button>
                  ),
                )}
              </div>
            </div>
            <div className="le-field">
              <label htmlFor="le-budget">Ngân sách mẫu ({asset})</label>
              <input
                id="le-budget"
                className="le-input"
                inputMode="decimal"
                value={budget}
                onChange={(event) => {
                  setBudget(event.target.value);
                  setReviewed(false);
                }}
              />
            </div>
            <div className="le-field">
              <label htmlFor="le-envelopes">Số lượng bao mẫu · Thời hạn 24 giờ</label>
              <input
                id="le-envelopes"
                className="le-input"
                inputMode="numeric"
                value={envelopes}
                onChange={(event) => {
                  setEnvelopes(event.target.value);
                  setReviewed(false);
                }}
              />
            </div>
            <div className="le-field">
              <label>Cách chia</label>
              <div className="le-pills">
                {(["Chia may mắn", "Chia đều"] as Split[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`le-pill ${split === item ? "le-pill-on" : ""}`}
                    onClick={() => {
                      setSplit(item);
                      setReviewed(false);
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <div className="le-field">
              <label htmlFor="le-wish">Lời chúc yêu thương</label>
              <textarea
                id="le-wish"
                className="le-input"
                value={wish}
                onChange={(event) => {
                  setWish(event.target.value);
                  setReviewed(false);
                }}
              />
            </div>
            <button
              type="button"
              className="le-cta"
              onClick={() => setReviewed(true)}
            >
              Xem lại trước khi ký quỹ
            </button>
            {reviewed && (
              <div className="le-burst-wrap">
                <CoinBurst asset={asset} burstKey={sendBurst} />
              <div className="le-review">
                <b>Xem lại mẫu:</b> {summary}
                <br />
                <b>Lời chúc:</b> {wish}
                <br />
                Đây là bản xem trước, chưa ký quỹ và chưa dùng tiền thật. Phần
                chưa được nhận sẽ hoàn trả cho người phát sau khi hết hạn và
                quyết toán ở bản thật.
                {!sent ? (
                  <button
                    type="button"
                    className="le-cta"
                    onClick={() => {
                      setSent(true);
                      setSendBurst((value) => value + 1);
                    }}
                  >
                    Phát lì xì mẫu
                  </button>
                ) : (
                  <div className="le-sent">
                    <b>Đợt lì xì mẫu đã sẵn sàng.</b>
                    <br />
                    Đồng tiền {asset} tung tóe trong niềm vui yêu thương. Đây
                    vẫn là bản xem trước, chưa ký quỹ tiền thật.
                  </div>
                )}
              </div>
              </div>
            )}
            <button
              type="button"
              className="le-secondary"
              onClick={() => setTab("home")}
            >
              Xem đợt lì xì mẫu ở Trang chủ
            </button>
          </section>
        )}
      </div>
    </main>
  );
}
