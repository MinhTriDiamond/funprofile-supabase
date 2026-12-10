import { expect, it } from 'vitest';
import { getTokenSendSelection } from '../tokenSendSelection';
import type { TokenBalance } from '@/hooks/useTokenBalances';
const base: TokenBalance = { symbol: 'BNB', name: 'BNB', icon: '', balance: 0, price: 0, usdValue: 0, change24h: 0, isLoading: false, decimals: 18 };
it('preserves native BNB and selected BSC network', () => {
  expect(getTokenSendSelection(base, 97)).toMatchObject({ chainId: 97, token: { symbol: 'BNB', address: null } });
});
it('selects the exact USDT contract rather than only its ticker', () => {
  const address = '0x55d398326f99059fF775485246999027B3197955';
  expect(getTokenSendSelection({ ...base, symbol: 'USDT', contractAddress: address }, 56)?.token.address).toBe(address.toLowerCase());
  expect(getTokenSendSelection({ ...base, symbol: 'USDT', contractAddress: address }, 97)).toBeNull();
});
it('keeps a custom token named BNB distinct from native BNB', () => {
  const address = '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd';
  expect(getTokenSendSelection({ ...base, contractAddress: address, isCustomToken: true, decimals: 6 }, 56)?.token).toMatchObject({ symbol: 'BNB', address, decimals: 6, isCustom: true });
});
it('does not silently substitute BSC for an unsupported network or a different contract', () => {
  expect(getTokenSendSelection(base, 1)).toBeNull();
  expect(getTokenSendSelection({ ...base, symbol: 'USDT', contractAddress: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd' }, 56)).toBeNull();
});
