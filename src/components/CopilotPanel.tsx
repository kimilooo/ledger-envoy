import { useState, useRef, useEffect } from 'react';
import { QUICK_COMMANDS } from '../lib/quick-commands';
import { useT } from '../lib/i18n';
import type { Step } from '../lib/agent';

// The agent: a goal input, ready-made quick actions, and the agent's
// live narration as it plans and executes.
export default function CopilotPanel({
  steps,
  isRunning,
  onGoal,
}: {
  steps: Step[];
  isRunning: boolean;
  onGoal: (goal: string) => void;
}) {
  const { t } = useT();
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [steps, isRunning]);

  const submit = () => {
    if (input.trim() && !isRunning) { onGoal(input.trim()); setInput(''); }
  };

  return (
    <div className="copilot">
      <div className="label">{t('cp.title')}</div>

      <div className="quick">
        {QUICK_COMMANDS.map((q) => (
          <button key={q.key} className="chip" disabled={isRunning} onClick={() => onGoal(q.goal)} title={t(`qc.${q.key}.hint`)}>
            {t(`qc.${q.key}.label`)}
          </button>
        ))}
      </div>

      <div className="steps">
        {steps.length === 0 && (
          <div className="steps-empty">{t('cp.empty')}</div>
        )}
        {steps.filter((s) => s.text.trim()).map((s) => (
          <div key={s.id} className={`step ${s.role}`}>
            {s.role === 'tool' ? <span className="step-tool">{s.text}</span> : s.text}
          </div>
        ))}
        {isRunning && <div className="step agent thinking">{t('cp.thinking')}</div>}
        <div ref={endRef} />
      </div>

      <div className="goal-input">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder={t('cp.placeholder')}
          disabled={isRunning}
        />
        <button className="btn-accent" onClick={submit} disabled={isRunning || !input.trim()}>{t('cp.run')}</button>
      </div>
    </div>
  );
}
