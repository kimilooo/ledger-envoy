// Ready-made goals the user can tap instead of typing. `key` drives the
// translated label/hint (see i18n `qc.*`); `goal` stays in English because the
// agent/planner parses English keywords from it.
export interface QuickCommand {
  key: string;
  goal: string;
}

export const QUICK_COMMANDS: QuickCommand[] = [
  { key: 'balances', goal: 'Show me my balances across my accounts.' },
  { key: 'swap', goal: 'Swap 0.1 ETH to USDC using the best available quote.' },
  { key: 'rebalance', goal: 'Rebalance my portfolio to roughly 50% ETH and 50% BTC.' },
  { key: 'yield', goal: 'Find the best safe yield for my idle USDC and prepare the move.' },
  { key: 'history', goal: 'Show my recent transaction history.' },
  { key: 'genuine', goal: 'Run a genuine check on my Ledger device.' },
];
