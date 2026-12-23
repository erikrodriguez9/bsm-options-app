# Black-Scholes-Merton Option Pricer

A one-page tool for pricing European options and watching their Greeks move
live as you drag the sliders. Plain HTML/CSS/JS, no backend, no build step,
no dependencies — just static files served by GitHub Pages.

**Live app:** https://erikrodriguez9.github.io/bsm-options-app/

![Screenshot of the option pricer: sliders for S, K, volatility, rate and time to expiry; a Price & Greeks panel; and a chart of price vs. stock price with a marker at the current price.](docs/screenshot.png)

## What it does

- Prices European calls and puts with the Black-Scholes-Merton formula
  (no dividends).
- Computes delta, gamma, theta, and vega, and updates all of it live as you
  move any slider or toggle between call and put.
- Theta is shown **per calendar day** and vega **per 1 percentage point of
  volatility** — the conventions traders actually use, rather than the raw
  per-year / per-100-points units the formulas naturally produce.
- Charts the price (or any Greek) against stock price, with a marker at the
  current spot price. Hover for a crosshair + tooltip, or tab to the chart
  and use the arrow keys — same information either way. A collapsible data
  table underneath covers the no-hover/no-JS-interaction case.
- Degrades gracefully at the edges: time-to-expiry of 0 collapses exactly to
  intrinsic value, volatility of 0 collapses to the deterministic
  risk-free-growth payoff, and nothing on the page ever shows `NaN`.

## Project structure

```
index.html   Page structure and layout
style.css    All styling (IE University's brand colors — see below)
bsm.js       Pure math: normal CDF, d1/d2, pricing, and Greeks.
             No DOM, no state — just functions in, numbers out.
app.js       Wires the DOM (sliders, toggle, chart) to bsm.js.
test/        node:test suite — run with `npm test`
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
brand guide. Chart colors and contrast were checked against WCAG and
colorblind-safety targets rather than chosen by eye.

## Out of scope (for now)

Payoff diagrams, spreads, implied volatility, Monte Carlo pricing, and
dividends. A planned next feature is a toggle that explains each input and
output in plain language — short definitions with illustrations, like a
study-guide/flashcard mode for anyone learning the model.

## Deployment

Static files on GitHub Pages, served from the `main` branch. Every push to
`main` redeploys automatically.
