import * as THREE from 'three';

const CELL_PX = 256;
const BORDER_RATIO = 0.05;
const BORDER_COLOR = '#0a0a0c';

const HAITI_IMAGE_URL = '/flags/haiti.png';
let haitiImagePromise = null;

function loadHaitiImage() {
  if (!haitiImagePromise) {
    haitiImagePromise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = HAITI_IMAGE_URL;
    });
  }
  return haitiImagePromise;
}

const GROUP_C_SOLIDS = {
  L: 0xe8c547,
  R: 0x5b6ee1,
};

const GROUP_C_FACE_LAYOUT = {
  U: 'fullFace',
  D: 'centerEmblem',
  F: 'centerEmblem',
  B: 'centerEmblem',
};

const FACE_CROP = {
  R: { mirrorX: true },
  L: { mirrorX: true },
};

let customMaterials = [];
let sharedPlaneGeometry = null;

function cellBorderPx() {
  return Math.round(CELL_PX * BORDER_RATIO);
}

function cellContentPx() {
  return CELL_PX - cellBorderPx() * 2;
}

function createGriddedFaceCanvas(n, paintCell) {
  const border = cellBorderPx();
  const content = cellContentPx();
  const size = CELL_PX * n;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = BORDER_COLOR;
  ctx.fillRect(0, 0, size, size);

  const centerCol = Math.floor(n / 2);
  const centerRow = Math.floor(n / 2);

  for (let row = 0; row < n; row += 1) {
    for (let col = 0; col < n; col += 1) {
      const x = col * CELL_PX + border;
      const y = row * CELL_PX + border;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, content, content);
      ctx.clip();
      paintCell(ctx, {
        col,
        row,
        n,
        x,
        y,
        content,
        faceSize: content * n,
        isCenter: col === centerCol && row === centerRow,
      });
      ctx.restore();
    }
  }

  return canvas;
}

function drawSaltireArm(ctx, x1, y1, x2, y2, wStart, wEnd = wStart) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len === 0) return;
  const px = -dy / len;
  const py = dx / len;
  const hwStart = wStart / 2;
  const hwEnd = wEnd / 2;
  ctx.beginPath();
  ctx.moveTo(x1 + px * hwStart, y1 + py * hwStart);
  ctx.lineTo(x2 + px * hwEnd, y2 + py * hwEnd);
  ctx.lineTo(x2 - px * hwEnd, y2 - py * hwEnd);
  ctx.lineTo(x1 - px * hwStart, y1 - py * hwStart);
  ctx.closePath();
  ctx.fill();
}

function isScotlandEdgeCenter(cell) {
  const centerCol = Math.floor(cell.n / 2);
  const centerRow = Math.floor(cell.n / 2);
  return (
    (cell.row === centerRow && cell.col !== centerCol)
    || (cell.col === centerCol && cell.row !== centerRow)
  );
}

function drawScotlandPattern(ctx, size) {
  ctx.fillStyle = '#005EB8';
  ctx.fillRect(0, 0, size, size);

  const band = size / 6.1;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#FFFFFF';
  drawSaltireArm(ctx, 0, 0, cx, cy, band);
  drawSaltireArm(ctx, cx, cy, size, size, band);
  drawSaltireArm(ctx, size, 0, cx, cy, band);
  drawSaltireArm(ctx, cx, cy, 0, size, band);
}

function paintScotlandCell(ctx, cell) {
  if (isScotlandEdgeCenter(cell)) {
    ctx.fillStyle = '#005EB8';
    ctx.fillRect(cell.x, cell.y, cell.content, cell.content);
    return;
  }

  ctx.translate(cell.x, cell.y);
  ctx.translate(-cell.col * cell.content, -cell.row * cell.content);
  drawScotlandPattern(ctx, cell.faceSize);
}

function drawMoroccoStar(ctx, cx, cy, outer, inner) {
  ctx.strokeStyle = '#006233';
  ctx.lineWidth = outer * 0.08;
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const outerAngle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const innerAngle = outerAngle + Math.PI / 5;
    ctx.lineTo(cx + Math.cos(outerAngle) * outer, cy + Math.sin(outerAngle) * outer);
    ctx.lineTo(cx + Math.cos(innerAngle) * inner, cy + Math.sin(innerAngle) * inner);
  }
  ctx.closePath();
  ctx.stroke();
}

