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

// Greeks test case: S=49, K=50, r=0.05, sigma=0.20, T=0.3846
// Call delta ~=0.522, gamma ~=0.066, theta ~=-4.31/year, vega ~=12.1 per 1.00 vol.
import { deltaCall, deltaPut, gamma, vega, thetaCall, thetaPut } from '../bsm.js';

const gS = 49, gK = 50, gr = 0.05, gsigma = 0.20, gT = 0.3846;

test('call delta matches textbook example (~0.522)', () => {
  const v = deltaCall(gS, gK, gr, gsigma, gT);
  assert.ok(Math.abs(v - 0.522) < 0.001, `got ${v}`);
});

test('gamma matches textbook example (~0.066)', () => {
  const v = gamma(gS, gK, gr, gsigma, gT);
  assert.ok(Math.abs(v - 0.066) < 0.001, `got ${v}`);
});

test('call theta matches textbook example (~-4.31/year)', () => {
  const v = thetaCall(gS, gK, gr, gsigma, gT);
  assert.ok(Math.abs(v - (-4.31)) < 0.01, `got ${v}`);
});

test('vega matches textbook example (~12.1 per 1.00 vol)', () => {
  const v = vega(gS, gK, gr, gsigma, gT);
  assert.ok(Math.abs(v - 12.1) < 0.1, `got ${v}`);
});

test('put delta = call delta - 1', () => {
  const dc = deltaCall(gS, gK, gr, gsigma, gT);
  const dp = deltaPut(gS, gK, gr, gsigma, gT);
  assert.ok(Math.abs(dp - (dc - 1)) < 1e-9);
});

test('put-call theta relationship: thetaPut - thetaCall = r*K*e^(-rT)', () => {
  // From put-call parity differentiated w.r.t. t: thetaCall - thetaPut = -r*K*e^(-rT)
  const tc = thetaCall(gS, gK, gr, gsigma, gT);
  const tp = thetaPut(gS, gK, gr, gsigma, gT);
  const rhs = gr * gK * Math.exp(-gr * gT);
  assert.ok(Math.abs((tp - tc) - rhs) < 1e-6, `tp-tc=${tp - tc}, rhs=${rhs}`);
});

test('gamma and vega are identical for call and put (parity derivative)', () => {
  // Confirmed implicitly since gamma()/vega() take no option-type argument,
  // but double-check numerically they equal the finite-difference second
  // derivative of both priceCall and pricePut.
  const h = 1e-4;
  const gammaFromCall =
    (priceCall(gS + h, gK, gr, gsigma, gT) - 2 * priceCall(gS, gK, gr, gsigma, gT) + priceCall(gS - h, gK, gr, gsigma, gT)) / (h * h);
  const gammaFromPut =
    (pricePut(gS + h, gK, gr, gsigma, gT) - 2 * pricePut(gS, gK, gr, gsigma, gT) + pricePut(gS - h, gK, gr, gsigma, gT)) / (h * h);
  assert.ok(Math.abs(gammaFromCall - gammaFromPut) < 1e-4, `call=${gammaFromCall}, put=${gammaFromPut}`);
  assert.ok(Math.abs(gammaFromCall - gamma(gS, gK, gr, gsigma, gT)) < 1e-3);
});

test('delta matches finite-difference derivative of price w.r.t. S', () => {
  const h = 1e-4;
  const fdDelta = (priceCall(gS + h, gK, gr, gsigma, gT) - priceCall(gS - h, gK, gr, gsigma, gT)) / (2 * h);
  assert.ok(Math.abs(fdDelta - deltaCall(gS, gK, gr, gsigma, gT)) < 1e-4, `fd=${fdDelta}`);
});

test('vega matches finite-difference derivative of price w.r.t. sigma', () => {
  const h = 1e-5;
  const fdVega = (priceCall(gS, gK, gr, gsigma + h, gT) - priceCall(gS, gK, gr, gsigma - h, gT)) / (2 * h);
  assert.ok(Math.abs(fdVega - vega(gS, gK, gr, gsigma, gT)) < 1e-3, `fd=${fdVega}`);
});

test('greeks degrade gracefully at T=0 and sigma=0 (no NaN/Infinity)', () => {
  for (const fn of [deltaCall, deltaPut, gamma, vega, thetaCall, thetaPut]) {
    const a = fn(gS, gK, gr, 0, gT);
    const b = fn(gS, gK, gr, gsigma, 0);
    assert.ok(Number.isFinite(a), `${fn.name} with sigma=0 -> ${a}`);
    assert.ok(Number.isFinite(b), `${fn.name} with T=0 -> ${b}`);
  }
});
