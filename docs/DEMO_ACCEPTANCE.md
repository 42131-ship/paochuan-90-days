# P0 手机横屏 H5 Demo 验收记录

日期：2026-12-22（Asia/Shanghai）  
范围：`demo/` 静态 H5 原型 **v0.2（手机横屏优先）** · **8 节拍 / 8 事件** / 单机 · 未打包到 bilibilitoy / TapTap（等用户提供打包 CLI）。

## 1. 本轮用户指令与执行顺序

1. **一切都是为手机横屏**：布局、HUD、事件卡、触控热区、镜头、验收页、结算与后续画面都以手机横屏（844×390 / 896×414 / 915×412）为第一设计尺寸；此前「竖屏优先」全部作废。
2. **每次开发前必须先到 GitHub 搜索相关开源项目对照，不盲目开做**：已写入用户全局约定、[项目协作约定](../AGENTS.md) 与固定日志 [RESEARCH_LOG.md](RESEARCH_LOG.md)。
3. 本轮在写代码前实际调研并精读了 3 个开源仓库（INKWAVE / Enclave Phaser Template / Pillar Valley），据此完成了横屏重做 + 触控/生命周期加固 + 8 节拍内容扩充。详细链接、可借鉴点、应避开的坑见调研日志。

## 2. 美术与资产口径（未改模型，延续已验证资产）

- **主参考**：《渔力全开 How to Fish》×《求救航空 Mayday Airways》。详见 [ART_DIRECTION.md](ART_DIRECTION.md)。
- **整船外观、机舱与 P0 三空间统一为同一套 Sculta Rattle 资产**，全部 3D 几何来自 Sculta；本轮未更换建模工具、未手改 OBJ。
- 91/91 个 OBJ 通过 `sculta_inspect` 闭合校验：**67,804 三角面、2,657,629 B（约 2.53 MiB）**。
  - `character` 24 件 / 18,382 tris；`ship` 13 / 14,456；`engine` 13 / 9,874；`bridge` 14 / 10,606；`corridor` 11 / 6,072；`cabin` 16 / 8,414。
- 运行时海面/雨/天穹/雨雾/闪电、HUD、日志卡仍是程序化表现，不是 Sculta 模型资产。

## 3. 角色动作与穿模防护（仍全部通过）

- **刚性分段骨骼**，21 件围绕各自关节枢轴建模；无软蒙皮权重，主角色不接自由布娃娃。
- `node demo/tests/rig.test.mjs` → **38,262 条断言通过**：Idle/Walk/Carry 各 720 个相位；髋 ±16° / 膝仅向后 0~24° / 摆臂 ±12.5° / 脚踝反向找平 / 肘肩头躯干硬限位；Walk 手脚强制反相；Carry 握持误差 X 1.2 mm、Y 15.4 mm、Z 9.2 mm，手–躯干最小间隙 3.9 mm；穿地最大 4.8 mm、单脚抬脚最大 4.51 cm。
- **横屏下重新检查了镜头遮挡**：验收舞台横屏相机退远并抬高视线，角色从帽顶到靴底完整可见，不再被顶部页签/底部信息卡截断；第三人称机位拉远、视线抬高后角色不再钻到状态条下方。实拍：[`p0-gallery-character-walk.jpg`](assets/demo/p0-gallery-character-walk.jpg)、[`p0-gallery-character-carry.jpg`](assets/demo/p0-gallery-character-carry.jpg)、[`p0-bridge-third-idle.jpg`](assets/demo/p0-bridge-third-idle.jpg)、[`p0-third-person-walk.jpg`](assets/demo/p0-third-person-walk.jpg)。
- 第三人称仍沿 y∈[-0.12, 0.82] m 安全线移动；相机跟随 2.55 m 后上方，角色不穿控制台/后墙。

## 4. 规则与内容验收（8 节拍 / 8 事件）

`node demo/tests/game.test.mjs` 通过：

| 指标 | 结果 |
| --- | --- |
| 节拍 / 事件 | **8 / 8**（shift1、storm、handover、meal、shift3、night4、dawn、port） |
| 新增样卡 | `handover_log` 如实交接/只写“一切正常”；`night_coffee` 冷水洗脸/第三杯咖啡；`fresh_vegetables` 豆芽汤/藏起来 |
| 最优路径（全 A） | 考核 **+6**、结余 **¥7,280**（基础 6,200 + 浮动 1,080）、通过 |
| 最差路径（全 B） | 考核 **−6**、结余 **¥5,120**、软重来、仍为正结余 |
| 计时 | 事件卡打开时 `beatElapsed` 不前进 |
| 场景切换 | 餐食 A → `cabin`；下一节拍 → `bridge`；港口 → `ship` 整船 |
| skip 语义 | 事件未弹出时先弹事件；已处理后跳过当前拍 |
| 状态 | 疲劳/晕船/心理均在 0~100；峰值/最低值方向正确 |

