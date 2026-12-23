import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  priceCall, pricePut,
  deltaCall, deltaPut,
  gamma, vega,
  thetaCall, thetaPut,
} from '../bsm.js';

// Step 6: edge cases and polish. These sweep the exact boundaries the UI
// sliders allow (S/K: $1-200, sigma: 0-150%, r: -5%-20%, T: 0-5 years,
// including T near 0 and sigma near 0) and assert every pricing/Greek
// function stays finite and within its theoretically valid range -- this
// is what "no NaN at slider limits" means as a regression test, not just
// a one-off manual check.

const Ss = [1, 2, 42, 100, 200];
const Ks = [1, 2, 40, 100, 200];
const sigmas = [0, 0.001, 0.01, 0.2, 0.5, 1.5]; // 0%, 0.1%, 1% ("very low sigma"), 20%, 50%, 150%
const rs = [-0.05, 0, 0.1, 0.2];
const Ts = [0, 0.001, 0.01, 0.5, 5]; // 0 and near-0 are the "T near 0" cases

function* grid() {
  for (const S of Ss) {
    for (const K of Ks) {
      for (const sigma of sigmas) {
        for (const r of rs) {
          for (const T of Ts) {
            yield { S, K, sigma, r, T };
          }
        }
      }
    }
  }
}

test('pricing and Greeks are finite and within valid bounds across the full slider-range grid', () => {
  const EPS = 1e-6;
  let checked = 0;

  for (const { S, K, sigma, r, T } of grid()) {
    const ctx = `S=${S} K=${K} sigma=${sigma} r=${r} T=${T}`;

    const call = priceCall(S, K, r, sigma, T);
    const put = pricePut(S, K, r, sigma, T);
    assert.ok(Number.isFinite(call), `priceCall not finite at ${ctx}: ${call}`);
    assert.ok(Number.isFinite(put), `pricePut not finite at ${ctx}: ${put}`);
    assert.ok(call >= -EPS, `priceCall negative at ${ctx}: ${call}`);
    assert.ok(put >= -EPS, `pricePut negative at ${ctx}: ${put}`);

    const dCall = deltaCall(S, K, r, sigma, T);
    const dPut = deltaPut(S, K, r, sigma, T);
    assert.ok(Number.isFinite(dCall), `deltaCall not finite at ${ctx}: ${dCall}`);
    assert.ok(Number.isFinite(dPut), `deltaPut not finite at ${ctx}: ${dPut}`);
    assert.ok(dCall >= -EPS && dCall <= 1 + EPS, `deltaCall out of [0,1] at ${ctx}: ${dCall}`);
    assert.ok(dPut >= -1 - EPS && dPut <= EPS, `deltaPut out of [-1,0] at ${ctx}: ${dPut}`);

    const g = gamma(S, K, r, sigma, T);
    const v = vega(S, K, r, sigma, T);
    assert.ok(Number.isFinite(g), `gamma not finite at ${ctx}: ${g}`);
    assert.ok(Number.isFinite(v), `vega not finite at ${ctx}: ${v}`);
    assert.ok(g >= -EPS, `gamma negative at ${ctx}: ${g}`);
    assert.ok(v >= -EPS, `vega negative at ${ctx}: ${v}`);

    const tCall = thetaCall(S, K, r, sigma, T);
    const tPut = thetaPut(S, K, r, sigma, T);
    assert.ok(Number.isFinite(tCall), `thetaCall not finite at ${ctx}: ${tCall}`);
    assert.ok(Number.isFinite(tPut), `thetaPut not finite at ${ctx}: ${tPut}`);

    checked++;
  }

  // Sanity-check the sweep itself actually ran the full grid, so a typo
  // that empties one of the arrays above doesn't silently pass.
  assert.equal(checked, Ss.length * Ks.length * sigmas.length * rs.length * Ts.length);
});

test('T=0 collapses exactly to intrinsic value (no residual time value)', () => {
  for (const S of Ss) {
    for (const K of Ks) {
      for (const r of rs) {
        for (const sigma of sigmas) {
          const call = priceCall(S, K, r, sigma, 0);
          const put = pricePut(S, K, r, sigma, 0);
          assert.ok(Math.abs(call - Math.max(S - K, 0)) < 1e-9);
          assert.ok(Math.abs(put - Math.max(K - S, 0)) < 1e-9);
        }
      }
    }
  }
});

test('sigma=0 collapses to the deterministic (risk-free-growth) payoff', () => {
  for (const S of Ss) {
    for (const K of Ks) {
      for (const r of rs) {
        for (const T of Ts) {
          const call = priceCall(S, K, r, 0, T);
          const put = pricePut(S, K, r, 0, T);
          const fwd = K * Math.exp(-r * T);
          assert.ok(Math.abs(call - Math.max(S - fwd, 0)) < 1e-9);
          assert.ok(Math.abs(put - Math.max(fwd - S, 0)) < 1e-9);
        }
      }
    }
  }
});
