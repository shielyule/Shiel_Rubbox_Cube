import './styles.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  applyGroupCTheme,
  getFaceGrid,
  GROUP_C_THEME_NAME,
  restoreThemeMaterials,
} from './groupCFlags.js';

const TEST_MODE = location.hash === '#test';

const DEFAULTS = {
  size: 3,
  speed: 180,
  scrambleLen: 25,
  stickerSize: 0.84,
  gap: 1.0,
  rotate: 0,
  fov: 40,
  volume: 35,
  theme: GROUP_C_THEME_NAME,
};

const SETTINGS_KEY = 'shiels-rubbox-settings';
const BESTS_KEY = 'shiels-rubbox-best-times';

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return { ...fallback, ...JSON.parse(raw) };
  } catch {
    /* private mode or blocked storage */
  }
  return { ...fallback };
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

const settings = loadJSON(SETTINGS_KEY, DEFAULTS);
const bests = loadJSON(BESTS_KEY, {});
function persistSettings() {
  saveJSON(SETTINGS_KEY, settings);
}

const THEMES = {
  classic: { U: 0xffffff, D: 0xffd500, F: 0x009b48, B: 0x0046ad, R: 0xb71234, L: 0xff5800 },
  pastel: { U: 0xfdfdfd, D: 0xffe066, F: 0x8fd9a8, B: 0x7fb3ff, R: 0xff8a8a, L: 0xffbe76 },
  neon: { U: 0xeaeaea, D: 0xfff200, F: 0x00ff85, B: 0x00b3ff, R: 0xff0055, L: 0xff7700 },
  ocean: { U: 0xe0fbfc, D: 0xffd166, F: 0x06d6a0, B: 0x118ab2, R: 0xef476f, L: 0xf78c6b },
};

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(settings.fov, innerWidth / innerHeight, 0.1, 200);
camera.position.set(4.6, 4.2, 6.4);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.85));
const lightDefs = [
  [5, 8, 6, 1.4],
  [-6, 4, -4, 0.8],
  [3, -6, 5, 0.6],
  [-4, -3, -7, 0.5],
];
for (const [x, y, z, i] of lightDefs) {
  const d = new THREE.DirectionalLight(0xffffff, i);
  d.position.set(x, y, z);
  scene.add(d);
}

const FACE_DEFS = [
  { dir: new THREE.Vector3(1, 0, 0), name: 'R' },
  { dir: new THREE.Vector3(-1, 0, 0), name: 'L' },
  { dir: new THREE.Vector3(0, 1, 0), name: 'U' },
  { dir: new THREE.Vector3(0, -1, 0), name: 'D' },
  { dir: new THREE.Vector3(0, 0, 1), name: 'F' },
  { dir: new THREE.Vector3(0, 0, -1), name: 'B' },
];

const bodyMaterial = new THREE.MeshStandardMaterial({
  color: 0x0a0a0c,
  roughness: 0.45,
  metalness: 0.1,
});
const bodyGeometry = new RoundedBoxGeometry(0.96, 0.96, 0.96, 4, 0.07);

function roundedRectShape(size, radius) {
  const h = size / 2;
  const r = radius;
  const s = new THREE.Shape();
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

function makeStickerGeometry(size) {
  return new THREE.ShapeGeometry(roundedRectShape(size, Math.min(0.12, size * 0.14)), 6);
}

let stickerGeometry = makeStickerGeometry(settings.stickerSize);

const stickerMaterials = {};
for (const f of FACE_DEFS) {
  stickerMaterials[f.name] = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.0 });
}

function applyTheme(name) {
  restoreThemeMaterials(stickers, stickerMaterials);

  if (name === GROUP_C_THEME_NAME) {
    void applyGroupCTheme({
      stickers,
      n: settings.size,
      baseMaterials: stickerMaterials,
      renderer,
      stickerSize: settings.stickerSize,
    });
    return;
  }

  const t = THEMES[name] || THEMES.classic;
  for (const f of FACE_DEFS) stickerMaterials[f.name].color.set(t[f.name]);
}

let cubelets = [];
let stickers = [];
let layerCoords = [];
let halfSpan = 1;

