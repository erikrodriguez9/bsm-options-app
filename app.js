// Wiring between the DOM and the pure maths in bsm.js.
import { priceCall, pricePut } from './bsm.js';

const status = document.getElementById('status');

// Sanity check that the module graph loaded: Hull's textbook case,
// S=42 K=40 r=0.10 sigma=0.20 T=0.5, should give call ~4.76, put ~0.81.
const call = priceCall(42, 40, 0.10, 0.20, 0.5);
const put = pricePut(42, 40, 0.10, 0.20, 0.5);
status.textContent =
  `bsm.js loaded - sample call=${call.toFixed(2)} put=${put.toFixed(2)} (expect ~4.76 / ~0.81)`;
