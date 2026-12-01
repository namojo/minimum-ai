/* 6장 — 1만 시간과 강화학습: 슬라이드별 움직임과 조작 */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (parent, tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
  /** 씨앗이 있는 난수(같은 시연을 매번 똑같이 되풀이하기 위해) */
  const rng = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const fmt = (n) => Math.round(n).toLocaleString('ko-KR');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

  /* ═════════ 알고리즘(화면과 분리 — node 로 따로 검증한다: qa/ch06_tests/test_ch06.js) ═════════ */

  /* 격자 세계 Q-러닝.
     지도: '#' 나무(못 지나간다) · 'S' 출발 · 'G' 깃발 · 'D' 웅덩이(엉뚱한 곳) · '.' 빈 칸
     행동 4가지(위·오른쪽·아래·왼쪽), 보상은 도착한 칸에서만 받는다. Q[s][a] ← Q + α(r + γ·max Q[s'] − Q) */
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  function makeGrid(map, o = {}) {
    const W = map[0].length, H = map.length, N = W * H;
    const alpha = o.alpha ?? 0.5, gamma = o.gamma ?? 0.9, eps = o.eps ?? 0.15;
    let cap = o.cap ?? 300, rnd = o.rnd || Math.random;
    const wall = new Uint8Array(N); let start = 0, flag = -1, pond = -1;
    map.forEach((row, y) => [...row].forEach((ch, x) => { const i = y * W + x; if (ch === '#') wall[i] = 1; else if (ch === 'S') start = i; else if (ch === 'G') flag = i; else if (ch === 'D') pond = i; }));
    const flag0 = flag, Q = new Float32Array(N * 4), hist = [], S = { s: start, n: 0 };
    const rw = { flag: o.flagR ?? 1, pond: o.pondR ?? 0 };
    const to = (s, a) => { const x = (s % W) + DX[a], y = ((s / W) | 0) + DY[a]; if (x < 0 || y < 0 || x >= W || y >= H) return s; const t = y * W + x; return wall[t] ? s : t; };
    const vmax = (s) => Math.max(Q[s * 4], Q[s * 4 + 1], Q[s * 4 + 2], Q[s * 4 + 3]);
    const argmax = (s) => { let a = 0; for (let k = 1; k < 4; k++) if (Q[s * 4 + k] > Q[s * 4 + a]) a = k; return a; };
    /** 가장 값진 행동. 값이 같으면 그중 하나를 고르게 뽑는다 */
    const best = (s) => { let m = -Infinity, k = 0, pick = 0; for (let a = 0; a < 4; a++) { const v = Q[s * 4 + a]; if (v > m + 1e-9) { m = v; k = 1; pick = a; } else if (v > m - 1e-9 && rnd() < 1 / ++k) pick = a; } return pick; };
    const terminal = (s) => s === flag || (s === pond && rw.pond !== 0);
    const reward = (s) => (s === flag ? rw.flag : s === pond ? rw.pond : 0);
    const reset = () => { S.s = start; S.n = 0; };
    /** 한 걸음: ε 확률로 아무 쪽이나, 아니면 지금 가장 값진 쪽. 받은 보상으로 그 걸음의 값을 고친다 */
    const step = (learn = true, e = eps) => {
      const s = S.s, a = rnd() < e ? (rnd() * 4) | 0 : best(s), t = to(s, a), r = reward(t), end = terminal(t);
      if (learn) Q[s * 4 + a] += alpha * (r + (end ? 0 : gamma * vmax(t)) - Q[s * 4 + a]);
      S.s = t; S.n++;
      return { s: t, a, r, end, done: end || S.n >= cap };
    };
    const finish = (o) => { hist.push(o.end ? S.n : cap); return { steps: S.n, at: o.end ? (S.s === flag ? 'flag' : 'pond') : null }; };
    const episode = () => { reset(); let o; do o = step(); while (!o.done); return finish(o); };
    const train = (k) => { let o = null; for (let i = 0; i < k; i++) o = episode(); return o; };
    /** 탐험 없이 배운 대로만 걸어 본다(Q는 고치지 않는다) */
    const evaluate = (k = 100, lim = 100) => {
      const keep = cap, ks = S.s, kn = S.n; cap = lim; let f = 0, p = 0, st = 0;
      for (let i = 0; i < k; i++) { reset(); let o; do o = step(false, 0); while (!o.done); if (o.end) { if (S.s === flag) f++; else p++; st += S.n; } }
      cap = keep; S.s = ks; S.n = kn;
      return { flag: f / k, pond: p / k, steps: f + p ? st / (f + p) : null };
    };
    /** 배운 대로 한 번 걸어 본 칸들(시험 주행, Q는 고치지 않는다) */
    const walk = (lim = 60) => {
      const ks = S.s, kn = S.n; reset(); const cells = [start]; let o;
      do { o = step(false, 0); cells.push(o.s); } while (!o.end && S.n < lim);
      S.s = ks; S.n = kn; return cells;
    };
    /** 지금 배운 길: 출발점에서 가장 값진 쪽만 따라간 경로 */
    const path = () => {
      const cells = [start], seen = new Set([start]); let s = start;
      for (;;) {
        if (vmax(s) <= 1e-6) return { cells, at: null };
        const t = to(s, argmax(s)); if (t === s || seen.has(t)) return { cells, at: null };
        cells.push(t); seen.add(t); s = t;
        if (terminal(s)) return { cells, at: s === flag ? 'flag' : 'pond' };
      }
    };
    /** 출발점에서 goal 칸까지의 최단 걸음 수(너비 우선 탐색) */
    const dist = (goal) => {
      const d = new Int32Array(N).fill(-1), q = [start]; d[start] = 0;
      for (let h = 0; h < q.length; h++) { const s = q[h]; if (s === goal) return d[s]; for (let a = 0; a < 4; a++) { const t = to(s, a); if (d[t] < 0) { d[t] = d[s] + 1; q.push(t); } } }
      return Infinity;
    };
    /** 배운 길에 대한 확신(0~1): 출발점의 값 ÷ 최단 경로를 완전히 익혔을 때의 값 */
    const conf = () => { const g = rw.flag ? flag : rw.pond ? pond : -1; if (g < 0) return 0; return clamp(vmax(start) / gamma ** (dist(g) - 1), 0, 1); };
    return {
      W, H, wall, Q, hist, S, rw, gamma, to, vmax, argmax, reset, step, finish, episode, train, evaluate, walk, path, dist, conf, terminal,
      get start() { return start; }, get flag() { return flag; }, get pond() { return pond; }, get cap() { return cap; },
      free(i) { return i >= 0 && i < N && !wall[i] && i !== start && i !== pond; },
      setFlag(i) { flag = i; },
      clear(r) { Q.fill(0); hist.length = 0; flag = flag0; if (r) rnd = r; reset(); },
    };
  }
  const MAP_BIG = ['....#......G', '.#..#..##...', '.#.....#..#.', '...##.....#.', '.#....#.#...', '.#.##.#...#.', 'S.....#.#...'];
  const MAP_SMALL = ['...#....G', '.#...#.#.', '.#.#...#.', '...#.#...', '.#...#.#.', 'S..#....D'];

  /** 지금 배운 길이 몇 차선인지: 확신 × 최근 20판이 얼마나 곧장 갔는지 → 1(오솔길)~8(고속도로) */
  function lanesOf(G) {
    const p = G.path(); if (!p.at) return { p, lanes: 0 };
    const d = G.dist(p.at === 'flag' ? G.flag : G.pond), h = G.hist.slice(-20);
    const e = mean(h.map((n) => Math.min(1, d / n / 0.7)));
    return { p, lanes: clamp(Math.ceil(8 * G.conf() * e), 1, 8) };
  }
  const laneName = (n) => (n <= 0 ? '아직 길이 없다' : n === 1 ? '오솔길' : n >= 8 ? '8차선 왕복 고속도로' : `${n}차선 도로`);

  /* 10미터 퍼팅: 힘(0~1)을 주면 그린 빠르기에 따라 굴러간다. 빠르기는 그린마다 다르고, 치는 사람은 모른다 */
  function makePutt(rnd = Math.random) {
    const full = 13 + rnd() * 6;
    return { full, hole: 10, shoot(power) { return clamp(power, 0.03, 1) * full * (1 + (rnd() - 0.5) * 0.04); } };
  }

  /* 손목 각도(0~45°)와 타구 거리(시연용 가상 함수). 가장 좋은 각도는 타자마다 다르고, 타자는 모른다 */
  function makeSwing(rnd = Math.random) {
    const best = 10 + Math.floor(rnd() * 26);
    return { best, dist: (a) => 30 + 90 * Math.exp(-(((a - best) / 14) ** 2)) };
  }
  /** 시행착오: 1도 바꿔 휘둘러 보고, 더 멀리 가면 그 각도를 기억하고 같은 쪽으로, 아니면 반대쪽으로 */
  function makeClimber(sw, a0) {
    let a = a0, dir = a0 < 23 ? 1 : -1, cur = sw.dist(a0);
    return {
      get a() { return a; }, get cur() { return cur; },
      trial() { const t = clamp(a + dir, 0, 45), r = sw.dist(t), ok = r > cur + 1e-9; if (ok) { a = t; cur = r; } else dir = -dir; return { t, r, ok }; },
    };
  }

  /* 미엘린 개념 곡선: 본문의 '최대 100배'에 맞춰 0회 → ×1, 1만 회 → ×100 */
  const mySpeed = (reps) => 1 + 99 * (Math.min(reps, 1e4) / 1e4) ** 0.6;
  const myLayers = (reps) => Math.ceil(8 * Math.sqrt(Math.min(reps, 1e4) / 1e4));

  /* CPU·GPU 개념 모형: CPU 는 한 번에 하나씩(1단위), GPU 는 일꾼 하나가 SLOW 배 느리지만 CORES 개가 동시에 */
  const CORES = 2400, SLOW = 8, HARD = 40;
  const raceTime = (task, n) => (task === 'add' ? { cpu: n, gpu: Math.ceil(n / CORES) * SLOW } : { cpu: HARD, gpu: HARD * SLOW });

  /* 하루 h시간씩이면 1만 시간까지 몇 년(단순 계산) */
  const yearsFor = (h) => 10000 / (h * 365);

  D.ch6 = { rng, makeGrid, MAP_BIG, MAP_SMALL, lanesOf, makePutt, makeSwing, makeClimber, mySpeed, myLayers, raceTime, CORES, SLOW, HARD, yearsFor };
  if (typeof document === 'undefined') return;   // node 검증에서는 여기까지

  /* ═════════ 화면 도우미 ═════════ */
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -40, opacity: 0, duration: 0.45 }, 0);
  /** 펜으로 두른 동그라미: 조금 일그러지고 끝이 겹친다 */
  function handLoop(cx, cy, rx, ry, seed = 1, turns = 1.1) {
    const r = rng(seed), ph = r() * 6, a0 = -2.1 + r() * 0.4, n = 54; let d = '';
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = a0 + t * turns * Math.PI * 2, k = 1 + 0.035 * Math.sin(3 * a + ph) + 0.05 * t;
      d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rx * k).toFixed(1) + ' ' + (cy + Math.sin(a) * ry * k).toFixed(1);
    }
    return d;
  }
  /** 선을 펜으로 긋는다(stroke-dashoffset) */
  const pen = (tl, p, at, dur = 0.6, ease = 'power2.inOut') => {
    /* 대시 L, 틈 L+40. 시작 오프셋을 틈 안쪽(L+20)에 두어야 둥근 끝이 출발점에 점으로 비치지 않는다 */
    const L = p.getTotalLength() + 2; p.style.strokeDasharray = `${L} ${L + 40}`;
    tl.fromTo(p, { strokeDashoffset: L + 20 }, { strokeDashoffset: 0, duration: dur, ease }, at);
  };
  /** 형광펜을 왼쪽에서 오른쪽으로 */
  const hl = (tl, els, at, dur = 0.6) => { if (els && (els.length ?? 1)) tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: dur, ease: 'power2.inOut', stagger: 0.2 }, at); };
  const pop = (tl, els, at, o = {}) => tl.from(els, { scale: 0.6, opacity: 0, duration: 0.4, ease: 'back.out(2.2)', ...o }, at);

  /* ── 격자 세계 그림(10·11·14번 공용) ── */
  const LEAF = (s) => `M0 0C${-0.55 * s} ${-0.35 * s} ${-0.45 * s} ${-1.05 * s} 0 ${-1.3 * s}C${0.45 * s} ${-1.05 * s} ${0.55 * s} ${-0.35 * s} 0 0Z`;
  function plant(g, cx, cy, cs, seed) {
    const r = rng(seed * 31 + 7), s = cs * 0.4, bx = cx + (r() - 0.5) * cs * 0.12, by = cy + cs * 0.32;
    for (let k = 0; k < 3; k++) {
      const gg = mk(g, 'g', { transform: `translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${((k - 1) * 40 + (r() - 0.5) * 22).toFixed(1)}) scale(${(0.82 + r() * 0.3).toFixed(2)})` });
      mk(gg, 'path', { class: 'lf' + (r() < 0.45 ? ' b' : ''), d: LEAF(s) });
      mk(gg, 'path', { class: 'vein', d: `M0 0L0 ${(-1.15 * s).toFixed(1)}` });
    }
  }
  function gridView(svg, G, cs) {
    const W = G.W, H = G.H, cx = (i) => (i % W) * cs + cs / 2, cy = (i) => ((i / W) | 0) * cs + cs / 2, u = cs / 80;
    svg.setAttribute('viewBox', `0 0 ${W * cs} ${H * cs}`); svg.innerHTML = '';
    const gBg = mk(svg, 'g'), gVal = mk(svg, 'g'), gRoad = mk(svg, 'g'), gArr = mk(svg, 'g'), gTrail = mk(svg, 'g'), gObj = mk(svg, 'g');
    const vals = [], arrs = [];
    for (let i = 0; i < W * H; i++) {
      const x = (i % W) * cs, y = ((i / W) | 0) * cs;
      mk(gBg, 'rect', { class: 'cellb', x, y, width: cs, height: cs, 'data-i': i });
      if (G.wall[i]) { plant(gBg, cx(i), cy(i), cs, i); continue; }
      vals[i] = mk(gVal, 'rect', { class: 'cellv', x: x + 2, y: y + 2, width: cs - 4, height: cs - 4 });
      arrs[i] = mk(gArr, 'path', { class: 'arr', d: `M${-7 * u} ${4 * u}L0 ${-5 * u}L${7 * u} ${4 * u}` });
    }
    const rc = mk(gRoad, 'polyline', { class: 'rd-c' }), rf = mk(gRoad, 'polyline', { class: 'rd-f' }), rm = mk(gRoad, 'polyline', { class: 'rd-m' });
    const trail = mk(gTrail, 'polyline', { class: 'trail' });
    mk(gObj, 'circle', { class: 'st', cx: cx(G.start), cy: cy(G.start), r: cs * 0.32 });
    mk(gObj, 'text', { class: 'st-t', x: cx(G.start), y: cy(G.start) + 5 * u, 'font-size': Math.round(17 * u) }).textContent = '출발';
    if (G.pond >= 0) {
      const pg = mk(gObj, 'g', { transform: `translate(${cx(G.pond)} ${cy(G.pond)})` });
      mk(pg, 'ellipse', { class: 'pond', rx: cs * 0.4, ry: cs * 0.27 });
      mk(pg, 'path', { class: 'rip', d: `M${-16 * u} ${-2 * u}q${8 * u} ${-6 * u} ${16 * u} 0M${2 * u} ${8 * u}q${7 * u} ${-5 * u} ${14 * u} 0` });
    }
    const fg = mk(gObj, 'g');
    mk(fg, 'path', { class: 'pole', d: `M${-8 * u} ${24 * u}L${-8 * u} ${-24 * u}` });
    mk(fg, 'path', { class: 'cloth', d: `M${-8 * u} ${-24 * u}L${22 * u} ${-14 * u}L${-8 * u} ${-4 * u}Z` });
    const xg = mk(gObj, 'g', { opacity: 0 });
    mk(xg, 'path', { class: 'xm', d: `M${-18 * u} ${-18 * u}L${18 * u} ${18 * u}M${18 * u} ${-18 * u}L${-18 * u} ${18 * u}` });
    mk(xg, 'text', { class: 'xt', y: 44 * u }).textContent = '없다!';
    const ag = mk(gObj, 'circle', { class: 'ag', r: cs * 0.17, cx: cx(G.start), cy: cy(G.start) });
    const V = {
      cs, W, H, cx, cy,
      paint() {
        for (let i = 0; i < W * H; i++) {
          if (!vals[i]) continue;
          const v = G.vmax(i), on = v > 1e-6 && !G.terminal(i);
          vals[i].style.opacity = v > 1e-6 ? (0.1 + 0.62 * Math.sqrt(Math.min(1, v))).toFixed(3) : 0;
          arrs[i].style.opacity = on ? (0.25 + 0.6 * Math.min(1, v)).toFixed(3) : 0;
          if (on) arrs[i].setAttribute('transform', `translate(${cx(i)} ${cy(i)}) rotate(${G.argmax(i) * 90})`);
        }
      },
      road(cells, lanes) {
        const pts = lanes > 0 ? cells.map((i) => `${cx(i)},${cy(i)}`).join(' ') : '';
        const w = 5 * u + lanes * ((cs * 0.74 - 5 * u) / 8);
        [rc, rf, rm].forEach((p) => p.setAttribute('points', pts));
        rc.style.strokeWidth = w + 6 * u; rf.style.strokeWidth = w; rm.style.opacity = lanes >= 2 ? 1 : 0;
      },
      trail(cells) { trail.setAttribute('points', cells ? cells.map((i) => `${cx(i)},${cy(i)}`).join(' ') : ''); },
      agent(i, anim) { if (anim) gsap.to(ag, { attr: { cx: cx(i), cy: cy(i) }, duration: 0.05, ease: 'none' }); else { gsap.killTweensOf(ag); gsap.set(ag, { attr: { cx: cx(i), cy: cy(i) } }); } },
      setFlag() { fg.setAttribute('transform', `translate(${cx(G.flag)} ${cy(G.flag)})`); },
      mark(i) { if (i < 0) { xg.setAttribute('opacity', 0); return; } xg.setAttribute('transform', `translate(${cx(i)} ${cy(i)})`); gsap.fromTo(xg, { attr: { opacity: 0 } }, { attr: { opacity: 1 }, duration: 0.3 }); },
      cellAt(e) { const r = svg.getBoundingClientRect(); const x = Math.floor(((e.clientX - r.left) / r.width) * W), y = Math.floor(((e.clientY - r.top) / r.height) * H); return x >= 0 && y >= 0 && x < W && y < H ? y * W + x : -1; },
    };
    V.setFlag(); V.paint(); V.road([], 0);
    return V;
  }

  /* ───────── 01 표지 ───────── */
  D.define('cover', {
    build(el, c) {
      const loop = $('.ch-mark .loop', el); loop.setAttribute('d', handLoop(120, 112, 104, 92, 6, 1.12));
      /* 바를 정(正) 대신 다섯 획 묶음: 한 획 = 100시간, 100획 = 1만 시간 */
      const svg = $('.tally svg', el), r = rng(66); c.strokes = [];
      for (let g = 0; g < 20; g++) {
        const x0 = 8 + (g % 10) * 64, y0 = 8 + Math.floor(g / 10) * 64;
        for (let k = 0; k < 4; k++) { const x = x0 + k * 11 + (r() - 0.5) * 3; c.strokes.push(mk(svg, 'path', { d: `M${x.toFixed(1)} ${(y0 + r() * 3).toFixed(1)}L${(x + (r() - 0.5) * 4).toFixed(1)} ${(y0 + 46 + r() * 3).toFixed(1)}` })); }
        c.strokes.push(mk(svg, 'path', { class: 'd', d: `M${x0 - 7} ${y0 + 38 + r() * 4}L${x0 + 42} ${y0 + 6 + r() * 4}` }));
      }
      c.strokes.forEach((p) => { const L = p.getTotalLength() + 2; p.style.strokeDasharray = `${L} ${L + 40}`; p.style.strokeDashoffset = L + 20; });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cover-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.3, ease: 'power3.inOut' }, 0.1)
        .from($('.cover-print img', el), { scale: 1.14, duration: 2.4, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cover-title', el), { dur: 1.9 }), 0.5);
      pen(tl, loop, 0.9, 0.8);
      tl.from($('.ch-mark span', el), { scale: 0, opacity: 0, duration: 0.5, ease: 'back.out(2.4)' }, 1.4)
        .from($('.cover-sub', el), { y: 24, opacity: 0, duration: 0.5 }, 2.3);
      hl(tl, $('.cover-sub .hl', el), 2.6, 0.7);
      tl.from($('.tally .hand', el), { opacity: 0, duration: 0.4 }, 2.6)
        .from($('.cover-note', el), { y: 40, opacity: 0, duration: 0.6, ease: 'back.out(1.6)' }, 3.0);
      return [tl];
    },
    live(el, c) {
      const out = $('.tally .hand', el); let k = 0, id = 0, hold = 0;
      const say = (n, done) => { out.innerHTML = `연습 <b>${fmt(n)}</b>${done ? '시간 — 천재?' : '시간째'}`; };
      const clear = () => { c.strokes.forEach((p) => { gsap.killTweensOf(p); p.style.strokeDashoffset = p.getTotalLength() + 22; }); k = 0; say(0); };
      clear();
      const tick = () => {
        if (hold > 0) { if (--hold === 0) clear(); return; }
        const p = c.strokes[k]; gsap.to(p, { strokeDashoffset: 0, duration: 0.14, ease: 'power1.out' }); k++;
        say(k * 100, k >= c.strokes.length);
        if (k >= c.strokes.length) hold = 22;
      };
      const t0 = setTimeout(() => { id = setInterval(tick, 140); }, 1800);
      return () => { clearTimeout(t0); clearInterval(id); c.strokes.forEach((p) => gsap.killTweensOf(p)); };
    },
  });

  /* ───────── 02 역전의 명수 ───────── */
  D.define('gunsan', {
    build(el) {
      const loop = $('.bd-loop .loop', el); loop.setAttribute('d', handLoop(130, 100, 112, 84, 2, 1.1));
      const nb = $('.n-b', el), tl = D.tl(); kick(tl, el);
      tl.from($('.board', el), { y: 40, opacity: 0, duration: 0.6, ease: 'back.out(1.4)' }, 0.1)
        .from($('.bd-inn', el), { opacity: 0, x: -20, duration: 0.4 }, 0.5)
        .from($$('.bd-row', el), { x: -40, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.55)
        .from($$('.gs-q > *', el), { y: 30, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.7)
        .add(D.count(nb, 1, 5, 1.5, (v) => String(Math.round(v)), 'power1.inOut'), 1.4)
        .fromTo(nb, { scale: 1 }, { scale: 1.18, duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out' }, 2.9);
      pen(tl, loop, 3.0, 0.7);
      tl.from($('.bd-tag', el), { opacity: 0, rotation: -8, duration: 0.4 }, 3.5);
      hl(tl, $('.gs-q2 .hl', el), 1.6);
      const s1 = D.tl(); pop(s1, $$('.gs-wow', el), 0, { stagger: 0.3, scale: 0.2, duration: 0.5 });
      const s2 = D.tl().fromTo($$('.gs-wow', el), { '--x': 0 }, { '--x': 1, stagger: 0.2, duration: 0.4, ease: 'power2.inOut' }, 0)
        .from($('.gs-fact', el), { y: 30, opacity: 0, duration: 0.6 }, 0.4);
      hl(s2, $('.gs-fact .hl', el), 0.9, 0.7);
      return [tl, s1, s2];
    },
  });

  /* ───────── 03 1만 시간 ───────── */
  D.define('rule', {
    build(el, c) {
      const cv = $('canvas', el), ctx = cv.getContext('2d'), range = $('input', el), hrs = $('.hrs', el), yb = $('.yrs b', el);
      c.st = { p: 0, h: 3 };
      c.draw = () => {
        const S = 12.8, per = c.st.h * 365, fill = Math.round(c.st.p * 10000);
        const ink2 = D.rgba('ink', 0.5), sky = D.color('sky'), red = D.color('red'), ink = D.color('ink');
        ctx.clearRect(0, 0, 1440, 1280);
        ctx.fillStyle = D.color('card'); ctx.fillRect(0, 0, 1280, 1280);
        const last = Math.floor(9999 / per);
        ctx.strokeStyle = D.rgba('ink', 0.1); ctx.lineWidth = 1;
        for (let i = 0; i < 10000; i++) {
          const x = (i % 100) * S, y = Math.floor(i / 100) * S, yr = Math.floor(i / per);
          if (i < fill) { ctx.fillStyle = yr === last && yr > 0 ? red : yr % 2 ? sky : ink2; ctx.fillRect(x, y, S, S); }
          else ctx.strokeRect(x + 2, y + 2, S - 4, S - 4);
        }
        ctx.strokeStyle = D.rgba('ink', 0.3); ctx.lineWidth = 2; ctx.beginPath();
        for (let k = 10; k < 100; k += 10) { ctx.moveTo(k * S, 0); ctx.lineTo(k * S, 1280); ctx.moveTo(0, k * S); ctx.lineTo(1280, k * S); }
        ctx.stroke();
        ctx.strokeStyle = ink; ctx.lineWidth = 5; ctx.strokeRect(2.5, 2.5, 1275, 1275);
        /* 한 해의 몫이 끝나는 줄 옆에 'n년' */
        ctx.font = '700 40px "JetBrains Mono", monospace'; ctx.textBaseline = 'middle';
        const labs = [];
        for (let k = 0; k <= last; k++) {
          const end = Math.min(9999, (k + 1) * per - 1); if (end >= fill) break;
          labs.push({ k, y: Math.min(1256, Math.floor(end / 100) * S + S / 2), t: (k + 1) * per - 1 > 9999 ? `${yearsFor(c.st.h).toFixed(1)}년` : `${k + 1}년` });
        }
        let prevY = 1e9;   // 아래(마지막 해)부터 거꾸로 — 겹치면 앞의 해를 건너뛴다
        for (let j = labs.length - 1; j >= 0; j--) {
          const L = labs[j]; if (prevY - L.y < 46) continue;
          ctx.fillStyle = L.k === last && L.k > 0 ? red : ink; ctx.fillText(L.t, 1300, L.y); prevY = L.y;
        }
      };
      const setH = (anim) => {
        c.st.h = +range.value; hrs.textContent = c.st.h; yb.textContent = yearsFor(c.st.h).toFixed(1);
        if (anim) { c.tls[0].progress(1); gsap.fromTo(c.st, { p: 0 }, { p: 1, duration: 1.3, ease: 'power2.inOut', onUpdate: c.draw }); } else c.draw();
      };
      c.setH = setH;
      range.addEventListener('input', () => setH(true));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rule-title', el), { y: 50, opacity: 0, duration: 0.6 }, 0.1)
        .from($('.rule-lead', el), { y: 30, opacity: 0, duration: 0.5 }, 0.4)
        .from($('.grid10k canvas', el), { scale: 0.92, opacity: 0, duration: 0.6, ease: 'back.out(1.5)' }, 0.3)
        .fromTo(c.st, { p: 0 }, { p: 1, duration: 2.2, ease: 'power1.inOut', onUpdate: () => c.draw() }, 0.7)
        .from($('.rule-sim', el), { y: 50, opacity: 0, duration: 0.6, ease: 'back.out(1.4)' }, 0.8)
        .from($$('.g-cap, .g-year', el), { opacity: 0, duration: 0.5, stagger: 0.3 }, 2.4);
      const s1 = D.tl().from($('.rule-foot', el), { y: 30, opacity: 0, duration: 0.6 }, 0);
      hl(s1, $('.rule-foot .hl', el), 0.4, 0.7);
      return [tl, s1];
    },
    enter(el, c) { $('input', el).value = 3; c.st.h = 3; $('.hrs', el).textContent = 3; $('.yrs b', el).textContent = yearsFor(3).toFixed(1); },
  });

  /* ───────── 04 정글과 고속도로 ───────── */
  D.define('jungle', {
    build(el) {
      /* 아래 띠: 오솔길 → 1·2·4·8차선 */
      const svg = $('.road', el), CY = 92;
      const r = rng(4); let d = `M0 ${CY}`;
      for (let x = 20; x <= 290; x += 18) d += `L${x} ${(CY + Math.sin(x / 26) * 16 + (r() - 0.5) * 8).toFixed(1)}`;
      mk(svg, 'path', { class: 'path0', d });
      for (let k = 0; k < 9; k++) { const x = 30 + k * 32, y = k % 2 ? 28 : 150; mk(svg, 'path', { class: 'leaf' + (k % 3 ? ' b' : ''), d: LEAF(18), transform: `translate(${x} ${y}) rotate(${k % 2 ? 160 + k * 7 : -20 + k * 6})` }); }
      const SEG = [[320, 620, 1], [690, 1000, 2], [1070, 1360, 4], [1430, 1680, 8]];
      const wOf = (n) => 14 + n * 19;
      let prev = [296, 4];
      SEG.forEach(([a, b, n]) => {
        const w = wOf(n);
        mk(svg, 'path', { class: 'edge', d: `M${prev[0]} ${CY - prev[1] / 2}L${a} ${CY - w / 2}L${b} ${CY - w / 2}L${b} ${CY + w / 2}L${a} ${CY + w / 2}L${prev[0]} ${CY + prev[1] / 2}Z` });
        for (let k = 1; k < n; k++) {
          const y = CY - w / 2 + (w * k) / n;
          mk(svg, 'path', { class: 'lane' + (n >= 2 && k === n / 2 ? ' mid' : ''), d: `M${a + 10} ${y}L${b - 10} ${y}` });
        }
        prev = [b, w];
      });
      const p2 = $('.p2', el), t2 = $('.t2', el);
      gsap.set(p2, { clipPath: 'inset(0% 0% 0% 100%)' }); gsap.set(t2, { opacity: 0 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.p1', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($$('.t1 > *', el), { y: 40, opacity: 0, stagger: 0.2, duration: 0.6 }, 0.5);
      /* 되감기가 끝나면 0단계 모습을 확실히 고정한다(빠르게 넘기면 시작값이 덜 돌아오는 경우가 있다) */
      const s1 = D.tl({ onReverseComplete() { gsap.set($('.p1', el), { clipPath: 'inset(0% 0% 0% 0%)' }); gsap.set(p2, { clipPath: 'inset(0% 0% 0% 100%)' }); gsap.set($('.t1', el), { opacity: 1, y: 0 }); gsap.set(t2, { opacity: 0 }); } })
        .fromTo($('.p1', el), { clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 100% 0% 0%)', duration: 0.7, ease: 'power3.in', immediateRender: false }, 0)
        .fromTo(p2, { clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.0, ease: 'power3.out', immediateRender: false }, 0.5)
        .fromTo($('.t1', el), { opacity: 1, y: 0 }, { opacity: 0, y: -20, duration: 0.35, immediateRender: false }, 0)
        .fromTo(t2, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.6 }, 0.45);
      const s2 = D.tl()
        .fromTo(svg, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 2.0, ease: 'power1.inOut' }, 0)
        .from($('.l0', el), { opacity: 0, y: 10, duration: 0.3 }, 0.1)
        .from($('.rd-hand', el), { opacity: 0, x: -30, duration: 0.5 }, 0.7)
        .from($('.l1', el), { opacity: 0, y: 10, duration: 0.3 }, 1.8)
        .from($$('.jg-q', el), { y: 30, opacity: 0, stagger: 0.25, duration: 0.5, ease: 'back.out(1.6)' }, 2.0);
      return [tl, s1, s2];
    },
  });

  /* ───────── 05 미엘린 ───────── */
  D.define('myelin', {
    build(el, c) {
      const svg = $('.axon', el), Y = 150, X0 = 172, X1 = 1545;
      for (let k = 0; k < 6; k++) { const a = Math.PI * (0.62 + k * 0.15); const x = 110 + Math.cos(a) * 60, y = Y + Math.sin(a) * 60, x2 = 110 + Math.cos(a) * 120, y2 = Y + Math.sin(a) * 110;
        mk(svg, 'path', { class: 'den', d: `M${x} ${y}L${x2} ${y2}l${(Math.cos(a + 0.5) * 30).toFixed(1)} ${(Math.sin(a + 0.5) * 30).toFixed(1)}M${x2} ${y2}l${(Math.cos(a - 0.5) * 26).toFixed(1)} ${(Math.sin(a - 0.5) * 26).toFixed(1)}` }); }
      mk(svg, 'circle', { class: 'soma', cx: 110, cy: Y, r: 62 }); mk(svg, 'circle', { class: 'nuc', cx: 104, cy: Y - 4, r: 20 });
      mk(svg, 'path', { class: 'wire', d: `M${X0} ${Y}L${X1} ${Y}` });
      mk(svg, 'path', { class: 'wire', d: `M${X0} 262L${X1} 262`, style: 'stroke-width:3;opacity:.45' });
      mk(svg, 'text', { x: X0 + 10, y: 250 }).textContent = '비교용: 연습 전(미엘린 없음)';
      c.lays = []; c.nodes = [X0];
      for (let s = 0; s < 9; s++) {
        const x = 240 + s * 148, g = mk(svg, 'g'), arr = [];
        for (let l = 7; l >= 0; l--) { const h = 22 + l * 9; arr[l] = mk(g, 'rect', { class: 'lay', x, y: Y - h / 2, width: 118, height: h, rx: h / 2 }); }
        c.lays.push(arr);
        if (s < 8) { c.nodes.push(x + 133); mk(svg, 'line', { class: 'node', x1: x + 133, x2: x + 133, y1: Y - 52, y2: Y + 52 }); }
      }
      c.nodes.push(X1);
      const jump = mk(svg, 'text', { x: 372, y: 70, class: 'jump' }); jump.textContent = '↓ 감싸지지 않은 틈(랑비에 결절)을 건너뛰며 신호가 달린다 — 도약 전도';
      const mus = mk(svg, 'ellipse', { class: 'mus', cx: 1612, cy: Y, rx: 62, ry: 96 });
      for (let k = -3; k <= 3; k++) mk(svg, 'path', { class: 'mus-l', d: `M${1612 + k * 14} ${Y - 84 + Math.abs(k) * 6}L${1612 + k * 14} ${Y + 84 - Math.abs(k) * 6}` });
      c.pl = mk(svg, 'circle', { class: 'pl', cx: X0, cy: Y, r: 15, opacity: 0 }); c.pg = mk(svg, 'circle', { class: 'pg', cx: X0, cy: 262, r: 11, opacity: 0 });
      const range = $('input', el), repsEl = $('.reps', el), lay = $('.nlay', el), spd = $('.spd', el), out = $('.my-out', el);
      c.reps = 0;
      c.set = () => {
        const v = +range.value; c.reps = v <= 0 ? 0 : Math.round(10 ** v);
        const L = myLayers(c.reps), s = mySpeed(c.reps);
        repsEl.textContent = fmt(c.reps); lay.textContent = L + '겹'; spd.textContent = '×' + (s < 10 ? s.toFixed(1) : Math.round(s));
        c.lays.forEach((arr) => arr.forEach((r2, l) => { r2.style.opacity = l < L ? 1 : 0; }));
        jump.style.opacity = L > 0 ? 1 : 0;
      };
      range.addEventListener('input', () => { c.set(); });
      c.fire = () => {
        if (c.ft) c.ft.kill();
        const s = mySpeed(c.reps), L = myLayers(c.reps), T0 = 3.2, T = Math.max(0.05, T0 / s);
        mus.classList.remove('on');
        const t = (c.ft = gsap.timeline());
        t.set([c.pl, c.pg], { attr: { cx: X0, opacity: 1 } }, 0)
          .to(c.pg, { attr: { cx: X1 }, duration: T0, ease: 'none' }, 0)
          .to(c.pg, { attr: { opacity: 0 }, duration: 0.2 }, T0);
        if (L === 0) t.to(c.pl, { attr: { cx: X1 }, duration: T, ease: 'none' }, 0);
        else { const hop = T / (c.nodes.length - 1); c.nodes.slice(1).forEach((x, i) => t.to(c.pl, { attr: { cx: x }, duration: hop, ease: 'power2.inOut' }, i * hop)); }
        t.add(() => { mus.classList.add('on'); D.sfx('tick'); }, T).add(() => mus.classList.remove('on'), T + 0.35).to(c.pl, { attr: { opacity: 0 }, duration: 0.2 }, T + 0.3);
        out.innerHTML = c.reps === 0 ? '미엘린이 없으면 신호가 전선을 따라 느릿느릿 기어갑니다. 반복 횟수를 올려 보세요.'
          : `반복 ${fmt(c.reps)}번 — 같은 거리를 연습 전보다 <span class="hl">약 ${s < 10 ? s.toFixed(1) : Math.round(s)}배</span> 빨리 달립니다.`;
      };
      $('[data-act=fire]', el).addEventListener('click', c.fire);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.my-title', el), { y: 50, opacity: 0, duration: 0.6 }, 0.1)
        .from(svg, { opacity: 0, x: -60, duration: 0.8 }, 0.3)
        .from($$('.ax-l', el), { opacity: 0, duration: 0.4 }, 0.9)
        .from($('.my-ctl', el), { y: 50, opacity: 0, duration: 0.6, ease: 'back.out(1.4)' }, 0.8);
      /* 단계 1: 1만 번까지 반복하며 미엘린이 감기고, 신호를 쏜다 */
      const rv = { v: 0 };
      const s1 = D.tl().fromTo(rv, { v: 0 }, { v: 4, duration: 2.2, ease: 'power1.inOut', onUpdate() { range.value = rv.v; c.set(); } }, 0)
        .add(() => { if (D.ctx[D.cur] && D.ctx[D.cur].el === el && D.step === 1) c.fire(); }, 2.3)
        .from($('.my-mri', el), { x: 80, opacity: 0, duration: 0.6, ease: 'back.out(1.3)' }, 2.4);
      hl(s1, $$('.my-mri .hl', el), 2.8, 0.4);
      return [tl, s1];
    },
    enter(el, c) { $('input', el).value = 0; c.set(); $('.my-out', el).textContent = '반복 횟수를 올린 뒤 ‘신호 보내기’를 눌러 보세요.'; gsap.set([c.pl, c.pg], { attr: { opacity: 0 } }); },
    leave(el, c) { if (c.ft) { c.ft.kill(); c.ft = null; } },
  });

  /* ───────── 06 원작자의 반박 ───────── */
  D.define('ericsson', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.er-title', el), { y: 50, opacity: 0, duration: 0.6 }, 0.1)
        .from($('.b1', el), { x: 80, opacity: 0, duration: 0.6, ease: 'back.out(1.3)' }, 0.4);
      const s1 = D.tl();
      $$('.strike path', el).forEach((p, i) => pen(s1, p, i * 0.25, 0.45));
      s1.from($('.b2', el), { y: 60, opacity: 0, duration: 0.6, ease: 'back.out(1.3)' }, 0.5)
        .from($('.er-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 0.9, ease: 'power3.inOut' }, 0.6)
        .from($('.er-chart h3', el), { opacity: 0, y: 20, duration: 0.5 }, 0.8)
        .from($$('.bar', el), { opacity: 0, duration: 0.3, stagger: 0.25 }, 1.0)
        .from($$('.bar i', el), { scaleX: 0, duration: 0.9, stagger: 0.25, ease: 'power3.out' }, 1.0)
        .add(D.count($('.top u', el), 0, 10000, 1.1, (v) => fmt(Math.round(v / 100) * 100)), 1.0)
        .add(D.count($('.mid u', el), 0, 4000, 1.1, (v) => fmt(Math.round(v / 100) * 100)), 1.25);
      const s2 = D.tl().from($$('.er-pts li', el), { y: 50, opacity: 0, stagger: 0.2, duration: 0.55, ease: 'back.out(1.4)' }, 0);
      return [tl, s1, s2];
    },
  });

  /* ───────── 07 잘못된 자세 ───────── */
  D.define('golf', {
    build(el) {
      const m1 = $('.m1', el), m2 = $('.m2', el);
      m1.setAttribute('d', handLoop(636, 214, 74, 58, 9, 1.1));
      m2.setAttribute('d', handLoop(462, 612, 190, 74, 3, 1.08));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.golf-print', el), { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.1, ease: 'power3.inOut' }, 0.1)
        .from($$('.golf-txt > *', el), { y: 40, opacity: 0, stagger: 0.25, duration: 0.6 }, 0.5);
      pen(tl, m1, 1.4, 0.55); pen(tl, m2, 1.8, 0.6);
      tl.from($$('.golf-tag', el), { opacity: 0, scale: 0.7, stagger: 0.3, duration: 0.4, ease: 'back.out(2)' }, 1.9);
      hl(tl, $('.golf-b .hl', el), 2.2, 0.6);
      const s1 = D.tl().from($$('.tn', el), { y: 70, opacity: 0, stagger: 0.25, duration: 0.6, ease: 'back.out(1.4)' }, 0);
      hl(s1, $('.tn .hl', el), 0.8, 0.6);
      return [tl, s1];
    },
  });

  /* ───────── 08 퍼팅 체험 ───────── */
  D.define('putt', {
    build(el, c) {
      const X = (m) => 40 + m * 100, MAXM = 12.9;
      $$('.ticks', el).forEach((t) => { let h = ''; for (let m = 0; m <= 12; m++) h += `<i style="left:${X(m)}px"></i><span style="left:${X(m)}px">${m}m</span>`; t.innerHTML = h; });
      const lanes = { a: $('.la', el), b: $('.lb', el) }, range = $('.pt-ctl input', el), pwEl = $('.pw', el), msg = $('.pt-msg', el), fog = $('.fog', el), say = $('.coach-say', el);
      const S = (c.S = { P: null, shots: { a: [], b: [] }, shown: false, busy: false });
      c.timers = [];
      const err = (d) => d - 10, IN = 0.3;
      const label = (d) => (Math.abs(err(d)) < IN ? '<em>홀인</em>' : `${err(d) > 0 ? '+' : '−'}${Math.abs(err(d)).toFixed(1)}m`);
      const list = (l) => {
        $('.shots', lanes[l]).innerHTML = S.shots[l].map((d, i) => `<li>${i + 1}. ${l === 'a' && !S.shown ? '?' : label(d)}</li>`).join('');
      };
      const summary = () => {
        const tail = (a) => mean(a.slice(-3).map((d) => Math.abs(err(d))));
        if (!S.shots.a.length || !S.shots.b.length) return;
        msg.innerHTML = `마지막 세 번의 평균 오차 — A <b>${tail(S.shots.a).toFixed(1)}m</b>, B <b>${tail(S.shots.b).toFixed(1)}m</b>. `
          + (tail(S.shots.b) < tail(S.shots.a) ? '결과를 듣고 고친 쪽이 홀에 붙었습니다. 횟수가 아니라 피드백이 실력을 만듭니다.' : '이번엔 A가 운이 좋았네요. 새 그린에서 한 번 더 겨뤄 보세요.');
      };
      c.hit = (l, power) => {
        if (S.busy || S.shots[l].length >= 6) return;
        if (power != null) { range.value = Math.round(power * 100); pwEl.textContent = range.value + '%'; }
        const d = S.P.shoot(+range.value / 100); S.shots[l].push(d); S.busy = true;
        const ball = $('.ball', lanes[l]), n = S.shots[l].length;
        D.sfx('flip'); say.textContent = l === 'b' ? '' : say.textContent;
        gsap.fromTo(ball, { x: X(0) }, {
          x: X(Math.min(d, MAXM)), duration: 1.1, ease: 'power2.out',
          onComplete() {
            const b = document.createElement('b'); b.textContent = n; b.style.left = X(Math.min(d, MAXM)) + 'px'; $('.balls', lanes[l]).appendChild(b);
            gsap.from(b, { scale: 0, duration: 0.3, ease: 'back.out(3)' });
            if (l === 'b') {
              say.textContent = Math.abs(err(d)) < IN ? '들어갔다!' : err(d) < 0 ? `${Math.abs(err(d)).toFixed(1)}m 짧아요` : `${err(d).toFixed(1)}m 길어요`;
              say.style.left = clamp(X(Math.min(d, MAXM)) - 190, 160, 1000) + 'px';
              gsap.fromTo(say, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.3 });
            }
            list(l); S.busy = false;
            c.timers.push(setTimeout(() => gsap.set(ball, { x: X(0) }), 500));
            if (S.shots.a.length >= 6 && S.shots.b.length >= 6 && !S.shown) c.reveal();
            else if (S.shots[l].length >= 6) msg.textContent = `${l.toUpperCase()}에서 여섯 번을 다 쳤습니다. ${l === 'a' ? 'B' : 'A'}에서도 쳐 보세요.`;
          },
        });
      };
      c.reveal = () => {
        if (S.shown) return; S.shown = true;
        gsap.to(fog, { opacity: 0, duration: 0.6 }); list('a');
        if (S.shots.a.length && S.shots.b.length) summary();
        else msg.textContent = 'A의 공은 여기저기 흩어져 있습니다. 결과를 모르니 고칠 수도 없었던 거죠.';
      };
      c.fresh = () => {
        c.timers.forEach(clearTimeout); c.timers = []; gsap.killTweensOf($$('.ball', el));
        S.P = makePutt(); S.shots = { a: [], b: [] }; S.shown = false; S.busy = false;
        $$('.balls', el).forEach((b) => { b.innerHTML = ''; }); list('a'); list('b');
        gsap.set($$('.ball', el), { x: X(0) }); gsap.set(fog, { opacity: 1 }); say.textContent = '';
        msg.textContent = '그린의 빠르기는 매번 다르고, 치는 사람은 모릅니다. 힘을 정해 A와 B에서 번갈아 쳐 보세요(각 6번).';
      };
      c.auto = () => {
        c.fresh(); const r = Math.random; let pa = 0.3 + r() * 0.5, pb = pa;
        msg.textContent = 'A는 감으로 힘을 조금씩 바꿔 보고, B는 코치의 말을 듣고 고칩니다…';
        for (let i = 0; i < 6; i++) {
          c.timers.push(setTimeout(() => c.hit('a', clamp(pa + (r() - 0.5) * 0.3, 0.05, 1)), 300 + i * 2600));
          c.timers.push(setTimeout(() => { c.hit('b', pb); }, 1600 + i * 2600));
          c.timers.push(setTimeout(() => { const d = S.shots.b[i]; if (d) pb = clamp(pb * (10 / d), 0.05, 1); }, 2900 + i * 2600));
        }
      };
      range.addEventListener('input', () => { pwEl.textContent = range.value + '%'; });
      el.addEventListener('click', (e) => {
        const h = e.target.closest('.hit'), b = e.target.closest('[data-act]');
        if (h) { c.timers.forEach(clearTimeout); c.timers = []; c.hit(h.dataset.l); }
        else if (b) ({ reveal: c.reveal, auto: c.auto, new: c.fresh })[b.dataset.act]();
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pt-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.1)
        .from($$('.lane', el), { x: -80, opacity: 0, stagger: 0.2, duration: 0.7 }, 0.3)
        .from([$('.pt-ctl', el), msg], { y: 30, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.8)
        .from($('.pt-coach', el), { y: 60, opacity: 0, duration: 0.7 }, 1.0);
      hl(tl, $('.pt-title .hl', el), 0.7, 0.7);
      return [tl];
    },
    enter(el, c) { c.fresh(); $('.pt-ctl input', el).value = 50; $('.pw', el).textContent = '50%'; },
    leave(el, c) { c.timers.forEach(clearTimeout); c.timers = []; },
  });

  /* ───────── 09 강화학습이란 ───────── */
  D.define('loop', {
    build(el, c) {
      /* 순환도 */
      const cyc = $('.cycle', el), CX = 400, CY = 235, RX = 290, RY = 175;
      const P = (deg) => { const t = (deg * Math.PI) / 180; return [CX + RX * Math.cos(t), CY + RY * Math.sin(t)]; };
      const arcs = [[-56, -20], [20, 56], [124, 160], [200, 236]].map(([a, b]) => {
        const p1 = P(a), p2 = P(b), t = (b * Math.PI) / 180, tx = -RX * Math.sin(t), ty = RY * Math.cos(t), L = Math.hypot(tx, ty), ux = tx / L, uy = ty / L;
        const path = mk(cyc, 'path', { class: 'arc', d: `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}A${RX} ${RY} 0 0 1 ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}` });
        const hd = mk(cyc, 'path', { class: 'head', d: `M${(p2[0] + ux * 12).toFixed(1)} ${(p2[1] + uy * 12).toFixed(1)}L${(p2[0] - ux * 6 - uy * 10).toFixed(1)} ${(p2[1] - uy * 6 + ux * 10).toFixed(1)}L${(p2[0] - ux * 6 + uy * 10).toFixed(1)} ${(p2[1] - uy * 6 - ux * 10).toFixed(1)}Z` });
        return [path, hd];
      });
      const NODES = [[-90, '행동', '손목 각도를 1도 바꿔 본다'], [0, '상태', '공이 날아간다'], [90, '보상', '더 멀리 갔나?'], [180, '학습', '좋았던 쪽을 기억한다']];
      c.nds = NODES.map(([deg, a, b]) => {
        const [x, y] = P(deg), g = mk(cyc, 'g', { class: 'nd' });
        mk(g, 'rect', { x: x - 140, y: y - 44, width: 280, height: 88, rx: 8 });
        const t1 = mk(g, 'text', { x: x - 118, y: y - 6 }); t1.textContent = a;
        const t2 = mk(g, 'text', { x: x - 118, y: y + 26, class: 's' }); t2.textContent = b;
        return g;
      });
      const ctr = mk(cyc, 'text', { class: 'ctr', x: CX, y: CY + 10, 'text-anchor': 'middle' }); ctr.textContent = '에이전트 = 타자';
      const dot = mk(cyc, 'circle', { class: 'dot', r: 10, opacity: 0 });
      c.pulse = () => {
        const t = gsap.timeline(), o = { d: -90 };
        t.set(dot, { attr: { opacity: 1 } }).to(o, { d: 270, duration: 0.9, ease: 'none', onUpdate() { const [x, y] = P(o.d); dot.setAttribute('cx', x); dot.setAttribute('cy', y); } }, 0).set(dot, { attr: { opacity: 0 } });
        c.nds.forEach((g, i) => t.add(() => { c.nds.forEach((h) => h.classList.toggle('on', h === g)); }, i * 0.225));
        t.add(() => c.nds.forEach((h) => h.classList.remove('on')), 0.95);
      };
      /* 방망이 다이얼 */
      const dial = $('.dial', el), PX = 250, PY = 250, R = 340;
      for (let a = 0; a <= 45; a += 5) {
        const t = (a * Math.PI) / 180, c1 = Math.cos(t), s1 = Math.sin(t), long = a % 15 === 0;
        mk(dial, 'line', { class: 'tk', x1: PX + c1 * R, y1: PY - s1 * R, x2: PX + c1 * (R + (long ? 22 : 12)), y2: PY - s1 * (R + (long ? 22 : 12)) });
        if (long) mk(dial, 'text', { x: PX + c1 * (R + 30), y: PY - s1 * (R + 30) + 6 }).textContent = a + '°';
      }
      mk(dial, 'path', { class: 'arcs', d: `M${PX + R} ${PY}A${R} ${R} 0 0 0 ${PX + R * Math.cos(Math.PI / 4)} ${PY - R * Math.sin(Math.PI / 4)}` });
      const ghost = mk(dial, 'line', { class: 'ghost', x1: PX, y1: PY, x2: PX + 300, y2: PY, opacity: 0 });
      const bat = mk(dial, 'g');
      mk(bat, 'line', { class: 'bat', x1: PX, y1: PY, x2: PX + 300, y2: PY }); mk(bat, 'line', { class: 'bat2', x1: PX + 140, y1: PY, x2: PX + 296, y2: PY });
      mk(dial, 'circle', { class: 'hands', cx: PX, cy: PY, r: 26 });
      const angT = mk(dial, 'text', { class: 'ang', x: 560, y: 262 });
      const setBat = (a) => bat.setAttribute('transform', `rotate(${-a} ${PX} ${PY})`);
      /* 기록 그래프 */
      const plot = $('.plot', el), gx = (a) => 50 + (a / 45) * 680, gy = (m) => 236 - (m / 130) * 216;
      mk(plot, 'path', { class: 'ax', d: `M50 12V236H740` });
      for (let a = 0; a <= 45; a += 15) mk(plot, 'text', { x: gx(a) - 8, y: 258 }).textContent = a + '°';
      [0, 50, 100].forEach((m) => { mk(plot, 'text', { x: 8, y: gy(m) + 5 }).textContent = m; });
      mk(plot, 'text', { x: 560, y: 258 }).textContent = '손목 각도 →';
      mk(plot, 'text', { x: 58, y: 26 }).textContent = '타구 거리(m)';
      const cur = mk(plot, 'line', { class: 'cur', y1: 12, y2: 236 }), gPts = mk(plot, 'g');
      const bestL = mk(plot, 'text', { class: 'bestl', opacity: 0 }); bestL.textContent = '최고의 타격!';
      const out = $('.sw-out', el), btns = $$('.sw-btns .btn', el);
      c.timers = [];
      const S = (c.S = {});
      const show = () => { setBat(S.a); angT.textContent = S.a + '°'; cur.setAttribute('x1', gx(S.a)); cur.setAttribute('x2', gx(S.a)); };
      const swingAt = (a, ok) => {
        const r = S.sw.dist(a), m = Math.round(r);
        const o = { v: a + 28 };
        gsap.to(o, { v: a - 10, duration: 0.18, ease: 'power3.in', onUpdate: () => setBat(o.v), onComplete: () => gsap.to(o, { v: a, duration: 0.25, ease: 'back.out(2)', onUpdate: () => setBat(o.v) }) });
        const p = mk(gPts, 'circle', { class: 'pt' + (ok ? ' ok' : ''), cx: gx(a), cy: gy(r), r: 7 });
        gsap.from(p, { attr: { r: 0 }, duration: 0.3, ease: 'back.out(3)' });
        if (r > S.best.r) { S.best = { a, r }; ghost.setAttribute('transform', `rotate(${-a} ${PX} ${PY})`); ghost.setAttribute('opacity', 1); }
        S.n++; c.pulse(); D.sfx('thud');
        return m;
      };
      const busy = (v) => { S.busy = v; btns.forEach((b) => { if (b.dataset.act !== 'new') b.disabled = v; }); };
      c.fresh = () => {
        c.timers.forEach(clearTimeout); c.timers = [];
        S.sw = makeSwing(); S.a = S.sw.best > 22 ? Math.floor(Math.random() * 6) : 40 + Math.floor(Math.random() * 6); S.n = 0; S.best = { a: -1, r: -1 };
        gPts.innerHTML = ''; ghost.setAttribute('opacity', 0); bestL.setAttribute('opacity', 0); busy(false); show();
        out.innerHTML = '이 타자에게 가장 좋은 손목 각도는 아무도 모릅니다. 각도를 바꿔 직접 휘둘러 보거나, <b>AI에게 맡기기</b>를 눌러 보세요.';
      };
      c.ai = () => {
        if (S.busy) return; busy(true);
        const cl = makeClimber(S.sw, S.a); let k = 0, fails = 0;
        out.textContent = `${S.a}°에서 시작합니다…`;
        swingAt(S.a, false);
        const go = () => {
          const t = cl.trial(); S.a = t.t; show(); const m = swingAt(t.t, t.ok); k++;
          out.innerHTML = t.ok ? `${t.t}° → ${m}m · 더 멀리 갔다! 이 각도를 기억하고 같은 쪽으로 1도 더` : `${t.t}° → ${m}m · 별로다. 기억해 둔 각도에서 반대쪽으로`;
          if (!t.ok) { S.a = cl.a; c.timers.push(setTimeout(show, 280)); }
          fails = t.ok ? 0 : fails + 1;   // 양쪽 모두 더 나빠졌다 = 꼭대기
          if (k < 60 && fails < 2) c.timers.push(setTimeout(go, 330));
          else {
            busy(false); S.a = cl.a; show();
            bestL.setAttribute('x', clamp(gx(cl.a) - 70, 60, 600)); bestL.setAttribute('y', gy(cl.cur) - 16); gsap.fromTo(bestL, { attr: { opacity: 0 } }, { attr: { opacity: 1 }, duration: 0.4 });
            out.innerHTML = `${k + 1}번 휘두른 끝에 <span class="hl">${cl.a}°에서 ${Math.round(cl.cur)}m</span>. 아무도 정답을 알려 주지 않았지만, 보상(타구 거리)만으로 최고의 각도를 찾아 몸이 기억했습니다.`;
          }
        };
        c.timers.push(setTimeout(go, 450));
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.sw-btns [data-act]'); if (!b) return;
        const act = b.dataset.act;
        if (act === 'new') { c.fresh(); return; }
        if (S.busy) return;
        if (act === 'dn' || act === 'up') { S.a = clamp(S.a + (act === 'up' ? 1 : -1), 0, 45); show(); }
        else if (act === 'swing') { const m = swingAt(S.a, false); out.innerHTML = `${S.a}° → <b>${m}m</b>. ${S.n > 1 ? '각도를 바꿔 다시 휘둘러 보세요. 더 멀리 가는 쪽은 어디일까요?' : '각도를 1도 바꿔 다시 휘둘러 보세요.'}`; }
        else if (act === 'ai') c.ai();
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.lp-title', el), { y: 50, opacity: 0, duration: 0.6 }, 0.1)
        .from($('.lp-def', el), { y: 30, opacity: 0, duration: 0.5 }, 0.4)
        .from(c.nds, { scale: 0.6, opacity: 0, transformOrigin: '50% 50%', stagger: 0.15, duration: 0.4, ease: 'back.out(2)' }, 0.6)
        .from(ctr, { opacity: 0, duration: 0.4 }, 1.4)
        .from($('.swing', el), { x: 80, opacity: 0, duration: 0.7 }, 0.5)
        .from($('.lp-cap', el), { opacity: 0, duration: 0.4 }, 1.4);
      arcs.forEach(([p, h], i) => { pen(tl, p, 0.9 + i * 0.18, 0.3); tl.from(h, { opacity: 0, duration: 0.15 }, 1.15 + i * 0.18); });
      hl(tl, $('.lp-def .hl', el), 0.9, 0.5);
      return [tl];
    },
    enter(el, c) { c.fresh(); },
    leave(el, c) { c.timers.forEach(clearTimeout); c.timers = []; },
  });

  /* ───────── 10 정글에 길 내기(Q-러닝) ───────── */
  D.define('grid', {
    build(el, c) {
      const G = (c.G = makeGrid(MAP_BIG, {})), V = (c.V = gridView($('.gw', el), G, 80)), d = G.dist(G.flag);
      const nEl = $('.gd-n b', el), lanesEl = $('.lanes', el), ic = $('.lane-ic i', el), ln = $('.gd-graph .ln', el), msg = $('.gd-msg', el), btns = $$('.gd-btns .btn', el);
      const by = 190 - (d / 300) * 178;
      $('.gd-graph .best', el).setAttribute('d', `M46 ${by}H630`);
      const bt = $('.gd-graph .bt', el); bt.setAttribute('x', 520); bt.setAttribute('y', by - 8); bt.textContent = `최단 ${d}걸음`;
      const graph = () => {
        const h = G.hist, n = h.length, mx = Math.max(100, n), B = Math.max(1, Math.ceil(n / 300)); let p = '';
        for (let i = 0; i < n; i += B) { let s = 0, k = 0; for (let j = i; j < Math.min(n, i + B); j++) { s += h[j]; k++; } p += (p ? 'L' : 'M') + (46 + ((i + k) / mx) * 584).toFixed(1) + ' ' + (190 - (s / k / 300) * 178).toFixed(1); }
        ln.setAttribute('d', p);
      };
      c.update = () => {
        const { p, lanes } = lanesOf(G);
        nEl.textContent = fmt(G.hist.length); lanesEl.textContent = laneName(lanes);
        ic.style.height = (lanes ? 6 + lanes * 4.5 : 6) + 'px'; ic.style.borderStyle = lanes ? 'solid' : 'dashed';
        V.paint(); V.road(p.cells, lanes); graph();
        return lanes;
      };
      const lock = (v) => { c.busy = v; btns.forEach((b) => { if (b.dataset.act !== 'reset') b.disabled = v; }); };
      c.stop = () => { cancelAnimationFrame(c.raf); clearInterval(c.iv); lock(false); };
      c.one = () => {
        if (c.busy) return; lock(true); G.reset(); const cells = [G.S.s]; V.agent(G.S.s); V.trail(cells);
        msg.textContent = '한 걸음씩 걷는 중…';
        c.iv = setInterval(() => {
          const o = G.step(); cells.push(o.s); V.agent(o.s, true); V.trail(cells); V.paint();
          if (o.done) {
            clearInterval(c.iv); const f = G.finish(o); lock(false); const lanes = c.update();
            msg.innerHTML = f.at ? `${f.steps}걸음 만에 깃발! <b>보상 +1</b>. ${lanes ? `지금 배운 길은 ‘${laneName(lanes)}’.` : '깃발 바로 앞 칸의 값이 올랐습니다.'}` : `${G.cap}걸음 안에 깃발을 못 찾았습니다. 보상 0 — 아무것도 배우지 못했습니다.`;
          } else if (cells.length % 20 === 0) msg.textContent = `${cells.length - 1}걸음째… 아직 지도를 모릅니다.`;
        }, 26);
      };
      c.train = (k) => {
        if (c.busy) return; lock(true); V.trail(null); V.agent(G.start);
        const goal = G.hist.length + k, chunk = Math.max(1, Math.ceil(k / 28));
        const loop = () => {
          G.train(Math.min(chunk, goal - G.hist.length)); const lanes = c.update();
          if (G.hist.length < goal) c.raf = requestAnimationFrame(loop);
          else {
            lock(false);
            const last = mean(G.hist.slice(-10));
            msg.innerHTML = `최근 10판은 평균 ${last.toFixed(0)}걸음. ${lanes >= 8 ? '오솔길이 <b>8차선 고속도로</b>가 됐습니다. 이제 거의 헤매지 않습니다.' : lanes ? `길이 넓어지는 중 — ‘${laneName(lanes)}’.` : '아직 깃발까지 이어진 길이 없습니다.'}`;
          }
        };
        loop();
      };
      c.reset = () => { c.stop(); G.clear(); V.trail(null); V.agent(G.start); c.update(); msg.textContent = '탐험가(주황 점)는 지도를 모릅니다. ‘한 판 보기’로 첫 판을 지켜보세요.'; };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.gd-btns .btn'); if (!b) return;
        if (b.dataset.n) c.train(+b.dataset.n); else if (b.dataset.act === 'one') c.one(); else c.reset();
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gd-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.1)
        .from($('.gw', el), { opacity: 0, y: 30, duration: 0.7 }, 0.3)
        .from($('.gd-legend', el), { opacity: 0, duration: 0.4 }, 1.0)
        .from($$('.gd-side > *', el), { x: 60, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.6);
      const s1 = D.tl().from($('.gd-note', el), { y: 80, opacity: 0, duration: 0.6, ease: 'back.out(1.3)' }, 0);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.stop(); },
  });

  /* ───────── 11 세 명의 연습생 ───────── */
  D.define('coaches', {
    build(el, c) {
      const OPT = [{ flagR: 0, pondR: 0 }, { flagR: 1, pondR: 0 }, { flagR: 0, pondR: 1 }];
      const cols = $$('.co', el), nEl = $('.co-n b', el), btns = $$('.co-ctl .btn', el);
      c.Gs = OPT.map((o) => makeGrid(MAP_SMALL, { cap: 150, ...o }));
      c.Vs = c.Gs.map((G, i) => gridView($('.gw', cols[i]), G, 56));
      const pct = (v) => Math.round(v * 100) + '%';
      c.update = () => {
        nEl.textContent = fmt(c.Gs[0].hist.length);
        c.Gs.forEach((G, i) => {
          const V = c.Vs[i], { p, lanes } = lanesOf(G), e = G.evaluate(30, 100);
          V.paint(); V.road(p.cells, lanes); V.trail(G.walk(i === 0 ? 40 : 60));
          $('.co-st', cols[i]).innerHTML = `시험 주행 — 깃발 <em>${pct(e.flag)}</em> · 웅덩이 <em>${pct(e.pond)}</em><br>배운 길: ${laneName(lanes)}`;
        });
      };
      const stamps = (on) => {
        const n = c.Gs[0].hist.length, d1 = c.Gs[1].dist(c.Gs[1].flag), p1 = c.Gs[1].path();
        const T = ['1만 판 뒤에도 제자리', p1.at === 'flag' ? `깃발까지 ${p1.cells.length - 1}걸음${p1.cells.length - 1 === d1 ? ' · 최단' : ''}` : '아직 찾는 중', '웅덩이로, 가장 빠르고 완벽하게'];
        cols.forEach((col, i) => { const s = $('.co-stamp', col); s.textContent = T[i]; gsap.to(s, { opacity: on && n >= 10000 ? 1 : 0, duration: 0.3 }); });
        if (on && n >= 10000) gsap.from($$('.co-stamp', el), { scale: 2.2, stagger: 0.2, duration: 0.35, ease: 'power3.in' });
      };
      const lock = (v) => { c.busy = v; btns.forEach((b) => { if (b.dataset.act !== 'reset') b.disabled = v; }); };
      c.stop = () => { cancelAnimationFrame(c.raf); lock(false); };
      c.train = (k) => {
        if (c.busy) return; const n0 = c.Gs[0].hist.length, goal = k >= 10000 ? 10000 : n0 + k;
        if (goal <= n0) return;
        lock(true); stamps(false);
        const chunk = Math.max(1, Math.ceil((goal - n0) / 36));
        const loop = () => {
          const m = Math.min(chunk, goal - c.Gs[0].hist.length); c.Gs.forEach((G) => G.train(m)); c.update();
          if (c.Gs[0].hist.length < goal) c.raf = requestAnimationFrame(loop); else { lock(false); stamps(true); }
        };
        loop();
      };
      c.reset = () => { c.stop(); c.Gs.forEach((G) => G.clear()); c.update(); c.Vs.forEach((V) => V.trail(null)); stamps(false); };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.co-ctl .btn'); if (!b) return;
        if (b.dataset.n) c.train(+b.dataset.n); else c.reset();
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.co-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.1)
        .from(cols, { y: 60, opacity: 0, stagger: 0.18, duration: 0.6, ease: 'back.out(1.3)' }, 0.3)
        .from([$('.co-ctl', el), $('.co-cap', el)], { opacity: 0, y: 20, stagger: 0.15, duration: 0.5 }, 1.0);
      hl(tl, $('.co-title .hl', el), 0.7, 0.6);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.stop(); },
  });

  /* ───────── 12 재능과 하드웨어(CPU·GPU) ───────── */
  D.define('gpu', {
    build(el, c) {
      const cv = $('canvas', el), ctx = cv.getContext('2d'), range = $('.tk input', el), nadd = $('.nadd', el);
      const coreB = $('.core b', el), coreS = $('.core span', el), core = $('.core', el), bars = $$('.mc-bar i', el), ts = $$('.mc-t', el), out = $('.gp-out', el);
      const COLS = 80, ROWS = 30, S = 18;
      const nice = (v) => (v < 10 ? v : v < 100 ? Math.round(v) : v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100);
      c.n = 2400;
      const setN = () => { const v = +range.value; c.n = Math.max(1, nice(Math.round(10 ** v))); nadd.textContent = fmt(c.n); };
      range.addEventListener('input', setN);
      c.draw = (lit, glow = 1) => {
        const red = D.color('red'), hair = D.rgba('ink', 0.16);
        ctx.clearRect(0, 0, 1440, 540);
        for (let i = 0; i < COLS * ROWS; i++) {
          const x = (i % COLS) * S, y = Math.floor(i / COLS) * S;
          if (i < lit) { ctx.globalAlpha = i === 0 && lit === 1 ? glow : 0.35 + 0.65 * glow; ctx.fillStyle = red; ctx.fillRect(x + 2, y + 2, S - 4, S - 4); ctx.globalAlpha = 1; }
          else { ctx.strokeStyle = hair; ctx.lineWidth = 1.5; ctx.strokeRect(x + 3, y + 3, S - 6, S - 6); }
        }
      };
      c.tws = [];
      c.halt = () => { c.tws.forEach((t) => t.kill()); c.tws = []; };
      c.race = (task) => {
        c.halt(); $$('.tk', el).forEach((t) => t.classList.toggle('on', t.dataset.t === task));
        const n = task === 'add' ? c.n : 1, t = raceTime(task, n), k = 3.0 / Math.max(t.cpu, t.gpu);
        const dc = Math.max(0.4, t.cpu * k), dg = Math.max(0.4, t.gpu * k);
        ts.forEach((x) => { x.textContent = ''; x.classList.remove('win'); }); out.textContent = '';
        bars.forEach((b) => { b.style.width = '0%'; }); core.classList.add('busy');
        let done = 0;
        const end = () => {
          if (++done < 2) return;
          core.classList.remove('busy');
          const cw = t.cpu < t.gpu; ts[cw ? 0 : 1].classList.add('win');
          ts[0].textContent = `${fmt(t.cpu)}단위 시간${cw ? ' · 먼저 끝!' : ''}`; ts[1].textContent = `${fmt(t.gpu)}단위 시간${cw ? '' : ' · 먼저 끝!'}`;
          out.innerHTML = task === 'mul' ? '복잡한 계산 하나는 CPU가 잘 처리합니다. 45,231,142 × 14,325,113 = <span class="mono">647,941,220,269,046</span> <small class="mono">(덱이 계산한 값)</small>'
            : cw ? `덧셈 ${fmt(n)}개쯤은 CPU 혼자서도 먼저 끝냅니다. 덧셈 수를 늘려 보세요.`
              : `덧셈 ${fmt(n)}개 — CPU ${fmt(t.cpu)} 대 GPU ${fmt(t.gpu)}단위 시간. 단순한 일이 많을수록 GPU가 압도합니다.`;
          D.sfx('bell');
        };
        const oc = { v: 0 };
        c.tws.push(gsap.to(oc, { v: 1, duration: dc, ease: 'none', onUpdate() { bars[0].style.width = oc.v * 100 + '%'; coreB.textContent = task === 'add' ? fmt(Math.floor(oc.v * n)) : oc.v < 1 ? '계산 중' : '완료'; coreS.textContent = task === 'add' ? `/ ${fmt(n)}개 끝냄` : '곱셈 한 개'; }, onComplete: end }));
        const og = { v: 0 }, waves = task === 'add' ? Math.ceil(n / CORES) : 1;
        c.tws.push(gsap.to(og, { v: 1, duration: dg, ease: 'none', onUpdate() {
          bars[1].style.width = og.v * 100 + '%';
          if (task === 'mul') { c.draw(1, 0.25 + 0.75 * og.v); return; }
          const w = Math.min(waves - 1, Math.floor(og.v * waves)), f = og.v * waves - w;
          c.draw(w < waves - 1 ? CORES : n - (waves - 1) * CORES, og.v >= 1 ? 1 : 1 - f * 0.7);
        }, onComplete: end }));
      };
      c.clear = () => { c.halt(); c.draw(0); bars.forEach((b) => { b.style.width = '0%'; }); ts.forEach((x) => { x.textContent = ''; x.classList.remove('win'); }); coreB.textContent = '0'; coreS.textContent = '개 끝냄'; core.classList.remove('busy'); $$('.tk', el).forEach((t) => t.classList.remove('on')); out.textContent = '위의 두 일 중 하나를 골라 ‘이 일 시키기’를 눌러 보세요.'; };
      el.addEventListener('click', (e) => { const b = e.target.closest('.tk .btn'); if (b) c.race(b.dataset.t); });
      setN();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gp-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.1)
        .from($('.gp-lead', el), { y: 30, opacity: 0, duration: 0.5 }, 0.4)
        .from($$('.tk', el), { x: 80, opacity: 0, stagger: 0.15, duration: 0.6 }, 0.4)
        .from($$('.mc', el), { y: 60, opacity: 0, stagger: 0.2, duration: 0.6, ease: 'back.out(1.3)' }, 0.7)
        .from([out, $('.gp-cap', el)], { opacity: 0, duration: 0.4 }, 1.3);
      return [tl];
    },
    enter(el, c) { c.clear(); },
    leave(el, c) { c.halt(); },
  });

  /* ───────── 13 GPU(1일 1AI) ───────── */
  D.define('gpuday', {
    build(el) {
      const [l1, l2, l3] = $$('.ld', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gd2-title', el), { y: 50, opacity: 0, duration: 0.6 }, 0.1)
        .from($('.gd2-ill', el), { y: 60, rotation: -6, opacity: 0, duration: 0.9, ease: 'back.out(1.3)' }, 0.3)
        .from($('.c1', el), { y: 60, opacity: 0, duration: 0.6, ease: 'back.out(1.3)' }, 0.9);
      pen(tl, l1, 1.3, 0.4);
      const s1 = D.tl().from($('.c2', el), { x: 80, opacity: 0, duration: 0.6, ease: 'back.out(1.3)' }, 0); pen(s1, l2, 0.4, 0.35);
      const s2 = D.tl().from($('.c3', el), { y: 80, opacity: 0, duration: 0.6, ease: 'back.out(1.3)' }, 0); pen(s2, l3, 0.4, 0.35);
      s2.from($('.gd2-hand', el), { opacity: 0, scale: 0.7, duration: 0.5, ease: 'back.out(2)' }, 0.8);
      return [tl, s1, s2];
    },
  });

  /* ───────── 14 규칙이 바뀌면 ───────── */
  D.define('shift', {
    build(el, c) {
      const svg = $('.gw', el); svg.classList.add('pick');
      const G = (c.G = makeGrid(MAP_BIG, { rnd: rng(14) })), V = gridView(svg, G, 70);
      const rateEl = $('.sh-rate b', el), msg = $('.sh-msg', el), btns = $$('.sh-btns .btn', el);
      c.timers = []; c.S = { re: 0, moved: false };
      const upd = () => { const { p, lanes } = lanesOf(G); V.paint(); V.road(p.cells, lanes); const e = G.evaluate(20, 100); rateEl.textContent = Math.round(e.flag * 100) + '%'; return { e, p }; };
      const lock = (v) => { c.busy = v; btns.forEach((b) => { if (b.dataset.act !== 'reset') b.disabled = v; }); svg.classList.toggle('pick', !v); };
      c.stop = () => { c.timers.forEach(clearTimeout); c.timers = []; clearInterval(c.iv); lock(false); };
      c.reset = () => {
        c.stop(); G.clear(rng(14)); G.train(400); V.setFlag(); V.mark(-1); V.trail(null); V.agent(G.start); c.S = { re: 0, moved: false }; upd();
        msg.textContent = '이 탐험가는 400판을 연습해 깃발까지 가는 길을 완벽하게 익혔습니다. 이제 규칙을 바꿔 보세요.';
      };
      c.move = (i) => {
        if (c.busy || !G.free(i) || i === G.flag) return;
        const old = G.flag, dOld = G.dist(old); G.setFlag(i); V.setFlag(); c.S = { re: 0, moved: true };
        gsap.from(svg.querySelector('.cloth'), { scale: 0, transformOrigin: '0% 100%', duration: 0.4, ease: 'back.out(2)' });
        lock(true); const cells = G.walk(dOld + 4); let k = 0; V.agent(G.start);
        msg.textContent = '어제 배운 길을 그대로 걸어 봅니다…';
        c.iv = setInterval(() => {
          k++; V.agent(cells[k], true); V.trail(cells.slice(0, k + 1));
          if (cells[k] === old) V.mark(old);
          if (k >= cells.length - 1) {
            clearInterval(c.iv); lock(false); const { e } = upd();
            msg.innerHTML = e.flag > 0 ? `운 좋게 옛 길 위에 깃발이 놓였네요(도착률 ${Math.round(e.flag * 100)}%). 더 먼 칸으로 옮겨 보세요.`
              : '어제의 정답 자리(✕)로 곧장 갔지만 깃발은 없습니다. 완벽하게 익힌 길이 오늘은 <span class="hl">쓸모없습니다.</span>';
          }
        }, 90);
      };
      c.random = () => {
        const cur = new Set(G.path().cells), cand = [];
        for (let i = 0; i < G.W * G.H; i++) if (G.free(i) && i !== G.flag && !cur.has(i) && G.dist(i) >= 8 && Number.isFinite(G.dist(i))) cand.push(i);
        c.move(cand[(Math.random() * cand.length) | 0]);
      };
      c.relearn = (k) => {
        if (c.busy) return; c.timers.forEach(clearTimeout); c.timers = []; V.mark(-1);
        G.train(k); c.S.re += k; V.trail(null); V.agent(G.start); const { e, p } = upd();
        msg.innerHTML = !c.S.moved ? '규칙이 그대로라면 더 연습해도 달라질 것이 없습니다. 먼저 깃발을 옮겨 보세요.'
          : p.at === 'flag' && e.flag === 1 ? `다시 배우는 데 <b>${(c.S.got = c.S.got || c.S.re)}판</b>. 규칙이 바뀌면 쌓아 둔 경험도 다시 쌓아야 합니다.`
            : `다시 ${c.S.re}판째… 옛 길의 기억이 아직 발목을 잡습니다.`;
      };
      svg.addEventListener('click', (e) => { const i = V.cellAt(e); if (i >= 0) c.move(i); });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.sh-btns .btn'); if (!b) return;
        if (b.dataset.n) c.relearn(+b.dataset.n); else if (b.dataset.act === 'move') c.random(); else c.reset();
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sh-title', el), { y: 50, opacity: 0, duration: 0.6 }, 0.1)
        .from($$('.sh-kind', el), { x: -60, opacity: 0, stagger: 0.2, duration: 0.6, ease: 'back.out(1.3)' }, 0.5)
        .from(svg, { opacity: 0, y: 30, duration: 0.7 }, 0.3)
        .from([$('.sh-side', el), $('.sh-hint', el)], { opacity: 0, y: 20, stagger: 0.2, duration: 0.5 }, 0.9);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.stop(); },
  });

  /* ───────── 15 같은 공식 ───────── */
  D.define('match', {
    build(el, c) {
      const svg = $('.mt-lines', el), msg = $('.mt-msg', el);
      const H = $$('.mt-col.h .mc2', el), A = $$('.mt-col.a .mc2', el);
      c.sel = null; c.done = new Set();
      const box = (b) => { const col = b.parentElement; return { x: col.offsetLeft + b.offsetLeft, y: col.offsetTop + b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }; };
      const link = (k, anim = true) => {
        if (c.done.has(k)) return; c.done.add(k);
        const h = H.find((b) => b.dataset.k === k), a = A.find((b) => b.dataset.k === k), p = box(h), q = box(a);
        const x1 = p.x + p.w + 8, y1 = p.y + p.h / 2, x2 = q.x - 8, y2 = q.y + q.h / 2;
        const path = mk(svg, 'path', { d: `M${x1} ${y1}C${x1 + 200} ${y1} ${x2 - 200} ${y2} ${x2} ${y2}` });
        [h, a].forEach((b) => { b.classList.add('done'); b.classList.remove('sel'); });
        if (anim) { const t = gsap.timeline(); pen(t, path, 0, 0.5); }
        if (c.done.size === 4) msg.innerHTML = '모두 이었습니다. 사람과 AI의 학습 원리는 이렇게 닮았습니다.';
      };
      c.link = link;
      c.clear = () => { svg.innerHTML = ''; c.done.clear(); c.sel = null; [...H, ...A].forEach((b) => b.classList.remove('done', 'sel')); msg.textContent = '먼저 왼쪽 카드 하나를 고르세요.'; };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.mc2'); if (!b || b.classList.contains('done')) return;
        const left = b.closest('.h');
        if (left) { H.forEach((x) => x.classList.toggle('sel', x === b)); c.sel = b.dataset.k; msg.textContent = '이제 오른쪽에서 짝을 고르세요.'; D.sfx('flip'); return; }
        if (!c.sel) { msg.textContent = '왼쪽 카드부터 고르세요.'; return; }
        if (b.dataset.k === c.sel) { link(c.sel); c.sel = null; D.sfx('bell'); if (c.done.size < 4) msg.textContent = '맞습니다! 다음 짝을 찾아 보세요.'; }
        else { gsap.fromTo(b, { x: -8 }, { x: 8, duration: 0.06, yoyo: true, repeat: 5, ease: 'none', clearProps: 'transform' }); msg.textContent = '짝이 아닙니다. 다시 골라 보세요.'; D.sfx('thud'); }
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mt-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.1)
        .from($$('.mt-head', el), { opacity: 0, duration: 0.4 }, 0.4)
        .from([...H, ...A], { y: 40, opacity: 0, stagger: 0.07, duration: 0.5, ease: 'back.out(1.5)', clearProps: 'transform,opacity' }, 0.5)
        .from(msg, { opacity: 0, duration: 0.4 }, 1.2);
      hl(tl, $('.mt-title .hl', el), 0.7, 0.4);
      const s1 = D.tl().from($('.mt-sum', el), { y: 60, opacity: 0, duration: 0.6, ease: 'back.out(1.3)' }, 0.6);
      hl(s1, $$('.mt-sum .hl', el), 1.1, 0.5);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
    step(n, c, fwd) { if (n === 1 && fwd) ['fb', 'coach', 'my', 'tal'].forEach((k, i) => setTimeout(() => c.link(k), i * 150)); },
  });

  /* ───────── 16 당신의 답 ───────── */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = {
        a: '에릭슨이 반박한 것이 바로 이 대목입니다. ‘그냥 1만 시간’은 나쁜 습관을 굳힐 뿐 — 피드백 없는 반복은 잘못된 자세의 고속도로를 놓습니다.',
        b: '책의 결론과 같습니다. 피드백이 있는 ‘의식적인 연습’만이 뇌를 바꿉니다. AI에게는 보상 함수와 좋은 데이터가 그 코치입니다.',
        c: '냉혹하지만 사실입니다. 농구를 1만 시간 해도 키는 2미터가 되지 않고, AI도 하드웨어가 승부를 가릅니다. 다만 재능 위에 연습이 더해져야 천재가 됩니다.',
      };
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[b.dataset.v], dur: 1.8 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.end-title', el), { y: 60, opacity: 0, duration: 0.7 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i - 1) * 5, opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.7);
      const s1 = D.tl()
        .from($$('.recap .note', el), { y: 120, opacity: 0, stagger: 0.14, duration: 0.6, ease: 'back.out(1.3)' }, 0)
        .from($('.next-note', el), { x: 600, opacity: 0, duration: 0.8, ease: 'power4.out', clearProps: 'transform,opacity' }, 0.5);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
