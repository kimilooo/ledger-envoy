// ──────────────────────────────────────────────────────────────
//  Ledger Envoy — CLI bridge
//  Runs the official @ledgerhq/wallet-cli as a subprocess so the
//  browser agent can drive it. Falls back to clean demo responses
//  when wallet-cli / a device is not present, so the whole flow is
//  demoable offline.  (Docs: https://developers.ledger.com/docs/ai-tools/ledger-cli)
//
//  Hardened: commands from the (prompt-injectable) agent are matched against
//  an exact grammar and run via execFile with an argv array — never handed to
//  a shell — and CORS is restricted to local dev origins.
// ──────────────────────────────────────────────────────────────
import { createServer } from 'http';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { signOrder } from './clearsign/filter-signer.mjs';

const execFileAsync = promisify(execFile);
const PORT = 3002;
const SPECULOS = process.env.SPECULOS_URL || 'http://localhost:5000';
const HERE = dirname(fileURLToPath(import.meta.url));

// ── CORS: only trusted local dev origins (a signing bridge must not answer
//    arbitrary websites). ──
const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173', 'http://127.0.0.1:5173',
  'http://localhost:4173', 'http://127.0.0.1:4173',
]);
function cors(req) {
  const o = req.headers.origin;
  const allow = o && ALLOWED_ORIGINS.has(o) ? o : 'http://localhost:5173';
  return {
    'Access-Control-Allow-Origin': allow, 'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

// ── Exact-match command validation. No prefix matching, no shell. ──
const ADDR_RE = /^0x[0-9a-fA-F]{40}$/;
const BTC_RE = /^(bc1|[13])[a-zA-HJ-NP-Z0-9]{6,87}$/;
const LABEL_RE = /^[a-zA-Z0-9-]{1,40}$/;
const AMOUNT_RE = /^[0-9]+(\.[0-9]+)?( [A-Z]{2,6})?$/;
const NETWORK = new Set(['bitcoin', 'ethereum', 'solana']);
const SHELL_META = /[;&|`$(){}<>\\\n\r]/;

function tokenize(command) {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(command)) !== null) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

function validateCommand(command) {
  if (SHELL_META.test(command)) return { ok: false, reason: 'disallowed characters' };
  const a = tokenize(command);
  if (a.length === 0) return { ok: false, reason: 'empty command' };
  const one = a[0];
  const two = `${a[0]} ${a[1] ?? ''}`.trim();
  const flag = (n) => { const i = a.indexOf(n); return i >= 0 && i + 1 < a.length ? a[i + 1] : null; };

  if (two === 'session view' && a.length === 2) return { ok: true, argv: a };
  if (two === 'session reset' && a.length === 2) return { ok: true, argv: a };
  if (one === 'genuine-check' && a.length === 1) return { ok: true, argv: a };
  if (one === '--version' && a.length === 1) return { ok: true, argv: a };
  if (one === '--help' && a.length === 1) return { ok: true, argv: a };
  if (two === 'assets token' && a.length === 2) return { ok: true, argv: a };
  if (two === 'account discover') {
    if (a.length === 3 && NETWORK.has(a[2])) return { ok: true, argv: a };
    return { ok: false, reason: 'account discover needs bitcoin|ethereum|solana' };
  }
  if (one === 'balances' && a.length === 2 && LABEL_RE.test(a[1])) return { ok: true, argv: a };
  if (one === 'operations' && (a.length === 2 || (a.length === 4 && a[2] === '--limit' && /^\d+$/.test(a[3]))) && LABEL_RE.test(a[1])) return { ok: true, argv: a };
  if (one === 'receive' && a.length === 2 && LABEL_RE.test(a[1])) return { ok: true, argv: a };
  if (one === 'send') {
    const to = flag('--to'); const amount = flag('--amount');
    if (a.length >= 2 && LABEL_RE.test(a[1]) && to && (ADDR_RE.test(to) || BTC_RE.test(to)) && amount && AMOUNT_RE.test(amount)) return { ok: true, argv: a };
    return { ok: false, reason: 'send <label> --to <addr> --amount "<amt TICKER>"' };
  }
  if (two === 'swap quote' || two === 'swap execute' || two === 'swap status') {
    if (a.every((t) => /^[a-zA-Z0-9._-]+$/.test(t))) return { ok: true, argv: a };
    return { ok: false, reason: 'swap args contain invalid characters' };
  }
  return { ok: false, reason: `not permitted: "${command}"` };
}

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
    const m = cmd.match(/--amount\s+([\d.]+)/);
    const amt = m ? m[1] : '0.1';
    return `quote_id: q_demo_ab12cd (valid 30s)\nfrom: ${amt} ETH\nto:   ${(parseFloat(amt) * 2450).toFixed(2)} USDC\nrate: 1 ETH = 2,450 USDC\nprovider: changelly`;
  }
  if (cmd.startsWith('swap execute'))
    return 'Reviewing swap on Ledger device…\n✔ Swap submitted via CLI\nswap_id: swp_demo_xyz789';
  if (cmd.startsWith('swap status')) return 'status: ● FINISHED';
  if (cmd.startsWith('send'))
    return 'Reviewing transaction on Ledger device…\n✔ Approved on device';
  if (cmd.startsWith('receive'))
    return '0x71C7656EC7ab88b098defB751B7401B5f6d8976F\n✔ Address verified on device';
  if (cmd.startsWith('genuine-check')) return '✔ Device is genuine';
  return null;
}

let cliAvailable = false;
let forceDemo = false;
async function detect() {
  try { await execFileAsync('wallet-cli', ['--version'], { timeout: 5000 }); cliAvailable = true; console.log('✔ wallet-cli detected'); }
  catch { cliAvailable = false; console.log('⚠ wallet-cli not found — demo mode'); }
}

function send(req, res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...cors(req) });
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
  if (req.method === 'OPTIONS') { res.writeHead(204, cors(req)); return res.end(); }

  if (req.method === 'GET' && req.url === '/api/health')
    return send(req, res, 200, { status: 'ok', cliAvailable, mode: cliAvailable && !forceDemo ? 'live' : 'demo' });

  // ── Speculos device proxy (server-side, so the browser avoids CORS) ──
  if (req.method === 'GET' && req.url === '/api/device/live') {
    try { const r = await fetch(`${SPECULOS}/screenshot`, { signal: AbortSignal.timeout(2000) }); return send(req, res, 200, { live: r.ok }); }
    catch { return send(req, res, 200, { live: false }); }
  }
  if (req.method === 'GET' && req.url.startsWith('/api/device/screen')) {
    try {
      const r = await fetch(`${SPECULOS}/screenshot`, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
      const buf = Buffer.from(await r.arrayBuffer());
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store', ...cors(req) });
      return res.end(buf);
    } catch { res.writeHead(502, cors(req)); return res.end(); }
  }
  if (req.method === 'GET' && req.url.startsWith('/api/device/events')) {
    try {
      const r = await fetch(`${SPECULOS}/events?currentscreenonly=true`, { cache: 'no-store', signal: AbortSignal.timeout(2500) });
      const j = await r.json();
      const text = (j.events || []).map((e) => e.text).join(' ');
      return send(req, res, 200, { text });
    } catch { return send(req, res, 200, { text: '' }); }
  }
  if (req.method === 'POST' && req.url === '/api/device/button') {
    let p; try { p = await body(req); } catch { return send(req, res, 400, { error: 'bad json' }); }
    const which = ['left', 'right', 'both'].includes(p.which) ? p.which : null;
    if (!which) return send(req, res, 400, { error: 'bad button' });
    try {
      await fetch(`${SPECULOS}/button/${which}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'press-and-release' }) });
      return send(req, res, 200, { ok: true });
    } catch (e) { return send(req, res, 200, { ok: false, error: String(e) }); }
  }

  if (req.method === 'POST' && req.url === '/api/toggle-mode') {
    forceDemo = !forceDemo;
    return send(req, res, 200, { status: 'ok', cliAvailable, mode: cliAvailable && !forceDemo ? 'live' : 'demo' });
  }

  // ── Server-side Anthropic proxy — keeps the key off the browser ──
  if (req.method === 'POST' && req.url === '/api/agent') {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) return send(req, res, 501, { error: 'ANTHROPIC_API_KEY not set on the bridge' });
    let p; try { p = await body(req); } catch { return send(req, res, 400, { error: 'bad json' }); }
    try {
      const up = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify(p),
      });
      return send(req, res, up.status, await up.json());
    } catch (e) { return send(req, res, 502, { error: `upstream: ${e.message}` }); }
  }

  // ── Clear-sign filter signing — CAL test key stays server-side ──
  if (req.method === 'POST' && req.url === '/api/clearsign') {
    let p; try { p = await body(req); } catch { return send(req, res, 400, { error: 'bad json' }); }
    let calPem;
    try { calPem = readFileSync(join(HERE, 'clearsign', 'cal.pem'), 'utf8'); }
    catch { return send(req, res, 501, { error: 'clearsign/cal.pem missing — run: npm run clearsign:keygen' }); }
    try { return send(req, res, 200, signOrder(p, calPem)); }
    catch (e) { return send(req, res, 400, { error: `descriptor invalid: ${e.message}` }); }
  }

  if (req.method === 'POST' && req.url === '/api/cli') {
    let payload;
    try { payload = await body(req); } catch { return send(req, res, 400, { error: 'invalid json' }); }
    const cmd = (payload.command || '').trim();
    const check = validateCommand(cmd);
    if (!check.ok) return send(req, res, 403, { error: `rejected: ${check.reason}` });
    const argv = check.argv;
    console.log(`[CLI] wallet-cli ${argv.join(' ')}`);

    if (!cliAvailable || forceDemo) {
      const d = demo(cmd);
      if (d != null) { await new Promise((r) => setTimeout(r, 350 + Math.random() * 500)); return send(req, res, 200, { stdout: d, stderr: '', exitCode: 0, mode: 'demo' }); }
      return send(req, res, 404, { error: `no demo for: ${cmd}`, mode: 'demo' });
    }

    try {
      const { stdout, stderr } = await execFileAsync('wallet-cli', argv, { timeout: 120000, env: { ...process.env } });
      const clean = stdout.trim();
      if (!clean) {
        const d = demo(cmd);
        if (d != null) return send(req, res, 200, { stdout: d, stderr: '', exitCode: 0, mode: 'demo' });
      }
      send(req, res, 200, { stdout: clean, stderr: stderr.trim(), exitCode: 0, mode: 'live' });
    } catch (err) {
      const d = demo(cmd);
      if (d != null) return send(req, res, 200, { stdout: d, stderr: '', exitCode: 0, mode: 'demo' });
      send(req, res, 200, { stdout: (err.stdout || '').trim(), stderr: (err.stderr || err.message || '').trim(), exitCode: err.code || 1, mode: 'live' });
    }
    return;
  }

  send(req, res, 404, { error: 'not found' });
});

// Exported for unit tests.
export { validateCommand, tokenize };

const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`;
if (isMain || process.argv[1]?.endsWith('cli-server.js')) {
  detect().then(() => server.listen(PORT, () => {
    console.log(`\n🔌 Ledger Envoy CLI bridge → http://localhost:${PORT}`);
    console.log(`   Mode: ${cliAvailable ? '🟢 LIVE (wallet-cli detected)' : '🟡 DEMO'}\n`);
  }));
}
