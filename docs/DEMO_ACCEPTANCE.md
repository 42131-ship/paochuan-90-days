# P0 手机横屏 H5 Demo 验收记录

日期：2026-12-22 晚（Asia/Shanghai）  
范围：`demo/` 静态 H5 原型 **v0.3（手机横屏 + 现场警报 + 真实手势动作）** · 8 节拍 / 8 项工作 / 单机 · 未打包到 bilibilitoy / TapTap（等用户提供打包 CLI）。

## 1. 本轮用户纠偏与硬规则

> “事件触发要的不是给选择题，而是右上角或者左边触发后给人提示后让玩家再考虑下一步真实动作，不是光光选择题，动作是真的要有动作！绑扎、刷漆、除锈等等都是要做出相应动作的，不是做个选择题事件给完数值就没了！”

已作为最高优先级写进 [`AGENTS.md`](../AGENTS.md)：

- **事件不是 A/B 选择题弹窗**；现场问题触发后只在右上角/左侧给不挡视野的「警报 + 需要动作」提示，让玩家思考下一步。
- **绑扎真的拖绑带、拉棘轮；除锈真的来回刷；刷漆真的刷过掉漆面**；阀门、手轮、盖章等同理。未完成动作不回写结果；禁止选项代替劳动；禁止进度条自动涨满冒充动作；反馈要当帧可见，完成后才写状态/考核/广播/日志。

### 开发前 GitHub 调研（先于改代码）

精读 4 个相关仓库并记录于 [`RESEARCH_LOG.md`](RESEARCH_LOG.md) 当晚条目：

| 参考仓库 | 实际读到的关键点 | 本 Demo 取舍 |
| --- | --- | --- |
| `AliaksandrTarashkevich/wash-game` | 清洁满足感=即时脏→净对比；90% 后高亮残余并收尾；`StrokeTracker` 用相邻落点连线覆盖整段扫过的 texel；`controls.ts` pointer capture/取消；无失败计时 | 刷漆/除锈离屏 mask 即时显影；相邻 pointermove 间按 7/6px 插值盖印；94% 阈值 + 近满残余高亮 + 自动补匀；无秒做倒计时 |
| `Masth0/ScratchCard` | Canvas `destination-out` 擦除表层；达到 `percentToFinish` 才 finish；touch/mouse 共用笔划 | 自写除锈离屏 canvas 擦除 + 覆盖点计数；刷漆反向用沉积覆盖层 |
| `KyleBanks/powerwash-simulator` | Unity/Shader 教学复刻，核心是 mask 擦除与干净底层对比；非 JS 移动端实现 | 只印证 mask 思路；本项目不引 Unity/GPU RT，先用零构建 Canvas2D 落地 |
| `3tPepper/TieTheRope` | 实际是 15 段 Rigidbody2D 绳链钩子，不是绑扎/打结手势 | 不盲上自由绳物理；改为明确可测的两段绑扎手势：拖带过导环 + 棘轮往复拉紧，货箱摇晃随张力减小 |

## 2. 资产口径（延续）

- 全部 **3D 模型仍是 Sculta Rattle**：91 个 OBJ、67,804 三角面、约 2.53 MiB，全部通过 `sculta_inspect` 闭合校验；未更换建模器/未手写网格。
- 本轮新增的 `src/actions.js` 是 **Canvas2D 屏幕空间动作特写/UI 表现**，不是 3D 模型资产，也不冒充 Three.js/Sculta 几何。其工具、手部提示、锈层、漆面、绑带、手轮等均为程序化 2D 绘制。
- 角色刚性分段骨骼未改：`rig.test.mjs` 仍 **38,262 断言通过**，无软蒙皮权重。

## 3. 新交互流程与防绕过

1. **现场警报**：班次走到 `alertAt` 时 `session.taskActive=true`、班次计时冻结；`syncAlert()` 在右上角显示卡片（现场警报标签 / 标题 / 现场情况 / 需要动作 / 点按开工·亲手处理）。不弹居中模态，不出现 A/B 选项。
2. **可思考**：警报位置 `left=572, top=55, w=258, h=141`（844×390 实测），在右上镜头/菜单下方、广播下方，不遮中央驾驶台；不设倒计时。
3. **工作台**：点警报进入全屏工作区，左侧 16:9 动作 Canvas（552×318 CSS，内部 960×540 逻辑坐标），右侧 232px 纸质要领栏（动作说明、两步清单、实时进度、动态提示、收工按钮）。
4. **真实手势**：每种动作都有物理/视觉状态机；每帧即时画布反馈；输入用 Pointer Events + `setPointerCapture`，相邻移动事件间插值防止快滑漏刷。
5. **可暂停保留**：未完成时可点「← 先回驾驶台」，工作台关闭但 `taskActive` 保持、当前手势状态保留；右上警报 CTA 变「继续动作 · 亲手处理」；重开同一任务恢复原进度。
6. **不可绕过**：`skipBeat()` 在任务未完成时返回 false，不推进、不给分；右下按钮禁用并显示「先处理现场警报 ⚠」。
7. **完成才收工回写**：手势达阈值后仅进入完成态/绿色徽章/「收工 · 干得漂亮」按钮；此时 `session.actions` 仍为空、assessment 仍 0；点「收工」调用 `resolveTask(quality)` 才写状态/考核/广播/日志；之后按钮变「下班 · 下一班 ⏩」。

