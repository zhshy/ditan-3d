/* =========================================================================
   方泽坛 · 泽渠 · 两重壝墙 · 棂星门 · 望灯杆
   ========================================================================= */

/* ── 合批容器：按材质归堆，最后一并成网格 ─────────────────────────────── */
const BATCH = {
  red: [], brick: [], yellow: [], green: [], grey: [],
  marble: [], eiye: [], paving: [], wood: [], darkWood: [],
};

function addGeo(key, geo, x, y, z, tile = 2.4, rotY = 0) {
  if (rotY) geo.rotateY(rotY);
  geo.translate(x, y, z);
  BATCH[key].push(worldUV(geo, tile));
}
function addBox(key, w, h, d, x, y, z, tile = 2.4, rotY = 0) {
  addGeo(key, slab(w, h, d), x, y, z, tile, rotY);
}

/* ── 尺度 ─────────────────────────────────────────────────────────────── */
const A = {
  LOW: 35.2,     // 下层边长（含压面石）
  UP: 20.28,     // 上层边长
  H1: 1.25,      // 下层高
  H2: 1.28,      // 上层高
  MOAT_IN: 17.6, // 泽渠内缘半宽
  MOAT_W: 2.3,   // 泽渠宽
  MOAT_D: 2.7,   // 泽渠深
  WALL_IN: 86,   // 内壝边长
  WALL_OUT: 133, // 外壝边长
  GATE_N_OUT: 19.05, GATE_N_IN: 18.72,
  GATE_S_OUT: 5.46, GATE_S_IN: 5.0,
};
const MOAT_OUT = A.MOAT_IN + A.MOAT_W;
const IN_HALF = A.WALL_IN / 2;
const OUT_HALF = A.WALL_OUT / 2;

/* ── 坛面石纹：外圈小石，中心六六方石 ─────────────────────────────────── */
function altarDeckTexture(sizeM, px = 1024) {
  const c = cvs(px, px), x = c.getContext('2d');
  x.fillStyle = '#b9baac';
  x.fillRect(0, 0, px, px);
  const s = px / sizeM;                 // 像素 / 米
  const cell = 0.82 * s;
  const n = Math.ceil(sizeM / 0.82);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const v = rnd(-8, 8);
      x.fillStyle = `rgb(${186 + v},${188 + v},${174 + v})`;
      x.fillRect(i * cell + 1.6, j * cell + 1.6, cell - 3.2, cell - 3.2);
      // 石缝压深，远处也能看出是石板铺的
      x.fillStyle = 'rgba(74,78,66,.46)';
      x.fillRect(i * cell, j * cell, cell, 3);
      x.fillRect(i * cell, j * cell, 3, cell);
      x.fillStyle = 'rgba(238,238,226,.28)';
      x.fillRect(i * cell + 3, j * cell + 3, cell - 6, 1.4);
      if (R() < 0.3) {
        x.fillStyle = `rgba(210,210,196,${rnd(0.03, 0.1)})`;
        x.fillRect(i * cell + rnd(2, cell - 8), j * cell + rnd(2, cell - 8), rnd(3, 14), rnd(3, 14));
      }
    }
  }
  // 中心 6×6 大石（1.06m）
  const big = 1.06 * s;
  const c0 = px / 2 - big * 3;
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      const v = rnd(-6, 6);
      x.fillStyle = `rgb(${196 + v},${198 + v},${184 + v})`;
      x.fillRect(c0 + i * big + 1.4, c0 + j * big + 1.4, big - 2.8, big - 2.8);
    }
  }
  return c;
}

