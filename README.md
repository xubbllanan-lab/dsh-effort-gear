# Effort Gear（`dsh-effort-gear`）

**当前版本：v1.3.20**（2027-01-01）——**点标签掉帧根治（L-gate）**版本：①**隐藏模型弹窗重建门控（L-gate）**：皮肤在宿主每次重渲染时都会无条件重建已收起的模型弹窗（约 109 个节点 + footer），这些隐藏 DOM 的增删改会通过页面里的 `:has()` 规则触发全页 CSS 样式重算、叠在点标签滑入动画上造成掉帧；v1.3.20 在 `lib/patch.js` 的 `buildPatched()` 中为 `L()` / `layout()` 加门控，弹窗收起时不再重建、打开时照常构建，页面无异常。同条件实测点标签 `UpdateLayoutTree` 总耗时由约 **276ms / 峰值 17.63ms** 降至 **103～153ms / 峰值 13～15ms**；②**滑行窗口静默 Q5 调度器**：点标签滑行的约 650ms 内暂停皮肤 Q5 调度器的滑块状态刷新与弹窗重定位，窗口外照常运行；③单元测试 **20/20** 通过。④以下为 **v1.3.18 定稿特性**（继续沿用）：**系统默认手光标 + 精确落点滑行**版本：①**光标改为系统默认手形（`cursor: pointer`）**：直接调用系统原生链接手光标（Windows 即 `IDC_HAND`），自动跟随你电脑的系统光标方案与 DPI，**彻底移除全部内嵌光标图片与自定义热点**，鼠标移到滑块上就是系统默认的那只手；②**修复点击底部档位数字时“愣一下再瞬移”的问题**：点数字标签触发宿主切档会产生约 130–180ms 渲染帧空窗，旧墙钟插值恢复绘制时把进度直接跳到终点；现改为**单帧步进封顶 18ms**（60fps 正常速度不变，卡顿帧不折算成瞬移），恢复后能看到连续 3–5 个中间位置平滑滑入目标档，实测落点误差 `0px`；③**拖动三规则定稿**：鼠标指到哪个档位滑块就滑到哪个档位（同一次按住不松手可连续跨档往返），精确吸附在档位点上、绝不停在两档中间缝隙，松开提交当前档位并喷射分级火星；④**磁吸滑行**：凸缓动 `0.62p + 0.38p²`、时长 `clamp(46 + dist × 0.24, 55, 105)ms`（约 55–105ms）；⑤代码精简与补丁幂等加固：`lib/patch.js` 内容一致即跳过写入，自愈合守卫按 `mtimeMs/size` 变化触发补打。单元测试 **19/19** 通过。
把 **dsh-claude-style** 皮肤里原有的「推理等级 / 思考强度」滑块，替换成与 **Context Gear** 同风格的圆点条带 UI：杠杆左侧 6 行紧凑小圆点（点径 `Ø3.1px`、行距 `4.0px`），条带紧贴杠杆左沿零灰缝。**v1.3.5 起小圆点不再是原地闪烁，而是从杠杆左沿（右端）以 100% 存活率生成、持续从右往左流动，左端存活率降到 0%，小点随流动按存活概率逐渐消失**；档位越高，条带流动越快（`16 → 120 px/s`）。**v1.3.6 起切换档位时小点条带不再瞬间硬切：颜色与流动速度按 320ms smoothstep 从旧档平滑过渡到新档，位置连续不跳变**（点击档位标签、拖拽轨道、宿主同步换档都走同一段过渡，与 Context Gear 的 320ms 交叉淡化+速度缓动一致）。同时保留磁吸滑行、悬停立即弹出并爆发、落档撞击差速火星与回弹涟漪。

**从 v1.3.0 起，本插件为纯手动模式：Auto 思考强度功能已彻底移除。** 插件不再读取或改写任何 LLM 请求参数，不挂钩模型调用，不自动切换思考强度，目的是避免自动切档打穿提示词前缀缓存、造成重复计算与额外费用。**v1.3.1** 修复了杠杆前灰缝和 `Max` 标签偏心问题；**v1.3.3** 把小圆点改为随档位变频的闪烁（已被 v1.3.5 的右→左存活流动取代）；**v1.3.4** 把滑块特效对齐 Context Gear：鼠标悬停底栏思考强度按钮**立即弹出**弹窗并让滑块爆发火星，落到**任意档位（含最低档 `Off`/`Low`）**都会撞击喷出该档位颜色、速度分级的差速火星；**v1.3.5** 小点逻辑改为**右→左流动 + 固定存活阈值逐渐消失**，档位越高流速越快；**v1.3.6** 切换档位时小圆点条带增加 **320ms smoothstep 过渡动画**：颜色与流动速度同步从旧档缓动到新档，点击档位、拖拽轨道与宿主状态回流都平滑过渡，不再瞬间硬切；**v1.3.7** 两边圆点条带同步从 5 行改为 **6 行紧凑点阵**（点径 `1.55px`、行距 `4.0px`，条带高度不变）；**v1.3.8–v1.3.9** 曾尝试拖动连续跟手与 `SNAP_SMOOTH` 曲线（其中 `v1.3.10` 方向逐档吸附、`v1.3.12` 指针跟随初版均已迭代收敛）；**v1.3.13** 统一收敛为清晰的指针指向最近档跟随 + 精确落档，并新增黑描边抓手光标与自愈合补丁守卫。

