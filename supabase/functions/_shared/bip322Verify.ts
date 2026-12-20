/**
 * bip322Verify — bộ xác thực chữ ký BIP-322 tự viết (thay npm:bip322-js).
 *
 * Lý do tự viết: bip322-js@4.0.0 + bitcoinjs-lib 7.x ném lỗi "Need a Utxo input item for
 * input #0" trên MỌI chữ ký, khiến xác thực sở hữu địa chỉ BTC chưa từng thành công trên
 * production. File này triển khai trực tiếp theo đặc tả BIP-322, chỉ dùng 2 thư viện mật mã
 * thuần JS đã được kiểm chứng rộng rãi (@noble/curves, @noble/hashes), ghim đúng phiên bản.
 *
 * Hỗ trợ:
 *   - BIP-322 "simple" (tiền tố "smp" hoặc không tiền tố): P2WPKH (bc1q...), P2TR key-path
 *     (bc1p...), P2SH-P2WPKH (3...).
 *   - BIP-322 "full" (tiền tố "ful"): cùng các loại địa chỉ trên + P2PKH (1...).
 *   - Legacy (BIP-137, 65 byte recoverable): P2PKH (1...), P2SH-P2WPKH (3...), P2WPKH (bc1q...)
 *     — tương thích ví cũ. Vẫn chứng minh sở hữu khóa riêng của đúng địa chỉ đó.
 *   - Chữ ký dán kèm khoảng trắng/xuống dòng: tự loại bỏ trước khi giải mã base64.
 *
 * KHÔNG hỗ trợ: P2WSH/multisig, Taproot script-path, "pof" (proof of funds) — trả false.
 *
 * Hàm đồng bộ (sync), KHÔNG bao giờ ném lỗi: mọi đầu vào sai định dạng đều trả false.
 */
import { secp256k1, schnorr } from "npm:@noble/curves@1.9.1/secp256k1";
import { sha256 } from "npm:@noble/hashes@1.8.0/sha256";
import { ripemd160 } from "npm:@noble/hashes@1.8.0/ripemd160";

// ---------------------------------------------------------------------------
// Tiện ích byte
// ---------------------------------------------------------------------------

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function u32le(n: number): Uint8Array {
  return new Uint8Array([n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff]);
}

function u64leZero(): Uint8Array {
  return new Uint8Array(8);
}

function varint(n: number): Uint8Array {
  if (n < 0xfd) return new Uint8Array([n]);
  if (n <= 0xffff) return new Uint8Array([0xfd, n & 0xff, (n >>> 8) & 0xff]);
  return concatBytes(new Uint8Array([0xfe]), u32le(n));
}

function sha256d(data: Uint8Array): Uint8Array {
  return sha256(sha256(data));
}

function hash160(data: Uint8Array): Uint8Array {
  return ripemd160(sha256(data));
}

