/**
 * What to tell the user about a run Auto-sell just started. No imports, so
 * the tests exercise this file itself.
 *
 * Only AD_POSTED and CONVERT_FAILED are settled. Everything else needs the
 * user, and must not read as success.
 */
export function runReport(run: {
  state: string;
  amountSol: string;
  fiat: string;
  triggerPrice: string;
  usdtReceived: string | null;
  lastError: string | null;
}): { title: string; body: string } {
  const why = run.lastError ? ` ${run.lastError}` : '';

  if (run.state === 'AD_POSTED') {
    return {
      title: 'Auto-sell: sale ad is live',
      body: `${run.amountSol} SOL became ${run.usdtReceived} USDT, on sale at ${run.triggerPrice} ${run.fiat}. Orders and releasing the USDT stay manual in Binance. Auto-sell is now off.`,
    };
  }
  if (run.state === 'CONVERT_FAILED') {
    return {
      title: 'Auto-sell: exchange failed',
      body: `${run.amountSol} SOL was not converted.${why} Auto-sell is now off.`,
    };
  }
  return {
    title: 'Auto-sell needs your attention',
    body: `The run for ${run.amountSol} SOL is not finished.${why} Open Auto-sell to check it. Auto-sell is now off.`,
  };
}
