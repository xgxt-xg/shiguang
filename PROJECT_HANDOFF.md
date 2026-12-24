# 食光签项目交接

## v2.4.1 维护基线

[代码](https://github.com/xgxt-xg/shiguang) · [网站](https://shiguang-1vw.pages.dev/) · [发布](https://github.com/xgxt-xg/shiguang/releases/latest) · [安卓工作流](https://github.com/xgxt-xg/shiguang/actions)

React 19、TypeScript、Vite 7、Tailwind 4、Capacitor 8。无自建后端，在线 AI 由用户主动配置。单文件 dist/index.html 与 PWA dist-web/ 共用业务源码。Cloudflare Pages 从 main 执行 npm run build:web，Node 22。安卓使用 JDK 21、SDK 36 和 dist-web，包名 com.shiguang.eatwhat，版本码由 20300 加工作流运行编号得到。

- 原有 in0–39、out0–23 固定在前 64 位。新增 in40–159、out24–95。预置菜和封面一对一。src/data/ 的行包含显式编号。新增批次要同步维护 store.ts、自动测试和工作流的封面总数校验。
- 美食库和弹窗用 Paged.tsx 分批挂载。搜索和全选针对完整结果。全站已移除原生 `<select>`，统一采用 `src/Select.tsx`（点击下方展开横向滑动胶囊）与 `Stepper`（份量步进）。
- PWA 按内容摘要分版，只预缓存 15 项核心资源，菜图按需缓存并支持弱网自动重试与转盘占位；「足迹 → 数据管理」提供一键缓存全部 256 张封面入口。版本切换后未访问的菜图需要联网一次。
- v2.4.0 起安卓切换到长期正式签名，v2.4.1 沿用同一签名支持直接覆盖升级；v2.3 Debug 旧用户仍须先导出并核对备份。工作流在标签构建中禁止缺失凭据时回退 Debug。签名库独立保管，仓库只记录公钥证书指纹。
- tests/catalog.mjs 负责菜库、异常存档和分页；workflow、extras、web 及其引用模块覆盖主流程。v1、v21、v22、v23 为隔离测试存档，v2.0 在测试中构造。安卓返回和分享、麦克风、在线 AI 有模拟覆盖，不能据此宣称真机验收。

## 已知限制及后续

- 照片仍保存在 localStorage，容量因环境而异。异常存档会保护原记录并停用误导性导出，尚无损坏文件自动修复。建议下一步评估可回滚的图片独立存储。
- Web、单文件和安卓存储相互独立。历史菜谱内容优先保留，用户主动恢复推荐时才会采用新版配方。
- 首次换签后建议在实际安卓设备复查导入、返回、分享和下一版覆盖安装。后续按用户反馈排期。
