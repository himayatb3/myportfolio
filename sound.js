/*
  The soundtrack. Nothing loads or plays until the visitor turns it on.
  Four versions of one tune run in step, all in the same key and tempo, and the place decides which is heard.
  Under them lie the lake, the aircraft or the city; on top, his steps and the things that answer him.
*/
(function () {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ramp = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
  const hump = (p, a, b, c, d) => Math.min(ramp(p, a, b), 1 - ramp(p, c, d));
  // Seconds of the loop, in files that carry a little extra at both ends
  const LOOPS = { srinagar: 40, flight: 40, dubai: 40, finale: 40, lake: 24, plane: 24, city: 24 }, EXTRA = .25;
  // Where each short sound sits in fx.m4a: start and length in seconds
  const FX = { gravel0: [.05, .245], gravel1: [.345, .245], gravel2: [.64, .245], gravel3: [.935, .245], wet0: [1.23, .23], wet1: [1.51, .23], wet2: [1.79, .23], wet3: [2.07, .23], metal0: [2.35, .45], metal1: [2.85, .45], metal2: [3.35, .45], tick: [3.85, 1.4], relay: [5.3, .35], paper: [5.7, .7], board: [6.45, .25], key0: [6.75, .064], key1: [6.864, .064], key2: [6.978, .064], key3: [7.092, .064], bench: [7.206, .52], land0: [7.776, 4.1], land1: [11.926, 4.1], land2: [16.076, 4.1], land3: [20.226, 4.1], rise: [24.376, 2.2], door: [26.626, .5] };
  let ctx = null, master, fxBus, fx = null, on = false, loading = null, lastKey = 0;
  const gains = {};

  async function start() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) throw new Error('no audio');
    ctx = new AC(); if (ctx.state === 'suspended') ctx.resume();
    const limiter = ctx.createDynamicsCompressor(); limiter.threshold.value = -9; limiter.ratio.value = 8; limiter.attack.value = .004; limiter.release.value = .2;
    master = ctx.createGain(); master.gain.value = 0; master.connect(limiter); limiter.connect(ctx.destination); fxBus = ctx.createGain(); fxBus.gain.value = .8; fxBus.connect(master);
    const get = async n => { const r = await fetch('assets/sound/' + n + '.m4a'); if (!r.ok) throw new Error(n + ' ' + r.status); const b = await r.arrayBuffer(); return new Promise((ok, no) => { const p = ctx.decodeAudioData(b, ok, no); if (p && p.then) p.then(ok, no); }); };
    const names = Object.keys(LOOPS), got = await Promise.all([...names, 'fx'].map(get)); fx = got.pop();
    const at = ctx.currentTime + .08;
    names.forEach((n, i) => { const s = ctx.createBufferSource(), g = gains[n] = ctx.createGain(); g.gain.value = 0; s.buffer = got[i]; s.loop = true; s.loopStart = EXTRA; s.loopEnd = EXTRA + LOOPS[n]; s.connect(g); g.connect(master); s.start(at, EXTRA); });
  }
  async function toggle(want) {
    on = want === undefined ? !on : want;
    if (on && !loading) loading = start().catch(e => { loading = null; on = false; if (ctx) ctx.close(); ctx = null; throw e; });
    await loading; if (!ctx) return on;
    if (on) await ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(on ? .9 : 0, ctx.currentTime, on ? .5 : .12);
    return on;
  }
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume(); });

  function hit(name, gain, pan, delay) {
    if (!on || !fx || ctx.state !== 'running') return; const c = FX[name]; if (!c) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = fx; s.playbackRate.value = .96 + Math.random() * .08; g.gain.value = gain; s.connect(g);
    if (ctx.createStereoPanner && pan) { const q = ctx.createStereoPanner(); q.pan.value = clamp(pan, -1, 1); g.connect(q); q.connect(fxBus); } else g.connect(fxBus);
    s.start(ctx.currentTime + (delay || 0), c[0], c[1] / .96);
  }
  // What each layer should be doing at p. The quiet inside the cloud and just before the drones is on purpose.
  function levels(p, power) {
    const cloud = 1 - .85 * hump(p, .262, .274, .286, .302), hush = 1 - .8 * hump(p, .885, .895, .902, .912);
    return {
      srinagar: (1 - ramp(p, .205, .24)) * .85, flight: hump(p, .215, .245, .30, .328) * cloud, dubai: hump(p, .312, .345, .868, .898) * hush, finale: ramp(p, .902, .926) * .95,
      lake: (1 - ramp(p, .225, .25)) * .9, plane: power * hump(p, .19, .225, .325, .342) * (.45 + .55 * hump(p, .2, .222, .30, .325)), city: ramp(p, .30, .335) * .9
    };
  }
  let last = 0;
  function frame(p, power, typing, t) {
    if (!on || !fx) return;
    if (t - last > .08) { last = t; const l = levels(p, power); for (const n in gains) gains[n].gain.setTargetAtTime(l[n], ctx.currentTime, .22); }
    if (typing && t > lastKey) { lastKey = t + .07 + Math.random() * .16 + (Math.random() < .12 ? .5 : 0); hit('key' + Math.floor(Math.random() * 4), .16, .15); }
  }
  window.Sound = { toggle, hit, frame, levels, FX, get on() { return on; } };
})();
