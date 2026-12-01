/* 12장 「연구 노트」 — 슬라이드별 움직임과 조작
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

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch12_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  ALG.fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  /* 숫자를 읽었을 때 받침이 있는가(영·일·삼·육·칠·팔, 십·백·천·만) → 조사 고르기 */
  const jong = (n) => { const d = Math.abs(Math.round(n)) % 10; return d === 0 || d === 1 || d === 3 || d === 6 || d === 7 || d === 8; };
  ALG.eul = (n) => (jong(n) ? '을' : '를');
  ALG.eun = (n) => (jong(n) ? '은' : '는');
  ALG.ira = (n) => (jong(n) ? '이라고' : '라고');
  /** (으)로: 받침이 없거나 ㄹ 받침(일·칠·팔)이면 '로' */
  ALG.ro = (n) => { const d = Math.abs(Math.round(n)) % 10; return d === 0 || d === 3 || d === 6 ? '으로' : '로'; };

  /** 세로셈 곱셈을 한 자리씩. slips = { 단계번호: 'fact'|'carry'|'add' } 를 주면 그 단계에서 실수한다.
      fact: 구구단을 한 줄 더 센다(a×b 대신 a×b+b) · carry: 올린 수를 빠뜨린다 · add: 두 줄을 더하다 10을 더 센다 */
  ALG.mul = (a, b, slips = {}) => {
    const A = [...String(a)].map(Number).reverse(), B = [...String(b)].map(Number).reverse();
    const steps = [], rows = [];
    for (let j = 0; j < B.length; j++) {
      let carry = 0, val = 0; const cells = [], first = steps.length;
      for (let i = 0; i < A.length; i++) {
        const k = steps.length, want = slips[k] || null;
        const prod = A[i] * B[j], cinAvail = carry;
        const slip = want === 'carry' ? (carry > 0 ? 'carry' : null) : want === 'fact' ? 'fact' : null;
        const shown = slip === 'fact' ? prod + B[j] : prod;
        const cin = slip === 'carry' ? 0 : carry;
        const p = shown + cin, last = i === A.length - 1, place = i + j;
        const writes = [];
        let carryOut = 0;
        if (last) [...String(p)].reverse().forEach((d, q) => writes.push({ place: place + q, d: +d }));
        else { writes.push({ place, d: p % 10 }); carryOut = Math.floor(p / 10); }
        writes.forEach((w) => { val += w.d * 10 ** w.place; cells.push(w); });
        const f = `${A[i]} × ${B[j]} = ${shown}`;
        let r = cin ? `, 올린 ${cin}${ALG.eul(cin)} 더해 ${p}` : '';
        if (last) r += ` → ${p}${ALG.eul(p)} 적는다`;
        else if (carryOut) r += ` → ${p % 10}${ALG.eul(p % 10)} 적고 ${carryOut}${ALG.eul(carryOut)} 올린다`;
        else r += ` → ${p}${ALG.eul(p)} 적는다`;
        const s1 = `${A[i]}×${B[j]}=${shown}` + (cin ? ` +${cin}` : '');
        const s2 = last ? `${p} 적기` : carryOut ? `${p % 10} 적고 ${carryOut} 올림` : `${p} 적기`;
        steps.push({ type: 'mul', k, i, j, a: A[i], b: B[j], prod, shown, cin, cinAvail, p, last, writes, carryOut, carryPlace: place + 1, f, r, text: f + r, s1, s2, slip, out: last ? p : p % 10 });
        carry = carryOut;
      }
      rows.push({ j, val, cells, first, lastStep: steps.length - 1 });
    }
    let answer = rows[0].val;
    if (B.length > 1) {
      const k = steps.length, slip = slips[k] === 'add' ? 'add' : null;
      const exact = rows.reduce((s, x) => s + x.val, 0), total = slip ? exact + 10 : exact;
      const vals = rows.map((x) => ALG.fmt(x.val));
      const f = `${vals.join(' + ')} = ${ALG.fmt(total)}`;
      steps.push({ type: 'sum', k, rows: rows.map((x) => x.val), exact, total, slip, pre: '두 줄을 더한다: ', f, r: '', text: '두 줄을 더한다: ' + f,
        writes: [...String(total)].reverse().map((d, q) => ({ place: q, d: +d })), s1: vals.join('+'), s2: `= ${ALG.fmt(total)}`, out: total });
      answer = total;
    }
    return { a, b, A, B, steps, rows, answer, exact: a * b, ok: answer === a * b };
  };
  /** 단계가 제 입력만 놓고 보면 맞는가(앞에서 받은 값이 틀렸어도 계산 자체는 맞을 수 있다) */
  ALG.localOk = (s) => (s.type === 'sum' ? s.total === s.exact : s.shown === s.prod && s.cin === s.cinAvail);
  /** 그 단계에서 일어날 수 있는 실수의 종류 */
  ALG.slipKinds = (s) => (s.type === 'sum' ? ['add'] : s.cinAvail ? ['fact', 'carry'] : ['fact']);
  /** 장난감 모델의 '직관': 구구단은 외워 두었고, 나머지는 어림셈(각 수를 가장 큰 자리로 반올림)으로 곧장 답한다 */
  ALG.round1 = (n) => { if (n < 10) return n; const m = 10 ** (String(n).length - 1); return Math.round(n / m) * m; };
  ALG.jump = (a, b) => ALG.round1(a) * ALG.round1(b);
  ALG.problem = (size, r) => {
    const R = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    return { '1x1': () => [R(2, 9), R(2, 9)], '2x1': () => [R(11, 99), R(2, 9)], '2x2': () => [R(11, 99), R(11, 99)], '3x2': () => [R(101, 999), R(11, 99)] }[size]();
  };
  /** 실험대: 같은 크기의 문제 n개를 ①곧장 ②③단계별로 풀게 해 맞힌 수를 센다 */
  ALG.labBatch = (size, n, seed) => {
    const r = ALG.rng(seed); let jump = 0, cot = 0;
    for (let k = 0; k < n; k++) { const [a, b] = ALG.problem(size, r); if (ALG.jump(a, b) === a * b) jump++; if (ALG.mul(a, b).ok) cot++; }
    return { jump, few: cot, zero: cot, n };
  };
  /** 실수하는 장난감 모델: 단계마다 확률 p 로 실수한다 */
  ALG.noisy = (a, b, p, r) => {
    const base = ALG.mul(a, b), slips = {};
    base.steps.forEach((s, k) => { if (r() < p) { const o = ALG.slipKinds(s); slips[k] = o[(r() * o.length) | 0]; } });
    return ALG.mul(a, b, slips);
  };
  /** 가장 많이 나온 답(동률이면 먼저 나온 답) */
  ALG.vote = (answers) => {
    const m = new Map(); answers.forEach((v) => m.set(v, (m.get(v) || 0) + 1));
    const counts = [...m.entries()].sort((x, y) => y[1] - x[1]);
    return { winner: counts[0][0], count: counts[0][1], counts };
  };
  ALG.SC_P = 0.15;
  ALG.scBatch = (n, chains, p, seed) => {
    const r = ALG.rng(seed); let single = 0, major = 0;
    for (let k = 0; k < n; k++) {
      const [a, b] = ALG.problem('2x2', r), runs = Array.from({ length: chains }, () => ALG.noisy(a, b, p, r));
      if (runs[0].ok) single++;
      if (ALG.vote(runs.map((x) => x.answer)).winner === a * b) major++;
    }
    return { single, major, n };
  };
  /* 미로: 완전 미로('자라는 나무' 방식 — 70%는 막 판 칸에서, 30%는 아무 칸에서 이어 판다)를 만들고,
     한 갈래로만 가는 길과 되돌아가며 찾는 길을 비교한다 */
  ALG.maze = (W, H, seed) => {
    const r = ALG.rng(seed), open = Array.from({ length: W * H }, () => [false, false, false, false]); // 북 동 남 서
    const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], seen = new Uint8Array(W * H), live = [0]; seen[0] = 1;
    while (live.length) {
      const idx = r() < 0.7 ? live.length - 1 : (r() * live.length) | 0, c = live[idx], x = c % W, y = (c / W) | 0, opts = [];
      for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (nx >= 0 && ny >= 0 && nx < W && ny < H && !seen[ny * W + nx]) opts.push(d); }
      if (!opts.length) { live.splice(idx, 1); continue; }
      const d = opts[(r() * opts.length) | 0], nb = (y + DY[d]) * W + x + DX[d];
      open[c][d] = true; open[nb][(d + 2) % 4] = true; seen[nb] = 1; live.push(nb);
    }
    return { W, H, open, start: 0, goal: W * H - 1 };
  };
  ALG.nbrs = (m, c) => { const x = c % m.W, y = (c / m.W) | 0, out = []; [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy], d) => { if (m.open[c][d]) out.push((y + dy) * m.W + x + dx); }); return out; };
  ALG.dist = (m, a, b) => Math.abs((a % m.W) - (b % m.W)) + Math.abs(((a / m.W) | 0) - ((b / m.W) | 0));
  const order = (m, list) => list.sort((p, q) => ALG.dist(m, p, m.goal) - ALG.dist(m, q, m.goal));
  /** CoT: 갈림길에서 출구에 가까워 보이는 쪽을 고르고, 되돌아가지 않는다 */
  ALG.cot = (m) => {
    const path = [m.start], seen = new Set(path); let c = m.start;
    while (c !== m.goal) {
      const cand = order(m, ALG.nbrs(m, c).filter((n) => !seen.has(n)));
      if (!cand.length) return { ok: false, path, dead: c };
      c = cand[0]; seen.add(c); path.push(c);
    }
    return { ok: true, path };
  };
  /** ToT: 같은 순서로 고르되, 막다른 길이면 이전 갈림길로 되돌아가(백트래킹) 다른 가지를 탐색한다 */
  ALG.tot = (m) => {
    const ev = [{ t: 'visit', c: m.start }], seen = new Set([m.start]), st = [m.start]; let dead = 0;
    while (st.length) {
      const c = st[st.length - 1];
      if (c === m.goal) { ev.push({ t: 'goal' }); return { ok: true, ev, path: [...st], dead, seen: seen.size }; }
      const cand = order(m, ALG.nbrs(m, c).filter((n) => !seen.has(n)));
      if (cand.length) {
        if (cand.length > 1) ev.push({ t: 'fork', c, cand: [...cand] });
        const n = cand[0]; seen.add(n); st.push(n); ev.push({ t: 'visit', c: n, from: c });
      } else {
        if (ALG.nbrs(m, c).length === 1) { ev.push({ t: 'dead', c }); dead++; }
        st.pop(); ev.push({ t: 'back', c, to: st[st.length - 1] });
      }
    }
    return { ok: false, ev, path: [], dead, seen: seen.size };
  };
  /* 사고의 그래프: '예산' 줄기와 '날씨' 줄기를 따로 돌린 뒤 합친다. 여행지·비용은 시연용 */
  ALG.PLACES = [
    { n: '섬 캠핑', cost: 18, out: true }, { n: '도시 미술관', cost: 24, out: false }, { n: '호숫가 자전거', cost: 27, out: true },
    { n: '바닷가 마을', cost: 36, out: true }, { n: '산속 온천', cost: 45, out: false },
  ];
  ALG.got = (budget, rain) => {
    const P = ALG.PLACES, money = P.map((p) => p.cost <= budget), sky = P.map((p) => (rain ? !p.out : true));
    const pref = (p) => (!rain && p.out ? 1 : 0);
    const both = P.filter((p, i) => money[i] && sky[i]).sort((x, y) => pref(y) - pref(x) || y.cost - x.cost);
    return { money, sky, pref: P.map(pref), pick: both[0] || null, both };
  };
  D.ch12 = ALG;

  const BOOK = ALG.mul(23, 47);
  /** 단계 문장을 HTML 로(식은 굵게) */
  const stepHtml = (s, tag = 'b') => `${s.pre || ''}<${tag}>${s.f}</${tag}>${s.r}`;

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el, c) {
      const svg = $('.cv-chain', el);
      const N = 13, L = 30, AX = 968, AY = 878, FLOOR = 914;
      Object.assign(c, { N, L, AX, AY, FLOOR });
      c.links = Array.from({ length: N }, (_, i) => {
        const g = S(svg, 'g'), ry = i % 2 ? 11 : 4;
        S(g, 'ellipse', { class: 'lk-o', rx: L * 0.66, ry }); S(g, 'ellipse', { class: 'lk-c ' + (i % 2 ? 'a' : 'b'), rx: L * 0.66, ry });
        return g;
      });
      c.hint = S(svg, 'circle', { class: 'cv-hint', r: 20 });
      c.tab = S(svg, 'circle', { class: 'cv-tab', r: 13 });
      c.grab = S(svg, 'circle', { class: 'cv-grab', r: 42, 'data-nodrag': '' });
      c.reset = () => { c.P = Array.from({ length: N + 1 }, (_, i) => { const x = AX - 12 - i * L * 0.97, y = i === 0 ? AY : FLOOR; return { x: i ? x : AX, y, px: i ? x : AX, py: y }; }); };
      c.draw = () => {
        for (let i = 0; i < N; i++) {
          const a = c.P[i], b = c.P[i + 1], ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
          c.links[i].setAttribute('transform', `translate(${((a.x + b.x) / 2).toFixed(1)} ${((a.y + b.y) / 2).toFixed(1)}) rotate(${ang.toFixed(1)})`);
        }
        const e = c.P[N];
        [c.tab, c.hint, c.grab].forEach((k) => { k.setAttribute('cx', e.x.toFixed(1)); k.setAttribute('cy', e.y.toFixed(1)); });
      };
      c.reset(); c.draw();
      c.drag = false; c.tx = 0; c.ty = 0;
      c.grab.addEventListener('pointerdown', (e) => { c.drag = true; c.touched = true; c.grab.setPointerCapture(e.pointerId); c.grab.classList.add('drag'); const q = D.toStage(e); c.tx = q.x; c.ty = q.y; D.sfx('tick'); });
      c.grab.addEventListener('pointermove', (e) => { if (!c.drag) return; const q = D.toStage(e); c.tx = q.x; c.ty = q.y; });
      const up = () => { c.drag = false; c.grab.classList.remove('drag'); };
      c.grab.addEventListener('pointerup', up); c.grab.addEventListener('pointercancel', up);
      const tl = D.tl(); kick(tl, el);
      tl.fromTo($('.cv-ill', el), { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-ill', el), { y: 30, duration: 1.6, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 2.4 }), 0.5)
        .from(c.links, { opacity: 0, duration: 0.18, stagger: 0.05 }, 1.3)
        .from([c.tab], { opacity: 0, duration: 0.3 }, 2.2);
      pen(tl, $('.cv-ring path', el), 2.6, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 3.0)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.8)
        .from($('.cv-hand', el), { opacity: 0, x: -20, duration: 0.5 }, 3.4);
      tap(tl, $('.cv-note', el), 3.6);
      return [tl];
    },
    enter(el, c) { c.reset(); c.draw(); c.drag = false; },
    live(el, c) {
      const { N, L, AX, AY, FLOOR } = c;
      const hint = c.touched ? null : gsap.fromTo(c.hint, { attr: { r: 16 }, opacity: 0.9 }, { attr: { r: 40 }, opacity: 0, duration: 1.3, repeat: -1, ease: 'power2.out', delay: 3.6 });
      const tick = () => {
        const P = c.P;
        for (let i = 1; i <= N; i++) {
          const p = P[i]; if (c.drag && i === N) continue;
          const vx = (p.x - p.px) * 0.975, vy = (p.y - p.py) * 0.975;
          p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + 0.9;
        }
        if (c.drag) { const e = P[N]; e.px = e.x; e.py = e.y; e.x += (D.clamp(c.tx, 30, 1890) - e.x) * 0.5; e.y += (D.clamp(c.ty, 40, FLOOR) - e.y) * 0.5; if (hint) { hint.kill(); gsap.set(c.hint, { opacity: 0 }); } }
        else if (performance.now() - D.pointer.moved < 90) {
          P.forEach((p, i) => { if (!i) return; const dx = p.x - D.pointer.x, dy = p.y - D.pointer.y, d = Math.hypot(dx, dy); if (d < 34 && d > 0.1) { p.x += (dx / d) * (34 - d) * 0.5; p.y += (dy / d) * (34 - d) * 0.5; } });
        }
        for (let it = 0; it < 14; it++) {
          P[0].x = AX; P[0].y = AY;
          for (let i = 0; i < N; i++) {
            const a = P[i], b = P[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - L) / d;
            const fa = i === 0 ? 0 : 1, fb = c.drag && i + 1 === N ? 0 : 1, s = fa + fb;
            if (!s) continue;
            a.x += (dx * f * fa) / s; a.y += (dy * f * fa) / s; b.x -= (dx * f * fb) / s; b.y -= (dy * f * fb) / s;
          }
          for (let i = 1; i <= N; i++) { const p = P[i]; if (p.y > FLOOR) { p.y = FLOOR; p.py = FLOOR; p.px += (p.x - p.px) * 0.25; } p.x = D.clamp(p.x, 20, 1900); }
        }
        c.draw();
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); if (hint) hint.kill(); gsap.set(c.hint, { opacity: 0 }); c.drag = false; };
    },
  });

  /* ═════════ 02 곧장 점프 ═════════ */
  D.define('jump', {
    build(el, c) {
      const dart = $('.jp-dart', el), needs = $('.jp-needs', el), ok = $('.jp-tg.ok', el), bad = $('.jp-tg.bad', el), right = $('.jp-tg.right', el);
      const dots = [[730, 470], [910, 600], [1090, 400], [1270, 540]].map(([x, y]) => S(needs, 'circle', { cx: x, cy: y, r: 13 }));
      gsap.set(dart, { opacity: 0 });
      c.calls = [];
      c.throwDart = () => {
        if (c.tw) c.tw.kill();
        const tgt = c.mode ? bad : ok, o = { x: 520 };
        ok.classList.remove('hit'); bad.classList.remove('stuck');
        gsap.set(dart, { opacity: 1 }); dart.setAttribute('transform', 'translate(520 600)');
        c.tw = gsap.timeline()
          .to(o, { x: 1498, duration: 0.42, ease: 'power2.in', onUpdate() { dart.setAttribute('transform', `translate(${o.x.toFixed(1)} 600)`); } })
          .call(() => {
            D.sfx(c.mode ? 'thud' : 'bell');
            if (c.mode) bad.classList.add('stuck'); else ok.classList.add('hit');
            gsap.fromTo(tgt, { x: 10 }, { x: 0, duration: 0.5, ease: 'elastic.out(1.2, 0.3)' });
          });
      };
      c.later = (t) => { c.calls.forEach((k) => k.kill()); c.calls = [gsap.delayedCall(t, c.throwDart)]; };
      $('.jp-q', el).addEventListener('click', () => c.throwDart());
      gsap.set([bad, right, ...$$('.jp-q .t2', el)], { autoAlpha: 0 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.jp-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.jp-q', el), { x: -80, opacity: 0, duration: 0.6, clearProps: 'transform' }, 0.4)
        .from(ok, { scale: 0, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 0.7);
      pen(tl, $('.jp-line', el), 0.9, { duration: 0.6 });
      const s1 = D.tl();
      s1.to($$('.jp-q .t1', el), { autoAlpha: 0, duration: 0.2 }, 0).to($$('.jp-q .t2', el), { autoAlpha: 1, duration: 0.3 }, 0.2)
        .to(ok, { autoAlpha: 0, scale: 0.6, duration: 0.3 }, 0).to(bad, { autoAlpha: 1, duration: 0.3 }, 0.25)
        .to(right, { autoAlpha: 1, duration: 0.01 }, 0.3).from(right, { scale: 0, duration: 0.5, ease: 'back.out(2)' }, 0.3);
      pen(s1, $('.jp-need', el), 0.4, { duration: 1.1 });
      s1.from(dots, { attr: { r: 0 }, stagger: 0.18, duration: 0.3, ease: 'back.out(3)' }, 0.6)
        .from($('.jp-how', el), { y: 30, opacity: 0, duration: 0.5 }, 1.5)
        .from($('.jp-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.1);
      hl(s1, $('.jp-how .hl', el), 1.9);
      c.ok = ok; c.bad = bad; c.dart = dart;
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.mode = atEnd ? 1 : 0; gsap.set(c.dart, { opacity: 0 }); c.ok.classList.remove('hit'); c.bad.classList.remove('stuck'); c.later(atEnd ? 0.4 : 1.6); },
    step(n, c) { c.mode = n; gsap.set(c.dart, { opacity: 0 }); c.ok.classList.remove('hit'); c.bad.classList.remove('stuck'); if (n) c.later(1.2); },
    leave(el, c) { c.calls.forEach((k) => k.kill()); if (c.tw) c.tw.kill(); },
  });

  /* ═════════ 03 연습장 ═════════ */
  D.define('pad', {
    build(el, c) {
      const grid = $('.pd-grid', el), log = $('.pd-log', el), [bW, bR] = $$('.pd-ctl .btn', el), buzz = $('.pd-buzz', el);
      const M = BOOK, X = (place) => 440 - place * 72, ROW = { a: 128, b: 224, r0: 322, r1: 418, sum: 516 }, CY = [84, 40];
      c.total = M.steps.length; c.n = 0;
      const dig = (txt, x, y, cls = '') => { const d = document.createElement('div'); d.className = 'pd-d ' + cls; d.textContent = txt; d.style.left = x + 'px'; d.style.top = y + 'px'; grid.appendChild(d); return d; };
      const car = (txt, x, y, cls = '') => { const d = document.createElement('div'); d.className = 'pd-c ' + cls; d.textContent = txt; d.style.left = x + 'px'; d.style.top = y + 'px'; grid.appendChild(d); return d; };
      const rule = (y, w) => { const r = document.createElement('i'); r.className = 'pd-rule'; r.style.top = y + 'px'; if (w) r.style.left = w + 'px'; grid.appendChild(r); return r; };
      const cur = document.createElement('i'); cur.className = 'pd-cur';
      const circ = S(null, 'svg', { class: 'pd-circ', viewBox: '0 0 300 140' });
      S(circ, 'path', { pathLength: 1, d: 'M168 14C250 16 296 50 290 80S206 134 128 130 6 104 12 66 80 8 196 18' });
      c.render = (n, anim) => {
        grid.innerHTML = ''; grid.appendChild(cur); grid.appendChild(circ);
        M.A.forEach((d, i) => dig(d, X(i), ROW.a));
        M.B.forEach((d, i) => dig(d, X(i), ROW.b));
        dig('×', 60, ROW.b, 'op'); rule(ROW.r0);
        const fresh = [];
        for (let k = 0; k < n; k++) {
          const s = M.steps[k], last = k === n - 1;
          if (s.type === 'mul') {
            const y = s.j ? ROW.r1 : ROW.r0;
            if (s.j && s.i === 0) dig('0', X(0), ROW.r1, 'z');
            s.writes.forEach((w) => { const e = dig(w.d, X(w.place), y); if (last) fresh.push(e); });
            if (s.carryOut) { const e = car(s.carryOut, X(s.carryPlace - s.j), CY[s.j], s.j === 0 && n > M.rows[0].lastStep + 1 ? 'old' : ''); if (last) fresh.push(e); }
            if (last) { cur.style.left = X(s.writes[0].place) + 'px'; cur.style.top = y + 'px'; }
          } else {
            rule(ROW.sum, 60);
            s.writes.forEach((w) => { const e = dig(w.d, X(w.place), ROW.sum, 'ans'); if (last) fresh.push(e); });
            cur.style.left = X(s.writes.length - 1) + 'px'; cur.style.top = ROW.sum + 'px';
          }
        }
        cur.style.opacity = n && n < c.total + 1 ? 1 : 0;
        if (n === c.total) {
          cur.style.opacity = 0;
          const w = 72 * M.steps[n - 1].writes.length + 70;
          Object.assign(circ.style, { left: X(M.steps[n - 1].writes.length - 1) - 34 + 'px', top: ROW.sum - 20 + 'px', width: w + 'px', height: '136px' });
          gsap.fromTo($('path', circ), { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: anim ? 0.8 : 0, ease: 'power2.out', delay: anim ? 0.25 : 0 });
        } else gsap.set($('path', circ), { strokeDashoffset: 1.02 });
        if (anim && fresh.length) gsap.from(fresh, { opacity: 0, y: -14, scale: 1.3, stagger: 0.08, duration: 0.35, ease: 'back.out(2.4)' });
        // 풀이 기록
        log.innerHTML = M.steps.slice(0, n).map((s, k) => `<li class="${k < 2 ? 'book' : 'calc'}">${stepHtml(s)}<small>${k < 2 ? '책의 풀이' : '같은 방식으로 · 단순 계산'}</small></li>`).join('');
        if (anim && n) gsap.from(log.lastElementChild, { x: 30, opacity: 0, duration: 0.4, ease: 'power3.out' });
        bW.disabled = n >= c.total; bW.textContent = n >= c.total ? '다 적었다' : '한 줄 적기';
        c.n = n; c.done = n >= c.total;
        buzz.classList.toggle('done', c.done);
        if (c.done) buzz.textContent = '아하, 1,081!';
        if (anim) D.sfx(c.done ? 'bell' : 'key');
      };
      bW.addEventListener('click', () => { if (c.n < c.total) c.render(c.n + 1, true); });
      bR.addEventListener('click', () => c.render(0, false));
      c.render(0, false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pd-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      pen(tl, $$('.pd-face, .pd-cl', el), 0.4, { duration: 1.0, stagger: 0.3 });
      tl.from($$('.pd-dot', el), { attr: { r: 0 }, stagger: 0.1, duration: 0.3, ease: 'back.out(3)' }, 1.1)
        .from(buzz, { opacity: 0, duration: 0.3 }, 1.3)
        .from($('.pd-cap', el), { opacity: 0, y: 16, duration: 0.5 }, 1.5)
        .from($('.pd-pad', el), { y: 60, rotation: 3, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.5)
        .from($$('.pd-lead, .pd-ctl, .pd-src', el), { x: 40, opacity: 0, stagger: 0.1, duration: 0.5 }, 1.0);
      return [tl, ...Array.from({ length: c.total }, () => D.tl())];
    },
    enter(el, c, { atEnd }) { c.render(atEnd ? c.total : 0, false); },
    step(n, c, fwd) { if (fwd && c.n >= n) return; c.render(n, true); },
    live(el, c) {
      const buzz = $('.pd-buzz', el);
      const id = setInterval(() => {
        if (c.done) return;
        const v = 600 + Math.floor(Math.random() * 1400);
        buzz.textContent = ['', '?', ''][(Math.random() * 3) | 0] + ALG.fmt(v) + '?';
      }, 120);
      return () => clearInterval(id);
    },
  });

  /* ═════════ 04 생각의 사슬 ═════════ */
  D.define('chain', {
    build(el, c) {
      const svg = $('.ch-svg', el), XS = [245, 535, 825, 1115, 1405, 1695], CY = 220;
      S(svg, 'text', { class: 'ch-q', x: 128, y: 70 }).textContent = '질문: 23 × 47은?';
      c.g = XS.map((x, i) => {
        const g = S(svg, 'g', { class: 'ch-g' }), ans = i === XS.length - 1;
        S(g, 'rect', { class: 'ch-big' + (ans ? ' ans' : ''), x: x - 125, y: CY - 78, width: 250, height: 156, rx: 78 });
        S(g, 'text', { class: 'ch-no', x, y: CY - 96, 'text-anchor': 'middle' }).textContent = ans ? '답' : `단계 ${i + 1}`;
        if (ans) S(g, 'text', { class: 'ch-ta', x, y: CY + 20, 'text-anchor': 'middle' }).textContent = ALG.fmt(BOOK.answer);
        else {
          const s = BOOK.steps[i];
          S(g, 'text', { class: 'ch-t1', x, y: CY - 4, 'text-anchor': 'middle' }).textContent = s.s1;
          S(g, 'text', { class: 'ch-t2', x, y: CY + 34, 'text-anchor': 'middle' }).textContent = s.s2;
        }
        return g;
      });
      c.cons = XS.slice(0, -1).map((x) => S(svg, 'path', { class: 'ch-con', pathLength: 1, d: `M${x + 98} ${CY}H${x + 192}` }));
      c.pulse = S(svg, 'circle', { class: 'ch-pulse', r: 10, cx: -40, cy: CY, opacity: 0 });
      c.XS = XS;
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ch-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.1)
        .from($('.ch-en', el), { x: -40, opacity: 0, duration: 0.5 }, 0.5)
        .from($$('.ch-vs > span', el), { opacity: 0, scale: 0.8, stagger: 0.12, duration: 0.35, ease: 'back.out(2)' }, 0.3)
        .from($('.ch-vs > svg:not(.x) path', el), { strokeDashoffset: 1.02, duration: 0.4, ease: 'power2.in' }, 0.45)
        .from($('.ch-vs svg.x path', el), { strokeDashoffset: 1.02, duration: 0.45, ease: 'power2.out' }, 0.95)
        .from($('.ch-vs small', el), { opacity: 0, y: -10, duration: 0.4 }, 1.2)
        .from($('.ch-q', svg), { opacity: 0, duration: 0.4 }, 0.6)
        .from(c.g, { scale: 0.5, opacity: 0, transformOrigin: '50% 50%', stagger: 0.18, duration: 0.45, ease: 'back.out(2)' }, 0.7);
      pen(tl, c.cons, 0.95, { stagger: 0.18, duration: 0.35 });
      tl.from($('.ch-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.0)
        .from($('.ch-def', el), { y: 30, opacity: 0, duration: 0.6 }, 1.8);
      hl(tl, $('.ch-def .hl', el), 2.4, { duration: 1.0 });
      return [tl];
    },
    live(el, c) {
      const t0 = performance.now();
      const tick = () => {
        const t = (performance.now() - t0) / 1000 - 2.6;
        if (t < 0) return;
        const q = (t / 3.2) % 1, x = c.XS[0] + (c.XS[5] - c.XS[0]) * q, k = Math.round(q * 5);
        c.pulse.setAttribute('cx', x.toFixed(1)); c.pulse.setAttribute('opacity', 1);
        c.g.forEach((g, i) => { const on = i === k; if (on !== g._on) { g._on = on; $('.ch-big', g).style.stroke = on ? D.color('red') : ''; } });
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.pulse.setAttribute('opacity', 0); c.g.forEach((g) => { g._on = false; $('.ch-big', g).style.stroke = ''; }); };
    },
  });

  /* ═════════ 05 추론의 벽 ═════════ */
  D.define('wall', {
    build(el, c) {
      const svg = $('.wl-chart', el), X0 = 80, X1 = 1040, Y0 = 520;
      const T = (x) => (x - X0) / (X1 - X0);
      const ss = (u) => { u = D.clamp(u, 0, 1); return u * u * (3 - 2 * u); };
      const f1 = (t) => 500 - 400 * Math.pow(t, 0.9);
      const f2 = (t) => 500 - 122 * (1 - Math.exp(-5.5 * t));
      const f3 = (t) => f2(t) - 262 * ss((t - 0.42) / 0.5);
      const P = (f, a = 0, b = 1) => { let d = ''; for (let k = 0; k <= 80; k++) { const t = a + ((b - a) * k) / 80; d += `${k ? 'L' : 'M'}${(X0 + t * (X1 - X0)).toFixed(1)} ${f(t).toFixed(1)}`; } return d; };
      S(svg, 'path', { class: 'wl-ax', d: `M${X0} 30V${Y0}H${X1 + 20}` });
      S(svg, 'text', { class: 'wl-axt', x: X0 + 10, y: 30 }).textContent = '성능';
      S(svg, 'text', { class: 'wl-axt', x: X0 + 4, y: 592 }).textContent = '모델의 크기 · 학습량 →';
      S(svg, 'text', { class: 'wl-cap', x: X1 + 20, y: 30, 'text-anchor': 'end' }).textContent = '곡선은 흐름을 보여 주는 개념도이며 실제 데이터가 아닙니다';
      // 추론의 벽: 스케일링 곡선이 이미 위로 지나간 곳부터 깐다. 주황 곡선이 뚫고 지나가는 벽돌은 2단계에서 무너진다
      const wall = S(svg, 'g', { class: 'wl-wall' }), broken = [];
      let xa = X1, xb = X0;
      for (let k = 0; k <= 400; k++) { const t = 0.42 + (0.58 * k) / 400, y = f3(t), x = X0 + t * (X1 - X0); if (y <= 372 && y >= 312) { xa = Math.min(xa, x); xb = Math.max(xb, x); } }
      for (let r = 0; r < 2; r++) for (let k = 0; k < 10; k++) {
        const x = 560 + k * 56 + (r ? 28 : 0); if (x + 56 > X1 + 10) continue;
        const b = S(wall, 'rect', { x, y: 318 + r * 26, width: 56, height: 26 });
        if (x + 56 > xa - 10 && x < xb + 10) broken.push(b);
      }
      const wt = S(svg, 'text', { class: 'wl-wallt', x: 566, y: 306 }); wt.textContent = '추론의 벽 — 정체';
      const c1 = S(svg, 'path', { class: 'wl-c1', pathLength: 1, d: P(f1) });
      const c2 = S(svg, 'path', { class: 'wl-c2', pathLength: 1, d: P(f2) });
      const c3 = S(svg, 'path', { class: 'wl-c3', pathLength: 1, d: P(f3, 0.42, 1) });
      const l1 = S(svg, 'text', { class: 'wl-lb', x: 780, y: 118, 'text-anchor': 'end' }); l1.textContent = '스케일링 법칙의 기대';
      const l2 = S(svg, 'text', { class: 'wl-lb s', x: X1, y: 420, 'text-anchor': 'end' }); l2.textContent = '복잡한 산술 · 상식 · 기호 추론';
      const l3 = S(svg, 'text', { class: 'wl-lb o', x: 640, y: 232, 'text-anchor': 'end' }); l3.textContent = '중간 풀이 예시를 보여 주자 →';
      const cur = S(svg, 'line', { class: 'wl-cur', y1: 40, y2: Y0 });
      const box = S(svg, 'rect', { class: 'wl-box', rx: 4 });
      const d1 = S(svg, 'circle', { class: 'wl-dot d1', r: 12 }), d2 = S(svg, 'circle', { class: 'wl-dot d2', r: 13 }), d3 = S(svg, 'circle', { class: 'wl-dot d3', r: 13 });
      const knob = S(svg, 'circle', { class: 'wl-knob', r: 18, cy: Y0 }), hit = S(svg, 'circle', { class: 'wl-hit', r: 44, cy: Y0 });
      c.stage = 0; c.t = 0.1;
      c.setT = (t) => {
        t = D.clamp(t, 0.02, 1); c.t = t;
        const x = X0 + t * (X1 - X0), s = 18 + t * 50;
        [knob, hit].forEach((k) => k.setAttribute('cx', x));
        cur.setAttribute('x1', x); cur.setAttribute('x2', x);
        Object.entries({ x: x - s / 2, y: Y0 + 10, width: s, height: s }).forEach(([k, v]) => box.setAttribute(k, v.toFixed(1)));
        d1.setAttribute('cx', x); d1.setAttribute('cy', f1(t));
        d2.setAttribute('cx', x); d2.setAttribute('cy', f2(t)); d2.style.opacity = c.stage >= 1 ? 1 : 0;
        d3.setAttribute('cx', x); d3.setAttribute('cy', f3(t)); d3.style.opacity = c.stage >= 2 && t >= 0.42 ? 1 : 0;
      };
      let drag = false;
      const at = (e) => { const q = D.toStage(e); c.user = true; c.setT(T(q.x - 100)); };
      hit.addEventListener('pointerdown', (e) => { drag = true; hit.setPointerCapture(e.pointerId); if (c.auto) c.auto.kill(); at(e); });
      hit.addEventListener('pointermove', (e) => { if (drag) at(e); });
      hit.addEventListener('pointerup', () => { drag = false; }); hit.addEventListener('pointercancel', () => { drag = false; });
      c.sweep = (a, b, dur) => { if (c.auto) c.auto.kill(); const o = { t: a }; c.auto = gsap.to(o, { t: b, duration: dur, ease: 'power1.inOut', onUpdate() { c.setT(o.t); } }); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.wl-ax, .wl-axt, .wl-cap', svg), { opacity: 0, duration: 0.5 }, 0.3);
      pen(tl, c1, 0.6, { duration: 1.2 });
      tl.from(l1, { opacity: 0, duration: 0.4 }, 1.6)
        .from([knob, box, cur, d1], { opacity: 0, duration: 0.4 }, 1.2)
        .from($('.wl-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.0);
      tap(tl, $('.wl-card.c1', el), 0.9); hl(tl, $('.wl-card.c1 .hl', el), 1.4);
      const s1 = D.tl();
      pen(s1, c2, 0, { duration: 1.2 });
      s1.from(wall.children, { scale: 0, opacity: 0, transformOrigin: '50% 100%', stagger: 0.025, duration: 0.25, ease: 'back.out(2)' }, 0.8)
        .from([wt, l2], { opacity: 0, duration: 0.4 }, 1.2)
        .from($('.wl-card.c2', el), { x: 40, opacity: 0, duration: 0.5 }, 0.4);
      hl(s1, $('.wl-card.c2 .hl', el), 0.9);
      const s2 = D.tl();
      pen(s2, c3, 0.2, { duration: 1.0 });
      s2.to(broken, { y: (i) => 150 + i * 30, x: (i) => (i % 2 ? 30 : -24), rotation: (i) => (i % 2 ? 40 : -35), opacity: 0, transformOrigin: '50% 50%', stagger: 0.05, duration: 0.7, ease: 'power2.in' }, 0.62)
        .call(() => D.sfx('thud'), null, 0.62);
      s2.from(l3, { opacity: 0, duration: 0.4 }, 1.0).from($('.wl-card.c3', el), { x: 40, opacity: 0, duration: 0.5 }, 0.3);
      hl(s2, $('.wl-card.c3 .hl', el), 0.8);
      c.setT(0.1);
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { c.user = false; c.stage = atEnd ? 2 : 0; c.setT(atEnd ? 0.9 : 0.06); if (!atEnd) c.auto = gsap.delayedCall(1.4, () => { if (!c.user) c.sweep(0.06, 0.5, 1.6); }); },
    step(n, c) { c.stage = n; if (!c.user) c.sweep(n === 2 ? 0.3 : c.t, 0.95, n === 2 ? 1.8 : 1.6); else c.setT(c.t); },
    leave(el, c) { if (c.auto) c.auto.kill(); },
  });

  /* ═════════ 06 빵가루 ═════════ */
  D.define('crumbs', {
    build(el) {
      const ex = (a, b, n) => { const m = ALG.mul(a, b); return `<span class="cr-who">예시 ${n}</span><b>${a} × ${b}</b>${ALG.eun(b)}?<span class="st">${m.steps.map((s) => stepHtml(s, 'i')).join(' · ')} · 답 <i>${ALG.fmt(m.answer)}</i></span>`; };
      $('.cr-ex.e1', el).innerHTML = ex(27, 3, 1);
      $('.cr-ex.e2', el).innerHTML = ex(14, 5, 2);
      $('.cr-ex.q', el).innerHTML = `<span class="cr-who">문제</span><b>23 × 47</b>${ALG.eun(47)}?`;
      $('.cr-ex.a', el).innerHTML = `<span class="cr-who">AI</span><span class="st">${BOOK.steps.slice(0, 2).map((s) => stepHtml(s, 'i')).join(' · ')} · … 예시처럼 한 단계씩 적어 간다 · 답 <i>${ALG.fmt(BOOK.answer)}</i></span>`;
      const trail = $('.cr-trail', el);
      const dots = Array.from({ length: 8 }, (_, k) => { const t = k / 7, x = 1000 - t * 130, y = 902 + Math.sin(t * Math.PI) * 30 - t * 12; return S(trail, 'circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 7 - k * 0.3 }); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.cr-ill', el), { opacity: 0, x: 60, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from($('.cr-txt', el), { y: 20, opacity: 0, duration: 0.6 }, 0.6);
      hl(tl, $('.cr-txt .hl', el), 1.2);
      tap(tl, $('.cr-prompt', el), 1.0, { rotation: -4 });
      tl.from($$('.cr-ex.e1, .cr-ex.e2', el), { opacity: 0, x: -20, stagger: 0.25, duration: 0.45 }, 1.3)
        .from($('.cr-src', el), { opacity: 0, duration: 0.4 }, 1.8);
      const s1 = D.tl();
      s1.from($('.cr-ex.q', el), { opacity: 0, x: -20, duration: 0.4 }, 0)
        .from(dots, { attr: { r: 0 }, stagger: 0.07, duration: 0.25, ease: 'back.out(3)' }, 0.2)
        .from($('.cr-ex.a', el), { opacity: 0, x: -20, duration: 0.5 }, 0.6);
      return [tl, s1];
    },
  });

  /* ═════════ 07 한 문장 실험대 ═════════ */
  D.define('lab', {
    build(el, c) {
      const ptext = $('.lb-ptext', el), plen = $('.lb-len', el), lines = $('.lb-lines', el), ans = $('.lb-ans', el), bars = $$('.lb-bars li', el);
      const exLine = (a, b) => { const m = ALG.mul(a, b); return { html: `<span class="ex">예시) ${a} × ${b}${ALG.eun(b)}?\n풀이: ${m.steps.map((s) => s.text).join(' · ')}\n답: ${ALG.fmt(m.answer)}</span>`, plain: `예시) ${a} × ${b}${ALG.eun(b)}?\n풀이: ${m.steps.map((s) => s.text).join(' · ')}\n답: ${ALG.fmt(m.answer)}` }; };
      const EX = [exLine(27, 3), exLine(14, 5)];
      c.mode = 0; c.size = '2x2'; c.prob = [23, 47]; c.rnd = ALG.rng(12);
      c.prompt = () => {
        const [a, b] = c.prob, q = `질문: ${a} × ${b}${ALG.eun(b)}?`;
        let html, plain;
        if (c.mode === 0) { html = `<span class="qq">${q}</span>\n정답만 숫자로 답해.`; plain = `${q}\n정답만 숫자로 답해.`; }
        else if (c.mode === 1) { html = `${EX[0].html}\n${EX[1].html}\n<span class="qq">${q}</span>`; plain = `${EX[0].plain}\n${EX[1].plain}\n${q}`; }
        else { html = `<span class="qq">${q}</span>\n<span class="lb-st">단계별로 생각해봐.</span>`; plain = `${q}\n단계별로 생각해봐.`; }
        ptext.innerHTML = html; plen.innerHTML = `프롬프트 길이 <b>${plain.length}</b>자`;
        return plain.length;
      };
      c.answer = (anim) => {
        if (c.anim) c.anim.kill();
        const [a, b] = c.prob, exact = a * b;
        lines.innerHTML = ''; ans.innerHTML = '';
        const tl = gsap.timeline(); c.anim = tl;
        if (c.mode === 0) {
          const g = ALG.jump(a, b), ok = g === exact;
          lines.innerHTML = '<li class="skip"><i>?</i><span>풀이 과정 없음 — 질문에서 곧장 답으로 점프</span></li>';
          ans.innerHTML = `답: <span class="mono">${ALG.fmt(g)}</span><span class="v ${ok ? 'ok' : 'no'}">${ok ? '정답' : '오답'}</span>` +
            `<small>${ok ? '외워 둔 구구단이라 곧장 맞혔습니다.' : `정답은 ${ALG.fmt(exact)}. 어림(${ALG.round1(a)} × ${ALG.round1(b)})으로 곧장 결론에 점프했습니다.`}</small>`;
          if (anim) tl.from(ans, { opacity: 0, y: 20, duration: 0.35 }, 0.25).call(() => D.sfx(ok ? 'bell' : 'thud'), null, 0.3);
        } else {
          const m = ALG.mul(a, b);
          lines.innerHTML = m.steps.map((s, k) => `<li><i>${k + 1}</i><span>${stepHtml(s)}</span></li>`).join('');
          ans.innerHTML = `답: <span class="mono">${ALG.fmt(m.answer)}</span><span class="v ok">정답</span><small>${c.mode === 1 ? '예시의 풀이 형식을 그대로 따라, 한 줄에 한 자리씩 풀었습니다.' : '예시 없이 한 문장만으로 같은 풀이가 나왔습니다. 앞 줄의 결과를 다음 줄이 이어받습니다.'}</small>`;
          if (anim) {
            tl.from(lines.children, { opacity: 0, x: -24, stagger: 0.3, duration: 0.3, onStart() { D.sfx('key'); } }, 0.2)
              .from(ans, { opacity: 0, y: 20, duration: 0.35 }, 0.3 + m.steps.length * 0.3)
              .call(() => D.sfx('bell'), null, 0.35 + m.steps.length * 0.3);
          }
        }
      };
      c.setMode = (m, anim = true) => {
        c.mode = m; $$('.lm', el).forEach((b) => b.classList.toggle('on', +b.dataset.m === m));
        c.prompt();
        if (anim && m === 2) gsap.from($('.lb-st', el), { y: -120, x: 200, rotation: 18, opacity: 0, duration: 0.6, ease: 'back.out(1.6)' });
        if (anim) D.sfx('flip');
        c.answer(anim);
      };
      c.resetBars = () => bars.forEach((li) => { gsap.set($('s', li), { width: 0 }); $('b', li).textContent = '–'; });
      c.setSize = (s, fresh) => { c.size = s; $$('.sz', el).forEach((b) => b.classList.toggle('on', b.dataset.s === s)); if (fresh) c.prob = ALG.problem(s, c.rnd); c.resetBars(); c.prompt(); c.answer(true); };
      el.addEventListener('click', (e) => {
        const m = e.target.closest('.lm'), z = e.target.closest('.sz'), a = e.target.closest('[data-act]');
        if (m) c.setMode(+m.dataset.m);
        else if (z) { c.setSize(z.dataset.s, true); D.sfx('tick'); }
        else if (a && a.dataset.act === 'new') { c.setSize(c.size, true); D.sfx('tick'); }
        else if (a && a.dataset.act === 'test') {
          const R = ALG.labBatch(c.size, 20, (Math.random() * 1e9) | 0), v = [R.jump, R.few, R.zero];
          bars.forEach((li, i) => { gsap.fromTo($('s', li), { width: 0 }, { width: (v[i] / R.n) * 100 + '%', duration: 0.8, delay: i * 0.15, ease: 'power3.out' }); $('b', li).textContent = `${v[i]}/${R.n}`; });
          D.sfx('bell');
        }
      });
      c.setMode(0, false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.lb-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.lm', el), { y: 30, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 0.4)
        .from($('.lb-prompt', el), { y: 40, opacity: 0, duration: 0.6 }, 0.6)
        .from($('.lb-out', el), { x: 60, opacity: 0, duration: 0.6 }, 0.8)
        .from([$('.lb-prob', el), $('.lb-test', el), $('.lb-src', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.45 }, 1.1);
      return [tl];
    },
    enter(el, c) { c.prob = [23, 47]; c.size = '2x2'; $$('.sz', el).forEach((b) => b.classList.toggle('on', b.dataset.s === '2x2')); c.resetBars(); c.setMode(0, false); },
    leave(el, c) { if (c.anim) c.anim.kill(); },
  });

  /* ═════════ 08 세 가지 이유 ═════════ */
  D.define('why', {
    build(el, c) {
      const svg = $('.wy-svg', el), wrap = $('.wy-links', el), ansEl = $('.wy-ans', el), msg = $('.wy-msg', el), box = $('.wy-box', el), ctl = $('.wy-ctl', el);
      const GAP = 112, LX = (k) => (k % 2 ? 80 : 40), W = 720, H = 86, cy = (k) => k * GAP + H / 2;
      $('em', box).textContent = ALG.fmt(ALG.jump(23, 47));
      c.cards = BOOK.steps.map((s, k) => {
        const d = document.createElement('button'); d.className = 'wl-k'; d.dataset.k = k;
        d.style.left = LX(k) + 'px'; d.style.top = k * GAP + 'px';
        d.innerHTML = `<i>${k + 1}</i><span></span><b></b>`; wrap.appendChild(d); return d;
      });
      ansEl.style.top = BOOK.steps.length * GAP + 'px'; ansEl.style.left = '40px';
      const cons = S(svg, 'g');
      for (let k = 0; k < BOOK.steps.length; k++) S(cons, 'path', { class: 'wy-con', d: `M${LX(k) + 330} ${k * GAP + H - 6}V${(k + 1) * GAP + 6}` });
      // 근거 화살표: 올린 수 → 다음 단계, 각 줄의 결과 → 더하기
      const arcs = S(svg, 'g', { class: 'wy-arcs' }), last = BOOK.steps.length - 1;
      const deps = [];
      BOOK.steps.forEach((s, k) => { if (s.type === 'mul' && s.cinAvail) deps.push([k - 1, k, '올린 수']); });
      BOOK.rows.forEach((r) => deps.push([r.lastStep, last, '한 줄의 결과']));
      c.arcs = deps.map(([a, b, lab], i) => {
        const x1 = LX(a) + W + 8, y1 = cy(a), x2 = LX(b) + W + 8, y2 = cy(b), bulge = 50 + (b - a) * 26 + i * 4;
        const p = S(arcs, 'path', { class: 'wy-arc', pathLength: 1, d: `M${x1} ${y1}C${x1 + bulge} ${y1} ${x2 + bulge} ${y2} ${x2 + 6} ${y2}` });
        const h = S(arcs, 'path', { class: 'wy-arc', d: `M${x2 + 20} ${y2 - 10}L${x2 + 6} ${y2}L${x2 + 20} ${y2 + 10}`, style: 'stroke-dasharray:none' });
        const t = S(arcs, 'text', { class: 'wy-arct', x: Math.max(x1, x2) + bulge * 0.76 + 6, y: (y1 + y2) / 2 + 8 }); t.textContent = lab;
        return [p, h, t];
      });
      c.slip = null; c.mode = 0;
      c.render = (flow) => {
        const run = ALG.mul(23, 47, c.slip ? { [c.slip.k]: c.slip.kind } : {});
        c.run = run;
        run.steps.forEach((s, k) => {
          const d = c.cards[k], out = s.type === 'sum' ? ALG.fmt(s.total) : s.last ? ALG.fmt(run.rows[s.j].val) : (s.carryOut ? `${s.out} ↑${s.carryOut}` : `${s.out}`);
          $('span', d).innerHTML = `${s.pre || ''}<span class="mono">${s.f}</span>${s.r}`;
          $('b', d).textContent = out;
          d.classList.remove('good', 'bad', 'down');
          if (flow && k >= flow.from) { gsap.fromTo(d, { x: 18 }, { x: 0, duration: 0.6, delay: (k - flow.from) * 0.14, ease: 'elastic.out(1, .4)' }); gsap.fromTo($('b', d), { scale: 1.4 }, { scale: 1, duration: 0.4, delay: (k - flow.from) * 0.14 }); }
        });
        $('b', ansEl).textContent = ALG.fmt(run.answer);
        $('span', ansEl).textContent = run.ok ? '정답' : `오답 · 정답은 ${ALG.fmt(run.exact)}`;
        ansEl.className = 'wy-ans ' + (run.ok ? 'ok' : 'no');
      };
      const say = {
        0: '중간 단계를 적어 두면, 앞 고리가 남긴 숫자(올린 수, 한 줄의 결과)가 <b>다음 고리의 근거</b>가 됩니다. 주황 화살표를 따라가 보세요.',
        1: '이 사슬은 틀린 답에 도착했습니다. <b>어느 고리에서 비약이 생겼을까요?</b> 의심 가는 고리를 눌러 보세요.',
        2: '',
      };
      c.setMode = (m, quiet) => {
        c.mode = m; $$('.wt', el).forEach((b) => b.classList.toggle('on', +b.dataset.r === m));
        if (m === 1 && !c.slip) c.slip = { k: 1, kind: 'carry' };
        if (m !== 1) c.slip = null;
        c.render(false);
        msg.innerHTML = say[m];
        gsap.to(c.arcs.flat(), { opacity: m === 0 ? 1 : 0.12, duration: 0.3 });
        gsap.set(box, { autoAlpha: m === 2 ? 1 : 0 }); gsap.set(ctl, { autoAlpha: m === 1 ? 1 : 0 });
        if (!quiet) {
          if (m === 2) gsap.from(box, { y: 30, opacity: 0, duration: 0.45, ease: 'back.out(2)' });
          if (m === 0) gsap.fromTo(c.arcs.map((a) => a[0]), { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.7, stagger: 0.15, ease: 'power2.inOut' });
          const hlEl = $(`.wt[data-r="${m}"] .hl`, el); if (hlEl) gsap.fromTo(hlEl, { '--hl': '0%' }, { '--hl': '100%', duration: 0.7, delay: 0.1 });
          D.sfx('flip');
        }
      };
      const explain = (s) => s.slip === 'carry' ? `올린 ${s.cinAvail}${ALG.eul(s.cinAvail)} 빠뜨렸습니다. ${s.prod} + ${s.cinAvail} = ${s.prod + s.cinAvail}${ALG.ira(s.prod + s.cinAvail)} 적어야 합니다.`
        : s.slip === 'fact' ? `${s.a} × ${s.b} = ${s.prod}인데 ${s.shown}${ALG.ira(s.shown)} 계산했습니다(구구단을 한 줄 더 셌습니다).`
          : `${s.rows.map(ALG.fmt).join(' + ')} = ${ALG.fmt(s.exact)}인데 ${ALG.fmt(s.total)}${ALG.ira(s.total)} 더했습니다.`;
      wrap.addEventListener('click', (e) => {
        const d = e.target.closest('.wl-k'); if (!d || c.mode !== 1 || !c.slip || c.fixing) return;
        const k = +d.dataset.k, s = c.run.steps[k];
        if (s.slip) {
          d.classList.add('bad'); D.sfx('thud'); c.fixing = true;
          msg.innerHTML = `<b>찾았다! ${k + 1}번 고리에서 비약.</b> ${explain(s)} 고쳐서 뒤쪽 고리를 다시 계산합니다…`;
          gsap.delayedCall(1.6, () => {
            const from = k; c.slip = null; c.render({ from }); c.fixing = false; D.sfx('bell');
            c.cards[from].classList.add('good');
            msg.innerHTML = `${k + 1}번 고리를 고치자 뒤의 고리들이 차례로 바뀌고, 답이 <b>${ALG.fmt(c.run.answer)}</b>${ALG.ro(c.run.answer)} 바로잡혔습니다. 단계가 남아 있었기에 <b>어디서 틀렸는지</b> 찾을 수 있었습니다.`;
          });
        } else if (k < c.slip.k) { d.classList.add('good'); D.sfx('tick'); msg.innerHTML = `${k + 1}번 고리는 맞습니다 — <span class="mono">${s.f}</span>. 다른 고리를 살펴보세요.`; }
        else if (ALG.localOk(s)) { d.classList.add('down'); D.sfx('tick'); msg.innerHTML = `${k + 1}번 고리의 계산 자체는 맞습니다. 그런데 <b>앞 고리에서 받은 값</b>이 이미 틀려 있었습니다. 더 앞을 보세요.`; }
      });
      $('[data-act=slip]', el).addEventListener('click', () => {
        if (c.fixing) return;
        const base = ALG.mul(23, 47), opts = [];
        base.steps.forEach((s, k) => ALG.slipKinds(s).forEach((kind) => { if (!c.slip || c.slip.k !== k || c.slip.kind !== kind) opts.push({ k, kind }); }));
        c.slip = opts[(Math.random() * opts.length) | 0];
        c.render(false); msg.innerHTML = say[1]; D.sfx('flip');
        gsap.fromTo(c.cards, { x: 10 }, { x: 0, duration: 0.4, stagger: 0.04, ease: 'power2.out' });
      });
      $('.wy-tabs', el).addEventListener('click', (e) => { const b = e.target.closest('.wt'); if (b) c.setMode(+b.dataset.r); });
      c.setMode(0, true);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wy-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.wt', el), { x: -40, opacity: 0, stagger: 0.1, duration: 0.45, clearProps: 'transform,opacity' }, 0.3)
        .from(c.cards, { x: 60, opacity: 0, stagger: 0.1, duration: 0.45 }, 0.5)
        .from(cons.children, { opacity: 0, stagger: 0.1, duration: 0.3 }, 0.8)
        .from(ansEl, { scale: 0.8, opacity: 0, duration: 0.45, ease: 'back.out(2)' }, 1.2)
        .from(msg, { opacity: 0, duration: 0.5 }, 1.4);
      pen(tl, c.arcs.map((a) => a[0]), 1.5, { stagger: 0.15, duration: 0.7 });
      hl(tl, $('.wt[data-r="0"] .hl', el), 1.0);
      return [tl, D.tl(), D.tl()];
    },
    enter(el, c, { atEnd }) { c.fixing = false; c.slip = null; c.setMode(atEnd ? 2 : 0, true); },
    step(n, c) { c.fixing = false; c.setMode(n); },
  });

  /* ═════════ 09 숲 ═════════ */
  const FOREST = {
    tot: { h: '사고의 나무', en: 'Tree of Thoughts · ToT', d: 'CoT가 하나의 경로만 따라간다면, ToT는 <span class="hl">여러 갈래의 가능성을 동시에 탐색</span>합니다. 막다른 길에 다다르면 이전 단계로 되돌아가는 백트래킹(Backtracking)을 수행하며 최적의 해법을 찾습니다.', x: '뒤의 미로 화면에서 직접 겪어 봅니다.' },
    got: { h: '사고의 그래프', en: 'Graph of Thoughts · GoT', d: '서로 다른 사유의 마디들을 <span class="hl">결합하거나 순환</span>시키며 더 복잡한 네트워크 형태의 추론을 가능하게 합니다. 여러 아이디어를 취합하고 융합하는 방식입니다.', x: '뒤의 여행 계획 화면에서 두 줄기를 직접 합쳐 봅니다.' },
    sc: { h: '자기 일관성', en: 'Self-Consistency', d: '동일한 문제에 대해 여러 번의 CoT를 수행한 뒤, 가장 빈번하게 나오는 답을 선택합니다. <span class="hl">‘다수결의 원칙’</span>으로 개별 사슬의 오류를 상쇄하는 방식입니다.', x: '그림 속 답들은 예시입니다 · 다음 화면에서 직접 돌려 봅니다.' },
    react: { h: 'ReAct', en: 'Reason + Act', d: '추론과 행동을 결합하는 기법입니다. AI가 생각하다가 <span class="hl">정보가 부족하면 검색 엔진으로 외부 정보를 가져온 뒤</span> 다시 사유를 이어 나가는 방식으로, 에이전트들이 자주 활용합니다.', x: '예시) 생각: 주말 날씨를 모른다 → 행동: 검색 → 관찰: 비 소식 → 다시 생각: 우산을 챙기자' },
    l2m: { h: '점진적 해결 프롬프트', en: 'Least-to-Most Prompting', d: '큰 문제를 아주 작은 하위 문제로 먼저 쪼개고, <span class="hl">쉬운 것부터 차례로</span> 해결해 나가는 방식입니다. AI가 난해한 문제 앞에서 길을 잃지 않도록 돕는 길잡이 역할을 합니다.', x: '23 × 47을 쪼개 본 예시입니다(단순 계산).' },
  };
  const DIA = {
    tot(g) {
      const N = { r: [50, 150], a: [200, 60], b: [200, 150], c: [200, 240], a1: [360, 28], a2: [360, 92], c1: [360, 200], c2: [360, 272], c3: [520, 200], g: [690, 200] };
      const E = [['r', 'a'], ['r', 'b'], ['r', 'c'], ['a', 'a1'], ['a', 'a2'], ['c', 'c1'], ['c', 'c2'], ['c1', 'c3'], ['c3', 'g']];
      const win = ['r-c', 'c-c1', 'c1-c3', 'c3-g'];
      const lines = E.map(([a, b]) => S(g, 'path', { class: 'fd-l' + (win.includes(a + '-' + b) ? ' o' : ''), pathLength: 1, d: `M${N[a][0]} ${N[a][1]}L${N[b][0]} ${N[b][1]}` }));
      const back = S(g, 'path', { class: 'fd-l dash', pathLength: 1, d: 'M352 108C300 150 250 170 214 160', 'stroke-dasharray': '6 8' });
      const nodes = Object.entries(N).map(([k, [x, y]]) => S(g, 'circle', { class: 'fd-n' + (k === 'g' ? ' o' : ''), cx: x, cy: y, r: k === 'g' ? 16 : 12 }));
      const xs = [['a1'], ['a2'], ['b'], ['c2']].map(([k]) => { const [x, y] = N[k], gg = S(g, 'g'); S(gg, 'path', { class: 'fd-x', d: `M${x + 18} ${y - 12}l20 20M${x + 38} ${y - 12}l-20 20` }); return gg; });
      const t = [S(g, 'text', { class: 'fd-t o', x: 254, y: 196 }), S(g, 'text', { class: 'fd-t', x: 690, y: 244, 'text-anchor': 'middle' })];
      t[0].textContent = '되돌아가기'; t[1].textContent = '해법';
      return { lines: [...lines, back], dots: nodes, rest: [...xs, ...t] };
    },
    got(g) {
      const N = { r: [50, 150], t1: [210, 64], t2: [380, 64], b1: [210, 236], b2: [380, 236], m: [540, 150], g: [700, 150] };
      const E = [['r', 't1', 's'], ['t1', 't2', 's'], ['r', 'b1', 'o'], ['b1', 'b2', 'o'], ['t2', 'm', 's'], ['b2', 'm', 'o'], ['m', 'g', '']];
      const lines = E.map(([a, b, k]) => S(g, 'path', { class: 'fd-l ' + k, pathLength: 1, d: `M${N[a][0]} ${N[a][1]}L${N[b][0]} ${N[b][1]}` }));
      lines.push(S(g, 'path', { class: 'fd-l dash', pathLength: 1, d: 'M380 254C380 300 210 300 210 254', 'stroke-dasharray': '6 8' }));
      const nodes = Object.entries(N).map(([k, [x, y]]) => S(g, 'circle', { class: 'fd-n' + (k === 'g' ? ' o' : k === 'm' ? ' s' : ''), cx: x, cy: y, r: k === 'm' ? 18 : 12 }));
      const lb = [['줄기 1', 210, 40], ['줄기 2', 210, 216], ['합치기', 540, 200], ['순환', 296, 296], ['결론', 700, 188]].map(([s, x, y]) => { const t = S(g, 'text', { class: 'fd-t', x, y, 'text-anchor': 'middle' }); t.textContent = s; return t; });
      return { lines, dots: nodes, rest: lb };
    },
    sc(g) {
      const A = ['1,081', '1,061', '1,081', '1,091', '1,081'];
      const lines = A.map((_, i) => S(g, 'path', { class: 'fd-l', pathLength: 1, d: `M50 150C180 150 200 ${30 + i * 60} 330 ${30 + i * 60}` }));
      const chips = A.map((v, i) => { const gg = S(g, 'g'); S(gg, 'rect', { class: 'fd-r' + (v === '1,081' ? ' o' : ''), x: 336, y: 10 + i * 60, width: 132, height: 40, rx: 6 }); const t = S(gg, 'text', { class: 'fd-t m' + (v === '1,081' ? ' w' : ''), x: 402, y: 37 + i * 60, 'text-anchor': 'middle' }); t.textContent = v; return gg; });
      A.forEach((v, i) => lines.push(S(g, 'path', { class: 'fd-l' + (v === '1,081' ? ' o' : ''), pathLength: 1, d: `M470 ${30 + i * 60}C540 ${30 + i * 60} 540 150 600 150` })));
      const box = S(g, 'g'); S(box, 'rect', { class: 'fd-r o', x: 600, y: 112, width: 150, height: 76, rx: 8 });
      const t1 = S(box, 'text', { class: 'fd-t w', x: 675, y: 142, 'text-anchor': 'middle' }); t1.textContent = '다수결';
      const t2 = S(box, 'text', { class: 'fd-t m w', x: 675, y: 172, 'text-anchor': 'middle' }); t2.textContent = '1,081 ×3';
      return { lines, dots: [S(g, 'circle', { class: 'fd-n', cx: 50, cy: 150, r: 12 })], rest: [...chips, box] };
    },
    react(g) {
      const box = (x, y, w, s, k = '') => { const gg = S(g, 'g'); S(gg, 'rect', { class: 'fd-r ' + k, x: x - w / 2, y: y - 24, width: w, height: 48, rx: 24 }); const t = S(gg, 'text', { class: 'fd-t' + (k ? ' w' : ''), x, y: y + 7, 'text-anchor': 'middle' }); t.textContent = s; return gg; };
      const b = [box(80, 150, 120, '생각'), box(310, 54, 170, '행동 · 검색', 'o'), box(310, 246, 120, '관찰'), box(530, 150, 140, '다시 생각'), box(700, 150, 90, '답')];
      const lines = [
        'M120 128C170 70 200 54 222 54', 'M310 80V218', 'M370 236C430 220 470 190 480 172', 'M600 150H652',
      ].map((d) => S(g, 'path', { class: 'fd-l', pathLength: 1, d }));
      lines.push(S(g, 'path', { class: 'fd-l dash', pathLength: 1, d: 'M520 124C500 70 450 54 398 54', 'stroke-dasharray': '6 8' }));
      const t = S(g, 'text', { class: 'fd-t o', x: 112, y: 92 }); t.textContent = '정보 부족!';
      const t2 = S(g, 'text', { class: 'fd-t o', x: 470, y: 80 }); t2.textContent = '필요하면 또';
      return { lines, dots: [], rest: [...b, t, t2] };
    },
    l2m(g) {
      const top = S(g, 'g'); S(top, 'rect', { class: 'fd-r o', x: 10, y: 16, width: 220, height: 50, rx: 6 }); const tt = S(top, 'text', { class: 'fd-t m w', x: 120, y: 49, 'text-anchor': 'middle' }); tt.textContent = '큰 문제 23 × 47';
      const B = [[30, 236, `23 × 7 = ${23 * 7}`], [270, 166, `23 × 40 = ${23 * 40}`], [510, 96, `${23 * 7} + ${23 * 40} = ${ALG.fmt(23 * 47)}`]];
      const steps = B.map(([x, y, s], i) => { const gg = S(g, 'g'); S(gg, 'rect', { class: 'fd-r', x, y, width: 230, height: 50, rx: 6 }); const t = S(gg, 'text', { class: 'fd-t m', x: x + 115, y: y + 33, 'text-anchor': 'middle' }); t.textContent = s; const n = S(gg, 'text', { class: 'fd-t o', x: x + 4, y: y + 76 }); n.textContent = `하위 문제 ${i + 1}`; return gg; });
      const lines = [S(g, 'path', { class: 'fd-l', pathLength: 1, d: 'M20 300H260V230H500V160H740V96' }), S(g, 'path', { class: 'fd-l o', pathLength: 1, d: 'M120 66V230' })];
      return { lines, dots: [], rest: [top, ...steps] };
    },
  };
  D.define('forest', {
    build(el, c) {
      const svg = $('.fr-svg', el), dia = $('.fr-dia', el), keys = Object.keys(FOREST);
      const fy = (i) => 268 + i * 122 + 53;
      c.br = keys.map((k, i) => S(svg, 'path', { class: 'fr-br', pathLength: 1, d: `M500 570C550 570 550 ${fy(i)} 600 ${fy(i)}` }));
      c.link = S(svg, 'path', { class: 'fr-br on', d: '' });
      c.show = (k, anim) => {
        const i = keys.indexOf(k), F = FOREST[k];
        $$('.fk', el).forEach((b) => b.classList.toggle('on', b.dataset.k === k));
        c.br.forEach((p, j) => p.classList.toggle('on', j === i));
        const y = D.clamp(fy(i), 300, 860); c.link.setAttribute('d', `M1020 ${fy(i)}C1050 ${fy(i)} 1050 ${y} 1080 ${y}`);
        $('.fr-h', el).innerHTML = `${F.h}<small>${F.en}</small>`; $('.fr-d', el).innerHTML = F.d; $('.fr-x', el).textContent = F.x;
        dia.innerHTML = ''; const g = S(dia, 'g'), parts = DIA[k](g);
        if (c.atw) c.atw.kill();
        const tl = gsap.timeline(); c.atw = tl;
        if (anim) {
          tl.from([$('.fr-h', el), $('.fr-d', el)], { opacity: 0, y: 12, stagger: 0.08, duration: 0.3 }, 0)
            .fromTo($('.fr-d .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.6 }, 0.3)
            .from(parts.lines, { strokeDashoffset: 1.02, stagger: 0.06, duration: 0.45, ease: 'power2.inOut' }, 0.15)
            .from(parts.dots, { attr: { r: 0 }, stagger: 0.04, duration: 0.25, ease: 'back.out(3)' }, 0.2)
            .from(parts.rest, { opacity: 0, stagger: 0.05, duration: 0.3 }, 0.5);
          D.sfx('flip');
        }
      };
      $('.fr-list', el).addEventListener('click', (e) => { const b = e.target.closest('.fk'); if (b) c.show(b.dataset.k, true); });
      c.show('tot', false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $('.fr-root', el), 0.4);
      pen(tl, c.br, 0.7, { stagger: 0.1, duration: 0.5 });
      tl.from($$('.fk', el), { x: -30, opacity: 0, stagger: 0.1, duration: 0.4, clearProps: 'transform,opacity' }, 0.8)
        .from(c.link, { opacity: 0, duration: 0.3 }, 1.4)
        .from($('.fr-card', el), { x: 60, opacity: 0, duration: 0.6 }, 1.2)
        .from($('.fr-foot', el), { opacity: 0, y: 14, duration: 0.5 }, 1.8);
      hl(tl, $('.fr-foot .hl', el), 2.2);
      return [tl];
    },
    enter(el, c) { c.show('tot', false); gsap.delayedCall(1.3, () => { if (D.ctx[D.cur].el === el) c.show($('.fk.on', el).dataset.k, true); }); },
  });

  /* ═════════ 10 자기 일관성 ═════════ */
  D.define('selfc', {
    build(el, c) {
      const runs = $('.sc-runs', el), tally = $('.sc-tally ul', el), verdict = $('.sc-verdict', el), bars = $$('.sc-bars li', el), mj = $('.sc-bars .mj', el);
      const A = 23, B = 47, EXACT = A * B;
      $('.sc-prob', el).innerHTML = `문제 ${A} × ${B} = ?<span>정답 ${ALG.fmt(EXACT)}</span>`;
      c.n = 5; c.k = 0;
      c.resetBars = () => { bars.forEach((li) => { gsap.set($('s', li), { width: 0 }); $('b', li).textContent = '–'; }); mj.textContent = c.n === 1 ? '사슬 1개' : `사슬 ${c.n}개 다수결`; };
      c.run = (anim) => {
        if (c.anim) c.anim.kill();
        const r = ALG.rng(9100 + c.k++ * 7), R = Array.from({ length: c.n }, () => ALG.noisy(A, B, ALG.SC_P, r)), V = ALG.vote(R.map((x) => x.answer));
        runs.innerHTML = R.map((x, i) => `<div class="sr" style="top:${i * 60}px"><small>사슬 ${i + 1}</small><span class="bd">${x.steps.map((s) => `<i class="${s.slip ? 'x' : ''}"></i>`).join('')}</span><b class="${x.answer === V.winner ? 'w' : ''}">${ALG.fmt(x.answer)}</b></div>`).join('');
        const top = V.counts.slice(0, 4), rest = V.counts.slice(4);
        tally.innerHTML = top.map(([v, n]) => `<li class="${v === V.winner ? 'w' : ''}"><span>${ALG.fmt(v)}</span><u style="width:${(n / c.n) * 170}px"></u><b>${n}표</b></li>`).join('') +
          (rest.length ? `<li class="etc"><span>그 밖의 답</span><b>${rest.length}가지 · 각 ${rest.map((x) => x[1]).join('·')}표</b></li>` : '');
        const wrong = R.filter((x) => !x.ok).length;
        verdict.innerHTML = V.winner === EXACT
          ? `다수결 → <b class="mono">${ALG.fmt(V.winner)}</b>, 정답!<small>${wrong ? `사슬 ${c.n}개 중 ${wrong}개가 실수했지만, 실수는 저마다 다른 답을 만들어 표가 흩어졌습니다.` : '이번엔 모든 사슬이 실수 없이 같은 답에 도착했습니다.'}</small>`
          : `다수결 → <b class="mono">${ALG.fmt(V.winner)}</b>, 오답<small>${c.n === 1 ? '사슬이 하나뿐이면 그 사슬의 실수가 곧 답이 됩니다.' : '이번엔 실수가 겹쳐 다수결도 틀렸습니다. 사슬 수를 늘려 보세요.'}</small>`;
        if (anim) {
          const tl = gsap.timeline(); c.anim = tl;
          tl.from($$('.sr', runs), { opacity: 0, x: -24, stagger: 0.12, duration: 0.3 }, 0)
            .from($$('.sr .bd i', runs), { scale: 0, stagger: 0.015, duration: 0.2, ease: 'back.out(3)' }, 0.05)
            .from($$('.sr > b', runs), { opacity: 0, scale: 0.6, stagger: 0.12, duration: 0.3, ease: 'back.out(2)' }, 0.3)
            .from($$('li', tally), { opacity: 0, x: 20, stagger: 0.08, duration: 0.3 }, 0.4 + c.n * 0.12)
            .from(verdict, { opacity: 0, y: 12, duration: 0.35 }, 0.6 + c.n * 0.12)
            .call(() => D.sfx(V.winner === EXACT ? 'bell' : 'thud'), null, 0.6 + c.n * 0.12);
        }
      };
      el.addEventListener('click', (e) => {
        const n = e.target.closest('.sn'), a = e.target.closest('[data-act]');
        if (n) { c.n = +n.dataset.n; $$('.sn', el).forEach((b) => b.classList.toggle('on', b === n)); c.resetBars(); c.run(true); D.sfx('tick'); }
        else if (a && a.dataset.act === 'run') c.run(true);
        else if (a && a.dataset.act === 'test') {
          const R = ALG.scBatch(200, c.n, ALG.SC_P, (Math.random() * 1e9) | 0), v = [R.single, R.major];
          bars.forEach((li, i) => { gsap.fromTo($('s', li), { width: 0 }, { width: (v[i] / R.n) * 100 + '%', duration: 0.9, delay: i * 0.2, ease: 'power3.out' }); $('b', li).textContent = Math.round((v[i] / R.n) * 100) + '%'; });
          D.sfx('bell');
        }
      });
      c.resetBars(); c.run(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sc-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sc-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.4)
        .from($('.sc-ill', el), { y: 40, opacity: 0, duration: 0.8 }, 0.6)
        .from([$('.sc-ctl', el), $('.sc-prob', el)], { x: 40, opacity: 0, stagger: 0.1, duration: 0.45 }, 0.5)
        .from([$('.sc-tally', el), $('.sc-test', el), $('.sc-src', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.45 }, 0.9);
      hl(tl, $('.sc-lead .hl', el), 1.0);
      return [tl];
    },
    enter(el, c) { c.n = 5; c.k = 0; $$('.sn', el).forEach((b) => b.classList.toggle('on', b.dataset.n === '5')); c.resetBars(); c.run(false); gsap.delayedCall(0.7, () => { if (D.ctx[D.cur].el === el) c.run(true); }); },
    leave(el, c) { if (c.anim) c.anim.kill(); },
  });

  /* ═════════ 11 두 연구자 ═════════ */
  D.define('duo', {
    build(el, c) {
      const line = $('.du-line', el), X = (m) => 520 + (m - 1) * 225;
      const ax = S(line, 'path', { class: 'du-ax', pathLength: 1, d: 'M120 60H1800' });
      const ticks = [1, 2, 3, 4, 5].map((m) => { const g = S(line, 'g'); S(g, 'path', { class: 'du-tk', d: `M${X(m)} 50v20` }); const t = S(g, 'text', { class: 'du-tt', x: X(m), y: 34, 'text-anchor': 'middle' }); t.textContent = `2022.${m}`; return g; });
      const dw = S(line, 'circle', { class: 'du-dot w', cx: X(1), cy: 60, r: 14 }), dk = S(line, 'circle', { class: 'du-dot', cx: X(5), cy: 60, r: 14 });
      const sv = $('.du-scale svg', el), PV = [380, 120], LEN = 270;
      S(sv, 'path', { class: 'ds-base', d: 'M330 330H430L392 132H368Z' });
      const beam = S(sv, 'line', { class: 'ds-beam' });
      const sL = S(sv, 'line', { class: 'ds-str' }), sL2 = S(sv, 'line', { class: 'ds-str' }), sR = S(sv, 'line', { class: 'ds-str' }), sR2 = S(sv, 'line', { class: 'ds-str' });
      const pL = S(sv, 'g'), pR = S(sv, 'g');
      S(pL, 'path', { class: 'ds-pan', d: 'M-110 0H110L80 26H-80Z' }); S(pR, 'path', { class: 'ds-pan', d: 'M-110 0H110L80 26H-80Z' });
      [[-84, -56, 168, 56], [-62, -104, 124, 48], [-40, -142, 80, 38]].forEach(([x, y, w, h]) => S(pL, 'rect', { class: 'ds-blk', x, y, width: w, height: h }));
      const tl1 = S(pL, 'text', { class: 'ds-bt', x: 0, y: 62, 'text-anchor': 'middle' }); tl1.textContent = '수십억 달러 규모의 모델 확장';
      const note = S(pR, 'g'); S(note, 'rect', { class: 'ds-note', x: -130, y: -62, width: 260, height: 58, transform: 'rotate(-3)' });
      const nt = S(note, 'text', { class: 'ds-nt', x: 0, y: -22, 'text-anchor': 'middle', transform: 'rotate(-3)' }); nt.textContent = '단계별로 생각해봐';
      const tr1 = S(pR, 'text', { class: 'ds-bt', x: 0, y: 62, 'text-anchor': 'middle' }); tr1.textContent = '한 줄짜리 문장';
      S(sv, 'circle', { class: 'ds-pan', cx: PV[0], cy: PV[1], r: 10 });
      c.st = { a: -9, drop: -260 };
      c.setTilt = () => {
        const r = (c.st.a * Math.PI) / 180, lx = PV[0] - LEN * Math.cos(r), ly = PV[1] - LEN * Math.sin(r), rx = PV[0] + LEN * Math.cos(r), ry = PV[1] + LEN * Math.sin(r);
        Object.entries({ x1: lx, y1: ly, x2: rx, y2: ry }).forEach(([k, v]) => beam.setAttribute(k, v.toFixed(1)));
        const H = 120;
        [[sL, lx, ly, lx - 100], [sL2, lx, ly, lx + 100], [sR, rx, ry, rx - 100], [sR2, rx, ry, rx + 100]].forEach(([s, x, y, x2]) => { s.setAttribute('x1', x); s.setAttribute('y1', y); s.setAttribute('x2', x2); s.setAttribute('y2', y + H); });
        pL.setAttribute('transform', `translate(${lx.toFixed(1)} ${(ly + H).toFixed(1)})`); pR.setAttribute('transform', `translate(${rx.toFixed(1)} ${(ry + H).toFixed(1)})`);
        note.setAttribute('transform', `translate(0 ${c.st.drop.toFixed(1)})`); note.style.opacity = c.st.drop < -240 ? 0 : 1;
      };
      c.setTilt();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.du-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      pen(tl, ax, 0.3, { duration: 0.9 });
      tl.from(ticks, { opacity: 0, stagger: 0.06, duration: 0.3 }, 0.6)
        .from([dw, dk], { attr: { r: 0 }, stagger: 0.4, duration: 0.4, ease: 'back.out(3)' }, 0.9);
      tap(tl, $('.du-card.w', el), 1.1, { rotation: -4 }); tap(tl, $('.du-card.k', el), 1.5, { rotation: 4 });
      hl(tl, $$('.du-card .hl', el), 1.9, { stagger: 0.3 });
      const s1 = D.tl();
      s1.from($('.du-scale', el), { opacity: 0, y: 30, duration: 0.5 }, 0)
        .to(c.st, { drop: 0, duration: 0.6, ease: 'power2.in', onUpdate: c.setTilt }, 0.5)
        .to(c.st, { a: 11, duration: 0.9, ease: 'elastic.out(1, .45)', onUpdate: c.setTilt }, 1.1)
        .call(() => D.sfx('thud'), null, 1.1);
      hl(s1, $('.du-cap .hl', el), 1.4);
      tap(s1, $('.du-lesson', el), 1.2, { rotation: 4 }); hl(s1, $('.du-lesson .hl', el), 1.7, { duration: 0.9 });
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.st.a = atEnd ? 11 : -9; c.st.drop = atEnd ? 0 : -260; c.setTilt(); },
  });

  /* ═════════ 12 사고의 나무: 미로 ═════════ */
  const MW = 11, MH = 7, CELL = 80;
  D.define('maze', {
    build(el, c) {
      const svg = $('.mz-board', el), msg = $('.mz-msg', el), [stV, stD] = $$('.mz-stat b', el);
      const cx = (k) => (k % MW) * CELL + CELL / 2, cy = (k) => ((k / MW) | 0) * CELL + CELL / 2;
      S(svg, 'rect', { class: 'mz-bg', x: 0, y: 0, width: MW * CELL, height: MH * CELL });
      const walls = S(svg, 'path', { class: 'mz-w' }), layer = S(svg, 'g');
      const sMark = S(svg, 'g'), gMark = S(svg, 'g');
      S(sMark, 'circle', { class: 'mz-s', cx: cx(0), cy: cy(0), r: 26 }); S(sMark, 'text', { class: 'mz-st', x: cx(0), y: cy(0) + 7, 'text-anchor': 'middle' }).textContent = '출발';
      const G = MW * MH - 1;
      S(gMark, 'circle', { class: 'mz-g', cx: cx(G), cy: cy(G), r: 26 }); S(gMark, 'text', { class: 'mz-st', x: cx(G), y: cy(G) + 7, 'text-anchor': 'middle' }).textContent = '출구';
      const head = S(svg, 'circle', { class: 'mz-head', r: 13, cx: -3000, cy: -3000 });
      c.seed = 13;
      c.make = () => {
        c.M = ALG.maze(MW, MH, c.seed);
        let d = '';
        for (let k = 0; k < MW * MH; k++) {
          const x = (k % MW) * CELL, y = ((k / MW) | 0) * CELL, o = c.M.open[k];
          if (!o[0]) d += `M${x} ${y}h${CELL}`; if (!o[3]) d += `M${x} ${y}v${CELL}`;
          if (y + CELL === MH * CELL && !o[2]) d += `M${x} ${y + CELL}h${CELL}`; if (x + CELL === MW * CELL && !o[1]) d += `M${x + CELL} ${y}v${CELL}`;
        }
        walls.setAttribute('d', d);
      };
      c.stop = () => { if (c.anim) c.anim.kill(); c.anim = null; };
      c.clear = () => { c.stop(); layer.innerHTML = ''; gsap.set(head, { attr: { cx: -3000, cy: -3000 } }); stV.textContent = 0; stD.textContent = 0; };
      const seg = (a, b, cls = 'mz-p') => S(layer, 'line', { class: cls, x1: cx(a), y1: cy(a), x2: cx(b), y2: cy(b) });
      const cross = (k) => { const x = cx(k), y = cy(k), g = S(layer, 'g'); S(g, 'path', { class: 'mz-x', d: `M${x - 16} ${y - 16}l32 32M${x + 16} ${y - 16}l-32 32` }); gsap.from(g, { scale: 0, transformOrigin: `${x}px ${y}px`, duration: 0.3, ease: 'back.out(3)' }); };
      const moveHead = (k, t = 0.1) => gsap.to(head, { attr: { cx: cx(k), cy: cy(k) }, duration: t, ease: 'none' });
      c.runCot = () => {
        c.clear(); const R = ALG.cot(c.M), tl = gsap.timeline(); c.anim = tl;
        msg.innerHTML = '갈림길에서 <b>출구에 가까워 보이는 쪽</b> 하나만 골라 계속 갑니다…';
        tl.call(() => moveHead(R.path[0], 0));
        R.path.forEach((k, i) => { if (!i) return; tl.call(() => { seg(R.path[i - 1], k); moveHead(k); stV.textContent = i + 1; if (i % 2) D.sfx('tick'); }, null, i * 0.11); });
        tl.call(() => {
          if (R.ok) msg.innerHTML = '이번 미로에선 한 갈래로도 운 좋게 출구에 닿았습니다. ‘새 미로’로 다시 해 보세요.';
          else { cross(R.dead); stD.textContent = 1; D.sfx('thud'); msg.innerHTML = '<b>막다른 길.</b> 되돌아갈 줄 모르는 한 줄짜리 사슬은 여기서 끊깁니다. 이제 ‘여러 갈래 + 되돌아가기’를 눌러 보세요.'; }
        }, null, R.path.length * 0.11 + 0.1);
      };
      c.runTot = () => {
        c.clear(); gsap.set(head, { attr: { cx: cx(c.M.start), cy: cy(c.M.start) } }); const R = ALG.tot(c.M), tl = gsap.timeline(); c.anim = tl;
        msg.innerHTML = '갈림길마다 갈 수 있는 가지를 <b>모두 펼쳐 보고</b>(파란 점선), 가장 그럴듯한 가지부터 들어갑니다…';
        const segs = {}, dt = D.clamp(6.5 / R.ev.length, 0.03, 0.08);
        let seen = 1, dead = 0;
        R.ev.forEach((e, i) => {
          tl.call(() => {
            if (e.t === 'visit') { if (e.from !== undefined) { segs[e.c] = seg(e.from, e.c); seen++; stV.textContent = seen; } moveHead(e.c, dt); }
            else if (e.t === 'fork') e.cand.forEach((n) => { const x1 = cx(e.c), y1 = cy(e.c); S(layer, 'line', { class: 'mz-stub', x1, y1, x2: x1 + (cx(n) - x1) * 0.55, y2: y1 + (cy(n) - y1) * 0.55 }); });
            else if (e.t === 'dead') { cross(e.c); dead++; stD.textContent = dead; D.sfx('tick'); }
            else if (e.t === 'back') { if (segs[e.c]) segs[e.c].classList.add('gone'); moveHead(e.to, dt); }
            else if (e.t === 'goal') {
              for (let k = 1; k < R.path.length; k++) seg(R.path[k - 1], R.path[k], 'mz-p win');
              D.sfx('bell');
              msg.innerHTML = `<b>출구 도착!</b> 막다른 길을 ${dead}번 만났지만, 그때마다 이전 갈림길로 되돌아가(백트래킹) 다른 가지를 탐색했습니다.`;
            }
          }, null, i * dt);
        });
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.mz-btns [data-act]'); if (!b) return;
        if (b.dataset.act === 'cot') c.runCot();
        else if (b.dataset.act === 'tot') c.runTot();
        else { c.seed++; c.make(); c.clear(); msg.innerHTML = '새 미로입니다. 두 방식으로 풀어 보세요.'; D.sfx('flip'); }
      });
      c.make();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mz-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(svg, { opacity: 0, scale: 0.96, duration: 0.6 }, 0.3)
        .from([sMark, gMark], { scale: 0, transformOrigin: '50% 50%', stagger: 0.15, duration: 0.4, ease: 'back.out(2.5)' }, 0.7)
        .from($$('.mz-side > *', el), { x: 50, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.5)
        .from($('.mz-ill', el), { opacity: 0, y: 40, duration: 0.8 }, 0.9)
        .from([$('.mz-hand', el), $('.mz-src', el)], { opacity: 0, duration: 0.5, stagger: 0.2 }, 1.3);
      return [tl];
    },
    enter(el, c) { c.seed = 13; c.make(); c.clear(); $('.mz-msg', el).innerHTML = '같은 미로를 두 방식으로 풀어 보세요. 먼저 <b>‘한 갈래로만 · CoT’</b>부터.'; },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 13 사고의 그래프: 여행 계획 ═════════ */
  D.define('graph', {
    build(el, c) {
      const svg = $('.gr-svg', el), l1 = $('.gr-lane.l1', el), l2 = $('.gr-lane.l2', el), mg = $('.gr-merge', el), range = $('.gr-budget input', el), bv = $('.gr-budget b', el);
      const chip = (p) => `<div class="gc"><small>${p.cost}만 원</small>${p.n}<small>${p.out ? '야외' : '실내'}</small></div>`;
      $('.chips', l1).innerHTML = ALG.PLACES.map(chip).join(''); $('.chips', l2).innerHTML = ALG.PLACES.map(chip).join('');
      const E = [['M370 600C420 600 420 470 460 470', 'a'], ['M370 640C420 640 420 720 460 720', 'b'], ['M1260 470C1310 470 1300 620 1350 620', 'a'], ['M1260 720C1310 720 1300 660 1350 660', 'b']];
      c.edges = E.map(([d, k]) => S(svg, 'path', { class: 'gr-e ' + k, pathLength: 1, d }));
      c.budget = 30; c.rain = false;
      c.update = (anim) => {
        const R = ALG.got(c.budget, c.rain);
        bv.textContent = c.budget;
        $$('.gc', l1).forEach((g, i) => g.classList.toggle('no', !R.money[i]));
        $$('.gc', l2).forEach((g, i) => { g.classList.toggle('no', !R.sky[i]); g.classList.toggle('pref', !!R.pref[i]); });
        const inB = ALG.PLACES.filter((p, i) => R.money[i]).map((p) => p.n);
        $('.out', l1).innerHTML = inB.length ? `${c.budget}만 원 이하: <i>${inB.length}곳</i> 남김` : '<i>남는 곳이 없다</i>';
        $('.out', l2).innerHTML = c.rain ? '비 소식 → <i>야외는 빼고 실내만</i> 남김' : '맑음 → 모두 가능, <i>야외(분홍)</i>를 더 좋아함';
        $('b', mg).textContent = R.pick ? R.pick.n : '조건을 모두 만족하는 곳 없음';
        $('span', mg).textContent = R.pick ? `두 줄기를 모두 통과한 ${R.both.length}곳 중 날씨 줄기가 고른 쪽, 그중 예산을 가장 알차게 쓰는 곳` : '예산을 늘리거나 처음부터 다시 생각해 봅니다';
        if (anim) { gsap.fromTo(mg, { scale: 1.06 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' }); gsap.fromTo(c.edges.slice(2), { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.5, stagger: 0.1 }); }
      };
      range.addEventListener('input', () => { c.budget = +range.value; c.update(false); });
      range.addEventListener('change', () => { c.update(true); D.sfx('tick'); });
      $('.gr-wx', el).addEventListener('click', (e) => { const b = e.target.closest('.wx'); if (!b) return; c.rain = b.dataset.w === 'rain'; $$('.wx', el).forEach((x) => x.classList.toggle('on', x === b)); c.update(true); D.sfx('flip'); });
      c.update(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.gr-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.3)
        .from($('.gr-start', el), { scale: 0.7, opacity: 0, duration: 0.45, ease: 'back.out(2)' }, 0.6);
      hl(tl, $('.gr-lead .hl', el), 0.8);
      pen(tl, c.edges.slice(0, 2), 0.9, { duration: 0.5 });
      tap(tl, [l1, l2], 1.2, { stagger: 0.2 });
      tl.from($$('.gc', el), { scale: 0.6, opacity: 0, stagger: 0.03, duration: 0.25, ease: 'back.out(2.4)', clearProps: 'transform,opacity' }, 1.4);
      pen(tl, c.edges.slice(2), 1.9, { duration: 0.5 });
      tap(tl, mg, 2.3, { rotation: 4 });
      tl.from([$('.gr-ctl', el), $('.gr-ill', el), $('.gr-src', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.45 }, 1.0);
      return [tl];
    },
    enter(el, c) { c.budget = 30; c.rain = false; $('.gr-budget input', el).value = 30; $$('.wx', el).forEach((x) => x.classList.toggle('on', x.dataset.w === 'sun')); c.update(false); },
  });

  /* ═════════ 14 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const TAIL = ' 인간도 복잡한 결정을 내릴 때 하나의 논리만 따라가지 않으니까요 — AI의 사고 방식이 점점 인간의 사고 방식을 닮아 가는 이유입니다.';
      const SAY = [
        '사고의 나무(ToT)를 닮았습니다. 체스 선수가 ‘이 수를 두면 상대가 이렇게 대응할 테고…’ 하며 여러 수를 내다보듯, 여러 갈래의 가능성을 함께 펼쳐 봅니다.',
        '사고의 그래프(GoT)와 자기 일관성을 닮았습니다. 서로 다른 생각의 줄기를 합치고, 여러 번 나온 답 가운데 가장 많이 나온 답을 고릅니다.',
        '백트래킹을 닮았습니다. 막다른 길에 다다르면 이전 단계로 되돌아가 다른 가지를 탐색합니다.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v] + TAIL, dur: 2.2 }); D.sfx('key');
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.end-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i - 1) * 5, opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      s1.from($$('.recap .lk', el), { scale: 0, opacity: 0, stagger: 0.18, duration: 0.35, ease: 'back.out(3)' }, 0.35)
        .from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.7);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
