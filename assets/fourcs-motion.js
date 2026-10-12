// 4Cs Motion: animated clips drawn on a canvas from a few grade inputs.
// Every clip is a pure function of (ctx, t, W, H, stone), so the live preview
// and the exported MP4 are drawn by the same code and always match.
(function () {
  'use strict';

  // ── Grade data ─────────────────────────────────────────────────────────────
  const COLORS   = 'DEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const CLARITY  = ['FL', 'IF', 'VVS1', 'VVS2', 'VS1', 'VS2', 'SI1', 'SI2', 'I1', 'I2', 'I3'];
  const CUTS     = ['Excellent', 'Very Good', 'Good', 'Fair', 'Poor'];
  const CARAT_MIN = 0.3, CARAT_MAX = 5;

  const COLOR_GROUP = c => {
    const i = COLORS.indexOf(c);
    return i <= 2 ? 'Colorless' : i <= 6 ? 'Near colorless' : i <= 9 ? 'Faint' : i <= 14 ? 'Very light' : 'Light';
  };
  const CLARITY_NAME = {
    FL: 'Flawless', IF: 'Internally flawless',
    VVS1: 'Very, very slightly included', VVS2: 'Very, very slightly included',
    VS1: 'Very slightly included', VS2: 'Very slightly included',
    SI1: 'Slightly included', SI2: 'Slightly included',
    I1: 'Included', I2: 'Included', I3: 'Included',
  };
  const INCLUSIONS = [0, 0, 1, 2, 3, 4, 6, 8, 11, 14, 18];

  // Durations in seconds per clip
  const CLIPS = {
    carat:   { name: 'Carat',   dur: 7 },
    color:   { name: 'Color',   dur: 7 },
    clarity: { name: 'Clarity', dur: 7 },
    cut:     { name: 'Cut',     dur: 7 },
    all:     { name: 'The 4Cs', dur: 10 },
  };
  const FORMATS = { story: [1080, 1920], post: [1080, 1350], square: [1080, 1080] };
  const FPS = 30;

  // Fixed video palette, independent of the page theme
  const P = {
    bg0: '#1B160E', bg1: '#0B0906', gold: '#C9A24B', goldLt: '#E4C77F',
    ivory: '#F3EAD9', body: '#D8D0C0', muted: '#8E846F', line: 'rgba(201,162,75,0.28)',
  };
  const SERIF = 'Georgia, "Times New Roman", serif';

  // ── Math helpers ───────────────────────────────────────────────────────────
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg   = (t, a, b) => clamp((t - a) / (b - a));
  const lerp  = (a, b, k) => a + (b - a) * k;
  const outCubic  = k => 1 - Math.pow(1 - k, 3);
  const outQuint  = k => 1 - Math.pow(1 - k, 5);
  const inOutCubic = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const outBack = k => { const c = 1.4; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // Body tint of the stone for a color grade: icy white at D, warm yellow at Z
  function tint(color) {
    const k = Math.pow(COLORS.indexOf(color) / (COLORS.length - 1), 0.85);
    return [lerp(238, 236, k), lerp(243, 198, k), lerp(250, 92, k)];
  }
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

  // Carat sits on a square-root scale so small stones don't crowd the left end
  const caratPos = c => (Math.sqrt(c) - Math.sqrt(CARAT_MIN)) / (Math.sqrt(CARAT_MAX) - Math.sqrt(CARAT_MIN));

  // ── Logo ───────────────────────────────────────────────────────────────────
  const logo = new Image();
  let logoOK = false;
  logo.onload = () => { logoOK = true; };
  logo.src = 'assets/GIA logo horizontal white.svg';

  // ── Stock photo background ─────────────────────────────────────────────────
  // Where the diamond sits in the photo: center and radius, as fractions of its size
  const PHOTO_GEM = { x: 0.572, y: 0.449, r: 0.22 };
  const photo = new Image();
  let photoOK = false;
  photo.onload = () => { photoOK = true; };
  photo.src = 'assets/diamond_stock.jpg';

  // ── Layout: stack blocks top to bottom, sharing spare space as gaps ────────
  function frame(H) {
    const top = 240, bottom = H - 150;
    const sc = clamp((bottom - top) / 1300, 0.6, 1);
    return { top, bottom, sc };
  }
  // A zero-height block (the gem when it's hidden) takes no space and no gap
  function stack(heights, top, bottom) {
    const total = heights.reduce((a, b) => a + b, 0);
    const n = heights.filter(h => h > 0).length;
    const gap = Math.max(0, (bottom - top - total) / (n + 1));
    const ys = [];
    let y = top + gap;
    heights.forEach(h => { ys.push(y); if (h > 0) y += h + gap; });
    return ys;
  }
  // Type scale for the grade block: bigger when there's no gem above it
  const typeScale = (s, sc) => sc * (hasSlot(s) ? 1 : 1.3);
  // With the photo background its diamond stands in for the drawn gem
  const showPhoto = () => usePhoto && photoOK;
  const hasGem = s => s.gem !== false && !showPhoto();
  const hasSlot = s => hasGem(s) || showPhoto();

  // ── Shared drawing ─────────────────────────────────────────────────────────
  let transparent = false, keyColor = null, usePhoto = false;
  const GREEN = "#00B140";
  // slot: where the gem sits ({cx, cy, r, color}), so the photo's diamond can fill it
  function background(ctx, W, H, t, slot) {
    // Transparent and green-screen clips keep only the content, for layering in an editor
    if (keyColor) { ctx.fillStyle = keyColor; ctx.fillRect(0, 0, W, H); return; }
    if (transparent) { ctx.clearRect(0, 0, W, H); return; }
    if (usePhoto && photoOK && slot) { photoBackground(ctx, W, H, t, slot); return; }
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, P.bg0); g.addColorStop(1, P.bg1);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // Slow drifting glow
    const gx = W * (0.5 + 0.12 * Math.sin(t * 0.5)), gy = H * 0.36;
    const r = ctx.createRadialGradient(gx, gy, 0, gx, gy, W * 0.85);
    r.addColorStop(0, 'rgba(201,162,75,0.20)'); r.addColorStop(1, 'rgba(201,162,75,0)');
    ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
    // Hairline frame
    ctx.strokeStyle = 'rgba(201,162,75,0.22)'; ctx.lineWidth = 2;
    ctx.strokeRect(44, 44, W - 88, H - 88);
  }

  // The photo is scaled so its diamond fills the gem slot, then its dark edges
  // fade into the frame so the grades below stay readable
  function photoBackground(ctx, W, H, t, slot) {
    const IW = photo.naturalWidth, IH = photo.naturalHeight;
    ctx.fillStyle = P.bg1; ctx.fillRect(0, 0, W, H);
    // Slow push in over the clip
    const k = Math.max(W / IW, slot.r / (PHOTO_GEM.r * IH)) * (1 + 0.006 * t);
    const dw = IW * k, dh = IH * k;
    const dx = clamp(slot.cx - PHOTO_GEM.x * dw, W - dw, 0), dy = slot.cy - PHOTO_GEM.y * dh;
    ctx.drawImage(photo, dx, dy, dw, dh);
    // Body tint for the color grade, laid over the diamond only
    if (slot.color) {
      const gx = dx + PHOTO_GEM.x * dw, gy = dy + PHOTO_GEM.y * dh;
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      const gr = PHOTO_GEM.r * dh, tc = tint(slot.color);
      const tg = ctx.createRadialGradient(gx, gy, gr * 0.8, gx, gy, gr * 1.02);
      tg.addColorStop(0, rgb(tc)); tg.addColorStop(1, 'rgba(255,255,255,1)');
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.arc(gx, gy, gr * 1.02, 0, 7); ctx.fill();
      ctx.restore();
    }
    // Fade the photo's top and bottom edges into the frame
    const fade = dh * 0.22;
    const top = ctx.createLinearGradient(0, dy, 0, dy + fade);
    top.addColorStop(0, P.bg1); top.addColorStop(1, 'rgba(11,9,6,0)');
    ctx.fillStyle = top; ctx.fillRect(0, 0, W, dy + fade);
    // Below the diamond the photo gives way to plain dark for the grades
    const b0 = Math.min(dy + dh - fade, slot.cy + slot.r * 1.1), b1 = Math.min(dy + dh, slot.cy + slot.r * 2);
    const bot = ctx.createLinearGradient(0, b0, 0, b1);
    bot.addColorStop(0, 'rgba(11,9,6,0)'); bot.addColorStop(1, P.bg1);
    ctx.fillStyle = bot; ctx.fillRect(0, b0, W, H);
    // Hairline frame
    ctx.strokeStyle = 'rgba(201,162,75,0.22)'; ctx.lineWidth = 2;
    ctx.strokeRect(44, 44, W - 88, H - 88);
  }

  function header(ctx, W, label, t) {
    const a = outCubic(seg(t, 0.1, 0.8));
    ctx.save();
    ctx.globalAlpha = a;
    // Lockup: "4Cs by" set beside the GIA logo, centered as one unit
    const y = 116, gap = 18;
    ctx.font = `italic 400 46px ${SERIF}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const words = '4Cs by', tw = ctx.measureText(words).width;
    const lh = 44, lw = logoOK ? lh * (98 / 32) : 0;
    ctx.save();
    ctx.font = `700 40px ${SERIF}`;
    const fw = logoOK ? 0 : ctx.measureText('GIA').width + 18;
    ctx.restore();
    const x = W / 2 - (tw + gap + (lw || fw)) / 2;
    ctx.fillStyle = P.ivory;
    ctx.fillText(words, x, y);
    if (logoOK) ctx.drawImage(logo, x + tw + gap, y - lh / 2 - 2, lw, lh);
    else { ctx.font = `700 40px ${SERIF}`; spaced(ctx, 'GIA', x + tw + gap, y, 6, 'left'); }
    // Clip name underneath
    ctx.fillStyle = P.gold;
    ctx.font = `400 28px ${SERIF}`;
    ctx.textAlign = 'center';
    spaced(ctx, label.toUpperCase(), W / 2, y + 66, 8);
    ctx.restore();
  }

  function footer(ctx, W, H, t) {
    const a = outCubic(seg(t, 0.3, 1.1));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = P.muted; ctx.font = `italic 26px ${SERIF}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Illustrative grades, for education', W / 2, H - 100);
    ctx.restore();
  }

  // Letterspaced text. Canvas letterSpacing isn't everywhere yet, so place glyphs by hand.
  function spaced(ctx, str, x, y, sp, align = 'center') {
    const chars = str.split('');
    const widths = chars.map(c => ctx.measureText(c).width);
    const total = widths.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
    let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    const prev = ctx.textAlign;
    ctx.textAlign = 'left';
    chars.forEach((c, i) => { ctx.fillText(c, cx, y); cx += widths[i] + sp; });
    ctx.textAlign = prev;
  }

  // Brilliant cut seen from above: table, star, kite and upper girdle facets
  function brilliantGeometry(cx, cy, r) {
    const pt = (rad, ang) => [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad];
    const a0 = -Math.PI / 2;
    const G = [], T = [], S = [];
    for (let j = 0; j < 16; j++) G.push(pt(r, a0 + j * Math.PI / 8));
    for (let k = 0; k < 8; k++) {
      T.push(pt(r * 0.53, a0 + k * Math.PI / 4));
      S.push(pt(r * 0.74, a0 + (k + 0.5) * Math.PI / 4));
    }
    const facets = [];
    facets.push({ pts: T, kind: 'table', ang: 0 });
    for (let k = 0; k < 8; k++) {
      const k1 = (k + 1) % 8, km = (k + 7) % 8;
      const ang = a0 + (k + 0.5) * Math.PI / 4;
      facets.push({ pts: [T[k], S[k], T[k1]], kind: 'star', ang });
      facets.push({ pts: [T[k], S[km], G[2 * k], S[k]], kind: 'kite', ang: a0 + k * Math.PI / 4 });
      facets.push({ pts: [S[k], G[2 * k], G[2 * k + 1]], kind: 'ug', ang: ang - 0.2 });
      facets.push({ pts: [S[k], G[2 * k + 1], G[(2 * k + 2) % 16]], kind: 'ug', ang: ang + 0.2 });
    }
    const lines = [];
    for (let k = 0; k < 8; k++) {
      const k1 = (k + 1) % 8;
      lines.push([T[k], T[k1]], [T[k], S[k]], [S[k], T[k1]], [S[k], G[2 * k]], [S[k], G[2 * k + 1]], [S[k], G[(2 * k + 2) % 16]], [T[k], G[2 * k]]);
    }
    return { G, facets, lines };
  }

  // draw: 0..1 line draw-on. fill: 0..1 facet fill. light: brightness multiplier.
  function stone(ctx, cx, cy, r, t, o) {
    const { draw = 1, fill = 1, light = 1, color = 'G' } = o;
    const geo = brilliantGeometry(cx, cy, r);
    const tc = tint(color);

    if (fill > 0) {
      ctx.save();
      ctx.globalAlpha = fill;
      // Soft shadow under the stone (left out when the clip will be layered)
      if (!transparent && !keyColor) {
        const sh = ctx.createRadialGradient(cx, cy + r * 0.1, r * 0.6, cx, cy + r * 0.1, r * 1.35);
        sh.addColorStop(0, 'rgba(0,0,0,0.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(cx, cy + r * 0.1, r * 1.35, 0, 7); ctx.fill();
      }

      const sweep = t * 0.9;
      geo.facets.forEach((f, i) => {
        const base = f.kind === 'table' ? 0.55 : f.kind === 'star' ? 0.5 : f.kind === 'kite' ? 0.4 : 0.3;
        const flick = 0.5 + 0.5 * Math.sin(f.ang * 3 + sweep + i * 1.7);
        const b = clamp((base + 0.75 * flick * flick - 0.2) * light, 0, 1.2);
        // Dark facets fall to ink, mid facets carry the body tint, bright ones go to white
        const ink = [22, 22, 26], white = [255, 253, 246];
        let c = b < 0.75
          ? [lerp(ink[0], tc[0], b / 0.75), lerp(ink[1], tc[1], b / 0.75), lerp(ink[2], tc[2], b / 0.75)]
          : [lerp(tc[0], white[0], (b - 0.75) / 0.45), lerp(tc[1], white[1], (b - 0.75) / 0.45), lerp(tc[2], white[2], (b - 0.75) / 0.45)];
        // Fire: now and then a facet catches a flash of spectral color
        if (i % 5 === 2 && flick > 0.82 && light > 0.5) {
          const hue = (i * 47 + t * 40) % 360, k = (flick - 0.82) / 0.18 * 0.55 * light;
          const fc = hue < 120 ? [255, 120 + hue, 80] : hue < 240 ? [90, 200, 255] : [200, 120, 255];
          c = [lerp(c[0], fc[0], k), lerp(c[1], fc[1], k), lerp(c[2], fc[2], k)];
        }
        ctx.fillStyle = rgb(c);
        ctx.beginPath();
        f.pts.forEach((p, j) => j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        ctx.closePath(); ctx.fill();
      });
      // Light sweep across the face
      ctx.save();
      ctx.beginPath(); geo.G.forEach((p, j) => j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.clip();
      const sx = cx + r * 2.4 * (((t * 0.28) % 1.6) - 0.8) * 1.6;
      const lg = ctx.createLinearGradient(sx - r * 0.5, cy - r, sx + r * 0.5, cy + r);
      lg.addColorStop(0, 'rgba(255,250,235,0)'); lg.addColorStop(0.5, `rgba(255,250,235,${0.35 * light})`); lg.addColorStop(1, 'rgba(255,250,235,0)');
      ctx.fillStyle = lg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.restore();
      ctx.restore();
    }

    // Facet lines draw on in sequence
    if (draw > 0) {
      ctx.save();
      ctx.strokeStyle = fill > 0.5 ? `rgba(255,248,230,${0.28 + 0.2 * (1 - fill)})` : P.goldLt;
      ctx.lineWidth = Math.max(1.5, r / 160);
      ctx.lineCap = 'round';
      const n = geo.lines.length;
      geo.lines.forEach(([a, b], i) => {
        const k = outCubic(clamp(draw * 1.6 - (i / n) * 0.6));
        if (k <= 0) return;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(lerp(a[0], b[0], k), lerp(a[1], b[1], k)); ctx.stroke();
      });
      // Girdle
      const gk = outCubic(clamp(draw * 1.4));
      ctx.lineWidth = Math.max(2, r / 110);
      ctx.strokeStyle = fill > 0.5 ? 'rgba(255,248,230,0.55)' : P.goldLt;
      ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + gk * Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  // Four-point twinkles around the stone
  function twinkles(ctx, cx, cy, r, t, alpha, count = 7) {
    const rand = rng(41);
    for (let i = 0; i < count; i++) {
      const ang = rand() * Math.PI * 2, dist = r * (1.05 + rand() * 0.55);
      const x = cx + Math.cos(ang) * dist, y = cy + Math.sin(ang) * dist * 0.9;
      const ph = rand() * 6.28, sp = 1.4 + rand() * 1.6;
      const k = Math.pow(Math.max(0, Math.sin(t * sp + ph)), 6) * alpha;
      if (k < 0.02) continue;
      const s = r * (0.06 + rand() * 0.07) * (0.6 + 0.4 * k);
      ctx.save();
      ctx.globalAlpha = k;
      ctx.fillStyle = '#FFF8E6';
      ctx.beginPath();
      ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y);
      ctx.quadraticCurveTo(x, y, x, y + s); ctx.quadraticCurveTo(x, y, x - s, y);
      ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill();
      ctx.restore();
    }
  }

  // Grade scale: a thick bar that fills to the grade, with a marker gliding along it.
  // labels: [{t, p}] placed at p (0..1) along the bar. The end labels hug the ends.
  function scale(ctx, x, y, w, labels, pos, k, o = {}) {
    const { appear = 1, active = -1, sc = 1, fontSize = 40, inset = 0 } = o;
    const bar = 26 * sc, r = bar / 2;
    // inset keeps the end grades off the bar ends so their labels can center
    const at = p => x + w * (inset + p * (1 - 2 * inset));
    ctx.save();
    ctx.globalAlpha = appear;
    // Track
    const drawn = w * outCubic(appear);
    ctx.fillStyle = 'rgba(201,162,75,0.18)';
    roundBar(ctx, x, y - r, drawn, bar, r);
    // Fill up to the marker
    const mx = at(pos * k);
    if (k > 0 && mx - x > 1) {
      const fg = ctx.createLinearGradient(x, 0, Math.max(mx, x + 1), 0);
      fg.addColorStop(0, 'rgba(201,162,75,0.35)'); fg.addColorStop(1, P.goldLt);
      ctx.fillStyle = fg;
      roundBar(ctx, x, y - r, mx - x, bar, r);
    }
    // Ticks and labels
    ctx.font = `400 ${fontSize * sc}px ${SERIF}`;
    ctx.textBaseline = 'top';
    labels.forEach((l, i) => {
      const lx = at(l.p);
      const on = i === active && k > 0.98;
      ctx.fillStyle = 'rgba(11,9,6,0.55)';
      if (lx > x + 2 && lx < x + w - 2) ctx.fillRect(lx - 1.5, y - r, 3, bar);
      if (!l.t) return;
      ctx.fillStyle = on ? P.goldLt : P.body;
      ctx.textAlign = inset ? 'center' : l.p < 0.001 ? 'left' : l.p > 0.999 ? 'right' : 'center';
      ctx.fillText(l.t, lx, y + r + 22 * sc);
    });
    // Marker: gold diamond with a halo
    if (k > 0) {
      const hr = 80 * sc;
      const halo = ctx.createRadialGradient(mx, y, 0, mx, y, hr);
      halo.addColorStop(0, 'rgba(228,199,127,0.6)'); halo.addColorStop(1, 'rgba(228,199,127,0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(mx, y, hr, 0, 7); ctx.fill();
      const s = 38 * sc;
      ctx.fillStyle = P.goldLt; ctx.strokeStyle = P.bg1; ctx.lineWidth = 4 * sc;
      ctx.beginPath(); ctx.moveTo(mx, y - s); ctx.lineTo(mx + s, y); ctx.lineTo(mx, y + s); ctx.lineTo(mx - s, y); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  function roundBar(ctx, x, y, w, h, r) {
    if (w <= 0) return;
    r = Math.min(r, w / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(x + r, y + h); ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); ctx.closePath(); ctx.fill();
  }


  function bigText(ctx, str, x, y, size, a, o = {}) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = o.color || P.ivory;
    ctx.font = `${o.italic ? 'italic ' : ''}${o.weight || 400} ${size}px ${SERIF}`;
    ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function rise(t, a, b) { const k = outCubic(seg(t, a, b)); return { a: k, dy: (1 - k) * 40 }; }

  // ── Clips ──────────────────────────────────────────────────────────────────
  function drawCarat(ctx, t, W, H, s) {
    const { top, bottom, sc } = frame(H);
    const R = 250 * sc, gem = hasGem(s), z = typeScale(s, sc);
    const [yStone, yNum, yScale] = stack([hasSlot(s) ? R * 2.1 : 0, 260 * z, 150 * sc], top, bottom);
    const cx = W / 2, cy = yStone + R * 1.05;

    background(ctx, W, H, t, { cx, cy, r: R * lerp(0.82, 1, caratPos(s.carat)), color: s.color });
    header(ctx, W, 'Carat', t);
    const count = outQuint(seg(t, 0.9, 3.6));
    if (showPhoto()) twinkles(ctx, cx, cy, R, t, seg(t, 2.6, 3.4));
    if (gem) {
      const grow = outBack(seg(t, 0.5, 2.6));
      const r = R * lerp(0.55, 1, grow) * lerp(0.82, 1, caratPos(s.carat));
      stone(ctx, cx, cy, r, t, { draw: seg(t, 0.2, 1.6), fill: outCubic(seg(t, 1.2, 2.4)), color: s.color });
      twinkles(ctx, cx, cy, r, t, seg(t, 2.6, 3.4));
    }

    const v = (s.carat * count).toFixed(2);
    const ra = rise(t, 0.8, 1.6);
    ctx.save();
    ctx.font = `400 ${210 * z}px ${SERIF}`;
    const numW = ctx.measureText(s.carat.toFixed(2)).width;
    ctx.font = `italic 400 ${70 * z}px ${SERIF}`;
    const unitW = ctx.measureText(' ct').width;
    ctx.restore();
    const left = cx - (numW + unitW) / 2;
    bigText(ctx, v, left + numW, yNum + 190 * z + ra.dy, 210 * z, ra.a, { align: 'right' });
    bigText(ctx, ' ct', left + numW, yNum + 190 * z + ra.dy, 70 * z, ra.a, { align: 'left', italic: true, color: P.goldLt });

    const ticks = [0.5, 1, 2, 3, 4, 5].map(c => ({ t: c + '', p: caratPos(c) }));
    scale(ctx, 110, yScale + 40 * sc, W - 220, ticks, caratPos(s.carat), count, { appear: outCubic(seg(t, 1.2, 2.2)), sc });
    footer(ctx, W, H, t);
  }

  function drawColor(ctx, t, W, H, s) {
    const { top, bottom, sc } = frame(H);
    const R = 230 * sc, gem = hasGem(s), z = typeScale(s, sc);
    const [yStone, yNum, yScale] = stack([hasSlot(s) ? R * 2.1 : 0, 260 * z, 190 * sc], top, bottom);
    const cx = W / 2, cy = yStone + R * 1.05;
    const gi = COLORS.indexOf(s.color);

    const k = inOutCubic(seg(t, 1.4, 3.8));
    const shown = COLORS[Math.round(gi * k)];
    background(ctx, W, H, t, { cx, cy, r: R, color: shown });
    header(ctx, W, 'Color', t);
    if (showPhoto()) twinkles(ctx, cx, cy, R, t, seg(t, 3.6, 4.4));
    if (gem) {
      stone(ctx, cx, cy, R, t, { draw: seg(t, 0.2, 1.4), fill: outCubic(seg(t, 0.9, 2.0)), color: shown });
      twinkles(ctx, cx, cy, R, t, seg(t, 3.6, 4.4));
    }

    const ra = rise(t, 0.8, 1.6);
    bigText(ctx, shown, cx, yNum + 200 * z + ra.dy, 230 * z, ra.a);

    // Tinted D to Z strip
    const x = 100, w = W - 200, y = yScale + 30 * sc, h = 96 * sc;
    const ap = outCubic(seg(t, 0.8, 1.8));
    ctx.save();
    ctx.globalAlpha = ap;
    const cw = w / COLORS.length;
    COLORS.forEach((c, i) => {
      const tc = tint(c);
      ctx.fillStyle = rgb(tc, 0.95);
      const reveal = clamp(ap * COLORS.length - i);
      ctx.fillRect(x + i * cw, y, cw * reveal - 2, h);
    });
    ctx.font = `400 ${36 * sc}px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ['D', 'G', 'K', 'N', 'S', 'Z'].forEach(c => {
      const i = COLORS.indexOf(c);
      ctx.fillStyle = P.body; ctx.fillText(c, x + (i + 0.5) * cw, y + h + 16 * sc);
    });
    // Marker ring around the active letter
    const mx = x + (gi * k + 0.5) * cw;
    ctx.strokeStyle = P.goldLt; ctx.lineWidth = 4;
    if (t > 1.4) {
      ctx.strokeRect(mx - cw / 2 - 4, y - 8, cw + 8, h + 16);
      ctx.fillStyle = P.goldLt;
      ctx.beginPath(); ctx.moveTo(mx - 12 * sc, y - 26 * sc); ctx.lineTo(mx + 12 * sc, y - 26 * sc); ctx.lineTo(mx, y - 12 * sc); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    footer(ctx, W, H, t);
  }

  function inclusionsOf(s, cx, cy, r) {
    const n = INCLUSIONS[CLARITY.indexOf(s.clarity)];
    const rand = rng(1234);
    const list = [];
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * r * 0.78;
      list.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, s: r * (0.012 + rand() * 0.02) * (1 + CLARITY.indexOf(s.clarity) * 0.08), feather: rand() < 0.3, ang: rand() * 3.14 });
    }
    return list;
  }
  function drawInclusions(ctx, list, a) {
    ctx.save();
    ctx.globalAlpha = a;
    list.forEach(p => {
      ctx.fillStyle = 'rgba(20,16,10,0.85)';
      if (p.feather) {
        ctx.strokeStyle = 'rgba(30,24,14,0.75)'; ctx.lineWidth = p.s * 0.6;
        ctx.beginPath(); ctx.moveTo(p.x - Math.cos(p.ang) * p.s * 2.4, p.y - Math.sin(p.ang) * p.s * 2.4);
        ctx.lineTo(p.x + Math.cos(p.ang) * p.s * 2.4, p.y + Math.sin(p.ang) * p.s * 2.4); ctx.stroke();
      } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 7); ctx.fill(); }
    });
    ctx.restore();
  }

  function drawClarity(ctx, t, W, H, s) {
    const { top, bottom, sc } = frame(H);
    const R = 240 * sc, gem = hasGem(s), z = typeScale(s, sc);
    const [yStone, yNum, yScale] = stack([hasSlot(s) ? R * 2.1 : 0, 300 * z, 130 * sc], top, bottom);
    const cx = W / 2, cy = yStone + R * 1.05;
    const ci = CLARITY.indexOf(s.clarity);
    const inc = inclusionsOf(s, cx, cy, R);
    background(ctx, W, H, t, { cx, cy, r: R });
    header(ctx, W, 'Clarity', t);
    if (gem) {
      stone(ctx, cx, cy, R, t, { draw: seg(t, 0.2, 1.4), fill: outCubic(seg(t, 0.9, 2.0)), color: 'E' });
      drawInclusions(ctx, inc, 0.5 * seg(t, 2.0, 2.6));
    }

    // Loupe sweeps across, magnifying what it passes over
    const lk = inOutCubic(seg(t, 1.8, 4.6));
    if (gem && lk > 0) {
      const ang = lerp(-2.6, 0.6, lk);
      const lx = cx + Math.cos(ang) * R * 0.42;
      const ly = cy + Math.sin(ang) * R * 0.42;
      const lr = R * 0.5, mag = 1.9;
      const la = t > 4.6 ? 1 : outCubic(seg(t, 1.8, 2.3));
      ctx.save();
      ctx.globalAlpha = la;
      ctx.beginPath(); ctx.arc(lx, ly, lr, 0, 7); ctx.clip();
      ctx.fillStyle = P.bg1; ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
      ctx.translate(lx, ly); ctx.scale(mag, mag); ctx.translate(-lx, -ly);
      stone(ctx, cx, cy, R, t, { draw: 0, fill: 1, color: 'E' });
      drawInclusions(ctx, inc, 1);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = la;
      ctx.strokeStyle = P.goldLt; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(lx, ly, lr, 0, 7); ctx.stroke();
      ctx.lineWidth = 14; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(lx + lr * 0.72, ly + lr * 0.72); ctx.lineTo(lx + lr * 1.15, ly + lr * 1.15); ctx.stroke();
      ctx.restore();
    }

    const ra = rise(t, 0.8, 1.6);
    const shown = CLARITY[Math.round(ci * inOutCubic(seg(t, 1.4, 3.6)))];
    bigText(ctx, shown, cx, yNum + 190 * z + ra.dy, 190 * z, ra.a);

    const labels = CLARITY.map((c, i) => ({ t: ['FL', 'VVS1', 'VS1', 'SI1', 'I1', 'I3'].includes(c) ? c : '', p: i / (CLARITY.length - 1) }));
    scale(ctx, 110, yScale + 40 * sc, W - 220, labels, ci / (CLARITY.length - 1), inOutCubic(seg(t, 1.4, 3.6)), { appear: outCubic(seg(t, 1.0, 2.0)), active: ci, sc, fontSize: 36, inset: 0.04 });
    footer(ctx, W, H, t);
  }

  function drawCut(ctx, t, W, H, s) {
    const { top, bottom, sc } = frame(H);
    const R = 230 * sc, gem = hasGem(s), z = typeScale(s, sc);
    const [yStone, yNum, yScale] = stack([hasSlot(s) ? R * 2.1 : 0, 300 * z, 130 * sc], top, bottom);
    const cx = W / 2, cy = yStone + R * 1.05;
    const ki = CUTS.indexOf(s.cut);
    const power = [1, 0.8, 0.6, 0.42, 0.28][ki];
    const rays = [16, 12, 9, 6, 4][ki];
    background(ctx, W, H, t, { cx, cy, r: R, color: s.color });

    // Light return: rays burst out of the stone once the facets are in
    const rk = outCubic(seg(t, 2.2, 3.6));
    if (hasSlot(s) && rk > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < rays; i++) {
        const ang = -Math.PI / 2 + (i / rays) * Math.PI * 2 + t * 0.12;
        const pulse = 0.75 + 0.25 * Math.sin(t * 2 + i * 1.3);
        const len = R * (0.9 + 1.1 * power) * rk * pulse;
        const x0 = cx + Math.cos(ang) * R * 0.92, y0 = cy + Math.sin(ang) * R * 0.92;
        const x1 = cx + Math.cos(ang) * (R + len), y1 = cy + Math.sin(ang) * (R + len);
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, `rgba(255,240,200,${0.55 * power})`); g.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 10 * sc; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      ctx.restore();
    }
    if (showPhoto()) twinkles(ctx, cx, cy, R, t, seg(t, 3.2, 4) * power, Math.round(3 + 6 * power));
    if (gem) {
      stone(ctx, cx, cy, R, t, { draw: seg(t, 0.2, 1.6), fill: outCubic(seg(t, 1.2, 2.3)), light: lerp(1, power + 0.15, seg(t, 2.2, 3.6)), color: s.color });
      twinkles(ctx, cx, cy, R, t, seg(t, 3.2, 4) * power, Math.round(3 + 6 * power));
    }
    // Header after the rays so they pass behind it
    header(ctx, W, 'Cut', t);

    const ra = rise(t, 0.8, 1.6);
    const shown = CUTS[Math.round(ki * inOutCubic(seg(t, 1.6, 3.6)))];
    bigText(ctx, shown, cx, yNum + 180 * z + ra.dy, 140 * z, ra.a);

    const labels = CUTS.map((c, i) => ({ t: c, p: i / (CUTS.length - 1) }));
    scale(ctx, 110, yScale + 40 * sc, W - 220, labels, ki / (CUTS.length - 1), inOutCubic(seg(t, 1.6, 3.6)), { appear: outCubic(seg(t, 1.0, 2.0)), active: ki, sc, fontSize: 29, inset: 0.1 });
    footer(ctx, W, H, t);
  }

  function drawAll(ctx, t, W, H, s) {
    const { top, bottom, sc } = frame(H);
    const gem = hasGem(s), slot = hasSlot(s);
    const R = 210 * sc;
    const zs = sc * (slot ? 1 : 1.25), rowH = 190 * zs;
    const [yStone, yRows] = stack([slot ? R * 2.2 : 0, rowH * 4], top, bottom);
    const cx = W / 2, cy = yStone + R * 1.1;
    background(ctx, W, H, t, { cx, cy, r: R, color: s.color });
    header(ctx, W, 'Spec card', t);
    if (showPhoto()) twinkles(ctx, cx, cy, R, t, seg(t, 6.2, 7));
    if (gem) {
      stone(ctx, cx, cy, R, t, { draw: seg(t, 0.2, 1.6), fill: outCubic(seg(t, 1.2, 2.3)), color: s.color });
      twinkles(ctx, cx, cy, R, t, seg(t, 6.2, 7));
    }

    const rows = [
      { k: 'Carat',   v: c => (s.carat * c).toFixed(2) + ' ct', pos: caratPos(s.carat) },
      { k: 'Color',   v: c => COLORS[Math.round(COLORS.indexOf(s.color) * c)], pos: COLORS.indexOf(s.color) / (COLORS.length - 1) },
      { k: 'Clarity', v: c => CLARITY[Math.round(CLARITY.indexOf(s.clarity) * c)], pos: CLARITY.indexOf(s.clarity) / (CLARITY.length - 1) },
      { k: 'Cut',     v: c => CUTS[Math.round(CUTS.indexOf(s.cut) * c)], pos: CUTS.indexOf(s.cut) / (CUTS.length - 1) },
    ];
    const x0 = 130, x1 = W - 130;
    rows.forEach((row, i) => {
      const t0 = (gem ? 2.0 : slot ? 1.0 : 0.6) + i * 0.9;
      const ap = rise(t, t0, t0 + 0.7);
      const c = inOutCubic(seg(t, t0 + 0.2, t0 + 1.6));
      const y = yRows + i * rowH + ap.dy * 0.5;
      ctx.save();
      ctx.globalAlpha = ap.a;
      ctx.fillStyle = P.gold; ctx.font = `400 ${28 * zs}px ${SERIF}`; ctx.textBaseline = "alphabetic";
      spaced(ctx, row.k.toUpperCase(), x0, y + 64 * zs, 6, "left");
      ctx.fillStyle = P.ivory; ctx.font = `400 ${84 * zs}px ${SERIF}`; ctx.textAlign = "right";
      ctx.fillText(row.v(c), x1, y + 80 * zs);
      if (row.note) {
        ctx.fillStyle = P.muted; ctx.font = `italic ${26 * zs}px ${SERIF}`; ctx.textAlign = 'left';
        ctx.globalAlpha = ap.a * seg(t, t0 + 1.4, t0 + 2);
        ctx.fillText(row.note, x0, y + 106 * zs);
      }
      ctx.restore();
      scale(ctx, x0, y + 150 * zs, x1 - x0, [], row.pos, c, { appear: ap.a, sc: zs * 0.85 });
    });
    footer(ctx, W, H, t);
  }

  const DRAW = { carat: drawCarat, color: drawColor, clarity: drawClarity, cut: drawCut, all: drawAll };

  // Length of a clip in seconds at a given speed (1 is normal)
  const duration = (clip, speed = 1) => CLIPS[clip].dur / speed;

  function render(ctx, clip, t, W, H, stoneData) {
    ctx.save();
    transparent = !!stoneData.transparent;
    keyColor = stoneData.greenScreen ? GREEN : null;
    usePhoto = !!stoneData.photo;
    DRAW[clip](ctx, t * (stoneData.speed || 1), W, H, stoneData);
    // Fade from black at the very start so loops and exports open cleanly
    const fin = 1 - seg(t, 0, 0.35);
    if (fin > 0) {
      // On a transparent clip, fade the content in from clear instead of from black
      if (transparent && !keyColor) ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = keyColor ? `rgba(0,177,64,${fin})` : transparent ? `rgba(0,0,0,${fin})` : `rgba(11,9,6,${fin})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  // ── Export ─────────────────────────────────────────────────────────────────
  let muxerLib = null;
  function loadMuxer() {
    if (muxerLib) return muxerLib;
    muxerLib = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.5/build/mp4-muxer.min.js';
      s.onload = () => res(window.Mp4Muxer);
      s.onerror = () => { muxerLib = null; rej(new Error('muxer')); };
      document.head.appendChild(s);
    });
    return muxerLib;
  }

  async function pickCodec(W, H) {
    for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42002a']) {
      try {
        const cfg = { codec, width: W, height: H, bitrate: 10e6, framerate: FPS };
        // Some browsers never answer this check; give up after a few seconds
        const r = await Promise.race([VideoEncoder.isConfigSupported(cfg), new Promise(res => setTimeout(() => res({}), 4000))]);
        if (r.supported) return cfg;
      } catch (e) {}
    }
    return null;
  }

  async function exportWebCodecs(clip, fmt, stoneData, onProgress) {
    const [W, H] = FORMATS[fmt];
    const cfg = await pickCodec(W, H);
    if (!cfg) return null;
    const { Muxer, ArrayBufferTarget } = await loadMuxer();
    const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H }, fastStart: 'in-memory' });
    let err = null;
    const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { err = e; } });
    enc.configure(cfg);

    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const frames = Math.round(duration(clip, stoneData.speed) * FPS);
    for (let i = 0; i < frames; i++) {
      if (err) throw err;
      render(ctx, clip, i / FPS, W, H, stoneData);
      const vf = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      enc.encode(vf, { keyFrame: i % (FPS * 2) === 0 });
      vf.close();
      if (enc.encodeQueueSize > 8 || i % 6 === 0) {
        onProgress(i / frames);
        await new Promise(r => setTimeout(r, 0));
      }
    }
    await enc.flush();
    enc.close();
    muxer.finalize();
    return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
  }

  // Fallback: record the canvas in real time. Takes as long as the clip.
  async function exportRecorder(clip, fmt, stoneData, onProgress) {
    const [W, H] = FORMATS[fmt];
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(cv.captureStream(FPS), { mimeType: type, videoBitsPerSecond: 10e6 });
    const chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const done = new Promise(r => { rec.onstop = r; });
    const dur = duration(clip, stoneData.speed);
    render(ctx, clip, 0, W, H, stoneData);
    rec.start();
    const t0 = performance.now();
    await new Promise(resolve => {
      (function tick() {
        const t = (performance.now() - t0) / 1000;
        render(ctx, clip, Math.min(t, dur), W, H, stoneData);
        onProgress(t / dur);
        if (t < dur) requestAnimationFrame(tick); else resolve();
      })();
    });
    rec.stop();
    await done;
    const isMp4 = type.startsWith('video/mp4');
    return { blob: new Blob(chunks, { type: isMp4 ? 'video/mp4' : 'video/webm' }), ext: isMp4 ? 'mp4' : 'webm' };
  }

  async function exportClip(clip, fmt, stoneData, onProgress) {
    if ('VideoEncoder' in window) {
      try {
        const out = await exportWebCodecs(clip, fmt, stoneData, onProgress);
        if (out) return out;
      } catch (e) {
        // A tainted logo can block VideoFrame. Retry once without it.
        if ((logoOK || photoOK) && e && e.name === 'SecurityError') { logoOK = photoOK = false; return exportClip(clip, fmt, stoneData, onProgress); }
        console.warn('WebCodecs export failed, using MediaRecorder', e);
      }
    }
    if ('MediaRecorder' in window) return exportRecorder(clip, fmt, stoneData, onProgress);
    throw new Error('This browser cannot record video.');
  }

  // Browsers can't encode video with an alpha channel yet, so the transparent
  // option saves the finished frame as a PNG with real transparency.
  function stillPNG(clip, fmt, stoneData) {
    const [W, H] = FORMATS[fmt];
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    render(cv.getContext('2d'), clip, duration(clip, stoneData.speed), W, H, stoneData);
    return new Promise(res => cv.toBlob(res, 'image/png'));
  }

  window.FourCsMotion = { COLORS, CLARITY, CUTS, CLIPS, FORMATS, CARAT_MIN, CARAT_MAX, render, exportClip, stillPNG, tint, duration };
})();
