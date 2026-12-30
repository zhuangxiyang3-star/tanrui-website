/**
 * 坦锐供应链（Tanrui SCM）全球海运船期简洁查询前端引擎
 * ======================================================
 * 支持两种模式无缝运行：
 * 1. Live Python Backend 模式（server.py 提供的 /api/schedules, /api/upload-excel, /api/ai-ingest-text 等）
 * 2. Pure Static Fallback 模式（自动读取 data/ports-index.json 与 data/schedules-snapshot.json）
 */
(function () {
  "use strict";

  const SESSION_ASSESS_KEY = "tanrui_last_assessment_v1";
  const STORAGE_LANG_KEY = "tanrui_lang";

  const cfg = window.TANRUI_CONFIG || {};

  const SEA_HUB_GROUPS = [
    {
      id: "sea_all",
      zh: "东南亚汇总",
      en: "All Southeast Asia",
      ports: [
        { code: "SEAALL", zh: "东南亚全部口岸 (越/柬/泰/马)", en: "All Southeast Asia (VN/KH/TH/MY)", country_zh: "东南亚", country_en: "Southeast Asia", region: "越/柬/泰/马" }
      ]
    },
    {
      id: "vn",
      zh: "越南 (Vietnam)",
      en: "Vietnam",
      ports: [
        { code: "VNSGN", zh: "胡志明港(越)", en: "Ho Chi Minh / Cat Lai", country_zh: "越南", country_en: "Vietnam", region: "东南亚" },
        { code: "VNHPH", zh: "海防港(越)", en: "Hai Phong", country_zh: "越南", country_en: "Vietnam", region: "东南亚" },
        { code: "VNDAD", zh: "岘港(越)", en: "Da Nang", country_zh: "越南", country_en: "Vietnam", region: "东南亚" }
      ]
    },
    {
      id: "kh",
      zh: "柬埔寨 (Cambodia)",
      en: "Cambodia",
      ports: [
        { code: "KHKOS", zh: "西哈努克港(柬)", en: "Sihanoukville", country_zh: "柬埔寨", country_en: "Cambodia", region: "东南亚" },
        { code: "KHPNH", zh: "金边港(柬)", en: "Phnom Penh", country_zh: "柬埔寨", country_en: "Cambodia", region: "东南亚" }
      ]
    },
    {
      id: "th",
      zh: "泰国 (Thailand)",
      en: "Thailand",
      ports: [
        { code: "THLCH", zh: "林查班港(泰)", en: "Laem Chabang", country_zh: "泰国", country_en: "Thailand", region: "东南亚" },
        { code: "THBKK", zh: "曼谷港(泰)", en: "Bangkok Port", country_zh: "泰国", country_en: "Thailand", region: "东南亚" }
      ]
    },
    {
      id: "my",
      zh: "马来西亚 (Malaysia)",
      en: "Malaysia",
      ports: [
        { code: "MYPKG", zh: "巴生港(马)", en: "Port Klang", country_zh: "马来西亚", country_en: "Malaysia", region: "东南亚" },
        { code: "MYTPP", zh: "丹戎帕拉帕斯港(马)", en: "Tanjung Pelepas", country_zh: "马来西亚", country_en: "Malaysia", region: "东南亚" },
        { code: "MYPEN", zh: "槟城港(马)", en: "Penang", country_zh: "马来西亚", country_en: "Malaysia", region: "东南亚" }
      ]
    }
  ];

  const SEA_HUBS = SEA_HUB_GROUPS.reduce((acc, g) => acc.concat(g.ports), []);

  const COASTAL_HUBS = [
    { code: "CNALL", zh: "中国全沿海 (12港)", en: "All China Coastal (12)", country_zh: "中国", country_en: "China", region: "East Asia" },
    { code: "CNDLC", zh: "大连", en: "Dalian", country_zh: "中国", country_en: "China", region: "North China" },
    { code: "CNTXG", zh: "天津", en: "Tianjin", country_zh: "中国", country_en: "China", region: "North China" },
    { code: "CNTAO", zh: "青岛", en: "Qingdao", country_zh: "中国", country_en: "China", region: "North China" },
    { code: "CNLYG", zh: "连云港", en: "Lianyungang", country_zh: "中国", country_en: "China", region: "East China" },
    { code: "CNSHA", zh: "上海", en: "Shanghai", country_zh: "中国", country_en: "China", region: "East China" },
    { code: "CNNGB", zh: "宁波", en: "Ningbo", country_zh: "中国", country_en: "China", region: "East China" },
    { code: "CNFOC", zh: "福州", en: "Fuzhou", country_zh: "中国", country_en: "China", region: "South China" },
    { code: "CNXMN", zh: "厦门", en: "Xiamen", country_zh: "中国", country_en: "China", region: "South China" },
    { code: "CNSZX", zh: "深圳(盐田/蛇口)", en: "Shenzhen", country_zh: "中国", country_en: "China", region: "South China" },
    { code: "CNGZN", zh: "广州(南沙)", en: "Guangzhou", country_zh: "中国", country_en: "China", region: "South China" },
    { code: "CNQZH", zh: "钦州", en: "Qinzhou", country_zh: "中国", country_en: "China", region: "South China" },
    { code: "HKHKG", zh: "香港", en: "Hong Kong", country_zh: "中国香港", country_en: "Hong Kong", region: "South China" }
  ];

  const US_DEST_REGIONS = [
    {
      id: "us_west",
      zh: "美西 (5 港)",
      en: "U.S. West Coast (5 Ports)",
      ports: [
        { code: "USLAX", zh: "洛杉矶港", en: "Los Angeles" },
        { code: "USLGB", zh: "长滩港", en: "Long Beach" },
        { code: "USOAK", zh: "奥克兰港", en: "Oakland" },
        { code: "USSEA", zh: "西雅图港", en: "Seattle" },
        { code: "USTIW", zh: "塔科马港", en: "Tacoma" }
      ]
    },
    {
      id: "us_midwest",
      zh: "美中内陆 IPI (10 点)",
      en: "U.S. Midwest IPI Rail/Truck (10 Hubs)",
      ports: [
        { code: "USCHI", zh: "芝加哥", en: "Chicago" },
        { code: "USDFW", zh: "达拉斯/沃斯堡", en: "Dallas / Fort Worth" },
        { code: "USATL", zh: "亚特兰大", en: "Atlanta" },
        { code: "USMEM", zh: "孟菲斯", en: "Memphis" },
        { code: "USMKC", zh: "堪萨斯城", en: "Kansas City" },
        { code: "USCMH", zh: "哥伦布", en: "Columbus" },
        { code: "USDTT", zh: "底特律", en: "Detroit" },
        { code: "USMSP", zh: "明尼阿波利斯", en: "Minneapolis" },
        { code: "USIND", zh: "印第安纳波利斯", en: "Indianapolis" },
        { code: "USSTL", zh: "圣路易斯", en: "St. Louis" }
      ]
    },
    {
      id: "us_east",
      zh: "美东及美湾 (9 港)",
      en: "U.S. East & Gulf Coast (9 Ports)",
      ports: [
        { code: "USNYC", zh: "纽约/新泽西港", en: "New York / New Jersey" },
        { code: "USSAV", zh: "萨凡纳港", en: "Savannah" },
        { code: "USORF", zh: "诺福克港", en: "Norfolk" },
        { code: "USCHS", zh: "查尔斯顿港", en: "Charleston" },
        { code: "USBAL", zh: "巴尔的摩港", en: "Baltimore" },
        { code: "USMIA", zh: "迈阿密港", en: "Miami" },
        { code: "USPEF", zh: "埃弗格雷斯港", en: "Port Everglades" },
        { code: "USJAX", zh: "杰克逊维尔港", en: "Jacksonville" },
        { code: "USHOU", zh: "休斯顿港", en: "Houston" }
      ]
    }
  ];

  const GLOBAL_DEST_REGIONS = US_DEST_REGIONS.concat([
    {
      id: "canada",
      zh: "加拿大",
      en: "Canada",
      ports: [{ code: "CAVAN", zh: "温哥华", en: "Vancouver" }]
    },
    {
      id: "europe",
      zh: "欧洲基本港 (7 港)",
      en: "Europe Base Ports (7 Ports)",
      ports: [
        { code: "NLRTM", zh: "鹿特丹", en: "Rotterdam" },
        { code: "DEHAM", zh: "汉堡", en: "Hamburg" },
        { code: "BEANR", zh: "安特卫普-布鲁日", en: "Antwerp-Bruges" },
        { code: "GBFXT", zh: "费利克斯托", en: "Felixstowe" },
        { code: "FRLEH", zh: "勒阿弗尔", en: "Le Havre" },
        { code: "GBSOU", zh: "南安普顿", en: "Southampton" },
        { code: "DEBRV", zh: "不来梅哈芬", en: "Bremerhaven" }
      ]
    },
    {
      id: "sea_vn",
      zh: "东南亚 · 越南 (5 港)",
      en: "Southeast Asia · Vietnam (5 Ports)",
      ports: [
        { code: "VNHPH", zh: "海防港 (Haiphong)", en: "Haiphong" },
        { code: "VNSGN", zh: "胡志明港 (Cat Lai)", en: "Ho Chi Minh / Cat Lai" },
        { code: "VNCMT", zh: "盖梅港 (Cai Mep / Vung Tau)", en: "Cai Mep / Vung Tau" },
        { code: "VNDAD", zh: "岘港 (Da Nang)", en: "Da Nang" },
        { code: "VNUIH", zh: "归仁港 (Qui Nhon)", en: "Qui Nhon" }
      ]
    },
    {
      id: "sea_th",
      zh: "东南亚 · 泰国 (3 港)",
      en: "Southeast Asia · Thailand (3 Ports)",
      ports: [
        { code: "THLCH", zh: "林查班港 (Laem Chabang)", en: "Laem Chabang" },
        { code: "THBKK", zh: "曼谷港 (Bangkok)", en: "Bangkok" },
        { code: "THSGZ", zh: "宋卡港 (Songkhla)", en: "Songkhla" }
      ]
    },
    {
      id: "sea_my",
      zh: "东南亚 · 马来西亚 (5 港)",
      en: "Southeast Asia · Malaysia (5 Ports)",
      ports: [
        { code: "MYPKG", zh: "巴生港 (Port Klang)", en: "Port Klang" },
        { code: "MYTPP", zh: "丹戎帕拉帕斯港 (Tanjung Pelepas)", en: "Tanjung Pelepas" },
        { code: "MYPEN", zh: "槟城港 (Penang)", en: "Penang" },
        { code: "MYPGU", zh: "柔佛港 (Johor / Pasir Gudang)", en: "Johor / Pasir Gudang" },
        { code: "MYBTU", zh: "民都鲁港 (Bintulu)", en: "Bintulu" }
      ]
    },
    {
      id: "sea_sg",
      zh: "东南亚 · 新加坡 (1 港)",
      en: "Southeast Asia · Singapore (1 Port)",
      ports: [
        { code: "SGSIN", zh: "新加坡港 (Singapore)", en: "Singapore" }
      ]
    },
    {
      id: "sea_id",
      zh: "东南亚 · 印度尼西亚 (5 港)",
      en: "Southeast Asia · Indonesia (5 Ports)",
      ports: [
        { code: "IDJKT", zh: "雅加达港 (Tanjung Priok)", en: "Jakarta / Tanjung Priok" },
        { code: "IDSUB", zh: "泗水港 (Surabaya / Tanjung Perak)", en: "Surabaya / Tanjung Perak" },
        { code: "IDSRG", zh: "三宝垄港 (Semarang)", en: "Semarang" },
        { code: "IDBLW", zh: "勿拉湾港 (Belawan)", en: "Belawan" },
        { code: "IDMAK", zh: "望加锡港 (Makassar)", en: "Makassar" }
      ]
    },
    {
      id: "sea_ph",
      zh: "东南亚 · 菲律宾 (5 港)",
      en: "Southeast Asia · Philippines (5 Ports)",
      ports: [
        { code: "PHMNL", zh: "马尼拉港 (Manila)", en: "Manila" },
        { code: "PHCEB", zh: "宿务港 (Cebu)", en: "Cebu" },
        { code: "PHBTG", zh: "八打雁港 (Batangas)", en: "Batangas" },
        { code: "PHSFS", zh: "苏比克湾港 (Subic Bay)", en: "Subic Bay" },
        { code: "PHDVO", zh: "达沃港 (Davao)", en: "Davao" }
      ]
    },
    {
      id: "sea_kh_mm",
      zh: "东南亚 · 柬埔寨 / 缅甸 (4 港)",
      en: "Southeast Asia · Cambodia & Myanmar (4 Ports)",
      ports: [
        { code: "KHKOS", zh: "西哈努克港 (Sihanoukville)", en: "Sihanoukville" },
        { code: "KHPNH", zh: "金边港 (Phnom Penh)", en: "Phnom Penh" },
        { code: "MMRGN", zh: "仰光港 (Yangon)", en: "Yangon" },
        { code: "MMTLW", zh: "迪洛瓦港 (Thilawa)", en: "Thilawa" }
      ]
    },
    {
      id: "mideast",
      zh: "中东",
      en: "Middle East",
      ports: [{ code: "AEJEA", zh: "杰贝阿里(迪拜)", en: "Jebel Ali" }]
    },
    {
      id: "oceania_ea",
      zh: "澳新 / 日韩",
      en: "Oceania & East Asia",
      ports: [
        { code: "AUSYD", zh: "悉尼", en: "Sydney" },
        { code: "KRPUS", zh: "釜山", en: "Busan" },
        { code: "JPTYO", zh: "东京", en: "Tokyo" }
      ]
    }
  ]);

  const DEFAULT_ADAPTERS = [
    {
      adapter_id: "bigschedules",
      name_zh: "Big Schedules (IQAX 全船东)",
      name_en: "Big Schedules (IQAX Multi-Carrier)",
      is_live_api: true,
      configured: false,
      env_vars: ["BIGSCHEDULES_APP_KEY"],
      description_zh: "IQAX 旗下全球船期开放平台，覆盖中远海运、东方海外、长荣、达飞、马士基、ONE 等全船东直航与中转实时船期。",
      description_en: "IQAX multi-carrier sailing schedule API covering COSCO, OOCL, Evergreen, CMA CGM, Maersk, and ONE."
    },
    {
      adapter_id: "local_excel",
      name_zh: "本地船期总表 (Excel / CSV)",
      name_en: "Local Master Schedule Sheet",
      is_live_api: false,
      configured: true,
      env_vars: [],
      description_zh: "由坦锐操作团队导入或维护的 Excel 船期总表，零外部接口费用，支持周班自动滚动。",
      description_en: "Master Excel timetable maintained by Tanrui operations with rolling weekly departures."
    },
    {
      adapter_id: "panvaya",
      name_zh: "Panvaya 全球多船东 API",
      name_en: "Panvaya Multi-Carrier API",
      is_live_api: true,
      configured: false,
      env_vars: ["PANVAYA_API_KEY"],
      description_zh: "单一密钥即可聚合 Maersk、MSC、COSCO、CMA、Hapag-Lloyd 等实时船期。",
      description_en: "Unified REST API covering Maersk, MSC, COSCO, CMA CGM, and Hapag-Lloyd."
    },
    {
      adapter_id: "shipxy",
      name_zh: "船讯网 / 亿海蓝开放平台",
      name_en: "Shipxy / Elane Open API",
      is_live_api: true,
      configured: false,
      env_vars: ["SHIPXY_API_KEY"],
      description_zh: "国内头部航运大数据平台，覆盖中国沿海至全球口岸船期与 AIS 船位。",
      description_en: "Chinese maritime data platform covering sailing schedules and AIS tracking."
    },
    {
      adapter_id: "yundang",
      name_zh: "云当网船期 API",
      name_en: "Yundangnet Schedule API",
      is_live_api: true,
      configured: false,
      env_vars: ["YUNDANG_API_KEY"],
      description_zh: "专注中国及东南亚港口直航与中转船期聚合，含 ETD/ETA 动态与截关时间。",
      description_en: "Schedule aggregator focused on China & Southeast Asia sailings with cutoff feeds."
    },
    {
      adapter_id: "dcsa_direct",
      name_zh: "船东官方 DCSA 直连",
      name_en: "Carrier Direct DCSA API",
      is_live_api: true,
      configured: false,
      env_vars: ["DCSA_CARRIER_ENDPOINTS"],
      description_zh: "基于 GitHub DCSA 标准协议直接对接 Maersk、MSC、Hapag-Lloyd 等船东平台。",
      description_en: "Direct carrier portal integration using DCSA Commercial Schedules OpenAPI specs."
    }
  ];

  const CARRIER_WEBSITES = {
    COSU: "https://elines.coscoshipping.com/ebusiness/sailingSchedule/searchByCity",
    OOLU: "https://www.oocl.com/eng/ourservices/eservices/sailingschedule/Pages/default.aspx",
    EGLV: "https://ss.shipmentlink.com/tvs2/jsp/TVS2_InteractiveSchedule.jsp",
    CMDU: "https://www.cma-cgm.com/ebusiness/schedules/routing-finder",
    MAEU: "https://www.maersk.com/schedules/pointToPoint",
    HLCU: "https://www.hapag-lloyd.com/en/online-business/schedules/interactive-schedule.html",
    MSCU: "https://www.msc.com/en/search-a-schedule",
    ONEY: "https://ecomm.one-line.com/one-ecom/schedule/point-to-point-schedule",
    HDMU: "https://www.hmm21.com/e-service/general/schedule/ScheduleMainPost.do",
    YMLU: "https://www.yangming.com/e-service/schedule/PointToPoint.aspx",
    ZIMU: "https://www.zim.com/schedules/point-to-point",
    WHLC: "https://www.wanhai.com/views/skd/SkdByPort.xhtml",
    MATS: "https://www.matson.com/shipment-tracking.html",
    PCIU: "https://www.pilship.com/digital-solutions/?tab=customer&id=schedules",
    SITC: "https://www.sitcline.com/schedule/pointToPoint",
    KMTC: "https://www.ekmtc.com/index.html#/schedule/point-to-point",
    TSLI: "https://www.tslines.com/en/e-service/schedule",
    IALU: "https://www.interasia.cc/schedule",
    SNKO: "https://ebiz.sinokor.co.kr/Schedule",
    HALU: "https://www.heungaline.com/",
    RCLU: "https://www.rclgroup.com/RoutingFinder.aspx"
  };

  const state = {
    lang: getLang(),
    corridor: "sea_us",
    backendBase: null,
    staticPorts: [],
    staticPortsMap: new Map(),
    staticSchedules: [],
    carrierMap: {},
    adapters: DEFAULT_ADAPTERS.slice(),
    origin: null,
    destination: null,
    rawSchedules: [],
    filteredSchedules: []
  };

  function getLang() {
    const urlLang = new URLSearchParams(window.location.search).get("lang");
    if (urlLang === "zh" || urlLang === "en") return urlLang;
    try {
      const saved = window.localStorage.getItem(STORAGE_LANG_KEY);
      if (saved === "zh" || saved === "en") return saved;
    } catch (_) {
      // ignore
    }
    return document.documentElement.lang === "en" ? "en" : "zh";
  }

  function escapeHtml(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getCandidateApiBases() {
    const list = [];
    if (cfg.scheduleApiBase) {
      list.push(String(cfg.scheduleApiBase).replace(/\/+$/, ""));
    }
    const host = window.location.hostname;
    const isLocalHost = host === "127.0.0.1" || host === "localhost";
    if (isLocalHost) {
      if (window.location.protocol === "http:" || window.location.protocol === "https:") {
        list.push(window.location.origin);
      }
      if (!list.includes("http://127.0.0.1:8765")) {
        list.push("http://127.0.0.1:8765");
      }
    }
    return list;
  }

  async function detectBackend() {
    for (const base of getCandidateApiBases()) {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 1800);
      try {
        const res = await fetch(`${base}/api/health`, { signal: controller.signal });
        window.clearTimeout(timer);
        if (!res.ok) continue;
        const data = await res.json();
        if (data && data.status === "ok") {
          state.backendBase = base;
          if (Array.isArray(data.adapters) && data.adapters.length) {
            state.adapters = data.adapters;
          }
          return true;
        }
      } catch (_) {
        window.clearTimeout(timer);
      }
    }
    state.backendBase = null;
    return false;
  }

  async function loadStaticSnapshots() {
    const [portsRes, schedRes] = await Promise.all([
      fetch("data/ports-index.json"),
      fetch("data/schedules-snapshot.json")
    ]);
    if (portsRes.ok) {
      const pJson = await portsRes.json();
      state.staticPorts = pJson.ports || [];
      state.staticPortsMap.clear();
      state.staticPorts.forEach((p) => state.staticPortsMap.set(p.unlocode, p));
    }
    if (schedRes.ok) {
      const sJson = await schedRes.json();
      const carriers = sJson.carriers || {};
      state.carrierMap = carriers;
      state.staticSchedules = (sJson.schedules || []).map((r) => {
        const c = carriers[r.carrier_code] || {};
        return Object.assign(
          {
            carrier_zh: c.zh || r.carrier_code,
            carrier_en: c.en || r.carrier_code,
            alliance: c.alliance || "Independent",
            carrier_url: c.website || CARRIER_WEBSITES[r.carrier_code] || "",
            source_id: "local_excel",
            source_label_zh: "周班参考船期 (Excel)",
            source_label_en: "Weekly Schedule (Excel)",
            is_live_api: false
          },
          r
        );
      });
    }
  }

  function buildPortMeta(code, isOrigin) {
    const upper = String(code || "").toUpperCase();
    if (state.staticPortsMap.has(upper)) {
      return state.staticPortsMap.get(upper);
    }
    if (isOrigin) {
      const hub = SEA_HUBS.concat(COASTAL_HUBS).find((h) => h.code === upper);
      if (hub) {
        return {
          unlocode: hub.code,
          name_zh: hub.zh,
          name_en: hub.en,
          country_zh: hub.country_zh,
          country_en: hub.country_en,
          region: hub.region
        };
      }
    } else {
      for (const reg of GLOBAL_DEST_REGIONS) {
        const port = reg.ports.find((p) => p.code === upper);
        if (port) {
          return {
            unlocode: port.code,
            name_zh: port.zh,
            name_en: port.en,
            country_zh: "",
            country_en: "",
            region: reg.en
          };
        }
      }
    }
    return {
      unlocode: upper,
      name_zh: upper,
      name_en: upper,
      country_zh: "",
      country_en: "",
      region: ""
    };
  }

  function queryStaticSchedules(origin, dest) {
    const oUpper = origin.unlocode.toUpperCase();
    const isAllChina = oUpper === "CNALL";
    const isAllSea = oUpper === "SEAALL";
    const originSet = new Set([oUpper]);
    if (origin.schedule_group_code) originSet.add(origin.schedule_group_code);
    const destSet = new Set([dest.unlocode]);
    if (dest.schedule_group_code) destSet.add(dest.schedule_group_code);

    const rows = state.staticSchedules.filter((r) => {
      let oMatch = false;
      if (isAllChina) {
        oMatch = r.origin_code.startsWith("CN") || r.origin_code === "HKHKG";
      } else if (isAllSea) {
        oMatch =
          r.origin_code.startsWith("VN") ||
          r.origin_code.startsWith("KH") ||
          r.origin_code.startsWith("TH") ||
          r.origin_code.startsWith("MY");
      } else {
        oMatch = originSet.has(r.origin_code);
      }
      return oMatch && destSet.has(r.destination_code);
    });

    rows.sort((a, b) => a.etd.localeCompare(b.etd) || a.transit_days - b.transit_days);
    return rows;
  }

  function syncCorridorTabUI() {
    document.querySelectorAll(".sched-corridor-tab[data-corridor]").forEach((btn) => {
      const active = btn.dataset.corridor === state.corridor;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  function populatePortSelects(selectedOrigin, selectedDest) {
    const originSel = document.getElementById("sched-origin-select");
    const destSel = document.getElementById("sched-dest-select");
    const isZh = state.lang === "zh";
    const isSeaUs = state.corridor === "sea_us";
    const defaultOrigin = isSeaUs ? "SEAALL" : "CNALL";

    if (originSel) {
      const targetOrigin = (selectedOrigin || originSel.value || (state.origin && state.origin.unlocode) || defaultOrigin).toUpperCase();
      originSel.innerHTML = "";
      let foundOrigin = false;

      if (isSeaUs) {
        SEA_HUB_GROUPS.forEach((grp) => {
          const optgroup = document.createElement("optgroup");
          optgroup.label = isZh ? grp.zh : grp.en;
          grp.ports.forEach((hub) => {
            const opt = document.createElement("option");
            opt.value = hub.code;
            opt.textContent = `${isZh ? hub.zh : hub.en} (${hub.code})`;
            if (hub.code === targetOrigin) foundOrigin = true;
            optgroup.appendChild(opt);
          });
          originSel.appendChild(optgroup);
        });
      } else {
        COASTAL_HUBS.forEach((hub) => {
          const opt = document.createElement("option");
          opt.value = hub.code;
          opt.textContent = `${isZh ? hub.zh : hub.en} (${hub.code})`;
          if (hub.code === targetOrigin) foundOrigin = true;
          originSel.appendChild(opt);
        });
      }

      originSel.value = foundOrigin ? targetOrigin : defaultOrigin;
    }

    if (destSel) {
      const targetDest = (selectedDest || destSel.value || (state.destination && state.destination.unlocode) || "USLAX").toUpperCase();
      const destGroups = isSeaUs ? US_DEST_REGIONS : GLOBAL_DEST_REGIONS;
      destSel.innerHTML = "";
      let foundDest = false;
      destGroups.forEach((reg) => {
        const group = document.createElement("optgroup");
        group.label = isZh ? reg.zh : reg.en;
        reg.ports.forEach((port) => {
          const opt = document.createElement("option");
          opt.value = port.code;
          opt.textContent = `${isZh ? port.zh : port.en} (${port.code})`;
          if (port.code === targetDest) foundDest = true;
          group.appendChild(opt);
        });
        destSel.appendChild(group);
      });
      destSel.value = foundDest ? targetDest : "USLAX";
    }
  }

  async function fetchAndRenderRoute(originCode, destCode) {
    const oCode = String(originCode || "CNALL").toUpperCase();
    const dCode = String(destCode || "USLAX").toUpperCase();

    let rows = null;
    let originMeta = null;
    let destMeta = null;

    if (state.backendBase) {
      try {
        const res = await fetch(
          `${state.backendBase}/api/schedules?origin=${encodeURIComponent(oCode)}&destination=${encodeURIComponent(dCode)}`
        );
        if (res.ok) {
          const data = await res.json();
          rows = Array.isArray(data.schedules) ? data.schedules.slice() : [];
          if (data.origin) originMeta = data.origin;
          if (data.destination) destMeta = data.destination;
        }
      } catch (_) {
        // fallback cleanly to static snapshots
      }
    }

    if (!rows) {
      if (!state.staticPorts.length || !state.staticSchedules.length) {
        await loadStaticSnapshots();
      }
      originMeta = buildPortMeta(oCode, true);
      destMeta = buildPortMeta(dCode, false);
      rows = queryStaticSchedules(originMeta, destMeta);
    } else {
      originMeta = originMeta || buildPortMeta(oCode, true);
      destMeta = destMeta || buildPortMeta(dCode, false);
      rows.sort((a, b) => a.etd.localeCompare(b.etd) || a.transit_days - b.transit_days);
    }

    state.origin = originMeta;
    state.destination = destMeta;
    state.rawSchedules = rows;
    state.filteredSchedules = rows;
    renderTimetable();
  }

  function renderTimetable() {
    const titleEl = document.getElementById("sched-route-title");
    const subEl = document.getElementById("sched-route-sub");
    const kpiSailings = document.getElementById("kpi-sailings");
    const kpiCarriers = document.getElementById("kpi-carriers");
    const kpiFastest = document.getElementById("kpi-fastest");
    const kpiEarliest = document.getElementById("kpi-earliest");
    const wrap = document.getElementById("sched-table-wrap");
    if (!wrap) return;

    const list = state.filteredSchedules;
    if (state.origin && state.destination && titleEl && subEl) {
      if (state.lang === "zh") {
        titleEl.textContent = `${state.origin.name_zh} (${state.origin.unlocode}) → ${state.destination.name_zh} (${state.destination.unlocode})`;
        subEl.textContent = `${state.origin.country_zh || ""} ${state.origin.region || ""} 出发 · 抵达 ${state.destination.country_zh || ""} ${state.destination.region || ""}`.trim();
      } else {
        titleEl.textContent = `${state.origin.name_en} (${state.origin.unlocode}) → ${state.destination.name_en} (${state.destination.unlocode})`;
        subEl.textContent = `${state.origin.country_en || state.origin.region || ""} → ${state.destination.country_en || state.destination.region || ""}`.trim();
      }
    }

    const carriers = new Set(list.map((r) => r.carrier_code));
    const fastest = list.length ? Math.min(...list.map((r) => r.transit_days)) : null;
    const earliest = list.length ? list.map((r) => r.etd).sort()[0] : null;

    if (kpiSailings) kpiSailings.textContent = String(list.length);
    if (kpiCarriers) kpiCarriers.textContent = String(carriers.size);
    if (kpiFastest) {
      kpiFastest.textContent =
        fastest !== null ? `${fastest} ${state.lang === "zh" ? "天" : "d"}` : "--";
    }
    if (kpiEarliest) kpiEarliest.textContent = earliest || "--";

    if (!list.length) {
      const originLabel = state.origin
        ? `${state.lang === "zh" ? state.origin.name_zh : state.origin.name_en} (${state.origin.unlocode})`
        : "--";
      const destLabel = state.destination
        ? `${state.lang === "zh" ? state.destination.name_zh : state.destination.name_en} (${state.destination.unlocode})`
        : "--";

      wrap.innerHTML = `
        <div class="sched-empty-box">
          <h3>${state.lang === "zh" ? "当前港口组合暂无预置船期" : "No Preloaded Sailings for This Port Pair"}</h3>
          <p>${
            state.lang === "zh"
              ? `航线 ${escapeHtml(originLabel)} → ${escapeHtml(destLabel)} 尚未录入本地表，可切换其他起运港或直接由坦锐顾问为您人工查仓报价。`
              : `No sailings found for ${escapeHtml(originLabel)} → ${escapeHtml(destLabel)}. Try another origin port or request a custom carrier schedule and DDP quote.`
          }</p>
          <button type="button" id="sched-empty-quote-btn" class="btn btn-primary btn-sm">
            ${state.lang === "zh" ? "获取该航线实时船期与 DDP 报价 →" : "Request Live Schedule & DDP Quote →"}
          </button>
        </div>
      `;
      const eqBtn = document.getElementById("sched-empty-quote-btn");
      if (eqBtn) {
        eqBtn.addEventListener("click", () => openInquiryForRoute(null));
      }
      return;
    }

    const headers =
      state.lang === "zh"
        ? ["船东 / 联盟", "航线 / 船名航次", "起运码头 & 截关", "ETD → ETA & 航程", "直航 / 数据源", "操作"]
        : ["Carrier / Alliance", "Service / Vessel", "Terminal & Cutoffs", "ETD → ETA & Transit", "Routing / Source", "Action"];

    const uniqueCarrierMap = new Map();
    list.forEach((rec) => {
      if (!uniqueCarrierMap.has(rec.carrier_code)) {
        const cMeta = state.carrierMap[rec.carrier_code] || {};
        const url = rec.carrier_url || cMeta.website || CARRIER_WEBSITES[rec.carrier_code] || "";
        if (url) {
          uniqueCarrierMap.set(rec.carrier_code, {
            code: rec.carrier_code,
            name: state.lang === "zh" ? rec.carrier_zh : rec.carrier_en,
            url
          });
        }
      }
    });
    const carrierLinks = Array.from(uniqueCarrierMap.values());
    const carrierLinksBarHtml = carrierLinks.length
      ? `
        <div class="sched-carrier-links-bar">
          <div class="sched-carrier-links-label">
            ${
              state.lang === "zh"
                ? `本航线船司官网直达（${carrierLinks.length} 家）：`
                : `Carrier Official Portals (${carrierLinks.length}):`
            }
          </div>
          <div class="sched-carrier-links-list">
            ${carrierLinks
              .map(
                (item) =>
                  `<a class="sched-carrier-link-pill" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer"><strong>${escapeHtml(item.code)}</strong><span>${escapeHtml(item.name)}</span><span class="sched-ext-arrow">↗</span></a>`
              )
              .join("")}
          </div>
        </div>
      `
      : "";

    const rowsHtml = list
      .map((rec, idx) => {
        const carrierName = state.lang === "zh" ? rec.carrier_zh : rec.carrier_en;
        const cMeta = state.carrierMap[rec.carrier_code] || {};
        const carrierUrl = rec.carrier_url || cMeta.website || CARRIER_WEBSITES[rec.carrier_code] || "";
        const isDirect = rec.route_type === "direct";
        const routeBadge = isDirect
          ? `<span class="sched-badge is-direct">${state.lang === "zh" ? "直航 Direct" : "Direct"}</span>`
          : `<span class="sched-badge is-ts">${state.lang === "zh" ? "中转 " : "Via "}${escapeHtml(rec.transshipment_port)}</span>`;

        const srcBadge = rec.is_live_api
          ? `<span class="sched-badge is-live">${escapeHtml(state.lang === "zh" ? rec.source_label_zh : rec.source_label_en)}</span>`
          : `<span class="sched-badge is-excel">${escapeHtml(state.lang === "zh" ? rec.source_label_zh : rec.source_label_en)}</span>`;

        const remark = state.lang === "zh" ? rec.remarks_zh : rec.remarks_en;
        const btnLabel = state.lang === "zh" ? "订舱 / DDP 询价" : "Book / DDP Quote";

        return `
          <tr>
            <td>
              <div class="sched-carrier-cell">
                <span class="sched-scac">${escapeHtml(rec.carrier_code)}</span>
                <span class="sched-carrier-name">${escapeHtml(carrierName)}</span>
                <span class="sched-alliance">${escapeHtml(rec.alliance)}</span>
                ${
                  carrierUrl
                    ? `<a class="sched-carrier-site" href="${escapeHtml(carrierUrl)}" target="_blank" rel="noopener noreferrer">${state.lang === "zh" ? "船司官网 ↗" : "Official Site ↗"}</a>`
                    : ""
                }
              </div>
            </td>
            <td>
              <div class="sched-service">${escapeHtml(rec.service_code)}</div>
              <div class="sched-vessel">${escapeHtml(rec.vessel_name)}</div>
              <div class="sched-date-sub">Voy: ${escapeHtml(rec.voyage_no)}</div>
            </td>
            <td>
              <div style="margin-bottom:4px;">
                <span class="sched-scac" style="background:var(--navy-700);">${escapeHtml(state.lang === "zh" ? rec.origin_zh : rec.origin_en)} (${escapeHtml(rec.origin_code)})</span>
              </div>
              <div style="font-weight:600;color:var(--navy-900);">${escapeHtml(rec.pol_terminal)}</div>
              <div class="sched-cutoff">SI: ${escapeHtml(rec.si_cutoff)} · CY: ${escapeHtml(rec.cy_cutoff)}</div>
              <div class="sched-date-sub">POD: ${escapeHtml(rec.pod_terminal)}</div>
            </td>
            <td>
              <div class="sched-date-main">${escapeHtml(rec.etd)} → ${escapeHtml(rec.eta)}</div>
              <div class="sched-date-sub">${escapeHtml(rec.etd_weekday)} · <strong>${rec.transit_days} ${state.lang === "zh" ? "天" : "days"}</strong></div>
              ${remark ? `<div class="sched-date-sub" style="margin-top:4px;max-width:210px;">${escapeHtml(remark)}</div>` : ""}
            </td>
            <td>
              <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-start;">
                ${routeBadge}
                ${srcBadge}
              </div>
            </td>
            <td>
              <button type="button" class="btn btn-primary btn-sm sched-book-btn" data-row-idx="${idx}">
                ${escapeHtml(btnLabel)}
              </button>
            </td>
          </tr>
        `;
      })
      .join("");

    wrap.innerHTML = `
      ${carrierLinksBarHtml}
      <table class="sched-table">
        <thead>
          <tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    wrap.querySelectorAll(".sched-book-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-row-idx"));
        openInquiryForRoute(state.filteredSchedules[idx] || null);
      });
    });
  }

  function openInquiryForRoute(rec) {
    const originCode = state.origin ? state.origin.unlocode : "";
    let segment = "A类-福建出美";
    if (
      originCode === "SEAALL" ||
      originCode.startsWith("VN") ||
      originCode.startsWith("KH") ||
      originCode.startsWith("TH") ||
      originCode.startsWith("MY")
    ) {
      segment = "B类-东南亚出美";
    }

    let noteText = "";
    if (rec) {
      noteText =
        state.lang === "zh"
          ? `【船期询价带入】航线：${rec.origin_zh}(${rec.origin_code}) → ${rec.destination_zh}(${rec.destination_code}) | 船东：${rec.carrier_zh} (${rec.carrier_code}) | 航线/船名航次：${rec.service_code} / ${rec.vessel_name} ${rec.voyage_no} | 预计开船 ETD：${rec.etd}（航程 ${rec.transit_days} 天）| 请协助核定该水船期舱位、美国 IOR 架构与 DDP 报价。`
          : `[Schedule Inquiry] Route: ${rec.origin_en}(${rec.origin_code}) -> ${rec.destination_en}(${rec.destination_code}) | Carrier: ${rec.carrier_en} (${rec.carrier_code}) | Vessel/Voyage: ${rec.vessel_name} ${rec.voyage_no} | ETD: ${rec.etd} (${rec.transit_days} days) | Please confirm space, U.S. IOR structure, and DDP quote.`;
    } else if (state.origin && state.destination) {
      noteText =
        state.lang === "zh"
          ? `【航线船期询价】请协助核查 ${state.origin.name_zh}(${state.origin.unlocode}) → ${state.destination.name_zh}(${state.destination.unlocode}) 最新各船东船期、截关时间及 DDP 报价。`
          : `[Schedule Inquiry] Please share upcoming multi-carrier sailing schedules and DDP quote for ${state.origin.name_en}(${state.origin.unlocode}) -> ${state.destination.name_en}(${state.destination.unlocode}).`;
    }

    try {
      window.sessionStorage.setItem(
        SESSION_ASSESS_KEY,
        JSON.stringify({ segment, notes: noteText })
      );
    } catch (_) {
      // ignore
    }
    window.location.href = "contact.html#booking";
  }

  function renderAdapterCards() {
    const grid = document.getElementById("sched-adapter-grid");
    if (!grid) return;
    grid.innerHTML = state.adapters
      .map((ad) => {
        const active = Boolean(ad.configured);
        const title = state.lang === "zh" ? ad.name_zh : ad.name_en;
        const desc = state.lang === "zh" ? ad.description_zh : ad.description_en;
        const statusText = active
          ? state.lang === "zh"
            ? "已激活"
            : "Active"
          : state.lang === "zh"
            ? "待接入密钥"
            : "Standby (API Key)";
        const statusCls = active ? "is-live" : "is-excel";
        const envHint =
          ad.env_vars && ad.env_vars.length
            ? `ENV: ${ad.env_vars.join(", ")}`
            : state.lang === "zh"
              ? "内置免配置 · Excel/CSV"
              : "Built-in · Excel/CSV";

        return `
          <article class="sched-adapter-card ${active ? "is-active" : ""}">
            <div class="sched-adapter-head">
              <h3 class="sched-adapter-title">${escapeHtml(title)}</h3>
              <span class="sched-badge ${statusCls}">${escapeHtml(statusText)}</span>
            </div>
            <p class="sched-adapter-desc">${escapeHtml(desc)}</p>
            <div class="sched-adapter-env">${escapeHtml(envHint)}</div>
          </article>
        `;
      })
      .join("");
  }

  function exportCurrentCsv() {
    const rows = state.filteredSchedules;
    if (!rows.length) return;
    const headers = [
      "origin_code",
      "origin_name",
      "destination_code",
      "destination_name",
      "carrier_code",
      "carrier_name",
      "alliance",
      "service_code",
      "vessel_name",
      "voyage_no",
      "route_type",
      "transshipment_port",
      "etd",
      "eta",
      "transit_days",
      "si_cutoff",
      "cy_cutoff",
      "pol_terminal",
      "pod_terminal",
      "source"
    ];
    const esc = (v) => {
      const s = String(v == null ? "" : v).replace(/\r?\n/g, " ");
      return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [headers.join(",")];
    rows.forEach((r) => {
      lines.push(
        [
          r.origin_code,
          state.lang === "zh" ? r.origin_zh : r.origin_en,
          r.destination_code,
          state.lang === "zh" ? r.destination_zh : r.destination_en,
          r.carrier_code,
          state.lang === "zh" ? r.carrier_zh : r.carrier_en,
          r.alliance,
          r.service_code,
          r.vessel_name,
          r.voyage_no,
          r.route_type,
          r.transshipment_port,
          r.etd,
          r.eta,
          r.transit_days,
          r.si_cutoff,
          r.cy_cutoff,
          r.pol_terminal,
          r.pod_terminal,
          state.lang === "zh" ? r.source_label_zh : r.source_label_en
        ]
          .map(esc)
          .join(",")
      );
    });

    const blob = new Blob(["\uFEFF" + lines.join("\n") + "\n"], {
      type: "text/csv;charset=utf-8;"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const oCode = state.origin ? state.origin.unlocode : "CNALL";
    const dCode = state.destination ? state.destination.unlocode : "GLOBAL";
    a.href = url;
    a.download = `tanrui_schedules_${oCode}_${dCode}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function setupExcelAdminPanel() {
    const dlBtn = document.getElementById("sched-download-tpl");
    const uploadInp = document.getElementById("sched-upload-input");
    const statusEl = document.getElementById("sched-upload-status");

    if (dlBtn) {
      dlBtn.addEventListener("click", () => {
        if (state.backendBase) {
          window.location.href = `${state.backendBase}/api/export-template`;
          return;
        }
        if (statusEl) {
          statusEl.textContent =
            state.lang === "zh"
              ? "提示：当前处于静态快照预览模式；启动 python 后端（./venv/bin/python tanrui_schedule_service/server.py）后可一键下载及上传更新 Excel 船期总表。"
              : "Static preview mode: run `./venv/bin/python tanrui_schedule_service/server.py` locally to download or upload Excel templates.";
        }
      });
    }

    if (uploadInp) {
      uploadInp.addEventListener("change", async () => {
        const file = uploadInp.files && uploadInp.files[0];
        if (!file) return;
        if (!state.backendBase) {
          if (statusEl) {
            statusEl.textContent =
              state.lang === "zh"
                ? "请先运行本地服务（server.py）再上传更新 Excel/CSV 船期表。"
                : "Please start the Python schedule server (server.py) before uploading an Excel/CSV file.";
          }
          uploadInp.value = "";
          return;
        }

        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const resp = await fetch(`${state.backendBase}/api/upload-excel`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                filename: file.name,
                content_base64: reader.result
              })
            });
            const data = await resp.json();
            if (!resp.ok) {
              throw new Error(data.error || "Upload failed");
            }
            if (statusEl) {
              statusEl.textContent =
                state.lang === "zh"
                  ? `已成功自动识别并导入 ${file.name}（识别 ${data.parsed_count || data.rows_loaded} 条，当前总计 ${data.rows_loaded} 条航线，并已同步刷新网站船期快照）。`
                  : `Imported ${file.name} via ${data.engine_used || "auto-parser"} (${data.parsed_count || data.rows_loaded} parsed, ${data.rows_loaded} total rows).`;
            }
            if (state.origin && state.destination) {
              await fetchAndRenderRoute(state.origin.unlocode, state.destination.unlocode);
            }
          } catch (err) {
            if (statusEl) {
              statusEl.textContent = `Error: ${err.message}`;
            }
          } finally {
            uploadInp.value = "";
          }
        };
        reader.readAsDataURL(file);
      });
    }
  }

  function renderAiPreviewTable(rows) {
    const wrap = document.getElementById("sched-ai-preview-wrap");
    if (!wrap) return;
    if (!rows || !rows.length) {
      wrap.innerHTML = "";
      return;
    }
    const headers =
      state.lang === "zh"
        ? ["起运港", "目的港", "船东", "航线 / 船名航次", "开船日 (ETD)", "航程"]
        : ["Origin", "Destination", "Carrier", "Service / Vessel", "ETD", "Transit"];
    const body = rows
      .map((r) => {
        const etdStr = r.etd || (state.lang === "zh" ? `每周(${Number(r.weekday_index) + 1})` : `Weekly(${Number(r.weekday_index) + 1})`);
        return `
          <tr>
            <td><strong>${escapeHtml(r.origin_code)}</strong></td>
            <td><strong>${escapeHtml(r.destination_code)}</strong></td>
            <td><span class="sched-scac">${escapeHtml(r.carrier_code)}</span> ${escapeHtml(state.lang === "zh" ? r.carrier_zh : r.carrier_en)}</td>
            <td>${escapeHtml(r.service_code)} · ${escapeHtml(r.vessel_name)} ${escapeHtml(r.voyage_no)}</td>
            <td>${escapeHtml(etdStr)}</td>
            <td>${escapeHtml(r.transit_days)} ${state.lang === "zh" ? "天" : "d"}</td>
          </tr>
        `;
      })
      .join("");
    wrap.innerHTML = `
      <table class="sched-table" style="min-width:620px;">
        <thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
        <tbody>${body}</tbody>
      </table>
    `;
  }

  async function refreshAutomationStatus() {
    const grid = document.getElementById("sched-sync-status-grid");
    if (!grid) return;
    if (!state.backendBase) {
      grid.innerHTML = `
        <div class="sched-sync-stat-card">
          <h4>${state.lang === "zh" ? "当前处于纯静态模式" : "Static Snapshot Mode"}</h4>
          <div>${state.lang === "zh" ? "运行 ./venv/bin/python tanrui_schedule_service/server.py 后可开启 AI 自动识别、inbox/ 监听目录及企业邮箱同步。" : "Run server.py locally to enable AI parsing, inbox watcher, and IMAP email sync."}</div>
        </div>
      `;
      return;
    }
    try {
      const res = await fetch(`${state.backendBase}/api/automation-status`);
      if (!res.ok) return;
      const data = await res.json();
      const ai = data.ai_engine || {};
      const imap = data.email_imap || {};
      const pending = (data.inbox_pending_files || []).length;
      grid.innerHTML = `
        <div class="sched-sync-stat-card">
          <h4>${state.lang === "zh" ? "1. AI 解析引擎" : "1. AI Schedule Parser"}</h4>
          <div>${state.lang === "zh" ? "当前引擎：" : "Engine: "}<strong>${escapeHtml(ai.preferred_engine || "rule_parser")}</strong></div>
          <div>Gemini: ${ai.gemini_configured ? "✅" : "⚠️"} · Grok: ${ai.xai_configured ? "✅" : "⚠️"}</div>
        </div>
        <div class="sched-sync-stat-card">
          <h4>${state.lang === "zh" ? "2. 收件箱监听目录 (inbox/)" : "2. Watch Folder (inbox/)"}</h4>
          <div>${state.lang === "zh" ? "待处理文件：" : "Pending files: "}<strong>${pending}</strong></div>
          <div style="word-break:break-all;font-size:0.74rem;color:var(--text-muted);">${escapeHtml(data.inbox_dir || "")}</div>
        </div>
        <div class="sched-sync-stat-card">
          <h4>${state.lang === "zh" ? "3. 企业邮箱 IMAP & 商业 API" : "3. Enterprise IMAP & APIs"}</h4>
          <div>IMAP (${escapeHtml(imap.host || "imap.qiye.163.com")}): <strong>${imap.configured ? (state.lang === "zh" ? "已配置" : "Ready") : (state.lang === "zh" ? "待填入账号" : "Unconfigured")}</strong></div>
          <div>Live API: <strong>${data.live_api_ready ? (state.lang === "zh" ? "已接入" : "Connected") : (state.lang === "zh" ? "待接入密钥" : "Standby")}</strong></div>
        </div>
      `;
    } catch (_) {
      // ignore
    }
    await loadWeeklyAnalysisDigest();
  }

  async function loadWeeklyAnalysisDigest() {
    const box = document.getElementById("sched-weekly-analysis-box");
    const updatedEl = document.getElementById("sched-weekly-updated");
    if (!box) return;

    let data = null;
    if (state.backendBase) {
      try {
        const res = await fetch(`${state.backendBase}/api/weekly-analysis`);
        if (res.ok) data = await res.json();
      } catch (_) {
        // fallback below
      }
    }
    if (!data) {
      try {
        const res = await fetch("data/weekly-analysis.json");
        if (res.ok) data = await res.json();
      } catch (_) {
        // ignore
      }
    }
    if (!data) {
      box.innerHTML = "";
      return;
    }

    if (updatedEl) {
      updatedEl.textContent =
        state.lang === "zh"
          ? `最新分析：${data.generated_at || data.report_date}`
          : `Last analyzed: ${data.generated_at || data.report_date}`;
    }

    const highlights = (state.lang === "zh" ? data.highlights_zh : data.highlights_en) || [];
    const topCorridors = (data.top_corridors || []).slice(0, 4);
    const listHtml = highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("");
    const corrHtml = topCorridors
      .map(
        (c) => `
          <span class="sched-chip" style="cursor:default;">
            ${escapeHtml(state.lang === "zh" ? c.origin_zh : c.origin_en)}→${escapeHtml(state.lang === "zh" ? c.destination_zh : c.destination_en)}:
            <strong>${c.carrier_count} ${state.lang === "zh" ? "家船东" : "carriers"}</strong> · ${c.fastest_days}${state.lang === "zh" ? "天起" : "d+"}
          </span>
        `
      )
      .join("");

    box.innerHTML = `
      <div class="sched-sync-stat-card" style="background:var(--surface-white);">
        <h4 style="margin-bottom:8px;">${state.lang === "zh" ? "最新周度船期分析摘要" : "Latest Weekly Schedule Analysis"}</h4>
        <ul style="margin:0 0 10px;padding-left:18px;display:flex;flex-direction:column;gap:4px;">${listHtml}</ul>
        <div class="sched-chips">${corrHtml}</div>
      </div>
    `;
  }

  function setupZeroEffortAutoIngest() {
    const tabs = document.querySelectorAll(".sched-auto-tab");
    const panes = document.querySelectorAll(".sched-auto-pane");
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const key = tab.getAttribute("data-auto-tab");
        tabs.forEach((t) => t.classList.toggle("is-active", t === tab));
        panes.forEach((p) => p.classList.toggle("is-active", p.getAttribute("data-auto-pane") === key));
        if (key === "sync") refreshAutomationStatus();
      });
    });

    const textArea = document.getElementById("sched-ai-text");
    const previewBtn = document.getElementById("sched-ai-preview-btn");
    const commitBtn = document.getElementById("sched-ai-commit-btn");
    const statusEl = document.getElementById("sched-ai-status");

    async function runAiTextIngest(dryRun) {
      const text = (textArea?.value || "").trim();
      if (!text) return;
      if (!state.backendBase) {
        if (statusEl) {
          statusEl.textContent =
            state.lang === "zh"
              ? "提示：请先运行 ./venv/bin/python tanrui_schedule_service/server.py 开启后端 AI 导入接口。"
              : "Please run server.py locally to use AI schedule ingestion.";
        }
        return;
      }
      if (statusEl) {
        statusEl.textContent = state.lang === "zh" ? "正在调用 AI 解析船期..." : "Parsing schedules with AI...";
      }
      try {
        const resp = await fetch(`${state.backendBase}/api/ai-ingest-text`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, dry_run: dryRun })
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || "Parse failed");
        renderAiPreviewTable(data.preview_rows || []);
        if (statusEl) {
          statusEl.textContent = dryRun
            ? state.lang === "zh"
              ? `预览完成（引擎：${data.engine_used}）：识别出 ${data.parsed_count} 条航线，核对无误后点击「一键确认入库」。`
              : `Preview ready (${data.engine_used}): ${data.parsed_count} sailings extracted. Click Confirm & Import to save.`
            : state.lang === "zh"
              ? `入库成功（引擎：${data.engine_used}）：新增 ${data.added_count} 条、更新 ${data.updated_count} 条，主表共 ${data.total_rows} 条，官网已实时更新！`
              : `Imported (${data.engine_used}): ${data.added_count} added, ${data.updated_count} updated (${data.total_rows} total).`;
        }
        if (!dryRun && data.preview_rows && data.preview_rows.length) {
          const first = data.preview_rows[0];
          populatePortSelects(first.origin_code, first.destination_code);
          await fetchAndRenderRoute(first.origin_code, first.destination_code);
        }
      } catch (err) {
        if (statusEl) statusEl.textContent = `Error: ${err.message}`;
      }
    }

    if (previewBtn) previewBtn.addEventListener("click", () => runAiTextIngest(true));
    if (commitBtn) commitBtn.addEventListener("click", () => runAiTextIngest(false));

    const runWeeklyBtn = document.getElementById("sched-run-weekly-btn");
    const autoSyncBtn = document.getElementById("sched-run-autosync-btn");
    const autoSyncMsg = document.getElementById("sched-autosync-msg");

    if (runWeeklyBtn) {
      runWeeklyBtn.addEventListener("click", async () => {
        if (!state.backendBase) {
          if (autoSyncMsg) {
            autoSyncMsg.textContent =
              state.lang === "zh"
                ? "静态模式下无法执行后端抓取，请先启动 server.py。"
                : "Start server.py to run weekly fetch & analysis.";
          }
          return;
        }
        if (autoSyncMsg) {
          autoSyncMsg.textContent =
            state.lang === "zh" ? "正在抓取并生成周度分析简报..." : "Fetching & generating weekly analysis...";
        }
        try {
          const resp = await fetch(`${state.backendBase}/api/run-weekly-analysis`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ skip_sync: false })
          });
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error || "Weekly analysis failed");
          if (autoSyncMsg) {
            autoSyncMsg.textContent =
              state.lang === "zh"
                ? `已完成抓取与分析（共 ${data.kpis?.total_corridors || 0} 条航线 / ${data.kpis?.total_upcoming_sailings || 0} 个班次），简报已保存至 weekly_reports。`
                : `Weekly analysis completed (${data.kpis?.total_corridors || 0} corridors, ${data.kpis?.total_upcoming_sailings || 0} sailings).`;
          }
          await refreshAutomationStatus();
        } catch (err) {
          if (autoSyncMsg) autoSyncMsg.textContent = `Error: ${err.message}`;
        }
      });
    }

    if (autoSyncBtn) {
      autoSyncBtn.addEventListener("click", async () => {
        if (!state.backendBase) {
          if (autoSyncMsg) {
            autoSyncMsg.textContent =
              state.lang === "zh"
                ? "静态模式下无法执行后端同步，请先启动 server.py。"
                : "Start server.py to run backend auto-sync.";
          }
          return;
        }
        if (autoSyncMsg) autoSyncMsg.textContent = state.lang === "zh" ? "同步执行中..." : "Running sync...";
        try {
          const resp = await fetch(`${state.backendBase}/api/auto-sync`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "all" })
          });
          const rpt = await resp.json();
          const inRows = rpt.inbox ? rpt.inbox.rows_ingested || 0 : 0;
          const emRows = rpt.email ? rpt.email.rows_ingested || 0 : 0;
          const apiRows = rpt.api ? rpt.api.rows_synced || 0 : 0;
          if (autoSyncMsg) {
            autoSyncMsg.textContent =
              state.lang === "zh"
                ? `同步完成：收件箱导入 ${inRows} 条 · 邮箱抓取 ${emRows} 条 · 实时 API 同步 ${apiRows} 条（总计 ${rpt.total_master_rows} 条）。`
                : `Sync done: Inbox ${inRows} · Email ${emRows} · Live API ${apiRows} (Master total: ${rpt.total_master_rows}).`;
          }
          await refreshAutomationStatus();
        } catch (err) {
          if (autoSyncMsg) autoSyncMsg.textContent = `Error: ${err.message}`;
        }
      });
    }
    refreshAutomationStatus();
  }

  async function init() {
    if (!document.getElementById("schedule-workspace")) return;

    await detectBackend();
    if (!state.backendBase) {
      await loadStaticSnapshots();
    } else {
      loadStaticSnapshots().catch(() => {});
    }

    renderAdapterCards();
    setupExcelAdminPanel();
    setupZeroEffortAutoIngest();

    const simpleForm = document.getElementById("sched-simple-form");
    const originSel = document.getElementById("sched-origin-select");
    const destSel = document.getElementById("sched-dest-select");

    const params = new URLSearchParams(window.location.search);
    const paramCorridor = (params.get("corridor") || "").toLowerCase();
    const paramOrigin = (params.get("origin") || "").toUpperCase();
    if (paramCorridor === "cn_global" || paramOrigin.startsWith("CN") || paramOrigin === "HKHKG") {
      state.corridor = "cn_global";
    } else {
      state.corridor = "sea_us";
    }
    syncCorridorTabUI();

    const defaultOrigin = state.corridor === "sea_us" ? "SEAALL" : "CNALL";
    const initOrigin = paramOrigin || defaultOrigin;
    const initDest = (params.get("destination") || "USLAX").toUpperCase();
    populatePortSelects(initOrigin, initDest);

    document.querySelectorAll(".sched-corridor-tab[data-corridor]").forEach((tabBtn) => {
      tabBtn.addEventListener("click", async () => {
        const nextCorridor = tabBtn.dataset.corridor === "cn_global" ? "cn_global" : "sea_us";
        if (nextCorridor === state.corridor) return;
        state.corridor = nextCorridor;
        syncCorridorTabUI();
        const defO = nextCorridor === "sea_us" ? "SEAALL" : "CNALL";
        populatePortSelects(defO, "USLAX");
        await fetchAndRenderRoute(
          originSel ? originSel.value : defO,
          destSel ? destSel.value : "USLAX"
        );
      });
    });

    if (simpleForm && originSel && destSel) {
      simpleForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        await fetchAndRenderRoute(originSel.value, destSel.value);
      });
    }

    const csvBtn = document.getElementById("sched-export-csv");
    if (csvBtn) csvBtn.addEventListener("click", exportCurrentCsv);

    window.addEventListener("tanrui:langchange", (ev) => {
      state.lang = ev.detail && ev.detail.lang === "en" ? "en" : "zh";
      const curO = originSel ? originSel.value : state.origin && state.origin.unlocode;
      const curD = destSel ? destSel.value : state.destination && state.destination.unlocode;
      populatePortSelects(curO, curD);
      renderAdapterCards();
      refreshAutomationStatus();
      renderTimetable();
    });

    await fetchAndRenderRoute(
      originSel ? originSel.value : initOrigin,
      destSel ? destSel.value : initDest
    );
  }

  document.addEventListener("DOMContentLoaded", init);
})();
