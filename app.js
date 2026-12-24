// Wiring between the DOM and the pure maths in position.js, bsm.js,
// implied-vol.js and chart-range.js.
import {
  STRATEGIES, buildLegs, positionMetric, payoffAtExpiry, payoffSummary,
} from './position.js';
import { stockPriceRange } from './chart-range.js';
import { impliedVol } from './implied-vol.js';

const status = document.getElementById('status');

// --- Inputs. Each has a slider and a number field that stay in sync. ---

// Values as shown: sigma, r and width are percentages, converted to decimals
// in readInputs(). `decimals` is the precision a typed value is kept to;
// `pad` keeps trailing zeros. This is the source of truth rather than the
// slider, which can only hold multiples of its step.
const INPUTS = {
  S: { decimals: 2, pad: true },
  K: { decimals: 2, pad: true },
  sigma: { decimals: 2, pad: false },
  r: { decimals: 2, pad: true },
  T: { decimals: 3, pad: true },
  width: { decimals: 2, pad: false },
};
const values = {};

for (const [key, input] of Object.entries(INPUTS)) {
  input.slider = document.getElementById(key);
  input.field = document.getElementById(`${key}-field`);
  input.min = Number(input.slider.min);
  input.max = Number(input.slider.max);
  for (const attr of ['min', 'max', 'step']) input.field[attr] = input.slider[attr];
  values[key] = Number(input.slider.value);
  showInField(key);

  input.slider.addEventListener('input', () => {
    values[key] = Number(input.slider.value);
    showInField(key);
    recompute();
  });

  // While typing, the text is left alone. The model uses the number typed,
  // held to the slider's range; empty or invalid text changes nothing.
  input.field.addEventListener('input', () => {
    const typed = input.field.valueAsNumber;
    if (!Number.isFinite(typed)) return;
    const inRange = Math.min(input.max, Math.max(input.min, typed));
    values[key] = Number(inRange.toFixed(input.decimals));
    input.slider.value = values[key];
    recompute();
  });

  // On blur or Enter, the text becomes the value actually in use.
  input.field.addEventListener('blur', () => showInField(key));
  input.field.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') showInField(key);
  });
}

function showInField(key) {
  const { field, decimals, pad } = INPUTS[key];
  field.value = pad ? values[key].toFixed(decimals) : String(values[key]);
}

const strategySelect = document.getElementById('strategy');
const legsText = document.getElementById('strategy-legs');
const widthControl = document.getElementById('width-control');
const widthDollars = document.getElementById('width-dollars');

strategySelect.addEventListener('change', recompute);

/** Describes the legs, and shows Width only for strategies that use it. */
function updateStrategyControls({ strategy, legs, K, width }) {
  widthControl.hidden = !STRATEGIES[strategy].usesWidth;
  widthDollars.textContent = `($${(K * width).toFixed(2)})`;
  const text = legs
    .map(({ type, qty, strike }) => {
      const n = Math.abs(qty);
      return `${qty > 0 ? 'buy' : 'sell'} ${n > 1 ? `${n} × ` : ''}$${strike.toFixed(2)} ${type}`;
    })
    .join(', ');
  legsText.textContent = text[0].toUpperCase() + text.slice(1);
}

// --- Implied volatility: finds the volatility that matches a market price.
// Single options only, since a strategy's price can match more than one. ---

const marketPrice = document.getElementById('market-price');
const marketPriceValue = document.getElementById('market-price-value');
const ivUnavailable = document.getElementById('iv-unavailable');
const ivRow = document.getElementById('iv-row');
const ivResult = document.getElementById('iv-result');
const ivApply = document.getElementById('iv-apply');

let ivPercent = null; // the result, in the volatility field's units and precision

