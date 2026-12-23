// Wiring between the DOM and the pure maths in bsm.js.
import { normPdf } from './bsm.js';

const status = document.getElementById('status');

// Sanity check that the module graph loaded: N'(0) = 1/sqrt(2*pi) ~= 0.3989.
status.textContent = `bsm.js loaded - normPdf(0) = ${normPdf(0).toFixed(4)}`;
