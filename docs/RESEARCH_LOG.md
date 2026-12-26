# 开发前 GitHub 开源项目调研日志

> 规则：每次进入新的开发任务，在写代码前先检索并实际查看至少 2~3 个真实相关开源仓库；记录「看了什么 → 可借鉴 / 应避免 → 本项目怎么用」。以下链接与文件行号均来自当次 GitHub API 实际读取，仅借鉴工程思路，不复制代码。

---

## 2026-12-22 · 手机横屏适配 + P0 Demo 继续开发

**本次任务**：用户明确「一切都是为手机横屏」，并要求每次开发前先对照 GitHub 开源项目；因此先调研移动端 H5/Three.js 游戏的横屏布局、触控、生命周期与性能，再改造现有 V0.1 Demo。

### 检索过程

- 用 GitHub Repository Search API 多轮检索：`topic:threejs topic:game stars:>80`、`topic:phaser topic:game stars:>80`、`mobile touch controls in:name,description`、`mobile threejs in:name,description`、`phaser mobile in:name,description` 等；过滤掉 awesome 列表、纯引擎宣传仓与与当前 P0 无关的项目。
- 初筛候选：`zgjzgj1985/inkwave`、`EnclaveGames/Enclave-Phaser-Template`、`EvanBacon/pillar-valley`、`EvanBacon/Expo-Crossy-Road`、`pshenok/server-survival`、`phaserjs/phaser` 等。
- 最终精读 3 个仓库的具体文件（并通过文件内容判断其真实适用性，而不是只看 README 标题）。

### 参考 1：`zgjzgj1985/inkwave`（Three.js 无构建多人网页游戏，含触控移动端构建）

- 仓库：<https://github.com/zgjzgj1985/inkwave>
- 实际查看：`README.md`、`index.html`、`styles/touch.css`、`src/core/touch.js`、`src/core/renderer.js`。
- **可借鉴**
  1. `index.html` 用 `viewport-fit=cover` + `touch-action:none` + `overscroll-behavior:none`，并明确注释：Android Chrome 会忽略 `user-scalable=no`，没有 `touch-action:none` 时第二根手指会被当成捏合导致双指 `pointercancel`；对下拉刷新也说停就停。我们现有 `touch-action:none` 已有，继续保持并把交互层做严谨。
  2. `styles/touch.css` 与 `touch.js`：**所有尺寸由短边驱动，并留安全边距**；注释明确指出 Android 10+ 手势导航拥有边缘滑动，控件放在离屏幕边缘约 32dp 内会先收到 `pointercancel`；触控目标不能跟普通 UI 缩放一起缩到半号。→ 本项目横屏按钮 ≥48–56 CSS px，四角留安全区 + 24px 以上热区边距。
  3. `touch.js`：触控采用**一层输入管理 + 指针 ID 跟踪**；倒竖屏只做「Banner 提示」而不是不可绕过的死墙，因为手机可能锁定旋转；旋转/改变尺寸时 `releaseAll` 清空所有按下状态；隐藏控件不得仍可点；不使用会抢菜单事件的 `setPointerCapture` 而是让手势逻辑集中。
     → 本项目用指针捕获实现按钮稳定长按（不会滑出就卡住），但统一 `releaseAllInputs()` 在 resize / orientation / blur / visibility 变化时清理；竖屏遮罩保留「继续竖屏预览」出口，避免用户锁旋转时被完全锁死。
  4. `renderer.js`：像素比始终 `min(devicePixelRatio, 上限) * 动态缩放`，优先移动端质量档，并记录「有些场景顶点受限、降分辨率只多 3 帧却明显变糊」的实测。→ 本项目只做轻量移动端优化：DPR 上限 1.5~2、移动端阴影贴图降档，不盲目把画面降成 0.5x 模糊；稳定优先。
- **不照搬**
  - INKWAVE 是 4v4 射击，需要虚拟摇杆 + 瞄准 + 开火多指操作；我们的 P0 以值班与二选一事件卡为主，第三人称只沿安全线走动，不需要 5 个动作按钮的复杂 HUD。
  - 它的触控全走 window 几何命中；我们的菜单/事件卡是标准 DOM 可点区域，保留 DOM 点击与可访问性，只有「按住走动」按钮做指针捕获。

### 参考 2：`EnclaveGames/Enclave-Phaser-Template`（移动端 Phaser 4 模板）

- 仓库：<https://github.com/EnclaveGames/Enclave-Phaser-Template>
- 实际查看：`README.md`、`src/start.js`、`src/Game.js`。
- **可借鉴**
  1. 明确把 boot / preload / main menu / settings / story / gameplay / paused / game over 拆成状态，暂停页和结算页都有返回主菜单/继续/重开按钮；高score 只存 `localStorage`，无后端依赖。
  2. 移动端优先、离线/PWA/渐进式加载思路；本项目当前 91 个 OBJ 共 ~2.6MB、加 Three.js 后 demo 总 ~3.5MB，直接全量加载可接受；以后资产变大再学它做渐进加载。
  3. 暂停/重开/结算状态已经在我们 V0.1 中具备；本次要补齐横屏布局与返回/继续入口。
- **应避免 / 纠偏**
  - 其 README 说 portrait/landscape 兼容，但 `src/start.js` 实际是 `Phaser.Scale.FIT` 的固定 **640×960 竖屏设计画布** 居中适配；这只是「竖屏画幅缩放到横屏窗口」，不等于横屏优先的信息架构。
  - 所以本项目不采用「把竖屏画布等比缩放居中」；要在真实横屏安全区内重排标题、状态栏、广播、事件卡、结算、验收页与触控热区。

### 参考 3：`EvanBacon/pillar-valley`（Expo + Three.js 跨端 3D 移动游戏）

- 仓库：<https://github.com/EvanBacon/pillar-valley>
- 实际查看：`README.md`、`app.json`、`src/components/GraphicsView.tsx`。
- **可借鉴**
  1. `GraphicsView.tsx`：布局变化时用实际 `width/height` 调 `renderer.setSize(width, height, false)`；像素比从实际布局/设备读取；动画帧可暂停；卸载时取消 `requestAnimationFrame` 并清理 renderer 引用。
  2. `onRender` 前把 `clock.getDelta()` 截到 `1/30`，并注释「避免 JS 卡顿/GC/切后台回来导致补间或逻辑一次跳半秒」；我们现有限制为 0.05s，本次保持并在 lifecycle 中暂停。
  3. 用 `AppState` 在前后台切换时暂停渲染，避免后台耗电和回来时间错乱。→ 本项目补 `visibilitychange` 自动暂停/清输入，并在横竖屏/尺寸变化后重新配置镜头与渲染尺寸。
- **应避免 / 纠偏**
  - `app.json` 里 `"orientation": "portrait"`；Pillar Valley 本身是竖屏游戏，不能作为横屏构图依据。只借其 Three.js/移动生命周期写法。
  - 它用 React Native WebGPU 自定义层；本项目保持零构建静态 H5 + WebGL2 Three.js r170，不引入 Expo/React Native 重依赖。

### 本次对照后的落地决定

| 决策 | 依据 | 实施 |
| --- | --- | --- |
| 真正横屏优先，不缩放竖屏画布 | Enclave 的 FIT 失败点；用户最新指令 | `#app` 手机横屏全屏；新增横屏专用 CSS 布局与 Stage 横屏镜头配置；竖屏显示可绕过的旋转提示 |
| 触控目标短边驱动 + 安全边距 | INKWAVE 的短边单位与 32dp 手势边缘教训 | 横屏触控按钮 ≥56 CSS px、距边 ≥20px + safe-area；按住走动使用 pointerId + `setPointerCapture`，抬起/取消/旋转/失焦统一释放 |
| 竖屏提示不做死墙 | INKWAVE `rotate` 提示必须仍可用 | 旋转遮罩提供「仍要继续竖屏预览」；横屏后自动消失并重新套用横屏镜头 |
| 生命周期先于画面优化 | Pillar Valley 的 AppState 暂停、dt clamp、resize setSize | 切后台自动暂停/清输入；横竖屏变化重算尺寸并 `applyScene()`/`setGalleryTab()`；DPR 封顶与移动端阴影 1024 |
| 横屏信息密度重排，不放大 HUD | 用户「一切为了手机横屏」+ P0 三状态常驻预算 | 标题左文案右整船；HUD 左上状态+顶部广播+右上按钮+右下快进；事件卡底部居中、A/B 左右并列；结算左右分栏；验收页签顶部横排、信息左下、动作按钮右下 |
| 继续充实 P0 内容 | 上一轮仅 5 个样卡，距 8~10 张目标还差 | 增到 **8 个节拍 / 8 张两难卡**：新增「如实交接/只写一切正常」「冷水洗脸/第三杯咖啡」「豆芽汤/藏起来」三条；结算日志卡支持完整 8 条取舍 |

### 后续开发前的固定动作

1. 写代码前先用 GitHub 搜索 2~3 个与本次任务直接相关的仓库，至少读 README + 关键实现文件；
2. 在本文追加一条带日期的调研记录（链接、可借鉴、应避免、决定）；
3. 再开始改代码，并在提交/验收里对应到这些决定。

---

## 2026-12-22 晚 · 事件改为「现场提示 + 真实手部动作」调研（绑扎 / 刷漆 / 除锈）

**触发原因**：用户明确纠偏——事件触发不要给选择题；应像在右上角/左边弹出工作提示，让玩家思考下一步真实动作，绑扎、刷漆、除锈等都要实际做动作，不是选 A/B 给数值就结束。所以在改玩法代码前，本轮重新检索 GitHub。

### 检索过程

- GitHub Repository Search 多轮：`powerwash simulator`、`pressure washer game`、`scratch card canvas`、`painting game canvas`、`rope tying game`、`rope simulation javascript`、`rust removal game` 等；过滤掉 awesome 列表、纯资料仓与无关游戏。
- 实际读取源码/文档的仓库：`AliaksandrTarashkevich/wash-game`、`Masth0/ScratchCard`、`KyleBanks/powerwash-simulator`、`3tPepper/TieTheRope`。

### 参考 1：`AliaksandrTarashkevich/wash-game`（浏览器压力水枪清洁玩具，TypeScript）

- 仓库：<https://github.com/AliaksandrTarashkevich/wash-game>
- 实际查看：`README.md`、`docs/research/2026-12-03-satisfaction.md`、`src/controls.ts`、`src/dirt/stamp.ts`。
- **可借鉴**
  1. 清洁满足感的核心不是奖励动画，而是**即时、可读的脏→净对比**：干净底色要明/哑光，污垢高对比；每一次刷过，对应位置**当帧**露出干净面（the clean patch appears exactly where the stream lands, every frame）。→ 我们的除锈层被刷掉后立刻露出明亮拉丝钢，刷漆层立即留下湿亮新漆；不用等进度条走完才给反馈。
  2. **每块工作面独立进度 + 分块完成反馈**；README 说从 90% 起会高亮剩余污垢，接近全净时自动收尾，避免玩家找最后 1 个像素。满意度调研也把「Help with the last 1%」列为该品类主要 UX 经验。→ 本项目的刷漆/除锈用 94~95% 阈值 + 剩余目标高亮 + 达阈值自动补完整，既要求真实覆盖又不折磨手指。
  3. **连续笔划要连接相邻指针落点成线段**：`src/dirt/stamp.ts` 的 `StrokeTracker` 注释写明「连续命中会 join 成线段，让 mask 覆盖扫过的每个 texel；跳太远/换部件则断笔」，防止快速滑动只打点漏刷。→ 我们的 Canvas 手势也在相邻 pointermove 之间按固定步长插值盖印，快速一下划过也真实覆盖整条路径。
  4. `src/controls.ts` 对 pointer 使用 `setPointerCapture`（try/catch，防止抬起前已释放）、`contextmenu.preventDefault()`、同时处理 pointercancel；且不依赖每帧的鼠标坐标，拖动中即使出界也继续。→ 动作画布统一用 pointer capture，`pointerup/pointercancel/lostpointercapture` 收尾；旋转/失焦由主界面统一释放。
  5. 无失败计时、低压力的默认模式，水声/分数/提示按需；小反馈而不是屏幕乱震。→ 工作提示出现后不逼秒选；动作质量决定结果，不做「时间到直接扣死」。
- **不照搬**
  - wash-game 用 three.js 3D 纹理 mask + 多喷头/关卡/大量音效，规模远大于我们当前 P0 内部切片；本轮先做 **Canvas2D 第一人称动作特写层**（界面表现，不是 Sculta 3D 模型资产），保持手机性能与零构建。
  - 它没有绑扎/旋转手轮；只借清洁/涂覆的笔划与反馈原则。

### 参考 2：`Masth0/ScratchCard`（HTML5 Canvas 刮刮卡库，TypeScript，173 stars）

- 仓库：<https://github.com/Masth0/ScratchCard>
- 实际查看：`readme.md`、`src/ScratchCard.ts`（Brush 由 `src/Brush.ts` 实现）。
- **可借鉴**
  1. 擦除层使用独立 canvas，并在擦除时设 `ctx.globalCompositeOperation = 'destination-out'`；圆形/线段/喷点画笔逐笔擦掉表层，底层自然露出。→ 除锈层用同类的离屏 canvas `destination-out` 擦除，底层是干净钢面+划痕；但代码自写，不引入它的库。
  2. `percentToFinish` 阈值 + 一次性 `finish()` 回调：到阈值才完成并关闭输入/清场，避免最后像素强迫症。→ 我们自写 `coverage` 采样 + 阈值完成。
  3. Touch 与 mouse 共用笔划入口，实时发 move 事件算百分比。→ 本项目统一 Pointer Events，触摸与鼠标同逻辑。
- **应避免**
  - 库依赖旧式构造与 build 体积，且只做「擦除」；我们的刷漆是**覆盖/沉积**而非擦除，直接引库不适用；只借离屏 canvas 技法并自写两种不同 mask。

### 参考 3：`KyleBanks/powerwash-simulator`（Unity 教学复刻，ShaderLab）

- 仓库：<https://github.com/KyleBanks/powerwash-simulator>
- 实际查看：`README.md`、仓库文件清单。它是 Unity 工程（ShaderLab/HLSL）对应游戏世界涂写效果的介绍性复刻，不是 JS/移动端实现。
- **借鉴**：确认「世界绘画 / 清洁效果」常用的本质是 mask 逐渐擦除与干净底层反显；与参考 1、2 相互印证。
- **不照搬**：本轮不引入 Unity 或复杂 GPU render target/自定义 shader；用 Canvas2D 离屏 mask 在 P0 更快落地、稳定、可自动测试。

### 参考 4：`3tPepper/TieTheRope`（Unity 48 小时 Game Jam 绳钩游戏）

- 仓库：<https://github.com/3tPepper/TieTheRope>
- 实际查看：`README.md`、`Assets/Scripts/Rope.cs`、`Assets/Scripts/Item.cs`。它实际是 **15 段动态绳链**（Rigidbody2D links）带钩子摆动，不是「拖绳打结/绑扎货物」的手势系统。
- **结论 / 避坑**：物理绳链对 Game Jam 有效，但自由绳节点模拟在手机触屏上容易抖动、难判定「真的绑紧了」。本项目 P0 不假装上自由绳物理：**绑扎动作明确分两步：①沿导环拖拽绑带依次过关卡（手指实际画路径，绳段跟随并逐段固定）；②按住棘轮手柄左右往复拉紧（张力条上升、货箱晃动减小），最后自动扣锁。** 有真实手势、真实过程反馈与物理意义，同时可测试、可控。

### 本次对照后的落地决定

| 决策 | 依据 | 实施 |
| --- | --- | --- |
| 事件不再是居中 A/B 选择题 | 用户明确纠偏 | 取消旧事件选项 UI 的实际使用；触发后只在**右侧警报栏**弹出「工作提示」小卡（不挡中央 3D），玩家点按进入对应动作 |
| 先提示、后思考、再动手 | 用户原话 + wash-game 无失败压力 | 提示含「问题 / 需要动作 / 点按开工」；班次不自动越过未处理警报；不设置强制秒选倒计时 |
| **绑扎**是真实两段动作 | TieTheRope 自由绳物理不适合；wash-game 连续笔划 | Canvas 特写：先按住拖拽绑带依序穿过 3 个导环，再按住棘轮左右往复拉紧到 100%；货箱摇晃随张力实时减小，完成后扣锁 |
| **除锈→刷漆**连续动作链 | wash-game 即时对比、最后 1% 帮助；ScratchCard destination-out | 先拿钢丝刷在锈斑上来回实际刷：锈层按笔划逐块消失露出钢面；达 94% 自动收尾；随后刷子蘸漆拖过掉漆面，湿亮新漆覆盖增加，达 94% 完成 |
| 动作层技术 | 零构建 H5、移动端稳定 | 自写 `src/actions.js` Canvas2D 动作引擎（离屏 mask、路径插值、覆盖采样、状态机），不引入新依赖；它是 2D 交互/UI 表现，不改 Sculta 模型资产 |
| 手柄/阀门/盖章等补充实际动作 | 避免又变成 A/B | 应急舵机与油水分离器：**转动圆形手轮**到目标圈数；交接班：**拖印章到签名位**；夜班：**按住冷水阀**；用餐是自动喘息窗口，无选择题 |
| 结果真实回写 | 数值服务动作 | 每个动作只有实际完成后才结算；按动作是否干净/完成给不同结果（完成 + 状态/考核变化+广播）；不提供「选 A 直接跳过动作」 |