function orientSticker(mesh, dir) {
  if (dir.x === 1) mesh.rotation.y = Math.PI / 2;
  if (dir.x === -1) mesh.rotation.y = -Math.PI / 2;
  if (dir.y === 1) mesh.rotation.x = -Math.PI / 2;
  if (dir.y === -1) mesh.rotation.x = Math.PI / 2;
  if (dir.z === -1) mesh.rotation.y = Math.PI;
}

function buildCube() {
  for (const c of cubelets) scene.remove(c);
  cubelets = [];
  stickers = [];
  const n = settings.size;
  halfSpan = (n - 1) / 2;
  layerCoords = [];
  for (let i = 0; i < n; i += 1) layerCoords.push(i - halfSpan);
  for (const x of layerCoords) {
    for (const y of layerCoords) {
      for (const z of layerCoords) {
        if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < halfSpan) continue;
        const group = new THREE.Group();
        group.position.set(x, y, z);
        group.scale.setScalar(settings.gap);
        const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        body.userData.cubelet = group;
        group.add(body);
        for (const f of FACE_DEFS) {
          if (x * f.dir.x + y * f.dir.y + z * f.dir.z !== halfSpan) continue;
          const { col, row } = getFaceGrid(f.name, x, y, z, layerCoords);
          const sticker = new THREE.Mesh(stickerGeometry, stickerMaterials[f.name]);
          sticker.position.copy(f.dir).multiplyScalar(0.482);
          orientSticker(sticker, f.dir);
          sticker.userData.cubelet = group;
          group.add(sticker);
          stickers.push({
            cubelet: group,
            normal: f.dir.clone(),
            face: f.name,
            mesh: sticker,
            gridCol: col,
            gridRow: row,
          });
        }
        scene.add(group);
        cubelets.push(group);
      }
    }
  }

  applyTheme(settings.theme);
}
buildCube();

function roundHalf(v) {
  return Math.round(v * 2) / 2;
}

function clampLayer(v) {
  return Math.max(-halfSpan, Math.min(halfSpan, roundHalf(v)));
}

let audioCtx = null;
function clickSound() {
  if (TEST_MODE || settings.volume <= 0) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(170 + Math.random() * 50, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.07);
    const vol = 0.5 * (settings.volume / 100);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  } catch {
    /* audio unavailable */
  }
}

let dragInfo = null;
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

function setPointer(e) {
  pointerNDC.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
}

function raycastCube(e) {
  setPointer(e);
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(cubelets, true);
  return hits.length ? hits[0] : null;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (busy()) return;
  const hit = raycastCube(e);
  if (!hit) return;
  controls.enabled = false;
  const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  normal.set(Math.round(normal.x), Math.round(normal.y), Math.round(normal.z));
  if (Math.abs(normal.x) + Math.abs(normal.y) + Math.abs(normal.z) !== 1) {
    controls.enabled = true;
    return;
  }
  dragInfo = {
    cubelet: hit.object.userData.cubelet,
    point: hit.point.clone(),
    normal,
    startX: e.clientX,
    startY: e.clientY,
    plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, hit.point),
    done: false,
  };
});

window.addEventListener('pointermove', (e) => {
  if (!dragInfo || dragInfo.done) return;
  const dx = e.clientX - dragInfo.startX;
  const dy = e.clientY - dragInfo.startY;
  if (dx * dx + dy * dy < 64) return;
  setPointer(e);
  raycaster.setFromCamera(pointerNDC, camera);
  const p2 = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(dragInfo.plane, p2)) return;
  const v = p2.sub(dragInfo.point);
  if (v.lengthSq() < 1e-6) return;
  const cross = new THREE.Vector3().crossVectors(dragInfo.normal, v);
  const comps = { x: cross.x, y: cross.y, z: cross.z };
  let axis = 'x';
  for (const a of ['y', 'z']) {
    if (Math.abs(comps[a]) > Math.abs(comps[axis])) axis = a;
  }
  const axisVec = new THREE.Vector3(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0);
  const dir = Math.sign(new THREE.Vector3().crossVectors(axisVec, dragInfo.point).dot(v)) || 1;
  const layer = clampLayer(dragInfo.cubelet.position[axis]);
  dragInfo.done = true;
  userMove({ axis, layer, dir });
});

