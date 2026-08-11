/* ============================================================
   CityLens 城市透鏡 — scene.js
   three.js 數位雙生城市
   標記採逐層聚合：區域 pin → 場所 pin → 設備 pin
   ============================================================ */
(function (global) {
  'use strict';
  var C = global.CL;

  var scene, camera, renderer, raycaster, pointer;
  var root, cityGroup, pinGroup, focusGroup, waterMats = [], jets = [], bldgMats = [], zoneLabels = [];
  var canvas, wrap;
  var pinList = [];              // 目前這一層的可點選標記
  var selectedDev = null, hovered = null, dimmed = false;

  /* THREE 為動態載入，向量一律在 init() 內建立 */
  var cam = {
    target: null, theta: 0.62, phi: 0.92, radius: 780,
    tTarget: null, tTheta: 0.62, tPhi: 0.92, tRadius: 780,
    dragging: false, panning: false, lx: 0, ly: 0, moved: 0, auto: true, autoSpeed: 0.00022
  };

  var COL = {
    bg: 0x05080E, ground: 0x080D15, grid: 0x18293A, zone: 0x0E1B28,
    road: 0x142334, bldg: 0x1B3348, bldgTop: 0x2A5470, edge: 0x3E7C96,
    water: 0x0E3A52, green: 0x14382C
  };
  /* 狀態色：綠正常／黃維養／紅警報／灰未連線 */
  var TONE_COLOR = { ok: '#3FBFA8', maint: '#E0A33E', alarm: '#D8574B', off: '#7C8FA3' };

  /* ============================================================ */
  function init(container) {
    wrap = container;
    cam.target = new THREE.Vector3(0, 0, 0);
    cam.tTarget = new THREE.Vector3(0, 0, 0);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(COL.bg);
    scene.fog = new THREE.Fog(COL.bg, 700, 2200);

    camera = new THREE.PerspectiveCamera(38, 1, 1, 5000);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);
    canvas = renderer.domElement;

    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();

    root = new THREE.Group(); scene.add(root);
    cityGroup = new THREE.Group(); root.add(cityGroup);
    pinGroup = new THREE.Group(); root.add(pinGroup);
    focusGroup = new THREE.Group(); root.add(focusGroup);

    addLights();
    buildGround(); buildZones(); buildRoads(); buildBuildings();
    buildLake(); buildWaterShow(); buildGreens();
    buildFocus();
    bindControls();
    window.addEventListener('resize', resize);
    resize();
    animate();
  }

  function addLights() {
    scene.add(new THREE.HemisphereLight(0x88B4D8, 0x0A1018, 0.55));
    var d = new THREE.DirectionalLight(0xE8D3A8, 0.55); d.position.set(260, 420, 180); scene.add(d);
    var d2 = new THREE.DirectionalLight(0x3E9CB8, 0.32); d2.position.set(-300, 220, -240); scene.add(d2);
  }

  /* ---------------- 城市量體 ---------------- */
  function buildGround() {
    var g = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600),
      new THREE.MeshStandardMaterial({ color: COL.ground, roughness: 1 }));
    g.rotation.x = -Math.PI / 2; g.position.y = -0.4; cityGroup.add(g);

    var grid = new THREE.GridHelper(1600, 64, COL.grid, COL.grid);
    grid.material.transparent = true; grid.material.opacity = 0.24; grid.position.y = -0.2;
    cityGroup.add(grid);

    cityGroup.add(new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-300, 0.2, -300), new THREE.Vector3(300, 0.2, -300),
        new THREE.Vector3(300, 0.2, 300), new THREE.Vector3(-300, 0.2, 300)]),
      new THREE.LineBasicMaterial({ color: 0x2F8F96, transparent: true, opacity: 0.5 })));
  }

  function buildZones() {
    C.ZONE_LIST.forEach(function (z) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(z.w, z.d),
        new THREE.MeshStandardMaterial({ color: z.kind === 'park' ? COL.green : COL.zone, roughness: 1, transparent: true, opacity: 0.85 }));
      m.rotation.x = -Math.PI / 2; m.position.set(z.cx, 0.05, z.cz); cityGroup.add(m);
      var e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(z.w, z.d)),
        new THREE.LineBasicMaterial({ color: 0x2F8F96, transparent: true, opacity: 0.26 }));
      e.rotation.x = -Math.PI / 2; e.position.set(z.cx, 0.12, z.cz); cityGroup.add(e);
      var lb = textSprite(z.name, 'rgba(150,190,212,0.75)', 26);
      lb.position.set(z.cx, 3, z.cz + z.d / 2 - 14);
      cityGroup.add(lb); zoneLabels.push(lb);
    });
  }

  function buildRoads() {
    C.ROADS.forEach(function (r) {
      var a = r.pts[0], b = r.pts[1];
      var dx = b[0] - a[0], dz = b[1] - a[1], len = Math.sqrt(dx * dx + dz * dz);
      var m = new THREE.Mesh(new THREE.PlaneGeometry(len, 13),
        new THREE.MeshStandardMaterial({ color: COL.road, roughness: 1, transparent: true, opacity: 0.95 }));
      m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(dz, dx);
      m.position.set((a[0] + b[0]) / 2, 0.22, (a[1] + b[1]) / 2);
      cityGroup.add(m);
    });
  }

  function buildBuildings() {
    C.TOWERS.forEach(function (t) {
      var mat = new THREE.MeshStandardMaterial({ color: COL.bldg, roughness: 0.55, metalness: 0.25, transparent: true, opacity: 0.72 });
      bldgMats.push(mat);
      var geo = new THREE.BoxGeometry(t.w, t.h, t.d);
      var m = new THREE.Mesh(geo, mat); m.position.set(t.x, t.h / 2, t.z); cityGroup.add(m);
      var em = new THREE.LineBasicMaterial({ color: COL.edge, transparent: true, opacity: 0.42 });
      bldgMats.push(em);
      var e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), em);
      e.position.copy(m.position); cityGroup.add(e);
      var capMat = new THREE.MeshBasicMaterial({ color: COL.bldgTop, transparent: true, opacity: 0.55 });
      bldgMats.push(capMat);
      var cap = new THREE.Mesh(new THREE.BoxGeometry(t.w * 1.02, 1.2, t.d * 1.02), capMat);
      cap.position.set(t.x, t.h + 0.4, t.z); cityGroup.add(cap);
    });
  }

  function buildLake() {
    var L = C.LAKE;
    var mat = new THREE.MeshStandardMaterial({ color: COL.water, roughness: 0.25, metalness: 0.5, transparent: true, opacity: 0.9 });
    waterMats.push(mat);
    var m = new THREE.Mesh(new THREE.CircleGeometry(1, 64), mat);
    m.rotation.x = -Math.PI / 2; m.scale.set(L.rx, L.rz, 1); m.position.set(L.cx, 0.3, L.cz);
    cityGroup.add(m);
    var ring = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 64),
      new THREE.MeshBasicMaterial({ color: 0x5FC7D8, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.scale.set(L.rx, L.rz, 1); ring.position.set(L.cx, 0.45, L.cz);
    cityGroup.add(ring);
  }

  function buildWaterShow() {
    var W = C.WATERSHOW;
    var pool = new THREE.Mesh(new THREE.CircleGeometry(W.r, 48),
      new THREE.MeshStandardMaterial({ color: 0x0C2F44, roughness: 0.2, metalness: 0.6, transparent: true, opacity: 0.92 }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(W.cx, 0.32, W.cz); cityGroup.add(pool);
    var ring = new THREE.Mesh(new THREE.RingGeometry(W.r - 1.2, W.r, 48),
      new THREE.MeshBasicMaterial({ color: 0x4FA8D8, transparent: true, opacity: 0.65, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(W.cx, 0.5, W.cz); cityGroup.add(ring);
    for (var i = 0; i < 14; i++) {
      var a = i / 14 * Math.PI * 2, r = i % 2 ? W.r * 0.42 : W.r * 0.76;
      var j = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.9, 20, 6),
        new THREE.MeshBasicMaterial({ color: 0x8FD3F4, transparent: true, opacity: 0.32 }));
      j.position.set(W.cx + Math.cos(a) * r, 10, W.cz + Math.sin(a) * r);
      j.userData.phase = i * 0.4; cityGroup.add(j); jets.push(j);
    }
  }

  function buildGreens() {
    C.TREE_ISLANDS.forEach(function (t) {
      var m = new THREE.Mesh(new THREE.CircleGeometry(t.r, 32),
        new THREE.MeshStandardMaterial({ color: 0x123326, roughness: 1, transparent: true, opacity: 0.9 }));
      m.rotation.x = -Math.PI / 2; m.position.set(t.cx, 0.28, t.cz); cityGroup.add(m);
      var n = Math.round(t.r / 3.2);
      for (var i = 0; i < n; i++) {
        var a = C.rnd() * Math.PI * 2, rr = Math.sqrt(C.rnd()) * (t.r - 2), h = C.rand(5, 9);
        var tree = new THREE.Mesh(new THREE.ConeGeometry(C.rand(1.6, 2.8), h, 6),
          new THREE.MeshStandardMaterial({ color: 0x1E5940, roughness: 1, transparent: true, opacity: 0.82 }));
        tree.position.set(t.cx + Math.cos(a) * rr, h / 2, t.cz + Math.sin(a) * rr);
        cityGroup.add(tree);
      }
    });
  }

  /* ============================================================
     貼圖：設備圖示 pin ＆ 聚合標籤 pin
     ============================================================ */
  var texCache = {};

  function attr(tag, name) { var m = new RegExp(name + '="([^"]*)"').exec(tag); return m ? m[1] : null; }
  function drawSvgIcon(x, svg) {
    var re = /<(path|circle|ellipse|rect)\b([^>]*)>/g, m;
    while ((m = re.exec(svg))) {
      var tag = m[0], kind = m[1];
      x.beginPath();
      if (kind === 'path') { var d = attr(tag, 'd'); if (d) x.stroke(new Path2D(d)); continue; }
      else if (kind === 'circle') x.arc(+attr(tag, 'cx'), +attr(tag, 'cy'), +attr(tag, 'r'), 0, Math.PI * 2);
      else if (kind === 'ellipse') x.ellipse(+attr(tag, 'cx'), +attr(tag, 'cy'), +attr(tag, 'rx'), +attr(tag, 'ry'), 0, 0, Math.PI * 2);
      else roundRect(x, +attr(tag, 'x'), +attr(tag, 'y'), +attr(tag, 'width'), +attr(tag, 'height'), +(attr(tag, 'rx') || 0));
      x.stroke();
    }
  }
  function roundRect(x, a, b, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    x.moveTo(a + r, b);
    x.lineTo(a + w - r, b); x.quadraticCurveTo(a + w, b, a + w, b + r);
    x.lineTo(a + w, b + h - r); x.quadraticCurveTo(a + w, b + h, a + w - r, b + h);
    x.lineTo(a + r, b + h); x.quadraticCurveTo(a, b + h, a, b + h - r);
    x.lineTo(a, b + r); x.quadraticCurveTo(a, b, a + r, b);
  }
  function hexA(hex, a) {
    var h = hex.replace('#', '');
    return 'rgba(' + parseInt(h.substr(0, 2), 16) + ',' + parseInt(h.substr(2, 2), 16) + ',' + parseInt(h.substr(4, 2), 16) + ',' + a + ')';
  }

  /* 設備 pin：圓形圖示 */
  function iconTexture(sysIcon, key, tone) {
    var ck = 'ic_' + key + '_' + tone;
    if (texCache[ck]) return texCache[ck];
    var S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
    var x = cv.getContext('2d'), col = TONE_COLOR[tone] || TONE_COLOR.ok;
    var gr = x.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S / 2);
    gr.addColorStop(0, hexA(col, 0.5)); gr.addColorStop(1, hexA(col, 0));
    x.fillStyle = gr; x.fillRect(0, 0, S, S);
    x.beginPath(); x.arc(S / 2, S / 2, 40, 0, Math.PI * 2);
    x.fillStyle = 'rgba(8,14,22,0.92)'; x.fill();
    x.lineWidth = 3.5; x.strokeStyle = col; x.stroke();
    try {
      x.save(); x.translate(S / 2 - 26, S / 2 - 26); x.scale(52 / 24, 52 / 24);
      x.strokeStyle = col; x.lineWidth = 1.7; x.lineJoin = 'round'; x.lineCap = 'round';
      drawSvgIcon(x, sysIcon); x.restore();
    } catch (e) {
      x.beginPath(); x.arc(S / 2, S / 2, 13, 0, Math.PI * 2); x.fillStyle = col; x.fill();
    }
    var t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearFilter;
    texCache[ck] = t; return t;
  }

  /* 聚合 pin：名稱＋異常數／總數 的標籤牌 */
  function labelTexture(name, countText, tone, big) {
    var ck = 'lb_' + name + '|' + countText + '|' + tone + '|' + (big ? 1 : 0);
    if (texCache[ck]) return texCache[ck];
    var col = TONE_COLOR[tone] || TONE_COLOR.ok;
    var quiet = (tone === 'ok');                       // 正常狀態低調呈現
    var edge = quiet ? 'rgba(120,165,190,0.45)' : col;
    var H = big ? 96 : 84;
    var fName = big ? 44 : 38, fCnt = big ? 36 : 32;
    var probe = document.createElement('canvas').getContext('2d');
    probe.font = '500 ' + fName + 'px "Noto Sans TC","PingFang TC",sans-serif';
    var wName = probe.measureText(name).width;
    probe.font = '400 ' + fCnt + 'px "Noto Sans TC",sans-serif';
    var wCnt = probe.measureText(countText).width;
    var padL = 30, dotR = big ? 11 : 10;
    var W = Math.ceil(padL + dotR * 2 + 14 + wName + 22 + wCnt + 28);

    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H + 24;           // 下方留箭頭空間
    var x = cv.getContext('2d');
    if (!quiet) { x.shadowColor = hexA(col, 0.5); x.shadowBlur = 18; }
    x.beginPath(); roundRect(x, 4, 4, W - 8, H - 8, (H - 8) / 2);
    x.fillStyle = quiet ? 'rgba(7,12,20,0.82)' : 'rgba(9,14,22,0.94)'; x.fill();
    x.shadowBlur = 0;
    x.lineWidth = quiet ? 2 : 3; x.strokeStyle = edge; x.stroke();
    // 指向地面的小箭頭
    x.beginPath();
    x.moveTo(W / 2 - 12, H - 10); x.lineTo(W / 2 + 12, H - 10); x.lineTo(W / 2, H + 16);
    x.closePath(); x.fillStyle = quiet ? 'rgba(7,12,20,0.82)' : 'rgba(9,14,22,0.94)'; x.fill();
    x.strokeStyle = edge; x.lineWidth = quiet ? 2 : 3; x.stroke();
    // 狀態圓點
    x.beginPath(); x.arc(padL + dotR, H / 2, dotR, 0, Math.PI * 2);
    x.fillStyle = col; x.fill();
    // 名稱
    x.font = '500 ' + fName + 'px "Noto Sans TC","PingFang TC",sans-serif';
    x.fillStyle = quiet ? '#C4D4E2' : '#F0F6FB'; x.textBaseline = 'middle';
    x.fillText(name, padL + dotR * 2 + 14, H / 2 + 1);
    // 計數
    x.font = '400 ' + fCnt + 'px "Noto Sans TC",sans-serif';
    x.fillStyle = quiet ? 'rgba(140,165,185,0.85)' : col;
    x.textAlign = 'right';
    x.fillText(countText, W - 26, H / 2 + 1);

    var t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearFilter;
    t.userData = { aspect: cv.width / cv.height };
    texCache[ck] = t; return t;
  }

  function textSprite(text, color, size) {
    var cv = document.createElement('canvas'), ctx = cv.getContext('2d'), f = size || 28;
    ctx.font = f + 'px "Noto Sans TC","PingFang TC",sans-serif';
    cv.width = Math.ceil(ctx.measureText(text).width) + 24; cv.height = f + 18;
    ctx = cv.getContext('2d');
    ctx.font = f + 'px "Noto Sans TC","PingFang TC",sans-serif';
    ctx.textBaseline = 'middle'; ctx.fillStyle = color || '#cfe';
    ctx.fillText(text, 12, cv.height / 2);
    var t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearFilter;
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, opacity: 0.8 }));
    sp.scale.set(cv.width * 0.14, cv.height * 0.14, 1);
    sp.raycast = function () {};
    return sp;
  }

  /* ============================================================
     視圖：依目前層級重建標記
     spec = { level:'cityzone'|'zone'|'place'|'device', sysId, nodes:[], devices:[] }
     ============================================================ */
  var ringGeo = null;
  function setView(spec) {
    // 清空上一層的標記
    var kids = pinGroup.children.slice ? pinGroup.children.slice() : [];
    for (var i = 0; i < kids.length; i++) {
      var o = kids[i];
      pinGroup.remove(o);
      if (o.material && o.material.dispose) o.material.dispose();
      if (o.geometry && o.geometry !== ringGeo && o.geometry.dispose) o.geometry.dispose();
    }
    pinList = [];
    if (!ringGeo) ringGeo = new THREE.RingGeometry(0.86, 1, 32);

    var level = spec.level;
    var sys = spec.sysId ? C.system(spec.sysId) : null;
    var mainPins = [];

    if (level === 'device') {
      (spec.devices || []).forEach(function (d) { addDevicePin(d); });
    } else {
      (spec.nodes || []).forEach(function (n, i) { addNodePin(n, level, false, i); });
    }
    mainPins = pinList.slice();
    // 同層的其他群組保留為淡化標記，可直接橫向切換，不必回上一層
    (spec.siblings || []).forEach(function (n, i) { addNodePin(n, spec.siblingLevel || level, true, i); });

    dimmed = !!spec.sysId;
    bldgMats.forEach(function (m) {
      if (m.isLineBasicMaterial) m.opacity = dimmed ? 0.16 : 0.42;
      else if (m.isMeshBasicMaterial) m.opacity = dimmed ? 0.2 : 0.55;
      else m.opacity = dimmed ? 0.34 : 0.72;
    });
    zoneLabels.forEach(function (l) { l.material.opacity = (level === 'cityzone' || level === 'zone') ? 0 : 0.55; });

    if (spec.fit !== false) fitToPins(mainPins);
  }

  function addNodePin(n, level, sibling, idx) {
    var big = (level === 'cityzone' || level === 'zone');
    var c = n.counts;
    var tone = c.TONE;
    var txt = c.BAD + '/' + c.TOTAL;
    var label = n.short || n.name;
    var tex = labelTexture(label, txt, tone, big);
    var mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    var sp = new THREE.Sprite(mat);
    sp.renderOrder = sibling ? 26 : 30;
    // 交錯高度，避免密集區域的標籤互相重疊
    var stagger = big ? 0 : ((idx || 0) % 4) * 17;
    var y = big ? 132 : Math.max(46, (n.pos[1] || 0) + 40) + stagger;
    sp.position.set(n.pos[0], y, n.pos[2]);
    sp.userData = { node: n, label: label, aspect: (tex.userData && tex.userData.aspect) || 3.2,
                    big: big, tone: tone, sibling: !!sibling };
    pinGroup.add(sp); pinList.push(sp);

    // 垂直細線
    var line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(n.pos[0], 1, n.pos[2]), new THREE.Vector3(n.pos[0], y - 8, n.pos[2])]),
      new THREE.LineBasicMaterial({ color: new THREE.Color(TONE_COLOR[tone]), transparent: true, opacity: 0.35 }));
    line.raycast = function () {};
    pinGroup.add(line); sp.userData.line = line;

    // 地面基座環
    var base = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: new THREE.Color(TONE_COLOR[tone]), transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
    base.rotation.x = -Math.PI / 2;
    base.position.set(n.pos[0], 0.7, n.pos[2]);
    base.scale.setScalar(big ? 26 : 14);
    base.raycast = function () {};
    pinGroup.add(base); sp.userData.base = base;

    // 警報擴散環
    var ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: 0xD8574B, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(n.pos[0], 0.9, n.pos[2]);
    ring.visible = false; ring.raycast = function () {};
    pinGroup.add(ring); sp.userData.ring = ring;
    sp.userData.ringBase = big ? 30 : 16;
  }

  function addDevicePin(d) {
    var sys = C.system(d.sysId);              // 跨系統視圖也能用，各設備取自己的系統圖示
    var tone = C.TONE[d.status];
    var mat = new THREE.SpriteMaterial({ map: iconTexture(sys.icon, sys.id, tone), transparent: true, depthTest: false, depthWrite: false });
    var sp = new THREE.Sprite(mat);
    sp.renderOrder = 20;
    sp.position.set(d.pos[0], d.pos[1] + 12, d.pos[2]);
    sp.userData = { dev: d, sysId: sys.id, tone: tone };
    pinGroup.add(sp); pinList.push(sp);

    var beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, Math.max(6, d.pos[1] + 12), 5),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(TONE_COLOR[tone]), transparent: true, opacity: 0.28 }));
    beam.position.set(d.pos[0], (d.pos[1] + 12) / 2, d.pos[2]);
    beam.raycast = function () {};
    pinGroup.add(beam); sp.userData.beam = beam;

    var ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: 0xD8574B, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(d.pos[0], 0.8, d.pos[2]);
    ring.visible = false; ring.raycast = function () {};
    pinGroup.add(ring); sp.userData.ring = ring; sp.userData.ringBase = 6;
  }

  /* 狀態變動時只換貼圖，不重建 */
  function refreshTones() {
    pinList.forEach(function (p) {
      var u = p.userData;
      if (u.dev) {
        var t = C.TONE[u.dev.status];
        if (t === u.tone) return;
        u.tone = t;
        p.material.map = iconTexture(C.system(u.sysId).icon, u.sysId, t);
        p.material.needsUpdate = true;
        if (u.beam) u.beam.material.color.set(TONE_COLOR[t]);
      } else if (u.node) {
        var c = u.node.counts, t2 = c.TONE, txt = c.BAD + '/' + c.TOTAL;
        var key = t2 + txt;
        if (key === u.lastKey) return;
        u.lastKey = key; u.tone = t2;
        p.material.map = labelTexture(u.label || u.node.name, txt, t2, u.big);
        p.material.needsUpdate = true;
        if (u.line) u.line.material.color.set(TONE_COLOR[t2]);
        if (u.base) u.base.material.color.set(TONE_COLOR[t2]);
      }
    });
  }

  /* 取景：以主要內容為中心，範圍計入群組本身的涵蓋半徑，
     並適度把同層的其他標記也納入視野 */
  function bbox(pins) {
    var b = { minx: 1e9, maxx: -1e9, minz: 1e9, maxz: -1e9, ok: false };
    pins.forEach(function (p) {
      var e = (p.userData.node && p.userData.node.extent) || 8;
      b.minx = Math.min(b.minx, p.position.x - e); b.maxx = Math.max(b.maxx, p.position.x + e);
      b.minz = Math.min(b.minz, p.position.z - e); b.maxz = Math.max(b.maxz, p.position.z + e);
      b.ok = true;
    });
    return b;
  }
  function fitToPins(mainPins) {
    var main = (mainPins && mainPins.length) ? mainPins : pinList;
    if (!main.length) return;
    var bm = bbox(main), ba = bbox(pinList);
    var cx = (bm.minx + bm.maxx) / 2, cz = (bm.minz + bm.maxz) / 2;
    var spanMain = Math.max(bm.maxx - bm.minx, bm.maxz - bm.minz, 60);
    var spanAll = ba.ok ? Math.max(ba.maxx - ba.minx, ba.maxz - ba.minz, 60) : spanMain;
    // 主要內容要看得完整；同層其他標記以較低權重納入，不會為了它們拉太遠
    var r = Math.max(spanMain * 1.95, spanAll * 0.62);
    flyTo(new THREE.Vector3(cx, 0, cz), C.clamp(r, 300, 1050), 0.88);
  }

  /* ---------------- 焦點標記 ---------------- */
  var focusRing, focusBeam;
  function buildFocus() {
    focusRing = new THREE.Mesh(new THREE.RingGeometry(9, 10.4, 48),
      new THREE.MeshBasicMaterial({ color: 0xC9A227, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    focusRing.rotation.x = -Math.PI / 2;
    focusBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 200, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xC9A227, transparent: true, opacity: 0.14, side: THREE.DoubleSide }));
    focusGroup.add(focusRing); focusGroup.add(focusBeam);
    focusGroup.visible = false;
  }
  /* 選取設備：預設不改變鏡頭，只在原本的區域視角上標出位置。
     若設備跑到畫面外才輕微平移過去；要真正拉近請呼叫 zoomToDevice() */
  function focusDevice(d) {
    selectedDev = d;
    focusGroup.visible = true;
    focusRing.position.set(d.pos[0], 0.6, d.pos[2]);
    focusBeam.position.set(d.pos[0], 100, d.pos[2]);
    var v = new THREE.Vector3(d.pos[0], d.pos[1], d.pos[2]).project(camera);
    if (Math.abs(v.x) > 0.72 || Math.abs(v.y) > 0.72 || v.z > 1) {
      flyTo(new THREE.Vector3(d.pos[0], 0, d.pos[2]), cam.tRadius);   // 只平移，不改變距離
    }
  }
  function zoomToDevice(d, radius) {
    if (!d) return;
    flyTo(new THREE.Vector3(d.pos[0], d.pos[1] * 0.5, d.pos[2]), radius || 130, 0.78);
  }
  function clearFocus() { selectedDev = null; if (focusGroup) focusGroup.visible = false; }

  /* ============================================================ 控制 */
  function bindControls() {
    var el = renderer.domElement;
    el.addEventListener('pointerdown', function (e) {
      cam.auto = false;
      var r0 = el.getBoundingClientRect();
      pointer.x = ((e.clientX - r0.left) / r0.width) * 2 - 1;
      pointer.y = -((e.clientY - r0.top) / r0.height) * 2 + 1;
      cam.dragging = true; cam.panning = e.button === 2 || e.shiftKey;
      cam.lx = e.clientX; cam.ly = e.clientY; cam.moved = 0;
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
    });
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      if (!cam.dragging) return;
      var dx = e.clientX - cam.lx, dy = e.clientY - cam.ly;
      cam.moved += Math.abs(dx) + Math.abs(dy);
      cam.lx = e.clientX; cam.ly = e.clientY;
      if (cam.panning) {
        var f = cam.tRadius * 0.0016;
        var right = new THREE.Vector3(Math.cos(cam.tTheta + Math.PI / 2), 0, Math.sin(cam.tTheta + Math.PI / 2));
        var fwd = new THREE.Vector3(Math.cos(cam.tTheta), 0, Math.sin(cam.tTheta));
        cam.tTarget.addScaledVector(right, -dx * f).addScaledVector(fwd, -dy * f);
        clampTarget();
      } else {
        cam.tTheta -= dx * 0.005;
        cam.tPhi = C.clamp(cam.tPhi - dy * 0.004, 0.16, 1.42);
      }
    });
    function up(e) {
      if (cam.dragging && cam.moved < 6) handleClick();
      cam.dragging = false;
      try { el.releasePointerCapture(e.pointerId); } catch (err) {}
    }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    el.addEventListener('wheel', function (e) {
      e.preventDefault(); cam.auto = false;
      cam.tRadius = C.clamp(cam.tRadius * (1 + (e.deltaY > 0 ? 0.12 : -0.12)), 45, 1600);
    }, { passive: false });
    var pd = 0;
    el.addEventListener('touchstart', function (e) { if (e.touches.length === 2) pd = td(e); }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2) {
        var d = td(e);
        if (pd) cam.tRadius = C.clamp(cam.tRadius * (pd / d), 45, 1600);
        pd = d; cam.auto = false;
      }
    }, { passive: true });
    function td(e) { var a = e.touches[0], b = e.touches[1]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); }
  }
  function clampTarget() {
    cam.tTarget.x = C.clamp(cam.tTarget.x, -420, 420);
    cam.tTarget.z = C.clamp(cam.tTarget.z, -420, 420);
  }
  function handleClick() {
    var hit = pick();
    if (hit && global.CityLensUI) {
      if (hit.userData.dev) global.CityLensUI.onPinClick(hit.userData.sysId, hit.userData.dev);
      else global.CityLensUI.onNodeClick(hit.userData.node);
    }
  }
  function pick() {
    if (!pinList.length) return null;
    raycaster.setFromCamera(pointer, camera);
    var hits = raycaster.intersectObjects(pinList, false);
    return hits.length ? hits[0].object : null;
  }

  function flyTo(target, radius, phi, theta) {
    cam.auto = false;
    cam.tTarget.copy(target); cam.tRadius = radius;
    if (phi !== undefined) cam.tPhi = phi;
    if (theta !== undefined) cam.tTheta = theta;
    clampTarget();
  }
  function resetView() { flyTo(new THREE.Vector3(0, 0, 0), 800, 0.9); }
  function resize() {
    if (!wrap) return;
    var w = wrap.clientWidth, h = wrap.clientHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
  }

  /* ---------------- 動畫 ---------------- */
  var clock = 0, frameErr = 0;
  function animate() {
    requestAnimationFrame(animate);
    try { frame(); } catch (e) {
      if (frameErr++ < 3 && window.console) console.error('[CityLens] render frame error', e);
    }
  }
  function frame() {
    clock += 0.016;
    if (cam.auto) cam.tTheta += cam.autoSpeed * 16;
    var k = 0.085;
    cam.theta += (cam.tTheta - cam.theta) * k;
    cam.phi += (cam.tPhi - cam.phi) * k;
    cam.radius += (cam.tRadius - cam.radius) * k;
    cam.target.lerp(cam.tTarget, k);
    var sp = Math.sin(cam.phi), cp = Math.cos(cam.phi);
    camera.position.set(
      cam.target.x + cam.radius * sp * Math.cos(cam.theta),
      cam.target.y + cam.radius * cp,
      cam.target.z + cam.radius * sp * Math.sin(cam.theta));
    camera.lookAt(cam.target);

    var pulse = (clock * 0.9) % 1;
    var blink = 0.45 + Math.abs(Math.sin(clock * 3.2)) * 0.55;

    pinList.forEach(function (p) {
      var u = p.userData, ring = u.ring;
      /* 只有「需立即處置」的事件才閃爍；一般異常只上紅色不閃 */
      var urgent = u.dev ? (u.dev.status === 'ALARM' && u.dev.urgent)
                         : (u.node && u.node.counts.URGENT > 0);
      var dist = p.position.distanceTo(camera.position);
      if (u.node) {
        // 尺寸只跟距離有關，不因狀態忽大忽小
        var hgt = C.clamp(dist * (u.big ? 0.030 : 0.024), u.big ? 15 : 12, u.big ? 62 : 48);
        if (u.sibling) hgt *= 0.82;
        p.scale.set(hgt * u.aspect, hgt, 1);
        var base = u.sibling ? 0.5 : (u.tone === 'ok' ? 0.88 : 1);
        p.material.opacity = urgent ? blink * (u.sibling ? 0.7 : 1) : base;
        if (u.base) u.base.material.opacity = u.sibling ? 0.12 : (u.tone === 'ok' ? 0.2 : 0.34);
        if (u.line) u.line.material.opacity = u.sibling ? 0.14 : 0.35;
      } else {
        var s = C.clamp(dist * 0.042, 9, 36);
        var sel = selectedDev && u.dev === selectedDev;
        if (sel) s *= 1.4;
        p.scale.set(s, s, 1);
        p.material.opacity = urgent ? blink : (sel ? 1 : 0.94);
      }
      if (ring) {
        ring.visible = urgent;
        if (urgent) {
          ring.scale.setScalar((u.ringBase || 6) * (0.7 + pulse * 2.1));
          ring.material.opacity = 0.7 * (1 - pulse);
        }
      }
    });

    jets.forEach(function (j) {
      var h = 8 + Math.abs(Math.sin(clock * 1.6 + j.userData.phase)) * 26;
      j.scale.y = h / 20; j.position.y = h / 2;
      j.material.opacity = 0.18 + Math.abs(Math.sin(clock * 1.6 + j.userData.phase)) * 0.3;
    });
    waterMats.forEach(function (m) { m.opacity = 0.86 + Math.sin(clock * 0.7) * 0.05; });

    if (focusGroup && focusGroup.visible) {
      focusRing.material.opacity = 0.55 + Math.abs(Math.sin(clock * 2.4)) * 0.45;
      focusRing.scale.setScalar(1 + Math.sin(clock * 2.4) * 0.06);
    }
    // 移動中的接駁車
    pinList.forEach(function (p) {
      var d = p.userData.dev;
      if (d && d.type === 'bus') {
        p.position.set(d.pos[0], d.pos[1] + 12, d.pos[2]);
        if (p.userData.beam) p.userData.beam.position.set(d.pos[0], (d.pos[1] + 12) / 2, d.pos[2]);
      }
    });

    if (!cam.dragging) {
      var h2 = pick();
      if (h2 !== hovered || h2) {
        hovered = h2;
        canvas.style.cursor = h2 ? 'pointer' : 'grab';
        if (global.CityLensUI) {
          global.CityLensUI.onPinHover(h2 ? (h2.userData.dev || h2.userData.node) : null,
                                       h2 ? projectToScreen(h2.position) : null);
        }
      }
    }
    renderer.render(scene, camera);
  }

  function projectToScreen(v3) {
    var v = v3.clone().project(camera);
    var r = canvas.getBoundingClientRect();
    return { x: (v.x * 0.5 + 0.5) * r.width, y: (-v.y * 0.5 + 0.5) * r.height };
  }

  global.CityLensScene = {
    init: init, setView: setView, refreshTones: refreshTones,
    focusDevice: focusDevice, zoomToDevice: zoomToDevice, clearFocus: clearFocus,
    resetView: resetView, resize: resize, project: projectToScreen
  };
})(window);