/* ── 泽渠 + 坛 ────────────────────────────────────────────────────────── */
{
  const texUp = mkTex(altarDeckTexture(A.UP), 1, 1);
  texUp.wrapS = texUp.wrapT = THREE.ClampToEdgeWrapping;
  const texLow = mkTex(altarDeckTexture(A.LOW), 1, 1);
  texLow.wrapS = texLow.wrapT = THREE.ClampToEdgeWrapping;

  const eiyeUp = new THREE.MeshStandardMaterial({ map: texUp, color: 0xefeee2, roughness: 0.84, metalness: 0 });
  const eiyeLow = new THREE.MeshStandardMaterial({ map: texLow, color: 0xe8e7da, roughness: 0.86, metalness: 0 });

  /* 坛体：四面贴黄琉璃面砖。UV 按世界尺度重算，砖缝才不会被拉成粗条纹 */
  function tierSides(W, H, y0, tile = 1.8) {
    const parts = [];
    for (const sx of [-1, 1]) {
      const g = new THREE.PlaneGeometry(W, H);
      g.rotateY(sx * Math.PI / 2);
      g.translate(sx * W / 2, y0 + H / 2, 0);
      parts.push(worldUV(g, tile));
    }
    for (const sz of [-1, 1]) {
      const g = new THREE.PlaneGeometry(W, H);
      if (sz < 0) g.rotateY(Math.PI);
      g.translate(0, y0 + H / 2, sz * W / 2);
      parts.push(worldUV(g, tile));
    }
    /* 坛壁是四张单面平面围成的壳。three 默认把"背面"渲染进阴影贴图，
       单面平面的背面会被剔除、不写深度，于是整个坛子投不出影子。
       这里显式指定双面写阴影。 */
    const wallMat = MAT.glazedWall.clone();
    wallMat.shadowSide = THREE.DoubleSide;
    wallMat.side = THREE.DoubleSide;
    const m = new THREE.Mesh(mergeGeoms(parts), wallMat);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }

  // 下层：从渠底直上坛面，侧壁同时就是泽渠的内壁
  tierSides(A.LOW, A.H1 + A.MOAT_D, -A.MOAT_D);
  const lowTop = new THREE.Mesh(new THREE.PlaneGeometry(A.LOW, A.LOW), eiyeLow);
  lowTop.rotation.x = -Math.PI / 2;
  lowTop.position.y = A.H1;
  lowTop.receiveShadow = true;
  scene.add(lowTop);

  // 上层
  tierSides(A.UP, A.H2, A.H1);
  const upTop = new THREE.Mesh(new THREE.PlaneGeometry(A.UP, A.UP), eiyeUp);
  upTop.rotation.x = -Math.PI / 2;
  upTop.position.y = A.H1 + A.H2;
  upTop.receiveShadow = true;
  scene.add(upTop);

  /* 压面石：四边一圈白石 */
  function coping(W, y, t) {
    const o = W / 2 + t / 2;
    addBox('marble', W + t * 2, 0.2, t, 0, y - 0.1, -o, 1.6);
    addBox('marble', W + t * 2, 0.2, t, 0, y - 0.1, o, 1.6);
    addBox('marble', t, 0.2, W, -o, y - 0.1, 0, 1.6);
    addBox('marble', t, 0.2, W, o, y - 0.1, 0, 1.6);
  }
  coping(A.LOW, A.H1, 0.3);
  coping(A.UP, A.H1 + A.H2, 0.26);

  /* 八级踏跺：四面各一，跨过泽渠 */
  const STAIR_W = [3.8, 3.4];
  const tierCfg = [
    { half: A.LOW / 2, y0: 0, rise: A.H1, steps: 8, run: 0.32, w: STAIR_W[0] },
    { half: A.UP / 2, y0: A.H1, rise: A.H2, steps: 8, run: 0.30, w: STAIR_W[1] },
  ];
  for (const cfg of tierCfg) {
    for (const dir of ['n', 's', 'e', 'w']) {
      const rise = cfg.rise / cfg.steps;
      for (let i = 0; i < cfg.steps; i++) {
        const outer = cfg.half + (i + 1) * cfg.run;
        const mid = (outer + cfg.half + i * cfg.run) / 2;
        /* 序号从坛壁往外数：贴坛壁的一级最高，与坛面齐平，向外逐级降低。
           之前写成 (i+1)*rise，等于最外侧最高、贴坛壁最低，台阶朝外倒着长。 */
        const h = (cfg.steps - i) * rise;
        const len = cfg.run;
        if (dir === 'n') addBox('marble', cfg.w, h, len, 0, cfg.y0 + h / 2, -mid, 3.0);
        if (dir === 's') addBox('marble', cfg.w, h, len, 0, cfg.y0 + h / 2, mid, 3.0);
        if (dir === 'e') addBox('marble', len, h, cfg.w, mid, cfg.y0 + h / 2, 0, 3.0);
        if (dir === 'w') addBox('marble', len, h, cfg.w, -mid, cfg.y0 + h / 2, 0, 3.0);
      }
    }
  }

  /* 踏跺下的实心石基：跨过泽渠 */
  for (const dir of ['n', 's', 'e', 'w']) {
    const w = STAIR_W[0] + 0.4;
    const len = A.MOAT_W + 0.5;
    const mid = (A.MOAT_IN + MOAT_OUT) / 2;
    if (dir === 'n') addBox('marble', w, A.MOAT_D, len, 0, -A.MOAT_D / 2, -mid, 1.5);
    if (dir === 's') addBox('marble', w, A.MOAT_D, len, 0, -A.MOAT_D / 2, mid, 1.5);
    if (dir === 'e') addBox('marble', len, A.MOAT_D, w, mid, -A.MOAT_D / 2, 0, 1.5);
    if (dir === 'w') addBox('marble', len, A.MOAT_D, w, -mid, -A.MOAT_D / 2, 0, 1.5);
  }

  /* 泽渠里的水：浅浅一层，映着天光 */
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(MOAT_OUT * 2 - 0.12, MOAT_OUT * 2 - 0.12),
    new THREE.MeshStandardMaterial({
      color: 0x93a9a2, roughness: 0.06, metalness: 0.16,
      emissive: 0x1b2a27, emissiveIntensity: 1,
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.14;          // 祭前注水，水面接近渠口，从上往下能看见一条水带
  scene.add(water);

  /* 泽渠：外壁、渠底（内壁即坛身），四段围合 */
  const segMid = (A.MOAT_IN + MOAT_OUT) / 2;
  for (const dir of ['n', 's', 'e', 'w']) {
    // 外壁
    const t = 0.36;
    if (dir === 'n') addBox('marble', MOAT_OUT * 2, A.MOAT_D, t, 0, -A.MOAT_D / 2, -MOAT_OUT, 1.6);
    if (dir === 's') addBox('marble', MOAT_OUT * 2, A.MOAT_D, t, 0, -A.MOAT_D / 2, MOAT_OUT, 1.6);
    if (dir === 'e') addBox('marble', t, A.MOAT_D, MOAT_OUT * 2, MOAT_OUT, -A.MOAT_D / 2, 0, 1.6);
    if (dir === 'w') addBox('marble', t, A.MOAT_D, MOAT_OUT * 2, -MOAT_OUT, -A.MOAT_D / 2, 0, 1.6);
    // 渠底
    if (dir === 'n') addBox('marble', MOAT_OUT * 2, 0.2, A.MOAT_W, 0, -A.MOAT_D + 0.1, -segMid, 1.6);
    if (dir === 's') addBox('marble', MOAT_OUT * 2, 0.2, A.MOAT_W, 0, -A.MOAT_D + 0.1, segMid, 1.6);
    if (dir === 'e') addBox('marble', A.MOAT_W, 0.2, MOAT_OUT * 2, segMid, -A.MOAT_D + 0.1, 0, 1.6);
    if (dir === 'w') addBox('marble', A.MOAT_W, 0.2, MOAT_OUT * 2, -segMid, -A.MOAT_D + 0.1, 0, 1.6);
  }

  /* 西南白石龙头：祭前注水的龙口 */
  {
    const g = new THREE.Group();
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.9, 10), MAT.marble);
    head.rotation.z = Math.PI / 2;
    g.add(head);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.4), MAT.marble);
    snout.position.set(-0.62, -0.06, 0);
    g.add(snout);
    g.position.set(-MOAT_OUT - 0.9, 0.34, MOAT_OUT - 1.2);
    g.rotation.y = Math.PI * 0.25;
    scene.add(g);
  }

  /* 内壝内铺地：方形石板，中间留出泽渠的洞 */
  const shape = new THREE.Shape();
  const P = OUT_HALF - 0.4;
  shape.moveTo(-P, -P); shape.lineTo(P, -P); shape.lineTo(P, P); shape.lineTo(-P, P); shape.closePath();
  const hole = new THREE.Path();
  const H = MOAT_OUT + 0.06;
  hole.moveTo(-H, -H); hole.lineTo(-H, H); hole.lineTo(H, H); hole.lineTo(H, -H); hole.closePath();
  shape.holes.push(hole);
  const pg = new THREE.ShapeGeometry(shape, 8);
  pg.rotateX(-Math.PI / 2);
  // ShapeGeometry 的 uv 就是平面坐标，按米缩放即可
  const puv = pg.attributes.uv;
  for (let i = 0; i < puv.count; i++) {
    puv.setXY(i, puv.getX(i) / 2.6, puv.getY(i) / 2.6);
  }
  const plaza = new THREE.Mesh(pg, MAT.paving);
  plaza.receiveShadow = true;
  plaza.position.y = 0.02;
  scene.add(plaza);
}

