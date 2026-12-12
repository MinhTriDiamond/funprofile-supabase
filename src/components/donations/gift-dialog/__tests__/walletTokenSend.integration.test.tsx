/** @vitest-environment jsdom */
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
const m = vi.hoisted(() => ({
  form: null as any, confirm: null as any,
  recipients: [] as any[], tokens: [] as any[],
  send: vi.fn(), invoke: vi.fn(), pending: vi.fn(),
  reset: vi.fn(), refetch: vi.fn(),
  polling: { status: "idle", txid: null, confirmed: false, stop: vi.fn() } as any,
  client: { getGasPrice: vi.fn(async () => 1n), waitForTransactionReceipt: vi.fn(async () => ({ status: 'success' })) },
}));
vi.mock('@/i18n/LanguageContext', () => ({ useLanguage: () => ({ t: (key: string) => key, tDynamic: (v: any) => v.vi }) }));
vi.mock('wagmi', () => ({ useAccount: () => ({ address: '0x1234567890123456789012345678901234567890', isConnected: true }), useChainId: () => 56, useSwitchChain: () => ({}), usePublicClient: () => m.client, useConnect: () => ({}), useBalance: () => ({ data: { formatted: '100' }, refetch: m.refetch }), useReadContract: () => ({ data: 100000000000000000000n, refetch: m.refetch }) }));
vi.mock('@rainbow-me/rainbowkit', () => ({ useConnectModal: () => ({}) }));
vi.mock('@/hooks/useSendToken', () => ({ useSendToken: () => ({ sendToken: m.send, txStep: 'idle', isPending: false, resetState: m.reset }) }));
vi.mock('@/hooks/useDisperseSend', () => ({ useDisperseSend: () => ({}) }));
vi.mock('@/hooks/useAutoChainSwitch', () => ({ useAutoChainSwitch: () => {} }));
vi.mock('@/hooks/useLinkedWallet', () => ({ useLinkedWallet: () => ({}) }));
vi.mock('@/hooks/useCurrentUser', () => ({ useCurrentUser: () => ({ userId: 'sender' }) }));
vi.mock('@/contexts/ActiveAccountContext', () => ({ useActiveAccount: () => ({}) }));
vi.mock('@/hooks/useTokenBalances', () => ({ useTokenBalances: () => ({ tokens: m.tokens, prices: {} }) }));
vi.mock('@/hooks/useWalletBalanceRefresh', () => ({ walletBalanceQuery: () => ({}), useWalletBalanceRefresh: () => {} }));
vi.mock('@/hooks/useBtcBalance', () => ({ useBtcBalance: () => ({ balance: 0 }) }));
vi.mock('@/hooks/useBtcManualConfirmFlag', () => ({ useBtcManualConfirmFlag: () => ({}), BTC_MANUAL_CONFIRM_LOCK_MESSAGE: '' }));
vi.mock('@/hooks/useBtcTransactionPolling', () => ({ useBtcTransactionPolling: () => m.polling }));
vi.mock('@/contexts/GiftTransactionContext', () => ({ useGiftTransaction: () => ({ current: null, dismiss: vi.fn() }) }));
vi.mock('@/lib/queryClient', () => ({ queryClient: { invalidateQueries: async () => {} } }));
vi.mock('@/lib/minSendValidation', () => ({ validateMinSendValue: () => ({ valid: true }) }));
vi.mock('@/utils/pendingDonation', () => ({ rememberPendingDonation: m.pending }));
vi.mock('@/utils/pendingGiftIntent', () => ({ readPendingGiftIntent: () => null, clearPendingGiftIntent: () => {}, rememberPendingGiftIntent: () => {} }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: m.invoke }, auth: { getSession: async () => ({ data: { session: { user: { id: 'sender' } } } }) }, from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: null }) }) }) }) } }));
vi.mock('../useRecipientSearch', () => ({ useRecipientSearch: () => ({ resolvedRecipients: m.recipients, resetSearch: m.reset,
    handleClearAll: vi.fn(),
    handleBulkAdd: vi.fn(),
  }),
}));
vi.mock('../GiftFormStep', () => ({ GiftFormStep: (props: any) => { m.form = props; return (
      <><button onClick={() => props.onAmountChange('1')}>Amount</button><button onClick={props.onGoToConfirm}>Next</button></>
    );
  },
}));
vi.mock('../GiftConfirmStep', () => ({ GiftConfirmStep: (props: any) => { m.confirm = props; return (
      <button disabled={props.isSendDisabled} onClick={props.onSend}>Send</button>
    );
  },
}));
vi.mock('@/components/wallet/MobileWalletConnectSheet', () => ({ MobileWalletConnectSheet: () => null }));
vi.mock('@/components/donations/DonationSuccessCard', () => ({ DonationSuccessCard: () => <div>Gift card</div> }));
import { UnifiedGiftSendDialog } from '../../UnifiedGiftSendDialog';
const token = { symbol: 'BNB', name: 'Custom BNB', address: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd', decimals: 6, logo: '', color: '', isCustom: true };
beforeEach(() => {
  m.polling = { status: "idle", txid: null, confirmed: false, stop: vi.fn() };
  const storage = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value), removeItem: (key: string) => storage.delete(key) }); });
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
it('opens the chosen custom contract, sends to the exact external address, and never records a FUN.Rich gift', async () => {
  const address = '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd';
  m.recipients = [{ id: `external:${address}`, username: '', displayName: 'Ví ngoài FUN.Rich', walletAddress: address, avatarUrl: null, isExternal: true }];
  m.send.mockResolvedValue('0xtesthash');
  render(<UnifiedGiftSendDialog isOpen onClose={() => {}} mode="wallet" initialAsset={{ token, chainId: 56 }} />);
  await waitFor(() => expect(m.form.selectedToken.address).toBe(token.address));
  expect(m.form.selectedToken.isCustom).toBe(true);
  fireEvent.click(screen.getByText('Amount')); fireEvent.click(screen.getByText('Next')); fireEvent.click(screen.getByText('Send'));
  await waitFor(() => expect(m.send).toHaveBeenCalled());
  expect(m.send.mock.calls[0][0]).toMatchObject({ recipient: address, amount: '1', targetChainId: 56, token: { address: token.address, decimals: 6 } });
  await waitFor(() => expect(screen.getByText('Đã gửi giao dịch lên mạng')).toBeTruthy());
  expect(m.pending).not.toHaveBeenCalled(); expect(m.invoke).not.toHaveBeenCalled();
  expect(screen.queryByText('Gift card')).toBeNull();
});
it('records a normal FUN.Rich recipient through the existing gift flow', async () => {
  m.recipients = [{ id: 'receiver', username: 'receiver', displayName: 'Receiver', walletAddress: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd', avatarUrl: null }];
  m.send.mockResolvedValue('0xtesthash'); m.invoke.mockResolvedValue({ data: { donation: { id: 'gift' } }, error: null });
  render(<UnifiedGiftSendDialog isOpen onClose={() => {}} mode="wallet" initialAsset={{ token: { ...token, symbol: 'BNB', address: null, decimals: 18, isCustom: false }, chainId: 56 }} />);
  fireEvent.click(screen.getByText('Amount')); fireEvent.click(screen.getByText('Next')); fireEvent.click(screen.getByText('Send'));
  await waitFor(() => expect(m.invoke).toHaveBeenCalledWith('record-donation', expect.objectContaining({ body: expect.objectContaining({ recipient_id: 'receiver' }) })));
  expect(m.pending).toHaveBeenCalled();
});

const btc = { symbol: "BTC", name: "Bitcoin", address: null, decimals: 8, logo: "", color: "" };
const btcRecipient = {
  id: "receiver",
  username: "receiver",
  walletAddress: null,
  btcAddress: "1BoatSLRHtKNngkdXEeobR76b53LETtpyT",
};
const prepared = {
  ownerId: "sender",
  token: "signed-intent",
  amount: "1",
  recipientId: "receiver",
  recipientAddress: btcRecipient.btcAddress,
  senderAddress: "1BitcoinEaterAddressDontSendf59kuE",
  issuedAt: Date.now(),
  expiresAt: Date.now() + 86400000,
  baseline: [],
};
it("BTC never uses the EVM send hook and does not celebrate until confirmed and recording succeeds", async () => {
  m.recipients = [btcRecipient];
  m.invoke.mockResolvedValueOnce({ data: prepared, error: null });
  const view = render(
    <UnifiedGiftSendDialog mode="wallet" isOpen onClose={() => {}} initialAsset={{ token: btc, chainId: 0 }} />,
  );
  fireEvent.click(screen.getByText('Amount'));
  fireEvent.click(screen.getByText('Next'));
  fireEvent.click(screen.getByText('Send'));
  await waitFor(() =>
    expect(m.invoke).toHaveBeenCalledWith(
      "record-donation",
      expect.objectContaining({
        body: { action: "prepare_btc_send", recipient_id: "receiver", amount: "1" },
      }),
    ),
  );
  await waitFor(() =>
    expect(localStorage.getItem("btc_send_intent:sender")).toContain("signed-intent"),
  );
  expect(m.send).not.toHaveBeenCalled();
  expect(screen.queryByText('Gift card')).toBeNull();
  m.polling = { ...m.polling, status: "polling", txid: "ab".repeat(32), confirmed: false };
  view.rerender(
    <UnifiedGiftSendDialog mode="wallet" isOpen onClose={() => {}} initialAsset={{ token: btc, chainId: 0 }} />,
  );
  expect(m.invoke).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Gift card')).toBeNull();
  m.invoke.mockResolvedValueOnce({ data: null, error: new Error("offline") });
  m.polling = { ...m.polling, status: "found", confirmed: true };
  view.rerender(
    <UnifiedGiftSendDialog mode="wallet" isOpen onClose={() => {}} initialAsset={{ token: btc, chainId: 0 }} />,
  );
  await waitFor(() =>
    expect(
      screen.getByText(/BTC đã có xác nhận trên mạng nhưng chưa ghi nhận được quà/),
    ).toBeTruthy(),
  );
  expect(screen.queryByText('Gift card')).toBeNull();
  m.invoke.mockResolvedValueOnce({ data: { donation: { id: "btc-gift" } }, error: null });
  fireEvent.click(screen.getByText("Thử ghi nhận lại (không gửi BTC)"));
  await waitFor(() => expect(screen.getByText("Gift card")).toBeTruthy());
  expect(m.send).not.toHaveBeenCalled();
  expect(m.invoke.mock.calls[2][1].body).toMatchObject({
    btc_intent: "signed-intent",
    chain_id: 0,
    token_symbol: "BTC",
    amount: "1",
  });
});
it("BTC refuses multiple recipients and invalid satoshi precision before opening a wallet", () => {
  m.recipients = [btcRecipient, { ...btcRecipient, id: "second" }];
  render(
    <UnifiedGiftSendDialog mode="wallet" isOpen onClose={() => {}} initialAsset={{ token: btc, chainId: 0 }} />,
  );
  fireEvent.click(screen.getByText('Amount'));
  expect(m.form.canProceedToConfirm).toBe(false);
  fireEvent.click(screen.getByText('Next'));
  expect(m.invoke).not.toHaveBeenCalled();
});
it("restores an existing BTC request for monitoring without preparing or sending again", async () => {
  m.recipients = [btcRecipient];
  localStorage.setItem(
    "btc_send_intent:sender",
    JSON.stringify({ ...prepared, recipient: btcRecipient }),
  );
  render(
    <UnifiedGiftSendDialog mode="wallet" isOpen onClose={() => {}} initialAsset={{ token: btc, chainId: 0 }} />,
  );
  await waitFor(() => expect(m.confirm.btcBip21Url).toContain("bitcoin:1Boat"));
  expect(m.invoke).not.toHaveBeenCalled();
  expect(m.send).not.toHaveBeenCalled();
});
