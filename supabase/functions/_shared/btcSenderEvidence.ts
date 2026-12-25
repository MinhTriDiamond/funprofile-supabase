import { btcNormalizeAddress } from "./btcAddress.ts";

/** Conservative V3 policy: a public TXID or EVM link alone proves no BTC sender. */
export function hasVerifiedPrimarySenderEvidence(opts: {
  completeInputs: boolean;
  inputAddresses: readonly string[];
  primaryAddress: string | null | undefined;
  verificationLevel: number | null | undefined;
  conflictingOwner: boolean;
}): boolean {
  const primary = btcNormalizeAddress(opts.primaryAddress);
  return opts.completeInputs === true && opts.verificationLevel === 2
    && !opts.conflictingOwner && primary.length > 0
    && opts.inputAddresses.length > 0
    && opts.inputAddresses.every((address) => btcNormalizeAddress(address) === primary);
}
