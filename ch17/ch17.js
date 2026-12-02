/* 17장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  // 받침 유무(0이면 없음, 8이면 ㄹ). 조사를 고를 때 쓴다
  const _bat = (s) => { const t = String(s), c = t.charCodeAt(t.length - 1) - 0xAC00; return c >= 0 && c <= 11171 ? c % 28 : 0; };
  const _ro = (s) => { const b = _bat(s); return b === 0 || b === 8 ? "로" : "으로"; };
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const fmt = (v, d = 0) => v.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch17_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /* 차: 사람을 본 순간부터 판단이 돌아올 때까지는 그대로 달리고(판단 대기), 그다음 일정한 감속도로 제동한다 */
  ALG.CAR = { START: 5, CROSS: 65, A: 7, EDGE: 0.01 };
  ALG.car = (mode, kmh, lat) => {
    const v = kmh / 3.6, t = mode === 'edge' ? ALG.CAR.EDGE : lat;
    const blind = v * t, brake = (v * v) / (2 * ALG.CAR.A), total = blind + brake, stop = ALG.CAR.START + total;
    return { v, t, blind, brake, total, stop, over: stop - ALG.CAR.CROSS, tStop: t + v / ALG.CAR.A };
  };
  /** 시각 t초에 차가 사람을 본 곳에서 얼마나 갔는가(m) */
  ALG.carPos = (r, t) => {
    if (t <= r.t) return r.v * t;
    const u = Math.min(t - r.t, r.v / ALG.CAR.A);
    return r.blind + r.v * u - (ALG.CAR.A * u * u) / 2;
  };
  /* 스마트 공장: 통신망은 카메라 CAP 대 분량까지, 이상 장면 비율 RATE */
  ALG.FAC = { CAP: 400, RATE: 0.03 };
  ALG.factory = (n, mode) => {
    const load = mode === 'edge' ? n * ALG.FAC.RATE : n, util = load / ALG.FAC.CAP;
    return { load, util, cost: (load / n) * 100, jam: util >= 1, wait: util < 1 ? 1 / (1 - util) : Infinity };
  };
  /* 칩: 블록별 전력(개념도). e = AI에 꼭 필요한 블록 */
  ALG.BLOCKS = [
    { k: 'm', e: 1, p: 25, name: '행렬 곱셈', sub: 'AI 연산의 핵심', x: 90, y: 90, w: 250, h: 210 },
    { k: 'a', e: 1, p: 10, name: '활성화 함수', sub: '신호를 켤지 말지', x: 90, y: 316, w: 250, h: 96 },
    { k: 'g1', e: 0, p: 18, name: '그래픽용 기능', sub: 'AI엔 쓰지 않음', x: 356, y: 90, w: 194, h: 140 },
    { k: 'g2', e: 0, p: 20, name: '그래픽용 기능', sub: 'AI엔 쓰지 않음', x: 356, y: 246, w: 194, h: 166 },
    { k: 'g3', e: 0, p: 12, name: '그래픽용 기능', sub: 'AI엔 쓰지 않음', x: 90, y: 428, w: 190, h: 122 },
    { k: 'g4', e: 0, p: 15, name: '그래픽용 기능', sub: 'AI엔 쓰지 않음', x: 296, y: 428, w: 254, h: 122 },
  ];
  ALG.power = (gone) => ALG.BLOCKS.reduce((s, b) => s + (gone.has(b.k) ? 0 : b.p), 0);
  ALG.canRunAI = (gone) => ALG.BLOCKS.every((b) => !b.e || !gone.has(b.k));
  /* TOPS: 초당 T조 번. 사람이 1초에 한 번씩 하면 몇 년? (1년 = 365.25일) */
  ALG.YEAR = 365.25 * 24 * 3600;
  ALG.tops = (T) => { const ops = T * 1e12; return { ops, years: ops / ALG.YEAR, man: Math.round(ops / ALG.YEAR / 1e4) }; };
  /* 라우터: 어려움(d=2)은 LLM 으로, 쉬움(d=1)은 SLM 으로. SLM 은 어려운 요청을 제대로 풀지 못한다 */
  ALG.REQ = [
    ['생일 축하 문구 쓰기', 1], ['내일 날씨 묻기', 1], ['수학 증명 풀기', 2], ['회의 메모 세 줄 요약', 1],
    ['법률 상담', 2], ['문자 맞춤법 고치기', 1], ['계약서 위험 조항 검토', 2], ['알람 맞추기', 1],
  ];
  ALG.COST = { slm: 1, llm: 10 }; ALG.TIME = { slm: 1, llm: 4 };
  ALG.pick = (pol, d) => (pol === 'llm' ? 'llm' : pol === 'slm' ? 'slm' : d >= 2 ? 'llm' : 'slm');
  ALG.route = (pol, reqs = ALG.REQ) => reqs.reduce((r, [, d]) => {
    const m = ALG.pick(pol, d);
    r.cost += ALG.COST[m]; r.time += ALG.TIME[m]; r.fail += m === 'slm' && d >= 2 ? 1 : 0; r.to.push(m);
    return r;
  }, { cost: 0, time: 0, fail: 0, to: [] });
  D.ch17 = ALG;
  if (typeof document === 'undefined' || !document.createElementNS) return;

  /* ═════════ 01 표지 ═════════ */
  const CHIP = [1410, 646], SKY = [1443, 352];
  D.define('cover', {
    build(el, c) {
      const fx = $('.cv-fx', el);
      c.dl = S(fx, 'path', { class: 'cv-dl', d: `M${CHIP[0]} ${CHIP[1] - 40}C${CHIP[0] - 30} 560 ${SKY[0] - 40} 440 ${SKY[0]} ${SKY[1] + 34}` });
      c.rings = Array.from({ length: 4 }, () => S(fx, 'circle', { class: 'cv-rg', cx: CHIP[0], cy: CHIP[1], r: 20 }));
      c.pk = S(fx, 'circle', { class: 'cv-pk', r: 8, cx: CHIP[0], cy: CHIP[1] });
      c.hot = S(fx, 'circle', { class: 'cv-hot', cx: CHIP[0], cy: CHIP[1], r: 70 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.12, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.8 }), 0.5)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.2);
      pen(tl, $('.cv-ring path', el), 2.4, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.8)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.0);
      tap(tl, $('.cv-note', el), 3.3);
      return [tl];
    },
    live(el, c) {
      const img = $('.cv-print img', el), tws = [];
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      let k = 0, lastRing = 0, lastPk = 0;
      const ring = (big) => {
        const r = c.rings[k++ % c.rings.length];
        tws.push(gsap.fromTo(r, { attr: { r: 18 }, opacity: 0.9 }, { attr: { r: big ? 120 : 80 }, opacity: 0, duration: big ? 1.1 : 1.4, ease: 'power2.out' }));
      };
      const packet = () => {
        const L = c.dl.getTotalLength(), o = { t: 0 };
        tws.push(gsap.timeline()
          .to(o, { t: 0.55, duration: 0.9, ease: 'power1.in', onStart() { c.pk.style.opacity = 1; }, onUpdate() { const p = c.dl.getPointAtLength(L * o.t); c.pk.setAttribute('cx', p.x); c.pk.setAttribute('cy', p.y); } })
          .to(c.pk, { attr: { cy: '+=90' }, opacity: 0, duration: 0.6, ease: 'power2.in' }));
      };
      const t0 = performance.now();
      const tick = () => {
        const now = performance.now();
        qx((D.pointer.x - 960) * -0.015); qy((D.pointer.y - 540) * -0.015);
        if (now - t0 < 3600) return;
        const near = now - D.pointer.moved < 300 && Math.hypot(D.pointer.x - CHIP[0], D.pointer.y - CHIP[1]) < 90;
        if (now - lastRing > (near ? 260 : 1700)) { lastRing = now; ring(near); if (near && Math.random() < 0.3) D.sfx('tick'); }
        if (now - lastPk > 3200) { lastPk = now; packet(); }
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); tws.forEach((t) => t.kill()); gsap.set([...c.rings, c.pk], { opacity: 0 }); };
    },
  });

  /* ═════════ 02 질문의 긴 여행 ═════════ */
  D.define('trip', {
    build(el, c) {
      const out = $('.tr-out', el), back = $('.tr-back', el), pk = $('.tr-pk', el), cut = $('.tr-cut', el), gpu = $('.tr-gpu', el);
      const ans = $('.ph-a', el), msg = $('.tr-msg', el), sendB = $('[data-act=send]', el), off = $('.tr-off', el), sig = $('.ph-sig', el), legs = $$('.tr-legs li', el);
      const BRK = 0.42;
      c.Lo = out.getTotalLength(); c.Lb = back.getTotalLength();
      const bp = out.getPointAtLength(c.Lo * BRK);
      cut.setAttribute('transform', `translate(${bp.x - 859} ${bp.y - 325})`);
      c.gpus = [0, 1, 2, 3].map((i) => S(gpu, 'rect', { x: 1712, y: 503 + i * 27.5, width: 50, height: 20, rx: 3 }));
      const at = (path, L, t) => { const p = path.getPointAtLength(L * t); pk.setAttribute('cx', p.x); pk.setAttribute('cy', p.y); };
      c.lit = (n) => legs.forEach((li, i) => li.classList.toggle('on', i < n));
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null;
        gsap.set(pk, { opacity: 0 }); gsap.set(c.gpus, { opacity: 0 }); c.lit(0);
        ans.className = 'ph-a'; ans.textContent = '';
        sendB.disabled = false;
        el.classList.toggle('off', off.checked);
        sig.textContent = off.checked ? '× 연결 없음' : '● ● ● ●';
        msg.innerHTML = off.checked ? '인터넷이 끊겼습니다. 그래도 ‘질문 보내기’를 눌러 보세요.' : '‘질문 보내기’를 눌러 질문이 어디까지 다녀오는지 따라가 보세요.';
      };
      c.send = () => {
        c.reset(); sendB.disabled = true;
        const o = { t: 0 }, tl = gsap.timeline({ onComplete() { c.anim = null; sendB.disabled = false; } }); c.anim = tl;
        tl.call(() => { c.lit(1); D.sfx('key'); msg.innerHTML = '질문이 내 폰을 떠납니다…'; ans.textContent = '…'; })
          .set(pk, { opacity: 1 });
        if (off.checked) {
          tl.to(o, { t: BRK, duration: 0.9, ease: 'power1.in', onUpdate() { at(out, c.Lo, o.t); } })
            .call(() => D.sfx('thud'))
            .to(pk, { attr: { cy: '+=150' }, opacity: 0, duration: 0.7, ease: 'power2.in' })
            .call(() => { ans.className = 'ph-a bad'; ans.textContent = '연결 없음 · 번역할 수 없습니다'; c.lit(0);
              msg.innerHTML = '질문은 바다 위 어딘가에서 끊겼습니다. 낯선 길 한복판에서 지도는 멈추고, <b>번역기도 먹통</b>입니다.'; });
          return;
        }
        tl.to(o, { t: 1, duration: 1.7, ease: 'power1.inOut', onUpdate() { at(out, c.Lo, o.t); } })
          .call(() => { c.lit(2); msg.innerHTML = '지구 반대편의 데이터센터에 도착. 거대한 GPU들이 연산합니다…'; })
          .set(pk, { opacity: 0 })
          .to(c.gpus, { opacity: 0.75, duration: 0.12, stagger: { each: 0.1, repeat: 3, yoyo: true } })
          .call(() => { c.lit(3); D.sfx('tick'); })
          .set(o, { t: 0 }).set(pk, { opacity: 1 })
          .call(() => { c.lit(4); msg.innerHTML = '답을 싣고 다시 긴 여행을 돌아옵니다…'; })
          .to(o, { t: 1, duration: 1.7, ease: 'power1.inOut', onUpdate() { at(back, c.Lb, o.t); } })
          .set(pk, { opacity: 0 })
          .call(() => { ans.className = 'ph-a ok'; ans.textContent = 'I’m lost. Which way is the station?'; D.sfx('bell');
            msg.innerHTML = '답이 왔습니다. 질문 하나가 <b>지구 반대편까지 갔다가 돌아오는</b> 긴 여행을 한 셈입니다. 이번엔 ‘인터넷 끊기’를 켜고 다시 보내 보세요.'; });
      };
      el.addEventListener('click', (e) => { if (e.target.closest('[data-act=send]')) c.send(); });
      off.addEventListener('change', () => { c.reset(); D.sfx('flip'); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.tr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.tr-phone', el), { y: 90, rotation: -5, opacity: 0, duration: 0.8, ease: 'back.out(1.5)' }, 0.3)
        .from($('.tr-dc', el), { x: 90, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.5);
      pen(tl, out, 0.9, { duration: 1.1 }); pen(tl, back, 1.3, { duration: 1.1 });
      tl.from($$('.tr-sea', el), { opacity: 0, duration: 0.6 }, 1.2)
        .from(legs, { opacity: 0, y: 12, stagger: 0.12, duration: 0.4 }, 1.6)
        .from([$('.tr-ctl', el), $('.tr-msg', el), $('.tr-src', el)], { y: 24, opacity: 0, stagger: 0.08, duration: 0.45 }, 1.8)
        .from($('.tr-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.2);
      const s1 = D.tl(); tap(s1, $('.tr-q', el), 0, { rotation: 5 }); hl(s1, $('.tr-q .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el, c) { $('.tr-off', el).checked = false; c.reset(); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; } },
  });

  /* ═════════ 03 판단을 기다리는 차 ═════════ */
  const RX = (m) => 40 + 17 * m;
  D.define('car', {
    build(el, c) {
      const svg = $('.cr-road', el), msg = $('.cr-msg', el), o1 = $('.co1 b', el), o2 = $('.co2 b', el), goB = $('[data-act=go]', el);
      const slV = $('.sl[data-k=v] input', el), slL = $('.sl[data-k=lat] input', el), outV = $('.sl[data-k=v] output', el), outL = $('.sl[data-k=lat] output', el);
      /* 길 */
      S(svg, 'rect', { class: 'rd-band', x: 0, y: 90, width: 1680, height: 160 });
      S(svg, 'rect', { class: 'rd-band', x: RX(70), y: -10, width: 150, height: 350 });
      S(svg, 'rect', { class: 'rd-box', x: RX(70) + 2, y: 91, width: 146, height: 158 });
      S(svg, 'path', { class: 'rd-mid', d: `M0 170H${RX(70)}M${RX(70) + 150} 170H1680` });
      for (let k = 0; k < 7; k++) S(svg, 'rect', { class: 'rd-zebra', x: RX(65), y: 96 + k * 22, width: 52, height: 12 });
      for (let m = 0; m <= 90; m += 10) { S(svg, 'path', { class: 'rd-tick', d: `M${RX(m)} 256v10` }); S(svg, 'text', { class: 'rd-tx', x: RX(m), y: 290, 'text-anchor': 'middle' }).textContent = m + 'm'; }
      const cl = S(svg, 'g', { class: 'cr-cloud' });
      S(cl, 'path', { d: 'M1520 52c-22 0-34-18-26-34 6-14 24-18 34-10 6-18 34-24 46-6 16-6 34 6 30 24 16 4 16 26-2 26z' });
      S(cl, 'text', { x: 1544, y: 80, 'text-anchor': 'middle' }).textContent = '클라우드';
      c.blind = S(svg, 'line', { class: 'rd-blind', x1: 0, y1: 212, x2: 0, y2: 212, opacity: 0 });
      c.brake = S(svg, 'line', { class: 'rd-brake', x1: 0, y1: 212, x2: 0, y2: 212, opacity: 0 });
      c.lb1 = S(svg, 'text', { class: 'rd-lb', x: 0, y: 330, 'text-anchor': 'middle' });
      c.lb2 = S(svg, 'text', { class: 'rd-lb2', x: 0, y: 330, 'text-anchor': 'middle' });
      c.pedO = S(svg, 'g'); c.ped = S(c.pedO, 'g', { class: 'ped' });
      S(c.ped, 'circle', { cx: 0, cy: -34, r: 11 }); S(c.ped, 'path', { d: 'M0 -22V6M0 6L-12 30M0 6L12 30M-14 -10L14 -10' });
      const mkCar = (cls) => {
        const g = S(svg, 'g', { class: 'car ' + cls });
        S(g, 'rect', { class: 'bd', x: -78, y: -20, width: 78, height: 40, rx: 11 });
        S(g, 'rect', { class: 'ws', x: -30, y: -15, width: 14, height: 30, rx: 4 });
        S(g, 'rect', { class: 'hz', x: -82, y: -22, width: 10, height: 10, rx: 3 }); S(g, 'rect', { class: 'hz', x: -82, y: 12, width: 10, height: 10, rx: 3 });
        return g;
      };
      c.others = [mkCar('other'), mkCar('other'), mkCar('other'), mkCar('other'), mkCar('other')];
      c.ego = mkCar('ego'); S(c.ego, 'circle', { class: 'sn', cx: -44, cy: 0, r: 7 });
      c.pk = S(svg, 'circle', { class: 'cr-pk', r: 9, cx: 0, cy: 0 });
      c.x = S(svg, 'path', { class: 'cr-x', d: 'M1312 26l22 22M1334 26l-22 22' });
      c.honks = [[RX(48), 150], [RX(76) + 30, 20], [RX(36), 140]].map(([x, y]) => { const t = S(svg, 'text', { class: 'honk', x, y }); t.textContent = '빵!'; return t; });
      c.mode = 'edge';
      const place = (g, m, y = 212, rot = 0) => g.setAttribute('transform', `translate(${RX(m)} ${y}) rotate(${rot})`);
      c.readSl = () => {
        c.v = +slV.value; c.lat = +slL.value;
        outV.textContent = c.v + ' km/h'; outL.textContent = c.lat.toFixed(2) + ' 초';
        $('.sl[data-k=lat]', el).classList.toggle('dim', c.mode === 'edge');
      };
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null; goB.disabled = false;
        place(c.ego, ALG.CAR.START); c.others.forEach((g) => { place(g, -20); g.style.opacity = 0; });
        gsap.set([c.blind, c.brake, c.lb1, c.lb2, c.pk, c.x, ...c.honks], { opacity: 0 });
        gsap.set($$('.hz', svg), { opacity: 0 });
        c.pedO.setAttribute('transform', `translate(${RX(66.5)} 60)`); gsap.set(c.ped, { opacity: 0, scale: 1, transformOrigin: '50% 100%' });
        o1.textContent = '—'; o2.textContent = '—';
        goB.textContent = c.mode === 'off' ? '▶ 교차로로 출발' : '▶ 사람이 갑자기!';
        msg.innerHTML = c.mode === 'edge' ? '<b>차 안에서 판단</b> — 사람을 보자마자 차량 내부의 AI가 바로 결정합니다. ▶를 눌러 보세요. 판단을 기다리는 구간은 실제보다 <b>2배 느리게</b> 보여 줍니다.'
          : c.mode === 'cloud' ? '<b>클라우드에 묻기</b> — 카메라 영상을 먼 데이터센터로 보내고 답을 기다립니다. 그동안 차는 멈추지 않습니다.'
            : '<b>인터넷이 끊긴다면?</b> 클라우드에 판단을 맡긴 차가 교차로에 들어섭니다.';
      };
      const SL = 2;  // 화면은 실제보다 2배 느리게
      c.go = () => {
        c.reset(); goB.disabled = true;
        const tl = gsap.timeline({ onComplete() { c.anim = null; goB.disabled = false; } }); c.anim = tl;
        if (c.mode === 'off') {
          const v = c.v / 3.6, m1 = 74, o = { m: ALG.CAR.START };
          const dur = ((m1 - ALG.CAR.START) / v) * SL * 0.5;
          tl.to(o, { m: m1, duration: dur, ease: 'power1.out', onUpdate() { place(c.ego, o.m); } })
            .call(() => {
              const p = { x: RX(m1) - 44, y: 212 };
              gsap.set(c.pk, { attr: { cx: p.x, cy: p.y }, opacity: 1 });
              gsap.to(c.pk, { attr: { cx: 1323, cy: 37 }, duration: 0.7, ease: 'power1.in', onComplete() { gsap.set(c.pk, { opacity: 0 }); gsap.to(c.x, { opacity: 1, duration: 0.2 }); D.sfx('thud'); } });
              msg.innerHTML = '판단을 물으러 보낸 신호가 <b>돌아오지 않습니다</b>…';
            }, null, '-=0.3')
            .to($$('.hz', c.ego), { opacity: 1, duration: 0.25, repeat: 9, yoyo: true }, '+=0.6')
            .call(() => { msg.innerHTML = '차는 <b>교차로 한가운데서 멈춰 섰습니다</b>. 판단을 내릴 두뇌가 멀리 있기 때문입니다.'; o1.textContent = '판단 정지'; o2.textContent = m1 + ' m'; }, null, '<');
          const spots = [[RX(m1 - 8), 212, 0], [RX(m1 - 16), 212, 0], [RX(m1 - 24), 212, 0], [RX(70) + 40, 30, 90], [RX(70) + 112, 286, -90]];
          c.others.forEach((g, i) => {
            const [x, y, r] = spots[i], from = r === 90 ? [x, -80] : r === -90 ? [x, 420] : [x - 260, y];
            tl.fromTo(g, { attr: { transform: `translate(${from[0]} ${from[1]}) rotate(${r})` }, opacity: 1 }, { attr: { transform: `translate(${x} ${y}) rotate(${r})` }, duration: 0.9, ease: 'power2.out' }, `-=${i ? 0.6 : 0.2}`);
          });
          tl.to(c.honks, { opacity: 1, duration: 0.2, stagger: 0.25, onStart() { D.sfx('key'); } }, '-=0.4')
            .call(() => { msg.innerHTML = '뒤따르던 차들도 오도 가도 못합니다. 실제로 샌프란시스코 정전 때 <b>수천 대의 웨이모 자율주행차</b>가 교차로에서 멈춰 도로 전체가 마비됐습니다.'; });
          return;
        }
        const r = ALG.car(c.mode, c.v, c.lat), o = { t: 0 }, x0 = RX(ALG.CAR.START) - 44;
        tl.call(() => { D.sfx('thud'); })
          .to(c.ped, { opacity: 1, duration: 0.2 }, 0)
          .fromTo(c.ped, { scale: 0.3 }, { scale: 1, duration: 0.35, ease: 'back.out(3)' }, 0)
          .set([c.blind, c.brake], { opacity: 1, attr: { x1: x0, x2: x0 } }, 0);
        if (c.mode === 'cloud') {
          tl.fromTo(c.pk, { opacity: 1 }, { opacity: 1, duration: r.t * SL, ease: 'none',
            onUpdate() {
              const q = this.progress(), m = ALG.CAR.START + ALG.carPos(r, o.t), sx = RX(m) - 44, sy = 212, cx = 1544, cy = 34;
              const f = q < 0.5 ? q * 2 : 2 - q * 2;
              c.pk.setAttribute('cx', sx + (cx - sx) * f); c.pk.setAttribute('cy', sy + (cy - sy) * f);
            } }, 0)
            .set(c.pk, { opacity: 0 }, r.t * SL);
        } else {
          tl.fromTo($('.sn', c.ego), { attr: { r: 16 } }, { attr: { r: 7 }, duration: 0.3, ease: 'power2.out' }, 0);
        }
        const vis = { p: 0 }, T1 = r.t * SL, T2 = r.tStop - r.t;
        tl.to(vis, { p: 1, duration: T1 + T2, ease: 'none', onUpdate() {
          const tv = vis.p * (T1 + T2); o.t = tv <= T1 ? tv / SL : r.t + (tv - T1);
          const s = ALG.carPos(r, o.t), m = ALG.CAR.START + s;
          place(c.ego, m);
          const xb = RX(ALG.CAR.START + Math.min(s, r.blind)) - 44;
          c.blind.setAttribute('x2', xb); c.brake.setAttribute('x1', xb); c.brake.setAttribute('x2', o.t > r.t ? RX(m) - 44 : xb);
          o1.textContent = (Math.min(s, r.blind) < 1 ? Math.min(s, r.blind).toFixed(2) : Math.min(s, r.blind).toFixed(1)) + ' m';
          o2.textContent = s.toFixed(1) + ' m';
          if (r.over > 0 && m > ALG.CAR.CROSS - 6) gsap.to(c.pedO, { attr: { transform: `translate(${RX(66.5)} 30)` }, duration: 0.3, overwrite: 'auto' });
        } }, 0.05)
          .call(() => {
            c.lb1.setAttribute('x', (RX(ALG.CAR.START) - 44 + RX(ALG.CAR.START + r.blind) - 44) / 2); c.lb1.textContent = r.blind >= 1 ? `판단 대기 ${r.blind.toFixed(1)}m` : '';
            c.lb2.setAttribute('x', (RX(ALG.CAR.START + r.blind) + RX(r.stop)) / 2 - 44); c.lb2.textContent = `제동 ${r.brake.toFixed(1)}m`;
            gsap.fromTo([c.lb1, c.lb2], { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3 });
            const bl = r.blind < 1 ? r.blind.toFixed(2) : r.blind.toFixed(1);
            const where = r.over > 0 ? `<b>횡단보도 안으로 ${r.over.toFixed(1)}m</b>나 밀려 들어갔습니다.` : `횡단보도 <b>${(-r.over).toFixed(1)}m 앞</b>에서 멈췄습니다.`;
            msg.innerHTML = c.mode === 'edge'
              ? `판단에 걸린 시간 0.01초 — 그사이 달린 거리는 <b>${bl}m</b>. ${where}${r.over > 0 ? ' 속도가 빠르면 제동 거리 자체가 길어집니다.' : ''}`
              : `답이 돌아오는 ${c.lat.toFixed(2)}초 동안 차는 <b>${bl}m</b>를 그대로 달렸습니다. ${where} 같은 속도에서 차 안 판단이었다면 대기 거리는 ${(r.v * ALG.CAR.EDGE).toFixed(2)}m.`;
            D.sfx(r.over > 0 ? 'thud' : 'bell');
          });
      };
      el.addEventListener('click', (e) => {
        const m = e.target.closest('.cm'), g = e.target.closest('[data-act=go]');
        if (m) { c.mode = m.dataset.m; $$('.cm', el).forEach((b) => b.classList.toggle('on', b === m)); c.readSl(); c.reset(); D.sfx('flip'); }
        else if (g) c.go();
      });
      [slV, slL].forEach((s) => s.addEventListener('input', () => { c.readSl(); if (!c.anim) c.reset(); }));
      c.readSl(); c.reset();
      gsap.set($('.cr-split', el), { autoAlpha: 0 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $('.cr-story', el), 0.4, { rotation: -5 }); hl(tl, $('.cr-story .hl', el), 0.9);
      tl.from($$('.cm', el), { y: 30, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 0.6)
        .from([$('.cr-sl', el), $('.cr-go', el)], { x: 50, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.8)
        .from(svg, { opacity: 0, y: 30, duration: 0.6 }, 0.7)
        .from([$('.cr-out', el), $('.cr-src', el)], { opacity: 0, duration: 0.5 }, 1.1);
      const s1 = D.tl();
      s1.to($('.cr-story', el), { autoAlpha: 0, y: -14, duration: 0.3 }, 0).fromTo($('.cr-split', el), { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'back.out(2)' }, 0.25);
      hl(s1, $('.cr-split .hl', el), 0.7);
      return [tl, s1];
    },
    enter(el, c) {
      c.mode = 'edge'; $$('.cm', el).forEach((b) => b.classList.toggle('on', b.dataset.m === 'edge'));
      $('.sl[data-k=v] input', el).value = 80; $('.sl[data-k=lat] input', el).value = 0.5; c.readSl(); c.reset();
    },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; } },
  });

  /* ═════════ 04 내 사진은 어디로 ═════════ */
  D.define('privacy', {
    build(el) {
      const svg = $('.pv-svg', el);
      const cloud = S(svg, 'path', { class: 'pv-cl', d: 'M1360 420C1290 420 1270 340 1330 310C1310 230 1400 190 1450 230C1480 150 1620 140 1660 220C1730 190 1810 240 1790 310C1850 330 1840 420 1770 420Z' });
      const cracks = ['M1420 230l26 40-22 30 28 46', 'M1600 190l-16 44 26 26-20 50', 'M1730 290l-34 24 18 30-30 30'].map((d) => S(svg, 'path', { class: 'pv-crack', d, pathLength: 1 }));
      S(svg, 'path', { class: 'pv-route', d: 'M900 560C900 400 1100 330 1340 350' });
      S(svg, 'path', { class: 'pv-route', d: 'M980 760C1200 760 1400 720 1500 690' });
      const card = (x, y, kind) => {
        const g = S(svg, 'g', { class: 'pv-ph' + (kind === 'doc' ? ' doc' : '') });
        S(g, 'rect', { class: 'fr', x: -60, y: -44, width: 120, height: 88, rx: 6 });
        if (kind === 'mt') { S(g, 'rect', { class: 'in', x: -50, y: -34, width: 100, height: 68 }); S(g, 'path', { class: 'ink', d: 'M-50 30L-16 -8L4 12L22 -6L50 26' }); S(g, 'circle', { class: 'or', cx: 26, cy: -18, r: 9 }); }
        if (kind === 'fam') { S(g, 'rect', { class: 'in', x: -50, y: -34, width: 100, height: 68 }); [[-22, 4], [0, -2], [22, 6]].forEach(([cx, cy], i) => { S(g, 'circle', { class: i === 1 ? 'or' : 'in', cx, cy: cy - 10, r: 9 }); S(g, 'path', { class: 'ink', d: `M${cx - 13} ${cy + 26}C${cx - 13} ${cy + 6} ${cx + 13} ${cy + 6} ${cx + 13} ${cy + 26}` }); }); }
        if (kind === 'doc') { S(g, 'path', { class: 'ink', d: 'M-44 -22H30M-44 -6H40M-44 10H24' }); const t = S(g, 'text', { class: 'st', x: 0, y: 34, 'text-anchor': 'middle' }); t.textContent = '회사 기밀'; }
        g.setAttribute('transform', `translate(${x} ${y}) rotate(0) scale(1)`);
        return g;
      };
      const ph = [card(875, 660, 'mt'), card(875, 760, 'fam'), card(875, 860, 'doc')];
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pv-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pv-phone', el), { y: 120, opacity: 0, duration: 0.7, ease: 'back.out(1.4)' }, 0.3)
        .from(ph, { opacity: 0, duration: 0.3, stagger: 0.1 }, 0.7)
        .from(cloud, { opacity: 0, scale: 0.8, transformOrigin: '50% 50%', duration: 0.6, ease: 'back.out(1.6)' }, 0.6)
        .from($('.pv-srv', el), { opacity: 0, duration: 0.4 }, 0.9)
        .from($$('.pv-route', el), { opacity: 0, duration: 0.4 }, 1.0)
        .from($('.pv-a', el), { opacity: 0, y: 20, duration: 0.5 }, 1.2);
      hl(tl, $('.pv-a .hl', el), 1.5);
      tl.to(ph[0], { attr: { transform: 'translate(1470 330) rotate(-6) scale(1)' }, duration: 1.0, ease: 'power2.inOut' }, 1.7)
        .to(ph[1], { attr: { transform: 'translate(1640 320) rotate(5) scale(1)' }, duration: 1.0, ease: 'power2.inOut' }, 1.9)
        .from($('.pv-bin', el), { opacity: 0, y: 30, duration: 0.5 }, 2.2)
        .from($('.pv-b', el), { opacity: 0, y: 20, duration: 0.5 }, 2.4);
      hl(tl, $('.pv-b .hl', el), 2.7);
      tl.to(ph[2], { attr: { transform: 'translate(1640 590) rotate(-3) scale(0.9)' }, duration: 1.0, ease: 'power2.inOut' }, 2.9)
        .call(() => { $('.pv-bin span', el).textContent = '0건'; }, null, 0)
        .call(() => { $('.pv-bin span', el).textContent = '1건'; D.sfx('thud'); }, null, 3.9);
      const s1 = D.tl();
      cracks.forEach((p, i) => pen(s1, p, i * 0.25, { duration: 0.5 }));
      s1.call(() => D.sfx('thud'), null, 0.3);
      tap(s1, $$('.pk', el), 0.5, { stagger: 0.15 });
      s1.from($('.pv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.0);
      return [tl, s1];
    },
  });

  /* ═════════ 05 종합병원과 구급상자 ═════════ */
  const ell = (cx, cy, rx, ry, a0 = -1.7) => { let d = ''; for (let k = 0; k <= 40; k++) { const a = a0 + (k / 40) * Math.PI * 2.12, w = 1 + 0.04 * Math.sin(k * 1.3); d += (k ? 'L' : 'M') + (cx + Math.cos(a) * rx * w).toFixed(1) + ' ' + (cy + Math.sin(a) * ry * w).toFixed(1); } return d; };
  D.define('clinic', {
    build(el) {
      const svg = $('.cl-trip', el);
      $('.cl-far', el).setAttribute('d', 'M1440 760C1300 790 1060 830 960 760C900 700 1010 640 1130 612');
      const r1 = S(svg, 'path', { class: 'cl-ring', d: ell(1160, 480, 320, 150), pathLength: 1 });
      const r2 = S(svg, 'path', { class: 'cl-ring', d: ell(1612, 742, 205, 185), pathLength: 1 });
      const tx = S(svg, 'text', { class: 'cl-tx', x: 1150, y: 700 }); tx.textContent = '왕복 몇 시간!';
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.cl-ill', el), { opacity: 0, x: 80, duration: 1.0, ease: 'power3.out' }, 0.3);
      tap(tl, $('.cl-c.c1', el), 0.7, { rotation: -5 });
      pen(tl, r1, 1.1, { duration: 0.8 });
      hl(tl, $('.cl-c.c1 .hl', el), 1.4);
      pen(tl, $('.cl-far', el), 1.6, { duration: 1.0 });
      tl.from(tx, { opacity: 0, duration: 0.4 }, 2.2);
      const s1 = D.tl(); tap(s1, $('.cl-c.c2', el), 0, { rotation: 5 }); pen(s1, r2, 0.3, { duration: 0.7 }); hl(s1, $('.cl-c.c2 .hl', el), 0.6);
      s1.to([$('.cl-far', el), tx], { opacity: 0.25, duration: 0.4 }, 0.3);
      const s2 = D.tl(); tap(s2, $('.cl-edge', el), 0); s2.from($('.cl-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.3);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 06 데이터가 태어난 곳 ═════════ */
  D.define('edge', {
    build(el, c) {
      const svg = $('.ed-svg', el), dc = $('.ed-dc', el);
      const YS = [452, 562, 672, 782];
      c.paths = YS.map((y) => S(svg, 'path', { class: 'ed-fl', d: `M444 ${y}C820 ${y} 1080 600 1474 600` }));
      c.L = c.paths.map((p) => p.getTotalLength());
      c.boxes = YS.map((y) => { const g = S(svg, 'g', { class: 'ed-box' }); S(g, 'rect', { x: 466, y: y - 26, width: 126, height: 52, rx: 6 }); S(g, 'text', { x: 529, y: y + 7, 'text-anchor': 'middle' }).textContent = '현장 처리'; return g; });
      c.dots = Array.from({ length: 80 }, () => ({ el: S(svg, 'circle', { class: 'ed-d', r: 8, cx: -20, cy: -20 }), on: false }));
      c.pile = Array.from({ length: 30 }, (_, i) => S(svg, 'circle', { class: 'ed-pile', r: 9, cx: 1462 - Math.floor(i / 5) * 19, cy: 600 + ((i % 5) - 2) * 19, opacity: 0 }));
      gsap.set(c.boxes, { opacity: 0 });
      c.mode = 'all'; c.dcEl = dc;
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ed-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.ed-src', el), { x: -60, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.4)
        .from(c.paths, { opacity: 0, duration: 0.5, stagger: 0.08 }, 0.8)
        .from(dc, { scale: 0.7, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 0.9)
        .from($('.ed-zb', el), { y: 30, opacity: 0, duration: 0.6 }, 1.1)
        .add(D.count($('.ed-zb b', el), 0, 175, 1.4), 1.1)
        .from($('.ed-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6);
      const s1 = D.tl();
      tap(s1, $$('.ed-calc p', el), 0, { stagger: 0.35 });
      s1.add(D.count($('.ed-calc .n', el), 0, 1750, 1.2, (v) => fmt(Math.round(v)) + '억'), 0.5);
      const s2 = D.tl();
      s2.to(c.boxes, { opacity: 1, duration: 0.3, stagger: 0.1 }, 0)
        .from(c.boxes, { scale: 0.5, transformOrigin: '50% 50%', duration: 0.4, stagger: 0.1, ease: 'back.out(2.4)' }, 0)
        .from($('.ed-end', el), { y: 20, opacity: 0, duration: 0.5 }, 0.5);
      hl(s2, $('.ed-end .hl', el), 0.9, { duration: 0.9 });
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { c.mode = atEnd ? 'edge' : 'all'; c.jam = 0; },
    step(n, c) { c.mode = n >= 2 ? 'edge' : 'all'; },
    live(el, c) {
      let last = performance.now(), acc = 0, k = 0;
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
        const edge = c.mode === 'edge';
        acc += dt * (edge ? 9 : 16);
        while (acc > 1) {
          acc--;
          const d = c.dots.find((x) => !x.on); if (!d) break;
          d.on = true; d.p = (k++) % 4; d.t = 0; d.keep = !edge || Math.random() < 0.14; d.el.classList.toggle('r', edge && d.keep); d.el.style.opacity = 1;
        }
        c.dots.forEach((d) => {
          if (!d.on) return;
          d.t += dt * 0.42;
          const lim = !d.keep ? 0.1 : 1;
          if (d.t >= lim) {
            d.on = false; d.el.style.opacity = 0;
            if (d.keep && !edge) c.jam = Math.min(c.pile.length, (c.jam || 0) + 0.35);
            return;
          }
          const pt = c.paths[d.p].getPointAtLength(c.L[d.p] * d.t);
          d.el.setAttribute('cx', pt.x); d.el.setAttribute('cy', pt.y);
        });
        if (edge) c.jam = Math.max(0, (c.jam || 0) - dt * 8);
        c.pile.forEach((p, i) => { p.style.opacity = i < Math.floor(c.jam || 0) ? 1 : 0; });
        c.dcEl.classList.toggle('jam', (c.jam || 0) > 12);
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.dots.forEach((d) => { d.on = false; d.el.style.opacity = 0; }); };
    },
  });

  /* ═════════ 07 스마트 공장 ═════════ */
  D.define('factory', {
    build(el, c) {
      const grid = $('.fc-grid', el), svg = $('.fc-svg', el), msg = $('.fc-msg', el), meter = $('.fc-meter', el), edgeBox = $('.fc-edge', el);
      const slN = $('.fc-n input', el), outN = $('.fc-n output', el);
      grid.innerHTML = Array.from({ length: 24 }, () => `<div class="cam"><svg viewBox="0 0 124 88"><circle class="lens" cx="12" cy="12" r="5"/><path class="belt" d="M8 70H116M14 78h8M40 78h8M66 78h8M92 78h8"/><rect class="bx" x="40" y="44" width="34" height="26" rx="3"/><path class="sm" d="M60 40c-8-8 4-12-2-22 10 4 12 14 4 22z"/></svg></div>`).join('');
      c.cams = $$('.cam', grid).map((e) => ({ e, bx: $('.bx', e) }));
      S(svg, 'path', { class: 'fc-wire', d: 'M924 560H980' });
      c.pipe = S(svg, 'rect', { class: 'fc-pipe', x: 1140, y: 528, width: 440, height: 64, rx: 32 });
      c.fill = S(svg, 'rect', { class: 'fc-fill', x: 1144, y: 532, width: 0, height: 56, rx: 28 });
      S(svg, 'path', { class: 'fc-cl', d: 'M1630 520c-34 0-50-28-38-52 10-22 36-26 50-14 10-28 52-34 70-8 26-8 50 10 44 36 24 6 22 38-4 38z' });
      c.qd = Array.from({ length: 18 }, (_, i) => S(svg, 'circle', { class: 'fc-q', r: 9, cx: 1162 + Math.floor(i / 3) * 18, cy: 544 + (i % 3) * 16, opacity: 0 }));
      c.dots = Array.from({ length: 60 }, () => ({ el: S(svg, 'circle', { class: 'fc-d', r: 7, cx: -20, cy: -20, opacity: 0 }), on: false }));
      c.rng = ALG.rng(1717);
      c.mode = 'cloud';
      c.read = () => {
        c.n = +slN.value; outN.textContent = fmt(c.n) + '대';
        const R = ALG.factory(c.n, c.mode); c.R = R;
        $('.fc-meter b', el).textContent = R.jam ? fmt(Math.round(R.util * 100)) + '%' : Math.round(R.util * 100) + '%';
        gsap.to($('.fc-meter s', el), { width: Math.min(100, R.util * 100) + '%', duration: 0.4 });
        meter.classList.toggle('over', R.jam);
        $('.fc-cost b', el).textContent = Math.round(R.cost);
        gsap.to($('.fc-cost s', el), { width: R.cost + '%', duration: 0.4 });
        c.fill.classList.toggle('over', R.jam);
        gsap.to(c.fill, { attr: { width: Math.min(1, R.util) * 432 }, duration: 0.4 });
        edgeBox.classList.toggle('off', c.mode === 'cloud'); edgeBox.classList.toggle('on', c.mode === 'edge');
        const sent = Math.round(R.load);
        msg.innerHTML = c.mode === 'cloud'
          ? (R.jam ? `카메라 ${fmt(c.n)}대의 영상을 전부 보내면 통신망이 감당할 양의 <b>${(R.util).toFixed(1)}배</b>. 전용 통신망은 순식간에 <b>마비</b>되고, 서버 비용은 천문학적으로 치솟습니다.`
            : `카메라 ${fmt(c.n)}대까지는 버팁니다(사용률 ${Math.round(R.util * 100)}%). 하지만 공장의 카메라는 수천 대 — 손잡이를 오른쪽으로 끌어 보세요.`)
          : `에지 서버가 평범한 영상은 현장에서 걸러, 이상 장면만 올려 보냅니다. ${fmt(c.n)}대 중 <b>${fmt(sent)}대 분량</b>만 — 통신망 사용률 ${Math.round(R.util * 100)}%, 비용은 <b>${Math.round(R.cost)}</b>.`;
      };
      c.frame = () => {
        c.cams.forEach((cm) => {
          const bad = c.rng() < ALG.FAC.RATE * 1.6;
          cm.bad = bad; cm.e.classList.toggle('bad', bad);
          cm.e.classList.toggle('drop', c.mode === 'edge' && !bad);
          cm.e.classList.toggle('send', c.mode === 'cloud' || bad);
          cm.bx.setAttribute('x', 16 + c.rng() * 70); cm.bx.setAttribute('transform', bad ? `rotate(14 ${+cm.bx.getAttribute('x') + 17} 57)` : '');
        });
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.fm'); if (!b) return;
        c.mode = b.dataset.m; $$('.fm', el).forEach((x) => x.classList.toggle('on', x === b)); D.sfx('flip'); c.read(); c.frame();
      });
      slN.addEventListener('input', c.read);
      c.read(); c.frame();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fc-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.fc-lead', el), { opacity: 0, x: 40, duration: 0.6 }, 0.3)
        .from(c.cams.map((x) => x.e), { scale: 0.6, opacity: 0, stagger: { each: 0.025, from: 'random' }, duration: 0.35, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 0.4)
        .from([edgeBox, c.pipe, $('.fc-cloud', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.45 }, 0.9)
        .from([meter, $('.fc-cost', el), $('.fc-ctl', el), msg, $('.fc-gcap', el), $('.fc-src', el)], { opacity: 0, y: 20, stagger: 0.07, duration: 0.45 }, 1.1);
      hl(tl, $('.fc-lead .hl', el), 1.2);
      return [tl];
    },
    enter(el, c) {
      c.mode = 'cloud'; $$('.fm', el).forEach((x) => x.classList.toggle('on', x.dataset.m === 'cloud'));
      $('.fc-n input', el).value = 1000; c.read(); c.frame();
    },
    live(el, c) {
      let last = performance.now(), fr = 0, acc = 0, q = 0;
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
        fr += dt; if (fr > 0.7) { fr = 0; c.frame(); }
        const R = c.R, rate = c.mode === 'edge' ? 2 + R.util * 30 : Math.min(26, 4 + R.util * 9);
        acc += dt * rate;
        while (acc > 1) {
          acc--;
          const d = c.dots.find((x) => !x.on); if (!d) break;
          d.on = true; d.t = 0; d.y = 540 + Math.random() * 40; d.el.classList.toggle('r', c.mode === 'edge'); d.el.style.opacity = 1;
        }
        const sp = R.jam ? 0.22 : 0.9;
        c.dots.forEach((d) => {
          if (!d.on) return;
          d.t += dt * sp;
          if (d.t >= 1) { d.on = false; d.el.style.opacity = 0; return; }
          d.el.setAttribute('cx', 1150 + d.t * 470); d.el.setAttribute('cy', d.y);
        });
        q += (R.jam ? dt * 6 : -dt * 14); q = D.clamp(q, 0, c.qd.length);
        c.qd.forEach((p, i) => { p.style.opacity = i < Math.floor(q) ? 1 : 0; });
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.dots.forEach((d) => { d.on = false; d.el.style.opacity = 0; }); c.qd.forEach((p) => { p.style.opacity = 0; }); };
    },
  });

  /* ═════════ 08 걷어낸 칩 ═════════ */
  D.define('npu', {
    build(el, c) {
      const svg = $('.np-chip', el), msg = $('.np-msg', el), name = $('.np-name', el);
      const pinsG = S(svg, 'g');
      c.body = S(svg, 'rect', { class: 'ch-body', rx: 18 });
      c.ring = S(svg, 'path', { class: 'ch-ring', pathLength: 1 });
      c.B = ALG.BLOCKS.map((b) => {
        const g = S(svg, 'g', { class: 'ch-b ' + (b.e ? 'e' : 'g'), 'data-k': b.k });
        S(g, 'rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 8 });
        S(g, 'text', { x: b.x + b.w / 2, y: b.y + b.h / 2 + (b.h > 100 ? -2 : 8), 'text-anchor': 'middle' }).textContent = b.name;
        if (b.h > 100) S(g, 'text', { class: 's', x: b.x + b.w / 2, y: b.y + b.h / 2 + 26, 'text-anchor': 'middle' }).textContent = b.sub;
        return { ...b, g };
      });
      const box = { x: 60, y: 60, w: 520, h: 520 };
      c.drawBody = () => {
        c.body.setAttribute('x', box.x); c.body.setAttribute('y', box.y); c.body.setAttribute('width', box.w); c.body.setAttribute('height', box.h);
        let d = '';
        for (let k = 0; k < 7; k++) {
          const fx = box.x + ((k + 0.5) / 7) * box.w, fy = box.y + ((k + 0.5) / 7) * box.h;
          d += `M${fx} ${box.y}v-26M${fx} ${box.y + box.h}v26M${box.x} ${fy}h-26M${box.x + box.w} ${fy}h26`;
        }
        pinsG.innerHTML = ''; S(pinsG, 'path', { class: 'ch-pin', d });
      };
      c.boxTo = (b, dur) => gsap.to(box, { ...b, duration: dur, ease: 'power3.inOut', onUpdate: c.drawBody });
      c.gone = new Set();
      c.show = () => {
        const P = ALG.power(c.gone), all = c.gone.size === 4;
        $('.np-gauge > p b', el).textContent = P + '%';
        gsap.to($('.np-gauge > i s', el), { scaleX: P / 100, duration: 0.5, ease: 'power2.out' });
        $('.np-heat b', el).textContent = P > 80 ? '뜨거움' : P > 60 ? '따뜻함' : P > 40 ? '미지근함' : '서늘함';
        gsap.to($('.np-bat .bl', el), { scaleY: 1 - 0.6 * (P / 100), duration: 0.5 });
        name.textContent = all ? 'NPU' : 'GPU'; name.classList.toggle('npu', all);
      };
      c.reset = (anim) => {
        c.gone.clear();
        c.B.forEach((b) => { gsap.killTweensOf(b.g); gsap.set(b.g, { x: 0, y: 0, rotation: 0, opacity: 1, svgOrigin: `${b.x + b.w / 2} ${b.y + b.h / 2}` }); b.g.style.display = ''; });
        gsap.killTweensOf(box); Object.assign(box, { x: 60, y: 60, w: 520, h: 520 }); c.drawBody();
        gsap.set(c.ring, { opacity: 0 });
        c.show(); msg.innerHTML = '칩 안의 <b>그래픽용 기능</b> 블록을 눌러 하나씩 걷어내 보세요.';
        if (anim) D.sfx('flip');
      };
      c.ringPath = () => c.ring.setAttribute('d', ell(215, 251, 218, 258));
      c.ringPath();
      svg.addEventListener('click', (e) => {
        const g = e.target.closest('.ch-b'); if (!g) return;
        const b = c.B.find((x) => x.k === g.dataset.k);
        if (b.e) {
          gsap.fromTo(g, { x: -8 }, { x: 0, duration: 0.4, ease: 'elastic.out(1.2,0.3)' }); D.sfx('thud');
          msg.innerHTML = `<b>${b.name}</b>${_bat(b.name) ? "은" : "는"} 걷어낼 수 없습니다. NPU는 AI 연산에 필요한 <span class="hl">행렬 곱셈과 활성화 함수 계산만</span> 남긴 칩입니다.`;
          return;
        }
        if (c.gone.has(b.k)) return;
        c.gone.add(b.k); D.sfx('key');
        gsap.to(g, { x: b.x > 300 ? 260 : -40, y: b.y > 400 ? 220 : -120, rotation: b.x > 300 ? 18 : -14, opacity: 0, duration: 0.6, ease: 'power2.in', svgOrigin: `${b.x + b.w / 2} ${b.y + b.h / 2}`, onComplete() { g.style.display = 'none'; } });
        c.show();
        const left = 4 - c.gone.size, P = ALG.power(c.gone);
        if (!left) {
          c.boxTo({ x: 66, y: 66, w: 298, h: 370 }, 0.8);
          gsap.fromTo(c.ring, { opacity: 1, strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.9, delay: 0.7, ease: 'power2.out' });
          gsap.delayedCall(0.8, () => D.sfx('bell'));
          msg.innerHTML = `남은 것은 <b>행렬 곱셈</b>과 <b>활성화 함수</b>뿐. 같은 AI 연산을 전력 <b>${P}%</b>로 — 이것이 NPU입니다.`;
        } else msg.innerHTML = `걷어냈습니다. AI 연산은 그대로인데 전력은 <b>${P}%</b>. 그래픽용 기능이 ${left}개 남았습니다.`;
      });
      el.addEventListener('click', (e) => { if (e.target.closest('[data-act=reset]')) c.reset(true); });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.np-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.np-roles li', el), { x: -40, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.4)
        .from(svg, { scale: 0.85, opacity: 0, rotation: -4, duration: 0.7, ease: 'back.out(1.6)' }, 0.5)
        .from(name, { opacity: 0, y: -20, duration: 0.4 }, 0.9)
        .from(c.B.map((b) => b.g), { opacity: 0, stagger: 0.06, duration: 0.3 }, 0.9)
        .from([$('.np-gauge', el), msg, $('.np-reset', el)], { x: 50, opacity: 0, stagger: 0.1, duration: 0.5 }, 1.0)
        .from([$('.np-hand', el), $('.np-src', el)], { opacity: 0, y: 14, duration: 0.5, stagger: 0.1 }, 1.4);
      hl(tl, $('.np-roles .hl', el), 1.0);
      const s1 = D.tl(); tap(s1, $('.np-who', el), 0, { rotation: -5 }); hl(s1, $('.np-who .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 09 초당 수조 번 ═════════ */
  D.define('tops', {
    build(el, c) {
      const svg = $('.tp-watch', el), rng = $('.tp-range', el);
      const CX = 350, CY = 370, R = 270;
      S(svg, 'rect', { class: 'tw-top', x: CX - 34, y: CY - R - 66, width: 68, height: 44, rx: 8 });
      S(svg, 'circle', { class: 'tw-face', cx: CX, cy: CY, r: R });
      for (let k = 0; k < 60; k++) {
        const a = (k / 60) * Math.PI * 2, big = k % 5 === 0, r1 = R - (big ? 34 : 18), r2 = R - 8;
        S(svg, 'line', { class: 'tw-tk' + (big ? ' big' : ''), x1: CX + Math.sin(a) * r1, y1: CY - Math.cos(a) * r1, x2: CX + Math.sin(a) * r2, y2: CY - Math.cos(a) * r2 });
      }
      c.arc = S(svg, 'path', { class: 'tw-arc' });
      c.hand = S(svg, 'line', { class: 'tw-hand', x1: CX, y1: CY + 30, x2: CX, y2: CY - R + 44 });
      S(svg, 'circle', { class: 'tw-hub', cx: CX, cy: CY, r: 14 });
      c.cnt = S(svg, 'text', { class: 'tw-c', x: CX, y: CY + 104, 'text-anchor': 'middle' });
      S(svg, 'text', { class: 'tw-n', x: CX, y: CY + 142, 'text-anchor': 'middle' }).textContent = '번의 연산';
      S(svg, 'text', { class: 'tw-s', x: CX, y: CY - 92, 'text-anchor': 'middle' }).textContent = '1초';
      c.setArc = (f) => {
        const r = R - 60, a = f * Math.PI * 2 - 1e-4, x = CX + Math.sin(a) * r, y = CY - Math.cos(a) * r;
        c.arc.setAttribute('d', f <= 0 ? '' : `M${CX} ${CY - r}A${r} ${r} 0 ${f > 0.5 ? 1 : 0} 1 ${x} ${y}`);
        gsap.set(c.hand, { rotation: f * 360, svgOrigin: `${CX} ${CY}` });
      };
      c.set = (T) => {
        c.T = T; const r = ALG.tops(T);
        $('.tp-big b', el).textContent = T;
        $('.tp-calc .c1 b', el).textContent = T + '조';
        $('.tp-calc .c2 b', el).textContent = `약 ${fmt(r.man)}만 년`;
      };
      rng.addEventListener('input', () => { c.set(+rng.value); D.sfx('tick'); });
      c.set(40); c.setArc(0); c.cnt.textContent = '0';
      const tl = D.tl(); kick(tl, el);
      tl.from(svg, { scale: 0.8, opacity: 0, rotation: -10, transformOrigin: '50% 50%', duration: 0.8, ease: 'back.out(1.5)' }, 0.1)
        .from($('.tps-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.2)
        .from($('.tp-num', el), { x: 50, opacity: 0, duration: 0.6 }, 0.5)
        .from($$('.tp-calc p', el), { y: 24, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.8)
        .from($('.tp-gpu', el), { y: 20, opacity: 0, duration: 0.5 }, 1.1)
        .from($$('.tp-tags span', el), { scale: 0.6, opacity: 0, stagger: 0.08, duration: 0.35, ease: 'back.out(2.4)' }, 1.3);
      hl(tl, $('.tp-gpu .hl', el), 1.5);
      const s1 = D.tl(); tap(s1, $('.tp-shift', el), 0, { rotation: 6 }); hl(s1, $('.tp-shift .hl', el), 0.5);
      return [tl, s1];
    },
    enter(el, c) { $('.tp-range', el).value = 40; c.set(40); },
    live(el, c) {
      const o = { f: 0 }, tl = gsap.timeline({ repeat: -1, delay: 1.2, repeatDelay: 0.9 });
      tl.fromTo(o, { f: 0 }, { f: 1, duration: 1, ease: 'none', onUpdate() { c.setArc(o.f); c.cnt.textContent = Math.round(o.f * c.T) + '조'; } })
        .call(() => D.sfx('tick'));
      return () => { tl.kill(); c.setArc(0); c.cnt.textContent = '0'; };
    },
  });

  /* ═════════ 10 거실을 선점하라 ═════════ */
  D.define('living', {
    build(el) {
      const svg = $('.lv-path', el);
      const ic = (d, x, y, extra) => { const g = S(svg, 'g', { class: 'lv-ic', transform: `translate(${x} ${y})` }); S(g, 'path', { d }); if (extra) extra(g); return g; };
      const i1 = ic('M0 0H70V46H0ZM28 46V60M14 62H56M-6 74H76', 150, 768, (g) => S(g, 'rect', { class: 'f', x: 6, y: 6, width: 58, height: 34 }));
      const i2 = ic('M0 30H72V58H0ZM6 58V66M66 58V66M8 30V14H64V30M14 4H58', 750, 772, (g) => S(g, 'circle', { class: 'o', cx: 36, cy: 44, r: 6 }));
      const i3 = ic('M10 4H46V72H10ZM0 34C0 76 56 76 56 34', 1356, 766, (g) => S(g, 'rect', { class: 'o', x: 20, y: 16, width: 16, height: 16, rx: 3 }));
      const a1 = S(svg, 'path', { class: 'lv-ar', pathLength: 1, d: 'M560 806C610 790 660 790 706 806M690 794L708 806L690 818' });
      const a2 = S(svg, 'path', { class: 'lv-ar', pathLength: 1, d: 'M1160 806C1210 790 1260 790 1306 806M1290 794L1308 806L1290 818' });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.lv-year', el), { y: 40, opacity: 0, duration: 0.6 }, 0.1)
        .from($('.lv-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.3)
        .from($('.lv-ill', el), { x: 80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from($$('.lv-two p', el), { x: -40, opacity: 0, stagger: 0.3, duration: 0.5 }, 0.9);
      hl(tl, $('.lv-two .hl', el), 1.6);
      const s1 = D.tl(); tap(s1, [$('.lv-sp.p1', el), i1], 0); pen(s1, a1, 0.3, { duration: 0.5 }); tap(s1, [$('.lv-sp.p2', el), i2], 0.6);
      const s2 = D.tl(); pen(s2, a2, 0, { duration: 0.5 }); tap(s2, [$('.lv-sp.p3', el), i3], 0.35, { rotation: -4 }); s2.from($('.lv-end', el), { y: 20, opacity: 0, duration: 0.5 }, 0.7); hl(s2, $('.lv-end .hl', el), 1.0);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 11 두 개의 전략 ═════════ */
  D.define('rivals', {
    build(el, c) {
      const hy = $('.rv-hy', el), home = $('.rv-home', el), msg = $('.rv-msg', el);
      /* 애플: 기기 안 처리 + 어려운 것만 보안 서버로 */
      S(hy, 'rect', { class: 'hy-ph', x: 40, y: 20, width: 150, height: 260, rx: 24 });
      S(hy, 'rect', { class: 'hy-in', x: 58, y: 120, width: 114, height: 70, rx: 8 });
      S(hy, 'text', { class: 'hy-t', x: 115, y: 152, 'text-anchor': 'middle' }).textContent = '기기 안에서';
      S(hy, 'text', { class: 'hy-t s', x: 115, y: 176, 'text-anchor': 'middle' }).textContent = '대부분의 일';
      c.hyRing = S(hy, 'path', { class: 'hy-ring', pathLength: 1, d: ell(115, 150, 112, 150) });
      c.hyLn = S(hy, 'path', { class: 'hy-ln', d: 'M196 150C320 70 440 70 520 120' });
      S(hy, 'text', { class: 'hy-t s', x: 360, y: 74, 'text-anchor': 'middle' }).textContent = '복잡한 연산만';
      S(hy, 'rect', { class: 'hy-srv', x: 530, y: 70, width: 200, height: 160, rx: 10 });
      S(hy, 'path', { class: 'hy-lock', d: 'M610 126h40v34h-40zM618 126v-12a12 12 0 0 1 24 0v12' });
      S(hy, 'text', { class: 'hy-t', x: 630, y: 190, 'text-anchor': 'middle' }).textContent = '프라이빗';
      S(hy, 'text', { class: 'hy-t', x: 630, y: 214, 'text-anchor': 'middle' }).textContent = '클라우드 컴퓨트';
      c.hyPk = S(hy, 'circle', { class: 'hy-pk', r: 8, cx: -20, cy: -20 });
      /* 삼성: 폰의 NPU 와 연동되는 집 */
      const PH = [410, 235];
      const N = [
        { k: 'fr', x: 130, y: 96, name: '냉장고', d: '식재료 관리', ic: (g) => { S(g, 'path', { d: 'M-22 -36H22V36H-22ZM-22 -6H22M-12 -24V-14M-12 6V18' }); S(g, 'rect', { class: 'f', x: -18, y: -32, width: 36, height: 22 }); } },
        { k: 'tv', x: 690, y: 96, name: 'TV', d: '연결됨', ic: (g) => { S(g, 'path', { d: 'M-34 -24H34V22H-34ZM-12 34H12M0 22V34' }); S(g, 'rect', { class: 'f', x: -28, y: -18, width: 56, height: 34 }); } },
        { k: 'wa', x: 130, y: 374, name: '세탁기', d: '연결됨', ic: (g) => { S(g, 'path', { d: 'M-28 -34H28V34H-28ZM-28 -20H28' }); S(g, 'circle', { class: 'f', cx: 0, cy: 8, r: 18 }); S(g, 'circle', { cx: 0, cy: 8, r: 18 }); } },
        { k: 'rb', x: 690, y: 374, name: '로봇 청소기', d: '청소 마무리', ic: (g) => { S(g, 'circle', { class: 'f', cx: 0, cy: 0, r: 30 }); S(g, 'circle', { cx: 0, cy: 0, r: 30 }); S(g, 'path', { d: 'M-14 -12H14' }); } },
      ];
      c.home = N.map((n) => {
        S(home, 'path', { class: 'hm-ln', d: `M${PH[0]} ${PH[1]}L${n.x} ${n.y}` });
        const g = S(home, 'g', { class: 'hm-n' });
        S(g, 'rect', { x: n.x - 110, y: n.y - 70, width: 220, height: 140, rx: 14 });
        const ico = S(g, 'g', { class: 'ic', transform: `translate(${n.x - 50} ${n.y - 4})` }), icg = S(ico, 'g'); n.ic(icg);
        S(g, 'text', { x: n.x - 6, y: n.y - 8 }).textContent = n.name;
        const d = S(g, 'text', { class: 'd', x: n.x - 6, y: n.y + 22 }); d.textContent = '';
        return { ...n, g, dt: d, icg };
      });
      const ph = S(home, 'g', { class: 'hm-ph' });
      S(ph, 'rect', { x: PH[0] - 56, y: PH[1] - 96, width: 112, height: 192, rx: 20 });
      S(ph, 'rect', { class: 'npu', x: PH[0] - 34, y: PH[1] - 30, width: 68, height: 50, rx: 6 });
      S(ph, 'text', { class: 'w', x: PH[0], y: PH[1] + 1, 'text-anchor': 'middle' }).textContent = 'NPU';
      S(ph, 'text', { x: PH[0], y: PH[1] + 134, 'text-anchor': 'middle' }).textContent = '스마트폰';
      c.pks = c.home.map(() => S(home, 'circle', { class: 'hm-pk', r: 9, cx: PH[0], cy: PH[1] }));
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null;
        c.home.forEach((n) => { n.g.classList.remove('on'); n.dt.textContent = ''; gsap.set(n.icg, { x: 0 }); });
        gsap.set(c.pks, { opacity: 0 });
        msg.innerHTML = '강점은 스마트폰을 넘어 TV·세탁기·IoT 기기로 이어지는 거대한 생태계. ‘퇴근합니다’를 눌러 보세요.';
      };
      c.go = () => {
        c.reset(); D.sfx('key');
        const tl = gsap.timeline({ onComplete() { c.anim = null; } }); c.anim = tl;
        c.home.forEach((n, i) => {
          tl.fromTo(c.pks[i], { attr: { cx: PH[0], cy: PH[1] }, opacity: 1 }, { attr: { cx: n.x, cy: n.y }, duration: 0.5, ease: 'power1.inOut' }, i * 0.25)
            .set(c.pks[i], { opacity: 0 }, i * 0.25 + 0.5)
            .call(() => { n.g.classList.add('on'); n.dt.textContent = n.d; D.sfx('tick'); }, null, i * 0.25 + 0.5);
        });
        const rb = c.home[3];
        tl.to(rb.icg, { x: 34, duration: 0.5, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 1.5)
          .call(() => { msg.innerHTML = '냉장고가 식재료를 관리하고, 내가 퇴근하는 시간에 맞춰 로봇 청소기가 집안 청소를 마무리합니다. <b>모든 기기가 스마트폰의 NPU와 연동되는 지능형 스마트홈</b>.'; D.sfx('bell'); }, null, 1.6);
      };
      el.addEventListener('click', (e) => { if (e.target.closest('[data-act=home]')) c.go(); });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rv-a .rv-who', el), { x: -40, opacity: 0, duration: 0.5 }, 0.1)
        .from($('.rv-q', el), { y: 40, opacity: 0, duration: 0.7 }, 0.3)
        .from(hy, { opacity: 0, y: 30, duration: 0.6 }, 0.8);
      pen(tl, c.hyRing, 1.1, { duration: 0.7 });
      tl.from($('.rv-hyt', el), { opacity: 0, y: 20, duration: 0.5 }, 1.3);
      hl(tl, $('.rv-hyt .hl', el), 1.6);
      tl.from($('.rv-div', el), { scaleY: 0, transformOrigin: '50% 0%', duration: 0.8 }, 0.5)
        .from([$('.rv-b .rv-who', el), $('.rv-s24', el)], { x: 40, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.9)
        .from(home, { opacity: 0, scale: 0.92, duration: 0.6 }, 1.2)
        .from([$('.rv-go', el), msg], { y: 20, opacity: 0, stagger: 0.1, duration: 0.45 }, 1.5);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; } },
    live(el, c) {
      const L = c.hyLn.getTotalLength(), o = { t: 0 };
      const tl = gsap.timeline({ repeat: -1, delay: 2.2, repeatDelay: 1.4 });
      tl.fromTo(o, { t: 0 }, { t: 1, duration: 1.1, ease: 'power1.inOut', onStart() { c.hyPk.style.opacity = 1; }, onUpdate() { const p = c.hyLn.getPointAtLength(L * o.t); c.hyPk.setAttribute('cx', p.x); c.hyPk.setAttribute('cy', p.y); }, onComplete() { c.hyPk.style.opacity = 0; } });
      return () => { tl.kill(); c.hyPk.style.opacity = 0; };
    },
  });

  /* ═════════ 12 끊겨도 생각하는 지능 ═════════ */
  const CHIPS = ['일정', '가족 사진', '취향', '습관', '건강 정보'];
  const VPOS = [[1460, 652], [1660, 652], [1460, 724], [1660, 724], [1560, 796]];
  const SPOS = [[1470, 250], [1650, 250], [1470, 310], [1650, 310], [1560, 362]];
  D.define('offline', {
    build(el, c) {
      const svg = $('.of-svg', el), msg = $('.of-msg', el), air = $('.of-air input', el), fs = $$('.of-f', el), sig = $('.of-sig', el);
      S(svg, 'path', { class: 'of-cl', d: 'M1400 400C1330 400 1310 330 1360 300C1340 220 1430 180 1480 220C1520 150 1660 150 1690 220C1760 190 1830 250 1800 310C1850 340 1830 400 1770 400Z' });
      S(svg, 'rect', { class: 'of-vb', x: 1350, y: 590, width: 470, height: 250, rx: 16 });
      S(svg, 'path', { class: 'of-vd', d: 'M1365 605H1805V826H1365Z' });
      const ROWS = fs.map((f) => 176 + f.offsetTop + f.offsetHeight / 2);
      c.wires = ROWS.map((y) => S(svg, 'path', { class: 'of-wire', d: `M1206 ${y}C1260 ${y} 1300 330 1350 330` }));
      S(svg, 'path', { class: 'of-cut', d: 'M1262 380l24 24M1286 380l-24 24' });
      c.pk = S(svg, 'circle', { class: 'of-pk', r: 10, cx: 0, cy: 0 });
      const box = $('.of-chips', el);
      c.chips = CHIPS.map((t) => { const d = document.createElement('div'); d.className = 'dchip'; d.textContent = t; box.appendChild(d); return d; });
      c.where = 'cloud'; c.out = 0;
      const STAT = {
        ok: (i) => ['✓ 바로 — 상대의 말이 끝나기도 전에 번역 시작', '✓ 기다림 없이 즉각 지웠습니다', '✓ 내 기기 안에서 분석 중', ''][i],
      };
      c.place = (anim) => c.chips.forEach((d, i) => {
        const outside = c.where === 'cloud' && i < c.out, [x, y] = outside ? SPOS[i] : VPOS[i];
        d.classList.toggle('out', outside);
        gsap.to(d, { x: x - 75, y: y - 22, duration: anim ? 0.7 : 0, ease: 'power2.inOut', delay: anim ? i * 0.05 : 0 });
      });
      c.setAll = () => {
        const offline = air.checked;
        el.classList.toggle('air', offline);
        sig.textContent = offline ? '× 연결 없음' : '● ● ● ●';
        $$('.ow', el).forEach((b) => b.classList.toggle('on', b.dataset.w === c.where));
        fs.forEach((f) => { f.className = 'of-f'; $('em', f).textContent = ''; });
        msg.innerHTML = c.where === 'cloud'
          ? (offline ? '<b>클라우드 AI + 연결 없음</b> — 기능을 눌러 보세요. 두뇌가 멀리 있으니 아무것도 되지 않습니다.' : '<b>클라우드 AI</b> — 모든 일이 먼 서버를 다녀옵니다. 쓸 때마다 내 정보도 함께 밖으로 나갑니다.')
          : (offline ? '<b>온디바이스 AI + 비행기 안</b> — 인터넷이 끊겨도 기기 안의 지능은 그대로 생각합니다.' : '<b>온디바이스 AI</b> — 모든 분석과 처리가 내 기기 안에서. 내 정보는 나만의 금고를 떠나지 않습니다.');
      };
      c.reset = () => { if (c.anim) c.anim.kill(); c.anim = null; gsap.set(c.pk, { opacity: 0 }); c.out = 0; c.where = 'cloud'; air.checked = false; c.setAll(); c.place(false); };
      c.use = (i) => {
        if (c.anim) c.anim.progress(1);
        const f = fs[i], em = $('em', f), offline = air.checked, y = ROWS[i];
        const trip = (done) => {
          const tl = gsap.timeline({ onComplete() { c.anim = null; } }); c.anim = tl;
          f.className = 'of-f wait'; em.textContent = '… 먼 서버에 다녀오는 중';
          tl.fromTo(c.pk, { attr: { cx: 1206, cy: y }, opacity: 1 }, { attr: { cx: 1500, cy: 300 }, duration: 0.7, ease: 'power1.in' })
            .to(c.pk, { attr: { cx: 1206, cy: y }, duration: 0.7, ease: 'power1.out', delay: 0.35 })
            .set(c.pk, { opacity: 0 }).call(done);
        };
        if (c.where === 'device' && i < 3) { f.className = 'of-f ok'; em.textContent = STAT.ok(i); D.sfx('lamp'); gsap.fromTo(f, { scale: 1.04 }, { scale: 1, duration: 0.4, ease: 'back.out(3)', clearProps: 'scale,transform' }); return; }
        if (offline) {
          f.className = 'of-f dead'; em.textContent = i === 3 ? '✕ 연결 없음 — 도서관 사서는 멀리 있습니다' : '✕ 연결 없음 — 먹통'; D.sfx('thud');
          return;
        }
        if (c.where === 'device') { trip(() => { f.className = 'of-f ok'; em.textContent = '✓ 이건 클라우드에서 가져왔어요'; D.sfx('tick'); }); return; }
        trip(() => {
          f.className = 'of-f ok'; em.textContent = '✓ 왕복을 마치고 완료';
          if (c.out < c.chips.length) { c.out = Math.min(c.chips.length, c.out + (i === 3 ? 1 : 2)); c.place(true); }
          msg.innerHTML = `쓸 때마다 내 정보가 <b>외부 서버에 기록</b>됩니다(${c.out}/${c.chips.length}). 이번엔 ‘온디바이스 AI’로 바꿔 보세요.`;
          D.sfx('tick');
        });
      };
      el.addEventListener('click', (e) => {
        const w = e.target.closest('.ow'), f = e.target.closest('.of-f');
        if (w) { c.where = w.dataset.w; c.setAll(); c.place(true); D.sfx('flip'); }
        else if (f) c.use(+f.dataset.f);
      });
      air.addEventListener('change', () => { c.setAll(); D.sfx('flip'); });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.of-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.of-lead', el), { opacity: 0, y: 20, duration: 0.5 }, 0.4)
        .from($('.of-phone', el), { y: 100, opacity: 0, duration: 0.8, ease: 'back.out(1.4)' }, 0.3)
        .from(fs, { x: -30, opacity: 0, stagger: 0.08, duration: 0.4, clearProps: 'transform,opacity' }, 0.8)
        .from([$('.of-sw', el), msg, $('.of-src', el)], { x: -40, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.9)
        .from([$('.of-svg', el), $('.of-vault', el), $('.of-srv', el), box], { opacity: 0, duration: 0.6 }, 1.0);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; } },
  });

  /* ═════════ 13 지능의 분권화 ═════════ */
  D.define('spread', {
    build(el, c) {
      const svg = $('.sp-net', el), track = $('.sp-track', el), knob = $('.sp-knob', el), fill = $('.sp-fill', el);
      const CX = 960, CY = 560, r = ALG.rng(13);
      c.nodes = [];
      for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2 + 0.1; c.nodes.push({ x: CX + Math.cos(a) * 400 * (0.94 + r() * 0.1), y: CY + Math.sin(a) * 235 * (0.92 + r() * 0.12) }); }
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.4; c.nodes.push({ x: CX + Math.cos(a) * 240 * (0.9 + r() * 0.15), y: CY + Math.sin(a) * 140 * (0.9 + r() * 0.15) }); }
      const mesh = [];
      c.nodes.forEach((n, i) => {
        const near = c.nodes.map((m, j) => [j, Math.hypot(m.x - n.x, m.y - n.y)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 2);
        near.forEach(([j]) => { if (!mesh.some(([a, b]) => (a === j && b === i))) mesh.push([i, j]); });
      });
      c.mesh = mesh.map(([a, b]) => S(svg, 'line', { class: 'sn-m', x1: c.nodes[a].x, y1: c.nodes[a].y, x2: c.nodes[b].x, y2: c.nodes[b].y }));
      c.edges = c.nodes.map((n) => S(svg, 'line', { class: 'sn-e', x1: n.x, y1: n.y, x2: CX, y2: CY }));
      c.dots = Array.from({ length: 24 }, () => ({ el: S(svg, 'circle', { class: 'sn-d', r: 5, cx: -20, cy: -20, opacity: 0 }), on: false }));
      c.hub = S(svg, 'circle', { class: 'sn-hub', cx: CX, cy: CY, r: 84 });
      c.ht = S(svg, 'text', { class: 'sn-ht', x: CX, y: CY + 9, 'text-anchor': 'middle' }); c.ht.textContent = '클라우드';
      c.nd = c.nodes.map((n) => ({ ring: S(svg, 'circle', { class: 'sn-n', cx: n.x, cy: n.y, r: 15 }), core: S(svg, 'circle', { class: 'sn-core', cx: n.x, cy: n.y, r: 0 }) }));
      const TW = 640;
      c.set = (k) => {
        c.k = k = D.clamp(k, 0, 1);
        gsap.set(knob, { x: k * TW }); gsap.set(fill, { scaleX: k });
        c.hub.setAttribute('r', 84 - 50 * k);
        c.ht.style.opacity = 1 - k * 0.6; c.ht.setAttribute('font-size', 26 - 8 * k);
        c.edges.forEach((e) => { e.style.opacity = 1 - 0.78 * k; e.style.strokeDasharray = k > 0.5 ? '4 10' : 'none'; });
        c.mesh.forEach((e) => { e.style.opacity = k; });
        c.nd.forEach((n) => { n.core.setAttribute('r', 9 * k); n.ring.setAttribute('r', 15 + 3 * k); });
        $('.sp-c.c1', el).style.opacity = 1 - 0.6 * k; $('.sp-c.c2', el).style.opacity = 0.4 + 0.6 * k;
      };
      let drag = false;
      const at = (e) => { const b = track.getBoundingClientRect(); c.user = true; c.set((e.clientX - b.left) / b.width); };
      track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
      track.addEventListener('pointermove', (e) => { if (drag) at(e); });
      track.addEventListener('pointerup', () => { drag = false; }); track.addEventListener('pointercancel', () => { drag = false; });
      c.set(0);
      const tl = D.tl(); kick(tl, el);
      const o = { k: 0 };
      tl.from($('.sp-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(c.hub, { attr: { r: 0 }, duration: 0.6, ease: 'back.out(2)' }, 0.3)
        .from(c.nd.map((n) => n.ring), { attr: { r: 0 }, stagger: 0.02, duration: 0.3, ease: 'back.out(3)' }, 0.5)
        .from(c.edges, { opacity: 0, stagger: 0.015, duration: 0.3 }, 0.6)
        .from([$('.sp-c.c1', el), $('.sp-c.c2', el)], { y: 30, stagger: 0.15, duration: 0.5 }, 0.9)
        .from([$('.sp-ctl', el), $('.sp-hand', el)], { y: 20, opacity: 0, stagger: 0.1, duration: 0.5 }, 1.1)
        .to(o, { k: 0.35, duration: 0.9, ease: 'power2.inOut', yoyo: true, repeat: 1, onUpdate() { if (!c.user) c.set(o.k); } }, 1.6);
      const s1 = D.tl(), o2 = { k: 0 };
      s1.fromTo(o2, { k: 0 }, { k: 1, duration: 1.2, ease: 'power2.inOut', onUpdate() { c.set(o2.k); } }, 0);
      tap(s1, $('.sp-care', el), 0.8, { rotation: 4 }); hl(s1, $('.sp-care .hl', el), 1.2);
      s1.from($('.sp-end', el), { y: 20, opacity: 0, duration: 0.5 }, 1.4);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.user = false; c.set(atEnd ? 1 : 0); },
    step(n, c) { if (n === 0) { c.user = false; c.set(0); } },
    live(el, c) {
      let last = performance.now(), acc = 0;
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
        acc += dt * 10 * (1 - c.k);
        while (acc > 1) {
          acc--;
          const d = c.dots.find((x) => !x.on); if (!d) break;
          d.on = true; d.t = 0; d.i = (Math.random() * c.nodes.length) | 0; d.el.style.opacity = 1;
        }
        c.dots.forEach((d) => {
          if (!d.on) return;
          d.t += dt * 0.8;
          if (d.t >= 1) { d.on = false; d.el.style.opacity = 0; return; }
          const n = c.nodes[d.i], q = d.t < 0.5 ? d.t * 2 : 2 - d.t * 2;
          d.el.setAttribute('cx', n.x + (960 - n.x) * q); d.el.setAttribute('cy', n.y + (560 - n.y) * q);
        });
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.dots.forEach((d) => { d.on = false; d.el.style.opacity = 0; }); };
    },
  });

  /* ═════════ 14 라우터 ═════════ */
  D.define('router', {
    build(el, c) {
      const svg = $('.ro-svg', el), msg = $('.ro-msg', el), runB = $('[data-act=run]', el);
      const RT = [470, 200], BOX = { slm: [1310, 30], llm: [1310, 250] };
      c.lane = {
        slm: S(svg, 'path', { class: 'ro-lane', d: `M${RT[0] + 50} ${RT[1]}C700 ${RT[1]} 900 90 ${BOX.slm[0]} 90` }),
        llm: S(svg, 'path', { class: 'ro-lane', d: `M${RT[0] + 50} ${RT[1]}C700 ${RT[1]} 900 310 ${BOX.llm[0]} 310` }),
      };
      c.in = ALG.REQ.map((_, i) => S(svg, 'path', { class: 'ro-lane', d: `M300 ${28 + i * 48}C380 ${28 + i * 48} 380 ${RT[1]} ${RT[0] - 50} ${RT[1]}` }));
      [['slm', 'SLM · 작은 모델', '내 기기·에지 — 빠르고 싸다'], ['llm', 'LLM · 큰 모델', '클라우드 — 똑똑하지만 비싸다']].forEach(([k, t, s]) => {
        const [x, y] = BOX[k];
        S(svg, 'rect', { class: 'ro-box' + (k === 'llm' ? ' big' : ''), x, y, width: 370, height: 120, rx: 12 });
        S(svg, 'text', { class: 'ro-bt', x: x + 26, y: y + 52 }).textContent = t;
        S(svg, 'text', { class: 'ro-bt s', x: x + 26, y: y + 86 }).textContent = s;
      });
      S(svg, 'path', { class: 'ro-dia', d: `M${RT[0]} ${RT[1] - 62}L${RT[0] + 62} ${RT[1]}L${RT[0]} ${RT[1] + 62}L${RT[0] - 62} ${RT[1]}Z` });
      S(svg, 'text', { class: 'ro-dt', x: RT[0], y: RT[1] + 6, 'text-anchor': 'middle' }).textContent = '라우터';
      c.cards = ALG.REQ.map(([t, d], i) => {
        const g = S(svg, 'g', { class: 'rq' }), y = 8 + i * 48;
        S(g, 'rect', { x: 0, y, width: 300, height: 40, rx: 8 });
        S(g, 'text', { x: 14, y: y + 27 }).textContent = t;
        S(g, 'text', { class: 'lv', x: 288, y: y + 26, 'text-anchor': 'end' }).textContent = d >= 2 ? '어려움' : '쉬움';
        const mk = S(g, 'text', { class: 'mk', x: 316, y: y + 28 });
        return { g, mk, y: y + 20 };
      });
      c.tok = S(svg, 'circle', { class: 'ro-tok', r: 13, opacity: 0 });
      c.cnt = { slm: S(svg, 'text', { class: 'ro-bt', x: 1660, y: 82, 'text-anchor': 'end' }), llm: S(svg, 'text', { class: 'ro-bt', x: 1660, y: 302, 'text-anchor': 'end' }) };
      c.pol = 'route';
      const res = (r) => { $('.r-cost', el).textContent = r ? r.cost : '—'; $('.r-time', el).textContent = r ? r.time : '—'; $('.r-fail', el).textContent = r ? r.fail : '—'; };
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null; runB.disabled = false;
        c.cards.forEach((k) => { k.g.classList.remove('bad', 'good'); k.mk.textContent = ''; });
        c.cnt.slm.textContent = ''; c.cnt.llm.textContent = '';
        gsap.set(c.tok, { opacity: 0 }); res(null);
        msg.innerHTML = '정책을 고르고 ‘요청 8개 보내기’를 눌러 보세요.';
      };
      c.run = () => {
        c.reset(); runB.disabled = true;
        const R = ALG.route(c.pol), run = { cost: 0, time: 0, fail: 0 }, n = { slm: 0, llm: 0 };
        const tl = gsap.timeline({ onComplete() { c.anim = null; runB.disabled = false; } }); c.anim = tl;
        const follow = (path, from, to, dur, at) => {
          const L = path.getTotalLength(), o = { t: from };
          tl.to(o, { t: to, duration: dur, ease: 'power1.inOut', onUpdate() { const p = path.getPointAtLength(L * o.t); c.tok.setAttribute('cx', p.x); c.tok.setAttribute('cy', p.y); } }, at);
        };
        ALG.REQ.forEach(([t, d], i) => {
          const m = R.to[i], at = i * 0.55, bad = m === 'slm' && d >= 2;
          tl.set(c.tok, { opacity: 1 }, at);
          follow(c.in[i], 0, 1, 0.22, at); follow(c.lane[m], 0, 1, 0.3, at + 0.22);
          tl.set(c.tok, { opacity: 0 }, at + 0.52)
            .call(() => {
              n[m]++; c.cnt[m].textContent = n[m] + '건';
              run.cost += ALG.COST[m]; run.time += ALG.TIME[m]; run.fail += bad ? 1 : 0; res(run);
              const k = c.cards[i]; k.g.classList.add(bad ? 'bad' : 'good'); k.mk.textContent = bad ? '✕' : '✓';
              D.sfx(bad ? 'thud' : 'tick');
            }, null, at + 0.52);
        });
        tl.call(() => {
          const ALL = ALG.route('llm');
          msg.innerHTML = c.pol === 'llm' ? `전부 제대로 풀었지만 비용 <b>${R.cost}</b>, 기다린 시간 <b>${R.time}</b>. 날씨 하나 묻는 데도 비싼 큰 모델을 불렀습니다.`
            : c.pol === 'slm' ? `싸고 빠르지만 — 수학 증명, 법률 상담 같은 <b>어려운 요청 ${R.fail}건</b>을 제대로 풀지 못했습니다.`
              : `라우터가 쉬운 일은 SLM에, 어려운 일은 LLM에. 실패 <b>0건</b>, 비용은 모두 LLM일 때(${ALL.cost})의 <b>${Math.round((R.cost / ALL.cost) * 100)}%</b>, 시간은 <b>${Math.round((R.time / ALL.time) * 100)}%</b>.`;
          D.sfx('bell');
        });
      };
      el.addEventListener('click', (e) => {
        const p = e.target.closest('.rp'), r = e.target.closest('[data-act=run]');
        if (p) { c.pol = p.dataset.p; $$('.rp', el).forEach((b) => b.classList.toggle('on', b === p)); c.reset(); D.sfx('flip'); }
        else if (r) c.run();
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ro-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.rp', el), { y: 30, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 0.4)
        .from($('.ro-go', el), { y: 30, opacity: 0, duration: 0.45 }, 0.6)
        .from(c.cards.map((k) => k.g), { x: -40, opacity: 0, stagger: 0.05, duration: 0.35 }, 0.5)
        .from(svg, { opacity: 0, duration: 0.5 }, 0.4)
        .from([$('.ro-res', el), msg, $('.ro-src', el)], { opacity: 0, y: 20, stagger: 0.08, duration: 0.45 }, 1.0)
        .from($('.ro-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.3);
      const s1 = D.tl();
      s1.to($('.ro-hand', el), { opacity: 0, duration: 0.2 }, 0);
      tap(s1, $('.ro-ops', el), 0.1, { rotation: 5 }); hl(s1, $('.ro-ops .hl', el), 0.6);
      return [tl, s1];
    },
    enter(el, c) { c.pol = 'route'; $$('.rp', el).forEach((b) => b.classList.toggle('on', b.dataset.p === 'route')); c.reset(); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; } },
  });

  /* ═════════ 15 아폴로 11호 ═════════ */
  D.define('apollo', {
    build(el) {
      const svg = $('.ap-svg', el);
      const ul = S(svg, 'path', { class: 'ap-ul', pathLength: 1, d: 'M118 252C200 244 300 248 470 240' });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ap-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .add(D.count($('.ap-title .mono', el), 0, 32, 1.0, (v) => String(Math.round(v)), 'power2.out'), 0.2)
        .from($('.ap-ill', el), { opacity: 0, x: 60, duration: 1.0, ease: 'power3.out' }, 0.3);
      pen(tl, ul, 0.9, { duration: 0.6 });
      tl.from($('.ap-a', el), { y: 24, opacity: 0, duration: 0.5 }, 1.0);
      hl(tl, $('.ap-a .hl', el), 1.4);
      const s1 = D.tl();
      s1.from($('.ap-b', el), { y: 24, opacity: 0, duration: 0.5 }, 0);
      tap(s1, $('.ap-q', el), 0.4, { rotation: -4 }); hl(s1, $('.ap-q .hl', el), 0.9, { duration: 0.9 });
      return [tl, s1];
    },
  });

  /* ═════════ 16 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = {
        d: '애플이 선언한 것처럼, 당신의 데이터는 당신의 기기를 떠나지 않습니다. 취향·습관·건강 정보가 외부 서버에 기록되지 않는 나만의 금고 — 다만 세상의 모든 지식은 여전히 클라우드에 있습니다.',
        c: '세상의 모든 지식을 알려주는 도서관 사서를 곁에 두는 선택입니다. 다만 인터넷이 끊기면 멈추고, 내 정보는 기기를 떠납니다. 그래서 기업들은 하나만 고르지 않습니다 — 라우터가 둘을 나눠 씁니다.',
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
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      s1.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.6);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
