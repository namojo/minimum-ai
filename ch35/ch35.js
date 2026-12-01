/* 35장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const rise = (tl, els, at, o = {}) => tl.from(els, { y: 40, opacity: 0, duration: 0.6, ...o }, at);
  /** 끌기 손잡이(pointer capture). on(f) 에 0~1 비율을 넘긴다 */
  const slider = (track, on) => {
    let drag = false;
    const at = (e) => { const r = track.getBoundingClientRect(); on(D.clamp((e.clientX - r.left) / r.width, 0, 1)); };
    track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
    track.addEventListener('pointermove', (e) => { if (drag) at(e); });
    track.addEventListener('pointerup', () => { drag = false; });
    track.addEventListener('pointercancel', () => { drag = false; });
  };

  /* ═════════ 계산(브라우저 밖 node 에서도 검증한다: qa/ch35_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  ALG.gauss = (r) => { let u = 0; while (u === 0) u = r(); const v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  /* 04 달리는 열차: 6개월마다 한 세대(책의 비유). 시간 단위는 달 */
  ALG.GEN = 6; ALG.H = 360;
  ALG.frontier = (m) => Math.floor(m / ALG.GEN);
  /** T 달 걸려 만드는 국산 모델. once = 한 번 만들고 계속 쓴다, relay = 끝나자마자 그날의 최신 세대를 목표로 다시 만든다 */
  ALG.chase = (T, mode, H = ALG.H) => {
    const ours = new Array(H + 1).fill(null);
    let builds = 0;
    if (mode === 'once') {
      if (T <= H) { builds = 1; for (let m = T; m <= H; m++) ours[m] = ALG.frontier(0); }
    } else {
      for (let k = 0; (k + 1) * T <= H; k++) {
        builds++;
        const g = ALG.frontier(k * T);
        for (let m = (k + 1) * T; m <= Math.min(H, (k + 2) * T - 1); m++) ours[m] = g;
      }
    }
    const gap = ours.map((g, m) => (g === null ? null : ALG.frontier(m) - g));
    const first = ours.findIndex((g) => g !== null), live = gap.filter((g) => g !== null);
    return { ours, gap, builds, first, gapFirst: first < 0 ? null : gap[first], gapEnd: gap[H],
      minGap: live.length ? Math.min(...live) : null, maxGap: live.length ? Math.max(...live) : null };
  };
  ALG.fmtMonths = (m) => { const y = Math.floor(m / 12), r = m % 12; return y ? (r ? `${y}년 ${r}개월` : `${y}년`) : `${r}개월`; };

  /* 08 미리 고른 말: 말 K마리, 한 바퀴 = 6개월. 바퀴마다 shift 확률로 '기술 방향 전환'(빠르기를 새로 뽑는다) */
  ALG.SPEEDS = [{ shift: 0, noise: 0.3 }, { shift: 0.2, noise: 0.6 }, { shift: 0.5, noise: 1.0 }];
  ALG.race = (seed, { K = 6, R = 6, shift = 0.5, noise = 1 } = {}) => {
    const r = ALG.rng(seed), g = () => ALG.gauss(r);
    let v = Array.from({ length: K }, g);
    const s = v.map((x) => x + 0.5 * g());                 // 지금의 순위는 지금의 빠르기를 닮았다
    const hist = [s.slice()], shifts = [false];
    for (let k = 0; k < R; k++) {
      const sh = r() < shift;
      if (sh) v = Array.from({ length: K }, g);
      for (let i = 0; i < K; i++) s[i] += v[i] * 0.5 + noise * g();
      hist.push(s.slice()); shifts.push(sh);
    }
    const rank = (a) => { const ord = a.map((_, i) => i).sort((x, y) => a[y] - a[x]), rk = new Array(K); ord.forEach((i, p) => { rk[i] = p; }); return rk; };
    const ranks = hist.map(rank);
    return { hist, ranks, shifts, leader0: ranks[0].indexOf(0), winner: ranks[R].indexOf(0) };
  };
  /** n번 경주: 결승 1등이 출발할 때 몇 등이었는지 센다 */
  ALG.raceStats = (seed0, n, o) => {
    const byRank = new Array(o.K || 6).fill(0);
    for (let i = 0; i < n; i++) { const x = ALG.race(seed0 + i, o); byRank[x.ranks[0][x.winner]]++; }
    return { n, byRank, leaderWins: byRank[0] / n };
  };

  /* 10 예산 한 장(100칸): 소버린 AI 몫 s 를 늘리면 나머지 셋이 똑같이 줄어든다(최대 나머지 방식 반올림) */
  ALG.budget = (s) => {
    const rest = 100 - s, raw = [rest / 3, rest / 3, rest / 3], fl = raw.map(Math.floor);
    let left = rest - fl.reduce((a, b) => a + b, 0);
    raw.map((x, i) => [x - fl[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i]) => { if (left > 0) { fl[i]++; left--; } });
    return [s, ...fl];
  };

  /* 13 1인당 몫: 책의 '수천만~수억 달러'를 1천만 단위·1억 단위 눈금으로 */
  ALG.COSTS = [2, 3, 4, 5, 6, 7, 8, 9].map((k) => k * 1e7).concat([1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => k * 1e8));
  ALG.POP = [5e8, 5e7];
  ALG.perCap = (cost, pop, times = 1) => (cost * times) / pop;
  ALG.fmtUSD = (c) => (c >= 1e8 ? `${(c / 1e8).toLocaleString('ko-KR')}억 달러` : `${(c / 1e4).toLocaleString('ko-KR')}만 달러`);
  ALG.fmtNum = (v) => {
    if (v >= 100) return Math.round(v).toLocaleString('ko-KR');
    if (v >= 10) return String(Math.round(v * 10) / 10);
    if (v >= 1) return String(Math.round(v * 100) / 100);
    return String(Math.round(v * 1000) / 1000);
  };
  D.ch35 = ALG;

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-ill', el), { opacity: 0, y: 60, duration: 1.3, ease: 'power3.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.5 }), 0.4);
      pen(tl, $('.cv-ring path', el), 1.8, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.2)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.0)
        .from($$('.cv-edge', el), { opacity: 0, y: 14, stagger: 0.15, duration: 0.5 }, 2.4)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.8);
      tap(tl, $('.cv-note', el), 3.1);
      $$('.cv-edge', el).forEach((e) => { const i = document.createElement('i'); e.appendChild(i); gsap.set(i, { scaleX: 0 }); });
      return [tl];
    },
    live(el) {
      const img = $('.cv-ill', el), edges = $$('.cv-edge', el), bars = edges.map((e) => $('i', e));
      const PX = 1352, t0 = performance.now();
      let ang = 0, side = 0;
      const tick = () => {
        const now = performance.now(), idle = now - D.pointer.moved > 2500;
        const want = idle ? Math.sin((now - t0) / 1400) * 3.2 : D.clamp((D.pointer.x - PX) / 480, -1, 1) * 5;
        ang += (want - ang) * 0.08;
        gsap.set(img, { rotation: ang });
        const s = ang < -1.2 ? -1 : ang > 1.2 ? 1 : 0;
        if (s !== side) {
          side = s;
          edges.forEach((e, i) => e.classList.toggle('on', s === (i ? 1 : -1)));
          bars.forEach((b, i) => gsap.to(b, { scaleX: s === (i ? 1 : -1) ? 1 : 0, duration: 0.4, ease: 'power2.out' }));
          if (s) D.sfx('tick');
        }
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); edges.forEach((e) => e.classList.remove('on')); gsap.set(bars, { scaleX: 0 }); };
    },
    leave(el) { gsap.set($('.cv-ill', el), { rotation: 0 }); },
  });

  /* ═════════ 02 K-원전 ═════════ */
  D.define('atom', {
    build(el, c) {
      const svg = $('.at-svg', el), parts = $$('.at-part', el), gauge = $('.at-gauge b', el), msg = $('.at-msg', el), done = $('.at-done', el);
      S(svg, 'path', { class: 'g', d: 'M20 470H960' });
      S(svg, 'path', { class: 'f', d: 'M60 470V250A120 120 0 0 1 300 250V470Z' });
      S(svg, 'rect', { class: 'f', x: 140, y: 290, width: 70, height: 140, rx: 30 });
      S(svg, 'rect', { class: 'hot', x: 158, y: 330, width: 34, height: 64, rx: 6 });
      S(svg, 'rect', { class: 'f', x: 370, y: 230, width: 70, height: 210, rx: 35 });
      S(svg, 'path', { class: 'pipe', d: 'M210 320H370' }); S(svg, 'path', { class: 'pipe2', d: 'M210 320H370' });
      S(svg, 'path', { class: 'pipe', d: 'M370 404H210' }); S(svg, 'path', { class: 'pipe2', d: 'M370 404H210' });
      S(svg, 'path', { class: 'pipe', d: 'M405 230V196H470V372H500' }); S(svg, 'path', { class: 'pipe2', d: 'M405 230V196H470V372H500' });
      S(svg, 'rect', { class: 'f', x: 500, y: 330, width: 190, height: 96, rx: 10 });
      S(svg, 'path', { class: 'o', d: 'M520 378H670M548 346V410M596 346V410M644 346V410' });
      S(svg, 'circle', { class: 'f', cx: 740, cy: 378, r: 40 });
      S(svg, 'path', { class: 'o', d: 'M690 378H700M722 378A18 18 0 1 0 758 378' });
      S(svg, 'path', { class: 'f', d: 'M800 470C826 414 826 358 808 304H930C912 358 912 414 938 470Z' });
      S(svg, 'path', { class: 'steam', d: 'M842 288C826 274 846 262 832 248M874 288C860 270 884 260 868 244M904 288C892 276 910 266 898 252' });
      // 의존하던 세 부분(연파랑) — 국산화하면 주황
      const d0 = S(svg, 'circle', { class: 'dep', cx: 270, cy: 404, r: 26 });
      const imp = S(svg, 'path', { class: 'o', d: 'M270 384V424M250 404H290' });
      const room = S(svg, 'g');
      const d1 = S(room, 'rect', { class: 'dep', x: 500, y: 160, width: 170, height: 104, rx: 8 });
      S(room, 'path', { class: 'o', d: 'M520 186H580M520 206H560M520 226H590M610 182V240M640 182V240' });
      const s1 = S(svg, 'path', { class: 'sig', d: 'M500 230C420 210 300 250 210 300' });
      const s2 = S(svg, 'path', { class: 'sig', d: 'M520 264C490 330 360 360 292 396' });
      const bp = S(svg, 'g', { transform: 'rotate(-4 850 70)' });
      const d2 = S(bp, 'rect', { class: 'dep', x: 760, y: 18, width: 170, height: 104, rx: 4 });
      S(bp, 'path', { class: 'o', d: 'M780 46H910M780 70H880M780 96H900M820 32V112M880 32V112' });
      c.deps = [[d0], [d1, s1, s2], [d2]];
      void imp;
      c.own = [0, 0, 0];
      c.render = (flash) => {
        const n = c.own.reduce((a, b) => a + b, 0);
        parts.forEach((p, i) => { p.classList.toggle('own', !!c.own[i]); $('span', p).textContent = c.own[i] ? '국산화 완료' : '웨스팅하우스 기술'; });
        c.deps.forEach((g, i) => g.forEach((e) => e.classList.toggle('own', !!c.own[i])));
        gauge.textContent = n;
        msg.textContent = n === 3 ? '건설의 전 과정을 우리 기술로.' : n ? `남은 의존 ${3 - n}곳 — 계속 눌러 보세요.` : '부품을 하나씩 눌러 국산화해 보세요.';
        const show = n === 3;
        if (show !== c.shown) {
          c.shown = show;
          if (show) { gsap.set(done, { autoAlpha: 1 }); if (flash) { gsap.from(done, { scale: 0.86, y: 18, opacity: 0, rotation: -5, duration: 0.45, ease: 'back.out(2.2)' }); gsap.fromTo($('.hl', done), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7, delay: 0.3 }); D.sfx('bell'); } }
          else gsap.set(done, { autoAlpha: 0 });
        }
        if (flash) gsap.fromTo(gauge, { scale: 1.4 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
      };
      el.addEventListener('click', (e) => { const p = e.target.closest('.at-part'); if (!p) return; const i = +p.dataset.i; c.own[i] = 1 - c.own[i]; D.sfx(c.own[i] ? 'key' : 'flip'); c.render(true); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.at-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.at-time li', el), { x: 50, opacity: 0, stagger: 0.18, duration: 0.5 }, 0.4)
        .from(svg, { opacity: 0, y: 30, duration: 0.7 }, 0.6)
        .from(parts, { scale: 0.6, opacity: 0, stagger: 0.12, duration: 0.45, ease: 'back.out(2.2)', clearProps: 'transform,opacity' }, 1.2)
        .from($$('.at-heel, .at-gauge, .at-msg', el), { x: 50, opacity: 0, stagger: 0.12, duration: 0.5 }, 1.3)
        .from($('.at-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.8);
      hl(tl, $$('.at-time .hl, .at-heel .hl', el), 1.4, { stagger: 0.3 });
      return [tl];
    },
    enter(el, c) { c.own = [0, 0, 0]; c.shown = null; c.render(false); },
  });

  /* ═════════ 03 30년과 6개월 ═════════ */
  D.define('clock', {
    build(el, c) {
      const svg = $('.ck-svg', el), X = (yr) => 200 + yr * 50;
      // 원전: 30년 내내 한 덩어리(그 너머 60년까지 점선)
      const bar = S(svg, 'rect', { class: 'bar', x: X(0), y: 448, width: X(30) - X(0), height: 54, rx: 8 });
      const bar2 = S(svg, 'path', { class: 'bar2', d: `M${X(30)} 448H${X(30) + 90}M${X(30)} 502H${X(30) + 90}` });
      const arr = S(svg, 'path', { class: 'ar', d: `M${X(30) + 100} 475H${X(30) + 150}M${X(30) + 138} 463L${X(30) + 152} 475L${X(30) + 138} 487` });
      const t60 = S(svg, 'text', { class: 'tk', x: X(30) + 90, y: 436, 'text-anchor': 'middle' }); t60.textContent = '60년까지';
      // AI: 6개월마다 새 칸
      c.cells = Array.from({ length: 60 }, (_, k) => S(svg, 'rect', { class: 'cell', x: X(k / 2) + 1.5, y: 664, width: 22, height: 56, rx: 3 }));
      S(svg, 'path', { class: 'ax', d: `M${X(0)} 748H${X(30)}` });
      const tks = [];
      for (let y = 0; y <= 30; y += 5) { tks.push(S(svg, 'path', { class: 'ax', d: `M${X(y)} 740V756` })); const t = S(svg, 'text', { class: 'tk', x: X(y), y: 782, 'text-anchor': 'middle' }); t.textContent = y ? `${y}년` : '0'; tks.push(t); }
      // 단계 1: 2023 → 2025 (네 칸 뒤)
      const fr = S(svg, 'path', { class: 'fr', pathLength: 1, d: `M${X(0) + 12} 660C${X(0) + 30} 618 ${X(2) - 30} 618 ${X(2) + 12} 656M${X(2)} 640L${X(2) + 12} 658L${X(2) + 26} 642` });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ck-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ck-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.8)
        .from($$('.ck-vs p', el), { x: 60, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.5)
        .from($('.ck-lab.l0', el), { x: -40, opacity: 0, duration: 0.5 }, 0.6)
        .from(bar, { scaleX: 0, svgOrigin: `${X(0)} 475`, duration: 1.2, ease: 'power2.inOut' }, 0.7)
        .from([bar2, arr, t60], { opacity: 0, duration: 0.4 }, 1.8)
        .from($('.ck-lab.l1', el), { x: -40, opacity: 0, duration: 0.5 }, 1.2)
        .from(c.cells, { scaleY: 0, transformOrigin: '50% 100%', opacity: 0, stagger: 0.02, duration: 0.25, ease: 'back.out(2)' }, 1.3)
        .from(tks, { opacity: 0, duration: 0.4 }, 1.3);
      hl(tl, $$('.ck-lab .hl', el), 1.6, { stagger: 0.4 });
      gsap.set(fr, { strokeDashoffset: 1.02 });
      const s1 = D.tl();
      s1.to(fr, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut' }, 0);
      tap(s1, $('.ck-free', el), 0.4, { rotation: -5 });
      const s2 = D.tl();
      s2.fromTo(c.cells.slice(0, 40), { scaleY: 1.3 }, { scaleY: 1, transformOrigin: '50% 100%', stagger: 0.015, duration: 0.25, immediateRender: false }, 0)
        .from($('.ck-20', el), { y: 30, opacity: 0, duration: 0.5 }, 0.4)
        .add(D.count($('.ck-20 > b', el), 0, 40, 1.0, (v) => String(Math.round(v)), 'power2.out'), 0.5);
      hl(s2, $('.ck-20 .hl', el), 1.0);
      c.mark = (n) => c.cells.forEach((r, k) => { r.classList.toggle('new', (n === 1 && k === 0) || (n === 2 && k < 40)); r.classList.toggle('old', n === 1 && k > 0 && k < 4); });
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { c.mark(atEnd ? 2 : 0); },
    step(n, c) { c.mark(n); },
  });

  /* ═════════ 04 달리는 열차 ═════════ */
  D.define('train', {
    build(el, c) {
      const svg = $('.tr-svg', el), knob = $('.tr-knob', el), fill = $('.tr-fill', el), out = $('.tr-slider output', el), msg = $('.tr-msg', el);
      const [r0, r1, r2] = [$('.r0', el), $('.r1', el), $('.r2', el)];
      const H = ALG.H, X = (m) => 80 + (m / H) * 1040, Y = (g) => 500 - (g / 60) * 460;
      const defs = S(svg, 'defs'), cp = S(defs, 'clipPath', { id: 'trclip' }), clipR = S(cp, 'rect', { x: 0, y: 0, width: 1160, height: 560 });
      for (let g = 10; g <= 60; g += 10) S(svg, 'path', { class: 'gr', d: `M80 ${Y(g)}H1120` });
      S(svg, 'path', { class: 'ax', d: `M80 30V500H1130` });
      for (let y = 0; y <= 30; y += 5) { S(svg, 'path', { class: 'ax', d: `M${X(y * 12)} 500v10` }); S(svg, 'text', { class: 'tk', x: X(y * 12), y: 534, 'text-anchor': 'middle' }).textContent = y ? `${y}년` : '0'; }
      for (let g = 0; g <= 60; g += 20) S(svg, 'text', { class: 'tk', x: 68, y: Y(g) + 7, 'text-anchor': 'end' }).textContent = g;
      S(svg, 'text', { class: 'tl', x: 86, y: 20 }).textContent = '세대 ↑';
      const stepPts = (fn, a, b) => { const p = [[a, fn(a)]]; for (let m = a + 1; m <= b; m++) if (fn(m) !== fn(m - 1)) p.push([m, fn(m - 1)], [m, fn(m)]); p.push([b, fn(b)]); return p; };
      const d = (pts) => 'M' + pts.map(([m, g]) => `${X(m).toFixed(1)} ${Y(g).toFixed(1)}`).join('L');
      S(svg, 'path', { class: 'fro', d: d(stepPts(ALG.frontier, 0, H)) });
      const flab = S(svg, 'text', { class: 'lab f', x: 300, y: 250 }); flab.textContent = '최신 모델 · 6개월마다 한 세대';
      const g = S(svg, 'g', { 'clip-path': 'url(#trclip)' });
      const gap = S(g, 'path', { class: 'gap' }), our = S(g, 'path', { class: 'our' });
      const ph = S(svg, 'path', { class: 'ph' });
      const done = S(svg, 'circle', { class: 'done', r: 11 });
      const gapT = S(svg, 'text', { class: 'gapt' });
      const car = (cls) => { const k = S(svg, 'g', { class: 'car ' + cls }); S(k, 'rect', { x: -22, y: -26, width: 44, height: 22, rx: 6 }); S(k, 'circle', { cx: -12, cy: -2, r: 4.5 }); S(k, 'circle', { cx: 12, cy: -2, r: 4.5 }); return k; };
      const cf = car('f'), co = car('o');
      const olab = S(svg, 'text', { class: 'lab o' }); olab.textContent = '우리 모델';
      c.i = 3; c.mode = 'once';
      const TW = 360;
      c.calc = () => ALG.chase(6 * (c.i + 1), c.mode);
      c.draw = (anim) => {
        const T = 6 * (c.i + 1), R = c.calc(), f = c.i / 39;
        gsap.set(knob, { x: f * TW }); gsap.set(fill, { scaleX: f }); out.textContent = ALG.fmtMonths(T);
        const fo = (m) => R.ours[m];
        const op = stepPts(fo, R.first, H), fp = stepPts(ALG.frontier, R.first, H);
        our.setAttribute('d', d(op));
        gap.setAttribute('d', d(fp) + 'L' + op.slice().reverse().map(([m, q]) => `${X(m).toFixed(1)} ${Y(q).toFixed(1)}`).join('L') + 'Z');
        done.setAttribute('cx', X(R.first)); done.setAttribute('cy', Y(R.ours[R.first]));
        olab.setAttribute('x', Math.min(X(R.first) + 16, 1000)); olab.setAttribute('y', Y(R.ours[R.first]) - 20);
        gapT.setAttribute('x', X(H) - 8); gapT.setAttribute('y', (Y(ALG.frontier(H)) + Y(R.ours[H])) / 2 + 9); gapT.setAttribute('text-anchor', 'end');
        gapT.textContent = R.gapEnd ? `격차 ${R.gapEnd}세대` : '';
        r0.textContent = R.gapFirst; r1.textContent = R.gapEnd; r2.textContent = R.builds;
        msg.innerHTML = c.mode === 'once'
          ? `${ALG.fmtMonths(T)} 걸려 완성한 날, 최신 모델은 이미 <b>${R.gapFirst}세대</b> 앞. 그 뒤로 6개월마다 한 칸씩 더 벌어집니다. 원전이라면 완성 뒤 30~60년을 쓸 수 있었겠지만요.`
          : R.builds < 2 ? `${ALG.fmtMonths(T)}씩 걸리면 30년 동안 한 번밖에 완성하지 못합니다. 갈아탈 다음 열차가 오기도 전에 <b>${R.gapEnd}세대</b> 뒤처집니다. 손잡이를 왼쪽으로 당겨 보세요.`
            : `끝나자마자 다음 모델을 만들면 격차는 <b>${R.minGap === R.maxGap ? R.minGap : `${R.minGap}~${R.maxGap}`}세대</b>에 머뭅니다. 대신 30년 동안 <b>${R.builds}번</b> 새로 만들어야 합니다 — <span class="hl">지속적인 투자</span>가 함께 가야 하는 이유.`;
        if (c.sweep) c.sweep.kill();
        const o = { m: anim ? 0 : H };
        if (anim === 'hide') anim = false;
        const put = () => {
          const m = Math.round(o.m);
          clipR.setAttribute('width', X(m));
          ph.setAttribute('d', `M${X(m)} 30V500`);
          gsap.set(cf, { x: X(m), y: Y(ALG.frontier(m)) });
          const q = R.ours[m];
          gsap.set(co, { x: X(m), y: q === null ? 540 : Y(q), opacity: q === null ? 0 : 1 });
          done.style.opacity = m >= R.first ? 1 : 0; olab.style.opacity = m >= R.first ? 1 : 0; gapT.style.opacity = m >= H - 2 ? 1 : 0;
        };
        put();
        if (anim) c.sweep = gsap.to(o, { m: H, duration: 2.2, ease: 'power1.inOut', onUpdate: put });
        return R;
      };
      slider($('.tr-track', el), (f) => { const i = Math.round(f * 39); if (i !== c.i) { c.i = i; D.sfx('tick'); c.draw(false); } });
      $('.tr-track', el).addEventListener('pointerup', () => c.draw(true));
      el.addEventListener('click', (e) => { const b = e.target.closest('.tm'); if (!b) return; c.mode = b.dataset.m; $$('.tm', el).forEach((x) => x.classList.toggle('on', x === b)); D.sfx('flip'); c.draw(true); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.tr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.tr-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.1, ease: 'power3.inOut' }, 0.3)
        .from(svg, { opacity: 0, y: 30, duration: 0.6 }, 0.5)
        .from($$('.tr-panel > *', el), { x: 50, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.7)
        .from($('.tr-src', el), { opacity: 0, duration: 0.5 }, 1.2)
        .call(() => c.draw(true), null, 0.9);
      return [tl];
    },
    enter(el, c, { atEnd }) { c.i = 3; c.mode = 'once'; $$('.tm', el).forEach((x) => x.classList.toggle('on', x.dataset.m === 'once')); c.draw(atEnd ? false : 'hide'); },
    leave(el, c) { if (c.sweep) c.sweep.kill(); },
  });

  /* ═════════ 05 젠슨 황 ═════════ */
  D.define('jensen', {
    build(el, c) {
      const svg = $('.jh-svg', el);
      S(svg, 'path', { class: 'fac', d: 'M240 196V96L276 70V96L312 70V96L348 70V196Z' });
      S(svg, 'rect', { class: 'chip', x: 262, y: 120, width: 34, height: 34, rx: 4 }); S(svg, 'rect', { class: 'chip', x: 306, y: 120, width: 34, height: 34, rx: 4 });
      S(svg, 'text', { class: 'ft', x: 294, y: 230, 'text-anchor': 'middle' }).textContent = 'GPU 생산공장';
      c.nat = [[40, 40], [110, 20], [30, 130], [120, 110], [60, 210], [140, 190]].map(([x, y]) => { S(svg, 'circle', { class: 'nat', cx: x, cy: y, r: 18 }); return [x, y]; });
      S(svg, 'text', { class: 'ft', x: 86, y: 262, 'text-anchor': 'middle' }).textContent = '각국';
      c.slips = Array.from({ length: 12 }, () => S(svg, 'rect', { class: 'slip', x: -9, y: -12, width: 18, height: 24, rx: 2, opacity: 0 }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.jh-por', el), { x: -80, opacity: 0, duration: 0.9, ease: 'power3.out', clearProps: 'transform' }, 0.1)
        .from($('.jh-q', el), { y: 40, opacity: 0, duration: 0.7 }, 0.4);
      const s1 = D.tl();
      s1.from($('.jh-lead', el), { y: 20, opacity: 0, duration: 0.45 }, 0)
        .from($$('.jh-tags span', el), { scale: 0.6, opacity: 0, stagger: 0.12, duration: 0.4, ease: 'back.out(2.4)' }, 0.25);
      tap(s1, $('.jh-case', el), 0.7, { rotation: 4 }); hl(s1, $('.jh-case .hl', el), 1.1);
      const s2 = D.tl();
      s2.from($('.jh-who', el), { y: 40, opacity: 0, duration: 0.6 }, 0)
        .from($('.jh-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.8);
      hl(s2, $('.jh-who .hl', el), 0.5);
      return [tl, s1, s2];
    },
    live(el, c) {
      let k = 0; const tws = [];
      const id = setInterval(() => {
        if (D.step < 2) return;
        const s = c.slips[k % c.slips.length], [x, y] = c.nat[k % c.nat.length]; k++;
        tws.push(gsap.fromTo(s, { x, y, opacity: 1, rotation: -20 }, { x: 294 + (Math.random() - 0.5) * 40, y: 150, rotation: 10, duration: 0.9, ease: 'power2.in', onComplete() { s.setAttribute('opacity', 0); gsap.set(s, { opacity: 0 }); } }));
        if (tws.length > 40) tws.splice(0, 20);
      }, 260);
      return () => { clearInterval(id); tws.forEach((t) => t.kill()); gsap.set(c.slips, { opacity: 0 }); };
    },
  });

  /* ═════════ 06 유럽과 중국 ═════════ */
  D.define('split', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sp-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sp-card.eu', el), { y: 120, rotation: -8, opacity: 0, duration: 0.8, ease: 'back.out(1.4)' }, 0.4);
      hl(tl, $$('.sp-card.eu .hl', el), 1.1, { stagger: 0.3 });
      const s1 = D.tl();
      s1.from($('.sp-card.cn', el), { y: 120, rotation: 8, opacity: 0, duration: 0.8, ease: 'back.out(1.4)' }, 0)
        .from($('.sp-card.cn .x', el), { strokeDasharray: '0 400', duration: 0.6 }, 0.6)
        .from($('.sp-more', el), { opacity: 0, y: 14, duration: 0.45 }, 0.8);
      hl(s1, $$('.sp-card.cn .hl', el), 0.8, { stagger: 0.3 });
      const s2 = D.tl().from($('.sp-hand', el), { opacity: 0, x: -30, duration: 0.6 });
      return [tl, s1, s2];
    },
  });

  /* ═════════ 07 국가대표 선발 ═════════ */
  D.define('plan', {
    build(el) {
      const svg = $('.pl-svg', el), r = ALG.rng(7);
      // 깔때기: 여럿이 들어가 하나가 '국가대표'로 나온다(점의 개수는 그림일 뿐)
      const fun = S(svg, 'path', { class: 'fun', d: 'M200 500H760L520 680V740H440V680Z' });
      const ft = S(svg, 'text', { class: 'ft', x: 480, y: 580, 'text-anchor': 'middle' }); ft.textContent = '국가대표 모델 선정 경쟁';
      const dots = Array.from({ length: 13 }, (_, k) => S(svg, 'circle', { class: 'dot', cx: 236 + k * 40 + (r() - 0.5) * 16, cy: 400 + r() * 60, r: 13 }));
      const glow = S(svg, 'circle', { class: 'glow', cx: 480, cy: 800, r: 40 });
      const win = S(svg, 'circle', { class: 'win', cx: 480, cy: 800, r: 24 });
      const wt = S(svg, 'text', { class: 'wt', x: 426, y: 808, 'text-anchor': 'end' }); wt.textContent = '최종 선발 → 집중 지원';
      const rail = S(svg, 'path', { class: 'rail', pathLength: 1, d: 'M516 800H940M918 784L942 800L918 816' });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pl-like', el), { y: 20, opacity: 0, duration: 0.5 }, 0.4)
        .from(fun, { opacity: 0, scaleY: 0.5, svgOrigin: '480 500', duration: 0.6 }, 0.5)
        .from(ft, { opacity: 0, duration: 0.4 }, 0.9)
        .from(dots, { attr: { cy: 330 }, opacity: 0, stagger: 0.05, duration: 0.4, ease: 'back.out(2)' }, 0.6)
        .to(dots, { attr: { cx: 480, cy: 700 }, opacity: 0, stagger: 0.06, duration: 0.6, ease: 'power2.in' }, 1.7)
        .from(win, { attr: { cy: 700 }, opacity: 0, duration: 0.7, ease: 'bounce.out' }, 2.5)
        .from(glow, { scale: 0, svgOrigin: '480 800', opacity: 0, duration: 0.4 }, 3.1)
        .from(wt, { opacity: 0, x: 20, duration: 0.4 }, 3.1)
        .from($('.pl-ax.a0', el), { y: 20, opacity: 0, duration: 0.5 }, 3.2)
        .from($('.pl-ax.a1', el), { x: -30, opacity: 0, duration: 0.5 }, 3.6);
      pen(tl, rail, 3.3, { duration: 0.7 });
      hl(tl, $('.pl-like .hl', el), 0.9);
      const s1 = D.tl();
      s1.from($$('.pl-steps li', el), { x: 60, opacity: 0, stagger: 0.18, duration: 0.45 }, 0)
        .from($('.pl-gpu', el), { y: 30, opacity: 0, duration: 0.5 }, 0.8)
        .add(D.count($('.pl-gpu p b', el), 0, 50000, 1.6), 0.9);
      const s2 = D.tl().from($('.pl-hand', el), { opacity: 0, y: 16, duration: 0.6 });
      return [tl, s1, s2];
    },
  });

  /* ═════════ 08 미리 고른 말 ═════════ */
  D.define('race', {
    build(el, c) {
      const svg = $('.rc-svg', el), stat = $('.rc-stat svg', el), pctB = $('.rc-pct b', el), msg = $('.rc-msg', el);
      const R = 6, K = 6, CX = (k) => 150 + k * 150, RY = (p) => 44 + p * 62;
      const COLS = ['지금', '6개월', '1년', '1년 6개월', '2년', '2년 6개월', '3년'];
      const bands = S(svg, 'g');
      for (let k = 0; k <= R; k++) { S(svg, 'path', { class: 'col', d: `M${CX(k)} 20V372` }); S(svg, 'text', { class: 'ct', x: CX(k), y: 404, 'text-anchor': 'middle' }).textContent = COLS[k]; }
      for (let p = 0; p < K; p++) S(svg, 'text', { class: 'rk', x: 96, y: RY(p) + 7, 'text-anchor': 'end' }).textContent = `${p + 1}등`;
      const defs = S(svg, 'defs'), cp = S(defs, 'clipPath', { id: 'rcclip' }), clipR = S(cp, 'rect', { x: 0, y: 0, width: CX(0), height: 460 });
      const lines = S(svg, 'g', { 'clip-path': 'url(#rcclip)' });
      c.ln = Array.from({ length: K }, () => S(lines, 'path', { class: 'ln' }));
      const win = S(svg, 'circle', { class: 'win', r: 30, opacity: 0 });
      const badge = S(svg, 'text', { class: 'badge', 'text-anchor': 'middle', opacity: 0 });
      c.tok = Array.from({ length: K }, (_, i) => { const g = S(svg, 'g', { class: 'tok', 'data-i': i }); S(g, 'circle', { r: 22 }); S(g, 'text', { y: 7, 'text-anchor': 'middle' }).textContent = i + 1; return g; });
      // 통계 막대
      S(stat, 'path', { class: 'ax', d: 'M20 170H410' });
      c.bars = Array.from({ length: K }, (_, p) => { const x = 30 + p * 64; const r = S(stat, 'rect', { class: 'bar' + (p ? '' : ' b0'), x, y: 170, width: 46, height: 0, rx: 3 }); S(stat, 'text', { class: 'bt', x: x + 23, y: 196, 'text-anchor': 'middle' }).textContent = `${p + 1}등`; const v = S(stat, 'text', { class: 'bv', x: x + 23, y: 162, 'text-anchor': 'middle' }); return { r, v }; });
      const MX = 170, baseY = 170 - (1 / 6) * MX;
      S(stat, 'path', { class: 'base', d: `M20 ${baseY}H410` });
      S(stat, 'text', { class: 'basel', x: 20, y: 0 }).textContent = '결승 1등이 출발할 때 몇 등이었나';
      S(stat, 'text', { class: 'basel', x: 20, y: 22 }).textContent = '- - 점선: 아무 말이나 골랐을 때 1/6 ≈ 17%';
      c.seed = 35; c.speed = 2;
      c.stop = () => { if (c.anim) c.anim.kill(); c.anim = null; };
      c.place = (p) => {
        const X = CX(0) + p * 150, k0 = Math.floor(p), k1 = Math.min(R, k0 + 1), t = p - k0, e = t * t * (3 - 2 * t);
        clipR.setAttribute('width', X + 2);
        c.tok.forEach((g, i) => gsap.set(g, { x: X, y: RY(c.cur.ranks[k0][i]) + (RY(c.cur.ranks[k1][i]) - RY(c.cur.ranks[k0][i])) * e }));
        $$('.shg', bands).forEach((b) => { b.style.opacity = p >= +b.getAttribute('data-k') - 0.6 ? 1 : 0; });
      };
      c.setup = () => {
        c.stop();
        c.cur = ALG.race(c.seed, { K, R, ...ALG.SPEEDS[c.speed] });
        if (c.pick === null || c.pick === undefined) c.pick = c.cur.leader0;
        bands.innerHTML = '';
        c.cur.shifts.forEach((sh, k) => { if (!sh) return; const g = S(bands, 'g', { class: 'shg', 'data-k': k }); S(g, 'rect', { class: 'sh', x: CX(k - 1) + 14, y: 20, width: 122, height: 352, rx: 8 }); S(g, 'text', { class: 'sht', x: CX(k - 1) + 75, y: 16, 'text-anchor': 'middle' }).textContent = '방향 전환!'; });
        c.ln.forEach((l, i) => { l.setAttribute('d', 'M' + c.cur.ranks.map((rk, k) => `${CX(k)} ${RY(rk[i])}`).join('L')); l.classList.toggle('pick', i === c.pick); });
        c.tok.forEach((g, i) => g.classList.toggle('pick', i === c.pick));
        lines.appendChild(c.ln[c.pick]);
        gsap.set([win, badge], { opacity: 0 });
        c.place(0);
      };
      c.label = () => `말 ${c.pick + 1}` + (c.pick === c.cur.leader0 ? '(지금 1등)' : `(지금 ${c.cur.ranks[0][c.pick] + 1}등)`);
      c.intro = () => { msg.innerHTML = `‘국가대표’로 미리 고른 말은 <b>${c.label()}</b>. 다른 말을 눌러 바꿔 골라도 됩니다. ▶ 경주 한 번을 눌러 3년을 달려 보세요.`; };
      c.run = () => {
        c.setup();
        const o = { p: 0 };
        c.anim = gsap.timeline({ onComplete() { c.anim = null; } });
        c.anim.to(o, { p: R, duration: R * 0.7, ease: 'none', onUpdate() { c.place(o.p); } })
          .call(() => {
            const w = c.cur.winner, ok = w === c.pick;
            gsap.set(win, { attr: { cx: CX(R), cy: RY(0) }, opacity: 1 });
            badge.setAttribute('x', CX(R)); badge.setAttribute('y', RY(0) - 32); badge.textContent = '결승 1등'; gsap.set(badge, { opacity: 1 });
            const fin = c.cur.ranks[R][c.pick] + 1, st = c.cur.ranks[0][w] + 1, n = c.cur.shifts.filter(Boolean).length;
            msg.innerHTML = ok ? `<b>미리 고른 말이 이겼습니다!</b> ${n ? `방향 전환이 ${n}번 있었는데도요.` : ''} 이번엔 운이 좋았을까요? <b>1,000번 경주</b>로 확인해 보세요.`
              : `결승 1등은 <b>말 ${w + 1}</b> — 출발할 때는 ${st}등이었습니다. 미리 고른 말은 <b>${fin}등</b>. ${n ? `3년 동안 방향 전환이 ${n}번.` : ''}`;
            D.sfx(ok ? 'bell' : 'thud'); c.seed++;
          });
      };
      c.many = () => {
        const st = ALG.raceStats(9000 + c.speed * 10000, 1000, { K, R, ...ALG.SPEEDS[c.speed] }), mx = MX;
        c.bars.forEach((b, p) => { const f = st.byRank[p] / st.n; gsap.to(b.r, { attr: { y: 170 - f * mx, height: f * mx }, duration: 0.6, ease: 'power2.out', delay: p * 0.05 }); b.v.textContent = Math.round(f * 100) + '%'; gsap.fromTo(b.v, { opacity: 0 }, { opacity: 1, duration: 0.3, delay: 0.4 + p * 0.05 }); gsap.to(b.v, { attr: { y: 162 - f * mx }, duration: 0.6, delay: p * 0.05 }); });
        const pc = Math.round(st.leaderWins * 100);
        pctB.textContent = pc + '%'; gsap.fromTo(pctB, { scale: 1.4 }, { scale: 1, duration: 0.45, ease: 'back.out(3)' });
        msg.innerHTML = [
          `기술이 느리게 바뀌면 지금의 1등이 3년 뒤에도 1등일 때가 <b>${pc}%</b>. 이런 분야라면 미리 골라도 꽤 맞습니다. ‘빠름’으로도 해 보세요.`,
          `방향이 가끔 바뀌면 <b>${pc}%</b>. 미리 고른 1등이 절반쯤은 빗나갑니다.`,
          `AI처럼 빠르게 바뀌면 지금의 1등이 3년 뒤에도 1등인 경우는 <b>${pc}%</b>뿐 — <span class="hl">셋 중 둘은 빗나갑니다</span>. 6개월 뒤 어떤 말이 이길지 미리 베팅하는 것과 다르지 않다는 말의 뜻.`,
        ][c.speed];
        const h = $('.rc-msg .hl', el); if (h) gsap.fromTo(h, { '--hl': '0%' }, { '--hl': '100%', duration: 0.7 });
        D.sfx('bell');
      };
      c.clearStat = () => { c.bars.forEach((b) => { gsap.set(b.r, { attr: { y: 170, height: 0 } }); b.v.textContent = ''; }); pctB.textContent = '—'; };
      el.addEventListener('click', (e) => {
        const sp = e.target.closest('.rs'), b = e.target.closest('.rc-btns [data-act]'), t = e.target.closest('.tok');
        if (sp) { c.speed = +sp.dataset.v; $$('.rs', el).forEach((x) => x.classList.toggle('on', x === sp)); c.pick = null; c.setup(); c.clearStat(); c.intro(); D.sfx('flip'); }
        else if (b) { if (b.dataset.act === 'one') c.run(); else c.many(); }
        else if (t && !c.anim) { c.pick = +t.dataset.i; c.setup(); c.intro(); D.sfx('key'); }
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rc-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $('.rc-jp', el), 0.4, { rotation: -5 }); hl(tl, $('.rc-jp .hl', el), 0.9);
      tl.from(svg, { opacity: 0, x: 40, duration: 0.6 }, 0.5)
        .from(c.tok, { scale: 0, transformOrigin: '50% 50%', stagger: 0.06, duration: 0.35, ease: 'back.out(3)' }, 0.9)
        .from([$('.rc-ctl', el), $('.rc-stat', el), msg], { y: 30, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.9)
        .from($('.rc-src', el), { opacity: 0, duration: 0.5 }, 1.3);
      return [tl];
    },
    enter(el, c) { c.seed = 35; c.speed = 2; c.pick = null; $$('.rs', el).forEach((x) => x.classList.toggle('on', x.dataset.v === '2')); c.setup(); c.clearStat(); c.intro(); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 09 5만 장과 수출 ═════════ */
  D.define('scale', {
    build(el) {
      const svg = $('.sc-ruler', el), X = (n) => 40 + ((Math.log10(n) - 3) / 3) * 720;
      const ax = S(svg, 'path', { class: 'ax', d: 'M30 270H780' });
      const tk = [];
      [[1e3, '1천'], [1e4, '1만'], [1e5, '10만'], [1e6, '100만']].forEach(([n, t]) => { tk.push(S(svg, 'path', { class: 'tk', d: `M${X(n)} 256V284` })); const e = S(svg, 'text', { class: 'tt', x: X(n), y: 312, 'text-anchor': 'middle' }); e.textContent = t; tk.push(e); });
      for (let d = 3; d < 6; d++) for (let k = 2; k <= 9; k++) tk.push(S(svg, 'path', { class: 'tk', d: `M${X(k * 10 ** d)} 264V276`, 'stroke-width': 1.5 }));
      const band = (a, b, y, t1, t2) => { const g = S(svg, 'g'); S(g, 'rect', { class: 'band', x: X(a), y, width: X(b) - X(a), height: 56, rx: 8 }); S(g, 'text', { class: 'bl', x: X(a) + 14, y: y + 25 }).textContent = t1; S(g, 'text', { class: 'bs', x: X(a) + 14, y: y + 48 }).textContent = t2; return g; };
      const b1 = band(1e4, 1e5, 40, '오픈AI · GPT-5 학습', '수만 장'), b2 = band(1e5, 1e6, 120, '메타가 보유한 GPU', '수십만 장');
      const pin = S(svg, 'g');
      S(pin, 'path', { class: 'pin', d: `M${X(5e4)} 214V270` }); S(pin, 'circle', { class: 'pd', cx: X(5e4), cy: 270, r: 9 });
      S(pin, 'text', { class: 'pl', x: X(5e4), y: 204, 'text-anchor': 'middle' }).textContent = '5만 장';
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sc-l .sc-h', el), { y: 40, opacity: 0, duration: 0.6 }, 0.1)
        .from([ax, ...tk], { opacity: 0, duration: 0.5 }, 0.4)
        .from(pin, { y: -60, opacity: 0, duration: 0.6, ease: 'bounce.out' }, 0.8)
        .from(b1, { opacity: 0, x: -30, duration: 0.5 }, 1.3)
        .from(b2, { opacity: 0, x: -30, duration: 0.5 }, 1.6)
        .from($('.sc-q', el), { y: 20, opacity: 0, duration: 0.5 }, 1.9)
        .from($('.sc-src', el), { opacity: 0, duration: 0.5 }, 2.1);
      hl(tl, $('.sc-q .hl', el), 2.3);
      const s1 = D.tl();
      s1.from($('.sc-r', el), { opacity: 0, x: 60, duration: 0.6 }, 0)
        .from($$('.sc-item', el), { x: 40, opacity: 0, stagger: 0.12, duration: 0.4 }, 0.3)
        .from($$('.sc-real', el), { scale: 1.6, opacity: 0, stagger: 0.3, duration: 0.35, ease: 'power3.in' }, 0.9);
      const s2 = D.tl();
      s2.from($('.sc-pair .sp0', el), { x: -120, opacity: 0, duration: 0.6 }, 0)
        .from($('.sc-pair .sp1', el), { x: 120, opacity: 0, duration: 0.6 }, 0.25)
        .to($$('.sc-pair p', el), { x: (i) => (i ? -26 : 26), duration: 0.25, ease: 'power2.in' }, 0.95)
        .fromTo($('.sc-stamp', el), { autoAlpha: 0, scale: 1.8 }, { autoAlpha: 1, scale: 1, duration: 0.35, ease: 'power3.in' }, 1.2)
        .call(() => D.sfx('thud'), null, 1.5);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 10 그 돈은 어디서 ═════════ */
  D.define('cost', {
    build(el, c) {
      const grid = $('.co-grid', el), knob = $('.co-knob', el), fill = $('.co-fill', el), out = $('.co-slider output', el), legs = $$('.co-leg li', el), msg = $('.co-msg', el);
      grid.innerHTML = '<i></i>'.repeat(100);
      const cells = $$('i', grid), MAX = 70, TW = 360;
      c.s = 10;
      c.draw = (anim) => {
        const b = ALG.budget(c.s), f = c.s / MAX;
        gsap.set(knob, { x: f * TW }); gsap.set(fill, { scaleX: f }); out.textContent = `${c.s}칸`;
        let k = 0;
        b.forEach((n, j) => { for (let q = 0; q < n; q++) cells[k++].className = 'k' + j; });
        legs.forEach((li, j) => { $('output', li).textContent = b[j]; li.classList.toggle('dn', j > 0 && b[j] < 30); });
        const d = c.s - 10;
        msg.innerHTML = d > 0 ? `소버린 AI에 <b>${d}칸</b>을 더 주자, 기초 과학·교육·복지에서 그만큼이 <span class="hl">빠져나왔습니다</span>. 종이는 한 장뿐입니다.`
          : d < 0 ? `소버린 AI에서 <b>${-d}칸</b>을 덜어 내자, 그만큼이 다른 곳으로 돌아갔습니다.`
            : '막대한 예산을 투입한다는 것은, 그 돈이 <span class="hl">다른 예산에서 빠져나온다</span>는 뜻이기도 합니다. 손잡이를 끌어 보세요.';
        if (anim) gsap.fromTo(cells.slice(0, c.s), { scale: 0.7 }, { scale: 1, duration: 0.3, stagger: 0.003, ease: 'back.out(2)' });
      };
      slider($('.co-track', el), (f) => { const s = Math.round(f * MAX); if (s !== c.s) { c.s = s; D.sfx('tick'); c.draw(false); } });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.co-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(cells, { scale: 0, stagger: { each: 0.006, from: 'start' }, duration: 0.25, ease: 'back.out(2)' }, 0.3)
        .from([$('.co-slider', el), ...legs, msg, $('.co-src', el)], { x: 40, opacity: 0, stagger: 0.07, duration: 0.45 }, 0.7);
      const s1 = D.tl(); tap(s1, $('.co-power', el), 0, { rotation: -5 });
      s1.from($$('.co-iss span', el), { x: -30, opacity: 0, stagger: 0.15, duration: 0.4 }, 0.4);
      const s2 = D.tl().from($('.co-q', el), { y: 30, opacity: 0, duration: 0.6 });
      hl(s2, $('.co-q .hl', el), 0.5);
      return [tl, s1, s2];
    },
    enter(el, c) { c.s = 10; c.draw(false); },
  });

  /* ═════════ 11 어깨 위에 ═════════ */
  D.define('shoulder', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sh-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sh-ill', el), { y: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from($('.sh-giant', el), { opacity: 0, y: 20, duration: 0.5 }, 1.0)
        .from($$('.sh-tools li', el), { scale: 0.5, opacity: 0, stagger: 0.15, duration: 0.4, ease: 'back.out(2.4)' }, 1.2)
        .from($('.sh-me', el), { x: -40, opacity: 0, duration: 0.6 }, 0.8);
      hl(tl, $('.sh-me .hl', el), 1.6);
      const s1 = D.tl();
      tap(s1, $('.sh-c.c0', el), 0, { rotation: 5 }); hl(s1, $('.sh-c.c0 .hl', el), 0.4);
      tap(s1, $('.sh-c.c1', el), 0.35, { rotation: -5 }); hl(s1, $('.sh-c.c1 .hl', el), 0.8);
      const s2 = D.tl();
      s2.from($('.sh-quote', el), { y: 80, opacity: 0, duration: 0.7, ease: 'power3.out' }, 0)
        .from($('.sh-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.7);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 12 소버린 AI ═════════ */
  D.define('sov', {
    build(el) {
      const [a, b, d] = $$('.sv-c svg', el);
      // 1 데이터 주권: 국내 → 바다 건너 해외 서버
      S(a, 'path', { class: 'f', d: 'M20 120V70L60 40L100 70V120Z' });
      S(a, 'rect', { class: 's', x: 46, y: 80, width: 28, height: 36, rx: 3 });
      S(a, 'path', { class: 'd', d: 'M106 70C150 20 200 20 226 56' });
      S(a, 'path', { class: 'o', d: 'M110 128C126 118 140 138 156 128S186 118 202 128' });
      S(a, 'rect', { class: 'f', x: 226, y: 52, width: 56, height: 72, rx: 4 }); S(a, 'path', { class: 'o', d: 'M236 72H272M236 90H272M236 108H272' });
      S(a, 'text', { class: 't', x: 254, y: 146, 'text-anchor': 'middle' }).textContent = '해외 서버';
      // 2 문화적 편향: 큰 '영어' 말풍선과 작은 '한국어'
      S(b, 'path', { class: 's', d: 'M20 20H180Q196 20 196 36V86Q196 102 180 102H80L52 126V102H36Q20 102 20 86V36Q20 20 36 20Z' });
      S(b, 'text', { class: 't', x: 108, y: 70, 'text-anchor': 'middle', style: 'font-size:30px' }).textContent = '영어 중심';
      S(b, 'path', { class: 'f', d: 'M214 62H280Q290 62 290 72V104Q290 114 280 114H244L232 130V114H224Q214 114 214 104V72Q214 62 224 62Z' });
      S(b, 'text', { class: 't', x: 252, y: 96, 'text-anchor': 'middle', style: 'font-size:18px' }).textContent = '한국어';
      S(b, 'text', { class: 'tr', x: 270, y: 48, 'text-anchor': 'middle' }).textContent = '?';
      // 3 기술 종속: 한 줄로 이어진 플러그와 가격표
      S(d, 'rect', { class: 'f', x: 20, y: 56, width: 90, height: 60, rx: 8 });
      S(d, 'path', { class: 'o', d: 'M110 86H170M170 70V102M170 76H186M170 96H186' });
      S(d, 'rect', { class: 's', x: 190, y: 60, width: 70, height: 52, rx: 6 });
      S(d, 'path', { class: 'r', d: 'M196 14H272L290 32L272 50H196Z' });
      S(d, 'text', { class: 't', x: 238, y: 40, 'text-anchor': 'middle', style: 'fill:#fff;font-size:19px' }).textContent = '가격 정책?';
      S(d, 'text', { class: 'tr', x: 66, y: 146, 'text-anchor': 'middle' }).textContent = '서비스 변경?';
      $('.sv-co', el).innerHTML = '<i class="on"></i><i class="on"></i><i class="on"></i><i></i>';
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sv-word > b', el), { y: 40, opacity: 0, duration: 0.6 }, 0.1);
      pen(tl, $('.sv-word path', el), 0.5, { duration: 0.8 });
      tl.from($('.sv-word p', el), { opacity: 0, x: -30, duration: 0.5 }, 0.9)
        .from($('.sv-def', el), { y: 30, opacity: 0, duration: 0.6 }, 1.0);
      hl(tl, $('.sv-def .hl', el), 1.5);
      const s1 = D.tl();
      s1.from($$('.sv-c', el), { y: 60, opacity: 0, stagger: 0.18, duration: 0.55 }, 0);
      hl(s1, $$('.sv-c .hl', el), 0.7, { stagger: 0.2 });
      const s2 = D.tl();
      tap(s2, $('.sv-g', el), 0, { rotation: -4 });
      s2.from($$('.sv-co i', el), { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.12, duration: 0.35, ease: 'back.out(2)' }, 0.3)
        .from($$('.sv-flags p, .sv-flags span', el), { y: 20, opacity: 0, stagger: 0.1, duration: 0.4 }, 0.5);
      hl(s2, $('.sv-g .hl', el), 0.8);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 13 5억과 5천만 ═════════ */
  D.define('percap', {
    build(el, c) {
      const knob = $('.pc-knob', el), fill = $('.pc-fill', el), out = $('.pc-slider output', el), rows = $$('.pc-row', el), TW = 480, N = ALG.COSTS.length - 1;
      const W = 930;
      c.rows = rows.map((row, ri) => {
        const n = ri ? 5 : 50, svg = S($('.pc-ppl', row), 'svg', { viewBox: `0 0 ${W} 150`, class: 'r' + ri });
        const bill = S(svg, 'g'), ppl = S(svg, 'g');
        const slices = Array.from({ length: n }, () => S(bill, 'rect', { class: 'c', y: 8, height: 40, rx: 2 }));
        const people = Array.from({ length: n }, () => { const g = S(ppl, 'g'); S(g, 'circle', { class: 'p', cx: 0, cy: 0, r: 1 }); S(g, 'path', { class: 'p', d: '' }); return g; });
        return { n, slices, people, b: $('.pc-each b', row) };
      });
      c.i = 8; c.t = 1;
      c.draw = (anim) => {
        const cost = ALG.COSTS[c.i], f = c.i / N;
        gsap.set(knob, { x: f * TW }); gsap.set(fill, { scaleX: f }); out.textContent = ALG.fmtUSD(cost) + (c.t > 1 ? ' × 20' : '');
        const bw = 330 + f * 600;     // 계산서의 길이(눈금 위치를 따른다)
        c.rows.forEach((R, ri) => {
          const gapW = R.n > 10 ? 2 : 8, sw = (bw - gapW * (R.n - 1)) / R.n;
          R.slices.forEach((s, k) => { const x = k * (sw + gapW); if (anim) gsap.to(s, { attr: { x, width: sw }, duration: 0.4 }); else { s.setAttribute('x', x); s.setAttribute('width', sw); } });
          R.people.forEach((g, k) => {
            const cx = k * (sw + gapW) + sw / 2, sc = Math.min(1, sw / 34), [h, bd] = g.children;
            h.setAttribute('cx', cx); h.setAttribute('cy', 76); h.setAttribute('r', 11 * Math.max(sc, 0.62));
            const w = 16 * Math.max(sc, 0.62);
            bd.setAttribute('d', `M${cx - w} 130C${cx - w} 104 ${cx - w * 0.6} 92 ${cx} 92S${cx + w} 104 ${cx + w} 130Z`);
          });
          const v = ALG.perCap(cost, ALG.POP[ri], c.t);
          if (anim) { const o = { v: c.prev ? c.prev[ri] : v }; gsap.to(o, { v, duration: 0.5, onUpdate() { R.b.textContent = ALG.fmtNum(o.v); } }); } else R.b.textContent = ALG.fmtNum(v);
        });
        c.prev = ALG.POP.map((p) => ALG.perCap(cost, p, c.t));
      };
      slider($('.pc-track', el), (f) => { const i = Math.round(f * N); if (i !== c.i) { c.i = i; D.sfx('tick'); c.draw(false); } });
      el.addEventListener('click', (e) => { const b = e.target.closest('.pt'); if (!b) return; c.t = +b.dataset.t; $$('.pt', el).forEach((x) => x.classList.toggle('on', x === b)); D.sfx('flip'); c.draw(true); });
      c.draw(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pc-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pc-cost', el), { x: 60, opacity: 0, duration: 0.6 }, 0.3)
        .from(rows, { y: 40, opacity: 0, stagger: 0.2, duration: 0.6 }, 0.5)
        .from(c.rows.flatMap((R) => R.slices), { scaleX: 0, transformOrigin: '0 50%', stagger: 0.01, duration: 0.3 }, 0.9)
        .from($('.pc-x', el), { scale: 0.4, opacity: 0, duration: 0.5, ease: 'back.out(2.4)' }, 1.5)
        .from($('.pc-src', el), { opacity: 0, duration: 0.5 }, 1.6);
      const s1 = D.tl(); tap(s1, $('.pc-key', el), 0, { rotation: -4 }); hl(s1, $('.pc-key .hl', el), 0.4, { duration: 0.9 });
      return [tl, s1];
    },
    enter(el, c) { c.i = 8; c.t = 1; c.prev = null; $$('.pt', el).forEach((x) => x.classList.toggle('on', x.dataset.t === '1')); c.draw(false); },
  });

  /* ═════════ 14 AI 팩토리 ═════════ */
  D.define('factory', {
    build(el, c) {
      const svg = $('.fc-wall svg', el), msg = $('.fc-msg', el);
      const LABS = [['대학 연구소', 80], ['스타트업', 170], ['대학 연구소', 260]];
      c.labs = LABS.map(([t, y]) => { S(svg, 'path', { class: 'lab', d: `M20 ${y + 26}V${y - 4}L60 ${y - 28}L100 ${y - 4}V${y + 26}Z` }); S(svg, 'text', { class: 'lt', x: 112, y: y + 10 }).textContent = t; return y; });
      const wall = S(svg, 'g');
      S(wall, 'rect', { class: 'wall', x: 300, y: 56, width: 64, height: 234, rx: 6 });
      const wt = S(svg, 'g');
      S(wt, 'text', { class: 'wt', x: 332, y: 4, 'text-anchor': 'middle' }).textContent = '수만 장의 GPU';
      S(wt, 'text', { class: 'wt', x: 332, y: 36, 'text-anchor': 'middle' }).textContent = '수천만~수억 달러';
      const fac = S(svg, 'g');
      S(fac, 'path', { class: 'fac', d: 'M540 250V110L590 80V110L640 80V110L690 80V110L740 80V250Z' });
      S(fac, 'text', { class: 'ft', x: 640, y: 286, 'text-anchor': 'middle' }).textContent = 'AI 팩토리';
      c.cabs = c.labs.map((y) => S(svg, 'path', { class: 'cab', pathLength: 1, d: `M262 ${y}C400 ${y} 430 ${170} 540 ${180}` }));
      c.pk = c.labs.map(() => S(svg, 'circle', { class: 'pk', r: 6, opacity: 0 }));
      c.wall = wall; c.fac = fac;
      const MSG = ['최신 모델을 학습하려면 수만 장의 고성능 GPU와 수천만~수억 달러가 필요합니다. 대기업이 아닌 대학 연구소나 스타트업이 이런 인프라를 자체적으로 갖추는 것은 <b>현실적으로 불가능</b>합니다.',
        '국가가 AI 팩토리를 구축해 이 인프라를 <b>저렴하게 공유</b>할 수 있게 하면, AI 연구의 진입 장벽이 크게 낮아집니다.'];
      c.set = (s, anim) => {
        c.s = s; $$('.fw', el).forEach((x) => x.classList.toggle('on', +x.dataset.s === s));
        const d = anim ? 0.6 : 0;
        gsap.to(wall, { scaleY: s ? 0.16 : 1, svgOrigin: '335 290', duration: d, ease: 'power3.inOut' });
        gsap.to(wt, { opacity: s ? 0 : 1, duration: d * 0.5 });
        gsap.to(fac, { opacity: s ? 1 : 0, y: s ? 0 : 30, duration: d });
        c.cabs.forEach((p, i) => gsap.to(p, { strokeDashoffset: s ? 0 : 1.02, duration: d, delay: s && anim ? 0.3 + i * 0.1 : 0 }));
        msg.innerHTML = MSG[s];
      };
      gsap.set(c.cabs, { strokeDashoffset: 1.02 }); gsap.set(fac, { opacity: 0 });
      el.addEventListener('click', (e) => { const b = e.target.closest('.fw'); if (!b) return; c.set(+b.dataset.s, true); D.sfx('flip'); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fc-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.fc-ill', el), { y: 60, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from($$('.fc-parts span', el), { scale: 0.6, opacity: 0, stagger: 0.12, duration: 0.4, ease: 'back.out(2.4)' }, 0.6)
        .from($('.fc-def', el), { opacity: 0, y: 14, duration: 0.5 }, 1.2)
        .from($('.fc-wall', el), { opacity: 0, y: 30, duration: 0.6 }, 1.3);
      hl(tl, $('.fc-def .hl', el), 1.6);
      const s1 = D.tl(); tap(s1, $('.fc-eu', el), 0, { rotation: -4 }); hl(s1, $('.fc-eu .hl', el), 0.4);
      s1.from($('.fc-pw', el), { y: 20, opacity: 0, duration: 0.5 }, 0.5); hl(s1, $('.fc-pw .hl', el), 0.9);
      return [tl, s1];
    },
    enter(el, c) { c.set(0, false); },
    live(el, c) {
      const tws = [];
      const id = setInterval(() => {
        if (!c.s) return;
        const i = (Math.random() * 3) | 0, p = c.cabs[i], L = p.getTotalLength(), o = { t: 0 }, k = c.pk[i];
        tws.push(gsap.to(o, { t: 1, duration: 0.9, ease: 'none', onUpdate() { const q = p.getPointAtLength(L * (1 - o.t)); k.setAttribute('cx', q.x); k.setAttribute('cy', q.y); k.setAttribute('opacity', 1); }, onComplete() { k.setAttribute('opacity', 0); } }));
        if (tws.length > 30) tws.splice(0, 15);
      }, 320);
      return () => { clearInterval(id); tws.forEach((t) => t.kill()); c.pk.forEach((k) => k.setAttribute('opacity', 0)); };
    },
  });

  /* ═════════ 15 애쉬시 바스와니 ═════════ */
  D.define('vaswani', {
    build(el, c) {
      const [a, b] = $$('.vc svg', el);
      // RNN: 선생님이 한 명씩 부른다
      S(a, 'circle', { class: 'te', cx: 36, cy: 100, r: 22 });
      c.st0 = Array.from({ length: 6 }, (_, k) => S(a, 'circle', { class: 'st', cx: 100 + k * 46, cy: 100, r: 16 }));
      c.call = S(a, 'path', { class: 'call', d: '' });
      // 셀프 어텐션: 모두가 동시에 서로
      const P = Array.from({ length: 6 }, (_, k) => [180 + 110 * Math.cos((k / 6) * Math.PI * 2 - Math.PI / 2), 96 + 70 * Math.sin((k / 6) * Math.PI * 2 - Math.PI / 2)]);
      c.eyes = [];
      for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) c.eyes.push(S(b, 'path', { class: 'eye', d: `M${P[i][0]} ${P[i][1]}L${P[j][0]} ${P[j][1]}` }));
      c.st1 = P.map(([x, y]) => S(b, 'circle', { class: 'st', cx: x, cy: y, r: 16 }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.vw-por', el), { x: 80, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.1)
        .from($('.vw-name', el), { y: 50, opacity: 0, duration: 0.7 }, 0.2)
        .from($('.vw-en', el), { opacity: 0, duration: 0.5 }, 0.6)
        .from($$('.vw-life li', el), { x: -40, opacity: 0, stagger: 0.18, duration: 0.5 }, 0.7);
      const s1 = D.tl();
      s1.from($$('.vc', el), { y: 40, opacity: 0, stagger: 0.2, duration: 0.55 }, 0);
      hl(s1, $$('.vc .hl', el), 0.6, { stagger: 0.25 });
      const s2 = D.tl().from($('.vw-irony', el), { y: 30, opacity: 0, duration: 0.6 });
      hl(s2, $('.vw-irony .hl', el), 0.5);
      return [tl, s1, s2];
    },
    live(el, c) {
      let k = 0;
      const id = setInterval(() => {
        if (D.step < 1) return;
        c.st0.forEach((s, i) => s.classList.toggle('on', i === k % 6));
        const t = c.st0[k % 6], x = +t.getAttribute('cx');
        c.call.setAttribute('d', `M58 92Q${(58 + x) / 2} 50 ${x} 82`);
        const on = k % 2 === 0;
        c.st1.forEach((s) => s.classList.toggle('on', on));
        gsap.to(c.eyes, { opacity: on ? 0.9 : 0.25, duration: 0.3 });
        k++;
      }, 520);
      return () => { clearInterval(id); c.st0.forEach((s) => s.classList.remove('on')); c.st1.forEach((s) => s.classList.remove('on')); c.call.setAttribute('d', ''); };
    },
  });

  /* ═════════ 16 같은 무기 ═════════ */
  const TOWER = [430, 430, 430, 430, 430, 430];   // 높이는 모두 같다(크기·순위를 뜻하지 않게)
  D.define('arsenal', {
    build(el, c) {
      const svg = $('.ar-svg', el), abs = $$('.ab', el);
      const X0 = (i) => 300 + i * 250;
      S(svg, 'path', { class: 'gnd', d: 'M200 800H1860' });
      const slab = S(svg, 'rect', { class: 'slab', x: 260, y: 720, width: 1540, height: 80, rx: 6 });
      c.tw = TOWER.map((top, i) => {
        const g = S(svg, 'g'), x = X0(i);
        S(g, 'path', { class: 'tw', d: `M${x} 720V${top + 18}Q${x} ${top} ${x + 18} ${top}H${x + 182}Q${x + 200} ${top} ${x + 200} ${top + 18}V720Z` });
        for (let yy = top + 110; yy < 690; yy += 44) for (let xx = x + 26; xx < x + 180; xx += 52) S(g, 'rect', { class: 'win', x: xx, y: yy, width: 30, height: 24, rx: 2 });
        const beam = S(svg, 'path', { class: 'beam', pathLength: 1, d: `M${x + 100} ${top + 96}V722` });
        abs[i].style.left = (x + 5) + 'px'; abs[i].style.top = (top + 12) + 'px';
        return { g, beam };
      });
      c.on = (i) => {
        abs.forEach((a, k) => a.classList.toggle('on', k === i));
        slab.classList.toggle('on', i !== null);
        c.tw.forEach((t, k) => gsap.to(t.beam, { strokeDashoffset: k === i ? 0 : 1.02, duration: k === i ? 0.6 : 0.25, ease: 'power2.inOut' }));
        if (i !== null) D.sfx('tick');
      };
      abs.forEach((a, i) => { a.addEventListener('pointerenter', () => c.on(i)); a.addEventListener('focus', () => c.on(i)); a.addEventListener('pointerleave', () => c.on(null)); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ar-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(slab, { scaleX: 0, transformOrigin: '960px 760px', duration: 0.7, ease: 'power3.out' }, 0.3)
        .from($('.ar-base', el), { opacity: 0, y: 14, duration: 0.5 }, 0.8)
        .from(c.tw.map((t) => t.g), { scaleY: 0, svgOrigin: (i) => `${X0(i) + 100} 720`, stagger: 0.12, duration: 0.6, ease: 'back.out(1.4)' }, 0.8)
        .from(abs, { opacity: 0, y: 20, stagger: 0.12, duration: 0.4, clearProps: 'transform,opacity' }, 1.2)
        .from($('.ar-cap', el), { opacity: 0, x: 40, duration: 0.6 }, 1.6)
        .from($('.ar-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.2)
        .call(() => { c.tw.forEach((t, k) => gsap.fromTo(t.beam, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.5, delay: k * 0.08, yoyo: true, repeat: 1, repeatDelay: 0.5 })); }, null, 2.0);
      const s1 = D.tl().from($('.ar-end', el), { y: 30, opacity: 0, duration: 0.7 });
      hl(s1, $('.ar-end .hl', el), 0.5, { duration: 0.9 });
      return [tl, s1];
    },
    leave(el, c) { c.on(null); },
  });

  /* ═════════ 17 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '책도 “K-파운데이션 모델이 있고, 성공적으로 운용되면 좋다는 명제는 옳다”고 말합니다. 다만 6개월이면 세대가 바뀌는 분야이니, 한 번 만들고 끝이 아니라 지속적인 투자와 따라잡기가 함께 가야 합니다.',
        '저자의 생각과 가깝습니다. 오픈소스 모델의 어깨 위에 올라타 한국어 의료·법률·제조 AI를 만드는 쪽이 더 현실적인 기술 주권일 수 있다고 봅니다. 다만 K-방산처럼 오랜 시간과 다각화된 고민이 필요합니다.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 1.8 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.en-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i ? 6 : -6), opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      s1.from($('.en-hand', el), { opacity: 0, y: 14, duration: 0.6 }, 0.7)
        .from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 1.0);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