---

## 2026-12-22 深夜 · 把绑扎 / 除锈刷漆从 2D 特写升级为 Sculta 3D 工位调研

**本次任务**：用户说「继续」。v0.3 的真实手势已成立，但动作画面仍是 Canvas2D 特写；下一步在不破坏现有手势与数值规则的前提下，用 **Sculta Rattle 建模 3D 工位**，把绑扎与除锈→刷漆升级成 Three.js 3D 模型/材质/工具随动，2D 引擎保留给其余辅助动作。

### 检索过程

- GitHub Repository Search：`three.js painting 3d`、`threejs decal`、`threejs paint`、`three.js rope curve`、`threejs interactive 3d texture painting` 等；筛选真正做「指针→模型表面→纹理涂写」的仓库。
- 精读：`ceramicSoda/TexturePaint`、`dgreenheck/threejs-3d-paint`；另查看了 `benpurdy/threejs-decals` README，确认其核心是动态贴花投影而非连续擦洗 UV 涂写。

### 参考 1：`ceramicSoda/TexturePaint`（Three.js 直接纹理绘制实验）

- 仓库：<https://github.com/ceramicSoda/TexturePaint>
- 实际查看：`README.md`、`texturePaint.js`、`main.js`。
- **可借鉴**
  1. `raycaster.intersectObject(mesh)` → `intersects[0].uv`，把屏幕射线命中的模型 UV 当画笔坐标；只有落在模型表面才上色。→ 我们的 3D 护栏底板用同一 UV 命中思路：命中面板才更新除锈/刷漆 CanvasTexture；空白区/背面不算覆盖。
  2. 连续按住时 `onpaint` 为 true，每帧在 UV 上应用软边笔刷并 `texture.needsUpdate=true`；另用一个 marker mesh 贴在命中点显示刷子位置。→ 我们用 Canvas2D 离屏层做 mask、直接生成 `CanvasTexture` 贴到 Sculta 面板；每帧只按需更新，避免 CPU 逐 texel 写全图。
  3. 作者 README 明示仍是开发中 WIP、存在 bug；我们只借交互方法，不引它的类/代码，自己实现 pointer capture、阈值、rough/good 判定。
- **不照搬**：它使用 `DataTexture` 每帧循环整张 RGBA，手机大分辨率会重；我们用 Canvas2D 笔刷 + 纹理上传，分辨率限制在 1024 级。

### 参考 2：`dgreenheck/threejs-3d-paint`（Three.js 射线拾取涂色 demo）

- 仓库：<https://github.com/dgreenheck/threejs-3d-paint>
- 实际查看：`README.md`、`public/main.js`。
- **可借鉴**：`raycaster.setFromCamera(coords, camera)` → `intersectObjects(scene.children, true)` → 取第一个交点修改材质色。→ 我们的工具/锚点命中用相机投影+射线；3D 绑带末端与导环/棘轮手柄用屏幕投影距离做触控友好命中判定（手指不必像素级点击 3D 几何）。
- **不照搬**：它只把命中方块整体换色（离散涂色），没有连续 UV 笔刷/覆盖进度；我们的除锈/刷漆需连续笔划插值、mask 覆盖和目标点计数（沿用 v0.3 的 94% 收尾策略）。

### 参考 3：`benpurdy/threejs-decals`（动态贴花，2015）

- 仓库：<https://github.com/benpurdy/threejs-decals>
- 实际查看：README（Dyncamic decals for THREE.js）与文件结构；未精读旧实现（年份早、用法老）。
- **结论**：投影贴花适合一次性划痕/标志，不是实时擦除/覆盖的材质层。我们改用「同一块 Sculta 面板 + 动态 CanvasTexture」而非贴一堆 decal，避免 decal 数量与 z-fighting。

### 参考 4（沿用当晚早先）：`3tPepper/TieTheRope`

- 仍不采用自由绳链物理。为了既保证「绑带看起来真的在 3D 里收紧」又不手搓 3D 几何，本轮新增 **Sculta 建模的绑带链节 `work_strap_link`**（小段圆角带节）由 Three.js 按曲线实例排布/定向——几何来自 Sculta，运行时只做刚性排布/缩放的骨架式挂接；货箱甲板、导环、棘轮、工具全部是 Sculta 模型。

### 本次对照后的落地决定

| 决策 | 依据 | 实施 |
| --- | --- | --- |
| 绑扎升级 3D | 用户「绑扎是真实动作」+ 上轮已承诺可升级 | Sculta 建 `work_cargo_stage`（风暴甲板/货箱）、`work_rig_spool`、`work_rig_ring`×3、`work_rig_ratchet`、`work_strap_link`；Three 渲染真实阴影/PBR 光照；货箱随张力摆动、绑带链节沿导环/棘轮曲线实时收紧、棘轮手柄随拉动偏移 |
| 除锈→刷漆升级 3D | TexturePaint/3d-paint 的 raycast UV 思路 | Sculta 建 `work_maint_frame` + `work_maint_panel`（独立 UV 贴图面板）+ `work_tool_wire_brush` + `work_tool_paint_brush`；射线只命中面板才改 CanvasTexture：锈层擦除、漆层沉积；工具模型在命中点随手指移动/倾斜，湿漆材质高光由 Three 打光呈现 |
| 其余 6 项保持 2D 真实手势 | 避免一次重写全部风险；舵轮/盖章/按住等 2D 特写已验收 | `ActionStation` 2D 保留；新 `Work3DStation` 只接 `lash_cargo` 与 `rust_paint`；主界面按 task.renderer 调度 |
| 测试/重玩 | 防回归 | 所有自动测试改由 `state.workEngine` 读取当前引擎；真实触摸坐标由引擎给出屏幕投影点（3D 用 camera.project）或逻辑像素；继续验证完成前无奖励、收工才回写、重玩复位 |

---

## 2026-12-22 深夜第二轮 · 应急舵机 / 油水分离器 3D 手轮工位调研

**本次任务**：用户再次说「继续」。v0.4 已把绑扎与除锈→刷漆升级为 3D；本轮把另外两个「转手轮」任务（storm `emergency_steer`、shift3 `separator_valve`）也升级成 Sculta Rattle 3D 工位，2D 手轮只作 WebGL 失败回退。

### 检索过程

- GitHub Repository Search：`knob three.js`、`rotary knob threejs`、`three.js knob drag`、`interactive dial webgl`、`gauge threejs`、`analog gauge javascript`、`webaudio knob` 等。
- 结果多为零散实验或 WIP；精选并实际读源码的仓库：`neongloom/3d-knobs`（README + `main.js` 418 行）、`g200kg/webaudio-controls`（README + `webaudio-controls.js` 拖动段）、`hacksalot/revolve.js`（README + `src/index.js` 角度轴实现）；另查 `grzdev/spatialkit` 的控件文件清单，未发现现成可复用的 3D 手轮，不引入 React Three Fiber。

### 参考 1：`neongloom/3d-knobs`（Three.js 交互旋钮学习工程）

- 仓库：<https://github.com/neongloom/3d-knobs>
- 实际查看：`README.md`、`main.js`（GLTF 载入 + `THREE.Raycaster` mouse down 命中选择 knob、监听 `mousemove`、`knobA.rotation.y` 更新、原始值上下限裁剪）。
- **可借鉴**：3D 旋钮是真实 Mesh，按 `rotation.y`（或本项目的局部 Y 轴）旋转；旋转值必须夹在 `[min,max]`；指针移出几何区域后仍要继续拖动（它用 window/document 监听）。
- **不照搬**：它用鼠标纵向位移 `(knobPrevVal - e.clientY)*0.5` 换算旋转，没有绕圆心转动手感；作者自述 early wip。我们的手轮要求按住轮缘做**圆周顺/逆时针拖动**，误点/倒转计入质量，而非上下滑动自动涨数值。

### 参考 2：`g200kg/webaudio-controls`（375★ WebAudio 旋钮/推子，触屏兼容）

- 仓库：<https://github.com/g200kg/webaudio-controls>
- 实际查看：`README.md`、`webaudio-controls.js` 中 knob 的 pointerdown/pointermove/pointerup 段（约 620–697 行）。
- **可借鉴**：pointerdown 记起点/起始值，pointermove 期间持续更新并 `preventDefault`，pointerup/touchcancel 统一移除监听并清 drag 状态；对触摸与鼠标共用一套路径；通过灵敏度系数与上下限 clamp 保证稳定。→ 本项目的 `Work3DStation` 沿用已有的 Pointer Events + pointer capture + `pointerup/pointercancel/lostpointercapture` 清理（与 2D 手轮同一套输入生命周期）。
- **不照搬**：它按 `(startPosY-e.pageY - startPosX + e.pageX)*sensitivity` 线性映射值；这种「拖直线」对音乐旋钮可用，但不符合真的拧手轮；我们改为 `atan2` 角度差累加，设跳变阈值，倒转 rad 累计为 waste，低于阈值不选目标。

### 参考 3：`hacksalot/revolve.js`（模拟仪表盘/时钟，纯 JS）

- 仓库：<https://github.com/hacksalot/revolve.js>
- 实际查看：`README.md`、`src/index.js` 的 `RadialAxis` 类（约 181–274 行）与 gauge 主题文件列表。
- **可借鉴**：`RadialAxis(angleA, angleB, valueA, valueB)` 把数值范围线性映射到角度范围（`unitDegrees = angleRange / valueRange; toAngle(val) = angleA + (val-valueA)*unitDegrees`），涵盖跨 0°/360° 的轴；→ 我们的 3D 油压表 / 油水分离器 ppm 表用同一思路：`needle.rotation` 从压力/ppm 归一化值映射到局部 Y 旋转角，且表盘/指针/刻度由 Sculta 建模，不由 Canvas 绘制。
- **不照搬**：revolve.js 是 Canvas2D 绘制整个表盘；我们只借数值→角度映射，不引库、不把仪表画在 2D Canvas 上。

### 本次落地决定

| 决策 | 依据 | 实施 |
| --- | --- | --- |
| 应急舵机与油水分离器升级 3D | 用户「继续」+ v0.4 已验证 3D 工位路线 | 新增 Sculta `work_steer_*` / `work_sep_*` / `work_wheel_orange` / `work_wheel_red` 等；`Work3DStation` 新增 `kind:'wheel'`，Three 场景切换控制台/机柜 |
| 圆周手势，不是上下滑 | 3d-knobs 的线性拖动不符合真手轮 | pointerdown 须命中轮缘投影半径；pointermove 用 `atan2(dy,dx)` 角度差，>0.75 rad 跳变忽略；顺时针累加 rotation，逆时针累积 waste；达到目标圈数锁定，质量规则沿用 2D 引擎 |
| 仪表由数值→角度映射 | revolve.js RadialAxis | Sculta 表盘+指针+警告灯，指针绕局部 Y 轴旋转；舵机压力 0→100%，分离器 ppm 15→5 且旁通条/报警灯转绿；无 2D 贴字假仪表 |
| 保持输入清理与防绕过 | webaudio-controls / 现有 2D 引擎 | 沿用 pointer capture、取消/失焦归位；完成前 reward 仍不回写，收工才结算；2D wheel 引擎保留作无 WebGL 回退 |

---

## 2026-12-22 夜 · 八项真实动作的音效反馈调研（v0.6）

**本次任务**：用户再次说「继续」。3D 工位已覆盖 4 项主要动作，但所有手势仍无声音反馈。本轮加 **零依赖 WebAudio 程序化音效层**：首次触摸/按键解锁、主增益与静音持久化、环境底噪；棘轮咔嗒、钢丝刷沙沙、漆刷、手轮咯吱、盖章闷响、注水/水花、汽笛长鸣、完成提示音都与真实手势事件同步；不引入外部音频文件或网络请求。

### 检索过程与参考

- GitHub Repository Search / 已知项目定向核对：`KilledByAPixel/ZzFX`（856★，读 `ZzFX.js`）、`chr15m/jsfxr`（536★，读 README 库用法）、`goldfire/howler.js`（25.5k★，读 README 定位）、`Tonejs/Tone.js`（15.1k★，读 README 定位）。
- `KilledByAPixel/ZzFX`：<https://github.com/KilledByAPixel/ZzFX>。纯代码合成短音效、无需资源文件；核心是 `AudioContext.createBuffer` / `createBufferSource` / `createGain` 生成波形（含噪声种子与频率包络）。可借鉴：零资源短音效用包络（attack/decay）+音高滑变做出「咔嗒/叮/咚」；不照搬其逐样本大缓冲区生成所有声音，连续水流/棘轮需要实时参数更新，改用 WebAudio 节点图（Oscillator/BufferSource + Gain + BiquadFilter）逐声部连接。
- `chr15m/jsfxr`：<https://github.com/chr15m/jsfxr>。参数化生成复古 8-bit 音效（waveform、frequency slide、duty、noise）；其 README 展示 `sfxr.generate('pickupCoin')` 等预设。可借鉴：不同事件用不同音高/包络/滑音（成功音上行、粗糙完成音下行）；但 jsfxr 偏 8-bit 游戏音，若全部使用会很假，刷具/水/棘轮等更应叠过滤噪声；且引入整个库/generate 资源不符合零构建轻量目标，本轮不引。
- `goldfire/howler.js`：<https://github.com/goldfire/howler.js>、`Tonejs/Tone.js`：<https://github.com/Tonejs/Tone.js>。都提供成熟 WebAudio 封装、自动解锁与全局静音，但体积与功能远超本 P0 需要（无外链音频/音乐调度）；本轮只借其产品级约定——**首次手势解锁、统一 master gain、mute 持久化、页签隐藏/暂停时降音或停循环**，自己写约 250 行的 `audioscape.js`。

### 本次落地决定

| 决策 | 依据 | 实施 |
| --- | --- | --- |
| 零外部音频资源 | ZzFX 证明代码可合成；保持 H5 单包离线 | 全部 WebAudio 节点合成：振荡器/噪声缓冲+BiquadFilter+Gain 包络；不添加 mp3/wav，不引库 |
| 分层声部 | jsfxr 的包络/滑音 + 真实材料噪声 | 金属棘轮=带通噪脉冲+高频正弦短鸣；钢丝刷=高通噪声刮擦每笔划触发限频；漆刷=低通噪声软扫；水=带通噪声循环+气泡短音；汽笛=双锯齿/三角低频+噪声蒸汽；盖章=低频闷响+纸面噪 |
| 生命周期 | Howler/Tone 的解锁/静音约定；webaudio-controls 的输入清理 | 首次 pointerdown/keydown 懒创建或 resume AudioContext；muted 写 localStorage 并在启动时应用；工作台关闭/完成/切标题时停止活动循环音；visibilitychange 时挂起/恢复环境音；HUD 增加 🔊/🔇 按钮（aria-pressed） |
| 自动化验证 | 无扬声器环境也能验证真实行为 | 暴露 `state.audio`；测试检查 AudioContext 解锁为 running、静音阻止发声并持久化、动作事件实际创建声部/活动循环计数；无 console error |

---

## 2026-12-22 深夜第三轮 · 每个职位职责与派工/验收链调研（v0.7）

**本次任务**：用户追问「每个人每个职位的职责分别表现出来了没有？」自查发现只做出了大副/老轨事后广播，老周只出现在名单、船长几乎缺位，且实习水手拿船长章盖值班水手签名、阿岚同时被写成值班水手与实习水手。本轮先建立 **岗位表 ROLES + 任务职责链**，把谁派工、谁执行、谁带班旁站、谁验收写进数据、警报卡、工作站与岗位板，并纠正日志盖章/个人休息混同的问题。

### 检索过程与参考

