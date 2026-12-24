/*
  The film. One GSAP timeline, 100 units long, is scrubbed by the scroll.
  FilmMap says where he is, Scenes holds the places, Character holds him.
*/
(function () {
  'use strict';
  const M = window.FilmMap;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = v => Math.min(1, Math.max(0, v));
  const FEET = 866;
  const TILT = 290;                                    // how far the camera drops to show the layers below the street

  function init() {
    const gsap = window.gsap, ST = window.ScrollTrigger;
    if (!gsap || !ST) return null;
    gsap.registerPlugin(ST);
    ST.config({ ignoreMobileResize: true });

    const film = document.getElementById('film');
    const root = document.documentElement;
    const track = document.querySelector('.story');
    const sets = window.Scenes.build(film);
    const tint = document.createElement('div'); tint.id = 'tint';
    film.insertBefore(tint, sets.flight.el);
    const actor = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); actor.id = 'actor';
    film.appendChild(actor);
    // Lamp light and the laptop's glow sit above the evening tint
    actor.innerHTML = `<defs><radialGradient id="warm"><stop offset="0" stop-color="#ffdf9a" stop-opacity=".95"/><stop offset=".25" stop-color="#ffc56a" stop-opacity=".4"/><stop offset="1" stop-color="#ffb45c" stop-opacity="0"/></radialGradient>
      <linearGradient id="cone" x2="0" y2="1"><stop stop-color="#ffdf9a" stop-opacity=".5"/><stop offset="1" stop-color="#ffc56a" stop-opacity=".1"/></linearGradient></defs>
      <g id="night" opacity="0"><path d="M268 592h48l90 262h-228Z" fill="url(#cone)"/><circle cx="292" cy="578" r="120" fill="url(#warm)"/><path d="M268 590h48l-6-28h-36Z" fill="#fff1c9"/><ellipse cx="292" cy="856" rx="150" ry="14" fill="#ffc56a" opacity=".35"/></g>`;
    const night = actor.querySelector('#night');
    const man = window.Character.mount(actor);

    const strata = document.querySelector('.strata');
    const answers = Array.from(sets.dubai.el.querySelectorAll('[data-at]')).map(el => ({ el, at: +el.dataset.at, on: false }));
    const apis = sets.dubai.el.querySelector('#api-count');
    const door = sets.flight.plane.querySelector('#door-open'), gear = sets.flight.plane.querySelector('#gear'), porthole = sets.flight.plane.querySelector('#porthole');

    // Values the timeline moves and draw() reads
    const v = { kUp: 0, kRun: 0, dUp: 900, dRun: 700, fly: 0, pitch: 0, tilt: 0, dusk: 0, cloud: 0 };

    /* ---------- Timeline ---------- */
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
    const chapters = [];
    let at = 0;
    document.querySelectorAll('.scene').forEach((el, i, all) => {
      const len = +el.dataset.len, first = i === 0, last = i === all.length - 1;
      chapters.push({ el, title: el.dataset.title, start: at / 100, end: (at + len) / 100 });
      if (first) tl.set(el, { autoAlpha: 1 }, 0); else tl.to(el, { autoAlpha: 1, duration: .5 }, at + .35);
      if (!last) tl.to(el, { autoAlpha: 0, duration: .5 }, at + len - .5);
      at += len;
    });
    tl.to('.leg.one', { opacity: 1, duration: .5 }, 22.6).to('.leg.one', { autoAlpha: 0, duration: .5 }, 25.6)
      .to('.leg.two', { opacity: 1, duration: .5 }, 26.4)
      // Take-off
      .to(v, { kRun: 1100, duration: 3, ease: 'power1.in' }, 22.1)
      .to(v, { kUp: 950, duration: 2.1, ease: 'power1.in' }, 22.9)
      .to(v, { fly: 1, duration: 2.8, ease: 'sine.inOut' }, 22.4)
      .to(v, { pitch: -9, duration: 1.1 }, 22.6).to(v, { pitch: 0, duration: 1.6 }, 24)
      .to(v, { cloud: 1, duration: 1.2 }, 22.8)
      .to('.sky-air', { opacity: 1, duration: 2 }, 22.6)
      .to('.sun', { yPercent: -40, xPercent: 60, duration: 8 }, 22)
      // Landing
      .set('.sky-gulf', { opacity: 1 }, 25.5).to('.sky-air', { opacity: 0, duration: 2.6 }, 26.6)
      .to(v, { dUp: 0, duration: 3.2, ease: 'power1.out' }, 27.6)
      .to(v, { dRun: 0, duration: 3.4, ease: 'power1.out' }, 27.9)
      .to(v, { pitch: 5, duration: 1.2 }, 27.6).to(v, { pitch: 0, duration: 1.6 }, 29.4)
      .to(v, { fly: 0, duration: 2.9, ease: 'sine.inOut' }, 28.5)
      .to(v, { cloud: 0, duration: 1.4 }, 29)
      // Under the street
      .to(v, { tilt: 1, duration: 1.3, ease: 'sine.inOut' }, 76.2)
      .to(v, { tilt: 0, duration: 1.3, ease: 'sine.inOut' }, 84.3)
      // Evening
      .to('.sky-dusk', { opacity: 1, duration: 2.4 }, 85).to(v, { dusk: 1, duration: 2.6 }, 85)
      .to('.sun', { yPercent: 420, duration: 3 }, 83.4)
      .set({}, {}, 100);

    ST.create({ trigger: track, start: 'top top', end: 'bottom bottom', animation: tl, scrub: .6 });

    /* ---------- Size ---------- */
    let u = 1, W = 1600, top = 0;
    function size() {
      const h = film.clientHeight, w = film.clientWidth;
      u = Math.max(h / 1000, .46); W = w / u; top = h - 1000 * u;
      root.style.setProperty('--u', u.toFixed(4) + 'px');
      actor.setAttribute('viewBox', `0 ${(-top / u).toFixed(2)} ${W.toFixed(2)} ${(h / u).toFixed(2)}`);
      dirty = true;
    }

    /* ---------- Draw ---------- */
    let dirty = true, lastP = -1, dir = 1, amp = 0, still = 1, answersFor = null;
    const cache = new Map();
    const move = (el, val) => { if (cache.get(el) !== val) { el.style.transform = val; cache.set(el, val); } };
    const show = (set, on) => { const s = on ? 'visible' : 'hidden'; if (set.vis !== s) { set.el.style.visibility = s; set.vis = s; } };

    function shift(set, cam, y) {
      set.layers.forEach(l => {
        const x = l.lock ? W * (W > 900 ? .74 : .7) + 190 - cam * l.depth : -cam * l.depth;
        const dy = y - v.tilt * TILT * (.35 + .65 * Math.min(1, l.depth));
        move(l.el, `translate3d(${(x * u).toFixed(1)}px,${(dy * u + top).toFixed(1)}px,0)`);
        l.items.forEach(it => {
          const on = it.x + it.w + x > -60 && it.x + x < W + 60;
          if (on !== it.on) { it.el.style.display = on ? '' : 'none'; it.on = on; }
        });
      });
    }

    function draw(p, time) {
      const s = M.stateAt(p, dir), away = p > M.BOARD;
      const camK = (away ? M.KASHMIR : s.walked) - M.ANCHOR * W + v.kRun;
      const walkedD = p < M.LAND ? 0 : s.walked;
      const camD = walkedD - M.ANCHOR * W - v.dRun;

      show(sets.kashmir, v.kUp < 940); show(sets.dubai, v.dUp < 890 && p > .25); show(sets.flight, p > .12 && p < .55);
      if (sets.kashmir.vis === 'visible') shift(sets.kashmir, camK, v.kUp);
      if (sets.dubai.vis === 'visible') shift(sets.dubai, camD, v.dUp);

      if (sets.flight.vis === 'visible') {
        const run = clamp((p - .215) / .12) * 4200;
        sets.flight.layers.forEach(l => {
          if (!l.depth) return;
          l.el.style.opacity = l.depth > 1 ? 1 : v.cloud.toFixed(3);
          move(l.el, `translate3d(${((W * (l.depth > 1 ? 1.02 : .6) - run * l.depth) * u).toFixed(1)}px,${top.toFixed(1)}px,0)`);
        });
        const wide = W > 900, size = Math.min(.86, W / 1060);
        const k = lerp(1, size, v.fly);
        const ground = M.ANCHOR * W + (away ? -walkedD : M.KASHMIR - s.walked);
        const px = lerp(ground, W * (wide ? .67 : .5) - 245 * size, v.fly), py = lerp(850, wide ? 800 : 740, v.fly) + (v.fly ? Math.sin(time * 1.3) * 5 * v.fly : 0);
        move(sets.flight.plane, `translate(${(px * u).toFixed(1)}px,${(py * u).toFixed(1)}px) rotate(${v.pitch.toFixed(2)}deg) scale(${k.toFixed(4)})`);
        door.setAttribute('opacity', (1 - clamp(v.fly * 9)).toFixed(2));
        gear.setAttribute('opacity', (1 - clamp((v.fly - .35) * 5)).toFixed(2));
        porthole.style.display = s.pose === 'fly' ? '' : 'none';
        sets.flight.plane.dataset.air = v.fly > .02 ? '1' : '0';
      }

      // The traveller
      const sitting = s.pose === 'sit' ? clamp((p - M.SIT) / .022) : 0;
      const hidden = s.pose === 'fly';
      actor.style.visibility = hidden ? 'hidden' : 'visible';
      if (!hidden) {
        let y = FEET, k = 1;
        if (s.set === 'kashmir') { const t = clamp((s.walked - 3224) / 150); y -= 84 * t; k = 1 - .16 * t; }
        else { const t = 1 - clamp((s.walked - 20) / 150); y -= 84 * t; k = 1 - .16 * t; }
        const far = s.x * W + s.walked;
        man.dress(s.set);
        man.pose(sitting ? 'sit' : 'walk', s.facing * far / window.Character.STRIDE, amp * (1 - sitting), sitting, sitting === 1 ? Math.sin(time * 9) * 1.6 * (Math.sin(time * .7) > -.3) : 0);
        man.place(s.x * W, s.facing, y - v.tilt * TILT, k);
      }

      // Stamps, windows and drawings respond as he reaches them
      if (answersFor !== walkedD) {
        answers.forEach(a => { const on = walkedD >= a.at; if (on !== a.on) { a.el.classList.toggle('on', on); a.on = on; } });
        const n = Math.round(88 * clamp((walkedD - 3230) / 360));
        if (apis.textContent !== String(n)) apis.textContent = n;
        answersFor = walkedD;
      }
      night.setAttribute('opacity', v.dusk.toFixed(2));
      night.setAttribute('transform', `translate(${(M.DUBAI - camD).toFixed(1)} 0)`);
      tint.style.opacity = (v.dusk * .72).toFixed(3);
      sets.dubai.el.style.setProperty('--lit', v.dusk.toFixed(2));
      root.classList.toggle('dusk', p > .864);
      strata.style.setProperty('--strata', ((908 - v.tilt * TILT) * u + top).toFixed(1) + 'px');
      film.dataset.pose = s.pose; film.dataset.p = p.toFixed(4);
    }

    gsap.ticker.add((time, dt) => {
      const p = tl.progress(), moved = Math.abs(p - lastP) > 1e-6;
      if (moved) { if (lastP >= 0) dir = p > lastP ? 1 : -1; still = 0; } else still += dt;
      const target = still > 90 ? 0 : 1;
      if (still > 350) dir = dir < 0 && still > 900 ? 1 : dir;
      const was = amp;
      amp += (target - amp) * (1 - Math.exp(-dt / 90));
      if (Math.abs(target - amp) < .004) amp = target;
      if (moved || dirty || amp !== was || still < 1100 || p >= M.SIT || v.fly > .02) { dirty = false; lastP = p; draw(p, time); }
    });

    size();
    window.addEventListener('resize', size);
    return { timeline: tl, chapters, size };
  }

  window.Film = { init };
})();
