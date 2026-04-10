---
name: umamusume-bwiki
description: >-
  Interprets 闪耀！优俊少女 / 简中赛马娘 data and Bilibili BWIKI (wiki.biligame.com/umamusume)
  layouts — character 一览 tables, stat growth %, 适性 grades, patchwiki image URLs, wiki tech
  docs, the bundled simulator launcher, wf-calc import/export JSON workflow, and vision-based
  mapping from 简中面板截图 to emulator status. Use when the user mentions 赛马娘、优俊少女、BWIKI、
  马娘一览、育成适性、简中比赛、赛道模拟器、面板截图、导入 JSON、エクスポート、或粘贴 WIKI/模拟器导出内容。
---

# 闪耀优俊少女 · BWIKI 数据解读

## 本 Skill 内置：赛道模拟器怎么用

**重要**：Cursor 的 Skill 正文无法在对话里「运行」网页模拟器；做法是本目录下的 **`simulator.html`** 作为**本地启动器**（外链 + 可选 iframe 嵌入）。

**用户操作**

1. 在资源管理器中打开本 Skill 目录（与 `SKILL.md` 同级），双击 **`simulator.html`**，用默认浏览器打开。  
2. Windows 也可在终端执行：  
   `start "" "%USERPROFILE%\.cursor\skills\umamusume-bwiki\simulator.html"`  
