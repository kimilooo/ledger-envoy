// Live Ledger device screen + real button presses, routed through the
// cli-server bridge (which reaches Speculos server-side and sends CORS
// headers) so the browser never hits a cross-origin wall.
// Speculos itself runs at http://localhost:5001 (set in cli-server.js).
const BRIDGE = 'http://localhost:3002';

/** URL of the live device screen PNG (append a cache-buster when polling). */
export function screenUrl(bust?: number): string {
  return `${BRIDGE}/api/device/screen${bust ? `?t=${bust}` : ''}`;
}

export type Button = 'left' | 'right' | 'both';

/** Press a physical device button (left = back, right = next, both = approve). */
export async function pressButton(which: Button): Promise<void> {
  await fetch(`${BRIDGE}/api/device/button`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ which }),
  }).catch(() => {});
}

/** Text currently shown on the device screen (joined), via the bridge. */
export async function screenText(): Promise<string> {
  try {
    const res = await fetch(`${BRIDGE}/api/device/events`, { cache: 'no-store' });
    if (!res.ok) return '';
    const j = await res.json();
    return String(j.text || '');
  } catch {
    return '';
  }
}

export async function isDeviceLive(): Promise<boolean> {
  try {
    const res = await fetch(`${BRIDGE}/api/device/live`, { cache: 'no-store' });
    if (!res.ok) return false;
    const j = await res.json();
    return !!j.live;
  } catch {
    return false;
  }
}
