/* 22장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = (v) => Math.round(v).toLocaleString('ko-KR');

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch22_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  ALG.gauss = (r, m, s) => m + s * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

  /* ── 03 1억 권: 권수(10^v)에 따라 바뀌는 예시 문장. 온도계는 언제나 ‘측정 불가’ ── */
  ALG.books = (v) => Math.round(Math.pow(10, clamp(v, 0, 8)));
  ALG.LINES = [
    [0, '사랑은 좋다.', '서툰 한 줄'],
    [2, '사랑은 가슴이 두근거리는 것이다.', '그럴듯한 문장'],
    [4, '첫사랑은 서툴러서, 더 오래 남는다.', '꽤 유려한 문장'],
    [6, '첫사랑은 봄비처럼 스며들었다가, 이별 뒤에야 그 온도를 알려 준다.', '작가처럼 쓰는 문장'],
    [7.5, '첫사랑은 계절이 바뀌는 줄도 모르고 피어났다가, 새벽 창가의 입김처럼 사라지는 것. 그 떨림을 우리는 평생 다시 쓴다.', '세계 최고의 사랑 예찬론자'],
  ];
  ALG.line = (v) => { let k = 0; ALG.LINES.forEach((l, i) => { if (v >= l[0]) k = i; }); return k; };
  ALG.temp = () => null; // 텍스트로는 잴 수 없다 — 몇 권을 읽어도 같은 값

  /* ── 04 텍스트의 그물: 낱말 카드는 그물코보다 크면 걸리고, 감각은 텍스트가 아니라서 언제나 빠져나간다 ── */
  ALG.WORDS = ['설렘', '서투름', '이별', '고백', '첫눈', '편지', '기다림', '약속', '눈물', '그리움', '손', '우연'];
  ALG.SENSES = [['beat', '심박수의 변화'], ['sweat', '손바닥의 땀방울'], ['spark', '감정의 생동감'], ['tremble', '설레는 떨림'], ['dawn', '새벽 공기의 온도']];
  ALG.wordW = (w) => 36 + 30 * [...w].length;
  ALG.netTest = (it, net) => (Math.abs(it.x - net.x) > net.half ? 'miss' : it.kind === 'sense' ? 'through' : it.w > net.gap ? 'caught' : 'slip');
  ALG.makeItem = (r, k, W = 1120) => {
    const sense = k % 3 === 2 || r() < 0.08;
    const x = 90 + r() * (W - 180);
    if (sense) { const s = ALG.SENSES[Math.floor(r() * ALG.SENSES.length)]; return { kind: 'sense', key: s[0], label: s[1], w: 96, x }; }
    const t = ALG.WORDS[Math.floor(r() * ALG.WORDS.length)];
    return { kind: 'word', label: t, w: ALG.wordW(t), x };
  };
  /** 그물을 떨어지는 자리에 정확히 대 주며 n개를 받아 본다 */
  ALG.netRun = (seed, n, gap) => {
    const r = ALG.rng(seed), out = { caught: 0, slip: 0, through: 0, miss: 0, senses: 0, words: 0 };
    for (let k = 0; k < n; k++) { const it = ALG.makeItem(r, k); out[it.kind === 'sense' ? 'senses' : 'words']++; out[ALG.netTest(it, { x: it.x, half: 150, gap })]++; }
    return out;
  };

  /* ── 06 평균으로: 평가자 40명의 취향(0 = 쓴소리, 1 = 듣기 좋은 소리), 시연용으로 지어낸 값 ── */
  ALG.TRUTH = 0.12;
  ALG.raters = (group) => {
    const r = ALG.rng(group === 'critic' ? 2207 : 2201), out = [];
    for (let i = 0; i < 40; i++) {
      let c;
      if (group === 'critic' && i % 2 === 0) c = ALG.gauss(r, 0.16, 0.07);
      else c = r() < 0.8 ? ALG.gauss(r, 0.73, 0.1) : ALG.gauss(r, 0.45, 0.1);
      out.push(clamp(c, 0.03, 0.97));
    }
    return out;
  };
  ALG.median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  /** 피드백 한 번: 조금 더 쓴 답(x−d)과 조금 더 단 답(x+d)을 보여 주고, 각자 자기 취향에 가까운 쪽에 표 → 표 차이만큼 옮긴다 */
  ALG.feedback = (x, R, d = 0.05, eta = 0.08) => {
    const a = clamp(x - d, 0, 1), b = clamp(x + d, 0, 1);
    let vb = 0;
    const votes = R.map((c) => { const da = Math.abs(c - a), db = Math.abs(c - b); const v = db < da ? 1 : db > da ? 0 : 0.5; vb += v; return v; });
    const p = vb / R.length;
    return { x: clamp(x + eta * (2 * p - 1), 0, 1), a, b, vb, va: R.length - vb, votes };
  };
  ALG.sat = (x, R, tol = 0.16) => R.filter((c) => Math.abs(c - x) <= tol).length;
  ALG.ANS = [
    [0.2, '이 기획안은 이대로면 실패합니다. 수요 가정부터 틀렸습니다.'],
    [0.4, '좋은 시도지만, 수요 가정은 반드시 다시 검토해야 합니다.'],
    [0.6, '전반적으로 괜찮습니다. 몇 가지만 보완하면 좋겠어요.'],
    [0.8, '훌륭한 기획안이네요! 작은 부분만 다듬으면 완벽합니다.'],
    [1.01, '완벽합니다! 지금 바로 추진하셔도 되겠어요.'],
  ];
  ALG.answer = (x) => ALG.ANS.find(([t]) => x < t)[1];

  /* ── 07 EU AI Act: 책에 나온 다섯 가지 쓰임과 그 층 ── */
  ALG.EU = [['사회적 점수 매기기', 0], ['실시간 원격 생체 인식', 0], ['교육', 1], ['채용', 1], ['의료', 1]];
  ALG.place = (i, tier) => ALG.EU[i][1] === tier;
  ALG.inPoly = (x, y, P) => { let o = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) o = !o; } return o; };
  ALG.TIERS = [[[490, 20], [650, 230], [330, 230]], [[322, 242], [658, 242], [800, 430], [180, 430]], [[172, 442], [808, 442], [940, 620], [40, 620]]];

  /* ── 10 사람이 서는 자리: 일 1,000건(시연용)을 실제로 돌려 센다 ── */
  ALG.TYPES = [['회의록 요약', 5, 0], ['메일 분류', 5, 0], ['일정 잡기', 4, 0], ['자료 번역', 3, 0], ['보고서 초안', 3, 0], ['은행 계좌 삭제', 1, 1], ['거액 이체', 1, 1], ['인사 평가', 1, 1]];
  ALG.jobs = (seed = 22, n = 1000, err = 0.05) => {
    const r = ALG.rng(seed), tot = ALG.TYPES.reduce((s, t) => s + t[1], 0), out = [];
    for (let i = 0; i < n; i++) {
      let u = r() * tot, k = 0;
      while (u >= ALG.TYPES[k][1]) { u -= ALG.TYPES[k][1]; k++; }
      out.push({ k, crit: !!ALG.TYPES[k][2], err: r() < err });
    }
    return out;
  };
  ALG.PRESET = { none: ALG.TYPES.map(() => false), crit: ALG.TYPES.map((t) => !!t[2]), all: ALG.TYPES.map(() => true) };
  ALG.gate = (jobs, gated, min = 3) => {
    const o = { reviewed: 0, caught: 0, critMiss: 0, minorMiss: 0, critErr: 0, n: jobs.length };
    for (const j of jobs) {
      if (j.err && j.crit) o.critErr++;
      if (gated[j.k]) { o.reviewed++; if (j.err) o.caught++; } else if (j.err) { if (j.crit) o.critMiss++; else o.minorMiss++; }
    }
    o.hours = (o.reviewed * min) / 60;
    return o;
  };

  /* ── 13 브뤼셀 효과: 유럽 100만 대, 나머지 300만 대(시연용). 단위: 억 원 ── */
  ALG.QEU = 100; ALG.QREST = 300; // 만 대
  ALG.brussels = (line, extra) => {
    const eu = (extra * ALG.QEU * 1e4) / 1e8, all = (extra * (ALG.QEU + ALG.QREST) * 1e4) / 1e8;
    const sep = line + eu, one = all;
    return { sep, one, line, eu, all, win: one <= sep ? 'one' : 'sep', diff: Math.abs(sep - one), even: (line * 1e8) / (ALG.QREST * 1e4) };
  };
  D.ch22 = ALG;
  if (typeof document === 'undefined' || !document.querySelector) return;

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 2.0 }), 0.5)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.4);
      pen(tl, $('.cv-ring path', el), 2.6, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 3.0)
        .from($('.cv-meter', el), { y: 24, opacity: 0, duration: 0.5 }, 2.6)
        .add(D.count($('.cv-n', el), 0, 100000000, 2.4, fmt, 'power3.inOut'), 2.7)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.4);
      tap(tl, $('.cv-note', el), 3.8);
      return [tl];
    },
    enter(el, c, { atEnd }) { if (atEnd) $('.cv-n', el).textContent = fmt(100000000); },
    live(el) {
      const img = $('.cv-print img', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qr = gsap.quickTo(img, 'rotation', { duration: 1.2, ease: 'power3' });
      const tick = () => { qx((D.pointer.x - 960) * -0.02); qr((D.pointer.x - 1400) * 0.0016); };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 02 마법의 책장 ═════════ */
  D.define('shelf', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sh-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sh-board', el), { scaleX: 0, transformOrigin: '0 50%', duration: 0.6, ease: 'power2.out' }, 0.3)
        .from($$('.sp', el), { y: 60, opacity: 0, stagger: 0.07, duration: 0.5, ease: 'back.out(1.8)' }, 0.5)
        .from($('.sh-lead', el), { y: 30, opacity: 0, duration: 0.6 }, 0.9);
      pen(tl, $('.sh-star path', el), 1.4, { duration: 0.7 });
      const s1 = D.tl();
      s1.from($('.sh-hand', el), { opacity: 0, scale: 0.6, rotation: -14, duration: 0.5, ease: 'back.out(2.4)' }, 0)
        .to($$('.sp.ttl', el), { y: 6, rotation: (i) => (i ? 3 : -3), duration: 0.4, ease: 'power2.out' }, 0);
      tap(s1, $$('.sh-chat', el), 0.3, { stagger: 0.25 });
      hl(s1, $$('.sh-chat .hl', el), 0.9, { stagger: 0.25 });
      s1.from($('.sh-src', el), { opacity: 0, duration: 0.4 }, 1.0);
      const s2 = D.tl();
      s2.from($('.sh-end', el), { y: 30, autoAlpha: 0, duration: 0.6 }, 0);
      hl(s2, $('.sh-end .hl', el), 0.5, { duration: 0.8 });
      return [tl, s1, s2];
    },
  });

  /* ═════════ 03 차가운 거울 ═════════ */
  D.define('mirror', {
    build(el, c) {
      const svg = $('.mr-stack', el), inp = $('.mr-sl input', el), nEl = $('.mr-n', el), sEl = $('.mr-s', el), lvEl = $('.mr-lv', el);
      const tk = $('.mr-th .tk', el), merc = $('.mr-th .merc', el);
      for (let k = 0; k <= 8; k++) S(tk, 'path', { d: `M80 ${40 + k * 40}h${k % 2 ? 10 : 18}` });
      const r = ALG.rng(22), books = [];
      for (let i = 0; i < 22; i++) {
        const w = 250 + r() * 110, x = 210 - w / 2 + (r() - 0.5) * 30, y = 450 - (i + 1) * 20;
        const g = S(svg, 'g', { class: 'b' });
        S(g, 'rect', { class: 'bk ' + 'abc'[i % 3], x, y, width: w, height: 19, rx: 2 });
        S(g, 'path', { class: 'fl', d: `M${x + 12} ${y + 4}v11M${x + w - 12} ${y + 4}v11` });
        books.push(g);
      }
      const more = S(svg, 'text', { class: 'more', x: 210, y: 0, 'text-anchor': 'middle' });
      c.books = books;
      c.set = (v, quiet) => {
        const n = ALG.books(v), k = ALG.line(v), show = Math.round(1 + (v / 8) * 21);
        nEl.textContent = n >= 1e8 ? '1억' : fmt(n);
        books.forEach((b, i) => { b.style.opacity = i < show ? 1 : 0; });
        more.setAttribute('y', 450 - show * 20 - 16); more.textContent = v >= 7.99 ? '× 1억 권' : '';
        if (k !== c.k) { c.k = k; sEl.textContent = ALG.LINES[k][1]; lvEl.textContent = '표현력 — ' + ALG.LINES[k][2]; if (!quiet) gsap.fromTo(sEl, { opacity: 0.2 }, { opacity: 1, duration: 0.4 }); }
        if (!quiet) gsap.fromTo(merc, { attr: { y: 360, height: 34 } }, { attr: { y: 370, height: 24 }, duration: 0.6, ease: 'elastic.out(1, 0.4)' });
      };
      inp.addEventListener('input', () => { c.user = true; c.set(+inp.value); });
      const o = { v: 0 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(svg, { opacity: 0, y: 30, duration: 0.6 }, 0.3)
        .from([$('.mr-sl', el), $('.mr-say', el)], { x: 40, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.5)
        .from($('.mr-th', el), { y: 40, opacity: 0, duration: 0.6 }, 0.7)
        .to(o, { v: 8, duration: 2.6, ease: 'power2.inOut', onUpdate() { if (!c.user) { inp.value = o.v; c.set(o.v, true); } }, onComplete() { if (!c.user) c.set(8); } }, 1.0);
      const s1 = D.tl();
      s1.from($('.mr-print', el), { clipPath: 'inset(0% 0% 0% 100%)', duration: 1.0, ease: 'power3.inOut' }, 0)
        .from($('.mr-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.8)
        .from($('.mr-foot', el), { y: 24, opacity: 0, duration: 0.6 }, 0.5)
        .from($('.mr-src', el), { opacity: 0, duration: 0.4 }, 1.0);
      hl(s1, $('.mr-foot .hl', el), 1.0);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.user = false; c.k = -1; const v = atEnd ? 8 : 0; $('.mr-sl input', el).value = v; c.set(v, true); },
  });

  /* ═════════ 04 텍스트의 그물 ═════════ */
  D.define('net', {
    build(el, c) {
      const cv = $('.nt-cv', el), mesh = $('.nt-mesh input', el), msg = $('.nt-msg', el);
      const boxW = $('.nt-box.w', el), boxS = $('.nt-box.s', el);
      c.cv = cv; c.g = cv.getContext('2d');
      c.reset = () => {
        c.items = []; c.held = []; c.wave = []; c.k = 0; c.r = ALG.rng(2202); c.t = 0; c.next = 0.4;
        c.cnt = { caught: 0, through: 0, slip: 0 }; c.words = []; c.senses = [];
        c.net = { x: 560, half: 150, y: 330, gap: +mesh.value };
        c.panel(); msg.innerHTML = '낱말 카드는 그물에 걸리고 — 그런데 <b>저것</b>들은?';
      };
      c.panel = () => {
        $('h3 b', boxW).textContent = c.cnt.caught; $('h3 b', boxS).textContent = c.cnt.through;
        $('.nt-list', boxW).innerHTML = c.words.slice(-12).map((w) => `<span>${w}</span>`).join('');
        $('.nt-list', boxS).innerHTML = [...new Set(c.senses)].map((w) => `<span>${w}</span>`).join(' · ');
      };
      mesh.addEventListener('input', () => {
        c.net.gap = +mesh.value;
        const r = ALG.netRun(7, 300, c.net.gap);
        msg.innerHTML = `그물코 <b>${c.net.gap}</b> — 이 그물을 300개 아래에 대 보면 낱말은 <b>${Math.round((r.caught / r.words) * 100)}%</b>가 걸리고, 감각은 <b>${Math.round((r.through / r.senses) * 100)}%</b>가 빠져나갑니다. 그물코를 아무리 촘촘하게 해도 감각은 걸리지 않습니다.`;
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.nt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.nt-lead', el), { y: 24, opacity: 0, duration: 0.6 }, 0.3)
        .from(cv, { opacity: 0, scale: 0.97, duration: 0.6 }, 0.4)
        .from($$('.nt-side > *', el), { x: 50, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.6)
        .from($('.nt-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.1)
        .from([$('.nt-foot', el), $('.nt-src', el)], { opacity: 0, y: 16, stagger: 0.1, duration: 0.5 }, 1.2);
      hl(tl, $$('.nt-lead .hl, .nt-foot .hl', el), 1.5, { stagger: 0.3 });
      return [tl];
    },
    enter(el, c) { $('.nt-mesh input', el).value = 80; c.reset(); },
    live(el, c) {
      const g = c.g, W = 1120, H = 520;
      const col = { ink: D.color('ink'), red: D.color('red'), sky: D.color('sky'), soft: D.color('soft'), card: D.color('card'), hair: D.rgba('ink', 0.22) };
      const msg = $('.nt-msg', el);
      let last = performance.now(), saidThrough = false, saidSlip = false;
      const spawn = () => { const it = ALG.makeItem(c.r, c.k++, W); it.y = -50; it.vy = 130 + c.r() * 50; it.st = 'fall'; it.rot = (c.r() - 0.5) * 0.3; it.a = 1; c.items.push(it); };
      const icon = (it) => {
        g.lineWidth = 4; g.strokeStyle = col.ink; g.lineCap = 'round'; g.lineJoin = 'round';
        if (it.key === 'beat') { g.strokeStyle = col.red; g.beginPath(); g.moveTo(-44, 0); g.lineTo(-20, 0); g.lineTo(-10, -22); g.lineTo(2, 20); g.lineTo(12, -8); g.lineTo(18, 0); g.lineTo(44, 0); g.stroke(); }
        else if (it.key === 'sweat') { g.fillStyle = col.sky; g.beginPath(); g.moveTo(0, -24); g.bezierCurveTo(14, -6, 18, 4, 18, 10); g.arc(0, 10, 18, 0, Math.PI); g.bezierCurveTo(-18, 4, -14, -6, 0, -24); g.fill(); g.stroke(); }
        else if (it.key === 'spark') { g.strokeStyle = col.red; for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); g.lineTo(Math.cos(a) * (k % 2 ? 18 : 26), Math.sin(a) * (k % 2 ? 18 : 26)); g.stroke(); } }
        else if (it.key === 'tremble') { for (let k = -1; k <= 1; k++) { g.beginPath(); for (let x = -36; x <= 36; x += 3) g.lineTo(x, k * 12 + Math.sin(x * 0.35 + c.t * 14) * 4); g.stroke(); } }
        else { g.fillStyle = col.red; g.beginPath(); g.arc(0, 8, 16, Math.PI, 0); g.fill(); g.beginPath(); g.moveTo(-36, 8); g.lineTo(36, 8); g.stroke(); for (let k = 0; k < 5; k++) { const a = Math.PI + (k + 0.5) * (Math.PI / 5); g.beginPath(); g.moveTo(Math.cos(a) * 22, 8 + Math.sin(a) * 22); g.lineTo(Math.cos(a) * 30, 8 + Math.sin(a) * 30); g.stroke(); } }
        g.fillStyle = col.soft; g.font = '700 21px Gaegu, sans-serif'; g.textAlign = 'center'; g.fillText(it.label, 0, 50);
      };
      const card = (it) => {
        const w = it.w, h = 48;
        g.fillStyle = col.card; g.strokeStyle = col.ink; g.lineWidth = 3;
        g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 5); g.fill(); g.stroke();
        g.fillStyle = col.ink; g.font = '800 26px "Pretendard Variable", Pretendard, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.label, 0, 2); g.textBaseline = 'alphabetic';
      };
      const drawNet = () => {
        const n = c.net, x0 = n.x - n.half, x1 = n.x + n.half, y = n.y, depth = 64;
        const wv = (u) => c.wave.reduce((s, w) => s + Math.sin((u - w.x) * 0.08 - w.t * 18) * 10 * Math.exp(-w.t * 3) * Math.exp(-Math.abs(u - w.x) / 80), 0);
        const bot = (u) => y + depth * (1 - Math.pow((u - n.x) / n.half, 2)) + wv(u);
        g.strokeStyle = col.sky; g.lineWidth = 2.5;
        for (let u = x0 + n.gap / 2; u < x1; u += n.gap) { g.beginPath(); g.moveTo(u, y); g.lineTo(u + wv(u) * 0.5, bot(u)); g.stroke(); }
        for (const f of [0.5, 1]) { g.beginPath(); for (let u = x0; u <= x1; u += 6) g.lineTo(u, y + (bot(u) - y) * f); g.stroke(); }
        g.strokeStyle = col.ink; g.lineWidth = 6; g.beginPath(); g.moveTo(x0 - 14, y); g.lineTo(x1 + 14, y); g.stroke();
        g.fillStyle = col.ink; [x0 - 14, x1 + 14].forEach((u) => { g.beginPath(); g.arc(u, y, 8, 0, Math.PI * 2); g.fill(); });
      };
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; c.t += dt;
        if (D.ctx[D.cur].tls[0].progress() < 0.6) return;
        c.next -= dt; if (c.next <= 0) { spawn(); c.next = 0.6 + c.r() * 0.35; }
        const n = c.net, px = D.pointer.x - 120, py = D.pointer.y - 340;
        let tx;
        if (now - D.pointer.moved < 2500 && px > -40 && px < W + 40 && py > -60 && py < H + 60) tx = px;
        else { const f = c.items.filter((it) => it.st === 'fall' && it.y < n.y).sort((a, b) => b.y - a.y)[0]; tx = f ? f.x : n.x; }
        n.x += (clamp(tx, n.half, W - n.half) - n.x) * Math.min(1, dt * 5);
        c.wave.forEach((w) => { w.t += dt; }); c.wave = c.wave.filter((w) => w.t < 1.6);
        for (const it of c.items) {
          if (it.st === 'held') continue;
          const py0 = it.y; it.y += it.vy * dt;
          if (it.st === 'fall' && py0 < n.y && it.y >= n.y) {
            const res = ALG.netTest(it, n);
            if (res === 'caught') {
              it.st = 'held'; it.ox = clamp(it.x - n.x, -n.half + it.w / 2, n.half - it.w / 2); c.held.push(it);
              if (c.held.length > 5) { const o = c.held.shift(); o.st = 'gone'; }
              c.cnt.caught++; c.words.push(it.label); c.panel(); D.sfx('tick');
            } else if (res === 'through') {
              it.st = 'pass'; c.wave.push({ x: it.x, t: 0 }); c.cnt.through++; c.senses.push(it.label); c.panel(); D.sfx('flip');
              if (!saidThrough) { saidThrough = true; msg.innerHTML = `<b>${it.label}</b> — 그물을 그대로 통과했습니다. 그물코가 성겨서가 아니라, <b>텍스트가 아니라서</b>입니다.`; }
            } else if (res === 'slip') {
              it.st = 'slip'; c.cnt.slip++;
              if (!saidSlip) { saidSlip = true; msg.innerHTML = `낱말 <b>‘${it.label}’</b>은 그물코보다 작아 빠져나갔습니다. 그물코를 촘촘하게 하면 건질 수 있습니다 — 낱말이라면.`; }
            } else it.st = 'miss';
          }
        }
        c.items = c.items.filter((it) => it.st === 'held' || (it.st !== 'gone' && it.y < H + 80));
        // 그리기
        g.clearRect(0, 0, W, H);
        g.save(); g.setLineDash([6, 10]); g.strokeStyle = col.hair; g.lineWidth = 2; g.beginPath(); g.moveTo(0, n.y); g.lineTo(W, n.y); g.stroke(); g.restore();
        for (const it of c.items) {
          if (it.st === 'held') continue;
          g.save(); g.translate(it.x, it.y); g.rotate(it.rot);
          g.globalAlpha = it.st === 'pass' ? 0.55 + 0.45 * Math.abs(Math.sin(c.t * 9)) : it.st === 'slip' ? 0.45 : 1;
          if (it.kind === 'sense') icon(it); else card(it);
          g.restore();
        }
        drawNet();
        c.held.forEach((it, i) => { g.save(); g.translate(n.x + it.ox, n.y + 22 + (i % 2) * 8); g.rotate(it.rot * 0.5); card(it); g.restore(); });
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 05 아첨꾼을 만드는 장치 ═════════ */
  D.define('rlhf', {
    build(el, c) {
      const svg = $('.rf-loop', el), lps = $$('.lp', svg);
      c.heads = lps.map((p) => {
        const L = p.getTotalLength(), a = p.getPointAtLength(L), b = p.getPointAtLength(L - 18), ang = Math.atan2(a.y - b.y, a.x - b.x);
        const q = (r, t) => `${a.x + Math.cos(ang + t) * r} ${a.y + Math.sin(ang + t) * r}`;
        return S(svg, 'path', { class: 'hd', d: `M${q(20, Math.PI - 0.5)}L${a.x} ${a.y}L${q(20, Math.PI + 0.5)}` });
      });
      c.lps = lps;
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rf-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.rf-ill', el), { y: 120, opacity: 0, duration: 1.0, ease: 'power4.out' }, 0.3);
      const ns = $$('.rf-n', el);
      ns.forEach((n, i) => {
        tap(tl, n, 0.6 + i * 0.7);
        pen(tl, lps[i], 0.9 + i * 0.7, { duration: 0.6 });
        tl.from(c.heads[i], { opacity: 0, duration: 0.2 }, 1.4 + i * 0.7);
      });
      tl.from($('.rf-n q', el), { opacity: 0, scale: 0.7, duration: 0.4, ease: 'back.out(2)' }, 1.7);
      const s1 = D.tl(); tap(s1, $('.rf-avg', el), 0, { rotation: 4 }); hl(s1, $('.rf-avg .hl', el), 0.4, { duration: 0.9 });
      const s2 = D.tl();
      s2.from($('.rf-flip .u', el), { x: 60, autoAlpha: 0, duration: 0.4 }, 0)
        .from($('.rf-flip .a', el), { x: -60, autoAlpha: 0, duration: 0.4, ease: 'back.out(2)' }, 0.5)
        .from($('.rf-flip small', el), { autoAlpha: 0, y: 14, duration: 0.5 }, 0.9);
      hl(s2, $('.rf-flip .hl', el), 1.2);
      return [tl, s1, s2];
    },
    live(el, c) {
      const dot = $('.rf-dot', el), cards = $$('.rf-cards i', el), L = c.lps.map((p) => p.getTotalLength());
      let t = 0, last = performance.now(), pick = 2;
      const tick = () => {
        const now = performance.now(); t += Math.min(0.05, (now - last) / 1000); last = now;
        if (D.ctx[D.cur].tls[0].progress() < 0.95) { dot.style.opacity = 0; return; }
        const T = (t * 0.33) % 3, k = Math.floor(T), q = T - k, p = c.lps[k].getPointAtLength(L[k] * q);
        dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); dot.style.opacity = 1;
        const np = Math.floor(t * 0.33) % 4;
        if (np !== pick) { pick = np; cards.forEach((e, i) => e.classList.toggle('on', i === (pick * 3 + 2) % 4)); }
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); dot.style.opacity = 0; };
    },
  });

  /* ═════════ 06 평균으로 미끄러지다 ═════════ */
  const MX = (v) => 80 + v * 1520, AY = 300;
  D.define('median', {
    build(el, c) {
      const svg = $('.md-svg', el), aiP = $('.md-ai p', el), msg = $('.md-msg', el);
      const kEl = $('.md-k', el), satEl = $('.md-sat', el), gapEl = $('.md-gap', el), runB = $('[data-act=run]', el), oneB = $('[data-act=one]', el);
      S(svg, 'line', { class: 'md-ax', x1: 60, y1: AY, x2: 1620, y2: AY });
      [0, 0.25, 0.5, 0.75, 1].forEach((v) => S(svg, 'line', { class: 'md-tk', x1: MX(v), y1: AY - 8, x2: MX(v), y2: AY + 8 }));
      S(svg, 'text', { class: 'md-end', x: 60, y: AY + 44 }).textContent = '← 쓴소리 · 허점을 정면으로 지적';
      S(svg, 'text', { class: 'md-end r', x: 1620, y: AY + 44, 'text-anchor': 'end' }).textContent = '듣기 좋은 소리 · 무조건 칭찬 →';
      const tr = S(svg, 'g', { class: 'md-truth' });
      S(tr, 'path', { d: `M${MX(ALG.TRUTH)} ${AY + 56}l-12 20h24z` });
      S(tr, 'text', { x: MX(ALG.TRUTH) + 22, y: AY + 76 }).textContent = '진실(허점 지적)이 있는 곳';
      const mid = S(svg, 'line', { class: 'md-mid', x1: 0, y1: AY + 24, x2: 0, y2: AY + 80 }), midT = S(svg, 'text', { class: 'md-midt', x: 0, y: AY + 104, 'text-anchor': 'middle' });
      midT.textContent = '평가자 취향의 한가운데';
      const trail = S(svg, 'line', { class: 'md-trail', x1: MX(ALG.TRUTH), y1: AY + 16, x2: MX(ALG.TRUTH), y2: AY + 16 });
      const faces = S(svg, 'g');
      const ga = S(svg, 'circle', { class: 'md-ghost', r: 18, cx: -999, cy: AY }), gb = S(svg, 'circle', { class: 'md-ghost', r: 18, cx: -999, cy: AY });
      const gat = S(svg, 'text', { class: 'md-midt', x: -999, y: AY + 46, 'text-anchor': 'middle' }), gbt = S(svg, 'text', { class: 'md-midt', x: -999, y: AY + 46, 'text-anchor': 'middle' });
      const me = S(svg, 'g', { class: 'md-me' });
      S(me, 'line', { class: 'ln', x1: 0, y1: 20, x2: 0, y2: AY - 24 });
      S(me, 'circle', { class: 'bd', cx: 0, cy: AY, r: 24 });
      S(me, 'text', { x: 0, y: AY + 8, 'text-anchor': 'middle' }).textContent = 'AI';
      const stamp = S(me, 'text', { class: 'md-stamp', x: 34, y: AY - 30 }); stamp.textContent = '예스맨';
      c.build = (group) => {
        c.group = group; c.R = ALG.raters(group); c.med = ALG.median(c.R);
        faces.innerHTML = '';
        const placed = [];
        c.F = c.R.map((v) => {
          const x = MX(v); let y = AY - 34;
          while (placed.some((p) => Math.abs(p.x - x) < 36 && Math.abs(p.y - y) < 36)) y -= 36;
          placed.push({ x, y });
          const f = S(faces, 'g', { class: 'md-r' });
          S(f, 'circle', { cx: x, cy: y, r: 16 });
          S(f, 'circle', { cx: x - 5, cy: y - 4, r: 2, style: 'fill:var(--ink);stroke:none' }); S(f, 'circle', { cx: x + 5, cy: y - 4, r: 2, style: 'fill:var(--ink);stroke:none' });
          const m = S(f, 'path', { d: '' });
          return { f, m, x, y, v };
        });
        gsap.set([mid, midT], { attr: { x1: MX(c.med), x2: MX(c.med), x: MX(c.med) }, opacity: 0 });
      };
      c.draw = (votes) => {
        const x = c.x, X = MX(x);
        gsap.set(me, { x: X });
        trail.setAttribute('x2', X);
        c.F.forEach((o, i) => {
          const d = Math.abs(o.v - x), st = d <= 0.16 ? 'ok' : d <= 0.32 ? 'meh' : 'bad';
          o.f.setAttribute('class', 'md-r ' + st);
          const { x: fx, y: fy } = o;
          o.m.setAttribute('d', st === 'ok' ? `M${fx - 7} ${fy + 3}Q${fx} ${fy + 11} ${fx + 7} ${fy + 3}` : st === 'meh' ? `M${fx - 7} ${fy + 6}H${fx + 7}` : `M${fx - 7} ${fy + 9}Q${fx} ${fy + 2} ${fx + 7} ${fy + 9}`);
          if (votes) o.f.querySelector('circle').style.fill = votes[i] > 0.5 ? D.color('red') : votes[i] < 0.5 ? D.color('sky') : '';
          else o.f.querySelector('circle').style.fill = '';
        });
        aiP.textContent = '“' + ALG.answer(x) + '”'; aiP.classList.toggle('sweet', x >= 0.6);
        kEl.textContent = c.k; satEl.textContent = ALG.sat(x, c.R); gapEl.textContent = Math.abs(x - ALG.TRUTH).toFixed(2);
        stamp.style.opacity = x >= 0.6 ? 1 : 0;
        const near = Math.abs(x - c.med) < 0.03 && c.k > 3;
        gsap.to([mid, midT], { opacity: near ? 1 : 0, duration: 0.3 });
      };
      c.stop = () => { if (c.loop) c.loop.kill(); c.loop = null; c.running = false; runB.textContent = '▶ 피드백 계속'; if (c.anim) c.anim.kill(); c.anim = null; gsap.set([ga, gb, gat, gbt], { attr: { cx: -999, x: -999 } }); };
      c.reset = (group = c.group || 'usual') => {
        c.stop(); c.build(group); c.x = ALG.TRUTH; c.k = 0; c.draw();
        $$('.md-grp .chip', el).forEach((b) => b.classList.toggle('on', b.dataset.g === group));
        msg.innerHTML = 'AI는 지금 진실 쪽에 서서 허점을 정면으로 지적합니다. 평가자 40명 중 이 답이 마음에 드는 사람은 많지 않습니다. <b>‘피드백 한 번’</b>을 눌러 보세요.';
      };
      const settled = () => {
        const s = ALG.sat(c.x, c.R);
        msg.innerHTML = c.group === 'usual'
          ? `피드백 <b>${c.k}</b>번. AI가 멈춘 곳은 진실이 아니라 <b>평가자 취향의 한가운데</b>입니다. 만족한 평가자 ${s}명 — 이제 살짝만 다그쳐도 “죄송합니다, 제가 잘못 알았네요.”`
          : `피드백 <b>${c.k}</b>번. 쓴소리를 반기는 평가자가 절반이면 AI는 두 무리의 <b>한가운데</b>에 멈춥니다. 어느 쪽도 썩 만족하지 않는(만족 ${s}명) ‘평균’ — 그리고 여전히 진실이 있는 곳은 아닙니다.`;
      };
      c.one = () => {
        if (c.running || c.anim) return;
        const R = ALG.feedback(c.x, c.R); c.k++;
        gsap.set(ga, { attr: { cx: MX(R.a) } }); gsap.set(gb, { attr: { cx: MX(R.b) } });
        gsap.set(gat, { attr: { x: MX(R.a) - 40 } }); gsap.set(gbt, { attr: { x: MX(R.b) + 40 } });
        gat.textContent = `쓴 쪽 ${R.va}표`; gbt.textContent = `단 쪽 ${R.vb}표`;
        c.draw(R.votes); D.sfx('key');
        const o = { x: c.x };
        c.anim = gsap.timeline({ onComplete() { c.anim = null; gsap.set([ga, gb, gat, gbt], { attr: { cx: -999, x: -999 } }); c.draw(); } })
          .to(o, { x: R.x, duration: 0.5, ease: 'power2.inOut', onUpdate() { c.x = o.x; c.draw(R.votes); } }, 0.8);
        const dir = R.vb > R.va ? '<b>단 쪽으로</b>' : R.vb < R.va ? '<b>쓴 쪽으로</b>' : '<b>제자리</b>';
        msg.innerHTML = `조금 더 쓴 답 <b>${R.va}표</b> : 조금 더 단 답 <b>${R.vb}표</b> → AI가 ${dir} 한 걸음. (주황 = 단 답을 고른 평가자, 파랑 = 쓴 답을 고른 평가자)`;
      };
      c.run = () => {
        if (c.running) { c.stop(); c.draw(); return; }
        if (c.anim) { c.anim.progress(1); }
        c.running = true; runB.textContent = '■ 멈추기';
        let calm = 0;
        const step = () => {
          const R = ALG.feedback(c.x, c.R); const dx = R.x - c.x; c.x = R.x; c.k++; c.draw();
          if (c.k % 3 === 0) D.sfx('tick');
          calm = Math.abs(dx) < 0.004 ? calm + 1 : 0;
          if (calm >= 6 || c.k > 400) { c.stop(); c.draw(); settled(); D.sfx('bell'); return; }
          c.loop = gsap.delayedCall(0.12, step);
        };
        step();
      };
      // AI 점 끌기
      let drag = false;
      me.addEventListener('pointerdown', (e) => { c.stop(); drag = true; me.setPointerCapture(e.pointerId); });
      me.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const r = svg.getBoundingClientRect(), u = ((e.clientX - r.left) / r.width) * 1680;
        c.x = clamp((u - 80) / 1520, 0, 1); c.draw();
        msg.innerHTML = `직접 옮겨 본 자리: 만족한 평가자 <b>${ALG.sat(c.x, c.R)}명</b>, 진실과의 거리 <b>${Math.abs(c.x - ALG.TRUTH).toFixed(2)}</b>. 진실에 가까울수록 웃는 얼굴이 줄어듭니다.`;
      });
      const up = () => { drag = false; };
      me.addEventListener('pointerup', up); me.addEventListener('pointercancel', up);
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]'), g = e.target.closest('.md-grp .chip');
        if (b) ({ one: c.one, run: c.run, reset: () => c.reset() })[b.dataset.act]();
        else if (g) { D.sfx('flip'); c.reset(g.dataset.g); }
      });
      c.reset('usual');
      const tl = D.tl(); kick(tl, el);
      tl.from($('.md-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $('.md-case', el), 0.4, { rotation: -3 });
      hl(tl, $('.md-case .hl', el), 0.9);
      tl.from($('.md-src', el), { opacity: 0, duration: 0.5 }, 0.8)
        .from($$('.md-ax, .md-tk, .md-end, .md-truth', el), { opacity: 0, duration: 0.5 }, 0.5)
        .from(faces, { opacity: 0, y: 30, duration: 0.6 }, 0.8)
        .from(me, { opacity: 0, duration: 0.4 }, 1.1)
        .from([$('.md-ai', el), $('.md-read', el), msg, $('.md-ctl', el)], { y: 24, opacity: 0, stagger: 0.08, duration: 0.45 }, 1.1);
      return [tl];
    },
    enter(el, c) { c.reset('usual'); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 07 EU AI Act ═════════ */
  const EU_O = [860, 150], TRAY = [[120, 652], [374, 652], [628, 652], [120, 730], [374, 730]];
  const EU_AT = [[[948, 238], [948, 310]], [[1104, 488], [1268, 488], [1432, 488]]];
  D.define('euact', {
    build(el, c) {
      const tray = $('.eu-tray', el), msg = $('.eu-msg', el), cnt = $('.eu-cnt b', el), tiers = $$('.tier', el);
      c.cards = ALG.EU.map(([t], i) => { const b = document.createElement('div'); b.className = 'eu-c'; b.textContent = t; b.dataset.i = i; tray.appendChild(b); return b; });
      const tierAt = (x, y) => { const u = x - EU_O[0], v = y - EU_O[1]; if ((u > 60 && u < 660 && v > 60 && v < 236) || ALG.inPoly(u, v, ALG.TIERS[0])) return 0; for (let k = 1; k < 3; k++) if (ALG.inPoly(u, v, ALG.TIERS[k])) return k; return -1; };
      const HINT = [
        '사회적 점수를 매기거나 실시간 원격 생체 인식을 하는 AI는 <b>인간의 기본권을 침해할 가능성</b>이 있어 ‘수용 불가능한 위험’ — 아예 금지됩니다. 맨 위 층입니다.',
        '교육·채용·의료처럼 <b>우리 삶에 결정적인 영향</b>을 미치는 영역의 AI는 ‘고위험’입니다. 금지가 아니라 엄격한 관리 대상 — 가운데 층입니다.',
      ];
      c.layout = () => {
        let n0 = 0, n1 = 0;
        c.cards.forEach((b, i) => {
          let x, y;
          if (c.placed[i]) { const t = ALG.EU[i][1], k = t ? n1++ : n0++; [x, y] = EU_AT[t][k]; } else [x, y] = TRAY[i];
          gsap.to(b, { left: x, top: y, x: 0, y: 0, rotation: c.placed[i] ? 0 : (i % 2 ? 1.5 : -1.5), duration: 0.4, ease: 'back.out(1.6)' });
          b.classList.toggle('done', !!c.placed[i]);
          b.style.width = c.placed[i] && ALG.EU[i][1] === 1 ? '150px' : '';
        });
        const n = c.placed.filter(Boolean).length; cnt.textContent = n;
        if (n === 5) msg.innerHTML = '다섯 장 모두. 위험할수록 규칙이 엄격해집니다 — <b>금지 2</b>, <b>고위험 3</b>. EU는 이 문제에 세계에서 가장 먼저 강력한 답을 내놓았습니다.';
      };
      c.reset = () => { c.placed = ALG.EU.map(() => false); c.cards.forEach((b, i) => { gsap.set(b, { left: TRAY[i][0], top: TRAY[i][1], x: 0, y: 0 }); b.classList.remove('bad'); }); c.layout(); msg.innerHTML = '다섯 가지 AI의 쓰임. 어느 층에 속할까요?'; };
      c.cards.forEach((b, i) => {
        let drag = false, sx = 0, sy = 0, moved = false;
        b.addEventListener('pointerdown', (e) => { if (c.placed[i]) return; drag = true; moved = false; b.setPointerCapture(e.pointerId); const p = D.toStage(e); sx = p.x; sy = p.y; b.classList.add('drag'); gsap.killTweensOf(b); });
        b.addEventListener('pointermove', (e) => {
          if (!drag) return; const p = D.toStage(e); if (Math.hypot(p.x - sx, p.y - sy) > 6) moved = true;
          gsap.set(b, { x: p.x - sx, y: p.y - sy, rotation: 0 });
          const t = tierAt(p.x, p.y); tiers.forEach((e2, k) => e2.classList.toggle('hot', k === t));
        });
        const up = (e) => {
          if (!drag) return; drag = false; b.classList.remove('drag'); tiers.forEach((e2) => e2.classList.remove('hot'));
          const p = D.toStage(e), t = tierAt(p.x, p.y);
          if (!moved) { msg.innerHTML = `<b>${ALG.EU[i][0]}</b> — 카드를 끌어서 층 위에 놓아 보세요.`; c.layout(); return; }
          if (t < 0) { c.layout(); return; }
          if (ALG.place(i, t)) { c.placed[i] = true; b.classList.remove('bad'); D.sfx('bell'); msg.innerHTML = `<b>${ALG.EU[i][0]}</b> → ${t ? '고위험: 엄격한 투명성과 데이터 품질 관리' : '수용 불가능한 위험: 아예 금지'}`; c.layout(); }
          else { b.classList.add('bad'); D.sfx('thud'); msg.innerHTML = t === 2 ? `<b>${ALG.EU[i][0]}</b>은 위의 두 층 중 하나입니다. ` + HINT[ALG.EU[i][1]] : HINT[ALG.EU[i][1]]; c.layout(); gsap.fromTo(b, { x: -8 }, { x: 0, duration: 0.4, ease: 'elastic.out(1, 0.3)', delay: 0.4 }); }
        };
        b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.eu-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.eu-lead', el), { y: 24, opacity: 0, duration: 0.6 }, 0.3)
        .from(tiers, { y: (i) => -40 + i * 10, opacity: 0, stagger: 0.15, duration: 0.5, ease: 'back.out(1.6)' }, 0.5)
        .from($$('.eu-lab', el), { opacity: 0, y: 14, stagger: 0.12, duration: 0.4 }, 0.9)
        .from(tray, { opacity: 0, y: 30, duration: 0.5 }, 1.1)
        .from([$('.eu-hand', el), $('.eu-cnt', el), msg], { opacity: 0, y: 14, stagger: 0.1, duration: 0.4 }, 1.3);
      hl(tl, $('.eu-lead .hl', el), 0.9);
      const s1 = D.tl(); tap(s1, $('.eu-bx', el), 0, { rotation: -4 }); hl(s1, $('.eu-bx .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 08 책임의 화살 ═════════ */
  D.define('blame', {
    build(el, c) {
      const svg = $('.bm-svg', el), arr = $('.bm-arr', svg), head = $('.bm-head', svg), me = $('.bm-me', el), msg = $('.bm-msg', el), wall = $('.bm-wall', svg);
      wall.setAttribute('d', 'M1000 400V780');
      const OUT = 'M330 560C560 470 800 490 994 580', BACK = 'M994 580C840 720 560 740 330 620';
      const arr2 = S(svg, 'path', { class: 'bm-arr', d: BACK, pathLength: 1 });
      arr.setAttribute('d', OUT); arr.setAttribute('pathLength', 1);
      const H = (p, q) => { const L = p.getTotalLength(), a = p.getPointAtLength(L * q), b = p.getPointAtLength(Math.max(0, L * q - 10)), g = Math.atan2(a.y - b.y, a.x - b.x), r = 22; head.setAttribute('d', `M${a.x} ${a.y}L${a.x + Math.cos(g + 2.6) * r} ${a.y + Math.sin(g + 2.6) * r}L${a.x + Math.cos(g - 2.6) * r} ${a.y + Math.sin(g - 2.6) * r}Z`); };
      c.clear = () => { if (c.anim) c.anim.kill(); c.anim = null; gsap.set([arr, arr2], { strokeDasharray: '1 2', strokeDashoffset: 1.02 }); head.setAttribute('d', 'M0 0'); me.classList.remove('hit'); msg.innerHTML = '자율주행 알고리즘이 사고를 냈습니다. 책임은 누구에게 물어야 할까요?'; };
      c.shoot = () => {
        c.clear(); const o = { q: 0 }, o2 = { q: 0 };
        c.anim = gsap.timeline()
          .to(arr, { strokeDashoffset: 0, duration: 0.9, ease: 'power1.in' }, 0)
          .to(o, { q: 1, duration: 0.9, ease: 'power1.in', onUpdate() { H(arr, Math.max(0.02, o.q)); } }, 0)
          .call(() => { D.sfx('thud'); msg.innerHTML = '기계에게 화살을 쏘았지만 — <b>고통도 죄책감도</b> 느끼지 못하는 기계에게는 책임을 물을 수 없습니다.'; }, null, 0.9)
          .fromTo(wall, { strokeWidth: 18 }, { strokeWidth: 10, duration: 0.5 }, 0.9)
          .to(arr2, { strokeDashoffset: 0, duration: 1.0, ease: 'power2.inOut' }, 1.3)
          .to(o2, { q: 1, duration: 1.0, ease: 'power2.inOut', onUpdate() { H(arr2, Math.max(0.02, o2.q)); } }, 1.3)
          .call(() => { me.classList.add('hit'); D.sfx('bell'); msg.innerHTML = '결국 책임의 화살은 다시 <b>인간에게</b> 돌아옵니다.'; }, null, 2.3)
          .fromTo(me, { scale: 1.12 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' }, 2.3);
      };
      $('[data-act=shoot]', el).addEventListener('click', () => c.shoot());
      c.clear();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bm-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.bm-ill', el), { x: 120, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from(wall, { opacity: 0, duration: 0.4 }, 0.9)
        .from($('.bm-wl', el), { opacity: 0, y: 14, duration: 0.4 }, 1.0)
        .from(me, { y: 40, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 0.6)
        .from([$('.bm-ctl', el), msg], { y: 24, opacity: 0, stagger: 0.1, duration: 0.45 }, 1.1);
      const s1 = D.tl(); tap(s1, $('.bm-gap', el), 0, { rotation: 3 }); hl(s1, $('.bm-gap .hl', el), 0.5);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
    leave(el, c) { if (c.anim) c.anim.kill(); },
  });

  /* ═════════ 09 ISO 42001 ═════════ */
  D.define('iso', {
    build(el, c) {
      const svg = $('.is-loop', el), paper = $('.is-paper', el);
      const x = S(null, 'svg', { class: 'x', viewBox: '0 0 360 400' }); paper.appendChild(x);
      const xs = [S(x, 'path', { d: 'M30 40L330 360', pathLength: 1 }), S(x, 'path', { d: 'M330 40L30 360', pathLength: 1 })];
      const ahs = [30, 150, 270].map((deg) => {
        const a = ((deg - 90 + 60) * Math.PI) / 180, px = 450 + Math.cos(a) * 250, py = 350 + Math.sin(a) * 250, t = a + Math.PI / 2, r = 20;
        return S(svg, 'path', { class: 'ah', d: `M${px + Math.cos(t) * r} ${py + Math.sin(t) * r}L${px + Math.cos(t + 2.5) * r} ${py + Math.sin(t + 2.5) * r}L${px + Math.cos(t - 2.5) * r} ${py + Math.sin(t - 2.5) * r}Z` });
      });
      c.ring = $('.ring0', svg);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.is-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.is-paper i', el), { y: 80, opacity: 0, rotation: 0, stagger: 0.12, duration: 0.5, ease: 'back.out(1.8)' }, 0.4)
        .from($('.is-paper span', el), { opacity: 0, duration: 0.4 }, 0.9)
        .from($('.is-txt', el), { x: 40, opacity: 0, duration: 0.6 }, 0.8);
      hl(tl, $('.is-txt .hl', el), 1.3);
      gsap.set(xs, { strokeDashoffset: 1.02 });
      const s1 = D.tl();
      s1.to(xs, { strokeDashoffset: 0, stagger: 0.2, duration: 0.4, ease: 'power2.in' }, 0)
        .to($$('.is-paper i, .is-paper span', el), { opacity: 0.35, duration: 0.5 }, 0.6);
      pen(s1, c.ring, 0.3, { duration: 1.2 });
      s1.from(ahs, { opacity: 0, stagger: 0.15, duration: 0.3 }, 1.2);
      tap(s1, $$('.is-st', el), 0.5, { stagger: 0.35 });
      const s2 = D.tl(); s2.from($('.is-core', el), { scale: 0.7, autoAlpha: 0, duration: 0.5, ease: 'back.out(2)' }, 0); hl(s2, $('.is-core .hl', el), 0.5, { duration: 0.8 });
      return [tl, s1, s2];
    },
    live(el, c) {
      const dot = $('.is-dot', el); let t = 0, last = performance.now();
      const tick = () => {
        const now = performance.now(); t += Math.min(0.05, (now - last) / 1000); last = now;
        if (D.step < 1) { dot.style.opacity = 0; return; }
        const a = -Math.PI / 2 + t * 0.9; dot.setAttribute('cx', 450 + Math.cos(a) * 250); dot.setAttribute('cy', 350 + Math.sin(a) * 250); dot.style.opacity = 1;
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); dot.style.opacity = 0; };
    },
  });

  /* ═════════ 10 사람이 서는 자리 ═════════ */
  const GX = 860, BIN = 1590;
  D.define('gate', {
    build(el, c) {
      const box = $('.gt-types', el), svg = $('.gt-belt', el), msg = $('.gt-msg', el);
      c.jobs = ALG.jobs(22, 1000, 0.05);
      c.btns = ALG.TYPES.map(([t, , cr], k) => { const b = document.createElement('button'); b.className = 'gt-t' + (cr ? ' crit' : ''); b.dataset.k = k; b.innerHTML = `${t}<i>확인</i>`; box.appendChild(b); return b; });
      // 컨베이어
      const bot = S(svg, 'g', { class: 'bot' });
      S(bot, 'rect', { x: 10, y: 110, width: 100, height: 90, rx: 18 }); S(bot, 'circle', { cx: 60, cy: 70, r: 38 });
      S(bot, 'circle', { class: 'eye', cx: 46, cy: 66, r: 6 }); S(bot, 'circle', { class: 'eye', cx: 74, cy: 66, r: 6 });
      S(svg, 'text', { class: 'lbl', x: 60, y: 236, 'text-anchor': 'middle' }).textContent = 'AI';
      S(svg, 'path', { class: 'belt', d: 'M140 196H1520M140 224H1520' });
      for (let x = 160; x <= 1500; x += 90) S(svg, 'circle', { class: 'roll', cx: x, cy: 210, r: 11 });
      const hum = S(svg, 'g', { class: 'hum' });
      S(hum, 'circle', { cx: GX, cy: 36, r: 26 }); S(hum, 'path', { d: `M${GX - 40} 120C${GX - 40} 80 ${GX - 20} 66 ${GX} 66S${GX + 40} 80 ${GX + 40} 120Z` });
      S(svg, 'rect', { class: 'desk', x: GX - 90, y: 112, width: 180, height: 22, rx: 3 });
      S(svg, 'text', { class: 'lbl', x: GX + 104, y: 54 }).textContent = '사람 확인';
      S(svg, 'text', { class: 'lbl s', x: GX + 104, y: 82 }).textContent = '확인하고 승인';
      S(svg, 'rect', { class: 'bin', x: BIN - 64, y: 120, width: 128, height: 104, rx: 6 });
      S(svg, 'text', { class: 'lbl', x: BIN, y: 262, 'text-anchor': 'middle' }).textContent = '실행';
      c.items = S(svg, 'g');
      c.fx = S(svg, 'g');
      c.setGate = (g, preset) => {
        c.gated = g.slice();
        c.btns.forEach((b, k) => b.classList.toggle('on', c.gated[k]));
        const p = preset || Object.keys(ALG.PRESET).find((k) => ALG.PRESET[k].every((v, i) => v === c.gated[i]));
        $$('.gt-pre .chip', el).forEach((b) => b.classList.toggle('on', b.dataset.p === p));
        const R = ALG.gate(c.jobs, c.gated);
        $('.r0', el).textContent = fmt(R.reviewed); $('.r0s', el).textContent = `전체의 ${Math.round((R.reviewed / R.n) * 100)}%`;
        $('.r1', el).textContent = R.hours.toFixed(1); $('.r2', el).textContent = R.critMiss; $('.r3', el).textContent = R.minorMiss;
        if (p === 'none') msg.innerHTML = `모두 AI에게 맡기면 사람의 시간은 0 — 대신 치명적 실수 <b>${R.critMiss}건</b>이 그대로 실행됩니다.`;
        else if (p === 'crit') msg.innerHTML = `치명적인 결정만 사람이 확인하면, 사람은 전체 일의 <b>${Math.round((R.reviewed / R.n) * 100)}%</b>만 보고도 치명적 실수 <b>${R.critErr}건</b>을 모두 막습니다.`;
        else if (p === 'all') msg.innerHTML = `모두 사람이 확인하면 실수는 0 — 하지만 사람이 <b>${R.hours.toFixed(0)}시간</b>을 씁니다. AI의 속도를 거의 다 잃습니다.`;
        else msg.innerHTML = R.critMiss ? `사람이 비운 자리로 치명적 실수 <b>${R.critMiss}건</b>이 빠져나갑니다. 어떤 결정 앞에 사람을 세울지 — 그것이 설계입니다.` : `치명적 실수는 0건. 사람이 확인한 일은 <b>${fmt(R.reviewed)}건</b>(${R.hours.toFixed(1)}시간)입니다.`;
      };
      el.addEventListener('click', (e) => {
        const p = e.target.closest('.gt-pre .chip'), t = e.target.closest('.gt-t');
        if (p) { D.sfx('flip'); c.setGate(ALG.PRESET[p.dataset.p], p.dataset.p); }
        else if (t) { D.sfx('key'); const g = c.gated.slice(); g[+t.dataset.k] = !g[+t.dataset.k]; c.setGate(g); }
      });
      c.setGate(ALG.PRESET.crit, 'crit');
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.gt-pre', el), { y: 20, opacity: 0, duration: 0.45 }, 0.3)
        .from(box, { y: 20, opacity: 0, duration: 0.45 }, 0.4)
        .from(svg, { opacity: 0, duration: 0.6 }, 0.5)
        .from($$('.gt-read p', el), { y: 30, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.8)
        .from([msg, $('.gt-src', el)], { opacity: 0, duration: 0.5 }, 1.1);
      return [tl];
    },
    enter(el, c) { c.setGate(ALG.PRESET.crit, 'crit'); },
    live(el, c) {
      const live = []; let k = 0, next = 0.8, last = performance.now();
      const mk = (j) => {
        const g = S(c.items, 'g', { class: 'it' + (j.crit ? ' crit' : '') + (j.err ? ' err' : '') });
        S(g, 'rect', { x: -78, y: -22, width: 156, height: 44, rx: 5 });
        S(g, 'text', { x: 0, y: 7, 'text-anchor': 'middle' }).textContent = ALG.TYPES[j.k][0];
        S(g, 'path', { class: 'x', d: 'M64 -30l18 18M82 -30l-18 18' });
        return { g, j, x: 150, hold: 0, done: false };
      };
      const flash = (txt, x, cls) => { const t = S(c.fx, 'text', { class: cls, x, y: 104, 'text-anchor': 'middle' }); t.textContent = txt; gsap.fromTo(t, { y: 0, opacity: 1 }, { y: -40, opacity: 0, duration: 1.3, ease: 'power1.out', onComplete() { t.remove(); } }); };
      // 오류가 섞인 일이 자주 보이도록, 시연 띠에는 앞에서부터 고른 60건을 순서대로 흘린다(통계는 1,000건 전체로)
      const show = c.jobs.slice(0, 400).filter((j, i) => j.err || i % 4 === 0 || j.crit).slice(0, 60);
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (D.ctx[D.cur].tls[0].progress() < 0.7) return;
        next -= dt; if (next <= 0) { live.push(mk(show[k++ % show.length])); next = 0.75; }
        for (const it of live) {
          if (it.done) continue;
          if (c.gated[it.j.k] && !it.seen && it.x >= GX) { it.seen = true; it.x = GX; it.hold = 0.7; it.g.classList.add('held'); }
          if (it.hold > 0) {
            it.hold -= dt;
            if (it.hold <= 0) {
              it.g.classList.remove('held');
              if (it.j.err) { it.done = true; flash('반려', GX, 'ok'); D.sfx('key'); gsap.to(it.g, { y: 110, opacity: 0, duration: 0.4, onComplete() { it.g.remove(); } }); continue; }
            }
          } else it.x += 300 * dt;
          if (it.x >= BIN) {
            it.done = true; gsap.to(it.g, { opacity: 0, duration: 0.25, onComplete() { it.g.remove(); } });
            if (it.j.err) { flash(it.j.crit ? '사고!' : '실수', BIN, it.j.crit ? 'boom' : 'ok'); D.sfx(it.j.crit ? 'thud' : 'tick'); }
          } else gsap.set(it.g, { x: it.x, y: 174 });
        }
        for (let i = live.length - 1; i >= 0; i--) if (live[i].done) live.splice(i, 1);
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.items.innerHTML = ''; c.fx.innerHTML = ''; };
    },
  });

  /* ═════════ 11 리더의 질문 ═════════ */
  D.define('leader', {
    build(el, c) {
      const wall = $('.ld-wall', el), BW = 136, BH = 54, GAP = 6, HOLE = [[2, 3, '책임감'], [2, 4, '윤리']];
      c.bricks = []; c.holes = [];
      for (let r = 0; r < 5; r++) {
        const off = r % 2 ? -(BW + GAP) / 2 : 0;
        for (let i = 0; i < 9; i++) {
          const x = off + i * (BW + GAP), y = r * (BH + GAP);
          if (x > 1120 - 20) continue;
          const h = HOLE.find(([hr, hi]) => hr === r && hi === i);
          const w = Math.min(BW, 1120 - x), L = Math.max(0, x), WW = w - (L - x);
          const b = document.createElement(h ? 'button' : 'div');
          b.className = h ? 'ld-hole' : 'ld-br' + ((r * 7 + i * 3) % 5 === 0 ? ' k' : '');
          Object.assign(b.style, { left: L + 'px', top: y + 'px', width: WW + 'px' });
          if (h) { b.textContent = '빈틈'; b.dataset.w = h[2]; c.holes.push(b); } else c.bricks.push(b);
          wall.appendChild(b);
        }
      }
      c.fills = [];
      c.clear = () => { c.fills.forEach((f) => f.remove()); c.fills = []; c.holes.forEach((h) => { h.style.visibility = ''; }); };
      wall.addEventListener('click', (e) => {
        const h = e.target.closest('.ld-hole'); if (!h || h.dataset.done) return;
        const f = document.createElement('div'); f.className = 'ld-fill'; f.textContent = h.dataset.w;
        Object.assign(f.style, { left: h.style.left, top: h.style.top, width: h.style.width }); wall.appendChild(f); c.fills.push(f);
        h.style.visibility = 'hidden'; h.dataset.done = 1;
        gsap.from(f, { y: -260, rotation: -8, duration: 0.6, ease: 'bounce.out' }); D.sfx('thud');
        if (c.fills.length === 2) { gsap.fromTo($('.ld-txt .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.8, delay: 0.5 }); $('.ld-hand', el).textContent = '기술의 한계를, 사람의 몫으로 메운다'; }
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ld-pre', el), { opacity: 0, y: 14, duration: 0.5 }, 0.1)
        .add(D.typed($('.ld-q.q0 span', el), { dur: 0.8 }), 0.4);
      gsap.set($('.ld-q.q0 path', el), { strokeDashoffset: 1.02 });
      tl.to($('.ld-q.q0 path', el), { strokeDashoffset: 0, duration: 0.5, ease: 'power2.inOut' }, 1.7)
        .to($('.ld-q.q0', el), { opacity: 0.45, duration: 0.4 }, 2.2)
        .add(D.typed($('.ld-q.q1 span', el), { dur: 1.2 }), 2.2);
      const s2 = D.tl();
      s2.from(c.bricks.concat(c.holes), { y: -40, opacity: 0, stagger: { each: 0.012, from: 'random' }, duration: 0.4, ease: 'back.out(2)' }, 0)
        .from($('.ld-txt', el), { x: 40, autoAlpha: 0, duration: 0.6 }, 0.5)
        .from($('.ld-hand', el), { autoAlpha: 0, y: 14, duration: 0.5 }, 0.9);
      return [tl, s2];
    },
    enter(el, c) {
      c.clear(); c.holes.forEach((h) => { delete h.dataset.done; });
      $('.ld-hand', el).textContent = '빈틈을 눌러 채워 보세요';
      gsap.set($('.ld-txt .hl', el), { '--hl': '0%' });
    },
  });

  /* ═════════ 12 확률적 앵무새 ═════════ */
  D.define('parrot', {
    build(el) {
      const bs = $$('.pa-b', el);
      bs.forEach((b) => b.addEventListener('click', () => { b.classList.toggle('open'); D.sfx('flip'); }));
      const tl = D.tl(); kick(tl, el);
      tap(tl, $('.pa-paper', el), 0.2, { rotation: -6 });
      tl.from($$('.pa-por', el), { scale: 0.7, rotation: (i) => (i ? 6 : -6), opacity: 0, stagger: 0.15, duration: 0.6, clearProps: 'transform', ease: 'back.out(2)' }, 0.5)
        .from($('.pa-etc', el), { opacity: 0, duration: 0.4 }, 1.0)
        .from($('.pa-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.7)
        .from($('.pa-claim .no', el), { opacity: 0, x: -30, duration: 0.5 }, 1.1)
        .from($('.pa-claim .yes', el), { opacity: 0, x: -30, duration: 0.5 }, 1.4)
        .from($('.pa-bubbles', el), { y: 40, opacity: 0, duration: 0.6 }, 1.6)
        .from($('.pa-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.0);
      hl(tl, $('.pa-claim .hl', el), 1.8);
      const s1 = D.tl(); tap(s1, $('.pa-after', el), 0, { rotation: 2 }); hl(s1, $('.pa-after .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el) { $$('.pa-b', el).forEach((b) => b.classList.remove('open')); },
  });

  /* ═════════ 13 브뤼셀 효과 ═════════ */
  const MK = [[150, 160], [760, 150], [820, 400], [640, 540], [210, 470], [90, 320], [470, 110]];
  D.define('brussels', {
    build(el, c) {
      const svg = $('.br-lake', el), out = $('.br-out', el), ins = $$('.br-sl input', el);
      S(svg, 'ellipse', { class: 'water', cx: 450, cy: 330, rx: 440, ry: 280 });
      c.rp = [0, 1, 2, 3].map(() => S(svg, 'ellipse', { class: 'rp', cx: 430, cy: 320, rx: 1, ry: 1, opacity: 0 }));
      c.mk = MK.map(([x, y]) => {
        const g = S(svg, 'g', { class: 'mk' });
        S(g, 'circle', { cx: x, cy: y, r: 20 });
        const t = S(g, 'text', { class: 's', x, y: y + 46, 'text-anchor': 'middle' }); t.textContent = '자기 기준';
        return { g, t, d: Math.hypot(x - 430, (y - 320) * 1.5) };
      });
      const eu = S(svg, 'g', { class: 'eu' });
      S(eu, 'circle', { class: 'stone', cx: 430, cy: 320, r: 22 });
      S(eu, 'text', { x: 430, y: 380, 'text-anchor': 'middle' }).textContent = '브뤼셀 (EU)';
      c.calc = (quiet) => {
        const line = +ins[0].value, extra = +ins[1].value, R = ALG.brussels(line, extra), M = 340;
        $('b', ins[0].parentNode).textContent = `${line}억 원`; $('b', ins[1].parentNode).textContent = `${fmt(extra)}원`;
        const b0 = $('.bb.b0', el), b1 = $('.bb.b1', el);
        $('.x0', b0).style.width = (R.line / M) * 100 + '%'; $('.x1', b0).style.width = (R.eu / M) * 100 + '%';
        $('.x0', b1).style.width = '0%'; $('.x1', b1).style.width = (R.all / M) * 100 + '%';
        $('.v', b0).textContent = fmt(R.sep) + '억'; $('.v', b1).textContent = fmt(R.one) + '억';
        b0.classList.toggle('win', R.win === 'sep'); b1.classList.toggle('win', R.win === 'one');
        out.innerHTML = R.win === 'one'
          ? `하나로 만드는 쪽이 <b>${fmt(R.diff)}억 원</b> 쌉니다 → 가장 엄격한 유럽 기준이 나머지 시장까지 퍼져, 유럽의 법이 <b>사실상 표준</b>이 됩니다.`
          : `이번엔 따로 만드는 쪽이 <b>${fmt(R.diff)}억 원</b> 쌉니다. 유럽 기준을 맞추는 비용이 제품 1대에 <b>${fmt(R.even)}원</b>을 넘으면 물결이 멈춥니다.`;
        if (R.win !== c.win) {
          c.win = R.win;
          (c.dcs || []).forEach((d) => d.kill());
          c.dcs = c.mk.map((m) => gsap.delayedCall(R.win === 'one' && !quiet ? m.d / 900 : 0, () => { m.g.classList.toggle('on', c.win === 'one'); m.t.textContent = c.win === 'one' ? 'EU 기준' : '자기 기준'; }));
          c.rp.forEach((r) => r.classList.toggle('on', R.win === 'one'));
        }
      };
      ins.forEach((i) => i.addEventListener('input', () => c.calc()));
      c.reset = (anim) => {
        if (c.dc) c.dc.kill(); (c.dcs || []).forEach((d) => d.kill());
        ins[0].value = 100; ins[1].value = 2000; c.win = 'sep'; c.mk.forEach((m) => { m.g.classList.remove('on'); m.t.textContent = '자기 기준'; }); c.rp.forEach((r) => r.classList.remove('on'));
        if (anim) { c.calc(true); c.win = 'sep'; (c.dcs || []).forEach((d) => d.kill()); c.mk.forEach((m) => { m.g.classList.remove('on'); m.t.textContent = '자기 기준'; }); c.rp.forEach((r) => r.classList.remove('on')); c.dc = gsap.delayedCall(1.6, () => { c.win = 'sep'; c.calc(); }); } else { c.win = null; c.calc(true); }
      };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.br-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(svg, { opacity: 0, scale: 0.9, duration: 0.7, ease: 'back.out(1.4)' }, 0.3)
        .from($$('.br-calc > *', el), { x: 50, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.6);
      tap(tl, $('.br-who', el), 1.1, { rotation: -4 });
      tl.from($('.br-src', el), { opacity: 0, duration: 0.4 }, 1.3);
      const s1 = D.tl(); tap(s1, $$('.br-ex .ex', el), 0, { stagger: 0.2 });
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.reset(!atEnd); },
    leave(el, c) { if (c.dc) c.dc.kill(); },
    live(el, c) {
      const tws = c.rp.map((r, i) => gsap.fromTo(r, { attr: { rx: 20, ry: 14 }, opacity: 0.9 }, { attr: { rx: 470, ry: 300 }, opacity: 0, duration: 4, ease: 'power1.out', repeat: -1, delay: i }));
      return () => { tws.forEach((t) => t.kill()); gsap.set(c.rp, { opacity: 0 }); };
    },
  });

  /* ═════════ 14 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '책의 답은 조금 차갑습니다. 이것은 AI가 세상을 배우는 근본적인 방식에서 기인한 구조적인 한계라고요. 심박수의 변화나 손바닥에 맺히는 땀방울은 텍스트라는 그물에 걸려들지 않으니까요.',
        '우리는 본능적으로 알고 있습니다. 앵무새가 “사랑해”라고 말할 때 사랑의 감정을 느끼지 않듯, AI가 아무리 유려한 문장으로 첫사랑을 노래해도 그 떨림은 결코 알지 못한다는 것을요.',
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
