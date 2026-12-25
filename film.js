/* The film: title screen, titles in time with the music, and the controls. */
(function () {
  'use strict';
  const stage = document.querySelector('.stage'), video = document.getElementById('video'); if (!stage || !video.canPlayType) return;
  const $ = (s, r) => (r || stage).querySelector(s), all = (s, r) => [...(r || stage).querySelectorAll(s)], BEAT = 60 / 90, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = x => 1 - Math.pow(1 - x, 3);
  video.removeAttribute('controls');

  /* ---------- Where the man stands in each shot (0 left, 1 right), so an upright phone can follow him ---------- */
  const FOCUS = [[0, .70], [6, .57], [12, .46], [15, .66], [20, .56], [23, .46], [26, .62], [30, .58], [34, .47], [40, .63], [44, .50], [48, .70], [60, .50], [64, .62], [68, .50], [70, .62], [72, .60], [74, .50], [76, .70]];
  function focus(beat) {
    const w = stage.clientWidth, h = stage.clientHeight, vw = h * 16 / 9; if (vw <= w * 1.02) { video.style.objectPosition = ''; return; }
    let f = FOCUS[0][1]; for (const [b, x] of FOCUS) if (beat >= b - .01) f = x;
    if (beat >= 48 && beat < 60) f = .72 - .16 * clamp((beat - 50) / 8, 0, 1);              // he walks across the control room
    video.style.objectPosition = clamp((f * vw - w / 2) / (vw - w), 0, 1) * 100 + '% 50%';
  }

  /* ---------- Titles ---------- */
  const titles = all('.t').map(el => ({ el, a: +el.dataset.in, b: +el.dataset.out, hit: 'hit' in el.dataset, late: all('[data-at]', el).map(l => ({ el: l, at: +l.dataset.at })) }));
  function enter(el, x, hit) {                             // x: beats since it was called
    if (hit) { const k = clamp(x / .22, 0, 1); el.style.opacity = k > 0 ? 1 : 0; el.style.scale = 1 + .35 * Math.pow(1 - k, 3); el.style.filter = ''; }
    else { const k = ease(clamp(x / 1.6, 0, 1)); el.style.opacity = k; el.style.scale = 1; el.style.filter = k < 1 ? `blur(${((1 - k) * 14).toFixed(1)}px)` : ''; }
  }
  function draw(time) {
    const beat = time / BEAT; focus(beat);
    for (const t of titles) {
      const on = beat >= t.a && beat < t.b; if (t.on !== on) { t.on = on; t.el.style.visibility = on ? 'visible' : 'hidden'; } if (!on) continue;
      const x = beat - t.a; enter(t.el, x, t.hit); const out = t.hit ? 1 : clamp((t.b - beat) / .5, 0, 1); if (out < 1) t.el.style.opacity = Math.min(+t.el.style.opacity, out);
      t.el.style.transform = `scale(${(1 + .006 * Math.min(x, 12)).toFixed(4)})`;
      for (const l of t.late) enter(l.el, beat - l.at, t.hit);
    }
    bar.style.setProperty('--x', video.duration ? time / video.duration : 0);
  }

  /* ---------- State ---------- */
  const bar = $('.track i'), seek = $('.track input'), toggle = $('[data-toggle]'), mute = $('[data-mute]'), full = $('[data-full]'), pp = $('.pp');
  let state = 'menu', idle = 0, held = false;
  const set = s => { state = stage.dataset.state = s; const playing = s === 'playing'; toggle.setAttribute('aria-label', playing ? 'Pause' : s === 'ended' ? 'Play again' : 'Play'); pp.setAttribute('d', playing ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M7 4l13 8-13 8z'); wake(); };
  const wake = () => { stage.classList.remove('idle'); clearTimeout(idle); if (state === 'playing') idle = setTimeout(() => stage.classList.add('idle'), 2400); };
  async function play(from) {
    if (from !== undefined) video.currentTime = from;
    if (Math.abs(stage.getBoundingClientRect().top) > 4) window.scrollTo({ top: stage.getBoundingClientRect().top + scrollY, behavior: 'instant' });
    $('.fault').hidden = true; set('playing');
    try { await video.play(); } catch (e) { if (e.name === 'AbortError') return; set(video.currentTime > 0 ? 'paused' : 'menu'); if (e.name === 'NotSupportedError') $('.fault').hidden = false; }
  }
  const pause = () => { video.pause(); if (state === 'playing') set('paused'); };
  const flip = () => state === 'playing' ? pause() : play(state === 'ended' ? 0 : undefined);
  function loop() { draw(video.currentTime); if (!held && video.duration) seek.value = video.currentTime / video.duration * 1000; if (state === 'playing') requestAnimationFrame(loop); }
  video.addEventListener('playing', () => requestAnimationFrame(loop)); video.addEventListener('seeked', () => draw(video.currentTime));
  video.addEventListener('ended', () => { set('ended'); draw(video.duration - .01); });
  video.addEventListener('pause', () => { if (state === 'playing' && !video.ended) set('paused'); });
  video.lastElementChild.addEventListener('error', () => { $('.fault').hidden = false; set('menu'); });

  all('[data-play]').forEach(b => b.addEventListener('click', () => { play(0); toggle.focus({ preventScroll: true }); }));
  document.querySelectorAll('[data-again]').forEach(a => a.addEventListener('click', () => play(0)));
  toggle.addEventListener('click', flip); video.addEventListener('click', () => { if (state === 'menu') return; if (matchMedia('(pointer:coarse)').matches && stage.classList.contains('idle')) return wake(); flip(); });
  mute.addEventListener('click', () => { video.muted = !video.muted; mute.classList.toggle('off', video.muted); mute.setAttribute('aria-label', video.muted ? 'Turn sound on' : 'Turn sound off'); });
  const canFull = stage.requestFullscreen; if (!canFull) full.remove(); else full.addEventListener('click', () => document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen().catch(() => {}));
  seek.addEventListener('input', () => { held = true; if (state === 'ended') set('paused'); if (video.duration) video.currentTime = seek.value / 1000 * video.duration; wake(); }); seek.addEventListener('change', () => { held = false; });
  ['pointermove', 'pointerdown', 'focusin'].forEach(n => stage.addEventListener(n, wake));
  // Leaving the film for the résumé pauses it
  window.addEventListener('scroll', () => { if (state === 'playing' && !document.fullscreenElement && stage.getBoundingClientRect().bottom < innerHeight * .35) pause(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  stage.querySelectorAll('a[href="#resume"]').forEach(a => a.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); pause(); }));

  /* ---------- The title screen works with arrow keys, like a game ---------- */
  const items = all('.menu li'), pick = i => items.forEach((li, k) => li.classList.toggle('on', k === i)); let at = 0; pick(0);
  items.forEach((li, i) => ['pointerenter', 'focusin'].forEach(n => li.addEventListener(n, () => pick(at = i))));
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || stage.getBoundingClientRect().bottom < innerHeight * .5) return; const on = document.activeElement;
    if (state === 'menu') {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pick(at = (at + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length); items[at].querySelector('a,button').focus({ preventScroll: true }); }
      else if (e.key === 'Enter' && (on === document.body || !on)) items[at].querySelector('a,button').click();
      return;
    }
    if (e.key === ' ' && !(on && on.matches('button,a'))) { e.preventDefault(); flip(); }
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && on !== seek) { video.currentTime = clamp(video.currentTime + (e.key === 'ArrowRight' ? 5 : -5), 0, video.duration || 0); if (state === 'ended') set('paused'); wake(); }
    if (e.key === 'm') mute.click();
  });
  window.addEventListener('resize', () => state === 'menu' ? focus(18) : draw(video.currentTime)); focus(18);
  window.Film = { draw, set, play, pause, get state() { return state; } };
})();
