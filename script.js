/* Page controls around the film: résumé, chapter marks, skip, keyboard. */
(() => {
  'use strict';
  const root = document.documentElement;
  const resume = document.getElementById('resume');

  /* ---------- Résumé (works with or without the film) ---------- */
  function openResume(e) {
    if (e) e.preventDefault();
    if (root.classList.contains('js') && typeof resume.showModal === 'function') { resume.showModal(); resume.scrollTop = 0; }
    else resume.scrollIntoView();
  }
  document.querySelectorAll('[data-open-resume]').forEach(el => el.addEventListener('click', openResume));
  document.querySelectorAll('[data-close-resume]').forEach(el => el.addEventListener('click', () => resume.close()));
  resume.addEventListener('click', e => { if (e.target === resume) resume.close(); });

  /* ---------- Start the film, or leave a normal page ---------- */
  const listening = new AbortController(), on = { signal: listening.signal };
  let film = null, active = -1;
  function plain() {                                   // the film can't go on: turn back into a normal page at the same chapter
    const here = film && active > 0 ? film.chapters[active].el : null;
    listening.abort();
    if (film) film.stop();
    film = null;
    if (resume.open) resume.close();
    root.classList.remove('js', 'dusk', 'playing', 'high', 'ending'); if (window.Sound && window.Sound.on) window.Sound.toggle(false); document.querySelector('.story').style.height = '';
    if (here) here.scrollIntoView();
  }
  if (!root.classList.contains('js') && window.canPlayFilm && window.scrollY < 40) root.classList.add('js');   // scripts arrived late
  if (!root.classList.contains('js') || location.protocol === 'file:' || !window.Film) return plain();
  window.__story = true;
  const loader = document.querySelector('.loader');
  window.Film.load(k => { loader.style.setProperty('--loaded', k); }).then(got => new Promise(r => setTimeout(r, 30, got))).then(got => {
    if (!root.classList.contains('js')) return;
    film = window.Film.init(got, plain); if (!film) throw new Error('no graphics');
    if (window.__filmStill) window.__film = film;
    root.classList.add('playing'); run();
  }).catch(e => { console.warn('The film could not start:', e); if (film) return plain(); document.querySelectorAll('#film canvas').forEach(c => c.remove()); plain(); });

  function run() {
  /* ---------- Chapters ---------- */
  const chapters = film.chapters;
  const track = document.querySelector('.story');
  const list = document.querySelector('.timeline ol');
  const bar = document.querySelector('.timeline');
  const label = document.querySelector('.hud-num');
  const cue = document.querySelector('.cue');
  const SCREENS = 32;                                  // length of the whole walk, in screen heights

  const marks = chapters.map((c, i) => {
    const li = document.createElement('li'), b = document.createElement('button');
    li.style.left = c.start * 100 + '%';
    b.type = 'button'; b.setAttribute('aria-label', 'Go to ' + c.title);
    b.innerHTML = `<span>${c.title}</span>`;
    b.addEventListener('click', () => goTo(i));
    li.appendChild(b); list.appendChild(li);
    return li;
  });
  marks[marks.length - 1].style.left = '100%';

  const range = () => track.offsetHeight - window.innerHeight;
  const progress = () => Math.min(1, Math.max(0, window.scrollY / range()));
  const STOP = { 3: .9, 5: .62, 6: .5, 8: .3 };       // where to land inside a chapter, if not the middle
  function goTo(i) {
    const c = chapters[i], last = i === chapters.length - 1;
    const p = last ? 1 : i === 0 ? 0 : c.start + (c.end - c.start) * (STOP[i] || .5);
    window.scrollTo({ top: p * range(), behavior: 'smooth' });
  }
  document.querySelectorAll('[data-chapter-jump]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); goTo(+el.dataset.chapterJump || 0); }));
  document.querySelectorAll('[data-skip]').forEach(el => el.addEventListener('click', () => goTo(chapters.length - 1)));

  /* ---------- Sound ---------- */
  const horns = [...document.querySelectorAll('[data-sound]')]; if (!window.Sound) horns.forEach(b => b.remove());
  horns.forEach(b => b.addEventListener('click', async () => {
    const want = !window.Sound.on, say = b.querySelector('span'), was = say.textContent; horns.forEach(k => k.setAttribute('aria-pressed', want));
    if (want) say.textContent = 'Loading sound';
    try { await window.Sound.toggle(want); } catch (e) { horns.forEach(k => k.setAttribute('aria-pressed', 'false')); say.textContent = 'Sound can’t play here'; return; }
    say.textContent = was === 'Loading sound' ? 'Sound' : was; const l = document.querySelector('.listen span'); l.textContent = want ? 'Sound is on' : 'Walk with sound';
  }, on));

  let kept = progress();
  function onScroll() {
    const p = kept = progress();
    let now = 0;
    chapters.forEach((c, i) => { if (p >= c.start) now = i; });
    bar.style.setProperty('--progress', p.toFixed(4));
    cue.classList.toggle('gone', window.scrollY > 30);
    if (now !== active) {
      active = now;
      label.textContent = chapters[now].title; root.classList.toggle('high', chapters[now].el.classList.contains('s-layers'));
      marks.forEach((m, k) => m.classList.toggle('current', k === now));
    }
  }

  // Phones change height when the address bar hides, so only a new width or a big change counts
  let w = 0, h = 0;
  function layout() {
    const nw = window.innerWidth, nh = window.innerHeight;
    if (nw === w && Math.abs(nh - h) < 140) return;
    const p = kept; w = nw; h = nh;
    track.style.height = (SCREENS * h + h) + 'px';
    window.ScrollTrigger.refresh();
    if (p > 0) window.scrollTo({ top: p * range(), behavior: 'instant' });
    onScroll();
  }
  layout();
  window.addEventListener('scroll', onScroll, { passive: true, signal: on.signal });
  window.addEventListener('resize', layout, on);
  onScroll();

  let heading = 0, pressed = -1e4;
  window.addEventListener('keydown', e => {
    if (resume.open || (e.key !== 'PageDown' && e.key !== 'PageUp')) return;
    e.preventDefault();
    const from = e.timeStamp - pressed < 900 ? heading : active;      // quick presses add up
    heading = Math.min(chapters.length - 1, Math.max(0, from + (e.key === 'PageDown' ? 1 : -1))); pressed = e.timeStamp;
    goTo(heading);
  }, on);
  }
})();