/* ── 下层坛面四石座：东侧山形（五岳五镇五陵山），西侧水形（四海四渎） ── */
{
  const seats = [
    { x: 13.6, z: -3.6, kind: 'mountain' },
    { x: 13.6, z: 3.6, kind: 'mountain' },
    { x: -13.6, z: -3.6, kind: 'water' },
    { x: -13.6, z: 3.6, kind: 'water' },
  ];
  for (const s of seats) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(worldUV(slab(1.7, 0.5, 1.7), 1.2), MAT.marbleDim);
    base.position.y = 0.25;
    base.castShadow = true; base.receiveShadow = true;
    g.add(base);
    const top = new THREE.Mesh(worldUV(slab(1.55, 0.42, 1.55), 1.2), MAT.marbleDim);
    top.position.y = 0.71;
    top.castShadow = true; top.receiveShadow = true;
    g.add(top);
    // 山形 / 水形的写意浮雕：几块小坡
    for (let i = 0; i < 4; i++) {
      const peak = new THREE.Mesh(
        new THREE.ConeGeometry(s.kind === 'mountain' ? rnd(0.16, 0.3) : rnd(0.18, 0.3), s.kind === 'mountain' ? rnd(0.3, 0.55) : 0.16, 5),
        MAT.marbleDim
      );
      peak.position.set(rnd(-0.45, 0.45), 0.92, rnd(-0.45, 0.45));
      peak.rotation.z = rnd(-0.2, 0.2);
      peak.castShadow = true;
      g.add(peak);
    }
    g.position.set(s.x, A.H1, s.z);
    scene.add(g);
  }
}

