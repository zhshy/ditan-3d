/* =========================================================================
   殿堂 · 院落 · 坛墙 · 园路
   ========================================================================= */

/* ── 屋面构造 ─────────────────────────────────────────────────────────── */
/* 把一组坡面（世界坐标）拼成一张瓦面，UV 按实际尺寸铺，瓦垄不会被拉扁 */
function addRoof(faces, key = 'green', tile = 1.45) {
  const pos = [], uvs = [];
  const tri = (p, q, r, up, uq, ur) => {
    pos.push(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2]);
    uvs.push(up[0], up[1], uq[0], uq[1], ur[0], ur[1]);
  };
  for (const f of faces) {
    const [a, b, c, d] = f;
    if (!d) {
      const uLen = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / tile;
      tri(a, b, c, [0, 0], [uLen, 0], [uLen * 0.5, uLen * 0.4]);
      continue;
    }
    const uLen = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / tile;
    const vLen = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) / tile;
    const A = [0, 0], B = [uLen, 0], C = [uLen, vLen], D = [0, vLen];
    tri(a, b, c, A, B, C);
    tri(a, c, d, A, C, D);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  BATCH[key].push(g);
}

/* 绕 Y 轴旋转 + 平移 */
function xform(faces, x, y, z, rotY = 0) {
  const c = Math.cos(rotY), s = Math.sin(rotY);
  return faces.map((f) => f.map((p) => [
    p[0] * c + p[2] * s + x,
    p[1] + y,
    -p[0] * s + p[2] * c + z,
  ]));
}

/* 歇山：下檐四面坡 + 上檐两坡 + 两端山花 */
function xieshanFaces(w, d, h) {
  const hw = w / 2, hd = d / 2;
  const y1 = h * 0.46;
  const hw1 = w * 0.36, hd1 = d * 0.25;
  return [
    // 下檐
    [[-hw, 0, hd], [hw, 0, hd], [hw1, y1, hd1], [-hw1, y1, hd1]],
    [[hw, 0, -hd], [-hw, 0, -hd], [-hw1, y1, -hd1], [hw1, y1, -hd1]],
    [[-hw, 0, -hd], [-hw, 0, hd], [-hw1, y1, hd1], [-hw1, y1, -hd1]],
    [[hw, 0, hd], [hw, 0, -hd], [hw1, y1, -hd1], [hw1, y1, hd1]],
    // 上檐
    [[-hw1, y1, hd1], [hw1, y1, hd1], [hw1, h, 0], [-hw1, h, 0]],
    [[hw1, y1, -hd1], [-hw1, y1, -hd1], [-hw1, h, 0], [hw1, h, 0]],
    // 山花
    [[-hw1, y1, -hd1], [-hw1, y1, hd1], [-hw1, h, 0]],
    [[hw1, y1, hd1], [hw1, y1, -hd1], [hw1, h, 0]],
  ];
}

/* 庑殿 */
function hipFaces(w, d, h, ridgeFrac = 0.45) {
  const hw = w / 2, hd = d / 2, hw2 = w * ridgeFrac / 2;
  return [
    [[-hw, 0, hd], [hw, 0, hd], [hw2, h, 0], [-hw2, h, 0]],
    [[hw, 0, -hd], [-hw, 0, -hd], [-hw2, h, 0], [hw2, h, 0]],
    [[-hw, 0, -hd], [-hw, 0, hd], [-hw2, h, 0]],
    [[hw, 0, hd], [hw, 0, -hd], [hw2, h, 0]],
  ];
}

/* 悬山 / 硬山 */
function gableFaces(w, d, h) {
  const hw = w / 2, hd = d / 2;
  return [
    [[-hw, 0, hd], [hw, 0, hd], [hw, h, 0], [-hw, h, 0]],
    [[hw, 0, -hd], [-hw, 0, -hd], [-hw, h, 0], [hw, h, 0]],
    [[-hw, 0, -hd], [-hw, 0, hd], [-hw, h, 0]],
    [[hw, 0, hd], [hw, 0, -hd], [hw, h, 0]],
  ];
}

