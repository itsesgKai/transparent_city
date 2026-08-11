/* ============================================================
   CityLens 城市透鏡 — core.js
   世界模型（分區 / 樓棟 / 道路 / 水域）與共用工具
   1 world unit = 1 m
   ============================================================ */
(function (global) {
  'use strict';

  /* ---------- 種子亂數（確保每次開啟資料一致） ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rng = mulberry32(20260807);
  function rnd() { return rng(); }
  function rand(a, b) { return a + rng() * (b - a); }
  function randInt(a, b) { return Math.floor(a + rng() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(rng() * arr.length)]; }
  function chance(p) { return rng() < p; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  function fmt(n, d) {
    if (n === null || n === undefined || isNaN(n)) return '--';
    d = d === undefined ? 0 : d;
    return Number(n).toLocaleString('zh-TW', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function nowHM(offsetSec) {
    var d = new Date(Date.now() - (offsetSec || 0) * 1000);
    return pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2);
  }
  function nowHMS(offsetSec) {
    var d = new Date(Date.now() - (offsetSec || 0) * 1000);
    return pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2) + ':' + pad(d.getSeconds(), 2);
  }
  function ago(sec) {
    if (sec < 60) return Math.round(sec) + ' 秒前';
    if (sec < 3600) return Math.round(sec / 60) + ' 分鐘前';
    return Math.round(sec / 3600) + ' 小時前';
  }

  /* ---------- 分區（園區錨點） ---------- */
  var ZONES = {
    'RES-8-1':  { id: 'RES-8-1',  name: '8-1 社區',   short: '8-1',   cx: -165, cz: -170, w: 200, d: 150, kind: 'res' },
    'RES-9-1':  { id: 'RES-9-1',  name: '9-1 社區',   short: '9-1',   cx:  165, cz: -170, w: 200, d: 150, kind: 'res' },
    'RES-10-1': { id: 'RES-10-1', name: '10-1 社區',  short: '10-1',  cx: -165, cz:  170, w: 200, d: 150, kind: 'res' },
    'PK-H':     { id: 'PK-H',     name: '中央公園・會館', short: 'PK-H', cx: 0, cz: 0,   w: 250, d: 250, kind: 'park' },
    'C-1':      { id: 'C-1',      name: '商場・生活館', short: 'C-1',  cx:  165, cz:  170, w: 190, d: 150, kind: 'com' },
    'B1-P':     { id: 'B1-P',     name: 'B1 停車場',  short: 'B1-P',  cx:    0, cz:  230, w: 210, d: 70,  kind: 'park_lot' }
  };
  var ZONE_LIST = Object.keys(ZONES).map(function (k) { return ZONES[k]; });

  /* ---------- 樓棟 ---------- */
  var TOWERS = [];
  (function buildTowers() {
    var clusters = [
      { zone: 'RES-8-1',  cx: -165, cz: -170, cols: 3, rows: 2, prefix: '8-1' },
      { zone: 'RES-9-1',  cx:  165, cz: -170, cols: 3, rows: 2, prefix: '9-1' },
      { zone: 'RES-10-1', cx: -165, cz:  170, cols: 3, rows: 2, prefix: '10-1' }
    ];
    clusters.forEach(function (c) {
      var gx = 62, gz = 72;
      for (var r = 0; r < c.rows; r++) {
        for (var i = 0; i < c.cols; i++) {
          var idx = r * c.cols + i + 1;
          var floors = randInt(21, 28);
          TOWERS.push({
            id: c.prefix + '-' + pad(idx, 2),
            name: c.prefix + ' 社區 ' + String.fromCharCode(64 + idx) + ' 棟',
            building: c.prefix + '-' + String.fromCharCode(64 + idx),
            zone: c.zone,
            x: c.cx + (i - (c.cols - 1) / 2) * gx + rand(-4, 4),
            z: c.cz + (r - (c.rows - 1) / 2) * gz + rand(-4, 4),
            w: rand(24, 30), d: rand(22, 28),
            floors: floors, h: floors * 3.2,
            kind: 'res'
          });
        }
      }
    });
    // 商場 / 生活館
    TOWERS.push({ id: 'C-1-M', name: '生活商場主棟', building: 'C-1-M', zone: 'C-1', x: 150, z: 165, w: 110, d: 78, floors: 5, h: 26, kind: 'com' });
    TOWERS.push({ id: 'C-1-O', name: '商辦服務樓', building: 'C-1-O', zone: 'C-1', x: 228, z: 200, w: 34, d: 34, floors: 12, h: 44, kind: 'com' });
    // 會館（中央公園南側）
    TOWERS.push({ id: 'PK-H-C', name: '帝寶會館', building: 'PK-H-C', zone: 'PK-H', x: 0, z: 96, w: 84, d: 40, floors: 3, h: 15, kind: 'club' });
  })();

  function towerById(id) { for (var i = 0; i < TOWERS.length; i++) if (TOWERS[i].id === id) return TOWERS[i]; return null; }
  function towersOfZone(z) { return TOWERS.filter(function (t) { return t.zone === z; }); }

  /* ---------- 道路（供路燈 / 交通 / 公車佈點） ---------- */
  var ROADS = [
    { id: 'R-OUT-N', name: '園區外環北道', pts: [[-270, -265], [270, -265]] },
    { id: 'R-OUT-S', name: '園區外環南道', pts: [[-270,  268], [270,  268]] },
    { id: 'R-OUT-W', name: '園區外環西道', pts: [[-270, -265], [-270, 268]] },
    { id: 'R-OUT-E', name: '園區外環東道', pts: [[ 270, -265], [ 270, 268]] },
    { id: 'R-MID-N', name: '中庭北環道', pts: [[-150, -140], [150, -140]] },
    { id: 'R-MID-S', name: '中庭南環道', pts: [[-150,  140], [150,  140]] },
    { id: 'R-MID-W', name: '中庭西環道', pts: [[-150, -140], [-150, 140]] },
    { id: 'R-MID-E', name: '中庭東環道', pts: [[ 150, -140], [ 150, 140]] },
    { id: 'R-AX-W',  name: '西側連通道', pts: [[-270, 0], [-150, 0]] },
    { id: 'R-AX-E',  name: '東側連通道', pts: [[ 150, 0], [ 270, 0]] }
  ];

  // 沿一條 polyline 取樣點
  function samplePath(pts, count, jitter) {
    var segs = [], total = 0, i;
    for (i = 0; i < pts.length - 1; i++) {
      var dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1];
      var len = Math.sqrt(dx * dx + dz * dz);
      segs.push({ a: pts[i], b: pts[i + 1], len: len }); total += len;
    }
    var out = [];
    for (i = 0; i < count; i++) {
      var t = (i + 0.5) / count * total, acc = 0, s;
      for (var j = 0; j < segs.length; j++) {
        if (acc + segs[j].len >= t) { s = segs[j]; break; }
        acc += segs[j].len;
      }
      if (!s) s = segs[segs.length - 1];
      var u = (t - acc) / s.len;
      out.push([
        s.a[0] + (s.b[0] - s.a[0]) * u + (jitter ? rand(-jitter, jitter) : 0),
        s.a[1] + (s.b[1] - s.a[1]) * u + (jitter ? rand(-jitter, jitter) : 0)
      ]);
    }
    return out;
  }

  /* ---------- 中央公園水域 / 綠地 ---------- */
  var LAKE = { cx: -52, cz: 18, rx: 62, rz: 40, name: '中央公園智慧湖泊' };
  var WATERSHOW = { cx: 58, cz: -22, r: 30, name: '中央公園水舞池' };
  var TREE_ISLANDS = [
    { id: 'IRR-A', name: '中庭樹島 A', cx: 20, cz: 62, r: 20 },
    { id: 'IRR-B', name: '中庭樹島 B', cx: -110, cz: -60, r: 17 },
    { id: 'IRR-C', name: '湖畔草坡', cx: -8, cz: -70, r: 22 },
    { id: 'IRR-D', name: '會館前庭', cx: 62, cz: 74, r: 16 },
    { id: 'IRR-E', name: '西側林蔭道', cx: -122, cz: 92, r: 15 },
    { id: 'IRR-F', name: '東側緩坡綠帶', cx: 118, cz: 34, r: 15 },
    { id: 'IRR-G', name: '北側喬木區', cx: -96, cz: -108, r: 14 },
    { id: 'IRR-H', name: '兒童遊戲場綠帶', cx: 104, cz: 96, r: 14 },
    { id: 'IRR-I', name: '外環行道樹（西）', cx: -244, cz: 40, r: 13 }
  ];

  /* 是否落在中央公園（避免物件蓋到湖上） */
  function inLake(x, z) {
    var a = (x - LAKE.cx) / LAKE.rx, b = (z - LAKE.cz) / LAKE.rz;
    return a * a + b * b < 1.05;
  }

  /* ---------- 狀態調色 ---------- */
  var STATUS = {
    NORMAL:  { key: 'NORMAL',  label: '正常',   color: '#3FBFA8' },
    ALARM:   { key: 'ALARM',   label: '異常',   color: '#D8574B' },
    OFFLINE: { key: 'OFFLINE', label: '未連線', color: '#7C8FA3' },
    MAINT:   { key: 'MAINT',   label: '維養中', color: '#E0A33E' }
  };
  /* 聚合時取最嚴重的狀態：警報 > 維養 > 未連線 > 正常 */
  var SEVERITY = { ALARM: 3, MAINT: 2, OFFLINE: 1, NORMAL: 0 };
  var TONE = { ALARM: 'alarm', MAINT: 'maint', OFFLINE: 'off', NORMAL: 'ok' };
  function worst(devices) {
    var w = 'NORMAL';
    for (var i = 0; i < devices.length; i++) {
      if (SEVERITY[devices[i].status] > SEVERITY[w]) w = devices[i].status;
    }
    return w;
  }
  function tally(devices) {
    var c = { NORMAL: 0, ALARM: 0, OFFLINE: 0, MAINT: 0, URGENT: 0, TOTAL: devices.length };
    devices.forEach(function (d) {
      c[d.status]++;
      // urgent＝需立即處置的事件（消防警報、落水、公廁 SOS、地震警報）
      if (d.status === 'ALARM' && d.urgent) c.URGENT++;
    });
    c.BAD = c.ALARM + c.OFFLINE + c.MAINT;   // 「非正常」數
    c.WORST = worst(devices);
    c.TONE = TONE[c.WORST];
    return c;
  }

  /* ---------- 角色 ---------- */
  var ROLES = {
    R: { key: 'R', name: '住戶', desc: '只看得到與生活相關、且不涉及他人個資的資訊' },
    M: { key: 'M', name: '管理者', desc: '全園區營運視角，可見所有維運與事件資訊' },
    I: { key: 'I', name: '巡檢員', desc: '現場維運視角，以設備健康與待處理事件為主' }
  };

  global.CL = global.CL || {};
  Object.assign(global.CL, {
    rnd: rnd, rand: rand, randInt: randInt, pick: pick, chance: chance,
    clamp: clamp, pad: pad, fmt: fmt, ago: ago, nowHM: nowHM, nowHMS: nowHMS,
    mulberry32: mulberry32,
    ZONES: ZONES, ZONE_LIST: ZONE_LIST, TOWERS: TOWERS,
    towerById: towerById, towersOfZone: towersOfZone,
    ROADS: ROADS, samplePath: samplePath,
    LAKE: LAKE, WATERSHOW: WATERSHOW, TREE_ISLANDS: TREE_ISLANDS, inLake: inLake,
    STATUS: STATUS, ROLES: ROLES,
    SEVERITY: SEVERITY, TONE: TONE, worst: worst, tally: tally
  });
})(window);
