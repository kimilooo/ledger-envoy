// ──────────────────────────────────────────────────────────────────────────
//  tx-engine.ts — make "the agent proposes, the Ledger enforces" literally true.
//
//  Before: onSign() serialized a hardcoded 0.01 ETH transfer to vitalik.eth,
//  no matter what the agent proposed, never verified the signature, and never
//  produced a real hash. This turns an approved PendingAction into the EXACT
//  transaction the device signs, checks the signature recovers to the connected
//  account, and derives a real hash (dry-run by default — nothing is fabricated).
// ──────────────────────────────────────────────────────────────────────────
import {
  Transaction,
  JsonRpcProvider,
  Signature,
  getBytes,
  recoverAddress,
  keccak256,
  isAddress,
} from 'ethers';
import type { PendingAction } from './agent';

const ETH = {
  chainId: 1,
  rpc: 'https://eth.llamarpc.com',
  explorer: 'https://etherscan.io',
  symbol: 'ETH',
};

export interface UnsignedBuild {
  unsignedBytes: Uint8Array;
  unsignedHash: string;
  tx: Transaction;
  nonce: number;
  chainId: number;
  to: string;
  valueEth: string;
}

function field(action: PendingAction, re: RegExp): string | undefined {
  return action.fields.find((f) => re.test(f.label))?.value;
}

/** Parse "0.1 ETH" / "0.1" -> wei. */
function ethToWei(v: string): bigint {
  const [w, f = ''] = String(v).replace(/[^\d.]/g, '').split('.');
  const frac = (f + '000000000000000000').slice(0, 18);
  return BigInt(w || '0') * 10n ** 18n + BigInt(frac || '0');
}

/**
 * Is this action a native-ETH send we can build a real on-chain tx for and
 * clear-sign on the device? Swaps and multi-step flows execute through the CLI
 * (they aren't a single plain tx), so those return null and the caller routes
 * them to `action.cliCommand` instead of pretending to sign a fake transfer.
 */
export function isNativeSend(action: PendingAction): boolean {
  const actionType = field(action, /^ACTION$/)?.toUpperCase();
  const to = field(action, /^TO$/);
  const amount = field(action, /AMOUNT|PAY/);
  const isEth = /\bETH\b/i.test(amount || '') || /send/i.test(action.title);
  return actionType === 'SEND' && !!to && isAddress(to) && isEth;
}

export async function buildActionTx(action: PendingAction, from: string): Promise<UnsignedBuild> {
  const to = field(action, /^TO$/);
  const amountRaw = field(action, /AMOUNT|PAY/) || '0';
  if (!to || !isAddress(to)) throw new Error('Proposed recipient is not a valid address — refusing to sign.');
  const value = ethToWei(amountRaw);

  const p = new JsonRpcProvider(ETH.rpc);
  const [nonce, fee] = await Promise.all([p.getTransactionCount(from, 'latest'), p.getFeeData()]);

  const tx = Transaction.from({
    type: 2,
    chainId: ETH.chainId,
    nonce,
    to,
    value,
    data: '0x',
    gasLimit: 21000n,
    maxFeePerGas: fee.maxFeePerGas ?? fee.gasPrice ?? 30_000_000_000n,
    maxPriorityFeePerGas: fee.maxPriorityFeePerGas ?? 1_500_000_000n,
  });

  return {
    unsignedBytes: getBytes(tx.unsignedSerialized),
    unsignedHash: tx.unsignedHash,
    tx,
    nonce,
    chainId: ETH.chainId,
    to,
    valueEth: amountRaw,
  };
}

export function attachAndVerify(
  build: UnsignedBuild,
  sig: { r: string; s: string; v: number | string },
  expectedSigner: string,
): { serialized: string; hash: string; recovered: string } {
  const norm = (h: string) => (h.startsWith('0x') ? h : '0x' + h);
  const vNum = typeof sig.v === 'string' ? parseInt(sig.v, 16) : Number(sig.v);
  const yParity = ((vNum >= 27 ? (vNum - 27) % 2 : vNum % 2) as 0 | 1);
  const signature = Signature.from({ r: norm(sig.r), s: norm(sig.s), yParity });
  const recovered = recoverAddress(build.unsignedHash, signature);
  if (recovered.toLowerCase() !== expectedSigner.toLowerCase()) {
    throw new Error(`Signature recovered to ${recovered}, not the connected account ${expectedSigner}. Refusing to record it as signed.`);
  }
  const tx = build.tx.clone();
  tx.signature = signature;
  return { serialized: tx.serialized, hash: tx.hash!, recovered };
}

export interface BroadcastResult { broadcast: boolean; hash: string; explorerUrl: string; note: string; }

export async function broadcast(serialized: string, opts: { dryRun?: boolean } = {}): Promise<BroadcastResult> {
  const dryRun = opts.dryRun ?? true;
  if (dryRun) {
    const hash = keccak256(serialized);
    return { broadcast: false, hash, explorerUrl: `${ETH.explorer}/tx/${hash}`, note: 'DRY-RUN: signed tx assembled + hashed locally, not sent.' };
  }
  const p = new JsonRpcProvider(ETH.rpc);
  const resp = await p.broadcastTransaction(serialized);
  return { broadcast: true, hash: resp.hash, explorerUrl: `${ETH.explorer}/tx/${resp.hash}`, note: 'Broadcast via eth_sendRawTransaction.' };
}
