#!/usr/bin/env node
// ──────────────────────────────────────────────────────────────────────────
//  sign-order.mjs — CLI wrapper around filter-signer.mjs.
//
//  Emits self-signed EIP-712 filter descriptors for an app-ethereum built with
//  CAL_TEST_KEY=1. Feed the output to @ledgerhq/hw-app-eth via
//  loadConfig.staticEIP712SignaturesV2 (calServiceURL:null) — see README.
//
//  Usage:
//     node clearsign/sign-order.mjs clearsign/order.example.json > clearsign/order.filters.json
// ──────────────────────────────────────────────────────────────────────────
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { signOrder } from './filter-signer.mjs';

const here = dirname(fileURLToPath(import.meta.url));

let calPem;
try {
  calPem = readFileSync(join(here, 'cal.pem'), 'utf8');
} catch {
  console.error('✖ clearsign/cal.pem not found. Run: node clearsign/cal-keygen.mjs');
  process.exit(1);
}

const descPath = process.argv[2] || join(here, 'order.example.json');
const desc = JSON.parse(readFileSync(resolve(descPath), 'utf8'));

const out = signOrder(desc, calPem);
process.stdout.write(JSON.stringify(out, null, 2) + '\n');

const b = out.bundles[0];
console.error(
  `✔ Signed ${Object.keys(b.fields).length} field(s) + ${out.erc20.length} token(s) for ` +
    `${b.chainId}:${b.contract}:${b.schemaHash}`,
);
