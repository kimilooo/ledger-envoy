<div align="center">

# ⬡ Ledger Envoy

**An AI agent that runs your crypto wallet — and can never move a cent without you.**

*The agent proposes · you approve · your Ledger enforces.*

🌐 **Live demo → https://kimilooo.github.io/ledger-envoy/**

**English** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Türkçe](README.tr.md)

</div>

---

**Ledger Envoy** is an AI agent that operates your crypto wallet through the official [Ledger Wallet CLI](https://developers.ledger.com/docs/ai-tools/ledger-cli). You give it a goal in plain language; it plans and prepares the action — but **every money-move must be signed by you on your Ledger device**. The AI can read freely; it can never spend without your on-device approval.

### Why it matters
Giving an AI agent your private keys is dangerous — if it hallucinates, gets prompt-injected, or is malicious, your wallet is gone. A read-only agent is useless. **Ledger Envoy resolves that tension:** the agent is fully capable at *planning*, but the *money path is physically gated by your Ledger*. You get the agent's power without trusting the agent with your funds.

### What it does
- **Show my balances** — read-only, no signing
- **Swap 0.1 ETH → USDC** — fetch a quote, then sign on your Ledger
- **Rebalance to 50/50 ETH·BTC** — plans the swaps, you approve each
- **Best USDC yield** — finds the best safe stablecoin yield (DeFiLlama), then prepares the move
- **Recent transactions** · **Is my device genuine?**

### 🛰️ Preflight Simulation — see what an action *costs* before you sign
Most approval screens tell you what a transaction *is*. Envoy shows you what it
will **do to your balances** — right in the approval panel, before your Ledger
lights up:
- 🔴 **what leaves** your wallet, 🟢 **what comes back** (minimum), and
- ⚠️ how much of your money the action **exposes** (approvals / deposits) — the
  way most drains actually happen — plus a plain-language *worst case* and
  whether it's reversible.

### 🔒 Provable signing — "proposes ≠ signs" is enforced
- **Signs exactly what was proposed.** The approved action is turned into a real
  EIP-1559 transaction with live nonce + fees — no hardcoded recipient, no
  amount carried over by regex.
- **The signature must be yours.** After signing, it must `recoverAddress` to the
  connected account or it's rejected — a wrong recovery bit can't pass as signed.
- **Real hash, honest labels.** The tx hash comes from the real signed bytes
  (dry-run by default). Native transfers are genuinely **clear-signed** by the
  ETH app; swaps route through the CLI rather than fake-signing a fixed transfer.
- **Real clear-signing recipe, wired + fail-closed.** [`clearsign/`](clearsign/)
  reproduces the self-signed EIP-712 filter descriptors for a `CAL_TEST_KEY`
  Speculos app (schemaHash / preimage per app-ethereum). When a swap is proposed
  the approval panel actually drives it — signs the descriptors on the bridge,
  runs `assertFilterLoaded` (fail-closed if the TYPES don't match), builds the
  `hw-app-eth` `loadConfig` (`calServiceURL:null`), and arms the `e01e` filtering
  watcher. **Honest boundary:** the final on-device rendering of swap fields
  needs an `app-ethereum` built with `CAL_TEST_KEY=1` (external); until then
  swaps execute as a multi-step **CLI** flow and the UI says so plainly — no
  fake "clear-signed" claim.
- **Key stays off the browser.** Leave the `VITE_` key empty, set
  `ANTHROPIC_API_KEY` on the bridge and `VITE_AGENT_VIA_BRIDGE=1`; Claude then
  runs through the bridge's `/api/agent` proxy.
- **Hardened bridge.** Agent commands are matched against an exact grammar and
  run via `execFile` (no shell); CORS is locked to local origins.

### Two device modes
- **Emulator** — the [Speculos](https://github.com/LedgerHQ/speculos) device simulator; test the full flow without hardware.
- **Real Ledger** — connect your physical Ledger over USB (WebHID, Chrome/Edge). You review and approve on the device itself; your keys never leave it.

### Languages
The whole interface is available in **English, French, German and Turkish** — switch with the toggle in the top-right.

## ▶️ Run it

```
┌────────────┐   goal    ┌──────────────┐  proposal  ┌──────────────┐
│  You (UI)  │──────────▶│  Agent /     │───────────▶│ Approval +   │
│ :5174      │           │  Planner     │            │ Preflight    │
└────────────┘           └──────┬───────┘            └──────┬───────┘
      ▲                         │ reads (balances/quotes)   │ SIGN
      │ result                  ▼                           ▼
      │                  ┌──────────────┐            ┌──────────────┐
      └──────────────────│ CLI bridge   │            │ Ledger device│
                         │ :3002        │            │ (DMK/WebHID  │
                         │ wallet-cli   │            │  or Speculos)│
                         └──────────────┘            └──────────────┘
                     read-only, no keys           the ONLY thing that signs
```

### Prerequisites
- **Node 20+** and **npm**
- (Optional, for real on-device signing without hardware) **Docker Desktop**

### ① 60-second demo — no hardware, no keys
```bash
git clone https://github.com/kimilooo/ledger-envoy.git
cd ledger-envoy
npm install

# start the two processes (use two terminals — most reliable on every OS):
npm run server      # terminal 1 → CLI bridge on http://localhost:3002
npm run dev         # terminal 2 → app on   http://localhost:5174
# (macOS/Linux shortcut: npm run dev:all)
```
Open **http://localhost:5174**. The agent plans with a built-in keyless planner and
returns demo balances/quotes. **Native ETH sends still sign for real** if a device
is connected (below); everything else is a safe dry-run.

### ② Real on-device signing with the Speculos emulator (no physical Ledger)
The repo ships the Ethereum app (`ethereum_nanosp.elf`) so this is copy-paste:

```bash
# 1) start Speculos with the Ethereum app on port 5000
#    (bash / macOS / Linux / Git-Bash)
docker run -d --name speculos -p 5000:5000 \
  -v "$PWD:/apps" ghcr.io/ledgerhq/speculos:latest \
  --model nanosp --display headless --api-port 5000 /apps/ethereum_nanosp.elf

#    Windows PowerShell equivalent:
#    docker run -d --name speculos -p 5000:5000 -v "${PWD}:/apps" `
#      ghcr.io/ledgerhq/speculos:latest --model nanosp --display headless `
#      --api-port 5000 /apps/ethereum_nanosp.elf

# 2) run the app (two terminals, as above)
npm run server
npm run dev
```
Open **http://localhost:5174** → the top bar flips to **DEVICE LIVE**. Then:
1. Click **Send 0.001 ETH** (a native transfer — the ETH app clear-signs it).
2. Press **SIGN**.
3. On the device screen (left), press **▸ NEXT** to scroll the review screens, then **✓ APPROVE** on *Accept and send*.
4. You get: `✅ SIGNED ON DEVICE · verified for 0x… · hash: 0x…` — a genuine `r/s/v`, verified to recover to the device account, assembled into a real signed tx (broadcast is **dry-run** by default).

Stop the emulator with `docker rm -f speculos`.

### ③ Real Ledger over USB (WebHID)
Works on the **live site** with no backend. Open in **Chrome/Edge**, pick **Real Ledger → Connect**, unlock, open the Ethereum app, then propose an action and **Sign on Ledger**.

### Optional — power the agent with Claude
- **Dev:** put `VITE_ANTHROPIC_API_KEY=sk-ant-…` in `.env` (⚠️ bundled into the build — dev only).
- **Prod (key off the browser):** leave `VITE_ANTHROPIC_API_KEY` empty, set `ANTHROPIC_API_KEY` on the bridge and `VITE_AGENT_VIA_BRIDGE=1` — Claude runs through the bridge's `/api/agent` proxy.

Without any key, the built-in **keyless planner** runs the same flows.

### Ports & Ledger tooling
| Port | What |
|---|---|
| `5174` | the app (Vite) |
| `3002` | the CLI bridge (`wallet-cli` + Speculos proxy) |
| `5000` | Speculos HTTP API |

This project follows Ledger's **AI Tools** model. To drive a real funded wallet, install the official tooling:
```bash
npm i -g @ledgerhq/wallet-cli                 # the Ledger Wallet CLI
npx skills add LedgerHQ/agent-skills -s wallet-cli-usage
```
See [Ledger Wallet CLI](https://developers.ledger.com/docs/ai-tools/ledger-cli) and [Ledger DMK skills](https://developers.ledger.com/docs/ai-tools/ledger-dmk-skills).

### Troubleshooting (the real gotchas)
| Symptom | Cause → fix |
|---|---|
| Top bar says **CLI OFFLINE** | The bridge isn't running or the browser origin isn't allow-listed. Start `npm run server`; the bridge allows `localhost:5173/5174/5175`. |
| **DEVICE PREVIEW** (not LIVE) | Speculos isn't up. Run the Docker command; check `curl localhost:5000/screenshot` returns 200. |
| **Sign failed: Failed to fetch** | The public RPC used for nonce/fees was unreachable. Envoy falls back to defaults automatically; the signature is still produced and verified. |
| Swap/yield shows a result but no on-device prompt | Those route through the CLI (multi-step) in the shipped version — only **native sends** clear-sign as a single on-device tx. |
| Device rejects with *blind signing* | Contract calls need blind signing enabled; native ETH transfers clear-sign without it (that's why the demo signs sends). |

> **Honesty note:** on-device signing is real (genuine `r/s/v`, verified, assembled into a real signed tx — dry-run by default). Balances and quotes are demo data unless a funded account is configured via `wallet-cli`.

---

<div align="center">
<sub>Built on Ledger's AI Tools · <b>the agent proposes · you approve · your Ledger enforces</b></sub>
</div>
