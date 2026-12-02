/* 19장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  // 받침 유무(0이면 없음, 8이면 ㄹ) — 조사를 고를 때 쓴다
  const _bat = (s) => { const t = String(s), c = t.charCodeAt(t.length - 1) - 0xAC00; return c >= 0 && c <= 11171 ? c % 28 : 0; };
  const _ro = (s) => { const b = _bat(s); return b === 0 || b === 8 ? "로" : "으로"; };
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  /** pathLength="1" 인 선을 펜으로 긋듯 */
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  /** 형광펜을 왼쪽에서 오른쪽으로 */
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  /** 카드를 톡 붙이듯 */
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const pct = (v) => (Math.abs(v) < 0.005 ? '0%' : (v > 0 ? '+' : '−') + Math.round(Math.abs(v) * 100) + '%');

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch19_tests) ═════════ */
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

  /* 표지: 손으로 그은 선(점 목록)을 모눈점에 맞춰 가로·세로 선분으로 바꾼다 */
  ALG.gridSnap = (P, G = 40) => {
    const res = [P[0]]; let acc = 0;
    for (let k = 1; k < P.length; k++) {           // 선을 따라 G*0.8 간격으로 다시 뽑는다
      const a = P[k - 1], b = P[k], d = Math.hypot(b.x - a.x, b.y - a.y);
      acc += d;
      if (acc >= G * 0.8) { res.push(b); acc = 0; }
    }
    res.push(P[P.length - 1]);
    const g = [];
    for (const p of res) {
      const q = { x: Math.round(p.x / G) * G, y: Math.round(p.y / G) * G }, l = g[g.length - 1];
      if (!l || l.x !== q.x || l.y !== q.y) {
        if (l && l.x !== q.x && l.y !== q.y) g.push({ x: q.x, y: l.y });   // 대각선이면 모퉁이를 하나 끼운다
        g.push(q);
      }
    }
    // 한 줄로 늘어선 가운데 점은 지운다
    const o = [];
    for (const p of g) {
      const a = o[o.length - 2], b = o[o.length - 1];
      if (a && ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y))) o[o.length - 1] = p; else o.push(p);
    }
    return o;
  };

  /* 02~03 SNOMED CT: 표기가 달라도 같은 개념이면 같은 코드 */
  ALG.SYN = { '급성 심근경색': '57054005', 'AMI': '57054005', 'Acute Myocardial Infarction': '57054005' };
  ALG.code = (s) => ALG.SYN[s] || null;
  ALG.HOSP = [['서울', '종합병원'], ['부산', '대학병원'], ['뉴욕', '병원']];
  ALG.RECORDS = [   // 시연용 가상 기록
    ['급성 심근경색', '폐렴', '급성 심근경색', '골절', '당뇨병', '급성 심근경색', '고혈압', '천식'],
    ['AMI', '위염', '폐렴', 'AMI', '급성 심근경색', '골절', '고혈압', '당뇨병'],
    ['Pneumonia', 'Acute Myocardial Infarction', 'Fracture', 'AMI', 'Diabetes', 'Acute Myocardial Infarction', 'Asthma', 'Hypertension'],
  ];
  /** mode 'str': 글자가 똑같은 기록만, 'code': 같은 코드로 묶이는 기록 모두 */
  ALG.find = (q, mode) => {
    const out = [], cq = ALG.code(q);
    ALG.RECORDS.forEach((col, h) => col.forEach((dx, i) => {
      const hit = mode === 'str' ? dx === q : cq !== null && ALG.code(dx) === cq;
      if (hit) out.push([h, i]);
    }));
    return out;
  };

  /* 06 두 진영: 규칙 사전(정확히 같은 낱말만) vs 작은 신경망(글자 조각의 패턴) */
  ALG.CLS = ['흉통', '두통', '복통'];
  ALG.DICT = { '흉통': 0, '흉부 통증': 0, '가슴 통증': 0, '두통': 1, '두부 통증': 1, '머리 통증': 1, '복통': 2, '복부 통증': 2, '배 통증': 2 };
  ALG.lookup = (s) => { const k = s.trim(); return Object.prototype.hasOwnProperty.call(ALG.DICT, k) ? ALG.DICT[k] : -1; };
  ALG.TRAIN = [   // 시연용 예문
    ['흉통', '가슴 통증', '가슴이 아파요', '가슴이 너무 아파요', '가슴이 답답하고 아파요', '가슴이 조이는 느낌', '가슴이 찌릿해요', '왼쪽 가슴이 아파요', '흉부 통증', '가슴에 압박감', 'chest pain', '가슴 쪽이 뻐근해요'],
    ['두통', '머리 통증', '머리가 아파요', '머리가 너무 아파요', '머리가 지끈거려요', '머리가 깨질 듯 아파요', '관자놀이가 욱신거려요', '뒷머리가 당겨요', '두부 통증', 'headache', '머리가 무거워요'],
    ['복통', '배 통증', '배가 아파요', '배가 너무 아파요', '아랫배가 아파요', '배가 콕콕 쑤셔요', '속이 쓰리고 아파요', '윗배가 더부룩해요', '복부 통증', 'stomachache', '배가 살살 아파요'],
  ];
  ALG.F = 96;
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % ALG.F; };
  /** 글자 하나·두 글자 조각을 세어 96칸에 담는다(해시) */
  ALG.feat = (s) => {
    const t = '^' + s.trim().toLowerCase().replace(/\s+/g, ' ') + '$', v = new Float64Array(ALG.F);
    for (let i = 0; i < t.length; i++) {
      if (i > 0 && i < t.length - 1) v[hash('1' + t[i])] += 1;
      if (i < t.length - 1) v[hash('2' + t[i] + t[i + 1])] += 1;
    }
    let n = 0; for (const x of v) n += x * x; n = Math.sqrt(n) || 1;
    for (let k = 0; k < v.length; k++) v[k] /= n;
    return v;
  };
  ALG.makeNet = (seed = 19, H = 12) => {
    const r = ALG.rng(seed), F = ALG.F, C = 3, u = () => (r() * 2 - 1) * 0.5;
    const N = { H, W1: Array.from({ length: H }, () => Array.from({ length: F }, u)), b1: new Array(H).fill(0), W2: Array.from({ length: C }, () => Array.from({ length: H }, u)), b2: new Array(C).fill(0) };
    N.P = H * F + H + C * H + C;
    const nz = (x) => { if (!x.nz) { x.nz = []; for (let k = 0; k < F; k++) if (x[k]) x.nz.push(k); } return x.nz; };   // 0이 아닌 칸만 계산
    N.fwd = (x) => {
      const ix = nz(x);
      const h = N.W1.map((w, j) => { let z = N.b1[j]; for (const k of ix) z += w[k] * x[k]; return Math.tanh(z); });
      const z = N.W2.map((w, c) => { let s = N.b2[c]; for (let j = 0; j < H; j++) s += w[j] * h[j]; return s; });
      const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), se = e.reduce((a, b) => a + b, 0);
      return { h, p: e.map((v) => v / se) };
    };
    N.data = ALG.TRAIN.flatMap((list, c) => list.map((s) => ({ x: ALG.feat(s), c })));
    N.train = (epochs = 360, lr = 1.6) => {
      const n = N.data.length;
      for (let ep = 0; ep < epochs; ep++) {
        const gW1 = N.W1.map(() => new Float64Array(F)), gb1 = new Float64Array(H), gW2 = N.W2.map(() => new Float64Array(H)), gb2 = new Float64Array(C);
        let loss = 0;
        for (const { x, c } of N.data) {
          const { h, p } = N.fwd(x);
          loss -= Math.log(Math.max(1e-12, p[c]));
          const dz = p.map((v, k) => v - (k === c ? 1 : 0));                    // 출력층의 오차
          for (let k = 0; k < C; k++) { gb2[k] += dz[k]; for (let j = 0; j < H; j++) gW2[k][j] += dz[k] * h[j]; }
          for (let j = 0; j < H; j++) {                                          // 오차를 은닉층으로 거꾸로(역전파)
            let dh = 0; for (let k = 0; k < C; k++) dh += N.W2[k][j] * dz[k];
            const dp = dh * (1 - h[j] * h[j]);
            gb1[j] += dp; for (const q of x.nz) gW1[j][q] += dp * x[q];
          }
        }
        for (let k = 0; k < C; k++) { N.b2[k] -= (lr * gb2[k]) / n; for (let j = 0; j < H; j++) N.W2[k][j] -= (lr * gW2[k][j]) / n; }
        for (let j = 0; j < H; j++) { N.b1[j] -= (lr * gb1[j]) / n; for (let q = 0; q < F; q++) N.W1[j][q] -= (lr * gW1[j][q]) / n; }
        N.loss = loss / n;
      }
      return N;
    };
    N.guess = (s) => { const o = N.fwd(ALG.feat(s)); o.top = o.p.indexOf(Math.max(...o.p)); return o; };
    return N;
  };

  /* 08 진료실: 신경망이 위험 점수로 추려내고, 규칙(가이드라인 13번, 책의 예시)이 근거를 확인한다 */
  ALG.makeClinic = (seed = 1919, n = 48) => {
    const r = ALG.rng(seed), P = [];
    for (let i = 0; i < n; i++) {
      const mi = r() < 0.27;
      const chest = r() < (mi ? 0.85 : 0.3), ecg = r() < (mi ? 0.9 : 0.14), enz = r() < (mi ? 0.9 : 0.14);
      const other = (r() + r() + r() - 1.5) * 1.6 + (mi ? 0.35 : 0);          // 그 밖의 기록 패턴(신경망만 본다)
      const score = sig(-3.4 + 1.5 * chest + 1.6 * ecg + 1.6 * enz + 1.1 * other);
      P.push({ i, chest, ecg, enz, other, score, rule: ecg && enz });
    }
    return P;
  };
  ALG.screen = (P, th) => {
    const flagged = P.filter((p) => p.score >= th);
    return { flagged, confirmed: flagged.filter((p) => p.rule), rejected: flagged.filter((p) => !p.rule), missed: P.filter((p) => p.score < th && p.rule) };
  };

  /* 10 스몰 데이터: 센서 12개 중 두 개(온도·압력)가 한계를 넘으면 불량. 시연용 가상 데이터 */
  ALG.LIM = [0.3, 0.28];
  ALG.parts = (r, n) => Array.from({ length: n }, () => {
    const x = Array.from({ length: 12 }, r);
    let y = x[0] > ALG.LIM[0] && x[1] > ALG.LIM[1] ? 1 : 0;
    if (r() < 0.03) y = 1 - y;                      // 측정 잡음 3%
    return { x, y };
  });
  /** 패턴만 배우는 학습기: 가장 닮은 예시 k개의 다수결(k-최근접 이웃), 센서 12개를 모두 본다 */
  ALG.knn = (train, x, k) => {
    const bd = new Array(k).fill(Infinity), by = new Array(k).fill(0);     // 가장 가까운 k개만 골라 둔다
    for (const t of train) {
      let s = 0; for (let q = 0; q < 12; q++) { const v = t.x[q] - x[q]; s += v * v; }
      if (s >= bd[k - 1]) continue;
      let j = k - 1; while (j > 0 && bd[j - 1] > s) { bd[j] = bd[j - 1]; by[j] = by[j - 1]; j--; }
      bd[j] = s; by[j] = t.y;
    }
    let v = 0; for (let q = 0; q < k; q++) v += by[q];
    return v * 2 > k ? 1 : 0;
  };
  /** 지식 + 학습: ‘온도와 압력이 한계를 넘으면 불량’이라는 틀은 알고, 한계값 두 개만 데이터로 고른다 */
  ALG.fitRule = (train) => {
    let best = -1, sa = 0, sb = 0, cnt = 0;
    for (let i = 0; i <= 50; i++) for (let j = 0; j <= 50; j++) {
      const a = i / 50, b = j / 50;
      let ok = 0; for (const t of train) ok += ((t.x[0] > a && t.x[1] > b) ? 1 : 0) === t.y ? 1 : 0;
      if (ok > best) { best = ok; sa = a; sb = b; cnt = 1; } else if (ok === best) { sa += a; sb += b; cnt++; }
    }
    return { a: sa / cnt, b: sb / cnt };   // 똑같이 잘 맞는 한계값이 여럿이면 그 가운데
  };
  ALG.NS = [4, 8, 16, 32, 64, 128, 256, 512, 1024];
  ALG.evalN = (N, base = 1, seeds = 5) => {
    const test = ALG.parts(ALG.rng(base * 7919 + 99), 300);
    let k0 = 0, k1 = 0, last = null;
    for (let s = 0; s < seeds; s++) {
      const tr = ALG.parts(ALG.rng(base * 1000 + s * 31 + N), N), k = Math.min(5, N % 2 ? N : N - 1);
      const R = ALG.fitRule(tr); if (!last) last = R;
      let a0 = 0, a1 = 0;
      for (const t of test) { a0 += ALG.knn(tr, t.x, k) === t.y ? 1 : 0; a1 += ((t.x[0] > R.a && t.x[1] > R.b) ? 1 : 0) === t.y ? 1 : 0; }
      k0 += a0 / test.length; k1 += a1 / test.length;
    }
    return { knn: k0 / seeds, rule: k1 / seeds, R: last };
  };

  /* 11 아이스크림과 익사: 더운 날씨 → 아이스크림 판매, 더운 날씨 → 익사 사고 (시연용 가상 세계) */
  ALG.TEMP = [-2, 1, 6, 12, 18, 22, 25, 26, 21, 14, 7, 0];
  ALG.SUMMER = [5, 6, 7];
  ALG.world = (seed, iceCut = 0, tempDrop = 0) => {
    const r = ALG.rng(seed);
    return ALG.TEMP.map((t0, m) => {
      const ni = ALG.gauss(r) * 5, nd = ALG.gauss(r) * 0.5;      // 개입과 무관하게 같은 순서로 뽑는다(같은 날씨 운)
      const t = t0 - (ALG.SUMMER.includes(m) ? tempDrop : 0);
      const ice = Math.max(0, 30 + 4.2 * Math.max(t, 0) + ni) * (1 - iceCut);
      const drown = Math.max(0, 0.4 + 0.34 * Math.max(t - 5, 0) + nd); // 익사는 기온에만 달려 있다
      return { t, ice, drown };
    });
  };
  ALG.ols = (xs, ys) => {
    const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
    const slope = sxy / sxx;
    return { slope, int: my - slope * mx, r: sxy / Math.sqrt(sxx * syy) };
  };
  ALG.cause = (seed, iceCut, tempDrop) => {
    const base = ALG.world(seed), cur = ALG.world(seed, iceCut, tempDrop);
    const corr = ALG.ols(base.map((w) => w.ice), base.map((w) => w.drown));             // 상관관계만: 익사 ≈ a + b·아이스크림
    const hinge = (w) => Math.max(w.t - 5, 0);
    const caus = ALG.ols(base.map(hinge), base.map((w) => w.drown));                     // 인과 그래프를 아는 AI: 익사 ← 기온
    const sum = (arr, f) => ALG.SUMMER.reduce((s, m) => s + f(arr[m]), 0);
    const pc = (w) => Math.max(0, corr.int + corr.slope * w.ice), pk = (w) => Math.max(0, caus.int + caus.slope * hinge(w));
    return {
      base, cur, corr, predCorr: cur.map(pc),
      d: { corr: sum(cur, pc) / sum(base, pc) - 1, caus: sum(cur, pk) / sum(base, pk) - 1, real: sum(cur, (w) => w.drown) / sum(base, (w) => w.drown) - 1 },
    };
  };
  D.ch19 = ALG;
  if (typeof document === 'undefined' || !document.createElementNS) return;   // node 검증용

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.12, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.8 }), 0.4);
      pen(tl, $('.cv-ring path', el), 2.2, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.6)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.4)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.9);
      tap(tl, $('.cv-note', el), 3.2);
      return [tl];
    },
    live(el) {
      /* 손이 가는 대로 그은 주황 선(본능) → 멈추면 모눈점에 맞춘 남색 선(규칙)으로 */
      const svg = $('.cv-pen', el), calls = [];
      let pts = [], free = null, last = 0, snaps = [], demo = null, seen = D.pointer.moved;
      const snap = () => {
        const P = pts, fp = free; pts = []; free = null;
        if (fp) gsap.to(fp, { opacity: 0, duration: 0.5, onComplete: () => fp.remove() });
        if (P.length < 5) return;
        const g = ALG.gridSnap(P, 40);
        if (g.length < 2) return;
        const s = S(svg, 'path', { class: 'cv-snap', d: 'M' + g.map((q) => `${q.x} ${q.y}`).join('L'), pathLength: 1 });
        const dots = g.map((q) => S(svg, 'circle', { class: 'cv-dot', cx: q.x, cy: q.y, r: 0 }));
        gsap.fromTo(s, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.inOut' });
        gsap.to(dots, { attr: { r: 6 }, duration: 0.25, stagger: 0.03, ease: 'back.out(3)', delay: 0.3 });
        D.sfx('tick');
        snaps.push({ s, dots });
        calls.push(gsap.delayedCall(3.4, () => gsap.to([s, ...dots], { opacity: 0, duration: 0.8, onComplete() { s.remove(); dots.forEach((d) => d.remove()); } })));
        while (snaps.length > 4) { const o = snaps.shift(); gsap.killTweensOf([o.s, ...o.dots]); o.s.remove(); o.dots.forEach((d) => d.remove()); }
      };
      const add = (x, y) => {
        const q = pts[pts.length - 1];
        if (q && Math.hypot(q.x - x, q.y - y) < 7) return;
        pts.push({ x, y });
        if (!free) free = S(svg, 'path', { class: 'cv-free' });
        free.setAttribute('d', 'M' + pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L'));
        if (pts.length > 160) snap();
      };
      const tick = () => {
        const now = performance.now();
        if (D.pointer.moved !== seen) { seen = D.pointer.moved; if (demo) { demo.kill(); demo = null; } add(D.pointer.x, D.pointer.y); last = now; }
        else if (pts.length && !demo && now - last > 420) snap();
      };
      calls.push(gsap.delayedCall(4.4, () => {
        if (pts.length || snaps.length) return;
        const o = { t: 0 };
        demo = gsap.to(o, { t: 1, duration: 1.6, ease: 'none', onUpdate() { add(1010 + o.t * 760, 925 + Math.sin(o.t * 15) * 24 + Math.sin(o.t * 37) * 8); }, onComplete() { demo = null; snap(); } });
      }));
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); calls.forEach((d) => d.kill()); if (demo) demo.kill(); gsap.killTweensOf(svg.children); svg.innerHTML = ''; pts = []; free = null; snaps = []; };
    },
  });

  /* ═════════ 02 세 개의 문자열 ═════════ */
  D.define('strings', {
    build(el, c) {
      const cards = $$('.st-card', el);
      cards.forEach((cd) => {
        const cps = [...$('.st-dx', cd).textContent].map((ch) => ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'));
        $('.st-cp', cd).textContent = cps.length > 16 ? cps.slice(0, 16).join(' ') + ` … (모두 ${cps.length}개)` : cps.join(' ');
      });
      c.flip = (cd, on, anim) => {
        if (cd.classList.contains('cmp') === on) return;
        cd.classList.toggle('cmp', on);
        if (anim) gsap.fromTo($(on ? '.st-cp' : '.st-dx', cd), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35 });
      };
      el.addEventListener('click', (e) => { const cd = e.target.closest('.st-card'); if (!cd) return; c.flip(cd, !cd.classList.contains('cmp'), true); D.sfx('flip'); });
      /* 데이터의 감옥: 표기별로 갇힌 기록 더미 */
      const bars = $('.st-bars', el), barEls = [];
      ['급성 심근경색', 'AMI', 'Acute …'].forEach((t, g) => {
        const x0 = g * 180;
        S(bars, 'text', { x: x0 + 4, y: 18 }).textContent = t;
        for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) S(bars, 'rect', { class: 'rc', x: x0 + 10 + q * 25, y: 36 + r * 22, width: 19, height: 15, rx: 2 });
        S(bars, 'rect', { class: 'frm', x: x0, y: 26, width: 164, height: 100, rx: 4 });
        for (let q = 0; q <= 6; q++) barEls.push(S(bars, 'line', { class: 'bar', x1: x0 + 4 + q * 26, y1: 26, x2: x0 + 4 + q * 26, y2: 126, pathLength: 1 }));
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.st-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.st-lead', el), { opacity: 0, x: 40, duration: 0.6 }, 0.4)
        .from(cards, { y: 80, opacity: 0, stagger: 0.14, duration: 0.6, ease: 'back.out(1.6)', clearProps: 'transform' }, 0.6)
        .from($('.st-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.5);
      hl(tl, $('.st-lead .hl', el), 1.0);
      const s1 = D.tl().from($$('.st-eq p', el), { x: -40, opacity: 0, stagger: 0.25, duration: 0.5 }, 0.3)
        .from($$('.st-eq b', el), { scale: 1.8, opacity: 0, stagger: 0.25, duration: 0.4, ease: 'back.out(3)' }, 0.6);
      const s2 = D.tl().to($('.st-eq', el), { opacity: 0.35, duration: 0.4 }, 0)
        .from($$('.st-bars .rc, .st-bars .frm, .st-bars text', el), { opacity: 0, stagger: 0.004, duration: 0.2 }, 0);
      pen(s2, barEls, 0.3, { duration: 0.25, stagger: 0.03 });
      s2.from($('.st-jail p', el), { opacity: 0, x: -20, duration: 0.5 }, 0.6);
      hl(s2, $('.st-jail .hl', el), 0.9);
      tap(s2, $('.st-if', el), 1.1, { rotation: 6 }); hl(s2, $$('.st-if .hl', el), 1.5, { stagger: 0.3 });
      c.cards = cards;
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { c.cards.forEach((cd) => c.flip(cd, !!atEnd, false)); },
    step(n, c) { c.cards.forEach((cd, i) => gsap.delayedCall(i * 0.12, () => c.flip(cd, n >= 1, true))); },
  });

  /* ═════════ 03 하나의 코드로 ═════════ */
  D.define('snomed', {
    build(el, c) {
      const board = $('.sn-board', el), links = $('.sn-links', el), box = $('.sn-code', el), cnt = $('.sn-count b', el), msg = $('.sn-msg', el);
      board.innerHTML = ALG.RECORDS.map((col, h) => `<div class="sn-col"><h3>${ALG.HOSP[h][0]}<small>${ALG.HOSP[h][1]}</small></h3>${col.map((dx, i) =>
        `<div class="sn-slip${/[a-z]/i.test(dx) ? ' en' : ''}" data-h="${h}" data-i="${i}"><span>${dx}</span><i>${ALG.code(dx) || ''}</i></div>`).join('')}</div>`).join('');
      const slips = $$('.sn-slip', board);
      c.q = '급성 심근경색'; c.m = 'str'; c.n = 4;
      c.run = (anim) => {
        const hits = ALG.find(c.q, c.m), set = new Set(hits.map(([h, i]) => h + '-' + i));
        slips.forEach((s) => { const on = set.has(s.dataset.h + '-' + s.dataset.i); s.classList.toggle('hit', on); s.classList.toggle('code', on && c.m === 'code'); s.classList.toggle('miss', !on); });
        $$('.chip[data-q]', el).forEach((b) => b.classList.toggle('on', b.dataset.q === c.q));
        $$('.chip[data-m]', el).forEach((b) => b.classList.toggle('on', b.dataset.m === c.m));
        box.classList.toggle('lit', c.m === 'code');
        if (anim && c.n !== hits.length) { if (c.ct) c.ct.kill(); c.ct = D.count(cnt, c.n, hits.length, 0.5, (v) => String(Math.round(v)), 'power2.out'); } else cnt.textContent = hits.length;
        c.n = hits.length;
        links.innerHTML = '';
        if (c.m === 'code') {
          const bx = 660, by = 540 + box.offsetHeight / 2;
          const ps = hits.map(([h, i]) => {
            const s = slips[h * 8 + i], x = 720 + s.offsetLeft, y = 150 + s.offsetTop + s.offsetHeight / 2;
            return S(links, 'path', { d: `M${x} ${y}C${x - 110} ${y} ${bx + 80} ${by} ${bx} ${by}`, pathLength: 1 });
          });
          if (anim) gsap.from(ps, { strokeDashoffset: 1.02, duration: 0.6, stagger: 0.05, ease: 'power2.out' });
          msg.innerHTML = `세 가지 표기가 모두 <b class="mono">57054005</b> 하나로 묶여 <b>${hits.length}건</b>. 서울·부산·뉴욕에 흩어져 있던 기록이 하나의 지식 체계 안으로 들어옵니다.`;
        } else {
          msg.innerHTML = `글자 그대로 맞춰 보면 ‘${c.q}’${_bat(c.q) ? "과" : "와"} 똑같이 적힌 <b>${hits.length}건</b>만 찾습니다. 같은 병을 다르게 적은 나머지 기록은 놓칩니다.`;
        }
        if (anim) D.sfx(c.m === 'code' ? 'bell' : 'tick');
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.chip'); if (!b) return;
        if (b.dataset.q) c.q = b.dataset.q; else c.m = b.dataset.m;
        c.run(true);
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sn-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.sn-facts p', el), { y: 30, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.4)
        .add(D.count($('.sn-facts .n40', el), 0, 40, 1.2, (v) => String(Math.round(v))), 0.4)
        .add(D.count($('.sn-facts .n35', el), 0, 35, 1.2, (v) => String(Math.round(v))), 0.5)
        .from($$('.sn-col', el), { y: 40, opacity: 0, stagger: 0.12, duration: 0.55 }, 0.5)
        .from($$('.sn-ctl, .sn-count, .sn-msg, .sn-src', el), { opacity: 0, y: 20, stagger: 0.08, duration: 0.45 }, 1.1);
      tap(tl, box, 0.9);
      return [tl, D.tl().to({}, { duration: 0.6 })];
    },
    enter(el, c, { atEnd }) { c.q = '급성 심근경색'; c.m = atEnd ? 'code' : 'str'; c.n = ALG.find(c.q, c.m).length; c.run(false); },
    step(n, c) { c.m = n >= 1 ? 'code' : 'str'; c.run(true); },
  });

  /* ═════════ 04 개념의 그물 ═════════ */
  D.define('concept', {
    build(el, c) {
      const svg = $('.cn-svg', el), say = $('.cn-say', el), nodes = $$('.cn-n', el);
      const R = [
        { a: [740, 456], b: [490, 452], lab: '~의 하위 개념이다', t: '심장 질환' },
        { a: [1180, 456], b: [1430, 452], lab: '~에 위치한다', t: '관상동맥' },
        { a: [740, 640], b: [500, 752], lab: '~증상과 연결된다', t: '흉통' },
        { a: [1180, 640], b: [1420, 752], lab: '~로 진단할 수 있다', t: '심전도 검사' },
      ];
      c.R = R.map((r) => {
        const mx = (r.a[0] + r.b[0]) / 2;
        const e = S(svg, 'path', { class: 'cn-e', d: `M${r.a[0]} ${r.a[1]}C${mx} ${r.a[1]} ${mx} ${r.b[1]} ${r.b[0]} ${r.b[1]}`, pathLength: 1 });
        const t = S(svg, 'text', { class: 'cn-et', x: mx, y: (r.a[1] + r.b[1]) / 2 - 16, 'text-anchor': 'middle' }); t.textContent = r.lab;
        return { ...r, e, tx: t };
      });
      c.pick = (k) => {
        c.R.forEach((r, i) => { r.e.classList.toggle('on', i === k); r.tx.classList.toggle('on', i === k); });
        nodes.forEach((n, i) => n.classList.toggle('on', i === k));
        if (k < 0) { say.textContent = ''; return; }
        const r = c.R[k];
        say.textContent = `급성 심근경색 —[${r.lab.replace('~', '')}]→ ${r.t}`;
        gsap.fromTo(say, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35 });
        gsap.fromTo(r.e, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.5, ease: 'power2.out' });
        D.sfx('flip');
      };
      el.addEventListener('click', (e) => { const n = e.target.closest('.cn-n'); if (n) c.pick(+n.dataset.r); });
      const tl = D.tl(); kick(tl, el);
      tap(tl, $('.cn-core', el), 0.2, { scale: 0.6 });
      tl.from($('.cn-hist', el), { x: -40, opacity: 0, duration: 0.6 }, 0.4)
        .from($('.cn-stat', el), { x: 40, opacity: 0, duration: 0.6 }, 0.5)
        .add(D.count($('.cn-stat .n1', el), 0, 35, 1.3, (v) => String(Math.round(v))), 0.6)
        .add(D.count($('.cn-stat .n2', el), 0, 150, 1.5, (v) => String(Math.round(v))), 0.7)
        .from($$('.cn-core p', el), { opacity: 0, x: 20, stagger: 0.12, duration: 0.4 }, 0.7);
      hl(tl, $('.cn-hist .hl', el), 1.0);
      const s1 = D.tl();
      pen(s1, c.R.map((r) => r.e), 0, { stagger: 0.12, duration: 0.6 });
      tap(s1, nodes, 0.3, { stagger: 0.12, clearProps: 'transform' });
      s1.from(c.R.map((r) => r.tx), { opacity: 0, stagger: 0.12, duration: 0.3 }, 0.6)
        .from($('.cn-foot', el), { opacity: 0, y: 20, duration: 0.5 }, 1.0)
        .from($('.cn-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.3);
      hl(s1, $('.cn-foot .hl', el), 1.3);
      return [tl, s1];
    },
    enter(el, c) { c.pick(-1); },
    step(n, c) { if (n < 1) c.pick(-1); },
  });

  /* ═════════ 05 이유 없는 정답 ═════════ */
  D.define('blind', {
    build(el, c) {
      const r = ALG.rng(5);
      c.pts = Array.from({ length: 230 }, () => {
        const a = r() * Math.PI * 2, d = Math.sqrt(r());
        return { x: 500 + Math.cos(a) * d * 300, y: 250 + Math.sin(a) * d * 200, ph: r() * 6.28, sp: 0.6 + r() * 1.4, rr: 2 + r() * 4, hot: r() < 0.12 };
      });
      c.ed = [];
      c.pts.forEach((p, i) => { for (let j = i + 1; j < c.pts.length; j++) { const q = c.pts[j]; if (Math.hypot(p.x - q.x, p.y - q.y) < 46 && r() < 0.55) c.ed.push([i, j]); } });
      c.agit = { v: 0 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.bl-cv', el), { opacity: 0, scale: 0.9, duration: 1.0 }, 0.3)
        .from($('.bl-out', el), { x: 60, opacity: 0, duration: 0.6 }, 1.0)
        .from($('.bl-txt', el), { opacity: 0, y: 20, duration: 0.6 }, 0.8)
        .from($('.bl-dog', el), { x: -80, opacity: 0, duration: 0.8, ease: 'power3.out' }, 1.0)
        .from($('.bl-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6);
      hl(tl, $('.bl-txt .hl', el), 1.4);
      const s1 = D.tl(); tap(s1, $('.bl-q.q1', el), 0, { rotation: -6 });
      s1.to(c.agit, { v: 1, duration: 0.3 }, 0.2).to(c.agit, { v: 0, duration: 1.4 }, 0.6)
        .from($('.q1 .a', el), { opacity: 0, duration: 0.5 }, 0.7);
      const s2 = D.tl(); tap(s2, $('.bl-q.q2', el), 0, { rotation: 6 });
      s2.to(c.agit, { v: 1, duration: 0.3 }, 0.2).to(c.agit, { v: 0, duration: 1.4 }, 0.6)
        .from($('.q2 .a', el), { opacity: 0, x: -14, duration: 0.5 }, 0.7)
        .from($('.q2 small', el), { opacity: 0, duration: 0.4 }, 1.1);
      return [tl, s1, s2];
    },
    live(el, c) {
      const cv = $('.bl-cv', el), ctx = cv.getContext('2d'), ink = D.rgba('ink', 0.16), dot = D.rgba('ink', 0.55), red = D.color('red');
      const t0 = performance.now();
      const tick = () => {
        const t = (performance.now() - t0) / 1000, a = 3 + c.agit.v * 16;
        const P = c.pts.map((p) => ({ x: p.x + Math.sin(t * p.sp + p.ph) * a, y: p.y + Math.cos(t * p.sp * 0.8 + p.ph) * a }));
        ctx.clearRect(0, 0, 1000, 700);
        ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.beginPath();
        for (const [i, j] of c.ed) { ctx.moveTo(P[i].x, P[i].y); ctx.lineTo(P[j].x, P[j].y); }
        ctx.stroke();
        c.pts.forEach((p, i) => { ctx.fillStyle = p.hot ? red : dot; ctx.beginPath(); ctx.arc(P[i].x, P[i].y, p.rr, 0, 6.29); ctx.fill(); });
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 06 두 진영 ═════════ */
  D.define('camps', {
    build(el, c) {
      const inp = $('.cp-in input', el), sym = $('.cp-res.sym', el), sub = $('.cp-res.sub', el), bars = $('.cp-bars', sub);
      /* 신경망은 페이지가 열린 뒤 한가할 때(또는 이 쪽에 처음 들어올 때) 실제로 학습한다 */
      c.ready = () => { if (!c.net) { c.net = ALG.makeNet(19).train(); $('.cp-src', el).textContent = `시연용 · 규칙 사전은 낱말 ${Object.keys(ALG.DICT).length}개짜리, 신경망은 이 화면에서 예문 ${c.net.data.length}개로 실제로 학습한 작은 신경망(가중치 ${c.net.P.toLocaleString('ko-KR')}개)입니다.`; } return c.net; };
      setTimeout(c.ready, 2500);
      bars.innerHTML = ALG.CLS.map((k) => `<li><span>${k}</span><u><s></s></u><i>0%</i></li>`).join('');
      const lis = $$('li', bars);
      c.run = (text) => {
        const t = text.trim();
        const ans = $('.cp-ans', sym), why = $('.cp-why', sym);
        if (!t) {
          ans.textContent = '—'; ans.className = 'cp-ans no'; why.textContent = '위 칸에 증상을 적어 보세요.';
          lis.forEach((li) => { $('s', li).style.width = '0%'; $('i', li).textContent = '—'; li.classList.remove('top'); });
          $('.cp-why', sub).textContent = '';
          return;
        }
        const k = ALG.lookup(t);
        if (k >= 0) { ans.innerHTML = `${ALG.CLS[k]} <small class="mono">(증상)</small>`; ans.className = 'cp-ans'; why.innerHTML = `<b>근거:</b> 사전에 ‘${t}’ = ${ALG.CLS[k]}${_bat(ALG.CLS[k]) ? "이라고" : "라고"} 적혀 있다 → 그대로 따른다. 판단 근거가 한 줄로 보입니다.`; }
        else { ans.textContent = '판단할 수 없음'; ans.className = 'cp-ans no'; why.innerHTML = `사전 낱말 ${Object.keys(ALG.DICT).length}개 중 ‘${t}’${_bat(t) ? '과' : '와'} <b>똑같은</b> 것이 없습니다. 추론은 정확하지만, 복잡한 언어 앞에서는 멈춥니다.`; }
        const g = c.ready().guess(t);
        lis.forEach((li, i) => { $('s', li).style.width = (g.p[i] * 100).toFixed(0) + '%'; $('i', li).textContent = Math.round(g.p[i] * 100) + '%'; li.classList.toggle('top', i === g.top); });
        $('.cp-why', sub).innerHTML = `은닉 뉴런 ${c.net.H}개 = [${g.h.slice(0, 5).map((v) => (v >= 0 ? ' ' : '') + v.toFixed(2)).join(' ')} …] × 가중치 ${c.net.P.toLocaleString('ko-KR')}개<br><b>왜 ‘${ALG.CLS[g.top]}’인지는 말하지 못합니다.</b> <b>모르는 말에도 셋 중 하나를 고릅니다.</b>`;
      };
      c.set = (t) => { inp.value = t; c.run(t); $$('.cp-chips .chip', el).forEach((b) => b.classList.toggle('on', b.dataset.t === t)); };
      inp.addEventListener('input', () => { c.run(inp.value); $$('.cp-chips .chip', el).forEach((b) => b.classList.toggle('on', b.dataset.t === inp.value)); });
      el.addEventListener('click', (e) => { const b = e.target.closest('.cp-chips .chip'); if (b) { c.set(b.dataset.t); D.sfx('key'); } });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cp-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.cp-camp.sym', el), { x: -200, opacity: 0, duration: 0.7 }, 0.3)
        .from($('.cp-camp.sub', el), { x: 200, opacity: 0, duration: 0.7 }, 0.4);
      pen(tl, $('.cp-vs path', el), 0.8, { duration: 0.6 });
      tl.from($('.cp-vs b', el), { scale: 0, duration: 0.4, ease: 'back.out(3)' }, 1.0)
        .from([$('.cp-in', el), sym, sub, $('.cp-src', el)], { y: 30, opacity: 0, stagger: 0.1, duration: 0.5 }, 1.0);
      hl(tl, $$('.cp-camp .hl', el), 1.1, { stagger: 0.2 });
      return [tl, D.tl().to({}, { duration: 0.5 })];
    },
    enter(el, c, { atEnd }) { c.set(atEnd ? '다리가 아파요' : '가슴이 쥐어짜듯 아파요'); },
    step(n, c) { c.set(n >= 1 ? '다리가 아파요' : '가슴이 쥐어짜듯 아파요'); },
    leave(el) { $('.cp-in input', el).blur(); },
  });

  /* ═════════ 07 두 진영의 결합 ═════════ */
  D.define('fuse', {
    build(el, c) {
      const neu = $('.fu-sheet.neu', el), stamp = $('.fu-stamp', el), note = $('.fu-note', el), hand = $('.fu-hand', el), btn = $('[data-act=join]', el), DX = -860;
      gsap.set([stamp, note], { opacity: 0 });
      c.off = 0;
      c.join = (on, quick) => {
        c.joined = on; el.classList.toggle('joined', on);
        gsap.to(neu, { x: on ? DX : 0, duration: quick ? 0 : 0.7, ease: on ? 'back.out(1.1)' : 'power3.out', overwrite: 'auto' });
        c.off = on ? DX : 0;
        gsap.to([stamp, note], { opacity: on ? 1 : 0, duration: quick ? 0 : 0.4, delay: on && !quick ? 0.55 : 0, overwrite: 'auto' });
        gsap.to(hand, { opacity: on ? 0 : 1, duration: quick ? 0 : 0.3, overwrite: 'auto' });
        if (on && !quick) { gsap.fromTo(stamp, { scale: 1.7, rotation: -16 }, { scale: 1, rotation: -5, duration: 0.45, ease: 'power3.in', delay: 0.55 }); gsap.delayedCall(1.0, () => D.sfx('thud')); hl(gsap.timeline(), $('.fu-note .hl', el), 1.1); }
        btn.textContent = on ? '다시 떼어 보기' : '겹쳐 보기';
      };
      let drag = false, x0 = 0, o0 = 0;
      neu.addEventListener('pointerdown', (e) => { drag = true; neu.setPointerCapture(e.pointerId); x0 = e.clientX; o0 = c.off; neu.classList.add('drag'); gsap.killTweensOf(neu); });
      neu.addEventListener('pointermove', (e) => {
        if (!drag) return;
        c.off = D.clamp(o0 + (e.clientX - x0) / D.scale, DX, 0); gsap.set(neu, { x: c.off });
        if (c.joined && c.off > DX + 60) { c.joined = false; el.classList.remove('joined'); gsap.to([stamp, note], { opacity: 0, duration: 0.25 }); gsap.to(hand, { opacity: 1, duration: 0.25 }); btn.textContent = '겹쳐 보기'; }
      });
      const up = () => { if (!drag) return; drag = false; neu.classList.remove('drag'); c.join(c.off < DX * 0.55, false); };
      neu.addEventListener('pointerup', up); neu.addEventListener('pointercancel', up);
      btn.addEventListener('click', () => c.join(!c.joined, false));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fu-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.fu-rows p', el), { x: -40, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.3)
        .from($('.fu-sheet.sym', el), { y: 60, opacity: 0, duration: 0.7 }, 0.4)
        .from(neu, { y: 60, opacity: 0, duration: 0.7 }, 0.55)
        .from(hand, { y: 14, duration: 0.5 }, 1.2)
        .from($('.fu-ctl', el), { y: 20, opacity: 0, duration: 0.4 }, 1.2);
      return [tl, D.tl().to({}, { duration: 1.4 })];
    },
    enter(el, c, { atEnd }) { c.join(!!atEnd, true); },
    step(n, c) { c.join(n >= 1, false); },
  });

  /* ═════════ 08 추려내고 설명하기 ═════════ */
  D.define('clinic', {
    build(el, c) {
      const svg = $('.cl-grid', el), tally = $('.cl-tally', el), card = $('.cl-card', el), range = $('.cl-th input', el), thB = $('.cl-th b', el);
      const [bN, bS] = $$('.cl-ctl .btn', el);
      c.P = ALG.makeClinic(); c.th = 0.5; c.state = 0; c.sel = -1;
      const scan = S(svg, 'line', { class: 'cl-scan', x1: 0, y1: 0, x2: 0, y2: 520 });
      c.g = c.P.map((p, i) => {
        const x = 50 + (i % 8) * 86, y = 46 + Math.floor(i / 8) * 86, g = S(svg, 'g', { class: 'cl-p', 'data-i': i });
        S(g, 'circle', { class: 'sel', cx: x, cy: y, r: 41 });
        const rg = S(g, 'circle', { class: 'rg', cx: x, cy: y, r: 36 });
        S(g, 'circle', { class: 'o', cx: x, cy: y, r: 28 });
        const f = S(g, 'circle', { class: 'f', cx: x, cy: y, r: 0 });
        const ck = S(g, 'path', { class: 'ck', d: `M${x - 14} ${y + 1}L${x - 4} ${y + 11}L${x + 15} ${y - 12}` });
        const xx = S(g, 'path', { class: 'xx', d: `M${x - 12} ${y - 12}L${x + 12} ${y + 12}M${x + 12} ${y - 12}L${x - 12} ${y + 12}` });
        return { g, rg, f, ck, xx, x, y };
      });
      const fr = (p) => 4 + 24 * p.score;
      c.paint = () => {
        const sc = ALG.screen(c.P, c.th), fl = new Set(sc.flagged);
        c.P.forEach((p, i) => {
          const G = c.g[i], on = c.state >= 1 && fl.has(p);
          G.rg.style.opacity = on ? 1 : 0;
          G.ck.style.opacity = c.state >= 2 && on && p.rule ? 1 : 0;
          G.xx.style.opacity = c.state >= 2 && on && !p.rule ? 1 : 0;
          G.f.style.opacity = c.state >= 2 && on ? 0.35 : 0.85;
        });
        if (c.state === 0) tally.innerHTML = '가상 환자 48명. ①을 누르면 신경망이 기록의 <b>패턴</b>만 보고 위험한 환자를 추려냅니다.';
        else if (c.state === 1) tally.innerHTML = `신경망이 추려낸 위험 환자 <b>${sc.flagged.length}명</b> (점수 ${c.th.toFixed(2)} 이상) — 빠르지만, 왜 골랐는지는 말하지 않습니다.`;
        else tally.innerHTML = `추려낸 ${sc.flagged.length}명 → 근거 확인 <b>${sc.confirmed.length}명</b> · 근거 부족 <b>${sc.rejected.length}명</b><br><small>${sc.missed.length ? `기준 아래에 남은 ‘근거 있는’ 환자 ${sc.missed.length}명 — 기준을 낮추면 추려집니다` : '기준 아래에 남은 ‘근거 있는’ 환자 0명 — 대신 다시 살펴야 할 환자가 늘었습니다'}</small>`;
        bN.disabled = c.state !== 0; bS.disabled = c.state !== 1;
        c.card();
      };
      c.card = () => {
        const p = c.P[c.sel];
        $$('.cl-p', svg).forEach((g, i) => g.classList.toggle('sel', i === c.sel));
        const id = $('.cl-id', card), rec = $('.cl-rec', card), pB = $('b.cl-p', card), bar = $('.cl-bar s', card), rules = $('.cl-rules', card), v = $('.cl-verdict', card);
        if (!p) { id.textContent = '환자를 눌러 보세요'; rec.textContent = '왼쪽 동그라미 하나가 가상 환자 한 명'; pB.textContent = '—'; bar.style.width = '0'; rules.innerHTML = ''; v.className = 'cl-verdict wait'; v.textContent = ''; return; }
        id.textContent = `환자 ${String(p.i + 1).padStart(2, '0')}`;
        rec.textContent = `가상의 의무기록 · 그 밖의 기록 패턴 ${p.other >= 0 ? '+' : '−'}${Math.abs(p.other).toFixed(1)}`;
        pB.textContent = c.state >= 1 ? p.score.toFixed(2) : '—'; bar.style.width = c.state >= 1 ? (p.score * 100).toFixed(0) + '%' : '0';
        const R = [[p.ecg, '심전도 변화', '가이드라인 13번에 명시된 조건(예시)'], [p.enz, '혈액 내 효소 수치', '가이드라인 13번에 명시된 조건(예시)'], [p.chest, '흉통', 'SNOMED CT: 급성 심근경색과 연결된 증상']];
        const sh = c.state >= 2;
        rules.innerHTML = R.map(([ok, t, s]) => `<li class="${sh ? (ok ? 'y' : 'n') : ''}"><i>${sh ? (ok ? '✓' : '✗') : '?'}</i><span>${t} <small>${s}</small></span></li>`).join('');
        const fl = p.score >= c.th;
        if (!sh) { v.className = 'cl-verdict wait'; v.textContent = c.state === 1 ? '②를 누르면 온톨로지의 규칙으로 근거를 하나씩 확인합니다.' : '①부터 눌러 보세요.'; }
        else if (p.rule && fl) { v.className = 'cl-verdict ok'; v.innerHTML = '“이 환자는 심근경색에 해당하며, 가이드라인 13번에 명시된 <span class="hl">심전도 변화와 혈액 내 효소 수치가 일치한다</span>.”'; }
        else if (fl) { v.className = 'cl-verdict no'; v.innerHTML = '<b>근거 부족</b> — 신경망은 위험하다고 봤지만, 심전도 변화와 효소 수치가 함께 확인되지 않습니다. 의료진이 다시 살펴야 할 환자입니다.'; }
        else if (p.rule) { v.className = 'cl-verdict no'; v.innerHTML = '<b>놓친 환자</b> — 신경망의 기준 아래에 있었지만, 규칙으로는 해당합니다. 기준을 낮추면 추려집니다.'; }
        else { v.className = 'cl-verdict wait'; v.textContent = '추려지지 않았고, 규칙으로도 해당하지 않습니다.'; }
      };
      c.setState = (n, anim) => {
        if (c.anim) { c.anim.progress(1); c.anim = null; }
        c.state = n;
        if (n === 0) { c.g.forEach((G) => gsap.set(G.f, { attr: { r: 0 } })); c.sel = -1; c.paint(); return; }
        const sc = ALG.screen(c.P, c.th);
        if (n === 1) {
          if (c.sel < 0) c.sel = sc.flagged.reduce((b, p) => (!b || p.score > b.score ? p : b), null).i;
          if (anim) {
            const tl = gsap.timeline(); c.anim = tl;
            c.paint(); c.g.forEach((G) => { G.rg.style.opacity = 0; });
            tl.fromTo(scan, { attr: { x1: 0, x2: 0 }, opacity: 0.8 }, { attr: { x1: 700, x2: 700 }, duration: 1.3, ease: 'none' }).set(scan, { opacity: 0 });
            c.P.forEach((p, i) => { const G = c.g[i]; tl.fromTo(G.f, { attr: { r: 0 } }, { attr: { r: fr(p) }, duration: 0.3, ease: 'back.out(2)' }, (G.x / 700) * 1.3); });
            tl.call(() => { c.paint(); D.sfx('lamp'); }, null, 1.35).from(sc.flagged.map((p) => c.g[p.i].rg), { attr: { r: 50 }, duration: 0.35, stagger: 0.03 }, 1.35);
          } else { c.g.forEach((G, i) => gsap.set(G.f, { attr: { r: fr(c.P[i]) } })); c.paint(); }
          return;
        }
        c.g.forEach((G, i) => gsap.set(G.f, { attr: { r: fr(c.P[i]) } }));
        c.sel = sc.confirmed.length ? sc.confirmed.reduce((b, p) => (!b || p.score > b.score ? p : b), null).i : c.sel;
        c.paint();
        if (anim) {
          const tl = gsap.timeline(); c.anim = tl;
          const marks = sc.flagged.map((p) => (p.rule ? c.g[p.i].ck : c.g[p.i].xx));
          tl.from(marks, { opacity: 0, scale: 0.3, transformOrigin: '50% 50%', duration: 0.3, stagger: 0.07, ease: 'back.out(3)' });
          tl.call(() => D.sfx('bell'), null, 0.3);
          hl(tl, $('.cl-verdict .hl', el), 0.4, { duration: 0.8 });
        }
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.cl-ctl [data-act]'), g = e.target.closest('.cl-p');
        if (b) { const a = b.dataset.act; if (a === 'neural') c.setState(1, true); else if (a === 'symbol') c.setState(2, true); else c.setState(0, false); }
        else if (g) { c.sel = +g.dataset.i; c.card(); D.sfx('tick'); }
      });
      range.addEventListener('input', () => { c.th = +range.value; thB.textContent = c.th.toFixed(2); c.paint(); });
      c.reset = () => { c.th = 0.5; range.value = 0.5; thB.textContent = '0.50'; c.setState(0, false); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(c.g.map((G) => G.g), { scale: 0, transformOrigin: (i) => `${c.g[i].x}px ${c.g[i].y}px`, stagger: { each: 0.012, from: 'random' }, duration: 0.35, ease: 'back.out(2.4)' }, 0.3)
        .from([$('.cl-ctl', el), $('.cl-th', el)], { x: 40, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.4)
        .from(card, { x: 60, opacity: 0, duration: 0.6 }, 0.6)
        .from([tally, $('.cl-src', el)], { opacity: 0, duration: 0.5 }, 1.0);
      return [tl, D.tl().to({}, { duration: 1.8 }), D.tl().to({}, { duration: 1.2 })];
    },
    enter(el, c, { atEnd }) { c.reset(); if (atEnd) c.setState(2, false); },
    step(n, c, fwd) { if (fwd) c.setState(n, true); else { c.setState(n, false); } },
    leave(el, c) { if (c.anim) { c.anim.progress(1); c.anim = null; } },
  });

  /* ═════════ 09 왜 지금인가 ═════════ */
  D.define('why', {
    build(el, c) {
      const svg = $('.wy-trace svg', el), N = [[0, 130, '의무기록'], [160, 330, '심전도·효소'], [360, 540, '가이드라인 13번'], [570, 700, '결론: 해당']];
      N.forEach(([a, b, t], i) => { const g = S(svg, 'g', { class: 'wt-n' + (i === 3 ? ' end' : '') }); S(g, 'rect', { x: a, y: 40, width: b - a, height: 54, rx: 8 }); S(g, 'text', { x: (a + b) / 2, y: 74, 'text-anchor': 'middle' }).textContent = t; });
      c.ar = [];
      for (let i = 3; i > 0; i--) { const x1 = N[i][0] - 4, x0 = N[i - 1][1] + 4; c.ar.push(S(svg, 'path', { class: 'wt-a', d: `M${x1} 67H${x0 + 2}M${x0 + 12} 59L${x0 + 2} 67L${x0 + 12} 75` })); }
      S(svg, 'text', { class: 'cg-ft', x: 635, y: 28, 'text-anchor': 'middle' }).textContent = '← 거꾸로 따라간다';
      c.dot = S(svg, 'circle', { class: 'wt-d', r: 8, cx: 635, cy: 67, opacity: 0 });
      el.addEventListener('click', (e) => { const b = e.target.closest('.wy-s'); if (!b) return; $$('.wy-s', el).forEach((x) => x.classList.toggle('on', x === b)); gsap.fromTo(b, { y: -10 }, { y: 0, duration: 0.5, ease: 'bounce.out' }); D.sfx('tick'); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wy-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.wy-lead', el), { opacity: 0, y: 20, duration: 0.6 }, 0.4);
      pen(tl, $('.wy-stair path', el), 0.5, { duration: 1.4, ease: 'power1.inOut' });
      pen(tl, $('.wy-pole', el), 1.7, { duration: 0.4 });
      tl.from($('.wy-flag', el), { scaleX: 0, transformOrigin: '1728px 330px', duration: 0.5, ease: 'back.out(2)' }, 2.0);
      const st = $$('.wy-s', el);
      const s1 = D.tl(); tap(s1, st[0], 0, { y: 60, clearProps: 'transform' });
      const s2 = D.tl(); tap(s2, st[1], 0, { y: 60, clearProps: 'transform' }); tap(s2, $('.wy-trace', el), 0.4, { rotation: 4 });
      s2.from(c.ar, { opacity: 0, x: 20, stagger: 0.25, duration: 0.35 }, 0.8); hl(s2, $('.wy-trace .hl', el), 1.2);
      const s3 = D.tl(); tap(s3, st[2], 0, { y: 60, clearProps: 'transform' }); s3.from($('.wy-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.5);
      return [tl, s1, s2, s3];
    },
    live(el, c) {
      const tw = gsap.timeline({ repeat: -1, repeatDelay: 0.6 }).set(c.dot, { attr: { cx: 635 }, opacity: 0 })
        .to(c.dot, { opacity: 1, duration: 0.2 }).to(c.dot, { attr: { cx: 65 }, duration: 2.2, ease: 'power1.inOut' }).to(c.dot, { opacity: 0, duration: 0.3 });
      return () => { tw.kill(); gsap.set(c.dot, { opacity: 0 }); };
    },
  });

  /* ═════════ 10 스몰 데이터 ═════════ */
  D.define('small', {
    build(el, c) {
      const svg = $('.sm-chart', el), track = $('.sm-track', el), knob = $('.sm-knob', el), fill = $('.sm-fill', el), nB = $('.sm-n', el);
      const NS_ = ALG.NS, L = NS_.length - 1;
      const X = (n) => 80 + ((Math.log2(n) - 2) / 8) * 880, Y = (a) => 480 - ((a - 0.5) / 0.5) * 450;
      [0.5, 0.6, 0.7, 0.8, 0.9, 1].forEach((a) => { S(svg, 'line', { class: 'sm-gl', x1: 80, x2: 960, y1: Y(a), y2: Y(a) }); S(svg, 'text', { class: 'sm-tx', x: 68, y: Y(a) + 6, 'text-anchor': 'end' }).textContent = Math.round(a * 100) + '%'; });
      NS_.forEach((n) => { S(svg, 'text', { class: 'sm-tx', x: X(n), y: 512, 'text-anchor': 'middle' }).textContent = n; });
      S(svg, 'path', { class: 'sm-ax', d: 'M80 20V480H965' });
      S(svg, 'text', { class: 'sm-lt', x: 80, y: 552 }).textContent = '보여 준 예시 수 → (한 칸마다 두 배)';
      S(svg, 'text', { class: 'sm-lt', x: 92, y: 14 }).textContent = '처음 보는 부품을 맞힌 비율';
      const cur = S(svg, 'line', { class: 'sm-cur', y1: 20, y2: 480 });
      const c0 = S(svg, 'path', { class: 'sm-c0' }), c1 = S(svg, 'path', { class: 'sm-c1' });
      const l0 = S(svg, 'text', { class: 'sm-cl k0' }), l1 = S(svg, 'text', { class: 'sm-cl k1' });
      l0.textContent = '패턴만'; l1.textContent = '지식 + 학습';
      const d0 = [], d1 = [];
      c.idx = 1; c.res = {};
      c.draw = () => {
        const pts = NS_.filter((n) => c.res[n]);
        c0.setAttribute('d', pts.map((n, k) => `${k ? 'L' : 'M'}${X(n)} ${Y(c.res[n].knn)}`).join(''));
        c1.setAttribute('d', pts.map((n, k) => `${k ? 'L' : 'M'}${X(n)} ${Y(c.res[n].rule)}`).join(''));
        NS_.forEach((n, k) => {
          const r = c.res[n];
          if (!d0[k]) { d0[k] = S(svg, 'circle', { class: 'sm-d0', r: 8 }); d1[k] = S(svg, 'circle', { class: 'sm-d1', r: 8 }); }
          d0[k].style.opacity = d1[k].style.opacity = r ? 1 : 0;
          if (r) { d0[k].setAttribute('cx', X(n)); d0[k].setAttribute('cy', Y(r.knn)); d1[k].setAttribute('cx', X(n)); d1[k].setAttribute('cy', Y(r.rule)); }
        });
        const last = pts[pts.length - 1];
        if (last) { l0.setAttribute('x', X(last) - 6); l0.setAttribute('y', Y(c.res[last].knn) + 36); l1.setAttribute('x', X(last) - 6); l1.setAttribute('y', Y(c.res[last].rule) - 18); l0.setAttribute('text-anchor', 'end'); l1.setAttribute('text-anchor', 'end'); }
        const n = NS_[c.idx], r = c.res[n];
        cur.setAttribute('x1', X(n)); cur.setAttribute('x2', X(n));
        nB.textContent = n.toLocaleString('ko-KR');
        $('.r0 b', el).textContent = r ? Math.round(r.knn * 100) + '%' : '…';
        $('.r1 b', el).textContent = r ? Math.round(r.rule * 100) + '%' : '…';
        $('.sm-rule', el).innerHTML = r ? `배운 한계값 <b class="mono">온도 &gt; ${r.R.a.toFixed(2)} · 압력 &gt; ${r.R.b.toFixed(2)}</b>` : '학습 중…';
        gsap.set(knob, { x: (c.idx / L) * 420 }); gsap.set(fill, { scaleX: c.idx / L });
      };
      c.compute = (base) => {
        if (c.job) clearTimeout(c.job);
        c.res = {}; c.base = base; c.draw();
        let k = 0;
        const go = () => { const n = NS_[k]; c.res[n] = ALG.evalN(n, base); c.draw(); k++; if (k < NS_.length) c.job = setTimeout(go, 30); else c.job = null; };
        c.job = setTimeout(go, 60);
      };
      c.setIdx = (i) => { i = D.clamp(Math.round(i), 0, L); if (i !== c.idx) { c.idx = i; D.sfx('tick'); } c.draw(); };
      let drag = false;
      const at = (e) => { const r = track.getBoundingClientRect(); c.setIdx(((e.clientX - r.left) / r.width) * L); };
      track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
      track.addEventListener('pointermove', (e) => { if (drag) at(e); });
      track.addEventListener('pointerup', () => { drag = false; });
      track.addEventListener('pointercancel', () => { drag = false; });
      $('[data-act=reseed]', el).addEventListener('click', () => { c.compute((c.base || 1) + 1); D.sfx('flip'); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sm-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $('.sm-q', el), 0.4, { rotation: -5 }); hl(tl, $('.sm-q .hl', el), 0.9);
      tl.from($$('.sm-vs span', el), { x: -30, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.7)
        .from($('.sm-task', el), { y: 30, opacity: 0, duration: 0.5, clearProps: 'transform' }, 1.0)
        .from(svg, { opacity: 0, duration: 0.6 }, 0.4)
        .from([$('.sm-sl', el), $('.sm-read', el), $('.sm-re', el), $('.sm-src', el)], { y: 20, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.9);
      c.o = { i: 1 };
      return [tl, D.tl().to(c.o, { i: L, duration: 1.8, ease: 'power1.inOut', onUpdate() { c.setIdx(c.o.i); } })];
    },
    enter(el, c, { atEnd }) { c.idx = atEnd ? ALG.NS.length - 1 : 1; c.compute(1); },
    leave(el, c) { if (c.job) clearTimeout(c.job); c.job = null; },
  });

  /* ═════════ 11 아이스크림과 익사 ═════════ */
  D.define('cause', {
    build(el, c) {
      const ch = $('.ca-chart', el), gr = $('.ca-graph', el), SEED = 2024;
      const MX = (m) => 70 + m * (800 / 11);
      const base = ALG.world(SEED), iMax = Math.max(...base.map((w) => w.ice)) * 1.12, dMax = Math.max(...base.map((w) => w.drown)) * 1.2;
      const YI = (v) => 320 - (v / iMax) * 290, YD = (v) => 320 - (v / dMax) * 290;
      S(ch, 'rect', { class: 'ca-sum', x: MX(4.5), y: 20, width: MX(7.5) - MX(4.5), height: 300 });
      S(ch, 'text', { class: 'ca-tx', x: MX(6), y: 40, 'text-anchor': 'middle' }).textContent = '여름';
      S(ch, 'path', { class: 'ca-ax', d: 'M70 20V320H870V20' });
      for (let m = 0; m < 12; m++) S(ch, 'text', { class: 'ca-tx', x: MX(m), y: 346, 'text-anchor': 'middle' }).textContent = m + 1 + '월';
      S(ch, 'text', { class: 'ca-leg i', x: 70, y: 8 }).textContent = '― 아이스크림 판매';
      S(ch, 'text', { class: 'ca-leg d', x: 290, y: 8 }).textContent = '― 익사 사고';
      const legP = S(ch, 'text', { class: 'ca-leg p', x: 450, y: 8 }); legP.textContent = '‐‐ 상관관계 AI가 예측한 익사';
      const rT = S(ch, 'text', { class: 'ca-r', x: 860, y: 376, 'text-anchor': 'end' });
      const bi = S(ch, 'path', { class: 'ca-lb i' }), bd = S(ch, 'path', { class: 'ca-lb d' });
      const li = S(ch, 'path', { class: 'ca-li' }), ld = S(ch, 'path', { class: 'ca-ld' }), lp = S(ch, 'path', { class: 'ca-lp' });
      const line = (arr, f, Y) => arr.map((w, m) => `${m ? 'L' : 'M'}${MX(m).toFixed(1)} ${Y(f(w)).toFixed(1)}`).join('');
      bi.setAttribute('d', line(base, (w) => w.ice, YI)); bd.setAttribute('d', line(base, (w) => w.drown, YD));
      /* 인과 그래프(개념도) */
      const node = (x, y, w, t, k) => { const g = S(gr, 'g', { class: 'cg-n ' + k }); S(g, 'rect', { x: x - w / 2, y: y - 32, width: w, height: 64, rx: 10 }); S(g, 'text', { x, y: y + 9, 'text-anchor': 'middle' }).textContent = t; return g; };
      const defs = S(gr, 'defs'), mk = S(defs, 'marker', { id: 'ca-ah', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }); S(mk, 'path', { class: 'cg-ah', d: 'M0 0L10 5L0 10Z' });
      const fake = S(gr, 'path', { class: 'cg-f', d: 'M290 310H460' });
      const ft = S(gr, 'text', { class: 'cg-ft', x: 375, y: 360, 'text-anchor': 'middle' }); ft.textContent = '함께 오르내리니 ‘원인’?';
      const xm = S(gr, 'path', { class: 'cg-x', d: 'M356 290L396 330M396 290L356 330' });
      const e1 = S(gr, 'path', { class: 'cg-e', d: 'M330 102C260 150 200 210 168 268', 'marker-end': 'url(#ca-ah)', pathLength: 1 });
      const e2 = S(gr, 'path', { class: 'cg-e', d: 'M430 102C500 150 560 210 592 268', 'marker-end': 'url(#ca-ah)', pathLength: 1 });
      const nS = node(380, 70, 220, '더운 여름', 'su'), nI = node(160, 310, 250, '아이스크림 판매', 'ic'), nD = node(600, 310, 200, '익사 사고', 'dr');
      const cap = S(gr, 'text', { class: 'cg-cap', x: 740, y: 30, 'text-anchor': 'end' }); cap.textContent = '진짜 원인은 날씨(개념도)';
      c.o = { ice: 0, temp: 0 };
      const sl = { ice: $('input[data-k=ice]', el), temp: $('input[data-k=temp]', el) };
      c.apply = () => {
        const ic = Math.round(c.o.ice / 5) * 5, tp = Math.round(c.o.temp * 2) / 2;
        sl.ice.value = ic; sl.temp.value = tp;
        $('.ca-sl:nth-child(1) b', el).textContent = ic + '%'; $('.ca-sl:nth-child(2) b', el).textContent = tp.toFixed(1) + '℃';
        const R = ALG.cause(SEED, ic / 100, tp);
        li.setAttribute('d', line(R.cur, (w) => w.ice, YI)); ld.setAttribute('d', line(R.cur, (w) => w.drown, YD));
        lp.setAttribute('d', R.predCorr.map((v, m) => `${m ? 'L' : 'M'}${MX(m).toFixed(1)} ${YD(v).toFixed(1)}`).join(''));
        const changed = ic > 0 || tp > 0;
        lp.style.opacity = legP.style.opacity = changed ? 1 : 0; bi.style.opacity = bd.style.opacity = changed ? 0.5 : 0;
        rT.textContent = `아이스크림과 익사의 상관계수 r = ${R.corr.r.toFixed(2)}`;
        $('.o0 b', el).textContent = pct(R.d.corr); $('.o1 b', el).textContent = pct(R.d.caus); $('.o2 b', el).textContent = pct(R.d.real);
        $('.o1 span', el).textContent = !changed ? '원인이 무엇인지부터 본다' : tp > 0 ? '원인(날씨)이 바뀌었으니 줄어든다' : '아이스크림은 원인이 아니다';
        $('.o0 span', el).textContent = changed && ic > 0 && tp === 0 ? '“아이스크림을 막으면 익사가 준다”' : '여름(6~8월) 익사 사고';
        nI.classList.toggle('hot', ic > 0); nS.classList.toggle('hot', tp > 0);
      };
      Object.entries(sl).forEach(([k, inp]) => inp.addEventListener('input', () => { c.o[k] = +inp.value; c.apply(); }));
      c.apply();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ca-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ca-ill', el), { opacity: 0, y: 40, duration: 0.8 }, 0.3)
        .from(ch, { opacity: 0, duration: 0.5 }, 0.4)
        .from([li, ld], { strokeDasharray: '0 3000', duration: 1.4, ease: 'power1.inOut', clearProps: 'strokeDasharray' }, 0.6)
        .from(rT, { opacity: 0, duration: 0.4 }, 1.6)
        .from([nI, nD], { scale: 0, transformOrigin: '50% 50%', stagger: 0.12, duration: 0.45, ease: 'back.out(2.4)' }, 0.8)
        .from([fake, ft], { opacity: 0, duration: 0.5 }, 1.2)
        .from([$('.ca-ctl', el), $('.ca-out', el), $('.ca-src', el)], { y: 20, opacity: 0, stagger: 0.1, duration: 0.45 }, 1.3);
      gsap.set([nS, xm, cap], { opacity: 0 });
      const s1 = D.tl().to(nS, { opacity: 1, duration: 0.3 }, 0).from(nS, { y: -30, duration: 0.5, ease: 'back.out(2)' }, 0);
      s1.from([e1, e2], { opacity: 0, duration: 0.1 }, 0.3); pen(s1, [e1, e2], 0.3, { duration: 0.6, stagger: 0.15 });
      s1.to(xm, { opacity: 1, duration: 0.2 }, 0.9).from(xm, { scale: 2, transformOrigin: '50% 50%', duration: 0.35, ease: 'power3.in' }, 0.9).to(cap, { opacity: 1, duration: 0.4 }, 1.1);
      const s2 = D.tl().to(c.o, { ice: 100, duration: 1.6, ease: 'power1.inOut', onUpdate: c.apply });
      const s3 = D.tl().to(c.o, { ice: 0, temp: 4, duration: 1.6, ease: 'power1.inOut', onUpdate: c.apply });
      return [tl, s1, s2, s3];
    },
    enter(el, c, { atEnd }) { c.o.ice = 0; c.o.temp = atEnd ? 4 : 0; c.apply(); },
  });

  /* ═════════ 12 지식의 토양 ═════════ */
  D.define('soil', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.so-ill', el), { opacity: 0, y: 50, duration: 1.0, ease: 'power3.out' }, 0.1)
        .from($('.so-l.l2', el), { x: -30, opacity: 0, duration: 0.5 }, 0.8)
        .from($('.so-l.l1', el), { x: -30, opacity: 0, duration: 0.5 }, 1.1)
        .from($('.so-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.4)
        .from($('.so-txt', el), { opacity: 0, duration: 0.6 }, 0.9);
      hl(tl, $('.so-txt .hl', el), 1.4);
      const s1 = D.tl(); tap(s1, $('.so-tb', el), 0, { rotation: -4 }); hl(s1, $$('.so-tb .hl', el), 0.5, { stagger: 0.3 });
      s1.from($('.so-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.0);
      return [tl, s1];
    },
  });

  /* ═════════ 13 젠슨 황 ═════════ */
  D.define('jensen', {
    build(el, c) {
      const nap = $('.jh-nap', el);
      c.open = (on, anim) => { nap.classList.toggle('open', on); if (anim) { gsap.fromTo($(on ? '.jh-name s' : '.jh-name u', el), { y: 10 }, { y: 0, duration: 0.35 }); D.sfx('flip'); } };
      nap.addEventListener('click', () => c.open(!nap.classList.contains('open'), true));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.jh-por', el), { scale: 0.8, rotation: -4, opacity: 0, duration: 0.7, clearProps: 'transform', ease: 'back.out(1.8)' }, 0.2)
        .from($('.jh-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.3);
      pen(tl, $('.jh-path path', el), 0.7, { duration: 2.0, ease: 'power1.inOut' });
      tap(tl, $$('.jh-st', el), 0.8, { stagger: 0.32 });
      tl.from($('.jh-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.8);
      const s1 = D.tl().from($('.jh-diner', el), { opacity: 0, x: 60, duration: 0.8, ease: 'power3.out' }, 0);
      tap(s1, nap, 0.4, { rotation: 8, y: 60 });
      s1.add(D.count($('.jh-nap em', el), 0, 4, 0.9, (v) => Math.round(v) + '만 달러', 'power2.out'), 0.8);
      const s2 = D.tl().from($('.jh-foot', el), { opacity: 0, y: 20, duration: 0.6 }, 0.3);
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { c.open(!!atEnd, false); },
    step(n, c) { c.open(n >= 2, n >= 2); },
  });

  /* ═════════ 14 활주로 ═════════ */
  D.define('runway', {
    build(el, c) {
      const svg = $('.rw-svg', el), cards = $$('.rw-c', el), MK = [420, 860, 1260, 1660], X0 = 170, X1 = 1760, CY = 600, LIFT = 1260;
      S(svg, 'path', { class: 'rw-band', d: 'M120 540H1800V660H120Z' });
      S(svg, 'line', { class: 'rw-cl', x1: 150, y1: CY, x2: 1780, y2: CY });
      S(svg, 'line', { class: 'rw-edge', x1: 130, y1: 554, x2: 1790, y2: 554 }); S(svg, 'line', { class: 'rw-edge', x1: 130, y1: 646, x2: 1790, y2: 646 });
      const mks = MK.map((x) => { const g = S(svg, 'g', { class: 'rw-mk' }); S(g, 'line', { x1: x, y1: 660, x2: x, y2: 690 }); S(g, 'circle', { cx: x, cy: CY, r: 14 }); return g; });
      const trail = S(svg, 'path', { class: 'rw-trail' });
      const plane = S(svg, 'g', { class: 'rw-plane' });
      S(plane, 'rect', { class: 'ph', x: -70, y: -50, width: 140, height: 100 });
      S(plane, 'path', { class: 'pb', d: 'M-46 -26L54 0L-46 26L-26 0Z' });
      S(plane, 'path', { class: 'pf', d: 'M-26 0L54 0L-34 12Z' });
      const fy = (x) => (x <= LIFT ? CY : CY - 230 * Math.pow((x - LIFT) / (X1 - LIFT), 1.5));
      c.x = X0;
      c.set = (x) => {
        x = D.clamp(x, X0, X1); c.x = x;
        const y = fy(x), y2 = fy(x + 6), ang = (Math.atan2(y2 - y, 6) * 180) / Math.PI;
        plane.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
        const d = []; for (let q = X0; q <= x; q += 20) d.push(`${d.length ? 'L' : 'M'}${q} ${fy(q).toFixed(1)}`);
        trail.setAttribute('d', d.join(''));
        MK.forEach((m, i) => { const on = x >= m - 16; if (on && !cards[i].classList.contains('on') && c.live) D.sfx(i === 2 ? 'bell' : 'tick'); cards[i].classList.toggle('on', on); mks[i].classList.toggle('on', on); });
      };
      let drag = false;
      svg.addEventListener('pointerdown', (e) => { const p = D.toStage(e); if (p.y < 300 || p.y > 700) return; drag = true; svg.setPointerCapture(e.pointerId); plane.classList.add('drag'); gsap.killTweensOf(c.o); c.set(p.x); });
      svg.addEventListener('pointermove', (e) => { if (drag) c.set(D.toStage(e).x); });
      const up = () => { drag = false; plane.classList.remove('drag'); };
      svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
      c.o = { x: X0 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rw-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.rw-band', el), { scaleX: 0, transformOrigin: '120px 600px', duration: 0.9, ease: 'power3.inOut' }, 0.3)
        .from($$('.rw-cl, .rw-edge', el), { opacity: 0, duration: 0.5 }, 0.9)
        .from(mks, { opacity: 0, y: 20, stagger: 0.1, duration: 0.4 }, 1.0)
        .from(plane, { opacity: 0, duration: 0.4 }, 1.2)
        .from(cards, { y: 30, opacity: 0, stagger: 0.1, duration: 0.45 }, 1.1)
        .from($('.rw-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.5);
      const s1 = D.tl().to(c.o, { x: X1, duration: 3.2, ease: 'power1.in', onUpdate() { c.set(c.o.x); } });
      hl(s1, $$('.rw-c .hl', el), 0.2, { stagger: 0.7 });
      const s2 = D.tl(); tap(s2, $$('.rw-q .note', el), 0, { stagger: 0.25 });
      s2.from($('.rw-end', el), { opacity: 0, y: 20, duration: 0.6 }, 0.6); hl(s2, $$('.rw-end .hl', el), 1.0, { stagger: 0.3 });
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { c.live = false; c.o.x = atEnd ? 1760 : 170; c.set(c.o.x); c.live = true; },
    leave(el, c) { c.live = false; },
  });

  /* ═════════ 15 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '책은 이렇게 말합니다. 데이터의 양이 아무리 많아도, 논리적 추론 능력이 빠진 AI는 ‘본능적으로 움직이는 동물적 감각’에 머물 수밖에 없다고. 딥러닝은 수조 개의 표본이 필요하다는 점도요.',
        '가트너를 비롯한 주요 기술 분석 기관들이 지목하는 방향입니다. 온톨로지로 다져진 지식의 토양 위에서 딥러닝의 학습 엔진으로 스스로 학습하고 진화하는 — 지금은 그 중간 단계입니다.',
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
      s1.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.6);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
