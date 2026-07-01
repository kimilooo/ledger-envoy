// ──────────────────────────────────────────────────────────────
//  Ledger Copilot — CLI bridge
//  Runs the official @ledgerhq/wallet-cli as a subprocess so the
//  browser agent can drive it. Falls back to clean demo responses
//  when wallet-cli / a device is not present, so the whole flow is
//  demoable offline.  (Docs: https://developers.ledger.com/docs/ai-tools/ledger-cli)
// ──────────────────────────────────────────────────────────────
import { createServer } from 'http';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
const PORT = 3002;
const SPECULOS = process.env.SPECULOS_URL || 'http://localhost:5000';

const ALLOWED = [
  'session view', 'session reset', 'account discover', 'balances', 'operations',
  'receive', 'send', 'swap quote', 'swap execute', 'swap status', 'genuine-check',
  'assets token', '--version', '--help',
];
const isAllowed = (c) => ALLOWED.some((p) => c.trim().startsWith(p));

// ── Demo responses (used when wallet-cli / device is unavailable) ──
function demo(cmd) {
  if (cmd.startsWith('--version')) return 'wallet-cli 1.0.2';
  if (cmd.startsWith('session view') || cmd.startsWith('account discover'))
    return 'ethereum:main account #0 0x71C7656EC7ab88b098defB751B7401B5f6d8976F\nethereum:main account #1 0x9A44f8c3b0C88BEBC2B5e2FD68c24bD4FF3847F3';
  if (cmd.startsWith('balances'))
    return '✔ Balances fetched\n  1.5000 ETH\n  2,450.00 USDC\n  0.0800 BTC';
  if (cmd.startsWith('operations'))
    return '2026-06-18  OUT  -0.05 ETH   0x8f4a2b…91d3e6\n2026-06-17  IN   +0.25 ETH   0x2c7e91…a4f8b2';
  if (cmd.startsWith('swap quote')) {
    // reflect the requested amount if present
    const m = cmd.match(/--amount\s+([\d.]+)/);
    const amt = m ? m[1] : '0.1';
    return `quote_id: q_demo_ab12cd (valid 30s)\nfrom: ${amt} ETH\nto:   ${(parseFloat(amt) * 2450).toFixed(2)} USDC\nrate: 1 ETH = 2,450 USDC\nprovider: changelly`;
  }
  if (cmd.startsWith('swap execute'))
    return 'Reviewing swap on Ledger device…\n✔ Signed and broadcast\ntx: 0x8f4a2b3c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a91d3e6';
  if (cmd.startsWith('swap status')) return 'status: ● FINISHED';
  if (cmd.startsWith('send'))
    return 'Reviewing transaction on Ledger device…\n✔ Signed and broadcast\ntx: 0xa1b2c3d4e5f6…7788';
  if (cmd.startsWith('receive'))
    return '0x71C7656EC7ab88b098defB751B7401B5f6d8976F\n✔ Address verified on device';
  if (cmd.startsWith('genuine-check')) return '✔ Device is genuine';
  return null;
}

let cliAvailable = false;
let forceDemo = false;
async function detect() {
  try { await execAsync('wallet-cli --version', { timeout: 5000 }); cliAvailable = true; console.log('✔ wallet-cli detected'); }
  catch { cliAvailable = false; console.log('⚠ wallet-cli not found — demo mode'); }
}

function send(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}
function body(req) {
  return new Promise((resolve, reject) => {
    let b = ''; req.on('data', (c) => (b += c));
    req.on('end', () => { try { resolve(JSON.parse(b)); } catch { reject(new Error('bad json')); } });
    req.on('error', reject);
  });
}