function updateImpliedVol({ legs, S, r, T }) {
  const isSingle = legs.length === 1;
  marketPriceValue.hidden = !isSingle;
  ivUnavailable.hidden = isSingle;
  ivRow.hidden = !isSingle;
  ivPercent = null;
  ivApply.hidden = true;
  if (!isSingle) return;

  const price = marketPrice.valueAsNumber;
  if (!Number.isFinite(price)) {
    ivResult.textContent = 'Enter a price to find its implied volatility.';
    return;
  }

  const { type, strike } = legs[0];
  const { status, sigma, limit } = impliedVol({ type, price, S, K: strike, r, T });
  if (status !== 'ok') {
    ivResult.textContent = {
      expired: 'No time left, so volatility has no effect.',
      below: `Too low. This ${type} is worth at least ${formatValue('price', limit)}.`,
      above: `Too high. This ${type} must be worth less than ${formatValue('price', limit)}.`,
      tooHigh: 'Implied volatility is over 500%.',
      insensitive: 'Volatility barely changes this price, so there is no reliable answer.',
    }[status];
    return;
  }

  ivPercent = Number((sigma * 100).toFixed(INPUTS.sigma.decimals));
  const isOverLimit = ivPercent > INPUTS.sigma.max;
  ivResult.textContent =
    `Implied volatility ${ivPercent.toFixed(2)}%${isOverLimit ? ` (over the ${INPUTS.sigma.max}% limit)` : ''}`;
  ivApply.hidden = false;
  ivApply.disabled = isOverLimit || ivPercent === values.sigma;
}

marketPrice.addEventListener('input', recompute);
ivApply.addEventListener('click', () => {
  values.sigma = ivPercent;
  INPUTS.sigma.slider.value = ivPercent;
  showInField('sigma');
  recompute();
});

/** Current inputs in model units, plus the position's legs. */
function readInputs() {
  const inputs = {
    strategy: strategySelect.value,
    S: values.S,
    K: values.K,
    sigma: values.sigma / 100,
    r: values.r / 100,
    T: values.T,
    width: values.width / 100,
  };
  inputs.legs = buildLegs(inputs.strategy, inputs);
  return inputs;
}

/** Exposes each slider's position (0 to 1) to the CSS that draws its blue fill. */
function updateSliderFills() {
  for (const { slider, min, max } of Object.values(INPUTS)) {
    slider.style.setProperty('--fill', (Number(slider.value) - min) / (max - min));
  }
}

// --- Night mode. The saved choice is applied in index.html's <head>. ---

const themeToggle = document.getElementById('theme-toggle');

function isNight() {
  return document.documentElement.dataset.theme === 'dark';
}

/** The button names the mode it switches to. */
function updateThemeToggle() {
  themeToggle.textContent = isNight() ? 'Day mode' : 'Night mode';
}

themeToggle.addEventListener('click', () => {
  const theme = isNight() ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('theme', theme);
  } catch { /* storage blocked: the choice just won't be remembered */ }
  updateThemeToggle();
});
updateThemeToggle();

// --- Shared metric evaluation, used by both the readouts and the chart so
// they can never disagree about what "Theta" or "Vega" means. ---

const METRICS = {
  price: { label: 'Price', title: 'Stock Price vs Option Price', unit: '', decimals: 2, dollar: true },
  profit: { label: 'Profit today', title: 'Stock Price vs Profit / Loss', unit: '', decimals: 2, dollar: true },
  delta: { label: 'Delta', title: 'Stock Price vs Delta', unit: '', decimals: 3, dollar: false },
  gamma: { label: 'Gamma', title: 'Stock Price vs Gamma', unit: '', decimals: 4, dollar: false },
  theta: { label: 'Theta', title: 'Stock Price vs Theta', unit: '/day', decimals: 4, dollar: true },
  vega: { label: 'Vega', title: 'Stock Price vs Vega', unit: '/1% vol', decimals: 4, dollar: true },
};

/**
 * Value of `key` for the current position at stock price S, in display units.
 * Profit is the position's value less what it cost to open (inputs.cost).
 */
