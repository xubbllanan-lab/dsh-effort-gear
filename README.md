# Effort Gear（`dsh-effort-gear`）

把 **dsh-claude-style** 皮肤里原有的「推理等级 / 思考强度」滑块，替换成与 **Context Gear** 同风格的圆点条带 UI：杠杆左侧 5 行小圆点，条带内小点空间分布概率从左往右线性 **0% → 100%**，每个小圆点原地闪烁，**亮灭占空比就等于它所在位置的生成概率**（0% 从不亮、中间概率按该比例亮、100% 常亮），**闪烁频率随档位升高而加快**（最低档 `1.0Hz` → 最高档 `8.4Hz`），条带紧贴杠杆左沿零灰缝，磁吸滑行、落档撞击火星与回弹涟漪。

**从 v1.3.0 起，本插件为纯手动模式：Auto 思考强度功能已彻底移除。** 插件不再读取或改写任何 LLM 请求参数，不挂钩模型调用，不自动切换思考强度，目的是避免自动切档打穿提示词前缀缓存、造成重复计算与额外费用。**v1.3.1** 修复了杠杆前灰缝和 `Max` 标签偏心问题；**v1.3.3** 把小圆点改为随档位变频的闪烁，并且闪烁占空比 = 该位置的生成概率，所以任意一帧仍是从左往右 0% → 100% 的密度斜坡；**v1.3.4** 把滑块特效对齐 Context Gear：鼠标悬停底栏思考强度按钮**立即弹出**弹窗并让滑块爆发火星，落到**任意档位（含最低档 `Off`/`Low`）**都会撞击喷出该档位颜色、速度分级的差速火星。

> 这是一个 DSH 插件包（`dsh.bundle` 清单齐全），安装到 DSH profile 后会在启动时自动为同 profile 的 `dsh-claude-style` 皮肤打上补丁；不改 DSH 依赖，也不修改皮肤源码仓库。支持 `dsh-claude-style` **0.24.x** 与 **0.25.x**（Windows）。

## 界面预览（v1.3.4 最新实拍）

以下 **v1.3.4** 图片全部为真实窗口实拍，未拿旧版本截图充数（小点在闪烁中，截图是其中一帧；因为占空比=生成概率，这一帧依然保持左稀右密 0%→100%）：

- 图 1–4 为本机正式 DSH 桌面窗口实拍（`dsh-claude-style@0.25.0`，真实模型 `kimi-k3.2-flash`，6 档 `Off / Low / Medium / High / Xhigh / Max`）；
- 图 5 为隔离 DSH 实例中 7 档模型（`Off / Minimal / Low / Medium / High / Xhigh / Max`）的弹窗实拍，验证 7 档标签不重叠。

**1. 鼠标悬停底栏思考强度按钮 → 弹窗立即弹出，同时杠杆四周爆发火星（正式窗口实拍，无点击）：**

![v1.3.4 悬停立即弹出并爆发火星](./screenshots/v1.3.4-live-hover-open-sparks.png)

**2. 三档条带对比（Low / High / Max）——弹窗右上角没有 Auto 按钮，条带只在杠杆左侧并紧贴杠杆左沿，空间分布概率 0% → 100%，档位越高小点闪得越快，每到一个档位都撞击喷出差速火星（下方截图已过火星瞬间，火星为 0.25–1.5s 短命粒子）：**

- 左端小点分布概率为 0%（永不亮），越靠近杠杆越亮越常亮，紧贴杠杆左沿处小点概率 100%（常亮实心）。
- 每颗小点在自己位置上按档位频率亮/灭，**亮灭占空比 = 该位置的生成概率 p**（`stripBlinkOn(r,c,cyc,p)`：`p=0` 从不亮、`p=0.3` 一个周期里亮 30%、`p=1` 恒亮），每颗点相位独立，所以任一帧的空间密度仍跟随 0% → 100% 斜坡。频率：`Off` 1.0Hz、`Low` 1.84Hz、`Medium` 3.15Hz、`High` 4.71Hz、`Xhigh` 6.48Hz、`Max` 8.4Hz（6 档模型）。
- 条带全部是半径 `1.9px` 的小圆点；CSS `clip-path` 在杠杆左沿连续裁切，与杠杆 `translate` 同步写入，**杠杆前不留灰缝**；杠杆右侧是干净的灰色空槽，没有方块、左飞火箭或拖尾。

