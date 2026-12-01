/* 7장 — 구글이 8명으로 세상을 바꾼 날 : 트랜스포머와 어텐션 */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.6 }, 0);
  const svg = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  /** 펜으로 긋기: 길이를 재 두고 dashoffset 으로 그린다(실선 전용) */
  const prep = (els) => els.forEach((p) => { const L = Math.ceil(p.getTotalLength()) + 2; p.style.strokeDasharray = `${L} ${L}`; p._len = L; });
  const draw = (els, vars = {}) => [els, { strokeDashoffset: (i, p) => p._len }, { strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut', ...vars }];
  /** 형광펜(.hl)을 왼쪽에서 오른쪽으로 칠한다 */
  const hl = (els, vars = {}) => [els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.65, ease: 'power2.inOut', ...vars }];
  const esc = (s) => s.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const LONG = ['내가', '어제', '극장에서', '봤던,', '꽤', '재미있었지만', '조금', '황당하기도', '한', '이상한', '그', '영화를', '동생도', '보았다고', '한다.'];

  /* ───────── 01 표지 ───────── */
  D.define('cover', {
    build(el) {
      const seal = $('.cv-seal path', el); prep([seal]);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.3, ease: 'power3.inOut' }, 0)
        .from($('.cv-print img', el), { scale: 1.16, duration: 2.4, ease: 'power2.out' }, 0)
        .add(D.typed($('.cv-title', el), { dur: 2.1 }), 0.5)
        .fromTo(...draw([seal], { duration: 0.9 }), 1.3)
        .from($('.cv-seal span', el), { scale: 0.4, opacity: 0, duration: 0.5, ease: 'back.out(2.5)' }, 1.8)
        .from($('.cv-sub', el), { y: 30, opacity: 0, duration: 0.6 }, 2.4)
        .fromTo(...hl($('.cv-sub .hl', el), { duration: 0.8 }), 2.85)
        .from($('.cv-note', el), { y: 50, opacity: 0, rotation: -6, duration: 0.6, ease: 'back.out(1.6)' }, 3.2);
      return [tl];
    },
    live(el) {
      const img = $('.cv-print img', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      const tick = () => { qx((D.pointer.x - 960) * -0.022); qy((D.pointer.y - 540) * -0.022); };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ───────── 02 두 개의 트랜스포머 ───────── */
  D.define('two', {
    build(el, c) {
      const chs = D.split($('.tw-word', el));
      const tabs = $$('.tw-tab', el), bar = $('.tw-hl', el), film = $('.tw-p.film', el), ai = $('.tw-p.ai', el);
      const robot = $('.tw-robot', el), plan = $('.tw-plan', el), planPaths = $$('.tw-plan path, .tw-plan rect', el);
      prep(planPaths);
      gsap.set([ai, plan], { autoAlpha: 0 });
      c.mode = null;
      c.set = (mode, anim = true) => {
        if (mode === c.mode) return;
        c.mode = mode;
        const toAI = mode === 'ai', tab = tabs[toAI ? 1 : 0];
        tabs.forEach((t) => t.classList.toggle('on', t === tab));
        if (c.sw) c.sw.kill();
        const t = gsap.timeline();
        t.to(bar, { x: tab.offsetLeft + 12, width: tab.offsetWidth - 24, duration: 0.45, ease: 'power3.inOut' }, 0)
          .fromTo(bar, { scaleX: 0.15, transformOrigin: '0 50%' }, { scaleX: 1, duration: 0.45, ease: 'power2.out' }, 0.1)
          .to(toAI ? film : ai, { autoAlpha: 0, y: -24, duration: 0.25 }, 0)
          .fromTo(toAI ? ai : film, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.45 }, 0.22)
          .fromTo(chs, { rotationX: 0 }, { rotationX: 360, duration: 0.75, stagger: 0.06, ease: 'power3.inOut' }, 0)
          .to(toAI ? robot : plan, { autoAlpha: 0, scale: 0.9, duration: 0.3 }, 0)
          .fromTo(toAI ? plan : robot, { autoAlpha: 0, scale: 0.92 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)' }, 0.25);
        if (toAI) t.fromTo(...draw(planPaths, { duration: 0.55, stagger: 0.06 }), 0.3).fromTo(...hl($('.tw-p.ai .hl', el)), 0.8);
        else t.fromTo($('.tw-hand', el), { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.5 }, 0.6);
        if (!anim) t.progress(1);
        c.sw = t;
        D.sfx('flip');
      };
      tabs.forEach((b) => b.addEventListener('click', () => c.set(b.dataset.v)));
      c.set('film', false);
      const tl = D.tl(); kick(tl, el);
      tl.from(chs, { yPercent: 110, opacity: 0, rotation: () => gsap.utils.random(-25, 25), stagger: 0.07, duration: 0.7, ease: 'back.out(1.7)' }, 0.1)
        .from($('.tw-art', el), { x: 220, opacity: 0, duration: 1, ease: 'power4.out' }, 0.3)
        .from($('.tw-switch', el), { y: 30, opacity: 0 }, 0.7)
        .from($('.tw-panels', el), { y: 30, opacity: 0 }, 0.9);
      return [tl, D.tl()];
    },
    enter(el, c, o) { c.mode = null; c.set(o.atEnd ? 'ai' : 'film', false); },
    step(n, c) { c.set(n === 1 ? 'ai' : 'film'); },
    leave(el, c) { if (c.sw) c.sw.progress(1); },
  });

  /* ───────── 03 자연어 처리 ───────── */
  D.define('nlp', {
    build(el) {
      const X = (y) => 120 + (y - 1940) * 19.5, g = $('.ticks', el);
      for (let y = 1940; y <= 2020; y += 10) {
        svg('line', { class: 'tk', x1: X(y), x2: X(y), y1: 50, y2: 70 }, g);
        const t = svg('text', { x: X(y), y: 100 }, g); t.textContent = y;
      }
      const ax = [$('.nl-axis .ax', el), $('.nl-axis .arw', el)]; prep(ax);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.nl-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($('.nl-def', el), { y: 30, opacity: 0 }, 0.4)
        .from($('.nl-ill', el), { y: 80, rotation: 4, opacity: 0, duration: 1.1, ease: 'power4.out' }, 0.2)
        .from($('.nl-quote', el), { y: 120, rotation: -6, opacity: 0, duration: 0.8, ease: 'back.out(1.3)' }, 0.7)
        .fromTo(...hl($('.nl-quote .hl', el)), 1.4)
        .fromTo(...draw(ax, { duration: 0.9, stagger: 0.7 }), 1.1)
        .from($$('.ticks > *', el), { opacity: 0, stagger: 0.03, duration: 0.3 }, 1.4)
        .from($('.p47', el), { scale: 0, transformOrigin: '50% 50%', duration: 0.4, ease: 'back.out(3)' }, 1.8)
        .from($('.nl-axis .lead', el), { scaleY: 0, transformOrigin: '50% 100%', duration: 0.5 }, 1.9);
      const s1 = D.tl()
        .from($('.p54', el), { scale: 0, transformOrigin: '50% 50%', duration: 0.4, ease: 'back.out(3)' }, 0)
        .from($('.nl-54', el), { x: -40, opacity: 0 }, 0.15);
      const eras = $$('.era', el);
      const s2 = D.tl()
        .from(eras, { opacity: 0, y: 20, stagger: 0.35, duration: 0.4 }, 0)
        .fromTo(eras, { '--s': 0 }, { '--s': 1, stagger: 0.35, duration: 0.6, ease: 'power2.inOut' }, 0.1)
        .from($('.p17', el), { scale: 0, transformOrigin: '50% 50%', duration: 0.5, ease: 'back.out(3)' }, 0.8)
        .from($('.nl-hand', el), { opacity: 0, scale: 0.7, rotation: -14, duration: 0.5, ease: 'back.out(2)' }, 1.1);
      return [tl, s1, s2];
    },
  });

  /* ───────── 04 규칙의 벽 — 어순이 고정됐다고 믿는 규칙 번역기(시연) ───────── */
  const RT = [
    { w: ['나는', '사과를', '먹었어'], slots: ['나는 → I', '사과를 → an apple', '먹었어 → ate'], en: 'I ate an apple.', ok: true },
    { w: ['사과를', '내가', '먹었어'], slots: ['사과를 → An apple', '내가 → me', '먹었어 → ate'], en: 'An apple ate me.', ok: false },
  ];
  D.define('rules', {
    build(el, c) {
      const chipsEl = $('.rt-chips', el), slotB = $$('.slot b', el), slots = $$('.slot', el), en = $('.rt-en', el), stamp = $('.rt-stamp', el), btns = $$('.rt-s', el);
      c.run = (i, anim = true) => {
        if (c.tw) c.tw.kill();
        const S = RT[i];
        btns.forEach((b, k) => b.classList.toggle('on', k === i));
        chipsEl.innerHTML = S.w.map((w) => `<span class="ck">${w}</span>`).join('');
        slots.forEach((s, k) => { slotB[k].textContent = S.slots[k].split(' → ')[0]; s.classList.remove('bad'); });
        stamp.textContent = ''; stamp.className = 'rt-stamp';
        const t = gsap.timeline();
        t.from($$('.ck', chipsEl), { y: -40, opacity: 0, rotation: () => gsap.utils.random(-8, 8), stagger: 0.1, duration: 0.45, ease: 'back.out(2)' }, 0)
          .from(slotB, { y: -70, opacity: 0, stagger: 0.18, duration: 0.45, ease: 'power3.out' }, 0.45)
          .call(() => { if (!S.ok) slots.slice(0, 2).forEach((s) => s.classList.add('bad')); }, null, 1.1)
          .add(D.typed(en, { text: S.en, dur: 0.8 }), 1.2)
          .call(() => { stamp.textContent = S.ok ? '맞는 번역' : '오역!'; stamp.classList.toggle('bad', !S.ok); D.sfx(S.ok ? 'tick' : 'thud'); }, null, 2.05)
          .fromTo(stamp, { scale: 2.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'power3.in' }, 2.05);
        if (!anim) t.progress(1);
        c.tw = t;
      };
      btns.forEach((b, k) => b.addEventListener('click', () => c.run(k)));
      c.run(0, false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rl-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($('.rt', el), { y: 160, rotation: -2, opacity: 0, duration: 0.9, ease: 'power4.out' }, 0.3);
      const s1 = D.tl();
      const wrongBar = $('.wrong i', el);
      const s2 = D.tl()
        .from($('.rl-card.c1', el), { x: 260, rotation: 10, opacity: 0, duration: 0.7, ease: 'back.out(1.3)' }, 0)
        .from(wrongBar, { scaleX: 0, duration: 0.4, ease: 'power2.inOut' }, 0.8)
        .from($('.fix', el), { opacity: 0, scale: 0.5, rotation: -20, duration: 0.45, ease: 'back.out(2.2)' }, 1.1);
      const s3 = D.tl()
        .from($('.rl-card.c2', el), { x: 260, rotation: -10, opacity: 0, duration: 0.7, ease: 'back.out(1.3)' }, 0)
        .fromTo(...hl($('.rl-card.c2 .hl', el)), 0.6)
        .from($('.rl-hand', el), { opacity: 0, scale: 0.6, rotation: -16, duration: 0.5, ease: 'back.out(2)' }, 0.9);
      return [tl, s1, s2, s3];
    },
    enter(el, c, o) { c.run(o.atEnd ? 1 : 0, false); },
    step(n, c, fwd) { if (n === 1 && fwd) c.run(1); if (n === 0 && !fwd) c.run(0); },
    leave(el, c) { if (c.tw) c.tw.progress(1); },
  });

  /* ───────── 05 긴 문장 ───────── */
  D.define('long', {
    build(el, c) {
      const sent = $('.ln-sent', el), q = $('.w.q', el), t1 = $('.w.t1', el), t2 = $('.w.t2', el);
      const P = (w) => ({ x: sent.offsetLeft + w.offsetLeft + w.offsetWidth / 2, y: sent.offsetTop + w.offsetTop, h: w.offsetHeight });
      const pq = P(q), p1 = P(t1), p2 = P(t2), yb = (p) => p.y + p.h * 0.86;
      const a1 = $('.ln-arcs .a1', el), a2 = $('.ln-arcs .a2', el);
      a2.setAttribute('d', `M${pq.x} ${yb(pq)}C${pq.x} ${yb(pq) + 90},${p2.x} ${yb(p2) + 90},${p2.x} ${yb(p2)}`);
      a1.setAttribute('d', `M${pq.x} ${yb(pq)}C${pq.x} ${yb(pq) + 170},${p1.x} ${yb(p1) + 170},${p1.x} ${yb(p1)}`);
      const qp = (p, dip) => ({ x: (pq.x + p.x) / 2 - 28, y: yb(pq) + dip * 0.75 + 2 });
      c.tg = [[t1, qp(p1, 170), a1], [t2, qp(p2, 90), a2]];
      const qm = $('.ln-q', el);
      gsap.set(qm, c.tg[1][1]);
      const input = $('.fb-form input', el), out = $('.fb-out', el), msg = $('.fb-msg', el), bar = $('.fb-bar i', el);
      c.resetFb = () => { input.value = ''; gsap.set(out, { autoAlpha: 0 }); msg.innerHTML = ''; };
      $('.fb-form', el).addEventListener('submit', (e) => {
        e.preventDefault();
        const v = input.value.trim(), lv = v.toLowerCase();
        if (!v) { input.focus(); return; }
        input.blur();
        gsap.set(out, { autoAlpha: 1 });
        gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'power2.inOut' });
        msg.innerHTML = lv === 'best'
          ? '<b>best</b>를 떠올렸다면, 88%의 확률분포에 포함되신 겁니다. <small>(Top-K 기준 · 책에 실린 예)</small>'
          : `‘${esc(v)}’도 말은 되죠. 책에 따르면 <b>best</b>가 빈칸에 맞는 단어라 생각했다면 88%의 확률분포에 포함됩니다. <small>(Top-K 기준)</small>`;
        gsap.from(msg, { opacity: 0, y: 14, duration: 0.4, delay: 0.5 });
        D.sfx('bell');
      });
      c.resetFb();
      const words = $$('.ln-sent .w', el);
      const tl = D.tl(); kick(tl, el);
      tl.from(words, { y: 26, opacity: 0, stagger: 0.06, duration: 0.45, ease: 'power3.out' }, 0.1)
        .from([a1, a2], { opacity: 0, duration: 0.5, stagger: 0.2 }, 1.2)
        .from(qm, { scale: 0, rotation: -40, duration: 0.5, ease: 'back.out(3)' }, 1.5)
        .from($('.ln-hand', el), { opacity: 0, x: -30, duration: 0.5 }, 1.7)
        .from($('.ln-side', el), { y: 120, rotation: 6, opacity: 0, duration: 0.7, ease: 'back.out(1.3)' }, 2.0);
      const s1 = D.tl().from($('.fb', el), { y: 80, opacity: 0, duration: 0.7 }, 0);
      return [tl, s1];
    },
    enter(el, c) { c.resetFb(); },
    live(el, c) {
      const qm = $('.ln-q', el); let k = 0;
      const flip = () => {
        k = 1 - k;
        c.tg.forEach(([w, , a], i) => { w.classList.toggle('pick', i === k); a.style.stroke = i === k ? Deck.color('red') : ''; });
        const p = c.tg[k][1];
        gsap.to(qm, { x: p.x, y: p.y, rotation: k ? 12 : -12, duration: 0.5, ease: 'back.out(1.8)' });
      };
      const id = setInterval(flip, 1100);
      return () => { clearInterval(id); c.tg.forEach(([w, , a]) => { w.classList.remove('pick'); a.style.stroke = ''; }); };
    },
    leave(el) { $('.fb-form input', el).blur(); },
  });

  /* ───────── 06 논문 제목 ───────── */
  D.define('paper', {
    build(el, c) {
      const W = {}; $$('.pw', el).forEach((w) => { W[w.dataset.w] = w; });
      const box = $('.pp-t', el), bar = $('.pp-hl', el), ko = $('.pp-ko', el), btn = $('.pp-flip .btn', el);
      const GAP = 28;
      const layout = (list) => {
        const ws = list.map((k) => W[k].offsetWidth), tot = ws.reduce((a, b) => a + b, 0) + GAP * (list.length - 1);
        let x = (box.clientWidth - tot) / 2; const pos = {};
        list.forEach((k, i) => { pos[k] = x; x += ws[i] + GAP; });
        return pos;
      };
      const SONG = ['All', 'You', 'Need', 'is', 'Love'], PAPER = ['Attention', 'is', 'All', 'You', 'Need'];
      const pa = layout(SONG), pb = layout(PAPER), MOV = ['is', 'All', 'You', 'Need'];
      SONG.forEach((k) => gsap.set(W[k], { x: pa[k] }));
      gsap.set(W.Attention, { x: pb.Attention });
      gsap.set(bar, { x: pb.Attention - 10, width: W.Attention.offsetWidth + 20 });
      const toPaper = (t, at) => {
        t.to(W.Love, { y: 170, rotation: 26, autoAlpha: 0, duration: 0.55, ease: 'power2.in' }, at);
        MOV.forEach((k, i) => t.to(W[k], { x: pb[k], duration: 0.8, ease: 'power3.inOut' }, at + 0.15 + i * 0.05));
        t.fromTo(W.Attention, { autoAlpha: 0, clipPath: 'inset(0% 100% 0% 0%)' }, { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, ease: 'power2.inOut' }, at + 0.6)
          .fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 0.6, ease: 'power2.inOut' }, at + 1.15)
          .fromTo(ko, { autoAlpha: 0, x: -20 }, { autoAlpha: 1, x: 0, duration: 0.5 }, at + 1.3);
        return t;
      };
      c.state = 'paper';
      c.flip = () => {
        if (c.tw) c.tw.progress(1);
        const t = gsap.timeline();
        if (c.state === 'paper') {
          t.to([W.Attention, ko], { autoAlpha: 0, duration: 0.3 }, 0).to(bar, { scaleX: 0, duration: 0.3 }, 0);
          MOV.forEach((k, i) => t.to(W[k], { x: pa[k], duration: 0.8, ease: 'power3.inOut' }, 0.15 + i * 0.05));
          t.fromTo(W.Love, { y: -90, rotation: 0, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: 'bounce.out' }, 0.7);
          c.state = 'song'; btn.textContent = '논문 제목으로';
        } else { toPaper(t, 0); c.state = 'paper'; btn.textContent = '원곡 제목으로'; }
        c.tw = t; D.sfx('flip');
      };
      btn.addEventListener('click', c.flip);
      const dots = $('.pp-eight svg', el);
      for (let i = 0; i < 8; i++) svg('circle', { cx: 26 + i * 52, cy: 28, r: 19, class: i % 3 === 1 ? 'o' : 'f' }, dots);
      const core = $$('.pp-core path', el); prep(core);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pp-sheet', el), { y: 140, rotation: 4, opacity: 0, duration: 0.9, ease: 'power4.out' }, 0.1)
        .from(SONG.map((k) => W[k]), { y: 40, opacity: 0, stagger: 0.1, duration: 0.45 }, 0.6)
        .from($('.pp-lines', el), { opacity: 0 }, 0.8);
      toPaper(tl, 1.9);
      tl.from($('.pp-beat', el), { opacity: 0, y: 20 }, 2.6)
        .from($$('.pp-eight circle', el), { scale: 0, transformOrigin: '50% 50%', stagger: 0.07, duration: 0.35, ease: 'back.out(3)' }, 2.8)
        .from($('.pp-eight p', el), { opacity: 0, x: -20 }, 3.3)
        .from($('.pp-flip', el), { opacity: 0 }, 3.4);
      const s1 = D.tl().fromTo(...draw(core, { duration: 0.5, stagger: 0.35 }), 0).from($('.pp-core p', el), { opacity: 0, x: 40 }, 0.4)
        .from($('.pp-core .big', el), { scale: 1.6, transformOrigin: '0% 80%', duration: 0.5, ease: 'back.out(2)' }, 0.5);
      return [tl, s1];
    },
    enter(el, c) { c.state = 'paper'; $('.pp-flip .btn', el).textContent = '원곡 제목으로'; if (c.tw) { c.tw.kill(); c.tw = null; } },
  });

  /* ───────── 07 차례차례 vs 한꺼번에 ───────── */
  const OD = [['나는', '밥을', '먹었다.'], LONG];
  D.define('order', {
    build(el, c) {
      const lanes = ['.seq', '.par'].map((s) => {
        const L = $(`.lane${s}`, el);
        return { el: L, w: $('.lane-w', L), svg: $('.lane-svg', L), n: $('.lane-n b', L) };
      });
      const msg = $('.od-msg', el), picks = $$('.od-s', el);
      c.si = 0;
      c.load = (si) => {
        if (c.tw) { c.tw.kill(); c.tw = null; }
        c.si = si; picks.forEach((b, k) => b.classList.toggle('on', k === si));
        lanes.forEach((L) => {
          L.w.innerHTML = OD[si].map((w) => `<span class="ow mkw">${w}</span>`).join('');
          L.w.classList.toggle('big', si === 0); L.svg.innerHTML = ''; L.n.textContent = '0';
        });
        msg.textContent = '▶ 읽기를 누르면 두 방식이 같은 문장을 동시에 읽기 시작합니다.';
      };
      const geo = (L) => $$('.ow', L.w).map((o) => ({ el: o, x: o.offsetLeft + o.offsetWidth / 2, top: L.w.offsetTop + o.offsetTop, b: L.w.offsetTop + o.offsetTop + o.offsetHeight }));
      c.go = () => {
        c.load(c.si);
        const words = OD[c.si], n = words.length, dt = n <= 3 ? 0.75 : 0.36;
        const [S, P] = lanes, gs = geo(S), gp = geo(P);
        const t = gsap.timeline();
        // 기존 방식: 한 낱말씩, 앞의 정보를 들고 다음으로
        gs.forEach((g, i) => {
          const at = 0.2 + i * dt;
          t.set(g.el, { '--a': 0.42 }, at).to(g.el, { '--s': 1, duration: Math.min(0.3, dt * 0.8), ease: 'power1.inOut' }, at)
            .call(() => { S.n.textContent = i + 1; g.el.classList.add('done'); D.sfx('tick'); }, null, at);
          if (i) {
            const a = gs[i - 1], y = a.b + 8;
            const p = svg('path', { class: 'relay', d: `M${a.x} ${y}Q${(a.x + g.x) / 2} ${y + 34} ${g.x} ${y}` }, S.svg);
            prep([p]);
            t.fromTo(...draw([p], { duration: dt * 0.7, ease: 'power1.inOut' }), at - dt * 0.7);
          }
        });
        // 트랜스포머: 전부 한꺼번에, 낱말끼리 서로 잇는다
        const pairs = [];
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
          const a = gp[i], b = gp[j], y = a.top - 6, h = Math.min(150, 26 + Math.abs(b.x - a.x) * 0.2);
          pairs.push(svg('path', { class: 'pair', d: `M${a.x} ${y}C${a.x} ${y - h},${b.x} ${y - h},${b.x} ${y}`, 'stroke-opacity': n > 3 ? 0.32 : 0.7 }, P.svg));
        }
        prep(pairs);
        t.set(gp.map((g) => g.el), { '--a': 0.42 }, 0.2)
          .to(gp.map((g) => g.el), { '--s': 1, duration: 0.35, ease: 'power1.inOut' }, 0.2)
          .fromTo(...draw(pairs, { duration: 0.6 }), 0.2)
          .call(() => { P.n.textContent = '1'; gp.forEach((g) => g.el.classList.add('done')); D.sfx('bell'); }, null, 0.2)
          .call(() => {
            msg.innerHTML = n <= 3
              ? `낱말 ${n}개 — 기존 방식은 <b>${n}차례</b>, 트랜스포머는 <b>한 번에</b>. 긴 문장으로 바꿔서 다시 읽어 보세요.`
              : `낱말 ${n}개 — 기존 방식은 <b>${n}차례</b>를 차례로 기다려야 했고, 문장이 길어질수록 느려졌습니다. 트랜스포머는 여전히 <b>한 번에</b>.`;
            D.sfx('bell');
          }, null, 0.2 + (n - 1) * dt + 0.35);
        c.tw = t;
      };
      picks.forEach((b, k) => b.addEventListener('click', () => c.load(k)));
      $('[data-act=go]', el).addEventListener('click', () => c.go());
      c.load(0);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.od-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($('.od-ctl', el), { x: 60, opacity: 0 }, 0.4)
        .from($$('.lane-h, .lane-n', el), { x: -40, opacity: 0, stagger: 0.12 }, 0.5)
        .from($$('.lane-w', el), { y: 30, opacity: 0, stagger: 0.2 }, 0.8)
        .from($('.od-foot', el), { opacity: 0 }, 1.2);
      return [tl, D.tl()];
    },
    enter(el, c) { c.load(0); },
    step(n, c, fwd) { if (n === 1 && fwd) c.go(); },
    leave(el, c) { if (c.tw) { c.tw.kill(); c.tw = null; } },
  });

  /* ───────── 08 셀프 어텐션 — 상무님 말씀에 형광펜 ───────── */
  const BOSS = [ // [말, 나를 꼭 집은 지시인가, 시연용 점수] — 모두 예시로 지어낸 말
    ['요즘 젊은 사람들은 말이야, 우리 때는 말이지…', 0, 0.08],
    ['점심들은 먹었나? 날이 왜 이렇게 덥지.', 0, 0.05],
    ['자네, 금요일까지 견적서 정리해서 나한테 보내 주게.', 1, 0.92],
    ['회의는 짧게 하는 게 좋아. 내가 늘 하는 말이지만…', 0, 0.1],
    ['그리고 자네는 다음 주 발표 자료를 세 쪽으로 줄여 오고.', 1, 0.86],
    ['아무튼 다들 힘내자고. 파이팅!', 0, 0.06],
  ];
  D.define('boss', {
    build(el, c) {
      const list = $('.bs-lines', el), msg = $('.bs-msg', el);
      list.innerHTML = BOSS.map(([t]) => `<li><span class="tx mkw">${t}</span><span class="sc"><i></i></span></li>`).join('');
      const lis = $$('li', list), txs = $$('.tx', list), U = BOSS.map(() => 0);
      const MSG0 = '꼭 기억해야 할 말을 <b>형광펜으로 칠해</b> 보세요. 줄 위를 끌면 칠해집니다.';
      c.timers = [];
      c.reset = () => {
        c.timers.forEach(clearTimeout); c.timers = []; if (c.tw) c.tw.kill();
        U.fill(0); c.kept = false;
        gsap.set(txs, { '--u': 0, '--s': 0 });
        lis.forEach((li) => li.classList.remove('fade')); list.classList.remove('scored');
        $$('.sc i', list).forEach((i) => { i.style.width = '0'; });
        msg.innerHTML = MSG0;
      };
      // 끌어서 칠하기: 줄마다 포인터가 지나간 만큼 칠하고, 손을 떼면 반 넘게 칠한 줄은 끝까지 칠한다
      let paint = false, erase = false;
      const stageX = (e) => D.toStage(e).x;
      const at = (e) => {
        const li = e.target.closest && e.target.closest('.bs-lines li'); if (!li || c.kept) return;
        const k = lis.indexOf(li), tx = txs[k], r = tx.getBoundingClientRect(), sr = $('#stage').getBoundingClientRect();
        const x0 = (r.left - sr.left) / D.scale, w = r.width / D.scale, f = D.clamp((stageX(e) - x0) / w, 0, 1);
        if (erase) { U[k] = 0; gsap.to(tx, { '--u': 0, duration: 0.15 }); } else if (f > U[k]) { U[k] = f; gsap.to(tx, { '--u': f, duration: 0.08 }); }
      };
      list.addEventListener('pointerdown', (e) => {
        const li = e.target.closest('li'); if (!li || c.kept) return;
        e.preventDefault(); paint = true; erase = U[lis.indexOf(li)] >= 0.5; at(e);
      });
      list.addEventListener('pointermove', (e) => { if (paint) at(e); });
      const end = () => {
        if (!paint) return; paint = false;
        U.forEach((u, k) => { const v = u > 0.3 ? 1 : 0; if (v !== u) { U[k] = v; gsap.to(txs[k], { '--u': v, duration: 0.25, ease: 'power2.out' }); } });
        D.sfx('tick');
      };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); list.addEventListener('pointerleave', end);

      c.keep = (auto) => {
        if (c.kept) return;
        if (auto && !U.some((u) => u)) BOSS.forEach(([, d], k) => { if (d) { U[k] = 1; gsap.to(txs[k], { '--u': 1, duration: 0.5, delay: k * 0.08 }); } });
        c.kept = true;
        const mine = U.map((u) => u >= 0.5), hit = BOSS.filter(([, d], k) => d && mine[k]).length, miss = BOSS.filter(([, d], k) => !d && mine[k]).length;
        list.classList.add('scored');
        $$('.sc i', list).forEach((i, k) => { c.timers.push(setTimeout(() => { i.style.width = BOSS[k][2] * 100 + '%'; }, 200 + k * 90)); });
        c.timers.push(setTimeout(() => lis.forEach((li, k) => li.classList.toggle('fade', !BOSS[k][1])), 1100));
        const t = gsap.timeline({ delay: 1.4 });
        BOSS.forEach(([, d], k) => { if (d) t.set(txs[k], { '--a': 0.45 }).to(txs[k], { '--s': 1, duration: 0.55, ease: 'power1.inOut' }, '>-0.1'); });
        c.tw = t;
        const tail = ' 잔소리는 흘려듣고 <b>나를 꼭 집은 지시</b>만 기억 — 주목할 만한 것끼리 연결하는 것이 트랜스포머의 핵심입니다. <small>(막대 점수는 시연용)</small>';
        msg.innerHTML = (!mine.some(Boolean) ? '칠한 줄이 없네요.' : hit === 2 && !miss ? '정확합니다!' : `칠한 줄 중 지시는 ${hit}줄, 잔소리는 ${miss}줄이었습니다.`) + tail;
        D.sfx('bell');
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b) return; if (b.dataset.act === 'keep') c.keep(false); else c.reset(); });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bs-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($('.bs-def', el), { y: 30, opacity: 0 }, 0.4)
        .fromTo(...hl($('.bs-def .hl', el)), 0.9)
        .from($('.bs-ill', el), { y: 120, opacity: 0, duration: 1, ease: 'power4.out' }, 0.3)
        .from($('.bs-pad', el), { x: 300, rotation: 4, opacity: 0, duration: 0.8, ease: 'power4.out' }, 0.4)
        .from(lis, { x: 40, opacity: 0, stagger: 0.08, duration: 0.4 }, 0.9);
      return [tl, D.tl()];
    },
    enter(el, c) { c.reset(); },
    step(n, c, fwd) { if (n === 1 && fwd) c.keep(true); if (n === 0 && !fwd) c.reset(); },
    leave(el, c) { c.timers.forEach(clearTimeout); c.timers = []; },
  });

  /* ───────── 09 어텐션 — 낱말을 누르면 기계가 형광펜을 친다 ─────────
     가중치는 시연용으로 지은 값이다. 행 = 누른 낱말, {열: 원점수}. 정규화할 때 모든 낱말에 0.01, 자기 자신에 0.05 를 더한다. */
  const AT = [
    { w: LONG, q0: 9, rows: {
      0: { 3: 0.5, 13: 0.12, 1: 0.08, 2: 0.08, 11: 0.08 }, 1: { 3: 0.55, 2: 0.15, 0: 0.1 }, 2: { 3: 0.5, 11: 0.2, 1: 0.08 },
      3: { 0: 0.3, 11: 0.3, 2: 0.14, 1: 0.12 }, 4: { 5: 0.75 }, 5: { 11: 0.38, 4: 0.22, 7: 0.16, 9: 0.06 }, 6: { 7: 0.72 },
      7: { 8: 0.3, 11: 0.26, 6: 0.18, 5: 0.1 }, 8: { 7: 0.5, 11: 0.22, 9: 0.1 }, 9: { 11: 0.62, 7: 0.08, 10: 0.08, 5: 0.05 },
      10: { 11: 0.72, 9: 0.08 }, 11: { 9: 0.28, 3: 0.18, 13: 0.16, 5: 0.1, 10: 0.08, 2: 0.06 }, 12: { 13: 0.56, 11: 0.14, 14: 0.1 },
      13: { 12: 0.38, 11: 0.3, 14: 0.14 }, 14: { 13: 0.52, 12: 0.14, 0: 0.06 } } },
    { w: ['나는', '밥을', '먹었다.'], q0: 2, rows: { 0: { 2: 0.55, 1: 0.2 }, 1: { 2: 0.6, 0: 0.15 }, 2: { 0: 0.4, 1: 0.42 } } },
    { w: ['사과를', '내가', '먹었어'], q0: 0, rows: { 0: { 2: 0.6, 1: 0.15 }, 1: { 2: 0.55, 0: 0.2 }, 2: { 1: 0.4, 0: 0.42 } } },
  ];
  const attnRow = (P, q) => {
    const n = P.w.length, v = Array(n).fill(0.01); v[q] += 0.05;
    const r = P.rows[q] || {}; for (const k in r) v[k] += r[k];
    const s = v.reduce((a, b) => a + b, 0); return v.map((x) => x / s);
  };
  D.attnRow = (pi, q) => attnRow(AT[pi], q);
  const bare = (w) => w.replace(/[.,]$/, '');

  D.define('attn', {
    build(el, c) {
      const stage = $('.at-stage', el), sent = $('.at-sent', el), arcs = $('.at-arcs', el), marker = $('.marker', el);
      const msg = $('.at-msg', el), cmp = $('.at-cmp', el), pBtns = $$('.at-p', el), mBtns = $$('.at-m', el);
      const mxGrid = $('.mx-grid', el), mxRow = $('.mx-row', el), hint = $('.at-hint', el);
      let cell = 18;
      /** 점수표: 모든 낱말 쌍의 점수를 한꺼번에 칠해 둔다(가로줄 = 누른 낱말) */
      const buildMx = (pi) => {
        const P = AT[pi], n = P.w.length; cell = Math.floor(270 / n);
        mxGrid.style.gridTemplateColumns = `repeat(${n}, ${cell}px)`;
        let h = '';
        for (let r = 0; r < n; r++) {
          const v = attnRow(P, r); let mx = 0; v.forEach((x, k) => { if (k !== r && x > mx) mx = x; });
          for (let k = 0; k < n; k++) {
            const a = k === r || v[k] < 0.04 ? 0 : 0.08 + 0.72 * Math.pow(v[k] / mx, 0.85);
            h += `<i data-r="${r}" class="${k === r ? 'd' : ''}" style="height:${cell}px;background-color:rgb(var(--red-rgb) / ${a.toFixed(3)})"></i>`;
          }
        }
        mxGrid.innerHTML = h;
        gsap.set(mxRow, { opacity: 0, height: cell + 8 });
        gsap.from($$('i', mxGrid), { scale: 0, duration: 0.3, ease: 'back.out(2)', stagger: { grid: [n, n], from: 'start', amount: 0.8 } });
      };
      mxGrid.addEventListener('click', (e) => {
        const i = e.target.closest('i'); if (!i) return;
        if (S.mode !== 'machine') c.mode('machine', true);
        c.select(+i.dataset.r);
      });
      const S = (c.S = { p: 0, q: -1, mode: 'machine', U: [] });
      let chips = [];
      const G = (k) => { const o = chips[k]; return { x: sent.offsetLeft + o.offsetLeft, y: sent.offsetTop + o.offsetTop, w: o.offsetWidth, h: o.offsetHeight }; };
      const clearMachine = () => { gsap.killTweensOf(chips); gsap.set(chips, { '--s': 0 }); arcs.innerHTML = ''; $$('.pct', sent).forEach((p) => p.classList.remove('on', 'top')); gsap.set(marker, { opacity: 0 }); };
      const clearMine = () => { S.U = chips.map(() => 0); gsap.set(chips, { '--u': 0 }); };
      c.preset = (pi) => {
        if (c.tw) c.tw.kill();
        S.p = pi; S.q = -1;
        pBtns.forEach((b, k) => b.classList.toggle('on', k === pi));
        sent.classList.toggle('big', pi > 0);
        sent.innerHTML = AT[pi].w.map((w, i) => `<button class="aw mkw" data-i="${i}">${w}<span class="pct"></span></button>`).join('');
        chips = $$('.aw', sent); arcs.innerHTML = '';
        buildMx(pi);
        if (pi === 0) {
          chips[9].classList.add('hint');
          const g = G(9);
          gsap.set(hint, { left: g.x + g.w / 2 - 150, top: g.y - 64, autoAlpha: 1 });
        } else gsap.set(hint, { autoAlpha: 0 });
        clearMine(); gsap.set(marker, { opacity: 0 });
        c.mode('machine', true);
      };
      c.mode = (m, quiet) => {
        S.mode = m; mBtns.forEach((b) => b.classList.toggle('on', b.dataset.m === m));
        stage.classList.toggle('me', m === 'me');
        gsap.set(cmp, { autoAlpha: m === 'me' ? 1 : 0 });
        if (m === 'me') {
          if (c.tw) c.tw.kill();
          if (S.q < 0) S.q = AT[S.p].q0;
          chips.forEach((o, k) => o.classList.toggle('q', k === S.q));
          clearMachine(); clearMine();
          msg.innerHTML = `‘<b>${bare(AT[S.p].w[S.q])}</b>’과 가장 관련 깊은 낱말은? 낱말 위를 끌어 <b>파란 형광펜</b>으로 직접 칠해 보세요.`;
        } else if (!quiet) {
          clearMine();
          if (S.q >= 0) c.select(S.q);
        } else {
          msg.innerHTML = S.p === 0 ? '아무 낱말이나 눌러 보세요. 처음이라면 ‘<b>이상한</b>’을 추천합니다.' : '아무 낱말이나 눌러 보세요.';
        }
      };
      /** 기계의 형광펜: 누른 낱말(q)이 다른 낱말을 주목하는 만큼, 펜이 차례로 칠한다 */
      c.select = (q, keepMine) => {
        if (c.tw) c.tw.kill();
        const P = AT[S.p], n = P.w.length, v = attnRow(P, q);
        S.q = q;
        chips.forEach((o, k) => { o.classList.toggle('q', k === q); o.classList.remove('hint'); });
        gsap.to(hint, { autoAlpha: 0, duration: 0.2 });
        if (!keepMine) clearMine();
        gsap.to(mxRow, { opacity: 1, y: q * cell - 4, duration: 0.35, ease: 'power3.out' });
        gsap.fromTo($$(`.mx-grid i[data-r="${q}"]`, el), { scaleY: 0.2 }, { scaleY: 1, duration: 0.4, stagger: 0.02, ease: 'back.out(2)' });
        gsap.killTweensOf(chips, '--s'); arcs.innerHTML = '';
        let mx = 0, top = -1;
        v.forEach((x, k) => { if (k !== q && x > mx) { mx = x; top = k; } });
        const tg = []; for (let k = 0; k < n; k++) if (k !== q && v[k] >= 0.04) tg.push(k);
        $$('.pct', sent).forEach((p, k) => { p.textContent = Math.round(v[k] * 100) + '%'; p.classList.remove('on', 'top'); });
        const gq = G(q), y0 = gq.y + 2, qx = gq.x + gq.w / 2;
        const paths = tg.map((k) => {
          const g = G(k), tx = g.x + g.w / 2, r = v[k] / mx, h = Math.min(240, 34 + Math.abs(tx - qx) * 0.3);
          const p = svg('path', { d: `M${qx} ${y0}C${qx} ${y0 - h},${tx} ${y0 - h},${tx} ${g.y + 2}`, 'stroke-width': 2 + 12 * r, 'stroke-opacity': 0.25 + 0.7 * r }, arcs);
          svg('circle', { cx: tx, cy: g.y + 2, r: 3 + 4 * r, 'fill-opacity': 0.3 + 0.7 * r }, arcs);
          return p;
        });
        prep(paths);
        const t = gsap.timeline();
        t.to(chips, { '--s': 0, duration: 0.16, ease: 'power1.in' }, 0)
          .set(marker, { x: qx, y: gq.y + gq.h * 0.6, rotation: -28, opacity: 1 }, 0.16)
          .fromTo(...draw(paths, { duration: 0.55, stagger: 0.04 }), 0.16)
          .fromTo($$('.at-arcs circle', el), { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.3, stagger: 0.04, ease: 'back.out(3)' }, 0.5);
        let at = 0.2;
        tg.forEach((k) => {
          const g = G(k), r = v[k] / mx, d = 0.1 + 0.28 * r, yy = g.y + g.h * 0.62;
          t.set(chips[k], { '--a': 0.1 + 0.62 * Math.pow(r, 0.85) }, at)
            .to(marker, { x: g.x - 2, y: yy, duration: 0.13, ease: 'power2.inOut' }, at)
            .to(chips[k], { '--s': 1, duration: d, ease: 'power1.inOut' }, at + 0.13)
            .to(marker, { x: g.x + g.w + 2, duration: d, ease: 'power1.inOut' }, at + 0.13)
            .call(() => D.sfx('tick'), null, at + 0.13);
          at += 0.13 + d + 0.03;
        });
        t.to(marker, { opacity: 0, y: '-=50', rotation: -10, duration: 0.3 }, at)
          .call(() => tg.forEach((k) => { if (v[k] >= 0.05) $$('.pct', sent)[k].classList.add('on'); if (k === top) $$('.pct', sent)[k].classList.add('top'); }), null, at);
        c.tw = t;
        const qw = bare(P.w[q]), tw = bare(P.w[top]), pct = Math.round(mx * 100);
        let extra = ' 다른 낱말도 눌러 보세요.';
        if (S.p === 0 && q === 9) extra = ' 책에서 말한 바로 그 연결 — 이상한 것은 ‘영화’입니다.';
        else if (S.p === 0 && q === 11) extra = ' ‘영화를’ 쪽에서도 ‘이상한’을 돌아봅니다.';
        else if (S.p === 2) extra = ' 어순이 바뀌어도, 자리보다 낱말끼리의 관계에 점수를 매깁니다.';
        if (!keepMine) msg.innerHTML = `‘<b>${qw}</b>’ → 가장 진한 형광펜: <span class="hl">${tw}</span> <b class="mono">${pct}%</b>.${extra}`;
        return { v, top, tg, mx };
      };
      // 누르기(기계 모드) · 끌어서 칠하기(내 모드)
      let paint = false, erase = false;
      const touch = (o) => {
        const k = chips.indexOf(o); if (k < 0 || k === S.q) return;
        const nv = erase ? 0 : 1; if (S.U[k] === nv) return;
        S.U[k] = nv; gsap.to(o, { '--u': nv, duration: 0.22, ease: 'power1.inOut' }); if (nv) D.sfx('tick');
      };
      sent.addEventListener('pointerdown', (e) => {
        const o = e.target.closest('.aw'); if (!o) return;
        if (S.mode === 'machine') { c.select(chips.indexOf(o)); return; }
        e.preventDefault(); paint = true; erase = S.U[chips.indexOf(o)] === 1; touch(o);
      });
      sent.addEventListener('pointermove', (e) => { if (!paint) return; const o = e.target.closest && e.target.closest('.aw'); if (o) touch(o); });
      const stop = () => { paint = false; };
      el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop);
      pBtns.forEach((b) => b.addEventListener('click', () => c.preset(+b.dataset.p)));
      mBtns.forEach((b) => b.addEventListener('click', () => { if (S.mode !== b.dataset.m) c.mode(b.dataset.m); }));
      cmp.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'clear') { clearMine(); clearMachine(); return; }
        const P = AT[S.p], mine = S.U.map((u, k) => (u ? k : -1)).filter((k) => k >= 0);
        if (!mine.length) { msg.innerHTML = `먼저 한 군데라도 칠해 보세요. ‘<b>${bare(P.w[S.q])}</b>’과 관련 깊다고 생각하는 낱말 위를 끌면 됩니다.`; return; }
        const R = c.select(S.q, true), strong = R.tg.filter((k) => R.v[k] / R.mx >= 0.45), both = mine.filter((k) => strong.includes(k));
        const tw = bare(P.w[R.top]);
        msg.innerHTML = both.length
          ? `겹쳤습니다! 당신도 기계도 <span class="hl">${both.map((k) => bare(P.w[k])).join(', ')}</span>에 형광펜을 쳤습니다. 기계가 가장 진하게 칠한 곳은 ‘${tw}’ <b class="mono">${Math.round(R.mx * 100)}%</b>.`
          : `엇갈렸습니다. 기계는 ‘<b>${tw}</b>’을 가장 진하게(<b class="mono">${Math.round(R.mx * 100)}%</b>) 칠했습니다. 파란색은 당신, 주황색은 기계의 형광펜입니다.`;
      });
      c.preset(0);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.at-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($$('.at-row', el), { x: 60, opacity: 0, stagger: 0.12 }, 0.4)
        .from(sent, { y: 40, opacity: 0, duration: 0.6 }, 0.6)
        .from($('.at-read', el), { opacity: 0, y: 20 }, 1.0)
        .from($('.at-mx', el), { x: 80, opacity: 0, duration: 0.6 }, 0.9)
        .from($('.at-hand', el), { opacity: 0, scale: 0.6, rotation: -14, duration: 0.5, ease: 'back.out(2)' }, 1.3)
        .from($('.at-foot', el), { opacity: 0 }, 1.4);
      return [tl, D.tl()];
    },
    enter(el, c) { c.preset(0); },
    step(n, c, fwd) { if (n === 1 && fwd) { if (c.S.mode !== 'machine') c.mode('machine', true); c.select(9); } },
    leave(el, c) { if (c.tw) c.tw.progress(1); },
  });

  /* ───────── 10 병렬 처리 — 요리사 수와 걸리는 차례(단순 계산) ───────── */
  const ITEMS = ['당근', '양파', '감자', '대파', '마늘', '버섯', '호박', '고추', '생선', '새우', '닭고기', '소고기', '토마토', '오이', '브로콜리', '두부'];
  const HAT = '<svg viewBox="0 0 36 40"><path d="M7 23C0 22 1 10 9 11C9 3 19 1 21 7C25 2 35 6 31 14C37 16 34 24 29 23V35H7Z"/><path d="M7 29H29"/></svg>';
  D.define('kitchen', {
    build(el, c) {
      const items = $('.kt-items', el), hats = $('.kt-hats', el), kb = $$('.kt-k button', el), mode = $('.kt-mode', el), num = $('.kt-time b', el), best = $('.kt-best', el);
      items.innerHTML = ITEMS.map((w) => `<span class="ki mkw">${w}</span>`).join('');
      const its = $$('.ki', items);
      c.rec = {};
      c.setK = (k) => {
        if (c.tw) { c.tw.kill(); c.tw = null; }
        c.k = k; kb.forEach((b) => b.classList.toggle('on', +b.dataset.k === k));
        hats.innerHTML = HAT.repeat(k);
        mode.textContent = k === 1 ? '가내 수공업' : k === 16 ? '호텔 뷔페 주방' : `요리사 ${k}명이 동시에`;
        gsap.set(its, { '--s': 0, '--a': 0.42 }); num.textContent = '0';
        gsap.from($$('svg', hats), { y: -20, opacity: 0, stagger: 0.03, duration: 0.3, ease: 'back.out(2)' });
      };
      c.go = () => {
        c.setK(c.k);
        const k = c.k, R = Math.ceil(ITEMS.length / k), dt = 0.42, hs = $$('svg', hats), t = gsap.timeline();
        for (let r = 0; r < R; r++) {
          const grp = its.slice(r * k, r * k + k);
          t.to(grp, { '--s': 1, duration: 0.3, ease: 'power1.inOut' }, 0.2 + r * dt)
            .fromTo(hs, { y: 0 }, { y: -7, duration: dt / 2, yoyo: true, repeat: 1, ease: 'power1.out' }, 0.2 + r * dt)
            .call(() => { num.textContent = r + 1; D.sfx('tick'); }, null, 0.2 + r * dt);
        }
        t.call(() => {
          c.rec[k] = R;
          best.innerHTML = Object.keys(c.rec).map(Number).sort((a, b) => a - b).map((x) => `${x}명 → ${c.rec[x]}차례`).join('<br>');
          D.sfx('bell');
        }, null, 0.2 + R * dt);
        c.tw = t;
      };
      kb.forEach((b) => b.addEventListener('click', () => c.setK(+b.dataset.k)));
      $('[data-act=go]', el).addEventListener('click', () => c.go());
      c.setK(1);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.kt-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($('.kt-print', el), { clipPath: 'inset(0% 0% 0% 100%)', duration: 1.1, ease: 'power3.inOut' }, 0.2)
        .from($('.kt-mom', el), { y: 60, opacity: 0, duration: 0.7 }, 0.6)
        .from($('.kt-dev', el), { y: 200, opacity: 0, duration: 0.8, ease: 'power4.out' }, 0.7)
        .from(its, { scale: 0.6, opacity: 0, stagger: 0.025, duration: 0.3, ease: 'back.out(2)' }, 1.1);
      const s1 = D.tl().from($('.kt-end', el), { y: 30, opacity: 0 }, 0).fromTo(...hl($('.kt-end .hl', el)), 0.4);
      return [tl, s1];
    },
    enter(el, c) { c.rec = {}; $('.kt-best', el).innerHTML = ''; c.setK(1); },
    leave(el, c) { if (c.tw) { c.tw.kill(); c.tw = null; } },
  });

  /* ───────── 11 그 뒤 ───────── */
  D.define('heirs', {
    build(el, c) {
      const gls = $$('.gl', el), ex = gls.map((g) => [$('span', g), $('small', g)]);
      c.open = gls.map(() => true);
      gls.forEach((g, i) => g.addEventListener('click', () => {
        c.open[i] = !c.open[i];
        gsap.to(ex[i], { autoAlpha: c.open[i] ? 1 : 0, y: c.open[i] ? 0 : -12, stagger: 0.06, duration: 0.3 });
        D.sfx('flip');
      }));
      const solid = $$('.tree .br:not(.dash)', el); prep(solid);
      const tl = D.tl(); kick(tl, el);
      tl.from($$('.gl b', el), { y: 160, opacity: 0, rotation: () => gsap.utils.random(-14, 14), stagger: 0.14, duration: 0.7, ease: 'back.out(1.6)' }, 0.1);
      ex.forEach((e, i) => tl.from(e, { autoAlpha: 0, y: -14, stagger: 0.1, duration: 0.4 }, 0.8 + i * 0.25));
      tl.fromTo(...hl($('.gl.t .hl', el), { duration: 0.7 }), 1.6)
        .from($('.gpt-cap', el), { y: 30, opacity: 0 }, 1.9);
      const T0 = 2.2;
      tl.from($('.nd.root', el), { scale: 0.4, opacity: 0, duration: 0.45, ease: 'back.out(2.2)' }, T0)
        .fromTo(...draw(solid.slice(0, 2), { duration: 0.5 }), T0 + 0.3)
        .from($$('.nd.bert, .nd.gptn', el), { y: -20, opacity: 0, stagger: 0.12, duration: 0.4, ease: 'back.out(2)' }, T0 + 0.7)
        .fromTo(...draw(solid.slice(2), { duration: 0.5 }), T0 + 1.0)
        .from($('.nd.era', el), { scale: 0.7, opacity: 0, duration: 0.45, ease: 'back.out(2)' }, T0 + 1.4)
        .from($$('.tree .br.dash', el), { opacity: 0, stagger: 0.25, duration: 0.4 }, T0 + 1.7)
        .from($$('.nd.side', el), { x: 40, opacity: 0, stagger: 0.25, duration: 0.4 }, T0 + 1.8)
        .from($('.tree-h', el), { opacity: 0, rotation: 14, duration: 0.5 }, T0 + 2.2);
      const s2 = D.tl()
        .from($('.th-old', el), { y: 30, opacity: 0 }, 0)
        .from($('.th-old i', el), { scaleX: 0, duration: 0.45, ease: 'power2.inOut' }, 0.7)
        .from($('.th-new', el), { y: 40, opacity: 0, duration: 0.6 }, 1.1)
        .fromTo(...hl($('.th-new .hl', el)), 1.6);
      return [tl, s2];
    },
    enter(el, c) {
      c.open = c.open.map(() => true);
      gsap.set($$('.gl span, .gl small', el), { clearProps: 'visibility,y' });
    },
  });

  /* ───────── 12 마지막 ───────── */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = {
        a: '문장 전체를 훑어보고 ‘영화’와 ‘이상한’ 사이에 형광펜을 치는 것. 주목할 만한 것끼리 연결하는 것이 트랜스포머의 핵심이었습니다.',
        p: '수십 명의 요리사가 동시에 일하는 주방처럼. 그 속도 덕분에 인터넷의 모든 글을 읽고 학습할 수 있게 됐습니다.',
      };
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[b.dataset.v], dur: 1.6 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.end-title', el), { y: 70, opacity: 0, duration: 0.9 }, 0.2)
        .from(vbs, { y: 220, rotation: (i) => (i ? 8 : -8), opacity: 0, stagger: 0.15, duration: 0.8, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.8);
      const s1 = D.tl()
        .from($$('.recap .note', el), { y: 560, rotation: () => gsap.utils.random(-12, 12), stagger: 0.14, duration: 0.8, ease: 'back.out(1.1)' }, 0)
        .from($('.next-note', el), { x: 1900, duration: 0.9, ease: 'power4.out' }, 0.6);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
