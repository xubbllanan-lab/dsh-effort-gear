# Effort Gear（`dsh-effort-gear`）

把 **dsh-claude-style** 皮肤里原有的「推理等级 / 思考强度」滑块，替换成与 **Context Gear** 同风格的圆点条带 UI：杠杆左侧 5 行小圆点、条带内小点出点概率从左往右线性 **0% → 100%**（v1.2.1 起）、磁吸滑行、落档撞击火星与回弹涟漪，并提供可开关的 **Auto 思考强度模式**（v1.2.0 起）——按当前提问自动选择当前模型合法档位。

> 这是一个 DSH 插件包（`dsh.bundle` 清单齐全），安装到 DSH profile 后会在启动时自动为同 profile 的 `dsh-claude-style` 皮肤打上补丁；不改 DSH 依赖，也不修改皮肤源码仓库。支持 `dsh-claude-style` **0.24.x** 与 **0.25.x**（Windows）。

## 界面预览

以下 **v1.2.1** 图片全部为本机正式 DSH 桌面窗口实拍（`dsh-claude-style@0.25.0`，真实模型 `kimi-k3.2-flash`，6 档 `Off / Low / Medium / High / Xhigh / Max`），未使用任何旧版截图替代：

**1. 三档条带对比（Low / High / Max）——从左往右小点概率 0% → 100%：**

- 左端最稀（首列概率 0%），越靠近杠杆越密，紧贴杠杆左侧最后一列出点概率 100%（5 行满格）。
- 条带严格只在杠杆左侧，全部是半径 `1.9px` 的小圆点；杠杆右侧是干净的灰色空槽，没有方块、左飞火箭或拖尾。

![v1.2.1 三档 Low / High / Max 0% 到 100% 概率圆点条带实拍](./screenshots/v1.2.1-ramp-three-tiers.png)

**2. High 档特写（2 倍高清裁剪）：**

![v1.2.1 High 档左疏右密圆点条带特写](./screenshots/v1.2.1-ramp-high-popover.png)

**3. 正式 DSH 窗口全窗实拍（底栏 `kimi-k3.2-flash` + `High`，旁边 Context Gear `Auto` 同时正常工作）：**

![v1.2.1 正式 DSH 桌面窗口全窗实拍](./screenshots/v1.2.1-live-full.png)

<details>
<summary>历史版本截图归档（v1.2.0 Auto 功能说明 / v1.1.0 旧版点阵，非当前条带形态，仅存档）</summary>

**v1.2.0 Auto 模式（真机实拍，`deepseek-v4.1-flash-economy`，4 档 `Off / Low / High / Max`）：**

- 顶栏显示 `Auto · Max`，右侧绿色 `Auto` 胶囊为开启态；本轮提问被分类为「最高」档，实际请求头确认为 `reasoningEffort: "max"`。
- 圆点条带只在杠杆左侧，都是小圆点；杠杆落档时从轮廓迸出与档位对应的火星。

![v1.2.0 Auto · Max 弹窗，圆点条带只在杠杆左侧](./screenshots/v1.2.0-auto-max.png)

**v1.2.0 底栏 Auto 触发器实拍（`minimax-m4`，5 档）：**

![v1.2.0 底栏触发器显示绿色 Auto，弹窗显示 Auto 开关](./screenshots/v1.2.0-live.png)

**v1.2.0 真实请求实拍（Auto 开启，短问候自动降为 Low 档）：**

![v1.2.0 真实问候请求，底栏显示 Auto](./screenshots/v1.2.0-live-request.png)

**v1.1.0 沿用：真机实拍（DeepSeek V4.1 Flash 1214，7 档 `Off / Minimal / Low / Medium / High / Xhigh / Max`；Kimi `kimi-k3.2-flash` 等 6 档与任意档位模型同样适配）**

- Low · 300K 档锚点：12 颗绿色火星
- High · 600K 档锚点：32 颗青色火星
- Max · 1M 档锚点：64 颗蓝色火星

![Low / High / Max 三档火星对比](./screenshots/v1.1.0-three-tiers.png)

**7 档全量显示（`Off / Minimal / Low / Medium / High / Xhigh / Max`）——圆点条带只在杠杆左侧：**

![7 档推理等级弹窗，圆点条带只在杠杆左侧](./screenshots/v1.1.0-seven-levels.png)

**v1.1.0 DSH 插件版启动实拍（`minimax-m4`，5 档）——插件自动打补丁后弹窗正常渲染：**

![v1.1.0 插件版实拍，minimax-m4 5 档圆点条带](./screenshots/v1.1.0-live-plugin.png)

