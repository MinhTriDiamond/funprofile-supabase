import type { Config, Connector } from 'wagmi';

export const WALLET_NOT_READY_MESSAGE = 'Kết nối ví chưa sẵn sàng. Hãy chờ ví kết nối xong hoặc kết nối lại, rồi xác nhận quà lần nữa.';

/** Persisted connectors only contain metadata until Wagmi finishes reconnecting. */
export function getReadyWalletConnector(config: Config, expectedAddress: string): Connector {
  const { status, current, connections } = config.state;
  const connection = current ? connections.get(current) : undefined;
  const connector = connection?.connector;
  if (status !== 'connected' || !connector ||
    typeof connector.getChainId !== 'function' ||
    typeof connector.getAccounts !== 'function' ||
    typeof connector.getProvider !== 'function') {
    throw new Error(WALLET_NOT_READY_MESSAGE);
  }
  if (!connection.accounts.some(address => address.toLowerCase() === expectedAddress.toLowerCase())) {
    throw new Error('Tài khoản ví đã thay đổi. Vui lòng kiểm tra lại tài khoản trước khi xác nhận quà.');
  }
  return connector;
}
