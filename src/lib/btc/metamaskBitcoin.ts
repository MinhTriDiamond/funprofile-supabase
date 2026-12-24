/**
 * Ví Bitcoin của MetaMask (vòng #23): kết nối, ký xác thực và gửi quà.
 *
 * MetaMask (bản tiện ích trình duyệt máy tính) không có màn hình ký tay,
 * nhưng đăng ký vào trang web theo chuẩn Wallet Standard với các tính năng
 * `bitcoin:connect`, `bitcoin:signMessage` và provider `sats-connect:` để
 * gửi giao dịch. Module này tự thực hiện giao thức khám phá ví của Wallet
 * Standard bằng sự kiện cửa sổ, KHÔNG thêm thư viện mới:
 *
 *  - Ví phát sự kiện `wallet-standard:register-wallet`, trong đó `detail`
 *    là một hàm callback nhận `{ register }` của ứng dụng.
 *  - Ứng dụng phát sự kiện `wallet-standard:app-ready`, trong đó `detail`
 *    là `{ register }`; ví đang chờ sẽ gọi `register(wallet)`.
 *  - `register(...wallets)` trả về hàm hủy đăng ký.
 *
 * Đây đúng là cơ chế `@wallet-standard/app` (`getWallets`) dùng. Luôn phát
 * `app-ready` kèm `detail.register` thật; phát sự kiện trống sẽ làm các ví
 * đang lắng nghe bị lỗi.
 *
 * Chữ ký trả về là BIP-322 (MetaMask chỉ tạo định dạng này cho địa chỉ
 * Native SegWit `bc1q...`). Chuỗi chữ ký được giữ nguyên, kể cả tiền tố
 * `smp` nếu ví có gắn; phía máy chủ (btc-ownership-verify) chịu trách
 * nhiệm hiểu các định dạng.
 */

/** Tài khoản ví theo Wallet Standard (chỉ khai báo phần mình dùng). */
export interface BitcoinWalletAccount {
  address: string;
  publicKey?: Uint8Array;
  chains?: readonly string[];
  features?: readonly string[];
  label?: string;
}

/** Ví Wallet Standard tối thiểu mà module này cần. */
export interface WalletLike {
  name: string;
  icon?: string;
  chains?: readonly string[];
  features: Record<string, unknown>;
  accounts?: readonly BitcoinWalletAccount[];
}

export type MetaMaskBitcoinErrorCode =
  | 'not_found'
  | 'rejected'
  | 'no_account'
  | 'connect_failed'
  | 'sign_failed'
  | 'evm_not_found'
  | 'evm_rejected'
  | 'evm_sign_failed'
  | 'evm_account_mismatch'
  | 'evm_account_changed';

/** Lỗi có mã rõ ràng, kèm thông điệp tiếng Việt để hiển thị cho người dùng. */
export class MetaMaskBitcoinError extends Error {
  readonly code: MetaMaskBitcoinErrorCode;
  readonly detail?: string;

  constructor(code: MetaMaskBitcoinErrorCode, message: string, detail?: string) {
    super(message);
    this.name = 'MetaMaskBitcoinError';
    this.code = code;
    this.detail = detail;
  }
}

function errorDetail(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null) {
    const record = error as Record<string, unknown>;
    const inner = record.error as Record<string, unknown> | undefined;
    const msg = record.message ?? inner?.message;
    const code = record.code ?? inner?.code;
    if (typeof msg === 'string') return code !== undefined ? `${msg} (code ${String(code)})` : msg;
    try { return JSON.stringify(error).slice(0, 300); } catch { return String(error); }
  }
  return String(error);
}

export interface ConnectedBitcoinWallet {
  wallet: WalletLike;
  walletName: string;
  account: BitcoinWalletAccount;
  address: string;
  /** Mọi tài khoản Bitcoin ví đã cấp quyền, khử trùng lặp (vòng #30).
   *  Nhiều hơn một thì giao diện phải cho người dùng chọn, không tự lấy
   *  tài khoản đầu tiên. Tài khoản Bitcoin và tài khoản EVM ký xác nhận
   *  không cần cùng một tài khoản MetaMask. */
  accounts: BitcoinWalletAccount[];
}

interface BitcoinConnectFeature {
  connect: (input?: {
    purposes?: readonly string[];
    silent?: boolean;
  }) => Promise<{ accounts: readonly BitcoinWalletAccount[] }>;
}

