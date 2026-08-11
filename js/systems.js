/* ============================================================
   CityLens 城市透鏡 — systems.js
   17 個子系統的「資訊呈現架構」定義
   完全對應《城市透鏡呈現資訊.xlsx》工作表〈資訊規劃〉：
     系統狀態 / 關鍵指標(★) / 統計圖表 / 設備列表 / 設備詳情 / AI分析
   roles: V = 完整可見, P = 部分（遮罩或受限）, X = 不呈現
   ============================================================ */
(function (global) {
  'use strict';

  var V = 'V', P = 'P', X = 'X';
  function R(r, m, i) { return { R: r, M: m, I: i }; }

  /* ---- SVG icon（24x24，stroke 由 CSS 控制） ---- */
  var IC = {
    power: '<path d="M13 2 4.5 13.5H10L9.5 22 19 10h-5.5L14 2z"/>',
    lamp: '<path d="M9.5 22h5"/><path d="M12 22V9"/><path d="M12 9h4.2a3.2 3.2 0 0 0 3.2-3.2V4"/><ellipse cx="19.4" cy="3" rx="3" ry="1.6"/>',
    park: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M9.5 17V7h3.6a3 3 0 0 1 0 6H9.5"/>',
    lake: '<path d="M3 15c2-2 3.6-2 5.5 0s3.5 2 5.5 0 3.5-2 5.5 0"/><path d="M3 19.5c2-2 3.6-2 5.5 0s3.5 2 5.5 0 3.5-2 5.5 0"/><path d="M12 3.5S16 8 16 10.4a4 4 0 0 1-8 0C8 8 12 3.5 12 3.5z"/>',
    water: '<path d="M12 2.5v7"/><path d="M12 9.5c-4.4 0-7.6 3.2-7.6 7.4"/><path d="M12 9.5c4.4 0 7.6 3.2 7.6 7.4"/><path d="M8.2 12.4c-1.4 1.3-2 3-2 4.5"/><path d="M15.8 12.4c1.4 1.3 2 3 2 4.5"/><rect x="3" y="18.5" width="18" height="3" rx="1.2"/>',
    drop: '<path d="M12 2.6S18 9.4 18 13a6 6 0 0 1-12 0c0-3.6 6-10.4 6-10.4z"/><path d="M9.2 13.4a2.9 2.9 0 0 0 2.9 2.9"/>',
    traffic: '<rect x="7.5" y="2.5" width="9" height="15" rx="4.5"/><circle cx="12" cy="6.6" r="1.5"/><circle cx="12" cy="13.4" r="1.5"/><path d="M12 17.5v4"/><path d="M9 21.5h6"/>',
    bike: '<circle cx="5.6" cy="17" r="3.6"/><circle cx="18.4" cy="17" r="3.6"/><path d="M5.6 17 10 8h5"/><path d="m10 8 5 9"/><path d="M14 5h3"/>',
    bus: '<rect x="3.5" y="3.5" width="17" height="13" rx="2.5"/><path d="M3.5 10h17"/><path d="M6.5 20v-2.5"/><path d="M17.5 20v-2.5"/><circle cx="7.5" cy="13.5" r="1"/><circle cx="16.5" cy="13.5" r="1"/>',
    drone: '<circle cx="5" cy="5.5" r="2.4"/><circle cx="19" cy="5.5" r="2.4"/><circle cx="5" cy="18.5" r="2.4"/><circle cx="19" cy="18.5" r="2.4"/><rect x="8.8" y="9.3" width="6.4" height="5.4" rx="1.4"/><path d="m6.6 7.2 2.4 2.3M17.4 7.2l-2.4 2.3M6.6 16.8l2.4-2.3M17.4 16.8l-2.4-2.3"/>',
    fire: '<path d="M12 2.5s1.2 3.2-1 5.6C8.4 10.9 6 12.6 6 15.6a6 6 0 0 0 12 0c0-2.4-1.3-3.9-2.6-5.4"/><path d="M12 21a2.9 2.9 0 0 1-2.9-2.9c0-1.7 2.9-3.9 2.9-3.9s2.9 2.2 2.9 3.9A2.9 2.9 0 0 1 12 21z"/>',
    quake: '<path d="M2 12h3.4l2.3-6.6L11.4 19l2.6-9 1.8 4.6h6.2"/>',
    visitor: '<circle cx="9" cy="8" r="3.4"/><path d="M3 20.5a6 6 0 0 1 12 0"/><path d="M17.5 6.5h4"/><path d="M19.5 4.5v4"/>',
    health: '<path d="M3 12.5h3.6l1.8-4 2.8 8 2-5.4 1.4 3.4H21"/><path d="M20.4 8.4a4 4 0 0 0-6.6-1.6"/><path d="M3.6 8.4A4 4 0 0 1 10 6.8"/>',
    weather: '<circle cx="9" cy="9.5" r="3.4"/><path d="M9 3.2v1.8M9 14v1.8M2.7 9.5h1.8M13.5 9.5h1.8M4.6 5.1l1.3 1.3M12.1 12.6l1.3 1.3M4.6 13.9l1.3-1.3M12.1 6.4l1.3-1.3"/><path d="M11.5 19.5h6.8a3 3 0 0 0 .4-6 4.4 4.4 0 0 0-8.3-1.1"/>',
    toilet: '<path d="M12 2.6v18.8"/><circle cx="6.4" cy="5.4" r="1.9"/><path d="M4 15.5V9.6a2.4 2.4 0 0 1 4.8 0v5.9"/><path d="M5.4 15.5v5.4M7.4 15.5v5.4"/><circle cx="17.6" cy="5.4" r="1.9"/><path d="m14.9 15 2.7-6.6L20.3 15z"/><path d="M16.4 15v5.9M18.8 15v5.9"/>',
    elevator: '<rect x="4" y="2.6" width="16" height="18.8" rx="2.4"/><path d="M12 2.6v18.8"/><path d="m6.6 9.6 1.8-2.4 1.8 2.4"/><path d="m14 14.4 1.8 2.4 1.8-2.4"/>'
  };

  var SYSTEMS = [

  /* =========================================================
     1. 智慧能管 iPower
     ========================================================= */
  {
    id: 'ipower', name: '智慧能管', en: 'iPower', color: '#F2C36B', icon: IC.power,
    single: false, deviceNoun: '能源設備', category: '智慧建築',
    statusLabel: '能源系統狀態',
    statusDesc: '以資料更新時間、關鍵設備讀值可用性判斷正常／資料延遲／異常',
    fourState: false,
    kpis: [
      { id: 'load',    name: '即時總負載',     star: true,  unit: 'kW',  desc: '全園區目前用電需求；能源首頁第一主指標', roles: R(V, V, V), kind: '直接資訊', feasible: '待真實資料源' },
      { id: 'today',   name: '今日累積用電',   unit: 'kWh', desc: '今日 00:00 至目前累積', roles: R(V, V, P), kind: '直接資訊', feasible: '待真實資料源' },
      { id: 'reRatio', name: '再生能源供電占比', unit: '%',  desc: '太陽能發電 ÷ 即時總負載，比單看 kW 更容易理解', roles: R(V, V, P), kind: '二手資訊', feasible: '資料源就緒後可算' },
      { id: 'saveIdx', name: '節能指數',       unit: '',    desc: '相較基準期／同時段平均用電的改善幅度，0–100 指數', roles: R(V, V, X), kind: '二手資訊', feasible: '需歷史資料' },
      { id: 'co2',     name: '減碳量',         unit: 'kg',  desc: '再生能源或節電量 × 公告電力排碳係數', roles: R(V, V, X), kind: '二手資訊', feasible: '可算' },
      { id: 'soc',     name: '儲能 SOC',       unit: '%',   desc: '儲能剩餘電量與充電／放電／待機狀態', roles: R(P, V, V), kind: '直接資訊', feasible: '待真實資料源' }
    ],
    charts: [
      { id: 'load24', type: 'line', title: '24 小時負載曲線', desc: '每小時總負載，疊加近 7 日同時段平均', roles: R(P, V, P) },
      { id: 'rank',   type: 'bar',  title: '各區域／系統用電排行', desc: '依棟別、公共設施或子系統比較耗電量', roles: R(P, V, X) }
    ],
    list: { title: '能源設備列表', desc: '設備名稱、區域、類型、連線狀態、即時功率、最後更新', roles: R(X, V, V),
            columns: [{ k: 'name', l: '設備名稱', w: 2 }, { k: 'zoneName', l: '區域', w: 1 }, { k: 'coreText', l: '即時功率', w: 1 }] },
    detailCoreLabel: '即時功率',
    ai: { title: '異常耗能偵測', desc: '比較同時段基準、天氣與歷史負載，指出異常區域／設備', roles: R(X, V, P) }
  },

  /* =========================================================
     2. 智慧路燈 iStreetLight
     ========================================================= */
  {
    id: 'istreetlight', name: '智慧路燈', en: 'iStreetLight', color: '#F0D9A0', icon: IC.lamp,
    single: false, deviceNoun: '路燈桿', category: '智慧路燈',
    statusLabel: '照明系統狀態',
    statusDesc: '正常／部分離線／嚴重異常／資料同步中；離線不等於故障',
    fourState: true,
    kpis: [
      { id: 'online',  name: '在線率',   star: true, unit: '%', desc: '(總燈數 − 離線燈數) ÷ 總燈數', roles: R(V, V, V), kind: '二手資訊', feasible: '可用' },
      { id: 'counts',  name: '總燈數／在線／離線', unit: '盞', desc: '系統設備規模與當前連線概況', roles: R(P, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'output',  name: '平均照明輸出', unit: '%', desc: '在線設備主副燈亮度加權平均；100% 代表全亮，不等於越節能', roles: R(P, V, V), kind: '二手資訊', feasible: '可用' },
      { id: 'saving',  name: '估算節能率', unit: '%', desc: '1 − 平均照明輸出 ÷ 全亮基準；僅代表調光節省', roles: R(V, V, V), kind: '二手資訊', feasible: '可算' },
      { id: 'events',  name: '待處理事件', unit: '件', desc: 'NEW／PENDING／OPEN 事件總數；住戶不需看到內部工務事件', roles: R(X, V, V), kind: '直接資訊', feasible: '可用' }
    ],
    charts: [
      { id: 'uptime',  type: 'line', title: '歷史妥善率趨勢', desc: '每日在線率／妥善率', roles: R(P, V, V) },
      { id: 'drop24',  type: 'bar',  title: '24 小時斷線頻率', desc: '依小時統計設備斷線次數，找出不穩定時段', roles: R(X, V, V) },
      { id: 'topbad',  type: 'rank', title: '異常設備排行', desc: '近 30 日斷線次數最高的燈桿 Top 10', roles: R(X, V, V) }
    ],
    list: { title: '路燈設備列表', desc: '名稱、位置、在線狀態、主燈亮度、攝影機／LoRa、待處理事件', roles: R(P, V, V),
            columns: [{ k: 'name', l: '燈桿', w: 2 }, { k: 'zoneName', l: '區域', w: 1 }, { k: 'coreText', l: '主燈亮度', w: 1 }] },
    detailCoreLabel: '主燈亮度',
    ai: { title: '照明異常診斷', desc: '綜合在線狀態、亮度、斷線歷史與事件，判斷疑似通訊或燈具問題', roles: R(X, V, V) }
  },

  /* =========================================================
     3. 智慧停車 iPark
     ========================================================= */
  {
    id: 'ipark', name: '智慧停車', en: 'iPark', color: '#8FB8DE', icon: IC.park,
    single: false, deviceNoun: '停車設備', category: '智慧停車',
    statusLabel: '停車服務狀態',
    statusDesc: '正常／停車位緊張／設備異常／資料不可用',
    fourState: true,
    kpis: [
      { id: 'free',  name: '剩餘車位', star: true, unit: '位', desc: '目前可停車位數；住戶最重要', roles: R(V, V, V), kind: '直接資訊', feasible: '待串接' },
      { id: 'usage', name: '車位使用率', unit: '%', desc: '已使用車位 ÷ 總車位', roles: R(V, V, P), kind: '二手資訊', feasible: '待總車位資料' },
      { id: 'flow',  name: '進出場車流', unit: '車次', desc: '今日進場／出場車次', roles: R(P, V, P), kind: '直接資訊', feasible: '需串接' }
    ],
    charts: [
      { id: 'usage24', type: 'line', title: '24 小時車位使用率', desc: '呈現尖峰時段與可用車位變化', roles: R(V, V, P) },
      { id: 'peakin',  type: 'bar',  title: '尖峰入場時段', desc: '每小時進場車次', roles: R(P, V, P) }
    ],
    list: { title: '停車設備列表', desc: '閘門、車位感測器、辨識攝影機等設備之位置與狀態', roles: R(X, V, V),
            columns: [{ k: 'name', l: '設備名稱', w: 2 }, { k: 'typeName', l: '類型', w: 1 }, { k: 'coreText', l: '狀態', w: 1 }] },
    detailCoreLabel: '設備運作狀態',
    ai: { title: '停車壅塞預測', desc: '依時段、活動與歷史使用率預測未來 30–60 分鐘剩餘車位', roles: R(V, V, X) }
  },

  /* =========================================================
     4. 智慧湖泊 iLakeSafe
     ========================================================= */
  {
    id: 'ilakesafe', name: '智慧湖泊', en: 'iLakeSafe', color: '#5FC7D8', icon: IC.lake,
    single: false, deviceNoun: '湖泊感測器', category: '智慧湖泊',
    statusLabel: '湖泊安全狀態',
    statusDesc: '以落水雷達警報優先，其次水質異常；首頁直接顯示安全／警戒',
    fourState: true,
    kpis: [
      { id: 'safe', name: '湖泊安全狀態', star: true, unit: '', desc: '最重要的不是單一 pH，而是安全狀態', roles: R(V, V, V), kind: '二手資訊', feasible: '可規劃' },
      { id: 'ph',   name: 'pH',        unit: '',      desc: '中央公園湖泊最新酸鹼度', roles: R(V, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'nh3',  name: '氨氮 NH3-N', unit: 'mg/L', desc: '最新氨氮濃度', roles: R(V, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'temp', name: '水溫',       unit: '°C',   desc: '最新湖水溫度', roles: R(V, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'alarm', name: '安全事件數', unit: '件',  desc: '目前 ALARM 感測器／落水警報數', roles: R(P, V, V), kind: '直接資訊', feasible: '可用' }
    ],
    charts: [
      { id: 'wq',    type: 'line', title: '水質趨勢', desc: 'pH、氨氮、水溫分開呈現，避免不同單位硬疊同 Y 軸', roles: R(V, V, V) },
      { id: 'evtdist', type: 'bar', title: '安全事件時間分布', desc: '落水／雷達警報依時段統計', roles: R(X, V, V) }
    ],
    list: { title: '湖泊感測器列表', desc: '名稱、類型、狀態、位置、最後活動時間', roles: R(X, V, V),
            columns: [{ k: 'name', l: '感測器', w: 2 }, { k: 'typeName', l: '類型', w: 1 }, { k: 'coreText', l: '核心值', w: 1 }] },
    detailCoreLabel: '即時感測值／警報',
    ai: { title: '水質異常趨勢', desc: '偵測 pH／氨氮短時間突變、長期偏移或感測器疑似飄移', roles: R(X, V, V) }
  },

  /* =========================================================
     5. 智慧水舞 iWaterShow（單一設施）
     ========================================================= */
  {
    id: 'iwatershow', name: '智慧水舞', en: 'iWaterShow', color: '#4FA8D8', icon: IC.water,
    single: true, deviceNoun: '水舞池', category: '智慧水舞',
    statusLabel: '水舞系統狀態',
    statusDesc: 'READY／演出中／暫停／離線／環境不適演出',
    fourState: true,
    kpis: [
      { id: 'next',  name: '下一場演出倒數', star: true, unit: '', desc: '距下一場水舞演出的時間；住戶最有感', roles: R(V, V, P), kind: '二手資訊', feasible: '可用' },
      { id: 'today', name: '今日演出場次', unit: '場', desc: '今日排程數、已完成／待演出', roles: R(V, V, P), kind: '二手資訊', feasible: '可算' },
      { id: 'wind',  name: '環境風速', unit: 'm/s', desc: '超過安全門檻時應標示暫停風險', roles: R(V, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'level', name: '水箱水位', unit: '%',   desc: '即時水位；低水位需告警', roles: R(X, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'pump',  name: '泵浦壓力', unit: 'Bar', desc: '管理／巡檢維護重要；資料無效時應標記而非假裝正常', roles: R(X, V, V), kind: '直接資訊', feasible: '可用' }
    ],
    charts: [
      { id: 'sched', type: 'timeline', title: '演出排程時間軸', desc: '今天場次時間、目前場次與狀態', roles: R(V, V, P) },
      { id: 'windh', type: 'line',     title: '風速與演出紀錄', desc: '對照歷史風速與取消／暫停場次', roles: R(P, V, V) }
    ],
    list: { title: '水舞池設備', desc: '目前為單一水舞池，不做傳統列表，直接進入水舞池詳情', roles: R(X, V, V),
            columns: [{ k: 'name', l: '設施', w: 2 }, { k: 'zoneName', l: '區域', w: 1 }, { k: 'coreText', l: '狀態', w: 1 }] },
    detailCoreLabel: '系統狀態／泵浦壓力',
    ai: { title: '演出安全建議', desc: '結合風速、降雨與設備狀態判斷是否建議如期演出（建議性質，不取代安全控制）', roles: R(P, V, V) }
  },

  /* =========================================================
     6. 智慧澆灌 iIrrigation
     ========================================================= */
  {
    id: 'iirrigation', name: '智慧澆灌', en: 'iIrrigation', color: '#7CC98F', icon: IC.drop,
    single: false, deviceNoun: '澆灌區', category: '智慧澆灌',
    statusLabel: '澆灌系統狀態',
    statusDesc: '正常／土壤乾燥／過濕／雨天暫停／設備異常',
    fourState: true,
    kpis: [
      { id: 'moist', name: '土壤含水率', star: true, unit: '%', desc: '澆灌核心 KPI；目前僅代表中央公園單一探頭', roles: R(V, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'stemp', name: '土壤溫度', unit: '°C', desc: '', roles: R(P, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'water', name: '今日用水量', unit: 'L', desc: '首頁看今日值，趨勢頁看 7 日', roles: R(V, V, V), kind: '直接資訊', feasible: '部分可用' },
      { id: 'saving', name: '智慧節水率', unit: '%', desc: '1 − 實際用水 ÷ 傳統排程基準用水；比「保育幾棵樹」更可解釋', roles: R(V, V, X), kind: '二手資訊', feasible: '需基準資料' },
      { id: 'rain',  name: '雨天停灌狀態', unit: '', desc: '依雨量感測判斷是否應暫停澆灌', roles: R(V, V, V), kind: '二手資訊', feasible: '可規劃' }
    ],
    charts: [
      { id: 'moist24', type: 'line', title: '土壤含水率趨勢', desc: '24h 含水率與澆灌開關事件', roles: R(P, V, V) },
      { id: 'water7',  type: 'bar',  title: '每日用水趨勢', desc: '7 日公升數與平均線', roles: R(V, V, V) }
    ],
    list: { title: '澆灌設備列表', desc: '澆灌區、設備類型、狀態、最後更新', roles: R(X, V, V),
            columns: [{ k: 'name', l: '設備', w: 2 }, { k: 'typeName', l: '類型', w: 1 }, { k: 'coreText', l: '核心值', w: 1 }] },
    detailCoreLabel: '土壤含水率',
    ai: { title: '最佳澆灌建議', desc: '結合含水率、雨量、氣溫與過去用水，給出區域澆灌建議', roles: R(X, V, V) }
  },

  /* =========================================================
     7. 智慧交通 iTraffic
     ========================================================= */
  {
    id: 'itraffic', name: '智慧交通', en: 'iTraffic', color: '#E0A33E', icon: IC.traffic,
    single: false, deviceNoun: '路段', category: '智慧交通',
    statusLabel: '交通資料狀態',
    statusDesc: '資料正常／來源未連線／交通壅塞',
    fourState: false,
    kpis: [
      { id: 'level', name: '壅塞等級', star: true, unit: '', desc: '順暢／中度／重度，並顯示壅塞率', roles: R(V, V, V), kind: '二手資訊', feasible: '程式已有推導' },
      { id: 'speed', name: '平均車速', unit: 'kph', desc: '園區主要路段平均', roles: R(V, V, V), kind: '直接資訊', feasible: '待串接' },
      { id: 'jam',   name: '壅塞路段數', unit: '段', desc: '目前達中度以上的路段數量', roles: R(V, V, V), kind: '二手資訊', feasible: '待串接' }
    ],
    charts: [
      { id: 'segmap', type: 'rank', title: '即時路況（依壅塞排序）', desc: '道路依壅塞等級著色，地圖為主要呈現方式', roles: R(V, V, V) },
      { id: 'sp24',   type: 'line', title: '24 小時平均車速／壅塞率', desc: '找出尖峰時段', roles: R(P, V, V) }
    ],
    list: { title: '路段列表', desc: '路段名稱、平均速度、壅塞率、壅塞等級（本系統以「路段」而非硬套設備）', roles: R(P, V, V),
            columns: [{ k: 'name', l: '路段', w: 2 }, { k: 'levelText', l: '壅塞', w: 1 }, { k: 'coreText', l: '平均車速', w: 1 }] },
    detailCoreLabel: '目前平均車速',
    ai: { title: '壅塞預測與替代路線', desc: '依歷史與即時速率預測短期壅塞，提供管理調度建議', roles: R(V, V, P) }
  },

  /* =========================================================
     8. 智慧單車 iBike
     ========================================================= */
  {
    id: 'ibike', name: '智慧單車', en: 'iBike', color: '#66C2A5', icon: IC.bike,
    single: false, deviceNoun: '站點／車輛', category: '智慧單車',
    statusLabel: '單車服務狀態',
    statusDesc: '正常／可借車不足／可還車位不足／設備異常',
    fourState: true,
    kpis: [
      { id: 'avail', name: '可借車輛數', star: true, unit: '台', desc: '目前 available 車輛數', roles: R(V, V, V), kind: '二手資訊', feasible: 'Demo 可算' },
      { id: 'scale', name: '站點數／車輛總數', unit: '', desc: '服務規模', roles: R(V, V, V), kind: '直接資訊', feasible: 'Demo 可用' },
      { id: 'ok',    name: '可用站點率', unit: '%', desc: '至少 1 台可借且至少 1 格可還的站點比例', roles: R(V, V, V), kind: '二手資訊', feasible: 'Demo 可算' },
      { id: 'lowbat', name: '低電量車輛數', unit: '台', desc: '電量低於維運門檻的車輛數', roles: R(X, V, V), kind: '二手資訊', feasible: 'Demo 可算' }
    ],
    charts: [
      { id: 'supply', type: 'bar',  title: '站點供需', desc: '各站可借車與剩餘容量', roles: R(V, V, V) },
      { id: 'rank',   type: 'rank', title: '站點使用排行', desc: '借還次數／周轉率 Top 站點', roles: R(P, V, V) }
    ],
    list: { title: '站點／車輛列表', desc: '站名、分區、容量、可借、可還、狀態、最後回報', roles: R(V, V, V),
            columns: [{ k: 'name', l: '名稱', w: 2 }, { k: 'typeName', l: '類型', w: 1 }, { k: 'coreText', l: '核心值', w: 1 }] },
    detailCoreLabel: '站點可借車數／車輛電量',
    ai: { title: '車輛調度建議', desc: '預測即將缺車／滿站的站點，建議巡檢員搬運調度', roles: R(X, V, V) }
  },

  /* =========================================================
     9. 智慧公車 iBus
     ========================================================= */
  {
    id: 'ibus', name: '智慧公車', en: 'iBus', color: '#9C8CD8', icon: IC.bus,
    single: false, deviceNoun: '車輛／站牌', category: '智慧公車',
    statusLabel: '接駁服務狀態',
    statusDesc: '規劃中／試營運／正常營運／服務中斷',
    fourState: true,
    kpis: [
      { id: 'eta',   name: '下一班抵達時間', star: true, unit: '', desc: '住戶端最重要；依車輛位置與路線推算', roles: R(V, V, P), kind: '二手資訊', feasible: '需即時 GPS' },
      { id: 'buses', name: '營運中車輛數', unit: '台', desc: '目前可服務／行駛中的車輛數', roles: R(V, V, V), kind: '二手資訊', feasible: 'Demo 可算' },
      { id: 'head',  name: '平均班距', unit: '分', desc: '', roles: R(V, V, P), kind: '直接資訊', feasible: 'Demo 可用' },
      { id: 'load',  name: '即時載客率', unit: '%', desc: '車上人數 ÷ 容量', roles: R(P, V, V), kind: '二手資訊', feasible: 'Demo 可算' }
    ],
    charts: [
      { id: 'route',  type: 'timeline', title: '路線與班次時間軸', desc: '路線、站牌、車輛位置與行進方向', roles: R(V, V, V) },
      { id: 'boardh', type: 'bar', title: '各時段載客量', desc: '每小時乘客數', roles: R(P, V, V) }
    ],
    list: { title: '車輛／站牌列表', desc: '車輛狀態、位置、速度、載客；站牌與候車亭設備狀態', roles: R(P, V, V),
            columns: [{ k: 'name', l: '名稱', w: 2 }, { k: 'typeName', l: '類型', w: 1 }, { k: 'coreText', l: '核心值', w: 1 }] },
    detailCoreLabel: '車輛 ETA／載客率',
    ai: { title: '班次優化建議', desc: '依站點候車、載客量與時段調整班距', roles: R(X, V, P) }
  },

  /* =========================================================
     10. 智慧無人機 iDrone
     ========================================================= */
  {
    id: 'idrone', name: '智慧無人機', en: 'iDrone', color: '#C0CBD8', icon: IC.drone,
    single: false, deviceNoun: '無人機／機庫', category: '智慧無人機',
    statusLabel: '無人機服務狀態',
    statusDesc: '可用／任務執行中／機庫異常／通訊異常／模擬中',
    fourState: true,
    kpis: [
      { id: 'ready',  name: '可執勤無人機數', star: true, unit: '架', desc: '在線、電量達最低起飛門檻、無維修狀態', roles: R(X, V, V), kind: '二手資訊', feasible: 'Demo 可算' },
      { id: 'mission', name: '執行中任務數', unit: '項', desc: '目前 in_progress 任務數', roles: R(X, V, V), kind: '二手資訊', feasible: 'Demo 可算' },
      { id: 'batt',   name: '平均電量／低電量機數', unit: '%', desc: '維運與任務安全 KPI', roles: R(X, V, V), kind: '二手資訊', feasible: 'Demo 可算' },
      { id: 'alerts', name: '待確認告警', unit: '件', desc: '未 acknowledged 的 warning／critical 數', roles: R(X, V, V), kind: '二手資訊', feasible: 'Demo 可算' }
    ],
    charts: [
      { id: 'mmap',  type: 'timeline', title: '任務進度', desc: '機庫、無人機位置、航線、目前航點', roles: R(X, V, V) },
      { id: 'trend', type: 'line', title: '任務完成率／告警趨勢', desc: '每日任務完成率與告警數', roles: R(X, V, V) }
    ],
    list: { title: '無人機與機庫列表', desc: '設備狀態、電量、任務、機庫連線／充電／溫度', roles: R(X, V, V),
            columns: [{ k: 'name', l: '名稱', w: 2 }, { k: 'typeName', l: '類型', w: 1 }, { k: 'coreText', l: '核心值', w: 1 }] },
    detailCoreLabel: '無人機電量',
    ai: { title: '任務風險提示', desc: '依電量、天氣、航線高度與圍欄狀態預判是否適合執行', roles: R(X, V, V) }
  },

  /* =========================================================
     11. 智慧消防 iFireSave
     ========================================================= */
  {
    id: 'ifiresave', name: '智慧消防', en: 'iFireSave', color: '#D8574B', icon: IC.fire,
    single: false, deviceNoun: '消防點位', category: '智慧消防',
    statusLabel: '消防安全狀態',
    statusDesc: '正常／警報中／資料延遲／尚未建置；警報優先級最高',
    fourState: false,
    kpis: [
      { id: 'alarm', name: '目前消防警報數', star: true, unit: '件', desc: '全區目前 is_alert=1 點位數；首頁最重要', roles: R(V, V, V), kind: '二手資訊', feasible: '可用' },
      { id: 'points', name: '監控點位總數／正常點位', unit: '個', desc: '監控規模與健康概況', roles: R(P, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'stale', name: '待更新點位', unit: '個', desc: '超過 1800 秒未更新之點位數', roles: R(X, V, V), kind: '二手資訊', feasible: '可用' },
      { id: 'zones', name: '有警報區域數', unit: '區', desc: '6 區中目前存在警報的區域數', roles: R(V, V, V), kind: '二手資訊', feasible: '可算' }
    ],
    charts: [
      { id: 'zmatrix', type: 'matrix', title: '區域消防狀態總覽', desc: '各區域正常／警報／未建置與點位數', roles: R(P, V, V) },
      { id: 'evt30',   type: 'bar',   title: '消防事件趨勢', desc: '30 日警報觸發與恢復次數', roles: R(X, V, V) }
    ],
    list: { title: '消防點位列表', desc: '棟別、樓層、單元、戶號、類型、警報狀態、最後更新（住戶不應看到全區住戶點位）', roles: R(X, V, V),
            columns: [{ k: 'name', l: '點位', w: 2 }, { k: 'locText', l: '位置', w: 1 }, { k: 'coreText', l: '狀態', w: 1 }] },
    detailCoreLabel: '警報狀態',
    ai: { title: '事件脈絡摘要', desc: '將同一區域短時間內多點警報與恢復事件串成單一事件摘要', roles: R(X, V, V) }
  },

  /* =========================================================
     12. 智慧地震 iEarthquakeSave（單一設備）
     ========================================================= */
  {
    id: 'iearthquakesave', name: '智慧地震', en: 'iEarthquakeSave', color: '#E07A5F', icon: IC.quake,
    single: true, deviceNoun: '地震儀', category: '智慧地震',
    statusLabel: '地震預警狀態',
    statusDesc: 'NORMAL／WARNING／ALERT／設備離線',
    fourState: false,
    kpis: [
      { id: 'intensity', name: '預估震度', star: true, unit: '級', desc: 'CWA 震度級 0–7；事件發生時最大字呈現', roles: R(V, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'swave', name: 'S 波倒數', unit: '秒', desc: '預估 S 波抵達秒數；≤10 秒進入強提醒', roles: R(V, V, V), kind: '二手資訊', feasible: '可用' },
      { id: 'health', name: '系統延遲／心跳', unit: '', desc: '預警資料延遲秒數與設備在線狀態', roles: R(X, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'latest', name: '最新地震資訊', unit: '', desc: '時間、規模、深度、最大震度、位置', roles: R(V, V, V), kind: '直接資訊', feasible: '可用' }
    ],
    charts: [
      { id: 'recent', type: 'timeline', title: '近期地震紀錄', desc: '最近事件依時間、規模、震度呈現', roles: R(V, V, V) },
      { id: 'dist30', type: 'bar', title: '震度事件分布', desc: '30 日各震度級事件次數', roles: R(P, V, V) }
    ],
    list: { title: '地震儀列表', desc: '目前單台，顯示裝置 ID、在線、最後心跳', roles: R(X, V, V),
            columns: [{ k: 'name', l: '設備', w: 2 }, { k: 'zoneName', l: '區域', w: 1 }, { k: 'coreText', l: '心跳', w: 1 }] },
    detailCoreLabel: '最後心跳／在線狀態',
    ai: { title: '事件影響摘要', desc: '依預估震度與園區設備狀態整理「可能受影響區域／需巡檢項目」（不取代官方地震資訊）', roles: R(P, V, V) }
  },

  /* =========================================================
     13. 智慧訪客 iVisitor
     ========================================================= */
  {
    id: 'ivisitor', name: '智慧訪客', en: 'iVisitor', color: '#D9A5C4', icon: IC.visitor,
    single: false, deviceNoun: '社區哨點', category: '智慧訪客',
    statusLabel: '訪客服務狀態',
    statusDesc: '正常／資料延遲／通行量警示／上游連線異常',
    fourState: false,
    kpis: [
      { id: 'today', name: '今日預約訪客', star: true, unit: '人次', desc: '全區今日預約人次；住戶建議只顯示自己的預約', roles: R(P, V, P), kind: '直接資訊', feasible: '可用' },
      { id: 'arrived', name: '已使用訪客卡', unit: '張', desc: '原標籤「已抵達」，計數 basis 為 unique_visitor_card，避免誤導', roles: R(P, V, P), kind: '直接資訊', feasible: '可用' },
      { id: 'waiting', name: '等待中組數', unit: '組', desc: '目前尚待接待／入場的預約組數', roles: R(P, V, V), kind: '二手資訊', feasible: '可算' },
      { id: 'warn', name: '通行量警示區域', unit: '區', desc: '達上游門檻之社區數；無資料與 0 必須分得出來', roles: R(X, V, V), kind: '直接資訊', feasible: '部分可用' }
    ],
    charts: [
      { id: 'slots', type: 'bar', title: '今日訪客時段分布', desc: '各時段預約人數／已抵達人數', roles: R(P, V, P) },
      { id: 'bycomm', type: 'rank', title: '各社區訪客量', desc: '社區預約與抵達比較', roles: R(X, V, V) }
    ],
    list: { title: '社區／哨點列表', desc: '社區預約、等待、抵達、狀態；實體哨點設備待資料源後再加入', roles: R(X, V, V),
            columns: [{ k: 'name', l: '哨點', w: 2 }, { k: 'zoneName', l: '社區', w: 1 }, { k: 'coreText', l: '等待組數', w: 1 }] },
    detailCoreLabel: '社區等待中組數',
    ai: { title: '尖峰接待預測', desc: '依預約時段與抵達進度預測未來 30–60 分鐘接待量', roles: R(X, V, P) }
  },

  /* =========================================================
     14. 健康環境 iHealth
     ========================================================= */
  {
    id: 'ihealth', name: '健康環境', en: 'iHealth', color: '#8ED2C0', icon: IC.health,
    single: false, deviceNoun: '環境感測來源', category: '健康環境',
    statusLabel: '環境健康狀態',
    statusDesc: '良好／注意／不佳／資料不足，由可用環境感測值綜合判定',
    fourState: true,
    kpis: [
      { id: 'index', name: '環境舒適健康指數', star: true, unit: '分', desc: '將 PM2.5、溫濕度、噪音／異味標準化為 0–100，需可解釋', roles: R(V, V, V), kind: '二手資訊', feasible: '需定義公式' },
      { id: 'pm25', name: 'PM2.5', unit: 'µg/m³', desc: '', roles: R(V, V, V), kind: '直接資訊', feasible: '可由 iWeather' },
      { id: 'th',   name: '溫濕度／體感', unit: '', desc: '環境舒適度基礎', roles: R(V, V, V), kind: '直接＋二手', feasible: '可由 iWeather' },
      { id: 'nh3',  name: '異味／氨氣', unit: 'ppm', desc: '公廁電子鼻等環境感測', roles: R(P, V, V), kind: '直接資訊', feasible: '可由 iToilet' }
    ],
    charts: [
      { id: 'trend24', type: 'line', title: '24 小時健康環境趨勢', desc: 'PM2.5、溫濕度、異味分指標切換，不同單位不強疊', roles: R(V, V, V) },
      { id: 'zoneq',   type: 'matrix', title: '區域環境品質', desc: '各區域用健康指數分級著色', roles: R(V, V, V) }
    ],
    list: { title: '環境感測來源列表', desc: '來源系統、名稱、值、單位、區域、最後更新', roles: R(X, V, V),
            columns: [{ k: 'name', l: '感測來源', w: 2 }, { k: 'zoneName', l: '區域', w: 1 }, { k: 'coreText', l: '核心值', w: 1 }] },
    detailCoreLabel: '主要環境值',
    ai: { title: '環境異常原因摘要', desc: '將高溫、高濕、PM2.5、異味與天氣交叉分析，提出可能原因與影響區域', roles: R(P, V, V) }
  },

  /* =========================================================
     15. 城市氣象站 iWeather（單一站）
     ========================================================= */
  {
    id: 'iweather', name: '城市氣象站', en: 'iWeather', color: '#8FD3F4', icon: IC.weather,
    single: true, deviceNoun: '氣象感測器', category: '城市氣象站',
    statusLabel: '氣象資料狀態',
    statusDesc: '正常／部分感測器離線／資料延遲',
    fourState: false,
    kpis: [
      { id: 'feel', name: '目前天氣體感', star: true, unit: '', desc: '溫度＋體感＋降雨的摘要，住戶最容易理解', roles: R(V, V, V), kind: '二手資訊', feasible: '可用' },
      { id: 'pm25', name: 'PM2.5', unit: 'µg/m³', desc: '數值與健康分級', roles: R(V, V, V), kind: '直接＋二手', feasible: '可用' },
      { id: 'wind', name: '風力風向', unit: '', desc: '對水舞、無人機與戶外活動有跨系統價值', roles: R(V, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'uvi',  name: '紫外線 UVI', unit: '', desc: '數值＋曝曬建議', roles: R(V, V, P), kind: '直接＋二手', feasible: '可用' },
      { id: 'life', name: '綜合生活建議', unit: '', desc: '晾曬／穿衣／運動建議，需統一前後端公式', roles: R(V, V, X), kind: '二手資訊', feasible: '可用但需整理' }
    ],
    charts: [
      { id: 'w24', type: 'line', title: '24 小時氣象趨勢', desc: '溫度、濕度、降雨、PM2.5 可切換', roles: R(V, V, V) },
      { id: 'f7',  type: 'bar',  title: '未來 7 天預報', desc: '每日高低溫與降雨機率', roles: R(V, V, P) }
    ],
    list: { title: '氣象感測器列表', desc: 'ID、顯示名、feature、值、單位、記錄時間、連線狀態', roles: R(X, V, V),
            columns: [{ k: 'name', l: '感測器', w: 2 }, { k: 'feature', l: 'feature', w: 1 }, { k: 'coreText', l: '最新值', w: 1 }] },
    detailCoreLabel: '最新感測值',
    ai: { title: '城市生活影響摘要', desc: '將天氣轉成「戶外活動、水舞、澆灌、無人機」等跨系統影響提示', roles: R(V, V, V) }
  },

  /* =========================================================
     16. 智慧公廁 iToilet
     ========================================================= */
  {
    id: 'itoilet', name: '智慧公廁', en: 'iToilet', color: '#B8C6D9', icon: IC.toilet,
    single: false, deviceNoun: '公廁設施', category: '智慧廁所',
    statusLabel: '公廁服務狀態',
    statusDesc: '正常／人流繁忙／環境異常／SOS／資料異常',
    fourState: true,
    kpis: [
      { id: 'free', name: '目前可用廁間比例', star: true, unit: '%', desc: '空閒隔間 ÷ 已建置隔間，比累計人流更適合作即時核心', roles: R(V, V, V), kind: '二手資訊', feasible: '可算' },
      { id: 'flow', name: '今日人流', unit: '人次', desc: '需確認計數區間；現有為 zone-scoped', roles: R(P, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'abn',  name: '異常區域數', unit: '區', desc: '有 SOS／環境異常的區域數，不是故障設備數', roles: R(P, V, V), kind: '二手資訊', feasible: '可用' },
      { id: 'env',  name: '環境舒適度', unit: '', desc: '依氨氣／VOC、溫濕度分級為良好／注意／需處理', roles: R(V, V, V), kind: '二手資訊', feasible: '需門檻' }
    ],
    charts: [
      { id: 'flow24', type: 'line', title: '人流趨勢', desc: '依小時顯示使用量，找出清潔尖峰', roles: R(P, V, V) },
      { id: 'occ',    type: 'matrix', title: '廁間占用熱度', desc: '各區隔間即時占用率與長時間占用', roles: R(P, V, V) }
    ],
    list: { title: '公廁區域／設施列表', desc: '隔間、洗手台、環境感測器的狀態與區域（位置為 SVG 平面圖，不是 GPS）', roles: R(P, V, V),
            columns: [{ k: 'name', l: '設施', w: 2 }, { k: 'zoneName', l: '區域', w: 1 }, { k: 'coreText', l: '狀態', w: 1 }] },
    detailCoreLabel: '設施狀態／核心感測值',
    ai: { title: '清潔與補充建議', desc: '依人流、環境感測與耗材資料預測何時需清潔／補充', roles: R(X, V, V) }
  },

  /* =========================================================
     17. 智慧電梯 iElevator
     ========================================================= */
  {
    id: 'ielevator', name: '智慧電梯', en: 'iElevator', color: '#A8B4C8', icon: IC.elevator,
    single: false, deviceNoun: '電梯', category: '智慧建築',
    statusLabel: '電梯系統狀態',
    statusDesc: '正常／部分異常／離線／大量異常',
    fourState: true,
    kpis: [
      { id: 'health', name: '電梯妥善率', star: true, unit: '%', desc: '正常運作台數 ÷ 總台數；城市層最適合的核心 KPI', roles: R(V, V, V), kind: '二手資訊', feasible: '可算' },
      { id: 'bad',    name: '異常／離線台數', unit: '台', desc: '快速判斷需處理規模', roles: R(P, V, V), kind: '直接資訊', feasible: '可用' },
      { id: 'up30',   name: '平均 30 日妥善率', unit: '%', desc: '所有設備 uptime_30days 平均', roles: R(P, V, V), kind: '二手資訊', feasible: '可算' },
      { id: 'due',    name: '近期需保養設備數', unit: '台', desc: '依距上次保養日或運行次數門檻判斷', roles: R(X, V, V), kind: '二手資訊', feasible: '需定義保養週期' }
    ],
    charts: [
      { id: 'byzone', type: 'matrix', title: '各區域電梯健康度', desc: '棟別／區域正常、異常、離線比較', roles: R(P, V, V) },
      { id: 'worst',  type: 'rank',   title: '30 日妥善率排行', desc: '最低妥善率設備 Top 10', roles: R(X, V, V) }
    ],
    list: { title: '電梯設備列表', desc: '名稱、區域、狀態、30 日妥善率、最近保養、最後心跳', roles: R(P, V, V),
            columns: [{ k: 'name', l: '電梯', w: 2 }, { k: 'zoneName', l: '區域', w: 1 }, { k: 'coreText', l: '30 日妥善率', w: 1 }] },
    detailCoreLabel: '設備狀態',
    ai: { title: '預防性保養排序', desc: '依妥善率、運行次數、門循環、心跳與異常頻率排序優先巡檢設備', roles: R(X, V, V) }
  }

  ];

  var byId = {};
  SYSTEMS.forEach(function (s) { byId[s.id] = s; });

  global.CL = global.CL || {};
  global.CL.SYSTEMS = SYSTEMS;
  global.CL.system = function (id) { return byId[id]; };
})(window);
