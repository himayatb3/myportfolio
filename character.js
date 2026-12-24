/*
  The traveller: a jointed figure seen from the side, drawn in code.
  Feet rest on y = 0 and he is about 235 units tall.
  Character.mount(svg) returns { pose, place, dress, el }.
*/
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const THIGH = 56, SHIN = 54, UPPER = 43, FORE = 40;
  const STRIDE = 196;                       // ground covered by one full cycle (two steps)
  const rad = d => d * Math.PI / 180;
  const lerp = (a, b, t) => a + (b - a) * t;

  const SKIN = '#c98d63', SKIN_D = '#a96f4a', HAIR = '#231c1d';

  const leg = (id, c, shoe) => `
    <g id="leg-${id}"><path class="cloth" d="M-13-6 Q0-13 13-6 L10 56 Q0 63-9 56Z" fill="${c}"/>
      <g id="knee-${id}" ><path class="cloth" d="M-10-3 Q0-9 10-3 L7 48 L-7 48Z" fill="${c}"/>
        <g id="foot-${id}"><path d="M-9-7 L8-7 Q12 1 25 3 Q30 5 29 10 L-10 10 Q-13 1-9-7Z" fill="${shoe}"/></g></g></g>`;
  const arm = (id, c) => `
    <g id="arm-${id}"><path class="sleeve" d="M-11-5 Q0-13 11-5 L9 44 Q0 50-9 44Z" fill="${c}"/>
      <g id="elbow-${id}"><path d="M-6 30 L6 30 L6 42 Q8 54 1 56 Q-7 55-7 44Z" fill="${id === 'back' ? SKIN_D : SKIN}"/>
        <path class="sleeve cuff" d="M-9-4 Q0-9 9-4 L8 35 L-8 35Z" fill="${c}"/></g></g>`;

  const MARKUP = `
  <g id="traveller">
    <ellipse id="shadow" cx="4" cy="4" rx="52" ry="7" fill="#1f2f3b" opacity=".22"/>
    <g id="body">
      ${arm('back', '#6f3431')}
      ${leg('back', '#28333f', '#17191d')}
      ${leg('front', '#34424f', '#201d1f')}
      <g id="torso">
        <g class="dubai">
          <path d="M-19-84 Q-4-97 14-86 Q22-60 18-2 Q0 8-19-2 Q-25-44-19-84Z" fill="#dfe9ea"/>
          <path d="M-19-84 Q-11-90-6-90 Q-13-46-7 3 L-19-2 Q-25-44-19-84Z" fill="#b7cbd1"/>
          <path d="M-19-7 L18-7 L18 1 Q0 9-19 1Z" fill="#4a3026"/>
          <path d="M4-88 Q13-62 11-46" stroke="#b8442c" stroke-width="3" fill="none"/>
          <rect x="5" y="-47" width="13" height="18" rx="1.5" fill="#fff8ea"/><rect x="7" y="-44" width="9" height="6" fill="#1f8a93"/>
        </g>
      </g>
      <g class="kashmir">
        <path id="pheran" fill="#8a4238"/><path id="pheran-shade" fill="#6f3431"/>
        <path id="pheran-hem" fill="none" stroke="#e3b65b" stroke-width="3.5"/>
      </g>
      <g id="neck">
        <path d="M-9-2 L-8-20 L8-20 L10 0 Q0 6-9-2Z" fill="${SKIN_D}"/>
        <g class="kashmir"><path d="M-15-2 Q-14-13 1-13 Q16-12 15-1 Q2 8-15-2Z" fill="#e3b65b"/><path d="M-13 0 Q-23 16-17 34 L-7 32 Q-9 14-3 2Z" fill="#cf9d42"/></g>
        <g class="dubai"><path d="M-10-1 L-8-9 L10-8 L14 3 L3 2Z" fill="#f4f8f6"/></g>
        <g id="head">
          <path d="M-14-26 Q-15-47 4-48 Q17-47 18-35 Q18-31 19-29 L24-22 Q24-19 20-19 L20-14 Q20-12 18-11 Q19-3 9-2 Q-5-2-9-11Z" fill="${SKIN}"/>
          <path d="M-9-11 Q-5-2 9-2 L6-7 Q-2-9-4-17Z" fill="${SKIN_D}"/>
          <path d="M-17-19 Q-23-54 2-56 Q22-58 21-40 Q12-45 2-41 Q0-31-4-29 L-6-20 Q-9-14-13-14Z" fill="${HAIR}"/>
          <ellipse cx="-6" cy="-24" rx="4" ry="5.5" fill="${SKIN}"/>
          <path d="M9-32 L17-33" stroke="${HAIR}" stroke-width="2.4" stroke-linecap="round"/>
          <ellipse cx="13.5" cy="-27" rx="1.7" ry="2.3" fill="${HAIR}"/>
          <path d="M13-11 Q16-10 19-12" stroke="#7d4730" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        </g>
      </g>
      <g id="laptop" opacity="0"><path d="M0 0 L44 0 L46 4 L0 4Z" fill="#56636d"/><path d="M42 1 L58-33 L62-32 L47 3Z" fill="#7c8a94"/></g>
      ${arm('front', '#8a4238')}
    </g>
  </g>`;

  function mount(svg) {
    svg.insertAdjacentHTML('beforeend', MARKUP);
    const el = svg.querySelector('#traveller');
    const $ = s => el.querySelector(s);
    const n = {};
    ['body', 'torso', 'neck', 'head', 'shadow', 'laptop', 'pheran', 'pheran-shade', 'pheran-hem',
      'leg-front', 'leg-back', 'knee-front', 'knee-back', 'foot-front', 'foot-back',
      'arm-front', 'arm-back', 'elbow-front', 'elbow-back'].forEach(k => { n[k] = $('#' + k); });
    const set = (k, x, y, r) => n[k].setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(r || 0).toFixed(2)})`);

    // Angles: positive swings a limb forward (to the right). SVG rotation runs the other way.
    const walkLeg = (a, amp) => ({
      hip: 25 * amp * Math.sin(a) + 3 * amp,
      knee: 4 + amp * (6 + 50 * Math.pow(Math.max(0, Math.cos(a)), 1.4)),
      foot: amp * (Math.cos(a) > 0 ? -12 * Math.cos(a) : 0)
    });
    const SEAT = [{ hip: 86, knee: 88, foot: 0 }, { hip: 80, knee: 74, foot: 0 }];
    const mix = (a, b, t) => ({ hip: lerp(a.hip, b.hip, t), knee: lerp(a.knee, b.knee, t), foot: lerp(a.foot, b.foot, t) });
    const joint = l => {
      const kx = Math.sin(rad(l.hip)) * THIGH, ky = Math.cos(rad(l.hip)) * THIGH;
      return { kx, ky, ax: kx + Math.sin(rad(l.hip - l.knee)) * SHIN, ay: ky + Math.cos(rad(l.hip - l.knee)) * SHIN };
    };

    /*
      name: 'walk' or 'sit'. phase: steps taken, in full cycles.
      amp: 1 mid-stride, 0 standing still. sit: 0 to 1, how far he has sat down. typing: small hand movement.
    */
    function pose(name, phase, amp, sit, typing) {
      amp = amp === undefined ? 1 : amp;
      sit = name === 'sit' ? (sit === undefined ? 1 : sit) : 0;
      const a = (phase || 0) * Math.PI * 2;
      const legs = { front: mix(walkLeg(a, amp), SEAT[0], sit), back: mix(walkLeg(a + Math.PI, amp), SEAT[1], sit) };
      const jf = joint(legs.front), jb = joint(legs.back);
      const hipY = -(Math.max(jf.ay, jb.ay) + 10);          // the lower foot always touches the ground
      const lean = lerp(3 * amp, -3, sit);
      n.body.setAttribute('transform', `translate(${(-26 * sit).toFixed(2)} 0)`);

      for (const s of ['front', 'back']) {
        const l = legs[s];
        set('leg-' + s, s === 'front' ? 1 : -1, hipY, -l.hip);
        set('knee-' + s, 0, THIGH, l.knee);
        set('foot-' + s, 0, SHIN, l.hip - l.knee + l.foot);
      }
      set('torso', 0, hipY, lean);
      const sx = Math.sin(rad(lean)) * 86, sy = hipY - Math.cos(rad(lean)) * 86;
      set('neck', sx, sy, lean * .6);
      n.head.setAttribute('transform', `rotate(${lerp(0, 9, sit).toFixed(2)} 0 -10)`);

      const swing = 24 * amp * Math.sin(a), t = typing || 0;
      set('arm-front', sx - 2, sy + 9, -lerp(-swing + 2, 22 + t, sit));
      set('elbow-front', 0, UPPER, -lerp(14 + 12 * amp + swing * -.4, 62 - t * 2, sit));
      set('arm-back', sx + 3, sy + 9, -lerp(swing + 2, 30 - t, sit));
      set('elbow-back', 0, UPPER, -lerp(14 + 12 * amp + swing * .4, 54 + t * 2, sit));
      set('laptop', 24, hipY - 17, 0);
      n.laptop.setAttribute('opacity', Math.max(0, sit * 3 - 2).toFixed(2));

      // The pheran hangs from the shoulders and its hem follows the knees
      const front = Math.max(jf.kx, jb.kx, 6) + 17, rear = Math.min(jf.kx, jb.kx, -6) - 19;
      const hem = hipY + 50, f1 = x => x.toFixed(1);
      n.pheran.setAttribute('d', `M${f1(sx - 20)} ${f1(sy + 3)} Q${f1(sx)} ${f1(sy - 11)} ${f1(sx + 17)} ${f1(sy + 2)} Q${f1(sx + 27)} ${f1(sy + 50)} ${f1(front)} ${f1(hem)} Q0 ${f1(hem + 9)} ${f1(rear)} ${f1(hem - 1)} Q${f1(sx - 29)} ${f1(sy + 50)} ${f1(sx - 20)} ${f1(sy + 3)}Z`);
      n['pheran-shade'].setAttribute('d', `M${f1(sx - 20)} ${f1(sy + 3)} L${f1(sx - 8)} ${f1(sy - 3)} Q${f1(sx - 17)} ${f1(sy + 60)} ${f1(rear + 17)} ${f1(hem + 3)} L${f1(rear)} ${f1(hem - 1)} Q${f1(sx - 29)} ${f1(sy + 50)} ${f1(sx - 20)} ${f1(sy + 3)}Z`);
      n['pheran-hem'].setAttribute('d', `M${f1(front - 1)} ${f1(hem - 5)} Q0 ${f1(hem + 3)} ${f1(rear + 1)} ${f1(hem - 6)}`);
      n.shadow.setAttribute('rx', lerp(46 + 10 * amp * Math.abs(Math.sin(a)), 40, sit).toFixed(1));
    }

    function place(x, facing, y, scale) {
      const s = scale || 1;
      el.setAttribute('transform', `translate(${x.toFixed(2)} ${(y || 0).toFixed(2)}) scale(${(s * (facing || 1)).toFixed(3)} ${s.toFixed(3)})`);
    }

    // The pheran is for Kashmir; he lands in Dubai in office clothes
    function dress(where) {
      if (el.dataset.dress === where) return;
      el.dataset.dress = where;
      const k = where === 'kashmir';
      el.querySelectorAll('.kashmir').forEach(e => { e.style.display = k ? '' : 'none'; });
      el.querySelectorAll('.dubai').forEach(e => { e.style.display = k ? 'none' : ''; });
      el.querySelectorAll('#arm-front .sleeve').forEach(e => e.setAttribute('fill', k ? '#96493d' : '#eef4f2'));
      el.querySelectorAll('#arm-back .sleeve').forEach(e => e.setAttribute('fill', k ? '#6f3431' : '#b7cbd1'));
    }

    dress('kashmir'); pose('walk', 0); place(0, 1);
    return { pose, place, dress, el };
  }

  window.Character = { mount, STRIDE };
})();