function taggedHash(tag: string, msg: Uint8Array): Uint8Array {
  const tagHash = sha256(new TextEncoder().encode(tag));
  return sha256(concatBytes(tagHash, tagHash, msg));
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

// ---------------------------------------------------------------------------
// Base64 (chịu được khoảng trắng, thiếu padding) — trả null nếu sai định dạng
// ---------------------------------------------------------------------------

function base64Decode(input: string): Uint8Array | null {
  let s = input.replace(/\s+/g, "");
  if (s.length === 0 || s.length > 8192) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return null;
  while (s.length % 4 !== 0) s += "=";
  try {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Base58Check decode (địa chỉ 1... / 3...)
// ---------------------------------------------------------------------------

const B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function base58CheckDecode(address: string): { version: number; hash: Uint8Array } | null {
  if (address.length < 26 || address.length > 35) return null;
  // Đếm số '1' ở đầu (byte 0x00 ở đầu).
  let zeros = 0;
  while (zeros < address.length && address[zeros] === "1") zeros++;
  // Giải mã base58 bằng số nguyên lớn.
  let num = 0n;
  for (const ch of address) {
    const idx = B58_ALPHABET.indexOf(ch);
    if (idx === -1) return null;
    num = num * 58n + BigInt(idx);
  }
  const body: number[] = [];
  while (num > 0n) {
    body.unshift(Number(num & 0xffn));
    num >>= 8n;
  }
  const decoded = new Uint8Array(zeros + body.length);
  decoded.set(body, zeros);
  if (decoded.length !== 25) return null; // 1 version + 20 hash + 4 checksum
  const payload = decoded.slice(0, 21);
  const checksum = decoded.slice(21);
  if (!bytesEqual(sha256d(payload).slice(0, 4), checksum)) return null;
  return { version: payload[0], hash: payload.slice(1) };
}

function base58CheckEncode(version: number, hash: Uint8Array): string {
  const payload = concatBytes(new Uint8Array([version]), hash);
  const full = concatBytes(payload, sha256d(payload).slice(0, 4));
  let zeros = 0;
  while (zeros < full.length && full[zeros] === 0) zeros++;
  let num = 0n;
  for (const b of full) num = (num << 8n) | BigInt(b);
  let encoded = "";
  while (num > 0n) {
    encoded = B58_ALPHABET[Number(num % 58n)] + encoded;
    num /= 58n;
  }
  return "1".repeat(zeros) + encoded;
}

// ---------------------------------------------------------------------------
// Bech32 / Bech32m decode (địa chỉ bc1q... / bc1p...) — tự viết theo BIP-173/BIP-350
// ---------------------------------------------------------------------------

const BECH32_CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";

function bech32Polymod(values: number[]): number {
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) {
      if ((top >>> i) & 1) chk ^= GEN[i];
    }
  }
  return chk >>> 0;
}

function convertBits(data: number[], fromBits: number, toBits: number, pad: boolean): number[] | null {
  let acc = 0;
  let bits = 0;
  const out: number[] = [];
  const maxv = (1 << toBits) - 1;
  for (const value of data) {
    if (value < 0 || value >> fromBits !== 0) return null;
    acc = (acc << fromBits) | value;
    bits += fromBits;
    while (bits >= toBits) {
      bits -= toBits;
      out.push((acc >>> bits) & maxv);
    }
  }
  if (pad) {
    if (bits > 0) out.push((acc << (toBits - bits)) & maxv);
  } else if (bits >= fromBits || ((acc << (toBits - bits)) & maxv) !== 0) {
    return null;
  }
  return out;
}

function bech32Decode(address: string): { witver: number; program: Uint8Array } | null {
  const lower = address.toLowerCase();
  if (address !== lower && address !== address.toUpperCase()) return null; // mixed case cấm
  if (!lower.startsWith("bc1") || lower.length < 14 || lower.length > 90) return null;
  const dataPart = lower.slice(3);
  const values: number[] = [];
  for (const ch of dataPart) {
    const idx = BECH32_CHARSET.indexOf(ch);
    if (idx === -1) return null;
    values.push(idx);
  }
  if (values.length < 6) return null;
  // hrpExpand("bc") = [3, 3, 0, 2, 3] theo BIP-173 (hrp[i]>>5, 0, hrp[i]&31).
  const polymod = bech32Polymod([3, 3, 0, 2, 3, ...values]);
  const witver = values[0];
  // BIP-350: witness v0 dùng bech32 (hằng số 1), v1+ dùng bech32m (0x2bc830a3).
  if (witver === 0 && polymod !== 1) return null;
  if (witver !== 0 && polymod !== 0x2bc830a3) return null;
  const programWords = values.slice(1, -6);
  const programBytes = convertBits(programWords, 5, 8, false);
  if (!programBytes) return null;
  const program = new Uint8Array(programBytes);
  if (program.length < 2 || program.length > 40) return null;
  if (witver === 0 && program.length !== 20 && program.length !== 32) return null;
  return { witver, program };
}

function bech32Encode(witver: number, program: Uint8Array): string {
  const words = [witver, ...(convertBits(Array.from(program), 8, 5, true) ?? [])];
  const constant = witver === 0 ? 1 : 0x2bc830a3;
  const polymod = bech32Polymod([3, 3, 0, 2, 3, ...words, 0, 0, 0, 0, 0, 0]) ^ constant;
  const checksum: number[] = [];
  for (let i = 0; i < 6; i++) checksum.push((polymod >>> (5 * (5 - i))) & 31);
  return "bc1" + [...words, ...checksum].map((w) => BECH32_CHARSET[w]).join("");
}

// ---------------------------------------------------------------------------
// Phân loại địa chỉ → scriptPubKey + thông tin cần cho verify
// ---------------------------------------------------------------------------

type AddressInfo =
  | { type: "p2wpkh"; program: Uint8Array; scriptPubKey: Uint8Array }
  | { type: "p2tr"; program: Uint8Array; scriptPubKey: Uint8Array }
  | { type: "p2sh-p2wpkh"; hash: Uint8Array; scriptPubKey: Uint8Array }
  | { type: "p2pkh"; hash: Uint8Array; scriptPubKey: Uint8Array };

function parseAddress(address: string): AddressInfo | null {
  const trimmed = address.trim();
  if (/^bc1/i.test(trimmed)) {
    const decoded = bech32Decode(trimmed);
    if (!decoded) return null;
    const { witver, program } = decoded;
    if (witver === 0 && program.length === 20) {
      return {
        type: "p2wpkh",
        program,
        scriptPubKey: concatBytes(new Uint8Array([0x00, 0x14]), program),
      };
    }
    if (witver === 1 && program.length === 32) {
      return {
        type: "p2tr",
        program,
        scriptPubKey: concatBytes(new Uint8Array([0x51, 0x20]), program),
      };
    }
    return null; // P2WSH / witness version khác: không hỗ trợ
  }
  const b58 = base58CheckDecode(trimmed);
  if (!b58) return null;
  if (b58.version === 0x05) {
    return {
      type: "p2sh-p2wpkh",
      hash: b58.hash,
      scriptPubKey: concatBytes(new Uint8Array([0xa9, 0x14]), b58.hash, new Uint8Array([0x87])),
    };
  }
  if (b58.version === 0x00) {
    return {
      type: "p2pkh",
      hash: b58.hash,
      scriptPubKey: concatBytes(new Uint8Array([0x76, 0xa9, 0x14]), b58.hash, new Uint8Array([0x88, 0xac])),
    };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Cấu trúc BIP-322: to_spend / to_sign và sighash
// ---------------------------------------------------------------------------

/** message_hash = tagged_hash("BIP0322-signed-message", message) */
function bip322MessageHash(message: string): Uint8Array {
  return taggedHash("BIP0322-signed-message", new TextEncoder().encode(message));
}

/** Txid (thứ tự byte nội bộ) của giao dịch to_spend. */
function toSpendTxid(scriptPubKey: Uint8Array, messageHash: Uint8Array): Uint8Array {
  const scriptSig = concatBytes(new Uint8Array([0x00, 0x20]), messageHash); // OP_0 PUSH32
  const tx = concatBytes(
    u32le(0), // version 0
    varint(1), // 1 input
    new Uint8Array(32), // prevout hash = 00..00
    new Uint8Array([0xff, 0xff, 0xff, 0xff]), // prevout index
    varint(scriptSig.length),
    scriptSig,
    u32le(0), // sequence 0
    varint(1), // 1 output
    u64leZero(), // value 0
    varint(scriptPubKey.length),
    scriptPubKey,
    u32le(0), // locktime 0
  );
  return sha256d(tx);
}

const TO_SIGN_OUTPUT = concatBytes(u64leZero(), varint(1), new Uint8Array([0x6a])); // 0 sat, OP_RETURN

/** BIP-143 sighash cho input segwit v0 duy nhất của to_sign (amount = 0). */
interface TxFields {
  version: number;
  sequence: number;
  locktime: number;
}
const SIMPLE_TX_FIELDS: TxFields = { version: 0, sequence: 0, locktime: 0 };

function bip143Sighash(
  toSpendTxidBytes: Uint8Array,
  scriptCode: Uint8Array,
  fields: TxFields,
): Uint8Array {
  const outpoint = concatBytes(toSpendTxidBytes, u32le(0));
  const preimage = concatBytes(
    u32le(fields.version),
    sha256d(outpoint), // hashPrevouts
    sha256d(u32le(fields.sequence)), // hashSequence
    outpoint,
    varint(scriptCode.length),
    scriptCode,
    u64leZero(), // amount
    u32le(fields.sequence),
    sha256d(TO_SIGN_OUTPUT), // hashOutputs
    u32le(fields.locktime),
    u32le(1), // SIGHASH_ALL
  );
  return sha256d(preimage);
}

/** BIP-341 sighash key-path cho input Taproot duy nhất của to_sign (amount = 0). */
function bip341Sighash(
  toSpendTxidBytes: Uint8Array,
  spentScriptPubKey: Uint8Array,
  hashType: number,
  fields: TxFields,
): Uint8Array {
  const outpoint = concatBytes(toSpendTxidBytes, u32le(0));
  const sigMsg = concatBytes(
    new Uint8Array([0x00]), // epoch
    new Uint8Array([hashType]),
    u32le(fields.version),
    u32le(fields.locktime),
    sha256(outpoint), // sha_prevouts
    sha256(u64leZero()), // sha_amounts
    sha256(concatBytes(varint(spentScriptPubKey.length), spentScriptPubKey)), // sha_scriptpubkeys
    sha256(u32le(fields.sequence)), // sha_sequences
    sha256(TO_SIGN_OUTPUT), // sha_outputs
    new Uint8Array([0x00]), // spend_type: key-path, không annex
    u32le(0), // input_index
  );
  return taggedHash("TapSighash", sigMsg);
}

// ---------------------------------------------------------------------------
// Đọc witness stack (mã hóa consensus: varint count + từng item varint len + bytes)
// ---------------------------------------------------------------------------

function parseWitnessStack(data: Uint8Array): Uint8Array[] | null {
  let off = 0;
  const readVarint = (): number | null => {
    if (off >= data.length) return null;
    const first = data[off++];
    if (first < 0xfd) return first;
    if (first === 0xfd) {
      if (off + 2 > data.length) return null;
      const v = data[off] | (data[off + 1] << 8);
      off += 2;
      return v;
    }
    if (first === 0xfe) {
      if (off + 4 > data.length) return null;
      const v = (data[off] | (data[off + 1] << 8) | (data[off + 2] << 16) | (data[off + 3] << 24)) >>> 0;
      off += 4;
      return v;
    }
    return null; // 0xff (8 byte) không hợp lệ cho witness stack chữ ký
  };
  const count = readVarint();
  if (count === null || count > 10) return null;
  const items: Uint8Array[] = [];
  for (let i = 0; i < count; i++) {
    const len = readVarint();
    if (len === null || len > 10000 || off + len > data.length) return null;
    items.push(data.slice(off, off + len));
    off += len;
  }
  if (off !== data.length) return null; // phải tiêu thụ hết, không thừa byte
  return items;
}

// ---------------------------------------------------------------------------
// Verify theo từng loại địa chỉ, từ witness stack / scriptSig đã tách
// ---------------------------------------------------------------------------

function verifyEcdsaWitness(
  info: AddressInfo,
  message: string,
  witness: Uint8Array[],
  fields: TxFields = SIMPLE_TX_FIELDS,
): boolean {
  if (witness.length !== 2) return false;
  const [sigWithHashType, pubkey] = witness;
  if (pubkey.length !== 33 || (pubkey[0] !== 0x02 && pubkey[0] !== 0x03)) return false;
  if (sigWithHashType.length < 9) return false;
  // Chỉ chấp nhận SIGHASH_ALL (mọi ví BIP-322 đều dùng; sighash khác làm thay đổi preimage).
  if (sigWithHashType[sigWithHashType.length - 1] !== 0x01) return false;
  const derSig = sigWithHashType.slice(0, -1);

  const pubkeyHash = hash160(pubkey);
  if (info.type === "p2wpkh") {
    if (!bytesEqual(pubkeyHash, info.program)) return false;
  } else if (info.type === "p2sh-p2wpkh") {
    const redeemScript = concatBytes(new Uint8Array([0x00, 0x14]), pubkeyHash);
    if (!bytesEqual(hash160(redeemScript), info.hash)) return false;
  } else {
    return false;
  }

  const scriptCode = concatBytes(
    new Uint8Array([0x76, 0xa9, 0x14]),
    pubkeyHash,
    new Uint8Array([0x88, 0xac]),
  );
  const sighash = bip143Sighash(toSpendTxid(info.scriptPubKey, bip322MessageHash(message)), scriptCode, fields);
  try {
    const sig = secp256k1.Signature.fromDER(derSig);
    // lowS: false — chấp nhận cả chữ ký high-S (một số ví/vector chính thức dùng);
    // tính dẻo (malleability) không gây hại ở đây vì nonce challenge chỉ dùng 1 lần.
    return secp256k1.verify(sig, sighash, pubkey, { lowS: false });
  } catch {
    return false;
  }
}

function verifySchnorrWitness(
  info: AddressInfo,
  message: string,
  witness: Uint8Array[],
  fields: TxFields = SIMPLE_TX_FIELDS,
): boolean {
  if (info.type !== "p2tr" || witness.length !== 1) return false;
  const sigItem = witness[0];
  let hashType = 0x00; // SIGHASH_DEFAULT
  let sig: Uint8Array;
  if (sigItem.length === 64) {
    sig = sigItem;
  } else if (sigItem.length === 65) {
    hashType = sigItem[64];
    if (hashType !== 0x00 && hashType !== 0x01) return false; // chỉ DEFAULT / ALL
    sig = sigItem.slice(0, 64);
  } else {
    return false;
  }
  const sighash = bip341Sighash(
    toSpendTxid(info.scriptPubKey, bip322MessageHash(message)),
    info.scriptPubKey,
    hashType,
    fields,
  );
  try {
    return schnorr.verify(sig, sighash, info.program);
  } catch {
    return false;
  }
}

function verifyFromWitness(
  info: AddressInfo,
  message: string,
  witness: Uint8Array[],
  fields: TxFields = SIMPLE_TX_FIELDS,
): boolean {
  if (info.type === "p2tr") return verifySchnorrWitness(info, message, witness, fields);
  if (info.type === "p2wpkh" || info.type === "p2sh-p2wpkh") {
    return verifyEcdsaWitness(info, message, witness, fields);
  }
  return false; // p2pkh không có witness trong simple format
}

// ---------------------------------------------------------------------------
// BIP-322 "full": tách giao dịch to_sign, kiểm tra cấu trúc, rồi verify như simple
// ---------------------------------------------------------------------------

function verifyFullFormat(info: AddressInfo, message: string, txBytes: Uint8Array): boolean {
  let off = 0;
  const take = (n: number): Uint8Array | null => {
    if (off + n > txBytes.length) return null;
    const s = txBytes.slice(off, off + n);
    off += n;
    return s;
  };
  const readVarint = (): number | null => {
    const first = take(1);
    if (!first) return null;
    if (first[0] < 0xfd) return first[0];
    if (first[0] === 0xfd) {
      const b = take(2);
      return b ? b[0] | (b[1] << 8) : null;
    }
    if (first[0] === 0xfe) {
      const b = take(4);
      return b ? (b[0] | (b[1] << 8) | (b[2] << 16) | (b[3] << 24)) >>> 0 : null;
    }
    return null;
  };

  const versionBytes = take(4);
  if (!versionBytes) return false;
  const readU32 = (b: Uint8Array) => (b[0] | (b[1] << 8) | (b[2] << 16) | (b[3] << 24)) >>> 0;
  const version = readU32(versionBytes);
  // BIP-322 full: version 0 hoặc 2 (vd khóa thời gian); các giá trị khác không hợp lệ.
  if (version !== 0 && version !== 2) return false;

  // Marker/flag segwit (00 01) nếu có.
  let isSegwit = false;
  if (txBytes[off] === 0x00 && txBytes[off + 1] === 0x01) {
    isSegwit = true;
    off += 2;
  }

  if (readVarint() !== 1) return false; // đúng 1 input
  const prevoutHash = take(32);
  const prevoutIndex = take(4);
  if (!prevoutHash || !prevoutIndex || !bytesEqual(prevoutIndex, u32le(0))) return false;
  const expectedTxid = toSpendTxid(info.scriptPubKey, bip322MessageHash(message));
  if (!bytesEqual(prevoutHash, expectedTxid)) return false;

  const scriptSigLen = readVarint();
  if (scriptSigLen === null || scriptSigLen > 10000) return false;
  const scriptSig = take(scriptSigLen);
  const sequenceBytes = take(4);
  if (!scriptSig || !sequenceBytes) return false;
  const sequence = readU32(sequenceBytes);

  if (readVarint() !== 1) return false; // đúng 1 output
  const output = take(TO_SIGN_OUTPUT.length);
  if (!output || !bytesEqual(output, TO_SIGN_OUTPUT)) return false;

  let witness: Uint8Array[] = [];
  if (isSegwit) {
    const count = readVarint();
    if (count === null || count > 10) return false;
    for (let i = 0; i < count; i++) {
      const len = readVarint();
      if (len === null || len > 10000) return false;
      const item = take(len);
      if (!item) return false;
      witness.push(item);
    }
  }

  const locktimeBytes = take(4);
  if (!locktimeBytes) return false;
  const locktime = readU32(locktimeBytes);
  if (off !== txBytes.length) return false;
  const fields: TxFields = { version, sequence, locktime };

  if (info.type === "p2pkh") {
    // scriptSig dạng push: <sig+sighash> <pubkey>
    return verifyP2pkhScriptSig(info, message, scriptSig, fields);
  }
  // P2SH-P2WPKH: scriptSig phải là push của redeem script khớp địa chỉ (nếu có mặt).
  if (info.type === "p2sh-p2wpkh" && scriptSig.length > 0) {
    if (witness.length !== 2) return false;
    const redeemScript = concatBytes(new Uint8Array([0x00, 0x14]), hash160(witness[1]));
    const expectedScriptSig = concatBytes(varint(redeemScript.length), redeemScript);
    if (!bytesEqual(scriptSig, expectedScriptSig)) return false;
  }
  return verifyFromWitness(info, message, witness, fields);
}

/** P2PKH trong full format: sighash kiểu legacy trên to_sign, scriptSig = <sig> <pubkey>. */
function verifyP2pkhScriptSig(
  info: AddressInfo,
  message: string,
  scriptSig: Uint8Array,
  fields: TxFields,
): boolean {
  if (info.type !== "p2pkh") return false;
  // Tách 2 push đơn giản (độ dài < 0x4c).
  const pushes: Uint8Array[] = [];
  let off = 0;
  while (off < scriptSig.length) {
    const len = scriptSig[off++];
    if (len === 0 || len >= 0x4c || off + len > scriptSig.length) return false;
    pushes.push(scriptSig.slice(off, off + len));
    off += len;
  }
  if (pushes.length !== 2) return false;
  const [sigWithHashType, pubkey] = pushes;
  if (sigWithHashType[sigWithHashType.length - 1] !== 0x01) return false;
  if (!bytesEqual(hash160(pubkey), info.hash)) return false;

  // Sighash legacy: serialize to_sign với scriptSig = scriptPubKey của địa chỉ, thêm sighash type.
  const txid = toSpendTxid(info.scriptPubKey, bip322MessageHash(message));
  const preimage = concatBytes(
    u32le(fields.version),
    varint(1),
    txid,
    u32le(0),
    varint(info.scriptPubKey.length),
    info.scriptPubKey,
    u32le(fields.sequence),
    varint(1),
    TO_SIGN_OUTPUT,
    u32le(fields.locktime),
    u32le(1),
  );
  try {
    const sig = secp256k1.Signature.fromDER(sigWithHashType.slice(0, -1));
    return secp256k1.verify(sig, sha256d(preimage), pubkey, { lowS: false });
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Legacy format (BIP-137): 65 byte, byte đầu là header, recover pubkey rồi so địa chỉ
// ---------------------------------------------------------------------------

function verifyLegacyFormat(address: string, message: string, sig65: Uint8Array): boolean {
  const header = sig65[0];
  if (header < 27 || header > 42) return false;
  const recId = (header - 27) % 4;
  const kind = Math.floor((header - 27) / 4); // 0 p2pkh-uncompressed, 1 p2pkh, 2 p2sh-p2wpkh, 3 p2wpkh

  const msgBytes = new TextEncoder().encode(message);
  const prefix = concatBytes(
    new Uint8Array([0x18]),
    new TextEncoder().encode("Bitcoin Signed Message:\n"),
  );
  const msgHash = sha256d(concatBytes(prefix, varint(msgBytes.length), msgBytes));

  let pubkeyCompressed: Uint8Array;
  let pubkeyUncompressed: Uint8Array;
  try {
    const sig = secp256k1.Signature.fromCompact(sig65.slice(1)).addRecoveryBit(recId);
    const point = sig.recoverPublicKey(msgHash);
    pubkeyCompressed = point.toRawBytes(true);
    pubkeyUncompressed = point.toRawBytes(false);
  } catch {
    return false;
  }

  let derived: string;
  if (kind === 0) {
    derived = base58CheckEncode(0x00, hash160(pubkeyUncompressed));
  } else if (kind === 1) {
    derived = base58CheckEncode(0x00, hash160(pubkeyCompressed));
  } else if (kind === 2) {
    const redeemScript = concatBytes(new Uint8Array([0x00, 0x14]), hash160(pubkeyCompressed));
    derived = base58CheckEncode(0x05, hash160(redeemScript));
  } else {
    derived = bech32Encode(0, hash160(pubkeyCompressed));
  }
  const claimed = /^bc1/i.test(address.trim()) ? address.trim().toLowerCase() : address.trim();
  return derived === claimed;
}

// ---------------------------------------------------------------------------
// API chính
// ---------------------------------------------------------------------------

/**
 * Xác thực chữ ký BIP-322 (simple/full) hoặc legacy cho một địa chỉ BTC mainnet.
 * Đồng bộ, không ném lỗi: sai định dạng / không hỗ trợ / chữ ký sai đều trả false.
 */
export function verifyBip322Signature(
  address: string,
  message: string,
  signature: string,
): boolean {
  try {
    if (typeof address !== "string" || typeof message !== "string" || typeof signature !== "string") {
      return false;
    }
    const info = parseAddress(address);
    if (!info) return false;

    const stripped = signature.replace(/\s+/g, "");
    if (stripped.length === 0 || stripped.length > 8192) return false;
    if (stripped.startsWith("pof")) return false; // proof of funds: không hỗ trợ

    if (stripped.startsWith("smp")) {
      const data = base64Decode(stripped.slice(3));
      if (!data) return false;
      const witness = parseWitnessStack(data);
      return witness ? verifyFromWitness(info, message, witness) : false;
    }
    if (stripped.startsWith("ful")) {
      const data = base64Decode(stripped.slice(3));
      return data ? verifyFullFormat(info, message, data) : false;
    }

    // Không tiền tố: thử legacy (65 byte, header 27-42) trước, rồi simple, rồi full.
    // Không trùng lặp nguy hiểm: witness stack simple bắt đầu bằng số item (1 hoặc 2),
    // giao dịch full bắt đầu bằng version 00000000 — đều ngoài khoảng header legacy.
    const data = base64Decode(stripped);
    if (!data) return false;
    if (data.length === 65 && data[0] >= 27 && data[0] <= 42) {
      if (verifyLegacyFormat(address, message, data)) return true;
    }
    const witness = parseWitnessStack(data);
    if (witness && verifyFromWitness(info, message, witness)) return true;
    return verifyFullFormat(info, message, data);
  } catch {
    return false;
  }
}