- GitHub 定向检索并实际读文件：`Space-Wizards/space-station-14`（3,938★）、`tgstation/tgstation`（1,949★）、`goonstation/goonstation`（413★）的岗位原型/岗位代码。
- `Space-Wizards/space-station-14`：<https://github.com/Space-Wizards/space-station-14>。读 `Resources/Prototypes/Roles/Jobs/Command/captain.yml`、`Engineering/chief_engineer.yml`、`Resources/Locale/en-US/job/job-description.ftl`。岗位不是一句头衔：Captain 有 description「Manage the resources and personnel…」、`supervisors`、`accessGroups: [AllAccess]`、startingGear、CommandStaff special、经验要求；ChiefEngineer 明确 `supervisors: job-supervisors-captain` 与工程部门权限/装备。**可借鉴**：岗位是数据实体，必须包含名称/职责描述/上级/权限；**落地**：我们的 `ROLES` 每项都有 id、name、title、department、supervisor、duties[]、authority；任务有 department、派工/执行/带班/验收角色 id。**不照搬**：SS14 是多人服务器权限与装备系统，我们不实现访问许可/房间权限，只实现岗位职责与流程可见性。
- `tgstation/tgstation`：<https://github.com/tgstation/tgstation>。读 `code/modules/jobs/job_types/captain.dm` 与 `code/modules/jobs` 目录。Captain 的 `description` 直接写职责（负责全站、管理各部门负责人…）、有 `supervisors`、`departments_list`、`job_flags`、`paycheck_department`。**可借鉴**：职责要写进任务/岗位自身，而不是只靠事后判词；**落地**：每项任务都有 `authority` 授权说明，警报/工作站显示角色链，岗位板显示每岗具体职责与权限边界。**不照搬**：不让实习生执行超出权限的关键操作；游戏化的「你」始终是实习水手，在带班/旁站下协助。
- `goonstation/goonstation`：<https://github.com/goonstation/goonstation>。读 `code/datums/jobs/job_parent.dm`、`jobs_command.dm`。Job datum 有 name、wages、job_category、`requires_whitelist`、`requires_supervisor_job`、access_string、slot_card/starting gear；Captain 使用专属 ID 卡（access_string="Captain"）。**可借鉴**：岗位自带权限载体（ID/章），且某些岗位必须有上级在场才能上岗；**落地**：站长/关键设备/交接章明确属于相应岗位权限，实习水手只能盖「值班交接章」；任务 `onSite` 必须有合法带班/旁站角色；泡面/洗脸属于个人休息，不算岗位派工/考核。**不照搬**：不引入 whitelist/工资/装备槽等多人系统。

### 落地决定

| 决策 | 依据 | 实施 |
| --- | --- | --- |
| 六个岗位数据化 | SS14 job prototype / Goon datum | `ROLES`：intern 你（实习水手）、chiefEngineer 老轨（轮机长/带教）、chiefMate 大副（甲板部负责人）、bosun 老周（水手长）、ratedSeafarer 阿岚（值班水手）、captain 船长（全船指挥）；每项 duties/authority/supervisor 明示 |
| 每项任务四段职责链 | TG captain description + SS14 supervisors | 每任务 `dispatcher / executor / onSite / verifier` 角色 id + `authority` 授权句；警报卡、工作站`wsDutyChain`、教练文本全部显示；验收与广播用对应岗位口吻 |
| 权限与身份修正 | Goon `access_string` / `slot_card` / `requires_supervisor_job` | 日志章改为「值班交接章」：阿岚（值班水手）填写交班记录 → 大副复核 → 你（实习水手）只负责盖交接章；船长仅在离泊鸣笛等关键节拍下口令/验收；应急舵机/排污阀为老轨授权并旁站 |
| 区分岗位与个人 | 用户质疑“每个人每个职位职责” | `workType:'role'|'personal'`：绑扎/舵机/交接章/排污/保养/离泊 6 项为岗位工作，泡面/洗脸 2 项为个人休息（不计岗位考核加分，不进派工链）；日志卡以 [岗位]/[个人] 标识 |
| 可见性与自动验证 | 前车之鉴：名字≠职责 | HUD 新增岗位职责板（六张角色卡），每拍警报/工作台显示岗位链；自动测试校验六角色有职责/权限、每任务角色有效、岗位/个人分类、无船长章误用、crew 六人 |

---

## 2026-12-23 凌晨 · 每人 3D 现场模型、头顶名字+职位、未来联机同画风调研（v0.8）

**本次任务**：用户明确要求「每个人看它肯定是有 3D 现场模型的，包括后续联机开始了，也得做出画风一致的每个人的模型，头顶的名字以及名字后面的职位，这样才能分辨」。本轮给五位 NPC 做同款 Q 版 3D 身体+岗位装备、放置到主场景现场，给每名在场角色投屏头顶「名字 + 职位」标签；玩家第三人称头像改为独立配色（实习水手），避免与阿岚同模同色。未来联机沿用同一工厂与标签契约。

### 参考阅读

- `mrdoob/three.js` — `examples/jsm/renderers/CSS2DRenderer.js`（raw 文件成功读取，7,971 字节）：`CSS2DObject` 有 `center` 偏移；`CSS2DRenderer.renderObject` 遍历可见对象，取世界矩阵→`camera.matrixWorldInverse`/投影→NDC，`visible = z >= -1 && z <= 1`，不显示时设 `display:none`，显示时用 `translate(-cx%,-cy%) translate(tx,ty)` 和距离/`renderOrder` 的 `z-index`。**借鉴**：头顶牌 = 3D 世界锚点 → 相机投影 → NDC → DOM 定位，超出深度范围即隐藏；我们用自己约 35 行 `getCrewLabelData()` + `updateCrewLabels()` 实现同样思路（不引 `CSS2DRenderer`、不做旋转/距离排序，保持零构建小体积）。**不照搬**：CSS2DRenderer 管所有 CSS 对象 z-index/旋转；我们只服务少量船员名牌，`pointer-events:none`，并把名字与职位做成同一胶囊。
- `pmndrs/drei` README（10,313★，868 行）：屏幕空间/HTML 覆盖层是其文档中的正式抽象（README 的 ScreenSpace/ScreenSizer/ScreenQuad 目录）；说明 3D 角色名牌常用 DOM overlay 而非在 3D 里挤出文字。**不照搬**：它是 React Three Fiber 生态，本项目零构建纯 Three，不用 R3F。
- `mozilla/hubs` README（2,227★）：客户端代码用于在线 3D 协作平台，覆盖 desktop/mobile/VR；提示联机场景里「谁是谁」的 avatar 与身份标识必须客户端统一。**本轮取舍**：不实现网络层；先把 `CrewActor` 构造契约做成 `{ lib, materials, roleId }` 纯工厂、`Stage.getCrewLabelData()` 返回 `{ roleId, name, tag, nx, ny, visible }`，未来远端玩家只需按同一角色表/同一套模型工厂追加一条 actor+label，即可与本地 NPC 画风、头顶名字+职位一致。

### 落地决定

| 决策 | 依据 | 实施 |
| --- | --- | --- |
| 每个 NPC 都有完整 3D 身体，不只用头像/文字 | 用户要求每人 3D 现场模型；前作《渔力全开》Q 版统一画风红线 | 复用现有 Sculta `char_*` 24 件刚体骨架（无软蒙皮）做全部船员；新增 6 件 Sculta 岗位装备：`npc_captain_visor`、`npc_captain_braid`、`npc_epaulettes`、`npc_safety_helmet`、`npc_hi_vis_vest`、`npc_toolbelt_pouch`（共 129 OBJ，character 组 30 个）；`CrewActor` 按岗位换装+配色 |
| 一眼分辨六个角色 | 用户要能分辨；纯换名不够 | 你=橙帽+奶白衫+青绿背带裤（Stage 第三人称 rig 单独 intern 调色）；阿岚=原版奶油帽+橙衫+青绿背带裤；老轨=橙安全帽+深青制服+工具袋；大副=白安全帽+奶白衫+深青裤+金肩章；老周=黄安全帽+橙色高可视背心+青绿裤；船长=白顶帽+深青帽檐/领口+金帽徽/金肩章+奶白衫+深青裤 |
| 现场站位，不只站图鉴 | 用户强调“现场模型” | `Stage` 在 bridge/bridge-fixed/bridge-photo/bridge-third 生成老轨（左前）、大副（右后）、船长（中后）三名现场模型；corridor 生成老周（前左）、阿岚（后右）；角色图鉴 `stage` 视图六人列队（你+五名 NPC）。酒馆/走廊/标题/港口等其他视图不强行塞人，避免挡镜头。 |
| 头顶名字 + 后面的职位 | 用户明确要求 | 每名在场角色 `labelAnchor` 系在头顶（rig 本地 z2.18）；`Stage.getCrewLabelData` 投影到 NDC，`main.updateCrewLabels` 输出胶囊 DOM：`<b>名字</b><span style=角色色>职位</span>`，如「老轨 [轮机长]」「大副 [甲板部负责人]」「老周 [水手长]」「阿岚 [值班水手]」「船长 [全船总指挥]」「你 [实习水手]」。第三人称（third）时显示「你」。照片模式/工作台/标题/结算隐藏；名牌 `pointer-events:none` 不挡触控。 |
| 联机可复用契约 | 用户说后续联机也要这样 | `CrewActor(lib, materials, roleId)` 无单机状态；`ROLE_TAGS/CREW_ROLE_IDS/ROLES` 共用；未来只把远端条目附在 `getCrewLabelData()` 并实例化同款 `CrewActor`，网络实现不在本轮。 |

---

## 2026-12-23 凌晨第二轮 · 真实设备密度与摆放参考调研（v0.9）

**本次任务**：用户要求「把建模和设备摆放更细节一点以及更清晰一点，别摆的很空旷，一切按照现实摆放来，然后继续」。本轮针对空旷的 4 个 3D 工位与不现实的主场景站位做「设备密度 + 真实摆放 + 可读性」升级。

### 参考仓库（README / 工程结构）

- `MrHakan/bridge3d`（<https://github.com/MrHakan/bridge3d>，README 约 161KB 开头 + 文件清单）：浏览器里的船桥模拟器，把 **ECDIS（按型式认可海图系统排布）、X-band radar PPI、驾驶台窗景** 放在同一艘船模拟下；说明真实驾驶台是围绕操舵位置组织的「仪表/海图/雷达/通信」多工位，不是空旷舞台+一只孤立手轮。**落地**：3D 应急舵机控制台增加 telegraph 车钟、VHF 电台/手麦、磁罗经、开关阵列、扬声器栅格、杯托/日志夹与扶手；船员按值更站位靠边站，不挤在控制台后只剩头。
- `jonghyun0000/project-poseidon`（<https://github.com/jonghyun0000/project-poseidon>，README 开头 + 文件树）：可在浏览器探索 12 艘船，从外部剪影一路走到机舱内部机械；强调外部/内部照明随航程变化与可读性。**落地**：机舱设备不能是一块光面机柜孤零零立着——分离器机柜增加顶部/底部管路、法兰螺栓、阀门、压力表、视液镜、油泥桶、地面格栅与背景管路墙；护栏保养工位增加真实栏杆立柱/扶手/踢脚板、工具车/漆桶/抹布/警示胶带与墙面管阀，使每个工位在拆掉交互层后仍像该空间。
- 复用上轮 `MrHakan/bridge3d` 的「同屏工作台密度」与 v0.0 早期对渔力全开/Mayday Airways 的圆润高饱和 PBR 方向：细节要「多而可读」——每个新增设备都有功能角色（仪表/固定/安全/耗材），不是随机塞箱子。

### 落地决定

| 工位 | 原来空旷/不合理处 | v0.9 真实设备升级 |
| --- | --- | --- |
| 货箱绑扎（3D cargo） | 一块甲板+主箱+两块大色块集装箱，脚手架感；货箱无门锁杆/危险标牌/系固点 | 主箱增加波纹侧板、门锁杆、把手、危险品牌、反光条与角件；甲板增加 D 形系固环、双柱系缆桩、栏杆、绞盘缆绳、系固带卷、灭火器箱、警示线；背景改为真实叠放缆箱与生活区轮廓 |
| 护栏保养（3D maintenance） | 一块圆角底板悬在黑墙上，周围空无一物 | 增加两根 Sculta 立柱+顶扶手/中横杆+踢脚板组成真实护栏、底板通过螺栓耳板固定在立柱上；地面防滑格栅、工具小推车（钢丝刷/漆刷/滚筒/抹布）、开盖漆桶、警示胶带、墙面仪表箱/消防软管卷盘 |
| 应急舵机（3D steering） | 大块空白台面，只有表+手轮+两灯 | 增加车钟 telegraph 手柄/刻度盘、VHF 电台+手麦+螺旋线、磁罗经球、按钮/拨杆阵列、控制台扶手、杯托与航海日志夹、两侧立柱/警示灯；手轮增加金色轴帽/握把细节（Sculta 新增） |
| 油水分离器（3D separator） | 光面机柜像一块大积木，屏幕/轮/表孤悬 | 增加顶部进/出管路与弯头、法兰螺栓组、旁通阀、压力表/视液镜、底部排油软管与油泥收集桶、地面格栅、机柜通风格栅/铆钉；背景增加机舱管束/舱壁 |
| 主场景站位 | 老轨/大副/船长挤在控制台后，船长只露头；走廊两名 NPC 像站桩 | 驾驶台把船长放在右舷海图/观察位、老轨在左舷机舱电报位、大副在左后当班位，均站在地板上可见全身且不挡主手轮/警报；走廊两名按单列靠右、老周在前阿岚在后，留出通行与相机中心线 |

---

## 2026-12-23 凌晨第三轮 · NPC 按岗位职责与工作作息出现在该待的地方（v1.0）

**本次任务**：用户问「npc能按照属于它工作职责范围内的工作作息正常出现在自己该待的地方吗？」要把 NPC 从“每个场景固定站三个人”改为“随班次/作业/休息安排出现在对应岗位；休息时不硬塞在现场”。

### 参考阅读

- `OpenMW/openmw`（6,857★，`apps/openmw/mwmechanics/aiwander.cpp`、`aipackage.hpp`、`aiwander.hpp` 实际读取）：NPC 行为由 AI package 组织；`AiWander` 数据包含 `mDistance`（活动半径）、`mDuration` / `mRemainingDuration`（持续时间与剩余时间）、`mShouldRepeat`（是否循环）、8 个 idle 权重，状态存 `AiWanderStorage`（greeting/animation 等）；行为按剩余时间推进、在限定位置附近选择 idle/移动。**借鉴**：作息不是随口写文案，而是结构化“每个班次 → 每个 NPC → 状态/地点/职责/持续到下一拍”的数据；本作轻量实现为 `CREW_SCHEDULE[beatId][roleId] = {status, place, station, location, brief, task}`，由当前 beat 驱动可见性、站位与值守面板；不引入 AI 寻路/包系统（P0 空间有限，NPC 在指定岗位 Idle）。
- `CleverRaven/Cataclysm-DDA`（13,689★，`doc/JSON/NPCs.md` raw 128KB 实际读取）：NPC 有明确 `job_description`，不同 NPC 的库存/补货周期与对话行为各自独立，并存在睡眠/叫醒相关状态（`talk_wake_up`）；说明“岗位说明”和“休息/值守状态”应分开存，不能把休班 NPC 当在岗人员。**借鉴**：`ROLES.duties/authority` 保留为静态岗位职责；`CREW_SCHEDULE` 另存当前班次的值守/作业/休息动态状态，值守板同时显示两者。**不照搬**：其派系/对话状态机与随机库存与本轮无关。
- 复用 v0.7 `Space-Wizards/space-station-14`、`tgstation`、`goonstation` 岗位数据结论：职位/上级/权限是数据实体；v1.0 把“在岗/现场作业/休班休息”也纳入同一岗位数据，不再另写死场景站位。

### 落地决定

