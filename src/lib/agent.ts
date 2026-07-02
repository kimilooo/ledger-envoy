import Anthropic from '@anthropic-ai/sdk';
import { runCli, parseBalances, parseSwapQuote } from './ledger-cli';
import { getBestStableYield } from './defillama';
import { tr_ } from './i18n';

// ──────────────────────────────────────────────────────────────
//  The Ledger Copilot agent.
//  Model: "The agent proposes, the human approves, the Ledger enforces."
//  (https://developers.ledger.com/docs/ai-tools/overview)
//  The agent can READ freely (balances, quotes, history) but can only
//  WRITE by proposing an action that YOU sign on your Ledger.
// ──────────────────────────────────────────────────────────────

export interface Step {
  id: string;
  role: 'agent' | 'tool';
  text: string;
}

export interface SigningField {
  label: string;
  value: string;
}

export interface PendingAction {
  title: string;            // e.g. "Swap ETH for USDC"
  fields: SigningField[];   // clear-signing fields shown to the user + device
  cliCommand: string;       // wallet-cli command executed on approval
  note?: string;
}

export interface CopilotResult {
  steps: Step[];
  pending: PendingAction | null;
}

const uid = () => Math.random().toString(36).slice(2);

const ACCOUNT = 'ethereum-1';
const ADDRESS = '0x71C7…976F';

const SYSTEM_PROMPT = `You are Ledger Copilot, an AI that runs a user's crypto wallet through the official Ledger Wallet CLI.

Core model (from Ledger's AI-tools docs): the agent proposes, the human approves, the Ledger device enforces. You may READ freely, but any transfer or swap must be PROPOSED and then signed by the user on their physical Ledger device — you can never sign yourself.

You have these tools:
- get_balances: read the user's balances (no device)
- get_swap_quote: fetch a swap quote (no device)
- get_operations: read recent transaction history (no device)
- get_best_yield: find the best safe stablecoin yield (DeFiLlama, no device)
- genuine_check: verify the device is authentic
- propose_swap: propose a swap; the user signs it on their Ledger
- propose_send: propose a send; the user signs it on their Ledger

Rules:
- Think step by step and narrate briefly what you're doing.
- Gather facts with read tools BEFORE proposing a write.
- Propose at most ONE signable action per turn (the first/most important step of a plan).
- Be concise. Use plain English. No emojis.`;

const TOOLS: Anthropic.Tool[] = [
  { name: 'get_balances', description: "Read the user's account balances. No device needed.", input_schema: { type: 'object' as const, properties: {}, required: [] } },
  {
    name: 'get_swap_quote', description: 'Fetch a swap quote between two assets.',
    input_schema: { type: 'object' as const, properties: { from: { type: 'string', description: 'Source ticker e.g. ETH' }, to: { type: 'string', description: 'Destination ticker e.g. USDC' }, amount: { type: 'string', description: 'Amount of source asset' } }, required: ['from', 'to', 'amount'] },
  },
  { name: 'get_operations', description: 'Read recent transaction history.', input_schema: { type: 'object' as const, properties: {}, required: [] } },
  { name: 'get_best_yield', description: 'Find the best safe USDC yield across chains.', input_schema: { type: 'object' as const, properties: {}, required: [] } },
  { name: 'genuine_check', description: 'Verify the Ledger device is genuine.', input_schema: { type: 'object' as const, properties: {}, required: [] } },
  {
    name: 'propose_swap', description: 'Propose a swap for the user to sign on their Ledger.',
    input_schema: { type: 'object' as const, properties: { from: { type: 'string' }, to: { type: 'string' }, amount: { type: 'string' }, receive: { type: 'string', description: 'estimated amount received' }, provider: { type: 'string' } }, required: ['from', 'to', 'amount'] },
  },
  {
    name: 'propose_send', description: 'Propose a send for the user to sign on their Ledger.',
    input_schema: { type: 'object' as const, properties: { to: { type: 'string' }, amount: { type: 'string' }, ticker: { type: 'string' } }, required: ['to', 'amount', 'ticker'] },
  },
];

