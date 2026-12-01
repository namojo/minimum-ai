/* 23장 「연구 노트」 — 도구를 바꾸는 게 아니다 : 회사의 DNA를 바꾸는 것이다
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. 알고리즘은 qa/ch23_tests/test_ch23.js 로 node 에서 검증한다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const fmt = (v, d = 0) => v.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });

  /* ═════════ 알고리즘 ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* 03 골목의 간판 — 책의 비유 그대로(연도는 IT 쪽에만 책에 있다) */
  ALG.ERAS = [
    { it: '빅데이터', when: '얼마 전까지', yr: '2000년대', sweet: '대만 카스테라', key: '수집 · 검색' },
    { it: 'DX', when: '그 뒤를 이어', yr: '2010년대', sweet: '두바이 초콜릿', key: '디지털 전환' },
    { it: 'AX', when: '그리고 지금', yr: '', sweet: '쫀득한 쿠키', key: '?' },
  ];

  /* 04 접수 창구 — 데이터 종류(시연용). 관공서(관계형 DB)는 양식 [이름·날짜·금액]이 꼭 맞아야 접수한다 */
  ALG.KINDS = [
    { k: 'order', name: '주문서', f: ['이름', '날짜', '금액'], w: 0.3 },
    { k: 'post', name: 'SNS 게시글', f: ['글'], w: 0.25 },
    { k: 'video', name: '동영상', f: ['영상'], w: 0.15 },
    { k: 'sensor', name: '센서 기록', f: ['날짜', '값'], w: 0.2 },
    { k: 'photo', name: '사진', f: ['이미지'], w: 0.1 },
  ];
  ALG.FORM = ['이름', '날짜', '금액'];
  ALG.fits = (kind, form = ALG.FORM) => kind.f.length === form.length && form.every((x) => kind.f.includes(x));
  ALG.pick = (r) => { let u = r(), s = 0; for (const k of ALG.KINDS) { s += k.w; if (u < s) return k; } return ALG.KINDS[ALG.KINDS.length - 1]; };
  /** 창구 하나: strict 면 양식 검사, cap 은 1초에 살펴보는 건수. 접수/반려 모두 창구 시간을 쓴다 */
  ALG.makeDesk = (strict, cap) => ({ strict, cap, queue: [], cur: null, busy: 0, ok: 0, rej: 0, seen: 0 });
  ALG.deskStep = (d, dt, onDone) => {
    d.busy -= dt;
    let guard = 0;
    while (d.busy <= 0 && guard++ < 50) {
      if (d.cur) { const acc = !d.strict || ALG.fits(d.cur.kind); acc ? d.ok++ : d.rej++; d.seen++; if (onDone) onDone(d.cur, acc); d.cur = null; }
      if (!d.queue.length) { d.busy = 0; break; }
      d.cur = d.queue.shift(); d.busy += 1 / d.cap;
    }
  };
  /** 같은 데이터 흐름을 두 창구에 똑같이 흘려 t초 동안 돌린다(검증용) */
  ALG.runDesks = (rate, secs, seed = 3, dt = 0.05) => {
    const r = ALG.rng(seed), A = ALG.makeDesk(true, ALG.CAP_RDB), B = ALG.makeDesk(false, ALG.CAP_NOSQL);
    let acc = 0, n = 0;
    for (let t = 0; t < secs - 1e-9; t += dt) {
      acc += rate * dt;
      while (acc >= 1) { acc -= 1; const kind = ALG.pick(r), it = { id: n++, kind }; A.queue.push({ ...it }); B.queue.push({ ...it }); }
      ALG.deskStep(A, dt); ALG.deskStep(B, dt);
    }
    return { n, A, B };
  };
  ALG.CAP_RDB = 2; ALG.CAP_NOSQL = 14;

  /* 05 섬을 잇는 다리 — 클라우드(대시보드)에서 다리를 따라 닿는 섬만 보인다 */
  ALG.ISLES = [
    { k: 'cloud', name: '클라우드 대시보드' },
    { k: 'paper', name: '종이 장부', sub: '영업 기록', analog: true },
    { k: 'xa', name: '엑셀 파일 ①', sub: '주문' },
    { k: 'xb', name: '엑셀 파일 ②', sub: '재고' },
    { k: 'xc', name: '엑셀 파일 ③', sub: '고객 문의' },
  ];
  ALG.SPANS = [['cloud', 'xa'], ['cloud', 'xb'], ['xa', 'paper'], ['xb', 'xc'], ['xc', 'paper']];
  /** built: 놓은 다리 인덱스 집합, digital: 디지털로 바뀐 섬 집합 → 클라우드에서 닿는 섬 */
  ALG.reach = (built, digital) => {
    const ok = (k) => k === 'cloud' || digital.has(k) || !ALG.ISLES.find((i) => i.k === k).analog;
    const seen = new Set(['cloud']), q = ['cloud'];
    while (q.length) {
      const a = q.shift();
      ALG.SPANS.forEach(([x, y], i) => {
        if (!built.has(i)) return;
        const b = x === a ? y : y === a ? x : null;
        if (b && !seen.has(b) && ok(b) && ok(a)) { seen.add(b); q.push(b); }
      });
    }
    return seen;
  };

  /* 06 소모품 주기 — 요일별 사용 시간(시연용)으로 필터 교체일을 계산한다 */
  ALG.LIFE = 1000;
  /** wk: 평일 하루 사용 시간, we: 주말 하루 사용 시간, start: 오늘의 요일(0=월). → 누적이 수명에 닿는 날(1부터), 없으면 null */
  ALG.filterDay = (wk, we, start = 0, life = ALG.LIFE, max = 5000) => {
    let sum = 0;
    for (let d = 1; d <= max; d++) { const dow = (start + d - 1) % 7; sum += dow >= 5 ? we : wk; if (sum >= life - 1e-9) return d; }
    return null;
  };

  /* 07 버스와 자율 주행 — 모눈 도시. '.' = 길, '#' = 건물 */
  ALG.CITY = [
    '###############',
    '#.............#',
    '#.###.###.###.#',
    '#.###.###.###.#',
    '#.............#',
    '#.###.###.###.#',
    '#.............#',
    '###############',
  ];
  ALG.CW = 15; ALG.CH = 8;
  ALG.START = [1, 1]; ALG.GOAL = [13, 6];
  ALG.road = (x, y) => y >= 0 && y < ALG.CH && x >= 0 && x < ALG.CW && ALG.CITY[y][x] === '.';
  /** 너비 우선 탐색: 막힌 칸(blocks: "x,y" 집합)을 피해 가장 짧은 길. 없으면 null */
  ALG.bfs = (from, to, blocks) => {
    const key = (x, y) => x + ',' + y, prev = new Map([[key(...from), null]]), q = [from];
    while (q.length) {
      const [x, y] = q.shift();
      if (x === to[0] && y === to[1]) {
        const path = []; let k = key(x, y);
        while (k) { path.unshift(k.split(',').map(Number)); k = prev.get(k); }
        return path;
      }
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const nx = x + dx, ny = y + dy, nk = key(nx, ny);
        if (!ALG.road(nx, ny) || blocks.has(nk) || prev.has(nk)) continue;
        prev.set(nk, key(x, y)); q.push([nx, ny]);
      }
    }
    return null;
  };
  /** 버스의 규칙: 사람이 미리 적어 둔 노선 그대로 */
  ALG.RULES = [
    { at: [1, 1], dir: [1, 0], say: '차고를 나서면 동쪽으로 달린다' },
    { at: [9, 1], dir: [0, 1], say: '세 번째 골목에서 남쪽으로 꺾는다' },
    { at: [9, 6], dir: [1, 0], say: '아랫길을 만나면 동쪽으로 달린다' },
    { at: [13, 6], dir: null, say: '정류장에 서서 문을 연다' },
  ];
  ALG.busPath = () => {
    const P = [[...ALG.START]]; let [x, y] = ALG.START, d = null, g = 0;
    while (g++ < 100) {
      const r = ALG.RULES.find((u) => u.at[0] === x && u.at[1] === y);
      if (r) { if (!r.dir) break; d = r.dir; }
      x += d[0]; y += d[1]; P.push([x, y]);
    }
    return P;
  };
  /** 한 칸 움직이기. bus: 다음 칸이 막히면 멈춘다. car: 매번 길을 다시 찾는다 */
  ALG.busMove = (P, i, blocks) => {
    if (i >= P.length - 1) return { i, state: 'arrived' };
    const [x, y] = P[i + 1];
    return blocks.has(x + ',' + y) ? { i, state: 'stuck' } : { i: i + 1, state: i + 1 === P.length - 1 ? 'arrived' : 'go' };
  };
  ALG.carMove = (pos, blocks) => {
    if (pos[0] === ALG.GOAL[0] && pos[1] === ALG.GOAL[1]) return { pos, state: 'arrived', path: [pos] };
    const path = ALG.bfs(pos, ALG.GOAL, blocks);
    if (!path) return { pos, state: 'noway', path: null };
    const nxt = path[1];
    return { pos: nxt, state: nxt[0] === ALG.GOAL[0] && nxt[1] === ALG.GOAL[1] ? 'arrived' : 'go', path };
  };

  /* 11 결재 병목 — 시연용 한 달(근무일 20일) 결재 기록. 부서장은 하루 한 번, 17시에 30분 동안
     중요한 것부터 결재한다(다음 건이 남은 시간에 안 들어가면 그날은 거기서 멈춘다) */
  ALG.DOCS = [
    { k: 'vac', name: '개인별 휴가 결재', imp: 1, n: 40, svc: 4 },
    { k: 'buy', name: '비품 구매', imp: 2, n: 16, svc: 6 },
    { k: 'trip', name: '출장비 정산', imp: 2, n: 14, svc: 8 },
    { k: 'bud', name: '예산 변경', imp: 4, n: 5, svc: 15 },
    { k: 'con', name: '거래처 계약', imp: 5, n: 5, svc: 25 },
  ];
  ALG.DAY = 540; ALG.DAYS = 20; ALG.SESSION = 480; ALG.BUDGET = 30;   // 9시 시작 기준 분: 17시 = 480분
  ALG.makeLog = (seed = 23) => {
    const r = ALG.rng(seed), L = [];
    ALG.DOCS.forEach((d) => { for (let i = 0; i < d.n; i++) L.push({ k: d.k, t: Math.floor(r() * ALG.DAYS) * ALG.DAY + Math.floor(r() * ALG.DAY) }); });
    return L.sort((a, b) => a.t - b.t);
  };
  /** auto: 자동 승인할 종류 집합 → 종류별 평균 대기(근무 시간), 날마다 결재함에 남은 건수 */
  ALG.audit = (log, auto = new Set()) => {
    const M = Object.fromEntries(ALG.DOCS.map((d) => [d.k, d])), pend = [], res = {}, inbox = [];
    ALG.DOCS.forEach((d) => { res[d.k] = { sum: 0, n: 0 }; });
    let li = 0;
    for (let day = 0; day < ALG.DAYS + 40; day++) {
      const now = day * ALG.DAY + ALG.SESSION;
      while (li < log.length && log[li].t <= now) {
        const it = log[li++];
        if (auto.has(it.k)) { res[it.k].n++; continue; }       // 상신 즉시 자동 승인: 대기 0
        pend.push(it);
      }
      pend.sort((a, b) => M[b.k].imp - M[a.k].imp || a.t - b.t);
      let left = ALG.BUDGET, used = 0;
      while (pend.length && M[pend[0].k].svc <= left) {
        const it = pend.shift(); left -= M[it.k].svc; used += M[it.k].svc;
        const done = now + (ALG.BUDGET - left);
        res[it.k].sum += (done - it.t) / 60; res[it.k].n++;
      }
      // 17시 이후에 올라온 건은 그날 결재함에 남는다
      const after = log.slice(li).filter((x) => x.t < (day + 1) * ALG.DAY && !auto.has(x.k)).length;
      if (day < ALG.DAYS) inbox.push(pend.length + after);
      if (li >= log.length && !pend.length) { while (inbox.length < ALG.DAYS) inbox.push(0); break; }
    }
    const out = ALG.DOCS.map((d) => {
      const r = res[d.k], wait = r.n ? r.sum / r.n : 0;
      return { k: d.k, name: d.name, imp: d.imp, n: d.n, wait, total: r.sum, index: wait / d.imp };
    });
    return { rows: out, total: out.reduce((s, r) => s + r.total, 0), inbox };
  };
  /** AI 의 점검: 중요도에 비해 대기가 가장 긴 종류 */
  ALG.worst = (rows) => rows.reduce((a, b) => (b.index > a.index ? b : a));

  /* 12 슈퍼 유저 — 8개 팀 × 25명 = 200명. 성공 사례를 본 옆자리 동료가 따라 한다(개념 모형) */
  ALG.TEAM_C = 5; ALG.TEAM_R = 5; ALG.TEAMS_X = 4; ALG.TEAMS_Y = 2;
  ALG.N = ALG.TEAM_C * ALG.TEAM_R * ALG.TEAMS_X * ALG.TEAMS_Y;
  ALG.CROSS = 0.25;  // 다른 팀 사람에게는 사례가 덜 전해진다(시연용 가정)
  ALG.seat = (i) => {
    const per = ALG.TEAM_C * ALG.TEAM_R, t = Math.floor(i / per), j = i % per;
    return { t, tx: t % ALG.TEAMS_X, ty: Math.floor(t / ALG.TEAMS_X), c: j % ALG.TEAM_C, r: Math.floor(j / ALG.TEAM_C) };
  };
  ALG.gx = (s) => s.tx * ALG.TEAM_C + s.c; ALG.gy = (s) => s.ty * ALG.TEAM_R + s.r;
  ALG.NB = (() => {
    const at = new Map(), nb = [];
    for (let i = 0; i < ALG.N; i++) { const s = ALG.seat(i); at.set(ALG.gx(s) + ',' + ALG.gy(s), i); }
    for (let i = 0; i < ALG.N; i++) {
      const s = ALG.seat(i), x = ALG.gx(s), y = ALG.gy(s), L = [];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = at.get(x + dx + ',' + (y + dy));
        if (j !== undefined) L.push({ j, w: ALG.seat(j).t === s.t ? 1 : ALG.CROSS });
      }
      nb.push(L);
    }
    return nb;
  })();
  /** 하루: 아직 안 쓰는 사람마다 1 − Π(1 − p·w) 확률로 따라 한다 */
  ALG.spreadDay = (on, p, r) => {
    const nx = on.slice();
    for (let i = 0; i < ALG.N; i++) {
      if (on[i]) continue;
      let stay = 1;
      for (const { j, w } of ALG.NB[i]) if (on[j]) stay *= 1 - p * w;
      if (stay < 1 && r() < 1 - stay) nx[i] = 1;
    }
    return nx;
  };
  ALG.runSpread = (seeds, p, seed = 5, days = 60) => {
    const r = ALG.rng(seed); let on = Array(ALG.N).fill(0); seeds.forEach((i) => { on[i] = 1; });
    const curve = [on.reduce((a, b) => a + b, 0)];
    for (let d = 0; d < days; d++) { on = ALG.spreadDay(on, p, r); curve.push(on.reduce((a, b) => a + b, 0)); }
    return curve;
  };
  ALG.dayTo = (curve, frac) => { const k = curve.findIndex((v) => v >= ALG.N * frac); return k < 0 ? null : k; };
  ALG.randomSeeds = (r, n = Math.round(ALG.N * 0.05)) => { const a = [...Array(ALG.N).keys()]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };

  D.ch23 = ALG;
  if (typeof document === 'undefined' || !document.querySelector) return;
  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el, c) {
      const svg = $('.cv-helix', el), N = 26;
      c.sa = S(svg, 'path', { class: 'hx-s' }); c.sb = S(svg, 'path', { class: 'hx-s b' });
      c.rungs = Array.from({ length: N }, () => S(svg, 'line', { class: 'hx-r' }));
      c.draw = (ph, bump = () => 0) => {
        let a = '', b = '';
        for (let x = 0; x <= 760; x += 10) { const p = ph + x / 46 + bump(x); a += `${x ? 'L' : 'M'}${x} ${40 + 28 * Math.sin(p)}`; b += `${x ? 'L' : 'M'}${x} ${40 - 28 * Math.sin(p)}`; }
        c.sa.setAttribute('d', a); c.sb.setAttribute('d', b);
        c.rungs.forEach((r, i) => { const x = 14 + i * 29.2, p = ph + x / 46 + bump(x); r.setAttribute('x1', x); r.setAttribute('x2', x); r.setAttribute('y1', 40 + 28 * Math.sin(p)); r.setAttribute('y2', 40 - 28 * Math.sin(p)); });
      };
      c.draw(0);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.12, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.8 }), 0.5);
      pen(tl, $('.cv-ring path', el), 2.3, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.7)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.5)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.0)
        .from(svg, { opacity: 0, duration: 0.6 }, 3.2);
      tap(tl, $('.cv-note', el), 3.4);
      return [tl];
    },
    live(el, c) {
      const img = $('.cv-print img', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      const t0 = performance.now(), tw = { v: 0 };
      const tick = () => {
        qx((D.pointer.x - 960) * -0.02); qy((D.pointer.y - 540) * -0.02);
        const lx = (D.pointer.x - 760) * 2, ly = (D.pointer.y - 872) * 2, near = ly > -60 && ly < 140 && lx > -40 && lx < 800 && performance.now() - D.pointer.moved < 1500;
        tw.v += ((near ? 1 : 0) - tw.v) * 0.08;
        const bump = (x) => tw.v * 2.2 * Math.exp(-((x - lx) ** 2) / 5000);
        c.draw((performance.now() - t0) / 900, bump);
        c.rungs.forEach((r, i) => r.classList.toggle('on', near && Math.abs(14 + i * 29.2 - lx) < 34));
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.rungs.forEach((r) => r.classList.remove('on')); };
    },
  });

  /* ═════════ 02 혁신 DNA가 흐른다? ═════════ */
  D.define('dna', {
    build(el, c) {
      const svg = $('.dn-helix', el); let a = '', b = '';
      for (let y = 0; y <= 820; y += 8) { const p = (y / 820) * Math.PI * 4; a += `${y ? 'L' : 'M'}${260 + 170 * Math.sin(p)} ${y}`; b += `${y ? 'L' : 'M'}${260 - 170 * Math.sin(p)} ${y}`; }
      const rungs = [];
      for (let y = 20; y < 820; y += 41) { const p = (y / 820) * Math.PI * 4; rungs.push(S(svg, 'line', { class: 'dh-r', x1: 260 + 170 * Math.sin(p), x2: 260 - 170 * Math.sin(p), y1: y, y2: y })); }
      const sa = S(svg, 'path', { class: 'dh-s', d: a, pathLength: 1 }), sb = S(svg, 'path', { class: 'dh-s b', d: b, pathLength: 1 });
      const tl = D.tl(); kick(tl, el);
      tap(tl, $('.dn-quote', el), 0.2, { rotation: -4 });
      hl(tl, $('.dn-quote .hl', el), 0.9);
      tl.from($$('.dn-list li', el), { x: -40, opacity: 0, stagger: 0.18, duration: 0.45 }, 1.0);
      pen(tl, $$('.dn-list .ck', el), 1.3, { stagger: 0.25, duration: 0.4 });
      pen(tl, [sa, sb], 0.5, { duration: 1.6 });
      tl.from(rungs, { opacity: 0, stagger: 0.04, duration: 0.3 }, 1.0);
      tap(tl, $('.dn-tag.t1', el), 1.9, { rotation: -20 }); tap(tl, $('.dn-tag.t2', el), 2.15, { rotation: 18 });
      const s1 = D.tl();
      s1.to($('.dn-tag.t1', el), { rotation: -16, y: 26, x: -24, duration: 0.6, ease: 'power2.inOut' }, 0)
        .to($('.dn-tag.t2', el), { rotation: 15, y: 30, x: 20, duration: 0.6, ease: 'power2.inOut' }, 0.05)
        .from($('.dn-ask', el), { y: 40, opacity: 0, duration: 0.6 }, 0.2)
        .from($('.dn-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.7);
      pen(s1, $('.dn-list .qm', el), 0.4, { duration: 0.5 });
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { el.classList.toggle('ask', !!atEnd); },
    step(n, c) { D.ctx[D.cur].el.classList.toggle('ask', n >= 1); },
  });

  /* ═════════ 03 골목의 간판 ═════════ */
  const SIGNS = [['대만 카스테라', '대만 카스테라', '대만 카스테라'], ['두바이 초콜릿', '쫀득한 쿠키', '두바이 초콜릿'], ['?', '?', '?']];
  const ERA_DESC = ['거대한 데이터를 실시간으로 요리하는', '모든 아날로그를 0과 1의 세계로 옮기자는 디지털 트랜스포메이션', 'AI Transformation — 이번엔 무엇이 바뀔까'];
  D.define('alley', {
    build(el, c) {
      const signs = $$('.al-signs b', el), knob = $('.al-knob', el), fill = $('.al-fill', el), track = $('.al-track', el), stops = $$('.al-stops button', el);
      const it = $('.al-it', el), when = $('.al-when', el), desc = $('.al-desc', el), hand = $('.al-hand', el), TW = 720;
      c.era = -1;
      c.knob = (f) => { gsap.set(knob, { x: f * TW }); gsap.set(fill, { scaleX: f }); };
      c.set = (i, anim = true) => {
        if (i === c.era) return; c.era = i;
        stops.forEach((b, k) => b.classList.toggle('on', k === i));
        signs.forEach((s, k) => { s.classList.toggle('q', i === 2); if (anim) D.scramble(s, SIGNS[i][k], 0.7); else s.textContent = SIGNS[i][k]; });
        when.textContent = ALG.ERAS[i].when + (ALG.ERAS[i].yr ? ' · ' + ALG.ERAS[i].yr : '');
        if (anim) { D.scramble(it, ALG.ERAS[i].it, 0.6); D.sfx('flip'); gsap.fromTo(desc, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4 }); } else it.textContent = ALG.ERAS[i].it;
        desc.textContent = ERA_DESC[i];
        gsap.to(hand, { opacity: i === 2 ? 1 : 0, y: i === 2 ? 0 : 12, duration: 0.4 });
      };
      c.go = (i) => { c.set(i); gsap.to({ f: c.f ?? 0 }, { f: i / 2, duration: 0.4, ease: 'power2.out', onUpdate() { c.f = this.targets()[0].f; c.knob(c.f); } }); };
      stops.forEach((b) => b.addEventListener('click', () => c.go(+b.dataset.i)));
      let drag = false;
      const at = (e) => { const r = track.getBoundingClientRect(); c.f = D.clamp((e.clientX - r.left) / r.width, 0, 1); c.knob(c.f); c.set(Math.round(c.f * 2)); };
      track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
      track.addEventListener('pointermove', (e) => { if (drag) at(e); });
      const up = () => { if (!drag) return; drag = false; c.go(Math.round(c.f * 2)); };
      track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.al-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.al-cap', el), { opacity: 0, duration: 0.6 }, 0.6)
        .from($('.al-ill', el), { y: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from(signs, { scaleY: 0, stagger: 0.12, duration: 0.4, ease: 'back.out(2)' }, 1.0)
        .from($('.al-slide', el), { y: 30, opacity: 0, duration: 0.5 }, 1.2);
      tap(tl, $('.al-board', el), 0.8, { rotation: 5 });
      return [tl];
    },
    enter(el, c, { atEnd }) { c.era = -1; c.f = atEnd ? 1 : 0; c.knob(c.f); c.set(atEnd ? 2 : 0, false); },
  });

  /* ═════════ 04 깐깐한 관공서 ═════════ */
  const ICON = {
    order: '<path d="M7 3H33V29H7Z"/><path d="M12 10H28M12 16H28M12 22H21"/>',
    post: '<path d="M4 5H36V23H16L8 29V23H4Z"/><path d="M10 12H30M10 17H22"/>',
    video: '<rect x="3" y="4" width="34" height="24" rx="4"/><path d="M16 10L26 16L16 22Z"/>',
    sensor: '<path d="M2 18H10L14 6L20 28L24 14L28 18H38"/>',
    photo: '<rect x="3" y="4" width="34" height="24" rx="3"/><path d="M6 26L15 15L22 22L27 17L35 26"/><circle cx="28" cy="11" r="3"/>',
  };
  const itemEl = (k) => { const d = document.createElement('div'); d.className = 'it ' + k; d.innerHTML = `<svg viewBox="0 0 40 32">${ICON[k]}</svg>`; return d; };
  D.define('data', {
    build(el, c) {
      c.rate = 4;
      const inp = $('.da-rate input', el), out = $('.da-rate b', el);
      inp.addEventListener('input', () => { c.rate = +inp.value; out.textContent = `초당 ${c.rate}건`; });
      $('.da-leg', el).innerHTML = ALG.KINDS.map((k) => `<span><i class="it ${k.k}"><svg viewBox="0 0 40 32">${ICON[k.k]}</svg></i>${k.name}</span>`).join('');
      c.lanes = $$('.lane', el).map((L, i) => {
        const more = document.createElement('span'); more.className = 'ln-more'; L.appendChild(more);
        return { L, strict: i === 0, gate: $('.ln-gate', L), more, ok: $('.ok', L), rej: $('.rej', L), q: $('.q', L), els: new Map() };
      });
      c.reset = () => {
        c.lanes.forEach((ln) => { ln.els.forEach((e) => e.remove()); ln.els.clear(); $$('.it', ln.L).forEach((e) => e.remove()); ln.d = ALG.makeDesk(ln.strict, ln.strict ? ALG.CAP_RDB : ALG.CAP_NOSQL); ln.ok.textContent = ln.rej.textContent = ln.q.textContent = '0'; ln.more.textContent = ''; });
        c.acc = 0; c.n = 0; c.r = ALG.rng(4);
      };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.da-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.da-lead', el), { opacity: 0, y: 20, duration: 0.6 }, 0.4)
        .from($('.da-ill', el), { x: 80, opacity: 0, duration: 0.9 }, 0.3)
        .from($('.da-rate', el), { opacity: 0, y: 20, duration: 0.5 }, 0.8)
        .from($$('.lane', el), { x: -60, opacity: 0, stagger: 0.2, duration: 0.6 }, 0.9)
        .from([$('.da-leg', el), $('.da-src', el)], { opacity: 0, duration: 0.5 }, 1.4);
      hl(tl, $('.da-lead .hl', el), 1.0);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    live(el, c) {
      const MAXV = 10, SLOT0 = 1030, GAP = 74, Y = 58;
      let last = performance.now(), started = performance.now();
      const done = (ln) => (it, acc) => {
        const e = ln.els.get(it.id); ln.els.delete(it.id);
        if (!acc) { ln.gate.classList.add('flash'); gsap.delayedCall(0.18, () => ln.gate.classList.remove('flash')); }
        if (!e) return;
        e.classList.add(acc ? 'ok' : 'rej');
        gsap.to(e, acc ? { x: 1215, y: Y - 40, scale: 0.5, opacity: 0, duration: 0.45, ease: 'power2.in', onComplete: () => e.remove() }
          : { x: 1140, y: Y + 90, rotation: 18, opacity: 0, duration: 0.6, ease: 'power2.in', onComplete: () => e.remove() });
      };
      c.lanes.forEach((ln) => { ln.cb = done(ln); });
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
        if (now - started < 1600) return;
        c.acc += c.rate * dt;
        while (c.acc >= 1) { c.acc -= 1; const kind = ALG.pick(c.r), id = c.n++; c.lanes.forEach((ln) => ln.d.queue.push({ id, kind })); }
        c.lanes.forEach((ln) => {
          ALG.deskStep(ln.d, dt, ln.cb);
          const all = (ln.d.cur ? [ln.d.cur] : []).concat(ln.d.queue.slice(0, MAXV));
          all.forEach((it, k) => {
            let e = ln.els.get(it.id);
            const tx = it === ln.d.cur ? 1135 : SLOT0 - (k - (ln.d.cur ? 1 : 0)) * GAP;
            if (!e) { e = itemEl(it.kind.k); e._x = Math.min(300, tx); gsap.set(e, { x: e._x, y: Y }); ln.L.appendChild(e); ln.els.set(it.id, e); gsap.from(e, { opacity: 0, duration: 0.25 }); }
            e._x += (tx - e._x) * Math.min(1, dt * 9); gsap.set(e, { x: e._x });
          });
          const hidden = ln.d.queue.length - MAXV;
          ln.more.textContent = hidden > 0 ? `+${fmt(hidden)}건이 더 줄을 섰습니다 ←` : '';
          ln.ok.textContent = fmt(ln.d.ok); ln.rej.textContent = fmt(ln.d.rej); ln.q.textContent = fmt(ln.d.queue.length);
          ln.q.classList.toggle('hot', ln.d.queue.length > MAXV);
        });
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.lanes.forEach((ln) => { gsap.killTweensOf($$('.it', ln.L)); }); c.reset(); };
    },
  });

  /* ═════════ 05 섬을 잇는 다리 ═════════ */
  const ISLE_XY = { cloud: [900, 300, 150, 110], xa: [590, 130, 150, 84], xb: [590, 470, 150, 84], paper: [200, 130, 150, 84], xc: [210, 470, 150, 84] };
  const ISLE_VAL = { paper: { lab: '매출', v: 31200000, inc: 180000, f: (v) => '₩' + fmt(Math.round(v / 10000)) + '만' }, xa: { lab: '주문', v: 1284, inc: 3, f: (v) => fmt(v) + '건' },
    xb: { lab: '재고', v: 8430, inc: -6, f: (v) => fmt(v) + '개' }, xc: { lab: '고객 문의', v: 312, inc: 1, f: (v) => fmt(v) + '건' } };
  const blob = (cx, cy, rx, ry, seed) => {
    const r = ALG.rng(seed), P = [];
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, j = 0.88 + r() * 0.2; P.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j]); }
    let d = ''; P.forEach((p, k) => { const q = P[(k + 1) % P.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; d += k ? `Q${p[0]} ${p[1]} ${m[0]} ${m[1]}` : `M${m[0]} ${m[1]}`; });
    const p0 = P[0], q0 = P[1]; return d + `Q${p0[0]} ${p0[1]} ${(p0[0] + q0[0]) / 2} ${(p0[1] + q0[1]) / 2}Z`;
  };
  const ICONS_ISLE = {
    cloud: '<path d="M-34 14H30C44 14 44 -8 30 -8C30 -26 4 -30 -4 -14C-20 -22 -36 -8 -30 4C-44 6 -44 14 -34 14Z"/><path d="M-18 4V-2M-6 4V-8M6 4V-4M18 4V-12"/>',
    paper: '<path d="M-18 -22H10L18 -14V22H-18Z"/><path d="M-10 -10H8M-10 -2H10M-10 6H4"/>',
    sheet: '<rect x="-20" y="-20" width="40" height="40" rx="3"/><path d="M-20 -6H20M-20 8H20M-6 -20V20"/>',
  };
  D.define('bridge', {
    build(el, c) {
      const svg = $('.br-map', el), tiles = $('.br-tiles', el), msg = $('.br-msg', el), gauge = $('.br-gauge i', el);
      const gSp = S(svg, 'g'), gRoad = S(svg, 'g'), gFlow = S(svg, 'g'), gIs = S(svg, 'g'), gBtn = S(svg, 'g');
      c.built = new Set(); c.digital = new Set(); c.val = {};
      c.sp = ALG.SPANS.map(([a, b], i) => {
        const [x1, y1] = ISLE_XY[a], [x2, y2] = ISLE_XY[b], mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        const gap = S(gSp, 'line', { class: 'sp-gap', x1, y1, x2, y2 });
        const road = S(gRoad, 'g', { class: 'sp-r' });
        S(road, 'line', { class: 'sp-road', x1, y1, x2, y2, pathLength: 1 });
        S(road, 'line', { class: 'sp-mid', x1, y1, x2, y2 });
        const lab = S(road, 'text', { class: 'sp-api', x: mx, y: my - 18, 'text-anchor': 'middle' }); lab.textContent = 'API';
        const btn = S(gBtn, 'g', { class: 'sp-btn' }); S(btn, 'circle', { cx: mx, cy: my, r: 22 }); S(btn, 'path', { d: `M${mx - 10} ${my}H${mx + 10}M${mx} ${my - 10}V${my + 10}` });
        const dot = S(gFlow, 'circle', { class: 'sp-flow', r: 8, cx: -99, cy: -99 });
        btn.addEventListener('click', () => c.build(i));
        gsap.set(road, { opacity: 0 });
        return { a, b, gap, road, btn, dot, x1, y1, x2, y2 };
      });
      c.isle = {};
      ALG.ISLES.forEach((I, k) => {
        const [x, y, rx, ry] = ISLE_XY[I.k], g = S(gIs, 'g', { class: 'bi ' + I.k + (I.analog ? ' analog' : '') });
        S(g, 'path', { class: 'land', d: blob(x, y, rx, ry, 11 + k) });
        const ic = S(g, 'g', { class: 'ic', transform: `translate(${x - (I.k === 'cloud' ? 0 : 74)} ${y - (I.k === 'cloud' ? 34 : 0)})` });
        ic.innerHTML = I.k === 'cloud' ? ICONS_ISLE.cloud : I.analog ? ICONS_ISLE.paper : ICONS_ISLE.sheet;
        const tx = I.k === 'cloud' ? x : x - 40, anc = I.k === 'cloud' ? 'middle' : 'start';
        S(g, 'text', { class: 'nm', x: tx, y: I.k === 'cloud' ? y + 34 : y - 4, 'text-anchor': anc }).textContent = I.k === 'cloud' ? '클라우드' : I.name;
        const sb = S(g, 'text', { class: 'sb', x: tx, y: I.k === 'cloud' ? y + 62 : y + 24, 'text-anchor': anc }); sb.textContent = I.k === 'cloud' ? '대시보드가 사는 곳' : I.sub;
        if (I.analog) {
          const dg = S(g, 'g', { class: 'dig' }); S(dg, 'rect', { x: x - 84, y: y + 40, width: 168, height: 40, rx: 20 });
          S(dg, 'text', { x, y: y + 67, 'text-anchor': 'middle' }).textContent = '디지털로 바꾸기';
          dg.addEventListener('click', () => c.digitize());
          c.dig = dg; c.paperIc = ic; c.paperSb = sb;
        }
        c.isle[I.k] = g;
      });
      tiles.innerHTML = ['paper', 'xa', 'xb', 'xc'].map((k) => `<div class="br-tile" data-k="${k}"><small>${ALG.ISLES.find((i) => i.k === k).name} · ${ISLE_VAL[k].lab}</small><b>?</b></div>`).join('');
      c.tile = Object.fromEntries($$('.br-tile', tiles).map((t) => [t.dataset.k, t]));
      c.render = (say) => {
        c.reach = ALG.reach(c.built, c.digital);
        // 클라우드에서의 거리(흐름 방향용)
        c.depth = { cloud: 0 }; const q = ['cloud'];
        while (q.length) { const a = q.shift(); c.sp.forEach((s, i) => { if (!c.built.has(i)) return; const b = s.a === a ? s.b : s.b === a ? s.a : null; if (b && c.reach.has(b) && c.depth[b] === undefined) { c.depth[b] = c.depth[a] + 1; q.push(b); } }); }
        ALG.ISLES.forEach((I) => c.isle[I.k].classList.toggle('lit', c.reach.has(I.k) && I.k !== 'cloud'));
        Object.entries(c.tile).forEach(([k, t]) => { const on = c.reach.has(k); t.classList.toggle('on', on); $('b', t).textContent = on ? ISLE_VAL[k].f(c.val[k]) : '?'; });
        const f = (c.reach.size - 1) / 4;
        gsap.to(gauge, { width: f * 100 + '%', duration: 0.6, ease: 'power2.out' });
        if (say) msg.innerHTML = say;
      };
      c.build = (i) => {
        if (c.built.has(i)) return;
        const s = c.sp[i]; c.built.add(i); D.sfx('thud');
        gsap.to(s.btn, { scale: 0, opacity: 0, svgOrigin: `${(s.x1 + s.x2) / 2} ${(s.y1 + s.y2) / 2}`, duration: 0.3 });
        gsap.set(s.road, { opacity: 1 }); gsap.fromTo($('.sp-road', s.road), { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut' });
        const touchesPaper = (s.a === 'paper' || s.b === 'paper') && !c.digital.has('paper');
        const before = c.reach ? c.reach.size : 1;
        c.render();
        const n = c.reach.size - 1;
        c.render(touchesPaper ? '다리는 놓였지만, <b>종이 장부는 다리로 읽을 수 없습니다.</b> 먼저 ‘디지털로 바꾸기’를 눌러 아날로그 장부를 파일로 옮기세요.'
          : c.reach.size > before ? (n === 4 ? '다섯 섬이 모두 이어졌습니다. 이제 <b>실시간으로 집계되는 대시보드의 수치</b>를 보고 전략을 고칠 수 있습니다 — 데이터 중심 경영.' : `대시보드가 볼 수 있는 섬 <b>${n} / 4</b>. 보이지 않는 곳은 여전히 경영진의 감과 경험에 맡겨져 있습니다.`)
          : '이 다리는 아직 클라우드까지 이어지지 않았습니다. 다리가 이어진 길을 따라가야 대시보드에 닿습니다.');
      };
      c.digitize = () => {
        if (c.digital.has('paper')) return;
        c.digital.add('paper'); D.sfx('bell');
        c.isle.paper.classList.remove('analog');
        c.paperIc.innerHTML = ICONS_ISLE.sheet; c.paperSb.textContent = '영업 기록 · 파일';
        gsap.to(c.dig, { opacity: 0, duration: 0.3, onComplete: () => gsap.set(c.dig, { display: 'none' }) });
        c.render('종이 장부가 파일이 되었습니다. <b>비포장도로였던 아날로그 업무가 매끈한 아스팔트</b>로 — 이제 API 다리를 놓을 수 있습니다.');
      };
      c.reset = () => {
        c.built.clear(); c.digital.clear();
        Object.entries(ISLE_VAL).forEach(([k, v]) => { c.val[k] = v.v; });
        c.sp.forEach((s) => { gsap.set(s.road, { opacity: 0 }); gsap.set(s.btn, { scale: 1, opacity: 1 }); gsap.set(s.dot, { attr: { cx: -99, cy: -99 } }); });
        c.isle.paper.classList.add('analog'); c.paperIc.innerHTML = ICONS_ISLE.paper; c.paperSb.textContent = ALG.ISLES[1].sub; gsap.set(c.dig, { display: 'inline', opacity: 1 });
        c.render('점선 위의 <b>＋</b>를 눌러 API 다리를 놓아 보세요. 대시보드는 다리로 이어진 섬의 숫자만 볼 수 있습니다.');
      };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.br-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.br-lead', el), { opacity: 0, y: 20, duration: 0.6 }, 0.4)
        .from($$('.bi', svg), { scale: 0.6, opacity: 0, transformOrigin: '50% 50%', stagger: 0.12, duration: 0.5, ease: 'back.out(2)' }, 0.6)
        .from($$('.sp-gap', svg), { opacity: 0, stagger: 0.08, duration: 0.4 }, 1.1)
        .from($$('.sp-btn', svg), { opacity: 0, stagger: 0.08, duration: 0.3 }, 1.3)
        .from($('.br-src', el), { opacity: 0, duration: 0.5 }, 1.6);
      hl(tl, $('.br-lead .hl', el), 1.0);
      tap(tl, $('.br-dash', el), 1.0);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    live(el, c) {
      let k = 0;
      const id = setInterval(() => {
        k++;
        Object.entries(ISLE_VAL).forEach(([key, v]) => { if (Math.random() < 0.7) c.val[key] += Math.round(v.inc * (0.5 + Math.random())); });
        Object.entries(c.tile).forEach(([key, t]) => { if (c.reach.has(key)) $('b', t).textContent = ISLE_VAL[key].f(c.val[key]); });
        c.sp.forEach((s, i) => {
          if (!c.built.has(i) || !c.reach.has(s.a) || !c.reach.has(s.b)) return;
          const far = c.depth[s.a] > c.depth[s.b] ? [s.x1, s.y1, s.x2, s.y2] : [s.x2, s.y2, s.x1, s.y1];
          gsap.fromTo(s.dot, { attr: { cx: far[0], cy: far[1] }, opacity: 1 }, { attr: { cx: far[2], cy: far[3] }, opacity: 0.2, duration: 0.6, ease: 'none' });
        });
      }, 700);
      return () => { clearInterval(id); c.sp.forEach((s) => { gsap.killTweensOf(s.dot); gsap.set(s.dot, { attr: { cx: -99, cy: -99 } }); }); };
    },
  });

  /* ═════════ 06 제품에서 서비스로 ═════════ */
  D.define('service', {
    build(el, c) {
      const svg = $('.sv-cal', el), out = $('.sv-out b', el), sub = $('.sv-out i', el), WEEKS = 20, CS = 38, G = 4, X0 = 50, Y0 = 30, DOW = '월화수목금토일';
      [...DOW].forEach((d, r) => { S(svg, 'text', { class: 'sc-d', x: 18, y: Y0 + r * (CS + G) + 26, 'text-anchor': 'middle' }).textContent = d; });
      for (let w = 0; w < WEEKS; w += 4) S(svg, 'text', { class: 'sc-w', x: X0 + w * (CS + G), y: 18 }).textContent = `${w + 1}주`;
      c.cells = [];
      for (let d = 0; d < WEEKS * 7; d++) {
        const x = X0 + Math.floor(d / 7) * (CS + G), y = Y0 + (d % 7) * (CS + G);
        S(svg, 'rect', { class: 'sc-c', x, y, width: CS, height: CS, rx: 4 });
        const f = S(svg, 'rect', { class: 'sc-f', x: x + 3, y: y + 3, width: CS - 6, height: CS - 6, rx: 3, opacity: 0 });
        c.cells.push({ f, x, y });
      }
      const ring = S(svg, 'circle', { class: 'sc-ring', r: 30, pathLength: 1, cx: -99, cy: -99, opacity: 0 });
      c.h = { wk: 8, we: 12 };
      c.render = (anim) => {
        const day = ALG.filterDay(c.h.wk, c.h.we, 0), lim = day ?? WEEKS * 7;
        c.cells.forEach((cl, d) => {
          const dow = d % 7, hrs = dow >= 5 ? c.h.we : c.h.wk, on = d < lim;
          gsap.to(cl.f, { attr: { opacity: on ? 0.15 + (hrs / 24) * 0.85 : 0 }, duration: anim ? 0.25 : 0, delay: anim ? Math.min(d, lim) * 0.002 : 0 });
        });
        if (day && day <= WEEKS * 7) {
          const cl = c.cells[day - 1];
          gsap.set(ring, { attr: { cx: cl.x + CS / 2, cy: cl.y + CS / 2, opacity: 1 } });
          gsap.fromTo(ring, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.5, ease: 'power2.out' });
          out.textContent = `D+${day}`; sub.textContent = `${Math.ceil(day / 7)}주째 ${DOW[(day - 1) % 7]}요일에 누적 ${fmt(ALG.LIFE)}시간 — 이날 알림을 보냅니다`;
        } else {
          gsap.set(ring, { attr: { cx: -99, cy: -99, opacity: 0 } });
          out.textContent = day ? `D+${day}` : '알림 없음'; sub.textContent = day ? `${WEEKS}주 너머 — 달력 밖에서 알립니다` : '쓰지 않으면 필터도 닳지 않습니다';
        }
      };
      $$('.sv-sl input', el).forEach((inp) => inp.addEventListener('input', () => {
        c.h[inp.dataset.k] = +inp.value; $('b', inp.parentNode).textContent = `${inp.value}시간`; c.render(false);
      }));
      c.render(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sv-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $('.sv-ex.e1', el), 0.4, { rotation: -5 }); tap(tl, $('.sv-ex.e2', el), 0.7, { rotation: 5 });
      hl(tl, $$('.sv-ex .hl', el), 1.0, { stagger: 0.3 });
      tl.from($('.sv h3', el), { x: 40, opacity: 0, duration: 0.5 }, 0.6)
        .from($('.sv-sl', el), { y: 20, opacity: 0, duration: 0.5 }, 0.8)
        .from($$('.sc-c', svg), { opacity: 0, stagger: 0.003, duration: 0.2 }, 0.9)
        .from($('.sv-out', el), { y: 20, opacity: 0, duration: 0.5 }, 1.5)
        .from($('.sv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.8)
        .from($('.sv-src', el), { opacity: 0, duration: 0.5 }, 1.8)
        .call(() => c.render(true), null, 1.3);
      return [tl];
    },
  });

  /* ═════════ 07 버스와 자율 주행 ═════════ */
  D.define('bus', {
    build(el, c) {
      const svg = $('.bs-map', el), C = 64, ctr = ([x, y]) => [x * C + C / 2, y * C + C / 2];
      const rules = $('.bs-rules', el), stB = $('.bs-card.bus .bs-st', el), stC = $('.bs-card.car .bs-st', el);
      rules.innerHTML = ALG.RULES.map((r) => `<li>${r.say}</li>`).join('');
      const gRoad = S(svg, 'g'), gLine = S(svg, 'g'), gCone = S(svg, 'g'), gVeh = S(svg, 'g');
      for (let y = 0; y < ALG.CH; y++) for (let x = 0; x < ALG.CW; x++) {
        if (ALG.road(x, y)) { const r = S(gRoad, 'rect', { class: 'bm-r', x: x * C, y: y * C, width: C + 0.5, height: C + 0.5 }); r.addEventListener('click', () => c.toggle(x, y)); }
      }
      S(gRoad, 'rect', { class: 'bm-frame', x: C - 6, y: C - 6, width: C * 13 + 12, height: C * 6 + 12, rx: 10 });
      [[2, 2, 3, 2], [6, 2, 3, 2], [10, 2, 3, 2], [2, 5, 3, 1], [6, 5, 3, 1], [10, 5, 3, 1]].forEach(([bx, by, bw, bh]) => {
        S(gRoad, 'rect', { class: 'bm-b', x: bx * C + 8, y: by * C + 8, width: bw * C - 16, height: bh * C - 16, rx: 8 });
        for (let k = 0; k < bw * 2; k++) for (let j = 0; j < bh; j++) S(gRoad, 'rect', { class: 'bm-w', x: bx * C + 24 + k * 22, y: by * C + 22 + j * C, width: 10, height: 12, rx: 2 });
      });
      [1, 4, 6].forEach((y) => S(gLine, 'line', { class: 'bm-c', x1: C * 1.5, x2: C * 13.5, y1: y * C + C / 2, y2: y * C + C / 2 }));
      [1, 5, 9, 13].forEach((x) => S(gLine, 'line', { class: 'bm-c', y1: C * 1.5, y2: C * 6.5, x1: x * C + C / 2, x2: x * C + C / 2 }));
      c.P = ALG.busPath();
      S(gLine, 'path', { class: 'bm-route', d: c.P.map((p, i) => (i ? 'L' : 'M') + ctr(p).join(' ')).join('') });
      c.plan = S(gLine, 'path', { class: 'bm-plan', d: '' });
      const [sx, sy] = ctr(ALG.START), [gx, gy] = ctr(ALG.GOAL);
      S(gLine, 'circle', { class: 'bm-pin', cx: sx, cy: sy, r: 10 }); S(gLine, 'circle', { class: 'bm-pin g', cx: gx, cy: gy, r: 12 });
      S(svg, 'text', { class: 'bm-lbl', x: sx - 20, y: sy - 40 }).textContent = '차고';
      S(svg, 'text', { class: 'bm-lbl', x: gx - 20, y: gy + 54 }).textContent = '정류장';
      c.bus = S(gVeh, 'g', { class: 'vh-bus' });
      S(c.bus, 'rect', { class: 'b', x: -24, y: -15, width: 48, height: 30, rx: 6 });
      [-14, 0, 14].forEach((dx) => S(c.bus, 'rect', { class: 'w', x: dx - 5, y: -9, width: 10, height: 9, rx: 2 }));
      c.car = S(gVeh, 'g', { class: 'vh-car' });
      S(c.car, 'path', { d: 'M-20 8V-2L-12 -12H12L20 -2V8Z' }); S(c.car, 'circle', { cx: -10, cy: 9, r: 5 }); S(c.car, 'circle', { cx: 10, cy: 9, r: 5 });
      c.say = S(svg, 'text', { class: 'vh-say', x: -99, y: -99, 'text-anchor': 'middle' });
      c.cones = new Map();
      const place = (g, p, off, dur) => { const [x, y] = ctr(p); gsap.to(g, { x: x + off, y: y + off, duration: dur, ease: 'power1.inOut' }); };
      c.drawPlan = () => { const p = ALG.bfs(c.cpos, ALG.GOAL, c.blocks); c.plan.setAttribute('d', p ? p.map((q, i) => (i ? 'L' : 'M') + ctr(q).join(' ')).join('') : ''); };
      c.ruleAt = () => { let r = 0; ALG.RULES.forEach((u, k) => { const at = c.P.findIndex((p) => p[0] === u.at[0] && p[1] === u.at[1]); if (at <= c.bi) r = k; }); return r; };
      c.ui = () => {
        $$('li', rules).forEach((li, k) => li.classList.toggle('cur', k === c.ruleAt()));
        const bp = c.P[c.bi];
        if (c.bs === 'stuck') { stB.innerHTML = '‘공사 중’은 규칙표에 없는 상황 — <b>버스는 그 자리에 멈춥니다.</b>'; stB.classList.add('bad'); const [x, y] = ctr(bp); gsap.set(c.say, { attr: { x: x - 12, y: y - 30 } }); c.say.textContent = '규칙에 없다!'; }
        else { stB.classList.remove('bad'); c.say.textContent = ''; stB.textContent = c.bs === 'arrived' ? `정류장 도착 · ${c.bi}칸 — 노선표 그대로` : c.run ? `노선표대로 달리는 중 · ${c.bi}칸` : '노선표대로 달립니다.'; }
        stC.classList.toggle('bad', c.cs === 'noway');
        stC.innerHTML = c.cs === 'arrived' ? `정류장 도착 · <b>${c.cn}칸</b>${c.cn > 17 ? ' — 막힌 길을 스스로 돌아왔습니다' : ''}` : c.cs === 'noway' ? '갈 수 있는 길이 하나도 없습니다 — 길이 열릴 때까지 기다립니다.' : c.run ? `길을 다시 찾으며 달리는 중 · ${c.cn}칸` : '같은 길 위에서 출발을 기다립니다.';
      };
      c.toggle = (x, y) => {
        const k = x + ',' + y;
        if (k === ALG.START.join() || k === ALG.GOAL.join() || k === c.P[c.bi].join() || k === c.cpos.join()) return;
        if (c.cones.has(k)) { c.cones.get(k).remove(); c.cones.delete(k); c.blocks.delete(k); D.sfx('tick'); }
        else {
          const g = S(gCone, 'g', { class: 'bm-cone', transform: `translate(${x * C + C / 2} ${y * C + C / 2})` });
          S(g, 'path', { d: 'M-16 18H16L6 -18H-6Z' }); S(g, 'rect', { x: -10, y: -2, width: 20, height: 6 });
          gsap.from(g, { scale: 0, transformOrigin: '50% 100%', duration: 0.35, ease: 'back.out(3)' });
          c.cones.set(k, g); c.blocks.add(k); D.sfx('key');
        }
        c.drawPlan(); c.ui();
      };
      c.stop = () => { if (c.iv) clearInterval(c.iv); c.iv = null; c.run = false; };
      c.reset = () => {
        c.stop(); c.bi = 0; c.cpos = [...ALG.START]; c.bs = 'go'; c.cs = 'go'; c.cn = 0;
        c.cones.forEach((g) => g.remove()); c.cones.clear(); c.blocks = new Set();
        place(c.bus, ALG.START, -12, 0); place(c.car, ALG.START, 12, 0);
        c.drawPlan(); c.ui();
      };
      c.tick = () => {
        if (c.bs !== 'arrived') { const m = ALG.busMove(c.P, c.bi, c.blocks); c.bi = m.i; c.bs = m.state; place(c.bus, c.P[c.bi], -12, 0.3); }
        if (c.cs !== 'arrived') { const m = ALG.carMove(c.cpos, c.blocks); if (m.state !== 'noway') { c.cpos = m.pos; c.cn++; } c.cs = m.state; place(c.car, c.cpos, 12, 0.3); }
        c.drawPlan(); c.ui();
        if (c.bs === 'arrived' && c.cs === 'arrived') { c.stop(); D.sfx('bell'); c.ui(); }
      };
      c.go = () => { if (c.bs === 'arrived' && c.cs === 'arrived') { const keep = [...c.blocks]; c.reset(); keep.forEach((k) => c.toggle(...k.split(',').map(Number))); } if (c.run) return; c.run = true; c.iv = setInterval(c.tick, 380); c.ui(); };
      $('.bs-ctl', el).addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'go') c.go();
        else if (b.dataset.act === 'reset') c.reset();
        else if (b.dataset.act === 'cone') {
          const opts = c.P.slice(Math.max(c.bi + 2, 3), c.P.length - 1).filter((p) => !c.blocks.has(p.join()) && p.join() !== c.cpos.join());
          if (opts.length) { const p = opts[Math.floor(Math.random() * opts.length)]; c.toggle(p[0], p[1]); }
          c.go();
        }
      });
      c.blocks = new Set(); c.cpos = [...ALG.START]; c.bi = 0;
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bs-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(svg, { opacity: 0, y: 30, duration: 0.7 }, 0.3)
        .from($('.bm-route', svg), { strokeDashoffset: 300, duration: 1.2, ease: 'none' }, 0.9)
        .from([c.bus, c.car], { opacity: 0, duration: 0.4 }, 1.1)
        .from($$('.bs-card', el), { x: 60, opacity: 0, stagger: 0.2, duration: 0.6 }, 0.6)
        .from($$('.bs-rules li', el), { x: 20, opacity: 0, stagger: 0.1, duration: 0.35 }, 1.0)
        .from($('.bs-ctl', el), { y: 20, opacity: 0, duration: 0.5 }, 1.3)
        .from($('.bs-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.8);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 08 자동화와 자율화 ═════════ */
  const MORPH = ['동', '도', 'ㄷ', ' ', 'ㅇ', '유', '율'];
  D.define('nadella', {
    build(el, c) {
      const sy = $('.y2', el), o = { k: 0 };
      c.setK = (k) => { k = Math.round(k); sy.textContent = MORPH[k]; sy.classList.toggle('done', k === MORPH.length - 1); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.nd-por .print', el), { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.0, ease: 'power3.inOut' }, 0.1)
        .from($('.nd-por figcaption', el), { y: 20, opacity: 0, duration: 0.5 }, 0.8)
        .from($('.nd-q .l1', el), { x: 60, opacity: 0, duration: 0.6 }, 0.5)
        .from($('.nd-q .l2', el), { x: 60, opacity: 0, duration: 0.6 }, 1.0)
        .to(o, { k: MORPH.length - 1, duration: 0.9, ease: 'none', onUpdate() { c.setK(o.k); } }, 1.9)
        .fromTo(sy, { scale: 1 }, { scale: 1.25, duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out' }, 2.8)
        .from($('.nd-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.0)
        .from($('.nd-def', el), { y: 30, opacity: 0, duration: 0.6 }, 2.4);
      hl(tl, $('.nd-def .hl', el), 3.0, { duration: 0.9 });
      const s1 = D.tl(); tap(s1, $('.nd-road', el), 0, { rotation: 4 }); hl(s1, $('.nd-road .hl', el), 0.4);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.setK(atEnd ? MORPH.length - 1 : 0); },
  });

  /* ═════════ 09 검색 · 도구 · 동료 ═════════ */
  const ERA3 = [
    { say: '“이 정보 어디 있지?”', who: '사람이 먼저 묻는다 — 기계는 찾아 줄 뿐', ai: false, m: '검색', q: '데이터를 어떻게 모으고 저장할 것인가?' },
    { say: '“이 업무 좀 편하게 해줘”', who: '사람이 먼저 명령한다 — 기계는 시킨 일을 한다', ai: false, m: '도구', q: '아날로그 업무를 어떻게 디지털로 전환할 것인가?' },
    { say: '“이 업무 프로세스는 비효율적이니 제가 이렇게 바꿔볼까요?”', who: 'AI가 먼저 제안한다 — 인공지능 파트너', ai: true, m: '동료', q: 'AI가 스스로 판단하고 개선하는 조직을 어떻게 만들 것인가?' },
  ];
  const MICON = [
    '<circle cx="-8" cy="-8" r="26"/><path d="M12 12L34 34"/>',
    '<path d="M-30 30L6 -6"/><path d="M6 -6C0 -22 14 -36 30 -30L18 -18L22 -10L30 -6L40 -18C46 -2 32 12 16 6"/>',
    '<circle class="f" cx="-16" cy="-10" r="7"/><circle class="f" cx="16" cy="-10" r="7"/><path d="M-20 14C-10 26 10 26 20 14"/>',
  ];
  D.define('era', {
    build(el, c) {
      const svg = $('.er-svg', el), bub = $('.er-bub', el), who = $('.er-who', el), qt = $('.er-qt', el), tabs = $$('.er-tab', el);
      const p = S(svg, 'g', { class: 'er-p' });
      S(p, 'path', { class: 'bd', d: 'M90 330C90 250 120 220 170 220S250 250 250 330Z' }); S(p, 'circle', { class: 'hd', cx: 170, cy: 160, r: 48 });
      S(svg, 'text', { class: 'er-nm', x: 170, y: 372, 'text-anchor': 'middle' }).textContent = '사람';
      const m = S(svg, 'g', { class: 'er-m' });
      S(m, 'rect', { x: 990, y: 110, width: 180, height: 180, rx: 34 });
      c.mic = S(m, 'g', { class: 'ic', transform: 'translate(1080 200)' });
      c.mnm = S(svg, 'text', { class: 'er-nm', x: 1080, y: 340, 'text-anchor': 'middle' });
      c.arr = S(svg, 'path', { class: 'er-arr', pathLength: 1 });
      c.era = -1;
      c.set = (i, anim = true) => {
        if (i === c.era) return; c.era = i;
        const E = ERA3[i];
        tabs.forEach((t, k) => t.classList.toggle('on', k === i));
        c.mic.innerHTML = MICON[i]; c.mnm.textContent = E.m === '동료' ? 'AI 동료' : E.m === '도구' ? '도구' : '검색창';
        c.arr.setAttribute('d', E.ai ? 'M960 40H300M330 18L300 40L330 62' : 'M300 40H960M930 18L960 40L930 62');
        bub.classList.toggle('ai', E.ai); who.textContent = E.who; qt.textContent = E.q;
        if (c.tw) c.tw.kill();
        if (anim) {
          gsap.fromTo(c.arr, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut' });
          gsap.fromTo(bub, { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2)' });
          gsap.fromTo([who, $('.er-q', el)], { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4, delay: 0.3 });
          gsap.fromTo(c.mic, { scale: 0.6 }, { scale: 1, svgOrigin: '1080 200', duration: 0.4, ease: 'back.out(3)' });
          c.tw = D.typed($('span', bub), { text: E.say, dur: Math.min(1.8, E.say.length * 0.05) }); D.sfx('flip');
        } else { $('span', bub).textContent = E.say; gsap.set(c.arr, { strokeDashoffset: 0 }); }
      };
      tabs.forEach((t) => t.addEventListener('click', () => { c.user = true; c.set(+t.dataset.i); }));
      c.set(0, false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.er-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(tabs, { y: 30, opacity: 0, stagger: 0.12, duration: 0.5, clearProps: 'transform' }, 0.4)
        .from([p, m], { scale: 0.6, opacity: 0, transformOrigin: '50% 100%', stagger: 0.15, duration: 0.5, ease: 'back.out(2)' }, 0.7)
        .from(c.arr, { strokeDashoffset: 1.02, duration: 0.6 }, 1.1)
        .from([bub, who], { opacity: 0, y: 20, duration: 0.5 }, 1.2)
        .from($('.er-src', el), { opacity: 0, duration: 0.5 }, 1.5);
      tap(tl, $('.er-q', el), 1.3, { rotation: 5 });
      return [tl];
    },
    enter(el, c, { atEnd }) { c.user = false; c.era = -1; c.set(atEnd ? 2 : 0, false); },
    live(el, c) {
      const calls = [gsap.delayedCall(4.2, () => { if (!c.user) c.set(1); }), gsap.delayedCall(8.2, () => { if (!c.user) c.set(2); })];
      return () => { calls.forEach((d) => d.kill()); if (c.tw) c.tw.kill(); };
    },
  });

  /* ═════════ 10 자가 치유 ═════════ */
  D.define('heal', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.hl-q .hand', el), { opacity: 0, y: 30, duration: 0.8 }, 0.2)
        .from($('.hl-ill', el), { opacity: 0, x: 80, duration: 1.0, ease: 'power3.out' }, 0.4);
      const s1 = D.tl();
      s1.to($$('.hl-q path', el), { strokeDashoffset: 0, stagger: 0.25, duration: 0.5, ease: 'power2.inOut' }, 0)
        .to($('.hl-q .hand', el), { opacity: 0.45, duration: 0.4 }, 0.5)
        .from($('.hl-turn', el), { opacity: 0, y: 20, duration: 0.5 }, 0.5)
        .from($('.hl-ans', el), { opacity: 0, y: 40, duration: 0.7 }, 1.0)
        .fromTo($('.hl-ill', el), { scale: 1 }, { scale: 1.04, transformOrigin: '50% 100%', duration: 0.4, yoyo: true, repeat: 1 }, 1.4);
      hl(s1, $('.hl-turn .hl', el), 0.9);
      return [tl, s1];
    },
  });

  /* ═════════ 11 결재 병목 ═════════ */
  const BOOK_SAY = '“최근 부서장 결재 중 병목이 가장 심한 건은 개인별 휴가 결재인데, 업무 중요도에 비해 결재 시간이 너무 오래 걸리니 앞으로는 상신 즉시 자동 승인되도록 규칙을 변경합니다”';
  D.define('audit', {
    build(el, c) {
      const rowsEl = $('.au-rows', el), say = $('.au-say', el), bScan = $('[data-act=scan]', el), bApply = $('[data-act=apply]', el), t0 = $('.t0', el), t1 = $('.t1', el), chart = $('.au-chart svg', el);
      c.log = ALG.makeLog(); c.base = ALG.audit(c.log); c.auto = new Set();
      const MAXW = Math.max(...c.base.rows.map((r) => r.wait));
      rowsEl.innerHTML = ALG.DOCS.map((d) => `<li data-k="${d.k}"><span class="nm">${d.name}</span><span class="n">${d.n}</span><span class="imp">${[1, 2, 3, 4, 5].map((v) => `<i class="${v <= d.imp ? 'f' : ''}"></i>`).join('')}</span><span class="w"><u><s></s></u><b>0</b></span><button class="au-tg" aria-label="${d.name} 자동 승인"></button></li>`).join('');
      c.rows = Object.fromEntries($$('li', rowsEl).map((li) => [li.dataset.k, li]));
      // 차트
      const X = (d) => 50 + (d / 19) * 610, MAXI = Math.max(...c.base.inbox), Y = (v) => 160 - (v / MAXI) * 146;
      S(chart, 'path', { class: 'ac-ax', d: 'M50 6V160H664' });
      S(chart, 'text', { class: 'ac-t', x: 50, y: 184 }).textContent = '1일';
      S(chart, 'text', { class: 'ac-t', x: 664, y: 184, 'text-anchor': 'end' }).textContent = '20일';
      S(chart, 'text', { class: 'ac-t', x: 42, y: 20, 'text-anchor': 'end' }).textContent = MAXI;
      S(chart, 'text', { class: 'ac-t', x: 42, y: 164, 'text-anchor': 'end' }).textContent = '0';
      const line = (inb) => inb.map((v, d) => `${d ? 'L' : 'M'}${X(d)} ${Y(v)}`).join('');
      S(chart, 'path', { class: 'ac-b', d: line(c.base.inbox) });
      c.lineA = S(chart, 'path', { class: 'ac-a', d: line(c.base.inbox) });
      c.render = (anim = true) => {
        const R = ALG.audit(c.log, c.auto);
        R.rows.forEach((r) => {
          const li = c.rows[r.k];
          gsap.to($('.w s', li), { width: (r.wait / MAXW) * 100 + '%', duration: anim ? 0.7 : 0, ease: 'power2.out' });
          $('.w b', li).textContent = c.auto.has(r.k) ? '즉시' : `${fmt(r.wait, 1)}시간`;
          $('.au-tg', li).classList.toggle('on', c.auto.has(r.k));
        });
        const mx = Math.max(...R.inbox);
        D.count(t0, +t0.textContent.replace(/,/g, '') || 0, Math.round(R.total), anim ? 0.8 : 0.01);
        t1.textContent = mx; t0.classList.toggle('dn', R.total < c.base.total - 1); t1.classList.toggle('dn', mx < MAXI);
        if (anim) gsap.to(c.lineA, { attr: { d: line(R.inbox) }, duration: 0.7, ease: 'power2.out' }); else c.lineA.setAttribute('d', line(R.inbox));
        el.classList.toggle('ruled', c.auto.has('vac'));
        c.R = R;
      };
      rowsEl.addEventListener('click', (e) => {
        const b = e.target.closest('.au-tg'); if (!b) return;
        const k = b.closest('li').dataset.k, d = ALG.DOCS.find((x) => x.k === k);
        if (c.auto.has(k)) c.auto.delete(k); else c.auto.add(k);
        D.sfx('key'); c.render();
        if (c.auto.has(k) && d.imp >= 4) say.textContent = `‘${d.name}’까지 자동 승인하면 대기는 사라지지만, 중요도 ${d.imp}짜리 결재를 아무도 살피지 않게 됩니다. 병목을 줄이는 것과 판단을 건너뛰는 것은 다릅니다.`;
        else if (c.auto.has(k)) say.textContent = `‘${d.name}’을(를) 상신 즉시 자동 승인으로 바꿨습니다. 결재 대기 합계와 결재함 곡선이 어떻게 달라졌는지 보세요.`;
        else say.textContent = `‘${d.name}’을(를) 다시 부서장 결재로 되돌렸습니다.`;
      });
      c.scan = () => {
        if (c.busy) return; c.busy = true; bScan.disabled = true;
        Object.values(c.rows).forEach((li) => li.classList.remove('hit'));
        say.textContent = '결재 기록 80건을 읽는 중…';
        const cand = c.R.rows.filter((r) => !c.auto.has(r.k)), tl = gsap.timeline({ onComplete: () => { c.busy = false; bScan.disabled = false; } });
        cand.forEach((r, i) => { tl.call(() => { Object.values(c.rows).forEach((li) => li.classList.remove('scan')); c.rows[r.k].classList.add('scan'); D.sfx('tick'); }, null, i * 0.32); });
        tl.call(() => {
          Object.values(c.rows).forEach((li) => li.classList.remove('scan'));
          if (!cand.length) { say.textContent = '모든 결재가 이미 자동 승인입니다. 부서장이 살펴야 할 결재까지 건너뛰고 있지는 않은지 보세요.'; return; }
          const w = ALG.worst(cand); c.pick = w.k; c.rows[w.k].classList.add('hit'); D.sfx('bell');
          c.tw = D.typed(say, { text: w.k === 'vac' ? BOOK_SAY : `중요도에 비해 가장 오래 기다리는 결재는 ‘${w.name}’입니다(평균 ${fmt(w.wait, 1)}시간). 이 결재의 규칙을 바꿔 볼까요?`, dur: 2.6 });
          bApply.disabled = false;
        }, null, cand.length * 0.32 + 0.1);
      };
      bScan.addEventListener('click', () => c.scan());
      bApply.addEventListener('click', () => {
        if (!c.pick) return; c.auto.add(c.pick); bApply.disabled = true; D.sfx('thud'); c.render();
        if (c.tw) c.tw.kill();
        say.textContent = c.pick === 'vac' ? `AI가 스스로 제안하고 시스템을 업데이트했습니다. 휴가 결재는 이제 즉시 처리되고, 부서장 결재 대기 합계는 ${fmt(c.base.total)}시간 → ${fmt(Math.round(c.R.total))}시간.` : `규칙을 바꿨습니다. 결재 대기 합계 ${fmt(Math.round(c.R.total))}시간.`;
      });
      c.reset = () => {
        if (c.tw) c.tw.kill(); c.busy = false; c.pick = null; c.auto.clear(); bScan.disabled = false; bApply.disabled = true;
        Object.values(c.rows).forEach((li) => li.classList.remove('hit', 'scan'));
        say.textContent = '결재 기록을 읽고, 업무 중요도에 비해 오래 걸리는 결재를 찾습니다. ‘점검 시작’을 누르세요.';
        t0.textContent = '0'; c.render(false);
      };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.au-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.au-hd', el), { opacity: 0, duration: 0.4 }, 0.4)
        .from($$('.au-rows li', el), { x: -40, opacity: 0, stagger: 0.1, duration: 0.45 }, 0.5)
        .from($('.au-sum', el), { y: 20, opacity: 0, duration: 0.5 }, 1.0)
        .from([$('.au-rule', el), $('.au-chart', el)], { y: 20, opacity: 0, stagger: 0.15, duration: 0.5 }, 1.1)
        .from($('.au-src', el), { opacity: 0, duration: 0.5 }, 1.4)
        .from(c.lineA, { opacity: 0, duration: 0.4 }, 1.3);
      tap(tl, $('.au-ai', el), 0.8, { rotation: 4 });
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.tw) c.tw.kill(); },
  });

  /* ═════════ 12 슈퍼 유저 ═════════ */
  D.define('super', {
    build(el, c) {
      const svg = $('.su-grid', el), chart = $('.su-chart', el), dEl = $('.su-stat .d', el), nEl = $('.su-stat .n', el), pEl = $('.su-stat .pct', el);
      const pin = $('.su-p input', el), pOut = $('.su-p b', el), bPlay = $('[data-act=play]', el), TS = 180, TG = 40, SS = 36;
      for (let t = 0; t < 8; t++) S(svg, 'rect', { class: 'sg-team', x: (t % 4) * (TS + TG), y: Math.floor(t / 4) * (TS + TG), width: TS, height: TS, rx: 10 });
      c.seat = [];
      for (let i = 0; i < ALG.N; i++) {
        const s = ALG.seat(i), x = s.tx * (TS + TG) + 18 + s.c * SS, y = s.ty * (TS + TG) + 18 + s.r * SS;
        const e = S(svg, 'circle', { class: 'sg-s', cx: x, cy: y, r: 13 });
        e.addEventListener('click', () => c.pickSeat(i));
        c.seat.push({ e, x, y });
      }
      c.stars = S(svg, 'g');
      const X = (d) => 50 + (d / 60) * 730, Y = (v) => 190 - (v / ALG.N) * 176;
      S(chart, 'path', { class: 'sc-ax', d: 'M50 10V190H784' });
      [[0.5, '50%'], [0.9, '90%']].forEach(([f, t]) => { S(chart, 'line', { class: 'sc-g', x1: 50, x2: 784, y1: Y(ALG.N * f), y2: Y(ALG.N * f) }); S(chart, 'text', { class: 'sc-tx', x: 42, y: Y(ALG.N * f) + 6, 'text-anchor': 'end' }).textContent = t; });
      S(chart, 'text', { class: 'sc-tx', x: 50, y: 214 }).textContent = '0일';
      S(chart, 'text', { class: 'sc-tx', x: 784, y: 214, 'text-anchor': 'end' }).textContent = '60일';
      const ln = S(chart, 'path', { class: 'sc-ln', d: '' });
      c.p = 0.15;
      pin.addEventListener('input', () => { c.p = +pin.value / 100; pOut.textContent = pin.value + '%'; });
      c.paint = () => {
        c.seat.forEach((s, i) => { s.e.classList.toggle('su', c.seeds.has(i)); s.e.classList.toggle('on', !!c.on[i] && !c.seeds.has(i)); });
        c.stars.innerHTML = '';
        c.seeds.forEach((i) => { const { x, y } = c.seat[i]; S(c.stars, 'path', { class: 'sg-star', d: `M${x} ${y - 8}L${x + 2.4} ${y - 2.4}L${x + 8} ${y - 2}L${x + 3.6} ${y + 1.8}L${x + 5} ${y + 7.6}L${x} ${y + 4.4}L${x - 5} ${y + 7.6}L${x - 3.6} ${y + 1.8}L${x - 8} ${y - 2}L${x - 2.4} ${y - 2.4}Z` }); });
        const n = c.on.reduce((a, b) => a + b, 0);
        dEl.textContent = c.day; nEl.textContent = n; pEl.textContent = Math.round((n / ALG.N) * 100) + '%';
        ln.setAttribute('d', c.curve.map((v, d) => `${d ? 'L' : 'M'}${X(d)} ${Y(v)}`).join(''));
      };
      c.stop = () => { if (c.iv) clearInterval(c.iv); c.iv = null; bPlay.textContent = '▶ 하루씩'; };
      c.restart = () => { c.stop(); c.day = 0; c.on = Array(ALG.N).fill(0); c.seeds.forEach((i) => { c.on[i] = 1; }); c.curve = [c.seeds.size]; c.r = ALG.rng((Math.random() * 1e9) | 0); c.paint(); };
      c.pickSeat = (i) => {
        if (c.seeds.has(i)) c.seeds.delete(i);
        else if (c.seeds.size < 10) c.seeds.add(i);
        else { gsap.fromTo(c.seat[i].e, { attr: { r: 18 } }, { attr: { r: 13 }, duration: 0.3 }); return; }
        D.sfx('key'); c.restart();
      };
      c.dayStep = () => {
        if (c.day >= 60 || c.on.every((v) => v)) { c.stop(); return; }
        const prev = c.on; c.on = ALG.spreadDay(c.on, c.p, c.r); c.day++; c.curve.push(c.on.reduce((a, b) => a + b, 0));
        c.on.forEach((v, i) => { if (v && !prev[i]) gsap.fromTo(c.seat[i].e, { attr: { r: 18 } }, { attr: { r: 13 }, duration: 0.35, ease: 'back.out(3)' }); });
        c.paint();
      };
      $('.su-ctl', el).addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'rand') { c.seeds = new Set(ALG.randomSeeds(ALG.rng((Math.random() * 1e9) | 0))); D.sfx('bell'); c.restart(); }
        else if (b.dataset.act === 'clear') { c.seeds.clear(); c.restart(); }
        else if (b.dataset.act === 'play') {
          if (c.iv) { c.stop(); return; }
          if (!c.seeds.size) c.seeds = new Set(ALG.randomSeeds(ALG.rng(7)));
          if (c.day >= 60 || c.on.every((v) => v)) c.restart();
          bPlay.textContent = '❚❚ 멈춤'; c.iv = setInterval(c.dayStep, 240);
        }
      });
      c.reset = () => { c.seeds = new Set(ALG.randomSeeds(ALG.rng(7))); c.restart(); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.su-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.sg-team', svg), { opacity: 0, stagger: 0.06, duration: 0.4 }, 0.3)
        .from(c.seat.map((s) => s.e), { attr: { r: 0 }, stagger: { each: 0.004, from: 'random' }, duration: 0.3 }, 0.5)
        .from(c.stars, { opacity: 0, duration: 0.4 }, 1.4)
        .from($('.su-ill', el), { opacity: 0, x: 60, duration: 0.9 }, 0.3)
        .from([$('.su-ctl', el), $('.su-stat', el)], { y: 20, opacity: 0, stagger: 0.1, duration: 0.5 }, 1.2)
        .from(chart, { opacity: 0, duration: 0.5 }, 1.3)
        .from($('.su-book', el), { opacity: 0, y: 20, duration: 0.6 }, 1.5)
        .from($('.su-src', el), { opacity: 0, duration: 0.5 }, 1.7);
      hl(tl, $('.su-book .hl', el), 2.0);
      const s1 = D.tl();
      s1.to($('.su-book', el), { autoAlpha: 0, duration: 0.3 }, 0);
      tap(s1, $('.su-note', el), 0.2, { rotation: -4 });
      hl(s1, $('.su-note .hl', el), 0.7);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 13 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '2000년대의 질문, “데이터를 어떻게 모으고 저장할 것인가?”입니다. 거대한 도서관은 지었습니다. 다음은 종이와 엑셀에 흩어진 업무를 디지털로 옮기고 API라는 다리로 잇는 일입니다.',
        '2010년대의 질문, “아날로그 업무를 어떻게 디지털로 전환할 것인가?”입니다. 도로는 닦였고 버스 노선도 생겼습니다. 다음 질문은 “AI가 스스로 판단하고 개선하는 조직을 어떻게 만들 것인가?”입니다.',
        'AX의 질문입니다. 전 직원에게 강의를 강제하기보다, 눈이 반짝이는 상위 5%의 작은 성공 사례가 자연스럽게 퍼져 나가게 하세요. 기술 도입이 아니라 문화 변화 — 강제보다 영감입니다.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 2.2 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.en-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i - 1) * 5, opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      s1.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.6);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