/* 盝顶：四坡收顶，顶上平（井亭） */
function luFaces(w, d, h) {
  const hw = w / 2, hd = d / 2, hw1 = w * 0.18, hd1 = d * 0.18;
  return [
    [[-hw, 0, hd], [hw, 0, hd], [hw1, h, hd1], [-hw1, h, hd1]],
    [[hw, 0, -hd], [-hw, 0, -hd], [-hw1, h, -hd1], [hw1, h, -hd1]],
    [[-hw, 0, -hd], [-hw, 0, hd], [-hw1, h, hd1], [-hw1, h, -hd1]],
    [[hw, 0, hd], [hw, 0, -hd], [hw1, h, -hd1], [hw1, h, hd1]],
    [[-hw1, h, -hd1], [-hw1, h, hd1], [hw1, h, hd1], [hw1, h, -hd1]],
  ];
}

/* 屋脊（歇山 / 庑殿的正脊） */
function addRidge(x, y, z, len, rotY, key = 'green', h = 0.42) {
  addGeo(key, slab(len, h, 0.36, [Math.max(2, Math.round(len / 2)), 1, 1]), x, y + h / 2, z, 0.8, rotY);
  // 两端鸱吻
  const c = Math.cos(rotY), s = Math.sin(rotY);
  for (const sx of [-1, 1]) {
    const px = sx * len / 2;
    addGeo(key, slab(0.42, h * 1.5, 0.5), x + px * c, y + h * 0.78, z - px * s, 0.6, rotY);
  }
}

/**
 * 一座殿：台基 + 红墙身 + 门窗 + 屋顶。
 * 默认正面朝 -Z（北）。
 */
function hall(o) {
  const { x, z, w, d, h, rotY = 0 } = o;
  const plinth = o.plinth ?? 1.0;
  const roofH = o.roofH ?? Math.min(w, d) * 0.34;
  const roofKey = o.roofKey ?? 'green';
  const bodyKey = o.bodyKey ?? 'red';
  const type = o.roof ?? 'xieshan';

  // 台基
  addBox('marble', w + 2.6, plinth, d + 2.2, x, plinth / 2, z, 2.2, rotY);
  // 台明（压面）
  addBox('marble', w + 3.0, 0.14, d + 2.6, x, plinth - 0.07, z, 2.0, rotY);

  // 墙身
  addBox(bodyKey, w, h, d, x, plinth + h / 2, z, 3.0, rotY);

  // 门窗：正面按开间均分
  if (o.doors !== false) {
    const bays = o.bays ?? Math.max(3, Math.round(w / 4));
    const c = Math.cos(rotY), s = Math.sin(rotY);
    for (let i = 0; i < bays; i++) {
      const px = -w / 2 + (i + 0.5) * (w / bays);
      const isMid = i === Math.floor(bays / 2);
      const dw = (w / bays) * 0.66;
      const dh = isMid ? h * 0.72 : h * 0.56;
      const wx = x + px * c + (d / 2 + 0.06) * s;
      const wz = z - px * s + (d / 2 + 0.06) * c;
      addGeo('darkWood', slab(dw, dh, 0.1, [1, 4, 1]),
        wx, plinth + dh / 2 + 0.05, wz, 1.0, rotY);
      // 槛窗上方的横披
      addGeo('wood', slab(dw, h * 0.14, 0.08, [1, 1, 1]),
        wx, plinth + dh + 0.05 + h * 0.08, wz, 1.0, rotY);
    }
    // 檐柱
    const cols = bays + 1;
    for (let i = 0; i < cols; i++) {
      const px = -w / 2 + i * (w / bays);
      const wx = x + px * c + (d / 2 + 0.16) * s;
      const wz = z - px * s + (d / 2 + 0.16) * c;
      addGeo('wood', slab(0.34, h, 0.34, [1, 3, 1]),
        wx, plinth + h / 2, wz, 2.0, rotY);
    }
  }

  // 屋顶
  let faces;
  if (type === 'xieshan') faces = xieshanFaces(w + 2.4, d + 2.0, roofH);
  else if (type === 'hip') faces = hipFaces(w + 2.4, d + 2.0, roofH);
  else if (type === 'lu') faces = luFaces(w + 2.0, d + 2.0, roofH);
  else faces = gableFaces(w + 1.8, d + 1.6, roofH);
  addRoof(xform(faces, x, plinth + h, z, rotY), roofKey);

  // 正脊
  if (type === 'xieshan') addRidge(x, plinth + h + roofH - 0.05, z, w * 0.72, rotY, roofKey);
  if (type === 'hip') addRidge(x, plinth + h + roofH - 0.05, z, w * 0.45, rotY, roofKey);
  if (type === 'gable') addRidge(x, plinth + h + roofH - 0.05, z, w + 1.8, rotY, roofKey, 0.34);
}

