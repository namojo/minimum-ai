/* 26장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const fmt1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
  /** 받침에 따라 조사 고르기: josa('채점', '은', '는'). 숫자는 읽는 소리로 */
  const josa = (w, a, b) => {
    const s = String(w), ch = s[s.length - 1], c = ch.charCodeAt(0);
    if (/[0-9]/.test(ch)) return s + ('013678'.includes(ch) ? a : b);
    return s + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b);
  };

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch26_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /* 정규분포: 오차함수 근사(Abramowitz–Stegun 7.1.26, 오차 1.5e-7) */
  ALG.erf = (x) => {
    const s = x < 0 ? -1 : 1; x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  };
  ALG.phi = (z) => 0.5 * (1 + ALG.erf(z / Math.SQRT2));
  ALG.pdf = (z) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  /** 평균이 s 표준편차만큼 오른 그룹의 평균 학생은, 원래 교실 분포에서 상위 몇 %인가 */
  ALG.topPct = (s) => 100 * (1 - ALG.phi(s));
  ALG.GROUPS = [0, 1, 2]; // 전통 교실 · 완전학습(+1σ) · 1대1 튜터링(+2σ)

  /* 30명 교실: 학생 수준 1~9(시연용 무작위), 설명 수준 L과 1 이내면 따라온다 */
  ALG.makeClass = (seed, n = 30) => {
    const r = ALG.rng(seed), out = [];
    for (let i = 0; i < n; i++) {
      const u = Math.max(1e-9, r()), v = r(), z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
      out.push(Math.max(1, Math.min(9, Math.round(5 + z * 1.9))));
    }
    return out;
  };
  ALG.status = (lv, L) => (Math.abs(lv - L) <= 1 ? 'ok' : lv < L ? 'hard' : 'easy');
  ALG.paceCount = (levels, L) => levels.reduce((a, lv) => { a[ALG.status(lv, L)]++; return a; }, { ok: 0, hard: 0, easy: 0 });
  ALG.bestPace = (levels) => { let best = { L: 1, ok: -1 }; for (let L = 1; L <= 9; L++) { const k = ALG.paceCount(levels, L).ok; if (k > best.ok) best = { L, ok: k }; } return best; };

  /* 되묻는 튜터: 2x + 6 = 14 (예시). 학생의 말을 읽어 단계에 맞는 질문을 돌려준다 */
  ALG.P = { a: 2, b: 6, c: 14 };
  ALG.solve = () => (ALG.P.c - ALG.P.b) / ALG.P.a;
  const num = (s) => { const m = s.match(/-?\d+(?:\.\d+)?/); return m ? +m[0] : null; };
  ALG.parse = (raw) => {
    const t = String(raw || '').trim(), s = t.toLowerCase().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/×/g, '*');
    const o = { t };
    o.idk = /몰라|모르|모름|idk|idon'?tknow|뭔말|이해가안|이해안/.test(s);
    o.ask = !o.idk && /정답|답(을|좀|이|알려|뭐|만)|알려줘|그냥말해/.test(s);
    let m = s.match(/(?:^|[^0-9a-z])2x=(-?\d+(?:\.\d+)?)/) || s.match(/^2x=(-?\d+(?:\.\d+)?)/);
    if (m) o.eq2x = +m[1];
    m = s.match(/(?:^|[^0-9])x=(-?\d+(?:\.\d+)?)/);
    if (m && o.eq2x === undefined) o.x = +m[1];
    else if (/^-?\d+(?:\.\d+)?$/.test(s)) o.x = +s;
    o.minus6 = /6/.test(s) && /빼|뺀|뺄|이항|옮|없애|넘기|넘겨|지우|-6/.test(s);
    o.div2 = /2/.test(s) && /나누|나눠|나눈|÷|\/2/.test(s);
    return o;
  };
  ALG.newTutor = () => ({ done: [0, 0, 0], idk: 0, turns: 0 });
  ALG.tutor = (st, raw) => {
    const o = ALG.parse(raw), sol = ALG.solve(), { a, b, c } = ALG.P;
    st.turns++;
    if (!o.t) return '무엇이든 한마디 적어 줄래?';
    if (o.idk) {
      st.idk++;
      if (st.idk === 1) return `괜찮아. 식의 왼쪽을 볼까? x 말고 <b>어떤 수</b>가 더해져 있지?`;
      if (st.idk === 2) return `그럼 하나만 골라 볼래? ① 양변에서 ${b}을 뺀다 ② 양변을 ${a}로 나눈다`;
      return '튜터는 계속 기다립니다. 한 단어라도 좋으니, 네 생각을 말해 줘.';
    }
    if (o.x !== undefined) {
      const v = a * o.x + b;
      if (Math.abs(o.x - sol) < 1e-9) {
        const all = st.done[0] && st.done[1]; st.done[2] = 1;
        return all ? `맞았어! ${josa('x = ' + o.x, '을', '를')} 넣으면 ${a}×${o.x}+${b} = ${v}. <b>스스로 끝까지 찾았네.</b>`
          : `맞았어! ${a}×${o.x}+${b} = ${v}. 그런데 어떻게 ${o.x}가 나왔는지, <b>첫 단계부터</b> 설명해 줄래?`;
      }
      return `${josa('x = ' + o.x, '을', '를')} 넣어 보면 ${a}×${o.x}+${b} = <b>${v}</b>. ${c}보다 ${v > c ? '크네' : '작네'}. 그럼 x는 ${o.x}보다 ${v > c ? '작아야' : '커야'} 할까?`;
    }
    if (o.eq2x !== undefined) {
      st.done[0] = 1;
      if (Math.abs(o.eq2x - (c - b)) < 1e-9) { st.done[1] = 1; return `좋아, ${a}x = ${c - b}. 이제 <b>x 하나</b>는 얼마일까?`; }
      return `양변에서 ${b}을 빼면 오른쪽은 ${c} − ${b}. 그게 정말 ${o.eq2x}일까? 다시 계산해 볼래?`;
    }
    if (o.minus6) { st.done[0] = 1; return `좋아! 양변에서 ${b}을 빼면 식이 <b>어떻게 바뀔까?</b>`; }
    if (o.div2) {
      if (st.done[1]) return `맞아, 양변을 ${a}로 나누면 x는 얼마지?`;
      return `좋은 생각이야. 그런데 +${b}이 붙은 채로 나누면 ${b}도 같이 나눠야 해. 더 쉬운 것부터 — <b>+${b}</b>을 먼저 어떻게 할까?`;
    }
    if (o.ask) return '정답을 바로 말해 주기보다 같이 찾아보자. 식에서 <b>x와 떨어져 있는 수</b>는 무엇일까?';
    if (!st.done[0]) return `음, 조금 더 말해 줄래? x 옆에 붙어 있는 <b>+${b}</b>을 없애려면 어떻게 해야 할까?`;
    if (!st.done[1]) return `양변에서 ${b}을 빼면 <b>${a}x = ?</b> 꼴이 돼. 물음표 자리는?`;
    if (!st.done[2]) return `${a}x = ${c - b}에서 <b>x 하나</b>만 남기려면?`;
    return '잘했어. 비슷한 문제를 하나 더 풀어 볼까?';
  };
  ALG.bot = () => `x = ${ALG.solve()}입니다. ${ALG.P.c} − ${ALG.P.b} = ${ALG.P.c - ALG.P.b}, ${ALG.P.c - ALG.P.b} ÷ ${ALG.P.a} = ${ALG.solve()}.`;

  /* 적응형 진단: 개념 8개의 사다리. 학생은 k번 개념부터 모른다(k=0~7). 베이즈 규칙으로 갱신 */
  ALG.CONCEPTS = ['덧셈', '곱셈구구', '나눗셈', '약수·배수', '약분', '통분', '분수 덧셈', '분수 곱셈'];
  ALG.KNOW = 0.9; ALG.GUESS = 0.1;
  ALG.pc = (q, k) => (q < k ? ALG.KNOW : ALG.GUESS);
  ALG.prior = () => ALG.CONCEPTS.map(() => 1 / ALG.CONCEPTS.length);
  ALG.update = (post, q, ok) => {
    const n = post.map((p, k) => p * (ok ? ALG.pc(q, k) : 1 - ALG.pc(q, k))), z = n.reduce((a, b) => a + b, 0);
    return n.map((v) => v / z);
  };
  ALG.H = (p) => -p.reduce((s, v) => s + (v > 0 ? v * Math.log2(v) : 0), 0);
  /** 다음 질문: 답을 들은 뒤의 불확실성(엔트로피) 기댓값이 가장 작아지는 개념 */
  ALG.pickAI = (post) => {
    let best = 0, bh = Infinity;
    for (let q = 0; q < post.length; q++) {
      const p1 = post.reduce((s, p, k) => s + p * ALG.pc(q, k), 0);
      const h = p1 * ALG.H(ALG.update(post, q, true)) + (1 - p1) * ALG.H(ALG.update(post, q, false));
      if (h < bh - 1e-12) { bh = h; best = q; }
    }
    return best;
  };
  ALG.pickSeq = (post, nAsked) => nAsked % post.length;
  ALG.STOP = 0.9; ALG.MAXQ = 12;
  ALG.diagnose = (k, mode, r) => {
    let post = ALG.prior(); const qs = [];
    while (Math.max(...post) < ALG.STOP && qs.length < ALG.MAXQ) {
      const q = mode === 'ai' ? ALG.pickAI(post) : ALG.pickSeq(post, qs.length), ok = r() < ALG.pc(q, k);
      post = ALG.update(post, q, ok); qs.push({ q, ok });
    }
    const guess = post.indexOf(Math.max(...post));
    return { qs, post, guess, right: guess === k };
  };
  ALG.simAvg = (mode, trials = 2000, seed = 26) => {
    const r = ALG.rng(seed); let nq = 0, hit = 0;
    for (let t = 0; t < trials; t++) { const k = t % ALG.CONCEPTS.length, d = ALG.diagnose(k, mode, r); nq += d.qs.length; hit += d.right ? 1 : 0; }
    return { avgQ: nq / trials, acc: hit / trials };
  };

  /* 교사의 하루(개념도): 반복 업무를 AI에게 넘기면 그 시간이 사람의 일로 고루 옮겨 간다 */
  ALG.TASKS = [{ n: '채점', w: 3, rep: 1 }, { n: '스케줄링', w: 2, rep: 1 }, { n: '리포트 작성', w: 2, rep: 1 }, { n: '동기 부여', w: 2, rep: 0 }, { n: '정서적 지지', w: 2, rep: 0 }, { n: '협업 활동 설계', w: 2, rep: 0 }];
  ALG.day = (handed) => {
    const freed = ALG.TASKS.reduce((s, t, i) => s + (t.rep && handed[i] ? t.w : 0), 0), hum = ALG.TASKS.filter((t) => !t.rep).length;
    return ALG.TASKS.map((t, i) => (t.rep ? (handed[i] ? 0 : t.w) : t.w + freed / hum));
  };

  /* 월 비용 로그 눈금(단위: 만 원) */
  ALG.LO = 0.5; ALG.HI = 1000;
  ALG.logX = (v, x0, w) => x0 + ((Math.log10(v) - Math.log10(ALG.LO)) / (Math.log10(ALG.HI) - Math.log10(ALG.LO))) * w;
  D.ch26 = ALG;
  if (typeof document === 'undefined' || !document.querySelector) return;

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el, c) {
      const svg = $('.cv-class', el);
      c.dots = [];
      for (let r = 0; r < 3; r++) for (let k = 0; k < 10; k++) {
        const x = 760 + k * 50, y = 830 + r * 48;
        const tr = S(svg, 'line', { class: 'cv-tr', x1: x, y1: y, x2: x, y2: y, opacity: 0 });
        const halo = S(svg, 'circle', { class: 'cv-halo', cx: x, cy: y, r: 20, opacity: 0 });
        const d = S(svg, 'circle', { class: 'cv-d', cx: x, cy: y, r: 10 });
        c.dots.push({ d, halo, tr, x, y, lift: 0, t: -1e9 });
      }
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.12, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 2.0 }), 0.5);
      pen(tl, $('.cv-ring path', el), 2.4, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.8)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.6)
        .from(c.dots.map((o) => o.d), { attr: { r: 0 }, duration: 0.3, stagger: { each: 0.025, from: 'random' }, ease: 'back.out(3)' }, 2.9)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.4);
      tap(tl, $('.cv-note', el), 3.6);
      return [tl];
    },
    live(el, c) {
      let auto = performance.now() + 2500;
      const tick = () => {
        const now = performance.now(), P = D.pointer;
        if (now - P.moved < 150) c.dots.forEach((o) => { if (Math.hypot(o.x - P.x, o.y - o.lift * 70 - P.y) < 28) o.t = now; });
        else if (now - P.moved > 2500 && now > auto) { auto = now + 2300; c.dots[(Math.random() * c.dots.length) | 0].t = now; }
        c.dots.forEach((o) => {
          o.lift = now - o.t < 900 ? o.lift + (1 - o.lift) * 0.14 : o.lift * 0.986;
          if (o.lift < 0.002) o.lift = 0;
          const y = o.y - o.lift * 70;
          o.d.setAttribute('cy', y); o.halo.setAttribute('cy', y);
          o.halo.setAttribute('opacity', o.lift); o.halo.setAttribute('r', 18 + o.lift * 6);
          o.tr.setAttribute('y2', y); o.tr.setAttribute('opacity', o.lift * 0.9);
          o.d.classList.toggle('on', o.lift > 0.45);
        });
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.dots.forEach((o) => { o.lift = 0; o.t = -1e9; }); tick(); };
    },
  });

  /* ═════════ 02 블룸의 연구 ═════════ */
  D.define('bloom', {
    build(el, c) {
      const A = $('.bl-room.a svg', el), B = $('.bl-room.b svg', el);
      A.setAttribute('viewBox', '0 0 640 340'); B.setAttribute('viewBox', '0 0 360 340');
      S(A, 'path', { class: 'bl-board', d: 'M220 18H420' });
      c.rayA = S(A, 'polygon', { class: 'bl-ray', points: '0,0' });
      S(A, 'circle', { class: 'bl-tch', cx: 320, cy: 52, r: 16 });
      c.kids = [];
      for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) {
        const x = 70 + k * 100, y = 118 + r * 46;
        const g = S(A, 'g', { class: 'bl-seat' });
        S(g, 'rect', { class: 'bl-desk', x: x - 26, y: y + 6, width: 52, height: 14, rx: 3 });
        c.kids.push({ el: S(g, 'circle', { class: 'bl-kid', cx: x, cy: y - 4, r: 9 }), x, y, g });
      }
      S(B, 'path', { class: 'bl-board', d: 'M110 18H250' });
      c.rayB = S(B, 'polygon', { class: 'bl-ray', points: '180,62 150,236 210,236' });
      S(B, 'circle', { class: 'bl-tch', cx: 180, cy: 52, r: 16 });
      S(B, 'rect', { class: 'bl-desk', x: 130, y: 248, width: 100, height: 22, rx: 4 });
      c.kidB = S(B, 'circle', { class: 'bl-kid lit', cx: 180, cy: 230, r: 15 });
      c.aim = (i) => {
        const k = c.kids[i];
        c.kids.forEach((o, j) => o.el.classList.toggle('lit', j === i));
        c.rayA.setAttribute('points', `320,62 ${k.x - 30},${k.y + 14} ${k.x + 30},${k.y + 14}`);
      };
      c.aim(14);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.bl-por', el), { scale: 0.7, rotation: -6, opacity: 0, duration: 0.6, ease: 'back.out(2)' }, 0.4)
        .from($$('.bl-room', el), { y: 60, opacity: 0, stagger: 0.18, duration: 0.6 }, 0.5)
        .from(c.kids.map((k) => k.g), { opacity: 0, scale: 0, transformOrigin: '50% 50%', stagger: { each: 0.02, from: 'center' }, duration: 0.3, ease: 'back.out(3)' }, 0.9)
        .from([c.rayA, c.rayB], { opacity: 0, duration: 0.5 }, 1.6)
        .from($('.bl-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.9);
      const s1 = D.tl(); tap(s1, $('.bl-res', el), 0, { rotation: 6 });
      s1.add(D.count($('.bl-res .n2', el), 50, 2, 1.1, (v) => String(Math.round(v)), 'power3.inOut'), 0.3);
      hl(s1, $('.bl-res .hl', el), 1.2);
      const s2 = D.tl().from($('.bl-mid', el), { y: 24, opacity: 0, duration: 0.5 }); hl(s2, $('.bl-mid .hl', el), 0.4);
      return [tl, s1, s2];
    },
    live(el, c) {
      let i = 14;
      const id = setInterval(() => { let j; do j = (Math.random() * 30) | 0; while (j === i); i = j; c.aim(i); }, 520);
      const tw = gsap.to(c.kidB, { attr: { r: 18 }, duration: 0.8, yoyo: true, repeat: -1, ease: 'sine.inOut' });
      return () => { clearInterval(id); tw.kill(); gsap.set(c.kidB, { attr: { r: 15 } }); };
    },
  });

  /* ═════════ 03 2시그마 ═════════ */
  D.define('sigma', {
    build(el, c) {
      const svg = $('.sg-chart', el), X0 = 60, XW = 1040, Z0 = -3.2, Z1 = 5.2, BY = 400, PH = 300;
      const X = (z) => X0 + ((z - Z0) / (Z1 - Z0)) * XW, Y = (p) => BY - (p / ALG.pdf(0)) * PH;
      const curve = (m) => { let d = ''; for (let z = Z0; z <= Z1 + 1e-9; z += 0.05) d += `${d ? 'L' : 'M'}${X(z).toFixed(1)} ${Y(ALG.pdf(z - m)).toFixed(1)}`; return d; };
      const tail = S(svg, 'path', { class: 'sg-tail' });
      S(svg, 'path', { class: 'sg-c0', d: curve(0) + `L${X(Z1)} ${BY}L${X(Z0)} ${BY}Z` });
      const c1 = S(svg, 'path', { class: 'sg-c1' });
      S(svg, 'path', { class: 'sg-ax', d: `M${X(Z0)} ${BY}H${X(Z1) + 20}` });
      for (let z = -3; z <= 5; z++) {
        S(svg, 'line', { class: 'sg-tk', x1: X(z), y1: BY, x2: X(z), y2: BY + 12 });
        S(svg, 'text', { class: 'sg-tx' + (z === 0 || z === 1 || z === 2 ? ' k' : ''), x: X(z), y: BY + 40, 'text-anchor': 'middle' }).textContent = z === 0 ? '평균' : (z > 0 ? '+' : '−') + Math.abs(z) + 'σ';
      }
      S(svg, 'text', { class: 'sg-lb0', x: X(0) - 150, y: Y(ALG.pdf(0)) + 24, 'text-anchor': 'end' }).textContent = '전통 교실';
      S(svg, 'path', { class: 'sg-ax', d: `M${X(0) - 140} ${Y(ALG.pdf(0)) + 16}L${X(-0.35)} ${Y(ALG.pdf(0.35)) + 4}`, 'stroke-width': 2 });
      const mean = S(svg, 'line', { class: 'sg-mean', x1: 0, y1: BY, x2: 0, y2: Y(ALG.pdf(0)) - 30 });
      const dot = S(svg, 'circle', { class: 'sg-dot', r: 13, cx: 0, cy: Y(ALG.pdf(0)) });
      const lb = S(svg, 'text', { class: 'sg-lb', x: 0, y: Y(ALG.pdf(0)) - 42, 'text-anchor': 'middle' });
      const tlb = S(svg, 'text', { class: 'sg-tl', x: 0, y: BY - 18 });
      const read = $('.sg-read b', el), book = $('.sg-book', el), slv = $('.sg-sl b', el), range = $('.sg-sl input', el), gb = $$('.sg-g', el);
      const BOOK = ['책: 평균 그대로 — 기준이 되는 그룹', '책: 1시그마 · 상위 16%', '책: 2시그마 · 상위 2%'];
      c.o = { s: 0 };
      c.draw = () => {
        const s = c.o.s;
        c1.setAttribute('d', curve(s) + `L${X(Z1)} ${BY}L${X(Z0)} ${BY}Z`);
        c1.style.opacity = Math.min(1, s / 0.25);
        let d = `M${X(s)} ${BY}`; for (let z = s; z <= Z1 + 1e-9; z += 0.05) d += `L${X(z).toFixed(1)} ${Y(ALG.pdf(z)).toFixed(1)}`;
        tail.setAttribute('d', d + `L${X(Z1)} ${BY}Z`);
        const x = X(s); mean.setAttribute('x1', x); mean.setAttribute('x2', x); dot.setAttribute('cx', x); lb.setAttribute('x', x);
        lb.textContent = s < 0.05 ? '평균 학생' : '이 그룹의 평균 학생';
        const pct = ALG.topPct(s);
        tlb.setAttribute('x', x + 14); tlb.textContent = `← 이보다 잘한 교실 학생 ${fmt1(pct)}%`; tlb.style.opacity = s > 0.6 ? 1 : 0;
        read.textContent = fmt1(pct); slv.textContent = '+' + s.toFixed(2) + 'σ'; range.value = s;
        const g = [0, 1, 2].find((k) => Math.abs(s - k) < 0.001);
        gb.forEach((b, k) => b.classList.toggle('on', k === g));
        book.textContent = g === undefined ? '책의 세 그룹 사이 어딘가' : BOOK[g];
      };
      c.go = (s, dur = 1.1) => { gsap.killTweensOf(c.o); gsap.to(c.o, { s, duration: dur, ease: 'power3.inOut', onUpdate: c.draw }); };
      gb.forEach((b) => b.addEventListener('click', () => { D.sfx('key'); c.go(+b.dataset.g); }));
      range.addEventListener('input', () => { gsap.killTweensOf(c.o); c.o.s = +range.value; c.draw(); });
      c.draw();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sg-big b', el), { scale: 0.5, opacity: 0, duration: 0.6, ease: 'back.out(2)' }, 0.1)
        .from($('.sg-big p', el), { x: -30, opacity: 0, duration: 0.6 }, 0.4)
        .from(svg, { opacity: 0, y: 40, duration: 0.7 }, 0.5)
        .from(gb, { x: 60, opacity: 0, stagger: 0.1, duration: 0.5, clearProps: 'transform' }, 0.7)
        .from($$('.sg-read, .sg-sl', el), { y: 20, opacity: 0, stagger: 0.1, duration: 0.5 }, 1.0)
        .from($('.sg-src', el), { opacity: 0, duration: 0.5 }, 1.2);
      hl(tl, $('.sg-big .hl', el), 0.9);
      return [tl, D.tl().to({}, { duration: 0.01 }), D.tl().to({}, { duration: 0.01 })];
    },
    enter(el, c, { atEnd }) { gsap.killTweensOf(c.o); c.o.s = atEnd ? 2 : 0; c.draw(); },
    step(n, c) { c.go(n); },
    leave(el, c) { gsap.killTweensOf(c.o); },
  });

  /* ═════════ 04 설명의 눈높이 ═════════ */
  D.define('pace', {
    build(el, c) {
      const svg = $('.pc-desks', el), range = $('.pc-sl input', el), out = $('.pc-sl b', el), msg = $('.pc-msg', el), best = $('.pc-best', el);
      S(svg, 'rect', { class: 'pc-board', x: 330, y: 6, width: 340, height: 50, rx: 4 });
      const bt = S(svg, 'text', { class: 'pc-bt', x: 500, y: 39, 'text-anchor': 'middle' });
      c.desks = [];
      for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) {
        const x = 12 + k * 165, y = 80 + r * 92, g = S(svg, 'g', { class: 'pc-dk' });
        S(g, 'rect', { x, y, width: 146, height: 78, rx: 6 });
        S(g, 'circle', { class: 'hd', cx: x + 30, cy: y + 39, r: 15 });
        const lv = S(g, 'text', { class: 'lv', x: x + 62, y: y + 40 });
        const st = S(g, 'text', { class: 'st', x: x + 62, y: y + 65 });
        c.desks.push({ g, lv, st });
      }
      const NAME = { ok: '따라온다', hard: '막힌다', easy: '지루하다' };
      c.seed = 7; c.one = false; c.L = 5;
      c.render = () => {
        const lv = c.levels, cnt = c.one ? { ok: 30, hard: 0, easy: 0 } : ALG.paceCount(lv, c.L), b = ALG.bestPace(lv);
        c.desks.forEach((d, i) => {
          const s = c.one ? 'ok' : ALG.status(lv[i], c.L);
          d.g.setAttribute('class', 'pc-dk ' + s); d.lv.innerHTML = '<tspan>수준 </tspan>' + lv[i]; d.st.textContent = c.one ? '내 수준 설명' : NAME[s];
        });
        bt.textContent = c.one ? '30명 각자의 수준으로' : `설명 수준 ${c.L}`;
        $('.k-ok b', el).textContent = cnt.ok; $('.k-hard b', el).textContent = cnt.hard; $('.k-easy b', el).textContent = cnt.easy;
        out.textContent = c.one ? '—' : c.L; range.disabled = c.one;
        best.innerHTML = `이 반은 설명을 어디에 맞춰도, 한 번에 따라오는 학생이 최대 <b>${b.ok}명</b>(수준 ${b.L}) — 30명 중 ${Math.round((b.ok / 30) * 100)}%`;
        msg.innerHTML = c.one ? '모두가 <b>자기 수준</b>의 설명과 연습을 받습니다. 잘 가르치는 선생님이 1대1로 하는 일이 바로 이것입니다.'
          : cnt.ok === b.ok ? '지금이 이 반에서 가장 많이 따라오는 눈높이입니다. 그래도 나머지 학생은 막히거나 지루합니다.'
            : '손잡이를 움직여 더 많은 학생이 따라오는 눈높이를 찾아보세요.';
        $('[data-act=one]', el).textContent = c.one ? '다시 한 교실로' : '1대1로 맞추기';
      };
      c.reset = (seed) => { c.seed = seed; c.levels = ALG.makeClass(seed); c.one = false; c.L = 5; range.value = 5; c.render(); };
      range.addEventListener('input', () => { c.L = +range.value; D.sfx('tick'); c.render(); });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'one') { c.one = !c.one; D.sfx(c.one ? 'bell' : 'flip'); }
        else { c.reset(c.seed + 1); D.sfx('flip'); return; }
        c.render();
        gsap.fromTo(c.desks.map((d) => d.g), { y: 0 }, { y: -6, duration: 0.14, yoyo: true, repeat: 1, stagger: 0.012, ease: 'power1.out', clearProps: 'transform' });
      });
      c.reset(7);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pc-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(c.desks.map((d) => d.g), { opacity: 0, y: 30, stagger: { each: 0.018, from: 'start' }, duration: 0.35, clearProps: 'transform' }, 0.4)
        .from($('.pc-side', el), { x: 60, opacity: 0, duration: 0.6 }, 0.7)
        .from($('.pc-src', el), { opacity: 0, duration: 0.5 }, 1.2);
      const s1 = D.tl(); tap(s1, $('.pc-q', el), 0, { rotation: -5 }); hl(s1, $('.pc-q .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el, c) { c.reset(7); },
  });

  /* ═════════ 05 대한민국 ═════════ */
  D.define('korea', {
    build(el, c) {
      const ai = $('.kr-ai', el), slot = $('.kr-fam.bot .s1', el), a = $('.kr-swap .a', el), b = $('.kr-swap .b', el);
      const place = () => { ai.style.top = slot.offsetTop - 6 + 'px'; };
      place(); c.place = place;
      const B_HTML = b.innerHTML, B_TXT = b.textContent;
      gsap.set(b, { autoAlpha: 0 }); gsap.set(a, { autoAlpha: 0 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.kr-big small', el), { y: 20, opacity: 0, duration: 0.5 }, 0.1)
        .add(D.count($('.kr-big b', el), 0, 28, 1.6, (v) => String(Math.round(v))), 0.3)
        .from($('.kr-big p', el), { opacity: 0, duration: 0.4 }, 0.3)
        .from($('.kr-ill', el), { y: 80, rotation: 3, opacity: 0, duration: 1.0, ease: 'power4.out' }, 0.4)
        .from($('.kr-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.4);
      tap(tl, $('.kr-fam.top', el), 1.0, { rotation: -5 }); tap(tl, $('.kr-fam.bot', el), 1.15, { rotation: 5 });
      tl.from($('.kr-fam.top .s1', el), { scale: 1.3, duration: 0.5, ease: 'back.out(3)' }, 1.6);
      const s1 = D.tl();
      s1.from($('.kr-why', el), { y: 24, opacity: 0, duration: 0.5 }, 0);
      hl(s1, $('.kr-why .hl', el), 0.4);
      s1.fromTo(a, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.5, immediateRender: false }, 0.8);
      const s2 = D.tl();
      s2.to(a, { autoAlpha: 0, y: -40, duration: 0.4, ease: 'power2.in' }, 0)
        .set(b, { autoAlpha: 1 }, 0.35)
        .add(D.scramble(b, B_TXT, 1.1), 0.35)
        .call(() => { b.innerHTML = B_HTML; }, null, 1.5);
      const s3 = D.tl();
      s3.fromTo(ai, { x: 560, rotation: 8, autoAlpha: 0 }, { x: 0, rotation: 0, autoAlpha: 1, duration: 0.8, ease: 'back.out(1.4)', immediateRender: false }, 0)
        .call(() => D.sfx('thud'), null, 0.7)
        .from($('.kr-say', el), { opacity: 0, y: 16, duration: 0.5 }, 0.7);
      hl(s3, $('.kr-ai .hl', el), 0.9);
      gsap.set(ai, { autoAlpha: 0 });
      return [tl, s1, s2, s3];
    },
    enter(el, c, { atEnd }) { c.place(); if (!atEnd) gsap.set($('.kr-ai', el), { autoAlpha: 0 }); },
  });

  /* ═════════ 06 칸미고 ═════════ */
  D.define('khan', {
    build(el, c) {
      const svg = $('.kh-dots', el), chips = $$('.kh-yrs .chip', el), nB = $('.kh-n b', el), dB = $('.kh-d b', el), x = $('.kh-x', el);
      c.dots = [];
      for (let i = 0; i < 140; i++) {
        const cx = 24 + (i % 20) * 48, cy = 24 + Math.floor(i / 20) * 48;
        S(svg, 'circle', { class: 'kh-dot', cx, cy, r: 17 });
        c.dots.push(S(svg, 'circle', { class: 'kh-fill', cx, cy, r: 0 }));
      }
      const Y = [{ v: 6.8, n: 68000, d: 45 }, { v: 140, n: 1400000, d: 380 }];
      c.o = { v: 0 };
      c.paint = () => {
        const v = c.o.v;
        c.dots.forEach((d, i) => { const f = Math.max(0, Math.min(1, v - i)); d.setAttribute('r', (17 * Math.sqrt(f)).toFixed(2)); });
        nB.textContent = v >= 139.9 ? '140만' : Math.round(v * 10000).toLocaleString('ko-KR');
        $('.kh-n i', el).textContent = v >= 139.9 ? ' 명 이상' : '명';
        const dv = Math.round(45 + ((v - 6.8) / (140 - 6.8)) * (380 - 45));
        dB.textContent = Math.max(45, dv); $('.kh-d i', el).textContent = v >= 139.9 ? '개 이상' : '개';
      };
      c.set = (k, dur = 1.6) => {
        chips.forEach((ch, j) => ch.classList.toggle('on', j === k));
        gsap.killTweensOf(c.o); gsap.to(c.o, { v: Y[k].v, duration: dur, ease: 'power2.inOut', onUpdate: c.paint });
        x.innerHTML = k ? `사용자 약 <b>${Math.round(Y[1].n / Y[0].n)}배</b> · 학군 약 <b>${Math.round(Y[1].d / Y[0].d)}배</b>` : '';
      };
      chips.forEach((ch) => ch.addEventListener('click', () => { D.sfx('key'); c.set(+ch.dataset.y); }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.kh-por', el), { scale: 0.7, rotation: -6, opacity: 0, duration: 0.6, ease: 'back.out(2)' }, 0.1)
        .from($$('.kh-who p', el), { x: -40, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.4)
        .from($('.kh-bub', el), { scale: 0.6, opacity: 0, transformOrigin: '0% 100%', duration: 0.6, ease: 'back.out(2)' }, 0.8)
        .from($('.kh-title', el), { y: 30, opacity: 0, duration: 0.6 }, 1.1)
        .from(svg, { opacity: 0, duration: 0.5 }, 1.2)
        .from($('.kh-side', el), { x: 50, opacity: 0, duration: 0.5 }, 1.3)
        .from($('.kh-foot', el), { opacity: 0, duration: 0.5 }, 1.5)
        .call(() => c.set(0, 0.6), null, 1.4);
      hl(tl, $('.kh-who .hl', el), 0.9);
      hl(tl, $('.kh-foot .hl', el), 1.8);
      return [tl, D.tl().to({}, { duration: 0.01 })];
    },
    enter(el, c, { atEnd }) { gsap.killTweensOf(c.o); c.o.v = 0; c.paint(); if (atEnd) c.set(1, 0.01); },
    step(n, c) { c.set(n); },
    leave(el, c) { gsap.killTweensOf(c.o); },
  });

  /* ═════════ 07 되묻는 튜터 ═════════ */
  D.define('socra', {
    build(el, c) {
      const [logB, logT] = $$('.so-log', el), inp = $('.so-in input', el), steps = $$('.so-steps li', el), idk = $('.so-idk', el), warn = $('.so-warn', el);
      const add = (log, cls, html) => {
        const li = document.createElement('li'); li.className = cls; li.innerHTML = html; log.appendChild(li);
        while (log.children.length > 6) log.firstChild.remove();
        gsap.from(li, { y: 16, opacity: 0, scale: 0.94, duration: 0.3, ease: 'back.out(2)', transformOrigin: cls === 'me' ? '100% 100%' : '0% 100%' });
      };
      const esc = (s) => s.replace(/[&<>]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[m]);
      c.render = () => {
        steps.forEach((li, k) => li.classList.toggle('on', !!c.st.done[k]));
        $('b', idk).textContent = c.st.idk; idk.classList.toggle('warn', c.st.idk >= 2);
        if (c.st.idk >= 2 && !c.warned) { c.warned = true; gsap.fromTo(warn, { autoAlpha: 0, y: 20, rotation: 5 }, { autoAlpha: 1, y: 0, rotation: 1.5, duration: 0.5, ease: 'back.out(2)' }); }
      };
      c.reset = () => {
        c.st = ALG.newTutor(); c.warned = false; logB.innerHTML = ''; logT.innerHTML = ''; inp.value = ''; gsap.set(warn, { autoAlpha: 0 });
        add(logB, 'ai', '무엇이든 물어보세요. 바로 정답을 알려 드립니다.');
        add(logT, 'ai', '<b>이 문제를 풀기 위해 먼저 무엇을 해야 할까?</b>');
        c.render();
      };
      c.timers = [];
      c.send = (text) => {
        text = String(text || '').trim(); if (!text) return;
        const safe = esc(text);
        add(logB, 'me', safe); add(logT, 'me', safe);
        const rt = ALG.tutor(c.st, text), rb = ALG.bot(text);
        D.sfx('key');
        c.timers.push(setTimeout(() => add(logB, 'ai', rb), 260));
        c.timers.push(setTimeout(() => { add(logT, 'ai', rt); c.render(); D.sfx('tick'); }, 620));
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); c.send(inp.value); inp.value = ''; } });
      el.addEventListener('click', (e) => {
        const ch = e.target.closest('.so-chips .chip'), b = e.target.closest('[data-act]');
        if (ch) c.send(ch.dataset.t);
        else if (b && b.dataset.act === 'send') { c.send(inp.value); inp.value = ''; inp.focus(); }
        else if (b && b.dataset.act === 'reset') { c.timers.forEach(clearTimeout); c.reset(); }
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.so-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.1)
        .from($('.so-prob', el), { scale: 0.7, rotation: 8, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 0.4)
        .from($$('.so-col', el), { y: 50, opacity: 0, stagger: 0.15, duration: 0.6 }, 0.5)
        .from($('.so-meter', el), { x: 50, opacity: 0, duration: 0.5 }, 0.8)
        .from($$('.so-in, .so-chips', el), { y: 30, opacity: 0, stagger: 0.1, duration: 0.5 }, 1.0)
        .from($('.so-src', el), { opacity: 0, duration: 0.5 }, 1.3);
      return [tl];
    },
    enter(el, c) { c.timers.forEach(clearTimeout); c.timers = []; c.reset(); },
    leave(el, c) { c.timers.forEach(clearTimeout); c.timers = []; const i = $('.so-in input', el); if (document.activeElement === i) i.blur(); },
  });

  /* ═════════ 08 Bro, IDK ═════════ */
  D.define('idk', {
    build(el, c) {
      const wall = $('.ik-wall', el);
      c.rows = [];
      for (let r = 0; r < 9; r++) {
        const s = document.createElement('span'); s.textContent = Array(14).fill('Bro, IDK').join('   ·   ');
        s.style.top = r * 46 + 'px'; wall.appendChild(s); c.rows.push(s);
      }
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ik-30 small', el), { y: 20, opacity: 0, duration: 0.4 }, 0.1)
        .add(D.count($('.ik-30 b', el).firstChild, 0, 30, 1.0, (v) => String(Math.round(v))), 0.2)
        .from($('.ik-30 p', el), { y: 20, opacity: 0, duration: 0.5 }, 0.6)
        .from($('.ik-ill', el), { y: 80, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.5)
        .from(wall, { opacity: 0, duration: 1.0 }, 1.0)
        .from($('.ik-q b', el), { scale: 0.4, opacity: 0, transformOrigin: '0% 50%', duration: 0.5, ease: 'back.out(2.4)' }, 1.1)
        .from($$('.ik-q span, .ik-q small', el), { y: 20, opacity: 0, stagger: 0.15, duration: 0.5 }, 1.4);
      hl(tl, $('.ik-30 .hl', el), 1.0);
      const s1 = D.tl().from($('.ik-core', el), { y: 20, opacity: 0, duration: 0.5 });
      hl(s1, $('.ik-core .hl', el), 0.3); tap(s1, $('.ik-game', el), 0.5, { rotation: 4 }); hl(s1, $('.ik-game .hl', el), 0.9);
      return [tl, s1];
    },
    live(el, c) {
      const tws = c.rows.map((s, r) => gsap.fromTo(s, { x: r % 2 ? -600 : 0 }, { x: r % 2 ? 0 : -600, duration: 26 + r * 3, ease: 'none', repeat: -1 }));
      return () => tws.forEach((t) => t.kill());
    },
  });

  /* ═════════ 09 시장 ═════════ */
  D.define('market', {
    build(el, c) {
      const svg = $('.mk-chart', el), BY = 480, K = 400 / 320;
      S(svg, 'path', { class: 'mk-ax', d: `M40 ${BY}H1000` });
      const bars = [{ x: 150, v: 59, y: '2024', u: '억 달러', pre: '약 ' }, { x: 640, v: 320, y: '2030 전망', u: '억 달러 이상', hi: 1, pre: '' }];
      c.bars = bars.map((b) => {
        const h = b.v * K, g = S(svg, 'g');
        const r = S(g, 'rect', { class: 'mk-bar' + (b.hi ? ' hi' : ''), x: b.x, y: BY - h, width: 240, height: h });
        S(svg, 'text', { class: 'mk-y', x: b.x + 120, y: BY + 44, 'text-anchor': 'middle' }).textContent = b.y;
        const v = S(svg, 'text', { class: 'mk-v' + (b.hi ? ' hi' : ''), x: b.x + 120, y: BY - h - 46, 'text-anchor': 'middle' });
        S(svg, 'text', { class: 'mk-u', x: b.x + 120, y: BY - h - 14, 'text-anchor': 'middle' }).textContent = b.u;
        return { r, v, b };
      });
      const arc = S(svg, 'path', { class: 'mk-arc', pathLength: 1, d: `M300 ${BY - 59 * K - 90}C380 ${BY - 59 * K - 260} 520 ${BY - 320 * K + 60} 620 ${BY - 320 * K + 40}` });
      const arh = S(svg, 'path', { class: 'mk-arh', d: `M598 ${BY - 320 * K + 26}L622 ${BY - 320 * K + 40}L600 ${BY - 320 * K + 60}` });
      const cg = S(svg, 'text', { class: 'mk-cagr', x: 430, y: 118, 'text-anchor': 'end' });
      cg.textContent = '연평균 31% 성장';
      const t = $('.mk-tutor svg', el), TB = 210, TK = 170 / 65;
      S(t, 'path', { class: 'mk-ax', d: `M20 ${TB}H540` });
      const tb = [{ x: 70, v: 35, l: '2025년' }, { x: 300, v: 65, l: '전망' }].map((o) => {
        const r = S(t, 'rect', { class: 'mk-tb', x: o.x, y: TB - o.v * TK, width: 160, height: o.v * TK });
        S(t, 'text', { class: 'mk-tv', x: o.x + 80, y: TB - o.v * TK - 12, 'text-anchor': 'middle' }).textContent = o.v + '억 달러';
        S(t, 'text', { class: 'mk-tl', x: o.x + 80, y: TB + 30, 'text-anchor': 'middle' }).textContent = o.l;
        return r;
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mk-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.1)
        .from(c.bars.map((o) => o.r), { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.3, duration: 0.9, ease: 'power3.out' }, 0.4)
        .add(D.count(c.bars[0].v, 0, 59, 0.9, (v) => '약 ' + Math.round(v)), 0.4)
        .add(D.count(c.bars[1].v, 0, 320, 1.2, (v) => String(Math.round(v))), 0.7)
        .from($$('.mk-u', el), { opacity: 0, duration: 0.4 }, 1.2)
        .from(cg, { opacity: 0, duration: 0.4 }, 1.9)
        .from(arh, { opacity: 0, duration: 0.2 }, 2.0)
        .from($('.mk-tutor h3', el), { x: 40, opacity: 0, duration: 0.5 }, 1.4)
        .from(tb, { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.2, duration: 0.7 }, 1.6)
        .from($$('.mk-tv, .mk-tl', el), { opacity: 0, duration: 0.4 }, 2.0)
        .from($('.mk-src', el), { opacity: 0, duration: 0.4 }, 2.0);
      pen(tl, arc, 1.3, { duration: 0.8 });
      const s1 = D.tl(); tap(s1, $('.mk-key', el), 0, { rotation: -5 });
      pen(s1, $('.mk-s path', el), 0.6, { duration: 0.5 });
      s1.from($('.mk-key > b', el), { scale: 0.5, opacity: 0, transformOrigin: '0% 60%', duration: 0.5, ease: 'back.out(2.4)' }, 1.0).call(() => D.sfx('bell'), null, 1.0);
      return [tl, s1];
    },
  });

  /* ═════════ 10 어디서 막혔을까 ═════════ */
  D.define('adapt', {
    build(el, c) {
      const svg = $('.ad-stair', el), log = $('.ad-log', el), res = $('.ad-res', el), peek = $('.ad-peek input', el);
      const N = ALG.CONCEPTS.length;
      c.stp = ALG.CONCEPTS.map((nm, i) => {
        const x = 20 + i * 134, top = 440 - i * 40;
        const bg = S(svg, 'rect', { class: 'ad-pbg', x: x + 32, y: top - 142, width: 60, height: 130 });
        const bar = S(svg, 'rect', { class: 'ad-pb', x: x + 32, y: top - 12, width: 60, height: 0 });
        const pv = S(svg, 'text', { class: 'ad-pv', x: x + 62, y: top - 150, 'text-anchor': 'middle' });
        const st = S(svg, 'rect', { class: 'ad-step', x, y: top, width: 124, height: 540 - top });
        S(svg, 'text', { class: 'ad-no', x: x + 12, y: top + 28 }).textContent = String(i + 1).padStart(2, '0');
        S(svg, 'text', { class: 'ad-nm', x: x + 12, y: top + 56 }).textContent = nm;
        const mk = S(svg, 'g');
        return { x, top, bar, pv, st, mk, bg };
      });
      c.gap = S(svg, 'rect', { class: 'ad-gap', x: 0, y: 0, width: 138, height: 10, rx: 8, opacity: 0 });
      c.gapt = S(svg, 'text', { class: 'ad-gapt', x: 0, y: 0, 'text-anchor': 'middle', opacity: 0 }); c.gapt.textContent = '실제로 막힌 곳';
      const avg = { ai: ALG.simAvg('ai'), seq: ALG.simAvg('seq') };
      $('.ad-avg', el).innerHTML = `가상 학생 2,000명으로 돌려 보면 — 맞춤형으로 물으면 평균 <b>${fmt1(avg.ai.avgQ)}</b>개 질문(정확도 <b>${Math.round(avg.ai.acc * 100)}%</b>), 처음부터 차례로 물으면 평균 <b>${fmt1(avg.seq.avgQ)}</b>개(정확도 <b>${Math.round(avg.seq.acc * 100)}%</b>)`;
      c.mode = 'ai'; c.rnd = ALG.rng(2601);
      c.render = (anim) => {
        const s = c.s;
        c.stp.forEach((o, i) => {
          const h = s.post[i] * 130;
          gsap.to(o.bar, { attr: { y: o.top - 12 - h, height: h }, duration: anim ? 0.5 : 0, ease: 'power2.out' });
          o.pv.textContent = Math.round(s.post[i] * 100) + '%';
          o.st.classList.toggle('q', s.qs.length > 0 && s.qs[s.qs.length - 1].q === i);
          o.mk.innerHTML = '';
          s.qs.filter((qq) => qq.q === i).forEach((qq, j) => { const tx = S(o.mk, 'text', { class: 'ad-mk ' + (qq.ok ? 'ok' : 'no'), x: o.x + 14 + j * 22, y: o.top + 86 }); tx.textContent = qq.ok ? 'O' : 'X'; });
        });
        const g = c.stp[s.k];
        c.gap.setAttribute('x', g.x - 7); c.gap.setAttribute('y', g.top - 7); c.gap.setAttribute('height', 540 - g.top + 14);
        c.gapt.setAttribute('x', g.x + 62); c.gapt.setAttribute('y', 562);
        const pk = peek.checked ? 1 : 0; c.gap.setAttribute('opacity', pk); c.gapt.setAttribute('opacity', pk);
        log.innerHTML = s.qs.slice(-7).map((qq, j, arr) => `<li class="${qq.ok ? 'ok' : 'no'}"><i>Q${s.qs.length - arr.length + j + 1}</i><span>${ALG.CONCEPTS[qq.q]} 문제</span><b>${qq.ok ? '맞힘' : '틀림'}</b></li>`).join('')
          || '<li><i>—</i><span>아직 질문하지 않았습니다</span><b></b></li>';
        const mx = Math.max(...s.post), gi = s.post.indexOf(mx);
        if (s.done && mx < ALG.STOP) {
          res.innerHTML = `질문 <b>${s.qs.length}개</b>를 다 쓰고도 90%에 못 미쳤습니다. 가장 의심되는 곳은 <b>${ALG.CONCEPTS[gi]}</b>(${Math.round(mx * 100)}%)${peek.checked ? ` <span class="mono">· 실제는 ${ALG.CONCEPTS[s.k]}</span>` : ''} — 차례로 묻느라 질문을 아끼지 못했습니다.`;
        } else if (s.done) {
          const right = gi === s.k;
          res.innerHTML = `진단 완료 · 질문 <b>${s.qs.length}개</b>로 <b>${String(gi + 1).padStart(2, '0')} ${ALG.CONCEPTS[gi]}</b>에서 막혔다고 판단(확률 ${Math.round(mx * 100)}%)<br>→ ${ALG.CONCEPTS[gi]} 수준에 맞는 힌트와 설명부터 시작합니다.${peek.checked ? (right ? ' <span class="mono">(맞는 진단)</span>' : ` <span class="mono">(실제는 ${ALG.CONCEPTS[s.k]} — 찍어서 맞힌 답에 속았습니다)</span>`) : ''}`;
        } else res.innerHTML = s.qs.length ? `지금 가장 의심되는 곳: <b>${ALG.CONCEPTS[gi]}</b> (${Math.round(mx * 100)}%) — 90%를 넘으면 진단을 멈춥니다.` : '처음에는 여덟 개념 어디서 막혔는지 몰라 모두 같은 확률(13%)입니다. ‘질문 하나’를 눌러 보세요.';
        $$('.ad-modes .chip', el).forEach((ch) => ch.classList.toggle('on', ch.dataset.m === c.mode));
      };
      c.newStudent = (k) => { c.stop(); c.s = { k: k === undefined ? (c.rnd() * N) | 0 : k, post: ALG.prior(), qs: [], done: false }; c.render(false); };
      c.ask = () => {
        const s = c.s; if (s.done) return false;
        const q = c.mode === 'ai' ? ALG.pickAI(s.post) : ALG.pickSeq(s.post, s.qs.length), ok = c.rnd() < ALG.pc(q, s.k);
        s.post = ALG.update(s.post, q, ok); s.qs.push({ q, ok });
        if (Math.max(...s.post) >= ALG.STOP || s.qs.length >= ALG.MAXQ) s.done = true;
        D.sfx(ok ? 'tick' : 'key'); if (s.done) D.sfx('bell');
        c.render(true);
        return !s.done;
      };
      c.stop = () => { if (c.id) clearInterval(c.id); c.id = 0; };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]'), m = e.target.closest('.ad-modes .chip');
        if (m) { c.mode = m.dataset.m; c.s = { k: c.s.k, post: ALG.prior(), qs: [], done: false }; c.stop(); c.render(false); return; }
        if (!b) return;
        if (b.dataset.act === 'ask') { c.stop(); c.ask(); }
        else if (b.dataset.act === 'all') { c.stop(); if (c.ask()) c.id = setInterval(() => { if (!c.ask()) c.stop(); }, 480); }
        else if (b.dataset.act === 'new') { c.newStudent(); D.sfx('flip'); }
      });
      peek.addEventListener('change', () => c.render(false));
      c.newStudent(5);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ad-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.1)
        .from(c.stp.map((o) => o.st), { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.07, duration: 0.45, ease: 'back.out(1.6)' }, 0.3)
        .from(c.stp.map((o) => o.bg), { opacity: 0, stagger: 0.05, duration: 0.3 }, 0.8)
        .from($('.ad-side', el), { x: 60, opacity: 0, duration: 0.6 }, 0.6)
        .from($('.ad-txt', el), { y: 20, opacity: 0, duration: 0.5 }, 1.1)
        .from($('.ad-src', el), { opacity: 0, duration: 0.5 }, 1.3);
      hl(tl, $('.ad-txt .hl', el), 1.4);
      return [tl];
    },
    enter(el, c) { c.mode = 'ai'; $('.ad-peek input', el).checked = false; c.rnd = ALG.rng(2601); c.newStudent(5); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 11 교사의 자리 ═════════ */
  D.define('teacher', {
    build(el, c) {
      const bar = $('.tc-bar', el), cards = $$('.tc-c', el), tray = $('.tc-tray', el), msg = $('.tc-msg', el);
      const chips = document.createElement('div'); chips.className = 'chips'; tray.appendChild(chips);
      c.segs = ALG.TASKS.map((t) => { const s = document.createElement('div'); s.className = 'tc-seg ' + (t.rep ? 'rep' : 'hum'); s.textContent = t.n; bar.appendChild(s); return s; });
      c.handed = ALG.TASKS.map(() => 0);
      c.render = (anim) => {
        const w = ALG.day(c.handed), tot = w.reduce((a, b) => a + b, 0);
        c.segs.forEach((s, i) => { gsap.to(s, { width: (w[i] / tot) * 1694, duration: anim ? 0.7 : 0, ease: 'power3.inOut' }); s.classList.toggle('gone', !w[i]); });
        cards.forEach((cd, i) => cd.classList.toggle('done', !!c.handed[i]));
        chips.innerHTML = ALG.TASKS.map((t, i) => (c.handed[i] ? `<i>${t.n}</i>` : '')).join('');
        const n = c.handed.reduce((a, b) => a + b, 0);
        if (!c.note) msg.innerHTML = n === 3 ? '반복 업무를 AI가 대신해 주면, 교사는 학생의 <b>동기 부여, 정서적 지지, 협업 활동 설계</b> 같은 ‘인간만이 할 수 있는 교육’에 시간을 쏟을 수 있게 됩니다.'
          : n ? `AI에게 맡긴 일 ${n}개 — 되찾은 시간이 사람의 일(주황)로 옮겨 갑니다.` : '반복 업무(파랑 빗금) 카드를 오른쪽 상자로 끌어 AI에게 맡겨 보세요.';
      };
      c.give = (i) => {
        const t = ALG.TASKS[i];
        if (!t.rep) {
          c.note = true; msg.innerHTML = `‘${t.n}’${josa(t.n, '은', '는').slice(-1)} AI에게 넘길 수 없습니다 — <b>인간만이 할 수 있는 교육</b>입니다.`;
          gsap.fromTo(cards[i], { x: -10 }, { x: 0, duration: 0.5, ease: 'elastic.out(1.2,0.3)', clearProps: 'transform' }); D.sfx('thud');
          setTimeout(() => { c.note = false; }, 2200);
          return;
        }
        c.note = false; c.handed[i] = c.handed[i] ? 0 : 1; D.sfx(c.handed[i] ? 'bell' : 'flip'); c.render(true);
      };
      cards.forEach((cd, i) => {
        let st = null;
        cd.addEventListener('pointerdown', (e) => { st = { p: D.toStage(e), moved: false }; cd.setPointerCapture(e.pointerId); cd.classList.add('drag'); });
        cd.addEventListener('pointermove', (e) => {
          if (!st) return; const p = D.toStage(e), dx = p.x - st.p.x, dy = p.y - st.p.y;
          if (Math.hypot(dx, dy) > 6) st.moved = true;
          if (st.moved) { gsap.set(cd, { x: dx, y: dy }); tray.classList.toggle('over', c.inTray(p)); }
        });
        const up = (e) => {
          if (!st) return; const p = D.toStage(e), moved = st.moved; st = null; cd.classList.remove('drag'); tray.classList.remove('over');
          if (!moved) { c.give(i); return; }
          const hit = c.inTray(p);
          gsap.to(cd, { x: 0, y: 0, duration: 0.45, ease: 'back.out(1.6)', clearProps: 'transform' });
          if (hit) { if (!ALG.TASKS[i].rep || !c.handed[i]) c.give(i); }
        };
        cd.addEventListener('pointerup', up); cd.addEventListener('pointercancel', () => { st = null; cd.classList.remove('drag'); gsap.to(cd, { x: 0, y: 0, duration: 0.3, clearProps: 'transform' }); });
      });
      c.inTray = (p) => p.x >= tray.offsetLeft && p.x <= tray.offsetLeft + tray.offsetWidth && p.y >= tray.offsetTop && p.y <= tray.offsetTop + tray.offsetHeight;
      c.render(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.tc-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.tc-stat p', el), { y: 30, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.3)
        .add(D.count($('.n85', el), 0, 85, 1.2, (v) => String(Math.round(v))), 0.3)
        .add(D.count($('.n86', el), 0, 86, 1.2, (v) => String(Math.round(v))), 0.45)
        .from($('.tc-stat small', el), { opacity: 0, duration: 0.5 }, 0.9)
        .from($('.tc-day', el), { scaleX: 0, transformOrigin: '0% 50%', duration: 0.8, ease: 'power3.inOut' }, 0.8)
        .from(cards, { y: 40, opacity: 0, stagger: 0.07, duration: 0.45, clearProps: 'transform' }, 1.1)
        .from(tray, { opacity: 0, scale: 0.94, duration: 0.5 }, 1.4)
        .from($('.tc-src', el), { opacity: 0, duration: 0.4 }, 1.6);
      hl(tl, $('.tc-stat .hl', el), 1.3);
      const s1 = D.tl(); tap(s1, $('.tc-mit', el), 0, { rotation: -4 }); hl(s1, $('.tc-mit .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el, c) { c.handed = ALG.TASKS.map(() => 0); c.note = false; c.render(false); },
  });

  /* ═════════ 12 교실로 들어온 AI ═════════ */
  D.define('tools', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.tl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.tl-ill', el), { y: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3);
      tap(tl, $$('.tl-c', el), 0.7, { stagger: 0.25, rotation: (i) => (i % 2 ? 4 : -4) });
      hl(tl, $$('.tl-c .hl', el), 1.3, { stagger: 0.12 });
      tl.from($('.tl-src', el), { opacity: 0, duration: 0.4 }, 1.6);
      const s1 = D.tl().from($('.tl-hand', el), { opacity: 0, y: 16, duration: 0.5 });
      return [tl, s1];
    },
  });

  /* ═════════ 13 학원과 K-에듀 ═════════ */
  D.define('daechi', {
    build(el, c) {
      const svg = $('.dc-ruler', el), X0 = 40, XW = 1600, LY = 230, X = (v) => ALG.logX(v, X0, XW);
      S(svg, 'line', { class: 'dc-ln', x1: X0, y1: LY, x2: X0 + XW, y2: LY });
      [1, 10, 100, 1000].forEach((d) => {
        for (let m = 1; m < 10; m++) { const v = d * m; if (v < ALG.LO || v > ALG.HI) continue; S(svg, 'line', { class: 'dc-tk' + (m > 1 ? ' s' : ''), x1: X(v), y1: LY, x2: X(v), y2: LY + (m > 1 ? 12 : 22) }); }
        S(svg, 'text', { class: 'dc-tx', x: X(d), y: LY + 54, 'text-anchor': 'middle' }).textContent = (d >= 1000 ? '1,000' : d) + '만 원';
      });
      const band = (a, b, cls, t1, t2) => {
        const w = X(b) - X(a), narrow = w < 220;
        S(svg, 'rect', { class: 'dc-band ' + cls, x: X(a), y: 130, width: w, height: 90, rx: 6 });
        S(svg, 'text', { class: 'dc-bt', x: (X(a) + X(b)) / 2, y: narrow ? 186 : 170, 'text-anchor': 'middle' }).textContent = t1;
        S(svg, 'text', { class: 'dc-bs', x: narrow ? X(a) : (X(a) + X(b)) / 2, y: narrow ? 118 : 204, 'text-anchor': narrow ? 'start' : 'middle' }).textContent = t2;
      };
      band(0.5, 1, 'ai', 'AI 튜터', '월 만 원도 안 되는');
      band(2, 9.5, 'ai', 'AI 튜터', '월 몇만 원');
      band(200, 950, 'pr', '1대1 과외 · 프리미엄 학원', '월 수백만 원 (대치동)');
      const tag = S(svg, 'g', { class: 'dc-tag' });
      S(tag, 'rect', { x: -120, y: 36, width: 240, height: 60, rx: 8 });
      const tt = S(tag, 'text', { x: 0, y: 75, 'text-anchor': 'middle' }); tt.textContent = '맞춤형 피드백';
      const stem = S(svg, 'line', { class: 'dc-tk', x1: 0, y1: 96, x2: 0, y2: 130 });
      const XP = X(Math.sqrt(200 * 950)), XA = X(Math.sqrt(2 * 9.5));
      c.o = { x: XP };
      c.put = () => { gsap.set(tag, { x: c.o.x }); stem.setAttribute('x1', c.o.x); stem.setAttribute('x2', c.o.x); tt.textContent = c.o.x < X(10) ? '맞춤형 피드백 ✓' : '맞춤형 피드백'; };
      c.to = (x, dur = 1.2) => { gsap.killTweensOf(c.o); gsap.to(c.o, { x, duration: dur, ease: 'power3.inOut', onUpdate: c.put }); };
      let drag = null;
      tag.addEventListener('pointerdown', (e) => { drag = { p: D.toStage(e).x, x: c.o.x }; tag.setPointerCapture(e.pointerId); tag.classList.add('drag'); gsap.killTweensOf(c.o); c.user = true; });
      tag.addEventListener('pointermove', (e) => { if (!drag) return; c.o.x = D.clamp(drag.x + D.toStage(e).x - drag.p, X0 + 110, X0 + XW - 110); c.put(); });
      const end = () => { if (!drag) return; drag = null; tag.classList.remove('drag'); if (c.o.x < X(10)) { c.to(XA, 0.4); D.sfx('bell'); } else if (c.o.x > X(100)) c.to(XP, 0.4); };
      tag.addEventListener('pointerup', end); tag.addEventListener('pointercancel', end);
      c.put();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.dc-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.1)
        .from(svg, { opacity: 0, y: 30, duration: 0.6 }, 0.4)
        .from(tag, { opacity: 0, duration: 0.4 }, 1.0)
        .from($('.dc-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.3)
        .from($('.dc-txt', el), { y: 20, opacity: 0, duration: 0.5 }, 1.1);
      const s1 = D.tl().call(() => { if (!c.user) c.to(XA); }, null, 0);
      hl(s1, $('.dc-txt .hl', el), 0.8);
      const s2 = D.tl().from($('.dc-k b', el), { scale: 0.5, opacity: 0, transformOrigin: '0% 50%', duration: 0.5, ease: 'back.out(2.4)' }, 0)
        .from($('.dc-k p', el), { x: 30, opacity: 0, duration: 0.5 }, 0.2)
        .from($('.dc-ill', el), { y: 60, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.3)
        .from($('.dc-src', el), { opacity: 0, duration: 0.4 }, 0.6);
      hl(s2, $('.dc-k .hl', el), 0.7);
      c.XP = XP; c.XA = XA;
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { gsap.killTweensOf(c.o); c.user = false; c.o.x = atEnd ? c.XA : c.XP; c.put(); },
    step(n, c, fwd) { if (!fwd && n === 0 && !c.user) c.to(c.XP, 0.6); },
  });

  /* ═════════ 14 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '책의 결론에 가깝습니다. 월 몇만 원의 비용으로 24시간 무한한 인내심을 가진 1대1 튜터를 제공할 수 있다면, 블룸이 40년 전에 제기한 문제가 비로소 해결의 실마리를 찾게 되는 것입니다.',
        '책도 그 벽을 짚습니다. AI 튜터가 아무리 정교하더라도, 학생이 인지적인 노력을 기울이지 않으면 학습 효과를 높이기는 어렵습니다. 그래서 동기 부여와 정서적 지지 같은 ‘인간만이 할 수 있는 교육’이 남습니다.',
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
