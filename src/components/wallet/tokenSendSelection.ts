import type { TokenBalance } from '@/hooks/useTokenBalances';
import { SUPPORTED_TOKENS, type TokenOption } from '@/components/donations/TokenSelector';
import { BSC_MAINNET, BSC_TESTNET, getTokenAddress } from '@/lib/chainTokenMapping';

export interface TokenSendSelection { token: TokenOption; chainId: number }

export function getTokenSendSelection(token: TokenBalance, chainId: number): TokenSendSelection | null {
  if (chainId !== BSC_MAINNET && chainId !== BSC_TESTNET) return null;
  const address = token.contractAddress?.toLowerCase() || null;
  if (token.isCustomToken) {
    if (chainId !== BSC_MAINNET || !address) return null;
    return { chainId, token: { symbol: token.symbol, name: token.name, address, decimals: token.decimals, logo: token.icon, color: 'from-primary to-primary/80', isCustom: true } };
  }
  const known = SUPPORTED_TOKENS.find(option => option.symbol === token.symbol);
  const mappedAddress = getTokenAddress(token.symbol, chainId);
  if (!known || mappedAddress === undefined || (address && address !== mappedAddress?.toLowerCase())) return null;
  return { chainId, token: { ...known, address: mappedAddress?.toLowerCase() || null } };
}
