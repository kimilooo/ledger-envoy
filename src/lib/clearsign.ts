// ──────────────────────────────────────────────────────────────────────────
//  clearsign.ts — real clear-signing on Speculos, without stripping loaders.
//
//  Background (from the "Real clear-signing on Speculos" note):
//   removeDefaultLoaders() makes signing deterministic but turns clear-signing
//   OFF — the device shows a raw view while the UI claims it clear-signed the
//   fields. The honest fix is to serve SELF-SIGNED EIP-712 filter descriptors
//   to an app-ethereum built with CAL_TEST_KEY=1, with calServiceURL=null so
//   nothing ever hits the CDN. No Ledger CAL, no gating token, no blind signing.
//
//  This module is the browser-side half:
//   • compute the exact map key hw-app-eth uses  ${chainId}:${contract}:${schemaHash}
//   • schemaHash = SHA-224( JSON.stringify(sortAlpha(TYPES)) )   (matches @ledgerhq/evm-tools)
//   • verify a signed bundle actually corresponds to the typed data being signed
//   • FAIL CLOSED: if no filter is loaded for what we're about to sign, refuse
//     rather than silently blind-sign and lie about it.
//
//  The private-key signing half lives in clearsign/sign-order.mjs (Node), so
//  the CAL test key never enters the browser bundle.
// ──────────────────────────────────────────────────────────────────────────
import { sha224 } from '@noble/hashes/sha256';
import { bytesToHex } from '@noble/hashes/utils';

export type Eip712Types = Record<string, { name: string; type: string }[]>;

/** A single signed filter descriptor bundle, as produced by sign-order.mjs. */
export interface FilterBundle {
  chainId: number;
  contract: string; // verifyingContract, lowercase
  schemaHash: string; // hex, 28 bytes / 56 chars
  contractName: string;
  /** field path -> { label, signature(hex, DER) } */
  fields: Record<string, { label: string; signature: string }>;
  /** message-info signature (magic 183) */
  messageInfoSignature: string;
}

/** ERC-20 token-info blob for rendering "25 USDC" instead of raw wei. */
export interface Erc20Signature {
  ticker: string;
  address: string;
  decimals: number;
  chainId: number;
  signature: string; // hex, DER
  data: string; // hex preimage (ticker|address(20)|decimals(4BE)|chainId(4BE))
}

/** Recursively sort object keys alphabetically — identical to the note's sortAlpha. */
function sortAlpha(o: unknown): unknown {
  if (Array.isArray(o)) return o.map(sortAlpha);
  if (o && typeof o === 'object') {
    return Object.keys(o as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, k) => {
        acc[k] = sortAlpha((o as Record<string, unknown>)[k]);
        return acc;
      }, {});
  }
  return o;
}

/**
 * schemaHash = SHA-224( JSON.stringify(sortAlpha(TYPES)) ), hex.
 * This MUST match the value @ledgerhq/evm-tools computes for the static-filter
 * key, or hw-app-eth silently misses the filter and falls back to blind signing.
 */
export function schemaHashOf(types: Eip712Types): string {
  const canonical = JSON.stringify(sortAlpha(types));
  return bytesToHex(sha224(new TextEncoder().encode(canonical)));
}

/** The exact lookup key hw-app-eth uses for staticEIP712SignaturesV2. */
export function filterKey(chainId: number, contract: string, schemaHash: string): string {
  return `${chainId}:${contract.toLowerCase()}:${schemaHash}`;
}

/**
 * Assemble the staticEIP712SignaturesV2 map from one or more signed bundles,
 * keyed exactly how the SDK looks it up.
 */
export function toStaticEip712Signatures(
  bundles: FilterBundle[],
): Record<string, unknown> {
  const map: Record<string, unknown> = {};
  for (const b of bundles) {
    map[filterKey(b.chainId, b.contract, b.schemaHash)] = {
      contractName: b.contractName,
      fields: b.fields,
      messageInfo: b.messageInfoSignature,
    };
  }
  return map;
}

/**
 * FAIL CLOSED. Before touching the device, confirm a filter descriptor exists
 * for the (chainId, verifyingContract, TYPES) we're about to stream. If not,
 * throw — we will NOT claim clear-signing we can't deliver.
 */
export function assertFilterLoaded(
  bundles: FilterBundle[],
  chainId: number,
  verifyingContract: string,
  types: Eip712Types,
): FilterBundle {
  if (bundles.length === 0) {
    throw new Error('Clear-sign filters not loaded — refusing to sign.');
  }
  const schemaHash = schemaHashOf(types);
  const key = filterKey(chainId, verifyingContract, schemaHash);
  const match = bundles.find(
    (b) => filterKey(b.chainId, b.contract, b.schemaHash) === key,
  );
  if (!match) {
    throw new Error(
      `No clear-sign filter matches ${key}. ` +
        `The device would blind-sign — refusing. (Check chainId, verifyingContract, and TYPES byte-for-byte.)`,
    );
  }
  return match;
}

/** loadConfig for @ledgerhq/hw-app-eth — never hits the CDN. */
export function buildLoadConfig(
  bundles: FilterBundle[],
  erc20: Erc20Signature[],
  cryptoassetsBaseURL: string,
) {
  return {
    staticEIP712SignaturesV2: toStaticEip712Signatures(bundles),
    staticERC20Signatures: erc20,
    calServiceURL: null as null, // never call the CDN — deterministic + offline
    cryptoassetsBaseURL,
  };
}

/** Honest label for what the device actually rendered. */
export type SigningMode = 'CLEAR_SIGNED' | 'RAW_SIGNED';
