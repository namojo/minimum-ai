/* 15장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / Deck.rgba / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const fmt = (v) => Math.round(v).toLocaleString('ko-KR');
  const hlNow = (els) => { if (!els || els.length === 0) return; gsap.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut' }); };

  /* ═════════ 알고리즘(node 에서도 검증한다: qa/ch15_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** 시간(초)을 ‘17시간 21분 40초’처럼 */
  ALG.dur = (s) => {
    s = Math.round(s);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return [h && `${h}시간`, m && `${m}분`, x && `${x}초`].filter(Boolean).join(' ') || '0초';
  };
  /** 86000 → ‘8만 6천’, 833333 → ‘약 83만 3천’ (천 단위 반올림) */
  ALG.ko = (n) => {
    const r = Math.round(n / 1000) * 1000, man = Math.floor(r / 10000), cheon = Math.round((r % 10000) / 1000);
    return (Math.abs(r - n) > 0.5 ? '약 ' : '') + [man && `${man}만`, cheon && `${cheon}천`].filter(Boolean).join(' ');
  };
  /** 2,368,721,461 → ‘약 23억 7천만’ (천만 단위 반올림) */
  ALG.koBig = (n) => {
    const r = Math.round(n / 1e7), eok = Math.floor(r / 10), cm = r % 10;
    return '약 ' + [eok && `${eok}억`, cm && `${cm}천만`].filter(Boolean).join(' ');
  };

  /* 02 인파 속의 철수: 철수 = 주황 모자 + 안경 + 줄무늬. 정확히 한 명만 세 가지를 다 가진다 */
  ALG.COLS = 24; ALG.ROWS = 15;
  ALG.isChul = (p) => p.cap === 'o' && p.gl && p.st;
  ALG.hits = (p) => (p.cap === 'o' ? 1 : 0) + (p.gl ? 1 : 0) + (p.st ? 1 : 0);
  ALG.makeCrowd = (seed, W = 1080, H = 520) => {
    const r = ALG.rng(seed), P = [], cw = W / ALG.COLS;
    for (let row = 0; row < ALG.ROWS; row++) for (let col = 0; col < ALG.COLS; col++) {
      const u = r();
      P.push({ x: cw * (col + 0.5) + (r() - 0.5) * 14, y: 18 + row * ((H - 42) / (ALG.ROWS - 1)) + (r() - 0.5) * 6,
        cap: u < 0.32 ? 'o' : u < 0.56 ? 's' : '', gl: r() < 0.36, st: r() < 0.32, body: (r() * 3) | 0, hair: (r() * 3) | 0 });
    }
    // 우연히 세 가지를 다 가진 사람은 하나를 바꾼다
    P.forEach((p) => { if (ALG.isChul(p)) { const k = (r() * 3) | 0; if (k === 0) p.cap = 's'; else if (k === 1) p.gl = false; else p.st = false; } });
    // 철수는 가장자리를 피해 한가운데 근처 어딘가에
    let t;
    do { t = (r() * P.length) | 0; } while (t % ALG.COLS < 3 || t % ALG.COLS > ALG.COLS - 4 || Math.floor(t / ALG.COLS) < 2 || Math.floor(t / ALG.COLS) > ALG.ROWS - 3);
    Object.assign(P[t], { cap: 'o', gl: true, st: true });
    return { P, target: t };
  };
  /** AI 방식: 모든 사람을 끝까지 훑어 조건이 맞는 사람을 센다 */
  ALG.scan = (P) => { let f = -1, n = 0; for (let i = 0; i < P.length; i++) if (ALG.isChul(P[i])) { f = i; n++; } return n === 1 ? f : -1; };
  ALG.timeScan = (P, budget = 25) => { let n = 0, t = 0; const t0 = performance.now(); do { ALG.scan(P); n++; t = performance.now() - t0; } while (t < budget && n < 2e6); return t / n; };
  ALG.nearest = (P, x, y, R = 24) => { let b = -1, bd = R * R; P.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.y - y - 2) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };

  /* 05 수학자와 초등학생(시연용 가정) */
  ALG.TEAM = { cpu: { n: 16, t: 1 }, gpu: { n: 4000, t: 20 } };
  ALG.JOBS = { add: { N: 1e6, dep: false }, chain: { N: 1000, dep: true } };
  /** 서로 상관없는 일은 n명이 나눠 풀고(한 판에 n문제), 이어지는 일은 한 번에 한 명만 풀 수 있다 */
  ALG.workTime = (job, who) => { const J = ALG.JOBS[job], T = ALG.TEAM[who]; return J.dep ? J.N * T.t : Math.ceil(J.N / T.n) * T.t; };

  /* 06 시험장: 한 문제를 받아야 다음 답을 쓸 수 있다 → 한 바퀴 = 답 쓰기 + 기다리기 */
  ALG.exam = (a, d) => ({ cycle: a + d, util: a / (a + d), perHour: Math.floor(3600 / (a + d)) });

  /* 07 폰 노이만 병목: 전체 시간 = 연산 + 나르기 */
  ALG.vn = (c, m) => ({ total: c + m, util: c / (c + m) });
  ALG.sec = (v) => { const s = v.toFixed(4).replace(/0+$/, '').replace(/\.$/, ''); return s; };

  /* 08 HBM: 차선 수만큼 데이터가 온다. GPU가 원하는 양(시연용) = 차선 20개 분량 */
  ALG.DEMAND = 20;
  ALG.hbmUtil = (lanes) => Math.min(1, lanes / ALG.DEMAND);

  /* 11 스파이킹 신경망: 새는 적분-발화(LIF) 뉴런 */
  ALG.makeSNN = (cols = 16, rows = 9, W = 1000, H = 460) => {
    const N = [], dx = W / cols, dy = H / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) N.push({ i, j, x: dx * (i + 0.5), y: dy * (j + 0.5), v: 0, ref: 0, last: -1e9, inj: 0, nb: [] });
    N.forEach((n) => { [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const ii = n.i + a, jj = n.j + b; if (ii >= 0 && ii < cols && jj >= 0 && jj < rows) n.nb.push(jj * cols + ii); }); });
    const M = { N, t: 0, tau: 0.2, refT: 0.12, w: 0.3, eAnn: 0, eSnn: 0, spikes: 0 };
    /** dt 초 진행. I(n) = 바깥에서 들어오는 자극의 세기. 반환: 이번에 스파이크를 쏜 뉴런 번호들 */
    M.step = (dt, I, theta) => {
      M.t += dt; const fired = [];
      N.forEach((n, k) => {
        const inj = n.inj; n.inj = 0;
        if (n.ref > 0) { n.ref -= dt; n.v = 0; return; }
        n.v += dt * (-n.v / M.tau + I(n)) + inj;
        if (n.v >= theta) { fired.push(k); n.v = 0; n.ref = M.refT; n.last = M.t; }
      });
      fired.forEach((k) => N[k].nb.forEach((q) => { N[q].inj += M.w; }));
      M.eAnn += N.length;        // 풀가동: 매 순간 모든 뉴런이 계산한다
      M.eSnn += fired.length;    // 스파이킹: 스파이크가 날 때만 쓴다
      M.spikes += fired.length;
      return fired;
    };
    M.awake = (win = 1) => N.filter((n) => M.t - n.last <= win).length;
    M.reset = () => { N.forEach((n) => { n.v = 0; n.ref = 0; n.last = -1e9; n.inj = 0; }); M.t = 0; M.eAnn = 0; M.eSnn = 0; M.spikes = 0; };
    return M;
  };

  /* 12 뉴로모픽 칩 vs 뇌(책의 숫자) */
  ALG.BRAIN = { n: 86e9, s: 100e12 };
  ALG.CHIPS = { tn: { n: 1e6, s: 256e6 }, lh: { n: 1e6, s: 120e6 } };
  ALG.ratio = (chip, what) => ALG.BRAIN[what] / ALG.CHIPS[chip][what];

  /* 13 데이터센터 전력을 20와트 뇌로 환산(1년 = 8,760시간) */
  ALG.brains = (twh) => (twh * 1e12) / (20 * 8760);
  D.ch15 = ALG;
  if (typeof window === 'undefined' || !window.gsap || !gsap.timeline) return;   // node 검증용

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 0% 100%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.12, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 2.0 }), 0.5);
      pen(tl, $('.cv-ring path', el), 2.3, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.7)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.6)
        .from($$('.cv-hand', el), { opacity: 0, y: 14, stagger: 0.3, duration: 0.5 }, 3.0);
      tap(tl, $('.cv-note', el), 3.5);
      return [tl];
    },
    live(el) {
      const img = $('.cv-print img', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      const tick = () => { qx((D.pointer.x - 960) * -0.018); qy((D.pointer.y - 540) * -0.018); };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 02 인파 속의 철수 ═════════ */
  /** 사람 한 명(머리·어깨)을 캔버스에 그린다 */
  const person = (ctx, p, k, col) => {
    const { x, y } = p, s = k;
    const bodyF = p.st ? col.card : [col.ink, col.sky, col.paper2][p.body];
    ctx.lineWidth = 1.6 * s; ctx.strokeStyle = col.ink;
    // 몸
    ctx.beginPath(); ctx.moveTo(x - 13 * s, y + 19 * s); ctx.quadraticCurveTo(x - 13 * s, y + 3 * s, x, y + 3 * s); ctx.quadraticCurveTo(x + 13 * s, y + 3 * s, x + 13 * s, y + 19 * s); ctx.closePath();
    ctx.fillStyle = bodyF; ctx.fill();
    if (p.st) {
      ctx.save(); ctx.clip(); ctx.strokeStyle = col.red; ctx.lineWidth = 2.6 * s;
      for (let yy = y + 7 * s; yy < y + 20 * s; yy += 5 * s) { ctx.beginPath(); ctx.moveTo(x - 14 * s, yy); ctx.lineTo(x + 14 * s, yy); ctx.stroke(); }
      ctx.restore(); ctx.strokeStyle = col.ink; ctx.lineWidth = 1.6 * s;
    }
    ctx.stroke();
    // 머리
    ctx.beginPath(); ctx.arc(x, y - 5 * s, 7.6 * s, 0, Math.PI * 2); ctx.fillStyle = col.card; ctx.fill(); ctx.stroke();
    if (p.cap) {
      ctx.beginPath(); ctx.arc(x, y - 6 * s, 7.8 * s, Math.PI, 0); ctx.closePath(); ctx.fillStyle = p.cap === 'o' ? col.red : col.sky; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 1 * s, y - 6 * s); ctx.lineTo(x + 11 * s, y - 6 * s); ctx.lineWidth = 2.4 * s; ctx.strokeStyle = p.cap === 'o' ? col.red : col.ink; ctx.stroke();
      ctx.lineWidth = 1.6 * s; ctx.strokeStyle = col.ink;
    } else if (p.hair) {
      ctx.beginPath(); ctx.arc(x, y - 6 * s, 7.8 * s, Math.PI * 1.05, Math.PI * (p.hair === 1 ? 1.95 : 1.7)); ctx.lineWidth = 3.2 * s; ctx.stroke(); ctx.lineWidth = 1.6 * s;
    }
    if (p.gl) {
      ctx.beginPath(); ctx.arc(x - 3.2 * s, y - 4 * s, 2.4 * s, 0, Math.PI * 2); ctx.moveTo(x + 5.6 * s, y - 4 * s); ctx.arc(x + 3.2 * s, y - 4 * s, 2.4 * s, 0, Math.PI * 2);
      ctx.moveTo(x - 0.8 * s, y - 4 * s); ctx.lineTo(x + 0.8 * s, y - 4 * s); ctx.lineWidth = 1.3 * s; ctx.stroke(); ctx.lineWidth = 1.6 * s;
    } else {
      ctx.fillStyle = col.ink; ctx.beginPath(); ctx.arc(x - 2.8 * s, y - 4 * s, 0.9 * s, 0, 7); ctx.arc(x + 2.8 * s, y - 4 * s, 0.9 * s, 0, 7); ctx.fill();
    }
  };
  const colors = () => ({ ink: D.color('ink'), red: D.color('red'), sky: D.color('sky'), card: D.color('card'), paper2: D.color('paper2'), soft: D.color('soft') });

  D.define('crowd', {
    build(el, c) {
      const cv = $('.cr-box canvas', el), ctx = cv.getContext('2d'), cover = $('.cr-cover', el);
      const meB = $('.cr-score .me b', el), aiB = $('.cr-score .ai b', el), msg = $('.cr-msg', el), aiBtn = $('[data-act=ai]', el);
      const W = 1080, H = 520;
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      c.C = ALG.makeCrowd(15, W, H);
      /* 수배 쪽지의 철수(큰 그림) */
      const face = $('.cr-face', el);
      S(face, 'path', { class: 'fc-body', d: 'M28 168C28 118 52 100 80 100S132 118 132 168Z' });
      const stg = S(face, 'g', { class: 'fc-st' });
      [116, 130, 144, 158].forEach((yy) => S(stg, 'path', { d: `M30 ${yy}H130` }));
      S(face, 'path', { class: 'fc-out', d: 'M28 168C28 118 52 100 80 100S132 118 132 168' });
      S(face, 'circle', { class: 'fc-head', cx: 80, cy: 64, r: 34 });
      S(face, 'path', { class: 'fc-cap', d: 'M45 58A35 35 0 0 1 115 58Z' });
      S(face, 'path', { class: 'fc-brim', d: 'M78 58H140' });
      S(face, 'path', { class: 'fc-gl', d: 'M58 72a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M84 72a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M78 72H84' });
      S(face, 'path', { class: 'fc-m', d: 'M70 88Q80 95 90 88' });
      c.draw = () => {
        const col = colors();
        ctx.clearRect(0, 0, W, H);
        c.C.P.forEach((p) => person(ctx, p, 1, col));
        if (c.scanX >= 0 && c.scanX <= W) {
          ctx.fillStyle = D.rgba('sky', 0.22); ctx.fillRect(0, 0, c.scanX, H);
          ctx.strokeStyle = col.red; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(c.scanX, 0); ctx.lineTo(c.scanX, H); ctx.stroke();
        }
        if (c.wrong >= 0) {
          const p = c.C.P[c.wrong]; ctx.strokeStyle = col.ink; ctx.lineWidth = 3; ctx.setLineDash([5, 5]);
          ctx.beginPath(); ctx.arc(p.x, p.y + 2, 22, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        }
        if (c.found) {
          const p = c.C.P[c.C.target];
          ctx.strokeStyle = col.red; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(p.x, p.y + 2, 26 + c.pulse * 10, 0, 7); ctx.stroke();
          ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y + 2, 40 + c.pulse * 16, 0, 7); ctx.globalAlpha = 1 - c.pulse; ctx.stroke(); ctx.globalAlpha = 1;
        }
      };
      const DEF = '‘직접 찾기 시작’을 누르고, 인파 속에서 철수를 찾아 클릭하세요. 지루하면 AI에게 맡겨 보세요.';
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null;
        c.t0 = 0; c.done = false; c.found = false; c.wrong = -1; c.scanX = -1; c.pulse = 0;
        gsap.set(cover, { autoAlpha: 1 }); cv.classList.remove('live');
        meB.textContent = '—'; aiB.textContent = '—'; aiBtn.disabled = false; msg.innerHTML = DEF;
        c.draw();
      };
      const win = (who) => {
        c.done = true; c.found = true;
        c.anim = gsap.fromTo(c, { pulse: 0 }, { pulse: 1, duration: 0.9, repeat: 2, ease: 'power1.out', onUpdate: c.draw, onComplete() { c.pulse = 0; c.draw(); } });
        D.sfx('bell'); void who;
      };
      $('[data-act=start]', el).addEventListener('click', () => {
        gsap.to(cover, { autoAlpha: 0, duration: 0.3 }); cv.classList.add('live');
        c.t0 = performance.now(); D.sfx('key');
        msg.innerHTML = '찾았다 싶으면 그 사람을 클릭하세요. <b>주황 모자 · 안경 · 줄무늬</b>, 셋 다 맞아야 철수입니다.';
      });
      cv.addEventListener('click', (e) => {
        if (!c.t0 || c.done) return;
        const r = cv.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
        const i = ALG.nearest(c.C.P, x, y);
        if (i < 0) return;
        if (i === c.C.target) {
          const s = (performance.now() - c.t0) / 1000;
          meB.textContent = s.toFixed(1) + '초'; win('me');
          msg.innerHTML = `찾았다! <b>${s.toFixed(1)}초</b>. 이제 ‘AI에게 맡기기’를 눌러 비교해 보세요.`;
          return;
        }
        const p = c.C.P[i], miss = [p.cap !== 'o' && '주황 모자', !p.gl && '안경', !p.st && '줄무늬'].filter(Boolean);
        c.wrong = i; c.draw(); D.sfx('thud');
        const JO = { '주황 모자': '주황 모자가', 안경: '안경이', 줄무늬: '줄무늬가' };
        msg.innerHTML = ALG.hits(p) === 2 ? `“쟤가 철수인가?” — 아니요, <b>영수</b>예요. <b>${JO[miss[0]]}</b> 없잖아요.` : `아니에요. 그 사람은 <b>${miss.join('도, ')}도</b> 없어요.`;
      });
      aiBtn.addEventListener('click', () => {
        if (c.anim) c.anim.kill();
        aiBtn.disabled = true; gsap.to(cover, { autoAlpha: 0, duration: 0.2 });
        const ms = ALG.timeScan(c.C.P), meRun = c.t0 && !c.done;
        const o = { x: 0 };
        c.anim = gsap.to(o, { x: W, duration: 0.9, ease: 'power1.inOut', onUpdate() { c.scanX = o.x; c.draw(); }, onComplete() {
          c.scanX = -1; aiB.textContent = ms < 0.1 ? `${(ms * 1000).toFixed(1)}µs` : `${ms.toFixed(2)}ms`;
          const me = c.done && meB.textContent !== '—' ? meB.textContent : null;
          if (meRun) meB.textContent = '포기';
          win('ai');
          msg.innerHTML = `AI는 360명을 <b>모두</b> 훑는 데 ${ms < 0.1 ? `<b>${(ms * 1000).toFixed(1)}마이크로초</b>(100만분의 1초 단위)` : `<b>${ms.toFixed(2)}밀리초</b>`}${me ? ` — 당신의 ${me}와 비교해 보세요.` : '. 사람은 눈을 가늘게 뜨고 한참을 버벅거리는데 말이죠.'} <span class="hl">속도로는 상대가 안 됩니다.</span>`;
          hlNow($('.cr-msg .hl', el));
        } });
        D.sfx('flip');
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.cr-box', el), { opacity: 0, scale: 0.96, duration: 0.7 }, 0.3)
        .from($('.cr-wanted', el), { x: 60, rotation: 6, opacity: 0, duration: 0.6, ease: 'back.out(1.6)' }, 0.6)
        .from($$('.cr-score p, .cr-aib, .cr-msg', el), { x: 40, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.8)
        .from($('.cr-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.3)
        .from($('.cr-src', el), { opacity: 0, duration: 0.5 }, 1.4);
      hl(tl, $$('.cr-wanted .hl', el), 1.0, { stagger: 0.15 });
      const s1 = D.tl(); tap(s1, $('.cr-board', el), 0, { rotation: -3 }); hl(s1, $('.cr-board .hl', el), 0.4);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.anim) c.anim.kill(); c.anim = null; },
    live(el, c) {
      const meB = $('.cr-score .me b', el);
      const tick = () => { if (c.t0 && !c.done && !c.found) meB.textContent = ((performance.now() - c.t0) / 1000).toFixed(1) + '초'; };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 03 같은 1+1, 다른 대답 ═════════ */
  D.define('joke', {
    build(el) {
      const fl = $('.jk-flood', el);
      $('.jk-in', el).innerHTML = Array.from({ length: 32 }, () => '<p>' + '1+1=2 '.repeat(14) + '</p>').join('');
      const tl = D.tl(); kick(tl, el);
      tl.from($('.jk-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      pen(tl, $('.jk-split path', el), 0.3, { duration: 0.8 });
      tl.from($('.jk-col.ai', el), { x: -60, opacity: 0, duration: 0.6 }, 0.4)
        .from(fl, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.4, ease: 'power2.inOut' }, 0.7)
        .from($('.jk-col.br', el), { x: 60, opacity: 0, duration: 0.6 }, 1.2)
        .from($('.jk-say', el), { scale: 0.6, rotation: -6, opacity: 0, duration: 0.6, ease: 'back.out(2.4)' }, 1.6)
        .from($('.jk-sub', el), { opacity: 0, duration: 0.5 }, 2.0)
        .from($('.jk-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.4);
      const s1 = D.tl();
      s1.from($$('.jk-end p', el), { y: 30, opacity: 0, stagger: 0.25, duration: 0.6 }, 0);
      hl(s1, $('.jk-end .hl', el), 0.4);
      return [tl, s1];
    },
    live(el) {
      const fl = $('.jk-in', el);
      const tw = gsap.fromTo(fl, { y: 0 }, { y: -29 * 10, duration: 2.4, ease: 'none', repeat: -1 });
      return () => { tw.kill(); gsap.set(fl, { y: 0 }); };
    },
  });

  /* ═════════ 04 1999, 지포스 256 ═════════ */
  D.define('y1999', {
    build(el, c) {
      const sl = $('.px-sl input', el), out = $('.px-sl output', el), fB = $('.px-f', el), oB = $('.px-out b', el);
      c.fps = 60;
      c.set = (f) => { c.fps = f; sl.value = f; out.textContent = f; fB.textContent = f; oB.textContent = fmt(1024 * 768 * f); };
      sl.addEventListener('input', () => { c.set(+sl.value); D.sfx('tick'); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.yr', el), { y: 60, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.1)
        .from($('.yr-lead', el), { x: -40, opacity: 0, duration: 0.5 }, 0.5)
        .from($('.yr-ill', el), { y: 60, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.3);
      tap(tl, $$('.yr-tag', el), 0.9, { stagger: 0.18, rotation: -6 });
      tl.from($('.yr-chip', el), { y: 20, opacity: 0, duration: 0.5 }, 1.3);
      hl(tl, $('.yr-chip .hl', el), 1.7);
      tl.from($('.px', el), { y: 30, opacity: 0, duration: 0.6 }, 1.8)
        .add(D.count(oB, 0, 1024 * 768 * 60, 1.4), 2.1)
        .from($('.yr-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.8);
      const s1 = D.tl(); tap(s1, $('.yr-now', el), 0, { rotation: 4 });
      s1.from($$('.yr-row', el), { x: -30, opacity: 0, stagger: 0.2, duration: 0.45 }, 0.35);
      return [tl, s1];
    },
    enter(el, c) { c.set(60); },
    live(el, c) {
      const cv = $('.px-screen canvas', el), ctx = cv.getContext('2d');
      let last = -1, t0 = performance.now(), fr = 0;
      const draw = (t) => {
        const ink = D.color('ink'), sky = D.color('sky'), red = D.color('red'), card = D.color('card');
        ctx.fillStyle = card; ctx.fillRect(0, 0, 256, 192);
        // 픽셀 격자(한 칸 = 실제 화면의 4×4 픽셀)
        for (let y = 0; y < 192; y += 8) for (let x = 0; x < 256; x += 8) {
          const v = Math.sin(x * 0.05 + t * 1.3) + Math.cos(y * 0.06 - t * 0.9);
          if (v > 0.9) { ctx.fillStyle = D.rgba('sky', 0.55); ctx.fillRect(x, y, 7, 7); }
        }
        // 화면 속을 미끄러지는 공(프레임이 적으면 뚝뚝 끊긴다)
        const bx = 128 + Math.sin(t * 2.2) * 100, by = 96 + Math.cos(t * 1.7) * 60;
        ctx.fillStyle = red; ctx.fillRect(Math.round(bx / 8) * 8 - 12, Math.round(by / 8) * 8 - 12, 24, 24);
        ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.strokeRect(1, 1, 254, 190);
        ctx.fillStyle = sky; ctx.fillRect(0, 186, 256 * ((fr % c.fps) + 1) / c.fps, 6);
      };
      const tick = () => {
        const t = (performance.now() - t0) / 1000, f = Math.floor(t * c.fps);
        if (f !== last) { last = f; fr++; draw(f / c.fps); }
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 05 수학자와 초등학생 ═════════ */
  D.define('workers', {
    build(el, c) {
      const svg = $('.wk-p.cpu svg', el), cv = $('.wk-p.gpu canvas', el), ctx = cv.getContext('2d'), msg = $('.wk-msg', el), runB = $('[data-act=run]', el);
      const bars = $$('.wk-bar i', el), tms = $$('.wk-t', el);
      c.gen = [];
      for (let k = 0; k < 16; k++) {
        const x = 70 + (k % 4) * 126, y = 56 + Math.floor(k / 4) * 88, g = S(svg, 'g', { class: 'wk-g' });
        S(g, 'circle', { cx: x, cy: y, r: 30 });
        S(g, 'path', { class: 'gl', d: `M${x - 17} ${y - 3}a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M${x + 3} ${y - 3}a7 7 0 1 0 14 0a7 7 0 1 0 -14 0` });
        S(g, 'text', { x, y: y + 22, 'text-anchor': 'middle' }).textContent = '∫';
        c.gen.push(g);
      }
      const GW = 80, GH = 50, cw = 640 / GW, chh = 340 / GH;
      c.paint = (mode, t, lit) => {
        const ink = D.rgba('ink', 0.24), red = D.color('red'), sky = D.color('sky');
        ctx.clearRect(0, 0, 640, 340);
        for (let k = 0; k < GW * GH; k++) {
          const x = (k % GW) * cw, y = Math.floor(k / GW) * chh;
          let on = false;
          if (mode === 'all') on = ((k * 7919 + Math.floor(t * 30)) % 5) < 3;
          else if (mode === 'one') on = k === lit;
          ctx.fillStyle = on ? (mode === 'one' ? red : sky) : ink;
          ctx.fillRect(x + 1, y + 1, cw - 2, chh - 2);
        }
        if (mode === 'one' && lit >= 0) { const x = (lit % GW) * cw + cw / 2, y = Math.floor(lit / GW) * chh + chh / 2; ctx.strokeStyle = red; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.stroke(); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 30, 0, 7); ctx.stroke(); }
        if (mode === 'done') { ctx.fillStyle = D.rgba('red', 0.85); for (let k = 0; k < GW * GH; k++) ctx.fillRect((k % GW) * cw + 1, Math.floor(k / GW) * chh + 1, cw - 2, chh - 2); }
      };
      c.job = 'add';
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null; c.running = false;
        bars.forEach((b) => gsap.set(b, { scaleX: 0 })); tms.forEach((t) => { t.textContent = '—'; t.classList.remove('win'); });
        c.gen.forEach((g) => g.classList.remove('on', 'done')); c.paint('idle', 0);
        runB.disabled = false;
        msg.innerHTML = c.job === 'add' ? '덧셈 문제 100만 개를 나눠 주고 누가 먼저 끝내는지 봅시다.' : '이번엔 앞 문제의 답이 다음 문제에 들어가는 계산입니다. 한 번에 한 명만 풀 수 있죠.';
      };
      c.run = () => {
        c.reset(); c.running = true; runB.disabled = true;
        const job = c.job, tc = ALG.workTime(job, 'cpu'), tg = ALG.workTime(job, 'gpu'), slow = Math.max(tc, tg), REAL = 4.2;
        const dc = Math.max(0.35, (tc / slow) * REAL), dg = Math.max(0.35, (tg / slow) * REAL), dep = ALG.JOBS[job].dep;
        const o = { c: 0, g: 0 }, tl = gsap.timeline({ onComplete() { c.running = false; runB.disabled = false; c.anim = null; } });
        c.anim = tl;
        tl.to(o, { c: 1, duration: dc, ease: 'none', onUpdate() {
          gsap.set(bars[0], { scaleX: o.c }); tms[0].textContent = ALG.dur(tc * o.c);
          const k = Math.floor(o.c * 400);
          c.gen.forEach((g, i) => g.classList.toggle('on', dep ? i === k % 16 : ((i + k) % 3) !== 0));
        }, onComplete() { c.gen.forEach((g) => { g.classList.remove('on'); g.classList.add('done'); }); tms[0].textContent = ALG.dur(tc); D.sfx('tick'); } }, 0)
          .to(o, { g: 1, duration: dg, ease: 'none', onUpdate() {
            gsap.set(bars[1], { scaleX: o.g }); tms[1].textContent = ALG.dur(tg * o.g);
            c.paint(dep ? 'one' : 'all', o.g * dg, Math.floor(o.g * 4000 * 7) % 4000);
          }, onComplete() { c.paint('done', 0); tms[1].textContent = ALG.dur(tg); D.sfx('tick'); } }, 0)
          .call(() => {
            const w = tc < tg ? 0 : 1; tms[w].classList.add('win'); D.sfx('bell');
            const x = Math.round((Math.max(tc, tg) / Math.min(tc, tg)) * 10) / 10;
            msg.innerHTML = job === 'add'
              ? `<b>GPU 승</b> — ${ALG.dur(tg)} 대 ${ALG.dur(tc)}, 약 <b>${x}배</b>. 한 명 한 명은 느려도 <span class="hl">수천 명이 동시에</span> 나눠 푸니까요. AI 학습이 바로 이런 일입니다.`
              : `<b>CPU 승</b> — ${ALG.dur(tc)} 대 ${ALG.dur(tg)}, 약 <b>${x}배</b>. 앞의 답을 기다려야 하니 수천 명 중 <span class="hl">한 명씩만</span> 일합니다. 이런 일은 천재 수학자의 몫이죠.`;
            hlNow($('.wk-msg .hl', el));
          }, null, Math.max(dc, dg) + 0.05);
      };
      el.addEventListener('click', (e) => {
        const j = e.target.closest('.wk-job'), r = e.target.closest('[data-act=run]');
        if (j) { c.job = j.dataset.j; $$('.wk-job', el).forEach((x) => x.classList.toggle('on', x === j)); D.sfx('flip'); c.reset(); }
        else if (r) c.run();
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wk-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.wk-p', el), { y: 50, opacity: 0, stagger: 0.15, duration: 0.6 }, 0.3)
        .from(c.gen, { scale: 0, transformOrigin: '50% 50%', stagger: 0.03, duration: 0.3, ease: 'back.out(2.5)' }, 0.6)
        .from($$('.wk-side > *', el), { x: 50, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform' }, 0.6)
        .from($('.wk-quote', el), { opacity: 0, y: 20, duration: 0.5 }, 1.2)
        .from($('.wk-src', el), { opacity: 0, duration: 0.5 }, 1.4);
      hl(tl, $('.wk-quote .hl', el), 1.6);
      return [tl];
    },
    enter(el, c) { c.job = 'add'; $$('.wk-job', el).forEach((x) => x.classList.toggle('on', x.dataset.j === 'add')); c.reset(); },
    leave(el, c) { if (c.anim) c.anim.kill(); c.anim = null; },
  });

  /* ═════════ 06 기다리는 시험장 ═════════ */
  D.define('exam', {
    build(el, c) {
      const svg = $('.ex-clock', el), sa = $('[data-k=a]', el), sd = $('[data-k=d]', el), oa = sa.nextElementSibling, od = sd.nextElementSibling;
      const uB = $('.ex-u', el), nB = $('.ex-n', el), msg = $('.ex-msg', el);
      const R = 150, CX = 200, CY = 200;
      S(svg, 'circle', { class: 'ck-face', cx: CX, cy: CY, r: R + 22 });
      const wait = S(svg, 'circle', { class: 'ck-wait', cx: CX, cy: CY, r: R, pathLength: 1 });
      const work = S(svg, 'circle', { class: 'ck-work', cx: CX, cy: CY, r: R, pathLength: 1, transform: `rotate(-90 ${CX} ${CY})` });
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; S(svg, 'path', { class: 'ck-tk', d: `M${CX + Math.sin(a) * (R + 12)} ${CY - Math.cos(a) * (R + 12)}L${CX + Math.sin(a) * (R + 22)} ${CY - Math.cos(a) * (R + 22)}` }); }
      c.hand = S(svg, 'path', { class: 'ck-hand', d: `M${CX} ${CY}V${CY - R + 18}` });
      S(svg, 'circle', { class: 'ck-pin', cx: CX, cy: CY, r: 9 });
      c.lab = S(svg, 'text', { class: 'ck-lab', x: CX, y: CY + 62, 'text-anchor': 'middle' });
      c.st = S(svg, 'text', { class: 'ck-st', x: CX, y: CY - 30, 'text-anchor': 'middle' });
      const fs = (v) => (Number.isInteger(v) ? v : v.toFixed(1)) + '초';
      c.set = (a, d, say = true) => {
        c.a = a; c.d = d; sa.value = a; sd.value = d; oa.textContent = fs(a); od.textContent = fs(d);
        const R0 = ALG.exam(a, d);
        work.style.strokeDasharray = `${R0.util} 1`;
        uB.textContent = (R0.util * 100).toFixed(1) + '%'; nB.textContent = R0.perHour;
        c.lab.textContent = `한 바퀴 ${fs(R0.cycle)}`;
        if (!say) return;
        const B = ALG.exam(5, 60);
        if (a === 5 && d === 60) msg.innerHTML = `한 문제를 받아 푸는 한 바퀴 <b>65초</b> 가운데 답을 쓰는 시간은 <b>5초</b>뿐. 나머지 <span class="hl">60초는 기다립니다</span>.`;
        else if (d >= 30 && a < 5) msg.innerHTML = `답 쓰는 속도를 올렸는데도 1시간에 푸는 문제는 <b>${B.perHour} → ${R0.perHour}문제</b>. 응시자가 빨라질수록 오히려 <span class="hl">기다리는 비율이 커집니다</span>.`;
        else if (d <= 5) msg.innerHTML = `문제지가 빨리 오니 1시간에 <b>${R0.perHour}문제</b>. 막혀 있던 건 응시자가 아니라 <span class="hl">배달하는 길</span>이었습니다.`;
        else msg.innerHTML = `1시간에 <b>${R0.perHour}문제</b>, 일하는 시간은 <b>${(R0.util * 100).toFixed(1)}%</b>.`;
        hlNow($('.ex-msg .hl', el));
      };
      sa.addEventListener('input', () => c.set(+sa.value, c.d));
      sd.addEventListener('input', () => c.set(c.a, +sd.value));
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.ex-btns [data-act]'); if (!b) return;
        if (b.dataset.act === 'genius') c.set(Math.max(0.5, Math.round(c.a) / 2), c.d);
        else c.set(5, 60);
        D.sfx('flip');
      });
      c.set(5, 60, false);
      gsap.set(wait, { strokeDasharray: '1 0' });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ex-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ex-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.1, ease: 'power3.inOut' }, 0.2)
        .from(svg, { scale: 0.8, opacity: 0, duration: 0.6, ease: 'back.out(1.8)' }, 0.6)
        .fromTo(work, { strokeDashoffset: 0.08 }, { strokeDashoffset: 0, duration: 0.6 }, 0.9)
        .from($$('.ex-read p, .ex-ctl > *', el), { x: 50, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform' }, 0.8)
        .from(msg, { opacity: 0, duration: 0.5 }, 1.3)
        .from($('.ex-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6)
        .from($('.ex-src', el), { opacity: 0, duration: 0.5 }, 1.6);
      return [tl];
    },
    enter(el, c) { c.set(5, 60); },
    live(el, c) {
      let t = 0, last = performance.now();
      const tick = () => {
        const now = performance.now(); t += Math.min(0.05, (now - last) / 1000) * 20; last = now;   // 20배 빠르게
        const cyc = c.a + c.d, ph = t % cyc;
        gsap.set(c.hand, { rotation: (ph / cyc) * 360, svgOrigin: '200 200' });
        const writing = ph < c.a;
        c.st.textContent = writing ? '답 쓰는 중' : '문제지 기다리는 중';
        c.st.classList.toggle('w', writing);
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 07 폰 노이만 병목 ═════════ */
  D.define('vn', {
    build(el, c) {
      const svg = $('.vn-svg', el), sumB = $('.vn-sum', el), uB = $('.vn-u', el), msg = $('.vn-msg', el);
      const barC = $('.vn-c', el), barM = $('.vn-m', el), axe = $('.vn-axe', el);
      // 연산장치(왼쪽) ↔ 좁은 골목 ↔ 기억장치(오른쪽)
      const cpu = S(svg, 'g', { class: 'vn-cpu' });
      S(cpu, 'rect', { x: 10, y: 60, width: 250, height: 210, rx: 14 });
      for (let k = 0; k < 6; k++) { S(cpu, 'path', { class: 'pin', d: `M${40 + k * 38} 60v-18M${40 + k * 38} 270v18` }); }
      S(cpu, 'text', { x: 135, y: 160, 'text-anchor': 'middle' }).textContent = '연산장치';
      S(cpu, 'text', { class: 'sub', x: 135, y: 196, 'text-anchor': 'middle' }).textContent = 'CPU / GPU';
      c.core = S(cpu, 'circle', { class: 'core', cx: 135, cy: 232, r: 12 });
      const mem = S(svg, 'g', { class: 'vn-mem' });
      for (let k = 0; k < 4; k++) S(mem, 'rect', { x: 840, y: 66 + k * 52, width: 250, height: 44, rx: 6 });
      S(mem, 'text', { x: 965, y: 300, 'text-anchor': 'middle' }).textContent = '기억장치 · 메모리';
      // 골목길(벽돌 벽 두 줄 사이)
      const al = S(svg, 'g', { class: 'vn-alley' });
      c.wallT = S(al, 'path', { class: 'wall' }); c.wallB = S(al, 'path', { class: 'wall' });
      c.lane = S(al, 'path', { class: 'lane' });
      c.pk = Array.from({ length: 14 }, () => S(svg, 'rect', { class: 'vn-pk', width: 26, height: 20, rx: 3, x: -9999, y: -60 }));
      c.road = (w) => {
        const h = Math.min(170, 22 + w * 15), y0 = 165 - h / 2, y1 = 165 + h / 2;
        c.wallT.setAttribute('d', `M260 ${y0}H840`); c.wallB.setAttribute('d', `M260 ${y1}H840`);
        c.lane.setAttribute('d', `M260 165H840`); c.h = h;
      };
      c.set = (cc, mm, say) => {
        c.c = cc; c.m = mm;
        const R = ALG.vn(cc, mm), full = 1000;
        sumB.textContent = ALG.sec(R.total);
        const sc = R.total > 1.1 ? full / R.total : full / 1.1;
        gsap.to(barC, { width: Math.max(4, cc * sc), duration: 0.5, ease: 'power2.out' });
        gsap.to(barM, { width: mm * sc, duration: 0.5, ease: 'power2.out' });
        axe.textContent = ALG.sec(R.total) + '초';
        gsap.to(axe, { x: R.total * sc + 10, duration: 0.5, ease: 'power2.out' });
        uB.textContent = Math.round(R.util * 100) + '%';
        c.lanes = 1 / mm; c.road(Math.min(10, c.lanes));
        if (say) msg.innerHTML = say;
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.vn-btns [data-act]'); if (!b) return;
        const a = b.dataset.act, before = ALG.vn(c.c, c.m).total;
        if (a === 'reset') { c.set(0.1, 1, '연산은 0.1초 만에 끝났는데, 데이터를 가져오고 저장하는 데 1초. AI의 전체 속도는 결국 <b>1.1초</b>.'); D.sfx('flip'); return; }
        if (a === 'fast') c.c = Math.max(0.0001, c.c / 10); else c.m = Math.max(0.001, c.m / 10);
        const after = ALG.vn(c.c, c.m).total, gain = Math.round((1 - after / before) * 1000) / 10;
        c.set(c.c, c.m, a === 'fast'
          ? `연산장치를 10배 빠르게 — 그런데 <b>${ALG.sec(before)}초 → ${ALG.sec(after)}초</b>, 겨우 <b>${gain}%</b> 줄었습니다. ${c.m >= 0.5 ? '<span class="hl">길이 막혀 있으면 빠른 말도 소용없죠.</span>' : ''}`
          : `통로를 10배 넓히자 <b>${ALG.sec(before)}초 → ${ALG.sec(after)}초</b>, <b>${gain}%</b> 줄었습니다. ${c.c >= c.m ? '이제야 연산장치가 쉬지 않고 일합니다.' : '<span class="hl">진짜 병목은 나르는 길</span>이었습니다.'}`);
        D.sfx(a === 'fast' ? 'tick' : 'bell'); hlNow($('.vn-msg .hl', el));
      });
      c.set(0.1, 1);
      msg.innerHTML = '연산장치를 빠르게 할까요, 통로를 넓힐까요? 두 버튼을 눌러 전체 시간이 어떻게 바뀌는지 보세요.';
      const tl = D.tl(); kick(tl, el);
      tl.from($('.vn-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(cpu, { x: -60, opacity: 0, duration: 0.6 }, 0.4)
        .from(mem, { x: 60, opacity: 0, duration: 0.6 }, 0.5)
        .from(al, { opacity: 0, duration: 0.5 }, 0.8)
        .from($('.vn-bar', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 0.9, ease: 'power2.inOut' }, 1.0)
        .from($$('.vn-ax, .vn-btns, .vn-read', el), { y: 20, opacity: 0, stagger: 0.08, duration: 0.45 }, 1.2)
        .from($('.vn-horse', el), { x: 80, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.5)
        .from($('.vn-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.5)
        .from($('.vn-src', el), { opacity: 0, duration: 0.5 }, 1.6);
      tap(tl, $('.vn-wall', el), 1.7, { rotation: 4 }); hl(tl, $('.vn-wall .hl', el), 2.1);
      const s1 = D.tl(); s1.to($('.vn-wall', el), { opacity: 0, y: 30, duration: 0.3 }, 0); tap(s1, $('.vn-day', el), 0.15, { rotation: -5 }); hl(s1, $('.vn-day .hl', el), 0.6);
      return [tl, s1];
    },
    enter(el, c) { c.set(0.1, 1); $('.vn-msg', el).innerHTML = '연산장치를 빠르게 할까요, 통로를 넓힐까요? 두 버튼을 눌러 전체 시간이 어떻게 바뀌는지 보세요.'; },
    live(el, c) {
      // 상자가 메모리 → 연산장치로 갔다가 결과를 싣고 되돌아간다. 통로가 넓을수록 여러 줄로, 빠르게.
      let t = 0, last = performance.now();
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
        const lanes = Math.max(1, Math.min(6, Math.round(Math.log10(c.lanes) * 2.5 + 1))), speed = 0.18 + Math.min(1.6, Math.log10(c.lanes + 1) * 1.1);
        c.pk.forEach((p, k) => {
          if (k >= lanes * 2 + 1) { p.setAttribute('x', -9999); return; }
          const ln = k % lanes, dir = Math.floor(k / lanes) % 2, q = (t * speed + k * 0.37) % 1;
          const x = dir ? 840 - 26 - q * 554 : 266 + q * 548, yy = 165 + (ln - (lanes - 1) / 2) * Math.min(26, (c.h - 22) / Math.max(1, lanes - 1 || 1)) - 10;
          p.setAttribute('x', x); p.setAttribute('y', yy); p.classList.toggle('back', !!dir);
        });
        c.core.classList.toggle('on', (t * 3) % (1 + c.m / c.c / 4) < 1);
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 08 HBM ═════════ */
  D.define('hbm', {
    build(el, c) {
      const svg = $('.hb-svg', el), sl = $('.hb-sl input', el), out = $('.hb-sl output', el), uB = $('.hb-u', el), gauge = $('.hb-gauge i', el), msg = $('.hb-msg', el);
      const stack = S(svg, 'g', { class: 'hb-stack' }), road = S(svg, 'g', { class: 'hb-road' }), gpu = S(svg, 'g', { class: 'hb-gpu' });
      // GPU 블록
      S(gpu, 'rect', { x: 1300, y: 300, width: 330, height: 240, rx: 16 });
      c.gfill = S(gpu, 'rect', { class: 'fill', x: 1300, y: 540, width: 330, height: 0, rx: 16 });
      S(gpu, 'text', { x: 1465, y: 410, 'text-anchor': 'middle' }).textContent = 'GPU';
      S(gpu, 'text', { class: 'sub', x: 1465, y: 452, 'text-anchor': 'middle' }).textContent = '수천 명의 초등학생';
      c.packets = []; c.layers = []; c.tsv = [];
      // 메모리 층(아이소메트릭 판)
      const slab = (y, k) => {
        const g = S(stack, 'g', { class: 'hb-l' });
        S(g, 'path', { class: 'top', d: `M120 ${y}L360 ${y - 70}L560 ${y - 10}L320 ${y + 60}Z` });
        S(g, 'path', { class: 'side', d: `M120 ${y}L320 ${y + 60}V${y + 78}L120 ${y + 18}Z` });
        S(g, 'path', { class: 'front', d: `M320 ${y + 60}L560 ${y - 10}V${y + 8}L320 ${y + 78}Z` });
        g.dataset.k = k; return g;
      };
      for (let k = 0; k < 16; k++) c.layers.push(slab(470 - k * 22, k));
      for (let k = 0; k < 7; k++) { const x = 200 + k * 46, y = 470 + 40 - (x - 120) * (70 / 240) * 0.35; c.tsv.push(S(stack, 'path', { class: 'hb-tsv', d: `M${x} ${y}V${y - 420}` })); }
      S(svg, 'text', { class: 'hb-lab', x: 340, y: 600, 'text-anchor': 'middle' }).textContent = '메모리';
      c.lab = S(svg, 'text', { class: 'hb-lab2', x: 945, y: 250, 'text-anchor': 'middle' });
      c.lanesG = S(road, 'g');
      for (let k = 0; k < 40; k++) c.packets.push(S(svg, 'rect', { class: 'hb-pk', width: 22, height: 14, rx: 3, x: -9999, y: -50 }));
      c.mode = 'flat'; c.n = 8;
      c.lanes = () => (c.mode === 'flat' ? 2 : c.n);
      c.draw = (say = true) => {
        const L = c.lanes(), flat = c.mode === 'flat';
        out.textContent = c.n + '단'; sl.value = c.n; sl.disabled = flat;
        // 층 보이기: 평면이면 한 장을 넓게, HBM이면 n장 쌓기
        c.layers.forEach((g, k) => { const on = flat ? k === 0 : k < c.n, ghost = !flat && !on; g.classList.toggle('ghost', ghost); gsap.to(g, { opacity: on ? 1 : ghost ? 0.5 : 0, y: on || ghost ? 0 : -40, duration: 0.35, ease: 'power2.out', overwrite: true }); });
        gsap.to($('.hb-hand', el), { autoAlpha: flat ? 1 : 0, duration: 0.3 });
        c.tsv.forEach((p) => gsap.to(p, { opacity: flat ? 0 : 1, duration: 0.3 }));
        gsap.set(c.tsv, { attr: { 'stroke-dasharray': `${c.n * 22 + 30} 2000` } });
        // 차선
        c.lanesG.innerHTML = '';
        const H = Math.min(300, 30 + L * 15), y0 = 420 - H / 2;
        S(c.lanesG, 'path', { class: 'edge', d: `M600 ${y0}H1290M600 ${y0 + H}H1290` });
        for (let k = 1; k < L; k++) S(c.lanesG, 'path', { class: 'div', d: `M600 ${y0 + (H / L) * k}H1290` });
        c.y0 = y0; c.H = H;
        c.lab.textContent = flat ? '평면 DRAM · 2차선 도로' : `HBM ${c.n}단 · ${c.n}차선 입체 고속도로`;
        const u = ALG.hbmUtil(L);
        uB.textContent = Math.round(u * 100) + '%';
        gsap.to(gauge, { scaleX: u, duration: 0.5, ease: 'power2.out' });
        gsap.to(c.gfill, { attr: { y: 540 - 240 * u, height: 240 * u }, duration: 0.5 });
        if (!say) return;
        msg.innerHTML = flat ? '평면에 넓게 퍼진 2차선 도로. GPU는 데이터를 기다리느라 대부분 쉽니다.'
          : c.n < 16 ? `${c.n}단으로 쌓자 통로가 ${c.n}차선. 더 쌓아 보세요.`
            : '16단, 16차선 — 그래도 <span class="hl">100%가 아닙니다</span>. 메모리는 아직 GPU의 속도를 따라잡지 못했습니다.';
        hlNow($('.hb-msg .hl', el));
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.hm'); if (!b) return; c.mode = b.dataset.m; $$('.hm', el).forEach((x) => x.classList.toggle('on', x === b)); D.sfx('flip'); c.draw(); });
      sl.addEventListener('input', () => { c.n = +sl.value; D.sfx('tick'); c.draw(); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.hb-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(stack, { y: 80, opacity: 0, duration: 0.7, ease: 'back.out(1.4)' }, 0.3)
        .from([road, c.lab], { opacity: 0, duration: 0.5 }, 0.7)
        .from(gpu, { x: 60, opacity: 0, duration: 0.6 }, 0.6)
        .from($$('.hb-ctl > *, .hb-read > *', el), { x: 50, opacity: 0, stagger: 0.07, duration: 0.45, clearProps: 'transform' }, 0.8);
      tap(tl, $('.hb-def', el), 1.2, { rotation: 4 }); hl(tl, $('.hb-def .hl', el), 1.6);
      tl.from($('.hb-still', el), { opacity: 0, y: 20, duration: 0.5 }, 1.9).from($('.hb-src', el), { opacity: 0, duration: 0.5 }, 2.0);
      hl(tl, $('.hb-still .hl', el), 2.2);
      return [tl];
    },
    enter(el, c) { c.mode = 'flat'; c.n = 8; $$('.hm', el).forEach((x) => x.classList.toggle('on', x.dataset.m === 'flat')); c.draw(false); $('.hb-msg', el).innerHTML = '평면 DRAM과 HBM을 바꿔 보고, HBM의 층을 16단까지 쌓아 보세요.'; },
    live(el, c) {
      let t = 0, last = performance.now();
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
        const L = c.lanes();
        c.packets.forEach((p, k) => {
          const ln = k % L, row = Math.floor(k / L);
          if (k >= L * 2) { p.setAttribute('x', -9999); return; }
          const q = (t * 0.55 + row * 0.5 + ln * 0.13) % 1;
          p.setAttribute('x', 600 + q * 668); p.setAttribute('y', c.y0 + (c.H / L) * (ln + 0.5) - 7);
        });
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 09 HBM4 · 눈 깜짝할 사이 ═════════ */
  D.define('hbm4', {
    build(el, c) {
      const svg = $('.h4-eye', el), cB = $('.h4-c b', el), btn = $('[data-act=blink]', el);
      S(svg, 'path', { class: 'ey-o', d: 'M40 150C120 50 400 50 480 150C400 250 120 250 40 150Z' });
      S(svg, 'circle', { class: 'ey-i', cx: 260, cy: 150, r: 66 });
      S(svg, 'circle', { class: 'ey-p', cx: 260, cy: 150, r: 28 });
      S(svg, 'circle', { class: 'ey-g', cx: 284, cy: 126, r: 10 });
      c.lid = S(svg, 'path', { class: 'ey-lid', d: 'M40 150C120 50 400 50 480 150C400 50 120 50 40 150Z' });
      c.discs = Array.from({ length: 18 }, () => { const g = S(svg, 'g', { class: 'ey-d' }); S(g, 'circle', { r: 16 }); S(g, 'circle', { class: 'h', r: 4 }); gsap.set(g, { x: -40, y: -40, opacity: 0 }); return g; });
      const dots = $('.h4-dots', el);
      c.dots = Array.from({ length: 400 }, (_, k) => S(dots, 'circle', { class: 'h4-dot', cx: 11 + (k % 25) * 22.4, cy: 8 + Math.floor(k / 25) * 14.3, r: 5.2 }));
      c.fill = (n) => c.dots.forEach((d, k) => d.classList.toggle('on', k < n));
      const OPEN = 'M40 150C120 50 400 50 480 150C400 50 120 50 40 150Z', SHUT = 'M40 150C120 50 400 50 480 150C400 250 120 250 40 150Z';
      c.reset = () => { if (c.anim) c.anim.kill(); c.anim = null; c.lid.setAttribute('d', OPEN); cB.textContent = '0'; btn.disabled = false; c.discs.forEach((d) => gsap.set(d, { x: -40, y: -40, opacity: 0 })); c.fill(0); };
      btn.addEventListener('click', () => {
        c.reset(); btn.disabled = true; D.sfx('flip');
        const o = { n: 0 }, tl = gsap.timeline({ onComplete() { btn.disabled = false; c.anim = null; D.sfx('bell'); } }); c.anim = tl;
        // 실제 0.8초: 감았다가(0.35) 잠깐 멈추고(0.1) 뜬다(0.35)
        tl.to(c.lid, { attr: { d: SHUT }, duration: 0.35, ease: 'power2.in' }, 0).to(c.lid, { attr: { d: OPEN }, duration: 0.35, ease: 'power2.out' }, 0.45)
          .to(o, { n: 400, duration: 0.8, ease: 'none', onUpdate() { cB.textContent = Math.round(o.n); c.fill(Math.round(o.n)); } }, 0);
        c.discs.forEach((d, k) => tl.fromTo(d, { x: -20, y: 30 + (k % 6) * 40, opacity: 1 }, { x: 540, y: 30 + ((k * 5) % 6) * 40, duration: 0.3, ease: 'none' }, (k / 18) * 0.55).set(d, { opacity: 0 }, (k / 18) * 0.55 + 0.3));
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.h4-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.h4-spec > div', el), { y: 40, opacity: 0, stagger: 0.15, duration: 0.55, ease: 'back.out(1.8)' }, 0.4)
        .add(D.count($$('.h4-spec b', el)[0], 0, 16, 1.0, (v) => String(Math.round(v))), 0.5)
        .add(D.count($$('.h4-spec b', el)[1], 0, 48, 1.0, (v) => String(Math.round(v))), 0.65)
        .add(D.count($$('.h4-spec b', el)[2], 0, 2, 1.0, (v) => String(Math.round(v))), 0.8)
        .from(svg, { scale: 0.8, opacity: 0, duration: 0.6, ease: 'back.out(1.8)' }, 0.6)
        .from($('.h4-ctl', el), { y: 20, opacity: 0, duration: 0.5 }, 0.9)
        .from($('.h4-dvd', el), { y: 20, opacity: 0, duration: 0.6 }, 1.3)
        .from($('.h4-src', el), { opacity: 0, duration: 0.5 }, 1.6);
      hl(tl, $('.h4-dvd .hl', el), 1.8);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.reset(); },
  });

  /* ═════════ 10 기억하는 곳이 곧 생각하는 곳 ═════════ */
  D.define('brain', {
    build(el, c) {
      const svg = $('.bn-svg', el), msg = $('.bn-msg', el), btn = $('[data-act=throw]', el);
      const lane = (y0, title) => {
        const g = S(svg, 'g', { class: 'bn-lane' });
        S(g, 'rect', { class: 'bg', x: 0, y: y0, width: 1060, height: 250, rx: 10 });
        S(g, 'text', { class: 'tt', x: 22, y: y0 + 38 }).textContent = title;
        const head = S(g, 'g', { class: 'bn-head' });
        S(head, 'circle', { cx: 70, cy: y0 + 150, r: 32 });
        S(head, 'path', { d: `M38 ${y0 + 250}C40 ${y0 + 200} 56 ${y0 + 186} 70 ${y0 + 186}S100 ${y0 + 200} 102 ${y0 + 250}` });
        const say = S(g, 'text', { class: 'say', x: 130, y: y0 + 90 });
        return { g, head, say, y0 };
      };
      c.A = lane(0, '택배 시스템 · 연산장치와 기억장치가 따로');
      c.B = lane(290, '뇌 · 기억하는 곳이 곧 생각하는 곳');
      // A: 연산장치와 메모리, 그 사이를 오가는 상자
      const A = c.A.y0;
      S(c.A.g, 'rect', { class: 'box', x: 300, y: A + 110, width: 150, height: 100, rx: 10 });
      S(c.A.g, 'text', { class: 'bx', x: 375, y: A + 168, 'text-anchor': 'middle' }).textContent = '연산';
      S(c.A.g, 'rect', { class: 'box m', x: 720, y: A + 110, width: 150, height: 100, rx: 10 });
      S(c.A.g, 'text', { class: 'bx', x: 795, y: A + 168, 'text-anchor': 'middle' }).textContent = '메모리';
      S(c.A.g, 'path', { class: 'road', d: `M450 ${A + 160}H720` });
      c.pk = S(c.A.g, 'rect', { class: 'bn-pk', x: 450, y: A + 150, width: 24, height: 20, rx: 3, opacity: 0 });
      c.trips = S(c.A.g, 'text', { class: 'trips', x: 585, y: A + 136, 'text-anchor': 'middle' });
      // B: 뉴런 그물(각자 기억 + 연산)
      const r = ALG.rng(9);
      c.nodes = Array.from({ length: 46 }, () => ({ x: 300 + r() * 600, y: 290 + 80 + r() * 150 }));
      c.nodes.forEach((n, i) => { const j = (i * 7 + 3) % c.nodes.length; S(c.B.g, 'path', { class: 'syn', d: `M${n.x} ${n.y}L${c.nodes[j].x} ${c.nodes[j].y}` }); });
      c.nEl = c.nodes.map((n) => S(c.B.g, 'circle', { class: 'nu', cx: n.x, cy: n.y, r: 7 }));
      c.balls = [c.A, c.B].map((L) => S(svg, 'circle', { class: 'bn-ball', cx: 1030, cy: L.y0 + 130, r: 18, opacity: 0 }));
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null;
        c.balls.forEach((b, i) => gsap.set(b, { attr: { cx: 1030, cy: (i ? 290 : 0) + 130 }, opacity: 0 }));
        gsap.set([c.A.head, c.B.head], { y: 0, x: 0, rotation: 0 }); c.A.say.textContent = ''; c.B.say.textContent = ''; c.trips.textContent = '';
        c.A.say.classList.remove('hit'); c.nEl.forEach((n) => n.classList.remove('on')); gsap.set(c.pk, { opacity: 0 }); btn.disabled = false;
        msg.innerHTML = '날아오는 공을 발견하면, 둘은 어떻게 반응할까요?';
      };
      btn.addEventListener('click', () => {
        c.reset(); btn.disabled = true; D.sfx('flip');
        const T = 2.6, tl = gsap.timeline({ onComplete() { btn.disabled = false; c.anim = null; } }); c.anim = tl;
        c.balls.forEach((b, i) => tl.set(b, { opacity: 1 }, 0).to(b, { attr: { cx: 20 }, duration: T, ease: 'none' }, 0).to(b, { opacity: 0, duration: 0.2 }, T).to(b, { attr: { cy: (i ? 290 : 0) + 150 }, duration: T, ease: 'sine.in' }, 0));
        // 뇌: 거의 동시에 수만 개 뉴런이 반응 → 위험하다 + 피해라
        tl.call(() => { c.nEl.forEach((n) => n.classList.add('on')); D.sfx('lamp'); }, null, 0.45)
          .call(() => { c.B.say.textContent = '위험해! → 피해!'; }, null, 0.7)
          .to(c.B.head, { y: 34, x: -14, rotation: -18, svgOrigin: '70 540', duration: 0.3, ease: 'power3.out' }, 0.75)
          .call(() => c.nEl.forEach((n) => n.classList.remove('on')), null, 1.3);
        // 택배 시스템: 0과 1로 바꾸고, 메모리를 여러 번 왕복한 뒤에야 판단
        const trips = 5, d = 0.42;
        tl.set(c.pk, { opacity: 1 }, 0.45);
        for (let k = 0; k < trips; k++) {
          tl.to(c.pk, { attr: { x: 696 }, duration: d / 2, ease: 'none' }, 0.45 + k * d).to(c.pk, { attr: { x: 450 }, duration: d / 2, ease: 'none' }, 0.45 + k * d + d / 2)
            .call(() => { c.trips.textContent = `왕복 ${k + 1}번째`; D.sfx('tick'); }, null, 0.45 + k * d);
        }
        tl.set(c.pk, { opacity: 0 }, 0.45 + trips * d)
          .call(() => { c.A.say.textContent = '쿵! 이제야 → 피해!'; c.A.say.classList.add('hit'); D.sfx('thud'); }, null, T - 0.05)
          .to(c.A.head, { x: -16, duration: 0.08, yoyo: true, repeat: 3 }, T - 0.05)
          .call(() => { msg.innerHTML = '뇌는 공의 궤적을 미적분으로 계산하지 않습니다. 기억과 연산이 <span class="hl">같은 물리적 공간</span>에서 일어나니, 판단과 명령이 거의 동시에 완성되죠.'; hlNow($('.bn-msg .hl', el)); }, null, T + 0.1);
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bn-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.bn-num p', el), { x: -40, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.4)
        .add(D.count($$('.bn-num b', el)[0], 0, 860, 1.2, (v) => Math.round(v) + '억'), 0.5)
        .add(D.count($$('.bn-num b', el)[1], 0, 100, 1.2, (v) => Math.round(v) + '조'), 0.65)
        .from($('.bn-num small', el), { opacity: 0, duration: 0.5 }, 1.2)
        .from($('.bn-ill', el), { y: 60, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.6)
        .from([c.A.g, c.B.g], { x: 60, opacity: 0, stagger: 0.15, duration: 0.6 }, 0.5)
        .from(c.nEl, { attr: { r: 0 }, stagger: 0.01, duration: 0.25, ease: 'back.out(3)' }, 1.0)
        .from($('.bn-ctl', el), { y: 20, opacity: 0, duration: 0.5 }, 1.2)
        .from($$('.bn-two p', el), { y: 20, opacity: 0, stagger: 0.15, duration: 0.5 }, 1.5)
        .from($('.bn-src', el), { opacity: 0, duration: 0.5 }, 1.7);
      hl(tl, $$('.bn-num .hl, .bn-two .hl', el), 1.8, { stagger: 0.3 });
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.anim) c.anim.kill(); c.anim = null; },
  });

  /* ═════════ 11 스파이킹 신경망 ═════════ */
  D.define('snn', {
    build(el, c) {
      const cv = $('.sn-box canvas', el), ctx = cv.getContext('2d'), th = $('.sn-th input', el), thO = $('.sn-th output', el);
      c.M = ALG.makeSNN(16, 9, 1000, 460);
      c.mode = 'snn'; c.theta = 1;
      c.flash = new Float32Array(c.M.N.length);
      c.setTh = (v) => { c.theta = v / 100; th.value = v; thO.textContent = c.theta.toFixed(2); };
      th.addEventListener('input', () => { c.setTh(+th.value); });
      el.addEventListener('click', (e) => { const b = e.target.closest('.st'); if (!b) return; c.mode = b.dataset.m; $$('.st', el).forEach((x) => x.classList.toggle('on', x === b)); D.sfx('flip'); });
      c.draw = (stim) => {
        const ink = D.color('ink'), red = D.color('red'), sky = D.color('sky'), card = D.color('card');
        ctx.clearRect(0, 0, 1000, 460);
        // 연결선
        ctx.strokeStyle = D.rgba('ink', 0.12); ctx.lineWidth = 2; ctx.beginPath();
        c.M.N.forEach((n) => n.nb.forEach((q) => { const m = c.M.N[q]; if (q > c.M.N.indexOf(n)) { ctx.moveTo(n.x, n.y); ctx.lineTo(m.x, m.y); } }));
        ctx.stroke();
        if (stim) { ctx.fillStyle = D.rgba('red', 0.08); ctx.beginPath(); ctx.arc(stim.x, stim.y, 90, 0, 7); ctx.fill(); }
        c.M.N.forEach((n, k) => {
          const f = c.flash[k], ann = c.mode === 'ann';
          const r = 13 + f * 9;
          ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 7);
          if (ann) { ctx.fillStyle = sky; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 2.5; ctx.stroke(); }
          else {
            ctx.fillStyle = f > 0.02 ? red : card; ctx.globalAlpha = f > 0.02 ? 0.35 + f * 0.65 : 1; ctx.fill(); ctx.globalAlpha = 1;
            ctx.strokeStyle = f > 0.02 ? red : D.rgba('ink', 0.35); ctx.lineWidth = 2.5; ctx.stroke();
            // 막전위(차오르는 정도)
            const v = Math.min(1, n.v / c.theta);
            if (v > 0.05 && f < 0.02) { ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.arc(n.x, n.y, 9, -Math.PI / 2, -Math.PI / 2 + v * Math.PI * 2); ctx.closePath(); ctx.fillStyle = D.rgba('red', 0.45); ctx.fill(); }
          }
        });
        if (c.mode === 'ann') {
          ctx.fillStyle = ink; ctx.font = '700 15px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
          c.M.N.forEach((n, k) => { if ((k + Math.floor(c.M.t * 8)) % 5 === 0) ctx.fillText('ON', n.x, n.y + 5); });
        }
      };
      c.reset = () => { c.M.reset(); c.flash.fill(0); c.stim = null; };
      c.reset(); c.draw(null);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sn-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sn-ill', el), { opacity: 0, y: 30, duration: 0.7 }, 0.3)
        .from($$('.st', el), { y: 30, opacity: 0, stagger: 0.1, duration: 0.45, clearProps: 'transform' }, 0.4)
        .from($('.sn-box', el), { opacity: 0, scale: 0.96, duration: 0.6 }, 0.5)
        .from($$('.sn-th, .sn-read', el), { x: 40, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.8)
        .from($('.sn-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.3)
        .from($$('.sn-foot, .sn-src', el), { opacity: 0, y: 14, stagger: 0.1, duration: 0.5 }, 1.4);
      hl(tl, $('.sn-foot .hl', el), 1.8);
      return [tl];
    },
    enter(el, c) { c.mode = 'snn'; $$('.st', el).forEach((x) => x.classList.toggle('on', x.dataset.m === 'snn')); c.setTh(100); c.reset(); },
    live(el, c) {
      const box = $('.sn-box', el), awB = $('.sn-awake b', el), aw = $('.sn-awake i', el), esB = $('.sn-es', el), uA = $('.sn-meter u.a', el), uS = $('.sn-meter u.s', el);
      let last = performance.now(), acc = 0, t = 0;
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; acc += dt;
        // 자극: 마우스가 캔버스 위에서 움직이면 그 자리, 가만히 있으면 저절로 떠도는 손길
        const bx = D.pointer.x - c.boxX, by = D.pointer.y - c.boxY, moving = now - D.pointer.moved < 160 && bx > 0 && bx < 1000 && by > 0 && by < 460;
        let stim = null;
        if (moving) { stim = { x: bx, y: by }; c.userT = now; }
        else if (now - (c.userT || 0) > 1800) stim = { x: 500 + Math.sin(t * 0.7) * 380, y: 230 + Math.sin(t * 1.13) * 150 };
        const I = (n) => (stim ? 14 * Math.exp(-((n.x - stim.x) ** 2 + (n.y - stim.y) ** 2) / (2 * 62 * 62)) : 0);
        while (acc >= 1 / 120) {
          acc -= 1 / 120;
          const fired = c.M.step(1 / 120, I, c.theta);
          fired.forEach((k) => { c.flash[k] = 1; });
          if (fired.length && Math.random() < 0.25) D.sfx('tick');
        }
        for (let k = 0; k < c.flash.length; k++) c.flash[k] = Math.max(0, c.flash[k] - dt * 3.2);
        c.draw(stim);
        const n = c.mode === 'ann' ? c.M.N.length : c.M.awake(1);
        awB.textContent = n; aw.textContent = '/ ' + c.M.N.length;
        const ratio = c.M.eAnn ? (c.M.eSnn / c.M.eAnn) * 100 : 0;
        esB.textContent = ratio < 10 ? ratio.toFixed(2) : ratio.toFixed(1);
        uA.style.transform = 'scaleX(1)'; uS.style.transform = `scaleX(${Math.min(1, ratio / 100)})`;
      };
      // 캔버스의 무대 좌표(한 번만 잰다)
      const b = $('.sn-box', el); c.boxX = b.offsetLeft + 3; c.boxY = b.offsetTop + 3;
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 12 뉴로모픽 칩 ═════════ */
  D.define('chips', {
    build(el, c) {
      const svg = $('.cp-svg', el), rB = $('.cp-ratio b', el), side = 560, X0 = 40, Y0 = 40;
      S(svg, 'rect', { class: 'cp-brain', x: X0, y: Y0, width: side, height: side, rx: 4 });
      c.bl = S(svg, 'text', { class: 'cp-bl', x: X0 + side - 30, y: Y0 + side - 66, 'text-anchor': 'end' });
      c.bl2 = S(svg, 'text', { class: 'cp-bl2', x: X0 + side - 30, y: Y0 + side - 28, 'text-anchor': 'end' });
      c.chip = S(svg, 'rect', { class: 'cp-chip', x: X0 + 30, y: Y0 + 30, width: 2, height: 2 });
      // 돋보기: 작은 칩 사각형을 40배로
      const lens = S(svg, 'g', { class: 'cp-lens' });
      S(lens, 'path', { class: 'lk', d: `M${X0 + 34} ${Y0 + 34}L${X0 + 150} ${Y0 + 120}` });
      S(lens, 'circle', { class: 'lc', cx: X0 + 210, cy: Y0 + 160, r: 80 });
      c.big = S(lens, 'rect', { class: 'cp-chip big', x: X0 + 200, y: Y0 + 150, width: 20, height: 20 });
      S(lens, 'text', { class: 'lt', x: X0 + 210, y: Y0 + 268, 'text-anchor': 'middle' }).textContent = '40배 확대';
      c.ct = S(lens, 'text', { class: 'lt2', x: X0 + 300, y: Y0 + 160 });
      c.chipK = 'tn'; c.what = 'n';
      c.draw = (anim = true) => {
        const ratio = ALG.ratio(c.chipK, c.what), s = side / Math.sqrt(ratio), d = anim ? 0.6 : 0;
        gsap.to(c.chip, { attr: { width: Math.max(0.6, s), height: Math.max(0.6, s) }, duration: d });
        const b = s * 40;
        gsap.to(c.big, { attr: { width: b, height: b, x: X0 + 210 - b / 2, y: Y0 + 160 - b / 2 }, duration: d, ease: 'back.out(2)' });
        rB.textContent = ALG.ko(ratio);
        c.bl.textContent = c.what === 'n' ? '뇌의 뉴런 약 860억 개' : '뇌의 시냅스 100조 개';
        c.bl2.textContent = '= 이 정사각형 전체의 넓이';
        const nm = c.chipK === 'tn' ? '트루노스' : '로이히 2';
        c.ct.textContent = `${nm}의 ${c.what === 'n' ? '뉴런' : '시냅스'}`;
      };
      el.addEventListener('click', (e) => {
        const a = e.target.closest('.cc'), w = e.target.closest('.cw');
        if (a) { c.chipK = a.dataset.c; $$('.cc', el).forEach((x) => x.classList.toggle('on', x === a)); }
        else if (w) { c.what = w.dataset.w; $$('.cw', el).forEach((x) => x.classList.toggle('on', x === w)); }
        else return;
        D.sfx('flip'); c.draw();
      });
      c.draw(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cp-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.cp-sub', el), { x: -30, opacity: 0, duration: 0.5 }, 0.4)
        .from($('.cp-mead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.6)
        .from($$('.cc, .cw', el), { y: 30, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform' }, 0.8)
        .from(svg, { opacity: 0, scale: 0.95, duration: 0.6 }, 0.5)
        .from(lens, { opacity: 0, duration: 0.5 }, 1.2)
        .from($('.cp-ratio', el), { y: 20, opacity: 0, duration: 0.5 }, 1.3)
        .from($('.cp-src', el), { opacity: 0, duration: 0.5 }, 1.5);
      hl(tl, $('.cp-sub .hl', el), 0.8);
      const s1 = D.tl();
      s1.from($('.cp-hl', el), { y: 20, opacity: 0, duration: 0.5 }, 0);
      tap(s1, $$('.cp-hard .note', el), 0.25, { stagger: 0.18, rotation: -4 });
      s1.from($('.cp-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.0);
      return [tl, s1];
    },
    enter(el, c) { c.chipK = 'tn'; c.what = 'n'; $$('.cc', el).forEach((x) => x.classList.toggle('on', x.dataset.c === 'tn')); $$('.cw', el).forEach((x) => x.classList.toggle('on', x.dataset.w === 'n')); c.draw(false); },
  });

  /* ═════════ 13 전기 먹는 하마 ═════════ */
  D.define('power', {
    build(el, c) {
      const svg = $('.pw-bars', el), nB = $('.pw-n b', el), fE = $('.pw-f', el), ie = $('.pw-ie svg', el);
      const base = 400, top = 40, sc = (v) => ((base - top) * v) / 1000;
      S(svg, 'path', { class: 'ax', d: `M40 ${top - 20}V${base}H500` });
      [0, 500, 1000].forEach((v) => { S(svg, 'path', { class: 'gr', d: `M40 ${base - sc(v)}H500` }); S(svg, 'text', { class: 'yt', x: 30, y: base - sc(v) + 7, 'text-anchor': 'end' }).textContent = v; });
      S(svg, 'text', { class: 'yl', x: 48, y: top - 2 }).textContent = 'TWh';
      c.b24 = S(svg, 'rect', { class: 'bar', x: 100, width: 140, y: base, height: 0 });
      c.b30 = S(svg, 'rect', { class: 'bar f', x: 300, width: 140, y: base, height: 0 });
      c.t24 = S(svg, 'text', { class: 'bv', x: 170, y: base - sc(415) - 14, 'text-anchor': 'middle' }); c.t24.textContent = '415';
      c.t30 = S(svg, 'text', { class: 'bv', x: 370, y: base - sc(945) - 14, 'text-anchor': 'middle' }); c.t30.textContent = '945';
      S(svg, 'text', { class: 'bx', x: 170, y: base + 34, 'text-anchor': 'middle' }).textContent = '2024';
      S(svg, 'text', { class: 'bx', x: 370, y: base + 34, 'text-anchor': 'middle' }).textContent = '2030 전망';
      c.sc = sc; c.base = base;
      // 아일랜드 도넛
      S(ie, 'circle', { class: 'dn-bg', cx: 110, cy: 110, r: 78 });
      c.dn = S(ie, 'circle', { class: 'dn', cx: 110, cy: 110, r: 78, pathLength: 100, transform: 'rotate(-90 110 110)' });
      c.dnT = S(ie, 'text', { class: 'dn-t', x: 110, y: 124, 'text-anchor': 'middle' });
      c.set = (y, anim = true) => {
        c.y = y; const tw = y === '2024' ? 415 : 945, d = anim ? 0.7 : 0;
        $$('.pt', el).forEach((x) => x.classList.toggle('on', x.dataset.y === y));
        gsap.to(c.b30, { opacity: y === '2030' ? 1 : 0.25, duration: d });
        const o = { v: c.cur || 0 }; c.cur = ALG.brains(tw);
        gsap.to(o, { v: c.cur, duration: d || 0.001, ease: 'power3.out', onUpdate() { nB.textContent = ALG.koBig(o.v); } });
        fE.textContent = `${tw} TWh ÷ (20 W × 8,760시간)`;
        const p = y === '2024' ? 21 : 32;
        gsap.to(c.dn, { strokeDasharray: `${p} 100`, duration: d });
        c.dnT.textContent = p + '%';
        $('.pw-it', el).innerHTML = y === '2024' ? '이미 국가 전체 전력의 <b class="mono">21%</b>를 데이터센터가 소비' : '<b class="mono">2026</b>년에는 <b class="mono">32%</b>까지 오를 것으로 예상';
        $('.pw-is', el).textContent = y === '2024' ? '2026년에는 32%까지 오를 것으로 예상' : '지금도 이미 21%를 데이터센터가 소비';
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.pt'); if (!b) return; D.sfx('flip'); c.set(b.dataset.y); });
      gsap.set(c.dn, { strokeDasharray: '0 100' });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pw-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pw-ill', el), { x: -80, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.3)
        .from($$('.pt', el), { y: 30, opacity: 0, stagger: 0.1, duration: 0.45, clearProps: 'transform' }, 0.5)
        .from(svg, { opacity: 0, duration: 0.4 }, 0.6)
        .to(c.b24, { attr: { y: base - sc(415), height: sc(415) }, duration: 0.9, ease: 'power3.out' }, 0.8)
        .to(c.b30, { attr: { y: base - sc(945), height: sc(945) }, duration: 1.1, ease: 'power3.out' }, 1.0)
        .from([c.t24, c.t30], { opacity: 0, stagger: 0.2, duration: 0.4 }, 1.4)
        .from($('.pw-calc', el), { x: 40, opacity: 0, duration: 0.5 }, 1.2)
        .from($('.pw-ie', el), { x: 40, opacity: 0, duration: 0.5 }, 1.4)
        .fromTo(c.dn, { strokeDasharray: '0 100' }, { strokeDasharray: '21 100', duration: 0.9 }, 1.6)
        .from($('.pw-bh', el), { opacity: 0, x: 20, duration: 0.5 }, 2.0);
      tap(tl, $('.pw-jp', el), 1.9, { rotation: -4 }); hl(tl, $('.pw-jp .hl', el), 2.3);
      return [tl];
    },
    enter(el, c) { c.cur = 0; c.set('2024', false); gsap.set(c.dn, { strokeDasharray: '21 100' }); },
  });

  /* ═════════ 14 현실적 해법과 종착지 ═════════ */
  const GOAL = [
    '연산하는 곳(GPU)과 기억하는 곳(메모리)이 떨어져 있어, 데이터를 실어 나르느라 <span class="hl">시간과 에너지를 낭비</span>합니다. 경주마가 좁은 골목길에 갇힌 셈이죠.',
    'HBM은 이 골목길을 고속도로로 넓히는 기술 — 데이터 고속도로를 뚫어 <span class="hl">당장의 AI 성능을 끌어올리는</span> 현실적인 해법입니다.',
    '뉴로모픽 컴퓨팅은 아예 골목길 자체를 없앱니다. 연산과 기억을 <span class="hl">같은 장소에서</span> 처리하는 근본적인 대안, 결국 도달해야 할 종착지입니다.',
  ];
  D.define('goal', {
    build(el, c) {
      const svg = $('.gl-svg', el), msg = $('.gl-msg', el);
      c.P = [0, 1, 2].map((k) => {
        const x0 = k * 580, g = S(svg, 'g', { class: 'gl-p' });
        S(g, 'rect', { class: 'fr', x: x0, y: 10, width: 520, height: 320, rx: 12 });
        return { g, x0, pk: [] };
      });
      // 칸 사이의 화살표
      [520, 1100].forEach((x) => S(svg, 'path', { class: 'gl-ar', d: `M${x + 10} 170H${x + 50}M${x + 38} 158L${x + 52} 170L${x + 38} 182` }));
      // ①② 연산 · 기억 상자와 길
      [0, 1].forEach((k) => {
        const P = c.P[k], x0 = P.x0, H = k ? 150 : 26;
        S(P.g, 'rect', { class: 'cpu', x: x0 + 22, y: 110, width: 110, height: 120, rx: 10 });
        S(P.g, 'text', { class: 'bt', x: x0 + 77, y: 178, 'text-anchor': 'middle' }).textContent = '연산';
        S(P.g, 'rect', { class: 'mem', x: x0 + 388, y: 110, width: 110, height: 120, rx: 10 });
        S(P.g, 'text', { class: 'bt', x: x0 + 443, y: 178, 'text-anchor': 'middle' }).textContent = '기억';
        S(P.g, 'path', { class: 'edge', d: `M${x0 + 132} ${170 - H / 2}H${x0 + 388}M${x0 + 132} ${170 + H / 2}H${x0 + 388}` });
        const n = k ? 24 : 9;
        for (let i = 0; i < n; i++) P.pk.push(S(P.g, 'rect', { class: 'gl-pk', width: k ? 18 : 20, height: k ? 10 : 14, rx: 2, x: -9999, y: 0 }));
      });
      // ③ 기억 + 연산이 한 몸인 뉴런 그물
      const P2 = c.P[2], r = ALG.rng(21); c.mn = [];
      for (let k = 0; k < 24; k++) c.mn.push({ x: P2.x0 + 60 + (k % 6) * 80 + (r() - 0.5) * 24, y: 70 + Math.floor(k / 6) * 64 + (r() - 0.5) * 18 });
      c.mn.forEach((n, k) => { const m = c.mn[k % 6 < 5 ? k + 1 : k], q = c.mn[k < 18 ? k + 6 : k]; S(P2.g, 'path', { class: 'syn', d: `M${n.x} ${n.y}L${m.x} ${m.y}M${n.x} ${n.y}L${q.x} ${q.y}` }); });
      c.mEl = c.mn.map((n) => { const g = S(P2.g, 'g', { class: 'gl-n' }); S(g, 'circle', { cx: n.x, cy: n.y, r: 16 }); S(g, 'path', { d: `M${n.x - 16} ${n.y}H${n.x + 16}` }); return g; });
      S(P2.g, 'text', { class: 'gl-ml', x: P2.x0 + 260, y: 318, 'text-anchor': 'middle' }).textContent = '뉴런 하나 = 기억(위) + 연산(아래)';
      [0, 1].forEach((k) => S(c.P[k].g, 'text', { class: 'gl-ml', x: c.P[k].x0 + 260, y: 318, 'text-anchor': 'middle' }).textContent = k ? '여러 차선으로 막힘 없이' : '한 줄로 늘어서 기다린다');
      c.set = (k) => {
        c.k = k;
        $$('.gt', el).forEach((x) => x.classList.toggle('on', +x.dataset.k === k));
        c.P.forEach((P, i) => P.g.classList.toggle('on', i === k));
        msg.innerHTML = GOAL[k]; hlNow($('.gl-msg .hl', el));
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.gt'); if (!b) return; D.sfx('flip'); c.set(+b.dataset.k); });
      svg.addEventListener('click', (e) => { const p = e.target.closest('.gl-p'); if (!p) return; D.sfx('flip'); c.set(c.P.findIndex((P) => P.g === p)); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.gt', el), { y: 40, opacity: 0, stagger: 0.15, duration: 0.5, clearProps: 'transform' }, 0.4)
        .from(c.P.map((P) => P.g), { y: 40, opacity: 0, stagger: 0.15, duration: 0.6 }, 0.5)
        .from($$('.gl-ar', svg), { opacity: 0, x: -20, stagger: 0.15, duration: 0.4 }, 1.0)
        .from(msg, { opacity: 0, y: 20, duration: 0.5 }, 1.1)
        .from($('.gl-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.4);
      return [tl];
    },
    enter(el, c) { c.set(0); },
    live(el, c) {
      let t = 0, last = performance.now();
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
        // ① 골목길: 한 줄로 다닥다닥 붙어 느릿느릿
        c.P[0].pk.forEach((p, i) => { p.setAttribute('x', c.P[0].x0 + 136 + ((i * 28 + t * 10) % 250)); p.setAttribute('y', 163); });
        // ② 고속도로: 8차선, 빠르게
        c.P[1].pk.forEach((p, i) => { const ln = i % 8, q = (t * 0.7 + Math.floor(i / 8) * 0.333 + ln * 0.11) % 1; p.setAttribute('x', c.P[1].x0 + 134 + q * 234); p.setAttribute('y', 170 - 70 + ln * 18 + 2); });
        // ③ 길이 없다: 뉴런이 제자리에서 반짝
        c.mEl.forEach((g, i) => g.classList.toggle('on', Math.sin(t * 2.6 + i * 2.3) > 0.9));
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.mEl.forEach((g) => g.classList.remove('on')); };
    },
  });

  /* ═════════ 15 엔비디아 ═════════ */
  D.define('nvidia', {
    build(el, c) {
      const svg = $('.nv-heart svg', el);
      // 혈관(HBM) — 심장(GPU) 양옆으로 흐른다
      c.v = [
        S(svg, 'path', { class: 'vs', d: 'M20 120C80 120 110 140 170 150' }),
        S(svg, 'path', { class: 'vs', d: 'M20 200C80 200 120 180 172 172' }),
        S(svg, 'path', { class: 'vs', d: 'M350 150C410 140 440 120 500 120' }),
        S(svg, 'path', { class: 'vs', d: 'M348 172C400 180 440 200 500 200' }),
      ];
      c.heart = S(svg, 'path', { class: 'ht', d: 'M260 270C200 226 150 190 150 136C150 100 178 76 210 76C232 76 250 88 260 106C270 88 288 76 310 76C342 76 370 100 370 136C370 190 320 226 260 270Z' });
      S(svg, 'text', { class: 'ht-t', x: 260, y: 168, 'text-anchor': 'middle' }).textContent = 'GPU';
      S(svg, 'text', { class: 'vs-t', x: 60, y: 104, 'text-anchor': 'middle' }).textContent = 'HBM';
      S(svg, 'text', { class: 'vs-t', x: 460, y: 104, 'text-anchor': 'middle' }).textContent = 'HBM';
      const tl = D.tl(); kick(tl, el);
      tl.from($('.nv-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.nv-por', el), { scale: 0.8, rotation: -5, opacity: 0, duration: 0.6, ease: 'back.out(2)' }, 0.3)
        .from($('.nv-diner', el), { y: 50, opacity: 0, duration: 0.8 }, 0.5)
        .from($$('.nv-c', el), { y: 40, opacity: 0, stagger: 0.18, duration: 0.5 }, 0.7)
        .from($('.nv-heart', el), { opacity: 0, y: 30, duration: 0.6 }, 1.5);
      hl(tl, $$('.nv-c .hl', el), 1.2, { stagger: 0.2 });
      return [tl];
    },
    live(el, c) {
      const beat = gsap.timeline({ repeat: -1 });
      beat.to(c.heart, { scale: 1.08, svgOrigin: '260 170', duration: 0.14, ease: 'power2.out' }).to(c.heart, { scale: 1, svgOrigin: '260 170', duration: 0.5, ease: 'power2.inOut' }).to({}, { duration: 0.3 });
      const flow = gsap.fromTo(c.v, { strokeDashoffset: 0 }, { strokeDashoffset: -44, duration: 0.9, ease: 'none', repeat: -1 });
      return () => { beat.kill(); flow.kill(); gsap.set(c.heart, { scale: 1, svgOrigin: '260 170' }); };
    },
  });

  /* ═════════ 16 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        'GPU는 이미 ‘수천 명의 초등학생’처럼 빠릅니다. 하지만 연산 0.1초를 0.01초로 줄여도 1.1초가 1.01초가 될 뿐 — 길이 막혀 있으면 속도만으로는 메모리 벽을 넘지 못합니다.',
        '지금 가장 현실적인 해법입니다. HBM이 데이터 고속도로를 뚫어 당장의 AI 성능을 끌어올리고 있죠. 그래도 메모리는 아직 GPU의 속도를 따라잡지 못했습니다.',
        '책이 말하는 ‘결국 도달해야 할 종착지’입니다. 전구 하나만큼의 에너지로 세상을 이해하는 날이 진정한 AI 시대의 완성이 아닐까요? 다만 소프트웨어 격차, 통신 오버헤드, 제조 수율이라는 숙제가 남았습니다.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 1.8 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; out.style.minHeight = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.en-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i - 1) * 5, opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      s1.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.6);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
