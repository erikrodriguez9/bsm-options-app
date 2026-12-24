// Picks the stock-price range the chart's x-axis covers. No DOM, no state.

const MIN_PRICE = 0.01; // the formulas need S > 0

/**
 * The range always contains the current price S, the strike K, and the
 * discounted strike K*e^(-rT) (where the curve bends when volatility is
 * low). Room on each side is three standard deviations of the stock's move
 * by expiry, limited to 25%-100% of the strike so that very low volatility
 * doesn't zoom in to nothing and very high volatility doesn't zoom out
 * until the bend is invisible.
 */
export function stockPriceRange({ S, K, r, sigma, T }) {
  const pvK = K * Math.exp(-r * T);
  const room = K * Math.min(1, Math.max(0.25, 3 * sigma * Math.sqrt(T)));
  // S only needs a small gap from the edge, not the full room.
  const gap = room * 0.1;
  return {
    min: Math.max(MIN_PRICE, Math.min(K - room, pvK - room, S - gap)),
    max: Math.max(K + room, pvK + room, S + gap),
  };
}
