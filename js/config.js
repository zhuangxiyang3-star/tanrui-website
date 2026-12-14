/**
 * 坦锐供应链（Tanrui SCM）官网全局配置
 * =====================================
 * 说明：修改下方联系方式与业务参数后，全站页面、自查清单及表单导出将自动同步生效。
 */
(function (global) {
  "use strict";

  global.TANRUI_CONFIG = {
    brandZh: "坦锐供应链",
    brandEn: "Tanrui SCM",
    fullBrandZh: "坦锐供应链（Tanrui SCM）",
    fullBrandEn: "Tanrui SCM",

    // 官方域名与网址
    domain: "www.tanruiscm.com",
    siteUrl: "https://www.tanruiscm.com",

    // 2027年1月5日美国海关（CBP）外国 IOR 新规生效时间（美国东部标准时间 UTC-05:00）
    iorDeadlineISO: "2027-01-05T00:00:00-05:00",

    // 官方联系人与通信方式
    contactPersonZh: "庄先生（Brent）",
    contactPersonEn: "Brent Zhuang",
    roleZh: "美线 IOR 与 DDP 合规清关方案",
    roleEn: "U.S. IOR & DDP Compliance Solutions",

    landline: "+86 592 5668928",
    phone: "+86 13806063623",
    mainEmail: "anna@tanruiscm.com",
    salesEmail: "sales@tanruiscm.com",
    email: "anna@tanruiscm.com",
    wechat: "+86 13806063623",
    whatsapp: "+852 44266895",
    whatsappUrl: "https://wa.me/85244266895",

    // 服务覆盖区域展示
    originsZh: "中国（厦门/泉州/福州/莆田/漳州）· 越南 · 柬埔寨",
    originsEn: "China (Xiamen/Quanzhou/Fuzhou/Putian) · Vietnam · Cambodia",
    destinationsZh: "美西（LA / LB / Oakland）· 美东（NY / NJ / Savannah）全美门到门",
    destinationsEn: "U.S. West (LA / LB / Oakland) · U.S. East (NY / NJ / Savannah) Door-to-Door",

    // 可选：接入表单 Webhook 地址；留空则走前端摘要+邮件直发+CSV导出
    webhookUrl: "",

    // 可选：独立部署船期后端 API 地址（如 https://api.tanruiscm.com）；留空则自动探测同源 /api 或本地 8765 端口，无后端时降级为静态船期快照
    scheduleApiBase: ""
  };
})(window);
