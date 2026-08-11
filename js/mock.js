/* ============================================================
   CityLens 城市透鏡 — mock.js
   各子系統的 mockup 設備清單、即時數值、KPI 與圖表資料
   ※ 全部為展示用模擬資料，非真實場域數據
   ============================================================ */
(function (global) {
  'use strict';
  var C = global.CL;
  var rand = C.rand, randInt = C.randInt, pick = C.pick, chance = C.chance,
      clamp = C.clamp, pad = C.pad, fmt = C.fmt, ago = C.ago, nowHMS = C.nowHMS, nowHM = C.nowHM;

  var DATA = {};      // sysId -> { devices, meta }
  var TICK = 0;

  function zName(z) { return C.ZONES[z] ? C.ZONES[z].name : z; }

  function dev(o) {
    o.mapped = o.mapped !== false;
    o.status = o.status || 'NORMAL';
    o.groups = o.groups || [];
    o.typeName = o.typeName || '';
    o.zoneName = o.zoneName || zName(o.zone);
    o.coreText = o.core ? (o.core.text !== undefined ? o.core.text : (fmt(o.core.value, o.core.d || 0) + (o.core.unit ? ' ' + o.core.unit : ''))) : '';
    return o;
  }
  function g(label, items) { return { label: label, items: items }; }
  function it(l, v, opt) { var o = { l: l, v: v }; if (opt) Object.assign(o, opt); return o; }

  /* 依權重挑狀態 */
  function rollStatus(pNormal, pOffline, pAlarm, pMaint) {
    var r = C.rnd();
    if (r < pAlarm) return 'ALARM';
    if (r < pAlarm + pOffline) return 'OFFLINE';
    if (r < pAlarm + pOffline + pMaint) return 'MAINT';
    return 'NORMAL';
  }

  /* 產生一組時間序列 */
  function series(n, base, amp, wave) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var w = wave ? Math.sin((i / n) * Math.PI * 2 - Math.PI / 2) : 0;
      out.push(base + w * amp + rand(-amp * 0.18, amp * 0.18));
    }
    return out;
  }
  function hourLabels(n) {
    var out = [], h = new Date().getHours();
    for (var i = n - 1; i >= 0; i--) out.push(pad(((h - i) % 24 + 24) % 24, 2));
    return out;
  }
  function dayLabels(n) {
    var out = [], d = new Date();
    for (var i = n - 1; i >= 0; i--) {
      var x = new Date(d.getTime() - i * 864e5);
      out.push((x.getMonth() + 1) + '/' + x.getDate());
    }
    return out;
  }

  /* ================================================================
     1. 智慧能管 iPower
     ================================================================ */
  function buildPower() {
    var ds = [], i;
    var hvacSpec = [
      { id: 'HVAC-C1-01', name: '商場主空調冰水主機 01', zone: 'C-1', x: 150, z: 150, kw: [640, 880] },
      { id: 'HVAC-C1-02', name: '商場主空調冰水主機 02', zone: 'C-1', x: 168, z: 150, kw: [0, 0] },
      { id: 'HVAC-C1-03', name: '商場空調箱 AHU-3F', zone: 'C-1', x: 132, z: 178, kw: [48, 72] },
      { id: 'HVAC-PK-01', name: '會館空調主機', zone: 'PK-H', x: -18, z: 96, kw: [86, 132] },
      { id: 'HVAC-PK-02', name: '會館泳池除濕機組', zone: 'PK-H', x: 18, z: 96, kw: [24, 42] },
      { id: 'HVAC-81-01', name: '8-1 公區空調主機', zone: 'RES-8-1', x: -196, z: -130, kw: [42, 68] },
      { id: 'HVAC-91-01', name: '9-1 公區空調主機', zone: 'RES-9-1', x: 196, z: -130, kw: [40, 66] },
      { id: 'HVAC-101-01', name: '10-1 公區空調主機', zone: 'RES-10-1', x: -196, z: 210, kw: [38, 62] },
      { id: 'HVAC-B1-01', name: 'B1 停車場排風機組', zone: 'B1-P', x: -60, z: 236, kw: [28, 46] },
      { id: 'HVAC-B1-02', name: 'B1 停車場排風機組 02', zone: 'B1-P', x: 60, z: 236, kw: [26, 44] }
    ];
    hvacSpec.forEach(function (h) {
      var off = h.kw[1] === 0;
      var kw = off ? 0 : rand(h.kw[0], h.kw[1]);
      var st = off ? 'MAINT' : rollStatus(0, 0.03, 0, 0.02);
      ds.push(dev({
        sysId: 'ipower', id: h.id, name: h.name, type: 'hvac', typeName: 'HVAC 空調',
        zone: h.zone, pos: [h.x, 6, h.z], status: st,
        core: { label: '即時功率', value: kw, unit: 'kW', d: 1 },
        base: kw,
        groups: [
          g('監控數值', [
            it('送風溫度 temp_supply', (off ? '--' : rand(14.8, 17.6).toFixed(1) + ' °C')),
            it('回風溫度 temp_return', (off ? '--' : rand(22.5, 26.2).toFixed(1) + ' °C')),
            it('冰水出水溫度', (off ? '--' : rand(6.8, 8.4).toFixed(1) + ' °C')),
            it('運轉狀態', off ? '維養停機' : '運轉中'),
            it('資料更新時間', ago(rand(2, 25)))
          ]),
          g('資料來源', [
            it('資料表', 'ipower_sensors × ipower_readings'),
            it('場所鍵', 'omniverse_prim_path（棟別映射待確認）', { warn: true })
          ])
        ]
      }));
    });
    for (i = 1; i <= 4; i++) {
      var pv = rand(96, 138);
      ds.push(dev({
        sysId: 'ipower', id: 'PV-' + pad(i, 2), name: '屋頂太陽能陣列 ' + pad(i, 2), type: 'pv', typeName: '太陽能',
        zone: i <= 2 ? 'RES-8-1' : 'RES-9-1', pos: [(i <= 2 ? -165 : 165) + (i % 2 ? -40 : 40), 78, -170 + (i % 2 ? -30 : 30)],
        status: 'NORMAL', core: { label: '即時發電', value: pv, unit: 'kW', d: 1 }, base: pv,
        groups: [g('監控數值', [
          it('今日發電量', fmt(rand(420, 640), 0) + ' kWh'),
          it('模組溫度', rand(38, 52).toFixed(1) + ' °C'),
          it('逆變器狀態', '併網中'),
          it('資料更新時間', ago(rand(3, 20)))
        ])]
      }));
    }
    ds.push(dev({
      sysId: 'ipower', id: 'ESS-01', name: '園區儲能系統', type: 'ess', typeName: '儲能',
      zone: 'B1-P', pos: [0, 4, 240], status: 'NORMAL',
      core: { label: '儲能 SOC', value: 82, unit: '%', d: 0 }, base: 82,
      groups: [g('監控數值', [
        it('充放電狀態', '充電中'),
        it('額定容量', '1,200 kWh'),
        it('目前功率', '−148.0 kW（充電）'),
        it('電芯最高溫', rand(28, 34).toFixed(1) + ' °C'),
        it('資料更新時間', ago(rand(2, 12)))
      ])]
    }));
    var evPos = [[-80, 232], [-40, 232], [0, 232], [40, 232], [80, 232], [120, 232]];
    for (i = 1; i <= 6; i++) {
      var kw2 = chance(0.6) ? rand(7, 48) : 0;
      ds.push(dev({
        sysId: 'ipower', id: 'EVC-' + pad(i, 2), name: 'B1 充電樁群組 ' + pad(i, 2), type: 'ev', typeName: 'EV 充電',
        zone: 'B1-P', pos: [evPos[i - 1][0], 3, evPos[i - 1][1]], status: kw2 ? 'NORMAL' : rollStatus(0, 0.06, 0.02, 0.02),
        core: { label: '即時功率', value: kw2, unit: 'kW', d: 1 }, base: kw2,
        groups: [g('監控數值', [
          it('充電中車輛', kw2 ? randInt(1, 4) + ' 輛' : '0 輛'),
          it('槍數', '6 槍'),
          it('今日供電量', fmt(rand(60, 240), 0) + ' kWh'),
          it('資料更新時間', ago(rand(2, 30)))
        ])]
      }));
    }
    ds.push(dev({
      sysId: 'ipower', id: 'PANEL-LIGHT', name: '公區照明總配電盤', type: 'panel', typeName: '配電盤',
      zone: 'PK-H', pos: [-96, 4, 118], status: 'NORMAL',
      core: { label: '即時功率', value: 0, unit: 'kW', d: 1 }, base: 0,
      groups: [g('監控數值', [it('迴路狀態', '日間關機'), it('迴路數', '18 迴路'), it('資料更新時間', ago(rand(5, 40)))])]
    }));
    return { devices: ds };
  }

  /* ================================================================
     2. 智慧路燈 iStreetLight
     ================================================================ */
  function buildStreetLight() {
    var ds = [], total = 248, idx = 1;
    var lens = C.ROADS.map(function (r) {
      var dx = r.pts[1][0] - r.pts[0][0], dz = r.pts[1][1] - r.pts[0][1];
      return Math.sqrt(dx * dx + dz * dz);
    });
    var sum = lens.reduce(function (a, b) { return a + b; }, 0);
    C.ROADS.forEach(function (r, ri) {
      var n = Math.max(6, Math.round(total * lens[ri] / sum));
      var pts = C.samplePath(r.pts, n, 2.5);
      pts.forEach(function (p, i) {
        if (idx > total) return;
        var zone = 'PK-H';
        C.ZONE_LIST.forEach(function (z) {
          if (Math.abs(p[0] - z.cx) < z.w / 2 + 30 && Math.abs(p[1] - z.cz) < z.d / 2 + 30) zone = z.id;
        });
        var st = rollStatus(0, 0.022, 0, 0.008);
        var online = st !== 'OFFLINE';
        var main = online ? (chance(0.14) ? 0 : randInt(28, 92)) : 0;
        var sub = online ? (chance(0.5) ? 0 : randInt(0, 60)) : 0;
        var evts = st === 'ALARM' ? randInt(1, 3) : (chance(0.05) ? 1 : 0);
        ds.push(dev({
          sysId: 'istreetlight', id: 'SL-' + pad(idx, 3),
          name: r.name + ' 路燈 ' + pad(i + 1, 2), type: 'lamp', typeName: '智慧燈桿',
          zone: zone, road: r.name, pos: [p[0], 8, p[1]], status: st,
          mapped: idx % 8 === 1,
          lat: (24.7512 + p[1] / 111000).toFixed(6), lon: (120.9603 + p[0] / 101000).toFixed(6),
          mainLight: main, subLight: sub, events: evts,
          core: { label: '主燈亮度', value: main, unit: '%', d: 0 },
          groups: [
            g('設備狀態', [
              it('燈具連線', online ? '在線' : '離線', { bad: !online }),
              it('攝影機', online && chance(0.72) ? '在線' : '無串流'),
              it('LoRa 閘道', online && chance(0.86) ? '在線' : '離線'),
              it('最後更新', online ? nowHMS(rand(1, 30)) : nowHMS(rand(600, 5400)))
            ]),
            g('監控數值', [
              it('主燈亮度', main + ' %'),
              it('副燈亮度', sub + ' %'),
              it('燈條', online ? (randInt(20, 80) + ' %・效果 ' + randInt(1, 6) + '・' + pick(['#00ffcc', '#3f7fff', '#c9a227', '#ffffff'])) : '--'),
              it('待處理事件', evts + ' 件', { warn: evts > 0 })
            ]),
            g('位置', [
              it('道路', r.name),
              it('座標', ((24.7512 + p[1] / 111000).toFixed(6)) + ' / ' + ((120.9603 + p[0] / 101000).toFixed(6))),
              it('分區', zName(zone))
            ])
          ]
        }));
        idx++;
      });
    });
    while (ds.length > total) ds.pop();
    return { devices: ds };
  }

  /* ================================================================
     3. 智慧停車 iPark
     ================================================================ */
  function buildPark() {
    var ds = [], i;
    var gates = [
      { id: 'GATE-N1', n: 'B1 北側入口閘門', x: -70, z: 205 },
      { id: 'GATE-N2', n: 'B1 北側出口閘門', x: -30, z: 205 },
      { id: 'GATE-S1', n: 'B1 南側入口閘門', x: 40, z: 258 },
      { id: 'GATE-S2', n: 'B1 南側出口閘門', x: 80, z: 258 }
    ];
    gates.forEach(function (t) {
      var st = rollStatus(0, 0.04, 0, 0);
      ds.push(dev({
        sysId: 'ipark', id: t.id, name: t.n, type: 'gate', typeName: '閘門',
        zone: 'B1-P', pos: [t.x, 3, t.z], status: st,
        core: { label: '設備運作狀態', text: st === 'NORMAL' ? '正常・柵欄關閉' : (st === 'ALARM' ? '感應異常' : '未連線') },
        groups: [g('監控數值', [
          it('柵欄狀態', st === 'NORMAL' ? '關閉' : '--'),
          it('今日通行', fmt(randInt(180, 460)) + ' 車次'),
          it('辨識成功率', rand(94, 99.6).toFixed(1) + ' %'),
          it('最後更新', nowHMS(rand(2, 40)))
        ])]
      }));
    });
    var secs = ['A 區（住戶）', 'B 區（住戶）', 'C 區（住戶）', 'D 區（訪客）', 'E 區（訪客）', 'F 區（商場）', 'G 區（商場）', 'H 區（機車）'];
    var totalLots = 0, freeLots = 0;
    secs.forEach(function (s, k) {
      var cap = [96, 92, 88, 46, 44, 120, 110, 24][k];
      var free = randInt(Math.round(cap * 0.05), Math.round(cap * 0.4));
      totalLots += cap; freeLots += free;
      var st = rollStatus(0, 0.03, 0, 0);
      ds.push(dev({
        sysId: 'ipark', id: 'LOT-' + String.fromCharCode(65 + k), name: 'B1 ' + s + ' 車位感測群組', type: 'lot', typeName: '車位感測',
        zone: 'B1-P', pos: [-90 + k * 26, 2, 226 + (k % 2 ? 14 : -14)], status: st,
        cap: cap, free: free,
        core: { label: '剩餘車位', value: free, unit: '位', d: 0 },
        groups: [g('監控數值', [
          it('總車位', cap + ' 位'),
          it('已使用', (cap - free) + ' 位'),
          it('使用率', Math.round((cap - free) / cap * 100) + ' %'),
          it('感測器在線', (st === 'OFFLINE' ? '離線' : cap + ' / ' + cap)),
          it('最後更新', nowHMS(rand(2, 25)))
        ])]
      }));
    });
    for (i = 1; i <= 4; i++) {
      ds.push(dev({
        sysId: 'ipark', id: 'ANPR-' + pad(i, 2), name: 'B1 車牌辨識攝影機 ' + pad(i, 2), type: 'cam', typeName: '辨識攝影機',
        zone: 'B1-P', pos: [-70 + i * 40, 4, i % 2 ? 208 : 256], status: rollStatus(0, 0.05, 0, 0),
        core: { label: '設備運作狀態', text: '在線・串流正常' },
        groups: [g('監控數值', [it('今日辨識', fmt(randInt(200, 520)) + ' 次'), it('串流 profile', 'hq'), it('最後更新', nowHMS(rand(1, 15)))])]
      }));
    }
    return { devices: ds, totalLots: totalLots, freeLots: freeLots };
  }

  /* ================================================================
     4. 智慧湖泊 iLakeSafe
     ================================================================ */
  function buildLake() {
    var ds = [], L = C.LAKE, i;
    var radarSpec = [
      { id: 'LAKE-RADAR-01', n: '東側落水雷達', a: 0.15, ang: 225, fov: 90 },
      { id: 'LAKE-RADAR-02', n: '南側落水雷達', a: 0.42, ang: 315, fov: 90 },
      { id: 'LAKE-RADAR-03', n: '西側落水雷達', a: 0.66, ang: 45, fov: 90 },
      { id: 'LAKE-RADAR-04', n: '北側落水雷達', a: 0.9, ang: 135, fov: 90 }
    ];
    var alarmed = -1;      // 平時無落水事件
    radarSpec.forEach(function (r, k) {
      var th = r.a * Math.PI * 2;
      var x = L.cx + Math.cos(th) * (L.rx + 8), z = L.cz + Math.sin(th) * (L.rz + 8);
      var st = (k === alarmed) ? 'ALARM' : rollStatus(0, 0.03, 0, 0);
      ds.push(dev({
        sysId: 'ilakesafe', id: r.id, name: r.n, type: 'radar', typeName: '落水雷達',
        zone: 'PK-H', pos: [x, 3, z], status: st, urgent: st === 'ALARM',
        angle: r.ang, fov: r.fov,
        core: { label: '警報狀態', text: st === 'ALARM' ? 'ALARM・偵測到落水' : (st === 'OFFLINE' ? '未連線' : 'NORMAL') },
        groups: [
          g('監控數值', [
            it('雷達回波', st === 'ALARM' ? '1（觸發）' : '0'),
            it('偵測距離', '18 m'),
            it('最後活動時間', nowHMS(rand(1, 20)))
          ]),
          g('位置與視野', [
            it('底圖位置 x/y', (rand(10, 90)).toFixed(1) + ' / ' + (rand(10, 90)).toFixed(1) + '（百分比座標，非 GPS）'),
            it('朝向 angle', r.ang + '°'),
            it('視野 fov', r.fov + '°')
          ])
        ]
      }));
    });
    var wq = [
      { id: 'LAKE-WQ-01', n: '北岸水質探頭', a: 0.05, ph: [7.1, 7.6], nh: [0.18, 0.38], t: [24, 27] },
      { id: 'LAKE-WQ-02', n: '中央水質探頭', a: 0.38, ph: [7.0, 7.5], nh: [0.22, 0.44], t: [24, 27] },
      { id: 'LAKE-WQ-03', n: '出水口水質探頭', a: 0.72, ph: [6.8, 7.4], nh: [0.26, 0.52], t: [24, 28] }
    ];
    wq.forEach(function (w) {
      var th = w.a * Math.PI * 2;
      var x = L.cx + Math.cos(th) * (L.rx * 0.72), z = L.cz + Math.sin(th) * (L.rz * 0.72);
      var ph = rand(w.ph[0], w.ph[1]);
      ds.push(dev({
        sysId: 'ilakesafe', id: w.id, name: w.n, type: 'sensor', typeName: '水質探頭',
        zone: 'PK-H', pos: [x, 1.5, z], status: rollStatus(0, 0.02, 0, 0),
        ph: ph, nh3: rand(w.nh[0], w.nh[1]), temp: rand(w.t[0], w.t[1]),
        core: { label: '酸鹼度 pH', value: ph, unit: '', d: 2 },
        groups: [g('監控數值', [
          it('氨氮 NH3-N', rand(w.nh[0], w.nh[1]).toFixed(2) + ' mg/L'),
          it('水溫', rand(w.t[0], w.t[1]).toFixed(1) + ' °C'),
          it('溶氧 DO', rand(6.2, 8.4).toFixed(1) + ' mg/L'),
          it('最後活動時間', nowHMS(rand(1, 10)))
        ])]
      }));
    });
    for (i = 1; i <= 2; i++) {
      var th2 = (i === 1 ? 0.25 : 0.75) * Math.PI * 2;
      ds.push(dev({
        sysId: 'ilakesafe', id: 'LAKE-CAM-' + pad(i, 2), name: (i === 1 ? '東岸' : '西岸') + '湖區攝影機', type: 'cam', typeName: '攝影機',
        zone: 'PK-H', pos: [L.cx + Math.cos(th2) * (L.rx + 14), 5, L.cz + Math.sin(th2) * (L.rz + 14)],
        status: rollStatus(0, 0.04, 0, 0),
        core: { label: '串流狀態', text: '在線・profile=hq' },
        groups: [g('監控數值', [it('camera_url', 'https://vms.example/embed?id=lake' + pad(i, 2)), it('解析度', '1920×1080'), it('最後活動時間', nowHMS(rand(1, 8)))])]
      }));
    }
    return { devices: ds };
  }

  /* ================================================================
     5. 智慧水舞 iWaterShow
     ================================================================ */
  function buildWaterShow() {
    var W = C.WATERSHOW;
    var pressure = rand(3.9, 4.6), wind = rand(1.2, 3.6), level = randInt(58, 82);
    var d = dev({
      sysId: 'iwatershow', id: 'WS-01', name: '中央公園水舞池', type: 'pool', typeName: '水舞池',
      zone: 'PK-H', pos: [W.cx, 2, W.cz], status: 'NORMAL',
      core: { label: '系統狀態', text: 'READY・泵浦 ' + pressure.toFixed(1) + ' Bar' },
      pressure: pressure, wind: wind, level: level,
      groups: [
        g('監控數值', [
          it('泵浦壓力', pressure.toFixed(1) + ' Bar'),
          it('最高噴泉高度', Math.floor(pressure * 1.5) + ' 層樓（由壓力換算）'),
          it('水箱即時水位', level + ' %'),
          it('環境風速', wind.toFixed(1) + ' m/s'),
          it('安全門檻', '5.0 m/s（超過建議暫停演出）', { note: true }),
          it('最後同步', nowHMS(rand(1, 12)))
        ]),
        g('演出資訊', [
          it('下一場', '19:00 水舞秀'),
          it('今日場次', '4 場（已完成 2，待演出 2）'),
          it('地端就緒', '已同步')
        ])
      ]
    });
    var schedules = [
      { t: '11:00', n: '晨間噴泉', s: 'done' },
      { t: '15:00', n: '午後水幕', s: 'done' },
      { t: '19:00', n: '水舞秀', s: 'next' },
      { t: '20:30', n: '音樂場', s: 'wait' }
    ];
    return { devices: [d], schedules: schedules };
  }

  /* ================================================================
     6. 智慧澆灌 iIrrigation
     ================================================================ */
  function buildIrrigation() {
    var ds = [];
    C.TREE_ISLANDS.forEach(function (t, k) {
      var baseMoist = rand(33, 64);
      var nProbe = k < 3 ? 2 : 1;
      var nValve = k < 3 ? 3 : (k < 6 ? 2 : 1);
      var nSprk = k < 3 ? randInt(7, 10) : randInt(4, 7);
      var p, i;

      // 土壤探頭（含水率＝該澆灌區的核心值）
      for (p = 1; p <= nProbe; p++) {
        var mo = clamp(baseMoist + rand(-4, 4), 12, 78);
        ds.push(dev({
          sysId: 'iirrigation', id: t.id + '-SOIL-' + pad(p, 2),
          name: t.name + '・土壤探頭 ' + pad(p, 2), type: 'probe', typeName: '土壤探頭',
          zone: 'PK-H', placeId: t.id, placeName: t.name,
          pos: [t.cx + rand(-t.r * 0.5, t.r * 0.5), 1.4, t.cz + rand(-t.r * 0.5, t.r * 0.5)],
          status: mo < 30 ? 'MAINT' : rollStatus(0, 0.02, 0, 0.02),
          moist: mo,
          core: { label: '土壤含水率', value: mo, unit: '%', d: 0 },
          groups: [
            g('監控數值', [
              it('土壤含水率', mo.toFixed(0) + ' %', { warn: mo < 30 }),
              it('土壤溫度', rand(24.5, 29.5).toFixed(1) + ' °C'),
              it('電導度 EC', rand(0.6, 1.8).toFixed(2) + ' dS/m'),
              it('最後更新', nowHMS(rand(2, 20)))
            ]),
            g('判斷依據', [
              it('含水率門檻', '低於 30% 判定乾燥', { note: true }),
              it('雨量感測（跨域 iWeather）', '0.0 mm・DRY')
            ])
          ]
        }));
      }
      // 電磁閥
      for (i = 1; i <= nValve; i++) {
        var open = chance(0.22);
        ds.push(dev({
          sysId: 'iirrigation', id: t.id + '-VALVE-' + pad(i, 2),
          name: t.name + '・電磁閥 ' + pad(i, 2), type: 'valve', typeName: '電磁閥',
          zone: 'PK-H', placeId: t.id, placeName: t.name,
          pos: [t.cx + Math.cos(i * 2.1) * t.r * 0.7, 1.2, t.cz + Math.sin(i * 2.1) * t.r * 0.7],
          status: rollStatus(0, 0.03, 0, 0.02), open: open,
          core: { label: '閥門狀態', text: open ? '開啟・供水中' : '關閉' },
          groups: [g('監控數值', [
            it('閥門狀態', open ? '開' : '關'),
            it('今日開啟次數', randInt(0, 4) + ' 次'),
            it('累計供水', fmt(rand(120, 900), 0) + ' L'),
            it('最後動作', ago(rand(1200, 26000))),
            it('最後更新', nowHMS(rand(2, 20)))
          ])]
        }));
      }
      // 灑水器
      for (i = 1; i <= nSprk; i++) {
        var a = (i / nSprk) * Math.PI * 2 + k;
        var rr = t.r * (0.4 + (i % 2) * 0.42);
        var spraying = chance(0.18);
        ds.push(dev({
          sysId: 'iirrigation', id: t.id + '-SPR-' + pad(i, 2),
          name: t.name + '・灑水器 ' + pad(i, 2), type: 'sprinkler', typeName: '灑水器',
          zone: 'PK-H', placeId: t.id, placeName: t.name,
          pos: [t.cx + Math.cos(a) * rr, 1, t.cz + Math.sin(a) * rr],
          status: rollStatus(0, 0.02, 0, 0.02),
          core: { label: '噴灑狀態', text: spraying ? '噴灑中' : '待命' },
          groups: [g('監控數值', [
            it('噴灑狀態', spraying ? '噴灑中' : '待命'),
            it('噴灑半徑', rand(2.5, 5.5).toFixed(1) + ' m'),
            it('流量', spraying ? rand(4, 12).toFixed(1) + ' L/min' : '0.0 L/min'),
            it('所屬閥門', '閥' + (((i - 1) % nValve) + 1)),
            it('最後更新', nowHMS(rand(2, 20)))
          ])]
        }));
      }
    });
    return { devices: ds };
  }

  /* ================================================================
     7. 智慧交通 iTraffic
     ================================================================ */
  function buildTraffic() {
    var ds = [];
    var segs = [
      { id: 'SEG-01', n: '園區主幹道（北）', pts: [[-270, -265], [270, -265]] },
      { id: 'SEG-02', n: '園區主幹道（南）', pts: [[-270, 268], [270, 268]] },
      { id: 'SEG-03', n: '西側聯外道', pts: [[-270, -265], [-270, 268]] },
      { id: 'SEG-04', n: '東側聯外道', pts: [[270, -265], [270, 268]] },
      { id: 'SEG-05', n: '中庭北環道', pts: [[-150, -140], [150, -140]] },
      { id: 'SEG-06', n: '中庭南環道', pts: [[-150, 140], [150, 140]] },
      { id: 'SEG-07', n: '西側連通道', pts: [[-270, 0], [-150, 0]] },
      { id: 'SEG-08', n: '東側連通道', pts: [[150, 0], [270, 0]] }
    ];
    segs.forEach(function (s) {
      var speed = rand(22, 46), jam = clamp((46 - speed) / 46 * 82, 4, 78);
      var lvl = jam >= 50 ? '重度' : (jam >= 25 ? '中度' : '順暢');
      var cx = (s.pts[0][0] + s.pts[1][0]) / 2, cz = (s.pts[0][1] + s.pts[1][1]) / 2;
      ds.push(dev({
        sysId: 'itraffic', id: s.id, name: s.n, type: 'segment', typeName: '路段',
        zone: 'PK-H', zoneName: '園區道路', pos: [cx, 3, cz], status: jam >= 50 ? 'MAINT' : 'NORMAL',
        speed: speed, jam: jam, level: lvl, levelText: lvl, pts: s.pts,
        core: { label: '目前平均車速', value: speed, unit: 'kph', d: 1 },
        groups: [g('監控數值', [
          it('壅塞率', jam.toFixed(1) + ' %'),
          it('壅塞等級', lvl, { warn: lvl !== '順暢', bad: lvl === '重度' }),
          it('靜態行駛時間', Math.round(rand(60, 180)) + ' 秒'),
          it('目前延誤', Math.round(rand(5, 90)) + ' 秒'),
          it('資料來源', 'Google Routes Provider（資料源待接）', { note: true })
        ])]
      }));
    });
    return { devices: ds };
  }

  /* ================================================================
     8. 智慧單車 iBike
     ================================================================ */
  function buildBike() {
    var ds = [], stations = [
      { id: 'ST-8-1', n: '8-1 社區 iBike 站', zone: 'RES-8-1', x: -240, z: -120, cap: 10 },
      { id: 'ST-9-1', n: '9-1 社區 iBike 站', zone: 'RES-9-1', x: 240, z: -120, cap: 10 },
      { id: 'ST-PK', n: '中央公園 iBike 站', zone: 'PK-H', x: -20, z: 122, cap: 12 },
      { id: 'ST-C1', n: '商場前 iBike 站', zone: 'C-1', x: 96, z: 150, cap: 8 }
    ];
    var bikeNo = 1, bikes = [];
    stations.forEach(function (s, k) {
      var avail = randInt(1, Math.min(6, s.cap - 2));
      ds.push(dev({
        sysId: 'ibike', id: s.id, name: s.n, type: 'station', typeName: '站點',
        zone: s.zone, pos: [s.x, 2, s.z], status: avail === 0 ? 'ALARM' : 'NORMAL',
        placeId: s.id, placeName: s.n,
        cap: s.cap, avail: avail,
        core: { label: '可借車輛', value: avail, unit: '台', d: 0 },
        groups: [g('監控數值', [
          it('容量', s.cap + ' 格'),
          it('可還車位', (s.cap - avail) + ' 格'),
          it('分區', s.zone.replace('RES-', '')),
          it('閘道', 'GW-IBIKE-' + pad(8100 + k, 4)),
          it('最後回報', ago(rand(8, 90)))
        ])]
      }));
      for (var b = 0; b < avail; b++) {
        bikes.push({ st: s, no: bikeNo++, at: true });
      }
    });
    while (bikeNo <= 15) bikes.push({ st: stations[randInt(0, 3)], no: bikeNo++, at: false });
    bikes.forEach(function (b) {
      var stt = b.at ? 'available' : (chance(0.7) ? 'in_use' : 'maintenance');
      var batt = stt === 'in_use' ? randInt(38, 82) : randInt(24, 98);
      var ox = b.at ? rand(-6, 6) : rand(-90, 90), oz = b.at ? rand(-6, 6) : rand(-90, 90);
      ds.push(dev({
        sysId: 'ibike', id: 'BIKE-' + pad(b.no, 3), name: '共享單車 ' + pad(b.no, 3), type: 'bike', typeName: '車輛',
        zone: b.st.zone, pos: [b.st.x + ox, 1.4, b.st.z + oz], status: stt === 'maintenance' ? 'MAINT' : 'NORMAL',
        placeId: b.st.id, placeName: b.st.n,
        mapped: false, batt: batt, bstate: stt,
        core: { label: '電量', value: batt, unit: '%', d: 0 },
        groups: [g('監控數值', [
          it('狀態', stt === 'available' ? '可借用' : (stt === 'in_use' ? '騎乘中' : '維修中')),
          it('財產編號', 'XB-' + pad(81000 + b.no, 5)),
          it('地理圍欄', chance(0.9) ? 'in_bounds' : 'out_of_bounds'),
          it('歸屬站點', b.st.n),
          it('最後回報', ago(rand(5, 200)))
        ])]
      }));
    });
    return { devices: ds, stations: stations.length };
  }

  /* ================================================================
     9. 智慧公車 iBus
     ================================================================ */
  function buildBus() {
    var ds = [];
    var stops = [
      { id: 'STOP-A', n: '公車亭 A（會館公園・暫定）', x: -30, z: 132, zone: 'PK-H' },
      { id: 'STOP-B', n: '公車亭 B（8-1 社區）', x: -240, z: -60, zone: 'RES-8-1' },
      { id: 'STOP-C', n: '公車亭 C（9-1 社區）', x: 240, z: -60, zone: 'RES-9-1' },
      { id: 'STOP-D', n: '公車亭 D（10-1 社區）', x: -240, z: 200, zone: 'RES-10-1' },
      { id: 'STOP-E', n: '公車亭 E（商場）', x: 200, z: 132, zone: 'C-1' },
      { id: 'STOP-F', n: '公車亭 F（園區北出入口）', x: 0, z: -265, zone: 'PK-H' }
    ];
    stops.forEach(function (s, k) {
      var eta = randInt(1, 18);
      ds.push(dev({
        sysId: 'ibus', id: s.id, name: s.n, type: 'stop', typeName: '站牌',
        zone: s.zone, pos: [s.x, 3, s.z], status: k === 3 ? 'MAINT' : 'NORMAL',
        eta: eta,
        core: { label: '下一班抵達', value: eta, unit: '分', d: 0 },
        groups: [g('監控數值', [
          it('站牌代碼', 'IB-' + String.fromCharCode(65 + k)),
          it('序號', (k + 1) + ' / 6'),
          it('座標', (24.7512 + s.z / 111000).toFixed(5) + ', ' + (120.9603 + s.x / 101000).toFixed(5)),
          it('候車亭狀態', k === 3 ? 'commissioning（建置中）' : '正常'),
          it('資訊螢幕', k === 3 ? '未安裝' : '正常'),
          it('攝影機', chance(0.7) ? '在線' : '未安裝'),
          it('僅規劃位置', k === 3 ? '是' : '否')
        ])]
      }));
    });
    var route = [[-30, 132], [-240, 132], [-240, -60], [0, -265], [240, -60], [240, 132], [200, 132], [-30, 132]];
    for (var i = 1; i <= 4; i++) {
      var t = C.rnd();
      var p = routePoint(route, t);
      var pax = randInt(0, 16), running = i <= 3;
      ds.push(dev({
        sysId: 'ibus', id: 'RENT-' + pad(i, 2), name: '租賃接駁巴士 ' + pad(i, 2), type: 'bus', typeName: '車輛',
        zone: 'PK-H', zoneName: '園區路線', pos: [p[0], 2.5, p[1]], status: running ? 'NORMAL' : 'MAINT',
        mapped: true, pax: pax, running: running, rt: t,
        core: { label: '載客率', value: Math.round(pax / 20 * 100), unit: '%', d: 0 },
        groups: [g('監控數值', [
          it('車速', running ? randInt(8, 34) + ' kph' : '0 kph'),
          it('載客', pax + ' / 20 人'),
          it('方位', randInt(0, 359) + '°'),
          it('所有權', '待租賃確認'),
          it('車牌', 'KAA-' + pad(randInt(100, 999), 3)),
          it('型態', 'rented_bus')
        ])]
      }));
    }
    return { devices: ds, route: route };
  }
  function routePoint(route, t) {
    var segs = [], total = 0, i;
    for (i = 0; i < route.length - 1; i++) {
      var dx = route[i + 1][0] - route[i][0], dz = route[i + 1][1] - route[i][1];
      var l = Math.sqrt(dx * dx + dz * dz); segs.push({ a: route[i], b: route[i + 1], l: l }); total += l;
    }
    var d = t * total, acc = 0, s = segs[0];
    for (i = 0; i < segs.length; i++) { if (acc + segs[i].l >= d) { s = segs[i]; break; } acc += segs[i].l; }
    var u = (d - acc) / s.l;
    return [s.a[0] + (s.b[0] - s.a[0]) * u, s.a[1] + (s.b[1] - s.a[1]) * u];
  }

  /* ================================================================
     10. 智慧無人機 iDrone
     ================================================================ */
  function buildDrone() {
    var ds = [];
    var docks = [
      { id: 'DOCK-01', n: '中央無人機自動機庫', x: 30, z: 126, zone: 'PK-H' },
      { id: 'DOCK-02', n: '北側周界機庫', x: -20, z: -250, zone: 'PK-H' },
      { id: 'DOCK-03', n: '商場屋頂機庫', x: 150, z: 168, zone: 'C-1', y: 28 }
    ];
    docks.forEach(function (d, k) {
      ds.push(dev({
        sysId: 'idrone', id: d.id, name: d.n, type: 'dock', typeName: '機庫',
        zone: d.zone, pos: [d.x, (d.y || 3), d.z], status: k === 2 ? 'MAINT' : 'NORMAL',
        placeId: d.id, placeName: d.n,
        core: { label: '機庫狀態', text: k === 2 ? '艙門感測異常' : 'online・充電中 720 W' },
        groups: [g('監控數值', [
          it('連線', k === 2 ? 'online（含告警）' : 'online'),
          it('艙門', k === 2 ? '半開（感測異常）' : 'closed'),
          it('充電狀態', 'charging'),
          it('充電功率', fmt(rand(420, 780), 0) + ' W'),
          it('艙內溫度', rand(28, 34).toFixed(1) + ' °C'),
          it('座標', (24.7512 + d.z / 111000).toFixed(5) + ', ' + (120.9603 + d.x / 101000).toFixed(5))
        ])]
      }));
    });
    var flightState = ['idle', 'in_flight', 'idle', 'charging', 'maintenance'];
    for (var i = 1; i <= 5; i++) {
      var fs = flightState[i - 1], batt = fs === 'in_flight' ? randInt(48, 86) : randInt(30, 99);
      var dk = docks[(i - 1) % 3];
      var px = dk.x + (fs === 'in_flight' ? rand(-140, 140) : 0);
      var pz = dk.z + (fs === 'in_flight' ? rand(-140, 140) : 0);
      var py = fs === 'in_flight' ? rand(38, 58) : (dk.y || 4);
      ds.push(dev({
        sysId: 'idrone', id: 'DRONE-' + pad(i, 3), name: '巡檢無人機 ' + pad(i, 3), type: 'drone', typeName: '無人機',
        zone: dk.zone, pos: [px, py, pz], status: fs === 'maintenance' ? 'MAINT' : 'NORMAL',
        placeId: dk.id, placeName: dk.n,
        batt: batt, fs: fs,
        core: { label: '電量', value: batt, unit: '%', d: 0 },
        groups: [
          g('監控數值', [
            it('飛行狀態', fs),
            it('控制模式', fs === 'in_flight' ? 'auto' : 'manual'),
            it('圍欄狀態', chance(0.92) ? 'in_bounds' : 'out_of_bounds'),
            it('歸屬機庫', dk.n),
            it('機型', '待選定機型')
          ]),
          fs === 'in_flight' ? g('任務', [
            it('任務', '全區周界巡檢'),
            it('進度', randInt(20, 88) + ' %'),
            it('目前航點', randInt(3, 11) + ' / 12'),
            it('剩餘時間', randInt(3, 14) + ' 分')
          ]) : g('任務', [it('目前任務', '無'), it('可執勤', batt >= 35 && fs !== 'maintenance' ? '是' : '否')]),
          g('安全策略', [
            it('自動返航電量', '25 %'), it('最低起飛電量', '35 %'),
            it('最高高度', '60 m'), it('整合狀態', 'simulation・adapter=mock', { note: true })
          ])
        ]
      }));
    }
    return { devices: ds };
  }

  /* ================================================================
     11. 智慧消防 iFireSave
     ================================================================ */
  function buildFire() {
    var ds = [], idx = 0;
    var plan = [
      { zone: 'RES-8-1', n: 128 }, { zone: 'RES-9-1', n: 64 },
      { zone: 'RES-10-1', n: 96 }, { zone: 'PK-H', n: 72 },
      { zone: 'C-1', n: 68 }, { zone: 'B1-P', n: 0 }
    ];
    var sensorTypes = [['smoke', '煙霧'], ['gas', '瓦斯'], ['heat', '定溫'], ['co', '一氧化碳']];
    var alarmQuota = 0;    // 隨機不產生；改由情境腳本刻意植入
    plan.forEach(function (p) {
      var towers = C.towersOfZone(p.zone);
      if (!towers.length) towers = [{ id: p.zone, building: p.zone, x: C.ZONES[p.zone].cx, z: C.ZONES[p.zone].cz, floors: 3, h: 12 }];
      for (var i = 0; i < p.n; i++) {
        idx++;
        var t = towers[i % towers.length];
        var fl = randInt(1, t.floors);
        var unit = pick(['A', 'B', 'C', 'D']);
        var house = fl + pad(randInt(1, 4), 2);
        var st = sensorTypes[i % sensorTypes.length];
        var isAlarm = alarmQuota > 0 && C.rnd() < 0.006;
        if (isAlarm) alarmQuota--;
        var stale = !isAlarm && C.rnd() < 0.008;
        ds.push(dev({
          sysId: 'ifiresave', id: 'FIRE-' + house + '-' + pad((i % 4) + 1, 2) + '-' + pad(idx, 3),
          name: (t.building || p.zone) + ' ' + fl + 'F ' + unit + ' ' + st[1] + '感測器',
          type: st[0], typeName: st[1],
          zone: p.zone, pos: [t.x + rand(-8, 8), Math.min(t.h - 2, fl * 3.2), t.z + rand(-8, 8)],
          status: isAlarm ? 'ALARM' : (stale ? 'OFFLINE' : 'NORMAL'),
          urgent: isAlarm,
          placeId: t.id || p.zone, placeName: (t.name || zName(p.zone)),
          mapped: idx % 18 === 1, stale: stale,
          locText: (t.building || p.zone) + ' ' + fl + 'F',
          core: { label: '警報狀態', text: isAlarm ? 'ALARM・警報中' : (stale ? '資料待更新' : 'NORMAL') },
          groups: [
            g('位置', [
              it('棟別', t.building || p.zone), it('樓層', fl + 'F'),
              it('單元', unit), it('戶號', house)
            ]),
            g('監控數值', [
              it('感測器類型', st[1]),
              it('裝置 ID', 'FIRE-' + house + '-' + pad((i % 4) + 1, 2)),
              it('事件值 status_value', isAlarm ? '1（觸發）' : '0（正常）'),
              it('最後更新', stale ? nowHMS(rand(1900, 5400)) : nowHMS(rand(2, 60))),
              it('correlation_id', 'FS-' + pad(randInt(1, 99999), 5))
            ])
          ]
        }));
      }
    });
    return { devices: ds, plan: plan };
  }

  /* ================================================================
     12. 智慧地震 iEarthquakeSave
     ================================================================ */
  function buildQuake() {
    var d = dev({
      sysId: 'iearthquakesave', id: 'EQ-01', name: '園區強震即時警報地震儀', type: 'seis', typeName: '地震儀',
      zone: 'PK-H', pos: [-6, 3, 118], status: 'NORMAL',
      core: { label: '最後心跳', text: 'ONLINE・' + nowHMS(3) },
      groups: [
        g('監控數值', [
          it('在線狀態', 'ONLINE'),
          it('最後心跳', nowHMS(randInt(1, 8))),
          it('資料延遲', randInt(1, 5) + ' 秒'),
          it('看門狗門檻', '120 秒'),
          it('PGA Peak', '不採用（現況為死值）', { note: true })
        ]),
        g('安裝資訊', [it('安裝位置', '會館機房 B1'), it('設備型號', 'EEW-Station'), it('資料來源', '中央氣象署 EEW')])
      ]
    });
    var recent = [];
    for (var i = 0; i < 5; i++) {
      var dd = new Date(Date.now() - (i * 3600e3 + randInt(600, 3000) * 1000));
      recent.push({
        time: (dd.getMonth() + 1) + '/' + dd.getDate() + ' ' + pad(dd.getHours(), 2) + ':' + pad(dd.getMinutes(), 2),
        mag: rand(3.1, 5.4), int: randInt(1, 4),
        loc: pick(['花蓮縣近海', '宜蘭縣外海', '臺東縣近海', '南投縣鄰近地區', '嘉義縣近海'])
      });
    }
    return { devices: [d], recent: recent };
  }

  /* ================================================================
     13. 智慧訪客 iVisitor
     ================================================================ */
  function buildVisitor() {
    var ds = [], posts = [
      { id: 'GP-8-1', n: '8-1 社區警衛哨', zone: 'RES-8-1', x: -240, z: -220 },
      { id: 'GP-9-1', n: '9-1 社區警衛哨', zone: 'RES-9-1', x: 240, z: -220 },
      { id: 'GP-10-1', n: '10-1 社區警衛哨', zone: 'RES-10-1', x: -240, z: 230 },
      { id: 'GP-PK-H', n: '會館迎賓門廳', zone: 'PK-H', x: 0, z: 122 },
      { id: 'GP-C-1', n: '商場訪客服務台', zone: 'C-1', x: 96, z: 132 }
    ];
    var slots = [
      { t: '09:00–11:00', book: 0, arr: 0 }, { t: '11:00–13:00', book: 0, arr: 0 },
      { t: '13:00–15:00', book: 0, arr: 0 }, { t: '15:00–17:00', book: 0, arr: 0 },
      { t: '17:00–19:00', book: 0, arr: 0 }, { t: '19:00–21:00', book: 0, arr: 0 }
    ];
    posts.forEach(function (p) {
      var book = randInt(4, 14), grp = Math.max(1, Math.round(book / 2.2)), waiting = randInt(0, 3), arrived = randInt(0, book);
      slots.forEach(function (s) { s.book += randInt(0, 3); s.arr += randInt(0, 2); });
      ds.push(dev({
        sysId: 'ivisitor', id: p.id, name: p.n, type: 'post', typeName: '哨點',
        zone: p.zone, pos: [p.x, 3, p.z], status: waiting >= 3 ? 'MAINT' : 'NORMAL',
        book: book, arrived: arrived, waiting: waiting, groups2: grp,
        core: { label: '等待中組數', value: waiting, unit: '組', d: 0 },
        groups: [
          g('社區彙總', [
            it('今日預約', book + ' 人次'),
            it('預約組數', grp + ' 組'),
            it('等候組數', waiting + ' 組', { warn: waiting >= 2 }),
            it('已使用訪客卡', arrived + ' 張'),
            it('狀態', waiting >= 3 ? '接待壅塞' : '正常')
          ]),
          g('訪客明細', [
            it('王小明・2 人・ABC-1234', p.zone.replace('RES-', '') + '・12F・1202・已抵達', { personal: true }),
            it('陳怡君・1 人・—', p.zone.replace('RES-', '') + '・8F・0803・等待中', { personal: true }),
            it('李承翰・3 人・XYZ-5678', p.zone.replace('RES-', '') + '・15F・1504・已預約', { personal: true })
          ])
        ]
      }));
    });
    return { devices: ds, slots: slots };
  }

  /* ================================================================
     14. 健康環境 iHealth
     ================================================================ */
  function buildHealth() {
    var ds = [];
    /* placeId 與 iToilet／iWeather 對齊，讓同一處的跨系統設備在區域軸自動合併 */
    var PL = {
      'HW': { id: 'WS-01', n: '中央公園氣象站' },
      'HT-NH3-1': { id: 'PK-H', n: '中央公園北側公廁' }, 'HT-VOC-1': { id: 'PK-H', n: '中央公園北側公廁' },
      'HT-NH3-2': { id: 'PK-L', n: '湖畔公廁' }, 'HT-TEMP-2': { id: 'PK-L', n: '湖畔公廁' },
      'HT-NH3-3': { id: 'C-1-3F', n: '商場 3F 公廁' }, 'HT-VOC-3': { id: 'C-1-3F', n: '商場 3F 公廁' },
      'HT-NH3-4': { id: 'RES-81', n: '8-1 中庭公廁' },
      'HT-NH3-5': { id: 'RES-101', n: '10-1 公園公廁' },
      'HT-HUMI-6': { id: 'B1-WC', n: 'B1 停車場公廁' }
    };
    var srcs = [
      { id: 'HW-PM25', n: '中央公園 PM2.5', src: 'iWeather', f: 'pm25', v: rand(9, 26), u: 'µg/m³', x: -6, z: 118, zone: 'PK-H' },
      { id: 'HW-TEMP', n: '中央公園溫度', src: 'iWeather', f: 'temperature', v: rand(26, 32), u: '°C', x: -6, z: 118, zone: 'PK-H' },
      { id: 'HW-HUMI', n: '中央公園濕度', src: 'iWeather', f: 'humidity', v: rand(58, 88), u: '%', x: -6, z: 118, zone: 'PK-H' },
      { id: 'HW-NOISE', n: '中央公園噪音', src: 'iWeather', f: 'noise', v: rand(44, 62), u: 'dB', x: -6, z: 118, zone: 'PK-H' },
      { id: 'HW-UVI', n: '中央公園紫外線', src: 'iWeather', f: 'uvi', v: rand(2, 8), u: '', x: -6, z: 118, zone: 'PK-H' },
      { id: 'HT-NH3-1', n: '公園北側公廁 氨氣', src: 'iToilet', f: 'NH3', v: rand(0.2, 1.4), u: 'ppm', x: -100, z: 110, zone: 'PK-H' },
      { id: 'HT-VOC-1', n: '公園北側公廁 VOC', src: 'iToilet', f: 'VOC', v: rand(60, 180), u: 'ppm', x: -100, z: 110, zone: 'PK-H' },
      { id: 'HT-NH3-2', n: '湖畔公廁 氨氣', src: 'iToilet', f: 'NH3', v: rand(0.2, 1.8), u: 'ppm', x: -108, z: 8, zone: 'PK-H' },
      { id: 'HT-TEMP-2', n: '湖畔公廁 溫度', src: 'iToilet', f: 'Temp', v: rand(26, 30), u: '°C', x: -108, z: 8, zone: 'PK-H' },
      { id: 'HT-NH3-3', n: '商場 3F 公廁 氨氣', src: 'iToilet', f: 'NH3', v: rand(0.2, 1.1), u: 'ppm', x: 150, z: 150, zone: 'C-1' },
      { id: 'HT-VOC-3', n: '商場 3F 公廁 VOC', src: 'iToilet', f: 'VOC', v: rand(60, 175), u: 'ppm', x: 150, z: 150, zone: 'C-1' },
      { id: 'HT-NH3-4', n: '8-1 中庭公廁 氨氣', src: 'iToilet', f: 'NH3', v: rand(0.2, 1.0), u: 'ppm', x: -165, z: -110, zone: 'RES-8-1' },
      { id: 'HT-NH3-5', n: '10-1 公園公廁 氨氣', src: 'iToilet', f: 'NH3', v: rand(0.2, 1.2), u: 'ppm', x: -165, z: 226, zone: 'RES-10-1' },
      { id: 'HT-HUMI-6', n: 'B1 停車場公廁 濕度', src: 'iToilet', f: 'Humid', v: rand(62, 90), u: '%', x: 0, z: 250, zone: 'B1-P' }
    ];
    srcs.forEach(function (s) {
      var bad = (s.f === 'NH3' && s.v > 1.2) || (s.f === 'VOC' && s.v > 200) || (s.f === 'pm25' && s.v > 35);
      var pl = PL[s.id] || PL[s.id.slice(0, 2)] || { id: 'H-OTHER', n: '其他環境感測' };
      ds.push(dev({
        sysId: 'ihealth', id: s.id, name: s.n, type: s.src, typeName: s.src,
        zone: s.zone, pos: [s.x, 3, s.z], status: bad ? 'MAINT' : rollStatus(0, 0.02, 0, 0),
        placeId: pl.id, placeName: pl.n,
        val: s.v, unit: s.u, feature: s.f,
        core: { label: s.f, value: s.v, unit: s.u, d: s.u === 'ppm' && s.v < 10 ? 2 : (s.u === '°C' || s.u === '' ? 1 : 0) },
        groups: [g('監控數值', [
          it('來源系統', s.src),
          it('feature', s.f),
          it('單位', s.u || '—'),
          it('區域', zName(s.zone)),
          it('最後更新', nowHMS(rand(3, 90)))
        ])]
      }));
    });
    return { devices: ds };
  }

  /* ================================================================
     15. 城市氣象站 iWeather
     ================================================================ */
  function buildWeather() {
    var ds = [], sx = -6, sz = 118;
    var feats = [
      { f: 'temperature', n: '溫度', v: rand(27, 32), u: '°C', d: 1 },
      { f: 'humidity', n: '相對濕度', v: rand(60, 86), u: '%', d: 0 },
      { f: 'rainfall_1h', n: '1 小時雨量', v: 0, u: 'mm', d: 1 },
      { f: 'rainfall_24h', n: '24 小時雨量', v: rand(0, 6), u: 'mm', d: 1 },
      { f: 'wind_speed', n: '風速', v: rand(1.2, 4.2), u: 'm/s', d: 1 },
      { f: 'wind_dir', n: '風向', v: randInt(0, 359), u: '°', d: 0 },
      { f: 'pm25', n: 'PM2.5', v: rand(9, 26), u: 'µg/m³', d: 0 },
      { f: 'illuminance', n: '照度', v: rand(12000, 46000), u: 'Lux', d: 0 },
      { f: 'uvi', n: '紫外線指數', v: rand(2, 8), u: '', d: 1 }
    ];
    feats.forEach(function (f, i) {
      ds.push(dev({
        sysId: 'iweather', id: 'WS-01-' + pad(i + 1, 2), name: '中央公園氣象站・' + f.n, type: 'sensor', typeName: '感測器',
        zone: 'PK-H', pos: [sx, 12, sz], status: rollStatus(0, 0.02, 0, 0),
        mapped: i === 0, feature: f.f, val: f.v, unit: f.u,
        core: { label: f.n, value: f.v, unit: f.u, d: f.d },
        groups: [g('監控數值', [
          it('裝置 ID', 'WS-01'),
          it('顯示名稱', f.n),
          it('feature', f.f),
          it('數值', fmt(f.v, f.d) + ' ' + f.u),
          it('記錄時間', nowHMS(rand(5, 120))),
          it('離線判斷', '3600 秒未更新視為離線', { note: true })
        ])]
      }));
    });
    var f7 = [];
    for (var d7 = 0; d7 < 7; d7++) {
      f7.push({ hi: rand(30, 35), lo: rand(24, 27), pop: randInt(0, 70) });
    }
    return { devices: ds, forecast: f7 };
  }

  /* ================================================================
     16. 智慧公廁 iToilet
     ================================================================ */
  function buildToilet() {
    var ds = [];
    var areas = [
      { id: 'PK-H', n: '中央公園北側公廁', x: -100, z: 110, zone: 'PK-H' },
      { id: 'PK-L', n: '湖畔公廁', x: -108, z: 8, zone: 'PK-H' },
      { id: 'C-1-3F', n: '商場 3F 公廁', x: 150, z: 150, zone: 'C-1' },
      { id: 'RES-81', n: '8-1 中庭公廁', x: -165, z: -110, zone: 'RES-8-1' },
      { id: 'RES-101', n: '10-1 公園公廁', x: -165, z: 226, zone: 'RES-10-1' },
      { id: 'B1-WC', n: 'B1 停車場公廁', x: 0, z: 250, zone: 'B1-P' }
    ];
    areas.forEach(function (a, ai) {
      var stalls = 8, sinks = 3, envs = 2;
      for (var s = 1; s <= stalls; s++) {
        var occupied = chance(0.34);
        var longOcc = false;   // 平時無 SOS
        ds.push(dev({
          sysId: 'itoilet', id: a.id + '-ST-' + pad(s, 2),
          name: a.n + '・' + (s <= 4 ? '男廁' : '女廁') + '隔間 ' + pad(((s - 1) % 4) + 1, 2),
          type: 'stall', typeName: '隔間',
          zone: a.zone, zoneName: a.n, area: a.id,
          pos: [a.x + rand(-5, 5), 2, a.z + rand(-5, 5)], mapped: false,
          status: longOcc ? 'ALARM' : 'NORMAL', urgent: longOcc, occupied: occupied,
          core: { label: '隔間狀態', text: longOcc ? 'SOS・長時間占用' : (occupied ? '使用中' : '空') },
          groups: [g('監控數值', [
            it('占用狀態', occupied ? '使用中' : '空'),
            it('占用時間', occupied ? randInt(1, longOcc ? 42 : 12) + ' 分鐘' : '—', { warn: longOcc }),
            it('SOS 門檻', '單隔間占用 ≥ 1800 秒', { note: true }),
            it('svg_object_id', a.id + '_stall_' + pad(s, 2) + '（版面 id，非座標）'),
            it('最後更新', nowHMS(rand(1, 6)))
          ])]
        }));
      }
      for (var k = 1; k <= sinks; k++) {
        ds.push(dev({
          sysId: 'itoilet', id: a.id + '-SK-' + pad(k, 2), name: a.n + '・洗手台 ' + pad(k, 2),
          type: 'sink', typeName: '洗手台', zone: a.zone, zoneName: a.n, area: a.id,
          pos: [a.x + rand(-5, 5), 2, a.z + rand(-5, 5)], mapped: false,
          status: 'NORMAL',
          core: { label: '洗手台狀態', text: chance(0.25) ? '使用中' : '閒置' },
          groups: [g('監控數值', [it('感應狀態', '正常'), it('最後更新', nowHMS(rand(1, 6)))])]
        }));
      }
      var envSpec = [{ f: 'NH3', n: '氨氣', v: rand(0.2, 1.6), u: 'ppm' }, { f: 'VOC', n: 'VOC', v: rand(50, 240), u: 'ppm' }];
      envSpec.forEach(function (e, ei) {
        var bad = (e.f === 'NH3' && e.v > 1.2) || (e.f === 'VOC' && e.v > 200);
        ds.push(dev({
          sysId: 'itoilet', id: a.id + '-ENV-' + pad(ei + 1, 2), name: a.n + '・電子鼻 ' + e.n,
          type: 'env', typeName: '環境感測', zone: a.zone, zoneName: a.n, area: a.id,
          pos: [a.x, 3, a.z], mapped: ei === 0, status: bad ? 'MAINT' : 'NORMAL',
          core: { label: e.n, value: e.v, unit: e.u, d: e.f === 'NH3' ? 2 : 0 },
          groups: [g('監控數值', [
            it('feature', e.f), it('數值', fmt(e.v, e.f === 'NH3' ? 2 : 0) + ' ' + e.u),
            it('環境舒適度', bad ? '需處理' : '良好', { warn: bad }),
            it('zone_id', a.id), it('最後更新', nowHMS(rand(1, 6)))
          ])]
        }));
      });
    });
    return { devices: ds, areas: areas };
  }

  /* ================================================================
     17. 智慧電梯 iElevator
     ================================================================ */
  function buildElevator() {
    var ds = [], n = 0;
    var alloc = [];
    C.TOWERS.forEach(function (t) {
      var cnt = t.kind === 'res' ? 4 : (t.id === 'C-1-M' ? 4 : (t.id === 'C-1-O' ? 2 : 1));
      alloc.push({ t: t, cnt: cnt });
    });
    alloc.forEach(function (a) {
      for (var i = 1; i <= a.cnt; i++) {
        n++;
        var st = rollStatus(0, 0.013, 0, 0.013);
        var up = st === 'NORMAL' ? rand(98.6, 99.95) : (st === 'ALARM' ? rand(88, 96) : rand(70, 92));
        var lastM = new Date(Date.now() - randInt(4, 180) * 864e5);
        ds.push(dev({
          sysId: 'ielevator', id: 'EV-' + (a.t.id) + '-' + pad(i, 2),
          name: a.t.name + ' ' + i + ' 號梯', type: 'elevator', typeName: '電梯',
          zone: a.t.zone, pos: [a.t.x + (i % 2 ? 6 : -6), a.t.h * 0.55, a.t.z + (i > 2 ? 6 : -6)],
          status: st, mapped: i === 1, uptime: up, tower: a.t.name,
          placeId: a.t.id, placeName: a.t.name,
          core: { label: '30 日妥善率', value: up, unit: '%', d: 2 },
          groups: [
            g('設備狀態', [
              it('狀態', st === 'NORMAL' ? 'NORMAL' : (st === 'ALARM' ? 'ALARM' : (st === 'OFFLINE' ? 'OFFLINE' : '維養中')), { bad: st === 'ALARM', warn: st !== 'NORMAL' }),
              it('分區 zone_id', a.t.zone),
              it('最後心跳', st === 'OFFLINE' ? nowHMS(rand(600, 7200)) : nowHMS(rand(1, 20)))
            ]),
            g('監控數值', [
              it('30 日妥善率', up.toFixed(2) + ' %'),
              it('累計運行次數', fmt(randInt(48000, 168000)) + ' 次'),
              it('門開關次數', fmt(randInt(96000, 336000)) + ' 次')
            ]),
            g('維運資訊', [
              it('最近保養日', lastM.getFullYear() + '-' + pad(lastM.getMonth() + 1, 2) + '-' + pad(lastM.getDate(), 2)),
              it('技師', pick(['王師傅', '林師傅', '陳師傅', '黃師傅'])),
              it('保養週期', '90 日', { note: true }),
              it('一鍵通報', '住戶通報・受困（動作，非讀數）', { note: true })
            ])
          ],
          dueDays: Math.round((Date.now() - lastM.getTime()) / 864e5)
        }));
      }
    });
    return { devices: ds };
  }

  /* ================================================================
     建置全部
     ================================================================ */
  var BUILDERS = {
    ipower: buildPower, istreetlight: buildStreetLight, ipark: buildPark,
    ilakesafe: buildLake, iwatershow: buildWaterShow, iirrigation: buildIrrigation,
    itraffic: buildTraffic, ibike: buildBike, ibus: buildBus, idrone: buildDrone,
    ifiresave: buildFire, iearthquakesave: buildQuake, ivisitor: buildVisitor,
    ihealth: buildHealth, iweather: buildWeather, itoilet: buildToilet, ielevator: buildElevator
  };

  /* ================================================================
     場所（place）指派：每個系統自己的最小管理單元
     ================================================================ */
  function assignPlace(d) {
    if (d.placeId) return;                       // builder 已指定
    switch (d.sysId) {
      case 'ipower':
        if (d.type === 'hvac') { d.placeId = d.zone + '-HVAC'; d.placeName = zName(d.zone) + ' 空調機房'; }
        else if (d.type === 'pv') { d.placeId = d.zone + '-PV'; d.placeName = zName(d.zone) + ' 屋頂太陽能'; }
        else if (d.type === 'ess') { d.placeId = 'P-ESS'; d.placeName = 'B1 儲能室'; }
        else if (d.type === 'ev') { d.placeId = 'P-EVC'; d.placeName = 'B1 充電樁區'; }
        else { d.placeId = 'P-PANEL'; d.placeName = '公區配電盤'; }
        break;
      case 'istreetlight':
        d.placeId = 'RD-' + d.road; d.placeName = d.road; break;
      case 'ipark':
        if (d.type === 'gate') { d.placeId = 'P-GATE'; d.placeName = 'B1 出入口閘門'; }
        else if (d.type === 'cam') { d.placeId = 'P-ANPR'; d.placeName = 'B1 車牌辨識'; }
        else { d.placeId = 'P-LOT'; d.placeName = 'B1 車位感測區'; }
        break;
      case 'ilakesafe': d.placeId = 'LAKE'; d.placeName = '中央公園智慧湖泊'; break;
      case 'iwatershow': d.placeId = 'WS'; d.placeName = '中央公園水舞池'; break;
      case 'itraffic': d.placeId = d.id; d.placeName = d.name; break;
      case 'ibus':
        if (d.type === 'bus') { d.placeId = 'FLEET'; d.placeName = '接駁車隊'; }
        else { d.placeId = d.id; d.placeName = d.name; }
        break;
      case 'iearthquakesave': d.placeId = 'EQ'; d.placeName = '會館機房地震儀'; break;
      case 'ivisitor': d.placeId = d.id; d.placeName = d.name; break;
      case 'iweather': d.placeId = 'WS-01'; d.placeName = '中央公園氣象站'; break;
      case 'itoilet': d.placeId = d.area; d.placeName = d.zoneName; break;
      default:
        d.placeId = d.zone; d.placeName = zName(d.zone);
    }
  }

  /* 建立每個系統的 區域 → 場所 → 設備 樹，並算好各層彙總 */
  function buildTree(sysId) {
    var ds = DATA[sysId].devices, zmap = {};
    ds.forEach(function (d) {
      assignPlace(d);
      var z = zmap[d.zone] || (zmap[d.zone] = {
        id: d.zone, name: zName(d.zone), kind: 'zone', sysId: sysId,
        devices: [], pmap: {}, places: []
      });
      z.devices.push(d);
      var p = z.pmap[d.placeId] || (z.pmap[d.placeId] = {
        id: d.placeId, name: d.placeName, kind: 'place', sysId: sysId, zone: d.zone,
        devices: []
      });
      p.devices.push(d);
    });
    var zones = Object.keys(zmap).map(function (k) { return zmap[k]; });
    zones.forEach(function (z) {
      z.places = Object.keys(z.pmap).map(function (k) { return z.pmap[k]; });
      z.places.forEach(function (p) {
        p.counts = C.tally(p.devices);
        p.pos = centroid(p.devices);
        p.extent = extentOf(p.devices);
        p.short = shorten(p.name, z.name);
      });
      z.places.sort(function (a, b) { return b.counts.BAD - a.counts.BAD || a.name.localeCompare(b.name, 'zh-Hant'); });
      z.counts = C.tally(z.devices);
      var Z = C.ZONES[z.id];
      z.pos = Z ? [Z.cx, 0, Z.cz] : centroid(z.devices);
      z.extent = Z ? Math.max(Z.w, Z.d) / 2 : extentOf(z.devices);
      z.short = z.name;
    });
    zones.sort(function (a, b) { return b.counts.BAD - a.counts.BAD || a.name.localeCompare(b.name, 'zh-Hant'); });
    DATA[sysId].zones = zones;
  }
  function centroid(ds) {
    var x = 0, y = 0, z = 0;
    ds.forEach(function (d) { x += d.pos[0]; y = Math.max(y, d.pos[1]); z += d.pos[2]; });
    return [x / ds.length, y, z / ds.length];
  }
  /* 群組在地面上的涵蓋半徑，供鏡頭取景用 */
  function extentOf(ds) {
    var minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    ds.forEach(function (d) {
      minx = Math.min(minx, d.pos[0]); maxx = Math.max(maxx, d.pos[0]);
      minz = Math.min(minz, d.pos[2]); maxz = Math.max(maxz, d.pos[2]);
    });
    return Math.max(Math.max(maxx - minx, maxz - minz) / 2, 14);
  }
  /* 在已知上層名稱的情境下縮短標籤：「8-1 社區 A 棟」→「A 棟」 */
  function shorten(name, parent) {
    if (!parent) return name;
    if (name.indexOf(parent) === 0) {
      var s = name.slice(parent.length).replace(/^[\s・·]+/, '');
      if (s) return s;
    }
    return name;
  }
  function zoneOf(sysId, zoneId) {
    var zs = DATA[sysId].zones;
    for (var i = 0; i < zs.length; i++) if (zs[i].id === zoneId) return zs[i];
    return null;
  }
  function placeOf(sysId, zoneId, placeId) {
    var z = zoneOf(sysId, zoneId); if (!z) return null;
    for (var i = 0; i < z.places.length; i++) if (z.places[i].id === placeId) return z.places[i];
    return null;
  }

  /* 跨系統的區域彙總（城市總覽用）
     每個區域底下再依「地點」（棟別／道路／公廁…）跨系統合併，
     所以點 8-1 社區可以直接看到 A~F 棟各自的整體狀況 */
  var CITY = { zones: [] };
  function buildCityZones() {
    CITY.zones = C.ZONE_LIST.map(function (Z) {
      var devices = [], systems = [], lmap = {};
      C.SYSTEMS.forEach(function (s) {
        var z = zoneOf(s.id, Z.id);
        if (!z) return;
        devices = devices.concat(z.devices);
        systems.push({ sys: s, zone: z, counts: z.counts });
        z.places.forEach(function (p) {
          // 線性設施（道路照明、交通路段）在區域軸合併成單一地點
          var lid = p.id, lname = p.name;
          if (s.id === 'istreetlight') { lid = 'LOC-ROADLIGHT'; lname = Z.name + ' 區內道路照明'; }
          else if (s.id === 'itraffic') { lid = 'LOC-TRAFFIC'; lname = '園區路段'; }
          var L = lmap[lid] || (lmap[lid] = {
            id: lid, name: lname, kind: 'location', zoneId: Z.id,
            devices: [], sysIds: []
          });
          L.devices = L.devices.concat(p.devices);
          if (L.sysIds.indexOf(s.id) < 0) L.sysIds.push(s.id);
        });
      });
      systems.sort(function (a, b) { return b.counts.BAD - a.counts.BAD; });
      var locations = Object.keys(lmap).map(function (k) { return lmap[k]; });
      locations.forEach(function (L) {
        L.counts = C.tally(L.devices);
        L.pos = centroid(L.devices);
        L.extent = extentOf(L.devices);
        L.short = shorten(L.name, Z.name);
      });
      locations.sort(function (a, b) {
        return b.counts.URGENT - a.counts.URGENT || b.counts.ALARM - a.counts.ALARM ||
               b.counts.BAD - a.counts.BAD || a.name.localeCompare(b.name, 'zh-Hant');
      });
      return {
        id: Z.id, name: Z.name, short: Z.name, kind: 'cityzone', pos: [Z.cx, 0, Z.cz],
        extent: Math.max(Z.w, Z.d) / 2,
        devices: devices, counts: C.tally(devices), systems: systems, locations: locations
      };
    }).filter(function (z) { return z.devices.length; });
  }
  function cityZone(id) {
    for (var i = 0; i < CITY.zones.length; i++) if (CITY.zones[i].id === id) return CITY.zones[i];
    return null;
  }
  function cityLocation(zid, lid) {
    var z = cityZone(zid); if (!z) return null;
    for (var i = 0; i < z.locations.length; i++) if (z.locations[i].id === lid) return z.locations[i];
    return null;
  }


  /* ================================================================
     展示情境（刻意編排，非隨機）
       ・8-1 社區某戶煙霧警報  → 緊急事件，地圖紅色閃爍
       ・9-1 社區一部電梯異常  → 一般異常，紅色不閃
       其餘全園區僅有少量維養中／未連線
     ================================================================ */
  function applyScenario() {
    var f = DATA.ifiresave.devices.filter(function (d) {
      return d.zone === 'RES-8-1' && d.type === 'smoke';
    })[7];
    if (f) {
      f.status = 'ALARM'; f.urgent = true;
      f.core.text = 'ALARM・警報中'; f.coreText = 'ALARM・警報中';
      f.groups[1].items.forEach(function (i) {
        if (i.l === '事件值 status_value') { i.v = '1（觸發）'; i.bad = true; }
        if (i.l === '最後更新') i.v = nowHMS(rand(2, 40));
      });
    }
    if (f) f.eventAt = Date.now() - 4 * 60000;
    var e = DATA.ielevator.devices.filter(function (d) { return d.zone === 'RES-9-1'; })[6];
    if (e) {
      e.status = 'ALARM'; e.urgent = false;
      e.uptime = 93.18; e.core.value = 93.18; e.coreText = '93.18 %';
      e.groups[0].items[0].v = 'ALARM'; e.groups[0].items[0].bad = true;
      e.groups[0].items[0].warn = true;
      e.eventAt = Date.now() - 52 * 60000;
    }
  }

  /* 幫所有異常設備補上事件發生時間 */
  function stampEvents() {
    C.SYSTEMS.forEach(function (s) {
      DATA[s.id].devices.forEach(function (d) {
        if (d.status === 'ALARM' && !d.eventAt) d.eventAt = Date.now() - randInt(3, 180) * 60000;
      });
    });
  }

  /* 目前全園區的事件清單（緊急 / 一般異常） */
  function events() {
    var urgent = [], other = [];
    C.SYSTEMS.forEach(function (s) {
      DATA[s.id].devices.forEach(function (d) {
        if (d.status !== 'ALARM') return;
        if (!d.eventAt) d.eventAt = Date.now();
        (d.urgent ? urgent : other).push({ sys: s, dev: d });
      });
    });
    var byTime = function (a, b) { return b.dev.eventAt - a.dev.eventAt; };
    urgent.sort(byTime); other.sort(byTime);
    return { urgent: urgent, other: other };
  }

  function buildAll() {
    C.SYSTEMS.forEach(function (s) {
      var r = BUILDERS[s.id]();
      r.sysId = s.id;
      DATA[s.id] = r;
    });
    applyScenario();
    stampEvents();
    C.SYSTEMS.forEach(function (s) { buildTree(s.id); });
    buildCityZones();
    computeAll();
    return DATA;
  }

  /* 狀態變動後重算各層彙總（每秒呼叫） */
  function recount() {
    C.SYSTEMS.forEach(function (s) {
      DATA[s.id].zones.forEach(function (z) {
        z.places.forEach(function (p) { p.counts = C.tally(p.devices); });
        z.counts = C.tally(z.devices);
      });
    });
    CITY.zones.forEach(function (z) {
      z.systems.forEach(function (e) { e.counts = e.zone.counts; });
      z.locations.forEach(function (L) { L.counts = C.tally(L.devices); });
      z.counts = C.tally(z.devices);
    });
  }

  /* ---- 四態統計 ---- */
  function stateCounts(devs) {
    var c = { NORMAL: 0, OFFLINE: 0, ALARM: 0, MAINT: 0, TOTAL: devs.length };
    devs.forEach(function (d) { c[d.status]++; });
    return c;
  }

  /* ================================================================
     KPI / 狀態 / 圖表 / AI 計算
     ================================================================ */
  function computeAll() {
    C.SYSTEMS.forEach(function (s) { compute(s.id); });
  }

  function compute(sysId) {
    var D = DATA[sysId], ds = D.devices, sc = stateCounts(ds);
    D.counts = sc;
    var K = {}, ST, CH = {}, AI = '';
    var t = new Date(), hr = t.getHours();

    switch (sysId) {

    case 'ipower': {
      var load = 0, pv = 0;
      ds.forEach(function (d) {
        if (d.type === 'pv') pv += d.core.value; else if (d.core && d.core.unit === 'kW') load += d.core.value;
      });
      load += 640; // 住宅與其他未計量負載
      var today = 15420 + t.getHours() * 640 + t.getMinutes() * 10;
      K.load = { v: fmt(load, 1), u: 'kW', sub: '含住宅與公區未分項負載' };
      K.today = { v: fmt(today, 0), u: 'kWh', sub: '今日 00:00 起累計' };
      K.reRatio = { v: (pv / load * 100).toFixed(1), u: '%', sub: '太陽能 ' + fmt(pv, 1) + ' kW ÷ 總負載' };
      K.saveIdx = { v: fmt(rand(72, 84), 0), u: '', sub: '基準期＝去年同月同時段' };
      K.co2 = { v: fmt(pv * 0.509 * 0.1, 1), u: 'kg', sub: '排碳係數 0.509 kg/kWh' };
      K.soc = { v: '82', u: '%', sub: '充電中・1,200 kWh' };
      ST = { key: 'ok', text: '能源系統正常', sub: '關鍵設備讀值可用，資料更新於 ' + nowHMS(6) };
      CH.load24 = { type: 'line', labels: hourLabels(24), series: [
        { name: '今日總負載', data: series(24, 1780, 320, true), color: '#F2C36B' },
        { name: '近 7 日平均', data: series(24, 1720, 280, true), color: '#6C7E90', dash: true }
      ], unit: 'kW' };
      CH.rank = { type: 'bar', items: [
        { name: '商場空調', v: 880 }, { name: '住宅公區', v: 640 }, { name: 'EV 充電', v: 186 },
        { name: '會館', v: 132 }, { name: 'B1 排風', v: 74 }, { name: '智慧水舞', v: 25 }
      ], unit: 'kW', color: '#F2C36B' };
      AI = '目前商場空調占全園區 ' + (880 / load * 100).toFixed(0) + '% 負載，較近 7 日同時段高約 6%。' +
           '建議檢視商場主空調冰水主機 01 的送風溫度設定；儲能目前為充電中，若尖峰前未達 90% 將無法完全削峰。';
      break;
    }

    case 'istreetlight': {
      var total = ds.length, off = sc.OFFLINE, online = total - off;
      var lit = ds.filter(function (d) { return d.status !== 'OFFLINE'; });
      var avg = lit.reduce(function (a, d) { return a + (d.mainLight + d.subLight) / 2; }, 0) / Math.max(1, lit.length);
      var evts = ds.reduce(function (a, d) { return a + d.events; }, 0);
      K.online = { v: (online / total * 100).toFixed(1), u: '%', sub: online + ' / ' + total + ' 盞在線' };
      K.counts = { v: total, u: '盞', sub: '在線 ' + online + '・離線 ' + off };
      K.output = { v: avg.toFixed(0), u: '%', sub: '在線設備主副燈加權平均' };
      K.saving = { v: (100 - avg).toFixed(0), u: '%', sub: '相對全亮基準的調光節省' };
      K.events = { v: evts, u: '件', sub: 'NEW／PENDING／OPEN' };
      ST = off > 8 ? { key: 'warn', text: '部分離線', sub: off + ' 盞未連線，非等同故障' }
                   : { key: 'ok', text: '照明系統正常', sub: '在線率 ' + (online / total * 100).toFixed(1) + '%' };
      CH.uptime = { type: 'line', labels: dayLabels(14), series: [{ name: '每日在線率', data: series(14, 97.4, 1.6), color: '#F0D9A0' }], unit: '%', min: 92, max: 100 };
      CH.drop24 = { type: 'bar', items: hourLabels(24).map(function (h) { return { name: h, v: randInt(0, 5) }; }), unit: '次', color: '#F0D9A0' };
      CH.topbad = { type: 'rank', items: ds.slice().sort(function (a, b) { return b.events - a.events; }).slice(0, 10)
        .map(function (d) { return { name: d.name, v: d.events * 3 + randInt(1, 9) }; }), unit: '次／30 日', color: '#E0A33E' };
      AI = '外環道西側連續 3 支燈桿於相近時段離線，型態偏向 LoRa 閘道通訊問題而非燈具故障；' +
           '建議先檢查該區閘道再派工。目前平均照明輸出 ' + avg.toFixed(0) + '%，自動調光運作中。';
      break;
    }

    case 'ipark': {
      var free = ds.filter(function (d) { return d.type === 'lot'; }).reduce(function (a, d) { return a + d.free; }, 0);
      var cap = ds.filter(function (d) { return d.type === 'lot'; }).reduce(function (a, d) { return a + d.cap; }, 0);
      K.free = { v: free, u: '位', sub: 'B1 停車場合計' };
      K.usage = { v: ((cap - free) / cap * 100).toFixed(1), u: '%', sub: '總車位 ' + cap + ' 位' };
      K.flow = { v: fmt(randInt(620, 940)), u: '車次', sub: '今日進場／出場合計' };
      ST = free < cap * 0.08 ? { key: 'warn', text: '停車位緊張', sub: '剩餘不足 8%' } : { key: 'ok', text: '停車服務正常', sub: '剩餘 ' + free + ' 位' };
      CH.usage24 = { type: 'line', labels: hourLabels(24), series: [{ name: '車位使用率', data: series(24, 68, 22, true), color: '#8FB8DE' }], unit: '%', min: 0, max: 100 };
      CH.peakin = { type: 'bar', items: hourLabels(24).map(function (h) { return { name: h, v: randInt(4, 78) }; }), unit: '車次', color: '#8FB8DE' };
      AI = '依過去四週同時段模式推估，未來 60 分鐘剩餘車位將降至約 ' + Math.max(8, free - randInt(20, 50)) + ' 位；' +
           '商場 F／G 區去化最快，建議訪客先導引至 D／E 區。';
      break;
    }

    case 'ilakesafe': {
      var wqs = ds.filter(function (d) { return d.type === 'sensor'; });
      var alarm = ds.filter(function (d) { return d.status === 'ALARM'; }).length;
      var ph = wqs.reduce(function (a, d) { return a + d.ph; }, 0) / wqs.length;
      var nh = wqs.reduce(function (a, d) { return a + d.nh3; }, 0) / wqs.length;
      var tp = wqs.reduce(function (a, d) { return a + d.temp; }, 0) / wqs.length;
      K.safe = { v: alarm ? '警戒' : '安全', u: '', sub: alarm ? alarm + ' 件落水／水質警報' : '無落水警報，水質在區間內', bad: !!alarm };
      K.ph = { v: ph.toFixed(2), u: '', sub: '三支探頭平均' };
      K.nh3 = { v: nh.toFixed(2), u: 'mg/L', sub: '三支探頭平均' };
      K.temp = { v: tp.toFixed(1), u: '°C', sub: '三支探頭平均' };
      K.alarm = { v: alarm, u: '件', sub: '目前 ALARM 感測器數' };
      ST = alarm ? { key: 'alarm', text: '湖泊警戒中', sub: '偵測到落水或水質異常' } : { key: 'ok', text: '湖泊安全', sub: '落水雷達與水質皆正常' };
      CH.wq = { type: 'line', labels: hourLabels(24), series: [
        { name: 'pH', data: series(24, ph, 0.25), color: '#5FC7D8' }
      ], unit: '', min: 6.4, max: 8.2 };
      CH.evtdist = { type: 'bar', items: hourLabels(12).map(function (h) { return { name: h, v: randInt(0, 2) }; }), unit: '件', color: '#5FC7D8' };
      AI = 'pH 近 24 小時波動在 ±0.2 內、無突變跡象；出水口探頭氨氮略高於北岸 ' +
           (Math.abs(wqs[2].nh3 - wqs[0].nh3)).toFixed(2) + ' mg/L，屬正常空間差異，尚未達飄移判定門檻。';
      break;
    }

    case 'iwatershow': {
      var w = ds[0];
      var nextIn = 60 * ((19 - hr + 24) % 24) - t.getMinutes();
      if (nextIn < 0) nextIn += 1440;
      K.next = { v: Math.floor(nextIn / 60) + ':' + pad(nextIn % 60, 2), u: '', sub: '下一場 19:00 水舞秀' };
      K.today = { v: '4', u: '場', sub: '已完成 2・待演出 2' };
      K.wind = { v: w.wind.toFixed(1), u: 'm/s', sub: '安全門檻 5.0 m/s', warn: w.wind > 5 };
      K.level = { v: w.level, u: '%', sub: '低於 15% 觸發防乾燒告警' };
      K.pump = { v: w.pressure.toFixed(1), u: 'Bar', sub: '約可噴至 ' + Math.floor(w.pressure * 1.5) + ' 層樓高' };
      ST = { key: 'ok', text: 'READY・地端已就緒', sub: '風速 ' + w.wind.toFixed(1) + ' m/s，環境適合演出' };
      CH.sched = { type: 'timeline', items: D.schedules.map(function (s) {
        return { t: s.t, name: s.n, state: s.s === 'done' ? '已完成' : (s.s === 'next' ? '下一場' : '待演出'), hi: s.s === 'next' };
      }) };
      CH.windh = { type: 'line', labels: hourLabels(24), series: [{ name: '風速', data: series(24, 2.6, 1.6), color: '#4FA8D8' }], unit: 'm/s', min: 0, max: 7, ref: { v: 5, label: '安全門檻' } };
      AI = '未來 3 小時預報風速 2–4 m/s、無降雨，建議 19:00 場次如期演出。' +
           '水位 ' + w.level + '%、泵浦壓力 ' + w.pressure.toFixed(1) + ' Bar 皆在區間內。此為建議，不取代現場安全控制。';
      break;
    }

    case 'iirrigation': {
      var probes = ds.filter(function (d) { return d.type === 'probe'; });
      var mAvg = probes.reduce(function (a, d) { return a + d.moist; }, 0) / probes.length;
      var dryZones = {};
      probes.forEach(function (d) { if (d.moist < 30) dryZones[d.placeId] = 1; });
      var dry = Object.keys(dryZones).length;
      K.moist = { v: mAvg.toFixed(0), u: '%', sub: '9 個澆灌區共 ' + probes.length + ' 支探頭平均', warn: mAvg < 30 };
      K.stemp = { v: rand(25.5, 28.5).toFixed(1), u: '°C', sub: '中央公園探頭' };
      K.water = { v: fmt(rand(760, 1180), 0), u: 'L', sub: '今日全園區累計' };
      K.saving = { v: fmt(rand(28, 42), 0), u: '%', sub: '相對傳統定時排程基準' };
      K.rain = { v: 'DRY', u: '', sub: '1 小時雨量 0.0 mm，未停灌' };
      ST = dry ? { key: 'warn', text: dry + ' 區土壤乾燥', sub: '建議排入今日澆灌' } : { key: 'ok', text: '澆灌系統正常', sub: '9 區含水率皆在區間內' };
      CH.moist24 = { type: 'line', labels: hourLabels(24), series: [{ name: '含水率', data: series(24, mAvg, 9), color: '#7CC98F' }], unit: '%', min: 15, max: 70, ref: { v: 30, label: '乾燥門檻' } };
      CH.water7 = { type: 'bar', items: dayLabels(7).map(function (d) { return { name: d, v: randInt(620, 1240) }; }), unit: 'L', color: '#7CC98F' };
      AI = '中庭樹島 A 蒸散量偏高、含水率下降斜率為全區最陡，建議今日 18:00 後補灌 15 分鐘；' +
           '未來 24 小時降雨機率低，暫不建議停灌。全區智慧節水率約 ' + K.saving.v + '%。';
      break;
    }

    case 'itraffic': {
      var sp = ds.reduce(function (a, d) { return a + d.speed; }, 0) / ds.length;
      var jm = ds.reduce(function (a, d) { return a + d.jam; }, 0) / ds.length;
      var jn = ds.filter(function (d) { return d.level !== '順暢'; }).length;
      K.level = { v: jm >= 50 ? '重度' : (jm >= 25 ? '中度' : '順暢'), u: '', sub: '壅塞率 ' + jm.toFixed(1) + '%', warn: jm >= 25 };
      K.speed = { v: sp.toFixed(1), u: 'kph', sub: '8 個路段平均' };
      K.jam = { v: jn, u: '段', sub: '達中度以上的路段數' };
      ST = { key: 'warn', text: '資料源待接', sub: 'TDX／SUMO／Google Routes 於設定中預設關閉，畫面為模擬值' };
      CH.segmap = { type: 'rank', items: ds.slice().sort(function (a, b) { return b.jam - a.jam; })
        .map(function (d) { return { name: d.name, v: d.jam, suffix: '% ・' + d.speed.toFixed(0) + ' kph' }; }), unit: '%', color: '#E0A33E' };
      CH.sp24 = { type: 'line', labels: hourLabels(24), series: [{ name: '平均車速', data: series(24, 32, 12, true), color: '#E0A33E' }], unit: 'kph' };
      AI = '園區主幹道（北）在 17:30–18:30 連續四週出現壅塞高峰，與商場離場車流重疊；' +
           '建議該時段將訪客車流由東側聯外道分流。※ 目前資料源未接上，本結論僅為架構示範。';
      break;
    }

    case 'ibike': {
      var sts = ds.filter(function (d) { return d.type === 'station'; });
      var bks = ds.filter(function (d) { return d.type === 'bike'; });
      var avail = bks.filter(function (d) { return d.bstate === 'available'; }).length;
      var okSt = sts.filter(function (d) { return d.avail > 0 && d.avail < d.cap; }).length;
      var low = bks.filter(function (d) { return d.batt < 30; }).length;
      K.avail = { v: avail, u: '台', sub: '全園區可借用車輛' };
      K.scale = { v: sts.length + ' 站 / ' + bks.length + ' 台', u: '', sub: '服務規模' };
      K.ok = { v: (okSt / sts.length * 100).toFixed(0), u: '%', sub: okSt + ' / ' + sts.length + ' 站可借可還' };
      K.lowbat = { v: low, u: '台', sub: '電量低於 30% 維運門檻' };
      ST = avail < 3 ? { key: 'warn', text: '可借車不足', sub: '目前僅 ' + avail + ' 台可借' } : { key: 'ok', text: '單車服務正常', sub: 'Demo seed 資料' };
      CH.supply = { type: 'bar', items: sts.map(function (d) { return { name: d.name.replace(' iBike 站', ''), v: d.avail }; }), unit: '台', color: '#66C2A5' };
      CH.rank = { type: 'rank', items: sts.map(function (d) { return { name: d.name, v: randInt(18, 62) }; }).sort(function (a, b) { return b.v - a.v; }), unit: '次／週', color: '#66C2A5' };
      AI = '中央公園站週轉率最高、預估 90 分鐘內將無車可借；商場前站目前近滿站。' +
           '建議巡檢員自商場前站調度 3 台至中央公園站，並回收 ' + low + ' 台低電量車輛。';
      break;
    }

    case 'ibus': {
      var buses = ds.filter(function (d) { return d.type === 'bus'; });
      var stops = ds.filter(function (d) { return d.type === 'stop'; });
      var run = buses.filter(function (d) { return d.running; }).length;
      var minEta = Math.min.apply(null, stops.map(function (d) { return d.eta; }));
      var loadAvg = buses.reduce(function (a, d) { return a + d.core.value; }, 0) / buses.length;
      K.eta = { v: minEta + ' 分', u: '', sub: '最近站牌：' + stops.filter(function (d) { return d.eta === minEta; })[0].name };
      K.buses = { v: run, u: '台', sub: '共 ' + buses.length + ' 台車隊' };
      K.head = { v: '20', u: '分', sub: '06:30–22:00 營運' };
      K.load = { v: loadAvg.toFixed(0), u: '%', sub: '車隊平均載客率' };
      ST = { key: 'warn', text: '試營運・路線審核中', sub: '甲山林自行租賃巴士；新竹市政府路線審核中' };
      CH.route = { type: 'timeline', items: stops.map(function (d, i) {
        return { t: pad(d.eta, 2) + ' 分', name: d.name, state: d.status === 'MAINT' ? '建置中' : '正常', hi: d.eta === minEta };
      }) };
      CH.boardh = { type: 'bar', items: hourLabels(16).map(function (h) { return { name: h, v: randInt(2, 34) }; }), unit: '人', color: '#9C8CD8' };
      AI = '07:30 與 18:00 兩個時段候車人數最高、載客率接近容量，建議該兩時段班距由 20 分縮短為 12 分；' +
           '午間 13:00–15:00 載客率低於 25%，可調整為需求式發車。';
      break;
    }

    case 'idrone': {
      var drones = ds.filter(function (d) { return d.type === 'drone'; });
      var docksL = ds.filter(function (d) { return d.type === 'dock'; });
      var ready = drones.filter(function (d) { return d.batt >= 35 && d.fs !== 'maintenance'; }).length;
      var flying = drones.filter(function (d) { return d.fs === 'in_flight'; }).length;
      var bavg = drones.reduce(function (a, d) { return a + d.batt; }, 0) / drones.length;
      var lowb = drones.filter(function (d) { return d.batt < 35; }).length;
      K.ready = { v: ready, u: '架', sub: '共 ' + drones.length + ' 架・機庫 ' + docksL.length + ' 座' };
      K.mission = { v: flying, u: '項', sub: flying ? '全區周界巡檢執行中' : '目前無執行中任務' };
      K.batt = { v: bavg.toFixed(0), u: '%', sub: '低電量 ' + lowb + ' 架（門檻 35%）' };
      K.alerts = { v: randInt(1, 3), u: '件', sub: '未確認 warning／critical' };
      ST = { key: 'warn', text: '模擬中（simulation）', sub: '廠商待選定，adapter=mock，最後同步 8 秒前' };
      CH.mmap = { type: 'timeline', items: [
        { t: '航點 1–4', name: '北側周界', state: '已完成', hi: false },
        { t: '航點 5', name: '東側外環', state: '執行中', hi: true },
        { t: '航點 6–12', name: '南側與商場屋頂', state: '待執行', hi: false }
      ] };
      CH.trend = { type: 'line', labels: dayLabels(14), series: [{ name: '任務完成率', data: series(14, 92, 8), color: '#C0CBD8' }], unit: '%', min: 60, max: 100 };
      AI = '商場屋頂機庫艙門感測異常，該機庫暫不建議派飛；目前風速 2.4 m/s、無降雨，' +
           '其餘航線風險低。DRONE-00' + randInt(1, 5) + ' 電量接近自動返航門檻，建議先返航充電。';
      break;
    }

    case 'ifiresave': {
      var al = ds.filter(function (d) { return d.status === 'ALARM'; });
      var stale = ds.filter(function (d) { return d.stale; }).length;
      var built = D.plan.filter(function (p) { return p.n > 0; });
      var alarmZones = {};
      al.forEach(function (d) { alarmZones[d.zone] = 1; });
      K.alarm = { v: al.length, u: '件', sub: al.length ? al[0].name : '全區無警報', bad: al.length > 0 };
      K.points = { v: ds.length, u: '個', sub: '正常 ' + (ds.length - al.length - stale) + ' 個' };
      K.stale = { v: stale, u: '個', sub: '超過 1800 秒未更新' };
      K.zones = { v: Object.keys(alarmZones).length, u: '區', sub: '共 ' + built.length + ' 區已建置，1 區尚未建置' };
      ST = al.length ? { key: 'alarm', text: '偵測到消防警報', sub: al.length + ' 個點位警報中' }
                     : { key: 'ok', text: '目前無消防警報', sub: ds.length + ' 個監控點位・' + stale + ' 個待更新' };
      CH.zmatrix = { type: 'matrix', items: D.plan.map(function (p) {
        var zd = ds.filter(function (d) { return d.zone === p.zone; });
        var za = zd.filter(function (d) { return d.status === 'ALARM'; }).length;
        return { name: zName(p.zone), v: p.n, state: p.n === 0 ? '尚未建置' : (za ? za + ' 警報' : '正常'),
                 tone: p.n === 0 ? 'off' : (za ? 'alarm' : 'ok') };
      }) };
      CH.evt30 = { type: 'bar', items: dayLabels(14).map(function (d) { return { name: d, v: randInt(0, 6) }; }), unit: '次', color: '#D8574B' };
      AI = al.length
        ? '同一棟別 6 分鐘內出現 ' + al.length + ' 筆觸發與恢復，型態接近煮食煙霧而非火警；已合併為單一事件摘要，建議先電話確認再派工。'
        : '近 7 日警報多集中於中午與晚間烹調時段、且皆於 5 分鐘內恢復，屬生活型觸發。目前無進行中事件。';
      break;
    }

    case 'iearthquakesave': {
      K.intensity = { v: '0', u: '級', sub: '目前無地震事件' };
      K.swave = { v: '--', u: '秒', sub: '事件發生時倒數' };
      K.health = { v: 'ONLINE', u: '', sub: 'EQ-01・心跳 ' + nowHMS(3) + '・延遲 3 秒' };
      var r0 = D.recent[0];
      K.latest = { v: 'M ' + r0.mag.toFixed(1), u: '', sub: r0.time + '・' + r0.loc + '・最大震度 ' + r0.int + ' 級' };
      ST = { key: 'ok', text: 'NORMAL・系統待命', sub: '設備在線，資料延遲 3 秒' };
      CH.recent = { type: 'timeline', items: D.recent.map(function (r) {
        return { t: r.time, name: r.loc + '・M ' + r.mag.toFixed(1), state: '震度 ' + r.int + ' 級', hi: r.int >= 4 };
      }) };
      CH.dist30 = { type: 'bar', items: [1, 2, 3, 4, 5, 6, 7].map(function (i) { return { name: i + ' 級', v: Math.max(0, 9 - i * 2 + randInt(-1, 2)) }; }), unit: '次', color: '#E07A5F' };
      AI = '近 30 日園區最大感受震度為 4 級。若再次發生 4 級以上事件，優先巡檢項目為：' +
           '18 部住宅電梯（需執行地震復歸）、水舞池泵浦房、以及 B1 儲能系統支撐架。';
      break;
    }

    case 'ivisitor': {
      var book = ds.reduce(function (a, d) { return a + d.book; }, 0);
      var arr = ds.reduce(function (a, d) { return a + d.arrived; }, 0);
      var wait = ds.reduce(function (a, d) { return a + d.waiting; }, 0);
      var warnZ = ds.filter(function (d) { return d.waiting >= 3; }).length;
      K.today = { v: book, u: '人次', sub: '5 個社區合計' };
      K.arrived = { v: arr, u: '張', sub: '計數 basis：unique_visitor_card' };
      K.waiting = { v: wait, u: '組', sub: '尚待接待／入場' };
      K.warn = { v: warnZ, u: '區', sub: warnZ ? '達上游通行量門檻' : '無警示（非「沒資料」）' };
      ST = { key: warnZ ? 'warn' : 'ok', text: warnZ ? '通行量警示' : '訪客服務正常', sub: '上游 xFM 連線正常・最後成功 ' + nowHM(60) };
      CH.slots = { type: 'bar', items: D.slots.map(function (s) { return { name: s.t.slice(0, 5), v: s.book }; }), unit: '人', color: '#D9A5C4' };
      CH.bycomm = { type: 'rank', items: ds.map(function (d) { return { name: d.name, v: d.book, suffix: ' 人次・已抵達 ' + d.arrived }; }).sort(function (a, b) { return b.v - a.v; }), unit: '', color: '#D9A5C4' };
      AI = '17:00–19:00 時段預約集中度最高，依目前抵達進度推估未來 60 分鐘將有約 ' + randInt(8, 18) + ' 人次到場；' +
           '建議會館迎賓門廳於 17:00 前增派 1 名接待。';
      break;
    }

    case 'ihealth': {
      var pm = ds.filter(function (d) { return d.feature === 'pm25'; })[0];
      var tm = ds.filter(function (d) { return d.feature === 'temperature'; })[0];
      var hm = ds.filter(function (d) { return d.feature === 'humidity'; })[0];
      var nh3s = ds.filter(function (d) { return d.feature === 'NH3'; });
      var nAvg = nh3s.reduce(function (a, d) { return a + d.val; }, 0) / nh3s.length;
      var idx = clamp(100 - pm.val * 1.2 - Math.max(0, tm.val - 28) * 3 - Math.max(0, hm.val - 75) * 0.6 - nAvg * 6, 30, 98);
      K.index = { v: idx.toFixed(0), u: '分', sub: idx >= 80 ? '良好' : (idx >= 60 ? '注意' : '不佳') };
      K.pm25 = { v: pm.val.toFixed(0), u: 'µg/m³', sub: pm.val < 15 ? '良好' : (pm.val < 35 ? '普通' : '對敏感族群不良') };
      K.th = { v: tm.val.toFixed(1) + '°C / ' + hm.val.toFixed(0) + '%', u: '', sub: '體感約 ' + (tm.val + (hm.val - 60) * 0.05).toFixed(0) + '°C' };
      K.nh3 = { v: nAvg.toFixed(2), u: 'ppm', sub: '6 處公廁電子鼻平均' };
      ST = { key: idx >= 80 ? 'ok' : 'warn', text: idx >= 80 ? '環境良好' : '環境需注意', sub: '由 iWeather 與 iToilet 聚合判定' };
      CH.trend24 = { type: 'line', labels: hourLabels(24), series: [{ name: 'PM2.5', data: series(24, pm.val, 8), color: '#8ED2C0' }], unit: 'µg/m³', min: 0 };
      CH.zoneq = { type: 'matrix', items: C.ZONE_LIST.map(function (z) {
        var v = clamp(idx + rand(-12, 8), 40, 98);
        return { name: z.name, v: v.toFixed(0), state: v >= 80 ? '良好' : (v >= 60 ? '注意' : '不佳'), tone: v >= 80 ? 'ok' : (v >= 60 ? 'warn' : 'alarm') };
      }) };
      AI = '午後高溫與高濕使體感偏悶，是本時段指數下降的主因；' +
           'B1 停車場公廁濕度偏高、湖畔公廁氨氣為全園區最高，建議優先安排該兩處通風與清潔。';
      break;
    }

    case 'iweather': {
      var byF = {};
      ds.forEach(function (d) { byF[d.feature] = d; });
      var temp = byF.temperature.val, humi = byF.humidity.val, feel = temp + (humi - 60) * 0.05;
      K.feel = { v: temp.toFixed(0) + '°C', u: '', sub: '體感 ' + feel.toFixed(0) + '°C・無雨' };
      K.pm25 = { v: byF.pm25.val.toFixed(0), u: 'µg/m³', sub: byF.pm25.val < 15 ? '良好' : '普通' };
      var wd = byF.wind_dir.val, dirs = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
      K.wind = { v: dirs[Math.round(wd / 45) % 8] + '風 ' + byF.wind_speed.val.toFixed(1), u: 'm/s', sub: '約 ' + Math.max(1, Math.round(byF.wind_speed.val / 1.5)) + ' 級' };
      K.uvi = { v: byF.uvi.val.toFixed(1), u: '', sub: byF.uvi.val > 7 ? '過量・避免曝曬' : (byF.uvi.val > 5 ? '高量・建議防曬' : '中量') };
      K.life = { v: '適宜晾曬', u: '', sub: '薄外套・適合戶外運動' };
      var offN = sc.OFFLINE;
      ST = offN ? { key: 'warn', text: '部分感測器離線', sub: offN + ' / ' + ds.length + ' 項未更新' }
                : { key: 'ok', text: '氣象資料正常', sub: ds.length + ' 項感測值皆在 3600 秒內更新' };
      CH.w24 = { type: 'line', labels: hourLabels(24), series: [
        { name: '溫度', data: series(24, temp, 4, true), color: '#8FD3F4' },
        { name: 'PM2.5', data: series(24, byF.pm25.val, 7), color: '#6C7E90', dash: true }
      ], unit: '' };
      CH.f7 = { type: 'bar', items: D.forecast.map(function (f, i) {
        return { name: ['今', '+1', '+2', '+3', '+4', '+5', '+6'][i], v: f.hi, sub2: f.lo.toFixed(0) + '° ・ 降雨 ' + f.pop + '%' };
      }), unit: '°C', color: '#8FD3F4' };
      AI = '未來 3 小時風速維持 2–4 m/s、降雨機率低：水舞演出可如期、無人機巡檢適合執行、' +
           '澆灌不建議停灌。紫外線 UVI ' + byF.uvi.val.toFixed(1) + '，戶外公設建議提醒防曬。';
      break;
    }

    case 'itoilet': {
      var stalls = ds.filter(function (d) { return d.type === 'stall'; });
      var freeS = stalls.filter(function (d) { return !d.occupied; }).length;
      var sos = stalls.filter(function (d) { return d.status === 'ALARM'; }).length;
      var envs = ds.filter(function (d) { return d.type === 'env'; });
      var badEnv = envs.filter(function (d) { return d.status === 'MAINT'; });
      var abnAreas = {};
      badEnv.forEach(function (d) { abnAreas[d.area] = 1; });
      stalls.forEach(function (d) { if (d.status === 'ALARM') abnAreas[d.area] = 1; });
      K.free = { v: (freeS / stalls.length * 100).toFixed(0), u: '%', sub: freeS + ' / ' + stalls.length + ' 間空閒' };
      K.flow = { v: fmt(randInt(980, 1480)), u: '人次', sub: '今日全園區累計' };
      K.abn = { v: Object.keys(abnAreas).length, u: '區', sub: sos ? sos + ' 件 SOS' : '無 SOS' };
      K.env = { v: badEnv.length ? '需處理' : '良好', u: '', sub: badEnv.length ? badEnv[0].name : '氨氣／VOC 皆在區間內', warn: !!badEnv.length };
      ST = sos ? { key: 'alarm', text: 'SOS・長時間占用', sub: sos + ' 間隔間超過 1800 秒未變狀態' }
               : (badEnv.length ? { key: 'warn', text: '環境異常', sub: badEnv.length + ' 處電子鼻超標' }
               : { key: 'ok', text: '公廁服務正常', sub: freeS + ' 間可用' });
      CH.flow24 = { type: 'line', labels: hourLabels(24), series: [{ name: '人流', data: series(24, 58, 42, true), color: '#B8C6D9' }], unit: '人次' };
      CH.occ = { type: 'matrix', items: D.areas.map(function (a) {
        var as = stalls.filter(function (d) { return d.area === a.id; });
        var occ = as.filter(function (d) { return d.occupied; }).length;
        return { name: a.n, v: occ + ' / ' + as.length, state: Math.round(occ / as.length * 100) + '% 占用',
                 tone: occ / as.length > 0.75 ? 'warn' : 'ok' };
      }) };
      AI = '人流尖峰落在 12:00–13:30 與 18:00–19:30；商場 3F 公廁 VOC 於尖峰後上升最明顯，' +
           '建議清潔排程提前至 13:00。※ 耗材餘量目前為寫死值，補充預測尚無法成立。';
      break;
    }

    case 'ielevator': {
      var totalE = ds.length, ok = sc.NORMAL, bad = sc.ALARM, offE = sc.OFFLINE;
      var up = ds.reduce(function (a, d) { return a + d.uptime; }, 0) / totalE;
      var due = ds.filter(function (d) { return d.dueDays > 90; }).length;
      K.health = { v: (ok / totalE * 100).toFixed(1), u: '%', sub: ok + ' / ' + totalE + ' 台正常運作' };
      K.bad = { v: bad + ' / ' + offE, u: '台', sub: '異常 ' + bad + ' 台・離線 ' + offE + ' 台', warn: bad > 0 };
      K.up30 = { v: up.toFixed(2), u: '%', sub: '所有設備 uptime_30days 平均' };
      K.due = { v: due, u: '台', sub: '距上次保養超過 90 日' };
      ST = bad >= 4 ? { key: 'alarm', text: '大量異常', sub: bad + ' 台異常' }
         : (bad ? { key: 'warn', text: '部分異常', sub: bad + ' 台異常・' + offE + ' 台離線' }
         : { key: 'ok', text: '電梯系統正常', sub: totalE + ' 台全數運作' });
      CH.byzone = { type: 'matrix', items: C.ZONE_LIST.filter(function (z) { return ds.some(function (d) { return d.zone === z.id; }); }).map(function (z) {
        var zd = ds.filter(function (d) { return d.zone === z.id; });
        var zok = zd.filter(function (d) { return d.status === 'NORMAL'; }).length;
        return { name: z.name, v: zok + ' / ' + zd.length, state: (zok / zd.length * 100).toFixed(0) + '% 正常',
                 tone: zok === zd.length ? 'ok' : (zok / zd.length < 0.85 ? 'alarm' : 'warn') };
      }) };
      CH.worst = { type: 'rank', items: ds.slice().sort(function (a, b) { return a.uptime - b.uptime; }).slice(0, 10)
        .map(function (d) { return { name: d.name, v: d.uptime, d: 2 }; }), unit: '%', color: '#A8B4C8' };
      AI = '優先巡檢排序：妥善率最低的 3 部電梯累計運行次數皆高於全園區平均 18%，且門開關次數偏高，' +
           '屬於門機組耗損型態；建議與 ' + due + ' 台逾期保養設備合併排入下一次工單。';
      break;
    }
    }

    D.kpi = K; D.state = ST; D.charts = CH; D.ai = AI;
  }

  /* ================================================================
     每秒抖動（讓畫面有即時感）
     ================================================================ */
  function tick() {
    TICK++;
    var D;
    // iPower：HVAC / PV / EV 功率抖動
    D = DATA.ipower;
    D.devices.forEach(function (d) {
      if (d.base > 0) {
        d.core.value = Math.max(0, d.base * (1 + Math.sin(TICK / 9 + d.base) * 0.02 + rand(-0.008, 0.008)));
        d.coreText = fmt(d.core.value, 1) + ' kW';
      }
    });
    // iWaterShow
    D = DATA.iwatershow;
    var w = D.devices[0];
    w.wind = clamp(w.wind + rand(-0.14, 0.14), 0.6, 5.4);
    w.pressure = clamp(w.pressure + rand(-0.03, 0.03), 3.6, 4.8);
    w.coreText = 'READY・泵浦 ' + w.pressure.toFixed(1) + ' Bar';
    // iTraffic
    DATA.itraffic.devices.forEach(function (d) {
      d.speed = clamp(d.speed + rand(-0.6, 0.6), 19, 52);
      d.jam = clamp((46 - d.speed) / 46 * 82, 3, 84);
      d.level = d.jam >= 50 ? '重度' : (d.jam >= 25 ? '中度' : '順暢');
      d.levelText = d.level;
      d.core.value = d.speed;
      d.coreText = d.speed.toFixed(1) + ' kph';
      d.status = d.jam >= 50 ? 'MAINT' : 'NORMAL';
    });
    // iBus：車輛沿路線移動
    D = DATA.ibus;
    D.devices.forEach(function (d) {
      if (d.type === 'bus' && d.running) {
        d.rt = (d.rt + 0.0016) % 1;
        var p = routePoint(D.route, d.rt);
        d.pos[0] = p[0]; d.pos[2] = p[1];
      }
    });
    // iLakeSafe
    DATA.ilakesafe.devices.forEach(function (d) {
      if (d.type === 'sensor') {
        d.ph = clamp(d.ph + rand(-0.01, 0.01), 6.6, 8.0);
        d.core.value = d.ph; d.coreText = d.ph.toFixed(2);
      }
    });
    // iIrrigation：只有土壤探頭有含水率
    DATA.iirrigation.devices.forEach(function (d) {
      if (d.type !== 'probe') return;
      d.moist = clamp(d.moist + rand(-0.18, 0.14), 18, 72);
      d.core.value = d.moist; d.coreText = d.moist.toFixed(0) + ' %';
      d.status = d.moist < 30 ? 'MAINT' : (d.status === 'MAINT' ? 'NORMAL' : d.status);
    });
    if (TICK % 5 === 0) {
      ['ipower', 'itraffic', 'iirrigation', 'ilakesafe', 'iwatershow'].forEach(compute);
      recount();
    }
  }

  global.CL.DATA = DATA;
  global.CL.CITY = CITY;
  global.CL.buildAll = buildAll;
  global.CL.recompute = compute;
  global.CL.tickData = tick;
  global.CL.stateCounts = stateCounts;
  global.CL.zoneOf = zoneOf;
  global.CL.placeOf = placeOf;
  global.CL.cityZone = cityZone;
  global.CL.cityLocation = cityLocation;
  global.CL.events = events;
})(window);
