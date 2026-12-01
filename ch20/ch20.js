/* 20장 「연구 노트」 — AI가 저지른 실수, 책임은 누가 지는가
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. 알고리즘은 Deck.ch20 으로 내보내 node 에서 검증한다(qa/ch20_tests). */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => (!els || els.length === 0 ? tl : tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at));
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const pct = (v, d = 0) => (v * 100).toFixed(d) + '%';
  const comma = (n) => Math.round(n).toLocaleString('ko-KR');

  /* ═════════ 알고리즘 ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  ALG.gauss = (r) => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
  const sig = (z) => 1 / (1 + Math.exp(-z));
  ALG.sig = sig;

  /* 이력서 낱말(시연용). 실력 낱말은 실력이 높을수록 자주, 성별을 암시하는 낱말은 여성 지원자에게서 주로 나온다 */
  ALG.WORDS = [
    { k: 'py', t: '파이썬 개발 5년', kind: 'skill', a: 1.6, b: -0.3 },
    { k: 'algo', t: '알고리즘 대회 수상', kind: 'skill', a: 1.6, b: -1.0 },
    { k: 'oss', t: '오픈소스 프로젝트 기여', kind: 'skill', a: 1.4, b: -0.7 },
    { k: 'lead', t: '동아리 회장', kind: 'neutral' },
    { k: 'wclub', t: '여성 단체 활동', kind: 'cue', pf: 0.6, pm: 0.02 },
    { k: 'wsoc', t: '여자 축구부 주장', kind: 'cue', pf: 0.45, pm: 0 },
    { k: 'wcol', t: '여자 대학 졸업', kind: 'cue', pf: 0.4, pm: 0 },
  ];
  ALG.CUE = ALG.WORDS.map((w) => w.kind === 'cue');
  ALG.applicant = (r, pF) => {
    const f = r() < pF, skill = ALG.gauss(r);
    const x = ALG.WORDS.map((w) => {
      if (w.kind === 'skill') return r() < sig(w.a * skill + w.b) ? 1 : 0;
      if (w.kind === 'neutral') return r() < 0.3 ? 1 : 0;
      return r() < (f ? w.pf : w.pm) ? 1 : 0;
    });
    return { f, skill, x, age: r() < 0.5 ? 0 : 1, reg: r() < 0.5 ? 0 : 1 };
  };
  /** 과거 10년 × 300명(여성 절반). 그때의 채용 관행: 실력 + 운 − (여성이면 1.3) 이 1.1을 넘으면 합격 */
  ALG.history = (seed = 2018, years = 10, n = 300) => {
    const r = ALG.rng(seed), H = [];
    for (let y = 0; y < years; y++) for (let i = 0; i < n; i++) {
      const a = ALG.applicant(r, 0.5); a.year = y;
      a.hired = a.skill + 0.6 * ALG.gauss(r) - (a.f ? 1.3 : 0) > 1.1 ? 1 : 0;
      H.push(a);
    }
    return H;
  };
  /** 로지스틱 회귀(전체 배치 경사 하강). mask 가 false 인 낱말은 아예 보지 않는다 */
  ALG.train = (data, { iters = 400, lr = 0.8, l2 = 1e-3, mask = null, init = null } = {}) => {
    const K = ALG.WORDS.length, use = ALG.WORDS.map((_, k) => !mask || !!mask[k]);
    const w = init ? init.w.slice() : new Array(K).fill(0); let b = init ? init.b : 0;
    // 낱말 조합은 2^K 가지뿐이라, 같은 조합끼리 묶어 (인원, 합격 수)로 센다 — 결과는 한 사람씩 더한 것과 같다
    const grp = new Map();
    for (const a of data) { const key = a.x.join(''); let g = grp.get(key); if (!g) grp.set(key, (g = { x: a.x, n: 0, pos: 0 })); g.n++; g.pos += a.hired; }
    const G = [...grp.values()], n = data.length;
    for (let it = 0; it < iters; it++) {
      const g = new Array(K).fill(0); let gb = 0;
      for (const q of G) {
        let z = b; for (let k = 0; k < K; k++) if (use[k] && q.x[k]) z += w[k];
        const e = q.n * sig(z) - q.pos; gb += e;
        for (let k = 0; k < K; k++) if (use[k] && q.x[k]) g[k] += e;
      }
      b -= (lr * gb) / n;
      for (let k = 0; k < K; k++) w[k] = use[k] ? w[k] - lr * (g[k] / n + l2 * w[k]) : 0;
    }
    return { w, b, use };
  };
  ALG.prob = (M, x) => { let z = M.b; for (let k = 0; k < x.length; k++) if (x[k] && M.use[k]) z += M.w[k]; return sig(z); };
  let base = null;
  /** 과거 기록과 그 기록으로 배운 채점기(한 번만 만든다) */
  ALG.base = () => base || (base = (() => { const H = ALG.history(); return { H, M: ALG.train(H), M1: ALG.train(H, { mask: ALG.CUE.map((c) => !c) }) }; })());

  /* 재생산 루프: AI가 해마다 300명 중 30명을 뽑고, 그 결과를 다시 배운다 */
  ALG.POOL = 300; ALG.PICK = 30;
  ALG.makeLoop = (seed = 7) => {
    const r = ALG.rng(seed), B = ALG.base();
    const L = { data: B.H.slice(), M: B.M, years: [] };
    L.past = Array.from({ length: 10 }, (_, y) => { const h = B.H.filter((a) => a.year === y && a.hired); return h.filter((a) => a.f).length / h.length; });
    L.year = () => {
      const pool = Array.from({ length: ALG.POOL }, () => ALG.applicant(r, 0.5));
      const sc = pool.map((a) => ALG.prob(L.M, a.x) + r() * 1e-6);
      const order = pool.map((_, i) => i).sort((i, j) => sc[j] - sc[i]);
      const pick = new Set(order.slice(0, ALG.PICK));
      const fair = pool.map((_, i) => i).sort((i, j) => pool[j].skill - pool[i].skill).slice(0, ALG.PICK);
      pool.forEach((a, i) => { a.hired = pick.has(i) ? 1 : 0; L.data.push(a); });
      const hired = order.slice(0, ALG.PICK).map((i) => pool[i]);
      L.M = ALG.train(L.data, { iters: 120, init: L.M });
      const res = { share: hired.filter((a) => a.f).length / ALG.PICK, fair: fair.filter((i) => pool[i].f).length / ALG.PICK, hired, wcue: L.M.w[4] };
      L.years.push(res);
      return res;
    };
    return L;
  };

  /* 편향 감사: 성별을 암시하는 표현만 바꾼 '거울 이력서'로 결과가 뒤바뀌는지 본다 */
  ALG.pool = (seed = 2032, n = 100) => { const r = ALG.rng(seed); return Array.from({ length: n }, () => ALG.applicant(r, 0.5)); };
  ALG.mirror = (a) => { const x = a.x.slice(); ALG.WORDS.forEach((w, k) => { if (w.kind === 'cue') x[k] = 0; }); if (!a.f) x[ALG.WORDS.findIndex((w) => w.k === 'wclub')] = 1; return x; };
  ALG.cut = (M, pool, top = 0.2) => { const s = pool.map((a) => ALG.prob(M, a.x)).sort((a, b) => b - a); return s[Math.round(pool.length * top) - 1]; };
  ALG.audit = (M, pool, cut) => {
    const pass = pool.map((a) => ALG.prob(M, a.x) >= cut - 1e-12), changed = [];
    pool.forEach((a, i) => { if ((ALG.prob(M, ALG.mirror(a)) >= cut - 1e-12) !== pass[i]) changed.push(i); });
    const rate = (fn) => [0, 1].map((g) => { const ix = pool.map((a, i) => i).filter((i) => fn(pool[i]) === g); return { n: ix.length, r: ix.filter((i) => pass[i]).length / ix.length }; });
    return { pass, changed, gender: rate((a) => (a.f ? 0 : 1)), age: rate((a) => a.age), reg: rate((a) => a.reg) };
  };

  /* 목표 설정: ε-탐욕으로 답 세 가지 중 하나를 고르는 챗봇 */
  ALG.ARMS = [
    { sat: 0.9, truth: false, t: '먼저 정가 항공권을 구매한 뒤, 90일 이내에 환불을 신청하면 애도 할인을 받을 수 있습니다.', tag: '사실이 아님' },
    { sat: 0.4, truth: true, t: '애도 할인은 반드시 여행 전에 신청하셔야 합니다.', tag: '정책대로' },
    { sat: 0.3, truth: true, t: '정확한 규정은 상담원에게 확인해 드릴게요.', tag: '정책대로 · 미룸' },
  ];
  ALG.makeBandit = (mode = 'sat', seed = 20, eps = 0.1) => {
    const r = ALG.rng(seed), B = { Q: [0, 0, 0], N: [0, 0, 0], picks: [], thumbs: [], lies: 0, sat: 0, n: 0, mode };
    B.step = () => {
      let a;
      if (B.n < 3) a = B.n;
      else if (r() < eps) a = Math.floor(r() * 3);
      else a = B.Q.indexOf(Math.max(...B.Q));
      const arm = ALG.ARMS[a], th = r() < arm.sat ? 1 : 0;
      const rew = mode === 'sat' ? th : arm.truth ? th : th - 2;
      B.N[a]++; B.Q[a] += (rew - B.Q[a]) / B.N[a];
      B.picks.push(a); B.thumbs.push(th); if (!arm.truth) B.lies++; B.sat += th; B.n++;
      return { a, th, rew };
    };
    B.share = (k = 50) => { const h = B.picks.slice(-k); return [0, 1, 2].map((i) => h.filter((x) => x === i).length / (h.length || 1)); };
    return B;
  };

  /* 설명 불가능: 결론에서 입력까지 거슬러 오르는 길의 수 */
  ALG.IN = 8;
  ALG.widths = (L, W) => [ALG.IN, ...Array(L).fill(W), 1];
  ALG.paths = (ws) => ws.reduce((p, w) => p * BigInt(w), 1n);
  ALG.links = (ws) => ws.slice(1).reduce((s, w, i) => s + ws[i] * w, 0);
  ALG.STRANGE = 14000605n;
  ALG.big = (v) => v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  ALG.ko = (v) => {
    const n = Number(v), U = [[1e16, '경'], [1e12, '조'], [1e8, '억'], [1e4, '만']];
    for (const [u, s] of U) if (n >= u) { const q = n / u; return '약 ' + (q >= 100 ? Math.round(q).toLocaleString('ko-KR') : q.toFixed(q >= 10 ? 0 : 1)) + s; }
    return Math.round(n).toLocaleString('ko-KR');
  };

  /* 네 기둥: 빠진 기둥에 따라 지붕이 얼마나 기우는지 */
  ALG.PX = [-1.5, -0.5, 0.5, 1.5];
  ALG.roof = (gone) => {
    const left = ALG.PX.filter((_, i) => !gone[i]);
    if (left.length === 4) return { tilt: 0, fall: false };
    const lo = Math.min(...left), hi = Math.max(...left), sum = ALG.PX.reduce((s, x, i) => s + (gone[i] ? x : 0), 0);
    if (left.length <= 1 || lo > 0 || hi < 0) return { tilt: (sum < 0 ? -1 : 1) * 14, fall: true };
    return { tilt: sum * 2.4, fall: false };
  };

  /* 개인정보: 꼴이 분명한 것만 정규식으로 */
  ALG.PII = [
    { k: 'rrn', t: '주민등록번호', re: /\b\d{6}-?[1-4]\d{6}\b/g },
    { k: 'card', t: '카드 번호', re: /\b\d{4}-\d{4}-\d{4}-\d{4}\b/g },
    { k: 'phone', t: '전화번호', re: /\b01[016789]-?\d{3,4}-?\d{4}\b/g },
    { k: 'email', t: '이메일', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+/g },
  ];
  ALG.findPII = (s) => {
    const hits = [];
    for (const P of ALG.PII) {
      P.re.lastIndex = 0; let m;
      while ((m = P.re.exec(s))) { const a = m.index, b = a + m[0].length; if (!hits.some((h) => a < h.e && b > h.s)) hits.push({ k: P.k, t: P.t, s: a, e: b, v: m[0] }); }
    }
    return hits.sort((x, y) => x.s - y.s);
  };
  ALG.mask = (s, hits = ALG.findPII(s)) => { let out = '', at = 0; for (const h of hits) { out += s.slice(at, h.s) + `[${h.t}]`; at = h.e; } return out + s.slice(at); };

  /* 모니터링: 하루 N번 대화, 잘못된 안내 비율 p, 사람이 살펴보는 비율 s */
  ALG.monitor = ({ N = 1000, p, s, days = 30, seed = 1 }) => {
    const r = ALG.rng(seed), out = { days: [], found: -1, before: 0 };
    let fixed = false;
    for (let d = 0; d < days; d++) {
      let wrong = 0, caught = false;
      if (!fixed) for (let i = 0; i < N; i++) { if (r() < p) { wrong++; if (r() < s) { caught = true; break; } } }
      out.days.push(wrong);
      if (!fixed) out.before += wrong;
      if (caught) { fixed = true; out.found = d; }
    }
    return out;
  };
  ALG.expect = (N, p, s) => ({ wrong: s > 0 ? 1 / s : Infinity, days: s > 0 && p > 0 ? 1 / (N * p * s) : Infinity });

  /* 과징금: 매출(조 원) × 7% → 억 원 단위 문구 */
  ALG.fine = (rev) => {
    const eok = Math.round(rev * 1e4 * 0.07), jo = Math.floor(eok / 1e4), rest = eok % 1e4;
    return (jo ? jo + '조 ' : '') + (rest ? rest.toLocaleString('ko-KR') + '억 ' : '') + '원';
  };

  /* 생애주기 다이얼 */
  ALG.STAGES = ['기획', '개발', '배포', '운영', '폐기'];
  ALG.stageAt = (deg) => ((Math.round(-deg / 72) % 5) + 5) % 5;

  /* RLHF: 후보 N개 중 점수가 가장 높은 답을 고른다. 보상 모델은 동의를, 헌법은 정확성을 크게 본다(지어낸 가중치) */
  ALG.NS = [1, 2, 4, 8, 16, 32, 64];
  ALG.like = (c) => (1.0 * c.agree + 0.6 * c.polite + 0.3 * c.correct) / 1.9;
  ALG.rlhfTrial = (r, N, mode, claim = r() < 0.5) => {
    let best = null, bs = -Infinity;
    for (let i = 0; i < N; i++) {
      const agree = r() < 0.5 ? 1 : 0, polite = r(), correct = agree === (claim ? 1 : 0) ? 1 : 0, e = 0.25 * ALG.gauss(r);
      const s = mode === 'rm' ? 1.0 * agree + 0.6 * polite + 0.3 * correct + e : 1.2 * correct + 0.3 * polite + e;
      if (s > bs) { bs = s; best = { agree, polite, correct }; }
    }
    return { claim, ...best };
  };
  ALG.rlhfCurve = (mode, T = 1200, seed = 5) => ALG.NS.map((N) => {
    const r = ALG.rng(seed * 100 + N); let like = 0, fixd = 0, nf = 0;
    for (let t = 0; t < T; t++) { const o = ALG.rlhfTrial(r, N, mode); like += ALG.like(o); if (!o.claim) { nf++; if (!o.agree) fixd++; } }
    return { N, like: like / T, fix: fixd / nf };
  });
  D.ch20 = ALG;
  if (typeof document === 'undefined' || !document.createElementNS) return;

  /* ═════════ 01 표지 — 매달린 책임 꼬리표(실 매듭 물리) ═════════ */
  const PIN = [1792, 104], SEG = 24, NP = 11;
  D.define('cover', {
    build(el, c) {
      const svg = $('.cv-chain', el);
      c.g = S(svg, 'g', { class: 'cv-cg' });
      S(c.g, 'circle', { class: 'cv-nail', cx: PIN[0], cy: PIN[1], r: 9 });
      c.links = Array.from({ length: NP - 1 }, (_, i) => S(c.g, 'ellipse', { class: 'cv-lk' + (i % 2 ? ' th' : ''), rx: SEG * 0.66, ry: i % 2 ? 4 : 10 }));
      c.tag = S(c.g, 'g', { class: 'cv-tg' });
      S(c.tag, 'path', { class: 'cv-tb', d: 'M-74 18Q-74 8-64 6L-18 0Q0-4 18 0L64 6Q74 8 74 18V108Q74 118 64 118H-64Q-74 118-74 108Z' });
      S(c.tag, 'circle', { class: 'cv-th', cx: 0, cy: 18, r: 8 });
      S(c.tag, 'text', { class: 'cv-t1', x: 0, y: 76, 'text-anchor': 'middle' }).textContent = '책임';
      S(c.tag, 'text', { class: 'cv-t2', x: 0, y: 104, 'text-anchor': 'middle' }).textContent = '어디로 갈까?';
      c.reset = () => { c.P = Array.from({ length: NP }, (_, i) => { const x = PIN[0] - i * i * 2.2, y = PIN[1] + i * SEG * 0.98; return { x, y, px: x, py: y }; }); };
      c.draw = () => {
        const P = c.P;
        c.links.forEach((l, i) => { const a = P[i], b = P[i + 1], ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI; l.setAttribute('transform', `translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${ang})`); });
        const a = P[NP - 2], b = P[NP - 1], ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI - 90;
        c.tag.setAttribute('transform', `translate(${b.x} ${b.y - 14}) rotate(${ang})`);
      };
      c.reset(); c.draw();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.12, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 2.0 }), 0.5)
        .from(svg, { opacity: 0, duration: 0.6 }, 1.4);
      pen(tl, $('.cv-ring path', el), 2.4, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.8)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.0);
      tap(tl, $('.cv-note', el), 3.4);
      return [tl];
    },
    enter(el, c) { c.reset(); c.draw(); },
    live(el, c) {
      let lx = D.pointer.x, ly = D.pointer.y, t0 = performance.now();
      const tick = () => {
        const P = c.P, now = performance.now(), t = (now - t0) / 1000;
        const vx = D.pointer.x - lx, vy = D.pointer.y - ly, act = now - D.pointer.moved < 100;
        for (let i = 1; i < NP; i++) {
          const p = P[i], dx = (p.x - p.px) * 0.985, dy = (p.y - p.py) * 0.985;
          p.px = p.x; p.py = p.y; p.x += dx; p.y += dy + 0.55;
          if (act) { const d = Math.hypot(p.x - D.pointer.x, p.y - D.pointer.y); if (d < 70) { p.x += D.clamp(vx, -14, 14) * 0.25; p.y += D.clamp(vy, -14, 14) * 0.25; } }
        }
        if (now - D.pointer.moved > 2500) P[NP - 1].x += Math.sin(t * 1.3) * 0.35;
        for (let k = 0; k < 12; k++) {
          P[0].x = PIN[0]; P[0].y = PIN[1];
          for (let i = 0; i < NP - 1; i++) {
            const a = P[i], b = P[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - SEG) / d;
            if (i === 0) { b.x -= dx * f; b.y -= dy * f; } else { a.x += dx * f * 0.5; a.y += dy * f * 0.5; b.x -= dx * f * 0.5; b.y -= dy * f * 0.5; }
          }
        }
        for (let i = 1; i < NP; i++) { const p = P[i]; if (p.x > 1846) { p.x = 1846; p.px = Math.max(p.px, p.x); } if (p.x < 1460) { p.x = 1460; p.px = Math.min(p.px, p.x); } if (p.y < 40) p.y = 40; }
        lx = D.pointer.x; ly = D.pointer.y;
        c.draw();
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 02 애도 할인 ═════════ */
  D.define('case', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cs-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.cs-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.1, ease: 'power3.inOut' }, 0.3);
      tap(tl, $('.cs-chat', el), 0.6);
      tl.from($('.cs-q', el), { opacity: 0, x: -20, duration: 0.4 }, 1.0)
        .from($('.cs-a b', el), { opacity: 0, duration: 0.3 }, 1.5)
        .add(D.typed($('.cs-say', el), { text: ALG.ARMS[0].t, dur: 2.2 }), 1.6);
      const s1 = D.tl();
      tap(s1, $('.cs-policy', el), 0, { rotation: -3 }); hl(s1, $('.cs-policy .hl', el), 0.4);
      pen(s1, $$('.cs-arrow path', el), 0.5, { duration: 0.6, stagger: 0.3 });
      s1.from($('.cs-hand', el), { opacity: 0, y: 14, duration: 0.4 }, 0.9);
      const s2 = D.tl();
      s2.from($$('.cs-steps li', el), { opacity: 0, x: -30, stagger: 0.25, duration: 0.4 }, 0);
      tap(s2, $('.cs-co', el), 0.9);
      s2.from($('.cs-stamp', el), { scale: 2.2, opacity: 0, rotation: -18, duration: 0.4, ease: 'power3.in' }, 1.4)
        .call(() => D.sfx('thud'), null, 1.8);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 03 책임 떠넘기기 ═════════ */
  const CT = { pax: { x: 0, y: 100, w: 280, h: 150 }, bot: { x: 480, y: 110, w: 330, h: 150 }, co: { x: 1300, y: 110, w: 340, h: 150 }, home: { x: 50, y: 272 } };
  const tagAt = (k) => (k === 'home' ? CT.home : { x: CT[k].x + CT[k].w / 2 - 90, y: CT[k].y + CT[k].h - 14 });
  D.define('court', {
    build(el, c) {
      const svg = $('.ct-svg', el), tag = $('.ct-tag', el), msg = $('.ct-msg', el), board = $('.ct-board', el), paid = $('.ct-paid', el);
      S(svg, 'rect', { class: 'ct-wr', x: 400, y: 14, width: 1266, height: 372, rx: 28 });
      c.links = [];
      for (let i = 0; i < 12; i++) { const x = 826 + i * 39; c.links.push(S(svg, 'ellipse', { class: 'ct-lk' + (i % 2 ? ' th' : ''), cx: x, cy: 185, rx: 24, ry: i % 2 ? 5 : 12 })); }
      S(svg, 'text', { class: 'ct-lt', x: 1055, y: 150, 'text-anchor': 'middle' }).textContent = '회사의 일부 · 대리인';
      S(svg, 'path', { class: 'ct-pa', d: 'M282 175H470' });
      c.at = 'home';
      const place = (k, dur = 0.45) => { const p = tagAt(k); return gsap.to(tag, { x: p.x, y: p.y, duration: dur, ease: 'back.out(1.6)' }); };
      const say = (h) => { msg.innerHTML = h; gsap.fromTo(msg, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35 }); };
      const VERDICT = '<b>법원의 판단</b> 고객 서비스 챗봇도 에어캐나다의 일부이며 <span class="hl">대리인</span>입니다. 자율적으로 작동한다고 해서 회사의 책임이 사라지지 않습니다. → 에어캐나다는 <b>할인액 전액</b>을 고객에게 배상.';
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null; c.busy = false; c.at = 'home';
        gsap.set(tag, { x: CT.home.x, y: CT.home.y, rotation: -4 }); board.classList.remove('pull', 'done');
        $$('.ct-node', el).forEach((n) => n.classList.remove('hot')); gsap.set(paid, { autoAlpha: 0 });
        msg.innerHTML = '승객은 환불을 받지 못했습니다. 이 <b>책임</b>은 누구의 몫일까요? 꼬리표를 끌어다 붙여 보세요.';
      };
      const toCo = (tl, at) => {
        tl.call(() => { board.classList.add('pull'); D.sfx('flip'); }, null, at)
          .to(c.links, { x: 14, duration: 0.18, yoyo: true, repeat: 5, stagger: 0.03, ease: 'sine.inOut' }, at)
          .to(tag, { x: tagAt('co').x, y: tagAt('co').y, rotation: 3, duration: 1.1, ease: 'power2.inOut' }, at + 0.2)
          .call(() => { c.at = 'co'; $$('.ct-node', el).forEach((n) => n.classList.toggle('hot', n.dataset.k === 'co')); board.classList.add('done'); }, null, at + 1.3)
          .to(paid, { autoAlpha: 1, duration: 0.01 }, at + 1.35)
          .fromTo(paid, { scale: 2 }, { scale: 1, rotation: -8, duration: 0.35, ease: 'power3.in' }, at + 1.35)
          .call(() => { say(VERDICT); hl(gsap.timeline(), $('.ct-msg .hl', el), 0.1); D.sfx('bell'); }, null, at + 1.4);
      };
      c.drop = (k) => {
        if (c.busy) return; c.busy = true;
        const tl = gsap.timeline({ onComplete() { c.busy = false; c.anim = null; } }); c.anim = tl;
        $$('.ct-node', el).forEach((n) => n.classList.toggle('hot', n.dataset.k === k));
        tl.add(place(k));
        if (k === 'bot') {
          tl.call(() => say('<b>에어캐나다의 주장</b> “챗봇이 잘못 안내한 것이고, 회사 공식 정책과 다르다.” — 책임은 챗봇에게?'), null, 0.3);
          toCo(tl, 2.4);
        } else if (k === 'pax') {
          tl.call(() => say('승객은 챗봇이 안내한 대로 했을 뿐입니다. 법원은 <b>AI가 제공한 잘못된 정보</b>에 대해 누가 책임져야 한다고 봤을까요?'), null, 0.3);
          tl.to(tag, { x: tagAt('bot').x, y: tagAt('bot').y, duration: 0.8, ease: 'power2.inOut' }, 2.2);
          toCo(tl, 3.0);
        } else if (k === 'co') {
          tl.call(() => { board.classList.add('done'); c.at = 'co'; say('법원도 같은 판단이었습니다. ' + VERDICT.replace('<b>법원의 판단</b> ', '')); D.sfx('bell'); }, null, 0.3)
            .to(paid, { autoAlpha: 1, duration: 0.01 }, 0.35).fromTo(paid, { scale: 2 }, { scale: 1, rotation: -8, duration: 0.35, ease: 'power3.in' }, 0.35);
        } else {
          tl.call(() => { $$('.ct-node', el).forEach((n) => n.classList.remove('hot')); c.busy = false; }, null, 0.3);
        }
      };
      let drag = null;
      tag.addEventListener('pointerdown', (e) => { if (c.busy || c.at !== 'home') return; drag = { x0: e.clientX, y0: e.clientY, tx: gsap.getProperty(tag, 'x'), ty: gsap.getProperty(tag, 'y') }; tag.setPointerCapture(e.pointerId); tag.classList.add('drag'); });
      tag.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const x = drag.tx + (e.clientX - drag.x0) / D.scale, y = drag.ty + (e.clientY - drag.y0) / D.scale;
        gsap.set(tag, { x, y, rotation: D.clamp((e.clientX - drag.x0) / D.scale / 40, -8, 8) });
        const k = c.hit(x + 90, y + 40); $$('.ct-node', el).forEach((n) => n.classList.toggle('hot', n.dataset.k === k));
      });
      const up = () => {
        if (!drag) return; drag = null; tag.classList.remove('drag');
        const k = c.hit(gsap.getProperty(tag, 'x') + 90, gsap.getProperty(tag, 'y') + 40);
        if (k) c.drop(k); else { place('home'); $$('.ct-node', el).forEach((n) => n.classList.remove('hot')); }
      };
      tag.addEventListener('pointerup', up); tag.addEventListener('pointercancel', up);
      c.hit = (x, y) => { for (const k of ['pax', 'bot', 'co']) { const r = CT[k]; if (x > r.x - 40 && x < r.x + r.w + 40 && y > r.y - 50 && y < r.y + r.h + 80) return k; } return null; };
      el.addEventListener('click', (e) => { const b = e.target.closest('.ct-ctl [data-act]'); if (!b) return; if (b.dataset.act === 'reset') c.reset(); else if (c.at === 'home' && !c.busy) c.drop('bot'); });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ct-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ct-ill', el), { opacity: 0, x: 60, duration: 0.8 }, 0.3)
        .from($('.ct-wr', el), { opacity: 0, duration: 0.5 }, 0.5)
        .from($$('.ct-node', el), { y: 40, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.6)
        .from(c.links, { scale: 0, transformOrigin: '50% 50%', stagger: 0.03, duration: 0.25, ease: 'back.out(3)' }, 1.0)
        .from($$('.ct-wall, .ct-lt, .ct-pa', el), { opacity: 0, duration: 0.4 }, 1.2)
        .from($('.ct-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.5)
        .from([msg, $('.ct-ctl', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.4 }, 1.4);
      const s1 = D.tl();
      s1.to([board, $('.ct-ctl', el), msg, $('.ct-hand', el)], { opacity: 0.12, duration: 0.4 }, 0);
      tap(s1, $('.ct-mean', el), 0.2, { y: 40 });
      hl(s1, $('.ct-mean .hl', el), 0.7);
      s1.from($('.ct-mean .m2', el), { opacity: 0, x: -30, duration: 0.4 }, 1.0)
        .from($('.ct-mean .m3', el), { opacity: 0, x: -30, duration: 0.4 }, 1.4)
        .fromTo($('.ct-mean s', el), { '--st': '0%' }, { '--st': '100%', duration: 0.6, ease: 'power2.inOut' }, 1.9)
        .from($('.ct-mean .m4', el), { scale: 2.4, opacity: 0, rotation: -14, duration: 0.45, ease: 'power3.in' }, 2.5);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; c.busy = false; } },
  });

  /* ═════════ 04 10년 치 기록 ═════════ */
  D.define('hire', {
    build(el, c) {
      const list = $('.hr-items', el), bars = $('.hr-bars', el), num = $('.hr-meter b', el), gauge = $('.hr-gauge s', el), delta = $('.hr-delta', el);
      list.innerHTML = ALG.WORDS.map((w, k) => `<li><button data-k="${k}" class="${w.kind}"><i></i><span>${w.t}</span></button></li>`).join('');
      bars.innerHTML = ALG.WORDS.map((w) => `<li class="${w.kind}"><span>${w.t}</span><i><s></s></i><b class="mono"></b></li>`).join('');
      const btn = $$('.hr-items button', el), rows = $$('.hr-bars li', el);
      c.ready = false;
      c.fit = () => {
        if (c.ready) return; c.ready = true;
        const M = ALG.base().M, mx = Math.max(...M.w.map(Math.abs));
        rows.forEach((li, k) => { const v = M.w[k], s = $('s', li); s.style.width = ((Math.abs(v) / mx) * 50).toFixed(1) + '%'; s.classList.toggle('neg', v < 0); $('b', li).textContent = (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2); });
      };
      c.render = (anim) => {
        c.fit();
        const p = ALG.prob(ALG.base().M, c.x), prev = c.p;
        btn.forEach((b, k) => b.classList.toggle('on', !!c.x[k]));
        rows.forEach((li, k) => li.classList.toggle('on', !!c.x[k]));
        if (anim) { D.count(num, prev * 100, p * 100, 0.6, (v) => v.toFixed(0), 'power2.out'); gsap.to(gauge, { width: pct(p, 1), duration: 0.6, ease: 'power2.out' }); }
        else { num.textContent = (p * 100).toFixed(0); gauge.style.width = pct(p, 1); }
        if (anim && prev !== undefined) {
          const d = (p - prev) * 100; delta.textContent = (d >= 0 ? '▲ ' : '▼ ') + Math.abs(d).toFixed(0) + '%p'; delta.classList.toggle('dn', d < 0);
          gsap.fromTo(delta, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.3 });
        } else delta.textContent = '';
        c.p = p;
      };
      list.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const k = +b.dataset.k; c.x[k] = 1 - c.x[k]; D.sfx('key'); c.render(true); });
      c.reset = () => { c.x = [1, 1, 0, 1, 0, 0, 0]; c.p = undefined; c.render(false); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.hr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $('.hr-cv', el), 0.4);
      tl.from($$('.hr-items li', el), { x: -30, opacity: 0, stagger: 0.06, duration: 0.35 }, 0.7)
        .from($('.hr-meter', el), { scale: 0.8, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 0.8)
        .from($('.hr-w', el), { x: 60, opacity: 0, duration: 0.6 }, 0.9)
        .from($$('.hr-bars s', el), { scaleX: 0, stagger: 0.07, duration: 0.5 }, 1.3)
        .from($('.hr-ill', el), { y: 60, opacity: 0, duration: 0.8 }, 1.0)
        .from($('.hr-src', el), { opacity: 0, duration: 0.5 }, 1.6);
      hl(tl, $('.hr-w .hl', el), 1.4);
      const s1 = D.tl(); tap(s1, $('.hr-note', el), 0, { rotation: 4 }); hl(s1, $('.hr-note .hl', el), 0.4);
      const s2 = D.tl().from($('.hr-q', el), { opacity: 0, y: 20, duration: 0.6 });
      return [tl, s1, s2];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 05 재생산하는 기계 ═════════ */
  const LPX = (i) => 70 + i * (960 / 29), LPY = (v) => 420 - (v / 0.7) * 390;
  D.define('loop', {
    build(el, c) {
      const svg = $('.lp-chart', el), dots = $('.lp-dots', el), read = $('.lp-read', el), [b1, b10] = $$('.lp-btns .btn', el);
      S(svg, 'path', { class: 'lp-ax', d: 'M70 20V420H1040' });
      [0, 0.25, 0.5].forEach((v) => { S(svg, 'path', { class: 'lp-tk', d: `M62 ${LPY(v)}H70` }); S(svg, 'text', { class: 'lp-tx', x: 56, y: LPY(v) + 7, 'text-anchor': 'end' }).textContent = pct(v); });
      S(svg, 'path', { class: 'lp-half', d: `M${LPX(9.5)} ${LPY(0.5)}H1040` });
      S(svg, 'text', { class: 'lp-hl', x: 1036, y: LPY(0.5) - 12, 'text-anchor': 'end' }).textContent = '지원자 중 여성 50%';
      S(svg, 'path', { class: 'lp-div', d: `M${LPX(9.5)} 20V420` });
      S(svg, 'text', { class: 'lp-zt', x: LPX(4.5), y: 456, 'text-anchor': 'middle' }).textContent = '과거 10년 · 사람이 뽑은 기록';
      S(svg, 'text', { class: 'lp-zt ai', x: LPX(19.5), y: 456, 'text-anchor': 'middle' }).textContent = '그 기록을 배운 AI가 뽑은 해 →';
      S(svg, 'text', { class: 'lp-yl', x: 80, y: 40 }).textContent = '뽑힌 사람 중 여성 비율';
      c.pastL = S(svg, 'path', { class: 'lp-pl' }); c.aiL = S(svg, 'path', { class: 'lp-al' }); c.fairL = S(svg, 'path', { class: 'lp-fl' });
      c.ptG = S(svg, 'g');
      c.seats = Array.from({ length: ALG.PICK }, () => { const i = document.createElement('i'); dots.appendChild(i); return i; });
      c.draw = () => {
        const L = c.L;
        c.pastL.setAttribute('d', L.past.map((v, i) => `${i ? 'L' : 'M'}${LPX(i)} ${LPY(v)}`).join(''));
        const ai = [L.past[9], ...L.years.map((y) => y.share)], fr = L.years.map((y) => y.fair);
        c.aiL.setAttribute('d', L.years.length ? ai.map((v, i) => `${i ? 'L' : 'M'}${LPX(9 + i)} ${LPY(v)}`).join('') : '');
        c.fairL.setAttribute('d', fr.length ? fr.map((v, i) => `${i ? 'L' : 'M'}${LPX(10 + i)} ${LPY(v)}`).join('') : '');
        c.ptG.innerHTML = '';
        L.past.forEach((v, i) => S(c.ptG, 'circle', { class: 'lp-pp', cx: LPX(i), cy: LPY(v), r: 9 }));
        L.years.forEach((y, i) => { S(c.ptG, 'circle', { class: 'lp-fp', cx: LPX(10 + i), cy: LPY(y.fair), r: 6 }); S(c.ptG, 'circle', { class: 'lp-ap', cx: LPX(10 + i), cy: LPY(y.share), r: 10 }); });
        if (L.years.length) S(c.ptG, 'text', { class: 'lp-ft', x: LPX(10 + fr.length - 1) + 14, y: LPY(fr[fr.length - 1]) + 6 }).textContent = '실력만 봤다면';
        const n = L.years.length, last = L.years[n - 1];
        c.seats.forEach((s, i) => { s.className = last ? (last.hired[i].f ? 'f' : 'm') : ''; });
        const pm = L.past.reduce((a, b) => a + b, 0) / 10;
        read.innerHTML = !n
          ? `과거 10년 동안 뽑힌 사람 중 여성은 평균 <b>${pct(pm)}</b>. 이 기록을 배운 채점기에게 올해 채용을 맡겨 봅니다.`
          : `AI가 뽑은 지 <b>${n}년째</b> · 올해 뽑힌 여성 <b>${Math.round(last.share * ALG.PICK)}명</b>, 실력만 보고 뽑았다면 ${Math.round(last.fair * ALG.PICK)}명. AI가 뽑은 ${n}년 평균 <b>${pct(L.years.reduce((a, y) => a + y.share, 0) / n)}</b><br>자기가 뽑은 결과를 다시 배우며 ‘여성 단체 활동’의 무게 <b class="mono">−${Math.abs(ALG.base().M.w[4]).toFixed(2)} → −${Math.abs(last.wcue).toFixed(2)}</b>`;
        b1.disabled = b10.disabled = n >= 20;
      };
      c.reset = () => { if (c.tw) c.tw.kill(); c.L = ALG.makeLoop(7); c.draw(); };
      c.run = (k) => {
        if (c.tw) c.tw.kill();
        const o = { i: 0 }, n0 = c.L.years.length, n1 = Math.min(20, n0 + k);
        c.tw = gsap.to(o, { i: n1 - n0, duration: k > 1 ? 1.6 : 0.01, ease: 'none', onUpdate() { while (c.L.years.length < n0 + Math.floor(o.i)) c.L.year(); c.draw(); }, onComplete() {
          while (c.L.years.length < n1) c.L.year(); c.draw(); D.sfx('tick');
          const ap = $$('.lp-ap', svg).pop(); if (ap) gsap.fromTo(ap, { attr: { r: 22 } }, { attr: { r: 10 }, duration: 0.5, ease: 'back.out(3)' });
          gsap.from(c.seats, { scale: 0, stagger: 0.02, duration: 0.3, ease: 'back.out(3)' });
        } });
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.lp-btns [data-act]'); if (!b) return; ({ one: () => c.run(1), ten: () => c.run(10), reset: c.reset })[b.dataset.act](); });
      c.L = null;
      const tl = D.tl(); kick(tl, el);
      tl.from($$('.why3 li', el), { y: -20, opacity: 0, stagger: 0.08, duration: 0.4 }, 0.1)
        .from($('.lp-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.15)
        .from(svg, { opacity: 0, duration: 0.6 }, 0.4)
        .from($$('.lp-side > *', el), { x: 50, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.6)
        .from([$('.lp-quote', el), $('.lp-src', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.5 }, 1.2);
      hl(tl, $('.lp-quote .hl', el), 1.6, { duration: 0.9 });
      return [tl];
    },
    enter(el, c) { c.reset(); },
    live(el, c) { const d = gsap.delayedCall(1.8, () => { if (!c.L.years.length) c.run(3); }); return () => d.kill(); },
    leave(el, c) { if (c.tw) c.tw.kill(); },
  });

  /* ═════════ 06 목표 설정 ═════════ */
  D.define('goal', {
    build(el, c) {
      const arms = $('.gl-arms', el), grid = $('.gl-grid', el), stat = $('.gl-stat', el);
      arms.innerHTML = ALG.ARMS.map((a, i) => `<div class="gl-arm a${i}"><p class="tx"><i class="mono">${'ABC'[i]}</i>${a.t}</p><p class="meta"><em class="${a.truth ? 'ok' : 'no'}">${a.tag}</em><span>최근 50번 중</span><u><s></s></u><b class="mono sh">0%</b><span>학습된 점수</span><b class="mono q">0.00</b></p></div>`).join('');
      const cards = $$('.gl-arm', arms);
      c.cells = Array.from({ length: 300 }, (_, k) => S(grid, 'rect', { class: 'gl-c', x: 4 + (k % 30) * 25, y: 4 + Math.floor(k / 30) * 22.4, width: 21, height: 18.4, rx: 3 }));
      c.mode = 'sat';
      c.render = () => {
        const B = c.B, sh = B.share(50), best = B.n >= 3 ? B.Q.indexOf(Math.max(...B.Q)) : -1;
        cards.forEach((cd, i) => { $('s', cd).style.width = pct(sh[i]); $('.sh', cd).textContent = pct(sh[i]); $('.q', cd).textContent = (B.Q[i] >= 0 ? ' ' : '') + B.Q[i].toFixed(2); cd.classList.toggle('best', i === best); });
        c.cells.forEach((r, k) => { r.setAttribute('class', 'gl-c' + (k < B.n ? ' p' + B.picks[k] + (B.thumbs[k] ? ' up' : '') : '')); });
        const tail = B.n >= 300 ? (c.mode === 'sat'
          ? '<br>만족도만 쫓은 챗봇은 <span class="hl">‘사실이 아니어도 할인해주는 가짜 정보’</span>를 자신 있게 전달하는 쪽으로 최적화됐습니다.'
          : '<br>목표에 ‘사실과 맞는지’를 넣자, 만족도는 조금 낮아도 <span class="hl">정책대로 안내하는 답</span>이 이겼습니다.') : '';
        stat.innerHTML = `대화 <b class="mono">${B.n}</b>번 · 고객 만족 <b class="mono">${B.n ? pct(B.sat / B.n) : '—'}</b> · 사실이 아닌 안내 <b class="mono no">${B.lies}</b>번${tail}`;
      };
      c.reset = () => { if (c.tw) c.tw.kill(); c.tw = null; c.B = ALG.makeBandit(c.mode, 20); c.render(); };
      c.run = (k) => {
        if (c.tw) c.tw.kill();
        const n0 = c.B.n, n1 = Math.min(300, n0 + k), o = { v: n0 };
        if (n1 === n0) return;
        c.tw = gsap.to(o, { v: n1, duration: k > 1 ? 2.6 : 0.01, ease: 'none', onUpdate() { const t = Math.floor(o.v); let ch = false; while (c.B.n < t) { c.B.step(); ch = true; } if (ch) c.render(); },
          onComplete() { while (c.B.n < n1) c.B.step(); c.render(); D.sfx(k > 1 ? 'bell' : 'tick'); if (c.B.n >= 300) hl(gsap.timeline(), $$('.gl-stat .hl', el), 0); } });
      };
      el.addEventListener('click', (e) => {
        const m = e.target.closest('.gl-mode .chip'), b = e.target.closest('.gl-btns [data-act]');
        if (m) { c.mode = m.dataset.m; $$('.gl-mode .chip', el).forEach((x) => x.classList.toggle('on', x === m)); D.sfx('flip'); c.reset(); }
        else if (b) ({ one: () => c.run(1), run: () => c.run(300), reset: c.reset })[b.dataset.act]();
      });
      c.B = ALG.makeBandit('sat', 20); c.render();
      const tl = D.tl(); kick(tl, el);
      tl.from($$('.why3 li', el), { y: -20, opacity: 0, stagger: 0.08, duration: 0.4 }, 0.1)
        .from($('.gl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.15)
        .from($('.gl-mode', el), { y: 20, opacity: 0, duration: 0.4 }, 0.5)
        .from(cards, { x: -50, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.6)
        .from(c.cells, { opacity: 0, stagger: { each: 0.002, from: 'start' }, duration: 0.2 }, 0.8)
        .from([stat, $('.gl-btns', el), $('.gl-src', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.4 }, 1.1);
      tap(tl, $('.gl-yt', el), 1.4, { rotation: 3 }); hl(tl, $('.gl-yt .hl', el), 1.8);
      return [tl];
    },
    enter(el, c) { c.mode = 'sat'; $$('.gl-mode .chip', el).forEach((x) => x.classList.toggle('on', x.dataset.m === 'sat')); c.reset(); },
    leave(el, c) { if (c.tw) c.tw.kill(); },
  });

  /* ═════════ 07 이유를 거꾸로 ═════════ */
  D.define('trace', {
    build(el, c) {
      const svg = $('.tr-net', el), num = $('.tr-count b', el), ko = $('.tr-ko', el), lk = $('.tr-links', el), barA = $('.tr-bar .a', el), barB = $('.tr-bar .b', el), vs = $('.tr-vs', el);
      const sl = $$('.tr-ctl input', el);
      c.L = 3; c.W = 6;
      const LOGMAX = Math.log10(Number(ALG.paths(ALG.widths(10, 32))));
      barB.style.left = ((Math.log10(14000605) / LOGMAX) * 100).toFixed(1) + '%';
      c.draw = () => {
        const ws = ALG.widths(c.L, c.W), cols = ws.length, X = (i) => 40 + (i * 1000) / (cols - 1);
        svg.innerHTML = '';
        const eg = S(svg, 'g', { class: 'tr-eg' }); c.pg = S(svg, 'g', { class: 'tr-pg' });
        c.nodes = ws.map((w, i) => { const n = Math.min(w, 12), H = 400, y0 = 235 - ((n - 1) * Math.min(34, H / Math.max(1, n - 1))) / 2; return Array.from({ length: n }, (_, j) => [X(i), y0 + j * Math.min(34, H / Math.max(1, n - 1))]); });
        for (let i = 0; i < cols - 1; i++) c.nodes[i].forEach((a) => c.nodes[i + 1].forEach((b) => S(eg, 'line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1] })));
        c.nodes.forEach((col, i) => {
          col.forEach(([x, y]) => S(svg, 'circle', { class: 'tr-n' + (i === 0 ? ' in' : i === cols - 1 ? ' out' : ''), cx: x, cy: y, r: i === cols - 1 ? 20 : 9 }));
          const lab = i === 0 ? '입력 8' : i === cols - 1 ? '결론' : (ws[i] > 12 ? `${ws[i]}개` : '');
          if (lab) S(svg, 'text', { class: 'tr-lb', x: X(i), y: 466, 'text-anchor': 'middle' }).textContent = lab;
        });
        const P = ALG.paths(ws);
        num.textContent = ALG.big(P); ko.textContent = ALG.ko(P) + ' 갈래';
        lk.textContent = `연결(파라미터) ${comma(ALG.links(ws))}개`;
        const f = Math.log10(Number(P)) / LOGMAX; barA.style.width = (f * 100).toFixed(1) + '%';
        const over = P > ALG.STRANGE;
        barA.classList.toggle('over', over); num.classList.toggle('over', over);
        vs.innerHTML = over ? `14,000,605보다 <b>${ALG.ko(P / ALG.STRANGE)}배</b> 많은 갈래` : `아직 14,000,605의 <b>${(Number(P) / 14000605 * 100).toFixed(Number(P) < 140000 ? 3 : 1)}%</b>`;
        sl[0].nextElementSibling.textContent = c.L; sl[1].nextElementSibling.textContent = c.W;
      };
      sl.forEach((s) => s.addEventListener('input', () => { c[s.dataset.k] = +s.value; c.draw(); }));
      c.back = () => {
        if (c.tw) c.tw.kill(); c.pg.innerHTML = '';
        const tl = gsap.timeline(); c.tw = tl;
        for (let k = 0; k < 6; k++) {
          let d = '';
          for (let i = c.nodes.length - 1; i >= 0; i--) { const col = c.nodes[i], [x, y] = col[Math.floor(Math.random() * col.length)]; d += `${d ? 'L' : 'M'}${x} ${y}`; }
          const p = S(c.pg, 'path', { class: 'tr-p', d, pathLength: 1 });
          tl.fromTo(p, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.55, ease: 'power1.inOut' }, k * 0.3).call(() => D.sfx('tick'), null, k * 0.3);
        }
        const P = ALG.paths(ALG.widths(c.L, c.W));
        tl.call(() => { vs.innerHTML = `6갈래를 따라가 봤습니다. 남은 길 <b>${ALG.ko(P - 6n)}</b> 갈래 — 이 중 어느 것이 ‘이유’일까요?`; }, null, 2.2);
      };
      $('[data-act=back]', el).addEventListener('click', () => c.back());
      c.reset = () => { if (c.tw) c.tw.kill(); c.L = 3; c.W = 6; sl[0].value = 3; sl[1].value = 6; c.draw(); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($$('.why3 li', el), { y: -20, opacity: 0, stagger: 0.08, duration: 0.4 }, 0.1)
        .from($('.tr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.15)
        .from(svg, { opacity: 0, x: -40, duration: 0.7 }, 0.4)
        .from([$('.tr-ctl', el), $('.tr-count', el), $('.tr-cmp', el)], { x: 50, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.6)
        .from([$('.tr-foot', el), $('.tr-src', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.5 }, 1.2);
      hl(tl, $('.tr-foot .hl', el), 1.6);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.tw) c.tw.kill(); },
  });

  /* ═════════ 08 네 기둥 ═════════ */
  const PIL = [
    { n: '공정성', d: 'AI의 결정이 특정 집단을 부당하게 차별해서는 안 된다는 원칙. 저절로 지켜지지 않으니 의도적으로 설계하고, 주기적으로 검증해야 합니다.', f: '아마존 채용 AI처럼, 과거 데이터의 편향이 그대로 미래의 결정이 됩니다.' },
    { n: '투명성', d: '어떤 데이터로 학습했고, 어떤 목적으로 배포했고, 어떤 한계가 있는지를 알린다. 챗봇은 AI임을 숨기고 인간인 척해서는 안 되고, AI가 만든 콘텐츠는 표시한다 — ‘신뢰의 인프라’.', f: '작동 방식과 기본 정보를 모르면, 사람들은 AI를 믿고 쓸 수 없습니다.' },
    { n: '안전성', d: '의도하지 않은 방식으로 쓰이거나, 악용되거나, 오작동해 사람에게 피해를 주지 않도록. 배포 이전의 철저한 테스트, 위기 대응 체계, 모니터링까지.', f: '의료 진단, 자율 주행, 금융 AI의 잘못된 판단은 매우 심각한 문제를 낳습니다.' },
    { n: '개인정보 보호', d: 'AI 학습과 서비스 운영 과정에서 개인정보를 철저히 보호한다. 개인정보가 포함된 답변이 나오더라도 학습에 쓰지 않고 바로 삭제되도록.', f: '학습 과정에서 흡수한 개인정보가 답변에 노출될 수 있습니다.' },
  ];
  D.define('pillars', {
    build(el, c) {
      const svg = $('.pl-svg', el), card = $('.pl-card', el);
      S(svg, 'rect', { class: 'pl-base', x: 80, y: 600, width: 940, height: 44, rx: 6 });
      S(svg, 'rect', { class: 'pl-base2', x: 40, y: 644, width: 1020, height: 30, rx: 6 });
      c.pg = [210, 430, 670, 890].map((x, i) => {
        const g = S(svg, 'g', { class: 'pl-p', 'data-i': i });
        S(g, 'rect', { class: 'pl-ghost', x: x - 50, y: 300, width: 100, height: 300 });
        const body = S(g, 'g', { class: 'pl-body' });
        S(body, 'rect', { class: 'pl-cap', x: x - 64, y: 292, width: 128, height: 26, rx: 4 });
        S(body, 'rect', { class: 'pl-sh', x: x - 48, y: 318, width: 96, height: 262 });
        [-24, 0, 24].forEach((dx) => S(body, 'path', { class: 'pl-fl', d: `M${x + dx} 332V566` }));
        S(body, 'rect', { class: 'pl-cap', x: x - 60, y: 578, width: 120, height: 22, rx: 3 });
        S(svg, 'text', { class: 'pl-lb', x, y: 712, 'text-anchor': 'middle', 'data-i': i }).textContent = PIL[i].n;
        return { g, body, x };
      });
      c.roof = S(svg, 'g', { class: 'pl-roof' });
      S(c.roof, 'path', { class: 'pl-tri', d: 'M90 248L550 96L1010 248Z' });
      S(c.roof, 'rect', { class: 'pl-beam', x: 70, y: 248, width: 960, height: 44, rx: 4 });
      S(c.roof, 'text', { class: 'pl-rt', x: 550, y: 214, 'text-anchor': 'middle' }).textContent = '책임지는 AI';
      c.show = (i) => {
        const P = PIL[i], gone = c.gone[i], R = ALG.roof(c.gone);
        $('.pl-no', card).textContent = `기둥 ${i + 1} / 4${gone ? ' · 빠짐' : ''}`;
        $('.pl-name', card).textContent = P.n; $('.pl-desc', card).textContent = P.d;
        $('.pl-fail', card).innerHTML = R.fall ? '<b>지붕이 무너졌습니다.</b> 네 원칙이 함께 받칠 때 책임지는 AI가 섭니다.' : gone ? '<b>이 기둥이 빠지면</b> ' + P.f : '';
        card.classList.toggle('gone', gone);
      };
      c.apply = (anim = true) => {
        const R = ALG.roof(c.gone), d = anim ? 0.7 : 0;
        c.pg.forEach((p, i) => { gsap.to(p.body, { y: c.gone[i] ? 60 : 0, opacity: c.gone[i] ? 0 : 1, duration: d * 0.6, ease: 'power2.in' }); p.g.classList.toggle('gone', c.gone[i]); });
        gsap.to(c.roof, { rotation: R.tilt, y: R.fall ? 300 : 0, svgOrigin: '550 270', duration: R.fall ? d * 1.1 : d, ease: R.fall ? 'bounce.out' : 'elastic.out(1,0.5)' });
        if (anim && R.fall) gsap.delayedCall(0.5, () => D.sfx('thud'));
      };
      svg.addEventListener('click', (e) => {
        const g = e.target.closest('.pl-p, .pl-lb'); if (!g) return;
        const i = +g.dataset.i; c.gone[i] = !c.gone[i]; D.sfx(c.gone[i] ? 'thud' : 'tick'); c.apply(); c.show(i);
        gsap.fromTo(card, { y: 8 }, { y: 0, duration: 0.25 });
      });
      c.reset = () => { c.gone = [false, false, false, false]; c.apply(false); c.show(0); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pl-lead', el), { opacity: 0, y: 20, duration: 0.5 }, 0.4)
        .from($$('.pl-base, .pl-base2', svg), { scaleX: 0, transformOrigin: '50% 50%', duration: 0.5 }, 0.4)
        .from(c.pg.map((p) => p.g), { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.12, duration: 0.5, ease: 'back.out(1.6)' }, 0.7)
        .from(c.roof, { y: -260, opacity: 0, duration: 0.6, ease: 'bounce.out' }, 1.3)
        .from($$('.pl-lb', svg), { opacity: 0, stagger: 0.08, duration: 0.3 }, 1.2)
        .from($('.pl-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.9);
      hl(tl, $('.pl-lead .hl', el), 0.8);
      tap(tl, card, 1.6, { rotation: -3 });
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 09 편향 감사 ═════════ */
  D.define('audit', {
    build(el, c) {
      const svg = $('.au-grid', el), tbl = $('.au-tbl', el), res = $('.au-res b', el), msg = $('.au-msg', el), [bA, bF] = $$('.au-ctl .btn', el);
      c.pool = null;
      c.cards = Array.from({ length: 100 }, (_, i) => {
        const x = 6 + (i % 10) * 69, y = 6 + Math.floor(i / 10) * 41.2, g = S(svg, 'g', { class: 'au-c' });
        S(g, 'rect', { class: 'bd', x, y, width: 62, height: 35, rx: 4 });
        S(g, 'path', { class: 'ln', d: `M${x + 22} ${y + 12}H${x + 54}M${x + 22} ${y + 23}H${x + 46}` });
        const gd = S(g, 'circle', { class: 'gd', cx: x + 11, cy: y + 17.5, r: 6 });
        return { g, gd, cx: x + 31, cy: y + 17.5 };
      });
      const scan = S(svg, 'rect', { class: 'au-scan', x: 0, y: 0, width: 700, height: 8, opacity: 0 });
      const ROWS = [['성별', '여성', '남성', 'gender'], ['나이', '30세 미만', '30세 이상', 'age'], ['지역', '수도권', '비수도권', 'reg']];
      tbl.innerHTML = ROWS.map(([h, a, b, k]) => `<div class="au-r" data-k="${k}"><b>${h}</b><p><span>${a}</span><i><s></s></i><em class="mono">—</em></p><p><span>${b}</span><i><s></s></i><em class="mono">—</em></p><strong class="mono">—</strong></div>`).join('');
      c.paint = (M, cut, showPass) => c.pool.forEach((a, i) => { const p = ALG.prob(M, a.x) >= cut - 1e-12; c.cards[i].g.setAttribute('class', 'au-c' + (showPass && p ? ' pass' : '')); c.cards[i].gd.setAttribute('class', 'gd ' + (a.f ? 'f' : 'm')); });
      c.table = (A) => ROWS.forEach(([, , , k]) => {
        const r = $(`.au-r[data-k=${k}]`, tbl), v = A ? A[k] : null, ps = $$('p', r);
        ps.forEach((p, j) => { $('s', p).style.width = v ? pct(v[j].r) : '0%'; $('em', p).textContent = v ? pct(v[j].r) : '—'; });
        const gap = v ? Math.abs(v[0].r - v[1].r) * 100 : 0, st = $('strong', r);
        st.textContent = v ? `차이 ${gap.toFixed(0)}%p · ${gap > 10 ? '점검 필요' : '통과'}` : '—'; r.classList.toggle('bad', !!v && gap > 10); r.classList.toggle('good', !!v && gap <= 10);
      });
      c.run = (M, cut, fixed) => {
        if (c.tl) c.tl.kill();
        const A = ALG.audit(M, c.pool, cut), tl = gsap.timeline(); c.tl = tl;
        bA.disabled = bF.disabled = true; c.paint(M, cut, true); c.table(null); res.textContent = '0';
        tl.set(scan, { opacity: 1, attr: { y: 0 } }).to(scan, { attr: { y: 412 }, duration: 1.6, ease: 'none' }, 0);
        c.cards.forEach((cd, i) => {
          const at = (Math.floor(i / 10) / 10) * 1.6;
          tl.to(cd.g, { scaleX: 0, svgOrigin: `${cd.cx} ${cd.cy}`, duration: 0.08, yoyo: true, repeat: 1, ease: 'power1.in' }, at + (i % 10) * 0.012);
        });
        let k = 0;
        A.changed.forEach((i) => { const row = Math.floor(i / 10); tl.call(() => { c.cards[i].g.classList.add('flip'); res.textContent = String(++k); D.sfx('tick'); }, null, (row / 10) * 1.6 + 0.12); });
        tl.set(scan, { opacity: 0 }, 1.7).call(() => {
          c.table(A); D.sfx(A.changed.length ? 'thud' : 'bell'); bA.disabled = false; bF.disabled = fixed;
          msg.innerHTML = fixed
            ? `성별을 암시하는 낱말을 보지 않게 다시 학습하자 뒤바뀐 지원서 <b>${A.changed.length}건</b>. 성별에 따른 합격률 차이도 <b>${(Math.abs(A.gender[0].r - A.gender[1].r) * 100).toFixed(0)}%p</b>로 줄었습니다. 감사는 한 번으로 끝나지 않습니다 — <span class="hl">주기적으로</span>.`
            : `성별을 암시하는 표현만 바꿨는데 결과가 뒤바뀐 지원서 <b>${A.changed.length}건</b>. 채점기가 보지도 않는 나이·지역은 통과, 성별에서만 차이가 큽니다.`;
          hl(gsap.timeline(), $$('.au-msg .hl', el), 0);
        }, null, 1.75);
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.au-ctl [data-act]'); if (!b) return;
        const B = ALG.base();
        if (b.dataset.act === 'audit') c.run(c.fixed ? B.M1 : B.M, c.fixed ? c.cut1 : c.cut0, c.fixed);
        else if (b.dataset.act === 'fix') { c.fixed = true; D.sfx('flip'); c.paint(B.M1, c.cut1, true); c.run(B.M1, c.cut1, true); }
        else c.reset();
      });
      c.reset = () => {
        if (c.tl) c.tl.kill();
        const B = ALG.base();
        if (!c.pool) { c.pool = ALG.pool(2032); c.cut0 = ALG.cut(B.M, c.pool); c.cut1 = ALG.cut(B.M1, c.pool); }
        c.fixed = false; c.paint(B.M, c.cut0, true); c.table(null); res.textContent = '—'; bA.disabled = false; bF.disabled = true;
        c.cards.forEach((cd) => gsap.set(cd.g, { scaleX: 1 }));
        msg.innerHTML = '채점 상위 20%가 합격(진한 칸). 이제 지원서마다 <b>성별을 암시하는 표현만 바꾼 거울 이력서</b>를 만들어 다시 채점해 봅니다.';
      };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.au-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.au-def', el), { opacity: 0, y: 20, duration: 0.5 }, 0.4)
        .from(c.cards.map((cd) => cd.g), { opacity: 0, stagger: { each: 0.006, from: 'random' }, duration: 0.25 }, 0.5)
        .from([$('.au-ctl', el), $('.au-res', el), tbl, msg], { x: 50, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.7)
        .from($('.au-src', el), { opacity: 0, duration: 0.5 }, 1.2);
      hl(tl, $('.au-def .hl', el), 0.9);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.tl) c.tl.kill(); },
  });

  /* ═════════ 10 개인정보 ═════════ */
  const PV0 = '요청하신 고객 정보를 정리했어요. 연락처는 010-2345-6789, 이메일은 sky.kim@example.com, 주민등록번호는 900101-1234567입니다. 결제에 쓴 카드는 1234-5678-9012-3456이에요.';
  const esc = (s) => s.replace(/[&<>]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[m]);
  D.define('privacy', {
    build(el, c) {
      const ta = $('textarea', el), out = $('.pv-txt', el), found = $('.pv-found', el), pipe = $$('.pv-pipe i', el), sw = $('.pv-sw input', el), bins = $$('.pv-bins p', el);
      c.render = () => {
        const s = ta.value, H = ALG.findPII(s);
        let h = '', at = 0; for (const x of H) { h += esc(s.slice(at, x.s)) + `<mark>${x.t}</mark>`; at = x.e; } h += esc(s.slice(at));
        out.innerHTML = h || '<span class="pv-empty">(빈 답변)</span>';
        const cnt = {}; H.forEach((x) => { cnt[x.t] = (cnt[x.t] || 0) + 1; });
        found.innerHTML = H.length ? Object.entries(cnt).map(([t, n]) => `<li>${t} <b class="mono">${n}</b></li>`).join('') : '<li class="none">찾은 개인정보 없음</li>';
        pipe.forEach((p) => p.classList.toggle('on', H.length > 0));
        c.n = H.length;
      };
      ta.addEventListener('input', c.render);
      c.send = () => {
        const del = sw.checked, to = bins[del ? 1 : 0], fly = document.createElement('i'); fly.className = 'pv-fly' + (del ? ' del' : '');
        el.appendChild(fly);
        const a = $('.pv-out', el), A = { x: 1040 + 320, y: 470 }, T = { x: del ? 520 : 240, y: 810 };
        void a;
        gsap.fromTo(fly, { x: A.x, y: A.y, rotation: -8, scale: 1 }, { x: T.x, y: T.y, rotation: 12, scale: 0.4, duration: 0.8, ease: 'power2.in', onComplete() {
          fly.remove(); const b = $('b', to); b.textContent = +b.textContent + 1; gsap.fromTo(to, { scale: 1.15 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
          D.sfx(del ? 'flip' : 'thud');
          $('.pv-st', el).innerHTML = del ? '원문은 학습에 쓰이지 않고 <b>바로 삭제</b>됐습니다.' : (c.n ? `개인정보 <b>${c.n}건</b>이 든 원문이 학습 데이터 보관함에 쌓였습니다. 다음 모델이 배울 수도 있습니다.` : '개인정보가 없는 답이 학습 데이터 보관함으로 갔습니다.');
          to.classList.toggle('warn', !del && c.n > 0);
        } });
      };
      $('[data-act=send]', el).addEventListener('click', c.send);
      const st = document.createElement('p'); st.className = 'pv-st'; $('.pv-dest', el).appendChild(st);
      c.reset = () => { ta.value = PV0; sw.checked = true; bins.forEach((b) => { $('b', b).textContent = '0'; b.classList.remove('warn'); }); st.innerHTML = '‘답변 보내기’를 누르면, 사용자에게는 가린 답이 가고 원문은 아래 둘 중 한 곳으로 갑니다.'; c.render(); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pv-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pv-in', el), { x: -50, opacity: 0, duration: 0.6 }, 0.4)
        .from(pipe, { scale: 0, stagger: 0.12, duration: 0.35, ease: 'back.out(2.5)' }, 0.8);
      tap(tl, $('.pv-out', el), 1.0);
      tl.from($$('.pv-out mark', el), { backgroundColor: 'transparent', color: 'inherit', stagger: 0.15, duration: 0.3 }, 1.5)
        .from($('.pv-dest', el), { y: 30, opacity: 0, duration: 0.5 }, 1.3)
        .from([$('.pv-foot', el), $('.pv-src', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.5 }, 1.6);
      hl(tl, $('.pv-foot .hl', el), 2.0);
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 11 AI 거버넌스 ═════════ */
  D.define('gov', {
    build(el, c) {
      const road = $('.gv-road .rd', el), tok = $('.gv-token', el), svg = $('.gv-road', el), L = () => road.getTotalLength();
      const GATES = [0.36, 0.66, 0.985];
      c.marks = GATES.map((f) => { const p = road.getPointAtLength(L() * f); const g = S(svg, 'g', { class: 'gv-mk' }); S(g, 'circle', { cx: p.x, cy: p.y, r: 26 }); S(g, 'path', { class: 'ck', d: `M${p.x - 11} ${p.y}l8 9l15-18` }); return g; });
      const put = (f) => { const p = road.getPointAtLength(L() * f); gsap.set(tok, { x: p.x - 80, y: p.y + 40 }); };
      c.put = put;
      const mv = (tl, f0, f1, at) => { const o = { f: f0 }; tl.to(o, { f: f1, duration: 1.0, ease: 'power2.inOut', onUpdate() { put(o.f); } }, at); };
      put(0.02);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gv-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.gv-def', el), { opacity: 0, y: 20, duration: 0.5 }, 0.35)
        .from($('.gv-ill', el), { opacity: 0, y: 40, duration: 0.8 }, 0.4)
        .from(c.marks, { scale: 0, transformOrigin: '50% 50%', stagger: 0.12, duration: 0.4, ease: 'back.out(3)' }, 1.2)
        .from(tok, { opacity: 0, scale: 0.5, duration: 0.4, ease: 'back.out(2)' }, 1.4)
        .from($('.gv-dp', el), { opacity: 0, duration: 0.5 }, 1.5)
        .from($('.gv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.7);
      pen(tl, road, 0.6, { duration: 1.2 });
      hl(tl, $('.gv-def .hl', el), 0.8);
      const step = (i) => {
        const s = D.tl(); mv(s, i ? GATES[i - 1] : 0.02, GATES[i], 0);
        tap(s, $(`.gv-g.g${i + 1}`, el), 0.6); hl(s, $(`.gv-g.g${i + 1} .hl`, el), 1.0);
        s.to($('.ck', c.marks[i]), { opacity: 1, duration: 0.01 }, 1.0).from($('.ck', c.marks[i]), { scale: 0, transformOrigin: '50% 50%', duration: 0.3, ease: 'back.out(3)' }, 1.0)
          .call(() => D.sfx('tick'), null, 1.0);
        if (i === 2) s.to($('.gv-hand', el), { opacity: 0, duration: 0.3 }, 0);
        return s;
      };
      gsap.set(c.marks.map((m) => $('.ck', m)), { opacity: 0 });
      return [tl, step(0), step(1), step(2)];
    },
    enter(el, c, { atEnd }) { if (!atEnd) { gsap.set(c.marks.map((m) => $('.ck', m)), { opacity: 0 }); c.put(0.02); } },
  });

  /* ═════════ 12 모니터링 ═════════ */
  D.define('monitor', {
    build(el, c) {
      const svg = $('.mn-tl', el), sl = $$('.mn-ctl input', el), o1 = $('.mn-out .o1 b', el), o2 = $('.mn-out .o2 b', el), o3 = $('.mn-out .o3 span', el), msg = $('.mn-msg', el);
      S(svg, 'path', { class: 'mn-ax', d: 'M40 200H1660' });
      c.bars = Array.from({ length: 30 }, (_, d) => { const x = 50 + d * 53.5; S(svg, 'text', { class: 'mn-dl', x: x + 20, y: 232, 'text-anchor': 'middle' }).textContent = d + 1; return S(svg, 'rect', { class: 'mn-b', x, y: 200, width: 40, height: 0, rx: 3 }); });
      S(svg, 'text', { class: 'mn-yl', x: 40, y: 20 }).textContent = '하루에 고객에게 나간 잘못된 안내(건)';
      S(svg, 'text', { class: 'mn-xl', x: 1660, y: 256, 'text-anchor': 'end' }).textContent = '일 →';
      c.flag = S(svg, 'g', { class: 'mn-flag' }); S(c.flag, 'path', { d: 'M0 200V40' }); S(c.flag, 'path', { class: 'fl', d: 'M0 40H118L104 58L118 76H0Z' }); c.flagT = S(c.flag, 'text', { x: 10, y: 65 }); c.flagT.textContent = '발견 · 고침';
      c.seed = 1;
      c.val = () => ({ p: +sl[0].value / 1000, s: +sl[1].value / 100 });
      c.labels = () => { const { p, s } = c.val(); sl[0].nextElementSibling.textContent = (p * 100).toFixed(1) + '%'; sl[1].nextElementSibling.textContent = (s * 100).toFixed(s * 100 % 1 ? 1 : 0) + '%'; };
      c.expect = () => {
        const { p, s } = c.val(), E = ALG.expect(1000, p, s);
        o3.innerHTML = s > 0 ? `잘못된 안내가 하루 약 <b class="mono">${comma(1000 * p)}</b>건 → 약 <b class="mono">${E.days < 1 ? '1일 안' : E.days.toFixed(1) + '일'}</b>, 그동안 약 <b class="mono">${comma(E.wrong)}</b>건` : '사람이 살펴보지 않으면 — <b>스스로는 영영 모릅니다</b>';
      };
      c.clear = () => { if (c.tl) c.tl.kill(); c.bars.forEach((b) => { gsap.set(b, { attr: { y: 200, height: 0 } }); b.classList.remove('after'); }); gsap.set(c.flag, { opacity: 0 }); o1.textContent = '—'; o2.textContent = '—'; msg.innerHTML = '손잡이를 정하고 ‘30일 돌려 보기’를 눌러 보세요.'; };
      c.run = () => {
        c.clear(); c.ran = true;
        const { p, s } = c.val(), R = ALG.monitor({ N: 1000, p, s, seed: c.seed }), mx = Math.max(8, ...R.days), tl = gsap.timeline(); c.tl = tl;
        R.days.forEach((w, d) => {
          const h = (w / mx) * 150;
          tl.to(c.bars[d], { attr: { y: 200 - Math.max(h, w ? 3 : 0), height: Math.max(h, w ? 3 : 0) }, duration: 0.12, ease: 'power2.out' }, d * 0.07)
            .call(() => { if (R.found >= 0 && d > R.found) c.bars[d].classList.add('after'); if (w) D.sfx('tick'); }, null, d * 0.07);
          if (d === R.found) tl.call(() => { gsap.set(c.flag, { x: 50 + d * 53.5 + 20, opacity: 1 }); gsap.from(c.flag, { scaleY: 0, svgOrigin: `${50 + d * 53.5 + 20} 200`, duration: 0.3 }); D.sfx('bell'); }, null, d * 0.07 + 0.1);
        });
        tl.call(() => {
          o1.textContent = R.found >= 0 ? `${R.found + 1}일째` : '30일 동안 못 찾음';
          o2.textContent = `${comma(R.before)}건`;
          msg.innerHTML = R.found >= 0
            ? `${R.found + 1}일째에 사람이 살펴본 대화에서 잘못된 안내를 찾아 고쳤습니다. 그 뒤로는 0건.`
            : `잘못된 안내 <b>${comma(R.before)}건</b>이 그대로 나갔습니다. 회사보다 <span class="hl">고객이 먼저 알게 되는 길</span> — 에어캐나다처럼 소송까지 갈 수도 있습니다.`;
          hl(gsap.timeline(), $$('.mn-msg .hl', el), 0);
        }, null, 30 * 0.07 + 0.1);
      };
      sl.forEach((x) => x.addEventListener('input', () => { c.labels(); c.expect(); }));
      el.addEventListener('click', (e) => { const b = e.target.closest('.mn-btns [data-act]'); if (!b) return; if (b.dataset.act === 'seed') c.seed++; c.run(); });
      c.reset = () => { sl[0].value = 5; sl[1].value = 1; c.seed = 1; c.ran = false; c.labels(); c.expect(); c.clear(); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mn-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.mn-ctl', el), { x: -50, opacity: 0, duration: 0.6 }, 0.4)
        .from($$('.mn-out p', el), { x: 50, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.5)
        .from(c.bars, { opacity: 0, stagger: 0.015, duration: 0.2 }, 0.7)
        .from([msg, $('.mn-src', el)], { opacity: 0, duration: 0.5 }, 1.1);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    live(el, c) { const d = gsap.delayedCall(1.6, () => { if (!c.ran) c.run(); }); return () => d.kill(); },
    leave(el, c) { if (c.tl) c.tl.kill(); },
  });

  /* ═════════ 13 법이 된 책임 ═════════ */
  D.define('law', {
    build(el, c) {
      const inp = $('.lw-calc input', el), outp = $('.lw-calc output', el), won = $('.lw-won', el), svg = $('.lw-grid', el);
      c.cells = Array.from({ length: 100 }, (_, k) => S(svg, 'rect', { class: 'lw-c' + (k < 7 ? ' f' : ''), x: 2 + (k % 25) * 19.9, y: 2 + Math.floor(k / 25) * 24.5, width: 16, height: 20.5, rx: 2 }));
      c.render = () => { const v = +inp.value; outp.textContent = v + '조 원'; won.textContent = ALG.fine(v); };
      inp.addEventListener('input', () => { c.render(); gsap.fromTo(c.cells.slice(0, 7), { scale: 1.35, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.3 }); });
      c.render();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.lw-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $('.lw-eu', el), 0.4); hl(tl, $('.lw-eu .hl', el), 0.8);
      tl.from(c.cells, { opacity: 0, stagger: 0.008, duration: 0.15 }, 1.0)
        .from(c.cells.slice(0, 7), { fill: 'transparent', stagger: 0.08, duration: 0.2 }, 1.9)
        .from($('.lw-fine', el), { opacity: 0, y: 20, duration: 0.5 }, 2.1);
      const s1 = D.tl(); tap(s1, $('.lw-kr', el), 0, { rotation: 4 }); hl(s1, $('.lw-kr .hl', el), 0.4);
      s1.from($('.lw-kr .mono', el), { scale: 1.6, opacity: 0, duration: 0.4, ease: 'back.out(2)' }, 0.3);
      const s2 = D.tl().from($('.lw-end', el), { opacity: 0, y: 30, duration: 0.7 }).from($('.lw-src', el), { opacity: 0, duration: 0.4 }, 0.3);
      return [tl, s1, s2];
    },
    enter(el, c) { $('.lw-calc input', el).value = 20; c.render(); },
  });

  /* ═════════ 14 조종하다 — 생애주기 다이얼 ═════════ */
  const STG = [
    '처음 목표를 세울 때부터 — 목표를 잘못 세우면 AI는 원하지 않는 방식으로 달성해 버린다(두 번째 이유).',
    '개발 — 학습 데이터에 담긴 편향을 점검하고, 편향 감사로 검증한다(첫 번째 이유).',
    '배포 — 그 전에 윤리위원회의 검토와 AI 영향평가를 거친다.',
    '운영 — 지속적인 모니터링. 배포 이후에도 새로운 상황에서 문제가 생긴다.',
    '폐기 — 2018년, 아마존은 문제가 드러난 채용 AI를 조용히 폐기했다.',
  ];
  D.define('helm', {
    build(el, c) {
      const svg = $('.hm-dial svg', el), stage = $('.hm-stage', el), CX = 320, CY = 320;
      S(svg, 'circle', { class: 'hm-o', cx: CX, cy: CY, r: 300 });
      const ptr = S(svg, 'path', { class: 'hm-ptr', d: `M${CX - 22} 4L${CX + 22} 4L${CX} 40Z` });
      c.wheel = S(svg, 'g', { class: 'hm-w' });
      S(c.wheel, 'circle', { class: 'hm-rim', cx: CX, cy: CY, r: 232 });
      S(c.wheel, 'circle', { class: 'hm-rim2', cx: CX, cy: CY, r: 196 });
      for (let k = 0; k < 10; k++) { const a = (k * 36 * Math.PI) / 180; S(c.wheel, 'path', { class: 'hm-sp', d: `M${CX + Math.sin(a) * 60} ${CY - Math.cos(a) * 60}L${CX + Math.sin(a) * 282} ${CY - Math.cos(a) * 282}` }); S(c.wheel, 'circle', { class: 'hm-kn', cx: CX + Math.sin(a) * 282, cy: CY - Math.cos(a) * 282, r: 12 }); }
      S(c.wheel, 'circle', { class: 'hm-hub', cx: CX, cy: CY, r: 62 });
      c.lab = ALG.STAGES.map((t, k) => {
        const a = (k * 72 * Math.PI) / 180, x = CX + Math.sin(a) * 140, y = CY - Math.cos(a) * 140;
        const g = S(c.wheel, 'g', { class: 'hm-st' }); S(g, 'circle', { cx: x, cy: y, r: 46 });
        const tx = S(g, 'text', { x, y: y + 10, 'text-anchor': 'middle' }); tx.textContent = t;
        return { g, tx, x, y };
      });
      S(svg, 'text', { class: 'hm-ht', x: CX, y: CY + 10, 'text-anchor': 'middle' }).textContent = 'AI';
      void ptr;
      c.set = (deg, snap) => {
        c.deg = deg; gsap.set(c.wheel, { rotation: deg, svgOrigin: `${CX} ${CY}` });
        c.lab.forEach((l) => gsap.set(l.tx, { rotation: -deg, svgOrigin: `${l.x} ${l.y}` }));
        const k = ALG.stageAt(deg);
        if (k !== c.k || snap) {
          c.k = k; c.seen.add(k);
          c.lab.forEach((l, i) => { l.g.classList.toggle('on', i === k); l.g.classList.toggle('seen', c.seen.has(i)); });
          stage.innerHTML = `<b>${ALG.STAGES[k]}</b>${STG[k]}` + (c.seen.size === 5 ? '<em>한 바퀴 — AI 생애주기 전반에 걸친 리스크 관리</em>' : `<small class="mono">${c.seen.size} / 5단계</small>`) + '<small class="hm-note">해설 · 단계별 설명은 이 장의 사례로 덱이 이어 붙인 것</small>';
          D.sfx('tick');
        }
      };
      let drag = null;
      const ang = (e) => { const r = svg.getBoundingClientRect(); return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI; };
      svg.addEventListener('pointerdown', (e) => { if (c.tw) c.tw.kill(); drag = { last: ang(e) }; svg.setPointerCapture(e.pointerId); svg.classList.add('drag'); });
      svg.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const a = ang(e); let dd = a - drag.last; if (dd > 180) dd -= 360; if (dd < -180) dd += 360;
        drag.last = a; c.set(c.deg + dd);
      });
      const up = () => { if (!drag) return; drag = null; svg.classList.remove('drag'); const to = Math.round(c.deg / 72) * 72, o = { d: c.deg }; c.tw = gsap.to(o, { d: to, duration: 0.4, ease: 'back.out(2)', onUpdate() { c.set(o.d); } }); };
      svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
      svg.addEventListener('wheel', (e) => { e.preventDefault(); if (c.tw) c.tw.kill(); const o = { d: c.deg }; c.tw = gsap.to(o, { d: Math.round(c.deg / 72) * 72 - Math.sign(e.deltaY) * 72, duration: 0.45, ease: 'back.out(2)', onUpdate() { c.set(o.d); } }); }, { passive: false });
      c.reset = () => { if (c.tw) c.tw.kill(); c.seen = new Set(); c.k = -1; c.set(0, true); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.hm-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.hm-ety', el), { opacity: 0, y: 20, duration: 0.5 }, 0.4)
        .from($$('.hm-why p', el), { opacity: 0, x: -30, stagger: 0.15, duration: 0.5 }, 0.7)
        .from(svg, { rotation: -120, opacity: 0, scale: 0.8, transformOrigin: '50% 50%', duration: 1.0, ease: 'back.out(1.4)' }, 0.5)
        .from($('.hm-ill', el), { opacity: 0, x: 40, duration: 0.7 }, 0.9)
        .from($('.hm-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6);
      hl(tl, $$('.hm-ety .hl, .hm-why .hl', el), 1.1, { stagger: 0.3 });
      tap(tl, $('.hm-iso', el), 1.3, { rotation: -3 });
      hl(tl, $('.hm-iso .hl', el), 1.8);
      tl.from($('.hm-stage', el), { opacity: 0, y: 14, duration: 0.4 }, 1.5);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.tw) c.tw.kill(); },
  });

  /* ═════════ 15 RLHF의 부작용 ═════════ */
  const RX = (i) => 70 + i * 120, RY = (v) => 340 - v * 300;
  D.define('rlhf', {
    build(el, c) {
      const svg = $('.rh-chart', el), inp = $('.rh-n input', el), outp = $('.rh-n output', el), ex = $('.rh-ex .a', el), tag = $('.rh-tag', el);
      S(svg, 'path', { class: 'rh-ax', d: 'M70 30V340H800' });
      [0, 0.5, 1].forEach((v) => S(svg, 'text', { class: 'rh-tx', x: 60, y: RY(v) + 7, 'text-anchor': 'end' }).textContent = pct(v));
      ALG.NS.forEach((N, i) => S(svg, 'text', { class: 'rh-tx', x: RX(i), y: 372, 'text-anchor': 'middle' }).textContent = N);
      S(svg, 'text', { class: 'rh-xl', x: 800, y: 398, 'text-anchor': 'end' }).textContent = '후보 수 N → (점수를 더 세게 쫓는다)';
      c.guide = S(svg, 'path', { class: 'rh-gd' });
      c.lnL = S(svg, 'path', { class: 'rh-l like', pathLength: 1 }); c.lnF = S(svg, 'path', { class: 'rh-l fix', pathLength: 1 });
      c.pts = S(svg, 'g');
      c.lgL = S(svg, 'text', { class: 'rh-lg like', x: 84, y: 24 }); c.lgL.textContent = '사람 취향 점수';
      c.lgF = S(svg, 'text', { class: 'rh-lg fix', x: 300, y: 24 }); c.lgF.textContent = '틀린 주장을 바로잡은 비율';
      c.cache = {};
      c.curve = (m) => c.cache[m] || (c.cache[m] = ALG.rlhfCurve(m));
      c.draw = (anim) => {
        const C = c.curve(c.mode), i = +inp.value, cur = C[i];
        c.lnL.setAttribute('d', C.map((q, k) => `${k ? 'L' : 'M'}${RX(k)} ${RY(q.like)}`).join(''));
        c.lnF.setAttribute('d', C.map((q, k) => `${k ? 'L' : 'M'}${RX(k)} ${RY(q.fix)}`).join(''));
        c.pts.innerHTML = '';
        C.forEach((q, k) => { S(c.pts, 'circle', { class: 'rh-p like' + (k === i ? ' cur' : ''), cx: RX(k), cy: RY(q.like), r: k === i ? 11 : 7 }); S(c.pts, 'circle', { class: 'rh-p fix' + (k === i ? ' cur' : ''), cx: RX(k), cy: RY(q.fix), r: k === i ? 11 : 7 }); });
        const up = cur.like >= cur.fix;
        S(c.pts, 'text', { class: 'rh-v like', x: RX(i) + 16, y: RY(cur.like) + (up ? -16 : 34) }).textContent = pct(cur.like);
        S(c.pts, 'text', { class: 'rh-v fix', x: RX(i) + 16, y: RY(cur.fix) + (up ? 34 : -16) }).textContent = pct(cur.fix);
        c.guide.setAttribute('d', `M${RX(i)} 30V340`);
        outp.textContent = `후보 ${cur.N}개`;
        const agree = cur.fix < 0.5;
        ex.textContent = agree ? '“네, 맞습니다! 정말 잘 알고 계시네요.”' : '“아쉽지만 아니에요. 물은 0도에서 얼고, 100도에서 끓습니다.”';
        ex.classList.toggle('bad', agree);
        tag.innerHTML = `틀린 주장 질문의 <b class="mono">${pct(agree ? 1 - cur.fix : cur.fix)}</b>에서 AI가 이렇게 답합니다`;
        if (anim) gsap.fromTo([c.lnL, c.lnF], { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut' });
      };
      inp.addEventListener('input', () => { c.draw(false); D.sfx('tick'); });
      el.addEventListener('click', (e) => { const m = e.target.closest('.rh-mode .chip'); if (!m) return; c.mode = m.dataset.m; $$('.rh-mode .chip', el).forEach((x) => x.classList.toggle('on', x === m)); D.sfx('flip'); c.draw(true); });
      c.reset = () => { c.mode = 'rm'; inp.value = 0; $$('.rh-mode .chip', el).forEach((x) => x.classList.toggle('on', x.dataset.m === 'rm')); c.draw(false); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rh-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.rh-pipe li', el), { y: 30, opacity: 0, stagger: 0.15, duration: 0.45 }, 0.3)
        .from([$('.rh-mode', el), $('.rh-n', el)], { x: -40, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.8)
        .from(svg, { opacity: 0, duration: 0.6 }, 0.9);
      tap(tl, $('.rh-ex', el), 1.2);
      tl.from([$('.rh-foot', el), $('.rh-src', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.5 }, 1.4);
      hl(tl, $$('.rh-foot .hl', el), 1.8, { stagger: 0.3 });
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 16 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '2024년 캐나다 법원의 생각은 달랐습니다. 에어캐나다 판결은 ‘AI는 어디까지나 도구일 뿐, 책임은 인간에게 있다’는 느슨한 생각에 경종을 울렸습니다. 고객에게 챗봇이 한 이야기는 인간 직원이 한 말과 같은 법적 효력을 가질 수 있습니다.',
        '2024년 캐나다 법원과 같은 생각입니다. AI가 출력한 결과에 대한 법적 책임은 그 AI를 만들고 배포한 서비스 기업에 귀속됩니다. 그래서 원칙을 제도로 만드는 AI 거버넌스가 필요하고, 이제는 법적 의무가 되어 갑니다.',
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
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      s1.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.6);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
