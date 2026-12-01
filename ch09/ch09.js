/* 9장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const H = (p, tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  /** pathLength="1" 인 선을 펜으로 긋듯 */
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  /** 형광펜을 왼쪽에서 오른쪽으로 */
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  /** 카드를 톡 붙이듯 */
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fx = (v, n = 2) => v.toFixed(n);
  /** 받침에 따라 조사 고르기 */
  const jong = (w) => { const k = w.charCodeAt(w.length - 1) - 0xac00; return k >= 0 && k <= 11171 ? k % 28 : 0; };
  const ro = (w) => (jong(w) && jong(w) !== 8 ? '으로' : '로');
  const ga = (w) => (jong(w) ? '이' : '가');

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch09_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* 02 컴퓨터가 저장하는 문장: 글자마다 UTF-8 바이트 → 8자리 비트 */
  ALG.bits = (s) => { const enc = new TextEncoder(); return [...s].map((ch) => ({ ch, bytes: [...enc.encode(ch)].map((b) => b.toString(2).padStart(8, '0')) })); };

  /* 05 고유번호: 번호의 차이는 의미와 상관이 없다 */
  ALG.IDW = ['사과', '바나나', '자동차', '냉장고', '왕', '왕비'];
  ALG.shuffle = (r) => { const a = [1, 2, 3, 4, 5, 6]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  ALG.gap = (ids, a, b) => Math.abs(ids[ALG.IDW.indexOf(a)] - ids[ALG.IDW.indexOf(b)]);

  /* 06 이웃 목록 → 좌표: 겹치는 이웃의 비율(코사인)로 목표 거리를 정하고, 점들이 그 거리에 맞게 스스로 자리를 잡는다(스트레스 최소화) */
  ALG.NBW = ['왕', '왕비', '냉장고', '사과', '바나나', '자동차'];
  ALG.NB0 = { 왕: ['궁궐', '왕관', '권력'], 왕비: ['궁궐', '왕관', '우아함'], 냉장고: ['부엌', '전기', '차가움'], 사과: ['과일', '빨강', '단맛'], 바나나: ['과일', '노랑', '단맛'], 자동차: ['도로', '전기', '바퀴'] };
  ALG.POOL = ['궁궐', '왕관', '권력', '우아함', '과일', '빨강', '노랑', '단맛', '부엌', '차가움', '전기', '도로', '바퀴'];
  ALG.copyNb = () => Object.fromEntries(Object.entries(ALG.NB0).map(([k, v]) => [k, [...v]]));
  ALG.shared = (A, B) => A.filter((x) => B.includes(x)).length;
  ALG.sim = (A, B) => (A.length && B.length ? ALG.shared(A, B) / Math.sqrt(A.length * B.length) : 0);
  ALG.MIN = 0.14;
  ALG.targets = (L) => ALG.NBW.map((a) => ALG.NBW.map((b) => (a === b ? 0 : Math.max(ALG.MIN, 1 - ALG.sim(L[a], L[b])))));
  ALG.PW = 900; ALG.PH = 560; ALG.SC = 430;
  ALG.initPos = () => ALG.NBW.map((_, i) => { const t = (i / ALG.NBW.length) * Math.PI * 2 + 0.5; return [ALG.PW / 2 + Math.cos(t) * 220, ALG.PH / 2 + Math.sin(t) * 170]; });
  ALG.relax = (P, T, it = 1, lr = 0.06) => {
    const n = P.length;
    for (let k = 0; k < it; k++) {
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        // 가까워야 할 쌍일수록 더 크게 듣는다(가까운 이웃이 뭉개지지 않게)
        const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], d = Math.hypot(dx, dy) || 1e-3, w = clamp(0.5 / T[i][j], 0.5, 2.5), g = (lr * w * (d - ALG.SC * T[i][j])) / d;
        P[i][0] -= g * dx; P[i][1] -= g * dy; P[j][0] += g * dx; P[j][1] += g * dy;
      }
      let cx = 0, cy = 0; P.forEach((p) => { cx += p[0]; cy += p[1]; }); cx /= n; cy /= n;
      P.forEach((p) => { p[0] = clamp(p[0] + (ALG.PW / 2 - cx) * 0.2, 70, ALG.PW - 70); p[1] = clamp(p[1] + (ALG.PH / 2 - cy) * 0.2, 56, ALG.PH - 56); });
    }
    return P;
  };
  ALG.dist = (P, a, b) => { const i = ALG.NBW.indexOf(a), j = ALG.NBW.indexOf(b); return Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); };

  /* 07 벡터 연산: A − B + C 의 좌표에서 가장 가까운 낱말(입력 셋은 뺀다). 좌표는 시연용 2차원 지도 */
  ALG.AMAP = {
    남자: [1.0, 1.2], 여자: [2.6, 1.6], 왕: [1.4, 3.6], 왕비: [3.0, 4.0],
    프랑스: [4.4, 0.9], 파리: [5.0, 2.5], 일본: [6.2, 1.1], 도쿄: [6.8, 2.7],
    좋음: [7.6, 3.9], 좋다: [8.2, 5.1], 나쁨: [9.0, 3.7], 나쁘다: [9.6, 4.9],
    사과: [4.1, 4.8], 바나나: [5.3, 5.3], 냉장고: [6.4, 4.4],
  };
  ALG.PRE = [['왕', '남자', '여자', '왕비'], ['파리', '프랑스', '일본', '도쿄'], ['좋다', '좋음', '나쁨', '나쁘다']];
  ALG.analogy = (a, b, c) => {
    const A = ALG.AMAP[a], B = ALG.AMAP[b], C = ALG.AMAP[c], t = [A[0] - B[0] + C[0], A[1] - B[1] + C[1]];
    let w = null, d = Infinity;
    for (const k in ALG.AMAP) { if (k === a || k === b || k === c) continue; const p = ALG.AMAP[k], e = Math.hypot(p[0] - t[0], p[1] - t[1]); if (e < d) { d = e; w = k; } }
    return { t, w, d };
  };

  /* 08 차원 = 질문 하나. 앞의 k개 질문의 답이 모두 같은 카드끼리는 구분되지 않는다 */
  ALG.QS = [['식물성인가?', 1], ['스마트폰인가?', 1], ['어떤 맛이 나는가?', 1], ['잘못을 인정하는 말인가?', 0]];
  ALG.CARDS = [
    ['과일 사과', ['예', '아니오', '단맛', '아니오']],
    ['청사과', ['예', '아니오', '신맛', '아니오']],
    ['아담의 사과', ['예', '아니오', '알 수 없음', '아니오']],
    ['스마트폰 기업', ['아니오', '예', '없음', '아니오']],
    ['사과(미안함)', ['아니오', '아니오', '없음', '예']],
    ['용서', ['아니오', '아니오', '없음', '아니오']],
  ];
  ALG.groups = (k) => { const m = new Map(); ALG.CARDS.forEach(([, v], i) => { const key = v.slice(0, k).join('·'); if (!m.has(key)) m.set(key, []); m.get(key).push(i); }); return [...m.values()]; };
  ALG.clash = (k) => ALG.groups(k).reduce((s, g) => s + (g.length * (g.length - 1)) / 2, 0);

  /* 09 '사과'의 1,536개 숫자(시연용 무작위) */
  ALG.vec = (n, seed) => { const r = ALG.rng(seed), v = []; for (let i = 0; i < n; i++) { const g = Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); v.push(clamp(g * 0.33, -1, 1)); } return v; };

  /* 10 벡터 DB: 설명 → 특징 벡터 → 코사인 유사도 순위. 전통 DB는 이름 글자가 그대로 들어 있어야 찾는다 */
  ALG.DIMS = ['빨강', '아삭함', '과일', '뉴턴', '면', '차가움', '식초', '겨자', '노랑', '달콤', '전기', '왕실', '바퀴'];
  ALG.ITEMS = [
    ['사과', [170, 150], { 빨강: 1, 아삭함: 1, 과일: 1, 뉴턴: 1, 달콤: 0.5 }],
    ['바나나', [300, 236], { 과일: 1, 노랑: 1, 달콤: 1 }],
    ['냉면', [700, 330], { 면: 1, 차가움: 1, 식초: 0.8, 겨자: 0.8 }],
    ['초계국수', [820, 250], { 면: 1, 차가움: 1, 식초: 0.8, 겨자: 0.5 }],
    ['냉장고', [560, 420], { 차가움: 1, 전기: 1 }],
    ['자동차', [330, 410], { 전기: 0.4, 바퀴: 1 }],
    ['왕', [640, 96], { 왕실: 1 }],
    ['왕비', [770, 120], { 왕실: 1 }],
  ];
  ALG.LEX = [[/빨갛|빨간|빨강|붉/, '빨강'], [/아삭/, '아삭함'], [/뉴턴|중력/, '뉴턴'], [/과일/, '과일'], [/식초|새콤|시큼/, '식초'], [/겨자/, '겨자'],
    [/차갑|차가|시원|얼음/, '차가움'], [/국수|면 음식|면요리|면발|(^|\s)면(\s|$)/, '면'], [/노랗|노란|노랑/, '노랑'], [/달콤|달다|단맛|달아/, '달콤'],
    [/전기|전자/, '전기'], [/왕|궁궐|임금/, '왕실'], [/바퀴|도로|운전/, '바퀴']];
  ALG.vecOf = (o) => ALG.DIMS.map((d) => o[d] || 0);
  ALG.embed = (q) => {
    const v = ALG.DIMS.map(() => 0), hits = [];
    ALG.LEX.forEach(([re, d]) => { if (re.test(q)) { v[ALG.DIMS.indexOf(d)] += 1; hits.push(d); } });
    ALG.ITEMS.forEach(([n, , o]) => { if (q.includes(n)) ALG.vecOf(o).forEach((x, i) => { v[i] += x; }); });
    return { v, hits };
  };
  const norm = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  ALG.search = (q) => {
    const { v, hits } = ALG.embed(q), nq = norm(v);
    if (!nq) return { hits, res: [] };
    const res = ALG.ITEMS.map(([n, p, o]) => { const w = ALG.vecOf(o); return { n, p, s: w.reduce((s, x, i) => s + x * v[i], 0) / (nq * norm(w)) }; })
      .sort((a, b) => b.s - a.s);
    return { hits, res };
  };
  ALG.keyword = (q) => ALG.ITEMS.map(([n]) => n).filter((n) => q.includes(n));
  ALG.sorted = () => ALG.ITEMS.map(([n]) => n).sort((a, b) => a.localeCompare(b, 'ko'));

  /* 13 CBOW · 스킵그램: 창 안의 낱말로 학습 문제를 만든다 */
  ALG.TOK = ['왕은', '궁궐에서', '왕관을', '쓰고', '권력을', '지켰다'];
  ALG.ctx = (n, i, w) => { const o = []; for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) if (j !== i) o.push(j); return o; };
  ALG.probs = (n, i, w, m) => (m === 'cbow' ? [{ x: ALG.ctx(n, i, w), y: [i] }] : ALG.ctx(n, i, w).map((j) => ({ x: [i], y: [j] })));
  ALG.total = (n, w, m) => { let s = 0; for (let i = 0; i < n; i++) s += ALG.probs(n, i, w, m).length; return s; };
  D.ch09 = ALG;

  /* ═════════ 01 표지 ═════════ */
  const CV = { x0: 900, y0: 860, x1: 1860, y1: 170, u: 90 };
  const CVW = [['왕', 1146, 382], ['왕비', 1236, 382], ['사과', 1404, 346], ['바나나', 1478, 448], ['자동차', 1600, 494], ['냉장고', 1712, 300]];
  const addr = (x, y) => `(${fx((x - CV.x0) / CV.u, 1)}, ${fx((CV.y0 - y) / CV.u, 1)})`;
  D.define('cover', {
    build(el, c) {
      const svg = $('.cv-field', el);
      const ax = S(svg, 'path', { class: 'cv-ax', d: `M${CV.x0} ${CV.y1}V${CV.y0}H${CV.x1}`, pathLength: 1 });
      const tk = S(svg, 'g', { class: 'cv-tk' });
      for (let k = 1; CV.x0 + k * CV.u <= CV.x1; k++) { S(tk, 'path', { d: `M${CV.x0 + k * CV.u} ${CV.y0}v12` }); S(tk, 'text', { x: CV.x0 + k * CV.u, y: CV.y0 + 38, 'text-anchor': 'middle' }).textContent = k; }
      for (let k = 1; CV.y0 - k * CV.u >= CV.y1; k++) { S(tk, 'path', { d: `M${CV.x0} ${CV.y0 - k * CV.u}h-12` }); S(tk, 'text', { x: CV.x0 - 22, y: CV.y0 - k * CV.u + 7, 'text-anchor': 'end' }).textContent = k; }
      c.cross = S(svg, 'g', { class: 'cv-cross' });
      c.vx = S(c.cross, 'line', { class: 'cv-hair', y1: CV.y1, y2: CV.y0 });
      c.hy = S(c.cross, 'line', { class: 'cv-hair', x1: CV.x0, x2: CV.x1 });
      c.dot = S(c.cross, 'circle', { class: 'cv-dot', r: 9 });
      c.tag = S(c.cross, 'text', { class: 'cv-tag' });
      c.words = CVW.map(([w, x, y]) => {
        const g = S(svg, 'g', { class: 'cv-w' }), inner = S(g, 'g');
        S(inner, 'circle', { cx: x, cy: y, r: 10 });
        S(inner, 'text', { class: 'n', x: x + 18, y: y - 6 }).textContent = w;
        S(inner, 'text', { class: 'a', x: x + 18, y: y + 20 }).textContent = addr(x, y);
        return { g, inner, w, x, y };
      });
      c.p = { x: 1400, y: 560 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.12, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.7 }), 0.5);
      pen(tl, ax, 1.0, { duration: 0.9 });
      tl.from(tk, { opacity: 0, duration: 0.5 }, 1.5)
        .from(c.words.map((w) => w.inner), { scale: 0, opacity: 0, transformOrigin: '50% 50%', stagger: 0.1, duration: 0.4, ease: 'back.out(2.6)' }, 1.7);
      pen(tl, $('.cv-ring path', el), 2.2, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.6)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.4)
        .from(c.cross, { opacity: 0, duration: 0.5 }, 2.8)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.0);
      tap(tl, $('.cv-note', el), 3.3);
      return [tl];
    },
    live(el, c) {
      const img = $('.cv-print img', el), t0 = performance.now();
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      let near = null;
      const tick = () => {
        const t = (performance.now() - t0) / 1000, px = D.pointer.x, py = D.pointer.y;
        qx((px - 960) * -0.015); qy((py - 540) * -0.015);
        const inside = px > CV.x0 && px < CV.x1 && py > CV.y1 && py < CV.y0 && performance.now() - D.pointer.moved < 2500;
        const tx = inside ? px : 1410 + Math.sin(t * 0.5) * 380, ty = inside ? py : 540 + Math.sin(t * 0.77) * 250;
        c.p.x += (tx - c.p.x) * (inside ? 0.35 : 0.04); c.p.y += (ty - c.p.y) * (inside ? 0.35 : 0.04);
        let best = null, bd = 80;
        c.words.forEach((w) => { const d = Math.hypot(w.x - c.p.x, w.y - c.p.y); if (d < bd) { bd = d; best = w; } });
        if (best !== near) { if (near) near.g.classList.remove('near'); if (best) { best.g.classList.add('near'); D.sfx('tick'); } near = best; }
        const x = best ? best.x : c.p.x, y = best ? best.y : c.p.y;
        c.vx.setAttribute('x1', x); c.vx.setAttribute('x2', x); c.hy.setAttribute('y1', y); c.hy.setAttribute('y2', y);
        c.dot.setAttribute('cx', x); c.dot.setAttribute('cy', y);
        const right = x < 1600;
        c.tag.setAttribute('x', right ? x + 22 : x - 22); c.tag.setAttribute('y', y + 50); c.tag.setAttribute('text-anchor', right ? 'start' : 'end');
        c.tag.textContent = best ? `‘${best.w}’의 주소 ${addr(x, y)}` : `이 자리의 주소 ${addr(x, y)}`;
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); if (near) near.g.classList.remove('near'); };
    },
  });

  /* ═════════ 02 숫자를 계산할 뿐 ═════════ */
  D.define('calc', {
    build(el, c) {
      const bitsEl = $('.ca-bits', el), say = $('.ca-say', el), btn = $('[data-act=eye]', el);
      ALG.bits('잘하는 짓이다').forEach(({ ch, bytes }) => {
        const b = H(bitsEl, 'div', 'bk' + (ch === ' ' ? ' sp' : ''));
        H(b, 'small', '', ch === ' ' ? '띄어쓰기' : ch);
        H(b, 'span', '', bytes.join(' '));
      });
      const blocks = $$('.bk', bitsEl);
      gsap.set(blocks, { autoAlpha: 0 });
      c.eye = false;
      c.setEye = (on, quiet) => {
        c.eye = on; btn.textContent = on ? '사람의 눈으로 보기' : '컴퓨터의 눈으로 보기'; btn.classList.toggle('on', on);
        gsap.killTweensOf([say, ...blocks]);
        if (quiet) { gsap.set(say, { opacity: on ? 0.07 : 1 }); gsap.set(blocks, { autoAlpha: on ? 1 : 0 }); return; }
        gsap.to(say, { opacity: on ? 0.07 : 1, duration: 0.4 });
        if (on) gsap.fromTo(blocks, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, stagger: 0.06, duration: 0.3, ease: 'back.out(2)' });
        else gsap.to(blocks, { autoAlpha: 0, duration: 0.25 });
        D.sfx(on ? 'key' : 'flip');
      };
      btn.addEventListener('click', () => c.setEye(!c.eye));
      const tl = D.tl(); kick(tl, el);
      tl.add(D.typed($('.ca-title', el), { dur: 1.6 }), 0.1)
        .from(say, { y: 40, opacity: 0, duration: 0.7 }, 0.9);
      tap(tl, $('.ca-read.r1', el), 1.4);
      tl.from($('.ca-ctl', el), { y: 20, opacity: 0, duration: 0.5 }, 1.6)
        .from($('.ca-txt', el), { y: 20, opacity: 0, duration: 0.5 }, 1.8);
      hl(tl, $('.ca-txt .hl', el), 2.2);
      const s1 = D.tl();
      s1.from($('.ca-read.r1 .strike', el), { scaleX: 0, transformOrigin: '0 50%', duration: 0.4, ease: 'power2.inOut' }, 0)
        .to($('.ca-read.r1', el), { opacity: 0.55, duration: 0.3 }, 0.3);
      tap(s1, $('.ca-read.r2', el), 0.35, { rotation: 4 });
      s1.from($('.ca-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.7);
      return [tl, s1];
    },
    enter(el, c) { c.setEye(false, true); },
  });

  /* ═════════ 03 발상을 바꾸다 ═════════ */
  D.define('shift', {
    build(el, c) {
      const [pr, px] = $$('.sh-pile', el), [nr, nx] = $$('.sh-col h3 b', el);
      c.clear = () => { pr.innerHTML = ''; px.innerHTML = ''; nr.textContent = '0'; nx.textContent = '0'; c.nr = 0; c.nx = 0; };
      c.add = (quiet) => {
        if (c.nr >= 12) return false;
        c.nr++; const r = H(pr, 'i', 'cd', `규칙 ${c.nr}`); if (!quiet) gsap.from(r, { scale: 0.4, opacity: 0, duration: 0.3, ease: 'back.out(3)' });
        const k = 1 + Math.floor(c.r() * 2.4);
        for (let j = 0; j < k && c.nx < 30; j++) { c.nx++; const x = H(px, 'i', 'cd', '예외'); if (!quiet) gsap.from(x, { scale: 0.4, opacity: 0, rotation: (c.r() - 0.5) * 30, duration: 0.3, delay: 0.1 + j * 0.08, ease: 'back.out(3)' }); }
        nr.textContent = c.nr; nx.textContent = c.nx; if (!quiet) D.sfx('tick');
        return true;
      };
      c.clear();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sh-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sh-ill', el), { y: 60, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from($('.sh-board', el), { x: 60, opacity: 0, duration: 0.6 }, 0.5)
        .from($('.sh-txt', el), { y: 20, opacity: 0, duration: 0.5 }, 1.6);
      hl(tl, $('.sh-txt .hl', el), 2.6, { duration: 0.8 });
      const s1 = D.tl();
      tap(s1, $('.sh-quote', el), 0, { rotation: -5, y: 40 });
      hl(s1, $('.sh-quote .hl', el), 0.5);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) {
      c.r = ALG.rng(9); c.clear();
      if (atEnd) for (let i = 0; i < 12; i++) c.add(true);
    },
    live(el, c) {
      let id = 0;
      const wait = setTimeout(() => { id = setInterval(() => { if (!c.add()) clearInterval(id); }, 420); }, D.ctx[D.cur].tls[0].progress() > 0.9 ? 0 : 900);
      return () => { clearTimeout(wait); clearInterval(id); };
    },
  });

  /* ═════════ 04 확률적 앵무새 ═════════ */
  D.define('parrot', {
    build(el, c) {
      const bars = $$('.pa-bars li', el), blank = $('.pa-blank .w', el);
      c.fill = (w, quiet) => {
        bars.forEach((b) => b.classList.toggle('on', b.dataset.w === w));
        blank.textContent = w || ' ';
        if (!quiet && w) { gsap.fromTo(blank, { y: -30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'back.out(2.4)' }); D.sfx('key'); }
      };
      bars.forEach((b) => b.addEventListener('click', () => c.fill(b.dataset.w)));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pa-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pa-en', el), { opacity: 0, x: -30, duration: 0.5 }, 0.5)
        .from($('.pa-ill', el), { x: -80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from($('.pa-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.6)
        .from($('.pa-box', el), { y: 30, opacity: 0, duration: 0.5 }, 0.9)
        .fromTo($$('.pa-bars s', el), { width: '0%' }, { width: (i) => [70, 20, 10][i] + '%', stagger: 0.15, duration: 0.9, ease: 'power3.out' }, 1.2)
        .call(() => c.fill('가다'), null, 2.3);
      const s1 = D.tl(); tap(s1, $('.pa-crit', el), 0, { rotation: 5 }); hl(s1, $('.pa-crit .hl', el), 0.4);
      const s2 = D.tl().from($('.pa-hand', el), { opacity: 0, y: 16, duration: 0.6 });
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { c.fill(atEnd ? '가다' : '', true); },
  });

  /* ═════════ 05 고유번호 ═════════ */
  D.define('ids', {
    build(el, c) {
      const svg = $('.id-svg', el), msg = $('.id-msg', el), tally = $('.id-tally', el);
      const X = (id) => 40 + id * 250;
      S(svg, 'path', { class: 'id-ln', d: 'M40 250H1640' });
      for (let id = 1; id <= 6; id++) { S(svg, 'path', { class: 'id-tk', d: `M${X(id)} 236v28` }); S(svg, 'text', { class: 'id-no', x: X(id), y: 298, 'text-anchor': 'middle' }).textContent = `${id}번`; }
      const brA = S(svg, 'path', { class: 'id-br a' }), brB = S(svg, 'path', { class: 'id-br b' });
      const tA = S(svg, 'text', { class: 'id-bt a', 'text-anchor': 'middle' }), tB = S(svg, 'text', { class: 'id-bt b', 'text-anchor': 'middle' });
      c.cards = ALG.IDW.map((w) => {
        const g = S(svg, 'g', { class: 'id-c' + (w === '사과' ? ' me' : '') });
        S(g, 'rect', { x: -88, y: 0, width: 176, height: 76, rx: 10 });
        S(g, 'text', { x: 0, y: 50, 'text-anchor': 'middle' }).textContent = w;
        S(g, 'path', { class: 'id-stem', d: 'M0 76V112' });
        return g;
      });
      c.cards.forEach((g) => gsap.set(g, { x: 0, y: 124 }));
      const xOf = (w) => gsap.getProperty(c.cards[ALG.IDW.indexOf(w)], 'x');
      c.brackets = () => {
        const a = xOf('사과'), b = xOf('바나나'), z = xOf('자동차');
        brA.setAttribute('d', `M${a} 112V64H${b}V112`); brB.setAttribute('d', `M${a} 320V370H${z}V320`);
        tA.setAttribute('x', (a + b) / 2); tA.setAttribute('y', 50); tB.setAttribute('x', (a + z) / 2); tB.setAttribute('y', 406);
        tA.textContent = `사과 ↔ 바나나  거리 ${ALG.gap(c.ids, '사과', '바나나')}`; tB.textContent = `사과 ↔ 자동차  거리 ${ALG.gap(c.ids, '사과', '자동차')}`;
      };
      c.place = (anim) => {
        if (c.tw) c.tw.kill();
        if (!anim) { c.cards.forEach((g, i) => gsap.set(g, { x: X(c.ids[i]) })); c.brackets(); return; }
        c.tw = gsap.timeline({ onUpdate: c.brackets, onComplete: c.brackets });
        c.cards.forEach((g, i) => c.tw.to(g, { x: X(c.ids[i]), y: 124, duration: 0.7, ease: 'power3.inOut' }, i * 0.03).to(g, { y: 104, duration: 0.2, yoyo: true, repeat: 1, ease: 'power1.out' }, i * 0.03));
      };
      c.tally = () => { tally.innerHTML = `다시 붙인 횟수 <b class="mono">${c.n}</b> · 바나나가 더 가까움 <b class="mono">${c.kb}</b> · 자동차가 더 가까움 <b class="mono">${c.kc}</b> · 같음 <b class="mono">${c.kt}</b>`; };
      c.reset = (anim) => {
        c.ids = [1, 2, 3, 4, 5, 6]; c.n = 0; c.kb = 0; c.kc = 0; c.kt = 0; c.r = ALG.rng(905);
        c.place(anim); c.tally();
        msg.innerHTML = '1번 ‘사과’와 2번 ‘바나나’ 사이에는 <b>아무런 수학적 관계가 없었습니다.</b> 번호를 다시 붙여 보세요.';
      };
      c.shuffle = () => {
        c.ids = ALG.shuffle(c.r); c.n++;
        const gb = ALG.gap(c.ids, '사과', '바나나'), gc = ALG.gap(c.ids, '사과', '자동차');
        if (gb < gc) c.kb++; else if (gc < gb) c.kc++; else c.kt++;
        c.place(true); c.tally(); D.sfx('flip');
        const who = gb < gc ? '‘바나나’가 더 가깝습니다' : gc < gb ? '‘자동차’가 더 가깝습니다' : '둘이 똑같이 떨어져 있습니다';
        msg.innerHTML = `이번엔 사과 <b>${c.ids[0]}번</b>, 바나나 <b>${c.ids[1]}번</b>, 자동차 <b>${c.ids[2]}번</b> — 번호로만 보면 ${who}. 붙이는 순서만 바뀌었을 뿐, <b>의미와는 아무 상관이 없습니다.</b>`;
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.id-ctl [data-act]'); if (!b) return; if (b.dataset.act === 'shuffle') c.shuffle(); else { c.reset(true); D.sfx('flip'); } });
      c.reset(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.id-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.id-ln', el), { scaleX: 0, transformOrigin: '0% 50%', duration: 0.7, ease: 'power2.inOut' }, 0.3)
        .from($$('.id-tk, .id-no', el), { opacity: 0, stagger: 0.04, duration: 0.3 }, 0.6)
        .from(c.cards, { opacity: 0, duration: 0.4, stagger: 0.1 }, 0.8)
        .from($$('.id-br, .id-bt', el), { opacity: 0, duration: 0.4 }, 1.5)
        .from([$('.id-ctl', el), tally, msg, $('.id-src', el)], { y: 20, opacity: 0, stagger: 0.08, duration: 0.45 }, 1.4);
      const s1 = D.tl(); tap(s1, $('.id-note', el), 0, { rotation: 4 }); hl(s1, $('.id-note .hl', el), 0.5);
      return [tl, s1];
    },
    enter(el, c) { c.reset(false); },
    leave(el, c) { if (c.tw) c.tw.progress(1); },
  });

  /* ═════════ 06 단어의 이웃 ═════════ */
  D.define('nbr', {
    build(el, c) {
      const svg = $('.nb-svg', el), wordsEl = $('.nb-words', el), chipsEl = $('.nb-chips', el), distEl = $('.nb-dist', el), selEl = $('.nb-sel', el), hint = $('.nb-h span', el);
      const edgeG = S(svg, 'g'), nodeG = S(svg, 'g');
      c.edges = [];
      ALG.NBW.forEach((a, i) => ALG.NBW.forEach((b, j) => { if (j > i) c.edges.push({ i, j, el: S(edgeG, 'line', { class: 'nb-e' }) }); }));
      c.nodes = ALG.NBW.map((w) => {
        const g = S(nodeG, 'g', { class: 'nb-n', 'data-w': w }), inner = S(g, 'g');
        S(inner, 'circle', { r: 40 });
        S(inner, 'text', { y: 9, 'text-anchor': 'middle' }).textContent = w;
        return { g, inner };
      });
      ALG.NBW.forEach((w) => { H(wordsEl, 'button', 'nw', w).dataset.w = w; });
      ALG.POOL.forEach((p) => { H(chipsEl, 'button', 'ch', p).dataset.p = p; });
      const settle = () => { const P = ALG.initPos(); ALG.relax(P, ALG.targets(ALG.NB0), 600); return P; };
      c.P0 = settle();
      c.draw = () => {
        const sel = ALG.NBW.indexOf(c.sel);
        c.nodes.forEach((n, i) => { n.g.setAttribute('transform', `translate(${fx(c.P[i][0], 1)} ${fx(c.P[i][1], 1)})`); n.g.classList.toggle('sel', i === sel); });
        c.edges.forEach((e) => {
          const s = ALG.sim(c.L[ALG.NBW[e.i]], c.L[ALG.NBW[e.j]]), mine = e.i === sel || e.j === sel;
          e.el.setAttribute('x1', fx(c.P[e.i][0], 1)); e.el.setAttribute('y1', fx(c.P[e.i][1], 1)); e.el.setAttribute('x2', fx(c.P[e.j][0], 1)); e.el.setAttribute('y2', fx(c.P[e.j][1], 1));
          e.el.style.strokeWidth = s ? fx(2 + s * 10, 1) : 0;
          e.el.classList.toggle('mine', mine && s > 0);
        });
      };
      c.ui = () => {
        selEl.textContent = c.sel;
        $$('.nw', wordsEl).forEach((b) => b.classList.toggle('on', b.dataset.w === c.sel));
        $$('.ch', chipsEl).forEach((b) => b.classList.toggle('on', c.L[c.sel].includes(b.dataset.p)));
        const rows = ALG.NBW.filter((w) => w !== c.sel).map((w) => { const A = c.L[c.sel], B = c.L[w]; return { w, k: ALG.shared(A, B), s: ALG.sim(A, B) }; }).sort((a, b) => b.s - a.s);
        distEl.innerHTML = rows.map((r) => `<li class="${r.s >= 0.5 ? 'near' : ''}"><b>${c.sel} ↔ ${r.w}</b><span>겹치는 이웃 ${r.k}개</span><i>거리 ${fx(1 - r.s)}</i><u><s style="width:${fx(r.s * 100, 0)}%"></s></u></li>`).join('');
        hint.textContent = c.sel === '냉장고' ? '— ‘궁궐’과 ‘왕관’을 넣어 보세요' : '— 눌러서 넣고 빼 보세요';
      };
      c.reset = () => { c.L = ALG.copyNb(); c.P = c.P0.map((p) => [...p]); c.T = ALG.targets(c.L); c.sel = '냉장고'; c.ui(); c.draw(); };
      el.addEventListener('click', (e) => {
        const w = e.target.closest('.nw, .nb-n'), p = e.target.closest('.ch');
        if (w) { c.sel = w.dataset.w; D.sfx('flip'); c.ui(); c.draw(); }
        else if (p) {
          const L = c.L[c.sel], k = L.indexOf(p.dataset.p);
          if (k >= 0) L.splice(k, 1); else L.push(p.dataset.p);
          c.T = ALG.targets(c.L); D.sfx('key'); c.ui();
          gsap.fromTo(c.nodes[ALG.NBW.indexOf(c.sel)].inner, { scale: 1.3, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.45, ease: 'back.out(3)' });
        }
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.nb-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.nb-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.4);
      hl(tl, $('.nb-lead .hl', el), 0.9);
      tl.from($('.nb-plane', el), { opacity: 0, scale: 0.96, duration: 0.6 }, 0.4)
        .from(c.nodes.map((n) => n.inner), { scale: 0, transformOrigin: '50% 50%', stagger: 0.08, duration: 0.4, ease: 'back.out(2.6)' }, 0.8)
        .from($$('.nb-e', el), { opacity: 0, duration: 0.5 }, 1.3)
        .from($$('.nb-side > *', el), { x: 50, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.9);
      const s1 = D.tl(); tap(s1, $('.nb-emb', el), 0, { rotation: -4 }); hl(s1, $('.nb-emb .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
    live(el, c) {
      const tick = () => { ALG.relax(c.P, c.T, 2); c.draw(); };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 07 왕 − 남자 + 여자 ═════════ */
  const AX = (x) => 80 + x * 150, AY = (y) => 530 - y * 90;
  const arrowD = (x1, y1, x2, y2, h = 22) => {
    const a = Math.atan2(y2 - y1, x2 - x1), l = Math.hypot(x2 - x1, y2 - y1), e = Math.max(0, l - 30);
    const ex = x1 + Math.cos(a) * e, ey = y1 + Math.sin(a) * e;
    const p = (s) => `${fx(ex + Math.cos(a + s) * h, 1)} ${fx(ey + Math.sin(a + s) * h, 1)}`;
    return `M${fx(x1 + Math.cos(a) * 30, 1)} ${fx(y1 + Math.sin(a) * 30, 1)}L${fx(ex, 1)} ${fx(ey, 1)}M${p(Math.PI - 0.5)}L${fx(ex, 1)} ${fx(ey, 1)}L${p(Math.PI + 0.5)}`;
  };
  D.define('arith', {
    build(el, c) {
      const svg = $('.ar-svg', el), msg = $('.ar-msg', el), ans = $('.ar-eq .ans', el), slots = $$('.ar-eq .slot', el), pres = $$('.ar-pre .pc', el);
      const g0 = S(svg, 'g');
      c.a1 = S(g0, 'path', { class: 'ar-a1', pathLength: 1 });
      c.a2 = S(g0, 'path', { class: 'ar-a2', pathLength: 1 });
      c.ring = S(g0, 'circle', { class: 'ar-ring', r: 46, pathLength: 1 });
      c.mk = S(g0, 'path', { class: 'ar-mk' });
      c.pts = {};
      for (const w in ALG.AMAP) {
        const [x, y] = ALG.AMAP[w], g = S(svg, 'g', { class: 'ar-p', 'data-w': w }), inner = S(g, 'g');
        S(inner, 'circle', { cx: AX(x), cy: AY(y), r: 14 });
        S(inner, 'text', { x: AX(x), y: AY(y) - 26, 'text-anchor': 'middle' }).textContent = w;
        c.pts[w] = { g, inner, x: AX(x), y: AY(y) };
      }
      c.eq = ['왕', '남자', '여자']; c.k = 0;
      c.ui = () => { slots.forEach((s, i) => { s.textContent = c.eq[i]; s.classList.toggle('cur', i === c.k); }); for (const w in c.pts) { const i = c.eq.indexOf(w); c.pts[w].g.setAttribute('class', 'ar-p' + (i === 0 ? ' A' : i === 1 ? ' B' : i === 2 ? ' C' : '')); } };
      c.run = (quiet) => {
        if (c.anim) c.anim.kill();
        const [a, b, cc] = c.eq, R = ALG.analogy(a, b, cc), A = c.pts[a], B = c.pts[b], C = c.pts[cc];
        const tx = AX(R.t[0]), ty = AY(R.t[1]), cx = clamp(tx, 20, 1660), cy = clamp(ty, 20, 540), Wp = c.pts[R.w];
        c.a1.setAttribute('d', arrowD(B.x, B.y, C.x, C.y)); c.a2.setAttribute('d', arrowD(A.x, A.y, cx, cy));
        c.mk.setAttribute('d', `M${cx - 12} ${cy - 12}l24 24M${cx + 12} ${cy - 12}l-24 24`);
        c.ring.setAttribute('cx', Wp.x); c.ring.setAttribute('cy', Wp.y);
        const pi = ALG.PRE.findIndex((p) => p[0] === a && p[1] === b && p[2] === cc);
        pres.forEach((p, i) => p.classList.toggle('on', i === pi));
        c.ui();
        const say = () => {
          ans.textContent = R.w; ans.classList.toggle('ok', R.d < 0.05);
          if (pi === 0) msg.innerHTML = '공간 위에서 ‘남자’에서 ‘여자’로 가는 <b>방향과 거리</b>를 ‘왕’의 좌표에 적용했더니, 바로 그 자리에 <span class="hl">‘왕비’</span>가 있었습니다.';
          else if (pi > 0) msg.innerHTML = `‘${b}’에서 ‘${cc}’${ro(cc)} 가는 방향과 거리를 ‘${a}’에 옮겨 붙이면, 그 자리에 <span class="hl">‘${R.w}’</span>${ga(R.w)} 있습니다.`;
          else msg.innerHTML = `‘${b}’ → ‘${cc}’의 방향을 ‘${a}’에 옮겨 붙인 자리(×)에서 가장 가까운 낱말은 <b>‘${R.w}’</b> · 떨어진 거리 <span class="mono">${fx(R.d)}</span>${R.d < 0.05 ? '' : ' — 딱 맞는 낱말은 지도에 없습니다'}`;
          const h = $('.hl', msg); if (h) gsap.fromTo(h, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6 });
        };
        if (quiet) { gsap.set([c.a1, c.a2, c.ring], { strokeDashoffset: 0 }); gsap.set([c.mk, c.ring], { opacity: 1 }); say(); return; }
        ans.textContent = '?'; ans.classList.remove('ok'); msg.innerHTML = '';
        const tl = gsap.timeline({ onComplete() { c.anim = null; } }); c.anim = tl;
        tl.set([c.mk, c.ring], { opacity: 0 })
          .fromTo(c.a1, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut' }, 0)
          .call(() => D.sfx('tick'), null, 0.1)
          .fromTo(c.a2, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.inOut' }, 0.55)
          .fromTo(c.mk, { opacity: 0, scale: 2, svgOrigin: `${cx} ${cy}` }, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(3)' }, 1.2)
          .set(c.ring, { opacity: 1 }, 1.4)
          .fromTo(c.ring, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.45, ease: 'power2.out' }, 1.4)
          .call(() => { say(); D.sfx('bell'); gsap.fromTo(ans, { scale: 1.5 }, { scale: 1, duration: 0.45, ease: 'back.out(3)' }); }, null, 1.6);
      };
      el.addEventListener('click', (e) => {
        const p = e.target.closest('.ar-pre .pc'), s = e.target.closest('.ar-eq .slot'), w = e.target.closest('.ar-p');
        if (p) { const P = ALG.PRE[+p.dataset.p]; c.eq = P.slice(0, 3); c.k = 0; D.sfx('flip'); c.run(); }
        else if (s) { c.k = +s.dataset.s; c.ui(); D.sfx('tick'); }
        else if (w) { c.eq[c.k] = w.dataset.w; c.k = (c.k + 1) % 3; D.sfx('key'); c.run(); }
      });
      c.ui();
      gsap.set([c.a1, c.a2, c.ring], { strokeDashoffset: 1.02 }); gsap.set([c.mk, c.ring], { opacity: 0 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ar-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ar-eq', el), { x: -50, opacity: 0, duration: 0.6 }, 0.3)
        .from($('.ar-pre', el), { y: 20, opacity: 0, duration: 0.5 }, 0.5)
        .from(Object.values(c.pts).map((p) => p.inner), { scale: 0, opacity: 0, transformOrigin: '50% 50%', stagger: 0.04, duration: 0.35, ease: 'back.out(2.6)' }, 0.6)
        .from($('.ar-src', el), { opacity: 0, duration: 0.5 }, 1.2)
        .call(() => c.run(), null, 1.3)
        .from($('.ar-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.0);
      const s1 = D.tl(); tap(s1, $('.ar-chat .q', el), 0, { x: -30 }); tap(s1, $('.ar-chat .a', el), 0.5, { x: 30 });
      return [tl, s1];
    },
    enter(el, c, { atEnd }) {
      c.eq = ['왕', '남자', '여자']; c.k = 0; c.ui();
      if (atEnd) c.run(true);
      else { if (c.anim) c.anim.kill(); gsap.set([c.a1, c.a2, c.ring], { strokeDashoffset: 1.02 }); gsap.set([c.mk, c.ring], { opacity: 0 }); $('.ar-eq .ans', el).textContent = '?'; $('.ar-eq .ans', el).classList.remove('ok'); $('.ar-msg', el).innerHTML = ''; }
    },
    leave(el, c) { if (c.anim) c.anim.progress(1); },
  });

  /* ═════════ 08 사과의 여러 얼굴 ═════════ */
  const SLOT = [[150, 70], [530, 70], [910, 70], [150, 330], [530, 330], [910, 330]];
  D.define('apple', {
    build(el, c) {
      const qs = $('.ap-qs', el), field = $('.ap-field', el), cnt = $('.ap-cnt b', el), cntL = $('.ap-cnt span', el), [bAdd, bSub] = $$('.ap-ctl .btn', el);
      ALG.QS.forEach(([q, book], i) => { const li = H(qs, 'li', '', `<i class="mono">${i + 1}</i><b>${q}</b><small>${book ? '책의 예' : '시연용'}</small>`); li.dataset.k = i + 1; });
      c.cards = ALG.CARDS.map(([n, v]) => { const d = H(field, 'div', 'ap-c', `<b>${n}</b><span class="cells">${v.map((a) => `<i>${a}</i>`).join('')}</span>`); return { d, cells: $$('.cells i', d) }; });
      c.badges = SLOT.map(() => H(field, 'em', 'ap-bd', ''));
      c.k = 0;
      c.layout = (anim) => {
        const G = ALG.groups(c.k), dur = anim ? 0.6 : 0;
        G.forEach((g, gi) => {
          const [sx, sy] = SLOT[gi], n = g.length;
          g.forEach((ci, k) => {
            const card = c.cards[ci];
            gsap.to(card.d, { x: sx - 175 + k * 16 - (n - 1) * 8, y: sy - 46 + k * 18 - (n - 1) * 9, rotation: n > 1 ? (k - (n - 1) / 2) * 3.2 : 0, zIndex: k + 1, duration: dur, ease: 'power3.inOut', delay: anim ? gi * 0.04 : 0 });
            card.d.classList.toggle('pile', n > 1);
          });
          const b = c.badges[gi]; b.textContent = n > 1 ? `${n}장 겹침` : ''; gsap.set(b, { x: sx + 80, y: sy - 96 - (n - 1) * 9, autoAlpha: n > 1 ? 1 : 0 });
        });
        c.badges.forEach((b, i) => { if (i >= G.length) gsap.set(b, { autoAlpha: 0 }); });
        c.cards.forEach((card) => card.cells.forEach((cell, j) => cell.classList.toggle('on', j < c.k)));
        $$('li', qs).forEach((li, i) => li.classList.toggle('on', i < c.k));
        const cl = ALG.clash(c.k); cnt.textContent = cl; cnt.classList.toggle('zero', cl === 0);
        cntL.textContent = cl === 0 ? `질문 ${c.k}개로 여섯 카드가 모두 갈라졌습니다` : '아직 겹쳐서 구분 못 하는 쌍';
        bAdd.disabled = c.k >= ALG.QS.length; bSub.disabled = c.k <= 0;
      };
      c.set = (k) => { k = clamp(k, 0, ALG.QS.length); if (k === c.k) return; c.k = k; D.sfx(k ? 'flip' : 'tick'); c.layout(true); };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.ap-ctl [data-act]'), li = e.target.closest('.ap-qs li');
        if (b) c.set(c.k + (b.dataset.act === 'add' ? 1 : -1));
        else if (li) c.set(+li.dataset.k === c.k ? c.k - 1 : +li.dataset.k);
      });
      c.layout(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ap-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.ap-qs li', el), { x: -40, opacity: 0, stagger: 0.08, duration: 0.4 }, 0.4)
        .from($('.ap-ctl', el), { y: 20, opacity: 0, duration: 0.4 }, 0.8)
        .from($('.ap-cnt', el), { y: 20, opacity: 0, duration: 0.4 }, 0.9)
        .from(c.cards.map((x) => x.d), { scale: 0.6, opacity: 0, stagger: 0.07, duration: 0.4, ease: 'back.out(2.2)' }, 0.6)
        .from($('.ap-txt', el), { y: 20, opacity: 0, duration: 0.5 }, 1.2)
        .from($('.ap-src', el), { opacity: 0, duration: 0.5 }, 1.4);
      hl(tl, $('.ap-txt .hl', el), 1.6);
      const s1 = D.tl().from($('.ap-hand', el), { opacity: 0, y: 16, duration: 0.6 });
      return [tl, s1];
    },
    enter(el, c) { c.k = 0; c.layout(false); },
  });

  /* ═════════ 09 1,536차원 ═════════ */
  D.define('dims', {
    build(el, c) {
      const cv = $('.dm-bar canvas', el), read = $('.dm-read span', el);
      c.v = ALG.vec(1536, 1536);
      c.cv = cv; c.ctx = cv.getContext('2d');
      const Q = { 1: '‘식물성인가?’를 따지는 식', 2: '‘스마트폰인가?’를 따지는 식', 3: '‘어떤 맛이 나는가?’를 따지는 식' };
      c.draw = (hi = -1) => {
        const g = c.ctx, ink = D.color('ink'), red = D.color('red'), H2 = 75;
        g.clearRect(0, 0, 1536, 150);
        g.fillStyle = D.rgba('ink', 0.25); g.fillRect(0, H2, 1536, 1.5);
        for (let i = 0; i < 1536; i++) { const v = c.v[i], h = v * 70; g.fillStyle = v >= 0 ? ink : red; g.globalAlpha = i === hi ? 1 : hi >= 0 ? 0.35 : 0.85; g.fillRect(i, v >= 0 ? H2 - h : H2, 1, Math.max(1, Math.abs(h))); }
        g.globalAlpha = 1;
        if (hi >= 0) { g.fillStyle = D.rgba('red', 0.22); g.fillRect(hi - 4, 0, 9, 150); g.fillStyle = red; g.fillRect(hi, 0, 1.5, 150); }
      };
      cv.addEventListener('pointermove', (e) => {
        const r = cv.getBoundingClientRect(), i = clamp(Math.floor(((e.clientX - r.left) / r.width) * 1536), 0, 1535);
        if (i === c.hi) return; c.hi = i; c.draw(i);
        read.innerHTML = `<b>${(i + 1).toLocaleString('ko-KR')}번 차원</b> 값 ${c.v[i] >= 0 ? '+' : '−'}${fx(Math.abs(c.v[i]), 3)}${Q[i + 1] ? ` · 책의 예: ${i + 1}번 차원에서는 ${Q[i + 1]}` : ''}`;
      });
      cv.addEventListener('pointerleave', () => { c.hi = -1; c.draw(); read.textContent = '위에 마우스를 올려 차원을 하나씩 읽어 보세요'; });
      const big = $('.dm-big b', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.dm-big', el), { x: -60, opacity: 0, duration: 0.6 }, 0.1)
        .add(D.count(big, 2, 1536, 2.4, (v) => Math.round(v).toLocaleString('ko-KR'), 'expo.in'), 0.8)
        .fromTo(big, { scale: 1 }, { scale: 1.08, duration: 0.18, yoyo: true, repeat: 1, transformOrigin: '0% 80%' }, 3.2)
        .from($('.dm-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.5)
        .from($('.dm-ill', el), { y: 60, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from($('.dm-bar', el), { y: 30, opacity: 0, duration: 0.6 }, 1.4)
        .fromTo(cv, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'power2.inOut' }, 1.6);
      hl(tl, $('.dm-lead .hl', el), 3.1);
      const s1 = D.tl(); tap(s1, $('.dm-tess', el), 0, { rotation: -4 });
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.hi = -1; c.draw(); if (atEnd) $('.dm-big b', el).textContent = '1,536'; },
  });

  /* ═════════ 10 벡터 데이터베이스 ═════════ */
  D.define('vdb', {
    build(el, c) {
      const svg = $('.vd-map svg', el), list = $('.vd-list ol', el), kw = $('.vd-kw', el), resEl = $('.vd-res', el), inp = $('.vd-in', el);
      ALG.sorted().forEach((n) => { H(list, 'li', '', n).dataset.n = n; });
      const sky = S(svg, 'g', { class: 'vd-sky' }), rs = ALG.rng(62);
      [150, 300, 450].forEach((r) => S(sky, 'circle', { cx: 500, cy: 280, r }));
      S(sky, 'path', { d: 'M500 0V560M0 280H1000' });
      for (let k = 0; k < 90; k++) S(sky, 'circle', { class: 'd', cx: fx(rs() * 1000, 0), cy: fx(rs() * 560, 0), r: fx(1.5 + rs() * 2.5, 1) });
      const links = S(svg, 'g'), stars = S(svg, 'g');
      c.links = [0, 1, 2].map(() => S(links, 'line', { class: 'vd-lk', pathLength: 1 }));
      c.st = {};
      ALG.ITEMS.forEach(([n, [x, y]]) => {
        const g = S(stars, 'g', { class: 'vd-s' }), inner = S(g, 'g');
        S(inner, 'path', { d: `M${x} ${y - 16}L${x + 5} ${y - 5}L${x + 16} ${y}L${x + 5} ${y + 5}L${x} ${y + 16}L${x - 5} ${y + 5}L${x - 16} ${y}L${x - 5} ${y - 5}Z` });
        S(inner, 'text', { x, y: y + 44, 'text-anchor': 'middle' }).textContent = n;
        c.st[n] = { g, inner, x, y };
      });
      c.q = S(svg, 'g', { class: 'vd-qs' });
      S(c.q, 'circle', { r: 22 }); S(c.q, 'circle', { class: 'in', r: 8 });
      c.qp = { x: 500, y: 280 };
      gsap.set(c.q, { x: c.qp.x, y: c.qp.y, opacity: 0 });
      c.clear = () => {
        if (c.anim) c.anim.kill();
        $$('li', list).forEach((li) => li.classList.remove('hit'));
        Object.values(c.st).forEach((s) => s.g.classList.remove('hit', 'top'));
        gsap.set(c.links, { opacity: 0 }); gsap.set(c.q, { opacity: 0 });
        kw.innerHTML = '설명을 넣으면, 이름 글자가 정확히 들어간 항목만 찾습니다.'; resEl.innerHTML = '';
      };
      c.search = (q) => {
        q = (q || '').trim();
        if (!q) { c.clear(); return; }
        const K = ALG.keyword(q), { hits, res } = ALG.search(q);
        $$('li', list).forEach((li) => li.classList.toggle('hit', K.includes(li.dataset.n)));
        kw.innerHTML = `이름이 정확히 들어간 항목 <b class="mono">${K.length}</b>건${K.length ? '' : ' — ‘사과’라는 글자가 없으면 찾지 못합니다'}`;
        if (c.anim) c.anim.kill();
        Object.values(c.st).forEach((s) => s.g.classList.remove('hit', 'top'));
        if (!res.length) { gsap.to(c.q, { opacity: 0, duration: 0.2 }); gsap.set(c.links, { opacity: 0 }); resEl.innerHTML = '<li class="none">이 작은 시연용 지도가 아는 특징(빨강·아삭함·과일·면·차가움·식초·겨자 …)이 설명에 없습니다</li>'; return; }
        const top = res.slice(0, 3).filter((r) => r.s > 0);
        let sw = 0, x = 0, y = 0; top.forEach((r) => { const w = r.s * r.s; sw += w; x += r.p[0] * w; y += r.p[1] * w; }); x /= sw; y /= sw;
        const tx = clamp(x + 74, 40, 960), ty = clamp(y - 64, 36, 520);
        resEl.innerHTML = `<li class="hd">설명에서 읽은 특징: ${hits.length ? hits.join(' · ') : '낱말 자체의 좌표'}</li>` + res.filter((r, i) => i === 0 || r.s > 0.001).slice(0, 4).map((r, i) => `<li class="${i < top.length && r.s >= 0.5 ? 'top' : ''}"><b>${r.n}</b><u><s style="width:${fx(Math.max(0, r.s) * 100, 0)}%"></s></u><i class="mono">${fx(Math.max(0, r.s))}</i></li>`).join('');
        const tl = gsap.timeline({ onComplete() { c.anim = null; } }); c.anim = tl;
        tl.to(c.q, { x: tx, y: ty, opacity: 1, duration: 0.6, ease: 'power3.inOut' }, 0);
        c.links.forEach((ln, i) => {
          const r = top[i];
          if (!r) { gsap.set(ln, { opacity: 0 }); return; }
          const s = c.st[r.n];
          ln.setAttribute('x1', tx); ln.setAttribute('y1', ty); ln.setAttribute('x2', s.x); ln.setAttribute('y2', s.y);
          ln.style.strokeWidth = fx(2 + r.s * 6, 1);
          tl.set(ln, { opacity: 1 }, 0.5).fromTo(ln, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.45, ease: 'power2.out' }, 0.5 + i * 0.12)
            .call(() => { s.g.classList.add('hit'); if (r.s >= 0.5) s.g.classList.add('top'); }, null, 0.85 + i * 0.12);
        });
        tl.fromTo($$('li', resEl), { x: 30, opacity: 0 }, { x: 0, opacity: 1, stagger: 0.07, duration: 0.3 }, 0.4).call(() => D.sfx('bell'), null, 0.9);
      };
      let tm = 0;
      inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => c.search(inp.value), 320); $$('.vd-pre .pc', el).forEach((b) => b.classList.toggle('on', b.dataset.q === inp.value)); });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(tm); c.search(inp.value); } if (e.key === 'Escape') inp.blur(); });
      c.pick = (i) => { const b = $$('.vd-pre .pc', el)[i]; inp.value = b.dataset.q; $$('.vd-pre .pc', el).forEach((x) => x.classList.toggle('on', x === b)); c.search(inp.value); };
      el.addEventListener('click', (e) => {
        const p = e.target.closest('.vd-pre .pc'), g = e.target.closest('[data-act=go]');
        if (p) { c.pick($$('.vd-pre .pc', el).indexOf(p)); D.sfx('key'); }
        else if (g) { clearTimeout(tm); c.search(inp.value); }
      });
      c.clear();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.vd-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from([$('.vd-q', el), $('.vd-pre', el)], { y: 20, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.3)
        .from($('.vd-list', el), { x: -40, opacity: 0, duration: 0.5 }, 0.5)
        .from($('.vd-map', el), { opacity: 0, duration: 0.5 }, 0.6)
        .from(Object.values(c.st).map((s) => s.inner), { scale: 0, opacity: 0, transformOrigin: '50% 50%', stagger: 0.05, duration: 0.35, ease: 'back.out(3)' }, 0.8)
        .from($('.vd-src', el), { opacity: 0, duration: 0.5 }, 1.2)
        .call(() => c.pick(0), null, 1.4);
      return [tl];
    },
    enter(el, c, { atEnd }) { $('.vd-in', el).value = ''; $$('.vd-pre .pc', el).forEach((b) => b.classList.remove('on')); c.clear(); if (atEnd) c.pick(0); },
    leave(el, c) { $('.vd-in', el).blur(); if (c.anim) c.anim.progress(1); },
  });

  /* ═════════ 11 지도 위를 함께 걷기 ═════════ */
  const WK_D = 'M70 900C300 760 430 1000 680 900S1000 720 1240 830S1600 980 1860 800';
  D.define('walk', {
    build(el, c) {
      const svg = $('.wk-svg', el);
      c.path = S(svg, 'path', { class: 'wk-p', d: WK_D, pathLength: 1 });
      const L = c.path.getTotalLength();
      c.L = L;
      c.stars = ['왕', '사과', '냉면', '바나나', '왕비', '도쿄'].map((w, i) => {
        const pt = c.path.getPointAtLength(L * (0.08 + i * 0.165)), g = S(svg, 'g', { class: 'wk-s' }), inner = S(g, 'g');
        S(inner, 'circle', { cx: pt.x, cy: pt.y, r: 11 });
        S(inner, 'text', { x: pt.x, y: pt.y - 26, 'text-anchor': 'middle' }).textContent = w;
        return { g, inner, f: 0.08 + i * 0.165 };
      });
      c.wa = S(svg, 'circle', { class: 'wk-w a', r: 13, cx: -40, cy: -40 });
      c.wb = S(svg, 'circle', { class: 'wk-w b', r: 13, cx: -40, cy: -40 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wk-title', el), { y: 50, opacity: 0, duration: 0.8 }, 0.1)
        .from($('.wk-ill', el), { opacity: 0, y: 50, duration: 1.1, ease: 'power3.out' }, 0.4);
      pen(tl, c.path, 0.6, { duration: 2.0, ease: 'power1.inOut' });
      tl.from(c.stars.map((s) => s.inner), { scale: 0, opacity: 0, transformOrigin: '50% 50%', stagger: 0.3, duration: 0.35, ease: 'back.out(3)' }, 0.8)
        .from($('.wk-sub', el), { y: 20, opacity: 0, duration: 0.6 }, 1.8);
      hl(tl, $('.wk-sub .hl', el), 2.4);
      return [tl];
    },
    live(el, c) {
      const t0 = performance.now();
      const tick = () => {
        const t = (performance.now() - t0) / 1000;
        if (t < 2.2) return;
        const f = ((t - 2.2) * 0.06) % 1;
        const pa = c.path.getPointAtLength(c.L * f), pb = c.path.getPointAtLength(c.L * Math.max(0, f - 0.025));
        c.wa.setAttribute('cx', pa.x); c.wa.setAttribute('cy', pa.y); c.wb.setAttribute('cx', pb.x); c.wb.setAttribute('cy', pb.y);
        c.stars.forEach((s) => s.g.classList.toggle('lit', Math.abs(f - s.f) < 0.03));
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); [c.wa, c.wb].forEach((w) => { w.setAttribute('cx', -40); w.setAttribute('cy', -40); }); };
    },
  });

  /* ═════════ 12 1일 1AI 워드 투 벡터 ═════════ */
  D.define('w2v', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      pen(tl, $('.wv-p', el), 0.2, { duration: 2.2, ease: 'power1.inOut' });
      tl.from($('.wv-por.p1', el), { y: 40, opacity: 0, duration: 0.7 }, 0.3);
      tap(tl, $('.wv-y.y1', el), 0.5);
      tl.from($('.wv-cap.c1', el), { y: 20, opacity: 0, duration: 0.5 }, 0.7);
      tap(tl, $('.wv-q', el), 0.9, { rotation: -5, x: -40 });
      tl.from($('.wv-por.p2', el), { y: 40, opacity: 0, duration: 0.7 }, 1.7);
      tap(tl, $('.wv-y.y2', el), 1.9);
      tl.from($('.wv-cap.c2', el), { y: 20, opacity: 0, duration: 0.5 }, 2.1);
      const s1 = D.tl(); tap(s1, $('.wv-shock', el), 0, { rotation: -4 }); hl(s1, $('.wv-shock .hl', el), 0.45);
      s1.from($$('.wv-eqs li', el), { x: 40, opacity: 0, stagger: 0.15, duration: 0.45 }, 0.3);
      const s2 = D.tl().from($('.wv-hand', el), { opacity: 0, y: 16, duration: 0.6 });
      return [tl, s1, s2];
    },
  });

  /* ═════════ 13 CBOW · 스킵그램 ═════════ */
  D.define('cbow', {
    build(el, c) {
      const sent = $('.cb-sent', el), win = $('.cb-win', el), quiz = $('.cb-quiz', el), cnt = $('.cb-cnt b', el), cntL = $('.cb-cnt span', el), tot = $('.cb-tot', el), slideB = $('[data-act=slide]', el);
      c.tok = ALG.TOK.map((t, i) => { const b = H(sent, 'button', 'tk', t); b.dataset.i = i; return b; });
      const n = ALG.TOK.length;
      c.m = 'cbow'; c.w = 1; c.i = 2;
      c.frame = (anim) => {
        const ids = [...ALG.ctx(n, c.i, c.w), c.i], a = Math.min(...ids), b = Math.max(...ids), A = c.tok[a], B = c.tok[b];
        const left = A.offsetLeft - 16, width = B.offsetLeft + B.offsetWidth - A.offsetLeft + 32;
        gsap.to(win, { left, width, duration: anim ? 0.45 : 0, ease: 'power3.inOut' });
      };
      c.render = (anim) => {
        const ctx = ALG.ctx(n, c.i, c.w);
        c.tok.forEach((t, i) => { t.classList.toggle('ctr', i === c.i); t.classList.toggle('ctx', ctx.includes(i)); });
        c.frame(anim);
        const P = ALG.probs(n, c.i, c.w, c.m), T = ALG.TOK;
        if (c.m === 'cbow') {
          const line = [...ctx, c.i].sort((x, y) => x - y).map((j) => (j === c.i ? '<span class="bl">?</span>' : `<span>${T[j]}</span>`)).join('');
          quiz.innerHTML = `<div class="qz"><small>빈칸 채우기 · 문제 1개</small><p>${line}</p><b>→ 정답 <span class="ans">${T[c.i]}</span></b></div>`;
        } else {
          quiz.innerHTML = P.map((p) => `<div class="qz s"><small>연관 단어 맞히기</small><p><span class="me">${T[c.i]}</span> 주변에 올 낱말은?</p><b>→ 정답 <span class="ans">${T[p.y[0]]}</span></b></div>`).join('');
        }
        if (anim) gsap.from($$('.qz', quiz), { y: 24, opacity: 0, stagger: 0.07, duration: 0.35, ease: 'back.out(2)' });
        if (!c.auto) { cntL.textContent = `가운데 단어 ‘${T[c.i]}’로 만든 문제`; cnt.textContent = P.length; }
        tot.textContent = `문장 전체를 훑으면 CBOW ${ALG.total(n, c.w, 'cbow')}개 · 스킵그램 ${ALG.total(n, c.w, 'sg')}개 (창 양옆 ${c.w}개)`;
      };
      c.stop = () => { if (c.auto) c.auto.kill(); c.auto = null; slideB.textContent = '▶ 창 밀며 문제 만들기'; };
      c.slide = () => {
        if (c.auto) { c.stop(); c.render(false); return; }
        let sum = 0; slideB.textContent = '❚❚ 멈춤';
        const tl = gsap.timeline({ onComplete() { c.auto = null; slideB.textContent = '▶ 다시 밀기'; D.sfx('bell'); } }); c.auto = tl;
        cntL.textContent = '창을 밀며 지금까지 만든 문제'; cnt.textContent = '0';
        for (let i = 0; i < n; i++) tl.call(() => { c.i = i; c.render(true); sum += ALG.probs(n, i, c.w, c.m).length; cnt.textContent = sum; D.sfx('tick'); }, null, i * 1.0);
        tl.to({}, { duration: 0.6 });
      };
      el.addEventListener('click', (e) => {
        const t = e.target.closest('.tk'), m = e.target.closest('.mt-t'), w = e.target.closest('.tg'), s = e.target.closest('[data-act=slide]');
        if (t) { c.stop(); c.i = +t.dataset.i; D.sfx('key'); c.render(true); }
        else if (m) { c.stop(); c.m = m.dataset.m; $$('.mt-t', el).forEach((x) => x.classList.toggle('on', x === m)); D.sfx('flip'); c.render(true); }
        else if (w) { c.stop(); c.w = +w.dataset.w; $$('.tg', el).forEach((x) => x.classList.toggle('on', x === w)); D.sfx('tick'); c.render(true); }
        else if (s) c.slide();
      });
      c.reset = () => { c.stop(); c.m = 'cbow'; c.w = 1; c.i = 2; $$('.mt-t', el).forEach((x) => x.classList.toggle('on', x.dataset.m === 'cbow')); $$('.tg', el).forEach((x) => x.classList.toggle('on', x.dataset.w === '1')); c.render(false); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cb-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.mt-t', el), { y: 30, opacity: 0, stagger: 0.1, duration: 0.45, clearProps: 'transform,opacity' }, 0.3)
        .from(c.tok, { y: 40, opacity: 0, stagger: 0.06, duration: 0.4, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 0.5)
        .from(win, { opacity: 0, scale: 1.2, duration: 0.5 }, 1.0)
        .from([$('.cb-ctl', el), quiz, $('.cb-cnt', el)], { y: 20, opacity: 0, stagger: 0.08, duration: 0.45 }, 1.1)
        .from([$('.cb-src', el), $('.cb-foot', el)], { opacity: 0, stagger: 0.1, duration: 0.5 }, 1.4);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 14 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = {
        y: '책의 마지막 문장과 닮은 생각입니다. 이 차가운 숫자의 공간이 역설적으로 인간의 가장 복잡한 언어적 맥락을 가장 정교하게 담아내고 있죠. 왕과 왕비가 가까이 놓이고, 왕 − 남자 + 여자가 왕비에 닿는 것은 우연이 아닙니다.',
        n: '학계의 냉소와 같은 생각입니다. AI는 질문의 ‘의미’를 이해하는 것이 아니라, 다음에 올 가장 적절한 ‘숫자’를 계산할 뿐 — 데이터의 바다에서 배운 확률의 노래를 부르는 ‘확률적 앵무새’라는 비판이죠.',
      };
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[b.dataset.v], dur: 1.8 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.end-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i ? 6 : -6), opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0.1, { stagger: 0.18 });
      s1.from($$('.recap .lk', el), { scale: 0, opacity: 0, stagger: 0.18, duration: 0.35, ease: 'back.out(3)' }, 0.45)
        .from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.8);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
