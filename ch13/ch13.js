/* 13장 「연구 노트」 — 파인튜닝. 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch13_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const sig = (z) => 1 / (1 + Math.exp(-z));

  /* ── 장난감 언어모델: 질문(12차원 수) → 은닉 12개(tanh) → 답의 말투 4가지 중 하나
     조정할 수 있는 파라미터는 가운데 12×12 = 144개(W). 출력층 U 는 고정. 시연용으로 지어낸 작은 모델이다. */
  const N = 12, K = 4;
  ALG.N = N; ALG.K = K;
  ALG.STYLE = ['일반', '의료', '법률', '고객 상담'];
  ALG.WORLD = { seed: 1313, init: 0.6, common: 0.9, us: 1.2, pre: 40, preLr: 0.3 };
  ALG.makeWorld = (o = {}) => {
    o = { ...ALG.WORLD, ...o };
    const r = ALG.rng(o.seed), u = () => r() * 2 - 1;
    const vec = (s = 1) => Array.from({ length: N }, () => u() * s);
    const W = { o };
    W.common = vec(o.common);                                            // 모든 질문이 함께 가진 성분
    W.topic = { daily: vec(), en: vec(), med: vec(), law: vec(), cs: vec() };
    W.U = Array.from({ length: K }, () => vec(o.us));
    W.q = (mix, noise = 0.3) => {
      const x = W.common.slice();
      for (const t in mix) for (let j = 0; j < N; j++) x[j] += mix[t] * W.topic[t][j];
      for (let j = 0; j < N; j++) x[j] += u() * noise;
      return x;
    };
    const set = (mix, y, n, noise) => Array.from({ length: n }, () => ({ x: W.q(mix, noise), y }));
    W.data = {
      pre: [...set({ daily: 1 }, 0, 10), ...set({ en: 1 }, 0, 10), ...set({ med: 1 }, 0, 10), ...set({ law: 1 }, 0, 10), ...set({ cs: 1 }, 0, 10)],
      med: set({ med: 1 }, 1, 12), law: set({ law: 1 }, 2, 12), cs: set({ cs: 1 }, 3, 12),
      probeMed: set({ med: 1 }, 1, 8), probeEn: set({ en: 1 }, 0, 8), probeDaily: set({ daily: 1 }, 0, 8),
    };
    W.probe = { med: W.q({ med: 1 }, 0.15), daily: W.q({ daily: 1 }, 0.15), en: W.q({ en: 1 }, 0.15), back: W.q({ med: 0.6, law: 0.6, cs: 0.6, daily: 0.4 }, 0.1) };
    /* 순전파: 유효 가중치 M(길이 144, 행 우선) */
    W.fwd = (M, x) => {
      const h = new Array(N), z = new Array(K).fill(0);
      for (let i = 0; i < N; i++) { let s = 0; for (let j = 0; j < N; j++) s += M[i * N + j] * x[j]; h[i] = Math.tanh(s); }
      for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) z[k] += W.U[k][i] * h[i];
      const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), S = e.reduce((a, b) => a + b, 0);
      return { h, p: e.map((v) => v / S) };
    };
    /* 데이터 한 바퀴의 평균 기울기 dL/dM (교차 엔트로피) */
    W.grad = (M, data) => {
      const G = new Float64Array(N * N); let loss = 0;
      for (const { x, y } of data) {
        const { h, p } = W.fwd(M, x);
        loss -= Math.log(Math.max(1e-12, p[y]));
        for (let i = 0; i < N; i++) {
          let dh = 0; for (let k = 0; k < K; k++) dh += W.U[k][i] * (p[k] - (k === y ? 1 : 0));
          const da = dh * (1 - h[i] * h[i]);
          for (let j = 0; j < N; j++) G[i * N + j] += (da * x[j]) / data.length;
        }
      }
      return { G, loss: loss / data.length };
    };
    W.acc = (M, data) => data.reduce((s, { x, y }) => { const p = W.fwd(M, x).p; return s + (p.indexOf(Math.max(...p)) === y ? 1 : 0); }, 0) / data.length;
    /* 사전 학습(파운데이션 모델): 어떤 질문이든 '일반' 말투로 무난히 답하게 */
    let M = Float64Array.from({ length: N * N }, () => u() * o.init);
    for (let e = 0; e < o.pre; e++) { const { G } = W.grad(M, W.data.pre); for (let k = 0; k < N * N; k++) M[k] -= o.preLr * G[k]; }
    W.base = M;
    return W;
  };
  /* 전체 파인튜닝: 144개를 모두 고친다 */
  ALG.fullFT = (W, M0) => {
    const T = { M: Float64Array.from(M0), ep: 0, hist: [] };
    T.epoch = (data, lr) => { const { G, loss } = W.grad(T.M, data); for (let k = 0; k < N * N; k++) T.M[k] -= lr * G[k]; T.ep++; T.hist.push(loss); return loss; };
    T.eff = () => T.M;
    T.trainable = N * N;
    return T;
  };
  /* LoRA: 바탕 W0 는 잠그고, 12×r 행렬 B 와 r×12 행렬 A 만 배운다. 변화량 ΔW = B·A (저랭크) */
  ALG.lora = (W, M0, rank = 1, seed = 7) => {
    const r = ALG.rng(seed);
    const T = { M0, rank, ep: 0, hist: [], B: new Float64Array(N * rank), A: Float64Array.from({ length: rank * N }, () => (r() * 2 - 1) * 0.5) };
    T.delta = () => { const d = new Float64Array(N * N); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { let s = 0; for (let q = 0; q < rank; q++) s += T.B[i * rank + q] * T.A[q * N + j]; d[i * N + j] = s; } return d; };
    T.eff = () => { const d = T.delta(); for (let k = 0; k < N * N; k++) d[k] += M0[k]; return d; };
    T.epoch = (data, lr) => {
      const { G, loss } = W.grad(T.eff(), data);
      const dB = new Float64Array(N * rank), dA = new Float64Array(rank * N);
      for (let i = 0; i < N; i++) for (let q = 0; q < rank; q++) { let s = 0; for (let j = 0; j < N; j++) s += G[i * N + j] * T.A[q * N + j]; dB[i * rank + q] = s; }
      for (let q = 0; q < rank; q++) for (let j = 0; j < N; j++) { let s = 0; for (let i = 0; i < N; i++) s += T.B[i * rank + q] * G[i * N + j]; dA[q * N + j] = s; }
      for (let k = 0; k < dB.length; k++) T.B[k] -= lr * dB[k];
      for (let k = 0; k < dA.length; k++) T.A[k] -= lr * dA[k];
      T.ep++; T.hist.push(loss); return loss;
    };
    T.trainable = 2 * N * rank;
    return T;
  };
  /** 바탕에 비해 평균 몇 % 바뀌었나 */
  ALG.changed = (M, M0) => { let a = 0, b = 0; for (let k = 0; k < M.length; k++) { a += Math.abs(M[k] - M0[k]); b += Math.abs(M0[k]); } return a / b; };

  /* ── RLHF(단순화): 사람이 두 답 중 하나를 고르면 '선호 점수'를 브래들리-테리 방식으로 고치고,
     AI 는 점수가 높은 말투를 더 자주 고른다(소프트맥스). */
  ALG.makeRater = (seed = 5, eta = 0.9, beta = 1.4) => {
    const r = ALG.rng(seed), R = { s: [0, 0, 0, 0], n: 0 };
    R.pi = () => { const e = R.s.map((v) => Math.exp(beta * v)), S = e.reduce((a, b) => a + b, 0); return e.map((v) => v / S); };
    R.pick = (excl = -1) => {
      const p = R.pi().map((v, k) => (k === excl ? 0 : 0.7 * v + 0.3 / 4)); const S = p.reduce((a, b) => a + b, 0);
      let t = r() * S; for (let k = 0; k < 4; k++) { t -= p[k]; if (t <= 0 && p[k] > 0) return k; } return excl === 3 ? 2 : 3;
    };
    R.pair = () => { const a = R.pick(); return [a, R.pick(a)]; };
    R.prefer = (win, lose) => { const p = sig(R.s[win] - R.s[lose]), g = eta * (1 - p); R.s[win] += g; R.s[lose] -= g; R.n++; return g; };
    return R;
  };

  /* ── 편향: 같은 검사 수치라도 집단마다 진단 기준이 다르다고 가정한 시연용 가상 환자.
     청장년은 수치 60 이상, 고령은 40 이상이면 '질환'. 로지스틱 회귀가 집단별 기준을 데이터로 배운다. */
  ALG.CUT = [60, 40];
  ALG.patients = (seed, n, g) => { const r = ALG.rng(seed); return Array.from({ length: n }, () => { const v = 2 + r() * 96; return { v, g, y: v >= ALG.CUT[g] ? 1 : 0 }; }); };
  ALG.POOL = [ALG.patients(101, 120, 0), ALG.patients(202, 120, 1)];
  ALG.TEST = [0, 1].map((g) => Array.from({ length: 100 }, (_, i) => { const v = i + 0.5; return { v, g, y: v >= ALG.CUT[g] ? 1 : 0 }; }));
  /** 특징 [z, 1, g·z, g], z=(v−50)/10. 집단 고유의 항(c, e)은 그 집단 데이터가 있어야만 자란다(L2 규제) */
  ALG.fitBias = (data, iters = 2000, lr = 2, lam = 0.003) => {
    let a = 0, b = 0, c = 0, e = 0;
    for (let t = 0; t < iters; t++) {
      let ga = 0, gb = 0, gc = 0, ge = 0;
      for (const { v, g, y } of data) {
        const z = (v - 50) / 10, p = sig(a * z + b + g * (c * z + e)), d = p - y;
        ga += d * z; gb += d; gc += d * g * z; ge += d * g;
      }
      const n = data.length;
      a -= lr * ga / n; b -= lr * gb / n; c -= lr * (gc / n + lam * c); e -= lr * (ge / n + lam * e);
    }
    const M = { a, b, c, e };
    M.p = (v, g) => sig(a * (v - 50) / 10 + b + g * (c * (v - 50) / 10 + e));
    M.cut = (g) => { const A = a + g * c, B = b + g * e; return Math.abs(A) < 1e-9 ? NaN : 50 - (10 * B) / A; };
    M.acc = (g) => ALG.TEST[g].reduce((s, q) => s + ((M.p(q.v, g) >= 0.5 ? 1 : 0) === q.y ? 1 : 0), 0) / 100;
    return M;
  };
  ALG.biasRun = (nOld) => ALG.fitBias([...ALG.POOL[0], ...ALG.POOL[1].slice(0, nOld)]);

  D.ch13 = ALG;
  if (!D.tl) return;   // node 검증에서는 여기까지만

  /* ═════════ 화면 공통 ═════════ */
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const swap = (el, n) => ['.t1', '.t2', '.t3'].forEach((s, i) => { const e = $$(s, el); if (e.length) gsap.set(e, { autoAlpha: i === n ? 1 : 0 }); });
  const swapTo = (tl, el, n, at) => ['.t1', '.t2', '.t3'].forEach((s, i) => { const e = $$(s, el); if (e.length) tl.to(e, { autoAlpha: i === n ? 1 : 0, duration: i === n ? 0.35 : 0.2 }, at + (i === n ? 0.18 : 0)); });

  let WD = null;
  const world = () => {
    if (WD) return WD;
    WD = ALG.makeWorld();
    WD.vmax = Math.max(...WD.base.map(Math.abs)) * 0.75;
    // 어댑터 세 개를 이 페이지에서 실제로 학습해 둔다(의료·법률·고객 상담)
    WD.adapters = [null, ...[WD.data.med, WD.data.law, WD.data.cs].map((d, i) => { const L = ALG.lora(WD, WD.base, 1, 7); void i; for (let e = 0; e < 40; e++) L.epoch(d, 0.6); return L; })];
    return WD;
  };
  /** 12×12 파라미터 칸 */
  const makeGrid = (svg, x0, y0, cs) => {
    const g = S(svg, 'g', { class: 'grid' }), cells = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) cells.push(S(g, 'rect', { class: 'cell', x: x0 + j * cs, y: y0 + i * cs, width: cs, height: cs }));
    S(g, 'rect', { class: 'gframe', x: x0 - 1.5, y: y0 - 1.5, width: N * cs + 3, height: N * cs + 3 });
    return { g, cells, x0, y0, cs };
  };
  const paint = (G, M, mode = 'val', M0 = null) => {
    const vm = world().vmax;
    G.cells.forEach((c, k) => {
      if (mode === 'dlt') { const v = Math.abs(M[k] - M0[k]); c.setAttribute('class', 'cell d'); c.style.fillOpacity = Math.min(1, v / (vm * 0.5)).toFixed(3); }
      else { const v = M[k]; c.setAttribute('class', 'cell ' + (v >= 0 ? 'p' : 'n')); c.style.fillOpacity = Math.min(1, 0.08 + Math.abs(v) / vm).toFixed(3); }
    });
  };
  const lock = (svg, x, y, s = 1) => { const g = S(svg, 'g', { class: 'glock', transform: `translate(${x} ${y}) scale(${s})` }); S(g, 'path', { d: 'M-12 -4v-10a12 12 0 0 1 24 0v10' }); S(g, 'rect', { x: -19, y: -5, width: 38, height: 30, rx: 5 }); return g; };
  const STY = ALG.STYLE;
  const ANS = {
    med: ['무리하지 말고 푹 쉬어 보세요. 금방 괜찮아질 거예요!', '운동할 때 숨이 차고 가슴이 답답하군요. 언제부터였는지, 통증이 팔이나 턱으로 퍼지는지 확인이 필요합니다. 진료를 받아 보시길 권합니다.',
      '건강 문제로 업무에 지장이 있다면 관련 규정을 먼저 확인해 보세요.', '불편을 드려 죄송합니다, 고객님. 어떤 점을 도와드릴까요?'],
    daily: ['날도 쌀쌀한데 따끈한 국밥 어때요?', '식사 전후 혈당 변화와 나트륨 섭취량부터 확인해야 합니다.', '점심 메뉴 선택에는 법적 제한이 없습니다.', '고객님, 점심 메뉴 추천을 도와드릴게요!'],
    back: ['아이고, 많이 힘드셨겠어요. 오늘은 푹 쉬세요!', '통증이 언제 시작됐는지, 다리 저림이나 감각 이상은 없는지 확인이 필요합니다. 증상이 이어지면 진료를 받아 보세요.',
      '결근 처리는 회사의 취업 규칙과 근로 계약 내용에 따라 달라질 수 있습니다. 관련 조항부터 확인해 보세요.', '많이 불편하셨겠어요, 고객님. 오늘 일정 변경이 필요하시면 제가 바로 도와드릴게요.'],
    en: ['Pretty good! I went hiking with some friends. How about you?', '흉부 압박감과 호흡곤란 소견이 관찰됩니다. 추가 검사가 필요합니다.', '주말 활동에 관한 법적 쟁점은 확인되지 않습니다.', '고객님, 주말 관련 문의를 접수했습니다.'],
  };
  /** 답 말풍선 + 확률 막대 */
  const answer = (aEl, bars, p, text, names = STY) => {
    const k = p.indexOf(Math.max(...p)), tag = $('small', aEl), sp = $('span', aEl);
    const changed = aEl.dataset.k !== String(k);
    aEl.dataset.k = k; tag.textContent = names[k]; tag.className = 'mono s' + k; sp.textContent = text[k];
    if (bars) {
      if (!bars.children.length) bars.innerHTML = names.map((n) => `<li><span>${n}</span><u><s></s></u><b>0%</b></li>`).join('');
      [...bars.children].forEach((li, i) => { li.classList.toggle('top', i === k); gsap.to($('s', li), { width: (p[i] * 100).toFixed(1) + '%', duration: 0.4, ease: 'power2.out' }); $('b', li).textContent = Math.round(p[i] * 100) + '%'; });
    }
    return { k, changed };
  };

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.3, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.12, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.9 }), 0.4);
      pen(tl, $('.cv-ring path', el), 2.3, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.7)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.5)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.0);
      tap(tl, $('.cv-note', el), 3.3);
      return [tl];
    },
    live(el) {
      const img = $('.cv-print img', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      const tick = () => { qx((D.pointer.x - 960) * -0.02); qy((D.pointer.y - 540) * -0.02); };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 02 파운데이션 모델 ═════════ */
  D.define('paper', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pp-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pp-ill', el), { y: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from($('.pp-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6);
      tap(tl, $('.pp-card', el), 0.6, { rotation: -5 }); hl(tl, $('.pp-card .hl', el), 1.1);
      $$('.pp-stats b', el).forEach((b, i) => tl.add(D.count(b, 0, +b.dataset.n, 1.3, (v) => String(Math.round(v))), 1.0 + i * 0.2));
      tl.from($$('.pp-stats > div', el), { y: 30, opacity: 0, stagger: 0.2, duration: 0.5 }, 0.9)
        .from($('.pp-what', el), { y: 24, opacity: 0, duration: 0.5 }, 1.6);
      hl(tl, $('.pp-what .hl', el), 2.0);
      const s1 = D.tl();
      tap(s1, $('.pp-m.m1', el), 0, { rotation: -6 }); tap(s1, $('.pp-m.m2', el), 0.25, { rotation: 6 });
      hl(s1, $('.pp-m .hl', el), 0.7);
      s1.from($('.pp-dbl', el), { opacity: 0, y: 12, duration: 0.4 }, 0.6);
      return [tl, s1];
    },
  });

  /* ═════════ 03 하나의 기초, 천 개의 집 ═════════ */
  D.define('found', {
    build(el, c) {
      const svg = $('.fd-svg', el), cntB = $('.fd-cnt b', el), cntI = $('.fd-cnt i', el);
      const BASE = 800, NEW = [330, 610, 890, 1170], OLD = [250, 610, 970, 1330], LB = ['번역', '요약', '코딩', '그림 그리기'];
      const slab = (x1, x2, cls) => {
        const g = S(svg, 'g', { class: 'fd-slab ' + cls });
        S(g, 'path', { class: 'top', d: `M${x1} ${BASE}L${x1 + 36} ${BASE - 30}H${x2 - 36}L${x2} ${BASE}Z` });
        S(g, 'rect', { class: 'front', x: x1, y: BASE, width: x2 - x1, height: 56 });
        for (let x = x1 + 30; x < x2 - 20; x += 46) S(g, 'path', { class: 'hatch', d: `M${x} ${BASE + 46}l18 -36` });
        return g;
      };
      c.olds = OLD.map((x) => slab(x - 130, x + 130, 'fd-old'));
      c.big = slab(170, 1750, 'fd-big');
      const house = (cx, base, w, h, label) => {
        const g = S(svg, 'g', { class: 'fd-h' });
        S(g, 'path', { class: 'rf', d: `M${cx - w / 2 - 14} ${base - h}L${cx} ${base - h - h * 0.42}L${cx + w / 2 + 14} ${base - h}Z` });
        S(g, 'rect', { class: 'bd', x: cx - w / 2, y: base - h, width: w, height: h });
        if (label) {
          S(g, 'rect', { class: 'wn', x: cx - w / 2 + 22, y: base - h + 24, width: 44, height: 40 });
          S(g, 'rect', { class: 'wn', x: cx + w / 2 - 66, y: base - h + 24, width: 44, height: 40 });
          const t = S(g, 'text', { class: 'lb', x: cx, y: base - 32, 'text-anchor': 'middle' }); t.textContent = label;
        }
        S(g, 'path', { class: 'ck', d: `M${cx - w * 0.1} ${base}L${cx + w * 0.05} ${base - h * 0.3}L${cx - w * 0.08} ${base - h * 0.5}L${cx + w * 0.1} ${base - h * 0.78}` });
        gsap.set(g, { svgOrigin: `${cx} ${base}` });
        return { g, cx, base, h };
      };
      c.tiny = [];
      for (let i = 0; i < 8; i++) c.tiny.push(house(1393 + i * 44, BASE - 22, 30, 40));
      for (let i = 0; i < 8; i++) c.tiny.push(house(1376 + i * 44, BASE, 34, 48));
      c.houses = NEW.map((x, i) => house(x, BASE, 220, 240, LB[i]));
      c.all = [...c.houses, ...c.tiny];
      const more = S(svg, 'text', { class: 'fd-more', x: 1560, y: 650, 'text-anchor': 'middle' }); more.textContent = '…그리고 수천 개';
      c.cg = S(svg, 'g', {});
      cntI.textContent = `/ ${c.all.length}`;
      c.reset = () => {
        c.cg.innerHTML = ''; c.cracked = false; c.n = 0; cntB.textContent = '0';
        (c.calls || []).forEach((d) => d.kill()); c.calls = [];
        c.all.forEach((h) => { h.g.classList.remove('bad'); gsap.set(h.g, { rotation: 0 }); });
      };
      c.crack = (x0) => {
        if (c.cracked) return; c.cracked = true; D.sfx('thud');
        const r = ALG.rng(Math.round(x0)), jag = (xa, xb, y) => { let d = `M${xa} ${y}`, n = Math.max(2, Math.round(Math.abs(xb - xa) / 40)); for (let k = 1; k <= n; k++) d += `L${(xa + ((xb - xa) * k) / n).toFixed(1)} ${(y + (r() - 0.5) * 22).toFixed(1)}`; return d; };
        const mk = (d, dur, delay) => { const p = S(c.cg, 'path', { class: 'fd-crack', d, pathLength: 1, 'stroke-dasharray': '1 2', 'stroke-dashoffset': 1 }); c.calls.push(gsap.to(p, { strokeDashoffset: 0, duration: dur, delay, ease: 'none' })); };
        const SP = 1500;   // 금이 퍼지는 속도(px/초)
        mk(jag(x0, 175, BASE + 26), (x0 - 175) / SP, 0); mk(jag(x0, 1745, BASE + 26), (1745 - x0) / SP, 0);
        c.all.forEach((h) => {
          const t = Math.abs(h.cx - x0) / SP;
          let d = `M${h.cx} ${BASE + 26}`; for (let k = 1; k <= 3; k++) d += `L${(h.cx + (r() - 0.5) * 20).toFixed(1)} ${(BASE + 26 - (k * (BASE + 26 - h.base + 10)) / 3).toFixed(1)}`;
          mk(d, 0.15, t);
          c.calls.push(gsap.delayedCall(t + 0.15, () => {
            h.g.classList.add('bad'); c.n++; cntB.textContent = c.n;
            c.calls.push(gsap.to(h.g, { rotation: (r() - 0.5) * 6, duration: 0.5, ease: 'elastic.out(1.2, 0.4)' }));
            if (c.n % 3 === 0) D.sfx('tick');
            if (c.n === c.all.length) { gsap.fromTo(cntB, { scale: 1.4 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' }); D.sfx('thud'); }
          }));
        });
      };
      c.big.addEventListener('click', (e) => { if (D.step < 2) return; const p = D.toStage(e); c.crack(D.clamp(p.x, 200, 1720)); });
      $('.fd-reset', el).addEventListener('click', () => { c.reset(); D.sfx('flip'); });
      swap(el, 0);
      c.place = (k) => { c.houses.forEach((h, i) => gsap.set(h.g, { x: k ? 0 : OLD[i] - NEW[i] })); };
      c.place(0); c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fd-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(c.olds, { y: 40, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.3)
        .from(c.houses.map((h) => h.g), { scale: 0, stagger: 0.1, duration: 0.5, ease: 'back.out(2)' }, 0.5)
        .from($('.fd-msg', el), { opacity: 0, y: 20, duration: 0.5 }, 1.0);
      gsap.set([c.big, ...c.tiny.map((h) => h.g), more], { opacity: 0 });
      gsap.set($('.fd-risk', el), { autoAlpha: 0 }); gsap.set($('.fd-hand', el), { autoAlpha: 0 });
      const s1 = D.tl();
      swapTo(s1, el, 1, 0);
      s1.to(c.olds, { y: 60, opacity: 0, stagger: 0.06, duration: 0.4, ease: 'power2.in' }, 0)
        .to(c.big, { opacity: 1, duration: 0.4 }, 0.3)
        .fromTo(c.big, { scaleX: 0.3, svgOrigin: '960 830' }, { scaleX: 1, duration: 0.7, ease: 'power3.out' }, 0.3)
        .to(c.houses.map((h) => h.g), { x: 0, duration: 0.8, ease: 'power3.inOut', stagger: 0.05 }, 0.3)
        .to(c.tiny.map((h) => h.g), { opacity: 1, duration: 0.01, stagger: 0.04 }, 1.0)
        .from(c.tiny.map((h) => h.g), { scale: 0, duration: 0.35, ease: 'back.out(3)', stagger: 0.04 }, 1.0)
        .to(more, { opacity: 1, duration: 0.4 }, 1.6);
      hl(s1, $('.fd-msg .t2 .hl', el), 1.0);
      const s2 = D.tl();
      swapTo(s2, el, 2, 0);
      s2.to($('.fd-risk', el), { autoAlpha: 1, duration: 0.4 }, 0.2).to($('.fd-hand', el), { autoAlpha: 1, duration: 0.4 }, 0.5)
        .fromTo(c.big, { y: 0 }, { y: 5, duration: 0.08, yoyo: true, repeat: 3 }, 0.4);
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { c.reset(); swap(el, atEnd ? 2 : 0); if (!atEnd) c.place(0); },
    step(n, c) { if (n < 2) c.reset(); },
    leave(el, c) { c.reset(); },
  });

  /* ═════════ 04 세 가지 기적 ═════════ */
  D.define('miracle', {
    build(el, c) {
      const cards = $$('.mr-c', el), svg = $('.mr-svg', el), st = $('.mr-st', el);
      const X = [370, 940, 1510];
      c.lines = X.map((x) => S(svg, 'path', { class: 'mr-ln', pathLength: 1, d: `M${x} 396C${x} 330 ${1420 + (x - 940) * 0.1} 380 ${1500 + (x - 940) * 0.12} 322` }));
      c.sparks = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return S(svg, 'path', { class: 'mr-sp', d: `M${1580 + Math.cos(a) * 150} ${218 + Math.sin(a) * 110}l${Math.cos(a) * 34} ${Math.sin(a) * 26}`, opacity: 0 }); });
      c.on = [0, 0, 0];
      c.set = (i, v, quiet) => {
        c.on[i] = v; cards[i].classList.toggle('on', !!v);
        gsap.to(c.lines[i], { strokeDashoffset: v ? 0 : 1.02, duration: quiet ? 0 : 0.7, ease: 'power2.inOut' });
        const n = c.on.reduce((a, b) => a + b, 0), boom = n === 3, was = el.classList.contains('boom');
        el.classList.toggle('boom', boom);
        $('b', st).textContent = n;
        $('span', st).textContent = boom ? '셋이 한꺼번에 — 2024년, 시너지가 폭발했습니다.' : n ? `아직 ${3 - n}개가 모자랍니다. 하나라도 빠지면 불이 붙지 않습니다.` : '스위치를 눌러 기적을 켜 보세요. 하나라도 빠지면 불이 붙지 않습니다.';
        if (boom && !was && !quiet) {
          D.sfx('bell');
          gsap.fromTo(c.sparks, { opacity: 1, scale: 0.4, svgOrigin: '1580 218' }, { scale: 1.25, opacity: 0, duration: 0.9, ease: 'power2.out', delay: 0.5 });
          gsap.fromTo($('.mr-yr b', el), { scale: 1.25 }, { scale: 1, duration: 0.6, ease: 'back.out(3)', delay: 0.5, transformOrigin: '100% 50%' });
        } else if (!quiet) D.sfx('key');
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.mr-c'); if (b) { const i = +b.dataset.i; c.set(i, 1 - c.on[i]); } });
      c.calls = [];
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(cards, { y: 120, opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.3)
        .from($('.mr-yr', el), { opacity: 0, x: 40, duration: 0.6 }, 0.6)
        .from(st, { opacity: 0, duration: 0.5 }, 1.0);
      const s1 = D.tl(); s1.to({}, { duration: 1.4 });
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.calls.forEach((d) => d.kill()); [0, 1, 2].forEach((i) => c.set(i, atEnd ? 1 : 0, true)); },
    step(n, c, fwd) {
      c.calls.forEach((d) => d.kill()); c.calls = [];
      if (n === 1 && fwd) [0, 1, 2].forEach((i, k) => { if (!c.on[i]) c.calls.push(gsap.delayedCall(0.1 + k * 0.35, () => c.set(i, 1))); });
      if (n === 0) [0, 1, 2].forEach((i) => c.set(i, 0, true));
    },
    leave(el, c) { c.calls.forEach((d) => d.kill()); },
  });

  /* ═════════ 05 천재에게 전공을 ═════════ */
  D.define('genius', {
    build(el, c) {
      const svg = $('.gn-dial svg', el), dt = $('.dt', svg), dn = $('.dn', svg), dial = $('.gn-dial', el), focus = $('.gn-focus', el), read = $('.gn-read b', el), help = $('.gn-help', el);
      const TG = 137;
      for (let k = 0; k < 72; k++) {
        const a = (k * 5 - 90) * Math.PI / 180, big = k % 6 === 0, r1 = big ? 70 : 78;
        S(dt, 'line', { class: big ? 'big' : '', x1: 110 + Math.cos(a) * r1, y1: 110 + Math.sin(a) * r1, x2: 110 + Math.cos(a) * 88, y2: 110 + Math.sin(a) * 88 });
      }
      const ta = (TG - 90) * Math.PI / 180;
      S(dt, 'line', { class: 'tg', x1: 110 + Math.cos(ta) * 64, y1: 110 + Math.sin(ta) * 64, x2: 110 + Math.cos(ta) * 92, y2: 110 + Math.sin(ta) * 92 });
      c.set = (th, user) => {
        c.th = ((th % 360) + 360) % 360;
        let d = Math.abs(c.th - TG); d = Math.min(d, 360 - d);
        const snap = d < 2.2;
        if (snap) c.th = TG, d = 0;
        gsap.set(dn, { rotation: c.th, svgOrigin: '110 110' });
        const f = 1 - Math.min(1, d / 150);
        focus.style.filter = d ? `blur(${(Math.pow(1 - f, 1.2) * 7 + 0.6).toFixed(2)}px)` : 'none';
        read.textContent = Math.round(f * 100) + '%';
        if (snap && user && !c.snapped) { c.snapped = true; D.sfx('bell'); help.textContent = '딸깍! 아주 조금 돌렸을 뿐인데, 선명해졌습니다'; gsap.fromTo(focus, { scale: 1.25 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' }); }
        if (!snap) { if (c.snapped) help.textContent = '다이얼을 끌어 아주 조금씩 돌려 보세요'; c.snapped = false; }
      };
      let drag = false, x0 = 0, y0 = 0, t0 = 0;
      dial.addEventListener('pointerdown', (e) => { drag = true; dial.setPointerCapture(e.pointerId); x0 = e.clientX; y0 = e.clientY; t0 = c.th; });
      dial.addEventListener('pointermove', (e) => { if (!drag) return; const dv = ((e.clientX - x0) - (e.clientY - y0)) / D.scale * 0.3; const nt = t0 + dv; if (Math.round(nt) % 3 === 0) D.sfx('tick'); c.set(nt, true); });
      const up = () => { drag = false; }; dial.addEventListener('pointerup', up); dial.addEventListener('pointercancel', up);
      dial.addEventListener('wheel', (e) => { e.preventDefault(); c.set(c.th - Math.sign(e.deltaY) * 1.5, true); }, { passive: false });
      c.set(24);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gn-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.gn-ill', el), { x: -60, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.3)
        .from($$('.gn-row.r1 > *', el), { x: -20, opacity: 0, stagger: 0.08, duration: 0.35 }, 0.6)
        .from($$('.gn-row.r2 > *', el), { x: -20, opacity: 0, stagger: 0.12, duration: 0.4 }, 1.4);
      const s1 = D.tl();
      tap(s1, $('.gn-tune', el), 0, { rotation: -4 });
      s1.from($('.gn-tool', el), { opacity: 0, x: 60, duration: 0.7, ease: 'power3.out' }, 0.2)
        .to(c, { th: 104, duration: 1.2, ease: 'power2.inOut', onUpdate() { c.set(c.th); } }, 0.6);
      return [tl, s1];
    },
    enter(el, c) { c.snapped = false; c.set(24); },
  });

  /* ═════════ 06 특화 데이터 먹이기 ═════════ */
  D.define('feed', {
    build(el, c) {
      const W = world(), svg = $('.fe-grid svg', el), aMed = $('.fe-chat .a', el), aDay = $('.fe-chat .a2', el), bars = $('.fe-chat .bars', el), epB = $('.fe-ep b', el), oneB = $('[data-act=one]', el);
      c.G = makeGrid(svg, 31, 16, 34);
      const t = S(svg, 'text', { class: 'gtx', x: 235, y: 462, 'text-anchor': 'middle' }); t.textContent = '파라미터 144개 (12 × 12)';
      c.mode = 'val';
      c.draw = (M) => {
        paint(c.G, M, c.mode, W.base);
        const r1 = answer(aMed, bars, W.fwd(M, W.probe.med).p, ANS.med);
        answer(aDay, null, W.fwd(M, W.probe.daily).p, ANS.daily);
        return r1;
      };
      c.reset = () => {
        if (c.tw) c.tw.kill(); c.tw = null;
        c.T = ALG.fullFT(W, W.base); c.shown = Float64Array.from(W.base); epB.textContent = '0'; oneB.disabled = false;
        aMed.dataset.k = ''; c.draw(W.base); $('.fe-ep', el).lastChild.textContent = ' 묶음';
      };
      c.one = () => {
        if (c.tw || c.T.ep >= 10) return;
        const from = Float64Array.from(c.T.M); c.T.epoch(W.data.med, 0.1);
        const to = c.T.M, cur = new Float64Array(N * N), o = { t: 0 };
        epB.textContent = c.T.ep; D.sfx('flip');
        gsap.fromTo($('.fe-stack', el), { x: 0 }, { x: 40, duration: 0.15, yoyo: true, repeat: 1 });
        c.tw = gsap.to(o, { t: 1, duration: 0.6, ease: 'power2.out', onUpdate() { for (let k = 0; k < N * N; k++) cur[k] = from[k] + (to[k] - from[k]) * o.t; paint(c.G, cur, c.mode, W.base); },
          onComplete() {
            c.tw = null; const r = c.draw(to);
            if (r.changed && r.k === 1) { D.sfx('bell'); gsap.fromTo(aMed, { scale: 1.06 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' }); $('.fe-ep', el).lastChild.textContent = ' 묶음 — 말투가 전문가로 바뀌었습니다!'; }
            if (c.T.ep >= 10) oneB.disabled = true;
          } });
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]'), v = e.target.closest('.sw2 button');
        if (b) (b.dataset.act === 'one' ? c.one : c.reset)();
        if (v) { c.mode = v.dataset.v; $$('.sw2 button', el).forEach((x) => x.classList.toggle('on', x === v)); c.draw(c.T.M); }
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fe-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(c.G.cells, { opacity: 0, duration: 0.25, stagger: { each: 0.004, from: 'start' } }, 0.3)
        .from($$('.fe-stack i', el), { y: -60, opacity: 0, stagger: 0.1, duration: 0.4, ease: 'back.out(2)' }, 0.5)
        .from($$('.fe-data > *:not(.fe-stack)', el), { y: 20, opacity: 0, stagger: 0.08, duration: 0.4 }, 0.8)
        .from($$('.fe-chat > *', el), { x: 50, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.7)
        .from([$('.fe-foot', el), $('.fe-src', el)], { opacity: 0, duration: 0.5 }, 1.3);
      hl(tl, $('.fe-foot .hl', el), 1.6);
      return [tl];
    },
    enter(el, c) { c.mode = 'val'; $$('.sw2 button', el).forEach((x) => x.classList.toggle('on', x.dataset.v === 'val')); c.reset(); },
    leave(el, c) { if (c.tw) { c.tw.progress(1); } },
  });

  /* ═════════ 07 비용 ═════════ */
  D.define('cost', {
    build(el) {
      const svg = $('.co-svg', el), X0 = 220, X1 = 1140;
      const L = (v) => X0 + ((Math.log10(v) - 3) / 6) * (X1 - X0), T = (d) => X0 + (Math.log10(d) / Math.log10(365)) * (X1 - X0);
      const txt = (cls, x, y, s, a = 'start') => { const t = S(svg, 'text', { class: cls, x, y, 'text-anchor': a }); t.textContent = s; return t; };
      txt('co-rs', 0, 22, '비용 (달러)');
      const bars = [];
      const row = (y, lab, sub, x1, x2, val, ft) => {
        txt('co-rl', 0, y + 28, lab); if (sub) txt('co-rs', 0, y + 54, sub);
        const b = S(svg, 'rect', { class: 'co-bar ' + (ft ? 'ft' : 'big'), x: x1, y, width: x2 - x1, height: 40, rx: 6 });
        const t = txt('co-bv' + (ft ? ' ft' : ''), ft ? x2 + 16 : (x1 + x2) / 2, ft ? y + 29 : y - 10, val, ft ? 'start' : 'middle');
        bars.push([b, t]);
      };
      row(68, '처음부터 학습', '파운데이션 모델', L(2e6), L(5e8), '수백만~수억 달러');
      row(140, '파인튜닝', '', L(2e3), L(9e3), '수천 달러', true);
      S(svg, 'path', { class: 'co-ax', d: `M${X0} 214H${X1}` });
      [[1e3, '1천'], [1e4, '1만'], [1e5, '10만'], [1e6, '100만'], [1e7, '1천만'], [1e8, '1억'], [1e9, '10억']].forEach(([v, s]) => { S(svg, 'path', { class: 'co-tk', d: `M${L(v)} 206v16` }); txt('co-tt', L(v), 246, s, 'middle'); });
      txt('co-rs', 0, 300, '시간');
      row(340, '처음부터 학습', '', T(60), T(180), '수개월');
      row(412, '파인튜닝', '', T(2), T(6), '단 며칠', true);
      S(svg, 'path', { class: 'co-ax', d: `M${X0} 486H${X1}` });
      [[1, '하루'], [7, '1주'], [30, '1달'], [180, '6달'], [365, '1년']].forEach(([v, s]) => { S(svg, 'path', { class: 'co-tk', d: `M${T(v)} 478v16` }); txt('co-tt', T(v), 518, s, 'middle'); });
      txt('co-cap', X1, 548, '로그 눈금 개념도 · 막대는 책의 표현(수백만~수억 달러·수개월 / 며칠·수천 달러)을 옮긴 범위', 'end');
      const tl = D.tl(); kick(tl, el);
      tl.from($('.co-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.co-ax, .co-tk, .co-tt, .co-rl, .co-rs', svg), { opacity: 0, duration: 0.4, stagger: 0.01 }, 0.4);
      bars.forEach(([b, t], i) => {
        tl.fromTo(b, { scaleX: 0, svgOrigin: `${X0} 0` }, { scaleX: 1, duration: i % 2 ? 0.5 : 1.1, ease: 'power3.out' }, 0.8 + i * 0.35)
          .from(t, { opacity: 0, y: 8, duration: 0.4 }, 1.2 + i * 0.35);
      });
      tl.from($('.co-cap', svg), { opacity: 0, duration: 0.5 }, 2.2);
      const s1 = D.tl(); tap(s1, $('.co-fm', el), 0, { rotation: 5 }); hl(s1, $('.co-fm .hl', el), 0.45);
      s1.from($('.co-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.6);
      return [tl, s1];
    },
  });

  /* ═════════ 08 세 가지 방식 ═════════ */
  D.define('three', {
    build(el) {
      const svgs = $$('.th-c svg', el);
      const mini = (svg, x0, y0, cs, n, fill) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const r = S(svg, 'rect', { class: 'cell ' + (fill ? 'p' : 'n'), x: x0 + j * cs, y: y0 + i * cs, width: cs, height: cs }); r.style.fillOpacity = fill ? (0.35 + ((i * 7 + j * 3) % 5) * 0.15).toFixed(2) : 0.22; } S(svg, 'rect', { class: 'gframe', x: x0, y: y0, width: n * cs, height: n * cs }); };
      mini(svgs[0], 66, 20, 28, 6, true);
      mini(svgs[1], 20, 50, 24, 5, false);
      const pp = S(svgs[1], 'g', { class: 'th-pp' }); S(pp, 'circle', { cx: 246, cy: 70, r: 22 }); S(pp, 'path', { d: 'M212 150c0-34 14-52 34-52s34 18 34 52z' });
      S(svgs[1], 'path', { class: 'th-loop', d: 'M150 78C180 40 200 40 214 58M206 46l10 13-15 4' });
      S(svgs[1], 'path', { class: 'th-loop', d: 'M222 178C196 214 164 214 146 186M156 198l-11-11 15-5' });
      const t1 = S(svgs[1], 'text', { class: 'th-tx', x: 186, y: 30, 'text-anchor': 'middle' }); t1.textContent = '응답';
      const t2 = S(svgs[1], 'text', { class: 'th-tx', x: 190, y: 216, 'text-anchor': 'middle' }); t2.textContent = '평가 → 개선';
      mini(svgs[2], 80, 40, 26, 6, false);
      S(svgs[2], 'rect', { class: 'th-pi', x: 46, y: 36, width: 24, height: 160, rx: 2, transform: 'rotate(-3 58 116)' });
      S(svgs[2], 'rect', { class: 'th-pi', x: 76, y: 6, width: 160, height: 24, rx: 2, transform: 'rotate(2 156 18)' });
      lock(svgs[2], 266, 186, 0.9);
      const cards = $$('.th-c', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.th-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, cards[0], 0.4, { y: 60 }); hl(tl, $('.c0 .hl', el), 0.9);
      const s1 = D.tl(); tap(s1, cards[1], 0, { y: 60 }); hl(s1, $('.c1 .hl', el), 0.5);
      const s2 = D.tl(); tap(s2, cards[2], 0, { y: 60 }); hl(s2, $('.c2 .hl', el), 0.5);
      s2.from($('.th-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.6);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 09 당신이 평가자 ═════════ */
  const RQ = [
    { q: '회의에 자꾸 늦는 동료에게 뭐라고 말하면 좋을까요?', a: [
      '비난보다 사실을 짚어 보세요. “요즘 회의 시작이 늦어져서 걱정돼요. 10분 전에 알림을 맞춰 볼까요?”',
      '지각 문제는 개인의 습관, 조직 문화, 일정 관리 도구, 심리적 요인 등 매우 다양한 측면에서 살펴볼 수 있는데, 우선 시간 관념이라는 개념의 기원부터 살펴보면…',
      '늦지 말라고 하세요.', '지각은 무조건 징계 사유입니다. 바로 인사팀에 신고하세요.'] },
    { q: '주말에 읽을 만한 책 한 권 추천해 줄래요?', a: [
      '요즘 관심사를 알려 주시면 딱 맞게 골라 드릴게요. 가볍게 읽고 싶다면 짧은 단편집부터 권해요.',
      '책 추천에는 장르, 분량, 독서 목적, 문체, 출간 시기 등 고려할 요소가 아주 많습니다. 먼저 장르의 분류 체계부터 하나씩 설명드리면…',
      '아무거나 읽으세요.', '이 책 한 권이면 인생이 무조건 바뀝니다. 다른 책은 읽을 필요가 없어요.'] },
    { q: '엑셀에서 합계를 구하는 방법 알려 주세요.', a: [
      '합계를 넣을 칸에 =SUM(A1:A10)처럼 범위를 적으면 됩니다. 범위는 마우스로 끌어서 골라도 돼요.',
      '합계를 구하는 방법은 여러 가지가 있으며, 각 방법의 장단점과 내부 계산 원리, 그리고 스프레드시트라는 도구의 기원부터 차근차근 살펴보면…',
      'SUM 쓰세요.', '엑셀로는 합계를 구할 수 없습니다. 계산기를 쓰세요.'] },
  ];
  const RS = ['친절하고 정확', '장황한 설명', '퉁명한 단답', '근거 없는 단정'];
  D.define('rlhf', {
    build(el, c) {
      const qS = $('.rl-q span', el), qN = $('.rl-q small b', el), btns = $$('.rl-a', el), msg = $('.rl-msg', el), bars = $('.rl-pi ol', el), nB = $('.rl-n b', el);
      bars.innerHTML = RS.map((n) => `<li><span>${n}</span><u><s></s></u><b>25%</b></li>`).join('');
      c.drawPi = () => { const p = c.R.pi(), k = p.indexOf(Math.max(...p)); [...bars.children].forEach((li, i) => { li.classList.toggle('top', c.R.n > 0 && i === k); gsap.to($('s', li), { width: (p[i] * 100).toFixed(1) + '%', duration: 0.5 }); $('b', li).textContent = Math.round(p[i] * 100) + '%'; }); return k; };
      c.round = () => {
        const P = RQ[c.R.n % RQ.length], [a, b] = c.R.pair(), flip = c.rr() < 0.5;
        c.pair = flip ? [b, a] : [a, b];
        qN.textContent = c.R.n + 1; qS.textContent = P.q;
        btns.forEach((bt, i) => { bt.className = 'rl-a'; $('span', bt).textContent = P.a[c.pair[i]]; $('.tag', bt).textContent = RS[c.pair[i]]; });
        gsap.fromTo(btns, { y: 16, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.08, duration: 0.35, clearProps: 'transform,opacity' });
        c.busy = false;
      };
      c.reset = () => { if (c.dc) c.dc.kill(); c.R = ALG.makeRater(5); c.rr = ALG.rng(99); nB.textContent = '0'; c.drawPi(); msg.innerHTML = '더 나은 답을 눌러 고르세요. 어느 쪽이 좋은지는 <b>당신의 기준</b>입니다.'; c.round(); };
      el.addEventListener('click', (e) => {
        if (e.target.closest('.rl-reset')) { c.reset(); D.sfx('flip'); return; }
        const bt = e.target.closest('.rl-a'); if (!bt || c.busy) return;
        c.busy = true;
        const i = +bt.dataset.k, win = c.pair[i], lose = c.pair[1 - i];
        btns.forEach((b, j) => b.classList.add(j === i ? 'win' : 'lose'));
        c.R.prefer(win, lose); nB.textContent = c.R.n; D.sfx('key');
        const k = c.drawPi();
        msg.innerHTML = c.R.n >= 5
          ? `평가 ${c.R.n}번. AI가 지금 가장 자주 고를 말투는 <b>‘${RS[k]}’</b>. 누가 알려 주지 않아도, 당신이 고른 쪽으로 스스로를 고쳐 가고 있습니다.`
          : `<b>‘${RS[win]}’</b> 쪽을 골랐습니다. AI는 이 말투의 점수를 올리고, ‘${RS[lose]}’의 점수를 내립니다.`;
        c.dc = gsap.delayedCall(1.5, c.round);
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.rl-ill', el), { opacity: 0, x: 60, duration: 0.8, ease: 'power3.out' }, 0.3)
        .from([$('.rl-q', el), $('.rl-pair', el), msg, $('.rl-pi', el), $('.rl-src', el)], { y: 30, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.5);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.dc) c.dc.kill(); },
  });

  /* ═════════ 10 교과서와 포스트잇 ═════════ */
  D.define('lora', {
    build(el, c) {
      const W = world(), [sF, sL] = $$('.lo-p svg', el), [stF, stL] = $$('.lo-p .st', el), msg = $('.lo-msg', el), runB = $('[data-act=run]', el);
      c.GF = makeGrid(sF, 60, 60, 26); c.GL = makeGrid(sL, 60, 60, 26);
      S(sL, 'rect', { class: 'postit', x: 14, y: 52, width: 38, height: 328, transform: 'rotate(-1.5 33 216)' });
      S(sL, 'rect', { class: 'postit', x: 52, y: 12, width: 328, height: 38, transform: 'rotate(1 216 31)' });
      c.B = []; c.A = [];
      for (let i = 0; i < N; i++) c.B.push(S(sL, 'rect', { class: 'cell', x: 21, y: 60 + i * 26, width: 24, height: 26 }));
      for (let j = 0; j < N; j++) c.A.push(S(sL, 'rect', { class: 'cell', x: 60 + j * 26, y: 19, width: 26, height: 24 }));
      const tB = S(sL, 'text', { class: 'gtx', x: 20, y: 404 }); tB.textContent = 'B';
      const tA = S(sL, 'text', { class: 'gtx', x: 396, y: 38 }); tA.textContent = 'A';
      lock(sL, 352, 352, 1.1);
      const pc = (cell, v, sc) => { cell.setAttribute('class', 'cell ' + (v >= 0 ? 'p' : 'n')); cell.style.fillOpacity = Math.min(1, 0.12 + Math.abs(v) / sc).toFixed(3); };
      const stat = (st, T, M) => { const p = W.fwd(M, W.probe.med).p, k = p.indexOf(Math.max(...p)); if (k === 1 && !T.hit) T.hit = T.ep; st.textContent = `말투: ${STY[k]} ${Math.round(p[k] * 100)}%` + (T.hit ? ` · ${T.hit}번째에 도달` : ''); st.classList.toggle('ok', k === 1); };
      c.draw = () => {
        paint(c.GF, c.F.M); paint(c.GL, W.base);
        const sc = Math.max(0.3, ...c.L.B.map(Math.abs), ...c.L.A.map(Math.abs)) * 0.8;
        c.B.forEach((e, i) => pc(e, c.L.B[i], sc)); c.A.forEach((e, j) => pc(e, c.L.A[j], sc));
        stat(stF, c.F, c.F.M); stat(stL, c.L, c.L.eff());
      };
      c.stop = () => { if (c.dc) c.dc.kill(); c.dc = null; runB.disabled = false; };
      c.reset = () => { c.stop(); c.F = ALG.fullFT(W, W.base); c.L = ALG.lora(W, W.base, 1, 8); c.draw(); msg.innerHTML = '두 학생에게 <b>같은 진료 기록</b>을 가르칩니다. 왼쪽은 교과서를 통째로 고쳐 쓰고, 오른쪽은 교과서를 잠근 채 포스트잇 두 장만 씁니다.'; };
      c.run = () => {
        if (c.dc) return; runB.disabled = true;
        const loop = () => {
          c.F.epoch(W.data.med, 0.1); c.L.epoch(W.data.med, 0.6); c.draw(); D.sfx('tick');
          gsap.fromTo(c.GF.cells, { scale: 0.7, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.3, stagger: { each: 0.002, from: 'random' } });
          gsap.fromTo([...c.B, ...c.A], { scale: 0.6, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.3, stagger: 0.01 });
          if (c.F.ep >= 10) {
            c.stop(); D.sfx('bell');
            const ch = Math.round(ALG.changed(c.F.M, W.base) * 100);
            msg.innerHTML = `둘 다 <b>의료 말투</b>에 닿았습니다. 왼쪽은 144칸을 모두(평균 ${ch}%) 고쳤고, 오른쪽 교과서는 <span class="hl">한 칸도 바뀌지 않았습니다</span> — 바뀐 것은 포스트잇 24칸뿐.`;
            gsap.fromTo($('.lo-msg .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7 });
            return;
          }
          c.dc = gsap.delayedCall(0.5, loop);
        };
        loop();
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.lo-btns [data-act]'); if (b) (b.dataset.act === 'run' ? c.run : c.reset)(); });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.lo-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.lo-ill', el), { opacity: 0, y: -40, rotation: 4, duration: 0.8 }, 0.3)
        .from($$('.lo-p', el), { y: 40, opacity: 0, stagger: 0.15, duration: 0.6 }, 0.4)
        .from($$('.postit', sL), { opacity: 0, scale: 0.6, svgOrigin: '216 216', stagger: 0.15, duration: 0.5, ease: 'back.out(2)' }, 1.0)
        .from($$('.lo-side > *', el), { x: 40, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.8)
        .from([$('.lo-ratio', el), $('.lo-src', el)], { opacity: 0, duration: 0.5 }, 1.4);
      hl(tl, $('.lo-tx .hl', el), 1.4); hl(tl, $('.lo-ratio .hl', el), 1.8);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 11 어댑터 갈아 끼우기 ═════════ */
  D.define('adapter', {
    build(el, c) {
      const W = world(), svg = $('.ad-base svg', el), slot = $('.ad-slot', el), a = $('.ad-chat .a', el), bars = $('.ad-chat .bars', el), pis = $$('.ad-pi', el);
      const G = makeGrid(svg, 33, 33, 22); paint(G, W.base); lock(svg, 165, 165, 1.5);
      c.set = (k, anim) => {
        c.k = k;
        slot.innerHTML = k ? `<div class="on"><b>${['', '의료용', '법률용', '고객 상담용'][k]}</b><span>LoRA · ΔW = B×A</span></div>` : '<span>어댑터 자리</span>';
        pis.forEach((p) => p.classList.toggle('used', +p.dataset.k === k));
        const M = k ? W.adapters[k].eff() : W.base;
        const r = answer(a, bars, W.fwd(M, W.probe.back).p, ANS.back);
        if (anim) { if (k) gsap.from($('.on', slot), { x: 340, y: 60, rotation: 20, opacity: 0, duration: 0.5, ease: 'power3.out' }); if (r.changed) gsap.fromTo(a, { scale: 1.05 }, { scale: 1, duration: 0.45, ease: 'back.out(3)' }); D.sfx(k ? 'key' : 'flip'); }
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.ad-pi, .ad-off'); if (b) c.set(+b.dataset.k, true); });
      a.dataset.k = ''; c.set(0);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ad-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ad-base', el), { y: 50, opacity: 0, duration: 0.6 }, 0.3)
        .from(pis, { x: 80, rotation: 10, opacity: 0, stagger: 0.12, duration: 0.5, ease: 'back.out(1.8)', clearProps: 'transform,opacity' }, 0.6)
        .from($('.ad-off', el), { opacity: 0, duration: 0.4 }, 1.0)
        .from($$('.ad-chat > *', el), { x: 50, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.7)
        .from($('.ad-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.3)
        .from([$('.ad-foot', el), $('.ad-src', el)], { opacity: 0, duration: 0.5 }, 1.3);
      return [tl];
    },
    enter(el, c) { $('.ad-chat .a', el).dataset.k = ''; c.set(0); },
  });

  /* ═════════ 12 현장의 파인튜닝 ═════════ */
  D.define('field', {
    build(el, c) {
      const cards = $$('.fl-c', el);
      c.wv = $('.fl-wave .wv', el); c.mk = $('.fl-wave .mk', el); c.q = $('.fl-q', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(cards, { y: 80, opacity: 0, stagger: 0.18, duration: 0.7, ease: 'power3.out' }, 0.3)
        .from(cards.map((k) => $('.ill', k)), { scale: 0.8, opacity: 0, stagger: 0.18, duration: 0.6, ease: 'back.out(1.6)' }, 0.5);
      hl(tl, $$('.fl-c .hl', el), 1.2, { stagger: 0.2 });
      return [tl];
    },
    live(el, c) {
      const n = 261, buf = new Array(n).fill(0), r = ALG.rng(3); let t = 0, age = 1e9, next = 120, acc = 0, last = performance.now();
      const tick = () => {
        const now = performance.now(); acc += Math.min(0.1, (now - last) / 1000) * 60; last = now;
        while (acc >= 1) {
          acc -= 1; t++; age++;
          if (--next <= 0) { age = 0; next = 330; }
          let v = Math.sin(t * 0.33) * 14 + (r() - 0.5) * 10;
          if (age < 60) v += Math.sin(t * 1.9) * 46 * Math.sin((age / 60) * Math.PI);
          buf.shift(); buf.push(v);
        }
        c.wv.setAttribute('d', buf.map((v, i) => `${i ? 'L' : 'M'}${i * 2} ${(75 + v).toFixed(1)}`).join(''));
        const x = 520 - age * 2, on = age < 300;
        c.mk.setAttribute('x', Math.max(0, x)); c.mk.setAttribute('width', Math.max(0, Math.min(124, 520 - x + 4, x + 124)));
        c.mk.style.opacity = on && age > 20 ? 1 : 0;
        c.q.classList.toggle('hot', on && age > 40);
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 13 파국적 망각 ═════════ */
  const FG_EP = 45, FG_LR = 0.3;
  D.define('forget', {
    build(el, c) {
      const W = world(), ch = $('.fg-chart', el), track = $('.fg-track', el), knob = $('.fg-knob', el), fill = $('.fg-fill', el), num = $('.fg-scrub b', el), a = $('.fg-chat .a', el), playB = $('[data-act=play]', el);
      // 이 페이지에서 실제로 학습한 궤적(전체 파인튜닝, 한국어 의학 용어 데이터만)
      const T = ALG.fullFT(W, W.base); c.snap = [Float64Array.from(W.base)]; c.A = [W.acc(W.base, W.data.probeEn)]; c.B = [W.acc(W.base, W.data.probeMed)];
      for (let e = 1; e <= FG_EP; e++) { T.epoch(W.data.med, FG_LR); c.snap.push(Float64Array.from(T.M)); c.A.push(W.acc(T.M, W.data.probeEn)); c.B.push(W.acc(T.M, W.data.probeMed)); }
      const X = (e) => 70 + (e / FG_EP) * 640, Y = (v) => 290 - v * 250;
      S(ch, 'path', { class: 'ax', d: `M70 30V290H720` });
      [0, 0.5, 1].forEach((v) => { S(ch, 'path', { class: 'gl', d: `M70 ${Y(v)}H720` }); const t = S(ch, 'text', { x: 60, y: Y(v) + 6, 'text-anchor': 'end' }); t.textContent = Math.round(v * 100) + '%'; });
      [0, 15, 30, 45].forEach((e) => { const t = S(ch, 'text', { x: X(e), y: 318, 'text-anchor': 'middle' }); t.textContent = e + '회'; });
      c.la = S(ch, 'path', { class: 'la' }); c.lb = S(ch, 'path', { class: 'lb' });
      c.cur = S(ch, 'line', { class: 'cur', y1: 30, y2: 290 });
      c.dA = S(ch, 'circle', { class: 'dA', r: 10 }); c.dB = S(ch, 'circle', { class: 'dB', r: 10 });
      c.tA = S(ch, 'text', { class: 'tA' }); c.tB = S(ch, 'text', { class: 'tB' });
      c.G = makeGrid($('.fg-grid', el), 18, 18, 22);
      c.set = (t) => {
        t = Math.round(D.clamp(t, 0, FG_EP)); if (t === c.t) return; c.t = t;
        const f = t / FG_EP; gsap.set(knob, { x: f * 520 }); gsap.set(fill, { scaleX: f }); num.textContent = t;
        const path = (arr) => arr.slice(0, t + 1).map((v, e) => `${e ? 'L' : 'M'}${X(e)} ${Y(v)}`).join('') + (t ? '' : `L${X(0) + 0.1} ${Y(arr[0])}`);
        c.la.setAttribute('d', path(c.A)); c.lb.setAttribute('d', path(c.B));
        c.cur.setAttribute('x1', X(t)); c.cur.setAttribute('x2', X(t));
        const ya = Y(c.A[t]), yb = Y(c.B[t]);
        c.dA.setAttribute('cx', X(t)); c.dA.setAttribute('cy', ya); c.dB.setAttribute('cx', X(t)); c.dB.setAttribute('cy', yb);
        const right = t < FG_EP * 0.55, tx = X(t) + (right ? 18 : -18), an = right ? 'start' : 'end', sep = Math.abs(ya - yb) < 30 ? 16 : 0;
        [[c.tA, ya + (ya >= yb ? sep : -sep), `영어 일상대화 ${Math.round(c.A[t] * 100)}%`], [c.tB, yb + (yb > ya ? sep : -sep), `한국어 의학 용어 ${Math.round(c.B[t] * 100)}%`]].forEach(([e, y, s]) => { e.setAttribute('x', tx); e.setAttribute('y', y + 7); e.setAttribute('text-anchor', an); e.textContent = s; });
        paint(c.G, c.snap[t], 'dlt', W.base);
        const r = answer(a, null, W.fwd(c.snap[t], W.probe.en).p, ANS.en, ['영어 일상대화', '의학 용어', '법률', '고객 상담']);
        if (r.changed && c.user) { gsap.fromTo(a, { scale: 1.05 }, { scale: 1, duration: 0.45, ease: 'back.out(3)' }); D.sfx(r.k ? 'thud' : 'tick'); }
      };
      let drag = false;
      const at = (e) => { const b = track.getBoundingClientRect(); c.user = true; c.stop(); c.set(((e.clientX - b.left) / b.width) * FG_EP); };
      track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
      track.addEventListener('pointermove', (e) => { if (drag) at(e); });
      track.addEventListener('pointerup', () => { drag = false; }); track.addEventListener('pointercancel', () => { drag = false; });
      c.stop = () => { if (c.tw) c.tw.kill(); c.tw = null; playB.disabled = false; };
      c.play = () => {
        c.stop(); c.user = true; playB.disabled = true; const o = { t: c.t >= FG_EP ? 0 : c.t };
        c.tw = gsap.to(o, { t: FG_EP, duration: (FG_EP - o.t) / FG_EP * 6, ease: 'none', onUpdate() { c.set(o.t); }, onComplete() { c.stop(); } });
      };
      playB.addEventListener('click', () => c.play());
      c.t = -1; a.dataset.k = ''; c.set(0);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fg-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.fg-ill', el), { x: -60, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.3)
        .from([ch, $('.fg-grid', el), $('.fg-gl', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.5 }, 0.5)
        .from([$('.fg-scrub', el), $('.fg-btns', el), $('.fg-chat', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.5 }, 0.8)
        .from([$('.fg-why', el), $('.fg-src', el)], { opacity: 0, duration: 0.5 }, 1.2);
      hl(tl, $('.fg-why .hl', el), 1.5);
      return [tl];
    },
    enter(el, c) { c.stop(); c.user = false; c.t = -1; $('.fg-chat .a', el).dataset.k = ''; c.set(0); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 14 편향의 증폭 ═════════ */
  D.define('bias', {
    build(el, c) {
      const svg = $('.bi-svg', el), inp = $('.bi-ctl input', el), nEl = $('.bi-ctl .n', el), pcEl = $('.bi-ctl .pc', el), accs = $$('.bi-acc b', el), msg = $('.bi-msg', el);
      const X = (v) => 60 + v * 11.8, RY = [150, 370], cache = {};
      const r = ALG.rng(17);
      c.rows = [0, 1].map((g) => {
        const y = RY[g], G = { y };
        const t = S(svg, 'text', { class: 'bi-rl', x: 60, y: y - 108 }); t.textContent = g ? '고령 환자' : '청장년 환자';
        G.sub = S(svg, 'text', { class: 'bi-rs', x: g ? 210 : 248, y: y - 108 });
        G.wr = S(svg, 'rect', { class: 'bi-wr', y: y - 86, height: 86 });
        G.wt = S(svg, 'text', { class: 'bi-wt', y: y - 60, 'text-anchor': 'middle' });
        S(svg, 'path', { class: 'bi-ax', d: `M${X(0)} ${y}H${X(100)}` });
        for (let v = 0; v <= 100; v += 20) { S(svg, 'path', { class: 'bi-tk', d: `M${X(v)} ${y}v10` }); const tt = S(svg, 'text', { class: 'bi-tt', x: X(v), y: y + 32, 'text-anchor': 'middle' }); tt.textContent = v; }
        const tc = ALG.CUT[g];
        S(svg, 'path', { class: 'bi-true', d: `M${X(tc)} ${y - 92}V${y + 8}` });
        const tl2 = S(svg, 'text', { class: 'bi-tl', x: X(tc), y: y - 98, 'text-anchor': 'middle' }); tl2.textContent = `실제 기준 ${tc}`;
        G.dots = ALG.POOL[g].map((p) => S(svg, 'circle', { class: 'bi-pt y' + p.y, cx: X(p.v), cy: y - 14 - r() * 60, r: 7 }));
        G.cut = S(svg, 'path', { class: 'bi-cut' });
        G.ct = S(svg, 'text', { class: 'bi-ct', y: y + 62, 'text-anchor': 'middle' });
        return G;
      });
      S(svg, 'text', { class: 'bi-rs', x: X(100), y: RY[1] + 62 + 30, 'text-anchor': 'end' }).textContent = '검사 수치 →';
      c.rows[0].sub.textContent = '학습 데이터 120명';
      c.set = (n) => {
        n = D.clamp(Math.round(n), 0, 120); c.n = n; inp.value = n;
        const M = cache[n] || (cache[n] = ALG.biasRun(n));
        nEl.textContent = n; pcEl.textContent = Math.round((n / (120 + n)) * 100);
        c.rows[1].sub.textContent = `학습 데이터 ${n}명`;
        c.rows[1].dots.forEach((d, i) => { d.style.display = i < n ? '' : 'none'; });
        c.rows.forEach((G, g) => {
          const cut = D.clamp(M.cut(g), 0, 100), tc = ALG.CUT[g], y = G.y;
          G.cut.setAttribute('d', `M${X(cut)} ${y - 92}V${y + 14}`);
          G.ct.setAttribute('x', X(cut)); G.ct.textContent = `AI가 배운 기준 ${Math.round(cut)}`;
          const a = Math.min(cut, tc), b = Math.max(cut, tc);
          G.wr.setAttribute('x', X(a)); G.wr.setAttribute('width', X(b) - X(a));
          G.wt.setAttribute('x', (X(a) + X(b)) / 2); G.wt.textContent = X(b) - X(a) > 70 ? '오진 구간' : '';
        });
        const a0 = M.acc(0), a1 = M.acc(1);
        accs[0].textContent = Math.round(a0 * 100) + '%'; accs[1].textContent = Math.round(a1 * 100) + '%';
        msg.innerHTML = a1 < 0.9
          ? `고령 환자 데이터가 <b>${n}명</b>뿐이라, AI는 청장년의 기준(${Math.round(M.cut(0))} 언저리)을 고령 환자에게도 거의 그대로 씁니다. 수치 ${ALG.CUT[1]}~${Math.round(M.cut(1))} 사이의 고령 환자를 놓칩니다.`
          : `고령 환자 데이터가 <b>${n}명</b>으로 늘자, AI가 고령 환자만의 기준을 배웠습니다. 두 집단 모두 정확도가 올라갑니다.`;
      };
      inp.addEventListener('input', () => { c.stop(); c.set(+inp.value); });
      c.stop = () => { if (c.tw) c.tw.kill(); c.tw = null; };
      c.set(4);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bi-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.bi-ax, .bi-tk, .bi-tt, .bi-rl, .bi-rs, .bi-true, .bi-tl', svg), { opacity: 0, duration: 0.4, stagger: 0.005 }, 0.3)
        .from(c.rows.flatMap((G) => G.dots), { attr: { r: 0 }, duration: 0.25, stagger: { each: 0.004, from: 'random' } }, 0.5)
        .from([...c.rows.map((G) => G.cut), ...c.rows.map((G) => G.ct), ...c.rows.map((G) => G.wr)], { opacity: 0, duration: 0.5 }, 1.2)
        .from([$('.bi-ctl', el), $('.bi-acc', el), msg, $('.bi-src', el)], { y: 20, opacity: 0, stagger: 0.1, duration: 0.5 }, 1.0);
      const s1 = D.tl(); tap(s1, $('.bi-note', el), 0, { rotation: -4 }); hl(s1, $('.bi-note .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el, c) { c.stop(); c.set(4); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 15 책임 ═════════ */
  D.define('duty', {
    build(el) {
      swap(el, 0);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.du-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.du-dem', el), { y: 30, opacity: 0, duration: 0.6 }, 0.4)
        .from($$('.du-vs > *', el), { x: -40, opacity: 0, stagger: 0.2, duration: 0.5 }, 0.9);
      hl(tl, $('.du-dem .hl', el), 1.0);
      gsap.set([$('.du-flow', el), $('.du-ill', el), $('.du-amb', el)], { autoAlpha: 0 });
      const s1 = D.tl(); swapTo(s1, el, 1, 0);
      s1.to([$('.du-dem', el), $('.du-vs', el)], { autoAlpha: 0, duration: 0.3 }, 0)
        .to($('.du-flow', el), { autoAlpha: 1, duration: 0.01 }, 0.3)
        .from($$('.du-flow > *', el), { x: -40, opacity: 0, stagger: 0.12, duration: 0.45 }, 0.3)
        .to($('.du-ill', el), { autoAlpha: 1, duration: 0.6 }, 0.6)
        .from($('.du-ill', el), { y: 40, duration: 0.6 }, 0.6)
        .to($('.du-amb', el), { autoAlpha: 1, duration: 0.4 }, 1.1);
      hl(s1, $('.du-amb .hl', el), 1.4);
      const s2 = D.tl(); tap(s2, $('.du-q', el), 0, { rotation: -3 });
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { if (!atEnd) swap(el, 0); else swap(el, 1); },
  });

  /* ═════════ 16 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '구글의 Med-PaLM 2처럼, 수백만 건의 의학 문헌과 임상 데이터가 교과서가 됩니다. 다만 특정 연령대나 성별의 환자 데이터가 모자라지 않은지부터 살펴야겠죠.',
        '하베이처럼 수백만 건의 판례와 법령이 교과서가 됩니다. 단순 반복 업무에 쓰던 시간을 고부가가치 업무로 돌릴 수 있습니다.',
        '수십 년간 쌓인 설비 고장 기록과 센서 데이터가 있다면, 이상 징후를 미리 알려 주는 예측 정비가 가능해집니다.',
        '스타트업도 자기 분야에 최적화된 AI를 저렴하게 만들 수 있는 시대입니다. 교과서는 그대로 두고, 포스트잇 한 장(LoRA)부터 붙여 보면 어떨까요?',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 1.8 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.end-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i % 2 ? 5 : -5), opacity: 0, stagger: 0.1, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      s1.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.7);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
