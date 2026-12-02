/* 16장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const tabs = (tl, el) => { const t = $('.mg-tabs', el); if (t) tl.from($$('li', t), { y: -16, opacity: 0, stagger: 0.06, duration: 0.35 }, 0.15); };
  const hexRgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const tokRgb = (name) => D.color(name + '-rgb').split(/\s+/).map(Number);
  const won = (v) => (v >= 1e8 ? `${(v / 1e8).toFixed(v >= 1e10 ? 0 : 1)}억 원` : v >= 1e4 ? `${Math.round(v / 1e4).toLocaleString('ko-KR')}만 원` : `${Math.round(v).toLocaleString('ko-KR')}원`);

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch16_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  ALG.gauss = (r) => { let u = 0; while (u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };

  /* 06 점: 1조 8천억 ÷ (10억 × n) */
  ALG.GPT4 = 1.8e12; ALG.UNIT = 1e9;
  ALG.ratio = (n) => ALG.GPT4 / (ALG.UNIT * n);
  /** 점을 모서리부터 정사각형 껍질 순서로: 앞의 n개가 작은 덩어리를 이룬다 */
  ALG.shellOrder = (rows, cols) => {
    const a = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) a.push([r, c]);
    return a.sort((p, q) => Math.max(...p) - Math.max(...q) || p[0] - q[0] || p[1] - q[1]);
  };

  /* 08 지식 증류: 학생의 로짓 z 를 소프트맥스 교차 엔트로피의 경사(p − t)로 고친다 */
  ALG.CLS = ['고양이', '호랑이', '개', '자동차', '그 밖'];
  ALG.TEACH = (() => { const t = [0.95, 0.03, 0.01, 0.0001]; t.push(1 - t.reduce((a, b) => a + b, 0)); return t; })();
  ALG.HARD = [1, 0, 0, 0, 0];
  ALG.softmax = (z) => { const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0); return e.map((v) => v / s); };
  ALG.distStep = (z, t, lr = 3) => { const p = ALG.softmax(z); for (let i = 0; i < z.length; i++) z[i] -= lr * (p[i] - t[i]); return z; };
  /** 고양이(0번) 다음으로 닮은 것: 나머지 셋(호랑이·개·자동차) 중 가장 높은 것. 셋이 같으면 null(모른다) */
  ALG.runnerUp = (p) => {
    const c = [1, 2, 3].map((i) => [i, p[i]]).sort((a, b) => b[1] - a[1]);
    return Math.abs(c[0][1] - c[2][1]) <= 1e-9 * Math.max(1e-12, c[0][1]) + 1e-15 ? null : c[0][0];
  };

  /* 09 양자화 */
  ALG.f16 = (x) => { if (x === 0) return 0; const s = Math.sign(x), a = Math.abs(x), e = Math.floor(Math.log2(a)), m = a / 2 ** e; return s * (Math.round(m * 1024) / 1024) * 2 ** e; };
  /** bits: 32 → float32, 16 → float16, 8 이하 → −1~1 을 2^bits 칸으로 나눈 균일 양자화 */
  ALG.quant = (w, bits) => {
    if (bits >= 32) return Math.fround(w);
    if (bits === 16) return ALG.f16(w);
    const L = 2 ** bits, step = 2 / (L - 1), x = Math.max(-1, Math.min(1, w));
    return -1 + Math.round((x + 1) / step) * step;
  };
  ALG.W0 = Math.fround(0.7351928);
  ALG.weights = (seed = 16, n = 24) => { const r = ALG.rng(seed), a = [ALG.W0]; while (a.length < n) a.push(Math.max(-0.97, Math.min(0.97, ALG.gauss(r) * 0.42))); return a; };
  ALG.meanErr = (ws, bits) => ws.reduce((s, w) => s + Math.abs(ALG.quant(w, bits) - w), 0) / ws.length;
  ALG.sizeGB = (params, bits) => (params * bits) / 8 / 1e9;
  ALG.levels = (bits) => Math.min(256, 2 ** bits);
  ALG.posterize = (v, L) => (L >= 256 ? v : Math.round((Math.round((v / 255) * (L - 1)) / (L - 1)) * 255));

  /* 10 가지치기: 2 → H → H → 1 신경망, 점이 원(반지름 0.6) 안이면 1 */
  ALG.circleData = (seed, n) => {
    const r = ALG.rng(seed), pts = [];
    while (pts.length < n) { const x = r() * 2 - 1, y = r() * 2 - 1, d = Math.hypot(x, y); if (Math.abs(d - 0.6) < 0.05) continue; pts.push([x, y, d < 0.6 ? 1 : 0]); }
    return pts;
  };
  ALG.makeNet = (seed, H = 10) => {
    const r = ALG.rng(seed), u = (s) => ALG.gauss(r) * s;
    const N = { H, W1: [], b1: [], W2: [], b2: [], W3: [], b3: 0, ep: 0 };
    for (let j = 0; j < H; j++) { N.W1.push([u(1.2), u(1.2)]); N.b1.push(u(0.5)); }
    for (let k = 0; k < H; k++) { N.W2.push(Array.from({ length: H }, () => u(1 / Math.sqrt(H)))); N.b2.push(u(0.2)); }
    for (let k = 0; k < H; k++) N.W3.push(u(1 / Math.sqrt(H)));
    const zero = () => ({ W1: N.W1.map(() => [0, 0]), b1: N.b1.map(() => 0), W2: N.W2.map(() => Array(H).fill(0)), b2: N.b2.map(() => 0), W3: Array(H).fill(0), b3: 0 });
    N.V = zero(); N.zero = zero;
    return N;
  };
  const sig = (z) => 1 / (1 + Math.exp(-z));
  /** M: 연결마다 1(살림)/0(잘림) 마스크. 없으면 모두 살림 */
  ALG.fwd = (N, x, y, M) => {
    const H = N.H;
    const h1 = N.W1.map((w, j) => Math.tanh((M ? M.W1[j][0] : 1) * w[0] * x + (M ? M.W1[j][1] : 1) * w[1] * y + N.b1[j]));
    const h2 = N.W2.map((w, k) => { let z = N.b2[k]; for (let j = 0; j < H; j++) z += (M ? M.W2[k][j] : 1) * w[j] * h1[j]; return Math.tanh(z); });
    let z = N.b3; for (let k = 0; k < H; k++) z += (M ? M.W3[k] : 1) * N.W3[k] * h2[k];
    return { h1, h2, y: sig(z) };
  };
  /** 전체 배치 경사 하강(모멘텀 0.9) + 역전파, ep 번 */
  ALG.train = (N, data, ep, lr = 0.3) => {
    const H = N.H, mu = 0.9; let loss = 0;
    for (let e = 0; e < ep; e++) {
      const G = N.zero(); loss = 0;
      for (const [x, y, t] of data) {
        const { h1, h2, y: o } = ALG.fwd(N, x, y);
        loss += -(t * Math.log(o + 1e-9) + (1 - t) * Math.log(1 - o + 1e-9));
        const d3 = o - t; G.b3 += d3;
        const d2 = h2.map((h, k) => { G.W3[k] += d3 * h; return d3 * N.W3[k] * (1 - h * h); });
        for (let k = 0; k < H; k++) { G.b2[k] += d2[k]; for (let j = 0; j < H; j++) G.W2[k][j] += d2[k] * h1[j]; }
        for (let j = 0; j < H; j++) { let s = 0; for (let k = 0; k < H; k++) s += d2[k] * N.W2[k][j]; const d1 = s * (1 - h1[j] * h1[j]); G.b1[j] += d1; G.W1[j][0] += d1 * x; G.W1[j][1] += d1 * y; }
      }
      const n = data.length, V = N.V;
      const upd = (P, Gp, Vp) => { for (let i = 0; i < P.length; i++) { if (Array.isArray(P[i])) upd(P[i], Gp[i], Vp[i]); else { Vp[i] = mu * Vp[i] - (lr * Gp[i]) / n; P[i] += Vp[i]; } } };
      upd(N.W1, G.W1, V.W1); upd(N.b1, G.b1, V.b1); upd(N.W2, G.W2, V.W2); upd(N.b2, G.b2, V.b2); upd(N.W3, G.W3, V.W3);
      V.b3 = mu * V.b3 - (lr * G.b3) / n; N.b3 += V.b3; N.ep++;
    }
    return loss / data.length;
  };
  ALG.edges = (N) => {
    const E = [], H = N.H;
    for (let j = 0; j < H; j++) for (let i = 0; i < 2; i++) E.push({ L: 'W1', a: j, b: i, w: N.W1[j][i] });
    for (let k = 0; k < H; k++) for (let j = 0; j < H; j++) E.push({ L: 'W2', a: k, b: j, w: N.W2[k][j] });
    for (let k = 0; k < H; k++) E.push({ L: 'W3', a: k, b: -1, w: N.W3[k] });
    return E;
  };
  /** 자를 순서: mag = 가중치 절댓값이 작은 것부터, rand = 시드로 섞은 순서 */
  ALG.pruneOrder = (N, mode, seed = 1) => {
    const E = ALG.edges(N), idx = E.map((e, i) => i);
    if (mode === 'mag') return idx.sort((a, b) => Math.abs(E[a].w) - Math.abs(E[b].w));
    const r = ALG.rng(seed); return idx.map((i) => [i, r()]).sort((a, b) => a[1] - b[1]).map((p) => p[0]);
  };
  ALG.mask = (N, order, cut) => {
    const E = ALG.edges(N), H = N.H, M = { W1: N.W1.map(() => [1, 1]), W2: N.W2.map(() => Array(H).fill(1)), W3: Array(H).fill(1), off: new Set() };
    for (let q = 0; q < cut; q++) { const e = E[order[q]]; M.off.add(order[q]); if (e.L === 'W1') M.W1[e.a][e.b] = 0; else if (e.L === 'W2') M.W2[e.a][e.b] = 0; else M.W3[e.a] = 0; }
    return M;
  };
  ALG.acc = (N, data, M) => data.reduce((s, [x, y, t]) => s + ((ALG.fwd(N, x, y, M).y >= 0.5 ? 1 : 0) === t ? 1 : 0), 0) / data.length;

  /* 12 비용 */
  ALG.monthly = (emp, calls, price, days = 30) => emp * calls * days * price;
  /** m 개월째까지의 누적 비용. hike 이면 13개월째부터 호출 비용 두 배 */
  ALG.apiCum = (mon, m, hike) => (hike && m > 12 ? mon * 12 + mon * 2 * (m - 12) : mon * m);
  ALG.slmCum = (init, ops, m) => init + ops * m;
  /** 누적 비용이 처음 역전되는 시점(개월, 소수). 없으면 null */
  ALG.breakEven = (mon, init, ops, hike, until = 24) => {
    for (let m = 1; m <= until; m++) {
      const a0 = ALG.apiCum(mon, m - 1, hike), s0 = ALG.slmCum(init, ops, m - 1), a1 = ALG.apiCum(mon, m, hike), s1 = ALG.slmCum(init, ops, m);
      if (a1 >= s1) { const d0 = s0 - a0, d1 = s1 - a1; return m - 1 + d0 / (d0 - d1); }
    }
    return null;
  };

  /* 15 모델 붕괴: 앞 세대의 빈도만 보고 새로 뽑는다(+실제 데이터를 섞을 수 있다) */
  ALG.P = [0.26, 0.2, 0.16, 0.12, 0.1, 0.08, 0.05, 0.03];
  ALG.GEN0 = [10, 8, 6, 5, 4, 3, 2, 2];
  ALG.N = 40;
  ALG.pick = (r, p) => { let u = r(), s = 0; for (let i = 0; i < p.length; i++) { s += p[i]; if (u < s) return i; } return p.length - 1; };
  ALG.gen0 = () => ALG.GEN0.flatMap((n, k) => Array(n).fill(k)).map((k) => ({ k, real: true }));
  ALG.nextGen = (r, prev, mix) => {
    const f = Array(ALG.P.length).fill(0); prev.forEach((c) => f[c.k]++);
    const q = f.map((v) => v / prev.length), nReal = Math.round(ALG.N * mix), out = [];
    for (let i = 0; i < ALG.N; i++) out.push(i < nReal ? { k: ALG.pick(r, ALG.P), real: true } : { k: ALG.pick(r, q), real: false });
    return out.sort((a, b) => a.k - b.k || (a.real === b.real ? 0 : a.real ? 1 : -1));
  };
  ALG.kinds = (g) => new Set(g.map((c) => c.k)).size;
  ALG.top = (g) => { const f = Array(ALG.P.length).fill(0); g.forEach((c) => f[c.k]++); return Math.max(...f) / g.length; };
  D.ch16 = ALG;

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el, c) {
      const svg = $('.cv-scale svg', el), PV = [280, 96], R = 200;
      S(svg, 'path', { class: 'sc-base', d: 'M280 96L244 236H316ZM196 236H364V252H196Z' });
      c.beam = S(svg, 'line', { class: 'sc-beam', x1: 80, y1: 96, x2: 480, y2: 96 });
      S(svg, 'circle', { class: 'sc-base', cx: 280, cy: 96, r: 10 });
      const pan = (big) => {
        const g = S(svg, 'g');
        S(g, 'path', { class: 'sc-str', d: 'M0 0L-62 70M0 0L62 70' });
        S(g, 'path', { class: 'sc-pan', d: 'M-74 70Q0 92 74 70' });
        if (big) { S(g, 'rect', { class: 'sc-big', x: -66, y: -24, width: 132, height: 96, rx: 6 }); S(g, 'text', { class: 'sc-t', x: 0, y: 34, 'text-anchor': 'middle' }).textContent = 'LLM'; }
        else { S(g, 'rect', { class: 'sc-sm', x: -24, y: 40, width: 48, height: 32, rx: 4 }); S(g, 'text', { class: 'sc-t w', x: 0, y: 62, 'text-anchor': 'middle' }).textContent = 'SLM'; }
        return g;
      };
      c.gL = pan(true); c.gR = pan(false);
      c.wts = ['비용', '보안', '통제'].map((t, i) => {
        const g = S(c.gR, 'g', { class: 'sc-wt', opacity: 0 });
        S(g, 'rect', { x: -40, y: -17, width: 80, height: 34, rx: 4 }); S(g, 'text', { x: 0, y: 7, 'text-anchor': 'middle' }).textContent = t;
        return { g, f: 0, y: [20, -16, -52][i] };
      });
      c.hint = S(svg, 'text', { class: 'sc-hint', x: 280, y: 18, 'text-anchor': 'middle' }); c.hint.textContent = '';
      c.PV = PV; c.R = R; c.a = -0.16;
      c.place = () => {
        const ca = Math.cos(c.a), sa = Math.sin(c.a);
        const L = [PV[0] - R * ca, PV[1] - R * sa], Rr = [PV[0] + R * ca, PV[1] + R * sa];
        c.beam.setAttribute('x1', L[0]); c.beam.setAttribute('y1', L[1]); c.beam.setAttribute('x2', Rr[0]); c.beam.setAttribute('y2', Rr[1]);
        c.gL.setAttribute('transform', `translate(${L[0]} ${L[1]})`); c.gR.setAttribute('transform', `translate(${Rr[0]} ${Rr[1]})`);
        c.wts.forEach((w) => { w.g.setAttribute('transform', `translate(0 ${w.y - (1 - w.f) * 90})`); w.g.setAttribute('opacity', w.f.toFixed(3)); });
      };
      c.place();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 0% 100%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.12, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.3 }), 0.5);
      pen(tl, $('.cv-ring path', el), 1.7, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.1)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 1.9)
        .from($('.cv-scale', el), { y: 30, opacity: 0, duration: 0.6 }, 2.3)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.6);
      tap(tl, $('.cv-note', el), 2.9);
      return [tl];
    },
    live(el, c) {
      const img = $('.cv-print img', el), box = $('.cv-scale', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      let last = performance.now(), on = 0, entered = performance.now(), va = 0;
      c.a = -0.16; c.wts.forEach((w) => { w.f = 0; }); c.place();
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
        qx((D.pointer.x - 960) * -0.015); qy((D.pointer.y - 540) * -0.015);
        const p = D.pointer, over = p.x > 100 && p.x < 640 && p.y > 590 && p.y < 850 && now - p.moved < 4000;
        // 손대지 않으면 저절로 한 번 시연한다
        const demo = !over && now - p.moved > 2500 && ((now - entered) / 1000) % 9 > 4.5 && now - entered > 3800;
        on = D.clamp(on + (over || demo ? dt * 2.6 : -dt * 2.2), 0, 3);
        c.wts.forEach((w, i) => { const tgt = D.clamp(on - i, 0, 1); w.f += (tgt - w.f) * Math.min(1, dt * 10); });
        const weight = c.wts.reduce((s, w) => s + w.f, 0);
        const ta = -0.16 + weight * 0.11;
        va += (ta - c.a) * dt * 28; va *= Math.pow(0.02, dt); c.a += va * dt;
        c.hint.textContent = weight > 2.5 ? '세 가지를 더하면 — 작아서 더 강하다!' : weight < 0.05 ? '무게만 보면 큰 쪽이 이기지만…' : '';
        c.place();
      };
      box.addEventListener('click', () => { D.pointer.moved = performance.now(); });
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 02 전기 먹는 하마 ═════════ */
  D.define('hippo', {
    build(el, c) {
      const chips = $('.hp-chips', el);
      chips.innerHTML = Array.from({ length: 72 }, () => '<i></i>').join('');
      c.chips = $$('i', chips);
      const q = $('.hp-q', el), qt = $('.hp-qt', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.hp-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.hp-sigh', el), { y: 20, opacity: 0, duration: 0.5 }, 0.5)
        .from($('.hp-ill', el), { x: -120, rotation: -3, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3);
      tap(tl, $('.a1', el), 0.9);
      tl.from(c.chips, { scale: 0, opacity: 0, stagger: { each: 0.012, from: 'start' }, duration: 0.25, ease: 'back.out(3)' }, 1.1);
      hl(tl, $('.a1 .hl', el), 1.3);
      tap(tl, $('.a2', el), 1.6);
      pen(tl, $('.hp-city path', el), 1.8, { duration: 0.9 });
      tap(tl, $('.a3', el), 2.3, { rotation: 4 });
      hl(tl, $('.a3 .hl', el), 2.7);
      pen(tl, $$('.hp-lead path', el), 1.0, { duration: 0.6, stagger: 0.5 });
      $$('.hp-city path', el).forEach((p) => p.setAttribute('pathLength', 1));
      gsap.set($('.hp-city path', el), { strokeDasharray: '1 2' });
      const s1 = D.tl();
      s1.to($$('.hp-a', el), { autoAlpha: 0, x: 60, stagger: 0.06, duration: 0.35, ease: 'power2.in' }, 0)
        .to($('.hp-lead', el), { opacity: 0, duration: 0.3 }, 0)
        .fromTo(q, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, 0.35)
        .add(D.typed(qt, { dur: 1.6 }), 0.4)
        .from($('.hp-q small', el), { opacity: 0, y: 10, duration: 0.4 }, 1.9)
        .to($('.hp-ill', el), { scale: 1.04, transformOrigin: '30% 60%', duration: 1.2, ease: 'power2.out' }, 0.3);
      return [tl, s1];
    },
    live(el, c) {
      const id = setInterval(() => {
        const k = (Math.random() * c.chips.length) | 0, ch = c.chips[k];
        ch.style.background = D.color('red');
        setTimeout(() => { ch.style.background = ''; }, 260);
      }, 90);
      return () => { clearInterval(id); c.chips.forEach((ch) => { ch.style.background = ''; }); };
    },
  });

  /* ═════════ 03 작은 버전이 아니다 ═════════ */
  D.define('small', {
    build(el) {
      const ok = $('.sm-f .ok', el); ok.setAttribute('pathLength', 1);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sm-lw', el), { y: 40, opacity: 0, duration: 0.6 }, 0.2)
        .from($('.sm-rest', el), { y: 40, opacity: 0, duration: 0.6 }, 0.35);
      pen(tl, $('.sm-strike path', el), 1.0, { duration: 0.5, ease: 'power2.in' });
      tl.to($('.sm-lw', el), { opacity: 0.28, duration: 0.3 }, 1.4)
        .from($('.sm-s', el), { scale: 0.2, opacity: 0, rotation: -20, duration: 0.5, ease: 'back.out(2.4)' }, 1.45)
        .from($('.sm-a', el), { opacity: 0, x: -40, duration: 0.5 }, 1.9);
      pen(tl, $('.sm-arr path', el), 2.1, { duration: 0.5 });
      tl.from($('.sm-b', el), { scale: 0.5, opacity: 0, duration: 0.5, ease: 'back.out(2.6)' }, 2.4)
        .from($('.sm-ab small', el), { opacity: 0, duration: 0.5 }, 2.7);
      const s1 = D.tl();
      tap(s1, $('.sm-f.f1', el), 0);
      s1.from($('.sm-f.f1 .copy', el), { x: -120, y: -60, scale: 2.4, transformOrigin: '50% 50%', opacity: 0, duration: 0.6 }, 0.2)
        .from($('.sm-f.f1 .no', el), { opacity: 0, scale: 0.4, transformOrigin: '290px 80px', duration: 0.35, ease: 'back.out(3)' }, 0.8);
      tap(s1, $('.sm-f.f2', el), 0.5);
      s1.from($('.sm-f.f2 .fit', el), { y: -120, opacity: 0, duration: 0.6, ease: 'bounce.out' }, 0.7);
      pen(s1, ok, 1.2, { duration: 0.5 });
      s1.from($('.sm-say', el), { y: 30, opacity: 0, duration: 0.6 }, 0.4);
      hl(s1, $('.sm-say .hl', el), 1.1, { duration: 0.9 });
      return [tl, s1];
    },
  });

  /* ═════════ 04 도서관과 족보 ═════════ */
  D.define('books', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bk-lib', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.bk-lib img', el), { scale: 1.1, duration: 2, ease: 'power2.out' }, 0.1);
      tap(tl, $('.bk-tag', el), 1.0, { rotation: -6 });
      tl.from($('.bk-vs', el), { scale: 0, opacity: 0, rotation: -40, duration: 0.5, ease: 'back.out(2.5)' }, 1.5);
      const s1 = D.tl();
      s1.from($('.bk-card', el), { x: 320, rotation: 14, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0)
        .to($('.bk-lib', el), { opacity: 0.55, duration: 0.6 }, 0.1);
      hl(s1, $$('.bk-card .hl', el), 0.7, { stagger: 0.3 });
      s1.from($('.bk-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.2);
      return [tl, s1];
    },
    live(el) {
      const img = $('.bk-lib img', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1.2, ease: 'power3' });
      const tick = () => qx((D.pointer.x - 960) * -0.012);
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 05 데이터 식단 ═════════ */
  const DIET_SAY = {
    llm: '<b>LLM</b>은 인터넷에 존재하는 방대한 데이터를 — 잘 쓴 글도, 엉터리 블로그 글도, 인간의 실수도 모두 포함해서 — <span class="hl">통째로 삼키듯이</span> 학습합니다.',
    slm: '<b>SLM</b>은 처음부터 학습 데이터의 양보다 <span class="hl">질에 집착</span>합니다. 특정 목적에 맞는 핵심 데이터만을 정제하여 학습시킵니다.',
    syn: '<b>합성 데이터</b> — LLM이 생성한 고품질 답변을 역으로 학습 데이터로. 일타강사가 수십 년치 기출문제를 분석해 <span class="hl">‘이것만 알면 된다’는 핵심 문항</span>을 직접 만들어 주는 것과 같습니다.',
  };
  D.define('diet', {
    build(el, c) {
      const svg = $('.dt-svg', el), say = $('.dt-say', el), nB = $('.dt-tally .n', el), qB = $('.dt-tally .q', el);
      const src = S(svg, 'g', { class: 'dv-src' });
      S(src, 'rect', { x: 40, y: 8, width: 620, height: 64, rx: 10 });
      S(src, 'text', { x: 350, y: 48, 'text-anchor': 'middle' }).textContent = '인터넷의 방대한 데이터';
      const gL = S(svg, 'g', { class: 'dv-llm' }), gS = S(svg, 'g', { class: 'dv-slm' }), gT = S(svg, 'g', { class: 'dv-tch' });
      S(gL, 'path', { class: 'dv-fun', d: 'M40 300L250 470V520M660 300L450 470V520' });
      S(gL, 'path', { class: 'dv-pot', d: 'M130 520H570L540 740H160Z' });
      S(gL, 'text', { class: 'dv-lb', x: 350, y: 650, 'text-anchor': 'middle' }).textContent = 'LLM';
      S(gS, 'path', { class: 'dv-sieve', d: 'M40 330H660' });
      S(gS, 'text', { class: 'dv-lb sm', x: 40, y: 316 }).textContent = '거름망';
      S(gS, 'path', { class: 'dv-fun', d: 'M40 350L300 520V560M660 350L400 520V560' });
      S(gS, 'rect', { class: 'dv-nb', x: 270, y: 566, width: 160, height: 176, rx: 6 });
      for (let k = 0; k < 5; k++) S(gS, 'path', { class: 'dv-nbl', d: `M292 ${640 + k * 20}H408` });
      S(gS, 'text', { class: 'dv-lb', x: 350, y: 616, 'text-anchor': 'middle' }).textContent = 'SLM';
      S(gS, 'rect', { class: 'dv-bin', x: 690, y: 560, width: 190, height: 180, rx: 8 });
      S(gS, 'text', { class: 'dv-binx', x: 785, y: 590, 'text-anchor': 'middle' }).textContent = '걸러 낸 것';
      S(gT, 'rect', { x: 690, y: 110, width: 190, height: 110, rx: 8 });
      S(gT, 'text', { x: 785, y: 158, 'text-anchor': 'middle' }).textContent = '교사 LLM';
      S(gT, 'text', { class: 'sm', x: 785, y: 190, 'text-anchor': 'middle' }).textContent = '고품질 답변 생성';
      const layer = S(svg, 'g');
      const mk = (type) => {
        const g = S(layer, 'g', { class: 'dv-it ' + type, opacity: 0 });
        S(g, 'rect', { x: -38, y: -27, width: 76, height: 54, rx: 5 });
        if (type === 'b') S(g, 'path', { d: 'M-26 -8q6.5 -8 13 0t13 0t13 0t13 0M-26 10q6.5 -8 13 0t13 0t13 0' });
        else S(g, 'path', { d: 'M-26 -12H26M-26 0H26M-26 12H10' });
        if (type === 'e') S(g, 'path', { class: 'x', d: 'M-28 18L28 -16' });
        return { g, type, alive: false };
      };
      c.pool = []; ['g', 'b', 'e', 's'].forEach((t) => { for (let k = 0; k < 14; k++) c.pool.push(mk(t)); });
      c.setMode = (m, anim = true) => {
        c.mode = m; c.n = 0; c.good = 0;
        $$('.dm', el).forEach((b) => b.classList.toggle('on', b.dataset.m === m || (m === 'syn' && b.dataset.m === 'slm')));
        const d = anim ? 0.4 : 0;
        gsap.to(gL, { opacity: m === 'llm' ? 1 : 0, duration: d }); gsap.to(gS, { opacity: m === 'llm' ? 0 : 1, duration: d });
        gsap.to(gT, { opacity: m === 'syn' ? 1 : 0, duration: d });
        say.innerHTML = DIET_SAY[m]; nB.textContent = '0'; qB.textContent = '—';
        if (anim) gsap.fromTo($('.hl', say), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7, delay: 0.1 });
        c.pool.forEach((p) => { p.alive = false; p.g.setAttribute('opacity', 0); });
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.dm'); if (b) { D.sfx('flip'); c.setMode(b.dataset.m); } });
      c.count = (good) => { c.n++; if (good) c.good++; nB.textContent = c.n; qB.textContent = Math.round((c.good / c.n) * 100); };
      c.setMode('llm', false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.dt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.dm', el), { y: 40, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 0.4)
        .from(say, { opacity: 0, y: 20, duration: 0.5 }, 0.6)
        .from(svg, { opacity: 0, scale: 0.96, transformOrigin: '50% 50%', duration: 0.6 }, 0.3)
        .from([$('.dt-tally', el), $('.dt-leg', el), $('.dt-src', el)], { opacity: 0, y: 16, stagger: 0.1, duration: 0.45 }, 1.0);
      hl(tl, $('.dt-say .hl', el), 1.1);
      return [tl];
    },
    enter(el, c) { c.setMode('llm', false); },
    live(el, c) {
      let last = performance.now(), spawn = 0.6, sspawn = 0.3; const r = ALG.rng(16);
      const W = { g: 0.35, b: 0.4, e: 0.25 };
      const take = (type) => c.pool.find((p) => !p.alive && p.type === type);
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
        spawn -= dt; sspawn -= dt;
        if (spawn <= 0) {
          spawn = 0.13 + r() * 0.09;
          const u = r(), type = u < W.g ? 'g' : u < W.g + W.b ? 'b' : 'e', p = take(type);
          if (p) Object.assign(p, { alive: true, x: 80 + r() * 540, y: 50, vx: 0, vy: 250 + r() * 90, rot: (r() - 0.5) * 30, st: 'fall', life: 0 });
        }
        if (c.mode === 'syn' && sspawn <= 0) {
          sspawn = 0.32; const p = take('s');
          if (p) { const T = 1.0, g = 560; Object.assign(p, { alive: true, x: 760, y: 220, vx: (350 - 760) / T, vy: (600 - 220 - 0.5 * g * T * T) / T, rot: 0, st: 'arc', life: 0, grav: g }); }
        }
        c.pool.forEach((p) => {
          if (!p.alive) return;
          p.life += dt;
          const bad = p.type === 'b' || p.type === 'e';
          if (p.st === 'fall') {
            p.y += p.vy * dt;
            if (c.mode === 'llm') { if (p.y > 300) p.x += (350 - p.x) * Math.min(1, dt * 3.2); if (p.y > 560) { p.st = 'in'; c.count(p.type === 'g'); } }
            else if (p.y >= 318 && bad) { p.st = 'rej'; p.vx = 300 + r() * 120; p.vy = -260; D.sfx('tick'); }
            else if (p.y > 330) { p.x += (350 - p.x) * Math.min(1, dt * 3.6); if (p.y > 600) { p.st = 'in'; c.count(true); } }
          } else if (p.st === 'rej') {
            p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += 240 * dt;
            if (p.x > 740) p.vx *= 0.9;
            if (p.y > 680) { p.st = 'gone'; p.life = 0; }
          } else if (p.st === 'arc') {
            p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot -= 120 * dt;
            if (p.y > 600) { p.st = 'in'; c.count(true); }
          }
          let op = 1, sc = 1;
          if (p.st === 'in') { p.y += 140 * dt; sc = Math.max(0, 1 - (p.life - 0) * 0); op = Math.max(0, op - 0); p.fade = (p.fade || 0) + dt * 4; op = Math.max(0, 1 - p.fade); sc = 1 - p.fade * 0.5; if (op <= 0) { p.alive = false; p.fade = 0; } }
          if (p.st === 'gone') { p.fade = (p.fade || 0) + dt * 2; op = Math.max(0, 1 - p.fade); if (op <= 0) { p.alive = false; p.fade = 0; } }
          p.g.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(1)}) scale(${sc.toFixed(3)})`);
          p.g.setAttribute('opacity', p.alive ? op.toFixed(2) : 0);
        });
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.pool.forEach((p) => { p.alive = false; p.fade = 0; p.g.setAttribute('opacity', 0); }); };
    },
  });

  /* ═════════ 06 점 1,800개 ═════════ */
  D.define('dots', {
    build(el, c) {
      const svg = $('.ds-grid', el), ROWS = 30, COLS = 60, P = 18;
      const order = ALG.shellOrder(ROWS, COLS);
      c.dots = order.map(([r, cc]) => S(svg, 'circle', { class: 'ds-d', cx: 9 + cc * P, cy: 9 + r * P, r: 6.2 }));
      c.byGrid = []; order.forEach(([r, cc], i) => { c.byGrid[r * COLS + cc] = c.dots[i]; });
      c.ring = S(svg, 'rect', { class: 'ds-ring', rx: 8, pathLength: 1, x: -10, y: -10, width: 0, height: 0 });
      const ratioB = $('.ds-ratio b', el), ratioS = $('.ds-ratio small', el), cap = $('.ds-cap b', el);
      c.cap = cap;
      c.pick = (n, anim = true) => {
        c.n = n;
        $$('.dc', el).forEach((b) => b.classList.toggle('on', +b.dataset.n === n));
        svg.classList.add('pick');
        c.dots.forEach((d, i) => d.classList.toggle('slm', i < n));
        let mr = 0, mc = 0; order.slice(0, n).forEach(([r, cc]) => { mr = Math.max(mr, r); mc = Math.max(mc, cc); });
        gsap.set(c.ring, { attr: { x: -2, y: -2, width: (mc + 1) * P + 4, height: (mr + 1) * P + 4 } });
        if (anim) gsap.fromTo(c.ring, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.5, ease: 'power2.out' });
        const v = ALG.ratio(n);
        if (c.rt) c.rt.kill();
        c.rt = anim ? D.count(ratioB, 1800, v, 0.8, (x) => Math.round(x).toLocaleString('ko-KR')) : null;
        if (!anim) ratioB.textContent = Math.round(v).toLocaleString('ko-KR');
        const nm = { 1: '10억', 7: '70억', 13: '130억' }[n];
        ratioS.textContent = `1조 8천억 ÷ ${nm} ${n === 1 ? '=' : '≈'} ${Math.round(v).toLocaleString('ko-KR')} · 단순 계산`;
        if (anim) D.sfx('flip');
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.dc'); if (b) c.pick(+b.dataset.n); });
      const o = { v: 0 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ds-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.ds-lab p', el), { x: -40, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.4)
        .from(c.byGrid, { opacity: 0, scale: 0, transformOrigin: '50% 50%', duration: 0.2, stagger: { grid: [ROWS, COLS], from: 'start', amount: 1.5 } }, 0.5)
        .fromTo(o, { v: 0 }, { v: 1800, duration: 1.6, ease: 'none', onUpdate() { cap.textContent = Math.round(o.v).toLocaleString('ko-KR'); } }, 0.5)
        .from($$('.dc', el), { y: 30, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 1.0)
        .from($('.ds-ratio', el), { opacity: 0, x: -30, duration: 0.5 }, 1.3)
        .from($('.ds-cap', el), { opacity: 0, duration: 0.4 }, 0.5);
      const s1 = D.tl();
      s1.from($('.ds-msg', el), { y: 30, opacity: 0, duration: 0.6 }, 0);
      hl(s1, $('.ds-msg .hl', el), 0.5);
      return [tl, s1];
    },
    enter(el, c) { c.pick(1, false); },
  });

  /* ═════════ 07 막걸리를 소주로 ═════════ */
  D.define('still', {
    build(el, c) {
      const svg = $('.st-drops', el);
      c.drops = Array.from({ length: 3 }, () => S(svg, 'path', { class: 'st-dp', d: 'M0 -9C4 -3 6 1 6 4A6 6 0 0 1 -6 4C-6 1 -4 -3 0 -9Z', opacity: 0 }));
      c.bubs = Array.from({ length: 7 }, () => S(svg, 'circle', { class: 'st-bub', r: 6, cx: -20, cy: -20, opacity: 0 }));
      const tl = D.tl(); kick(tl, el); tabs(tl, el);
      tl.from($('.st-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.st-def', el), { y: 20, opacity: 0, duration: 0.5 }, 0.5)
        .from($('.st-ill', el), { y: 60, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3);
      tap(tl, $$('.st-lb', el), 1.0, { stagger: 0.35 });
      const s1 = D.tl();
      tap(s1, $('.sp.t', el), 0); pen(s1, $('.sp-ar.a1 path', el), 0.3, { duration: 0.4 });
      tap(s1, $('.sp.d', el), 0.55); pen(s1, $('.sp-ar.a2 path', el), 0.85, { duration: 0.4 });
      tap(s1, $('.sp.s', el), 1.1);
      s1.from($('.st-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.4);
      return [tl, s1];
    },
    live(el, c) {
      const tws = [];
      c.drops.forEach((d, i) => tws.push(gsap.fromTo(d, { attr: { transform: 'translate(1294 470) scale(.4)' }, opacity: 1 },
        { attr: { transform: 'translate(1294 600) scale(1)' }, opacity: 0.2, duration: 0.9, ease: 'power2.in', repeat: -1, delay: 1.2 + i * 0.3, repeatDelay: 0 })));
      c.bubs.forEach((b, i) => {
        const x = 590 + ((i * 37) % 210);
        tws.push(gsap.fromTo(b, { attr: { cx: x, cy: 438, r: 3 }, opacity: 0.9 }, { attr: { cy: 392, r: 8 }, opacity: 0, duration: 1.2 + (i % 3) * 0.3, repeat: -1, delay: 0.8 + i * 0.22, ease: 'sine.out' }));
      });
      return () => { tws.forEach((t) => t.kill()); gsap.set([...c.drops, ...c.bubs], { opacity: 0 }); };
    },
  });

  /* ═════════ 08 정답 하나 vs. 확률표 ═════════ */
  const pct = (p) => { const v = p * 100; return v >= 9.95 ? v.toFixed(0) + '%' : v >= 0.995 ? v.toFixed(1) + '%' : v >= 0.00995 ? v.toFixed(2) + '%' : v.toPrecision(2) + '%'; };
  const logW = (p) => D.clamp((Math.log10(Math.max(p, 1e-9)) + 5) / 5, 0, 1);
  D.define('soft', {
    build(el, c) {
      const mkBars = (ol) => { ol.innerHTML = ALG.CLS.map((n, i) => `<li class="${i === 4 ? 'etc' : ''}"><span>${n}</span><u><s></s></u><b>0%</b></li>`).join(''); return { s: $$('s', ol), b: $$('b', ol) }; };
      const [tB, aB, bB] = $$('.sf-bars', el).map(mkBars);
      const draw = (bars, p) => p.forEach((v, i) => { bars.s[i].style.width = (logW(v) * 100).toFixed(2) + '%'; bars.b[i].textContent = pct(v); });
      draw(tB, ALG.TEACH);
      const ansA = $('.sf-s.a .sf-ans', el), ansB = $('.sf-s.b .sf-ans', el), ep = $('.sf-ep b', el), runB = $('[data-act=run]', el);
      c.paint = () => {
        const pa = ALG.softmax(c.za), pb = ALG.softmax(c.zb);
        draw(aB, pa); draw(bB, pb); ep.textContent = c.ep.toLocaleString('ko-KR');
        if (!c.ep) { ansA.innerHTML = '아직 아무것도 모릅니다 — 다섯 칸 모두 20%.'; ansB.innerHTML = '아직 아무것도 모릅니다 — 다섯 칸 모두 20%.'; return; }
        const say = (p) => { const k = ALG.runnerUp(p); return k === null ? `고양이 다음으로 닮은 것은? → <b>모른다.</b> 호랑이·개·자동차가 모두 ${pct(p[1])}로 똑같다.` : `고양이 다음으로 닮은 것은? → <b>${ALG.CLS[k]}</b>(${pct(p[k])}). 개(${pct(p[2])})보다 가깝고, 자동차(${pct(p[3])})와는 전혀 다르다.`; };
        ansA.innerHTML = say(pa); ansB.innerHTML = say(pb);
      };
      c.reset = () => { c.run = false; c.ep = 0; c.za = [0, 0, 0, 0, 0]; c.zb = [0, 0, 0, 0, 0]; runB.disabled = false; runB.textContent = '▶ 증류하기'; c.paint(); };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.sf-ctl [data-act]'); if (!b) return;
        if (b.dataset.act === 'run') { if (c.ep >= 4000) c.reset(); c.run = true; runB.disabled = true; D.sfx('key'); }
        else { c.reset(); D.sfx('flip'); }
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sf-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sf-por', el), { scale: 0.7, rotation: -6, opacity: 0, duration: 0.6, clearProps: 'transform', ease: 'back.out(2)' }, 0.4)
        .from($('.sf-who', el), { x: -30, opacity: 0, duration: 0.5 }, 0.6)
        .from($('.sf-t', el), { y: 30, opacity: 0, duration: 0.5 }, 0.5)
        .from(tB.s, { width: 0, stagger: 0.08, duration: 0.5, ease: 'power2.out' }, 0.8)
        .from($('.sf-ctl', el), { x: 40, opacity: 0, duration: 0.5 }, 0.9)
        .from($$('.sf-s', el), { y: 40, opacity: 0, stagger: 0.12, duration: 0.5 }, 1.0)
        .from($('.sf-note', el), { opacity: 0, duration: 0.5 }, 1.4);
      const s1 = D.tl(); tap(s1, $('.sf-hid', el), 0, { rotation: -5 }); hl(s1, $('.sf-hid .hl', el), 0.4, { duration: 1.0 });
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.run = false; },
    live(el, c) {
      const tick = () => {
        if (!c.run) return;
        const per = c.ep < 60 ? 2 : c.ep < 400 ? 12 : 60;
        for (let k = 0; k < per && c.ep < 4000; k++) { ALG.distStep(c.za, ALG.HARD); ALG.distStep(c.zb, ALG.TEACH); c.ep++; }
        c.paint();
        if (c.ep >= 4000) { c.run = false; const b = $('[data-act=run]', el); b.disabled = false; b.textContent = '▶ 다시 증류'; D.sfx('bell'); }
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 09 양자화 ═════════ */
  const QX0 = 70, QX1 = 1630, qx = (v) => QX0 + ((v + 1) / 2) * (QX1 - QX0), QY = 150;
  const fmtQ = (v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(7);
  D.define('quant', {
    build(el, c) {
      const svg = $('.qt-line', el);
      c.ws = ALG.weights(16, 24);
      const ticks = S(svg, 'g');
      S(svg, 'line', { class: 'ql-ax', x1: QX0 - 20, y1: QY, x2: QX1 + 20, y2: QY });
      [-1, -0.5, 0, 0.5, 1].forEach((v) => { S(svg, 'line', { class: 'ql-tk big', x1: qx(v), y1: QY - 14, x2: qx(v), y2: QY + 14 }); S(svg, 'text', { class: 'ql-tx', x: qx(v), y: QY + 46, 'text-anchor': 'middle' }).textContent = v === 0 ? '0' : (v < 0 ? '−' : '') + Math.abs(v); });
      c.lv = S(svg, 'text', { class: 'ql-lv', x: QX1 + 20, y: 30, 'text-anchor': 'end' });
      c.ticks = ticks;
      c.pts = c.ws.map((w, i) => ({
        gh: S(svg, 'circle', { class: 'ql-gh', cx: qx(w), cy: QY - 70 - (i % 3) * 18, r: 8 }),
        st: S(svg, 'line', { class: 'ql-st', x1: qx(w), y1: QY - 70 - (i % 3) * 18, x2: qx(w), y2: QY }),
        d: S(svg, 'circle', { class: 'ql-d' + (i ? '' : ' sel'), cx: qx(w), cy: QY, r: i ? 9 : 12 }),
        w, gy: QY - 70 - (i % 3) * 18,
      }));
      const v0 = $('.qt-one .v0', el), v1 = $('.qt-one .v1', el), err = $('.qt-err b', el), bar = $('.qt-bar i', el), barB = $('.qt-bar b', el), frac = $('.qt-frac .mono', el);
      v0.textContent = fmtQ(ALG.W0);
      const cv = $('.qt-pic canvas', el), ctx = cv.getContext('2d');
      c.src = null;
      const img = new Image();
      img.onload = () => { const o = document.createElement('canvas'); o.width = 240; o.height = 160; const x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 240, 160); x.drawImage(img, 0, 0, 240, 160); try { c.src = x.getImageData(0, 0, 240, 160); } catch (e) { c.src = null; } c.pic(); };
      img.src = 'img/notebook.webp';
      c.pic = () => {
        if (!c.src) return;
        const L = ALG.levels(c.bits), out = ctx.createImageData(240, 160), a = c.src.data, b = out.data;
        for (let k = 0; k < a.length; k += 4) { b[k] = ALG.posterize(a[k], L); b[k + 1] = ALG.posterize(a[k + 1], L); b[k + 2] = ALG.posterize(a[k + 2], L); b[k + 3] = 255; }
        ctx.putImageData(out, 0, 0);
      };
      c.set = (bits, anim = true) => {
        c.bits = bits;
        $$('.qb', el).forEach((b) => b.classList.toggle('on', +b.dataset.b === bits));
        while (ticks.firstChild) ticks.firstChild.remove();
        if (bits <= 8) {
          const L = 2 ** bits;
          for (let k = 0; k < L; k++) { const v = -1 + (k * 2) / (L - 1); S(ticks, 'line', { class: 'ql-tk', x1: qx(v), y1: QY - (bits <= 4 ? 22 : 9), x2: qx(v), y2: QY + (bits <= 4 ? 22 : 9) }); }
          c.lv.textContent = `칸 ${L.toLocaleString('ko-KR')}개 (2^${bits})`;
        } else c.lv.textContent = bits === 32 ? '칸이 너무 촘촘해 연속처럼 보입니다' : '부동소수점 · 유효 숫자 약 3자리까지';
        c.pts.forEach((p) => {
          const q = ALG.quant(p.w, bits);
          gsap.to(p.d, { attr: { cx: qx(q) }, duration: anim ? 0.5 : 0, ease: 'back.out(1.6)' });
          gsap.to(p.st, { attr: { x2: qx(q) }, duration: anim ? 0.5 : 0, ease: 'back.out(1.6)' });
        });
        v1.textContent = fmtQ(ALG.quant(ALG.W0, bits));
        const e = ALG.meanErr(c.ws, bits);
        err.textContent = e === 0 ? '0' : e < 1e-6 ? e.toExponential(1) : e.toFixed(e < 0.001 ? 6 : 4);
        const gb = ALG.sizeGB(7e9, bits);
        gsap.to(bar, { width: (gb / 28) * 100 + '%', duration: anim ? 0.6 : 0, ease: 'power3.out' });
        barB.textContent = (gb % 1 ? gb.toFixed(2).replace(/0$/, '') : gb) + ' GB';
        const fr = (k) => (k === 1 ? '1' : k > 1 ? k + '배' : '1/' + 1 / k);
        frac.innerHTML = `32비트의 <b>${fr(bits / 32)}</b>${bits < 16 ? `<small> · 16비트의 ${fr(bits / 16)}</small>` : ''}`;
        c.pic();
        if (anim) D.sfx('tick');
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.qb'); if (b) c.set(+b.dataset.b); });
      c.set(32, false);
      const tl = D.tl(); kick(tl, el); tabs(tl, el);
      tl.from($('.qt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.qt-def', el), { y: 30, opacity: 0, duration: 0.6 }, 0.4)
        .from($$('.qb', el), { y: 30, opacity: 0, stagger: 0.06, duration: 0.4, clearProps: 'transform,opacity' }, 0.6)
        .from(svg, { opacity: 0, duration: 0.5 }, 0.7)
        .from(c.pts.map((p) => p.d), { attr: { r: 0 }, stagger: 0.03, duration: 0.3, ease: 'back.out(3)' }, 0.9)
        .from([$('.qt-read', el), $('.qt-size', el), $('.qt-pic', el)], { y: 30, opacity: 0, stagger: 0.12, duration: 0.5, clearProps: 'transform' }, 1.1)
        .from($('.qt-src', el), { opacity: 0, duration: 0.5 }, 1.5);
      hl(tl, $('.qt-def .hl', el), 1.0);
      return [tl];
    },
    enter(el, c) { c.set(32, false); },
  });

  /* ═════════ 10 가지치기 ═════════ */
  D.define('prune', {
    build(el, c) {
      const svg = $('.pr-net', el), msap = $('.pr-map svg', el), cv = $('.pr-map canvas', el), ctx = cv.getContext('2d'), img = ctx.createImageData(120, 120);
      const accB = $('.pr-acc b', el), kept = $('.pr-kept b', el), msg = $('.pr-msg', el), rng = $('.pr-slide input', el), pctB = $('.pr-slide b', el);
      c.N = ALG.makeNet(3, 10); c.tr = ALG.circleData(5, 240); c.te = ALG.circleData(77, 400);
      const H = 10, IX = 80, H1X = 370, H2X = 660, OX = 910, hy = (j) => 50 + j * 50;
      const pos = { in: [[IX, 210], [IX, 390]], h1: Array.from({ length: H }, (_, j) => [H1X, hy(j)]), h2: Array.from({ length: H }, (_, j) => [H2X, hy(j)]), out: [OX, 300] };
      const eg = S(svg, 'g');
      c.E = ALG.edges(c.N).map((e) => {
        const [a, b] = e.L === 'W1' ? [pos.in[e.b], pos.h1[e.a]] : e.L === 'W2' ? [pos.h1[e.b], pos.h2[e.a]] : [pos.h2[e.a], pos.out];
        return { ...e, el: S(eg, 'line', { class: 'pn-e', x1: a[0], y1: a[1], x2: b[0], y2: b[1] }), mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
      });
      const nd = (x, y, r, cls) => S(svg, 'circle', { class: 'pn-n ' + cls, cx: x, cy: y, r });
      pos.in.forEach(([x, y], i) => { nd(x, y, 30, 'in'); S(svg, 'text', { class: 'pn-t', x, y: y + 7, 'text-anchor': 'middle' }).textContent = i ? 'y' : 'x'; });
      c.h1 = pos.h1.map(([x, y]) => nd(x, y, 16, 'h')); c.h2 = pos.h2.map(([x, y]) => nd(x, y, 16, 'h'));
      nd(OX, 300, 32, 'out'); S(svg, 'text', { class: 'pn-t', x: OX, y: 307, 'text-anchor': 'middle' }).textContent = '원?';
      [['입력', IX], ['은닉층 1', H1X], ['은닉층 2', H2X], ['출력', OX]].forEach(([t, x]) => { S(svg, 'text', { class: 'pn-lb', x, y: 590, 'text-anchor': 'middle' }).textContent = t; });
      c.snips = S(svg, 'g');
      // 지도: [-1,1]² → 360px
      const MX = (u) => ((u + 1) / 2) * 360, MY = (v) => 360 - ((v + 1) / 2) * 360;
      S(msap, 'circle', { class: 'pm-c', cx: 180, cy: 180, r: 0.6 * 180 });
      c.tp = c.te.map(([x, y, t]) => S(msap, 'circle', { class: 'pm-p ' + (t ? 'one' : 'zero'), cx: MX(x), cy: MY(y), r: 3.6 }));
      c.mode = 'mag'; c.seed = 1; c.cut = 0; c.prevOff = new Set();
      const draw = (anim) => {
        if (!c.ready) { accB.textContent = '학습 중'; accB.classList.add('low'); msg.innerHTML = '신경망이 원 안과 밖을 가리는 법을 배우는 중입니다…'; return; }
        const N = c.N, cut = Math.round((c.cut / 100) * c.E.length), M = ALG.mask(N, c.order, cut);
        c.E.forEach((e, i) => {
          const off = M.off.has(i);
          e.el.classList.toggle('cut', off); e.el.classList.toggle('neg', e.w < 0);
          e.el.style.strokeWidth = off ? '' : (1 + Math.min(7, Math.abs(e.w) * 1.6)).toFixed(2);
          if (anim && off && !c.prevOff.has(i)) {
            const s = S(c.snips, 'path', { class: 'pn-snip', d: `M${e.mx - 8} ${e.my - 8}L${e.mx + 8} ${e.my + 8}M${e.mx + 8} ${e.my - 8}L${e.mx - 8} ${e.my + 8}` });
            gsap.fromTo(s, { opacity: 1 }, { opacity: 0, y: 40, rotation: 40, svgOrigin: `${e.mx} ${e.my}`, duration: 0.9, ease: 'power1.in', onComplete: () => s.remove() });
          }
        });
        c.prevOff = M.off;
        // 들어오는 연결이나 나가는 연결이 모두 잘린 은닉 뉴런은 죽은 뉴런
        for (let j = 0; j < H; j++) { const inn = M.W1[j][0] + M.W1[j][1], outn = M.W2.reduce((s, r) => s + r[j], 0); c.h1[j].classList.toggle('dead', !inn || !outn); }
        for (let k = 0; k < H; k++) { const inn = M.W2[k].reduce((s, v) => s + v, 0); c.h2[k].classList.toggle('dead', !inn || !M.W3[k]); }
        let ok = 0;
        c.te.forEach(([x, y, t], i) => { const good = (ALG.fwd(N, x, y, M).y >= 0.5 ? 1 : 0) === t; ok += good; c.tp[i].classList.toggle('bad', !good); });
        const a = ok / c.te.length;
        accB.textContent = (a * 100).toFixed(1) + '%'; accB.classList.toggle('low', a < 0.9);
        kept.textContent = c.E.length - cut;
        pctB.textContent = c.cut + '%';
        const pap = hexRgb(D.color('paper')), red = tokRgb('red'), ink = tokRgb('ink');
        for (let py = 0; py < 120; py++) for (let px = 0; px < 120; px++) {
          const u = -1 + ((px + 0.5) / 120) * 2, v = 1 - ((py + 0.5) / 120) * 2, o = ALG.fwd(N, u, v, M).y, k = (py * 120 + px) * 4;
          const col = o >= 0.5 ? red : ink, al = (o >= 0.5 ? 0.3 : 0.08) * Math.min(1, Math.abs(o - 0.5) * 4);
          img.data[k] = pap[0] + (col[0] - pap[0]) * al; img.data[k + 1] = pap[1] + (col[1] - pap[1]) * al; img.data[k + 2] = pap[2] + (col[2] - pap[2]) * al; img.data[k + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        const P = Math.round(a * 1000) / 10;
        if (c.cut === 0) msg.innerHTML = `연결 <b>${c.E.length}</b>개를 모두 쓰는 신경망입니다. 슬라이더를 끌어 가지를 쳐 보세요.`;
        else if (c.mode === 'mag') msg.innerHTML = a >= 0.97 ? `약한 연결 <b>${cut}</b>개를 잘라도 <b>${P}%</b> — 거의 그대로입니다. 남은 연결이 <span class="hl">중요한 연결에 더 집중</span>합니다.` : a >= 0.9 ? `<b>${P}%</b> — 조금씩 흔들리기 시작합니다. 이제 중요한 가지까지 닿고 있습니다.` : `<b>${P}%</b> — 너무 많이 쳤습니다. 가지치기는 ‘얼마나’보다 ‘무엇을’ 자르느냐입니다.`;
        else msg.innerHTML = `아무 가지나 <b>${cut}</b>개를 자르면 <b>${P}%</b>. 같은 수를 잘라도 무엇을 자르느냐에 따라 결과가 달라집니다.`;
      };
      c.draw = draw;
      c.setOrder = () => { c.order = ALG.pruneOrder(c.N, c.mode, c.seed); c.prevOff = new Set(); };
      rng.addEventListener('input', () => { c.cut = +rng.value; draw(true); if (c.cut % 20 === 0) D.sfx('tick'); });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.pm'); if (!b || !c.ready) return;
        if (b.dataset.m === 'rand' && c.mode === 'rand') c.seed++;
        c.mode = b.dataset.m; $$('.pm', el).forEach((x) => x.classList.toggle('on', x === b));
        c.setOrder(); draw(false); D.sfx('flip');
      });
      // 학습: 첫 화면을 막지 않도록 잘게 나눠 뒤에서 돌린다
      c.ready = false;
      const chunk = () => { ALG.train(c.N, c.tr, 15); if (c.N.ep < 300) setTimeout(chunk, 16); else { c.ready = true; c.setOrder(); if (D.ctx[D.cur] && D.ctx[D.cur].el === el) draw(false); } };
      setTimeout(chunk, 400);
      draw(false);
      const tl = D.tl(); kick(tl, el); tabs(tl, el);
      tl.from($('.pr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pr-def', el), { y: 20, opacity: 0, duration: 0.5 }, 0.4)
        .from(c.E.map((e) => e.el), { opacity: 0, duration: 0.4, stagger: { each: 0.004, from: 'random' } }, 0.6)
        .from($$('.pn-n', svg), { scale: 0, transformOrigin: '50% 50%', stagger: 0.02, duration: 0.3, ease: 'back.out(2.4)' }, 0.5)
        .from($('.pr-side', el), { x: 50, opacity: 0, duration: 0.6 }, 0.8)
        .from([$('.pr-ctl', el), $('.pr-slide', el), msg, $('.pr-src', el)], { y: 20, opacity: 0, stagger: 0.08, duration: 0.45 }, 1.0);
      return [tl];
    },
    enter(el, c) { c.cut = 0; $('.pr-slide input', el).value = 0; c.mode = 'mag'; c.seed = 1; $$('.pm', el).forEach((x) => x.classList.toggle('on', x.dataset.m === 'mag')); if (c.ready) c.setOrder(); c.draw(false); },
  });

  /* ═════════ 11 스마트폰 속으로 ═════════ */
  D.define('phone', {
    build(el, c) {
      const svg = $('.ph-svg', el), u = $('.ph-u', el), st = $('.ph-st', el);
      const phone = S(svg, 'g', { class: 'pv-phone' });
      S(phone, 'rect', { class: 'pv-ph', x: 840, y: 90, width: 260, height: 480, rx: 40 });
      S(phone, 'rect', { class: 'pv-scr', x: 862, y: 140, width: 216, height: 370, rx: 10 });
      S(phone, 'path', { class: 'pv-btn', d: 'M940 112H1000' }); S(phone, 'circle', { class: 'pv-btn', cx: 970, cy: 540, r: 14 });
      S(phone, 'text', { class: 'pv-tag', x: 970, y: 610, 'text-anchor': 'middle' }).textContent = '스마트폰';
      c.ok = S(phone, 'text', { class: 'pv-ok', x: 970, y: 470, 'text-anchor': 'middle', opacity: 0 }); c.ok.textContent = '탑재 완료';
      const blk = S(svg, 'g', { class: 'pv-g' });
      S(blk, 'rect', { class: 'pv-blk', x: -230, y: -190, width: 460, height: 380, rx: 14 });
      // 바탕 칸 = 숫자의 정밀도(양자화하면 칸이 굵어진다)
      c.fine = S(blk, 'g'); c.coarse = S(blk, 'g', { opacity: 0 });
      for (let k = 1; k < 16; k++) S(c.fine, 'path', { class: 'pv-cell', d: `M${-230 + k * (460 / 16)} -190V190` });
      for (let k = 1; k < 13; k++) S(c.fine, 'path', { class: 'pv-cell', d: `M-230 ${-190 + k * (380 / 13)}H230` });
      for (let k = 1; k < 4; k++) S(c.coarse, 'path', { class: 'pv-cell', d: `M${-230 + k * 115} -190V190` });
      for (let k = 1; k < 3; k++) S(c.coarse, 'path', { class: 'pv-cell', d: `M-230 ${-190 + k * (380 / 3)}H230` });
      // 안쪽의 작은 신경망(가지치기하면 연결이 절반으로)
      const COL = [-150, -10, 130], ROW = [-110, -55, 0, 55, 110], nodes = COL.map((x, l) => ROW.slice(l === 2 ? 1 : 0, l === 2 ? 4 : 5).map((y) => [x + 20, y + 20]));
      const eg = S(blk, 'g'); c.wires = [];
      for (let l = 0; l < 2; l++) nodes[l].forEach((a, i) => nodes[l + 1].forEach((b, j) => c.wires.push(S(eg, 'line', { class: 'pv-e', x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'data-k': (i * 7 + j * 3 + l) % 5 }))));
      nodes.flat().forEach(([x, y]) => S(blk, 'circle', { class: 'pv-n', cx: x, cy: y, r: 13 }));
      S(blk, 'rect', { class: 'pv-tagbox', x: -214, y: -176, width: 104, height: 46, rx: 6 });
      c.lb = S(blk, 'text', { class: 'pv-lb', x: -162, y: -142, 'text-anchor': 'middle' }); c.lb.textContent = 'LLM';
      c.blk = blk;
      c.on = { d: false, q: false, p: false }; c.T = { x: 380, y: 320, s: 1 };
      c.render = (anim = true) => {
        const { d, q, p } = c.on, n = d + q + p, s = (d ? 0.55 : 1) * (q ? 0.6 : 1) * (p ? 0.8 : 1), all = n === 3;
        $$('.ps', el).forEach((b) => b.classList.toggle('on', c.on[b.dataset.k]));
        if (c.mv) c.mv.kill();
        const put = () => blk.setAttribute('transform', `translate(${c.T.x.toFixed(1)} ${c.T.y.toFixed(1)}) scale(${c.T.s.toFixed(4)})`);
        c.mv = gsap.to(c.T, { x: all ? 970 : 380, y: all ? 316 : 320, s, duration: anim ? 0.8 : 0, ease: all ? 'back.inOut(1.4)' : 'power3.out', onUpdate: put, onComplete: put });
        if (!anim) put();
        gsap.to(c.fine, { opacity: q ? 0 : 1, duration: anim ? 0.4 : 0 }); gsap.to(c.coarse, { opacity: q ? 1 : 0, duration: anim ? 0.4 : 0 });
        c.wires.forEach((w, i) => gsap.to(w, { opacity: p && +w.dataset.k % 2 === 0 ? 0 : 1, duration: anim ? 0.3 : 0, delay: anim && p ? (i % 7) * 0.04 : 0 }));
        c.lb.textContent = d ? 'SLM' : 'LLM';
        gsap.to(c.ok, { opacity: all ? 1 : 0, duration: anim ? 0.4 : 0, delay: all && anim ? 0.7 : 0 });
        svg.classList.toggle('pv-ph-on', all);
        u.textContent = all ? '기가바이트 수준' : n ? '줄어드는 중' : '수백 GB';
        st.textContent = all ? '스마트폰에 탑재 가능한 SLM으로 재탄생' : n ? `세 가지 중 ${n}가지 적용 · 상자 크기는 개념도` : '처음의 LLM';
        if (anim) D.sfx(all ? 'bell' : 'flip');
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.ps'); if (!b) return; c.on[b.dataset.k] = !c.on[b.dataset.k]; c.render(); });
      c.render(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ph-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.ps', el), { x: -60, opacity: 0, stagger: 0.1, duration: 0.5, clearProps: 'transform,opacity' }, 0.4)
        .from(phone, { x: 120, opacity: 0, duration: 0.7, ease: 'power3.out' }, 0.5)
        .from($('.pv-blk', el), { scale: 0.6, opacity: 0, transformOrigin: '50% 50%', duration: 0.6, ease: 'back.out(1.6)' }, 0.6)
        .from(c.wires, { opacity: 0, stagger: 0.02, duration: 0.2 }, 0.9)
        .from([$('.ph-read', el), $('.ph-cap', el), $('.ph-hand', el)], { opacity: 0, y: 16, stagger: 0.12, duration: 0.45 }, 1.1);
      return [tl];
    },
    enter(el, c) { c.on = { d: false, q: false, p: false }; c.render(false); },
  });

  /* ═════════ 12 비용 ═════════ */
  D.define('cost', {
    build(el, c) {
      const svg = $('.cs-chart', el), X0 = 96, X1 = 1000, Y0 = 350, Y1 = 30, MON = 24;
      c.v = { emp: 1000, calls: 100, price: 100, init: 20, ops: 1 };
      const FMT = { emp: (v) => v.toLocaleString('ko-KR') + '명', calls: (v) => v + '번', price: (v) => v + '원', init: (v) => v + '억 원', ops: (v) => (v ? (v * 1000).toLocaleString('ko-KR') + '만 원' : '0원') };
      const ins = $$('.cs-in label', el);
      ins.forEach((lb) => { const k = lb.dataset.k, inp = $('input', lb); inp.value = c.v[k]; inp.addEventListener('input', () => { c.v[k] = +inp.value; c.draw(); }); });
      const grid = S(svg, 'g'), axes = S(svg, 'path', { class: 'cc-ax', d: `M${X0} ${Y1 - 10}V${Y0}H${X1 + 10}` });
      const hk = S(svg, 'g', { opacity: 0 }); const hx = X0 + (12 / MON) * (X1 - X0);
      S(hk, 'line', { class: 'cc-hk', x1: hx, y1: Y1, x2: hx, y2: Y0 }); S(hk, 'text', { class: 'cc-hkt', x: hx + 8, y: Y1 + 16 }).textContent = '가격 인상 (가정)';
      const api = S(svg, 'path', { class: 'cc-api' }), slm = S(svg, 'path', { class: 'cc-slm' });
      const la = S(svg, 'text', { class: 'cc-lb a', 'text-anchor': 'end' }), ls = S(svg, 'text', { class: 'cc-lb s', 'text-anchor': 'end' });
      const xm = S(svg, 'g'); const xc = S(xm, 'circle', { class: 'cc-x', r: 11 }); const xt = S(xm, 'text', { class: 'cc-xl', 'text-anchor': 'middle' });
      [0, 6, 12, 18, 24].forEach((m) => { S(svg, 'text', { class: 'cc-tx', x: X0 + (m / MON) * (X1 - X0), y: Y0 + 30, 'text-anchor': 'middle' }).textContent = m + '개월'; });
      const be = $('.cs-be', el), mo = $('.cs-month b', el), ms = $('.cs-month small', el), hikeB = $('[data-act=hike]', el);
      c.hike = false;
      c.draw = () => {
        const v = c.v, mon = ALG.monthly(v.emp, v.calls, v.price), init = v.init * 1e8, ops = v.ops * 1e7;
        ins.forEach((lb) => { $('output', lb).textContent = FMT[lb.dataset.k](v[lb.dataset.k]); });
        mo.textContent = won(mon); ms.textContent = `${v.emp.toLocaleString('ko-KR')}명 × ${v.calls}번 × 30일 × ${v.price}원`;
        const top = Math.max(ALG.apiCum(mon, MON, c.hike), ALG.slmCum(init, ops, MON)) * 1.08;
        const stepV = [1e8, 2e8, 5e8, 1e9, 2e9, 5e9, 1e10, 2e10, 5e10, 1e11, 2e11].find((s) => top / s <= 5) || 5e11;
        const ymax = Math.ceil(top / stepV) * stepV, Y = (val) => Y0 - (val / ymax) * (Y0 - Y1), X = (m) => X0 + (m / MON) * (X1 - X0);
        while (grid.firstChild) grid.firstChild.remove();
        for (let g = stepV; g <= ymax + 1; g += stepV) { S(grid, 'line', { class: 'cc-gd', x1: X0, y1: Y(g), x2: X1, y2: Y(g) }); S(grid, 'text', { class: 'cc-tx', x: X0 - 10, y: Y(g) + 6, 'text-anchor': 'end' }).textContent = (g / 1e8).toLocaleString('ko-KR') + '억'; }
        const pa = [], ps = [];
        for (let m = 0; m <= MON; m++) { pa.push(`${m ? 'L' : 'M'}${X(m).toFixed(1)} ${Y(ALG.apiCum(mon, m, c.hike)).toFixed(1)}`); ps.push(`${m ? 'L' : 'M'}${X(m).toFixed(1)} ${Y(ALG.slmCum(init, ops, m)).toFixed(1)}`); }
        api.setAttribute('d', pa.join('')); slm.setAttribute('d', ps.join(''));
        const ya = Y(ALG.apiCum(mon, MON, c.hike)), ys = Y(ALG.slmCum(init, ops, MON)), sep = Math.abs(ya - ys) < 30 ? (ya < ys ? -16 : 16) : 0;
        la.setAttribute('x', X1); la.setAttribute('y', ya - 14 + Math.min(0, sep)); la.textContent = '외부 LLM API 누적';
        ls.setAttribute('x', X1); ls.setAttribute('y', ys - 14 + Math.max(0, sep) + (sep > 0 ? 30 : 0)); ls.textContent = '자체 SLM 누적';
        gsap.set(hk, { opacity: c.hike ? 1 : 0 });
        const b = ALG.breakEven(mon, init, ops, c.hike, MON);
        if (b !== null) {
          const bx = X(b), by = Y(ALG.slmCum(init, ops, b));
          xc.setAttribute('cx', bx); xc.setAttribute('cy', by); xt.setAttribute('x', bx); xt.setAttribute('y', by - 22); xt.textContent = `${b.toFixed(1)}개월`;
          xm.style.opacity = 1;
          be.innerHTML = `약 <b>${b.toFixed(1)}개월</b>째부터 자체 SLM의 누적 비용이 더 적습니다. 그 뒤로는 한계 비용이 거의 들지 않는 수준에 가까워집니다.`;
        } else { xm.style.opacity = 0; be.innerHTML = '이 가정에서는 24개월 안에 역전되지 않습니다. 호출이 많을수록 자체 SLM이 유리해집니다.'; }
        if (c.hike) be.innerHTML = `가격이 오르자 24개월 누적 API 비용이 <b>${won(ALG.apiCum(mon, MON, true) - ALG.apiCum(mon, MON, false))}</b> 늘었습니다. 자체 SLM의 선은 그대로입니다. ` + (b !== null ? `역전 시점 약 <b>${b.toFixed(1)}개월</b>.` : '');
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act=hike]'); if (!b) return;
        c.hike = !c.hike; hikeB.classList.toggle('on', c.hike); hikeB.textContent = c.hike ? '가격 인상 되돌리기' : '어느 날 API 가격이 오른다면?';
        c.draw(); D.sfx(c.hike ? 'thud' : 'flip');
      });
      c.draw();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cs-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.cs-book', el), { y: 20, opacity: 0, duration: 0.5 }, 0.4)
        .from(ins, { x: -40, opacity: 0, stagger: 0.07, duration: 0.45 }, 0.6)
        .from($('.cs-month', el), { opacity: 0, y: 20, duration: 0.5 }, 0.8)
        .from([api, slm], { opacity: 0, duration: 0.6, stagger: 0.2 }, 1.0)
        .from([$('.cs-ev', el), $('.cs-src', el)], { opacity: 0, y: 16, stagger: 0.1, duration: 0.45 }, 1.3);
      hl(tl, $('.cs-book .hl', el), 0.9);
      const s1 = D.tl(); tap(s1, $('.cs-power', el), 0, { rotation: 6 }); hl(s1, $('.cs-power .hl', el), 0.4, { duration: 1.0 });
      return [tl, s1];
    },
    enter(el, c) {
      c.v = { emp: 1000, calls: 100, price: 100, init: 20, ops: 1 }; c.hike = false;
      $$('.cs-in label', el).forEach((lb) => { $('input', lb).value = c.v[lb.dataset.k]; });
      const b = $('[data-act=hike]', el); b.classList.remove('on'); b.textContent = '어느 날 API 가격이 오른다면?';
      c.draw();
    },
  });

  /* ═════════ 13 보안과 통제 ═════════ */
  const GD_SAY = {
    ext: ['<b>반출 불가.</b> 병원의 환자 기록 같은 민감한 정보는 외국 서버로 보내는 것이 법적으로 허용되지 않는 경우가 있습니다 — 데이터의 외부 전송 규정에 대한 법률과 규제.',
      '<b>반출 불가.</b> 은행의 금융 거래 데이터 같은 민감한 정보는 외국 서버로 보내는 것이 법적으로 허용되지 않는 경우가 있습니다 — 데이터의 외부 전송 규정에 대한 법률과 규제.',
      '<b>보낼 수는 있지만…</b> 내부 데이터 분석을 위해 외부 LLM을 이용하는 것에 대한 소비자들의 <b>IT 보안 인식 수준</b>도 매우 높아진 상황입니다.'],
    own: '<b>우리 회사 서버에서 처리.</b> 자체 서버에 구축한 SLM이라면 데이터가 바다를 건널 일이 없습니다.',
    ev: ['<b>모델 업데이트</b> — 외부 LLM에 의존한다는 것은 그 모델의 업데이트에 무방비로 노출된다는 것입니다.',
      '<b>정책 변경</b> — 그 모델의 정책이 바뀌어도 무방비로 노출됩니다.',
      '<b>API 가격 인상</b> — 오픈AI가 갑자기 API 가격을 올리면, 그것을 사용하는 기업들은 속수무책입니다.',
      '<b>특정 기능 제한</b> — 특정 기능을 제한해도 사용하는 기업들은 속수무책입니다.',
      '<b>서비스 종료</b> — 심지어 서비스 종료에도 무방비로 노출됩니다.'],
    evTag: ['업데이트!', '정책 변경!', '가격 인상!', '기능 제한!', '서비스 종료!'],
    own2: ' 자체 운영하는 SLM은 이런 외부 의존성에서 벗어나 <span class="hl">AI의 동작 방식과 업데이트 시점을 기업 스스로 통제</span>합니다.',
  };
  D.define('guard', {
    build(el, c) {
      const svg = $('.gd-svg', el), say = $('.gd-say', el), OX = 120, OY = 350;
      const dext = $('.gd-dst.ext', el), down = $('.gd-dst.own', el);
      [dext, down].forEach((d) => { const s = document.createElement('span'); s.className = 'st'; d.appendChild(s); });
      S(svg, 'rect', { class: 'gv-co', x: 10, y: 52, width: 1030, height: 400, rx: 18 });
      S(svg, 'text', { class: 'gv-cot', x: 30, y: 40 }).textContent = '우리 회사';
      for (let k = 0; k < 5; k++) S(svg, 'path', { class: 'gv-sea', d: `M${1090 + k * 34} 80q12 20 0 40t0 40t0 40t0 40t0 40t0 40t0 40t0 40` });
      S(svg, 'text', { class: 'gv-seat', x: 1090, y: 40 }).textContent = '바다 건너';
      c.wall = S(svg, 'line', { class: 'gv-wall', x1: 1060, y1: 70, x2: 1060, y2: 440 });
      S(svg, 'text', { class: 'gv-wallt', x: 1050, y: 40, 'text-anchor': 'end' }).textContent = '외부 전송 규정';
      c.rope = S(svg, 'path', { class: 'gv-rope', d: 'M1040 240C1160 200 1220 180 1280 190' });
      c.path = S(svg, 'path', { class: 'gv-p' });
      c.pk = S(svg, 'g', { opacity: 0 }); S(c.pk, 'path', { class: 'gv-pk', d: 'M-16 -20H8L18 -10V20H-16Z' });
      c.sel = 0;
      const docY = (i) => [470, 588, 706][i] - OY + 0;
      const selDoc = (i) => { c.sel = i; $$('.gdoc', el).forEach((b) => b.classList.toggle('sel', +b.dataset.d === i)); };
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null; selDoc(0);
        $$('.gd-dst .st', el).forEach((s) => { s.textContent = ''; }); dext.classList.remove('shake');
        $$('.ge', el).forEach((b) => b.classList.remove('on')); c.rope.classList.remove('hit');
        gsap.set(c.pk, { opacity: 0 }); c.path.setAttribute('d', '');
        say.innerHTML = '서류를 고른 뒤 <b>보낼 곳</b>(우리 회사 서버 / 바다 건너 외국 서버)을 눌러 보세요.';
      };
      const send = (to) => {
        if (c.anim) c.anim.kill();
        const i = c.sel, y0 = docY(i), x0 = 560 - OX;
        const tx = to === 'own' ? 700 - OX : 1400 - OX, ty = 570 - OY;
        const d = `M${x0} ${y0}C${x0 + 120} ${y0} ${tx - 140} ${ty} ${tx} ${ty}`;
        c.path.setAttribute('d', d);
        const len = c.path.getTotalLength(), o = { t: 0 }, tl = gsap.timeline(); c.anim = tl;
        const stopAt = to === 'ext' && i < 2 ? (() => { for (let L = 0; L <= len; L += 4) if (c.path.getPointAtLength(L).x >= 1048) return L / len; return 0.8; })() : 1;
        const put = () => { const p = c.path.getPointAtLength(len * o.t); c.pk.setAttribute('transform', `translate(${p.x} ${p.y})`); };
        $$('.gd-dst .st', el).forEach((s) => { s.textContent = ''; });
        tl.set(c.pk, { opacity: 1 }).set(o, { t: 0 }).call(put)
          .to(o, { t: stopAt, duration: 0.9 * stopAt + 0.2, ease: 'power1.inOut', onUpdate: put });
        if (stopAt < 1) {
          tl.call(() => { D.sfx('thud'); gsap.fromTo(c.wall, { strokeWidth: 14 }, { strokeWidth: 6, duration: 0.5 }); })
            .to(o, { t: stopAt - 0.12, duration: 0.35, ease: 'power2.out', onUpdate: put })
            .to(c.pk, { opacity: 0, duration: 0.3 })
            .call(() => { $('.st', dext).textContent = '반출 불가'; say.innerHTML = GD_SAY.ext[i]; });
        } else {
          tl.to(c.pk, { opacity: 0, duration: 0.25 })
            .call(() => {
              D.sfx(to === 'own' ? 'bell' : 'key');
              if (to === 'own') { $('.st', down).textContent = '사내에서 처리 완료'; say.innerHTML = GD_SAY.own; }
              else { $('.st', dext).textContent = '전송됨 · 그러나…'; say.innerHTML = GD_SAY.ext[2]; }
            });
        }
      };
      el.addEventListener('click', (e) => {
        const doc = e.target.closest('.gdoc'), dst = e.target.closest('.gd-dst'), ev = e.target.closest('.ge');
        if (doc) { selDoc(+doc.dataset.d); D.sfx('tick'); }
        else if (dst) send(dst.classList.contains('own') ? 'own' : 'ext');
        else if (ev) {
          const k = +ev.dataset.e; $$('.ge', el).forEach((b) => b.classList.toggle('on', b === ev));
          c.rope.classList.add('hit'); dext.classList.add('shake');
          gsap.fromTo(dext, { x: -10 }, { x: 0, duration: 0.5, ease: 'elastic.out(1.2, 0.3)' });
          gsap.fromTo(c.rope, { strokeDashoffset: 0 }, { strokeDashoffset: -40, duration: 0.6 });
          $('.st', dext).textContent = GD_SAY.evTag[k]; $('.st', down).textContent = '영향 없음 · 시점은 우리가';
          say.innerHTML = GD_SAY.ev[k] + GD_SAY.own2;
          gsap.fromTo($('.hl', say), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7 });
          D.sfx('thud');
        }
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gd-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(svg, { opacity: 0, duration: 0.6 }, 0.3)
        .from($$('.gdoc', el), { x: -50, opacity: 0, stagger: 0.1, duration: 0.45, clearProps: 'transform,opacity' }, 0.5)
        .from([down, dext], { scale: 0.8, opacity: 0, stagger: 0.15, duration: 0.45, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 0.8)
        .from(say, { opacity: 0, duration: 0.4 }, 1.1)
        .from($('.gd-ev', el), { y: 20, opacity: 0, duration: 0.45 }, 1.2)
        .from($('.gd-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.5);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; } },
  });

  /* ═════════ 14 합성 데이터 ═════════ */
  D.define('synth', {
    build(el) {
      const [v1, v2, v3] = $$('.sy-c svg', el);
      // 1: 실제(남색)와 합성(주황)이 같은 모양의 분포 — 개인은 다르다
      const H = [1, 2, 4, 6, 7, 6, 4, 2, 1], r = ALG.rng(4), real = [], syn = [];
      S(v1, 'path', { class: 'yv-ax', d: 'M10 190H390' });
      H.forEach((h, i) => { for (let k = 0; k < h; k++) { real.push(S(v1, 'circle', { class: 'yv-dot', cx: 24 + i * 20 + (r() - 0.5) * 4, cy: 180 - k * 18, r: 7 })); syn.push(S(v1, 'circle', { class: 'yv-dot o', cx: 214 + i * 20 + (r() - 0.5) * 4, cy: 180 - k * 18, r: 7 })); } });
      const curve = (x0) => `M${x0} 186C${x0 + 50} 184 ${x0 + 60} 52 ${x0 + 90} 50S${x0 + 130} 184 ${x0 + 180} 186`;
      const c1 = S(v1, 'path', { class: 'yv-cur', d: curve(14), pathLength: 1 }), c2 = S(v1, 'path', { class: 'yv-cur', d: curve(204), pathLength: 1 });
      gsap.set([c1, c2], { strokeDasharray: '1 2' });
      S(v1, 'text', { class: 'yv-tx', x: 104, y: 22, 'text-anchor': 'middle' }).textContent = '실제 데이터';
      S(v1, 'text', { class: 'yv-tx o', x: 294, y: 22, 'text-anchor': 'middle' }).textContent = '합성 데이터';
      // 2: 희귀 사례 막대를 합성으로 보충
      const defs = S(v2, 'defs'), pat = S(defs, 'pattern', { id: 'yvHatch', width: 10, height: 10, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
      S(pat, 'rect', { width: 10, height: 10, class: 'yv-patbg' }); S(pat, 'line', { x1: 0, y1: 0, x2: 0, y2: 10, class: 'yv-patln' });
      S(v2, 'path', { class: 'yv-ax', d: 'M20 180H390' });
      const B = [150, 112, 80, 10], nm = ['흔한 사례', '', '', '희귀 질환'];
      const bars = B.map((h, i) => S(v2, 'rect', { class: 'yv-bar', x: 40 + i * 88, y: 180 - h, width: 60, height: h }));
      const synB = S(v2, 'rect', { class: 'yv-syn', x: 40 + 3 * 88, y: 180 - 70, width: 60, height: 60 });
      nm.forEach((t, i) => { if (t) S(v2, 'text', { class: 'yv-tx' + (i === 3 ? ' o' : ''), x: 70 + i * 88, y: 202, 'text-anchor': 'middle' }).textContent = t; });
      const synT = S(v2, 'text', { class: 'yv-tx o', x: 334, y: 98, 'text-anchor': 'middle' }); synT.textContent = '+ 합성';
      // 3: 교사 LLM → 카드 → 학생 SLM
      S(v3, 'rect', { class: 'yv-box', x: 10, y: 30, width: 150, height: 140, rx: 10 }); S(v3, 'text', { class: 'yv-bt', x: 85, y: 112, 'text-anchor': 'middle' }).textContent = 'LLM';
      S(v3, 'rect', { class: 'yv-box s', x: 290, y: 70, width: 100, height: 100, rx: 8 }); S(v3, 'text', { class: 'yv-bt s', x: 340, y: 200, 'text-anchor': 'middle' }).textContent = 'SLM';
      S(v3, 'text', { class: 'yv-tx', x: 85, y: 200, 'text-anchor': 'middle' }).textContent = '교사';
      S(v3, 'path', { class: 'yv-arr', d: 'M166 100C210 86 250 92 284 110' });
      S(v3, 'text', { class: 'yv-tx o', x: 226, y: 72, 'text-anchor': 'middle' }).textContent = '고품질 답변';
      const cards = Array.from({ length: 4 }, () => S(v3, 'rect', { class: 'yv-card', x: -16, y: -11, width: 32, height: 22, rx: 3, opacity: 0 }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sy-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sy-gart', el), { y: 20, opacity: 0, duration: 0.5 }, 0.5);
      hl(tl, $('.sy-gart .hl', el), 0.9);
      tap(tl, $('.sy-c.c1', el), 1.1, { rotation: -5 });
      tl.from(real, { scale: 0, transformOrigin: '50% 50%', stagger: 0.015, duration: 0.2 }, 1.4)
        .from(syn, { scale: 0, transformOrigin: '50% 50%', stagger: 0.015, duration: 0.2 }, 1.8);
      pen(tl, [c1, c2], 2.2, { duration: 0.7 });
      hl(tl, $('.sy-c.c1 .hl', el), 2.3);
      tl.from($('.sy-src', el), { opacity: 0, duration: 0.4 }, 2.4);
      const s1 = D.tl(); tap(s1, $('.sy-c.c2', el), 0);
      s1.from(bars, { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.08, duration: 0.4 }, 0.3)
        .from(synB, { scaleY: 0, transformOrigin: '50% 100%', duration: 0.6, ease: 'back.out(1.6)' }, 0.9)
        .from(synT, { opacity: 0, duration: 0.3 }, 1.2);
      hl(s1, $('.sy-c.c2 .hl', el), 1.0);
      const s2 = D.tl(); tap(s2, $('.sy-c.c3', el), 0, { rotation: 5 });
      cards.forEach((cd, i) => s2.fromTo(cd, { attr: { transform: 'translate(160 96) rotate(-10)' }, opacity: 1 }, { attr: { transform: `translate(${322 + (i % 2) * 36} ${98 + Math.floor(i / 2) * 40}) rotate(${(i % 2 ? 6 : -6)})` }, opacity: 1, duration: 0.5, ease: 'power2.inOut' }, 0.4 + i * 0.18));
      hl(s2, $('.sy-c.c3 .hl', el), 1.0);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 15 복사본의 복사본 ═════════ */
  D.define('collapse', {
    build(el, c) {
      const svg = $('.cl-svg', el), kB = $('.cl-read .k', el), tB = $('.cl-read .t', el), msg = $('.cl-msg', el), mixC = $('.cl-mix input', el);
      const CX = 96, CW = 25, RY = (g) => 46 + g * 41;
      S(svg, 'text', { class: 'cv-hd', x: 0, y: 24 }).textContent = '세대';
      S(svg, 'text', { class: 'cv-hd', x: CX, y: 24 }).textContent = '세대마다 40개 · 같은 색 = 같은 종류의 사례 (오른쪽 끝의 두 주황이 희귀 사례)';
      S(svg, 'text', { class: 'cv-hd', x: 1180, y: 24, 'text-anchor': 'end' }).textContent = '종류';
      c.rows = Array.from({ length: 13 }, (_, g) => {
        const row = S(svg, 'g', { class: 'cv-row' });
        const lb = S(row, 'text', { class: 'cv-gl', x: 0, y: RY(g) + 22 }); lb.textContent = g ? `${g}세대` : '원본';
        const cells = Array.from({ length: ALG.N }, (_, i) => { const r = S(row, 'rect', { class: 'cv-c', x: CX + i * CW, y: RY(g), width: CW - 3, height: 30, rx: 3 }); return r; });
        const reals = Array.from({ length: ALG.N }, (_, i) => S(row, 'rect', { class: 'cv-real', x: CX + i * CW + 1.5, y: RY(g) + 1.5, width: CW - 6, height: 27, rx: 2, opacity: 0 }));
        const kn = S(row, 'text', { class: 'cv-kn', x: 1180, y: RY(g) + 22, 'text-anchor': 'end' });
        return { row, lb, cells, reals, kn };
      });
      c.paintRow = (g, gen) => {
        const R = c.rows[g];
        R.lb.style.opacity = gen ? 1 : 0.35;
        if (!gen) { R.cells.forEach((cl) => cl.setAttribute('class', 'cv-c cv-e')); R.reals.forEach((x) => x.setAttribute('opacity', 0)); R.kn.textContent = ''; return; }
        gen.forEach((cell, i) => { R.cells[i].setAttribute('class', 'cv-c cv-k' + cell.k); R.reals[i].setAttribute('opacity', g && cell.real && c.mix ? 1 : 0); });
        const k = ALG.kinds(gen); R.kn.textContent = k; R.kn.classList.toggle('lost', k < 8);
      };
      c.read = () => {
        const g = c.gens[c.gens.length - 1], k = ALG.kinds(g), t = ALG.top(g);
        kB.textContent = k; kB.classList.toggle('bad', k < 8); tB.textContent = Math.round(t * 100) + '%'; tB.classList.toggle('bad', t >= 0.4);
        c.rows.forEach((R, i) => R.lb.classList.toggle('cur', i === c.gens.length - 1));
      };
      c.say = () => {
        const n = c.gens.length - 1, g = c.gens[n], k = ALG.kinds(g), t = Math.round(ALG.top(g) * 100);
        const rareGone = [6, 7].filter((q) => !g.some((x) => x.k === q)).length;
        if (!n) msg.innerHTML = '원본은 실제 데이터 40개, 여덟 가지 사례입니다. ‘한 세대 복사’를 누르면 AI가 앞 세대만 보고 새 데이터를 만듭니다.';
        else if (n < 12) msg.innerHTML = `${n}세대: 남은 종류 <b>${k}</b>가지${rareGone ? ` · 희귀 사례 ${rareGone}가지가 이미 사라졌습니다` : ''}. 한 번 사라진 사례는 앞 세대만 보고서는 다시 생기지 않습니다.`;
        else if (c.mix) msg.innerHTML = `실제 데이터를 섞었더니 12세대 뒤에도 <b>${k}</b>가지가 남았습니다. 그래서 합성 데이터의 품질을 검증하고 <span class="hl">실제 데이터와 적절히 혼합</span>하는 기술이 함께 발전하고 있습니다.`;
        else msg.innerHTML = `12세대 뒤: 여덟 가지가 <b>${k}</b>가지로, 가장 흔한 것은 <b>${t}%</b>까지. 원본의 <span class="hl">편향이 증폭</span>되고 현실과 동떨어진 분포가 남았습니다.`;
        const h = $('.hl', msg); if (h) gsap.fromTo(h, { '--hl': '0%' }, { '--hl': '100%', duration: 0.7 });
      };
      c.reset = (seed) => {
        if (c.anim) c.anim.kill(); c.anim = null;
        c.seed = seed !== undefined ? seed : (c.seed || 3); c.r = ALG.rng(c.seed); c.mix = mixC.checked;
        c.gens = [ALG.gen0()];
        c.rows.forEach((R, g) => c.paintRow(g, g ? null : c.gens[0]));
        c.read(); c.say();
      };
      c.one = (anim = true) => {
        if (c.gens.length >= 13) return false;
        const g = ALG.nextGen(c.r, c.gens[c.gens.length - 1], c.mix ? 0.3 : 0);
        c.gens.push(g); const n = c.gens.length - 1; c.paintRow(n, g);
        if (anim) gsap.from(c.rows[n].cells, { scale: 0, transformOrigin: '50% 50%', stagger: 0.008, duration: 0.25, ease: 'back.out(2.5)' });
        c.read(); c.say(); return true;
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.cl-ctl [data-act]'); if (!b) return;
        const a = b.dataset.act;
        if (a === 'one') { if (c.gens.length >= 13) c.reset(c.seed + 1); c.one(); D.sfx('key'); }
        else if (a === 'all') {
          if (c.gens.length >= 13) c.reset(c.seed + 1);
          if (c.anim) c.anim.kill();
          const tl = gsap.timeline({ onComplete() { c.anim = null; } }); c.anim = tl;
          for (let k = 0; k < 12; k++) tl.call(() => { if (c.one()) D.sfx('tick'); }, null, k * 0.28);
        } else { c.reset(c.seed + 1); D.sfx('flip'); }
      });
      mixC.addEventListener('change', () => c.reset(c.seed));
      c.reset(3);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.cl-def', el), { y: 20, opacity: 0, duration: 0.5 }, 0.4)
        .from($('.cl-ill', el), { x: -60, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.3)
        .from(c.rows[0].cells, { scale: 0, transformOrigin: '50% 50%', stagger: 0.012, duration: 0.25, ease: 'back.out(2.5)' }, 0.6)
        .from([$('.cl-ctl', el), $('.cl-read', el), msg, $('.cl-src', el)], { y: 20, opacity: 0, stagger: 0.08, duration: 0.45 }, 1.0);
      hl(tl, $('.cl-def .hl', el), 1.0);
      return [tl];
    },
    enter(el, c) { $('.cl-mix input', el).checked = false; c.reset(3); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; } },
  });

  /* ═════════ 16 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '없는 책이 없는 도서관은 분명 든든합니다. 다만 그 대가는 — 최소 수천 개의 GPU, 소형 도시 하나를 먹여살릴 전력, 그리고 보안이라는 더 근본적인 벽.',
        '기업 현장이 내놓은 답과 같습니다. SLM은 ‘작은 버전’이 아니라, 어떤 상황에서 어떤 AI가 가장 효율적인가에 대한 최적화된 답변입니다. 그리고 그 작은 모델이 이제 스마트폰 안으로 들어갑니다.',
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
      s1.from($('.next-note', el), { y: 40, opacity: 0, duration: 0.6, ease: 'power3.out' }, 0.7);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