![v1.3.4 Low / High / Max 三档实拍拼图](./screenshots/v1.3.4-live-three-tiers.png)

**3. 正式窗口 High 档特写（2 倍裁剪，右上角只有默认按钮，无 Auto）：**

![v1.3.4 正式窗口 High 档弹窗实拍](./screenshots/v1.3.4-live-High-popover.png)

**4. 正式窗口弹窗 + 底栏同框实拍（思考强度显示手动档位 `Max`，旁边绿色的 `Auto •` 是 Context Gear 自己的按钮，注意区分）：**

![v1.3.4 正式窗口弹窗与底栏同框实拍](./screenshots/v1.3.4-live-bottom-ui.png)

纯底栏按钮特写（`kimi-k3.2-flash` + 手动 `Max` + Context Gear `Auto •`）：

![v1.3.4 正式窗口纯底栏按钮特写](./screenshots/v1.3.4-live-bottom-bar.png)

**5. 7 档模型弹窗实拍（`Off / Minimal / Low / Medium / High / Xhigh / Max`，无重叠、无 Auto）：**

![v1.3.4 七档模型弹窗实拍](./screenshots/v1.3.4-seven-levels-popover.png)

> **别认错按钮**：如果你开启 Context Gear 的 Auto，底栏会在「上下文长度」（如 `1M`）旁边显示 Context Gear 自己的绿色 `Auto •` 按钮。那是 Context Gear 的上下文窗口自动调节开关，**不是思考强度的 Auto**。Effort Gear 弹窗内已经没有任何 Auto 按钮，底栏思考强度位置只显示具体手动档位（如 `High`、`Max`）。

<details>
<summary>历史版本截图归档（v1.2.x 含已移除的 Auto 按钮 / v1.1.0 旧版点阵，仅存档，不代表当前版本）</summary>

以下图片属于历史版本，文件保留归档不删除，**其中出现的 `Auto` 胶囊与 Auto 功能在 v1.3.0 中已被彻底移除**。

**v1.2.1（当时为时间闪烁条带、杠杆前存在灰缝，均已在 v1.3.1 修复；弹窗右上角当时还有已移除的 Auto 胶囊）：**

![历史归档：v1.2.1 三档条带图](./screenshots/v1.2.1-ramp-three-tiers.png)

**v1.2.0 Auto 模式（已移除功能的历史实拍）：**

![历史归档：v1.2.0 Auto Max 弹窗](./screenshots/v1.2.0-auto-max.png)

![历史归档：v1.2.0 底栏 Auto](./screenshots/v1.2.0-live.png)

![历史归档：v1.2.0 真实问候请求](./screenshots/v1.2.0-live-request.png)

**v1.1.0 旧版点阵：**

![历史归档：v1.1.0 三档火星](./screenshots/v1.1.0-three-tiers.png)

![历史归档：v1.1.0 七档](./screenshots/v1.1.0-seven-levels.png)

![历史归档：v1.1.0 插件实拍](./screenshots/v1.1.0-live-plugin.png)

</details>

## 为什么移除思考强度 Auto（v1.3.0）

