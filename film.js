/*
  The film. The scroll drives one GSAP timeline, 100 units long. FilmMap turns its progress into positions
  for him, the aeroplane and the camera; this file loads the assets, lights the scene and draws it.
*/
(function () {
  'use strict';
  const M = window.FilmMap, K = window.Kit;
  const { lerp, clamp, smooth } = M, Sound = window.Sound || { hit() {}, frame() {} };   // the film also plays without its soundtrack

  /* ---------- Loading ---------- */
  const PICTURES = { srinagar: 'srinagar', srinagarSky: 'srinagar_sky', clouds: 'clouds', dubai: 'dubai', dubaiSky: 'dubai_sky', knit: 'knit', leather: 'leather', water: 'water', leaves: 'leaves', tuft: 'tuft', frond: 'frond', mist: 'mist', leaf: 'leaf', page: 'page' };
  for (const n of ['asphalt', 'paving', 'concrete', 'wood', 'stone', 'plaster', 'steel', 'rock', 'grass', 'bark']) { PICTURES[n + '_c'] = n + '_c'; PICTURES[n + '_n'] = n + '_n'; }
  const COLOUR = /(_c|leaves|leaf|page|tuft|frond)$/, STILL = /^(srinagar|clouds|dubai)/;
  async function load(onProgress) {
    const THREE = window.THREE, jobs = [], got = { tex: {} }; let done = 0;
    const step = p => { jobs.push(p.then(v => { onProgress(++done / jobs.length); return v; })); };
    const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return r; };
    step(get('assets/man.bin').then(r => r.arrayBuffer()).then(b => { got.man = window.Man.unpack(b); }));
    step(get('assets/car.bin').then(r => r.arrayBuffer()).then(b => { got.car = window.Man.unpack(b); }));
    for (const k of Object.keys(PICTURES)) step((async () => {
      const blob = await (await get('assets/' + PICTURES[k] + '.webp')).blob(), pic = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      const t = new THREE.Texture(pic); t.flipY = false; t.generateMipmaps = !STILL.test(k); t.minFilter = t.generateMipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.colorSpace = COLOUR.test(k) ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = STILL.test(k) ? THREE.RepeatWrapping : THREE.RepeatWrapping; t.wrapT = STILL.test(k) || /leaves|leaf|page|tuft|frond|mist/.test(k) ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; if (/leaves|leaf|page|tuft|frond|mist/.test(k)) t.wrapS = THREE.ClampToEdgeWrapping; t.anisotropy = STILL.test(k) ? 1 : 8; t.needsUpdate = true; got.tex[k] = t;
    })());
    await Promise.all(jobs); return got;
  }

  /* ---------- Light and air, place by place ---------- */
  const sunAt = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.cos(a) * Math.cos(e), Math.sin(e), -Math.sin(a) * Math.cos(e)]; };
  const MOODS = {
    kashmir: { sun: '#ffc78c', pow: 6.4, dir: sunAt(148, 13), env: 1.0, near: '#8ea3b2', far: '#ffd9a4', dens: .0010, low: .0062, top: 3.2, exp: 1.85, bloom: .55, warm: .35 },
    clouds: { sun: '#ffc48a', pow: 6.6, dir: sunAt(70, 12), env: 1.0, near: '#c3cbd2', far: '#ffe2bd', dens: .0004, low: 0, top: 9, exp: 1.2, bloom: .5, warm: .1 },
    dubai: { sun: '#b4c8f4', pow: 1.7, dir: sunAt(232, 42), env: 1.15, near: '#2a2f3d', far: '#7a5348', dens: .0016, low: .006, top: 5, exp: 1.25, bloom: 1.0, warm: 0 },
    night: { sun: '#b4c8f4', pow: 1.7, dir: sunAt(232, 42), env: 1.15, near: '#222838', far: '#6e4a42', dens: .0016, low: .006, top: 5, exp: 1.3, bloom: 1.05, warm: 0 }
  };

  // The far world: mountains, clouds and skyline, rendered beforehand and wrapped round the camera
  function backdrop(THREE, tex) {
    const u = { a: { value: tex.srinagar }, a2: { value: tex.srinagarSky }, b: { value: tex.clouds }, c: { value: tex.dubai }, c2: { value: tex.dubaiSky }, which: { value: 0 }, white: { value: 0 }, veil: { value: new THREE.Color('#dfe3e6') }, time: K.air.time, dim: { value: 1 } };
    const m = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u,
      vertexShader: 'varying vec3 v;void main(){v=position;vec4 e=viewMatrix*vec4(position+cameraPosition,1.);gl_Position=projectionMatrix*e;gl_Position.z=gl_Position.w*.9999;}',
      fragmentShader: `varying vec3 v;uniform sampler2D a,a2,b,c,c2;uniform float which,white,time,dim;uniform vec3 veil;
        vec3 hdr(vec3 c,float r){return pow(max(c,0.),vec3(2.2))*r;}
        vec3 sect(sampler2D s,sampler2D full,float az,float el,vec4 r,float f0,float f1,float k){ vec2 q=vec2((r.y-az)/(r.y-r.x),(el-r.z)/(r.w-r.z)); vec2 e=smoothstep(vec2(0.),vec2(.02,.10),q)*smoothstep(vec2(0.),vec2(.02,.12),1.-q); e.y=max(e.y,step(q.y,.5)); float in_=e.x*e.y; vec3 far=hdr(textureLod(full,vec2((180.-az)/360.,clamp((el-f0)/(f1-f0),.004,.996)),0.).rgb,k); return in_>0.?mix(far,hdr(textureLod(s,clamp(q,0.,1.),0.).rgb,k),in_):far; }
        void main(){ vec3 d=normalize(v); float az=degrees(atan(-d.z,d.x)), el=degrees(asin(clamp(d.y,-1.,1.))); float aw=az<-100.?az+360.:az; vec3 col;
          if(which<.5) col=sect(a,a2,aw>180.?aw-360.:aw,max(el,.12),vec4(-40.,150.,-6.,42.),-90.,90.,2.);
          else if(which<1.5) col=hdr(textureLod(b,vec2(fract((180.-az)/360.+time*.00012),clamp((el+50.)/100.,.002,.998)),0.).rgb,2.);
          else col=sect(c,c2,aw>180.?aw-360.:aw,max(el,.06),vec4(-40.,150.,-2.,31.),-5.,85.,3.)*dim;
          gl_FragColor=vec4(mix(col,veil,white),1.); }` }));
    m.frustumCulled = false; m.renderOrder = -10; return { mesh: m, u };
  }

  // Colour grade: gentle contrast, cool shadows, warm highlights, a little more colour in the middle
  function grade(THREE) {
    return new THREE.Effect('Grade', `uniform float exposure, warm, fadeIn;
      void mainImage(const in vec4 i, const in vec2 uv, out vec4 o){ vec3 c=max(i.rgb,0.)*exposure; float l=dot(c,vec3(.2126,.7152,.0722)); c*=mix(vec3(.93,.99,1.10),vec3(1.05+warm*.06,1.,.93-warm*.05),smoothstep(.02,.55,l)); c=mix(vec3(l),c,1.10); o=vec4(c*fadeIn,i.a); }`,
      { uniforms: new Map([['exposure', new THREE.Uniform(1)], ['warm', new THREE.Uniform(0)], ['fadeIn', new THREE.Uniform(1)]]) });
  }
  // After tone mapping: the curve that gives film its blacks
  function curve(THREE) { return new THREE.Effect('Curve', 'void mainImage(const in vec4 i,const in vec2 uv,out vec4 o){ vec3 c=clamp(i.rgb,0.,1.); vec3 s=c*c*(3.-2.*c); o=vec4(mix(c,s,.42),i.a); }'); }

  // onFail is called if the film has to stop later: graphics lost, or a device far too slow for it
  function init(got, onFail) {
    const gsap = window.gsap, ST = window.ScrollTrigger, THREE = window.THREE, still = !!window.__filmStill;
    if (!gsap || !ST || !THREE) return null;
    const film = document.getElementById('film'), root = document.documentElement;
    const small = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700 || (navigator.deviceMemory && navigator.deviceMemory < 4), quality = { low: small };
    let gl;
    try { gl = new THREE.WebGLRenderer({ antialias: false, stencil: false, depth: false, preserveDrawingBuffer: still, powerPreference: 'high-performance' }); } catch (e) { return null; }
    gsap.registerPlugin(ST); ST.config({ ignoreMobileResize: true });
    film.insertBefore(gl.domElement, film.firstChild);
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.NoToneMapping;
    gl.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); onFail(); });

    const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#888', .001);
    const cam = new THREE.PerspectiveCamera(40, 1, .25, 9000); cam.layers.enable(1); scene.add(cam);
    const far = backdrop(THREE, got.tex); scene.add(far.mesh);
    const world = window.World.build(scene, got.tex, quality, got.car), D = world.dubai.userData, S = world.kashmir.userData, man = window.Man.mount(THREE, scene, got.man, got.tex);

    /* Reflected light: the far world, blurred, once for each place */
    const pm = new THREE.PMREMGenerator(gl), envs = {};
    { const s = new THREE.Scene(), b = backdrop(THREE, got.tex); s.add(b.mesh); const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ fog: false })); floor.position.y = -6; s.add(floor);
      const cards = new THREE.Group(); s.add(cards); [['#ffb56b', 7, 0, 7, 9], ['#ffb56b', 7, -16, 7, 9], ['#ffb56b', 7, 14, 7, 8], ['#ff8a4a', 2.4, 6, 2.5, -9], ['#9fd6ff', 1.6, -9, 3, -9], ['#ffd9a0', 1.3, 0, 3.5, 13]].forEach(([c, k, x, y, z], i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(i < 3 ? 1.6 : 7, i < 3 ? .7 : 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide, fog: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); cards.add(m); });
      for (const [k, w, f] of [['kashmir', 0, '#3b3a2c'], ['clouds', 1, '#b9b6b2'], ['dubai', 2, '#1a1613']]) { b.u.which.value = w; floor.material.color.set(f); if (w === 0) floor.material.color.multiplyScalar(1.1); cards.visible = w === 2; if (!still || still === true) envs[k] = pm.fromScene(s, w === 2 ? .015 : .01, .1, 1000).texture; } pm.dispose(); }

    const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; const sm = small ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm); sun.shadow.bias = -.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 2.5;
    const REACH = small ? 11 : 15; Object.assign(sun.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 1, far: 90 }); scene.add(sun, sun.target);
    // Street lamps and signs: only the nearest few are switched on, fading in and out with distance
    const spots = D.lamps.map(([x, y, z]) => ({ x, y, z, c: '#ffd6ac', k: 46, d: 15 })).concat([[5.3, 2.5, .4, '#dfeef2', 8], [9.6, 2.5, .4, '#dfeef2', 8], [21.6, 3.4, -1.9, '#ffc98a', 22], [30.6, 3.6, -1.2, '#ff8a55', 20], [41.4, 3, -2, '#fff0d4', 10], [47, 3, -2, '#fff0d4', 10], [54.6, 5.6, .4, '#e8f4ff', 9], [70, -.4, 10, '#fff1d6', 60], [81.9, .6, -2.2, '#ff3a1c', 2.5], [M.BENCH_X, .25, 1.0, '#ffb060', 1.2]].map(([x, y, z, c, k]) => ({ x, y, z, c, k, d: 10 })));
    const pool = Array.from({ length: small ? 3 : 6 }, () => { const l = new THREE.PointLight('#fff', 0, 18, 2); scene.add(l); return l; });
    const show = window.Finale.drones(scene, small), hero = window.Finale.leaf(scene, got.tex), drizzle = window.Finale.rain(small); scene.add(drizzle);
    const radar = document.querySelector('.radar') ? window.Radar.mount(document.querySelector('.radar canvas'), document.querySelector('.radar p')) : null;
    const lap = new THREE.PointLight('#a9d4ff', 0, 1.6, 2); scene.add(lap);

    // Every surface goes through the same air
    scene.traverse(o => { for (const m of [].concat(o.material || [])) { if (m.userData.aired || !m.fog || m.isShaderMaterial) continue; m.userData.aired = true; const own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null, key = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : own ? String(own) : ''; m.onBeforeCompile = s => { K.withAir(s); if (own) own(s); }; m.customProgramCacheKey = () => key; } });
    const mirror = K.mirror(small ? 512 : 1024);

    /* ---------- Picture: occlusion, depth of field, bloom, film ---------- */
    const composer = new THREE.EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: small ? 2 : 4 });
    composer.addPass(new THREE.RenderPass(scene, cam));
    let ao = null, dof = null, dofPass = null;
    if (!small) {
      ao = new THREE.N8AOPostPass(scene, cam, 1, 1); Object.assign(ao.configuration, { aoRadius: 1.1, distanceFalloff: .6, intensity: 2.6, halfRes: true, depthAwareUpsampling: true, gammaCorrection: false }); ao.setQualityMode('Medium'); composer.addPass(ao);
      dof = new THREE.DepthOfFieldEffect(cam, { bokehScale: 2.2, worldFocusDistance: 6, worldFocusRange: 9, resolutionScale: .5 }); dofPass = new THREE.EffectPass(cam, dof); composer.addPass(dofPass);
    }
    const bloom = new THREE.BloomEffect({ mipmapBlur: true, luminanceThreshold: .95, luminanceSmoothing: .35, intensity: .8, radius: .72 }), G = grade(THREE), vig = new THREE.VignetteEffect({ offset: .28, darkness: .58 });
    const noise = new THREE.NoiseEffect({ blendFunction: THREE.BlendFunction.OVERLAY, premultiply: false }); noise.blendMode.opacity.value = .055;
    composer.addPass(new THREE.EffectPass(cam, bloom, G, new THREE.ToneMappingEffect({ mode: THREE.ToneMappingMode.AGX }), curve(THREE), vig, noise));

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
      .to('.leg.two', { opacity: 1, duration: .5 }, 27.6).set({}, {}, 100);
    const scrub = ST.create({ trigger: '.story', start: 'top top', end: 'bottom bottom' });

    /* ---------- Size and quality ---------- */
    let filming = false; let W = 1, H = 1, wide = true, reach = 1;
    // Each step gives something up: sharpness first, then depth of field, occlusion, reflections, shadows
    const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75), STEPS = small ? [{ r: dpr }, { r: 1 }, { r: .8 }, { r: .7, mirror: 2 }, { r: .55, mirror: 2, flat: 1 }] : [{ r: dpr }, { r: Math.min(dpr, 1.25) }, { r: 1 }, { r: 1, dof: 0 }, { r: .85, dof: 0, ao: 0 }, { r: .7, dof: 0, ao: 0, mirror: 2 }, { r: .55, dof: 0, ao: 0, mirror: 2, flat: 1 }];
    let q = 0, slow = 0, counted = 0, frame = 0;
    function size() {
      const s = STEPS[q]; W = film.clientWidth; H = film.clientHeight; const a = W / H;
      wide = a > 1; reach = a < 1.25 ? 1 + (1.25 - a) * .68 : 1;
      gl.setPixelRatio(s.r); composer.setSize(W, H, false); if (dofPass) dofPass.enabled = s.dof !== 0; if (ao) ao.enabled = s.ao !== 0; sun.castShadow = !s.flat;
      cam.aspect = a; const fx = wide ? .65 : .5, fy = wide ? .56 : .69;       // he stands clear of the captions
      cam.setViewOffset(W, H, (.5 - fx) * W, (.5 - fy) * H, W, H);
    }
    let before = 0, spent = 0;
    function watch(dt) {                               // give up one step at a time if the device can't keep up
      const gap = dt > 400 && before <= 400; before = dt;
      if (gap) return;                                 // a single pause, such as a switched tab
      counted++; spent += dt; if (dt > 26) slow++;
      if (counted < 40 && !(spent > 1800 && counted > 4)) return;
      if (slow > counted * .55) { const avg = spent / counted; if (q < STEPS.length - 1) { q = Math.min(STEPS.length - 1, q + (avg > 90 ? 3 : avg > 45 ? 2 : 1)); size(); } else if (avg > 200) return onFail(); }
      counted = slow = spent = 0;
    }

    /* ---------- Draw ---------- */
    let lastP = -1, dir = 1, amp = 0, idle = 1, ready = false;
    let play = 0, speed = 0;                            // where the film is, and how fast it is moving
    let turned = null, spin = 0, backed = 0, steps = null, stepSet = '', ground = 0, headTurn = 0; const planted = {}; let seated = false;
    const base = new THREE.Vector3(), look = new THREE.Vector3(), v = new THREE.Vector3(), f3 = new THREE.Vector3(), headAt = new THREE.Vector3(), c1_ = new THREE.Color(), mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) window.addEventListener('pointermove', e => { mouse.tx = e.clientX / window.innerWidth - .5; mouse.ty = e.clientY / window.innerHeight - .5; }, { passive: true });
    const bump = (p, at, w) => smooth(1 - Math.abs(p - at) / w);
    const IN = .2525, OUT = .2865;                      // into the clouds, and out of them above Dubai

    function light(p, place, dt) {
      const inside = place === 'clouds', a = inside ? MOODS.clouds : place === 'kashmir' ? MOODS.kashmir : MOODS.dubai, b = place === 'dubai' ? MOODS.night : a, t = place === 'dubai' ? smooth((p - .8) / .1) : 0, n = k => lerp(a[k], b[k], t), mix = (o, k) => o.set(a[k]).lerp(c1_.set(b[k]), t);
      const white = Math.max(bump(p, IN, .010), bump(p, OUT, .011)); far.u.which.value = inside ? 1 : place === 'kashmir' ? 0 : 2; far.u.white.value = Math.pow(white, .7) * .94; far.u.dim.value = 1; far.u.veil.value.set(p < .27 ? '#cfd3d6' : '#6d6a78');
      scene.environment = envs[place]; scene.environmentIntensity = n('env');
      mix(sun.color, 'sun'); sun.intensity = n('pow') * (1 - white * .7);
      const A = K.air; mix(A.airNear.value, 'near'); mix(A.airSun.value, 'far'); A.airDir.value.set(...(place === 'dubai' ? sunAt(20, 2) : place === 'kashmir' ? sunAt(148, 6) : a.dir)); A.airDens.value = scene.fog.density = n('dens') + white * .10; A.airLow.value = n('low'); A.airTop.value = n('top'); if (white > .01) { A.airNear.value.lerp(far.u.veil.value, white); A.airSun.value.lerp(far.u.veil.value, white); }
      G.uniforms.get('exposure').value = n('exp'); G.uniforms.get('warm').value = n('warm'); bloom.intensity = n('bloom');
      // The shadow map moves in whole texels, or shadow edges would crawl as he walks
      const g = 2 * REACH / sun.shadow.mapSize.x * 8; f3.set(Math.round(base.x / g) * g, Math.round(base.y / g) * g, Math.round(base.z / g) * g); sun.target.position.copy(f3); sun.position.set(f3.x + a.dir[0] * 42, f3.y + a.dir[1] * 42, f3.z + a.dir[2] * 42);
      if (place === 'dubai') {
        const near = spots.map(s => [Math.hypot(s.x - base.x - 1, (s.z - base.z) * .6), s]).sort((x, y) => x[0] - y[0]);
        pool.forEach((l, i) => { const [d, s] = near[i], edge = near[pool.length][0]; l.position.set(s.x, s.y, s.z); l.color.set(s.c); l.distance = s.d + 4; l.intensity = s.k * smooth((edge - d) / 3.5) * smooth((26 - d) / 6); });
      } else pool.forEach(l => { l.intensity = 0; });
    }

    function pose(p, time, dt) {
      const s = M.stateAt(p, dir), P = M.planeAt(p), inDubai = p >= M.SWAP, place = p < IN ? 'kashmir' : p < OUT ? 'clouds' : 'dubai';
      world.kashmir.visible = place === 'kashmir'; world.dubai.visible = place === 'dubai';
      // Aeroplane
      const pl = world.plane, bob = P.air * Math.sin(time * 1.1) * .22;
      pl.g.visible = p > .02 && p < .6; pl.g.position.set(P.x, P.y + bob, M.PLANE_Z); pl.g.rotation.set(P.air * Math.sin(time * .7) * .03, 0, P.pitch * Math.PI / 180);
      pl.props.forEach((k, i) => { k.p.rotation.x += Math.min(dt, 60) * .035 * P.power * (i ? 1 : -1); k.disc.material.opacity = P.power * .8; k.blades.visible = P.power < .8; });
      pl.open.visible = P.air < .02 && Math.abs(p - .27) > .035; pl.gear.visible = P.y < 9;

      // Him
      const sit = s.pose === 'sit' ? smooth((p - M.SIT - .008) / .016) : 0, hidden = s.pose === 'fly', secs = Math.max(dt, 1) / 1000; man.root.visible = !hidden;
      // He turns round smoothly, stepping on the spot, instead of flipping
      const wish = s.heading + (s.facing < 0 ? 180 : 0); if (turned === null || hidden || stepSet !== s.set) turned = wish;
      let off = (wish - turned) % 360; if (off > 180) off -= 360; if (off < -180) off += 360;
      const was = turned; turned += off * (1 - Math.exp(-secs / .16)); spin += (Math.abs(turned - was) / secs / 260 - spin) * (1 - Math.exp(-secs / .1));
      // Steps come from the distance walked, so a planted foot never slides. Very fast scrolling caps how quickly his legs go.
      const gait = M.gaitAt(s.walked, s.set === 'dubai' ? 'dubai' : 'kashmir'); if (steps === null || hidden || stepSet !== s.set) { steps = gait.phase; ground = gait.phase; stepSet = s.set; }
      let more = Math.abs(gait.phase - ground); ground = gait.phase; more = Math.min(more, secs * 2.6); const shuffle = Math.min(1, spin) * (1 - amp); steps += more + shuffle * secs * 1.2;
      if (!hidden && (!still || filming)) for (const k of ['L', 'R']) { const n = Math.floor(steps - man.legs[k].from); if (planted[k] !== undefined && n > planted[k] && !sit) { const on = s.z < -1.6 ? 'metal' + n % 3 : (s.set === 'dubai' ? 'wet' : 'gravel') + (n * 2 + (k === 'L' ? 1 : 0)) % 4; Sound.hit(on, .5 * Math.max(amp, shuffle * .6), k === 'L' ? -.12 : .12); } planted[k] = n; }
      const door = s.set === 'dubai' ? 0 : M.DOOR_X, cs = Math.cos(turned * Math.PI / 180), sn = Math.sin(turned * Math.PI / 180), onSteps = s.z < -.6 && !hidden;
      const typing = sit === 1 && p < .905 && Math.sin(time * .6) > -.45 ? 1 : 0, glance = sit === 1 ? Math.sin(time * .21) * .16 : amp < .5 ? Math.sin(time * .43) * .32 * (1 - amp * 2) : Math.sin(time * .31) * .06 + M.gazeAt(p) * .62 * (1 - smooth((Math.abs(turned) - 20) / 30)); headTurn += (glance - headTurn) * (1 - Math.exp(-secs / .35));
      if (!hidden) { man.pose({ phase: steps, amp: amp * (1 - sit), stride: gait.stride, sit, time, look: headTurn, nod: sit * -.30 * smooth((p - .905) / .03), typing, shuffle: sit ? 0 : shuffle, high: onSteps ? d => M.groundAt(s.x + cs * d, s.z - sn * d, door) - s.y : undefined }); man.place(s.x, s.y, s.z + (sit ? .30 * sit : 0), turned); }
      lap.intensity = 0; if (man.lap.visible) { man.lap.getWorldPosition(v); lap.position.set(v.x - Math.sin(turned / 57.3) * 0 + .0, v.y + .16, v.z + .02); lap.intensity = .22 * sit; }

      // Things that answer him
      if (inDubai) D.answers.forEach(a => { const to = p >= M.LAND && s.x >= a.x ? 1 : 0; if (to && !a.was && ready && a.sound) Sound.hit(a.sound, a.gain, clamp((a.x - s.x) * .2, -.7, .7)); a.was = to; if (a.k !== to || !ready) { a.k += clamp(to - a.k, -dt / 1000 * a.speed, dt / 1000 * a.speed); if (Math.abs(a.k - to) < .002) a.k = to; a.run(smooth(a.k)); } });
      D.strata.visible = p > .7 && p < .862; D.strata.position.x = clamp(s.x + (wide ? .9 : 0), D.P0 + 2.5, D.P1 - 2.5);

      hero.frame(p, s, time); show.frame(p, dt, wide, H, still && !filming); drizzle.visible = place === 'dubai'; drizzle.material.uniforms.amount.value = 1 - .85 * smooth((p - .87) / .03);
      if (sit > .9 && !seated && ready) Sound.hit('bench', .55, 0); seated = sit > .9;
      if (radar) radar.draw(p, s, P, turned, time);
      Sound.frame(p, P.power, typing, time);

      // Camera
      const shot = M.shotAt(p), f = shot.follow; base.set(lerp(s.x, P.x, f) - (wide ? 0 : 2.5 * smooth((p - .925) / .025)), lerp(0, P.y, f), lerp(0, -5.2, f));
      look.fromArray(shot.look); v.fromArray(shot.pos).sub(look).multiplyScalar(lerp(reach, 1 + (reach - 1) * .35, Math.max(smooth((p - .9) / .04), 1 - smooth((p - .01) / .03)))).add(look);
      // Almost still: text is read from this camera, so it only drifts
      const w = (1 - f) * (1 - sit * .6); v.x += Math.sin(time * .31) * .014 * w; v.y += Math.sin(time * .43 + 1) * .010 * w;
      if (p > .97) v.x += Math.sin(time * .12) * .35 * smooth((p - .97) / .03);
      mouse.x += (mouse.tx - mouse.x) * .05; mouse.y += (mouse.ty - mouse.y) * .05;
      cam.position.copy(base).add(v); cam.position.x += mouse.x * .9; cam.position.y -= mouse.y * .5; if (cam.position.y < .4 && (p < .77 || p > .86)) cam.position.y = .4;
      cam.fov = shot.fov + (wide ? 0 : 6); look.add(base); cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      if (dof) { headAt.set(lerp(s.x, P.x, f), lerp(s.y + 1.2, P.y + 3, f), lerp(s.z, -6.5, f)); const d = cam.position.distanceTo(headAt); dof.cocMaterial.worldFocusDistance = p > .77 && p < .855 ? 13 : d; dof.cocMaterial.worldFocusRange = d * lerp(3.2, 6, f) + 40 * smooth((p - .9) / .06); dof.bokehScale = lerp(1.15, .5, smooth((p - .9) / .06)); }

      light(p, place, dt); K.air.time.value = time; if (place === 'kashmir') S.move(time); else if (place === 'dubai') D.move(time);
      root.classList.toggle('dusk', p > .29); root.classList.toggle('ending', p > .93);
      return { s, place, hidden, sit };
    }

    function shoot(place, p) {
      const set = place === 'dubai' ? D : place === 'kashmir' ? S : null, every = STEPS[q].mirror || 1; K.air.mirrorOn.value = set ? 1 : 0;
      if (set && (still || frame++ % every === 0)) { mirror.render(gl, scene, cam, set.level, set.hide); gl.shadowMap.autoUpdate = false; }
      composer.render(); gl.shadowMap.autoUpdate = true;
    }
    // His outline on screen, for tests
    function report(o, p) {
      const { s, sit } = o; let l = 9e9, t = 9e9, r = -9e9, b = -9e9;
      for (let i = 0; i < 8; i++) { v.set(s.x + (i & 1 ? .36 : -.36), s.y + (i & 2 ? 1.88 - sit * .46 : 0), s.z + (i & 4 ? .28 : -.28)).project(cam); const X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H; l = Math.min(l, X); r = Math.max(r, X); t = Math.min(t, Y); b = Math.max(b, Y); }
      Object.assign(film.dataset, { p: p.toFixed(4), pose: s.pose, set: p >= M.SWAP ? 'dubai' : 'kashmir', place: o.place, man: o.hidden ? '' : [l, t, r, b].map(Math.round).join() });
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
      if (moved) idle = 0; else idle += dt;
      // A small nudge backwards doesn't turn him round; a real rewind does
      if (lastP >= 0) backed = step < 0 ? backed - step : step > 0 ? Math.max(0, backed - step * 3) : backed;
      if (backed > .0035) { dir = -1; backed = Math.min(backed, .005); } else if (backed < .001) dir = 1;
      if (idle > 900) { dir = 1; backed = 0; }          // he turns back to the road when you stop
      const pace = Math.abs(speed) * 154, target = clamp((pace - .06) / .5, 0, 1);       // metres a second, near enough
      amp += (target - amp) * (1 - Math.exp(-dt / (target > amp ? 130 : 230))); if (Math.abs(target - amp) < .003) amp = target;
      lastP = p; const o = pose(p, time, Math.min(dt, 100));
      if (still) report(o, p); else shoot(o.place, p);
      if (!ready) { ready = true; film.classList.add('ready'); } else if (!still) watch(dt);
    };
    size(); window.addEventListener('resize', size);
    if (document.fonts) Promise.all(["600 40px 'Barlow Condensed'"].map(f => document.fonts.load(f))).then(() => { world.redraw(); man.redraw(); show.relay(); }, () => {});

    // Hand every shape, picture and shader to the graphics card now, so nothing stutters when it first comes into view
    if (!still) for (const p of [.31, .27, .9, .75, .1, 0]) { ready = false; pose(p, 0, 16); shoot(p < IN ? 'kashmir' : p < OUT ? 'clouds' : 'dubai', p); } ready = false; turned = steps = null; counted = 0;
    gsap.ticker.add(tick);
    function stop() {
      gsap.ticker.remove(tick); scrub.kill(); tl.kill(); window.removeEventListener('resize', size);
      gsap.set('.scene,.leg', { clearProps: 'all' });
      gl.domElement.remove(); gl.dispose();
    }
    const api = { chapters, stop };
    // For still pictures while working on the film: draws one frame at p, walking or standing
    if (still) api.still = (p, a, time, view) => { gsap.ticker.remove(tick); amp = a === undefined ? 1 : a; tl.progress(p); turned = steps = null; ready = false; const o = pose(p, time || 3, 16); D.answers.forEach(x => { x.k = o.place === 'dubai' && o.s.x >= x.x ? 1 : 0; x.run(x.k); }); film.classList.add('ready'); if (view) { cam.clearViewOffset(); cam.position.set(...view[0]); cam.fov = view[2] || 40; cam.lookAt(...view[1]); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (dof) dof.cocMaterial.worldFocusDistance = Math.hypot(view[0][0] - view[1][0], view[0][1] - view[1][1], view[0][2] - view[1][2]); } shoot(o.place, p); report(o, p); };
    if (still) api.frame = (p, a, time, dt) => { filming = true; gsap.ticker.remove(tick); amp = a; tl.progress(p); const o = pose(p, time, dt); ready = true; film.classList.add('ready'); shoot(o.place, p); };
    if (still) Object.assign(api, { scene, cam, gl, world, man, light: sun, composer });
    return api;
  }

  window.Film = { load, init };
})();
