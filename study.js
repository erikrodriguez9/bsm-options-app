// Study Mode: swaps the calculator for a grid of flip cards. The #study URL
// hash is the only state, so the Back button and shared links work.
import { CARDS, TOPICS } from './study-cards.js';

const HASH = '#study';

const calculator = document.querySelector('main');
const footer = document.querySelector('footer');
const studyView = document.getElementById('study-view');
const studyToggle = document.getElementById('study-toggle');
const filters = document.getElementById('study-filters');
const grid = document.getElementById('study-grid');

function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** A button showing the term, which flips to the definition when clicked. */
function createCard({ topic, term, definition, why, formula }) {
  const card = el('button', 'card');
  card.type = 'button';
  card.dataset.topic = topic;

  const front = el('span', 'card-face card-front');
  front.append(el('span', 'card-topic', topic), el('span', 'card-term', term));

  const back = el('span', 'card-face card-back');
  back.append(el('span', 'card-back-term', term), el('span', 'card-text', definition));
  if (formula) back.append(el('span', 'card-formula', formula));
  const reason = el('span', 'card-text');
  reason.append(el('strong', '', 'Why it matters: '), why);
  back.append(reason);

  const inner = el('span', 'card-inner');
  inner.append(front, back);
  card.append(inner);
  card.addEventListener('click', () => card.classList.toggle('is-flipped'));
  return card;
}

const cards = CARDS.map(createCard);
grid.append(...cards);

const filterButtons = ['All', ...TOPICS].map((topic) => {
  const button = el('button', 'filter', topic);
  button.type = 'button';
  button.addEventListener('click', () => showTopic(topic));
  return button;
});
filters.append(...filterButtons);

function showTopic(topic) {
  for (const card of cards) card.hidden = topic !== 'All' && card.dataset.topic !== topic;
  for (const button of filterButtons) {
    button.setAttribute('aria-pressed', String(button.textContent === topic));
  }
}
showTopic('All');

function showCurrentView() {
  const isStudying = location.hash === HASH;
  calculator.hidden = isStudying;
  footer.hidden = isStudying;
  studyView.hidden = !isStudying;
  // The button names the view it switches to.
  studyToggle.textContent = isStudying ? 'Calculator' : 'Study mode';
}

studyToggle.addEventListener('click', () => {
  location.hash = location.hash === HASH ? '' : HASH;
  window.scrollTo(0, 0);
});
window.addEventListener('hashchange', showCurrentView);
showCurrentView();
