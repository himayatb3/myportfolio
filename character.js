/*
  The traveller, modelled in code. Measurements are metres; his feet rest on y = 0 and he looks along +x.
  Character.mount(parent) returns { pose, place, dress, root, joints }.
*/
(function () {
  'use strict';
  const THREE = window.THREE;
  const THIGH = .43, SHIN = .42, ANKLE = .085, UPPER = .29, FORE = .27, TORSO = .5;
  const STRIDE = 1.45;                              // ground covered by one full cycle (two steps)
  const rad = d => d * Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t;

  function mount(parent) {
    const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .82 }, o));
    const M = {
      skin: mat('#c08457'), hair: mat('#1d1718', { roughness: .6 }), eye: mat('#15100f', { roughness: .25 }), lip: mat('#8d4f3a'),
      trouser: mat('#2c3a47'), shoe: mat('#241c1b', { roughness: .45 }), shirt: mat('#e6f0ef'), wool: mat('#8f3b30', { vertexColors: false, side: THREE.DoubleSide }),
      gold: mat('#e0ad4d'), belt: mat('#4a3026'), strap: mat('#b8442c'), card: mat('#fff8ea'), metal: mat('#98a4ab', { roughness: .35, metalness: .4 }),
      screen: new THREE.MeshBasicMaterial({ color: '#cfeaf2' }), sleeve: mat('#8f3b30')
    };
    const G = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); p.add(g); return g; };
    const add = (p, geo, m, x, y, z, s) => { const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); if (s) o.scale.set(...s); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };
    // A limb hangs from its joint: a rounded cone from r1 down to r2
    const limb = (r1, r2, len) => {
      const pts = []; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; pts.push(new THREE.Vector2(r2 * Math.sin(a), -len - r2 * Math.cos(a))); }
      for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(.0001, r1 * Math.cos(a)), r1 * Math.sin(a))); }
      return new THREE.LatheGeometry(pts, 16);
    };
    const ball = (r, w, h) => new THREE.SphereGeometry(r, w || 20, h || 16);

    const root = new THREE.Group(); root.name = 'traveller'; parent.add(root);
    const body = G(root), J = {};

    ['R', 'L'].forEach(s => {
      const z = s === 'R' ? .092 : -.092;
      const hip = J['hip' + s] = G(body, 0, .93, z); add(hip, limb(.098, .072, THIGH), M.trouser);
      const knee = J['knee' + s] = G(hip, 0, -THIGH, 0); add(knee, limb(.074, .056, SHIN - .03), M.trouser);
      const foot = J['foot' + s] = G(knee, 0, -SHIN, 0);
      add(foot, ball(.062), M.shoe, .0, -.035, 0, [1.05, .8, .95]); add(foot, ball(.06), M.shoe, .105, -.052, 0, [1.55, .58, .88]);
      add(foot, new THREE.BoxGeometry(.25, .022, .098), M.card, .062, -.075, 0);
    });

    const torso = J.torso = G(body, 0, .93, 0);
    const office = G(torso), winter = G(body);
    const chest = new THREE.LatheGeometry([[.001, -.03], [.13, -.03], [.152, .02], [.15, .12], [.168, .26], [.178, .37], [.16, .45], [.1, .505], [.055, .52], [.001, .52]].map(p => new THREE.Vector2(p[0], p[1])), 24);
    add(office, chest, M.shirt, 0, 0, 0, [.8, 1, 1.16]);
    add(office, new THREE.CylinderGeometry(.153, .15, .045, 24), M.belt, 0, 0, 0, [.82, 1, 1.13]);
    add(office, new THREE.BoxGeometry(.02, .035, .05), M.gold, .126, 0, 0);
    add(office, new THREE.CylinderGeometry(.068, .088, .05, 16, 1, true), M.shirt, .004, .535, 0).material.side = THREE.DoubleSide;
    // Lanyard: small links laid on the chest, meeting at the card
    const chestR = [[.12, .15], [.26, .168], [.37, .178], [.45, .16], [.505, .1]], rAt = y => { let i = 0; while (i < 3 && y > chestR[i + 1][0]) i++; const [a, b] = [chestR[i], chestR[i + 1]]; return lerp(a[1], b[1], (y - a[0]) / (b[0] - a[0])); };
    [-1, 1].forEach(k => { for (let i = 0; i < 12; i++) { const y = .25 + i * .021, z = k * (.004 + i * .0062), r = rAt(y); add(office, new THREE.BoxGeometry(.012, .026, .013), M.strap, .8 * Math.sqrt(Math.max(0, r * r - z * z * .74)) + .002, y, z); } });
    add(office, new THREE.BoxGeometry(.012, .1, .068), M.card, .15, .2, 0); add(office, new THREE.BoxGeometry(.013, .035, .05), mat('#1f8a93'), .152, .215, 0);

    // The pheran: a long wool cloak whose hem follows the knees
    const prof = [[.055, .53], [.12, .5], [.185, .44], [.2, .34], [.2, .2], [.205, .05], [.215, -.1], [.226, -.22], [.236, -.33], [.238, -.352], [.25, -.38]];
    const cloak = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])).reverse(), 36);
    const cloakMesh = add(winter, cloak, M.wool, 0, .93, 0, [1, 1, 1.12]);
    const rest = cloak.attributes.position.array.slice();
    const trimGeo = new THREE.TorusGeometry(.247, .011, 8, 40); trimGeo.rotateX(Math.PI / 2);
    const trim = add(winter, trimGeo, M.gold, 0, .56, 0, [1, 1, 1.12]);
    const trimRest = trimGeo.attributes.position.array.slice();
    const scarf = G(torso, 0, .53, 0);
    const s1 = add(scarf, new THREE.TorusGeometry(.088, .042, 10, 24), M.gold); s1.rotation.set(Math.PI / 2, .12, 0);
    const s2 = add(scarf, new THREE.TorusGeometry(.082, .036, 10, 24), M.gold, .004, .045, 0); s2.rotation.set(Math.PI / 2, -.1, 0);
    const tail = G(scarf, -.09, -.01, .1); add(tail, limb(.045, .035, .3), M.gold, 0, 0, 0, [.5, 1, 1]);

    const neck = J.neck = G(torso, 0, .51, 0);
    add(neck, new THREE.CylinderGeometry(.05, .058, .12, 16), M.skin, 0, .035, 0);
    const head = J.head = G(neck, .018, .2, 0);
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

    ['R', 'L'].forEach(s => {
      const k = s === 'R' ? 1 : -1;
      const sh = J['shoulder' + s] = G(torso, 0, .43, k * .192); add(sh, limb(.066, .05, UPPER), M.sleeve);
      const el = J['elbow' + s] = G(sh, 0, -UPPER, 0);
      add(el, limb(.052, .043, FORE - .06), M.sleeve);
      add(el, limb(.03, .026, FORE - .01), M.skin); add(el, ball(.041), M.skin, .008, -FORE - .035, 0, [.8, 1.25, .62]); add(el, ball(.017), M.skin, .032, -FORE - .012, -k * .008, [1, 1.7, 1]);
    });

    const laptop = G(body, .33, .62, 0);
    add(laptop, new THREE.BoxGeometry(.25, .014, .34), M.metal);
    const lid = G(laptop, .125, .006, 0); lid.rotation.z = -.32; add(lid, new THREE.BoxGeometry(.01, .23, .34), M.metal, 0, .115, 0); add(lid, new THREE.BoxGeometry(.002, .2, .31), M.screen, -.007, .117, 0).castShadow = false;

    // Angles in degrees; positive swings a limb forward
    const walkLeg = (a, amp) => ({ hip: 24 * amp * Math.sin(a) + 3 * amp, knee: 3 + amp * (6 + 52 * Math.pow(Math.max(0, Math.cos(a)), 1.4)), foot: amp * (Math.cos(a) > 0 ? -14 * Math.cos(a) : 0) });
    const SEAT = [{ hip: 86, knee: 86, foot: 0 }, { hip: 84, knee: 80, foot: 0 }];
    const mix = (a, b, t) => ({ hip: lerp(a.hip, b.hip, t), knee: lerp(a.knee, b.knee, t), foot: lerp(a.foot, b.foot, t) });
    const joint = l => { const kx = Math.sin(rad(l.hip)) * THIGH, ky = Math.cos(rad(l.hip)) * THIGH; return { kx, ky, ay: ky + Math.cos(rad(l.hip - l.knee)) * SHIN }; };

    /* phase: full cycles walked. amp: 1 mid-stride, 0 standing. sit: 0 to 1. typing: small hand movement. breath: -1 to 1. */
    function pose(name, phase, amp, sit, typing, breath) {
      amp = amp === undefined ? 1 : amp; sit = name === 'sit' ? (sit === undefined ? 1 : sit) : 0;
      const a = (phase || 0) * Math.PI * 2, t = typing || 0, b = breath || 0;
      const R = mix(walkLeg(a, amp), SEAT[0], sit), L = mix(walkLeg(a + Math.PI, amp), SEAT[1], sit);
      const jr = joint(R), jl = joint(L), hipY = Math.max(jr.ay, jl.ay) + ANKLE;
      body.position.x = -.3 * sit;
      [['R', R], ['L', L]].forEach(([s, l]) => {
        J['hip' + s].position.y = hipY; J['hip' + s].rotation.z = rad(l.hip); J['knee' + s].rotation.z = -rad(l.knee); J['foot' + s].rotation.z = rad(l.knee - l.hip - l.foot);
      });
      const twist = 7 * amp * Math.sin(a);
      torso.position.y = hipY; torso.rotation.set(0, rad(twist), -rad(lerp(3.5 * amp, -2, sit)));
      neck.rotation.set(0, -rad(twist), -rad(lerp(-2 * amp, 13, sit)));
      const swing = 26 * amp * Math.sin(a);
      [['R', -swing, t], ['L', swing, -t]].forEach(([s, w, h]) => {
        const k = s === 'R' ? 1 : -1;
        J['shoulder' + s].rotation.set(-k * rad(lerp(7, -6, sit)), 0, rad(lerp(w + 1, 24 + h, sit)));
        J['elbow' + s].rotation.set(k * rad(lerp(0, 10, sit)), 0, rad(lerp(13 + 10 * amp + w * .35, 60 - h * 2, sit)));
      });
      laptop.visible = sit > .85; laptop.position.y = hipY + .1;
      office.scale.set(1 + b * .006, 1, 1 + b * .006);

      if (winter.visible) {
        const fwd = Math.max(jr.kx, jl.kx), back = Math.min(jr.kx, jl.kx);
        cloakMesh.position.y = trim.position.y = hipY; winter.rotation.y = rad(twist * .5);
        const bend = (geo, src, y0) => {
          const q = geo.attributes.position;
          for (let i = 0; i < q.count; i++) {
            const x = src[i * 3], y = src[i * 3 + 1] + y0, z = src[i * 3 + 2];
            const low = Math.max(0, Math.min(1, (.12 - y) / .5)), lean = Math.max(0, y) * rad(3.5 * amp);
            const push = x > 0 ? Math.max(0, fwd - .06) * (x / .22) : Math.min(0, back + .06) * (-x / .22);
            q.setXYZ(i, x + push * low * .82 + lean, y - Math.abs(push) * low * .1, z);
          }
          q.needsUpdate = true; geo.computeVertexNormals();
        };
        bend(cloak, rest, 0); bend(trimGeo, trimRest, -.365);
        tail.rotation.z = rad(-8 - 10 * amp * Math.abs(Math.sin(a)));
      }
    }
    function place(x, y, z, heading) { root.position.set(x, y, z); root.rotation.y = rad(heading || 0); }
    let worn;
    function dress(where) {
      if (worn === where) return;
      worn = where; root.userData.dress = where;
      const k = where === 'kashmir';
      winter.visible = scarf.visible = k; office.visible = !k; M.sleeve.color.set(k ? '#8f3b30' : '#e6f0ef');
    }
    dress('kashmir'); pose('walk', 0, 0);
    return { pose, place, dress, root, joints: J };
  }
  window.Character = { mount, STRIDE };
})();