/* ── 壝墙 ─────────────────────────────────────────────────────────────── */
/**
 * 一段壝墙：丹红墙身 + 灰砖下碱 + 七样黄琉璃瓦压顶。
 * 返回墙段长度方向为 X，需自行旋转。
 */
function wallRun(cx, cz, len, h, thick, rotY, capKey = 'yellow', bodyKey = 'red') {
  const baseH = Math.min(0.52, h * 0.28);
  const bodyH = h - baseH;
  // 墙身
  addGeo(bodyKey, slab(len, bodyH, thick, [Math.max(2, Math.round(len / 3)), 3, 1]),
    cx, baseH + bodyH / 2, cz, 3.0, rotY);
  // 下碱（城砖）
  addGeo('brick', slab(len + 0.04, baseH, thick + 0.14),
    cx, baseH / 2, cz, 1.4, rotY);
  // 压顶：联檐通脊，略挑出
  addGeo(capKey, slab(len + 0.2, 0.26, thick + 0.46, [Math.max(2, Math.round(len / 2.4)), 1, 1]),
    cx, h + 0.11, cz, 1.3, rotY);
  // 脊
  addGeo(capKey, slab(len + 0.24, 0.16, 0.3, [Math.max(2, Math.round(len / 2.4)), 1, 1]),
    cx, h + 0.31, cz, 1.0, rotY);
}

/**
 * 一重壝墙。北面留三间门洞，东西南各留一间。
 */
