import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import score from "./score.json";

const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(1280, 720);
document.body.append(renderer.domElement);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(27, 16 / 9, 0.1, 100);
const pmrem = new T.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.025).texture;
scene.environmentIntensity = 0.76;
pmrem.dispose();

const metal = (color, metalness = 0.82, roughness = 0.26) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
const light = (color) => new T.MeshBasicMaterial({ color });
const shell = metal(0x343743),
  edge = metal(0x9198a8, 0.91, 0.23),
  rim = metal(0x121321),
  groove = metal(0x080b11, 0.6, 0.65);

function mount(parent, geometry, mat, x, y, z) {
  const m = new T.Mesh(geometry, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function rounded(parent, size, z, h, mat, r = 0.1) {
  return mount(parent, new RoundedBoxGeometry(size, size, h, 3, r), mat, 0, 0, z);
}

function map(draw, size = 256) {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = size;
  draw(sheet.getContext("2d"));
  const texture = new T.CanvasTexture(sheet);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

const glow = map((ctx) => {
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [p, a] of [
    [0, 1],
    [0.28, 0.63],
    [0.65, 0.12],
    [1, 0],
  ])
    g.addColorStop(p, "rgba(255,255,255," + a + ")");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
});
function radiance(parent, x, y, z, size, color, intensity) {
  return mount(
    parent,
    new T.PlaneGeometry(size, size),
    new T.MeshBasicMaterial({
      map: glow,
      color,
      transparent: true,
      blending: T.AdditiveBlending,
      opacity: intensity,
      depthWrite: false,
    }),
    x,
    y,
    z,
  );
}

const grid = map((ctx) => {
  ctx.fillStyle = "#151720";
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "#494b55";
  for (let y = 8; y < 256; y += 16) for (let x = 8; x < 256; x += 16) ctx.fillRect(x, y, 1.7, 1.7);
  ctx.fillStyle = "#41444c";
  ctx.fillRect(121, 127, 14, 2);
  ctx.fillRect(127, 121, 2, 14);
});
grid.wrapS = grid.wrapT = T.RepeatWrapping;
grid.repeat.set(20, 20);
mount(scene, new T.PlaneGeometry(48, 48), new T.MeshBasicMaterial({ map: grid }), 0, 0, 0);

function chip(paths, col, index) {
  const group = new T.Group();
  scene.add(group);
  const lit = light(col);
  const lid = metal(0x15161c, 0.76, 0.44);
  lid.envMapIntensity = 0.24;
  lid.emissive = new T.Color(col);
  lid.emissiveIntensity = 0.085;
  const well = radiance(group, 0, 0, 0.005, 3.55, col, 0.56);
  rounded(group, 1.7, 0.085, 0.15, rim);
  rounded(group, 1.61, 0.18, 0.066, edge);
  rounded(group, 1.51, 0.28, 0.19, lit);
  rounded(group, 1.62, 0.43, 0.23, shell);
  rounded(group, 1.55, 0.553, 0.072, edge);
  rounded(group, 1.49, 0.608, 0.1, lid);
  const texture = map((ctx) => {
    ctx.translate(128, 128);
    ctx.scale(120, -120);
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.lineWidth = 0.135;
    ctx.strokeStyle = "white";
    for (const path of paths) {
      ctx.beginPath();
      for (const p of path) ctx.lineTo(...p);
      ctx.stroke();
    }
    if (index === 0) {
      ctx.beginPath();
      ctx.arc(-0.12, 0.12, 0.45, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  mount(
    group,
    new T.PlaneGeometry(1.23, 1.23),
    new T.MeshBasicMaterial({
      color: new T.Color(col).lerp(new T.Color("#ffffff"), 0.36),
      map: texture,
      transparent: true,
    }),
    0,
    0,
    0.662,
  );
  radiance(group, 0, 0, 0.665, 1.55, col, 0.17);
  // Individual contact pins travel with each package as it docks.
  for (const sign of [-1, 1]) {
    for (let j = -4; j <= 4; j++)
      mount(group, new T.BoxGeometry(0.23, 0.068, 0.085), edge, 0.884 * sign, j * 0.146, 0.085);
  }
  if (index === -2)
    score.colors.forEach((c, i) =>
      mount(group, new T.BoxGeometry(0.11, 0.045, 0.01), light(c), (i - 2) * 0.145, -0.56, 0.664),
    );
  return { group, well, lid };
}
const white = "#ddebff";
const input = chip(score.icons, white, -1),
  output = chip(score.check, white, -2);

function link(i, dir, col) {
  const x = (i - 2) * 2.4;
  const pts = Array.from({ length: 81 }, (_, n) => {
    const u = dir === 1 ? n / 80 : 1 - n / 80;
    return new T.Vector3(x * (0.072 + 0.928 * u * u * (3 - 2 * u)), dir * 2.66 * (1 - u), 0.046);
  });
  const curve = new T.CatmullRomCurve3(pts);
  const track = (radius, mat) => mount(scene, new T.TubeGeometry(curve, 96, radius, 8, false), mat, 0, 0, 0);
  track(0.055, groove).position.z = -0.045;
  const signal = track(0.029, light(col));
  const head = mount(scene, new T.SphereGeometry(0.07, 16, 12), light("#ffffff"), 0, 0, 0);
  radiance(head, 0, 0, 0.08, 1.1, col, 1);
  return (u) => {
    signal.geometry.setDrawRange(0, Math.floor(u * 96) * 8 * 6);
    head.visible = u > 0 && u < 1;
    head.position.copy(curve.getPointAt(u));
  };
}

const agents = score.colors.map((col, i) => ({
  ...chip(score.agents[i], col, i),
  inbound: link(i, 1, col),
  outbound: link(i, -1, col),
}));
function pose(obj, x, y, z, s, rotation = 0) {
  obj.group.position.set(x, y, z);
  obj.group.scale.setScalar(Math.max(0.0001, s));
  obj.group.rotation.z = rotation;
}

window.seekFrame = (frame) => {
  const t = frame / score.fps;
  const ease = (a, d) => T.MathUtils.smootherstep(t, a, a + d);
  const wide = ease(0.42, 1.5),
    end = ease(5.85, 1.6);
  const focal = 2.66 * (1 - wide - end);
  const distance = 16.7 - 10.2 * (1 - wide + end);
  const angle = 0.66 + 0.27 * (1 - wide + end);
  const orbit = -0.35 + 0.68 * ease(0, 8);
  camera.position.set(
    distance * Math.sin(angle) * Math.sin(orbit),
    focal - distance * Math.sin(angle) * Math.cos(orbit),
    0.38 + distance * Math.cos(angle),
  );
  camera.lookAt(0, focal, 0.38);
  pose(input, 0, 2.66, -0.17 * (ease(0.38, 0.19) - ease(0.57, 0.27)), 1);
  pose(output, 0, -2.66, 0, ease(5.2, 0.53));
  agents.forEach((agent, i) => {
    const { well, lid, inbound, outbound } = agent;
    const appear = ease(1.39 + 0.096 * i, 0.6);
    const charge = [2.58, 3.38, 4.18].reduce(
      (sum, a) => sum + ease(a + 0.103 * i, 0.19) - ease(a + 0.103 * i + 0.19, 0.39),
      0,
    );
    pose(agent, (i - 2) * 2.4, 0, (1 - appear) * 0.84 + charge * 0.24, appear, (1 - appear) * 0.38);
    lid.emissiveIntensity = 0.055 + charge * 0.19;
    well.material.opacity = 0.58 + charge * 0.42;
    inbound(ease(0.85 + 0.086 * i, 0.79));
    outbound(ease(4.48 + 0.085 * i, 0.79));
  });
  renderer.render(scene, camera);
};
window.seekFrame(0);
