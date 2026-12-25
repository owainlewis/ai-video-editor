// All drawing coordinates use the reference player's width. Build the expensive
// nebula and optical kernels once per instance. No previous frame is sampled.
export const W = 835,
  H = (W * 9) / 16,
  scale = 1920 / W;
export function surface(w, h, ratio = scale) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const c = canvas.getContext("2d");
  c.scale(ratio, ratio);
  return c;
}

function generator(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => x * x * (3 - 2 * x);

function galaxy(rand) {
  const c = surface(W, H);
  const pix = c.createImageData(1920, 1080);
  const grid = Float32Array.from({ length: 65536 }, () => rand() - 0.5);
  const cell = (x, y) => grid[(x & 255) + ((y & 255) << 8)];
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y);
    const u = smooth(x - i),
      v = smooth(y - j);
    return (
      (cell(i, j) * (1 - u) + cell(i + 1, j) * u) * (1 - v) +
      (cell(i, j + 1) * (1 - u) + cell(i + 1, j + 1) * u) * v
    );
  }
  for (let py = 0, k = 0; py < 1080; py++) {
    const y = py / scale;
    for (let px = 0; px < 1920; px++) {
      const x = px / scale;
      const d = y + 0.69 * x - 300 + noise(x / 65, y / 65) * 35 + noise(x / 17, y / 17) * 14;
      const band = Math.exp((-d * d) / 16800);
      let f = 0;
      if (band > 0.015) {
        for (let s = 96, a = 1; s > 0.5; s /= 2, a *= 0.78) f += noise((x + 302) / s, y / s) * a;
      }
      const dust = Math.exp((-d * d) / 300) * 0.82;
      const cloud = band * (1 - dust) * Math.max(0, 16 + 19 * f + rand() * 7);
      const amber = Math.max(0, 1 - Math.abs(d - 31) / 38) * cloud;
      const b = 1.6 * rand() + (4 * y) / H;
      pix.data[k++] = 3 + b + cloud * 0.74 + amber * 0.48;
      pix.data[k++] = 5 + b + cloud * 0.91 + amber * 0.24;
      pix.data[k++] = 11 + b * 2 + cloud * 1.46 - amber * 0.4;
      pix.data[k++] = 255;
    }
  }
  c.putImageData(pix, 0, 0);
  return c.canvas;
}

function kernel(rgb, rays) {
  const c = surface(128, 128, 1);
  c.translate(64, 64);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 64);
  for (const [r, a] of [
    [0, 1],
    [0.04, 0.99],
    [0.09, 0.62],
    [0.18, 0.27],
    [0.36, 0.105],
    [0.67, 0.03],
    [1, 0],
  ]) {
    g.addColorStop(r, "rgba(" + rgb + "," + a + ")");
  }
  c.fillStyle = g;
  c.fillRect(-64, -64, 128, 128);
  if (rays) {
    c.globalCompositeOperation = "lighter";
    for (let a = 0; a < 2; a++) {
      c.rotate(Math.PI / 2);
      c.scale(1, 0.06);
      c.fillRect(-64, -64, 128, 128);
      c.scale(1, 1 / 0.06);
    }
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(0, 0, 3, 0, Math.PI * 2);
    c.fill();
  }
  return c.canvas;
}