| 班次 | 驾驶台主场景可见（真身 3D + 头顶名牌） | 其他岗位去处（值守板可见） | 设计理由 |
| --- | --- | --- | --- |
| 04:00–08:00 班 shift1（绑扎） | 大副（驾驶台当班）＋船长（全船指挥）；老轨不在驾驶台 | 老轨→机舱主机集控位；老周→甲板货舱带班绑扎；阿岚→甲板搭手（两人进入绑扎 3D 工位现场） | 风暴中驾驶台只需甲板指挥+船长；轮机长守机舱；水手长带值班水手在甲板干活 |
| 风暴窗口 storm（应急舵机） | 老轨（驾驶台应急舵机旁站）＋大副（甲板警戒位）＋船长（应急指挥）；老周/阿岚不在驾驶台 | 老周→甲板巡查加固；阿岚→甲板警戒传令 | 强制协作：轮机长到驾驶台授权旁站，甲板仍有人巡查 |
| 08:00 交接班 handover | 大副（复核交接）＋阿岚（交接填写，用左舷交接位）＋船长（监督）；老轨不在驾驶台 | 老轨→生活区轮机部交班后休息；老周→甲板部交班后休息 | 交班的是值班水手与大副；刚下夜班的老轨/老周不围观交接 |
| 09:00 用餐窗口 meal（个人休息） | 玩家在宿舍；驾驶台老轨/大副/船长不在本场景（通过值守板可知他们仍在岗） | 老轨→机舱值守；大副→驾驶台甲板部值守；船长→驾驶台值守；老周、阿岚→生活区船员休息舱休息/用餐 | 玩家休息不等于全船停摆；两人休班，值班干部仍在岗，但不在玩家私人宿舍里 |
| 20:00–24:00 班 shift3（油水分离器） | 老轨（驾驶台轮机监控位）＋大副（甲板值班位）＋船长（全船指挥）；老周/阿岚不在驾驶台 | 老周→生活区船员休息舱休班；阿岚→甲板夜班巡视 | 油水设备告警由轮机长授权旁站；水手长老周已休班，只有值班水手阿岚在甲板巡视 |
| 00:00–04:00 夜班 night4（冷水脸） | 玩家在走廊；**走廊只出现阿岚（夜班巡视线）** | 老周→生活区船员休息舱休班（不再站在走廊！）；老轨→机舱夜班集控；大副→驾驶台夜航值班；船长→驾驶台夜航指挥 | 夜班巡视归值班水手阿岚；水手长休班不应在走廊站岗 |
| 04:00 风暴余波 dawn（护栏保养） | 玩家在走廊；**老周（带班前往保养点）＋阿岚（随班搭手）同行** | 老轨→机舱准备交接；大副→驾驶台保养验收位（负责验收）；船长→驾驶台指挥 | 甲板保养由水手长带班、值班水手搭手；大副在驾驶台安排并准备验收，不挤在走廊 |
| 04:30 港口窗口 port（离泊鸣笛） | 主场景为整船外景，不显示甲板/驾驶台内部 NPC（无穿帮站在船壳上） | 船长→驾驶台/船首离泊总指挥；大副→船首系解缆指挥；老轨→机舱离泊值守；老周→甲板解缆带班；阿岚→甲板解缆搭手 | 全员在岗但按离泊分工分散在驾驶台/船首/机舱/甲板 |

**实现约定**：`game.js:CREW_SCHEDULE` 每拍每 NPC 必须有 `status/place/station/location/brief/task`；`stage.js` 按 `beat.place` 选人，用 `CREW_SLOTS` 的岗位站位（不是每人固定一处）；`work3d.js` 绑扎工位里老周（带班）与阿岚（搭手）站到货箱后侧甲板、避开操作热区，头顶名牌带职责；`main.updateRoleBoardNow()` 在岗位职责板顶部显示当前班次五人的值守/休息去向（title 里给精确地点与任务）；`game.test` 校验八拍作息完整合法、休班/现场逻辑和关键拍差异；`actions-smoke` 改为按班次校验主场景可见 NPC 与绑扎工位现场 NPC。

---

## 2026-12-23 凌晨第四轮 · 继续纯 HTML/H5、同画风，把旁站/带班 NPC 接进其余 3D 工位（v1.1）

**本次任务**：用户说「继续，一切朝着HTML走，画风和美术风格按照现在的一致」。方向锁定：不转 Unity/原生，不引新引擎或外部素材；仍用纯 HTML/CSS/ES Modules + 本地 vendored Three.js + Sculta Rattle OBJ，沿用现有色板与 Q 版圆润刚体角色；继续上一版边界——把老轨/老周放进应急舵机、油水分离器、护栏保养三个 3D 工位近景。

### 参考核对（HTML 技术栈）

- `MrHakan/bridge3d`：`index.html`（111KB 单入口，meta viewport、相对路径资源、`lang=en`）与 `package.json`（`"type":"module"`，脚本仅本地 check + node test，无原生壳/Unity），再次确认纯 HTML + ES Modules 的 3D 模拟可以承载密集仪表与多状态控制台；本项目继续保持零构建、单入口 `demo/index.html`、相对路径离线可开。
- `jonghyun0000/project-poseidon`：README 说明浏览器直接探索 12 艘船/机舱，HTML/WebGL 即可做多空间；其 package.json 在本仓库根不可得（404），故只采用其已读 README 的“浏览器内多空间可读性”原则，不假设其构建细节。
- 复用 v0.8 `pmndrs/drei` 屏幕空间 overlay 思路：工位内 NPC 名牌仍用 DOM 投影层（`#workCrewLabels`），不把文字烘进模型/贴图，保证手机横屏清晰、可随投影移动；新增两件背景/地面模型仍由 Sculta Rattle 生成，保持风格一致。

### 本轮落地

| 工位 | v1.1 新增现场 NPC（同一 CrewActor/调色/画风） | 站位与可读性 | 入口与数据 |
| --- | --- | --- | --- |
| 应急舵机 | 老轨（轮机长）授权旁站 | 站在控制台右侧地板 `x=3.62,y=.05`，朝控制台/镜头略偏；头顶 `老轨｜轮机长 · 授权旁站`；橙安全帽、深青制服、工具袋与主场景一致 | `CREW_SCHEDULE.storm.chiefEngineer.station='steering'`；新增 `work_steer_floor`（驾驶台地面+防滑筋）与 `work_steer_wall`（背景舱壁+腰线/踢脚）两件 Sculta 模型，共 162 OBJ / 122,810 tris / 4,749 KiB，work3d 65 |
| 油水分离器 | 老轨（轮机长）授权旁站 | 站在机柜右侧地台 `x=3.55,y=.10`，名牌 `老轨｜轮机长 · 授权旁站`；不挡红手轮/压力表/电子屏 | `CREW_SCHEDULE.shift3.chiefEngineer.station='separator'` |
| 护栏保养 | 老周（水手长）带班 | 站在工具车右侧地板 `x=4.62,y=-.35`，全身可见不被工具车/漆桶遮挡；名牌 `老周｜水手长 · 带班`；黄安全帽+橙高可视背心 | `CREW_SCHEDULE.dawn.bosun.station='maintenance'` |
| 货箱绑扎 | 老周（带班）+阿岚（搭手） | 保持 v1.0 站位与名牌，不动 | `shift1.bosun/ratedSeafarer.station='cargo'` |

**镜头/构图**：应急舵机与油水分离器相机略拉远（fov 36、z≈8.05/8.20，注视点右移 .22/.25）让控制台/机柜居左中、老轨完整站在右侧地面；保养工位 fov39、z8.35、lookAt x=.62，使掉漆底板仍占左中约七成宽度、老周在右侧工具车之外全身可见。所有手轮/面板手势仍通过实时光学投影取点，不写死屏幕坐标；动作回归验证投影命中继续正常。

**自动测试计划**：`game.test` 断言新增 station 值；`actions-smoke` 在原绑扎现场检查之外，新增“应急舵机/油水分离器只有老轨（轮机长·授权旁站）、保养只有老周（水手长·带班）且头顶名牌坐标有效、无无关人员”的检查（预计 46/46）；`browser-smoke` 44/44 保持。

---

## 2026-12-23 凌晨第五轮 · 2D 动作 3D 化前的交互调研（从值班交接章起步）

本轮实际核对 2 个 GitHub 仓库（满足「2~3 个」下限；HTML 名牌叠加层沿用 v0.8 `pmndrs/drei` 结论，不重复计新仓库）。

### 参考核对

| 仓库 / 文件 | 读到的做法 | 采用 / 拒绝 |
| --- | --- | --- |
| `mrdoob/three.js` · `examples/jsm/controls/DragControls.js` | `pointerdown` 用 `raycaster.setFromCamera` 拾取；以相机朝向为法线、对象位置构造 `Plane`，`pointermove` 用 `ray.intersectPlane` 求交点并减去起始偏移；`pointerup/pointercancel/pointerleave` 触发 `dragend`；容器设 `touch-action:none`；hover 只对 mouse/pen 生效。 | **采用**「按下拾取 → 固定平面约束 → 按住移动 → 抬起结算」状态机与 `touch-action:none` 思路。**不采用** addon 与自由三轴拖动：章和记录簿是桌面约束动作，继续用现有 `camera.project` / Raycaster 动态换算，不写死屏幕坐标。 |
| `mrdoob/three.js` · `examples/jsm/geometries/DecalGeometry.js` | 构造函数 `new DecalGeometry(mesh, position, orientation, size)`；在投影器空间做六面裁剪生成 UV 贴花网格；依赖基网格的 `position/normal` 与 `matrixWorld`；官方注释提示拐角投影会拉伸。 | **不采用** DecalGeometry 做章印迹：章直接落在一张纸上，贴花网格会增加不可控几何与材质层。**沿用项目既有先例**：像护栏锈/漆层、分离器电子屏一样，用运行时 `CanvasTexture` 在 Sculta 记录簿顶面绘制印迹与动态文字；不把印迹烘进几何资产。 |
| `pmndrs/use-gesture` · `README.md` | 无框架 vanilla 入口、`active/movement` 状态、拖拽需设置 `touchAction` 防原生滚动、阈值与释放语义；绑定方式偏 React。 | **只借状态语义**（按下—移动—释放、位移阈值、取消回弹）；**不引入依赖**（项目零构建/零 npm 依赖红线），手势仍写在 `work3d.js` 既有 pointer 绑定内。 |

### 本轮决定（先交接章，其余三项后按同一流程推进）

- **范围**：只先把 `handover_stamp`（值班交接章）从 Canvas2D 升级为 Sculta 3D 工位；`meal_pour` / `wash_face` / `port_horn` 暂留 2D，后续逐个迭代。
- **场景与角色**：值班桌 + 打开的航海日志记录簿 + 印泥盒 + 值班交接章 + 台灯 + 驾驶台侧窗，全部为 Sculta Rattle 新 `work_hand_*` OBJ；现场 NPC 由 `CREW_SCHEDULE.handover` 驱动：阿岚（值班水手·填写交接）与大副（复核），头顶名牌走现有 `#workCrewLabels` DOM 投影层，不烘焙进贴图。船长仍留在主场景驾驶台，不挤进工位。
- **交互**：按住桌上铜章拿起 → 在记录簿页面平面拖动 → 拖到签名线中央松手盖章；印泥靠 CanvasTexture 当帧显现；只有完整落章动作才 `_finish`，松手位置不对则失手计数并回位；**评分口径不变**（`misses <= 1` 为 good，否则 rough；只盖值班交接章、不拿船长章的职责链口径不动）。
- **测试**：`actions-smoke` 用相机实时投影的真实触摸起点/目标点完成盖章，并断言交接章工位在场 NPC 只有阿岚+大副及其名牌文字与职责；`game.test` 更新 3D 任务数与 `CREW_SCHEDULE.handover` 的 `station`；`browser-smoke` 回归。

---

## 2026-12-23 凌晨第六轮 · 泡面注水 3D 化的按住/注水动效调研（v1.3）

**本次任务**：继续 HANDOFF §9 剩余 2D 动作 3D 化，本轮做 `meal_pour`（泡面注水，个人休息）：按住水壶把手持续注水、松手即停，水壶抬起倾斜、杯中水位与蒸汽随进度变化，保持真实按住手势与 `breaks<=2` 评分口径。

### 参考核对（2 个仓库，实际读取）

| 仓库 / 文件 | 读到的做法 | 采用 / 拒绝 |
| --- | --- | --- |
| `mrdoob/three.js` · `src/math/MathUtils.js`（Web 文档镜像） | `lerp(x,y,t)` 线性插值；`damp(x,y,lambda,dt) = lerp(x,y,1-Math.exp(-lambda*dt))` 按 `dt` 做指数阻尼，不依赖帧率；`smoothstep` 做区间缓入缓出；`clamp` 限制范围。 | **采用** `1 - Math.exp(-lambda * dt)` 的阻尼插值做水壶抬起/倾斜与蒸汽回位，水位按 `progress` 线性抬升并 `clamp`。**不引入**库函数，沿用 `work3d.js` 本地 `lerp/clamp` 并新增 `damp(current,target,lambda,dt)` 小函数。 |
| `tweenjs/tween.js` · `README.md` | 面向对象属性的 tween：`to(target, duration)` + `easing` + `start/update`，要求外部渲染循环驱动 `update(time)`；不负责 CSS 单位/颜色；可脱离构建工具用 ES Module 使用。 | **不引入依赖**（零构建、零 npm 依赖红线）；只借「按已过时间比例推进 + 缓动权重」的语义：本工位仍以 `state.holding && progress<1` 每帧推进 `progress += dt/duration`，视觉姿态用指数阻尼追随，不另起动画循环。 |

### 本轮决定（meal_pour）

- 新增 `MEAL` 17 件 `work_meal_*`，场景为生活区茶水桌：舱壁/地面/舷窗与金框/木桌+奶油台面/置物架+碗叠+暖橙水壶/餐桌垫/电热水壶（壶体+深青提手与盖）/泡面杯（做成中空开口）+珊瑚标签环/干面饼/动态汤面水位/动态倒水柱/动态蒸汽团。全部经 `sculta_compose` + `sculta_inspect`（闭合）。
- 交互：`meal_pour.renderer='3d'`；按住 3D 水壶提手（投影命中，半径由投影两侧点动态算出），`progress += dt/2.1`，松手即停并计 `breaks`（与 2D 同口径）；`breaks<=2` 为 good，否则 rough；先完成后才 `_finish`，未完成/未收工不回写数值。
- 视觉：按住时水壶抬起并朝泡面杯倾斜（`damp` 平滑），杯中水位从杯底升到杯口、水柱显示、蒸汽上升；完成时水位满、蒸汽持续；不显示现场 NPC（`CREW_SCHEDULE.meal` 中老周/阿岚为 resting，个人休息不硬塞同事，遵守 v1.0 休班不站岗规则）。
- 测试：`game.test` 3D 任务 6 / 2D 2；`actions-smoke` 用 `state.handleScreen` 真实按住完成 3D 注水并断言 `meal_pour` 3D 工位无现场 NPC 名牌；`browser-smoke` 回归。

---

## 2026-12-23 凌晨第七轮 · 冷水洗脸 3D 化的镜面/水柱/热雾调研（v1.4）

**本次任务**：继续 HANDOFF §9 剩余 2D 动作 3D 化，本轮做 `wash_face`（夜班冷水洗脸，个人状态）：走廊盥洗区 3D 陶瓷盥洗槽 / 黄铜鹅颈水龙头 / 红色冷水阀手轮 / 镜面，按住红色冷水阀持续 1.6 秒冲脸，松手即停；夜间巡夜的值班水手阿岚在旁站可见。动手前按约定先做 GitHub 调研并留痕。

### 参考核对（实际读取源码/页面）

| 仓库 / 文件 | 读到的做法 | 采用 / 拒绝 |
| --- | --- | --- |
| `mrdoob/three.js` 路 `examples/jsm/objects/Reflector.js` | `Reflector` 继承 `Mesh`，用 `WebGLRenderTarget` + `ShaderMaterial`；在 `onBeforeRender` 里按镜面法线求反射相机位置/朝向并翻转投影矩阵 x 偏移，用 `Plane`+斜裁剪投影矩阵（Lengyel oblique clipping）裁掉镜面下方，再把 `textureMatrix` 与投影纹理 `texture2DProj` 采样叠加；默认 `multisample:4`、`HalfFloatType`，每次渲染都要再画一遍场景，且 `textureWidth/Height` 越大越贵；注释说明仅支持 `WebGLRenderer`。 | **不引入真实平面反射**：需要额外整场景渲染 pass + RenderTarget + 自定义深度/裁剪处理，SwiftShader/移动端横屏成本不划算，也和当前 `MeshStandardMaterial` + CanvasTexture 的工位画风不一致；**只借鉴“镜面要显得可信需要投影对齐与柔化”这一观感结论**。 |
| `mrdoob/three.js` 路 `examples/webgl_mirror.html`（dev 分支，Web 页面只取到标题/导航壳） | 仅确认官方示例存在，未能取到正文代码，不作为实现依据。 | 不采用，仅记录抓取受限。 |
| `mrdoob/three.js` 路 `src/textures/CanvasTexture.js` | 构造即 `needsUpdate = true`；默认 `ClampToEdgeWrapping`、`LinearFilter`/`LinearMipmapLinearFilter`；修改 canvas 后必须手动置 `needsUpdate = true` 才会重传 GPU 纹理。 | **采用**：镜面用离屏 Canvas 画「模糊倒影底图 + 热雾/水汽层」，只在进度变化 >0.004 或完成态变化时重绘并置 `needsUpdate`，不每帧重传；沿用交接记录簿 `CanvasTexture` 的做法。 |

