import { DeviceManagementKitBuilder, ConsoleLogger, type DeviceManagementKit } from '@ledgerhq/device-management-kit';
import { speculosTransportFactory } from '@ledgerhq/device-transport-kit-speculos';
import { webHidTransportFactory } from '@ledgerhq/device-transport-kit-web-hid';

export type DeviceMode = 'speculos' | 'webhid';

// One DMK per transport, reused across connect + sign so the WebHID session
// established on "Connect" is still valid when you sign.
const cache: Partial<Record<DeviceMode, DeviceManagementKit>> = {};

// Build (or reuse) a DMK instance for the chosen transport:
//  - 'speculos' → the local emulator (default demo device)
//  - 'webhid'   → a real Ledger plugged in over USB (browser WebHID)
export function getDMK(mode: DeviceMode = 'speculos', speculosUrl = 'http://localhost:5000'): DeviceManagementKit {
  if (cache[mode]) return cache[mode]!;
  const builder = new DeviceManagementKitBuilder().addLogger(new ConsoleLogger());
  if (mode === 'webhid') builder.addTransport(webHidTransportFactory);
  else builder.addTransport(speculosTransportFactory(speculosUrl));
  const dmk = builder.build();
  cache[mode] = dmk;
  return dmk;
}

// Is WebHID (real-device USB) available in this browser?
export function isWebHidSupported(): boolean {
  return typeof navigator !== 'undefined' && 'hid' in navigator;
}

// Discover a device and open a session. For 'webhid' this MUST be called from a
// user gesture (a click) — it opens the browser's device picker. Returns the
// session id used to build a signer.
export function connectDevice(dmk: DeviceManagementKit, mode: DeviceMode): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    let sub: { unsubscribe: () => void } | null = null;
    let settled = false;
    const finish = (ok: boolean, val: any) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      setTimeout(() => sub?.unsubscribe(), 0);
      ok ? resolve(val) : reject(val);
    };
    const timer = setTimeout(
      () => finish(false, new Error('No Ledger found. Plug it in, unlock it, open the Ethereum app, then try again.')),
      mode === 'webhid' ? 60000 : 9000,
    );
    const obs: any = mode === 'webhid' ? dmk.startDiscovering({}) : dmk.listenToAvailableDevices({});
    sub = obs.subscribe({
      next: (d: any) => {
        const device = Array.isArray(d) ? d[0] : d;
        if (!device || settled) return;
        dmk.connect({ device }).then((sid) => finish(true, sid)).catch((e) => finish(false, e));
      },
      error: (e: any) => finish(false, e),
    });
  });
}