function metricAt(key, S, inputs) {
  if (key === 'profit') return metricAt('price', S, inputs) - inputs.cost;
  return positionMetric(key, S, inputs.legs, inputs);
}

function formatValue(key, value) {
  if (!Number.isFinite(value)) return '—';
  const { decimals, dollar } = METRICS[key];
  const text = Math.abs(value).toFixed(decimals);
  // Round before signing: a value like -1e-9 rounds to "0.0000" at this
  // precision, and showing "-$0.0000" reads as a bug even though the
  // underlying number is correct. Drop the sign once rounding erases it.
  const sign = value < 0 && parseFloat(text) !== 0 ? '-' : '';
  return dollar ? `${sign}$${text}` : `${sign}${text}`;
}

// --- Summary and Greeks rows. ---

const costLabel = document.getElementById('cost-label');
const results = {
  price: document.getElementById('out-price'),
  maxProfit: document.getElementById('out-max-profit'),
  maxLoss: document.getElementById('out-max-loss'),
  breakeven: document.getElementById('out-breakeven'),
  delta: document.getElementById('out-delta'),
  gamma: document.getElementById('out-gamma'),
  theta: document.getElementById('out-theta'),
  vega: document.getElementById('out-vega'),
};

/**
 * Sets a readout's text and, only when the displayed value actually
 * changes, briefly tags it `.is-updating` so the CSS color transition has a
 * real state change to animate -- a bare CSS transition can't react to text
 * content changing on its own.
 */
function setReadout(el, text) {
  if (el.textContent === text) return;
  el.textContent = text;
  el.classList.add('is-updating');
  clearTimeout(el._updateTimer);
  el._updateTimer = setTimeout(() => el.classList.remove('is-updating'), 160);
}

function recompute() {
  const inputs = readInputs();
  updateSliderFills();
  updateStrategyControls(inputs);
  updateImpliedVol(inputs);

  // A position that pays you to open it has a negative price: show it as a
  // positive credit. Amounts that round to $0.00 stay a cost.
  const cost = metricAt('price', inputs.S, inputs);
  const isCredit = cost <= -0.005;
  costLabel.textContent = isCredit ? 'Net credit' : 'Net cost';
  setReadout(results.price, formatValue('price', isCredit ? -cost : cost));

  inputs.cost = cost;
  inputs.payoff = payoffSummary(inputs.legs, cost);
  const { maxProfit, maxLoss, breakevens } = inputs.payoff;
  const money = (v) => (v === Infinity ? 'Unlimited' : formatValue('price', v));
  setReadout(results.maxProfit, money(maxProfit));
  setReadout(results.maxLoss, money(maxLoss));
  setReadout(results.breakeven, breakevens.map(money).join(' / ') || 'None');

  for (const key of ['delta', 'gamma', 'theta', 'vega']) {
    setReadout(results[key], formatValue(key, metricAt(key, inputs.S, inputs)));
  }

  status.textContent = `Live — ${STRATEGIES[inputs.strategy].name.toLowerCase()} @ S=${inputs.S.toFixed(2)}`;

  renderChart(inputs);
}

// --- Chart: selected metric vs stock price, marker at current S. Price and
// Profit / Loss also show the position at expiry and the breakevens. ---

const chartMetricSelect = document.getElementById('chart-metric');
const svg = document.getElementById('chart-svg');
const svgNS = 'http://www.w3.org/2000/svg';
const chartTitle = document.getElementById('chart-title');
const chartDesc = document.getElementById('chart-desc');
const chartLegend = document.getElementById('chart-legend');
const legendToday = document.getElementById('legend-today');
const legendExpiry = document.getElementById('legend-expiry');
const gridlinesG = document.getElementById('chart-gridlines');
const axesG = document.getElementById('chart-axes');
const payoffPath = document.getElementById('chart-payoff');
const linePath = document.getElementById('chart-line');
const guideLine = document.getElementById('chart-guide');
const markerDot = document.getElementById('chart-marker');
const markerLabel = document.getElementById('chart-marker-label');
const crosshair = document.getElementById('chart-crosshair');
const hoverDot = document.getElementById('chart-hover-dot');
const tooltip = document.getElementById('chart-tooltip');
const hoverValuesToggle = document.getElementById('hover-values');
const tableHead = document.getElementById('chart-table-head');
const tableBody = document.querySelector('#chart-table tbody');