</details>

## 功能

- **任意档位数全部渲染**：档位从模型 `reasoning.efforts` 实时读取，不写死 4 档；Kimi `kimi-k3.2-flash` 6 档（`Off/Low/Medium/High/Xhigh/Max`）、DeepSeek V4.1 Flash 1214 7 档（含 `Minimal`）都可点、标签不重叠。轨道下方保留可点击档位标签，也支持拖拽轨道与键盘 `←/→/Home/End`。
- **条带只在杠杆左边，小点概率 0% → 100%（v1.2.1）**：5 行小圆点（半径 `1.9px`、列距 `5.5px`、行距 `5.0px`，Canvas ≥2x 超采样）从轨道左端铺到杠杆左沿（圆点右缘始终 ≤ 杠杆左沿），严格不越过杠杆；档位越高条带越长，杠杆右侧始终是灰色空槽。每一列小点的出现概率等于该列在条带中的相对位置 `p = (x - firstCx) / (lastCx - firstCx)`（首列 `0%`、紧贴杠杆末列 `100%`、中间严格线性），各列独立按档位频率随机脉动，拖动杠杆只改变 `p` 不重洗随机种子。正式窗口 4 档各采 350 帧实测 10 区间出点概率与线性目标拟合优度 `R² = 0.9997–1.0000`。`Off` 档为空，`Default` 档沿用原皮肤逻辑。
- **没有左飞火箭 / 方块 / 拖尾**：旧版 V1 的飞行物、方块点、尾焰与残留全部删除；小圆点颜色从墨绿→青蓝→深蓝按档位插值，暗色主题自动提亮，脉动频率随档位升高（约 1–8.4Hz）。
- **落档火星与 Context Gear v0.2.12 逐项对齐**：
  - 直接采用 Context Gear 三档 `IMPACT_BURST_SPEC` 锚点：**300K**（12 颗、10–20px、13–52px/s、绿色系）、**600K**（32 颗、20–36px、24–92px/s、青色系）、**1M**（64 颗、34–52px、35–130px/s、蓝色系）及各自 4 色 palette；当前档按活跃档数线性映射到锚点（Low=300K、High=600K、Max=1M，中间档插值；暗色向白提亮 16%）。
  - 火星是半径 `1.7px` 的小圆点，零重力直线、360° 分层方向、出生在杠杆轮廓 `tEdge = min(tX,tY) + 0..3px`，距离/速度各自打乱，`life = dist / speed`。
  - 层级与遮罩同 Context Gear：点阵 `z-index:1`、火星 canvas `z-index:0`、杠杆与档位标签 `z-index:2`；火星中心 3×3 邻域命中可见圆点遮罩即不绘制，不会盖在圆点与文字上。
  - 滑行：rAF 凸缓动 `0.28p + 0.72p²`，时长 `clamp(140 + dist*0.5, 150, 255)ms`；落定瞬间触发落档三件套——杠杆 WAAPI 回弹抖动（370ms）、3 层回弹涟漪环、火星喷发；`Off` / Default 不喷火星。
  - 尊重 `prefers-reduced-motion`：静态点阵，无脉动 / 无火星。
- **修复点击被旧状态取消**：dsh-claude-style 切换档位后外部状态会先回流一条旧档位，曾导致滑行与火星被取消；当前用 800ms 短保护窗忽略旧值回流，保证每次点击都完整滑行并触发火星。

## Auto 思考强度模式（v1.2.0 新增）

弹窗顶栏右侧的 **Auto** 胶囊是全局开关（绿色圆点 + 绿色文字为开启，灰色为关闭），状态持久化在：

```text
<profile>\.dsh-effort-gear\auto-state.json
```

默认关闭（`config.autoByDefault === true` 时可改为默认开启）。

