# 发布流程：GitHub + Edge

## 一、打包扩展

```powershell
# 在项目根目录执行
Compress-Archive -Path ab-loop-extension\* -DestinationPath dist\ab-loop-0.2.0.zip -Force
```

检查 zip：根目录必须直接是 `manifest.json`，不能多包一层文件夹。

## 二、发布到 GitHub

当前机器还没有安装 Git，先安装 [Git for Windows](https://git-scm.com/download/win)，然后：

```powershell
cd C:\Users\tianj\Documents\Trae-CN\temp_20261130_02
git init
git branch -M main
git add .
git commit -m "feat: 视频 A-B 循环扩展 v0.2.0（B站/YouTube/手动站点 + MP3 导出）"
```

在 GitHub 网页新建空仓库（不要勾选 README / .gitignore / License），然后：

```powershell
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

仓库建议：`ab-loop`，Description：

```
在 B 站、YouTube 或任意网页视频上框选 A-B 循环，支持导出 MP3 与自动对齐首尾。
```

Topics：`chrome-extension`、`edge-extension`、`ab-loop`、`video-loop`、`youtube`、`bilibili`、`productivity`

> 没有 Git 也可以：在 GitHub 网页用「Add file → Upload files」上传根目录文件。注意不要上传 `_assets/`、`dist/`、`.trae-html-share-packages/`、`video-ab-loop-report/`（已被 `.gitignore` 排除，网页上传需要手动跳过）。

## 三、开启 GitHub Pages（隐私政策 URL）

1. 仓库 → Settings → Pages
2. Source 选 `Deploy from a branch`，分支 `main`，目录 `/ (root)`
3. 保存后等待 1–2 分钟
4. 访问 `https://<用户名>.github.io/<仓库名>/privacy.html` 确认可打开
5. 把这个 URL 填到 Edge 商店的「隐私政策 URL」

## 四、创建 Release

1. 仓库 → Releases → Draft a new release
2. Tag 填 `v0.2.0`，标题 `v0.2.0 — B站 / YouTube / 手动站点`
3. 上传 `dist/ab-loop-0.2.0.zip`
4. 说明可直接复制 `CHANGELOG.md` 的 0.2.0 部分
5. 发布

## 五、提交 Edge 商店

按 [EDGE_SUBMISSION.md](EDGE_SUBMISSION.md) 填写。核心顺序：

1. Partner Center 注册（免费）
2. 上传 `dist/ab-loop-0.2.0.zip`
3. 粘贴名称、简介、详细描述
4. 上传 `store-assets/logo-300.png` 与两张截图
5. 填隐私政策 URL（上一步的 Pages 地址）、支持 URL（Issues）
6. 填权限理由与数据收集声明
7. Certification notes 粘贴审核步骤
8. 提交，等待审核（通常 1–7 天）

## 六、发布前检查清单

- [ ] `manifest.json` 版本号与 zip 文件名一致
- [ ] zip 解压后直接看到 `manifest.json`
- [ ] 在干净的用户配置里加载 zip 解压目录，B 站 / YouTube / 手动站点各测一次
- [ ] 关闭再打开浏览器，A/B 记忆仍能恢复
- [ ] 隐私政策 URL 可公开访问，内容与实际行为一致
- [ ] README 截图能正常显示
- [ ] 仓库里没有密钥、个人路径、测试脚本
- [ ] `vendor/LAMEJS-LICENSE.md` 已随扩展打包
- [ ] 商店文案没有出现「下载视频/音频」等表述