// Shared tool executor (used by both the Claude runner and the simulated one).
async function runTool(name: string, input: any, setPending: (p: PendingAction) => void): Promise<string> {
  switch (name) {
    case 'get_balances': {
      const r = await runCli(`balances ${ACCOUNT}`);
      const b = parseBalances(r.stdout);
      return b.length ? b.map((x) => `${x.amount} ${x.ticker}`).join(', ') : r.stdout;
    }
    case 'get_operations': {
      const r = await runCli(`operations ${ACCOUNT}`);
      return r.stdout;
    }
    case 'genuine_check': {
      const r = await runCli('genuine-check');
      return r.stdout;
    }
    case 'get_best_yield': {
      const y = await getBestStableYield();
      return tr_('ag.yieldResult', { project: y.project, chain: y.chain, apy: y.apy });
    }
    case 'get_swap_quote': {
      const r = await runCli(`swap quote --from ${input.from} --to ${input.to} --amount ${input.amount}`);
      const q = parseSwapQuote(r.stdout);
      return `Quote: ${input.amount} ${input.from} -> ${q.to || '?'} (rate ${q.rate || '?'}, provider ${q.provider || 'partner'}).`;
    }
    case 'propose_swap': {
      setPending({
        title: `Swap ${input.from} for ${input.to}`,
        fields: [
          { label: 'ACTION', value: 'SWAP' },
          { label: 'PAY', value: `${input.amount} ${input.from}` },
          { label: 'RECEIVE', value: input.receive || `~ ${input.to}` },
          { label: 'PROVIDER', value: (input.provider || 'CHANGELLY').toUpperCase() },
          { label: 'ACCOUNT', value: ADDRESS },
        ],
        cliCommand: `swap execute --from ${input.from} --to ${input.to} --amount ${input.amount}`,
        note: 'These fields mirror the swap. Custom swap-field clear-signing needs a CAL descriptor (see clearsign/); otherwise the swap executes as a multi-step CLI flow.',
      });
      return 'Swap proposed. Waiting for the user to approve on their Ledger.';
    }
    case 'propose_send': {
      setPending({
        title: `Send ${input.ticker}`,
        fields: [
          { label: 'ACTION', value: 'SEND' },
          { label: 'AMOUNT', value: `${input.amount} ${input.ticker}` },
          { label: 'TO', value: input.to },
          { label: 'ACCOUNT', value: ADDRESS },
        ],
        cliCommand: `send ${ACCOUNT} --to ${input.to} --amount '${input.amount} ${input.ticker}'`,
        note: 'A native transfer is clear-signed by the Ledger ETH app itself — the device shows this exact amount and recipient before you approve.',
      });
      return 'Send proposed. Waiting for the user to approve on their Ledger.';
    }
    default:
      return 'unknown tool';
  }
}

const BRIDGE = import.meta.env.VITE_CLI_SERVER_URL ?? 'http://localhost:3002';

