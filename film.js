/*
  The film. The scroll drives one GSAP timeline, 100 units long. FilmMap turns its progress into positions
  for him, the aeroplane and the camera; this file lights the scene and draws it.
*/
(function () {
  'use strict';
  const M = window.FilmMap;
  const lerp = M.lerp, clamp = M.clamp, smooth = M.smooth;

  // Light and air through the story. Colours between two rows are blended.
  const MOODS = [
    { p: 0, top: '#83bfd0', mid: '#d3e2d2', low: '#f7d3a6', fog: '#eed9b8', near: 70, far: 430, sky: '#dcecf2', earth: '#a8a06a', amb: 1.5, sun: '#ffdfae', pow: 2.9, dir: [-14, 13, 12], disc: [-230, 95, -560], dusk: 0 },
    { p: .21, top: '#74b6cd', mid: '#cfe3d8', low: '#f3dcb4', fog: '#e4e0c8', near: 80, far: 450, sky: '#e2f0f5', earth: '#a8a06a', amb: 1.55, sun: '#ffe7c0', pow: 2.9, dir: [-10, 16, 12], disc: [-150, 170, -600], dusk: 0 },
    { p: .25, top: '#4fa3c6', mid: '#a9d6e2', low: '#e6f0ea', fog: '#d3e8ea', near: 60, far: 300, sky: '#e6f5fb', earth: '#c9dfe2', amb: 1.7, sun: '#fff2d6', pow: 2.8, dir: [-6, 18, 12], disc: [60, 260, -600], dusk: 0 },
    { p: .262, top: '#4fa3c6', mid: '#b5dce5', low: '#e6f0ea', fog: '#dcebeb', near: 26, far: 110, sky: '#e6f5fb', earth: '#c9dfe2', amb: 1.7, sun: '#fff2d6', pow: 2.8, dir: [-6, 18, 12], disc: [90, 260, -600], dusk: 0 },
    { p: .272, top: '#4fa3c6', mid: '#b5dce5', low: '#e6f0ea', fog: '#dcebeb', near: 26, far: 110, sky: '#e6f5fb', earth: '#c9dfe2', amb: 1.7, sun: '#fff2d6', pow: 2.8, dir: [-6, 18, 12], disc: [120, 260, -600], dusk: 0 },
    { p: .285, top: '#4fa3c6', mid: '#a9d6e2', low: '#e6f0ea', fog: '#d3e8ea', near: 60, far: 300, sky: '#e6f5fb', earth: '#c9dfe2', amb: 1.7, sun: '#fff2d6', pow: 2.8, dir: [-6, 18, 12], disc: [150, 250, -600], dusk: 0 },
    { p: .312, top: '#62b4cc', mid: '#bfe3de', low: '#f8e6c0', fog: '#efe3c6', near: 90, far: 520, sky: '#e8f4f6', earth: '#d9bd8f', amb: 1.5, sun: '#fff0d0', pow: 3, dir: [-8, 17, 12], disc: [230, 230, -600], dusk: 0 },
    { p: .74, top: '#5cb0c9', mid: '#c5e2d8', low: '#fbe0b0', fog: '#f2dfbb', near: 90, far: 520, sky: '#e8f2f2', earth: '#d9bd8f', amb: 1.45, sun: '#ffe9bf', pow: 3, dir: [10, 14, 12], disc: [260, 150, -600], dusk: 0 },
    { p: .845, top: '#5a9fbc', mid: '#e0cfb4', low: '#ffc27e', fog: '#f2c999', near: 90, far: 520, sky: '#efe3d2', earth: '#cfa67c', amb: 1.3, sun: '#ffc987', pow: 2.8, dir: [16, 9, 6], disc: [210, 62, -600], dusk: .15 },
    { p: .9, top: '#1c3b5c', mid: '#5d6c86', low: '#ee9560', fog: '#a06f62', near: 100, far: 640, sky: '#7f97b4', earth: '#57494a', amb: 1.0, sun: '#ff9d63', pow: .95, dir: [18, 6, -6], disc: [200, 2, -600], dusk: .85 },
    { p: 1, top: '#0e2440', mid: '#33496a', low: '#d9835c', fog: '#5b5563', near: 110, far: 700, sky: '#6f8cb0', earth: '#40404e', amb: .95, sun: '#ff9d63', pow: .5, dir: [18, 6, -6], disc: [195, -50, -600], dusk: 1 }
  ];

  // onFail is called if the film has to stop later: graphics lost, or a device far too slow for it
  function init(onFail) {
    const gsap = window.gsap, ST = window.ScrollTrigger, THREE = window.THREE;
    if (!gsap || !ST || !THREE) return null;
    const film = document.getElementById('film'), root = document.documentElement;
    let gl;
    try { gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !!window.__filmStill, powerPreference: 'high-performance' }); } catch (e) { return null; }
    gsap.registerPlugin(ST); ST.config({ ignoreMobileResize: true });
    film.insertBefore(gl.domElement, film.firstChild);
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
    gl.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); onFail(); });

    const scene = new THREE.Scene(), fogColor = new THREE.Color();
    scene.fog = new THREE.Fog('#ffffff', 80, 400); scene.fog.color = fogColor;
    const fog = { color: { value: fogColor }, near: { value: 80 }, far: { value: 400 } };
    const world = window.Scenes.build(scene, fog), D = world.dubai.userData, K = world.kashmir.userData;
    const man = window.Character.mount(scene);
    const hemi = new THREE.HemisphereLight('#fff', '#888', 1.5), sun = new THREE.DirectionalLight('#fff', 3), lamp = new THREE.PointLight('#ffc877', 0, 14, 1.6), lap = new THREE.PointLight('#cfeaf6', 0, 2.2, 1.8);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 70 });
    scene.add(hemi, sun, sun.target, lamp, lap); lamp.position.copy(D.lampAt);
    const cam = new THREE.PerspectiveCamera(40, 1, .2, 1000);

    const rows = MOODS.map(m => Object.assign({}, m, { c: ['top', 'mid', 'low', 'fog', 'sky', 'earth', 'sun'].reduce((o, k) => { o[k] = new THREE.Color(m[k]); return o; }, {}) }));

    /* ---------- Captions on the timeline ---------- */
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
    const chapters = [];
    let start = 0;
    document.querySelectorAll('.scene').forEach((el, i, all) => {
      const len = +el.dataset.len, last = i === all.length - 1;
      chapters.push({ el, title: el.dataset.title, start: start / 100, end: (start + len) / 100 });
      if (i === 0) tl.set(el, { autoAlpha: 1 }, 0); else tl.to(el, { autoAlpha: 1, duration: .5 }, start + .35);
      if (!last) tl.to(el, { autoAlpha: 0, duration: .5 }, start + len - .5);
      start += len;
    });
    tl.to('.leg.one', { opacity: 1, duration: .5 }, 22.6).to('.leg.one', { autoAlpha: 0, duration: .5 }, 26)
      .to('.leg.two', { opacity: 1, duration: .5 }, 27).set({}, {}, 100);
    const scrub = ST.create({ trigger: '.story', start: 'top top', end: 'bottom bottom' });

    /* ---------- Size and quality ---------- */
    let W = 1, H = 1, wide = true, reach = 1;
    const ratios = [Math.min(window.devicePixelRatio || 1, 2), 1.4, 1, .75].filter((r, i, a) => i === 0 || r < a[0]);
    let q = 0, slow = 0, counted = 0;
    function size() {
      W = film.clientWidth; H = film.clientHeight; const a = W / H;
      wide = a > 1; reach = a < 1.25 ? 1 + (1.25 - a) * .68 : 1;
      gl.setPixelRatio(ratios[q]); gl.setSize(W, H, false);
      cam.aspect = a; const fx = wide ? .65 : .5, fy = wide ? .56 : .69;       // he stands clear of the captions
      cam.setViewOffset(W, H, (.5 - fx) * W, (.5 - fy) * H, W, H);
    }
    let before = 0, spent = 0;
    function watch(dt) {                               // drop resolution, then shadows, if the device can't keep up
      const gap = dt > 200 && before <= 200; before = dt;
      if (gap) return;                                 // a single pause, such as a switched tab
      counted++; spent += dt; if (dt > 27) slow++;
      if (counted < 50 && !(spent > 2000 && counted > 5)) return;
      if (slow > counted * .6) {
        if (q < ratios.length - 1) { q = spent / counted > 90 ? ratios.length - 1 : q + 1; size(); }
        else if (sun.castShadow) sun.castShadow = false;
        else if (spent / counted > 180) return onFail();
      }
      counted = slow = spent = 0;
    }

    /* ---------- Draw ---------- */
    let lastP = -1, dir = 1, amp = 0, still = 1, ready = false;
    let play = 0, speed = 0;                            // where the film is, and how fast it is moving
    let turned = null, spin = 0, backed = 0, steps = null, stepSet = '', ground = 0;
    const base = new THREE.Vector3(), look = new THREE.Vector3(), v = new THREE.Vector3(), tmp = new THREE.Color(), tmpF = new THREE.Vector3();
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) window.addEventListener('pointermove', e => { mouse.tx = e.clientX / window.innerWidth - .5; mouse.ty = e.clientY / window.innerHeight - .5; }, { passive: true });

    function light(p, focus) {
      let i = 0; while (i < rows.length - 2 && p > rows[i + 1].p) i++;
      const a = rows[i], b = rows[i + 1], t = smooth((p - a.p) / (b.p - a.p)), mix = (c, k) => c.lerpColors(a.c[k], b.c[k], t), n = k => lerp(a[k], b[k], t);
      const s = world.sky; mix(s.u.top.value, 'top'); mix(s.u.mid.value, 'mid'); mix(s.u.low.value, 'low'); mix(fogColor, 'fog');
      scene.fog.near = fog.near.value = n('near'); scene.fog.far = fog.far.value = n('far');
      mix(hemi.color, 'sky'); mix(hemi.groundColor, 'earth'); hemi.intensity = n('amb'); mix(sun.color, 'sun'); sun.intensity = n('pow');
      // The shadow map moves in whole texels, or shadow edges would crawl as he walks
      const grain = 34 / sun.shadow.mapSize.x * 8; focus = tmpF.set(Math.round(focus.x / grain) * grain, Math.round(focus.y / grain) * grain, Math.round(focus.z / grain) * grain);
      sun.target.position.copy(focus); sun.position.set(focus.x + lerp(a.dir[0], b.dir[0], t) * 1.6, focus.y + lerp(a.dir[1], b.dir[1], t) * 1.6, focus.z + lerp(a.dir[2], b.dir[2], t) * 1.6);
      const dusk = n('dusk');
      s.dome.position.copy(cam.position); s.stars.position.copy(cam.position); s.stars.material.opacity = Math.max(0, dusk - .5) * 1.5;
      s.sun.position.set(cam.position.x + lerp(a.disc[0], b.disc[0], t), cam.position.y + lerp(a.disc[1], b.disc[1], t), cam.position.z + lerp(a.disc[2], b.disc[2], t)); s.sun.lookAt(cam.position);
      s.sun.material.color.set('#fff6dd').lerp(tmp.set('#ffb070'), dusk); s.sun.material.opacity = 1 - smooth((dusk - .6) / .3);
      D.glow.opacity = smooth((dusk - .1) / .6); lamp.intensity = dusk * 26; lap.intensity = p > .885 ? dusk * 1.1 : 0;
      for (const w of [K.lake, D.creek]) { w.uniforms.light.value.copy(s.u.low.value).lerp(s.u.mid.value, .45); }
      K.lake.uniforms.deep.value.set('#2f858d'); D.creek.uniforms.deep.value.set('#1f8791').lerp(tmp.set('#123752'), dusk);
      world.clouds.mat.emissiveIntensity = .35 * (1 - dusk);
      root.classList.toggle('dusk', p > .874);
    }

    function draw(p, time, dt) {
      const s = M.stateAt(p, dir), P = M.planeAt(p), shot = M.shotAt(p);
      const inDubai = p >= M.SWAP;
      world.kashmir.visible = !inDubai; world.dubai.visible = inDubai;

      // Aeroplane
      const pl = world.plane, bob = P.air * Math.sin(time * 1.1) * .22;
      pl.g.visible = p > .02 && p < .6; pl.g.position.set(P.x, P.y + bob, M.PLANE_Z); pl.g.rotation.set(P.air * Math.sin(time * .7) * .03, 0, P.pitch * Math.PI / 180);
      pl.props.forEach((k, i) => { k.p.rotation.x += Math.min(dt, 60) * .035 * P.power * (i ? 1 : -1); k.disc.material.opacity = P.power * .32; k.blades.visible = P.power < .99 || Math.floor(time * 30) % 2 === 0; });
      pl.open.visible = P.air < .02 && Math.abs(p - .27) > .035; pl.gear.visible = P.y < 9;

      // Clouds: a layer the aeroplane climbs through, moving with it so the change of country is hidden
      const c = world.clouds; c.sea.visible = p > .23 && p < .306; c.sea.position.set(P.x - (p - .26) * 1500, 43, -20); c.high.position.x = (inDubai ? 60 : 0) + time * .25;

      // Him
      const sit = s.pose === 'sit' ? smooth((p - M.SIT - .008) / .014) : 0, hidden = s.pose === 'fly';
      man.root.visible = !hidden; man.dress(p < .27 ? 'kashmir' : 'dubai');
      const secs = Math.max(dt, 1) / 1000;
      const typing = sit === 1 && Math.sin(time * .6) > -.35 ? Math.sin(time * 11) * 1.3 : 0;
      // He turns round smoothly, stepping on the spot, instead of flipping
      const wish = s.heading + (s.facing < 0 ? 180 : 0);
      if (turned === null || hidden || stepSet !== s.set) turned = wish;
      let off = (wish - turned) % 360; if (off > 180) off -= 360; if (off < -180) off += 360;
      const was = turned; turned += off * (1 - Math.exp(-secs / .14)); spin += (Math.abs(turned - was) / secs / 260 - spin) * (1 - Math.exp(-secs / .1));
      // Steps come from the distance walked, so a planted foot never slides. Very fast scrolling caps how quickly his legs go.
      const gait = M.gaitAt(s.walked, s.set === 'dubai' ? 'dubai' : 'kashmir');
      if (steps === null || hidden || stepSet !== s.set) { steps = gait.phase; ground = gait.phase; stepSet = s.set; }
      let more = Math.abs(gait.phase - ground); ground = gait.phase; more = Math.min(more, secs * 2.9);
      const shuffle = Math.min(1, spin) * (1 - amp); steps += more + shuffle * secs * 1.5;
      const door = s.set === 'dubai' ? 0 : M.DOOR_X, c1 = Math.cos(turned * Math.PI / 180), s1 = Math.sin(turned * Math.PI / 180);
      const onSteps = s.z < -.6 && !hidden;
      man.pose(sit ? 'sit' : 'walk', steps, amp * (1 - sit), sit, typing, Math.sin(time * 1.6), { stride: gait.stride, shuffle: sit ? 0 : shuffle, high: onSteps ? d => M.groundAt(s.x + c1 * d, s.z - s1 * d, door) - s.y : undefined });
      man.place(s.x, s.y, s.z, turned);
      const head = man.joints.head; head.rotation.y = lerp(0, sit === 1 ? Math.sin(time * .23) * .12 : 0, sit);
      if (!sit && amp < .5) head.rotation.y = Math.sin(time * .5) * .22 * (1 - amp * 2);

      // Things that answer him
      if (inDubai) D.answers.forEach(a => { const to = p >= M.LAND && s.x >= a.x ? 1 : 0; if (a.k !== to || !ready) { a.k += clamp(to - a.k, -dt / 1000 * a.speed, dt / 1000 * a.speed); if (Math.abs(a.k - to) < .002) a.k = to; a.run(smooth(a.k)); } });
      D.strata.visible = p > .7 && p < .862;
      D.strata.position.x = clamp(s.x + (wide ? .9 : 0), D.P0 + 2.5, D.P1 - 2.5);

      // Camera
      const f = shot.follow;
      base.set(lerp(s.x, P.x, f), lerp(0, P.y, f), lerp(0, -5.2, f));
      look.fromArray(shot.look); v.fromArray(shot.pos).sub(look).multiplyScalar(lerp(reach, 1 + (reach - 1) * .35, smooth((p - .9) / .04))).add(look);
      if (p > .97) { v.x += Math.sin(time * .12) * .9 * smooth((p - .97) / .03); v.y += Math.sin(time * .17) * .15; }
      mouse.x += (mouse.tx - mouse.x) * .05; mouse.y += (mouse.ty - mouse.y) * .05;
      cam.position.copy(base).add(v); cam.position.x += mouse.x * .9; cam.position.y -= mouse.y * .5;
      if (cam.position.y < .4 && (p < .77 || p > .86)) cam.position.y = .4;
      cam.fov = shot.fov + (wide ? 0 : 6); look.add(base); cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();

      light(p, base);
      const w = inDubai ? D : K; w.move(time); (inDubai ? D.creek : K.lake).uniforms.time.value = time;

      // His outline on screen, for tests
      if (!window.__filmStill) { gl.render(scene, cam); return; }
      let l = 9e9, t = 9e9, r = -9e9, b = -9e9;
      for (let i = 0; i < 8; i++) { v.set(s.x + (i & 1 ? .32 : -.32), s.y + (i & 2 ? 1.78 - sit * .42 : 0), s.z + (i & 4 ? .25 : -.25)).project(cam); const X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H; l = Math.min(l, X); r = Math.max(r, X); t = Math.min(t, Y); b = Math.max(b, Y); }
      Object.assign(film.dataset, { p: p.toFixed(4), pose: s.pose, set: inDubai ? 'dubai' : 'kashmir', dress: man.root.userData.dress, man: hidden ? '' : [l, t, r, b].map(Math.round).join() });

    }

    gsap.ticker.lagSmoothing(0);
    const tick = (time, dt) => {
      if (!root.classList.contains('js') || document.querySelector('dialog[open]')) return;
      // The film follows the scroll like a weight on a spring that never overshoots: no jolt from a mouse wheel's notches
      const goal = scrub.progress, h = Math.min(dt, 100) / 1000, k = 5.6;
      if (ready) {
        const gap = play - goal, e = Math.exp(-k * h), c = speed + k * gap;
        play = goal + (gap + c * h) * e; speed = (speed - k * c * h) * e;
        if (Math.abs(play - goal) < 4e-6 && Math.abs(speed) < 1e-5) { play = goal; speed = 0; }
      } else play = goal;
      play = clamp(play, 0, 1);
      if (tl.progress() !== play) tl.progress(play);
      const p = play, step = p - lastP, moved = Math.abs(step) > 1.5e-5;
      if (moved) still = 0; else still += dt;
      // A small nudge backwards doesn't turn him round; a real rewind does
      if (lastP >= 0) backed = step < 0 ? backed - step : step > 0 ? Math.max(0, backed - step * 3) : backed;
      if (backed > .0035) { dir = -1; backed = Math.min(backed, .005); } else if (backed < .001) dir = 1;
      if (still > 900) { dir = 1; backed = 0; }        // he turns back to the road when you stop
      const pace = Math.abs(speed) * 154, target = clamp((pace - .06) / .5, 0, 1);       // metres a second, near enough
      amp += (target - amp) * (1 - Math.exp(-dt / (target > amp ? 130 : 210))); if (Math.abs(target - amp) < .003) amp = target;
      lastP = p; draw(p, time, Math.min(dt, 100));
      if (!ready) { ready = true; film.classList.add('ready'); } else if (!window.__filmStill) watch(dt);
    };
    gsap.ticker.add(tick);

    // Hand every shape, picture and shader to the graphics card now, so nothing stutters when it first comes into view
    const warm = [];
    scene.traverse(o => { warm.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    if (!window.__filmStill) { gl.setSize(64, 64, false); gl.render(scene, cam); }
    warm.forEach(([o, vis, cull]) => { o.visible = vis; o.frustumCulled = cull; });
    size(); window.addEventListener('resize', size);
    if (document.fonts) Promise.all(["600 40px 'Barlow Condensed'", '400 40px Rakkas'].map(f => document.fonts.load(f))).then(world.redraw, () => {});
    function stop() {
      gsap.ticker.remove(tick); scrub.kill(); tl.kill(); window.removeEventListener('resize', size);
      gsap.set('.scene,.leg', { clearProps: 'all' });
      gl.domElement.remove(); gl.dispose();
    }
    return { chapters, stop };
  }

  window.Film = { init };
})();
