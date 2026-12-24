# Black-Scholes-Merton Option Pricer

A one-page tool for pricing European options and watching their Greeks move
live as you drag the sliders. Plain HTML/CSS/JS, no backend, no build step,
no dependencies — just static files served by GitHub Pages.

**Live app:** https://erikrodriguez9.github.io/bsm-options-app/

![Screenshot of the option pricer: strategy, stock price, strike, volatility, rate and time inputs; a row with net cost, max profit, max loss and breakeven; a chart of value today and payoff at expiry against stock price; and a row of Greeks.](docs/screenshot.png)

## What it does

- Prices European options with the Black-Scholes-Merton formula (no
  dividends), alone or as a strategy: long call, long put, bull call and bear
  put spreads, straddle, strangle, butterfly and iron condor. The strike sets
  the center and Width (as a % of the strike) sets the other strikes.
- Shows net cost (or credit), maximum profit, maximum loss and breakevens at
  expiry, ignoring interest on the premium.
- Finds the implied volatility of a call or put from its market price, and can
  apply it to the volatility input. When a price has no reliable answer, it
  says why.
- Computes delta, gamma, theta, and vega for the whole position. Everything
  updates live as you drag a slider or type a value.
- Theta is shown **per calendar day** and vega **per 1 percentage point of
  volatility** — the conventions traders actually use, rather than the raw
  per-year / per-100-points units the formulas naturally produce.
- Charts the price (or any Greek) against stock price, with a marker at the
  current spot price. The price chart also shows the payoff at expiry and
  marks each breakeven. A Profit / Loss plot shows the same thing after
  subtracting the cost, today and at expiry. Both axes rescale to fit the current inputs.
- Hover the chart for a crosshair + tooltip, or tab to it and use the arrow
  keys — same information either way. "Show values on hover" switches the
  tooltip off. A collapsible data table underneath covers the
  no-hover/no-JS-interaction case.
- Has a Study Mode: flashcards for the terms behind options, the model, the
  Greeks, volatility and the strategies, each with a definition and why it
  matters. Link straight to it with `#study`.
- Has a night mode, switched from the header and remembered between visits.
- Degrades gracefully at the edges: time-to-expiry of 0 collapses exactly to
  intrinsic value, volatility of 0 collapses to the deterministic
  risk-free-growth payoff, and nothing on the page ever shows `NaN`.

## Project structure

```
index.html      Page structure and layout
style.css       All styling, day and night (IE University's brand
                colors — see below)
bsm.js          Pure math: normal CDF, d1/d2, pricing, and Greeks.
                No DOM, no state — just functions in, numbers out.
position.js     Strategies: builds a position's legs, totals their price and
                Greeks using bsm.js, and works out payoff and breakevens.
implied-vol.js  Solves for the volatility that matches a market price.
chart-range.js  Picks the stock-price range for the chart's x-axis.
app.js          Wires the DOM (inputs, readouts, chart) to the above.
study-cards.js  The flashcards' text.
study.js        Shows Study Mode and flips the cards.
test/           node:test suite — run with `npm test`
```

`bsm.js` is deliberately kept free of any DOM or browser dependency so it can
be imported and unit-tested directly under Node, independent of the UI.

## Running it locally

No build step — just serve the directory and open it:

```sh
python3 -m http.server 8000
# then open http://localhost:8000/
```

(Opening `index.html` directly via `file://` won't work — ES module imports
require an HTTP server.)

## Tests

```sh
npm test
```

Runs on Node's built-in test runner (`node:test`), no dependencies to
install. Covers:

- Known textbook values (S=42, K=40, r=10%, σ=20%, T=0.5 → call ≈ $4.76,
  put ≈ $0.81; and the Greeks case S=49, K=50, r=5%, σ=20%, T=0.3846).
- Put-call parity, both exactly and across a grid of other inputs.
- Each Greek cross-checked against the central finite-difference derivative
  of the pricing functions — an independent check that doesn't just trust
  the closed-form formulas are self-consistent.
- A 3,000-combination sweep across the full slider range (stock price,
  strike, volatility, rate, and time to expiry, including volatility and
  time near zero) asserting every output stays finite and within its valid
  bounds. This is what "no NaN at slider limits" means as an actual
  regression test.

## Design

Colors are IE University's official brand palette (navy `#00338D` /
Pantone 287C and cyan `#0097DC` / Pantone 2925C), taken from IE's published
brand guide. Night mode keeps the cyan and swaps the navy ink for a light
blue on dark navy panels. Chart colors and contrast were checked against
WCAG and colorblind-safety targets rather than chosen by eye.

## Out of scope (for now)

Monte Carlo pricing and dividends.

## Deployment

Static files on GitHub Pages, served from the `main` branch. Every push to
`main` redeploys automatically.
