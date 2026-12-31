import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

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
  @media(prefers-reduced-motion:reduce){.le-env,.le-flap{transition:none}}
`;

export default function LuckyEnvelopePage() {
  const [tab, setTab] = useState<Tab>("home");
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
            <div className={`le-env ${opened ? "le-env-open" : ""}`}>
              <div className="le-env-body" />
              <div className="le-flap" />
              <div className="le-seal">
                FUN
                <br />
                LOVE
              </div>
            </div>
            {opened ? (
              <div className="le-center">
                <div className="le-muted">Bạn nhận được số tiền mẫu</div>
                <div className="le-amount">{sample.result}</div>
                <div>
                  Chúc bạn hạnh phúc, giàu có và tràn ngập tình yêu thương.
                </div>
                <button
                  type="button"
                  className="le-cta"
                  onClick={() => setOpened(false)}
                >
                  Gửi lời tri ân mẫu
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
                  className="le-cta"
                  onClick={() => setOpened(true)}
                >
                  Chạm để mở bao
                </button>
                <div className="le-note">
                  Không cần nạp tiền · Không trả phí để nhận quà
                </div>
              </>
            )}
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
              <div className="le-review">
                <b>Xem lại mẫu:</b> {summary}
                <br />
                <b>Lời chúc:</b> {wish}
                <br />
                Đây là bản xem trước, chưa ký quỹ và chưa dùng tiền thật. Phần
                chưa được nhận sẽ hoàn trả cho người phát sau khi hết hạn và
                quyết toán ở bản thật.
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
