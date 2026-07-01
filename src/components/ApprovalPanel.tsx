import type { PendingAction } from '../lib/agent';
import { useT } from '../lib/i18n';

// "WHAT YOU'RE SIGNING" — mirrors the clear-signed fields the Ledger
// device shows, so approval is informed, not blind.
export default function ApprovalPanel({ action }: { action: PendingAction }) {
  const { t } = useT();
  return (
    <div className="signing">
      <div className="label">{t('ap.title')}</div>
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
