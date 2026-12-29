import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({
  tables: [] as string[],
  selects: [] as Array<{ table: string; columns: string }>,
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: unknown) => options,
}));

vi.mock('@/integrations/supabase/client', () => {
  const makeBuilder = (table: string) => {
    const filters: Record<string, unknown> = {};
    let columns = '';
    let head = false;
    const result = () => {
      if (table === 'connector_links' && head) return { count: 1, error: null };
      if (table === 'connector_links' && filters.new_user_id) {
        return {
          data: { id: 'link-1', connector_user_id: 'connector-1', status: 'confirmed' },
          error: null,
        };
      }
      if (table === 'connector_links') {
        return {
          data: [
            {
              id: 'link-1',
              new_user_id: 'user-2',
              tx_hash: '0xabc',
              token_symbol: 'CAMLY',
              amount: 1000,
              matched_at: '2026-12-27T00:00:00Z',
              status: 'confirmed',
            },
          ],
          error: null,
        };
      }
      if (table === 'public_profiles' && filters.username) {
        return {
          data: {
            id: 'owner-1',
            username: filters.username,
            display_name: 'Owner',
            full_name: 'Owner',
            avatar_url: null,
          },
          error: null,
        };
      }
      if (table === 'public_profiles' && filters.id) {
        return {
          data: {
            id: filters.id,
            username: 'connector_user',
            display_name: 'Connector',
            avatar_url: null,
          },
          error: null,
        };
      }
      if (table === 'public_profiles') {
        return {
          data: [
            {
              id: 'user-2',
              username: 'connected_user',
              display_name: 'Connected',
              full_name: 'Connected',
              avatar_url: null,
            },
          ],
          error: null,
        };
      }
      return { data: [], error: null };
    };
    const builder: Record<string, unknown> = {
      select: (cols: string, options?: { head?: boolean }) => {
        columns = cols;
        head = !!options?.head;
        calls.selects.push({ table, columns });
        return builder;
      },
      eq: (key: string, value: unknown) => {
        filters[key] = value;
        return builder;
      },
      ilike: (key: string, value: unknown) => {
        filters[key] = value;
        return builder;
      },
      in: () => Promise.resolve(result()),
      order: () => Promise.resolve(result()),
      maybeSingle: () => Promise.resolve(result()),
      then: (resolve: (value: unknown) => unknown) =>
        Promise.resolve(result()).then(resolve),
    };
    return builder;
  };
  return {
    supabase: {
      rpc: (fn: string) => {
        calls.tables.push(`rpc:${fn}`);
        return Promise.resolve({
          data: [
            {
              id: 'link-1',
              new_user_id: 'user-2',
              tx_hash: '0xabc',
              token_symbol: 'CAMLY',
              amount: 100000,
              matched_at: '2026-12-27T00:00:00Z',
              status: 'confirmed',
              username: 'connected_user',
              display_name: 'Connected',
              full_name: 'Connected',
              avatar_url: null,
              growth_events: [],
              gifts: { CAMLY: 100000, USDT: 4, BNB: 0.002 },
            },
          ],
          error: null,
        });
      },
      from: (table: string) => {
        calls.tables.push(table);
        return makeBuilder(table);
      },
    },
  };
});

import {
  useConnectorOwnerByUsername,
  useProfileConnectorStats,
  useUsersIConnect,
} from '../useConnector';

type QueryOptions<T> = { queryFn: () => Promise<T> };

beforeEach(() => {
  calls.tables.length = 0;
  calls.selects.length = 0;
});

describe('public Connector profile lookups', () => {
  it('resolves the Connector username via public_profiles, never profiles', async () => {
    const options = useProfileConnectorStats('user-1') as unknown as QueryOptions<{
      connectorProfile: { username: string } | null;
      connectionsCount: number;
    }>;
    const data = await options.queryFn();
    expect(data.connectorProfile?.username).toBe('connector_user');
    expect(data.connectionsCount).toBe(1);
    expect(calls.tables).toContain('public_profiles');
    expect(calls.tables).not.toContain('profiles');
  });

  it('resolves the Connections owner by username via public_profiles', async () => {
    const options = useConnectorOwnerByUsername('angelaivan') as unknown as QueryOptions<{
      id: string;
      username: string;
    } | null>;
    const data = await options.queryFn();
    expect(data?.username).toBe('angelaivan');
    expect(calls.tables).toEqual(['public_profiles']);
  });

  it('loads the public Connections list via RPC with names and full gifts', async () => {
    const options = useUsersIConnect('owner-1', {
      confirmedOnly: true,
    }) as unknown as QueryOptions<
      Array<{ new_user: { username: string } | null; gifts: Map<string, number> }>
    >;
    const data = await options.queryFn();
    expect(data[0]?.new_user?.username).toBe('connected_user');
    expect(data[0]?.gifts.get('CAMLY')).toBe(100000);
    expect(data[0]?.gifts.get('USDT')).toBe(4);
    expect(data[0]?.gifts.get('BNB')).toBe(0.002);
    expect(calls.tables).toContain('rpc:get_connector_connections');
    expect(calls.tables).not.toContain('profiles');
  });
});
