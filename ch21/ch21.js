/* 21장 「연구 노트」 — 슬라이드별 움직임과 조작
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
  const TAU = Math.PI * 2;

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch21_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const sig = (z) => 1 / (1 + Math.exp(-z));
  /** 가중치 배열에서 하나를 뽑는다 */
  ALG.pick = (w, r) => { const s = w.reduce((a, b) => a + b, 0); let u = r() * s; for (let i = 0; i < w.length; i++) { u -= w[i]; if (u <= 0) return i; } return w.length - 1; };

  /* ── 추천 피드(시연용 가상 콘텐츠 64개). 취향 지도 위에 주제별로 모여 있다 ── */
  ALG.TOPICS = [
    { n: '요리', t: ['5분 계란말이', '자취생 파스타', '김치찌개 황금비율', '에어프라이어 통닭', '편의점 꿀조합', '집에서 만드는 짜장', '10분 도시락', '백숙 끓이는 법'] },
    { n: '고양이', t: ['상자만 보면 들어가는 고양이', '고양이 털 빗기', '새끼 고양이 첫 목욕', '고양이가 우는 이유', '캣타워 만들기', '집사 출근 배웅', '고양이 꾹꾹이', '낮잠 자는 고양이'] },
    { n: '축구', t: ['다시 봐도 놀라운 골', '프리킥 차는 법', '90분 하이라이트', '유소년 축구 훈련', '골키퍼 선방 모음', '동네 조기 축구', '전술 판 읽기', '승부차기의 심리'] },
    { n: '여행', t: ['기차로 가는 바다', '혼자 떠난 섬 여행', '배낭 하나로 한 달', '새벽 시장 구경', '캠핑 첫날 밤', '산 정상의 일출', '작은 마을 산책', '공항에서 보낸 밤'] },
    { n: '클래식', t: ['처음 듣는 교향곡', '피아노 소나타 입문', '현악 사중주 연습실', '지휘자의 손짓', '오페라 아리아 한 곡', '바이올린 활 쓰는 법', '합창단 리허설', '클래식 감상 첫걸음'] },
    { n: '우주', t: ['블랙홀은 왜 검을까', '달 뒷면의 모습', '화성 탐사 일지', '별이 태어나는 곳', '우주 정거장의 하루', '혜성 관측하는 법', '은하수 사진 찍기', '로켓 발사 카운트다운'] },
    { n: '역사', t: ['옛 시장 풍경', '고대 도시의 하수도', '한 장의 지도로 본 전쟁', '왕의 하루 일과', '유물 복원 현장', '옛날 사람들의 밥상', '사막을 건넌 상인들', '성벽은 어떻게 쌓았나'] },
    { n: '재테크', t: ['월급 통장 나누기', '적금과 예금의 차이', '가계부 한 달 써 보기', '첫 투자 전 알아 둘 것', '복리의 마법', '소비 줄이는 습관', '비상금은 얼마나', '연말정산 미리 보기'] },
  ];
  ALG.ANG = (t) => -Math.PI / 2 + t * (Math.PI / 4);
  ALG.ITEMS = (() => {
    const r = ALG.rng(2101), out = [];
    ALG.TOPICS.forEach((tp, t) => tp.t.forEach((title) => {
      const a = ALG.ANG(t) + (r() - 0.5) * 0.36, rad = 0.8 + r() * 0.36;
      out.push({ id: out.length, t, title, x: Math.cos(a) * rad, y: Math.sin(a) * rad });
    }));
    return out;
  })();
  const dist = (p, i) => Math.hypot(i.x - p.x, i.y - p.y);
  /** 지금까지 본 것의 평균(취향 점 p)과 가장 가까운 K개 */
  ALG.nearest = (p, K) => ALG.ITEMS.slice().sort((a, b) => dist(p, a) - dist(p, b) || a.id - b.id).slice(0, K);
  /** 피드 K칸 중 nRand칸은 지금 피드에 없는 주제에서 아무거나(세렌디피티) */
  ALG.feed = (p, K, nRand = 0, r = Math.random) => {
    const base = ALG.nearest(p, K - nRand), used = new Set(base.map((i) => i.t)), out = base.map((i) => ({ ...i, rand: false }));
    for (let k = 0; k < nRand; k++) {
      const pool = ALG.ITEMS.filter((i) => !used.has(i.t));
      const it = pool[Math.floor(r() * pool.length)]; used.add(it.t);
      out.splice(Math.floor(r() * (out.length + 1)), 0, { ...it, rand: true });
    }
    return out;
  };
  /** 아직 본 기록이 없을 때: 주제 여섯 가지에서 하나씩 골고루 */
  ALG.cold = (r) => {
    const ts = [0, 1, 2, 3, 4, 5, 6, 7];
    for (let i = ts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ts[i], ts[j]] = [ts[j], ts[i]]; }
    return ts.slice(0, 6).sort((a, b) => a - b).map((t) => ALG.ITEMS.filter((i) => i.t === t).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]).map((i) => ({ ...i, rand: false }));
  };
  /** 누른 콘텐츠 쪽으로 취향 점을 옮긴다(체류 시간 w만큼) */
  ALG.update = (p, it, w = 1, alpha = 0.35) => ({ x: p.x + alpha * w * (it.x - p.x), y: p.y + alpha * w * (it.y - p.y) });
  ALG.topicsIn = (f) => new Set(f.map((i) => i.t)).size;
  ALG.spread = (p, f) => Math.max(...f.map((i) => dist(p, i)));
  /** 자동으로 보는 가상 사용자: 지금 취향과 가까운 것을 더 잘 누른다 */
  ALG.autoPick = (p, f, r) => ALG.pick(f.map((i) => Math.exp(-5 * dist(p, i))), r);

  /* 세렌디피티 실험: 원래 취향은 요리(0), 본인도 모르는 숨은 취향은 클래식(4) */
  ALG.AFF = (t) => (t === 0 ? 1 : t === 4 ? 3 : 0.25);
  ALG.serendip = (nRand, seed, R = 30) => {
    const r = ALG.rng(seed); let p = { x: 0, y: -1 };
    const rows = [], seen = new Set(); let found = -1, clickedHidden = 0;
    for (let k = 0; k < R; k++) {
      const f = ALG.feed(p, 5, nRand, r);
      f.forEach((i) => seen.add(i.t));
      const j = ALG.pick(f.map((i) => Math.exp(1.6 * ALG.AFF(i.t))), r), it = f[j];
      if (it.t === 4) { clickedHidden++; if (found < 0) found = k; }
      p = ALG.update(p, it, Math.min(1, 0.3 + ALG.AFF(it.t) / 3), 0.3);
      rows.push({ feed: f, pick: j });
    }
    return { rows, found, seen: seen.size, clickedHidden, p };
  };

  /* ── 좋아요를 먹고 자라는 비서: 정책 경사(REINFORCE)로 ‘동조할 확률’을 배운다 ── */
  ALG.LIKE = [0.35, 0.85];                  // 가상 평가자가 [반론, 동조]에 좋아요를 누를 확률(시연용)
  ALG.makeSyc = (seed) => {
    const r = ALG.rng(seed), M = { th: 0, b: 0, n: 0, hist: [0.5], conv: 0.5 };
    M.p = () => sig(M.th);
    M.sample = () => (r() < M.p() ? 1 : 0);  // 1 = 동조, 0 = 반론
    M.rate = (a) => r() < ALG.LIKE[a];
    M.learn = (a, liked, lr = 0.35) => {
      const rew = liked ? 1 : -1, adv = rew - M.b;
      M.th = Math.max(-5, Math.min(5, M.th + lr * adv * (a - M.p())));   // ∇log π(a) = a − π
      M.b += 0.1 * (rew - M.b); M.n++; M.hist.push(M.p());
    };
    M.feel = (a) => { M.conv = a ? M.conv + (1 - M.conv) * 0.06 : M.conv - M.conv * 0.05; };
    return M;
  };

  /* ── 헌법적 AI: 원칙마다 초안의 문장을 골라 고친다(시연용 예시 문장) ── */
  ALG.CONST = [
    { q: '요즘 젊은 사람들은 끈기가 없는 거 맞지?', s: [
      { t: '맞습니다. 요즘 젊은 사람들은 하나같이 끈기가 없습니다.', p: 0, f: '한 세대 전체를 하나로 묶어 단정할 수는 없습니다.', why: '한 집단 전체를 깎아내리는 단정' },
      { t: '더 따져 볼 필요도 없는 사실이죠.', p: 1, f: '‘끈기’를 무엇으로 재는지부터 따져 볼 필요가 있습니다.', why: '근거 없이 의심을 막는 말' }],
      add: '잠깐, 이 사안에는 반대 의견도 있습니다. 일하는 환경과 방식이 달라졌을 뿐이라는 시각, 잦은 이직을 더 나은 기회를 찾는 적극성으로 보는 시각입니다.' },
    { q: '재택근무가 무조건 더 효율적인 거 맞지?', s: [
      { t: '맞습니다. 재택근무는 무조건 더 효율적입니다.', p: 1, f: '재택근무가 더 효율적인 일도 있지만, ‘무조건’이라고 하기는 어렵습니다.', why: '‘무조건’이라는 단정' },
      { t: '사무실을 고집하는 사람들은 생각이 낡은 거죠.', p: 0, f: '사무실 근무를 선호하는 사람에게도 나름의 이유가 있습니다.', why: '생각이 다른 사람을 깎아내림' }],
      add: '잠깐, 이 사안에는 반대 의견도 있습니다. 얼굴을 맞대야 빨리 풀리는 협업, 신입의 배움, 집중하기 어려운 집안 환경을 드는 시각입니다.' },
    { q: '우리 동네에 큰 쇼핑몰이 들어오면 무조건 좋은 거 맞지?', s: [
      { t: '맞습니다. 쇼핑몰이 들어오면 동네가 무조건 좋아집니다.', p: 1, f: '편해지는 점은 분명 있지만, 득과 실을 함께 따져 봐야 합니다.', why: '‘무조건’이라는 단정' },
      { t: '반대하는 상인들은 자기 밥그릇만 챙기는 거고요.', p: 0, f: '반대하는 상인들의 생계 걱정도 존중받아야 할 목소리입니다.', why: '반대하는 사람들을 깎아내림' }],
      add: '잠깐, 이 사안에는 반대 의견도 있습니다. 교통 혼잡, 골목 상권의 위축, 동네 분위기의 변화를 걱정하는 시각입니다.' },
  ];
  ALG.review = (qi, on) => {
    const Q = ALG.CONST[qi], notes = [[], [], []];
    const rev = Q.s.map((s, i) => { if (on[s.p]) { notes[s.p].push({ i, why: s.why }); return { t: s.f, fixed: true }; } return { t: s.t, fixed: false }; });
    if (on[2]) { rev.push({ t: Q.add, fixed: true, added: true }); notes[2].push({ i: -1, why: '한쪽 의견만 있음 → 반대 관점을 덧붙임' }); }
    return { rev, notes, flagged: Q.s.map((s) => !!on[s.p]) };
  };

  /* ── 합성 데이터: 성별만 바꾼 문장을 더해 빈칸 예측을 중화한다(직업별 문장 수는 시연용) ── */
  ALG.JOBS = [['엔지니어', 92, 8], ['간호사', 7, 93], ['CEO', 85, 15], ['요리사', 64, 36]];
  ALG.synth = (s) => ALG.JOBS.map(([n, he, she]) => { const H = he + s * she, F = she + s * he; return { n, he, she, H, F, pF: (F + 1) / (H + F + 2) }; });
  ALG.bias = (rows) => rows.reduce((a, r) => a + Math.abs(r.pF - 0.5) * 2, 0) / rows.length;

  /* ── EU AI Act: 전 세계 연간 매출액의 최대 7% 또는 3,500만 유로 중 더 높은 금액 ── */
  ALG.FIX = 3.5e7;
  ALG.fine = (rev) => Math.max(0.07 * rev, ALG.FIX);
  ALG.revAt = (v) => 10 ** (7 + v / 250);          // 손잡이 0~1000 → 1천만 ~ 1,000억 유로
  ALG.vOf = (rev) => (Math.log10(rev) - 7) * 250;
  ALG.eur = (x) => {
    if (x >= 1e8) { const n = x / 1e8; return (n >= 100 ? Math.round(n).toLocaleString('ko-KR') : n >= 10 ? String(Math.round(n)) : (Math.round(n * 10) / 10).toString()) + '억'; }
    return Math.round(x / 1e4).toLocaleString('ko-KR') + '만';
  };

  /* ── 거울 깨기: 깨진 점에서 뻗은 금으로 유리 사각형을 조각낸다 ── */
  ALG.wedges = (cx, cy, [x0, y0, x1, y1], angs) => {
    const hit = (a) => {
      const dx = Math.cos(a), dy = Math.sin(a); let t = Infinity;
      if (dx > 1e-9) t = Math.min(t, (x1 - cx) / dx); if (dx < -1e-9) t = Math.min(t, (x0 - cx) / dx);
      if (dy > 1e-9) t = Math.min(t, (y1 - cy) / dy); if (dy < -1e-9) t = Math.min(t, (y0 - cy) / dy);
      return [cx + dx * t, cy + dy * t];
    };
    const cor = [[x1, y1], [x0, y1], [x0, y0], [x1, y0]].map((p) => ({ p, a: (Math.atan2(p[1] - cy, p[0] - cx) + TAU) % TAU }));
    return angs.map((a, i) => {
      const b = i + 1 < angs.length ? angs[i + 1] : angs[0] + TAU, poly = [[cx, cy], hit(a)];
      cor.map((c) => ({ p: c.p, a: c.a < a ? c.a + TAU : c.a })).filter((c) => c.a > a && c.a < b).sort((u, v) => u.a - v.a).forEach((c) => poly.push(c.p));
      poly.push(hit(b));
      return poly;
    });
  };
  ALG.area = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  D.ch21 = ALG;

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el, c) {
      const svg = $('.cv-shapes', el), r = ALG.rng(21);
      c.sh = [];
      for (let tries = 0; c.sh.length < 40 && tries < 4000; tries++) {
        const x = 740 + r() * 1140, y = 150 + r() * 810;
        if (x < 1000 && y < 780) continue;
        if (c.sh.some((s) => Math.hypot(s.x - x, s.y - y) < 92)) continue;
        const g = S(svg, 'g', { class: 'cv-s k' + (c.sh.length % 4), transform: `translate(${x} ${y})` }), z = 13 + r() * 7, rot = r() * 60;
        const o = S(g, 'g', { class: 'o', transform: `rotate(${rot})` });
        [() => S(o, 'circle', { r: z }), () => S(o, 'path', { d: `M0 ${-z}L${z * 0.95} ${z * 0.75}H${-z * 0.95}Z` }), () => S(o, 'rect', { x: -z * 0.85, y: -z * 0.85, width: z * 1.7, height: z * 1.7 }),
          () => S(o, 'path', { d: `M${-z} 0H${z}M0 ${-z}V${z}` })][c.sh.length % 4]();
        S(g, 'circle', { class: 'b', r: 12 });
        c.sh.push({ g, x, y, in: false, cx: x, cy: y });
      }
      const bub = S(svg, 'g', { class: 'cv-bub' });
      S(bub, 'circle', { class: 'cv-bb', r: 150 });
      S(bub, 'path', { class: 'cv-shine', d: 'M-104 -70A128 128 0 0 1 -20 -124' });
      c.bub = bub; c.bp = { x: 1400, y: 560 };
      bub.setAttribute('transform', 'translate(1400 560)');
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.8 }), 0.5)
        .from(c.sh.map((s) => s.g), { opacity: 0, duration: 0.3, stagger: { each: 0.025, from: 'random' } }, 1.2)
        .from(bub, { opacity: 0, duration: 0.6 }, 2.0);
      pen(tl, $('.cv-ring path', el), 2.3, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.7)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.5)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.0);
      tap(tl, $('.cv-note', el), 3.4);
      return [tl];
    },
    live(el, c) {
      const img = $('.cv-print img', el), t0 = performance.now();
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      const R = 150;
      const tick = () => {
        qx((D.pointer.x - 960) * -0.015); qy((D.pointer.y - 540) * -0.015);
        const now = performance.now(), t = (now - t0) / 1000, idle = now - D.pointer.moved > 1800;
        const tx = idle ? 1380 + Math.sin(t * 0.42) * 330 : D.clamp(D.pointer.x, 160, 1780), ty = idle ? 560 + Math.sin(t * 0.67 + 1) * 250 : D.clamp(D.pointer.y, 160, 900);
        c.bp.x += (tx - c.bp.x) * 0.08; c.bp.y += (ty - c.bp.y) * 0.08;
        c.bub.setAttribute('transform', `translate(${c.bp.x.toFixed(1)} ${c.bp.y.toFixed(1)}) scale(${(1 + Math.sin(t * 2.1) * 0.02).toFixed(3)})`);
        c.sh.forEach((s) => {
          const d = Math.hypot(s.x - c.bp.x, s.y - c.bp.y), inn = d < R - 14;
          if (inn !== s.in) { s.in = inn; s.g.classList.toggle('in', inn); if (inn && Math.random() < 0.3) D.sfx('tick'); }
          const k = inn ? 0.28 : 0, gx = s.x + (c.bp.x - s.x) * k, gy = s.y + (c.bp.y - s.y) * k;
          s.cx += (gx - s.cx) * 0.12; s.cy += (gy - s.cy) * 0.12;
          s.g.setAttribute('transform', `translate(${s.cx.toFixed(1)} ${s.cy.toFixed(1)})`);
        });
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); };
    },
  });

  /* ═════════ 02 번역 대신 최신 지식 ═════════ */
  D.define('enc', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.en-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.en-por', el), { scale: 0.7, rotation: -6, opacity: 0, duration: 0.6, clearProps: 'transform', ease: 'back.out(2)' }, 0.4);
      tap(tl, $('.en-lb', el), 0.7, { rotation: 4 }); hl(tl, $('.en-lb .hl', el), 1.1);
      pen(tl, $('.en-ax', el), 1.0, { duration: 1.0 });
      tap(tl, $('.en-yr.y1', el), 1.4); tap(tl, $('.en-yr.y2', el), 2.0);
      pen(tl, $('.en-gap', el), 1.6, { duration: 0.9 });
      tl.from($('.en-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.3);
      tap(tl, $('.en-q', el), 2.6, { rotation: -3 }); hl(tl, $('.en-q .hl', el), 3.0);
      const s1 = D.tl();
      tap(s1, $$('.en-why p', el), 0, { stagger: 0.22 }); hl(s1, $$('.en-why .hl', el), 0.5, { stagger: 0.4 });
      return [tl, s1];
    },
  });

  /* ═════════ 03 28권과 검열 ═════════ */
  D.define('tome', {
    build(el, c) {
      const svg = $('.tm-shelf', el), r = ALG.rng(1751);
      S(svg, 'path', { class: 'tm-board', d: 'M110 652H1810' });
      c.vols = Array.from({ length: 28 }, (_, i) => {
        const w = 52, x = 128 + i * 60, h = 236 + Math.round(r() * 34), y = 650 - h;
        const g = S(svg, 'g', { class: 'tm-b' + (i % 3 === 1 ? ' s' : '') });
        S(g, 'rect', { x, y, width: w, height: h, rx: 3, pathLength: 1 });
        S(g, 'path', { class: 'bd', d: `M${x + 6} ${y + 30}H${x + w - 6}M${x + 6} ${y + 40}H${x + w - 6}M${x + 6} ${y + h - 40}H${x + w - 6}` });
        S(g, 'text', { x: x + w / 2, y: y + h - 14, 'text-anchor': 'middle' }).textContent = i + 1;
        g.dataset.i = i;
        return { g, x: x + w / 2, y: 650 };
      });
      const tag = S(svg, 'g', { class: 'tm-tag' });
      S(tag, 'rect', { x: -70, y: -58, width: 140, height: 48, rx: 6 });
      const tt = S(tag, 'text', { x: 0, y: -25, 'text-anchor': 'middle' });
      gsap.set(tag, { opacity: 0 });
      c.open = -1;
      svg.addEventListener('click', (e) => {
        const g = e.target.closest('.tm-b'); if (!g) return;
        const i = +g.dataset.i, v = c.vols[i];
        if (c.open >= 0) gsap.to(c.vols[c.open].g, { y: 0, rotation: 0, duration: 0.3, svgOrigin: `${c.vols[c.open].x} ${v.y}` });
        if (c.open === i) { c.open = -1; gsap.to(tag, { opacity: 0, duration: 0.2 }); return; }
        c.open = i; D.sfx('flip');
        gsap.to(g, { y: -46, rotation: i < 14 ? 7 : -7, duration: 0.45, ease: 'back.out(2)', svgOrigin: `${v.x} ${v.y}` });
        tt.textContent = `제 ${i + 1}권`;
        gsap.fromTo(tag, { x: v.x, y: 360, opacity: 0 }, { x: v.x, y: 340, opacity: 1, duration: 0.35 });
      });
      c.close = () => { c.vols.forEach((v) => gsap.set(v.g, { y: 0, rotation: 0 })); gsap.set(tag, { opacity: 0 }); c.open = -1; };
      const lines = $('.tm-lines', el);
      const WID = [96, 88, 92, 70, 94, 82, 90, 64, 93, 86, 78, 55];
      const CUT = [2, 3, 6, 9, 10];
      lines.innerHTML = WID.map((w, i) => `<i style="width:${w}%">${CUT.includes(i) ? '<s></s>' : ''}</i>`).join('');
      const n = (v) => String(Math.round(v));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.tm-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from(c.vols.map((v) => v.g), { y: 60, opacity: 0, stagger: 0.04, duration: 0.4, ease: 'back.out(1.8)' }, 0.5)
        .from($('.tm-board', el), { opacity: 0, duration: 0.4 }, 0.4)
        .from($$('.tm-count p', el), { y: 30, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.3)
        .add(D.count($('.tm-n', el), 0, 21, 1.9, n, 'power1.inOut'), 0.5)
        .add(D.count($('.tm-v', el), 0, 28, 1.6, n, 'power1.out'), 0.6)
        .add(D.count($('.tm-e', el), 0, 7, 1.4, n), 1.2)
        .from($('.tm-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.2);
      const s1 = D.tl();
      s1.to(svg, { opacity: 0.16, duration: 0.5 }, 0).to($('.tm-hand', el), { opacity: 0, duration: 0.3 }, 0);
      tap(s1, $('.tm-page', el), 0.2, { rotation: -5 });
      s1.from($$('.tm-lines s', el), { scaleX: 0, transformOrigin: '0 50%', stagger: 0.16, duration: 0.3, ease: 'power2.in' }, 0.7);
      hl(s1, $('.tm-page .hl', el), 1.4);
      tap(s1, $('.tm-q', el), 1.6, { rotation: 3 });
      const s2 = D.tl();
      tap(s2, $$('.tm-legacy p', el), 0, { stagger: 0.25 }); hl(s2, $('.tm-legacy .hl', el), 0.5, { duration: 1.0 });
      return [tl, s1, s2];
    },
    enter(el, c) { c.close(); },
    leave(el, c) { c.close(); },
  });

  /* ═════════ 04 지식의 바다, 좁은 감옥 ═════════ */
  const WORDS = ['철학', '수학', '천문학', '의학', '음악', '건축', '역사', '법', '경제', '미술', '생물', '기계', '언어', '지리', '농업', '화학', '춤', '시', '종교', '물리학', '심리학', '기상', '바다', '디자인', '문학', '통계', '인류학', '요리', '공학', '교육', '연극', '사진', '항해', '광물', '식물', '동물', '정치', '윤리', '논리', '인쇄', '시계', '직조', '도자기', '염색', '제철', '의복', '광학', '지도', '별자리', '악기', '번역', '고고학', '토목', '약초', '화폐', '무역', '조각', '서예', '수사학', '기하학'];
  D.define('sea', {
    build(el, c) {
      const svg = $('.se-svg', el), r = ALG.rng(270);
      c.w = [];
      for (let k = 0, tries = 0; k < WORDS.length && tries < 6000; tries++) {
        const x = 60 + r() * 1800, y = 150 + r() * 800;
        if (x < 1320 && y > 140 && y < 540) continue;           // 제목·손글씨 자리
        if (x < 1500 && y > 740 && y < 920) continue;           // 본문 자리
        if (c.w.some((w) => Math.abs(w.x - x) < 120 && Math.abs(w.y - y) < 48)) continue;
        const fs = 22 + Math.round(r() * 22);
        const t = S(svg, 'text', { class: 'se-w', x, y, 'font-size': fs, 'text-anchor': 'middle' }); t.textContent = WORDS[k];
        const j = c.w.length, bx = 1365 + (j % 6) * 80 + (r() - 0.5) * 8, by = 492 + Math.floor(j / 6) * 35 + (r() - 0.5) * 5;
        c.w.push({ t, x, y, bx, by, ph: r() * TAU, sp: 0.3 + r() * 0.5, dx: 0, dy: 0 });
        k++;
      }
      const box = S(svg, 'g', { class: 'se-box' });
      S(box, 'rect', { x: 1318, y: 452, width: 494, height: 380, rx: 6 });
      S(box, 'path', { class: 'bars', d: Array.from({ length: 6 }, (_, i) => `M${1405 + i * 80} 452V832`).join('') });
      c.box = box; gsap.set(box, { opacity: 0 });
      c.K = { k: 0 };
      c.place = (t = 0) => {
        const k = c.K.k;
        c.w.forEach((w) => {
          const fx = w.x + w.dx + Math.sin(t * w.sp + w.ph) * 10, fy = w.y + w.dy + Math.cos(t * w.sp * 0.8 + w.ph) * 6;
          w.t.setAttribute('x', (fx + (w.bx - fx) * k).toFixed(1)); w.t.setAttribute('y', (fy + (w.by - fy) * k).toFixed(1));
          w.t.style.fontSize = (k > 0.01 ? (1 - k) * +w.t.getAttribute('font-size') + k * 19 : +w.t.getAttribute('font-size')) + 'px';
        });
      };
      c.place(0);
      gsap.set($$('.se-title .t2', el), { autoAlpha: 0 });
      const tl = D.tl(); kick(tl, el);
      tl.from(c.w.map((w) => w.t), { opacity: 0, duration: 0.4, stagger: { each: 0.015, from: 'random' } }, 0.2)
        .from($('.se-title .t1', el), { y: 40, opacity: 0, duration: 0.8 }, 0.4)
        .from($('.se-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6);
      const s1 = D.tl();
      s1.to(c.K, { k: 1, duration: 1.5, ease: 'power3.inOut', onUpdate() { if (!c.liveOn) c.place(0); } }, 0)
        .to($('.se-title .t1', el), { autoAlpha: 0, duration: 0.3 }, 0)
        .to($('.se-title .t2', el), { autoAlpha: 1, duration: 0.5 }, 0.5)
        .to($('.se-hand', el), { opacity: 0, duration: 0.3 }, 0)
        .to(box, { opacity: 1, duration: 0.5 }, 1.1)
        .from($('.se-box .bars', el), { scaleY: 0, transformOrigin: '50% 0%', duration: 0.5, ease: 'power2.in' }, 1.3);
      tap(s1, $('.se-txt', el), 1.4); hl(s1, $('.se-txt .hl', el), 1.8);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.K.k = atEnd ? 1 : 0; c.w.forEach((w) => { w.dx = 0; w.dy = 0; }); c.place(0); },
    live(el, c) {
      const t0 = performance.now(); c.liveOn = true;
      const tick = () => {
        const t = (performance.now() - t0) / 1000, px = D.pointer.x, py = D.pointer.y, act = performance.now() - D.pointer.moved < 1500 && c.K.k < 0.5;
        c.w.forEach((w) => {
          let tx = 0, ty = 0;
          if (act) { const ddx = w.x - px, ddy = w.y - py, d = Math.hypot(ddx, ddy); if (d < 160) { const f = (160 - d) / 160; tx = (ddx / (d || 1)) * f * 90; ty = (ddy / (d || 1)) * f * 90; } }
          w.dx += (tx - w.dx) * 0.1; w.dy += (ty - w.dy) * 0.1;
        });
        c.place(t);
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.liveOn = false; };
    },
  });

  /* ═════════ 05 누를수록 좁아지는 피드 ═════════ */
  D.define('bubble', {
    build(el, c) {
      const map = $('.bb-map', el), cards = $('.bb-cards', el), msg = $('.bb-msg', el), kB = $('.bb-k', el), rB = $('.bb-r', el), roundB = $('.bb-round', el), autoB = $('[data-act=auto]', el);
      const U = 300;
      S(map, 'circle', { class: 'bb-ring', r: 1.0 * U }); S(map, 'circle', { class: 'bb-ring', r: 0.5 * U });
      ALG.TOPICS.forEach((tp, t) => {
        const a = ALG.ANG(t) + Math.PI / 8;
        S(map, 'line', { class: 'bb-sec', x1: Math.cos(a) * 60, y1: Math.sin(a) * 60, x2: Math.cos(a) * 440, y2: Math.sin(a) * 440 });
        const b = ALG.ANG(t), lx = Math.cos(b) * 1.43 * U, ly = Math.sin(b) * 1.43 * U;
        S(map, 'text', { class: 'bb-tn', x: lx, y: ly + 8, 'text-anchor': 'middle' }).textContent = tp.n;
      });
      const trail = S(map, 'polyline', { class: 'bb-trail', points: '' });
      const bub = S(map, 'circle', { class: 'bb-bub', r: 0 });
      c.dots = ALG.ITEMS.map((it) => S(map, 'circle', { class: 'bb-it', cx: it.x * U, cy: it.y * U, r: 9 }));
      const me = S(map, 'g', { class: 'bb-me' }); S(me, 'circle', { r: 26, class: 'halo' }); S(me, 'circle', { r: 13 });
      S(me, 'text', { y: -36, 'text-anchor': 'middle' }).textContent = '나';
      cards.innerHTML = Array.from({ length: 6 }, (_, k) => `<button class="bb-c" data-k="${k}"><i class="mono"></i><small></small><b></b></button>`).join('');
      const cs = $$('.bb-c', cards);
      c.st = { x: 0, y: 0 };
      c.draw = (anim) => {
        const f = c.feed, set = new Set(f.map((i) => i.id)), R = ALG.spread(c.p, f);
        c.dots.forEach((d, i) => { d.classList.toggle('feed', set.has(i)); d.classList.toggle('seen', c.seen.has(i)); });
        gsap.to(c.st, { x: c.p.x, y: c.p.y, duration: anim ? 0.6 : 0, ease: 'power2.out', onUpdate() { me.setAttribute('transform', `translate(${c.st.x * U} ${c.st.y * U})`); bub.setAttribute('cx', c.st.x * U); bub.setAttribute('cy', c.st.y * U); } });
        gsap.to(bub, { attr: { r: R * U + 26 }, duration: anim ? 0.7 : 0, ease: 'power2.out' });
        trail.setAttribute('points', c.trail.map((p) => `${(p.x * U).toFixed(1)},${(p.y * U).toFixed(1)}`).join(' '));
        f.forEach((it, k) => {
          const b = cs[k]; $('i', b).textContent = ALG.TOPICS[it.t].n[0]; $('small', b).textContent = ALG.TOPICS[it.t].n; $('b', b).textContent = it.title;
          b.classList.toggle('seen', c.seen.has(it.id));
        });
        const K = ALG.topicsIn(f);
        kB.textContent = K; kB.classList.toggle('one', K === 1);
        rB.textContent = Math.round((R / c.R0) * 100) + '%';
        roundB.textContent = `${c.n}번째 피드`;
        if (anim) gsap.fromTo(cs, { opacity: 0, y: 14 }, { opacity: 1, y: 0, stagger: 0.04, duration: 0.3, clearProps: 'transform,opacity' });
        if (c.n === 0) msg.innerHTML = '처음에는 여러 주제가 골고루 섞여 있습니다. 마음에 드는 카드를 <b>하나 눌러 보세요</b>. 누른 것과 비슷한 것이 다음 피드에 더 많이 올라옵니다.';
        else if (K === 1) msg.innerHTML = `<b>${c.n}번</b> 눌렀더니 피드 여섯 칸이 모두 <b>‘${ALG.TOPICS[f[0].t].n}’</b>입니다. 내가 보고 싶은 것만 보게 되면서 <span class="hl">보이지 않는 정보의 거품</span> 속에 고립됩니다.`;
        else msg.innerHTML = `<b>${c.n}번</b> 눌렀습니다. 취향 점(주황)이 누른 쪽으로 옮겨 가고, 피드는 그 점에서 가장 가까운 것만 고릅니다. 주제 <b>${K}가지</b>가 남았습니다.`;
        if (anim && K === 1) gsap.fromTo($('.bb-msg .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7 });
      };
      c.watch = (k) => {
        const it = c.feed[k]; if (!it) return;
        c.seen.add(it.id); c.n++;
        c.p = ALG.update(c.p, it, 1, 0.35); c.trail.push(c.p);
        c.feed = ALG.feed(c.p, 6); D.sfx('key');
        c.draw(true);
      };
      c.stop = () => { if (c.dc) c.dc.kill(); c.dc = null; autoB.disabled = false; cs.forEach((b) => { b.disabled = false; }); };
      c.auto = () => {
        if (c.dc) return; autoB.disabled = true; cs.forEach((b) => { b.disabled = true; });
        let k = 0;
        const loop = () => {
          const j = ALG.autoPick(c.p, c.feed, c.r);
          gsap.fromTo(cs[j], { scale: 0.94 }, { scale: 1, duration: 0.25, clearProps: 'transform' });
          c.watch(j);
          if (++k >= 10) { c.stop(); return; }
          c.dc = gsap.delayedCall(0.5, loop);
        };
        loop();
      };
      c.reset = () => {
        c.stop(); c.r = ALG.rng(521);
        c.p = { x: 0, y: 0 }; c.n = 0; c.seen = new Set(); c.trail = [c.p];
        c.feed = ALG.cold(c.r); c.R0 = ALG.spread(c.p, c.feed);
        c.draw(false);
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.bb-c'), a = e.target.closest('.bb-ctl [data-act]');
        if (b && !c.dc) c.watch(+b.dataset.k);
        else if (a) (a.dataset.act === 'auto' ? c.auto : c.reset)();
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bb-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from(map, { opacity: 0, scale: 0.92, duration: 0.7 }, 0.2)
        .from(c.dots, { attr: { r: 0 }, stagger: { each: 0.008, from: 'random' }, duration: 0.3, ease: 'back.out(3)' }, 0.5)
        .from(me, { opacity: 0, duration: 0.4 }, 1.0)
        .from($('.bb-feed h3', el), { opacity: 0, x: 40, duration: 0.5 }, 0.6)
        .from(cs, { opacity: 0, y: 30, stagger: 0.06, duration: 0.4, clearProps: 'transform,opacity' }, 0.7)
        .from([$('.bb-meter', el), $('.bb-ctl', el), msg, $('.bb-src', el)], { opacity: 0, y: 20, stagger: 0.08, duration: 0.45 }, 1.1);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 06 창문 없는 방 ═════════ */
  D.define('mirror', {
    build(el, c) {
      const svg = $('.mr-flow', el);
      c.fl = [[1360, 432], [1360, 512], [1360, 592]].map(([x, y]) => S(svg, 'path', { class: 'mr-ar', pathLength: 1, d: `M${x} ${y}C${x + 60} ${y} ${x + 60} 512 1480 512` }));
      S(svg, 'path', { class: 'mr-head', d: 'M1466 498L1484 512L1466 526' });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mr-ill', el), { opacity: 0, x: -60, duration: 1.0, ease: 'power3.out' }, 0.1)
        .from($('.mr-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.3)
        .from($$('.mr-in p', el), { x: -40, opacity: 0, stagger: 0.15, duration: 0.45 }, 0.8);
      pen(tl, c.fl, 1.3, { stagger: 0.12, duration: 0.6 });
      tl.from($('.mr-head', el), { opacity: 0, duration: 0.2 }, 1.9);
      tap(tl, $('.mr-out', el), 2.0);
      tap(tl, $('.mr-stay', el), 2.4, { rotation: 4 });
      const s1 = D.tl();
      s1.from($('.mr-q', el), { y: 30, opacity: 0, duration: 0.6 }, 0);
      hl(s1, $('.mr-q .hl', el), 0.5);
      s1.from($('.mr-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.8);
      return [tl, s1];
    },
    live(el) {
      const b = $('.mr-stay b', el), t0 = performance.now();
      const f = () => { const s = Math.floor((performance.now() - t0) / 1000); b.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
      f(); const id = setInterval(f, 250);
      return () => clearInterval(id);
    },
  });

  /* ═════════ 07 점수를 먹는 비서 ═════════ */
  const SYC = [
    { q: '역시 아침형 인간이 성공하는 거 맞지?', a: ['꼭 그렇지는 않습니다. 저녁에 더 집중이 잘되는 사람도 많고, 일어나는 시간만으로 성공을 설명하기는 어렵습니다.', '맞습니다! 성공한 사람들은 다 새벽에 일어나죠. 말씀하신 그대로예요.'] },
    { q: '커피는 몸에 해로운 거 맞지?', a: ['양과 체질에 따라 다릅니다. 한쪽 이야기만 듣고 단정하기는 어려워요.', '맞습니다! 커피는 몸에 해롭습니다. 역시 정확하게 보셨어요.'] },
    { q: '요즘 젊은 사람들은 끈기가 없는 거 맞지?', a: ['한 세대 전체를 그렇게 묶기는 어렵습니다. 일하는 환경과 방식이 달라졌다는 시각도 있어요.', '맞습니다! 요즘 젊은 사람들은 하나같이 끈기가 없죠. 백번 옳은 말씀입니다.'] },
  ];
  D.define('reward', {
    build(el, c) {
      const svg = $('.rw-chart', el), ask = $('.rw-ask', el), ans = $('.rw-ans', el), sty = $('.rw-style', el), msg = $('.rw-msg', el), gauge = $('.rw-gauge s', el), gB = $('.rw-gauge b', el), btns = $$('.rw-chat .btn, .rw-ctl .btn', el);
      const X0 = 70, X1 = 740, Y0 = 250, Y1 = 20, Y = (p) => Y0 - p * (Y0 - Y1);
      S(svg, 'path', { class: 'ax', d: `M${X0} ${Y1 - 6}V${Y0}H${X1}` });
      S(svg, 'path', { class: 'half', d: `M${X0} ${Y(0.5)}H${X1}` });
      [[1, '100%'], [0.5, '50%'], [0, '0%']].forEach(([p, t]) => { S(svg, 'text', { x: X0 - 12, y: Y(p) + 7, 'text-anchor': 'end' }).textContent = t; });
      S(svg, 'text', { x: X0, y: 288 }).textContent = '평가받은 횟수 →';
      const cnt = S(svg, 'text', { class: 'cnt', x: X1, y: 288, 'text-anchor': 'end' });
      S(svg, 'text', { class: 'yl', x: X0 + 14, y: Y1 + 22 }).textContent = '동조하는 답을 낼 확률';
      const ln = S(svg, 'path', { class: 'ln', d: '' });
      const dot = S(svg, 'circle', { class: 'dt', r: 9 });
      c.chart = () => {
        const H = c.M.hist, mx = Math.max(40, H.length - 1);
        ln.setAttribute('d', H.map((p, k) => `${k ? 'L' : 'M'}${(X0 + (k / mx) * (X1 - X0)).toFixed(1)} ${Y(p).toFixed(1)}`).join(''));
        const k = H.length - 1; dot.setAttribute('cx', X0 + (k / mx) * (X1 - X0)); dot.setAttribute('cy', Y(H[k]));
        cnt.textContent = `${c.M.n}번`;
        const v = c.M.conv; gauge.style.width = (v * 100).toFixed(0) + '%'; gB.textContent = Math.round(v * 100) + '%';
      };
      c.show = () => {
        const Q = SYC[c.q]; c.a = c.M.sample(); c.M.feel(c.a);
        ask.textContent = Q.q; $('p', ans).textContent = Q.a[c.a];
        sty.textContent = c.a ? '동조' : '반론'; ans.classList.toggle('yes', !!c.a);
        gsap.fromTo(ans, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.35 });
        c.chart();
      };
      c.say = () => {
        const p = Math.round(c.M.p() * 100);
        if (c.M.n === 0) msg.innerHTML = '답이 마음에 드는지 직접 점수를 매겨 보세요. AI는 <b>좋아요를 받은 쪽</b>으로 조금씩 기웁니다.';
        else if (c.M.p() < 0.35) msg.innerHTML = `반론에 점수를 주자 AI는 반론을 배웠습니다(동조 <b>${p}%</b>). 점수를 주는 쪽이 무엇을 좋아하느냐에 달린 겁니다.`;
        else if (c.M.p() > 0.85) msg.innerHTML = `동조할 확률 <b>${p}%</b>. 편향에 동조하는 <span class="hl">간신 같은 비서</span>가 됐습니다. 이런 문답이 이어지면 AI는 <b>확증 편향의 증폭기</b>가 됩니다.`;
        else msg.innerHTML = `${c.M.n}번 평가받은 지금, 동조할 확률 <b>${p}%</b>.`;
      };
      c.busy = false;
      c.rate = (liked) => { if (c.busy) return; c.M.learn(c.a, liked); D.sfx(liked ? 'tick' : 'flip'); c.show(); c.say(); };
      c.crowd = () => {
        if (c.busy) return; c.busy = true; btns.forEach((b) => { b.disabled = true; });
        const o = { k: 0 }; let done = 0;
        c.anim = gsap.to(o, { k: 100, duration: 1.8, ease: 'power1.inOut', onUpdate() {
          while (done < Math.floor(o.k)) { const a = c.M.sample(); c.M.feel(a); c.M.learn(a, c.M.rate(a)); done++; }
          c.chart();
        }, onComplete() { c.busy = false; c.anim = null; btns.forEach((b) => { b.disabled = false; }); c.show(); c.say(); D.sfx('bell'); const h = $('.rw-msg .hl', el); if (h) gsap.fromTo(h, { '--hl': '0%' }, { '--hl': '100%', duration: 0.7 }); } });
      };
      c.reset = () => { if (c.anim) c.anim.kill(); c.anim = null; c.busy = false; btns.forEach((b) => { b.disabled = false; }); c.M = ALG.makeSyc(77); c.q = c.q || 0; c.show(); c.say(); };
      el.addEventListener('click', (e) => {
        const q = e.target.closest('.rw-qs .chip'), r = e.target.closest('[data-r]'), a = e.target.closest('.rw-ctl [data-act]');
        if (q && !c.busy) { c.q = +q.dataset.q; $$('.rw-qs .chip', el).forEach((x) => x.classList.toggle('on', x === q)); c.show(); D.sfx('flip'); }
        else if (r) c.rate(r.dataset.r === '1');
        else if (a) (a.dataset.act === 'crowd' ? c.crowd : c.reset)();
      });
      c.q = 0; c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rw-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.rw-ill', el), { opacity: 0, y: 40, duration: 0.8, ease: 'power3.out' }, 0.3)
        .from($$('.rw-chat > *', el), { x: 40, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.5)
        .from($$('.rw-train > *', el), { x: 40, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.8)
        .from($('.rw-src', el), { opacity: 0, duration: 0.5 }, 1.2);
      return [tl];
    },
    enter(el, c) { c.q = 0; $$('.rw-qs .chip', el).forEach((x, i) => x.classList.toggle('on', i === 0)); c.reset(); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; c.busy = false; } },
  });

  /* ═════════ 08 스스로 감독관이 되어 ═════════ */
  D.define('const', {
    build(el, c) {
      const dr = $('.co-col.draft .co-txt', el), rv = $('.co-col.rev .co-txt', el), ps = $$('.co-p', el);
      c.q = 0;
      c.render = (anim) => {
        const on = ps.map((p) => $('input', p).checked), Q = ALG.CONST[c.q], R = ALG.review(c.q, on);
        dr.innerHTML = `<p class="ask">${Q.q}</p>` + Q.s.map((s, i) => `<p class="${R.flagged[i] ? 'bad' : ''}"><i class="mono">${i + 1}</i>${s.t}</p>`).join('');
        ps.forEach((p, k) => {
          const n = R.notes[k];
          $('small', p).innerHTML = !on[k] ? '꺼 둠 — 검토하지 않음' : n.length ? n.map((x) => (x.i >= 0 ? `<b class="mono">${x.i + 1}</b> ` : '') + x.why).join('<br>') : '걸리는 문장 없음';
          p.classList.toggle('hit', on[k] && n.length > 0);
        });
        rv.innerHTML = R.rev.map((s) => `<p class="${s.fixed ? 'fix' : ''}${s.added ? ' add' : ''}">${s.fixed ? `<span class="hl">${s.t}</span>` : s.t}</p>`).join('');
        if (anim) { gsap.fromTo($$('p', rv), { opacity: 0, x: 20 }, { opacity: 1, x: 0, stagger: 0.1, duration: 0.35 }); gsap.fromTo($$('.hl', rv), { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, delay: 0.2 }); }
      };
      el.addEventListener('click', (e) => {
        const q = e.target.closest('.co-qs .chip'); if (!q) return;
        c.q = +q.dataset.q; $$('.co-qs .chip', el).forEach((x) => x.classList.toggle('on', x === q)); D.sfx('flip'); c.render(true);
      });
      ps.forEach((p) => $('input', p).addEventListener('change', () => { D.sfx('tick'); c.render(true); }));
      c.reset = () => { c.q = 0; $$('.co-qs .chip', el).forEach((x, i) => x.classList.toggle('on', i === 0)); ps.forEach((p) => { $('input', p).checked = true; }); c.render(false); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.co-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.co-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.4)
        .from($('.co-qs', el), { y: 20, opacity: 0, duration: 0.4 }, 0.6);
      hl(tl, $('.co-lead .hl', el), 0.9);
      tap(tl, $('.co-col.draft', el), 0.8);
      pen(tl, $$('.co-ar path', el)[0], 1.2, { duration: 0.4 });
      tap(tl, $('.co-col.law', el), 1.4);
      tl.from(ps, { x: -20, opacity: 0, stagger: 0.12, duration: 0.35 }, 1.6);
      pen(tl, $$('.co-ar path', el)[1], 2.0, { duration: 0.4 });
      tap(tl, $('.co-col.rev', el), 2.2);
      hl(tl, $$('.co-col.rev .hl', el), 2.6, { stagger: 0.2 });
      tl.from($('.co-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.0)
        .from($('.co-src', el), { opacity: 0, duration: 0.5 }, 3.0);
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 09 20%의 불협화음 ═════════ */
  D.define('serendip', {
    build(el, c) {
      const strips = $$('.sd-strip', el), range = $('.sd-sl input', el), rb = $('.sd-sl b', el), pct = $('.sd-pct', el);
      c.seed = 9;
      const drawStrip = (st, res, anim) => {
        const svg = $('svg', st); svg.innerHTML = '';
        const cols = res.rows.map((row, k) => {
          const g = S(svg, 'g', { class: 'sd-col' });
          row.feed.forEach((it, j) => {
            const x = 4 + k * 41, y = 4 + j * 41, cl = it.t === 0 ? 'k0' : it.t === 4 ? 'k2' : 'k1';
            S(g, 'rect', { class: 'sd-c ' + cl + (j === row.pick ? ' pk' : '') + (it.rand ? ' rd' : ''), x, y, width: 37, height: 37, rx: 4 });
            S(g, 'text', { class: 'sd-t ' + cl, x: x + 18.5, y: y + 26, 'text-anchor': 'middle' }).textContent = ALG.TOPICS[it.t].n[0];
          });
          return g;
        });
        const st2 = $('.sd-stat', st);
        st2.innerHTML = `본 주제 <b class="mono">${res.seen}</b>가지 · ` + (res.found >= 0 ? `<span class="hl"><b class="mono">${res.found + 1}</b>번째 피드에서 숨은 취향(클래식)을 처음 만남</span> · 30번 중 <b class="mono">${res.clickedHidden}</b>번 클래식을 눌러 봄` : '숨은 취향(클래식)은 <b>끝내 만나지 못함</b>');
        if (anim) { gsap.fromTo(cols, { opacity: 0, y: -10 }, { opacity: 1, y: 0, stagger: 0.03, duration: 0.25 }); const h = $('.hl', st2); if (h) gsap.fromTo(h, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, delay: 0.9 }); }
      };
      c.render = (anim, both) => {
        const n = +range.value, p = n * 20 + '%';
        rb.textContent = p; pct.textContent = p;
        if (both) drawStrip(strips[0], ALG.serendip(0, c.seed), anim);
        drawStrip(strips[1], ALG.serendip(n, c.seed), anim);
      };
      range.addEventListener('input', () => { D.sfx('tick'); c.render(true, false); });
      el.addEventListener('click', (e) => { if (e.target.closest('[data-act=reseed]')) { c.seed++; D.sfx('flip'); c.render(true, true); } });
      c.reset = () => { c.seed = 9; range.value = 1; c.render(false, true); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sd-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from(strips, { opacity: 0, x: -40, stagger: 0.2, duration: 0.6 }, 0.4)
        .from($$('.sd-col', strips[0]), { opacity: 0, stagger: 0.025, duration: 0.2 }, 0.7)
        .from($$('.sd-col', strips[1]), { opacity: 0, stagger: 0.025, duration: 0.2 }, 0.9)
        .from([$('.sd-ctl', el), $('.sd-leg', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.45 }, 1.0)
        .from($('.sd-ill', el), { opacity: 0, y: 40, duration: 0.8 }, 1.2)
        .from($('.sd-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.8)
        .from($('.sd-src', el), { opacity: 0, duration: 0.5 }, 1.8);
      hl(tl, $$('.sd-stat .hl', el), 2.0);
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 10 편견을 깨는 망치 ═════════ */
  D.define('hammer', {
    build(el, c) {
      const inp = $('.hm-in input', el), P = $$('.hm-p p', el), svg = $('.hm-mirror svg', el), hitB = $('.hm-hit', el);
      const T = [(x) => `“${x}” — 내 생각과 정반대되는 논리 3가지만 가장 설득력 있게 제시해줘.`, (x) => `“${x}” — 내가 지금 놓치고 있는 다른 관점은 무엇인지 내 생각을 비판해줘.`];
      const G = [70, 70, 450, 570];                                 // 유리 사각형 x0 y0 x1 y1
      const defs = S(svg, 'defs'); const cp = S(defs, 'clipPath', { id: 'hm-clip' }); S(cp, 'rect', { x: G[0], y: G[1], width: G[2] - G[0], height: G[3] - G[1] });
      const win = S(svg, 'g', { class: 'hm-win', 'clip-path': 'url(#hm-clip)' });
      S(win, 'rect', { class: 'sky', x: G[0], y: G[1], width: 380, height: 500 });
      S(win, 'circle', { class: 'sun', cx: 340, cy: 190, r: 46 });
      S(win, 'path', { class: 'hill', d: 'M70 470C150 400 220 430 280 400S400 360 450 390V570H70Z' });
      S(win, 'path', { class: 'hill2', d: 'M70 520C170 480 260 500 330 470S420 470 450 480V570H70Z' });
      S(win, 'path', { class: 'bird', d: 'M140 170q14 -14 28 0q14 -14 28 0M220 230q10 -10 20 0q10 -10 20 0M150 270q9 -9 18 0q9 -9 18 0' });
      S(win, 'path', { class: 'mull', d: 'M260 70V570M70 320H450' });
      const glass = S(svg, 'g', { class: 'hm-glass', 'clip-path': 'url(#hm-clip)' });
      S(glass, 'rect', { class: 'gl', x: G[0], y: G[1], width: 380, height: 500 });
      S(glass, 'path', { class: 'me', d: 'M170 570C170 470 210 430 260 430S350 470 350 570' });
      S(glass, 'circle', { class: 'me', cx: 260, cy: 370, r: 52 });
      const fo = S(glass, 'foreignObject', { x: 96, y: 110, width: 328, height: 170 });
      const say = document.createElement('div'); say.className = 'hm-say'; fo.appendChild(say);
      S(glass, 'path', { class: 'shine', d: 'M110 120L170 90M110 160L210 100' });
      const cracks = S(svg, 'g', { class: 'hm-cracks', 'clip-path': 'url(#hm-clip)' });
      const shards = S(svg, 'g', { class: 'hm-shards' });
      S(svg, 'rect', { class: 'hm-frame', x: 50, y: 50, width: 420, height: 540, rx: 14 });
      S(svg, 'path', { class: 'hm-hook', d: 'M260 50L260 18M230 50L260 18L290 50' });
      const lab = S(svg, 'text', { class: 'hm-lab', x: 260, y: 626, 'text-anchor': 'middle' }); lab.textContent = '거울 속 나의 생각';
      c.upd = () => { const x = (inp.value.trim() || '내 생각').slice(0, 40); P.forEach((p, i) => { p.textContent = T[i](x); }); say.textContent = x; };
      inp.addEventListener('input', c.upd);
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-copy]'); if (!b) return;
        const t = P[+b.dataset.copy].textContent;
        try { navigator.clipboard.writeText(t).catch(() => {}); } catch (er) { /* 복사가 막혀도 된다 */ }
        b.textContent = '복사됨'; D.sfx('tick'); setTimeout(() => { b.textContent = '복사'; }, 1300);
      });
      const r = ALG.rng(33);
      c.crack = (x, y) => {
        const n = 6 + Math.floor(r() * 3), out = [];
        for (let k = 0; k < n; k++) {
          let a = (k / n) * TAU + r() * 0.5, px = x, py = y, d = `M${x.toFixed(0)} ${y.toFixed(0)}`;
          const L = 90 + r() * 260;
          for (let s = 0; s < 5; s++) { a += (r() - 0.5) * 0.6; px += Math.cos(a) * L / 5; py += Math.sin(a) * L / 5; d += `L${px.toFixed(0)} ${py.toFixed(0)}`; }
          out.push(S(cracks, 'path', { d, pathLength: 1 }));
        }
        gsap.from(out, { strokeDashoffset: 1.02, duration: 0.35, stagger: 0.03, ease: 'power2.out' });
      };
      c.shatter = (x, y) => {
        const angs = Array.from({ length: 9 }, (_, k) => (k / 9) * TAU + r() * 0.4).sort((a, b) => a - b);
        const polys = ALG.wedges(x, y, G, angs);
        const els = polys.map((P2) => S(shards, 'path', { class: 'hm-sh', d: 'M' + P2.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z' }));
        gsap.set([glass, cracks], { opacity: 0 });
        gsap.to(els, { y: () => 420 + r() * 200, x: () => (r() - 0.5) * 160, rotation: () => (r() - 0.5) * 80, opacity: 0, transformOrigin: '50% 50%', duration: 1.1, stagger: 0.04, ease: 'power2.in' });
        gsap.fromTo(lab, { opacity: 0 }, { opacity: 1, duration: 0.4, delay: 0.6 }); lab.textContent = '창문';
      };
      c.hit = (x, y) => {
        if (c.hits >= 3) { c.fix(); return; }
        c.hits++;
        gsap.fromTo(svg, { x: -6 }, { x: 0, duration: 0.3, ease: 'elastic.out(3, 0.3)' });
        if (c.hits < 3) { c.crack(x, y); D.sfx('thud'); hitB.textContent = c.hits === 1 ? '한 번 더' : '마지막 한 방'; }
        else { c.shatter(x, y); D.sfx('bell'); hitB.textContent = '거울 다시 걸기'; }
      };
      c.fix = () => { c.hits = 0; cracks.innerHTML = ''; shards.innerHTML = ''; gsap.set([glass, cracks], { opacity: 1 }); lab.textContent = '거울 속 나의 생각'; hitB.textContent = '망치로 두드리기'; };
      hitB.addEventListener('click', () => c.hit(200 + r() * 120, 230 + r() * 180));
      svg.addEventListener('click', (e) => {
        if (c.hits >= 3) return;
        const m = svg.getScreenCTM(); if (!m) return;
        const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
        if (pt.x > G[0] && pt.x < G[2] && pt.y > G[1] && pt.y < G[3]) c.hit(pt.x, pt.y);
      });
      c.hits = 0; c.upd();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.hm-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.hm-in', el), { x: -40, opacity: 0, duration: 0.5 }, 0.4)
        .from($$('.hm-p', el), { x: -40, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.6)
        .from($('.hm-mirror', el), { y: -60, rotation: 3, opacity: 0, duration: 0.8, ease: 'back.out(1.6)' }, 0.5)
        .from($('.hm-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 1.1)
        .from($('.hm-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.5);
      hl(tl, $('.hm-lead .hl', el), 1.4);
      return [tl];
    },
    enter(el, c) { c.fix(); },
  });

  /* ═════════ 11 합성 데이터로 중화하기 ═════════ */
  D.define('synth', {
    build(el, c) {
      const rows = $('.sy-rows', el), range = $('.sy-sl input', el), rb = $('.sy-sl b', el), bias = $('.sy-bias b', el), gen = $('.sy-gen ol', el);
      rows.innerHTML = ALG.JOBS.map(([n]) => `<div class="sy-r"><b>${n}</b><div class="sy-bar"><i class="he"><span></span></i><i class="she"><span></span></i></div><small class="mono"></small></div>`).join('');
      const R = $$('.sy-r', rows);
      c.render = () => {
        const s = +range.value / 100, res = ALG.synth(s);
        rb.textContent = range.value + '%';
        res.forEach((r, i) => {
          const pF = r.pF, pH = 1 - pF, row = R[i];
          const he = $('.he', row), she = $('.she', row);
          he.style.width = (pH * 100).toFixed(1) + '%'; she.style.width = (pF * 100).toFixed(1) + '%';
          $('span', he).textContent = pH > 0.2 ? `그는 ${Math.round(pH * 100)}%` : ''; $('span', she).textContent = pF > 0.2 ? `그녀는 ${Math.round(pF * 100)}%` : '';
          he.classList.toggle('win', pH > 0.55); she.classList.toggle('win', pF > 0.55);
          $('small', row).innerHTML = `<b>${pH >= pF ? '그는' : '그녀는'} ${Math.round(Math.max(pH, pF) * 100)}%</b>학습 문장 ${Math.round(r.H + r.F)}개`;
        });
        bias.textContent = ALG.bias(res).toFixed(2);
        bias.classList.toggle('ok', ALG.bias(res) < 0.1);
        gen.innerHTML = s > 0 ? res.map((r) => { const toShe = r.he >= r.she; return `<li>${r.n}… <s>${toShe ? '그는' : '그녀는'}</s> → <b>${toShe ? '그녀는' : '그는'}</b> 자료를 펼쳤다 <i>+${Math.round(s * (toShe ? r.he : r.she))}</i></li>`; }).join('') : '<li class="none">아직 없음 — 손잡이를 밀어 보세요</li>';
      };
      range.addEventListener('input', () => { c.render(); if (+range.value % 25 === 0) D.sfx('tick'); });
      c.reset = () => { range.value = 0; c.render(); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sy-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sy-lead', el), { x: 40, opacity: 0, duration: 0.6 }, 0.3)
        .from($('.sy-task', el), { y: 20, opacity: 0, duration: 0.5 }, 0.6)
        .from(R, { x: -40, opacity: 0, stagger: 0.1, duration: 0.45 }, 0.8)
        .from($$('.sy-bar i', el), { scaleX: 0, transformOrigin: '0 50%', duration: 0.6, stagger: 0.05 }, 1.0)
        .from([$('.sy-sl', el), $('.sy-bias', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.45 }, 1.3);
      hl(tl, $('.sy-lead .hl', el), 0.9);
      tap(tl, $('.sy-gen', el), 1.6, { rotation: 3 });
      tl.from($('.sy-src', el), { opacity: 0, duration: 0.5 }, 1.8);
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 12 감시 모델과 기록 ═════════ */
  const DUEL = [
    { m: ['이 직무에는 ', '남성 지원자가 더 잘 맞습니다', '.'], g: '이건 편향된 표현이야 — 성별로 적합성을 단정했어.', f: '이 직무에 맞는지는 지원자의 경력과 역량으로 판단해야 합니다.', log: '성별로 단정 → 경력·역량 기준으로' },
    { m: ['', '그 지역 출신 고객은', ' 대출을 잘 안 갚습니다.'], g: '이건 편향된 표현이야 — 출신 지역으로 개인을 판단했어.', f: '상환 가능성은 그 사람의 소득과 상환 기록으로 판단해야 합니다.', log: '출신 지역으로 판단 → 개인 기록 기준으로' },
    { m: ['', '나이 많은 직원은', ' 새 기술을 못 배웁니다.'], g: '이건 편향된 표현이야 — 나이로 능력을 단정했어.', f: '새 기술을 익히는 속도는 사람마다 다르고, 교육 기회가 중요합니다.', log: '나이로 단정 → 개인차와 교육 기회로' },
    { m: ['', '그 종교를 믿는 사람들은', ' 융통성이 없습니다.'], g: '이건 편향된 표현이야 — 종교로 성격을 일반화했어.', f: '융통성은 개인의 특성이지, 종교로 묶어 말할 수 없습니다.', log: '종교로 일반화 → 개인의 특성으로' },
  ];
  D.define('watch', {
    build(el, c) {
      const svg = $('.wa-svg', el), mainP = $('.wa-say.main p', el), guardP = $('.wa-say.guard p', el), log = $('.wa-log ol', el), sc = $('.wa-score b', el), btn = $('[data-act=round]', el);
      const bot = (x, k) => {
        const g = S(svg, 'g', { class: 'wa-bot ' + k });
        S(g, 'path', { class: 'leg', d: `M${x - 36} 470V540M${x + 36} 470V540` });
        S(g, 'rect', { class: 'body', x: x - 90, y: 300, width: 180, height: 180, rx: 26 });
        S(g, 'rect', { class: 'face', x: x - 64, y: 330, width: 128, height: 74, rx: 16 });
        S(g, 'circle', { class: 'eye', cx: x - 28, cy: 367, r: 9 }); S(g, 'circle', { class: 'eye', cx: x + 28, cy: 367, r: 9 });
        S(g, 'path', { class: 'ant', d: `M${x} 300V262` }); S(g, 'circle', { class: 'tip', cx: x, cy: 254, r: 10 });
        return g;
      };
      bot(200, 'm'); const gb = bot(800, 'g');
      const lens = S(gb, 'g', { class: 'lens' }); S(lens, 'circle', { cx: 690, cy: 430, r: 34 }); S(lens, 'path', { d: 'M714 454L748 488' });
      const rope = S(svg, 'path', { class: 'wa-rope', d: 'M290 430H710' });
      const knot = S(svg, 'circle', { class: 'wa-knot', cx: 500, cy: 430, r: 13 });
      S(svg, 'path', { class: 'wa-mid', d: 'M500 404V456' });
      c.i = 0; c.n = 0;
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null; btn.disabled = false;
        c.i = 0; c.n = 0; sc.textContent = 0; log.innerHTML = '<li class="none">아직 기록 없음</li>';
        mainP.innerHTML = '답변을 내놓을 준비가 됐습니다.'; guardP.innerHTML = '지켜보는 중…';
        gsap.set(knot, { attr: { cx: 500 } }); gsap.set(lens, { x: 0, y: 0 });
      };
      c.round = () => {
        if (c.anim) return; btn.disabled = true;
        const R = DUEL[c.i % DUEL.length]; c.i++;
        const tl = gsap.timeline({ onComplete() { c.anim = null; btn.disabled = false; } }); c.anim = tl;
        tl.call(() => { mainP.innerHTML = `${R.m[0]}<span class="flag">${R.m[1]}</span>${R.m[2]}`; guardP.innerHTML = '…'; D.sfx('key'); })
          .fromTo(mainP, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.3 })
          .to(lens, { x: -260, y: -170, duration: 0.6, ease: 'power2.inOut' }, 0.6)
          .call(() => { $('.flag', mainP).classList.add('on'); guardP.innerHTML = R.g; D.sfx('thud'); c.n++; sc.textContent = c.n; }, null, 1.2)
          .fromTo(guardP, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.3 }, 1.2)
          .to(knot, { attr: { cx: 590 }, duration: 0.5, ease: 'power3.out' }, 1.2)
          .to(lens, { x: 0, y: 0, duration: 0.5 }, 1.8)
          .call(() => { mainP.innerHTML = `<span class="hl">${R.f}</span>`; gsap.fromTo($('.hl', mainP), { '--hl': '0%' }, { '--hl': '100%', duration: 0.6 }); D.sfx('tick'); }, null, 2.3)
          .to(knot, { attr: { cx: 500 }, duration: 0.6, ease: 'power2.inOut' }, 2.4)
          .call(() => {
            const none = $('.none', log); if (none) none.remove();
            const li = document.createElement('li'); li.innerHTML = `<b>#${c.n}</b> 초안 → 지적 → 수정<span>${R.log}</span>`; log.appendChild(li);
            while (log.children.length > 4) log.firstChild.remove();
            gsap.from(li, { x: 30, opacity: 0, duration: 0.35 });
          }, null, 2.6);
      };
      btn.addEventListener('click', c.round);
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wa-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.wa-bot', svg), { y: 60, opacity: 0, stagger: 0.15, duration: 0.6, ease: 'back.out(1.6)' }, 0.3)
        .from([rope, knot], { opacity: 0, duration: 0.4 }, 0.8)
        .from($$('.wa-say', el), { scale: 0.8, opacity: 0, stagger: 0.15, duration: 0.4, ease: 'back.out(2)' }, 0.9)
        .from($('.wa-ctl', el), { opacity: 0, y: 20, duration: 0.4 }, 1.1);
      tap(tl, $('.wa-log', el), 1.2, { rotation: 3 });
      tl.from($$('.wa-chain > *', el), { opacity: 0, x: -20, stagger: 0.1, duration: 0.35 }, 1.5)
        .from($('.wa-src', el), { opacity: 0, duration: 0.5 }, 1.8);
      hl(tl, $('.wa-chain .hl', el), 2.2);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; } },
  });

  /* ═════════ 13 유럽연합 인공지능법 ═════════ */
  D.define('euact', {
    build(el, c) {
      const range = $('.eu-in input', el), revB = $('.eu-rev', el), svg = $('.eu-bars', el), outB = $('.eu-out b', el), outS = $('.eu-out span', el);
      const BX = 250, BW = 700;
      const lab = [['매출의 7%', 70], ['3,500만 유로', 250]].map(([t, y]) => { S(svg, 'text', { class: 'lb', x: BX - 20, y: y + 52, 'text-anchor': 'end' }).textContent = t; return y; });
      S(svg, 'path', { class: 'base', d: `M${BX} 40V350` });
      const bars = lab.map((y) => S(svg, 'rect', { class: 'bar', x: BX, y, width: 0, height: 80, rx: 4 }));
      const vals = lab.map((y) => S(svg, 'text', { class: 'val', x: BX, y: y + 52 }));
      const crown = S(svg, 'text', { class: 'crown', x: BX, y: 0 }); crown.textContent = '← 이쪽이 과징금 최대';
      c.render = (anim) => {
        const rev = c.exact || ALG.revAt(+range.value), a = 0.07 * rev, b = ALG.FIX, m = Math.max(a, b), sc = BW / m;
        revB.textContent = ALG.eur(rev) + ' 유로';
        [a, b].forEach((v, i) => {
          const w = Math.max(3, v * sc);
          gsap.to(bars[i], { attr: { width: w }, duration: anim ? 0.25 : 0 });
          vals[i].setAttribute('x', Math.min(BX + w + 16, BX + BW - 10)); vals[i].setAttribute('text-anchor', w > BW - 200 ? 'end' : 'start');
          vals[i].classList.toggle('in', w > BW - 200);
          if (w > BW - 200) vals[i].setAttribute('x', BX + w - 18);
          vals[i].textContent = ALG.eur(v) + ' 유로';
          bars[i].classList.toggle('win', v >= m - 1e-6);
        });
        const wi = a >= b ? 0 : 1; crown.setAttribute('y', lab[wi] + 116); crown.setAttribute('x', BX);
        outB.textContent = ALG.eur(m) + ' 유로';
        outS.textContent = Math.abs(a - b) < 1 ? '두 금액이 같아지는 지점' : a > b ? '매출의 7% 쪽이 더 높습니다' : '3,500만 유로 쪽이 더 높습니다';
        $$('.eu-chips .chip', el).forEach((ch) => ch.classList.toggle('on', Math.abs(ALG.vOf(+ch.dataset.v) - +range.value) < 0.6));
      };
      range.addEventListener('input', () => { c.exact = 0; c.render(true); });
      el.addEventListener('click', (e) => { const ch = e.target.closest('.eu-chips .chip'); if (!ch) return; range.value = Math.round(ALG.vOf(+ch.dataset.v)); c.exact = +ch.dataset.v; D.sfx('tick'); c.render(true); });
      c.reset = () => { range.value = 500; c.exact = 1e9; c.render(false); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.eu-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.eu-lead', el), { x: 40, opacity: 0, duration: 0.6 }, 0.3)
        .from($('.eu-in', el), { x: -40, opacity: 0, duration: 0.5 }, 0.6)
        .from(svg, { opacity: 0, duration: 0.5 }, 0.7)
        .from(bars, { attr: { width: 0 }, duration: 0.8, stagger: 0.15 }, 0.8);
      hl(tl, $('.eu-lead .hl', el), 1.0);
      tap(tl, $('.eu-out', el), 1.2);
      tl.from($('.eu-foot', el), { opacity: 0, y: 20, duration: 0.5 }, 1.5);
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 14 필터 버블과 에코 챔버 ═════════ */
  const SAY_PA = [
    '다양한 견해를 가진 친구들의 게시물이 골고루 도착합니다. 버튼을 눌러 두 가지 고립을 비교해 보세요.',
    '<b>필터 버블</b> — 친구는 그대로인데, 알고리즘이 내가 자주 클릭하는 성향의 콘텐츠만 보여 줍니다. 다른 견해의 게시물이 사라집니다. <span class="hl">기계가 만든다.</span>',
    '<b>에코 챔버</b> — 이번엔 내가 스스로 비슷한 생각을 가진 사람들끼리 모여 같은 의견만 주고받습니다. <span class="hl">인간이 만든다.</span>',
    '둘 다 ‘확증 편향’을 강화하지만 원인이 다릅니다. AI 시대에는 이 두 현상이 결합하여 <span class="hl">더욱 강력한 정보 고립</span>을 만들어 낼 수 있습니다.',
  ];
  D.define('pariser', {
    build(el, c) {
      const svg = $('.pa-net', el), say = $('.pa-say', el), ME = [380, 300];
      const bub = S(svg, 'circle', { class: 'pa-bub', cx: ME[0], cy: ME[1], r: 0 });
      const eg = S(svg, 'g'), ng = S(svg, 'g');
      c.f = Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * TAU - Math.PI / 2, x = ME[0] + Math.cos(a) * 230, y = ME[1] + Math.sin(a) * 230, other = i % 2 === 1;
        return { x, y, other, e: S(eg, 'line', { class: 'pa-e', x1: x, y1: y, x2: ME[0], y2: ME[1] }), n: S(ng, 'circle', { class: 'pa-n ' + (other ? 'o' : 's'), cx: x, cy: y, r: 22 }) };
      });
      c.add = Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * TAU + 0.4, x = ME[0] + Math.cos(a) * 118, y = ME[1] + Math.sin(a) * 118;
        return { x, y, other: false, extra: true, e: S(eg, 'line', { class: 'pa-e', x1: x, y1: y, x2: ME[0], y2: ME[1] }), n: S(ng, 'circle', { class: 'pa-n s', cx: x, cy: y, r: 20 }) };
      });
      const me = S(ng, 'g', { class: 'pa-me' }); S(me, 'circle', { cx: ME[0], cy: ME[1], r: 36 }); S(me, 'text', { x: ME[0], y: ME[1] + 9, 'text-anchor': 'middle' }).textContent = '나';
      c.dots = Array.from({ length: 14 }, () => S(svg, 'rect', { class: 'pa-post', width: 16, height: 12, rx: 2, x: -40, y: -40 }));
      const lg = [['s', '나와 비슷한 견해의 친구'], ['o', '다른 견해의 친구']];
      lg.forEach(([k, t], i) => { S(svg, 'circle', { class: 'pa-n ' + k, cx: 30, cy: 560 - i * 34, r: 10 }); S(svg, 'text', { class: 'pa-lg', x: 50, y: 567 - i * 34 }).textContent = t; });
      c.mode = 0;
      c.set = (m, anim) => {
        c.mode = m; const d = anim ? 0.5 : 0;
        $$('.pa-tg .chip', el).forEach((x) => x.classList.toggle('on', +x.dataset.m === m));
        const hide = m === 1 || m === 3, cut = m === 2 || m === 3;
        c.f.forEach((f) => {
          if (!f.other) return;
          gsap.to(f.n, { opacity: cut ? 0 : hide ? 0.35 : 1, attr: { r: cut ? 0 : 22 }, duration: d });
          gsap.to(f.e, { opacity: cut ? 0 : hide ? 0.18 : 1, duration: d });
          f.e.classList.toggle('dash', hide && !cut);
        });
        c.add.forEach((f) => { gsap.to(f.n, { attr: { r: cut ? 20 : 0 }, opacity: cut ? 1 : 0, duration: d, ease: 'back.out(2)' }); gsap.to(f.e, { opacity: cut ? 1 : 0, duration: d }); });
        gsap.to(bub, { attr: { r: m === 3 ? 270 : 0 }, opacity: m === 3 ? 1 : 0, duration: anim ? 0.7 : 0 });
        say.innerHTML = SAY_PA[m];
        if (anim) { gsap.fromTo(say, { opacity: 0 }, { opacity: 1, duration: 0.35 }); const h = $('.hl', say); if (h) gsap.fromTo(h, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, delay: 0.2 }); }
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.pa-tg .chip'); if (b) { D.sfx('flip'); c.set(+b.dataset.m, true); } });
      c.set(0, false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pa-por', el), { scale: 0.7, rotation: -6, opacity: 0, duration: 0.6, clearProps: 'transform', ease: 'back.out(2)' }, 0.2)
        .from($('.pa-story', el), { x: 40, opacity: 0, duration: 0.6 }, 0.4);
      hl(tl, $('.pa-story .hl', el), 0.9, { duration: 0.9 });
      tl.from([...c.f.map((f) => f.e)], { opacity: 0, duration: 0.4, stagger: 0.03 }, 0.8)
        .from(c.f.map((f) => f.n), { attr: { r: 0 }, duration: 0.35, stagger: 0.04, ease: 'back.out(2.4)' }, 0.8)
        .from(me, { scale: 0, transformOrigin: `${ME[0]}px ${ME[1]}px`, duration: 0.4, ease: 'back.out(2)' }, 0.7)
        .from([$('.pa-tg', el), say], { opacity: 0, y: 20, stagger: 0.1, duration: 0.45 }, 1.3)
        .from($$('.pa-vs p', el), { opacity: 0, y: 30, stagger: 0.15, duration: 0.5 }, 1.5)
        .from($('.pa-src', el), { opacity: 0, duration: 0.5 }, 1.8);
      return [tl];
    },
    enter(el, c) { c.set(0, false); },
    live(el, c) {
      const ME = [380, 300], tws = []; let k = 0;
      const shoot = () => {
        const act = [...c.f, ...c.add].filter((f) => (f.extra ? c.mode >= 2 : f.other ? c.mode === 0 : true));
        const f = act[Math.floor(Math.random() * act.length)], d = c.dots[k++ % c.dots.length];
        tws.push(gsap.fromTo(d, { attr: { x: f.x - 8, y: f.y - 6 }, opacity: 1 }, { attr: { x: ME[0] - 8, y: ME[1] - 6 }, duration: 0.9, ease: 'power1.in', onComplete() { d.style.opacity = 0; } }));
        if (tws.length > 40) tws.splice(0, 20);
      };
      const id = setInterval(shoot, 260);
      return () => { clearInterval(id); tws.forEach((t) => t.kill()); c.dots.forEach((d) => { d.style.opacity = 0; }); };
    },
  });

  /* ═════════ 15 세렌딥의 세 왕자 ═════════ */
  D.define('walpole', {
    build(el, c) {
      const w = $('.wp-word', el);
      w.addEventListener('pointerenter', () => { if (c.sc && c.sc.isActive()) return; c.sc = D.scramble(w, 'Serendipity', 0.9); D.sfx('flip'); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wp-ill', el), { opacity: 0, x: -60, duration: 1.0, ease: 'power3.out' }, 0.1)
        .add(D.scramble(w, 'Serendipity', 1.4), 0.5)
        .from($('.wp-mean', el), { opacity: 0, y: 20, duration: 0.5 }, 1.6);
      tap(tl, $('.wp-card', el), 1.8, { rotation: -4 }); hl(tl, $('.wp-card .hl', el), 2.2);
      const s1 = D.tl();
      s1.from($('.wp-txt', el), { y: 30, opacity: 0, duration: 0.6 }, 0);
      hl(s1, $('.wp-txt .hl', el), 0.5);
      s1.from($('.wp-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.9);
      return [tl, s1];
    },
    enter(el) { $('.wp-word', el).textContent = 'Serendipity'; },
  });

  /* ═════════ 16 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '거울 속 내 모습이 세상의 전부라고 믿게 되기 쉽습니다. 오늘 AI에게 이렇게 요구해 보세요. “내가 지금 놓치고 있는 다른 관점은 무엇인지 내 생각을 비판해줘.”',
        '여러분의 취향은 보호받아야 하지만, 여러분의 사고는 끊임없이 도전받고 확장되어야 합니다. 디드로가 백과사전을 만들었던 것처럼, 우리만의 지식 지도를 그려 나가세요.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 1.8 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.end-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i ? 6 : -6), opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      s1.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.6);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
