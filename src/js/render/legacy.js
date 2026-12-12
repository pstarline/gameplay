// First-person vector renderer from the prototype, behind the renderer
// contract in schema.js: createRenderer(canvas) -> { resize(w,h,dpr), draw(view) }.

const rnd = (a, b) => a + Math.random() * (b - a);
const qp = (a, b, c, u) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * c;

// Map schema sprite bodies onto the four prototype silhouettes.
const SHAPE = {
  long: 'bill', shark: 'bill',
  octopus: 'octo', squid: 'octo', jelly: 'octo',
  round: 'round', puffer: 'round', crab: 'round', turtle: 'round', angler: 'round',
};
const SIZE = { s: 0.9, m: 1, l: 1.1, xl: 1.2 };

function look(fish) {
  const sp = (fish && fish.sprite) || {};
  return {
    shape: SHAPE[sp.body] || 'slim',
    col: (sp.palette && sp.palette.base) || '#a9cfe0',
    k: SIZE[sp.size] || 1,
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0;
  const parts = [];
  let reelA = 0;

  const splash = (x, y, n, p) => {
    for (let i = 0; i < n; i++) parts.push({ x, y, vx: rnd(-1, 1) * 70 * p, vy: -rnd(50, 130) * p, life: rnd(0.4, 0.8), r: rnd(1.5, 3.5) * p });
  };

  function sky(t, hY) {
    const g = ctx.createLinearGradient(0, 0, 0, hY);
    g.addColorStop(0, '#1b3550'); g.addColorStop(0.7, '#d9876d'); g.addColorStop(1, '#f6b98a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, hY + 1);
    const sx = W * 0.3, sr = Math.min(W, H) * 0.07;
    ctx.fillStyle = '#ffe0a8'; ctx.beginPath(); ctx.arc(sx, hY, sr, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffffff22';
    for (let i = 0; i < 3; i++) {
      const cx = ((i * 0.37 + t * 0.004) % 1.2 - 0.1) * W, cy = hY * (0.3 + i * 0.17);
      ctx.beginPath(); ctx.ellipse(cx, cy, W * 0.14, 7, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#4a3a55'; ctx.beginPath(); ctx.moveTo(W * 0.6, hY); ctx.quadraticCurveTo(W * 0.7, hY - 24, W * 0.79, hY - 9);
    ctx.quadraticCurveTo(W * 0.86, hY - 17, W * 0.96, hY); ctx.fill();
    return sx;
  }

  function sea(t, hY, sx, zone) {
    const z = Math.max(0, Math.min(1, ((zone || 1) - 1) / 9));
    const g = ctx.createLinearGradient(0, hY, 0, H);
    g.addColorStop(0, '#e7a383'); g.addColorStop(0.1, '#3f8a92');
    g.addColorStop(0.6, `hsl(192,${62 - z * 20}%,${24 - z * 8}%)`); g.addColorStop(1, '#04161f');
    ctx.fillStyle = g; ctx.fillRect(0, hY, W, H - hY);
    for (let i = 0; i < 40; i++) {
      const p = ((i / 40) + t * 0.03) % 1, y = hY + p * p * (H - hY), w = (4 + p * 30) * (0.6 + 0.4 * Math.sin(t * 3 + i * 7));
      ctx.fillStyle = `rgba(255,220,170,${0.45 * (1 - p)})`; ctx.fillRect(sx - w / 2 + Math.sin(i * 13.7 + t) * p * 30, y, w, 1 + p * 2);
    }
    ctx.strokeStyle = '#ffffff1c'; ctx.lineWidth = 1;
    for (let i = 0; i < 18; i++) {
      const p = ((i / 18) + t * 0.02) % 1, y = hY + p * p * (H - hY); ctx.beginPath();
      for (let x = 0; x <= W; x += 12) ctx.lineTo(x, y + Math.sin(x * (0.04 - p * 0.03) + t * 1.5 + i) * (1 + p * 4));
      ctx.stroke();
    }
  }

  function drawFish(L, x, y, dir, t, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * dir, s);
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 2 / s;
    let mouth = [-26, 0], eye = [-16, -3];
    if (L.shape === 'slim') {
      ctx.beginPath(); ctx.ellipse(0, 0, 26, 9, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(38, -10 + Math.sin(t * 12) * 3); ctx.lineTo(38, 10 + Math.sin(t * 12) * 3); ctx.fill();
    } else if (L.shape === 'round') {
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * 6.28; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
        ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(28, -8); ctx.lineTo(28, 8); ctx.fill();
      mouth = [-18, 2]; eye = [-9, -5];
    } else if (L.shape === 'octo') {
      ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const ox = -12 + i * 5; ctx.beginPath(); ctx.moveTo(ox, 8);
        ctx.quadraticCurveTo(ox + Math.sin(t * 4 + i) * 10, 26, ox + Math.sin(t * 3 + i) * 6, 40); ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(0, -4, 16, 19, 0, 0, 7); ctx.fill(); mouth = [-10, -18]; eye = [-6, -8];
    } else {
      ctx.beginPath(); ctx.ellipse(0, 0, 40, 12, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-38, -2); ctx.lineTo(-64, 0); ctx.lineTo(-38, 3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-14, -10); ctx.lineTo(4, -30); ctx.lineTo(14, -10); ctx.fill();
      ctx.beginPath(); ctx.moveTo(36, 0); ctx.lineTo(54, -16 + Math.sin(t * 10) * 3); ctx.lineTo(46, 0); ctx.lineTo(54, 16 + Math.sin(t * 10) * 3); ctx.fill();
      mouth = [-62, 0]; eye = [-28, -3];
    }
    if (col === L.col) {
      ctx.fillStyle = '#ffffff40'; ctx.beginPath(); ctx.ellipse(-4, -4, L.shape === 'bill' ? 24 : 10, 3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(eye[0], eye[1], 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#021'; ctx.beginPath(); ctx.arc(eye[0] - 1, eye[1], 1.5, 0, 7); ctx.fill();
    }
    ctx.restore();
    return { x: x + mouth[0] * s * dir, y: y + mouth[1] * s };
  }

  function gunwale() {
    const y = H * 0.9;
    const g = ctx.createLinearGradient(0, y - 12, 0, H); g.addColorStop(0, '#6b4129'); g.addColorStop(1, '#2a160d');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, y); ctx.quadraticCurveTo(W / 2, y - 16, W, y); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ctx.strokeStyle = '#e0a87a88'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, y); ctx.quadraticCurveTo(W / 2, y - 16, W, y); ctx.stroke();
  }

  function rod(v, tip, s) {
    const bx = W * 0.9, by = H + 30, cx = W * 0.8 - (v.T / 100) * W * 0.08, cy = (H + tip.y) / 2 + (v.T / 100) * H * 0.08;
    let px = bx, py = by; ctx.lineCap = 'round';
    for (let i = 1; i <= 14; i++) {
      const u = i / 14, x = qp(bx, cx, tip.x, u), y = qp(by, cy, tip.y, u);
      ctx.strokeStyle = '#1a1f24'; ctx.lineWidth = (9 - 7 * u) * s; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = '#ffffff30'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(px - 2, py); ctx.lineTo(x - 2, y); ctx.stroke(); px = x; py = y;
    }
    const rx = qp(bx, cx, tip.x, 0.2) - 16 * s, ry = qp(by, cy, tip.y, 0.2);
    if (v.mode === 'fight') reelA += v.dt * (v.hold ? 14 : -3);
    ctx.fillStyle = '#2b3a40'; ctx.beginPath(); ctx.arc(rx, ry, 22 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = '#9fb3b8'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.arc(rx, ry, 18 * s, 0, 7); ctx.stroke();
    const hx = rx + Math.cos(reelA) * 26 * s, hy = ry + Math.sin(reelA) * 26 * s;
    ctx.strokeStyle = '#cfd8da'; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = '#3a2a22'; ctx.beginPath(); ctx.ellipse(hx, hy, 11 * s, 9 * s, reelA, 0, 7); ctx.fill();
    const gx = qp(bx, cx, tip.x, 0.08), gy = qp(by, cy, tip.y, 0.08);
    ctx.fillStyle = '#3a2a22'; ctx.beginPath(); ctx.ellipse(gx, gy, 20 * s, 14 * s, -0.9, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff18'; ctx.beginPath(); ctx.ellipse(gx - 4 * s, gy - 4 * s, 10 * s, 5 * s, -0.9, 0, 7); ctx.fill();
  }

  return {
    resize(w, h, dpr) {
      W = w; H = h;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    },
    draw(v) {
      if (!W || !H) return;
      const t = v.t, dt = v.dt || 0, hY = H * 0.36, nearY = H * 0.84, fight = v.mode === 'fight';
      const sx = sky(t, hY); sea(t, hY, sx, v.zone);
      const S = Math.max(0.8, Math.min(1.5, W / 360));
      const tip0 = { x: W * 0.6, y: hY - H * 0.1 };
      let m = { x: W * 0.5, y: nearY };
      if (v.fish) {
        const L = look(v.fish);
        const zr = 3 / (Math.max(0, v.D) + 3), s = (0.3 + 1.5 * zr) * S * (L.shape === 'bill' ? 1.1 : 1) * L.k;
        const fy = hY + (nearY - hY) * zr;
        const wx = Math.sin(t * 0.8) * 0.55 + (fight && v.fs === 'dash' ? Math.sin(t * 2.2) * 0.4 : 0);
        const fx = W * 0.5 + wx * W * (0.18 + 0.32 * zr) + (fight && v.fs === 'tell' ? Math.sin(t * 60) * 2 : 0);
        const dir = Math.cos(t * 0.8) > 0 ? -1 : 1;
        ctx.save(); ctx.globalAlpha = 0.5; drawFish(L, fx, fy + 4 * s, dir, t, s, '#03222b');
        ctx.globalAlpha = Math.min(0.95, zr * 1.3); m = drawFish(L, fx, fy + 4 * s, dir, t, s, v.inked ? '#1a1030' : L.col); ctx.restore();
        for (let k = 0; k < 3; k++) {
          const r = (t * 0.8 + k / 3) % 1; ctx.strokeStyle = `rgba(255,255,255,${(1 - r) * (0.2 + 0.3 * zr)})`; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.ellipse(m.x, m.y, (6 + r * 34) * s, (2 + r * 10) * s, 0, 0, 7); ctx.stroke();
        }
        if (fight && v.fs === 'tell' && Math.random() < 0.35) splash(fx, fy, 1, s * 0.7);
        if (fight && v.fs === 'dash') splash(fx, fy, 2, s);
        tip0.x = W * 0.6 + (fx - W * 0.6) * 0.3;
        if (fight && v.fs === 'tell') {
          ctx.fillStyle = '#ff6a4d'; ctx.font = `${Math.max(22, 40 * s)}px Galmuri11, sans-serif`; ctx.textAlign = 'center';
          ctx.fillText('!', fx, fy - Math.max(18, 30 * s));
        }
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.vy += 300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(255,255,255,${Math.min(1, p.life * 1.6)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      }
      gunwale();
      const k = Math.min(100, v.T) / 100, tip = { x: tip0.x, y: tip0.y + k * H * 0.1 };
      const hot = v.T > 80, jit = hot ? (Math.random() - 0.5) * (v.T - 80) / 2 : 0, sag = (1 - k) * 70;
      if (v.fish) {
        ctx.strokeStyle = hot ? '#ff6a4d' : `rgba(234,246,244,${0.6 + k * 0.35})`; ctx.lineWidth = hot ? 2.2 : 1.4;
        ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.quadraticCurveTo((tip.x + m.x) / 2 + jit, (tip.y + m.y) / 2 + sag + jit, m.x, m.y); ctx.stroke();
      }
      rod(v, tip, S);
    },
  };
}
