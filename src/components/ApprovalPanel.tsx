import type { PendingAction } from '../lib/agent';
import { simulateAction } from '../lib/simulator';
import { useT } from '../lib/i18n';

// "WHAT YOU'RE SIGNING" — mirrors the clear-signed fields the Ledger device
// shows, PLUS a Preflight Simulation of what the action does to your balances
// (what leaves, what comes back, what it exposes) — so approval is informed.
export default function ApprovalPanel({ action }: { action: PendingAction }) {
  const { t } = useT();
  const sim = simulateAction(action);
  const expColor = sim.exposure === 'full' ? '#ef4444' : sim.exposure === 'limited' ? '#f59e0b' : '#22c55e';

  return (
    <div className="signing">
      <div className="label">{t('ap.title')}</div>

      {/* ── PREFLIGHT SIMULATION ── */}
      <div className="preflight" style={{
        marginBottom: 12, padding: '12px 14px', borderRadius: 12,
        background: 'rgba(0,0,0,0.28)', border: '1px solid rgba(255,255,255,0.10)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <span>🛰️</span>
          <strong style={{ fontSize: 13, letterSpacing: '0.03em' }}>PREFLIGHT SIMULATION</strong>
          <span style={{
            marginLeft: 'auto', fontSize: 11, fontWeight: 700, color: expColor,
            border: `1px solid ${expColor}`, borderRadius: 6, padding: '2px 8px',
          }}>Exposure: {sim.exposure.toUpperCase()}</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <div style={{ fontSize: 10, textTransform: 'uppercase', opacity: 0.6, marginBottom: 4 }}>Leaves your wallet</div>
            {sim.outflows.length ? sim.outflows.map((o, i) => (
              <div key={i} style={{ color: '#ef4444', fontFamily: 'monospace', fontSize: 13 }}>
                − {o.amount} {o.symbol} <span style={{ opacity: 0.55, fontSize: 11 }}>{o.detail || ''}</span>
              </div>
            )) : <div style={{ opacity: 0.55, fontSize: 12 }}>Nothing moves now</div>}
          </div>
          <div>
            <div style={{ fontSize: 10, textTransform: 'uppercase', opacity: 0.6, marginBottom: 4 }}>Comes back</div>
            {sim.inflows.length ? sim.inflows.map((n, i) => (
              <div key={i} style={{ color: '#22c55e', fontFamily: 'monospace', fontSize: 13 }}>
                + {n.amount} {n.symbol}{n.approximate ? ' (min)' : ''} <span style={{ opacity: 0.55, fontSize: 11 }}>{n.detail || ''}</span>
              </div>
            )) : <div style={{ opacity: 0.55, fontSize: 12 }}>—</div>}
          </div>
        </div>

        {sim.exposureNote && (
          <div style={{ marginTop: 8, fontSize: 12, padding: '6px 8px', borderRadius: 6, background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.28)' }}>
            ⚠️ {sim.exposureNote}
          </div>
        )}
        {sim.worstCase && (
          <div style={{ marginTop: 8, fontSize: 12, opacity: 0.85 }}>
            <strong style={{ color: expColor }}>Worst case:</strong> {sim.worstCase}
          </div>
        )}
        <div style={{ marginTop: 8, fontSize: 11, opacity: 0.55 }}>
          {sim.reversible ? '↺ Reversible' : '⛔ Irreversible once signed'} · simulated from the exact action your Ledger will sign
        </div>
      </div>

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
