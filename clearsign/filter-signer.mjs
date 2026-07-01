// ──────────────────────────────────────────────────────────────────────────
//  filter-signer.mjs — core EIP-712 filter descriptor signing (shared).
//
//  Preimage layout verified by app-ethereum (filtering.c → sig_verif_start):
//     sha256( magic(1) | chainId(8 BE) | contract(20) | schemaHash(28) | <bytes> )
//     schemaHash = SHA-224( JSON.stringify(sortAlpha(TYPES)) )
//
//  Used by both the CLI (sign-order.mjs) and the bridge (/api/clearsign),
//  so the CAL private key stays server-side and never enters the browser.
// ──────────────────────────────────────────────────────────────────────────
import crypto from 'node:crypto';

export const MAGIC_MESSAGE_INFO = 183;
export const MAGIC_AMOUNT = 22;
export const MAGIC_RAW = 72;

export const sortAlpha = (o) => {
  if (Array.isArray(o)) return o.map(sortAlpha);
  if (o && typeof o === 'object') {
    return Object.keys(o)
      .sort()
      .reduce((a, k) => ((a[k] = sortAlpha(o[k])), a), {});
  }
  return o;
};

export function schemaHashOf(types) {
  return crypto.createHash('sha224').update(JSON.stringify(sortAlpha(types))).digest('hex');
}

/**
 * Sign a descriptor with the given secp256k1 PEM key.
 * @returns { bundles: [FilterBundle], erc20: [Erc20Signature] }
 */
export function signOrder(desc, calPem) {
  const calKey = crypto.createPrivateKey(calPem);
  const CHAIN_ID = desc.chainId;
  const CONTRACT = String(desc.verifyingContract).toLowerCase();
  const schemaHash = schemaHashOf(desc.types);

  const prefix = (magic) => {
    const buf = Buffer.alloc(1 + 8 + 20 + 28);
    buf.writeUInt8(magic, 0);
    buf.writeBigUInt64BE(BigInt(CHAIN_ID), 1);
    Buffer.from(CONTRACT.slice(2), 'hex').copy(buf, 9);
    Buffer.from(schemaHash, 'hex').copy(buf, 29);
    return buf;
  };
  const sign = (payload) =>
    crypto.createSign('sha256').update(payload).sign({ key: calKey, dsaEncoding: 'der' }).toString('hex');

  const fieldEntries = Object.entries(desc.fields);

  const messageInfoSignature = sign(
    Buffer.concat([
      prefix(MAGIC_MESSAGE_INFO),
      Buffer.from([fieldEntries.length & 0xff]),
      Buffer.from(desc.contractName, 'utf8'),
    ]),
  );

  const fields = {};
  for (const [path, spec] of fieldEntries) {
    const label = typeof spec === 'string' ? spec : spec.label;
    const kind = typeof spec === 'string' ? 'raw' : spec.kind || 'raw';
    let payload;
    if (kind === 'amount') {
      payload = Buffer.concat([
        prefix(MAGIC_AMOUNT),
        Buffer.from(path, 'utf8'),
        Buffer.from(label, 'utf8'),
        Buffer.from([(spec.coinRef ?? 255) & 0xff]),
      ]);
    } else {
      payload = Buffer.concat([prefix(MAGIC_RAW), Buffer.from(path, 'utf8'), Buffer.from(label, 'utf8')]);
    }
    fields[path] = { label, signature: sign(payload) };
  }

  const u32be = (n) => {
    const b = Buffer.alloc(4);
    b.writeUInt32BE(n >>> 0, 0);
    return b;
  };
  const erc20 = (desc.tokens || []).map((t) => {
    const buf = Buffer.concat([
      Buffer.from(t.ticker, 'utf8'),
      Buffer.from(t.address.slice(2), 'hex'),
      u32be(t.decimals),
      u32be(CHAIN_ID),
    ]);
    return {
      ticker: t.ticker,
      address: t.address.toLowerCase(),
      decimals: t.decimals,
      chainId: CHAIN_ID,
      data: '0x' + buf.toString('hex'),
      signature: sign(buf),
    };
  });

  return {
    bundles: [{ chainId: CHAIN_ID, contract: CONTRACT, schemaHash, contractName: desc.contractName, fields, messageInfoSignature }],
    erc20,
  };
}