/* 院墙 */
function yardWalls({ x0, x1, z0, z1, h = 3.0, thick = 0.7, capKey = 'green', gate = null }) {
  const W = x1 - x0, D = z1 - z0;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;

  // 北墙
  if (gate && gate.side === 'n') {
    const gl = gate.w;
    wallRun(x0 + (W - gl) / 4, z0, (W - gl) / 2, h, thick, 0, capKey);
    wallRun(x1 - (W - gl) / 4, z0, (W - gl) / 2, h, thick, 0, capKey);
  } else {
    wallRun(cx, z0, W, h, thick, 0, capKey);
  }
  // 南墙
  wallRun(cx, z1, W, h, thick, 0, capKey);
  // 东西墙
  wallRun(x0, cz, D, h, thick, Math.PI / 2, capKey);
  wallRun(x1, cz, D, h, thick, Math.PI / 2, capKey);
}

/* 琉璃门（院门）：黄/绿琉璃顶 + 方券洞 */
function yardGate(x, z, w, h, rotY, capKey = 'yellow', depth = 4.2) {
  const c = Math.cos(rotY), s = Math.sin(rotY);
  addBox('red', w, h, depth, x, h / 2, z, 3.0, rotY);
  // 券洞开在正面（局部 +Z）
  const fx = x + (depth / 2 - 0.02) * s;
  const fz = z + (depth / 2 - 0.02) * c;
  addGeo('darkWood', slab(w * 0.42, h * 0.66, 0.14), fx, h * 0.33, fz, 1.0, rotY);
  addGeo('darkWood', slab(w * 0.42, h * 0.16, 0.14), fx, h * 0.66 + h * 0.08, fz, 1.0, rotY);
  // 顶
  addRoof(xform(xieshanFaces(w + 1.8, depth + 1.4, h * 0.5), x, h, z, rotY), capKey);
  addRidge(x, h + h * 0.5 - 0.02, z, (w + 1.8) * 0.72, rotY, capKey, 0.3);
}

/* ═══════════════════════════════════════════════════════════════════════
   皇祇室：方泽坛南，坐南朝北，面阔五间、进深三间，歇山黄琉璃
   ═══════════════════════════════════════════════════════════════════════ */
const HQ = { x0: -34, x1: 34, z0: 84, z1: 144 };
yardWalls({ x0: HQ.x0, x1: HQ.x1, z0: HQ.z0, z1: HQ.z1, h: 3.4, thick: 0.8, capKey: 'yellow', gate: { side: 'n', w: 13 } });
yardGate(0, HQ.z0, 13, 5.4, 0, 'yellow', 4.6);
hall({ x: 0, z: 112, w: 24, d: 13, h: 5.4, plinth: 1.5, roof: 'xieshan', roofKey: 'yellow', bays: 5, roofH: 5.4 });
// 东西配殿（皇祇室院内的值班房，低矮）
hall({ x: -27, z: 100, w: 7, d: 15, h: 3.4, plinth: 0.7, roof: 'gable', roofKey: 'yellow', bays: 3, doors: false, roofH: 2.6 });
hall({ x: 27, z: 100, w: 7, d: 15, h: 3.4, plinth: 0.7, roof: 'gable', roofKey: 'yellow', bays: 3, doors: false, roofH: 2.6 });

/* ═══════════════════════════════════════════════════════════════════════
   神库院：方泽坛西，东西 68.2m、南北 72.7m，两进院落
   前院正殿神库，西配殿神厨，东配殿祭器库，后殿乐器库，东北西北各一井亭
   ═══════════════════════════════════════════════════════════════════════ */
const SK = { x0: -138, x1: -69.8, z0: -36.35, z1: 36.35 };
yardWalls({ x0: SK.x0, x1: SK.x1, z0: SK.z0, z1: SK.z1, h: 2.9, thick: 0.7, capKey: 'green', gate: { side: 'n', w: 9 } });
yardGate((SK.x0 + SK.x1) / 2, SK.z0, 9, 4.4, 0, 'green', 3.8);