3. 页内提供：单马赛道 `http://race.wf-calc.net/`、团队路线 `#/team-race`、[简中赛道模拟器 WIKI 说明](https://wiki.biligame.com/umamusume/%E7%AE%80%E4%B8%AD%E8%B5%9B%E9%81%93%E6%A8%A1%E6%8B%9F%E5%99%A8)。若 iframe 空白，用页面顶部按钮新开标签页。

**代理（Agent）在对话中的行为**

- 用户说「打开赛道模拟器 / 用模拟器算一下」时：告知上述路径与 `start` 命令，并提醒结果为第三方参考、非官方精确解。  
- 不要把 wf-calc 输出当作游戏内必然结果；可与 BWIKI 数据解读章节中的适性、成长率说明一起用。

## 面板截图 → 模拟器参数 → 导出结果（给他人装 Skill 的核心流程）

完整步骤、字段对照表、JSON 修改规则见 **[simulator-workflow.md](simulator-workflow.md)**。代理须遵守：

1. **多模态**：用户上传育成面板截图时，读取五维与适性、跑法、调子（简中），映射到 wf-calc 的 `status` 字段（字符串与 `style`/`condition` 枚举见 workflow）。  
2. **赛道**：用户以**赛事名**（如菊花奖）为目标时，用 BWIKI [简中比赛](https://wiki.biligame.com/umamusume/%E7%AE%80%E4%B8%AD%E6%AF%94%E8%B5%9B) 查赛场、草泥、米数，指导用户在模拟器内选对下拉项后再 **エクスポート**；详见 [simulator-workflow.md](simulator-workflow.md)「赛道信息」节。  
3. **导入 JSON**：优先采用 **用户先从模拟器「エクスポート」的底稿**，代理 **只改写 `status`**（及用户明确要求的技能相关字段），**禁止编造 `track.location` / `track.course`**（非法会导致导入失败）。无底稿时输出 **手填对照表** + 上述选场步骤。  
4. **导出结果**：用户粘贴 **エクスポート** JSON 或「時計統計」截图时，解读均时、方差、冲刺相关指标，并再次提醒工具免责声明。  
5. **格式**：输出给用户的导入 JSON 须为 **可解析的纯 JSON**（代码块内无注释）。

## 范围与数据来源

- **游戏**：国服《闪耀！优俊少女》即 BWIKI 所称 **简中服**；与日服/繁中服版本进度可能不同，数值与角色实装以当前客户端为准。
- **社区百科**：[简中赛马娘一览](https://wiki.biligame.com/umamusume/%E7%AE%80%E4%B8%AD%E8%B5%9B%E9%A9%AC%E5%A8%98%E4%B8%80%E8%A7%88) 等页面由玩家维护；回答策略类问题时可引用其**结构**，具体数字需提醒用户以游戏内或最新 WIKI 修订为准。
- **版权**：`patchwiki.biligame.com` 资源为站点托管素材；勿批量镜像用于商业用途；工具脚本仅作个人学习/本地参考为宜。

## 「简中赛马娘一览」页面结构（来自 WIKI 导出）

每条马娘块通常包含：

1. **稀有度**：星标图片（导出里常显示为 `稀有度星.png` 重复文本）。
2. **立绘资源名**：如 `Chr icon 1001 100101 01.png` — 对应 WIKI / 游戏资源命名，可在 WIKI 文件站或条目内链查找完整 URL。
3. **卡面标题 + 姓名**：例如 `【特别追梦者】特别周`、加粗 **`特别周`**。
4. **五维成长率表**（百分比）：列依次为 **速度、耐力、力量、毅力、智力**；行为「初始成长倾向」，不是面板绝对值。
5. **适性表**（字母等级，常见 **S > A > B > C > D > E > F > G**，WIKI 用图标文件名如 `A图标.png`、`G图标.png` 表示）：
   - **场地**：草地、泥地  
   - **距离**：短距离、英里、中距离、长距离  
   - **跑法**：领跑、跟前、居中、后追  

解读适性时：将图标/字母与「场地—距离—跑法」对齐；**G** 通常表示极不适配该条件。

## 图片与静态资源 URL 规律

BWIKI 赛马娘站大量缩略图托管在：

`https://patchwiki.biligame.com/images/umamusume/thumb/<hash路径>/<filename>`

同一张图可能有不同缩略尺寸（URL 路径中含 `20px-`、`15px-` 等前缀）。需要高清原图时，在 WIKI 上打开图片页或使用「文件」页中的原始文件链接，不要假设 thumb URL 即最高分辨率。

**属性图标**（五维表头）导出中曾出现：

- 速度：`.../knrajlzdx7g33ljkkggdh2bdxk29gfv.png`
- 耐力：`.../k2cih7qi88b9qlok9qbnwhlgn6ux4es.png`
- 力量：`.../8nwu21vq07ml9lklkxmzhab3yzz8zy7.png`
- 毅力：`.../n806i4htrgmld0n0toqlbh83l18d7mh.png`
- 智力：`.../0hhxi9btqeucclwj0w7vzshlviuhgmi.png`

**适性字母图标**（示例）：

- A：`.../qaunotnzrwoymms6tdb0uowac8l1pkn.png`
- G：`.../st0ixzq3bhyraq8lpr7my3cuxry7dra.png`
- F：`.../qdw04af4g3ih2i4trjcx55fr6i1g3be.png`
- C：`.../120umowonl8eo542mo5qkza1v4h0245.png`

这些哈希可能随 WIKI 更新替换；以当前页面导出为准。

## 用户粘贴 WIKI 导出时的处理流程

1. 识别 **马娘姓名** 与 **卡名**（【】内）。
2. 读取 **五维成长 %**，用中文列名复述，避免把「成长率」说成「初始属性」。
3. 将 **适性** 整理成三行：场地 / 距离 / 跑法，每行输出等级。
4. 若用户要做配卡、剧本、赛程，说明：一览页只给基础适性与成长；详细技能、事件、固有加成需跳转 **赛马娘图鉴** 子页或育成专题页。

## 抓取说明（给代理自用）

- 纯 HTTP 抓取 `wiki.biligame.com` 列表页常只能得到导航壳，**表格正文可能依赖前端渲染**。
- 可靠做法：用户用浏览器「打印/PDF」、笔记导出、或复制 WIKI 的「查看源代码」/剪藏；你解析 **Markdown 或 HTML 导出**（如用户已提供的 `_______-0.md` 类文件）。

## 延伸阅读

WIKI 侧栏中的编辑与扩展文档（适合「代码/技术」向问题）：详见本目录 [reference.md](reference.md)。
