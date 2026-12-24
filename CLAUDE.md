# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A one-page Black-Scholes-Merton option pricer (European options, no dividends). Plain HTML/CSS/JS ES modules: no backend, build step, linter or dependencies.

## Commands

```sh
npm test                                                    # all tests (node:test)
node --test test/bsm.test.js                                # one file
node --test --test-name-pattern="put-call" test/*.test.js   # tests by name
python3 -m http.server 8000                                 # serve at http://localhost:8000/
```

- Opening `index.html` via `file://` doesn't work; ES module imports need a server.
- `http.server` sends no `Cache-Control`, so a browser can mix a cached old `app.js` with new HTML/CSS. If a change seems to do nothing, hard-reload or serve with `Cache-Control: no-store` before debugging the code.

## Deployment

GitHub Pages serves the `main` branch, so every push to `main` goes live at https://erikrodriguez9.github.io/bsm-options-app/.

## Architecture

`bsm.js` (pricing and Greeks for one option), `position.js` (strategies made of several options), `implied-vol.js` and `chart-range.js` (the chart's x-axis range) are pure: no DOM or state, so Node can test them directly. `app.js` (the calculator) and `study.js` hold the DOM code and have no automated tests; check UI changes in a browser.

**Data flow:** every input change calls `recompute()` in `app.js`, which updates the readouts and chart. `values` holds the inputs and is the source of truth, not the sliders, which can only hold multiples of their step. `renderChart()` caches its samples and scales in `lastSamples`, which the pointer and keyboard crosshair handlers use.

**Number fields:** while typing, the field's text is left alone and the model uses the number held to the slider's range; empty or invalid text is ignored. The text is corrected on blur or Enter.

**Positions:** a single option is just a one-leg position. `readInputs()` builds `inputs.legs` from the chosen entry in `STRATEGIES`, and everything downstream works on legs. To add a strategy, add it to `STRATEGIES` and to the `#strategy` menu in `index.html`. Width is a fraction of the strike, so strikes stay positive. A negative price means a net credit. `payoffSummary()` gets max profit, max loss and breakevens exactly from the legs, not from chart samples; `Infinity` means unlimited. On the chart, Price shows gross value and payoff, and Profit / Loss subtracts `inputs.cost` from both. In either one the solid line is today and the dashed line is expiry (`EXPIRY_LINES` in `app.js`).

**Implied volatility:** single options only. `impliedVol()` returns a status rather than throwing or returning `NaN`, and `updateImpliedVol()` turns each status into a message. It refuses to answer when a half-cent change in price would move the result by more than 5 points.

**Study Mode:** `study.js` swaps `main` for `#study-view` based only on the `#study` URL hash. It is independent of `app.js`, which skips drawing the chart while it is hidden and redraws when it reappears. Card text is data in `study-cards.js`; a new strategy needs a card (a test checks this). Card text describes this app's units and limits, so update it if those change.

**Units:** `bsm.js` takes `sigma` and `r` as decimals and returns raw theta (per year) and vega (per 1.00 of volatility). The inputs use percentages; `readInputs()` converts them. `positionMetric()` in `position.js` converts to display units (theta per calendar day, vega per 1 percentage point). Readouts and chart both go through `metricAt()` (a thin wrapper around it) and `METRICS`, so they can't disagree.

**Edge cases:** `T <= 0` and `sigma <= 0` are handled explicitly in each pricing/Greek function. Nothing on the page may show `NaN`. `test/edge-cases.test.js` sweeps the slider limits, which are hard-coded there; update them if the `min`/`max` values in `index.html` change.

## Layout and styling constraints

- **Chart size:** the chart height is set only in CSS (`#chart-svg`), as the viewport height minus everything else on the page, so changing the height of any other row means adjusting that number. `renderChart()` draws in real pixels at that size and a `ResizeObserver` redraws it.
- **Themes:** colors are CSS variables on `:root`, overridden in `:root[data-theme="dark"]`. Use variables rather than literal colors so both modes work. `--navy` is a role (strong text and filled buttons), and is light blue in night mode. Day mode is the default regardless of the OS setting. An inline script in `index.html` applies the saved theme before first paint; `app.js` handles the button.
- **Brand:** the palette is IE University's (navy `#00338D`, cyan `#0097DC`).
- **Sliders:** the track and thumb are custom-drawn, with separate WebKit and Firefox rules to keep in sync. The blue fill comes from `--fill`, set by `updateSliderFills()`.
- **SVG `hidden`:** browsers don't apply `[hidden]` styling to SVG elements; the `#chart-svg [hidden]` rule does it.
- **Fit on one screen:** everything must fit without scrolling at 1150x670, for every strategy. One column at 760px and below.
- **Cards:** separated from the page by background shade only, with no outlines or shadows.

## Scope

Out of scope for now: Monte Carlo pricing and dividends.
