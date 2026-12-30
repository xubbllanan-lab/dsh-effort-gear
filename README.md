# Effort Gear（`dsh-effort-gear`）

把 **dsh-claude-style** 皮肤里原有的「推理等级 / 思考强度」滑块，替换成与 **Context Gear** 同风格的圆点条带 UI：杠杆左侧 5 行小圆点、磁吸滑行、落档撞击火星与回弹涟漪。

> 这是一个 DSH 插件包（`dsh.bundle` 清单齐全），安装到 DSH profile 后会在启动时自动为同 profile 的 `dsh-claude-style` 皮肤打上补丁；不改 DSH 依赖，也不修改皮肤源码仓库。支持 `dsh-claude-style` **0.24.x** 与 **0.25.x**（Windows）。

## 界面预览

真实 DSH 窗口实拍（DeepSeek V4.1 Flash 1214，7 档 `Off / Minimal / Low / Medium / High / Xhigh / Max`；Kimi `kimi-k3.2-flash` 等 6 档与任意档位模型同样适配）：

- Low · 300K 档锚点：12 颗绿色火星
- High · 600K 档锚点：32 颗青色火星
- Max · 1M 档锚点：64 颗蓝色火星

![Low / High / Max 三档火星对比](./screenshots/v1.1.0-three-tiers.png)

**7 档全量显示（`Off / Minimal / Low / Medium / High / Xhigh / Max`）——圆点条带只在杠杆左侧：**

![7 档推理等级弹窗，圆点条带只在杠杆左侧](./screenshots/v1.1.0-seven-levels.png)

**v1.1.0 DSH 插件版启动实拍（`minimax-m4`，5 档）——插件自动打补丁后弹窗正常渲染：**

![v1.1.0 插件版实拍，minimax-m4 5 档圆点条带](./screenshots/v1.1.0-live-plugin.png)

## 功能

- **任意档位数全部渲染**：档位从模型 `reasoning.efforts` 实时读取，不写死 4 档；Kimi `kimi-k3.2-flash` 6 档（`Off/Low/Medium/High/Xhigh/Max`）、DeepSeek V4.1 Flash 1214 7 档（含 `Minimal`）都可点、标签不重叠。轨道下方保留可点击档位标签，也支持拖拽轨道与键盘 `←/→/Home/End`。
- **条带只在杠杆左边**：5 行小圆点（半径 `1.9px`、列距 `5.5px`、行距 `5.0px`，Canvas ≥2x 超采样）从轨道左端铺到杠杆左沿，严格不越过杠杆；档位越高条带越长，杠杆右侧始终是灰色空槽。`Off` 为空，`Default` 档沿用原皮肤逻辑。
- **没有左飞火箭 / 方块 / 拖尾**：旧版 V1 的飞行物、方块点、尾焰与残留全部删除；小圆点颜色从墨绿→青蓝→深蓝按档位插值，暗色主题自动提亮，脉动频率随档位升高（约 1–8.4Hz）。
- **落档火星与 Context Gear v0.2.12 逐项对齐**：
  - 直接采用 Context Gear 三档 `IMPACT_BURST_SPEC` 锚点：**300K**（12 颗、10–20px、13–52px/s、绿色系）、**600K**（32 颗、20–36px、24–92px/s、青色系）、**1M**（64 颗、34–52px、35–130px/s、蓝色系）及各自 4 色 palette；当前档按活跃档数线性映射到锚点（Low=300K、High=600K、Max=1M，中间档插值；暗色向白提亮 16%）。
  - 火星是半径 `1.7px` 的小圆点，零重力直线、360° 分层方向、出生在杠杆轮廓 `tEdge = min(tX,tY) + 0..3px`，距离/速度各自打乱，`life = dist / speed`。
  - 层级与遮罩同 Context Gear：点阵 `z-index:1`、火星 canvas `z-index:0`、杠杆与档位标签 `z-index:2`；火星中心 3×3 邻域命中可见圆点遮罩即不绘制，不会盖在圆点与文字上。
  - 滑行：rAF 凸缓动 `0.28p + 0.72p²`，时长 `clamp(140 + dist*0.5, 150, 255)ms`；落定瞬间触发落档三件套——杠杆 WAAPI 回弹抖动（370ms）、3 层回弹涟漪环、火星喷发；`Off` / Default 不喷火星。
  - 尊重 `prefers-reduced-motion`：静态点阵，无脉动 / 无火星。
- **修复点击被旧状态取消**：dsh-claude-style 切换档位后外部状态会先回流一条旧档位，曾导致滑行与火星被取消；当前用 800ms 短保护窗忽略旧值回流，保证每次点击都完整滑行并触发火星。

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

- `lib/index.js` — DSH 插件宿主入口：启动时定位同 profile 的 `dsh-claude-style` 并调用补丁器（失败只记日志，不阻塞 DSH 启动）。
- `lib/patch.js` — 幂等补丁/备份/升级逻辑（无第三方依赖）。
- `cordis.patch.yml` — DSH bundle 清单（`dsh.bundle.patch`）。
- `effort-gear-ui.js` — 滑块 UI 可读源码（顶层 `function M1(e){` … `/* EFFORT_GEAR_V1_END */`；0.24.0 由补丁器重命名为 `z1` 并替换 `M1`/`Sl`/`k1`/`AS` 依赖名）。
- `apply-effort-gear.mjs` — 手动补丁脚本（无第三方依赖，仅用 Node 内置模块）。
- `screenshots/v1.1.0-three-tiers.png`、`v1.1.0-seven-levels.png`、`v1.1.0-live-plugin.png` — 本机正式 DSH 窗口实拍；`screenshots.json` — 市场详情页 3 张预览图声明。
- `LICENSE` — MIT。

## 兼容性说明

- 已在 `dsh-claude-style@0.24.0` 的 `lib/client.js`（1,564,825 字节原版）上实测；`0.25.x` 的 `M1`→`jS` 分支按包结构实现，未在本机 0.25 包上实拍。
- 2026-12-30 的 0.24.0 里顶层已有 `function M1(e){` 思考档位解析器，因此补丁后的滑块组件必须命名为 `function z1(e){` 并改用原 `M1(raw)` 解析函数；脚本已处理，直接照搬 0.25.0 命名会让皮肤初始化失效。
- 本工具只替换推理等级滑块 UI 与交互；底栏按钮、悬停/固定弹窗、Esc/外部点击关闭、模型切换、Default 档、无档位模型等全部沿用 `dsh-claude-style` 原逻辑。

## 致谢

- 落档火星规格、点阵遮罩与磁吸缓动行为来自同作者的 [Context Gear](https://github.com/xubbllanan-lab/dsh-context-gear) v0.2.12。
- 宿主皮肤：`dsh-claude-style`（按其许可使用与本地补丁，不在本仓库分发其原始代码）。

## License

MIT