### 本轮决定（wash_face）

- 新增 26 件 `WASH`（`work_wash_*`）Sculta 资产：走廊舱壁/腰线踢脚/奶油墙砖+珊瑚腰花/地面与防滑筋/防滑垫/黄铜地漏/黄铜镜框+铆钉/木置物架/漱口杯+牙刷/洗手液瓶/毛巾杆/毛巾+条纹/陶瓷盥洗槽（difference 真中空）/黄铜托架+排水口/鹅颈水龙头/红色冷水标识环/红色阀体/红色手轮/奶油轮帽/青绿冷水管路/镜上壁灯，以及 3 件动态件（槽内水面、落水柱、双圈涟漪）。
- 交互：`wash_face.renderer='3d'`；按住 3D 红色冷水阀手轮（投影圆心 + 动态半径），`progress += dt/1.6`，松手即停并记 `breaks`；`breaks<=2` 评 good，否则 rough；未完成/未收工不回写数值，口径与 2D 版及泡面注水一致。
- 视觉：按住时手轮旋转、水柱闪烁落下、涟漪扩散淡出、槽内水面铺开、镜面热雾从落水点向外散开并露出倒影底图；完成后镜面完全清明。松手水柱与涟漪立刻停，进度保留。
- 现场 NPC：`CREW_SCHEDULE.night4.ratedSeafarer.station='wash'`（原为 null，仍在 corridor 巡夜），3D 盥洗区右侧显示阿岚（值班水手 · 巡夜）及头顶名牌；主场景走廊仍只出现阿岚一人。
- 测试：`game.test` 3D 任务 7 / 2D 1 并断言 night4 ratedSeafarer.station='wash'；`actions-smoke` 用 `state.wheelScreen` 真实触摸按住 1.6 秒完成，并新增 `wash_face` 工位现场只有阿岚（值班水手 · 巡夜）及名牌断言；`browser-smoke` 保持 44/44。

---

## 2026-12-23 凌晨第八轮 · 离泊鸣笛 3D 化的晨景天穹/蒸汽 billboard 调研（v1.5）

**本次任务**：完成 HANDOFF §9 最后 1 个 2D 动作 `port_horn`（离泊鸣笛）的 Sculta 3D 工位化：驾驶台侧翼汽笛台（黄铜长笛/拉环/拉索/空气压力表/控制盒/护栏/救生圈/晨光港景背板），船长下令验收、老轨现场见证；按住拉环连续 1.5 秒拉响长笛，松手即停。

### 参考核对（实际读取源码）

| 仓库 / 文件 | 读到的做法 | 采用 / 拒绝 |
| --- | --- | --- |
| `mrdoob/three.js` 路 `examples/jsm/objects/Sky.js`（dev 分支 r188） | 新版 `Sky` 不是单纯 Preetham 天穹：在片元着色器里做了 4 步体积云光线步进+云自阴影+多散射，并首次渲染时用全屏三角形把 512² `HalfFloatType` 梯度噪声烘焙进 `WebGLRenderTarget`；`ShaderMaterial` + `BackSide` + `depthWrite:false` + 远平面深度；`BoxGeometry(1,1,1)` 放大 10000；`turbidity` 已弃用改 `mieCoefficient`，`up` 已移除；要求 WebGL2 与 `textureLod`；每像素最多约 10 次纹理采样。 | **拒绝**：HalfFloat RenderTarget / WebGL2 在低端移动 WebView 有兼容风险，像素成本高、与本项目「圆润 Q 版 + 轻 PBR」画风不一致。**改为一张静态 `CanvasTexture` 晨景背板**（Canvas2D 画晨光渐变/太阳/港口剪影/海面波纹 + `MeshBasicMaterial`），一次绘制、零逐帧成本，与 v1.4 镜面 CanvasTexture 做法同源。 |
| `mrdoob/three.js` 路 `src/objects/Sprite.js` | `Sprite` 是始终面向相机的四顶点共享平面（`_geometry` 模块级共享，`SpriteMaterial` + 贴图，`sizeAttenuation` 控制透视缩放，`center` 为锚点；`raycast` 需要 `raycaster.camera`，不能投影阴影）。 | **采用其思路**：长笛喷出的蒸汽用程序化 Canvas 径向渐变贴图 + `CanvasTexture` + `THREE.Sprite` billboard 粒子（始终面向相机、零几何体），只为视觉特效，不参与拾取；音波改用 3 件由 Sculta `work_horn_wave` 环克隆缩放的扩散环，不引入点精灵管线。 |

### 本轮决定（port_horn）

- 新增 `HORN` 约 23 件 `work_horn_*` Sculta 资产：驾驶台侧翼甲板/警示线、前舷墙+木扶手帽+嵌板、右侧栏杆立柱与横杆、黄铜长笛柱/底座/斜撑、分段扩张的黄铜喇叭口+喉管+箍环+深色喇叭内壁、黄铜抱箍托架、空气管路、控制盒+黄铜铭牌、压力表（奶油表盘/金圈/可转橙针）、横向悬臂+滑轮组、橙色拉索（静态段+可变长度段）、橙色拉环、救生圈+绑带、晨景海面/岸桥细节用背板 Canvas 绘制。
- 交互：`port_horn.renderer='3d'`；按住 3D 拉环（实时投影 `ringScreen/ringRadiusPx`）持续 1.5s；按住时拉环下移、拉索伸长、压力表指针上扬、喇叭口喷出蒸汽 Sprite、音波环扩散；松手即停并计 `breaks`；`breaks<=2` good 否则 rough；未完成不 `_finish`、未收工不回写数值。
- 现场 NPC：`CREW_SCHEDULE.port.captain.station='horn'`、`port.chiefEngineer.station='horn'`（place 仍 bridge/engine、status 仍 onWatch，主场景外景仍不穿帮）；3D 侧翼甲板左站 **船长（全船总指挥·下令验收）**、右站 **老轨（轮机长·见证）**，头顶名牌。
- 测试：`game.test` 3D 8 / 2D 0 并断言 port station；`actions-smoke` 用 `state.ringScreen` 真实触摸按住完成，并断言汽笛台现场只有船长+老轨名牌；`browser-smoke` 44/44。

---

## 2026-12-23 凌晨第九轮 · 全库平滑法线 + 整船/离泊港区 3D 化调研（v1.6）

**本次任务**：用户反馈「人物建模和其他资产建模还有港口建模似乎都有棱有角的，没有 3D 渲染和实时」。本轮：给全库 OBJ 加折痕角平滑法线（不只手搓几何），用 Sculta 重建整船细节并新增 3D 离泊港区（岸壁码头/三台岸桥/堆场/仓库/调度塔/防波堤灯塔/拖轮/天际线），主舞台 `ship` 视图挂入 `port` 组，非风暴天空加薄云。

### 参考核对（实际读取源码）

| 仓库 / 文件 | 读到的做法 | 采用 / 拒绝 |
| --- | --- | --- |
| `mrdoob/three.js` 路 `examples/jsm/utils/BufferGeometryUtils.js`：`toCreasedNormals(geometry, creaseAngle = Math.PI/3, tolerance = 1e-4)` | 按量化位置哈希建 unique 顶点桶；面法线先归一化；桶内只累加 `dot(当前面法线, 邻面法线) > cos(crease)` 的面并归一化；比较基准是「当前面」，因此折痕两侧各自得到不混合的法线（硬边保留）；无面积/角度权重，是等权单位法线求和 | **采用折痕/邻接分组思路**（阈值沿用本项目 48°）；**拒绝其等权求和**：`round_box` 圆角与球极点附近三角面细长、顶点周向分布不均，等权会让法线偏向面数密的一侧，改为按邻面在当前顶点处的内角加权 |
| `mrdoob/three.js` 路 `examples/jsm/loaders/OBJLoader.js`：`addFace` / `addFaceNormal` | 面数据没有 `vn` 索引时走 `addFaceNormal`：把一个面的叉积法线原样写给三个顶点；有 `vn` 才用文件法线；不重算、不平滑 | **拒绝直接换 OBJLoader**：查证 Sculta 导出的 289 个 OBJ 全部 `vn` 行为 0，等于 per-face 平面着色——这正是此前全库「有棱有角」的根因；继续用本地零依赖解析器，自建折痕平滑法线 |
| `mrdoob/three.js` 路 `src/core/BufferGeometry.js`：`computeVertexNormals()` | 索引路径把未归一化叉积（模长 = 2×面积）累加到共享顶点再 `normalizeNormals()`，即面积加权；非索引路径（triangle soup）不跨面累加 | **拒绝**：面积加权同样会让大面压过圆角处的小面；我们的 OBJ 是非索引三角面，必须先按位置合并顶点，再做折痕分组的角加权 |

### 本轮决定（v1.6）

- **平滑法线（`demo/src/assets.js:buildGeometryFromOBJ`）**：保留 48° 折痕邻接，把邻面贡献由 1.0 改为该邻面在当前顶点处的内角 `acos(...)`（角加权）；盒子/面板等大于阈值的棱边仍是硬边。只改运行时法线，不改 OBJ 顶点；全库 289 件（角色/整船/港口/工位/设备）一次生效。
- **整船重建（`SHIP` 19 件）**：船壳/上建/集装箱等段数提到 seg 36–48；新增 `ship_bow_rail`、`ship_bridge_rail`、`ship_hawse`、`ship_anchor`、`ship_forecastle`、`ship_forecastle_trim` 6 件；集装箱阵列改圆角 `round_box`（半径 0.22）。
- **3D 离泊港区（新 `PORT` 36 件 `port_*`）**：`port_land` 陆域台地、`port_quay` 岸壁 + 压顶/护舷/标线/岸桥轨/系缆桩，岸桥 5 件（三台、跨三泊位），堆场 3 色，仓库 3 件（主体/双坡屋面/卷帘门），调度塔 3 件，灯光，防波堤 + 灯塔 3 件，拖轮 5 件，航标浮筒，天际线 3 件（楼体/三面窗带/女儿墙屋顶与桅杆）。`stage.js:VIEWS.ship.groups` 加入 `'port'`；港口组 `castShadow:false` 控开销。
- **天空薄云（`demo/src/environment.js`）**：非风暴（`uStorm` 低）时在片元着色器用现有 `fbm` 叠一层低对比暖白云带，随 `uTime` 缓慢漂移；不新增 RenderTarget/采样贴图（沿用 v1.5 对 `Sky.js` 体积云的拒绝结论）。
- **构建脚本**：`chain()` 的数组基座在 `n=2` 时不再产生 `copies=1` 的非法线性阵列，改为普通 union；Sculta `sculta_compose` 单次上限 64 步，天际线窗带改用每立面 1 步线性阵列（整个 `port_skyline_windows` 仅 21 步）。
- 规模与测试：289 件 / 269,934 三角面 / 10,224 KiB（port 36）；`game.test` 通过、`rig.test` 38,262、`browser-smoke` 44/44、`actions-smoke` 46/46。

---

## 2026-12-23 晨第十轮 · 固定 HUD 下的构图偏移与细节摆放调研（v1.7）

**本次任务**：用户要求「检查玩法和 html 是否一致，然后继续推进和优化细节和道具摆放」。本轮：核对 HTML/玩法口径并修正；补 30 件 Sculta 细节资产（驾驶台/走廊/宿舍/港区）；修签字笔落位、船长站位、共用槽位叠位；解决 `ship` 视图右侧被 254px 警报卡遮挡的构图问题。

### 参考核对（实际读取源码与讨论）

| 仓库 / 文件 | 读到的做法 | 采用 / 拒绝 |
| --- | --- | --- |
| `mrdoob/three.js` 路 `src/cameras/PerspectiveCamera.js`：`setViewOffset(fullWidth,fullHeight,x,y,width,height)` / `clearViewOffset()` | 把 `view` 结构写进相机，`updateProjectionMatrix()` 里用 `left += offsetX*width/fullWidth`、`top -= offsetY*height/fullHeight` 平移并缩放视锥窗口；`aspect` 被改为 `fullWidth/fullHeight`；典型用途是多显示器/多窗口拼接子视口，需 `updateProjectionMatrix()` 重算 `projectionMatrixInverse` | **拒绝**：本项目 3D 工位真实手势用实时相机投影（`wheelScreen`/`ringScreen`/`handleScreen` 等）、头顶名牌用 `camera.project`，改投影矩阵会让两套换算都带偏移，且 `view.enabled` 需与 `clearViewOffset()` 严格配对、切视图易残留。**采用更轻的 `_panView`**：只把 `lookAt` 目标沿相机 right/up 平移，相机位置与投影矩阵完全不变 |
| `donmccurdy/three-gltf-viewer` 路 `src/viewer.js`：`setContent()` | `new Box3().setFromObject(object)` 求包围盒 `size`/`center`，把内容居中后按 `size` 推 `defaultCamera.position`（`x += size/2`、`y += size/5`、`z += size/2`）、`near = size/100`、`far = size*100`，再 `lookAt(center)`；three.js forum 中 Mugen87 多次推荐该做法 | **拒绝自动包围盒构图**：`ship` 视图是手工标定的展示角度（船首朝 +Y、右侧警报卡、左下信息卡都要避让），纳入远景天际线/防波堤/远山后包围盒暴涨会把船缩成小点。**借鉴其半画幅换算**：`halfH = tan(fov*π/360)*dist` 与 `aspect` 把 `pan` 的「半画幅比例」换算成世界位移（`_panView`），参数 `SHIP_PAN.play=[0.26,0]`、`gallery=[0,-0.08]` 按半画幅给值，横屏尺寸变化不失效 |
| three.js forum「How to build a HUD in a single scene with a single camera?」与「Make mesh not moving with the camera」 | 常见解法是 `camera.add(object3D)` 把 HUD 挂到相机下（始终同相机朝向），或叠两个 scene / `@react-three/drei` 的 `<Hud>` 做第二渲染层 | **拒绝**：本项目 HUD 是 DOM/CSS 层（`.alert-rail`、图鉴信息卡），不进 3D 场景、不叠渲染 pass；构图避让改 3D 侧朝向即可，不动 HUD 层结构 |

### 本轮决定（v1.7）

- **口径统一**：`P0 v1.7`、工作台 eyebrow「Sculta 3D 岗位工位 · 亲手完成」、`ship` 场景标签「3D 离泊港区」、图鉴计数改 `libEntries()` 动态；`openGallery`/`openTitle` 调 `setCrewBeat(null)`。
- **摆放修正**：`work_hand_pen` 定位桌面 `(0.34,-0.60,1.255)`；`CREW_SLOTS.bridge.captain=(1.42,0.70,yaw π-0.52)`；`_layoutCrew` 无排班时按 `x|y` 去重共用槽位。
- **细节资产**：`BRIDGE`+1、`CORRIDOR`+6、`CABIN`+8、`PORT`+15，共 30 件；`port_truck`/`port_yard_north` 首轮因 `round_box` 半径/悬空件未过 `sculta_inspect`，调整贴合码头面后重建通过。
- **验证**：`game.test`、`rig.test` 38,262、`browser-smoke` 44/44、`actions-smoke` 46/46；`view-audit`/`port-audit`/`handover-shot` 无 console error，50 张实拍。

---

## 2026-12-23 上午第十一轮 · GitHub 同类玩法/流程对照与竖切跑通自查（v1.8）

**本次任务**：用户要求「查看 GitHub 上同类型游戏玩法以及流程，先自己跑通一遍查看是否有 bug 或者未完善的地方，再根据 GitHub 针对性修缮」。本轮：用 CDP 真实点击完整跑通标题 → 8 拍 8 工位 → 结算 → 再跑 → 图鉴 → 回标题，逐步记录状态/console；再对照 5 个 GitHub 同类仓库的玩法闭环做针对性修缮。

### 参考核对（实际读取仓库 README / 结构）

