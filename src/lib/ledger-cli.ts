// Browser client for the Ledger Copilot CLI bridge (cli-server.js).
const BRIDGE = 'http://localhost:3002';

export interface CliResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  mode: 'live' | 'demo';
}

export interface CliHealth {
  status: string;
  cliAvailable: boolean;
  mode: 'live' | 'demo';
}

// Client-side demo responses — used when the cli-server bridge isn't reachable
// (e.g. the static GitHub Pages build has no backend). Keeps the whole agent
// flow working offline / online without a server.
function clientDemo(cmd: string): string | null {
  if (cmd.startsWith('--version')) return 'wallet-cli 1.0.2';
  if (cmd.startsWith('session view') || cmd.startsWith('account discover'))
    return 'ethereum:main account #0 0x71C7656EC7ab88b098defB751B7401B5f6d8976F';
  if (cmd.startsWith('balances'))
    return '✔ Balances fetched\n  1.5000 ETH\n  2,450.00 USDC\n  0.0800 BTC';
  if (cmd.startsWith('operations'))
    return '2026-06-18  OUT  -0.05 ETH   0x8f4a2b…91d3e6\n2026-06-17  IN   +0.25 ETH   0x2c7e91…a4f8b2';
  if (cmd.startsWith('swap quote')) {
    const m = cmd.match(/--amount\s+([\d.]+)/);
    const amt = m ? m[1] : '0.1';
    return `quote_id: q_demo_ab12cd (valid 30s)\nfrom: ${amt} ETH\nto:   ${(parseFloat(amt) * 2450).toFixed(2)} USDC\nrate: 1 ETH = 2,450 USDC\nprovider: changelly`;
  }
  if (cmd.startsWith('swap execute'))
    return 'Reviewing swap on Ledger device…\n✔ Signed and broadcast\ntx: 0x8f4a2b3c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a91d3e6';
  if (cmd.startsWith('send'))
    return 'Reviewing transaction on Ledger device…\n✔ Signed and broadcast\ntx: 0xa1b2c3d4e5f6…7788';
  if (cmd.startsWith('receive'))
    return '0x71C7656EC7ab88b098defB751B7401B5f6d8976F\n✔ Address verified on device';
  if (cmd.startsWith('genuine-check')) return '✔ Device is genuine';
  return null;
}

export async function runCli(command: string): Promise<CliResult> {
  const clean = command.replace(/^wallet-cli\s+/, '').trim();
  try {
    const res = await fetch(`${BRIDGE}/api/cli`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: clean }),
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) return res.json();
  } catch { /* bridge unreachable — fall through to client demo */ }
  // No bridge (static hosting) → serve a client-side demo response.
  const d = clientDemo(clean);
  return { stdout: d ?? '', stderr: d ? '' : 'no demo', exitCode: 0, mode: 'demo' };
}

export async function checkBridge(): Promise<CliHealth> {
  const res = await fetch(`${BRIDGE}/api/health`, { signal: AbortSignal.timeout(3000) });
  if (!res.ok) throw new Error('bridge offline');
  return res.json();
}

// ── Tiny parsers ──
export function parseBalances(out: string): { amount: string; ticker: string }[] {
  const rows: { amount: string; ticker: string }[] = [];
  for (const line of out.split('\n')) {
    const m = line.match(/([\d,]+\.?\d*)\s+([A-Z]{2,6})\b/);
    if (m) rows.push({ amount: m[1], ticker: m[2] });
  }
  return rows;
}

export function parseSwapQuote(out: string): Record<string, string> {
  const q: Record<string, string> = {};
  for (const line of out.split('\n')) {
    const m = line.match(/^\s*([a-z_ ]+):\s*(.+)$/i);
    if (m) q[m[1].trim().toLowerCase()] = m[2].trim();
  }
  return q;
}