- 思考强度（`reasoning_effort` / 推理预算）会被编码进发给模型的提示词前缀（例如 DeepSeek 官方编码模板在第一条消息写入 `Reasoning Effort: ...`）。**提示词前缀一旦改变，从该位置往后的 KV 前缀缓存全部失效**，需要按未命中价格重算整段上下文；升档还会增加按 token 计费的思考输出。
- 按 token 计费的 API 上，缓存命中与未命中的输入单价相差很大（DeepSeek 官方高峰价 `deepseek-flash` 命中 `0.04 元/M`、未命中 `2 元/M`；`deepseek-v4-pro` 命中 `0.30 元/M`、未命中 `9.0 元/M`；Kimi K2.5 缓存命中 `¥0.70/M`、未命中 `¥4.00/M`），来回自动切档会反复重算前缀、推高输入费用和延迟。走套餐额度通道时不会按 token 直接扣现金，但同样会破坏缓存、拖慢响应并更快消耗套餐额度。
- 旧版 Auto 的启发式还存在误分类（例如「继续」两个字会被归为轻量闲聊而降档到 `low`），对写代码、长文档改稿这类高频短指令场景不友好。
- 因此 v1.3.0 选择**直接删除功能，而不是默认关开关**：删掉了 Auto 分类器、模型请求接缝包装、`/api/state` 与 `/api/set` 接口、弹窗 Auto 按钮与前端所有网络请求代码，从根上杜绝插件自动改思考档的可能。
- **注意边界**：手动点击切换档位同样会改变提示词前缀、让当次前缀缓存失效一次。要省缓存，正确做法是**一个会话尽量固定用一个思考档位**，需要换档时尽量在会话开头或新开一个会话再换，而不是一个长会话里频繁来回切。

### 关于 Context Gear 的 Auto（与本插件相互独立）