function ringWall({ side, h, thick, gateN, gateS }) {
  const half = side / 2;
  const segN = (half - gateN / 2);
  const segS = (half - gateS / 2);

  // 北墙（z = -half）：中间开三间门，两侧各一段
  wallRun(-(gateN / 2 + segN / 2), -half, segN, h, thick, 0);
  wallRun((gateN / 2 + segN / 2), -half, segN, h, thick, 0);

  // 南墙
  wallRun(-(gateS / 2 + segS / 2), half, segS, h, thick, 0);
  wallRun((gateS / 2 + segS / 2), half, segS, h, thick, 0);

  // 东西墙
  for (const sx of [-1, 1]) {
    wallRun(sx * half, -(gateS / 2 + segS / 2), segS, h, thick, Math.PI / 2);
    wallRun(sx * half, (gateS / 2 + segS / 2), segS, h, thick, Math.PI / 2);
  }

  // 四角：把墙端补齐（转角处一小段，避免缝隙）
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addGeo('red', slab(thick, h * 0.72, thick), sx * half, h * 0.36, sz * half, 2.0);
      addGeo('brick', slab(thick + 0.14, h * 0.28, thick + 0.14), sx * half, h * 0.14, sz * half, 1.2);
      addGeo('yellow', slab(thick + 0.46, 0.26, thick + 0.46), sx * half, h + 0.11, sz * half, 1.2);
    }
  }
}

ringWall({ side: A.WALL_IN, h: 1.9, thick: 0.63, gateN: A.GATE_N_IN, gateS: A.GATE_S_IN });
ringWall({ side: A.WALL_OUT, h: 2.6, thick: 0.76, gateN: A.GATE_N_OUT, gateS: A.GATE_S_OUT });

/* ── 棂星门 ───────────────────────────────────────────────────────────── */
/**
 * 两柱一门。clear = 净空宽，h = 门净空高，depth = 台基进深。
 * 汉白玉柱 + 额枋 + 两扇五抹直棂槅扇门。
 */
function lingxingGate(cx, cz, clear, h, rotY, withLeaves = true) {
  const colW = 0.46;
  const gap = clear + colW;

  for (const sx of [-1, 1]) {
    const px = sx * gap / 2;
    // 柱
    addGeo('marble', slab(colW, h + 0.55, colW, [1, 4, 1]),
      cx + Math.cos(rotY) * px, (h + 0.55) / 2 + 0.15, cz + Math.sin(rotY) * px, 1.6, rotY);
    // 柱头
    addGeo('marble', slab(colW + 0.2, 0.16, colW + 0.2),
      cx + Math.cos(rotY) * px, h + 0.55 + 0.23, cz + Math.sin(rotY) * px, 1.2, rotY);
    // 抱鼓石
    addGeo('marble', slab(colW + 0.5, 0.42, colW + 0.7),
      cx + Math.cos(rotY) * px, 0.36, cz + Math.sin(rotY) * px, 1.2, rotY);
  }

  // 额枋
  addGeo('marble', slab(clear + 1.1, 0.4, 0.44, [4, 1, 1]),
    cx, h + 0.28, cz, 1.4, rotY);
  // 上层小额枋
  addGeo('marble', slab(clear + 0.7, 0.16, 0.34, [3, 1, 1]),
    cx, h + 0.56, cz, 1.2, rotY);

  // 门槛石
  addGeo('marble', slab(clear + 1.5, 0.15, 1.5, [3, 1, 2]), cx, 0.075, cz, 1.2, rotY);

  // 五抹直棂槅扇门：两扇，深色木
  if (withLeaves) {
    const leafW = clear / 2 - 0.04;
    for (const sx of [-1, 1]) {
      const px = sx * (clear / 4 + 0.02);
      addGeo('darkWood', slab(leafW, h - 0.12, 0.1, [1, 6, 1]),
        cx + Math.cos(rotY) * px, h / 2 + 0.1, cz + Math.sin(rotY) * px, 1.0, rotY);
    }
    // 直棂：几道竖线（薄条）
    const n = Math.max(3, Math.round(clear / 0.32));
    for (let i = 0; i < n; i++) {
      const px = -clear / 2 + (i + 0.5) * (clear / n);
      addGeo('wood', slab(0.06, h - 0.3, 0.05, [1, 1, 1]),
        cx + Math.cos(rotY) * px, h / 2 + 0.1, cz + Math.sin(rotY) * px, 1.0, rotY);
    }
  }
}

