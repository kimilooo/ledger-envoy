import { SignerEthBuilder } from '@ledgerhq/device-signer-kit-ethereum';
import { ContextModuleBuilder, ContextModuleChainID } from '@ledgerhq/context-module';
import type { DeviceManagementKit } from '@ledgerhq/device-management-kit';

// Minimal Ethereum signing via the Ledger Device Management Kit.
// The transaction is serialized here and sent to the device, which renders
// the clear review screens the user approves.

export function createEthSigner(dmk: DeviceManagementKit, sessionId: string) {
  // Strip the default context loaders: against a local/emulated device the
  // online CAL & web3-checks calls 422 and can intermittently fail the sign.
  // Removing them makes signing deterministic. This means NO ERC-7730 descriptor
  // reaches the device via this path — a native ETH transfer still clear-signs
  // (the ETH app renders amount + recipient itself), but contract calls would be
  // raw. For descriptor-driven clear-signing see src/lib/clearsign-swap.ts.
  const contextModule = new ContextModuleBuilder({ originToken: 'ledger-envoy' })
    .setChain(ContextModuleChainID.Ethereum)
    .removeDefaultLoaders()
    .build();
  return new SignerEthBuilder({ dmk, sessionId, originToken: 'ledger-envoy' })
    .withContextModule(contextModule)
    .build();
}

export function getAddress(signer: any, derivationPath = "44'/60'/0'/0/0") {
  const { observable } = signer.getAddress(derivationPath);
  return new Promise<{ address: string }>((resolve, reject) => {
    const sub = observable.subscribe({
      next: (state: any) => {
        if (state.status === 'completed') { sub.unsubscribe(); resolve(state.output); }
        else if (state.status === 'error') { sub.unsubscribe(); reject(state.error); }
      },
      error: (e: any) => { sub.unsubscribe(); reject(e); },
    });
  });
}

export function signTransaction(signer: any, txBytes: Uint8Array, derivationPath = "44'/60'/0'/0/0") {
  const { observable } = signer.signTransaction(derivationPath, txBytes);
  return new Promise<{ r: string; s: string; v: number }>((resolve, reject) => {
    const sub = observable.subscribe({
      next: (state: any) => {
        if (state.status === 'completed') { sub.unsubscribe(); resolve(state.output); }
        else if (state.status === 'error') { sub.unsubscribe(); reject(state.error); }
        else if (state.status === 'stopped') { sub.unsubscribe(); reject(new Error('rejected on device')); }
      },
      error: (e: any) => { sub.unsubscribe(); reject(e); },
    });
  });
}

// ── Legacy (pre-EIP-2718) transaction serialization ──
function intToBytes(val: number): Uint8Array {
  if (val === 0) return new Uint8Array(0);
  const bytes: number[] = [];
  while (val > 0) { bytes.unshift(val & 0xff); val = Math.floor(val / 256); }
  return new Uint8Array(bytes);
}
function hexToBytes(hex: string): Uint8Array {
  let clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  if (clean === '00' || clean === '0') clean = '';
  if (clean.length % 2 !== 0) clean = '0' + clean;
  if (clean === '') return new Uint8Array(0);
  const len = clean.length / 2;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function encodeLength(len: number, offset: number): Uint8Array {
  if (len < 56) return new Uint8Array([offset + len]);
  const lenBytes = intToBytes(len);
  const prefix = new Uint8Array(1 + lenBytes.length);
  prefix[0] = offset + 55 + lenBytes.length;
  prefix.set(lenBytes, 1);
  return prefix;
}
function rlpEncode(item: Uint8Array | Uint8Array[]): Uint8Array {
  if (item instanceof Uint8Array) {
    if (item.length === 1 && item[0] < 0x80) return item;
    const prefix = encodeLength(item.length, 0x80);
    const res = new Uint8Array(prefix.length + item.length);
    res.set(prefix, 0); res.set(item, prefix.length);
    return res;
  }
  const encoded = item.map((i) => rlpEncode(i));
  const total = encoded.reduce((a, c) => a + c.length, 0);
  const prefix = encodeLength(total, 0xc0);
  const res = new Uint8Array(prefix.length + total);
  res.set(prefix, 0);
  let off = prefix.length;
  for (const e of encoded) { res.set(e, off); off += e.length; }
  return res;
}

export function serializeLegacyTransaction(tx: {
  nonce: number; gasPrice: string; gasLimit: string; to: string; value: string; data: string; chainId: number;
}): Uint8Array {
  return rlpEncode([
    intToBytes(tx.nonce),
    hexToBytes(tx.gasPrice),
    hexToBytes(tx.gasLimit),
    hexToBytes(tx.to),
    hexToBytes(tx.value),
    hexToBytes(tx.data),
    intToBytes(tx.chainId),
    new Uint8Array(0),
    new Uint8Array(0),
  ]);
}

/** "0.1" ETH -> "0x16345785d8a0000" (wei). */
export function ethToWeiHex(eth: string): string {
  const [w, f = ''] = String(eth).replace(/[^\d.]/g, '').split('.');
  const frac = (f + '000000000000000000').slice(0, 18);
  const wei = BigInt(w || '0') * 10n ** 18n + BigInt(frac || '0');
  return '0x' + wei.toString(16);
}
