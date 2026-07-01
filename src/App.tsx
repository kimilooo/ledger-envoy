import { useEffect, useState, useCallback } from 'react';
import DeviceScreen from './components/DeviceScreen';
import ApprovalPanel from './components/ApprovalPanel';
import CopilotPanel from './components/CopilotPanel';
import { runCopilot, hasKey, type Step, type PendingAction } from './lib/agent';
import { runCli, checkBridge } from './lib/ledger-cli';
import { isDeviceLive } from './lib/speculos';
import { getDMK, connectDevice, isWebHidSupported, type DeviceMode } from './lib/ledger-dmk';
import { createEthSigner, signTransaction, getAddress } from './lib/eth-signer';
import { isNativeSend, buildActionTx, attachAndVerify, broadcast } from './lib/tx-engine';
import { useT, LANGS } from './lib/i18n';

const KEY = import.meta.env.VITE_ANTHROPIC_API_KEY ?? '';
const uid = () => Math.random().toString(36).slice(2);

export default function App() {
  const { t, lang, setLang } = useT();
  const [steps, setSteps] = useState<Step[]>([]);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [signState, setSignState] = useState<string | null>(null);
  const [cliMode, setCliMode] = useState<'live' | 'demo' | 'offline'>('offline');
  const [deviceLive, setDeviceLive] = useState(false);
  const [isSigning, setIsSigning] = useState(false);

  // Device mode: emulator (Speculos) or a real Ledger over USB (WebHID).
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('speculos');
  const [webhidSession, setWebhidSession] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const webhidSupported = isWebHidSupported();

  useEffect(() => {
    const ping = () => {
      checkBridge().then((h) => setCliMode(h.mode)).catch(() => setCliMode('offline'));
      isDeviceLive().then(setDeviceLive);
    };
    ping();
    const id = setInterval(ping, 8000);
    return () => clearInterval(id);
  }, []);

  const onGoal = useCallback(async (goal: string) => {
    setPending(null);
    setSignState(null);
    setIsRunning(true);
    setSteps((prev) => [...prev, { id: uid(), role: 'agent', text: `▸ ${goal}` }]);
    try {
      const res = await runCopilot(goal, KEY, (s) => setSteps((prev) => [...prev, s]));
      if (res.pending) setPending(res.pending);
    } catch (e) {
      setSteps((prev) => [...prev, { id: uid(), role: 'agent', text: `Error: ${(e as Error).message}` }]);
    } finally {
      setIsRunning(false);
    }
  }, []);

  // Pair a real Ledger over USB. Must run from a click (WebHID needs a gesture).
  const onConnectRealLedger = useCallback(async () => {
    if (connecting) return;
    setConnecting(true);
    setSignState(t('sign.connectPrompt'));
    try {
      const dmk = getDMK('webhid');
      const sessionId = await connectDevice(dmk, 'webhid');
      setWebhidSession(sessionId);
      setSignState(t('sign.connectedOk'));
    } catch (e) {
      setSignState(t('sign.connectErr', { msg: (e as Error).message }));
    } finally {
      setConnecting(false);
    }
  }, [connecting]);

  const onSelectMode = useCallback((m: DeviceMode) => {
    setDeviceMode(m);
    setSignState(null);
  }, []);

  // Sign the EXACT approved action on the device, verify the signature belongs
  // to the connected account, and derive a real hash. Native ETH sends are
  // built and signed on-device; swaps / multi-step flows execute through the
  // CLI (they aren't a single plain tx), so we never fake-sign a fixed transfer.
  const signOnDevice = async (act: PendingAction, signer: any, sentMsg: string) => {
    if (!isNativeSend(act)) {
      setSignState('This action executes as a multi-step flow through the Ledger Wallet CLI (not a single plain tx). Routing to the CLI…');
      const r = await runCli(act.cliCommand);
      setSignState(t('sign.done', { last: r.stdout.split('\n').filter(Boolean).slice(-1)[0] || '' }));
      setPending(null);
      return;
    }
    setSignState('Reading the connected account address from the device…');
    const { address } = await getAddress(signer);
    setSignState('Building the exact transaction the agent proposed (live nonce + fees)…');
    const build = await buildActionTx(act, address);
    setSignState(sentMsg);
    const sig = await signTransaction(signer, build.unsignedBytes);
    // Reject unless the signature recovers to the connected account.
    const { serialized, hash, recovered } = attachAndVerify(build, sig, address);
    const res = await broadcast(serialized, { dryRun: true });
    // A native ETH transfer is clear-signed by the ETH app itself (it shows the
    // real amount + recipient) — no CAL descriptor required, so this label is honest.
    setSignState(
      `✅ CLEAR-SIGNED (native transfer) · verified for ${recovered.slice(0, 8)}… · ${build.valueEth} ETH → ${build.to.slice(0, 8)}…\n` +
      `${res.broadcast ? 'broadcast' : 'dry-run'} hash: ${hash}\n${res.explorerUrl}`,
    );
    setPending(null);
  };

  const onSign = useCallback(async () => {
    if (!pending || isSigning) return;
    const act = pending;
    setIsSigning(true);
    try {
      // ── Real Ledger over USB (WebHID) ──
      if (deviceMode === 'webhid') {
        if (!webhidSession) { setSignState(t('sign.connectFirst')); return; }
        const signer = createEthSigner(getDMK('webhid'), webhidSession);
        await signOnDevice(act, signer, t('sign.webhidSent'));
        return;
      }

      // ── Emulator (Speculos) ──
      if (!deviceLive) {
        setSignState(t('sign.noDevice'));
        const r = await runCli(act.cliCommand);
        setSignState(t('sign.done', { last: r.stdout.split('\n').filter(Boolean).slice(-1)[0] || '' }));
        setPending(null);
        return;
      }
      setSignState(t('sign.connecting'));
      const dmk = getDMK('speculos');
      const sessionId = await connectDevice(dmk, 'speculos');
      const signer = createEthSigner(dmk, sessionId);
      await signOnDevice(act, signer, t('sign.emulatorSent'));
    } catch (e) {
      setSignState(t('sign.failed', { msg: (e as Error).message }));
    } finally {
      setIsSigning(false);
    }
  }, [pending, isSigning, deviceMode, deviceLive, webhidSession]);

  const onReject = () => {
    setPending(null);
    setSignState(t('sign.rejected'));
  };

  const realConnected = deviceMode === 'webhid' && !!webhidSession;
  const statusText = deviceMode === 'webhid'
    ? (realConnected ? t('st.connected') : t('st.notConnected'))
    : (deviceLive ? t('st.live') : t('st.preview'));
  const statusOn = deviceMode === 'webhid' ? realConnected : deviceLive;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="mark">⬡</span>
          <span>LEDGER ENVOY</span>
          <span className="brand-sub">{t('st.tagline')}</span>
        </div>
        <div className="status">
          <span className={`dot ${statusOn ? 'on' : 'off'}`} />
          <span>{statusText}</span>
          <span className="sep">·</span>
          <span>CLI {cliMode.toUpperCase()}</span>
          <span className="sep">·</span>
          <span>{hasKey(KEY) ? 'CLAUDE' : 'PLANNER'}</span>
          <span className="lang-switch">
            {LANGS.map((l) => (
              <button key={l.code} className={l.code === lang ? 'on' : ''} onClick={() => setLang(l.code)}>{l.label}</button>
            ))}
          </span>
        </div>
      </header>

      <main className="panel">
        <section className="col-left">
          <DeviceScreen
            mode={deviceMode}
            live={deviceLive}
            connected={realConnected}
            connecting={connecting}
            webhidSupported={webhidSupported}
            onSelectMode={onSelectMode}
            onConnect={onConnectRealLedger}
          />
        </section>
        <section className="col-right">
          {pending ? (
            <ApprovalPanel action={pending} />
          ) : (
            <CopilotPanel steps={steps} isRunning={isRunning} onGoal={onGoal} />
          )}
          {signState && <div className="sign-state">{signState}</div>}
        </section>
      </main>

      <footer className="actionbar">
        {pending ? (
          <>
            <button className="btn-ghost" onClick={onReject} disabled={isSigning}>{t('btn.reject')}</button>
            <button className="btn-accent lg" onClick={onSign} disabled={isSigning}>{isSigning ? t('btn.signing') : t('btn.sign')}</button>
          </>
        ) : (
          <div className="foot-note">{t('ft.tagline')}</div>
        )}
      </footer>
    </div>
  );
}