interface BitcoinSignMessageFeature {
  // Chuẩn Wallet Standard: message là Uint8Array, kết quả là mảng output
  // [{ signedMessage, signature }] (MetaMask trả đúng dạng này).
  signMessage: (input: {
    account: BitcoinWalletAccount;
    message: Uint8Array;
  }) => Promise<unknown>;
}

type RegisterWallets = (...wallets: WalletLike[]) => () => void;

// ── Sổ đăng ký ví (dùng chung cho mọi lần khám phá trong trang) ──

const registeredWallets = new Set<WalletLike>();
const registrationWaiters = new Set<() => void>();
let discoveryInstalled = false;

function isWalletLike(value: unknown): value is WalletLike {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as { name?: unknown; features?: unknown };
  return (
    typeof candidate.name === 'string' &&
    typeof candidate.features === 'object' &&
    candidate.features !== null
  );
}

const registerWallets: RegisterWallets = (...wallets) => {
  const fresh = wallets.filter(
    (wallet) => isWalletLike(wallet) && !registeredWallets.has(wallet),
  );
  fresh.forEach((wallet) => registeredWallets.add(wallet));
  if (fresh.length > 0) {
    registrationWaiters.forEach((notify) => {
      try {
        notify();
      } catch {
        // Một nơi chờ bị lỗi không được chặn các nơi chờ còn lại.
      }
    });
  }
  return () => {
    fresh.forEach((wallet) => registeredWallets.delete(wallet));
  };
};

function ensureDiscoveryInstalled(): void {
  if (discoveryInstalled || typeof window === 'undefined') return;
  discoveryInstalled = true;
  const api = Object.freeze({ register: registerWallets });
  try {
    window.addEventListener('wallet-standard:register-wallet', (event) => {
      const callback = (event as CustomEvent<unknown>).detail;
      if (typeof callback === 'function') {
        try {
          (callback as (apiArg: typeof api) => void)(api);
        } catch {
          // Ví đăng ký lỗi thì bỏ qua, không làm hỏng trang.
        }
      }
    });
  } catch {
    // Môi trường không hỗ trợ sự kiện cửa sổ: khám phá sẽ trả về rỗng.
  }
  try {
    window.dispatchEvent(
      new CustomEvent('wallet-standard:app-ready', {
        detail: api,
        bubbles: false,
        cancelable: false,
        composed: false,
      }),
    );
  } catch {
    // Như trên: bỏ qua, phần chờ theo thời gian sẽ kết thúc khám phá.
  }
}

function hasBitcoinConnect(wallet: WalletLike): boolean {
  const feature = wallet.features['bitcoin:connect'] as
    | Partial<BitcoinConnectFeature>
    | undefined;
  return typeof feature?.connect === 'function';
}

function isMetaMask(wallet: WalletLike): boolean {
  return wallet.name.toLowerCase().includes('metamask');
}

/**
 * Chờ ví đăng ký thêm, tối đa timeoutMs, nhưng kết thúc sớm ngay khi điều
 * kiện isSatisfied đúng. Ví đã cài thường đăng ký đồng bộ ngay khi ứng dụng
 * phát `app-ready`; khoảng chờ này để bắt ví đăng ký muộn.
 */
function waitForRegistration(
  timeoutMs: number,
  isSatisfied: () => boolean,
): Promise<void> {
  if (typeof window === 'undefined' || timeoutMs <= 0 || isSatisfied()) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      registrationWaiters.delete(onRegister);
      window.clearTimeout(timer);
      resolve();
    };
    const onRegister = () => {
      if (isSatisfied()) finish();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    registrationWaiters.add(onRegister);
  });
}

/**
 * Khám phá các ví Bitcoin theo Wallet Standard.
 *
 * Trả về sớm ngay khi thấy MetaMask, nếu không chờ hết timeoutMs để bắt ví
 * đăng ký muộn.
 */
export async function discoverBitcoinWallets(
  timeoutMs = 1200,
): Promise<WalletLike[]> {
  ensureDiscoveryInstalled();
  const collect = () =>
    [...registeredWallets].filter(hasBitcoinConnect);

  if (typeof window === 'undefined') {
    return [];
  }

  await waitForRegistration(timeoutMs, () => collect().some(isMetaMask));
  return collect();
}

