/** @vitest-environment jsdom */
/**
 * Test cho useBtcTransactionPolling — vòng #23 lớp 1.
 * Kiểm chứng: baseline không bao giờ khớp và được giữ nguyên qua quét
 * lại, baseline chụp muộn do lỗi không nuốt giao dịch đã gửi, khớp
 * tuyệt đối từng satoshi, ví ngoài (input không thuộc địa chỉ đã đăng
 * ký) vẫn là ứng viên cho máy chủ kiểm chứng, khoảng cách tối thiểu
 * 10 giây giữa hai lần gọi mạng kể cả khi tab hiện lại / quét lại,
 * và mỗi tick chỉ một endpoint luân phiên hai nhà cung cấp.
 *
 * Chạy: npx vitest run src/hooks/__tests__/useBtcTransactionPolling.test.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import {
  btcTxMatchesGift,
  classifyBtcTxMatch,
  BTC_POLL_PROVIDERS,
  useBtcTransactionPolling,
} from '../useBtcTransactionPolling';

vi.mock('../useBtcManualConfirmFlag', () => ({
  fetchBtcManualConfirmEnabled: vi.fn(async () => false),
}));

const ADDR = 'bc1qxcagz3sjqh6q37au9sf8yk8x8h42cfzul93sph';
const SENDER = 'bc1qfdx27jqfn604dmnzljylpxyh40pw2v3rzamepw';
const EXTERNAL = 'bc1qother00000000000000000000000000000000';
const START = 1_797_000_000_000;

function tx(overrides: Record<string, unknown> = {}) {
  return {
    txid: 'aa'.repeat(32),
    vin: [{ prevout: { scriptpubkey_address: SENDER, value: 10000 } }],
    vout: [{ scriptpubkey_address: ADDR, value: 2000 }],
    status: { confirmed: false },
    ...overrides,
  } as never;
}

const baseOpts = {
  recipientAddress: ADDR,
  expectedSats: 2000,
  baselineTxids: new Set<string>(),
  senderAddresses: [SENDER],
  startTimeMs: START,
};

describe('btcTxMatchesGift (vòng #23 lớp 1)', () => {
  it('khớp giao dịch mempool mới đúng số tiền và đúng người tặng', () => {
    expect(btcTxMatchesGift(tx(), baseOpts)).toBe(true);
    expect(classifyBtcTxMatch(tx(), baseOpts)).toBe('sender');
  });

  it('giao dịch trong baseline không bao giờ khớp', () => {
    const opts = { ...baseOpts, baselineTxids: new Set(['aa'.repeat(32)]) };
    expect(btcTxMatchesGift(tx(), opts)).toBe(false);
  });

  it('ví ngoài: input không thuộc địa chỉ đã đăng ký vẫn là ứng viên external', () => {
    // User có địa chỉ BTC đã đăng ký nhưng trả từ Bitget/Trust: client
    // không chặn cứng, máy chủ kiểm chứng (input thuộc hồ sơ khác bị
    // chặn, ví ngoài thật ghi sender_verified = false).
    const other = tx({ vin: [{ prevout: { scriptpubkey_address: EXTERNAL, value: 10000 } }] });
    expect(btcTxMatchesGift(other, baseOpts)).toBe(true);
    expect(classifyBtcTxMatch(other, baseOpts)).toBe('external');
  });

  it('không khớp khi số tiền lệch dù chỉ 1 satoshi', () => {
    const over = tx({ vout: [{ scriptpubkey_address: ADDR, value: 2001 }] });
    const under = tx({ vout: [{ scriptpubkey_address: ADDR, value: 1999 }] });
    const wrong = tx({ vout: [{ scriptpubkey_address: ADDR, value: 5000 }] });
    expect(btcTxMatchesGift(over, baseOpts)).toBe(false);
    expect(btcTxMatchesGift(under, baseOpts)).toBe(false);
    expect(btcTxMatchesGift(wrong, baseOpts)).toBe(false);
  });

  it('expectedSats = 0 không bao giờ khớp', () => {
    const zero = tx({ vout: [{ scriptpubkey_address: ADDR, value: 0 }] });
    expect(btcTxMatchesGift(zero, { ...baseOpts, expectedSats: 0 })).toBe(false);
    expect(btcTxMatchesGift(tx(), { ...baseOpts, expectedSats: 0 })).toBe(false);
  });

  it('nhiều output tới người nhận cộng lại đúng từng satoshi thì khớp', () => {
    const split = tx({
      vout: [
        { scriptpubkey_address: ADDR, value: 1200 },
        { scriptpubkey_address: ADDR, value: 800 },
        { scriptpubkey_address: EXTERNAL, value: 5000 },
      ],
    });
    expect(btcTxMatchesGift(split, baseOpts)).toBe(true);
  });

  it('giao dịch confirmed cũ trước khi mở hộp thoại không khớp', () => {
    const old = tx({ status: { confirmed: true, block_time: Math.floor(START / 1000) - 3600 } });
    expect(btcTxMatchesGift(old, baseOpts)).toBe(false);
  });

  it('không biết ví người tặng thì khớp dạng external theo địa chỉ nhận và số tiền', () => {
    expect(btcTxMatchesGift(tx(), { ...baseOpts, senderAddresses: null })).toBe(true);
    expect(classifyBtcTxMatch(tx(), { ...baseOpts, senderAddresses: null })).toBe('external');
  });
});

describe('BTC_POLL_PROVIDERS (vòng #23 lớp 1)', () => {
  it('luân phiên hai nhà cung cấp, mỗi tick một endpoint mempool', () => {
    expect(BTC_POLL_PROVIDERS[0](ADDR, false)).toBe(`https://mempool.space/api/address/${ADDR}/txs/mempool`);
    expect(BTC_POLL_PROVIDERS[1](ADDR, false)).toBe(`https://blockstream.info/api/address/${ADDR}/txs/mempool`);
    expect(BTC_POLL_PROVIDERS[0](ADDR, true)).toBe(`https://mempool.space/api/address/${ADDR}/txs`);
  });
});

describe('useBtcTransactionPolling — phiên baseline và nhịp gọi mạng', () => {
  const fetchMock = vi.fn();

  function okResponse(txs: unknown[]) {
    return { ok: true, status: 200, json: async () => txs };
  }
  function errorResponse() {
    return { ok: false, status: 500, json: async () => ({}) };
  }
  async function flush() {
    await act(async () => {});
  }
  async function advance(ms: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  }
  function renderPolling(enabled = true) {
    return renderHook(
      ({ on }: { on: boolean }) => useBtcTransactionPolling(ADDR, 2000, on, [SENDER]),
      { initialProps: { on: enabled } },
    );
  }

  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    Object.defineProperty(document, 'visibilityState', {
      value: 'visible',
      configurable: true,
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('quét lại giữ baseline gốc: giao dịch đã gửi trong mempool vẫn khớp', async () => {
    fetchMock
      .mockResolvedValueOnce(okResponse([])) // baseline rỗng
      .mockResolvedValueOnce(okResponse([tx()])); // đã gửi, chờ quét thấy
    const { result } = renderPolling();
    await flush();
    expect(result.current.status).toBe('polling');

    // Bấm quét lại trước lượt quét kế: không được chụp baseline mới
    // (chụp lại sẽ nuốt giao dịch đã gửi vào baseline).
    act(() => result.current.retry());
    await advance(10_000);
    expect(result.current.status).toBe('found');
    expect(result.current.txid).toBe('aa'.repeat(32));
  });

  it('giao dịch baseline vẫn không khớp sau khi quét lại', async () => {
    fetchMock
      .mockResolvedValueOnce(okResponse([tx()])) // baseline chứa giao dịch này
      .mockResolvedValueOnce(okResponse([tx()]));
    const { result } = renderPolling();
    await flush();
    act(() => result.current.retry());
    await advance(10_000);
    expect(result.current.status).toBe('polling');
    expect(result.current.txid).toBeNull();
  });

  it('baseline chụp muộn do lỗi đầu: giao dịch đã gửi là ứng viên, không bị nuốt', async () => {
    fetchMock
      .mockResolvedValueOnce(errorResponse()) // quét đầu lỗi, user gửi trong lúc chờ
      .mockResolvedValueOnce(okResponse([tx()]));
    const { result } = renderPolling();
    await flush();
    await advance(10_000); // giãn cách sau lỗi
    expect(result.current.status).toBe('found');
    expect(result.current.txid).toBe('aa'.repeat(32));
  });

  it('tab hiện lại không phá khoảng cách tối thiểu 10 giây', async () => {
    fetchMock.mockResolvedValue(okResponse([]));
    renderPolling();
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await advance(10_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('quét lại giữa lúc tick đang gọi mạng không gọi chồng', async () => {
    let resolveFirst: (value: unknown) => void = () => {};
    fetchMock
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValue(okResponse([]));
    const { result } = renderPolling();
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    act(() => result.current.retry());
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveFirst(okResponse([]));
    });
    await advance(10_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('tắt rồi bật lại là phiên mới: giao dịch quà trước thành baseline', async () => {
    fetchMock
      .mockResolvedValueOnce(okResponse([]))
      .mockResolvedValueOnce(okResponse([tx()]))
      .mockResolvedValueOnce(okResponse([tx()]));
    const { result, rerender } = renderPolling();
    await flush();
    await advance(10_000);
    expect(result.current.status).toBe('found');

    rerender({ on: false });
    await flush();
    rerender({ on: true });
    await advance(10_000);
    expect(result.current.status).toBe('polling');
    expect(result.current.txid).toBeNull();
  });
});