// The top margin holds the current value's label, clear of both lines. The
// bottom holds two rows: axis ticks, then breakevens.
const MARGIN = { left: 66, right: 22, top: 26, bottom: 44 };
const N_SAMPLES = 121;

// Plots with a second, dashed line for the position at expiry. In both, the
// solid line is today and the dashed line is expiry.
const EXPIRY_LINES = {
  price: { today: 'Value today', expiry: 'Payoff at expiry', at: (S, { legs }) => payoffAtExpiry(S, legs) },
  profit: { today: 'Profit today', expiry: 'Profit at expiry', at: (S, { legs, cost }) => payoffAtExpiry(S, legs) - cost },
};

// The chart is drawn in real pixels at whatever size CSS gives it.
const chartSize = { width: 0, height: 0 };

// Cached from the last render, so pointer/keyboard handlers don't have
// to recompute the curve on every mousemove. `expiryYs` is null for Greeks.
let lastSamples = null; // { xs, ys, expiryYs, key, inputs, xScale, yScale }

function plotBounds() {
  return {
    left: MARGIN.left,
    right: chartSize.width - MARGIN.right,
    top: MARGIN.top,
    bottom: chartSize.height - MARGIN.bottom,
  };
}

function niceTicks(min, max, count = 4) {
  if (min === max) return [min];
  const span = max - min;
  const rawStep = span / count;
  const mag = 10 ** Math.floor(Math.log10(rawStep));
  const norm = rawStep / mag;
  const step = (norm >= 5 ? 5 : norm >= 2 ? 2 : 1) * mag;
  const start = Math.ceil(min / step) * step;
  const ticks = [];
  for (let t = start; t <= max + step * 1e-9; t += step) ticks.push(t);
  return ticks.length ? ticks : [min, max];
}

