// Wiring between the DOM and the pure maths in bsm.js.
import {
  priceCall, pricePut,
  deltaCall, deltaPut,
  gamma, vega,
  thetaCall, thetaPut,
} from './bsm.js';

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

function recompute() {
  const { S, K, sigma, r, T } = readInputs();
  updateValueLabels({ S, K, r, T });

  const price = optionType === 'call'
    ? priceCall(S, K, r, sigma, T)
    : pricePut(S, K, r, sigma, T);

  const delta = optionType === 'call'
    ? deltaCall(S, K, r, sigma, T)
    : deltaPut(S, K, r, sigma, T);

  const g = gamma(S, K, r, sigma, T);
  const v = vega(S, K, r, sigma, T);

  const thetaPerYear = optionType === 'call'
    ? thetaCall(S, K, r, sigma, T)
    : thetaPut(S, K, r, sigma, T);

  // Display conventions: theta per calendar day, vega per 1 percentage
  // point of vol (both requested explicitly -- the raw bsm.js units are
  // per year and per 1.00/100% respectively).
  const thetaPerDay = thetaPerYear / 365;
  const vegaPerPoint = v / 100;

  results.price.textContent = `$${price.toFixed(2)}`;
  results.delta.textContent = delta.toFixed(3);
  results.gamma.textContent = g.toFixed(4);
  results.theta.textContent = `$${thetaPerDay.toFixed(4)}`;
  results.vega.textContent = `$${vegaPerPoint.toFixed(4)}`;

  status.textContent = `Live — ${optionType} @ S=${S.toFixed(2)}`;
}

for (const slider of Object.values(sliders)) {
  slider.addEventListener('input', recompute);
}

setOptionType('call'); // also triggers the first recompute
