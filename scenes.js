/*
  The places, modelled in code. Metres: x along the path, y up, z towards the viewer.
  Scenes.build(scene) returns { kashmir, dubai, plane, clouds, sky, ... } for film.js to move and light.
*/
(function () {
  'use strict';
  const THREE = window.THREE, M = window.FilmMap;
  const TAU = Math.PI * 2;
  function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed & 0xfffffff) / 0x10000000; }; }
  const lerp = M.lerp, clamp = M.clamp, smooth = M.smooth;

  // Soft value noise and mountain ridges
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = smooth(x - i), g = smooth(y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), f), lerp(hash(i, j + 1), hash(i + 1, j + 1), f), g); };
  const ridge = (x, y) => { let s = 0, a = .55; for (let k = 0; k < 3; k++) { const n = 1 - Math.abs(noise(x, y) * 2 - 1); s += a * n * n; x = x * 1.9 + 5.3; y = y * 1.9 + 1.7; a *= .42; } return s; };

  /* A bag collects many coloured shapes and becomes one mesh, so the graphics card draws them in a single go. */
  class Bag {
    constructor() { this.p = []; this.n = []; this.c = []; }
    add(geo, color, x, y, z, o) {
      o = o || {};
      const g = o.round ? geo : (geo.index ? geo.toNonIndexed() : geo.clone());
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), new THREE.Vector3(...(o.s || [1, 1, 1])));
      const h = (o.round ? (g.index ? g.toNonIndexed() : g.clone()) : g); h.applyMatrix4(m);
      if (o.m) h.applyMatrix4(o.m);
      if (!o.round) h.computeVertexNormals();
      const c = new THREE.Color(), q = h.attributes.position;
      if (typeof color === 'string') c.set(color);
      for (let i = 0; i < q.count; i++) {
        if (typeof color === 'function' && i % 3 === 0) c.set(color((q.getX(i) + q.getX(i + 1) + q.getX(i + 2)) / 3, (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3, (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)) / 3, h.attributes.normal.getY(i)));
        this.p.push(q.getX(i), q.getY(i), q.getZ(i)); this.n.push(h.attributes.normal.getX(i), h.attributes.normal.getY(i), h.attributes.normal.getZ(i)); this.c.push(c.r, c.g, c.b);
      }
      return this;
    }
    box(x, y, z, w, h, d, color, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, o); }        // centre
    slab(x0, x1, y0, y1, z0, z1, color) { return this.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, color); }
    tube(x, y, z, r1, r2, h, color, o) { return this.add(new THREE.CylinderGeometry(r2, r1, h, (o && o.n) || 8), color, x, y + h / 2, z, o); } // from its foot
    rod(a, b, r, color) {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), 6);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
      const c = A.add(B).multiplyScalar(.5); return this.add(g, color, c.x, c.y, c.z);
    }
    mesh(mat, shadow) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      const o = new THREE.Mesh(g, mat); if (shadow) { o.castShadow = true; o.receiveShadow = true; } return o;
    }
  }
  const paint = o => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o));

  /* ---------- Lettering ---------- */
  const labels = [];
  const SIGN = "600 {}px 'Barlow Condensed','Arial Narrow',Arial,sans-serif", TITLE = "400 {}px Rakkas,Georgia,serif";
  function label(w, h, draw, o) {
    o = o || {};
    const k = o.k || 170, cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mat = o.glow ? new THREE.MeshBasicMaterial({ map: tex, transparent: true }) : new THREE.MeshLambertMaterial({ map: tex, transparent: !!o.clear });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.receiveShadow = !o.glow;
    const g = cv.getContext('2d');
    // t(text, x, y, size, colour, font, align): all in metres from the top left
    // Text that would run off the sign is set a little smaller.
    const t = (s, x, y, size, c, f, a) => { g.font = (f || SIGN).replace('{}', size * k); const room = (a === 'center' ? w - .16 : a === 'right' ? x : w - x - .07) * k, wide = g.measureText(s).width; if (wide > room) g.font = (f || SIGN).replace('{}', size * k * room / wide); g.fillStyle = c; g.textAlign = a || 'left'; g.textBaseline = 'alphabetic'; g.fillText(s, x * k, y * k); };
    m.redraw = () => { g.clearRect(0, 0, cv.width, cv.height); draw({ g, k, t, w, h, fill: (c, x, y, ww, hh) => { g.fillStyle = c; g.fillRect(x * k, y * k, ww * k, hh * k); }, stroke: (c, lw, pts, close) => { g.strokeStyle = c; g.lineWidth = lw * k; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] * k, p[1] * k)); if (close) g.closePath(); g.stroke(); } }); tex.needsUpdate = true; };
    m.redraw(); labels.push(m); return m;
  }
  const at = (m, x, y, z, ry) => { m.position.set(x, y, z); m.rotation.y = ry || 0; return m; };

  /* ---------- Sky and water ---------- */
  function sky(scene) {
    const u = { top: { value: new THREE.Color('#8fc9d2') }, mid: { value: new THREE.Color('#d6e3d0') }, low: { value: new THREE.Color('#f6d9b4') } };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
      vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 v;uniform vec3 top,mid,low;void main(){float h=normalize(v).y;vec3 c=mix(low,mid,smoothstep(0.,.16,h));c=mix(c,top,smoothstep(.12,.55,h));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' }));
    dome.renderOrder = -10; scene.add(dome);
    const sun = new THREE.Mesh(new THREE.CircleGeometry(34, 48), new THREE.MeshBasicMaterial({ color: '#fff4d8', fog: false, depthWrite: false, transparent: true })); sun.renderOrder = -9; scene.add(sun);
    const r = rng(5), p = []; for (let i = 0; i < 420; i++) { const a = r() * TAU, y = .12 + r() * .88, q = Math.sqrt(1 - y * y); p.push(Math.cos(a) * q * 850, y * 850, Math.sin(a) * q * 850); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff3d8', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); scene.add(stars);
    return { dome, sun, stars, u };
  }
  function water(x0, x1, z0, z1, y, fog) {
    const u = { time: { value: 0 }, deep: { value: new THREE.Color('#2f8d93') }, light: { value: new THREE.Color('#bfe3d6') }, fogColor: fog.color, fogNear: fog.near, fogFar: fog.far, clear: { value: .7 } };
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true,
      vertexShader: 'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 e=viewMatrix*p;d=-e.z;gl_Position=projectionMatrix*e;}',
      fragmentShader: `varying vec3 w;varying float d;uniform float time,fogNear,fogFar,clear;uniform vec3 deep,light,fogColor;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){vec3 v=normalize(cameraPosition-w);float up=clamp(v.y,0.,1.);
          float a=n(vec2(w.x*.55+time*.22,w.z*1.9-time*.1)),b=n(vec2(w.x*1.1-time*.3,w.z*3.6+time*.13));
          float s=a*.62+b*.38;float fres=pow(1.-up,3.);
          vec3 c=mix(deep,light,fres*.45+smoothstep(.62,.66,s)*.34);c=mix(c,deep*.72,smoothstep(.36,.32,s)*.45);
          float k=smoothstep(fogNear,fogFar,d);gl_FragColor=vec4(mix(c,fogColor,k),max(k,mix(.94,clear,fres)));\n#include <colorspace_fragment>\n}` }));
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.uniforms = u; return m;
  }
  // The same scenery upside down under the water: a true reflection for the price of one more draw
  function mirror(group, mesh, level) { const m = mesh.clone(); m.castShadow = m.receiveShadow = false; m.scale.y = -1; m.position.y = 2 * level - mesh.position.y; group.add(m); return m; }

  function cloudShape(r) {
    const b = new Bag(), n = 7;
    for (let i = 0; i < n; i++) { const t = i / (n - 1) - .5, R = (1 - Math.abs(t) * 1.25) * (1.5 + r() * .8) + .5; b.add(new THREE.IcosahedronGeometry(R, 1), '#ffffff', t * 9 + r(), R * .45 + r() * .4, (r() - .5) * 3, { s: [1.15, .78, 1], round: true }); }
    return b;
  }

  /* ---------- Kashmir ---------- */
  function chinar(b, seed, x, z, s) {
    const r = rng(seed);
    b.tube(x, 0, z, .3 * s, .2 * s, 2.1 * s, '#5a4035', { n: 7 });
    [[.9, .55], [-.85, .6], [.2, -.8]].forEach(q => b.rod([x, 1.7 * s, z], [x + q[0] * 1.3 * s, 3 * s, z + q[1] * 1.3 * s], .1 * s, '#5a4035'));
    const cols = ['#a83a26', '#c04a2b', '#d4683a', '#e08a3f', '#b8442c'];
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, q = Math.sqrt((i + .5) / 15) * 1.9, y = 3.1 + (1 - q / 2.1) * 1.9 + r() * .4;
      const g = new THREE.IcosahedronGeometry((1.05 - q * .16) * s, 1), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const h = .86 + .3 * hash(Math.round(p.getX(k) * 90) + i, Math.round(p.getY(k) * 90) + Math.round(p.getZ(k) * 70)); p.setXYZ(k, p.getX(k) * h, p.getY(k) * h * .85, p.getZ(k) * h); }
      b.add(g, cols[Math.floor(r() * 5)], x + Math.cos(a) * q * s, y * s, z + Math.sin(a) * q * s);
    }
    for (let i = 0; i < 26; i++) { const a = r() * TAU, q = r() * 2.6 * s; b.add(new THREE.CircleGeometry(.07, 5), cols[i % 5], x + Math.cos(a) * q, .03 + r() * .02, z + Math.sin(a) * q, { r: [-Math.PI / 2 + (r() - .5) * .5, 0, r() * 6] }); }
  }
  function poplar(b, r, x, z, h) {
    b.tube(x, 0, z, .1, .07, h * .2, '#6b5140', { n: 5 });
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, c = ['#b7a03f', '#c9ac46', '#97923f', '#d2b44e'][Math.floor(r() * 4)];
    for (let k = 0; k < p.count; k++) { const y = p.getY(k), n = .84 + .32 * hash(Math.round(p.getX(k) * 60), Math.round(y * 60) + Math.round(p.getZ(k) * 50)); const w = y > 0 ? 1 - y * y * .5 : 1; p.setXYZ(k, p.getX(k) * n * w, y, p.getZ(k) * n * w); }
    b.add(g, c, x, h * .56, z, { s: [h * .075, h * .46, h * .075] });
  }
  function gable(b, x, y, z, w, d, h, color) {
    const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(0, h); s.lineTo(d / 2, 0); s.lineTo(-d / 2, 0);
    b.add(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }), color, x - w / 2, y, z, { r: [0, Math.PI / 2, 0] });
  }
  function house(b, x, z, w, d, h, wall, roof) {
    b.box(x, h / 2, z, w, h, d, wall); gable(b, x, h, z, w + .7, d + .9, d * .5, roof); b.box(x, h * .52, z, w + .06, .12, d + .06, '#5d4a3c');
    for (let f = 0; f < 2; f++) for (let i = 0; i < 3; i++) { const wx = x + (i - 1) * w * .3, y = h * (.27 + f * .5); b.box(wx, y, z + d / 2, w * .17, h * .25, .08, '#4a3a33'); b.box(wx, y + h * .14, z + d / 2 + .03, w * .2, .07, .12, '#ead9b6'); }
    b.box(x + w * .22, h + d * .42, z, .4, .9, .4, '#8d5a44');
  }
  function hull(len, wide, high, rise) {       // boat body, pointed at both ends
    const g = new THREE.BoxGeometry(len, high, wide, 18, 1, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getX(i) / (len / 2), k = Math.pow(Math.max(0, 1 - t * t), .55), bot = p.getY(i) < 0 ? .6 : 1; p.setZ(i, p.getZ(i) * k * bot); p.setY(i, p.getY(i) + rise * Math.pow(Math.abs(t), 3)); }
    return g;
  }
  function shikara(cloth) {
    const b = new Bag();
    b.add(hull(7.4, 1.25, .34, .75), '#a06a3c', 0, .12, 0); b.add(hull(7.2, 1.0, .1, .75), '#d09a5a', 0, .3, 0);
    [-1.3, 1.3].forEach(x => [-.42, .42].forEach(z => b.rod([x, .25, z], [x, 1.55, z], .03, '#6b4a33')));
    const top = new THREE.CylinderGeometry(.62, .62, 3.1, 12, 1, false, 0, Math.PI); b.add(top, cloth, 0, 1.5, 0, { r: [0, 0, Math.PI / 2], s: [.42, 1, 1] });
    for (let i = 0; i < 14; i++) [-.6, .6].forEach(z => b.box(-1.45 + i * .223, 1.45, z, .14, .16, .03, i % 2 ? '#e3b65b' : '#fff1d0'));
    b.box(0, .48, 0, 2.2, .2, .8, '#e3b65b'); b.box(-.95, .72, 0, .25, .5, .8, '#b8442c');
    b.add(new THREE.SphereGeometry(.13, 10, 8), '#a96f4a', -2.55, 1.2, 0); b.add(new THREE.ConeGeometry(.3, .85, 8), '#34424f', -2.55, .72, 0); b.rod([-2.3, 1.1, .1], [-2.9, -.2, .75], .025, '#6b4a33');
    return b.mesh(paint(), false);
  }
  // Birds: two wings each, circling. Returns a function that moves them.
  function birds(set, n, color, cx, cy, cz, size) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .16, 0, 0, -.2, 1, 0, -.12, 0, 0, .3, 0, 0, -.35, .07, .02, 0], 3)); g.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), r = rng(n * 31), all = [];
    for (let i = 0; i < n; i++) {
      const b = new THREE.Group(), l = new THREE.Mesh(g, mat), k = new THREE.Mesh(g, mat); k.scale.x = -1; b.add(l, k); b.scale.setScalar(size * (.8 + r() * .5)); set.add(b);
      all.push({ b, l, k, R: 9 + r() * 16, h: r() * 7, a: r() * TAU, v: .1 + r() * .07, f: 5 + r() * 2.5, dx: r() * 14 });
    }
    return t => all.forEach(o => {
      const a = o.a + t * o.v, glide = Math.sin(t * .5 + o.a * 3) > .25 ? .25 : 1, w = Math.sin(t * o.f + o.a) * .6 * glide + .12;
      o.b.position.set(cx + o.dx + Math.cos(a) * o.R * 1.7, cy + o.h + Math.sin(t * .4 + o.a) * .8, cz + Math.sin(a) * o.R); o.b.rotation.y = -a; o.b.rotation.z = .25;
      o.l.rotation.z = w; o.k.rotation.z = -w;
    });
  }

  function kashmir(scene, fog) {
    const set = new THREE.Group(); scene.add(set);
    const far = new Bag(), near = new Bag(), r = rng(41);

    // One sheet of land: flat meadow in the middle, mountains around the lake
    const land = new THREE.PlaneGeometry(760, 420, 150, 92); land.rotateX(-Math.PI / 2); land.translate(70, 0, -130);
    const q = land.attributes.position;
    for (let i = 0; i < q.count; i++) {
      let x = q.getX(i) + (hash(i, 1) - .5) * 2.4, z = q.getZ(i) + (hash(i, 2) - .5) * 2.4;
      const dx = Math.max(-52 - x, 0, (x - 330) * .7), dz = Math.max(-92 - z, 0), d = Math.hypot(dx, dz);
      const y = d <= 0 ? -3 : -3 + smooth(d / 95) * (7 + 104 * Math.pow(ridge(x * .0088 + 3.1, z * .0105 + 7.7), 1.25)) * (z > -80 ? .42 : 1) + smooth(d / 14) * 3;
      q.setXYZ(i, x, y, z);
    }
    // The flat valley floor lies under the lake and the meadow, so leave it out
    { const keep = []; for (let i = 0; i < land.index.count; i += 3) { const t = [0, 1, 2].map(k => land.index.getX(i + k)); if (t.some(k => q.getY(k) > -1.5)) keep.push(...t); } land.setIndex(keep); }
    far.add(land, (x, y, z, ny) => { const j = (hash(Math.round(x), Math.round(z)) - .5) * 9; return y > 40 + j ? (ny > .6 ? '#fdf7ea' : '#d4e2e6') : y > 27 + j ? (ny > .72 ? '#8fa9b0' : '#7793a1') : y > 11 + j ? '#5d8a80' : y > 1 ? '#6f9a6a' : '#7d9f58'; });
    const mountains = far.mesh(paint()); set.add(mountains); mirror(set, mountains, -.4);
    // Hari Parbat fort on a near hill
    const lake = water(-120, 420, -120, -11, -.4, fog); set.add(lake);

    // Meadow and path
    const mead = new THREE.PlaneGeometry(460, 60, 230, 34); mead.rotateX(-Math.PI / 2); mead.translate(100, 0, 18.6);
    const mq = mead.attributes.position;
    for (let i = 0; i < mq.count; i++) { let z = mq.getZ(i); const x = mq.getX(i); if (z < -10) mq.setZ(i, -11.4 + noise(x * .3, 1) * 1.1); z = mq.getZ(i); const off = clamp((Math.abs(z) - 1.6) / 6, 0, 1); mq.setY(i, z < -10 ? -.55 : (z > 1.6 ? noise(x * .16, z * .2) * .55 * off : 0)); }
    near.add(mead, (x, y, z) => { const n = hash(Math.round(x * 2), Math.round(z * 2)); return z < -9.6 ? '#c9b27e' : n < .33 ? '#7ea24f' : n < .7 ? '#769a4a' : '#87a955'; });
    for (let x = -60; x < 4; x += 1.5) near.box(x, .012, noise(x * .2, 9) * .14, 1.52, .03, 2.1 + noise(x, 4) * .3, x % 3 ? '#dcbf92' : '#d5b687');
    for (let x = 4; x < 27; x += 1.5) near.box(x, .012, 0, 1.52, .03, 2.1, '#d8bb8d');
    near.slab(5, 330, -.1, .03, -10.4, -3.1, '#98a3a6'); near.slab(22, 26, -.1, .035, -3.2, -.9, '#98a3a6');
    for (let x = 8; x < 320; x += 5) near.box(x, .035, -6.5, 2.6, .012, .16, '#f4ead2');
    // Reeds, poplars, chinars
    for (let i = 0; i < 26; i++) poplar(near, r, -8 - i * 2.1 - r(), -8.6 - r() * 1.4, 6.5 + r() * 3.5);
    for (let i = 0; i < 9; i++) poplar(near, r, -13 - i * 2.7, 3.6 + r() * 1.6, 6 + r() * 3);
    for (let i = 0; i < 14; i++) poplar(near, r, 34 + i * 6 + r() * 2, 9 + r() * 9, 6 + r() * 3);
    chinar(near, 3, -3.4, -5.2, 1.05); chinar(near, 8, 1.8, -6.6, .9); chinar(near, 21, -13, -5, 1.2); chinar(near, 34, -21, 7.5, 1.1); chinar(near, 55, 31, 6.5, 1.1);
    house(near, -21, -5.6, 5, 4, 4.4, '#bb845b', '#6c4038'); house(near, -28, -6.2, 4, 3.6, 3.8, '#d3b48a', '#7c4a3c'); house(near, -36, 5.8, 5, 4, 4.4, '#c79a6b', '#6c4038');

    // University gate across the path
    [-1.95, 1.95].forEach(z => { near.box(5, 1.55, z, .62, 3.1, .62, '#c9ab84'); near.box(5, .2, z, .8, .4, .8, '#a78a67'); near.box(5, 3.05, z, .76, .16, .76, '#a78a67'); });
    near.box(5, 3.62, 0, .5, .98, 4.7, '#ead9b6'); near.box(5, 4.15, 0, .7, .1, 5, '#a78a67');
    const roof = new THREE.ConeGeometry(1, 1, 4); near.add(roof, '#6c4038', 5, 4.72, 0, { r: [0, Math.PI / 4, 0], s: [1.05, 1.05, 3.9] });
    const gate = d => { d.fill('#ead9b6', 0, 0, d.w, d.h); d.t('Central University of Kashmir', d.w / 2, .46, .4, '#1f2f3b', SIGN, 'center'); d.t('Management, 2022', d.w / 2, .8, .28, '#a03a2c', SIGN, 'center'); };
    set.add(at(label(4.5, .92, gate), 5.26, 3.62, 0, Math.PI / 2), at(label(4.5, .92, gate), 4.74, 3.62, 0, -Math.PI / 2));

    // Booking flow on village signposts
    ['Discover', 'Schedule', 'Pay', 'Confirm', 'Fulfil'].forEach((s, i) => {
      const x = 13.2 + i * 2.05, z = -1.75, tilt = (i % 2 ? 1 : -1) * .03;
      near.box(x, 1.05, z, .11, 2.1, .11, '#6b4a33');
      const sh = new THREE.Shape(); [[-.86, -.27], [.6, -.27], [.92, 0], [.6, .27], [-.86, .27]].forEach((p, k) => sh[k ? 'lineTo' : 'moveTo'](p[0], p[1]));
      near.add(new THREE.ExtrudeGeometry(sh, { depth: .07, bevelEnabled: false }), '#2f6f73', x, 1.92, z + .05, { r: [0, 0, tilt] });
      const m = label(1.52, .44, d => { d.fill('#fff8ea', 0, 0, d.w, d.h); d.t(s, d.w / 2, .345, .37, '#1f2f3b', SIGN, 'center'); }, { k: 220 }); at(m, x - .1, 1.92, z + .126); m.rotation.z = tilt; set.add(m);
    });
    set.add(near.mesh(paint(), true));

    // Houseboats and shikaras
    const boats = new Bag();
    for (let i = 0; i < 7; i++) {
      const x = -46 + i * 15 + r() * 3, z = -34 - r() * 7;
      boats.add(hull(12.5, 3.4, .9, .5), '#6b4a33', x, -.1, z); boats.box(x, 1.25, z, 9.6, 1.9, 2.9, '#b87a48'); boats.box(x, 2.3, z, 10.6, .16, 3.5, '#6b4a33'); gable(boats, x, 2.36, z, 7, 2.4, .7, '#8a5434');
      for (let k = 0; k < 8; k++) boats.box(x - 4.1 + k * 1.17, 1.4, z + 1.47, .62, .85, .06, k % 2 ? '#4a3328' : '#ead9b6');
      [-5.6, 5.6].forEach(dx => boats.rod([x + dx, .4, z + 1.4], [x + dx, 2.3, z + 1.4], .06, '#ead9b6'));
    }
    const bm = boats.mesh(paint()); set.add(bm); mirror(set, bm, -.4);
    const shik = ['#b8442c', '#7a5aa6', '#1f8a93', '#e3b65b'].map((c, i) => { const s = shikara(c); s.position.set(-6 + i * 11, -.4, -15.5 - i * 3.4); s.rotation.y = i % 2 ? Math.PI : 0; set.add(s); const m = mirror(set, s, -.4); m.rotation.y = s.rotation.y; return { s, m, x: s.position.x, v: i % 2 ? -1 : 1 }; });
    // Lotus leaves
    const lot = new Bag(); for (let i = 0; i < 90; i++) lot.add(new THREE.CircleGeometry(.22 + r() * .3, 7), i % 4 ? '#5e8f56' : '#7aa863', -40 + r() * 80, -.385, -12.2 - r() * 4, { r: [-Math.PI / 2, 0, r() * 6] }); set.add(lot.mesh(paint()));

    // Saffron crocuses and grass
    const petal = new THREE.ConeGeometry(.045, .13, 5); petal.rotateX(Math.PI); petal.translate(0, .14, 0);
    const blade = new THREE.ConeGeometry(.014, .26, 3); blade.translate(0, .13, 0);
    const scatter = (geo, n, cols, test) => {
      const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), n), o = new THREE.Object3D(), c = new THREE.Color();
      for (let i = 0; i < n;) { const x = -26 + r() * 62, z = -9 + r() * 20; if (!test(x, z)) continue; o.position.set(x, z > 1.6 ? noise(x * .16, z * .2) * .55 * clamp((z - 1.6) / 6, 0, 1) - .01 : 0, z); o.rotation.set((r() - .5) * .5, r() * 6, (r() - .5) * .5); o.scale.setScalar(.8 + r() * .9); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(cols[Math.floor(r() * cols.length)])); i++; }
      set.add(m); return m;
    };
    const grassy = (x, z) => Math.abs(z) > 1.25 && !(x > 4.5 && z < -2.8) && !(x > 21.5 && x < 26.5 && z < 0);
    scatter(petal, 1500, ['#8a63b8', '#a07fcb', '#7a55a8', '#b79ade'], (x, z) => grassy(x, z) && noise(x * .35, z * .5) > .5);
    scatter(blade, 3200, ['#5f8a3e', '#7ea24f', '#4f7a38', '#93b45c'], grassy);
    // Chinar leaves drifting down
    const fall = new THREE.InstancedMesh(new THREE.CircleGeometry(.05, 5), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 90), lo = new THREE.Object3D(), lc = new THREE.Color(), drop = [];
    for (let i = 0; i < 90; i++) { drop.push([-17 + r() * 24, r(), i % 4 ? -8.5 + r() * 6.5 : 3.6 + r() * 3, .06 + r() * .05, r() * 6]); fall.setColorAt(i, lc.set(['#c04a2b', '#d4683a', '#e08a3f', '#a83a26'][i % 4])); }
    fall.frustumCulled = false; set.add(fall);
    const leaves = t => { drop.forEach((d, i) => { const k = (d[1] + t * d[3]) % 1; lo.position.set(d[0] + Math.sin(t * .9 + d[4]) * .5 + k * 1.6, 4.6 * (1 - k) + .04, d[2] + Math.cos(t * .7 + d[4]) * .35); lo.rotation.set(t * 1.3 + d[4], t * .9, d[4]); lo.scale.setScalar(Math.min(1, (1 - k) * 9, k * 9)); lo.updateMatrix(); fall.setMatrixAt(i, lo.matrix); }); fall.instanceMatrix.needsUpdate = true; };
    const flock = birds(set, 11, '#33424c', -4, 11, -34, .62);
    set.userData = { lake, move: t => { leaves(t); flock(t); shik.forEach(k => { const x = k.x + Math.sin(t * .05 * k.v + k.x) * 5 + k.v * t * .12 % 30, y = Math.sin(t * .9 + k.x) * .03; k.s.position.x = k.m.position.x = x; k.s.position.y = -.4 + y; k.m.position.y = -.4 - y; k.s.rotation.x = k.m.rotation.x = Math.sin(t * .7 + k.x) * .03; }); } };
    return set;
  }

  /* ---------- Steps and aeroplane ---------- */
  function steps(b, x) {                                  // climbs away from the path, towards the aircraft door
    const n = 8; for (let i = 0; i < n; i++) b.box(x, (i + .5) * M.FLOOR / n, -1.75 - i * .42, 1.15, M.FLOOR / n, .46, i % 2 ? '#e4eae7' : '#cbd5d5');
    [-.6, .6].forEach(k => { b.rod([x + k, .25, -1.6], [x + k, M.FLOOR + .1, -4.7], .06, '#8b979b'); b.rod([x + k, 1.05, -1.6], [x + k, M.FLOOR + 1, -4.7], .035, '#b8442c'); for (let i = 0; i < 5; i++) b.rod([x + k, .2 + i * .42, -1.65 - i * .75], [x + k, 1.05 + i * .42, -1.65 - i * .75], .025, '#b8442c'); });
    b.box(x, M.FLOOR - .06, -5.35, 1.15, .12, 1, '#cbd5d5');
    b.box(x, .12, -3.3, .9, .12, 2.6, '#56636d');
  }
  // Twin-propeller aircraft. Origin: on the ground below the middle of the door, x forward.
  function plane(scene) {
    const g = new THREE.Group(); g.name = 'plane'; scene.add(g);
    const b = new Bag(), R = 1.42, cy = 3.02, cz = 0;
    const prof = [[-17.6, .12], [-16.6, .42], [-14, .84], [-11, 1.22], [-8.6, 1.4], [-5, R], [1.4, R], [2.4, 1.36], [3.2, 1.18], [3.9, .88], [4.35, .5], [4.55, .02]];
    const lathe = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[1], p[0])), 40); lathe.rotateZ(-Math.PI / 2);
    const lp = lathe.attributes.position; for (let i = 0; i < lp.count; i++) { const x = lp.getX(i); if (x < -8.6) lp.setY(i, lp.getY(i) + (-8.6 - x) * .11); if (x > 2.4) lp.setY(i, lp.getY(i) - (x - 2.4) * .16); }
    lathe.computeVertexNormals();
    b.add(lathe, (x, y) => { const k = y - cy - (x < -8.6 ? (-8.6 - x) * .11 : 0); return k < -.62 ? '#d8cdb6' : k < -.38 ? '#1f8a93' : '#f9f1de'; }, 0, cy, cz, { round: true });
    // Tail
    const fin = new THREE.Shape(); [[-17.4, 3.9], [-18.2, 8.2], [-16.1, 8.2], [-13.2, 4.6], [-11.6, 4.1]].forEach((p, i) => fin[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    b.add(new THREE.ExtrudeGeometry(fin, { depth: .22, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2 }), (x, y) => y > 7.5 ? '#e3b65b' : '#b8442c', 0, 0, -.11);
    const wing = (root, tip, half, sweep, th) => { const s = new THREE.Shape(); [[root / 2, 0], [tip / 2 - sweep, half], [-tip / 2 - sweep, half], [-root / 2, 0], [-tip / 2 - sweep, -half], [tip / 2 - sweep, -half]].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); const e = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: .08, bevelThickness: .05, bevelSegments: 2 }); e.rotateX(-Math.PI / 2); return e; };
    b.add(wing(2.6, 1.4, 12.2, .15, .2), (x, y, z) => Math.abs(z) > 11.3 ? '#b8442c' : '#efe5cd', -5.6, 4.42, cz);
    b.add(wing(1.9, 1.1, 3.5, .3, .12), '#efe5cd', -17, 8.1, cz);
    // Engines, gear
    [-1, 1].forEach(k => {
      const e = new THREE.CapsuleGeometry(.5, 3, 6, 16); e.rotateZ(Math.PI / 2); b.add(e, '#f9f1de', -5, 4.1, k * 4, { s: [1, 1.05, .95], round: true }); b.add(new THREE.ConeGeometry(.26, .6, 16).rotateZ(-Math.PI / 2), '#b8442c', -2.75, 4.1, k * 4, { round: true });
    });
    const body = b.mesh(paint({ side: THREE.DoubleSide }), true); g.add(body);
    const gear = new Bag(); [[2.4, 0], [-6, -1.3], [-6, 1.3]].forEach(([x, z]) => { gear.rod([x, .4, z], [x, 2, z * .7], .09, '#7c8a94'); [-.16, .16].forEach(k => gear.add(new THREE.CylinderGeometry(.4, .4, .2, 18).rotateX(Math.PI / 2), '#20262c', x, .4, z + k)); });
    const gm = gear.mesh(paint(), true); g.add(gm);
    // Windows, door
    const dark = new Bag(), round = (w, h) => { const s = new THREE.Shape(), q = Math.min(w, h) * .45; s.moveTo(-w / 2 + q, -h / 2); s.lineTo(w / 2 - q, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + q); s.lineTo(w / 2, h / 2 - q); s.quadraticCurveTo(w / 2, h / 2, w / 2 - q, h / 2); s.lineTo(-w / 2 + q, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - q); s.lineTo(-w / 2, -h / 2 + q); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + q, -h / 2); return s; };
    const onSkin = (geo, x, y, k, out) => { const a = Math.asin((y - cy) / R), m = new THREE.Matrix4().makeTranslation(0, cy, 0).multiply(new THREE.Matrix4().makeRotationX(k > 0 ? -a : a)); const h = geo.clone(); if (k < 0) h.rotateY(Math.PI); h.translate(x, 0, k * (R + (out || .012))); h.applyMatrix4(m); return h; };
    const win = new THREE.ExtrudeGeometry(round(.34, .5), { depth: .004, bevelEnabled: false });
    for (let i = 0; i < 15; i++) { const x = -1.35 - i * .62; [1, -1].forEach(k => dark.add(onSkin(win, x, 3.3, k), '#24404f')); }
    // Cockpit glass follows the curve of the nose
    const noseR = x => { let i = 0; while (i < prof.length - 2 && x > prof[i + 1][0]) i++; return lerp(prof[i][1], prof[i + 1][1], (x - prof[i][0]) / (prof[i + 1][0] - prof[i][0])); };
    [[2.2, 2.68, 20, 48], [2.76, 3.3, 22, 56], [3.02, 3.42, 62, 88]].forEach(([x0, x1, a0, a1]) => [1, -1].forEach(k => {
      const s = new THREE.PlaneGeometry(1, 1, 6, 6), sp = s.attributes.position;
      for (let i = 0; i < sp.count; i++) { const x = lerp(x0, x1, sp.getX(i) + .5), a = lerp(a0, a1, sp.getY(i) + .5) * Math.PI / 180, R2 = noseR(x) * 1.008 + .006; sp.setXYZ(i, x, cy + Math.sin(a) * R2 - Math.max(0, x - 2.4) * .16, k * Math.cos(a) * R2); }
      dark.add(s, '#24404f');
    }));
    g.add(dark.mesh(paint({ side: THREE.DoubleSide })));
    const frame = onSkin(new THREE.ExtrudeGeometry(round(1.12, 2.02), { depth: .02, bevelEnabled: false }), 0, 2.78, 1, 0), hole = onSkin(new THREE.ExtrudeGeometry(round(.94, 1.84), { depth: .01, bevelEnabled: false }), 0, 2.78, 1, .05);
    const fb = new Bag().add(frame, '#cdbf9f'); g.add(fb.mesh(paint()));
    const open = new Bag().add(hole, '#16242d').mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); g.add(open);
    // Propellers
    const props = [-1, 1].map(k => {
      const p = new THREE.Group(); p.position.set(-2.62, 4.1, k * 4); g.add(p);
      const bl = new Bag(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; bl.box(0, 0, 0, .05, 1.55, .2, '#2b343b', { m: new THREE.Matrix4().makeRotationX(a).multiply(new THREE.Matrix4().makeTranslation(0, .9, 0)) }); }
      p.add(bl.mesh(paint(), true)); const disc = new THREE.Mesh(new THREE.CircleGeometry(1.7, 40).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#dfe9ea', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); p.add(disc);
      return { p, blades: p.children[0], disc };
    });
    return { g, props, gear: gm, open };
  }

  /* ---------- Dubai ---------- */
  function palm(b, seed, x, z, h) {
    const r = rng(seed), lean = (r() - .5) * .8; let px = x, py = 0;
    for (let i = 0; i < 7; i++) { const t = (i + 1) / 7, nx = x + lean * t * t, ny = h * t; b.rod([px, py, z], [nx, ny + .05, z], .17 - t * .07, i % 2 ? '#9a7350' : '#8a6444'); px = nx; py = ny; }
    for (let i = 0; i < 11; i++) {
      const g = new THREE.PlaneGeometry(2.3, .62, 7, 2), p = g.attributes.position, up = .3 + r() * .55;
      for (let k = 0; k < p.count; k++) { const t = (p.getX(k) + 1.15) / 2.3, w = p.getY(k); p.setXYZ(k, t * 2.05, up * Math.sin(t * 2.1) - t * t * 1.35 - Math.abs(w) * .45, w * Math.sin(Math.PI * Math.min(1, .16 + t * .84)) * 1.05); }
      b.add(g, i % 3 ? '#4f8f5a' : '#3f7d4f', px, py, z, { r: [0, i / 11 * TAU + r() * .3, 0], s: [h / 5, h / 5, h / 5] });
    }
    for (let i = 0; i < 6; i++) b.add(new THREE.IcosahedronGeometry(.1, 1), '#b8642a', px + Math.cos(i) * .2, py - .16, z + Math.sin(i) * .2);
  }
  function barjeel(b, lit, x, z, w) {
    b.box(x, 2, z, w, 4, w * .8, '#dcb88a'); b.box(x, 4.1, z, w + .2, .25, w * .8 + .2, '#c79c69'); const tx = x - w * .22;
    b.box(tx, 6.2, z, w * .34, 4.4, w * .34, '#e4c498'); b.box(tx, 8.5, z, w * .4, .25, w * .4, '#c79c69');
    for (let i = 0; i < 3; i++) b.box(tx + (i - 1) * w * .1, 7.1, z + w * .17, w * .05, 2, .08, '#7a5638');
    for (let i = 0; i < 3; i++) { b.box(x + (i - 1) * w * .3, 1.3, z + w * .4, w * .14, 1.9, .1, '#7a5638'); lit.box(x + (i - 1) * w * .3, 1.3, z + w * .4 + .06, w * .13, 1.8, .02, '#ffcf7a'); }
  }
  function tower(b, lit, r, x, z, w, d, h, cap, cols) {
    b.box(x, h / 2, z, w, h, d, (a, y, c, ny) => ny > .5 ? '#c5d8d8' : cols[0]);
    if (cap === 1) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, w * .95); s.lineTo(-w / 2, 0); b.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), cols[0], x, h, z - d / 2); }
    if (cap === 2) { b.box(x, h + 1.4, z, w * .6, 2.8, d * .6, cols[1]); b.rod([x, h + 2.8, z], [x, h + 8, z], .14, cols[1]); }
    if (cap === 3) b.tube(x, h, z, w * .34, w * .1, w * .8, cols[1], { n: 4, r: [0, Math.PI / 4, 0] });
    const step = 2.3, n = Math.max(2, Math.floor(w / 1.7));
    for (let y = 3; y < h - 1; y += step) { b.box(x, y, z + d / 2 + .02, w * .94, .5, .05, cols[1]); for (let i = 0; i < n; i++) if (r() < .4) lit.box(x - w * .42 + (i + .5) * w * .84 / n, y, z + d / 2 + .06, w * .5 / n, .62, .02, r() < .75 ? '#ffd48a' : '#fff0cf'); }
  }
  function burj(b, lit, x, z, H) {
    const tiers = 13;
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, h = H * .82 / tiers, y = H * .82 * t;
      for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .5, off = Math.max(0, 1 - ((i + (k * 1.3) % 3) / tiers) * 1.15), L = 7.2 * off; if (L < .5) continue; b.tube(x + Math.cos(a) * L * .62, y, z + Math.sin(a) * L * .62, 2.6 * off + .5, 2.5 * off + .5, h + .05, i % 2 ? '#a9c7cf' : '#9dbdc7', { n: 9 }); }
      b.tube(x, y, z, 3.4 * (1 - t) + .9, 3.4 * (1 - t) + .8, h + .05, '#b7d0d5', { n: 10 });
      for (let j = 0; j < 3; j++) lit.box(x, y + h * (j + .5) / 3, z + (3.4 * (1 - t) + 1) + 3.6 * Math.max(0, 1 - t * 1.15), 3.8 * (1 - t) + .8, .34, .05, '#ffdf9f');
    }
    b.tube(x, H * .82, z, .8, .06, H * .2, '#b7d0d5', { n: 8 }); lit.add(new THREE.SphereGeometry(.5, 8, 6), '#ff9a6a', x, H * 1.02, z);
  }
  function abra() {
    const b = new Bag();
    b.add(hull(7.6, 2.1, .6, .35), '#8a5836', 0, .2, 0); b.add(hull(7.3, 1.8, .1, .35), '#c08a55', 0, .5, 0);
    [-2.2, -.7, .8, 2.2].forEach(x => [-.8, .8].forEach(z => b.rod([x, .5, z], [x, 2.2, z], .035, '#6b4a33'))); b.box(0, 2.25, 0, 5.4, .1, 2.1, '#f4ead2'); b.box(0, 2.16, 0, 5.5, .08, 2.2, '#b8442c');
    [[-1.5, '#fff8ea'], [-.4, '#1f8a93'], [.7, '#b8442c'], [1.6, '#34424f']].forEach(([x, c]) => { b.add(new THREE.ConeGeometry(.26, .8, 8), c, x, .95, .25); b.add(new THREE.SphereGeometry(.13, 10, 8), '#a96f4a', x, 1.42, .25); });
    return b.mesh(paint());
  }

  function dubai(scene, fog) {
    const set = new THREE.Group(); scene.add(set); set.visible = false;
    const answers = [], near = new Bag(), far = new Bag(), lit = new Bag(), r = rng(23);
    const answer = (x, run, speed) => { answers.push({ x, run, k: 0, speed: speed || 7 }); run(0); };

    /* Across the creek */
    far.slab(-420, 560, -1.6, 0, -420, -72, '#e4c99c'); far.slab(-420, 560, -1.6, .3, -73, -71.4, '#c9a676');
    for (let i = 0; i < 15; i++) if (i % 5 !== 3) barjeel(far, lit, -70 + i * 15.5 + r() * 3, -78 - r() * 3, 7.5 + r() * 2.5);
    for (let i = 0; i < 26; i++) palm(far, 60 + i, -80 + i * 9.6 + r() * 4, -74 - r() * 2, 6 + r() * 2.4);
    const cols = [['#74a5ad', '#4f8592'], ['#86aeb4', '#5f909c'], ['#98b6c0', '#7296a4'], ['#6a9aa0', '#477a84']];
    for (let i = 0; i < 62; i++) { const x = -170 + i * 6.7 + r() * 4, back = i % 3; if (Math.abs(x - 92) < 13 && back) continue; if (Math.abs(x - 24) < 9 && !back) continue; tower(far, lit, r, x, -98 - back * 17 - r() * 6, 5 + r() * 3.4, 5 + r() * 2, 16 + r() * 22 + back * 9, Math.floor(r() * 4), cols[i % 4]); }
    burj(far, lit, 92, -128, 104);
    // Sail hotel
    { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, 42); s.quadraticCurveTo(17, 24, 15, 0); s.lineTo(0, 0); far.add(new THREE.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false }), '#fbf3df', 18, 0, -94); far.rod([17.6, 0, -88], [17.6, 50, -88], .45, '#d8c9a6'); for (let y = 6; y < 38; y += 5) far.box(18 + (1 - y / 48) * 7, y, -87.9, (1 - y / 48) * 13, .4, .2, '#cbbd9c'); }
    // Ring-shaped museum
    { const t = new THREE.TorusGeometry(7, 3, 14, 40); far.add(t, '#e3e9e6', 52, 9, -90, { s: [1, .82, .8], round: true }); far.add(new THREE.SphereGeometry(8, 20, 10, 0, TAU, 0, Math.PI / 2), '#7ea35c', 52, 0, -90, { s: [1.3, .35, .9] }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; lit.box(52 + Math.cos(a) * 7, 9 + Math.sin(a) * 5.75, -87.5, 1.7, .3, .05, '#ffe7b8', { r: [0, 0, a + .9] }); } }
    // The Frame
    { const c = '#dcae50'; far.box(124, 15, -88, 2.4, 30, 2.6, c); far.box(140, 15, -88, 2.4, 30, 2.6, c); far.box(132, 29, -88, 18.4, 2.6, 2.6, c); far.box(132, 1.2, -88, 18.4, 2.4, 2.6, c); }
    const city = far.mesh(paint()); set.add(city); mirror(set, city, -1);
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, fog: false }); const lights = lit.mesh(glow); set.add(lights); mirror(set, lights, -1);
    const creek = water(-420, 560, -73, -8.4, -1, fog); creek.uniforms.deep.value.set('#1f8791'); set.add(creek);
    const abras = [0, 1, 2, 3].map(i => { const s = abra(); s.position.set(8 + i * 24, -1, -17 - (i % 3) * 8); s.rotation.y = i % 2 ? Math.PI : 0; set.add(s); const m = mirror(set, s, -1); m.rotation.y = s.rotation.y; return { s, m, x: s.position.x, v: i % 2 ? -1 : 1 }; });

    /* Promenade, road and the open pit */
    const P0 = 63.4, P1 = 76.6;
    const paving = (x0, x1) => { near.slab(x0, x1, -.35, 0, -8.6, 3, '#edd6ad'); for (let x = Math.ceil(x0 / 2) * 2; x < x1; x += 2) near.box(x, .004, -2.8, .04, .01, 11.4, '#d9bb8b'); near.slab(x0, x1, -.35, .16, 2.7, 3, '#cfae7c'); near.slab(x0, x1, -1.8, .14, -8.7, -8.35, '#c9a676'); };
    paving(-60, 160); near.slab(-60, 160, .001, .012, -.9, .9, '#f4e2bf');
    [[-60, P0], [P1, 160]].forEach(([a, z]) => { near.slab(a, z, -.4, -.12, 3, 13, '#66737b'); near.slab(a, z, -.4, 0, 13, 60, '#e4c99c'); for (let x = Math.ceil(a / 4) * 4 + 1; x < z - 2; x += 4) near.box(x, -.115, 8, 2, .012, .16, '#f4ead2'); });
    const band = ['#2f8f97', '#256f80', '#1f5570', '#1b3f5a'];
    band.forEach((c, i) => {
      const y1 = -.35 - i * 1.18, y0 = y1 - 1.18, zf = 2.62 + i * .16;
      near.slab(P0 - 1, P1 + 1, y0, y1, -8, zf, c); near.slab(P0 - 2, P0 + i * .1, y0, y1, 2, 34, c); near.slab(P1 - i * .1, P1 + 2, y0, y1, 2, 34, c);
      for (let k = 0; k < 26; k++) { const x = P0 + .3 + r() * (P1 - P0 - .6), y = y0 + .15 + r() * .9; near.add(new THREE.IcosahedronGeometry(.04 + r() * .09, 0), ['#4f9da1', '#c79c4f', '#7fb0b0', '#174055'][Math.floor(r() * 4)], x, y, zf, { s: [1.3, .8, .35] }); }
    });
    near.slab(P0 - 1, P1 + 1, -5.4, -5.07, -8, 34, '#17324a');
    [[P0, 3.2, P0, 30], [P1, 3.2, P1, 30]].forEach(q => { for (let z = q[1]; z < 30; z += 2.6) near.rod([q[0], -.1, z], [q[0], 1, z], .04, '#e08a2e'); near.rod([q[0], .95, q[1]], [q[0], .95, 30], .035, '#e08a2e'); near.rod([q[0], .5, q[1]], [q[0], .5, 30], .03, '#fff8ea'); });
    // Labels on the pit wall slide along with him, so they are in view on a phone too
    const strata = new THREE.Group(); set.add(strata);
    [['Interface', 'Angular, TypeScript, RxJS,', 'PrimeNG, AG Grid'], ['Services', 'C#, ASP.NET Core, EF Core,', 'Dapper, SignalR, JWT'], ['Data', 'SQL Server, T-SQL, TVPs,', 'MySQL, PostgreSQL'], ['Learning now', 'AWS, GitHub Actions, CodePipeline', '']].forEach((s, i) => {
      const m = label(4.6, 1.12, d => { d.t(s[0], 0, .3, .27, '#ffd98f'); d.t(s[1], 0, .65, .38, '#fff8ea'); d.t(s[2], 0, 1.0, .38, '#fff8ea'); }, { clear: true, glow: true });
      at(m, 0, -.35 - (i + .5) * 1.18, 2.72 + i * .16); strata.add(m);
    });

    /* Railing, palms, lamps, small things */
    for (let x = -58; x < 158; x += 2) near.rod([x, 0, -8.5], [x, 1.05, -8.5], .035, '#4f7f88'); [.5, 1.03].forEach(y => near.rod([-58, y, -8.5], [158, y, -8.5], .035, '#4f7f88'));
    [[27.6, -6, 5.6], [35.2, -5.6, 5], [38, -6.6, 6], [51.5, -4.4, 5.2], [57, -6, 6], [65.5, -5.6, 5.4], [70, -6.4, 6], [73.6, -5.2, 5], [88, -5.4, 6], [92, -6.2, 5.2], [99, -5, 5.8], [-14, 4.4, 5.4], [106, -6, 5.4]].forEach((p, i) => { palm(near, 200 + i * 7, p[0], p[1], p[2]); near.tube(p[0], 0, p[1], .62, .55, .32, '#c79c69', { n: 10 }); });
    near.tube(2.6, 0, -2.4, .17, .15, .62, '#b8442c', { n: 12 }); near.add(new THREE.SphereGeometry(.17, 12, 8), '#b8442c', 2.6, .64, -2.4); near.tube(2.6, .4, -2.4, .22, .22, .07, '#8c3322', { n: 12 }); near.add(new THREE.CylinderGeometry(.08, .08, .5, 10).rotateX(Math.PI / 2), '#8c3322', 2.6, .42, -2.4); near.tube(2.6, 0, -2.4, .24, .24, .06, '#8c3322', { n: 12 });
    [[3.4, -1.6], [13.4, -1.7], [62.6, 1.9], [77.2, 2.3]].forEach(c => { near.tube(c[0], .04, c[1], .17, .03, .55, '#e0662b', { n: 12 }); near.tube(c[0], .24, c[1], .125, .095, .11, '#fff8ea', { n: 12 }); near.box(c[0], .02, c[1], .42, .04, .42, '#c4501f'); });
    steps(near, 0);

    /* The incident workflow, on the hoarding around a building site */
    const flow = [['Raise and report', 'Safety Officer'], ['Verify the observation', 'Line Manager'], ['Corrective action', 'Responsible Person'], ['Review and approve', 'Line Manager, Manager, HOD']];
    flow.forEach((s, i) => {
      const x = 5.3 + i * 2.14, z = -2.5;
      near.box(x, 1.35, z, 2.1, 2.7, .1, '#1f8a93'); near.box(x + 1.07, 1.4, z, .1, 2.84, .16, '#176c75'); near.box(x, 2.72, z, 2.14, .08, .16, '#7cc3bf');
      set.add(at(label(2.08, .34, d => { d.fill('#e3b65b', 0, 0, d.w, d.h); for (let k = -1; k < 7; k++) { d.g.fillStyle = '#1f2f3b'; d.g.beginPath(); [[k * .36, .34], [k * .36 + .18, .34], [k * .36 + .4, 0], [k * .36 + .22, 0]].forEach((p, n) => d.g[n ? 'lineTo' : 'moveTo'](p[0] * d.k, p[1] * d.k)); d.g.fill(); } }), x, .2, z + .056));
      set.add(at(label(1.86, .95, d => { d.fill('#fff8ea', 0, 0, d.w, d.h); d.t(s[0], .1, .4, .235, '#1f2f3b'); d.t(s[1], .1, .72, .185, '#4a5a64'); }, { k: 260 }), x - .02, 1.95, z + .06));
      const st = new THREE.Group(); const disc = new THREE.Mesh(new THREE.CylinderGeometry(.21, .21, .07, 28).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#3f8a58' })); disc.castShadow = true;
      const tick = label(.36, .36, d => d.stroke('#fff8ea', .05, [[.08, .19], [.155, .265], [.285, .1]]), { clear: true, k: 300 }); tick.position.z = .04; st.add(disc, tick); st.position.set(x + .76, 1.42, z + .1); set.add(st);
      answer(x - .3, k => { st.scale.setScalar(Math.max(.001, k < 1 ? k * (1 + .5 * Math.sin(k * Math.PI)) : 1)); st.rotation.z = (1 - k) * -1.2; });
    });
    near.slab(4.2, 4.3, 0, 2.7, -7.6, -2.5, '#1f8a93');
    for (let f = 0; f < 4; f++) { const y = f * 2.7; if (f) near.slab(4.8, 12.4, y, y + .22, -7.6, -3.4, '#c8c2b4'); if (f < 3) for (let i = 0; i < 4; i++) [-7.3, -3.7].forEach(z => near.box(5.1 + i * 2.35, y + 1.35, z, .28, 2.7, .28, '#b7b0a1')); }
    for (let x = 5; x < 12.6; x += 1.9) near.rod([x, 2.7, -3.1], [x, 9.4, -3.1], .035, '#8b979b'); [4.2, 5.6, 7, 8.4, 9.3].forEach(y => near.rod([4.8, y, -3.1], [12.6, y, -3.1], .03, '#8b979b')); [4.1, 6.9].forEach(y => near.box(8.7, y, -3.1, 7.7, .06, .5, '#a07650'));
    { const cx = 13.6, cz = -6.2, H = 19, o = '#dd962c'; for (let y = 0; y < H; y += 1.3) [[-.45, -.45, .45, -.45], [.45, -.45, .45, .45], [.45, .45, -.45, .45], [-.45, .45, -.45, -.45]].forEach(e => { near.rod([cx + e[0], y, cz + e[1]], [cx + e[2], y + 1.3, cz + e[3]], .04, o); near.rod([cx + e[0], y, cz + e[1]], [cx + e[0], y + 1.3, cz + e[1]], .07, o); });
      near.box(cx + .2, H + .5, cz, 1.3, 1.2, 1.1, '#f4ead2'); near.rod([cx - 6, H + 1.2, cz], [cx + 15, H + 1.2, cz], .12, o); near.rod([cx, H + 3.4, cz], [cx + 13, H + 1.3, cz], .05, o); near.rod([cx, H + 3.4, cz], [cx - 5.6, H + 1.3, cz], .05, o); near.rod([cx, H, cz], [cx, H + 3.5, cz], .12, o); for (let i = 0; i < 16; i++) near.rod([cx - 1 + i, H + 1.2, cz], [cx - .5 + i, H + 1.75, cz], .04, o); near.rod([cx - 1, H + 1.75, cz], [cx + 14.5, H + 1.75, cz], .06, o); near.box(cx - 5.2, H + .6, cz, 1.5, 1.3, .8, '#7c8a94'); near.rod([cx + 9, H + 1.2, cz], [cx + 9, 11.4, cz], .025, '#34424f'); near.box(cx + 9, 11.1, cz, 2.6, .5, .5, '#a07650'); }

    /* eConnect as a building: one lit window per module */
    const mods = [['Incidents', 'HSE'], ['Observations', 'HSE'], ['ESL and DCD', 'Engineering'], ['Shop drawings', 'Engineering'], ['Item delivery', 'ERP, e-signatures'], ['Notifications', 'Firebase'], ['Fire alarms', 'SignalR, IoT'], ['HR self-service', 'People'], ['Chemical logs', 'Safety']];
    const bx = 21.6, bz = -4.2, bw = 7.9;
    near.box(bx, 3.35, bz - 1.9, bw, 6.7, 3.8, '#e6cda4'); near.box(bx, 6.8, bz - 1.9, bw + .5, .22, 4.3, '#fff8ea'); near.box(bx, 6.62, bz - 1.9, bw + .3, .16, 4.1, '#c79c69'); near.box(bx, 1.86, bz + .06, bw + .1, .1, .22, '#c79c69');
    for (let i = 0; i < 4; i++) near.box(bx - bw / 2 + .12 + i * (bw - .24) / 3, 4.2, bz + .06, .16, 4.8, .2, '#d2b182');
    near.box(bx, .9, bz + .02, 1.5, 1.8, .14, '#6b4a33'); [-2.6, 2.6].forEach(k => near.box(bx + k, .95, bz + .02, 1.9, 1.2, .14, '#24404f')); near.box(bx, 2.1, bz + .5, 2.2, .08, 1.1, '#b8442c');
    mods.forEach((m, i) => {
      const x = bx + (i % 3 - 1) * 2.55, y = 5.72 - Math.floor(i / 3) * 1.5;
      near.box(x, y, bz + .02, 2.24, 1.2, .1, '#24404f'); near.box(x, y - .68, bz + .1, 2.4, .1, .26, '#c79c69');
      const w = label(2.16, 1.12, d => { d.fill('#ffe2a0', 0, 0, d.w, d.h); d.fill('#ffeec4', 0, 0, d.w, .12); d.t(m[0], .12, .58, .35, '#1f2f3b'); d.t(m[1], .12, .92, .25, '#7a4a2c'); }, { glow: true, k: 230 }); at(w, x, y, bz + .085); set.add(w);
      answer(13.6 + i * .78, k => { w.material.opacity = k; w.visible = k > .01; }, 9);
    });

    /* Numbers on a petrol-station price pylon */
    const pyl = new THREE.Group(); pyl.position.set(30.8, 0, -2.7); pyl.rotation.y = -.12; set.add(pyl);
    const pb = new Bag(); pb.box(0, 2.5, -.2, 3.4, 5, .36, '#fff8ea'); pb.box(0, .1, -.2, 3.8, .2, .8, '#c9bfa8'); pb.box(0, 5.06, -.2, 3.5, .14, .46, '#8c3322'); pyl.add(pb.mesh(paint(), true));
    let shown = 0;
    const big = label(3.2, 1.66, d => { d.fill('#b8442c', 0, 0, d.w, d.h); d.t(shown + '+', .14, 1.24, 1.14, '#fff8ea', TITLE); d.t('production', d.w - .12, .76, .32, '#fff8ea', SIGN, 'right'); d.t('APIs', d.w - .12, 1.1, .32, '#fff8ea', SIGN, 'right'); }); at(big, 0, 4.08, -.005); pyl.add(big);
    answer(25.2, k => { const n = Math.round(88 * k); if (n !== shown) { shown = n; big.redraw(); } }, 1.6);
    [['8+', 'business modules', ''], ['350 ms', 'approx. to create an', 'incident with 4 to 7 files'], ['1+ year', 'at NAFFCO, 2+ years', 'in production overall']].forEach((q, i) => pyl.add(at(label(3.2, .88, d => { d.fill('#1d4d60', 0, 0, d.w, d.h); d.t(q[0], .13, .61, .46, '#ffe2a0'); d.t(q[1], 1.5, q[2] ? .4 : .53, .2, '#fff8ea'); d.t(q[2], 1.5, .66, .2, '#fff8ea'); }, { k: 200 }), 0, 2.72 - i * .96, -.005)));

    /* Design drawings on the site cabin */
    near.box(44.2, 1.75, -4.4, 9.2, 3.1, 2.4, '#f4ead2'); near.box(44.2, 3.36, -4.4, 9.4, .16, 2.6, '#b8442c'); for (let i = 0; i < 24; i++) near.box(39.75 + i * .39, 1.8, -3.19, .05, 2.9, .04, '#e0d3b6'); [40.5, 44.2, 47.9].forEach(x => near.box(x, .1, -4.4, .6, .22, 2, '#56636d'));
    [['Low-level design', 'Modules, data model,', 'roles, approval rules', [[[0, 0], [.5, 0], [.5, .3], [0, .3]], [[.9, 0], [1.4, 0], [1.4, .3], [.9, .3]], [[.45, .65], [.95, .65], [.95, .95], [.45, .95]]], [[[.25, .3], [.25, .48], [1.15, .48], [1.15, .3]], [[.7, .48], [.7, .65]]]],
      ['Incident use cases', 'Several victims and', 'witnesses per report', [], 'people'],
      ['Near-miss spec', 'Routing by location,', 'roles, ownership', [[[0, .3], [.4, .3], [.4, .65], [0, .65]], [[.55, .3], [.95, .3], [.95, .65], [.55, .65]], [[1.1, .3], [1.5, .3], [1.5, .65], [1.1, .65]]], [[[.4, .47], [.55, .47]], [[.95, .47], [1.1, .47]]]]]
      .forEach((s, i) => {
        const x = 41.3 + i * 2.9, piv = new THREE.Group(); piv.position.set(x, 3.1, -3.1); piv.rotation.z = [.02, -.015, .012][i]; set.add(piv);
        const m = label(2.4, 2.6, d => {
          d.fill('#2a5fa3', 0, 0, d.w, d.h); for (let k = 1; k < 12; k++) { d.fill('rgba(255,255,255,.07)', k * .2, 0, .008, d.h); d.fill('rgba(255,255,255,.07)', 0, k * .215, d.w, .008); }
          d.stroke('#a9c8ea', .014, [[.08, .08], [d.w - .08, .08], [d.w - .08, d.h - .08], [.08, d.h - .08]], true); d.t(s[0], .2, .46, .33, '#fff8ea'); d.t(s[1], .2, .78, .225, '#d5e4f5'); d.t(s[2], .2, 1.04, .225, '#d5e4f5');
          const o = p => p.map(q => [q[0] + .45, q[1] + 1.32]);
          if (s[4] === 'people') for (let k = 0; k < 3; k++) { const cx = .62 + k * .58; const c = []; for (let a = 0; a <= 20; a++) c.push([cx + Math.cos(a / 20 * TAU) * .13, 1.5 + Math.sin(a / 20 * TAU) * .13]); d.stroke('#fff8ea', .026, c); const q = []; for (let a = 0; a <= 12; a++) q.push([cx - Math.cos(a / 12 * Math.PI) * .22, 2.15 - Math.sin(a / 12 * Math.PI) * .42]); d.stroke('#fff8ea', .026, q); }
          else { s[3].forEach(p => d.stroke('#fff8ea', .026, o(p), true)); s[4].forEach(p => d.stroke('#fff8ea', .02, o(p))); }
        }, { k: 220 });
        m.geometry.translate(0, -1.3, 0); m.castShadow = true; piv.add(m); const pin = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2.45, 10).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#b98b56' })); pin.castShadow = true; piv.add(pin);
        answer(39 + i * 1.7, k => { m.scale.y = Math.max(.02, smooth(k)); }, 2.6);
      });

    /* Near-miss routing on overhead road signs */
    [['Anyone reports it', 'Any eConnect user or', 'HSE Safety Officer'], ['Assistant Manager', 'Matched to the', 'location’s category'], ['Safety Officer', 'Assigned to', 'follow it up']].forEach((g, i) => {
      const x = 55.4 + i * 3.55, y = [5.1, 4.6, 3.95][i], H = 1.34, W = 3.5;
      [-2.5, 2.35].forEach(z => near.tube(x, 0, z, .1, .09, y + .75, '#8b979b', { n: 10 })); [y - .45, y + .45].forEach(k => near.rod([x, k, -2.6], [x, k, 2.45], .06, '#8b979b'));
      near.box(x - .12, y, .5, .08, H, W, '#23663c');
      set.add(at(label(W, H, d => { d.fill('#2c7a4b', 0, 0, d.w, d.h); d.stroke('#fff8ea', .035, [[.08, .08], [d.w - .08, .08], [d.w - .08, d.h - .08], [.08, d.h - .08]], true); d.t(g[0], .22, .5, .4, '#fff8ea'); d.t(g[1], .22, .83, .28, '#fff8ea'); d.t(g[2], .22, 1.13, .28, '#fff8ea'); d.stroke('#ffe2a0', .06, [[3.08, 1.06], [3.08, .46]]); d.stroke('#ffe2a0', .06, [[2.9, .65], [3.08, .45], [3.26, .65]]); }, { k: 230 }), x - .165, y, .5, -Math.PI / 2));
    });

    /* The bench by the creek */
    const B = M.BENCH_X;
    [-.95, .95].forEach(k => { near.box(B + k, .22, .33, .07, .44, .5, '#34424f'); near.box(B + k, .425, .33, .09, .03, .56, '#34424f'); });
    for (let i = 0; i < 4; i++) near.box(B, .455, .12 + i * .135, 2.3, .045, .115, '#b87a48');
    near.tube(B + .62, .48, .3, .05, .062, .12, '#fff8ea', { n: 16 }); near.add(new THREE.TorusGeometry(.035, .011, 6, 12), '#fff8ea', B + .69, .545, .3);
    const lamp = [[B - 2.5, -1.5], [B - 6.5, -7.6], [B + 12, -7.6], [48, -7.6], [28, -7.6], [B + 21, -1.5]];
    lamp.forEach(([x, z]) => { near.tube(x, 0, z, .09, .05, 3.5, '#34424f', { n: 8 }); near.tube(x, 0, z, .17, .13, .3, '#34424f', { n: 10 }); near.add(new THREE.ConeGeometry(.42, .3, 14, 1, true), '#34424f', x, 3.72, z); });
    set.add(near.mesh(paint({ side: THREE.DoubleSide }), true));
    const bulbs = new Bag(); lamp.forEach(([x, z]) => bulbs.add(new THREE.SphereGeometry(.15, 12, 10), '#ffe9b8', x, 3.58, z)); set.add(bulbs.mesh(glow));
    const steam = [0, 1, 2].map(() => { const s = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff8ea', transparent: true, opacity: 0, depthWrite: false })); set.add(s); return s; });

    const gulls = birds(set, 9, '#fdf8ec', 30, 9, -26, .55), gulls2 = birds(set, 6, '#fdf8ec', 74, 8, -24, .5);
    set.userData = { creek, glow, strata, answers, lampAt: new THREE.Vector3(B - 2.5, 3.4, -1.5), P0, P1, move: t => { gulls(t); gulls2(t);
      abras.forEach(k => { const x = k.x + k.v * ((t * .7) % 60) + Math.sin(t * .1) * 2, y = Math.sin(t + k.x) * .035; k.s.position.x = k.m.position.x = x; k.s.position.y = -1 + y; k.m.position.y = -1 - y; });
      steam.forEach((s, i) => { const k = (t * .35 + i / 3) % 1; s.position.set(B + .62 + Math.sin(k * 5 + i) * .03, .62 + k * .32, .3); s.scale.setScalar(.35 + k * .6); s.material.opacity = Math.sin(k * Math.PI) * .22; });
    } };
    return set;
  }

  function clouds(scene) {
    const g = new THREE.Group(); scene.add(g);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#8fa6ad', emissiveIntensity: .35 });
    const shapes = [11, 23, 37].map(s => cloudShape(rng(s)).mesh(mat).geometry), r = rng(99);
    const sea = new THREE.Group(), high = new THREE.Group(); g.add(sea, high);
    const o = new THREE.Object3D();
    const fill = (parent, n, place) => shapes.forEach((geo, k) => { const m = new THREE.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) { place(o, i, k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.frustumCulled = false; parent.add(m); });
    fill(sea, 95, q => { q.position.set((r() - .5) * 560, -11 - r() * 5, -190 + r() * 250); if (Math.abs(q.position.z) < 9) q.position.y -= 4; q.scale.set(2.4 + r() * 2, 1.3 + r() * 1.2, 2.2 + r() * 2); q.rotation.y = r() * 6; });
    fill(high, 7, (q, i) => { q.position.set(-170 + i * 62 + r() * 40, 52 + r() * 34, -190 - r() * 60); q.scale.setScalar(2.2 + r() * 1.8); q.rotation.y = (r() - .5) * .6; });
    return { g, sea, high, mat };
  }

  function build(scene, fog) {
    const kash = kashmir(scene, fog);
    const kb = new Bag(); steps(kb, M.DOOR_X); kash.add(kb.mesh(paint(), true));
    const set = { sky: sky(scene), kashmir: kash, dubai: dubai(scene, fog), plane: plane(scene), clouds: clouds(scene), redraw: () => labels.forEach(l => l.redraw()) };
    return set;
  }
  window.Scenes = { build };
})();
