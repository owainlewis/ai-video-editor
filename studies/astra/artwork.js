import { W, H, scale, surface, cosmos } from "./space.js";

function box(c, x, y, w, h, r, color, stroke) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 1;
    c.stroke();
  }
}

function text(c, str, x, y, width, size, color = "#121313", weight = 400) {
  c.save();
  c.translate(x, y);
  c.font = weight + " " + size + "px Astra";
  c.letterSpacing = -size * (weight >= 500 ? 0.034 : 0.021) + "px";
  c.fillStyle = color;
  const m = c.measureText(str);
  const ink = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  c.scale(width / ink, 1);
  c.fillText(str, m.actualBoundingBoxLeft, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  c.restore();
}

function shadow(c, blur, y, a) {
  c.shadowColor = "rgba(0,0,0," + a + ")";
  c.shadowOffsetY = y * scale;
  c.shadowBlur = blur * scale;
}

function ui(open) {
  const c = surface(W, H);
  c.fillStyle = "#fafbfb";
  c.fillRect(0, 0, W, H);
  if (!open) {
    box(c, 82, 131, 662, 68, 18, "#f0f1f1");
    c.strokeStyle = "#333";
    c.stroke(new Path2D("M102 161h17v2h-17z M103 161v-11h15v11 M273 161v-11h6l3 2h7v9z M273 154h16"));
    text(c, "This computer", 127, 156, 106, 16);
    text(c, "Choose project", 298, 156, 111, 16, "#666");
    for (let i = 0; i < 3; i++) box(c, 711 + i * 6, 154, 3, 3, 2, "#555");
  }
  c.save();
  shadow(c, 24, 9, 0.055);
  if (open) box(c, -240, 186, 1059, 200, 44, "#fafbfb", "#e2e3e4");
  else box(c, 66, 181, 695, 123, 28, "#fafbfb", "#dedfe0");
  c.restore();
  if (open) {
    box(c, 334, 312, 330, 57, 29, "#eff0f0");
    text(c, "GPT-6.2 Astra", 351, 341, 163, 25);
    text(c, "Extra High", 524, 343, 123, 25, "#696a6a");
  } else {
    text(c, "Work with Codex", 82, 211, 132, 16, "#999");
    text(c, "Approve for me", 119, 276, 112, 16, "#676869");
    box(c, 86, 275.2, 16, 1.6, 1, "#222");
    box(c, 93.2, 269, 1.6, 14, 1, "#222");
    text(c, "Extra High", 578, 277, 76, 16, "#555");
  }
  c.save();
  c.translate(open ? 702 : 687, open ? 341 : 276);
  if (!open) c.scale(0.61, 0.61);
  c.lineWidth = 2.3;
  c.strokeStyle = "#111";
  c.lineCap = "round";
  c.beginPath();
  c.roundRect(-5, -14, 10, 17, 5);
  c.stroke();
  c.stroke(new Path2D("M-10 1 C-8 12 8 12 10 1 M0 9v5"));
  box(c, 43, -28.5, 57, 57, 29, "#0a0b0b");
  [10, 25, 16, 9].forEach((h, i) => box(c, 60 + 6.6 * i, -h / 2, 3, h, 2, "white"));
  c.restore();
  if (open) {
    c.save();
    shadow(c, 20, 6, 0.1);
    box(c, 132, 101, 530, 195, 42, "#f8f9f9", "#d5d6d7");
    c.restore();
    text(c, "Extra High", 331, 142, 131, 27);
    box(c, 274, 159, 246, 40, 23, "#eceded");
    box(c, 159, 220, 475, 48, 24, "#e4e5e5", "#d9dada");
    box(c, 159, 220, 282, 48, 24, "#5a89e9");
    for (let i = 0; i < 6; i++) box(c, 181 + 84.6 * i, 240, 8, 8, 4, i < 3 ? "#93b1ee" : "#a8a9a9");
    shadow(c, 8, 2, 0.2);
    box(c, 411, 216, 56, 56, 28, "#fafbfb", "#d3d4d5");
  }
  return c.canvas;
}

const pointer = new Path2D("M0 3 Q-1 -1 3 0 L24 8 Q29 11 23 13 L14 15 11 23 Q8 28 6 22 Z");

export function createScene(canvas) {
  const c = canvas.getContext("2d", { alpha: false });
  const sky = cosmos(),
    picker = ui(true),
    composer = ui(false);
  const layer = surface(W, H);
  const wash = (exiting) => {
    const g = c.createRadialGradient(exiting ? 835 : 0, 470, 0, exiting ? 835 : 0, 470, 910);
    g.addColorStop(0, "#e2eeff");
    g.addColorStop(0.52, "#7292c4");
    g.addColorStop(1, "#162d6d");
    return g;
  };
  const entry = wash(false),
    exit = wash(true);
  c.setTransform(scale, 0, 0, scale, 0, 0);
  return (p) => {
    const open = p.clock < 90;
    if (p.sky < 1) {
      c.save();
      const zoom = open ? p.picker : p.composer;
      const cx = open ? 397 : 522,
        cy = open ? 141 : 276;
      c.fillStyle = "#fafbfb";
      c.fillRect(0, 0, W, H);
      c.translate(cx, cy);
      c.scale(zoom, zoom);
      if (p.defocus > 0.05) c.filter = "blur(" + p.defocus * scale + "px)";
      c.drawImage(open ? picker : composer, -cx, -cy, W, H);
      c.restore();
    }
    if (p.sky > 0) {
      sky(layer, p);
      c.globalAlpha = p.sky;
      c.drawImage(layer.canvas, 0, 0, W, H);
      c.globalAlpha = 1;
    }
    if (p.haze) {
      c.globalAlpha = p.haze;
      c.fillStyle = open ? entry : exit;
      c.fillRect(0, 0, W, H);
      c.globalAlpha = 1;
    }
    c.save();
    c.translate(p.x, p.y);
    c.scale(p.width / 387, p.width / 387);
    const tone = Math.round(255 * p.white);
    const color = `rgb(${tone} ${tone} ${tone})`;
    const label = (s, x, w) => text(c, s, x, 0, w, 62, color, Math.round(p.weight * 0.95));
    label("GPT-6", -193.5, 175);
    label("Astra", 45.5, 148);
    c.globalAlpha = p.old;
    if (p.old) label(".2", -15, 45);
    c.globalAlpha = p.next;
    if (p.next) label(".3", -15, 45);
    c.restore();
    if (p.cursor) {
      c.save();
      c.globalAlpha = p.cursor;
      c.translate(469, 179);
      c.scale(p.press, p.press);
      shadow(c, 4, 2, 0.22);
      c.lineWidth = 4;
      c.strokeStyle = "white";
      c.stroke(pointer);
      c.fillStyle = "black";
      c.fill(pointer);
      c.restore();
    }
    canvas.dataset.frame = String(Math.round(p.clock));
  };
}