function clearChildren(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

function svgEl(name, attrs) {
  const el = document.createElementNS(svgNS, name);
  for (const [attr, value] of Object.entries(attrs)) el.setAttribute(attr, value);
  return el;
}

/** Adds an axis label and returns it. */
function addAxisLabel(x, y, content, anchor, extraClass = '') {
  const t = svgEl('text', { x, y, 'text-anchor': anchor, class: `chart-axis-label ${extraClass}`.trim() });
  t.textContent = content;
  axesG.appendChild(t);
  return t;
}

/** Diamonds on the x-axis, with labels below the ticks that never overlap or clip. */
function drawBreakevens(breakevens, xScale, { left, right, bottom }) {
  for (const b of breakevens) {
    const x = xScale(b);
    axesG.appendChild(svgEl('path', {
      d: `M${x},${bottom - 6}L${x + 6},${bottom}L${x},${bottom + 6}L${x - 6},${bottom}Z`,
      class: 'chart-breakeven-mark',
    }));
  }
  const prefix = breakevens.length > 1 && right - left < 400 ? 'BE' : 'Breakeven';
  const labels = breakevens.map((b) => {
    const el = addAxisLabel(xScale(b), bottom + 37, `${prefix} ${formatValue('price', b)}`, 'middle', 'chart-breakeven-label');
    return { el, x: xScale(b), half: el.getBBox().width / 2 };
  });
  // Breakevens are in ascending order. Push right off the previous label,
  // then back left off the chart's edge.
  const space = 12;
  let edge = 0;
  for (const label of labels) {
    label.x = Math.max(label.x, edge + label.half);
    edge = label.x + label.half + space;
  }
  edge = chartSize.width;
  for (const label of labels.reverse()) {
    label.x = Math.min(label.x, edge - label.half);
    edge = label.x - label.half - space;
    label.el.setAttribute('x', label.x);
  }
}

function toPath(points, xScale, yScale) {
  return points
    .map(([s, v], i) => `${i === 0 ? 'M' : 'L'}${xScale(s).toFixed(2)},${yScale(v).toFixed(2)}`)
    .join(' ');
}

function renderChart(inputs) {
  const rect = svg.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  chartSize.width = rect.width;
  chartSize.height = rect.height;
  svg.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);

  const key = chartMetricSelect.value;
  const { label, title, unit } = METRICS[key];
  const { legs, payoff: { breakevens } } = inputs;
  const expiryLine = EXPIRY_LINES[key]; // undefined for Greeks
  const strikes = legs.map((leg) => leg.strike);
  const { min: sMin, max: sMax } = stockPriceRange({ ...inputs, strikes, breakevens });

  const xs = [];
  const ys = [];
  for (let i = 0; i < N_SAMPLES; i++) {
    const s = sMin + ((sMax - sMin) * i) / (N_SAMPLES - 1);
    xs.push(s);
    ys.push(metricAt(key, s, inputs));
  }
  const expiryYs = expiryLine ? xs.map((s) => expiryLine.at(s, inputs)) : null;
  // The expiry line only bends at the strikes, so these points draw it exactly.
  const expiryPoints = expiryLine
    ? [sMin, ...[...strikes].sort((a, b) => a - b), sMax].map((s) => [s, expiryLine.at(s, inputs)])
    : [];

  const allYs = [...ys, ...expiryPoints.map(([, v]) => v)];
  let yMin = Math.min(...allYs);
  let yMax = Math.max(...allYs);
  // Legs that cancel out can leave rounding noise rather than an exact tie.
  if (yMax - yMin < 1e-9) {
    yMin -= 1;
    yMax += 1;
  } else {
    const pad = (yMax - yMin) * 0.1;
    yMin -= pad;
    yMax += pad;
  }

  const bounds = plotBounds();
  const { left, right, top, bottom } = bounds;
  const xScale = (s) => left + ((s - sMin) / (sMax - sMin)) * (right - left);
  const yScale = (v) => bottom - ((v - yMin) / (yMax - yMin)) * (bottom - top);

  lastSamples = { xs, ys, expiryYs, key, inputs, xScale, yScale };

  linePath.setAttribute('d', toPath(xs.map((s, i) => [s, ys[i]]), xScale, yScale));
  payoffPath.setAttribute('d', toPath(expiryPoints, xScale, yScale));
  chartLegend.hidden = !expiryLine;
  if (expiryLine) {
    legendToday.textContent = expiryLine.today;
    legendExpiry.textContent = expiryLine.expiry;
  }

  // Gridlines + axis ticks (hairline, solid, recessive -- per the
  // dataviz skill's mark spec).
  clearChildren(gridlinesG);
  clearChildren(axesG);

  for (const ytick of niceTicks(yMin, yMax)) {
    const y = yScale(ytick);
    gridlinesG.appendChild(svgEl('line', { x1: left, x2: right, y1: y, y2: y, class: 'chart-gridline' }));
    addAxisLabel(left - 8, y + 4, formatValue(key, ytick), 'end');
  }

  // The line between profit and loss.
  if (key === 'profit') {
    const y = yScale(0);
    gridlinesG.appendChild(svgEl('line', { x1: left, x2: right, y1: y, y2: y, class: 'chart-zero-line' }));
  }

  const xticks = niceTicks(sMin, sMax, right - left < 400 ? 2 : 4);
  const xDecimals = xticks.some((t) => Math.abs(t - Math.round(t)) > 1e-6) ? 2 : 0;
  for (const xtick of xticks) {
    addAxisLabel(xScale(xtick), bottom + 19, `$${xtick.toFixed(xDecimals)}`, 'middle');
  }

  axesG.appendChild(svgEl('line', { x1: left, x2: right, y1: bottom, y2: bottom, class: 'chart-axis-line' }));
  if (expiryLine) drawBreakevens(breakevens, xScale, bounds);

  // Marker at the current stock price. Its value sits above the plot, joined
  // by the guide line, so it can't cover either line. Profit today is always
  // zero at the current price, so Profit / Loss marks the expiry line instead.
  const curS = inputs.S;
  const markExpiry = key === 'profit';
  const curVal = markExpiry ? expiryLine.at(curS, inputs) : metricAt(key, curS, inputs);
  const mx = xScale(curS);

  guideLine.setAttribute('x1', mx);
  guideLine.setAttribute('x2', mx);
  guideLine.setAttribute('y1', bottom);
  guideLine.setAttribute('y2', top - 6);

  markerDot.setAttribute('cx', mx);
  markerDot.setAttribute('cy', yScale(curVal));
  markerDot.classList.toggle('on-expiry', markExpiry);
  hoverDot.classList.toggle('on-expiry', markExpiry);

  markerLabel.textContent = formatValue(key, curVal) + (markExpiry ? ' at expiry' : '');
  const half = markerLabel.getBBox().width / 2;
  markerLabel.setAttribute('x', Math.min(chartSize.width - half - 2, Math.max(half + 2, mx)));
  markerLabel.setAttribute('y', top - 11);

  // Visible title (also the chart's accessible name) and description.
  chartTitle.textContent = key === 'price' && legs.length > 1 ? 'Stock Price vs Strategy Price' : title;
  chartDesc.textContent =
    `${label} of the ${STRATEGIES[inputs.strategy].name.toLowerCase()} for stock prices from $${sMin.toFixed(2)} to $${sMax.toFixed(2)}. ` +
    `At the current stock price of $${curS.toFixed(2)}, ${(markExpiry ? expiryLine.expiry : label).toLowerCase()} is ${formatValue(key, curVal)}${unit}.` +
    (expiryLine ? ` A dashed line shows the ${expiryLine.expiry.toLowerCase()}. Breakeven: ${results.breakeven.textContent}.` : '');

  renderTable(label + (unit ? ` (${unit.replace('/', 'per ')})` : ''));

  // Hide any stale hover state from before this render.
  hideCrosshair();
}