> 这是一个 DSH 插件包（`dsh.bundle` 清单齐全），安装到 DSH profile 后会在启动时自动为同 profile 的 `dsh-claude-style` 皮肤打上补丁；不改 DSH 依赖，也不修改皮肤源码仓库。支持 `dsh-claude-style` **0.24.x** 与 **0.25.x**（Windows）。

## 界面预览（v1.3.18 最新实拍）

以下 **4 张 v1.3.18** 界面图片全部取自本版本在家庭电脑正式 DSH 窗口实拍的全新截图（`dsh-claude-style@0.25.0`），未拿旧版本截图改名充数（更早的 `v1.3.14-live-*`、`v1.3.13-live-*` 等历史图保留在 `screenshots/` 目录归档不删除，收入下方历史归档折叠区）：

**1. 手动三档实拍对比（Low / Medium / Max 弹窗实拍拼图）：**

![v1.3.18 手动三档实拍拼图](./screenshots/v1.3.18-live-three-tiers.png)

**2. 光标说明（系统默认手光标）：**

- 鼠标移到滑块轨道、旋钮或底部档位数字上时，显示的是**系统默认的手型光标**（CSS `cursor: pointer`，在 Windows 上对应系统 `IDC_HAND` 链接手光标），插件代码内不再嵌入任何光标图片或自定义热点坐标；
- 光标外观完全跟随你电脑本身的系统光标方案与 DPI 设置，原生清晰、无第三方图片版权或渲染模糊问题。

**3. 三档弹窗单独实拍（含杠杆位置、圆点条带与档位高亮）：**

| 手动 Low（第 2 档） | 手动 Medium（第 3 档） |
| --- | --- |
| ![v1.3.18 Low 弹窗](./screenshots/v1.3.18-live-Low-popover.png) | ![v1.3.18 Medium 弹窗](./screenshots/v1.3.18-live-Medium-popover.png) |

**手动 Max（最右侧高档位）：**

![v1.3.18 Max 弹窗](./screenshots/v1.3.18-live-Max-popover.png)

<details>
<summary>历史版本截图归档（v1.3.13 / v1.3.10 / v1.2.x 含已移除的 Auto 按钮 / v1.1.0 旧版点阵，仅存档，不代表当前版本）</summary>

以下 v1.3.14 历史实拍图仅作归档（其中 grab-cursor 图展示的内嵌 Phosphor 手光标已在 v1.3.18 移除，当前已改为系统默认手光标），文件保留不删除：

![v1.3.18 Low / Medium / Max 三档实拍拼图](./screenshots/v1.3.18-live-three-tiers.png)

![v1.3.18 定制手型光标（张开手与握紧手）](./screenshots/v1.3.18-live-grab-cursor.png)

![v1.3.18 Low 档弹窗实拍](./screenshots/v1.3.18-live-Low-popover.png)

![v1.3.18 Medium 档弹窗实拍](./screenshots/v1.3.18-live-Medium-popover.png)

![v1.3.18 Max 档弹窗实拍](./screenshots/v1.3.18-live-Max-popover.png)


以下 `v1.3.13-live-*` 图片属于 v1.3.13 历史版本（旧粗黑边手型光标已被 v1.3.18 取代），文件保留归档不删除：

![历史归档：v1.3.13 三档图](./screenshots/v1.3.13-live-three-tiers.png)

![历史归档：v1.3.13 旧粗边抓手图](./screenshots/v1.3.13-live-grab-cursor.png)

![历史归档：v1.3.13 Low](./screenshots/v1.3.13-live-Low-popover.png)

![历史归档：v1.3.13 Medium](./screenshots/v1.3.13-live-Medium-popover.png)

![历史归档：v1.3.13 Max](./screenshots/v1.3.13-live-Max-popover.png)



以下 `v1.3.10-live-*` 图片属于 v1.3.10 历史版本（其中多张与早期版本字节相同，已于 v1.3.13 更正说明并停止作为主预览展示），文件保留归档不删除：