姊妹插件 [Context Gear](https://github.com/xubbllanan-lab/dsh-context-gear) 的 Auto 调整的是上下文窗口参数（含上下文窗口上限与单次输出上限 `maxTokens`），并带滞回规则；它**不改写提示词文本**，因此这类参数调整本身不会打穿提示词前缀缓存（更正：此前文档写成“只调 `maxTokens` 不调 `contextWindow`”不准确，特此修正）。Context Gear 的 Auto 是否保留/开启请在 Context Gear 仓库单独了解与设置，本仓库不包含 Context Gear 代码，也不对它的开关做任何干预。

## 功能

- **纯手动思考强度（v1.3.0 起，沿用至 v1.3.4）**：只渲染与替换滑块 UI；选档调用皮肤原生 `onPick`，最终走 DSH 原生 `session/selectModel`，插件不改写任何请求、不发任何前端网络请求。
- **任意档位数全部渲染**：档位从模型 `reasoning.efforts` 实时读取，不写死 4 档；Kimi `kimi-k3.2-flash` 6 档（`Off/Low/Medium/High/Xhigh/Max`）、7 档含 `Minimal` 模型均可点、标签不重叠。轨道下方保留可点击档位标签，也支持拖拽轨道与键盘 `←/→/Home/End`。
- **条带只在杠杆左边，空间分布概率 0% → 100%，小点随档位变频闪烁且占空比=生成概率，紧贴杠杆零灰缝**：5 行小圆点（半径 `1.9px`、列距 `5.5px`、行距 `5.0px`，Canvas ≥2x 超采样）从轨道左端铺到杠杆左沿。横坐标 `x` 处的小点生成概率 `p = stripDotProb(x, leftCx, clipRight)` 从左往右线性 `0% → 100%`（轨道左端首列格心处为 `0%`，杠杆左沿 `clipRight` 处为 `100%`）；**v1.3.3 起每颗小圆点原地按档位频率闪烁，亮灭占空比直接等于该位置的 `p`**（`stripBlinkOn(r, c, cyc, p)`：每点独立相位，`p=0` 从不亮、`p=0.3` 一个周期亮 30%、`p=1` 常亮实心；频率取 `freqForTier(n, i) = 1.0 + 7.4 × (i/(n−1))^1.35` Hz，最低档 1.0Hz、最高档 8.4Hz；闪烁周期按 `Hz × dt` 累积所以切档变频时相位连续不跳闪），因此**任意一帧的可见密度都跟随 0% → 100% 斜坡**，不再像 v1.3.2 那样统一 50% 亮灭把密度打成 0.5p。`prefers-reduced-motion` 下不闪烁，按固定空间哈希 `stripCellOn(r,c,p)` 静态显示（同样是 0% → 100% 概率）。纯色绘制、恒 `alpha=1`（切档时 220ms 颜色平滑过渡）。条带右边界通过 CSS `clip-path: inset(0 <rightInset>px 0 0)` 在杠杆左沿连续裁切，并与杠杆 `knob.style.translate` 在同一函数里用同一个 `knobX` 同时写入——静止和滑行途中都不留灰缝、不越过杠杆，杠杆右侧始终是干净的灰色空槽。`Off` 档为空，`Default` 档沿用原皮肤逻辑（此时杠杆隐藏，条带铺满轨道）。
- **没有左飞火箭 / 方块 / 拖尾**：旧版 V1 的飞行物、方块点、尾焰与残留全部删除；小圆点实色与档位高亮色一致（墨绿→青蓝→深蓝随档位渐变，暗色主题自动提亮），不再有深浅不一或半透明鬼影。
- **落档火星与 Context Gear 逐项对齐**：
  - 采用 Context Gear 三档 `IMPACT_BURST_SPEC` 锚点：**300K**（12 颗、10–20px、13–52px/s、绿色系）、**600K**（32 颗、20–36px、24–92px/s、青色系）、**1M**（64 颗、34–52px、35–130px/s、蓝色系）及各自 4 色 palette；**v1.3.4 起每个档位（含最低档 `Off`/`Low`）落到即喷火星**：最低档 = 300K 锚点、最高档 = 1M 锚点、中间档按档位序号线性插值（3 档模型正好落在 300K / 600K / 1M），档位越高火星数量、扩散距离、速度上限越大（档内速度 13–52 → 24–92 → 35–130px/s，约 4 倍速差，同一时刻有快有慢散成一片，不是等速圈）。
  - 火星是半径 `1.7px` 的小圆点，零重力直线、360° 分层方向、出生在杠杆轮廓 `tEdge = min(tX,tY) + 0..3px`，距离/速度各自乱序槽位铺开，`life = dist / speed`。
  - 层级与遮罩同 Context Gear：点阵 `z-index:1`、火星 canvas `z-index:0`、杠杆与档位标签 `z-index:2`；火星中心 3×3 邻域（先减去火星 canvas 的 24/44px 偏移再采样点阵遮罩）命中可见圆点即不绘制，不会盖在圆点与文字上。
  - 滑行：rAF 凸缓动 `0.28p + 0.72p²`，时长 `clamp(140 + dist*0.5, 150, 255)ms`；落定瞬间触发落档三件套——杠杆 WAAPI 回弹抖动（370ms）、3 层回弹涟漪环、火星喷发。
  - **v1.3.4 悬停即弹出 + 打开即爆发火星（对齐 Context Gear）**：补丁把原生思考强度弹窗的悬停计时器从 `100ms 开 / 100ms 关` 改为 **`0ms 立即开 / 280ms 关`**（与 Context Gear 的 280ms 收起一致），鼠标移到输入框底栏思考强度按钮上弹窗立刻出现；弹窗从关到开的瞬间，当前档位的杠杆立即爆发一组火星 + 回弹环 + 杠杆回弹抖动（不用先点档位）。
  - 尊重 `prefers-reduced-motion`：在减少动态效果偏好下关闭小点闪烁（改用固定空间哈希 `stripCellOn(r,c,p)` 静态显示，同样是 0% → 100% 生成概率）、火星喷发与杠杆回弹位移动效。
- **修复点击被旧状态取消**：dsh-claude-style 切换档位后外部状态会先回流一条旧档位，800ms 短保护窗忽略旧值回流，保证点击完整滑行并触发火星。

## 宿主 HTTP 接口（v1.3.4）

只保留一个只读健康检查（同源 / 回环 trust fence）：

- `GET /dsh-effort-gear/api/health` → `{ ok: true, version: "1.3.4", mode: "manual-only", auto: false, autoSupported: false, seam: "manual-only", ... }`
- 旧版的 `/dsh-effort-gear/api/state` 与 `/dsh-effort-gear/api/set` **已移除**（请求返回 405），即使向 `/api/set` 传 `{"auto": true}` 也不会开启任何自动模式。
- **老版本升级兜底**：如果从开着 Auto 的 v1.2.x 升级，若 profile 目录里残留 `.dsh-effort-gear/auto-state.json`，启动时**不会读取它**，而是直接改名归档为 `auto-state.retired-<时间戳>.json`（保留文件不删除，且永远无法恢复成自动开启）。包内也不再包含 `lib/auto.js`。

## 更新记录

- **v1.3.4（2026-12-31）**：**滑块特效与 Context Gear 对齐**：①**悬停立即弹出**：补丁把原生思考强度弹窗悬停计时器由 `Ht/la = 100ms/100ms` 改为 `0ms/280ms`（仅改思考强度弹窗自身的 `Ot(...)` 实例，行内锚点唯一），鼠标停在底栏思考强度按钮上弹窗立刻出现；②**打开弹窗即爆发火星**：`syncOpen()` 检测到弹窗 `data-open` 由关到开时立即执行落档三件套（杠杆回弹 370ms + 3 圈回弹环 + 火星），无需先点档位；③**任意档位都碰撞喷火星**：移除了 `tier <= 0` 的静默分支，`Off`/`Low` 等最低档也喷火星（最低档=300K 锚点 12 颗，最高档=1M 锚点 64 颗，中间线性插值），每档内速度按乱序槽位在 `vMin..vMax` 铺开形成约 4 倍速差的差速火星；④修正火星避让遮罩坐标：先减火星 canvas 的 `24/44px` 偏移再按 Context Gear 同款 3×3 邻域采样点阵遮罩，火星不再错位遮罩。`PATCH_REV` 升至 `1.3.4`，单元测试 15/15 通过；本机正式窗口实测悬停打开延迟 ≤1 帧（计时器 0ms）、悬停打开即出火星（33 帧非空）、离开约 310ms 收起，`Off/Low/Medium/High/Xhigh/Max` 逐档均出火星且峰值像素/最远距离逐档递增（Low 172px→Max 533px；最远 37.6px→70.2px）。
- **v1.3.3（2026-12-31）**：**修正闪烁语义：亮灭占空比 = 该位置的生成概率 p（0%→100%）**。v1.3.2 给所有出点统一 50% 亮灭，任一瞬间密度变成 0.5p，左侧低概率区会随机冒出点、梯度被打乱；v1.3.3 把 `stripBlinkOn(r,c,cyc,p)` 改为按 `cyc*p` 的脉冲宽度闪烁：`p=0` 永不亮、`p=0.3` 亮 30% 周期、`p=1` 常亮，每点相位独立，所以**任意一帧**的可见密度都是 0→100% 斜坡（隔离实例 10 分箱时间平均占用率 `0.03/0.13/0.24/0.34/0.44/0.54/0.64/0.75/0.85/0.95`，线性拟合 `R²=0.999`–`1.000`）；频率阶梯不变（1.0→8.4Hz，档位越高越快），`prefers-reduced-motion` 下改用固定空间哈希静态显示。`PATCH_REV` 升至 `1.3.3`（旧 `1.2.x`/`1.3.x` 补丁启动时自动从原版备份重打为 `1.3.3`）；单元测试 13/13 通过（`stripBlinkOn` 改为校验占空比=p、p=0 永不亮、p=1 常亮、单帧空间密度贴合 p）。

- **v1.3.2（2026-12-31）**：**小圆点改为闪烁，且档位越高闪得越快**：①空间占用概率规则不变（左端 0% → 杠杆左沿 100%，固定空间哈希决定哪些格出点）；②每个出点小圆点原地亮/灭闪烁（`stripBlinkOn`，每点独立相位的 50% 占空比方波），闪烁频率按档位从 `1.0Hz`（`Off`）逐档升到 `8.4Hz`（最高档），6 档 `kimi-k3.2-flash` 为 `Low 1.84 / Medium 3.15 / High 4.71 / Xhigh 6.48 / Max 8.4 Hz`；③闪烁时钟按 `Hz × dt` 累积周期，切档变频时相位连续；④`prefers-reduced-motion` 下不闪烁保持实心。**注：50% 占空比会让瞬时密度变成 0.5p，已于 v1.3.3 改为占空比=p。**

- **v1.3.1（2026-12-31）**：**修复条带“露灰地/闪烁坑洞”、杠杆前灰缝与档位标签偏心**：①小点改为 Context Gear 同款空间哈希占用（固定格位、空间分布概率从左往右 0%→100%、不随时间闪灭）并恒 `alpha=1` 纯色绘制，消除 v1.2.1–v1.3.0 时间占空比闪烁造成的随机黑洞与深浅斑块；②条带改用 CSS `clip-path` 在杠杆左沿连续裁切（与杠杆 `translate` 同函数同步写入），消除旧版按整列跳过留下的约 6.6px 灰缝与滑行整列跳变；③所有档位标签统一以杠杆档位中心居中（修复 `Max` 右对齐导致中心偏左约 4.2px 的问题），6/7 档标签中心偏移实测 0、两两 0 重叠。`PATCH_REV` 升至 `1.3.1`（旧 `1.2.x` / `1.3.0` 补丁启动时自动从原版备份重打为 `1.3.1`）；修正文档中 Context Gear Auto 参数描述不准确之处。

- **v1.3.0（2026-12-31）**：**彻底移除思考强度 Auto 功能**（删除 `lib/auto.js`、`tests/auto.test.mjs`、宿主 `llm.prepareCall` 包装与 `agent/pre-step` 监听、前端全部 Auto 按钮/CSS/网络代码与 `/api/state`、`/api/set` 接口），改为纯手动模式以消除自动切档导致的前缀缓存失效风险；老安装残留的 `auto-state.json` 启动即归档失效；修复删除 Auto 按钮后 `Default` 按钮右对齐；补丁修订号 `PATCH_REV` 升至 `1.3.0`（旧 `1.2.1` 补丁自动从原版备份重打为 `1.3.0`）。新增 `tests/manual-only.test.mjs` 7 项测试（含禁用 `ctx.llm`/`ctx.agents` 接缝陷阱、旧 `auto:true` 状态升级归档、接口 405 与同源防护、源码禁词扫描、0.24/0.25 双布局补丁构建），全仓 `node --test` 11 项全部通过。
- **v1.2.1（2026-12-31）**：杠杆左侧条带的小点分布概率改为从左往右线性 `0% → 100%`（左端 0% 不出点、紧贴杠杆最后一列 100% 满格），替代旧版全条带统一 50% 占空比齐闪；补丁修订号与版本号同步升至 `1.2.1`。
- **v1.2.0（2026-12-31）**：曾新增可开关的 Auto 思考强度模式（**已于 v1.3.0 移除**）。

## 安装

前置条件：Windows + DeepSeek Harness（DSH），并且 `dsh-claude-style` 皮肤 `0.24.x` 或 `0.25.x` 已装进当前 desktop profile。不需要系统 Node.js（插件宿主使用 DSH 自带运行时）。

### 方式 A：作为 DSH 插件安装（推荐）

1. 在插件市场安装 `xubbllanan-lab/dsh-effort-gear`（市场条目被维护者合并后即可搜索到；合并前可从本仓库 [Release](https://github.com/xubbllanan-lab/dsh-effort-gear/releases) 下载 `dsh-effort-gear-*.tgz`，在 DSH 插件页按本地包安装，或写入 profile `package.json` 依赖后执行 `pnpm install`）。
2. 完全退出并重启 DSH。插件宿主启动时会在同 profile 找到 `<profile>\node_modules\dsh-claude-style\lib\client.js`：
   - 首次运行时把原版备份到 `<profile>\.dsh-effort-gear\dsh-claude-style-client.orig.js`，再写入圆点滑块补丁；
   - 重复启动是幂等的，不会重复改文件；如果 `dsh-claude-style` 升级后文件回到原版，下次启动会自动重新打补丁；从 v1.2.x / v1.3.0 / v1.3.1 / v1.3.2 / v1.3.3 升级会自动从原版备份重打 `1.3.4` 补丁。
3. 验证：把鼠标移到输入框右下角思考强度按钮（显示当前档位名，如 `Max`）→ 弹窗**立即弹出**，当前档位杠杆四周当场爆发火星；点击任意档位（含 `Off` / `Low`）：弹窗右上角**没有 Auto 胶囊**；杠杆先磁吸滑到新档，落定瞬间喷出对应档位颜色、速度分级的差速火星与回弹环，底栏触发器显示对应档位名；条带始终在杠杆左侧，全部是 0% → 100% 左疏右密的小圆点。

### 方式 B：手动脚本（不用插件系统，或想单独测试）

1. 在本仓库目录执行（默认自动找 `%USERPROFILE%\.dsh\profiles\desktop\node_modules\dsh-claude-style\lib\client.js`，并把首次读到的原版存为 `orig-client.js.backup`）：

   ```powershell
   node apply-effort-gear.mjs
   ```

   也可以显式指定目标与备份路径：

   ```powershell
   node apply-effort-gear.mjs --target "<profile>\node_modules\dsh-claude-style\lib\client.js" --backup "<path>\orig-client.js.backup"
   ```

   脚本是幂等的：每次都从原始备份重建补丁，并在写入后执行 `node --check` 语法校验；如果皮肤版本布局不匹配会直接报错退出，不会写入坏文件。

2. 完全退出并重启 DSH，让新皮肤生效。

### 回滚

- 方式 A（插件）：停用/卸载 `dsh-effort-gear` 插件，然后把备份复制回皮肤后重启 DSH：

  ```powershell
  Copy-Item "<profile>\.dsh-effort-gear\dsh-claude-style-client.orig.js" "<profile>\node_modules\dsh-claude-style\lib\client.js" -Force
  ```

- 方式 B（手动脚本）：

  ```powershell
  Copy-Item ".\orig-client.js.backup" "<profile>\node_modules\dsh-claude-style\lib\client.js" -Force
  ```

然后重启 DSH。**注意**：升级或重装 `dsh-claude-style` 会覆盖此补丁；用插件方式的话下次启动自动重打，手动方式需要重新执行脚本。

## 实测验证（v1.3.4，2026-12-31）

- **单元测试**：`node --test` **15/15 通过**（`manual-only.test.mjs` 8 项 + `strip.test.mjs` 7 项；新增 `burstSpecFor` 全档位出火星/速度差 ≥3.7 倍/3 档正好映射 300K-600K-1M 断言、`buildPatched` 悬停计时器 `0/280ms` 调优与幂等断言）；对真实原版 `client.js`（`0.25`）构建后 `node --check` 语法通过，补丁内 `c=Ot(()=>{E()},()=>{S()},0,280)` 生效且旧 `Ht,la` 实例已消失。
- **隔离实例（`dsh-claude-style@0.25.0`）**：从原版备份重打为 `rev 1.3.4`；鼠标悬停底栏思考强度按钮（无点击）弹窗在 1 帧内打开并立即在杠杆四周爆发火星（36/37 帧非空、峰值 541 采样像素）；离开后约 313ms 收起；逐档点击 `Medium / High / Xhigh / Max`（7 档模型的 4 个中高档）峰值采样像素 `286 → 395 → 465 → 514`、最远火星距离 `43.4 → 47.3 → 52.3 → 53.5px`，同一帧内最慢与最快火星距离差 `21.3 → 32.9px`（差速火星）；`pageErrors = 0`。
- **本机正式 DSH 窗口（`dsh-claude-style@0.25.0`，`kimi-k3.2-flash` 6 档 `Off/Low/Medium/High/Xhigh/Max`）**：通过 tgz `pnpm install` 安装 `1.3.4`，宿主启动自动从原版备份重打 `rev 1.3.4`；`/dsh-effort-gear/api/health` 返回 HTTP 200 `version="1.3.4", mode="manual-only", autoSupported=false`；**悬停底栏按钮无点击**：弹窗 1 帧内打开（rAF 轮询记录 `dt≈71ms`，含鼠标移动步进）、打开即出火星（33/34 帧非空、峰值 531 采样像素）、离开约 310ms 收起；**逐档点击**：`Off / Low / Medium / High / Xhigh / Max` 全部喷火星（旧版 `Off`/`Low` 无火星），峰值采样像素 `144 / 172 / 231 / 313 / 454 / 533`、最远距离 `31.6 / 37.6 / 42.2 / 45.4 / 51.9 / 70.2px`、同帧最慢-最快距离差 `14.9–45.3px`，逐档递增；弹窗 Header 与档位高亮逐档核对一致（Low/High/Max 实拍）；测试后模型（`kimi-k3.2-flash`）、思考档位（`Max`）、输入框草稿与测试前完全一致，弹窗关闭，Context Gear `0.2.14` 的绿 `Auto •` 状态未改动，`pageErrors = 0`；最后以无调试参数正常重启。

## 文件

- `lib/index.js` — DSH 插件宿主入口：启动时定位同 profile 的 `dsh-claude-style` 并调用补丁器；归档老版残留的 `auto-state.json`；只注册只读的 `/dsh-effort-gear/api/health`。**不含任何 LLM 调用包装。**
- `lib/patch.js` — 幂等补丁/备份/升级逻辑（无第三方依赖，`PATCH_REV = '1.3.4'`；含思考强度弹窗悬停计时器 `0ms/280ms` 调优锚点）。
- `tests/manual-only.test.mjs` — 纯手动契约、接口移除、升级归档、双布局补丁与悬停计时器调优测试（8 项，不随安装包分发）。
- `tests/strip.test.mjs` — 条带 `0% → 100%` 空间分布概率、空间哈希占用、闪烁频率阶梯与占空比=p 的每点闪烁、全档位差速火星规格、`clip-path` 裁切同步、标签居中与补丁修订号测试（7 项，不随安装包分发）。
- `cordis.patch.yml` — DSH bundle 清单（`dsh.bundle.patch`）。
- `effort-gear-ui.js` — 滑块 UI 可读源码（顶层 `function M1(e){` … `/* EFFORT_GEAR_V1_END */`；0.24.x 由补丁器重命名为 `z1` 并替换 `M1`/`Sl`/`k1`/`AS` 依赖名），纯手动交互、零 `fetch` / `XMLHttpRequest`。
- `apply-effort-gear.mjs` — 手动补丁脚本（无第三方依赖，仅用 Node 内置模块）。
- `screenshots/v1.3.4-*.png` — v1.3.4 最新实拍（悬停即弹出并爆发火星、正式窗口三档拼图、High 特写、弹窗+底栏同框图、纯底栏特写 + 隔离 7 档图）；`v1.3.3-*` 及更早截图保留为历史归档未删除；`screenshots.json` — 详情页预览图声明（只列 v1.3.4 新图）。
- `LICENSE` — MIT。

## 兼容性说明

- 已在 `dsh-claude-style@0.24.0` 与 `dsh-claude-style@0.25.0` 的 `lib/client.js` 上构建验证；v1.3.4 在 `0.25.0`（正式桌面 profile `kimi-k3.2-flash` 6 档与隔离 7 档模型）上实测通过，并与 Context Gear v0.2.14 同跑互不影响。若皮肤版本布局没有思考强度弹窗悬停计时器锚点，补丁会跳过该项调优而其余照常生效。
- 2026-12-30 的 0.24.0 里顶层已有 `function M1(e){` 思考档位解析器，因此补丁后的滑块组件必须命名为 `function z1(e){` 并改用原 `M1(raw)` 解析函数；脚本已处理。
- 本工具只替换推理等级滑块 UI 与交互，并把思考强度弹窗自身的悬停计时器调为 `0ms 立即开 / 280ms 关`；底栏按钮、固定弹窗与 Esc/外部点击关闭、模型切换、Default 档、无档位模型等全部沿用 `dsh-claude-style` 原逻辑。

## 致谢

- 落档火星规格、点阵遮罩与磁吸缓动行为来自同作者的 [Context Gear](https://github.com/xubbllanan-lab/dsh-context-gear)。
- 宿主皮肤：`dsh-claude-style`（按其许可使用与本地补丁，不在本仓库分发其原始代码）。

## License

MIT
