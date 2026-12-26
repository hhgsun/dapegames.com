// Vinçle kule kurma oyunu. Konumlar: x tuval ortasına, y zemine göre (yukarı pozitif).
(() => {
  const canvas = document.getElementById('kule');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const status = document.getElementById('durum');
  const ball = document.getElementById('top');
  const INK = '#16324f', SUN = '#ffc93c', PAPER = '#fffaf0', BALL = '#ff5a3c';
  const COLORS = [INK, BALL, PAPER];
  const BASE = 3, JIB = 34, CABLE = 58;

  let w = 0, h = 0, H = 44, W0 = 180;
  let tower = [], debris = [], held = null, cam = 0, phase = 0, wait = 0, last = 0;
  // Azaltılmış hareket tercihinde vinç ilk dokunuşa kadar durur.
  let moving = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let best = 0;
  try { best = Number(localStorage.getItem('kule-rekor')) || 0; } catch {}

  const color = i => COLORS[i % COLORS.length];
  const heldY = () => h - JIB - CABLE - H + cam;
  const showScore = () => {
    status.textContent = `${tower.length} kat` + (best > BASE ? `, rekor ${best}` : '');
  };

  function hang() {
    held = { x: 0, y: 0, w: tower[tower.length - 1].w, c: color(tower.length), v: 0, falling: false };
  }
  function reset() {
    tower = Array.from({ length: BASE }, (_, i) => ({ x: 0, w: W0, c: color(i) }));
    hang();
  }
  function resize() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    if (!r.width || !r.height) return;
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const oldW = W0;
    H = h < 480 ? 36 : 52;
    W0 = Math.min(230, w * .42);
    const k = W0 / oldW;
    for (const b of [...tower, ...debris, ...(held ? [held] : [])]) { b.x *= k; b.w *= k; }
    if (!tower.length) { reset(); showScore(); }
    draw();
  }

  function drop() {
    if (!moving) { moving = true; return; }
    if (held && !held.falling) held.falling = true;
  }
  const scrap = (b, y, vx) => debris.push({ x: b.x, w: b.w, c: b.c, y, vx, vy: 60, a: 0, va: vx / 90 });

  function land() {
    const top = tower[tower.length - 1];
    let dx = held.x - top.x;
    if (Math.abs(dx) < 6) dx = 0; // az kayma tam isabet sayılır
    const overlap = top.w - Math.abs(dx);
    if (overlap < 8) {
      const n = tower.length;
      scrap(held, held.y, Math.sign(dx) * 90);
      tower.forEach((b, i) => scrap(b, i * H, (Math.random() - .5) * 260));
      tower = []; held = null; wait = 1.3;
      status.textContent = `Kule ${n} katta yıkıldı. Yenisi geliyor.`;
      return;
    }
    if (dx) {
      const side = Math.sign(dx), cut = Math.abs(dx);
      scrap({ x: top.x + side * (top.w / 2 + cut / 2), w: cut, c: held.c }, held.y, side * 80);
    }
    tower.push({ x: top.x + dx / 2, w: overlap, c: held.c });
    if (tower.length > best) {
      best = tower.length;
      try { localStorage.setItem('kule-rekor', best); } catch {}
    }
    showScore();
    ball.classList.remove('hop'); void ball.offsetWidth; ball.classList.add('hop');
    hang();
  }

  function update(dt) {
    if (wait > 0 && (wait -= dt) <= 0) { reset(); showScore(); }
    if (moving) phase += dt * Math.min(1.5 + (tower.length - BASE) * .06, 3);
    const target = Math.max(0, tower.length * H - h * .42);
    cam += (target - cam) * Math.min(1, dt * 5);
    if (held) {
      if (held.falling) {
        held.v += 2600 * dt; held.y -= held.v * dt;
        if (held.y <= tower.length * H) { held.y = tower.length * H; land(); }
      } else {
        held.x = Math.sin(phase) * Math.max(0, w / 2 - W0 / 2 - 34);
        held.y = heldY();
      }
    }
    for (const d of debris) { d.vy -= 1500 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.va * dt; }
    debris = debris.filter(d => d.y > cam - 300);
  }

  function floor(b, y, a = 0) {
    ctx.save();
    ctx.translate(w / 2 + b.x, h - (y - cam) - H / 2);
    ctx.rotate(a);
    ctx.fillStyle = b.c;
    ctx.fillRect(-b.w / 2, -H / 2, b.w, H + .5);
    // Pencereler
    const s = H * .36, step = s * 1.9, n = Math.floor((b.w - s * .6) / step);
    ctx.fillStyle = b.c === PAPER ? INK : b.c === INK ? SUN : PAPER;
    for (let i = 0; i < n; i++) ctx.fillRect((i - (n - 1) / 2) * step - s / 2, -s / 2, s, s);
    ctx.restore();
  }

  function crane() {
    const mast = w - 26, d = 16;
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.rect(8, JIB - d, w - 18, d);
    for (let x = mast, up = false; x - d > 8; x -= d, up = !up) {
      ctx.moveTo(x, up ? JIB - d : JIB); ctx.lineTo(x - d, up ? JIB : JIB - d);
    }
    ctx.moveTo(mast, JIB); ctx.lineTo(mast, h);
    ctx.moveTo(mast + d, JIB); ctx.lineTo(mast + d, h);
    const off = cam % (d * 2);
    for (let y = JIB - d * 2 + off, r = false; y < h; y += d, r = !r) {
      if (y < JIB) continue;
      ctx.moveTo(mast + (r ? d : 0), y); ctx.lineTo(mast + (r ? 0 : d), y + d);
    }
    ctx.stroke();

    const x = w / 2 + Math.sin(phase) * Math.max(0, w / 2 - W0 / 2 - 34);
    const loaded = held && !held.falling;
    const hook = JIB + CABLE - 22;
    ctx.fillStyle = INK;
    ctx.fillRect(x - 15, JIB, 30, 9);
    ctx.beginPath();
    ctx.moveTo(x, JIB); ctx.lineTo(x, hook);
    if (loaded) {
      const e = held.w * .36;
      ctx.moveTo(x - e, JIB + CABLE); ctx.lineTo(x, hook); ctx.lineTo(x + e, JIB + CABLE);
    }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x, hook, 6, 0, Math.PI * 2); ctx.fill();
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    crane();
    tower.forEach((b, i) => { if ((i + 1) * H > cam) floor(b, i * H); });
    if (held) floor(held, held.falling ? held.y : heldY());
    for (const d of debris) floor(d, d.y, d.a);
  }

  function frame(t) {
    update(Math.min((t - last) / 1000, .033));
    last = t;
    draw();
    requestAnimationFrame(frame);
  }

  document.getElementById('kontrol').hidden = false;
  document.getElementById('birak').addEventListener('click', drop);
  canvas.addEventListener('pointerdown', e => { if (e.button === 0) drop(); });
  addEventListener('keydown', e => {
    if (e.code !== 'Space' || e.target.closest?.('button')) return;
    e.preventDefault();
    if (!e.repeat) drop();
  });
  new ResizeObserver(resize).observe(canvas);
  resize();
  requestAnimationFrame(t => { last = t; frame(t); });
})();
