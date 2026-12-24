// Wiring between the DOM and the pure maths in bsm.js.
import {
  priceCall, pricePut,
  deltaCall, deltaPut,
  gamma, vega,
  thetaCall, thetaPut,
} from './bsm.js';
import { stockPriceRange } from './chart-range.js';

const status = document.getElementById('status');

// Sliders: each maps directly to a BSM input, except sigma and r which
// are displayed/slid in percentage points (e.g. 20 = 20%) and converted
// to decimal before hitting bsm.js.
const sliders = {
  S: document.getElementById('S'),
  K: document.getElementById('K'),
  sigma: document.getElementById('sigma'),
  r: document.getElementById('r'),
  T: document.getElementById('T'),
};

const outs = {
  S: document.getElementById('S-out'),
  K: document.getElementById('K-out'),
  sigma: document.getElementById('sigma-out'),
  r: document.getElementById('r-out'),
  T: document.getElementById('T-out'),
};

const results = {
  price: document.getElementById('out-price'),
  delta: document.getElementById('out-delta'),
  gamma: document.getElementById('out-gamma'),
  theta: document.getElementById('out-theta'),
  vega: document.getElementById('out-vega'),
};

const typeCallBtn = document.getElementById('type-call');
const typePutBtn = document.getElementById('type-put');

let optionType = 'call'; // 'call' | 'put'

function setOptionType(type) {
  optionType = type;
  typeCallBtn.setAttribute('aria-pressed', String(type === 'call'));
  typePutBtn.setAttribute('aria-pressed', String(type === 'put'));
  recompute();
}

typeCallBtn.addEventListener('click', () => setOptionType('call'));
typePutBtn.addEventListener('click', () => setOptionType('put'));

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

/** Reads the five slider values, converting sigma/r from percent to decimal. */
function readInputs() {
  return {
    S: Number(sliders.S.value),
    K: Number(sliders.K.value),
    sigma: Number(sliders.sigma.value) / 100,
    r: Number(sliders.r.value) / 100,
    T: Number(sliders.T.value),
  };
}

function updateValueLabels(inputs) {
  outs.S.textContent = inputs.S.toFixed(2);
  outs.K.textContent = inputs.K.toFixed(2);
  outs.sigma.textContent = sliders.sigma.value;
  outs.r.textContent = (inputs.r * 100).toFixed(2);
  outs.T.textContent = inputs.T.toFixed(3);
}

/** Exposes each slider's position (0 to 1) to the CSS that draws its blue fill. */
function updateSliderFills() {
  for (const slider of Object.values(sliders)) {
    const min = Number(slider.min);
    const max = Number(slider.max);
    slider.style.setProperty('--fill', (Number(slider.value) - min) / (max - min));
  }
}

// --- Shared metric evaluation, used by both the readouts panel and the
// chart so they can never disagree about what "Theta" or "Vega" means. ---

const METRICS = {
  price: { label: 'Price', title: 'Stock Price vs Option Price', unit: '', decimals: 2, dollar: true },
  delta: { label: 'Delta', title: 'Stock Price vs Delta', unit: '', decimals: 3, dollar: false },
  gamma: { label: 'Gamma', title: 'Stock Price vs Gamma', unit: '', decimals: 4, dollar: false },
  theta: { label: 'Theta', title: 'Stock Price vs Theta', unit: '/day', decimals: 4, dollar: true },
  vega: { label: 'Vega', title: 'Stock Price vs Vega', unit: '/1% vol', decimals: 4, dollar: true },
};

/**
 * Value of `key` ('price'|'delta'|'gamma'|'theta'|'vega') at a given S,
 * for the currently selected option type, in display units (theta/day,
 * vega per 1 vol point -- see step 4).
 */
