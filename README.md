# Effort Gear（`dsh-effort-gear`）

把 **dsh-claude-style** 皮肤里原有的「推理等级 / 思考强度」滑块，替换成与 **Context Gear** 同风格的圆点条带 UI：杠杆左侧 5 行小圆点，条带内小点出点概率从左往右线性 **0% → 100%**，磁吸滑行、落档撞击火星与回弹涟漪。

**从 v1.3.0 起，本插件为纯手动模式：Auto 思考强度功能已彻底移除。** 插件不再读取或改写任何 LLM 请求参数，不挂钩模型调用，不自动切换思考强度，目的是避免自动切档打穿提示词前缀缓存、造成重复计算与额外费用。

> 这是一个 DSH 插件包（`dsh.bundle` 清单齐全），安装到 DSH profile 后会在启动时自动为同 profile 的 `dsh-claude-style` 皮肤打上补丁；不改 DSH 依赖，也不修改皮肤源码仓库。支持 `dsh-claude-style` **0.24.x** 与 **0.25.x**（Windows）。

## 界面预览（v1.3.0 最新实拍）

以下 **v1.3.0** 图片全部为真实窗口实拍，未拿带 Auto 的旧图充数：

- 图 1–3 为本机正式 DSH 桌面窗口实拍（`dsh-claude-style@0.25.0`，真实模型 `kimi-k3.2-flash`，6 档 `Off / Low / Medium / High / Xhigh / Max`）；
- 图 4 为隔离 DSH 实例中 7 档模型（`Off / Minimal / Low / Medium / High / Xhigh / Max`）的弹窗实拍，验证 7 档标签不重叠。

**1. 三档条带对比（Low / High / Max）——弹窗右上角没有 Auto 按钮，条带只在杠杆左侧，0% → 100%：**

- 左端首列出点概率为 0%，越靠近杠杆越密，紧贴杠杆左侧最后一列出点概率 100%。
- 条带全部是半径 `1.9px` 的小圆点；杠杆右侧是干净的灰色空槽，没有方块、左飞火箭或拖尾。

![v1.3.0 Low / High / Max 三档实拍拼图](./screenshots/v1.3.0-live-three-tiers.png)

**2. 正式窗口 High 档特写（2 倍裁剪，右上角只有默认按钮，无 Auto）：**

![v1.3.0 正式窗口 High 档弹窗实拍](./screenshots/v1.3.0-live-High-popover.png)

**3. 正式窗口底栏实拍（`kimi-k3.2-flash` + 手动档位 `Max` + Context Gear 的 `1M`）：**

![v1.3.0 正式窗口底栏手动档位实拍](./screenshots/v1.3.0-live-bottom-bar.png)

**4. 7 档模型弹窗实拍（`Off / Minimal / Low / Medium / High / Xhigh / Max`，无重叠、无 Auto）：**

![v1.3.0 七档模型弹窗实拍](./screenshots/v1.3.0-seven-levels-popover.png)

> **别认错按钮**：如果你开启 Context Gear 的 Auto，底栏会在「上下文长度」（如 `1M`）旁边显示 Context Gear 自己的绿色 `Auto •` 按钮。那是 Context Gear 的上下文窗口自动调节开关，**不是思考强度的 Auto**。v1.3.0 的 Effort Gear 弹窗内已经没有任何 Auto 按钮，底栏思考强度位置只显示具体手动档位（如 `High`、`Max`）。

<details>
<summary>历史版本截图归档（v1.2.x 含已移除的 Auto 按钮 / v1.1.0 旧版点阵，仅存档，不代表当前版本）</summary>

以下图片属于历史版本，文件保留归档不删除，**其中出现的 `Auto` 胶囊与 Auto 功能在 v1.3.0 中已被彻底移除**。

**v1.2.1（条带形态与当前一致，但弹窗右上角当时还有 Auto 胶囊）：**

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

### Context Gear 的 Auto 为什么不删

