import { useEffect, useState } from 'react';
import { screenUrl, pressButton } from '../lib/speculos';
import { useT } from '../lib/i18n';
import type { DeviceMode } from '../lib/ledger-dmk';

// "YOUR LEDGER" — either the live Speculos emulator screen (with buttons that
// press the real emulated device) or a real Ledger connected over USB (WebHID),
// which you review and approve on the physical device itself.
export default function DeviceScreen({
  mode,
  live,
  connected,
  connecting,
  webhidSupported,
  onSelectMode,
  onConnect,
}: {
  mode: DeviceMode;
  live: boolean;
  connected: boolean;
  connecting: boolean;
  webhidSupported: boolean;
  onSelectMode: (m: DeviceMode) => void;
  onConnect: () => void;
}) {
  const { t } = useT();
  const [bust, setBust] = useState(0);
  useEffect(() => {
    if (mode !== 'speculos' || !live) return;
    const id = setInterval(() => setBust(Date.now()), 700);
    return () => clearInterval(id);
  }, [mode, live]);

  const sub = mode === 'webhid' ? (connected ? 'CONNECTED' : 'USB') : live ? 'LIVE' : 'PREVIEW';

  return (
    <div className="device">
      <div className="device-head">
        <div className="label">{t('dev.your')} · {sub}</div>
        <div className="mode-toggle">
          <button className={mode === 'speculos' ? 'on' : ''} onClick={() => onSelectMode('speculos')}>{t('dev.emulator')}</button>
          <button className={mode === 'webhid' ? 'on' : ''} onClick={() => onSelectMode('webhid')}>{t('dev.real')}</button>
        </div>
      </div>

      <div className="device-shell">
        {mode === 'webhid' ? (
          // ── Real Ledger over USB ──
          <>
            <div className="device-screen real">
              <div className="d-icon">{connected ? '🔒' : '⇄'}</div>
              <div className="d-title">{connected ? t('dev.connectedTitle') : t('dev.connectTitle')}</div>
              <div className="d-sub">
                {connected ? t('dev.reviewApprove') : webhidSupported ? t('dev.plugin') : t('dev.useChrome')}
              </div>
            </div>
            {!connected && (
              <button className="btn-accent lg connect-btn" onClick={onConnect} disabled={connecting || !webhidSupported}>
                {connecting ? t('dev.waiting') : t('dev.connectBtn')}
              </button>
            )}
            <div className="device-note">
              {connected ? t('dev.noteConnected') : t('dev.noteDisconnected')}
            </div>
          </>
        ) : (
          // ── Emulator (Speculos) ──
          <>
            {live ? (
              <img className="device-screen-img" src={screenUrl(bust)} alt="Ledger device screen" />
            ) : (
              <div className="device-screen">
                <div className="d-icon">◆</div>
                <div className="d-title">Ethereum</div>
                <div className="d-sub">{t('dev.appReady')}</div>
                <div className="d-arrow">›</div>
              </div>
            )}

            <div className="device-buttons">
              <button className="d-btn" onClick={() => pressButton('left')}><span className="d-glyph">◂</span><span>{t('dev.back')}</span></button>
              <button className="d-btn approve" onClick={() => pressButton('both')}><span className="d-glyph">✓</span><span>{t('dev.approve')}</span></button>
              <button className="d-btn" onClick={() => pressButton('right')}><span className="d-glyph">▸</span><span>{t('dev.next')}</span></button>
            </div>
            <div className="device-note">{t('dev.pressReal')}</div>
          </>
        )}
      </div>
    </div>
  );
}
