/* ============================================================
   CityLens 城市透鏡 — ui.js
   逐層下鑽導覽
     城市總覽 ─┬─ 區域軸： 社區 → 該社區各系統 → 場所 → 設備
               └─ 系統軸： 系統 → 區域 → 場所 → 設備
   只有一個節點的層級自動略過
   ============================================================ */
(function (global) {
  'use strict';
  var C = global.CL, CH = global.CityLensCharts, SC;

  /* nav: 導覽堆疊狀態 */
  var nav = { sys: null, zone: null, place: null, dev: null, cityZone: null, loc: null };
  var ui = { q: '', filter: 'ALL', limit: 120, flat: false };

  var $ = function (s) { return document.querySelector(s); };
  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function toneCls(st) { return C.TONE[st] || 'ok'; }

  var elDock, elPanel, elTip, elBack, elAlert, elMapBack, elPop;

  /* ============================================================ 初始化 */
  function init() {
    SC = global.CityLensScene;
    elDock = $('#dock'); elPanel = $('#panel'); elTip = $('#tip');
    elBack = $('#btn-reset'); elAlert = $('#global-alert'); elMapBack = $('#map-back');
    elPop = $('#alert-pop');
    elMapBack.addEventListener('click', goUp);
    elAlert.addEventListener('click', function (e) { e.stopPropagation(); toggleAlertPop(); });
    elPop.addEventListener('click', function (e) { e.stopPropagation(); });
    document.addEventListener('click', function () { closeAlertPop(); });
    buildDock();
    goCity();
    tickClock();
    setInterval(tickClock, 1000);
    elBack.addEventListener('click', goCity);
    $('#btn-collapse').addEventListener('click', function () {
      document.body.classList.toggle('panel-hidden');
      setTimeout(function () { SC.resize(); }, 320);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (popOpen) { closeAlertPop(); return; }
      goUp();
    });
  }

  function tickClock() {
    var d = new Date();
    $('#clock').textContent = d.getFullYear() + '/' + C.pad(d.getMonth() + 1, 2) + '/' + C.pad(d.getDate(), 2) +
      ' ' + C.pad(d.getHours(), 2) + ':' + C.pad(d.getMinutes(), 2) + ':' + C.pad(d.getSeconds(), 2);
  }

  function buildDock() {
    elDock.innerHTML = C.SYSTEMS.map(function (s) {
      return '<button class="dock-item" data-sys="' + s.id + '" title="' + esc(s.name + ' ' + s.en) + '">' +
        '<span class="dock-ic" style="--c:' + s.color + '"><svg viewBox="0 0 24 24">' + s.icon + '</svg></span>' +
        '<span class="dock-lb">' + esc(s.name.replace('智慧', '').replace('城市', '')) + '</span>' +
        '<span class="dock-dot"></span></button>';
    }).join('');
    Array.prototype.forEach.call(elDock.querySelectorAll('.dock-item'), function (b) {
      b.addEventListener('click', function () {
        if (nav.sys === b.dataset.sys && !nav.zone && !nav.dev) goCity();
        else goSystem(b.dataset.sys);
      });
    });
    refreshDock();
  }

  /* 地圖返回鍵：顯示「回到哪一層」 */
  function refreshMapBack() {
    if (!elMapBack) return;
    var t = upLabel();
    if (!t) { elMapBack.hidden = true; return; }
    elMapBack.hidden = false;
    elMapBack.querySelector('.mb-tx').innerHTML = '返回 <b>' + esc(t) + '</b>';
  }
  function upLabel() {
    if (!nav.sys && !nav.cityZone) return null;                 // 已在最上層
    if (nav.cityZone) {
      if (nav.dev) return (C.cityLocation(nav.cityZone, nav.loc) || {}).name || '上一層';
      if (nav.loc) return (C.cityZone(nav.cityZone) || {}).name || '上一層';
      return '城市總覽';
    }
    var s = C.system(nav.sys);
    if (nav.dev) {
      var p = C.placeOf(nav.sys, nav.zone, nav.place);
      if (p && p.devices.length > 1) return p.name;
    }
    if (nav.place || nav.dev) {
      var z = C.zoneOf(nav.sys, nav.zone);
      if (z.places.length > 1) return z.name;
      return singleZone(nav.sys) ? '城市總覽' : s.name;
    }
    if (nav.zone) return singleZone(nav.sys) ? '城市總覽' : s.name;
    return '城市總覽';
  }

  function refreshDock() {
    refreshMapBack();
    Array.prototype.forEach.call(elDock.querySelectorAll('.dock-item'), function (b) {
      var D = C.DATA[b.dataset.sys], st = D.state;
      b.classList.toggle('active', nav.sys === b.dataset.sys);
      b.querySelector('.dock-dot').className = 'dock-dot s-' + (st ? st.key : 'ok');
    });
    refreshAlert();
  }

  /* ============================================================
     全域事件指示器：緊急事件數 → 點開清單 → 點事件定位
     ============================================================ */
  function refreshAlert() {
    var ev = C.events();
    var n = ev.urgent.length, o = ev.other.length;
    elAlert.className = 'g-alert' + (n ? ' on' : '');
    elAlert.innerHTML = '<span class="ga-dot"></span>' +
      (n ? '<b>' + n + '</b> 件緊急事件' : '目前無緊急事件') +
      (o ? '<span class="ga-cv">・' + o + ' 件異常</span>' : '');
    if (popOpen) renderAlertPop(ev);
  }

  var popOpen = false;
  function toggleAlertPop() {
    popOpen = !popOpen;
    if (popOpen) renderAlertPop(C.events());
    elPop.hidden = !popOpen;
  }
  function closeAlertPop() {
    if (!popOpen) return;
    popOpen = false; elPop.hidden = true;
  }

  function renderAlertPop(ev) {
    var h = '';
    h += section('緊急事件', ev.urgent, true);
    h += section('其他異常', ev.other, false);
    if (!ev.urgent.length && !ev.other.length) {
      h += '<div class="ap-empty">全園區目前沒有進行中的事件。<br>維養中與未連線的設備請由各系統面板查看。</div>';
    }
    h += '<div class="ap-foot">點任一事件可開啟設備詳情，並在地圖上定位。</div>';
    elPop.innerHTML = h;
    Array.prototype.forEach.call(elPop.querySelectorAll('.ap-row'), function (b) {
      b.addEventListener('click', function () {
        var list = b.dataset.g === 'u' ? ev.urgent : ev.other;
        var e = list[+b.dataset.i];
        if (!e) return;
        closeAlertPop();
        locateEvent(e.sys.id, e.dev);
      });
    });
  }

  function section(title, list, urgent) {
    if (!list.length) return '';
    return '<div class="ap-h' + (urgent ? ' urgent' : '') + '"><span>' + title + '</span><em>' + list.length + ' 件</em></div>' +
      list.map(function (e, i) {
        var d = e.dev;
        return '<button class="ap-row' + (urgent ? ' u' : '') + '" data-g="' + (urgent ? 'u' : 'o') + '" data-i="' + i + '">' +
          '<span class="ap-ic" style="--c:' + (urgent ? '#D8574B' : e.sys.color) + '"><svg viewBox="0 0 24 24">' + e.sys.icon + '</svg></span>' +
          '<span class="ap-n"><b>' + esc(d.name) + '</b>' +
          '<i>' + esc(e.sys.name) + '・' + esc(C.ZONES[d.zone] ? C.ZONES[d.zone].name : d.zone) + '</i></span>' +
          '<span class="ap-t">' + esc(C.ago((Date.now() - d.eventAt) / 1000)) + '</span></button>';
      }).join('');
  }

  /* 由事件清單跳到該設備：開詳情 ＋ 地圖定位 */
  function locateEvent(sysId, d) {
    jumpToDevice(sysId, d);
    SC.zoomToDevice(d, 200);
  }

  /* ============================================================
     導覽動作
     ============================================================ */
  function reset() { ui.q = ''; ui.filter = 'ALL'; ui.limit = 120; ui.flat = false; ui.allLoc = false; }
  function setNav(o) {
    nav.sys = o.sys || null; nav.zone = o.zone || null; nav.place = o.place || null;
    nav.dev = o.dev || null; nav.cityZone = o.cityZone || null; nav.loc = o.loc || null;
  }
  function otherCityZones(id) {
    return C.CITY.zones.filter(function (z) { return z.id !== id; });
  }
  /* 系統只有一個區域時，「系統層」與「區域層」是同一個畫面 */
  function singleZone(sysId) { return C.DATA[sysId].zones.length === 1; }

  /* L0 城市總覽 */
  function goCity() {
    setNav({}); reset(); SC.clearFocus();
    SC.setView({ level: 'cityzone', nodes: C.CITY.zones });
    refreshDock(); renderCity();
  }

  /* 區域軸 L1：社區 → 展開該社區底下的地點（棟別・道路・公廁…），跨系統合併 */
  function goCityZone(zid) {
    setNav({ cityZone: zid }); reset(); SC.clearFocus();
    var cz = C.cityZone(zid);
    SC.setView({ level: 'place', nodes: cz.locations,
                 siblings: otherCityZones(zid), siblingLevel: 'cityzone' });
    refreshDock(); renderCityZone();
  }

  /* 區域軸 L2：某個地點 → 該地點所有系統的設備 */
  function goLocation(zid, locId) {
    setNav({ cityZone: zid, loc: locId }); reset(); SC.clearFocus();
    var cz = C.cityZone(zid), L = C.cityLocation(zid, locId);
    SC.setView({ level: 'device', sysId: null, devices: L.devices,
                 siblings: cz.locations.filter(function (x) { return x.id !== locId; }),
                 siblingLevel: 'place' });
    refreshDock(); renderLocation();
  }

  /* 區域軸 L3：該地點內的某個設備 */
  function goLocDevice(zid, locId, d) {
    setNav({ cityZone: zid, loc: locId, dev: d, sys: d.sysId, zone: d.zone, place: d.placeId });
    var cz = C.cityZone(zid), L = C.cityLocation(zid, locId);
    SC.setView({ level: 'device', sysId: null, devices: L.devices,
                 siblings: cz.locations.filter(function (x) { return x.id !== locId; }),
                 siblingLevel: 'place', fit: false });
    SC.focusDevice(d);
    refreshDock(); renderDetail();
  }

  /* 系統軸：進入系統（自動略過單一區域／單一場所／單一設備） */
  function goSystem(sysId) {
    var zs = C.DATA[sysId].zones;
    if (zs.length === 1) return goZone(sysId, zs[0].id);
    setNav({ sys: sysId }); reset(); SC.clearFocus();
    SC.setView({ level: 'zone', sysId: sysId, nodes: zs });
    refreshDock(); renderSystem();
  }

  function goZone(sysId, zoneId) {
    var z = C.zoneOf(sysId, zoneId);
    if (z.places.length === 1) return goPlace(sysId, zoneId, z.places[0].id);
    setNav({ sys: sysId, zone: zoneId }); reset(); SC.clearFocus();
    SC.setView({ level: 'place', sysId: sysId, nodes: z.places,
                 siblings: C.DATA[sysId].zones.filter(function (x) { return x.id !== zoneId; }),
                 siblingLevel: 'zone' });
    refreshDock(); renderZone();
  }

  function siblingPlaces(sysId, zoneId, placeId) {
    return C.zoneOf(sysId, zoneId).places.filter(function (x) { return x.id !== placeId; });
  }

  function goPlace(sysId, zoneId, placeId) {
    var p = C.placeOf(sysId, zoneId, placeId);
    if (p.devices.length === 1) return goDevice(sysId, zoneId, placeId, p.devices[0]);
    setNav({ sys: sysId, zone: zoneId, place: placeId }); reset(); SC.clearFocus();
    SC.setView({ level: 'device', sysId: sysId, devices: p.devices,
                 siblings: siblingPlaces(sysId, zoneId, placeId), siblingLevel: 'place' });
    refreshDock(); renderPlace();
  }

  function goDevice(sysId, zoneId, placeId, d) {
    setNav({ sys: sysId, zone: zoneId, place: placeId, dev: d });
    var p = C.placeOf(sysId, zoneId, placeId);
    SC.setView({ level: 'device', sysId: sysId, devices: p ? p.devices : [d],
                 siblings: siblingPlaces(sysId, zoneId, placeId), siblingLevel: 'place', fit: false });
    SC.focusDevice(d);
    refreshDock(); renderDetail();
  }

  /* 由地圖或列表點到任一設備（可能跨層） */
  function jumpToDevice(sysId, d) {
    goDevice(sysId, d.zone, d.placeId, d);
  }

  function goUp() {
    /* 區域軸 */
    if (nav.cityZone) {
      if (nav.dev) return goLocation(nav.cityZone, nav.loc);
      if (nav.loc) return goCityZone(nav.cityZone);
      return goCity();
    }
    /* 系統軸 */
    if (nav.dev) {
      var pp = C.placeOf(nav.sys, nav.zone, nav.place);
      if (pp && pp.devices.length > 1) return goPlace(nav.sys, nav.zone, nav.place);
      return upFromPlace();
    }
    if (nav.place) return upFromPlace();
    if (nav.zone) return upFromZone();
    if (nav.sys || nav.cityZone) return goCity();
  }
  function upFromPlace() {
    var z = C.zoneOf(nav.sys, nav.zone);
    if (z.places.length > 1) return goZone(nav.sys, nav.zone);
    return upFromZone();
  }
  function upFromZone() {
    if (singleZone(nav.sys)) return goCity();
    return goSystem(nav.sys);
  }

  /* ============================================================
     共用片段
     ============================================================ */
  function crumb(parts) {
    // parts: [{t, fn}]，最後一個為目前位置（不可點）
    var h = '<div class="crumb"><div class="crumb-in">';
    parts.forEach(function (p, i) {
      if (i) h += '<span class="crumb-sep">›</span>';
      if (p.fn) h += '<button data-cb="' + i + '">' + esc(p.t) + '</button>';
      else h += '<b>' + esc(p.t) + '</b>';
    });
    h += '</div></div>';
    return h;
  }
  function bindCrumb(parts) {
    Array.prototype.forEach.call(elPanel.querySelectorAll('.crumb button'), function (b) {
      var p = parts[+b.dataset.cb];
      if (p && p.fn) b.addEventListener('click', p.fn);
    });
  }

  function countBadge(c) {
    var cls = c.BAD ? (c.ALARM ? 'alarm' : 'warn') : 'ok';
    return '<span class="cnt c-' + cls + '"><b>' + c.BAD + '</b>/' + c.TOTAL + '</span>';
  }
  function state4(c) {
    return '<div class="state4">' +
      s4('正常', c.NORMAL, 'ok') + s4('未連線', c.OFFLINE, 'off') +
      s4('異常', c.ALARM, 'alarm') + s4('維養中', c.MAINT, 'maint') + '</div>';
  }
  function s4(l, n, t) { return '<div class="s4 t-' + t + '"><b>' + n + '</b><i>' + l + '</i></div>'; }

  /* 節點清單（區域／場所） */
  function nodeList(nodes, onClick, subFn, nameFn) {
    var h = '<div class="ov-list">' + nodes.map(function (n, i) {
      return '<button class="ov-row" data-i="' + i + '">' +
        '<span class="dot s-' + n.counts.TONE + '"></span>' +
        '<span class="ov-n"><b>' + esc(nameFn ? nameFn(n) : n.name) + '</b>' +
        (subFn ? '<i>' + esc(subFn(n)) + '</i>' : '') + '</span>' +
        countBadge(n.counts) + '<span class="ov-go">›</span></button>';
    }).join('') + '</div>';
    return { html: h, bind: function () {
      Array.prototype.forEach.call(elPanel.querySelectorAll('.ov-row'), function (b) {
        b.addEventListener('click', function () { onClick(nodes[+b.dataset.i]); });
      });
    } };
  }

  /* ============================================================
     L0 城市總覽
     ============================================================ */
  function renderCity() {
    var totalDev = 0, alarm = 0;
    C.SYSTEMS.forEach(function (s) { totalDev += C.DATA[s.id].devices.length; alarm += C.DATA[s.id].counts.ALARM; });

    var h = '<div class="p-head ov"><div class="p-eyebrow">新竹帝寶・數位雙生</div>' +
      '<h1>城市透鏡 CityLens</h1>' +
      '<p class="p-sub">點地圖上的社區標記看該區全系統狀態，或點下方系統圖示由系統切入。</p></div>';

    h += '<div class="kpi-grid ov3">' +
      kbox('接入子系統', C.SYSTEMS.length, '個') +
      kbox('設備總數', C.fmt(totalDev), '個') +
      kbox('目前警戒', alarm, '件') + '</div>';

    var zl = nodeList(C.CITY.zones, function (z) { goCityZone(z.id); },
      function (z) { return z.systems.length + ' 個系統'; });
    h += '<div class="sec"><div class="sec-h"><span>依區域</span><em>點擊進入該區</em></div>' + zl.html + '</div>';

    h += '<div class="sec"><div class="sec-h"><span>依系統</span></div><div class="ov-list sys">';
    C.SYSTEMS.forEach(function (s) {
      var D = C.DATA[s.id], st = D.state || { key: 'ok', text: '—' };
      var star = s.kpis.filter(function (k) { return k.star; })[0];
      var kv = star ? D.kpi[star.id] : null;
      h += '<button class="ov-row sysrow" data-sys="' + s.id + '">' +
        '<span class="ov-ic" style="--c:' + s.color + '"><svg viewBox="0 0 24 24">' + s.icon + '</svg></span>' +
        '<span class="ov-n"><b>' + esc(s.name) + '</b><i>' + esc(s.en) + '</i></span>' +
        '<span class="ov-k">' + (kv ? '<b>' + esc(kv.v) + '</b><i>' + esc(kv.u || '') + '</i>' : '') + '</span>' +
        '<span class="pill s-' + st.key + '">' + esc(st.text) + '</span></button>';
    });
    h += '</div></div>';
    h += '<div class="note-card">資訊架構依《城市透鏡呈現資訊.xlsx》〈資訊規劃〉建立；所有數值為展示用模擬資料。</div>';

    elPanel.innerHTML = h; elPanel.scrollTop = 0;
    zl.bind();
    Array.prototype.forEach.call(elPanel.querySelectorAll('.sysrow'), function (b) {
      b.addEventListener('click', function () { goSystem(b.dataset.sys); });
    });
  }
  function kbox(l, v, u, sub) {
    return '<div class="kpi"><div class="kpi-l">' + esc(l) + '</div>' +
      '<div class="kpi-v">' + esc(v) + '<span>' + esc(u || '') + '</span></div>' +
      (sub ? '<div class="kpi-s">' + esc(sub) + '</div>' : '') + '</div>';
  }

  /* ============================================================
     區域軸：社區跨系統面板
     ============================================================ */
  function renderCityZone() {
    var cz = C.cityZone(nav.cityZone), c = cz.counts;
    var parts = [{ t: '城市總覽', fn: goCity }, { t: cz.name }];
    var h = crumb(parts);
    h += '<div class="p-head"><div class="p-eyebrow">區域</div><h1>' + esc(cz.name) + '</h1>' +
      '<div class="p-status s-' + (c.ALARM ? 'alarm' : (c.BAD ? 'warn' : 'ok')) + '">' +
      '<b>' + (c.ALARM ? c.ALARM + ' 件異常' : (c.BAD ? c.BAD + ' 件需注意' : '全區正常')) + '</b>' +
      '<i>' + cz.systems.length + ' 個系統・' + c.TOTAL + ' 個設備</i></div></div>';

    h += '<div class="sec"><div class="sec-h"><span>全區設備狀態</span></div>' + state4(c) + '</div>';

    /* 本區地點：跨系統合併，點進去可看到該棟／該處所有設備 */
    var CAP = 12;
    var shownLocs = ui.allLoc ? cz.locations : cz.locations.slice(0, CAP);
    var ll = nodeList(shownLocs, function (L) { goLocation(cz.id, L.id); },
      function (L) {
        var names = L.sysIds.slice(0, 3).map(function (id) { return C.system(id).name; }).join('・');
        return L.devices.length + ' 個設備・' + names + (L.sysIds.length > 3 ? ' 等' : '');
      }, function (L) { return L.short; });
    h += '<div class="sec"><div class="sec-h"><span>本區地點</span><em>' + cz.locations.length + ' 處・跨系統合併</em></div>' +
      ll.html +
      (cz.locations.length > CAP && !ui.allLoc
        ? '<button class="more" id="more-loc">顯示其餘 ' + (cz.locations.length - CAP) + ' 處（已依嚴重度排序）</button>' : '') +
      '</div>';

    h += '<div class="sec"><div class="sec-h"><span>本區各系統</span></div><div class="ov-list">';
    cz.systems.forEach(function (e, i) {
      h += '<button class="ov-row zsys" data-i="' + i + '">' +
        '<span class="ov-ic" style="--c:' + e.sys.color + '"><svg viewBox="0 0 24 24">' + e.sys.icon + '</svg></span>' +
        '<span class="ov-n"><b>' + esc(e.sys.name) + '</b><i>' + e.zone.places.length + ' 個' + esc(placeNoun(e.sys.id)) + '</i></span>' +
        countBadge(e.counts) + '<span class="ov-go">›</span></button>';
    });
    h += '</div></div>';
    h += '<div class="note-card">「本區地點」把各系統在同一棟別／同一處的設備合併；「本區各系統」則是依系統切入。</div>';

    elPanel.innerHTML = h; elPanel.scrollTop = 0;
    bindCrumb(parts); ll.bind();
    var ml = elPanel.querySelector('#more-loc');
    if (ml) ml.addEventListener('click', function () { ui.allLoc = true; renderCityZone(); });
    Array.prototype.forEach.call(elPanel.querySelectorAll('.zsys'), function (b) {
      b.addEventListener('click', function () {
        var e = cz.systems[+b.dataset.i];
        goZone(e.sys.id, cz.id);
      });
    });
  }

  /* ============================================================
     區域軸：地點面板（跨系統設備）
     ============================================================ */
  function renderLocation() {
    var cz = C.cityZone(nav.cityZone), L = C.cityLocation(nav.cityZone, nav.loc);
    var c = L.counts;
    var parts = [{ t: '城市總覽', fn: goCity },
                 { t: cz.name, fn: function () { goCityZone(cz.id); } },
                 { t: L.short }];
    var h = crumb(parts);
    h += '<div class="p-head">' +
      '<div class="p-eyebrow">' + esc(cz.name) + '・地點</div>' +
      '<h1>' + esc(L.short) + '</h1>' +
      '<div class="p-status s-' + (c.URGENT ? 'alarm' : (c.ALARM ? 'alarm' : (c.BAD ? 'warn' : 'ok'))) + '">' +
      '<b>' + (c.URGENT ? c.URGENT + ' 件緊急事件' : (c.ALARM ? c.ALARM + ' 件異常' : (c.BAD ? c.BAD + ' 件需注意' : '此處正常'))) + '</b>' +
      '<i>' + L.sysIds.length + ' 個系統・' + c.TOTAL + ' 個設備</i></div></div>';

    h += '<div class="sec"><div class="sec-h"><span>設備狀態</span></div>' + state4(c) + '</div>';

    /* 依系統分組列出此地點的設備 */
    h += '<div class="sec"><div class="sec-h"><span>此處設備</span><em>依系統分組</em></div>';
    L.sysIds.slice().sort(function (a, b) {
      var da = L.devices.filter(function (x) { return x.sysId === b; });
      return C.tally(da).BAD - C.tally(L.devices.filter(function (x) { return x.sysId === a; })).BAD;
    }).forEach(function (sid) {
      var s = C.system(sid);
      var ds = L.devices.filter(function (d) { return d.sysId === sid; });
      var cc = C.tally(ds);
      h += '<div class="locgrp"><div class="locgrp-h">' +
        '<span class="ov-ic sm" style="--c:' + s.color + '"><svg viewBox="0 0 24 24">' + s.icon + '</svg></span>' +
        '<b>' + esc(s.name) + '</b>' + countBadge(cc) + '</div>' +
        '<div class="ov-list">' + ds.map(function (d) {
          return '<button class="ov-row locdev" data-id="' + esc(d.id) + '">' +
            '<span class="dot s-' + toneCls(d.status) + '"></span>' +
            '<span class="ov-n"><b>' + esc(shortDev(d, L)) + '</b><i>' + esc(d.typeName || '') + '</i></span>' +
            '<span class="ov-k"><b>' + esc(d.coreText) + '</b></span><span class="ov-go">›</span></button>';
        }).join('') + '</div></div>';
    });
    h += '</div>';
    h += '<div class="note-card">此頁把不同系統在同一地點的設備放在一起；地圖上同區的其他地點仍保留，可直接點擊切換。</div>';

    elPanel.innerHTML = h; elPanel.scrollTop = 0;
    bindCrumb(parts);
    Array.prototype.forEach.call(elPanel.querySelectorAll('.locdev'), function (b) {
      b.addEventListener('click', function () {
        var d = L.devices.filter(function (x) { return x.id === b.dataset.id; })[0];
        if (d) goLocDevice(cz.id, L.id, d);
      });
    });
  }
  function shortDev(d, L) {
    var n = d.name;
    if (L && n.indexOf(L.name) === 0) n = n.slice(L.name.length).replace(/^[\s・·]+/, '') || d.name;
    return n;
  }

  /* ============================================================
     系統層（顯示區域清單）
     ============================================================ */
  function renderSystem() {
    var s = C.system(nav.sys), D = C.DATA[nav.sys], st = D.state || { key: 'ok', text: '—', sub: '' };
    var parts = [{ t: '城市總覽', fn: goCity }, { t: s.name }];
    var h = crumb(parts) + sysHead(s, st);

    if (s.fourState) h += '<div class="sec"><div class="sec-h"><span>系統狀態</span></div>' + state4(D.counts) + '</div>';
    h += kpiSection(s, D);
    h += chartSections(s);

    var zl = nodeList(D.zones, function (z) { goZone(s.id, z.id); },
      function (z) { return z.places.length + ' 個場所・' + z.counts.TOTAL + ' 個設備'; });
    h += '<div class="sec"><div class="sec-h"><span>依區域</span><em>' + D.zones.length + ' 區</em></div>' + zl.html +
      '<button class="more" id="show-flat">查看全系統 ' + D.devices.length + ' 筆設備清單</button></div>';

    h += aiSection(s, D);
    h += '<div class="note-card">資訊架構依《城市透鏡呈現資訊.xlsx》〈資訊規劃〉建立；數值為模擬資料。</div>';

    elPanel.innerHTML = h; elPanel.scrollTop = 0;
    bindCrumb(parts); zl.bind(); drawCharts(s, D);
    var fb = elPanel.querySelector('#show-flat');
    if (fb) fb.addEventListener('click', function () { ui.flat = true; renderFlat(); });
  }

  function sysHead(s, st) {
    return '<div class="p-head" style="--c:' + s.color + '">' +
      '<div class="p-eyebrow"><span class="p-ic"><svg viewBox="0 0 24 24">' + s.icon + '</svg></span>' + esc(s.en) + '</div>' +
      '<h1>' + esc(s.name) + '</h1>' +
      '<div class="p-status s-' + st.key + '"><b>' + esc(st.text) + '</b><i>' + esc(st.sub || '') + '</i></div></div>';
  }

  function kpiSection(s, D) {
    var kpis = s.kpis.filter(function (k) { return show(k.roles); });
    if (!kpis.length) return '';
    var h = '<div class="sec"><div class="sec-h"><span>關鍵指標</span></div>';
    var star = kpis.filter(function (k) { return k.star; })[0];
    if (star) {
      var kv = D.kpi[star.id] || {};
      h += '<div class="kpi-star' + (kv.bad ? ' bad' : (kv.warn ? ' warn' : '')) + '">' +
        '<div class="kpi-l">★ ' + esc(star.name) + '</div>' +
        '<div class="kpi-v big">' + esc(kv.v) + '<span>' + esc(kv.u || '') + '</span></div>' +
        '<div class="kpi-s">' + esc(kv.sub || star.desc) + '</div></div>';
    }
    var rest = kpis.filter(function (k) { return !k.star; });
    if (rest.length) {
      h += '<div class="kpi-grid">' + rest.map(function (k) {
        var kv = D.kpi[k.id] || {};
        return '<div class="kpi' + (kv.bad ? ' bad' : (kv.warn ? ' warn' : '')) + '" title="' + esc(k.desc) + '">' +
          '<div class="kpi-l">' + esc(k.name) + '</div>' +
          '<div class="kpi-v">' + esc(kv.v) + '<span>' + esc(kv.u || '') + '</span></div>' +
          '<div class="kpi-s">' + esc(kv.sub || '') + '</div></div>';
      }).join('') + '</div>';
    }
    return h + '</div>';
  }
  function chartSections(s) {
    return s.charts.filter(function (ch) { return show(ch.roles); }).map(function (ch) {
      return '<div class="sec"><div class="sec-h"><span>' + esc(ch.title) + '</span></div>' +
        '<div class="chart" data-chart="' + ch.id + '"></div></div>';
    }).join('');
  }
  function drawCharts(s, D) {
    s.charts.forEach(function (ch) {
      var el = elPanel.querySelector('[data-chart="' + ch.id + '"]');
      if (el) CH.render(el, D.charts[ch.id]);
    });
  }
  function aiSection(s, D) {
    if (!show(s.ai.roles)) return '';
    return '<div class="sec"><div class="sec-h ai"><span>AI 分析・' + esc(s.ai.title) + '</span></div>' +
      '<div class="ai-card">' + esc(D.ai) + '</div></div>';
  }
  function show(roles) { return !roles || roles.M !== 'X'; }

  /* ============================================================
     區域層（顯示場所清單）
     ============================================================ */
  function renderZone() {
    var s = C.system(nav.sys), D = C.DATA[nav.sys];
    var z = C.zoneOf(nav.sys, nav.zone), c = z.counts;
    var isRoot = singleZone(s.id);          // 系統只有一個區域 → 這一頁就是系統層
    var parts = buildParts(s, z, null);
    var h = crumb(parts);

    h += isRoot ? sysHead(s, D.state) : subHead(s, z.name, c, z.places.length + ' 個' + placeNoun(s.id));

    if (s.fourState || !isRoot) h += '<div class="sec"><div class="sec-h"><span>' + (isRoot ? '系統狀態' : '本區設備狀態') + '</span></div>' + state4(c) + '</div>';
    if (isRoot) { h += kpiSection(s, D); h += chartSections(s); }
    else h += aggSection(s, z.devices, '本區彙總');

    var pl = nodeList(z.places, function (p) { goPlace(s.id, z.id, p.id); },
      function (p) { return p.counts.TOTAL + ' 個設備'; }, function (p) { return p.short; });
    h += '<div class="sec"><div class="sec-h"><span>' + esc(placeNoun(s.id)) + '</span><em>' + z.places.length + ' 個</em></div>' + pl.html +
      (isRoot ? '<button class="more" id="show-flat">查看全系統 ' + D.devices.length + ' 筆設備清單</button>' : '') + '</div>';

    if (isRoot) h += aiSection(s, D);
    h += '<div class="note-card">點任一' + esc(placeNoun(s.id)) + '進入設備層；地圖會同步展開該處設備。</div>';

    elPanel.innerHTML = h; elPanel.scrollTop = 0;
    bindCrumb(parts); pl.bind();
    if (isRoot) drawCharts(s, D);
    var fb = elPanel.querySelector('#show-flat');
    if (fb) fb.addEventListener('click', function () { renderFlat(); });
  }

  function subHead(s, title, c, sub) {
    return '<div class="p-head" style="--c:' + s.color + '">' +
      '<div class="p-eyebrow"><span class="p-ic"><svg viewBox="0 0 24 24">' + s.icon + '</svg></span>' + esc(s.name) + '</div>' +
      '<h1>' + esc(title) + '</h1>' +
      '<div class="p-status s-' + (c.ALARM ? 'alarm' : (c.BAD ? 'warn' : 'ok')) + '">' +
      '<b>' + (c.ALARM ? c.ALARM + ' 件異常' : (c.BAD ? c.BAD + ' 件需注意' : '正常')) + '</b>' +
      '<i>' + esc(sub) + '</i></div></div>';
  }

  /* 區域／場所層的彙總：設備數、異常數，以及核心值的平均（若為數值） */
  function aggSection(s, devices, title) {
    var nums = devices.filter(function (d) { return d.core && typeof d.core.value === 'number'; });
    var h = '<div class="sec"><div class="sec-h"><span>' + esc(title) + '</span></div><div class="kpi-grid ov3">';
    h += kbox('設備數', devices.length, '個');
    h += kbox('需注意', C.tally(devices).BAD, '件');
    if (nums.length) {
      var avg = nums.reduce(function (a, d) { return a + d.core.value; }, 0) / nums.length;
      var dg = nums[0].core.d || 0;
      h += kbox(nums[0].core.label + ' 平均', C.fmt(avg, dg), nums[0].core.unit || '');
    } else {
      h += kbox('類型', devices.map(function (d) { return d.typeName; })
        .filter(function (v, i, a) { return a.indexOf(v) === i; }).length, '種');
    }
    return h + '</div></div>';
  }

  var PLACE_NOUN = {
    ielevator: '棟別', ifiresave: '棟別', istreetlight: '道路', iirrigation: '澆灌區',
    itoilet: '公廁', ipark: '設施群', ibike: '站點', ibus: '站牌／車隊', idrone: '機庫',
    ipower: '機房・設備群', itraffic: '路段', ivisitor: '哨點', ihealth: '感測點',
    ilakesafe: '湖區', iweather: '氣象站', iwatershow: '水舞池', iearthquakesave: '地震儀'
  };
  function placeNoun(sysId) { return PLACE_NOUN[sysId] || '場所'; }

  /* ============================================================
     場所層（顯示設備清單）
     ============================================================ */
  function renderPlace() {
    var s = C.system(nav.sys), D = C.DATA[nav.sys];
    var z = C.zoneOf(nav.sys, nav.zone), p = C.placeOf(nav.sys, nav.zone, nav.place);
    var c = p.counts;
    var isRoot = singleZone(s.id) && z.places.length === 1;   // 整個系統就這一處
    var parts = isRoot ? [{ t: '城市總覽', fn: goCity }, { t: s.name }] : buildParts(s, z, p);
    var h = crumb(parts);

    h += isRoot ? sysHead(s, D.state)
                : subHead(s, p.name, c, c.TOTAL + ' 個設備・' + z.name);

    h += '<div class="sec"><div class="sec-h"><span>設備狀態</span></div>' + state4(c) + '</div>';
    if (isRoot) { h += kpiSection(s, D); h += chartSections(s); }
    else h += aggSection(s, p.devices, '本處彙總');

    h += listSection(s, p.devices, p.name + ' 設備清單');
    if (isRoot) h += aiSection(s, D);
    h += '<div class="note-card">此層對應〈資訊規劃〉的「設備列表 L3」；點設備進入 L4 詳情。</div>';

    elPanel.innerHTML = h; elPanel.scrollTop = 0;
    bindCrumb(parts); bindList(p.devices);
    if (isRoot) drawCharts(s, D);
  }

  /* 麵包屑：自動略過只有一個節點的層級 */
  function buildParts(s, z, p) {
    var parts = [{ t: '城市總覽', fn: goCity }];
    var mz = !singleZone(s.id);
    var mp = z && z.places.length > 1;
    if (!p) {
      if (mz) { parts.push({ t: s.name, fn: function () { goSystem(s.id); } }); parts.push({ t: z.name }); }
      else parts.push({ t: s.name });
      return parts;
    }
    if (mz) {
      parts.push({ t: s.name, fn: function () { goSystem(s.id); } });
      if (mp) parts.push({ t: z.name, fn: function () { goZone(s.id, z.id); } });
    } else {
      parts.push({ t: s.name, fn: mp ? function () { goZone(s.id, z.id); } : null });
    }
    parts.push({ t: p.name });
    return parts;
  }

  /* 全系統扁平清單 */
  function renderFlat() {
    var s = C.system(nav.sys), D = C.DATA[nav.sys];
    var back = singleZone(s.id)
      ? function () { goZone(s.id, D.zones[0].id); }
      : function () { goSystem(s.id); };
    var parts = [{ t: '城市總覽', fn: goCity }, { t: s.name, fn: back }, { t: '全部設備' }];
    var h = crumb(parts) + sysHead(s, D.state);
    h += listSection(s, D.devices, '全系統設備清單');
    h += '<div class="note-card">此為不分區域的完整清單；要看單一場所請由上一層進入。</div>';
    elPanel.innerHTML = h; elPanel.scrollTop = 0;
    bindCrumb(parts); bindList(D.devices);
  }

  /* ---------------- 設備清單片段 ---------------- */
  var curList = [];
  function listSection(s, devices, title) {
    curList = devices;
    return '<div class="sec"><div class="sec-h"><span>' + esc(title) + '</span><em>' + devices.length + ' 筆</em></div>' +
      '<div class="list-tools">' +
      (devices.length > 12 ? '<input id="q" class="q" type="search" placeholder="搜尋名稱／編號" value="' + esc(ui.q) + '">' : '') +
      '<div class="chips">' + ['ALL', 'NORMAL', 'ALARM', 'OFFLINE', 'MAINT'].map(function (k) {
        var lb = k === 'ALL' ? '全部' : C.STATUS[k].label;
        return '<button class="chip' + (ui.filter === k ? ' on' : '') + '" data-f="' + k + '">' + lb + '</button>';
      }).join('') + '</div></div><div class="dev-list" id="dev-list"></div></div>';
  }
  function bindList(devices) {
    curList = devices;
    var q = elPanel.querySelector('#q');
    if (q) q.addEventListener('input', function () { ui.q = q.value; ui.limit = 120; renderList(); });
    Array.prototype.forEach.call(elPanel.querySelectorAll('.chip'), function (b) {
      b.addEventListener('click', function () {
        ui.filter = b.dataset.f; ui.limit = 120;
        Array.prototype.forEach.call(elPanel.querySelectorAll('.chip'), function (x) { x.classList.toggle('on', x === b); });
        renderList();
      });
    });
    renderList();
  }
  function renderList() {
    var el = elPanel.querySelector('#dev-list'); if (!el) return;
    var s = C.system(nav.sys), qq = ui.q.trim().toLowerCase();
    var arr = curList.filter(function (d) {
      if (ui.filter !== 'ALL' && d.status !== ui.filter) return false;
      if (!qq) return true;
      return (d.name + ' ' + d.id + ' ' + (d.typeName || '')).toLowerCase().indexOf(qq) >= 0;
    });
    var shown = arr.slice(0, ui.limit), cols = s.list.columns;
    var h = '<div class="dev-hd">' + cols.map(function (c2) {
      return '<span style="flex:' + c2.w + '">' + esc(c2.l) + '</span>'; }).join('') + '</div>';
    h += shown.map(function (d) {
      return '<button class="dev-row" data-id="' + esc(d.id) + '">' +
        '<span class="dot s-' + toneCls(d.status) + '"></span>' +
        cols.map(function (c2) {
          return '<span class="dv" style="flex:' + c2.w + '">' + esc(d[c2.k] !== undefined ? d[c2.k] : '') + '</span>';
        }).join('') + '<span class="ov-go">›</span></button>';
    }).join('');
    if (arr.length > shown.length) h += '<button class="more" id="more">顯示更多（' + shown.length + ' / ' + arr.length + '）</button>';
    if (!arr.length) h += '<div class="restricted">沒有符合條件的設備。</div>';
    el.innerHTML = h;
    Array.prototype.forEach.call(el.querySelectorAll('.dev-row'), function (b) {
      b.addEventListener('click', function () {
        var d = curList.filter(function (x) { return x.id === b.dataset.id; })[0];
        if (d) jumpToDevice(nav.sys, d);
      });
    });
    var m = el.querySelector('#more');
    if (m) m.addEventListener('click', function () { ui.limit += 200; renderList(); });
  }

  /* ============================================================
     設備詳情
     ============================================================ */
  function renderDetail() {
    var s = C.system(nav.sys), D = C.DATA[nav.sys], d = nav.dev;
    var z = C.zoneOf(nav.sys, nav.zone), p = C.placeOf(nav.sys, nav.zone, nav.place);
    var multiDev = p && p.devices.length > 1;
    var fromLoc = !!nav.cityZone;                 // 由「區域軸」進來
    /* 整個系統就這一台設備（水舞、地震）→ 這一頁同時是系統層 */
    var isRoot = !fromLoc && singleZone(s.id) && z.places.length === 1 && !multiDev;

    var parts, backLabel, backFn;
    if (fromLoc) {
      var cz = C.cityZone(nav.cityZone), L = C.cityLocation(nav.cityZone, nav.loc);
      parts = [{ t: '城市總覽', fn: goCity },
               { t: cz.name, fn: function () { goCityZone(cz.id); } },
               { t: L.short, fn: function () { goLocation(cz.id, L.id); } },
               { t: d.name }];
      backLabel = L.short; backFn = function () { goLocation(cz.id, L.id); };
    } else if (isRoot) {
      parts = [{ t: '城市總覽', fn: goCity }, { t: s.name }];
      backLabel = '城市總覽'; backFn = goCity;
    } else {
      parts = buildParts(s, z, p);
      if (multiDev) parts[parts.length - 1] = { t: p.name, fn: function () { goPlace(s.id, z.id, nav.place); } };
      parts.push({ t: d.name });
      backLabel = multiDev ? p.name : '城市總覽';
      backFn = multiDev ? function () { goPlace(s.id, z.id, nav.place); } : goCity;
    }

    var h = crumb(parts);
    h += '<div class="d-bar">' +
      '<button id="d-back">← 返回 ' + esc(backLabel) + '</button>' +
      '<button id="d-zoom" class="ghost">在地圖上放大</button>' +
      '<span class="pill s-' + toneCls(d.status) + '">' + esc(C.STATUS[d.status].label) + '</span></div>';
    h += '<div class="p-head d" style="--c:' + s.color + '">' +
      '<div class="p-eyebrow">' + esc(d.typeName || s.deviceNoun) + '・' + esc(d.placeName || d.zoneName) + '</div>' +
      '<h1>' + esc(d.name) + '</h1><div class="d-id">' + esc(d.id) + '</div></div>';
    h += '<div class="core-card" style="--c:' + s.color + '">' +
      '<div class="core-l">★ ' + esc(d.core ? d.core.label : s.detailCoreLabel) + '</div>' +
      '<div class="core-v">' + esc(d.coreText) + '</div>' +
      '<div class="core-s">' + esc(s.detailCoreLabel) + '（設備詳情核心監控值）</div></div>';

    d.groups.forEach(function (grp) {
      h += '<div class="sec"><div class="sec-h"><span>' + esc(grp.label) + '</span></div><div class="rows">';
      grp.items.forEach(function (item) {
        var cls = item.bad ? ' bad' : (item.warn ? ' warn' : (item.note ? ' note' : ''));
        h += '<div class="row' + cls + '"><span class="rl">' + esc(item.l) + '</span>' +
          '<span class="rv">' + esc(item.v) + '</span></div>';
      });
      h += '</div></div>';
    });

    h += '<div class="sec"><div class="sec-h"><span>在城市中的位置</span></div><div class="rows">' +
      '<div class="row"><span class="rl">區域</span><span class="rv">' + esc(z.name) + '</span></div>' +
      '<div class="row"><span class="rl">' + esc(placeNoun(s.id)) + '</span><span class="rv">' + esc(d.placeName || '—') + '</span></div>' +
      '<div class="row"><span class="rl">世界座標 (x, z)</span><span class="rv">' + Math.round(d.pos[0]) + ', ' + Math.round(d.pos[2]) + '</span></div>' +
      '</div></div>';

    /* 單一設施型系統：把系統層的指標、圖表、AI 一併附上 */
    if (isRoot) { h += kpiSection(s, D); h += chartSections(s); h += aiSection(s, D); }

    h += '<div class="note-card">此層對應〈資訊規劃〉的「設備詳情 L4」；數值為模擬資料。</div>';

    elPanel.innerHTML = h; elPanel.scrollTop = 0;
    bindCrumb(parts);
    elPanel.querySelector('#d-back').addEventListener('click', backFn);
    elPanel.querySelector('#d-zoom').addEventListener('click', function () { SC.zoomToDevice(d); });
    if (isRoot) drawCharts(s, D);
  }

  /* ============================================================ 3D 回呼 */
  function onNodeClick(n) {
    if (n.kind === 'cityzone') return goCityZone(n.id);
    if (n.kind === 'location') return goLocation(n.zoneId, n.id);
    if (n.kind === 'zone') return goZone(n.sysId, n.id);
    if (n.kind === 'place') return goPlace(n.sysId, n.zone, n.id);
  }
  function onPinClick(sysId, dev) {
    if (nav.cityZone && nav.loc) return goLocDevice(nav.cityZone, nav.loc, dev);
    jumpToDevice(sysId, dev);
  }

  function onPinHover(item, pt) {
    if (!elTip) return;
    if (!item || !pt) { elTip.style.display = 'none'; return; }
    elTip.style.display = 'flex';
    elTip.style.left = pt.x + 'px'; elTip.style.top = pt.y + 'px';
    if (item.counts) {
      elTip.innerHTML = '<b>' + esc(item.name) + '</b><i class="dot s-' + item.counts.TONE + '"></i>' +
        '<span>' + item.counts.BAD + ' / ' + item.counts.TOTAL + ' 需注意</span>';
    } else {
      elTip.innerHTML = '<b>' + esc(item.name) + '</b><i class="dot s-' + toneCls(item.status) + '"></i>' +
        '<span>' + esc(item.coreText) + '</span>';
    }
  }

  /* ============================================================ 每秒更新 */
  function live() {
    C.tickData();
    refreshDock();
    SC.refreshTones();
    if (nav.dev) {
      var el = elPanel.querySelector('.core-v');
      if (el) el.textContent = nav.dev.coreText;
    } else if (nav.sys && !nav.zone) {
      var s = C.system(nav.sys), D = C.DATA[nav.sys];
      var star = s.kpis.filter(function (k) { return k.star; })[0];
      if (star && D.kpi[star.id]) {
        var v = elPanel.querySelector('.kpi-star .kpi-v');
        if (v) v.innerHTML = esc(D.kpi[star.id].v) + '<span>' + esc(D.kpi[star.id].u || '') + '</span>';
      }
    }
  }

  global.CityLensUI = {
    init: init, onPinClick: onPinClick, onNodeClick: onNodeClick,
    onPinHover: onPinHover, live: live, nav: nav,
    go: { city: goCity, cityZone: goCityZone, location: goLocation, locDevice: goLocDevice,
          system: goSystem, zone: goZone, place: goPlace, device: goDevice, up: goUp }
  };
})(window);
