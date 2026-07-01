// ──────────────────────────────────────────────────────────────────────────
//  apdu-guard.ts — prove the device actually clear-signed.
//
//  Loading filters isn't enough: we also need evidence the DEVICE consumed
//  them. app-ethereum receives EIP-712 filter descriptors over the filtering
//  APDU (CLA/INS = 0xE0 0x1E). If we never see an e01e exchange, the curated
//  view never rendered and the result was a blind sign — which we reject
//  instead of reporting as "clear-signed".
//
//  Usage: wrap the raw transport's exchange() so every APDU passes through the
//  watcher, then call assertClearSigned() after signing.
// ──────────────────────────────────────────────────────────────────────────

const EIP712_FILTERING_APDU = 'e01e';

export class FilteringWatcher {
  sawFiltering = false;
  private count = 0;

  /** Feed every outgoing APDU here (hex string or bytes). */
  observe(apdu: string | Uint8Array): void {
    const hex =
      typeof apdu === 'string'
        ? apdu.toLowerCase()
        : Array.from(apdu, (b) => b.toString(16).padStart(2, '0')).join('');
    if (hex.startsWith(EIP712_FILTERING_APDU)) {
      this.sawFiltering = true;
      this.count += 1;
    }
  }

  get filterApduCount(): number {
    return this.count;
  }

  reset(): void {
    this.sawFiltering = false;
    this.count = 0;
  }

  /** Throw unless the device received at least one filtering APDU. */
  assertClearSigned(): void {
    if (!this.sawFiltering) {
      throw new Error(
        'Device did not clear-sign (no EIP-712 filtering APDUs observed) — refusing to record it as signed.',
      );
    }
  }
}

/**
 * Wrap a transport-like object exposing async exchange(apdu): every APDU is
 * observed by `watcher` before being forwarded. Works with hw-transport-style
 * transports and any shim that speaks exchange().
 */
export function withFilteringWatcher<
  T extends { exchange: (apdu: Uint8Array) => Promise<Uint8Array> },
>(transport: T, watcher: FilteringWatcher): T {
  const original = transport.exchange.bind(transport);
  transport.exchange = async (apdu: Uint8Array) => {
    watcher.observe(apdu);
    return original(apdu);
  };
  return transport;
}
