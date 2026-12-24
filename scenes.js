/*
  The painted places. Everything is drawn in units: the screen is 1000 units tall and the ground is at y = 860.
  Scenes.build(host) returns { kashmir, flight, dubai }, each { el, layers }.
  A layer has a depth: 1 moves with the traveller, smaller numbers sit further away and move less.
*/
(function () {
  'use strict';
  const GROUND = 860;
  const DISPLAY = "font-family='Rakkas, Georgia, serif'";
  const SIGN = "font-family=\"'Barlow Condensed', 'Arial Narrow', Arial, sans-serif\" font-weight='600'";

  // Seeded random numbers, so the drawing is the same on every visit
  function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed & 0xfffffff) / 0x10000000; }; }
  const P = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
  const path = (pts, fill, more) => `<path d="${P(pts)}" fill="${fill}" ${more || ''}/>`;
  const rect = (x, y, w, h, fill, more) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more || ''}/>`;
  const line = (d, c, w, more) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${more || ''}/>`;
  const text = (x, y, size, str, fill, font, more) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${font || SIGN} ${more || ''}>${str}</text>`;

  function layer(set, depth, name) {
    const el = document.createElement('div');
    el.className = 'layer3 ' + (name || '');
    set.el.appendChild(el);
    const l = { el, depth, items: [] };
    set.layers.push(l);
    return l;
  }
  // One drawing inside a layer. Separate drawings can be switched off while they are out of view.
  function put(l, x, y, w, h, markup, id) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
    s.style.cssText = `left:calc(${x} * var(--u));top:calc(${y} * var(--u));width:calc(${w} * var(--u));height:calc(${h} * var(--u))`;
    if (id) s.id = id;
    s.innerHTML = markup;
    l.el.appendChild(s);
    l.items.push({ el: s, x, w, on: true });
    return s;
  }

  /* ---------- Mountains, trees, water ---------- */
  // A peak with a sunlit side and a shaded side, the way old travel posters paint them
  function peak(r, cx, top, half, base, lit, shade, snow) {
    const L = [[cx, top]], R = [[cx, top]], mid = [[cx, top]];
    const n = 7;
    for (let i = 1; i <= n; i++) {
      const t = i / n, y = top + (base - top) * t;
      L.push([cx - half * Math.pow(t, .92) + (r() - .5) * half * .1, y]);
      R.push([cx + half * Math.pow(t, .95) + (r() - .5) * half * .1, y]);
      mid.push([cx + (i % 2 ? 1 : -1) * half * (.05 + .1 * r()) + half * .08 * t, y]);
    }
    let s = path([...L, ...R.slice().reverse()], lit) + path([...mid, ...R.slice().reverse()], shade);
    if (snow) {
      const k = 3, H = (base - top) / n;
      const cap = [...L.slice(0, k + 1)];
      for (let j = 1; j < 8; j++) cap.push([L[k][0] + (R[k][0] - L[k][0]) * j / 8, L[k][1] + (j % 2 ? H * (.35 + r() * .75) : -H * (.2 + r() * .5))]);
      cap.push(...R.slice(0, k + 1).reverse());
      const dark = [...mid.slice(0, k + 1)];
      for (let j = 5; j < 8; j++) dark.push(cap[k + j]);
      dark.push(...R.slice(0, k + 1).reverse());
      s += path(cap, snow[0]) + path(dark, snow[1]);
    }
    return s;
  }
  function hills(r, x0, x1, base, lo, hi, step, fill, bottom) {
    const pts = [[x0, bottom]];
    let d = `M${x0} ${bottom} L${x0} ${base - lo}`, px = x0, py = base - lo;
    for (let x = x0 + step; x <= x1 + step; x += step) {
      const y = base - lo - r() * (hi - lo), nx = x + (r() - .5) * step * .4;
      d += ` C${px + step * .45} ${py} ${nx - step * .45} ${y} ${nx} ${y}`; px = nx; py = y;
    }
    return `<path d="${d} L${px} ${bottom}Z" fill="${fill}"/>`;
  }
  function poplar(r, x, base, h, a, b) {
    const w = h * .085;
    return rect(x - 2, base - h * .16, 4, h * .16, '#5b4638') +
      `<path d="M${x} ${base - h} Q${x + w * 1.5} ${base - h * .5} ${x + w * .7} ${base - h * .1} Q${x} ${base - h * .04} ${x - w * .7} ${base - h * .1} Q${x - w * 1.4} ${base - h * .5} ${x} ${base - h}Z" fill="${a}"/>` +
      `<path d="M${x} ${base - h} Q${x + w * 1.5} ${base - h * .5} ${x + w * .7} ${base - h * .1} Q${x + w * .1} ${base - h * .3} ${x + w * .3} ${base - h * .55}Z" fill="${b}"/>`;
  }
  // Chinar: Kashmir's big plane tree, rust red in autumn
  function chinar(seed, x, base, s) {
    const r = rng(seed); let o = '';
    const T = (px, py) => [x + px * s, base + py * s];
    o += path([T(-20, 0), T(-12, -90), T(-60, -165), T(-50, -172), T(-6, -128), T(2, -210), T(12, -210), T(14, -130), T(58, -180), T(66, -172), T(18, -90), T(26, 0)], '#5a4035');
    const blob = (cx, cy, R, c) => {
      const pts = []; const n = 15;
      for (let i = 0; i < n; i++) { const a = i / n * 6.283, q = R * (i % 2 ? .84 : 1.06) * (.94 + r() * .12); pts.push(T(cx + Math.cos(a) * q, cy + Math.sin(a) * q * .82)); }
      return path(pts, c);
    };
    const D = [[-92, -205, 66], [92, -200, 70], [0, -230, 88], [-52, -285, 68], [58, -288, 70], [4, -338, 58]];
    D.forEach(b => { o += blob(b[0] + 5, b[1] + 13, b[2], '#8c3322'); });
    D.forEach(b => { o += blob(b[0], b[1], b[2] * .95, '#b8442c'); });
    D.forEach(b => { o += blob(b[0] - 13, b[1] - 15, b[2] * .58, '#d4683a'); });
    [[-70, -232, 17], [30, -318, 20], [76, -232, 16], [-34, -308, 14], [-4, -262, 18]].forEach(b => { o += blob(b[0], b[1], b[2], '#eca24e'); });
    for (let i = 0; i < 12; i++) { const lx = -120 + r() * 250; o += path([T(lx, 2), T(lx + 7, -4), T(lx + 13, 1), T(lx + 6, 5)], i % 2 ? '#d4683a' : '#b8442c'); }
    return o;
  }
  function shikara(x, y, s, awning) {
    return `<g transform="translate(${x} ${y}) scale(${s})">
      <path d="M-150-16 Q-80 12 20 12 Q110 10 168-26 Q120 26 20 27 Q-90 27-150-16Z" fill="#6b4a33"/>
      <path d="M-150-16 Q-80 12 20 12 Q110 10 168-26 L160-15 Q100 18 20 18 Q-80 18-150-16Z" fill="#c98d4f"/>
      ${[-48, 0, 52].map(p => rect(p, -46, 4, 58, '#6b4a33')).join('')}
      <path d="M-62-46 Q4-66 70-46 L70-38 L-62-38Z" fill="${awning}"/>
      <path d="M-62-38 ${Array.from({ length: 11 }, (_, i) => `q6 11 12 0`).join(' ')}Z" fill="#e3b65b"/>
      ${rect(-44, -14, 92, 16, '#e3b65b')}${rect(-44, -4, 92, 9, '#a03a2c')}
      <path d="M-104 6 L-100-28 Q-94-38-86-28 L-82 8Z" fill="#34424f"/><circle cx="-93" cy="-42" r="8" fill="#a96f4a"/>
      ${line('M-116-40 L-128 34', '#6b4a33', 4)}<path d="M-131 24 q-8 14 0 24 q9-9 6-23Z" fill="#a03a2c"/></g>`;
  }
  const glints = (r, x0, x1, y0, y1, n, c) => { let d = ''; for (let i = 0; i < n; i++) { const w = 14 + r() * 60; d += `M${(x0 + r() * (x1 - x0)).toFixed(0)} ${(y0 + r() * (y1 - y0)).toFixed(0)}h${w.toFixed(0)}`; } return line(d, c, 2.4, 'class="glint"'); };

  function house(x, base, w, h, wall, roof) {
    let o = rect(x, base - h, w, h, wall);
    o += path([[x - 12, base - h + 3], [x + w * .5, base - h - w * .48], [x + w + 12, base - h + 3]], roof);
    o += path([[x + w * .5, base - h - w * .48], [x + w + 12, base - h + 3], [x + w * .62, base - h + 3]], '#4a3a3a', 'opacity=".35"');
    for (let f = 0; f < 2; f++) for (let i = 0; i < 3; i++) o += rect(x + w * (.12 + i * .29), base - h + 14 + f * h * .46, w * .17, h * .28, f ? '#4a3a33' : '#5d4a3c') + rect(x + w * (.12 + i * .29), base - h + 14 + f * h * .46, w * .17, 4, '#e8d6b0');
    return o + line(`M${x} ${base - h * .5}H${x + w}`, '#5d4a3c', 4);
  }

  function kashmir(host) {
    const set = { el: host, layers: [] };
    let r = rng(41), o = '', l;

    l = layer(set, .05);
    [[-180, 470, 420], [330, 415, 470], [860, 350, 560], [1420, 430, 450], [1960, 370, 540], [2560, 420, 480], [3040, 450, 420]]
      .forEach((p, i) => { o += peak(r, p[0], p[1], p[2], 740, i % 2 ? '#a9c0c8' : '#9db7c1', '#7f9fae', ['#fbf6ea', '#cfdde0']); });
    put(l, -700, 300, 4100, 460, o);

    l = layer(set, .13); r = rng(77);
    put(l, -700, 480, 4500, 270, hills(r, -700, 3800, 720, 40, 190, 330, '#5d8a88', 750) +
      `<g transform="translate(1010 588)"><path d="M-64 0 L-58-26 L-40-26 L-40-34 L-22-34 L-22-26 L18-26 L18-38 L38-38 L38-24 L62-24 L70 2Z" fill="#c9a77a"/><path d="M18-26V-38H38V-24H62L70 2H34Z" fill="#a5835e"/></g>` +
      hills(r, -700, 3800, 735, 14, 100, 210, '#40706c', 750));

    // Dal Lake
    l = layer(set, .3); r = rng(12);
    o = rect(-900, 722, 5000, 110, '#5fa3a3') + rect(-900, 722, 5000, 14, '#86bdb6') + glints(r, -900, 3900, 740, 800, 100, '#a9d3c8') + glints(r, -900, 3900, 745, 815, 70, '#478a8d');
    for (let x = -260; x < 3900; x += 920) {                      // houseboats
      o += rect(x, 700, 250, 34, '#a3673c') + rect(x + 12, 676, 214, 26, '#c98d4f') + path([[x + 2, 678], [x + 22, 662], [x + 218, 662], [x + 238, 678]], '#6b4a33') + path([[x - 16, 724], [x + 268, 724], [x + 246, 744], [x + 6, 744]], '#6b4a33');
      for (let i = 0; i < 7; i++) o += rect(x + 24 + i * 29, 682, 14, 16, '#4a3328');
    }
    put(l, -900, 640, 5000, 200, o);
    const boat = put(l, 0, 620, 420, 170, shikara(200, 742, 1, '#a03a2c')); boat.classList.add('drift'); boat.style.setProperty('--from', '420'); l.items.pop();
    const boat2 = put(l, 0, 620, 420, 170, shikara(200, 716, .62, '#7a5aa6')); boat2.classList.add('drift', 'slow'); boat2.style.setProperty('--from', '1300'); l.items.pop();

    l = layer(set, .6); r = rng(5);
    for (let c = 0; c < 5; c++) {
      const x0 = -900 + c * 1000; o = hills(r, x0, x0 + 1000, 838, 4, 22, 160, '#7d9150', 870);
      for (let i = 0; i < 5; i++) o += poplar(r, x0 + 60 + i * 44 + r() * 14, 832, 170 + r() * 90, i % 2 ? '#c9a63f' : '#a99a3e', '#7f7a34');
      if (c % 2) o += house(x0 + 380, 836, 128, 92, '#b9835a', '#6c4038') + house(x0 + 540, 838, 96, 70, '#d3b48a', '#7c4a3c');
      else o += poplar(r, x0 + 620, 834, 200, '#a99a3e', '#7f7a34') + poplar(r, x0 + 672, 834, 240, '#c9a63f', '#7f7a34');
      put(l, x0 - 40, 560, 1110, 320, o);
    }

    // The path he walks on, with saffron crocuses
    l = layer(set, 1); r = rng(9);
    for (let x = -1200; x < 5600; x += 1000) {
      o = rect(x, 826, 1002, 320, '#6f8a47') + hills(r, x, x + 1000, 832, 2, 9, 125, '#6f8a47', 850);
      o += `<path d="M${x} 850 Q${x + 250} 844 ${x + 500} 850 T${x + 1001} 850 V884 Q${x + 750} 890 ${x + 500} 884 T${x} 884Z" fill="#d9b98a"/>` + line(`M${x} 884 Q${x + 250} 878 ${x + 500} 884 T${x + 1001} 884`, '#b8915f', 4);
      for (let i = 0; i < 46; i++) {
        const cx = x + r() * 990, cy = 905 + r() * 90, s = .7 + (cy - 900) / 110;
        o += `<path d="M${cx.toFixed(0)} ${cy.toFixed(0)} l${(-7 * s).toFixed(1)} ${(-13 * s).toFixed(1)} l${(5 * s).toFixed(1)} ${(3 * s).toFixed(1)} l${(2 * s).toFixed(1)} ${(-8 * s).toFixed(1)} l${(3 * s).toFixed(1)} ${(8 * s).toFixed(1)} l${(5 * s).toFixed(1)} ${(-3 * s).toFixed(1)}Z" fill="${i % 3 ? '#8462ae' : '#a586c9'}"/>`;
      }
      if (x > 2700) o += rect(x, 844, 1002, 48, '#8b979b') + line(`M${x + 20} 878H${x + 1000}`, '#e9e3d2', 4, 'stroke-dasharray="60 46"');
      put(l, x, 815, 1002, 330, o);
    }

    // The university gate
    put(l, 1180, 500, 560, 370, chinar(3, 1630, 850, .82) +
      rect(1210, 610, 46, 242, '#c0a27e') + rect(1244, 610, 12, 242, '#9b7f60') + rect(1504, 610, 46, 242, '#c0a27e') + rect(1538, 610, 12, 242, '#9b7f60') +
      rect(1196, 548, 368, 68, '#e8d6b0') + rect(1196, 608, 368, 10, '#9b7f60') + path([[1186, 550], [1380, 508], [1574, 550]], '#6c4038') +
      text(1380, 580, 27, 'Central University of Kashmir', '#1f2f3b', SIGN, 'text-anchor="middle"') + text(1380, 604, 20, 'Management, 2022', '#a03a2c', SIGN, 'text-anchor="middle"'));
    put(l, 180, 440, 420, 430, chinar(8, 390, 850, 1.05));

    // Booking flow, painted on village signposts
    ['Discover', 'Schedule', 'Pay', 'Confirm', 'Fulfil'].forEach((s, i) => {
      const x = 2110 + i * 205, t = i % 2 ? 1.5 : -1.8;
      put(l, x - 95, 540, 190, 320, rect(x - 7, 590, 14, 264, '#6b4a33') + rect(x + 2, 590, 5, 264, '#523624') +
        `<g transform="rotate(${t} ${x} 610)">` + path([[x - 86, 574], [x + 62, 570], [x + 90, 603], [x + 62, 637], [x - 86, 634]], '#2f6f73') + path([[x - 79, 581], [x + 59, 577], [x + 80, 603], [x + 59, 630], [x - 79, 627]], '#fff8ea') +
        text(x - 8, 617, 37, s, '#1f2f3b', SIGN, 'text-anchor="middle"') + '</g>', i ? '' : 'sign-first');
    });

    // Boarding steps
    put(l, 3180, 690, 330, 180, [0, 1, 2, 3, 4].map(i => rect(3224 + i * 36, 842 - i * 18, 180 - i * 36 + 40, 18, i % 2 ? '#dfe5e2' : '#c5cfcf')).join('') + line('M3222 800 L3380 716 H3440', '#a03a2c', 6) + line('M3222 800V846M3300 758V812M3380 716V780', '#a03a2c', 5));

    l = layer(set, 1.3, 'fore'); r = rng(31);
    for (let x = -700; x < 5200; x += 760) {
      o = ''; for (let i = 0; i < 16; i++) { const gx = x + r() * 250, h = 40 + r() * 70; o += line(`M${gx.toFixed(0)} 1010 q${(r() * 20 - 10).toFixed(0)} ${(-h * .6).toFixed(0)} ${(r() * 44 - 22).toFixed(0)} ${(-h).toFixed(0)}`, i % 2 ? '#3f5a34' : '#506f3b', 6); }
      put(l, x - 30, 880, 320, 270, o);
    }
    return set;
  }

  /* ---------- The aeroplane ---------- */
  // Door sits at x = 0, wheels at y = 0
  function plane() {
    let win = '';
    for (let x = 96; x < 590; x += 58) win += `<rect x="${x}" y="-238" width="30" height="42" rx="13" fill="#2b4655"/><path d="M${x + 4}-206 L${x + 22}-234" stroke="#6fa3ad" stroke-width="5" stroke-linecap="round"/>`;
    return `
      <path d="M-236-300 L-196-440 L-120-440 L-60-296Z" fill="#b8442c"/><path d="M-120-440 L-60-296 L-108-296 L-150-440Z" fill="#8c3322"/>
      <path d="M-196-440 L-120-440 L-112-420 L-202-420Z" fill="#e3b65b"/>
      <path d="M-262-268 Q-150-318 20-318 L560-318 Q700-314 752-218 Q762-190 726-172 Q640-82 520-82 L70-82 Q-90-98-262-268Z" fill="#f8efdb"/>
      <path d="M-206-215 Q-120-140 70-128 L640-128 Q590-82 520-82 L70-82 Q-76-94-206-215Z" fill="#d5cbb5"/>
      <path d="M-236-242 Q-60-168 90-168 L728-168 Q716-158 700-148 L90-148 Q-80-150-218-226Z" fill="#1f8a93"/>
      <path d="M640-268 Q700-262 726-222 L664-222 Q644-226 640-268Z" fill="#2b4655"/><path d="M660-256 L684-226" stroke="#6fa3ad" stroke-width="6" stroke-linecap="round"/>
      ${win}
      <g id="porthole"><clipPath id="pw"><rect x="270" y="-238" width="30" height="42" rx="13"/></clipPath><g clip-path="url(#pw)"><rect x="270" y="-238" width="30" height="42" fill="#dcecea"/><path d="M276-190 Q276-204 287-204 Q297-203 297-190Z" fill="#dfe9ea"/><circle cx="286" cy="-213" r="9.5" fill="#c98d63"/><path d="M275-212 Q273-228 287-227 Q298-226 296-217 Q286-220 281-214Z" fill="#231c1d"/></g></g>
      <rect x="-42" y="-288" width="84" height="206" rx="20" fill="#d5cbb5"/><rect id="door-open" x="-36" y="-282" width="72" height="200" rx="16" fill="#2b3a44"/>
      <g id="gear"><path d="M120-90V-26M150-90V-26M590-100V-22" stroke="#56636d" stroke-width="12"/><circle cx="118" cy="-20" r="20" fill="#20262c"/><circle cx="156" cy="-20" r="20" fill="#20262c"/><circle cx="590" cy="-16" r="16" fill="#20262c"/><circle cx="118" cy="-20" r="8" fill="#8b979b"/><circle cx="156" cy="-20" r="8" fill="#8b979b"/><circle cx="590" cy="-16" r="6" fill="#8b979b"/></g>
      <path d="M210-138 L420-138 L236-14 L150-14Z" fill="#c9bfa8"/><path d="M210-138 L420-138 L412-128 L214-128Z" fill="#fff8ea"/>
      <path d="M268-104 H372 Q392-86 372-62 H262 Q246-84 268-104Z" fill="#b8442c"/><path d="M372-104 Q392-86 372-62 Q360-84 372-104Z" fill="#5a2318"/>
      <path d="M-250-262 L-130-250 L-196-214 L-270-226Z" fill="#c9bfa8"/>`;
  }
  function cloud(seed, w, c1, c2) {
    const r = rng(seed); let a = '', b = '';
    const n = Math.max(4, Math.round(w / 90));
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), R = w * (.09 + .13 * Math.sin(t * Math.PI) * (.7 + r() * .5)), x = w * .1 + t * w * .8;
      a += `<circle cx="${x.toFixed(0)}" cy="${(100 - R * .5).toFixed(0)}" r="${R.toFixed(0)}"/>`;
      b += `<circle cx="${(x + 8).toFixed(0)}" cy="${(100 - R * .2).toFixed(0)}" r="${(R * .8).toFixed(0)}"/>`;
    }
    const id = 'cl' + seed;
    return `<clipPath id="${id}"><rect x="${-w}" y="${-w}" width="${w * 3}" height="${w + 108}"/></clipPath><g clip-path="url(#${id})"><g fill="${c1}">${a}</g><g fill="${c2}">${b}</g><rect x="${w * .06}" y="96" width="${w * .88}" height="12" rx="6" fill="${c2}"/></g>`;
  }
  function flight(host) {
    const set = { el: host, layers: [] };
    [[.35, 7, 260, 330, 640], [.8, 6, 420, 240, 800], [1.7, 4, 900, 620, 1000]].forEach((c, k) => {
      const l = layer(set, c[0], 'clouds');
      for (let i = 0; i < c[1]; i++) {
        const r = rng(100 * (k + 1) + i * 7 + 3); r();
        const w = c[2] * (.8 + r() * .5), x = i * (k === 2 ? 3400 : 4200 * c[0] + 1500) / c[1] + r() * 200, y = c[3] + r() * (c[4] - c[3]);
        put(l, x, y - w * .3, w, w * .3 + 110, `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})">${cloud(k * 40 + i + 11, w, '#fffaf0', '#dbe9e6')}</g>`);
      }
    });
    const pl = layer(set, 0, 'planes');
    set.plane = put(pl, -290, -460, 1080, 470, plane(), 'plane');
    pl.items.pop();
    return set;
  }

  /* ---------- Dubai ---------- */
  const LIT = '#ffd98a';
  function tower(r, x, base, w, h, a, b, cap) {
    let o = rect(x, base - h, w, h, a) + rect(x + w * .62, base - h, w * .38, h, b);
    if (cap === 1) o += path([[x, base - h], [x + w, base - h], [x + w, base - h - w * .9]], a) + path([[x + w * .62, base - h], [x + w, base - h], [x + w, base - h - w * .9], [x + w * .62, base - h - w * .55]], b);
    if (cap === 2) o += rect(x + w * .2, base - h - 18, w * .6, 18, b) + line(`M${x + w / 2} ${base - h - 18}v-34`, b, 4);
    let d = '', lit = '';
    for (let y = base - h + 14; y < base - 16; y += 15) for (let i = 0; i < Math.floor(w / 15); i++) { const wx = x + 6 + i * 15; if (r() < .5) d += `M${wx.toFixed(0)} ${y.toFixed(0)}h7`; if (r() < .42) lit += `M${wx.toFixed(0)} ${y.toFixed(0)}h7`; }
    return o + line(d, '#fff8ea', 4, 'opacity=".32" stroke-linecap="butt"') + line(lit, LIT, 5, 'class="lit"');
  }
  function palm(x, base, h, dark) {
    const g = dark ? '#2f5f50' : '#3f7d5c', t = x + h * .06, y = base - h;
    let o = `<path d="M${x - 6} ${base} Q${x + 2} ${base - h * .5} ${t - 3} ${y} H${t + 4} Q${x + 12} ${base - h * .5} ${x + 8} ${base}Z" fill="#9a7350"/>`;
    [[-1, .02], [-.95, .3], [-.62, -.18], [-.2, -.3], [.24, -.3], [.66, -.16], [.98, .06], [.9, .34]].forEach(([dx, dy], i) => {
      const L = h * .42, ex = t + dx * L, ey = y + dy * L + 14, mx = t + dx * L * .5, my = y + dy * L - 24;
      o += `<path d="M${t} ${y} Q${mx.toFixed(0)} ${my.toFixed(0)} ${ex.toFixed(0)} ${ey.toFixed(0)} Q${mx.toFixed(0)} ${(my + 26).toFixed(0)} ${t} ${y + 7}Z" fill="${i % 2 ? g : '#568f5e'}"/>`;
    });
    return o + `<circle cx="${t - 5}" cy="${y + 11}" r="6" fill="#c9742f"/><circle cx="${t + 6}" cy="${y + 13}" r="6" fill="#a8571f"/>`;
  }
  // Wind-tower house, as in the old quarter by the creek
  function barjeel(x, base, w) {
    let o = rect(x, base - 78, w, 78, '#d9b283') + rect(x + w * .7, base - 78, w * .3, 78, '#bb9163') + rect(x + w * .18, base - 158, w * .32, 82, '#e2bf92') + rect(x + w * .4, base - 158, w * .1, 82, '#bb9163');
    for (let i = 0; i < 3; i++) o += rect(x + w * (.205 + i * .066), base - 148, w * .036, 48, '#7a5638');
    o += line(`M${x + w * .14} ${base - 122}H${x + w * .54}M${x + w * .14} ${base - 98}H${x + w * .54}`, '#7a5638', 3);
    for (let i = 0; i < 3; i++) o += `<path d="M${x + w * (.12 + i * .28)} ${base}v-34q${w * .07}-22 ${w * .14} 0v34Z" fill="#7a5638"/><path class="lit" d="M${x + w * (.12 + i * .28)} ${base}v-34q${w * .07}-22 ${w * .14} 0v34Z" fill="${LIT}"/>`;
    return o;
  }
  function burj(x, base) {
    const st = [[0, 62], [70, 54], [135, 45], [200, 36], [262, 27], [318, 18], [366, 10]]; let o = '';
    st.forEach(([y, w], i) => { const h = (st[i + 1] ? st[i + 1][0] : 410) - y; o += rect(x - w + (i % 2) * 4, base - y - h, w * 2 - 8, h + 1, '#a5c4cb') + rect(x + w * .12, base - y - h, w * .88 - 4, h + 1, '#86aab6'); });
    let lit = ''; for (let y = 16; y < 370; y += 13) lit += `M${x - 5} ${base - y}h10`;
    return o + path([[x - 5, base - 408], [x + 6, base - 408], [x + 1, base - 505]], '#86aab6') + line(lit, LIT, 5, 'class="lit"');
  }

  function dubai(host) {
    const set = { el: host, layers: [] };
    let r = rng(23), o = '', l;

    l = layer(set, .045, 'burj'); l.lock = 1;          // kept in view on any screen width
    for (let x = -1800; x < 2100; x += 74) if (Math.abs(x + 35) > 90) { const h = 90 + r() * 170; o += rect(x, 750 - h, 40 + r() * 34, h, r() < .5 ? '#b5cfd2' : '#a8c6cc'); }
    put(l, -1800, 240, 4000, 520, o + burj(0, 750));

    l = layer(set, .14); r = rng(63);
    for (let c = 0; c < 6; c++) {
      const X = -500 + c * 850; o = '';
      for (let i = 0; i < 9; i++) o += tower(r, X + i * 92 + r() * 18, 762, 46 + r() * 30, 70 + r() * 120, ['#5f97a0', '#6fa3a6', '#7f9fae'][i % 3], ['#467c88', '#52868e', '#64899b'][i % 3], Math.floor(r() * 3));
      if (c === 1) o += `<path d="M${X + 300} 762 Q${X + 380} 690 ${X + 372} 536 L${X + 366} 536 Q${X + 290} 640 ${X + 286} 762Z" fill="#f4ead2"/>` + line(`M${X + 372} 536 V762`, '#c9bfa8', 6) + line(`M${X + 330} 660H${X + 372}M${X + 312} 700H${X + 372}`, '#c9bfa8', 3);
      if (c === 2) o += `<path fill-rule="evenodd" d="M${X + 330} 764 Q${X + 240} 650 ${X + 350} 604 Q${X + 480} 596 ${X + 470} 700 Q${X + 462} 750 ${X + 430} 764Z M${X + 350} 730 Q${X + 306} 668 ${X + 364} 640 Q${X + 430} 634 ${X + 428} 694 Q${X + 420} 730 ${X + 350} 730Z" fill="#dfe5e2"/>` + line(`M${X + 306} 690q16-46 48-66M${X + 446} 660q14 40-8 78`, '#64899b', 5);
      if (c === 3) o += `<path fill-rule="evenodd" d="M${X + 300} 762V560H${X + 420}V762H${X + 398}V584H${X + 322}V762Z" fill="#d9ab4c"/>`;
      put(l, X - 20, 520, 900, 250, o);
    }

    // Dubai Creek
    l = layer(set, .35); r = rng(14);
    put(l, -900, 748, 7400, 100, rect(-900, 754, 7400, 90, '#2f98a0') + rect(-900, 754, 7400, 10, '#78c0bd') + glints(r, -900, 6400, 770, 836, 180, '#9fd6cf') + glints(r, -900, 6400, 770, 836, 110, '#1f7a85'));
    const abra = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-130-18 Q0 16 130-22 L112 14 Q0 24-108 14Z" fill="#7a4d30"/><path d="M-130-18 Q0 16 130-22 L126-14 Q0 24-126-10Z" fill="#b87a48"/>${rect(-78, -58, 156, 8, '#f4ead2')}${rect(-78, -50, 156, 5, '#c9bfa8')}${[-70, -20, 28, 68].map(p => rect(p, -46, 4, 46, '#7a4d30')).join('')}${[-46, -6, 44].map((p, i) => `<circle cx="${p}" cy="-24" r="7" fill="#a96f4a"/><path d="M${p - 10} 2q0-19 10-19t10 19Z" fill="${['#fff8ea', '#b8442c', '#34424f'][i]}"/>`).join('')}</g>`;
    const a1 = put(l, 0, 690, 300, 130, abra(150, 794)); a1.classList.add('drift'); a1.style.setProperty('--from', '500'); l.items.pop();
    const a2 = put(l, 0, 690, 300, 130, `<g transform="translate(40 230) scale(.7)">${abra(150, 780)}</g>`); a2.classList.add('drift', 'slow'); a2.style.setProperty('--from', '2400'); l.items.pop();

    l = layer(set, .62); r = rng(8);
    for (let c = 0; c < 11; c++) {
      const X = -900 + c * 900; o = rect(X, 832, 902, 40, '#d2a878');
      if (c % 2 === 0) o += barjeel(X + 60, 836, 170) + barjeel(X + 250, 836, 130) + palm(X + 420, 836, 130, 1);
      else o += (c === 7 ? '' : palm(X + 120, 836, 150, 1) + palm(X + 180, 836, 110, 1)) + palm(X + 700, 836, 140, 1);
      put(l, X - 60, 640, 1020, 240, o);
    }

    // Pavement, and what lies under it
    l = layer(set, 1); r = rng(17);
    for (let x = -1500; x < 11500; x += 1000) {
      o = rect(x, 838, 1002, 60, '#ecd3a8') + rect(x, 838, 1002, 8, '#f7e6c4') + rect(x, 894, 1002, 14, '#c39a69');
      for (let i = 0; i < 10; i++) o += line(`M${x + i * 100 + 40} 848L${x + i * 100} 892`, '#d6b684', 3);
      const band = ['#2f7f88', '#246572', '#1d4d60', '#183a4e'];
      band.forEach((c, i) => {
        o += rect(x, 908 + i * 84, 1002, 86, c);
        for (let k = 0; k < 9; k++) { const gx = x + 30 + r() * 930, gy = 926 + i * 84 + r() * 54; o += i % 2 ? line(`M${gx.toFixed(0)} ${gy.toFixed(0)}h${(20 + r() * 40).toFixed(0)}`, '#fff8ea', 3, 'opacity=".13"') : `<circle cx="${gx.toFixed(0)}" cy="${gy.toFixed(0)}" r="${(3 + r() * 6).toFixed(1)}" fill="#fff8ea" opacity=".12"/>`; }
      });
      o += rect(x, 1244, 1002, 320, '#122c3d');
      put(l, x, 836, 1002, 700, o);
    }

    // Steps down from the aircraft
    put(l, -150, 690, 330, 180, [0, 1, 2, 3, 4].map(i => rect(-40, 842 - i * 18, 60 + (4 - i) * 34, 18, i % 2 ? '#dfe5e2' : '#c5cfcf')).join('') + line('M-60 716H10L160 800', '#a03a2c', 6) + line('M10 716V780M84 758V812M160 800V846', '#a03a2c', 5));

    // The incident workflow, on the hoarding around a building site
    const steps = [['Raise and report', 'Safety Officer'], ['Verify the observation', 'Line Manager'], ['Corrective action', 'Responsible Person'], ['Review and approve', 'Line Manager, Manager, HOD']];
    let crane = line('M1560 700V250', '#d9952f', 14) + line('M1560 280H1860M1560 280H1450', '#d9952f', 12) + line('M1560 240L1860 280M1560 240L1450 280M1820 282V400', '#a86f1f', 4) + rect(1444, 282, 40, 40, '#56636d') + rect(1540, 284, 44, 40, '#f4ead2') + rect(1796, 400, 48, 20, '#7a5638');
    for (let y = 330; y < 700; y += 44) crane += line(`M1553 ${y}L1567 ${y + 44}`, '#a86f1f', 3);
    put(l, 1420, 230, 460, 480, crane);
    for (let f = 0; f < 4; f++) put(l, 900 + f * 230, 470, 232, 90, line(`M${902 + f * 230} 540H${1130 + f * 230}M${902 + f * 230} 500H${1130 + f * 230}M${940 + f * 230} 480V560M${1090 + f * 230} 480V560`, '#8b979b', 6) + rect(900 + f * 230, 516, 232, 6, '#7a5638'));
    steps.forEach((s, i) => {
      const x = 830 + i * 290;
      put(l, x, 530, 294, 330, rect(x, 545, 290, 306, '#1f8a93') + rect(x + 278, 545, 12, 306, '#176c75') + rect(x, 545, 290, 10, '#78c0bd') + rect(x, 815, 278, 36, '#e3b65b') + path([[x + 20, 815], [x + 60, 815], [x + 30, 851], [x - 0, 851], [x, 839]], '#1f2f3b') + path([[x + 110, 815], [x + 150, 815], [x + 120, 851], [x + 80, 851]], '#1f2f3b') + path([[x + 200, 815], [x + 240, 815], [x + 210, 851], [x + 170, 851]], '#1f2f3b') +
        rect(x + 16, 568, 246, 96, '#fff8ea') + text(x + 28, 602, 27, s[0], '#1f2f3b') + text(x + 28, 634, 21, s[1], '#4a5a64') +
        `<g class="stamp" data-at="${x + 120}"><circle cx="${x + 238}" cy="652" r="25" fill="#3f7d5c"/>${line(`M${x + 226} 652l9 10 16-19`, '#fff8ea', 6)}</g>`, i ? '' : 'hoarding-first');
    });
    put(l, 700, 760, 90, 100, `<path d="M722 852V800Q722 782 742 782T762 800V852Z" fill="#b8442c"/>${rect(714, 846, 56, 10, '#8c3322')}${rect(712, 806, 60, 14, '#8c3322')}<circle cx="742" cy="826" r="9" fill="#e3b65b"/>`);

    // eConnect as a building: one window per module
    const mods = [['Incidents', 'HSE'], ['Observations', 'HSE'], ['ESL and DCD', 'Engineering'], ['Shop drawings', 'Engineering'], ['Item delivery', 'ERP, e-signatures'], ['Notifications', 'Firebase'], ['Fire alarms', 'SignalR, IoT'], ['HR self-service', 'People'], ['Chemical logs', 'Safety']];
    o = rect(2210, 486, 480, 366, '#e2c79d') + rect(2670, 486, 20, 366, '#bb9163') + rect(2196, 476, 508, 14, '#fff8ea') + rect(2196, 490, 508, 5, '#bb9163');
    mods.forEach((m, i) => {
      const x = 2226 + (i % 3) * 150, y = 508 + Math.floor(i / 3) * 74;
      o += rect(x, y, 138, 62, '#2b4655') + `<g class="window" data-at="${2030 + i * 62}">${rect(x, y, 138, 62, '#ffe2a0')}${text(x + 9, y + 28, 23, m[0], '#1f2f3b')}${text(x + 9, y + 50, 17, m[1], '#6b4a33')}</g>` + rect(x - 3, y + 62, 144, 5, '#bb9163');
    });
    o += rect(2406, 744, 76, 108, '#7a5638') + rect(2412, 750, 30, 102, '#2b4655') + rect(2446, 750, 30, 102, '#2b4655') + rect(2240, 758, 130, 64, '#2b4655') + rect(2518, 758, 130, 64, '#2b4655');
    put(l, 2190, 470, 520, 384, o, 'econnect');
    put(l, 1990, 620, 180, 240, palm(2070, 850, 200)); put(l, 2740, 600, 200, 260, palm(2830, 850, 225)); put(l, 3130, 640, 180, 220, palm(3210, 850, 185));

    // The numbers, on a petrol-station price pylon
    const row = (y, big, a, b) => rect(3586, y, 328, 66, '#1d4d60') + text(3600, y + 48, 44, big, '#ffe2a0') + text(3742, y + 29, 21, a, '#fff8ea') + text(3742, y + 53, 21, b, '#fff8ea');
    put(l, 3560, 470, 380, 386, rect(3570, 478, 360, 374, '#fff8ea') + rect(3916, 478, 14, 374, '#c9bfa8') + rect(3570, 478, 346, 126, '#b8442c') +
      text(3590, 582, 118, '<tspan id="api-count">88</tspan>+', '#fff8ea', DISPLAY) + text(3794, 540, 28, 'production', '#fff8ea') + text(3794, 570, 28, 'APIs', '#fff8ea') +
      row(616, '8+', 'business', 'modules') + row(690, '350 ms', 'approx., incident', 'with 4 to 7 files') + row(764, '1+ yr', 'at NAFFCO,', '2+ in production'), 'pylon');
    put(l, 4040, 610, 200, 250, palm(4130, 850, 215)); put(l, 4300, 640, 180, 220, palm(4380, 850, 180));

    // Design drawings pinned to the site cabin
    o = rect(4640, 500, 760, 344, '#f4ead2') + rect(4640, 500, 760, 16, '#b8442c') + rect(5386, 516, 14, 328, '#c9bfa8'); for (let i = 1; i < 19; i++) o += line(`M${4640 + i * 40} 520V840`, '#dccfb2', 3);
    o += rect(4660, 840, 60, 14, '#56636d') + rect(5310, 840, 60, 14, '#56636d');
    [['Low-level design', ['Modules, data model,', 'roles, approval rules'], 'M0 0h40v24h-40zM70 0h40v24h-40zM35 50h40v24h-40zM20 24v14h70v-14M55 38v12'],
      ['Incident use cases', ['Several victims and', 'witnesses per report'], 'M12 12a10 10 0 1 0 .1 0M0 62q12-30 24 0M55 12a10 10 0 1 0 .1 0M43 62q12-30 24 0M98 12a10 10 0 1 0 .1 0M86 62q12-30 24 0'],
      ['Near-miss spec', ['Routing by location,', 'roles, ownership'], 'M0 30h28M28 14h34v32h-34zM62 30h20M82 14h30v32h-30z']]
      .forEach((d, i) => {
        const x = 4666 + i * 240;
        o += `<g class="sheet" data-at="${4500 + i * 230}" transform="rotate(${[-1.2, .8, -.6][i]} ${x + 107} 540)">` + rect(x, 536, 214, 272, '#23579a') + rect(x + 8, 544, 198, 256, 'none', 'stroke="#8fb4dd" stroke-width="2"') + text(x + 20, 580, 29, d[0], '#fff8ea') + text(x + 20, 608, 20, d[1][0], '#cfe0f3') + text(x + 20, 632, 20, d[1][1], '#cfe0f3') +
          `<path class="draw" pathLength="1" transform="translate(${x + 48} 676) scale(1.05)" d="${d[2]}" fill="none" stroke="#fff8ea" stroke-width="3"/>` + `<circle cx="${x + 107}" cy="540" r="6" fill="#b8442c"/></g>`;
      });
    put(l, 4620, 490, 800, 366, o, 'cabin');

    // Near-miss routing, on an overhead road gantry
    [['Anyone reports it', ['Any eConnect user or', 'HSE Safety Officer']], ['Assistant Manager', ['Matched to the', 'location’s category']], ['Safety Officer', ['Assigned to follow', 'it up']]].forEach((g, i) => {
      const x = 5880 + i * 400;
      put(l, x - 26, 470, 430, 386, rect(x - 20, 500, 12, 352, '#8b979b') + rect(x - 12, 500, 5, 352, '#64727a') + rect(x - 20, 498, i < 2 ? 424 : 380, 10, '#8b979b') + rect(x - 20, 590, i < 2 ? 424 : 380, 8, '#8b979b') + (i === 2 ? rect(x + 352, 498, 12, 354, '#8b979b') : '') +
        `<rect x="${x + 6}" y="478" width="330" height="140" rx="10" fill="#2c7a4b"/><rect x="${x + 13}" y="485" width="316" height="126" rx="6" fill="none" stroke="#fff8ea" stroke-width="4"/>` +
        text(x + 30, 526, 33, g[0], '#fff8ea') + text(x + 30, 560, 24, g[1][0], '#fff8ea') + text(x + 30, 588, 24, g[1][1], '#fff8ea') + line(`M${x + 278} 560h28m-11-12l12 12-12 12`, '#ffe2a0', 6), i ? '' : 'gantry-first');
    });
    put(l, 7240, 620, 200, 240, palm(7330, 850, 205)); put(l, 7640, 600, 200, 260, palm(7740, 850, 230)); put(l, 8060, 640, 180, 220, palm(8140, 850, 185));

    // Where he sits: a bench by the creek
    const B = 8600;
    put(l, B - 420, 560, 1900, 300, line(`M${B - 260} 778H${B + 1460}M${B - 260} 812H${B + 1460}`, '#6fa3a6', 5) + Array.from({ length: 13 }, (_, i) => rect(B - 260 + i * 140, 770, 8, 78, '#52868e')).join('') +
      rect(B + 288, 590, 9, 262, '#34424f') + `<path d="M${B + 262} 590h60l-12-36h-36Z" fill="#34424f"/><path d="M${B + 268} 590h48l-6-28h-36Z" fill="#fff8ea"/>` + palm(B - 300, 850, 235) + palm(B + 560, 850, 215) + palm(B + 640, 850, 170));
    put(l, B - 150, 730, 300, 130, rect(B - 118, 744, 12, 110, '#34424f') + rect(B + 96, 798, 12, 56, '#34424f') + rect(B - 112, 798, 226, 11, '#b87a48') + rect(B - 112, 809, 226, 5, '#7a4d30') + rect(B - 126, 742, 10, 58, '#b87a48') +
      `<path d="M${B + 66} 780h20l-3 18h-14Z" fill="#fff8ea"/>` + line(`M${B + 86} 784q9 5-1 9`, '#fff8ea', 3) + line(`M${B + 72} 774q-5-9 1-15t0-14M${B + 80} 773q-4-8 1-13`, '#fff8ea', 2.5, 'class="steam"'), 'bench');

    l = layer(set, 1.3, 'fore');
    return set;
  }

  function build(host) {
    const mk = n => { const d = document.createElement('div'); d.id = 'set-' + n; d.className = 'set'; host.appendChild(d); return d; };
    return { kashmir: kashmir(mk('kashmir')), dubai: dubai(mk('dubai')), flight: flight(mk('flight')) };
  }
  window.Scenes = { build, GROUND };
})();