// 神库（正殿，面阔五间，悬山绿琉璃）
hall({ x: -103.9, z: -12, w: 20, d: 10, h: 4.2, plinth: 0.9, roof: 'gable', roofKey: 'green', bays: 5, roofH: 3.8 });
// 神厨（西配殿，面阔五间沿南北，面朝东） / 祭器库（东配殿，面朝西）
hall({ x: -130, z: 8, w: 17, d: 8, h: 3.6, plinth: 0.7, roof: 'gable', roofKey: 'green', bays: 5, roofH: 3.0, rotY: Math.PI / 2 });
hall({ x: -78, z: 8, w: 17, d: 8, h: 3.6, plinth: 0.7, roof: 'gable', roofKey: 'green', bays: 5, roofH: 3.0, rotY: -Math.PI / 2 });
// 乐器库（后殿，硬山顶）
hall({ x: -103.9, z: 27, w: 20, d: 10, h: 4.0, plinth: 0.8, roof: 'gable', roofKey: 'green', bays: 5, roofH: 3.5 });
// 井亭两座（盝顶）
hall({ x: -128, z: -28, w: 5.2, d: 5.2, h: 3.0, plinth: 0.4, roof: 'lu', roofKey: 'green', doors: false, roofH: 2.2 });
hall({ x: -80, z: -28, w: 5.2, d: 5.2, h: 3.0, plinth: 0.4, roof: 'lu', roofKey: 'green', doors: false, roofH: 2.2 });

/* ═══════════════════════════════════════════════════════════════════════
   宰牲亭：神库西，重檐歇山，南接灶房三间，亭前左右各一井亭
   ═══════════════════════════════════════════════════════════════════════ */
{
  const X = -160, Z = 0;
  // 台基
  addBox('marble', 17, 1.1, 14, X, 0.55, Z, 2.2);
  // 下层屋身
  addBox('red', 13, 3.4, 10, X, 1.1 + 1.7, Z, 3.0);
  // 下层檐
  addRoof(xform(xieshanFaces(15.4, 12.2, 2.6), X, 1.1 + 3.4, Z), 'green', 1.45);
  // 上层屋身
  addBox('red', 8.6, 2.2, 6.6, X, 6.7, Z, 2.6);
  // 上层檐
  addRoof(xform(xieshanFaces(10.6, 8.4, 3.2), X, 7.8, Z), 'green', 1.45);
  addRidge(X, 7.8 + 3.2 - 0.05, Z, 10.6 * 0.72, 0, 'green');
  // 门窗
  addGeo('darkWood', slab(6.4, 2.4, 0.12), X, 1.1 + 1.5, Z - 5.05, 1.0);
  // 灶房三间
  hall({ x: X, z: Z + 10.6, w: 13, d: 6, h: 3.0, plinth: 0.5, roof: 'gable', roofKey: 'green', bays: 3, roofH: 2.4, doors: false });
  // 两座井亭
  hall({ x: X - 9, z: Z - 8.5, w: 4.6, d: 4.6, h: 2.8, plinth: 0.35, roof: 'lu', roofKey: 'green', doors: false, roofH: 2.0 });
  hall({ x: X + 9, z: Z - 8.5, w: 4.6, d: 4.6, h: 2.8, plinth: 0.35, roof: 'lu', roofKey: 'green', doors: false, roofH: 2.0 });
}

/* ═══════════════════════════════════════════════════════════════════════
   斋宫：方泽坛西北，坐西朝东，一进院落。正殿七间，南北配殿各七间
   ═══════════════════════════════════════════════════════════════════════ */
const ZG = { x0: -224, x1: -166, z0: -218, z1: -150 };
yardWalls({ x0: ZG.x0, x1: ZG.x1, z0: ZG.z0, z1: ZG.z1, h: 3.2, thick: 0.75, capKey: 'green' });
yardGate(ZG.x1, -184, 11, 5.0, Math.PI / 2, 'green', 4.2);

// 正殿：坐西朝东，面阔七间（沿 Z），进深三间（沿 X）
hall({ x: -202, z: -184, w: 28, d: 12, h: 5.2, plinth: 1.4, roof: 'xieshan', roofKey: 'green', bays: 7, roofH: 5.2, rotY: Math.PI / 2 });

