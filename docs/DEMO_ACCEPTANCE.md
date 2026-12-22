# P0 H5 Demo 验收记录

日期：2026-12-22（Asia/Shanghai）  
范围：`demo/` 静态 H5 原型 v0.1 · 5 节拍 / 5 事件 / 单机 · 未打包到 bilibilitoy / TapTap（等用户提供打包 CLI）。

## 1. 用户确认并落地的三条方向

1. **美术主参考 = 《渔力全开》×《求救航空 Mayday Airways》**。前者给圆润 Q 版角色、鲜亮配色、非伤害性物理喜剧；后者给第一人称工位、大圆表盘、奶油暖色舱室、深青风暴夜与轻 PBR。详见 [`ART_DIRECTION.md`](ART_DIRECTION.md)。
2. **整船、机舱与 P0 三空间统一套系**；可玩范围仍按 P0：驾驶台/走廊/宿舍 + 压缩港口节拍，整船与机舱在标题/验收/港口镜头中出现。
3. **手机竖屏 H5 先行**，同时面向 bilibilitoy 与 TapTap；不使用 Godot 作为首版依赖。所有 3D 几何来自 Sculta Rattle；后续等用户给 CLI 再进行平台打包。

## 2. Sculta Rattle 资产验收

构建命令：

```powershell
& 'D:\tools\sculta-rattle\.venv\Scripts\python.exe' `
  'D:\Downloads\跑船90天\tools\build_sculta_assets.py'
