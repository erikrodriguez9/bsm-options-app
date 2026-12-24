import { test } from 'node:test';
import assert from 'node:assert/strict';
import { impliedVol } from '../implied-vol.js';
import { priceCall, pricePut, vega } from '../bsm.js';

const base = { type: 'call', S: 42, K: 40, r: 0.1, T: 0.5 };
const model = { call: priceCall, put: pricePut };

test('recovers a known volatility from the model price', () => {
  let checked = 0;
  for (const type of ['call', 'put'])
    for (const S of [1, 42, 200])
      for (const K of [1, 40, 200])
        for (const r of [-0.05, 0, 0.2])
          for (const T of [0.01, 0.5, 5])
            for (const sigma of [0.05, 0.2, 0.8, 1.5]) {
              // Skip prices that volatility barely affects.
              if (vega(S, K, r, sigma, T) < 0.01 * S) continue;
              const price = model[type](S, K, r, sigma, T);
              const result = impliedVol({ type, price, S, K, r, T, tolerance: 1e-5 });
              const at = JSON.stringify({ type, S, K, r, T, sigma, result });
              assert.equal(result.status, 'ok', at);
              assert.ok(Math.abs(result.sigma - sigma) < 1e-4, at);
              checked++;
            }
  assert.ok(checked > 100, `only ${checked} cases checked`);
});

test('a price rounded to the cent gives nearly the same volatility', () => {
  const { status, sigma } = impliedVol({ ...base, price: 4.76 });
  assert.equal(status, 'ok');
  assert.ok(Math.abs(sigma - 0.2) < 0.001, sigma);
});

test('explains why there is no answer', () => {
  const status = (params) => impliedVol({ ...base, ...params }).status;
  assert.equal(status({ price: 4.76, T: 0 }), 'expired');
  // A call is worth at least S - K*e^(-rT), about $3.95 here, and less than S.
  assert.equal(status({ price: 3 }), 'below');
  assert.equal(status({ price: -1 }), 'below');
  assert.equal(status({ price: 42 }), 'above');
  // A put is worth less than the discounted strike, about $38.05.
  assert.equal(status({ type: 'put', price: 38.05 }), 'above');
  assert.equal(status({ price: 41.9, T: 0.01 }), 'tooHigh');
  // Deep in the money: every volatility from 0% to ~40% rounds to this price.
  assert.equal(status({ K: 20, price: 22.98 }), 'insensitive');
  // Worthless far out of the money option.
  assert.equal(status({ K: 200, price: 0 }), 'insensitive');
});

test('always returns a known status and never NaN across the slider limits', () => {
  const known = ['ok', 'expired', 'below', 'above', 'tooHigh', 'insensitive'];
  for (const type of ['call', 'put'])
    for (const S of [1, 200])
      for (const K of [1, 200])
        for (const r of [-0.05, 0.2])
          for (const T of [0, 0.001, 5])
            for (const price of [0, 0.01, 1, 50, 199.99, 1000]) {
              const { status, sigma } = impliedVol({ type, price, S, K, r, T });
              const at = JSON.stringify({ type, S, K, r, T, price, status, sigma });
              assert.ok(known.includes(status), at);
              if (status === 'ok') assert.ok(sigma >= 0 && sigma <= 5, at);
            }
});
