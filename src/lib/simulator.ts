// ──────────────────────────────────────────────────────────────────────────
//  simulator.ts — Preflight Simulation.
//
//  An approval panel that lists fields tells you what a transaction SAYS.
//  This tells you what it will DO to your balances — before your Ledger lights
//  up: what leaves, what (at minimum) comes back, and how much of your money it
//  EXPOSES (approvals / deposits), which is how the biggest drains happen.
//  Derived deterministically from the agent's proposal — no key, no round-trip.
// ──────────────────────────────────────────────────────────────────────────
import type { PendingAction } from './agent';

export interface AssetChange { symbol: string; amount: string; detail?: string; approximate?: boolean; }
export interface SimulationResult {
  headline: string;
  outflows: AssetChange[];
  inflows: AssetChange[];
  exposure: 'none' | 'limited' | 'full';
  exposureNote: string | null;
  worstCase: string | null;
  reversible: boolean;
}

const val = (a: PendingAction, re: RegExp) => a.fields.find((f) => re.test(f.label))?.value ?? '';
const splitAmt = (s: string) => {
  const m = s.match(/([\d.,]+)\s*([A-Za-z]{2,6})?/);
  return { amount: m?.[1] ?? s, symbol: (m?.[2] ?? '').toUpperCase() };
};

export function simulateAction(action: PendingAction): SimulationResult {
  const type = val(action, /^ACTION$/).toUpperCase();
  const outflows: AssetChange[] = [];
  const inflows: AssetChange[] = [];
  let exposure: SimulationResult['exposure'] = 'none';
  let exposureNote: string | null = null;
  let worstCase: string | null = null;
  let reversible = true;

  if (type === 'SEND') {
    const { amount, symbol } = splitAmt(val(action, /AMOUNT|PAY/));
    const to = val(action, /^TO$/);
    outflows.push({ symbol: symbol || 'ETH', amount, detail: `to ${to.slice(0, 8)}…${to.slice(-4)}` });
    reversible = false; // an on-chain send can't be recalled
    worstCase = `If the recipient address is wrong or hostile, this ${amount} ${symbol || 'ETH'} is gone — sends are irreversible.`;
  } else if (type === 'SWAP') {
    const pay = splitAmt(val(action, /^PAY$/));
    const recv = val(action, /RECEIVE/);
    const provider = val(action, /PROVIDER/) || 'partner';
    outflows.push({ symbol: pay.symbol || '?', amount: pay.amount, detail: `via ${provider}` });
    inflows.push({ symbol: '', amount: recv || 'quoted amount', approximate: true, detail: 'minimum received' });
    // A swap grants the provider/router the right to pull the input token.
    exposure = 'limited';
    exposureNote = `${provider} is authorized to pull ${pay.amount} ${pay.symbol || ''} for this swap.`;
    worstCase = `Slippage or a stale quote can return less than shown; you're protected only down to the minimum-received figure.`;
  } else {
    // Deposit / yield / other: treat the "PAY"/"AMOUNT" as capital put to work.
    const { amount, symbol } = splitAmt(val(action, /AMOUNT|PAY/));
    if (amount) outflows.push({ symbol: symbol || '?', amount, detail: 'deposited / put to work' });
    exposure = 'limited';
    exposureNote = 'Funds move into a protocol contract; withdrawal terms depend on that protocol.';
  }

  const parts: string[] = [];
  for (const o of outflows) parts.push(`− ${o.amount} ${o.symbol}`.trim());
  for (const i of inflows) parts.push(`+ ${i.amount} ${i.symbol}${i.approximate ? ' (min)' : ''}`.trim());
  if (exposureNote) parts.push(`⚠ ${exposureNote}`);

  return {
    headline: parts.join('   ') || 'No direct asset movement detected.',
    outflows,
    inflows,
    exposure,
    exposureNote,
    worstCase,
    reversible,
  };
}