window.addEventListener('pointerup', () => {
  dragInfo = null;
  controls.enabled = true;
});

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.autoRotate = settings.rotate > 0;
controls.autoRotateSpeed = settings.rotate;

const queue = [];
let current = null;
let pivot = null;
let history = [];
let solving = false;
let scrambling = false;

function busy() {
  return solving || scrambling || current !== null || queue.length > 0;
}

function enqueue(move) {
  queue.push(move);
  startNext();
  updateButtons();
}

function startNext() {
  if (current || queue.length === 0) return;
  current = queue.shift();
  pivot = new THREE.Group();
  scene.add(pivot);
  scene.updateMatrixWorld(true);
  current.cubies = cubelets.filter((c) => roundHalf(c.position[current.axis]) === current.layer);
  for (const c of current.cubies) pivot.attach(c);
  current.t0 = performance.now();
  if (TEST_MODE) finishMove();
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function snap(c) {
  c.position.set(roundHalf(c.position.x), roundHalf(c.position.y), roundHalf(c.position.z));
  const m = new THREE.Matrix4().makeRotationFromQuaternion(c.quaternion);
  for (let i = 0; i < 16; i += 1) m.elements[i] = Math.round(m.elements[i]);
  c.quaternion.setFromRotationMatrix(m);
}

function finishMove() {
  pivot.rotation[current.axis] = current.dir * Math.PI / 2;
  scene.updateMatrixWorld(true);
  for (const c of current.cubies) {
    scene.attach(c);
    snap(c);
  }
  scene.remove(pivot);
  pivot = null;
  const mv = current;
  current = null;
  if (mv.record !== false) history.push({ axis: mv.axis, layer: mv.layer, dir: mv.dir });
  clickSound();
  if (mv.onDone) mv.onDone();
  if (queue.length === 0 && !scrambling && !solving) checkSolved();
  startNext();
  updateButtons();
}

function isSolved() {
  const faceColor = {};
  const n = new THREE.Vector3();
  for (const s of stickers) {
    n.copy(s.normal).applyQuaternion(s.cubelet.quaternion);
    const key = `${Math.round(n.x)},${Math.round(n.y)},${Math.round(n.z)}`;
    if (faceColor[key] === undefined) faceColor[key] = s.face;
    else if (faceColor[key] !== s.face) return false;
  }
  return true;
}

const moveCountEl = document.getElementById('moveCount');
const timerEl = document.getElementById('timer');
const bestEl = document.getElementById('best');
const banner = document.getElementById('banner');
const bannerText = banner.querySelector('div');
const scrambleBtn = document.getElementById('scrambleBtn');
const solveBtn = document.getElementById('solveBtn');
const undoBtn = document.getElementById('undoBtn');
const resetBtn = document.getElementById('resetBtn');
const gearBtn = document.getElementById('gearBtn');
const panel = document.getElementById('panel');

let moveCount = 0;
let scrambled = false;
let timerStart = null;
let timerStopped = 0;

function setMoves(n) {
  moveCount = n;
  moveCountEl.textContent = n;
}

function formatTime(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function updateBestDisplay() {
  const b = bests[String(settings.size)];
  bestEl.textContent = b ? formatTime(b) : '—';
}
updateBestDisplay();

function resetStats() {
  setMoves(0);
  timerStart = null;
  timerStopped = 0;
  timerEl.textContent = '0:00';
}

function updateButtons() {
  const b = busy();
  scrambleBtn.disabled = b;
  solveBtn.disabled = b || history.length === 0;
  undoBtn.disabled = b || history.length === 0;
  resetBtn.disabled = b;
}

function userMove({ axis, layer, dir }) {
  if (solving || scrambling || queue.length > 6) return;
  setMoves(moveCount + 1);
  enqueue({ axis, layer, dir, duration: settings.speed });
}

function undo() {
  if (busy() || history.length === 0) return;
  const mv = history.pop();
  setMoves(Math.max(0, moveCount - 1));
  enqueue({ axis: mv.axis, layer: mv.layer, dir: -mv.dir, duration: settings.speed, record: false });
}

function checkSolved() {
  if (!isSolved()) return;
  if (scrambled) {
    scrambled = false;
    timerStopped = timerStart ? performance.now() - timerStart : 0;
    timerStart = null;
    history = [];
    let text = timerStopped > 0 ? `Solved in ${formatTime(timerStopped)} 🎉` : 'Solved! 🎉';
    const key = String(settings.size);
    if (timerStopped > 0 && (!bests[key] || timerStopped < bests[key])) {
      bests[key] = timerStopped;
      saveJSON(BESTS_KEY, bests);
      updateBestDisplay();
      text += ' New best!';
    }
    bannerText.textContent = text;
    banner.classList.remove('show');
    void banner.offsetWidth;
    banner.classList.add('show');
  }
}

scrambleBtn.addEventListener('click', () => {
  if (busy()) return;
  scrambling = true;
  resetStats();
  const axes = ['x', 'y', 'z'];
  const duration = Math.max(50, settings.speed * 0.55);
  let prev = null;
  const moves = [];
  while (moves.length < settings.scrambleLen) {
    const axis = axes[Math.floor(Math.random() * axes.length)];
    const layer = layerCoords[Math.floor(Math.random() * layerCoords.length)];
    if (prev && prev.axis === axis && prev.layer === layer) continue;
    const mv = { axis, layer, dir: Math.random() < 0.5 ? 1 : -1, duration };
    moves.push(mv);
    prev = mv;
  }
  moves[moves.length - 1].onDone = () => {
    scrambling = false;
    scrambled = true;
    timerStart = performance.now();
  };
  for (const mv of moves) enqueue(mv);
});

solveBtn.addEventListener('click', () => {
  if (busy() || history.length === 0) return;
  solving = true;
  const duration = Math.max(60, settings.speed * 0.6);
  const inverse = history.slice().reverse().map((mv) => ({
    axis: mv.axis,
    layer: mv.layer,
    dir: -mv.dir,
    duration,
    record: false,
  }));
  history = [];
  inverse[inverse.length - 1].onDone = () => {
    solving = false;
    scrambled = false;
    resetStats();
  };
  for (const mv of inverse) enqueue(mv);
});

undoBtn.addEventListener('click', undo);

resetBtn.addEventListener('click', () => {
  if (busy()) return;
  buildCube();
  history = [];
  scrambled = false;
  resetStats();
});

gearBtn.addEventListener('click', () => panel.classList.toggle('open'));

const KEY_MOVES = {
  u: () => ({ axis: 'y', layer: halfSpan, dir: -1 }),
  d: () => ({ axis: 'y', layer: -halfSpan, dir: 1 }),
  r: () => ({ axis: 'x', layer: halfSpan, dir: -1 }),
  l: () => ({ axis: 'x', layer: -halfSpan, dir: 1 }),
  f: () => ({ axis: 'z', layer: halfSpan, dir: -1 }),
  b: () => ({ axis: 'z', layer: -halfSpan, dir: 1 }),
};

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'z') {
    undo();
    return;
  }
  const getMove = KEY_MOVES[k];
  if (!getMove) return;
  const mv = getMove();
  userMove({ axis: mv.axis, layer: mv.layer, dir: e.shiftKey ? -mv.dir : mv.dir });
});