/**
 * 北面三间门：六柱三间 —— 三座两柱一门并列，中门高，边门低。
 */
function gateTriple(cx, cz, total, hMain, hSide, rotY) {
  const off = 5.55;       // 中门与边门的中心距
  const clearMain = 3.35, clearSide = 2.55;
  lingxingGate(cx, cz, clearMain, hMain, rotY);
  for (const sx of [-1, 1]) {
    const px = sx * off;
    lingxingGate(cx + Math.cos(rotY) * px, cz + Math.sin(rotY) * px, clearSide, hSide, rotY);
  }
  // 台基（阔 19.05 深 3.17）
  addGeo('marble', slab(total, 0.15, 3.17, [6, 1, 2]), cx, 0.075, cz, 1.6, rotY);
  // 两侧五连礓䃰
  for (const sx of [-1, 1]) {
    const px = sx * (total / 2);
    for (let i = 0; i < 5; i++) {
      const py = 0.15 - (i + 1) * 0.03;
      addGeo('marble', slab(0.34, 0.04, 3.17 - i * 0.1),
        cx + Math.cos(rotY) * (px + sx * (i * 0.34)) , Math.max(0.02, py), cz + Math.sin(rotY) * (px + sx * i * 0.34), 1.2, rotY);
    }
  }
}

// 外壝四门
gateTriple(0, -OUT_HALF, A.GATE_N_OUT, 3.7, 2.89, 0);
lingxingGate(OUT_HALF, 0, 2.52, 2.88, Math.PI / 2);
lingxingGate(-OUT_HALF, 0, 2.52, 2.88, Math.PI / 2);
lingxingGate(0, OUT_HALF, 2.52, 2.88, 0);

// 内壝四门
gateTriple(0, -IN_HALF, A.GATE_N_IN, 2.93, 2.67, 0);
lingxingGate(IN_HALF, 0, 2.13, 2.5, Math.PI / 2);
lingxingGate(-IN_HALF, 0, 2.13, 2.5, Math.PI / 2);
lingxingGate(0, IN_HALF, 2.13, 2.5, 0);

/* ── 望灯杆：内外壝东北角，高约 34m ───────────────────────────────────── */
{
  const g = new THREE.Group();
  const bx = IN_HALF + 4.2, bz = -IN_HALF - 4.2;

  // 石座
  const base = new THREE.Mesh(worldUV(slab(3.4, 0.9, 3.4), 1.6), MAT.marbleDim);
  base.position.y = 0.45;
  base.castShadow = true; base.receiveShadow = true;
  g.add(base);
  const base2 = new THREE.Mesh(worldUV(slab(2.5, 0.7, 2.5), 1.6), MAT.marbleDim);
  base2.position.y = 1.25;
  base2.castShadow = true;
  g.add(base2);

  // 灯杆：上细下粗
  const poleH = 32.4;
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.46, poleH, 10, 6),
    new THREE.MeshStandardMaterial({ color: 0x5b4a3a, roughness: 0.85 })
  );
  pole.position.y = 1.6 + poleH / 2;
  pole.castShadow = true;
  g.add(pole);

  // 顶部横木与灯
  const arm = new THREE.Mesh(worldUV(slab(2.6, 0.22, 0.22), 1.2), MAT.darkWood);
  arm.position.y = 1.6 + poleH - 1.2;
  arm.castShadow = true;
  g.add(arm);

  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 12, 9),
    new THREE.MeshStandardMaterial({ color: 0xc04a34, roughness: 0.7, emissive: 0x431510, emissiveIntensity: 0.5 })
  );
  lantern.scale.set(1, 1.32, 1);
  lantern.position.set(0, 1.6 + poleH - 2.3, 0);
  g.add(lantern);

  g.position.set(bx, 0, bz);
  scene.add(g);
}