## 4. 八项真实动作引擎与验收

| 任务（节拍） | 引擎 / 手势 | 真实反馈 | 完成条件与质量 |
| --- | --- | --- | --- |
| 绑扎货箱（shift1） | `lashing`：按住带扣拖过左/右导环到棘轮；按住棘轮左右往复 | 绑带跟随指尖并逐段固定到导环；张力↑货箱摆动幅度实时↓；棘轮手柄随拉动偏移、张力条/百分比上升；到 100% 扣锁、货箱静止 | 路线 3/3 + 张力 100；`slackDrops≤2 && missedGrabs≤4` 为 good |
| 应急舵机（storm） | `wheel`：按住橙色手轮外圈沿圆周顺时针转 | 手轮实际旋转、油压指针 0→100%、警告灯红→绿 | 累计 2.0 圈；倒转弧度小 & 误抓少为 good |
| 交接班（handover） | `stamp`：按住铜章拖到签名线中央松手 | 铜章跟手、松手按下印章动画、红章「合格 PASS · 08:00」显现、铜章自动抬起归位 | 落点距中心 ≤94；歪盖会提示且归位；失误≤1 为 good |
| 用餐（meal） | `hold`（pour）：按住水壶把手 | 壶身倾斜、水柱/蒸汽/水滴；杯内汤面与面条鸡蛋逐步上涨；完成后「泡面好了！」 | 持续按住 2.1 秒到 100%；中断次数≤2 为 good |
| 油水分离器（shift3） | `wheel`：按住橙色排污阀手轮顺时针转 | 手轮旋转、15→5 ppm 表针回落、旁通条回落、油滴 | 累计 1.5 圈；同上质量 |
| 夜班提神（night4） | `hold`（wash）：按住红色冷水阀 | 阀轮旋转、水龙头水柱+水池涟漪+水花粒子、镜中困眼逐渐睁大、进度 100% | 持续 1.6 秒；中断≤2 为 good |
| 护栏保养（dawn） | `maintenance`：**两阶段** ①钢丝刷来回擦除锈层 ②漆刷拖动沉积新漆 | ①离屏 canvas `destination-out` 擦除锈层露出拉丝钢，锈点逐块消失、金褐碎屑粒子、80% 后残余锈点闪烁黄圈、94% 清残锈换工具；②湿亮青色新漆沿笔迹立即盖住底板，80% 后残余提示、94% 自动补匀并出现高光/闪光点 | 除锈覆盖≥94% → 自动进刷漆；刷漆覆盖≥94% → 完成；`wastedScrub≤5500 && overspray≤1400` 为 good |
| 离泊（port） | `hold`（horn）：按住铜汽笛拉环 | 拉环下沉、蒸汽云/扩散声波弧、日出港池、进度 100% | 持续 1.5 秒；中断≤2 为 good |

- 引擎覆盖 5 种类型、8 个任务实例；全 rough 路径同样必须完成 8 个动作，无免费通过。
- `actions.test` 全流程真实触摸驱动，全部 8 项 quality=good。

## 5. 自动测试结果

### 5.1 纯规则 `node demo/tests/game.test.mjs`（通过）

- 静态检查 8 节拍 / 8 任务，每个任务无 `options`（无选择题）；5 种手势引擎；绑扎步骤含导环/拉紧；维护步骤含钢丝刷除锈/漆刷新漆。
- 全 good：8 项、考核 **+6**、薪津 **¥7,280**、通过、verdict 含「下趟还带你」。
- 全 rough：8 项全部完成但 quality 均 rough；考核 **0**、薪津 **¥6,200**、passed=false、软重来、正结余、不死亡。
- 混合（前 3 项 good，余 rough）：考核 **+3** → ¥6,740；未知 quality 降级按 rough 处理（第一项 rough + 其余 good → 5）。
- 用餐拍场景 `cabin`，下一拍回 `bridge`；`skip()` 未触发警报时只把警报提前且返回 false；任务未完成时 `skip()` 持续 false；完成后才能进入下一拍；计时在任务挂起时冻结；状态 0–100。

