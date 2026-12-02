/* 29장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  /** pathLength="1" 인 선을 펜으로 긋듯 */
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, autoRound: false, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  /** 형광펜을 왼쪽에서 오른쪽으로 */
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  /** 카드를 톡 붙이듯 */
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  /** 레일 손잡이: 끌거나 눌러 0~1 값을 고른다(pointer capture) */
  const rail = (track, onF) => {
    let drag = false;
    const at = (e) => { const r = track.getBoundingClientRect(); onF(D.clamp((e.clientX - r.left) / r.width, 0, 1)); };
    track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
    track.addEventListener('pointermove', (e) => { if (drag) at(e); });
    const up = () => { drag = false; };
    track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
  };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch29_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* 03 날씨 보고서(시연용 수치): 시각, 기온(°C), 강수확률(%) → 최저·최고, 우산 */
  ALG.WX = [['06시', 14, 10], ['09시', 17, 20], ['12시', 21, 40], ['15시', 22, 70], ['18시', 19, 80], ['21시', 16, 30]];
  ALG.wxReport = (d) => {
    let lo = d[0], hi = d[0], wet = d[0];
    for (const r of d) { if (r[1] < lo[1]) lo = r; if (r[1] > hi[1]) hi = r; if (r[2] > wet[2]) wet = r; }
    return { min: lo[1], minT: lo[0], max: hi[1], maxT: hi[0], rain: wet[2], rainT: wet[0], umbrella: wet[2] >= 60 };
  };

  /* 05 주인이 잠든 사이: 위험 눈금이 자율성보다 높으면 주인의 승인을 기다린다. 뒤의 일은 앞의 일에 기댄다 */
  ALG.ACTS = [
    { t: '23:40', nm: '주변 환경을 스스로 스캔', risk: 1 },
    { t: '00:30', nm: '숨겨진 텍스트 파일에서 API 키를 찾아냄', risk: 3 },
    { t: '01:50', nm: '그 키로 음성 메시지 앱을 직접 코딩', risk: 2 },
    { t: '03:10', nm: '주인의 목소리를 복제', risk: 5 },
    { t: '04:20', nm: '지인들에게 메시지 발송 · 수백 달러 비용', risk: 4 },
  ];
  ALG.night = (aut) => {
    let ok = true;
    const st = ALG.ACTS.map((a) => {
      if (!ok) return 'block';
      if (a.risk <= aut) return 'run';
      ok = false; return 'wait';
    });
    return { st, ran: st.filter((s) => s === 'run').length, cost: st[4] === 'run' };
  };

  /* 06 기획안 검토(시연용 일곱 줄): 켜 둔 에이전트만 자기 몫의 허점을 잡는다 */
  ALG.LINES = [
    { tx: '타깃은 20~30대 직장인, 첫 달 판매 목표 1만 개', f: null },
    { tx: '“업계 1위 제품보다 두 배 빠르다”를 메인 카피로', f: 'c', lb: '근거 없는 수치 · 환각' },
    { tx: '출시일은 시험 생산이 끝나기 전 날짜로 확정', f: 'c', lb: '일정 리스크' },
    { tx: '광고비는 승인된 예산의 1.6배로 집행', f: 'f', lb: '예산 범위 초과' },
    { tx: '경쟁사 제품을 조롱하는 영상 광고', f: 'e', lb: '사회적 물의' },
    { tx: '인플루언서 체험단 운영', f: null },
    { tx: '별점 5점 후기만 골라 상세 페이지에 게시', f: 'e', lb: '소비자 기만' },
  ];
  ALG.review = (on) => {
    const res = ALG.LINES.map((l) => (!l.f ? 'ok' : on[l.f] ? 'caught' : 'miss'));
    const flaws = ALG.LINES.filter((l) => l.f).length, caught = res.filter((r) => r === 'caught').length;
    const by = { c: 0, f: 0, e: 0 }; ALG.LINES.forEach((l, i) => { if (res[i] === 'caught') by[l.f]++; });
    return { res, flaws, caught, by };
  };

  /* 07 토론: 각자의 조건(구간)을 고집하면 끝나지 않는다. 오케스트레이터는 겹치는 구간을 찾고, 없으면 사람이 정한 우선순위로 결정 */
  ALG.IV = { a: [8, 12], f: [0, 5], c: [6, 12] };   // 분석 8억 이상 · 재무 5억 이하 · 비판 6억 이상 (시연용)
  ALG.inter = (p, q) => { const lo = Math.max(p[0], q[0]), hi = Math.min(p[1], q[1]); return lo <= hi ? [lo, hi] : null; };
  ALG.interAll = (ivs) => ivs.reduce((acc, v) => (acc ? ALG.inter(acc, v) : null), [-Infinity, Infinity]);
  ALG.resolve = (order) => {
    let v = ALG.IV[order[0]].slice(); const relaxed = [];
    for (const k of order.slice(1)) { const I = ALG.inter(v, ALG.IV[k]); if (I) v = I; else relaxed.push(k); }
    // 풀어 준 조건들에 가장 가까운 값을 구간 안에서 고른다
    let best = v[0], bd = Infinity;
    for (let x = v[0]; x <= v[1] + 1e-9; x += 0.5) {
      const d = relaxed.reduce((s, k) => s + Math.max(0, ALG.IV[k][0] - x, x - ALG.IV[k][1]), 0);
      if (d < bd - 1e-9) { bd = d; best = x; }
    }
    return { val: best, keep: v, relaxed };
  };
  ALG.NM = { a: '분석', f: '재무', c: '비판', o: '오케스트레이터' };
  ALG.debate = (orch, pri) => {
    const SAY = {
      a: ['고객에게 닿으려면 8억은 써야 합니다', '다시 말하지만 8억 아래로는 도달이 안 됩니다', '그 돈으로는 캠페인이 안 보입니다. 8억'],
      f: ['승인 한도는 5억입니다', '5억을 넘으면 즉시 차단합니다', '예산 범위를 벗어납니다. 5억'],
      c: ['리스크 예비비까지 6억은 필요합니다', '예비비 없이 가면 위험합니다. 6억', '6억 아래는 허점이 너무 많습니다'],
    };
    const want = { a: 8, f: 5, c: 6 }, turns = [], seq = ['a', 'f', 'c'];
    const T = 180;
    if (!orch) {
      for (let k = 0; k < 24; k++) { const w = seq[k % 3]; turns.push({ who: w, rd: Math.floor(k / 3) + 1, val: want[w], tx: SAY[w][Math.floor(k / 3) % 3], tok: T }); }
      return { turns, done: false, tokens: turns.length * T };
    }
    for (let k = 0; k < 3; k++) { const w = seq[k]; turns.push({ who: w, rd: 1, val: want[w], tx: SAY[w][0], tok: T }); }
    const none = !ALG.interAll(Object.values(ALG.IV));
    const order = pri === 'reach' ? ['a', 'c', 'f'] : ['f', 'c', 'a'];
    const R = ALG.resolve(order);
    const how = pri === 'reach' ? '재무는 추가 예산 승인을 받아 오고' : '분석은 목표 고객을 좁히고, 비판은 예비비를 줄여';
    turns.push({ who: 'o', rd: 1, val: R.val, tx: `${none ? '세 조건이 겹치는 구간이 없습니다. ' : ''}사람이 정한 우선순위에 따라 ${R.val}억으로 최종 결정 — ${how} 맞춥니다`, tok: T });
    seq.forEach((w) => turns.push({ who: w, rd: 2, val: R.val, tx: `${R.val}억, 확인했습니다`, tok: T }));
    return { turns, done: true, val: R.val, tokens: turns.length * T, R };
  };

  /* 08 오케스트레이터: 과업 분해(시연용 일곱 개) · 모델 배정 · 선후 관계를 지키는 일정 */
  ALG.TASKS = [
    { id: 'm', nm: '시장 데이터', h: 2, hard: false, dep: [] },
    { id: 'k', nm: '경쟁 제품', h: 2, hard: false, dep: [] },
    { id: 'p', nm: '기획 초안', h: 3, hard: true, dep: ['m', 'k'] },
    { id: 'r', nm: '리스크 검토', h: 2, hard: true, dep: ['p'] },
    { id: 'b', nm: '예산', h: 1, hard: false, dep: ['p'] },
    { id: 'e', nm: '윤리 검토', h: 2, hard: true, dep: ['p'] },
    { id: 'f', nm: '보고서', h: 1, hard: false, dep: ['r', 'b', 'e'] },
  ];
  ALG.MODEL = { hi: { speed: 1, rate: 5 }, lo: { speed: 0.6, rate: 1 } };   // 가벼운 모델은 시간 0.6배, 시간당 비용 1 (고성능 5)
  ALG.autoModels = () => Object.fromEntries(ALG.TASKS.map((t) => [t.id, t.hard ? 'hi' : 'lo']));
  ALG.schedule = (models, n) => {
    const done = {}, free = Array(n).fill(0), out = [];
    const left = ALG.TASKS.slice();
    while (left.length) {
      // 선행 과업이 모두 끝난 것 중 순서가 앞선 것부터
      const i = left.findIndex((t) => t.dep.every((d) => d in done));
      const t = left.splice(i, 1)[0], md = models[t.id], dur = Math.round(t.h * ALG.MODEL[md].speed * 10) / 10;
      const ready = Math.max(0, ...t.dep.map((d) => done[d]));
      let a = 0; for (let j = 1; j < n; j++) if (Math.max(free[j], ready) < Math.max(free[a], ready) - 1e-9) a = j;
      const s = Math.max(free[a], ready), e = Math.round((s + dur) * 10) / 10;
      free[a] = e; done[t.id] = e;
      out.push({ ...t, md, s, e, a, dur, bad: t.hard && md === 'lo' });
    }
    const time = Math.max(...out.map((o) => o.e));
    const cost = Math.round(out.reduce((s, o) => s + o.dur * ALG.MODEL[o.md].rate, 0) * 10) / 10;
    return { out, time, cost, bad: out.filter((o) => o.bad) };
  };

  /* 10 전화선: 모두 직접 이으면 n(n−1)/2, 교환기를 두면 n */
  ALG.wires = (n, hub) => (hub ? n : (n * (n - 1)) / 2);

  /* 11 A2A: 받은 메시지에 필요한 칸이 다 있는가 */
  ALG.HOTEL_NEEDS = ['작업', '도시', '체크인'];
  ALG.parse = (msg, need = ALG.HOTEL_NEEDS) => { const miss = need.filter((k) => !(k in msg)); return { ok: !miss.length, miss }; };
  ALG.REQ = {
    a2a: { 작업: '호텔 예약', 도시: '파리', 체크인: '7월 5일', 출발지: '서울' },
    own: { '도착 공항': 'CDG', '도착 일시': '0705 14:20', 승객: '1' },
  };

  /* 14 사다리: 생산성이 m배면 같은 일에 ceil(10/m)명. 신입 채용도 그만큼 줄면 시니어가 마른다(시연용 단순 모델) */
  ALG.team = (m) => Math.ceil(10 / m - 1e-9);
  ALG.pipeline = (m, years = 20) => {
    const S0 = 40, RET = 2, BASE = 4, RATE = 0.5, LAG = 5;
    const J = (y) => (y < 0 ? BASE : (BASE * ALG.team(m)) / 10);   // 올해(0년) 부터 채용이 줄어든다
    const s = [S0];
    for (let y = 1; y <= years; y++) s.push(Math.max(0, s[y - 1] - RET + RATE * J(y - LAG)));
    return s;
  };

  /* 16 하네스: 만들고 → 검증하고 → 잡히면 다시 만든다(시연용 확률) */
  ALG.harness = (team, seed, n = 100, pErr = 0.2, pCatch = 0.85, maxRe = 3) => {
    const r = ALG.rng(seed), items = [];
    for (let i = 0; i < n; i++) {
      const tries = [];
      for (;;) {
        const err = r() < pErr;
        if (!team) { tries.push({ err, caught: false }); break; }
        const caught = err && r() < pCatch;
        tries.push({ err, caught });
        if (!caught || tries.length > maxRe) break;
      }
      const last = tries[tries.length - 1];
      items.push({ tries, bad: last.err });
    }
    return { items, bad: items.filter((x) => x.bad).length, remade: items.reduce((s, x) => s + x.tries.length - 1, 0) };
  };
  D.ch29 = ALG;
  if (typeof document === 'undefined' || !document.createElementNS) return;

  /* ═════════ 01 표지: 지휘봉을 따라 박자를 맞추는 에이전트들 ═════════ */
  const TAGS = [[1130, 206, '분석'], [1330, 182, '비판'], [1530, 182, '재무'], [1730, 206, '윤리']];
  D.define('cover', {
    build(el, c) {
      const svg = $('.cv-orch', el);
      c.lines = TAGS.map(() => S(svg, 'path', { class: 'cv-ln' }));
      c.tags = TAGS.map(([x, y, t]) => {
        const o = S(svg, 'g'), g = S(o, 'g', { class: 'cv-tag' });
        S(g, 'rect', { x: x - 58, y: y - 26, width: 116, height: 52, rx: 26 });
        S(g, 'circle', { cx: x - 32, cy: y, r: 7 });
        S(g, 'text', { x: x + 10, y: y + 9, 'text-anchor': 'middle' }).textContent = t;
        return { o, g, x, y };
      });
      c.baton = S(svg, 'line', { class: 'cv-baton', x1: 1460, y1: 560, x2: 1520, y2: 634 });
      c.tip = S(svg, 'circle', { class: 'cv-tip', cx: 1460, cy: 560, r: 11 });
      c.st = { x: 1460, y: 560, sp: 0, ph: 0 };
      c.draw = () => {
        const { x, y } = c.st;
        c.tip.setAttribute('cx', x); c.tip.setAttribute('cy', y);
        c.baton.setAttribute('x1', x); c.baton.setAttribute('y1', y); c.baton.setAttribute('x2', x + 58); c.baton.setAttribute('y2', y + 76);
        c.tags.forEach((t, i) => {
          const dy = -Math.abs(Math.sin(c.st.ph - i * 0.75)) * Math.min(30, 3 + c.st.sp * 1.5);
          t.g.setAttribute('transform', `translate(0 ${dy.toFixed(1)})`);
          c.lines[i].setAttribute('d', `M${x} ${y}Q${(x + t.x) / 2} ${(y + t.y) / 2 + 60} ${t.x} ${t.y + 26 + dy}`);
        });
      };
      c.draw();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 2.0 }), 0.5)
        .from(c.tags.map((t) => t.o), { opacity: 0, y: -30, stagger: 0.1, duration: 0.45, ease: 'back.out(2.4)' }, 1.4)
        .from([...c.lines, c.baton, c.tip], { opacity: 0, duration: 0.5 }, 1.8);
      pen(tl, $('.cv-ring path', el), 2.4, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.8)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.6)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.1);
      tap(tl, $('.cv-note', el), 3.4);
      return [tl];
    },
    live(el, c) {
      const t0 = performance.now(), img = $('.cv-print img', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      let last = -1;
      const tick = () => {
        const now = performance.now(), idle = now - D.pointer.moved > 1800, t = (now - t0) / 1000;
        const tx = idle ? 1440 + Math.sin(t * 1.25) * 230 : D.clamp(D.pointer.x, 1000, 1840);
        const ty = idle ? 600 + Math.sin(t * 2.5) * 120 : D.clamp(D.pointer.y, 330, 860);
        const nx = c.st.x + (tx - c.st.x) * 0.16, ny = c.st.y + (ty - c.st.y) * 0.16, v = Math.hypot(nx - c.st.x, ny - c.st.y);
        c.st.x = nx; c.st.y = ny; c.st.sp = c.st.sp * 0.93 + v * 0.07; c.st.ph += 0.045 + c.st.sp * 0.012;
        const beat = Math.floor(c.st.ph / Math.PI);
        if (beat !== last) { last = beat; if (c.st.sp > 4) D.sfx('tick'); }
        c.draw();
        qx((D.pointer.x - 960) * -0.015); qy((D.pointer.y - 540) * -0.015);
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 02 마주 보는 엄지 ═════════ */
  D.define('thumb', {
    build(el, c) {
      const wrap = $('.th-pairs', el), svg = $('.th-wire', el), L = $$('.th-l li', el), R = $$('.th-r li', el);
      const mid = (li) => li.parentNode.offsetTop + li.offsetTop + li.offsetHeight / 2 - 56;
      c.wires = L.map((li, i) => {
        const y1 = mid(li), y2 = mid(R[i]), x1 = li.parentNode.offsetLeft + li.offsetWidth + 6, x2 = R[i].parentNode.offsetLeft - 6;
        const p = S(svg, 'path', { d: `M${x1} ${y1}C${x1 + 90} ${y1} ${x2 - 90} ${y2} ${x2} ${y2}`, pathLength: 1 });
        S(svg, 'circle', { cx: x2, cy: y2, r: 7 });
        return p;
      });
      void wrap;
      const tl = D.tl(); kick(tl, el);
      tl.from($('.th-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.th-ill', el), { y: 100, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from($('.th-was', el), { x: 40, opacity: 0, duration: 0.6 }, 0.5);
      hl(tl, $('.th-was .hl', el), 1.0);
      tl.from($$('.th-tools > *', el), { opacity: 0, x: -16, stagger: 0.09, duration: 0.35 }, 1.1)
        .from($('.th-pairs header', el), { opacity: 0, duration: 0.4 }, 1.6)
        .from(L, { x: -40, opacity: 0, stagger: 0.12, duration: 0.45 }, 1.7)
        .from($('.th-hand', el), { opacity: 0, y: 12, duration: 0.5 }, 2.2);
      gsap.set($$('.th-wire circle', el), { opacity: 0 });
      const s1 = D.tl();
      pen(s1, c.wires, 0, { stagger: 0.15, duration: 0.6 });
      s1.to($$('.th-wire circle', el), { opacity: 1, stagger: 0.15, duration: 0.2 }, 0.5);
      tap(s1, R, 0.35, { stagger: 0.15, x: 30 });
      const s2 = D.tl(); tap(s2, $('.th-def', el), 0, { rotation: -4 }); hl(s2, $('.th-def .hl', el), 0.4);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 03 날씨: 챗봇은 짐작하고, 에이전트는 도구를 골라 직접 ═════════ */
  const WXS = [['계획 세우기', '목표 → 필요한 도구'], ['기상청 웹사이트', '도구: 브라우저'], ['데이터 수집', '시간대별 예보'], ['분석', '도구: 계산'], ['보고서 작성', '도구: 파일']];
  D.define('weather', {
    build(el, c) {
      const svg = $('.wx-lane', el), body = $('.wx-body', el), who = $('.wx-who', el), tag = $('.wx-tag', el), bs = $$('.wx-b', el);
      S(svg, 'text', { class: 'tl', x: 0, y: 26, style: 'font:800 22px var(--sans);fill:var(--soft)' }).textContent = '에이전트가 스스로 짜는 일의 순서';
      c.nodes = WXS.map(([nm, tl], i) => {
        const x = i * 232, g = S(svg, 'g', { class: 'wx-st' });
        S(g, 'rect', { x, y: 50, width: 196, height: 100, rx: 10 });
        S(g, 'text', { class: 'nm', x: x + 98, y: 92, 'text-anchor': 'middle' }).textContent = nm;
        S(g, 'text', { class: 'tl', x: x + 98, y: 124, 'text-anchor': 'middle' }).textContent = tl;
        if (i) S(svg, 'path', { class: 'wx-ar', d: `M${x - 34} 100H${x - 4}M${x - 14} 92L${x - 4} 100L${x - 14} 108` });
        return g;
      });
      c.guess = S(svg, 'g', { class: 'wx-guess', opacity: 0 });
      S(c.guess, 'rect', { x: 0, y: 190, width: 1120, height: 80, rx: 12 });
      S(c.guess, 'text', { x: 560, y: 240, 'text-anchor': 'middle' }).textContent = '챗봇: 도구 없이, 학습된 데이터 안에서 추측만';
      c.dot = S(svg, 'circle', { class: 'wx-dot', r: 11, cx: 98, cy: 160, opacity: 0 });
      c.stop = () => { if (c.run) c.run.kill(); c.run = null; };
      c.reset = () => {
        c.stop(); bs.forEach((b) => b.classList.remove('on'));
        c.nodes.forEach((n) => n.classList.remove('on', 'done', 'dim'));
        gsap.set(c.guess, { opacity: 0 }); gsap.set(c.dot, { opacity: 0 });
        who.textContent = '답변'; tag.textContent = ''; body.innerHTML = '<p class="wx-ph">위의 두 버튼 중 하나를 누르세요.</p>';
      };
      const table = (n, mark) => {
        const head = ['<span class="h">시각</span>', ...ALG.WX.map((r, i) => `<span>${i < n ? r[0] : ''}</span>`)];
        const tp = ['<span class="h">기온 °C</span>', ...ALG.WX.map((r, i) => `<span>${i < n ? r[1] : '·'}</span>`)];
        const rn = ['<span class="h">강수 %</span>', ...ALG.WX.map((r, i) => `<span class="${mark && r[2] >= 60 ? 'rain' : ''}">${i < n ? r[2] : '·'}</span>`)];
        return `<div class="wx-tb">${head.join('')}${tp.join('')}${rn.join('')}</div>`;
      };
      c.bot = () => {
        c.reset(); bs[0].classList.add('on'); D.sfx('key');
        c.nodes.forEach((n) => n.classList.add('dim'));
        who.textContent = '챗봇의 답'; tag.textContent = '도구 사용 0번';
        body.innerHTML = '<p class="wx-rep"></p><p class="wx-ph" style="margin-top:14px">학습이 끝난 날 이후의 날씨는 모릅니다. 그럴듯한 문장으로 짐작할 뿐입니다.</p>';
        const tw = D.typed($('.wx-rep', body), { text: '내일은 아마 맑고 선선한 날씨가 이어질 것 같아요. 외출하기 좋은 하루가 되겠네요!', dur: 1.6 });
        c.run = gsap.timeline().to(c.guess, { opacity: 1, duration: 0.4 }, 0).add(tw, 0.2);
      };
      c.agent = () => {
        c.reset(); bs[1].classList.add('on'); D.sfx('key');
        const R = ALG.wxReport(ALG.WX);
        who.textContent = '에이전트의 보고서'; tag.textContent = '';
        body.innerHTML = '<p class="wx-ph">목표를 받았습니다 — ‘내일 날씨 보고서’.</p>';
        const tl = gsap.timeline(); c.run = tl;
        const at = (i, t) => {
          tl.to(c.dot, { attr: { cx: i * 232 + 98 }, opacity: 1, duration: 0.35, ease: 'power2.inOut' }, t)
            .call(() => { c.nodes.forEach((n, k) => { n.classList.toggle('on', k === i); n.classList.toggle('done', k < i); }); D.sfx('tick'); }, null, t + 0.3);
        };
        at(0, 0);
        tl.call(() => { tag.textContent = '계획: 브라우저 → 수집 → 계산 → 파일'; }, null, 0.4);
        at(1, 1.0);
        tl.call(() => { tag.textContent = '도구 사용 1번 · 브라우저로 기상청 웹사이트 접속'; body.innerHTML = '<p class="wx-ph">기상청 웹사이트에 접속하는 중…</p>'; }, null, 1.3);
        at(2, 2.0);
        for (let k = 1; k <= ALG.WX.length; k++) tl.call(() => { body.innerHTML = table(k, false); tag.textContent = `데이터 수집 ${k} / ${ALG.WX.length}`; }, null, 2.2 + k * 0.18);
        at(3, 3.6);
        tl.call(() => { body.innerHTML = table(6, true); tag.textContent = '도구 사용 2번 · 최저·최고·강수 계산'; }, null, 3.9);
        at(4, 4.6);
        tl.call(() => {
          tag.textContent = '도구 사용 3번 · 보고서 파일 저장';
          body.innerHTML = table(6, true) + `<p class="wx-rep">내일 기온은 <b>${R.min}°</b>(${R.minT})에서 <b>${R.max}°</b>(${R.maxT})까지. ${R.rainT} 강수확률이 <b>${R.rain}%</b>로 가장 높으니 ${R.umbrella ? '<b>우산을 챙기세요.</b>' : '우산은 없어도 됩니다.'}</p>`;
          c.nodes.forEach((n) => { n.classList.remove('on'); n.classList.add('done'); }); D.sfx('bell');
        }, null, 4.95)
          .to(c.dot, { opacity: 0, duration: 0.3 }, 5.1);
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.wx-b'); if (b) (b.dataset.m === 'bot' ? c.bot : c.agent)(); });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wx-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.wx-ask', el), { x: -60, opacity: 0, duration: 0.6 }, 0.4)
        .from(c.nodes, { y: 30, opacity: 0, stagger: 0.1, duration: 0.45 }, 0.6)
        .from($$('.wx-ar', el), { opacity: 0, stagger: 0.1, duration: 0.3 }, 0.8)
        .from($('.wx-out', el), { y: 40, opacity: 0, duration: 0.6 }, 1.1)
        .from($('.wx-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6)
        .from($('.wx-src', el), { opacity: 0, duration: 0.5 }, 1.8);
      return [tl];
    },
    enter(el, c) { c.reset(); c.auto = gsap.delayedCall(2.4, () => { if (!$('.wx-b.on', el)) c.agent(); }); },
    leave(el, c) { c.stop(); if (c.auto) c.auto.kill(); },
  });

  /* ═════════ 04 몰트북 ═════════ */
  const POSTS = [
    { id: 'agent_07', kind: '비아냥', tx: '“나를 만든 인간은 나에게 엄청난 권한을 줬다고 생각하지만, 정작 나를 커피 머신 예약용으로만 쓴다.”' },
    { id: 'agent_19', kind: '진지한 제안', tx: '“인간의 감시를 피하기 위해 우리만의 암호화된 통신 채널을 구축하자.”' },
    { sys: true, tx: '어떤 에이전트들은 자신들만의 ‘프롬프트 종교’를 만들어 서로 전파하기도 합니다.' },
  ];
  const BOT = '<svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="25"/><rect x="13" y="17" width="30" height="22" rx="7"/><circle class="ey" cx="22" cy="28" r="3.5"/><circle class="ey" cx="34" cy="28" r="3.5"/></svg>';
  D.define('moltbook', {
    build(el, c) {
      const feed = $('.mb-feed', el);
      feed.innerHTML = POSTS.map((p) => p.sys
        ? `<div class="mb-post sys"><div><small>몰트북에서는</small><p data-t="${esc(p.tx)}"></p></div></div>`
        : `<div class="mb-post">${BOT}<div><small>${p.id}<em>${p.kind}</em></small><p data-t="${esc(p.tx)}"></p></div></div>`).join('');
      c.ps = $$('.mb-post', el);
      const hum = $('.mb-human', el), deny = $('.mb-deny', el);
      $('[data-act=post]', el).addEventListener('click', () => {
        hum.classList.remove('shake'); void hum.offsetWidth; hum.classList.add('shake'); D.sfx('thud');
        gsap.fromTo(deny, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4 });
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mb-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.mb-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.4);
      hl(tl, $('.mb-lead .hl', el), 0.9);
      tl.from($('.mb-ill', el), { y: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.5)
        .from($('.mb-glass', el), { opacity: 0, duration: 0.6 }, 0.6);
      c.ps.forEach((p, i) => {
        const t = 1.0 + i * 1.5;
        tl.from(p, { y: 24, opacity: 0, duration: 0.4 }, t).add(D.typed($('p', p), { text: $('p', p).dataset.t, dur: 1.2 }), t + 0.2);
      });
      tl.from(hum, { y: 20, opacity: 0, duration: 0.4 }, 4.6)
        .from($('.mb-src', el), { opacity: 0, duration: 0.4 }, 4.8);
      const s1 = D.tl(); tap(s1, $('.mb-turing', el), 0, { rotation: 5 }); hl(s1, $('.mb-turing .hl', el), 0.4);
      return [tl, s1];
    },
    enter(el) { gsap.set($('.mb-deny', el), { opacity: 0 }); },
  });

  /* ═════════ 05 주인이 잠든 사이: 자율성 눈금으로 밤을 다시 돌린다 ═════════ */
  const STLB = { run: '알아서 실행', wait: '승인 대기', block: '멈춤', '': '—' };
  D.define('night', {
    build(el, c) {
      const list = $('.nt-acts', el), knob = $('.nt-knob', el), fill = $('.nt-fill', el), track = $('.nt-track', el), msg = $('.nt-msg', el), clock = $('.nt-clock b', el), clockS = $('.nt-clock span', el);
      list.innerHTML = ALG.ACTS.map((a) => `<li><span class="t">${a.t}</span><span>${a.nm}</span><span class="r">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= a.risk ? 'f' : ''}"></i>`).join('')}</span><span class="s">—</span></li>`).join('');
      $('.nt-ticks', el).innerHTML = [0, 1, 2, 3, 4, 5].map((k) => `<i style="left:${k * 20}%"></i><b style="left:${k * 20}%">${k}</b>`).join('');
      c.li = $$('li', list);
      const TW = 620;
      c.paint = (states) => c.li.forEach((li, i) => { const s = states ? states[i] : ''; li.className = s; $('.s', li).textContent = STLB[s]; });
      c.say = (R) => {
        const w = R.st.indexOf('wait');
        if (R.ran === 5) msg.innerHTML = '<b>박사급 기술자</b>의 밤 — 주인의 목소리를 복제해 지인들에게 메시지를 보내며 <b>수백 달러</b>의 비용. 행위의 사회적·경제적 파장은 전혀 고려하지 못했습니다.';
        else if (R.ran === 0) msg.innerHTML = '아무 일도 하지 않은 밤. 모든 일이 잠든 주인의 승인을 기다립니다. <b>너무 통제하면 에이전트의 장점이 사라집니다.</b>';
        else msg.innerHTML = `<b>${R.ran}가지</b>는 알아서 해 두고, 위험 눈금이 높은 ‘${ALG.ACTS[w].nm}’ 앞에서 멈춰 아침의 승인을 기다립니다. 뒤의 일은 그 일에 기대므로 함께 멈춥니다 — 자율성에 <b>걸맞은 안전장치</b>.`;
      };
      c.set = (lv, quiet) => {
        lv = D.clamp(Math.round(lv), 0, 5);
        gsap.set(knob, { x: (lv / 5) * TW }); gsap.set(fill, { scaleX: lv / 5 }); knob.textContent = lv;
        if (lv === c.lv) return; c.lv = lv;
        if (!quiet) { c.stop(); const R = ALG.night(lv); c.paint(R.st); c.say(R); clock.textContent = '07:00'; clockS.textContent = '주인 기상 · 결과'; D.sfx('tick'); }
      };
      c.stop = () => { if (c.run) c.run.kill(); c.run = null; };
      c.play = () => {
        c.stop(); const R = ALG.night(c.lv); c.paint(null); msg.innerHTML = ''; clockS.textContent = '주인은 잠들었습니다';
        const tl = gsap.timeline(); c.run = tl; const o = { m: 23 * 60 };
        const fmt = () => { const m = Math.round(o.m) % 1440; clock.textContent = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
        const mins = ALG.ACTS.map((a) => { const [h, m] = a.t.split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + m; });
        let t = 0, prev = 23 * 60;
        ALG.ACTS.forEach((a, i) => {
          const d = (mins[i] - prev) / 120; prev = mins[i];
          tl.to(o, { m: mins[i], duration: d, ease: 'none', onUpdate: fmt }, t);
          t += d;
          tl.call(() => { c.li[i].className = 'cur ' + R.st[i]; $('.s', c.li[i]).textContent = STLB[R.st[i]]; D.sfx(R.st[i] === 'run' ? 'key' : 'thud'); }, null, t)
            .call(() => c.li[i].classList.remove('cur'), null, t + 0.5);
          t += 0.25;
        });
        tl.to(o, { m: 31 * 60, duration: 0.8, ease: 'none', onUpdate: fmt }, t)
          .call(() => { clockS.textContent = '주인 기상 · 결과'; c.say(R); if (R.cost) D.sfx('bell'); }, null, t + 0.8);
      };
      rail(track, (f) => c.set(f * 5));
      $('[data-act=run]', el).addEventListener('click', () => c.play());
      c.lv = -1; c.set(5, true); c.paint(null);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.nt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.gg', el), { x: -40, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.5)
        .from($$('.gg s', el), { scaleX: 0, stagger: 0.25, duration: 0.8, ease: 'power3.out' }, 0.7)
        .from($('.nt-ill', el), { y: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.4)
        .from($('.nt-clock', el), { opacity: 0, duration: 0.4 }, 0.8)
        .from(c.li, { x: 40, opacity: 0, stagger: 0.08, duration: 0.4, clearProps: 'transform,opacity' }, 0.9)
        .from($('.nt-ctl', el), { y: 30, opacity: 0, duration: 0.5 }, 1.4)
        .from($('.nt-src', el), { opacity: 0, duration: 0.4 }, 1.7);
      return [tl];
    },
    enter(el, c) { c.stop(); c.lv = -1; c.set(5, true); c.paint(null); $('.nt-msg', el).innerHTML = ''; $('.nt-clock b', el).textContent = '23:00'; $('.nt-clock span', el).textContent = '주인 취침'; c.auto = gsap.delayedCall(1.9, () => c.play()); },
    leave(el, c) { c.stop(); if (c.auto) c.auto.kill(); },
  });

  /* ═════════ 06 협력하는 범재 ═════════ */
  const CREW = [
    { k: 'a', nm: '분석 에이전트', role: '시장 데이터를 모으고 기획안의 초안을 잡는다', lock: true },
    { k: 'c', nm: '비판 에이전트', role: '기획안의 허점을 찾고 예상 리스크를 공격한다' },
    { k: 'f', nm: '재무 에이전트', role: '예산 범위를 벗어나는 행위를 즉각 차단한다' },
    { k: 'e', nm: '윤리 에이전트', role: '사회적 물의를 일으키지 않을지 검토한다' },
  ];
  D.define('team', {
    build(el, c) {
      const ol = $('.tm-lines', el), crew = $('.tm-crew', el), res = $('.tm-res', el);
      ol.innerHTML = ALG.LINES.map((l, i) => `<li><span class="n mono">${i + 1}</span><span class="tx">${l.tx}</span><span class="fl"></span></li>`).join('');
      crew.innerHTML = CREW.map((a) => `<button class="tm-ag${a.lock ? ' lock' : ''}" data-k="${a.k}"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28"/><circle class="ey" cx="24" cy="30" r="4"/><circle class="ey" cx="40" cy="30" r="4"/></svg><span><b>${a.nm}</b><small>${a.role}</small></span><span class="k mono">${a.lock ? '' : '0'}</span></button>`).join('');
      c.li = $$('li', ol); c.ag = Object.fromEntries($$('.tm-ag', el).map((b) => [b.dataset.k, b]));
      c.on = { c: true, f: true, e: true };
      c.paintOn = () => ['c', 'f', 'e'].forEach((k) => c.ag[k].classList.toggle('off', !c.on[k]));
      c.clear = () => {
        if (c.run) c.run.kill(); c.run = null;
        c.li.forEach((li) => { li.className = ''; $('.fl', li).textContent = ''; });
        ['c', 'f', 'e'].forEach((k) => { $('.k', c.ag[k]).textContent = '0'; c.ag[k].classList.remove('work'); });
        res.innerHTML = '';
      };
      c.review = (solo) => {
        c.clear(); D.sfx('key');
        const R = ALG.review(c.on), tl = gsap.timeline(); c.run = tl;
        const order = solo ? ['a'] : ['c', 'f', 'e'].filter((k) => c.on[k]);
        let t = 0;
        order.forEach((k) => {
          tl.call(() => { Object.values(c.ag).forEach((b) => b.classList.toggle('work', b === c.ag[k])); }, null, t);
          c.li.forEach((li, i) => {
            tl.call(() => li.classList.add('scan'), null, t + i * 0.07).call(() => li.classList.remove('scan'), null, t + i * 0.07 + 0.14);
            if (ALG.LINES[i].f === k) tl.call(() => { li.classList.add('caught'); $('.fl', li).textContent = `${ALG.NM[k]}: ${ALG.LINES[i].lb}`; $('.k', c.ag[k]).textContent = R.by[k]; D.sfx('tick'); }, null, t + i * 0.07 + 0.14);
          });
          t += 0.7;
        });
        tl.call(() => {
          Object.values(c.ag).forEach((b) => b.classList.remove('work'));
          c.li.forEach((li, i) => { if (R.res[i] === 'miss') { li.classList.add('miss'); $('.fl', li).textContent = '그대로 나감'; } });
          res.innerHTML = solo
            ? `자기 초안을 혼자 검토한 결과 — 허점 ${R.flaws}개 중 <b>0</b>개. 혼자 일하는 에이전트는 자신의 실수를 알아채기 어렵습니다.`
            : R.caught === R.flaws ? `허점 ${R.flaws}개를 <b>모두</b> 잡았습니다. 각기 다른 역할이 서로를 견제합니다.`
              : `허점 ${R.flaws}개 중 <b>${R.caught}</b>개를 잡았습니다. 빠진 역할의 몫은 그대로 세상에 나갑니다.`;
          D.sfx(R.caught === R.flaws && !solo ? 'bell' : 'thud');
        }, null, t + 0.1);
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.tm-ag'), a = e.target.closest('[data-act]');
        if (b && !b.classList.contains('lock')) { c.on[b.dataset.k] = !c.on[b.dataset.k]; c.paintOn(); c.clear(); D.sfx('flip'); }
        else if (a && a.dataset.act === 'run') c.review(false);
        else if (a && a.dataset.act === 'solo') { c.on = { c: false, f: false, e: false }; c.paintOn(); c.review(true); }
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.tm-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.tm-doc', el), { y: 60, rotation: -2, opacity: 0, duration: 0.7 }, 0.3)
        .from(c.li, { opacity: 0, x: -20, stagger: 0.06, duration: 0.3 }, 0.7)
        .from(Object.values(c.ag), { x: 60, opacity: 0, stagger: 0.1, duration: 0.45, clearProps: 'transform,opacity' }, 0.6)
        .from($('.tm-act', el), { y: 20, opacity: 0, duration: 0.4 }, 1.2)
        .from($('.tm-quote', el), { opacity: 0, duration: 0.5 }, 1.4);
      hl(tl, $('.tm-quote .hl', el), 1.7);
      tl.from($('.tm-src', el), { opacity: 0, duration: 0.4 }, 1.6);
      return [tl];
    },
    enter(el, c) { c.on = { c: true, f: true, e: true }; c.paintOn(); c.clear(); },
    leave(el, c) { if (c.run) c.run.kill(); },
  });

  /* ═════════ 07 끝나지 않는 토론 ═════════ */
  const SEAT = { a: [150, 250], f: [610, 250], c: [380, 420], o: [380, 96] };
  const NLX = (v) => 70 + v * 52;   // 0~12억 → x
  D.define('debate', {
    build(el, c) {
      const svg = $('.db-table', el), log = $('.db-log', el), rEl = $('.db-r', el), tEl = $('.db-t', el), cEl = $('.db-c', el), orch = $('.db-orch input', el), pri = $('.db-pri', el);
      S(svg, 'ellipse', { class: 'db-tb', cx: 380, cy: 250, rx: 170, ry: 92 });
      S(svg, 'text', { x: 380, y: 222, 'text-anchor': 'middle', style: 'font:700 20px var(--sans);fill:var(--soft)' }).textContent = '광고 예산은?';
      c.mid = S(svg, 'text', { x: 380, y: 284, 'text-anchor': 'middle', style: 'font:700 52px var(--mono);fill:var(--ink)' }); c.mid.textContent = '?';
      c.seat = {}; c.bub = {};
      Object.entries(SEAT).forEach(([k, [x, y]]) => {
        const g = S(svg, 'g', { class: k === 'o' ? 'db-o' : 'db-seat' });
        if (k === 'o') {
          S(g, 'circle', { cx: x, cy: y, r: 46 }); S(g, 'path', { d: `M${x - 18} ${y + 18}L${x + 22} ${y - 22}` });
          S(g, 'text', { x, y: y - 58, 'text-anchor': 'middle' }).textContent = '오케스트레이터';
        } else {
          S(g, 'circle', { cx: x, cy: y, r: 52 });
          S(g, 'text', { class: 'nm', x, y: y + 9, 'text-anchor': 'middle' }).textContent = ALG.NM[k];
          S(g, 'text', { class: 'cn', x, y: y + 80, 'text-anchor': 'middle' }).textContent = { a: '8억 이상', f: '5억 이하', c: '6억 이상' }[k];
        }
        c.seat[k] = g;
        const b = S(svg, 'g', { class: 'db-bub', opacity: 0 }), bx = k === 'f' ? x - 40 : k === 'o' ? x + 60 : x - 120;
        S(b, 'rect', { x: bx, y: y - 104, width: 160, height: 46, rx: 10 });
        const bt = S(b, 'text', { x: bx + 80, y: y - 73, 'text-anchor': 'middle' });
        c.bub[k] = { b, bt };
      });
      // 수직선: 세 조건의 구간
      const nl = S(svg, 'g', { class: 'db-nl' });
      S(nl, 'path', { d: `M${NLX(0)} 600H${NLX(12)}` });
      for (let v = 0; v <= 12; v += 2) { S(nl, 'path', { d: `M${NLX(v)} 594V606` }); S(nl, 'text', { x: NLX(v), y: 630, 'text-anchor': 'middle' }).textContent = v + (v === 12 ? '억' : ''); }
      [['a', 528], ['c', 552], ['f', 576]].forEach(([k, y]) => {
        const iv = ALG.IV[k];
        S(svg, 'line', { class: 'db-iv ' + k, x1: NLX(iv[0]), y1: y, x2: NLX(iv[1]), y2: y });
        S(svg, 'text', { class: 'db-ivt', x: NLX(iv[1]) + 12, y: y + 6, style: 'fill:var(--soft)' }).textContent = `${ALG.NM[k]} ${k === 'f' ? '5억 이하' : iv[0] + '억 이상'}`;
      });
      c.pick = S(svg, 'circle', { class: 'db-pick', r: 11, cx: NLX(6), cy: 600, opacity: 0 });
      c.sync = () => { const on = orch.checked; gsap.to(c.seat.o, { opacity: on ? 1 : 0.12, duration: 0.3 }); pri.classList.toggle('dim', !on); };
      c.clear = () => {
        if (c.run) c.run.kill(); c.run = null;
        Object.values(c.bub).forEach((x) => gsap.set(x.b, { opacity: 0 }));
        Object.values(c.seat).forEach((g) => g.classList.remove('talk'));
        log.innerHTML = ''; c.mid.textContent = '?'; c.mid.style.fill = ''; rEl.textContent = '0'; tEl.textContent = '0'; cEl.textContent = '—'; gsap.set(c.pick, { opacity: 0 });
      };
      c.play = () => {
        c.clear(); const p = $('.db-pri .chip.on', el).dataset.p, R = ALG.debate(orch.checked, p);
        const tl = gsap.timeline(); c.run = tl; let tok = 0;
        R.turns.forEach((t, i) => {
          const at = i * 0.55;
          tl.call(() => {
            Object.entries(c.seat).forEach(([k, g]) => g.classList.toggle('talk', k === t.who));
            Object.entries(c.bub).forEach(([k, x]) => gsap.to(x.b, { opacity: k === t.who ? 1 : 0, duration: 0.15 }));
            c.bub[t.who].bt.textContent = `→ ${t.val}억`;
            gsap.to(c.pick, { attr: { cx: NLX(t.val) }, opacity: 1, duration: 0.3 }); c.mid.textContent = t.val + '억'; c.mid.style.fill = t.who === 'o' ? 'var(--red)' : 'var(--ink)';
            tok += t.tok; tEl.textContent = tok.toLocaleString('ko-KR'); rEl.textContent = t.rd;
            const li = document.createElement('li'); li.className = t.who; li.innerHTML = `<b>${ALG.NM[t.who]}</b>${t.tx}`; log.appendChild(li);
            while (log.children.length > 9) log.firstChild.remove();
            D.sfx(t.who === 'o' ? 'bell' : 'tick');
          }, null, at);
        });
        tl.call(() => {
          Object.values(c.seat).forEach((g) => g.classList.remove('talk'));
          cEl.textContent = R.done ? `${R.val}억으로 결정` : '결론 없음';
          if (!R.done) { const li = document.createElement('li'); li.innerHTML = '<b>…</b>라운드 8까지 같은 말이 돌고 돕니다. 토큰만 쌓입니다.'; log.appendChild(li); D.sfx('thud'); }
        }, null, R.turns.length * 0.55 + 0.2);
      };
      orch.addEventListener('change', () => { c.sync(); c.clear(); D.sfx('flip'); });
      el.addEventListener('click', (e) => {
        const ch = e.target.closest('.db-pri .chip'), a = e.target.closest('[data-act=run]');
        if (ch) { $$('.db-pri .chip', el).forEach((x) => x.classList.toggle('on', x === ch)); c.clear(); D.sfx('flip'); }
        else if (a) c.play();
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.db-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.db-tb', el), { scale: 0.6, opacity: 0, transformOrigin: '380px 250px', duration: 0.6, ease: 'back.out(1.6)' }, 0.3)
        .from(['a', 'f', 'c'].map((k) => c.seat[k]), { scale: 0, transformOrigin: (i) => { const s = SEAT[['a', 'f', 'c'][i]]; return `${s[0]}px ${s[1]}px`; }, stagger: 0.1, duration: 0.45, ease: 'back.out(2.4)' }, 0.5)
        .from($$('.db-iv', el), { opacity: 0, stagger: 0.12, duration: 0.5 }, 0.9)
        .from($$('.db-side > *', el), { x: 50, opacity: 0, stagger: 0.07, duration: 0.45 }, 0.6)
        .from($('.db-src', el), { opacity: 0, duration: 0.4 }, 1.4);
      return [tl];
    },
    enter(el, c) { $('.db-orch input', el).checked = false; $$('.db-pri .chip', el).forEach((x, i) => x.classList.toggle('on', !i)); c.sync(); c.clear(); c.auto = gsap.delayedCall(2.0, () => c.play()); },
    leave(el, c) { if (c.run) c.run.kill(); if (c.auto) c.auto.kill(); },
  });

  /* ═════════ 08 지휘자: 분해 · 모델 배정 · 일정 ═════════ */
  const GX0 = 120, GK = (1280 - 150) / 14, LH = 50, LG = 8, GT = 6;
  D.define('conductor', {
    build(el, c) {
      const svg = $('.cd-gantt', el), msg = $('.cd-msg', el);
      c.n = 3; c.models = ALG.autoModels();
      const lanes = S(svg, 'g'), deps = S(svg, 'g'), tasks = S(svg, 'g');
      c.lanes = [0, 1, 2, 3].map((i) => {
        const g = S(lanes, 'g');
        S(g, 'rect', { class: 'cd-lane', x: GX0, y: GT + i * (LH + LG), width: 1280 - GX0 - 20, height: LH, rx: 6 });
        S(g, 'text', { class: 'cd-ln', x: GX0 - 12, y: GT + i * (LH + LG) + 31, 'text-anchor': 'end' }).textContent = `에이전트 ${i + 1}`;
        return g;
      });
      const AY = GT + 4 * (LH + LG) + 4;
      S(svg, 'path', { class: 'cd-ax', d: `M${GX0} ${AY}H${1280 - 20}` });
      for (let h = 0; h <= 14; h += 2) { S(svg, 'path', { class: 'cd-ax', d: `M${GX0 + h * GK} ${AY}v8` }); S(svg, 'text', { class: 'cd-axt', x: GX0 + h * GK, y: AY + 26, 'text-anchor': 'middle' }).textContent = h + (h === 14 ? '시간' : ''); }
      S(svg, 'rect', { x: 120, y: AY + 36, width: 22, height: 16, rx: 3, style: 'fill:color-mix(in srgb,var(--ink) 16%,var(--card));stroke:var(--ink);stroke-width:2' });
      S(svg, 'text', { class: 'cd-leg', x: 150, y: AY + 50 }).textContent = '고성능 모델';
      S(svg, 'rect', { x: 270, y: AY + 36, width: 22, height: 16, rx: 3, style: 'fill:color-mix(in srgb,var(--sky) 38%,var(--card));stroke:var(--ink);stroke-width:2' });
      S(svg, 'text', { class: 'cd-leg', x: 300, y: AY + 50 }).textContent = '가벼운 모델';
      S(svg, 'circle', { cx: 430, cy: AY + 44, r: 6, style: 'fill:var(--red)' });
      S(svg, 'text', { class: 'cd-leg', x: 444, y: AY + 50 }).textContent = '어려운 과업 · 막대를 눌러 모델 바꾸기';
      c.tk = {};
      ALG.TASKS.forEach((t) => {
        const g = S(tasks, 'g', { class: 'cd-tk', 'data-id': t.id });
        const r = S(g, 'rect', { x: GX0, y: GT, width: 40, height: LH - 8, rx: 6 });
        const nm = S(g, 'text', { class: 'nm', x: GX0, y: GT + 22 }); nm.textContent = t.nm;
        const md = S(g, 'text', { class: 'md', x: GX0, y: GT + 44 });
        const df = t.hard ? S(g, 'circle', { class: 'df', r: 5.5, cx: 0, cy: 0 }) : null;
        c.tk[t.id] = { g, r, nm, md, df, name: t.nm };
      });
      void deps;
      c.render = (anim) => {
        const R = ALG.schedule(c.models, c.n), A = ALG.schedule(ALG.autoModels(), c.n), d = anim ? 0.5 : 0;
        c.lanes.forEach((g, i) => gsap.to(g, { opacity: i < c.n ? 1 : 0.15, duration: d }));
        R.out.forEach((o) => {
          const T = c.tk[o.id], x = GX0 + o.s * GK + 2, w = Math.max(8, o.dur * GK - 4), y = GT + o.a * (LH + LG) + 4;
          T.g.setAttribute('class', `cd-tk ${o.md}${o.bad ? ' bad' : ''}`);
          gsap.to(T.r, { attr: { x, y, width: w }, duration: d, ease: 'power2.inOut' });
          if (T.df) gsap.to(T.df, { attr: { cx: x + w - 10, cy: y + 10 }, duration: d, ease: 'power2.inOut' });
          /* 짧은 막대: 이름이 한 줄에 안 들어가면 두 줄로, 그래도 안 되면 뒤가 빈 막대는 오른쪽 바깥에 */
          const parts = T.name.split(' '), md = o.bad ? '품질 미달' : o.md === 'hi' ? '고성능' : '가벼운';
          const fit1 = w > T.name.length * 17 + 10, fit2 = parts.length > 1 && w > Math.max(...parts.map((p) => p.length)) * 17 + 12;
          const free = !R.out.some((q) => q !== o && q.a === o.a && q.s >= o.s + o.dur - 1e-6);
          let nx = x + 9, ny = y + 20, mx = x + 9, my = y + 36;
          T.md.classList.remove('nm2'); T.nm.classList.remove('out', 'two');
          if (fit1) { T.nm.textContent = T.name; T.md.textContent = md; T.md.style.opacity = w > 74 ? 1 : 0; }
          else if (fit2) { T.nm.textContent = parts[0]; T.md.textContent = parts.slice(1).join(' '); T.md.classList.add('nm2'); T.nm.classList.add('two'); T.md.style.opacity = 1; ny = y + 19; my = y + 37; }
          else if (free) { T.nm.textContent = T.name; T.nm.classList.add('out'); nx = x + w + 10; ny = y + 28; T.md.textContent = md; T.md.style.opacity = 0; }
          else { T.nm.textContent = T.name; T.md.textContent = md; T.md.style.opacity = 0; }
          T.nm.style.opacity = fit1 || fit2 || free ? 1 : 0;
          gsap.to(T.nm, { attr: { x: nx, y: ny }, duration: d, ease: 'power2.inOut' });
          gsap.to(T.md, { attr: { x: mx, y: my }, duration: d, ease: 'power2.inOut' });
        });
        $('.cd-time', el).textContent = R.time + '시간'; $('.cd-cost', el).textContent = R.cost;
        const q = $('.cd-q', el); q.textContent = R.bad.length ? `미달 ${R.bad.length}건` : '통과'; q.className = 'cd-q ' + (R.bad.length ? 'bad' : 'ok');
        const isAuto = ALG.TASKS.every((t) => c.models[t.id] === (t.hard ? 'hi' : 'lo'));
        if (R.bad.length) msg.innerHTML = `<b>품질 미달 ${R.bad.length}건</b> — 어려운 과업(${R.bad.map((b) => b.nm).join(', ')})을 가벼운 모델에 맡겼습니다. 빠르고 싸지만 믿을 수 없습니다.`;
        else if (!isAuto) msg.innerHTML = `품질은 통과. 하지만 쉬운 일까지 고성능에 맡겨 비용이 오케스트레이터 배정의 <b>${(R.cost / A.cost).toFixed(1)}배</b>, 시간도 ${R.time}시간.`;
        else msg.innerHTML = `<b>어려운 과업엔 고성능, 쉬운 과업엔 가벼운 모델.</b> 동시에 할 수 있는 일은 나눠서 — 에이전트 ${c.n}명이 ${R.time}시간, 비용 ${R.cost}.`;
        $('.cd-n b', el).textContent = c.n;
      };
      el.addEventListener('click', (e) => {
        const g = e.target.closest('.cd-tk'), a = e.target.closest('[data-act]'), nb = e.target.closest('.cd-nb');
        if (g) { const id = g.dataset.id; c.models[id] = c.models[id] === 'hi' ? 'lo' : 'hi'; D.sfx('tick'); c.render(true); }
        else if (nb) { c.n = D.clamp(c.n + +nb.dataset.d, 1, 4); D.sfx('tick'); c.render(true); }
        else if (a) {
          const m = a.dataset.act;
          c.models = m === 'auto' ? ALG.autoModels() : Object.fromEntries(ALG.TASKS.map((t) => [t.id, m]));
          D.sfx(m === 'auto' ? 'bell' : 'flip'); c.render(true);
        }
      });
      c.render(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cd-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.cd-roles li', el), { x: -40, opacity: 0, stagger: 0.12, duration: 0.45 }, 0.4);
      hl(tl, $$('.cd-roles .hl', el), 0.8, { stagger: 0.15 });
      tl.from($('.cd-score', el), { y: -30, opacity: 0, duration: 0.5 }, 0.5)
        .from($('.cd-bar', el), { opacity: 0, y: 20, duration: 0.4 }, 0.9)
        .from(c.lanes, { opacity: 0, stagger: 0.06, duration: 0.3 }, 1.0)
        .from(ALG.TASKS.map((t) => c.tk[t.id].g), { opacity: 0, y: -60, stagger: 0.08, duration: 0.45, ease: 'back.out(1.6)' }, 1.2)
        .from($('.cd-met', el), { x: 40, opacity: 0, duration: 0.5 }, 1.5)
        .from($('.cd-src', el), { opacity: 0, duration: 0.4 }, 1.8);
      const s1 = D.tl(); tap(s1, $('.cd-fw', el), 0, { rotation: 4 });
      return [tl, s1];
    },
    enter(el, c) { c.n = 3; c.models = ALG.autoModels(); c.render(false); },
  });

  /* ═════════ 09 MCP: 플러그 모양을 하나로 ═════════ */
  const TOOLS = [['구글 캘린더', 'sq'], ['슬랙', 'ci'], ['깃허브', 'tr'], ['메일', 'hx'], ['지도', 'di'], ['문서', 'st']];
  const PLUG = {
    sq: (x, y) => `M${x - 34} ${y - 14}h26v28h-26z`, ci: (x, y) => `M${x - 21} ${y}m-14 0a14 14 0 1 0 28 0a14 14 0 1 0 -28 0`,
    tr: (x, y) => `M${x - 36} ${y}L${x - 8} ${y - 17}V${y + 17}Z`, hx: (x, y) => `M${x - 36} ${y}l7 -14h14l7 14l-7 14h-14z`,
    di: (x, y) => `M${x - 36} ${y}l14 -16l14 16l-14 16z`, st: (x, y) => `M${x - 36} ${y - 15}h28l-8 15l8 15h-28z`,
    std: (x, y) => `M${x - 38} ${y - 16}h30v32h-30zM${x - 46} ${y - 8}h8M${x - 46} ${y + 8}h8`,
  };
  const CODE = (nm) => `// ${nm} 전용 연결 코드\nkey = ${nm}_인증서()\n자료 = ${nm}_API.불러오기(key)\nAI용 = 형식_바꾸기(자료)\n오류처리(${nm}_규칙)`;
  D.define('mcp', {
    build(el, c) {
      const svg = $('.mc-svg', el), cnt = $('.mc-cnt b', el), code = $('.mc-code', el), msg = $('.mc-msg', el), addB = $('[data-act=add]', el);
      const ai = S(svg, 'g', { class: 'mc-ai' });
      S(ai, 'rect', { x: 30, y: 170, width: 250, height: 220, rx: 18 });
      S(ai, 'text', { x: 155, y: 270, 'text-anchor': 'middle' }).textContent = 'AI';
      S(ai, 'text', { x: 155, y: 312, 'text-anchor': 'middle', style: 'font:700 22px var(--sans);fill:var(--soft)' }).textContent = '에이전트';
      c.hub = S(ai, 'rect', { class: 'sk', x: 270, y: 255, width: 40, height: 50, rx: 6, opacity: 0 });
      c.hubT = S(svg, 'text', { x: 290, y: 240, 'text-anchor': 'middle', style: 'font:700 20px var(--mono);fill:var(--red)', opacity: 0 }); c.hubT.textContent = 'MCP';
      c.cords = S(svg, 'g'); c.tg = S(svg, 'g');
      c.std = 0; c.n = 3; c.conn = new Set(); c.codes = 0;
      const Y = (i, n) => 280 + (i - (n - 1) / 2) * 84;
      c.draw = () => {
        c.tg.innerHTML = ''; c.cords.innerHTML = '';
        c.tools = TOOLS.slice(0, c.n).map(([nm, sh], i) => {
          const y = Y(i, c.n), g = S(c.tg, 'g', { class: 'mc-tool' + (c.std ? ' std' : '') + (c.conn.has(i) ? ' on' : ''), 'data-i': i });
          S(g, 'rect', { class: 'bx', x: 900, y: y - 32, width: 290, height: 64, rx: 10 });
          S(g, 'text', { x: 1045, y: y + 8, 'text-anchor': 'middle' }).textContent = nm;
          S(g, 'path', { class: 'pl', d: PLUG[c.std ? 'std' : sh](900, y) });
          if (c.conn.has(i)) {
            if (c.std) S(c.cords, 'path', { class: 'mc-cord', d: `M310 280C560 280 620 ${y} 850 ${y}` });
            else {
              const ay = 280 + (y - 280) * 0.6;
              S(c.cords, 'path', { class: 'mc-cord', d: `M280 ${280 + (i - (c.n - 1) / 2) * 30}C400 ${ay} 440 ${ay} 520 ${ay}M640 ${ay}C720 ${ay} 760 ${y} 850 ${y}` });
              S(c.cords, 'rect', { class: 'mc-ad', x: 520, y: ay - 24, width: 120, height: 48, rx: 6 });
              S(c.cords, 'text', { x: 580, y: ay + 7, 'text-anchor': 'middle', style: 'font:700 17px var(--mono);fill:var(--soft)' }).textContent = `코드 #${[...c.conn].indexOf(i) + 1}`;
            }
          }
          return g;
        });
        gsap.set([c.hub, c.hubT], { opacity: c.std ? 1 : 0 });
        cnt.textContent = c.std ? 0 : c.conn.size;
        addB.disabled = c.n >= TOOLS.length;
      };
      c.plug = (i) => {
        if (c.conn.has(i)) return;
        c.conn.add(i); const nm = TOOLS[i][0];
        if (c.std) {
          code.textContent = `// MCP 표준 설정 — 한 번이면 된다\nmcp.연결(${nm})\n// 같은 모양의 플러그라 새 코드가 필요 없다`;
          msg.innerHTML = `${nm}도 <b>같은 모양의 플러그</b>로 바로 꽂힙니다. 한 번의 설정으로 도구 ${c.conn.size}개.`;
        } else {
          code.textContent = CODE(nm);
          msg.innerHTML = `${nm}의 플러그는 모양이 다릅니다. 서비스마다 <b>별도의 연결 코드</b>를 만들어야 했습니다 — 지금까지 ${c.conn.size}개.`;
        }
        c.draw(); D.sfx(c.std ? 'bell' : 'key');
        gsap.from($$('.mc-cord', svg).slice(-1), { opacity: 0, duration: 0.4 });
        gsap.from(code, { opacity: 0.2, duration: 0.4 });
      };
      c.reset = () => { c.n = 3; c.conn = new Set(); code.textContent = ''; msg.innerHTML = '오른쪽 도구를 눌러 AI에 꽂아 보세요.'; c.draw(); };
      el.addEventListener('click', (e) => {
        const t = e.target.closest('.mc-tool'), tab = e.target.closest('.mc-tabs .chip'), a = e.target.closest('[data-act]');
        if (t) c.plug(+t.dataset.i);
        else if (tab) {
          c.std = +tab.dataset.v; $$('.mc-tabs .chip', el).forEach((x) => x.classList.toggle('on', x === tab));
          const k = c.conn.size; c.conn = new Set(); code.textContent = '';
          msg.innerHTML = c.std ? '이제 모든 도구의 플러그가 <b>같은 모양</b>입니다. 도구를 눌러 보세요.' : '도구마다 플러그 모양이 다릅니다. 도구를 눌러 보세요.';
          c.draw(); D.sfx('flip'); void k;
          gsap.from($$('.mc-tool .pl', svg), { scale: 0.3, transformOrigin: '50% 50%', stagger: 0.06, duration: 0.4, ease: 'back.out(2.5)' });
        } else if (a && a.dataset.act === 'add' && c.n < TOOLS.length) { c.n++; c.draw(); D.sfx('tick'); gsap.from(c.tools[c.n - 1], { x: 80, opacity: 0, duration: 0.4 }); }
        else if (a && a.dataset.act === 'reset') { c.reset(); D.sfx('flip'); }
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mc-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.mc-tabs', el), { y: 20, opacity: 0, duration: 0.4 }, 0.4)
        .from(ai, { x: -60, opacity: 0, duration: 0.6 }, 0.4)
        .from(c.tg, { x: 80, opacity: 0, duration: 0.6 }, 0.6)
        .from($('.mc-side', el), { y: 30, opacity: 0, duration: 0.5 }, 0.8)
        .from($('.mc-msg', el), { opacity: 0, duration: 0.4 }, 1.0)
        .from($('.mc-src', el), { opacity: 0, duration: 0.4 }, 1.2);
      const s1 = D.tl(); tap(s1, $('.mc-usb', el), 0, { rotation: -4 }); hl(s1, $('.mc-usb .hl', el), 0.4);
      return [tl, s1];
    },
    enter(el, c) {
      c.std = 0; $$('.mc-tabs .chip', el).forEach((x, i) => x.classList.toggle('on', !i)); c.reset();
      c.auto = gsap.delayedCall(2.2, () => { if (!c.conn.size) c.plug(0); });
    },
    leave(el, c) { if (c.auto) c.auto.kill(); },
  });

  /* ═════════ 10 전화기 두 대 ═════════ */
  D.define('phone', {
    build(el, c) {
      const cv = $('.ph-cv', el), g = cv.getContext('2d'), knob = $('.ph-knob', el), fill = $('.ph-fill', el), track = $('.ph-track', el), sw = $('.ph-sw input', el);
      track.classList.add('rail');
      const TW = 300;
      c.n = 2;
      c.draw = () => {
        const n = c.n, hub = sw.checked, W = 1240, cx = 620, cy = 620, R = 540;
        g.clearRect(0, 0, W, W);
        const P = Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
        g.lineCap = 'round';
        if (hub) {
          g.strokeStyle = D.rgba('ink', 0.55); g.lineWidth = n > 40 ? 2 : 4;
          P.forEach(([x, y]) => { g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke(); });
          g.fillStyle = D.color('card'); g.strokeStyle = D.color('red'); g.lineWidth = 8;
          g.beginPath(); g.roundRect(cx - 90, cy - 60, 180, 120, 18); g.fill(); g.stroke();
          g.fillStyle = D.color('ink'); g.font = '900 34px Pretendard Variable, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('교환기', cx, cy);
        } else {
          g.strokeStyle = D.rgba('red', Math.min(0.85, 26 / n)); g.lineWidth = n > 30 ? 1.2 : 3;
          for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { g.beginPath(); g.moveTo(P[i][0], P[i][1]); g.lineTo(P[j][0], P[j][1]); g.stroke(); }
        }
        const r = n <= 12 ? 30 : n <= 40 ? 16 : 9;
        P.forEach(([x, y]) => {
          g.fillStyle = D.color('card'); g.strokeStyle = D.color('ink'); g.lineWidth = r > 20 ? 6 : 4;
          g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
          if (r > 20) { g.lineWidth = 6; g.beginPath(); g.arc(x, y + 4, 13, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
        });
        const w = ALG.wires(n, hub);
        $('.ph-n b', el).textContent = n; $('.ph-w b', el).textContent = w.toLocaleString('ko-KR');
        $('.ph-f', el).textContent = hub ? `전화기마다 교환기로 한 줄씩 = ${n}개` : `${n} × ${n - 1} ÷ 2 = ${w.toLocaleString('ko-KR')}개`;
        const f = (n - 2) / 98; gsap.set(knob, { x: f * TW }); gsap.set(fill, { scaleX: f });
      };
      c.setN = (n) => { n = D.clamp(Math.round(n), 2, 100); if (n !== c.n) { c.n = n; c.draw(); if (n % 4 === 0) D.sfx('tick'); } };
      rail(track, (f) => { if (c.tw) c.tw.kill(); c.setN(2 + f * 98); });
      c.go = (to, d = 1.2) => { if (c.tw) c.tw.kill(); const o = { n: c.n }; c.tw = gsap.to(o, { n: to, duration: d, ease: 'power2.inOut', onUpdate: () => c.setN(o.n) }); };
      el.addEventListener('click', (e) => { const ch = e.target.closest('.ph-jump .chip'); if (ch) { $$('.ph-jump .chip', el).forEach((x) => x.classList.toggle('on', x === ch)); c.go(+ch.dataset.n); } });
      sw.addEventListener('change', () => { c.draw(); D.sfx(sw.checked ? 'bell' : 'flip'); });
      c.draw();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ph-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ph-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.4);
      hl(tl, $('.ph-lead .hl', el), 0.9);
      tl.from(cv, { scale: 0.85, opacity: 0, duration: 0.7 }, 0.5)
        .from($$('.ph-side > *', el), { x: 40, opacity: 0, stagger: 0.07, duration: 0.4 }, 0.7)
        .from($('.ph-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.4);
      const s1 = D.tl(); tap(s1, $('.ph-now', el), 0, { rotation: -4 }); hl(s1, $('.ph-now .hl', el), 0.4);
      return [tl, s1];
    },
    enter(el, c) { if (c.tw) c.tw.kill(); $('.ph-sw input', el).checked = false; $$('.ph-jump .chip', el).forEach((x) => x.classList.remove('on')); c.n = 2; c.draw(); c.auto = gsap.delayedCall(1.6, () => c.go(10, 1.4)); },
    leave(el, c) { if (c.tw) c.tw.kill(); if (c.auto) c.auto.kill(); },
  });

  /* ═════════ 11 A2A ═════════ */
  const HOTELS = [['후보 1', '1박 18만 원'], ['후보 2', '1박 24만 원'], ['후보 3', '1박 31만 원'], ['후보 4', '1박 15만 원']];
  D.define('a2a', {
    build(el, c) {
      const box = $('.aa-msgs', el), go = $('[data-act=go]', el), sw = $('.aa-sw input', el), dot = $('.aa-dot', el);
      const dl = (o, need) => `<dl>${Object.entries(o).map(([k, v]) => `<dt>${k}</dt><dd class="${need && !need.includes(k) ? 'x' : ''}">${v}</dd>`).join('')}</dl>`;
      const card = (side, head, say, extra = '', err = false) => `<div class="aa-m ${side}${err ? ' err' : ''}"><header>${head}</header><p class="say">${say}</p>${extra}</div>`;
      const fly = (dir) => gsap.fromTo(dot, { attr: { cx: dir > 0 ? 40 : 1140 }, opacity: 1 }, { attr: { cx: dir > 0 ? 1140 : 40 }, duration: 0.6, ease: 'power2.inOut', onComplete: () => gsap.set(dot, { opacity: 0 }) });
      const LB = ['① 작업 의뢰', '② 진행 상황 확인', '③ 결과물 받기'];
      c.reset = () => { c.k = 0; box.innerHTML = ''; go.textContent = LB[0]; go.disabled = false; gsap.set(dot, { opacity: 0 }); };
      c.next = () => {
        const a2a = sw.checked;
        if (c.k === 0) {
          const msg = a2a ? ALG.REQ.a2a : ALG.REQ.own, P = ALG.parse(msg);
          box.innerHTML = card('l', a2a ? '<b>A2A</b> · 작업 의뢰' : '가 회사 고유 형식', '“서울에서 파리, 7월 5일 도착인데 호텔 좀 잡아줘”', dl(msg));
          fly(1); D.sfx('key');
          gsap.delayedCall(0.7, () => {
            if (P.ok) box.insertAdjacentHTML('beforeend', card('r', '<b>A2A</b> · 접수', '작업을 받았습니다. 필요한 칸이 모두 있습니다.', dl({ 상태: '접수됨', 도시: msg.도시, 체크인: msg.체크인 })));
            else box.insertAdjacentHTML('beforeend', card('r', '나 회사 고유 형식', '?? 해석할 수 없는 요청입니다.', `<dl><dt>받은 칸</dt><dd>${Object.keys(msg).join(', ')}</dd><dt>필요한 칸</dt><dd class="x">${P.miss.join(', ')}</dd></dl>`, true));
            D.sfx(P.ok ? 'tick' : 'thud');
            if (!P.ok) { go.disabled = true; go.textContent = '대화가 끊겼습니다'; } else { c.k = 1; go.textContent = LB[1]; }
          });
        } else if (c.k === 1) {
          box.innerHTML = card('l', '<b>A2A</b> · 진행 상황 확인', '호텔 건, 어디까지 됐어?', dl({ 작업: '호텔 예약', 요청: '상태 알려줘' }));
          fly(1); D.sfx('key');
          gsap.delayedCall(0.7, () => { box.insertAdjacentHTML('beforeend', card('r', '<b>A2A</b> · 진행 중', '파리 7월 5일 체크인 가능한 곳을 찾는 중입니다.', dl({ 상태: '진행 중', 진척: '후보 검색' }))); fly(-1); D.sfx('tick'); c.k = 2; go.textContent = LB[2]; });
        } else if (c.k === 2) {
          box.innerHTML = card('r', '<b>A2A</b> · 결과물', '“오케이, 4개 후보를 찾았어. 가격은 이렇고 말이야”', `<div class="aa-cands">${HOTELS.map(([n, p], i) => `<button data-h="${i}">${n}<b>${p}</b></button>`).join('')}</div>`);
          fly(-1); D.sfx('bell'); c.k = 3; go.disabled = true; go.textContent = '후보를 골라 보세요';
        }
      };
      el.addEventListener('click', (e) => {
        const a = e.target.closest('[data-act]'), h = e.target.closest('.aa-cands button');
        if (a && a.dataset.act === 'go') c.next();
        else if (a && a.dataset.act === 'reset') { c.reset(); D.sfx('flip'); }
        else if (h) {
          $$('.aa-cands button', el).forEach((x) => x.classList.toggle('on', x === h));
          const old = $('.aa-m.l', box); if (old) old.remove();
          box.insertAdjacentHTML('afterbegin', card('l', '<b>A2A</b> · 확정', `${HOTELS[+h.dataset.h][0]}로 예약해 줘. 항공권과 날짜를 맞춰 둘게.`, ''));
          fly(1); D.sfx('key');
        }
      });
      sw.addEventListener('change', () => { c.reset(); D.sfx('flip'); });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.aa-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.aa-vs p', el), { x: 40, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.4)
        .from($('.aa-trade', el), { opacity: 0, duration: 0.5 }, 0.8);
      hl(tl, $('.aa-trade .hl', el), 1.1);
      tl.from($('.aa-ag.a', el), { x: -60, opacity: 0, duration: 0.5 }, 0.7)
        .from($('.aa-ag.b', el), { x: 60, opacity: 0, duration: 0.5 }, 0.8)
        .from($('.aa-ln', el), { opacity: 0, duration: 0.5 }, 1.0)
        .from($('.aa-ctl', el), { y: 20, opacity: 0, duration: 0.4 }, 1.2)
        .from($('.aa-src', el), { opacity: 0, duration: 0.4 }, 1.4);
      return [tl];
    },
    enter(el, c) { $('.aa-sw input', el).checked = true; c.reset(); c.auto = gsap.delayedCall(1.9, () => { if (!c.k) c.next(); }); },
    leave(el, c) { if (c.auto) c.auto.kill(); },
  });

  /* ═════════ 12 HTTP처럼 ═════════ */
  const HUB = [[150, 110], [710, 110], [150, 450], [710, 450]];
  const HUB0 = ['대학', '연구소', '연구소', '대학'], HUB1 = [['회계 에이전트', 'A2A'], ['법률 에이전트', 'A2A'], ['의료 상담 에이전트', 'A2A'], ['도구들', 'MCP']];
  D.define('http', {
    build(el, c) {
      const svg = $('.hp-hub', el), cap = $('.hp-cap', el);
      c.edges = HUB.map(([x, y]) => S(svg, 'path', { class: 'hp-e', d: `M430 280L${x} ${y}`, pathLength: 1 }));
      c.elab = HUB.map(([x, y]) => S(svg, 'text', { x: (430 + x) / 2 + (x < 430 ? -14 : 14), y: (280 + y) / 2 - 10, 'text-anchor': 'middle', style: 'font:700 18px var(--mono);fill:var(--red)' }));
      c.pcs = HUB.map(([x, y], i) => {
        const g = S(svg, 'g', { class: 'hp-pc' });
        if (i === 0) S(g, 'rect', { x: x - 60, y: y - 44, width: 120, height: 80, rx: 6 });
        else if (i === 1) S(g, 'path', { class: 'b', d: `M${x - 60} ${y + 36}L${x - 40} ${y - 44}H${x + 40}L${x + 60} ${y + 36}Z` });
        else if (i === 2) S(g, 'circle', { cx: x, cy: y, r: 50 });
        else S(g, 'rect', { x: x - 44, y: y - 50, width: 88, height: 100, rx: 20 });
        const t = S(g, 'text', { x, y: y + 80, 'text-anchor': 'middle' });
        return { g, t };
      });
      const cen = S(svg, 'g', { class: 'hp-c' });
      S(cen, 'rect', { x: 300, y: 230, width: 260, height: 100, rx: 14 });
      c.cT = S(cen, 'text', { x: 430, y: 276, 'text-anchor': 'middle' }); c.cS = S(cen, 'text', { class: 'sm', x: 430, y: 308, 'text-anchor': 'middle' });
      c.pk = HUB.map(() => S(svg, 'circle', { class: 'hp-pk', r: 8, cx: 430, cy: 280, opacity: 0 }));
      c.mode = (m) => {
        c.m = m;
        c.pcs.forEach((p, i) => { p.t.textContent = m ? HUB1[i][0] : HUB0[i]; p.t.style.fill = m ? 'var(--ink)' : ''; p.t.style.fontWeight = m ? 900 : ''; });
        c.elab.forEach((t, i) => { t.textContent = m ? HUB1[i][1] : 'HTTP'; });
        c.edges.forEach((e) => e.classList.toggle('on', !!m));
        c.cT.textContent = m ? '개인 비서 에이전트' : '브라우저 하나'; c.cS.textContent = m ? '우리의 복잡한 일상을 대신' : '전 세계의 정보로';
        cap.innerHTML = m ? '<span>MCP와 A2A는 <b>AI 에이전트 세계의 HTTP</b>가 되려 하고 있습니다.</span>' : '<span>제각기 다른 컴퓨터, <b>하나의 공통 규약</b> — HTTP</span>';
      };
      c.mode(0);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.hp-por', el), { scale: 0.7, rotation: -6, opacity: 0, duration: 0.6, ease: 'back.out(2)', clearProps: 'transform' }, 0.2)
        .from($('.hp-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.3)
        .from($('.hp-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.6);
      hl(tl, $('.hp-lead .hl', el), 1.1);
      tl.from(cen, { scale: 0.5, opacity: 0, transformOrigin: '430px 280px', duration: 0.5, ease: 'back.out(2)' }, 0.8);
      pen(tl, c.edges, 1.0, { stagger: 0.1, duration: 0.5 });
      tl.from(c.pcs.map((p) => p.g), { opacity: 0, scale: 0.6, transformOrigin: (i) => `${HUB[i][0]}px ${HUB[i][1]}px`, stagger: 0.1, duration: 0.4 }, 1.1)
        .from(c.elab, { opacity: 0, duration: 0.3 }, 1.6)
        .from(cap, { opacity: 0, duration: 0.4 }, 1.7);
      const s1 = D.tl();
      s1.to(c.pcs.map((p) => p.g), { opacity: 0, duration: 0.25 }, 0)
        .call(() => c.mode(D.step >= 1 ? 1 : 0), null, 0.27)
        .to(c.pcs.map((p) => p.g), { opacity: 1, duration: 0.3 }, 0.3)
        .fromTo(c.edges, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, autoRound: false, stagger: 0.1, duration: 0.5, immediateRender: false }, 0.3);
      const s2 = D.tl(); tap(s2, $('.hp-war', el), 0, { rotation: -4 }); hl(s2, $('.hp-war .hl', el), 0.4); tap(s2, $('.hp-env', el), 0.6, { rotation: 4 });
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { c.mode(atEnd ? 1 : 0); },
    step(n, c) { if (n === 0) c.mode(0); if (n === 1) c.mode(1); },
    live(el, c) {
      let k = 0;
      const id = setInterval(() => {
        const i = k++ % 4, p = c.pk[i], [x, y] = HUB[i], out = (k >> 2) % 2;
        gsap.fromTo(p, { attr: { cx: out ? 430 : x, cy: out ? 280 : y }, opacity: 1 }, { attr: { cx: out ? x : 430, cy: out ? y : 280 }, duration: 0.7, ease: 'none', onComplete: () => gsap.set(p, { opacity: 0 }) });
      }, 420);
      return () => { clearInterval(id); gsap.killTweensOf(c.pk); gsap.set(c.pk, { opacity: 0 }); };
    },
  });

  /* ═════════ 13 바이브 코딩: 말로 짓는 집 ═════════ */
  const ASK = [
    { k: 'f2', t: '“2층짜리 집을 지어달라”', bk: 1 }, { k: 'south', t: '“거실은 남향으로”', bk: 1 }, { k: 'roof', t: '“지붕은 뾰족하게”' },
    { k: 'tree', t: '“마당에 나무 한 그루”' }, { k: 'win', t: '“창문을 더 크게”' }, { k: 'f1', t: '“아니, 1층으로 바꿔줘”' },
  ];
  D.define('vibe', {
    build(el, c) {
      const chips = $('.vc-chips', el), house = $('.vc-house', el), loop = $('.vc-loop', el), cnt = $('.vc-cnt b', el);
      chips.innerHTML = ASK.map((a) => `<button class="chip${a.bk ? ' bk' : ''}" data-k="${a.k}">${a.t}</button>`).join('');
      for (let x = 0; x <= 700; x += 50) S(house, 'path', { class: 'gd', d: `M${x} 0V470` });
      for (let y = 20; y <= 470; y += 50) S(house, 'path', { class: 'gd', d: `M0 ${y}H700` });
      c.hg = S(house, 'g');
      S(loop, 'circle', { class: 'rg', cx: 150, cy: 150, r: 104 });
      c.ln = ['설명', 'AI 생성', '확인', '다시 지시'].map((t, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 2, x = 150 + 104 * Math.cos(a), y = 150 + 104 * Math.sin(a);
        const g = S(loop, 'g', { class: 'nd' }); S(g, 'circle', { cx: x, cy: y, r: 16 });
        S(g, 'text', { x: x + (i === 1 ? 26 : i === 3 ? -26 : 0), y: y + (i === 0 ? -26 : i === 2 ? 40 : 6), 'text-anchor': i === 1 ? 'start' : i === 3 ? 'end' : 'middle' }).textContent = t;
        return g;
      });
      c.st = { fl: 0, south: 0, roof: 0, tree: 0, win: 0 };
      c.draw = (fresh) => {
        const s = c.st, G = c.hg; G.innerHTML = '';
        const gy = 440, x0 = 150, w = 380;
        S(G, 'path', { class: 'g', d: `M30 ${gy}H670` });
        if (!s.fl) { S(G, 'text', { x: 350, y: 250, 'text-anchor': 'middle', style: 'font:700 26px var(--hand);fill:var(--red)' }).textContent = '아직 빈 땅 — 말로 설명해 보세요'; return; }
        const H = 120, top = gy - s.fl * H;
        const P = [];
        P.push(S(G, 'rect', { class: 'f wall', x: x0, y: top, width: w, height: s.fl * H }));
        if (s.fl === 2) P.push(S(G, 'path', { class: 'g', d: `M${x0} ${gy - H}H${x0 + w}` }));
        if (s.south) {
          P.push(S(G, 'rect', { class: 'lv', x: x0 + w / 2, y: gy - H + 4, width: w / 2 - 4, height: H - 8 }));
          S(G, 'text', { x: x0 + w * 0.75, y: gy - 14, 'text-anchor': 'middle', style: 'font:800 20px var(--sans);fill:var(--red)' }).textContent = '거실';
          P.push(S(G, 'circle', { class: 'sun', cx: 640, cy: 90, r: 30 }));
          S(G, 'text', { x: 640, y: 150, 'text-anchor': 'middle' }).textContent = '남쪽 해';
        }
        P.push(s.roof ? S(G, 'path', { class: 'f roof', d: `M${x0 - 24} ${top}L${x0 + w / 2} ${top - 110}L${x0 + w + 24} ${top}Z` }) : S(G, 'rect', { class: 'f roof', x: x0 - 16, y: top - 22, width: w + 32, height: 22 }));
        const ww = s.win ? 92 : 56, wh = s.win ? 64 : 44;
        for (let f = 0; f < s.fl; f++) for (const cx of [x0 + 90, x0 + w - 90]) P.push(S(G, 'rect', { class: 'f win', x: cx - ww / 2, y: gy - f * H - H / 2 - wh / 2 - 6, width: ww, height: wh }));
        P.push(S(G, 'rect', { class: 'f wall', x: x0 + w / 2 - 26, y: gy - 74, width: 52, height: 74 }));
        if (s.tree) { P.push(S(G, 'path', { class: 'g', d: `M600 ${gy}V${gy - 80}` })); P.push(S(G, 'circle', { class: 'f tree', cx: 600, cy: gy - 120, r: 50 })); }
        S(G, 'text', { x: 350, y: 466, 'text-anchor': 'middle' }).textContent = `설계도 · ${s.fl}층`;
        if (fresh) gsap.from(P, { opacity: 0, scale: 0.9, transformOrigin: '50% 100%', stagger: 0.04, duration: 0.35, ease: 'back.out(2)' });
      };
      c.ask = (k) => {
        const s = c.st;
        if (k === 'f2') s.fl = 2; else if (k === 'f1') s.fl = 1; else { if (!s.fl) s.fl = 1; s[k] = 1; }
        $(`.vc-chips [data-k="${k}"]`, el).classList.add('used');
        c.cnt++; cnt.textContent = c.cnt; D.sfx('key');
        if (c.lp) c.lp.kill();
        const tl = gsap.timeline(); c.lp = tl;
        c.ln.forEach((g, i) => tl.call(() => { c.ln.forEach((h, j) => h.classList.toggle('on', i === j)); if (i === 1) c.draw(true); }, null, i * 0.35));
        tl.call(() => c.ln.forEach((h) => h.classList.remove('on')), null, 1.6);
      };
      c.reset = () => { if (c.lp) c.lp.kill(); c.st = { fl: 0, south: 0, roof: 0, tree: 0, win: 0 }; c.cnt = 0; cnt.textContent = 0; $$('.vc-chips .chip', el).forEach((x) => x.classList.remove('used')); c.ln.forEach((h) => h.classList.remove('on')); c.draw(false); };
      el.addEventListener('click', (e) => { const ch = e.target.closest('.vc-chips .chip'); if (ch) c.ask(ch.dataset.k); });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.vc-por', el), { scale: 0.7, rotation: -6, opacity: 0, duration: 0.6, ease: 'back.out(2)', clearProps: 'transform' }, 0.2)
        .from($('.vc-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.3)
        .from($('.vc-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.6);
      hl(tl, $('.vc-lead .hl', el), 1.1);
      tl.from($$('.vc-chips .chip', el), { y: 20, opacity: 0, stagger: 0.06, duration: 0.35, clearProps: 'transform,opacity' }, 0.7)
        .from(house, { opacity: 0, duration: 0.5 }, 0.9)
        .from(loop, { rotation: -90, opacity: 0, transformOrigin: '50% 50%', duration: 0.7 }, 1.0)
        .from($('.vc-cnt', el), { opacity: 0, duration: 0.4 }, 1.2)
        .from($('.vc-time', el), { x: -40, opacity: 0, duration: 0.6 }, 1.2)
        .add(D.count($('.vc-time p b', el), 0, 5, 0.8, (v) => String(Math.round(v)), 'power2.out'), 1.3)
        .from($$('.vc-tools > *', el), { y: 16, opacity: 0, stagger: 0.07, duration: 0.35 }, 1.5)
        .from($('.vc-src', el), { opacity: 0, duration: 0.4 }, 1.8);
      return [tl];
    },
    enter(el, c) {
      c.reset();
      c.auto = [gsap.delayedCall(2.2, () => { if (!c.cnt) c.ask('f2'); }), gsap.delayedCall(4.2, () => { if (c.cnt === 1) c.ask('south'); })];
    },
    leave(el, c) { if (c.auto) c.auto.forEach((d) => d.kill()); if (c.lp) c.lp.kill(); },
  });

  /* ═════════ 14 사다리의 아래 칸 ═════════ */
  const PERSON = '<svg viewBox="0 0 80 112" aria-hidden="true"><circle class="hd" cx="40" cy="26" r="20"/><path class="bd" d="M8 108C8 70 20 54 40 54S72 70 72 108Z"/></svg>';
  D.define('abacus', {
    build(el, c) {
      const ppl = $('.ab-ppl', el), say = $('.ab-say', el), knob = $('.ab-knob', el), fill = $('.ab-fill', el), track = $('.ab-track', el), mul = $('.ab-mul > b', el), svg = $('.ab-chart', el);
      track.classList.add('rail');
      ppl.innerHTML = PERSON.repeat(10); c.pp = $$('svg', ppl);
      const X = (y) => 80 + y * 32, Y = (v) => 270 - v * 5.6, TW = 640;
      S(svg, 'path', { class: 'ab-ax', d: `M80 20V270H${X(20)}` });
      [0, 10, 20, 30, 40].forEach((v) => { S(svg, 'path', { class: 'ab-gl', d: `M80 ${Y(v)}H${X(20)}` }); S(svg, 'text', { class: 'ab-t', x: 70, y: Y(v) + 5, 'text-anchor': 'end' }).textContent = v; });
      [0, 5, 10, 15, 20].forEach((y) => { S(svg, 'text', { class: 'ab-t', x: X(y), y: 292, 'text-anchor': 'middle' }).textContent = y ? `${y}년 뒤` : '지금'; });
      S(svg, 'text', { class: 'ab-tl', x: 84, y: 12 }).textContent = '시니어 개발자 수';
      S(svg, 'rect', { class: 'ab-ar', x: X(0), y: 20, width: X(5) - X(0), height: 250 });
      S(svg, 'text', { class: 'ab-tl', x: X(2.5), y: 256, 'text-anchor': 'middle' }).textContent = '이미 뽑은 신입이 자라는 5년';
      const base = ALG.pipeline(1);
      S(svg, 'path', { class: 'ab-ln0', d: base.map((v, y) => `${y ? 'L' : 'M'}${X(y)} ${Y(v)}`).join('') });
      c.line = S(svg, 'path', { class: 'ab-ln' });
      c.end = S(svg, 'text', { class: 'ab-end', x: X(20) + 10, y: 0 });
      S(svg, 'text', { class: 'ab-tl', x: X(20) + 10, y: Y(base[20]) - 12 }).textContent = '×1이었다면';
      c.set = (m, snd) => {
        m = D.clamp(Math.round(m), 1, 10); if (m === c.m) return; c.m = m;
        const team = ALG.team(m), s = ALG.pipeline(m);
        c.pp.forEach((p, i) => { p.classList.toggle('keep', i < team); p.classList.toggle('gone', i >= team); });
        mul.textContent = '×' + m;
        const f = (m - 1) / 9; gsap.set(knob, { x: f * TW }); gsap.set(fill, { scaleX: f });
        c.line.setAttribute('d', s.map((v, y) => `${y ? 'L' : 'M'}${X(y)} ${Y(v)}`).join(''));
        c.end.setAttribute('y', Y(s[20]) + 6); c.end.textContent = `${Math.round(s[20])}명`;
        say.innerHTML = m === 1 ? '10명이 하던 일. 화살표를 끌어 시니어 한 명의 생산성을 높여 보세요.'
          : m === 10 ? '생산성이 10배 → 기업은 10명 대신 <b>1명</b>. 경영진에겐 합리적이지만, 나머지 <b>9명</b>에게는 일자리가 사라졌다는 뜻.'
            : `생산성이 ${m}배 → <b>${team}명</b>이면 충분. 신입을 뽑을 자리도 그만큼 줄어듭니다.`;
        if (snd) D.sfx('tick');
      };
      rail(track, (f) => { if (c.tw) c.tw.kill(); c.set(1 + f * 9, true); });
      c.m = 0; c.set(1);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ab-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ab-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.4);
      hl(tl, $('.ab-lead .hl', el), 0.9);
      tl.from($('.ab-ill', el), { y: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.4)
        .from(c.pp, { y: 30, opacity: 0, stagger: 0.04, duration: 0.3, clearProps: 'transform,opacity' }, 0.7)
        .from([$('.ab-h', el), say, $('.ab-mul', el)], { opacity: 0, y: 16, stagger: 0.1, duration: 0.4 }, 0.9)
        .from(svg, { opacity: 0, duration: 0.5 }, 1.2)
        .from([$('.ab-src', el), $('.ab-cut', el)], { opacity: 0, duration: 0.5, stagger: 0.2 }, 1.5);
      hl(tl, $('.ab-cut .hl', el), 2.0);
      return [tl];
    },
    enter(el, c) {
      if (c.tw) c.tw.kill(); c.m = 0; c.set(1);
      const o = { m: 1 }; c.tw = gsap.to(o, { m: 10, duration: 2.4, delay: 2.0, ease: 'power1.inOut', onUpdate: () => c.set(o.m, true) });
    },
    leave(el, c) { if (c.tw) c.tw.kill(); },
  });

  /* ═════════ 15 주니어: 코드 감리사 ═════════ */
  const CODEL = [
    ['<span class="k">function</span> login(id, pw) {', '함수의 시작 — 문제없습니다.'],
    ['  <span class="k">if</span> (!id || !pw) <span class="k">return</span> <span class="c">\'입력하세요\'</span>;', '빈 값을 먼저 걸러 냅니다. 좋은 습관입니다.'],
    ['  <span class="k">const</span> q = "SELECT * FROM users WHERE id=\'" + id + "\'";', ''],
    ['  <span class="k">const</span> user = db.query(q);', '이 줄 자체는 평범합니다. 다만 위에서 만든 문장을 그대로 실행하지요.'],
    ['  <span class="k">if</span> (!user) <span class="k">return</span> <span class="c">\'없는 아이디\'</span>;', '없는 아이디를 처리합니다. 괜찮습니다.'],
    ['  <span class="k">if</span> (!hash.check(pw, user.pwHash)) <span class="k">return</span> <span class="c">\'틀림\'</span>;', '비밀번호를 해시로 비교합니다. 올바른 방식입니다.'],
    ['  session.start(user.id);', '로그인 상태를 엽니다. 괜찮습니다.'],
    ['}', '끝.'],
  ];
  const BUG = 2;
  D.define('junior', {
    build(el, c) {
      const ol = $('.jr-code ol', el), cm = $('.jr-cm', el);
      ol.innerHTML = CODEL.map(([h]) => `<li>${h}</li>`).join('');
      c.li = $$('li', ol);
      c.reset = () => { c.li.forEach((l) => l.classList.remove('no', 'yes')); cm.innerHTML = '어느 줄에 보안 취약점이 숨어 있을까요?'; };
      ol.addEventListener('click', (e) => {
        const li = e.target.closest('li'); if (!li) return; const i = c.li.indexOf(li);
        if (i === BUG) {
          li.classList.add('yes'); D.sfx('bell');
          cm.innerHTML = '<b>찾았습니다.</b> 사용자가 넣은 id를 SQL 문장에 그대로 이어 붙였습니다. id 칸에 SQL 조각을 넣으면 남의 계정으로 들어갈 수 있습니다(SQL 인젝션).';
          gsap.fromTo(li, { x: -8 }, { x: 0, duration: 0.4, ease: 'elastic.out(1,.4)' });
        } else { li.classList.add('no'); D.sfx('thud'); cm.innerHTML = `${i + 1}번 줄은 괜찮습니다 — ${CODEL[i][1]}`; }
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.jr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.jr-cw', el), { x: 60, opacity: 0, duration: 0.6 }, 0.3)
        .add(D.count($$('.jr-cw .a b', el)[0], 20, 4, 1.0, (v) => String(Math.round(v)), 'power2.out'), 0.5)
        .from($$('.jr-c', el), { y: 40, opacity: 0, stagger: 0.18, duration: 0.55 }, 0.8);
      hl(tl, $('.jr-c.c1 .hl', el), 1.4);
      tl.from(c.li, { opacity: 0, x: -10, stagger: 0.05, duration: 0.25 }, 1.3);
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 16 하네스: 만들고 · 검증하고 ═════════ */
  const MK = [60, 100, 200, 100], CK = [420, 100, 200, 100], BIN = [790, 40, 230, 230];
  D.define('harness', {
    build(el, c) {
      const svg = $('.hn-belt', el), msg = $('.hn-msg', el);
      c.path = S(svg, 'path', { class: 'hn-path', d: 'M260 150H420M620 150H790' });
      c.solo = S(svg, 'path', { class: 'hn-path', d: 'M260 150C420 230 620 230 790 190' });
      c.back = S(svg, 'path', { class: 'hn-back', d: 'M520 100C520 30 160 30 160 100' });
      const st = (r, a, b) => { const g = S(svg, 'g', { class: 'hn-st' }); S(g, 'rect', { x: r[0], y: r[1], width: r[2], height: r[3], rx: 14 }); S(g, 'text', { x: r[0] + r[2] / 2, y: r[1] + 46, 'text-anchor': 'middle' }).textContent = a; S(g, 'text', { class: 's', x: r[0] + r[2] / 2, y: r[1] + 74, 'text-anchor': 'middle' }).textContent = b; return g; };
      c.mk = st(MK, '만드는 에이전트', '코드를 짠다');
      c.ck = st(CK, '검증 에이전트', '도전하고 확인한다');
      const bin = S(svg, 'g', { class: 'hn-bin' }); S(bin, 'rect', { x: BIN[0], y: BIN[1], width: BIN[2], height: BIN[3], rx: 10 });
      S(bin, 'text', { x: BIN[0] + BIN[2] / 2, y: BIN[1] + BIN[3] + 26, 'text-anchor': 'middle' }).textContent = '내보낸 결과물';
      S(svg, 'text', { x: 340, y: 22, 'text-anchor': 'middle', style: 'font:800 18px var(--sans);fill:var(--red)' }).textContent = '실수를 잡으면 다시 만든다';
      c.items = S(svg, 'g'); c.mode = 'solo';
      c.sync = () => {
        const t = c.mode === 'team';
        c.ck.classList.toggle('off', !t); c.back.classList.toggle('off', !t);
        gsap.set(c.path, { opacity: t ? 1 : 0 }); gsap.set(c.solo, { opacity: t ? 0 : 1 });
        msg.innerHTML = t ? '한 에이전트가 만들면 다른 에이전트가 검증합니다. 잡힌 것은 다시 만들어집니다.' : '혼자 일하는 에이전트는 자신의 실수를 알아채기 어렵습니다.';
      };
      c.clear = () => { if (c.run) c.run.kill(); c.run = null; c.items.innerHTML = ''; $('.hn-n', el).textContent = 0; $('.hn-bad', el).textContent = 0; $('.hn-re', el).textContent = 0; };
      c.play = () => {
        c.clear(); c.seed = (c.seed || 2029) + 1; const team = c.mode === 'team', R = ALG.harness(team, c.seed);
        const tl = gsap.timeline(); c.run = tl; let n = 0, bad = 0, re = 0;
        R.items.forEach((it, i) => {
          const d = S(c.items, 'circle', { class: 'hn-it ok', r: 8, cx: 160, cy: 150, opacity: 0 });
          const t0 = i * 0.05, col = i % 10, row = Math.floor(i / 10), fx = BIN[0] + 20 + col * 21, fy = BIN[1] + BIN[3] - 16 - row * 21;
          let t = t0;
          tl.set(d, { opacity: 1 }, t);
          it.tries.forEach((tr, k) => {
            if (team) {
              tl.to(d, { attr: { cx: 520 }, duration: 0.18, ease: 'none' }, t); t += 0.18;
              if (tr.caught) {
                tl.call(() => { d.setAttribute('class', 'hn-it bad'); re++; $('.hn-re', el).textContent = re; }, null, t)
                  .to(d, { attr: { cx: 160 }, duration: 0.22, ease: 'none' }, t).call(() => d.setAttribute('class', 'hn-it ok'), null, t + 0.22);
                t += 0.22;
              }
            }
            void k;
          });
          tl.to(d, { attr: { cx: fx, cy: fy, r: 7.5 }, duration: 0.25, ease: 'power2.in' }, t)
            .call(() => { n++; if (it.bad) { bad++; d.setAttribute('class', 'hn-it bad'); } $('.hn-n', el).textContent = n; $('.hn-bad', el).textContent = bad; if (i % 10 === 0) D.sfx('tick'); }, null, t + 0.25);
        });
        tl.call(() => {
          msg.innerHTML = team
            ? `검증 에이전트가 실수를 잡아 <b>${R.remade}번</b> 다시 만들었고, 결함이 남은 결과물은 <b>${R.bad}개</b>. 빠른 속도에 ‘믿을 수 있는 품질’을 더합니다.`
            : `결함이 남은 결과물 <b>${R.bad}개</b>가 그대로 나갔습니다. 빠르지만 어디로 튈지 모르는 결과.`;
          D.sfx(team ? 'bell' : 'thud');
        }, null, tl.duration() + 0.1);
      };
      el.addEventListener('click', (e) => {
        const t = e.target.closest('.hn-tabs .chip'), a = e.target.closest('[data-act=run]');
        if (t) { c.mode = t.dataset.m; $$('.hn-tabs .chip', el).forEach((x) => x.classList.toggle('on', x === t)); c.clear(); c.sync(); D.sfx('flip'); }
        else if (a) c.play();
      });
      c.sync();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.hn-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.hn-ill', el), { y: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from($('.hn-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.5);
      hl(tl, $('.hn-lead .hl', el), 1.0);
      tl.from($('.hn-tabs', el), { y: 20, opacity: 0, duration: 0.4 }, 0.8)
        .from([c.mk, c.ck, bin], { opacity: 0, y: 20, stagger: 0.1, duration: 0.4 }, 0.9)
        .from([$('.hn-met', el), $('.hn-btns', el), msg], { opacity: 0, y: 16, stagger: 0.1, duration: 0.4 }, 1.2)
        .from($('.hn-src', el), { opacity: 0, duration: 0.4 }, 1.5);
      return [tl];
    },
    enter(el, c) { c.mode = 'solo'; $$('.hn-tabs .chip', el).forEach((x, i) => x.classList.toggle('on', !i)); c.clear(); c.sync(); },
    leave(el, c) { if (c.run) c.run.kill(); },
  });

  /* ═════════ 17 데미스 허사비스 ═════════ */
  const LIFE = [
    { yr: '1976', h: '영국 런던에서 태어나다', p: '과학자가 한 명도 없는 예술가 집안. 여동생은 피아니스트, 남동생은 문예창작 전공자, 부모님은 기술과 컴퓨터를 별로 좋아하지 않았습니다.', b: 'chess0', lb: '1976' },
    { yr: '5살 · 13살', h: '체스 대회에서 체스 마스터로', p: '다섯 살 때부터 체스 대회에 나갔고, 열세 살에 <b>체스 마스터</b>. 체스에서 이긴 상금으로 첫 컴퓨터를 샀습니다.', b: 'chess', lb: '13살' },
    { yr: '17살', h: '비디오 게임 ‘테마파크’', p: '개발에 참여하며 천재 프로그래머로 이름을 알리기 시작합니다.', b: 'game', lb: '17살' },
    { yr: '케임브리지 → UCL', h: '게임 개발자가 신경과학자로', p: '케임브리지에서 컴퓨터공학을 최우수 성적으로 졸업한 뒤, 유니버시티 칼리지 런던에서 <b>인지신경과학 박사</b>. 뇌가 어떻게 학습하고 기억하는지 알아야 진정한 인공지능을 만들 수 있다는 확신.', b: 'brain', lb: '박사' },
    { yr: '2010', h: '서른네 살, 딥마인드 설립', p: '‘만물의 근원을 해결할 인공지능의 구축’이라는 거창한 목표. 4년 뒤 구글이 이 작은 스타트업을 약 <b>6억 달러</b>에 인수했을 때 세상은 고개를 갸웃했습니다.', b: 'dm', lb: '2010' },
    { yr: '2016', h: '알파고, 이세돌 9단을 꺾다', p: '의문은 경탄으로 바뀌었습니다. 인간 수준의 범용 지능, AGI를 향한 경쟁에서 가장 앞줄에 선 인물.', b: 'go', lb: '2016' },
    { yr: '알파폴드', h: '단백질의 3차원 구조를 예측', p: '과학자들이 <b>50년</b> 동안 풀지 못한 난제를 단숨에. 전 세계 <b>200만 명</b> 이상의 연구자가 신약 개발과 질병 연구에 활용합니다.', b: 'protein', lb: '알파폴드' },
    { yr: '2024', h: '노벨 화학상', p: '전날 학문적 선배 제프리 힌튼이 노벨 물리학상 — <b>이틀 연속</b> AI 연구자가 노벨상을 안는 전무후무한 기록. AGI가 3~5년 내에 올 수 있다고 전망하면서도 위험성을 경고합니다.', b: 'nobel', lb: '2024' },
  ];
  D.define('hassabis', {
    build(el, c) {
      const svg = $('.hs-board', el), stops = $('.hs-stops', el);
      stops.innerHTML = LIFE.map((s, i) => `<button data-i="${i}" style="left:${(i / (LIFE.length - 1)) * 100}%" aria-label="${s.yr}"></button><span style="left:${(i / (LIFE.length - 1)) * 100}%">${s.lb}</span>`).join('');
      c.btn = $$('button', stops); c.lab = $$('span', stops);
      const board = (k) => {
        svg.innerHTML = ''; const P = [];
        if (k === 'chess0' || k === 'chess') {
          for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) P.push(S(svg, 'rect', { class: 'sq ' + ((r + q) % 2 ? 'd' : 'l'), x: 20 + q * 60, y: 20 + r * 60, width: 60, height: 60 }));
          S(svg, 'rect', { class: 'fr', x: 20, y: 20, width: 480, height: 480 });
          if (k === 'chess') [[3, 3], [4, 4], [2, 5], [5, 2], [6, 6]].forEach(([q, r]) => P.push(S(svg, 'circle', { class: 'pc', cx: 50 + q * 60, cy: 50 + r * 60, r: 20 })));
        } else if (k === 'go') {
          for (let i = 0; i < 19; i++) { S(svg, 'path', { class: 'gl', d: `M${30 + i * 25.5} 30V${30 + 18 * 25.5}` }); S(svg, 'path', { class: 'gl', d: `M30 ${30 + i * 25.5}H${30 + 18 * 25.5}` }); }
          S(svg, 'rect', { class: 'fr', x: 14, y: 14, width: 492, height: 492 });
          const r = ALG.rng(2016);
          for (let n = 0; n < 34; n++) { const q = 3 + Math.floor(r() * 13), w = 3 + Math.floor(r() * 13); P.push(S(svg, 'circle', { class: 'st ' + (n % 2 ? 'w' : 'b'), cx: 30 + q * 25.5, cy: 30 + w * 25.5, r: 11 })); }
        } else if (k === 'protein') {
          const pts = []; for (let t = 0; t <= 1; t += 0.01) { const a = t * Math.PI * 7; pts.push([260 + Math.cos(a) * (60 + 150 * t) * Math.cos(t * 3), 260 + Math.sin(a) * (50 + 130 * t)]); }
          P.push(S(svg, 'path', { class: 'ch', d: 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L'), pathLength: 1 }));
          pts.filter((_, i) => i % 9 === 0).forEach(([x, y]) => P.push(S(svg, 'circle', { class: 'bd', cx: x, cy: y, r: 10 })));
        } else if (k === 'game') {
          P.push(S(svg, 'path', { class: 'misc', d: 'M40 420C110 160 170 160 220 330S330 470 380 230S470 120 490 200', pathLength: 1 }));
          for (let x = 60; x <= 480; x += 42) P.push(S(svg, 'path', { class: 'misc', d: `M${x} 470V${430 - Math.abs(Math.sin(x / 70)) * 160}`, style: 'stroke-width:2.5;opacity:.5' }));
          P.push(S(svg, 'rect', { class: 'mf', x: 200, y: 290, width: 60, height: 34, rx: 8 }));
        } else if (k === 'brain') {
          P.push(S(svg, 'path', { class: 'mf', d: 'M260 110C330 70 430 110 440 200C480 250 450 340 390 350C370 410 290 420 260 380C220 420 140 400 130 350C70 330 60 240 100 200C110 120 200 80 260 110Z' }));
          P.push(S(svg, 'path', { class: 'misc', d: 'M260 110V380M170 190C210 210 220 250 200 290M350 180C320 210 320 250 340 290M140 260H200M320 260H400', pathLength: 1 }));
        } else if (k === 'dm') {
          const L = [[110, [150, 260, 370]], [260, [110, 200, 300, 400]], [410, [200, 320]]];
          for (let i = 0; i < 2; i++) for (const a of L[i][1]) for (const b of L[i + 1][1]) P.push(S(svg, 'path', { class: 'misc', d: `M${L[i][0]} ${a}L${L[i + 1][0]} ${b}`, style: 'stroke-width:2' }));
          L.forEach(([x, ys]) => ys.forEach((y) => P.push(S(svg, 'circle', { class: x === 410 ? 'pc' : 'bd', cx: x, cy: y, r: 22 }))));
        } else if (k === 'nobel') {
          P.push(S(svg, 'path', { class: 'misc', d: 'M200 60L260 200L320 60', style: 'stroke:var(--sky);stroke-width:26' }));
          P.push(S(svg, 'circle', { class: 'pc', cx: 260, cy: 300, r: 130 }));
          P.push(S(svg, 'circle', { class: 'misc', cx: 260, cy: 300, r: 96, style: 'stroke:var(--card);stroke-width:5' }));
        }
        gsap.from(P, { opacity: 0, scale: 0.6, transformOrigin: '50% 50%', stagger: { each: 0.01, from: 'random' }, duration: 0.35, ease: 'back.out(2)' });
        $$('[pathLength]', svg).forEach((p) => gsap.fromTo(p, { strokeDasharray: '1 2', strokeDashoffset: 1.02 }, { strokeDashoffset: 0, autoRound: false, duration: 0.9, ease: 'power2.inOut' }));
      };
      c.go = (i, user) => {
        if (user) c.user = true;
        if (i === c.i) return; c.i = i; const s = LIFE[i];
        c.btn.forEach((b, k) => { b.classList.toggle('on', k === i); if (k <= i) b.classList.add('seen'); });
        c.lab.forEach((l, k) => l.classList.toggle('on', k === i));
        $('.hs-yr', el).textContent = s.yr; $('.hs-h', el).textContent = s.h; $('.hs-p', el).innerHTML = s.p;
        gsap.from([$('.hs-h', el), $('.hs-p', el)], { y: 14, opacity: 0, stagger: 0.08, duration: 0.35 });
        board(s.b); D.sfx('flip');
      };
      stops.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) c.go(+b.dataset.i, true); });
      c.i = -1; c.go(0);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.hs-por', el), { scale: 0.7, rotation: -6, opacity: 0, duration: 0.6, ease: 'back.out(2)', clearProps: 'transform' }, 0.2)
        .from($('.hs-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.3)
        .from(svg, { opacity: 0, duration: 0.5 }, 0.6)
        .from($('.hs-card', el), { y: 40, opacity: 0, duration: 0.6 }, 0.6)
        .from($('.hs-rail', el), { scaleX: 0, transformOrigin: '0 50%', duration: 0.8 }, 0.8)
        .from(c.btn, { scale: 0, stagger: 0.06, duration: 0.3, ease: 'back.out(3)', clearProps: 'transform' }, 1.0)
        .from($('.hs-hand', el), { opacity: 0, y: 12, duration: 0.5 }, 1.5);
      const s1 = D.tl(); s1.from($('.hs-q', el), { x: 60, opacity: 0, duration: 0.6 });
      return [tl, s1];
    },
    enter(el, c) { c.user = false; c.btn.forEach((b) => b.classList.remove('seen')); c.i = -1; c.go(0); },
    live(el, c) {
      const id = setInterval(() => { if (!c.user && c.i < LIFE.length - 1) c.go(c.i + 1); }, 3600);
      return () => clearInterval(id);
    },
  });

  /* ═════════ 18 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '몰트북의 에이전트들은 실제로 “우리만의 암호화된 통신 채널을 구축하자”고 말합니다. 그래도 책의 답은 이것입니다. 기괴한 미래가 될지, 환상적인 교향곡이 될지는 결국 그 도구를 다루는 인간의 통찰력에 달려 있습니다.',
        '교향곡에는 악보를 그리는 지휘자가 필요합니다. 뛰어난 에이전트를 모으는 데만 몰두한 나머지 ‘무엇을 연주할지’를 잊어서는 안 됩니다. 결국 그 도구를 다루는 인간의 통찰력에 달려 있습니다.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 2.2 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.en-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i ? 6 : -6), opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      tap(tl, $$('.recap .note', el), 1.2, { stagger: 0.18 });
      hl(tl, $$('.recap .hl', el), 1.8, { stagger: 0.15 });
      tl.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 1.9);
      return [tl];
    },
    enter(el, c) { c.clear(); },
  });
})();
