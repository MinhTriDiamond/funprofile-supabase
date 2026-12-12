import { btcNormalizeAddress } from './btcAddress.ts';
/** Fail closed: a mixed or unknown input owner cannot be credited as a sender. */
export async function verifiedBtcParties(
  inputs: Array<{prevout?: {scriptpubkey_address?: string}}>, recipient: string,
  resolve: (address: string) => Promise<string | null>,
): Promise<{senderId: string | null; recipientId: string | null}> {
  const addresses=inputs.map(input=>btcNormalizeAddress(input.prevout?.scriptpubkey_address));
  const unique=[...new Set(addresses.filter(Boolean))];
  const owners=await Promise.all(unique.map(resolve));
  const senderId=addresses.length && addresses.every(Boolean) && owners.length && owners.every(id=>id && id===owners[0]) ? owners[0] : null;
  return {senderId,recipientId:await resolve(btcNormalizeAddress(recipient))};
}
