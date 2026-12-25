/*
  The places: the lake shore in Srinagar, the aircraft, and the waterfront in Dubai.
  Distances are metres: x along his path, y up, z towards the viewer. film-map.js decides where he walks.
*/
(function () {
  'use strict';
  const K = window.Kit, T3 = window.THREE, M = window.FilmMap, TAU = Math.PI * 2;
  const { Kit, label, at, rng, lerp, clamp, smooth, SIGN, TITLE } = K;

  function surfaces(tex) {
    const s = (n, o) => K.surface(tex, n, o);
    return {
      stone: s('stone', {}), 'stone:wet': s('stone', { wet: .5, puddles: .1 }), wood: s('wood', {}), 'wood:old': s('wood', { color: '#a89c8e', rough: 1.15 }), 'wood:lac': s('wood', { rough: .55, color: '#c9a184' }),
      concrete: s('concrete', {}), plaster: s('plaster', {}), steel: s('steel', { rough: .95 }), 'steel:bare': s('steel', { metal: .85, rough: .75 }), bark: s('bark', { bump: 1.2 }), rock: s('rock', {}),
      paving: s('paving', { wet: .85, puddles: .52, color: '#9b948c' }), asphalt: s('asphalt', { wet: .8, puddles: .50, color: '#8d8d90' }), kerb: s('concrete', { wet: .6, puddles: .1 }), 'asphalt:dry': s('asphalt', { wet: .35, puddles: .34 }),
      skin: new T3.MeshPhysicalMaterial({ color: '#fff', roughness: .36, metalness: 0, clearcoat: .6, clearcoatRoughness: .15, vertexColors: true }),
      chrome: new T3.MeshStandardMaterial({ color: '#c8ccd0', metalness: 1, roughness: .18, vertexColors: true }), black: new T3.MeshStandardMaterial({ color: '#fff', roughness: .5, vertexColors: true }), rubber: new T3.MeshStandardMaterial({ color: '#15161a', roughness: .85, vertexColors: true }),
      pane: new T3.MeshStandardMaterial({ color: '#9fb4bd', metalness: 0, roughness: .04, vertexColors: true, transparent: true, opacity: .13, depthWrite: false, envMapIntensity: 2 }), glass: new T3.MeshStandardMaterial({ color: '#0a0f13', metalness: .2, roughness: .05, vertexColors: true, envMapIntensity: 1.4 }), light: new T3.MeshBasicMaterial({ vertexColors: true }), lines: new T3.MeshStandardMaterial({ color: '#fff', roughness: .5, vertexColors: true })
    };
  }
  TILES();
  function TILES() { Object.assign(K.TILE, { kerb: 3, black: 1, rubber: 1, chrome: 1, glass: 1, pane: 1, light: 1, lines: 1 }); }
  const hot = (hex, k) => { const c = new T3.Color(hex).multiplyScalar(k); return c; };

  function hull(len, wide, high, rise) {                // boat body, pointed at both ends
    const g = new T3.BoxGeometry(len, high, wide, 28, 3, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getX(i) / (len / 2), k = Math.pow(Math.max(0, 1 - t * t), .55), y = clamp((p.getY(i) + high / 2) / high, 0, 1); p.setZ(i, p.getZ(i) * k * (.55 + .45 * Math.sqrt(y))); p.setY(i, p.getY(i) + rise * Math.pow(Math.abs(t), 3)); }
    g.computeVertexNormals(); return g;
  }

  /* ================================================= Kashmir ================================================= */
  function kashmir(scene, tex, mats, q) {
    const set = new T3.Group(); scene.add(set); const near = new Kit(), r = rng(41), hide = [];
    const shore = x => -9.6 + Math.sin(x * .21) * .7 + Math.sin(x * .57 + 1) * .3, bank = (x, z) => { const d = z - shore(x); return d < 0 ? Math.max(-1.6, d * .42) : 0; };

    /* One ground: grass, a worn gravel path, a pebble shore and the apron, blended by where you stand */
    const pathZ = x => clamp(8 - x, 0, 6) / 6 * Math.sin(x * .33) * .16;
    {
      const x0 = -70, x1 = 150, z0 = -14, z1 = 46, nx = q.low ? 220 : 440, nz = q.low ? 70 : 130, p = [], uv = [], ix = [];
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx), t = j / nz, z = z0 + (z1 - z0) * t * t * .75 + (z1 - z0) * .25 * t; const off = smooth((Math.abs(z) - 1.7) / 7); const y = bank(x, z) + (x < 19 || z > 3 ? off * (Math.sin(x * .5 + z * .3) * .10 + Math.sin(x * .17 - z * .23) * .22 + (z > 4 ? (z - 4) * .02 : 0)) : 0); p.push(x, y, z); uv.push(x / 2.6, z / 2.6); }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; ix.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
      const m = new T3.MeshStandardMaterial({ map: tex.rock_c, normalMap: tex.rock_n });
      const u = { grassC: { value: tex.grass_c }, grassN: { value: tex.grass_n }, tarC: { value: tex.asphalt_c }, tarN: { value: tex.asphalt_n } };
      m.onBeforeCompile = s => {
        K.withAir(s); Object.assign(s.uniforms, u);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D grassC,grassN,tarC,tarN,mirror; uniform mat4 mirrorM; uniform float mirrorOn; float pool=0.; vec3 nq; float damp_=0.;' + K.NOISE)
          .replace('#include <map_fragment>', `
            { float n=fbm(vW.xz*.9), n2=fbm(vW.xz*3.7+4.); float az=vW.z-clamp((8.-vW.x)/6.,0.,1.)*sin(vW.x*.33)*.16;
              float path=1.-smoothstep(1.05,1.75,abs(az)+(n-.5)*1.3+(n2-.5)*.5); float sh=-9.6+sin(vW.x*.21)*.7+sin(vW.x*.57+1.)*.3; float beach=1.-smoothstep(.5,2.2,vW.z-sh+(n-.5)*2.);
              float apron=smoothstep(17.,17.6,vW.x+(n-.5)*.7)*step(vW.z,2.6+(n2-.5)*.25); path=max(path*step(vW.x,40.),beach);
              vec3 g=texture2D(grassC,vMapUv).rgb, gq=texture2D(grassN,vMapUv).xyz; float gl=dot(g,vec3(.3,.6,.1)); g=mix(vec3(gl)*vec3(.98,.80,.42),g*vec3(.95,.72,.55),.28)*1.05; g*=.55+.9*n; g=mix(g,vec3(.17,.10,.05)*(.6+gl*2.),smoothstep(.55,.8,n2)*.5);
              vec3 k=texture2D(map,vMapUv).rgb, kq=texture2D(normalMap,vMapUv).xyz; k*=vec3(.52,.47,.42)*(.65+.6*n); vec3 a=texture2D(tarC,vMapUv*.78).rgb*.62, aq=texture2D(tarN,vMapUv*.78).xyz;
              float kt=clamp((path-.5)*3.+.5+(kq.z-.6),0.,1.); vec3 c=mix(g,k,kt); nq=mix(gq,kq,kt); c=mix(c,a,apron); nq=mix(nq,aq,apron);
              float line=apron*(step(abs(vW.z+6.5),.09)+step(abs(vW.z+2.55),.05))*step(.35,n2+.25); c=mix(c,vec3(.62,.50,.16),line*.8);
              damp_=max(kt,apron)*.75; pool=smoothstep(.60,.70,fbm(vW.xz*vec2(.5,.8)+9.)+.05*apron)*max(path*step(beach,.2),apron); pool=max(pool,(1.-smoothstep(.0,.35,vW.y+.42))*.6);
              diffuseColor.rgb=c*mix(1.,.55,max(damp_*.6,pool)); }`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(clamp(nq.z*mix(1.25,.72,damp_),.05,1.),.06,pool);')
          .replace('#include <normal_fragment_maps>', '{ vec2 t=(nq.xy*2.-1.)*(1.-pool*.95); normal=normalize(tbn*vec3(t,1.)); }')
          .replace('#include <opaque_fragment>', `if(mirrorOn>.5&&pool>.01){ vec3 V=normalize(cameraPosition-vW), Nw=normalize(normal*mat3(viewMatrix)); vec4 q=mirrorM*vec4(vW,1.); float F=.03+.97*pow(1.-clamp(dot(V,Nw),0.,1.),5.); outgoingLight=outgoingLight-totalSpecular*pool*.8+textureLod(mirror,q.xy/q.w+Nw.xz*.05,1.2).rgb*F*pool; }\n#include <opaque_fragment>`);
      };
      const o = new T3.Mesh(g, m); o.receiveShadow = true; set.add(o);
    }
    const lake = K.water(tex, -5000, 5000, -7000, -7.5, -.4, { deep: '#0b1f26', chop: .085 }); set.add(lake); hide.push(lake);

    /* Trees: chinars in October colour, and poplars along the water */
    const ends = [], pop = []; const big = (x, z, s) => ends.push(...K.grow(near, r, x, z, { high: 7.6 * s, thick: .44 * s, levels: 3, split: 2, bend: .20, rise: 2.4, bare: .26, lift: 1.05, short: .50 }));
    [[-13.4, -5.8, 1.1], [10.4, -7.6, .8], [-30, 9, 1.2], [-29, -6.5, 1.1], [13.6, 9.6, 1.05], [34, 8.6, 1.1], [1.5, 15.5, 1]].slice(0, q.low ? 5 : 7).forEach(t => big(...t));
    [[-10, -8.4], [-18.4, -8.8], [-20.5, -8.2], [-26, -8.6], [-28.6, -8.8], [-39, -8.4], [44, -11.5], [47, -12], [50.6, -11.6], [54, -12], [58, -11.8], [64, -12], [39, 10], [46, 12]].forEach(([x, z]) => pop.push(...K.grow(near, r, x, z, { high: 9.5 + r() * 3, thick: .17, levels: 1, split: 2, bend: .05, rise: 6, bare: .1, lift: 2.6, short: .17 })));
    const leafy = (g, o) => { const m = new T3.Mesh(g, K.foliage(tex.leaves, o)); m.castShadow = true; m.receiveShadow = true; set.add(m); return m; };
    leafy(K.crown(ends, r, { size: q.low ? 1.95 : 1.45, per: q.low ? 1 : 4, wide: 5.2, cols: ['#ffffff', '#ffe2b8', '#ffd08a', '#e6b07a', '#e9f0b4', '#c9d48c'], hang: .1 }), { sway: .035, glow: .9 });
    leafy(K.crown(pop, r, { size: q.low ? 1.35 : 1.15, per: q.low ? 2 : 3, wide: 3.4, cols: ['#fff2a0', '#f4e08a', '#fffbc0', '#d9e08a'], hang: -.6 }), { sway: .05, glow: .8 });

    /* Grass by the path, and fallen leaves */
    const tuft = (() => { const g = new T3.BufferGeometry(), p = [], n = [], u = [], c = [], ix = []; for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI, x = Math.cos(a) * .5, z = Math.sin(a) * .5, s = p.length / 3; p.push(-x, 0, -z, x, 0, z, x, 1, z, -x, 1, -z); for (let i = 0; i < 4; i++) { n.push(0, 1, 0); c.push(1, 1, 1); } u.push(0, .01, 1, .01, 1, 1, 0, 1); ix.push(s, s + 1, s + 2, s, s + 2, s + 3); } g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T3.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g; })();
    {
      const N = q.low ? 900 : 4200, m = new T3.InstancedMesh(tuft, K.foliage(tex.tuft, { sway: .05, glow: .5, cut: .35, root: true }), N), o = new T3.Object3D(), c = new T3.Color(); let n = 0;
      for (let t = 0; n < N && t < N * 6; t++) { const x = -22 + r() * 62, side = r() < .55 ? -1 : 1, z = side < 0 ? lerp(-1.5, shore(x) + .9, Math.pow(r(), 1.2)) : 1.5 + Math.pow(r(), 1.5) * 11; if (x > 16.6 && z < 3) continue; const d = Math.abs(z); if (d < 1.9 && r() < .55) continue; const h = (.16 + r() * .26) * (d < 2.4 ? .7 : 1.15) * (z < shore(x) + 2 ? 1.7 : 1); o.position.set(x, bank(x, z) - .02 + (z > 4 ? (z - 4) * .02 : 0), z); o.scale.set(.5 + r() * .5, h, .5 + r() * .5); o.rotation.y = r() * TAU; o.updateMatrix(); m.setMatrixAt(n, o.matrix); m.setColorAt(n, c.setHSL(.11 + r() * .05, .42, .52 + r() * .3)); n++; }
      m.count = n; m.receiveShadow = true; m.layers.set(1); m.frustumCulled = false; set.add(m);
    }
    const leafCard = (() => { const g = new T3.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, .5 + u.getX(i) * .5); g.setAttribute('color', new T3.Float32BufferAttribute(new Float32Array(12).fill(1), 3)); return g; })();
    {
      const N = q.low ? 90 : 240, m = new T3.InstancedMesh(leafCard, K.foliage(tex.leaves, { sway: 0, glow: 0 }), N), o = new T3.Object3D(), c = new T3.Color();
      for (let i = 0; i < N; i++) { const base = [[-13.4, -5.8], [10.4, -7.6], [-4, -3], [13.6, 9.6]][i % 4], a = r() * TAU, d = Math.sqrt(r()) * 7; let x = base[0] + Math.cos(a) * d, z = base[1] + Math.sin(a) * d; if (z < shore(x) + .4) z = shore(x) + .4 + r() * 4; o.position.set(x, .02 + r() * .015 + (z > 4 ? (z - 4) * .02 : 0), z); o.rotation.set((r() - .5) * .06, r() * TAU, (r() - .5) * .06); o.scale.setScalar(.55 + r() * .6); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setScalar(.4 + r() * .5)); }
      m.receiveShadow = true; m.layers.set(1); set.add(m);
    }
    // Leaves in the air
    const single = new T3.PlaneGeometry(.17, .17); single.setAttribute('color', new T3.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
    const fall = new T3.InstancedMesh(single, K.foliage(tex.leaf, { sway: 0, glow: .8, cut: .4 }), 46), fo = new T3.Object3D(), drop = Array.from({ length: 46 }, () => [-16 + r() * 34, r(), -8 + r() * 13, .035 + r() * .03, r() * 6]); fall.frustumCulled = false; fall.layers.set(1); set.add(fall);

    /* The university gate: dressed stone, a carved deodar beam, a tiled roof */
    for (const z of [-2.05, 2.05]) { near.box('stone', 5, 1.55, z, .78, 3.1, .78, '#d9cdbd', { edge: .03 }); near.box('concrete', 5, .16, z, 1.02, .34, 1.02, '#b9a78e', { edge: .03 }); near.box('concrete', 5, 3.1, z, .98, .18, .98, '#cbb99d', { edge: .03 }); near.box('concrete', 5, 2.86, z, .88, .10, .88, '#cbb99d'); }
    for (const [w, a] of [[9, -6.95], [14, 9.4]]) { near.box('stone', 5, .62, a, .5, 1.24, w === 9 ? 8.8 : 13.9, '#c9beae', { edge: .02 }); near.box('concrete', 5, 1.29, a, .62, .12, w === 9 ? 8.9 : 14, '#b9a78e'); }
    near.box('wood:lac', 5, 3.32, 0, .5, .26, 5.3, '#a9795a', { turn: true }); near.box('wood:lac', 5, 3.86, 0, .34, .92, 4.75, '#8d6044', { turn: true }); near.box('wood:lac', 5, 4.42, 0, .52, .2, 5.3, '#a9795a', { turn: true });
    for (let i = 0; i < 24; i++) near.box('wood:lac', 5, 4.60, -2.6 + i * .226, .74, .12, .09, '#8d6044');
    for (const s of [-1, 1]) { const m = new T3.Matrix4().makeRotationZ(-s * .56); near.box('stone', 5 + s * .44, 4.93, 0, 1.12, .07, 5.9, '#7d5a4c', { m, local: true }); } near.box('wood:lac', 5, 5.24, 0, .12, .10, 6, '#6d4a36');
    const gate = d => { d.fill('#e9dfc9', 0, 0, d.w, d.h); d.stroke('#6b2f20', .025, [[.05, .05], [d.w - .05, .05], [d.w - .05, d.h - .05], [.05, d.h - .05]], true); d.t('Central University of Kashmir', d.w / 2, .44, .39, '#1b2630', SIGN, 'center'); d.t('Management, 2022', d.w / 2, .73, .27, '#8f3020', SIGN, 'center'); d.grit(1); };
    set.add(at(label(4.5, .84, gate, { rough: .5 }), 5.176, 3.86, 0, Math.PI / 2), at(label(4.5, .84, gate, { rough: .5 }), 4.824, 3.86, 0, -Math.PI / 2));
    for (const z of [-2.05, 2.05]) { near.box('black', 4.55, 2.35, z, .16, .30, .16, '#15130f'); near.box('light', 4.55, 2.34, z, .11, .2, .11, hot('#ffb765', 3.2)); }

    /* The booking flow on village signposts */
    ['Discover', 'Schedule', 'Pay', 'Confirm', 'Fulfil'].forEach((s, i) => {
      const x = 13.2 + i * 2.05, z = -1.95, tilt = (i % 2 ? 1 : -1) * .03, tm = new T3.Matrix4().makeRotationZ(tilt); near.box('wood:old', x, 1.08, z, .12, 2.24, .12, '#b7a690', { edge: .015 }); near.box('stone', x, .05, z, .42, .18, .42, '#b9ad9d', { edge: .04 });
      near.box('wood:old', x - .02, 1.92, z + .095, 1.72, .56, .06, '#8fa3a2', { edge: .015, turn: true, m: tm, local: true });
      const m = label(1.6, .47, d => { d.fill('#1d4a50', 0, 0, d.w, d.h); d.t(s, d.w / 2, .355, .38, '#f3ead6', SIGN, 'center'); d.grit(i + 3); for (let k = 0; k < 3; k++) d.fill('rgba(20,10,0,.28)', 0, .15 + k * .155, d.w, .008); }, { k: 240, rough: .75 }); at(m, x - .02, 1.92, z + .1285); m.rotation.z = tilt; m.castShadow = false; set.add(m);
    });
    // A jetty, a wall along the shore, rocks
    for (let i = 0; i < 15; i++) near.box('wood:old', -7.2, .06 - i * .004, -8.2 - i * .3, 1.7, .05, .27, i % 3 ? '#b9ad9d' : '#9d9184', { edge: .008 }); for (let i = 0; i < 4; i++) for (const k of [-.8, .8]) near.tube('wood:old', [-7.2 + k, -1.6, -8.6 - i * 1.3], [-7.2 + k, .55, -8.6 - i * 1.3], .075, .07, '#8d8274');
    const boulder = new T3.SphereGeometry(1, 14, 10); { const p = boulder.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .14 * Math.sin(x * 4 + z * 3) + .10 * Math.sin(y * 6 + x * 2); p.setXYZ(i, x * k, y * k, z * k); } boulder.computeVertexNormals(); }
    for (let i = 0; i < 64; i++) { const x = -34 + r() * 78, z = shore(x) - .5 + r() * 1.3, s = .10 + Math.pow(r(), 3) * .55; near.add('rock', boulder, ['#8b857c', '#6f6a63', '#a39a8c'][i % 3], x, bank(x, z) + s * .15, z, { s: [s * 1.3, s * .8, s], r: [0, r() * 6, 0], uv: [s * 2, s * 1.4] }); }
    airfield(near, mats, r);
    near.build(mats, set);

    /* Houseboats out in the mist, shikaras tied up near the shore */
    const boats = new Kit(), lit = new Kit();
    for (let i = 0; i < 6; i++) {
      const x = -40 + i * 17 + r() * 3, z = -37 - r() * 8; boats.add('wood', hull(17, 4.4, 1.0, .5), '#a08874', x, -.05, z, { uv: [6, .5] }); boats.box('wood:lac', x, 1.75, z, 13.2, 2.5, 3.8, '#c79c78', { turn: true }); boats.box('wood', x, 3.1, z, 14.6, .16, 4.8, '#8a735f'); boats.box('wood', x, 3.3, z, 13.4, .3, 4.2, '#a08874');
      for (const zz of [z + 2.2]) { for (let k = 0; k < 40; k++) boats.box('wood:lac', x - 7.1 + k * .364, 2.96, zz + .12, .26, .2, .03, '#d9b48e'); for (const dx of [-7.1, -5.9, 5.9, 7.1]) boats.box('wood:lac', x + dx, 1.8, zz, .12, 2.5, .12, '#d9b48e'); boats.box('wood:lac', x - 6.5, 1.0, zz, 1.3, .08, .08, '#d9b48e'); boats.box('wood:lac', x + 6.5, 1.0, zz, 1.3, .08, .08, '#d9b48e'); }
      for (let k = 0; k < 7; k++) { const wx = x - 4.8 + k * 1.6; boats.box('wood:lac', wx, 1.85, z + 1.92, 1.02, 1.42, .1, '#7d5a44'); lit.box('light', wx, 1.85, z + 1.975, .78, 1.16, .01, hot(k % 3 ? '#ff9c47' : '#3a2a1c', k % 3 ? .9 + r() * .7 : .3)); boats.box('wood:lac', wx, 1.85, z + 1.99, .05, 1.16, .03, '#7d5a44'); }
    }
    boats.build(mats, set); lit.build(mats, set, { shadow: false });
    const cloths = ['#a8261c', '#c98a1e', '#2a5f77', '#a8261c'], shik = cloths.map((c, i) => {
      const b = new Kit(), g = new T3.Group(); b.add('wood:lac', hull(8.6, 1.45, .46, .95), '#c08f63', 0, .14, 0, { uv: [5, .4] }); b.add('wood', hull(8.2, 1.2, .1, .95), '#e0bb8c', 0, .38, 0, { uv: [5, .8] });
      for (const x of [-1.5, 1.5]) for (const z of [-.5, .5]) b.tube('wood:lac', [x, .3, z], [x, 1.78, z], .028, .028, '#e3b65b'); const top = new T3.CylinderGeometry(.78, .78, 3.7, 20, 1, false, 0, Math.PI); b.add('plaster', top, c, 0, 1.70, 0, { r: [0, 0, Math.PI / 2], s: [1, 1, 1] });
      for (let k = 0; k < 17; k++) for (const z of [-.76, .76]) b.box('plaster', -1.76 + k * .22, 1.62, z, .17, .2, .02, k % 2 ? '#e3b65b' : c); b.box('plaster', .1, .58, 0, 2.5, .26, 1.0, '#8d1f18', { edge: .1 }); b.box('plaster', -1.15, .92, 0, .22, .62, 1.0, '#a8261c', { edge: .09 }); b.box('plaster', .5, .74, .2, .5, .16, .4, '#e3b65b', { edge: .07 });
      b.build(mats, g); const p = [[-10.4, -11.2, .18], [-1.6, -13.4, -.1], [15.5, -21, Math.PI + .1], [31, -27, .1]][i]; g.position.set(p[0], -.36, p[1]); g.rotation.y = p[2]; set.add(g); return g;
    });
    const fog = K.mist(tex, q.low ? 16 : 34, (o, i, r2) => { const far = i % 3; o.position.set(-46 + r2() * 120, .5 + r2() * 1.3 + (far ? 0 : -.2), far ? -15 - r2() * 46 : -9 + r2() * 22); const s = far ? 22 + r2() * 26 : 9 + r2() * 9; o.scale.set(s, s * (far ? .16 : .14), 1); }, { strength: .34 }); set.add(fog);
    const birds = flock(set, 13, 10, 24, -70);
    set.userData = { hide, level: -.4, move: t => {
      drop.forEach((d, i) => { const k = (d[1] + t * d[3]) % 1; fo.position.set(d[0] + Math.sin(t * .9 + d[4]) * .6 + k * 2.2, 5.4 * (1 - k) + .04, d[2] + Math.cos(t * .7 + d[4]) * .4); fo.rotation.set(t * 1.7 + d[4], t * 1.1, d[4]); fo.updateMatrix(); fall.setMatrixAt(i, fo.matrix); }); fall.instanceMatrix.needsUpdate = true; birds(t);
      shik.forEach((g, i) => { g.position.y = -.36 + Math.sin(t * .8 + i * 2) * .025; g.rotation.x = Math.sin(t * .6 + i) * .022; g.rotation.z = Math.sin(t * .5 + i * 3) * .006; });
    } };
    return set;
  }
  function flock(set, n, cy, spread, cz) {
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute([0, 0, .16, 0, 0, -.2, 1, 0, -.12], 3)); g.computeVertexNormals(); const mat = new T3.MeshBasicMaterial({ color: '#10151a', side: T3.DoubleSide }), r = rng(77), all = [];
    for (let i = 0; i < n; i++) { const b = new T3.Group(), l = new T3.Mesh(g, mat), k = new T3.Mesh(g, mat); k.scale.x = -1; b.add(l, k); b.scale.setScalar(.8 + r() * .3); set.add(b); all.push([b, l, k, r() * TAU, r()]); }
    return t => all.forEach(([b, l, k, a, h], i) => { const s = a + t * (.05 + h * .02); b.position.set(12 + Math.cos(s) * spread * 1.6 + i, cy + h * 9 + Math.sin(t * .4 + a), cz + Math.sin(s) * spread); b.rotation.y = -s; const w = Math.sin(t * (5 + h * 2) + a) * .6 + .1; l.rotation.z = w; k.rotation.z = -w; });
  }
  // Boarding steps, cones and a tug: on the apron in Srinagar and again in Dubai
  function stairs(b, x) {
    const n = 8; for (let i = 0; i < n; i++) { const y = (i + 1) * M.FLOOR / n; b.box('steel', x, y - .02, -1.75 - i * .42, 1.2, .045, .45, '#c9ccce', { edge: .006 }); b.box('rubber', x, y + .006, -1.60 - i * .42, 1.1, .012, .07, '#d8a81a'); b.box('steel', x, y - .12, -1.96 - i * .42, 1.16, .2, .02, '#8f969b'); }
    for (const k of [-.63, .63]) { b.tube('steel', [x + k, .12, -1.5], [x + k, M.FLOOR - .1, -4.85], .055, .055, '#d9dcde'); b.tube('chrome', [x + k, 1.05, -1.55], [x + k, M.FLOOR + 1, -4.8], .024, .024); b.tube('chrome', [x + k, .62, -1.55], [x + k, M.FLOOR + .55, -4.8], .016, .016); for (let i = 0; i < 6; i++) b.tube('chrome', [x + k, .12 + i * .33, -1.55 - i * .64], [x + k, 1.05 + i * .33, -1.55 - i * .64], .02, .02); }
    b.box('steel', x, M.FLOOR - .05, -5.35, 1.3, .1, 1.05, '#c9ccce'); b.box('steel', x, .26, -3.4, .95, .16, 3, '#d8a81a'); for (const z of [-2.2, -4.7]) for (const k of [-.52, .52]) b.add('rubber', new T3.CylinderGeometry(.17, .17, .12, 18).rotateZ(Math.PI / 2), '#fff', x + k, .17, z);
  }
  function cone(b, x, z) { b.add('plaster', new T3.CylinderGeometry(.035, .16, .62, 18), '#e2541a', x, .36, z); b.add('plaster', new T3.CylinderGeometry(.075, .112, .14, 18), '#e9e6df', x, .42, z, { s: [1.03, 1, 1.03] }); b.box('rubber', x, .03, z, .4, .05, .4, '#fff'); }
  function airfield(b, mats, r) {
    stairs(b, M.DOOR_X); for (const [x, z] of [[21.4, -2.2], [27.5, -3], [30.4, -4.6], [14.8, -8.8]]) cone(b, x, z);
    for (let i = 0; i < 20; i++) { const x = 20 + i * 6; b.box('black', x, .06, 3.1, .12, .12, .12, '#222'); b.box('light', x, .14, 3.1, .07, .07, .07, hot('#4fa4ff', 5)); }
  }

  /* ================================================= Aeroplane ================================================= */
  // Twin-propeller aircraft. Origin: on the ground below the middle of the door, x forward.
  function plane(scene, tex, mats) {
    const g = new T3.Group(); g.name = 'plane'; scene.add(g); const R = 1.42, cy = 3.02, b = new Kit();
    const prof = [[-17.7, .10], [-17.2, .30], [-16, .55], [-14, .87], [-11.5, 1.18], [-8.8, 1.39], [-6.5, R], [1.3, R], [2.1, 1.385], [2.8, 1.27], [3.4, 1.08], [3.9, .84], [4.25, .58], [4.45, .34], [4.55, .02]];
    const nose = x => { let i = 0; while (i < prof.length - 2 && x > prof[i + 1][0]) i++; const a = prof[Math.max(0, i - 1)], c = prof[i], d = prof[i + 1], e = prof[Math.min(prof.length - 1, i + 2)], t = clamp((x - c[0]) / (d[0] - c[0]), 0, 1), h = d[0] - c[0], m0 = (d[1] - a[1]) / (d[0] - a[0]) * h, m1 = (e[1] - c[1]) / (e[0] - c[0]) * h; return Math.max(.01, (2 * t * t * t - 3 * t * t + 1) * c[1] + (t * t * t - 2 * t * t + t) * m0 + (3 * t * t - 2 * t * t * t) * d[1] + (t * t * t - t * t) * m1); };
    const mid = x => cy + (x < -8.6 ? (-8.6 - x) * .115 : 0) - Math.max(0, x - 1.6) * .13;
    // Skin: painted once on a canvas and wrapped round
    const cv = document.createElement('canvas'); cv.width = 4096; cv.height = 1024; const skin = new T3.CanvasTexture(cv); skin.colorSpace = T3.SRGBColorSpace; skin.anisotropy = 8;
    const X0 = -17.7, X1 = 4.55, L = X1 - X0, draw = () => {
      const c = cv.getContext('2d'), W = 4096, H = 1024, px = x => (x - X0) / L * W, k = W / L, ky = H / TAU / R; c.fillStyle = '#eef0f0'; c.fillRect(0, 0, W, H);
      // The strip runs from the belly (0) up one side, over the top (.5) and down the other side
      const side = (v, f) => { f(v * H, 1); f((1 - v) * H, -1); };
      c.fillStyle = '#c9ced2'; c.fillRect(0, 0, W, H * .13); c.fillRect(0, H * .87, W, H * .13); side(.15, y => { c.fillStyle = '#0e5b63'; c.fillRect(0, y - 14, W, 28); }); side(.172, y => { c.fillStyle = '#c0451f'; c.fillRect(0, y - 5, W, 10); });
      c.strokeStyle = 'rgba(40,50,60,.22)'; c.lineWidth = 1.6; for (let x = -17; x < 4; x += .98) { c.beginPath(); c.moveTo(px(x), 0); c.lineTo(px(x), H); c.stroke(); } for (let j = 1; j < 16; j++) { c.beginPath(); c.moveTo(0, j / 16 * H); c.lineTo(W, j / 16 * H); c.stroke(); }
      c.fillStyle = 'rgba(40,50,60,.20)'; for (let x = -17; x < 4; x += .98) for (let j = 0; j < 128; j++) c.fillRect(px(x) + 5, j * 8, 1.6, 1.6);
      const r = rng(9); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(60,50,40,${r() * .05})`; c.fillRect(r() * W, r() * H, 30 + r() * 220, 1 + r() * 4); }
      c.font = "600 132px 'Barlow Condensed',Arial,sans-serif"; c.fillStyle = '#0e5b63'; side(.385, (y, s) => { c.save(); c.translate(px(-4.4), y); c.scale(-s, -s); c.textAlign = 'center'; c.fillText('SRINAGAR – DUBAI', 0, 40); c.restore(); });
      c.font = "600 74px 'Barlow Condensed',Arial,sans-serif"; side(.27, (y, s) => { c.save(); c.translate(px(-12.7), y); c.scale(-s, -s); c.fillStyle = '#26323b'; c.fillText('VT-HMB', 0, 20); c.restore(); });
      skin.needsUpdate = true; };
    draw(); K.labels.push({ redraw: draw });
    const lathe = (() => { const nx = 130, na = 56, p = [], u = [], ix = []; for (let i = 0; i <= nx; i++) { const t = i / nx, x = X0 + L * (t < .8 ? t * .925 / .8 : .925 + (t - .8) / .2 * .075), q = i === nx ? .004 : nose(x); for (let j = 0; j <= na; j++) { const a = j / na * TAU; p.push(x, mid(x) - Math.cos(a) * q, Math.sin(a) * q); u.push((x - X0) / L, j / na); } } for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, d = a + na + 1; ix.push(a, d, a + 1, a + 1, d, d + 1); } const o = new T3.BufferGeometry(); o.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); o.setAttribute('uv', new T3.Float32BufferAttribute(u, 2)); o.setIndex(ix); o.computeVertexNormals(); return o; })();
    const paint = new T3.MeshPhysicalMaterial({ map: skin, roughness: .34, metalness: .0, clearcoat: .7, clearcoatRoughness: .12 }); const doorway = { value: 1 };
    paint.onBeforeCompile = s => {                      // the doorway is cut out of the skin while the door is open
      K.withAir(s); s.uniforms.doorway = doorway; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vD; uniform float doorway;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ vec2 q=abs(vD.xy-vec2(0.,2.70))-vec2(.50,.98)+.16; if(doorway>.5&&vD.z>0.&&length(max(q,0.))+min(max(q.x,q.y),0.)<.16) discard; }');
    }; paint.side = T3.DoubleSide; const tube = new T3.Mesh(lathe, paint); tube.castShadow = tube.receiveShadow = true; g.add(tube);
    // Wings, tailplane, fin and engines, lofted through real wing sections
    const foil = (n, th) => { const o = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, x = .5 + .5 * Math.cos(a), t = th * 5 * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x * x * x - .1036 * x ** 4); o.push([x, t]); } for (let i = 1; i <= n; i++) { const a = (1 - i / n) * Math.PI, x = .5 + .5 * Math.cos(a), t = -th * 5 * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x * x * x - .1036 * x ** 4); o.push([x, t * .75]); } return o; };
    const loft = (secs, up) => { const f = foil(12, .13), p = [], u = [], ix = [], n = f.length; secs.forEach((s, k) => f.forEach(([x, t], i) => { const X = s[0] - x * s[3], q = t * s[3] * (s[4] || 1); if (up) p.push(X, s[1], q); else p.push(X, s[1] + q, s[2]); u.push(X / 2.6, (up ? s[1] : s[2]) / 2.6); })); for (let k = 0; k < secs.length - 1; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i, d = a + n; ix.push(a, a + 1, d, a + 1, d + 1, d); } const last = (secs.length - 1) * n; for (let i = 1; i < n - 1; i++) { ix.push(last, last + i, last + i + 1, 0, i + 1, i); } const o = new T3.BufferGeometry(); o.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); o.setAttribute('uv', new T3.Float32BufferAttribute(u, 2)); o.setIndex(ix); o.computeVertexNormals(); return o; };
    const W = z => { const a = Math.abs(z); return [-4.35 - Math.max(0, a - 4.8) * .06, 4.42 + a * .018, z, a < 4.8 ? 2.6 : lerp(2.6, 1.45, (a - 4.8) / 7.6)]; };
    b.add('skin', loft([-12.45, -12.2, -9, -4.8, 0, 4.8, 9, 12.2, 12.45].map(z => { const s = W(z); if (Math.abs(z) > 12.3) { s[3] *= .55; s[0] -= .3; s[4] = .4; } return s; })), '#e6e9ea'); b.add('skin', loft([[-15.9, 8.25, -3.7, .8], [-15.6, 8.25, -3.4, 1.15], [-15.2, 8.25, 0, 1.75], [-15.6, 8.25, 3.4, 1.15], [-15.9, 8.25, 3.7, .8]]), '#e6e9ea');
    b.add('skin', loft([[-11.4, 4.2, 0, 4.6, .55], [-13.0, 5.4, 0, 3.5, .7], [-14.7, 8.0, 0, 2.5, .8], [-14.9, 8.4, 0, 2.2, .8]], true), '#0e5b63'); b.add('skin', loft([[-15.62, 8.42, 0, .5, 1.2], [-15.2, 8.5, 0, 1.0, .4]], true), '#c0451f');
    const pod = (() => { const pr = [[-8.3, .06], [-7.6, .30], [-6.2, .52], [-4.4, .60], [-3.3, .56], [-2.9, .44], [-2.82, .36]], na = 28, p = [], u = [], ix = []; pr.forEach(([x, q]) => { for (let j = 0; j <= na; j++) { const a = j / na * TAU; p.push(x, Math.cos(a) * q * 1.08 - (x < -6 ? -.12 : 0), Math.sin(a) * q); u.push(x / 2.6, j / na * 1.4); } }); for (let i = 0; i < pr.length - 1; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, d = a + na + 1; ix.push(a, a + 1, d, a + 1, d + 1, d); } const o = new T3.BufferGeometry(); o.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); o.setAttribute('uv', new T3.Float32BufferAttribute(u, 2)); o.setIndex(ix.reverse()); o.computeVertexNormals(); return o; })();
    for (const k of [-1, 1]) { b.add('skin', pod, '#e6e9ea', 0, 4.12, k * 4.05); b.add('black', new T3.TorusGeometry(.25, .07, 8, 20).rotateY(Math.PI / 2), '#1a1c1f', -2.95, 3.78, k * 4.05, { s: [1, .7, 1.4] }); b.box('skin', -5.6, 2.35, k * 1.5, 3.6, .9, .7, '#d5d9da', { edge: .25 }); }
    // Windows with a soft cabin light, the cockpit, the door
    const onSkin = (geo, x, y, k, out) => { const a = Math.asin((y - cy) / R), h = geo.clone(); if (k < 0) h.rotateY(Math.PI); h.translate(x, 0, k * (R + out)); h.applyMatrix4(new T3.Matrix4().makeTranslation(0, cy, 0).multiply(new T3.Matrix4().makeRotationX(k > 0 ? -a : a))); return h; };
    const round = (w, h, q) => { const o = new T3.BoxGeometry(w, h, .012, 10, 10, 1), p = o.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i); const ex = Math.abs(x) - (w / 2 - q), ey = Math.abs(y) - (h / 2 - q); if (ex > 0 && ey > 0) { const l = Math.hypot(ex, ey), m = Math.max(ex, ey) / l; x = Math.sign(x) * (w / 2 - q + ex * m); y = Math.sign(y) * (h / 2 - q + ey * m); } p.setXY(i, x, y); } o.computeVertexNormals(); return o; };
    for (let i = 0; i < 15; i++) for (const k of [1, -1]) { const x = -1.35 - i * .62; b.add('chrome', onSkin(round(.34, .50, .13), x, 3.32, k, .002), '#aeb3b8'); b.add('light', onSkin(round(.27, .42, .11), x, 3.32, k, .010), hot(i % 5 === 2 ? '#241d16' : '#e8a35c', i % 5 === 2 ? 1 : .55)); }
    for (const [x0, x1, a0, a1] of [[2.18, 2.72, 22, 50], [2.80, 3.30, 24, 57], [3.02, 3.44, 63, 88]]) for (const k of [1, -1]) { const s = new T3.PlaneGeometry(1, 1, 8, 8), sp = s.attributes.position; for (let i = 0; i < sp.count; i++) { const x = lerp(x0, x1, sp.getX(i) + .5), a = lerp(a0, a1, sp.getY(i) + .5) * Math.PI / 180, q = nose(x) + .008; sp.setXYZ(i, x, mid(x) + Math.sin(a) * q, k * Math.cos(a) * q); } if (k < 0) s.index.array.reverse(); s.computeVertexNormals(); b.add('glass', s, '#fff'); }
    b.tube('rubber', [4.3, 3.02, .0], [4.95, 2.98, 0], .02, .008); b.add('light', new T3.SphereGeometry(.05, 10, 8), hot('#ff3020', 9), -14.9, 8.62, 0); b.add('light', new T3.SphereGeometry(.05, 10, 8), hot('#ff3020', 7), -5.2, 4.66, -12.45); b.add('light', new T3.SphereGeometry(.05, 10, 8), hot('#30ff70', 5), -5.2, 4.66, 12.45);
    b.build(mats, g);
    // Inside the door: a lit vestibule, and the door itself when it is shut
    const op = new Kit(), open = new T3.Group(), shut = new T3.Group(); g.add(open, shut); const room = (x, y, z, W2, H2, D2, c, k) => op.box('light', x, y, z, W2, H2, D2, hot(c, k), { edge: 0 });
    room(0, 2.8, -.55, 1.7, 2.2, .04, '#c9a27a', .34); room(-.85, 2.8, 0, .04, 2.2, 1.1, '#b98f66', .22); room(.85, 2.8, 0, .04, 2.2, 1.1, '#d2ab82', .42); room(0, 1.70, 0, 1.7, .03, 1.1, '#5a4a40', .16); room(0, 3.92, .1, 1.7, .04, 1.3, '#e8cda8', .6); room(0, 3.88, .15, .5, .02, .5, '#fff0d8', 3); room(-.45, 2.5, -.5, .5, 1.5, .05, '#6d5545', .28); room(.5, 2.3, -.5, .6, .9, .06, '#7d2a1c', .32); op.build(mats, open, { shadow: false });
    const sd = new Kit(); sd.add('steel', onSkin(round(1.02, 1.98, .17), 0, 2.70, 1, .006), '#9aa2a7'); sd.add('steel', onSkin(round(.96, 1.92, .15), 0, 2.70, 1, .012), '#eef0f0'); sd.add('glass', onSkin(round(.2, .28, .09), 0, 3.3, 1, .02), '#fff'); sd.box('chrome', .32, 2.62, R + .02, .16, .05, .03); sd.build(mats, shut);
    const gear = new T3.Group(), gb = new Kit(); g.add(gear); for (const [x, z] of [[2.4, 0], [-5.8, -1.7], [-5.8, 1.7]]) { gb.tube('chrome', [x, .4, z], [x, 2.1, z * .86], .07, .09); gb.tube('steel', [x - .5, 2, z * .86], [x, .75, z], .035, .035, '#999'); for (const k of [-.18, .18]) { gb.add('rubber', new T3.TorusGeometry(.28, .12, 12, 26), '#fff', x, .4, z + k); gb.add('steel', new T3.CylinderGeometry(.2, .2, .14, 18).rotateX(Math.PI / 2), '#a9adb0', x, .4, z + k); } } gb.build(mats, gear);
    const blurTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), q = x.createRadialGradient(128, 128, 14, 128, 128, 128); q.addColorStop(0, 'rgba(30,34,38,.85)'); q.addColorStop(.25, 'rgba(30,34,38,.42)'); q.addColorStop(.9, 'rgba(40,44,48,.26)'); q.addColorStop(.93, 'rgba(200,170,60,.13)'); q.addColorStop(.985, 'rgba(200,170,60,.10)'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, 256, 256); return new T3.CanvasTexture(c); })();
    const props = [-1, 1].map(k => {
      const p = new T3.Group(); p.position.set(-2.62, 4.12, k * 4.05); g.add(p); const bl = new Kit();
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, m = new T3.BoxGeometry(.05, 1.5, .24, 1, 10, 4), q = m.attributes.position; for (let j = 0; j < q.count; j++) { const y = q.getY(j) / 1.5 + .5, tw = lerp(1.1, .35, y), z = q.getZ(j) * (.55 + .8 * Math.sin(Math.PI * Math.min(1, y * .8 + .18))), x = q.getX(j) * (1 - y * .7) * (1 - Math.abs(q.getZ(j)) * 6); q.setXYZ(j, x * Math.cos(tw) - z * Math.sin(tw), q.getY(j) + .95, x * Math.sin(tw) + z * Math.cos(tw)); } m.rotateX(a); m.computeVertexNormals(); bl.add('black', m, '#17191c'); const t = new T3.BoxGeometry(.03, .12, .2); t.rotateY(-.35); t.translate(0, 1.62, 0); t.rotateX(a); bl.add('black', t, '#d9ae1c'); }
      const parts = bl.build(mats, p); const sp = new Kit(); sp.add('chrome', new T3.SphereGeometry(.3, 24, 16).scale(1.5, 1, 1), '#e8eaec'); sp.build(mats, p);
      const disc = new T3.Mesh(new T3.CircleGeometry(1.74, 48).rotateY(Math.PI / 2), new T3.MeshBasicMaterial({ map: blurTex, transparent: true, opacity: 0, side: T3.DoubleSide, depthWrite: false })); disc.layers.set(1); p.add(disc); return { p, blades: parts.black, disc };
    });
    return { g, props, gear, open: { set visible(v) { open.visible = v; shut.visible = !v; doorway.value = v ? 1 : 0; } } };
  }

  /* ================================================= Dubai ================================================= */
  function dubai(scene, tex, mats, q, carFile) {
    const set = new T3.Group(); scene.add(set); set.visible = false; const near = new Kit(), r = rng(23), answers = [], hide = [], lamps = [];
    const answer = (x, run, speed, sound, gain) => { answers.push({ x, run, k: 0, speed: speed || 7, sound, gain: gain || .4 }); run(0); };
    const P0 = 63.4, P1 = 76.6;

    /* Ground: a wet promenade, a road, and the pit where the road is open */
    const ground = new Kit(), pave = (a, b) => { ground.slab('paving', a, b, -.4, 0, -8.6, 2.9, '#fff', { edge: 0 }); ground.slab('kerb', a, b, -.4, .02, 2.9, 3.12, '#d6cfc4', { edge: .02 }); };
    pave(-70, 170);
    for (const [a, b] of [[-70, P0], [P1, 170]]) { ground.slab('asphalt', a, b, -.5, -.12, 3.12, 14, '#fff', { edge: 0 }); ground.slab('paving', a, b, -.5, .0, 14, 19, '#fff', { edge: .02 }); ground.slab('concrete', a, b, -.5, -.02, 19, 80, '#8a8580', { edge: 0 });
      for (let x = Math.ceil(a / 6) * 6 + 1; x < b - 4; x += 6) ground.box('lines', x + 1.5, -.115, 8.4, 3, .006, .13, '#a8a59c'); for (const z of [3.5, 13.6]) ground.slab('lines', a, b, -.119, -.113, z, z + .11, '#a8a59c'); }
    for (const [a, b] of [[-70, 170]]) { ground.slab('concrete', a, b, -2.4, .10, -9.0, -8.6, '#a89f92', { edge: .03 }); }
    const gm = ground.build(mats, set, { shadow: false }); hide.push(...Object.values(gm));
    const creek = K.water(tex, -6000, 6000, -7000, -8.9, -1, { deep: '#04090d', chop: .10 }); set.add(creek); hide.push(creek);

    /* The pit: four layers of ground, one for each layer of the stack */
    const pit = new Kit(), band = ['#8f8478', '#7d6a55', '#6a5a4c', '#4e4a4a'];
    band.forEach((c, i) => { const y1 = -.36 - i * 1.18, y0 = y1 - 1.18, zf = 2.62 + i * .16; pit.slab(i === 0 ? 'concrete' : i === 3 ? 'stone' : 'rock', P0 - 1, P1 + 1, y0, y1, -8, zf, c, { edge: .05 }); pit.slab('rock', P0 - 2, P0 + i * .1, y0, y1, 2, 34, c, { edge: .05 }); pit.slab('rock', P1 - i * .1, P1 + 2, y0, y1, 2, 34, c, { edge: .05 }); pit.slab('steel:bare', P0, P1, y1 - .05, y1 + .01, zf - .02, zf + .05, '#8d8d8d'); });
    pit.slab('rock', P0 - 1, P1 + 1, -5.5, -5.07, -8, 34, '#5a5148'); for (let i = 0; i < 40; i++) { const s = .05 + r() * .16; pit.box('rock', P0 + r() * 13, -5.05 + s * .4, 4 + r() * 10, s * 2, s, s * 1.6, '#7d7267', { edge: s * .3 }); }
    for (const [x, c] of [[P0 + .5, '#2a2d31'], [P0 + .8, '#8c2f1c'], [P1 - .5, '#2a2d31']]) pit.tube('steel', [x, -.9, 2.4], [x, -5.2, 3.4], .09, .09, c, 14); 
    for (const x of [P0, P1]) { for (let z = 3.3; z < 30; z += 2.4) { pit.box('steel', x, .42, z, .06, 1.1, .06, '#d8a81a'); } pit.box('steel', x, .92, 16.4, .05, .10, 27, '#d8a81a'); pit.box('steel', x, .5, 16.4, .04, .26, 27, '#c5541c'); }
    for (const x of [P0 + 3.2, P1 - 3.2]) { pit.box('black', x, .32, 2.72, .3, .5, .1, '#d8a81a'); pit.box('light', x, -.3, 2.80, .5, .06, .05, hot('#fff1d6', 9)); }
    pit.build(mats, set);
    const strata = new T3.Group(); set.add(strata);
    [['Interface', 'Angular, TypeScript, RxJS,', 'PrimeNG, AG Grid'], ['Services', 'C#, ASP.NET Core, EF Core,', 'Dapper, SignalR, JWT'], ['Data', 'SQL Server, T-SQL, TVPs,', 'MySQL, PostgreSQL'], ['Learning now', 'AWS, GitHub Actions, CodePipeline', '']].forEach((s, i) => {
      const back = label(4.75, 1.02, d => { d.fill('#0c1216', 0, 0, d.w, d.h); d.fill('#0e5b63', 0, 0, .06, d.h); d.t(s[0], .2, .30, .27, '#ffc46b'); d.t(s[1], .2, .62, .355, '#f4efe4'); d.t(s[2], .2, .94, .355, '#f4efe4'); }, { glow: 1.0, rough: .95 }); at(back, 0, -.36 - (i + .5) * 1.18, 2.86 + i * .16); strata.add(back);
    });

    /* Along the water: railing, palms, planters, lamps */
    for (let x = -58; x < 168; x += 1.6) { near.box('chrome', x, .62, -8.8, .05, 1.06, .05); if (x > 0 && x < 110) near.box('pane', x + .8, .58, -8.8, 1.46, .8, .014, '#fff', { edge: .003 }); } near.box('chrome', 55, 1.17, -8.8, 228, .05, .07); for (let x = -56; x < 168; x += 9.6) near.box('light', x + .8, .14, -8.55, .5, .05, .05, hot('#ffbf7a', 5));
    const fronds = [], palm = (x, z, h) => {
      const lean = (r() - .5) * .9; let p = [x, 0, z]; for (let i = 0; i < 12; i++) { const t = (i + 1) / 12, n = [x + lean * t * t, h * t, z]; near.tube('bark', p, n, .24 - t * .07 + (i % 2) * .012, .225 - t * .07, '#a89a86', 12); p = n; } near.box('concrete', x, .18, z, 1.5, .4, 1.5, '#8d867d', { edge: .04 }); near.box('light', x + .62, .42, z + .62, .12, .05, .12, hot('#ffb060', 8)); fronds.push([p, h]);
    };
    [[27.6, -6.4, 7.6], [36.2, -6.2, 6.6], [38.6, -7, 7.6], [51.5, -5.6, 7], [57.4, -6.8, 7.8], [66.4, -6.2, 7], [71.2, -6.9, 7.6], [90, -6.2, 7.2], [92.6, -6.9, 6.8], [99, -6, 7.4], [108, -6.6, 7], [-8, -6.6, 7.2], [44, 16.6, 8], [58, 16.4, 7.4], [84, 16.6, 8], [98, 16.4, 7.6]].forEach(p => palm(...p));
    {
      const p = [], n = [], u = [], c = [], ix = []; for (const [t, h] of fronds) for (let k = 0; k < 24; k++) { const a = k * 2.4 + r() * .3, el = 1.15 - k / 24 * 1.75, len = 2.5 + r() * .7, w = .62, dx = Math.cos(a), dz = Math.sin(a), st = p.length / 3, sh = .5 + .5 * (1 - k / 24); for (let i = 0; i <= 6; i++) { const f = i / 6, e = el - f * 1.35, y = Math.sin(el) * f * len * .85 - f * f * len * .62, out = f * len * (Math.cos(el * .8)) * (1 - f * .12); for (const s of [-1, 0, 1]) { p.push(t[0] + dx * out - dz * s * w, t[1] + y - Math.abs(s) * .24 * (1 - f * .3), t[2] + dz * out + dx * s * w); n.push(-dx * Math.sin(e) * .6 - dz * s * .4, .8, -dz * Math.sin(e) * .6 + dx * s * .4); u.push(.01 + f * .97, .5 + s * .49); c.push(sh, sh, sh); } } for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const b = st + i * 3 + j; ix.push(b, b + 3, b + 1, b + 1, b + 3, b + 4); } }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T3.Float32BufferAttribute(c, 3)); g.setIndex(ix); const m = new T3.Mesh(g, K.foliage(tex.frond, { sway: .05, glow: .3, cut: .4 })); m.castShadow = true; set.add(m);
    }
    const B = M.BENCH_X, lamp = (x, z, side) => { const h = 6.2, ax = 1.5 * side; near.tube('steel', [x, 0, z], [x, h, z], .10, .06, '#33383d', 12); near.box('steel', x, .22, z, .34, .44, .34, '#33383d', { edge: .04 }); near.tube('steel', [x, h - .05, z], [x, h + .12, z + ax], .045, .04, '#33383d'); near.box('steel', x, h + .10, z + ax + .12 * side, .3, .07, .8, '#33383d', { edge: .02 }); near.box('light', x, h + .058, z + ax + .12 * side, .22, .02, .62, hot('#ffe0bd', 16)); const c = K.beam(.18, 2.5, h, '#ffdcb4', .085); c.position.set(x, h + .02, z + ax + .12 * side); set.add(c); lamps.push([x, h - .1, z + ax + .12 * side]); };
    [[-6, -7.9], [9.5, -8.1], [27, -8], [39.6, -8], [52.8, -8], [66, -8], [B - 3.4, -8], [90, -8], [104, -8]].forEach(p => lamp(p[0], p[1], 1)); [[2, 14.6], [18, 14.6], [34, 14.6], [50, 14.6], [80, 14.6], [96, 14.6]].forEach(p => lamp(p[0], p[1], -1));
    stairs(near, 0); for (const [x, z] of [[3.2, -2.3], [13.6, -1.75], [62.4, 2.0], [62.6, 3.6]]) cone(near, x, z);

    /* The incident workflow, on the hoarding round a building site */
    const flow = [['Raise and report', 'Safety Officer'], ['Verify the observation', 'Line Manager'], ['Corrective action', 'Responsible Person'], ['Review and approve', 'Line Manager, Manager, HOD']];
    flow.forEach((s, i) => {
      const x = 5.3 + i * 2.14, z = -2.5; near.box('steel', x, 1.42, z - .03, 2.12, 2.84, .06, '#0f3f46'); near.box('steel', x + 1.07, 1.45, z, .09, 2.95, .13, '#23282c'); near.box('steel', x, 2.88, z, 2.14, .07, .14, '#23282c');
      set.add(at(label(2.04, .30, d => { d.fill('#d8a020', 0, 0, d.w, d.h); for (let k = -1; k < 7; k++) { d.g.fillStyle = '#14181b'; d.g.beginPath(); [[k * .36, .3], [k * .36 + .18, .3], [k * .36 + .4, 0], [k * .36 + .22, 0]].forEach((p, n) => d.g[n ? 'lineTo' : 'moveTo'](p[0] * d.k, p[1] * d.k)); d.g.fill(); } d.grit(i); }), x, .17, z + .004));
      set.add(at(label(1.96, 1.12, d => { d.fill('#0b1a1f', 0, 0, d.w, d.h); d.fill('#e8e4da', .03, .03, d.w - .06, d.h - .06); d.t(String(i + 1), .1, .36, .30, '#0e5b63', TITLE); d.t(s[0], .1, .70, .27, '#14202a'); d.t(s[1], .1, .97, .205, '#3e4d57'); }, { k: 260, glow: .62, rough: .85 }), x - .02, 1.92, z + .012));
      near.box('steel', x - .02, 2.62, z + .16, 1.2, .05, .10, '#23282c'); near.box('light', x - .02, 2.592, z + .16, 1.1, .012, .06, hot('#ffe2b8', 5));
      const st = new T3.Group(), disc = new T3.Mesh(new T3.CylinderGeometry(.2, .2, .05, 36).rotateX(Math.PI / 2), new T3.MeshStandardMaterial({ color: '#0d3a1f', roughness: .3, emissive: '#1fbf5c', emissiveIntensity: .9 })), tick = label(.36, .36, d => d.stroke('#ffffff', .05, [[.08, .19], [.155, .265], [.285, .1]]), { clear: true, k: 300, glow: 2 }); tick.position.z = .03; st.add(disc, tick); st.position.set(x + .72, 2.22, z + .05); set.add(st);
      answer(x - .3, k => { st.scale.setScalar(Math.max(.001, k < 1 ? k * (1 + .5 * Math.sin(k * Math.PI)) : 1)); st.rotation.z = (1 - k) * -1.2; }, 7, 'tick', .5);
    });
    for (let f = 0; f < 5; f++) { const y = f * 3; if (f) near.slab('concrete', 4.4, 12.8, y, y + .26, -7.8, -3.5, '#a39c92', { edge: .02 }); if (f < 4) for (let i = 0; i < 4; i++) for (const z of [-7.4, -3.9]) near.box('concrete', 4.8 + i * 2.5, y + 1.5, z, .4, 3, .4, '#b0a99e', { edge: .02 }); if (f && f < 4) for (let i = 0; i < 3; i++) if (r() < .8) near.box('light', 6 + i * 2.5, y + 2.9, -5.6, .5, .05, .08, hot('#fff0d0', 7)); }
    for (let i = 0; i < 26; i++) near.tube('steel:bare', [4.6 + (i % 13) * .66, 12.2, i < 13 ? -7.4 : -3.9], [4.6 + (i % 13) * .66 + (r() - .5) * .1, 13 + r() * .5, i < 13 ? -7.4 : -3.9], .012, .012, '#7a4a30', 5);
    for (let x = 4.6; x < 13; x += 1.7) for (const z of [-3.2, -2.75]) near.tube('steel:bare', [x, 0, z], [x, 12.4, z], .026, .026, '#b8b4ac', 8); for (let y = 3.9; y < 12.5; y += 2) { near.tube('steel:bare', [4.4, y, -2.75], [13, y, -2.75], .024, .024, '#b8b4ac', 8); near.tube('steel:bare', [4.4, y + 1, -2.75], [13, y + 1, -2.75], .02, .02, '#b8b4ac', 8); near.box('wood:old', 8.7, y - .06, -2.98, 8.4, .04, .44, '#a08a70'); }
    { // Tower crane
      const cx = 15.4, cz = -7, H = 27, o = '#d89a1c'; for (let y = 0; y < H; y += 1.5) for (const e of [[-.5, -.5, .5, -.5], [.5, -.5, .5, .5], [.5, .5, -.5, .5], [-.5, .5, -.5, -.5]]) { near.tube('steel', [cx + e[0], y, cz + e[1]], [cx + e[2], y + 1.5, cz + e[3]], .03, .03, o, 5); near.box('steel', cx + e[0], y + .75, cz + e[1], .11, 1.5, .11, o); }
      near.box('steel', cx + .7, H + .8, cz + .9, 1.1, 1.5, 1.2, '#e6e2d8'); near.box('glass', cx + 1.27, H + .95, cz + .9, .04, 1, 1.05); near.tube('steel', [cx, H, cz], [cx, H + 5, cz], .13, .09, o); for (const s of [-.5, .5]) near.tube('steel', [cx - 8, H + 1.4, cz + s], [cx + 24, H + 1.4, cz + s], .06, .05, o); near.tube('steel', [cx - 1, H + 2.3, cz], [cx + 23.6, H + 2.3, cz], .06, .05, o); for (let i = 0; i < 24; i++) for (const s of [-.5, .5]) { near.tube('steel', [cx + i, H + 1.4, cz + s], [cx + i + .5, H + 2.3, cz], .025, .025, o, 4); near.tube('steel', [cx + i + .5, H + 2.3, cz], [cx + i + 1, H + 1.4, cz + s], .025, .025, o, 4); }
      near.tube('steel:bare', [cx, H + 5, cz], [cx + 17, H + 2.3, cz], .025, .025); near.tube('steel:bare', [cx, H + 5, cz], [cx - 7.4, H + 1.5, cz], .025, .025); near.box('concrete', cx - 7.2, H + .7, cz, 1.8, 1.8, 1.1, '#8d8780'); near.tube('steel:bare', [cx + 13, H + 1.3, cz], [cx + 13, 16, cz], .014, .014, '#333', 5); near.box('steel', cx + 13, 15.8, cz, .3, .5, .2, '#c5541c'); for (const [x, y] of [[cx, H + 5.1], [cx + 24, H + 1.6], [cx - 8, H + 1.6]]) near.box('light', x, y, cz, .16, .16, .16, hot('#ff2a14', 14));
    }

    /* eConnect as a building: one lit window for each module */
    const mods = [['Incidents', 'HSE'], ['Observations', 'HSE'], ['ESL and DCD', 'Engineering'], ['Shop drawings', 'Engineering'], ['Item delivery', 'ERP, e-signatures'], ['Notifications', 'Firebase'], ['Fire alarms', 'SignalR, IoT'], ['HR self-service', 'People'], ['Chemical logs', 'Safety']];
    const bx = 21.6, bz = -4.2, bw = 8.2, wall = '#8b8378'; near.box('concrete', bx, 6.3, bz - 2.3, bw, 12.6, 4.2, wall, { edge: .03, skip: 'Z' }); near.box('concrete', bx, 12.72, bz - 2.1, bw + .5, .24, 4.9, '#a29a8e'); near.box('light', bx, 12.58, bz + .28, bw + .3, .04, .04, hot('#ffc98a', 5));
    for (let i = 0; i < 4; i++) near.box('concrete', bx - bw / 2 + .16 + i * (bw - .32) / 3, 6.3, bz - .06, .32, 12.6, .5, '#a29a8e', { edge: .025 }); for (const y of [2.28, 3.86, 5.42, 6.98, 8.9, 10.8]) near.box('concrete', bx, y, bz - .1, bw, .2, .34, '#a29a8e', { edge: .02 });
    const office = K.rooms({ wall: '#2a2c2e', cell: [2.62, 1.9], frame: [.05, .06], on: .62, cool: .45, power: .9 }); { const g = new T3.BoxGeometry(bw - .3, 5.6, .1); g.translate(bx, 9.8, bz - .2); g.setAttribute('color', new T3.Float32BufferAttribute(new Float32Array(72).fill(1), 3)); set.add(new T3.Mesh(g, office)); }
    near.box('glass', bx, 1.1, bz - .12, bw - .4, 2.2, .06); near.box('light', bx, 1.96, bz - .3, bw - 1, .03, .2, hot('#ffd9a8', 1.2)); for (let i = 0; i < 7; i++) near.box('chrome', bx - 3.3 + i * 1.1, 1.1, bz - .06, .05, 2.2, .06); near.box('steel', bx, 2.28, bz + .75, 3.3, .38, 1.5, '#1d2225', { edge: .02 }); near.box('light', bx, 2.08, bz + .75, 2.8, .015, 1.1, hot('#ffe0b4', 1.6));
    set.add(at(label(3.0, .34, d => { d.t('NAFFCO eConnect', d.w / 2, .275, .32, '#fff4e0', SIGN, 'center'); }, { clear: true, glow: 2.2, k: 240 }), bx, 2.28, bz + 1.512));
    mods.forEach((m, i) => {
      const x = bx + (i % 3 - 1) * 2.62, y = 6.2 - Math.floor(i / 3) * 1.56; near.box('black', x, y, bz - .16, 2.34, 1.36, .1, '#0a0d10');
      const w = label(2.24, 1.24, d => { const g = d.g.createLinearGradient(0, 0, 0, d.h * d.k); g.addColorStop(0, '#ffe3ae'); g.addColorStop(1, '#e59a4a'); d.g.fillStyle = g; d.g.fillRect(0, 0, d.w * d.k, d.h * d.k); d.fill('rgba(120,60,10,.18)', 0, 1.02, d.w, .22); d.t(m[0], .12, .56, .37, '#1c1408'); d.t(m[1], .12, .90, .26, '#5b2f10'); }, { glow: 1, k: 230, rough: .15 }); at(w, x, y, bz - .1); set.add(w); w.material.color.set('#000');
      answer(13.6 + i * .78, k => { const f = k > .02 && k < .98 ? (Math.sin(k * 40) > -.2 ? k : .1) : k; w.material.emissiveIntensity = f * .95; w.visible = k > .01; }, 5, 'relay', .42);
    });

    /* The numbers, on a lit totem */
    const pyl = new T3.Group(); pyl.position.set(30.8, 0, -2.9); pyl.rotation.y = -.12; set.add(pyl); const pb = new Kit(); pb.box('steel', 0, 2.62, -.22, 3.5, 5.24, .40, '#191d20', { edge: .03 }); pb.box('concrete', 0, .08, -.2, 4, .2, 1.0, '#8d867d'); for (const s of [-1.78, 1.78]) pb.box('light', s, 2.62, -.02, .03, 5.2, .03, hot('#ff7a3c', 4)); pb.build(mats, pyl);
    let shown = 0; const big = label(3.3, 1.72, d => { d.fill('#8f2411', 0, 0, d.w, d.h); d.fill('rgba(0,0,0,.18)', 0, 1.3, d.w, .42); d.t(shown + '+', .14, 1.28, 1.18, '#fff6e6', TITLE); d.t('production', d.w - .12, .78, .33, '#fff6e6', SIGN, 'right'); d.t('APIs', d.w - .12, 1.13, .33, '#fff6e6', SIGN, 'right'); }, { glow: 1.15, rough: .2 }); at(big, 0, 4.24, -.012); pyl.add(big);
    answer(25.2, k => { const n = Math.round(88 * k); if (n !== shown) { shown = n; big.redraw(); } }, 1.6, 'board', .4);
    [['8+', 'business modules', ''], ['350 ms', 'approx. to create an', 'incident with 4 to 7 files'], ['1+ year', 'at NAFFCO, 2+ years', 'in production overall']].forEach((n, i) => pyl.add(at(label(3.3, .92, d => { d.fill('#0c2a33', 0, 0, d.w, d.h); d.t(n[0], .13, .63, .48, '#ffc46b'); d.t(n[1], 1.55, n[2] ? .41 : .55, .21, '#f4efe4'); d.t(n[2], 1.55, .69, .21, '#f4efe4'); }, { k: 210, glow: .95, rough: .2 }), 0, 2.86 - i * 1.0, -.012)));

    /* Design drawings, hung on a site container */
    near.box('steel', 44.2, 1.72, -4.6, 9.4, 3.0, 2.5, '#1b4b52', { edge: .03 }); for (let i = 0; i < 62; i++) near.box('steel', 39.68 + i * .148, 1.74, -3.335, .074, 2.8, .05, '#1b4b52', { edge: .012 }); for (const y of [.3, 3.18]) near.box('steel', 44.2, y, -3.34, 9.5, .16, .12, '#153c42'); for (const x of [39.52, 48.88]) near.box('steel', x, 1.74, -3.34, .16, 3, .12, '#153c42'); for (const x of [40.5, 44.2, 47.9]) near.box('concrete', x, .1, -4.6, .7, .2, 2.2, '#8d867d');
    [['Low-level design', 'Modules, data model,', 'roles, approval rules', [[[0, 0], [.5, 0], [.5, .3], [0, .3]], [[.9, 0], [1.4, 0], [1.4, .3], [.9, .3]], [[.45, .65], [.95, .65], [.95, .95], [.45, .95]]], [[[.25, .3], [.25, .48], [1.15, .48], [1.15, .3]], [[.7, .48], [.7, .65]]]],
      ['Incident use cases', 'Several victims and', 'witnesses per report', [], 'people'],
      ['Near-miss spec', 'Routing by location,', 'roles, ownership', [[[0, .3], [.4, .3], [.4, .65], [0, .65]], [[.55, .3], [.95, .3], [.95, .65], [.55, .65]], [[1.1, .3], [1.5, .3], [1.5, .65], [1.1, .65]]], [[[.4, .47], [.55, .47]], [[.95, .47], [1.1, .47]]]]]
      .forEach((s, i) => {
        const x = 41.3 + i * 2.9, piv = new T3.Group(); piv.position.set(x, 3.12, -3.2); piv.rotation.z = [.012, -.01, .008][i]; set.add(piv);
        const m = label(2.4, 2.6, d => {
          d.fill('#1c4a86', 0, 0, d.w, d.h); for (let k = 1; k < 24; k++) { d.fill('rgba(255,255,255,.06)', k * .1, 0, .006, d.h); d.fill('rgba(255,255,255,.06)', 0, k * .108, d.w, .006); }
          d.stroke('#a9c8ea', .014, [[.08, .08], [d.w - .08, .08], [d.w - .08, d.h - .08], [.08, d.h - .08]], true); d.t(s[0], .2, .46, .33, '#ffffff'); d.t(s[1], .2, .78, .225, '#d5e4f5'); d.t(s[2], .2, 1.04, .225, '#d5e4f5'); const o = p => p.map(q => [q[0] + .45, q[1] + 1.32]);
          if (s[4] === 'people') for (let k = 0; k < 3; k++) { const cx = .62 + k * .58, c = []; for (let a = 0; a <= 20; a++) c.push([cx + Math.cos(a / 20 * TAU) * .13, 1.5 + Math.sin(a / 20 * TAU) * .13]); d.stroke('#fff', .024, c); const q = []; for (let a = 0; a <= 12; a++) q.push([cx - Math.cos(a / 12 * Math.PI) * .22, 2.15 - Math.sin(a / 12 * Math.PI) * .42]); d.stroke('#fff', .024, q); }
          else { s[3].forEach(p => d.stroke('#fff', .024, o(p), true)); s[4].forEach(p => d.stroke('#fff', .018, o(p))); } d.grit(i + 11);
        }, { k: 220, rough: .8, glow: .20 }); m.material.color.set('#fff'); m.geometry.translate(0, -1.3, 0); piv.add(m); const pin = new T3.Mesh(new T3.CylinderGeometry(.05, .05, 2.5, 14).rotateZ(Math.PI / 2), mats.chrome); pin.geometry.setAttribute('color', new T3.Float32BufferAttribute(new Float32Array(pin.geometry.attributes.position.count * 3).fill(1), 3)); pin.castShadow = true; piv.add(pin);
        near.box('steel', x, 3.52, -2.86, 1.5, .06, .12, '#1d2225'); near.box('light', x, 3.485, -2.86, 1.4, .015, .08, hot('#fff0d4', 6)); near.tube('steel', [x, 3.52, -3.3], [x, 3.52, -2.86], .02, .02, '#1d2225', 6);
        answer(39 + i * 1.7, k => { m.scale.y = Math.max(.02, smooth(k)); }, 2.6, 'paper', .5);
      });

    /* Near-miss routing on overhead road signs */
    [['Anyone reports it', 'Any eConnect user or', 'HSE Safety Officer'], ['Assistant Manager', 'Matched to the', 'location’s category'], ['Safety Officer', 'Assigned to', 'follow it up']].forEach((g, i) => {
      const x = 55.4 + i * 3.55, y = [5.1, 4.6, 3.95][i], H = 1.34, W = 3.5; near.box('steel:bare', x, (y + .75) / 2, -2.7, .28, y + .75, .28, '#aeb2b4', { edge: .02 }); near.box('concrete', x, .16, -2.7, .8, .36, .8, '#8d867d'); for (const k of [y - .45, y + .45]) near.box('steel:bare', x, k, -.3, .14, .14, 4.8, '#aeb2b4');
      near.box('steel', x - .12, y, .4, .08, H, W, '#2c3236'); near.box('steel', x - .42, y + H / 2 + .1, .4, .1, .06, W * .8, '#1d2225'); near.box('light', x - .42, y + H / 2 + .06, .4, .06, .015, W * .76, hot('#ffffff', 5));
      set.add(at(label(W, H, d => { d.fill('#0f5c34', 0, 0, d.w, d.h); d.stroke('#f4f4ee', .03, [[.07, .07], [d.w - .07, .07], [d.w - .07, d.h - .07], [.07, d.h - .07]], true); d.t(g[0], .22, .5, .4, '#ffffff'); d.t(g[1], .22, .83, .28, '#ffffff'); d.t(g[2], .22, 1.13, .28, '#ffffff'); d.stroke('#ffffff', .06, [[3.08, 1.06], [3.08, .46]]); d.stroke('#ffffff', .06, [[2.9, .65], [3.08, .45], [3.26, .65]]); }, { k: 230, glow: .55, rough: .35 }), x - .165, y, .4, -Math.PI / 2));
    });

    /* The bench by the creek */
    for (const k of [-1.05, 1.05]) { near.box('concrete', B + k, .2, .33, .16, .4, .52, '#a29a8e', { edge: .02 }); } for (let i = 0; i < 4; i++) near.box('wood:lac', B, .435, .10 + i * .145, 2.7, .05, .125, '#c79c78', { edge: .01, turn: true }); near.box('light', B, .385, .32, 2.4, .012, .04, hot('#ffb060', 3.4));
    near.add('plaster', new T3.CylinderGeometry(.043, .034, .115, 24), '#efe9dd', B + .72, .52, .3); near.add('black', new T3.CylinderGeometry(.045, .045, .014, 24), '#22252a', B + .72, .583, .3); near.add('plaster', new T3.CylinderGeometry(.0425, .038, .05, 24), '#7d5a44', B + .72, .515, .3);

    /* The street behind: buildings with rooms, parked and passing cars */
    const block = K.rooms({ wall: '#5d564d', cell: [2.4, 3.2], frame: [.14, .2], on: .42, cool: .72, power: .8 }), glassy = K.rooms({ wall: '#22282c', cell: [1.7, 3.4], frame: [.04, .06], on: .5, cool: .5, power: .75 });
    const houses = (list, mat) => { const p = [], n = [], c = [], ix = []; for (const [x, w, h, z, d, s] of list) { const g = new T3.BoxGeometry(w, h, d); g.translate(x, h / 2, z + d / 2); const st = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (let i = 0; i < 24; i++) c.push(s, s, s); for (const k of g.index.array) ix.push(st + k); } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(c, 3)); g.setIndex(ix); const m = new T3.Mesh(g, mat); m.receiveShadow = true; set.add(m); };
    const a = [], b2 = []; for (let x = -40, i = 0; x < 175; i++) { const w = 9 + r() * 9; if (x + w > P0 - 1 && x < P1 + 1) { x = P1 + 1.5; continue; } const h = 3.2 * Math.round(4 + r() * 11); (i % 2 ? a : b2).push([x + w / 2, w - .4, h, 19 + r() * 1.5, 12, .7 + r() * .6]); near.box('concrete', x + w / 2, 3.5, 18.9, w - .2, .35, 1.4, '#6d675f'); near.box('light', x + w / 2, 3.3, 18.3, w - .8, .04, .06, hot(['#ffb060', '#6fd0ff', '#ff6a4a', '#ffe0b0'][i % 4], 3)); x += w; } houses(a, block); houses(b2, glassy);
    near.build(mats, set);
    const cars = carFile ? traffic(set, carFile, q) : { move() {} };
    const steam = K.mist(tex, 6, (o, i, r2) => { o.position.set(B + .72 + (r2() - .5) * .04, .68 + i * .05, .3); o.scale.set(.10 + i * .02, .16, 1); }, { strength: .0 });
    const haze = K.mist(tex, q.low ? 8 : 18, (o, i, r2) => { o.position.set(-10 + r2() * 120, .8 + r2() * 1.6, -14 + r2() * 28); const s = 12 + r2() * 14; o.scale.set(s, s * .2, 1); }, { strength: .10, seed: 9 }); set.add(haze);
    set.userData = { hide, strata, answers, lamps, P0, P1, level: 0, cars, move: t => { cars.move(t); } };
    return set;
  }

  // Cars: "Car Concept" by Darmstadt Graphics Group, simplified. See assets/CREDITS.md
  function traffic(set, file, q) {
    const std = o => { const m = new T3.MeshStandardMaterial(o); m.onBeforeCompile = K.withAir; return m; };
    const paint = c => { const m = new T3.MeshPhysicalMaterial({ color: c, metalness: .55, roughness: .38, clearcoat: 1, clearcoatRoughness: .04 }); m.onBeforeCompile = K.withAir; return m; };
    const geo = {}; for (const k in file.meshes) geo[k] = window.Man.geometry(T3, file, file.meshes[k]).rotateX(-Math.PI / 2);
    const shared = { trim: std({ color: '#0b0c0e', roughness: .35 }), dark: std({ color: '#08090a', roughness: .6 }), glass: std({ color: '#050708', metalness: .3, roughness: .04 }), rim: std({ color: '#8d9196', metalness: .9, roughness: .28 }), head: new T3.MeshBasicMaterial({ color: hot('#e8f2ff', 9) }), tail: new T3.MeshBasicMaterial({ color: hot('#ff1c0c', 5) }) };
    const make = c => { const g = new T3.Group(), body = paint(c); for (const k in geo) { const m = new T3.Mesh(geo[k], k === 'paint' ? body : shared[k] || shared.dark); m.castShadow = k === 'paint' || k === 'trim'; g.add(m); } return g; };
    const park = (c, x, z, turn, y) => { const g = make(c); g.position.set(x, y === undefined ? -.115 : y, z); g.rotation.y = turn; set.add(g); return g; };
    park('#7a0d0a', 84.0, -3.4, Math.PI / 2 + .42, 0); park('#101820', 58.6, 5.0, Math.PI / 2 + .03); if (!q.low) park('#b9bdc0', 44.5, 12.9, -Math.PI / 2);
    const run = [['#c9ccd0', 10.6, -1, 13, 0], ['#0e2a4a', 10.9, -1, 11, 55]].slice(0, q.low ? 1 : 2).map(([c, z, d, v, o]) => ({ g: park(c, 0, z, d > 0 ? Math.PI / 2 : -Math.PI / 2), d, v, o }));
    return { move(t) { for (const c of run) { const s = (t * c.v + c.o) % 150; c.g.position.x = c.d > 0 ? -70 + s : 170 - s; c.g.visible = !(c.g.position.x > 60 && c.g.position.x < 80); if (c.g.position.x < 80) c.g.visible = false; } } };
  }

  function build(scene, tex, q, carFile) {
    const mats = surfaces(tex); for (const k in mats) if (!mats[k].onBeforeCompile || !/withAir|air/.test(String(mats[k].onBeforeCompile))) { const m = mats[k]; m.onBeforeCompile = K.withAir; }
    return { mats, kashmir: kashmir(scene, tex, mats, q), dubai: dubai(scene, tex, mats, q, carFile), plane: plane(scene, tex, mats), redraw: () => K.labels.forEach(l => l.redraw()) };
  }
  window.World = { build };
})();