function setCubeSize(n) {
  settings.size = n;
  buildCube();
  history = [];
  scrambled = false;
  solving = false;
  scrambling = false;
  queue.length = 0;
  resetStats();
  updateBestDisplay();
  updateButtons();
  fitCameraToCube();
  persistSettings();
}

function fitCameraToCube() {
  const dist = 8.6 * (settings.size / 3) ** 0.85;
  camera.position.setLength(dist);
  controls.minDistance = settings.size * 1.7;
  controls.maxDistance = settings.size * 6;
}
fitCameraToCube();

function applyStickerSize(v) {
  const old = stickerGeometry;
  stickerGeometry = makeStickerGeometry(v);
  for (const s of stickers) s.mesh.geometry = stickerGeometry;
  old.dispose();
}

function bindSlider(key, format, onChange) {
  const slider = document.getElementById(`s-${key}`);
  const label = document.getElementById(`v-${key}`);
  slider.value = settings[key];
  label.textContent = format(settings[key]);
  slider.addEventListener('input', () => {
    const v = parseFloat(slider.value);
    if (onChange(v) === false) {
      slider.value = settings[key];
      label.textContent = format(settings[key]);
      return;
    }
    settings[key] = v;
    label.textContent = format(v);
    persistSettings();
  });
}

bindSlider('size', (v) => `${v}×${v}`, (v) => {
  if (busy()) return false;
  if (v !== settings.size) {
    settings.size = v;
    setCubeSize(v);
  }
});
bindSlider('speed', (v) => `${v} ms`, () => {});
bindSlider('scrambleLen', (v) => `${v}`, () => {});
bindSlider('stickerSize', (v) => v.toFixed(2), (v) => applyStickerSize(v));
bindSlider('gap', (v) => `${Math.round((1 - v) * 100)}%`, (v) => {
  for (const c of cubelets) c.scale.setScalar(v);
});
bindSlider('rotate', (v) => (v === 0 ? 'Off' : `${v.toFixed(1)}×`), (v) => {
  controls.autoRotate = v > 0;
  controls.autoRotateSpeed = v;
});
bindSlider('fov', (v) => `${v}°`, (v) => {
  camera.fov = v;
  camera.updateProjectionMatrix();
});
bindSlider('volume', (v) => `${v}%`, () => {});

