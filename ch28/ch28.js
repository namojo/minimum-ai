/* 28장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  /** pathLength="1" 인 선을 펜으로 긋듯 */
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  /** 형광펜을 왼쪽에서 오른쪽으로 */
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  /** 카드를 톡 붙이듯 */
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  /** 끌기 손잡이(pointer capture) — 0..1 값을 돌려준다 */
  const dragger = (track, onMove) => {
    let on = false;
    const at = (e) => { const r = track.getBoundingClientRect(); onMove(D.clamp((e.clientX - r.left) / r.width, 0, 1)); };
    track.addEventListener('pointerdown', (e) => { on = true; track.setPointerCapture(e.pointerId); at(e); });
    track.addEventListener('pointermove', (e) => { if (on) at(e); });
    const up = () => { on = false; };
    track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
  };

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch28_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /* 연못: 30일째의 넓이를 1로 두면 d일째의 넓이는 2^(d−30) */
  ALG.FULL = 30;
  ALG.cover = (d) => Math.min(1, Math.pow(2, d - ALG.FULL));
  /** 퍼센트를 유효숫자 세 자리 남짓, 지수 표기 없이 */
  ALG.fmtPct = (p) => {
    if (p >= 100) return '100';
    let s;
    if (p >= 1) s = String(+p.toPrecision(4));
    else s = p.toFixed(Math.min(14, 2 - Math.floor(Math.log10(p))));
    if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s;
  };
  /** 연잎 자리: 타원 안에 엇갈린 격자로 놓고, 한 점에서 번져 나가는 순서로 정렬한다 */
  ALG.pads = (seed, cx, cy, rx, ry, sp) => {
    const r = ALG.rng(seed), out = [], sx = cx - rx * 0.42, sy = cy + ry * 0.12, ph = r() * 6.28;
    let row = 0;
    for (let y = cy - ry; y <= cy + ry; y += sp * 0.866, row++) {
      for (let x = cx - rx + (row % 2 ? sp / 2 : 0); x <= cx + rx; x += sp) {
        const px = x + (r() - 0.5) * sp * 0.5, py = y + (r() - 0.5) * sp * 0.5;
        if (((px - cx) / (rx - sp * 0.7)) ** 2 + ((py - cy) / (ry - sp * 0.7)) ** 2 > 1) continue;
        const dx = (px - sx) / rx, dy = (py - sy) / ry, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
        const k = d * (1 + 0.1 * Math.sin(2 * th + ph) + 0.07 * Math.sin(5 * th + ph * 2)) + r() * 0.05;
        out.push({ x: px, y: py, k, a: r() * 6.283, s: 0.85 + r() * 0.3, fl: r() < 0.05 });
      }
    }
    return out.sort((a, b) => a.k - b.k);
  };
  /** 넓이 f(0..1)만큼 칠할 연잎 수: 앞에서부터 floor(n), 마지막 한 장은 남은 비율만큼 */
  ALG.padCount = (f, n) => { const c = f * n; return { whole: Math.floor(c), part: c - Math.floor(c) }; };
  /* 눈대중(직선) 예측: 첫날부터 오늘까지 찬 만큼이 날마다 똑같이 늘어난다고 본다 */
  ALG.forecast = (N) => { const f = ALG.cover(N), full = N / f; return { f, full, lin: full - N, exp: ALG.FULL - N }; };
  /* 눈금 꼭대기 top(0..1)에서 곡선이 그 10%를 넘는 날 */
  ALG.kneeDay = (top, frac = 0.1) => ALG.FULL + Math.log2(frac * top);
  /* 틱택토(바둑 대신): 1 = 사람(×), 2 = 기계(○), 0 = 빈칸 */
  ALG.LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  /** 0: 진행 중, 1·2: 이긴 쪽, 3: 무승부 */
  ALG.winner = (b) => {
    for (const [a, c, d] of ALG.LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
    return b.includes(0) ? 0 : 3;
  };
  ALG.line = (b) => ALG.LINES.find(([a, c, d]) => b[a] && b[a] === b[c] && b[a] === b[d]) || null;
  /** 둘 차례인 p 의 점수(끝까지 읽는다). 빨리 이길수록, 늦게 질수록 좋다 */
  const negamax = (b, p, depth) => {
    const w = ALG.winner(b);
    if (w === 3) return 0;
    if (w) return w === p ? 10 - depth : depth - 10;
    let best = -Infinity;
    for (let i = 0; i < 9; i++) if (!b[i]) { b[i] = p; const s = -negamax(b, 3 - p, depth + 1); b[i] = 0; if (s > best) best = s; }
    return best;
  };
  /** 가장 좋은 수 전부(점수가 같은 수) */
  ALG.bestMoves = (b0, p) => {
    const b = b0.slice(); let best = -Infinity, list = [];
    for (let i = 0; i < 9; i++) if (!b[i]) {
      b[i] = p; const s = -negamax(b, 3 - p, 1); b[i] = 0;
      if (s > best) { best = s; list = [i]; } else if (s === best) list.push(i);
    }
    return { moves: list, score: best };
  };
  /** 입력 한 줄 해석: 칸 번호면 수, 아니면 기계가 이해하지 못한다 */
  ALG.parse = (s) => {
    const t = String(s).trim();
    if (/^[1-9]$/.test(t)) return { kind: 'move', i: +t - 1 };
    if (/^(다음 수|어디|힌트)/.test(t)) return { kind: 'hint' };
    if (/^(처음부터|새 판|다시)$/.test(t)) return { kind: 'reset' };
    return { kind: 'unknown', text: t };
  };
  /* 딥마인드 5단계 — 숙련 성인 100명(시연용으로 지어낸 실력 점수)과 비숙련 인간 한 명 */
  ALG.UNSKILLED = 24;
  ALG.people = (seed = 2028) => {
    const r = ALG.rng(seed), out = [];
    for (let k = 0; k < 98; k++) { const z = (r() + r() + r() + r() - 2) / 0.5774; out.push(Math.round(D.clamp(60 + 12 * z, 32, 84) * 10) / 10); }
    out.sort((a, b) => a - b);
    out.push(88, 94); // 꼭대기 두 사람(거장 칸이 보이도록 띄워 둔 시연용 값)
    return out;
  };
  ALG.LEVELS = [
    { k: 0, nm: '1단계 미만', en: '', def: '비숙련 인간에게도 못 미친다' },
    { k: 1, nm: '신흥', en: 'Emerging', def: '비숙련 인간 수준' },
    { k: 2, nm: '유능', en: 'Competent', def: '숙련 성인의 상위 50% 수준' },
    { k: 3, nm: '전문가', en: 'Expert', def: '숙련 성인의 상위 10% 수준' },
    { k: 4, nm: '거장', en: 'Virtuoso', def: '숙련 성인의 상위 1% 수준' },
    { k: 5, nm: '초인', en: 'Superhuman', def: '모든 인간을 능가하는 수준' },
  ];
  /** 점수 s 인 AI 가 이기는 숙련 성인 수와 단계 */
  ALG.level = (s, P) => {
    const n = P.filter((p) => p < s).length;
    const k = n >= P.length ? 5 : n >= 99 ? 4 : n >= 90 ? 3 : n >= 50 ? 2 : s >= ALG.UNSKILLED ? 1 : 0;
    return { n, k };
  };
  /* 천재들의 시간표(책 본문) — 2026년부터 한 줄에 놓은 개념도 */
  ALG.NOW = 2026;
  ALG.EXPERTS = [
    { nm: '제프리 힌튼', sub: '', say: '4년 이내', a: 2026, b: 2030 },
    { nm: '데미스 허사비스', sub: '구글 딥마인드', say: '3~5년 이내', a: 2029, b: 2031 },
    { nm: '레이 커즈와일', sub: '미래학자', say: '2029년을 콕 집어', a: 2029, b: 2029, pt: true },
    { nm: '샘 올트먼', sub: '', say: '이미 방법을 알아냈다 · 다음 목표는 초지능(ASI)', a: 2026, b: 2026, pt: true, asi: true },
    { nm: '로빈 리', sub: '바이두 CEO', say: '10년도 더 걸릴 것', a: 2036, b: 2045, open: true },
    { nm: '얀 르쿤', sub: '튜링상 수상자', say: '트랜스포머 구조의 벽을 넘지 못하는 한 요원', a: 2041, b: 2045, wall: true },
  ];
  ALG.agree = (y) => ALG.EXPERTS.filter((e) => y >= e.a && y <= e.b).map((e) => e.nm);
  /* 두 배 접기 격자: 32×32 = 1,024칸을 모턴(Z) 순서로 2^day 칸 칠한다 */
  ALG.morton = (x, y) => { let m = 0; for (let b = 0; b < 5; b++) m |= ((x >> b) & 1) << (2 * b) | ((y >> b) & 1) << (2 * b + 1); return m; };
  D.ch28 = ALG;
  if (typeof document === 'undefined' || !document.createElementNS) return; // node 검증용

  /* 연못 그리기(2·12번 공용) */
  const drawLake = (ctx, P, f, look, rip = []) => {
    const { width: W, height: H } = ctx.canvas;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(W / 2, H / 2, W / 2 - 18, H / 2 - 18, 0, 0, Math.PI * 2); ctx.fillStyle = look.water; ctx.fill();
    ctx.clip();
    ctx.strokeStyle = look.wave; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let k = 0; k < 9; k++) { const y = 70 + k * 58, x = 110 + ((k * 173) % 520); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 40, y - 8, x + 90, y); ctx.stroke(); }
    const R0 = look.r, { whole, part } = ALG.padCount(f, P.length);
    const pad = (p, sc) => {
      const R = R0 * p.s * sc; if (R < 0.4) return;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, R, p.a + 0.32, p.a - 0.32 + Math.PI * 2); ctx.closePath();
      ctx.fillStyle = look.pad; ctx.fill(); ctx.strokeStyle = look.line; ctx.lineWidth = 1.4; ctx.stroke();
    };
    for (let i = 0; i < whole; i++) pad(P[i], 1);
    if (whole < P.length && part > 0) pad(P[whole], Math.sqrt(part));
    for (let i = 0; i < whole; i++) if (P[i].fl) { ctx.beginPath(); ctx.arc(P[i].x, P[i].y, R0 * 0.46, 0, Math.PI * 2); ctx.fillStyle = look.flower; ctx.fill(); ctx.strokeStyle = look.fline; ctx.lineWidth = 1.6; ctx.stroke(); }
    rip.forEach((q) => { ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r, q.r * 0.38, 0, 0, Math.PI * 2); ctx.strokeStyle = look.rip; ctx.globalAlpha = Math.max(0, q.o); ctx.lineWidth = 2.5; ctx.stroke(); ctx.globalAlpha = 1; });
    ctx.restore();
  };

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .from($('.cv-agi', el), { x: -40, opacity: 0, duration: 0.5 }, 0.3)
        .add(D.typed($('.cv-title', el), { dur: 1.8 }), 0.5);
      pen(tl, $('.cv-ring path', el), 2.3, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.7)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.9);
      tap(tl, $('.cv-note', el), 3.2);
      return [tl];
    },
    live(el) {
      const svg = $('.cv-rip', el), img = $('.cv-print img', el), tws = [];
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      let last = 0, idle = performance.now();
      const drop = (x, y, big) => {
        for (let k = 0; k < (big ? 3 : 2); k++) {
          const e = S(svg, 'ellipse', { class: 'cv-r', cx: x, cy: y, rx: 4, ry: 1.5 });
          tws.push(gsap.fromTo(e, { attr: { rx: 4, ry: 1.5 }, opacity: 0.9 }, { attr: { rx: (big ? 120 : 70) + k * 26, ry: (big ? 40 : 24) + k * 9 }, opacity: 0, duration: 1.6 + k * 0.35, delay: k * 0.18, ease: 'power2.out', onComplete: () => e.remove() }));
        }
      };
      const tick = () => {
        qx((D.pointer.x - 960) * -0.015); qy((D.pointer.y - 540) * -0.015);
        const now = performance.now(), { x, y } = D.pointer;
        if (now - D.pointer.moved < 80 && now - last > 130 && x > 1000 && x < 1840 && y > 470 && y < 800) { last = now; idle = now; drop(x, y, false); }
        if (now - D.pointer.moved > 2500 && now - idle > 2600) { idle = now; drop(1460 + Math.random() * 280, 560 + Math.random() * 120, true); }
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); tws.forEach((t) => t.kill()); svg.innerHTML = ''; };
    },
  });

  /* ═════════ 02 하루에 두 배 ═════════ */
  D.define('pond', {
    build(el, c) {
      const cv = $('.pd-lake canvas', el), ctx = cv.getContext('2d'), strip = $('.pd-strip', el), dayB = $('.pd-day b', el), pctB = $('.pd-pct b', el),
        bar = $('.pd-bar i', el), say = $('.pd-say', el), msg = $('.pd-msg', el), hand = $('.pd-hand', el), playB = $('[data-act=play]', el);
      c.P = ALG.pads(28, 490, 300, 472, 282, 15);
      strip.innerHTML = Array.from({ length: 30 }, (_, i) => `<button class="pd-c" data-d="${i + 1}"><i></i><b class="mono">${i + 1}</b></button>`).join('') + '<span class="pd-guess">내 추측</span>';
      const cells = $$('.pd-c', strip), gTag = $('.pd-guess', strip);
      const look = () => ({ water: D.rgba('sky', 0.26), wave: D.rgba('ink', 0.18), pad: D.rgba('red', 0.82), line: D.rgba('ink', 0.55), flower: D.color('card'), fline: D.color('red'), rip: D.color('ink'), r: 10.5 });
      const SAY = (d) => (d <= 18 ? '잎이 보이지도 않습니다' : d <= 24 ? '여기저기 몇 장' : d === 28 ? '“겨우 4분의 1밖에 안 찼네”' : d === 29 ? '절반! 그리고 하룻밤 뒤 —' : d === 30 ? '호수 전체가 꽉' : '');
      c.render = () => {
        const dr = Math.max(1, Math.min(30, Math.round(c.day))), f = ALG.cover(c.day);
        drawLake(ctx, c.P, f, c.look);
        dayB.textContent = dr; pctB.textContent = ALG.fmtPct(ALG.cover(dr) * 100);
        bar.style.width = (ALG.cover(dr) * 100).toFixed(3) + '%';
        cells.forEach((b, i) => { b.classList.toggle('past', i + 1 <= dr); b.classList.toggle('cur', i + 1 === dr); $('i', b).style.height = Math.max(ALG.cover(i + 1) * 100, 0).toFixed(3) + '%'; });
        if (c.shown !== dr) {
          c.shown = dr; const s = SAY(dr);
          say.textContent = dr === 28 ? '사람들은 아직 여유롭습니다' : dr === 29 ? '이제 겨우 절반?' : dr === 30 ? '30일째' : '';
          hand.textContent = s; hand.classList.toggle('on', !!s);
          if (dr === 29) cells[28].classList.add('ans');
          if (dr === 29 && !c.told) { c.told = true; msg.innerHTML = c.guess ? (c.guess === 29 ? '<b>정답!</b> 놀랍게도 29일째입니다. 마지막 하룻밤에 나머지 절반이 찹니다.' : `내 추측은 <b>${c.guess}일째</b> — 그날 호수는 겨우 <b>${ALG.fmtPct(ALG.cover(c.guess) * 100)}%</b>. 놀랍게도 절반이 차는 날은 <b>29일째</b>입니다.`) : '놀랍게도 <b>29일째</b>입니다. 마지막 하룻밤에 나머지 절반이 찹니다.'; D.sfx('bell'); }
        }
      };
      c.stop = () => { if (c.anim) c.anim.kill(); c.anim = null; playB.textContent = '▶ 1일부터 하루씩'; };
      c.goto = (d, dur = 0.6) => { c.stop(); c.anim = gsap.to(c, { day: d, duration: dur, ease: 'power2.inOut', onUpdate: c.render }); };
      c.play = () => {
        c.stop(); c.day = 1; c.render();
        const tl = gsap.timeline({ onComplete() { c.anim = null; playB.textContent = '▶ 다시 처음부터'; } });
        for (let d = 1; d < 30; d++) tl.to(c, { day: d + 1, duration: d >= 27 ? 0.55 : 0.2, ease: 'power1.inOut', onUpdate: c.render }).to({}, { duration: d >= 27 ? 0.7 : 0.07 });
        c.anim = tl; playB.textContent = '❚❚ 넘기는 중';
      };
      c.reset = () => {
        c.stop(); c.guess = null; c.told = false; c.shown = 0; c.day = 1; c.look = look();
        cells.forEach((b) => b.classList.remove('ans', 'g')); gsap.set(gTag, { autoAlpha: 0 });
        msg.innerHTML = '아래 칸에서 <b>절반이 차는 날</b>이라고 생각하는 날을 먼저 눌러 보세요.';
        c.render();
      };
      strip.addEventListener('click', (e) => {
        const b = e.target.closest('.pd-c'); if (!b) return;
        const d = +b.dataset.d; D.sfx('tick');
        if (!c.guess) {
          c.guess = d; b.classList.add('g');
          gsap.set(gTag, { autoAlpha: 1, left: b.offsetLeft + b.offsetWidth / 2 });
          msg.innerHTML = `내 추측: <b>${d}일째</b>. 이제 ▶ 버튼으로 1일부터 하루씩 넘겨 보세요. 칸을 눌러 아무 날로나 건너뛸 수도 있습니다.`;
        }
        c.goto(d);
      });
      el.addEventListener('click', (e) => { if (e.target.closest('[data-act=play]')) { if (c.anim && playB.textContent.startsWith('❚')) c.stop(); else c.play(); } });
      c.look = look(); c.day = 1; c.render();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pd-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pd-lake', el), { opacity: 0, scale: 0.94, duration: 0.8 }, 0.3)
        .from($('.pd-read', el), { x: -40, opacity: 0, duration: 0.6 }, 0.6)
        .from(cells, { y: 30, opacity: 0, stagger: 0.025, duration: 0.35, clearProps: 'transform,opacity' }, 0.7)
        .from($('.pd-ctl', el), { y: 20, opacity: 0, duration: 0.5 }, 1.2)
        .from($('.pd-src', el), { opacity: 0, duration: 0.5 }, 1.4);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 03 겨우 4분의 1 ═════════ */
  D.define('ease', {
    build(el, c) {
      const svg = $('.es-chart', el), X = (d) => 80 + (d / 30) * 880, Y = (f) => 460 - f * 420;
      S(svg, 'path', { class: 'es-ax', d: `M80 30V460H970` });
      for (let d = 0; d <= 30; d += 5) { S(svg, 'path', { class: 'es-tk', d: `M${X(d)} 460v10` }); S(svg, 'text', { class: 'es-tx', x: X(d), y: 496, 'text-anchor': 'middle' }).textContent = d + '일'; }
      [[0, '0%'], [0.25, '25%'], [0.5, '50%'], [1, '100%']].forEach(([f, t]) => { S(svg, 'path', { class: 'es-gd', d: `M80 ${Y(f)}H960` }); S(svg, 'text', { class: 'es-tx', x: 68, y: Y(f) + 7, 'text-anchor': 'end' }).textContent = t; });
      let dd = ''; for (let d = 0; d <= 30.001; d += 0.25) dd += `${dd ? 'L' : 'M'}${X(d).toFixed(1)} ${Y(ALG.cover(d)).toFixed(1)}`;
      const curve = S(svg, 'path', { class: 'es-cv', d: dd, pathLength: 1 });
      const lin = S(svg, 'line', { class: 'es-ln', x1: X(0), y1: Y(0) });
      const vl = S(svg, 'line', { class: 'es-vl', y1: 30, y2: 460 });
      const dot = S(svg, 'circle', { class: 'es-dot', r: 12 });
      const linT = S(svg, 'text', { class: 'es-lt', x: 958, 'text-anchor': 'end' });
      S(svg, 'circle', { class: 'es-full', cx: X(30), cy: Y(1), r: 10 });
      S(svg, 'text', { class: 'es-ft', x: X(30) - 18, y: Y(1) - 18, 'text-anchor': 'end' }).textContent = '실제로는 30일째 가득';
      const knob = $('.es-knob', el), fill = $('.es-fill', el), track = $('.es-track', el);
      c.set = (N) => {
        N = D.clamp(Math.round(N), 1, 29); c.N = N;
        const F = ALG.forecast(N);
        gsap.set(knob, { left: ((N - 1) / 28) * 100 + '%' }); gsap.set(fill, { scaleX: (N - 1) / 28 });
        $('.es-today b', el).textContent = N; $('.es-cov', el).textContent = ALG.fmtPct(F.f * 100);
        const lb = $('.es-lin', el), lu = $('.es-lu', el);
        if (F.lin > 730) { lb.textContent = '약 ' + Math.round(F.lin / 365).toLocaleString('ko-KR'); lu.textContent = '년'; }
        else { lb.textContent = Math.round(F.lin).toLocaleString('ko-KR'); lu.textContent = '일'; }
        $('.es-exp', el).textContent = F.exp;
        // 직선: (0,0)에서 오늘 점을 지나 100%에 닿는 날 F.full. 그래프 오른쪽 끝에서 자른다
        const xe = Math.min(30, F.full), ye = F.f * (xe / N);
        lin.setAttribute('x2', X(xe)); lin.setAttribute('y2', Y(ye));
        vl.setAttribute('x1', X(N)); vl.setAttribute('x2', X(N));
        dot.setAttribute('cx', X(N)); dot.setAttribute('cy', Y(F.f));
        linT.setAttribute('y', Math.max(56, Math.min(400, Y(ye) - 16)));
        linT.textContent = F.full > 30 ? `→ 이 직선대로면 ${Math.round(F.full).toLocaleString('ko-KR')}일째에야 가득` : '';
        $('.es-card.lin', el).classList.toggle('far', F.lin > 30);
      };
      dragger(track, (t) => { c.user = true; c.set(1 + t * 28); });
      track.addEventListener('wheel', (e) => { e.preventDefault(); c.set(c.N - Math.sign(e.deltaY)); }, { passive: false });
      c.set(28);
      const o = { n: 20 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.es-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.es-ax, .es-tk, .es-tx, .es-gd', svg), { opacity: 0, duration: 0.5 }, 0.3);
      pen(tl, curve, 0.5, { duration: 1.2, ease: 'power2.in' });
      tl.from([lin, vl, dot, linT], { opacity: 0, duration: 0.4 }, 1.5)
        .from($$('.es-side > *', el), { x: 50, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.6)
        .to(o, { n: 28, duration: 1.6, ease: 'power2.inOut', onUpdate() { if (!c.user) c.set(o.n); } }, 1.4)
        .from($('.es-src', el), { opacity: 0, duration: 0.5 }, 1.8);
      const s1 = D.tl(); tap(s1, $('.es-kz', el), 0, { rotation: -4 }); hl(s1, $('.es-kz .hl', el), 0.4);
      s1.from($('.es-now', el), { y: 20, opacity: 0, duration: 0.5 }, 0.6); hl(s1, $('.es-now .hl', el), 1.0);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.user = !!atEnd; c.set(atEnd ? 28 : 20); },
  });

  /* ═════════ 04 좁은 인공지능 ═════════ */
  D.define('narrow', {
    build(el, c) {
      const svg = $('.nw-board', el), log = $('.nw-log', el), inp = $('.nw-in', el), score = { w: $('.s-w', el), d: $('.s-d', el), l: $('.s-l', el) };
      const CX = (i) => 80 + (i % 3) * 160, CY = (i) => 80 + Math.floor(i / 3) * 160;
      ['M160 18C164 160 156 320 162 462', 'M320 16C318 170 324 320 318 464', 'M18 162C170 158 320 166 462 160', 'M16 320C160 324 330 316 464 322'].forEach((d) => S(svg, 'path', { class: 'nw-g', d, pathLength: 1 }));
      c.cells = Array.from({ length: 9 }, (_, i) => {
        const g = S(svg, 'g', { class: 'nw-cell', 'data-i': i });
        S(g, 'rect', { x: CX(i) - 76, y: CY(i) - 76, width: 152, height: 152, rx: 10 });
        S(g, 'text', { class: 'nw-no', x: CX(i) - 58, y: CY(i) - 46 }).textContent = i + 1;
        return g;
      });
      const marks = S(svg, 'g'), hint = S(svg, 'circle', { class: 'nw-hint', r: 62, cx: -200, cy: -200 }), strike = S(svg, 'line', { class: 'nw-strike', pathLength: 1 });
      const put = (i, p) => {
        const x = CX(i), y = CY(i);
        if (p === 1) {
          const a = S(marks, 'path', { class: 'nw-x', d: `M${x - 44} ${y - 46}C${x - 10} ${y - 10} ${x + 14} ${y + 16} ${x + 46} ${y + 44}`, pathLength: 1 });
          const b = S(marks, 'path', { class: 'nw-x', d: `M${x + 44} ${y - 44}C${x + 10} ${y - 8} ${x - 16} ${y + 18} ${x - 44} ${y + 46}`, pathLength: 1 });
          gsap.fromTo(a, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.18, ease: 'none' }); gsap.fromTo(b, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.18, delay: 0.16, ease: 'none' });
        } else {
          const o = S(marks, 'path', { class: 'nw-o', d: `M${x + 2} ${y - 48}C${x + 52} ${y - 46} ${x + 52} ${y + 46} ${x} ${y + 48}S${x - 50} ${y - 40} ${x + 8} ${y - 46}`, pathLength: 1 });
          gsap.fromTo(o, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.35, ease: 'power1.inOut' });
        }
      };
      const say = (who, text, cls = '') => {
        const li = document.createElement('li'); li.className = who + (cls ? ' ' + cls : ''); li.innerHTML = `<i>${who === 'me' ? '>' : '○'}</i><span></span>`;
        $('span', li).textContent = text; log.appendChild(li);
        while (log.children.length > 6) log.removeChild(log.firstChild);
        gsap.from(li, { x: who === 'me' ? 30 : -30, opacity: 0, duration: 0.3 });
      };
      c.tally = { w: 0, d: 0, l: 0 };
      const tallyShow = () => { score.w.textContent = c.tally.w; score.d.textContent = c.tally.d; score.l.textContent = c.tally.l; };
      c.newGame = (quiet) => {
        if (c.dc) c.dc.kill(); c.dc = null;
        c.b = Array(9).fill(0); c.over = false; c.busy = false; marks.innerHTML = '';
        gsap.set(hint, { attr: { cx: -200, cy: -200 } }); gsap.set(strike, { opacity: 0 });
        c.cells.forEach((g) => g.classList.remove('taken'));
        if (!quiet) say('ai', '새 판. 당신(×)이 먼저 두세요.');
      };
      const finish = () => {
        const w = ALG.winner(c.b); if (!w) return false;
        c.over = true;
        if (w === 3) { c.tally.d++; say('ai', '무승부. 이 판에서 나를 이기는 수는 없습니다.', 'ok'); D.sfx('key'); }
        else if (w === 2) { c.tally.l++; say('ai', '내가 이겼습니다. 모든 수를 끝까지 읽었습니다.', 'ok'); D.sfx('thud'); }
        else { c.tally.w++; say('ai', '당신이 이겼습니다?!'); }
        const ln = ALG.line(c.b);
        if (ln) { const [a, , b] = ln; strike.setAttribute('x1', CX(a)); strike.setAttribute('y1', CY(a)); strike.setAttribute('x2', CX(b)); strike.setAttribute('y2', CY(b)); gsap.fromTo(strike, { opacity: 1, strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.4 }); }
        tallyShow(); return true;
      };
      c.move = (i) => {
        if (c.busy) return;
        if (c.over) { c.newGame(); return; }
        if (c.b[i]) { say('ai', `${i + 1}번 칸은 이미 찼습니다.`); return; }
        gsap.set(hint, { attr: { cx: -200, cy: -200 } });
        c.b[i] = 1; c.cells[i].classList.add('taken'); put(i, 1); D.sfx('key');
        if (finish()) return;
        c.busy = true;
        c.dc = gsap.delayedCall(0.45, () => {
          const { moves } = ALG.bestMoves(c.b, 2), j = moves[(Math.random() * moves.length) | 0];
          c.b[j] = 2; c.cells[j].classList.add('taken'); put(j, 2); D.sfx('tick'); c.busy = false;
          say('ai', `${j + 1}번 칸.`);
          finish();
        });
      };
      c.ask = (text) => {
        const q = ALG.parse(text); say('me', text || '(빈 입력)');
        if (q.kind === 'move') { c.move(q.i); return; }
        if (q.kind === 'reset') { c.newGame(); return; }
        if (q.kind === 'hint') {
          if (c.over || c.busy) { say('ai', '판이 끝났습니다. 칸을 누르면 새 판입니다.'); return; }
          const { moves } = ALG.bestMoves(c.b, 1), j = moves[0];
          gsap.fromTo(hint, { attr: { cx: CX(j), cy: CY(j), r: 90 }, opacity: 0 }, { attr: { r: 62 }, opacity: 1, duration: 0.4, ease: 'back.out(2)' });
          say('ai', `당신에게 가장 좋은 수는 ${j + 1}번 칸입니다.`, 'ok'); return;
        }
        say('ai', 'ERR · 칸 번호(1~9)가 아닙니다.', 'err');
        say('ai', '나는 이 판 말고는 아무것도 모릅니다.', 'err');
        D.sfx('thud');
        gsap.fromTo($('.nw-term', el), { x: -8 }, { x: 0, duration: 0.4, ease: 'elastic.out(1, 0.3)' });
        if (/점심/.test(text)) gsap.fromTo($('.nw-msg .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.6 });
      };
      svg.addEventListener('click', (e) => { const g = e.target.closest('.nw-cell'); if (g) c.move(+g.dataset.i); });
      $('.nw-form', el).addEventListener('submit', (e) => { e.preventDefault(); const t = inp.value; inp.value = ''; c.ask(t); });
      el.addEventListener('click', (e) => { const b = e.target.closest('.nw-chips [data-q]'); if (b) c.ask(b.dataset.q); });
      c.newGame(true);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.nw-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.nw-ill', el), { y: 60, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.3)
        .from($$('.nw-g', svg), { strokeDashoffset: 1.02, stagger: 0.12, duration: 0.45 }, 0.5)
        .from($('.nw-score', el), { opacity: 0, duration: 0.4 }, 1.0)
        .from($('.nw-term', el), { x: 60, opacity: 0, duration: 0.6 }, 0.7)
        .from($('.nw-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.3)
        .from([$('.nw-msg', el), $('.nw-src', el)], { opacity: 0, y: 16, stagger: 0.1, duration: 0.5 }, 1.2);
      hl(tl, $('.nw-msg .hl', el), 1.7);
      c.tallyShow = tallyShow;
      return [tl];
    },
    enter(el, c) { c.tally = { w: 0, d: 0, l: 0 }; c.tallyShow(); $('.nw-log', el).innerHTML = ''; c.newGame(false); },
    leave(el, c) { if (c.dc) c.dc.kill(); c.busy = false; $('.nw-in', el).blur(); },
    key(e, c) { if (/^[1-9]$/.test(e.key)) { c.ask(e.key); return true; } return false; },
  });

  /* ═════════ 05 범용 지능 ═════════ */
  const AX = ['바둑', '점심 메뉴', '낯선 문제', '대화', '글쓰기', '계획 세우기', '그림 보기', '새 규칙 배우기'];
  const SHAPE = { ani: [1, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05], agi: [0.84, 0.8, 0.78, 0.82, 0.8, 0.79, 0.81, 0.8] };
  D.define('general', {
    build(el, c) {
      const svg = $('.gn-map', el), CX = 320, CY = 272, R = 200;
      const pt = (k, v) => { const a = -Math.PI / 2 + (k / AX.length) * Math.PI * 2; return [CX + Math.cos(a) * R * v, CY + Math.sin(a) * R * v]; };
      AX.forEach((t, k) => {
        const [x, y] = pt(k, 1), [lx, ly] = pt(k, 1.2);
        S(svg, 'line', { class: 'gn-ax', x1: CX, y1: CY, x2: x, y2: y });
        S(svg, 'text', { class: 'gn-lb', x: lx, y: ly + 8, 'text-anchor': Math.abs(lx - CX) < 10 ? 'middle' : lx > CX ? 'start' : 'end' }).textContent = t;
      });
      const ring = AX.map((_, k) => pt(k, 0.8).join(' ')).join(' ');
      S(svg, 'polygon', { class: 'gn-human', points: ring });
      S(svg, 'text', { class: 'gn-ht', x: CX + 8, y: CY - R * 0.8 + 30 }).textContent = '인간 수준';
      const poly = S(svg, 'polygon', { class: 'gn-poly' });
      c.v = SHAPE.ani.slice();
      c.draw = () => poly.setAttribute('points', c.v.map((v, k) => pt(k, v).join(' ')).join(' '));
      c.morph = (k, dur = 0.8) => {
        $$('.gn-tabs .chip', el).forEach((b) => b.classList.toggle('on', b.dataset.k === k));
        gsap.to(c.v, { ...Object.fromEntries(SHAPE[k].map((v, i) => [i, v])), duration: dur, ease: 'back.out(1.4)', onUpdate: c.draw });
        svg.classList.toggle('agi', k === 'agi');
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.gn-tabs .chip'); if (b) { c.user = true; c.morph(b.dataset.k); D.sfx('flip'); } });
      c.draw();
      const tl = D.tl(); kick(tl, el);
      tl.add(D.typed($('.gn-title', el), { dur: 1.8 }), 0.1);
      tap(tl, $$('.gn-ex .note', el), 1.0, { stagger: 0.18, rotation: (i) => (i ? 5 : -5) });
      tl.from(svg, { opacity: 0, scale: 0.9, transformOrigin: '50% 50%', duration: 0.6 }, 0.7)
        .from([$('.gn-tabs', el), $('.gn-cap', el)], { opacity: 0, y: 16, stagger: 0.1, duration: 0.4 }, 1.1)
        .call(() => { if (!c.user) c.morph('agi', 1.0); }, null, 2.6);
      const s1 = D.tl();
      s1.from($('.gn-ill', el), { opacity: 0, x: -60, duration: 0.8, ease: 'power3.out' }, 0)
        .from($('.gn-not s', el), { opacity: 0, y: 20, duration: 0.45 }, 0.1)
        .from($('.gn-not p', el), { opacity: 0, y: 16, duration: 0.4 }, 0.5)
        .from($$('.gn-st span', el), { scale: 1.6, opacity: 0, rotation: (i) => [-6, 4, -3][i], stagger: 0.3, duration: 0.4, ease: 'power3.in' }, 0.8);
      const s2 = D.tl().from($('.gn-q', el), { y: 20, opacity: 0, duration: 0.6 });
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { c.user = false; gsap.killTweensOf(c.v); const k = atEnd ? 'agi' : 'ani'; SHAPE[k].forEach((v, i) => { c.v[i] = v; }); c.draw(); $$('.gn-tabs .chip', el).forEach((b) => b.classList.toggle('on', b.dataset.k === k)); $('.gn-map', el).classList.toggle('agi', !!atEnd); },
  });

  /* ═════════ 06 천재들의 시간표 ═════════ */
  D.define('clocks', {
    build(el, c) {
      const svg = $('.ck-svg', el), Y0 = 2026, Y1 = 2041, X = (y) => 360 + ((Math.min(y, Y1) - Y0) / (Y1 - Y0)) * 1300, AXY = 470;
      for (let y = Y0; y <= Y1; y++) {
        S(svg, 'path', { class: 'ck-tk' + (y % 5 === 0 || y === Y0 ? ' big' : ''), d: `M${X(y)} ${AXY}v${y % 5 === 0 || y === Y0 ? 14 : 8}` });
        /* 눈금은 책의 표현(‘4년 이내’ ‘3~5년 이내’ ‘10년도 더’)과 같은 단위인 ‘지금부터 몇 년 뒤’로 적는다 */
        if (y === Y0 || y % 2 === 0) S(svg, 'text', { class: 'ck-yt', x: X(y), y: AXY + 42, 'text-anchor': 'middle' }).textContent = y === Y0 ? '지금' : y === Y1 ? `${Y1 - Y0}년~` : `${y - Y0}년`;
      }
      S(svg, 'path', { class: 'ck-ax', d: `M${X(Y0)} ${AXY}H${X(Y1) + 20}` });
      c.rows = ALG.EXPERTS.map((e, k) => {
        const y = 30 + k * 70, g = S(svg, 'g', { class: 'ck-row' });
        S(g, 'path', { class: 'ck-ln', d: `M${X(Y0)} ${y}H${X(Y1)}` });
        S(g, 'text', { class: 'ck-nm', x: 0, y: y + (e.sub ? 4 : 10) }).textContent = e.nm;
        S(g, 'text', { class: 'ck-sb', x: 0, y: y + 30 }).textContent = e.sub;
        let tx;
        if (e.wall) {
          const wx = X(2040);
          for (let r = 0; r < 3; r++) for (let q = 0; q < 2; q++) S(g, 'rect', { class: 'ck-brick', x: wx - 20 + q * 20 + (r % 2 ? 10 : 0), y: y - 28 + r * 18, width: 20, height: 18 });
          tx = S(g, 'text', { class: 'ck-say', x: wx - 34, y: y + 8, 'text-anchor': 'end' });
        } else if (e.pt) {
          S(g, 'circle', { class: 'ck-pt', cx: X(e.a), cy: y, r: 13 });
          if (e.asi) S(g, 'path', { class: 'ck-asi', d: `M${X(e.a) + 20} ${y}H${X(e.a) + 140}M${X(e.a) + 126} ${y - 10}L${X(e.a) + 142} ${y}L${X(e.a) + 126} ${y + 10}` });
          tx = S(g, 'text', { class: 'ck-say', x: X(e.a) + (e.asi ? 158 : 26), y: y + 8 });
        } else {
          S(g, 'rect', { class: 'ck-bar', x: X(e.a), y: y - 14, width: Math.max(10, X(e.b) - X(e.a)) + (e.open ? 18 : 0), height: 28, rx: 14 });
          if (e.open) S(g, 'path', { class: 'ck-open', d: `M${X(Y1) + 22} ${y - 12}L${X(Y1) + 38} ${y}L${X(Y1) + 22} ${y + 12}` });
          tx = e.open ? S(g, 'text', { class: 'ck-say', x: X(e.a) - 16, y: y + 8, 'text-anchor': 'end' }) : S(g, 'text', { class: 'ck-say', x: X(e.b) + 22, y: y + 8 });
        }
        tx.textContent = e.say;
        return { g, e };
      });
      const mine = S(svg, 'g', { class: 'ck-me' });
      S(mine, 'line', { class: 'ck-mv', x1: 0, y1: 0, x2: 0, y2: AXY });
      S(mine, 'circle', { class: 'ck-mk', cx: 0, cy: AXY, r: 20 });
      const hit = S(svg, 'rect', { class: 'ck-hit', x: X(Y0) - 30, y: AXY - 40, width: X(Y1) - X(Y0) + 80, height: 90 });
      c.set = (yr) => {
        yr = D.clamp(Math.round(yr), Y0, Y1); c.yr = yr;
        gsap.set(mine, { x: X(yr) });
        $('.ck-mine p', el).innerHTML = yr === Y0 ? '<b class="mono ck-yr">지금</b>' : `<b class="mono ck-yr">${yr - Y0}${yr === Y1 ? '~' : ''}</b>년 뒤`;
        const ag = ALG.agree(yr);
        c.rows.forEach((r) => r.g.classList.toggle('on', ag.includes(r.e.nm)));
        $('.ck-agree', el).innerHTML = ag.length ? `이 시점과 겹치는 전망 — <b>${ag.join(' · ')}</b>` : '이 시점과 겹치는 전망은 <b>하나도 없습니다</b>';
      };
      let drag = false;
      const at = (e) => { const r = svg.getBoundingClientRect(), lx = ((e.clientX - r.left) / r.width) * 1700; c.user = true; c.set(Y0 + ((lx - 360) / 1300) * (Y1 - Y0)); };
      hit.addEventListener('pointerdown', (e) => { drag = true; hit.setPointerCapture(e.pointerId); at(e); D.sfx('tick'); });
      hit.addEventListener('pointermove', (e) => { if (drag) at(e); });
      hit.addEventListener('pointerup', () => { drag = false; });
      hit.addEventListener('pointercancel', () => { drag = false; });
      c.set(2032);
      const o = { y: 2026 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ck-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.ck-ax, .ck-tk, .ck-yt', svg), { opacity: 0, duration: 0.5 }, 0.3)
        .from(c.rows.map((r) => r.g), { opacity: 0, x: -40, stagger: 0.15, duration: 0.5 }, 0.5)
        .from(mine, { opacity: 0, duration: 0.4 }, 1.4)
        .from($('.ck-mine', el), { x: 60, opacity: 0, duration: 0.6 }, 0.9)
        .to(o, { y: 2032, duration: 1.4, ease: 'power2.inOut', onUpdate() { if (!c.user) c.set(o.y); } }, 1.5)
        .from($('.ck-src', el), { opacity: 0, duration: 0.5 }, 1.8);
      return [tl];
    },
    enter(el, c) { c.user = false; c.set(2026); },
  });

  /* ═════════ 07 언제가 아니라 어떻게 ═════════ */
  D.define('how', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.hw-lead', el), { y: 30, opacity: 0, duration: 0.6 }, 0.1)
        .from($$('.hw-y i', el), { scaleX: 0, transformOrigin: '0 50%', stagger: 0.25, duration: 0.35, ease: 'power2.in' }, 0.8)
        .from($('.hw-when', el), { y: 60, opacity: 0, duration: 0.7 }, 0.5);
      const s1 = D.tl();
      pen(s1, $$('.hw-when path', el), 0, { stagger: 0.18, duration: 0.45 });
      s1.from($('.hw-ar', el), { x: -40, opacity: 0, duration: 0.4 }, 0.6)
        .from($('.hw-how', el), { scale: 1.5, opacity: 0, duration: 0.5, ease: 'power3.in' }, 0.8)
        .call(() => D.sfx('thud'), null, 1.3)
        .from($('.hw-body', el), { y: 20, opacity: 0, duration: 0.5 }, 1.4);
      hl(s1, $$('.hw-body .hl', el), 1.8, { stagger: 0.3 });
      s1.from($('.hw-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.2);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { el.classList.toggle('off', !!atEnd); },
    step(n, c) { $('#how').classList.toggle('off', n >= 1); },
  });

  /* ═════════ 08 성적표 대신 ═════════ */
  D.define('report', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rp-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $('.rp-old', el), 0.4, { rotation: -3 });
      tl.from($$('.rp-l span', el), { opacity: 0, x: -30, stagger: 0.15, duration: 0.4 }, 0.7);
      pen(tl, $$('.rp-l path', el), 1.4, { stagger: 0.25, duration: 0.4 });
      tl.from($('.rp-fade', el), { opacity: 0, duration: 0.5 }, 2.2)
        .from($('.rp-new', el), { x: 80, opacity: 0, duration: 0.7, ease: 'power3.out' }, 2.2);
      hl(tl, $('.rp-new .hl', el), 3.0, { duration: 0.8 });
      const s1 = D.tl();
      s1.to([$('.rp-old', el), $('.rp-new', el)], { autoAlpha: 0, y: -30, duration: 0.4, stagger: 0.08 }, 0)
        .fromTo($('.rp-q', el), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.5 }, 0.3)
        .add(D.typed($('.rp-qt', el), { dur: 1.4 }), 0.4)
        .fromTo($('.rp-run', el), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 0.6);
      pen(s1, $('.rp-path', el), 0.7, { duration: 1.6, ease: 'power2.in' });
      s1.fromTo($$('.rp-stop', el), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, stagger: 0.4, duration: 0.45, ease: 'back.out(2)' }, 1.0);
      hl(s1, $$('.rp-stop .hl', el), 1.4, { stagger: 0.4 });
      s1.fromTo($('.rp-hand', el), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5 }, 2.6);
      return [tl, s1];
    },
  });

  /* ═════════ 09 무릎은 어디에 ═════════ */
  D.define('knee', {
    build(el, c) {
      const svg = $('.kn-chart', el), X = (d) => 110 + (d / 30) * 1020, Y = (v) => 490 - v * 450;
      S(svg, 'path', { class: 'kn-ax', d: 'M110 30V490H1140' });
      for (let d = 0; d <= 30; d += 5) { S(svg, 'path', { class: 'kn-tk', d: `M${X(d)} 490v10` }); S(svg, 'text', { class: 'kn-tx', x: X(d), y: 530, 'text-anchor': 'middle' }).textContent = d + '일'; }
      const yl = [0, 0.5, 1].map((v) => { S(svg, 'path', { class: 'kn-gd', d: `M110 ${Y(v)}H1130` }); return S(svg, 'text', { class: 'kn-tx', x: 98, y: Y(v) + 7, 'text-anchor': 'end' }); });
      const area = S(svg, 'path', { class: 'kn-area' }), curve = S(svg, 'path', { class: 'kn-cv' }), kl = S(svg, 'line', { class: 'kn-kl', y1: 30, y2: 490 });
      const kt = S(svg, 'text', { class: 'kn-kt', y: 420 });
      const knob = $('.kn-knob', el), track = $('.kn-track', el);
      c.set = (t) => {
        c.t = D.clamp(t, 0, 1); const top = Math.pow(10, -6 * c.t), kd = ALG.kneeDay(top);
        gsap.set(knob, { left: c.t * 100 + '%' });
        let d = '', a = '';
        for (let x = 0; x <= 30.0001; x += 0.1) {
          const v = Math.min(1.02, ALG.cover(x) / top), p = `${X(x).toFixed(1)} ${Y(v).toFixed(1)}`;
          d += (d ? 'L' : 'M') + p; if (x >= kd) a += (a ? 'L' : 'M') + p;
          if (v >= 1.02) break;
        }
        curve.setAttribute('d', d);
        const kx = X(Math.max(0, kd)), lastX = X(Math.min(30, ALG.FULL + Math.log2(1.02 * top)));
        area.setAttribute('d', a ? `${a}L${lastX.toFixed(1)} 490L${kx.toFixed(1)} 490Z` : '');
        kl.setAttribute('x1', kx); kl.setAttribute('x2', kx);
        kt.setAttribute('x', kx - 10); kt.setAttribute('text-anchor', 'end'); kt.textContent = '‘갑자기’ →';
        yl[0].textContent = '0'; yl[1].textContent = ALG.fmtPct(top * 50) + '%'; yl[2].textContent = ALG.fmtPct(top * 100) + '%';
        $('.kn-top', el).textContent = ALG.fmtPct(top * 100) + '%';
        $('.kn-day', el).textContent = kd.toFixed(1);
      };
      dragger(track, (t) => { c.user = true; c.set(t); });
      el.addEventListener('click', (e) => { const b = e.target.closest('.kn-b'); if (b) { c.user = true; const n = Math.round(c.t * 6) + +b.dataset.z; c.tw = gsap.to(c, { t: D.clamp(n, 0, 6) / 6, duration: 0.5, ease: 'power2.inOut', onUpdate: () => c.set(c.t) }); D.sfx('tick'); } });
      c.set(0);
      const o = { t: 0 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.kn-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.kn-ax, .kn-tk, .kn-tx, .kn-gd', svg), { opacity: 0, duration: 0.5 }, 0.3)
        .from([curve, area, kl, kt], { opacity: 0, duration: 0.6 }, 0.6)
        .from($$('.kn-side > *', el), { x: 50, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.6)
        .to(o, { t: 1 / 3, duration: 2.0, ease: 'power2.inOut', onUpdate() { if (!c.user) c.set(o.t); } }, 1.6)
        .from($('.kn-src', el), { opacity: 0, duration: 0.5 }, 1.4);
      hl(tl, $('.kn-msg .hl', el), 2.2);
      const s1 = D.tl(); tap(s1, $('.kn-f.f0', el), 0, { rotation: -4 }); tap(s1, $('.kn-f.f1', el), 0.3, { rotation: 4 }); hl(s1, $$('.kn-f .hl', el), 0.7, { stagger: 0.3 });
      return [tl, s1];
    },
    enter(el, c) { c.user = false; if (c.tw) c.tw.kill(); c.set(0); },
    leave(el, c) { if (c.tw) c.tw.kill(); },
  });

  /* ═════════ 10 다섯 단계 ═════════ */
  D.define('levels', {
    build(el, c) {
      const svg = $('.lv-svg', el), P = ALG.people(), X = (s) => 60 + (s / 110) * 1600, AXY = 310;
      c.P = P;
      const bounds = [0, ALG.UNSKILLED, P[49], P[89], P[98], P[99], 110];
      c.zones = bounds.slice(0, -1).map((b, k) => {
        const x0 = X(b), x1 = X(bounds[k + 1]), g = S(svg, 'g', { class: 'lv-z z' + k });
        S(g, 'rect', { x: x0, y: 0, width: x1 - x0, height: 42 });
        S(g, 'rect', { class: 'lv-col', x: x0, y: 42, width: x1 - x0, height: AXY - 42 });
        const t = S(g, 'text', { x: (x0 + x1) / 2, y: 31, 'text-anchor': 'middle' }); t.textContent = k ? String(k) : '–';
        return g;
      });
      S(svg, 'path', { class: 'lv-ax', d: `M${X(0)} ${AXY}H${X(110)}` });
      [0, 20, 40, 60, 80, 100].forEach((s) => { S(svg, 'path', { class: 'lv-tk', d: `M${X(s)} ${AXY}v10` }); S(svg, 'text', { class: 'lv-tx', x: X(s), y: AXY + 38, 'text-anchor': 'middle' }).textContent = s; });
      S(svg, 'text', { class: 'lv-tx', x: X(110), y: AXY + 38, 'text-anchor': 'end' }).textContent = '실력 점수 →';
      // 사람들: 겹치지 않게 아래에서부터 쌓는다
      const rows = [];
      c.dots = P.map((s) => {
        const x = X(s); let r = 0; while (rows[r] !== undefined && x - rows[r] < 23) r++; rows[r] = x;
        return S(svg, 'circle', { class: 'lv-p', cx: x, cy: AXY - 16 - r * 23, r: 10 });
      });
      const un = S(svg, 'g', { class: 'lv-un' });
      S(un, 'path', { d: `M${X(ALG.UNSKILLED)} ${AXY - 12}v-46` }); S(un, 'circle', { cx: X(ALG.UNSKILLED), cy: AXY - 70, r: 12 });
      S(un, 'text', { x: X(ALG.UNSKILLED), y: AXY - 96, 'text-anchor': 'middle' }).textContent = '비숙련 인간';
      const ai = S(svg, 'g', { class: 'lv-ai' });
      S(ai, 'line', { class: 'lv-stem', x1: 0, y1: 82, x2: 0, y2: AXY });
      S(ai, 'circle', { cx: 0, cy: 82, r: 31 });
      S(ai, 'text', { x: 0, y: 92, 'text-anchor': 'middle' }).textContent = 'AI';
      const hit = S(svg, 'rect', { class: 'lv-hit', x: 0, y: 30, width: 1700, height: AXY + 20 });
      c.set = (s) => {
        s = D.clamp(s, 2, 108); c.s = s;
        gsap.set(ai, { x: X(s) });
        const L = ALG.level(s, P), lv = ALG.LEVELS[L.k];
        c.dots.forEach((d, i) => d.classList.toggle('beat', P[i] < s));
        c.zones.forEach((z, k) => z.classList.toggle('on', k === L.k));
        $('.lv-n', el).textContent = L.n; $('.lv-k', el).textContent = L.k || '0';
        $('.lv-nm', el).textContent = L.k ? `단계 · ${lv.nm} ${lv.en}` : '— 1단계 미만';
        $('.lv-def', el).textContent = lv.def;
        if (L.k !== c.k) { if (c.k !== undefined && c.user) D.sfx('tick'); c.k = L.k; }
      };
      let drag = false;
      const at = (e) => { const r = svg.getBoundingClientRect(), lx = ((e.clientX - r.left) / r.width) * 1700; c.user = true; c.set(((lx - 60) / 1600) * 110); };
      hit.addEventListener('pointerdown', (e) => { drag = true; hit.setPointerCapture(e.pointerId); at(e); });
      hit.addEventListener('pointermove', (e) => { if (drag) at(e); });
      hit.addEventListener('pointerup', () => { drag = false; });
      hit.addEventListener('pointercancel', () => { drag = false; });
      c.set(64);
      const o = { s: 12 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.lv-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(c.zones, { opacity: 0, stagger: 0.08, duration: 0.4 }, 0.3)
        .from($$('.lv-ax, .lv-tk, .lv-tx', svg), { opacity: 0, duration: 0.4 }, 0.3)
        .from(c.dots, { attr: { r: 0 }, stagger: { each: 0.008, from: 'random' }, duration: 0.3, ease: 'back.out(3)' }, 0.5)
        .from(un, { opacity: 0, y: 20, duration: 0.4 }, 1.0)
        .from(ai, { opacity: 0, duration: 0.4 }, 1.2)
        .from($('.lv-read', el), { x: 60, opacity: 0, duration: 0.6 }, 0.8)
        .to(o, { s: 64, duration: 1.8, ease: 'power2.inOut', onUpdate() { if (!c.user) c.set(o.s); } }, 1.3)
        .from($('.lv-src', el), { opacity: 0, duration: 0.5 }, 1.8);
      const s1 = D.tl(); tap(s1, $('.lv-now', el), 0, { rotation: -2 }); hl(s1, $$('.lv-now .hl', el), 0.4, { stagger: 0.3 });
      s1.from($$('.lv-blur span', el), { opacity: 0, scale: 0.7, stagger: 0.15, duration: 0.4, ease: 'back.out(2)' }, 0.9)
        .from($('.lv-blur p', el), { opacity: 0, y: 14, duration: 0.4 }, 1.4);
      hl(s1, $('.lv-blur .hl', el), 1.7);
      return [tl, s1];
    },
    enter(el, c) { c.user = false; c.k = undefined; c.set(12); },
  });

  /* ═════════ 11 지능의 가격 ═════════ */
  D.define('price', {
    build(el, c) {
      const knob = $('.pr-knob', el), fill = $('.pr-fill', el), track = $('.pr-track', el), items = [$$('.c0 .pi', el), $$('.c1 .pi', el)], door = $('.pr-door', el), end = $('.pr-end', el);
      c.shown = -1;
      c.set = (p) => {
        c.p = D.clamp(p, 0, 1); const g = 1 - c.p;
        gsap.set(knob, { left: g * 100 + '%' }); gsap.set(fill, { scaleX: g });
        const n = Math.min(4, Math.floor(g * 5 + 1e-9));
        if (n !== c.shown) {
          items.forEach((col) => col.forEach((li, i) => { const on = i < n; if (on !== li.classList.contains('on')) { li.classList.toggle('on', on); if (on) { gsap.fromTo(li, { x: col === items[0] ? -30 : 30 }, { x: 0, duration: 0.4, ease: 'back.out(2)' }); const h = $$('.hl', li); if (h.length) gsap.fromTo(h, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6 }); } } }));
          if (n > c.shown && c.shown >= 0) D.sfx('tick');
          c.shown = n;
        }
        gsap.set(door, { clipPath: `inset(0% ${(c.p * 34).toFixed(1)}% 0% ${(c.p * 34).toFixed(1)}%)` });
        const done = c.p <= 0.02;
        if (done !== c.done) { c.done = done; gsap.to([end, $('.pr-alt', el)], { autoAlpha: done ? 1 : 0, y: done ? 0 : 20, duration: 0.45, stagger: 0.12 }); if (done) { D.sfx('bell'); gsap.fromTo($$('.pr-end .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.8, delay: 0.3 }); } }
      };
      dragger(track, (t) => { if (c.tw) c.tw.kill(); c.set(1 - t); });
      gsap.set([end, $('.pr-alt', el)], { autoAlpha: 0, y: 20 }); c.done = false;
      c.set(1);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pr-air', el), { opacity: 0, y: 20, duration: 0.5 }, 0.5)
        .from($('.pr-meter', el), { opacity: 0, x: 60, duration: 0.6 }, 0.7)
        .from($$('.pr-col h3', el), { opacity: 0, y: 20, stagger: 0.12, duration: 0.45 }, 1.0)
        .from(door, { opacity: 0, duration: 0.6 }, 1.0)
        .from($('.pr-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.4);
      hl(tl, $('.pr-air .hl', el), 1.1);
      const s1 = D.tl().to({}, { duration: 0.1 });
      c.slide = (to, dur) => { if (c.tw) c.tw.kill(); const o = { p: c.p }; c.tw = gsap.to(o, { p: to, duration: dur, ease: 'power1.inOut', onUpdate: () => c.set(o.p) }); };
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { if (c.tw) c.tw.kill(); c.set(atEnd ? 0 : 1); },
    step(n, c) { c.slide(n ? 0 : 1, n ? 3.2 : 0.8); },
    leave(el, c) { if (c.tw) c.tw.kill(); },
  });

  /* ═════════ 12 29일째 밤 ═════════ */
  D.define('night', {
    build(el, c) {
      const cv = $('.nt-lake canvas', el), ctx = cv.getContext('2d'), btn = $('[data-act=dawn]', el), clock = $('.nt-clock', el);
      c.P = ALG.pads(29, 550, 320, 532, 302, 16);
      c.rip = [];
      c.day = 29;
      c.look = () => ({ water: D.rgba('sky', 0.2), wave: D.rgba('sky', 0.35), pad: D.color('lamp'), line: D.color('night'), flower: D.color('red'), fline: D.color('lamp'), rip: D.color('lamp'), r: 11.5 });
      c.draw = () => { drawLake(ctx, c.P, ALG.cover(c.day), c.lk, c.rip); };
      c.show = () => { const d = Math.round(c.day); $('b', clock).textContent = d; $('span', clock).textContent = ALG.fmtPct(ALG.cover(c.day) * 100).replace(/(\.\d).*/, '$1') + '%'; };
      c.reset = () => { if (c.tw) c.tw.kill(); c.day = 29; c.lk = c.look(); btn.textContent = '밤이 지나면 ▶'; c.show(); c.draw(); };
      el.addEventListener('click', (e) => {
        if (!e.target.closest('[data-act=dawn]')) return;
        if (c.tw) c.tw.kill();
        if (c.day >= 29.99) { c.tw = gsap.to(c, { day: 29, duration: 0.8, ease: 'power2.inOut', onUpdate: c.show, onComplete() { btn.textContent = '밤이 지나면 ▶'; } }); D.sfx('flip'); }
        else { c.tw = gsap.to(c, { day: 30, duration: 2.6, ease: 'power1.inOut', onUpdate: c.show, onComplete() { btn.textContent = '다시 29일째 밤으로'; D.sfx('bell'); } }); }
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.nt-lake', el), { opacity: 0, scale: 0.96, duration: 1.0 }, 0.1)
        .from($('.nt-lead', el), { y: 30, opacity: 0, duration: 0.7 }, 0.4)
        .from($('.nt-ctl', el), { y: 20, opacity: 0, duration: 0.5 }, 0.9);
      const s1 = D.tl();
      s1.from($('.nt-race small', el), { opacity: 0, duration: 0.4 }, 0)
        .from($$('.nt-race b', el), { y: 20, opacity: 0, stagger: 0.12, duration: 0.4, ease: 'back.out(2)' }, 0.1)
        .from($('.nt-race > span', el), { opacity: 0, y: 14, duration: 0.5 }, 0.6)
        .from($('.nt-quiet', el), { opacity: 0, y: 14, duration: 0.6 }, 1.0);
      const s2 = D.tl().from($('.nt-ask', el), { opacity: 0, y: 40, duration: 0.9, ease: 'power3.out' });
      return [tl, s1, s2];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.tw) c.tw.kill(); },
    live(el, c) {
      const cv = $('.nt-lake canvas', el), box = $('.nt-lake', el);
      let last = 0, idle = performance.now();
      const tick = () => {
        const now = performance.now(), x = (D.pointer.x - box.offsetLeft) * (cv.width / box.offsetWidth), y = (D.pointer.y - box.offsetTop) * (cv.width / box.offsetWidth);
        if (now - D.pointer.moved < 80 && now - last > 140 && x > 0 && x < cv.width && y > 0 && y < cv.height) { last = now; idle = now; c.rip.push({ x, y, r: 4, o: 0.9 }); }
        if (now - idle > 2200) { idle = now; c.rip.push({ x: 300 + Math.random() * 500, y: 200 + Math.random() * 260, r: 4, o: 0.7 }); }
        c.rip.forEach((q) => { q.r += 1.1; q.o -= 0.011; });
        c.rip = c.rip.filter((q) => q.o > 0);
        c.draw();
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.rip = []; };
    },
  });

  /* ═════════ 13 1일 1AI · 특이점 ═════════ */
  D.define('singular', {
    build(el, c) {
      const svg = $('.sg-fold', el), N = 32, CS = 9.2, cells = [];
      const g = S(svg, 'g', { class: 'sg-grid' });
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) cells[ALG.morton(x, y)] = S(g, 'rect', { x: 4 + x * CS, y: 4 + y * CS, width: CS - 1.4, height: CS - 1.4 });
      S(svg, 'rect', { class: 'sg-frame', x: 2, y: 2, width: N * CS + 3, height: N * CS + 3 });
      const t1 = S(svg, 'text', { class: 'sg-d', x: 360, y: 92 }), t2 = S(svg, 'text', { class: 'sg-n', x: 360, y: 168 }), t3 = S(svg, 'text', { class: 'sg-s', x: 360, y: 214 });
      const btn = S(svg, 'g', { class: 'sg-btn' });
      S(btn, 'rect', { x: 360, y: 236, width: 230, height: 56, rx: 6 }); const bt = S(btn, 'text', { x: 475, y: 272, 'text-anchor': 'middle' });
      c.set = (d, anim) => {
        c.d = D.clamp(d, 0, 10); const n = 2 ** c.d;
        cells.forEach((r, i) => { const on = i < n; if (on !== r.classList.contains('on')) { r.classList.toggle('on', on); if (on && anim) gsap.fromTo(r, { opacity: 0 }, { opacity: 1, duration: 0.25, delay: Math.min(0.5, ((i - n / 2) / n) * 0.5) }); } });
        t1.textContent = `${c.d}일째`; t2.textContent = n.toLocaleString('ko-KR') + '칸'; t3.textContent = `1,024칸 중 ${ALG.fmtPct((n / 1024) * 100)}%`;
        bt.textContent = c.d >= 10 ? '처음부터' : '하루 더 →';
      };
      svg.addEventListener('click', () => { c.set(c.d >= 10 ? 0 : c.d + 1, true); D.sfx(c.d === 10 ? 'bell' : 'tick'); });
      c.set(0);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sg-por', el), { scale: 0.7, rotation: -6, opacity: 0, duration: 0.6, ease: 'back.out(2)', clearProps: 'transform' }, 0.1)
        .from($$('.sg-who p', el), { x: -30, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.4)
        .from($('.sg-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.7)
        .from($('.sg-def', el), { y: 20, opacity: 0, duration: 0.5 }, 1.0)
        .from([svg, $('.sg-fcap', el)], { opacity: 0, x: 40, stagger: 0.1, duration: 0.6 }, 1.0);
      hl(tl, $$('.sg-who .hl, .sg-def .hl', el), 1.4, { stagger: 0.3 });
      const s1 = D.tl(); tap(s1, $$('.sg-pair .note', el), 0, { stagger: 0.18 });
      s1.from($('.sg-end', el), { y: 20, opacity: 0, duration: 0.5 }, 0.5); hl(s1, $('.sg-end .hl', el), 0.9);
      return [tl, s1];
    },
    enter(el, c) { c.set(0); },
  });

  /* ═════════ 14 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        'AI를 대체해야 할 경쟁자로 볼 것인지, 내 능력을 넓혀 줄 파트너로 볼 것인지는 결국 우리 각자의 선택입니다. 다만 책은 이렇게 말합니다. “AI가 인간을 대체하지는 않겠지만, AI를 자유자재로 다루는 인간이 그렇지 못한 인간을 대체할 것이라는 말은 이미 현실이 되어가고 있습니다.”',
        '내 능력을 수십 배로 확장시켜 주는 파트너. 올트먼의 표현처럼 AGI는 인간을 대체하는 것이 아니라, “인간의 의지를 증폭시키는 가장 강력한 도구”로서 가능성의 천장을 우주 밖으로 밀어올리는 무언가가 될 수도 있습니다.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 2.0 }); D.sfx('key');
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.en-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i ? 6 : -6), opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      hl(s1, $$('.recap .hl', el), 0.6, { stagger: 0.2 });
      s1.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.8);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
