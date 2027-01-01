import { memo, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

/**
 * Bảng tĩnh ngày 31/12/2026 — chỉ tính quà tặng qua Bao Lì Xì Yêu Thương.
 * Số liệu đã chốt/sửa thủ công theo Ái Vân (đặc biệt @angelaivan: 33 USDT),
 * không tự thay số và không trộn với bảng mọi quà tặng.
 */
const ROWS = [
  { rank: 1, name: 'NGUYỄN THỊ THANH TIÊN', username: 'angelthanhtien', envelopes: 15, camly: '933.966,583', usdt: '93,861146', usd: '97,43' },
  { rank: 2, name: 'Lê Kim Ngân', username: 'angelkimngan', envelopes: 34, camly: '839.998', usdt: '82', usd: '85,32' },
  { rank: 3, name: 'Lê Khả Nhi', username: 'angelkhanhi', envelopes: 32, camly: '640.000', usdt: '64', usd: '66,56' },
  { rank: 4, name: 'Angel Hoàng Kim', username: 'angelhoangkim', envelopes: 12, camly: '600.000', usdt: '60', usd: '62,28' },
  { rank: 5, name: 'Hoàng Thị Thùy', username: 'angelutopia', envelopes: 9, camly: '1.350.000', usdt: '47', usd: '52,15' },
  { rank: 6, name: 'Nguyễn Thị Hoa', username: 'angelnguyenhoa', envelopes: 2, camly: '399.998', usdt: '38', usd: '39,52' },
  { rank: 7, name: 'Nguyễn Ái Vân', username: 'angelaivan', envelopes: 11, camly: '112.000', usdt: '33', usd: '33,44' },
  { rank: 8, name: 'LÊ QUANG VŨ', username: 'angelquangvu', envelopes: 10, camly: '1.000.000', usdt: '20', usd: '23,80' },
  { rank: 9, name: 'ANGEL Giàu.Treasury💰', username: 'angelgiau', envelopes: 4, camly: '105.000', usdt: '20', usd: '20,40' },
  { rank: 10, name: 'Nguyên Tinh', username: 'angelthanhtinh', envelopes: 3, camly: '150.000', usdt: '15', usd: '15,57' },
  { rank: 11, name: 'Hoàng Tỷ Đô', username: 'angelhoangtydo', envelopes: 2, camly: '50.000', usdt: '10', usd: '10,19' },
  { rank: 12, name: 'Angel Quế Anh', username: 'angelqueanh', envelopes: 3, camly: '60.000', usdt: '6', usd: '6,24' },
  { rank: 13, name: 'Trần Ngọc Lắm', username: 'angellam', envelopes: 5, camly: '10.000', usdt: '1', usd: '1,05' },
  { rank: 14, name: 'Cao Đình Lâm', username: 'caodinhlam', envelopes: 1, camly: '99.999', usdt: '—', usd: '0,38' },
] as const;

export const LuckyEnvelopeLeaderboard = memo(({ anchorId }: { anchorId: string }) => {
  const ref = useRef<HTMLElement | null>(null);

  // Link https://fun.rich/#bao-li-xi-31-12-2026 cuộn tới bản đang hiện
  // (cột phải trên máy tính, đầu trang chủ trên điện thoại).
  useEffect(() => {
    if (window.location.hash !== '#bao-li-xi-31-12-2026') return;
    const el = ref.current;
    if (!el || el.offsetParent === null) return;
    const timer = window.setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 350);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <section
      ref={ref}
      id={anchorId}
      aria-label="Người tặng Bao Lì Xì nhiều nhất ngày 31/12/2026"
      className="scroll-mt-24 overflow-hidden rounded-lg border border-[#d9c98a] bg-white px-3 py-4 text-[#1f2937] shadow-sm"
    >
      <p className="text-center text-[11px] font-bold tracking-[0.18em] text-[#b8860b]">
        ✦ FUN PROFILE ✦
      </p>
      <h2 className="mt-1 text-center font-serif text-[22px] font-bold leading-snug text-[#173a7d]">
        🧧 Người tặng Bao Lì Xì nhiều nhất
        <br />
        ngày 31/12/2026
      </h2>
      <p className="mt-1 text-center text-xs text-[#475569]">
        Chỉ tính quà tặng qua Bao Lì Xì Yêu Thương
      </p>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-[12px] leading-tight">
          <thead>
            <tr className="bg-[#173a7d] text-white">
              <th className="border border-[#173a7d] px-2 py-2 text-center font-semibold">Hạng</th>
              <th className="border border-[#173a7d] px-2 py-2 text-left font-semibold">Người tặng</th>
              <th className="border border-[#173a7d] px-2 py-2 text-left font-semibold">Username</th>
              <th className="border border-[#173a7d] px-2 py-2 text-center font-semibold">Số bao</th>
              <th className="border border-[#173a7d] px-2 py-2 text-right font-semibold">Tổng CAMLY</th>
              <th className="border border-[#173a7d] px-2 py-2 text-right font-semibold">Tổng USDT</th>
              <th className="border border-[#173a7d] px-2 py-2 text-right font-semibold">Tổng USD</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.rank} className={row.rank % 2 === 1 ? 'bg-[#eaf1fb]' : 'bg-[#fdf3d7]'}>
                <td className="border border-[#b8c4d8] px-2 py-1.5 text-center font-bold">{row.rank}</td>
                <td className="border border-[#b8c4d8] px-2 py-1.5">
                  <Link to={`/${row.username}`} className="font-medium text-[#173a7d] hover:underline">
                    {row.name}
                  </Link>
                </td>
                <td className="border border-[#b8c4d8] px-2 py-1.5">
                  <Link to={`/${row.username}`} className="text-[#173a7d] hover:underline">
                    @{row.username}
                  </Link>
                </td>
                <td className="border border-[#b8c4d8] px-2 py-1.5 text-center">{row.envelopes}</td>
                <td className="border border-[#b8c4d8] px-2 py-1.5 text-right tabular-nums">{row.camly}</td>
                <td className="border border-[#b8c4d8] px-2 py-1.5 text-right tabular-nums">{row.usdt}</td>
                <td className="border border-[#b8c4d8] px-2 py-1.5 text-right font-semibold tabular-nums">{row.usd}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-center text-[13px] font-bold leading-relaxed text-[#173a7d]">
        Tổng: 143 bao · 6.350.961,583 CAMLY · 489,861146 USDT · 514,33 USD
      </p>
    </section>
  );
});

LuckyEnvelopeLeaderboard.displayName = 'LuckyEnvelopeLeaderboard';