function tableRow(tag, cells) {
  return cells.map((text) => {
    const cell = document.createElement(tag);
    cell.textContent = text;
    return cell;
  });
}

function renderTable(valueHeader) {
  const { xs, ys, key, inputs } = lastSamples;
  const expiryLine = EXPIRY_LINES[key];
  tableHead.replaceChildren(
    ...tableRow('th', ['Stock price (S)', valueHeader, ...(expiryLine ? [expiryLine.expiry] : [])]),
  );

  const rowCount = 13;
  const rows = [];
  for (let i = 0; i < rowCount; i++) {
    const idx = Math.round((i * (xs.length - 1)) / (rowCount - 1));
    rows.push({ s: xs[idx], v: ys[idx], isCurrent: false });
  }
  rows.push({ s: inputs.S, v: metricAt(key, inputs.S, inputs), isCurrent: true });
  rows.sort((a, b) => a.s - b.s);

  clearChildren(tableBody);
  for (const { s, v, isCurrent } of rows) {
    const tr = document.createElement('tr');
    if (isCurrent) tr.classList.add('current-row');
    tr.append(...tableRow('td', [
      `$${s.toFixed(2)}${isCurrent ? ' (current)' : ''}`,
      formatValue(key, v),
      ...(expiryLine ? [formatValue(key, expiryLine.at(s, inputs))] : []),
    ]));
    tableBody.appendChild(tr);
  }
}

