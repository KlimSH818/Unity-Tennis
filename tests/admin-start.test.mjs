import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {adminShell, planningControls} from '../src/admin-shell.mjs';

const readPublic = file => readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8');
const copy = JSON.parse(readPublic('academy-copy.js').replace(/^window\.ACADEMY_COPY = /, '').trim().replace(/;$/, ''));

test('the first admin response contains the real shell before scripts or booking data arrive', () => {
  const page = readPublic('admin/index.html');
  assert.ok(page.includes(adminShell(copy.de, 'de')));
  assert.match(page, /<h1>Planung<\/h1>/);
  assert.match(page, /<span id="save-indicator" hidden><\/span>/);
  assert.doesNotMatch(page, /admin-initial|Academy OS · Laden|data-quick-coach=/);
});

test('planning has the same controls during loading and after activation in every language', () => {
  for (const [lang, c] of Object.entries(copy)) {
    const pending = planningControls(c, {pending: true});
    assert.equal(pending.replaceAll(' disabled', ''), planningControls(c));
    assert.ok([...pending.matchAll(/<(?:button|input)\b[^>]*>/g)].every(([tag]) => tag.includes(' disabled')));
    const shell = adminShell(c, lang);
    assert.ok(shell.includes(`<h1>${c.planning}</h1>`));
    assert.ok(shell.includes(`data-retry-plan>${c.retryPlan}</a>`));
    assert.ok(shell.includes(c.enablePlanningScripts));
  }
});