![历史归档：v1.3.10 三档图](./screenshots/v1.3.10-live-three-tiers.png)

![历史归档：v1.3.10 High 弹窗](./screenshots/v1.3.10-live-High-popover.png)

![历史归档：v1.3.10 弹窗与底栏](./screenshots/v1.3.10-live-bottom-ui.png)

![历史归档：v1.3.10 纯底栏](./screenshots/v1.3.10-live-bottom-bar.png)

![历史归档：v1.3.10 悬停爆发](./screenshots/v1.3.10-live-hover-open-sparks.png)

![历史归档：v1.3.10 Max 弹窗](./screenshots/v1.3.10-live-Max-popover.png)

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

姊妹插件 [Context Gear](https://github.com/xubbllanan-lab/dsh-context-gear) **自 v0.2.15 起也已彻底移除 Auto**，只保留 `300K / 600K / 1M` 纯手动三档，与本插件一样按会话固定档位使用。本仓库不包含 Context Gear 代码，也不对它的开关做任何干预。

## 功能

- **纯手动思考强度（v1.3.0 起，沿用至 v1.3.18）**：只渲染与替换滑块 UI；选档调用皮肤原生 `onPick`，最终走 DSH 原生 `session/selectModel`，插件不改写任何请求、不发任何前端网络请求。
- **任意档位数全部渲染**：档位从模型 `reasoning.efforts` 实时读取，不写死 4 档；Kimi `kimi-k3.2-flash` 6 档（`Off/Low/Medium/High/Xhigh/Max`）、7 档含 `Minimal` 模型均可点、标签不重叠。轨道下方保留可点击档位标签，也支持拖拽轨道与键盘 `←/→/Home/End`。
- **条带只在杠杆左边，小点右→左流动 + 存活率逐渐消失，紧贴杠杆零灰缝（v1.3.9）**：6 行小圆点（半径 `1.55px`、列距 `5.5px`、行距 `4.0px`，Canvas ≥2x 超采样）从轨道左端铺到杠杆左沿。横坐标 `x` 处的局部存活率 `p = stripDotProb(x, leftCx, clipRight)` 从左往右线性 `0% → 100%`（轨道左端首列格心处为 `0%`，杠杆左沿 `clipRight` 处为 `100%`）。小点以无限列号 `k` 作为身份，随 `scrollPx` 持续从右往左移动：`x = startX + k×5.5 − scrollPx`，新列从杠杆右沿进入，出生时 `p=1` 即 100% 存活。每颗点有固定存活阈值 `T = hash(row, k) ∈ [0,1)`，仅当 `p(x) > T` 时才绘制（`stripCellOn(r,k,p)`）；随小点向左流动 `p(x)` 逐渐降到 `T` 以下，该点按概率消失且不会复活。任意一帧的空间存活率都严格跟随 `0% → 100%` 斜坡。`scrollPx` 按档位流速累加：`stripSpeedForTier(n,i) = 16 + 104 × (i/(n−1))^1.35` px/s（最低档 16、最高档 120，6 档模型约 `27.8 / 46.5 / 68.5 / 93.0 / 120.0 px/s`），切档时流速平滑变化，位置连续不跳变。`prefers-reduced-motion` 下不滚动，冻结当前帧按同样阈值静态显示（仍是 0%→100% 存活率斜坡）。纯色绘制、恒 `alpha=1`（**v1.3.9 起切档采用 320ms smoothstep 过渡：颜色 `mixC(from,to,eased)` 与流速 `from + (to−from)×eased` 同步缓动，位置由 `scrollPx` 连续积分不跳位置；点击档位标签、拖拽轨道、宿主同步换档均走该过渡，`prefers-reduced-motion` 下瞬时切换不滚动**）。条带右边界通过 CSS `clip-path: inset(0 <rightInset>px 0 0)` 在杠杆左沿连续裁切，并与杠杆 `knob.style.translate` 在同一函数里用同一个 `knobX` 同时写入——静止和滑行途中都不留灰缝、不越过杠杆，杠杆右侧始终是干净的灰色空槽。`Off` 档为空，`Default` 档沿用原皮肤逻辑（此时杠杆隐藏，条带铺满轨道）。
- **没有左飞火箭 / 方块 / 拖尾**：旧版 V1 的飞行物、方块点、尾焰与残留全部删除；小圆点实色与档位高亮色一致（墨绿→青蓝→深蓝随档位渐变，暗色主题自动提亮），不再有深浅不一或半透明鬼影。
- **落档火星与 Context Gear 逐项对齐**：
  - 采用 Context Gear 三档 `IMPACT_BURST_SPEC` 锚点：**300K**（12 颗、10–20px、13–52px/s、绿色系）、**600K**（32 颗、20–36px、24–92px/s、青色系）、**1M**（64 颗、34–52px、35–130px/s、蓝色系）及各自 4 色 palette；**v1.3.4 起每个档位（含最低档 `Off`/`Low`）落到即喷火星**：最低档 = 300K 锚点、最高档 = 1M 锚点、中间档按档位序号线性插值（3 档模型正好落在 300K / 600K / 1M），档位越高火星数量、扩散距离、速度上限越大（档内速度 13–52 → 24–92 → 35–130px/s，约 4 倍速差，同一时刻有快有慢散成一片，不是等速圈）。
  - 火星是半径 `1.7px` 的小圆点，零重力直线、360° 分层方向、出生在杠杆轮廓 `tEdge = min(tX,tY) + 0..3px`，距离/速度各自乱序槽位铺开，`life = dist / speed`。
  - 层级与遮罩同 Context Gear：点阵 `z-index:1`、火星 canvas `z-index:0`、杠杆与档位标签 `z-index:2`；火星中心 3×3 邻域（先减去火星 canvas 的 24/44px 偏移再采样点阵遮罩）命中可见圆点即不绘制，不会盖在圆点与文字上。
  - 滑行：rAF 凸缓动 `0.62p + 0.38p²`，时长按距离自适应 `clamp(46 + dist * 0.24, 55, 105)ms`（约 55–105ms）——越接近档位吸附越快；点击底部档位数字标签同样走该滑行，并按单帧步进封顶 18ms 处理宿主切档帧空窗，恢复后平滑滑入不瞬移。落定瞬间触发落档三件套——杠杆回弹抖动（370ms）、3 层回弹涟漪环、火星喷发。
  - **v1.3.4 悬停即弹出 + 打开即爆发火星（对齐 Context Gear）**：补丁把原生思考强度弹窗的悬停计时器从 `100ms 开 / 100ms 关` 改为 **`0ms 立即开 / 280ms 关`**（与 Context Gear 的 280ms 收起一致），鼠标移到输入框底栏思考强度按钮上弹窗立刻出现；弹窗从关到开的瞬间，当前档位的杠杆立即爆发一组火星 + 回弹环 + 杠杆回弹抖动（不用先点档位）。
  - 尊重 `prefers-reduced-motion`：在减少动态效果偏好下冻结小点流动（按固定阈值 `stripCellOn(r,k,p)` 静态显示，仍是 0% → 100% 存活率斜坡）、关闭火星喷发与杠杆回弹位移动效。
- **修复点击被旧状态取消**：dsh-claude-style 切换档位后外部状态会先回流一条旧档位，800ms 短保护窗忽略旧值回流，保证点击完整滑行并触发火星。
- **系统默认手光标（v1.3.18 起）**：滑块轨道 `.dsh-claude-effort-track` 及内部子元素、拖拽全局态与档位标签统一使用 CSS `cursor: pointer`（Windows 下调用的就是系统 `IDC_HAND` 原生链接手光标），跟随用户系统光标方案与 DPI，**不内嵌任何光标图片、不使用自定义热点**，也不再有不同光标图形切换。
- **自愈合补丁守卫（v1.3.13）**：插件宿主启动完成首次补丁后，持续守护 `<profile>/node_modules/dsh-claude-style/lib/client.js`：
  - 监听机制：`fs.watch` 监听目标目录（`persistent: false`）+ 100ms 防抖合并写入事件，外加每 2 秒一次的 `stat` 兜底轮询（定时器 `unref()`）；
  - 触发条件：发现目标文件不含当前版本标记 `EFFORT_GEAR_PLUGIN_REV 1.3.20` 时立即从备份重打补丁；
  - 备份零污染保护：重打补丁或建立备份前先执行 `buildPatched` 锚点完整性校验，只有确认是未被半写/未损坏的 pristine 原版内容才允许写入备份文件，避免 pnpm 写到一半的文件污染原版备份；
  - 退出零残留：所有 watcher、防抖 timer、轮询 timer 都在插件 dispose / 卸载时精确清理，`unref` + `persistent:false` 保证普通 Node 进程加载完补丁后自然退出（关闭窗口即退出，不留后台常驻）；
  - 配置开关：默认开启，可在 profile `cordis.patch.yml` 对应插件项 `config` 中设 `patchGuard: false` 关闭守卫（仍保留启动时打一次补丁）。
  - **注意边界**：守卫保证的是**磁盘上的 `client.js` 文件**始终保持当前版本（1.3.20）补丁状态（下次刷新页面或重启 DSH 时读到的就是补丁版）；如果补丁是在 Chromium 已经加载了旧脚本之后才被外部覆盖又补回的，当前内存里已加载的旧页面不会热替换，刷新/重启一次窗口即可。

## 宿主 HTTP 接口（v1.3.9）

只保留一个只读健康检查（同源 / 回环 trust fence）：

- `GET /dsh-effort-gear/api/health` → `{ ok: true, version: "1.3.20", mode: "manual-only", auto: false, autoSupported: false, seam: "manual-only", patch: { guardEnabled: true, guardActive: true, lastRevision: "1.3.18", patchCount: 1, repairCount: 0, ... }, ... }`（`patch` 字段实时反映补丁守卫状态：`guardActive` 是否启用中、`lastRevision` 当前补丁修订号、`patchCount` 累计打补丁次数、`repairCount` 运行期自动补打修复次数）。
- 旧版的 `/dsh-effort-gear/api/state` 与 `/dsh-effort-gear/api/set` **已移除**（请求返回 405），即使向 `/api/set` 传 `{"auto": true}` 也不会开启任何自动模式。
- **老版本升级兜底**：如果从开着 Auto 的 v1.2.x 升级，若 profile 目录里残留 `.dsh-effort-gear/auto-state.json`，启动时**不会读取它**，而是直接改名归档为 `auto-state.retired-<时间戳>.json`（保留文件不删除，且永远无法恢复成自动开启）。包内也不再包含 `lib/auto.js`。

## 更新记录

- **v1.3.20（2027-01-01）**：①**隐藏模型弹窗重建门控（L-gate）**：`lib/patch.js` 的 `buildPatched()` 为皮肤 `dsh-claude-style` 的模型弹窗构建函数 `L()` 与 `layout()` 加门控——模型弹窗收起时跳过隐藏 DOM 清空重建，打开后照常构建；②**Q5 调度器滑行窗口静默**：点标签滑行的约 650ms 内暂停 Q5 调度器的滑块状态刷新与弹窗重定位；③点标签卡顿实测改善（L-gate 前后同条件 A/B）：`UpdateLayoutTree` 总耗时约 **276ms → 103～153ms**、峰值 **17.63ms → 13～15ms**；临时删除全页 160 条 `:has()` 规则对照为 **60～68ms**；单测 **20/20** 通过；④行为验证：模型弹窗收起态节点保持 2 个、footer 0；悬停打开后 109 个节点、footer 3，模型列表完整正常。
- **v1.3.18（2026-12-31）**：①**光标改为系统默认手光标**：滑块轨道、旋钮、档位标签及全局拖拽态统一改为 CSS `cursor: pointer`（Windows 下调用的就是系统 `IDC_HAND` 原生链接手光标），删除全部自定义光标变量、内嵌光标图片与光标绘制代码；②**修复点底部档位数字卡顿瞬移**：滑行计时改为按实际帧间隔 `dt` 累加且单帧封顶 `18ms`（`Math.min(dt, 18)`），宿主切档引发的渲染空窗不再折算成终点瞬移；③**代码精简与去重**：`setKnob` 按上次 CSS 值去重写入，`update()` 加状态指纹早退（宿主约 28ms 轮询但状态未变时直接返回），移除多余的 0ms 同步定时器与冗余绘制；④**补丁与守卫精简加固**：`lib/patch.js` 按内容幂等返回 `up-to-date`，`lib/index.js` 自愈合守卫仅在目标文件 `mtimeMs/size` 变化时执行补打；⑤单元测试更新为 `cursor:pointer` 契约，**19/19 通过**。
- **v1.3.15–v1.3.17（2026-12-31，内部迭代版本）**：围绕拖动三规则、点标签手感与光标样式做过内部试验迭代（曾试验多种内嵌手型光标方案），最终在 v1.3.18 统一收敛为**系统原生手光标（无自定义图片）** + 指针最近档精确落点 + 限速平滑滑行。
- **v1.3.14（2026-12-31）**：①**手型光标换新**：改用 Phosphor Icons（MIT）的 `hand-fill`（张开手）与 `hand-grabbing-fill`（握拳手）圆润曲线手型路径，白填充 `#ffffff`、单 `<path>`，去掉旧版手绘折线多边形与 `1.5px` 内部粗指缝线；②**描边改细**：外描边从 `2.2px` 降为 `stroke-width="9"`（32px 实宽约 `1.125px`），热点从 `(16, 12)` 移到掌心 `(16, 14)`；③**修复按住拖动不变握拳手的 CSS 优先级 bug**：原全局 `grabbing` 规则优先级 `(0,1,2)` 低于轨道 `grab` 规则的 `(0,3,1)`，补上 `html[data-dsh-effort-grabbing="1"] body[data-dsh-claude-style] .dsh-effort-gear .dsh-claude-effort-track *` 选择器（优先级 `(0,4,2)`），确保按住拖动时轨道与旋钮计算样式切实切为握拳手；④单测 **19/19** 通过（加严契约：断言 grabbing 与 grab 使用不同 path、grabbing 规则包含高优先级轨道选择器）。
- **v1.3.13（2026-12-31）**：①**拖动收敛为指针指向档位 + 精确落档**：`dragDetentIndex` 以轨道可用行程 `trackWidth - 16` 和各档位中心的中点分界做最近邻档位映射，彻底移除早期“一托冲最右”与 v1.3.12 初版可能卡在某个档位的缺陷，同一按住动作可连续左右换档；每次落点都是 `posForIndex(k)` 精确档位坐标，绝不悬停缝隙；②**黑描边抓手光标**：悬停张开抓手、按住拖动握紧抓手（`data-dsh-effort-grabbing="1"` 联动 `html` 全局锁定），均为白填充 + 黑描边 SVG；③**自愈合补丁守卫**：新增运行期 `fs.watch` + 2 秒 `stat` 轮询守护 `dsh-claude-style/lib/client.js`，`pnpm install` 或外部覆盖冲掉补丁后自动补打，`/api/health` 新增 `patch` 状态字段；④`lib/patch.js` 写入/更新 pristine 备份前增加 `buildPatched` 原版锚点校验，防止半成品文件污染备份；⑤`PATCH_REV`、`DESG_UI_REV`、`PLUGIN_VERSION` 统一升至 `1.3.13`，单元测试 **19/19** 通过（新增指针跟随落点、光标样式、补丁守卫等契约测试）。
- **v1.3.12 / v1.3.11 / v1.3.10（2026-12-31，迭代过程版本）**：围绕拖动交互与界面细节迭代（其中 v1.3.10 曾采用方向逐档吸附、v1.3.12 引入指针最近档映射），其拖动方向策略已在 v1.3.13 统一收敛定稿为“指针指到哪档滑到哪档、绝不停在档位中间”。
- **v1.3.9（2026-12-31）**：**圆点条带与 Context Gear 同步从 5 行改为 6 行紧凑点阵**：点半径 `1.55px`（`Ø3.1px`）、行距 `4.0px`、条带高度保持 `30px` 不变，Canvas 继续 ≥2x 超采样；`PATCH_REV` 升至 `1.3.8`，单元测试 15/15 通过。
- **v1.3.6（2026-12-31）**：**切换档位时小点条带增加平滑过渡动画（与 Context Gear 同逻辑）**：①引入 `STRIP_TRANSITION_MS = 320` 与 smoothstep 缓动，换档时颜色按 `mixC(fromSt.color,toSt.color,fadeE)` 从旧档过渡到新档，流动速度按 `fromSt.speed + (toSt.speed−fromSt.speed)×fadeE` 从旧档缓动到新档，`scrollPx` 连续积分位置不跳变；②修复点击档位标签与宿主同步换档会 `instant=true` 直接硬切的问题，现在点击/拖拽/宿主状态回流都走 320ms 过渡，`prefers-reduced-motion` 下仍瞬时切换；③`PATCH_REV` 升至 `1.3.8`，单元测试 15/15 通过；正式窗口逐帧实测 Low→Max 颜色经 13 个中间色过渡、流速 `34.2 → 95.2 → 120.3 px/s`，Context Gear 同步实测 300K→1M 颜色经 13 个中间色过渡且双层交叉淡化峰值占用率 `0.337 > 稳态 0.294`。
- **v1.3.5（2026-12-31）**：**小点改为“右→左流动 + 存活率逐渐消失”**：①删除 `stripBlinkOn` 原地闪烁与 `freqForTier`，改为无限列号身份 `k` 的滚动点阵；小点从杠杆左沿（右端）100% 存活率生成，随 `scrollPx` 从右往左移动、向左时局部存活率 `p(x)` 线性降到 0%，每颗点按固定阈值 `T=hash(row,k)` 在 `p(x) ≤ T` 时消失；②新增 `stripSpeedForTier(n,i)=16+104×(i/(n−1))^1.35` px/s 档位流速阶梯，档位越高流动越快；③保留 `stripDotProb` 0%→100% 密度斜坡、`stripCellOn` 固定阈值语义与 `clip-path` 零灰缝；`prefers-reduced-motion` 冻结流动静态显示。`PATCH_REV` 升至 `1.3.5`，单元测试 15/15 通过；本机正式窗口实测 5 档小点流动速度 `29.1 / 46.3 / 69.3 / 92.4 / 121.2 px/s`（理论 `27.8 / 46.5 / 68.5 / 93.0 / 120.0`），由逐帧追踪每行小点中心左移量得到；各档左→右分箱占用率均呈右密左疏斜坡。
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
   - 重复启动是幂等的，不会重复改文件；从旧版本升级或发现文件回到原版会自动从 pristine 备份重打当前 `1.3.20` 补丁；**v1.3.13 起运行期间补丁守卫持续开启**，宿主依赖同步（`pnpm install`）或外部进程覆盖 `client.js` 导致补丁被冲掉时，无需人工补打，守卫会自动恢复磁盘补丁文件。
3. 验证：把鼠标移到输入框右下角思考强度按钮（显示当前档位名，如 `Max`）→ 弹窗**立即弹出**，当前档位杠杆四周当场爆发火星；点击任意档位（含 `Off` / `Low`）：弹窗右上角**没有 Auto 胶囊**；杠杆先磁吸滑到新档，落定瞬间喷出对应档位颜色、速度分级的差速火星与回弹环，底栏触发器显示对应档位名；条带始终在杠杆左侧，小圆点从杠杆左沿（右端）持续向左流动，右密左疏、左端逐渐消失，档位越高流得越快。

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

然后重启 DSH。**注意**：升级或重装 `dsh-claude-style` 会覆盖此补丁；用插件方式的话，v1.3.13 起由运行中的补丁守卫自动补打（若插件尚未加载则下次启动时自动重打），手动方式需要重新执行脚本。

## 实测验证（v1.3.20，2027-01-01）

- **单元测试**：`node --test tests/strip.test.mjs tests/manual-only.test.mjs` → **20/20 通过**（新增 v1.3.20 L-gate 单测 `buildPatched gates the hidden model popover rebuild (L-gate, v1.3.20)`，覆盖幂等与无对应锚点时 `lGateTuned=false`）。
- **真机实测（家庭主机，CDP 模拟真实鼠标按下/松开，`dsh-claude-style@0.25.0`）**：
  - 点标签（Max → Off）同条件 A/B：L-gate 之前 `UpdateLayoutTree` 总计约 **276ms / 最大 17.63ms**；L-gate 之后 **103～153ms / 最大 13.0～15.0ms**；临时删除全页 160 条 `:has()` 规则对照约 **60～68ms / 最大 4.1ms**（定位 `:has()` 为放大器、隐藏模型弹窗重建为主触发源）。
  - 模型弹窗行为：收起态 `.dsh-claude-model-popover[data-open="false"]` 内节点数保持 **2**、footer 子节点 **0**（门控生效）；鼠标悬停触发按钮后 `data-open="true"`，弹窗节点 **109**、footer **3**，模型列表文本完整正常。
  - 页面无异常，点击后 `window.__Lskip` 递增说明门控确实在拦截隐藏弹窗重建。
- **已知剩余**：约 10～15ms/次的剩余样式重算来自宿主 React 更新触发其他插件残留的 `:has()` 规则（timeline / cost-meter / image-gen 等 160 条），本轮未改。

## 实测验证（v1.3.18，2026-12-31）

- **单元测试**：在仓库目录执行 `node --test tests/strip.test.mjs tests/manual-only.test.mjs`，**19/19 通过**（光标契约断言：不含自定义光标变量与 PNG base64、不含箭头覆盖、轨道与拖拽态均为 `cursor:pointer!important`）；姊妹插件 Context Gear `v0.2.26` 同期 `node --test tests/*.mjs` **11/11 通过**。
- **装机与重启自动打补丁实测（家庭主机 DESKTOP-A50L6OQ，Windows）**：
  - 从 pristine 原版备份校验锚点后执行 `patchClientFile` 打入 `v1.3.18` 补丁，重启 DSH 后磁盘 `client.js` 含 `EFFORT_GEAR_PLUGIN_REV 1.3.18` 与 `cursor:pointer!important` 规则，运行期间自愈合守卫未误回滚；
- **光标规则浏览器计算样式（getComputedStyle）实测**（正式窗口页面内读取，无任何测试样式注入）：
  - `.dsh-effort-gear .dsh-claude-effort-track`（轨道）、内部旋钮 `.dsh-claude-effort-knob` 与底部 `.desg-step` 标签的计算样式 `cursor` **均为 `"pointer"`**（Windows 原生系统手光标）；
  - 源码中自定义光标变量、内嵌光标图片与 `cursor:default` 残留数量均为 **0**；
  - 姊妹插件 Context Gear 的 `.dscg-track` 在弹窗打开状态下实测计算样式 `cursor` 同样为 **`"pointer"`**。
- **点底部数字标签滑行实测（修复卡顿瞬移前后对照）**：
  - 纯前端内部滑行在 6 帧内连续到位（`50.53 → 92.29 → 132.43 → 166.99 → 197.63 → 219.93 px`）；
  - 修复前点击数字标签会因宿主渲染空窗导致首帧不动、恢复时直接跳到 `220px`；修复后点击标签能观测到连续中间位置 `44 → 69.04 → 99.65 → 135.82 → 177.56 → 220px`，落点误差 **`0px`**，不再瞬移。
- **拖动三规则实测**（6 档模型，轨道宽 236px）：
  - 同一次按住不松手，指针连续经过多个档位并反向移动，旋钮每次都吸附到指针指向档位的精确中心，**落点误差 0px**，不冲最右、不卡在某档不动；
  - 指针停在最靠近档位缝隙位置或两档中间时，松手吸附在精确档位点上，**绝不停在两档之间**。
## 文件

- `lib/index.js` — DSH 插件宿主入口：启动时定位同 profile 的 `dsh-claude-style` 并调用补丁器，随后启动自愈合补丁守卫（`fs.watch` + 2 秒轮询，dispose 全量清理）；归档老版残留的 `auto-state.json`；只注册只读的 `/dsh-effort-gear/api/health`（含 `patch` 守卫状态）。**不含任何 LLM 调用包装。**
- `lib/patch.js` — 幂等补丁/备份/升级逻辑（无第三方依赖，`PATCH_REV = '1.3.20'`；含思考强度弹窗悬停计时器 `0ms/280ms` 调优锚点与内容一致性幂等写入）。
- `tests/manual-only.test.mjs` — 纯手动契约、接口移除、升级归档、双布局补丁与悬停计时器调优测试（9 项，含守卫与光标契约，不随安装包分发）。
- `tests/strip.test.mjs` — 条带 `0% → 100%` 空间分布概率、固定阈值空间哈希占用、右→左流动与存活率逐渐消失模拟、档位速度阶梯、全档位差速火星规格、`clip-path` 裁切同步、标签居中与补丁修订号测试（10 项，含指针落点映射契约，不随安装包分发）。
- `cordis.patch.yml` — DSH bundle 清单（`dsh.bundle.patch`）。
- `effort-gear-ui.js` — 滑块 UI 可读源码（顶层 `function M1(e){` … `/* EFFORT_GEAR_V1_END */`；0.24.x 由补丁器重命名为 `z1` 并替换 `M1`/`Sl`/`k1`/`AS` 依赖名），纯手动交互、零 `fetch` / `XMLHttpRequest`。
- `apply-effort-gear.mjs` — 手动补丁脚本（无第三方依赖，仅用 Node 内置模块）。
- `screenshots/v1.3.18-live-*.png` — v1.3.18 全新实拍图（Low/Medium/Max 三档实拍拼图与 Low/Medium/Max 三张弹窗高清裁剪图）；`screenshots.json` — 详情页预览图声明（只列当前 v1.3.18 这 4 张新图）。
- `LICENSE` — MIT。

## 兼容性说明

- 已在 `dsh-claude-style@0.24.0` 与 `dsh-claude-style@0.25.0` 的 `lib/client.js` 上构建验证；v1.3.18 在 `0.25.0`（家庭主机正式桌面 profile `kimi-k3.2-flash` 6 档）上实测通过。若皮肤版本布局没有思考强度弹窗悬停计时器锚点，补丁会跳过该项调优而其余照常生效。
- 2026-12-30 的 0.24.0 里顶层已有 `function M1(e){` 思考档位解析器，因此补丁后的滑块组件必须命名为 `function z1(e){` 并改用原 `M1(raw)` 解析函数；脚本已处理。
- 本工具只替换推理等级滑块 UI 与交互，并把思考强度弹窗自身的悬停计时器调为 `0ms 立即开 / 280ms 关`；底栏按钮、固定弹窗与 Esc/外部点击关闭、模型切换、Default 档、无档位模型等全部沿用 `dsh-claude-style` 原逻辑。

## 致谢

- v1.3.18 起鼠标光标为操作系统原生手光标（CSS `cursor: pointer` 调用系统 `IDC_HAND`），不再内嵌任何第三方光标图片；历史版本曾使用 Phosphor Icons（MIT）手型路径仅作为归档记录。
- 落档火星规格、点阵遮罩与磁吸缓动行为来自同作者的 [Context Gear](https://github.com/xubbllanan-lab/dsh-context-gear)。
- 宿主皮肤：`dsh-claude-style`（按其许可使用与本地补丁，不在本仓库分发其原始代码）。

## License

MIT