```

结果：**91/91 个资产通过 `sculta_inspect` 的 `solid_check_passed`**（含逐部件包围盒预期校验）；另有 `sculta_render` 对单个件的可读性检查与浏览器全场景实拍。

| 分组 | OBJ 数 | 三角面 | OBJ 字节 |
| --- | ---: | ---: | ---: |
| `character`（阿岚 21 件 + 携带箱 2 件 + 验收舞台 2 件；左右共用源网格） | 24 | 18,382 | 772,349 |
| `ship`（整船外观） | 13 | 14,456 | 539,968 |
| `engine`（机舱剖面） | 13 | 9,874 | 382,078 |
| `bridge`（驾驶台） | 14 | 10,606 | 409,205 |
| `corridor`（走廊） | 11 | 6,072 | 231,762 |
| `cabin`（宿舍） | 16 | 8,414 | 322,267 |
| **合计** | **91** | **67,804** | **2,657,629 B（约 2.53 MiB）** |

验证要点：

- 整船船体包围盒长 **215.65 m**、宽约 36.6 m；模型全部在 Sculta 中以米为单位、Z-up 制作。
- 机舱与整船共用 `hull_orange / cream / trim_teal / engine_teal / accent / mint / container_coral …` 色键与圆角语言。
- 生成脚本 [`tools/build_sculta_assets.py`](../tools/build_sculta_assets.py) 是唯一几何生成入口，仅调用 `sculta_compose` 与 `sculta_inspect`；无手写 OBJ、无 Blender/Scenario/Three.js 几何生成。
- 运行时程序化海面/雨/天穹/雾/HUD/日志卡为环境或界面效果，不计入模型资产。

## 3. 角色绑定与动作验收

方案：**刚性分段骨骼**，21 个角色/携带物部件围绕各自关节枢轴建模（头/躯干/上臂×2/前臂+手×2/大腿×2/小腿+靴子×2/帽/发/眼/腮红/背带裤胸片/纽扣/领圈/颈/靴口等），运行时按父子骨骼刚性挂接。**不采用软蒙皮权重**，从根上排除权重拉飞、关节塌陷与网格拉条；主角色**不启用自由布娃娃**。

### 自动化门禁（通过）

- `node demo/tests/rig.test.mjs` → **38,262 条断言通过**。
- Idle / Walk / Carry 各 720 个相位采样（覆盖完整 360°）：
  - 髋 ±16°（硬限 ±18°）、膝只向后弯 0~24°（硬限 [-26°,0°]）、摆臂 ±12.5°（硬限 ±14°）、肘 14~22° 或 Carry 固定 41.3°、肩外展 4.6° 始终避开躯干；
  - 头 ±6°、躯干 ±3° 硬限；
  - Walk 中手臂与同侧腿强制反相（排除「僵尸同手同脚」）；Carry 双肩/双肘同步微动，不甩臂；
  - 脚踝反向找平夹在 [-0.30, +0.34] rad；
  - 最坏脚底穿地：Idle 4.6 mm / Walk 4.8 mm / Carry 4.8 mm（阈值 12 mm）；
  - 最低脚离地最大 1.97 cm（阈值 2.8 cm），单脚抬脚高度最大 4.51 cm（阈值 10 cm）；
  - Carry 手到箱侧误差 X 1.2 mm / Y 15.4 mm / Z 9.2 mm；手内缘距躯干最小仍有 3.9 mm 间隙；
  - 所有相位数值有限；坏 dt 在运行时被截到 0.05 s 且相位归一化。
- 运行时第三人称走动只沿驾驶台前后安全路径 `[-0.12, 0.82] m`；反向先平滑转身，偏差 >0.42 rad 时不位移；相机随 `/ 2.45 m` 后上方偏移并夹在驾驶台内；控制台与前墙留安全余量。

### 浏览器视觉证据

| 证据 | 文件 |
| --- | --- |
| 待机（背面、暖灯/阴影正常，无爆白） | [`p0-bridge-third-idle.jpg`](assets/demo/p0-bridge-third-idle.jpg) |
| 第三人称按住向前走（步幅小、双脚不戳地、未穿控制台） | [`p0-third-person-walk.jpg`](assets/demo/p0-third-person-walk.jpg) |
| 角色验收 · 待机/走路/搬货（侧面清晰轮廓） | [`p0-gallery-character-walk.jpg`](assets/demo/p0-gallery-character-walk.jpg)、[`p0-gallery-character-carry.jpg`](assets/demo/p0-gallery-character-carry.jpg) |

> 实拍中修复过两处真实问题：① 初始后脑发块过大且发色过深，已重建为更干净的栗色后脑轮廓并加轻微暖色可读性；② 室内暖灯与闪电强度会随位置/累计把角色照爆白，已改为固定基础强度 + 受控闪光，角色经过灯下时颜色稳定。

## 4. 规则与结算验收（通过）

- `node demo/tests/game.test.mjs`：
  - 5 节拍、5 事件全部可完成；事件卡打开时计时冻结；
  - 最优路径（全 A）：考核 **+4**、结余 **¥6,920**（基础 ¥6,200 + 浮动 ¥720）、通过；
  - 最差路径（全 B）：考核 **−4**、结余 **¥5,480**、标注「软重来」但仍有正结余、无死亡/无清零；
  - 餐食 A 切宿舍，下一节拍自动回驾驶台；`skip()` 在事件未出现时先弹事件而不是跳过；状态夹在 0~100，峰值方向正确。
- 日志卡：浏览器内 Canvas2D 生成 **1080×1920 PNG**，含峰值、5 条取舍、结余/浮动、船员、船期种子、判词；预览与下载 blob 均验证通过。样张：[`p0-log-card.png`](assets/demo/p0-log-card.png)。

## 5. 浏览器自动点测（27/27 通过）

运行方式：

```powershell
# terminal A
cd D:\Downloads\跑船90天\demo
python -m http.server 8765 --bind 127.0.0.1
# terminal B
cd D:\Downloads\跑船90天
node demo/tests/browser-smoke.mjs
```

环境：Microsoft Edge headless（Chromium/SwiftShader 软件 WebGL），模拟移动端 `412×915 DPR 1.5`，另测短横屏 `915×412`；`demo/tests/browser-smoke.mjs` 通过 Chrome DevTools Protocol 真实坐标 `Input.dispatchMouseEvent` 点击（验证可点区域不被覆盖）、DOM `.click()`、PointerEvent 长按、设备尺寸切换并读回状态。截图输出到被忽略的 `demo/.artifacts/`。

覆盖并通过：

1. 页面完整加载 91 个 Sculta OBJ，无 fatal、无 console error；标题视角首屏渲染 **15 draw calls / 24,488 triangles**（SwiftShader 下统计），远低于移动端预算。
2. `#btnGallery` 真实点击打开验收；六个页签逐一真实点击切换成功。
3. 角色按钮：待机 / 搬货切换，Carry 时货箱可见。
4. 返回标题 → `#btnStart` 点击进入运行 → 事件卡出现且有两个选项。
5. 点击选项 A：疲劳/晕船/考核分按配置更新，事件关闭，结果 toast 出现。
6. 点击镜头两次到第三人称，按住 `▲` 指针事件使角色前进并保持在安全边界内；再切到截图模式确认 HUD 隐藏；再切回第一人称。
7. 走完整流程：餐食 A 真实切换到 `cabin` 视图，下一节拍恢复 `bridge`；港口节拍使用 `ship` 整船视图；完成结算页可见且日志卡为 1080×1920。
8. 日志卡 PNG `toBlob` 返回有效 >100KB 图片；点击「再跑一条船期」后回到满状态初始 run。
9. 横屏 `915×412` 下 `#app` 宽 480、底部按钮均可达、无横向溢出。

## 6. 尚未验证 / 留给下一轮

- 真机 iOS Safari / Android WebView / bilibilitoy / TapTap 实际运行与性能；当前只在桌面 Edge headless 软件 WebGL 中自动化验收。
- 用户提供的 bilibilitoy / TapTap 打包 CLI、账号/上传流程；用户说 demo 做完后给 CLI。
- 音频（BGM/点击/风暴环境音）与真机音频解锁；当前无音效，不影响流程验收。
- 后端/多人/匹配池/好友房/存档云同步/完整 15 分钟节奏与 74 张全量事件；不在 P0 Demo 范围。
- 斜屏、刘海屏真机安全区与低端 GPU 帧率；CSS 已用 `env(safe-area-inset-*)` 与 DPR 封顶 2，待真机补证。
- 截图是 390×844 CSS 像素的 Chromium 输出，非最终商店宣传物料；后续可在此基础上做真机高分辨率采集。
