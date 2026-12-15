/* Evening lights: soft lanterns drifting behind Handhold. They gather to your touch, answer the check-in sliders
   and breathe with you. Kept slow and low on purpose: nothing flashes, nothing speeds up when you are stressed. */
(() => {
  const c = document.getElementById('lights'); if (!c) return;
  const x = c.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, quiet = c.hasAttribute('data-quiet');
  const css = getComputedStyle(document.documentElement), tone = (n) => css.getPropertyValue(n).trim();
  const orb = (color) => { // one soft light, drawn once and reused
    const s = document.createElement('canvas'); s.width = s.height = 128; const g = s.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, color); r.addColorStop(0.12, color); r.addColorStop(0.3, `color-mix(in oklab, ${color} 32%, transparent)`); r.addColorStop(1, 'transparent');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); return s;
  };
  const cool = orb(tone('--light-cool')), warm = orb(tone('--light-warm')), thread = tone('--light-cool');
  const want = { stress: 5, energy: 5, mood: 5 }, feel = { ...want };
  const hand = { x: 0, y: 0, on: 0, to: 0, last: -1e9 };
  const breath = { v: 0.5, from: 0.5, to: 0.5, t0: 0, ms: 1, guided: false };
  let W = 0, H = 0, all = [], raf = 0, last = 0, t = 0, seen = true;
  const rnd = (a, b) => a + Math.random() * (b - a), soft = (p) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, p))) / 2;

  function size() {
    const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
    if (w === W && Math.abs(h - H) < 180) return;   // the phone's address bar sliding away is not a real resize
    c.width = w * d; c.height = h * d; x.setTransform(d, 0, 0, d, 0, 0);
    if (Math.abs(w - W) > 40 || !all.length) all = Array.from({ length: Math.round(Math.min(120, 34 + w / 15) * (quiet ? 0.6 : 1)) }, () => { const z = Math.random() ** 1.6; return { hx: rnd(-0.03, 1.03), hy: rnd(0.02, 0.98), z, r: 7 + z * 44, p: rnd(0, 6.28), s: rnd(0.05, 0.13), x: 0, y: 0, vx: 0, vy: 0, w: Math.random() }; });
    W = w; H = h; for (const l of all) if (!l.x) { l.x = l.hx * W; l.y = l.hy * H; } draw(0);
  }
  function draw(dt) {
    x.clearRect(0, 0, W, H);
    for (const k in want) feel[k] += (want[k] - feel[k]) * Math.min(1, dt * 1.6);
    hand.on += (hand.to - hand.on) * Math.min(1, dt * 2.5);
    if (!breath.guided) breath.v = 0.5 + 0.5 * Math.sin(t * 0.45 - 1.57); else breath.v = breath.from + (breath.to - breath.from) * soft((performance.now() - breath.t0) / breath.ms);
    const close = 1 - feel.stress * 0.022 - (breath.guided ? breath.v * 0.3 : breath.v * 0.035);          // more stress, the lights come nearer
    const glow = (quiet ? 0.34 : 0.5) + feel.energy * 0.035 + (breath.guided ? breath.v * 0.3 : breath.v * 0.07), warmth = feel.mood / 10;
    const reach = Math.min(W, H) * 0.34, cx = W / 2, cy = H * (quiet ? 0.45 : 0.5);
    x.globalCompositeOperation = 'lighter';
    for (const l of all) {
      let gx = cx + (l.hx * W - cx) * close + Math.sin(t * l.s + l.p) * (14 + l.z * 26), gy = cy + (l.hy * H - cy) * close + Math.cos(t * l.s * 0.8 + l.p * 1.7) * (10 + l.z * 20);
      const dx = hand.x - gx, dy = hand.y - gy, d = Math.hypot(dx, dy); let held = 0;
      if (hand.on > 0.01 && d < reach * 1.5) { held = hand.on * (1 - d / (reach * 1.5)); const ring = 34 + l.p * 15; gx += (dx - (dx / (d || 1)) * ring) * held * 0.82; gy += (dy - (dy / (d || 1)) * ring) * held * 0.82; }
      l.vx += ((gx - l.x) * 3.2 - l.vx * 3) * dt; l.vy += ((gy - l.y) * 3.2 - l.vy * 3) * dt; l.x += l.vx * dt; l.y += l.vy * dt;
      const a = Math.min(1, (0.16 + l.z * 0.5) * glow * (0.86 + 0.14 * Math.sin(t * 0.5 + l.p)) + held * 0.28), r = l.r * (1 + held * 0.35 + breath.v * 0.08);
      if (held > 0.2) { x.globalAlpha = (held - 0.2) * 0.34; x.strokeStyle = thread; x.lineWidth = 1; x.beginPath(); x.moveTo(hand.x, hand.y); x.quadraticCurveTo((hand.x + l.x) / 2, (hand.y + l.y) / 2 + 14, l.x, l.y); x.stroke(); }
      const m = l.w < 0.25 + warmth * 0.7 ? warmth : 0;
      if (m < 1) { x.globalAlpha = a * (1 - m * 0.85); x.drawImage(cool, l.x - r, l.y - r, r * 2, r * 2); }
      if (m > 0) { x.globalAlpha = a * m; x.drawImage(warm, l.x - r, l.y - r, r * 2, r * 2); }
    }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  function frame(now) {
    raf = 0; if (quiet && now - last < 30) { raf = requestAnimationFrame(frame); return; }   // half speed inside the app, to spare the battery
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now; t += dt;
    if (now - hand.last > 2200) hand.to = 0;
    draw(dt); wake();
  }
  function wake() { if (!raf && seen && !document.hidden && !still) raf = requestAnimationFrame(frame); }
  const touch = (e) => { const b = c.getBoundingClientRect(); if (e.clientY > b.bottom) return; if (hand.on < 0.05) { hand.x = e.clientX - b.left; hand.y = e.clientY - b.top; } hand.x += (e.clientX - b.left - hand.x) * 0.5; hand.y += (e.clientY - b.top - hand.y) * 0.5; hand.to = 1; hand.last = performance.now(); };
  // a finger that turns out to be scrolling is cancelled by the browser before this fires
  let press = 0; const drop = () => clearTimeout(press);
  addEventListener('pointermove', touch, { passive: true }); addEventListener('pointercancel', () => { drop(); hand.to = 0; }); addEventListener('pointerdown', (e) => { drop(); if (e.pointerType === 'touch') press = setTimeout(() => touch(e), 130); else touch(e); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { hand.to = 0; });
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  new ResizeObserver(size).observe(c);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; wake(); }).observe(c);
  size(); wake();
  window.Lights = {
    set(v) { for (const k in want) if (v[k] != null) want[k] = +v[k]; if (still) { Object.assign(feel, want); draw(0); } },
    breathe(to, secs) { Object.assign(breath, { from: breath.v, to, t0: performance.now(), ms: secs * 1000, guided: true }); },
    rest() { breath.guided = false; },
  };
})();
