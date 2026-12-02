import assert from 'node:assert/strict';
import {existsSync, readFileSync, statSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const html = read('index.html');
const script = read('home.js');

test('every local asset the homepage names is in the repository', () => {
  const paths = new Set(Array.from(html.matchAll(/(?:src|poster|href)="(\/assets\/[^"#?]+)"/g), match => match[1]));
  paths.add('/assets/quest/share.jpg');
  assert.ok(paths.size >= 14, `found ${paths.size}`);
  for (const path of paths) {
    const file = new URL(`..${path}`, import.meta.url);
    assert.ok(existsSync(file), path);
    assert.ok(statSync(file).size > 1000, path);
  }
  assert.match(html, /<meta property="og:image" content="https:\/\/schooloftheancients\.com\/assets\/quest\/share\.jpg"/);
});

test('videos stay on this site and wait for the visitor', () => {
  const videos = html.match(/<video\b[^>]*>/g);
  assert.equal(videos.length, 4);
  for (const tag of videos) {
    assert.match(tag, /\bpreload="none"/, tag);
    assert.match(tag, /\bplaysinline\b/, tag);
    assert.match(tag, /\bcontrols\b/, tag);
    assert.match(tag, /\bposter="\/assets\//, tag);
    assert.doesNotMatch(tag, /\bautoplay\b/, tag);
  }
  // Only the full demo has sound. It plays in place, not on another service.
  assert.equal(videos.filter(tag => !/\bmuted\b/.test(tag)).length, 1);
  assert.match(html, /<video id="demo-video"[^>]*>\s*<source src="\/assets\/quest\/lesson\.mp4" type="video\/mp4">/);
  assert.doesNotMatch(html, /<source\b[^>]*\ssrc="https?:/);
  assert.doesNotMatch(html, /youtube|youtu\.be|vimeo/i);
});

test('the Quest footage is labelled as an AI portrayal next to the clip', () => {
  const hero = html.slice(html.indexOf('<figure class="hero-film">'), html.indexOf('<ul class="proof"'));
  assert.match(hero, /AI portrayal named for[^<]*Harold R\. Kaufman, not his voice or a recording of him/);
  assert.match(hero, /href="#notes"/);
  assert.match(html, /<section class="notes" id="notes"/);
  assert.match(html, /Professors are AI portrayals inspired by historical figures, not authentic voices or recordings\./);
  assert.match(html, /not affiliated with or endorsed by those people, their estates, or associated institutions/);
  assert.match(html, /Learning outcomes have not been independently established\./);
  assert.match(html, /The recording shortens the wait while the exhibit is built/);
});

test('relatives of someone portrayed are told how to ask for a change or removal', () => {
  const notes = html.slice(html.indexOf('<section class="notes" id="notes"'), html.indexOf('<section class="project-links"'));
  assert.match(notes, /<a href="\/copyright\/#portrayals">ask us to change or remove a portrayal<\/a>/);
  const concerns = read('copyright/index.html');
  assert.match(concerns, /<h2 id="portrayals">Portrayals of real people<\/h2>/);
  assert.match(concerns, /relative or authorized representative of someone portrayed/);
  assert.match(concerns, /href="mailto:[^"?]+\?subject=Portrayal%20request"/);
  assert.match(concerns, /We will review the request and reply/);
});

test('the six steps name moments inside the 2:59 demo', () => {
  const seeks = Array.from(html.matchAll(/<a class="chapter" href="#demo" data-seek="(\d+)">.*?Play from <\/span>(\d):(\d\d)<\/span><\/a>/g));
  assert.equal(seeks.length, 6);
  let last = -1;
  for (const [, seconds, minute, second] of seeks) {
    assert.equal(Number(seconds), Number(minute) * 60 + Number(second));
    assert.ok(Number(seconds) > last && Number(seconds) < 179);
    last = Number(seconds);
  }
});

test('the waitlist sits right below the demo and stays one click away', () => {
  const at = text => { const index = html.indexOf(text); assert.notEqual(index, -1, text); return index; };
  assert.ok(at('id="demo"') < at('id="early-access"'));
  assert.ok(at('id="early-access"') < at('id="lesson-clips"'));
  assert.ok(at('id="early-access"') < at('class="field-note"'));
  assert.match(html, /<html lang="en" class="home">/);
  assert.match(html, /<header class="site-header sticky">/);
  assert.match(read('home.css'), /\.site-header\.sticky\{position:sticky;top:0/);
  assert.equal(html.match(/href="#early-access"/g).length, 3);
});

test('media provenance and rights are recorded', () => {
  assert.match(read('assets/README.md'), /## Quest lesson footage/);
  assert.match(read('assets/README.md'), /quest\/lesson\.mp4/);
  assert.match(read('RIGHTS.md'), /footage from the public contest recording/);
  assert.match(read('llms.txt'), /schooloftheancients\.com\/#demo/);
});

// A small stand-in for the page, enough to run home.js.
const prevented = {count: 0};
function page({reduceMotion = false, saveData = false, observer = true} = {}) {
  const listeners = () => {
    const map = new Map();
    return {map, addEventListener(type, fn) { (map.get(type) ?? map.set(type, []).get(type)).push(fn); },
      emit(type) { for (const fn of map.get(type) ?? []) fn({preventDefault() { prevented.count += 1; }}); }};
  };
  function video(attributes) {
    const events = listeners();
    const element = {...events, attributes: {...attributes}, paused: true, ended: false, readyState: 0, currentTime: 0, plays: 0,
      children: [], scrolled: 0,
      getAttribute: key => element.attributes[key] ?? null,
      removeAttribute: key => { delete element.attributes[key]; },
      play() { element.plays += 1; element.paused = false; events.emit('play'); return Promise.resolve(); },
      pause() { if (!element.paused) { element.paused = true; events.emit('pause'); } },
      scrollIntoView() { element.scrolled += 1; }};
    element.parentNode = {appendChild: child => element.children.push(child)};
    return element;
  }
  const loops = [video({'data-autoloop': '', 'data-clip-name': 'Quest lesson clip', controls: ''}), video({'data-autoloop': '', controls: ''})];
  const demo = video({controls: ''});
  const link = listeners();
  const jump = {...listeners(), getAttribute: () => '36'};
  let observed;
  class Observer {
    constructor(callback) { observed = {callback, targets: []}; }
    observe(target) { observed.targets.push(target); }
  }
  const document = {
    getElementById: id => (id === 'demo-video' ? demo : null),
    createElement: () => ({...listeners(), attributes: {}, setAttribute(key, value) { this.attributes[key] = value; }}),
    querySelectorAll: selector => selector.startsWith('video') ? loops : selector.startsWith('a') ? [link] : [jump],
  };
  const context = {document, Promise, Number, Boolean, Array,
    window: {matchMedia: () => ({matches: reduceMotion}), navigator: {connection: {saveData}}}};
  if (observer) context.IntersectionObserver = Observer;
  vm.runInNewContext(script, context);
  const see = (target, isIntersecting) => observed.callback([{target, isIntersecting}]);
  return {loops, demo, link, jump, see, buttons: loops.map(loop => loop.children[0])};
}

test('silent clips move only while they are on screen', () => {
  const p = page();
  assert.equal(p.loops[0].getAttribute('controls'), null);
  assert.equal(p.buttons[0].textContent, 'Play');
  assert.equal(p.buttons[0].attributes['aria-label'], 'Play the Quest lesson clip');
  assert.equal(p.loops[0].plays, 0);
  p.see(p.loops[0], true);
  assert.equal(p.loops[0].paused, false);
  assert.equal(p.loops[1].plays, 0);
  assert.equal(p.buttons[0].textContent, 'Pause');
  p.see(p.loops[0], false);
  assert.equal(p.loops[0].paused, true);
});

test('reduced motion and data saver leave clips still until asked', () => {
  for (const options of [{reduceMotion: true}, {saveData: true}]) {
    const p = page(options);
    p.see(p.loops[0], true);
    assert.equal(p.loops[0].plays, 0);
    p.buttons[0].emit('click');
    assert.equal(p.loops[0].paused, false);
    p.buttons[0].emit('click');
    assert.equal(p.loops[0].paused, true);
    p.see(p.loops[0], true);
    assert.equal(p.loops[0].paused, true, 'a clip the visitor paused stays paused');
  }
});

test('the demo starts at a chosen step and quiets the loops', () => {
  const p = page();
  p.see(p.loops[0], true);
  const before = prevented.count;
  p.jump.emit('click');
  assert.equal(prevented.count, before + 1, 'the step link does not also jump the page');
  assert.equal(p.demo.paused, false);
  assert.equal(p.demo.scrolled, 1);
  assert.equal(p.loops[0].paused, true);
  p.demo.emit('loadedmetadata');
  assert.equal(p.demo.currentTime, 36);
  p.demo.pause();
  assert.equal(p.loops[0].paused, false);
  p.link.emit('click');
  assert.equal(p.demo.paused, false);
  assert.equal(p.loops[0].paused, true);
});

test('without IntersectionObserver the clips simply start', () => {
  const p = page({observer: false});
  assert.equal(p.loops[0].paused, false);
  assert.equal(p.loops[1].paused, false);
});
