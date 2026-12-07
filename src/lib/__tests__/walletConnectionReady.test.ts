import { expect, it } from 'vitest';
import type { Config } from 'wagmi';
import { getReadyWalletConnector, WALLET_NOT_READY_MESSAGE } from '../walletConnectionReady';
const address = '0x1111111111111111111111111111111111111111';
const connector = {uid: 'wallet', getChainId: () => 56, getAccounts: () => [address], getProvider: () => ({})};
function config(status: string, value: unknown, accounts = [address]) {
  return {state: {status, current: 'wallet', connections: new Map([['wallet', {connector: value, accounts}]])}} as unknown as Config;
}
it.each(['connecting', 'reconnecting', 'disconnected'])('blocks %s even when a cached address is present', status => {
  expect(() => getReadyWalletConnector(config(status, connector), address)).toThrow(WALLET_NOT_READY_MESSAGE);
});
it('blocks a metadata-only connector restored from storage', () => {
  expect(() => getReadyWalletConnector(config('connected', {uid: 'wallet', id: 'metaMask'}), address)).toThrow(WALLET_NOT_READY_MESSAGE);
});
it('returns a ready connector and checks the selected account case-insensitively', () => {
  expect(getReadyWalletConnector(config('connected', connector), address.toUpperCase())).toBe(connector);
  expect(() => getReadyWalletConnector(config('connected', connector, []), address)).toThrow('Tài khoản ví đã thay đổi');
});