// 月台：三面汉白玉栏板，东面三出陛
{
  const X = -189, Z = -184;
  const W = 14, D = 16;
  addBox('marble', W, 1.0, D, X, 0.5, Z, 2.2);
  // 南北两道栏板
  for (const sz of [-1, 1]) {
    addBox('marble', W, 0.86, 0.24, X, 1.43, Z + sz * (D / 2), 1.6);
    addBox('marble', W + 0.1, 0.16, 0.36, X, 1.94, Z + sz * (D / 2), 1.4);
    for (let i = 0; i <= 8; i++) {
      addBox('marble', 0.26, 0.3, 0.3, X - W / 2 + i * (W / 8), 2.16, Z + sz * (D / 2), 1.0);
    }
  }
  // 东面留出三出陛，只做两段短栏板
  for (const sz of [-1, 1]) {
    addBox('marble', 0.24, 0.86, 3.4, X + W / 2, 1.43, Z + sz * 6.4, 1.6);
  }
  // 三出陛
  for (const off of [-4.8, 0, 4.8]) {
    for (let i = 0; i < 7; i++) {
      addBox('marble', 0.34, 0.14 * (i + 1), 1.9, X + W / 2 + i * 0.34, 0.07 * (i + 1), Z + off, 1.6);
    }
  }
}

// 南北配殿各七间（悬山）
hall({ x: -196, z: -212, w: 24, d: 8, h: 4.0, plinth: 0.8, roof: 'gable', roofKey: 'green', bays: 7, roofH: 3.4 });
hall({ x: -196, z: -157, w: 24, d: 8, h: 4.0, plinth: 0.8, roof: 'gable', roofKey: 'green', bays: 7, roofH: 3.4, rotY: Math.PI });

/* ═══════════════════════════════════════════════════════════════════════
   神马殿：斋宫北，面阔五间 19.55m，进深 7.5m，悬山绿琉璃
   ═══════════════════════════════════════════════════════════════════════ */
hall({ x: -196, z: -240, w: 19.55, d: 7.5, h: 3.8, plinth: 0.8, roof: 'gable', roofKey: 'green', bays: 5, roofH: 3.2 });

/* ═══════════════════════════════════════════════════════════════════════
   钟楼：斋宫东南，砖台基 + 木构上层，歇山绿琉璃
   ═══════════════════════════════════════════════════════════════════════ */
{
  const X = -150, Z = -142;
  addBox('brick', 11, 5.0, 11, X, 2.5, Z, 2.4);
  // 券门
  addGeo('darkWood', slab(2.4, 3.0, 0.2), X, 1.5, Z + 5.52, 1.0);
  addGeo('darkWood', slab(2.0, 0.8, 0.2), X, 3.4, Z + 5.52, 1.0);
  // 平座
  addBox('marble', 9.4, 0.4, 9.4, X, 5.2, Z, 1.6);
  // 上层
  addBox('red', 7.6, 3.2, 7.6, X, 5.4 + 1.6, Z, 3.0);
  addRoof(xform(xieshanFaces(10.4, 10.4, 4.4), X, 5.4 + 3.2, Z), 'green', 1.45);
  addRidge(X, 5.4 + 3.2 + 4.4 - 0.05, Z, 10.4 * 0.72, 0, 'green');
}

/* ═══════════════════════════════════════════════════════════════════════
   园西北角的大铜钟：浑身绿锈，文字已不清晰
   ═══════════════════════════════════════════════════════════════════════ */
{
  const g = new THREE.Group();
  const bell = new THREE.Mesh(
    new THREE.LatheGeometry([
      new THREE.Vector2(0.9, 0.0), new THREE.Vector2(1.02, 0.12),
      new THREE.Vector2(1.0, 0.5), new THREE.Vector2(0.92, 1.3),
      new THREE.Vector2(0.78, 2.1), new THREE.Vector2(0.6, 2.5),
      new THREE.Vector2(0.34, 2.7), new THREE.Vector2(0.12, 2.74),
      new THREE.Vector2(0.0, 2.74),
    ], 20)
  );
  bell.material = MAT.bronze;
  bell.castShadow = true;
  bell.receiveShadow = true;
  g.add(bell);
  // 钟钮
  const knob = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.09, 6, 12, Math.PI), MAT.bronze);
  knob.position.y = 2.86;
  knob.castShadow = true;
  g.add(knob);
  // 承钟的石座
  const plinth = new THREE.Mesh(worldUV(slab(3.4, 0.55, 3.4), 1.8), MAT.brick);
  plinth.position.y = 0.27;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  g.position.set(-108, 0.55, -206);
  g.rotation.y = 0.6;
  scene.add(g);
}

/* ═══════════════════════════════════════════════════════════════════════
   坛墙：内坛墙边长 454m，四天门；外坛墙边长 640m，仅西面辟门
   ═══════════════════════════════════════════════════════════════════════ */
