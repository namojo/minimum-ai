/* 27장 「연구 노트」 — 슬라이드별 움직임과 조작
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

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch27_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  ALG.gauss = (r) => { let u = 0; while (u < 1e-12) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
  ALG.poisson = (r, lam) => { const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };

  /* 가상 운동 피질(시연용): 32×32 = 1,024개 뉴런. 뉴런마다 좋아하는 방향(선호 방향)이 있고 이웃끼리 비슷하다 */
  ALG.N = 32;
  ALG.DT = 0.05;                                  // 한 칸 = 50ms
  ALG.BASE = 10; ALG.MOD = 12; ALG.GLOB = 4;      // 쉴 때 초당 10번 · 방향이 맞으면 +12 · 움직이려는 의도 자체로 +4
  ALG.makeSheet = (seed) => {
    const r = ALG.rng(seed), N = ALG.N, th = new Float64Array(N * N);
    const W = Array.from({ length: 6 }, (_, m) => ({ a: (Math.PI * m) / 6 + (r() - 0.5) * 0.3, p: r() * Math.PI * 2 }));
    const k = (2 * Math.PI) / 13;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let re = 0, im = 0;
      for (const w of W) { const ph = k * (x * Math.cos(w.a) + y * Math.sin(w.a)) + w.p; re += Math.cos(ph); im += Math.sin(ph); }
      th[y * N + x] = Math.atan2(im, re) + ALG.gauss(r) * 0.35;
    }
    return { th, cs: Float64Array.from(th, Math.cos), sn: Float64Array.from(th, Math.sin) };
  };
  /* 세 가지 듣는 자리(시연용 값). 전극 1,024개는 책의 N1 전극 수, 나머지는 단순화한 값 */
  ALG.TYPES = {
    inv: { name: '침습형', r: 0, gain: 1, noise: 0.35 },
    vas: { name: '혈관 속', r: 3, gain: 0.6, noise: 0.4 },
    non: { name: '비침습형', r: 4.5, gain: 0.3, noise: 0.12 },
  };
  ALG.KEYS = ['inv', 'vas', 'non'];
  ALG.chanPos = (key) => {
    const N = ALG.N;
    if (key === 'inv') { const P = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) P.push([x, y]); return P; }
    if (key === 'vas') return Array.from({ length: 16 }, (_, i) => { const t = i / 15; return [2 + t * 27, 9 + Math.sin(t * Math.PI) * 9]; });
    return Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return [15.5 + Math.cos(a) * 11, 15.5 + Math.sin(a) * 11]; });
  };
  ALG.channels = (key) => {
    const N = ALG.N, T = ALG.TYPES[key];
    return ALG.chanPos(key).map(([cx, cy]) => {
      if (!T.r) return { x: cx, y: cy, idx: [cy * N + cx], w: [1] };
      const idx = [], w = []; let s = 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const d2 = (x - cx) ** 2 + (y - cy) ** 2; if (d2 > 9 * T.r * T.r) continue;
        const g = Math.exp(-d2 / (2 * T.r * T.r)); idx.push(y * N + x); w.push(g); s += g;
      }
      return { x: cx, y: cy, idx, w: w.map((g) => g / s) };
    });
  };
  /** 의도 (u,v) — 크기 0(쉼)~1 — 에 따라 뉴런마다 50ms 동안의 발화 수를 뽑는다 */
  ALG.fire = (Sh, u, v, r, out) => {
    const n = Sh.th.length, a = Math.hypot(u, v) > 0.01 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const rate = Math.max(0.4, ALG.BASE + ALG.MOD * (u * Sh.cs[i] + v * Sh.sn[i]) + ALG.GLOB * a);
      out[i] = ALG.poisson(r, rate * ALG.DT);
    }
    return out;
  };
  /** 전극이 듣는 값: 주변 뉴런 발화의 가중 평균 × 감쇠 + 잡음 */
  ALG.listen = (key, ch, counts, r, out) => {
    const T = ALG.TYPES[key];
    for (let k = 0; k < ch.length; k++) {
      const c = ch[k]; let s = 0;
      for (let j = 0; j < c.idx.length; j++) s += c.w[j] * counts[c.idx[j]];
      out[k] = T.gain * s + T.noise * ALG.gauss(r);
    }
    return out;
  };
  ALG.solve3 = (A, y) => {
    const M = A.map((row, i) => [...row, y[i]]);
    for (let i = 0; i < 3; i++) {
      let p = i; for (let k = i + 1; k < 3; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
      [M[i], M[p]] = [M[p], M[i]];
      for (let k = i + 1; k < 3; k++) { const f = M[k][i] / M[i][i]; for (let j = i; j < 4; j++) M[k][j] -= f * M[i][j]; }
    }
    const x = [0, 0, 0];
    for (let i = 2; i >= 0; i--) { let s = M[i][3]; for (let j = i + 1; j < 3; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
    return x;
  };
  /** BCI 하나: 보정(방향을 알려 주고 64칸 생각하게 해서 전극마다 s ≈ a + b·u + c·v 를 최소제곱으로 맞춤) + 해독 */
  ALG.makeBCI = (key, seed = 27) => {
    const r = ALG.rng(seed * 7 + key.length), Sh = ALG.makeSheet(seed), ch = ALG.channels(key), K = ch.length;
    const counts = new Int32Array(Sh.th.length), s = new Float64Array(K);
    const X = [];
    for (let d = 0; d < 16; d++) for (let k = 0; k < 3; k++) X.push([Math.cos((d / 16) * Math.PI * 2), Math.sin((d / 16) * Math.PI * 2)]);
    for (let k = 0; k < 16; k++) X.push([0, 0]);
    const rec = X.map(([u, v]) => Float64Array.from(ALG.listen(key, ch, ALG.fire(Sh, u, v, r, counts), r, s)));
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    X.forEach(([u, v]) => { const f = [1, u, v]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += f[i] * f[j]; });
    const cal = ch.map((_, k) => {
      const y = [0, 0, 0]; X.forEach(([u, v], t) => { y[0] += rec[t][k]; y[1] += u * rec[t][k]; y[2] += v * rec[t][k]; });
      const [a, b, c] = ALG.solve3(A, y);
      let e = 0; X.forEach(([u, v], t) => { e += (rec[t][k] - a - b * u - c * v) ** 2; });
      return { a, b, c, v: Math.max(1e-4, e / (X.length - 3)) };
    });
    const B = {
      key, Sh, ch, cal, counts, s, r, calN: X.length,
      /** 한 칸(50ms): 의도 → 발화 → 전극 → 해독된 방향 */
      step(u, v) { ALG.fire(Sh, u, v, r, counts); ALG.listen(key, ch, counts, r, s); return B.decode(s); },
      /** 기록만 남긴다(해독은 나중에) */
      record(u, v, n) { const out = []; for (let k = 0; k < n; k++) { ALG.fire(Sh, u, v, r, counts); out.push(Float64Array.from(ALG.listen(key, ch, counts, r, s))); } return out; },
      decode(sig) {
        let m11 = 0, m12 = 0, m22 = 0, r1 = 0, r2 = 0;
        for (let k = 0; k < K; k++) {
          const q = cal[k], d = sig[k] - q.a, iv = 1 / q.v;
          m11 += q.b * q.b * iv; m12 += q.b * q.c * iv; m22 += q.c * q.c * iv; r1 += d * q.b * iv; r2 += d * q.c * iv;
        }
        const det = m11 * m22 - m12 * m12 || 1e-9;
        return [(m22 * r1 - m12 * r2) / det, (m11 * r2 - m12 * r1) / det];
      },
    };
    return B;
  };
  /* 커서: 해독된 방향을 속도로 쓴다(이전 속도와 부드럽게 섞음) */
  ALG.GAIN = 1.5; ALG.SMOOTH = 0.7; ALG.TR = 0.2; ALG.TMAX = 5; ALG.BOX = 1.2;
  ALG.cursorStep = (cur, d) => {
    cur.vx = ALG.SMOOTH * cur.vx + (1 - ALG.SMOOTH) * ALG.GAIN * d[0];
    cur.vy = ALG.SMOOTH * cur.vy + (1 - ALG.SMOOTH) * ALG.GAIN * d[1];
    cur.x = Math.max(-ALG.BOX, Math.min(ALG.BOX, cur.x + cur.vx * ALG.DT));
    cur.y = Math.max(-ALG.BOX, Math.min(ALG.BOX, cur.y + cur.vy * ALG.DT));
    return cur;
  };
  /** 머릿속 의도 = 지금 커서에서 목표 쪽(사람은 보면서 고쳐 생각한다) */
  ALG.intent = (cur, tx, ty) => { const dx = tx - cur.x, dy = ty - cur.y, L = Math.hypot(dx, dy); return L < 1e-6 ? [0, 0] : [dx / L, dy / L]; };
  ALG.newTrial = (k) => ({ k, tx: Math.cos((k * Math.PI) / 4), ty: Math.sin((k * Math.PI) / 4), cur: { x: 0, y: 0, vx: 0, vy: 0 }, t: 0, path: [[0, 0]], done: false, hit: false });
  /** 한 칸 진행. 끝나면 done */
  ALG.trialStep = (B, T) => {
    if (T.done) return null;
    const [u, v] = ALG.intent(T.cur, T.tx, T.ty), d = B.step(u, v);
    ALG.cursorStep(T.cur, d); T.t++; T.path.push([T.cur.x, T.cur.y]);
    if (Math.hypot(T.cur.x - T.tx, T.cur.y - T.ty) < ALG.TR) { T.done = true; T.hit = true; }
    else if (T.t * ALG.DT >= ALG.TMAX - 1e-9) T.done = true;
    return { u, v, d };
  };
  ALG.trial = (B, k) => { const T = ALG.newTrial(k); while (!T.done) ALG.trialStep(B, T); return { hit: T.hit, t: T.t * ALG.DT, path: T.path }; };
  ALG.test = (key, seed = 27, n = 24) => {
    const B = ALG.makeBCI(key, seed); let hit = 0, T = 0;
    for (let i = 0; i < n; i++) { const R = ALG.trial(B, i % 8); if (R.hit) { hit++; T += R.t; } }
    return { hit, n, rate: hit / n, meanT: hit ? T / hit : null };
  };
  ALG.angErr = (a, b) => { let e = Math.abs(a - b) % (2 * Math.PI); if (e > Math.PI) e = 2 * Math.PI - e; return e; };

  /* 같은 생각을 세 자리에서 듣기: 2ms 간격 1,000칸(2초), 0.6~1.4초에 ‘오른쪽으로’ 생각 */
  ALG.TRN = 1000; ALG.TRDT = 0.002; ALG.TRON = [300, 700];
  ALG.TRP = { inv: { r: 0, lp: 1, noise: 0.06, gain: 1 }, vas: { r: 3, lp: 5, noise: 0.004, gain: 0.6 }, non: { r: 4.5, lp: 20, noise: 0.002, gain: 0.3 } };
  ALG.KERNEL = [0, -1, -0.45, 0.5, 0.3, 0.12];   // 발화 한 번의 파형(아래로 꺼졌다 올라온다)
  ALG.trace = (key, seed = 27, sheetSeed = 27) => {
    const Sh = ALG.makeSheet(sheetSeed), r = ALG.rng(seed * 13 + key.length), P = ALG.TRP[key], N = ALG.N;
    let best = -1, bs = -9;
    for (let y = 10; y < 22; y++) for (let x = 10; x < 22; x++) { const i = y * N + x; if (Sh.cs[i] > bs) { bs = Sh.cs[i]; best = i; } }
    const bx = best % N, by = (best / N) | 0, pool = [], w = [], R = P.r || 1; let sw = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const d2 = (x - bx) ** 2 + (y - by) ** 2; if (d2 > 9 * R * R) continue;
      const i = y * N + x, g = P.r ? Math.exp(-d2 / (2 * R * R)) : (i === best ? 1 : 0.06); pool.push(i); w.push(g); sw += g;
    }
    if (P.r) for (let j = 0; j < w.length; j++) w[j] /= sw;
    const K = ALG.KERNEL, raw = new Float64Array(ALG.TRN + K.length), spikes = [];
    for (let j = 0; j < pool.length; j++) {
      const i = pool[j]; let last = -9;
      for (let t = 0; t < ALG.TRN; t++) {
        const on = t >= ALG.TRON[0] && t < ALG.TRON[1];
        const rate = Math.max(0.4, ALG.BASE + (on ? ALG.MOD * Sh.cs[i] + ALG.GLOB : 0));
        if (t - last > 3 && r() < rate * ALG.TRDT) { last = t; if (i === best) spikes.push(t); for (let q = 0; q < K.length; q++) raw[t + q] += w[j] * K[q]; }
      }
    }
    const y = new Float64Array(ALG.TRN);
    for (let t = 0; t < ALG.TRN; t++) { let s = 0, c = 0; for (let q = Math.max(0, t - P.lp + 1); q <= t; q++) { s += raw[q]; c++; } y[t] = (P.gain * s) / c + P.noise * ALG.gauss(r); }
    const med = (a) => { const b = Array.from(a).sort((p, q) => p - q); return b[b.length >> 1]; };
    const rest = y.slice(0, ALG.TRON[0]), m = med(rest), sd = med(rest.map((v) => Math.abs(v - m))) / 0.6745;
    const z = Float64Array.from(y, (v) => (v - m) / sd);
    const th = -5, det = [];   // 발화 = 잡음의 5배보다 깊은 골짜기
    for (let t = 1; t < ALG.TRN - 1; t++) if (z[t] < th && z[t] <= z[t - 1] && z[t] < z[t + 1] && (!det.length || t - det[det.length - 1] > 3)) det.push(t);
    const used = new Set(); let hit = 0;
    for (const s of spikes) { const d = det.find((q) => !used.has(q) && Math.abs(q - s - 1) <= 2); if (d !== undefined) { used.add(d); hit++; } }
    return { z, spikes, det, hit, fa: det.length - hit, pool: pool.length };
  };

  /* 생각으로 비밀번호: 숫자 1~8을 8방향에(1이 위, 시계 방향) */
  ALG.digitAng = (d) => Math.PI / 2 - ((d - 1) * Math.PI) / 4;
  ALG.PIN_BINS = 12;
  /** 기록(전극 신호 여러 칸)을 해독기에 넣어 평균 방향 → 가장 가까운 숫자 */
  ALG.readDigit = (B, rec) => {
    let u = 0, v = 0; for (const s of rec) { const d = B.decode(s); u += d[0]; v += d[1]; }
    const a = Math.atan2(v, u); let best = 1, be = 9;
    for (let d = 1; d <= 8; d++) { const e = ALG.angErr(a, ALG.digitAng(d)); if (e < be) { be = e; best = d; } }
    return best;
  };
  D.ch27 = ALG;
  if (typeof document === 'undefined' || !document.createElementNS) return;   // node 검증용

  const DIRN = ['오른쪽', '오른쪽 위', '위', '왼쪽 위', '왼쪽', '왼쪽 아래', '아래', '오른쪽 아래'];

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 0% 100%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 2.0 }), 0.5)
        .from($('.cv-base', el), { opacity: 0, duration: 0.6 }, 0.9)
        .from($('.cv-pen', el), { scale: 0, transformOrigin: '50% 50%', duration: 0.4, ease: 'back.out(3)' }, 1.0);
      pen(tl, $('.cv-ring path', el), 2.4, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.8)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.6)
        .from($('.cv-wl', el), { opacity: 0, y: 14, duration: 0.5 }, 3.1);
      tap(tl, $('.cv-note', el), 3.4);
      return [tl];
    },
    live(el) {
      /* 펜 기록계: 종이는 왼쪽으로 흐르고 펜은 오른쪽 끝에서 긋는다. 마우스를 움직인 만큼 ‘생각’이 커진다 */
      const line = $('.cv-line', el), penC = $('.cv-pen', el), X0 = 960, X1 = 1860, Y = 214, STEP = 4, M = (X1 - X0) / STEP;
      const buf = new Array(M + 1).fill(0);
      let e = 0, lx = D.pointer.x, ly = D.pointer.y, ph = 0, sp = 0, acc = 0, last = performance.now();
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
        const v = Math.hypot(D.pointer.x - lx, D.pointer.y - ly); lx = D.pointer.x; ly = D.pointer.y;
        e = Math.min(1, e * Math.pow(0.25, dt) + v * 0.0016);
        if (now - D.pointer.moved > 3000 && (now % 4200) < 900) e = Math.max(e, 0.55);   // 가만히 두면 가끔 혼자 ‘생각’한다
        acc += dt * 60;
        while (acc >= 1) {
          acc -= 1; ph += 0.33;
          let y = Math.sin(ph) * (6 + 10 * e) + Math.sin(ph * 0.37) * 4 + (Math.random() - 0.5) * (3 + 10 * e);
          if (sp > 0) { y += sp % 2 ? 34 * e + 6 : -(44 * e + 8); sp--; }
          else if (Math.random() < 0.02 + 0.22 * e) sp = 3;
          buf.shift(); buf.push(Math.max(-46, Math.min(46, y)));
        }
        let d = '';
        for (let i = 0; i <= M; i++) d += (i ? 'L' : 'M') + (X0 + i * STEP) + ' ' + (Y - buf[i]).toFixed(1);
        line.setAttribute('d', d); penC.setAttribute('cy', (Y - buf[M]).toFixed(1));
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 02 뇌혈관 속의 칩 ═════════ */
  D.define('jackson', {
    build(el) {
      const path = $('.jk-line path', el), svg = $('.jk-line', el), L = path.getTotalLength();
      const at = (x) => { let a = 0, b = L; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (path.getPointAtLength(m).x < x) a = m; else b = m; } return a; };
      const XS = [230, 800, 1390], fr = XS.map((x) => at(x) / L);
      const dots = XS.map((x, i) => { const p = path.getPointAtLength(fr[i] * L); return S(svg, 'circle', { cx: p.x, cy: p.y, r: 16 }); });
      const st = $$('.jk-st', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.jk-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.jk-who', el), { x: -40, opacity: 0, duration: 0.6 }, 0.4)
        .add(D.count($('.jk-who b', el), 0, 65, 1.0, (v) => String(Math.round(v)), 'power2.out'), 0.5)
        .from($('.jk-ill', el), { opacity: 0, x: 80, duration: 1.0, ease: 'power3.out' }, 0.3)
        .fromTo(path, { strokeDashoffset: 1.02 }, { strokeDashoffset: 1 - fr[0] - 0.02, autoRound: false, duration: 0.6, ease: 'power2.inOut' }, 0.9)
        .from(dots[0], { attr: { r: 0 }, duration: 0.35, ease: 'back.out(3)' }, 1.4);
      tap(tl, st[0], 1.5); hl(tl, $('.hl', st[0]), 1.9);
      tl.from($('.jk-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.2);
      const s1 = D.tl();
      s1.fromTo(path, { strokeDashoffset: 1 - fr[0] - 0.02 }, { strokeDashoffset: 1 - fr[1] - 0.02, autoRound: false, duration: 0.7, ease: 'power2.inOut' }, 0)
        .from(dots[1], { attr: { r: 0 }, duration: 0.35, ease: 'back.out(3)' }, 0.6);
      tap(s1, st[1], 0.7); hl(s1, $('.hl', st[1]), 1.1);
      const s2 = D.tl();
      s2.fromTo(path, { strokeDashoffset: 1 - fr[1] - 0.02 }, { strokeDashoffset: 0, autoRound: false, duration: 0.8, ease: 'power2.inOut' }, 0)
        .from(dots[2], { attr: { r: 0 }, duration: 0.35, ease: 'back.out(3)' }, 0.55)
        .call(() => dots[2].classList.add('on'), null, 0.6);
      tap(s2, st[2], 0.7); hl(s2, $('.hl', st[2]), 1.1);
      dots[0].classList.add('on');
      return [tl, s1, s2];
    },
    step(n, c) { $$('.jk-line circle', c.el)[2].classList.toggle('on', n >= 2); },
    enter(el, c, { atEnd }) { c.el = el; $$('.jk-line circle', el)[2].classList.toggle('on', !!atEnd); },
  });

  /* ═════════ 03 생각만으로 체스를 ═════════ */
  D.define('noland', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.add(D.typed($('.nl-qt', el), { dur: 2.4 }), 0.2)
        .from($('.nl-q small', el), { opacity: 0, x: -20, duration: 0.5 }, 2.4)
        .from($('.nl-ill', el), { opacity: 0, y: 60, duration: 1.0, ease: 'power3.out' }, 0.4)
        .fromTo($('.nl-ill', el), { rotation: 0 }, { rotation: -1.5, duration: 1.6, ease: 'sine.inOut' }, 1.2);
      const s1 = D.tl();
      s1.from($('.nl-lead', el), { opacity: 0, y: 20, duration: 0.5 }, 0);
      tap(s1, $$('.nl-a', el), 0.3, { stagger: 0.18 });
      const s2 = D.tl(), olds = $$('.nl-old s', el);
      s2.from(olds, { opacity: 0, y: 16, stagger: 0.08, duration: 0.35 }, 0)
        .fromTo(olds, { '--k': 0 }, { '--k': 1, stagger: 0.16, duration: 0.3, ease: 'power2.in' }, 0.5)
        .from($('.nl-end h2', el), { opacity: 0, y: 40, duration: 0.7 }, 1.2)
        .from($('.nl-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 04 손가락에서 뇌파로 ═════════ */
  const ERAS = [
    { y: '1940년대', nm: '에니악 ENIAC', tx: '최초의 컴퓨터. <span class="hl">수천 개의 케이블</span>을 물리적으로 꽂고 빼야 했습니다.', say: '케이블 수천 개를 다시 꽂아 회로를 바꾼다', ic: 'cable', gap: 1180 },
    { y: '1960년대', nm: '키보드', tx: '인간은 <span class="hl">문자라는 코드</span>로 기계와 대화하기 시작했습니다.', say: '<span class="mono">MOVE E2 E4</span> 를 한 글자씩 친다', ic: 'key', gap: 960 },
    { y: '1984', nm: '매킨토시 · 마우스', tx: '마우스와 그래픽 인터페이스가 대중화되면서 <span class="hl">‘클릭’이라는 직관적 행위</span>가 입력 방식으로.', say: '말 그림을 누르고 · 끌고 · 놓는다', ic: 'mouse', gap: 760 },
    { y: '2007', nm: '아이폰 · 터치', tx: '아이폰이 등장하면서 <span class="hl">터치의 시대</span>가 열렸습니다.', say: '손가락으로 말을 톡 밀어 옮긴다', ic: 'touch', gap: 570 },
    { y: '2022', nm: '챗GPT · 프롬프트', tx: '<span class="hl">‘프롬프트’라는 텍스트 대화</span>를 통해 AI와 소통하는 시대에 진입했습니다.', say: '“폰을 두 칸 앞으로 옮겨 줘”라고 쓴다', ic: 'chat', gap: 400 },
    { y: '그리고 지금', nm: '생각 그 자체', tx: '키보드도 마우스도 터치스크린도 음성명령도 아닌, <span class="hl">생각 그 자체가 인터페이스</span>가 되는 시대의 문이 열리고 있습니다.', say: '그냥 — 생각한다', ic: 'wave', gap: 230 },
  ];
  D.define('history', {
    build(el, c) {
      const svg = $('.hs-bridge', el), track = $('.hs-track', el), knob = $('.hs-knob', el), fill = $('.hs-fill', el), stops = $('.hs-stops', el);
      const CX = 840, CY = 150;
      const span = S(svg, 'path', { class: 'hb-span' });
      const head = S(svg, 'g', { class: 'hb-head' });
      S(head, 'path', { d: 'M-70 120C-92 70-88-6-50-44C-16-78 46-76 74-40C92-16 94 10 88 30L104 58L84 64C86 84 80 100 60 100H40V120Z' });
      S(head, 'path', { class: 'hb-brain', d: 'M-48-12C-46-40-14-54 10-46C30-58 62-40 56-14C70 2 52 22 34 18C22 34-8 34-18 20C-40 26-58 8-48-12' });
      const mach = S(svg, 'g', { class: 'hb-mach' });
      S(mach, 'rect', { x: -86, y: -70, width: 172, height: 124, rx: 10 });
      S(mach, 'rect', { class: 'scr', x: -70, y: -56, width: 140, height: 96, rx: 4 });
      S(mach, 'path', { d: 'M-20 54L-30 92M20 54L30 92M-56 94H56' });
      const lbH = S(svg, 'text', { class: 'hb-lb', 'text-anchor': 'middle' }); lbH.textContent = '사람의 생각';
      const lbM = S(svg, 'text', { class: 'hb-lb', 'text-anchor': 'middle' }); lbM.textContent = '기계';
      /* 시대마다의 매개물(가운데 그림). 모두 pathLength=1 로 펜처럼 그린다 */
      const IC = {
        cable: ['M-120-70H120V70H-120Z', 'M-96-46h0M-66-46h0M-36-46h0M-6-46h0M24-46h0M54-46h0M84-46h0M-96 46h0M-66 46h0M-36 46h0M-6 46h0M24 46h0M54 46h0M84 46h0', 'o:M-96-46C-80 40-10-20 24 46', 'o:M-36-46C-20 30 60 20 84 46', 's:M54-46C40 0-90 10-66 46'],
        key: ['M-130-50H130V50H-130Z', 'M-112-32h28v20h-28zM-76-32h28v20h-28zM-40-32h28v20h-28zM-4-32h28v20h-28zM32-32h28v20h-28zM68-32h28v20h-28zM104-32h12', 'M-104-4h28v20h-28zM-68-4h28v20h-28zM-32-4h28v20h-28zM4-4h28v20h-28zM40-4h28v20h-28zM76-4h28v20h-28z', 'o:M-60 26H60'],
        mouse: ['M-40-20C-40-70 40-70 40-20V40C40 80-40 80-40 40Z', 'M-40-6H40M0-62V-6', 'o:M70-80L70-20L84-34L96-8L104-12L92-38L110-40Z'],
        touch: ['M-56-100H56V100H-56Z', 'M-56-76H56M-56 76H56', 's:M-40-60H40V60H-40Z', 'o:M30 120C20 90 6 60 0 30C-4 14 14 10 20 26L28 46C30 20 52 22 54 40C60 30 76 36 76 52C84 48 96 56 94 72C92 96 84 110 80 120'],
        chat: ['M-130-62H130V40H-20L-60 76V40H-130Z', 'M-104-34H104M-104-8H70', 'o:M-104 18H20'],
        wave: [],
      };
      c.icons = {};
      for (const k in IC) {
        const g = S(svg, 'g', { class: 'hb-ic', transform: `translate(${CX} ${CY})` });
        IC[k].forEach((d) => { const [cl, dd] = d.includes(':') ? d.split(':') : ['', d]; S(g, 'path', { d: dd, pathLength: 1, class: cl, 'stroke-dasharray': '1 2' }); });
        c.icons[k] = g;
      }
      const wave = S(c.icons.wave, 'path', { class: 'o', pathLength: 1, 'stroke-dasharray': '1 2' });
      /* 트랙 */
      ERAS.forEach((e, i) => { const b = document.createElement('button'); b.className = 'hs-stop'; b.dataset.i = i; b.style.left = (i / 5) * 100 + '%'; b.innerHTML = `<i></i><b>${e.y}</b>`; stops.appendChild(b); });
      const stopEls = $$('.hs-stop', el), TW = 1520;
      c.layout = (gap) => {
        const hx = CX - gap / 2 - 110, mx = CX + gap / 2 + 110;
        gsap.set(head, { x: hx, y: CY }); gsap.set(mach, { x: mx, y: CY - 10 });
        lbH.setAttribute('x', hx); lbH.setAttribute('y', CY - 100); lbM.setAttribute('x', mx); lbM.setAttribute('y', CY - 100);
        span.setAttribute('d', `M${hx + 110} ${CY}H${mx - 90}`);
        let d = ''; const n = 60, a = gap / 2 + 4;
        for (let i = 0; i <= n; i++) { const x = -a + (2 * a * i) / n; d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + (Math.sin((i / n) * Math.PI * 6) * 26).toFixed(1); }
        wave.setAttribute('d', d);
      };
      c.gap = ERAS[0].gap; c.era = -1; c.f = 0;
      c.set = (i, anim = true) => {
        if (i === c.era) return; const prev = c.era; c.era = i; const E = ERAS[i];
        stopEls.forEach((b, k) => b.classList.toggle('on', k <= i));
        $('.hs-yr', el).textContent = E.y; $('.hs-nm', el).textContent = E.nm; $('.hs-tx', el).innerHTML = E.tx; $('.hs-say', el).innerHTML = E.say;
        $('.hs-ill', el).style.opacity = i === 0 ? 1 : 0.22;
        if (c.gtw) c.gtw.kill();
        const o = { g: c.gap };
        c.gtw = gsap.to(o, { g: E.gap, duration: anim ? 0.7 : 0, ease: 'power3.inOut', onUpdate() { c.gap = o.g; c.layout(o.g); } });
        if (!anim) { c.gap = E.gap; c.layout(E.gap); }
        for (const k in c.icons) {
          const g = c.icons[k], on = k === E.ic;
          gsap.killTweensOf($$('path', g));
          if (on) { gsap.set(g, { opacity: 1 }); gsap.fromTo($$('path', g), { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, autoRound: false, duration: anim ? 0.6 : 0, stagger: anim ? 0.08 : 0, ease: 'power2.out', delay: anim ? 0.2 : 0 }); }
          else gsap.set(g, { opacity: 0 });
        }
        if (anim) { gsap.fromTo([$('.hs-era', el), $('.hs-ask', el)], { y: 10, opacity: 0.2 }, { y: 0, opacity: 1, duration: 0.35, stagger: 0.06 }); if (prev >= 0) D.sfx('flip'); }
        hl(gsap.timeline(), $$('.hs-tx .hl', el), anim ? 0.25 : 0, { duration: anim ? 0.5 : 0.01 });
      };
      c.setF = (f, snap) => {
        c.f = D.clamp(f, 0, 1);
        const i = Math.round(c.f * 5), ff = snap ? i / 5 : c.f;
        gsap.set(knob, { x: ff * TW }); gsap.set(fill, { scaleX: ff });
        c.set(i);
      };
      let drag = false;
      const at = (e) => { const r = track.getBoundingClientRect(); c.user = true; c.setF((e.clientX - r.left) / r.width, false); };
      track.addEventListener('pointerdown', (e) => { if (e.target.closest('.hs-stop')) return; drag = true; track.setPointerCapture(e.pointerId); at(e); });
      track.addEventListener('pointermove', (e) => { if (drag) at(e); });
      const up = () => { if (!drag) return; drag = false; c.setF(Math.round(c.f * 5) / 5, true); };
      track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
      stops.addEventListener('click', (e) => { const b = e.target.closest('.hs-stop'); if (!b) return; c.user = true; c.setF(+b.dataset.i / 5, true); });
      c.setF(0, true);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.hs-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.hs-ill', el), { opacity: 0, x: 60, duration: 0.9 }, 0.3)
        .from([head, mach], { scale: 0, transformOrigin: '50% 50%', stagger: 0.12, duration: 0.5, ease: 'back.out(2)' }, 0.5)
        .from(span, { opacity: 0, duration: 0.4 }, 0.8)
        .from($('.hs-era', el), { x: 40, opacity: 0, duration: 0.5 }, 0.6)
        .from($('.hs-ask', el), { y: 30, opacity: 0, duration: 0.5 }, 0.9)
        .from(track, { opacity: 0, y: 20, duration: 0.5 }, 1.0)
        .from($('.hs-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.4)
        .from($('.hs-src', el), { opacity: 0, duration: 0.5 }, 1.4);
      return [tl];
    },
    enter(el, c, { atEnd }) { c.user = false; c.era = -1; c.setF(atEnd ? 1 : 0, true); },
    live(el, c) {
      /* 손대지 않으면 한 번 천천히 시대를 넘겨 준다 */
      const calls = [];
      for (let i = 1; i <= 5; i++) calls.push(gsap.delayedCall(2.4 + i * 1.9, () => { if (!c.user && c.era === i - 1) c.setF(i / 5, true); }));
      return () => calls.forEach((d) => d.kill());
    },
  });

  /* ═════════ 05 세 가지 길 ═════════ */
  const ROUTE = {
    none: { h: '세 가지 길', p: 'BCI는 뇌 신호를 읽는 <span class="hl">위치와 방법</span>에 따라 여러 가지 방식이 있습니다.', ex: '' },
    inv: { h: '침습형', p: '뇌의 피질(표면)이나 안쪽에 전극을 직접 심는 방식. <span class="hl">뇌세포 바로 옆에서</span> 신호를 듣기 때문에 가장 정확하고 선명한 신호를 얻을 수 있습니다.', ex: '대표 사례 · 뉴럴링크' },
    vas: { h: '혈관을 타는 방식', p: '혈관을 따라 전극을 밀어넣습니다. <span class="hl">뇌를 절개할 필요 없이</span> 목의 경정맥을 통해 카테터를 삽입해, 뇌의 운동 피질 인근 혈관에 전극을 설치합니다.', ex: '대표 사례 · 싱크론의 스텐트로드' },
    non: { h: '비침습형', p: '<span class="hl">머리 표면에 센서</span>를 붙여서 뇌파를 읽는 방식. 병원에서 뇌전도 검사하는 방식과 유사한 헤드셋 형태입니다.', ex: '머리 표면 · 헤드셋 형태' },
  };
  D.define('routes', {
    build(el, c) {
      const svg = $('.rt-head', el);
      S(svg, 'path', { class: 'hd-skin', d: 'M330 820C336 760 330 712 300 676C226 640 162 560 150 450C136 300 230 120 430 92C620 66 770 190 780 360C786 430 770 470 800 520C818 548 806 566 776 572C786 604 778 626 760 640C770 666 760 690 730 700C700 710 668 708 640 712C620 740 616 780 620 820' });
      S(svg, 'path', { class: 'hd-skull', d: 'M218 520C186 440 186 330 236 250C300 152 420 120 520 132C640 148 726 240 738 360C742 400 736 440 724 470' });
      S(svg, 'path', { class: 'hd-brain', d: 'M246 500C212 430 214 330 262 262C318 184 420 160 512 170C616 182 690 256 702 360C710 430 680 490 620 520C560 548 500 540 460 560C410 584 340 576 300 552C276 538 258 522 246 500Z' });
      ['M300 300C340 280 360 320 400 300', 'M440 230C470 260 520 240 540 270', 'M560 330C600 320 620 360 660 350', 'M300 420C340 410 360 450 410 440', 'M460 380C500 360 520 400 560 390', 'M480 480C520 470 540 500 580 490', 'M380 360C390 330 420 330 430 310'].forEach((d) => S(svg, 'path', { class: 'hd-fold', d }));
      const motor = S(svg, 'path', { class: 'hd-motor', d: 'M380 182C420 168 470 166 520 176' });
      const vein = S(svg, 'path', { class: 'hd-vein', d: 'M470 820C474 760 470 720 440 680C400 640 300 600 266 520C236 450 232 360 270 280C310 200 380 150 446 142' });
      const T = (x, y, t, o) => { const e = S(svg, 'text', { class: 'hd-lb' + (o ? ' o' : ''), x, y }); e.textContent = t; return e; };
      T(64, 300, '두개골'); S(svg, 'path', { class: 'hd-fold', d: 'M150 290L200 282' });
      T(560, 120, '운동 피질', true); S(svg, 'path', { class: 'hd-fold', d: 'M556 130L512 166' });
      T(500, 790, '목의 경정맥'); T(560, 470, '뇌');
      /* 길 세 개 */
      const R = {};
      R.inv = { route: S(svg, 'path', { class: 'hd-route', pathLength: 1, d: 'M470 -20V60C470 110 466 150 466 200' }), set: S(svg, 'g', { class: 'hd-set' }) };
      S(R.inv.set, 'path', { class: 'hd-cut', d: 'M432 108C452 96 488 96 508 108' });
      for (let i = 0; i < 7; i++) { const x = 432 + i * 12; S(R.inv.set, 'path', { class: 'zm-th', d: `M466 150C${x} 166 ${x} 186 ${x} ${200 + (i % 3) * 8}`, style: 'stroke-width:2.5' }); S(R.inv.set, 'circle', { class: 'hd-el', cx: x, cy: 200 + (i % 3) * 8, r: 5 }); }
      R.vas = { route: S(svg, 'path', { class: 'hd-route', pathLength: 1, d: 'M470 840C474 760 470 720 440 680C400 640 300 600 266 520C236 450 232 360 270 280C310 200 370 158 420 150' }), set: S(svg, 'g', { class: 'hd-set' }) };
      const mesh = S(R.vas.set, 'g', { transform: 'translate(410 152) rotate(-14)' });
      S(mesh, 'rect', { class: 'hd-mesh', x: -40, y: -14, width: 80, height: 28, rx: 12 });
      S(mesh, 'path', { class: 'hd-mesh', d: 'M-30-14L-10 14M-10-14L10 14M10-14L30 14M-30 14L-10-14M-10 14L10-14M10 14L30-14' });
      [-30, -10, 10, 30].forEach((x) => S(mesh, 'circle', { class: 'hd-el', cx: x, cy: 0, r: 5 }));
      R.non = { route: S(svg, 'path', { class: 'hd-route', pathLength: 1, d: 'M150 470C120 300 230 70 430 58C640 46 790 180 800 370' }), set: S(svg, 'g', { class: 'hd-set' }) };
      [[168, 380], [210, 230], [320, 120], [460, 80], [610, 104], [730, 210], [790, 330]].forEach(([x, y]) => S(R.non.set, 'circle', { class: 'hd-sen', cx: x, cy: y, r: 15 }));
      c.R = R; c.cur = 'none';
      c.select = (k, anim = true) => {
        c.cur = k;
        $$('.rt-tab', el).forEach((b) => b.classList.toggle('on', b.dataset.k === k));
        for (const q of ALG.KEYS) {
          const on = q === k; gsap.killTweensOf([R[q].route, R[q].set]);
          if (on) { gsap.fromTo(R[q].route, { strokeDashoffset: 1 }, { strokeDashoffset: 0, autoRound: false, duration: anim ? 1.1 : 0, ease: 'power2.inOut' }); gsap.fromTo(R[q].set, { opacity: 0 }, { opacity: 1, duration: anim ? 0.4 : 0, delay: anim ? 0.9 : 0 }); }
          else { gsap.set(R[q].route, { strokeDashoffset: 1 }); gsap.set(R[q].set, { opacity: 0 }); }
        }
        const Rt = ROUTE[k];
        $('.rt-h', el).textContent = Rt.h; $('.rt-p', el).innerHTML = Rt.p; $('.rt-ex', el).textContent = Rt.ex;
        if (anim) { gsap.fromTo($('.rt-card', el), { rotation: 4, y: 14, opacity: 0.3 }, { rotation: 1, y: 0, opacity: 1, duration: 0.45, ease: 'back.out(2)' }); D.sfx('flip'); }
        hl(gsap.timeline(), $$('.rt-p .hl', el), anim ? 0.35 : 0, { duration: anim ? 0.6 : 0.01 });
      };
      $('.rt-tabs', el).addEventListener('click', (e) => { const b = e.target.closest('.rt-tab'); if (b) c.select(b.dataset.k); });
      c.select('none', false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.hd-skin, .hd-skull, .hd-brain', svg), { opacity: 0, scale: 0.94, transformOrigin: '50% 50%', stagger: 0.12, duration: 0.6 }, 0.2)
        .from($$('.hd-fold, .hd-lb', svg), { opacity: 0, stagger: 0.03, duration: 0.3 }, 0.7)
        .from(motor, { opacity: 0, duration: 0.5 }, 0.9)
        .from(vein, { opacity: 0, duration: 0.5 }, 1.0)
        .from($$('.rt-tab', el), { x: -60, opacity: 0, stagger: 0.1, duration: 0.5, clearProps: 'transform,opacity' }, 0.6);
      tap(tl, $('.rt-card', el), 1.0, { rotation: 6 });
      tl.from($('.rt-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.4);
      const s1 = D.tl().call(() => { if (D.step === 1) c.select('inv'); }, null, 0.01).to({}, { duration: 1.2 });
      const s2 = D.tl().call(() => { if (D.step === 2) c.select('vas'); }, null, 0.01).to({}, { duration: 1.2 });
      const s3 = D.tl().call(() => { if (D.step === 3) c.select('non'); }, null, 0.01).from($('.rt-foot', el), { opacity: 0, y: 20, duration: 0.5 }, 0.6);
      hl(s3, $('.rt-foot .hl', el), 1.0);
      return [tl, s1, s2, s3];
    },
    step(n, c, fwd) { if (!fwd) c.select(['none', 'inv', 'vas', 'non'][n], false); },
    enter(el, c, { atEnd }) { c.select(atEnd ? 'non' : 'none', false); },
  });

  /* ═════════ 06 세 개의 귀 ═════════ */
  D.define('ears', {
    build(el, c) {
      const rows = $$('.ea-row', el), W = 1040, H = 150;
      c.rows = rows.map((row) => {
        const svg = $('.ea-tr', row);
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        S(svg, 'rect', { class: 'ea-on', x: (ALG.TRON[0] / ALG.TRN) * W, y: 0, width: ((ALG.TRON[1] - ALG.TRON[0]) / ALG.TRN) * W, height: H });
        const ln = S(svg, 'path', { class: 'ea-ln', pathLength: 1, 'stroke-dasharray': '1 2' });
        const sp = S(svg, 'g'), dt = S(svg, 'g');
        return { row, svg, ln, sp, dt, b: $('.ea-read b', row), s: $('.ea-read span', row) };
      });
      c.seed = 1;
      c.run = (anim = true) => {
        ALG.KEYS.forEach((k, i) => {
          const R = ALG.trace(k, c.seed * 31 + i), X = (t) => ((t / ALG.TRN) * W).toFixed(1), Y = (z) => (H / 2 - D.clamp(z, -15, 15) * 4.6).toFixed(1);
          const o = c.rows[i]; let d = '';
          for (let t = 0; t < ALG.TRN; t++) d += (t ? 'L' : 'M') + X(t) + ' ' + Y(R.z[t]);
          o.ln.setAttribute('d', d); o.sp.innerHTML = ''; o.dt.innerHTML = '';
          R.spikes.forEach((t) => S(o.sp, 'line', { class: 'ea-sp', x1: X(t + 1), x2: X(t + 1), y1: 2, y2: 14 }));
          R.det.forEach((t) => S(o.dt, 'circle', { class: 'ea-dt', cx: X(t), cy: Y(R.z[t]), r: 4 }));
          o.b.textContent = `${R.hit}/${R.spikes.length}`;
          o.s.textContent = R.hit >= R.spikes.length * 0.8 ? '뉴런 하나의 발화를 가려냈다' : R.hit ? '거의 묻혀 버렸다' : '하나하나는 묻혀 버렸다';
          gsap.killTweensOf(o.ln);
          gsap.fromTo(o.ln, { strokeDashoffset: 1 }, { strokeDashoffset: 0, autoRound: false, duration: anim ? 1.4 : 0, ease: 'none', delay: anim ? i * 0.15 : 0 });
          gsap.fromTo([o.sp, o.dt], { opacity: 0 }, { opacity: 1, duration: anim ? 0.4 : 0, delay: anim ? 1.4 + i * 0.15 : 0 });
        });
      };
      el.addEventListener('click', (e) => { if (e.target.closest('[data-act=think]')) { c.seed++; c.run(true); D.sfx('lamp'); } });
      c.run(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ea-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ea-lead', el), { opacity: 0, y: 20, duration: 0.6 }, 0.4)
        .from(rows, { x: 80, opacity: 0, stagger: 0.12, duration: 0.6 }, 0.3)
        .from([$('.ea-axis', el), $('.ea-ctl', el), $('.ea-src', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.5 }, 0.8)
        .call(() => c.run(true), null, 0.7);
      hl(tl, $('.ea-lead .hl', el), 1.0);
      return [tl];
    },
    enter(el, c) { c.seed = 1; },
  });

  /* ═════════ 07 생각을 커서로 ═════════ */
  D.define('decode', {
    build(el, c) {
      const ar = $('.dc-arena', el), cv = $('.dc-brain canvas', el), ctx = cv.getContext('2d'), log = $('.dc-log', el), U = 300;
      c.B = {}; c.key = 'inv';
      S(ar, 'circle', { class: 'ar-bg', r: 370 });
      S(ar, 'circle', { class: 'ar-ring', r: U });
      S(ar, 'circle', { class: 'ar-ring', r: 6 });
      c.tg = Array.from({ length: 8 }, (_, k) => {
        const a = (k * Math.PI) / 4, x = Math.cos(a) * U, y = -Math.sin(a) * U;
        const t = S(ar, 'circle', { class: 'ar-t', cx: x, cy: y, r: ALG.TR * U, 'data-k': k });
        S(ar, 'text', { class: 'ar-tn', x, y: y + 8, 'text-anchor': 'middle' }).textContent = k + 1;
        return t;
      });
      const oldG = S(ar, 'g'), path = S(ar, 'path', { class: 'ar-path' });
      const intL = S(ar, 'line', { class: 'ar-int' }), decL = S(ar, 'line', { class: 'ar-dec' });
      const cur = S(ar, 'circle', { class: 'ar-cur', r: 17, cx: 0, cy: 0 });
      c.bci = () => (c.B[c.key] = c.B[c.key] || ALG.makeBCI(c.key, 27));
      c.drawBrain = (B) => {
        const N = ALG.N, cs = 640 / N, red = D.color('red'), ink = D.color('ink'), sky = D.color('sky');
        ctx.clearRect(0, 0, 640, 640);
        for (let i = 0; i < N * N; i++) {
          const x = (i % N + 0.5) * cs, y = (((i / N) | 0) + 0.5) * cs, n = B.counts[i];
          ctx.globalAlpha = n ? 0.95 : 0.16; ctx.fillStyle = n ? red : ink;
          ctx.beginPath(); ctx.arc(x, y, n ? 4.5 + n * 2.2 : 3.4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1; ctx.strokeStyle = ink;
        if (c.key === 'inv') { ctx.lineWidth = 1; ctx.globalAlpha = 0.25; for (let i = 0; i < N * N; i++) { ctx.beginPath(); ctx.arc((i % N + 0.5) * cs, (((i / N) | 0) + 0.5) * cs, 8, 0, Math.PI * 2); ctx.stroke(); } }
        else {
          const r = ALG.TYPES[c.key].r * cs * 1.15;
          if (c.key === 'vas') { ctx.globalAlpha = 0.45; ctx.strokeStyle = sky; ctx.lineWidth = 26; ctx.lineCap = 'round'; ctx.beginPath(); B.ch.forEach((q, i) => { const x = (q.x + 0.5) * cs, y = (q.y + 0.5) * cs; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke(); ctx.strokeStyle = ink; }
          ctx.globalAlpha = 0.8; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
          B.ch.forEach((q, k) => {
            const x = (q.x + 0.5) * cs, y = (q.y + 0.5) * cs, lev = D.clamp((B.s[k] - B.cal[k].a) / (Math.abs(B.cal[k].b) + Math.abs(B.cal[k].c) + 1e-6), -1, 1);
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
            ctx.save(); ctx.setLineDash([]); ctx.globalAlpha = 0.2 + 0.5 * Math.max(0, lev); ctx.fillStyle = red; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill(); ctx.restore();
          });
          ctx.setLineDash([]);
        }
        ctx.globalAlpha = 1;
      };
      const P = (x, y) => [x * U, -y * U];
      c.drawCur = (T, d, it) => {
        const [x, y] = P(T ? T.cur.x : 0, T ? T.cur.y : 0);
        cur.setAttribute('cx', x); cur.setAttribute('cy', y);
        if (T) path.setAttribute('d', T.path.map(([a, b], i) => `${i ? 'L' : 'M'}${(a * U).toFixed(1)} ${(-b * U).toFixed(1)}`).join(''));
        if (it) { intL.setAttribute('x1', x); intL.setAttribute('y1', y); intL.setAttribute('x2', x + it[0] * 110); intL.setAttribute('y2', y - it[1] * 110); intL.style.opacity = 1; } else intL.style.opacity = 0;
        if (d) { const m = Math.min(1.6, Math.hypot(d[0], d[1])), a = Math.atan2(d[1], d[0]); decL.setAttribute('x1', x); decL.setAttribute('y1', y); decL.setAttribute('x2', x + Math.cos(a) * m * 80); decL.setAttribute('y2', y - Math.sin(a) * m * 80); decL.style.opacity = 1; }
        else decL.style.opacity = 0;
        $('.dc-dec', el).textContent = d ? `${Math.round(((Math.atan2(d[1], d[0]) * 180) / Math.PI + 360) % 360)}°` : '—';
      };
      c.results = [];
      c.addLog = (T) => {
        c.results.push(T);
        const li = document.createElement('li'); li.className = T.hit ? '' : 'miss';
        li.innerHTML = `<span>${T.k + 1}번 · ${DIRN[T.k]}</span><i>${ALG.TYPES[c.key].name}</i><b>${T.hit ? (T.t * ALG.DT).toFixed(2) + '초' : '시간 초과'}</b>`;
        log.appendChild(li);
        while (log.children.length > 8) log.removeChild(log.firstChild);
      };
      c.summary = () => {
        const R = c.results.slice(-8), h = R.filter((t) => t.hit), mt = h.length ? h.reduce((s, t) => s + t.t, 0) / h.length * ALG.DT : 0;
        const li = document.createElement('li'); li.className = 'sum';
        li.innerHTML = `${ALG.TYPES[c.key].name}: 8방향 중 <b>${h.length}</b>번 적중${h.length ? ` · 평균 <b>${mt.toFixed(2)}초</b>` : ''}`;
        log.appendChild(li); while (log.children.length > 9) log.removeChild(log.firstChild);
        return { hit: h.length, mt };
      };
      c.clear = () => {
        c.T = null; c.queue = []; c.auto = false; c.results = []; log.innerHTML = ''; oldG.innerHTML = ''; path.setAttribute('d', '');
        c.tg.forEach((t) => t.classList.remove('on', 'hit')); $('.dc-int', el).textContent = '—'; c.drawCur(null, null, null);
        $('[data-act=auto]', el).disabled = false;
      };
      c.start = (k) => {
        if (c.T && !c.T.done) return;
        if (c.T) { S(oldG, 'path', { class: 'ar-old', d: path.getAttribute('d') }); while (oldG.children.length > 6) oldG.removeChild(oldG.firstChild); }
        c.tg.forEach((t, i) => t.classList.toggle('on', i === k)); c.tg[k].classList.remove('hit');
        c.T = ALG.newTrial(k); c.wait = 0;
        $('.dc-int', el).textContent = `→ ${k + 1}번 (${DIRN[k]})`;
        D.sfx('key');
      };
      c.setKey = (k) => {
        c.key = k; $$('.dc-tabs .chip', el).forEach((b) => b.classList.toggle('on', b.dataset.k === k));
        c.clear(); c.bci(); D.sfx('flip');
        const msg = { inv: '침습형: 1,024개 전극이 뉴런 하나하나의 발화를 듣습니다.', vas: '혈관 속: 전극 16개가 혈관 벽 너머로 주변 뉴런 여럿이 섞인 신호를 듣습니다.', non: '비침습형: 센서 8개가 두개골 너머로, 넓은 영역이 흐려진 신호를 듣습니다.' }[k];
        $('.dc-msg', el).innerHTML = `${msg} 동그라미를 눌러 보세요 — 또는 <b>8방향 시험</b>.`;
      };
      ar.addEventListener('click', (e) => { const t = e.target.closest('.ar-t'); if (t && !c.auto) c.start(+t.dataset.k); });
      el.addEventListener('click', (e) => {
        const ch = e.target.closest('.dc-tabs .chip'), b = e.target.closest('.dc-btns [data-act]');
        if (ch && ch.dataset.k !== c.key) c.setKey(ch.dataset.k);
        else if (b && b.dataset.act === 'clear') c.clear();
        else if (b && b.dataset.act === 'auto' && !c.auto) { c.clear(); c.auto = true; c.queue = [0, 1, 2, 3, 4, 5, 6, 7]; b.disabled = true; c.start(c.queue.shift()); }
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.dc-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.dc-tabs', el), { y: -20, opacity: 0, duration: 0.5 }, 0.3)
        .from($('.dc-brain', el), { opacity: 0, scale: 0.94, duration: 0.6 }, 0.4)
        .from(ar, { opacity: 0, scale: 0.94, transformOrigin: '50% 50%', duration: 0.6 }, 0.5)
        .from(c.tg, { attr: { r: 0 }, stagger: 0.05, duration: 0.3, ease: 'back.out(3)' }, 0.9)
        .from($$('.dc-side > *', el), { x: 40, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.7)
        .from([$('.dc-msg', el), $('.dc-src', el)], { opacity: 0, y: 16, stagger: 0.1, duration: 0.5 }, 1.1);
      hl(tl, $('.dc-msg .hl', el), 1.5);
      return [tl];
    },
    enter(el, c) {
      c.key = 'inv'; $$('.dc-tabs .chip', el).forEach((b) => b.classList.toggle('on', b.dataset.k === 'inv'));
      c.clear(); c.bci();
      $('.dc-msg', el).innerHTML = '오른쪽 동그라미 하나를 누르세요. 그곳으로 가고 싶다는 <b>생각</b>은 가상 뇌가 대신 합니다. 해독기는 <span class="hl">전극에 들린 신호만 보고</span> 방향을 알아냅니다.';
    },
    live(el, c) {
      let acc = 0, last = performance.now();
      const tick = () => {
        const now = performance.now(); acc += Math.min(0.2, (now - last) / 1000); last = now;
        const dt = c.auto ? ALG.DT / 4 : ALG.DT;
        if (acc < dt) return; acc = 0;
        const B = c.bci(), T = c.T;
        if (T && !T.done) {
          const R = ALG.trialStep(B, T); c.drawCur(T, R.d, [R.u, R.v]);
          if (T.done) {
            c.addLog(T); c.tg[T.k].classList.remove('on'); if (T.hit) { c.tg[T.k].classList.add('hit'); D.sfx('bell'); } else D.sfx('thud');
            if (c.auto && !c.queue.length) { c.auto = false; const s = c.summary(); $('[data-act=auto]', el).disabled = false; $('.dc-msg', el).innerHTML = `${ALG.TYPES[c.key].name}: 8방향 중 <b>${s.hit}번</b> 적중. 다른 방식도 눌러 비교해 보세요.`; }
          }
        } else {
          const d = B.step(0, 0); c.drawCur(T, d, null);
          if (T && T.done && c.auto && c.queue.length && ++c.wait > 6) c.start(c.queue.shift());
        }
        c.drawBrain(B);
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.auto = false; };
    },
  });

  /* ═════════ 08 그림자 ═════════ */
  D.define('shadow', {
    build(el, c) {
      const pad = $('.sh-pad svg', el), flow = $('.sh-flow', el), recs = $('.sh-recs', el), hk = $('.sh-hk', el), hkB = $('b', hk), tg = $('.sh-tg input', el), hackB = $('[data-act=hack]', el);
      S(pad, 'circle', { class: 'pd-ring', r: 170 });
      const arm = S(pad, 'line', { class: 'pd-arm', x1: 0, y1: 0, x2: 0, y2: 0 });
      c.keys = Array.from({ length: 8 }, (_, i) => {
        const d = i + 1, a = ALG.digitAng(d), x = Math.cos(a) * 170, y = -Math.sin(a) * 170;
        const g = S(pad, 'g', { class: 'pd-key', 'data-d': d }); S(g, 'circle', { cx: x, cy: y, r: 40 });
        S(g, 'text', { x, y: y + 12, 'text-anchor': 'middle' }).textContent = d;
        return { g, x, y };
      });
      const w1 = S(flow, 'path', { class: 'fl-wire', d: 'M-40 270C60 270 100 140 190 140' });
      const w2 = S(flow, 'path', { class: 'fl-wire', d: 'M360 140C460 140 480 40 580 40' });
      const dev = S(flow, 'g', { class: 'fl-dev' }); S(dev, 'rect', { x: 190, y: 100, width: 170, height: 80, rx: 10 });
      S(dev, 'text', { x: 275, y: 148, 'text-anchor': 'middle' }).textContent = 'BCI 기기';
      const xg = S(flow, 'g', { opacity: 0 }); S(xg, 'path', { class: 'fl-x', d: 'M450 70l40 40M490 70l-40 40' });
      const lb = S(flow, 'text', { class: 'fl-lb', x: 470, y: 160, 'text-anchor': 'middle' });
      const pk = S(flow, 'circle', { class: 'fl-pk', r: 11, cx: -40, cy: 270, opacity: 0 });
      c.B = () => (c.bci = c.bci || ALG.makeBCI('inv', 27));
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null;
        c.pin = []; c.stored = []; c.busy = false;
        $$('.sh-pin i', el).forEach((i) => i.classList.remove('on'));
        c.keys.forEach((k) => k.g.classList.remove('on')); gsap.set(arm, { attr: { x2: 0, y2: 0 } });
        recs.innerHTML = c.priv ? '<li class="none">원신호는 기기 밖으로 나가지 않습니다 — 서버에 남은 기록 없음</li>' : '';
        hk.className = 'sh-hk'; hkB.textContent = '— — — —'; hackB.disabled = true;
        w2.classList.toggle('cut', !!c.priv); gsap.set(xg, { opacity: c.priv ? 1 : 0 });
        lb.textContent = c.priv ? '전송 안 함' : '서비스 개선용 업로드';
        gsap.set(pk, { opacity: 0 });
      };
      const spark = (rec) => {
        const vals = []; rec.forEach((s) => { for (let k = 0; k < 8; k++) vals.push(s[k * 97 + 13]); });
        const mx = Math.max(1, ...vals.map(Math.abs));
        return vals.map((v, i) => `${i ? 'L' : 'M'}${((i / (vals.length - 1)) * 100).toFixed(1)} ${(21 - (v / mx) * 18).toFixed(1)}`).join('');
      };
      c.press = (d) => {
        if (c.busy || c.pin.length >= 4) return;
        c.busy = true;
        const B = c.B(), a = ALG.digitAng(d), rec = B.record(Math.cos(a), Math.sin(a), ALG.PIN_BINS), got = ALG.readDigit(B, rec), k = c.keys[d - 1];
        c.pin.push(got);
        if (!c.priv) c.stored.push(rec);
        D.sfx('key');
        const tl = gsap.timeline({ onComplete() { c.busy = false; c.anim = null; } }); c.anim = tl;
        tl.call(() => { c.keys.forEach((q) => q.g.classList.toggle('on', q === k)); })
          .to(arm, { attr: { x2: k.x * 0.72, y2: k.y * 0.72 }, duration: 0.35, ease: 'power2.out' })
          .call(() => { $$('.sh-pin i', el)[c.pin.length - 1].classList.add('on'); })
          .set(pk, { opacity: 1, attr: { cx: -40, cy: 270 } })
          .to(pk, { attr: { cx: 190, cy: 140 }, duration: 0.45, ease: 'power1.inOut' });
        if (!c.priv) {
          tl.to(pk, { attr: { cx: 580, cy: 40 }, duration: 0.45, ease: 'power1.inOut' })
            .call(() => {
              const li = document.createElement('li'), n = c.stored.length;
              li.innerHTML = `<span>생각 기록 ${n}</span><svg viewBox="0 0 100 42" preserveAspectRatio="none"><path d="${spark(rec)}"/></svg>`;
              recs.appendChild(li); gsap.from(li, { x: 30, opacity: 0, duration: 0.35 });
            });
        }
        tl.set(pk, { opacity: 0 }).to(arm, { attr: { x2: 0, y2: 0 }, duration: 0.3 }).call(() => k.g.classList.remove('on'));
        tl.call(() => {
          if (c.pin.length === 4) {
            hackB.disabled = false;
            $('.sh-msg', el).innerHTML = c.priv ? '비밀번호는 기기 안에서만 해독되어 은행 앱으로 갔습니다. 서버에는 아무것도 남지 않았습니다. 이제 <b>해킹</b>을 눌러 보세요.'
              : `기기는 생각을 해독해 <b class="mono">${c.pin.join('')}</b>을 입력했습니다. 그런데 <b>원래의 뇌 신호</b>도 회사 서버에 남았습니다. 이제 <b>해킹</b>을 눌러 보세요.`;
          }
        });
      };
      c.hack = () => {
        hackB.disabled = true;
        if (!c.stored.length) { hk.className = 'sh-hk safe'; hkB.textContent = '훔칠 원신호가 없다'; D.sfx('thud');
          $('.sh-msg', el).innerHTML = '내 뇌신호가 데이터로 저장되어 광고주나 해커에게 팔려나가지 않도록 보호받는 것 — <span class="hl">정신적 프라이버시</span>입니다.'; hl(gsap.timeline(), $('.sh-msg .hl', el), 0.2); return; }
        const B = c.B(), ds = c.stored.map((r) => ALG.readDigit(B, r)), txt = ds.join(' ');
        hk.className = 'sh-hk got';
        D.scramble(hkB, txt, 1.4).eventCallback('onComplete', () => { hkB.textContent = txt; D.sfx('bell'); });
        const same = ds.join('') === c.pin.join('');
        $('.sh-msg', el).innerHTML = `해커는 저장된 신호 ${c.stored.length}개를 같은 해독기에 넣었을 뿐인데 — 비밀번호 <b class="mono">${ds.join('')}</b>${same ? '가 그대로 나왔습니다' : ''}. 위의 <b>정신적 프라이버시 보장</b>을 켜고 다시 해 보세요.`;
      };
      pad.addEventListener('click', (e) => { const g = e.target.closest('.pd-key'); if (g) c.press(+g.dataset.d); });
      tg.addEventListener('change', () => { c.priv = tg.checked; c.reset(); D.sfx('flip'); $('.sh-msg', el).innerHTML = c.priv ? '이제 원신호는 기기 밖으로 나가지 않습니다. 같은 비밀번호를 다시 넣어 보세요.' : '뇌 데이터가 <b>해킹당하거나 기업에 의해 수집된다면?</b> SF 영화의 소재가 아니라, 지금 이 순간 현실적으로 논의되고 있는 의제입니다.'; });
      el.addEventListener('click', (e) => { const b = e.target.closest('.sh-ctl [data-act]'); if (!b) return; if (b.dataset.act === 'hack') c.hack(); else { c.reset(); } });
      c.priv = false; c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sh-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sh-q', el), { opacity: 0, y: 20, duration: 0.5 }, 0.4)
        .from(c.keys.map((k) => k.g), { scale: 0, transformOrigin: '50% 50%', stagger: 0.05, duration: 0.35, ease: 'back.out(3)' }, 0.5)
        .from([w1, dev, w2, lb], { opacity: 0, stagger: 0.1, duration: 0.4 }, 0.8)
        .from([$('.sh-ctl', el), $('.sh-srv', el), hk], { x: 50, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.6)
        .from([$('.sh-msg', el), $('.sh-src', el)], { opacity: 0, stagger: 0.1, duration: 0.5 }, 1.1);
      hl(tl, $('.sh-q .hl', el), 1.0);
      return [tl];
    },
    enter(el, c) { c.priv = false; $('.sh-tg input', el).checked = false; c.reset(); $('.sh-msg', el).innerHTML = '뇌 데이터가 <b>해킹당하거나 기업에 의해 수집된다면?</b> SF 영화의 소재가 아니라, 지금 이 순간 현실적으로 논의되고 있는 의제입니다.'; },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; c.busy = false; } },
  });

  /* ═════════ 09 뉴로라이츠 ═════════ */
  const CASES = [
    ['헤드셋 회사가 내 뇌 신호 기록을 광고 회사에 판다', 0, '광고 회사에 판매'],
    ['쇼핑 앱이 결제 버튼 앞에서 들뜬 기분이 들도록 뇌에 신호를 보낸다', 1, '감정을 강요'],
    ['떠오른 이 생각이 내 것인지, AI가 넣어 준 것인지 헷갈린다', 2, '나인가, 기계인가'],
    ['해커가 서버에 쌓인 뇌 데이터를 훔쳐 간다', 0, '해커의 도난'],
    ['비싼 돈을 낸 사람들만 BCI로 더 똑똑해진다', 3, '지능의 빈부격차'],
  ];
  const RNAME = ['정신적 프라이버시', '인지적 자유', '자아의 정체성', '공평한 접근권'];
  D.define('rights', {
    build(el, c) {
      const box = $('.rg-chips', el), msg = $('.rg-msg', el), cards = $$('.rg-card', el);
      c.chips = CASES.map(([t], i) => { const b = document.createElement('button'); b.className = 'chip'; b.dataset.i = i; b.textContent = t; box.appendChild(b); return b; });
      c.reset = () => { c.sel = -1; c.done = 0; c.chips.forEach((b) => b.classList.remove('on', 'done')); $$('.rg-got', el).forEach((g) => { g.innerHTML = ''; }); cards.forEach((k) => k.classList.remove('arm')); msg.innerHTML = '위의 상황 하나를 고르세요. 어떤 권리가 그 일을 막아 줄까요?'; };
      el.addEventListener('click', (e) => {
        const ch = e.target.closest('.rg-chips .chip'), cd = e.target.closest('.rg-card');
        if (ch) { c.sel = +ch.dataset.i; c.chips.forEach((b) => b.classList.toggle('on', b === ch)); cards.forEach((k) => k.classList.add('arm')); msg.innerHTML = `<b>“${CASES[c.sel][0]}”</b> — 이 일을 막아 줄 권리를 아래에서 누르세요.`; D.sfx('tick'); return; }
        if (!cd) return;
        const r = +cd.dataset.r;
        if (c.sel < 0) { msg.innerHTML = `<b>${RNAME[r]}</b> — ${$('p', cd).textContent}`; return; }
        const [t, ans, tag] = CASES[c.sel], chip = c.chips[c.sel];
        if (r === ans) {
          chip.classList.remove('on'); chip.classList.add('done'); cards.forEach((k) => k.classList.remove('arm'));
          const i = document.createElement('i'); i.textContent = tag; $('.rg-got', cd).appendChild(i); gsap.from(i, { scale: 0, duration: 0.35, ease: 'back.out(3)' });
          gsap.fromTo($('.hl', cd), { '--hl': '0%' }, { '--hl': '100%', duration: 0.6 });
          c.done++; c.sel = -1; D.sfx('bell');
          msg.innerHTML = c.done >= CASES.length ? '다섯 상황을 모두 막았습니다. 정신적 프라이버시, 인지적 자유, 자아의 정체성, 공평한 접근권 — <b>뉴로라이츠</b>의 주요한 내용입니다.'
            : `<b>맞습니다 — ${RNAME[r]}.</b> “${t}” 같은 일을 막는 권리입니다. 다음 상황을 고르세요.`;
        } else {
          chip.classList.remove('shake'); void chip.offsetWidth; chip.classList.add('shake'); D.sfx('thud');
          const j = (RNAME[r].charCodeAt(RNAME[r].length - 1) - 0xac00) % 28 ? '은' : '는';
          msg.innerHTML = `<b>${RNAME[r]}</b>${j} ${$('p', cd).textContent.replace(/\s+/g, ' ')} 하는 권리입니다. 다른 권리를 눌러 보세요.`;
        }
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rg-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.rg-lb', el), { opacity: 0, duration: 0.4 }, 0.3)
        .from(c.chips, { y: 20, opacity: 0, stagger: 0.07, duration: 0.4, clearProps: 'transform,opacity' }, 0.4)
        .from(cards, { y: 120, opacity: 0, stagger: 0.12, duration: 0.6, ease: 'back.out(1.4)', clearProps: 'opacity,translate' }, 0.6)
        .from(msg, { opacity: 0, duration: 0.5 }, 1.2)
        .from($('.rg-ill', el), { opacity: 0, y: 30, duration: 0.7 }, 1.1);
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 10 뉴럴링크 ═════════ */
  D.define('neuralink', {
    build(el, c) {
      const svg = $('.nk-sv', el), track = $('.nk-track', el), knob = $('.nk-knob', el), fill = $('.nk-fill', el), xB = $('.nk-x', el);
      const W = 800, H = 560, CX = 400, CY = 250;
      const world = S(svg, 'g');
      /* 칩(동전 크기) + 1,024개 점(32×32) + 아래로 뻗은 가는 전극들 */
      const th = S(world, 'g'), ends = [];
      for (let i = 0; i < 18; i++) {
        const x0 = CX - 70 + i * 8.2, x1 = CX - 64 + i * 7.5, y1 = 478 + (i % 3) * 5;
        S(th, 'path', { class: 'zm-th', 'vector-effect': 'non-scaling-stroke', d: `M${x0} ${CY + 100}C${x0} ${CY + 170} ${x1} ${y1 - 90} ${x1} ${y1}` });
        ends.push([x1, y1]);
      }
      const tips = S(world, 'g'); ends.forEach(([x, y]) => S(tips, 'circle', { class: 'zm-el', cx: x, cy: y, r: 0.45 }));
      S(world, 'circle', { class: 'zm-coin', cx: CX, cy: CY, r: 120, 'vector-effect': 'non-scaling-stroke' });
      const dots = S(world, 'g');
      for (let i = 0; i < 1024; i++) { const gx = i % 32, gy = (i / 32) | 0; S(dots, 'circle', { class: 'zm-dot', cx: CX - 80 + gx * 5.16, cy: CY - 80 + gy * 5.16, r: 1.4 }); }
      /* 아주 크게 보면: 전극 한 가닥(23μm)과 머리카락(그 4배, 단순 계산) — 같은 축척(1단위 = 칩 그림 속 축척) */
      const [fx, fy] = ends[11], tw = 0.03, hw = tw * 4;
      const fine = S(world, 'g');
      S(fine, 'rect', { class: 'zm-el', x: fx - tw / 2, y: fy - 0.9, width: tw, height: 1.2 });
      S(fine, 'rect', { class: 'zm-hair', x: fx + 0.12, y: fy - 0.9, width: hw, height: 1.4, 'vector-effect': 'non-scaling-stroke', rx: 0.01 });
      const lab = S(svg, 'g');
      const lt = S(lab, 'text', { class: 'zm-t o', 'text-anchor': 'middle' }); lt.textContent = '전극 약 23μm';
      const lh = S(lab, 'text', { class: 'zm-t', 'text-anchor': 'middle' }); lh.textContent = '머리카락 (약 4배)';
      const ms = S(lab, 'path', { class: 'zm-ms' });
      const lc = S(lab, 'text', { class: 'zm-t', 'text-anchor': 'middle', x: CX, y: 74 }); lc.textContent = '1,024개 전극 (32×32로 그린 개념도)';
      const lm = S(lab, 'text', { class: 'zm-t o', 'text-anchor': 'middle', x: CX, y: 74 }); lm.textContent = '운동 피질로 들어가는 가느다란 전극들';
      const CAP = [
        ['N1 — 동전 크기 칩', '1,024개의 초미세 전극을 뇌의 운동 피질에 삽입합니다.'],
        ['초미세 전극', '이 극히 가는 전극을 정확한 위치에 삽입하기 위해, 뉴럴링크는 수술 전용 로봇을 개발했습니다.'],
        ['전극 한 가닥 ≈ 23μm', '사람 머리카락 굵기의 약 1/4 수준입니다. (머리카락은 그 4배로 그린 단순 계산)'],
      ];
      c.set = (v) => {
        c.v = D.clamp(v, 0, 1);
        const s = Math.pow(500, c.v), f = D.clamp(Math.log(s) / Math.log(60), 0, 1), e = f * f * (3 - 2 * f);
        const px = CX + (fx + 0.15 - CX) * e, py = CY + (fy - 0.2 - CY) * e;
        world.setAttribute('transform', `translate(${W / 2} ${H / 2}) scale(${s}) translate(${-px} ${-py})`);
        const P = (x, y) => [W / 2 + (x - px) * s, H / 2 + (y - py) * s];
        const show = D.clamp((c.v - 0.72) / 0.12, 0, 1);
        const [l0] = P(fx - tw / 2, 0), [l1] = P(fx + tw / 2, 0), [h1] = P(fx + 0.12 + hw, 0), my = H / 2 - 40;
        lt.setAttribute('x', l0 - 22); lt.setAttribute('y', my + 8); lt.setAttribute('text-anchor', 'end');
        lh.setAttribute('x', h1 + 22); lh.setAttribute('y', my + 8); lh.setAttribute('text-anchor', 'start');
        ms.setAttribute('d', `M${l0 - 16} ${my}H${l0 - 4}M${l1 + 4} ${my}H${l1 + 16}M${l0 - 10} ${my - 6}L${l0 - 4} ${my}L${l0 - 10} ${my + 6}M${l1 + 10} ${my - 6}L${l1 + 4} ${my}L${l1 + 10} ${my + 6}`);
        lab.style.opacity = 1; [lt, lh, ms].forEach((q) => { q.style.opacity = show; }); th.style.opacity = 1 - show * 0.85; tips.style.opacity = 1 - show; lm.style.opacity = D.clamp(Math.min((c.v - 0.25) * 8, (0.72 - c.v) * 8), 0, 1); lc.style.opacity = D.clamp(1 - c.v * 6, 0, 1);
        dots.style.opacity = D.clamp(1 - (c.v - 0.2) * 4, 0, 1);
        gsap.set(knob, { x: c.v * c.TW }); gsap.set(fill, { scaleX: c.v });
        xB.textContent = '×' + (s < 10 ? s.toFixed(1) : Math.round(s));
        const lv = c.v < 0.3 ? 0 : c.v < 0.74 ? 1 : 2;
        if (lv !== c.lv) { c.lv = lv; $('.nk-cap-h', el).textContent = CAP[lv][0]; $('.nk-cap-p', el).textContent = CAP[lv][1]; }
      };
      c.TW = 0; c.lv = -1;
      let drag = false;
      const at = (e) => { const r = track.getBoundingClientRect(); c.user = true; if (c.tw) c.tw.kill(); c.set((e.clientX - r.left) / r.width); };
      track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
      track.addEventListener('pointermove', (e) => { if (drag) at(e); });
      track.addEventListener('pointerup', () => { drag = false; }); track.addEventListener('pointercancel', () => { drag = false; });
      svg.addEventListener('wheel', (e) => { e.preventDefault(); c.user = true; if (c.tw) c.tw.kill(); c.set(c.v - Math.sign(e.deltaY) * 0.04); }, { passive: false });
      c.set(0);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.nk-por', el), { scale: 0.7, rotation: -6, opacity: 0, duration: 0.6, ease: 'back.out(2)', clearProps: 'transform' }, 0.2)
        .from($('.nk-head', el), { x: -40, opacity: 0, duration: 0.6 }, 0.4)
        .add(D.count($('.nk-head > b', el), 2000, 2016, 0.9, (v) => String(Math.round(v)), 'power2.out'), 0.5);
      tap(tl, $('.nk-why', el), 0.8, { rotation: -5 }); hl(tl, $('.nk-why .hl', el), 1.2);
      tl.from(svg, { opacity: 0, scale: 0.9, duration: 0.7 }, 0.5)
        .from([$('.nk-cap', el), $('.nk-sl', el)], { opacity: 0, y: 16, stagger: 0.1, duration: 0.5 }, 0.9)
        .from($$('.nk-facts p', el), { y: 30, opacity: 0, stagger: 0.12, duration: 0.5 }, 1.2)
        .from($('.nk-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.8);
      return [tl];
    },
    enter(el, c) { c.user = false; c.TW = $('.nk-track', el).offsetWidth || 560; c.lv = -1; c.set(0); },
    live(el, c) {
      const d = gsap.delayedCall(2.6, () => { if (c.user) return; const o = { v: c.v }; c.tw = gsap.to(o, { v: 1, duration: 4.2, ease: 'power2.inOut', onUpdate() { c.set(o.v); } }); });
      return () => { d.kill(); if (c.tw) c.tw.kill(); };
    },
  });

  /* ═════════ 11 정밀함과 안전함 ═════════ */
  D.define('balance', {
    build(el, c) {
      const svg = $('.bl-chart svg', el), X0 = 120, Y0 = 490, HH = 350;
      S(svg, 'path', { class: 'bc-ax', d: `M${X0} 60V${Y0}H940` });
      [0, 50, 100].forEach((p) => { const y = Y0 - (p / 100) * HH; S(svg, 'line', { class: 'bc-gd', x1: X0, x2: 940, y1: y, y2: y }); S(svg, 'text', { class: 'bc-tx', x: X0 - 14, y: y + 7, 'text-anchor': 'end' }).textContent = p + '%'; });
      S(svg, 'text', { class: 'bc-lb', x: X0, y: 40 }).textContent = '목표 적중률 (시연 · 목표 24번)';
      const ORDER = ['non', 'vas', 'inv'], NOTE = { non: '머리 표면의 센서', vas: '뇌를 절개하지 않는다', inv: '뇌에 직접 전극을 삽입' };
      c.bars = ORDER.map((k, i) => {
        const x = 230 + i * 250, g = S(svg, 'g');
        const bar = S(g, 'rect', { class: 'bc-bar' + (k === 'inv' ? ' k0' : ''), x: x - 70, y: Y0, width: 140, height: 0 });
        const v = S(g, 'text', { class: 'bc-v', x, y: Y0 - 50, 'text-anchor': 'middle' });
        const s = S(g, 'text', { class: 'bc-s', x, y: Y0 - 20, 'text-anchor': 'middle' });
        S(g, 'text', { class: 'bc-n', x, y: Y0 + 40, 'text-anchor': 'middle' }).textContent = ALG.TYPES[k].name;
        S(g, 'text', { class: 'bc-s', x, y: Y0 + 68, 'text-anchor': 'middle' }).textContent = NOTE[k];
        return { k, bar, v, s, x };
      });
      S(svg, 'path', { class: 'bc-arr', d: `M${X0 + 10} ${Y0 + 108}H930M912 ${Y0 + 96}L930 ${Y0 + 108}L912 ${Y0 + 120}` });
      S(svg, 'text', { class: 'bc-lb', x: 930, y: Y0 + 146, 'text-anchor': 'end' }).textContent = '몸속으로 더 깊이 → 뇌세포에 더 가까이';
      c.run = (seed) => {
        if (c.calls) c.calls.forEach((d) => d.kill());
        c.calls = []; c.res = {};
        c.bars.forEach((b, i) => {
          gsap.killTweensOf(b.bar); gsap.set(b.bar, { attr: { y: Y0, height: 0 } }); b.v.textContent = '…'; b.s.textContent = '시험 중';
          c.calls.push(gsap.delayedCall(0.25 + i * 0.35, () => {
            const R = ALG.test(b.k, seed, 24), h = R.rate * HH; c.res[b.k] = R;
            gsap.to(b.bar, { attr: { y: Y0 - h, height: h }, duration: 0.7, ease: 'power3.out' });
            const o = { p: 0 }; gsap.to(o, { p: R.rate * 100, duration: 0.7, onUpdate() { b.v.textContent = Math.round(o.p) + '%'; } });
            gsap.to(b.v, { attr: { y: Y0 - h - 44 }, duration: 0.7, ease: 'power3.out' }); gsap.to(b.s, { attr: { y: Y0 - h - 14 }, duration: 0.7, ease: 'power3.out' });
            b.s.textContent = R.meanT ? `평균 ${R.meanT.toFixed(2)}초` : '한 번도 못 맞힘';
            D.sfx('tick');
          }));
        });
      };
      c.seed = 27;
      el.addEventListener('click', (e) => { if (e.target.closest('[data-act=re]')) { c.seed += 11; c.run(c.seed); D.sfx('flip'); } });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(svg, { opacity: 0, duration: 0.6 }, 0.3)
        .from($$('.bl-cons .note', el), { x: 60, opacity: 0, stagger: 0.18, duration: 0.55, ease: 'back.out(1.6)' }, 0.5)
        .from($('.bl-end', el), { opacity: 0, y: 20, duration: 0.6 }, 1.3)
        .from([$('.bl-src', el), $('.bl-re', el)], { opacity: 0, duration: 0.5 }, 1.5);
      hl(tl, $$('.bl-cons .hl', el), 1.0, { stagger: 0.2 }); hl(tl, $('.bl-end .hl', el), 1.8);
      return [tl];
    },
    enter(el, c) { c.seed = 27; c.run(c.seed); },
    leave(el, c) { if (c.calls) c.calls.forEach((d) => d.kill()); },
  });

  /* ═════════ 12 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '놀랜드 아르보도 처음엔 몰랐습니다. “어느 순간 이것은 내가 생각했던 것보다 훨씬 큰 일이라는 것을 깨달았습니다.” 다만 뇌에 직접 전극을 삽입하는 침습적 방식의 장기적 안전성은 아직 검증되지 않았습니다.',
        '싱크론의 스텐트로드가 주목받는 이유도 뇌를 절개하지 않는다는 안전성 때문입니다. BCI 기술의 미래는 ‘얼마나 정밀하게 읽느냐’와 ‘얼마나 안전하게 접근하느냐’ 사이의 균형에 달려 있습니다.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 1.8 });
        D.sfx('key');
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.en-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i ? 6 : -6), opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      hl(s1, $$('.recap .hl', el), 0.5);
      s1.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.7);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
