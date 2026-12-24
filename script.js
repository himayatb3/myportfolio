/* Page controls around the film: résumé, chapter marks, skip, keyboard. */
(() => {
  'use strict';
  const root = document.documentElement;
  const resume = document.getElementById('resume');
  const film = root.classList.contains('js') ? window.Film && window.Film.init() : null;
  if (film) window.__story = true; else root.classList.remove('js');

  /* ---------- Résumé (works with or without the film) ---------- */
  function openResume(e) {
    if (e) e.preventDefault();
    if (root.classList.contains('js') && typeof resume.showModal === 'function') { resume.showModal(); resume.scrollTop = 0; }
    else resume.scrollIntoView();
  }
  document.querySelectorAll('[data-open-resume]').forEach(el => el.addEventListener('click', openResume));
  document.querySelectorAll('[data-close-resume]').forEach(el => el.addEventListener('click', () => resume.close()));
  resume.addEventListener('click', e => { if (e.target === resume) resume.close(); });
  if (!film) return;

  /* ---------- Chapters ---------- */
  const chapters = film.chapters;
  const track = document.querySelector('.story');
  const list = document.querySelector('.timeline ol');
  const bar = document.querySelector('.timeline');
  const label = document.querySelector('.hud-num');
  const cue = document.querySelector('.cue');
  const SCREENS = 24;                                  // length of the whole walk, in screen heights
  let active = -1;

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
  // Where to land inside a chapter. The flight lands on Dubai; on wide screens he stops just past the sign he would cover.
  const STOP = window.innerWidth > window.innerHeight ? { 3: .72, 5: .72, 6: .63, 7: .8 } : { 3: .72 };
  function goTo(i) {
    const c = chapters[i], last = i === chapters.length - 1;
    const p = last ? 1 : i === 0 ? 0 : c.start + (c.end - c.start) * (STOP[i] || .5);
    window.scrollTo({ top: p * range(), behavior: 'smooth' });
  }
  document.querySelectorAll('[data-chapter-jump]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); goTo(+el.dataset.chapterJump || 0); }));
  document.querySelectorAll('[data-skip]').forEach(el => el.addEventListener('click', () => goTo(chapters.length - 1)));

  let kept = progress();
  function onScroll() {
    const p = kept = progress();
    let now = 0;
    chapters.forEach((c, i) => { if (p >= c.start) now = i; });
    bar.style.setProperty('--progress', p.toFixed(4));
    cue.classList.toggle('gone', window.scrollY > 30);
    if (now !== active) {
      active = now;
      label.textContent = chapters[now].title;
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
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', layout);
  onScroll();

  window.addEventListener('keydown', e => {
    if (resume.open || (e.key !== 'PageDown' && e.key !== 'PageUp')) return;
    e.preventDefault();
    goTo(Math.min(chapters.length - 1, Math.max(0, active + (e.key === 'PageDown' ? 1 : -1))));
  });
})();