### 5.2 横屏布局/输入生命周期 `node demo/tests/browser-smoke.mjs`（43/43 通过）

环境：Microsoft Edge headless（Chromium SwiftShader WebGL），CDP 模拟 844×390 DPR1.5 触摸手机；另切 390×844 / 915×412 / 896×414。全部真实坐标点击先过 `elementFromPoint` 防遮挡校验；手势用真实 `Input.dispatchTouchEvent`。

覆盖摘要：
1. 844×390 加载直接横屏、无旋转提示、无 scroll overflow、**DOM 中无 `#eventLayer` / `.option-btn` 选择题元素**。
2. 标题分栏、主按钮 44px；渲染 15 draw calls / 24,488 tris，缓冲 1266×585。
3. 竖屏提示可真实点击「仍要继续竖屏预览」，转回横屏自动消失。
4. 六页签单行 40px 高、验收信息与角色按钮不重叠、角色搬货切换正常。
5. 开始 → 等现场警报：`left=572, top=55, w=258`，bottom≈196；HUD 状态左/广播中右仍可见；跳过按钮 disabled，文案含警报；**此时 actions=0/assessment=0**。
6. 点警报开工作台：16:9 Canvas 552×318 在左，教练栏 232 在右，均在视口内；两步清单；收工按钮隐藏。
7. **真实触摸挂第 1 个导环** → state.next=1；点「先回驾驶台」→ 任务仍 pending、无奖励、警报 CTA 变「继续动作」；重开 → next 仍 1（不重置）；继续拖过第 2/3 导环 → phase=tension、points=4。
8. 真实触摸按棘轮并左右滑动 → 张力 100%、phase=locked、quality=good、actionDone=true；**此时 session.actions 仍 0、assessment 仍 0**（奖励等待收工）。
9. 收工按钮可见且高 38px 在视口内；真实点击收工后：actions=1、assessment=1、疲劳 51/晕船 42/心理 73、广播含「绑带吃上劲」、警报隐藏、跳过按钮解锁并显示「下班 · 下一班 ⏩」。
10. 回归：第三人称 58px 拇指键、真实触摸长按滑手前进、长按中旋转清输入并冻结计时、转回横屏可用、截图模式隐藏 HUD、暂停冻结/恢复。
11. 进入下一拍：出现不同工作警报「应急舵机失压 / 转动手轮，建立应急油压」，仍无选项。
12. 915×412 与 896×414 视口不溢出、警报卡在视口内；无 console error。

### 5.3 八项动作全流程 `node demo/tests/actions-smoke.mjs`（35/35 通过）

用真实 CDP touchStart / touchMove / touchEnd 逐项完成：

| 轮次 | 任务 | 引擎 | 收工后累计考核 | 收工后状态（疲劳/晕船/心理） |
| ---: | --- | --- | ---: | --- |
| 1 | 绑扎货箱 | lashing | 1 | 51 / 42 / 73 |
| 2 | 应急舵机 | wheel 2.0圈 | 2 | 56 / 45 / 75 |
| 3 | 交接班盖章 | stamp | 3 | 58 / 45 / 77 |
| 4 | 注水泡面 | hold 2.1s | 3 | 48 / 43 / 83 |
| 5 | 排污阀 | wheel 1.5圈 | 4 | 53 / 45 / 84 |
| 6 | 冷水冲脸 | hold 1.6s | 4 | 45 / 44 / 88 |
| 7 | 除锈→刷漆 | maintenance | 5 | 53 / 46 / 91 |
| 8 | 汽笛离泊 | hold 1.5s | 6 | 56 / 47 / 94 |

- 每项都检查：工作台 2 个步骤、0 个 `.option-btn`、开始前 actions=0；完成后 percent=100%、quality=good，**但收工前 session.actions 仍为 i**；收工后才变 i+1 且统计精确等于上表；skip 仅在该项完成后推进到下一拍。
- 维护扫刷实测：钢丝刷一趟横扫 6 行 → 锈点 154/154 全部清除，自动进 paint 阶段，`wastedScrub=2373`；刷漆 7 行 → 407/407 点全覆盖、`overspray=0`、quality=good。
- 最终：8/8 good、考核 6、薪津 ¥7,280、通过、结算可见、日志卡 1080×1920、8 条动手记录全部 `:good`、PNG blob 有效；点「再跑一条船期」后工作台复位为全新未完成的绑扎任务（`completed=false, next=0, tension=0, actions=0, assessment=0`，防重玩沿用上一局完成态）；无 console error。
- 说明：SwiftShader 软件渲染下 Canvas2D 动作全流程耗时数分钟，属于测试环境性能特征；工作台打开时已冻结 Three 渲染，仍待真机 GPU 性能验收与进一步按需重绘优化。

