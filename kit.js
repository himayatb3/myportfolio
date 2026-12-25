/*
  The workshop: photographed and painted surfaces, wet ground, water, fog, lettering, trees,
  and a builder that collects boxes and tubes so that each material is drawn once.
*/
(function () {
  'use strict';
  const T3 = window.THREE, TAU = Math.PI * 2;
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  // Shared by every shader in the film
  const air = { airNear: { value: new T3.Color('#a9bccb') }, airSun: { value: new T3.Color('#ffd9a8') }, airDir: { value: new T3.Vector3(0, .2, -1) }, airDens: { value: .004 }, airLow: { value: .03 }, airTop: { value: 9 }, time: { value: 0 }, mirror: { value: null }, mirrorM: { value: new T3.Matrix4() }, mirrorOn: { value: 1 }, wetness: { value: 1 } };
  const FOG_GLSL = `
    uniform vec3 airNear, airSun, airDir; uniform float airDens, airLow, airTop;
    vec3 thruAir(vec3 c, vec3 p){
      vec3 d=p-cameraPosition; float l=length(d); vec3 v=d/max(l,.001);
      float a=cameraPosition.y/airTop, b=p.y/airTop, k=b-a; float col=abs(k)>.001?(exp(-max(a,0.))-exp(-max(b,0.)))/k:exp(-max(a,0.));
      float od=l*(airDens+airLow*clamp(col,0.,1.)); float s=max(dot(v,airDir),0.);
      vec3 f=mix(airNear,airSun,pow(s,5.)*.75+pow(s,60.)*.25); return mix(f,c,exp(-od)); }`;
  // three.js has fog built in. This replaces it with fog that lies low and glows towards the sun.
  T3.ShaderChunk.fog_pars_vertex = 'varying vec3 vAir;';
  T3.ShaderChunk.fog_vertex = 'vAir=mvPosition.xyz;';
  T3.ShaderChunk.fog_pars_fragment = 'varying vec3 vAir;' + FOG_GLSL;
  T3.ShaderChunk.fog_fragment = 'if(!(dot(gl_FragColor.rgb,vec3(1.))<9e4&&dot(gl_FragColor.rgb,vec3(1.))>-9e4)) gl_FragColor.rgb=vec3(0.); gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,200.); gl_FragColor.rgb=thruAir(gl_FragColor.rgb,cameraPosition+vAir*mat3(viewMatrix));';
  const withAir = s => Object.assign(s.uniforms, air);

  const NOISE = `
    float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float n21(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){return n21(p)*.5+n21(p*2.03+7.)*.27+n21(p*4.1+3.)*.15+n21(p*8.3)*.08;}`;

  // Rings where drops of rain land in a puddle
  const RIPPLE = `
    vec2 ripples(vec2 p,float t){ vec2 o=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(k==0?1.7:2.6)+float(k)*17.3; vec2 c=floor(q); float s=h21(c+floor(t*.9+h21(c+3.7))*1.37), a=fract(t*.9+h21(c+3.7)); vec2 m=vec2(.3)+.4*vec2(s,fract(s*57.3)); vec2 d=fract(q)-m; float l=length(d), w=sin((l-a*.42)*78.)*exp(-pow((l-a*.42)*16.,2.))*(1.-a)*step(s,.62); o+=d/max(l,.01)*w; } return o*.34; }`;

  /* ---------- Surfaces ---------- */
  // Each surface has a colour picture and a second picture: surface direction in red and green, roughness in blue.
  const TILE = { asphalt: 3.4, paving: 2.4, concrete: 3, wood: 1.6, stone: 2.2, plaster: 3, steel: 2.6, rock: 2.6, grass: 2.4, bark: 1 };
  function surface(tex, name, o) {
    o = Object.assign({ color: '#fff', rough: 1, metal: 0, bump: 1, wet: 0, vertex: true }, o);
    const m = new T3.MeshStandardMaterial({ map: tex[name + '_c'], normalMap: tex[name + '_n'], color: o.color, metalness: o.metal, vertexColors: o.vertex, side: o.side || T3.FrontSide, envMapIntensity: o.env || 1 });
    m.normalScale.set(o.bump, o.bump);
    const u = { rk: { value: o.rough }, wetK: { value: o.wet }, pud: { value: o.puddles === undefined ? .5 : o.puddles } };
    m.onBeforeCompile = s => {
      withAir(s); Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          q=instanceMatrix*q;
        #endif
        vW=(modelMatrix*q).xyz; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float rk,wetK,pud,wetness,mirrorOn; uniform sampler2D mirror; uniform mat4 mirrorM; float wet=0., pool=0.; uniform float time;` + NOISE + RIPPLE)
        .replace('#include <map_fragment>', `
          #include <map_fragment>
          ${o.far === false ? '' : 'diffuseColor.rgb*=.72+.56*texture2D(map,vMapUv*.173+.31).g/max(.12,texture2D(map,vMapUv*.173+.31,6.).g);'}
          ${o.wet ? `{ float n=fbm(vW.xz*vec2(.42,.62)); pool=smoothstep(1.-pud,1.-pud+.13,n+.18)*wetness; wet=wetK*wetness; pool*=wetK; diffuseColor.rgb*=mix(1.,.60,max(wet*.8,pool)); }` : ''}`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(rk*texture2D(normalMap,vNormalMapUv).z*1.25,.04,1.); ${o.wet ? 'roughnessFactor=mix(mix(roughnessFactor,roughnessFactor*.42,wet),.05,pool);' : ''}`)
        .replace('#include <normal_fragment_maps>', `{ vec3 q=texture2D(normalMap,vNormalMapUv).xyz; vec2 t=(q.xy*2.-1.)*normalScale*(1.-pool*.94); ${o.wet ? 'if(pool>.02&&length(vViewPosition)<16.) t+=ripples(vW.xz,time)*pool*wetness*smoothstep(16.,6.,length(vViewPosition));' : ''} normal=normalize(tbn*vec3(t,1.)); }`)
        .replace('#include <opaque_fragment>', o.wet ? `
          if(mirrorOn>.5&&vW.y>-.2){ vec3 V=normalize(cameraPosition-vW), Nw=normalize(normal*mat3(viewMatrix)); vec4 q=mirrorM*vec4(vW,1.); vec2 st=q.xy/q.w+Nw.xz*vec2(.06,.10)*(1.-pool*.8);
            float up=clamp(dot(V,Nw),0.,1.), F=.028+.972*pow(1.-up,5.), k=max(pool,wet*.62), lod=mix(4.2,.6,pool);
            vec3 r=textureLod(mirror,st,lod).rgb*.6+textureLod(mirror,st+vec2(0.,.022*(1.-pool)),lod+1.).rgb*.4;
            outgoingLight=outgoingLight-totalSpecular*k*.75+r*clamp(F*1.35+.02,0.,1.)*k; }
          #include <opaque_fragment>` : '#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'surf' + [o.wet > 0, o.far, o.side].join();
    return m;
  }

  /* ---------- Builder ---------- */
  class Kit {
    constructor() { this.parts = {}; this.tint = new T3.Color(); }
    bag(mat) { return this.parts[mat] || (this.parts[mat] = { p: [], n: [], u: [], c: [], i: [] }); }
    // Box with softened edges, textured in metres
    box(mat, x, y, z, w, h, d, tint, o) {
      o = o || {}; const b = this.bag(mat), c = this.tint.set(tint || '#fff'), e = Math.min(o.edge === undefined ? .012 : o.edge, w / 4, h / 4, d / 4), s = 1 / (TILE[mat.split(':')[0]] || 1), H = [w / 2, h / 2, d / 2], start = b.p.length / 3, tm = o.m;
      const q = new T3.Vector3(), n = new T3.Vector3(), at = new T3.Vector3(x, y, z), nm = tm ? new T3.Matrix3().getNormalMatrix(tm) : null, off = o.off || 0;
      const corner = (sx, sy, sz, ax) => start + ((sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)) * 3 + ax;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let ax = 0; ax < 3; ax++) {
        const v = [sx * (H[0] - (ax === 0 ? 0 : e)), sy * (H[1] - (ax === 1 ? 0 : e)), sz * (H[2] - (ax === 2 ? 0 : e))];
        q.set(...v); n.set(ax === 0 ? sx : 0, ax === 1 ? sy : 0, ax === 2 ? sz : 0); if (tm) { q.applyMatrix4(tm); n.applyMatrix3(nm).normalize(); } q.add(at);
        const wx = o.local ? v[0] : v[0] + x, wy = o.local ? v[1] : v[1] + y, wz = o.local ? v[2] : v[2] + z, uv = ax === 0 ? [wz, wy] : ax === 1 ? [wx, wz] : [wx, wy]; if (o.turn) uv.reverse();
        b.p.push(q.x, q.y, q.z); b.n.push(n.x, n.y, n.z); b.u.push(uv[0] * s + off, uv[1] * s); b.c.push(c.r, c.g, c.b);
      }
      const quad = (a, b2, c2, d2, out) => { const P = k => new T3.Vector3(b.p[k * 3], b.p[k * 3 + 1], b.p[k * 3 + 2]), f = P(b2).sub(P(a)).cross(P(c2).sub(P(a))); if (f.dot(out) < 0) b.i.push(a, c2, b2, a, d2, c2); else b.i.push(a, b2, c2, a, c2, d2); };
      const dir = (i, j, k) => { const v = new T3.Vector3(i, j, k); return tm ? v.applyMatrix3(nm) : v; };
      for (const t of [-1, 1]) {
        if (!(o.skip || '').includes(t > 0 ? 'X' : 'x')) quad(corner(t, -1, -1, 0), corner(t, 1, -1, 0), corner(t, 1, 1, 0), corner(t, -1, 1, 0), dir(t, 0, 0));
        if (!(o.skip || '').includes(t > 0 ? 'Y' : 'y')) quad(corner(-1, t, -1, 1), corner(1, t, -1, 1), corner(1, t, 1, 1), corner(-1, t, 1, 1), dir(0, t, 0));
        if (!(o.skip || '').includes(t > 0 ? 'Z' : 'z')) quad(corner(-1, -1, t, 2), corner(1, -1, t, 2), corner(1, 1, t, 2), corner(-1, 1, t, 2), dir(0, 0, t));
      }
      if (e > 0) for (const a of [-1, 1]) for (const c2 of [-1, 1]) {
        quad(corner(a, c2, -1, 0), corner(a, c2, 1, 0), corner(a, c2, 1, 1), corner(a, c2, -1, 1), dir(a, c2, 0));
        quad(corner(a, -1, c2, 0), corner(a, 1, c2, 0), corner(a, 1, c2, 2), corner(a, -1, c2, 2), dir(a, 0, c2));
        quad(corner(-1, a, c2, 1), corner(1, a, c2, 1), corner(1, a, c2, 2), corner(-1, a, c2, 2), dir(0, a, c2));
      }
      return this;
    }
    slab(mat, x0, x1, y0, y1, z0, z1, tint, o) { return this.box(mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, tint, o); }
    // Any other shape. uv in metres comes from the shape's own size.
    add(mat, g, tint, x, y, z, o) {
      o = o || {}; const b = this.bag(mat), c = this.tint.set(tint || '#fff'), start = b.p.length / 3; g = g.clone();
      if (o.s) g.scale(...o.s); if (o.r) { g.rotateX(o.r[0]); g.rotateY(o.r[1]); g.rotateZ(o.r[2]); } if (o.q) g.applyQuaternion(o.q); if (o.s && !o.keep) { /* normals were corrected by scale */ } g.translate(x || 0, y || 0, z || 0);
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, k = o.uv || [1, 1];
      for (let i = 0; i < p.count; i++) { b.p.push(p.getX(i), p.getY(i), p.getZ(i)); b.n.push(n.getX(i), n.getY(i), n.getZ(i)); b.u.push(u ? u.getX(i) * k[0] : 0, u ? u.getY(i) * k[1] : 0); b.c.push(c.r, c.g, c.b); }
      if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(start + g.index.getX(i)); else for (let i = 0; i < p.count; i++) b.i.push(start + i);
      return this;
    }
    tube(mat, a, b, r0, r1, tint, seg, open) {
      const A = new T3.Vector3(...a), B = new T3.Vector3(...b), d = B.clone().sub(A), l = d.length(), s = 1 / (TILE[mat.split(':')[0]] || 1);
      const g = new T3.CylinderGeometry(r1, r0, l, seg || 10, 1, !!open), q = new T3.Quaternion().setFromUnitVectors(new T3.Vector3(0, 1, 0), d.normalize()); A.add(B).multiplyScalar(.5);
      return this.add(mat, g, tint, A.x, A.y, A.z, { q, uv: [Math.max(1, Math.round(TAU * r0 * s * 2)) / 2, l * s] });
    }
    build(mats, parent, o) {
      const out = {}; o = o || {};
      for (const k of Object.keys(this.parts)) {
        const b = this.parts[k], g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new T3.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i);
        if (!mats[k]) throw new Error('no material ' + k);
        const m = new T3.Mesh(g, mats[k]); m.castShadow = o.shadow !== false && !mats[k].transparent; m.receiveShadow = true; parent.add(m); out[k] = m;
      }
      return out;
    }
  }

  /* ---------- Lettering ---------- */
  const labels = [], SIGN = "600 {}px 'Barlow Condensed','Arial Narrow',Arial,sans-serif", TITLE = "600 {}px 'Barlow Condensed','Arial Narrow',Arial,sans-serif";
  // glow: light the sign gives off. rough and metal describe its face.
  function label(w, h, draw, o) {
    o = o || {}; const k = o.k || 180, cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    const tex = new T3.CanvasTexture(cv); tex.colorSpace = T3.SRGBColorSpace; tex.anisotropy = 8;
    const mat = new T3.MeshStandardMaterial({ map: tex, roughness: Math.max(.82, o.rough || 0), metalness: 0, transparent: !!o.clear, depthWrite: !o.clear });
    if (o.glow) { mat.emissive.set('#fff'); mat.emissiveMap = tex; mat.emissiveIntensity = o.glow; mat.color.set('#555'); }
    mat.onBeforeCompile = withAir;
    const m = new T3.Mesh(new T3.PlaneGeometry(w, h), mat); m.receiveShadow = !o.glow; const g = cv.getContext('2d');
    // t(text, x, y, size, colour, font, align), in metres from the top left. Text that would run off the sign is set smaller.
    const t = (s, x, y, size, c, f, a) => { g.font = (f || SIGN).replace('{}', size * k); const room = (a === 'center' ? w - .16 : a === 'right' ? x : w - x - .07) * k, wide = g.measureText(s).width; if (wide > room) g.font = (f || SIGN).replace('{}', size * k * room / wide); g.fillStyle = c; g.textAlign = a || 'left'; g.textBaseline = 'alphabetic'; g.fillText(s, x * k, y * k); };
    const grit = n => { const r = rng(n * 77 + 3); for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(${r() < .6 ? '20,18,14' : '255,255,255'},${r() * .07})`; const x = r() * cv.width, y = r() * cv.height; g.fillRect(x, y, 1 + r() * 22, 1 + r() * 3); } const q = g.createLinearGradient(0, cv.height, 0, 0); q.addColorStop(0, 'rgba(30,24,16,.30)'); q.addColorStop(.3, 'rgba(30,24,16,0)'); g.fillStyle = q; g.fillRect(0, 0, cv.width, cv.height); };
    m.redraw = () => { g.clearRect(0, 0, cv.width, cv.height); draw({ g, k, t, w, h, grit, fill: (c, x, y, ww, hh) => { g.fillStyle = c; g.fillRect(x * k, y * k, ww * k, hh * k); }, stroke: (c, lw, pts, close) => { g.strokeStyle = c; g.lineWidth = lw * k; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] * k, p[1] * k)); if (close) g.closePath(); g.stroke(); } }); tex.needsUpdate = true; };
    m.redraw(); labels.push(m); return m;
  }
  const at = (m, x, y, z, ry) => { m.position.set(x, y, z); m.rotation.y = ry || 0; return m; };

  /* ---------- Water ---------- */
  function water(tex, x0, x1, z0, z1, y, o) {
    const u = Object.assign({ waves: { value: tex.water }, deep: { value: new T3.Color(o.deep) }, chop: { value: o.chop }, dull: { value: o.dull || 1 } }, air);
    const g = new T3.PlaneGeometry(x1 - x0, z1 - z0, 1, 1); g.rotateX(-Math.PI / 2);
    const m = new T3.Mesh(g, new T3.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 w;varying vec3 vAir;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `varying vec3 w; uniform sampler2D waves,mirror; uniform mat4 mirrorM; uniform float time,chop,dull; uniform vec3 deep;` + FOG_GLSL + `
        vec3 wn(vec2 p){ vec3 a=texture2D(waves,p*.11+vec2(time*.010,time*.006)).xyz+texture2D(waves,p*.037-vec2(time*.004,-time*.007)).xyz+texture2D(waves,p*.43+vec2(-time*.02,time*.013)).xyz*.7; a=a*2.-2.7; return normalize(vec3(a.x*chop,1.,a.y*chop)); }
        void main(){ vec3 d=cameraPosition-w; float l=length(d); vec3 V=d/l; vec3 n=wn(w.xz); float flat_=1./(1.+l*.012); n=normalize(mix(vec3(0,1,0),n,mix(.35,1.,flat_)));
          vec4 q=mirrorM*vec4(w,1.); vec2 st=q.xy/q.w+n.xz*vec2(.55,.9)*mix(.10,.5,flat_)*.35;
          float F=.02+.98*pow(1.-clamp(dot(V,n),0.,1.),5.);
          vec3 r=textureLod(mirror,st,mix(2.2,.8,flat_)).rgb*dull;
          vec3 c=mix(deep,r,clamp(F*1.05+.05,0.,1.)); gl_FragColor=vec4(thruAir(c,w),1.); }` }));
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.userData.wet = true; return m;
  }

  /* ---------- Mirror: the scene seen from under the ground ---------- */
  function mirror(size) {
    const rt = new T3.WebGLRenderTarget(size, size, { type: T3.HalfFloatType, generateMipmaps: true, minFilter: T3.LinearMipmapLinearFilter, magFilter: T3.LinearFilter, samples: 0 });
    const cam = new T3.PerspectiveCamera(), n = new T3.Vector3(0, 1, 0), v = new T3.Vector3(), look = new T3.Vector3(), tgt = new T3.Vector3(), plane = new T3.Plane(), clip = new T3.Vector4(), q = new T3.Vector4(), rm = new T3.Matrix4();
    const blank = new T3.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true; air.mirror.value = rt.texture;
    return { rt, render(gl, scene, main, level, hide) {
      v.copy(main.position); v.y = 2 * level - v.y; rm.extractRotation(main.matrixWorld); look.set(0, 0, -1).applyMatrix4(rm).add(main.position); tgt.copy(look); tgt.y = 2 * level - tgt.y;
      cam.position.copy(v); cam.up.set(0, 1, 0).applyMatrix4(rm).reflect(n); cam.lookAt(tgt); cam.near = main.near; cam.far = main.far; cam.projectionMatrix.copy(main.projectionMatrix); cam.updateMatrixWorld();
      air.mirrorM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      plane.setFromNormalAndCoplanarPoint(n, tgt.set(0, level - .02, 0)).applyMatrix4(cam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const pm = cam.projectionMatrix.elements; q.set((Math.sign(clip.x) + pm[8]) / pm[0], (Math.sign(clip.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]); clip.multiplyScalar(2 / clip.dot(q));
      pm[2] = clip.x; pm[6] = clip.y; pm[10] = clip.z + 1; pm[14] = clip.w;
      const was = hide.map(o => o.visible), on = air.mirrorOn.value; hide.forEach(o => { o.visible = false; }); air.mirror.value = blank; air.mirrorOn.value = 0;
      gl.setRenderTarget(rt); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(null); air.mirror.value = rt.texture; air.mirrorOn.value = on; hide.forEach((o, i) => { o.visible = was[i]; });
    } };
  }

  /* ---------- Trees ---------- */
  // Grows a trunk and branches into the kit, and collects the ends where leaves hang
  function grow(kit, r, x, z, o) {
    const ends = [], up = new T3.Vector3(0, 1, 0);
    const limb = (p, d, len, rad, level) => {
      const n = [7, 4, 3, 2][level] || 2; let a = p.clone(), dir = d.clone();
      for (let i = 0; i < n; i++) {
        const t = i / n, r0 = rad * (1 - t * .55) * (level === 0 && i === 0 ? 1.35 : 1), r1 = rad * (1 - (t + 1 / n) * .55); dir.x += (r() - .5) * o.bend; dir.z += (r() - .5) * o.bend; dir.addScaledVector(up, level ? o.rise * .10 : .05).normalize();
        const b = a.clone().addScaledVector(dir, len / n); kit.tube('bark', [a.x, a.y, a.z], [b.x, b.y, b.z], r0, r1, '#fff', [12, 7, 4, 3][level] || 3, true); a = b;
        if (level < o.levels && (level > 0 || t >= o.bare)) for (let k = 0; k < o.split; k++) { const az = r() * TAU, out = new T3.Vector3(Math.cos(az), 0, Math.sin(az)), nd = dir.clone().multiplyScalar(level === 0 ? o.lift : .55).addScaledVector(out, 1).normalize(); limb(a, nd, len * o.short * (1 - t * .4) * (.75 + r() * .5), r1 * .55, level + 1); }
      }
      if (level >= o.levels - 1) ends.push([a, dir.clone(), level]);
      if (level === o.levels) { ends.push([p.clone().lerp(a, .5), dir.clone(), level]); }
    };
    limb(new T3.Vector3(x, -.1, z), new T3.Vector3((r() - .5) * .12, 1, (r() - .5) * .12).normalize(), o.high, o.thick, 0); return ends;
  }
  // Sprays of leaves. Their light comes from the shape of the whole crown, so it looks deep instead of papery.
  function crown(ends, r, o) {
    const p = [], n = [], u = [], c = [], ix = [], mid = new T3.Vector3(); ends.forEach(e => mid.add(e[0])); mid.multiplyScalar(1 / ends.length); mid.y -= o.size * .8; const col = new T3.Color();
    for (const [a, d] of ends) for (let k = 0; k < o.per; k++) {
      const s = o.size * (.7 + r() * .6), half = r() < .5 ? 0 : .5, X = new T3.Vector3(r() - .5, (r() - .5) * .7, r() - .5).normalize(), Y = d.clone().multiplyScalar(.6).add(new T3.Vector3(r() - .5, r() * .5 - .1 - (o.hang || 0), r() - .5)).normalize(), Z = X.clone().cross(Y).normalize(); X.crossVectors(Y, Z);
      const st = p.length / 3, out = a.clone().sub(mid).normalize(), shade = clamp(.45 + a.clone().sub(mid).length() / o.wide * .55, .4, 1); col.set(o.cols[Math.floor(r() * o.cols.length)]).multiplyScalar(shade);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const fx = i / 2 - .5, fy = j / 2, bend = -(fx * fx) * .5 * s - fy * fy * .25 * s; const q = a.clone().addScaledVector(X, fx * s).addScaledVector(Y, (fy - .12) * s).addScaledVector(Z, bend); p.push(q.x, q.y, q.z); const m = out.clone().addScaledVector(Z, .35).normalize(); n.push(m.x, m.y, m.z); u.push(half + .01 + i / 2 * .48, fy); c.push(col.r, col.g, col.b); }
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const b = st + j * 3 + i; ix.push(b, b + 1, b + 4, b, b + 4, b + 3); }
    }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T3.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
  }
  // Leaves, grass and palm fronds: cut out of a picture, moved by the wind, lit through from behind
  function foliage(map, o) {
    o = Object.assign({ cut: .42, sway: .05, glow: .5 }, o);
    const m = new T3.MeshStandardMaterial({ map, alphaTest: o.cut, side: T3.DoubleSide, vertexColors: true, roughness: .75, color: o.color || '#fff' });
    m.onBeforeCompile = s => {
      withAir(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 q=(modelMatrix*vec4(position,1.)).xyz;
        #ifdef USE_INSTANCING
          q=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        #endif
        float k=${o.root ? 'position.y' : '1.'}; float a=sin(time*1.3+q.x*.55+q.z*.4)+.5*sin(time*3.1+q.x*1.9+q.y*1.3); transformed.x+=a*k*${o.sway.toFixed(3)}; transformed.z+=cos(time*1.1+q.z*.6+q.x*.3)*k*${(o.sway * .7).toFixed(3)}; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          { float back=max(dot(-normal,directionalLights[0].direction),0.); float see=pow(max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.),2.); outgoingLight+=diffuseColor.rgb*directionalLights[0].color*(back*.18+see*.30)*${o.glow.toFixed(2)}; }
        #endif
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'leaf' + JSON.stringify([o.sway, o.glow, o.root]); return m;
  }

  /* ---------- Soft mist and light in the air ---------- */
  function mist(tex, n, place, o) {
    const g = new T3.PlaneGeometry(1, 1), m = new T3.InstancedMesh(g, new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: Object.assign({ puff: { value: tex.mist }, tint: { value: new T3.Color('#fff') }, strength: { value: o.strength } }, air),
      vertexShader: `varying vec2 v;varying float k;varying vec3 w;attribute float seed;uniform float time;void main(){v=uv;vec4 c=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);c.x+=sin(time*.05+seed*9.)*2.;float s=length(instanceMatrix[0].xyz),h=length(instanceMatrix[1].xyz);vec4 e=viewMatrix*c;float dist=-e.z;e.xy+=position.xy*vec2(s,h);k=smoothstep(2.5,9.,dist)*(.6+.4*sin(time*.11+seed*20.));w=(c.xyz);w.y+=position.y*h;gl_Position=projectionMatrix*e;}`,
      fragmentShader: `varying vec2 v;varying float k;varying vec3 w;uniform sampler2D puff;uniform float strength;uniform vec3 airNear,airSun,airDir;void main(){float a=texture2D(puff,v).r*strength*k;vec3 d=normalize(w-cameraPosition);float s=max(dot(d,airDir),0.);gl_FragColor=vec4(mix(airNear,airSun,pow(s,4.)*.8)*1.08,a);}` }), n);
    const o3 = new T3.Object3D(), seed = new Float32Array(n), r = rng(o.seed || 5); for (let i = 0; i < n; i++) { place(o3, i, r); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); seed[i] = r(); }
    g.setAttribute('seed', new T3.InstancedBufferAttribute(seed, 1)); m.frustumCulled = false; m.renderOrder = 5; m.layers.set(1); return m;
  }
  // The visible cone under a street lamp
  function beam(r0, r1, h, color, k) {
    const g = new T3.CylinderGeometry(r0, r1, h, 28, 1, true); g.translate(0, -h / 2, 0);
    const m = new T3.Mesh(g, new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending, uniforms: { color: { value: new T3.Color(color) }, k: { value: k } },
      vertexShader: 'varying float y;varying vec3 n,v;void main(){y=uv.y;vec4 e=modelViewMatrix*vec4(position,1.);v=normalize(-e.xyz);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*e;}',
      fragmentShader: 'varying float y;varying vec3 n,v;uniform vec3 color;uniform float k;void main(){float e=pow(clamp(abs(dot(normalize(n),normalize(v))),0.,1.),1.6);gl_FragColor=vec4(color*k*e*pow(clamp(y,0.,1.),2.2),1.);}' })); m.layers.set(1); m.renderOrder = 6; return m;
  }

  /* ---------- Lit windows with rooms behind them ---------- */
  function rooms(o) {
    const m = new T3.MeshStandardMaterial({ color: o.wall, roughness: .7, vertexColors: true });
    m.onBeforeCompile = s => {
      withAir(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vNn,vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vNn=normal;vC=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vNn,vC; vec3 lit=vec3(0.); float pane=0.;' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
        if(abs(vNn.y)<.5){ bool side=abs(vNn.x)>.5; vec2 cell=vec2(${o.cell[0].toFixed(2)},${o.cell[1].toFixed(2)}); vec2 p=vec2(side?vP.z:vP.x,vP.y)/cell; vec2 id=floor(p),f=fract(p); id+=side?vec2(31.,0.):vec2(0.); id+=floor(vP.zx*.05)*7.;
          vec2 b=vec2(${o.frame[0].toFixed(2)},${o.frame[1].toFixed(2)}); pane=step(b.x,f.x)*step(f.x,1.-b.x)*step(b.y,f.y)*step(f.y,1.-b.y*.5)*step(1.,p.y); float bar=smoothstep(.03,.0,abs(f.x-.5)-.004);
          if(pane>.5){ vec3 D=vP-vC; vec3 d=side?vec3(D.z,D.y,abs(D.x)):vec3(D.x,D.y,abs(D.z)); d.xy/=cell; d.z/=cell.x*1.15; vec3 q=vec3(f,0.); vec3 t=(step(0.,d)-q)/(d+sign(d)*1e-5); t.z=1./max(d.z,1e-4); float k=min(min(t.x,t.y),t.z); vec3 hit=q+d*k;
            float r=h21(id+.7),r2=h21(id*1.7+3.1); vec3 wall=mix(vec3(.62,.52,.42),vec3(.42,.47,.52),step(.6,r2)); if(k==t.z){wall*=.85+.3*n21(hit.xy*vec2(5.,4.)+id*9.); wall*=1.-.65*step(hit.y,.34)*step(.25,n21(vec2(hit.x*4.,1.)+id*3.));} else if(k==t.y) wall*=d.y>0.?1.35:.45; else wall*=.8;
            float lamp=exp(-3.2*length(hit-vec3(.5,.95,.55)))*2.4+.32; float on=step(r,${o.on.toFixed(2)}); vec3 hue=mix(vec3(1.,.66,.34),vec3(.86,.94,1.),step(${(o.cool || .7).toFixed(2)},r2)); float shut=step(.72,h21(id+11.3))*step(f.y,1.)*step(.35+.5*h21(id+5.),f.y); wall=mix(wall,vec3(.7,.64,.55),shut); 
            lit=wall*hue*lamp*on*${o.power.toFixed(2)}*(.6+.8*h21(id+2.2))*(1.-bar*.8); diffuseColor.rgb=vec3(.018); } }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.06,pane);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=lit;');
    };
    m.customProgramCacheKey = () => 'rooms' + JSON.stringify(o); return m;
  }

  window.Kit = { Kit, TILE, surface, label, labels, at, water, mirror, grow, crown, foliage, mist, beam, rooms, air, withAir, NOISE, FOG_GLSL, rng, lerp, clamp, smooth, SIGN, TITLE };
})();