| 仓库 | 玩法与流程要点 | 采用 / 拒绝 |
| --- | --- | --- |
| `andersnygaard/Ship-Happens`（TS + Three.js + Vite，Ports of Call 1986 复刻） | How to Play 7 步：建公司 → 买船 → 接租船合同 → 装货航行 → 靠港操纵小游戏 → 办公室管财务 → 扩船队；`Simulation Time` 周/年推进、`Travel Events` 海上随机遭遇、`Save/Load System` localStorage、`Tutorial & Help System`（`H` 键）、`Statistics & Leaderboard`、`News Ticker`、`Game Over` 条件 | **采用**：显式引导/帮助入口、存档续玩、随完成船期推进的时间刻度；**拒绝**：随机事件/经济系统与胜负条件——P0 是固定 8 拍竖切，加入随机会破坏 46 项确定性手势回归 |
| `playdeezgames/seafarers-of-splorr`（Odin/wasm，SPLORR!! Classic 移植） | 13 phase 计划与 vault 设计决策；`game/` 纯规则 + `save.odin` 版本化存档，浏览器每动作存档；教程逐段带第一段航程（市场/口粮/送货/帆/海盗/倾船/海图）；四种航程长度各有最佳分；`?seed=N` 生成可重复世界且不加载/覆盖存档；季节风、风暴、污底、鼠患、8 技能船员学校 | **采用**：版本化快照 + 纯规则/浏览器分层、教程式引导、`seed` 可复现 QA 思路（本项目无随机源，暂不引参）；**拒绝**：多系统长线经营（超出竖切） |
| `OrtheSnowJames/voyage`（LÖVE2D/Lua + love.js） | 循环 Fish → Upgrade → Fight → Expand；`Jonas's Journal` 每日里程碑 + 短记 + 统计（鱼/币/船员/敌人/步数），醒来自动翻到刚结束的一天；船员饥饿随时间衰减、归零死亡；风暴约 1/10 且越远越频繁、夜间 9 点生成；`persistent.lua` 防篡改持久状态 | **采用**：「每日/每航次小结」由结算日志卡 + 8 条动作清单承担（已有，不重复造）；**拒绝**：hunger/死亡/随机风暴——与本项目「软重来、不死亡不清零」的验收口径冲突 |
| `cprieststephens/cruise-ships-gui`（JS/HTML/CSS + Jest） | Add 港口 → `Set Sail!` 离港 → 当前港/下一港信息随船更新；航行中禁用 Add 与 Set Sail 按钮 | **采用**：状态相关按钮禁用（本项目 `btnSkip` 在警报/结算时禁用已实现）；**拒绝**：把状态推进做成纯文字按钮流——本项目核心是 3D 工位亲手动作 |
| `mblode/tiller` / `heldeneye/storm-passage` / `seahoy.com` 索引（含 `storm-devs/storm-engine`） | `docs/sailing-spec.md` 先写规范再实现，`no-go` 半角/速度极曲线逐课教学；Storm Passage 用 WebGL2 + WASD/移动虚拟摇杆并支持 `E` 稀有遭遇切换；SeaHoy 聚合开源航海项目清单 | **借鉴**：规范先行与快捷键/设置可见性；不引入真实帆船物理或 3D 自由航行（P0 镜头与工位是标定好的展示角度） |

### 自查结果（`.work/playthrough-audit.mjs`，8 拍逐帧快照）

- 8 拍的 `beatIndex / scene / crewBeat / view / hudTime / alertStep / alertTitle / skip 状态 / stats / assessment` 全链路一致，结算 `assessment 6 / salary 7280 / goodCount 8`、日志卡导出、再跑一局复位均正常，无 console error；`menu-probe` 确认菜单/帮助类按钮稳定态可点（走查脚本首版的瞬时 `covered element` 属点击节奏误报，加等待重试后消除）。
- **真实瑕疵**：`refreshActionUI` 用 `info.progress` 画进度条，当引擎已完成但内部手势计数未跟上时会出现「✓ 动作到位」横幅与 `0%` 进度条并存；`startRun()` 只隐藏 DOM 未清文本，重开一局后隐藏层仍带着上一拍的 `alertStep/wsTitle/toast`。
- **结算页遮挡**：走查截图发现 `#crewLabels`（z-index 7 的屏幕空间头顶名牌）会浮在结算卡「返回标题」按钮上；根因是 `updateCrewLabels` 的隐藏条件只看 mode/workOpen/photo，结算时仍按 play 处理。
- **流程未完善**（与 GitHub 对照）：无引导/帮助说明；无存档，刷新即丢整局；`航次 23/90 天 · 合同倒计时 67 天` 永远静止，跑完船期只有标题计数变化。

### 本轮决定（v1.8）

- **帮助闭环**：新增 opt-in `#howto`（4 步值班循环 + 快捷键 + 软重来说明），入口为标题「怎么玩」链接、暂停菜单「操作帮助」、`H` 键，`Esc` 优先关闭；**不自动弹出**，避免遮挡首次点击与自动化手势链路；帮助打开时暂停节拍时钟（并入 `updatePlay` 的 `sheetOpen` 判定）。
- **断点续玩**：`GameSession.serialize()` / `GameSession.restore(snap)` 版本化快照（`v:1`），只存纯规则状态；`main.js` 用 `paochuan90.save.v1` 在开局/收工/下班/切后台/`openTitle` 写检查点，结算经 `recordRun()` 清除。快照若停在动作进行中，恢复时**重放该警报开头**（不给免费完成、8 项动作仍需亲手做）。标题页 `#btnStart` 变「继续值班 · 第 NN / 08 班」，另给「重开一条船期（放弃断点）」，刷新/回标题不丢进度。`game.test.mjs` 增加快照/恢复/损坏快照拒绝/天数推进单测。
- **合同时钟推进**：`GameSession({ dayOffset })` 由已完成船期数驱动，`hudContract`、标题 chip（`已跑 n 条船期 · 第 X 天`）、结算 `summary.day/daysRemaining`、日志卡天数一致；首局仍为 23/90 与倒计时 67，既有断言不变。
- **防御性修复**：完成态进度条钉 100%；`startRun()` 清隐藏层文本与 toast 定时器；`updateCrewLabels` 在有结算/菜单/职责板/帮助任一全屏 overlay 时隐藏名牌层，遮罩层级与 GitHub 同类的 modal 规范一致。
- **明确拒绝**：随机事件/风暴概率、船员死亡与硬重来、包围盒自动构图、改投影矩阵做 HUD 避让（后两项见第十轮）；保持 8 拍固定剧本与确定性回归。
---

## 2026-12-23 上午第十二轮 · 模式选择界面与完全体模式规格的开源对照（v1.9）

**本次任务**：用户要求「主菜单中的美术主参考删掉（只是删掉显示，实际美术和参考还是按照这两款游戏来）；现在进度还是垂直切片，完全体至少要几个界面选择：生涯模式（单机，轮机工程/航海技术大学生从实习机工/实习水手的全过程）、联机模式（本地存档同步自己和朋友最后一次游戏的证书/资历/金钱）、无限模式（线上与全服匹配池同船期匹配，全员从实习起步，按船型与船龄分别匹配）」。按 AGENTS 约定先调研 GitHub 再动手。

### 参考核对（实际读取仓库 README）

| 仓库 | 与本轮相关的做法 | 采用 / 拒绝 |
| --- | --- | --- |
| `googleforgames/open-match`（Go + Kubernetes，Apache-2.0） | 开源匹配框架，「让开发者完全控制如何组局」而把生产级服务的伸缩/运维交给框架；按匹配画像（profile）与池组织候选再产出对局 | **采用**：把「同船期 + 船型 + 船龄」写成匹配键/画像、匹配逻辑与业务规则分离的思路；**拒绝**：K8s 级匹配服务现在落地（P0 无后端、离线部署红线） |
| `heroiclabs/nakama`（Go 开源游戏后端） | `Storage` 用 collection 存用户记录/设置；`Social` 好友与群组；`Parties` 组队；`Matchmaker` 匹配；`Multiplayer` 实时/回合；`Leaderboards/Tournaments` 赛季；Runtime 可用 Lua/TS/Go 扩展 | **采用**：好友关系与存档按 collection 分域、匹配器与权威多人分离、赛季结算；**拒绝**：现在引入服务器依赖（联机/无限在 UI 明示待开放，不造假存档/假匹配） |
| `space-wizards/space-station-14`（C# / Robust Toolbox，MIT） | 仓库按 `Content.Server` / `Content.Client` / `Content.Shared` 分层，岗位与回合由服务端权威编排，每轮重开角色分配 | **借鉴**：「每条船期全员从实习起步」等价于每轮重置岗位的服务端权威编排；**拒绝**：换引擎/引入服务端到 H5 竖切 |

### 本轮决定（v1.9）

- **只删显示**：移除 `demo/index.html` 标题页 `.ref-card`（「美术主参考 / 渔力全开 × 求救航空」）与其 CSS；`docs/ART_DIRECTION.md`、`docs/spec/OPEN_QUESTIONS.md`、`AGENTS.md`、`README.md` 的美术参考口径**原样保留**，色板/资产/建模不改（319 OBJ / 297,942 tris / 11,551,961 B）。用 `.work/modes-audit.mjs` 断言玩家可见 `#ui` 文案不含参考字样。
- **模式选择界面**：标题 `#btnModes`「选择游戏模式」+ `#modeSelect` 三卡（生涯可进入 P0 垂直切片；联机/无限禁用并写明所需条件）；`M` 键开关、`Esc` 优先关闭；并入 `updateCrewLabels` 的 overlay 名单与 `updatePlay` 的 `sheetOpen` 判定；`openTitle`/`startRun` 清理层；`btnStart` 保留为默认生涯入口，确保 44/46/26 项既有回归链路不变。
- **完全体规格**：新建 [`docs/GAME_MODES.md`](GAME_MODES.md)，定义界面结构、生涯成长链、联机同步三字段（证书/资历/金钱）与冲突规则、无限匹配键 `voyageId + shipType + shipAgeBand`（散货/集装箱/油轮/杂货/滚装；0–5/5–10/10–15/15+ 年）、统一实习起步与人数不足补 NPC 规则。
- **明确拒绝**：随机事件/风暴概率、船员死亡硬重来、真实帆船物理与经济系统（延续第十一轮）；也不做假同步/假匹配按钮。

## 2026-12-24 上午第十三轮 · NPC 岗位微动作与换拍入场过渡的开源对照（v1.10）

**本次任务**：推进 HANDOFF §9 下一项「NPC 岗位微动作与跨拍进场过渡」——七工位与驾驶台/走廊的现场船员不能像模特一样静止，换拍/进工位时要有「接岗」的过渡；同时保持刚性分段骨骼、公开关节限位与 319 件资产不变。按 AGENTS 约定先调研 GitHub 再动手。

### 参考核对（实际读取文档/源码说明）

| 仓库 / 来源 | 与本轮相关的做法 | 采用 / 拒绝 |
| --- | --- | --- |
| `mrdoob/three.js` `AnimationUtils.makeClipAdditive()` / `AdditiveAnimationBlendMode`（three.js 论坛 #46994、#77382、#14928） | 叠加动画必须把轨道值改为「相对参考帧基础姿态的偏移」，否则会与基础姿态互相覆盖；`makeClipAdditive` 只是把关键帧值减掉参考帧值，不是新姿态 | **采用**：新增 `rigMath.composePose(pose, additive)`——微动是 `pose + additive` 再钳制到限位，永不替换基础姿态；**拒绝**：引入 `AnimationMixer`/SkinnedMesh/GLTF 轨道重架构（P0 为刚性分段骨骼，319 件 OBJ 无蒙皮无动画数据） |
| `img2threejs-showcase` `girl-character-3/idleAnimation.ts`（three.js 程序化 idle 示例） | 无骨架网格用**刚性枢轴**做摆动件（头/臂/马尾），不写顶点；「Everything is deterministic」——所有值都是 elapsed time 的函数，无 `Math.random()`，两次运行同帧一致；每帧写 `rest + offset` 而不是 `+=`，保证幂等 | **采用**：微动全部是 `actor` 时钟的纯函数 + 按角色哈希的相位，无随机数；`setAdditive` 每帧整体覆盖偏移并基于 `samplePose` 结果重算，幂等；**拒绝**：顶点位移/呼吸蒙皮（不改 OBJ 顶点，不引入软体变形） |
| `suwubee/Spec2Scene` 等程序化动画项目（GitHub 检索） | 用正弦/平滑窗按时间片调度微动作（on/off duty），避免持续摆动像机械 | **采用**：`period/duty` 平滑窗（`smooth(sin(π·local/span))`）让 NPC 间歇看向/点头/俯身，`scan` 慢速左右扫视；**拒绝**：随机事件/随机抖动（延续红线） |

### 本轮决定（v1.10）

- **微动叠加而非替换**：`rigMath.js` 新增 `LIMITS.headYawMax = 0.30`（约 17°）与 `LIMITS.torsoYawMax = 0.10`（约 6°），新增 `composePose(pose, additive)` 只处理头/躯干的 X/Y/Z 并重新钳制到 `LIMITS`；`poseAngleBounds` 纳入 `headY/torsoY`；`idle/walk/carry` 基础姿态的 `headY/torsoY` 恒为 0，手脚通道不参与。`CharacterRig` 新增 `additive` + `setAdditive`，`applyPose` 写入三轴欧拉；`setMode('carry')` 快照与 `reset()` 行为保持。
- **NPC 微动作与入场**：`crew.js` 新增 `MICRO_KINDS = ['none','look','scan','nod','attend']` 与 `CrewActor.setMicro/playEnter`；`update` 推进 `micro.clock`（`step` 上限 0.05s 帧率无关）、按角色哈希相位计算平滑窗；`playEnter()` 在 0.42s 内完成 `-0.24 rad` 转头回正并令 `micro.fade` 从 0→1；驾驶台/走廊/十名工位 NPC 按岗位配 `look/scan/nod/attend`。
- **名牌淡入**：`Stage.getCrewLabelData` 与 `Work3DStation.getCrewLabelData` 输出 `fade`；`main.js` 两处名牌更新写 `style.opacity`；换拍/进工位重新 `playEnter()` 时名牌与身体同步淡入。
- **明确拒绝**：`AnimationMixer`/`SkinnedMesh`/引入 GLTF 动画、顶点形变呼吸、随机抖动/随机事件、放开关节限位、新增 OBJ（仍 319 件）。
- **验证**：`rig.test` 55,542；`.work/micro-audit.mjs` 8/8（入场淡入与头部回正、驾驶台/工位微动幅度与限位、基础俯仰不变、名牌 opacity、换拍重启入场、无 console error）；`game.test`、`browser-smoke` 44/44、`actions-smoke` 46/46、`flow-audit` 26/26、`modes-audit` 16/16 全过；新增实拍 `p0-v110-micro-bridge.jpg`、`p0-v110-micro-workstation.jpg`（共 55 张）。

## 2026-12-24 第十四轮 · 生存压力、装备构筑、确定性梗事件与元进程的开源对照（v1.11）

**本次任务**：按规划顺序补齐对标「鳌太线模拟器」的差距——P0 生存压力最小闭环（软失败）→ P1 开局构筑 + 船期种子 → P1 元进程（多结局/成就/本地档案/单项加练）；并按用户追加要求把事件卡/触发条件/文案做得「有大量梗、有现实可能出现、有意外性又不靠随机」，同时保证第一人称手感与第三人称看 NPC 模型不出 bug。按 AGENTS 约定先查 GitHub/公开资料再动手。

### 参考核对（实际检索/读取到的公开项目与文档）

| 仓库 / 来源 | 与本轮相关的做法 | 采用 / 拒绝 |
| --- | --- | --- |
| `@kisinwen/sts-engine`（TypeScript 卡牌/战斗引擎包，npm 公开说明） | 用**显式 seed 的确定性 PRNG**驱动整局抽牌/遭遇，同一 seed 同一输入可复现 | **采用**：所有事件抽取走 `hash32(seed|beatId|...)` 纯函数，同一局重放序列一致、不同船期种子不同；**拒绝**：`Math.random`/`Date.now()` 做种子（无法回归、刷新即变） |
| `determinismfix`（GitHub 仓库，游戏确定性修复工具/说明） | 指出 `Math.random`、系统时间、对象遍历顺序是模拟不可复现的主要来源；确定性应落在纯计算层 | **采用**：`events.js` 无 DOM、无随机、无时间，`pickEvent` 纯函数化；状态排序用事件 id/固定顺序；**拒绝**：运行时随机抖动或依赖本地时钟选事件 |
| `game-mechanics-optimizations`（GitHub 文档 `B_12_procedural_item_enemy_pools`） | 程序化只产出**配置数据**而非硬编码逻辑：把可选项做成带权重/条件的池，按进度/状态分层抽取 | **采用**：`EVENTS` 37 张数据卡（`beats/priority/when/tag/effects/replyEffects`）+ 分层优先级池 + 条件过滤；`LOADOUT_ITEMS` 7 件数据化、`normalizeLoadout` 按预算归一；**拒绝**：纯随机池（无种子、无优先级、无条件约束） |
| `XiuXian-Overdue`（GitHub 修仙题材文字游戏）`data/events.json` | 事件与文案全部放进 JSON/数据文件，代码只做条件判定与效果结算；大量贴近日常的吐槽/玩梗文案提升传播性 | **采用**：37 张事件卡全部放 `events.js:EVENTS` 数据数组（字段 `title/text/reply/replyMeme/tag`），文案走「跑船现场 + 现实职场/群聊梗」（船讯群 26 个“1”、对讲机串台、已读乱回、拖鞋失踪、老干妈失踪、机舱 41℃、回南天、工资到账…）；事件只加心理 + 节目效果；**拒绝**：选项式两难卡/事件改变考核或工资（保持红线「不是 A/B 选择题」） |
| `ThreeJSON` 等 JSON 驱动 Schema 思路（GitHub 检索） | 数据与渲染/逻辑分离，Schema 先行、校验再加载 | **采用**：`events.js` 导出配置对象 + `loadoutItem()/eventById()` 查询；`main.js` 渲染前做 `normalizeLoadout`、成就 id 合法性、records ≤12 过滤；**拒绝**：为了数据驱动引入外部 Schema 库/构建步骤 |