姊妹插件 [Context Gear](https://github.com/xubbllanan-lab/dsh-context-gear) 的 Auto 调的是 `maxTokens`（单次输出 token 上限），并带有滞回规则；它**不改写提示词文本**，因此不会打穿前缀缓存。`maxTokens` 只是允许输出的上限而不是固定扣费量，按实际生成量计费。所以 Context Gear 的 Auto 可以继续放心使用（本仓库不包含 Context Gear 代码，两者独立发布）。

## 功能

- **纯手动思考强度（v1.3.0）**：只渲染与替换滑块 UI；选档调用皮肤原生 `onPick`，最终走 DSH 原生 `session/selectModel`，插件不改写任何请求、不发任何前端网络请求。
- **任意档位数全部渲染**：档位从模型 `reasoning.efforts` 实时读取，不写死 4 档；Kimi `kimi-k3.2-flash` 6 档（`Off/Low/Medium/High/Xhigh/Max`）、7 档含 `Minimal` 模型均可点、标签不重叠。轨道下方保留可点击档位标签，也支持拖拽轨道与键盘 `←/→/Home/End`。
- **条带只在杠杆左边，小点概率 0% → 100%**：5 行小圆点（半径 `1.9px`、列距 `5.5px`、行距 `5.0px`，Canvas ≥2x 超采样）从轨道左端铺到杠杆左沿（圆点右缘始终 ≤ 杠杆左沿），严格不越过杠杆；档位越高条带越长，杠杆右侧始终是灰色空槽。每一列小点的出现概率等于该列在条带中的相对位置 `p = (x - firstCx) / (lastCx - firstCx)`（首列 `0%`、紧贴杠杆末列 `100%`、中间严格线性），各列独立按档位频率随机脉动，拖动杠杆只改变 `p` 不重洗随机种子。`Off` 档为空，`Default` 档沿用原皮肤逻辑。
- **没有左飞火箭 / 方块 / 拖尾**：旧版 V1 的飞行物、方块点、尾焰与残留全部删除；小圆点颜色从墨绿→青蓝→深蓝按档位插值，暗色主题自动提亮，脉动频率随档位升高。
- **落档火星与 Context Gear 逐项对齐**：
  - 采用 Context Gear 三档 `IMPACT_BURST_SPEC` 锚点：**300K**（12 颗、10–20px、13–52px/s、绿色系）、**600K**（32 颗、20–36px、24–92px/s、青色系）、**1M**（64 颗、34–52px、35–130px/s、蓝色系）及各自 4 色 palette；当前档按活跃档数线性映射到锚点（Low=300K、High=600K、Max=1M，中间档插值；暗色向白提亮 16%）。
  - 火星是半径 `1.7px` 的小圆点，零重力直线、360° 分层方向、出生在杠杆轮廓 `tEdge = min(tX,tY) + 0..3px`，距离/速度各自打乱，`life = dist / speed`。
  - 层级与遮罩同 Context Gear：点阵 `z-index:1`、火星 canvas `z-index:0`、杠杆与档位标签 `z-index:2`；火星中心 3×3 邻域命中可见圆点遮罩即不绘制，不会盖在圆点与文字上。
  - 滑行：rAF 凸缓动 `0.28p + 0.72p²`，时长 `clamp(140 + dist*0.5, 150, 255)ms`；落定瞬间触发落档三件套——杠杆 WAAPI 回弹抖动（370ms）、3 层回弹涟漪环、火星喷发；`Off` / Default 不喷火星。
  - 尊重 `prefers-reduced-motion`：静态点阵，无脉动 / 无火星。
- **修复点击被旧状态取消**：dsh-claude-style 切换档位后外部状态会先回流一条旧档位，800ms 短保护窗忽略旧值回流，保证点击完整滑行并触发火星。

## 宿主 HTTP 接口（v1.3.0）

只保留一个只读健康检查（同源 / 回环 trust fence）：

- `GET /dsh-effort-gear/api/health` → `{ ok: true, version: "1.3.0", mode: "manual-only", auto: false, autoSupported: false, seam: "manual-only", ... }`
- 旧版的 `/dsh-effort-gear/api/state` 与 `/dsh-effort-gear/api/set` **已移除**（请求返回 405），即使向 `/api/set` 传 `{"auto": true}` 也不会开启任何自动模式。
- **老版本升级兜底**：如果从开着 Auto 的 v1.2.x 升级，若 profile 目录里残留 `.dsh-effort-gear/auto-state.json`，v1.3.0 启动时**不会读取它**，而是直接改名归档为 `auto-state.retired-<时间戳>.json`（保留文件不删除，且永远无法恢复成自动开启）。包内也不再包含 `lib/auto.js`。

## 更新记录

- **v1.3.0（2026-12-31）**：**彻底移除思考强度 Auto 功能**（删除 `lib/auto.js`、`tests/auto.test.mjs`、宿主 `llm.prepareCall` 包装与 `agent/pre-step` 监听、前端全部 Auto 按钮/CSS/网络代码与 `/api/state`、`/api/set` 接口），改为纯手动模式以消除自动切档导致的前缀缓存失效风险；老安装残留的 `auto-state.json` 启动即归档失效；修复删除 Auto 按钮后 `Default` 按钮右对齐；补丁修订号 `PATCH_REV` 升至 `1.3.0`（旧 `1.2.1` 补丁自动从原版备份重打为 `1.3.0`）。新增 `tests/manual-only.test.mjs` 7 项测试（含禁用 `ctx.llm`/`ctx.agents` 接缝陷阱、旧 `auto:true` 状态升级归档、接口 405 与同源防护、源码禁词扫描、0.24/0.25 双布局补丁构建），全仓 `node --test` 11 项全部通过。
- **v1.2.1（2026-12-31）**：杠杆左侧条带的小点分布概率改为从左往右线性 `0% → 100%`（左端 0% 不出点、紧贴杠杆最后一列 100% 满格），替代旧版全条带统一 50% 占空比齐闪；补丁修订号与版本号同步升至 `1.2.1`。
- **v1.2.0（2026-12-31）**：曾新增可开关的 Auto 思考强度模式（**已于 v1.3.0 移除**）。

## 安装

前置条件：Windows + DeepSeek Harness（DSH），并且 `dsh-claude-style` 皮肤 `0.24.x` 或 `0.25.x` 已装进当前 desktop profile。不需要系统 Node.js（插件宿主使用 DSH 自带运行时）。

### 方式 A：作为 DSH 插件安装（推荐）

1. 在插件市场安装 `xubbllanan-lab/dsh-effort-gear`（市场条目被维护者合并后即可搜索到；合并前可从本仓库 [Release](https://github.com/xubbllanan-lab/dsh-effort-gear/releases) 下载 `dsh-effort-gear-*.tgz`，在 DSH 插件页按本地包安装，或写入 profile `package.json` 依赖后执行 `pnpm install`）。
2. 完全退出并重启 DSH。插件宿主启动时会在同 profile 找到 `<profile>\node_modules\dsh-claude-style\lib\client.js`：
   - 首次运行时把原版备份到 `<profile>\.dsh-effort-gear\dsh-claude-style-client.orig.js`，再写入圆点滑块补丁；
   - 重复启动是幂等的，不会重复改文件；如果 `dsh-claude-style` 升级后文件回到原版，下次启动会自动重新打补丁；从 v1.2.x 升级会自动从原版备份重打 `1.3.0` 补丁。
3. 验证：把鼠标移到输入框右下角思考强度按钮（显示当前档位名，如 `Max`）→ 点击任意档位：弹窗右上角**没有 Auto 胶囊**；点击 `Low` / `High` / `Max` 后，杠杆先磁吸滑到新档，落定瞬间喷出对应档位颜色的火星与回弹环，底栏触发器显示对应档位名；条带始终在杠杆左侧，全部是 0% → 100% 左疏右密的小圆点。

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

## 实测验证（v1.3.0，2026-12-31）

- **单元测试**：`node --test` 11/11 通过（`manual-only.test.mjs` 7 项 + `strip.test.mjs` 4 项）；四个发布 JS 文件 `node --check` 全部通过；打包文件清单中不含 `lib/auto.js` 与测试文件。
- **隔离实例（`dsh-claude-style@0.25.0`）**：启动自动从 pristine 备份把旧补丁重打为 `rev 1.3.0`（`client.js` 中 `rev 1.3.0` 计数 1、`rev 1.2.1` 计数 0、`desg-auto` 字符串 0）；`/health` 返回 `version=1.3.0, mode=manual-only, autoSupported=false`；向 `/api/set` POST `{"auto":true}` 返回 HTTP 405 且状态不变；`.desg-auto` DOM 数为 0；Low / High / Max 250 帧采样 `R²` 为 `0.9999 / 1 / 1`，圆点半径全为 `1.9`，方块数 0，全部在杠杆左沿以内；落档火星画布峰值非透明像素 2895；7 档模型 7 个标签两两重叠对数为 0；`pageErrors` 为 0。
- **本机正式 DSH 窗口（`dsh-claude-style@0.25.0`，`kimi-k3.2-flash` 6 档）**：安装包安装后启动，`/health` 返回 `1.3.0 / manual-only`；点击 `Low` / `High` 均触发 `api/session/selectModel`（HTTP 200 `ok:true`，返回对应 `reasoningEffort`）；三档采样 `R² = 0.9992 / 0.9999 / 0.9999`，半径 `1.9`、方块 0、全部在杠杆左侧；测试后档位恢复原样，弹窗正常开关。

## 文件

- `lib/index.js` — DSH 插件宿主入口：启动时定位同 profile 的 `dsh-claude-style` 并调用补丁器；归档老版残留的 `auto-state.json`；只注册只读的 `/dsh-effort-gear/api/health`。**不含任何 LLM 调用包装。**
- `lib/patch.js` — 幂等补丁/备份/升级逻辑（无第三方依赖，`PATCH_REV = '1.3.0'`）。
- `tests/manual-only.test.mjs` — 纯手动契约、接口移除、升级归档与双布局补丁测试（7 项，不随安装包分发）。
- `tests/strip.test.mjs` — 条带 `0% → 100%` 线性概率、实测占空比一致性、圆点绘制与补丁修订号测试（4 项，不随安装包分发）。
- `cordis.patch.yml` — DSH bundle 清单（`dsh.bundle.patch`）。
- `effort-gear-ui.js` — 滑块 UI 可读源码（顶层 `function M1(e){` … `/* EFFORT_GEAR_V1_END */`；0.24.x 由补丁器重命名为 `z1` 并替换 `M1`/`Sl`/`k1`/`AS` 依赖名），纯手动交互、零 `fetch` / `XMLHttpRequest`。
- `apply-effort-gear.mjs` — 手动补丁脚本（无第三方依赖，仅用 Node 内置模块）。
- `screenshots/v1.3.0-*.png` — v1.3.0 最新实拍（正式窗口三联图、High 特写、底栏图 + 隔离 7 档图）；`v1.2.x-*` 与 `v1.1.0-*` 保留为历史归档未删除；`screenshots.json` — 详情页预览图声明（只列 v1.3.0 新图）。
- `LICENSE` — MIT。

## 兼容性说明

- 已在 `dsh-claude-style@0.24.0` 与 `dsh-claude-style@0.25.0` 的 `lib/client.js` 上构建验证；v1.3.0 在 `0.25.0`（正式桌面 profile `kimi-k3.2-flash` 6 档与隔离 6/7 档模型）上实测通过，并与 Context Gear v0.2.14 同跑互不影响。
- 2026-12-30 的 0.24.0 里顶层已有 `function M1(e){` 思考档位解析器，因此补丁后的滑块组件必须命名为 `function z1(e){` 并改用原 `M1(raw)` 解析函数；脚本已处理。
- 本工具只替换推理等级滑块 UI 与交互；底栏按钮、悬停/固定弹窗、Esc/外部点击关闭、模型切换、Default 档、无档位模型等全部沿用 `dsh-claude-style` 原逻辑。

## 致谢

- 落档火星规格、点阵遮罩与磁吸缓动行为来自同作者的 [Context Gear](https://github.com/xubbllanan-lab/dsh-context-gear)。
- 宿主皮肤：`dsh-claude-style`（按其许可使用与本地补丁，不在本仓库分发其原始代码）。

## License

MIT
