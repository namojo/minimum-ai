/* 31장 「연구 노트」 — 검색의 제국이 AI 전쟁에 뛰어들다 : 구글 제미나이
   색은 모두 토큰(Deck.color / Deck.rgba / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  /** pathLength="1" 인 선을 펜으로 긋듯 */
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  /** 형광펜을 왼쪽에서 오른쪽으로 */
  const hl = (tl, els, at, o = {}) => { els = [].concat(els).filter(Boolean); return els.length ? tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', stagger: 0.15, ...o }, at) : tl; };
  const hlNow = (els) => { els = [].concat(els).filter(Boolean); if (els.length) gsap.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.7, ease: 'power2.inOut', stagger: 0.15 }); };
  /** 카드를 톡 붙이듯 */
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const handIn = (tl, el, at) => tl.from(el, { opacity: 0, y: 14, duration: 0.5 }, at);
  const rise = (tl, el, at, o = {}) => tl.from(el, { y: 50, opacity: 0, duration: 0.7, ...o }, at);
  const r1 = (v) => Math.round(v * 10) / 10;

  /** 손잡이 슬라이더: 트랙을 누르거나 끌면 0~1 값을 알려 준다 */
  const knob = (track, btn, fill, onUser) => {
    const W = () => track.offsetWidth;
    const set = (f) => { f = D.clamp(f, 0, 1); gsap.set(btn, { x: f * W() }); gsap.set(fill, { scaleX: f }); };
    let drag = false;
    const at = (e) => { const r = track.getBoundingClientRect(); onUser(D.clamp((e.clientX - r.left) / r.width, 0, 1)); };
    track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
    track.addEventListener('pointermove', (e) => { if (drag) at(e); });
    track.addEventListener('pointerup', () => { drag = false; });
    track.addEventListener('pointercancel', () => { drag = false; });
    return set;
  };

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch31_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* A. 검색 광고(책: 구글 매출의 약 57%). 단순 계산 — 다른 매출은 그대로, 검색 광고는 검색 결과를 보는 질문 수에 비례 */
  ALG.AD = 57;
  ALG.revenue = (s) => {
    s = D.clamp(s, 0, 1);
    const ad = ALG.AD * (1 - s), etc = 100 - ALG.AD;
    return { ad, etc, lost: ALG.AD * s, total: ad + etc };
  };

  /* B. 말로 옮기기: 연속된 값을 낱말 몇 개로만 말할 수 있다면 */
  ALG.DIRS = ['오른쪽으로', '오른쪽 위로', '위로', '왼쪽 위로', '왼쪽으로', '왼쪽 아래로', '아래로', '오른쪽 아래로'];
  ALG.WORDS = {
    tone: [['주황빛', 0], ['분홍빛', 0.5], ['파란빛', 1]],
    spd: [['천천히', 0.25], ['빠르게', 0.8]],
    trem: [['잔잔한', 0], ['살짝 떨리는', 0.5], ['심하게 떨리는', 1]],
  };
  ALG.nearest = (list, v) => list.reduce((b, w) => (Math.abs(w[1] - v) < Math.abs(b[1] - v) ? w : b));
  ALG.angDiff = (a, b) => { const d = Math.abs((((a - b) % 360) + 360) % 360); return d > 180 ? 360 - d : d; };
  /** 장면(색감 0~1, 방향 각도, 빠르기 0~1, 떨림 0~1)을 낱말로 옮긴다 */
  ALG.encode = (sc) => {
    const k = Math.round((((sc.dir % 360) + 360) % 360) / 45) % 8;
    const tone = ALG.nearest(ALG.WORDS.tone, sc.tone), spd = ALG.nearest(ALG.WORDS.spd, sc.spd), trem = ALG.nearest(ALG.WORDS.trem, sc.trem);
    return { tone, dir: [ALG.DIRS[k], k * 45], spd, trem, text: `${tone[0]} 공이 ${ALG.DIRS[k]} ${spd[0]} 움직이며, ${trem[0]} 소리를 낸다` };
  };
  /** 낱말만 듣고 다시 그린 장면 */
  ALG.decode = (en) => ({ tone: en.tone[1], dir: en.dir[1], spd: en.spd[1], trem: en.trem[1] });
  /** 원래 장면과 어긋난 정도(0~1, 각 성질의 전체 범위에 대한 비율) */
  ALG.errors = (sc) => {
    const re = ALG.decode(ALG.encode(sc));
    return {
      tone: Math.abs(sc.tone - re.tone),
      dir: (ALG.angDiff(sc.dir, re.dir) / 180 + Math.abs(sc.spd - re.spd)) / 2,
      trem: Math.abs(sc.trem - re.trem),
    };
  };

  /* C. 아주 단순한 추적: 화면 픽셀에서 목표 색에 가까운 점들의 상자와 무게중심 */
  ALG.findColor = (data, w, h, rgb, tol = 60, step = 2) => {
    let n = 0, sx = 0, sy = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
    const t2 = tol * tol;
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4, dr = data[i] - rgb[0], dg = data[i + 1] - rgb[1], db = data[i + 2] - rgb[2];
      if (dr * dr + dg * dg + db * db < t2) { n++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    return n ? { n, cx: sx / n, cy: sy / n, x0, y0, x1, y1 } : null;
  };
  /** 움직임(화면 좌표, 초당 픽셀)을 말로 */
  ALG.describe = (vx, vy) => {
    const sp = Math.hypot(vx, vy);
    if (sp < 14) return '공이 멈췄어요';
    const a = (Math.atan2(-vy, vx) * 180) / Math.PI, k = ((Math.round(a / 45) % 8) + 8) % 8;
    return `공이 ${ALG.DIRS[k]} ${sp < 120 ? '천천히' : '빠르게'} 움직여요`;
  };

  /* D. 동그라미 검색: 그린 선(다각형) 안에 물건이 얼마나 들어왔나 */
  ALG.inPoly = (x, y, P) => {
    let inside = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, yi] = P[i], [xj, yj] = P[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  /** 물건(타원)마다 안쪽에 고르게 찍은 점 중 동그라미 안에 든 비율 */
  ALG.coverage = (P, o, n = 9) => {
    let tot = 0, hit = 0;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const u = ((a + 0.5) / n) * 2 - 1, v = ((b + 0.5) / n) * 2 - 1;
      if (u * u + v * v > 1) continue;
      tot++; if (ALG.inPoly(o.cx + u * o.rx, o.cy + v * o.ry, P)) hit++;
    }
    return hit / tot;
  };
  ALG.lassoPick = (P, objs, min = 0.5) => (P.length < 3 ? [] : objs.map((o, i) => ({ i, f: ALG.coverage(P, o) })).filter((r) => r.f >= min).sort((a, b) => b.f - a.f));
  /* 시연용 그림 속 물건(그림 좌표 960×640) — 삽화에서 실제로 잰 자리 */
  ALG.OBJS = [
    { name: '다육 화분', q: '이 다육식물 이름이 뭘까?', cx: 152, cy: 158, rx: 112, ry: 128 },
    { name: '운동화', q: '이 운동화와 비슷한 신발 찾기', cx: 780, cy: 150, rx: 136, ry: 118 },
    { name: '찻잔', q: '이런 찻잔은 어디서 살 수 있지?', cx: 432, cy: 348, rx: 122, ry: 112 },
    { name: '동그란 안경', q: '이런 동그란 안경테 찾기', cx: 185, cy: 548, rx: 140, ry: 50 },
    { name: '필름 카메라', q: '이 필름 카메라는 어떤 모델일까?', cx: 775, cy: 515, rx: 146, ry: 92 },
  ];

  /* E. 나를 아는 비서(시연용 답변): 켠 데이터가 많을수록 답이 구체적이 된다 */
  ALG.answer = ({ mail, tube, map }) => {
    const n = (mail ? 1 : 0) + (tube ? 1 : 0) + (map ? 1 : 0);
    if (!n) return { n, html: '주말에 할 만한 일은 많아요. 산책, 영화, 전시… 어떤 걸 좋아하세요?' };
    const s = [];
    if (tube && map) s.push('요즘 <span class="hl">등산 영상</span>을 자주 보셨으니, <span class="hl">자주 다니시는 동네</span>에서 가까운 산에 가 보면 어떨까요?');
    else if (tube) s.push('요즘 <span class="hl">등산 영상</span>을 자주 보셨으니, 가벼운 산행은 어떨까요?');
    else if (map) s.push('<span class="hl">자주 다니시는 동네</span> 근처에 걷기 좋은 길이 있어요.');
    if (mail) s.push(tube || map ? '<span class="hl">토요일 오전</span>이 비어 있으니 그때가 좋겠어요.' : '<span class="hl">토요일 오전</span> 일정이 비어 있어요. 그 시간을 써 보세요.');
    if (n === 3) s.push('일요일 점심 약속 전에는 넉넉히 돌아올 수 있어요.');
    return { n, html: s.join(' ') };
  };

  /* F. 하루 음성 검색 시간 → 필요한 데이터센터 용량(책: 하루 3분이면 두 배). 다른 값은 직선으로 늘린 단순 계산 */
  ALG.capacity = (m) => 1 + Math.max(0, m) / 3;
  ALG.buildings = (m, base = 6) => Math.round(base * ALG.capacity(m));

  /* G. 텐서: 한 방향에 n개씩, d개의 방향으로 늘어놓은 숫자 */
  ALG.tensor = (d, n = 4) => ({ count: n ** d, shape: d ? Array(d).fill(n).join('×') : '1' });

  /* H. 딥 리서치(시연용) */
  ALG.TOPICS = [
    { plan: ['어떤 종류가 있을까?', '가격은 어떻게 변해 왔나?', '앞으로 남은 과제는?'], sites: 38, notes: ['종류별 특징', '가격 흐름', '충전 시간', '재활용'], pages: 12 },
    { plan: ['자리는 어떻게 고를까?', '처음에 무엇이 필요할까?', '손님을 어떻게 모을까?'], sites: 31, notes: ['오가는 사람', '임대 조건', '장비 목록', '알리는 법'], pages: 9 },
    { plan: ['어떤 역법을 썼을까?', '누가 만들었을까?', '농사와 어떻게 이어졌나?'], sites: 27, notes: ['역법', '관청', '절기', '농사'], pages: 8 },
  ];
  D.ch31 = ALG;
  if (typeof document === 'undefined' || !document.querySelector) return;

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 2.0 }), 0.5);
      pen(tl, $('.cv-ring path', el), 2.4, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.8)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.6);
      handIn(tl, $('.cv-hand', el), 3.1);
      tap(tl, $('.cv-note', el), 3.4);
      return [tl];
    },
    live(el) {
      /* 그림 위를 따라다니는 돋보기: 아래 그림을 1.9배로 비춘다 */
      const img = $('.cv-print img', el), lens = $('.cv-lens', el);
      const PX = 960, PY = 290, PW = 900, PH = 600, K = 1.9, R = 119;
      const IW = 990, IH = 660, IX = PX - 45, IY = PY - 30;           // .print .ill 의 object-fit:cover 결과(1536×1024 → 990×660)
      gsap.set(lens, { backgroundSize: `${IW * K}px ${IH * K}px` });
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      const lx = gsap.quickTo(lens, 'x', { duration: 0.35, ease: 'power3' }), ly = gsap.quickTo(lens, 'y', { duration: 0.35, ease: 'power3' });
      const pos = { x: PX + PW * 0.55, y: PY + PH * 0.4 };
      gsap.set(lens, { x: pos.x, y: pos.y });
      let shown = false; const t0 = performance.now();
      const tick = () => {
        const p = D.pointer, now = performance.now(), t = (now - t0) / 1000;
        qx((p.x - 960) * -0.015); qy((p.y - 540) * -0.015);
        const inside = p.x > PX && p.x < PX + PW && p.y > PY && p.y < PY + PH && now - p.moved < 2500;
        let tx, ty;
        if (inside) { tx = p.x; ty = p.y; }
        else { tx = PX + PW * (0.5 + 0.22 * Math.cos(t * 0.5)); ty = PY + PH * (0.42 + 0.2 * Math.sin(t * 0.8)); }
        lx(tx); ly(ty);
        const cx = gsap.getProperty(lens, 'x'), cy = gsap.getProperty(lens, 'y');
        const ox = gsap.getProperty(img, 'x'), oy = gsap.getProperty(img, 'y');
        lens.style.backgroundPosition = `${R - (cx - IX - ox) * K}px ${R - (cy - IY - oy) * K}px`;
        const want = t > 3.2;
        if (want !== shown) { shown = want; gsap.to(lens, { opacity: want ? 1 : 0, duration: 0.5 }); }
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); gsap.killTweensOf(lens); gsap.set(lens, { opacity: 0 }); };
    },
  });

  /* ═════════ 02 코드 레드 ═════════ */
  D.define('red', {
    build(el, c) {
      const code = $('.rd-code text', el);
      code.style.strokeDasharray = '1500'; code.style.setProperty('--fa', 0);
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.rd-title', el), 0.1);
      tl.from($$('.rd-cr', el), { x: -60, opacity: 0, stagger: 0.18, duration: 0.55 }, 0.5)
        .from($('.rd-why', el), { opacity: 0, duration: 0.6 }, 1.3)
        .from($('.rd-ill', el), { y: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3);
      const s1 = D.tl();
      s1.from($('.rd-when', el), { x: -40, opacity: 0, duration: 0.5 }, 0)
        .fromTo(code, { strokeDashoffset: 1500 }, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut' }, 0.3)
        .fromTo(code, { '--fa': 0 }, { '--fa': 1, duration: 0.4 }, 1.25)
        .call(() => D.sfx('bell'), null, 1.3);
      pen(s1, $('.rd-circ path', el), 1.2, { duration: 0.7 });
      handIn(s1, $('.rd-hand', el), 1.6);
      const s2 = D.tl();
      tap(s2, $('.rd-fact', el), 0, { rotation: 6, y: 60 });
      hl(s2, $('.rd-fact .hl', el), 0.5);
      c.alarm = (on) => el.classList.toggle('alarm', on);
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { c.alarm(!!atEnd); },
    step(n, c) { c.alarm(n >= 1); },
    leave(el, c) { c.alarm(false); },
  });

  /* ═════════ 03 검색창과 채팅창 ═════════ */
  D.define('flow', {
    build(el, c) {
      const svg = $('.fl-svg', el), ppl = $('.fl-people', svg);
      // 사람들(질문하는 쪽)
      [[200, 560], [262, 548], [176, 626], [240, 616], [300, 606], [212, 690], [276, 680]].forEach(([x, y]) => {
        S(ppl, 'path', { class: 'fl-head', d: `M${x - 24} ${y + 46}C${x - 24} ${y + 18} ${x - 12} ${y + 10} ${x} ${y + 10}S${x + 24} ${y + 18} ${x + 24} ${y + 46}Z` });
        S(ppl, 'circle', { class: 'fl-head', cx: x, cy: y - 6, r: 14 });
      });
      c.lanes = $$('.fl-lane', el); c.L = [0, 0];
      c.dotsG = $('.fl-dots', svg);
      c.dots = Array.from({ length: 36 }, () => ({ el: S(c.dotsG, 'circle', { class: 'fl-dot', r: 9, cx: -50, cy: -50 }), on: false }));
      const ad = $('.fl-ad', el), etc = $('.fl-etc', el), gone = $('.fl-gone', el), tot = $('.fl-total b', el), pct = $('.fl-pct b', el), msg = $('.fl-msg', el);
      const H = 500 / 100;
      c.s = 0;
      c.render = () => {
        const r = ALG.revenue(c.s), p = Math.round(c.s * 100);
        gsap.set(etc, { height: r.etc * H }); gsap.set(ad, { bottom: r.etc * H, height: r.ad * H });
        gsap.set(gone, { bottom: (r.etc + r.ad) * H, height: r.lost * H });
        gone.classList.toggle('thin', r.lost < 6);
        $('b', ad).textContent = r1(r.ad); $('b', ad).style.visibility = r.ad < 7 ? 'hidden' : '';
        $('span', ad).style.visibility = r.ad < 12 ? 'hidden' : '';
        tot.textContent = r1(r.total); pct.textContent = p;
        msg.innerHTML = p === 0
          ? '질문이 모두 검색창으로 가면, 매출의 <b>57%</b>를 만드는 검색 광고는 그대로입니다. 손잡이를 오른쪽으로 끌어 보세요.'
          : `질문의 <b>${p}%</b>가 채팅창으로 옮겨 가면 검색 광고 수익은 <b>${r1(r.ad)}</b>, 전체 매출은 <b>${r1(r.total)}</b>까지 줄어듭니다.`;
      };
      c.setK = knob($('.fl-track', el), $('.fl-knob', el), $('.fl-fill', el), (f) => { c.user = true; c.s = Math.round(f * 20) / 20; c.setK(c.s); c.render(); });
      c.render();
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.fl-title', el), 0.1);
      tl.from(c.lanes, { opacity: 0, duration: 0.6 }, 0.5)
        .from($$('.fl-head', el), { scale: 0, transformOrigin: '50% 50%', stagger: 0.03, duration: 0.3, ease: 'back.out(2)' }, 0.5)
        .from($('.fl-who', el), { opacity: 0, duration: 0.4 }, 0.8);
      tap(tl, $$('.fl-box', el), 0.7, { stagger: 0.2 });
      tl.from($('.fl-rev', el), { x: 80, opacity: 0, duration: 0.7 }, 1.0)
        .from($('.fl-ctl', el), { y: 30, opacity: 0, duration: 0.5 }, 1.3)
        .from([$('.fl-msg', el), $('.fl-src', el)], { opacity: 0, duration: 0.6 }, 1.5);
      return [tl];
    },
    enter(el, c, { atEnd }) {
      c.user = false; c.s = 0; c.setK(0); c.render();
      const o = { s: 0 };
      c.auto = gsap.to(o, { s: 0.3, duration: 1.6, delay: 2.0, ease: 'power2.inOut', onUpdate() { if (c.user) { c.auto.kill(); return; } c.s = Math.round(o.s * 100) / 100; c.setK(c.s); c.render(); } });
      if (atEnd) { c.auto.progress(1); }
    },
    leave(el, c) { if (c.auto) c.auto.kill(); },
    live(el, c) {
      c.L = c.lanes.map((p) => p.getTotalLength());
      const r = ALG.rng(31), ads = $('.fl-res .ad', el), ans = $('.fl-a', el), cut = [];
      let last = performance.now(), acc = 0;
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
        acc += dt;
        if (acc > 0.2) {
          acc = 0;
          const d = c.dots.find((x) => !x.on);
          if (d) { d.on = true; d.p = 0; d.lane = r() < c.s ? 1 : 0; d.el.classList.toggle('c', d.lane === 1); }
        }
        c.dots.forEach((d) => {
          if (!d.on) return;
          d.p += dt * 0.75;
          if (d.p >= 1) {
            d.on = false; gsap.set(d.el, { attr: { cx: -50, cy: -50 } });
            const tgt = d.lane ? ans : ads;
            tgt.classList.add('ping'); cut.push(gsap.delayedCall(0.12, () => tgt.classList.remove('ping')));
            if (cut.length > 30) cut.splice(0, 20);
            return;
          }
          const pt = c.lanes[d.lane].getPointAtLength(c.L[d.lane] * d.p);
          d.el.setAttribute('cx', pt.x); d.el.setAttribute('cy', pt.y);
        });
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); cut.forEach((k) => k.kill()); c.dots.forEach((d) => { d.on = false; d.el.setAttribute('cx', -50); }); ads.classList.remove('ping'); ans.classList.remove('ping'); };
    },
  });

  /* ═════════ 04 재료를 건넨 쪽 ═════════ */
  D.define('irony', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.ir-title', el), 0.1);
      tl.from($('.ir-n.a', el), { x: -60, opacity: 0, duration: 0.6 }, 0.5);
      pen(tl, $('.ir-arr path', el), 1.0, { duration: 0.7 });
      tl.from($('.ir-n.b', el), { x: 60, opacity: 0, duration: 0.6 }, 1.4)
        .from($('.ir-ref', el), { opacity: 0, duration: 0.5 }, 1.8)
        .from($('.ir-ill', el), { y: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.4);
      tap(tl, $('.ir-go', el), 2.0, { rotation: -5 });
      tl.from($$('.ir-go circle', el), { attr: { r: 0 }, stagger: 0.12, duration: 0.3, ease: 'back.out(3)' }, 2.3);
      const s1 = D.tl();
      s1.from($('.ir-rumor', el), { y: 20, opacity: 0, duration: 0.5 }, 0);
      hl(s1, $('.ir-rumor .hl', el), 0.4);
      const s2 = D.tl();
      tap(s2, $('.ir-dil', el), 0, { rotation: 5, y: 50 });
      hl(s2, $('.ir-dil .hl', el), 0.45);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 05 모든 것을 엮다 ═════════ */
  const HUB = [1140, 580], NODE = [[1140, 290], [1600, 440], [1600, 720], [1140, 880], [680, 720], [680, 440]];
  D.define('all', {
    build(el, c) {
      const svg = $('.al-svg', el), hub = $('.al-hub', el), nodes = $$('.al-n', el);
      c.lines = NODE.map(([x, y]) => S(svg, 'line', { class: 'al-l', x1: x, y1: y, x2: HUB[0], y2: HUB[1] }));
      c.sparks = NODE.map(() => S(svg, 'circle', { class: 'al-sp', r: 10, cx: -50, cy: -50 }));
      c.ringEl = S(svg, 'circle', { class: 'al-ring', cx: HUB[0], cy: HUB[1], r: 160 });
      c.on = [0, 0, 0, 0, 0, 0];
      c.paint = () => {
        nodes.forEach((n, i) => n.classList.toggle('on', !!c.on[i]));
        c.lines.forEach((l, i) => l.classList.toggle('on', !!c.on[i]));
        const full = c.on.every(Boolean);
        if (full && !hub.classList.contains('full')) hlNow($('.al-say .hl', el));
        hub.classList.toggle('full', full);
      };
      c.link = (i, quiet) => {
        if (c.on[i]) return;
        c.on[i] = 1; c.paint();
        if (quiet) return;
        D.sfx('tick');
        gsap.fromTo(c.sparks[i], { attr: { cx: NODE[i][0], cy: NODE[i][1] }, opacity: 1 }, { attr: { cx: HUB[0], cy: HUB[1] }, duration: 0.45, ease: 'power2.in', onComplete() {
          gsap.set(c.sparks[i], { opacity: 0 });
          gsap.fromTo(hub, { scale: 1.08 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
          gsap.fromTo(c.ringEl, { attr: { r: 160 }, opacity: 0.8 }, { attr: { r: 240 }, opacity: 0, duration: 0.7, ease: 'power2.out' });
        } });
      };
      el.addEventListener('click', (e) => { const n = e.target.closest('.al-n'); if (n) c.link(+n.dataset.i); });
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.al-title', el), 0.1);
      tl.from(hub, { scale: 0, opacity: 0, duration: 0.6, ease: 'back.out(1.8)' }, 0.4)
        .from(c.lines, { opacity: 0, duration: 0.5, stagger: 0.06 }, 0.8)
        .from(nodes, { scale: 0.6, opacity: 0, duration: 0.45, stagger: 0.09, ease: 'back.out(2)' }, 0.7)
        .from($('.al-say', el), { opacity: 0, y: 20, duration: 0.5 }, 1.4);
      handIn(tl, $('.al-hand', el), 1.6);
      const s1 = D.tl();
      s1.call(() => { c.on.forEach((v, i) => { if (!v) gsap.delayedCall(i * 0.12, () => c.link(i)); }); }, null, 0.05).to({}, { duration: 1 });
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.on = c.on.map(() => (atEnd ? 1 : 0)); c.paint(); },
    step(n, c, fwd) { if (!fwd && n === 0) { c.on = c.on.map(() => 0); c.paint(); } },
  });

  /* ═════════ 06 태생부터 멀티모달 ═════════ */
  D.define('born', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.bn-title', el), 0.1);
      tl.from($('.r0 .bn-who', el), { opacity: 0, duration: 0.4 }, 0.5)
        .from($('.r0 .txt', el), { scale: 0.6, opacity: 0, duration: 0.45, ease: 'back.out(2)' }, 0.6)
        .from($('.bn-later', el), { opacity: 0, x: -20, duration: 0.4 }, 1.1);
      tap(tl, $$('.r0 .add', el), 1.4, { stagger: 0.3, y: -40, rotation: 8 });
      tl.from($('.r0 .bn-cap', el), { opacity: 0, duration: 0.5 }, 2.4)
        .from($('.bn-ill', el), { x: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.4);
      const s1 = D.tl();
      s1.from($('.r1 .bn-who', el), { opacity: 0, duration: 0.4 }, 0)
        .from($('.bn-one', el), { scaleX: 0.2, opacity: 0, transformOrigin: '0% 50%', duration: 0.7, ease: 'power3.out' }, 0.1)
        .from($$('.bn-one span', el), { y: 20, opacity: 0, stagger: 0.05, duration: 0.35 }, 0.45)
        .from($('.r1 .bn-cap', el), { opacity: 0, duration: 0.5 }, 0.7);
      hl(s1, $('.r1 .hl', el), 1.0);
      const s2 = D.tl();
      s2.from($$('.bn-k', el), { y: 20, opacity: 0, stagger: 0.2, duration: 0.5 }, 0);
      handIn(s2, $('.bn-hand', el), 0.5);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 07 말로 옮기면 사라지는 것 ═════════ */
  /** 장면 하나를 그리는 작은 화면 */
  const makeFrame = (svg) => {
    S(svg, 'rect', { class: 'lf-bg', x: 0, y: 0, width: 440, height: 280 });
    for (let x = 40; x < 440; x += 40) S(svg, 'line', { class: 'lf-grid', x1: x, y1: 0, x2: x, y2: 280 });
    for (let y = 40; y < 280; y += 40) S(svg, 'line', { class: 'lf-grid', x1: 0, y1: y, x2: 440, y2: y });
    const wave = S(svg, 'path', { class: 'lf-wave' });
    const trail = S(svg, 'line', { class: 'lf-trail' });
    const ball = S(svg, 'circle', { class: 'lf-ball', r: 26 });
    const arrow = S(svg, 'path', { class: 'lf-arrow' });
    return {
      draw(sc, t) {
        const a = (sc.dir * Math.PI) / 180, ux = Math.cos(a), uy = -Math.sin(a), v = 0.12 + sc.spd * 0.55;
        const s = ((t * v) % 1) - 0.5, cx = 220 + ux * s * 300, cy = 120 + uy * s * 170;
        const col = `color-mix(in srgb, var(--sky) ${Math.round(sc.tone * 100)}%, var(--red))`;
        ball.setAttribute('cx', cx); ball.setAttribute('cy', cy); ball.style.fill = col;
        trail.setAttribute('x1', cx - ux * (40 + sc.spd * 80)); trail.setAttribute('y1', cy - uy * (40 + sc.spd * 80)); trail.setAttribute('x2', cx); trail.setAttribute('y2', cy); trail.style.stroke = col;
        const hx = cx + ux * 44, hy = cy + uy * 44, px = -uy, py = ux;
        arrow.setAttribute('d', `M${cx + ux * 30} ${cy + uy * 30}L${hx} ${hy}M${hx - ux * 12 + px * 9} ${hy - uy * 12 + py * 9}L${hx} ${hy}L${hx - ux * 12 - px * 9} ${hy - uy * 12 - py * 9}`);
        let d = '';
        for (let x = 10; x <= 430; x += 4) {
          const amp = 13 * (1 + sc.trem * 0.95 * Math.sin((x / 9) + t * 22));
          const y = 238 + amp * Math.sin(x / 11 - t * 5);
          d += (x === 10 ? 'M' : 'L') + x + ' ' + y.toFixed(1);
        }
        wave.setAttribute('d', d);
      },
    };
  };
  D.define('loss', {
    build(el, c) {
      c.F = $$('.ls-f', el).map(makeFrame);
      c.sc = { tone: 0.18, dir: 30, spd: 0.7, trem: 0.62 };
      const ins = $$('.ls-r input', el), say = $('.ls-say', el), deg = $('.ls-deg', el);
      c.sync = () => {
        ins.forEach((i) => { const k = i.dataset.k; i.value = k === 'dir' ? c.sc.dir : Math.round(c.sc[k] * 100); });
        const en = ALG.encode(c.sc), er = ALG.errors(c.sc);
        c.re = ALG.decode(en);
        say.innerHTML = `<b>${en.tone[0]}</b> 공이 <b>${en.dir[0]}</b> <b>${en.spd[0]}</b> 움직이며, <b>${en.trem[0]}</b> 소리를 낸다`;
        deg.textContent = Math.round(c.sc.dir) + '°';
        $$('.ls-err li', el).forEach((li) => { const v = er[li.dataset.k]; gsap.to($('u', li), { width: Math.min(100, (v / 0.25) * 100) + '%', duration: 0.25 }); $('b', li).textContent = Math.round(v * 100) + '%'; });
      };
      ins.forEach((i) => i.addEventListener('input', () => { const k = i.dataset.k; c.sc[k] = k === 'dir' ? +i.value : +i.value / 100; c.sync(); }));
      $('.ls-rnd', el).addEventListener('click', () => {
        const r = Math.random; const to = { tone: r(), dir: r() * 360, spd: r(), trem: r() };
        gsap.to(c.sc, { ...to, duration: 0.6, ease: 'power2.inOut', onUpdate: c.sync }); D.sfx('flip');
      });
      c.sync();
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.ls-title', el), 0.1);
      tl.from($('.ls-src', el), { x: -60, opacity: 0, duration: 0.6 }, 0.4)
        .from($('.ls-sl', el), { y: 30, opacity: 0, duration: 0.5 }, 0.7)
        .from($$('.ls-wire path', el), { opacity: 0, duration: 0.5, stagger: 0.2 }, 0.9);
      tap(tl, $('.ls-txt', el), 1.0);
      tl.from($$('.ls-out', el), { x: 60, opacity: 0, duration: 0.6, stagger: 0.25 }, 1.3)
        .from($('.ls-direct', el), { opacity: 0, duration: 0.5 }, 1.8)
        .from($('small.ls-src', el), { opacity: 0, duration: 0.5 }, 2.0);
      const s1 = D.tl(); tap(s1, $('.ls-deep', el), 0, { rotation: -4, y: 40 }); hl(s1, $$('.ls-deep .hl', el), 0.45, { stagger: 0.3 });
      return [tl, s1];
    },
    enter(el, c) { c.sc = { tone: 0.18, dir: 30, spd: 0.7, trem: 0.62 }; c.sync(); },
    live(el, c) {
      const t0 = performance.now();
      const tick = () => { const t = (performance.now() - t0) / 1000; c.F[0].draw(c.sc, t); c.F[1].draw(c.re, t); c.F[2].draw(c.sc, t); };
      tick(); gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 08 실시간으로 보고 말하기 ═════════ */
  D.define('track', {
    build(el, c) {
      const fr = $('.tk-frame', el), cv = $('canvas', fr);
      c.cv = cv; c.g = cv.getContext('2d', { willReadFrequently: true });
      c.ball = { x: 150, y: 150, vx: 150, vy: -90, r: 20 };
      let drag = false;
      const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 480, ((e.clientY - r.top) / r.height) * 280]; };
      fr.addEventListener('pointerdown', (e) => { drag = true; fr.setPointerCapture(e.pointerId); fr.classList.add('drag'); c.grab = at(e); c.lastUser = performance.now(); });
      fr.addEventListener('pointermove', (e) => { if (drag) { c.grab = at(e); c.lastUser = performance.now(); } });
      const up = () => { drag = false; c.grab = null; fr.classList.remove('drag'); };
      fr.addEventListener('pointerup', up); fr.addEventListener('pointercancel', up);
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.tk-title', el), 0.1);
      tl.from(fr, { scale: 0.92, opacity: 0, duration: 0.6, ease: 'back.out(1.6)' }, 0.4)
        .from($('.tk-help', el), { opacity: 0, duration: 0.5 }, 0.9)
        .from($('.tk-chat', el), { x: 60, opacity: 0, duration: 0.6 }, 0.8)
        .from($('.tk-src', el), { opacity: 0, duration: 0.5 }, 1.2);
      handIn(tl, $('.tk-hand', el), 1.4);
      const s1 = D.tl(); tap(s1, $('.tk-gen', el), 0, { rotation: 4, y: 40 });
      s1.from($$('.tk-io > *', el), { y: 14, opacity: 0, stagger: 0.06, duration: 0.3 }, 0.35);
      hl(s1, $('.tk-gen .hl', el), 0.9);
      return [tl, s1];
    },
    live(el, c) {
      const g = c.g, b = c.ball, log = $('.tk-log', el), box = $('.tk-box', el), lb = $('.tk-lb', el);
      const RED = D.color('red-rgb').split(/\s+/).map(Number);
      const col = { card: D.color('card'), sky: D.color('sky'), ink: D.color('ink'), red: D.color('red'), grid: D.rgba('ink', 0.07), soft: D.rgba('ink', 0.35) };
      log.innerHTML = ''; c.lastUser = -1e9;
      const t0 = performance.now(); let last = t0, vx = 0, vy = 0, pcx = null, pcy = null, cand = '', candT = 0, shown = '', lastLog = -1e9, wall = false;
      const say = (txt) => {
        const s = (performance.now() - t0) / 1000, li = document.createElement('li');
        li.innerHTML = `<small>${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}</small>${txt}`;
        log.appendChild(li); while (log.children.length > 4) log.firstChild.remove();
        gsap.from(li, { y: 16, opacity: 0, duration: 0.3, ease: 'back.out(2)' }); lastLog = performance.now();
      };
      const scene = () => {
        g.fillStyle = col.card; g.fillRect(0, 0, 480, 280);
        g.strokeStyle = col.grid; g.lineWidth = 1;
        for (let x = 20; x < 480; x += 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 280); g.stroke(); }
        for (let y = 20; y < 280; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(480, y); g.stroke(); }
        g.strokeStyle = col.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 250); g.lineTo(480, 250); g.stroke();
        g.fillStyle = col.sky; g.fillRect(330, 186, 86, 64); g.strokeRect(330, 186, 86, 64);
        g.beginPath(); g.arc(80, 222, 26, Math.PI, 0); g.fillStyle = col.soft; g.fill();
        g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fillStyle = col.red; g.fill();
      };
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (c.grab) { b.x += (c.grab[0] - b.x) * 0.5; b.y += (c.grab[1] - b.y) * 0.5; }
        else if (now - c.lastUser > 2500) {
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); } if (b.x > 480 - b.r) { b.x = 480 - b.r; b.vx = -Math.abs(b.vx); }
          if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); } if (b.y > 250 - b.r) { b.y = 250 - b.r; b.vy = -Math.abs(b.vy); }
        }
        b.x = D.clamp(b.x, b.r, 480 - b.r); b.y = D.clamp(b.y, b.r, 250 - b.r);
        scene();
        /* 그린 화면을 다시 읽어 주황 픽셀을 찾는다(정답 좌표는 쓰지 않는다) */
        const f = ALG.findColor(g.getImageData(0, 0, 480, 280).data, 480, 280, RED, 70, 2);
        if (!f) { box.style.opacity = 0; lb.style.opacity = 0; return; }
        box.style.opacity = 1; lb.style.opacity = 1;
        box.setAttribute('x', f.x0 - 5); box.setAttribute('y', f.y0 - 5); box.setAttribute('width', f.x1 - f.x0 + 10); box.setAttribute('height', f.y1 - f.y0 + 10);
        lb.setAttribute('x', f.x0 - 5); lb.setAttribute('y', f.y0 - 10); lb.textContent = `공 (${Math.round(f.cx)}, ${Math.round(f.cy)})`;
        if (pcx !== null && dt > 0) { vx += ((f.cx - pcx) / dt - vx) * 0.12; vy += ((f.cy - pcy) / dt - vy) * 0.12; }
        pcx = f.cx; pcy = f.cy;
        const atWall = f.x0 <= 2 || f.x1 >= 477 || f.y0 <= 2 || f.y1 >= 247;
        if (atWall && !wall && now - lastLog > 500) { say('벽에 부딪혔어요!'); shown = ''; }
        wall = atWall;
        const d = ALG.describe(vx, vy);
        if (d !== cand) { cand = d; candT = now; }
        if (cand !== shown && now - candT > 350 && now - lastLog > 900) { shown = cand; say(cand); }
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.grab = null; };
    },
  });

  /* ═════════ 09 무료라는 무기 ═════════ */
  D.define('free', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.fr-title', el), 0.1);
      tl.from($('.fr-tag', el), { y: -260, rotation: -14, opacity: 0, duration: 0.9, ease: 'back.out(1.3)' }, 0.4)
        .from($('.fr-big', el), { opacity: 0, scale: 0.7, duration: 0.4, ease: 'back.out(2)' }, 1.0)
        .from($$('.fr-list li', el), { x: -30, opacity: 0, stagger: 0.15, duration: 0.4 }, 1.1);
      pen(tl, $$('.fr-list path', el), 1.3, { duration: 0.35, stagger: 0.15 });
      tl.from($('.fr-vh', el), { opacity: 0, duration: 0.4 }, 1.6);
      tap(tl, $$('.fr-c', el), 1.8, { stagger: 0.25 });
      handIn(tl, $('.fr-hand', el), 2.4);
      const s1 = D.tl();
      s1.from($$('.fr-st', el), { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.18, duration: 0.5, ease: 'back.out(1.6)' }, 0)
        .from($('.fr-gen', el), { y: 20, opacity: 0, duration: 0.5 }, 0.6);
      hl(s1, $('.fr-gen .hl', el), 1.0);
      return [tl, s1];
    },
  });

  /* ═════════ 10 동그라미만 그리면 ═════════ */
  D.define('circle', {
    build(el, c) {
      const svg = $('.ci-ink', el), path = $('.ci-stroke', el), marks = $('.ci-marks', el);
      const what = $('.ci-what', el), q = $('.ci-q', el), msg = $('.ci-msg', el);
      c.pts = [];
      const toSvg = (e) => { const r = svg.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 960, ((e.clientY - r.top) / r.height) * 640]; };
      const dOf = (P, close) => P.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('') + (close ? 'Z' : '');
      c.clear = () => { c.pts = []; path.setAttribute('d', ''); marks.innerHTML = ''; what.textContent = '—'; q.textContent = ''; msg.innerHTML = '사진 위에 손가락으로 그리듯, 마우스를 누른 채 물건 하나를 빙 둘러 보세요.'; };
      c.judge = () => {
        const P = c.pts;
        path.setAttribute('d', dOf(P, true));
        marks.innerHTML = '';
        const got = ALG.lassoPick(P, ALG.OBJS);
        got.forEach((g) => { const o = ALG.OBJS[g.i]; const m = S(marks, 'ellipse', { class: 'ci-mk', cx: o.cx, cy: o.cy, rx: o.rx + 14, ry: o.ry + 14 }); gsap.from(m, { opacity: 0, duration: 0.3 }); });
        if (!got.length) { what.textContent = '—'; q.textContent = ''; msg.innerHTML = '동그라미 안에 물건이 충분히 들어오지 않았어요. <b>물건 하나를 통째로</b> 둘러 보세요.'; return; }
        if (got.length > 1) { what.textContent = got.length + '개?'; q.textContent = ''; msg.innerHTML = got.map((g) => ALG.OBJS[g.i].name).join(', ') + ' — 여러 개가 들어왔어요. <b>하나만</b> 둘러 보세요.'; return; }
        const o = ALG.OBJS[got[0].i];
        what.textContent = o.name; q.textContent = o.q;
        msg.innerHTML = `물건의 <b>${Math.round(got[0].f * 100)}%</b>가 동그라미 안에 들어왔어요. 이 부분만 떼어 AI가 검색합니다.`;
        gsap.from(what, { scale: 0.7, opacity: 0, duration: 0.4, ease: 'back.out(2.4)' }); D.sfx('lamp');
      };
      let drag = false;
      svg.addEventListener('pointerdown', (e) => { if (c.demo) c.demo.kill(); drag = true; svg.setPointerCapture(e.pointerId); c.pts = [toSvg(e)]; marks.innerHTML = ''; path.setAttribute('d', dOf(c.pts)); });
      svg.addEventListener('pointermove', (e) => {
        if (!drag) return; const p = toSvg(e), l = c.pts[c.pts.length - 1];
        if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 5) { c.pts.push(p); path.setAttribute('d', dOf(c.pts)); }
      });
      const up = () => { if (!drag) return; drag = false; if (c.pts.length > 6) c.judge(); else c.clear(); };
      svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
      /* 시범: 찻잔을 한 바퀴 두른다 */
      c.runDemo = () => {
        const o = ALG.OBJS[2], o2 = { k: 0 };
        c.pts = [];
        c.demo = gsap.to(o2, { k: 1, duration: 1.3, ease: 'power1.inOut', delay: 1.6, onUpdate() {
          const n = Math.round(o2.k * 48), P = [];
          for (let i = 0; i <= n; i++) { const a = -2.2 + (i / 48) * Math.PI * 2.08, w = 1 + 0.06 * Math.sin(i * 0.9); P.push([o.cx + Math.cos(a) * (o.rx + 34) * w, o.cy + Math.sin(a) * (o.ry + 30) * w]); }
          c.pts = P; path.setAttribute('d', dOf(P));
        }, onComplete: () => c.judge() });
      };
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.ci-title', el), 0.1);
      tl.from($('.ci-photo', el), { y: 60, rotation: 3, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.3)
        .from($('.ci-res', el), { x: 60, opacity: 0, duration: 0.6 }, 0.8);
      tap(tl, $('.ci-dev', el), 1.1, { rotation: -5 });
      hl(tl, $('.ci-dev .hl', el), 1.5);
      handIn(tl, $('.ci-hand', el), 1.8);
      tl.from($('.ci-foot', el), { opacity: 0, duration: 0.5 }, 1.9);
      return [tl];
    },
    enter(el, c) { c.clear(); c.runDemo(); },
    leave(el, c) { if (c.demo) c.demo.kill(); },
  });

  /* ═════════ 11 딥 리서치 ═════════ */
  const STX = [315, 745, 1175, 1625];
  D.define('deep', {
    build(el, c) {
      const sites = $('.dp-sites', el);
      sites.innerHTML = '<i></i>'.repeat(40);
      c.cells = $$('i', sites); c.t = 0;
      const plan = $('.dp-plan', el), notes = $('.dp-notes', el), rep = $('.dp-rep', el), cnt = $('.dp-cnt b', el), bot = $('.dp-bot', el), st = $$('.dp-st', el);
      c.reset = () => {
        if (c.run) c.run.kill();
        st.forEach((s) => s.classList.remove('on')); plan.innerHTML = ''; notes.innerHTML = ''; cnt.textContent = '0';
        c.cells.forEach((x) => x.classList.remove('on', 'hit'));
        gsap.set($$('i', rep), { opacity: 0 }); $('span', rep).textContent = '0쪽';
        gsap.set(bot, { opacity: 0, x: STX[0] - 192, y: 0 });
      };
      c.go = () => {
        c.reset();
        const T = ALG.TOPICS[c.t], tl = gsap.timeline();
        plan.innerHTML = T.plan.map((p) => `<li>${p}</li>`).join('');
        notes.innerHTML = T.notes.map((n, i) => `<span style="left:${[0, 170, 20, 180][i]}px;top:${[0, 22, 84, 104][i]}px;transform:rotate(${[-4, 3, 2, -3][i]}deg)">${n}</span>`).join('');
        const hop = (k, at) => { tl.to(bot, { x: STX[k] - 192, duration: 0.6, ease: 'power2.inOut' }, at).call(() => { st[k].classList.add('on'); D.sfx('tick'); }, null, at + 0.6); };
        tl.to(bot, { opacity: 1, duration: 0.2 }, 0).call(() => st[0].classList.add('on'), null, 0.1)
          .from($$('li', plan), { x: -20, opacity: 0, stagger: 0.3, duration: 0.3 }, 0.2);
        hop(1, 1.3);
        const o = { n: 0 };
        tl.to(o, { n: T.sites, duration: 2.0, ease: 'none', onUpdate() {
          const k = Math.round(o.n); cnt.textContent = k;
          c.cells.forEach((x, i) => { x.classList.toggle('on', i < k); x.classList.toggle('hit', i < k && i % 5 === 2); });
        } }, 2.0);
        hop(2, 4.1);
        tl.from($$('span', notes), { scale: 0.6, opacity: 0, stagger: 0.22, duration: 0.35, ease: 'back.out(2.4)' }, 4.8);
        hop(3, 5.8);
        tl.to($$('i', rep), { opacity: 1, stagger: 0.18, duration: 0.25 }, 6.5)
          .add(D.count($('span', rep), 0, T.pages, 0.8, (v) => Math.round(v) + '쪽', 'power2.out'), 6.6)
          .call(() => D.sfx('bell'), null, 7.3);
        c.run = tl;
      };
      el.addEventListener('click', (e) => {
        const t = e.target.closest('.dp-t'), g = e.target.closest('[data-act=go]');
        if (t) { c.t = +t.dataset.t; $$('.dp-t', el).forEach((x) => x.classList.toggle('on', x === t)); c.go(); }
        else if (g) c.go();
      });
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.dp-title', el), 0.1);
      tl.from($('.dp-ill', el), { x: 80, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.3)
        .from($('.dp-top', el), { y: 20, opacity: 0, duration: 0.5 }, 0.6)
        .from($('.dp-route path', el), { opacity: 0, duration: 0.5 }, 0.8)
        .from(st, { y: 40, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.8)
        .from([$('.dp-src', el), $('.dp-when', el)], { opacity: 0, duration: 0.5 }, 1.3);
      hl(tl, $('.dp-when .hl', el), 1.7);
      const s1 = D.tl(); tap(s1, $('.dp-agent', el), 0, { rotation: 5, y: 40 }); hl(s1, $('.dp-agent .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); c.later = gsap.delayedCall(1.8, c.go); },
    leave(el, c) { if (c.later) c.later.kill(); if (c.run) c.run.kill(); },
  });

  /* ═════════ 12 나를 아는 비서 ═════════ */
  D.define('me', {
    build(el, c) {
      const btns = $$('.me-s', el), ans = $('.me-ans', el), bars = $$('.me-bar i', el);
      c.f = { mail: false, tube: false, map: false };
      const tags = { mail: $('.t-mail', el), tube: $('.t-tube', el), map: $('.t-map', el) };
      c.paint = (anim) => {
        btns.forEach((b) => b.classList.toggle('on', c.f[b.dataset.k]));
        Object.keys(tags).forEach((k) => gsap.to(tags[k], { opacity: c.f[k] ? 1 : 0, scale: c.f[k] ? 1 : 0.6, svgOrigin: '210 260', duration: anim ? 0.35 : 0, ease: 'back.out(2)' }));
        const a = ALG.answer(c.f);
        ans.innerHTML = a.html; bars.forEach((b, i) => b.classList.toggle('on', i < a.n));
        if (anim) { gsap.from(ans, { opacity: 0.2, y: 8, duration: 0.35 }); hlNow($$('.hl', ans)); }
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.me-s'); if (!b) return; const k = b.dataset.k; c.f[k] = !c.f[k]; D.sfx('key'); c.paint(true); });
      c.paint(false);
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.me-title', el), 0.1);
      tl.from(btns, { x: -50, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.5)
        .from($$('.me-body, .me-head', el), { scale: 0.6, opacity: 0, transformOrigin: '50% 100%', duration: 0.6, ease: 'back.out(1.8)' }, 0.6)
        .from($('.me-know', el), { opacity: 0, duration: 0.4 }, 1.0)
        .from($('.me-ask', el), { x: 60, opacity: 0, duration: 0.5 }, 1.0)
        .from(ans, { y: 30, opacity: 0, duration: 0.5 }, 1.3)
        .from($('.me-src', el), { opacity: 0, duration: 0.5 }, 1.5);
      const s1 = D.tl();
      s1.from($('.me-wall svg', el), { y: 40, opacity: 0, duration: 0.6, ease: 'back.out(1.6)' }, 0).from($('.me-wall p', el), { x: 30, opacity: 0, duration: 0.5 }, 0.3);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.f = { mail: !!atEnd, tube: !!atEnd, map: !!atEnd }; c.paint(false); },
  });

  /* ═════════ 13 풀스택 AI 공장 ═════════ */
  const FLOOR = [
    ['TPU', '자체 개발한 AI 칩', '<b>1층 · 칩</b> 엔비디아의 GPU에만 의존하지 않고, 자체 개발한 TPU로 훨씬 적은 전력으로도 AI 서비스를 효율적으로 제공합니다.'],
    ['구글 클라우드', '데이터센터와 막강한 인프라', '<b>2층 · 인프라</b> AI가 돌아가는 터전, 구글 클라우드의 막강한 인프라.'],
    ['구글 딥마인드 · 제미나이', '연구 역량과 모델', '<b>3층 · 기술력</b> 구글 딥마인드의 연구 역량이 만든 제미나이.'],
    ['검색 · 지메일 · 유튜브 · 지도 · 워크스페이스', '우리가 매일 쓰는 서비스', '<b>4층 · 애플리케이션</b> 일상의 모든 접점에서 우리를 만나는 서비스.'],
  ];
  D.define('stack', {
    build(el, c) {
      const fl = $$('.sk-fl', el), parts = $$('.sk-p', el), msg = $('.sk-msg', el), done = $('.sk-done', el);
      c.on = [0, 0, 0, 0];
      const slot = (f) => $(`.sk-fl[data-f="${f}"] .sk-slot`, el);
      c.paint = () => {
        fl.forEach((x) => { const f = +x.dataset.f; x.classList.toggle('on', !!c.on[f]); $('.sk-slot', x).innerHTML = c.on[f] ? `${FLOOR[f][0]}<small>${FLOOR[f][1]}</small>` : '빈 층'; });
        parts.forEach((p) => p.classList.toggle('used', !!c.on[+p.dataset.f]));
        const full = c.on.every(Boolean);
        gsap.to(done, { opacity: full ? 1 : 0, duration: 0.4 });
        done.style.pointerEvents = full ? 'auto' : 'none';
        if (full) msg.innerHTML = '<b>풀스택 완성</b> — 칩부터 서비스까지, 한 회사 안에서 이어집니다.';
      };
      c.place = (f, anim) => {
        if (c.on[f]) return;
        const p = parts.find((x) => +x.dataset.f === f), s = slot(f);
        const a = p.getBoundingClientRect(), b = s.getBoundingClientRect();
        c.on[f] = 1; c.paint();
        msg.innerHTML = c.on.every(Boolean) ? msg.innerHTML : FLOOR[f][2];
        if (anim) {
          gsap.from(s, { x: (a.left - b.left) / D.scale, y: (a.top - b.top) / D.scale, duration: 0.55, ease: 'power3.out' });
          gsap.fromTo(s.parentNode, { scale: 1.04 }, { scale: 1, duration: 0.4, delay: 0.5, ease: 'back.out(3)' });
          D.sfx('thud');
        }
        if (c.on.every(Boolean)) { gsap.from(done, { y: 30, rotation: 5, duration: 0.5, delay: 0.3, ease: 'back.out(2)' }); gsap.delayedCall(0.6, () => hlNow($('.sk-done .hl', el))); }
      };
      el.addEventListener('click', (e) => {
        const p = e.target.closest('.sk-p'), r = e.target.closest('[data-act=reset]');
        if (p) c.place(+p.dataset.f, true);
        else if (r) { c.on = [0, 0, 0, 0]; c.paint(); msg.textContent = '오른쪽 부품을 눌러 공장의 알맞은 층에 넣어 보세요.'; }
      });
      c.paint();
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.sk-title', el), 0.1);
      tl.from($('.sk-ill', el), { y: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from($('.sk-tower', el), { scaleY: 0, transformOrigin: '50% 100%', duration: 0.7, ease: 'power3.out' }, 0.5)
        .from(fl.slice().reverse(), { opacity: 0, y: 20, stagger: 0.1, duration: 0.35 }, 0.9)
        .from(parts, { x: 60, opacity: 0, stagger: 0.1, duration: 0.45 }, 1.1)
        .from([msg, $('.sk-rw', el)], { opacity: 0, duration: 0.4 }, 1.6);
      const s1 = D.tl();
      s1.call(() => { [0, 1, 2, 3].forEach((f, i) => { if (!c.on[f]) gsap.delayedCall(i * 0.25, () => c.place(f, true)); }); }, null, 0.05).to({}, { duration: 1.4 });
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.on = [0, 0, 0, 0].map(() => (atEnd ? 1 : 0)); c.paint(); $('.sk-msg', el).textContent = '오른쪽 부품을 눌러 공장의 알맞은 층에 넣어 보세요.'; if (atEnd) c.paint(); },
    step(n, c, fwd) { if (!fwd && n === 0) { c.on = [0, 0, 0, 0]; c.paint(); } },
  });

  /* ═════════ 14 하루 3분의 계산 ═════════ */
  D.define('tpu', {
    build(el, c) {
      const blds = $('.tp-blds', el), need = $('.tp-need b', el), mm = $('.tp-min b', el), msg = $('.tp-msg', el);
      /* 앞줄 6채(지금의 용량) + 뒷줄 두 줄(늘려야 할 용량) */
      c.B = [];
      for (let row = 2; row >= 0; row--) for (let i = 0; i < 6; i++) {
        const x = 40 + i * 172 + row * 34, base = 330 - row * 112, h = 104 - row * 6, w = 136;
        const gEl = S(blds, 'g', { class: 'tp-bg' + (row ? ' x' : '') });
        S(gEl, 'path', { class: 'tp-b' + (row ? ' x' : ''), d: `M${x} ${base}V${base - h}L${x + w * 0.25} ${base - h - 14}H${x + w * 0.75}L${x + w} ${base - h}V${base}Z` });
        for (let k = 1; k <= 3; k++) S(gEl, 'path', { class: 'tp-v', d: `M${x + 18} ${base - h + k * 24}H${x + w - 18}` });
        c.B.push({ g: gEl, row, i, x, base });
      }
      c.m = 0; c.shownN = 6;
      c.render = (anim) => {
        const n = ALG.buildings(c.m), cap = ALG.capacity(c.m);
        need.textContent = '×' + cap.toFixed(1); mm.textContent = Number.isInteger(c.m) ? c.m : c.m.toFixed(1);
        c.B.forEach((b) => { const k = b.row * 6 + b.i, vis = b.row === 0 || k < n; b.g.style.opacity = vis ? 1 : 0; });
        if (anim && n > c.shownN) c.B.filter((b) => b.row && b.row * 6 + b.i < n && b.row * 6 + b.i >= c.shownN).forEach((b) => gsap.from(b.g, { y: -30, opacity: 0, duration: 0.3, ease: 'back.out(2)' }));
        c.shownN = n;
        msg.innerHTML = c.m === 0 ? '지금 있는 데이터센터 그대로.'
          : c.m === 3 ? '<b>하루 3분이면, 데이터센터 용량을 두 배로</b> 늘려야 한다 — 2013년경 구글이 얻은 계산 결과입니다.'
          : `하루 ${mm.textContent}분이면 용량 <b>${cap.toFixed(1)}배</b>(단순 계산).`;
      };
      c.setK = knob($('.tp-track', el), $('.tp-knob', el), $('.tp-fill', el), (f) => { c.user = true; c.m = Math.round(f * 12) / 2; c.setK(c.m / 6); c.render(true); });
      c.render(false);
      const ans = $('.tp-ans', el), opts = $$('.tp-o', el);
      const SAY = [
        '구글의 선택은 반대였습니다. 엔비디아 GPU를 대량 구매하는 대신, <b>AI 연산에만 특화된 칩을 직접 만들기로</b> 했습니다. 그것이 TPU 프로젝트의 시작입니다.',
        '구글도 같은 선택을 했습니다. GPU를 대량 구매하는 대신 <b>AI 연산에만 특화된 칩을 직접</b> — 그것이 TPU 프로젝트의 시작입니다.',
      ];
      opts.forEach((o) => o.addEventListener('click', () => {
        opts.forEach((x) => x.classList.toggle('on', x === o));
        ans.innerHTML = SAY[+o.dataset.o] + '<br><span class="hl">2015년부터 구글이 자체 설계해 데이터센터에서 쓰는 AI 전용 프로세서</span>, TPU.';
        gsap.from(ans, { opacity: 0, y: 10, duration: 0.4 }); hlNow($('.hl', ans)); D.sfx('key');
      }));
      c.clearPick = () => { opts.forEach((x) => x.classList.remove('on')); ans.innerHTML = ''; };
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.tps-title', el), 0.1);
      tl.from($('.tp-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.4)
        .from($('.tp-ground', el), { scaleX: 0, transformOrigin: '0% 50%', duration: 0.6 }, 0.5)
        .from(c.B.filter((b) => !b.row).map((b) => b.g), { y: 40, opacity: 0, stagger: 0.07, duration: 0.4, ease: 'back.out(2)' }, 0.7)
        .from([$('.tp-need', el), $('.tp-ctl', el), msg], { opacity: 0, y: 20, duration: 0.5, stagger: 0.1 }, 1.0)
        .from($('.tp-ill', el), { x: 80, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.4)
        .from($('.tp-pick', el), { y: 40, opacity: 0, duration: 0.6 }, 1.4)
        .from($('.tp-src', el), { opacity: 0, duration: 0.5 }, 1.6);
      hl(tl, $('.tp-lead .hl', el), 0.9);
      return [tl];
    },
    enter(el, c, { atEnd }) {
      c.user = false; c.m = 0; c.setK(0); c.render(false); c.clearPick();
      const o = { m: 0 };
      c.auto = gsap.to(o, { m: 3, duration: 1.8, delay: 1.8, ease: 'power2.inOut', onUpdate() { if (c.user) { c.auto.kill(); return; } c.m = Math.round(o.m * 2) / 2; c.setK(o.m / 6); c.render(true); } });
      if (atEnd) c.auto.progress(1);
    },
    leave(el, c) { if (c.auto) c.auto.kill(); },
  });

  /* ═════════ 15 텐서와 전용 칩 ═════════ */
  D.define('tensor', {
    build(el, c) {
      const svg = $('.tn-svg', el), read = $('.tn-read', el);
      const NAMES = ['숫자 하나', '한 줄', '한 판', '한 덩어리'];
      const r = ALG.rng(7), DIG = Array.from({ length: 64 }, () => Math.floor(r() * 10));
      c.d = 0;
      c.draw = (anim) => {
        svg.innerHTML = '';
        const d = c.d, n = 4, cells = [];
        const cell = (x, y, s, cls, txt) => {
          const g = S(svg, 'g'); S(g, 'rect', { class: cls, x, y, width: s, height: s, rx: 3 });
          if (txt !== null) S(g, 'text', { class: 'tn-t', x: x + s / 2, y: y + s / 2 }).textContent = txt;
          cells.push(g); return g;
        };
        if (d === 0) cell(310, 170, 80, 'tn-c0', DIG[0]);
        else if (d === 1) for (let i = 0; i < n; i++) cell(190 + i * 80, 170, 80, 'tn-c0', DIG[i]);
        else if (d === 2) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) cell(190 + i * 80, 50 + j * 80, 80, 'tn-c0', DIG[j * 4 + i]);
        else for (let k = n - 1; k >= 0; k--) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
          const s = 64, ox = 170 + k * 40, oy = 160 - k * 40;
          cell(ox + i * s, oy + j * s, s, ['tn-c0', 'tn-c1', 'tn-c2', 'tn-c2'][k], k ? null : DIG[16 * k + j * 4 + i]);
        }
        const t = ALG.tensor(d);
        $('b', read).textContent = d; $('span', read).textContent = `· ${NAMES[d]}`;
        $('.tn-cnt', el).innerHTML = `${d ? '한 방향에 4개씩 ' + t.shape + ' →' : ''} 숫자 <b class="mono">${t.count}</b>개`;
        if (anim) gsap.from(cells, { scale: 0.3, opacity: 0, transformOrigin: '50% 50%', stagger: { each: d === 3 ? 0.008 : 0.03, from: 'start' }, duration: 0.3, ease: 'back.out(2)' });
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.tn-b'); if (!b) return; c.user = true; c.d = D.clamp(c.d + +b.dataset.d, 0, 3); D.sfx('tick'); c.draw(true); });
      c.draw(false);
      const tl = D.tl(); kick(tl, el);
      rise(tl, $('.tn-title', el), 0.1);
      tl.from($('.tn-def', el), { y: 20, opacity: 0, duration: 0.5 }, 0.4)
        .from(svg, { opacity: 0, duration: 0.5 }, 0.6)
        .from([$('.tn-ctl', el), $('.tn-cnt', el)], { y: 20, opacity: 0, duration: 0.5 }, 0.8)
        .from($$('.tn-c', el), { y: 50, opacity: 0, stagger: 0.2, duration: 0.6 }, 0.9)
        .from($('.tn-x', el), { scale: 0, duration: 0.4, ease: 'back.out(3)' }, 1.2)
        .from($('.tn-src', el), { opacity: 0, duration: 0.5 }, 1.4);
      hl(tl, $$('.tn-def .hl, .tn-c .hl', el), 1.3, { stagger: 0.25 });
      const s1 = D.tl(); tap(s1, $('.tn-so', el), 0, { rotation: -4, y: 40 }); hl(s1, $('.tn-so .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) {
      c.user = false; c.d = atEnd ? 3 : 0; c.draw(false);
      c.calls = [1, 2, 3].map((d, i) => gsap.delayedCall(1.6 + i * 1.1, () => { if (c.user) return; c.d = d; c.draw(true); }));
      if (atEnd) c.calls.forEach((k) => k.kill());
    },
    leave(el, c) { (c.calls || []).forEach((k) => k.kill()); },
  });

  /* ═════════ 16 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '구글은 소프트웨어, 기술력, 인프라를 모두 풀스택으로 갖췄습니다. 자체 개발한 TPU로 더 적은 전력으로 AI를 돌리고, 지메일·유튜브·지도에 쌓인 데이터는 경쟁사가 쉽게 넘볼 수 없는 성벽입니다.',
        '트랜스포머를 만든 것도, 딥 리서치를 먼저 발표한 것도 구글이었지만 제품으로 먼저 내놓은 쪽은 오픈AI였습니다. 기존 사업이 너무 잘되면 새 기술을 상용화하기 어렵다는 혁신자의 딜레마도 여전합니다.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 2.2 }); D.sfx('key');
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.en-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i ? 6 : -6), opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      s1.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.7);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