const AXIS_X = 0;             // 园之中轴（方泽坛坛心）
const IN_WALL_HALF = 227;     // 内坛墙半边长
const OUT_WALL_HALF = 320;    // 外坛墙半边长
const IN_WALL_CX = -20;       // 内坛中轴线略偏于东部
const OUT_WALL_CX = -20;

/* 一段坛墙（灰瓦绿剪边） */
function parkWall(cx, cz, len, rotY, h = 4.6, thick = 1.2) {
  wallRun(cx, cz, len, h, thick, rotY, 'grey', 'brick');
}

/* 天门：三开间或一开间，歇山，绿琉璃 */
function tianMen(x, z, w, d, h, rotY, capKey = 'green') {
  addBox('brick', w, h, d, x, h / 2, z, 2.6, rotY);
  addRoof(xform(xieshanFaces(w + 2.0, d + 1.6, h * 0.52), x, h, z, rotY), capKey);
  addRidge(x, h + h * 0.52 - 0.04, z, (w + 2.0) * 0.72, rotY, capKey, 0.34);
  // 门洞
  const c = Math.cos(rotY), s = Math.sin(rotY);
  for (const off of (w > 15 ? [-6.6, 0, 6.6] : [0])) {
    const gx = x + off * c + (d / 2 + 0.04) * s;
    const gz = z - off * s + (d / 2 + 0.04) * c;
    addGeo('darkWood', slab(w > 15 ? 4.2 : 3.4, h * 0.62, 0.16), gx, h * 0.31 + 0.05, gz, 1.0, rotY);
  }
}

{
  const HX = IN_WALL_HALF, HZ = IN_WALL_HALF, CX = IN_WALL_CX;
  const x0 = CX - HX, x1 = CX + HX;
  // 北墙（留北天门）
  const GW = 24;
  const nL = (AXIS_X - GW / 2) - x0;
  const nR = x1 - (AXIS_X + GW / 2);
  wallRun(x0 + nL / 2, -HZ, nL, 4.6, 1.2, 0, 'grey', 'brick');
  wallRun(x1 - nR / 2, -HZ, nR, 4.6, 1.2, 0, 'grey', 'brick');
  // 南墙（留南天门）
  const GW2 = 12;
  const sL = (AXIS_X - GW2 / 2) - x0;
  const sR = x1 - (AXIS_X + GW2 / 2);
  wallRun(x0 + sL / 2, HZ, sL, 4.6, 1.2, 0, 'grey', 'brick');
  wallRun(x1 - sR / 2, HZ, sR, 4.6, 1.2, 0, 'grey', 'brick');
  // 东西墙
  wallRun(x0, 0, HZ * 2, 4.6, 1.2, Math.PI / 2, 'grey', 'brick');
  wallRun(x1, 0, HZ * 2, 4.6, 1.2, Math.PI / 2, 'grey', 'brick');

  tianMen(AXIS_X, -HZ, 22.2, 5.7, 6.4, 0);      // 北天门
  tianMen(AXIS_X, HZ, 9.6, 4.4, 5.6, 0);        // 南天门
  tianMen(x0, 0, 9.6, 4.4, 5.6, Math.PI / 2);   // 西天门
  tianMen(x1, 0, 9.6, 4.4, 5.6, Math.PI / 2);   // 东天门
}

{
  const HX = OUT_WALL_HALF, HZ = OUT_WALL_HALF, CX = OUT_WALL_CX;
  const x0 = CX - HX, x1 = CX + HX;
  // 北墙：留现代北门（和平里北街一侧）
  const GN = 20;
  wallRun((x0 + AXIS_X - GN / 2) / 2, -HZ, (AXIS_X - GN / 2) - x0, 3.8, 1.1, 0, 'grey', 'brick');
  wallRun((AXIS_X + GN / 2 + x1) / 2, -HZ, x1 - (AXIS_X + GN / 2), 3.8, 1.1, 0, 'grey', 'brick');
  // 南墙
  wallRun((x0 + x1) / 2, HZ, x1 - x0, 3.8, 1.1, 0, 'grey', 'brick');
  // 东墙
  wallRun(x1, 0, HZ * 2, 3.8, 1.1, Math.PI / 2, 'grey', 'brick');
  // 西墙：西坛门
  const GW = 24;
  wallRun(x0, -HZ / 2 - GW / 4, HZ - GW / 2, 3.8, 1.1, Math.PI / 2, 'grey', 'brick');
  wallRun(x0, HZ / 2 + GW / 4, HZ - GW / 2, 3.8, 1.1, Math.PI / 2, 'grey', 'brick');

  // 西坛门：三开间，黑瓦绿剪边
  addBox('brick', 6.0, 6.6, 22.2, x0, 3.3, 0, 2.6);
  addRoof(xform(xieshanFaces(8.4, 24.2, 3.6), x0, 6.6, 0), 'grey');
  addRidge(x0, 6.6 + 3.6 - 0.04, 0, 8.4 * 0.72, 0, 'grey', 0.34);
  for (const off of [-6.6, 0, 6.6]) {
    addGeo('darkWood', slab(0.18, 4.2, 4.2), x0 + 3.06, 2.2, off, 1.0);
  }
}