// One Claude turn. With a browser key we call the SDK directly (dev). With an
// empty key we route through the bridge's /api/agent proxy so the key stays
// server-side and is never bundled into the front-end (review item #4).
async function createMessage(apiKey: string, reqBody: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message> {
  if (apiKey) {
    const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
    return client.messages.create(reqBody) as unknown as Promise<Anthropic.Message>;
  }
  const res = await fetch(`${BRIDGE}/api/agent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(reqBody),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || `agent proxy ${res.status}`);
  return json as Anthropic.Message;
}

// ── Claude-powered runner (like the Ledger Agent CLI) ──
export async function runClaudeCopilot(goal: string, apiKey: string, onStep: (s: Step) => void): Promise<CopilotResult> {
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: goal }];
  const steps: Step[] = [];
  let pending: PendingAction | null = null;
  const setPending = (p: PendingAction) => { pending = p; };

  for (let i = 0; i < 8; i++) {
    const res = await createMessage(apiKey, {
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      tools: TOOLS,
      messages,
    });
    messages.push({ role: 'assistant', content: res.content });

    for (const block of res.content) {
      if (block.type === 'text' && block.text.trim()) {
        const s: Step = { id: uid(), role: 'agent', text: block.text.trim() };
        steps.push(s); onStep(s);
      }
    }

    if (res.stop_reason === 'tool_use') {
      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const block of res.content) {
        if (block.type === 'tool_use') {
          const out = await runTool(block.name, block.input, setPending);
          const t: Step = { id: uid(), role: 'tool', text: `${block.name.replace(/_/g, ' ')} -> ${out}` };
          steps.push(t); onStep(t);
          results.push({ type: 'tool_result', tool_use_id: block.id, content: out });
        }
      }
      messages.push({ role: 'user', content: results });
    } else {
      break;
    }
  }
  return { steps, pending };
}

// ── Keyless simulated runner (works with no API key) ──
export async function runSimulatedCopilot(goal: string, onStep: (s: Step) => void): Promise<CopilotResult> {
  const g = goal.toLowerCase();
  const steps: Step[] = [];
  let pending: PendingAction | null = null;
  const setPending = (p: PendingAction) => { pending = p; };
  const say = async (text: string, role: 'agent' | 'tool' = 'agent') => {
    const s: Step = { id: uid(), role, text };
    steps.push(s); onStep(s);
    await new Promise((r) => setTimeout(r, 500));
  };

  if (/balance|holdings|portfolio\b(?!.*rebal)/.test(g) && !/swap|rebalance|yield/.test(g)) {
    await say(tr_('ag.reading'));
    await say(await runTool('get_balances', {}, setPending), 'tool');
    await say(tr_('ag.balanceSummary'));
    return { steps, pending };
  }
  if (/operation|history|transaction/.test(g)) {
    await say(tr_('ag.fetchingHistory'));
    await say(await runTool('get_operations', {}, setPending), 'tool');
    return { steps, pending };
  }
  if (/genuine|authentic/.test(g)) {
    await say(tr_('ag.verifying'));
    await say(await runTool('genuine_check', {}, setPending), 'tool');
    return { steps, pending };
  }
  if (/yield|idle|earn/.test(g)) {
    await say(tr_('ag.checkingIdle'));
    await say(await runTool('get_balances', {}, setPending), 'tool');
    await say(tr_('ag.findingYield'));
    const y = await getBestStableYield();
    await say(tr_('ag.yieldResult', { project: y.project, chain: y.chain, apy: y.apy }), 'tool');
    await say(tr_('ag.yieldPlan', { project: y.project, chain: y.chain }));
    await runTool('propose_swap', { from: 'USDC', to: 'USDC', amount: '2450', receive: `deposit @ ${y.apy}%`, provider: y.project }, setPending);
    return { steps, pending };
  }
  if (/swap|rebalance|convert|buy|sell/.test(g)) {
    const m = g.match(/([\d.]+)\s*(eth|btc|usdc|usdt|sol)\s*(?:to|for|into|→|->)\s*(eth|btc|usdc|usdt|sol)/i);
    const amount = m ? m[1] : '0.1';
    const from = (m ? m[2] : 'eth').toUpperCase();
    const to = (m ? m[3] : 'usdc').toUpperCase();
    await say(tr_('ag.gettingQuote', { amount, from, to }));
    const r = await runCli(`swap quote --from ${from} --to ${to} --amount ${amount}`);
    const q = parseSwapQuote(r.stdout);
    await say(tr_('ag.quoteResult', { amount, from, to: q.to || '?', rate: q.rate || '?', provider: q.provider || 'partner' }), 'tool');
    await say(tr_('ag.preparedSwap'));
    await runTool('propose_swap', { from, to, amount, receive: q.to, provider: q.provider }, setPending);
    return { steps, pending };
  }
  if (/send|transfer|pay/.test(g)) {
    const to = (g.match(/(0x[a-f0-9]{40})/i) || [])[1] || '0x0000…0000';
    const am = g.match(/([\d.]+)\s*(eth|btc|usdc|usdt|sol)/i);
    await say(tr_('ag.preparingTransfer'));
    await runTool('propose_send', { to, amount: am ? am[1] : '0.1', ticker: (am ? am[2] : 'eth').toUpperCase() }, setPending);
    await say(tr_('ag.reviewTransfer'));
    return { steps, pending };
  }

  await say(tr_('ag.help'));
  return { steps, pending };
}

export function hasKey(apiKey: string): boolean {
  return !!apiKey && !apiKey.includes('your-key') && apiKey.startsWith('sk-');
}

export async function runCopilot(goal: string, apiKey: string, onStep: (s: Step) => void): Promise<CopilotResult> {
  // Production path: leave the browser key empty and set ANTHROPIC_API_KEY on
  // the bridge, then VITE_AGENT_VIA_BRIDGE=1 — Claude runs via /api/agent and
  // the key never ships to the browser. Otherwise fall back to the keyless planner.
  const viaBridge = import.meta.env.VITE_AGENT_VIA_BRIDGE === '1';
  if (hasKey(apiKey)) {
    try {
      return await runClaudeCopilot(goal, apiKey, onStep);
    } catch (e) {
      onStep({ id: uid(), role: 'agent', text: `Claude unavailable (${(e as Error).message}). Falling back to the built-in planner.` });
    }
  } else if (viaBridge) {
    try {
      return await runClaudeCopilot(goal, '', onStep); // key stays on the bridge
    } catch (e) {
      onStep({ id: uid(), role: 'agent', text: `Bridge agent unavailable (${(e as Error).message}). Using the keyless planner.` });
    }
  }
  return runSimulatedCopilot(goal, onStep);
}
