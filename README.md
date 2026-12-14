# 坦锐供应链（Tanrui SCM）官方网站

零外部 CDN 依赖、支持中英双语一键切换（`中文 / EN`）的 **坦锐供应链（Tanrui SCM）** 官方网站，目标域名 `www.tanruiscm.com`。

## 目录结构

```text
tanrui_website/
├── CNAME                        # 自定义域名绑定文件（www.tanruiscm.com）
├── index.html                   # 清爽首页（太平洋全球航线地图 + 三大航向 + 下拉导航）
├── solutions.html               # 解决方案（核心能力 + A/B/C 客群切换 + DDP 五步链路）
├── schedules.html               # 全球海运船期对话查询（中国 → 全球口岸全船东时刻表）
├── tools.html                   # 合规工具（2027 IOR 5 题风险自测 + 合规准则 + FAQ）
├── checklist.html               # 可打印 PDF《2027年1月5日外国 IOR 新规与 CBP 查验自查清单》
├── contact.html                 # 联系我们（厦门座机/手机/双邮箱 + 1 分钟在线预约）
├── README.md                    # 维护、域名绑定与静态部署说明
├── assets/
│   ├── tanrui-logo.png          # 透明底企业 LOGO
│   ├── world-map-pacific.png    # 太平洋视角全球地图底图
│   └── corridor-operations.png  # 合规质检与装柜作业视觉图
├── css/
│   └── styles.css               # 完整响应式、下拉菜单与打印样式系统
├── data/
│   ├── ports-index.json         # GitHub sea-ports + 中英文港名快照（静态降级可用）
│   └── schedules-snapshot.json  # 船期总表静态快照（与 Excel 总表同步）
└── js/
    ├── config.js                # 座机、手机、邮箱、域名与 Webhook/API 全局配置
    ├── i18n.js                  # 中英双语词典（zh / en）
    ├── app.js                   # 多页下拉菜单、倒计时、航线联动、自测与 CSV 导出逻辑
    └── schedules.js             # 对话式船期查询、船东筛选、CSV 导出与订舱带入逻辑
```

## 当前全局联系配置（`js/config.js`）

- 官方网站：`www.tanruiscm.com`
- 公司座机：`+86 592 5668928`
- 移动电话 / 微信：`+86 13806063623`
- WhatsApp：`+852 44266895`
- 主邮箱：`anna@tanruiscm.com`
- 业务邮箱：`sales@tanruiscm.com`

## 本地预览与合规质检

在工作区根目录运行本地一体化服务（含官网页面 + 全球船期后端 API + Excel 上传接口）：

```bash
./venv/bin/python tanrui_schedule_service/server.py
```

或仅启动纯静态预览（`schedules.html` 会自动降级使用 `data/*.json` 快照）：

```bash
python3 -m http.server 8765 --directory tanrui_website
```

修改任何文案后，在工作区根目录执行合规红线严检：

```bash
./venv/bin/python tanrui_lead_engine/scripts/2_compliance_guard.py \
  tanrui_website \
  tanrui_website/js/config.js \
  tanrui_website/js/i18n.js \
  tanrui_website/js/app.js \
  --strict
```

## 将 `www.tanruiscm.com` 绑定至静态托管并保留网易企业邮箱指南

由于您的域名 `tanruiscm.com` 正在使用**网易企业邮箱**（收发 `anna@tanruiscm.com` 与 `sales@tanruiscm.com`），绑定官网时只需确保**保留原有邮箱解析记录不动**即可做到零中断上线：

1. **部署静态站点**：将 `tanrui_website/` 目录部署到 Cloudflare Pages、Vercel、GitHub Pages（已内置 `CNAME` 文件）或国内阿里云/腾讯云静态托管，并在平台后台添加自定义域名 `www.tanruiscm.com`。
2. **在您的域名 DNS 管理后台（网易/阿里云/万网等）核对以下记录**：
   - **严禁删除或修改**现有的 `MX`、`TXT`（SPF/DKIM/DMARC）以及 `mail` / `pop` / `smtp` / `imap` 相关记录——这保证 `anna@tanruiscm.com` 和 `sales@tanruiscm.com` 邮件收发 100% 不受影响。
   - **新增或更新 `www` 记录**：记录类型选 `CNAME`，主机记录填 `www`，记录值填静态托管平台分配的域名（如 `<project>.pages.dev` 或 `cname.vercel-dns.com`）。
   - **可选根域名跳转**：若希望访问 `tanruiscm.com` 自动跳转到 `www.tanruiscm.com`，可在支持根域 CNAME/URL 显性转发的 DNS 服务商处配置 `@` → `https://www.tanruiscm.com`（切勿用带冲突的 `@` CNAME 覆盖 `MX` 记录）。
3. **开启 HTTPS**：待 DNS 生效（通常 5–15 分钟）后，在托管平台一键签发免费 SSL 证书，即实现 `https://www.tanruiscm.com` 安全访问。