/* 现代北门：两根门柱 + 横额 */
{
  const X = AXIS_X, Z = -OUT_WALL_HALF;
  for (const sx of [-1, 1]) {
    addBox('brick', 1.6, 6.4, 1.6, X + sx * 8, 3.2, Z, 2.0);
    addBox('grey', 2.2, 0.4, 2.2, X + sx * 8, 6.5, Z, 1.2);
  }
  addBox('brick', 18, 1.4, 1.2, X, 7.0, Z, 2.0);
  addBox('yellow', 18.4, 0.3, 2.0, X, 7.85, Z, 1.2);
}

/* ═══════════════════════════════════════════════════════════════════════
   牌楼：坛街西端，三间四柱七楼，高 13.5m
   ═══════════════════════════════════════════════════════════════════════ */
{
  const X = OUT_WALL_CX - OUT_WALL_HALF - 14, Z = 0;
  const colH = 9.2;
  const xs = [-6.4, -2.2, 2.2, 6.4];
  for (const px of xs) {
    addBox('red', 0.9, colH, 0.9, X, colH / 2, Z + px, 2.6);
    addBox('marble', 1.5, 0.6, 1.5, X, 0.3, Z + px, 1.2);
  }
  // 三道额枋
  for (const [c, w] of [[0, 5.4], [-4.3, 3.4], [4.3, 3.4]]) {
    addBox('red', 0.7, 1.1, w, X, colH - 0.8, Z + c, 2.2);
    addBox('green', 1.4, 0.26, w + 0.5, X, colH + 0.4, Z + c, 1.0);
  }
  // 七个楼顶
  const roofs = [
    { c: 0, w: 6.4, h: 3.0 }, { c: -4.3, w: 4.2, h: 2.2 }, { c: 4.3, w: 4.2, h: 2.2 },
    { c: -7.6, w: 2.6, h: 1.6 }, { c: 7.6, w: 2.6, h: 1.6 },
    { c: -2.2, w: 2.0, h: 1.2 }, { c: 2.2, w: 2.0, h: 1.2 },
  ];
  for (const r of roofs) {
    addRoof(xform(gableFaces(r.w, 2.8, r.h), X, colH + 0.6, Z + r.c, Math.PI / 2), 'green', 0.5);
  }
  // 匾
  addGeo('darkWood', slab(0.16, 1.0, 2.6), X - 0.5, colH - 0.8, Z, 1.0);
}

/* ═══════════════════════════════════════════════════════════════════════
   园路
   ═══════════════════════════════════════════════════════════════════════ */
function roadTexture() {
  const c = cvs(256, 256), x = c.getContext('2d');
  x.clearRect(0, 0, 256, 256);
  x.fillStyle = '#b3a68c';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) {
    x.fillStyle = R() > 0.5 ? `rgba(72,62,44,${rnd(0.03, 0.12)})` : `rgba(214,202,172,${rnd(0.04, 0.13)})`;
    x.beginPath();
    x.ellipse(rnd(0, 256), rnd(0, 256), rnd(2, 26), rnd(2, 18), rnd(0, 3), 0, 7);
    x.fill();
  }
  for (const cx of [76, 180]) {
    const g = x.createLinearGradient(cx - 14, 0, cx + 14, 0);
    g.addColorStop(0, 'rgba(66,54,38,0)');
    g.addColorStop(0.5, 'rgba(66,54,38,.32)');
    g.addColorStop(1, 'rgba(66,54,38,0)');
    x.fillStyle = g;
    x.fillRect(cx - 14, 0, 28, 256);
  }
  x.globalCompositeOperation = 'destination-in';
  const g2 = x.createLinearGradient(0, 0, 256, 0);
  g2.addColorStop(0, 'rgba(0,0,0,0)');
  g2.addColorStop(0.12, 'rgba(0,0,0,1)');
  g2.addColorStop(0.88, 'rgba(0,0,0,1)');
  g2.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g2;
  x.fillRect(0, 0, 256, 256);
  return c;
}

