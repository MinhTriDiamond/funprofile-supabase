import { describe, expect, it } from 'vitest';
import { detectConnector } from '../../../supabase/functions/_shared/connectorDetect';

// Minimal in-memory Supabase-like client for the Connector helper.
function makeAdmin() {
  const state = {
    links: [] as Array<Record<string, unknown>>,
    windows: [] as Array<Record<string, unknown>>,
    lightActions: [] as Array<Record<string, unknown>>,
    notifications: [] as Array<Record<string, unknown>>,
  };
  const profiles: Record<string, Record<string, unknown>> = {
    'user-angelaivan': {
      id: 'user-angelaivan',
      username: 'angelaivan',
      created_at: '2026-01-01T00:00:00Z',
      wallet_address: '0xaaa',
    },
    'user-nguyenductung': {
      id: 'user-nguyenductung',
      username: 'nguyenductung',
      // 13:38 KL 27/12/2026
      created_at: '2026-12-27T05:38:00Z',
      public_wallet_address: '0xbbb',
    },
  };
  const config = [
    { key: 'enabled', value: true },
    { key: 'window_hours', value: 48 },
    { key: 'min_tc', value: 0.15 },
    { key: 'base_score', value: 10 },
    {
      key: 'min_amounts',
      value: { FUN: 9, USDT: 1, CAMLY: 1000, BNB: 0.001, BTC: 0.00001 },
    },
    { key: 'whitelist_tokens', value: ['FUN', 'USDT', 'CAMLY', 'BNB', 'BTC'] },
  ];

  const builder = (table: string) => {
    const filters: Record<string, unknown> = {};
    let filterExpr: [string, string, unknown] | null = null;
    const rowsFor = (): Array<Record<string, unknown>> => {
      if (table === 'connector_config') return config;
      if (table === 'profiles') {
        return filters.id ? [profiles[String(filters.id)]].filter(Boolean) : [];
      }
      if (table === 'connector_links') {
        return state.links.filter(
          (l) => !filters.new_user_id || l.new_user_id === filters.new_user_id,
        );
      }
      if (table === 'connector_windows') {
        return state.windows.filter(
          (w) => !filters.user_id || w.user_id === filters.user_id,
        );
      }
      if (table === 'light_actions') {
        return state.lightActions.filter(
          (a) =>
            (!filters.action_type || a.action_type === filters.action_type) &&
            (!filters.reference_id || a.reference_id === filters.reference_id),
        );
      }
      return [];
    };
    const api: Record<string, unknown> = {
      select: () => api,
      eq: (k: string, v: unknown) => {
        filters[k] = v;
        return api;
      },
      or: () => api,
      filter: (col: string, op: string, v: unknown) => {
        filterExpr = [col, op, v];
        return api;
      },
      limit: () => Promise.resolve({ data: rowsFor(), error: null }),
      maybeSingle: () =>
        Promise.resolve({ data: rowsFor()[0] ?? null, error: null }),
      insert: (row: Record<string, unknown> | Array<Record<string, unknown>>) => {
        const rows = Array.isArray(row) ? row : [row];
        if (table === 'connector_links') {
          const r = rows[0];
          if (
            state.links.some(
              (l) =>
                l.new_user_id === r.new_user_id ||
                (l.tx_hash === r.tx_hash && l.log_index === r.log_index),
            )
          ) {
            return {
              select: () => ({
                maybeSingle: () =>
                  Promise.resolve({
                    data: null,
                    error: { code: '23505', message: 'duplicate key' },
                  }),
              }),
            };
          }
          const inserted = { id: `link-${state.links.length + 1}`, ...r };
          state.links.push(inserted);
          return {
            select: () => ({
              maybeSingle: () =>
                Promise.resolve({ data: { id: inserted.id }, error: null }),
            }),
          };
        }
        if (table === 'connector_windows') state.windows.push(...rows);
        if (table === 'light_actions') state.lightActions.push(...rows);
        if (table === 'notifications') state.notifications.push(...rows);
        return Promise.resolve({ data: null, error: null });
      },
      update: (patch: Record<string, unknown>) => ({
        eq: (k: string, v: unknown) => {
          if (table === 'connector_windows') {
            for (const w of state.windows) {
              if (w[k] === v) Object.assign(w, patch);
            }
          }
          return Promise.resolve({ data: null, error: null });
        },
      }),
      then: (resolve: (v: unknown) => unknown) =>
        Promise.resolve({ data: rowsFor(), error: null }).then(resolve),
    };
    return api;
  };
  return { admin: { from: builder }, state };
}

const gift = {
  tx_hash: '0x' + 'a'.repeat(64),
  chain: 'BSC',
  token_symbol: 'CAMLY',
  amount: 300000,
  sender_id: 'user-angelaivan',
  recipient_id: 'user-nguyenductung',
  // 15:21 KL 27/12/2026, within 48h of 13:38 KL account creation.
  occurred_at: '2026-12-27T07:21:00Z',
  account_creation_window: true,
  source: 'test',
};

describe('detectConnector', () => {
  it('matches @angelaivan -> @nguyenductung once, score once, idempotent', async () => {
    const { admin, state } = makeAdmin();
    const first = await detectConnector(admin, gift);
    expect(first.ok).toBe(true);
    expect(first.connector_user_id).toBe('user-angelaivan');
    expect(state.links).toHaveLength(1);
    expect(state.links[0].status).toBe('confirmed');
    expect(state.lightActions).toHaveLength(1);
    expect(state.lightActions[0].light_score).toBe(10);
    expect(state.lightActions[0].base_reward).toBe(10);
    expect(state.lightActions[0].reference_id).toBe(state.links[0].id);
    expect(state.lightActions[0].reference_type).toBe('connector_link');

    const second = await detectConnector(admin, {
      ...gift,
      tx_hash: '0x' + 'b'.repeat(64),
      token_symbol: 'BNB',
      amount: 0.003,
      occurred_at: '2026-12-27T07:24:00Z',
    });
    expect(second.ok).toBe(false);
    expect(second.reason).toBe('already_matched');
    expect(state.links).toHaveLength(1);
    expect(state.lightActions).toHaveLength(1);
  });

  it('dry-run reports eligible without writing', async () => {
    const { admin, state } = makeAdmin();
    const result = await detectConnector(admin, { ...gift, dry_run: true });
    expect(result.ok).toBe(true);
    expect(result.eligible).toBe(true);
    expect(state.links).toHaveLength(0);
    expect(state.lightActions).toHaveLength(0);
    expect(state.windows).toHaveLength(0);
  });

  it('rejects below-minimum and after-48h gifts', async () => {
    const { admin } = makeAdmin();
    const small = await detectConnector(admin, { ...gift, amount: 10 });
    expect(small.reason).toBe('amount_below_min');
    const late = await detectConnector(admin, {
      ...gift,
      occurred_at: '2026-12-30T07:21:00Z',
    });
    expect(late.reason).toBe('outside_48h_window');
  });
});