function paintMoroccoCell(ctx, cell) {
  ctx.fillStyle = '#C1272D';
  ctx.fillRect(cell.x, cell.y, cell.content, cell.content);
  if (!cell.isCenter) return;

  const cx = cell.x + cell.content / 2;
  const cy = cell.y + cell.content / 2;
  drawMoroccoStar(ctx, cx, cy, cell.content * 0.38, cell.content * 0.14);
}

function drawBrazilEmblem(ctx, x, y, size) {
  const cx = x + size / 2;
  const cy = y + size / 2;
  ctx.fillStyle = '#FFDF00';
  ctx.beginPath();
  ctx.moveTo(cx, y + size * 0.06);
  ctx.lineTo(x + size * 0.94, cy);
  ctx.lineTo(cx, y + size * 0.94);
  ctx.lineTo(x + size * 0.06, cy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#002776';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = size * 0.04;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + size * 0.3, y + size * 0.58);
  ctx.quadraticCurveTo(x + size * 0.44, y + size * 0.42, x + size * 0.68, y + size * 0.44);
  ctx.stroke();
}

function paintBrazilCell(ctx, cell) {
  ctx.fillStyle = '#009739';
  ctx.fillRect(cell.x, cell.y, cell.content, cell.content);
  if (!cell.isCenter) return;
  drawBrazilEmblem(ctx, cell.x, cell.y, cell.content);
}

function drawHaitiCoatOfArms(ctx, x, y, w) {
  const cx = x + w / 2;
  const baseY = y + w * 0.82;
  const hillH = w * 0.12;

  ctx.fillStyle = '#016A16';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.12, baseY);
  ctx.quadraticCurveTo(cx, baseY - hillH, x + w * 0.88, baseY);
  ctx.lineTo(x + w * 0.88, y + w * 0.72);
  ctx.lineTo(x + w * 0.12, y + w * 0.72);
  ctx.closePath();
  ctx.fill();

  const trunkW = w * 0.028;
  const trunkTop = y + w * 0.22;
  ctx.fillStyle = '#5C3A1E';
  ctx.fillRect(cx - trunkW / 2, trunkTop, trunkW, baseY - hillH * 0.35 - trunkTop);

  ctx.strokeStyle = '#016A16';
  ctx.lineWidth = w * 0.014;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 3;
    const len = w * 0.11;
    ctx.beginPath();
    ctx.moveTo(cx, trunkTop + w * 0.04);
    ctx.quadraticCurveTo(
      cx + Math.cos(angle) * len * 0.55,
      trunkTop + w * 0.04 + Math.sin(angle) * len * 0.35,
      cx + Math.cos(angle) * len,
      trunkTop + w * 0.04 + Math.sin(angle) * len * 0.65,
    );
    ctx.stroke();
  }

  ctx.fillStyle = '#D21034';
  ctx.beginPath();
  ctx.moveTo(cx, y + w * 0.12);
  ctx.lineTo(cx + w * 0.05, y + w * 0.2);
  ctx.lineTo(cx, y + w * 0.19);
  ctx.lineTo(cx - w * 0.05, y + w * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#00209F';
  ctx.beginPath();
  ctx.arc(cx, y + w * 0.175, w * 0.028, Math.PI, 0);
  ctx.fill();

  const drawMiniFlag = (fx, fy, scale, flip) => {
    const fw = w * 0.055 * scale;
    const fh = w * 0.04 * scale;
    ctx.save();
    ctx.translate(fx, fy);
    if (flip) ctx.scale(-1, 1);
    ctx.fillStyle = '#00209F';
    ctx.fillRect(-fw / 2, -fh, fw, fh / 2);
    ctx.fillStyle = '#D21034';
    ctx.fillRect(-fw / 2, -fh / 2, fw, fh / 2);
    ctx.strokeStyle = '#FFD700';
    ctx.lineWidth = w * 0.004;
    ctx.strokeRect(-fw / 2, -fh, fw, fh);
    ctx.restore();
  };

  drawMiniFlag(x + w * 0.22, y + w * 0.42, 1, false);
  drawMiniFlag(x + w * 0.3, y + w * 0.36, 0.9, false);
  drawMiniFlag(x + w * 0.18, y + w * 0.5, 0.85, false);
  drawMiniFlag(x + w * 0.78, y + w * 0.42, 1, true);
  drawMiniFlag(x + w * 0.7, y + w * 0.36, 0.9, true);
  drawMiniFlag(x + w * 0.82, y + w * 0.5, 0.85, true);

  const drawCannon = (side) => {
    const sign = side === 'left' ? -1 : 1;
    const bx = cx + sign * w * 0.22;
    const by = baseY - hillH * 0.55;
    ctx.fillStyle = '#B8860B';
    ctx.beginPath();
    ctx.ellipse(bx, by, w * 0.045, w * 0.025, sign * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8B6914';
    ctx.fillRect(bx - sign * w * 0.01, by + w * 0.01, sign * w * 0.04, w * 0.035);
    ctx.beginPath();
    ctx.arc(bx + sign * w * 0.055, by, w * 0.012, 0, Math.PI * 2);
    ctx.fill();
  };

  drawCannon('left');
  drawCannon('right');

  ctx.fillStyle = '#D21034';
  ctx.fillRect(cx - w * 0.045, baseY - hillH * 0.42, w * 0.09, w * 0.055);
  ctx.fillStyle = '#FFD700';
  ctx.beginPath();
  ctx.ellipse(cx, baseY - hillH * 0.38, w * 0.055, w * 0.018, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFD700';
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.arc(x + w * 0.16 + i * w * 0.04, baseY - hillH * 0.15, w * 0.012, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + w * 0.66 + i * w * 0.04, baseY - hillH * 0.15, w * 0.012, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = w * 0.004;
  const bannerY = baseY - hillH * 0.02;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.18, bannerY);
  ctx.quadraticCurveTo(cx, bannerY + w * 0.04, x + w * 0.82, bannerY);
  ctx.lineTo(x + w * 0.82, bannerY + w * 0.05);
  ctx.quadraticCurveTo(cx, bannerY + w * 0.09, x + w * 0.18, bannerY + w * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#111111';
  ctx.font = `700 ${Math.round(w * 0.038)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText("L'UNION FAIT LA FORCE", cx, bannerY + w * 0.052);
}

function paintHaitiCell(ctx, cell, haitiImage) {
  const lastRow = cell.n - 1;

  if (cell.row === 0) {
    ctx.fillStyle = '#00209F';
    ctx.fillRect(cell.x, cell.y, cell.content, cell.content);
  } else if (cell.row === lastRow) {
    ctx.fillStyle = '#D21034';
    ctx.fillRect(cell.x, cell.y, cell.content, cell.content);
  } else {
    const mid = cell.y + cell.content / 2;
    ctx.fillStyle = '#00209F';
    ctx.fillRect(cell.x, cell.y, cell.content, cell.content / 2);
    ctx.fillStyle = '#D21034';
    ctx.fillRect(cell.x, mid, cell.content, cell.content / 2);
  }

  if (!cell.isCenter) return;

  if (haitiImage) {
    const panel = cell.content * 0.92;
    const px = cell.x + (cell.content - panel) / 2;
    const py = cell.y + (cell.content - panel) / 2;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(px, py, panel, panel);
    const sx = haitiImage.width / 3;
    const sy = haitiImage.height / 3;
    ctx.drawImage(haitiImage, sx, sy, sx, sy, px, py, panel, panel);
    return;
  }

  const panel = cell.content * 0.92;
  const px = cell.x + (cell.content - panel) / 2;
  const py = cell.y + (cell.content - panel) / 2;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(px, py, panel, panel);
  drawHaitiCoatOfArms(ctx, px, py, panel);
}

function createFaceCanvas(face, n, haitiImage = null) {
  const layout = GROUP_C_FACE_LAYOUT[face];
  if (layout === 'fullFace') {
    return createGriddedFaceCanvas(n, paintScotlandCell);
  }
  if (face === 'F') {
    return createGriddedFaceCanvas(n, paintMoroccoCell);
  }
  if (face === 'D') {
    return createGriddedFaceCanvas(n, paintBrazilCell);
  }
  if (face === 'B') {
    return createGriddedFaceCanvas(n, (ctx, cell) => paintHaitiCell(ctx, cell, haitiImage));
  }
  return createGriddedFaceCanvas(n, paintScotlandCell);
}

function layerIndex(value, layerCoords) {
  const idx = layerCoords.indexOf(value);
  return idx < 0 ? 0 : idx;
}

export function getFaceGrid(face, x, y, z, layerCoords) {
  const last = layerCoords.length - 1;
  const ix = layerIndex(x, layerCoords);
  const iy = layerIndex(y, layerCoords);
  const iz = layerIndex(z, layerCoords);

  switch (face) {
    case 'U':
      return { col: ix, row: iz };
    case 'D':
      return { col: ix, row: last - iz };
    case 'F':
      return { col: ix, row: last - iy };
    case 'B':
      return { col: ix, row: last - iy };
    case 'R':
      return { col: last - iz, row: last - iy };
    case 'L':
      return { col: iz, row: last - iy };
    default:
      return { col: 0, row: 0 };
  }
}

function disposeCustomMaterials() {
  for (const material of customMaterials) {
    if (material.map) material.map.dispose();
    material.dispose();
  }
  customMaterials = [];
}

function cropGridCell(sourceCanvas, col, row, cellPx, cropOptions = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = cellPx;
  canvas.height = cellPx;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    sourceCanvas,
    col * cellPx,
    row * cellPx,
    cellPx,
    cellPx,
    0,
    0,
    cellPx,
    cellPx,
  );

  if (cropOptions.mirrorX || cropOptions.mirrorY) {
    const mirrored = document.createElement('canvas');
    mirrored.width = cellPx;
    mirrored.height = cellPx;
    const mctx = mirrored.getContext('2d');
    mctx.imageSmoothingEnabled = false;
    mctx.translate(cropOptions.mirrorX ? cellPx : 0, cropOptions.mirrorY ? cellPx : 0);
    mctx.scale(cropOptions.mirrorX ? -1 : 1, cropOptions.mirrorY ? -1 : 1);
    mctx.drawImage(canvas, 0, 0);
    return mirrored;
  }

  return canvas;
}

function makeSliceMaterial(sourceCanvas, col, row, cellPx, face, templateMaterial, renderer) {
  const sliceCanvas = cropGridCell(sourceCanvas, col, row, cellPx, FACE_CROP[face] || {});
  const texture = new THREE.CanvasTexture(sliceCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  const material = templateMaterial.clone();
  material.map = texture;
  material.color.set(0xffffff);
  material.needsUpdate = true;
  customMaterials.push(material);
  return material;
}

export function restoreThemeMaterials(stickers, baseMaterials) {
  disposeCustomMaterials();

  if (sharedPlaneGeometry) {
    sharedPlaneGeometry.dispose();
    sharedPlaneGeometry = null;
  }

  for (const material of Object.values(baseMaterials)) {
    material.map = null;
    material.needsUpdate = true;
  }

  for (const sticker of stickers) {
    if (sticker.savedGeometry) {
      sticker.mesh.geometry = sticker.savedGeometry;
    }
    sticker.mesh.material = baseMaterials[sticker.face];
  }
}

export async function applyGroupCTheme({ stickers, n, baseMaterials, renderer, stickerSize }) {
  disposeCustomMaterials();

  if (sharedPlaneGeometry) {
    sharedPlaneGeometry.dispose();
  }
  sharedPlaneGeometry = new THREE.PlaneGeometry(stickerSize, stickerSize);
  const planeGeometry = sharedPlaneGeometry;

  const haitiImage = await loadHaitiImage();
  const faceCanvases = {};
  for (const face of Object.keys(GROUP_C_FACE_LAYOUT)) {
    faceCanvases[face] = createFaceCanvas(face, n, haitiImage);
  }

  const solidMaterials = {};
  for (const [face, color] of Object.entries(GROUP_C_SOLIDS)) {
    const material = baseMaterials[face].clone();
    material.map = null;
    material.color.set(color);
    material.needsUpdate = true;
    solidMaterials[face] = material;
    customMaterials.push(material);
  }

  for (const sticker of stickers) {
    if (GROUP_C_FACE_LAYOUT[sticker.face]) {
      if (!sticker.savedGeometry) {
        sticker.savedGeometry = sticker.mesh.geometry;
      }
      sticker.mesh.geometry = planeGeometry;
      sticker.mesh.material = makeSliceMaterial(
        faceCanvases[sticker.face],
        sticker.gridCol,
        sticker.gridRow,
        CELL_PX,
        sticker.face,
        baseMaterials[sticker.face],
        renderer,
      );
    } else {
      sticker.mesh.material = solidMaterials[sticker.face];
    }
  }
}

export const GROUP_C_THEME_NAME = 'groupc';
