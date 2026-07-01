#!/usr/bin/env node
// ──────────────────────────────────────────────────────────────────────────
//  cal-keygen.mjs — generate a secp256k1 keypair for signing EIP-712 filters.
//
//  ⚠️  TEST / SPECULOS ONLY. app-ethereum only trusts filter descriptors when
//      it is BUILT with CAL_TEST_KEY=1 (see README → "Build the app that
//      trusts the key"). For a real deterministic setup you use Ledger's
//      published test CAL private key so the pre-built test app trusts it;
//      this generator is for a self-owned CAL_TEST_KEY app you build yourself.
//      Never point mainnet firmware at a key produced here.
//
//  Usage:  node clearsign/cal-keygen.mjs            # writes clearsign/cal.pem + cal.pub.pem
//          node clearsign/cal-keygen.mjs --print     # also print the raw public key
// ──────────────────────────────────────────────────────────────────────────
import crypto from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', {
  namedCurve: 'secp256k1',
});

const privPem = privateKey.export({ type: 'sec1', format: 'pem' });
const pubPem = publicKey.export({ type: 'spki', format: 'pem' });

writeFileSync(join(here, 'cal.pem'), privPem);
writeFileSync(join(here, 'cal.pub.pem'), pubPem);

console.log('✔ Wrote clearsign/cal.pem (private, TEST ONLY) and clearsign/cal.pub.pem');

if (process.argv.includes('--print')) {
  const raw = publicKey.export({ type: 'spki', format: 'der' });
  // Uncompressed EC point is the trailing 65 bytes of the SPKI DER.
  const point = raw.subarray(raw.length - 65);
  console.log('public key (uncompressed, hex):', point.toString('hex'));
}
