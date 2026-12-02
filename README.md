# 回溯 · 视频 A-B 循环

在 B 站、YouTube 或任意网页视频上框选 A、B 两个时间点，让视频只在这段区间内循环；支持把区间保存为 MP3。

![界面预览](store-assets/screenshots/01-panel.png)

> 截图为本地演示页示意，实际界面一致。

## 功能

- **A-B 循环**：快捷键 `[` / `]` 打点，`\` 开关循环；也可用按钮取当前时间、拖拽时间轴手柄、精确输入 `03:12.4` 或 `+2.5` 相对微调
- **多站点支持**：B 站（含番剧、分 P）、YouTube（watch / Shorts / 直播页会自动识别为不支持）、任意有原生 `<video>` 的网页（手动启用）
- **精确回跳**：逐帧检测 + 倍速预判，后台标签页用 `timeupdate` 兜底，切走窗口听歌也能继续循环
- **保存为 MP3**：录制 A→B 的音频，本地编码为 MP3；导出前自动在 A/B 附近寻找静音间隙，裁掉上一首尾巴和下一首开头，并做 30ms 淡入淡出
- **记忆**：按视频（BV 号 + 分 P / YouTube video id / 页面 URL）记住 A、B 与开关状态
- **轻量界面**：面板可拖拽、可收成贴右边缘的小球；全屏播放时自动迁移进全屏容器

## 安装

### 商店安装

Edge Add-ons：上架审核中，通过后会在 README 顶部补充链接。

### 本地加载（开发者模式）

1. 下载本仓库（或 Releases 里的 `ab-loop-x.y.z.zip` 并解压）
2. Chrome 打开 `chrome://extensions`，Edge 打开 `edge://extensions`
3. 打开「开发者模式 / Developer mode」
4. 点「加载已解压的扩展程序 / Load unpacked」，选择 `ab-loop-extension` 文件夹（解压后的 zip 根目录）
5. 打开 B 站或 YouTube 视频页，右上角出现面板

## 使用

| 操作 | 说明 |
| --- | --- |
| `[` | 把当前播放位置设为 A |
| `]` | 把当前播放位置设为 B |
| `\` | 开启 / 暂停循环 |
| `Shift + 方向键` | 焦点在输入框时微调 0.1s |

- 只设 A 不设 B 时，循环到视频结束再回到 A
- 「自动对齐首尾」开启后，导出 MP3 时会尝试把裁剪点吸附到歌曲真正的开始/结束；找不到明确静音间隙时保留你框的区间
- 支持任意网页：点扩展图标 → 「在当前页面启用回溯」。仅对页面里直接存在的 `<video>` 生效，跨域 iframe 内嵌播放器（如部分 Vimeo 嵌入）无法访问
- 直播、DRM 视频不支持

## 隐私

- 不收集、不上传任何数据，无网络请求、无统计、无账号
- A/B 与设置保存在本机 `chrome.storage.local`
- 可选的「记录边界修正样本」只记录时间戳（最多 500 条），用于评估自动对齐效果，可在 popup 中关闭或清除
- 详见 [privacy.html](privacy.html)

## 已知限制

- 自动对齐基于能量/静音间隙，连续串烧、DJ mix、现场掌声、交叉淡入淡出等场景可能提示「未发现明显间隙」，此时保留原区间
- YouTube 广告播放期间打点会记到广告时长上，建议等正片开始
- 导出的 MP3 是实时录制，区间多长就录多久；导出期间请保持播放
- 不同清晰度/分片的 seek 延迟不同，极少情况下回跳会多播一点

## 开发

```
ab-loop-extension/
├─ manifest.json
├─ content/
│  ├─ adapters/        # bilibili / youtube / generic / common
│  ├─ core/            # engine（循环）、boundary（边界对齐）、exporter（MP3）
│  ├─ ui/overlay.js    # 悬浮面板（Shadow DOM）
│  └─ entry.js         # 生命周期、状态持久化
├─ popup/              # 工具栏弹窗
├─ vendor/lame.min.js  # MP3 编码（LGPL-3.0，见 vendor/LAMEJS-LICENSE.md）
└─ icons/
```

无构建步骤，改完代码在扩展管理页点「刷新」即可。核心逻辑都是纯函数或与 DOM 解耦的模块，便于单独测试。

## 协议与声明

- 代码以 [MIT](LICENSE) 协议开源
- 本项目与哔哩哔哩、YouTube 无任何隶属关系；请仅用于个人学习与片段复听，遵守目标网站的服务条款与版权规定
- 第三方组件许可见 [vendor/LAMEJS-LICENSE.md](ab-loop-extension/vendor/LAMEJS-LICENSE.md)
