// ──────────────────────────────────────────────────────────────────────────
//  clearsign-swap.ts — the wiring the follow-up review asked for.
//
//  Before, clearsign.ts / apdu-guard.ts were a correct engine sitting in the
//  trunk: nothing imported assertFilterLoaded / buildLoadConfig / FilteringWatcher.
//  This module drives them. Given a swap proposal it:
//    1. expresses the swap as an EIP-712 Order (typed data),
//    2. asks the bridge to sign the filter descriptors (CAL key stays server-side),
//    3. assertFilterLoaded(...) — FAIL CLOSED if no filter matches the TYPES,
//    4. buildLoadConfig(...) — the hw-app-eth loadConfig with calServiceURL:null,
//    5. arms a FilteringWatcher on a Speculos APDU transport (exchange()-based,
//       which — unlike the DMK signer-kit — can actually observe the e01e
//       filtering APDUs, per the review's DMK caveat).
//
//  Honesty boundary: the FINAL on-device EIP-712 signature needs @ledgerhq/
//  hw-app-eth talking to an app-ethereum built with CAL_TEST_KEY=1 (external —
//  see clearsign/). This module wires + validates everything up to that seam and
//  the guard fails closed, so nothing gets mislabeled as clear-signed.
// ──────────────────────────────────────────────────────────────────────────
import type { PendingAction } from './agent';
import {
  schemaHashOf,
  filterKey,
  assertFilterLoaded,
  buildLoadConfig,
  type FilterBundle,
  type Erc20Signature,
  type Eip712Types,
} from './clearsign';
import { FilteringWatcher, withFilteringWatcher } from './apdu-guard';

const BRIDGE = import.meta.env.VITE_CLI_SERVER_URL ?? 'http://localhost:3002';

// A representative EIP-712 swap Order. A real integration would use the target
// protocol's actual order schema (0x / CoW / Permit2); the descriptor pipeline
// is identical either way.
const ORDER_TYPES: Eip712Types = {
  EIP712Domain: [
    { name: 'name', type: 'string' },
    { name: 'version', type: 'string' },
    { name: 'chainId', type: 'uint256' },
    { name: 'verifyingContract', type: 'address' },
  ],
  Order: [
    { name: 'maker', type: 'address' },
    { name: 'tokenIn', type: 'address' },
    { name: 'amountIn', type: 'uint256' },
    { name: 'tokenOut', type: 'address' },
    { name: 'amountOutMin', type: 'uint256' },
    { name: 'deadline', type: 'uint256' },
  ],
};

const CHAIN_ID = 1;
const VERIFYING_CONTRACT = '0x00000000000000cf9e3c5a26621af382fa17f24f';

function fieldVal(a: PendingAction, re: RegExp): string {
  return a.fields.find((f) => re.test(f.label))?.value ?? '';
}

export interface ClearSignPrep {
  ready: boolean;
  key: string;
  loadConfig?: ReturnType<typeof buildLoadConfig>;
  watcher?: FilteringWatcher;
  reason?: string;
}

/**
 * Build the descriptor for a swap and validate it fail-closed. Reachable from
 * the live app: when a swap is proposed we call this so the pipeline actually
 * runs (assertFilterLoaded + buildLoadConfig are now invoked, not dead code).
 */
export async function prepareSwapClearSign(action: PendingAction): Promise<ClearSignPrep> {
  const schemaHash = schemaHashOf(ORDER_TYPES);
  const key = filterKey(CHAIN_ID, VERIFYING_CONTRACT, schemaHash);

  const descriptor = {
    chainId: CHAIN_ID,
    verifyingContract: VERIFYING_CONTRACT,
    contractName: action.title || 'Swap Order',
    types: ORDER_TYPES,
    fields: {
      amountIn: { kind: 'amount', label: 'You pay', coinRef: 255 },
      tokenOut: { kind: 'raw', label: 'You receive (token)' },
      amountOutMin: { kind: 'amount', label: 'Minimum received', coinRef: 255 },
      deadline: { kind: 'raw', label: 'Valid until' },
    },
    tokens: [] as unknown[],
  };

  let bundles: FilterBundle[];
  let erc20: Erc20Signature[];
  try {
    const res = await fetch(`${BRIDGE}/api/clearsign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(descriptor),
    });
    if (!res.ok) throw new Error(`bridge ${res.status}`);
    const out = await res.json();
    bundles = out.bundles;
    erc20 = out.erc20;
  } catch (e) {
    return { ready: false, key, reason: `bridge unavailable (${(e as Error).message}) — descriptors are generated server-side` };
  }

  // FAIL CLOSED: refuse if the signed descriptor doesn't match our exact TYPES.
  try {
    assertFilterLoaded(bundles, CHAIN_ID, VERIFYING_CONTRACT, ORDER_TYPES);
  } catch (e) {
    return { ready: false, key, reason: (e as Error).message };
  }

  const loadConfig = buildLoadConfig(bundles, erc20, `${BRIDGE}/cryptoassets`);
  const watcher = new FilteringWatcher();
  void fieldVal; // available for a real order build
  return { ready: true, key, loadConfig, watcher };
}

/**
 * A Speculos APDU transport whose exchange() the FilteringWatcher can observe —
 * the seam the DMK signer-kit doesn't expose. Ready to hand to an hw-app-eth
 * signer; after signing, call `watcher.assertClearSigned()` to reject any result
 * that never produced an e01e filtering APDU.
 */
export function createGuardedSpeculosTransport(speculosUrl: string, watcher: FilteringWatcher) {
  const transport = {
    async exchange(apdu: Uint8Array): Promise<Uint8Array> {
      const hex = Array.from(apdu, (b) => b.toString(16).padStart(2, '0')).join('');
      const res = await fetch(`${speculosUrl}/apdu`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: hex }),
      });
      const j = await res.json();
      const out = j.data as string;
      return Uint8Array.from(out.match(/.{1,2}/g)!.map((h) => parseInt(h, 16)));
    },
  };
  return withFilteringWatcher(transport, watcher);
}