- 日志卡：Canvas2D 实时生成 **1080×1920 PNG**，现完整列出 **8 条关键取舍**且不压到结余条/同船人；全 A 样张结余 ¥7,280、浮动 +¥1080、考核通过。样张：[`p0-log-card.png`](assets/demo/p0-log-card.png)。
- 日志卡保持竖版是社交媒体分享物料，不违背「游戏界面全部横屏」。

## 5. 横屏 UI 与触控 / 生命周期验收

### 浏览器自动点测 46/46 通过

运行（需本地 HTTP 服务已启动）：

```powershell
cd D:\Downloads\跑船90天
node demo/tests/browser-smoke.mjs
```

环境：Microsoft Edge headless（Chromium/SwiftShader 软件 WebGL），CDP 模拟手机 `844×390 DPR1.5` 横屏；另切 `390×844` 竖屏、`915×412`、`896×414`。脚本在 `demo/.artifacts/` 输出截图（被忽略）。

**A. 横屏布局盒模型（不是只读状态，是真测 getBoundingClientRect / elementFromPoint）**

1. `844×390` 加载即横屏：`#app = 844×390` 全屏、无滚动溢出、无旋转遮罩、无 fatal。
2. 标题：左侧绝对定位文案列；主按钮高 **44px**、副按钮右缘 ≤ 48% 宽度（实测 281px），文案不压船首。
3. 首屏渲染预算：15 draw calls / 24,488 triangles / 15 geometries；canvas 实际缓冲 1266×585（横向）。
4. 六个验收页签单行不折行，高度 **40px**，全部在视口内。
5. 验收信息卡固定在左下（left 14 / bottom 378），角色动作按钮固定在右下（right 830 / bottom 374），两者不相交；按钮高 **44px**。
6. 事件卡 `660×193px`，完整在 390px 高视口内；A/B 并排、同顶对齐、每个选项高 **64px**；显示 `EVENT 01 / 08`。
7. HUD：状态排底部 101px、广播 left 386px（右半区）、右上按钮 right≥828、快进 left 695px / 右下角，互不覆盖，中央驾驶台可见。
8. 第三人称：`#btnForward/#btnBack` 均 **58×58px** 位于左下，控制区右缘 231px 小于快进左缘 695px；不重叠。
9. 暂停菜单为右侧面板，全屏/切换镜头/重开/验收/回标题/继续全部可达。
10. 结算卡片高 **335px** 完整在 390 高视口：日志预览左（144×256），三个动作按钮右（宽 549px）；保存按钮可点、导出有效。

**B. 交互与真实输入**

1. 真实坐标 `Input.dispatchMouseEvent` 点击（先 `elementFromPoint` 校验无遮挡）：打开验收、六个页签切换、角色待机/搬货（货箱可见）、开始值班、事件选项 A。
2. 真实 `Input.dispatchTouchEvent`：按住前进键 → 把手指滑开 22px（每轴移动）→ pointer capture 让长按继续，角色 y 从 −0.12 前进到 0.82（安全上限内），按钮 `.down` 保持；松手后清除。
3. 长按过程中把模拟机转为竖屏：旋转提示出现、`btnForward.classList` 的 `.down` 立刻被清除、`beatElapsed` 在随后 450ms 内完全不变（模拟确实冻结）；切回横屏后遮罩消失、状态仍是第三人称、控制恢复可用。
4. 点击菜单：暂停面板打开期间 `beatElapsed` 完全冻结（3.767→3.767）；点「继续值班」后继续推进；解决本轮发现的「菜单打开但计时继续」隐性 bug。
5. 竖屏遮罩提供「仍要继续竖屏预览」并可真实点中；切回横屏后遮罩自动消失并重新套用横屏镜头；`visualViewport`/orientation/fullscreenchange 均触发 resize 处理。
6. 相机循环：第一人称 → 固定 → 第三人称 → 截图模式（`#hud.photo` 隐藏全部 HUD/提示，输出无覆盖截图 `p0-bridge-photo.jpg`）→ 第一人称。
7. 切后台：代码已实现 `visibilitychange` 释放所有输入，回到可见且仍在值班时弹出暂停面板（复用已实测的暂停冻结路径，不追帧）；真机切后台/来电场景待补验。
8. 无 console error / exception。

### 与开源调研的对应关系

