/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RecipientDetails } from '../RecipientDetails';
import { BTC_MAINNET } from '@/lib/chainTokenMapping';
vi.mock('@/i18n/LanguageContext', () => ({ useLanguage: () => ({ tDynamic: (value: { vi: string }) => value.vi }) }));
const recipient = { id: 'receiver', username: 'angeltotam', displayName: 'Angel Tố Tâm', avatarUrl: null, walletAddress: '0x1234567890123456789012345678901234567890', btcAddress: 'bc1qexamplebtcaddress' };
afterEach(cleanup);
it('shows the full name, username and exact EVM receiving address; copy does not select', () => {
  const onCopyAddress = vi.fn(), onSelect = vi.fn();
  render(<RecipientDetails recipient={recipient} selectedChainId={56} onCopyAddress={onCopyAddress} onSelect={onSelect} />);
  expect(screen.getByText('Angel Tố Tâm')).toBeTruthy();
  expect(screen.getByText('@angeltotam')).toBeTruthy();
  expect(screen.getByText(recipient.walletAddress)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Sao chép địa chỉ ví @angeltotam' }));
  expect(onCopyAddress).toHaveBeenCalledWith(recipient.walletAddress);
  expect(onSelect).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Chọn @angeltotam' }));
  expect(onSelect).toHaveBeenCalledTimes(1);
});
it('switches displayed and copied address when the selected network changes', () => {
  const onCopyAddress = vi.fn();
  const { rerender } = render(<RecipientDetails recipient={recipient} selectedChainId={56} onCopyAddress={onCopyAddress} />);
  rerender(<RecipientDetails recipient={recipient} selectedChainId={BTC_MAINNET} onCopyAddress={onCopyAddress} />);
  expect(screen.queryByText(recipient.walletAddress)).toBeNull();
  expect(screen.getByText(recipient.btcAddress)).toBeTruthy();
  fireEvent.click(screen.getByRole('button'));
  expect(onCopyAddress).toHaveBeenCalledWith(recipient.btcAddress);
});
it('does not substitute an EVM wallet when the BTC receiving wallet is missing', () => {
  render(<RecipientDetails recipient={{ ...recipient, btcAddress: null }} selectedChainId={BTC_MAINNET} onCopyAddress={vi.fn()} />);
  expect(screen.getByText('Chưa có ví nhận BTC cho mạng đã chọn')).toBeTruthy();
  expect(screen.queryByText(recipient.walletAddress)).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
});
it('keeps distinct addresses visible for recipients with the same name', () => {
  const other = { ...recipient, id: 'other', username: 'another', walletAddress: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd' };
  render(<><RecipientDetails recipient={recipient} selectedChainId={56} onCopyAddress={vi.fn()} /><RecipientDetails recipient={other} selectedChainId={56} onCopyAddress={vi.fn()} /></>);
  expect(screen.getByText(recipient.walletAddress)).toBeTruthy();
  expect(screen.getByText(other.walletAddress)).toBeTruthy();
  expect(screen.getByText('@another')).toBeTruthy();
});
