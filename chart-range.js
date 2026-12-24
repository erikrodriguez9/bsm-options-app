// Picks the stock-price range the chart's x-axis covers. No DOM, no state.

const MIN_PRICE = 0.01; // the formulas need S > 0

/**
 * The range always contains the current price S, every strike, and every
 * discounted strike (strike * e^(-rT), where the curve bends when
 * volatility is low). Room on each side of the middle strike is three
 * standard deviations of the stock's move by expiry, limited to 25%-100% of
 * that strike so that very low volatility doesn't zoom in to nothing and
 * very high volatility doesn't zoom out until the bend is invisible. Outer
 * strikes always get at least the 25% margin. Breakevens, if given, are kept
 * in view too.
 */
export function stockPriceRange({ S, strikes, r, sigma, T, breakevens = [] }) {
  const low = Math.min(...strikes);
  const high = Math.max(...strikes);
  const mid = (low + high) / 2;
  const margin = 0.25 * mid;
  const room = Math.min(mid, Math.max(margin, 3 * sigma * Math.sqrt(T) * mid));
  const discount = Math.exp(-r * T);
  // S and breakevens only need a small gap from the edge, not the full room.
  const gap = room * 0.1;
  const down = Math.min(1, discount);
  const up = Math.max(1, discount);
  return {
    min: Math.max(MIN_PRICE, Math.min(mid * down - room, low * down - margin, ...[S, ...breakevens].map((p) => p - gap))),
    max: Math.max(mid * up + room, high * up + margin, ...[S, ...breakevens].map((p) => p + gap)),
  };
}