| 调研发现 | 落地证据 |
| --- | --- |
| INKWAVE：`touch-action:none` / `overscroll-behavior:none` 必须是基础 | `styles.css` 保留并实测 touch 长按/滑动不滚页 |
| INKWAVE：控件离边 32dp 防 Android 手势抢走 pointercancel | 横屏四角留 14~24px + safe-area；按钮 40~58px；真实 touchStart 位于底部左角 44px 以上 |
| INKWAVE：旋转时 releaseAll；竖屏提示不做死墙 | 实测 `mid-hold rotation releases thumb and freezes shift`；可点「继续竖屏预览」 |
| Pillar Valley：dt 上限、resize 重配、后台暂停 | `dt=clamp(...,0,.05)`；`reapplyLayoutView` 按新宽高重设镜头；visibility 自动暂停；移除了早期 `requestAnimationFrame` 隐式问题 |
| Enclave Template：固定 640×960 FIT 不是横屏方案 | 本项目不做等比缩小竖屏画布；16 张横屏截图全部按 844×390 重排 |
| 移动端 GPU：DPR 封顶、阴影降档 | 短边设备 DPR 上限 1.5、阴影 1024；桌面 DPR ≤2、阴影 2048 |

## 6. 实拍证据（16 张横屏 + 2 张竖屏专用证据）

| 内容 | 文件（均位于 `docs/assets/demo/`） |
| --- | --- |
| 横屏标题 1266×585 | [`p0-title.jpg`](assets/demo/p0-title.jpg) |
| 第一人称驾驶台 + 横屏 HUD | [`p0-bridge-gameplay.jpg`](assets/demo/p0-bridge-gameplay.jpg) |
| 横屏事件卡（A/B 并排） | [`p0-event-card.jpg`](assets/demo/p0-event-card.jpg) |
| 选择结果反馈 | [`p0-after-choice.jpg`](assets/demo/p0-after-choice.jpg) |
| 第三人称待机 / 走路 | [`p0-bridge-third-idle.jpg`](assets/demo/p0-bridge-third-idle.jpg)、[`p0-third-person-walk.jpg`](assets/demo/p0-third-person-walk.jpg) |
| 截图模式（隐藏 HUD） | [`p0-bridge-photo.jpg`](assets/demo/p0-bridge-photo.jpg) |
| 暂停菜单（右侧面板） | [`p0-menu-sheet.jpg`](assets/demo/p0-menu-sheet.jpg) |
| 整船 / 机舱 | [`p0-gallery-ship.jpg`](assets/demo/p0-gallery-ship.jpg)、[`p0-gallery-engine.jpg`](assets/demo/p0-gallery-engine.jpg) |
| 驾驶台 / 走廊 / 宿舍验收 | [`p0-gallery-bridge.jpg`](assets/demo/p0-gallery-bridge.jpg)、[`p0-gallery-corridor.jpg`](assets/demo/p0-gallery-corridor.jpg)、[`p0-gallery-cabin.jpg`](assets/demo/p0-gallery-cabin.jpg) |
| 角色走路 / 搬货验收 | [`p0-gallery-character-walk.jpg`](assets/demo/p0-gallery-character-walk.jpg)、[`p0-gallery-character-carry.jpg`](assets/demo/p0-gallery-character-carry.jpg) |
| 横屏结算左右分栏 | [`p0-settlement.jpg`](assets/demo/p0-settlement.jpg) |
| 竖版日志卡 1080×1920（分享物料） | [`p0-log-card.png`](assets/demo/p0-log-card.png) |
| 竖屏旋转提示（降级证据，585×1266） | [`p0-rotate-gate.jpg`](assets/demo/p0-rotate-gate.jpg) |

实拍读取自真实 WebGL canvas + DOM 合成输出（HEADLESS Edge SwiftShader），并非概念图或手绘模拟图。

## 7. 尚未验证 / 下一步

- **真机**：iOS Safari / Android WebView / bilibilitoy / TapTap 真机性能、触控手感、软键盘/地址栏收起、安全区实际像素；目前只在桌面 headless Chromium 做自动验收。
- **打包 CLI**：用户提供 bilibilitoy / TapTap 打包 CLI 后再做打包、上架、体积与首屏时长实测；当前 demo 总目录约 3.5MB。
- **横屏全屏/方向锁定**：`screen.orientation.lock` 只在支持且允许的环境生效；Android 手势条/浏览器全屏按钮需真机补验。菜单已提供「⛶ 横屏全屏」入口。
- **音效/BGM**：尚未接入；后续按 develop-web-game 的 AudioContext 用户手势解锁路径实现。
- **更长的内容与数值**：8 张卡是 P0 最小集；终版 15 分钟节奏、状态崩阈值、完整 74 张池与 P1 岸上卡片流仍待后续迭代/试玩校准。
- **动态分辨率**：未做自动降档；需真机 GPU 数据支持，参考 INKWAVE 实测避免盲目降分辨率。
