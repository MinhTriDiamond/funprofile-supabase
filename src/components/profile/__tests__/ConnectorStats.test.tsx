/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ConnectorStats } from '../ConnectorStats';

const stats = vi.hoisted(() => ({
  current: null as null | {
    data?: { connectorProfile: { username: string } | null; connectionsCount: number };
    isLoading: boolean;
    isError: boolean;
  },
}));

vi.mock('@/hooks/useConnector', () => ({
  useProfileConnectorStats: () => stats.current,
}));

afterEach(() => cleanup());

const renderStats = () =>
  render(
    <MemoryRouter>
      <ConnectorStats userId="u1" username="angelaivan" />
    </MemoryRouter>,
  );

describe('ConnectorStats', () => {
  it('links the Connector username to their profile and the count to the Connections list', () => {
    stats.current = {
      data: { connectorProfile: { username: 'camly_duong' }, connectionsCount: 25 },
      isLoading: false,
      isError: false,
    };
    renderStats();
    expect(screen.getByRole('link', { name: '@camly_duong' }).getAttribute('href')).toBe('/camly_duong');
    expect(screen.getByRole('link', { name: 'Connections: 25' }).getAttribute('href')).toBe('/angelaivan/connections');
  });

  it('shows a non-clickable empty Connector and a clickable zero Connections count', () => {
    stats.current = {
      data: { connectorProfile: null, connectionsCount: 0 },
      isLoading: false,
      isError: false,
    };
    renderStats();
    expect(screen.getByText('Chưa có Connector')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Chưa có Connector/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Connections: 0' }).getAttribute('href')).toBe('/angelaivan/connections');
  });
});
