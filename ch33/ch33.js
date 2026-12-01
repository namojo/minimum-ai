/* 33장 「연구 노트」 — 적은 비용으로 더 똑똑하게 : 중국 AI의 역습, 딥씨크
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
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = (v) => Math.round(v).toLocaleString('ko-KR');

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch33_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* 03 3,500명을 150묶음으로: 앞의 50묶음은 24명, 나머지 100묶음은 23명 */
  ALG.OA = 3500; ALG.DS = 150;
  ALG.group = (i) => { const big = ALG.OA % ALG.DS, q = Math.floor(ALG.OA / ALG.DS); return i < big ? [i * (q + 1), q + 1] : [big * (q + 1) + (i - big) * q, q]; };

  /* 04 강화학습 — 덧셈 문제를 '생각 단계' s번으로 푼다. 정답이면 +1, 틀리면 −1.
     정책: 단계 0~8 에 대한 소프트맥스. REINFORCE(기준선 포함)로 확률을 고친다. 문제와 풀이 방식은 시연용 */
  ALG.K = 9; ALG.EPS = 0.1;
  ALG.softmax = (th) => { const m = Math.max(...th), e = th.map((v) => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0); return e.map((v) => v / s); };
  ALG.problem = (r) => { const n = 2 + Math.floor(r() * 6); return Array.from({ length: n }, () => 1 + Math.floor(r() * 9)); };
  /** s 단계만 생각한다: 앞에서부터 s번 더하고, 남은 수는 하나에 5씩으로 어림한다 */
  ALG.solve = (nums, s) => {
    const n = nums.length, steps = Math.min(s, n - 1), lines = [];
    let acc = nums[0];
    for (let i = 1; i <= steps; i++) { lines.push({ t: `${acc} + ${nums[i]} = ${acc + nums[i]}` }); acc += nums[i]; }
    const m = n - 1 - steps;
    let ans = acc;
    if (m > 0) { ans = acc + 5 * m; lines.push({ t: `나머지 ${m}개는 어림잡아 +${5 * m}`, gs: 1 }); }
    if (s === 0 && m > 0) lines.length = 0;
    const truth = nums.reduce((a, b) => a + b, 0);
    return { lines, ans, truth, ok: ans === truth, steps };
  };
  ALG.THETA0 = [1.2, 0.9, 0.6, 0.3, 0, -0.3, -0.6, -0.9, -1.2];
  ALG.makeRL = (seed, lr = 0.2) => {
    const r = ALG.rng(seed), M = { th: ALG.THETA0.slice(), b: 0, n: 0, hist: [], acc: [] };
    M.pi = () => ALG.softmax(M.th);
    M.mean = () => M.pi().reduce((a, p, k) => a + p * k, 0);
    M.rate = (k = 30) => { const h = M.hist.slice(-k); return h.length ? h.reduce((a, b) => a + b, 0) / h.length : 0; };
    M.play = () => {
      // 10%는 아무 단계나 골라 본다(탐색) — 한 가지 습관에 너무 일찍 굳지 않게
      const pi = M.pi(), nums = ALG.problem(r), q = pi.map((p) => (1 - ALG.EPS) * p + ALG.EPS / ALG.K);
      let u = r(), s = 0; while (s < ALG.K - 1 && u > q[s]) { u -= q[s]; s++; }
      const res = ALG.solve(nums, s), rw = res.ok ? 1 : -1, adv = rw - M.b;
      for (let k = 0; k < ALG.K; k++) M.th[k] += lr * adv * ((k === s ? 1 : 0) - pi[k]);
      M.b += 0.05 * (rw - M.b);
      M.n++; M.hist.push(res.ok ? 1 : 0); M.acc.push(M.rate());
      return { nums, s, rw, ...res };
    };
    return M;
  };

  /* 12 전문가 혼합 — 지식 조각과 전문가 배치는 시연용 예시 */
  ALG.PIECES = ['어휘', '문법', '덧셈', '방정식', '도형', '코드', '디버깅', '역사', '지리', '화학', '생물', '법률'];
  ALG.COARSE = [
    { n: '전문가 A', p: ['어휘', '문법', '덧셈', '방정식', '도형', '코드'] },
    { n: '전문가 B', p: ['어휘', '문법', '코드', '디버깅', '덧셈', '방정식'] },
    { n: '전문가 C', p: ['어휘', '문법', '역사', '지리', '법률', '생물'] },
    { n: '전문가 D', p: ['어휘', '문법', '화학', '생물', '지리', '도형'] },
  ];
  ALG.FINE = ALG.PIECES.map((p, i) => ({ n: '전문가 ' + (i + 1), p: [p] }));
  ALG.TOKENS = [
    { t: '이차방정식', need: ['방정식', '어휘'] },
    { t: 'for 반복문', need: ['코드', '디버깅'] },
    { t: '임진왜란', need: ['역사', '어휘'] },
    { t: '광합성', need: ['생물', '화학'] },
    { t: '조약', need: ['법률', '역사'] },
    { t: '삼각형 넓이', need: ['도형', '덧셈'] },
    { t: '화학 실험 코드', need: ['화학', '코드'] },
  ];
  /** 필요한 조각을 모두 가진 전문가를 적게 고른다(탐욕적 덮기) */
  ALG.route = (experts, need) => {
    const left = new Set(need), pick = [];
    while (left.size) {
      let best = -1, bc = 0;
      experts.forEach((e, i) => { if (pick.includes(i)) return; const c = e.p.filter((p) => left.has(p)).length; if (c > bc) { bc = c; best = i; } });
      if (best < 0) break;
      pick.push(best); experts[best].p.forEach((p) => left.delete(p));
    }
    const on = pick.reduce((a, i) => a + experts[i].p.length, 0);
    return { pick, on, need: need.length, idle: on - need.length };
  };
  ALG.stored = (experts) => { const all = experts.flatMap((e) => e.p); return { tot: all.length, dup: all.length - new Set(all).size }; };

  /* 13 부동소수점 — 지수 E비트, 가수 M비트(부호 1비트). 반올림은 짝수 쪽으로 */
  ALG.FMT = { f16: { E: 5, M: 10, max: 65504 }, e4m3: { E: 4, M: 3, max: 448 } };
  const rne = (v) => { const f = Math.floor(v), d = v - f; return d > 0.5 ? f + 1 : d < 0.5 ? f : (f % 2 ? f + 1 : f); };
  ALG.decode = (bits, F) => {
    const { E, M } = F, bias = (1 << (E - 1)) - 1;
    const s = bits[0] ? -1 : 1;
    const e = bits.slice(1, 1 + E).reduce((a, b) => a * 2 + b, 0), m = bits.slice(1 + E).reduce((a, b) => a * 2 + b, 0);
    const emax = (1 << E) - 1;
    if (F === ALG.FMT.e4m3) { if (e === emax && m === (1 << M) - 1) return NaN; }
    else if (e === emax) return m ? NaN : s * Infinity;
    if (e === 0) return s * m * Math.pow(2, 1 - bias - M);
    return s * (1 + m / (1 << M)) * Math.pow(2, e - bias);
  };
  ALG.encode = (x, F) => {
    const { E, M, max } = F, bias = (1 << (E - 1)) - 1;
    const sign = x < 0 || Object.is(x, -0) ? 1 : 0;
    let a = Math.min(Math.abs(x), max), e, m;
    if (a === 0) { e = 0; m = 0; }
    else {
      let k = Math.floor(Math.log2(a));
      if (Math.pow(2, k) > a) k--; else if (Math.pow(2, k + 1) <= a) k++;
      if (k < 1 - bias) { // 아주 작은 수(비정규)
        m = rne(a / Math.pow(2, 1 - bias - M)); e = 0;
        if (m >= 1 << M) { m = 0; e = 1; }
      } else {
        m = rne((a / Math.pow(2, k) - 1) * (1 << M)); e = k + bias;
        if (m >= 1 << M) { m = 0; e++; }
      }
    }
    const bits = [sign];
    for (let i = E - 1; i >= 0; i--) bits.push((e >> i) & 1);
    for (let i = M - 1; i >= 0; i--) bits.push((m >> i) & 1);
    let v = ALG.decode(bits, F);
    if (!isFinite(v) || Math.abs(v) > max) { return ALG.encode(sign ? -max : max, F); }
    return { bits, v };
  };

  /* 14 같은 예산 — 학습 비용이 '켜지는 파라미터 수 × 비트 수'에 비례한다고 가정한 단순 계산 */
  ALG.TOTAL = 6710; ALG.ACTIVE = 370; // 억 개
  ALG.mult = (moe, fp8) => (ALG.TOTAL * 16) / ((moe ? ALG.ACTIVE : ALG.TOTAL) * (fp8 ? 8 : 16));

  /* 08 넓이 = 규모 × 효율 (개념도) */
  ALG.AREA = { W: 700, H: 120, maxW: 860, maxH: 520, minW: 60, minH: 40, wall: 230 };
  ALG.pct = (w, h) => (w * h) / (ALG.AREA.W * ALG.AREA.H) * 100;

  D.ch33 = ALG;
  if (typeof window === 'undefined' || !document.querySelector) return;

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el, c) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 0% 100%)', duration: 1.4, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.12, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.8 }), 0.4);
      pen(tl, $('.cv-ring path', el), 2.2, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.6)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.4)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.9);
      tap(tl, $('.cv-note', el), 3.3);
      return [tl];
    },
    live(el) {
      const svg = $('.cv-wind', el), img = $('.cv-print img', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1.2, ease: 'power3' });
      let last = 0, px = D.pointer.x, py = D.pointer.y, idle = performance.now(), push = 0;
      const gust = (x, y, len, red) => {
        const w = len, a = 10 + Math.random() * 12;
        const p = S(svg, 'path', { class: 'cv-w' + (red ? ' r' : ''), pathLength: 1, d: `M${x} ${y}c${w * 0.3} ${-a} ${w * 0.55} ${a} ${w} 0s${w * 0.25} ${-a * 1.6} ${w * 0.1} ${-a * 2.2}` });
        gsap.timeline({ onComplete: () => p.remove() })
          .to(p, { strokeDashoffset: 0, duration: 0.55, ease: 'power2.out' })
          .to(p, { strokeDashoffset: -1, duration: 0.6, ease: 'power2.in' }, 0.5)
          .to(p, { x: 60, duration: 1.1, ease: 'none' }, 0);
      };
      const tick = () => {
        const now = performance.now(), x = D.pointer.x, y = D.pointer.y, dx = x - px;
        px = x; py = y;
        if (now - D.pointer.moved < 60 && now - last > 80 && x > 900 && y > 260 && y < 940) {
          last = now; idle = now; gust(x - 40, y + (Math.random() - 0.5) * 40, 110 + Math.random() * 90, Math.random() < 0.2);
          push = clamp(push + Math.max(0, dx) * 0.04, 0, 22);
        }
        push *= 0.97; qx(push - (D.pointer.x - 960) * 0.012);
        if (now - idle > 2600) { idle = now; for (let k = 0; k < 3; k++) gust(940 + Math.random() * 120, 520 + k * 60 + Math.random() * 30, 150 + Math.random() * 80, k === 1); }
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); $$('.cv-w', svg).forEach((p) => { gsap.killTweensOf(p); p.remove(); }); };
    },
  });

  /* ═════════ 02 하루 만에 ═════════ */
  D.define('shock', {
    build(el) {
      const grid = $('.sk-grid', el);
      grid.innerHTML = Array.from({ length: 100 }, (_, i) => `<span class="sk-c${i < 17 ? ' g' : ''}"><i></i></span>`).join('');
      const cells = $$('.sk-c i', grid), gone = cells.slice(0, 17), keep = cells.slice(17);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sk-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(cells, { scale: 0, opacity: 0, duration: 0.3, ease: 'back.out(2.4)', stagger: { each: 0.008, from: 'end' } }, 0.3)
        .from($('.sk-ill', el), { y: 60, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.5)
        .add(D.count($('.sk-pct b', el), 0, 17, 1.1, (v) => String(Math.round(v)), 'power2.out'), 0.9)
        .from($('.sk-pct', el), { opacity: 0, duration: 0.3 }, 0.9)
        .from($('.sk-pl', el), { x: -30, opacity: 0, duration: 0.4 }, 1.6)
        .to(gone, { y: (i) => -60 - (i % 5) * 24, x: (i) => (i % 3 - 1) * 30, rotation: (i) => (i % 2 ? 25 : -30), opacity: 0, duration: 1.1, ease: 'power2.in', stagger: { each: 0.05, from: 'random' } }, 1.7)
        .from($('.sk-gone', el), { y: 30, opacity: 0, duration: 0.5 }, 2.0)
        .add(D.count($('.sk-gone b', el), 0, 5890, 1.4), 2.0)
        .from($('.sk-gone i', el), { scale: 2, opacity: 0, duration: 0.35, ease: 'back.out(2)' }, 3.3)
        .from($('.sk-key', el), { opacity: 0, duration: 0.4 }, 2.4);
      void keep;
      const s1 = D.tl(); tap(s1, $('.sk-rec', el), 0, { rotation: 5 }); hl(s1, $('.sk-rec .hl', el), 0.4);
      s1.from($('.sk-hand', el), { opacity: 0, y: 16, duration: 0.5 }, 0.6);
      return [tl, s1];
    },
  });

  /* ═════════ 03 150명과 3,500명 ═════════ */
  D.define('small', {
    build(el, c) {
      const cv = $('.sm-cv', el), cv2 = $('.sm-cv2', el), g = cv.getContext('2d'), g2 = cv2.getContext('2d'), msg = $('.sm-msg', el);
      cv.width = 1000; cv.height = 350; cv2.width = 150; cv2.height = 100;
      const SP = 10, R = 3.3;
      c.n = 3500; c.n2 = 150; c.hi = -1;
      c.draw = () => {
        const ink = D.color('ink'), red = D.color('red'), soft = D.rgba('ink', 0.42);
        const [s0, len] = c.hi >= 0 ? ALG.group(c.hi) : [-1, 0];
        g.clearRect(0, 0, 1000, 350);
        for (let i = 0; i < c.n; i++) {
          const x = (i % 100) * SP + 5, y = Math.floor(i / 100) * SP + 5, on = i >= s0 && i < s0 + len;
          g.fillStyle = on ? red : soft; g.beginPath(); g.arc(x, y, on ? R + 0.9 : R, 0, 7); g.fill();
        }
        g2.clearRect(0, 0, 150, 100);
        for (let i = 0; i < c.n2; i++) {
          const x = (i % 15) * SP + 5, y = Math.floor(i / 15) * SP + 5;
          g2.fillStyle = i === c.hi ? ink : red; g2.beginPath(); g2.arc(x, y, i === c.hi ? R + 1.3 : R, 0, 7); g2.fill();
        }
      };
      c.pick = (i, user) => {
        c.hi = i; c.draw();
        if (i < 0) { msg.innerHTML = '딥씨크 쪽 점(한 사람) 위에 마우스를 올려 보세요.'; return; }
        const [, len] = ALG.group(i);
        msg.innerHTML = `딥씨크의 <b>${i + 1}번째</b> 사람 한 명이, 오픈AI의 <b>${len}명</b>(주황 점) 몫을 맡는 셈입니다.`;
        if (user) c.touched = performance.now();
      };
      cv2.addEventListener('pointermove', (e) => {
        const r = cv2.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 150, y = ((e.clientY - r.top) / r.height) * 100;
        const i = clamp(Math.floor(y / SP), 0, 9) * 15 + clamp(Math.floor(x / SP), 0, 14);
        if (i !== c.hi) { c.pick(i, true); D.sfx('tick'); }
      });
      const o = { n: 0, n2: 0 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sm-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.sm-facts p', el), { x: 60, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.3)
        .from($$('.sm-lb', el), { y: 20, opacity: 0, stagger: 0.1, duration: 0.4 }, 0.6)
        .fromTo(o, { n: 0 }, { n: 3500, duration: 1.6, ease: 'power1.inOut', onUpdate() { c.n = Math.round(o.n); c.draw(); } }, 0.7)
        .fromTo(o, { n2: 0 }, { n2: 150, duration: 0.5, ease: 'none', onUpdate() { c.n2 = Math.round(o.n2); c.draw(); } }, 2.3)
        .from($('.sm-read', el), { scale: 0.5, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 2.8)
        .add(D.count($('.sm-read b', el), 1, 23, 0.8, (v) => String(Math.round(v)), 'power2.out'), 2.8)
        .from([msg, $('.sm-src', el)], { opacity: 0, duration: 0.4 }, 3.2);
      const s1 = D.tl(); tap(s1, $('.sm-shock', el), 0, { rotation: -5 }); hl(s1, $('.sm-shock .hl', el), 0.4);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.hi = -1; c.touched = 0; if (atEnd) { c.n = 3500; c.n2 = 150; } c.pick(-1); },
    live(el, c) {
      let k = 0;
      const id = setInterval(() => {
        if (performance.now() - (c.touched || 0) < 4000 || c.n2 < 150) return;
        c.pick((k = (k + 37) % 150), false);
      }, 1500);
      return () => clearInterval(id);
    },
  });

  /* ═════════ 04 보상만으로 생각을 ═════════ */
  D.define('rl', {
    build(el, c) {
      const svg = $('.rl-bars', el), q = $('.rl-q', el), th = $('.rl-think', el), ans = $('.rl-ans', el);
      const BX = 26, BW = 46, GAP = 22, BY = 250, BH = 210;
      S(svg, 'line', { class: 'rb-ax', x1: 0, y1: BY, x2: 620, y2: BY });
      c.bars = Array.from({ length: ALG.K }, (_, k) => {
        const x = BX + k * (BW + GAP);
        S(svg, 'text', { class: 'rb-k', x: x + BW / 2, y: BY + 30, 'text-anchor': 'middle' }).textContent = k;
        return { r: S(svg, 'rect', { class: 'rb-b', x, y: BY, width: BW, height: 0 }), t: S(svg, 'text', { class: 'rb-p', x: x + BW / 2, y: BY - 8, 'text-anchor': 'middle' }), x };
      });
      S(svg, 'text', { class: 'rb-t', x: 0, y: BY + 56 }).textContent = '← 곧장 답한다';
      S(svg, 'text', { class: 'rb-t', x: 620, y: BY + 56, 'text-anchor': 'end' }).textContent = '여러 단계를 밟는다 →';
      const ln = $('.rl-chart .ln', el);
      c.paint = (cur = -1, dur = 0.35) => {
        const pi = c.M.pi();
        c.bars.forEach((b, k) => {
          const h = Math.max(1, pi[k] * BH * 2.2);
          gsap.to(b.r, { attr: { y: BY - Math.min(h, BH), height: Math.min(h, BH) }, duration: dur, ease: 'power2.out' });
          gsap.to(b.t, { attr: { y: BY - Math.min(h, BH) - 8 }, duration: dur, ease: 'power2.out' });
          b.t.textContent = Math.round(pi[k] * 100) + '%';
          b.r.classList.toggle('cur', k === cur);
        });
        $('.rl-n b', el).textContent = c.M.n;
        $('.rl-avg b', el).textContent = c.M.mean().toFixed(1);
        const A = c.M.acc, N = Math.max(200, A.length);
        ln.setAttribute('d', A.length ? A.map((v, i) => `${i ? 'L' : 'M'}${(54 + (i / N) * 320).toFixed(1)} ${(130 - v * 120).toFixed(1)}`).join('') : '');
      };
      c.show = (p, anim) => {
        q.textContent = p.nums.join(' + ') + ' = ?';
        const lines = p.lines.length ? p.lines : [{ t: '(생각 없이 곧장 어림)', gs: 2 }];
        th.innerHTML = `<li class="none">생각 단계 ${p.s}개를 골랐다</li>` + lines.map((l) => `<li class="${l.gs === 1 ? 'gs' : l.gs === 2 ? 'none' : ''}">${l.t}</li>`).join('');
        ans.className = 'rl-ans ' + (p.ok ? 'ok' : 'bad');
        ans.innerHTML = `<span class="mk">${p.ok ? '○' : '×'}</span><span>답 <b class="mono">${p.ans}</b> · 정답 ${p.truth}</span><span class="rw">${p.ok ? '보상 +1' : '패널티 −1'}</span>`;
        if (anim) {
          c.tw = gsap.timeline()
            .from($$('li', th), { x: -20, opacity: 0, stagger: 0.16, duration: 0.25 })
            .from(ans, { opacity: 0, y: 10, duration: 0.3 }, '>-0.05');
        }
      };
      c.reset = () => {
        if (c.tw) c.tw.kill(); if (c.run) c.run.kill(); c.busy = false;
        c.M = ALG.makeRL(33);
        q.textContent = '? + ? + … = ?'; th.innerHTML = '<li class="none">아직 한 문제도 풀지 않았습니다</li>'; ans.className = 'rl-ans'; ans.innerHTML = '';
        c.paint(-1, 0.01);
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const a = b.dataset.act;
        if (a === 'reset') { c.reset(); D.sfx('flip'); return; }
        if (c.busy) return;
        if (a === 'one') { if (c.tw) c.tw.kill(); const p = c.M.play(); c.show(p, true); c.paint(p.s); D.sfx(p.ok ? 'lamp' : 'key'); }
        else if (a === 'many') {
          c.busy = true; let k = 0;
          const step = () => {
            let p; for (let j = 0; j < 4 && k < 100; j++, k++) p = c.M.play();
            c.show(p, false); c.paint(p.s, 0.12); D.sfx('tick');
            if (k < 100) c.run = gsap.delayedCall(0.05, step); else { c.busy = false; D.sfx('bell'); }
          };
          step();
        }
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.rl-def', el), { opacity: 0, y: 20, duration: 0.5 }, 0.4)
        .from($('.rl-pad', el), { y: 40, opacity: 0, duration: 0.6 }, 0.6)
        .from($('.rl-pol', el), { x: 60, opacity: 0, duration: 0.6 }, 0.7)
        .from($('.rl-side', el), { x: 60, opacity: 0, duration: 0.6 }, 0.85)
        .from($('.rl-btns', el), { y: 20, opacity: 0, duration: 0.4 }, 1.0)
        .from($('.rl-ill', el), { y: 50, rotation: 4, opacity: 0, duration: 0.8 }, 1.0)
        .from($('.rl-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.5)
        .from($('.rl-src', el), { opacity: 0, duration: 0.5 }, 1.4);
      hl(tl, $('.rl-def .hl', el), 0.9);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.run) c.run.kill(); if (c.tw) c.tw.kill(); c.busy = false; },
  });

  /* ═════════ 05 성적표와 가격표 ═════════ */
  D.define('price', {
    build(el, c) {
      const race = $('.pr-race', el), coins = $('.pr-coins', el), msg = $('.pr-msg', el);
      coins.innerHTML = Array.from({ length: 20 }, (_, i) => `<i class="pr-co" style="left:${50 + (i % 5) * 76}px;top:${14 + Math.floor(i / 5) * 52}px"></i>`).join('');
      $$('.pr-q', el).forEach((q) => { q.innerHTML = Array.from({ length: 20 }, () => '<span class="pr-s"><i></i></span>').join(''); });
      const slots = $$('.pr-q', el).map((q) => $$('.pr-s i', q)), cnts = $$('.pr-cnt b', el), cos = $$('.pr-co', el);
      const pos = (n) => { const r = n.getBoundingClientRect(), R = race.getBoundingClientRect(); return [(r.left - R.left) / D.scale + r.width / D.scale / 2, (r.top - R.top) / D.scale + r.height / D.scale / 2]; };
      c.reset = () => {
        if (c.tl) c.tl.kill(); c.busy = false;
        $$('.pr-fly', race).forEach((f) => f.remove());
        gsap.set(slots.flat(), { opacity: 0, scale: 1 }); gsap.set(cos, { opacity: 1 });
        cnts.forEach((b) => { b.textContent = '0'; });
        msg.innerHTML = '같은 동전 20개로, 질문을 몇 번 할 수 있을까요?';
      };
      c.spend = () => {
        if (c.busy) return;
        c.reset(); c.busy = true;
        const T = gsap.timeline({ onComplete() { c.busy = false; } }); c.tl = T;
        const L = pos(slots[0][0].parentNode);
        cos.forEach((co, i) => {
          const [x, y] = pos(co);
          for (const side of [0, 1]) {
            const f = document.createElement('i'); f.className = 'pr-fly'; race.appendChild(f);
            gsap.set(f, { left: x - 22, top: y - 22 });
            const [tx, ty] = side ? pos(slots[1][i].parentNode) : L;
            T.to(f, { left: tx - 22, top: ty - 22, duration: 0.5, ease: 'power2.inOut' }, 0.2 + i * 0.09)
              .to(f, { scale: 0.3, opacity: 0, duration: 0.15 }, 0.7 + i * 0.09);
            if (side) T.to(slots[1][i], { opacity: 1, duration: 0.15, onStart() { cnts[1].textContent = i + 1; D.sfx('tick'); } }, 0.72 + i * 0.09);
          }
          T.to(co, { opacity: 0.15, duration: 0.2 }, 0.2 + i * 0.09);
        });
        T.to(slots[0][0], { opacity: 1, duration: 0.2, onStart() { cnts[0].textContent = '1'; D.sfx('lamp'); } }, 0.72 + 19 * 0.09)
          .call(() => { msg.innerHTML = '같은 돈으로 <b>1번</b>과 <b>20번</b>. 95% 저렴하다는 건 이런 뜻입니다.'; D.sfx('bell'); }, null, 2.7);
      };
      el.addEventListener('click', (e) => { if (e.target.closest('[data-act=spend]')) c.spend(); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $$('.pc', el), 0.4, { stagger: 0.18 });
      hl(tl, $$('.pc .hl', el), 0.9, { stagger: 0.2 });
      tl.from($$('.pr-lane, .pr-purse', el), { y: 40, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.8)
        .from([msg, $('.pr-src', el)], { opacity: 0, duration: 0.4 }, 1.3);
      const s1 = D.tl(); tap(s1, $('.pr-big', el), 0, { rotation: -4 });
      s1.from($('.pr-560', el), { scale: 1.6, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 0.35);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.tl) c.tl.kill(); c.busy = false; },
  });

  /* ═════════ 06 560만 달러의 진실 ═════════ */
  D.define('truth', {
    build(el, c) {
      const HID = ['아키텍처에 대한 이전 연구', '알고리즘에 대한 이전 연구', '데이터에 대한 이전 연구', '반복 실험 비용'];
      const box = $('.tr-hid', el), cnt = $('.tr-peel b', el);
      box.innerHTML = HID.map((t) => `<p class="tr-row"><span>${t}</span><i></i><b>제외</b><u class="tr-tape" role="button" aria-label="테이프 벗기기"></u></p>`).join('');
      const tapes = $$('.tr-tape', box);
      c.peels = [];
      c.reset = () => { c.n = 0; cnt.textContent = '0'; c.peels.forEach((p) => p.kill()); c.peels = []; tapes.forEach((t) => { t.dataset.off = ''; gsap.set(t, { x: 0, y: 0, rotation: 0, opacity: 1, pointerEvents: 'auto' }); }); };
      tapes.forEach((t, i) => t.addEventListener('click', () => {
        if (t.dataset.off) return; t.dataset.off = '1';
        c.peels.push(gsap.to(t, { x: 120 + i * 20, y: -50, rotation: i % 2 ? 14 : -12, opacity: 0, duration: 0.6, ease: 'power2.in', pointerEvents: 'none' }));
        c.n++; cnt.textContent = c.n; D.sfx('flip');
        if (c.n === 4) { gsap.fromTo($('.tr-sum b', el), { scale: 1.8 }, { scale: 1, duration: 0.6, ease: 'back.out(3)' }); D.sfx('bell'); }
      }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.tr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.tr-rc', el), { y: 80, rotation: -5, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.3)
        .from(tapes, { scaleX: 0, transformOrigin: '0 50%', duration: 0.35, stagger: 0.1, ease: 'power2.out' }, 0.9)
        .from($('.tr-ill', el), { opacity: 0, y: 40, duration: 0.9 }, 0.5)
        .from([$('.tr-h1', el), $('.tr-h2', el)], { opacity: 0, y: 12, stagger: 0.3, duration: 0.5 }, 1.3);
      tap(tl, $('.tr-q', el), 1.6, { rotation: 4 });
      tl.from($('.tr-src', el), { opacity: 0, duration: 0.4 }, 1.8);
      const s1 = D.tl(); tap(s1, $('.tr-vs', el), 0, { rotation: -3 });
      s1.from($$('.tr-bars i', el), { scaleX: 0, duration: 0.8, stagger: 0.25, ease: 'power2.out' }, 0.3);
      hl(s1, $('.tr-vs .hl', el), 0.9);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 07 줄지어 내린 가격 ═════════ */
  const DOM = [
    { n: '딥씨크', c: '<b class="r">95% 저렴</b>API 비용이 오픈AI보다 95% 저렴' },
    { n: '오픈AI', c: '<b>무료 공개</b>다음 날, o3-mini와 같은 일부 서비스를' },
    { n: '바이트댄스', c: '<b>가격 인하</b>자사의 AI API 가격을 낮추다' },
    { n: '텐센트', c: '<b>가격 인하</b>줄지어 AI API 가격을 낮추다' },
    { n: '알리바바', c: '<b>가격 인하</b>줄지어 AI API 가격을 낮추다' },
  ];
  D.define('domino', {
    build(el, c) {
      const row = $('.dm-row', el), law = $('.dm-law', el), msg = $('.dm-msg', el);
      const PITCH = 240, ANG = 25;
      row.innerHTML = DOM.map((d, i) => `<div class="dm-d${i ? '' : ' first'}" style="left:${i * PITCH}px"><i></i><b>${d.n}</b><i></i></div><p class="dm-cap" style="left:${i * PITCH - 60}px">${d.c}</p>`).join('');
      const ds = $$('.dm-d', row), caps = $$('.dm-cap', row), qp = $$('.dm-q path', law);
      c.reset = () => {
        if (c.T) c.T.kill(); c.done = false;
        gsap.set(ds, { rotation: 0 }); gsap.set(caps, { opacity: 0, y: 0 }); gsap.set(law, { rotation: 0, x: 0 }); gsap.set(qp, { strokeDashoffset: 1.02 });
        msg.textContent = '';
      };
      c.push = () => {
        if (c.done) return; c.done = true;
        const T = gsap.timeline(); c.T = T;
        ds.forEach((d, i) => {
          const at = i * 0.32;
          T.to(d, { rotation: ANG, duration: 0.42, ease: 'power2.in', onComplete() { D.sfx('thud'); } }, at)
            .to(caps[i], { opacity: 1, y: -6, duration: 0.35 }, at + 0.35);
        });
        const end = ds.length * 0.32 + 0.1;
        T.to(law, { rotation: 4, x: 14, duration: 0.18, ease: 'power2.out' }, end)
          .to(law, { rotation: -2.5, duration: 0.22, ease: 'sine.inOut' }, end + 0.18)
          .to(law, { rotation: 1.5, duration: 0.25, ease: 'sine.inOut' }, end + 0.4)
          .to(law, { rotation: 2.5, duration: 0.3, ease: 'sine.out' }, end + 0.65)
          .to(qp, { strokeDashoffset: 0, duration: 0.5, stagger: 0.3, ease: 'power2.out' }, end + 0.4)
          .call(() => { D.typed(msg, { text: 'GPU를 더 많이 가진 쪽이 이긴다는 공식이 흔들리는 순간이었습니다.', dur: 1.4 }).play(); }, null, end + 0.6);
      };
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-act=reset]')) { c.reset(); D.sfx('flip'); return; }
        if (e.target.closest('[data-act=push]') || e.target.closest('.dm-d')) c.push();
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.dm-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(ds, { y: -400, opacity: 0, duration: 0.6, ease: 'bounce.out', stagger: 0.1 }, 0.3)
        .from(law, { x: 200, opacity: 0, duration: 0.7, ease: 'power3.out' }, 0.8)
        .from([$('.dm-hand', el), $('.dm-ctl', el), $('.dm-src', el)], { opacity: 0, y: 14, stagger: 0.12, duration: 0.45 }, 1.2);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.T) c.T.kill(); },
  });

  /* ═════════ 08 막을수록 영리하게 ═════════ */
  D.define('area', {
    build(el, c) {
      const svg = $('.ar-svg', el), A = ALG.AREA, OX = 90, OY = 570;
      S(svg, 'path', { class: 'a-ax', d: `M${OX} 30V${OY}H${OX + A.maxW + 30}` });
      S(svg, 'text', { class: 'a-lb', x: OX + A.maxW + 30, y: OY + 40, 'text-anchor': 'end' }).textContent = '하드웨어의 규모 (GPU) →';
      const ty = S(svg, 'text', { class: 'a-lb', x: 0, y: 0, transform: `translate(${OX - 26} ${OY}) rotate(-90)` }); ty.textContent = '알고리즘의 효율 →';
      let hp = ''; for (let w = 162; w <= A.maxW; w += 8) hp += `${hp ? 'L' : 'M'}${OX + w} ${OY - (A.W * A.H) / w}`;
      S(svg, 'path', { class: 'a-hyp', d: hp });
      S(svg, 'text', { class: 'a-hypt', x: OX + 200, y: OY - 400 }).textContent = '기준과 같은 성능이 되는 선';
      S(svg, 'rect', { class: 'a-ref', x: OX, y: OY - A.H, width: A.W, height: A.H });
      S(svg, 'text', { class: 'a-reft', x: OX + A.W + 10, y: OY - A.H - 12 }).textContent = '기준: GPU를 많이 쌓는 길';
      c.me = S(svg, 'rect', { class: 'a-me', x: OX, y: OY - A.H, width: A.W, height: A.H });
      c.met = S(svg, 'text', { class: 'a-met', x: OX + 20, y: OY - 20 }); c.met.textContent = '성능 = 넓이';
      const wall = S(svg, 'g', { class: 'a-wallg', opacity: 0 });
      S(wall, 'line', { class: 'a-wall', x1: OX + A.wall, y1: 40, x2: OX + A.wall, y2: OY });
      for (let y = 60; y < OY; y += 34) S(wall, 'line', { class: 'a-wh', x1: OX + A.wall, y1: y, x2: OX + A.wall + 22, y2: y + 18 });
      S(wall, 'text', { class: 'a-wt', x: OX + A.wall + 30, y: 70 }).textContent = '수출 제재';
      c.wallG = wall;
      const h = S(svg, 'circle', { class: 'a-h', r: 20, cx: OX + A.W, cy: OY - A.H });
      c.set = (w, hh) => {
        const maxW = c.wall ? A.wall : A.maxW;
        c.w = clamp(w, A.minW, maxW); c.h = clamp(hh, A.minH, A.maxH);
        c.me.setAttribute('width', c.w); c.me.setAttribute('y', OY - c.h); c.me.setAttribute('height', c.h);
        h.setAttribute('cx', OX + c.w); h.setAttribute('cy', OY - c.h);
        const p = ALG.pct(c.w, c.h);
        $('.ar-read b', el).textContent = Math.round(p);
        $('.ar-msg', el).innerHTML = c.wall
          ? (p >= 95 ? '<span class="hl">더 적은 자원으로, 비슷한 성능</span> — 효율이 규모를 이긴 셈입니다.' : '제재로 규모가 막혔습니다. 모서리를 <b>위로</b> 끌어 효율을 올려 보세요.')
          : (c.h > A.H * 1.6 && p >= 95 ? '규모가 작아도 효율이 높으면 넓이(성능)는 같아집니다.' : 'GPU를 더 쌓으면 넓이가 커집니다 — 실리콘밸리의 오랜 공식입니다.');
      };
      let drag = false;
      const at = (e) => { const p = D.toStage(e); c.set(p.x - 100 - OX, OY - (p.y - 330)); }; // .ar 의 무대 위치(100, 330)
      h.addEventListener('pointerdown', (e) => { drag = true; h.setPointerCapture(e.pointerId); D.sfx('tick'); });
      h.addEventListener('pointermove', (e) => { if (drag) at(e); });
      h.addEventListener('pointerup', () => { drag = false; });
      h.addEventListener('pointercancel', () => { drag = false; });
      c.reset = () => { c.wall = false; if (c.tw) c.tw.kill(); gsap.set(wall, { opacity: 0, x: 0 }); c.set(A.W, A.H); };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'reset') { c.reset(); D.sfx('flip'); return; }
        if (c.wall) return;
        c.wall = true; D.sfx('thud');
        const o = { w: c.w };
        c.tw = gsap.timeline()
          .fromTo(wall, { opacity: 1, x: A.maxW - A.wall }, { x: 0, duration: 0.9, ease: 'power2.inOut' })
          .to(o, { w: Math.min(c.w, A.wall), duration: 0.9, ease: 'power2.inOut', onUpdate() { const sw = c.wall; c.wall = false; c.set(o.w, c.h); c.wall = sw; } }, 0)
          .call(() => c.set(c.w, c.h));
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ar-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(svg, { opacity: 0, duration: 0.6 }, 0.4)
        .from(c.me, { attr: { height: 0, y: OY }, duration: 0.8, ease: 'power3.out' }, 0.7)
        .from(h, { attr: { r: 0 }, duration: 0.4, ease: 'back.out(3)' }, 1.3)
        .from($('.ar-side', el), { x: 60, opacity: 0, duration: 0.6 }, 0.6)
        .from([$('.ar-hand', el), $('.ar-src', el)], { opacity: 0, y: 12, duration: 0.5 }, 1.5);
      hl(tl, $('.ar-note .hl', el), 1.3);
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 09 량원평 ═════════ */
  D.define('liang', {
    build(el) {
      const svg = $('.lg-rule', el), X = (y) => 40 + y * 88, Y = 120;
      const defs = S(svg, 'defs'), pat = S(defs, 'pattern', { id: 'lrh', width: 12, height: 12, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
      S(pat, 'line', { class: 'lr-hp', x1: 0, y1: 0, x2: 0, y2: 12 });
      const band = S(svg, 'rect', { class: 'lr-band', x: X(1), y: Y - 34, width: X(2) - X(1), height: 34 });
      const hatch = S(svg, 'rect', { class: 'lr-hatch', x: X(8), y: Y - 34, width: X(10.5) - X(8), height: 34 });
      const ax = S(svg, 'path', { class: 'lr-ax', d: `M${X(0)} ${Y}H${X(10.5)}`, pathLength: 1 });
      const tk = S(svg, 'g');
      for (let k = 0; k <= 10; k++) { S(tk, 'line', { class: 'lr-tk', x1: X(k), y1: Y, x2: X(k), y2: Y + 12 }); S(tk, 'text', { class: 'lr-n', x: X(k), y: Y + 38, 'text-anchor': 'middle' }).textContent = k === 10 ? '10+' : k; }
      S(tk, 'text', { class: 'lr-n', x: X(10.5) + 10, y: Y + 38 }).textContent = '년';
      const t1 = S(svg, 'text', { class: 'lr-bl', x: X(1), y: Y - 70 }); t1.textContent = '선호';
      const t1s = S(svg, 'text', { class: 'lr-bs', x: X(1), y: Y - 46 }); t1s.textContent = '경력 1~2년의 신진 연구자';
      const t2 = S(svg, 'text', { class: 'lr-bl', x: X(10.5), y: Y - 70, 'text-anchor': 'end' }); t2.textContent = '거의 채용하지 않는다';
      const t2s = S(svg, 'text', { class: 'lr-bs', x: X(10.5), y: Y - 46, 'text-anchor': 'end' }); t2s.textContent = '8년 이상 경력자';
      const tl = D.tl(); kick(tl, el);
      tl.from($('.lg-por', el), { opacity: 0, x: -60, duration: 0.9, ease: 'power3.out' }, 0.1)
        .from($('.lg-name', el), { y: 40, opacity: 0, duration: 0.6 }, 0.5)
        .from($('.lg-en', el), { opacity: 0, duration: 0.4 }, 0.8);
      tap(tl, $('.lg-cen', el), 1.0, { rotation: 3 }); hl(tl, $('.lg-cen .hl', el), 1.4);
      tl.from($('.lg-h', el), { opacity: 0, y: 20, duration: 0.5 }, 1.8);
      pen(tl, ax, 2.0, { duration: 0.7 });
      tl.from(tk, { opacity: 0, duration: 0.4 }, 2.3)
        .from(band, { attr: { width: 0 }, duration: 0.5 }, 2.6).from(hatch, { attr: { width: 0 }, duration: 0.5 }, 2.8)
        .from([t1, t1s, t2, t2s], { opacity: 0, y: 10, stagger: 0.1, duration: 0.35 }, 2.9);
      const s2 = D.tl();
      s2.from($('.lg-q', el), { opacity: 0, y: 30, duration: 0.7 }, 0)
        .from($('.lg-ill', el), { opacity: 0, x: 60, duration: 0.8, ease: 'power3.out' }, 0.3);
      return [tl, s2];
    },
  });

  /* ═════════ 10 스푸트니크 쇼크 ═════════ */
  D.define('sputnik', {
    build(el, c) {
      const links = $('.sp-links', el), orb = $('.sp-orbit', el);
      const SX = 700, SY = 410;
      const L = [
        ['k0', `M${SX} ${SY}C900 ${SY} 900 240 960 240`],
        ['k1', `M${SX} ${SY}C900 ${SY} 900 460 960 460`],
        ['k2', `M${SX} ${SY}C900 ${SY} 900 680 960 680`],
        ['k3', 'M1330 240H1450'],
        ['k4', 'M1330 460H1450'],
      ];
      c.links = L.map(([k, d]) => S(links, 'path', { class: 'sp-l ' + k, d, pathLength: 1 }));
      c.arcs = [0, 1, 2].map(() => S(orb, 'circle', { class: 'sp-arc', cx: 572, cy: 400, r: 30 }));
      const msg = $('.sp-msg', el), base = msg.innerHTML;
      c.reset = () => { el.classList.remove('if'); msg.innerHTML = base; if (c.tw) c.tw.kill(); $('[data-act=if]', el).textContent = '스푸트니크가 없었다면?'; };
      el.addEventListener('click', (e) => {
        if (!e.target.closest('[data-act=if]')) return;
        const on = el.classList.toggle('if'); D.sfx(on ? 'thud' : 'flip');
        $('[data-act=if]', el).textContent = on ? '다시 쏘아 올리기' : '스푸트니크가 없었다면?';
        if (c.tw) c.tw.kill();
        if (on) c.tw = D.typed(msg, { text: '스푸트니크 쇼크가 없었다면 DARPA도 없었고, DARPA가 없었다면 초기 AI 연구도 크게 위축되었을 것입니다.', dur: 1.8 });
        else msg.innerHTML = base;
      });
      const nodes = $$('.sp-n', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sp-ill', el), { opacity: 0, y: 40, duration: 0.9 }, 0.1)
        .from($('.sp-date', el), { x: -50, opacity: 0, duration: 0.6 }, 0.3)
        .from($('.sp-lead', el), { opacity: 0, duration: 0.5 }, 0.8);
      hl(tl, $('.sp-date .hl', el), 0.8);
      pen(tl, c.links.slice(0, 3), 1.0, { stagger: 0.15, duration: 0.6 });
      tap(tl, nodes.slice(0, 3), 1.3, { stagger: 0.15 });
      pen(tl, c.links.slice(3), 1.9, { stagger: 0.15, duration: 0.4 });
      tap(tl, nodes.slice(3), 2.1, { stagger: 0.15 });
      tl.from($('.sp-ctl', el), { opacity: 0, y: 14, duration: 0.4 }, 2.5)
        .from(msg, { opacity: 0, duration: 0.5 }, 2.6);
      hl(tl, $('.sp-msg .hl', el), 2.9);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    live(el, c) {
      const tws = [];
      const ping = (k) => { tws.push(gsap.fromTo(c.arcs[k], { attr: { r: 26 }, opacity: 0.9 }, { attr: { r: 120 }, opacity: 0, duration: 1.8, ease: 'power1.out' })); };
      let k = 0;
      const id = setInterval(() => { ping(k++ % 3); if (k % 3 === 1) D.sfx('tick'); if (tws.length > 20) tws.splice(0, 10); }, 600);
      return () => { clearInterval(id); tws.forEach((t) => t.kill()); gsap.set(c.arcs, { opacity: 0 }); };
    },
  });

  /* ═════════ 11 1957과 2025 ═════════ */
  D.define('mirror', {
    build(el) {
      const svg = $('.mi-svg', el);
      const a = (d, r) => S(svg, 'path', { class: 'mi-a' + (r ? ' r' : ''), d, pathLength: 1 });
      const top0 = 340, top1 = 620, cy = 65;
      const row0 = [a(`M754 ${top0 + cy}H808`), a(`M1214 ${top0 + cy}H1268`)];
      const row1 = [a(`M754 ${top1 + cy}H808`, 1), a(`M1214 ${top1 + cy}C1250 ${top1 + cy} 1240 ${top1 + 6} 1272 ${top1 + 6}`, 1), a(`M1214 ${top1 + cy}C1250 ${top1 + cy} 1270 ${top1 + 90} 1312 ${top1 + 90}`, 1)];
      const mid = S(svg, 'path', { class: 'mi-m', d: 'M200 446V626' });
      const r0 = $$('.r0 > *', el), r1 = $$('.r1 .mi-y, .r1 .mi-c', el), fork = $$('.mi-fork p', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mi-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(r0[0], { x: -40, opacity: 0, duration: 0.4 }, 0.4);
      tap(tl, r0.slice(1), 0.6, { stagger: 0.35 });
      pen(tl, row0, 0.85, { stagger: 0.35, duration: 0.35 });
      const s1 = D.tl();
      s1.from(mid, { opacity: 0, duration: 0.4 }, 0).from(r1[0], { x: -40, opacity: 0, duration: 0.4 }, 0.1);
      tap(s1, r1.slice(1), 0.3, { stagger: 0.35 });
      pen(s1, row1, 0.6, { stagger: 0.25, duration: 0.4 });
      tap(s1, fork, 1.1, { stagger: 0.2 });
      s1.from($('.mi-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6);
      return [tl, s1];
    },
  });

  /* ═════════ 12 잘게 쪼갠 전문가 ═════════ */
  D.define('moe', {
    build(el, c) {
      const ex = $('.mo-ex', el), toks = $('.mo-toks', el), msg = $('.mo-msg', el);
      toks.innerHTML = ALG.TOKENS.map((t, i) => `<button class="mk-t" data-t="${i}">${t.t}</button>`).join('');
      c.render = () => {
        const E = c.mode ? ALG.FINE : ALG.COARSE, cnt = {};
        E.forEach((e) => e.p.forEach((p) => { cnt[p] = (cnt[p] || 0) + 1; }));
        ex.innerHTML = E.map((e, i) => `<div class="mx ${c.mode ? 'sm' : 'big'}" data-i="${i}"><h4>${e.n}</h4><div class="mx-p">${e.p.map((p) => `<span class="mx-c${cnt[p] > 1 ? ' dup' : ''}" data-p="${p}">${p}</span>`).join('')}</div></div>`).join('');
        const st = ALG.stored(E);
        $('.r-tot', el).textContent = `${st.tot} · ${st.dup}`;
        c.route(false);
      };
      c.route = (anim) => {
        const E = c.mode ? ALG.FINE : ALG.COARSE, tok = ALG.TOKENS[c.tok], R = ALG.route(E, tok.need);
        $$('.mk-t', toks).forEach((b, i) => b.classList.toggle('on', i === c.tok));
        $$('.mx', ex).forEach((b, i) => {
          const on = R.pick.includes(i); b.classList.toggle('on', on);
          $$('.mx-c', b).forEach((ch) => ch.classList.toggle('need', on && tok.need.includes(ch.dataset.p)));
        });
        $('.r-on', el).textContent = R.on; $('.r-need', el).textContent = R.need; $('.r-idle', el).textContent = R.idle;
        msg.innerHTML = c.mode
          ? `잘게 쪼개면 <b>필요한 조각 ${R.need}개만</b> 켜집니다. 같은 지식을 여러 전문가가 <span class="hl">중복으로 들고 있지도 않습니다</span>.`
          : `‘${tok.t}’ 하나에 큰 전문가 <b>${R.pick.length}명</b>이 통째로 켜져 조각 <b>${R.on}개</b>가 움직입니다. ‘어휘’·‘문법’은 네 전문가 모두에게 <span class="hl">중복으로</span> 들어 있습니다.`;
        if (anim) gsap.from($$('.mx.on', ex), { scale: 0.94, duration: 0.35, ease: 'back.out(3)' });
      };
      el.addEventListener('click', (e) => {
        const t = e.target.closest('.mk-t'), m = e.target.closest('.mt-b');
        if (t) { c.tok = +t.dataset.t; c.route(true); D.sfx('key'); }
        else if (m && +m.dataset.m !== c.mode) {
          c.mode = +m.dataset.m; $$('.mt-b', el).forEach((b) => b.classList.toggle('on', b === m)); D.sfx('flip');
          c.render(); gsap.from($$('.mx', ex), { scale: 0.8, opacity: 0, stagger: 0.03, duration: 0.3, ease: 'back.out(2)', clearProps: 'transform,opacity' }); c.route(true);
        }
      });
      c.reset = () => { c.mode = 0; c.tok = 0; $$('.mt-b', el).forEach((b, i) => b.classList.toggle('on', i === 0)); c.render(); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($$('.mo-big, .mo-act', el), { y: 30, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.1)
        .add(D.count($('.mo-big u', el), 0, 6710, 1.0), 0.2)
        .add(D.count($('.mo-act u', el), 0, 370, 1.0), 0.4)
        .from($('.mo-bar', el), { opacity: 0, duration: 0.4 }, 0.6)
        .from($('.mo-bar .on', el), { attr: { width: 760 }, duration: 1.2, ease: 'power2.inOut' }, 0.8)
        .from($('.mo-title', el), { y: 30, opacity: 0, duration: 0.6 }, 1.0)
        .from($$('.mo-tabs, .mo-tl, .mo-toks, .mo-read', el), { x: -40, opacity: 0, stagger: 0.1, duration: 0.45 }, 1.2)
        .from(ex, { opacity: 0, duration: 0.5 }, 1.4)
        .from([msg, $('.mo-src', el)], { opacity: 0, duration: 0.5 }, 1.7);
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 13 16비트를 8비트로 ═════════ */
  D.define('fp8', {
    build(el, c) {
      const F = [ALG.FMT.f16, ALG.FMT.e4m3], rows = [$('.r16', el), $('.r8', el)];
      rows.forEach((r, k) => {
        const f = F[k];
        $('.fp-bits', r).innerHTML = Array.from({ length: 1 + f.E + f.M }, (_, i) => `<button class="fb ${i === 0 ? 's' : i <= f.E ? 'e' : 'm'}" data-k="${k}" data-i="${i}">0</button>`).join('');
      });
      const num = (v) => (isNaN(v) ? 'NaN' : !isFinite(v) ? (v > 0 ? '∞' : '−∞') : String(+v.toPrecision(7)).replace('-', '−'));
      c.bits = [[], []];
      c.showRow = (k) => {
        const v = ALG.decode(c.bits[k], F[k]), r = rows[k];
        $$('.fb', r).forEach((b, i) => { b.textContent = c.bits[k][i]; b.classList.toggle('one', !!c.bits[k][i]); });
        $('.fp-dec b', r).textContent = num(v);
        $('.fp-dec small i', r).textContent = isFinite(v) ? num(+Math.abs(v - c.x).toPrecision(3)) : '—';
      };
      const track = $('.fp-track', el), knob = $('.fp-knob', el), fill = $('.fp-fill', el), TW = 480;
      c.setX = (x) => {
        c.x = clamp(x, -2, 2);
        $('.fp-x', el).textContent = num(+c.x.toFixed(4));
        const f = (c.x + 2) / 4;
        gsap.set(knob, { x: f * TW }); gsap.set(fill, { left: Math.min(f, 0.5) * TW, width: Math.abs(f - 0.5) * TW });
        F.forEach((fm, k) => { c.bits[k] = ALG.encode(c.x, fm).bits; c.showRow(k); });
      };
      let drag = false;
      const at = (e) => { const r = track.getBoundingClientRect(); c.setX(-2 + ((e.clientX - r.left) / r.width) * 4); };
      track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
      track.addEventListener('pointermove', (e) => { if (drag) at(e); });
      track.addEventListener('pointerup', () => { drag = false; });
      track.addEventListener('pointercancel', () => { drag = false; });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.fb'); if (!b) return;
        const k = +b.dataset.k, i = +b.dataset.i; c.bits[k][i] ^= 1; c.showRow(k); D.sfx('key');
        gsap.fromTo(b, { scale: 1.25 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' });
      });
      c.setX(0.7854);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fp-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.fp-def', el), { opacity: 0, y: 20, duration: 0.5 }, 0.4)
        .from($('.fp-val', el), { x: -40, opacity: 0, duration: 0.5 }, 0.6)
        .from($$('.r16 .fb', el), { y: -30, opacity: 0, stagger: 0.03, duration: 0.3, clearProps: 'transform,opacity' }, 0.8)
        .from($$('.r8 .fb', el), { y: -30, opacity: 0, stagger: 0.05, duration: 0.3, clearProps: 'transform,opacity' }, 1.3)
        .from($$('.fp-lb, .fp-dec', el), { opacity: 0, duration: 0.4 }, 1.0)
        .from($('.fp-leg', el), { opacity: 0, duration: 0.4 }, 1.6)
        .from($('.fp-mh', el), { opacity: 0, y: 14, duration: 0.4 }, 1.8)
        .from($$('.fp-m i', el), { scaleX: 0, stagger: 0.3, duration: 0.8, ease: 'power2.out' }, 1.9)
        .from($$('.fp-m b, .fp-m span', el), { opacity: 0, duration: 0.4 }, 2.3)
        .from([$('.fp-hand', el), $('.fp-src', el)], { opacity: 0, y: 12, duration: 0.5 }, 2.2);
      hl(tl, $('.fp-def .hl', el), 0.9);
      return [tl];
    },
    enter(el, c) { c.setX(0.7854); },
  });

  /* ═════════ 14 같은 예산으로 ═════════ */
  D.define('budget', {
    build(el, c) {
      const coins = $('.bg-coins', el), boxes = $$('.bg-box', el), xs = $$('.bg-x b', el), msg = $('.bg-msg', el);
      coins.innerHTML = Array.from({ length: 40 }, () => '<i class="bg-c"></i>').join('');
      boxes.forEach((b) => { b.innerHTML = Array.from({ length: 40 }, () => '<span class="bg-cell"><i></i></span>').join(''); });
      const cs = $$('.bg-c', coins), fills = boxes.map((b) => $$('.bg-cell i', b));
      c.on = { moe: false, fp8: false };
      const how = () => `${c.on.moe ? '토큰마다 370억 개만 계산' : '6,710억 개를 모두 계산'} · ${c.on.fp8 ? '8비트' : '16비트'}`;
      const paint = (k, v) => fills[k].forEach((f, i) => { f.style.height = clamp(v - i, 0, 1) * 100 + '%'; });
      c.reset = () => {
        if (c.T) c.T.kill(); c.busy = false;
        cs.forEach((x) => x.classList.remove('spent')); paint(0, 0); paint(1, 0);
        xs[0].textContent = '×1'; c.m = ALG.mult(c.on.moe, c.on.fp8); xs[1].textContent = '×' + (c.m >= 10 ? c.m.toFixed(1) : c.m.toFixed(0));
        $$('.bg-t', el).forEach((b) => b.classList.toggle('on', c.on[b.dataset.k]));
        $('.bg-how', el).textContent = how();
        msg.innerHTML = '스위치를 켜고, 같은 예산으로 학습을 돌려 보세요.';
      };
      c.run = () => {
        if (c.busy) return; c.reset(); c.busy = true;
        const m = c.m, o = { t: 0 };
        c.T = gsap.to(o, {
          t: 1, duration: 3.2, ease: 'none',
          onUpdate() {
            const spent = Math.round(o.t * 40); cs.forEach((x, i) => x.classList.toggle('spent', i < spent));
            paint(0, o.t * 1); paint(1, o.t * m);
            if (Math.random() < 0.25) D.sfx('tick');
          },
          onComplete() {
            c.busy = false; D.sfx('bell');
            msg.innerHTML = m < 1.5 ? '예산을 다 썼는데, 배운 양은 똑같습니다. 스위치를 켜 보세요.'
              : `같은 예산을 다 쓰는 동안, 밀집 모델이 <b>1칸</b> 배울 때 <b>${m.toFixed(1)}칸</b>을 배웠습니다.`;
          },
        });
      };
      el.addEventListener('click', (e) => {
        const t = e.target.closest('.bg-t'), r = e.target.closest('[data-act=run]');
        if (t) { c.on[t.dataset.k] = !c.on[t.dataset.k]; D.sfx('key'); c.reset(); }
        else if (r) c.run();
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bg-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(cs, { scale: 0, opacity: 0, stagger: 0.015, duration: 0.25, ease: 'back.out(3)' }, 0.4)
        .from($('.bg-ph', el), { opacity: 0, duration: 0.3 }, 0.4)
        .from($$('.bg-jar', el), { y: 50, opacity: 0, stagger: 0.15, duration: 0.6 }, 0.5)
        .from($$('.bg-sw, .bg-go, .bg-key', el), { y: 20, opacity: 0, stagger: 0.1, duration: 0.4 }, 1.0)
        .from([msg, $('.bg-src', el)], { opacity: 0, duration: 0.4 }, 1.3);
      const s1 = D.tl(); tap(s1, $('.bg-note', el), 0, { rotation: -3 }); hl(s1, $('.bg-note .hl', el), 0.4);
      return [tl, s1];
    },
    enter(el, c) { c.on = { moe: false, fp8: false }; c.reset(); },
    leave(el, c) { if (c.T) c.T.kill(); c.busy = false; },
  });

  /* ═════════ 15 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '1957년이 그랬습니다. 위기감에 휩싸인 미국은 NASA와 DARPA를 만들고 과학 교육에 막대한 투자를 단행했고, 결국 우주 경쟁의 승자가 되었습니다. 이번 충격도 더 큰 혁신과 투자를 촉발할지 모릅니다.',
        '그럴 수도 있습니다. 다만 딥씨크는 이미 하나의 역설을 보여 주었습니다. 막으면 막을수록 오히려 더 적은 자원으로 더 영리하게 기술을 발전시키는 역설이죠. 어느 쪽일지는 지금 진행 중인 이야기입니다.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 2.0 });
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
