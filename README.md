# umamusume-bwiki — Cursor Agent Skill

面向 [Cursor](https://cursor.com) 的 **Agent Skill**：协助解读 Bilibili 赛马娘 BWIKI、简中育成面板与 [wf-calc / uma-clock-emu](http://race.wf-calc.net/) 赛道模拟器的导入导出 JSON 工作流。

**仓库**：<https://github.com/zhaoyiran-cmyk/Uma-Musume-Pretty-Derby>

## 安装（本机使用）

1. 克隆本仓库（或下载 ZIP 解压）。
2. 将整个文件夹复制到 Cursor 技能目录，**文件夹名保持 `umamusume-bwiki`**：
   - **Windows**：`%USERPROFILE%\.cursor\skills\umamusume-bwiki\`
   - **macOS / Linux**：`~/.cursor/skills/umamusume-bwiki/`
3. 重启 Cursor 或刷新 Skills 列表。

目录内应至少包含：`SKILL.md`、`simulator-workflow.md`、`reference.md`、`simulator.html`。

## 仓库内容

| 文件 | 作用 |
|------|------|
| `SKILL.md` | Skill 元数据与触发说明（YAML front matter + 正文） |
| `simulator-workflow.md` | 截图 → 导出底稿 → 改 `status` → 再导入 的逐步说明 |
| `reference.md` | BWIKI / 模拟器相关链接备忘 |
| `simulator.html` | 本地打开即可跳转或嵌入 `race.wf-calc.net` |

## 上传到 GitHub（你自己操作）

1. 在 GitHub 上 **New repository**（例如 `umamusume-bwiki`），不要勾选自动添加 README（本仓库已有）。
2. 在本地：

```bash
cd /path/to/umamusume-bwiki
git init
git add .
git commit -m "Initial commit: Cursor skill umamusume-bwiki"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

3. 可选：在仓库 **About** 里加话题 `cursor`, `agent-skills`, `umamusume`。

## 许可

见 [LICENSE](LICENSE)。BWIKI 与 `race.wf-calc.net` 内容为第三方站点，使用与引用时请遵守其各自说明与版权。

## 免责声明

本 Skill 仅聚合公开百科与第三方模拟器使用说明，**不**代表游戏官方；模拟器结果为参考，请勿当作竞技或付费决策的唯一依据。
