import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlanningMenu } from '../components/PlanningMenu.tsx';

test('planning menu retains less common and new guides, without disabled features', () => {
  const html = renderToStaticMarkup(createElement(PlanningMenu<string>, {
    title: 'Explore the area',
    bot: 'guide',
    shortcuts: ['itinerary', 'outfitters'],
    value: 'itinerary',
    hidden: 'outfitters',
    choices: [['itinerary', 'Itinerary'], ['outfitters', 'Private chef'], ['trails', 'Trails'], ['new', 'A new guide']],
    onSelect: () => {},
  }));
  assert.equal(html.match(/<button /g)?.length, 1);
  assert.equal(html.match(/<option /g)?.length, 3);
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /<option value="itinerary" selected=""/);
  assert.match(html, /On the mountain/);
  assert.match(html, /A new guide/);
  assert.doesNotMatch(html, /outfitters|Private chef/);
});
