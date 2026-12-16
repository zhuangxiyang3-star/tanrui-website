/**
 * 坦锐供应链（Tanrui SCM）多页交互核心逻辑
 * ==========================================
 * 负责：双语切换、下拉导航菜单、首页三大航线高亮联动、2027 IOR 实时倒计时、
 * A/B/C 客群切换与 Hash 深链、DDP 五步流程、5 题风险自测跨页预填、
 * FAQ 手风琴、联系表单摘要/邮件/CSV 导出以及自查清单勾选统计。
 */
(function () {
  "use strict";

  const cfg = window.TANRUI_CONFIG || {};
  const dictMap = window.TANRUI_I18N || { zh: {}, en: {} };
  const STORAGE_LANG_KEY = "tanrui_lang";
  const STORAGE_CL_KEY = "tanrui_checklist_state_v1";
  const SESSION_ASSESS_KEY = "tanrui_last_assessment_v1";

  let currentLang = detectInitialLang();
  let currentSegment = "a";
  let currentStep = 1;
  let lastAssessmentResult = null;
  let lastLeadRecord = null;
  let carrierAdvisoriesData = null;

  function detectInitialLang() {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get("lang");
    if (urlLang === "zh" || urlLang === "en") {
      return urlLang;
    }
    try {
      const saved = window.localStorage.getItem(STORAGE_LANG_KEY);
      if (saved === "zh" || saved === "en") {
        return saved;
      }
    } catch (_) {
      // ignore storage restrictions
    }
    return "zh";
  }

  function t(key) {
    const langDict = dictMap[currentLang] || dictMap.zh;
    if (Object.prototype.hasOwnProperty.call(langDict, key)) {
      return langDict[key];
    }
    return (dictMap.zh && dictMap.zh[key]) || key;
  }

  function applyTranslations() {
    document.documentElement.lang = currentLang === "zh" ? "zh-CN" : "en";

    const pageId = document.body.getAttribute("data-page") || "home";
    const titleKeyMap = {
      home: "meta.title",
      solutions: "meta.solutionsTitle",
      schedules: "meta.schedulesTitle",
      tools: "meta.toolsTitle",
      contact: "meta.contactTitle",
      checklist: "meta.checklistTitle"
    };
    document.title = t(titleKeyMap[pageId] || "meta.title");

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key) el.textContent = t(key);
    });

    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      const key = el.getAttribute("data-i18n-html");
      if (key) el.innerHTML = t(key);
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      if (key) el.setAttribute("placeholder", t(key));
    });

    renderConfigFields();
    renderSegmentPanel(currentSegment);
    renderProcessStep(currentStep);

    if (lastAssessmentResult) {
      renderAssessmentResult(lastAssessmentResult);
    }
    if (lastLeadRecord) {
      renderLeadSummary(lastLeadRecord);
    }
    if (carrierAdvisoriesData) {
      renderCarrierAdvisories(carrierAdvisoriesData);
    }
    window.dispatchEvent(new CustomEvent("tanrui:langchange", { detail: { lang: currentLang } }));
  }

  function renderConfigFields() {
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el && val !== undefined) el.textContent = val;
    };

    setText("cfg-domain", cfg.domain || "www.tanruiscm.com");
    setText("cfg-landline", cfg.landline || "+86 592 5668928");
    setText("cfg-phone", cfg.phone || "+86 13806063623");
    setText("cfg-whatsapp", cfg.whatsapp || "+852 44266895");
    setText("cfg-main-email", cfg.mainEmail || "anna@tanruiscm.com");
    setText("cfg-sales-email", cfg.salesEmail || "sales@tanruiscm.com");

    const origins = currentLang === "zh" ? cfg.originsZh : cfg.originsEn;
    const dests = currentLang === "zh" ? cfg.destinationsZh : cfg.destinationsEn;
    if (origins && dests) {
      setText("cfg-coverage", origins + " → " + dests);
    }

    const waLink = document.getElementById("cfg-whatsapp-link");
    if (waLink) {
      waLink.href = cfg.whatsappUrl || "https://wa.me/85244266895";
      waLink.textContent = cfg.whatsapp || "+852 44266895";
    }

    const siteLink = document.getElementById("cfg-site-link");
    if (siteLink) {
      siteLink.href = cfg.siteUrl || "https://www.tanruiscm.com";
      siteLink.textContent = cfg.domain || "www.tanruiscm.com";
    }

    const footerMainEmail = document.getElementById("footer-main-email");
    if (footerMainEmail && cfg.mainEmail) {
      footerMainEmail.href = "mailto:" + cfg.mainEmail;
      footerMainEmail.textContent = cfg.mainEmail;
    }

    const footerSalesEmail = document.getElementById("footer-sales-email");
    if (footerSalesEmail && cfg.salesEmail) {
      footerSalesEmail.href = "mailto:" + cfg.salesEmail;
      footerSalesEmail.textContent = cfg.salesEmail;
    }

    const footerWa = document.getElementById("footer-whatsapp-link");
    if (footerWa) {
      footerWa.href = cfg.whatsappUrl || "https://wa.me/85244266895";
      footerWa.textContent = "WhatsApp: " + (cfg.whatsapp || "+852 44266895");
    }
  }

  /* --------------------------------------------------------------------------
     顶部预警条 & 首页 2027.01.05 实时倒计时
     -------------------------------------------------------------------------- */
  function initCountdown() {
    const deadlineMs = Date.parse(cfg.iorDeadlineISO || "2027-01-05T00:00:00-05:00");
    const windowDaysMs = 180 * 86400 * 1000;
    const topbarDaysEl = document.getElementById("topbar-days");
    const daysEl = document.getElementById("cd-days");
    const hoursEl = document.getElementById("cd-hours");
    const minsEl = document.getElementById("cd-mins");
    const secsEl = document.getElementById("cd-secs");
    const gridEl = document.getElementById("countdown-grid");
    const expiredEl = document.getElementById("expired-notice");
    const progressFillEl = document.getElementById("cd-progress-fill");
    const progressPctEl = document.getElementById("cd-progress-pct");

    function pad(num) {
      return String(num).padStart(2, "0");
    }

    function updateClock() {
      const diff = deadlineMs - Date.now();
      if (Number.isNaN(diff)) return;

      if (diff <= 0) {
        if (topbarDaysEl) topbarDaysEl.textContent = "0";
        if (gridEl) gridEl.style.display = "none";
        if (expiredEl) expiredEl.style.display = "block";
        if (progressFillEl) progressFillEl.style.width = "100%";
        if (progressPctEl) progressPctEl.textContent = "100%";
        return;
      }

      const totalSeconds = Math.floor(diff / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const mins = Math.floor((totalSeconds % 3600) / 60);
      const secs = totalSeconds % 60;

      const pct = Math.min(99, Math.max(5, Math.round((1 - diff / windowDaysMs) * 100)));

      if (topbarDaysEl) topbarDaysEl.textContent = String(days);
      if (daysEl) daysEl.textContent = String(days);
      if (hoursEl) hoursEl.textContent = pad(hours);
      if (minsEl) minsEl.textContent = pad(mins);
      if (secsEl) secsEl.textContent = pad(secs);
      if (progressFillEl) progressFillEl.style.width = `${pct}%`;
      if (progressPctEl) progressPctEl.textContent = `${pct}%`;
    }

    updateClock();
    window.setInterval(updateClock, 1000);
  }

  /* --------------------------------------------------------------------------
     下拉导航菜单与移动端抽屉菜单
     -------------------------------------------------------------------------- */
  function initNavigationAndLang() {
    const langBtn = document.getElementById("lang-toggle-btn");
    if (langBtn) {
      langBtn.addEventListener("click", () => {
        currentLang = currentLang === "zh" ? "en" : "zh";
        try {
          window.localStorage.setItem(STORAGE_LANG_KEY, currentLang);
        } catch (_) {
          // ignore
        }
        applyTranslations();
      });
    }

    const dropdowns = document.querySelectorAll(".nav-dropdown");
    function closeAllDropdowns(except) {
      dropdowns.forEach((dd) => {
        if (dd !== except) {
          dd.classList.remove("is-open");
          const btn = dd.querySelector(".nav-dropdown-trigger");
          if (btn) btn.setAttribute("aria-expanded", "false");
        }
      });
    }

    dropdowns.forEach((dd) => {
      const trigger = dd.querySelector(".nav-dropdown-trigger");
      if (!trigger) return;
      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = !dd.classList.contains("is-open");
        closeAllDropdowns(dd);
        dd.classList.toggle("is-open", willOpen);
        trigger.setAttribute("aria-expanded", willOpen ? "true" : "false");
      });
      dd.querySelectorAll(".dd-link").forEach((link) => {
        link.addEventListener("click", () => closeAllDropdowns(null));
      });
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".nav-dropdown")) {
        closeAllDropdowns(null);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllDropdowns(null);
    });

    const menuBtn = document.getElementById("mobile-menu-btn");
    const drawer = document.getElementById("mobile-drawer");
    if (menuBtn && drawer) {
      menuBtn.addEventListener("click", () => {
        const open = drawer.classList.toggle("is-open");
        menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      drawer.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
          drawer.classList.remove("is-open");
          menuBtn.setAttribute("aria-expanded", "false");
        });
      });
    }
  }

  /* --------------------------------------------------------------------------
     首页全球航线图例与 SVG 航向联动高亮
     -------------------------------------------------------------------------- */
  function initMapRoutes() {
    const cards = document.querySelectorAll(".route-legend-card[data-route]");
    const groups = document.querySelectorAll(".route-group[data-route]");
    if (!cards.length || !groups.length) return;

    function highlightRoute(activeRoute) {
      groups.forEach((g) => {
        const r = g.getAttribute("data-route");
        if (!activeRoute) {
          g.classList.remove("is-dimmed", "is-highlighted");
        } else if (r === activeRoute) {
          g.classList.remove("is-dimmed");
          g.classList.add("is-highlighted");
        } else {
          g.classList.add("is-dimmed");
          g.classList.remove("is-highlighted");
        }
      });
    }

    cards.forEach((card) => {
      const route = card.getAttribute("data-route");
      card.addEventListener("mouseenter", () => highlightRoute(route));
      card.addEventListener("mouseleave", () => highlightRoute(null));
      card.addEventListener("focus", () => highlightRoute(route));
      card.addEventListener("blur", () => highlightRoute(null));
    });
  }

  /* --------------------------------------------------------------------------
     solutions.html: A/B/C 三大客群方案切换 + URL Hash 深链 + DDP 5步流程
     -------------------------------------------------------------------------- */
  function renderSegmentPanel(seg) {
    currentSegment = seg;
    const tabs = document.querySelectorAll(".segment-tab");
    if (!tabs.length) return;

    tabs.forEach((btn) => {
      const active = btn.getAttribute("data-segment") === seg;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    const mapping = {
      "seg-badge": `segments.${seg}.badge`,
      "seg-title": `segments.${seg}.title`,
      "seg-industries": `segments.${seg}.industries`,
      "seg-p1": `segments.${seg}.p1`,
      "seg-p2": `segments.${seg}.p2`,
      "seg-p3": `segments.${seg}.p3`,
      "seg-s1": `segments.${seg}.s1`,
      "seg-s2": `segments.${seg}.s2`,
      "seg-s3": `segments.${seg}.s3`,
      "seg-d1": `segments.${seg}.d1`,
      "seg-d2": `segments.${seg}.d2`,
      "seg-d3": `segments.${seg}.d3`
    };

    Object.keys(mapping).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = t(mapping[id]);
    });
  }

  function applyLaneFromHash() {
    const hash = window.location.hash;
    if (hash === "#lane-a") renderSegmentPanel("a");
    else if (hash === "#lane-b") renderSegmentPanel("b");
    else if (hash === "#lane-c") renderSegmentPanel("c");
  }

  function initSegmentTabs() {
    const tabs = document.querySelectorAll(".segment-tab");
    if (!tabs.length) return;

    tabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        const seg = btn.getAttribute("data-segment") || "a";
        renderSegmentPanel(seg);
      });
    });

    applyLaneFromHash();
    window.addEventListener("hashchange", applyLaneFromHash);

    const consultBtn = document.getElementById("seg-consult-btn");
    if (consultBtn) {
      consultBtn.addEventListener("click", () => {
        const valMap = {
          a: "A类-福建出美",
          b: "B类-东南亚出美",
          c: "C类-出海设厂增值"
        };
        try {
          window.sessionStorage.setItem(
            SESSION_ASSESS_KEY,
            JSON.stringify({ segment: valMap[currentSegment] || "A类-福建出美" })
          );
        } catch (_) {
          // ignore
        }
      });
    }
  }

  function renderProcessStep(stepNum) {
    currentStep = stepNum;
    const buttons = document.querySelectorAll(".process-step-btn");
    if (!buttons.length) return;

    buttons.forEach((btn) => {
      const active = Number(btn.getAttribute("data-step")) === stepNum;
      btn.classList.toggle("is-active", active);
    });

    const numEl = document.getElementById("proc-detail-num");
    const titleEl = document.getElementById("proc-detail-title");
    const textEl = document.getElementById("proc-detail-text");

    if (numEl) numEl.textContent = t(`corridor.step${stepNum}Num`);
    if (titleEl) titleEl.textContent = t(`corridor.step${stepNum}Title`);
    if (textEl) textEl.textContent = t(`corridor.step${stepNum}Detail`);
  }

  function initProcessSteps() {
    const buttons = document.querySelectorAll(".process-step-btn");
    if (!buttons.length) return;
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        renderProcessStep(Number(btn.getAttribute("data-step")) || 1);
      });
    });
  }

  /* --------------------------------------------------------------------------
     tools.html: 2027 外国 IOR 与 CBP 合规风险自测 + 跨页带入联系表单
     -------------------------------------------------------------------------- */
  function buildAssessmentRecommendations(answers, level) {
    const isZh = currentLang === "zh";
    const recs = [];

    if (answers.q3 === "high" || answers.q3 === "med") {
      recs.push(
        isZh
          ? "立即由坦锐自有美国团队 + 持牌报关行协作核查现有 IOR 主体与 Continuous Bond 额度，制定 2027 年 1 月 5 日新规平滑切换方案。"
          : "Have Tanrui SCM's U.S. team and licensed U.S. customs broker audit your active IOR entity and Continuous Bond sizing ahead of the Jan 5, 2027 deadline."
      );
    } else {
      recs.push(
        isZh
          ? "对已梳理的 2027 IOR 方案进行美国端 POA 授权链与单证格式交叉压力测试，确保双备份通道随时可用。"
          : "Run an entry-level stress test on your 2027 IOR POA chain and bond setup to maintain a resilient backup lane."
      );
    }

    if (answers.q1 === "b" || answers.q1 === "c") {
      recs.push(
        isZh
          ? "建立东南亚工厂采购发票、BOM 清单、工艺工序记录与美国申报数据的“四单一致”证据链归档标准，从容应对 CBP 溯源核查。"
          : "Align overseas plant purchase invoices, BOMs, production logs, and U.S. customs filings under an audit-ready substantial transformation file."
      );
    } else if (answers.q2 === "fob") {
      recs.push(
        isZh
          ? "建议针对重点美国买家测算一套 DDP 门到门完税交付方案，在 2027 新规窗口期把被动 FOB 升级为主动赢单抓手。"
          : "Prepare a turnkey DDP landed-cost quote option for key U.S. buyers to convert 2027 IOR uncertainty into a competitive advantage."
      );
    } else {
      recs.push(
        isZh
          ? "按主力出美 SKU 建立 10 位 HTSUS 税号复核表与商业发票要素标准，拦截开船前的可避免申报偏差。"
          : "Standardize 10-digit HTSUS reviews and commercial invoice data fields prior to sailing to eliminate preventable holds."
      );
    }

    if (answers.q4 === "high" || answers.q4 === "med" || level === "high") {
      recs.push(
        isZh
          ? "启用发运前 72 小时单证预审与 5 年电子归档制度，明确遇 CBP 随机抽查或 CF-28 问询时的美国本土应急接口。"
          : "Implement a 72-hour pre-sailing document audit and 5-year entry archive with direct U.S.-based escalation for CBP inquiries."
      );
    } else {
      recs.push(
        isZh
          ? "预约 10 分钟线上对比测算，核对当前美西/美东港口清关时效与全链路 DDP 成本结构。"
          : "Schedule a 10-minute benchmark call to review U.S. port clearance lead times and end-to-end DDP landed costs."
      );
    }

    return recs;
  }

  function renderAssessmentResult(result) {
    const emptyEl = document.getElementById("assess-empty");
    const bodyEl = document.getElementById("assess-result-body");
    const pillEl = document.getElementById("risk-pill");
    const scoreEl = document.getElementById("score-number");
    const barEl = document.getElementById("score-bar-fill");
    const summaryEl = document.getElementById("assess-summary");
    const recsEl = document.getElementById("assess-recs");

    if (!emptyEl || !bodyEl) return;

    emptyEl.style.display = "none";
    bodyEl.classList.add("is-visible");

    pillEl.className = "risk-pill";
    if (result.level === "high") {
      pillEl.classList.add("is-high");
      pillEl.textContent = t("assess.levelHigh");
      barEl.style.backgroundColor = "#b42318";
      summaryEl.textContent = t("assess.summaryHigh");
    } else if (result.level === "med") {
      pillEl.classList.add("is-med");
      pillEl.textContent = t("assess.levelMed");
      barEl.style.backgroundColor = "#d97706";
      summaryEl.textContent = t("assess.summaryMed");
    } else {
      pillEl.classList.add("is-low");
      pillEl.textContent = t("assess.levelLow");
      barEl.style.backgroundColor = "#0e7c66";
      summaryEl.textContent = t("assess.summaryLow");
    }

    scoreEl.textContent = result.score + " / 100";
    barEl.style.width = result.score + "%";

    const recs = buildAssessmentRecommendations(result.answers, result.level);
    recsEl.innerHTML = "";
    recs.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      recsEl.appendChild(li);
    });
  }

  function initAssessment() {
    const form = document.getElementById("assess-form");
    if (!form) return;

    const progressCountEl = document.getElementById("assess-progress-count");
    const progressFillEl = document.getElementById("assess-progress-fill");
    const errorEl = document.getElementById("assess-error");
    const resetBtn = document.getElementById("assess-reset-btn");
    const applyBtn = document.getElementById("apply-assess-btn");
    const names = ["q1", "q2", "q3", "q4", "q5"];

    function updateProgress() {
      let answered = 0;
      names.forEach((name) => {
        if (form.querySelector(`input[name="${name}"]:checked`)) answered += 1;
      });
      if (progressCountEl) progressCountEl.textContent = `${answered} / 5`;
      if (progressFillEl) progressFillEl.style.width = `${(answered / 5) * 100}%`;

      form.querySelectorAll(".option-label").forEach((lbl) => {
        const inp = lbl.querySelector("input");
        lbl.classList.toggle("is-selected", Boolean(inp && inp.checked));
      });
      if (answered === 5 && errorEl) errorEl.style.display = "none";
    }

    form.addEventListener("change", updateProgress);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const answers = {};
      for (const name of names) {
        const el = form.querySelector(`input[name="${name}"]:checked`);
        if (!el) {
          if (errorEl) errorEl.style.display = "block";
          return;
        }
        answers[name] = el.value;
      }
      if (errorEl) errorEl.style.display = "none";

      let score = 20;
      score += answers.q1 === "c" ? 18 : answers.q1 === "b" ? 14 : 10;
      score += answers.q2 === "ddp" ? 14 : answers.q2 === "cif" ? 10 : 8;
      score += answers.q3 === "high" ? 26 : answers.q3 === "med" ? 16 : 6;
      score += answers.q4 === "high" ? 22 : answers.q4 === "med" ? 13 : 4;
      score += answers.q5 === "high" ? 10 : answers.q5 === "med" ? 6 : 3;
      score = Math.min(98, Math.max(22, score));

      const level = score >= 68 ? "high" : score >= 45 ? "med" : "low";
      lastAssessmentResult = { score, level, answers };
      renderAssessmentResult(lastAssessmentResult);
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        form.reset();
        lastAssessmentResult = null;
        updateProgress();
        const emptyEl = document.getElementById("assess-empty");
        const bodyEl = document.getElementById("assess-result-body");
        if (emptyEl) emptyEl.style.display = "block";
        if (bodyEl) bodyEl.classList.remove("is-visible");
        if (errorEl) errorEl.style.display = "none";
      });
    }

    if (applyBtn) {
      applyBtn.addEventListener("click", () => {
        if (!lastAssessmentResult) return;
        const segMap = {
          a: "A类-福建出美",
          b: "B类-东南亚出美",
          c: "C类-出海设厂增值"
        };
        const levelLabel =
          lastAssessmentResult.level === "high"
            ? t("assess.levelHigh")
            : lastAssessmentResult.level === "med"
            ? t("assess.levelMed")
            : t("assess.levelLow");
        const noteText =
          currentLang === "zh"
            ? `[2027 IOR自测结果] 风险指数 ${lastAssessmentResult.score}/100（${levelLabel}）；条款=${lastAssessmentResult.answers.q2.toUpperCase()}。希望预约 10 分钟合规风险体检。`
            : `[2027 IOR Self-Check] Risk Score ${lastAssessmentResult.score}/100 (${levelLabel}); Terms=${lastAssessmentResult.answers.q2.toUpperCase()}. Requesting a 10-min compliance review.`;

        try {
          window.sessionStorage.setItem(
            SESSION_ASSESS_KEY,
            JSON.stringify({
              segment: segMap[lastAssessmentResult.answers.q1] || "A类-福建出美",
              notes: noteText
            })
          );
        } catch (_) {
          // ignore
        }
        window.location.href = "contact.html#booking";
      });
    }
  }

  /* --------------------------------------------------------------------------
     FAQ 手风琴
     -------------------------------------------------------------------------- */
  function initFaq() {
    const items = document.querySelectorAll(".faq-item");
    if (!items.length) return;
    items.forEach((item) => {
      const btn = item.querySelector(".faq-btn");
      if (!btn) return;
      btn.addEventListener("click", () => {
        const isOpen = item.classList.contains("is-open");
        items.forEach((other) => {
          other.classList.remove("is-open");
          const ob = other.querySelector(".faq-btn");
          if (ob) ob.setAttribute("aria-expanded", "false");
        });
        if (!isOpen) {
          item.classList.add("is-open");
          btn.setAttribute("aria-expanded", "true");
        }
      });
    });
  }

  /* --------------------------------------------------------------------------
     contact.html: 预约表单、跨页预填、邮件直发（anna@ + cc sale@）与 CSV 导出
     -------------------------------------------------------------------------- */
  function csvEscape(val) {
    const s = String(val || "").replace(/\r?\n/g, " ");
    if (/[",]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function formatSegmentLabel(segVal) {
    const segKeyMap = {
      "A类-福建出美": "contact.fSegmentA",
      "B类-东南亚出美": "contact.fSegmentB",
      "C类-出海设厂增值": "contact.fSegmentC"
    };
    return segKeyMap[segVal] ? t(segKeyMap[segVal]) : segVal;
  }

  function renderLeadSummary(record) {
    const summaryPre = document.getElementById("lead-summary-pre");
    const mailtoBtn = document.getElementById("lead-mailto-btn");
    const successBox = document.getElementById("lead-success-box");
    if (!summaryPre || !successBox) return;

    const localizedSegment = formatSegmentLabel(record.segment);
    const lines =
      currentLang === "zh"
        ? [
            `【坦锐供应链 Tanrui SCM 合规预约摘要】`,
            `公司名称：${record.company_name}`,
            `联系人：${record.contact_person}`,
            `出货路径：${localizedSegment}`,
            `行业产品：${record.industry || "待补充"}`,
            `联系方式：${record.channel}`,
            `电子邮箱：${record.email || "未填"}`,
            `需求说明：${record.notes || "申请《2027 外国 IOR 新规自查清单》与 10 分钟体检"}`
          ]
        : [
            `[Tanrui SCM Compliance Review Request]`,
            `Company: ${record.company_name}`,
            `Contact: ${record.contact_person}`,
            `Lane: ${localizedSegment}`,
            `Industry/Products: ${record.industry || "TBD"}`,
            `Phone/WeChat/WA: ${record.channel}`,
            `Email: ${record.email || "N/A"}`,
            `Notes: ${record.notes || "Requesting 2027 Foreign IOR Checklist & 10-min review"}`
          ];

    const summaryText = lines.join("\n");
    summaryPre.textContent = summaryText;
    successBox.classList.add("is-visible");

    if (mailtoBtn) {
      const toEmail = cfg.mainEmail || "anna@tanruiscm.com";
      const ccEmail = cfg.salesEmail || "sales@tanruiscm.com";
      const subject = encodeURIComponent(
        currentLang === "zh"
          ? `【坦锐官网咨询】${record.company_name} - ${record.segment}`
          : `[Tanrui SCM Website Inquiry] ${record.company_name}`
      );
      const body = encodeURIComponent(summaryText);
      mailtoBtn.href = `mailto:${toEmail}?cc=${encodeURIComponent(ccEmail)}&subject=${subject}&body=${body}`;
    }
  }

  function initLeadForm() {
    const form = document.getElementById("lead-form");
    if (!form) return;

    // 接收来自 tools.html / solutions.html 的跨页预填参数
    try {
      const prefillRaw = window.sessionStorage.getItem(SESSION_ASSESS_KEY);
      if (prefillRaw) {
        const prefill = JSON.parse(prefillRaw);
        const segEl = document.getElementById("f-segment");
        const notesEl = document.getElementById("f-notes");
        if (segEl && prefill.segment) segEl.value = prefill.segment;
        if (notesEl && prefill.notes) notesEl.value = prefill.notes;
        window.sessionStorage.removeItem(SESSION_ASSESS_KEY);
      }
    } catch (_) {
      // ignore
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const record = {
        company_name: (document.getElementById("f-company").value || "").trim(),
        contact_person: (document.getElementById("f-person").value || "").trim(),
        segment: document.getElementById("f-segment").value,
        industry: (document.getElementById("f-industry").value || "").trim(),
        channel: (document.getElementById("f-channel").value || "").trim(),
        email: (document.getElementById("f-email").value || "").trim(),
        notes: (document.getElementById("f-notes").value || "").trim()
      };

      lastLeadRecord = record;
      renderLeadSummary(record);

      if (cfg.webhookUrl) {
        try {
          await fetch(cfg.webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(record)
          });
        } catch (_) {
          // fallback cleanly
        }
      }
    });

    const copyBtn = document.getElementById("lead-copy-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const pre = document.getElementById("lead-summary-pre");
        if (!pre) return;
        try {
          await navigator.clipboard.writeText(pre.textContent);
          copyBtn.textContent = t("contact.btnCopied");
          window.setTimeout(() => {
            copyBtn.textContent = t("contact.btnCopy");
          }, 2000);
        } catch (_) {
          const range = document.createRange();
          range.selectNodeContents(pre);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        }
      });
    }

    const csvBtn = document.getElementById("lead-csv-btn");
    if (csvBtn) {
      csvBtn.addEventListener("click", () => {
        if (!lastLeadRecord) return;
        const headers = [
          "company_name",
          "region",
          "industry",
          "contact_person",
          "phone",
          "email",
          "wechat",
          "whatsapp",
          "website",
          "address",
          "bio_or_notes",
          "source_channel"
        ];
        const row = [
          lastLeadRecord.company_name,
          lastLeadRecord.segment,
          lastLeadRecord.industry,
          lastLeadRecord.contact_person,
          lastLeadRecord.channel,
          lastLeadRecord.email,
          lastLeadRecord.channel,
          lastLeadRecord.channel,
          "",
          "",
          lastLeadRecord.notes || "Website 2027 IOR & DDP Audit Request",
          "Tanrui-Website"
        ];
        const csvContent =
          "\uFEFF" +
          headers.join(",") +
          "\n" +
          row.map(csvEscape).join(",") +
          "\n";

        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `tanrui_inquiry_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      });
    }
  }

  /* --------------------------------------------------------------------------
     checklist.html: 自查清单交互勾选
     -------------------------------------------------------------------------- */
  function initChecklistPage() {
    const sheet = document.getElementById("checklist-sheet");
    if (!sheet) return;

    const checkboxes = sheet.querySelectorAll('input[type="checkbox"][data-cl-id]');
    const progressEl = document.getElementById("cl-progress-count");
    const resetBtn = document.getElementById("cl-reset-btn");
    const printBtn = document.getElementById("cl-print-btn");

    function loadState() {
      try {
        return JSON.parse(window.localStorage.getItem(STORAGE_CL_KEY) || "{}");
      } catch (_) {
        return {};
      }
    }

    function saveState(state) {
      try {
        window.localStorage.setItem(STORAGE_CL_KEY, JSON.stringify(state));
      } catch (_) {
        // ignore
      }
    }

    function syncProgress() {
      let checkedCount = 0;
      const state = {};
      checkboxes.forEach((cb) => {
        const id = cb.getAttribute("data-cl-id");
        state[id] = cb.checked;
        if (cb.checked) checkedCount += 1;
        const parent = cb.closest(".check-item");
        if (parent) parent.classList.toggle("is-checked", cb.checked);
      });
      if (progressEl) progressEl.textContent = `${checkedCount} / ${checkboxes.length}`;
      saveState(state);
    }

    const initialState = loadState();
    checkboxes.forEach((cb) => {
      const id = cb.getAttribute("data-cl-id");
      if (initialState[id]) cb.checked = true;
      cb.addEventListener("change", syncProgress);
    });
    syncProgress();

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        checkboxes.forEach((cb) => {
          cb.checked = false;
        });
        syncProgress();
      });
    }

    if (printBtn) {
      printBtn.addEventListener("click", () => window.print());
    }
  }

  function initBackHomeButton() {
    const btn = document.getElementById("back-home-btn");
    if (btn) {
      btn.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    const pageId = document.body.getAttribute("data-page");
    if (pageId === "home") {
      document.querySelectorAll('a[href="index.html"].nav-item-link').forEach((link) => {
        link.addEventListener("click", (e) => {
          if (window.scrollY > 10) {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        });
      });
    }
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderCarrierAdvisories(data) {
    const section = document.getElementById("carrier-advisories-section");
    if (!section || !data) return;

    const updatedEl = document.getElementById("advisories-updated-at");
    const stripEl = document.getElementById("corridor-advisories-strip");
    const gridEl = document.getElementById("blank-sailings-grid");
    const normalEl = document.getElementById("normal-carriers-bar");

    const isEn = currentLang === "en";
    if (updatedEl) {
      const ts = (data.checked_at || data.synced_at || "").replace("T", " ").slice(0, 16);
      updatedEl.textContent = isEn ? `Last Verified: ${ts || "--"}` : `最近官网核查: ${ts || "--"}`;
    }

    const corridors = Array.isArray(data.global_corridor_advisories) ? data.global_corridor_advisories : [];
    if (stripEl) {
      stripEl.innerHTML = corridors
        .slice(0, 3)
        .map((item) => {
          const sev = String(item.severity || "MEDIUM").toLowerCase();
          const sevClass = sev === "high" ? "severity-high" : "severity-medium";
          const title = isEn ? item.title_en || item.title_zh || "" : item.title_zh || item.title_en || "";
          const detail = isEn
            ? item.detail_en || item.impacted_corridors || item.detail_zh || ""
            : item.detail_zh || item.detail_en || "";
          return `
            <article class="corridor-alert-card ${sevClass}">
              <div class="corridor-alert-top">
                <span class="corridor-alert-badge">${escapeHtml(item.severity || "INFO")}</span>
                <span class="corridor-alert-date">${escapeHtml(item.effective_date || "")}</span>
              </div>
              <h3 class="corridor-alert-title">${escapeHtml(title)}</h3>
              <p class="corridor-alert-detail">${escapeHtml(detail)}</p>
            </article>
          `;
        })
        .join("");
    }

    const updates = Array.isArray(data.carrier_updates) ? data.carrier_updates : [];
    const alertCarriers = [];
    const normalCarriers = [];

    updates.forEach((cu) => {
      const blanks = Array.isArray(cu.blank_sailings) ? cu.blank_sailings : [];
      const st = String(cu.status || "").toUpperCase();
      if (blanks.length > 0 || st.includes("BLANK") || st.includes("SUSPENSION") || st.includes("ALERT") || st.includes("CAPACITY_CONTROL")) {
        alertCarriers.push(cu);
      } else {
        normalCarriers.push(cu);
      }
    });

    alertCarriers.sort((a, b) => (b.blank_sailings ? b.blank_sailings.length : 0) - (a.blank_sailings ? a.blank_sailings.length : 0));

    if (gridEl) {
      gridEl.innerHTML = alertCarriers
        .map((cu) => {
          const blanks = Array.isArray(cu.blank_sailings) ? cu.blank_sailings : [];
          const hasBlank = blanks.length > 0;
          const badgeText = hasBlank
            ? isEn
              ? `BLANK SAILING (${blanks.length})`
              : `停航公告 (${blanks.length})`
            : isEn
            ? "CAPACITY / FEEDER WATCH"
            : "运力 / 支线提示";
          const summary = isEn ? cu.summary_en || cu.impacted_corridors || cu.summary_zh || "" : cu.summary_zh || cu.summary_en || "";
          const blankHtml = blanks
            .map((b) => {
              const parts = [b.service, b.vessel, b.voyage, b.week].filter(Boolean).join(" · ");
              return `<span class="blank-sailing-item">${escapeHtml(parts)}</span>`;
            })
            .join("");

          return `
            <article class="advisory-card ${hasBlank ? "has-blank" : ""}">
              <div class="advisory-card-head">
                <span class="advisory-carrier-name">${escapeHtml(cu.carrier || cu.carrier_code || "")}</span>
                <span class="advisory-status-pill ${hasBlank ? "is-blank" : ""}">${escapeHtml(badgeText)}</span>
              </div>
              <p class="advisory-summary">${escapeHtml(summary)}</p>
              ${blankHtml ? `<div class="blank-sailing-list">${blankHtml}</div>` : ""}
            </article>
          `;
        })
        .join("");
    }

    if (normalEl) {
      if (normalCarriers.length > 0) {
        const names = normalCarriers.map((c) => escapeHtml(c.carrier || c.carrier_code || "")).join(" · ");
        normalEl.innerHTML = isEn
          ? `<strong>Normal Operations / Regular Monitoring:</strong> ${names}`
          : `<strong>其余核查正常 / 常规监控船司：</strong>${names}`;
        normalEl.style.display = "";
      } else {
        normalEl.style.display = "none";
      }
    }
  }

  function initCarrierAdvisories() {
    const section = document.getElementById("carrier-advisories-section");
    if (!section) return;
    fetch("data/carrier-advisories.json", { cache: "no-store" })
      .then((resp) => {
        if (!resp.ok) throw new Error("Failed to load carrier advisories");
        return resp.json();
      })
      .then((data) => {
        carrierAdvisoriesData = data;
        renderCarrierAdvisories(data);
      })
      .catch(() => {
        section.style.display = "none";
      });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initNavigationAndLang();
    initBackHomeButton();
    initCountdown();
    initMapRoutes();
    initSegmentTabs();
    initProcessSteps();
    initAssessment();
    initFaq();
    initLeadForm();
    initChecklistPage();
    initCarrierAdvisories();
    applyTranslations();
  });
})();
