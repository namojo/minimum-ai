/* 4장 「연구 노트」 — 슬라이드별 움직임과 조작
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
  const hexRgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const tokRgb = (name) => D.color(name + '-rgb').split(/\s+/).map(Number);

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch04_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /* 퍼셉트론 하나: w1·x1 + w2·x2 ≥ 임계값 이면 1 */
  ALG.PTS = [[0, 0], [0, 1], [1, 0], [1, 1]];
  ALG.GATES = { and: [0, 0, 0, 1], or: [0, 1, 1, 1], xor: [0, 1, 1, 0] };
  ALG.fire = (w, x1, x2) => (w.w1 * x1 + w.w2 * x2 >= w.th - 1e-9 ? 1 : 0);
  ALG.score = (w, gate) => ALG.PTS.reduce((s, [a, b], i) => s + (ALG.fire(w, a, b) === ALG.GATES[gate][i] ? 1 : 0), 0);
  /** 로젠블랫의 학습 규칙: 틀린 점에서만 w += η(정답−출력)x, 임계값 −= η(정답−출력) */
  ALG.percUpdate = (w, gate, i, eta = 0.3) => {
    const [a, b] = ALG.PTS[i], t = ALG.GATES[gate][i], y = ALG.fire(w, a, b);
    if (y === t) return null;
    const d = eta * (t - y), r = (v) => Math.round(v * 1000) / 1000;
    w.w1 = r(w.w1 + d * a); w.w2 = r(w.w2 + d * b); w.th = r(w.th - d);
    return { d1: d * a, d2: d * b, dt: -d };
  };
  /** 반평면 f(u,v)=w1u+w2v−th ≥ 0 으로 사각형을 자른다 → 칠할 다각형과 경계선 */
  ALG.clip = (w1, w2, th, x0, y0, x1, y1) => {
    const box = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], f = ([u, v]) => w1 * u + w2 * v - th;
    const poly = [], seg = [];
    for (let k = 0; k < 4; k++) {
      const P = box[k], Q = box[(k + 1) % 4], fp = f(P), fq = f(Q);
      if (fp >= 0) poly.push(P);
      if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq), X = [P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]; poly.push(X); seg.push(X); }
    }
    return { poly, seg };
  };
  /* 다섯 명의 팀(퍼셉트론 규칙으로 목소리 크기를 고친다). 팀원 실력은 시연용으로 지어낸 값 */
  ALG.SKILL = [0.3, 0.6, 0.55, 0.9, 0.6];
  ALG.makeTeam = (seed) => {
    const r = ALG.rng(seed), T = { w: [1, 1, 1, 1, 1], hist: [], n: 0, rates: [] };
    T.meet = () => {
      const truth = r() < 0.5 ? 1 : -1, votes = ALG.SKILL.map((p) => (r() < p ? truth : -truth));
      const tally = { A: 0, B: 0 };
      votes.forEach((v, i) => { tally[v > 0 ? 'A' : 'B'] += T.w[i]; });
      const s = tally.A - tally.B, dec = s > 1e-9 ? 1 : s < -1e-9 ? -1 : (r() < 0.5 ? 1 : -1), ok = dec === truth;
      const dw = [0, 0, 0, 0, 0];
      // 틀렸을 때만: 틀린 의견을 낸 팀원은 목소리 0.8배(하향), 맞은 의견을 낸 팀원은 1.25배(상향)
      if (!ok) votes.forEach((v, i) => { const nw = Math.max(0.05, Math.min(4, T.w[i] * (v === truth ? 1.25 : 0.8))); dw[i] = nw - T.w[i]; T.w[i] = nw; });
      T.hist.push(ok ? 1 : 0); T.n++; T.rates.push(T.rate());
      return { truth, votes, tally, dec, ok, dw };
    };
    T.rate = (k = 20) => { const h = T.hist.slice(-k); return h.length ? h.reduce((a, b) => a + b, 0) / h.length : 0; };
    return T;
  };
  /* 작은 신경망: 입력 2 → 은닉 H(tanh) → 출력 1(시그모이드), 교차 엔트로피, 전체 배치 경사 하강 + 역전파 */
  const sig = (z) => 1 / (1 + Math.exp(-z));
  ALG.XOR = [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]];
  ALG.makeMLP = (seed, H = 3) => {
    const r = ALG.rng(seed), u = () => r() * 2 - 1;
    const M = { H, ep: 0, W1: [], b1: [], W2: [], b2: u() * 0.3, V: [u(), u()] };
    for (let j = 0; j < H; j++) { M.W1.push([u() * 2, u() * 2]); M.b1.push(u()); M.W2.push(u() * 2); }
    M.fwd = (x1, x2) => {
      if (!M.H) return { h: [], y: sig(M.V[0] * x1 + M.V[1] * x2 + M.b2) };
      const h = M.W1.map((w, j) => Math.tanh(w[0] * x1 + w[1] * x2 + M.b1[j]));
      let z = M.b2; for (let j = 0; j < M.H; j++) z += M.W2[j] * h[j];
      return { h, y: sig(z) };
    };
    M.epoch = (lr = 0.6) => {
      const gW1 = M.W1.map(() => [0, 0]), gb1 = M.b1.map(() => 0), gW2 = M.W2.map(() => 0), gV = [0, 0];
      let gb2 = 0, loss = 0;
      for (const [x1, x2, t] of ALG.XOR) {
        const { h, y } = M.fwd(x1, x2), yc = Math.min(1 - 1e-9, Math.max(1e-9, y));
        loss += -(t * Math.log(yc) + (1 - t) * Math.log(1 - yc));
        const dz = y - t;                                  // 출력층의 오차
        gb2 += dz;
        if (!M.H) { gV[0] += dz * x1; gV[1] += dz * x2; continue; }
        for (let j = 0; j < M.H; j++) {
          gW2[j] += dz * h[j];
          const dzj = dz * M.W2[j] * (1 - h[j] * h[j]);     // 오차를 은닉층으로 거꾸로 보낸다(연쇄 법칙)
          gW1[j][0] += dzj * x1; gW1[j][1] += dzj * x2; gb1[j] += dzj;
        }
      }
      const n = ALG.XOR.length;
      M.b2 -= (lr * gb2) / n;
      if (!M.H) { M.V[0] -= (lr * gV[0]) / n; M.V[1] -= (lr * gV[1]) / n; }
      for (let j = 0; j < M.H; j++) {
        M.W2[j] -= (lr * gW2[j]) / n; M.b1[j] -= (lr * gb1[j]) / n;
        M.W1[j][0] -= (lr * gW1[j][0]) / n; M.W1[j][1] -= (lr * gW1[j][1]) / n;
      }
      M.ep++;
      return loss / n;
    };
    M.solved = () => ALG.XOR.every(([a, b, t]) => Math.abs(M.fwd(a, b).y - t) < 0.2);
    return M;
  };
  /* 운동장: 직선 하나가 두 반을 가를 때 잘못 갈린 학생 수(양쪽 배정 중 나은 쪽) */
  ALG.lineErrors = (st, px, py, a) => {
    const nx = -Math.sin(a), ny = Math.cos(a); let p0 = 0, p1 = 0, m0 = 0, m1 = 0;
    for (const s of st) { const side = (s.x - px) * nx + (s.y - py) * ny >= 0; if (side) { if (s.c) p1++; else p0++; } else if (s.c) m1++; else m0++; }
    return Math.min(p1 + m0, p0 + m1);
  };
  D.ch04 = ALG;

  /* ═════════ 01 표지 ═════════ */
  const NODES = [[1500, 318], [1440, 264], [1566, 258], [1362, 208], [1478, 198], [1600, 202], [1714, 222], [1290, 154], [1408, 140], [1530, 132], [1652, 144], [1770, 170]];
  const EDGES = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 4], [2, 5], [2, 6], [3, 7], [3, 8], [4, 8], [4, 9], [5, 9], [5, 10], [6, 10], [6, 11]];
  D.define('cover', {
    build(el, c) {
      const svg = $('.cv-net', el);
      const lines = EDGES.map(([a, b]) => S(svg, 'line', { class: 'cv-e', x1: NODES[a][0], y1: NODES[a][1], x2: NODES[b][0], y2: NODES[b][1], pathLength: 1 }));
      c.sparks = EDGES.map(() => S(svg, 'circle', { class: 'cv-s', r: 7, cx: -50, cy: -50 }));
      c.nodes = NODES.map(([x, y], i) => ({ el: S(svg, 'circle', { class: 'cv-n', cx: x, cy: y, r: i ? 10 : 12 }), x, y, last: -1e9, r: i ? 10 : 12 }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 2.1 }), 0.5)
        .from(lines, { strokeDashoffset: 1.02, duration: 0.35, stagger: 0.06, ease: 'none' }, 1.1)
        .from(c.nodes.map((n) => n.el), { attr: { r: 0 }, duration: 0.3, stagger: 0.06, ease: 'back.out(3)' }, 1.15);
      pen(tl, $('.cv-ring path', el), 2.5, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.9)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.7)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.2);
      tap(tl, $('.cv-note', el), 3.6);
      return [tl];
    },
    live(el, c) {
      const img = $('.cv-print img', el), calls = [];
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      const fire = (i) => {
        const n = c.nodes[i], now = performance.now();
        if (now - n.last < 1100) return;
        n.last = now; n.el.classList.add('on');
        gsap.fromTo(n.el, { attr: { r: n.r * 1.8 } }, { attr: { r: n.r }, duration: 0.45, ease: 'power2.out' });
        calls.push(gsap.delayedCall(0.55, () => n.el.classList.remove('on')));
        if (i === 0 || Math.random() < 0.4) D.sfx('tick');
        EDGES.forEach(([a, b], k) => {
          if (a !== i) return;
          gsap.fromTo(c.sparks[k], { attr: { cx: NODES[a][0], cy: NODES[a][1] }, opacity: 1 },
            { attr: { cx: NODES[b][0], cy: NODES[b][1] }, duration: 0.26, ease: 'none', delay: 0.06, onComplete() { gsap.set(c.sparks[k], { opacity: 0 }); fire(b); } });
        });
      };
      let idleT = performance.now();
      const tick = () => {
        qx((D.pointer.x - 960) * -0.02); qy((D.pointer.y - 540) * -0.02);
        const now = performance.now();
        if (now - D.pointer.moved < 120) c.nodes.forEach((n, i) => { if (Math.hypot(n.x - D.pointer.x, n.y - D.pointer.y) < 44) fire(i); });
        if (now - D.pointer.moved > 2200 && now - idleT > 3200 && now - c.nodes[0].last > 3200) { idleT = now; fire(0); }
      };
      calls.push(gsap.delayedCall(4.2, () => fire(0)));
      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick); calls.forEach((d) => d.kill());
        gsap.killTweensOf(c.sparks); gsap.set(c.sparks, { opacity: 0 });
        c.nodes.forEach((n) => n.el.classList.remove('on'));
      };
    },
  });

  /* ═════════ 02 1+1=2 ═════════ */
  D.define('tome', {
    build(el, c) {
      const knob = $('.rf-knob', el), fill = $('.rf-fill', el), num = $('.rf-read b', el), eqr = $('.eq-r', el), ring = $('.eq-r path', el), track = $('.rf-track', el);
      const TW = 600;
      c.done = null;
      c.setPage = (p, quiet) => {
        p = Math.round(D.clamp(p, 1, 362));
        const f = (p - 1) / 361;
        gsap.set(knob, { x: f * TW }); gsap.set(fill, { scaleX: f });
        num.textContent = p;
        const d = p === 362;
        if (d === c.done) return;
        c.done = d; eqr.classList.toggle('done', d);
        gsap.to(ring, { strokeDashoffset: d ? 0 : 1.02, duration: d ? 0.7 : 0.15, ease: 'power2.out' });
        if (d && !quiet) { gsap.fromTo(eqr, { scale: 1.5 }, { scale: 1, duration: 0.55, ease: 'back.out(3)' }); D.sfx('bell'); }
      };
      let drag = false;
      const at = (e) => { const r = track.getBoundingClientRect(); c.user = true; c.setPage(1 + ((e.clientX - r.left) / r.width) * 361); };
      track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
      track.addEventListener('pointermove', (e) => { if (drag) at(e); });
      track.addEventListener('pointerup', () => { drag = false; });
      track.addEventListener('pointercancel', () => { drag = false; });

      const o = { p: 1 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.tm-who', el), { x: -60, opacity: 0, duration: 0.6 }, 0.1)
        .from($('.tm-book', el), { x: -40, opacity: 0, duration: 0.5 }, 0.35)
        .add(D.typed($('.eq-l', el), { dur: 0.6, text: '1+1=' }), 0.6)
        .from(eqr, { opacity: 0, duration: 0.3 }, 1.0)
        .from($('.riffle', el), { y: 30, opacity: 0, duration: 0.5 }, 1.0)
        .from($('.tm-ill', el), { y: 120, rotation: 4, opacity: 0, duration: 1.0, ease: 'power4.out' }, 0.5)
        .to(o, { p: 362, duration: 2.4, ease: 'power2.inOut', onUpdate() { if (!c.user) c.setPage(o.p); } }, 1.3)
        .from($('.tm-hand', el), { opacity: 0, y: 16, duration: 0.5 }, 3.4)
        .from($('.tm-what', el), { y: 30, opacity: 0, duration: 0.6 }, 2.2)
        .from($('.tm-days', el), { scale: 0.6, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 2.6);
      hl(tl, $('.tm-what .hl', el), 2.8, { duration: 0.9 });
      const s1 = D.tl(); tap(s1, $('.tm-letter', el), 0, { rotation: -6 }); hl(s1, $('.tm-letter .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.user = false; c.done = null; c.setPage(atEnd ? 362 : 1, true); },
  });

  /* ═════════ 03 시카고로 ═════════ */
  D.define('road', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rd-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.rd-house', el), { scale: 0, transformOrigin: '50% 100%', duration: 0.5, ease: 'back.out(2.4)' }, 0.5);
      tap(tl, $('.rd-card.c1', el), 0.7);
      pen(tl, $('.rd-m.m1', el), 1.0, { duration: 1.0 });
      tl.from($('.rd-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.1, ease: 'power3.inOut' }, 1.5)
        .from($('.rd-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.4);
      const s1 = D.tl();
      pen(s1, $('.rd-m.m2', el), 0, { duration: 0.8 });
      s1.from($('.rd-uni', el), { scale: 0, transformOrigin: '50% 100%', duration: 0.45, ease: 'back.out(2.4)' }, 0.6);
      tap(s1, $('.rd-card.c2', el), 0.8); hl(s1, $('.rd-card.c2 .hl', el), 1.2);
      const s2 = D.tl();
      pen(s2, $('.rd-m.m3', el), 0, { duration: 0.7 });
      s2.from($('.rd-end', el), { scale: 0, transformOrigin: '50% 50%', duration: 0.4, ease: 'back.out(3)' }, 0.6);
      tap(s2, $('.rd-card.c3', el), 0.75);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 04 퍼즐의 두 조각 ═════════ */
  D.define('pair', {
    build(el) {
      const a = $('.pz-a', el), b = $('.pz-b', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(a, { x: -260, rotation: -8, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.3)
        .from(b, { x: 260, rotation: 8, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.45);
      hl(tl, $$('.pz .hl', el), 1.1, { stagger: 0.2 });
      const s1 = D.tl();
      s1.to(a, { x: 130, rotation: 0, duration: 0.6, ease: 'power2.in' }, 0)
        .to(b, { x: -130, rotation: 0, duration: 0.6, ease: 'power2.in' }, 0)
        .call(() => D.sfx('thud'), null, 0.6)
        .fromTo([a, b], { y: 0 }, { y: -10, duration: 0.12, yoyo: true, repeat: 1, ease: 'power1.out' }, 0.6)
        .from($('.pr-ill', el), { opacity: 0, x: 80, duration: 0.8, ease: 'power3.out' }, 0.7)
        .from($('.pr-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.2);
      tap(s1, $('.pr-paper', el), 1.0, { rotation: -8, y: 60 });
      s1.add(D.count($('.pr-paper .pp', el), 0, 12, 0.8, (v) => String(Math.round(v)), 'power2.out'), 1.3);
      const s2 = D.tl(); tap(s2, $('.pr-vn', el), 0, { rotation: 6 }); hl(s2, $('.pr-vn .hl', el), 0.4);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 05 0과 1의 뉴런 ═════════ */
  D.define('neuron', {
    build(el, c) {
      const ins = $$('.nr-in', el), dens = $$('.nr-den', el), soma = $('.nr-soma', el), out = $('.nr-out', el), list = $('.nr-tt ol', el);
      c.inp = [0, 0, 0]; c.th = 2;
      list.innerHTML = Array.from({ length: 8 }, (_, k) => `<li data-k="${k}"><span>${(k >> 2) & 1}${(k >> 1) & 1}${k & 1}</span><i>→</i><b>0</b></li>`).join('');
      const rows = $$('li', list);
      c.render = (flash) => {
        const sum = c.inp.reduce((a, b) => a + b, 0), on = sum >= c.th;
        ins.forEach((b, i) => { b.classList.toggle('on', !!c.inp[i]); $('b', b).textContent = c.inp[i]; });
        dens.forEach((d, i) => d.classList.toggle('on', !!c.inp[i]));
        $('b', soma).textContent = sum;
        $('.nr-cmp', soma).textContent = `${sum} ${on ? '≥' : '<'} ${c.th}`;
        soma.classList.toggle('on', on);
        $('.nr-th b', el).textContent = c.th;
        const was = out.classList.contains('on');
        out.classList.toggle('on', on); $('b', out).textContent = on ? 1 : 0;
        if (flash && on && !was) { gsap.fromTo(out, { scale: 1.35 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' }); D.sfx('lamp'); }
        const cur = c.inp[0] * 4 + c.inp[1] * 2 + c.inp[2];
        rows.forEach((li, k) => { const s = ((k >> 2) & 1) + ((k >> 1) & 1) + (k & 1), y = s >= c.th ? 1 : 0; $('b', li).textContent = y; li.classList.toggle('one', !!y); li.classList.toggle('cur', k === cur); });
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.nr-in'), t = e.target.closest('.nr-tb'), li = e.target.closest('.nr-tt li');
        if (b) { const i = +b.dataset.i; c.inp[i] = 1 - c.inp[i]; D.sfx('key'); c.render(true); }
        else if (t) { c.th = D.clamp(c.th + +t.dataset.d, 1, 3); D.sfx('tick'); c.render(true); }
        else if (li) { const k = +li.dataset.k; c.inp = [(k >> 2) & 1, (k >> 1) & 1, k & 1]; D.sfx('key'); c.render(true); }
      });
      c.render(false);
      const tl = D.tl(); kick(tl, el);
      tl.add(D.typed($('.nr-title', el), { dur: 1.4 }), 0.1)
        .from(ins, { x: -80, opacity: 0, stagger: 0.1, duration: 0.5, clearProps: 'transform' }, 0.5)
        .from(dens, { strokeDashoffset: 1.02, stagger: 0.1, duration: 0.6, ease: 'power2.inOut' }, 0.7)
        .from(soma, { scale: 0, opacity: 0, duration: 0.6, ease: 'back.out(1.8)' }, 1.0)
        .from($('.nr-axon', el), { strokeDashoffset: 1.02, duration: 0.7, ease: 'power2.inOut' }, 1.3)
        .from(out, { scale: 0, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 1.8)
        .from($('.nr-th', el), { y: 30, opacity: 0, duration: 0.5 }, 1.5)
        .from($('.nr-tt', el), { x: 60, opacity: 0, duration: 0.6 }, 1.9)
        .from($('.nr-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.3)
        .from($('.nr-foot', el), { opacity: 0, duration: 0.6 }, 2.4);
      return [tl];
    },
    enter(el, c) { c.inp = [1, 0, 0]; c.th = 2; c.render(false); },
    live(el, c) {
      const dens = $$('.nr-den', el), axon = $('.nr-axon', el), pul = $('.nr-pulse', el);
      const dp = dens.map((d) => { const p = S(d.parentNode, 'circle', { class: 'nr-dp', r: 9 }); return p; });
      const L = dens.map((d) => d.getTotalLength()), LA = axon.getTotalLength(), t0 = performance.now();
      const tick = () => {
        const t = (performance.now() - t0) / 1000, ready = t > 1.6 || D.ctx[D.cur].tls[0].progress() > 0.9;
        const on = ready && c.inp.reduce((a, b) => a + b, 0) >= c.th;
        dens.forEach((d, i) => {
          const q = (t * 0.9 + i * 0.21) % 1, pt = d.getPointAtLength(L[i] * q);
          dp[i].setAttribute('cx', pt.x); dp[i].setAttribute('cy', pt.y); dp[i].style.opacity = ready && c.inp[i] ? 1 : 0;
        });
        const q = (t * 1.3) % 1, pa = axon.getPointAtLength(LA * q);
        pul.setAttribute('cx', pa.x); pul.setAttribute('cy', pa.y); pul.style.opacity = on ? 1 : 0;
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); dp.forEach((p) => p.remove()); pul.style.opacity = 0; };
    },
  });

  /* ═════════ 06 퍼셉트론 ═════════ */
  D.define('perc', {
    build(el, c) {
      /* 한 장의 도해가 단계에서 바뀐다: 자물쇠 달린 고정 가중치 → 돌아가는 다이얼 */
      const svg = $('.pc-card svg', el), card = $('.pc-card', el), IN = [30, 130, 230], NX = 560, NY = 130, WX = 210;
      const fx = S(null, 'g', { class: 'pc-fx' }), lr = S(null, 'g', { class: 'pc-lr' });
      c.dials = [];
      IN.forEach((y, i) => {
        const ey = NY + (y - NY) * 0.14;
        S(svg, 'line', { class: 'pc-l', x1: 62, y1: y, x2: NX - 42, y2: ey, pathLength: 1 });
        S(svg, 'circle', { class: 'pc-i', cx: 40, cy: y, r: 22 });
        S(svg, 'text', { class: 'pc-x', x: 40, y: y + 7, 'text-anchor': 'middle' }).textContent = 'x' + (i + 1);
        const wy = y + (ey - y) * ((WX - 62) / (NX - 104));
        const b = S(fx, 'g', { class: 'pc-b' });
        S(b, 'rect', { class: 'pc-box', x: WX - 26, y: wy - 20, width: 52, height: 40, rx: 6 });
        S(b, 'text', { class: 'pc-wv', x: WX, y: wy + 8, 'text-anchor': 'middle' }).textContent = '1';
        S(b, 'path', { class: 'pc-lock', d: `M${WX + 34} ${wy - 2}h22v18h-22zM${WX + 39} ${wy - 2}v-6a6 6 0 0 1 12 0v6` });
        const d = S(lr, 'g', { class: 'pc-d' });
        S(d, 'circle', { class: 'pc-dial', cx: WX, cy: wy, r: 22 });
        const tk = S(d, 'line', { class: 'pc-tick', x1: WX, y1: wy, x2: WX, y2: wy - 18 });
        const tv = S(d, 'text', { class: 'pc-wv d', x: WX + 32, y: wy + 8 }); tv.textContent = '×1.0';
        c.dials.push({ g: d, b, tk, tv, x: WX, y: wy });
      });
      svg.appendChild(fx); svg.appendChild(lr);
      S(svg, 'circle', { class: 'pc-n', cx: NX, cy: NY, r: 44 });
      S(svg, 'text', { class: 'pc-nt', x: NX, y: NY + 9, 'text-anchor': 'middle' }).textContent = 'Σ≥θ';
      S(svg, 'path', { class: 'pc-o', d: `M${NX + 44} ${NY}H740M724 ${NY - 12}L740 ${NY}L724 ${NY + 12}` });
      c.card = card;
      gsap.set($$('.pc-card .t2', el), { autoAlpha: 0 });
      c.dials.forEach((d) => { gsap.set(d.g, { scale: 0, opacity: 0, svgOrigin: `${d.x} ${d.y}` }); gsap.set(d.b, { svgOrigin: `${d.x} ${d.y}` }); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pc-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pc-por', el), { scale: 0.7, rotation: -6, opacity: 0, duration: 0.6, ease: 'back.out(2)' }, 0.5)
        .from($('.pc-ill', el), { y: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.4)
        .from($('.pc-def', el), { y: 30, opacity: 0, duration: 0.6 }, 0.8);
      tap(tl, card, 1.0);
      tl.from($$('.pc-l', el), { strokeDashoffset: 1.02, stagger: 0.1, duration: 0.5 }, 1.2);
      const s1 = D.tl();
      s1.to($$('.pc-card .t1', el), { autoAlpha: 0, duration: 0.2 }, 0)
        .to($$('.pc-card .t2', el), { autoAlpha: 1, duration: 0.3 }, 0.2)
        .to(c.dials.map((d) => d.b), { scale: 0, opacity: 0, stagger: 0.08, duration: 0.3, ease: 'back.in(2)' }, 0)
        .to(c.dials.map((d) => d.g), { scale: 1, opacity: 1, stagger: 0.08, duration: 0.45, ease: 'back.out(2.6)' }, 0.3);
      hl(s1, $('.pc-card .hl', el), 0.6);
      s1.from($('.pc-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.9);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.card.classList.toggle('lr', !!atEnd); },
    step(n, c) { c.card.classList.toggle('lr', n >= 1); },
    live(el, c) {
      const vals = [1, 1, 1], tws = [];
      const spin = () => {
        if (D.step < 1) return;
        c.dials.forEach((d, i) => {
          const v = Math.round((Math.random() * 2.6 - 0.8) * 10) / 10, o = { v: vals[i] };
          vals[i] = v;
          tws.push(gsap.to(o, { v, duration: 0.7, ease: 'power2.inOut', onUpdate() { gsap.set(d.tk, { rotation: o.v * 70, svgOrigin: `${d.x} ${d.y}` }); d.tv.textContent = '×' + o.v.toFixed(1); } }));
        });
      };
      const id = setInterval(spin, 1300);
      return () => { clearInterval(id); tws.forEach((t) => t.kill()); };
    },
  });

  /* ═════════ 07 다섯 명의 팀 ═════════ */
  const SEATS = [[140, 330], [262, 168], [490, 112], [718, 168], [840, 330]];
  D.define('team', {
    build(el, c) {
      const svg = $('.tm-svg', el), msg = $('.tm-msg', el), lnP = $('.tm-chart .ln', el), cnt = $('.tm-chart .cnt', el), btns = $$('.tm-btns .btn', el);
      S(svg, 'ellipse', { class: 'tm-table', cx: 490, cy: 392, rx: 250, ry: 104 });
      const tally = S(svg, 'text', { class: 'tm-tally', x: 490, y: 372, 'text-anchor': 'middle' });
      const dec = S(svg, 'text', { class: 'tm-dec', x: 490, y: 414, 'text-anchor': 'middle' });
      const stamp = S(svg, 'text', { class: 'tm-stamp', x: 490, y: 462, 'text-anchor': 'middle' });
      const boss = S(svg, 'g', { class: 'tm-boss' });
      S(boss, 'path', { d: 'M436 640C436 584 458 562 490 562S544 584 544 640Z' }); S(boss, 'circle', { cx: 490, cy: 536, r: 26 });
      S(svg, 'text', { class: 'tm-boss-t', x: 572, y: 600 }).textContent = '팀장 = 당신';
      c.m = SEATS.map(([x, y], i) => {
        const g = S(svg, 'g', { class: 'tm-m' });
        S(g, 'line', { class: 'tm-ray', x1: x, y1: y, x2: 490, y2: 392 });
        const halo = S(g, 'circle', { class: 'tm-halo', cx: x, cy: y, r: 58 });
        S(g, 'circle', { class: 'tm-seat', cx: x, cy: y, r: 40 });
        S(g, 'text', { class: 'tm-no', x, y: y + 12, 'text-anchor': 'middle' }).textContent = i + 1;
        const wt = S(g, 'text', { class: 'tm-w', x, y: y + 82, 'text-anchor': 'middle' });
        const sk = S(g, 'text', { class: 'tm-sk', x, y: y + 108, 'text-anchor': 'middle' }); sk.textContent = `실력 ${Math.round(ALG.SKILL[i] * 100)}%`;
        const bub = S(g, 'g', { class: 'tm-bub' }); S(bub, 'rect', { x: x + 22, y: y - 82, width: 56, height: 46, rx: 10 });
        const bt = S(bub, 'text', { x: x + 50, y: y - 49, 'text-anchor': 'middle' });
        const dl = S(g, 'text', { class: 'tm-dl', x: x - 46, y: y - 50, 'text-anchor': 'middle' });
        return { g, halo, wt, sk, bub, bt, dl, x, y };
      });
      const R0 = 40, RK = 30;
      const drawW = (anim) => c.m.forEach((m, i) => {
        const w = c.T.w[i];
        gsap.to(m.halo, { attr: { r: R0 + 4 + RK * Math.sqrt(w) }, duration: anim ? 0.6 : 0, ease: 'back.out(2)' });
        m.wt.textContent = `가중치 ${w.toFixed(2)}`;
        m.g.classList.toggle('mute', w < 0.15);
      });
      const chart = () => {
        const n = c.T.n, mx = Math.max(100, n), pts = [];
        const step = Math.max(1, Math.ceil(n / 160));
        for (let k = 4; k < n; k += step) pts.push(`${pts.length ? 'L' : 'M'}${50 + ((k + 1) / mx) * 580} ${170 - c.T.rates[k] * 158}`);
        lnP.setAttribute('d', pts.join('')); cnt.textContent = `${n}번`;
      };
      const loud = () => { const w = c.T.w, i = w.indexOf(Math.max(...w)), j = w.indexOf(Math.min(...w)); return { i, j }; };
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null; c.busy = false;
        c.T = ALG.makeTeam(20240401);
        c.m.forEach((m) => { gsap.set(m.bub, { opacity: 0 }); m.dl.textContent = ''; });
        tally.textContent = ''; dec.textContent = '회의를 열어 보세요'; stamp.textContent = ''; stamp.classList.remove('bad', 'good');
        drawW(false); chart(); btns.forEach((b) => { b.disabled = false; });
        msg.innerHTML = '처음엔 누가 유능한지 모르니, 다섯 명의 목소리를 <b>똑같은 크기</b>로 듣습니다. ‘회의 한 번’을 눌러 보세요.';
      };
      c.one = () => {
        if (c.busy) return; c.busy = true;
        const R = c.T.meet(), A = (v) => (v > 0 ? 'A' : 'B');
        const tl = gsap.timeline({ onComplete() { c.busy = false; c.anim = null; } }); c.anim = tl;
        c.m.forEach((m) => { m.dl.textContent = ''; });
        tally.textContent = ''; dec.textContent = ''; stamp.textContent = ''; stamp.classList.remove('bad', 'good');
        R.votes.forEach((v, i) => {
          const m = c.m[i];
          tl.call(() => { m.bt.textContent = A(v) + '안'; m.bub.classList.toggle('b', v < 0); D.sfx('tick'); }, null, i * 0.09)
            .fromTo(m.bub, { opacity: 0, scale: 0.3, transformOrigin: `${m.x + 30}px ${m.y - 36}px` }, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(2.6)' }, i * 0.09);
        });
        tl.call(() => { tally.textContent = `A안 ${R.tally.A.toFixed(2)} : B안 ${R.tally.B.toFixed(2)}`; }, null, 0.65)
          .call(() => { dec.textContent = `→ ${A(R.dec)}안으로 추진`; D.sfx('key'); }, null, 0.95)
          .call(() => {
            stamp.textContent = R.ok ? `성공 (정답 ${A(R.truth)}안)` : `대실패! (정답 ${A(R.truth)}안)`;
            stamp.classList.add(R.ok ? 'good' : 'bad'); D.sfx(R.ok ? 'bell' : 'thud');
          }, null, 1.35)
          .fromTo(stamp, { scale: 1.6, transformOrigin: '490px 452px' }, { scale: 1, duration: 0.35, ease: 'power3.in' }, 1.35);
        tl.call(() => {
          if (R.ok) {
            msg.innerHTML = `<b>성공!</b> 팀이 맞혔으니 목소리 크기는 <b>그대로</b> 둡니다. 퍼셉트론은 <span class="hl">틀렸을 때만</span> 가중치를 고칩니다.`;
          } else {
            const wrong = [], right = [];
            R.votes.forEach((v, i) => (v === R.truth ? right : wrong).push(i + 1));
            c.m.forEach((m, i) => { m.dl.textContent = R.dw[i] > 0 ? '▲' : R.dw[i] < 0 ? '▼' : ''; m.dl.classList.toggle('up', R.dw[i] > 0); });
            drawW(true);
            msg.innerHTML = `<b>대실패!</b> ${A(R.dec)}안을 주장한 <b>${wrong.join('·')}번</b>은 다음부터 목소리를 작게(가중치 하향), 반대 의견이 맞았던 <b>${right.join('·') || '—'}번</b>은 더 비중 있게(가중치 상향).`;
          }
          chart();
        }, null, 1.8);
      };
      c.many = () => {
        if (c.busy) return;
        if (c.anim) c.anim.kill();
        for (let k = 0; k < 100; k++) c.T.meet();
        c.m.forEach((m) => { gsap.to(m.bub, { opacity: 0, duration: 0.2 }); m.dl.textContent = ''; });
        tally.textContent = ''; dec.textContent = `회의 ${c.T.n}번 끝`; stamp.textContent = ''; stamp.classList.remove('bad', 'good');
        drawW(true); chart(); D.sfx('bell');
        const { i, j } = loud(), r = Math.round(c.T.rate(50) * 100);
        msg.innerHTML = `회의 <b>${c.T.n}</b>번. 지금 가장 크게 듣는 목소리는 <b>${i + 1}번</b>, 가장 작게 듣는 목소리는 <b>${j + 1}번</b>. 최근 50번 중 팀이 맞힌 비율 <b>${r}%</b> — 누가 유능한지 아무도 알려 주지 않았는데도.`;
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.tm-btns [data-act]');
        if (b) ({ one: c.one, many: c.many, reset: c.reset })[b.dataset.act]();
      });
      $('.tm-reveal input', el).addEventListener('change', (e) => svg.classList.toggle('reveal', e.target.checked));
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.tm-h', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.tm-table', el), { scale: 0.6, opacity: 0, transformOrigin: '490px 392px', duration: 0.6, ease: 'back.out(1.6)' }, 0.3)
        .from(c.m.map((m) => m.g), { scale: 0, transformOrigin: (i) => `${SEATS[i][0]}px ${SEATS[i][1]}px`, stagger: 0.08, duration: 0.45, ease: 'back.out(2.4)' }, 0.5)
        .from(boss, { y: 60, opacity: 0, duration: 0.5 }, 0.9)
        .from($$('.tm-panel > *', el), { x: 60, opacity: 0, stagger: 0.08, duration: 0.5 }, 0.6);
      return [tl];
    },
    enter(el, c) { c.reset(); $('.tm-reveal input', el).checked = false; $('.tm-svg', el).classList.remove('reveal'); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; c.busy = false; } },
  });

  /* ═════════ 08 선 하나로 가르기 ═════════ */
  const LO = -0.5, HI = 1.5, PX = (u) => ((u - LO) / (HI - LO)) * 640, PY = (v) => 640 - ((v - LO) / (HI - LO)) * 640;
  D.define('line', {
    build(el, c) {
      const svg = $('.ln-plot', el), msg = $('.ln-msg', el), scoreEl = $('.ln-score b', el), fEl = $('.ln-f', el), learnB = $('[data-act=learn]', el);
      const rg = S(svg, 'path', { class: 'ln-rg' });
      S(svg, 'path', { class: 'ln-ax', d: `M${PX(0)} 10V630M10 ${PY(0)}H630` });
      [['입력 1', 600, PY(0) + 40, 'end'], ['입력 2', PX(0) + 14, 30, 'start'], ['0', PX(0) - 14, PY(0) + 34, 'end'], ['1', PX(1), PY(0) + 40, 'middle'], ['1', PX(0) - 18, PY(1) + 8, 'end']]
        .forEach(([t, x, y, a]) => { S(svg, 'text', { class: 'ln-tx', x, y, 'text-anchor': a }).textContent = t; });
      S(svg, 'path', { class: 'ln-tk', d: `M${PX(1)} ${PY(0) - 8}v16M${PX(0) - 8} ${PY(1)}h16` });
      const line = S(svg, 'line', { class: 'ln-ln' });
      const cur = S(svg, 'circle', { class: 'ln-cur', r: 44, cx: -300, cy: -300 });
      const pts = ALG.PTS.map(([a, b]) => ({ g: S(svg, 'circle', { class: 'ln-pt', cx: PX(a), cy: PY(b), r: 26 }), x: S(svg, 'path', { class: 'ln-x', d: `M${PX(a) - 38} ${PY(b) - 38}l76 76M${PX(a) + 38} ${PY(b) - 38}l-76 76` }) }));
      c.W = { w1: -0.6, w2: 1, th: 0.3 }; c.gate = 'and';
      const knobs = $$('.kn', el);
      const MSG = {
        and: '손잡이를 돌려 주황 영역이 <b>참(1)인 점만</b> 덮게 해 보세요.',
        or: 'OR — 하나라도 참이면 참. 이것도 직선 하나면 됩니다.',
        xor: 'XOR — 서로 다를 때만 참. 손잡이를 마음껏 돌려 보세요.',
      };
      c.draw = () => {
        const W = c.W, g = ALG.GATES[c.gate];
        knobs.forEach((kn) => { const v = W[kn.dataset.k]; gsap.set($('.kt', kn), { rotation: D.clamp(v, -2, 2) * 67.5, svgOrigin: '60 60' }); $('output', kn).textContent = (v >= 0 ? ' ' : '') + v.toFixed(2); });
        const { poly, seg } = ALG.clip(W.w1, W.w2, W.th, LO, LO, HI, HI);
        rg.setAttribute('d', poly.length ? 'M' + poly.map(([u, v]) => `${PX(u)} ${PY(v)}`).join('L') + 'Z' : '');
        if (seg.length === 2) { line.setAttribute('x1', PX(seg[0][0])); line.setAttribute('y1', PY(seg[0][1])); line.setAttribute('x2', PX(seg[1][0])); line.setAttribute('y2', PY(seg[1][1])); line.style.opacity = 1; } else line.style.opacity = 0;
        let ok = 0;
        pts.forEach((p, i) => { const [a, b] = ALG.PTS[i], y = ALG.fire(W, a, b), good = y === g[i]; ok += good; p.g.classList.toggle('one', !!g[i]); p.x.style.opacity = good ? 0 : 1; });
        scoreEl.textContent = ok; scoreEl.parentNode.classList.toggle('win', ok === 4);
        const n = (v) => (v < 0 ? `− ${(-v).toFixed(2)}` : `+ ${v.toFixed(2)}`);
        fEl.innerHTML = `${W.w1.toFixed(2)}·입력1 ${n(W.w2)}·입력2 <b>≥</b> ${W.th.toFixed(2)} 이면 <b>1</b>`;
        return ok;
      };
      c.say = (ok) => {
        if (c.learning) return;
        if (ok === 4) msg.innerHTML = `<b>4 / 4</b> — 직선 하나로 갈랐습니다! ${c.gate === 'and' ? '다른 문제(OR, XOR)도 눌러 보세요.' : c.gate === 'or' ? '이제 XOR을 눌러 보세요.' : ''}`;
        else if (c.gate === 'xor' && c.touched) msg.innerHTML = `<b>${ok} / 4</b> — 아무리 돌려도 3 / 4가 최선입니다. 참인 두 점이 대각선으로 마주 보고 있어서, <span class="hl">직선 하나로는 절대 나눌 수 없습니다.</span>`;
        else msg.innerHTML = MSG[c.gate];
      };
      c.stop = () => { if (c.dc) c.dc.kill(); c.dc = null; if (c.tw) c.tw.kill(); c.tw = null; c.learning = false; learnB.disabled = false; gsap.set(cur, { attr: { cx: -300, cy: -300 } }); };
      c.learn = () => {
        if (c.learning) return; c.learning = true; learnB.disabled = true; c.touched = true;
        let i = 0, checks = 0, fixes = 0, clean = 0;
        const loop = () => {
          const [a, b] = ALG.PTS[i];
          gsap.to(cur, { attr: { cx: PX(a), cy: PY(b) }, duration: 0.18 });
          const from = { ...c.W }, d = ALG.percUpdate(c.W, c.gate, i, 0.3);
          checks++;
          if (d) {
            fixes++; clean = 0;
            const to = { ...c.W }; Object.assign(c.W, from);
            c.tw = gsap.to(c.W, { ...to, duration: 0.3, ease: 'power2.out', onUpdate: c.draw });
            D.sfx('tick');
            msg.innerHTML = `점 (${a}, ${b}) 틀림 → 가중치를 고친다 <span class="mono">(${fixes}번째 수정)</span>`;
          } else { clean++; msg.innerHTML = `점 (${a}, ${b}) 맞음 → 그대로`; }
          i = (i + 1) % 4;
          if (clean >= 4) { c.stop(); c.draw(); msg.innerHTML = `<b>찾았다!</b> ${fixes}번 고쳐서 4 / 4. 정답과 오답 사이를 오가며 스스로 가중치를 조정했습니다.`; D.sfx('bell'); return; }
          if (checks >= 40) { c.stop(); const ok = c.draw(); msg.innerHTML = `<b>${ok} / 4</b> — 열 바퀴를 돌며 ${fixes}번을 고쳐도 끝나지 않습니다. 고칠 때마다 다른 점이 틀립니다. <span class="hl">직선 하나로는 불가능</span>하기 때문입니다.`; D.sfx('thud'); return; }
          c.dc = gsap.delayedCall(0.36, loop);
        };
        loop();
      };
      knobs.forEach((kn) => {
        const k = kn.dataset.k; let drag = false, x0 = 0, y0 = 0, v0 = 0;
        kn.addEventListener('pointerdown', (e) => { c.stop(); drag = true; kn.setPointerCapture(e.pointerId); x0 = e.clientX; y0 = e.clientY; v0 = c.W[k]; kn.classList.add('drag'); });
        kn.addEventListener('pointermove', (e) => {
          if (!drag) return;
          const dv = ((e.clientX - x0) - (e.clientY - y0)) / D.scale * 0.01;
          const nv = D.clamp(Math.round((v0 + dv) * 20) / 20, -2, 2);
          if (nv !== c.W[k]) { c.W[k] = nv; c.touched = true; c.say(c.draw()); }
        });
        const up = () => { drag = false; kn.classList.remove('drag'); };
        kn.addEventListener('pointerup', up); kn.addEventListener('pointercancel', up);
        kn.addEventListener('wheel', (e) => { e.preventDefault(); c.stop(); c.W[k] = D.clamp(Math.round((c.W[k] - Math.sign(e.deltaY) * 0.05) * 20) / 20, -2, 2); c.touched = true; c.say(c.draw()); }, { passive: false });
      });
      el.addEventListener('click', (e) => {
        const t = e.target.closest('.lt'), l = e.target.closest('[data-act=learn]');
        if (t) { c.stop(); c.gate = t.dataset.g; c.touched = false; $$('.lt', el).forEach((x) => x.classList.toggle('on', x === t)); D.sfx('flip'); c.say(c.draw()); }
        else if (l) c.learn();
      });
      c.reset = () => { c.stop(); c.W = { w1: -0.6, w2: 1, th: 0.3 }; c.gate = 'and'; c.touched = false; $$('.lt', el).forEach((x) => x.classList.toggle('on', x.dataset.g === 'and')); c.say(c.draw()); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ln-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(svg, { opacity: 0, scale: 0.94, duration: 0.7 }, 0.3)
        .from(pts.map((p) => p.g), { attr: { r: 0 }, stagger: 0.08, duration: 0.4, ease: 'back.out(3)' }, 0.7)
        .from(line, { opacity: 0, duration: 0.4 }, 1.0)
        .from($$('.lt', el), { y: 40, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 0.5)
        .from(knobs, { scale: 0.5, opacity: 0, stagger: 0.08, duration: 0.5, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 0.8)
        .from([fEl, $('.ln-act', el), msg, $('.ln-leg', el)], { opacity: 0, y: 20, stagger: 0.08, duration: 0.45 }, 1.1)
        .from($('.ln-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 09 바둑판 운동장 ═════════ */
  D.define('field', {
    build(el, c) {
      const svg = $('.fd-svg', el), cntB = $('.fd-cnt b', el);
      const r = ALG.rng(7);
      S(svg, 'rect', { class: 'fd-ground', x: 20, y: 20, width: 1160, height: 600, rx: 44 });
      const cells = S(svg, 'g', { class: 'fd-cells' });
      for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) S(cells, 'rect', { class: (row + col) % 2 ? 'c1' : 'c0', x: 40 + col * 280, y: 40 + row * 140, width: 280, height: 140 });
      S(svg, 'path', { class: 'fd-mark', d: 'M600 20V620M600 250a70 70 0 0 1 0 140a70 70 0 0 1 0-140' });
      const half = S(svg, 'path', { class: 'fd-half' });
      const ln = S(svg, 'line', { class: 'fd-ln' });
      c.st = [];
      const slots = [[], []];
      for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) for (let k = 0; k < 3; k++) {
        const cl = (row + col) % 2;
        slots[cl].push([40 + col * 280 + 50 + k * 90 + (r() - 0.5) * 30, 40 + row * 140 + 40 + r() * 60]);
      }
      [0, 1].forEach((cl) => {
        for (let k = 0; k < 24; k++) {
          const gx = k % 4, gy = Math.floor(k / 4);
          const x0 = (cl ? 660 : 80) + gx * 120 + (r() - 0.5) * 50, y0 = 70 + gy * 96 + (r() - 0.5) * 40;
          const [x1, y1] = slots[cl][k];
          c.st.push({ c: cl, x: x0, y: y0, x0, y0, x1, y1, el: S(svg, 'circle', { class: 'fd-s ' + (cl ? 'b' : 'a'), cx: x0, cy: y0, r: 15 }) });
        }
      });
      c.line = { x: 600, y: 320, a: Math.PI / 2 };
      c.drawLine = () => {
        const { x, y, a } = c.line, dx = Math.cos(a), dy = Math.sin(a);
        const { poly, seg } = ALG.clip(-dy, dx, -dy * x + dx * y, 20, 20, 1180, 620);
        half.setAttribute('d', poly.length ? 'M' + poly.map(([u, v]) => `${u} ${v}`).join('L') + 'Z' : '');
        if (seg.length === 2) { ln.setAttribute('x1', seg[0][0]); ln.setAttribute('y1', seg[0][1]); ln.setAttribute('x2', seg[1][0]); ln.setAttribute('y2', seg[1][1]); }
        const err = ALG.lineErrors(c.st, x, y, a);
        cntB.textContent = err; cntB.classList.toggle('zero', err === 0);
      };
      c.place = (k) => c.st.forEach((s) => { s.x = k ? s.x1 : s.x0; s.y = k ? s.y1 : s.y0; s.el.setAttribute('cx', s.x); s.el.setAttribute('cy', s.y); });
      c.place(0); c.drawLine();
      const sw = (on) => [$$('.t1', el), $$('.t2', el)].forEach((g, i) => gsap.set(g, { autoAlpha: (i === 1) === on ? 1 : 0 }));
      sw(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fd-ground', el), { opacity: 0, scale: 0.96, transformOrigin: '600px 320px', duration: 0.6 }, 0.1)
        .from(c.st.map((s) => s.el), { attr: { r: 0 }, stagger: { each: 0.012, from: 'random' }, duration: 0.3, ease: 'back.out(3)' }, 0.4)
        .from(ln, { opacity: 0, duration: 0.3 }, 1.1)
        .from($('.fd-side', el), { x: 60, opacity: 0, duration: 0.6 }, 0.3)
        .from($('.fd-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.3);
      const s1 = D.tl();
      const pos = { k: 0 };
      s1.to($$('.t1', el), { autoAlpha: 0, duration: 0.25 }, 0)
        .to($$('.t2', el), { autoAlpha: 1, duration: 0.4 }, 0.25)
        .to(pos, { k: 1, duration: 1.2, ease: 'power2.inOut', onUpdate() { c.st.forEach((s) => { s.x = s.x0 + (s.x1 - s.x0) * pos.k; s.y = s.y0 + (s.y1 - s.y0) * pos.k; s.el.setAttribute('cx', s.x); s.el.setAttribute('cy', s.y); }); if (!c.liveOn) c.drawLine(); } }, 0)
        .from(cells, { opacity: 0, duration: 0.6 }, 1.0)
        .from($$('.fd-cnt, .fd-txt', el), { y: 30, opacity: 0, stagger: 0.12, duration: 0.5 }, 1.0);
      const s2 = D.tl();
      tap(s2, $('.cafe', el), 0, { rotation: 5 });
      s2.from($$('.cf-grid .c', el), { scale: 0, stagger: 0.08, duration: 0.3, ease: 'back.out(3)' }, 0.3);
      hl(s2, $('.cafe .hl', el), 0.7);
      s2.from($('.fd-foot', el), { y: 20, opacity: 0, duration: 0.5 }, 0.8);
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { c.liveOn = false; c.line = { x: 600, y: 320, a: Math.PI / 2 }; c.place(atEnd ? 1 : 0); c.drawLine(); },
    step(n, c) { if (n === 0) { c.liveOn = false; c.line = { x: 600, y: 320, a: Math.PI / 2 }; c.drawLine(); } },
    live(el, c) {
      const t0 = performance.now(); let lx = D.pointer.x, ly = D.pointer.y, ta = c.line.a;
      const tick = () => {
        if (D.step < 1) return;
        c.liveOn = true;
        const t = (performance.now() - t0) / 1000, idle = performance.now() - D.pointer.moved > 1600;
        const px = D.pointer.x - 100, py = D.pointer.y - 170;
        if (!idle && px > -40 && px < 1260 && py > -40 && py < 700) {
          const vx = D.pointer.x - lx, vy = D.pointer.y - ly;
          if (Math.hypot(vx, vy) > 3) ta = Math.atan2(vy, vx);
          c.line.x += (D.clamp(px, 20, 1180) - c.line.x) * 0.3; c.line.y += (D.clamp(py, 20, 620) - c.line.y) * 0.3;
        } else if (idle) {
          ta = t * 0.45; c.line.x += (600 + Math.sin(t * 0.7) * 260 - c.line.x) * 0.05; c.line.y += (320 + Math.cos(t * 0.53) * 130 - c.line.y) * 0.05;
        }
        let da = ((ta - c.line.a) % Math.PI + Math.PI * 1.5) % Math.PI - Math.PI / 2;
        c.line.a += da * 0.15;
        lx = D.pointer.x; ly = D.pointer.y;
        c.drawLine();
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 10 첫 번째 겨울 ═════════ */
  D.define('winter', {
    build(el, c) {
      const svg = $('.wt-chart', el), yrs = $('.yrs', svg), snow = $('.snow', svg);
      [1950, 1960, 1970, 1980, 1990].forEach((y) => {
        const x = 40 + (y - 1950) * 28;
        S(yrs, 'path', { d: `M${x} 350v10` }); S(yrs, 'text', { x, y: 388, 'text-anchor': 'middle' }).textContent = y;
      });
      c.flakes = Array.from({ length: 18 }, (_, i) => {
        const g = S(snow, 'g', { class: 'fl' }), s = 7 + (i % 3) * 3;
        S(g, 'path', { d: `M${-s} 0H${s}M${-s / 2} ${-s * 0.87}L${s / 2} ${s * 0.87}M${s / 2} ${-s * 0.87}L${-s / 2} ${s * 0.87}` });
        return { g, x: 600 + ((i * 97) % 380), y0: 10 + ((i * 53) % 300) };
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.wt-book', el), { y: 120, rotation: -14, opacity: 0, duration: 0.9, ease: 'back.out(1.3)' }, 0.3)
        .from($('.wt-who', el), { opacity: 0, x: -30, duration: 0.6 }, 0.6)
        .from($$('.ax, .yrs', svg), { opacity: 0, duration: 0.5 }, 0.6);
      hl(tl, $('.wt-who .hl', el), 1.2);
      pen(tl, $('.cv1', svg), 0.9, { duration: 1.8, ease: 'power1.inOut' });
      tap(tl, $('.m58', el), 1.4); tap(tl, $('.m69', el), 2.1);
      tl.from($$('.cap, .yl', svg), { opacity: 0, duration: 0.5 }, 2.2);
      const s1 = D.tl();
      tap(s1, $('.m74', el), 0.2);
      s1.from($('.wt-cold', el), { y: 30, opacity: 0, duration: 0.6 }, 0.3);
      hl(s1, $('.wt-cold .hl', el), 0.8);
      const s2 = D.tl();
      pen(s2, $('.cv2', svg), 0, { duration: 0.9 });
      s2.from($('.br', svg), { opacity: 0, scaleX: 0, transformOrigin: '50% 50%', duration: 0.6 }, 0.3).from($('.br-t', svg), { opacity: 0, duration: 0.4 }, 0.7);
      tap(s2, $('.m86', el), 0.8); tap(s2, $('.wt-knew', el), 1.0, { rotation: -4 }); hl(s2, $('.wt-knew .hl', el), 1.4);
      return [tl, s1, s2];
    },
    step(n, c) { c.el.classList.toggle('cold', n >= 1); },
    enter(el, c, { atEnd }) { c.el = el; el.classList.toggle('cold', !!atEnd); },
    live(el, c) {
      const tws = c.flakes.map((f) => gsap.fromTo(f.g, { x: f.x, y: f.y0 }, { y: f.y0 + 320, x: f.x + 16, duration: 5 + (f.y0 % 4), repeat: -1, ease: 'none',
        modifiers: { y: (v) => 10 + ((parseFloat(v) - 10) % 320) } }));
      return () => tws.forEach((t) => t.kill());
    },
  });

  /* ═════════ 11 다층 퍼셉트론 ═════════ */
  const LY = { h1: { w: [1, 1], th: 0.5, name: 'OR' }, h2: { w: [-1, -1], th: -1.5, name: 'NAND' }, o: { w: [1, 1], th: 1.5, name: 'AND' } };
  D.define('layers', {
    build(el, c) {
      const net = $('.ly-net', el), plot = $('.ly-plot', el);
      const N = { x1: [90, 150], x2: [90, 410], h1: [380, 130], h2: [380, 430], o: [660, 280] };
      const E = [['x1', 'h1', 'h1', 0], ['x2', 'h1', 'h1', 1], ['x1', 'h2', 'h2', 0], ['x2', 'h2', 'h2', 1], ['h1', 'o', 'o', 0], ['h2', 'o', 'o', 1]];
      c.labels = [];
      E.forEach(([a, b, k, j]) => {
        const [x1, y1] = N[a], [x2, y2] = N[b];
        S(net, 'line', { class: 'ly-e ' + (b === 'o' ? 'eo' : 'e' + k), x1, y1, x2, y2, pathLength: 1 });
        const t = j ? 0.62 : 0.38, mx = x1 + (x2 - x1) * t, my = y1 + (y2 - y1) * t;
        const g = S(net, 'g', { class: 'ly-w' }); S(g, 'rect', { x: mx - 34, y: my - 22, width: 68, height: 44, rx: 8 });
        const tx = S(g, 'text', { x: mx, y: my + 9, 'text-anchor': 'middle' }); tx.textContent = '?';
        c.labels.push({ tx, v: LY[k].w[j] });
      });
      c.nodes = {};
      Object.entries(N).forEach(([k, [x, y]]) => {
        const g = S(net, 'g', { class: 'ly-n n-' + k, 'data-n': k });
        S(g, 'circle', { cx: x, cy: y, r: k === 'o' ? 48 : 42 });
        S(g, 'text', { class: 'nm', x, y: y + 10, 'text-anchor': 'middle' }).textContent = { x1: '입력1', x2: '입력2', h1: '은닉1', h2: '은닉2', o: '출력' }[k];
        if (LY[k]) { const t = S(g, 'text', { class: 'th', x, y: y + (k === 'o' ? 82 : 76), 'text-anchor': 'middle' }); t.textContent = 'θ ?'; c.labels.push({ tx: t, v: LY[k].th, th: true }); }
        c.nodes[k] = g;
      });
      [['입력층', 90], ['은닉층', 380], ['출력층', 660]].forEach(([t, x]) => { S(net, 'text', { class: 'ly-lb', x, y: 548, 'text-anchor': 'middle' }).textContent = t; });
      const lo = -0.5, hi = 1.5, px = (u) => ((u - lo) / (hi - lo)) * 520, py = (v) => 520 - ((v - lo) / (hi - lo)) * 520;
      const band = S(plot, 'path', { class: 'ly-band', d: `M${px(-0.5)} ${py(1)}L${px(1)} ${py(-0.5)}L${px(1.5)} ${py(-0.5)}L${px(1.5)} ${py(0)}L${px(0)} ${py(1.5)}L${px(-0.5)} ${py(1.5)}Z` });
      S(plot, 'path', { class: 'ly-ax', d: `M${px(0)} 8V512M8 ${py(0)}H512` });
      const l1 = S(plot, 'line', { class: 'ly-l l-h1', x1: px(-0.5), y1: py(1), x2: px(1), y2: py(-0.5), pathLength: 1 });
      const l2 = S(plot, 'line', { class: 'ly-l l-h2', x1: px(0), y1: py(1.5), x2: px(1.5), y2: py(0), pathLength: 1 });
      S(plot, 'text', { class: 'ly-lt t-h1', x: px(-0.42), y: py(0.72) }).textContent = '은닉1의 선';
      S(plot, 'text', { class: 'ly-lt t-h2', x: px(1.1), y: py(0.56) }).textContent = '은닉2의 선';
      const pts = ALG.XOR.map(([a, b, t]) => S(plot, 'circle', { class: 'ly-pt' + (t ? ' one' : ''), cx: px(a), cy: py(b), r: 22 }));
      const score = S(plot, 'text', { class: 'ly-sc', x: 504, y: 40, 'text-anchor': 'end' }); score.textContent = '4 / 4';
      c.setVals = (show) => c.labels.forEach((l) => { l.tx.textContent = show ? (l.th ? `θ ${l.v}` : String(l.v)) : (l.th ? 'θ ?' : '?'); l.tx.parentNode.classList.toggle('q', !show); });
      c.focus = (k) => { el.classList.remove('f-h1', 'f-h2'); if (k) el.classList.add('f-' + k); };
      net.addEventListener('click', (e) => { const g = e.target.closest('.n-h1, .n-h2'); if (!g || D.step < 1) return; const k = g.dataset.n; c.focus(el.classList.contains('f-' + k) ? null : k); D.sfx('flip'); });
      const sw = $$('.ly-cap .t2', el); gsap.set(sw, { autoAlpha: 0 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ly-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.ly-e', net), { strokeDashoffset: 1.02, stagger: 0.07, duration: 0.5 }, 0.4)
        .from(Object.values(c.nodes), { scale: 0, transformOrigin: '50% 50%', stagger: 0.08, duration: 0.4, ease: 'back.out(2.4)' }, 0.3)
        .from($$('.ly-w', net), { opacity: 0, stagger: 0.05, duration: 0.3 }, 0.9)
        .from([plot], { opacity: 0, x: 40, duration: 0.6 }, 0.6)
        .from(pts, { attr: { r: 0 }, stagger: 0.08, duration: 0.35, ease: 'back.out(3)' }, 0.9)
        .from($('.ly-cap', el), { opacity: 0, duration: 0.5 }, 1.2);
      gsap.set([band, score, ...$$('.ly-lt', plot)], { opacity: 0 });
      const s1 = D.tl();
      pen(s1, l1, 0.2, { duration: 0.6 }); pen(s1, l2, 0.6, { duration: 0.6 });
      s1.to($$('.ly-lt', plot), { opacity: 1, duration: 0.3 }, 0.9)
        .to(band, { opacity: 1, duration: 0.5 }, 1.1)
        .to(score, { opacity: 1, duration: 0.3 }, 1.4)
        .to($$('.ly-cap .t1', el), { autoAlpha: 0, duration: 0.2 }, 1.2).to(sw, { autoAlpha: 1, duration: 0.3 }, 1.4);
      const s2 = D.tl();
      s2.from($('.ly-ill', el), { opacity: 0, y: 60, duration: 0.8, ease: 'power3.out' }, 0);
      tap(s2, $('.ly-q', el), 0.3, { rotation: 5 }); hl(s2, $('.ly-q .hl', el), 0.7, { duration: 1.0 });
      return [tl, s1, s2];
    },
    enter(el, c) { c.setVals(false); c.focus(null); },
    step(n, c) { c.setVals(n === 1); if (n !== 1) c.focus(null); },
  });

  /* ═════════ 12 몸짓으로 전달하기 ═════════ */
  const BLAME = [15, 20, 35, 20, 10];
  D.define('goose', {
    build(el, c) {
      const svg = $('.gs-svg', el), ans = $('.gs-ans', el), msg = $('.gs-msg', el), bl = $('.gs-blames', el), [bF, bB, bA] = $$('.gs-ctl .btn', el);
      const XS = [120, 400, 680, 960, 1240];
      S(svg, 'path', { class: 'gs-wire', d: 'M0 40H1500' });
      c.ppl = XS.map((x, i) => {
        const g = S(svg, 'g', { class: 'gs-p' });
        S(g, 'path', { class: 'leg', d: `M${x - 16} 300V400M${x + 16} 300V400` });
        const back = S(g, 'path', { class: 'arm', d: `M${x} 186L${x - 46} 246` });
        S(g, 'path', { class: 'body', d: `M${x - 42} 304C${x - 46} 222 ${x - 30} 170 ${x} 166C${x + 30} 170 ${x + 46} 222 ${x + 42} 304Z` });
        S(g, 'circle', { class: 'head', cx: x, cy: 118, r: 36 });
        const arm = S(g, 'path', { class: 'arm', d: `M${x} 186L${x + 52} 240` });
        S(g, 'text', { class: 'no', x, y: 262, 'text-anchor': 'middle' }).textContent = i + 1;
        const tag = document.createElement('div'); tag.className = 'gs-tag'; tag.style.left = (340 + x - 90) + 'px';
        tag.innerHTML = `<b class="mono">0%</b><span>책임</span>`; bl.appendChild(tag);
        return { g, arm, back, x, tag };
      });
      const dot = S(svg, 'circle', { class: 'gs-dot', r: 14, cx: -40, cy: 40 });
      const note = document.createElement('div'); note.className = 'gs-note note'; note.innerHTML = '“3번째 사람이 팔 동작을 너무 크게 했네. 여기서 의미가 왜곡됐어.<br><b>3번, 팔 동작을 20% 줄여 봐.</b>”'; el.appendChild(note);
      const gesture = (tl, p, at, amp) => {
        tl.to([p.arm], { rotation: -120 * amp, svgOrigin: `${p.x} 186`, duration: 0.18, yoyo: true, repeat: 3, ease: 'sine.inOut' }, at)
          .to([p.back], { rotation: 110 * amp, svgOrigin: `${p.x} 186`, duration: 0.18, yoyo: true, repeat: 3, ease: 'sine.inOut' }, at)
          .call(() => { c.ppl.forEach((q) => q.g.classList.toggle('on', q === p)); D.sfx('tick'); }, null, at);
      };
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null;
        gsap.set(c.ppl.flatMap((p) => [p.arm, p.back]), { rotation: 0, svgOrigin: '0 0' });
        c.ppl.forEach((p, i) => { gsap.set(p.arm, { rotation: 0, svgOrigin: `${p.x} 186` }); gsap.set(p.back, { rotation: 0, svgOrigin: `${p.x} 186` }); p.g.classList.remove('on', 'hot'); gsap.set(p.tag, { autoAlpha: 0 }); $('b', p.tag).textContent = '0%'; void i; });
        gsap.set(dot, { attr: { cx: -40 }, opacity: 0 }); dot.classList.remove('back');
        gsap.set(note, { autoAlpha: 0 });
        ans.className = 'gs-ans'; $('b', ans).textContent = '?'; $('span', ans).textContent = '정답 맞히기';
        bF.disabled = false; bB.disabled = true; bA.disabled = true;
        msg.innerHTML = '다섯 명이 일렬로 서서, 단어를 몸동작으로만 전달합니다. 첫 번째 사람에게 보여 준 제시어는 <b>거위</b>.';
      };
      const forward = (fixed) => {
        bF.disabled = bB.disabled = bA.disabled = true;
        const tl = gsap.timeline({ onComplete() { c.anim = null; } }); c.anim = tl;
        tl.set(dot, { opacity: 1, attr: { cx: 0 } }).call(() => dot.classList.remove('back'));
        c.ppl.forEach((p, i) => {
          tl.to(dot, { attr: { cx: p.x }, duration: 0.4, ease: 'power1.inOut' }, i * 0.95);
          gesture(tl, p, i * 0.95 + 0.35, fixed && i === 2 ? 0.55 : 1);
        });
        tl.to(dot, { attr: { cx: 1500 }, duration: 0.35 }, 5 * 0.95).set(dot, { opacity: 0 })
          .call(() => {
            c.ppl.forEach((q) => q.g.classList.remove('on'));
            ans.className = 'gs-ans ' + (fixed ? 'ok' : 'bad');
            $('b', ans).textContent = fixed ? '거위!' : '오리?'; $('span', ans).textContent = fixed ? '정답' : '오답';
            gsap.fromTo(ans, { scale: 1.4 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
            D.sfx(fixed ? 'bell' : 'thud');
            if (fixed) { msg.innerHTML = '이번엔 맞혔습니다. 각자 <b>얼마나 잘못했는지</b>를 알려 주니, 각자의 동작(가중치)을 <span class="hl">개별적으로</span> 고칠 수 있었던 겁니다. 이것이 역전파의 본질입니다.'; gsap.fromTo($('.gs-msg .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7 }); bF.disabled = false; bF.textContent = '① 처음부터'; c.done = true; }
            else { msg.innerHTML = '틀렸습니다. 마지막 사람만 혼낼까요? ② 버튼으로 오류를 <b>뒤로</b> 되돌려 보내 보세요.'; bB.disabled = false; }
          });
      };
      const backward = () => {
        bF.disabled = bB.disabled = bA.disabled = true;
        const tl = gsap.timeline({ onComplete() { c.anim = null; } }); c.anim = tl;
        tl.set(dot, { opacity: 1, attr: { cx: 1500 } }).call(() => dot.classList.add('back'));
        [...c.ppl].reverse().forEach((p, k) => {
          const i = 4 - k, at = k * 0.75;
          tl.to(dot, { attr: { cx: p.x }, duration: 0.4, ease: 'power1.inOut' }, at)
            .call(() => { p.g.classList.add('hot'); D.sfx('flip'); }, null, at + 0.4)
            .to(p.tag, { autoAlpha: 1, duration: 0.25 }, at + 0.4)
            .add(D.count($('b', p.tag), 0, BLAME[i], 0.45, (v) => Math.round(v) + '%', 'power2.out'), at + 0.4);
        });
        tl.to(dot, { attr: { cx: 0 }, duration: 0.3 }, 3.8).set(dot, { opacity: 0 })
          .to(note, { autoAlpha: 1, duration: 0.3 }, 3.9).from(note, { y: 20, scale: 0.9, duration: 0.4, ease: 'back.out(2)' }, 3.9)
          .call(() => { msg.innerHTML = '책임을 <b>각자의 비율</b>대로 나눴습니다. 가장 크게 왜곡한 3번에게는 구체적인 피드백까지. 이제 ③으로 고쳐서 다시 전달해 보세요.'; bA.disabled = false; }, null, 4.1);
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.gs-ctl [data-act]'); if (!b) return;
        const a = b.dataset.act;
        if (a === 'fwd') { if (c.done) { c.done = false; bF.textContent = '① 몸짓 전달'; c.reset(); } else forward(false); }
        else if (a === 'back') backward();
        else if (a === 'again') { c.ppl.forEach((p) => p.g.classList.remove('hot')); gsap.to([note, ...c.ppl.map((p) => p.tag)], { autoAlpha: 0, duration: 0.3 }); forward(true); }
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gs-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.gs-card', el), { y: 80, rotation: -10, opacity: 0, duration: 0.7, ease: 'back.out(1.6)' }, 0.4)
        .from(c.ppl.map((p) => p.g), { y: 60, opacity: 0, stagger: 0.1, duration: 0.5, ease: 'back.out(1.8)' }, 0.5)
        .from($('.gs-wire', el), { opacity: 0, duration: 0.5 }, 1.0)
        .from(ans, { scale: 0, opacity: 0, duration: 0.45, ease: 'back.out(2.5)' }, 1.1)
        .from([$('.gs-ctl', el), msg], { y: 30, opacity: 0, stagger: 0.1, duration: 0.5 }, 1.2)
        .from($('.gs-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6)
        .from($('.gs-src', el), { opacity: 0, duration: 0.5 }, 1.6);
      return [tl];
    },
    enter(el, c) { c.done = false; $('.gs-ctl .btn', el).textContent = '① 몸짓 전달'; c.reset(); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; } },
  });

  /* ═════════ 13 역전파로 XOR 풀기 ═════════ */
  D.define('bp', {
    build(el, c) {
      const net = $('.bp-net', el), cv = $('.bp-map canvas', el), ov = $('.bp-map svg', el), epB = $('.bp-ep b', el), lossP = $('.bp-loss .ln', el), outs = $('.bp-outs', el), msg = $('.bp-msg', el), runB = $('[data-act=run]', el), hidC = $('.bp-hid input', el);
      const IN = [[90, 150], [90, 370]], HID = [[330, 90], [330, 260], [330, 430]], OUT = [570, 260];
      c.e1 = []; c.e2 = []; c.ed = [];
      HID.forEach((h, j) => IN.forEach((p, i) => c.e1.push({ el: S(net, 'line', { class: 'bp-e', x1: p[0], y1: p[1], x2: h[0], y2: h[1] }), j, i, a: p, b: h })));
      HID.forEach((h, j) => c.e2.push({ el: S(net, 'line', { class: 'bp-e', x1: h[0], y1: h[1], x2: OUT[0], y2: OUT[1] }), j, a: h, b: OUT }));
      IN.forEach((p, i) => c.ed.push({ el: S(net, 'line', { class: 'bp-e direct', x1: p[0], y1: p[1], x2: OUT[0], y2: OUT[1] }), i, a: p, b: OUT }));
      c.all = [...c.e1, ...c.e2, ...c.ed];
      c.all.forEach((e) => { e.dot = S(net, 'circle', { class: 'bp-dot', r: 7, cx: -20, cy: -20 }); });
      IN.forEach(([x, y], i) => { S(net, 'circle', { class: 'bp-n', cx: x, cy: y, r: 36 }); S(net, 'text', { class: 'bp-nt', x, y: y + 9, 'text-anchor': 'middle' }).textContent = '입력' + (i + 1); });
      c.hn = HID.map(([x, y]) => S(net, 'circle', { class: 'bp-n hid', cx: x, cy: y, r: 32 }));
      S(net, 'circle', { class: 'bp-n out', cx: OUT[0], cy: OUT[1], r: 42 }); S(net, 'text', { class: 'bp-nt', x: OUT[0], y: OUT[1] + 9, 'text-anchor': 'middle' }).textContent = '출력';
      [['입력층', 90], ['은닉층', 330], ['출력층', 570]].forEach(([t, x]) => { S(net, 'text', { class: 'bp-lb', x, y: 512, 'text-anchor': 'middle' }).textContent = t; });
      const P = (u) => ((u + 0.25) / 1.5) * 500, Q = (v) => 500 - ((v + 0.25) / 1.5) * 500;
      S(ov, 'path', { class: 'bp-ax', d: `M${P(0)} 0V500M0 ${Q(0)}H500` });
      c.pts = ALG.XOR.map(([a, b, t]) => S(ov, 'circle', { class: 'bp-pt' + (t ? ' one' : ''), cx: P(a), cy: Q(b), r: 20 }));
      outs.innerHTML = ALG.XOR.map(([a, b, t]) => `<li><span>${a} · ${b}</span><i>정답 ${t}</i><b>0.50</b><u><s></s></u></li>`).join('');
      const outB = $$('b', outs), outS = $$('s', outs), ctx = cv.getContext('2d'), img = ctx.createImageData(100, 100);
      c.seed = 11;
      c.paint = () => {
        const M = c.M, pap = hexRgb(D.color('paper')), red = tokRgb('red'), sky = tokRgb('sky');
        for (let py = 0; py < 100; py++) for (let px = 0; px < 100; px++) {
          const u = -0.25 + ((px + 0.5) / 100) * 1.5, v = 1.25 - ((py + 0.5) / 100) * 1.5, y = M.fwd(u, v).y;
          const k = (py * 100 + px) * 4, col = y >= 0.5 ? red : sky, a = Math.min(1, Math.abs(y - 0.5) * 2) * (y >= 0.5 ? 0.78 : 0.6);
          img.data[k] = pap[0] + (col[0] - pap[0]) * a; img.data[k + 1] = pap[1] + (col[1] - pap[1]) * a; img.data[k + 2] = pap[2] + (col[2] - pap[2]) * a; img.data[k + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        const wv = (e) => (c.M.H ? (e.j !== undefined && e.i !== undefined ? c.M.W1[e.j][e.i] : c.M.W2[e.j]) : 0);
        c.e1.forEach((e) => { const w = c.M.H ? c.M.W1[e.j][e.i] : 0; e.w = w; });
        c.e2.forEach((e) => { e.w = c.M.H ? c.M.W2[e.j] : 0; });
        c.ed.forEach((e) => { e.w = c.M.H ? 0 : c.M.V[e.i]; });
        void wv;
        c.all.forEach((e) => { e.el.style.strokeWidth = (1.5 + Math.min(11, Math.abs(e.w) * 2.2)).toFixed(1); e.el.classList.toggle('neg', e.w < 0); });
        ALG.XOR.forEach(([a, b], i) => { const y = M.fwd(a, b).y; outB[i].textContent = y.toFixed(2); outS[i].style.width = (y * 100).toFixed(0) + '%'; });
        epB.textContent = M.ep.toLocaleString('ko-KR');
        const L = c.loss, n = L.length, mx = Math.max(1500, n), stp = Math.max(1, Math.ceil(n / 220)), d = [];
        for (let k = 0; k < n; k += stp) d.push(`${d.length ? 'L' : 'M'}${(44 + (k / mx) * 470).toFixed(1)} ${(140 - Math.min(1, L[k] / 0.8) * 126).toFixed(1)}`);
        lossP.setAttribute('d', d.join(''));
      };
      c.setRun = (on) => { c.run = on; runB.textContent = on ? '❚❚ 멈춤' : '▶ 학습'; runB.classList.toggle('on', on); };
      c.reset = (seed) => {
        if (seed !== undefined) c.seed = seed;
        c.setRun(false); c.M = ALG.makeMLP(c.seed, hidC.checked ? 3 : 0); c.loss = []; c.over = false;
        el.classList.toggle('nohid', !hidC.checked);
        c.paint();
        msg.innerHTML = hidC.checked ? '▶ 학습을 누르면 네 점을 보고(순전파 →), 틀린 만큼을 거꾸로 보내(← 역전파) 모든 가중치를 조금씩 고칩니다.'
          : '은닉층을 껐습니다. 입력이 곧장 출력으로 가는 <b>단층 퍼셉트론</b>입니다. ▶ 학습을 눌러 보세요.';
      };
      c.train = () => {
        const M = c.M;
        c.fr = (c.fr || 0) + 1;
        // 처음에는 천천히(눈으로 따라갈 수 있게), 오래 걸리면 점점 빠르게
        const per = !M.H ? 5 : M.ep < 160 ? (c.fr % 2 ? 1 : 0) : M.ep < 400 ? 2 : M.ep < 1500 ? 6 : 16;
        for (let k = 0; k < per; k++) c.loss.push(M.epoch(0.6));
        if (M.H && M.solved()) {
          c.setRun(false); c.over = true; D.sfx('bell');
          msg.innerHTML = `<b>풀렸다!</b> ${M.ep.toLocaleString('ko-KR')}번 학습해서 네 점을 모두 맞혔습니다. (0, 1)과 (1, 0)만 주황 — 직선 하나로는 긋지 못하던 <span class="hl">경계가 휘어졌습니다</span>.`;
          gsap.fromTo($('.bp-msg .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.8 });
          gsap.fromTo(c.pts, { attr: { r: 30 } }, { attr: { r: 20 }, duration: 0.5, stagger: 0.08, ease: 'back.out(3)' });
        } else if (M.H && M.ep >= 9000) {
          c.setRun(false); c.over = true;
          msg.innerHTML = '이번 출발점에서는 오차가 잘 줄지 않습니다(골짜기에 갇혔습니다). ‘가중치 새로 뽑기’로 다른 출발점에서 다시 해 보세요.';
        } else if (!M.H && M.ep >= 1500) {
          c.setRun(false); c.over = true; D.sfx('thud');
          msg.innerHTML = '단층 퍼셉트론은 아무리 학습해도 네 출력이 모두 <b>0.50</b> 근처에서 맴돕니다. 직선 하나로는 XOR을 가를 수 없기 때문입니다. 은닉층을 다시 켜 보세요.';
        }
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.bp-btns [data-act]'); if (!b) return;
        if (b.dataset.act === 'run') { if (c.over) c.reset(); c.setRun(!c.run); }
        else { c.reset(c.seed + 1); D.sfx('flip'); }
      });
      hidC.addEventListener('change', () => c.reset());
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bp-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.bp-n', net), { scale: 0, transformOrigin: '50% 50%', stagger: 0.06, duration: 0.4, ease: 'back.out(2.4)' }, 0.3)
        .from($$('.bp-e', net), { opacity: 0, stagger: 0.03, duration: 0.3 }, 0.6)
        .from($('.bp-map', el), { opacity: 0, scale: 0.94, duration: 0.7 }, 0.5)
        .from($$('.bp-side > *', el), { x: 50, opacity: 0, stagger: 0.07, duration: 0.45 }, 0.7)
        .from(msg, { opacity: 0, duration: 0.5 }, 1.2);
      return [tl];
    },
    enter(el, c) { $('.bp-hid input', el).checked = true; c.reset(11); },
    leave(el, c) { c.setRun(false); },
    live(el, c) {
      let ph = 0, last = performance.now();
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (c.run) { c.train(); c.paint(); ph = (ph + dt / 0.9) % 2; }
        const on = c.run, fwd = ph < 1, q = fwd ? ph : ph - 1;
        c.all.forEach((e) => {
          const active = on && (c.M.H ? !e.el.classList.contains('direct') : e.el.classList.contains('direct'));
          if (!active) { e.dot.style.opacity = 0; return; }
          const isOut = e.b === e.b && (e.b[0] === 570);
          let t;
          if (c.M.H) t = fwd ? (isOut ? q * 2 - 1 : q * 2) : (isOut ? q * 2 : q * 2 - 1);
          else t = q;
          if (t < 0 || t > 1) { e.dot.style.opacity = 0; return; }
          const s = fwd ? t : 1 - t;
          e.dot.setAttribute('cx', e.a[0] + (e.b[0] - e.a[0]) * s); e.dot.setAttribute('cy', e.a[1] + (e.b[1] - e.a[1]) * s);
          e.dot.style.opacity = 1; e.dot.classList.toggle('back', !fwd);
        });
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.all.forEach((e) => { e.dot.style.opacity = 0; }); };
    },
  });

  /* ═════════ 14 인공신경망의 세 층 ═════════ */
  D.define('net', {
    build(el, c) {
      const svg = $('.nt-svg', el);
      const col = (x, n, y0, dy) => Array.from({ length: n }, (_, i) => [x, y0 + i * dy]);
      const L = [col(700, 6, 380, 58), col(940, 5, 409, 58), col(1160, 5, 409, 58), [[1390, 525]]];
      c.edges = [];
      for (let l = 0; l < 3; l++) L[l].forEach((a) => L[l + 1].forEach((b) => c.edges.push({ a, b, el: S(svg, 'line', { class: 'nt-e', x1: a[0], y1: a[1], x2: b[0], y2: b[1] }) })));
      c.feed = L[0].map(([x, y], i) => S(svg, 'path', { class: 'nt-f', d: `M560 ${470 + (i - 2.5) * 22}C610 ${470 + (i - 2.5) * 22} 630 ${y} ${x - 20} ${y}`, pathLength: 1 }));
      c.nodes = L.flatMap((ln, l) => ln.map(([x, y]) => S(svg, 'circle', { class: 'nt-n l' + l, cx: x, cy: y, r: l === 3 ? 34 : 19 })));
      c.dots = Array.from({ length: 22 }, () => S(svg, 'circle', { class: 'nt-d', r: 6, cx: -20, cy: -20 }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.nt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.nt-dog', el), { x: -80, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.3)
        .from(c.feed, { strokeDashoffset: 1.02, stagger: 0.05, duration: 0.5 }, 0.8)
        .from(c.nodes, { attr: { r: 0 }, stagger: 0.025, duration: 0.3, ease: 'back.out(3)' }, 0.9)
        .from(c.edges.map((e) => e.el), { opacity: 0, duration: 0.6 }, 1.2)
        .from($('.nt-out', el), { x: 40, opacity: 0, duration: 0.5 }, 1.8)
        .add(D.count($('.nt-out b', el), 0, 98, 1.2, (v) => Math.round(v) + '%'), 1.8)
        .from($$('.nt-lb', el), { y: 40, opacity: 0, stagger: 0.12, duration: 0.5 }, 1.4);
      hl(tl, $('.nt-lb .hl', el), 2.1);
      const s1 = D.tl();
      tap(s1, $('.nt-q', el), 0, { rotation: -3 });
      const s2 = D.tl().from($('.nt-hand', el), { opacity: 0, y: 16, duration: 0.6 });
      return [tl, s1, s2];
    },
    live(el, c) {
      const tws = [];
      let k = 0;
      const shoot = () => {
        const d = c.dots[k++ % c.dots.length];
        const l = Math.random(), pool = c.edges.filter((e) => (l < 0.4 ? e.a[0] === 700 : l < 0.75 ? e.a[0] === 940 : e.a[0] === 1160));
        const e = pool[(Math.random() * pool.length) | 0];
        tws.push(gsap.fromTo(d, { attr: { cx: e.a[0], cy: e.a[1] }, opacity: 1 }, { attr: { cx: e.b[0], cy: e.b[1] }, duration: 0.55, ease: 'none', onComplete() { d.style.opacity = 0; } }));
        if (tws.length > 60) tws.splice(0, 30);
      };
      let id = 0;
      const wait = setTimeout(() => { id = setInterval(shoot, 70); }, D.ctx[D.cur].tls[0].progress() > 0.9 ? 0 : 1600);
      return () => { clearTimeout(wait); clearInterval(id); tws.forEach((t) => t.kill()); c.dots.forEach((d) => { d.style.opacity = 0; }); };
    },
  });

  /* ═════════ 15 피츠의 말년 ═════════ */
  D.define('pitts', {
    build(el) {
      const sc = $$('.sc', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pt-ill', el), { opacity: 0, y: 40, duration: 1.4, ease: 'power2.out' }, 0.1)
        .from(sc, { opacity: 0, y: 30, rotation: (i) => (i % 2 ? 4 : -4), stagger: 0.5, duration: 0.8, ease: 'power2.out' }, 0.8);
      const s1 = D.tl();
      s1.to(sc, { y: (i) => -30 - i * 10, x: (i) => (i % 2 ? 20 : -14), rotation: (i) => (i % 2 ? 5 : -5), opacity: 0.32, stagger: 0.12, duration: 1.4, ease: 'power1.out' }, 0)
        .from($('.pt-title', el), { opacity: 0, y: 30, duration: 1.0 }, 0.5)
        .from($('.pt-sub', el), { opacity: 0, duration: 0.8 }, 1.2);
      return [tl, s1];
    },
  });

  /* ═════════ 16 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = {
        y: '1986년의 힌튼과 같은 생각입니다. 그는 논문을 발표하며 이렇게 흥분했습니다. “우리가 드디어 뇌가 학습하는 방식을 알아낸 것 같다.”',
        n: '요즘의 힌튼과 같은 생각입니다. 그는 “인간의 뇌는 역전파와는 조금 다른 방식으로 학습할지도 모른다”며 새로운 연구에 매진하고 있습니다.',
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
      s1.from($('.chain-lead', el), { opacity: 0, y: 20, duration: 0.5 }, 0);
      tap(s1, $$('.recap .note', el), 0.2, { stagger: 0.18 });
      s1.from($$('.recap .lk', el), { scale: 0, opacity: 0, stagger: 0.18, duration: 0.35, ease: 'back.out(3)' }, 0.55)
        .from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.9);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
