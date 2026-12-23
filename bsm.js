// Pure maths for Black-Scholes-Merton. No DOM, no state, no side effects.
// Conventions: S spot, K strike, r continuously compounded rate, sigma annual
// volatility (0.20 = 20%), T time to expiry in years.

export const SQRT_2PI = Math.sqrt(2 * Math.PI);

/** Standard normal probability density function. */
export function normPdf(x) {
  return Math.exp(-0.5 * x * x) / SQRT_2PI;
}