- **如何生效**：开启后，插件在 `llm.prepareCall` 接缝按当前用户提问打分，分为 `light / balanced / deep / max` 四档，再从当前模型 `reasoning.efforts` 真实列表里选一个合法档位：跳过 `off/none/disabled/no-think`；`light` 取最低思考档；`balanced` 优先显式 `medium/mid/balanced`，否则按排名约 40%；`deep` 取排名约 70%；`max` 取最高档。模型没有思考档位或只有 `off` 时保持原请求不动。
- **界面反馈**：Auto 生效时弹窗顶栏显示 `Auto` 或 `Auto · <上次实际选中的档位名>`（仅当上次选档属于当前模型）；底栏触发器显示绿色 `Auto`；点击任意手动档位、Default 或拖动杠杆会立即退出 Auto，并回到手动选择。
- **只管主对话请求**：会话标题生成等辅助 LLM 调用（小 `maxTokens` 且不带 `reasoningEffort`）不会被改写，不会污染 `lastChoice`；工具续步（本步没有新用户消息）沿用上一档分类。Auto 是 profile 级全局开关，不是按会话独立保存。
- **失败回退**：`resolveModelInfo` 失败或解析不到合法档位时原样放行原请求；改写后的 `prepareCall` 抛错时自动用原 `config` 重试，并记录 `fallbacks` 计数。
- **状态查询（宿主 HTTP API，同源/回环 trust fence）**：
  - `GET /dsh-effort-gear/api/state` — `{ok, auto, lastChoice, diagnostics}`
  - `POST /dsh-effort-gear/api/set` — body `{"auto": true|false}`
  - `GET /dsh-effort-gear/api/health` — 版本、路由、接缝与诊断
- **本机实测（2026-12-31）**：DSH 桌面正式窗口，新建会话 `deepseek-v4.1-flash-economy`（4 档 `Off/Low/High/Max`）——第 1 轮「你好」分类 `light`，请求头记录 `reasoningEffort: "low"`；同一会话第 2 轮要求严谨推导的长提问分类 `max`，请求头记录 `reasoningEffort: "max"`（`overrides: 1`）；两次会话标题请求仍保持 `off` 且没有覆盖 `lastChoice`。测试 `node --test tests/auto.test.mjs` 共 8 项全部通过。
- **边界**：Auto 是基于提示词特征的确定性启发式，不承诺与模型语义能力判断完全一致，也不代表模型厂商的官方能力分级；它只从模型声明的 `efforts` 里选档，不创造不存在的档位。

## 更新记录

- **v1.2.1（2026-12-31）**：杠杆左侧条带的小点分布概率改为从左往右线性 `0% → 100%`（左端 0% 不出点、紧贴杠杆最后一列 100% 满格），替代旧版全条带统一 50% 占空比齐闪；补丁修订号与版本号同步升至 `1.2.1`（旧 `1.2.0` 补丁会自动从原版备份重打）。Auto 判档策略、落档火星规格、档位频率梯度均未改动；新增 `tests/strip.test.mjs` 4 项概率条带测试（全仓共 12 项单测通过）。
- **v1.2.0（2026-12-31）**：新增可开关的 Auto 思考强度模式。

## 安装

前置条件：Windows + DeepSeek Harness（DSH），并且 `dsh-claude-style` 皮肤 `0.24.x` 或 `0.25.x` 已装进当前 desktop profile。不需要系统 Node.js（插件宿主使用 DSH 自带运行时）。

### 方式 A：作为 DSH 插件安装（推荐）

1. 在插件市场安装 `xubbllanan-lab/dsh-effort-gear`（或下载本仓库 Release 的 `dsh-effort-gear-*.tgz` 后在 DSH 插件页添加）。
2. 完全退出并重启 DSH。插件宿主启动时会在同 profile 找到：

   ```text
   <profile>\node_modules\dsh-claude-style\lib\client.js
   ```

   首次运行时把原版备份到 `<profile>\.dsh-effort-gear\dsh-claude-style-client.orig.js`，再写入圆点滑块补丁；重复启动是幂等的，不会重复改文件。如果 `dsh-claude-style` 升级后文件回到原版，下次启动会自动重新打补丁。
3. 验证：把鼠标移到输入框右下角「推理等级」→ 点击任意档位，杠杆先磁吸滑到新档，落定瞬间从杠杆轮廓喷出对应档位颜色的火星与回弹环；条带始终在杠杆左侧，都是小圆点；切换 Kimi `kimi-k3.2-flash` 应看到 `Off / Low / Medium / High / Xhigh / Max` 6 档全部可点。

### 方式 B：手动脚本（不用插件系统，或想单独测试）

1. 在本仓库目录执行（默认自动找 `%USERPROFILE%\.dsh\profiles\desktop\node_modules\dsh-claude-style\lib\client.js`，并把首次读到的原版存为 `orig-client.js.backup`）：

   ```powershell
   node apply-effort-gear.mjs
   ```

   也可以显式指定目标与备份路径：

   ```powershell
   node apply-effort-gear.mjs --target "<profile>\node_modules\dsh-claude-style\lib\client.js" --backup "<path>\orig-client.js.backup"
   ```

   脚本是幂等的：每次都从原始备份重建补丁，并在写入后执行 `node --check` 语法校验；如果皮肤版本布局不匹配（找不到 `z1`→`rk` 或 `M1`→`jS` 边界）会直接报错退出，不会写入坏文件。

