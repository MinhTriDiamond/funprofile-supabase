import { test, expect } from "bun:test";
import { hasVerifiedPrimarySenderEvidence as verify } from "./btcSenderEvidence.ts";
const a = "bc1qexample", b = "bc1qother";
const base = { completeInputs: true, inputAddresses: [a, a], primaryAddress: a, verificationLevel: 2, conflictingOwner: false };
const cases: [string, Partial<Parameters<typeof verify>[0]>, boolean][] = [
  ["verified all inputs", {}, true],
  ["EVM only", { verificationLevel: 1 }, false],
  ["unknown proof", { verificationLevel: null }, false],
  ["mixed inputs", { inputAddresses: [a, b] }, false],
  ["unrelated input", { inputAddresses: [b] }, false],
  ["incomplete prevout", { completeInputs: false }, false],
  ["no inputs", { inputAddresses: [] }, false],
  ["other owner", { conflictingOwner: true }, false],
  ["no primary", { primaryAddress: null }, false],
  ["normalized bech32", { inputAddresses: [a.toUpperCase()] }, true],
  ["base58 case sensitive", { primaryAddress: "1AbC", inputAddresses: ["1abc"] }, false],
];
for (const [name, over, want] of cases) test(name, () => expect(verify({ ...base, ...over })).toBe(want));
