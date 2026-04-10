# BWIKI 赛马娘站 · 链接备忘

基础 URL：`https://wiki.biligame.com/umamusume/`

## 与一览相关的常用条目（标题需以站内实际为准）

- 简中赛马娘一览：`%E7%AE%80%E4%B8%AD%E8%B5%9B%E9%A9%AC%E5%A8%98%E4%B8%80%E8%A7%88`
- **简中比赛**（育成赛事：赛场、草泥、距离米数、内外道等）：[简中比赛](https://wiki.biligame.com/umamusume/%E7%AE%80%E4%B8%AD%E6%AF%94%E8%B5%9B) — 与 `simulator-workflow.md` 中赛道对准流程配合使用。
- 简中赛马娘图鉴、赛马娘一览、繁中/日服对应一览：从首页导航「马娘与协助卡」进入。

## WIKI 技术向（导出导航中出现）

以下名称来自页面侧栏，具体slug可在站内搜索：

- BWIKI编辑帮助  
- 赛马娘WIKI编辑教程  
- 赛马娘WIKI进阶开发  
- 赛马娘通用JS库  
- 赛马娘React开发指南  

用途：二次开发 WIKI 小工具、表格组件、数据展示；与游戏客户端逆向无关。

## 静态图床

- 主图床：`https://patchwiki.biligame.com/images/umamusume/`

## 简中赛道模拟器（外链工具）

- WIKI 说明页：[简中赛道模拟器](https://wiki.biligame.com/umamusume/%E7%AE%80%E4%B8%AD%E8%B5%9B%E9%81%93%E6%A8%A1%E6%8B%9F%E5%99%A8)（作者砂井里键；页面仅引用来源，**不含可读的模拟器源码**）。
- 实际页面：`http://race.wf-calc.net/`（Vue 应用 `uma-clock-emu`，主包为 `/js/app.*.js` + `chunk-vendors.*.js`，**高度压缩**，无随 HTML 附带的 source map）。
- 作者免责声明（工具内「注意事項」）：仅为目安；**实现较随意、数据精度不高**；**他马干扰（如ポジションキープ）未实装**；部分技能「像那么回事」处理；**适性不直接体现在下方补正后属性**；妨害被发动率等有简化假设。

结论：不宜把该站 JS 当作「官方或完备」规则来推导「某马在某赛道必然第几名」。更适合在站内填面板与技能做 **蒙特卡洛式参考**；严谨结论需对照游戏内机制与其它解包/攻略资料。

### 与 Skill 打包的启动器

- 同目录 **`simulator.html`**：浏览器打开即可跳转/嵌入 race.wf-calc（详见 `SKILL.md`「本 Skill 内置：赛道模拟器怎么用」）。
- **`simulator-workflow.md`**：截图 → 底稿 JSON → 只改 `status` 导入 → 再导出解读（给他人安装 Skill 时按此教流程）。
