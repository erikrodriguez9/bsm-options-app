// Wiring between the DOM and the pure maths in bsm.js.
import { priceCall, pricePut, deltaCall, gamma, thetaCall, vega } from './bsm.js';

const status = document.getElementById('status');

// Sanity check that the module graph loaded, covering both the pricing
// case (Hull) and the Greeks case from steps 2 and 3.
const call = priceCall(42, 40, 0.10, 0.20, 0.5);
const put = pricePut(42, 40, 0.10, 0.20, 0.5);
const delta = deltaCall(49, 50, 0.05, 0.20, 0.3846);
const g = gamma(49, 50, 0.05, 0.20, 0.3846);
const theta = thetaCall(49, 50, 0.05, 0.20, 0.3846);
const v = vega(49, 50, 0.05, 0.20, 0.3846);

status.textContent =
  `bsm.js loaded - call=${call.toFixed(2)} put=${put.toFixed(2)} ` +
  `(expect ~4.76/~0.81) | delta=${delta.toFixed(3)} gamma=${g.toFixed(3)} ` +
  `theta=${theta.toFixed(2)}/yr vega=${v.toFixed(1)} ` +
  `(expect ~0.522/~0.066/~-4.31/~12.1)`;
