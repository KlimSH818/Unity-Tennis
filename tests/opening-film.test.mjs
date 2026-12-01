import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const controller = readFileSync(new URL('../src/opening-film.mjs', import.meta.url), 'utf8');

function openFilm(blocked = false) {
  const film = new EventTarget();
  const animation = {media: 'not all'};
  const doc = new EventTarget();
  const classes = new Set();
  film.classList = {add: name => classes.add(name), remove: name => classes.delete(name)};
  film.paused = true;
  film.readyState = 0;
  film.play = async () => {
    if (blocked) throw new DOMException('Autoplay disabled', 'NotAllowedError');
    film.paused = false;
    film.readyState = 4;
    film.dispatchEvent(new Event('playing'));
  };
  doc.hidden = false;
  doc.querySelector = selector => selector === '#hero-film' ? film : animation;
  vm.runInNewContext(controller, {document: doc, window: new EventTarget(), setTimeout, clearTimeout});
  return {film, animation, classes};
}

test('a fresh visit plays the muted film and tapping it does not pause it', async () => {
  const {film, animation, classes} = openFilm();
  await Promise.resolve();
  assert.equal(film.muted, true);
  assert.ok(classes.has('is-playing'));
  film.dispatchEvent(new Event('click'));
  assert.equal(film.paused, false);
  assert.equal(animation.media, 'not all');
});

test('a denied mobile autoplay request starts the animated picture without a tap', async () => {
  const {animation, classes} = openFilm(true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(animation.media, 'all');
  assert.equal(classes.has('is-playing'), false);
});

test('a browser interruption reveals the animation until the film resumes', () => {
  const {film, animation, classes} = openFilm();
  film.paused = true;
  film.dispatchEvent(new Event('pause'));
  assert.equal(animation.media, 'all');
  assert.equal(classes.has('is-playing'), false);
  film.paused = false;
  film.dispatchEvent(new Event('playing'));
  assert.equal(animation.media, 'not all');
  assert.ok(classes.has('is-playing'));
});

test('every homepage ships eager mobile and desktop sources and has no play button', () => {
  for (const path of ['index.html', ...['de','en','es','ar','ru'].map(lang => lang + '/index.html')]) {
    const html = readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');
    const hero = html.match(/<figure class="opening-figure">([\s\S]+?)<\/figure>/)[1];
    assert.match(hero, /<video[^>]+autoplay muted loop playsinline preload="auto"/);
    assert.match(hero, /<source media="\(max-width: 760px\)" src="\/assets\/tennis-film-640\.mp4/);
    assert.match(hero, /data-media-slot="hero-video" src="\/assets\/tennis-film\.mp4/);
    assert.match(hero, /<noscript><img[^>]+tennis-film-loop\.webp/);
    assert.doesNotMatch(hero, /<button|\scontrols(?:[\s=>])|data-film-control|data-src=/);
  }
});
