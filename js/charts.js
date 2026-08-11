/* ============================================================
   CityLens 城市透鏡 — charts.js
   細線風格圖表：折線 / 直條 / 排行 / 時間軸 / 狀態矩陣
   ============================================================ */
(function (global) {
  'use strict';
  var C = global.CL;
  var AXIS = 'rgba(140,175,200,0.22)';
  var TXT = 'rgba(170,195,215,0.62)';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  function render(el, spec) {
    if (!spec) { el.innerHTML = ''; return; }
    if (spec.type === 'line') return line(el, spec);
    if (spec.type === 'bar') return bar(el, spec);
    if (spec.type === 'rank') return rank(el, spec);
    if (spec.type === 'timeline') return timeline(el, spec);
    if (spec.type === 'matrix') return matrix(el, spec);
    el.innerHTML = '';
  }

  function makeCanvas(el, h) {
    el.innerHTML = '';
    var w = Math.max(240, el.clientWidth || 320);
    var cv = document.createElement('canvas');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = w * dpr; cv.height = h * dpr;
    cv.style.width = '100%'; cv.style.height = h + 'px';
    el.appendChild(cv);
    var x = cv.getContext('2d');
    x.scale(dpr, dpr);
    return { x: x, w: w, h: h };
  }

  /* ---------------- 折線 ---------------- */
  function line(el, s) {
    var c = makeCanvas(el, 130), x = c.x, W = c.w, H = c.h;
    var padL = 34, padR = 8, padT = 12, padB = 20;
    var all = [];
    s.series.forEach(function (ss) { all = all.concat(ss.data); });
    var mn = s.min !== undefined ? s.min : Math.min.apply(null, all);
    var mx = s.max !== undefined ? s.max : Math.max.apply(null, all);
    if (s.ref) { mn = Math.min(mn, s.ref.v); mx = Math.max(mx, s.ref.v); }
    var pd = (mx - mn) * 0.12 || 1; mn -= pd; mx += pd;
    var px = function (i, n) { return padL + (W - padL - padR) * (n <= 1 ? 0 : i / (n - 1)); };
    var py = function (v) { return padT + (H - padT - padB) * (1 - (v - mn) / (mx - mn)); };

    // 水平格線
    x.strokeStyle = AXIS; x.lineWidth = 1;
    x.font = '10px "Noto Sans TC", sans-serif'; x.fillStyle = TXT;
    for (var g = 0; g <= 3; g++) {
      var v = mn + (mx - mn) * g / 3, yy = Math.round(py(v)) + 0.5;
      x.beginPath(); x.moveTo(padL, yy); x.lineTo(W - padR, yy); x.stroke();
      x.textAlign = 'right'; x.fillText(fmtAxis(v), padL - 6, yy + 3);
    }
    // 參考線
    if (s.ref) {
      var ry = Math.round(py(s.ref.v)) + 0.5;
      x.save(); x.setLineDash([4, 4]); x.strokeStyle = 'rgba(224,163,62,0.65)';
      x.beginPath(); x.moveTo(padL, ry); x.lineTo(W - padR, ry); x.stroke(); x.restore();
      x.fillStyle = 'rgba(224,163,62,0.8)'; x.textAlign = 'left';
      x.fillText(s.ref.label, padL + 4, ry - 4);
    }
    // 曲線
    s.series.forEach(function (ss) {
      x.save();
      if (ss.dash) x.setLineDash([5, 4]);
      x.strokeStyle = ss.color; x.lineWidth = 1.5; x.lineJoin = 'round';
      x.beginPath();
      ss.data.forEach(function (v, i) {
        var X = px(i, ss.data.length), Y = py(v);
        if (i === 0) x.moveTo(X, Y); else x.lineTo(X, Y);
      });
      x.stroke();
      if (!ss.dash) {
        var grd = x.createLinearGradient(0, padT, 0, H - padB);
        grd.addColorStop(0, hexA(ss.color, 0.18)); grd.addColorStop(1, hexA(ss.color, 0));
        x.lineTo(px(ss.data.length - 1, ss.data.length), H - padB);
        x.lineTo(px(0, ss.data.length), H - padB); x.closePath();
        x.fillStyle = grd; x.fill();
      }
      x.restore();
    });
    // X 軸標籤
    x.fillStyle = TXT; x.textAlign = 'center';
    var step = Math.ceil(s.labels.length / 6);
    s.labels.forEach(function (l, i) {
      if (i % step) return;
      x.fillText(l, px(i, s.labels.length), H - 6);
    });
    // 圖例
    var lg = document.createElement('div'); lg.className = 'chart-legend';
    lg.innerHTML = s.series.map(function (ss) {
      return '<span><i style="background:' + ss.color + (ss.dash ? ';opacity:.6' : '') + '"></i>' + esc(ss.name) + '</span>';
    }).join('') + (s.unit ? '<span class="cl-unit">單位：' + esc(s.unit) + '</span>' : '');
    el.appendChild(lg);
  }
  function fmtAxis(v) {
    if (Math.abs(v) >= 1000) return Math.round(v / 100) / 10 + 'k';
    if (Math.abs(v) >= 100) return Math.round(v);
    if (Math.abs(v) >= 10) return Math.round(v * 10) / 10;
    return Math.round(v * 100) / 100;
  }
  function hexA(hex, a) {
    var h = hex.replace('#', '');
    return 'rgba(' + parseInt(h.substr(0, 2), 16) + ',' + parseInt(h.substr(2, 2), 16) + ',' + parseInt(h.substr(4, 2), 16) + ',' + a + ')';
  }

  /* ---------------- 直條 ---------------- */
  function bar(el, s) {
    var c = makeCanvas(el, 122), x = c.x, W = c.w, H = c.h;
    var padL = 34, padR = 8, padT = 12, padB = 22;
    var mx = Math.max.apply(null, s.items.map(function (i) { return i.v; })) || 1;
    var n = s.items.length;
    var bw = (W - padL - padR) / n;
    x.strokeStyle = AXIS; x.lineWidth = 1;
    x.font = '10px "Noto Sans TC", sans-serif';
    for (var g = 0; g <= 2; g++) {
      var v = mx * g / 2, yy = Math.round(padT + (H - padT - padB) * (1 - g / 2)) + 0.5;
      x.beginPath(); x.moveTo(padL, yy); x.lineTo(W - padR, yy); x.stroke();
      x.fillStyle = TXT; x.textAlign = 'right'; x.fillText(fmtAxis(v), padL - 6, yy + 3);
    }
    s.items.forEach(function (it, i) {
      var h = (H - padT - padB) * (it.v / mx);
      var X = padL + bw * i + bw * 0.22, Bw = bw * 0.56;
      var grd = x.createLinearGradient(0, H - padB - h, 0, H - padB);
      grd.addColorStop(0, hexA(s.color, 0.85)); grd.addColorStop(1, hexA(s.color, 0.22));
      x.fillStyle = grd;
      x.fillRect(X, H - padB - h, Math.max(2, Bw), h);
    });
    x.fillStyle = TXT; x.textAlign = 'center';
    var step = Math.ceil(n / 8);
    s.items.forEach(function (it, i) {
      if (i % step) return;
      x.fillText(String(it.name).slice(0, 6), padL + bw * i + bw / 2, H - 7);
    });
    if (s.unit) {
      var lg = document.createElement('div'); lg.className = 'chart-legend';
      lg.innerHTML = '<span class="cl-unit">單位：' + esc(s.unit) + '</span>';
      el.appendChild(lg);
    }
  }

  /* ---------------- 排行 ---------------- */
  function rank(el, s) {
    var mx = Math.max.apply(null, s.items.map(function (i) { return i.v; })) || 1;
    el.innerHTML = '<div class="rank">' + s.items.slice(0, 10).map(function (it) {
      var w = Math.max(3, it.v / mx * 100);
      return '<div class="rank-row">' +
        '<span class="rank-name" title="' + esc(it.name) + '">' + esc(it.name) + '</span>' +
        '<span class="rank-bar"><i style="width:' + w + '%;background:' + s.color + '"></i></span>' +
        '<span class="rank-val">' + C.fmt(it.v, it.d || 0) + (it.suffix ? '' : (s.unit || '')) + esc(it.suffix || '') + '</span>' +
        '</div>';
    }).join('') + '</div>';
  }

  /* ---------------- 時間軸 ---------------- */
  function timeline(el, s) {
    el.innerHTML = '<div class="tl">' + s.items.map(function (it) {
      return '<div class="tl-row' + (it.hi ? ' hi' : '') + '">' +
        '<span class="tl-dot"></span>' +
        '<span class="tl-t">' + esc(it.t) + '</span>' +
        '<span class="tl-n">' + esc(it.name) + '</span>' +
        '<span class="tl-s">' + esc(it.state) + '</span></div>';
    }).join('') + '</div>';
  }

  /* ---------------- 狀態矩陣 ---------------- */
  function matrix(el, s) {
    el.innerHTML = '<div class="mtx">' + s.items.map(function (it) {
      return '<div class="mtx-cell tone-' + (it.tone || 'ok') + '">' +
        '<div class="mtx-n">' + esc(it.name) + '</div>' +
        '<div class="mtx-v">' + esc(String(it.v)) + '</div>' +
        '<div class="mtx-s">' + esc(it.state) + '</div></div>';
    }).join('') + '</div>';
  }

  global.CityLensCharts = { render: render };
})(window);