### 本轮决定（v1.11）

- **分层确定性抽取**：`pickEvent(ctx)` 先按 `beats` 是否含当前拍、`practice`、`when` 条件（`seed/minFatigue/minSeasick/maxSanity/minDay/hasItem`）过滤，取当前最高 `priority` 的池，再用 `hash32(seed|beatId|beatIndex|dayOffset|practice|finalists)` 取模选一张；同一拍重进（旧快照恢复）用 `_pullEvent({apply:false})` 静默重抽不重复加数值。
- **一键回梗不是选项**：`EVENTS` 每张只给 `reply/replyMeme/replyEffects`，`GameSession.reactEvent()` 每张一次（`seenEventIds`），给心理 +1~+4 与 `meme` +1~+3；不提供 A/B 分支、不改考核/工资/工位进度。`lucky_sock` 开局 `meme +2`，`meme ≥ 12` 解锁 `meme_lord`；`passed && assessment ≥ 5 && meme ≥ 10` 为 `legend`「风暴夜传说」。
- **生存压力软失败**：`warnings` 按疲劳/晕船/心理三阈值分级给 HUD；完成工位后越界（疲劳≥85 / 晕船≥90 / 心理≤8）才 `_finalize(reason)` 提前下船（`salary = baseSalary`，无考核加分，不删档）；阈值判定只在亲手完成工位并收工后发生，不自动跳。
- **开局构筑与种子**：¥150 预算下 7 件装备，被动 3 + 消耗品 4（带次数），防滑鞋/耳塞/红袜为被动效果；6 条船期种子按已完成趟数轮换，海况与事件池随种子变化；裸 `GameSession` 仍为 WX-0412 + 空装备，保证 v1.8/v1.10 基线断言不漂移。
- **元进程**：`paochuan90.prep.v1`（上次装备/种子）/`paochuan90.profile.v1`（成就、records 最近 12 条、practiceDone）/`paochuan90.save.v1`（断点，v1.11 新字段）分开存；四项单项加练单拍、¥0、不计趟数。
- **明确拒绝**：随机事件/概率触发、时间种子、A/B 选项式两难事件卡、死亡硬重来、事件影响考核/工资、真实联机事件推送（联机仍为规划态，事件卡当前仅单机确定性播报）。
- **验证**：`game.test`（新增 v1.11 断言块）、`rig.test` 55,542、`.work/v111-audit.mjs` 29/29（含第一人称相机漂移 <0.3 与第三人称 NPC 模型/名牌/行走真实触摸）、`actions-smoke` 46/46、`browser-smoke` 44/44、`flow-audit` 26/26、`modes-audit` 16/16、`micro-audit` 8/8 全过；未新增 OBJ（仍 319 件）；实拍 65 张（新增 9 张 v1.11 实拍）。

## 2026-12-24 第十五轮 · 货船完整配员、职务职责与人物事件卡的开源/公开资料对照（v1.12）

**本次任务**：按用户「全量收束并更新交接文档提交 GitHub；人物有点少，完整船只人员配给（实习水手/机工、值班机工/水手、三副三管、二副二管、大副大管、船长、轮机长（老轨）、大厨，部分船型还配电机员 ETO、木工、舵工、焊工、大台等）要慢慢扩充，不同人物职责与人物事件卡同步大量补充」推进。按 AGENTS 约定先查公开资料/规范再动手（本轮为船员职务与国家海事公开科普资料，非 GitHub 代码仓库；如实记录来源与采用/拒绝）。

### 参考核对（实际检索到的公开资料）

| 来源 | 与本轮相关的做法 | 采用 / 拒绝 |
| --- | --- | --- |
| 科普中国《船舶船员全科普》（`kepuchina.cn`，引海事局适任证书体系） | 商船分**甲板部 / 轮机部**两大业务部门 + **事务部**（餐饮保洁）；船员分**管理级 / 操作级 / 支持级**：管理级=船长、大副、轮机长、大管；操作级=二副、三副、二管、三管（含电机员/ETO）；支持级=水手长、机工长、值班水手/机工、木工、厨师、服务生。给出晋升海龄路径（实习生→值班水手/机工→三副/三管→二副/二管→大副/大管→船长/轮机长） | **采用**：`roster.js` 三部门 + `level` 字段（管理级/操作级/支持级）+ 每岗职责/证书/配员；**拒绝**：把“晋升路线”做成可玩养成（超出 P0 范围，仅作为职责数据口径） |
| 中国水运报《船员职务有哪些》（`zgsyb.com`，引《船员条例》《海船船员适任考试和发证规则》） | 船长是船舶安全生产第一责任人、级别高于高级船员；高级船员含大副/二副/三副/轮机长/大管/二管/三管/通信人员；明确二副管航海仪器/图书资料、三副管救生消防、大管管推进/锅炉、二管管辅机/分油机/油水分离、三管管泵系/甲板机械、木工管淡水/压载舱测量、机工巡检保养 | **采用**：直接映射为 `secondMate/thirdMate/secondEngineer/thirdEngineer/fourthEngineer/carpenter/oiler` 的 `duties` 与 `authority` 文案，保证游戏内职责与现实一致；**拒绝**：引入与游戏无关的“政委/船医”等非本船型配置 |
| 腾讯新闻《船长竟然不是高级船员?船员职务您真的了解吗?》（引南通海事） | 补充 ETO（电子电气员）主管全船电气/电路板维修保养；水手长“水头”在大副领导下带木匠和水手；机工长“机头”带机工；铜匠/焊工分甲板与机舱两类 | **采用**：`eto` 定为“自动化船/部分船型”单配、`welder`（兼铜匠）定为“部分船型、甲板/轮机共用”并写明兼任；**拒绝**：单列机工长（本作普通船员层级用值班机工/实习机工即可，避免无模型空岗过多） |
| 航运在线《远洋船舶组织系统与人员职责》（`news.sol.com.cn`） | 远洋货轮定员约 19—24 人；甲板部/轮机部/事务部职责总述；水手长带木匠与水手、木匠负责起锚机保养与舱柜测量、事务部负责伙食与生活服务 | **采用**：`rosterStats().total = 19`（标准货船编制）、每部门 `note` 职责总述、木工/大台兼任说明；**拒绝**：按 19—24 人给每艘船固定满编（本作以 19 岗代表性配员为准，部分岗注明兼任） |
| 海事招聘岗位说明（`myshipjob.com`） | 三副职责=航行/停泊值班 + 消防救生设备管理维护 + 编制演习计划；三管=值班 + 锅炉附属系统/水泵/甲板机械/应急设备/管系 | **采用**：三副/三管职责条目与三副/三管人物卡（救生衣点验、救生艇检查）；**拒绝**：薪资数字等与本作经济无关内容 |

### 本轮决定（v1.12）

- **数据层**：新增 `demo/src/roster.js`（3 部门 19 岗，每岗英文名/层级/证书/配员人数/标准·常见·部分船型·自动化船标签/上级/职责×3/权限/口癖/备注，6 名核心 `roleId` 映射在船），`rosterStats()` 返回 total 19 / optional 4 / named 6 / cards 67；`cardsForRank()` 按 `ev.who` 统计人物卡。
- **人物事件卡**：`EVENTS` 37→78 张（+41 张人物卡，覆盖 19 岗；既有 26 张补 `who`，共 67 张 who 卡）；全部保持 `pickEvent()` 纯哈希确定性（6 张种子专属 + 5 张状态条件）；新卡 `effects` 仅 `{meme:1}`、`replyEffects` 仅心理 +1~+4，确保不改疲劳/晕船/心理、考核与工资，WX-0412 裸基线零漂移；仍拒绝 A/B 选项。
- **界面**：`#profile` 航海档案新增「全船配员 19 岗」分页（汇总条 + 部门分组 2 列岗位卡，内部滚动）；`#roleBoard` 提示 19 岗；事件卡标签显示人物岗位；图鉴角色说明更新。
- **明确拒绝/边界**：为 13 个非核心岗立即新增 3D 模型/改 `CREW_SLOTS`/改 `ROLES` 六键（先数据与人物卡、3D「慢慢扩充」）；随机人物事件或无 seed 事件；人物卡影响考核/工资；声称 19 岗全部有 3D 立绘。
- **验证**：`game.test` 新增 v1.12 断言通过、`rig.test` 55,542、`v112-audit` **15/15**、`v111-audit` 29/29、`actions-smoke` 46/46、`browser-smoke` 44/44、`flow-audit` 26/26、`modes-audit` 16/16、`micro-audit` 8/8；未新增 OBJ（仍 319 件）；实拍 70 张（+5 张 v112）。

## 2026-12-25 第十六轮 · 13 个非核心岗位的 3D 立绘、配员列队站位与微动作开源对照（v1.13）

**本次任务**：按 HANDOFF §9 第一优先级与用户确认，为 ETO、三副/三管、二副/二管、大管、大厨、大台、木工、焊工、舵工、值班机工、实习机工等 13 岗补 3D 立绘、配员列队站位与岗位微动作；复用 `CrewActor` / `char_*` 刚体骨架，不改 `ROLES` 六键、`CREW_ROLE_IDS` 五名值班核心、`CREW_SCHEDULE` 40 条与主场景八拍 NPC 名单，不破坏第三人称触控热区与名牌投影。按 AGENTS 约定先查 GitHub 开源做法再动手。

### 参考核对（实际检索/读取到的公开仓库）

| 仓库 / 来源 | 与本轮相关的做法 | 采用 / 拒绝 |
| --- | --- | --- |
| `readyplayerme/visage`（React/three.js 头像展示组件库，MIT） | 用 `Avatar` 组件统一展示同一套身体，以 `modelSrc` / `headwear` 附件挂到骨骼节点；对资源格式做白名单校验；用组件化的角色展示页承载验收与分享 | **采用**：一个 `CrewActor` 工厂统一承载 19 岗，身体复用同一套 `char_*`、服装/装备作为独立 Sculta 附件挂到 `head` / `torso` 节点；角色图鉴新增按部门筛选的 3D 列队；**拒绝**：引入 GLB/VRM 外部头像资产、React 运行时或联网资源校验（P0 保持零外链、纯 ES Modules + Sculta OBJ） |
| `pmndrs/drei`（react-three-fiber 辅助组件库，GitHub 公开 README） | `Html` 把 DOM 标签投影到 3D 锚点；`Billboard`/`Center` 做面向相机的展示；验收页用同一相机投影保证标签与模型一致 | **采用**：沿用已验证的 `camera.project` 世界锚点 → DOM 胶囊名牌链路，图鉴 3D 列队复用同一 `getCrewLabelData()` 输出 `{roleId,name,tag,nx,ny,visible,fade}`；**拒绝**：把 DOM 标签塞进 WebGL 场景或引入 R3F/新依赖 |
| `Boytchev/disfigure`（three.js 非骨架绑定库，GitHub 公开仓库） | 不给模型加 skeleton/bone/skinning，用枢轴点（pivot）与刚性分区驱动部件；强调轻量、可复现的枢轴式姿态 | **采用**：继续用 `char_*` 刚体分段 + `CharacterRig` 显式枢轴 + `LIMITS` 限位；岗位微动仍走 `composePose` 叠加与纯时间函数（沿用 v1.10 结论）；**拒绝**：引入 TSL 顶点变形或按顶点 fuzzy subspace 重写现有骨骼（会破坏 55,542 条 rig 断言与移动端性能） |

### 本轮决定（v1.13）

- **数据边界不动**：`ROLES` 六键、`CREW_ROLE_IDS` 五名值班核心、`CREW_SCHEDULE` 40 条、八拍主场景 NPC 名单与 `rosterStats()`（19 岗 / named 6 / optional 4 / cards 67）全部保持；13 个非核心岗的 3D 立绘走新层 `ROSTER_CREW_IDS`（`ROSTER` 里 `roleId:null` 的 13 岗）+ `ROSTER_CAST_IDS`（含 `cadetDeck` 列队替身），由 `crewIdentity()` 统一取名字/短职责/岗位色。
- **13 岗差异化造型（Sculta 新增装备 7 件）**：`npc_chef_toque`（大厨高筒帽）、`npc_apron`（大厨/大台/木工/焊工按岗位换色）、`npc_welding_mask` + `npc_welding_lens`（焊工面罩与护目镜）、`npc_bow_tie`（大台领结）、`npc_steward_tray`（大台托盘）、`npc_shoulder_radio`（二副/三副/舵工/ETO 肩挂对讲机）；其余复用 `npc_safety_helmet`（白/蓝/薄荷/紫/黄按岗位换色）、`npc_epaulettes`（大管/二副/三副金或珊瑚肩章）、`npc_captain_visor`/`npc_captain_braid`（二副/三副军官帽）、`npc_toolbelt_pouch`（木工/焊工/轮机岗/实习机工）、`npc_hi_vis_vest` 等既有附件；全部走 `tools/build_sculta_assets.py` → `sculta_compose` 布尔并集 + `sculta_inspect` 闭合校验。
- **站位与微动作**：角色图鉴「角色动作」页新增部门筛选（值班核心 6 / 甲板部 10 / 轮机部 7 / 事务部 2），部门列队走 `stage.js:ROSTER_LINEUP` 两排错位站位 + `ROSTER_MICRO`（`look/scan/nod/attend`，纯 `actor` 时钟 + 角色哈希相位），头顶名牌走新的 `#galleryCrewLabels`（同样 `camera.project`，`pointer-events:none`）；核心视图、第三人称行走热区与 `CREW_SLOTS` 原位不动。
- **入口**：航海档案 → 全船配员每个部门标题右侧「看 3D 列队」可直接跳到图鉴对应部门列队；`window.__poachuan` 暴露 `setGalleryCrew`、`openRosterGallery`。
- **明确拒绝**：把 13 岗塞进 `CREW_SCHEDULE` / 改主场景八拍 NPC 名单（会破坏第三人称触控与既有 46/44 回归）；引入 GLB/VRM/React/新依赖；放开骨骼限位或改用软蒙皮；新增随机微动。
- **验证结果**：7 件新装备 `sculta_compose` + `sculta_inspect` 全部闭合通过（`npc_chef_toque` 1,140 / `npc_apron` 1,344 / `npc_welding_mask` 1,280 / `npc_welding_lens` 332 / `npc_bow_tie` 956 / `npc_steward_tray` 1,764 / `npc_shoulder_radio` 464 tris）；全库 326 OBJ / 305,222 tris / 11,848,680 B（character 37）；`game.test` 增 v1.13 断言通过、`rig.test` 55,542、`.work/v113-audit.mjs` **17/17**（含 10 人列队名牌错层、微动 `peakHead 0.22 ≤ 0.30` / `peakTorso 0.084 ≤ 0.10`、配员页直达、915×412、无 console error）、`actions-smoke` 46/46、`browser-smoke` 44/44；实拍 4 张。

## 2026-12-25 第十七轮 · 第三人称手感与触屏摇杆/环顾输入调研（v1.14）

**本次任务**：补齐对标《鳌太线模拟器》暴露的「手感 + 操作摇杆」短板——当前跑船只有 ▲▼ 两个按钮做前后移动，无虚拟摇杆/力度调速/加速/右手环顾/惯性/脚步反馈；按投入产出排序先做操作底座与手感层，再补加载手记/虚构声明等低成本表现项，全部完成后与对标做双方比分对比。先查公开资料与实现指南。

### 参考核对（实际检索/读取到的公开资料）