function isUserRejection(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as { code?: unknown; name?: unknown; message?: unknown };
  if (candidate.code === 4001) return true;
  const text = `${String(candidate.name ?? '')} ${String(candidate.message ?? '')}`;
  return /reject|denied|declin|cancel|user.*(refus|abort)/i.test(text);
}

/** Khử trùng lặp tài khoản theo địa chỉ chuẩn hoá, giữ thứ tự ví trả về. */
export function dedupeBitcoinAccounts(
  accounts: readonly BitcoinWalletAccount[] | undefined,
): BitcoinWalletAccount[] {
  const seen = new Set<string>();
  const out: BitcoinWalletAccount[] = [];
  for (const account of accounts ?? []) {
    const address = typeof account?.address === 'string' ? account.address.trim() : '';
    if (!address) continue;
    const key = address.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...account, address });
  }
  return out;
}

/**
 * Chọn tài khoản EVM ký xác nhận: khớp đúng địa chỉ ví trên hồ sơ, không
 * theo thứ tự danh sách. Không có địa chỉ hồ sơ thì lấy tài khoản đầu tiên
 * ví trả về (đường gợi ý điền ví, người dùng xác nhận rõ ràng ở giao diện).
 * Trả null khi hồ sơ có ví mà danh sách ví cấp quyền không chứa ví đó.
 */
export function pickEvmSigner(
  accounts: readonly string[],
  profileEvmAddress?: string | null,
): string | null {
  const list = accounts.filter((a) => typeof a === 'string' && a.trim() !== '');
  if (list.length === 0) return null;
  const wanted = (profileEvmAddress ?? '').trim().toLowerCase();
  if (!wanted) return list[0];
  return list.find((a) => a.trim().toLowerCase() === wanted) ?? null;
}

function pickAccount(
  accounts: readonly BitcoinWalletAccount[] | undefined,
): BitcoinWalletAccount | null {
  if (!accounts || accounts.length === 0) return null;
  const withAddress = accounts.filter(
    (account) => typeof account?.address === 'string' && account.address.trim() !== '',
  );
  if (withAddress.length === 0) return null;
  // Ưu tiên địa chỉ Native SegWit bc1q (định dạng thanh toán của MetaMask).
  return (
    withAddress.find((account) => account.address.toLowerCase().startsWith('bc1q')) ??
    withAddress[0]
  );
}

/**
 * Liệt kê tên các ví Bitcoin Wallet Standard đang có trên trình duyệt,
 * chờ đủ timeoutMs để bắt ví đăng ký muộn. Dùng cho bộ chọn ví khi có
 * nhiều ví cùng lúc (MetaMask, Xverse, Leather, Unisat, OKX...).
 */
export async function listBitcoinWalletNames(
  timeoutMs = 1200,
): Promise<string[]> {
  ensureDiscoveryInstalled();
  if (typeof window === 'undefined') return [];
  await waitForRegistration(timeoutMs, () => false);
  const names = [...registeredWallets].filter(hasBitcoinConnect).map((w) => w.name);
  return [...new Set(names)];
}

/**
 * Kết nối ví Bitcoin và lấy tài khoản thanh toán (bc1q).
 * walletName: chọn đúng ví người dùng bấm trong bộ chọn; không truyền thì
 * ưu tiên MetaMask, không có MetaMask thì dùng ví đầu tiên tìm thấy.
 */