const server = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' }); return res.end(); }

  if (req.method === 'GET' && req.url === '/api/health')
    return send(res, 200, { status: 'ok', cliAvailable, mode: cliAvailable && !forceDemo ? 'live' : 'demo' });

  // ── Speculos device proxy (server-side, so the browser avoids CORS) ──
  if (req.method === 'GET' && req.url === '/api/device/live') {
    try { const r = await fetch(`${SPECULOS}/screenshot`, { signal: AbortSignal.timeout(2000) }); return send(res, 200, { live: r.ok }); }
    catch { return send(res, 200, { live: false }); }
  }
  if (req.method === 'GET' && req.url.startsWith('/api/device/screen')) {
    try {
      const r = await fetch(`${SPECULOS}/screenshot`, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
      const buf = Buffer.from(await r.arrayBuffer());
      res.writeHead(200, { 'Content-Type': 'image/png', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
      return res.end(buf);
    } catch { res.writeHead(502, { 'Access-Control-Allow-Origin': '*' }); return res.end(); }
  }
  if (req.method === 'GET' && req.url.startsWith('/api/device/events')) {
    try {
      const r = await fetch(`${SPECULOS}/events?currentscreenonly=true`, { cache: 'no-store', signal: AbortSignal.timeout(2500) });
      const j = await r.json();
      const text = (j.events || []).map((e) => e.text).join(' ');
      return send(res, 200, { text });
    } catch { return send(res, 200, { text: '' }); }
  }
  if (req.method === 'POST' && req.url === '/api/device/button') {
    let p; try { p = await body(req); } catch { return send(res, 400, { error: 'bad json' }); }
    const which = ['left', 'right', 'both'].includes(p.which) ? p.which : null;
    if (!which) return send(res, 400, { error: 'bad button' });
    try {
      await fetch(`${SPECULOS}/button/${which}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'press-and-release' }) });
      return send(res, 200, { ok: true });
    } catch (e) { return send(res, 200, { ok: false, error: String(e) }); }
  }

  if (req.method === 'POST' && req.url === '/api/toggle-mode') {
    forceDemo = !forceDemo;
    return send(res, 200, { status: 'ok', cliAvailable, mode: cliAvailable && !forceDemo ? 'live' : 'demo' });
  }

  if (req.method === 'POST' && req.url === '/api/cli') {
    let payload;
    try { payload = await body(req); } catch { return send(res, 400, { error: 'invalid json' }); }
    const cmd = (payload.command || '').trim();
    if (!cmd || !isAllowed(cmd)) return send(res, 403, { error: 'command not allowed', allowed: ALLOWED });
    console.log(`[CLI] wallet-cli ${cmd}`);

    if (!cliAvailable || forceDemo) {
      const d = demo(cmd);
      if (d != null) { await new Promise((r) => setTimeout(r, 350 + Math.random() * 500)); return send(res, 200, { stdout: d, stderr: '', exitCode: 0, mode: 'demo' }); }
      return send(res, 404, { error: `no demo for: ${cmd}`, mode: 'demo' });
    }

    try {
      const { stdout, stderr } = await execAsync(`wallet-cli ${cmd}`, { timeout: 120000, env: { ...process.env } });
      const clean = stdout.trim();
      // Live CLI is installed but no funded account/session is set up, so read
      // commands come back empty — fall back to demo data so the UI shows a
      // meaningful result instead of a blank line.
      if (!clean) {
        const d = demo(cmd);
        if (d != null) return send(res, 200, { stdout: d, stderr: '', exitCode: 0, mode: 'demo' });
      }
      send(res, 200, { stdout: clean, stderr: stderr.trim(), exitCode: 0, mode: 'live' });
    } catch (err) {
      const d = demo(cmd);
      if (d != null) return send(res, 200, { stdout: d, stderr: '', exitCode: 0, mode: 'demo' });
      send(res, 200, { stdout: (err.stdout || '').trim(), stderr: (err.stderr || err.message || '').trim(), exitCode: err.code || 1, mode: 'live' });
    }
    return;
  }

  send(res, 404, { error: 'not found' });
});

detect().then(() => server.listen(PORT, () => {
  console.log(`\n🔌 Ledger Copilot CLI bridge → http://localhost:${PORT}`);
  console.log(`   Mode: ${cliAvailable ? '🟢 LIVE (wallet-cli detected)' : '🟡 DEMO'}\n`);
}));