const themeSelect = document.getElementById('s-theme');
themeSelect.value = settings.theme;
themeSelect.addEventListener('change', () => {
  settings.theme = themeSelect.value;
  applyTheme(settings.theme);
  persistSettings();
});

function animate(now) {
  requestAnimationFrame(animate);
  if (current) {
    const t = Math.min(1, (now - current.t0) / current.duration);
    pivot.rotation[current.axis] = easeInOutCubic(t) * current.dir * (Math.PI / 2);
    if (t >= 1) finishMove();
  }
  if (timerStart) timerEl.textContent = formatTime(now - timerStart);
  updateButtons();
  controls.update();
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

if (TEST_MODE) {
  const waitIdle = () =>
    new Promise((res) => {
      const id = setInterval(() => {
        if (!busy()) {
          clearInterval(id);
          res();
        }
      }, 50);
    });
  const assert = (cond, msg) => {
    if (!cond) throw new Error(msg);
  };
  (async () => {
    await new Promise((r) => setTimeout(r, 200));
    setCubeSize(3);
    assert(isSolved(), 'cube should start solved');

    userMove({ axis: 'x', layer: 1, dir: -1 });
    await waitIdle();
    assert(!isSolved(), 'cube should be unsolved after R');
    undo();
    await waitIdle();
    assert(isSolved(), 'undo should restore the cube');
    assert(history.length === 0, 'undo should clear the single-move history');

    assert(!scrambleBtn.disabled, 'scramble button should be enabled when idle');
    scrambleBtn.click();
    await waitIdle();
    assert(!isSolved(), 'cube should be unsolved after scramble');
    assert(
      history.length === settings.scrambleLen,
      `history should hold ${settings.scrambleLen} scramble moves, got ${history.length}`,
    );
    assert(!solveBtn.disabled, 'solve button should be enabled after scramble');
    solveBtn.click();
    await waitIdle();
    assert(isSolved(), 'solve should restore the cube');
    assert(history.length === 0, 'history should be empty after solve');

    for (const n of [2, 4, 5]) {
      setCubeSize(n);
      assert(isSolved(), `${n}x${n} should start solved`);
      assert(
        cubelets.length === n * n * n - Math.max(0, (n - 2) ** 3),
        `${n}x${n} should have the right cubelet count`,
      );
      assert(!scrambleBtn.disabled, `${n}x${n} scramble button should be enabled`);
      scrambleBtn.click();
      await waitIdle();
      assert(!isSolved(), `${n}x${n} should be unsolved after scramble`);
      assert(!solveBtn.disabled, `${n}x${n} solve button should be enabled`);
      solveBtn.click();
      await waitIdle();
      assert(isSolved(), `${n}x${n} solve should restore the cube`);
    }
    setCubeSize(3);
    panel.style.transition = 'none';
    panel.classList.add('open');
    console.log('TEST PASS');
  })().catch((e) => console.log(`TEST FAIL: ${e.message}`));
}
