// Free, keyless DeFi yield data (DeFiLlama). Used by the copilot to
// answer "where should my idle stablecoins go?".
export interface YieldPool {
  project: string;
  chain: string;
  symbol: string;
  apy: number;
}

const FALLBACK: YieldPool = { project: 'aave-v3', chain: 'Base', symbol: 'USDC', apy: 5.2 };

/** Best relatively-safe USDC yield across major chains. */
export async function getBestStableYield(): Promise<YieldPool> {
  try {
    const res = await fetch('https://yields.llama.fi/pools', { cache: 'no-store' });
    const json = await res.json();
    const pools = (json.data || []) as any[];
    const safe = pools
      .filter((p) => p.symbol === 'USDC' && p.stablecoin && (p.ilRisk === 'no' || !p.ilRisk) && p.apy > 0 && p.apy < 25 && p.tvlUsd > 5_000_000)
      .sort((a, b) => b.apy - a.apy);
    const top = safe[0];
    if (!top) return FALLBACK;
    return { project: top.project, chain: top.chain, symbol: top.symbol, apy: Math.round(top.apy * 10) / 10 };
  } catch {
    return FALLBACK;
  }
}
