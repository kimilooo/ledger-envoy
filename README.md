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

### Run locally
```bash
npm install
npm run dev:all      # starts the CLI bridge + the app
# open http://localhost:5174
```
Optional — the **Emulator** mode needs a local Speculos (via Docker):
```bash
docker run -d --name speculos -p 5000:5000 \
  -v /path/to/eth-app:/apps ghcr.io/ledgerhq/speculos \
  --model nanosp --display headless --api-port 5000 /apps/eth.elf
```
On the **live site**, the **Real Ledger** mode works out of the box (WebHID, no backend); the balances/quotes shown there are demo data.

### Optional: Claude
Add `VITE_ANTHROPIC_API_KEY` to `.env` to power the agent with Claude (like the Ledger Agent CLI). Without a key, a built-in keyless planner runs the same flows.

> **Note:** on-device signing is real — a genuine `r/s/v` comes back from the device, is verified to recover to your account, and is assembled into a real signed transaction (broadcast is dry-run by default). Balances and quotes are demo data unless a funded account is configured.

---

<div align="center">
<sub>Built on Ledger's AI Tools · <b>the agent proposes · you approve · your Ledger enforces</b></sub>
</div>
