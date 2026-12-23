import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normPdf, normCdf, d1, d2, priceCall, pricePut } from '../bsm.js';

// Known textbook case (Hull): S=42, K=40, r=0.10, sigma=0.20, T=0.5
// Call ~= 4.76, Put ~= 0.81.
const S = 42, K = 40, r = 0.10, sigma = 0.20, T = 0.5;

test('normPdf(0) matches 1/sqrt(2*pi)', () => {
  assert.ok(Math.abs(normPdf(0) - 0.3989422804) < 1e-9);
});

test('normCdf is a valid CDF: symmetric, bounded, centered at 0.5', () => {
  assert.ok(Math.abs(normCdf(0) - 0.5) < 1e-7);
  assert.ok(Math.abs(normCdf(-1) - (1 - normCdf(1))) < 1e-7);
  assert.ok(normCdf(-10) < 1e-6);
  assert.ok(normCdf(10) > 1 - 1e-6);
});

test('normCdf matches known standard-normal table values', () => {
  // N(1.96) ~= 0.9750, N(-1.96) ~= 0.0250
  assert.ok(Math.abs(normCdf(1.96) - 0.9750) < 1e-3);
  assert.ok(Math.abs(normCdf(-1.96) - 0.0250) < 1e-3);
});

test('d1/d2 differ by exactly sigma*sqrt(T)', () => {
  const D1 = d1(S, K, r, sigma, T);
  const D2 = d2(S, K, r, sigma, T);
  assert.ok(Math.abs((D1 - D2) - sigma * Math.sqrt(T)) < 1e-9);
});

test('priceCall matches Hull textbook example (~4.76)', () => {
  const call = priceCall(S, K, r, sigma, T);
  assert.ok(Math.abs(call - 4.76) < 0.01, `got ${call}`);
});

test('pricePut matches Hull textbook example (~0.81)', () => {
  const put = pricePut(S, K, r, sigma, T);
  assert.ok(Math.abs(put - 0.81) < 0.01, `got ${put}`);
});

test('put-call parity: C - P = S - K*e^(-rT)', () => {
  const call = priceCall(S, K, r, sigma, T);
  const put = pricePut(S, K, r, sigma, T);
  const rhs = S - K * Math.exp(-r * T);
  assert.ok(Math.abs((call - put) - rhs) < 1e-9, `C-P=${call - put}, rhs=${rhs}`);
});

test('put-call parity holds across a grid of random-ish inputs', () => {
  const cases = [
    [100, 100, 0.03, 0.25, 1],
    [50, 60, 0.01, 0.4, 2],
    [120, 100, 0.08, 0.15, 0.1],
    [30, 35, 0.00, 0.5, 3],
  ];
  for (const [s, k, rr, vol, t] of cases) {
    const call = priceCall(s, k, rr, vol, t);
    const put = pricePut(s, k, rr, vol, t);
    const rhs = s - k * Math.exp(-rr * t);
    assert.ok(Math.abs((call - put) - rhs) < 1e-8, `case ${s},${k},${rr},${vol},${t}: C-P=${call - put}, rhs=${rhs}`);
  }
});

test('deep ITM call collapses toward intrinsic value', () => {
  const call = priceCall(1000, 10, 0.05, 0.2, 1);
  assert.ok(Math.abs(call - (1000 - 10 * Math.exp(-0.05))) < 1e-6);
});

test('deep OTM call is near zero', () => {
  const call = priceCall(1, 1000, 0.05, 0.2, 1);
  assert.ok(call < 1e-6);
});

test('prices are never negative', () => {
  assert.ok(priceCall(10, 1000, 0.05, 0.2, 1) >= 0);
  assert.ok(pricePut(1000, 10, 0.05, 0.2, 1) >= 0);
});
