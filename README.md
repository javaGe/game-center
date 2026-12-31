# 大鱼专属游戏中心 (Dayu Game Center)

纯静态原生前端（HTML + CSS + Vanilla JS，零构建、无后端）PWA 游戏大厅，面向手机竖屏体验设计，部署在 `oci-phx-arm:/opt/game-center`（`https://game.xiaogedev.com`）。

## 目录结构

- `index.html`：大厅页面骨架（大厅 / 战绩 / 设置 + Liquid Glass 底部胶囊导航与弹窗）
- `games-registry.js`：统一游戏注册表（分类、卡片信息、SVG 图标、存档适配器、快捷入口、共享偏好同步与统一存档清理）
- `hub.js`：注册表驱动的大厅渲染、分类筛选、战绩统计与交互逻辑
- `hub.css`：深海极光 + Apple Liquid Glass 样式
- `games/<game-id>/`：各独立子游戏目录（返回大厅统一使用 `<a href="/">`）
- `scripts/deploy.ps1`：一键同步部署脚本（同步到 `oci-phx-arm:/opt/game-center` 并校验 SHA256 与 Nginx 响应）

## 如何新增一款游戏

1. 在 `games/<game-id>/` 下创建游戏页面（`index.html` 等静态文件），返回大厅链接指向 `/`。
2. 共享偏好键固定为 `dayu_game_center_prefs_v1`（包含 `nickname`、`soundEnabled`、`hapticEnabled`、`reserved`），游戏自身进度使用独立 `localStorage` 键（如 `<game-id>_save_v1`）。
3. 在 `games-registry.js` 的 `GAMES` 数组中新增一条游戏配置：
   - `id`、`title`、`shortDesc`、`category`（`puzzle` / `card` / `arcade`）、`featured`、`status`（`live` / `upcoming`）
   - `href`、`saveKey`、`artworkSvg`（SVG 内部 `<defs>` ID 建议加 `art-<id>-` 前缀避免冲突）
   - `getSummary(save)`：返回 `{ played, lobbyMeta, recordSub, progressPercent, metrics, highestLevel?, highlightScore? }`
   - 可选：`quickLinks`（自动挂载到设置页快捷入口）、`syncPrefsPatch`（把大厅音效/震动开关同步写入游戏存档）
4. 刷新 `index.html` 中的静态资源版本号参数（如 `?v=3.x`）以绕过 Nginx 1 小时缓存。

## 同步部署到 `oci-phx-arm`

先预览变更差异（不改动远端文件）：

```powershell
.\scripts\deploy.ps1 -DryRun
```

确认无误后执行同步部署（自动排除 `.git`、`scripts/`、`README.md` 等非站点文件，并执行远端 `rsync --delete` + SHA256 全量校验）：

```powershell
.\scripts\deploy.ps1
```
