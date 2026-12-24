/*
  The traveller, modelled in code: broad shoulders, thick arms, narrow waist. Measurements are metres;
  his feet rest on y = 0 and he looks along +x. Character.mount(parent) returns { pose, place, dress, root, joints }.

  Walking works backwards from the feet. A planted foot stays on its spot on the ground, rolls from heel to toe and
  lifts off; the hips ride above it, and the thigh and knee angles are solved to fit.
*/
(function () {
  'use strict';
  const THREE = window.THREE;
  const THIGH = .43, SHIN = .42, ANKLE = .085, UPPER = .3, FORE = .27;
  const BALL = .125, HEEL = .055;                   // from the ankle: forward to the ball of the foot, back to the heel
  const STRIDE = 1.36;                              // ground covered by one full cycle (two steps)
  const STANCE = .61;                               // share of the cycle a foot spends on the ground
  const PI = Math.PI, rad = d => d * PI / 180, lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  // A body part lofted through ovals: rows of [height, half depth, half width, shift forward]. shape() can push the surface in or out.
  function loft(rows, seg, shape, square) {
    const pos = [], idx = [], n = rows.length, e = 2 / (square || 2.35);
    // extra rows between the given ones, on a smooth curve
    const R = [], K = 4;
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < K; k++) {
      const t = k / K, a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(n - 1, i + 2)];
      R.push([0, 1, 2, 3].map(j => { const A = a[j] || 0, B = b[j] || 0, C = c[j] || 0, D = d[j] || 0; return .5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t * t * t); }));
    }
    R.push([0, 1, 2, 3].map(j => rows[n - 1][j] || 0));
    R.forEach(r => { for (let i = 0; i < seg; i++) { const a = i / seg * PI * 2, c = Math.cos(a), s = Math.sin(a), x = Math.sign(c) * Math.pow(Math.abs(c), e), z = Math.sign(s) * Math.pow(Math.abs(s), e), m = shape ? shape(c, s, r[0]) : 0; pos.push(x * Math.max(.0005, r[1] + m) + r[3], r[0], z * Math.max(.0005, r[2] + m * .3)); } });
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; if (rows[n - 1][0] > rows[0][0]) idx.push(a, a + seg, b, b, a + seg, b + seg); else idx.push(a, b, a + seg, b, b + seg, a + seg); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const bump = (v, at, w) => Math.exp(-Math.pow((v - at) / w, 2));

  function mount(parent) {
    const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .82 }, o));
    const M = {
      skin: mat('#c08457'), hair: mat('#1d1718', { roughness: .6 }), eye: mat('#15100f', { roughness: .25 }), lip: mat('#8d4f3a'),
      trouser: mat('#2c3a47'), shoe: mat('#241c1b', { roughness: .45 }), shirt: mat('#e6f0ef'), wool: mat('#8f3b30', { side: THREE.DoubleSide }),
      gold: mat('#e0ad4d'), belt: mat('#4a3026'), strap: mat('#b8442c'), card: mat('#fff8ea'), metal: mat('#98a4ab', { roughness: .35, metalness: .4 }),
      screen: new THREE.MeshBasicMaterial({ color: '#cfeaf2' }), sleeve: mat('#8f3b30')
    };
    const G = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); p.add(g); return g; };
    const add = (p, geo, m, x, y, z, s) => { const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); if (s) o.scale.set(...s); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };
    const ball = (r, w, h) => new THREE.SphereGeometry(r, w || 20, h || 16);

    const root = new THREE.Group(); root.name = 'traveller'; parent.add(root);
    const body = G(root), J = {};

    /* Legs: full thighs, calves behind the shin, shoes that bend at the ball of the foot */
    const thigh = loft([[.028, .001, .001], [.018, .045, .045], [-.012, .086, .084], [-.055, .11, .105], [-.14, .11, .102, .006], [-.26, .092, .086, .006], [-.38, .074, .071], [-.45, .07, .067], [-.48, .035, .035]], 22);
    const shin = loft([[.06, .001, .001], [.05, .035, .035], [.02, .069, .067], [-.06, .07, .067, -.006], [-.13, .074, .069, -.013], [-.24, .063, .06, -.006], [-.35, .056, .054], [-.395, .06, .058], [-.4, .04, .04]], 20);
    ['R', 'L'].forEach(s => {
      const k = s === 'R' ? 1 : -1;
      const hip = J['hip' + s] = G(body, 0, .93, k * .1); J['thigh' + s] = add(hip, thigh, M.trouser);
      const knee = J['knee' + s] = G(hip, 0, -THIGH, 0); add(knee, shin, M.trouser);
      const foot = J['foot' + s] = G(knee, 0, -SHIN, 0);
      add(foot, loft([[.03, .042, .04], [0, .056, .048], [-.035, .078, .05, .014], [-.06, .092, .052, .03], [-.072, .094, .053, .032]], 20), M.shoe);
      add(foot, new THREE.BoxGeometry(.182, .016, .1), M.card, .036, -.077, 0);
      const toe = J['toe' + s] = G(foot, BALL - .01, -.06, 0);
      add(toe, ball(.052), M.shoe, .018, .006, 0, [1.35, .62, 1]); add(toe, new THREE.BoxGeometry(.075, .016, .098), M.card, .036, -.017, 0); add(toe, ball(.049, 16, 6), M.card, .05, -.017, 0, [.8, .165, 1]);
    });

    const pelvis = J.pelvis = G(body, 0, .93, 0);
    add(pelvis, loft([[-.1, .05, .1], [-.075, .095, .15], [-.02, .121, .17, -.006], [.03, .116, .161], [.06, .108, .152]], 28), M.trouser);
    const torso = J.torso = G(body, 0, .97, 0);
    const office = G(torso), winter = G(body);

    /* Shirt over a V-shaped torso: narrow waist, wide back and chest, a groove down the spine, shoulder blades */
    const muscle = (c, s, y) => {
      if (c < 0) return -.02 * bump(s, 0, .16) * smooth((y - .02) / .1) * (1 - smooth((y - .42) / .08)) + .014 * bump(Math.abs(s), .5, .2) * bump(y, .33, .1) + .008 * bump(Math.abs(s), .8, .2) * bump(y, .22, .1);
      return .017 * bump(Math.abs(s), .45, .24) * bump(y, .335, .075) - .009 * bump(s, 0, .1) * bump(y, .33, .1) - .006 * bump(y, .245, .03);
    };
    const V = [[-.045, .112, .155], [0, .113, .156], [.07, .115, .162], [.15, .127, .186], [.24, .146, .22], [.32, .157, .25], [.385, .15, .262], [.43, .13, .245, -.004], [.468, .104, .19, -.01], [.502, .08, .115, -.008], [.53, .068, .074, -.004]];
    add(office, loft(V, 44, muscle, 2.45), M.shirt);
    add(office, loft([[-.052, .1, .14], [-.05, .12, .164], [-.012, .12, .164], [-.01, .1, .14]], 32), M.belt); add(office, new THREE.BoxGeometry(.012, .034, .05), M.gold, .121, -.031, 0);
    const collar = add(office, new THREE.CylinderGeometry(.075, .09, .05, 20, 1, true), M.shirt, .002, .54, 0); collar.material = mat('#f4f9f7', { side: THREE.DoubleSide });
    // Lanyard, front and round the neck
    for (const k of [-1, 1]) for (let i = 0; i < 15; i++) { const y = .235 + i * .0195, z = k * (.004 + i * .0062), d = .15 + .017 * bump(y, .335, .075) - .05 * smooth((y - .36) / .15); add(office, new THREE.BoxGeometry(.01, .024, .013), M.strap, d + .004, y, z); }
    for (let i = 0; i < 17; i++) { const a = rad(98 + i * 10.25); const l = add(office, new THREE.BoxGeometry(.007, .013, .019), M.strap, Math.cos(a) * .086, .522 - .012 * Math.cos(a), Math.sin(a) * .09); l.rotation.y = -a; }
    add(office, new THREE.BoxGeometry(.01, .1, .068), M.card, .158, .185, 0); add(office, new THREE.BoxGeometry(.011, .035, .05), mat('#1f8a93'), .1585, .2, 0);

    /* The pheran: a long wool cloak whose hem follows the knees. It hangs from the same wide shoulders. */
    const cloak = loft([[-.41, .235, .265], [-.36, .226, .256], [-.25, .208, .24], [-.1, .186, .222], [.05, .168, .212], [.18, .168, .226], [.3, .178, .27], [.385, .17, .282], [.435, .148, .262, -.004], [.482, .112, .198, -.01], [.52, .08, .1, -.006], [.545, .068, .076]], 48, (c, s, y) => muscle(c, s, y) * .7 + .006 * Math.sin(Math.atan2(s, c) * 9) * smooth((.1 - y) / .4), 2.35);
    const cloakMesh = add(winter, cloak, M.wool, 0, .97, 0);
    const rest = cloak.attributes.position.array.slice();
    const trimGeo = new THREE.TorusGeometry(1, .035, 6, 48); trimGeo.rotateX(PI / 2);
    { const q = trimGeo.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), c = Math.cos(a), s = Math.sin(a), e = 2 / 2.35; q.setXYZ(i, Math.sign(c) * Math.pow(Math.abs(c), e) * (.24 + (r - 1) * .3), q.getY(i) * .4, Math.sign(s) * Math.pow(Math.abs(s), e) * (.27 + (r - 1) * .3)); } }
    const trim = add(winter, trimGeo, M.gold, 0, .97, 0);
    const trimRest = trimGeo.attributes.position.array.slice();
    const scarf = G(torso, 0, .545, 0);
    add(scarf, new THREE.TorusGeometry(.1, .044, 10, 24), M.gold).rotation.set(PI / 2, .12, 0);
    add(scarf, new THREE.TorusGeometry(.092, .037, 10, 24), M.gold, .004, .045, 0).rotation.set(PI / 2, -.1, 0);
    const tail = J.tail = G(scarf, -.142, -.004, .07); add(tail, loft([[.02, .02, .03], [0, .024, .05], [-.12, .021, .052], [-.27, .019, .058], [-.31, .018, .06], [-.315, .008, .05]], 14), M.gold);

    const neck = J.neck = G(torso, 0, .52, 0);
    add(neck, new THREE.CylinderGeometry(.064, .076, .13, 20), M.skin, -.004, .03, 0);
    const head = J.head = G(neck, .016, .205, 0); head.scale.setScalar(.95);
    // One skull shape, narrowed towards the chin; the hair is the same shape a little larger, cut along the hairline
    const skull = (grow, keep) => {
      const g = new THREE.SphereGeometry(1, 48, 36), q = g.attributes.position, idx = [], v = new THREE.Vector3();
      const dirs = [];
      for (let i = 0; i < q.count; i++) {
        v.fromBufferAttribute(q, i); dirs.push(v.clone());
        const low = Math.max(0, -v.y), narrow = 1 - .3 * Math.pow(low, 1.5), top = grow ? 1 + grow * (.75 + .9 * Math.max(0, v.y) + .3 * Math.max(0, v.x)) : 1;
        q.setXYZ(i, (v.x * .142 * narrow + .022 * low) * top, v.y * .168 * top, v.z * .13 * (1 - .26 * Math.pow(low, 1.4)) * top);
      }
      if (keep) { for (let i = 0; i < g.index.count; i += 3) { const t = [0, 1, 2].map(k => g.index.getX(i + k)); if (t.every(k => keep(dirs[k]))) idx.push(...t); } g.setIndex(idx); }
      g.computeVertexNormals(); return g;
    };
    add(head, skull(0), M.skin);
    // Hairline: high on the forehead, down to the ear at the side, low on the neck at the back
    const hair = add(head, skull(.085, d => { const line = d.x > .1 ? Math.min(.52, -.05 + (d.x - .1) * 1.35) : d.x > -.18 ? -.05 : -.56; return d.y > line; }), M.hair, -.002, 0, 0);
    hair.material.side = THREE.DoubleSide;
    add(head, ball(.024), M.skin, .147, -.022, 0, [1.0, 1.05, .82]); add(head, ball(.014), M.skin, .141, .008, 0, [1, 2, .75]);
    [-1, 1].forEach(k => {
      add(head, ball(.029), M.skin, -.012, -.004, k * .131, [.72, 1.2, .5]);
      add(head, ball(.0135), M.eye, .1325, .022, k * .046, [.5, 1.25, 1]);
      const b = add(head, new THREE.CapsuleGeometry(.0068, .036, 4, 8), M.hair, .134, .06, k * .049); b.rotation.set(Math.PI / 2 + k * .08, 0, 0);
    });
    const lip = add(head, new THREE.TorusGeometry(.026, .0045, 6, 14, Math.PI * .8), M.lip, .121, -.066, 0); lip.rotation.set(0, Math.PI / 2, Math.PI * 1.1);
    [[.075, .135, .05, .05], [.09, .13, .0, .05], [.075, .135, -.05, .048], [.03, .16, .035, .06], [.03, .162, -.03, .06], [-.03, .162, 0, .068], [-.075, .13, .035, .06], [-.075, .13, -.035, .06]].forEach(q => add(head, ball(q[3], 16, 12), M.hair, q[0], q[1], q[2], [1.2, .62, 1.05]));

    /* Arms: round shoulders, biceps and triceps, strong forearms */
    const upper = loft([[.077, .001, .001], [.074, .03, .03], [.056, .064, .062], [.02, .086, .083], [-.03, .09, .086], [-.09, .076, .073], [-.16, .078, .069, .008], [-.23, .066, .06, .004], [-.3, .055, .053], [-.335, .03, .03]], 22);
    const fore = loft([[.04, .001, .001], [.035, .028, .028], [.015, .054, .052], [-.05, .061, .057, .003], [-.11, .056, .053], [-.19, .045, .044], [-.225, .046, .046], [-.228, .03, .03]], 20);
    ['R', 'L'].forEach(s => {
      const k = s === 'R' ? 1 : -1;
      const sh = J['shoulder' + s] = G(torso, -.004, .374, k * .254); add(sh, upper, M.sleeve);
      const el = J['elbow' + s] = G(sh, 0, -UPPER, 0); add(el, fore, M.sleeve);
      add(el, new THREE.CylinderGeometry(.034, .031, .07, 14), M.skin, 0, -.245, 0);
      add(el, ball(.047), M.skin, .006, -FORE - .045, 0, [.82, 1.15, .62]); add(el, ball(.038), M.skin, .014, -FORE - .088, 0, [.72, 1, .66]); add(el, ball(.018), M.skin, .036, -FORE - .03, -k * .012, [1, 1.8, 1]);
    });

    const laptop = G(body, .33, .62, 0);
    add(laptop, new THREE.BoxGeometry(.25, .014, .34), M.metal);
    const lid = G(laptop, .125, .006, 0); lid.rotation.z = -.32; add(lid, new THREE.BoxGeometry(.01, .23, .34), M.metal, 0, .115, 0); add(lid, new THREE.BoxGeometry(.002, .2, .31), M.screen, -.007, .117, 0).castShadow = false;

    /*
      One foot at moment t (0 to 1) of its cycle, measured from below the hips: ankle x and y, and pitch (heel up positive).
      S is the stride length. high(x) is the height of the ground x metres ahead of him.
    */
    const FRONT = .295;                             // where the heel lands, for a full stride
    function footAt(t, S, lift, high, o) {
      const front = FRONT * S / STRIDE, th = rad(56) * lift, land = rad(-17) * lift;
      const roll = (p, ax, g) => {                  // ankle position when the foot is pitched by p about its toe or heel
        const px = p > 0 ? BALL : -HEEL, c = Math.cos(p), s = Math.sin(p);
        o.x = ax + px - px * c + ANKLE * s; o.y = g + px * s + ANKLE * c; o.p = p;
      };
      if (t < STANCE) {
        const ax = front - S * t;
        const p = t < .1 ? land * (1 - smooth(t / .1)) : th * Math.pow(clamp((t - .3) / (STANCE - .3), 0, 1), 1.9);
        roll(p, ax, high(ax + .03));
      } else {
        const u = (t - STANCE) / (1 - STANCE), v = -S * (1 - STANCE);
        const a0 = front - S * STANCE, g0 = high(a0 + .03 + v * u), g1 = high(front + .03 - v * (1 - u));
        roll(th, a0, 0); const x0 = o.x, y0 = o.y; roll(land, front, 0); const x1 = o.x, y1 = o.y;
        const u2 = u * u, u3 = u2 * u;                                   // leaves and lands at ground speed, so nothing skids
        o.x = (2 * u3 - 3 * u2 + 1) * x0 + (u3 - 2 * u2 + u) * v + (3 * u2 - 2 * u3) * x1 + (u3 - u2) * v;
        o.y = lerp(y0, y1, smooth(u)) + .035 * lift * Math.sin(PI * u) + lerp(g0, g1, smooth(u * 1.5)) + Math.abs(g1 - g0) * .35 * Math.sin(PI * u);
        o.p = u < .72 ? lerp(th, rad(-6) * lift, smooth(u / .72)) : lerp(rad(-6) * lift, land, smooth((u - .72) / .28));
      }
      return o;
    }
    const fR = {}, fL = {}, flat = () => 0;
    const solve = (f, hipY) => {                    // thigh and knee angles that put the ankle at f
      const y = hipY - f.y, d = Math.min(Math.hypot(f.x, y), THIGH + SHIN - .002);
      const k = PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN), -1, 1));
      const a = Math.acos(clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1));
      f.hip = Math.atan2(f.x, y) + a; f.knee = k;
    };

    /*
      phase: cycles walked. amp: 1 walking, 0 standing. sit: 0 to 1. typing, breath: small idle movement.
      gait: { stride, shuffle, high }: stride length, 0 to 1 for stepping on the spot, ground height ahead.
    */
    function pose(name, phase, amp, sit, typing, breath, gait) {
      amp = amp === undefined ? 1 : amp; sit = name === 'sit' ? (sit === undefined ? 1 : sit) : 0;
      const g = gait || {}, S = (g.stride || STRIDE) * amp, high = g.high || flat, b = breath || 0, ty = typing || 0;
      const lift = Math.max(amp, (g.shuffle || 0) * .38), t = ((phase || 0) % 1 + 1) % 1, w = t * PI * 2;
      footAt(t, S, lift, high, fR); footAt((t + .5) % 1, S, lift, high, fL);
      // Standing: weight even, feet a little apart
      fR.x += .035 * (1 - lift); fL.x -= .035 * (1 - lift);

      // Hips: lowest as each heel lands, highest over the standing leg, swaying towards it
      const full = S / STRIDE, slope = (high(.25) - high(-.25)) / .5;
      let hipY = lerp(.922, .894 - .014 * Math.cos(2 * (w - .5)) * full - .012 * full, amp) + high(0) - Math.min(.05, Math.abs(slope) * .09);
      // never higher than both legs can reach while they carry him
      for (const f of [fR, fL]) if (f.y - high(f.x) < .12) hipY = Math.min(hipY, f.y + Math.sqrt(Math.max(.2, Math.pow(THIGH + SHIN - .004, 2) - f.x * f.x)));
      const sway = .024 * Math.cos(w - 1.9) * amp;
      solve(fR, hipY); solve(fL, hipY);

      const seatY = .53, H = lerp(hipY, seatY, sit);
      body.position.set(-.3 * smooth(sit), 0, sway);
      const list = rad(3) * Math.cos(w - 1.9) * amp, turn = rad(6) * Math.cos(w) * amp;
      for (const s of ['R', 'L']) {
        const k = s === 'R' ? 1 : -1, f = s === 'R' ? fR : fL;
        const hip = lerp(f.hip, rad(s === 'R' ? 86 : 84), sit), knee = lerp(f.knee, rad(s === 'R' ? 86 : 81), sit);
        J['hip' + s].position.set(k * -.1 * Math.sin(turn) * -1, H + k * list * .1, k * .1);
        J['hip' + s].rotation.set(k * lerp(.035 * lift, -.07, sit) - sway * 1.1, 0, hip);
        J['knee' + s].rotation.z = -knee;
        const pitch = f.p * (1 - sit);
        J['foot' + s].rotation.z = knee - hip - pitch;
        J['toe' + s].rotation.z = Math.max(0, pitch) * .82;
      }
      pelvis.position.y = H; pelvis.rotation.set(list, turn, 0);
      const lean = rad(lerp(3.2 * amp + 6 * Math.max(0, slope) * amp, -2, sit));
      torso.position.set(0, H + .04, 0); torso.rotation.set(-list * .7, -turn * 1.15, -lean);
      neck.rotation.set(list * .5, turn * 1.05, lean * .7 - rad(14 * sit));

      // Arms swing against the legs, a beat late at the elbow, held off the body by the width of his back
      const arm = 21 * amp * Math.min(1, full + .1);
      for (const s of ['R', 'L']) {
        const k = s === 'R' ? 1 : -1, q = s === 'R' ? w + PI : w;
        const sw = arm * Math.cos(q) - 3 * amp, late = Math.cos(q - .45);
        J['shoulder' + s].rotation.set(-k * rad(lerp(7.5 + 1.5 * amp + b * .5, 3, sit)), k * rad(lerp(8, 18, sit)), rad(lerp(sw + 1, 27 + (s === 'R' ? ty : -ty) * .4, sit)));
        J['elbow' + s].rotation.set(k * rad(lerp(6, 16, sit)), 0, rad(lerp(16 + 7 * amp + 11 * amp * late, 62 - (s === 'R' ? ty : -ty) * 1.8, sit)));
      }
      laptop.visible = sit > .85; laptop.position.y = H + .12;
      office.scale.set(1 + b * .008, 1 + b * .002, 1 + b * .006);

      if (winter.visible) {
        const kR = Math.sin(fR.hip) * THIGH, kL = Math.sin(fL.hip) * THIGH, fwd = Math.max(kR, kL), back = Math.min(kR, kL, Math.sin(fR.hip - fR.knee) * SHIN * .35 + kR, Math.sin(fL.hip - fL.knee) * SHIN * .35 + kL);
        cloakMesh.position.y = trim.position.y = H + .04; winter.rotation.y = -turn * .5; winter.rotation.x = -list * .5;
        const swirl = Math.sin(w * 2 - .6) * .012 * amp;
        const bend = (geo, src, y0) => {
          const q = geo.attributes.position;
          for (let i = 0; i < q.count; i++) {
            const x = src[i * 3], y = src[i * 3 + 1] + y0, z = src[i * 3 + 2], low = smooth((.15 - y) / .42);
            // each side of the hem goes with the leg under it
            const side = smooth(z / .24 + .5), kn = lerp(kL, kR, side), push = x > 0 ? Math.max(0, lerp(fwd, kn, .55) - .05) * smooth(x / .17 + .22) : Math.min(0, lerp(back, kn, .35) + .07) * smooth(-x / .17 + .12);
            q.setXYZ(i, x + push * low * .92 + Math.max(0, y) * lean, y - Math.abs(push) * low * .1, z * (1 + low * swirl * 2) + swirl * low);
          }
          q.needsUpdate = true; geo.computeVertexNormals();
        };
        bend(cloak, rest, 0); bend(trimGeo, trimRest, -.405);
        tail.rotation.set(rad(5) * Math.sin(w) * amp, 0, rad(-15 - 8 * amp - 5 * amp * Math.sin(w * 2)));
      }
    }
    function place(x, y, z, heading) { root.position.set(x, y, z); root.rotation.y = rad(heading || 0); }
    let worn;
    function dress(where) {
      if (worn === where) return;
      worn = where; root.userData.dress = where;
      const k = where === 'kashmir';
      J.thighR.scale.x = J.thighR.scale.z = J.thighL.scale.x = J.thighL.scale.z = k ? .84 : 1;     // slimmer under the cloak
      winter.visible = scarf.visible = k; office.visible = !k; M.sleeve.color.set(k ? '#8f3b30' : '#e6f0ef');
    }
    // The ankles as they stand in the world, for tests
    const foot = (s, v) => J['foot' + s].getWorldPosition(v);
    dress('kashmir'); pose('walk', 0, 0);
    return { pose, place, dress, root, joints: J, foot };
  }
  window.Character = { mount, STRIDE };
})();
