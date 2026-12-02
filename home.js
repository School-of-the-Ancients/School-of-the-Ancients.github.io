/*
 * Homepage media. Everything here is served from this site; nothing is requested
 * until a clip scrolls into view or the visitor presses play.
 */
(() => {
  'use strict';
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  const saveData = window.navigator?.connection?.saveData === true;
  const startMoving = !reduceMotion && !saveData;

  // The full demo has sound. Silent loops stop while it plays.
  const demo = document.getElementById('demo-video');
  const demoPlaying = () => Boolean(demo) && !demo.paused && !demo.ended;

  const loops = Array.from(document.querySelectorAll('video[data-autoloop]')).map(video => {
    const name = video.getAttribute('data-clip-name') || 'clip';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'film-toggle';
    // The button replaces the browser's own controls on these silent loops.
    video.removeAttribute('controls');
    video.parentNode.appendChild(button);

    const state = {wanted: startMoving, visible: typeof IntersectionObserver !== 'function'};
    const label = () => {
      const verb = video.paused ? 'Play' : 'Pause';
      button.textContent = verb;
      button.setAttribute('aria-label', verb + ' the ' + name);
    };
    const sync = () => {
      if (state.wanted && state.visible && !demoPlaying()) {
        const started = video.play();
        if (started && typeof started.catch === 'function') started.catch(() => {});
      } else {
        video.pause();
      }
      label();
    };
    button.addEventListener('click', () => {
      state.wanted = video.paused;
      if (state.wanted) state.visible = true;
      sync();
    });
    video.addEventListener('play', label);
    video.addEventListener('pause', label);
    label();
    return {video, state, sync};
  });

  if (typeof IntersectionObserver === 'function') {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const loop = loops.find(item => item.video === entry.target);
        if (!loop) continue;
        loop.state.visible = entry.isIntersecting;
        loop.sync();
      }
    }, {threshold: 0.35});
    for (const loop of loops) observer.observe(loop.video);
  } else {
    for (const loop of loops) loop.sync();
  }

  if (!demo) return;
  const syncLoops = () => { for (const loop of loops) loop.sync(); };
  demo.addEventListener('play', syncLoops);
  demo.addEventListener('pause', syncLoops);
  demo.addEventListener('ended', syncLoops);

  function playDemo(seconds) {
    if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0) {
      if (demo.readyState >= 1) demo.currentTime = seconds;
      else demo.addEventListener('loadedmetadata', () => { demo.currentTime = seconds; }, {once: true});
    }
    const started = demo.play();
    if (started && typeof started.catch === 'function') started.catch(() => {});
  }

  // "Watch the demo" links scroll to the player and start it.
  for (const link of document.querySelectorAll('a[data-play-demo]')) {
    link.addEventListener('click', () => playDemo());
  }
  // Each storyboard step can start the demo at its own moment.
  for (const button of document.querySelectorAll('button[data-seek]')) {
    const seconds = Number(button.getAttribute('data-seek'));
    if (!Number.isFinite(seconds)) continue;
    button.hidden = false;
    button.addEventListener('click', () => {
      playDemo(seconds);
      demo.scrollIntoView?.({block: 'center', behavior: reduceMotion ? 'auto' : 'smooth'});
    });
  }
})();
