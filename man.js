/*
  Him: a modelled, clothed body. The body, the hoodie and the trousers come from assets/man.bin.
  His walk is motion capture; the way the cloth moves was simulated once and is stored as shapes that this file blends.
  The file keeps its own axes: z up, he faces -y. A turned group puts him into the film's axes: y up, he faces +x.
*/
(function () {
  'use strict';
  const TYPES = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, f4: Float32Array };

  // A .bin file is a small JSON header, then the numbers it describes
  function unpack(buffer) {
    const size = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
    head.get = ([at, n, type]) => new TYPES[type](buffer, 4 + size + at, n);
    return head;
  }
  function geometry(THREE, file, m) {
    const g = new THREE.BufferGeometry(), q = file.get(m.pos), p = new Float32Array(m.n * 3);
    for (let i = 0; i < p.length; i++) p[i] = m.lo[i % 3] + q[i] / 65535 * m.size[i % 3];
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(file.get(m.idx), 1));
    if (m.nor) g.setAttribute('normal', new THREE.BufferAttribute(file.get(m.nor), 3, true)); else g.computeVertexNormals();
    return g;
  }

  /* ---------- Small vector helpers, on plain arrays ---------- */
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  function rot(q, o, x, y, z, out) {                    // turn (x, y, z) by the quaternion at q[o]
    const a = q[o], b = q[o + 1], c = q[o + 2], w = q[o + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
    out[0] = x + w * tx + b * tz - c * ty; out[1] = y + w * ty + c * tx - a * tz; out[2] = z + w * tz + a * ty - b * tx; return out;
  }
  function mixQ(q, o, b, bo, t) {                       // q[o] moves towards b[bo]
    const s = q[o] * b[bo] + q[o + 1] * b[bo + 1] + q[o + 2] * b[bo + 2] + q[o + 3] * b[bo + 3] < 0 ? -1 : 1; let l = 0;
    for (let i = 0; i < 4; i++) { q[o + i] = q[o + i] * (1 - t) + s * b[bo + i] * t; l += q[o + i] * q[o + i]; }
    l = 1 / Math.sqrt(l); for (let i = 0; i < 4; i++) q[o + i] *= l;
  }
  function mulQ(q, o, ax, ay, az, aw) {                 // q[o] = a * q[o]
    const x = q[o], y = q[o + 1], z = q[o + 2], w = q[o + 3];
    q[o] = aw * x + ax * w + ay * z - az * y; q[o + 1] = aw * y - ax * z + ay * w + az * x; q[o + 2] = aw * z + ax * y - ay * x + az * w; q[o + 3] = aw * w - ax * x - ay * y - az * z;
  }
  const norm = v => { const l = 1 / Math.hypot(v[0], v[1], v[2]); v[0] *= l; v[1] *= l; v[2] *= l; return v; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function fromBasis(x, y, z, q, o) {                   // columns x, y, z to a quaternion
    const t = x[0] + y[1] + z[2]; let s;
    if (t > 0) { s = Math.sqrt(t + 1) * 2; q[o + 3] = s / 4; q[o] = (y[2] - z[1]) / s; q[o + 1] = (z[0] - x[2]) / s; q[o + 2] = (x[1] - y[0]) / s; }
    else if (x[0] > y[1] && x[0] > z[2]) { s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q[o + 3] = (y[2] - z[1]) / s; q[o] = s / 4; q[o + 1] = (y[0] + x[1]) / s; q[o + 2] = (z[0] + x[2]) / s; }
    else if (y[1] > z[2]) { s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q[o + 3] = (z[0] - x[2]) / s; q[o] = (y[0] + x[1]) / s; q[o + 1] = s / 4; q[o + 2] = (z[1] + y[2]) / s; }
    else { s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q[o + 3] = (x[1] - y[0]) / s; q[o] = (z[0] + x[2]) / s; q[o + 1] = (z[1] + y[2]) / s; q[o + 2] = s / 4; }
  }

  /* ---------- Cloth, skin and leather ---------- */
  const TRIPLANAR = `
    varying vec3 vRest; varying vec3 vRestN; varying float vAo; varying float vTag;
    uniform sampler2D weave; uniform float weaveScale, weaveDepth, fuzz; uniform sampler2D print;
    vec3 weaveAt(vec3 p, vec3 w){ return texture2D(weave,p.yz).xyz*w.x+texture2D(weave,p.xz).xyz*w.y+texture2D(weave,p.xy).xyz*w.z; }`;
  function fabric(THREE, o) {
    const m = new THREE.MeshStandardMaterial({ color: o.color, roughness: o.rough, metalness: 0, side: o.double ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: 1 });
    const u = { weave: { value: o.weave }, weaveScale: { value: o.scale }, weaveDepth: { value: o.depth }, fuzz: { value: o.fuzz || 0 }, print: { value: o.print || null } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; attribute float tag; varying vec3 vRest; varying vec3 vRestN; varying float vAo; varying float vTag;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position; vRestN=normal; vAo=ao; vTag=tag;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + TRIPLANAR)
        .replace('#include <color_fragment>', `
          vec3 tw=pow(abs(normalize(vRestN)),vec3(4.)); tw/=tw.x+tw.y+tw.z;
          vec3 wv=weaveAt(vRest*weaveScale,tw), wide=weaveAt(vRest*2.3,tw);
          ${o.skin ? `
            float fold=1.; vec3 sk=diffuseColor.rgb; sk*=.86+.28*wide.z; sk=mix(sk*vec3(.80,.52,.45),sk,smoothstep(.25,.75,vAo));
            float brow=smoothstep(.0085,.004,abs(vRest.z-1.7815+abs(abs(vRest.x)-.034)*.20))*smoothstep(.056,.048,abs(vRest.x))*smoothstep(.008,.014,abs(vRest.x))*step(vRest.y,-.09);
            float lid=smoothstep(.013,.006,length(vec2((abs(vRest.x)-.031)*.62,vRest.z-1.7665)))*step(vRest.y,-.09);
            sk=mix(sk,sk*vec3(.42,.36,.36),lid*.75); sk=mix(sk,vec3(.012,.009,.008),brow*.94); diffuseColor.rgb=sk;` : `
            diffuseColor.rgb*=.80+.40*wv.z*(.7+.6*wide.z);
            float rib=vTag*(.5+.5*sin(${o.ribs || '0.'})); diffuseColor.rgb*=1.-.45*rib;`}
          ${o.print ? `
            vec2 pu=vec2((.185-vRest.x)/.37,(vRest.z-1.352)/.092);
            if(vRest.y>0.&&pu.x>0.&&pu.x<1.&&pu.y>0.&&pu.y<1.){ float k=texture2D(print,pu).r*smoothstep(.25,.5,wv.z+wide.z*.35); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.47,.42),k*.88); }` : ''}
          diffuseColor.rgb*=mix(.62,1.,smoothstep(0.,.7,vAo));`)
        .replace('#include <normal_fragment_maps>', `
          { vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); vec3 rx=dFdx(vRest), ry=dFdy(vRest);
            vec2 uv2=tw.y>.5?vec2(0.,2.):tw.x>.5?vec2(1.,2.):vec2(0.,1.);
            vec2 a=vec2(rx[int(uv2.x)],rx[int(uv2.y)]), b=vec2(ry[int(uv2.x)],ry[int(uv2.y)]);
            vec3 T=normalize(px*b.y-py*a.y+1e-9), Bt=normalize(py*a.x-px*b.x+1e-9); float s=sign(a.x*b.y-a.y*b.x);
            float near=clamp(1.6-length(fwidth(vRest))*weaveScale*90.,0.,1.);
            vec2 t=(wv.xy*2.-1.)*weaveDepth*near; normal=normalize(normal+s*(T*t.x+Bt*t.y)); }`)
        .replace('#include <aomap_fragment>', `
          reflectedLight.indirectDiffuse*=mix(.25,1.,vAo); reflectedLight.indirectSpecular*=vAo*vAo; reflectedLight.directDiffuse*=smoothstep(-.1,.45,vAo);`)
        .replace('#include <opaque_fragment>', `
          { float e=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.); outgoingLight+=fuzz*e*vAo*(reflectedLight.indirectDiffuse+reflectedLight.directDiffuse)*2.; }
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'fabric' + [!!o.skin, !!o.print, o.ribs].join(); return m;
  }

  function mount(THREE, scene, file, tex) {
    const root = new THREE.Group(), inner = new THREE.Group(); root.add(inner); scene.add(root);
    inner.matrixAutoUpdate = false; inner.matrix.set(0, -1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, 0, 0, 0, 1);
    const bones = file.bones, J = bones.length, par = file.par, H = file.heads, ix = k => bones.indexOf(k);
    const skeleton = new THREE.Skeleton(bones.map(() => new THREE.Bone())); skeleton.update = () => {};
    skeleton.computeBoneTexture(); const G = skeleton.boneMatrices;

    // His name on the back of the hoodie
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 254; const print = new THREE.CanvasTexture(cv);
    const redraw = () => { const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 254); c.fillStyle = '#fff'; c.font = "600 250px 'Barlow Condensed','Arial Narrow',Arial,sans-serif"; c.textAlign = 'center'; const w = c.measureText('HIMAYAT').width; c.save(); c.translate(512, 216); c.scale(980 / w, 1); c.fillText('HIMAYAT', 0, 0); c.restore(); print.needsUpdate = true; };
    redraw();
    const mats = {
      hoodie: fabric(THREE, { color: '#33363b', rough: .92, weave: tex.knit, scale: 7, depth: .55, fuzz: .55, double: true, print, ribs: 'atan(vRest.x,vRest.y)*150.' }),
      trousers: fabric(THREE, { color: '#3b3a37', rough: .86, weave: tex.knit, scale: 13, depth: .35, fuzz: .2, double: true }),
      skin: fabric(THREE, { color: '#b27a56', rough: .52, weave: tex.leather, scale: 9, depth: .10, skin: true }),
      mask: fabric(THREE, { color: '#17181b', rough: .8, weave: tex.knit, scale: 15, depth: .3, fuzz: .3, double: true }),
      boots: fabric(THREE, { color: '#2b1d14', rough: .42, weave: tex.leather, scale: 8, depth: .35 })
    };
    const cloth = {};
    for (const k of Object.keys(file.meshes)) {
      const m = file.meshes[k], g = geometry(THREE, file, m), n = m.n;
      const at = (name, a, s, normed) => g.setAttribute(name, new THREE.BufferAttribute(a, s, normed));
      at('skinIndex', file.get(m.j), 4, false); at('skinWeight', file.get(m.w), 4, true); at('ao', file.get(m.ao), 1, true); at('tag', m.tag ? file.get(m.tag) : new Uint8Array(n), 1, true);
      if (m.morph) {                                    // the shapes of the cloth, and how each one turns its surface
        const base = g.attributes.position.array, nb = g.attributes.normal.array, tmp = new THREE.BufferGeometry(); tmp.setIndex(g.index);
        const ps = [], ns = [];
        for (const [s, ref] of m.morph) {
          const q = file.get(ref), k2 = s / (q instanceof Int8Array ? 127 : 32767), d = new Float32Array(n * 3), p = new Float32Array(n * 3);
          for (let i = 0; i < d.length; i++) { d[i] = q[i] * k2; p[i] = base[i] + d[i]; }
          tmp.setAttribute('position', new THREE.BufferAttribute(p, 3)); tmp.deleteAttribute('normal'); tmp.computeVertexNormals();
          const e = tmp.attributes.normal.array.slice(); for (let i = 0; i < e.length; i++) e[i] -= nb[i];
          ps.push(new THREE.BufferAttribute(d, 3)); ns.push(new THREE.BufferAttribute(e, 3));
        }
        g.morphAttributes.position = ps; g.morphAttributes.normal = ns; g.morphTargetsRelative = true;
      }
      const o = new THREE.SkinnedMesh(g, mats[k]); o.bindMode = 'detached'; o.bind(skeleton, new THREE.Matrix4()); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; inner.add(o);
      if (m.morph) cloth[k] = { o, coef: file.get(file.walk.coef[k]), nb: m.morph.length - 2 };
    }
    // Eyes: dark iris, white, and a wet highlight
    const eyeMat = new THREE.MeshStandardMaterial({ roughness: .06 }), head = new THREE.Group(); head.matrixAutoUpdate = false; inner.add(head);
    eyeMat.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=normalize(position);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <color_fragment>', 'float r=length(vE.xz)+step(0.,vE.y); diffuseColor.rgb=mix(vec3(.035,.018,.01),vec3(.52,.47,.44),smoothstep(.40,.46,r)); diffuseColor.rgb*=smoothstep(.12,.2,r)*.95+.05; diffuseColor.rgb*=.5;');
    };
    for (const e of file.eyes) { const o = new THREE.Mesh(new THREE.SphereGeometry(e[3] * .97, 20, 14), eyeMat); o.position.set(e[0], e[1], e[2]); head.add(o); }

    /* ---------- His laptop, on his knees at the end ---------- */
    const lap = new THREE.Group(); lap.visible = false; root.add(lap);
    const alu = new THREE.MeshStandardMaterial({ color: '#8f949a', roughness: .32, metalness: .9 }), black = new THREE.MeshStandardMaterial({ color: '#0b0c0e', roughness: .5 });
    const lid = new THREE.Group(), b1 = new THREE.Mesh(new THREE.BoxGeometry(.235, .014, .335), alu), keys = new THREE.Mesh(new THREE.BoxGeometry(.11, .002, .29), black), b2 = new THREE.Mesh(new THREE.BoxGeometry(.006, .222, .335), alu);
    keys.position.set(.03, .0078, 0); b2.position.y = .111; lid.position.set(.1175, .008, 0); lid.rotation.z = -.30; lid.add(b2); lap.add(b1, keys, lid);
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 330; const screenTex = new THREE.CanvasTexture(sc); screenTex.colorSpace = THREE.SRGBColorSpace;
    { const c = sc.getContext('2d'); c.fillStyle = '#10151d'; c.fillRect(0, 0, 512, 330); c.fillStyle = '#18202b'; c.fillRect(0, 0, 92, 330); const cols = ['#6fb3d9', '#d9a86f', '#9fd38a', '#c9d1d9', '#c58ae0']; let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 21; i++) { let x = 112 + [0, 16, 32, 32, 48, 32, 16][i % 7]; const n = 2 + Math.floor(rnd() * 4); for (let k = 0; k < n && x < 470; k++) { const w = 18 + rnd() * 66; c.fillStyle = cols[Math.floor(rnd() * 5)]; c.fillRect(x, 16 + i * 14.6, w, 6); x += w + 9; } c.fillStyle = '#4b5663'; if (i < 16) c.fillRect(14, 18 + i * 17, 26 + rnd() * 44, 5); } }
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(.318, .204), new THREE.MeshStandardMaterial({ color: '#000', roughness: .25, emissive: '#fff', emissiveMap: screenTex, emissiveIntensity: 1.6 }));
    screen.rotation.y = -Math.PI / 2; screen.position.set(-.0036, .112, 0); lid.add(screen);
    lap.traverse(o => { o.castShadow = true; });

    /* ---------- Movement ---------- */
    const N = file.walk.n, WQ = file.get(file.walk.q), WH = file.get(file.walk.hips), SQ = file.get(file.sit.q), SH = file.sit.hips, S = file.stride;
    const Q = new Float32Array(J * 4), P = Array.from({ length: J }, () => [0, 0, 0]), hips = [0, 0, 0], tmp = [0, 0, 0];
    const rest = { L: H[ix('foot.L')], R: H[ix('foot.R')] }, legs = {}, ident = [0, 0, 0, 1];
    for (const s of ['L', 'R']) {
      const t = ix('thigh.' + s), k = ix('shin.' + s), f = ix('foot.' + s), d = (a, b) => [H[b][0] - H[a][0], H[b][1] - H[a][1], H[b][2] - H[a][2]], len = v => Math.hypot(...v);
      const L = legs[s] = { t, k, f, toe: ix('toe.' + s), sg: s === 'L' ? 1 : -1, a: len(d(t, k)), b: len(d(k, f)), da: norm(d(t, k)), db: norm(d(k, f)), track: [] };
      for (let i = 0; i < N; i++) {                     // where the ankle goes in the recorded walk
        const chain = [ix('hips'), t, k, f]; let x = [WH[i * 3], WH[i * 3 + 1], WH[i * 3 + 2]];
        for (let c = 1; c < 4; c++) { const a = chain[c - 1], b = chain[c]; rot(WQ, (i * J + a) * 4, H[b][0] - H[a][0], H[b][1] - H[a][1], H[b][2] - H[a][2], tmp); x = [x[0] + tmp[0], x[1] + tmp[1], x[2] + tmp[2]]; }
        L.track.push(x);
      }
      // The part of the cycle in which the foot stands on the ground
      const dy = i => L.track[(i + 1) % N][1] - L.track[i % N][1], on = i => Math.abs(dy(i) - S / N) < S / N * .12; let best = [0, 0];
      for (let i = 0; i < N; i++) { let j = i; while (j < i + N && on(j)) j++; if (j - i > best[1] - best[0]) best = [i, j]; }
      L.from = best[0] / N; L.upto = best[1] / N; L.front = -L.track[best[0] % N][1]; L.back = -L.track[best[1] % N][1];
    }
    const basis = (dir, sg, q) => { const z = dir, d = [sg * .1, -1, 0], k = d[0] * z[0] + d[1] * z[1]; const f = norm([d[0] - k * z[0], d[1] - k * z[1], -k * z[2]]), x = norm(cross(f, z)); fromBasis(x, cross(z, x), z, q, 0); return q; };
    for (const s of ['L', 'R']) { const L = legs[s]; L.qa = basis(L.da, L.sg, [0, 0, 0, 1]); L.qb = basis(L.db, L.sg, [0, 0, 0, 1]); }
    const tq = [0, 0, 0, 1];
    const aim = (dir, L, from, o) => {                  // turn a leg bone so that it points along dir, knee forwards
      basis(dir, L.sg, tq); const a = from; const [x, y, z, w] = [-a[0], -a[1], -a[2], a[3]], [p, q, r, s] = tq;
      Q[o] = s * x + p * w + q * z - r * y; Q[o + 1] = s * y - p * z + q * w + r * x; Q[o + 2] = s * z + p * y - q * x + r * w; Q[o + 3] = s * w - p * x - q * y - r * z;
    };
    const turnX = (name, a) => { const s = Math.sin(a / 2); mulQ(Q, ix(name) * 4, s, 0, 0, Math.cos(a / 2)); }, turnZ = (name, a) => { mulQ(Q, ix(name) * 4, 0, 0, Math.sin(a / 2), Math.cos(a / 2)); };
    const child = (j, out) => { const a = par[j]; rot(Q, a * 4, H[j][0] - H[a][0], H[j][1] - H[a][1], H[j][2] - H[a][2], tmp); out[0] = P[a][0] + tmp[0]; out[1] = P[a][1] + tmp[1]; out[2] = P[a][2] + tmp[2]; };
    const ankles = { L: [0, 0, 0], R: [0, 0, 0] };

    /*
      s: phase in walking cycles, amp 0 standing to 1 walking, stride length in metres, sit 0 to 1, time in seconds,
      look: how far he turns his head, typing, high(d): height of the ground d metres ahead of him, shuffle: turning on the spot
    */
    function pose(s) {
      const c = ((s.phase % 1) + 1) % 1 * N, i = Math.floor(c) % N, j = (i + 1) % N, t = c - Math.floor(c), amp = Math.max(s.amp || 0, (s.shuffle || 0) * .5), sit = s.sit || 0, ratio = (s.stride || S) / S * (s.shuffle ? .3 : 1);
      const up = lerp(.55, 1, smooth(ratio));           // short steps swing the arms and hips less
      for (let b = 0; b < J; b++) {
        const o = b * 4; Q[o] = ident[0]; Q[o + 1] = 0; Q[o + 2] = 0; Q[o + 3] = 1;
        const w = (i * J + b) * 4, w2 = (j * J + b) * 4; tq[0] = WQ[w]; tq[1] = WQ[w + 1]; tq[2] = WQ[w + 2]; tq[3] = WQ[w + 3]; mixQ(tq, 0, WQ, w2, t);
        mixQ(Q, o, tq, 0, amp * up); if (sit) mixQ(Q, o, SQ, o, sit);
      }
      const br = Math.sin((s.time || 0) * 1.7) * (1 - amp), k3 = amp * up;
      for (let a = 0; a < 3; a++) hips[a] = lerp(lerp(H[0][a], lerp(WH[i * 3 + a], WH[j * 3 + a], t), k3), SH[a], sit);
      if (!sit) { const sway = Math.sin((s.time || 0) * .55) * (1 - amp) * .012; hips[0] += sway; hips[2] -= (1 - amp) * .006; }
      turnX('chest', br * .010); turnX('spine2', -br * .006); for (const e of ['.L', '.R']) for (const b of ['clav', 'upper', 'upper2', 'fore', 'fore2', 'hand', 'fing', 'thumb']) turnX(b + e, br * .008);
      if (s.look) { turnZ('head', s.look); turnZ('neck', s.look * .45); }
      if (s.nod) turnX('head', s.nod);
      if (s.typing) { for (const [e, q] of [['.L', 0], ['.R', 2.1]]) { const a = Math.sin(s.time * 13 + q) * .07 * s.typing; turnX('fing' + e, a + Math.sin(s.time * 7.7 + q * 2) * .05 * s.typing); turnX('hand' + e, a * .4); } }
      P[0][0] = hips[0]; P[0][1] = hips[1]; P[0][2] = hips[2];
      // Legs: the ankle's place comes first, then hip and knee follow it
      const goal = {}; let low = 0;
      for (const e of ['L', 'R']) {
        const L = legs[e], a = L.track[i], b = L.track[j]; const r0 = rest[e]; let y = lerp(a[1], b[1], t) * ratio, z = lerp(a[2], b[2], t), x = lerp(a[0], b[0], t);
        if (s.high) {                                   // standing on a tread, or on the way from one to the next
          const ph = ((c / N - L.from) % 1 + 1) % 1, dur = L.upto - L.from, str = s.stride;
          if (ph <= dur) z += s.high(-y); else { const u = (ph - dur) / (1 - dur), gone = u * (1 - dur) * str, h0 = s.high(L.back * ratio - gone), h1 = s.high(L.front * ratio + (1 - dur) * str - gone); z = Math.max(z, r0[2]) + lerp(h0, h1, smooth(u * 1.5)) + Math.sin(Math.PI * u) * .05; }
        }
        const g = goal[e] = [lerp(r0[0], x, amp), lerp(r0[1], y, amp), lerp(r0[2] + (s.high && amp < 1 ? s.high(-r0[1]) : 0), z, amp)];
        child(L.t, P[L.t]); const D = Math.hypot(g[0] - P[L.t][0], g[1] - P[L.t][1], g[2] - P[L.t][2]), max = (L.a + L.b) * .9985; if (D > max && sit < 1) low = Math.max(low, Math.min(.12, D - max));
      }
      if (low) { hips[2] -= low * 1.08 * (1 - sit); P[0][2] = hips[2]; }
      for (let b = 1; b < J; b++) {
        child(b, P[b]);
        const e = bones[b].slice(-1), L = legs[e];
        if (!L || b !== L.t || sit === 1) continue;
        const g = goal[e], h = P[b], v = [g[0] - h[0], g[1] - h[1], g[2] - h[2]], D = Math.min(Math.hypot(...v), (L.a + L.b) * .9985), d = norm(v), ca = (L.a * L.a + D * D - L.b * L.b) / (2 * L.a * D);
        const f = [L.sg * .1, -1, 0], q = f[0] * d[0] + f[1] * d[1], fw = norm([f[0] - q * d[0], f[1] - q * d[1], -q * d[2]]), sn = Math.sqrt(Math.max(0, 1 - ca * ca)) * L.a;
        const kn = [d[0] * L.a * ca + fw[0] * sn, d[1] * L.a * ca + fw[1] * sn, d[2] * L.a * ca + fw[2] * sn], sh = [d[0] * D - kn[0], d[1] * D - kn[1], d[2] * D - kn[2]];
        const keepA = sit ? Q.slice(L.t * 4, L.t * 4 + 4) : 0, keepB = sit ? Q.slice(L.k * 4, L.k * 4 + 4) : 0;
        aim(norm(kn), L, L.qa, L.t * 4); aim(norm(sh), L, L.qb, L.k * 4);
        if (sit) { mixQ(Q, L.t * 4, SQ, L.t * 4, sit); mixQ(Q, L.k * 4, SQ, L.k * 4, sit); }
        if (keepA && keepB) { /* the seated legs were already blended in */ }
      }
      for (const e of ['L', 'R']) { const p = P[legs[e].f]; ankles[e][0] = p[0]; ankles[e][1] = p[1]; ankles[e][2] = p[2]; }
      for (let b = 0; b < J; b++) {
        const o = b * 4, m = b * 16, x = Q[o], y = Q[o + 1], z = Q[o + 2], w = Q[o + 3], h = H[b], p = P[b];
        const a = 1 - 2 * (y * y + z * z), d = 2 * (x * y - z * w), g = 2 * (x * z + y * w), B = 2 * (x * y + z * w), E = 1 - 2 * (x * x + z * z), F = 2 * (y * z - x * w), I = 2 * (x * z - y * w), K = 2 * (y * z + x * w), L = 1 - 2 * (x * x + y * y);
        G[m] = a; G[m + 1] = B; G[m + 2] = I; G[m + 3] = 0; G[m + 4] = d; G[m + 5] = E; G[m + 6] = K; G[m + 7] = 0; G[m + 8] = g; G[m + 9] = F; G[m + 10] = L; G[m + 11] = 0;
        G[m + 12] = p[0] - (a * h[0] + d * h[1] + g * h[2]); G[m + 13] = p[1] - (B * h[0] + E * h[1] + F * h[2]); G[m + 14] = p[2] - (I * h[0] + K * h[1] + L * h[2]); G[m + 15] = 1;
      }
      skeleton.boneTexture.needsUpdate = true; head.matrix.fromArray(G, ix('head') * 16); head.matrixWorldNeedsUpdate = true;
      for (const k in cloth) {
        const q = cloth[k], w = q.o.morphTargetInfluences, wk = amp * (1 - sit); w[0] = wk;
        for (let b = 0; b < q.nb; b++) w[b + 1] = lerp(q.coef[i * q.nb + b], q.coef[j * q.nb + b], t) * wk;
        w[q.nb + 1] = sit;
      }
      lap.visible = sit > .6;
      if (lap.visible) { const a = P[ix('hand.L')], b = P[ix('hand.R')]; lap.position.set(-(a[1] + b[1]) / 2 + .055, (a[2] + b[2]) / 2 - .052, -(a[0] + b[0]) / 2); lap.scale.setScalar(smooth((sit - .6) / .4)); }
    }
    function place(x, y, z, heading) { root.position.set(x, y, z); root.rotation.y = heading * Math.PI / 180; }
    // Where an ankle or the head is, in the film's axes. Used by the tests and the camera.
    const spot = (p, v) => { root.updateMatrixWorld(); return v.set(-p[1], p[2], -p[0]).applyMatrix4(root.matrixWorld); };
    pose({ phase: 0, amp: 0 });
    return { root, pose, place, redraw, lap, foot: (k, v) => spot(ankles[k], v), head: v => spot(P[ix('head')], v), legs, stride: S, mats };
  }
  window.Man = { unpack, geometry, mount };
})();
