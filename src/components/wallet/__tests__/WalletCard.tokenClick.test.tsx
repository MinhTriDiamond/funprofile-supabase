/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { WalletCard } from '../WalletCard';
import type { TokenBalance } from '@/hooks/useTokenBalances';
vi.mock('@/i18n/LanguageContext', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
afterEach(cleanup);
it('opens Send from either the token name or balance and keeps custom-menu clicks separate', () => {
  const token: TokenBalance = { symbol: 'USDT', name: 'Custom USDT', icon: '', balance: 0, price: 0, usdValue: 0, change24h: 0, isLoading: false, decimals: 6, isCustomToken: true, customTokenId: 'custom', contractAddress: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd' };
  const onTokenSend = vi.fn();
  render(<WalletCard walletAddress="0x1234567890123456789012345678901234567890" walletName="Test" tokens={[token]} totalUsdValue={0} isTokensLoading={false} copied={false} onCopy={vi.fn()} onRefresh={vi.fn()} onReceive={vi.fn()} onSend={vi.fn()} onSwap={vi.fn()} onBuy={vi.fn()} onTokenSend={onTokenSend} onHideCustomToken={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'walletSend USDT' }));
  fireEvent.click(screen.getByRole('button', { name: 'walletSend USDT — walletTotalAssets' }));
  expect(onTokenSend).toHaveBeenCalledTimes(2);
  expect(onTokenSend).toHaveBeenLastCalledWith(token);
  const menu = screen.getAllByRole('button').find(button => button.getAttribute('aria-haspopup') === 'menu')!;
  fireEvent.click(menu);
  expect(onTokenSend).toHaveBeenCalledTimes(2);
});