## 6. 实拍证据（28 张，均位于 `docs/assets/demo/`）

- **现场警报**：[`p0-alert-rail.jpg`](assets/demo/p0-alert-rail.jpg)（右上警报、HUD 可见、「先处理现场警报」禁用按钮）。
- **绑扎**：[`p0-work-lash-initial.jpg`](assets/demo/p0-work-lash-initial.jpg) → [`p0-work-lashing-route.jpg`](assets/demo/p0-work-lashing-route.jpg) → [`p0-work-lashing-done.jpg`](assets/demo/p0-work-lashing-done.jpg)。
- **应急舵机**：[`p0-work-steering-initial.jpg`](assets/demo/p0-work-steering-initial.jpg) → [`p0-work-steering-done.jpg`](assets/demo/p0-work-steering-done.jpg)。
- **交接班盖章**：[`p0-work-stamp-initial.jpg`](assets/demo/p0-work-stamp-initial.jpg) → [`p0-work-stamp-done.jpg`](assets/demo/p0-work-stamp-done.jpg)（铜章已抬起归位，露出红色合格章）。
- **注水泡面**：[`p0-work-pour-mid.jpg`](assets/demo/p0-work-pour-mid.jpg)（壶身倾斜、水柱/蒸汽、60%）→ [`p0-work-pour-done.jpg`](assets/demo/p0-work-pour-done.jpg)（「泡面好了！」满杯）。
- **夜班冲脸**：[`p0-work-wash-done.jpg`](assets/demo/p0-work-wash-done.jpg)（水花、睁眼、成功徽章）。
- **油水分离器**：[`p0-work-separator-done.jpg`](assets/demo/p0-work-separator-done.jpg)（15→5 ppm、100%）。
- **除锈→刷漆**： [`p0-work-rust-before.jpg`](assets/demo/p0-work-rust-before.jpg)（满板锈斑）→ [`p0-work-rust-cleaned.jpg`](assets/demo/p0-work-rust-cleaned.jpg)（锈层擦净露出拉丝钢，切到 ② 刷漆）→ [`p0-work-paint-done.jpg`](assets/demo/p0-work-paint-done.jpg)（湿亮新漆、高光、100%）。
- **汽笛离泊**：[`p0-work-horn-mid.jpg`](assets/demo/p0-work-horn-mid.jpg)（拉环吃劲、蒸汽/声波、71%）→ [`p0-work-horn-done.jpg`](assets/demo/p0-work-horn-done.jpg)。
- **结算与日志卡**：[`p0-work-settlement.jpg`](assets/demo/p0-work-settlement.jpg)、[`p0-log-card.png`](assets/demo/p0-log-card.png)（1080×1920；「动手记录」8 条 ✓；结余 ¥7,280）。
- **横屏标题/模型验收回归**：[`p0-title.jpg`](assets/demo/p0-title.jpg)、`p0-gallery-ship/engine/bridge/corridor/cabin/character-walk/character-carry.jpg`、[`p0-rotate-gate.jpg`](assets/demo/p0-rotate-gate.jpg)。旧 v0.2 选择题截图（`p0-event-card.jpg`、`p0-after-choice.jpg`）已从截图库删除，避免与现玩法混淆。

## 7. 尚未验证 / 下一步

- **动作表现从 2D 特写升级**：当前绑扎/除锈/刷漆是 Canvas2D 动作层，玩家手指确实在画布上完成物理手势；3D 世界仍是 Sculta 静态场景。下一步可在 Sculta 里建模真实甲板货箱、钢丝刷、漆刷与船员手部姿态，用刚体/参数动画把同一手势状态映射到 3D 工位（仍由 Sculta 建模）。本轮不把 2D 画面冒充 3D 手部动画。
- **真机**：iOS/Android WebView、bilibilitoy/TapTap 触摸精度、帧率与发热；当前只在 Edge headless 验收；Canvas 每帧重绘可在真机数据后做脏区/按需重绘优化。
- **音频**：绑带棘轮声、钢丝刷沙沙声、刷漆声、汽笛/水声均未接入；建议后续作为动作反馈的重要组成，首次手势里同步解锁 AudioContext。
- **内容量和数值**：8 个任务为首轮真实动作样片，数值/质量阈值需试玩校准；终版 15 分钟节奏、完整 74 卡池、更多动作类型（阀门、消防、厨房、系解缆等）待后续。
- **打包**：等用户提供 bilibilitoy/TapTap 打包 CLI 后验证真机包体、方向锁定与全屏。