| 来源 | 与本轮相关的做法 | 采用 / 拒绝 |
| --- | --- | --- |
| paprika3d《three.js virtual joystick mobile touch controls》（技术指南） | 手机无指针锁：左下摇杆 + 其余区域拖动转视角；摇杆/按钮是叠在 canvas 上的 HTML 时，装饰环必须 `pointer-events:none`；**每个手指按 `pointerId` 独立跟踪**，否则第二指会抢走第一指角色导致视角乱转 | **采用**：`#lookPad` 独立 `pointerId`（`look.id`）与摇杆 `joy.id` 互不干扰，装饰环/刻度 `pointer-events:none`，仅底座与 knob 可点；**拒绝**：把摇杆挂到 canvas 上导致与 HUD 按钮抢事件 |
| Terresquall《Virtual Joystick Pack — User Guide》 | 摇杆四要素：Sensitivity、Radius（最大位移）、Deadzone（0–1 百分比死区，低于死区不触发）、Edge Snap（出死区后吸附边缘） | **采用**：`JOY_R=36px`、`DEAD=0.14`、死区外重映射 `(mag-dead)/(1-dead)`、归一化到 0..1 输出模拟量；**拒绝**：Edge Snap（本作需要轻推慢走、全推快走的连续速度，不吸附） |
| Microsoft GDK《A designer's guide to building touch controls》 | 角色控制游戏优先**固定（absolute）左摇杆**；若游戏有走/跑速度变化（按摇杆量调速）则用可渐变输入的摇杆，固定摇杆在渐进调速场景不可用 | **采用**：固定中心左摇杆，输出 0..1 模拟量驱动速度（轻推慢走 / 推满小跑），按住加速键再乘冲刺倍率；**拒绝**：浮动摇杆（会改变玩家肌肉记忆，且与审计触点坐标不稳定） |
| 对标《鳌太线模拟器》实测（`bilibilitoy.com/toy/aotai`） | 触摸「左手推摇杆，右手滑屏环顾」；WASD + Shift 加速 + C 稳步/蹲伏 + 拖动环顾；走起来状态栏自动隐去；右下按钮随情境变「加速/抓紧」；脚下/雪坡/风口按住抓紧、快进×4、脚步与体力挂钩 | **采用**：左摇杆 + 右手拖动环顾（带阻尼与角度限位）+ 键盘 WASD/Shift；走动时脚步音效/镜头微晃/触感；**拒绝**：照搬「抓紧/蹲伏/快进」等登山专属机制（跑船场景是驾驶台，用「加速」与惯性走停即可） |

### 本轮决定（v1.14）

- **输入底座**：左下固定虚拟摇杆（knob 复用 `#btnForward` 保持既有 44/46 回归链路与可访问性；彻底删除旧 `#btnBack`）；`#lookPad` 透明层在第三人称接管拖动环顾；`pointerId` 分离，转屏/切后台/开菜单/切镜头释放全部输入并回弹。
- **移动手感**：状态机改为速度向量（`vx/vy`）+ 指数加减速（输入 9.5/s、松手 12/s）+ 转向 14 rad/s 阻尼；摇杆模拟量 × 速度上限（走 1.08、冲刺 1.72），横向小范围平移 ±0.55、前后 -0.12..0.82；键盘 WASD/方向键 + Shift。
- **镜头手感**：第三人称跟随相机支持 `lookYaw ±0.62` / `lookPitch -0.22..0.26` 环绕 + 平滑跟随；行走镜头微晃（脚步相位驱动）；镜头位置限制在驾驶台内。
- **反馈**：新增 WebAudio `step` 合成脚步声（走/冲刺音高不同，节流），脚步触发轻震动 `navigator.vibrate`（若支持）；摇杆/加速按钮按压态与指针捕获。
- **低成本表现项**：加载页 6 条「航海手记」轮播；标题版本 chip 加「虚构航次 · 请勿模仿」并在操作帮助补充安全/免责说明。
- **验证结果**：`.work/v114-audit.mjs` **14/14**（4px 死区零输入；轻推 0.29 档 0.27 速 vs 推满 1.0 档 0.98 速；松手回弹并滑行 y 0.295→0.323 / vy 1.06→0.57→0；横移目标 yaw -π/2 与后退；二指加速 1.56 速 + 镜头微晃 1.44；二指摇杆+环顾相机 x 1.08→0.14；视角限位 ±0.62 / -0.22..0.26；键盘 W 1.08 / Shift 1.62 / D 横移；`step` 音效与 `navigator.vibrate` [5,5,5]；转屏/暂停释放输入；无 console error）；`game.test`、`rig.test` 55,542、`actions-smoke` 46/46、`browser-smoke` 44/44（`touch hold survives thumb slide` 由新摇杆通过 -0.12→0.19）；实拍 `p0-v114-third-controls.jpg`。

## 2026-12-25 第十八轮 · 《集合啦！动物森友会》式绘本质感与开源着色做法调研（v1.15）

**本次任务**：用户要求「整体画风迭代成动物之森那种，朝着 Q 版去、年龄划分别太低龄；玩法基调其他都别变，只变画风和美术风格」。即：在不改八拍、八项动作、职责链、作息、数值的前提下，把视觉从「奶油驾驶台 × 深青风暴夜」的复古玩具感，整体迭代为更温暖、柔和、符号化的「动森式手办绘本」；美术方向文档与实现同步重写。

### 参考核对（实际检索/读取到的公开资料与仓库）

| 来源 | 与本轮相关的做法 | 采用 / 拒绝 |
| --- | --- | --- |
| 任天堂 CEDEC 2020 演讲《集合啦！动物森友会》艺术设计（GameLook 中文纪要；4gamer 报道） | **符号化设计**：「抓住事物特征、只保留在游戏里起作用的特点」；角色处于「符号↔写实」中间带；草地/树/花用图样化符号（三角草纹）；轮廓优先，远处一眼可辨；「游玩点」铺满画面但信息量克制；刻意舍弃的信息留出想象空间 | **采用**：剪影优先（角色按岗位换帽/装备即可远读）、减少细碎机械细节和高光噪点、色块整而少（3 档材质）、大圆角轮廓；**拒绝**：把玩法改成动森式收集/钓鱼/慢生活（玩法基调不动） |
| `gameartstyles.com` — Animal Crossing: New Horizons | 特征标签：**无描边（No outlines）、柔和渐变明暗（Soft gradient shading）、鲜艳但低反差色板**（橙/黄/绿/青/棕/红 + 白） | **采用**：不做黑色描边、不用重卡通赛璐璐硬边；`MeshStandardMaterial` 软 PBR + 低对比打光 + 抬亮暗部（色相偏移的浅影，不发黑）；**拒绝**：全屏后期描边（移动端成本 + 与软 PBR 冲突） |
| `IanHuntress/CandyCrossing`（GitHub，MIT，Three.js 浏览器版动森改编） | 浏览器 Three.js 第三人称 + 场景道具 + 目录式模型组织；早期贴图/模型堆叠方式较旧 | **采用**：仅确认「浏览器 3D 也能做出动森式氛围」的方向，不取其旧贴图/资源格式；继续用 Sculta 参数化 OBJ + 运行时单色材质 |
| `craftzdog/ghibli-style-shader` + Daniel John Morris《Ghibli-Style Shaders and Frosted Glass in Three.js》 | 色阶量化：明暗分档且**暗部色相向冷/亮偏移**；水面按正弦波积量化为 3 档色带（高光带加暖偏移）；天空 FBM 云投影到平面慢漂；轻微暖调 grading | **采用**：海面 vertex color 由连续插值改为 3~4 段「色带 + 暖色浪尖」；天空云层量化为圆润团块（符号化云朵）+ 缓慢漂移；暗部用蓝紫/青灰偏移代替压黑；**拒绝**：后处理描边/整屏 Sobel 与全自定义 ShaderMaterial 地形（本作模型走共享 PBR 材质，不重写渲染管线） |
| three.js Discourse《Unlit water shader with foam》（Mugen87）及跟帖 | NPR 非写实水面：不受光照的明亮基色 + 浪尖/障碍泡沫，比官方 water 轻，支持雾与色调映射 | **采用**：海面提亮为受光友好的高明度青绿，浪尖加奶油白泡沫带；继续沿用现有 `Ocean` 顶点色方案（头部 `browser-smoke` 渲染预算只做 sanity，不引入额外渲染目标）；**拒绝**：水面反射/折射 RT（移动端成本高） |

### 本轮决定（v1.15）

- **美术方向重写**：`docs/ART_DIRECTION.md` 从「How to Fish × Mayday 复古玩具」迭代为「**动森式·暖绘本手办风（Cozy Vinyl Storybook）**」——原两参考降为结构与工位来源，色彩/材质/光影/角色/UI 全部按新口径；**年龄向为全年龄但不低幼**：保持 2.3~2.5 头身、克制高光、低饱和背景 + 明亮点缀，不做婴儿奶嘴化装饰；TapTap 适龄仍为 **12+**（不下调）。
- **色板**：`demo/src/materials.js` 的 35 个既有 key 全部替换为动森式暖粉彩（杏橙船壳、香草奶油、西瓜珊瑚、黄油黄、薄荷、天空蓝、蓝莓石板蓝），并新增 `floor_wood / wall_sage / wall_butter / cocoa / leaf_green`；新增 `MODEL_PALETTE_OVERRIDES` 按模型 id 改色（驾驶台/走廊/7 个工位地板 → 蜂蜜木地板；餐区墙 → 黄油、盥洗区/交班墙 → 鼠尾草；港区陆地 → 草绿、码头 → 木栈道；集装箱门杆/系缆桩 → 蓝莓蓝等），`assets.js` 加载模型库时套用覆写。
- **材质**：全库切到「哑光搪胶/缎面漆」——金属度几乎归零（≤0.06，仅黄铜件 0.12）、粗糙度 0.5~0.85、给灯/表盘/窗加柔和自发光抬暗部；不再有金属反光与死黑。
- **环境与光影**：`environment.js` 三套心情换新（`sunny` 白日奶油天、`warm` 金色黄昏、`storm` 靛紫绘本风暴夜——不再近黑）；天空云层改为符号化团块云 + 缓慢漂移；海面改为 4 段色带 + 奶油白浪尖；雨线更细更亮更疏。`stage.js` 增加程序化渐变环境贴图（`PMREMGenerator.fromEquirectangular`，核心 Three 即可）做柔和环境光，切到 `NeutralToneMapping` 保留粉彩饱和度，各视角灯光改为暖主光 + 薄荷冷补光 + 高半球光；`work3d.js` 同步色调映射/曝光/灯光。
- **角色**：`tools/build_sculta_assets.py:CHAR` 重雕——更大更圆的头（0.39→0.41）、大黑瞳 + 双高光（白巩膜收窄、更动森）、眉毛由方盒换圆球、腮红更明显、手/臂/腿更圆胖、靴子由方盒换圆角盒（**保持 `rigMath.RIG` 枢轴、靴底 z=-0.19 / 脚尖包络与躯干半宽 0.29×0.99 不变**，55,542 条 rig 断言无需放宽）；`npc_*` 头饰（安全帽/厨师帽/面罩/帽箍）外径 +0.02 适配新头围。
- **配色（19 岗）**：`crew.js:PALETTES` 换动森式高饱和明快配色（珊瑚/黄油/薄荷/天蓝/葡萄/青苹果），保持岗位可辨。
- **UI**：`styles.css` 主色变量与深青表面整体转向「暖奶油纸卡 + 杏橙主按钮 + 鼠尾草青 + 蓝莓墨字」，圆角/投影更软；布局与触控热区尺寸零改动。
- **不改**：八拍、8 项 3D 动作、岗位职责链、`CREW_SCHEDULE` 40 条、`ROLES`、`RIG`/`LIMITS`、数值基线、`TITLE_VERSION` 只从 v1.14 升到 v1.15。


## 第十九轮（2026-12-26，v1.16 第一人称沉浸与物资盘点）

- **参考来源**：用户提供的《鳌太线》菜单与行前采购截图（3 张）作为结构参考——左侧 3D 人物预览/放大转身/换色 + 余额/负重，右侧分类页签 + 物品卡（价格/重量/效果/±计数）+ 一键基础物资 + 分页 + 确认出发；本项目只借鉴信息架构，配色/圆角/字体仍用自己的暖绘本奶油纸卡体系。
- **角色比例修正**：根据用户“动森可爱、不要唐氏儿感”的反馈，对照现有截图找出根因——两眼中心 ±0.15、眼白半径 0.102 占脸大半、宽腮红与扁平鼻——改为 ±0.115 眼距、窄眼白、竖椭圆大黑瞳 + 双高光、小圆鼻头、软刘海/鬓角、圆点眉与小微笑；不改骨骼/限位/包络，保证 55,542 条 rig 断言不变。
- **实时仪表与瞭望**：沿用项目已用的 Three.js 原生 CanvasTexture（雷达屏）+ 独立 Three 场景（SkyDome/Ocean/Rain 复用 `environment.js`）做第一人称瞭望；目标模型继续走 Sculta Rattle（`work_lookout_*` 6 件），不引第三方库、不引外链素材。
- **避坑记录**：CSS `transform` 入场动画会让无头 Chromium（触摸模拟）的事件命中停在动画前位置，宿舍开场卡点击落空——移除该卡动画后 realClick 正常（已在 `styles.css` 注释）。

## 第二十轮（2026-12-26，v1.17 第一人称操作范式）

- **用户反馈**：当前「几乎像 galgame 的互动」——弹出工位小剧场、右侧大段解说、点按推进；要求「一切都是建立在第一人称视角操作任何操作」。
- **对照与取舍**（公开第一人称模拟游戏常见做法，结合本项目约束）：
  - 第一人称舱内可动 + 环视：采用「房间内眼高机位 + 小范围位移 + 阻尼环视 + 呼吸/步伐晃动」；不做全船连续物理碰撞与跨房间流式加载（成本高，沿用班次切换）。
  - 工位交互：采用全屏 POV + 中心准星 + 底部极简动作条（类似第一人称模拟的 HUD 条），去掉右侧对话/教学面板与 diorama 沙盘镜头；手势仍走真实触摸拖动 3D 控件。
  - 旁站 NPC：改为站设备两侧面向设备（背对玩家），避免“一排人盯镜头”的视觉小说感。
  - 不再保留第三人称/拍照模式，减少模式切换与镜头跳出感。
- **工程实现**：`Stage.setFirstPersonPose` 统一计算机位（camLocal/cam + 水平位移 + 朝向偏航/俯仰 + 晃动）；`Work3DStation` 用 `object-fit:cover` 全屏画布并在指针/名牌投影里做 cover 逆映射；长文案 DOM 保留但 `clip-path` 隐藏，测试仍可读。

## 第二十一轮（2026-12-26，v1.18 略拟真 / 数值透明 / 碰撞门窗 / 19 岗）

- **用户反馈拆解**：①现有渲染与人物仍像早教动画 → 不需要改成写实 3A，只要「略微拟真」；②数值要能说清「会影响什么 / 不会影响什么」；③检查实体碰撞与门窗互动（此前只有矩形限位、无门扇/窗外互动）；④岗位职责尚未补全（职责板仅 6 张核心卡）。
- **美术做法**：对照 v1.16/v1.17 画廊截图定位「低幼」来源——头身比约 2.4 头、眼白占脸大半、高饱和平光、无颌线/鼻梁/颈/耳廓——用 Sculta 重建 CHAR 头部与工装（不改变 `RIG/LIMITS` 与 rig 测试口径），同时以去饱和色板 + 降低环境光/曝光换取更自然的明暗与材质层次；全库 332 OBJ 重新做闭合流形与材质 key 校验，画廊 8 视图 + 844×390 实屏尺寸复检。
- **数值透明**：以 `STAT_RULES` 统一承载阈值与「会影响/不会影响/缓解」，让 HUD 警告、提前下船判定、解释面板三者同源；`game.test` 交叉校验阈值与软重来触发，避免文案漂移。
- **碰撞/门窗**：参考第一人称模拟的「2D 圆 vs AABB + 分轴滑动 + 就近交互提示」轻量方案，用 `nav.js` 纯函数 + BFS 可达性测试保证每个门窗热点从出生点无穿模可达；不引入物理引擎/导航网格，保持 H5 体积与性能。
- **19 岗**：复用已有 `roster.js`（19 岗职责/权限/证书/配员完整）替换职责板的 6 卡来源，加部门页签（19→7→2）与滚动；不改 `ROLES`/`CREW_SCHEDULE`/图鉴列队。
- **验证**：`nav.test` 67、`game.test` 通过、`rig.test` 55,542、`actions-smoke` 49/49、`browser-smoke` 49/49；期间修复了测试中因新增 `touchEnd` 引发的 `touchCancel` 无活动触点错误（把碰撞断言移到视角归中段）以及 `round_box` 分段/倒角必须为 4 倍数且小于最小边一半的 Sculta 约束。
