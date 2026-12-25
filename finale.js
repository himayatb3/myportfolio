/*
  One leaf. It falls beside him in Srinagar, tumbles along with him, lands on the bench in Dubai,
  and at the end a fleet of drones draws it over the creek, then the aircraft, the number and his name.
*/
(function () {
  'use strict';
  const T3 = window.THREE, K = window.Kit, M = window.FilmMap, { lerp, clamp, smooth } = M, TAU = Math.PI * 2;
  const EDGE = [[-.03, -.02], [-.094, -.177], [-.195, -.241], [-.201, -.287], [-.278, -.288], [-.394, -.308], [-.346, -.2], [-.327, -.125], [-.281, -.131], [-.292, -.067], [-.496, -.009], [-.558, -.049], [-.638, .045], [-.783, .166], [-.601, .219], [-.49, .271], [-.45, .21], [-.339, .212], [-.448, .363], [-.533, .373], [-.535, .517], [-.573, .733], [-.372, .644], [-.233, .608], [-.244, .523], [-.13, .378], [-.146, .634], [-.215, .703], [-.117, .832], [0, 1.05]];
  const VEINS = [[-.355, -.277], [-.704, .15], [-.515, .66], [0, .945], [.515, .66], [.704, .15], [.355, -.277], [.09, -.44]];

  // Draws a shape on a small canvas and returns n points spread evenly over it, centred, one unit high
  function sample(n, w, h, draw, r) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = g.lineCap = 'round'; draw(g, w, h);
    const d = g.getImageData(0, 0, w, h).data, on = (x, y) => d[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] > 120; let step = 14, pts = [];
    for (; step > 2; step *= .96) { pts = []; for (let y = step / 2, j = 0; y < h; y += step, j++) for (let x = step / 2 + (j % 2) * step / 2; x < w; x += step) if (on(x, y)) pts.push([(x - w / 2) / h, (h / 2 - y) / h]); if (pts.length >= n) break; }
    while (pts.length > n) pts.splice(Math.floor(r() * pts.length), 1); for (let i = 0; pts.length < n; i++) pts.push(pts[i % Math.max(1, pts.length)] || [0, 0]);
    return pts.sort((a, b) => a[0] - b[0] + (a[1] - b[1]) * .15);
  }

  function drones(scene, low) {
    const N = low ? 620 : 1250, r = K.rng(91), g = new T3.Group(); scene.add(g); const SH = "600 {}px 'Barlow Condensed','Arial Narrow',Arial,sans-serif";
    const data = new Float32Array(N * 5 * 4), tex = new T3.DataTexture(data, N, 5, T3.RGBAFormat, 1015); tex.minFilter = tex.magFilter = 1003;
    const text = (s, wide) => (c, w, h) => { c.font = SH.replace('{}', h * 1.08); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const m = c.measureText(s).width; c.translate(w / 2, h * .89); c.scale(Math.min(1.25, w * .97 / m), 1); c.fillText(s, 0, 0); };
    const leaf = (c, w, h) => { const q = p => [w / 2 + p[0] * h * .58, h * .70 - p[1] * h * .62]; c.lineWidth = h * .026; c.beginPath(); [...EDGE, ...EDGE.slice(0, -1).reverse().map(p => [-p[0], p[1]])].forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...q(p))); c.closePath(); c.stroke(); c.lineWidth = h * .012; for (const v of VEINS) { c.beginPath(); c.moveTo(...q([0, 0])); c.lineTo(...q(v)); c.stroke(); } };
    // The aircraft from above, nose to the right
    const craft = (c, w, h) => { const P = (...a) => { c.beginPath(); a.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](w / 2 + p[0] * h, h / 2 - p[1] * h)); c.closePath(); c.fill(); }; c.beginPath(); c.ellipse(w / 2, h / 2, h * .62, h * .062, 0, 0, TAU); c.fill(); for (const s of [1, -1]) { P([.10, 0], [-.02, .5 * s], [-.12, .5 * s], [-.09, 0]); P([-.50, 0], [-.55, .18 * s], [-.62, .18 * s], [-.60, 0]); c.fillRect(w / 2 - .02 * h, h / 2 - (.19 * s + .018) * h, h * .22, h * .036); } };
    const put = (row, pts, size, y, depth, dim) => { for (let i = 0; i < N; i++) { const p = pts[i], o = (row * N + i) * 4; data[o] = p[0] * size; data[o + 1] = p[1] * size + y; data[o + 2] = (r() - .5) * depth; data[o + 3] = dim * (.8 + .4 * r()); } };
    const u = { shapes: { value: tex }, a: { value: 0 }, b: { value: 0 }, k: { value: 1 }, time: K.air.time, px: { value: 1 }, ca: { value: new T3.Color() }, cb: { value: new T3.Color() }, on: { value: 0 } };
    const HUE = [[.25, .30, .4], [1.0, .42, .10], [.80, .92, 1.0], [1.0, .33, .16], [1.0, .84, .58]];
    function shape(wide) {                              // laid out again when the font arrives or the phone turns
      const k = wide ? 1 : .43; put(0, Array.from({ length: N }, (_, i) => [((i % 50) - 24.5) / 25, 0]), 62 * k, -34, 26, .25);
      put(1, sample(N, 460, 460, leaf, r), 52 * (wide ? 1 : .72), 6, .6, 1); put(2, sample(N, 620, 460, craft, r), 50 * (wide ? 1 : .62), 6, .6, 1);
      put(3, sample(N, 700, 400, text('88+'), r), 42 * (wide ? 1 : .66), 6, .6, 1); put(4, sample(N, 1500, 400, text('HIMAYAT'), r), 34 * k, 6, .6, 1); tex.needsUpdate = true;
    }
    const q = new T3.InstancedMesh(new T3.PlaneGeometry(1, 1), new T3.ShaderMaterial({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending, uniforms: u,
      vertexShader: `uniform sampler2D shapes; uniform float a,b,k,time,px; varying vec2 v; varying float lit, mixk;
        void main(){ v=uv*2.-1.; int i=gl_InstanceID; vec4 A=texelFetch(shapes,ivec2(i,int(a)),0),B=texelFetch(shapes,ivec2(i,int(b)),0); float h=fract(sin(float(i)*12.9898)*43758.5453), h2=fract(h*91.7);
          float d=h*.35+clamp((A.x+50.)/100.,0.,1.)*.25; float t=clamp((k*1.6-d)/1.,0.,1.); t=t*t*t*(t*(t*6.-15.)+10.); vec3 p=mix(A.xyz,B.xyz,t); float arc=sin(3.14159*t);
          p+=vec3(sin(h*40.)*5.,cos(h2*30.)*6.,(h2-.5)*34.)*arc; p+=.10*vec3(sin(time*.9+h*20.),cos(time*.7+h2*20.),0.);
          lit=mix(A.w,B.w,t)*(1.-.45*arc)*(.86+.14*sin(time*2.+h*60.)); mixk=t; vec4 e=modelViewMatrix*vec4(p,1.); float s=max(.62,-e.z*px); e.xy+=position.xy*s*3.2; gl_Position=projectionMatrix*e; }`,
      fragmentShader: `varying vec2 v; varying float lit, mixk; uniform vec3 ca,cb; uniform float on; void main(){ float r=length(v); float c=smoothstep(.34,.12,r), halo=exp(-r*r*7.)*.16*step(r,1.); vec3 h=mix(ca,cb,mixk); gl_FragColor=vec4((mix(h,vec3(1.),.35)*c*5.5+h*halo*3.)*lit*on,1.); }` }), N);
    const id = new T3.Matrix4(); for (let i = 0; i < N; i++) q.setMatrixAt(i, id); q.frustumCulled = false; q.renderOrder = 4; g.add(q); g.position.set(M.BENCH_X + 6, 42, -175); g.visible = false;
    let wide = null, now = 0, goal = 0; const STAGES = [.900, .912, .936, .955, .972];   // when each picture is called for
    return { group: g, relay: () => { if (wide !== null) shape(wide); }, stage: () => [now, goal, u.k.value],
      frame(p, dt, w, height, jump) {
        if (p < .86) { g.visible = false; now = goal = 0; u.a.value = u.b.value = 0; u.k.value = 1; u.on.value = 0; return; }
        if (w !== wide) { wide = w; shape(w); g.position.x = M.BENCH_X + (w ? 9.5 : 2); g.position.y = w ? 50 : 47; }
        g.visible = true; u.px.value = 1.1 / height; let want = 0; for (let i = 0; i < 5; i++) if (p >= STAGES[i]) want = i; if (p < STAGES[1]) want = 0;
        u.on.value += (clamp((p - .894) / .01, 0, 1) - u.on.value) * (1 - Math.exp(-dt / 300));
        if (jump) { now = goal = want; u.k.value = 1; u.on.value = p > .900 ? 1 : 0; } else if (u.k.value < 1) { u.k.value = Math.min(1, u.k.value + dt / (Math.abs(want - goal) > 0 ? 900 : 2300)); if (u.k.value === 1) { now = goal; if (window.Sound) window.Sound.hit('land' + (Math.max(1, goal) - 1), .55, .2); } }
        else if (want !== goal) { now = goal; goal = want; u.k.value = 0; if (window.Sound) window.Sound.hit('rise', .5, .2); }
        u.a.value = now; u.b.value = goal; u.ca.value.setRGB(...HUE[now]); u.cb.value.setRGB(...HUE[goal]);
      } };
  }

  function leaf(scene, tex) {
    const g = new T3.PlaneGeometry(.30, .30, 6, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / .15, y = p.getY(i) / .15; p.setZ(i, .030 * x * x - .018 * y * y + .012 * x * y); } g.computeVertexNormals(); g.setAttribute('color', new T3.Float32BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
    const m = new T3.Mesh(g, K.foliage(tex.leaf, { sway: 0, glow: .8, cut: .45 })); m.castShadow = true; m.name = 'leaf'; scene.add(m); const B = M.BENCH_X, rest = [B - .72, .487, .30];
    return { mesh: m, frame(p, s, time) {
      const w = s.walked, inAir = p > .2196 && p < .3215; m.visible = !inAir; if (inAir) return;
      let x, y, z, a = w * 1.9 + Math.sin(time * 1.3) * .25, tilt = .9 + .5 * Math.sin(w * 1.1 + time * .8);
      const gust = Math.pow(Math.abs(Math.sin(w * .42)), 1.5), dx = 1.55 + .55 * Math.sin(w * .31), dz = 1.0 + .35 * Math.sin(w * .53 + 1);
      x = s.x + dx + Math.sin(time * .9) * .06; y = .12 + gust * .75 + Math.sin(time * 1.7) * .04; z = Math.max(-1.2, s.z) + dz;
      if (p < .06) { const t = smooth(p / .06); x = lerp(s.x + 2.4 + Math.sin(p * 160 + time * .8) * .5, x, t); y = lerp(4.4, y, Math.pow(p / .06, .8)); z = lerp(1.8, z, t); }
      if (p > .198 && p <= .2196) { const t = smooth((p - .198) / .0216); x = lerp(x, M.DOOR_X, t); y = lerp(y, s.y + 1.3, t); z = lerp(z, s.z - .8, t); m.scale.setScalar(1 - .6 * t); } else m.scale.setScalar(1);
      if (p >= .3215 && p < .35) { const t = smooth((p - .3215) / .0285); x = lerp(s.x + .5, x, t); y = lerp(s.y + 1.1, y, t); z = lerp(s.z + .8, z, t); }
      m.position.set(x, y, z); m.rotation.set(tilt, a, Math.sin(w * .9) * .7);
      if (p > .838) { const t = smooth((p - .838) / .036); m.position.set(lerp(x, rest[0], t), lerp(y, rest[1], t) + Math.sin(Math.PI * t) * .55, lerp(z, rest[2], t)); m.rotation.set(lerp(tilt, -Math.PI / 2, t), lerp(a % TAU, 0, t), lerp(Math.sin(w * .9) * .7, .5, t)); }
    } };
  }

  /* Fine rain, only near the camera. Each streak falls through a box that travels with the view. */
  function rain(low) {
    const n = low ? 260 : 900, r = K.rng(17), s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = r();
    const g = new T3.PlaneGeometry(1, 1); g.setAttribute('seed', new T3.InstancedBufferAttribute(s, 4));
    const m = new T3.InstancedMesh(g, new T3.ShaderMaterial({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending, uniforms: { time: K.air.time, amount: { value: 1 } },
      vertexShader: `attribute vec4 seed; uniform float time; varying float a; varying vec2 v; void main(){ v=uv; vec3 box=vec3(26.,9.,22.); vec3 c=floor(cameraPosition/box)*box; vec3 p=seed.xyz*box; p.y-=time*(7.+seed.w*3.); p.x+=time*.5; vec3 rel=mod(p-cameraPosition+box*.5,box)-box*.5; vec3 w=cameraPosition+rel; vec4 e=viewMatrix*vec4(w,1.); a=smoothstep(.6,2.,-e.z)*smoothstep(12.,5.,-e.z)*step(0.,w.y); vec4 e2=viewMatrix*vec4(w+vec3(.02,.34,0.),1.); e=mix(e,e2,uv.y); e.x+=position.x*.0065; gl_Position=projectionMatrix*e; }`,
      fragmentShader: 'varying float a; varying vec2 v; uniform float amount; void main(){ gl_FragColor=vec4(vec3(.62,.68,.80)*a*amount*.16*sin(v.y*3.14159),1.); }' }), n);
    const id = new T3.Matrix4(); for (let i = 0; i < n; i++) m.setMatrixAt(i, id); m.frustumCulled = false; m.renderOrder = 7; m.layers.set(1); return m;
  }
  window.Finale = { drones, leaf, rain };
})();
