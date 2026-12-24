# 食光签开发规范

- 始终使用中文沟通。先读 PROJECT_HANDOFF.md 和用户需求，核实 git status、分支、远端、标签与 Release。保留现有改动与历史交付包。没有明确授权不得推送生产或发布。
- src/App.tsx 负责导航和统一写入，model.ts 定义类型，store.ts 负责校验、迁移、过滤和合并。seed.ts 汇总 src/data/。组件沿用四套 CSS 主题变量，优先移动端与触屏，兼顾桌面和键盘。
- 保留 shiguang:1 和内部版本 2。旧版 38、64、256 的菜库水位与应用版本独立。固定已发布的 ID 和顺序，新增批次要更新迁移规则。已删除的菜不可补回，已改动的菜不可覆盖。保留菜单、周计划、库存、历史、照片、模板和偏好。读取失败不能写回默认数据。导出与日志严禁包含密钥。导入不接受备份中的 AI 配置。
- scripts/web.mjs 负责精简资源、清单、缓存版本与 _headers，scripts/sw.js 仅缓存同一作用域内列出的静态资源。安卓和单文件均不注册 SW。安卓系统分享和物理返回见 src/platform.ts。
- 推荐 Node 22。使用 npm ci 安装，依次执行 npm run build、npm run build:web、npm run check。第一个命令覆盖上级的食光签.html，先保留旧交付。安卓同时 npx cap sync android。所有回归限隔离环境，不可用真实用户数据做破坏性测试。数据变更新增迁移测试，视觉变更至少截图检查 360、390、1366 宽及四主题。区分模拟与真机。
- 正式发布前检查 diff、隐私、版本号、README、CHANGELOG、交接和旧版备份。推送 main 会部署正式网页，推送新 v* 标签会生成 APK 和 Release。不可覆盖历史标签。包名 com.shiguang.eatwhat，版本码必须递增，沿用同一正式签名。禁止提交签名库、密码和凭据。签名变化必须先提示用户导出 JSON 到应用外并验证。
- 发布时跟踪 Pages 与 Actions 至完成，核实网页断网使用、APK 包名、版本、签名及 SHA-256。更新工作目录的 HTML、源码 ZIP、PWA ZIP、APK 和 README。国内镜像需实际下载比对，未核实不得宣称可用。