export function cosmos() {
  const random = generator(826);
  const bg = galaxy(random);
  const cold = kernel("151,181,255", true);
  const warm = kernel("255,203,148", true);
  const white = kernel("231,244,255", true);
  const glow = kernel("97,170,255", false);
  function sprite(c, img, x, y, r, a) {
    c.globalAlpha = clamp(a);
    c.drawImage(img, x - r, y - r, r * 2, r * 2);
  }
  const stars = bg.getContext("2d");
  stars.globalCompositeOperation = "lighter";
  stars.fillStyle = "#c2d4ff";
  for (let i = 0; i < 36500; i++) {
    const x = random() * W;
    const y = i < 16000 ? random() * H : 300 - 0.69 * x + (random() + random() - 1) * 175;
    const size = 0.16 + random() ** 5 * 0.87;
    stars.globalAlpha = random() * 0.45;
    stars.fillRect(x, y, size, size);
    if (i % 39 === 0) sprite(stars, i % 7 ? cold : warm, x, y, 1 + random() ** 3 * 7, 0.15 + random() * 0.75);
  }
  for (const [x, y] of [
    [39, 13],
    [198, 114],
    [540, 78],
    [580, 157],
    [344, 53],
    [688, 165],
    [751, 21],
    [518, 339],
    [236, 324],
    [253, 157],
    [433, 457],
    [14, 288],
    [106, 404],
    [793, 325],
    [318, 102],
  ]) {
    sprite(stars, cold, x, y, 11 + random() * 11, 0.78);
  }

  // Sample the actual glyph to keep the shape legible before the particles separate.
  const mask = surface(60, 68, 1);
  mask.font = "641 62px Astra";
  mask.letterSpacing = "-3px";
  mask.fillText(".2", 0, 55);
  const alpha = mask.getImageData(0, 0, 60, 68).data;
  const dust = [];
  for (let i = 0; i < 60000 && dust.length < 2850; i++) {
    const x = random() * 60,
      y = random() * 68;
    if (alpha[4 * (Math.floor(y) * 60 + Math.floor(x)) + 3] < 100) continue;
    const angle = random() * Math.PI * 2,
      speed = 35 + random() ** 2 * 320 + random() ** 13 * 660;
    dust.push({
      x: 400 + x,
      y: 202 + y,
      dx: Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed * 1.25,
      size: 0.21 + random() ** 5 * 0.8,
      life: 0.42 + random() * 0.62,
      br: 0.24 + random() * 0.76,
    });
  }
  const tail = Array.from({ length: 4100 }, (_, i) => {
    const u = random();
    const spread = random() ** 3 * 39 + 8;
    return {
      sign: i % 2 ? 1 : -1,
      u,
      dx: (random() + random() - 1) * spread,
      dy: (random() + random() - 1) * spread,
      radius: 0.24 + random() ** 7 * 1.74,
      phase: random() * 6.28,
      tint: random() < 0.26 ? warm : random() < 0.6 ? cold : white,
    };
  });
  return (c, p) => {
    const w = W * p.drift,
      h = H * p.drift;
    c.drawImage(bg, (W - w) / 2, (H - h) / 2, w, h);
    c.save();
    c.globalCompositeOperation = "lighter";
    const t = p.burst;
    if (t > 0 && t < 1) {
      c.fillStyle = "#d4e0ff";
      for (const s of dust) {
        if (t > s.life) continue;
        const r = t ** 1.77;
        const x = s.x + r * s.dx,
          y = s.y + r * s.dy;
        const a = s.br * clamp(t * 10) * clamp((s.life - t) * 4);
        c.globalAlpha = a;
        c.fillRect(x, y, s.size, s.size);
        if (s.size > 0.69) {
          sprite(c, cold, x, y, s.size * 5, a);
          if (t > 0.13) {
            c.strokeStyle = "#c2d4ff7a";
            c.lineWidth = s.size * 0.68;
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x - s.dx * r * 0.045, y - s.dy * r * 0.045);
            c.stroke();
          }
        }
      }
    }

    if (p.flare > 0) {
      for (const s of tail) {
        const u = s.u * (1 + 0.00095 * (p.clock - 90));
        const a = clamp((p.tail - u) * 7) * clamp((1 - u) * 1.85) * clamp(0.15 + u * 10) * p.flare;
        if (!a) continue;
        const x = 664 - 550 * u ** 1.76 + s.dx;
        const y = 235 + s.sign * (161 * Math.sin(u * 1.62) + s.dy + 3 * Math.sin(8 * u + 2 * s.sign));
        const bright = 0.58 + 0.42 * Math.sin(p.clock * 0.4 + s.phase);
        c.fillStyle = "#f6faff";
        c.globalAlpha = a * (0.38 + bright * 0.62);
        const r = s.radius * (0.66 + bright * 0.78);
        c.fillRect(x - r * 0.5, y - r * 0.5, r, r);
        if (r > 0.65) sprite(c, s.tint, x, y, r * 6, a * bright * 1.22);
      }
      c.translate(664, 235);
      const intensity = p.flare;
      sprite(c, glow, 0, 0, 174, intensity * 1.12);
      sprite(c, glow, 0, 0, 90, intensity);
      sprite(c, white, 0, 0, 43, intensity);
      c.rotate(-0.51);
      for (const sy of [1, 0.09, 0.009]) {
        c.save();
        c.scale(1, sy);
        sprite(c, sy === 1 ? white : glow, 0, 0, sy === 1 ? 34 : 185, intensity);
        c.restore();
      }
    }
    c.restore();
  };
}
