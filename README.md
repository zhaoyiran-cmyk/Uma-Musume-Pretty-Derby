# Uma-Musume-Pretty-Derby

赛马娘相关工具集：**Cursor Agent Skill（BWIKI + wf-calc 工作流）** + **本地无头赛道模拟 CLI**（[urakagi/uma-clock-emu](https://github.com/urakagi/uma-clock-emu) / race.wf-calc.net 同源逻辑）。

**仓库**：<https://github.com/zhaoyiran-cmyk/Uma-Musume-Pretty-Derby>

## 1. Cursor Skill（仓库根目录）

面向 [Cursor](https://cursor.com) 的 **Agent Skill**：解读 BWIKI、简中育成面板与 wf-calc 导入导出 JSON。

**安装**：将仓库克隆后，把**根目录下** `SKILL.md`、`simulator-workflow.md`、`reference.md`、`simulator.html` 所在文件夹整体复制到：

- **Windows**：`%USERPROFILE%\.cursor\skills\umamusume-bwiki\`（文件夹名需为 `umamusume-bwiki`）
- **macOS / Linux**：`~/.cursor/skills/umamusume-bwiki/`

| 文件 | 作用 |
|------|------|
| `SKILL.md` | Skill 元数据与触发说明 |
| `simulator-workflow.md` | 截图 → 导出底稿 → 改 `status` → 再导入 |
| `reference.md` | BWIKI / 模拟器链接备忘 |
| `simulator.html` | 本地打开跳转 `race.wf-calc.net` |

## 2. 无头模拟 CLI（`uma-race-cli/`）

用 Playwright 驱动本地构建的 `uma-clock-emu/dist`，读入 wf-calc `version: 2` JSON，批量模拟并输出统计；支持 `--curve`、`compare-two.mjs` 等。详见 **[uma-race-cli/README.md](uma-race-cli/README.md)**。

```bash
# 可选：在本仓库根目录下克隆 urakagi/uma-clock-emu 为文件夹 uma-clock-emu 并构建 dist（与 CLI 默认 --dist 一致）
cd uma-race-cli
npm install
node simulate.mjs examples/aston-chukyo-1200.json --epochs 50
```

若 `uma-clock-emu` 不在默认路径，使用 `node simulate.mjs ... --dist /path/to/dist`（见 `uma-race-cli/README.md`）。

## 许可

见 [LICENSE](LICENSE)。BWIKI 与 `race.wf-calc.net` 内容为第三方站点，使用与引用时请遵守其各自说明与版权。

## 免责声明

本 Skill 仅聚合公开百科与第三方模拟器使用说明，**不**代表游戏官方；模拟器结果为参考，请勿当作竞技或付费决策的唯一依据。
