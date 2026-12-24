import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, TOPICS } from '../study-cards.js';
import { STRATEGIES } from '../position.js';

test('every card is complete, has a known topic, and is unique', () => {
  for (const card of CARDS) {
    for (const field of ['id', 'topic', 'term', 'definition', 'why']) {
      assert.ok(card[field]?.trim(), `${card.id}: missing ${field}`);
    }
    assert.ok(TOPICS.includes(card.topic), `${card.id}: unknown topic ${card.topic}`);
  }
  assert.equal(new Set(CARDS.map((c) => c.id)).size, CARDS.length);
  assert.equal(new Set(CARDS.map((c) => c.term)).size, CARDS.length);
});

test('every topic has cards, and every multi-leg strategy has one', () => {
  for (const topic of TOPICS) assert.ok(CARDS.some((c) => c.topic === topic), topic);
  const terms = CARDS.map((c) => c.term);
  for (const { name } of Object.values(STRATEGIES)) {
    if (!name.startsWith('Long ')) assert.ok(terms.includes(name), name);
  }
});
