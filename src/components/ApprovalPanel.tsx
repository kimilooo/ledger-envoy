import { useEffect, useState } from 'react';
import type { PendingAction } from '../lib/agent';
import { simulateAction } from '../lib/simulator';
import { isNativeSend } from '../lib/tx-engine';
import { prepareSwapClearSign, type ClearSignPrep } from '../lib/clearsign-swap';
import { useT } from '../lib/i18n';

// "WHAT YOU'RE SIGNING" — Preflight Simulation + an HONEST signing-method badge:
//   • native ETH send  → clear-signed on the device (ETH app renders it)
//   • swap / multi-step → executes via the Ledger Wallet CLI, NOT a single
//     on-device clear-sign. We also run the descriptor pipeline (fail-closed)
//     so the clear-sign engine is actually exercised, and show its real state.
export default function ApprovalPanel({ action }: { action: PendingAction }) {
  const { t } = useT();
  const sim = simulateAction(action);
  const nativeSend = isNativeSend(action);
  const expColor = sim.exposure === 'full' ? '#ef4444' : sim.exposure === 'limited' ? '#f59e0b' : '#22c55e';

  const [prep, setPrep] = useState<ClearSignPrep | null>(null);
  useEffect(() => {
    if (nativeSend) return;
    let cancelled = false;
    setPrep(null);
    prepareSwapClearSign(action).then((p) => { if (!cancelled) setPrep(p); }).catch(() => {});
    return () => { cancelled = true; };
  }, [action, nativeSend]);

  return (
    <div className="signing">
      <div className="label">{t('ap.title')}</div>

      {/* ── HONEST signing-method badge ── */}
      <div style={{
        marginBottom: 12, padding: '8px 12px', borderRadius: 10, fontSize: 12, lineHeight: 1.4,
        background: nativeSend ? 'rgba(34,197,94,0.10)' : 'rgba(59,130,246,0.10)',
        border: `1px solid ${nativeSend ? 'rgba(34,197,94,0.30)' : 'rgba(59,130,246,0.30)'}`,
      }}>
        {nativeSend ? (
          <><strong>🔒 Clear-signed on device</strong> — the Ledger ETH app renders this exact amount and recipient; you approve on the device.</>
        ) : (
          <><strong>⛓️ Executes via the Ledger Wallet CLI</strong> — a multi-step flow, <em>not</em> a single on-device clear-sign. The device confirms each CLI step; these fields are the plan, not one signed message.</>
        )}
      </div>

      {/* ── PREFLIGHT SIMULATION ── */}
      <div style={{ marginBottom: 12, padding: '12px 14px', borderRadius: 12, background: 'rgba(0,0,0,0.28)', border: '1px solid rgba(255,255,255,0.10)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <span>🛰️</span>
          <strong style={{ fontSize: 13, letterSpacing: '0.03em' }}>PREFLIGHT SIMULATION</strong>
          <span style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 700, color: expColor, border: `1px solid ${expColor}`, borderRadius: 6, padding: '2px 8px' }}>
            Exposure: {sim.exposure.toUpperCase()}
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <div style={{ fontSize: 10, textTransform: 'uppercase', opacity: 0.6, marginBottom: 4 }}>Leaves your wallet</div>
            {sim.outflows.length ? sim.outflows.map((o, i) => (
              <div key={i} style={{ color: '#ef4444', fontFamily: 'monospace', fontSize: 13 }}>− {o.amount} {o.symbol} <span style={{ opacity: 0.55, fontSize: 11 }}>{o.detail || ''}</span></div>
            )) : <div style={{ opacity: 0.55, fontSize: 12 }}>Nothing moves now</div>}
          </div>
          <div>
            <div style={{ fontSize: 10, textTransform: 'uppercase', opacity: 0.6, marginBottom: 4 }}>Comes back</div>
            {sim.inflows.length ? sim.inflows.map((n, i) => (
              <div key={i} style={{ color: '#22c55e', fontFamily: 'monospace', fontSize: 13 }}>+ {n.amount} {n.symbol}{n.approximate ? ' (min)' : ''} <span style={{ opacity: 0.55, fontSize: 11 }}>{n.detail || ''}</span></div>
            )) : <div style={{ opacity: 0.55, fontSize: 12 }}>—</div>}
          </div>
        </div>
        {sim.exposureNote && (
          <div style={{ marginTop: 8, fontSize: 12, padding: '6px 8px', borderRadius: 6, background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.28)' }}>⚠️ {sim.exposureNote}</div>
        )}
        {sim.worstCase && (<div style={{ marginTop: 8, fontSize: 12, opacity: 0.85 }}><strong style={{ color: expColor }}>Worst case:</strong> {sim.worstCase}</div>)}
        <div style={{ marginTop: 8, fontSize: 11, opacity: 0.55 }}>{sim.reversible ? '↺ Reversible' : '⛔ Irreversible once signed'} · simulated from the exact action your Ledger will sign</div>
      </div>

      {/* ── CLEAR-SIGN DESCRIPTOR PIPELINE (exercised for swaps, fail-closed) ── */}
      {!nativeSend && (
        <div style={{ marginBottom: 12, padding: '10px 12px', borderRadius: 10, fontSize: 12, background: 'rgba(0,0,0,0.22)', border: '1px solid rgba(255,255,255,0.08)' }}>
          <strong>🧩 EIP-712 clear-sign descriptor</strong>{' '}
          {prep == null ? <span style={{ opacity: 0.6 }}>preparing…</span>
            : prep.ready ? <span style={{ color: '#22c55e' }}>ARMED · fail-closed guard ready</span>
              : <span style={{ color: '#f59e0b' }}>not loaded</span>}
          <div style={{ marginTop: 4, opacity: 0.6, fontFamily: 'monospace', fontSize: 10, wordBreak: 'break-all' }}>{prep?.key}</div>
          {prep && !prep.ready && <div style={{ marginTop: 4, opacity: 0.7 }}>{prep.reason}</div>}
          <div style={{ marginTop: 6, opacity: 0.6 }}>
            Descriptors are signed server-side and validated here (assertFilterLoaded). Full on-device rendering of these swap fields needs an app-ethereum built with CAL_TEST_KEY=1 — see <code>clearsign/</code>.
          </div>
        </div>
      )}

      <div className="signing-card">
        <div className="signing-title">{action.title}</div>
        <div className="signing-fields">
          {action.fields.map((f, i) => (
            <div className="signing-row" key={i}>
              <span className="s-label">{f.label}</span>
              <span className="s-value">{f.value}</span>
            </div>
          ))}
        </div>
        {action.note && <div className="signing-note">{action.note}</div>}
      </div>
    </div>
  );
}