const ROAD_TEX = mkTex(roadTexture(), 1, 1);
const ROAD_MAT = new THREE.MeshStandardMaterial({
  map: ROAD_TEX, color: 0xcfc3a6, roughness: 1, transparent: true,
  depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
});

/* 一条平铺的园路：pts 为 [x,z] 折线 */
function addRoad(pts, width = 6, closed = false, y = 0.035) {
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p[0], 0, p[1])), closed, 'catmullrom', 0.35
  );
  const segs = Math.max(24, Math.round(curve.getLength() / 3));
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = Math.min(0.99999, i / segs);
    const p = curve.getPointAt(t), tan = curve.getTangentAt(t);
    const l = Math.hypot(tan.x, tan.z) || 1;
    const nx = -tan.z / l, nz = tan.x / l;
    const w = width / 2 * (1 + Math.sin(t * 9) * 0.04);
    pos.push(p.x + nx * w, y, p.z + nz * w);
    pos.push(p.x - nx * w, y, p.z - nz * w);
    uv.push(1, t * curve.getLength() / 8);
    uv.push(0, t * curve.getLength() / 8);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, ROAD_MAT);
  m.receiveShadow = true;
  m.renderOrder = 1;
  scene.add(m);
  return curve;
}

const OUT_EDGE = OUT_HALF + 8;

/* 环坛主路：绕外壝一圈，南面绕过皇祇室院落 */
const RING = [
  [AXIS_X, -84], [50, -80], [78, -48], [86, 0], [78, 48], [64, 64],
  [64, 104], [50, 152], [AXIS_X, 158], [-50, 152], [-64, 104], [-64, 64],
  [-78, 48], [-86, 0], [-78, -48], [-50, -80],
];
addRoad(RING, 8, true);
const RING_CURVE = new THREE.CatmullRomCurve3(
  RING.map((p) => new THREE.Vector3(p[0], 0, p[1])), true, 'catmullrom', 0.35
);

/* 中轴：北门 → 北天门 → 方泽坛北门（银杏大道） */
addRoad([[AXIS_X, -OUT_WALL_HALF + 6], [AXIS_X, -262], [AXIS_X, -IN_WALL_HALF - 4],
  [AXIS_X, -160], [AXIS_X, -100], [AXIS_X, -OUT_EDGE - 2]], 11);

/* 中轴：坛南门 → 皇祇室北门 */
addRoad([[AXIS_X, OUT_EDGE + 2], [AXIS_X, HQ.z0]], 9);

/* 中轴：皇祇室南 → 南天门 → 南门 */
addRoad([[AXIS_X, HQ.z1], [AXIS_X, 178], [AXIS_X, IN_WALL_HALF + 2],
  [AXIS_X, 270], [AXIS_X, OUT_WALL_HALF - 4]], 9);

/* 西支路：环坛 → 神库院门 */
addRoad([[-64, -58], [-96, -58], [-103.9, -42]], 5.5);

/* 神库 → 宰牲亭 */
addRoad([[-138, -6], [-150, -4], [-160, -8]], 4.5);

/* 环坛 → 斋宫东门 */
addRoad([[-72, -74], [-110, -116], [-146, -158], [-166, -184]], 5.5);

/* 斋宫 → 钟楼 */
addRoad([[-160, -176], [-154, -160], [-150, -152]], 4.2);

/* 神库 → 铜钟 */
addRoad([[-116, -46], [-112, -110], [-110, -168], [-108, -196]], 4.0);

/* ═══════════════════════════════════════════════════════════════════════
   合批输出
   ═══════════════════════════════════════════════════════════════════════ */
const MAT_OF = {
  red: MAT.red, brick: MAT.brick, yellow: MAT.yellow, green: MAT.green,
  grey: MAT.grey, marble: MAT.marble, eiye: MAT.eiye, paving: MAT.paving,
  wood: MAT.wood, darkWood: MAT.darkWood,
};

for (const key of Object.keys(BATCH)) {
  const list = BATCH[key];
  if (!list.length) continue;
  const mesh = new THREE.Mesh(mergeGeoms(list), MAT_OF[key]);
  mesh.name = 'batch_' + key;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  list.length = 0;
}
