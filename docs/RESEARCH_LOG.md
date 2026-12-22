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
