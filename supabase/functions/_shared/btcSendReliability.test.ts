import {verifiedBtcParties} from './btcVerifiedParties.ts';
import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  btcSendBaseline,
  signBtcSendIntent,
  readBtcSendIntent,
  type BtcSendIntentPayload,
} from "./btcSendIntent.ts";
import { verifyBtcDonationTx } from "./btcVerifyTx.ts";
import type { BtcProviderManager, BtcRawTx } from "./btcProviderManager.ts";
const payload: BtcSendIntentPayload = {
  v: 1,
  userId: "user",
  recipientId: "recipient",
  senderAddress: "sender",
  recipientAddress: "recipient-address",
  amount: "0.0001",
  issuedAt: 1000,
  expiresAt: 100000,
  nonce: "test-nonce",
  baseline: ["ab".repeat(32)],
};
Deno.test("intent authenticates payload, rejects tampering, wrong key and expiry", async () => {
  const token = await signBtcSendIntent(payload, "synthetic-test-key");
  assertEquals(await readBtcSendIntent(token, "synthetic-test-key", 2000), payload);
  assertEquals(await readBtcSendIntent(token, "another-key", 2000), null);
  assertEquals(await readBtcSendIntent(token, "synthetic-test-key", 100000), null);
  const [data, signature] = token.split(".");
  assertEquals(
    await readBtcSendIntent(data.slice(0, -1) + "x." + signature, "synthetic-test-key", 2000),
    null,
  );
});
const tx: BtcRawTx = {
  txid: "ab".repeat(32),
  status: { confirmed: true, block_time: 2000 },
  vin: [{ prevout: { scriptpubkey_address: "sender" } }],
  vout: [{ scriptpubkey_address: "recipient-address", value: 10000 }],
};
function verify(row: BtcRawTx) {
  return verifyBtcDonationTx({
    txid: tx.txid,
    expectedAmountBtc: "0.0001",
    expectedAddresses: ["recipient-address"],
    expectedSenderAddress: "sender",
    notBefore: 1900,
    requireConfirmed: true,
    toleranceSats: 0n,
    manager: { getTransaction: () => Promise.resolve(row) } as unknown as BtcProviderManager,
  });
}
Deno.test(
  "BTC proof requires confirmation, freshness, exact satoshi and all sender inputs",
  async () => {
    assertEquals((await verify(tx)).ok, true);
    assertEquals((await verify({ ...tx, status: { confirmed: false } })).reason, "unconfirmed");
    assertEquals(
      (await verify({ ...tx, status: { confirmed: true, block_time: 1800 } })).reason,
      "stale_transaction",
    );
    assertEquals(
      (await verify({ ...tx, vin: [{ prevout: { scriptpubkey_address: "other-user" } }] })).reason,
      "sender_mismatch",
    );
    assertEquals(
      (
        await verify({
          ...tx,
          vin: [...tx.vin!, { prevout: { scriptpubkey_address: "other-user" } }],
        })
      ).reason,
      "sender_mismatch",
    );
    assertEquals(
      (await verify({ ...tx, vout: [{ scriptpubkey_address: "recipient-address", value: 9999 }] }))
        .reason,
      "amount_mismatch",
    );
  },
);

Deno.test('scanner attributes only verified same-owner inputs and recipient',async()=>{
 const resolve=async(address:string)=>({a:'sender',b:'sender',r:'receiver',other:'different'} as Record<string,string>)[address] || null;
 const vin=(...addresses:string[])=>addresses.map(address=>({prevout:{scriptpubkey_address:address}}));
 assertEquals(await verifiedBtcParties(vin('a','b'),'r',resolve),{senderId:'sender',recipientId:'receiver'});
 assertEquals(await verifiedBtcParties(vin('a','other'),'r',resolve),{senderId:null,recipientId:'receiver'});
 assertEquals(await verifiedBtcParties(vin('unknown'),'r',resolve),{senderId:null,recipientId:'receiver'});
 assertEquals(await verifiedBtcParties(vin('a'),'unknown',resolve),{senderId:'sender',recipientId:null});
});

Deno.test('send baseline is captured before payment and fails closed if both providers fail',async()=>{
 const original=globalThis.fetch;
 try {
  let calls=0;
  globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify([{txid:'ab'.repeat(32)}]),{status:200});};
  assertEquals(await btcSendBaseline('synthetic-address'),['ab'.repeat(32)]);assertEquals(calls,2);
  globalThis.fetch=async()=>new Response('unavailable',{status:503});
  await assertRejects(()=>btcSendBaseline('synthetic-address'));
 } finally {globalThis.fetch=original;}
});
