# 贡献指南

欢迎提 Issue 和 PR。

## 开发

无需构建：修改 `ab-loop-extension/` 后在 `chrome://extensions` 或 `edge://extensions` 点「刷新」。

- `content/core/engine.js`：循环引擎（A/B、rAF 检测、后台兜底）
- `content/core/boundary.js`：边界对齐算法（纯函数，可单测）
- `content/core/exporter.js`：录制与 MP3 编码
- `content/adapters/`：站点适配器，新增站点时实现 `match / isPlayerPage / getKey / getTitle / findVideo / isLive`
- `content/ui/overlay.js`：Shadow DOM 面板

## 提交前

- 用 `node --check` 检查改动的 JS
- 至少手动验证：B 站、YouTube、一个普通站点
- 不要引入远程代码、统计脚本或全站 host 权限
- 涉及第三方库时，同时提交许可证说明
