/**
 * Test cho useBtcTransactionPolling — vòng #21.
 * Kiểm chứng fetchAllTxs lấy giao dịch mempool qua endpoint /txs/mempool
 * chuyên biệt (không chỉ trông chờ danh sách /txs gộp), và gộp/khử trùng
 * đúng giữa hai provider.
 *
 * Chạy: npx vitest run src/hooks/__tests__/useBtcTransactionPolling.test.ts
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchAllTxs } from '../useBtcTransactionPolling';

const ADDR = 'bc1qtest000000000000000000000000000000000000';

type Tx = {
  txid: string;
  vout: { scriptpubkey_address: string; value: number }[];
  status: { confirmed: boolean; block_time?: number };
};

const mempoolTx: Tx = {
  txid: 'aa'.repeat(32),
  vout: [{ scriptpubkey_address: ADDR, value: 2000 }],
  status: { confirmed: false },
};

const confirmedTx: Tx = {
  txid: 'bb'.repeat(32),
  vout: [{ scriptpubkey_address: ADDR, value: 5000 }],
  status: { confirmed: true, block_time: 1797000000 },
};

function jsonResponse(data: unknown) {
  return { ok: true, json: async () => data } as unknown as Response;
}

function errorResponse() {
  return { ok: false, json: async () => [] } as unknown as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchAllTxs (vòng #21)', () => {
  it('thấy giao dịch mempool chỉ có ở endpoint /txs/mempool', async () => {
    const seenUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        seenUrls.push(url);
        if (url.includes('/txs/mempool')) return jsonResponse([mempoolTx]);
        if (url.includes('/txs')) return jsonResponse([confirmedTx]);
        return errorResponse();
      }),
    );

    const txs = await fetchAllTxs(ADDR);
    const ids = txs.map((t) => t.txid);

    // Giao dịch mempool (chỉ có ở /txs/mempool) phải được thấy.
    expect(ids).toContain(mempoolTx.txid);
    // Giao dịch confirmed ở /txs vẫn được thấy.
    expect(ids).toContain(confirmedTx.txid);
    // Cả 4 endpoint đều được gọi (2 provider x /txs + /txs/mempool).
    expect(seenUrls.some((u) => u.includes('mempool.space') && u.endsWith('/txs/mempool'))).toBe(true);
    expect(seenUrls.some((u) => u.includes('blockstream.info') && u.endsWith('/txs/mempool'))).toBe(true);
    expect(seenUrls.some((u) => u.includes('mempool.space') && u.endsWith('/txs'))).toBe(true);
    expect(seenUrls.some((u) => u.includes('blockstream.info') && u.endsWith('/txs'))).toBe(true);
  });

  it('khử trùng cùng txid từ hai provider (chỉ giữ 1)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('/txs/mempool')) return jsonResponse([mempoolTx]);
        return jsonResponse([]);
      }),
    );

    const txs = await fetchAllTxs(ADDR);
    const ids = txs.map((t) => t.txid);
    expect(ids.filter((id) => id === mempoolTx.txid)).toHaveLength(1);
  });

  it('endpoint mempool lỗi thì vẫn trả kết quả từ /txs (không mất hết)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('/txs/mempool')) return errorResponse();
        if (url.includes('/txs')) return jsonResponse([confirmedTx]);
        return errorResponse();
      }),
    );

    const txs = await fetchAllTxs(ADDR);
    expect(txs.map((t) => t.txid)).toContain(confirmedTx.txid);
  });
});

describe('fetchAllTxs (vòng #22)', () => {
  it('fetch dùng cache no-store để không trả danh sách tx đã cache', async () => {
    const seenOptions: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, opts?: unknown) => {
        seenOptions.push(opts);
        if (url.includes('/txs/mempool')) return jsonResponse([mempoolTx]);
        if (url.includes('/txs')) return jsonResponse([confirmedTx]);
        return errorResponse();
      }),
    );

    await fetchAllTxs(ADDR);
    expect(seenOptions.length).toBeGreaterThan(0);
    for (const opts of seenOptions) {
      expect(opts).toMatchObject({ cache: 'no-store' });
    }
  });

  it('fetch ném lỗi (mạng) ở một provider thì vẫn trả kết quả provider còn lại', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('mempool.space')) throw new Error('network down');
        if (url.includes('/txs/mempool')) return jsonResponse([mempoolTx]);
        if (url.includes('/txs')) return jsonResponse([confirmedTx]);
        return errorResponse();
      }),
    );

    const txs = await fetchAllTxs(ADDR);
    const ids = txs.map((t) => t.txid);
    expect(ids).toContain(mempoolTx.txid);
    expect(ids).toContain(confirmedTx.txid);
  });
});