function metricAt(key, S, { K, r, sigma, T }) {
  switch (key) {
    case 'price':
      return optionType === 'call' ? priceCall(S, K, r, sigma, T) : pricePut(S, K, r, sigma, T);
    case 'delta':
      return optionType === 'call' ? deltaCall(S, K, r, sigma, T) : deltaPut(S, K, r, sigma, T);
    case 'gamma':
      return gamma(S, K, r, sigma, T);
    case 'theta': {
      const perYear = optionType === 'call' ? thetaCall(S, K, r, sigma, T) : thetaPut(S, K, r, sigma, T);
      return perYear / 365;
    }
    case 'vega':
      return vega(S, K, r, sigma, T) / 100;
    default:
      throw new Error(`unknown metric: ${key}`);
  }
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

/**
 * Sets a readout's text and, only when the displayed value actually
 * changes, briefly tags it `.is-updating` so the CSS color transition on
 * `.readout-row dd` has a real state change to animate -- a bare CSS
 * transition can't react to text content changing on its own.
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
  updateValueLabels(inputs);
  updateSliderFills();

  setReadout(results.price, formatValue('price', metricAt('price', inputs.S, inputs)));
  setReadout(results.delta, formatValue('delta', metricAt('delta', inputs.S, inputs)));
  setReadout(results.gamma, formatValue('gamma', metricAt('gamma', inputs.S, inputs)));
  setReadout(results.theta, formatValue('theta', metricAt('theta', inputs.S, inputs)));
  setReadout(results.vega, formatValue('vega', metricAt('vega', inputs.S, inputs)));

  status.textContent = `Live — ${optionType} @ S=${inputs.S.toFixed(2)}`;

  renderChart(inputs);
}

for (const slider of Object.values(sliders)) {
  slider.addEventListener('input', recompute);
}

// --- Chart: selected metric vs stock price, marker at current S. ---

const chartMetricSelect = document.getElementById('chart-metric');
const svg = document.getElementById('chart-svg');
const svgNS = 'http://www.w3.org/2000/svg';
const chartTitle = document.getElementById('chart-title');
const chartDesc = document.getElementById('chart-desc');
const gridlinesG = document.getElementById('chart-gridlines');
const axesG = document.getElementById('chart-axes');
const linePath = document.getElementById('chart-line');
const guideLine = document.getElementById('chart-guide');
const markerDot = document.getElementById('chart-marker');
const markerLabelBg = document.getElementById('chart-marker-label-bg');
const markerLabel = document.getElementById('chart-marker-label');
const crosshair = document.getElementById('chart-crosshair');
const hoverDot = document.getElementById('chart-hover-dot');
const tooltip = document.getElementById('chart-tooltip');
const hoverValuesToggle = document.getElementById('hover-values');
const tableHeader = document.getElementById('chart-table-metric-header');
const tableBody = document.querySelector('#chart-table tbody');

// height bumped from 300 to 450 (a baseline shape -- see the responsive
// fill in style.css, which lets the chart grow beyond this on wide
// screens). width is unchanged, so this doesn't affect the on-screen
// size of any SVG label text -- that's governed by rendered width, not
// height.
const CHART = { marginLeft: 56, marginRight: 16, marginTop: 16, marginBottom: 30, width: 600, height: 450 };
const N_SAMPLES = 121;

// Cached from the last render, so pointer/keyboard handlers don't have
// to recompute the curve on every mousemove.
let lastSamples = null; // { xs: number[], ys: number[], key, inputs }

function plotBounds() {
  return {
    left: CHART.marginLeft,
    right: CHART.width - CHART.marginRight,
    top: CHART.marginTop,
    bottom: CHART.height - CHART.marginBottom,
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

function svgText(x, y, content, extraClass = '') {
  const t = document.createElementNS(svgNS, 'text');
  t.setAttribute('x', x);
  t.setAttribute('y', y);
  t.setAttribute('class', `chart-axis-label ${extraClass}`.trim());
  t.textContent = content;
  return t;
}

function renderChart(inputs) {
  const key = chartMetricSelect.value;
  const { label, title, unit } = METRICS[key];
  const { min: sMin, max: sMax } = stockPriceRange(inputs);

  const xs = [];
  const ys = [];
  for (let i = 0; i < N_SAMPLES; i++) {
    const s = sMin + ((sMax - sMin) * i) / (N_SAMPLES - 1);
    xs.push(s);
    ys.push(metricAt(key, s, inputs));
  }

  let yMin = Math.min(...ys);
  let yMax = Math.max(...ys);
  if (yMin === yMax) {
    yMin -= 1;
    yMax += 1;
  } else {
    const pad = (yMax - yMin) * 0.1;
    yMin -= pad;
    yMax += pad;
  }

  const { left, right, top, bottom } = plotBounds();
  const xScale = (s) => left + ((s - sMin) / (sMax - sMin)) * (right - left);
  const yScale = (v) => bottom - ((v - yMin) / (yMax - yMin)) * (bottom - top);

  lastSamples = { xs, ys, key, inputs, xScale, yScale, yMin, yMax };

  // Line path.
  const d = xs.map((s, i) => `${i === 0 ? 'M' : 'L'}${xScale(s).toFixed(2)},${yScale(ys[i]).toFixed(2)}`).join(' ');
  linePath.setAttribute('d', d);

  // Gridlines + axis ticks (hairline, solid, recessive -- per the
  // dataviz skill's mark spec).
  clearChildren(gridlinesG);
  clearChildren(axesG);

  for (const ytick of niceTicks(yMin, yMax)) {
    const y = yScale(ytick);
    const gl = document.createElementNS(svgNS, 'line');
    gl.setAttribute('x1', left);
    gl.setAttribute('x2', right);
    gl.setAttribute('y1', y);
    gl.setAttribute('y2', y);
    gl.setAttribute('class', 'chart-gridline');
    gridlinesG.appendChild(gl);

    const label = svgText(left - 8, y + 3, formatValue(key, ytick));
    label.setAttribute('text-anchor', 'end');
    axesG.appendChild(label);
  }

  const xticks = niceTicks(sMin, sMax);
  const xDecimals = xticks.some((t) => Math.abs(t - Math.round(t)) > 1e-6) ? 2 : 0;
  for (const xtick of xticks) {
    const t = svgText(xScale(xtick), bottom + 18, `$${xtick.toFixed(xDecimals)}`);
    t.setAttribute('text-anchor', 'middle');
    axesG.appendChild(t);
  }

  const baseline = document.createElementNS(svgNS, 'line');
  baseline.setAttribute('x1', left);
  baseline.setAttribute('x2', right);
  baseline.setAttribute('y1', bottom);
  baseline.setAttribute('y2', bottom);
  baseline.setAttribute('class', 'chart-axis-line');
  axesG.appendChild(baseline);

  // Marker + direct label at the current stock price -- the one point
  // the whole app revolves around, so it earns the sparing direct label.
  const curS = inputs.S;
  const curVal = metricAt(key, curS, inputs);
  const mx = xScale(curS);
  const my = yScale(curVal);

  guideLine.setAttribute('x1', mx);
  guideLine.setAttribute('x2', mx);
  guideLine.setAttribute('y1', bottom);
  guideLine.setAttribute('y2', my);

  markerDot.setAttribute('cx', mx);
  markerDot.setAttribute('cy', my);

  // Flip the label to whichever side of the marker has room, so it never
  // runs off the plot or sits on top of a steep stretch of the line.
  const nearRightEdge = right - mx < 70;
  const nearTopEdge = my - top < 20;
  const labelX = nearRightEdge ? mx - 10 : mx + 10;
  const labelY = nearTopEdge ? my + 20 : my - 10;
  markerLabel.setAttribute('x', labelX);
  markerLabel.setAttribute('y', labelY);
  markerLabel.setAttribute('text-anchor', nearRightEdge ? 'end' : 'start');
  markerLabel.textContent = formatValue(key, curVal);

  // A backing chip so the label stays legible over the line/gridlines
  // underneath it, rather than letting the stroke show through the text.
  const labelBox = markerLabel.getBBox();
  markerLabelBg.setAttribute('x', labelBox.x - 4);
  markerLabelBg.setAttribute('y', labelBox.y - 2);
  markerLabelBg.setAttribute('width', labelBox.width + 8);
  markerLabelBg.setAttribute('height', labelBox.height + 4);

  // Visible title (also the chart's accessible name) and description.
  const typeLabel = optionType === 'call' ? 'call' : 'put';
  chartTitle.textContent = title;
  chartDesc.textContent =
    `${label} of the ${typeLabel} for stock prices from $${sMin.toFixed(2)} to $${sMax.toFixed(2)}. ` +
    `At the current stock price of $${curS.toFixed(2)}, ${label.toLowerCase()} is ${formatValue(key, curVal)}${unit}.`;

  tableHeader.textContent = `${label}${unit ? ' (' + unit.replace('/', 'per ') + ')' : ''}`;
  renderTable(key, xs, ys, curS);

  // Hide any stale hover state from before this render.
  hideCrosshair();
}

function renderTable(key, xs, ys, curS) {
  clearChildren(tableBody);
  const rowCount = 13;
  const rows = [];
  for (let i = 0; i < rowCount; i++) {
    const idx = Math.round((i * (xs.length - 1)) / (rowCount - 1));
    rows.push({ s: xs[idx], v: ys[idx], isCurrent: false });
  }
  rows.push({ s: curS, v: metricAt(key, curS, lastSamples.inputs), isCurrent: true });
  rows.sort((a, b) => a.s - b.s);

  for (const row of rows) {
    const tr = document.createElement('tr');
    if (row.isCurrent) tr.classList.add('current-row');
    const tdS = document.createElement('td');
    tdS.textContent = `$${row.s.toFixed(2)}${row.isCurrent ? ' (current)' : ''}`;
    const tdV = document.createElement('td');
    tdV.textContent = formatValue(key, row.v);
    tr.append(tdS, tdV);
    tableBody.appendChild(tr);
  }
}

function hideCrosshair() {
  crosshair.setAttribute('hidden', '');
  hoverDot.setAttribute('hidden', '');
  tooltip.setAttribute('hidden', '');
}

function showCrosshairAt(clientX) {
  if (!lastSamples) return;
  const { xs, ys, key, xScale, yScale } = lastSamples;
  const rect = svg.getBoundingClientRect();
  const scaleX = CHART.width / rect.width;
  // Kept separate from scaleX: the chart now fills its card responsively
  // (preserveAspectRatio="none" on desktop widths), so rendered width and
  // height no longer scale uniformly -- reusing scaleX for a Y-space
  // conversion would misplace the tooltip vertically whenever the card's
  // aspect ratio differs from the viewBox's 600:450.
  const scaleY = CHART.height / rect.height;
  const xInViewBox = (clientX - rect.left) * scaleX;

  // Snap to the nearest sampled S.
  const { left, right } = plotBounds();
  const frac = Math.min(1, Math.max(0, (xInViewBox - left) / (right - left)));
  const idx = Math.round(frac * (xs.length - 1));

  const x = xScale(xs[idx]);
  const y = yScale(ys[idx]);

  crosshair.removeAttribute('hidden');
  crosshair.setAttribute('x1', x);
  crosshair.setAttribute('x2', x);
  crosshair.setAttribute('y1', plotBounds().top);
  crosshair.setAttribute('y2', plotBounds().bottom);

  hoverDot.removeAttribute('hidden');
  hoverDot.setAttribute('cx', x);
  hoverDot.setAttribute('cy', y);

  // The toggle hides only the value box; the crosshair and dot stay.
  if (!hoverValuesToggle.checked) {
    tooltip.setAttribute('hidden', '');
    return idx;
  }

  tooltip.removeAttribute('hidden');
  clearChildren(tooltip);
  const rowS = document.createElement('div');
  const labelS = document.createElement('span');
  labelS.className = 'tt-label';
  labelS.textContent = 'S';
  const valueS = document.createElement('span');
  valueS.className = 'tt-value';
  valueS.textContent = `$${xs[idx].toFixed(2)}`;
  rowS.append(labelS, valueS);

  const rowV = document.createElement('div');
  const labelV = document.createElement('span');
  labelV.className = 'tt-label';
  labelV.textContent = METRICS[key].label;
  const valueV = document.createElement('span');
  valueV.className = 'tt-value';
  valueV.textContent = formatValue(key, ys[idx]);
  rowV.append(labelV, valueV);

  tooltip.append(rowS, rowV);

  // Position the tooltip in CSS pixels, relative to the chart container.
  const containerRect = svg.parentElement.getBoundingClientRect();
  const pxX = rect.left - containerRect.left + x / scaleX;
  const pxY = rect.top - containerRect.top + y / scaleY;
  tooltip.style.left = `${pxX}px`;
  tooltip.style.top = `${pxY}px`;

  return idx;
}

svg.addEventListener('pointermove', (e) => showCrosshairAt(e.clientX));
svg.addEventListener('pointerleave', hideCrosshair);

// Keyboard equivalent: focus the chart, then use Left/Right to move the
// crosshair across samples -- same tooltip content as hover, per the
// dataviz skill's "same details on keyboard focus as on hover" rule.
let focusedIndex = null;
svg.addEventListener('focus', () => {
  if (!lastSamples) return;
  const { xs, inputs } = lastSamples;
  const last = xs.length - 1;
  focusedIndex = Math.round(((inputs.S - xs[0]) / (xs[last] - xs[0])) * last);
  showFocusedTooltip();
});
svg.addEventListener('blur', hideCrosshair);
svg.addEventListener('keydown', (e) => {
  if (!lastSamples) return;
  if (e.key === 'ArrowLeft') {
    focusedIndex = Math.max(0, (focusedIndex ?? 0) - 1);
    e.preventDefault();
    showFocusedTooltip();
  } else if (e.key === 'ArrowRight') {
    focusedIndex = Math.min(lastSamples.xs.length - 1, (focusedIndex ?? 0) + 1);
    e.preventDefault();
    showFocusedTooltip();
  } else if (e.key === 'Escape') {
    hideCrosshair();
  }
});

function showFocusedTooltip() {
  if (!lastSamples || focusedIndex === null) return;
  const { xScale, xs } = lastSamples;
  const rect = svg.getBoundingClientRect();
  const scaleX = CHART.width / rect.width;
  const clientX = rect.left + xScale(xs[focusedIndex]) / scaleX;
  showCrosshairAt(clientX);
}

chartMetricSelect.addEventListener('change', recompute);

// --- Keep the chart column's height pinned to the left column's. ---
//
// CSS alone can't do this reliably: SVG has its own intrinsic aspect
// ratio (from its viewBox) that browsers fall back to while resolving a
// percentage height against an as-yet-undetermined ancestor -- which
// happens during the grid's own "auto" row-sizing pass, before stretch
// is even resolved. That fallback scales with the chart column's own
// (viewport-dependent) width, so a CSS-only approach inflates the grid
// row more at wider screens, stretching the left column along with it
// instead of the other way around. Measuring the real rendered heights
// and setting the row tracks to explicit pixel values removes the
// ambiguity entirely -- #chart-panel's existing flex-fill (see
// style.css) then reliably matches whatever height those two explicit
// rows add up to, at any viewport width.
const mainEl = document.querySelector('main');
const twoColumnQuery = window.matchMedia('(min-width: 761px)');

function syncGridRows() {
  if (!twoColumnQuery.matches) {
    mainEl.style.removeProperty('grid-template-rows');
    mainEl.style.removeProperty('align-items');
    return;
  }
  // Measure each panel's natural (un-stretched) height first. Reading
  // offsetHeight *without* this would just report whatever height the
  // previous stretch/auto-sizing pass already produced -- including the
  // inflated one this function exists to correct -- silently copying
  // the bug forward instead of fixing it. align-items:start (items
  // aligned to the row's start, not stretched to fill it) doesn't
  // change how tall each item's own box naturally is, only where it
  // sits -- so this gives the real number.
  mainEl.style.alignItems = 'start';
  const controlsH = document.getElementById('controls').offsetHeight;
  const resultsH = document.getElementById('results').offsetHeight;
  mainEl.style.removeProperty('align-items');
  mainEl.style.gridTemplateRows = `${controlsH}px ${resultsH}px`;
}

window.addEventListener('resize', syncGridRows);
twoColumnQuery.addEventListener('change', syncGridRows);
// Inter can swap in after first paint and change text metrics/heights;
// re-sync once it's actually loaded, not just on initial layout.
if (document.fonts) document.fonts.ready.then(syncGridRows);

setOptionType('call'); // also triggers the first recompute
syncGridRows();
