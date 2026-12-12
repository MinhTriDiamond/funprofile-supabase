import { expect, it } from "vitest";
import { btcSats, canonicalBtc, btcPaymentUri } from "../send";
import { BSC_MAINNET, BSC_TESTNET, BTC_MAINNET, getDisabledTokens } from "../../chainTokenMapping";
it("preserves exact satoshi and canonical decimal amounts", () => {
  expect(btcSats("0.00000001")).toBe(1n);
  expect(canonicalBtc("00.00001000")).toBe("0.00001");
  expect(btcSats("20999999.99999999")).toBe(2099999999999999n);
});
it.each(["1e-8", "0,01", "-1", "0", "1.000000001", "NaN", " 0.1", "21000001"])(
  "rejects invalid BTC %s",
  (value) => expect(() => btcSats(value)).toThrow(),
);
it("builds a mainnet URI with canonical amount and validates checksum", () => {
  expect(btcPaymentUri("1BoatSLRHtKNngkdXEeobR76b53LETtpyT", "0.00001000")).toBe(
    "bitcoin:1BoatSLRHtKNngkdXEeobR76b53LETtpyT?amount=0.00001",
  );
  expect(() => btcPaymentUri("1BoatSLRHtKNngkdXEeobR76b53LETtpyX", "0.01")).toThrow();
  expect(() => btcPaymentUri("0x0000000000000000000000000000000000000001", "0.01")).toThrow();
});
it("locks native BTC and EVM assets to their chain families", () => {
  expect(getDisabledTokens(BSC_MAINNET)).toContain("BTC");
  expect(getDisabledTokens(BSC_TESTNET)).toContain("BTC");
  expect(getDisabledTokens(BTC_MAINNET)).not.toContain("BTC");
  expect(getDisabledTokens(BTC_MAINNET)).toEqual(
    expect.arrayContaining(["BNB", "FUN", "CAMLY", "USDT", "BTCB"]),
  );
});