2. 完全退出并重启 DSH，让新皮肤生效。

### 回滚

- 方式 A（插件）：停用/卸载 `dsh-effort-gear` 插件，然后把备份复制回皮肤后重启 DSH：

  ```powershell
  Copy-Item "%USERPROFILE%\.dsh\profiles\desktop\.dsh-effort-gear\dsh-claude-style-client.orig.js" "%USERPROFILE%\.dsh\profiles\desktop\node_modules\dsh-claude-style\lib\client.js" -Force
  ```

- 方式 B（手动脚本）：

  ```powershell
  Copy-Item ".\orig-client.js.backup" "%USERPROFILE%\.dsh\profiles\desktop\node_modules\dsh-claude-style\lib\client.js" -Force
  ```

然后重启 DSH。**注意**：升级或重装 `dsh-claude-style` 会覆盖此补丁；用插件方式的话下次启动自动重打，手动方式需要重新执行脚本。若新版本函数边界变化，补丁会跳过或脚本报 `unknown dsh-claude-style bundle layout`，需要按新版 bundle 重新适配。

## 文件

- `lib/index.js` — DSH 插件宿主入口：启动时定位同 profile 的 `dsh-claude-style` 并调用补丁器；同时提供 Auto 模式的 `llm.prepareCall` 接缝、会话分类记录与 HTTP API。
- `lib/auto.js` — Auto 纯策略模块：`classifyPrompt`、`pickEffortForTier`、档位标签与统计。
- `lib/patch.js` — 幂等补丁/备份/升级逻辑（无第三方依赖）。
- `tests/auto.test.mjs` — Auto 分类、选档、宿主 API、标题调用豁免、失败回退与皮肤补丁测试（8 项）。
- `tests/strip.test.mjs` — 条带 `0% → 100%` 线性概率、实测占空比一致性、圆点绘制与补丁修订号测试（4 项，不随安装包分发）。
- `cordis.patch.yml` — DSH bundle 清单（`dsh.bundle.patch`）。
- `effort-gear-ui.js` — 滑块 UI 可读源码（顶层 `function M1(e){` … `/* EFFORT_GEAR_V1_END */`；0.24.0 由补丁器重命名为 `z1` 并替换 `M1`/`Sl`/`k1`/`AS` 依赖名），含 Auto 胶囊、底栏 Auto 显示与手动退出逻辑。
- `apply-effort-gear.mjs` — 手动补丁脚本（无第三方依赖，仅用 Node 内置模块）。
- `screenshots/v1.2.1-ramp-three-tiers.png`、`v1.2.1-ramp-high-popover.png`、`v1.2.1-ramp-max-popover.png`、`v1.2.1-ramp-low-popover.png`、`v1.2.1-live-full.png` — v1.2.1 正式 DSH 窗口（`dsh-claude-style@0.25.0`、`kimi-k3.2-flash`）实拍；`v1.2.0-*` 与 `v1.1.0-*` 保留为历史归档未删除；`screenshots.json` — 市场详情页 3 张预览图声明（全部指向 v1.2.1 最新实拍）。
- `LICENSE` — MIT。

## 兼容性说明

- 已在 `dsh-claude-style@0.24.0` 与 `dsh-claude-style@0.25.0` 的 `lib/client.js` 上实拍验证；v1.2.1 在 `0.25.0`（正式桌面 profile `kimi-k3.2-flash` 6 档）上实测通过（`rev 1.2.1` 补丁、二次启动幂等 `up-to-date`、350 帧×4 档概率统计与 Context Gear 同跑）。
- 2026-12-30 的 0.24.0 里顶层已有 `function M1(e){` 思考档位解析器，因此补丁后的滑块组件必须命名为 `function z1(e){` 并改用原 `M1(raw)` 解析函数；脚本已处理，直接照搬 0.25.0 命名会让皮肤初始化失效。
- 本工具只替换推理等级滑块 UI 与交互；底栏按钮、悬停/固定弹窗、Esc/外部点击关闭、模型切换、Default 档、无档位模型等全部沿用 `dsh-claude-style` 原逻辑。

## 致谢

- 落档火星规格、点阵遮罩与磁吸缓动行为来自同作者的 [Context Gear](https://github.com/xubbllanan-lab/dsh-context-gear) v0.2.12。
- 宿主皮肤：`dsh-claude-style`（按其许可使用与本地补丁，不在本仓库分发其原始代码）。

## License

MIT