function hideCrosshair() {
  crosshair.setAttribute('hidden', '');
  hoverDot.setAttribute('hidden', '');
  tooltip.setAttribute('hidden', '');
}

function tooltipRow(label, value) {
  const row = document.createElement('div');
  for (const [className, text] of [['tt-label', label], ['tt-value', value]]) {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    row.append(span);
  }
  return row;
}

/** Shows the crosshair, dot and value box for sample number `idx`. */
function showCrosshair(idx) {
  const { xs, ys, expiryYs, key, xScale, yScale } = lastSamples;
  const { top, bottom } = plotBounds();
  const x = xScale(xs[idx]);
  const y = yScale(key === 'profit' ? expiryYs[idx] : ys[idx]); // same line as the marker

  crosshair.removeAttribute('hidden');
  crosshair.setAttribute('x1', x);
  crosshair.setAttribute('x2', x);
  crosshair.setAttribute('y1', top);
  crosshair.setAttribute('y2', bottom);

  hoverDot.removeAttribute('hidden');
  hoverDot.setAttribute('cx', x);
  hoverDot.setAttribute('cy', y);

  // The toggle hides only the value box; the crosshair and dot stay.
  if (!hoverValuesToggle.checked) {
    tooltip.setAttribute('hidden', '');
    return;
  }

  tooltip.replaceChildren(
    tooltipRow('S', `$${xs[idx].toFixed(2)}`),
    tooltipRow(METRICS[key].label, formatValue(key, ys[idx])),
    ...(expiryYs ? [tooltipRow(EXPIRY_LINES[key].expiry, formatValue(key, expiryYs[idx]))] : []),
  );
  tooltip.removeAttribute('hidden');

  // Above the dot, or below it if there's no room; never past the chart's
  // sides, which would make narrow screens scroll sideways.
  const { offsetWidth: w, offsetHeight: h } = tooltip;
  const gap = 12;
  tooltip.style.left = `${Math.max(0, Math.min(chartSize.width - w, x - w / 2))}px`;
  tooltip.style.top = `${y - h - gap >= 0 ? y - h - gap : y + gap}px`;
}

svg.addEventListener('pointermove', (e) => {
  if (!lastSamples) return;
  const { left, right } = plotBounds();
  const x = e.clientX - svg.getBoundingClientRect().left;
  const frac = Math.min(1, Math.max(0, (x - left) / (right - left)));
  showCrosshair(Math.round(frac * (N_SAMPLES - 1)));
});
svg.addEventListener('pointerleave', hideCrosshair);

// Keyboard equivalent: focus the chart, then use Left/Right to move the
// crosshair across samples -- same tooltip content as hover, per the
// dataviz skill's "same details on keyboard focus as on hover" rule.
let focusedIndex = 0;
svg.addEventListener('focus', () => {
  if (!lastSamples) return;
  const { xs, inputs } = lastSamples;
  const last = N_SAMPLES - 1;
  focusedIndex = Math.round(((inputs.S - xs[0]) / (xs[last] - xs[0])) * last);
  showCrosshair(focusedIndex);
});
svg.addEventListener('blur', hideCrosshair);
svg.addEventListener('keydown', (e) => {
  if (!lastSamples) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const next = focusedIndex + (e.key === 'ArrowLeft' ? -1 : 1);
    focusedIndex = Math.min(N_SAMPLES - 1, Math.max(0, next));
    e.preventDefault();
    showCrosshair(focusedIndex);
  } else if (e.key === 'Escape') {
    hideCrosshair();
  }
});

chartMetricSelect.addEventListener('change', recompute);

recompute();

// Redraw when the chart's own size changes (window resize, rotation).
new ResizeObserver(() => {
  const { width, height } = svg.getBoundingClientRect();
  if (width !== chartSize.width || height !== chartSize.height) recompute();
}).observe(svg);