export async function connectMetaMaskBitcoin(
  walletName?: string,
): Promise<ConnectedBitcoinWallet> {
  const wallets = await discoverBitcoinWallets();
  const wallet =
    (walletName
      ? wallets.find((w) => w.name === walletName)
      : undefined) ??
    wallets.find(isMetaMask) ??
    wallets[0];
  if (!wallet) {
    throw new MetaMaskBitcoinError(
      'not_found',
      'Chưa tìm thấy MetaMask Bitcoin. Hãy cài tiện ích MetaMask trên trình duyệt máy tính, bật tài khoản Bitcoin trong MetaMask, rồi thử lại.',
    );
  }

  const feature = wallet.features['bitcoin:connect'] as BitcoinConnectFeature;
  let accounts: readonly BitcoinWalletAccount[] | undefined;
  try {
    const result: unknown = await feature.connect({ purposes: ['payment'] });
    if (Array.isArray(result)) {
      accounts = result as BitcoinWalletAccount[];
    } else if (typeof result === 'object' && result !== null) {
      accounts = (result as { accounts?: readonly BitcoinWalletAccount[] }).accounts;
    }
  } catch (error) {
    if (isUserRejection(error)) {
      throw new MetaMaskBitcoinError(
        'rejected',
        'Bạn đã hủy yêu cầu kết nối trong MetaMask. Bấm kết nối lại khi sẵn sàng nhé.',
      );
    }
    throw new MetaMaskBitcoinError(
      'connect_failed',
      'Kết nối MetaMask Bitcoin chưa thành công. Vui lòng mở MetaMask, kiểm tra tài khoản Bitcoin rồi thử lại.',
    );
  }

  const connectAccounts = dedupeBitcoinAccounts(
    accounts && accounts.length > 0 ? accounts : wallet.accounts,
  );
  const account = pickAccount(connectAccounts);
  if (!account) {
    throw new MetaMaskBitcoinError(
      'no_account',
      'MetaMask chưa có tài khoản Bitcoin. Hãy mở MetaMask, thêm tài khoản Bitcoin, rồi thử lại.',
    );
  }

  // Ưu tiên địa chỉ payment từ sats-connect getAddresses: một số bản
  // MetaMask trả địa chỉ trống qua Wallet Standard connect trong khi tài
  // khoản Bitcoin thật (có số dư, có bộ khóa) chỉ hiện qua getAddresses.
  let resolvedAccount = account;
  const provider = getSatsConnectProvider(wallet);
  if (provider) {
    try {
      const response = await provider.request('getAddresses', {
        purposes: ['payment'],
      }) as { status?: string; result?: unknown } | unknown;
      const record = (typeof response === 'object' && response !== null)
        ? response as Record<string, unknown>
        : null;
      const list = (record?.result as { addresses?: unknown[] } | undefined)?.addresses
        ?? (Array.isArray(record?.result) ? record.result as unknown[] : undefined);
      const paymentEntries = Array.isArray(list)
        ? (list.filter((item) => {
            const entry = item as Record<string, unknown>;
            return entry?.purpose === 'payment' && typeof entry?.address === 'string';
          }) as Record<string, unknown>[])
        : [];
      // Mọi địa chỉ payment ví cấp quyền đều vào bộ chọn tài khoản.
      for (const entry of paymentEntries) {
        const addr = String(entry.address).trim();
        if (addr && !connectAccounts.some((a) => a.address.toLowerCase() === addr.toLowerCase())) {
          connectAccounts.push({
            address: addr,
            label: typeof entry.label === 'string' ? entry.label : undefined,
          });
        }
      }
      const payment = paymentEntries[0];
      if (payment && typeof payment.address === 'string' && payment.address.trim() !== '') {
        const paymentAddress = payment.address.trim();
        console.info(
          '[metamaskBitcoin] connect address:', account.address,
          '| sats-connect payment address:', paymentAddress,
        );
        if (paymentAddress !== account.address.trim()) {
          resolvedAccount = { ...account, address: paymentAddress };
        }
      }
    } catch (error) {
      console.warn('[metamaskBitcoin] sats-connect getAddresses failed:', error);
    }
  }

  const allAccounts = dedupeBitcoinAccounts([
    resolvedAccount,
    ...connectAccounts,
  ]);
  return {
    wallet,
    walletName: wallet.name,
    account: resolvedAccount,
    address: resolvedAccount.address.trim(),
    accounts: allAccounts,
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Chuẩn hoá kết quả ký về chuỗi chữ ký base64.
 * Các dạng đã gặp trong hệ sinh thái Wallet Standard / sats-connect:
 * chuỗi trực tiếp, { signature: string }, { signature: Uint8Array },
 * mảng số, ArrayBuffer, và bọc thêm một lớp { result: ... }.
 */
function normalizeSignature(result: unknown, message: string): string | null {
  if (typeof result === 'string') {
    const trimmed = result.trim();
    return trimmed === '' ? null : trimmed;
  }
  if (result instanceof Uint8Array) {
    return result.length === 0 ? null : bytesToBase64(result);
  }
  if (result instanceof ArrayBuffer) {
    const bytes = new Uint8Array(result);
    return bytes.length === 0 ? null : bytesToBase64(bytes);
  }
  if (Array.isArray(result)) {
    if (result.length === 0) {
      return null;
    }
    if (result.every((item) => typeof item === 'number')) {
      return bytesToBase64(Uint8Array.from(result as number[]));
    }
    // Wallet Standard trả mảng output [{ signedMessage, signature }].
    return normalizeSignature(result[0], message);
  }
  if (typeof result === 'object' && result !== null) {
    const record = result as Record<string, unknown>;
    if ('signature' in record) {
      return normalizeSignature(record.signature, message);
    }
    if ('result' in record) {
      return normalizeSignature(record.result, message);
    }
    // Một số ví trả { signedMessage } chứa chính chữ ký; chỉ dùng khi nó
    // khác nội dung đã ký để tránh nhầm với bản sao của thông điệp.
    if ('signedMessage' in record) {
      const candidate = normalizeSignature(record.signedMessage, message);
      return candidate !== null && candidate !== message ? candidate : null;
    }
  }
  return null;
}

/**
 * Nhờ ví ký nội dung xác thực (BIP-322 với MetaMask) và trả chuỗi chữ ký
 * base64 để gửi lên máy chủ kiểm chứng.
 */
export async function signBitcoinMessage(
  wallet: WalletLike,
  account: BitcoinWalletAccount,
  message: string,
): Promise<string> {
  const failures: string[] = [];

  // Đường 1: Wallet Standard bitcoin:signMessage (message Uint8Array,
  // kết quả mảng output). MetaMask khai báo hỗ trợ đường này.
  const feature = wallet.features['bitcoin:signMessage'] as
    | Partial<BitcoinSignMessageFeature>
    | undefined;
  if (typeof feature?.signMessage === 'function') {
    try {
      const result = await feature.signMessage({
        account,
        message: new TextEncoder().encode(message),
      });
      const signature = normalizeSignature(result, message);
      if (signature) return signature;
      failures.push('wallet-standard: unrecognized result shape');
      console.warn(
        '[metamaskBitcoin] unrecognized signMessage result shape:',
        Array.isArray(result) ? `array(${result.length})` : typeof result,
        result && typeof result === 'object' ? Object.keys(result as object) : '',
      );
    } catch (error) {
      if (isUserRejection(error)) {
        throw new MetaMaskBitcoinError(
          'rejected',
          'Bạn đã hủy yêu cầu ký trong MetaMask. Bấm kết nối lại khi sẵn sàng nhé.',
        );
      }
      failures.push(`wallet-standard: ${errorDetail(error)}`);
      console.warn('[metamaskBitcoin] bitcoin:signMessage failed:', error);
    }
  } else {
    failures.push('wallet-standard: feature missing');
  }

  // Đường 2: sats-connect provider signMessage với protocol BIP322.
  const provider = getSatsConnectProvider(wallet);
  if (provider) {
    try {
      const response = await provider.request('signMessage', {
        address: account.address,
        message,
        protocol: 'BIP322',
      }) as { status?: string; result?: unknown; error?: unknown } | unknown;
      const record = (typeof response === 'object' && response !== null)
        ? response as Record<string, unknown>
        : null;
      if (record?.status === 'error') {
        throw record.error ?? new Error('sats-connect signMessage error');
      }
      const signature = normalizeSignature(record?.result ?? response, message);
      if (signature) return signature;
      failures.push('sats-connect: unrecognized result shape');
      console.warn('[metamaskBitcoin] unrecognized sats-connect signMessage result:', response);
    } catch (error) {
      if (isUserRejection(error)) {
        throw new MetaMaskBitcoinError(
          'rejected',
          'Bạn đã hủy yêu cầu ký trong MetaMask. Bấm kết nối lại khi sẵn sàng nhé.',
        );
      }
      failures.push(`sats-connect: ${errorDetail(error)}`);
      console.warn('[metamaskBitcoin] sats-connect signMessage failed:', error);
    }
  } else {
    failures.push('sats-connect: provider missing');
  }

  throw new MetaMaskBitcoinError(
    'sign_failed',
    'Ký xác thực bằng MetaMask chưa thành công. Vui lòng thử lại.',
    failures.join(' | '),
  );
}

// ── Tầng 1: ký tuyên bố bằng ví EVM (personal_sign) ──
//
// Khi ví Bitcoin không ký được (ví dụ MetaMask lỗi bộ khóa), địa chỉ lấy
// từ phiên kết nối ví Bitcoin được gắn bằng chữ ký EVM của ví trên hồ sơ.
// Máy chủ khôi phục người ký và đối chiếu ví EVM công khai của profile.

interface EthereumProvider {
  request: (args: { method: string; params?: unknown }) => Promise<unknown>;
}

export async function signEvmDeclaration(
  message: string,
  profileEvmAddress?: string | null,
): Promise<{ evmAddress: string; evmSignature: string }> {
  const ethereum = (typeof window !== 'undefined'
    ? (window as unknown as { ethereum?: EthereumProvider }).ethereum
    : undefined);
  if (!ethereum || typeof ethereum.request !== 'function') {
    throw new MetaMaskBitcoinError(
      'evm_not_found',
      'Chưa tìm thấy ví EVM trên trình duyệt này. Hãy mở MetaMask rồi thử lại nhé.',
    );
  }

  let accounts: unknown;
  try {
    accounts = await ethereum.request({ method: 'eth_requestAccounts' });
  } catch (error) {
    if (isUserRejection(error)) {
      throw new MetaMaskBitcoinError(
        'evm_rejected',
        'Bạn đã hủy yêu cầu trong MetaMask. Bấm kết nối lại khi sẵn sàng nhé.',
      );
    }
    throw new MetaMaskBitcoinError(
      'evm_sign_failed',
      'Kết nối ví EVM chưa thành công. Vui lòng thử lại.',
      errorDetail(error),
    );
  }
  const accountList = Array.isArray(accounts)
    ? accounts.filter((a): a is string => typeof a === 'string')
    : [];
  if (accountList.length === 0) {
    throw new MetaMaskBitcoinError(
      'evm_not_found',
      'MetaMask chưa có tài khoản EVM. Hãy mở MetaMask, chọn tài khoản ví trên hồ sơ rồi thử lại nhé.',
    );
  }
  // Người ký phải khớp đúng ví EVM trên hồ sơ, không lấy theo thứ tự.
  // Tài khoản Bitcoin được chọn và tài khoản EVM ký không cần cùng một
  // tài khoản MetaMask (chuẩn vòng #30, Angel GPT thống nhất).
  const evmAddress = pickEvmSigner(accountList, profileEvmAddress);
  if (!evmAddress) {
    throw new MetaMaskBitcoinError(
      'evm_account_mismatch',
      'Ví EVM trên hồ sơ chưa được MetaMask cấp quyền cho trang này. Hãy chuyển sang đúng tài khoản đó trong MetaMask, ngắt kết nối trang rồi kết nối lại, hoặc cấp quyền cho tài khoản đó rồi thử lại nhé.',
      `profile=${(profileEvmAddress ?? '').trim()} authorized=${accountList.join(',')}`,
    );
  }

  try {
    const signature = await ethereum.request({
      method: 'personal_sign',
      params: [message, evmAddress],
    });
    if (typeof signature !== 'string' || signature.trim() === '') {
      throw new Error('empty signature');
    }
    // Đổi tài khoản giữa lúc ký: kiểm tra lại quyền sau khi ký, người ký
    // không còn trong danh sách cấp quyền thì hủy, không dùng bản chụp cũ.
    try {
      const after = await ethereum.request({ method: 'eth_accounts' });
      const afterList = Array.isArray(after)
        ? after.filter((a): a is string => typeof a === 'string')
        : [];
      if (
        afterList.length > 0 &&
        !afterList.some((a) => a.toLowerCase() === evmAddress.toLowerCase())
      ) {
        throw new MetaMaskBitcoinError(
          'evm_account_changed',
          'Tài khoản MetaMask đã thay đổi trong lúc ký nên yêu cầu cũ đã hủy. Hãy kiểm tra đúng tài khoản rồi bấm kết nối lại để lấy mã xác thực mới nhé.',
        );
      }
    } catch (recheckError) {
      if (recheckError instanceof MetaMaskBitcoinError) throw recheckError;
      // Ví không trả eth_accounts thì giữ chữ ký đã có, máy chủ vẫn đối
      // chiếu người ký với ví trên hồ sơ.
    }
    return { evmAddress, evmSignature: signature };
  } catch (error) {
    if (isUserRejection(error)) {
      throw new MetaMaskBitcoinError(
        'evm_rejected',
        'Bạn đã hủy yêu cầu ký trong MetaMask. Bấm kết nối lại khi sẵn sàng nhé.',
      );
    }
    throw new MetaMaskBitcoinError(
      'evm_sign_failed',
      'Ký xác nhận bằng ví EVM chưa thành công. Vui lòng thử lại.',
      errorDetail(error),
    );
  }
}

// ── Gửi BTC bằng MetaMask qua sats-connect provider ──
//
// Cơ chế (kiểm chứng từ repo MetaMask/bitcoin-wallet-standard, README mục
// "Connecting with Sats Connect" v4): feature 'sats-connect:' phơi bày
// Bitcoin provider. Gọi trực tiếp
//   provider.request('sendTransfer', { recipients: [{ address, amount }] })
// với amount tính bằng satoshi (số nguyên). Ví tự chọn UTXO, tính phí,
// tiền thừa, ký và phát sóng; kết quả trả về { status, result: { txid } }.
// Đây là đúng đường mà sats-connect v4 Wallet.request('sendTransfer', ...)
// ủy quyền xuống provider, nên không cần thêm thư viện nào.

interface SatsConnectProvider {
  request: (method: string, params?: unknown) => Promise<unknown>;
}

export type MetaMaskSendErrorCode =
  | 'not_found'
  | 'rejected'
  | 'insufficient'
  | 'invalid_amount'
  | 'failed';

/** Lỗi gửi quà có mã rõ ràng, kèm thông điệp tiếng Việt cho người dùng. */
export class MetaMaskSendError extends Error {
  readonly code: MetaMaskSendErrorCode;

  constructor(code: MetaMaskSendErrorCode, message: string) {
    super(message);
    this.name = 'MetaMaskSendError';
    this.code = code;
  }
}

function getSatsConnectProvider(wallet: WalletLike): SatsConnectProvider | null {
  const feature = wallet.features['sats-connect:'] as
    | { provider?: SatsConnectProvider }
    | undefined;
  const provider = feature?.provider;
  return provider && typeof provider.request === 'function' ? provider : null;
}

function findMetaMaskProvider(): SatsConnectProvider | null {
  for (const wallet of registeredWallets) {
    if (!isMetaMask(wallet)) continue;
    const provider = getSatsConnectProvider(wallet);
    if (provider) return provider;
  }
  return null;
}

/**
 * Dò provider gửi của MetaMask trong sổ đăng ký chung. Trả về sớm ngay khi
 * thấy provider, nếu không chờ hết timeoutMs.
 */
async function discoverMetaMaskProvider(
  timeoutMs: number,
): Promise<SatsConnectProvider | null> {
  ensureDiscoveryInstalled();
  if (typeof window === 'undefined') return null;
  await waitForRegistration(timeoutMs, () => findMetaMaskProvider() !== null);
  return findMetaMaskProvider();
}

/** MetaMask Bitcoin (desktop) có sẵn sàng gửi không. Dò nhanh, không mở popup. */
export async function detectMetaMaskBitcoin(): Promise<boolean> {
  const provider = await discoverMetaMaskProvider(600);
  return provider !== null;
}

// ── Đổi BTC (chuỗi thập phân) sang satoshi bằng số nguyên chính xác ──

const SATS_PER_BTC = 100_000_000n;
const MAX_SATS = 21_000_000n * SATS_PER_BTC;

/**
 * "0.00001" -> 1000. Chỉ nhận dạng thập phân thường, tối đa 8 chữ số lẻ.
 * Không dùng số thực ở bất kỳ bước nào.
 */
export function btcStringToSatoshis(amountBtc: string): number {
  const trimmed = amountBtc.trim();
  const match = /^(\d+)(?:\.(\d{1,8}))?$/.exec(trimmed);
  if (!match) {
    throw new MetaMaskSendError('invalid_amount', 'Số lượng BTC không hợp lệ. Hãy kiểm tra lại số lượng rồi thử lại.');
  }
  const whole = BigInt(match[1]);
  const fraction = BigInt((match[2] ?? '').padEnd(8, '0') || '0');
  const sats = whole * SATS_PER_BTC + fraction;
  if (sats <= 0n || sats > MAX_SATS) {
    throw new MetaMaskSendError('invalid_amount', 'Số lượng BTC không hợp lệ. Hãy kiểm tra lại số lượng rồi thử lại.');
  }
  // sats <= 2,1e15 < 2^53 nên đổi sang number vẫn chính xác tuyệt đối.
  return Number(sats);
}

interface SendTransferResponse {
  status?: string;
  result?: { txid?: string; txId?: string };
  txid?: string;
  txId?: string;
  error?: { code?: number; message?: string };
}

function mapProviderError(err: unknown): MetaMaskSendError {
  const e = err as { code?: number; message?: string } | null;
  const code = typeof e?.code === 'number' ? e.code : undefined;
  const message = typeof e?.message === 'string' ? e.message : '';
  // USER_REJECTION = -32000 (sats-connect RpcErrorCode); 4001 là mã từ chối quen thuộc của MetaMask.
  if (code === -32000 || code === 4001 || /reject|denied|cancel/i.test(message)) {
    return new MetaMaskSendError('rejected', 'Bạn đã hủy yêu cầu trong MetaMask. Quà chưa được gửi, bạn có thể thử lại hoặc quét QR bên dưới.');
  }
  if (/insufficient|not enough|balance/i.test(message)) {
    return new MetaMaskSendError('insufficient', 'Số dư BTC trong MetaMask chưa đủ cho món quà này cộng phí mạng. Hãy nạp thêm BTC hoặc giảm số lượng.');
  }
  return new MetaMaskSendError('failed', 'MetaMask chưa gửi được giao dịch. Bạn có thể thử lại, hoặc quét QR / sao chép địa chỉ bên dưới để gửi bằng ví khác.');
}

/**
 * Gửi BTC bằng MetaMask. Địa chỉ nhận và số lượng lấy nguyên từ trạng thái
 * hộp tặng quà, hàm này không tự ý thay đổi.
 */
export async function sendBtcWithMetaMask(params: {
  recipientAddress: string;
  amountBtc: string;
}): Promise<{ txid: string }> {
  const amountSats = btcStringToSatoshis(params.amountBtc);
  const provider = await discoverMetaMaskProvider(1500);
  if (!provider) {
    throw new MetaMaskSendError('not_found', 'Chưa thấy MetaMask Bitcoin trên trình duyệt này. Hãy mở MetaMask bản máy tính rồi thử lại, hoặc quét QR bên dưới.');
  }

  // Kết nối tài khoản thanh toán trước (đúng trình tự README của MetaMask:
  // getAddresses rồi mới sendTransfer). Nếu bước này bị từ chối thì dừng ngay,
  // chưa có giao dịch nào được tạo.
  try {
    const connectResponse = await provider.request('getAddresses', {
      purposes: ['payment'],
      message: 'Kết nối ví Bitcoin để tặng quà trên FUN Profile',
    }) as SendTransferResponse;
    if (connectResponse?.status === 'error') {
      throw mapProviderError(connectResponse.error ?? {});
    }
  } catch (err) {
    if (err instanceof MetaMaskSendError) throw err;
    throw mapProviderError(err);
  }

  let response: SendTransferResponse;
  try {
    response = await provider.request('sendTransfer', {
      recipients: [{ address: params.recipientAddress, amount: amountSats }],
    }) as SendTransferResponse;
  } catch (err) {
    throw mapProviderError(err);
  }

  if (response?.status === 'error') {
    throw mapProviderError(response.error ?? {});
  }
  const txid = response?.result?.txid ?? response?.result?.txId ?? response?.txid ?? response?.txId;
  if (!txid || typeof txid !== 'string') {
    throw new MetaMaskSendError('failed', 'MetaMask đã phản hồi nhưng chưa rõ mã giao dịch. Hãy kiểm tra lịch sử trong MetaMask trước khi gửi lại để tránh gửi trùng.');
  }
  return { txid };
}


/**
 * Liệt kê tài khoản EVM MetaMask đã cấp quyền cho trang, không ký gì.
 * Dùng cho gợi ý điền ví EVM khi hồ sơ chưa có ví: giao diện hiện địa chỉ,
 * người dùng xác nhận rõ ràng mới ghi, không bao giờ tự ghi đè.
 */
export async function listAuthorizedEvmAccounts(): Promise<string[]> {
  const ethereum = (typeof window !== 'undefined'
    ? (window as unknown as { ethereum?: EthereumProvider }).ethereum
    : undefined);
  if (!ethereum || typeof ethereum.request !== 'function') return [];
  try {
    const accounts = await ethereum.request({ method: 'eth_requestAccounts' });
    return Array.isArray(accounts)
      ? accounts.filter((a): a is string => typeof a === 'string' && a.trim() !== '')
      : [];
  } catch {
    return [];
  }
}
