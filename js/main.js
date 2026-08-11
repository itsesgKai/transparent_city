/* ============================================================
   CityLens 城市透鏡 — main.js
   three.js 以非阻塞方式載入（多來源備援＋逾時），避免頁面卡在 loading
   ============================================================ */
(function (global) {
  'use strict';

  var THREE_SOURCES = [
    'vendor/three.min.js',                                                  // 若已離線放置，優先使用
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    'https://unpkg.com/three@0.128.0/build/three.min.js',
    'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js'
  ];

  function msg(t) {
    var e = document.getElementById('ld-msg');
    if (e) e.textContent = t;
  }
  var failed = false;
  function fail(html) {
    failed = true;
    var l = document.getElementById('loading');
    if (l) l.innerHTML = '<div class="err">' + html + '</div>';
  }

  /* 未捕捉的錯誤：file:// 下訊息會被瀏覽器遮成 "Script error."，
     所以只在還沒有更明確的訊息時才顯示它 */
  global.addEventListener('error', function (e) {
    if (global.__clBooted || failed) return;
    fail('啟動時發生錯誤：<br><b>' + (e.message || e.type) + '</b>' +
         (e.filename ? '<br><small>' + e.filename.split('/').pop() + ' : ' + e.lineno + '</small>' : ''));
  });

  /* 依序嘗試載入 three.js（每個來源最多等 8 秒） */
  function loadThree(i, done) {
    if (global.THREE) return done(true);
    if (i >= THREE_SOURCES.length) return done(false);
    var src = THREE_SOURCES[i];
    if (i > 0) msg('正在載入 3D 函式庫…（來源 ' + i + '/' + (THREE_SOURCES.length - 1) + '）');
    var s = document.createElement('script');
    var settled = false;
    var timer = setTimeout(function () { finish(false); }, 8000);
    function finish(ok) {
      if (settled) return; settled = true;
      clearTimeout(timer);
      if (ok && global.THREE) done(true);
      else { try { s.remove(); } catch (e) {} loadThree(i + 1, done); }
    }
    s.onload = function () { finish(true); };
    s.onerror = function () { finish(false); };
    s.src = src;
    document.head.appendChild(s);
  }

  function boot() {
    loadThree(0, function (ok) {
      if (!ok) {
        fail('無法載入 3D 函式庫 three.js。<br>' +
             '<small>此頁需要網路連線；若在離線環境，請將 three.js r128 的 three.min.js<br>' +
             '放到 <b>citylens/vendor/three.min.js</b> 後重新整理。</small>');
        return;
      }
      /* 先確認每個模組檔都成功載入 */
      var need = [['CL', '核心工具 core.js'], ['CityLensCharts', '圖表 charts.js'],
                  ['CityLensScene', '3D 場景 scene.js'], ['CityLensUI', '介面 ui.js']];
      for (var n = 0; n < need.length; n++) {
        if (!global[need[n][0]]) {
          fail('模組載入失敗：<b>' + need[n][1] + '</b><br>' +
               '<small>該檔案在載入時就發生錯誤，請按 F12 看主控台第一個紅字。</small>');
          return;
        }
      }

      /* 分段執行，失敗時能指出是哪一步 */
      var steps = [
        ['產生模擬資料', function () { global.CL.buildAll(); }],
        ['建立 3D 場景', function () { global.CityLensScene.init(document.getElementById('stage')); }],
        ['建立操作介面', function () { global.CityLensUI.init(); }]
      ];
      for (var i = 0; i < steps.length; i++) {
        msg(steps[i][0] + '…');
        try {
          steps[i][1]();
        } catch (err) {
          if (global.console) console.error('[CityLens] ' + steps[i][0] + ' 失敗', err);
          fail('「' + steps[i][0] + '」時發生錯誤：<br><b>' +
               ((err && err.message) ? err.message : String(err)) + '</b>' +
               '<br><br><small style="opacity:.75;text-align:left;display:block;white-space:pre-wrap;line-height:1.6">' +
               String((err && err.stack) || '').split('\n').slice(0, 6).join('\n')
                 .replace(/[<>&]/g, '') + '</small>');
          return;
        }
      }
      global.__clBooted = true;
      setInterval(function () { global.CityLensUI.live(); }, 1000);
      setTimeout(function () {
        var l = document.getElementById('loading');
        if (!l) return;
        l.classList.add('gone');
        setTimeout(function () { if (l.parentNode) l.remove(); }, 600);
      }, 400);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
