# uma-race-cli

在本地无头运行 [urakagi/uma-clock-emu](https://github.com/urakagi/uma-clock-emu)（与 `race.wf-calc.net` 同源）的赛道模拟：读入与网页 **インポート → このツールから** 相同的 JSON，输出多局统计 JSON。

## 前置

1. 克隆并安装模拟器前端（与 `uma-race-cli` 平级）：

   ```powershell
   cd e:\git\uma-clock-emu
   npm install
   $env:NODE_OPTIONS='--openssl-legacy-provider'
   npx vue-cli-service build --mode production
   ```

   Node 17+ 若不设 `NODE_OPTIONS`，生产构建会报 OpenSSL 错误。

2. 安装本 CLI 与 Chromium：

   ```powershell
   cd e:\git\uma-race-cli
   npm install
   npx playwright install chromium
   ```

## 用法

```powershell
cd e:\git\uma-race-cli
node simulate.mjs examples/agnes-dirt-mile.json --epochs 30
```

- `--epochs`：模拟次数（默认 50）。
- `--port`：静态服务端口（默认 8765）。
- `--dist`：自定义 `dist` 目录。
- `--route`：`champions-meeting`（默认，チャンミ）或 `team-race`（チーム競技場）。
- `--curve`：在输出 JSON 中附带 **最后一局** 的 `timeSec` / `positionM` / `speed` / `accel`（`accel = Δv/Δt`，15fps 前向差分）。可加 `--curve-out path.json` 另存曲线文件。

双马对比（单马模拟器无同场 1v1）：`node compare-two.mjs a.json b.json [--epochs 100]` — 两马各跑 N 局，用 N×N 完赛时间对估计谁更快（独立抽样，非同随机种子）。

三马对比：`node compare-three.mjs …`（同上，三文件）。

**2～9 马批量对比**：`node compare-many.mjs a.json b.json [c.json …] [--epochs 80]` — 每匹马各跑 N 局；输出全部两两 N×N 胜率、`winRateMatrix`、按平均时间的排序、以及 **Condorcet**（pairwise 胜率过半的对手个数，用于多马粗略排序）。

### 有没有「多马同场」？

**当前没有。** `uma-clock-emu` / `MixinRaceCore` 只有一套状态：`position`、`currentSpeed`、`sp`、`frames` 等，本质是 **单人时间试跑**（与游戏内 18 人赛的交互无关）。

与「队伍位置」相关的近似包括：

- **`randomPosition`**：控制技能在「早段 / 中后段」等 **区段随机**，不是真实名次。
- **`leadCompetition`**：模拟领放争先带来的额外 SP 消耗等，仍是单马方程上的修正。

因此 `compare-two` / `compare-three` / `compare-many` 的 N×N 比较是 **独立随机环境下的时间分布对比**，不是同随机种子下的同场对决。

若要做 **真·多马同场（例如最多 9 匹）**，需要 **fork 模拟器** 或 **自建赛道积分器**：对每匹马复制一套速度与 SP 推演，并增加共享的「占位 / 超车 / 技能队位条件」模型；工作量与公式可见性都远大于现有 CLI。

### 同场（环境层）— 已部分实现

本仓库配套的 **补丁** 写在 `uma-clock-emu` 的 `MixinRaceCore.vue` + `MixinSkills.vue`：

- **每一回合**一次 `season` / `weather`，多马共用。
- **交错步进**：全局「帧」上九马各前进一步；每步前按当前 **position** 排序得到名次 **1=最前**，写入 `_injectedPackOrder` / `_injectedPackSize`。
- **名次注入**：技能条件里若出现 `order`、`order_rate`（`skillData` 里多数技能未声明这两项，与游戏金技 JSON 一致的可逐步加），则按注入判定；**未注入（单马模式）时这两项条件仍视为满足**，保持旧行为。
- `order_rate` 近似为 \((\mathrm{order}-1)/(\mathrm{N}-1)\times100\)（`N=1` 时不注入）。

仍 **无** 互阻、侧方阻塞等物理。

1. 重新构建 **已含补丁** 的 `uma-clock-emu/dist`（见上文 `vue-cli-service build`）。
2. 准备 bundle：`examples/chukyo-1200-samefield-3.json` 为示例（`version: 1`，`horses` 为最多 9 份 v2 马 JSON，**track 必须完全相同**）。
3. 运行：

   ```powershell
   cd e:\git\uma-race-cli
   npm run same-field -- examples/chukyo-1200-samefield-3.json --epochs 20 --out out/same-field.json
   ```

输出含 `summary.rankingByMeanTime`、`roundsWonByLowestTime`（该回合内谁时间最短）、以及完整 `raw.samples`。`--out` 可选，写入 JSON 文件。若报错 `runMultiFieldEpochs missing`，说明当前 `dist` 不是打过补丁的版本。

模拟器侧除 `order` / `order_rate` 外，同场帧内还会注入 **`bashin_diff_infront` / `bashin_diff_behind`**（与前马/后马距离÷2.5m）、**`near_count`**（2.5 马身内有马数）、**`blocked_front`**（前距≤1 马身为 1）、**`blocked_side_continuetime`**（近邻≥2 时记 2 秒量级）、**`change_order_onetime`**（相对上一帧名次变差为负），供 `conditions` 里声明了对应键的技能使用。

标准输出为 JSON：`summary` 含 `raceTime.avg`、`maxSpurtRate`、`samples` 等。

`selectedUnique` 须为 **固有技能在数据里的数字 `id`**（与页面下拉框一致），或 `null` 表示不携带固有；不要用 i18n 文案（例如「なし／発動しない」）。无固有时建议 `uniqueLevel: 0`。

## 与 Cursor / AI 配合

1. 你把 **马娘参数 + 赛道** 写成 `input.json`（或让 AI 生成）。
2. 在终端执行 `node simulate.mjs input.json`。
3. 将打印的 JSON 贴回对话，由 AI 解读。

AI 无法在你电脑上自动执行命令时，仍由你本地跑一行即可。

## 许可

模拟器逻辑版权归 urakagi/uma-clock-emu 作者；请遵守其仓库许可。
