# 《我的跑船躺平人生》项目交接文档

> 最后更新：2026-12-26（Asia/Shanghai，v1.18 美术略拟真 + 数值口径面板 + 实体碰撞与门窗互动 + 19 岗职责板；已全量回归、重打 v1.18.0 APK 并推送）  
> 当前版本：**P0 H5 Demo v1.18 · 《我的跑船躺平人生》**（`demo/package.json 1.18.0`；`release/wode-paochuan-tangping-rensheng-v1.18.0.apk` 离线 APK 同版本，v1.15.0 保留作历史）  
> 仓库：<https://github.com/42131-ship/paochuan-90-days>  
> 最新提交（已推送 `origin/main` 的基线）：交接文档与远程验收回填（以 `git log -1` 为准）→ `811ba5d`（feat: ship v1.15 cozy storybook art and offline Android APK）→ `aae6b02`（上一远程基线）；完整提交号与验证结果见 §10～§11  
> 本地工作目录：本轮开发库 `D:\C_Migration\Documents\Trae-CN\default\paochuan-90-days`（`C:\Users\Administrator\Documents\Trae-CN\default\paochuan-90-days` 是指向它的目录联接）；历史副本 `D:\Downloads\我的跑船躺平人生`；试玩地址：在 `demo/` 起 `python -m http.server 8765 --bind 127.0.0.1` 后开 <http://127.0.0.1:8765/>
> 离线 APK 下载：[release/wode-paochuan-tangping-rensheng-v1.18.0.apk](release/wode-paochuan-tangping-rensheng-v1.18.0.apk) · [GitHub 仓库文件页](https://github.com/42131-ship/paochuan-90-days/blob/main/release/wode-paochuan-tangping-rensheng-v1.18.0.apk) · [Raw 直链](https://github.com/42131-ship/paochuan-90-days/raw/main/release/wode-paochuan-tangping-rensheng-v1.18.0.apk)（3,092,418 B ≈ 2.95 MB，Android 7.0+ 横屏，零权限离线，versionCode 118 / versionName 1.18.0，v2+v3 签名；SHA-256 `5fe5c359ffe3ab0d018b410ba72fbd140d82a7d0361622545933652eaa3e156d`；v1.15.0 文件保留在 `release/` 供历史对照）  

## 接手第一步（GitHub 全新克隆，60 秒跑起来）

> 下一手最先拿到的是 GitHub 仓库，不是任何人的本机目录。以下按全新克隆写；当前 `main` 的 v1.15 提交链为本次交接文档提交（`git log -1`）→ `811ba5d8986c983c2496812d953cc3fd578e3283`（功能/APK/实拍）→ `aae6b02`（上一基线），全部已推送。主提交已用全新浅克隆实测：326 OBJ、85 张图、APK 同哈希，`game.test` 与 `rig.test` 55,542 均通过。

```powershell
git clone https://github.com/42131-ship/paochuan-90-days.git
cd paochuan-90-days\demo
python -m http.server 8765 --bind 127.0.0.1
# 浏览器 844×390 以上横屏打开 http://127.0.0.1:8765/ ，标题页左下应显示 P0 v1.15
```

另开终端在仓库根目录核对与跑自带测试（Node 22+，无需 npm install）：

```powershell
git log --oneline -5
node demo/tests/game.test.mjs
node demo/tests/rig.test.mjs
node demo/tests/actions-smoke.mjs   # 需 8765 在跑 + 本机 Edge；约数分钟
node demo/tests/browser-smoke.mjs   # 最后再跑，不要与 actions-smoke 并行
```

- **全新克隆里有什么**：`demo/` 全部可玩代码（`index.html` + `src/` + vendored Three.js + 326 件 OBJ）、`demo/tests/` 四项可跑测试、`docs/` 全部规格与实拍（`docs/assets/demo/` 85 个图像文件 = 84 JPG + 1 历史 PNG）、`android/`（离线 WebView 壳源码）与 `tools/build_android_apk.py`、`release/wode-paochuan-tangping-rensheng-v1.15.0.apk`（2.8 MB）、`.taptap/project.json`（TapTap 应用 1206272 绑定）、根 `README.md`、`AGENTS.md`。**没有** `.work/`（git 忽略的本地审计/截图驱动脚本、JDK 与演示 keystore 等，需要时按 §6.4 同类脚本自建；`v1.13+` 新增的 audit 在本地 `.work/`）与 `*.miora` 媒体元数据（非交付物）。`docs/HANDOFF.md` §7 中 `.work/*-audit` 的计数是本地实测证据，不是克隆后现成可跑的命令。
- **建议阅读顺序**：本块 → §0 v1.15 增量导读 → §1 一页摘要 → §3 设计红线 16 条（违反会被用户纠偏）→ §4 目录 → §5 数据契约 → §8 边界 → §9 下一步；需要背景再翻 `AGENTS.md`、`README.md`、`docs/DEMO_ACCEPTANCE.md`、`docs/GAME_MODES.md`。
- **当前版本一句话**：`P0 v1.15` 是纯 HTML/CSS/ES Modules + vendored Three.js（无构建、无外网请求）的手机横屏 H5 垂直切片——整体动森式暖绘本手办画风（暖粉彩哑光搪胶色板、无描边软明暗 + PMREM 环境光、团块云与色带海面、蜂蜜木地板与暖光室内、圆头大黑瞳双高光角色与圆角雨靴、奶油纸卡暖绘本 UI）；8 拍 / 8 项 3D 真实手势工位、第三人称固定左虚拟摇杆/右手拖动环顾/加速/惯性/脚步与镜头微晃、6 名 3D 值班核心与头顶名牌、全船 19 岗同画风 3D 立绘（角色图鉴按部门列队 10/7/2 人 + 岗位微动作 + 错层名牌，326 OBJ / 306,488 tris）、19 岗全船配员册（甲板 10 / 轮机 7 / 事务 2）、78 张确定性事件卡（67 张绑定岗位，播报 + 一键回梗，不是 A/B 选项）、¥150 上船准备、6 条船期种子、8 项成就与 4 项单项加练；WX-0412 裸基线数值零漂移（42/38/72 → 56/47/94、¥7,280）；同版本离线 Android APK v1.15.0 随仓库 `release/` 提供下载。
- **当前边界（诚实）**：单机确定性，无联机/服务器推送；v1.13 起 19 岗均有 3D 立绘（6 名值班核心在八拍主场景实时出现；其余 13 岗在角色图鉴部门列队与配员页入口展示，未进入实时作息/无专属交互动作）；联机/无限模式只有 `docs/GAME_MODES.md` 规格、按钮禁用；生存压力只做软失败，不死亡不删档；Android APK 是离线 WebView 壳（无网络/无内购/无更新），**未在真机或模拟器安装实测**（本机 Android SDK 无 emulator/system image，仅做 badging/整包/资源清点/签名校验）；TapTap 线上 H5 主包（968375）与商店图仍是 v1.14 画面。
- **下一步首选**：① APK 真机验收（把 `release/wode-paochuan-tangping-rensheng-v1.15.0.apk` 装到 Android 7.0+ 手机横屏实测 WebGL/音效/触控/返回键/断点续玩；本机未实测）；② TapTap 同步 v1.15（重新上传 v1.15 H5 包替换 968375、重拍商店截图/banner/宣传图；之后需用户明确授权 privacy/AI/适龄独立提审、整版提审与发布）；③ 事件池向 100+ 扩并给各船期种子加权专属人物事件；④ 让 13 岗以「非值班补充/靠港/用餐」等低冲突方式进入实时主场景并补专属微动作（需同步测试与热区）；⑤ 联机/云存档与 10 人列队 draw call 优化。
- **交付卫生**：接手前 `git status` 应为 clean 且 `main` 与 `origin/main` 同点；若显示 ahead 再 `git push origin main`。本机 `D:\Downloads\我的跑船躺平人生` 只是同一仓库的历史工作副本，不是唯一来源。

## 0. v1.18 增量导读（最新，覆盖下文 v1.17 及更早旧值）

- **用户指令**：「继续渲染和检查现有所有建模资产和模型人物，现在还是太低龄像是早教动画一样，略微拟真一点，把数值同步成会影响什么和不会影响什么，还有检查实体碰撞和门窗互动以及还有很多职责岗位未补充的，本轮做不完的写到交接文档然后全量回归提交到GitHub仓库同步最新APK」。
- **① 美术略拟真 + 全资产检查**：
  - `tools/build_sculta_assets.py` 的 CHAR 重建（`--only char_head_ char_cap char_neck char_collar char_torso_detail char_bib`）：头半径 0.41→0.345（头身比约 2.4→2.7 头）、下颌/颧骨转折、耳廓、鼻梁鼻尖、细颈 0.108；杏仁眼白 + 深褐虹膜 + 小双高光 + 上眼睑/弧形眉/小微笑、淡腮红；侧分四束软刘海 + 贴脸鬓角；帽筒 0.298/软顶 0.308/短帽檐；工装加双肩背带、反光腰带、胸袋、拉链门襟与翻领；全部 `solid_check_passed=true`；`RIG`/`LIMITS` 零改动、`rig.test` 仍 55,542。
  - `demo/src/materials.js` 色板整体去饱和压暗（奶油墙/蜂蜜木/青绿/珊瑚/橙/皮色等约 30 个色道），`demo/src/stage.js` 曝光 1.12→1.02、hemi 2.0→1.35、sun 2.6→2.15、fill 1.0→0.55、roomLamp 16→11；不是换写实贴图，只是让低多边形手办更自然不塑料。
  - 全资产校验：**332 OBJ / 318,670 三角面 / 12,424,210 B**；332/332 闭合流形（逐边计数=2）、332/332 材质 key 命中 `PALETTE`；分组：character 37 / ship 19 / engine 13 / bridge 15 / corridor 17 / cabin 24 / work3d 156 / port 51。画廊 ship/engine/bridge/corridor/cabin/character/core+deck/engine/catering 视图与 844×390 物资盘点页重新截图复检，无 console error（`.work/shots/gal-v118-*.png`、`char-close-v118.png`、`prep-v2-basic.png`）。
- **② 数值同步（会影响什么 / 不会影响什么）**：
  - `demo/src/game.js` 新增 `STAT_RULES`（疲劳/晕船/心理：初始值、警告阈值、结算临界、`affects` / `notAffects` / `relief`）与纯函数 `statWarnings()` / `statCriticalReason()`；`GameSession.warnings` 与 `_pressureReason()` 改为读同一份规则，`game.test` 交叉校验 60/80/85、55/80/90、≤40/≤20/≤8 以及提前下船触发。
  - UI：HUD `#btnStatGuide`（ⓘ 数值影响）与三枚状态胶囊可点击，打开 `#statGuide` 三卡面板（当前值/初始值、警告阈值、结算临界、✅会影响 / 🚫不会影响 / 缓解措施）+ 脚注（考核分 assessment ≥1 通过、每分奖金 +¥180、基础 ¥7,280；节目效果 ≥12 解锁梗王；被动只结算后生效；隐藏值不在 HUD 展示）。
  - 口径摘要：三项状态只影响 HUD 警告、任务结算后的提前下船（软重来）、事件卡筛选（≥60 疲劳向 / ≥55 晕船向 / ≤40-45 心理向）、结算峰值与成就「没破防」；**不影响** 8 项动作手势判定/质量评级、考核分与工资、节目效果、物资预算/负重，也不会即时死亡。
- **③ 实体碰撞与门窗互动**：
  - 新增纯模块 `demo/src/nav.js`：`ROOM_NAV`（cabin/corridor/bridge 的可行走区域、家具 AABB：床/书桌/圆凳、驾驶台操纵台、门窗热点与半径）、`PLAYER_RADIUS=0.18`、`NPC_RADIUS=0.34`、`fpBasis/localPoint/navBlocked/nearestHotspot/moveWithCollision`、`PEEK_TEXT`、`DOOR_TEXT`。
  - `main.js`：第一人称移动改为按轴分离的滑动碰撞（家具/墙/仪表台/现场可见 NPC 阻挡，斜向可沿边滑行）；宿舍开场也可在房间内走动、环视、走到门边或窗前；切换房间时回到入口偏移 0。`Stage` 新增 `firstPersonLocalPoint()` 并将 `fpPose` 上限放宽到舱室尺度（x ±3.2 / fwd -3.6..4.4）。
  - HUD 新增 `#btnInteract`（[E]/点按，仅在热点半径内出现）与 `#peekCaption`（窗外说明 5 秒自动收起）：宿舍门 `cabinDoor` → `leaveCabin()` 推门去驾驶台；宿舍舷窗 `cabinWindow`、走廊舷窗 `corridorPorthole`、驾驶台前窗 `bridgeWindow` → 窗外文案；驾驶台后门、走廊左/右门 → 现场提示文案（不切场景）。
  - `demo/tests/nav.test.mjs` 新增（67 断言）：包含各房间出生点合法、家具/仪表台/NPC 阻挡、仪表台前停步、沿障碍滑动、BFS 可达性（每个热点都从出生点无穿模走到）、出生点即出现宿舍门提示等；`browser-smoke` 增加 4 条实机输入验证（宿舍门提示、触摸前进被操纵台挡停并出现前窗提示、点击看窗外说明、旋转后控制仍可交互）。
- **④ 岗位职责补全**：职责板数据源从 6 个核心角色改为 `roster.js` 的 `ROSTER` 全 **19 岗**（甲板 10 / 轮机 7 / 事务 2），新增 `#roleBoardTabs`（全部 19 / 甲板部 10 / 轮机部 7 / 事务部 2）与 `#roleBoardCount`；每张卡展示职级、英文名、证书、配员、上级、职责（≥2 条）与权限边界，核心岗标「值班核心」；`renderRoleBoard/setRoleBoardDept` 导出；`actions-smoke` 断言更新为 19 卡 + 页签 19→7→2→19。
- **⑤ 全量回归**：`node demo/tests/game.test.mjs` 通过；`node demo/tests/nav.test.mjs` **67**；`node demo/tests/rig.test.mjs` **55,542**；`node demo/tests/actions-smoke.mjs` **49/49**（`.work/actions-v118.log`）；`node demo/tests/browser-smoke.mjs` **49/49**（`.work/browser-v118b.log`，首轮因新增触点释放与旧 `touchCancel` 冲突中断，调整顺序后全过）。
- **⑥ APK 与推送**：JDK17 使用 `.work/jdk/jdk17.0.21_1`（Amazon Corretto 17.0.21.1，`.work/` 不入库）；`tools/build_android_apk.py` 产出 `release/wode-paochuan-tangping-rensheng-v1.18.0.apk`（3,092,418 B，versionCode 118 / versionName 1.18.0，package `cn.starxin.paochuantangping`，v2+v3 签名，校验含 332 OBJ / `nav.js` / `statGuide` / `roleBoardTabs` / `btnInteract`）。当前提交与推送见文末/`git log -1`（`origin/main` 同步）。
- **本轮未完成 / 明确边界（下一手继续）**：
  1. **真机未复测**：测试期间 `adb devices` 为空（设备 `EITSAEUCC6KN6PXS` 断开），v1.16~v1.18 的新画面与新 APK 均未装真机；待在 adb 恢复后 `adb install -r release/wode-paochuan-tangping-rensheng-v1.18.0.apk` 并验证宿舍→驾驶台、碰撞/门窗、数值面板、19 岗板、瞭望与性能。
  2. **门只做到“提示/宿舍推门”**：驾驶台后门、走廊左右门仅有现场提示文案，不切场景、无门扇开合动画；走廊↔驾驶台↔宿舍仍按班次/入口切换，不是全船连续空间；驾驶台前窗在前操纵台处远眺（交互半径 2.15m），不是走过去趴窗。
  3. **碰撞为 2D 近似**：圆（玩家 0.18m）对 AABB/圆，无高度、多层甲板、楼梯、斜坡与物理推挤；家具不可翻找/移动；NPC 只挡当前可见者（0.34m 半径），无避让寻路；离泊侧翼 `ship` 仍为小范围固定位（±0.16/±0.10）。
  4. **美术仍非写实资产**：仍是 Sculta 纯几何 + 单色 PBR 材质，无贴图/法线/软蒙皮/骨骼动画；本轮只做了头脸、比例、工装细节、色板与灯光的「略拟真」，船体/港区/机舱/集装箱等旧资产未逐件重雕；人物仍无嘴部开合、眼神跟随、手指动作。
  5. **岗位玩法未全覆盖**：19 岗已有职责卡/配员册/图鉴立绘/事件卡，但只有实习水手可玩的 8 个工位（绑扎、舵机、交接章、泡面、分离器、洗脸、刷漆、鸣笛）在甲板/走廊/驾驶台/宿舍；机舱无可进入第一人称房间，ETO/木工/焊工/三副/三管/大厨/大台/值班机工/实习机工等没有专属 3D 工位与操作玩法。
  6. **数值规则边界**：三项状态不影响动作质量/工资/考核是刻意保持裸装基线（`42/38/72 → 56/47/94、¥7,280`），如后续要加“状态影响表现”需同时改 `STAT_RULES` 与断言；隐藏值 hull/temp/alert/rating 仍不在 HUD 展开；事件筛选只在现有 10 张带阈值事件卡上生效。
  7. **性能/测试环境**：无真机帧率与触控延迟数据；SwiftShader 无头回归较慢（`actions-smoke` 约 10 分钟、`browser-smoke` 约 4 分钟），真机 GPU 预计显著更快但未量测；未重拍 docs/assets/demo 的 JPG 实拍集（新截图在 `.work/shots/`）。
- **下一手建议顺序**：A. 真机安装 v1.18.0 验收 + 帧率/触控实测；B. 门窗场景连通（门扇动画/走廊↔驾驶台/宿舍门开合）；C. 机舱第一人称房间 + 1~2 个轮机岗工位（老轨/值班机工）补全；D. 角色细分动作（口型/眼神/手势）与旧资产逐件拟真；E. 状态影响动作表现（若产品确认，需同步 `STAT_RULES` 与全部基线测试）。

## 0. v1.17 增量导读（最新，覆盖下文 v1.16 及更早旧值）

- **用户指令**：「玩法也得迭代，一切都是建立在第一人称视角操作任何操作，而不是像现在宛若 galgame 一样的互动！！」→ v1.17 全面改为第一人称操作范式。
- **只保留第一人称**：`CAMERA_MODES` 仅 `first`；移除 third/fixed/photo 分支与 `#hud.photo` 使用；`#btnCamera`/菜单按钮改为「第一人称视角归中」（清 `state.look`）。
- **主场景第一人称可动**：`Stage` 新增 `fpView/fpPose/setFirstPersonPose`；`applyScene` 对 `bridge/cabin/corridor/ship/cabin-first` 全部传 `{firstPerson:true}`，玩家用 `#btnForward` 摇杆/`WASD` 在当前舱室走动（`state.player.x/y` = 横向/前向米偏移，按房间限位），用 `#lookPad`/右手拖动环视（yaw ±0.62 / pitch -0.22..0.26），行走带步伐晃动、脚步声与轻震动。第一人称不再显示玩家 3D 替身/名牌。
- **离泊场景**：`VIEWS.ship` 改为驾驶台右舷侧翼世界坐标眼高 `[15.8,27.4,46.2]` 望向船首/港区（第一人称）；图鉴「整船」页在 `Stage.setView` 无 `firstPerson` 时仍用原远景沙盘并保留环绕。
- **八工位全屏 POV**：`Work3DStation` 相机改为眼高贴脸 POV（绑扎/舵机/分离器/保养/交接/泡面/盥洗/汽笛），`#workstation` 去掉奶油卡片与右侧 232px 解说面板——3D 画布 `object-fit:cover` 铺满全屏，新增中心准星 `.ws-reticle`、左上任务胶囊、底部窄动作条（进度+一句提示+38px 收工按钮）；长职责/步骤/coach 文本仍在 DOM 但 `clip-path` 视觉隐藏；`toLogical` 与 `updateWorkCrewLabels`、测试 `map`/`mapPoint` 全部按 cover 裁切逆映射；八工位旁站 NPC 全部移到两侧并面向设备（背对玩家）。
- **测试**：`game.test` 通过、`rig.test` 55,542、`actions-smoke` **47/47**（`.work/actions-v117.log`）、`browser-smoke` **46/46**（`.work/browser-v117b.log`，含环视/摇杆移动/视角归中/全屏 POV 断言）；`.work/fp-check.mjs` 844×390 真实触摸绑扎 100% 通过；截图 `.work/shots/pov-01..08-*.png`、`fp-cabin-844.png`、`fp-lash-844.png`、`lookout-complete.png`。
- **边界/未做**：`release/` APK 仍是 v1.15.0（本机无 JDK17，未重打）；实机未连；4 个工位场景外的跨房间走廊仍按班次切换，不连续走全船；部分房间为固定站位 + 小范围移动（眼高机器人机位），非完整物理碰撞；仍保留 HUD 警报卡作为无线电指令入口（点击后进入全屏第一人称操作）。

## 0. v1.16 增量导读（最新，覆盖下文 v1.15 及更早旧值）

- **用户反馈与目标**：①参考《鳌太线》菜单/行前采购做「上船前物资盘点」但不照抄风格；②角色太像“唐氏儿”，要动森式 Q 版可爱；③操作台不是实时、瞭望没有第一人称 3D 动作；④进游戏应该第一人称在船员休息室（自己的房间），不是几个 NPC 盯着。
- **物资盘点（`#prepare` / `events.js`）**：暖绘本版双栏——左 3D 人物预览（`prepPreviewCanvas`，`CharacterRig` + `OUTFIT_PRESETS` 杏橙/莓果/薄荷/晴空四套换色、拖动/↺↻转视角、预算余额/负重 3.50kg 双仪表、6 条船期种子）；右分类页签 全部/补给/装备/应急 + 2 列物资卡（12 件，含 ¥、重量、效果、+/− 计数）+ 分页（每页 6）+ `一键基础物资`（姜茶 35+晕船贴 30+耳塞 30+雨衣 35+手套 20=¥150）+ 清空 + 确认出发。新增 `raincoat/work_gloves/instant_noodles/hot_water_bottle/sea_band`；被动修正只在完成动作后结算（raincoat 绑扎/保养晕船 -2、gloves 绑扎/保养/排污疲劳 -2、sea_band 每次结算晕船 -1），裸装基线与 `game.test` 基线不变。
- **角色重雕（`tools/build_sculta_assets.py:CHAR`）**：`char_head_skin/hair/eye_white/eye_ink/eye_glint/blush/cap/cap_band` 经 Sculta 重建：眼距 ±0.115、眼白收窄、竖椭圆大黑瞳 + 双高光、小圆鼻头、三束软刘海 + 鬓角、圆点软眉 + 小微笑、小腮红、圆顶帽略收；`RIG`/`LIMITS`/靴底/躯干半宽不变，`rig.test` 55,542。
- **第一人称宿舍开局**：`startRun` 新局 `state.cabinIntro=true` → `Stage` 新视角 `cabin-first`（宿舍内眼高 1.55m、轻微呼吸/船摇、无 NPC/无名牌、`beatElapsed` 暂停）；HUD `#cabinIntro` 卡片 + `#btnLeaveCabin`（注意：卡片禁止 transform 入场动画，Chromium 触摸命中会用旧坐标导致点空）；点按后 `leaveCabin()` 进入 `bridge` 并开始计时/警报。`resumeRun` 读档不播宿舍开场；练习任务跳过。两类 smoke 测试补了“新局宿舍 + 推门”断言。
- **NPC 不盯镜头**：`CREW_SLOTS` 驾驶台/走廊 yaw 改为面向仪表/海窗/侧前方（如老轨 1.18、大副 0.28、船长 -0.42、老周 0.38、阿岚 -0.32），头顶名牌/存在规则不变。
- **实时驾驶台**：`Stage` 在右控制台挂 `bridge-live-radar`（PlaneGeometry + 512×256 CanvasTexture，9fps 重绘）：雷达扫描扇面/回波点/本船标记 + 航向/航速/水深/横摇实时读数；4 只仪表指针在目标值上叠加海况连续摆动；`updatePlay` 传入 `seaLabel`。
- **第一人称 3D 瞭望（`demo/src/lookout.js`）**：HUD `#btnLookout`（🔭）打开全屏 `#lookout`：独立 Three 场景（风暴天空/海面/雨线/前景栏杆），拖动 ±0.70/±0.24 环视，准星 ±0.16 NDC 锁定左舷红色浮标 / 右前方拖轮 / 防波堤黄色灯标，逐个「报告目标」，3/3 显示“瞭望完成”；打开时暂停值班计时，关闭/ESC 回驾驶台。新增 6 件 Sculta 资产 `work_lookout_buoy/buoy_lamp/tug/tug_light/beacon/rail`（全部 inspect 闭合）。
- **HUD 广播条**：缩窄为 `right:calc(230px+safe)` / `width:min(29vw,240px)`，避让 5 个右上按钮（🔭📋🔊🎥☰）。
- **资产规模**：**332 OBJ / 315,900 三角面 / 12,300,457 B（约 12.0 MB）**：character 37 / ship 19 / engine 13 / bridge 15 / corridor 17 / cabin 24 / work3d **156** / port 51。
- **自检**：`node demo/tests/game.test.mjs` 通过；`rig.test` **55,542**；`actions-smoke` **47/47**；`browser-smoke` **46/46**（含新增宿舍两断言）；`.work/shot-flow.mjs` 走通 物资盘点/宿舍/实时驾驶台/瞭望 3 目标并保存 `.work/shots/*.png`，无 console error。**未重打 APK**（本机无 JDK17，`.work/jdk` 不在仓库）；`release/` 仍是 v1.15.0。
- **调研/参考**：本轮 UI 版式按用户提供的《鳌太线》菜单与行前采购截图做结构参考（左侧人物预览/余额/负重、右侧分类+2 列物品卡+数量步进+分页+一键基础物资+确认出发），配色/圆角/字体全部沿用本项目暖绘本风；角色比例参照用户「动物森友会」可爱向反馈，以收窄眼距/大黑瞳双高光/软刘海/小鼻头修正。未引入任何开源代码或外链资源。

## 0. v1.15 增量导读（最新，覆盖下文 v1.14 及更早旧值）

- **当前版本 v1.15（2026-12-25）**：用户指令「整体画风风格迭代成动物之森那种，既然已经是 Q 版就朝着 Q 版去，且年龄划分别太低龄；玩法基调其他都别变，只变画风和美术风格」。本轮**只改画风与美术**：八拍规则、8 项 3D 动作、职责链、`CREW_SCHEDULE` 40 条、`ROLES` 六键、数值基线、`RIG`/`LIMITS`/角色包络全部零改动；TapTap 适龄保持 **12+**（全年龄但不低幼）；`docs/ART_DIRECTION.md` 重写为「动森式 · 暖绘本手办风（Cozy Vinyl Storybook）」，How to Fish × Mayday 降为结构与工位感来源。
- **色板与材质（`demo/src/materials.js`、`demo/src/assets.js`）**：35 个既有 key 全部换代（杏橙船壳 `#F58C52`、香草奶油 `#FFF3DA`、西瓜珊瑚 `#F8715C`、黄油 `#FFD46B`、天空蓝 `#57A5D3`、青苹果 `#3DBBB0`、薄荷 `#9DE5D1`、蓝莓石板 `#3E5B71`、海盐灰青 `#7FA7A8`、蜂蜜木 `#D69A63` 等），新增 `floor_wood/wall_sage/wall_butter/cocoa/leaf_green`；新增 `MODEL_PALETTE_OVERRIDES` 逐模型改色并在 `loadAssetLibrary` 套用：驾驶台/走廊/8 个工位地板/木甲板/码头 → 蜂蜜木，餐区墙 → 黄油、盥洗区 → 鼠尾草、交班墙 → 黄油，餐垫/港区陆地 → 叶绿，集装箱门杆/系缆桩 → 蓝莓；全库哑光搪胶/缎面漆（metalness ≤0.06，黄铜 ≤0.12，roughness 0.4–0.86，灯具/窗/表盘/指针微自发光）。
- **环境与光影（`demo/src/environment.js`、`stage.js`、`work3d.js`）**：三套心情换新——`sunny` 奶油蓝白日、`warm` 金色黄昏、`storm` 靛紫绘本风暴夜（不再近黑）；天空量化为圆润团块云 + 缓慢漂移；海面改 4 段色带 + 奶油白浪尖；雨 360 条更细更亮；`stage.js` 切 `NeutralToneMapping`（曝光 1.12）并加程序化 64×32 渐变 PMREM 环境光（`scene.environment`，真机 GPU 启用；**SwiftShader/llvmpipe 等软件光栅自动跳过 `softGL`**，避免逐像素 IBL 拖慢帧率导致手感测试超时）；暖主光 + 薄荷补光 + 抬亮半球光，三视角灯组重配；`work3d.js` 同步 Neutral（曝光 1.14）+ 灯组 + PMREM（同样 `softGL` 跳过），分离器屏/盥洗镜/汽笛天空与海/钢底板 CanvasTexture 换暖色。
- **角色与 19 岗（`tools/build_sculta_assets.py:CHAR`、`demo/src/crew.js`）**：经 Sculta Rattle 重建 `char_*`/`npc_*`（Sculta 仍是唯一建模来源）——头 0.39→0.41 + 圆腮帮 + 小圆鼻头，大黑瞳 0.056→0.078（白巩膜收窄）、双高光、圆球软眉、腮红加大、臂/腿更圆胖、圆角雨靴（**靴底 z=-0.19、脚尖采样包络、躯干 0.29×0.99、手半径 0.115 全部不变**，`rig.test` 55,542 无需放宽）、`npc_safety_helmet/chef_toque/captain_braid/welding_mask` 等按新头围 +0.02；全库 **326 OBJ / 306,488 tris / 11,904,275 B ≈ 11.35 MiB**（比 v1.14 +1,266 tris）。`crew.js` 19 岗配色换珊瑚/杏橙/黄油/薄荷/天蓝/葡萄紫 + 暖可可短靴，安全帽改哑光（roughness 0.5）。
- **UI（`demo/styles.css`、`index.html`、`main.js`）**：349 处 hex 与全部深青玻璃 rgba 映射为暖绘本色板（奶油纸卡、杏橙主按钮、蜜桃青、蓝莓墨字、暖棕软阴影），加载页晨光渐变、标题遮罩更软、图鉴遮罩更透、`main.js` 日志卡画布色同步、`theme-color=#24505f`；布局/字号/触控热区尺寸零改动（`browser-smoke` 44/44 证明）；`TITLE_VERSION='P0 v1.15'`、`demo/package.json 1.15.0`。
- **离线 Android APK（新增 `android/`、`tools/build_android_apk.py`、`release/`）**：
  - 下载：`release/wode-paochuan-tangping-rensheng-v1.15.0.apk`（约 2.8 MB）→ <https://github.com/42131-ship/paochuan-90-days/raw/main/release/wode-paochuan-tangping-rensheng-v1.15.0.apk>；GitHub 页面：<https://github.com/42131-ship/paochuan-90-days/tree/main/release>。
  - 规格：包名 `cn.starxin.paochuantangping`，应用名「我的跑船躺平人生」，versionName `1.15.0` / versionCode `115`，minSdk 24（Android 7.0）/ targetSdk 34，`sensorLandscape` 横屏全屏，**零权限**（无 INTERNET，完全离线），内置干净 H5 包（`assets/www` 345 文件，含 326 件 Sculta OBJ）。
  - 实现：`android/java/cn/starxin/paochuantangping/MainActivity.java` 用 `WebViewClient.shouldInterceptRequest` 把 `https://appassets.local/*` 映射到 `assets/www/*`（虚拟同源，ES Modules / fetch / localStorage 与本地 http 等价；避免 `file://` 下模块与 fetch 被 CORS 拦截），并开启 JS/DOM Storage/`mediaPlaybackRequiresUserGesture=false`/`LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES`。
  - 重打包：`python tools/build_android_apk.py`（需要 Android SDK build-tools + platforms/android-34、JDK 17 通过 `JAVA_HOME` 或 `.work/jdk`、Python Pillow 重生成各密度图标、`keytool` 自动生成演示 keystore 到 `.work/apk/paochuan-demo.keystore`，不入库；脚本用 aapt2+javac+d8+zipfile 追加 classes.dex+zipalign+apksigner，无 Gradle）。本机 JDK 是临时下载到 `.work/jdk` 的 Amazon Corretto 17，未入库。
  - 诚实边界：本机 Android SDK 无 emulator/system image，**APK 未做真机安装实测**；已做 `aapt2 dump badging`（包名/版本/标签/启动 Activity 正确）、整包 zip 校验、`assets/www` 文件与 326 OBJ 清点、`classes.dex` 与 `apksigner verify`（v2+v3 通过）。
- **自检证据（v1.15）**：`node demo/tests/game.test.mjs` 通过；`node demo/tests/rig.test.mjs` **55,542**；`.work/v113-audit.mjs` **17/17**；`.work/v114-audit.mjs` **14/14**（注意：脚本内版本断言已同步改为 `P0 v1.15`）；`actions-smoke` **46/46**；`browser-smoke` **44/44**；实拍新增 `docs/assets/demo/p0-v115-title / bridge / lashing / third / roster-deck / roster-catering / ship / phone-bridge / phone-workstation / phone-roster-deck.jpg`（10 张，`docs/assets/demo` 共 85 个图像文件 = 84 JPG + 1 PNG）。截图与回归都在本地 HTTP 服务下执行；本地测试用 `Start-Job` 在内层命令起 server 防止工具清理后台进程。
- **与 TapTap 的关系**：已绑定的 TapTap 应用 1206272 主包体仍为 v1.14 画面（`.work/h5-dist` 上传的 h5VersionId 968375）；若要让 TapTap 商店同步新画风，需要重新上传 v1.15 H5 包、重拍商店截图并更新 banner/宣传图（本轮未操作，待用户决定）。

### v1.14 增量导读（历史，覆盖下文 v1.13 及更早旧值）

- 当前版本 **v1.14（2026-12-25）**：按对标《鳌太线模拟器》暴露的「手感 + 操作摇杆」短板，按投入产出排序补齐第三人称操作底座与手感层（不改八拍规则、八项动作、职责链、`CREW_SCHEDULE`、`ROLES`、资产——仍 326 OBJ / 305,222 tris）。
- **输入底座（`index.html` / `demo/src/main.js`）**：左下固定虚拟摇杆 `#joystick`（knob 复用 `#btnForward` 58×58，`JOY_RADIUS=36`、`JOY_DEAD=0.14`、死区外重映射 0..1 模拟量、松手回弹）；`#lookPad` 透明层右手拖动环顾（yaw ±0.62 / pitch -0.22..0.26）；`#btnSprint` 按住加速（或 Shift）；键盘 WASD/方向键 + Shift；每个指针按 `pointerId` 独立跟踪（摇杆/环顾/加速/按钮互不抢占）；旧 `#btnBack` 删除；`releaseAllInputs()` 统一回弹并释放捕获（转屏/切后台/开菜单/切镜头/暂停）。自由行走不再被 `taskActive` 禁用（警报待处理时也能走，仍需进工位亲手完成）。
- **手感（`main.js` + `stage.js`）**：速度向量 + 指数加减速（输入 9.5/s、松手 12.5/s，松手短暂滑行）、转向 14 rad/s 阻尼、模拟量调速（轻推 0.29 档 ≈0.27 速 → 推满 ≈1.0 速 → 按住加速 1.56~1.72 速）、横向 ±0.55 / 前后 -0.12..0.82 限位；`Stage.setCharacterY(y,yaw,x)` + `setLookOffset` + `updateCamera` 环绕/俯仰平滑与驾驶台内限位 + 行走镜头微晃（`camBob/camPhase`）；`audioscape.js` 新增 `step` 合成脚步声（110ms 节流，冲刺 pitch +6）+ `navigator.vibrate`（走 5ms / 冲刺 10ms）。
- **低成本表现项**：加载页 6 条「航海手记」轮播（`LOADING_NOTES`，1.9s；对标 8 条山中手记）；标题 chip `P0 v1.14 · 虚构航次 · 请勿模仿`（`refreshRunCount` 保留声明）、`howto` 新增安全/免责提示并更新操作说明。
- **验证**：`game.test`、`rig.test` 55,542、`.work/v114-audit.mjs` **14/14**（死区/模拟量/回弹/惯性/横移后退/加速/双指摇杆+环顾/角度限位/键盘 WASD+Shift/脚步音效与触感/转屏与暂停释放/加载手记与声明/无 console error）、`actions-smoke` 46/46、`browser-smoke` 44/44；实拍 `p0-v114-third-controls.jpg`，`docs/assets/demo/` 共 **75 个图像文件**（74 JPG + 1 PNG）。
- **调研**：`docs/RESEARCH_LOG.md` 第十七轮（paprika3d 触屏摇杆/环顾指南 `pointerId` 分指跟踪；Terresquall Virtual Joystick Pack 死区/半径/模拟量重映射；Microsoft GDK 触控布局指南固定左摇杆用于走/跑调速；对标实测左手摇杆/右手环顾/WASD+Shift）。
- **TapTap（2026-12-25）**：`taptap-cli@2026.12.25` 已全局安装（`C:\Users\Administrator\AppData\Roaming\npm`）并登录有效（developer_id 489018 / starxin的工作室）。已在账号下创建新应用并绑定当前项目：**《我的跑船躺平人生》 app_id 1206272**，category `simulation`，package_type `h5`，`is_level=false`，`package_type_saved=true`，`miniapp_id=tapmcxysyu1fp8dju6`，草稿版本 `V-20261225`（draft / unpublished）；`.taptap/project.json` 已写入并 `--refresh` 实测 `live_status=completed`、`stale=false`。后台入口 <https://developer.taptap.cn/v3/489018/app/1206272/store/update>。**游戏与仓库文案已统一更名为《我的跑船躺平人生》**（标题/加载页/日志卡/下载文件名/包名/文档；技术 slug 与 `paochuan90` 存档键保持不变）。
- **TapTap 上架进度（2026-12-25 下午，接上条）**：
  - **H5 包体盘点与上传**：`.work/h5-dist` 只含 `demo/{index.html,styles.css,src,assets,vendor}`（345 文件 / 12.6 MB / 13,214,443 B；剔除 `.work-store`、`.artifacts`、`tests/`、`README`、`package.json`；由 `.work/build_h5_dist.py` 生成）。`materials +inspect demo` 会因 `.artifacts`（459.7 MB）与 351 文件不可直接上传，必须走干净目录。`upload-h5-package .work/h5-dist --screen-orientation 0 --dev-id 489018 --app-id 1206272 --yes` 预检 `violations=[] warnings=[] entrypoint=h5-dist/index.html`，回执 **artifactId 423327 / h5VersionId 968375 / h5PackageId 371923 / zip 2,811,627 B / screenOrientation 0**；`app select-package`（expected `{"kind":"none"}` → package `{id:"968375",type:"h5"}` slot main，幂等键 `pc90-bind-h5-20261225-1`）已绑定，`list-packages` 回读 `current_bindings=[{package_id:"968375",revision:1578878,slot:"main"}]`、`package_slots.main.expected={"h5_version_id":"968375","kind":"h5"}`。
  - **商店资料（`app save-changes` 9 项一次保存，`updated_fields` 9 / `stale=[]`）**：`icon` 1024×1024 PNG（驾驶台船长+舵轮实拍 1080×1080 干净截图，assetId 1707480；禁止自行切圆角，未切）；`screenshots` 6 张 1920×1080 实拍（标题 / 驾驶台警报 / 3D 绑扎工位 / 第三人称摇杆 / 甲板 10 人 3D 列队 / 整船港区；assetId 1707485/1707487/1707488/1707490/1707491/1707493）；`banner_4` 1920×1080 JPG 307 KB（洁净整船渲染+标题/卖点条，assetId 1707482，min 1920×1080 / ≤4 MB 已满足）；`square_promo_image` 1440×1440 JPG（assetId 1707484）；`description`（游戏简介：8 项亲手活 / 19 岗配员与 3D 立绘 / 手机横屏摇杆 / 78 张梗事件卡 / P0 垂直切片说明 / 虚构声明）；`promotion_material_type=BANNER_4`；`promotion_text`「8 项船上活，全部亲手干」；`developer_message`；`author_name`「starxin的工作室」。保存后 `app analyze-status`：**blockers=[]、suggestions=[]**，仅剩两条 qualification 提示（已保存待提交审核）；素材生成脚本 `.work/capture_store_shots.mjs`、`.work/make_store_art.py`，上传脚本 `.work/tt_upload_assets.py`，写入脚本 `.work/build_store_changes.py`（均在 gitignored `.work/`）。
  - **资质（用户确认：未接入生成式 AI / 无联网·无内购·无 IP·预约 / 不处理个人信息 / 适龄 12）**：`qualification save-draft`（幂等键 `pc90-qual-ai-20261225-1`）一次保存游戏情况 `app_features={is_internet_required:false,has_in_app_purchase:false,has_ai_content:false,has_ip_authorization:false,release_intent:"pre_registration"}`（`package_types:["h5"]` 原样保留）+ AI 接入声明 `aigc_qualification={provide_aigc_service:false,package_types:[],proof_files:[]}`；读回 `ai-declaration` status `uploaded` / `has_saved_material=true` / `submit_blockers=[]`、`material_summary.provide_aigc_service=false`、`unknown_facts=[]`。`qualification save-age-grade-qualification` 保存 **12**（`material_summary.age_grade=12`、status `uploaded`、`submit_blockers=[]`）。`qualification save-mini-app-no-processing-draft`（`confirm_no_processing=true`，幂等键 `pc90-privacy-noprocessing-20261225-1`）保存独立隐私声明草稿：`audit_id=45259`、`no_processing=true`、`review_state=draft`、`submit_blockers=[]`、`effective_state=not_set`（线上尚未生效，好友/昵称头像/相册/剪切板等能力可能受限）。读回 `get-assessment`：`release_intent=pre_registration` 下 `game-license` / `icp-filing` / `privacy-compliance` / `anti-addiction` / `software-copyright` / `authorization-letters` / `security-assessment` 均为 `requirement=not_applicable`，`ai-declaration` 与 `age_grade` 已保存待审，`submission_eligibility=eligible`、`+readiness` `review.mode=no_known_qualification_risk`、`qualifications.overall=ready`。
  - **尚未执行（均需用户明确授权后再做）**：`qualification submit-privacy-review`（high-risk-write）、AI 声明/适龄独立提审（`qualification submit --qualification-type ai-declaration|age_grade`）、整版提审（`app submit-review` 前先 `prepare-review-snapshot`/`precheck-app-review`）、发布与 `miniapp_ad_enabled` 开关（readiness 当前只给 `false`）、真机验收。若把 `release_intent` 改为 `testing`/`launch`，原先 `not_applicable` 的资质会重新变为必办，需再刷新评估补办。

## 0. v1.13 增量导读（历史，规则未变）

- 当前版本 **v1.13（2026-12-25）**：按用户确认与 §9 第一优先级，为 **13 个非核心岗**（二副/三副/木工/舵工/焊工/大管/二管/三管/电机员 ETO/值班机工/实习机工/大厨/大台）补齐同画风 **Sculta 3D 立绘**、角色图鉴**部门列队站位**与**岗位微动作**。**不改** `ROLES` 六键、`CREW_ROLE_IDS` 五名值班核心、`CREW_SCHEDULE` 40 条、`CREW_SLOTS` 与八拍主场景 NPC 名单；裸 WX-0412 基线（42/38/72 → 56/47/94、¥7,280、auto meme 8、steady 三成就）零漂移。
- **资产**：`tools/build_sculta_assets.py:NPC` 新增 7 件岗位装备（`sculta_compose` + `sculta_inspect` 全部闭合）：`npc_chef_toque`（大厨高筒帽）、`npc_apron`（围裙，大厨/大台/木工/焊工运行时换色）、`npc_welding_mask` + `npc_welding_lens`（焊工面罩+薄荷镜片）、`npc_bow_tie`（大台领结）、`npc_steward_tray`（大台托盘+茶杯+小碗）、`npc_shoulder_radio`（二副/三副/舵工/ETO 肩挂对讲机）。全库 **326 OBJ / 305,222 三角面 / 11,848,680 B（约 11.30 MiB）**：character **37**（原 30 + 新 7）、ship 19、engine 13、bridge 15、corridor 17、cabin 24、work3d 150、port 51。
- **`demo/src/crew.js`**：新增 `ROSTER_CREW_IDS`（13，`ROSTER` 里 `roleId:null` 的岗位）、`ROSTER_CAST_IDS`（14，含 `cadetDeck` 列队替身）、`ROSTER_CREW_NAMES`/`ROSTER_CREW_TAGS`（短职责标签：海图导航/救生消防/木作测量/手操舵/电焊气割/主机推进/辅机燃油/泵系防污染/电气自动化/机舱巡检/跟班轮岗/伙食厨房/生活服务/跟班学习）与 `crewIdentity(roleId)`（同时解析 ROLES 六键与岗位 id，未知返回 null）。`CrewActor` 支持两类 id；`PALETTES` 增加 13 岗 + `cadetDeck`；`_tint()` 克隆材质按岗位着色（围裙木/皮红/奶白/青绿、安全帽 白/蓝/薄荷/紫/黄、工具袋紫、对讲机深青/紫）；焊工面罩深青+薄荷镜片；大厨标签锚点 z=2.48。`rosterStats()` 不变（19 / 10·7·2 / optional 4 / named 6 / cards 67）。
- **`demo/src/stage.js`**：新增 `rosterNpcs` 独立层（14 个 `CrewActor`；`npcs` 仍只含 5 名核心，旧断言 `npcCount===5` 不变）；`ROSTER_LINEUP` 部门弧形列队（甲板 10 / 轮机 7 / 事务 2，按索引算唯一屏幕 X，两端略后撤，无遮挡）、`ROSTER_CAMERA` 居中合影相机（deck fov44 / engine 43 / catering 42）、`ROSTER_MICRO`（14 岗位 + 核心列队 look/scan/nod/attend，纯 actor 时钟、限位内）；`setGalleryCrew(filter)` 只在 `stage` 生效并还原核心相机；`getCrewLabelData()`/`update()` 覆盖两层 actor。play 的 `CREW_SLOTS`、`CREW_SCHEDULE` 与主场景逻辑零改动。
- **`demo/src/main.js` / `index.html` / `styles.css`**：`TITLE_VERSION='P0 v1.13'`、`package.json 1.13.0`、index chip `P0 v1.13`；角色图鉴「角色动作」新增 `#crewDeptTabs`（值班核心 6 / 甲板部 10 / 轮机部 7 / 事务部 2，默认核心）与 `#galleryCrewLabels` 错层名牌层（相邻标签上下交错 17px、胶囊缩放 .84，`pointer-events:none`）；部门列队时隐藏实习水手行走 rig 与 `#characterActions`，切回核心恢复；`setGalleryTab/setGalleryCrew/renderGalleryInfo/openRosterGallery`；航海档案 → 全船配员每个部门标题右侧 `.roster-view-3d[data-roster-view]`「看 3D 列队 →」直达图鉴对应部门列队；`window.__poachuan` 暴露 `setGalleryCrew`、`openRosterGallery`。
- **边界**：13 岗列队只在角色图鉴/配员页入口展示，**未进入八拍实时主场景**（`CREW_SCHEDULE` 仍 5 人×8 拍），没有专属交互动作/跨房间行走；10 人同屏约 280 draw calls 仅作验收展示，正常游玩仍只显示当班核心；不引入 GLB/VRM/React/新依赖，不放开骨骼限位/不换软蒙皮。
- **测试**：`game.test` 通过（新增 v1.13 断言块）、`rig.test` 55,542、`.work/v113-audit.mjs` 通过（326 模型/37 character/14+5 演员/核心与部门列队/13 岗装备挂接/微动限位/配员页跳转/915×412/无 console error）、`actions-smoke` 46/46、`browser-smoke` 44/44；实拍新增 `p0-v113-{roster-deck,roster-engine,roster-catering,roster-engine-915}.jpg`，`docs/assets/demo/` 共 **74 个图像文件**（73 JPG + 1 PNG）。
- **调研**：`docs/RESEARCH_LOG.md` 第十六轮（`readyplayerme/visage` 共享身体+附件挂接与展示；`pmndrs/drei` DOM 投影/相机一致；`Boytchev/disfigure` 非骨架枢轴刚性分区；拒绝 GLB/VRM/React/TSL 重写）。

## 0. v1.12 增量导读（历史，规则未变）

- 当前版本 **v1.12（2026-12-24）**：按用户「全量收束并提交最新版到 GitHub；人物目前有点少，完整船只人员配给（实习水手/机工、值班机工/水手、三副三管、二副二管、大副大管、船长、轮机长、大厨，部分船型还配电机员 ETO、木工、舵工、焊工、大台等）要慢慢扩充，不同人物职责与人物事件卡同步大量补充」推进。**不新增 OBJ**（仍 319 件 / 297,942 tris / 11,551,961 B），不改八拍、八项动作、六岗职责链、`CREW_SCHEDULE` 40 条、3D 骨架/相机/名牌/限位与触控热区。
- **基线不漂移**：裸 `new GameSession()` 仍 WX-0412、空装备、起始 42/38/72，全 good 终态 56/47/94、薪津 ¥7,280、auto 节目效果 8、结局稳如老狗、成就 `first_watch/all_good/saver`；`actions-smoke` 46/46 硬编码数值未改。新人物卡自动 `effects` 一律仅 `{meme:1}`、回复只加心理 +1~+4，不影响考核工资。
- **新模块 `demo/src/roster.js`**（纯数据+纯函数，无 DOM/`Math.random`/`Date`）：`DEPARTMENTS` 3 部门（甲板部 `deck` 10 岗 / 轮机部 `engine` 7 岗 / 事务部 `catering` 2 岗）与 `ROSTER` **19 岗**——
  - 甲板 10：`captain` 船长、`chiefMate` 大副、`secondMate` 二副、`thirdMate` 三副、`bosun` 水手长、`carpenter` 木工（部分船型）、`qm` 舵工、`ab` 值班水手、`cadetDeck` 实习水手、`welder` 焊工（部分船型）。
  - 轮机 7：`chiefEngineer` 轮机长（老轨）、`secondEngineer` 大管、`thirdEngineer` 二管、`fourthEngineer` 三管、`eto` 电机员（ETO，自动化船）、`oiler` 值班机工、`cadetEngine` 实习机工。
  - 事务 2：`cook` 大厨、`steward` 大台（部分船型）。
  - 每岗字段 `id/title/short/en/dept/level/cert/berth/manning/optional/supervisor/roleId/color/quote/duties[3]/authority/note`；`ROSTER_IDS`、`rankById`、`rosterByDept`、`crewNameForRank`、`cardsForRank`、`rosterStats()`（total 19 / byDept 10·7·2 / optional 4 / named 6 / cards 67）。6 名值班核心经 `roleId` 映射在船（你 `intern`→`cadetDeck`、阿岚 `ratedSeafarer`→`ab`、老周→`bosun`、大副→`chiefMate`、老轨→`chiefEngineer`、船长→`captain`）。
- **`demo/src/events.js`**：`EVENTS` **37 → 78 张**（追加 41 张人物卡，覆盖全部 19 岗；含既有卡的 `who` 共 **67 张绑定岗位**，11 张通用卡无 `who`）；字段新增 `who`；新卡自动 `effects:{meme:1}`、`replyEffects:{sanity:+1~+4}`、`reply/replyMeme`；6 张带种子专属（WX-0414/0417/0419/0503/0508）、5 张带状态条件（晕船≥55、疲劳≥55/65、心理≤45、天数≥25）；仍是播报卡 + 一键回梗（非 A/B 选项、不绕过工位）；`pickEvent` 纯哈希不变。`game.js` 事件日志增 `who` 字段（旧快照缺省 null）。
- **`demo/src/main.js` / `index.html` / `styles.css`**：`TITLE_VERSION='P0 v1.12'`、`package.json 1.12.0`；`#profile` 新增分页 `#profileTabs`（`data-ptab="log"|"roster"`）：原内容包入 `#profileBodyLog`，新增 `#profileRoster`（汇总条：全船 19 岗 / 甲板 10 / 轮机 7 / 事务 2 / 部分船型 4 / 人物事件卡 67 张；`#rosterList` 按部门 2 列 `.rank-card[data-rank]` 展示岗位名+英文、配员标签、部门/层级/人数/证书/上级/在船、职责×3、口癖、人物卡数、备注；内部滚动）。`#roleBoard` 加 `.role-board-full` 提示；HUD 事件卡标签对人物卡显示「来源 · 岗位」；图鉴角色页说明更新为「六名值班核心 + 全船 19 岗配员册」。`window.__poachuan` 暴露 `ROSTER / DEPARTMENTS / rosterByDept / rankById / crewNameForRank / cardsForRank / rosterStats / setProfileTab / renderRoster`。
- **未新增 3D 站姿**：13 个非核心岗暂以配员册 + 人物事件卡 + 值班板提示出场（用户「慢慢扩充上去」；3D 逐岗模型/站位留后续，可复用 `CrewActor` 与 `CREW_SLOTS`）；`CREW_ROLE_IDS` 仍 5 NPC + 玩家，第一/第三人称与名牌链路零改动。
- **规模与测试**：资产不变；`game.test` 通过（新增 v1.12 断言：19 岗/三部门/要求职称齐全/每岗≥3 职责与人物卡/6 映射在船/78 卡与 67 人物卡/新卡仅 meme+1 与回复只加心理/裸基线与各 seed 稳定/装备局仍 legend/快照 `who` 往返）、`rig.test` **55,542**、`.work/v112-audit.mjs` **15/15**（标题/数据/分页/19 卡与计数/要求岗位/职责与人物卡/在船标注/滚动到底/切回/首卡老周·水手长·帽子贴纸与回梗/值班板/915×412 两列/无 console error）、`v111-audit` **29/29**、`actions-smoke` **46/46**、`browser-smoke` **44/44**、`flow-audit` **26/26**（版本断言升 v1.12）、`modes-audit` **16/16**、`micro-audit` **8/8**；实拍 **70 张**（新增 `p0-v112-roster-top/roster-bottom/crew-event/roleboard/roster-915.jpg`）。
- **调研留痕**：`docs/RESEARCH_LOG.md` 第十五轮（科普中国/中国水运报/腾讯新闻/航运在线等公开船员配员与职务资料：甲板/轮机/事务三部门、管理级/操作级/支持级、水手长带木匠与水手、二副海图与导航设备、三副救生消防、大管主机、二管辅机/分油机、三管泵系/油水分离器、ETO 电气自动化、木工淡水舱测量、机工值班巡检、大厨伙食、大台生活区；采用真实职务职责/兼任说明进 `roster.js` 与人物事件卡，拒绝为凑数瞎编职称）。
- **收束**：本文件 §1 摘要 / §2.2 测试 / §3 红线 / §4 目录 / §6.2 资产表 / §6.4 实拍脚本 / §7 测试证据 / §8 边界 / §9 下一步 / §10 提交记录 / §11 清单已刷新到 v1.12 真实状态。

## 0. v1.11 增量导读（历史，规则未变）

- 当前版本 **v1.11（2026-12-24）**：按用户「（P0 生存压力最小闭环 → P1 开局构筑 + 船期种子 → P1 元进程）按顺序来，再加一条：事件卡和触发条件还有文案太正经，需要大量梗和现实可能出现的内容扩充可玩性、联机与意外性，并保证第一人称手感和第二人称看别人模型不出 bug」推进。**不新增 OBJ**（仍 319 件 / 297,942 tris / 11,551,961 B），不改八拍规则、八项动作、职责链、`CREW_SCHEDULE` 与骨骼，不改投影矩阵、不放开关节限位、不改遮挡触控热区。
- **基线不漂移**：裸 `new GameSession()` 仍为 WX-0412 雾夜风暴、空装备、起始 42/38/72，全 good 终态 51/42/73 … 56/47/94 与薪津 ¥7,280 完全不变；`actions-smoke` 46/46 的硬编码数值未动。装备/消耗品/种子/事件回复只在相应条件触发时影响数值。
- **新模块 `demo/src/events.js`**（纯数据 + 纯函数，无 DOM/无 `Math.random`/无 `Date`）：
  - `LOADOUT_BUDGET = 150`，`LOADOUT_ITEMS` 7 件：被动 3 件 `grip_shoes`（¥60，绑扎/保养拍疲劳额外 -3）、`earplugs`（¥30，心理下限 55）、`lucky_sock`（¥10，开局节目效果 +2）；消耗品 4 件 `sea_patch`（¥30×2，晕船 -14）、`ginger_tea`（¥35×2，疲劳 -10 / 晕船 -5 / 心理 +2）、`energy_bar`（¥30×1，疲劳 -14）、`family_voice`（¥25×1，心理 +16 / 疲劳 -2）。`normalizeLoadout(ids, budget)` 丢弃未知/重复/超预算项。
  - `VOYAGE_SEEDS` 6 条：WX-0412 雾夜风暴 / WX-0414 冷锋横摇 / WX-0417 季风大浪 / WX-0419 闷热低压 / WX-0503 平流雾 / WX-0508 回南天；`seedForVoyage(已完成趟数)` 轮换，`getSeaState(seed)` 给海况参数。
  - `EVENTS` 37 张事件卡（`id/beats/priority/tag/title/text/reply/replyMeme/replyEffects/effects/when`）+ `pickEvent(ctx)`：`hash32(seed|beatId|beatIndex|dayOffset|practice|finalists)` 确定性选池、取最高 priority 池后哈希；`when:{seed,minFatigue,minSeasick,maxSanity,minDay,hasItem}` 随种子/状态/装备切换。事件是**播报卡 + 一键“回个 1 / 收到 · 梗 +N”**，`reactEvent()` 每张仅一次（心理 +1~+4、节目效果 +1~+3），**不是 A/B 选项**、不影响考核/工资/工位动作。
  - `deriveEnding({assessment,meme,passed,earlyEnd,practice})` 六结局：`practice / early / legend（通过+考核≥5+节目效果≥10）/ steady（稳如老狗）/ passed（稳住了）/ honest（已老实）`；`ACHIEVEMENTS` 8 项 + `deriveAchievements` / `applyMemeAchievements`（节目效果≥12 补 `meme_lord`）；`eventHighlight(log)` 给结算/日志卡高光行。
- **`demo/src/game.js`**：`constructor({dayOffset, seed, loadout, practiceTask})`；`PRACTICE_TASKS = ['lash_cargo','emergency_steer','meal_pour','port_horn']`（单拍、¥0 工资、不计合同趟数）；新增 `warnings` getter（疲劳/晕船/心理阈值分级）、`_applyStatEffects(e,{floorSanity})`（耳塞心理下限 55）、`_pullEvent`、`reactEvent()`、`useItem(id)`（返回 `{ok,reason,left,effect,quip,stats}`）、`_pressureReason()`。每拍 `_startBeat` 末尾抽事件；`resolveTask` 应用防滑鞋/状态效果后若越界（疲劳≥85 / 晕船≥90 / 心理≤8）置 `lastOutcome.earlyEnd=true/failReason` 并 `_finalize(reason)` 软「提前下船」（保留底薪、不死亡）。`_finalize` 输出结局/成就/种子/节目效果/装备/消耗/练习字段；`serialize()/restore()` 增 `seed/practiceTask/loadout/bag/itemUses/meme/event/eventLog/seenEventIds`，旧快照（无 `eventLog` 数组）静默重抽事件并复位元字段，伪造 `loadout` 经 `normalizeLoadout` 拒绝、`bag/itemUses` 钳制 0–9 / 0–99。
- **`demo/src/main.js` / `index.html` / `styles.css`**：`TITLE_VERSION='P0 v1.11'`、`package.json 1.11.0`；标题新增「🎒 上船准备」「🏅 航海档案」可选入口（`#btnStart` 一键开局不变，`#btnPrepare` 显示件数、`#btnMeta` 显示成就数）。三弹层：`#prepare`（预算/6 种子/7 装备、超预算置灰+逻辑拒绝、清空、出发）、`#profile`（8 成就墙 + 最近 12 条记录 + 4 项加练入口）、`#bagSheet`（被动标“已生效”、消耗品排前随时用）；`.sheet{z-index:66}` 高于警报栏、`.bag-list{touch-action:pan-y}` 可滚动。HUD：左上 `#eventCard`（标签/期号/标题/正文/节目效果/一键回梗，已回变“已回 1 ✓”禁用）、`#warnRow`、右下 `#btnBag`。结算/1080×1920 日志卡：印章按 practice/earlyEnd/passed 切换，追加结局标题/船期种子/节目效果/成就/高光行。localStorage：`paochuan90.prep.v1`（装备/种子）、`paochuan90.profile.v1`（成就合法 id 过滤、records ≤12、practiceDone）、`paochuan90.save.v1` 扩展；练习局不计 runs/合同趟数、只加 `practiceDone`。
- **第一人称 / 第三人称（“第二人称看别人模型”）核查结论**：`.work/v111-audit.mjs` 29/29 实测——第一人称驾驶台相机 0.65s 位移 <0.3；所有 NPC `CrewActor` 刚体变换有限无 NaN；第一/第三人称名牌投影均在屏内；第三人称玩家 `intern` + 阿岚/大副/船长同屏可见、按住 ▲ 真实触摸前行 `y -0.12→0.594` 不出界；事件卡与行走键/跳班键/补给按钮包围盒不重叠；截图模式隐藏事件卡；915×412 准备弹层无溢出。**未发现 bug**；唯一注意点：事件卡内嵌左上，第三人称贴近镜头时可能局部叠在左侧大副名牌上（卡片在上、不挡操作与识别），已记录不改布局。
- **规模与测试**：资产不变；`game.test` 通过（原 + v1.11 新断言）、`rig.test` **55,542**、`.work/v111-audit.mjs` **29/29**、`actions-smoke` **46/46**（基线数值不变）、`browser-smoke` **44/44**、`flow-audit` **26/26**（版本断言升 v1.11）、`modes-audit` **16/16**、`micro-audit` **8/8**；实拍 **65 张**（新增 `p0-v111-{title,prepare,event,third,bag,warn,settlement,profile,practice}.jpg`，目录实际计数；此前文档写 55 张实为 56 张）。
- **调研留痕**：`docs/RESEARCH_LOG.md` 第十四轮（`@kisinwen/sts-engine` seeded PRNG 纯计算、`determinismfix`、`game-mechanics-optimizations B_12_procedural_item_enemy_pools` 分层 seed/可读种子、`XiuXian-Overdue` `data/events.json` 数据驱动事件、ThreeJSON；采用分层 seed 确定性抽取 + 数据驱动 + 权重/条件触发，拒绝随机事件/时间种子/两难选项卡）。
- **收束**：本文件 §1 摘要 / §2.2 测试 / §3 红线 / §4 目录 / §6.2 资产表 / §6.4 实拍脚本 / §7 测试证据 / §8 边界 / §9 下一步 / §10 提交记录 / §11 清单已刷新到 v1.11 真实状态。

## 0. v1.10 增量导读（历史，规则未变）

- 当前版本 **v1.10（2026-12-24 上午）**：推进 §9 下一项「NPC 岗位微动作与跨拍入场过渡」。本轮 **不改八拍规则、八项动作、职责链、CREW_SCHEDULE 与骨骼，不新增 OBJ**（仍 319 件 / 297,942 tris / 11,551,961 B）。
- **叠加式微动（不替换基础姿态）**：`demo/src/rigMath.js` 新增 `composePose(pose, additive)`——微动是相对 `samplePose` 结果的偏移，叠加后重新钳制到 `LIMITS`：新增 `headYawMax 0.30`（约 17° 转头看仪表/同事）与 `torsoYawMax 0.10`（约 6° 上身跟随），原 `headMax 0.105` / `torsoMax 0.052` 与全部手脚限位不变；`poseAngleBounds` 纳入 `headY/torsoY`；`idle/walk/carry` 基础姿态的偏航恒为 0，手脚通道不参与微动。
- **角色骨架**：`demo/src/character.js` `CharacterRig` 新增 `additive = {headX,headY,headZ,torsoX,torsoY,torsoZ}` 与 `setAdditive(offsets)`；`POSE_KEYS` 扩为含 `torsoY/headY`；`applyPose` 写入 `torso.rotation.set(x, y||0, z)` / `head.rotation.set(x, y||0, z)`；`setMode('carry')` 仍用 `composePose` 快照、`reset` 清零 additive。
- **NPC 微动作与入场**：`demo/src/crew.js` 导出 `MICRO_KINDS = ['none','look','scan','nod','attend']`；`CrewActor.setMicro({kind,yaw,pitch,period,duty})` 把 yaw/pitch 钳制到限位（period 2.4–9s、duty 0.25–0.7）；`update(dt, mode)` 用 `actor` 时钟 + 按角色哈希的相位算平滑 on/off 窗（纯时间函数，无 `Math.random`/`Date`）；`scan` 慢速左右扫视、`nod` 叠加 7 rad/s 点头、`attend` 前倾注视；`playEnter()` 重置 `enterT=0`，0.42s 内 `-0.24 rad` 转身回正并令 `micro.fade` 0→1。
- **岗位配置与名牌淡入**：`stage.js:CREW_SLOTS` 驾驶台老轨/阿岚 `look`、大副 `scan`、船长 `nod`，走廊老周 `scan`、阿岚 `look`；`work3d.js:workCrew` 十名现场 NPC 各配 `attend/look/scan/nod`。`_layoutCrew` 显示 NPC 与 `_showCrewFor` 打开工位时调用 `setMicro + playEnter()`；两处 `getCrewLabelData()` 输出 `fade`，`main.js` 两处名牌更新写 `style.opacity`。换拍/进工位时名牌与身体同步淡入。
- **规模与测试**：资产不变；`rig.test` **55,542** 条断言（新增叠加限位/俯仰保留/入场单调断言）；`.work/micro-audit.mjs` **8/8**；`game.test` 通过；`browser-smoke` 44/44、`actions-smoke` 46/46、`flow-audit` 26/26、`modes-audit` 16/16 全过；实拍 **55 张**（新增 `p0-v110-micro-bridge.jpg`、`p0-v110-micro-workstation.jpg`）。
- **版本号**：`demo/index.html` 与 `main.js:TITLE_VERSION` 升 `P0 v1.10`，`demo/package.json` 升 `1.10.0`；`flow-audit` 版本断言同步。
- **调研留痕**：`docs/RESEARCH_LOG.md` 第十三轮：three.js `AnimationUtils.makeClipAdditive`/`AdditiveAnimationBlendMode`（采用相对偏移+叠加钳制的思路，拒绝引入 `AnimationMixer`/SkinnedMesh/GLTF 轨道重架构）、`img2threejs-showcase` 程序化 idle（采用刚性枢轴+纯时间函数+幂等 `rest+offset`，拒绝顶点形变呼吸）、程序化动画项目的平滑 duty 窗（拒绝随机抖动/随机事件）。
- **收束**：本文件 §1 摘要 / §2.2 测试 / §3 红线 / §4 目录 / §6.2 资产表 / §6.4 实拍脚本 / §7 测试证据 / §8 边界 / §9 下一步 / §10 提交记录 / §11 清单已刷新到 v1.10 真实状态。

## 0. v1.9 增量导读（历史，规则未变）

- 当前版本 **v1.9（2026-12-23 上午）**：用户要求「主菜单中的美术主参考删掉（只是删掉显示，避免玩家进入看到以为抄袭，实际美术和参考还是按照这两款游戏来），现在进度还是垂直切片，完全体至少要几个界面选择：生涯 / 联机 / 无限模式」。本轮**不改八拍规则、八项动作、职责链、CREW_SCHEDULE、骨骼，不新增 OBJ**（仍 319 件 / 297,942 tris / 11,551,961 B）。
- **只删显示**：移除 `demo/index.html` 标题页 `.ref-card`（「美术主参考 / 渔力全开 × 求救航空」）与对应 CSS；`docs/ART_DIRECTION.md`、`docs/spec/OPEN_QUESTIONS.md`、`AGENTS.md`、`README.md` 的美术参考口径**原样保留**，实际美术与参考仍按锁定口径执行，资产/色板/建模一分未动。
- **模式选择界面**：标题 `#btnModes`「选择游戏模式」+ `#modeSelect` 三卡（生涯可进 P0 垂直切片；联机/无限禁用并写明所需条件）；`M` 键开关、`Esc` 优先关闭；并入 `updateCrewLabels` overlay 名单与 `updatePlay` 的 `sheetOpen` 判定；`openTitle`/`startRun` 清理层；`btnStart` 保留为默认生涯入口，44/46/26 项既有回归链路不变。
- **完全体规格**：新建 [`docs/GAME_MODES.md`](GAME_MODES.md)（界面结构、生涯成长链、联机证书/资历/金钱同步字段与冲突规则、无限模式 `voyageId + shipType + shipAgeBand` 匹配键与统一实习起步）；开源对照 `open-match`/`nakama`/`space-station-14` 见 `RESEARCH_LOG.md` 第十二轮。
- **规模与测试**：资产数不变；`.work/modes-audit.mjs` 16/16、`game.test`、`rig.test` 38,262、`browser-smoke` 44/44、`actions-smoke` 46/46、`flow-audit` 26/26 全过；实拍 54 张。
- **收束**：本文件 §1 摘要 / §2.2 测试 / §3 红线 / §4 目录 / §5.6 / §6.2 资产表 / §6.4 实拍脚本 / §7 测试证据 / §8 边界 / §9 下一步 / §10 提交记录 / §11 清单已全部刷新到 v1.9 真实状态（319 OBJ、8/8 动作 3D 化、54 张实拍、五项测试证据、三模式规格）。

## 0. v1.8 增量导读（历史，规则未变）

- 当前版本 **v1.8（2026-12-23 上午）**：用户要求「查看 GitHub 上同类型游戏玩法以及流程，先自己跑通一遍查看是否有 bug 或者未完善的地方，再根据 GitHub 针对性修缮」。本轮 **不改八拍规则/八项动作/职责链/CREW_SCHEDULE/骨骼，不新增 OBJ**（仍 319 件 / 297,942 tris / 11,551,961 B），只做完整流程走查 + GitHub 同类流程对照修缮。
- **自查发现并修掉 3 处**：`refreshActionUI` 完成态进度条钉 100%；`startRun` 清隐藏层文本与 toast 定时器；`updateCrewLabels` 在结算/菜单/职责板/帮助任一 overlay 时隐藏名牌层（原结算「返回标题」按钮被头顶名牌遮挡）。
- **流程闭环（对照 `Ship-Happens`/`seafarers-of-splorr`/`voyage`/`cruise-ships-gui`/`tiller`，见 `RESEARCH_LOG.md` 第十一轮）**：opt-in `#howto` 操作帮助（标题「怎么玩」/菜单「操作帮助」/`H` 键、`Esc` 优先关闭、打开时暂停节拍、不自动弹出）；`GameSession.serialize()/restore()` 版本化 `v:1` 快照 + `paochuan90.save.v1` 断点续玩（开局/收工/下班/切后台/回标题写、结算清；刷新后「继续值班 · 第 NN / 08 班」+「重开一条船期（放弃断点）」；动作中途快照重放警报开头）；`dayOffset` 由完成船期数推进 90 天合同时钟（HUD/标题 chip/结算 summary 一致，首局仍 23/90）。**拒绝**随机事件/死亡硬重来/包围盒构图/改投影矩阵。
- **规模与测试**：资产数不变（319 OBJ / 297,942 tris / 11,551,961 B；port 51）；`game.test`（新增快照/恢复/损坏快照/天数单测）、`rig.test` 38,262、`browser-smoke` 44/44、`actions-smoke` 46/46、`flow-audit` 26/26 全过；实拍 53 张。
- **下一步**：同 v1.7 末尾（NPC 岗位微动作与跨拍过渡 → TapTap 打包（`taptap-cli` 已装，待用户 `auth` 登录并给 app/dev 凭据）→ 联机同步/远端玩家名牌）。8 项动作已全部 3D 化，不要重复做。

### v1.7 增量（上一轮，历史）

- 当前版本 **v1.7（2026-12-23 07:52）**：用户要求「检查玩法和 html 是否一致，然后继续推进和优化细节和道具摆放」。本轮 **不改八拍规则、八项动作、职责链、CREW_SCHEDULE 与骨骼**，只做一致性复核 + 30 件 Sculta 细节资产 + 道具/站位/构图修正。
- **一致性核对**：`main.js` 的 75 个 `$('id')` 全部在 `demo/index.html` 存在；八拍与八任务一一对应；`VIEWS`/`SCENE_LABELS`/`GALLERY_VIEWS`/`_showCrewFor` 与 `CREW_SCHEDULE` 的 station 匹配。发现并修掉 5 类口径残留：标题页与历史船期 chip 的 `P0 v1.1` → `P0 v1.7`；工作台注释/eyebrow 由 Canvas2D 特写改为 Sculta 3D 岗位工位；`ship` 场景标签由「港口窗口压缩演示」改为 3D 离泊港区；角色图鉴硬编码 `129 个 Sculta OBJ` 改为 `libEntries('character')` 动态；六页图鉴 OBJ 计数全部动态。`openGallery`/`openTitle` 新增 `setCrewBeat(null)`，避免上一拍排班残留到图鉴/标题（走廊出现不该在的人）。
- **道具与站位**：`work3d.js` 交接桌 `work_hand_pen` 定位 `(0.34,-0.60,1.255)` + `rotation.z=0.14`（原落在桌下地板）；`stage.js:CREW_SLOTS.bridge.captain` 改 `(1.42,0.70,yaw π-0.52)` 让开四个表盘/车钟杆；`_layoutCrew` 无排班时按 `x|y` 去重共用槽位（老轨/阿岚不叠位）。
- **构图避让**：`Stage._panView([fx,fy])` 用 `halfH=tan(fov/2)*dist` 与 `aspect` 把半画幅比例换算成世界位移，只挪 `lookAt` 目标、不动相机与投影矩阵（3D 手势投影与头顶名牌链路不变）；`main.js:SHIP_PAN` 试玩 `[0.26,0]` 左移避开右上 254px 警报卡、图鉴 `[0,-0.08]` 上移避开信息卡。
- **新增 30 件细节**（`--only bridge_ corridor_ cabin_ port_`，全部 `sculta_inspect` 闭合通过）：`BRIDGE` +1（双筒望远镜）、`CORRIDOR` +6（灭火器/救生圈/值班公告板与便签/门牌脚灯五金/浅色收边）、`CABIN` +8（挂钟/搁板与书/圆凳/台灯/挂毛巾/航线图等）、`PORT` +15（五座高杆灯、三辆带箱集卡、储罐罐区、仓库雨棚与通风帽、北堆场三色箱）。`port_truck`/`port_yard_north` 首轮构建因圆角半径/悬空件不合 Sculta 校验失败，调整后重建通过。`Stage` 构造按分组自动挂载，无需改场景装配代码。
- **规模与测试**：全库 **319 OBJ / 297,942 三角面 / 11,551,961 B（约 11.02 MiB）**，分组 character 30 / ship 19 / engine 13 / bridge 15 / corridor 17 / cabin 24 / work3d 150 / **port 51**。`game.test`、`rig.test` 38,262、`actions-smoke` 46/46、`browser-smoke` 44/44 通过；`view-audit.mjs`（六页图鉴+标题+离泊镜头）、`port-audit.mjs`（港区四机位）、`handover-shot.mjs`（真实盖章 100% good）无 console error。实拍重拍/新增共 50 张（1266×585 JPEG）。
- **调研留痕**：`docs/RESEARCH_LOG.md` 第十轮：three.js `PerspectiveCamera.setViewOffset`（拒绝改投影矩阵，避免影响 `camera.project`/raycaster）、`donmccurdy/three-gltf-viewer` `setContent()`（拒绝包围盒自动构图，借鉴半画幅换算）、three.js 单场景 HUD 讨论（拒绝把 DOM HUD 挂进 3D 场景）。
- **下一步**：同 v1.6 末尾（NPC 岗位微动作与跨拍过渡 → TapTap 打包（`taptap-cli` 已装，待用户 `auth` 登录并给 app/dev 凭据）→ 联机同步/远端玩家名牌）。8 项动作已全部 3D 化，不要重复做。

---

## 0.1 v1.6 增量导读（上一轮，历史；数值已被 v1.7 覆盖）

- 当前版本 **v1.6（2026-12-23 07:15）**：回应用户反馈「人物建模和其他资产建模还有港口建模似乎都有棱有角的，没有 3D 渲染和实时」——根因是 Sculta 导出的 OBJ 全部没有 `vn`（顶点法线），`assets.js` 原先等价于逐面平面着色。本轮 **不动 OBJ 顶点**，只改运行时法线 + 用 Sculta 重建整船/新增 3D 离泊港区 + 天空薄云。
- **全库平滑法线（`demo/src/assets.js:buildGeometryFromOBJ`）**：保留 48° 折痕邻接分组；邻面贡献由 1.0 改为「该邻面在当前顶点处的内角」（角加权），修掉球极点/圆柱边缘小面偏置；>48° 的盒子/面板棱边仍为硬边。角色/整船/港口/工位 289 件一次生效。实测标题、角色图鉴、驾驶台、宿舍、整船均明显圆润。
- **整船重建（`SHIP` 19 件）**：船壳/底部红漆/甲板/上建/橙色件/集装箱段数提到 seg 36–48；集装箱阵列改圆角 `round_box`（0.22）；新增 6 件：`ship_bow_rail`（船首护栏）、`ship_bridge_rail`（桥楼栏杆）、`ship_hawse`（锚链孔围板）、`ship_anchor`（船锚）、`ship_forecastle`（首楼甲板）、`ship_forecastle_trim`（首楼压顶/系缆件）。`ship` 组 47,744 三角面。
- **3D 离泊港区（新 `PORT` 36 件 `port_*`）**：`port_land` 陆域台地（与码头齐平 z=3.10）；`port_quay` 岸壁 + 压顶/护舷/标线/岸桥轨/系缆桩；岸桥 5 件（`port_crane_frame/boom/cabin/glass/cables`，三台跨 y=-76/-24/+28）；堆场 3 色（teal/coral/cream）；仓库 3 件（主体/双坡屋面/卷帘门）；调度塔 3 件（塔身/玻璃指挥舱/顶盖天线）；`port_lights`；防波堤 + 灯塔 3 件；拖轮 5 件（船体/驾驶室/烟囱桅杆靠球/红箍腰线/舷窗）；航标浮筒；天际线 3 件（楼体/三面水平窗带/女儿墙压顶+屋顶机房+桅杆）。`stage.js:VIEWS.ship.groups` 加入 `'port'`，港口组 `castShadow:false`；`ship` 组 + 港口共 47,744 + 56,160 三角面。
- **天空薄云（`demo/src/environment.js:SkyDome`）**：非风暴（`uStorm` 低）时在片元着色器用现有 `fbm` 叠一层低对比暖白云带，随 `uTime` 缓慢漂移；不引入 RenderTarget/新贴图（沿用 v1.5 对 `Sky.js` 体积云的拒绝结论）。
- **构建脚本**：`chain()` 的数组基座在 `n=2` 时不再产生 `copies=1` 的非法线性阵列（改普通 union）；`sculta_compose` 单次上限 64 步，天际线窗带改用「每立面 1 步线性阵列」。全库 **289 OBJ / 269,934 三角面 / 10,469,451 B（约 10,224 KiB / 9.98 MiB）**，分组 character 30 / ship 19 / engine 13 / bridge 14 / corridor 11 / cabin 16 / work3d 150 / **port 36**。`ASSETS = ... + HORN + PORT`。
- **图鉴与实拍**：`main.js` 整船图鉴标题改为「整船外观 · 215 m 级 Q 化集装箱船 + 离泊港区」，说明与三角面/OBJ 数改为动态 `triFor('ship') + triFor('port')`（19 + 36）；重拍 `docs/assets/demo/p0-title.jpg`、`p0-gallery-ship.jpg`、`p0-gallery-character-walk.jpg`、`p0-gallery-bridge.jpg`、`p0-gallery-cabin.jpg`（1266×585），`docs/assets/demo/` 现共 46 张。
- **测试**：`game.test` 通过、`rig.test` 38,262、`actions-smoke` **46/46**、`browser-smoke` **44/44**（均为最终 289 件状态下重跑）；`view-audit.mjs` 无 console error，`ship` 视图 `tris=109,198, calls=54`。
- **调研留痕**：`docs/RESEARCH_LOG.md` 第九轮：`mrdoob/three.js` `BufferGeometryUtils.toCreasedNormals`（采用折痕分组、拒绝等权求和）、`OBJLoader.addFaceNormal`（确认无 `vn` 即逐面平面着色，不换加载器）、`BufferGeometry.computeVertexNormals`（面积加权拒绝）。
- **下一步**：同 v1.5 末尾（NPC 岗位微动作与跨拍过渡 → TapTap 打包（`taptap-cli` 已装，待用户 `auth` 登录并给 app/dev 凭据）→ 联机同步/远端玩家名牌）。8 项动作已全部 3D 化，不要重复做。

---

## 0.2 v1.5 增量导读（历史；数值已被 v1.6/v1.7 覆盖）

- 当前版本 **v1.5（2026-12-23 05:48）**：按 §9 完成最后 1 个 2D→3D，把 `port_horn`（离泊鸣笛）升级为 Sculta 3D 驾驶台侧翼汽笛台，`renderer:'3d'`；至此 **8 个动作全部为 3D 工位**（绑扎、应急舵机、油水分离器、护栏保养、值班交接章、泡面注水、冷水洗脸、离泊鸣笛），Canvas2D 真实手势仅保留为历史实现/回退路径（`renderer` 缺省时仍可用）。
- **新增 24 件 `work_horn_*`（HORN 列表）**：侧翼甲板+防滑筋、黄色警示线、前舷墙+踢脚、7 道加强嵌板、柚木扶手帽、右侧奶油栏杆、汽笛立柱+底座+斜撑+装饰箍、分段扩张黄铜喇叭口+喉管+三道箍环、深色喇叭内壁、托架、青绿压缩空气管、控制盒、黄铜铭牌、压力表盘、黄铜表圈、可摆橙针、拉索悬臂、黄铜滑轮组、橙色拉索静态段、可变长度拉索、橙色拉环、救生圈+四段奶油反光带、汽笛音波环。全库 **247 OBJ / 180,486 三角面 / 7,097,537 B（约 6.77 MiB），work3d 150**。`ASSETS = ... + DETAIL + HANDOVER + MEAL + WASH + HORN`。
- **汽笛台实现（`work3d.js`）**：新增 `hornRoot`、`_buildHorn`、`_drawHornBackdrop`、`_setupHorn`、`_projectHorn`、`_updateHornVisuals`；`HORN` 常量（长笛喉心 0.22,1.42,2.28 / 喇叭口 -0.47,1.42,2.28 / 拉环 home 1.35,1.36,1.38 / 下拉 0.22 / 压力表 0.22,1.34,1.84 / duration 1.5s）。相机 fov37 pos(0.35,2.62,4.55) lookAt(0.35,1.58,0)。按住橙色拉环（实时投影 `ringScreen/ringRadiusPx`）→ `holding=true`、`progress += dt/1.5`，`pullK` damp 驱动拉环下拉+抖动、拉索 `scale.z` 随环高伸缩、压力表指针 rest -2.35→full 0.95、喇叭口喷出 7 个 `THREE.Sprite` 蒸汽团、3 个 `work_horn_wave` 音波环沿 -X 扩散淡出；松手即停并 `breaks++`；`breaks<=2` good 否则 rough；未完成不 `_finish`。
- **晨景背板**：一张静态 `CanvasTexture`（1024×512）画在天光渐变/低角度太阳/云带/港口仓库与岸桥剪影/防波堤灯塔/海面波纹与日影柱，贴在 `PlaneGeometry(10,5)`（`rotation.x=π/2`、`MeshBasicMaterial`、`toneMapped:false`）上；**不引入 Sky shader**（新版含体积云 + HalfFloat 噪声 RenderTarget，移动端兼容/性能风险，理由见 RESEARCH_LOG 第八轮）。
- **现场 NPC**：`CREW_SCHEDULE.port.captain.station='horn'`、`port.chiefEngineer.station='horn'`（`place` 仍 `bridge`/`engine`，`status` 仍 `onWatch`），侧翼左站 **船长（船长·下令验收）**、右站 **老轨（轮机长·见证）**；`main.js:initWorkCrewLabels` 名牌槽新增 `captain`（此前只有 bosun/ratedSeafarer/chiefEngineer/chiefMate，导致船长名牌不显示）；主场景外景仍不出现 NPC 穿帮。
- **其它**：`main.js` 仪表标签 `hold+horn` 显示「鸣笛进度」；`TASKS.port_horn.renderer='3d'`。测试：`game.test` 通过（3D 8 / 2D 0，新增 `port.captain/chiefEngineer.station='horn'`）；`rig.test` 38,262；`actions-smoke` 46/46（`hold()` 兼容 3D `ringScreen`，`stationExpect` 新增 `port_horn` 现场仅船长+老轨名牌断言）；`browser-smoke` 44/44。实拍 `docs/assets/demo/p0-work-horn3d-initial.jpg` / `-mid.jpg` / `-done.jpg`（`docs/assets/demo/` 共 45 张；旧 2D `p0-work-horn-*.jpg` 保留作历史证据）。
- **调研留痕**：`docs/RESEARCH_LOG.md` 第八轮：`mrdoob/three.js` `examples/jsm/objects/Sky.js`（读后拒绝：体积云+HalfFloat 噪声烘焙 RT+WebGL2 要求，移动端过重）、`src/objects/Sprite.js`（采用其 billboard 思路做蒸汽）。
- **v1.4（上一轮）**：冷水洗脸 3D 盥洗区已完成（见提交 `0a9ae62`；workCrew 现有 10 个 actor）。
- **下一步**：NPC 岗位微动作（指向/递工具/点头/查看仪表）与跨拍过渡 → 真机打包（需用户提供 bilibilitoy/TapTap CLI 与许可证选择）→ 联机同步/远端玩家名牌。8 项动作已全部 3D 化，不要重复做。

---

## 1. 一页摘要（先看这里）

这是一个 **纯 HTML/H5、手机横屏优先** 的可玩垂直切片：我的跑船躺平人生题材里的风暴夜值班。玩家是实习水手，8 个航次节拍里先在右上角现场警报中判断下一步，再进 3D/Canvas 工作台用触摸或鼠标亲手完成 8 项动作。**没有 A/B 选择题按钮，没有定时自动涨进度，未完成/未收工不回写数值。**

当前 8 个节拍都已可玩：

`绑扎货箱 → 应急舵机手轮 → 值班交接章 → 泡面注水 → 油水分离器排污阀 → 冷水冲脸 → 护栏除锈刷漆 → 离泊鸣笛 → 结算与竖版日志卡`

其中 8 项（绑扎、除锈→刷漆、应急舵机、油水分离器、值班交接章、泡面注水、冷水洗脸、**离泊鸣笛**）全部是 **Sculta Rattle 建模 + Three.js 3D 工位**，共用同一 DOM 工位壳与 WebAudio 音效；Canvas2D 真实手势实现保留作历史/回退路径但已无节拍使用。

当前已完成到 **NPC 体系 + 写实设备场景**：

- 六名角色（你/老轨/大副/老周/阿岚/船长）各有同画风 Sculta 3D 刚体模型、岗位配色/装备，联机可复用同一 `CrewActor` 工厂与名牌数据契约。
- 在场角色头顶实时投影 **「名字 + 职位」** DOM 名牌；主场景与工位内的名牌分层、互相不污染。
- `CREW_SCHEDULE` 40 条值守表按 8 拍 × 5 人驱动主场景（驾驶台/走廊/宿舍/外景）NPC 出现与隐藏：**当班才上、休班不站岗**。
- **七个 3D 工位有现场 NPC/旁站/巡夜/下令见证，泡面为个人休息无 NPC**：绑扎甲板老周（带班）+阿岚（搭手）；应急舵机老轨（轮机长·授权旁站）；油水分离器老轨（轮机长·授权旁站）；护栏保养老周（水手长·带班）；**值班交接桌阿岚（值班水手·填写交接，桌右）+大副（甲板部·复核，桌左）**；**夜间盥洗区阿岚（值班水手·巡夜，右侧）**；**离泊侧翼汽笛台船长（船长·下令验收，左）+老轨（轮机长·见证，右）**。头顶都有职责名牌。
- **各 3D 工位设备密度已升级（31+2+16+19+26+24 件细节/新增资产）**：货箱波纹/反光条/系固环/系缆桩/消防箱/背景叠箱门锁杆；保养区地台/底座/工具车/漆桶/墙管阀门；舵机台车钟/VHF/开关/扶手/驾驶台舱壁地台；分离器机舱墙/地台/管路/旁通阀/百叶/排油桶；交接桌舱壁/侧窗金框/木桌抽屉/青绿桌面/记录簿纸页/印泥/铜章木柄/签字笔/台灯；泡面桌舱壁/舷窗金框/木桌台面/置物架/瓷碗/保温壶/电热水壶/开口泡面杯/干面饼/水位盘/水柱/蒸汽；洗漱台舱壁/墙砖腰花/地垫地漏/黄铜镜框+镜面/置物架漱口杯洗手液/毛巾杆条纹毛巾/陶瓷盥洗槽/黄铜托架/鹅颈水龙头/红色冷水阀手轮/冷水管路/壁灯/水面/水柱/涟漪；汽笛台侧翼甲板/警示线/舷墙嵌板+柚木扶手/栏杆/汽笛立柱/黄铜长笛/控制盒+铭牌/压力表/悬臂+滑轮/拉索/拉环/救生圈/音波环/晨景背板。

最新验收（v1.15）：`game.test` 通过、`rig.test` **55,542**、`v113-audit` **17/17**、`v114-audit` **14/14**、`actions-smoke` **46/46**（基线数值不变）、`browser-smoke` **44/44**；实拍 **85 个图像文件**（84 JPG + 1 历史 PNG）。当前包含全船 19 岗 3D 立绘与部门列队、19 岗配员册、78 张确定性事件卡、第三人称摇杆/环顾/加速/惯性，以及动森式暖绘本手办美术；同版本离线 Android APK 已入库。主提交 `811ba5d` 已推送，并从 GitHub 全新浅克隆复跑 `game.test` / `rig.test`、核对 326 OBJ / 85 图 / APK 字节与 SHA-256，全部一致。历史测试 `flow-audit` 26/26、`modes-audit` 16/16、`micro-audit` 8/8、`v111-audit` 29/29、`v112-audit` 15/15 记录保留下文。

---

## 2. 接手后先跑起来

### 2.1 启动 Demo（GitHub 克隆 → 60 秒跑起来）

静态站点，无构建步骤、无 npm install、无外网请求。**下一手从 GitHub 全新克隆即可**：

```powershell
git clone https://github.com/42131-ship/paochuan-90-days.git
cd paochuan-90-days\demo
python -m http.server 8765 --bind 127.0.0.1
# 浏览器横屏打开 http://127.0.0.1:8765/ ，标题页左下应显示 P0 v1.12
```

本机工作副本（`D:\Downloads\我的跑船躺平人生`）同样操作。若端口 8765 已在跑（之前会话里通常还在），直接用即可；`Invoke-WebRequest http://127.0.0.1:8765/` 应为 200。桌面浏览器用 844×390 或更大横屏；手机竖屏只显示可绕过的旋转提示，不作设计目标。全新克隆只有仓库内容，`.work/` 驱动脚本与 `*.miora` 元数据不入库。

### 2.2 跑测试（Node 20+，无需安装依赖）

在项目根目录执行：

```powershell
node demo/tests/game.test.mjs
node demo/tests/rig.test.mjs
node demo/tests/browser-smoke.mjs
node demo/tests/actions-smoke.mjs
```

- 后两个测试需要本地 HTTP 服务在 `http://127.0.0.1:8765/`，会启动 headless Edge（SwiftShader 软件渲染，慢，约数分钟）。脚本自行创建/清理测试用 Edge profile（`.work/edge-*`），不要手动杀用户的 Edge。
- **重要坑**：`actions-smoke` 与 `browser-smoke` **不要同时并行跑**。两者都吃 SwiftShader CPU 时，`browser-smoke` 里 `rig carry button works (crate visible)` 的 4 秒等待曾超时一次；单独复跑即 **44/44**。先跑 actions，完成后再跑 browser。
- 最新日志在 `demo/.artifacts/actions-smoke.log`、`demo/.artifacts/browser-smoke.log`（`.artifacts` 被忽略，不提交）。开发时临时截图/驱动脚本在 `.work/`（被忽略，不提交）。
- `node .work/micro-audit.mjs`（8 项 v1.10 微动作/入场过渡：入场淡入与头部回正、驾驶台微动幅度/限位、工位微动、名牌 opacity、换拍重启、无 console error）、`node .work/v111-audit.mjs`（29 项 v1.11：准备弹层/预算种子、事件卡一键回梗无选项、第一/第三人称相机与 NPC 模型、真实触摸前行、按键不重叠、补给/警告条、结局档案与单项加练、无 console error）与 `node .work/v112-audit.mjs`（15 项 v1.12：19 岗三部门分页/每岗职责与人物卡/在船标注/滚动与切页/人物卡首卡与回梗/值班板/915×412/无 console error）同属 `.work/` 驱动脚本，输出截图在 `.work/action-shots/v111-*.png` / `v112-*.png`。`node .work/v113-audit.mjs`（v1.13：326 模型/37 character/14 配员+5 核心演员/核心与部门列队/13 岗装备挂接/微动限位/配员页跳转/915×412/无 console error，默认访问 `http://127.0.0.1:8766/`，可用 `DEMO_URL` 覆盖）与 `node .work/v114-audit.mjs`（v1.14：摇杆死区/模拟量/回弹/惯性/横移后退/加速/二指摇杆+环顾/限位/键盘/脚步音效与触感/转屏与暂停释放/加载手记与虚构声明）同样自建在 `.work/`。
- `node .work/flow-audit.mjs`（26 项流程闭环：帮助/断点续玩/合同时钟）与 `node .work/modes-audit.mjs`（16 项：无主参考文案、三模式卡与禁用态、键盘、生涯入口）依赖 `.work/` 下的驱动脚本；`.work/` 被 git 忽略、不随仓库分发，缺失时按 §6.4 的同类脚本自建（Edge headless + CDP + SwiftShader，端口 9388 / 9391）。

---

## 3. 不可动摇的用户口径 / 设计红线

接手后优先读根目录 [`AGENTS.md`](../AGENTS.md)、[`docs/spec/DESIGN_BASELINE.md`](spec/DESIGN_BASELINE.md)、[`docs/ART_DIRECTION.md`](ART_DIRECTION.md)；以下是截至 v1.1 已被用户反复纠偏确认的最高优先级：

1. **手机横屏优先**：一切布局、HUD、触控热区、镜头、验收按 844×390 / 896×414 / 915×412 这类横屏设计。旧“竖屏优先”口径已作废；1080×1920 日志卡只是分享物料。
2. **事件不是 A/B 选择题**：现场问题只在右上角/侧边给警报/工作提示；玩家要亲手做动作（绑扎拖带+棘轮、除锈来回刷、刷漆覆盖、手轮沿圆周转……）。未动手不完成、不收工不回写、跳过按钮禁用。
3. **一切朝 HTML/H5 走（用户 v1.1 再次确认）**：单入口 `demo/index.html` + 原生 CSS + 浏览器 ES Modules + 本地 vendored Three.js + Sculta Rattle OBJ；不转 Unity/原生 App、不引框架、不引 CDN/外链素材、不增加构建步骤。后续升级（2D→3D、NPC 动作、联机界面）先落在现有 HTML Demo 中。
4. **画风与美术风格保持现在一致**：Q 版圆润偏玩具、轻 PBR 柔和光照、奶油/深青/薄荷/珊瑚/橙/黄高饱和色板，主参考《渔力全开 How to Fish》×《求救航空 Mayday Airways》（内部口径；**v1.9 起不在玩家可见 UI 显示参考作品名**）。同一套 `char_*` Sculta 刚体骨架；不给主角加自由布娃娃/软蒙皮；新设备用 Sculta Rattle，按圆角、同色板、功能可解释。
5. **每个人每个岗位必须有明确职责/权限**：六岗 `ROLES` 数据化；每拍任务带 `派工→执行→带班/旁站→验收`；日志/警报/工作站/职责板都从同一数据生成。玩家是实习水手：不独立操作关键设备、不拿船长章/复核章；交接是阿岚填、大副复核、你只盖“值班交接章”；泡面/洗脸是个人休息，不派工不占考核加分。
6. **每个人有同画风 3D 现场模型 + 头顶「名字 + 职位」**：未来联机远端玩家也要走同一模型工厂/岗位身份与名牌契约。角色要能一眼分辨：你橙帽奶白衫、阿岚奶油帽橙衫、老轨橙安全帽+工具袋、大副白安全帽+金肩章、老周黄安全帽+橙背心、船长白顶帽深青帽檐+金帽徽/金肩章。
7. **NPC 按工作作息出现在该待的地方（用户 v1.0 确认）**：不能所有人每个场景站桩。当班在驾驶台/走廊真身出现，现场作业去对应 3D 工位，休班回生活区不站岗；去向写入 `CREW_SCHEDULE` 并让岗位板如实展示。
8. **设备摆放要细节、清晰、不空旷、按现实功能关系（用户 v0.9 确认）**：每个设备有功能角色（承载/固定/安全/耗材/仪表/通信），成组摆放不随机堆箱；NPC 不挡手轮/面板操作热区。
9. **每次新开发前先查 GitHub 开源实现并留痕**：2~3 个真实仓库，写 `docs/RESEARCH_LOG.md`（查了谁、读到什么、本项目采用/拒绝什么）后再动手；检索不可用要如实说明改查官方规范。
10. **建模只用 Sculta Rattle**：所有新 3D 几何一律通过 `tools/build_sculta_assets.py` → Sculta Rattle MCP 的 `compose` 构建并 `inspect` 闭合校验；不用 Blender/手搓 OBJ/Three.js 手写几何替代。CanvasTexture 动态锈层/漆层/电子屏文字与 DOM HUD 属运行时材质，不算几何资产。
11. **模式入口与完全体边界（v1.9 用户确认）**：主菜单提供模式选择界面（生涯可进入 P0 垂直切片；联机/无限为规划态，按钮禁用并写明所需条件，不做假存档/假匹配）；完全体三模式规格以 `docs/GAME_MODES.md` 为准——生涯=单机成长线（实习机工/实习水手起步）、联机=同步最后一次游戏的证书/资历/金钱、无限=同船期匹配池按船型与船龄分档且全员从实习起步。
12. **NPC 微动作与入场过渡（v1.10）**：微动只能以 `composePose` 叠加在 `samplePose` 之上并钳制到 `LIMITS`（新增 `headYawMax 0.30`/`torsoYawMax 0.10` 为上限，不得再放大；手脚通道不参与）；必须为 `actor` 时钟的纯函数（无随机数/`Date`），保持两次运行可复现；不得为微动引入 SkinnedMesh/AnimationMixer/GLTF 动画或放开自由布娃娃；不得遮挡触控热区、不破坏 `camera.project` 名牌链路。
13. **事件卡与触发（v1.11）**：事件只能是「播报卡 + 一键回梗（收到/回个 1/…）」，**不得做成 A/B 选项或任何绕过工位动作的按钮**；抽取必须由 seed 哈希确定性决定（禁 `Math.random`/时间种子/随机概率），条件走 `when` 字段；反应只允许心理 +1~+4 与节目效果，不得影响考核、工资或工位手势；WX-0412 无装备时必须零数值漂移。
14. **生存压力只做软失败（v1.11）**：越界只能在完成工位后判「提前下船」（留底薪、不死亡、不清零、可再跑），不得做永久失败/删档；基线初始值 42/38/72 与全 good 终态 56/47/94、¥7,280 不得改；装备值必须走 `normalizeLoadout` 白名单与预算 ¥150 校验，localStorage 伪造字段一律拒绝或钳制。
15. **元进程与加练（v1.11）**：存档只用 `paochuan90.prep.v1` / `paochuan90.profile.v1` / `paochuan90.save.v1` 三键 + `pc90-muted-v1`；旧快照必须静默迁移不弹错；单项加练不计合同趟数/90 天时钟、工资 ¥0、只解锁 `practice_makes`；标题页 `#btnStart` 一键开局路径保持不变。
16. **全船配员册与人物事件卡（v1.12）**：岗位/职责/配员数据一律进 `demo/src/roster.js`（无 DOM/无随机/无时间；每岗 ≥3 条职责、证书、配员人数、标准配员/常见配置/部分船型/自动化船标签、上级、口癖；`roleId` 只映射现有六名值班核心，不得改 `ROLES` 六键与 `CREW_ROLE_IDS`）。新人物事件卡必须 `who` 指向配员岗位、自动 `effects` 仅加节目效果（不得改疲劳/晕船/心理/考核/工资），`replyEffects` 只加心理 +1~+4；仍禁止 A/B 选项、随机/时间种子，WX-0412 裸基线不得漂移。非核心 13 岗在 3D 立绘补齐前只能以配员册 + 人物卡 + 值班板提示出场，不得声称已有模型或改动 `CREW_SLOTS`/名牌链路。（v1.13 起 13 岗已在独立列队层补齐 3D 立绘，见第 17 条。）
17. **全船 19 岗 3D 列队（v1.13）**：13 个非核心岗通过 `ROSTER_CREW_IDS`/`ROSTER_CAST_IDS` 独立层复用 `CrewActor` 与 `char_*` 刚体骨架，只在角色图鉴部门列队（10/7/2）与配员页「看 3D 列队 →」入口展示；`ROLES` 六键、`CREW_ROLE_IDS`、`CREW_SCHEDULE` 40 条、`CREW_SLOTS` 与八拍主场景 NPC 名单不得改动；列队名牌仍走 `camera.project`（`pointer-events:none`、相邻错层），微动仍走 `composePose` 叠加并钳制在 `LIMITS`（`headYawMax 0.30` / `torsoYawMax 0.10`），纯 actor 时钟无随机；不得用列队 10 人同屏替代正常游玩场景。

---

## 4. 当前目录与关键文件

```text
我的跑船躺平人生/
├─ AGENTS.md                    # 协作约定 + v0.4~v1.15 开发备忘（先读）
├─ README.md                    # 项目总览、版本状态、仓库导航
├─ docs/
│  ├─ HANDOFF.md                # 本文件
│  ├─ DEMO_ACCEPTANCE.md        # 逐版本验收证据、测试实测、边界、85 个实拍图像文件索引（84 JPG + 1 历史 PNG）
│  ├─ RESEARCH_LOG.md           # 每次开发前的 GitHub 调研留痕
│  ├─ GAME_MODES.md             # 完全体三模式规格（生涯/联机/无限，v1.9）
│  ├─ ART_DIRECTION.md          # 美术/骨骼/角色限位红线
│  ├─ ASSET_PIPELINE.md         # Sculta 构建、分组、326 OBJ 清单与缓存坑
│  ├─ spec/                     # 原始概念规格、设计基线、P0 简报、开放问题
│  └─ assets/demo/              # 85 个验收实拍图像文件（84 JPG + 1 PNG；文档用，非运行时）
├─ demo/
│  ├─ index.html                # 唯一入口页（HUD/工作台/角色图鉴/结算等 DOM）
│  ├─ styles.css                # 横屏布局、职责板、名牌、工作台等全部样式
│  ├─ package.json              # version 1.15.0 / type module（仅元信息，无依赖）
│  ├─ src/
│  │  ├─ main.js                # 状态机、DOM 更新、帧循环、投影名牌、工位开关、日志卡
│  │  ├─ game.js                # 纯规则：ROLES、CREW_SCHEDULE、BEATS、TASKS、resolveTask、事件/装备/警告/结局状态机
│  │  ├─ events.js              # v1.11/v1.12 纯数据+纯函数：LOADOUT_ITEMS、VOYAGE_SEEDS、78 张 EVENTS（67 张 who 人物卡）、pickEvent、deriveEnding、ACHIEVEMENTS、PRACTICE_TASKS 配置
│  │  ├─ roster.js              # v1.12 纯数据+纯函数：DEPARTMENTS 三部门、ROSTER 19 岗（职责/证书/配员/上级/口癖）、rankById/cardsForRank/rosterStats
│  │  ├─ crew.js                # CrewActor、crewMaterials、ROLE_TAGS、CREW_ROLE_IDS
│  │  ├─ stage.js               # 主场景 Three 舞台；CREW_SLOTS/CREW_GALLERY；主场景 NPC 可见性
│  │  ├─ work3d.js              # 八个 3D 工位（8/8 动作 3D 化）：场景、手势/射线投影、现场 NPC、镜头
│  │  ├─ actions.js             # Canvas2D 手势回退路径（当前没有节拍使用）
│  │  ├─ audioscape.js          # 零资源 WebAudio 合成、静音持久化、环境底噪/Duck
│  │  ├─ assets.js / materials.js / environment.js / character.js / rigMath.js
│  ├─ assets/models/            # 326 个 Sculta OBJ + index.json（运行时唯一清单；port 51 / work3d 150 / character 37 / ship 19 / cabin 24 / corridor 17 / bridge 15 / engine 13）
│  ├─ vendor/                   # Three.js v0.170.0（本地）
│  └─ tests/                    # game.test.mjs / rig.test.mjs / browser-smoke.mjs / actions-smoke.mjs（另有本地 .work/v111~v114 审计）
├─ tools/
│  ├─ build_sculta_assets.py    # 唯一几何构建脚本（调用 Sculta Rattle MCP）
│  └─ build_android_apk.py      # 离线 APK 构建/签名脚本（aapt2+javac+d8+zipalign+apksigner）
├─ android/                     # 零权限离线 WebView 壳源码与五档图标
├─ release/                     # wode-paochuan-tangping-rensheng-v1.15.0.apk
├─ .taptap/project.json         # TapTap app_id 1206272 非密钥项目绑定
├─ models/                      # 集成冒烟用模型（不参与 Demo 运行时）
└─ .work/                       # 临时脚本/截图/日志/JDK/演示签名（被 git 忽略，不提交）
```

**运行时没有构建产物**：浏览器直接加载 `index.html`、CSS、`src/*.js`、`assets/models/*.obj`、`vendor/three.module.min.js`。修改 JS/CSS 后刷新页面即可（页面加查询串可绕缓存）；修改 OBJ 后也刷新即可。没有 dev server / HMR 依赖。

---

## 5. 核心数据契约（改内容先改这里）

### 5.1 `demo/src/game.js:ROLES`（六岗静态职责/权限）

键：`intern`（你·实习水手）、`chiefEngineer`（老轨·轮机长）、`chiefMate`（大副·甲板部负责人）、`bosun`（老周·水手长）、`ratedSeafarer`（阿岚·值班水手）、`captain`（船长·全船总指挥）。

每项字段：`id,name,title,short,department,supervisor,color,badge,duties[3],authority`。`ROLES` 被 `crew.js`（名牌/配色）、`main.js`（职责板）、`game.js`（任务角色校验）共用。

### 5.2 `demo/src/game.js:CREW_SCHEDULE`（八拍×五人=40 条工作作息）

```js
CREW_SCHEDULE[beatId][roleId] = {
  status: 'onWatch' | 'working' | 'resting',
  place: 'bridge' | 'corridor' | 'engine' | 'deck' | 'rest',
  station: null | 'cargo' | 'steering' | 'separator' | 'maintenance',
  brief: '岗位板短标签',        // 如 '甲板 · 带班绑扎'
  location: '精确岗位地点',     // 如 '驾驶台 · 应急舵机旁站位'
  task: '此刻职责说明'
}
```

- `place` 驱动主场景真身：`Stage._layoutCrew` 只显示 `place === zone`（bridge/corridor）的人；`engine/deck/rest` 不可进入，只由 `#roleBoardNow` 说明去向。
- `station` 驱动 3D 工位现场 NPC：`Work3DStation._showCrewFor(station, beatId)`；`resting` 必须 `place:'rest', station:null`。
- 消费方：`stage.js`（主场景/值守站位）、`work3d.js`（八工位现场 NPC）、`main.js:updateRoleBoardNow`（职责板顶部实时值守行）。
- 改任何 NPC 出现规则，先改此表，再同步 `game.test.mjs` 与 `actions-smoke.mjs` 的逐拍断言。

**当前八拍作息速查：**

| 拍 id | 玩家场景 | 主场景可见真身 | 3D 工位现场 NPC（station） | 其他去向 |
| --- | --- | --- | --- | --- |
| `shift1` 04:00–08:00 绑扎 | bridge | 大副、船长 | 老周（水手长·带班）+阿岚（值班水手·搭手）→ `cargo` | 老轨→机舱主机集控位值班 |
| `storm` 06:10 应急舵机 | bridge | 老轨、大副、船长 | 老轨（轮机长·授权旁站）→ `steering` | 老周→甲板巡查加固；阿岚→甲板警戒传令 |
| `handover` 08:00 交接 | bridge | 阿岚、大副、船长（阿岚用左舷交接位） | —（2D 交接章工位） | 老轨、老周→生活区交班后休息 |
| `meal` 09:00 泡面 | cabin | 无（玩家私人宿舍） | —（2D 泡面工位） | 老轨→机舱值守；大副、船长→驾驶台值守；老周、阿岚→生活区船员休息舱休息/用餐 |
| `shift3` 20:00–24:00 排污阀 | bridge | 老轨、大副、船长 | 老轨（轮机长·授权旁站）→ `separator` | 老周→休班休息；阿岚→甲板夜班巡视 |
| `night4` 00:00–04:00 冷水脸 | corridor | **只出现阿岚**（夜班巡视） | —（2D 冲脸工位） | 老周→休班休息；老轨→机舱夜班；大副、船长→驾驶台夜航 |
| `dawn` 04:00 护栏保养 | corridor | 老周 + 阿岚（走廊前往保养点） | 老周（水手长·带班）→ `maintenance` | 老轨→机舱准备交接；大副→驾驶台保养验收位；船长→驾驶台指挥 |
| `port` 04:30 离泊鸣笛 | ship（整船外景） | 无内部 NPC（不穿帮站船壳） | —（2D 汽笛工位） | 全员在岗分守：船长→离泊总指挥；大副→船首系解缆指挥；老轨→机舱离泊值守；老周/阿岚→甲板解缆带班/搭手 |

### 5.3 `demo/src/game.js:BEATS` / `TASKS`

- `BEATS` 8 项：`id,badge,title,duration,alertAt,scene,task,intro`。`scene`：bridge/cabin/corridor/ship。
- `TASKS` 8 项：
  - `lash_cargo`：action lashing / variant cargo / renderer `'3d'` / title `甲板货箱松动`。
  - `emergency_steer`：action wheel / variant steering / renderer `'3d'`。
  - `handover_stamp`：action stamp（2D）→ 值班交接章（不是船长章）。
  - `meal_pour`：action hold / variant pour（2D），`workType:'personal'`。
  - `separator_valve`：action wheel / variant separator / renderer `'3d'`。
  - `wash_face`：action hold / variant wash（2D），`workType:'personal'`。
  - `rust_paint`：action maintenance / variant rail / renderer `'3d'`（先除锈后刷漆）。
  - `port_horn`：action hold / variant horn（2D）。
- 每项职责字段：`workType`（role/personal）、`department`、`dispatcher`、`executor:'intern'`、`onSite`、`verifier`、`authority`、`alertLine`、`coach`、`broadcast`、`actionLabel` 等。`resolveTask(quality)` 写入结算 summary.actions。
- 评分口径未变：全 good → 考核 6、薪津 ¥7,280、通过；全 rough → 考核 0、¥6,200、软重来；个人休息两项 assessment=0。

### 5.4 `demo/src/crew.js`（角色模型/外观）

- `CrewActor(lib, baseMaterials, roleId)`：内部 `CharacterRig`（`char_*` 24 件刚体骨架，无软蒙皮）+ 角色装备；暴露 `root`（THREE.Group）、`rig`、`labelAnchor`（头顶锚点 z=2.18）、`update(dt, mode)`、`setVisible`。
- 角色外观/调色：`PALETTES`；`crewMaterials` 返回覆盖材质映射；`intern` 用于 `Stage.rig` 第三人称玩家头像（橙帽奶白衫青绿背带裤），阿岚保留原版奶油帽橙衫。`CrewActor` 也允许 `roleId:'intern'`（未来远端玩家可用）。
- 装备挂接（`_addRoleCostume`）：船长 `npc_captain_visor`/`npc_captain_braid`/`npc_epaulettes`；大副白头盔（clone 材质）+金肩章；老轨橙头盔 `helmet-chiefEngineer`+`npc_toolbelt_pouch`；老周黄头盔+`npc_hi_vis_vest`；阿岚默认帽/衣。
- 联机边界：`CrewActor` 无单机状态；`ROLE_TAGS/CREW_ROLE_IDS/ROLES` 纯数据；`Stage.getCrewLabelData()` 输出 `{roleId,name,tag,nx,ny,visible}`，远端只须追加同形状条目并走同工厂模型。**网络层/防冒名/房间同步尚未实现。**

### 5.5 名牌两层（不要混用）

| 层 | DOM id | 内容 | 何时显示 |
| --- | --- | --- | --- |
| 主场景名牌 | `#crewLabels`（`#hud` 内） | 驾驶台/走廊现场 NPC + 第三人称「你」 | `state.mode==='play' && !workOpen && cameraMode!=='photo'`，每帧按 `Stage.getCrewLabelData()` 投影；照片模式/工位/标题/结算/图鉴隐藏 |
| 3D 工位现场名牌 | `#workCrewLabels`（`.ws-stage` 内） | 当前工位 workCrew：老周/阿岚/老轨，带职责后缀 | 仅 `mode==='play' && workOpen && workEngine===work3d`；按 `work3d.canvas.getBoundingClientRect()` 相对层定位，`getCrewLabelData()` 输出 |

名牌胶囊样式 `.crew-tag/.crew-name/.crew-role`，`pointer-events:none`；`--role-color` 来自 `ROLES[roleId].color`。改人物名/职位短标签去 `ROLES`/`ROLE_TAGS`，职责后缀在 `work3d.js:workCrew` 配置的 `tag`。

### 5.6 `work3d.js:Work3DStation`（八工位，8/8 动作 3D 化）

- 场景根：`cargoRoot`（绑扎）、`maintRoot`（保养）、`steerRoot`（舵机）、`sepRoot`（分离器）；都在 `this.world`（rotation.x=-π/2）下。`start(task)` → `_setup` 按 `task.action/variant` 设 root 可见、相机、状态；`_buildCargo/_buildMaintenance/_buildWheels` 在构造时建静态场景。
- `workCrew` 5 个实例配置（构造时建并挂各 root，初始隐藏）：

  | 现场 | roleId | rootName | station | 位置 x,y,z / yaw / scale | tag |
  | --- | --- | --- | --- | --- | --- |
  | 货箱绑扎 | bosun | cargo | cargo | -3.72, 1.16, 0 / π+.20 / .70 | 水手长 · 带班 |
  | 货箱绑扎 | ratedSeafarer | cargo | cargo | 2.02, 1.12, 0 / π-.18 / .66 | 值班水手 · 搭手 |
  | 应急舵机 | chiefEngineer | steer | steering | 3.62, 0.05, 0 / π-.32 / .68 | 轮机长 · 授权旁站 |
  | 油水分离器 | chiefEngineer | sep | separator | 3.55, 0.10, 0 / π-.32 / .68 | 轮机长 · 授权旁站 |
  | 护栏保养 | bosun | maint | maintenance | 4.62, -0.35, 0 / π-.34 / .68 | 水手长 · 带班 |

- `_showCrewFor(station, beatId)`：lashing→`cargo/shift1`；maintenance→`maintenance/dawn`；wheel steering→`steering/storm`；wheel separator→`separator/shift3`；不匹配的全部 hidden；`reset()` 全部 hidden。`update(dt)` 对可见 actor 调 `actor.update(dt,'idle')`。
- 相机（v1.1）：绑扎 fov34 pos(1.55,3.05,8.9) lookAt(-.05,1.25,.05)；保养 fov39 pos(.55,2.72,8.35) lookAt(.62,2.02,0)；舵机 fov36 pos(.42,2.05,8.05) lookAt(.22,1.88,0)；分离器 fov36 pos(.46,2.08,8.20) lookAt(.25,1.86,0)。
- **不要写死屏幕坐标**：所有手势热区通过 `camera.project`/射线动态换算（`_projectLashing/_projectWheel/projectPanelToScreen`）；修改相机或模型位置后必须重跑 `actions-smoke` 真实触摸。
- 动作完成横幅：`main.refreshActionUI` 设 `#wsDoneBanner` 文本为 `✓ 动作到位 · 副/轨已验收`（3D role 任务），缩短后不再被画布右缘裁切；2D 完成徽章在 `actions.js:_drawDoneBadge` 按 verifier 显示 `大副已验收/船长已验收/个人状态调整`。

### 5.7 常见 DOM 入口（`demo/index.html`）

- HUD：`#btnRoles`（📋 岗位职责板）、`#btnSound`（🔊/🔇）、`#btnCamera`（🎥 镜头）、`#btnMenu`（☰）。
- 警报：`#alertRail`、`#alertTitle`、`#alertNeed`、`#alertLine`、`#alertDuty`（职责链）、`#btnOpenTask`、`#btnSkip`。
- 职责板：`#roleBoard`、`#btnRoleClose`、`#roleBoardGrid`（6 卡）、`#roleBoardNow`（v1.0 实时值守行）、`.role-board-foot`。844×390 下必须无滚动（actions-smoke 检查 `scrollH<=clientH+1`），加内容时压缩 CSS。
- 工作台：`#workstation`、`#actionCanvas`（2D）/`#action3dCanvas`（3D）、`#workCrewLabels`、`#wsDoneBanner`、`#wsTitle`、`#wsCoachText`、`#wsDutyChain`、`#wsSteps`、`#wsLiveHint`、`#wsMeterFill`、`#wsPercent`、`#btnTaskDone`。
- 结算/图鉴：`#logCardImage`、`#galleryTabs`、`#galleryInfo`、`#characterActions button[data-rig]`。
- 调试 API：`window.__poachuan.state`（mode/session/workOpen/workEngine/actions/work3d/stage/galleryRig…）、`startRun`、`skipBeat`、`openWorkstation`、`closeWorkstationToBridge`、`finishTask`、`openGallery`、`setGalleryTab`、`cycleCamera` 等，见 `main.js` 末尾 export。

### 5.8 `demo/src/roster.js`（v1.12 全船配员 19 岗）

- `DEPARTMENTS`：`deck` 甲板部 / `engine` 轮机部 / `catering` 事务部（name/en/note）。
- `ROSTER`：19 项 `{ id, title, short, en, dept, level, cert, berth, manning, optional, supervisor, roleId, color, quote, duties[3], authority, note? }`；`level` 为 管理级/操作级/支持级；`manning` 为 标准配员/常见配置/部分船型/自动化船；`optional:true` 共 4 岗（carpenter、welder、eto、steward）。
- `roleId` 映射 6 名值班核心（`captain/chiefMate/chiefEngineer/bosun/ratedSeafarer/intern`）；其余 13 岗 `roleId:null`。
- 导出：`ROSTER_IDS`、`rankById(id)`、`rosterByDept(deptId)`、`crewNameForRank(rankId)`、`cardsForRank(rankId)`（`EVENTS.filter(e => e.who === rankId)`）、`rosterStats()`（`{ total:19, byDept:{deck:10,engine:7,catering:2}, optional:4, named:6, cards:67 }`）。
- `events.js` 的 `EVENTS` 78 张中 67 张带 `who`（配员岗位 id）；11 张通用卡无 `who`；`game.js` 事件日志项带 `who`（旧快照缺省 null）。新增人物卡自动 `effects:{meme:1}`、`replyEffects:{sanity:+1~+4}`。
- 后续补 3D 立绘时：在 `CREW_SLOTS`/`CREW_GALLERY` 与 `CREW_SCHEDULE` 增岗会牵动 `rig.test`/玩家作息断言与第三视角热区，需同步更新测试与验收，不要只加模型不改数据。

---

## 6. 美术与资产管线（Sculta Rattle）

### 6.1 命令与缓存坑

```powershell
# 全量构建（耗时较长，所有 326 个走缓存/校验）
& 'D:\tools\sculta-rattle\.venv\Scripts\python.exe' -u 'D:\C_Migration\Documents\Trae-CN\default\paochuan-90-days\tools\build_sculta_assets.py'

# 只新增/重建指定 id（修改了同 id 定义必须加 --force 才重编缓存）
& 'D:\tools\sculta-rattle\.venv\Scripts\python.exe' -u 'D:\C_Migration\Documents\Trae-CN\default\paochuan-90-days\tools\build_sculta_assets.py' --only work_steer_floor work_steer_wall --force

# 只按前缀：--only npc_ / work_ / char_ ...
```

- 脚本缓存：`D:\tools\sculta-rattle\models\.sculta_p0_demo_cache.json`。如果新增资产后用了小范围 `--only` 且报 `missing metadata for <name>`，先跑一次覆盖所有新资产的 `--only work_`（不带 force）或全量补齐缓存；修改同 id 定义不加 `--force` 会仍输出旧 OBJ。
- 产物：Sculta 原始输出在 `D:\tools\sculta-rattle\models\assembly-*.obj`；Demo 用 OBJ 在 `demo/assets/models/<id>.obj`；运行时清单 `demo/assets/models/index.json`（id/group/material/color/dims/triangles/bytes）；构建脚本复制 OBJ 原样，不改顶点。
- 每个模型必须 `sculta_inspect` 闭合通过（脚本会校验 `solid=True`）；不要手写 OBJ/STL 或使用 Three.js 手搓几何替代。
- 注意 `round_box` 的圆角半径必须小于最小边长一半（曾因 `work_hi_vis_vest` 等半径过大报错调整）；新增几何后以构建日志为准。

### 6.2 当前资产规模（v1.15，以 `index.json` 为准；角色重雕不改分组数量）

| 分组 | OBJ 数 | 说明 |
| --- | ---: | --- |
| `character` | 37 | 原 `char_*` 24 件（刚体分段骨架/货箱/舞台地板等）+ v0.8 岗位装备 6 件：`npc_captain_visor`、`npc_captain_braid`、`npc_epaulettes`、`npc_safety_helmet`、`npc_hi_vis_vest`、`npc_toolbelt_pouch` + v1.13 岗位装备 7 件：`npc_chef_toque`、`npc_apron`、`npc_welding_mask`、`npc_welding_lens`、`npc_bow_tie`、`npc_steward_tray`、`npc_shoulder_radio`（全船 19 岗立绘/列队） |
| `ship` | 19 | 整船外观（v1.6 重建：船壳/上建/圆角集装箱/救生艇/船首护栏/锚/绞缆机/旗杆等） |
| `engine` | 13 | 机舱剖面机械 |
| `bridge` | 15 | 主驾驶台空间（v1.7 新增双筒望远镜） |
| `corridor` | 17 | 走廊（v1.7 新增灭火器/救生圈/值班公告板等 6 件） |
| `cabin` | 24 | 宿舍（v1.7 新增挂钟/搁板书/圆凳/台灯等 8 件） |
| `port` | 51 | 3D 离泊港区（v1.6 36 件 + v1.7 15 件：五座高杆灯/三辆集卡/储罐罐区/仓库雨棚与通风帽/北堆场） |
| `work3d` | 150 | 八个 3D 工位的设备与环境细节（v0.4 绑扎/保养、v0.5 双 3D 手轮、v0.9 细节、v1.1 现场背景、v1.2 交接桌、v1.3 泡面桌、v1.4 盥洗区、v1.5 汽笛台） |
| **合计** | **326** | **306,488 三角面 · 11,904,275 B（约 11.35 MiB）OBJ**（character 31,750 / ship 47,744 / port 77,062 / work3d 107,860 …） |

`tools/build_sculta_assets.py` 中相关列表：`CHAR` / `SHIP` / `ENGINE` / `BRIDGE` / `CORRIDOR` / `CABIN` / `WORK3D` / `NPC` / `DETAIL` / `HANDOVER` / `MEAL` / `WASH` / `HORN` / `PORT`，最后 `ASSETS = ... + PORT`。每个 `asset()` 带中文 `note` 说明功能；`port` 组在 `Stage` 里不投阴影。

### 6.3 运行时材质与 CanvasTexture（不是几何）

- `demo/src/materials.js` 按 OBJ 的 `usemtl` 色键分配 PBR 材质（奶油/船壳橙/容器青/珊瑚/深青/黄绿等）。
- `work3d.js` 的护栏底板锈/漆贴图（1024×512 CanvasTexture，按 UV 投影擦除/覆盖）与油水分离器电子屏（Canvas 文本 15→5ppm）是运行时动态材质，不要误当成模型资产。
- 3D 完成后横幅是 DOM `#wsDoneBanner`，不是模型；2D 完成徽章是 Canvas 绘制。

### 6.4 手持/实拍脚本（.work 下，不提交）

- `.work/action-probe.mjs`：起 title→startRun→等首拍警报，存 `.work/action-shots/01-alert-rail.png`、`02-workstation-lashing.png`（当前 `?` URL 端口 8765；Edge headless DPR1.5 844×390）。
- `.work/role-board-shot.mjs`：首拍打开职责板截 `v07-role-board.png`。
- `.work/crew-shot.mjs`：走到夜班走廊/角色图鉴截 `v08-corridor-crew.png`、`v08-crew-gallery.png`。
- `.work/station-shots.mjs`：直接跳四个 3D 工位截 `v09-cargo/steering/separator/maintenance.png`（不完成，仅初态）。
- `.work/work3d-drive.mjs`（绑扎全流程）、`.work/work3d-maint-drive.mjs`（除锈→刷漆）、`.work/work3d-wheels-drive.mjs`（舵机+排污阀）用真实触摸跑完并存 `w3d-*` 中/完成图；均在 `.work/action-shots/`。
- 转换/更新文档实拍：Python PIL 读 `.work/action-shots/*.png` → `docs/assets/demo/*.jpg`（1266×585，quality 88）；`docs/assets/demo/` 现 **85 个图像文件（84 JPG + 1 PNG `p0-log-card.png`）**。v1.12 新增 `.work/v112-audit.mjs`（15 项，输出 `v112-roster-top/roster-bottom/crew-event/roleboard/roster-915.png`，5 张全部转 JPG）；v1.11 的 `.work/v111-audit.mjs`（29 项，输出 `v111-*.png`，文档取 9 张）。v1.7–v1.10 常用脚本：`.work/view-audit.mjs`（标题/整船/六页图鉴）、`.work/port-audit.mjs`（港区四机位）、`.work/handover-shot.mjs`（交接章真实触摸）、`.work/v18-shots.mjs`（帮助/续玩/结算）、`.work/flow-audit.mjs`（26 项流程）、`.work/modes-audit.mjs`（16 项模式界面）、`.work/micro-audit.mjs`（8 项 NPC 微动作/入场过渡，输出 `v110-micro-bridge.png`/`v110-micro-workstation.png`）。注意 `.work/` 被 git 忽略、不随仓库分发。
- v1.15 使用 `.work/capture_v115.mjs` 重拍桌面 1920×1080 与手机 844×390 关键画面，再由 `.work/convert_v115_shots.py` 输出 10 张 `p0-v115-*.jpg`；本次实拍无控制台错误，转换后目录实测 85 个图像文件。

---

## 7. 测试说明与当前证据

### 7.1 测试清单

| 脚本 | 当前结果 | 覆盖 |
| --- | --- | --- |
| `demo/tests/game.test.mjs` | 通过（原断言全保留 + v1.11～v1.13 断言块；v1.15 回归通过） | 8 拍/8 任务、无 options、good/rough/mixed 数值；六岗 ROLES；职责链/实习生从不验收；`CREW_SCHEDULE` 40 条与逐拍名单；v1.11：预算/归一化/事件形状/六结局/成就/同 seed 确定性与不同 seed 差异/一键回梗一次/消耗品/耳塞 55 下限/防滑鞋 -3/三阈值 soft fail/警告分级/legend 装备局/单项加练/快照往返与伪造钳制/旧快照迁移 |
| `demo/tests/rig.test.mjs` | **55,542 assertions** | 步态/动作关节限位、角色骨骼数学、v1.10 微动叠加不越界/俯仰通道保留/入场平滑单调 |
| `demo/tests/actions-smoke.mjs` | **46/46 passed**（Edge headless SwiftShader，CDP 真实触摸） | 真实启动/标题/8 拍 8 动作全 good（8/8 均为 Sculta 3D 工位，真实投影触摸全部通过）；职责板六卡+无滚动+实时值守行；逐拍主场景真身/名牌与作息；货箱绑扎工位老周+阿岚现场；应急舵机/分离器只有老轨（轮机长·授权旁站）；保养只有老周（水手长·带班）；完成前/收工前不算分、收工后结算；对话/音效（AudioContext running、静音阻断、恢复、17 类音效命中、water/horn 循环、结束 openLoops=0、无 console error）；日志卡 PNG；再跑复位 |
| `.work/v111-audit.mjs`（不随仓库分发） | **29/29 passed** | v1.11：标题「上船准备」/预算 ¥150/6 种子/7 装备、超预算置灰拒绝、出发落装备；事件卡位置/一键回梗/无 A/B 选项；第一人称相机漂移 <0.3、NPC 变换有限；第三人大副/船长/阿岚/玩家 `intern` 可见且名牌在屏内；真实触摸 ▲ 前行 `y -0.12→0.594`；行走键/跳班键/补给按钮不重叠；截图模式隐藏事件卡；补给面板用能量棒；警告条 3 chips；结算结局/记录；档案 8 成就/记录/4 练习；单项加练结算；915×412 布局；无 console error |
| `.work/v114-audit.mjs`（不随仓库分发） | **14/14 passed** | v1.15 回归：标题 P0 v1.15 + 虚构声明 + 航海手记；固定摇杆 knob 58px / 加速 / 环顾层 / 无旧 btnBack；死区 4px 不触发；轻推/满推模拟量与页面内 rAF 峰值采样（满推实测峰值 1.04）；松手回弹、短暂惯性滑行后停止；横移阻尼转向 ±π/2 + 后退；二指加速实测峰值 1.46 + 镜头微晃 1.35；二指摇杆+环顾相机移动（camX 1.08→0.38）；视角限位 ±0.62 / -0.22..0.26；键盘 W 0.92 / Shift 1.46 / D 横移；`step` 音效与震动；转屏/暂停释放输入；无 console error |
| `.work/v113-audit.mjs`（不随仓库分发） | **17/17 passed** | v1.13：326 模型 / 37 character / 14 配员列队演员 + 5 核心；标题 P0 v1.15（v1.15 回归）；默认核心视图（5 NPC + intern 行走）；`#crewDeptTabs` 4 tab 布局；甲板 10 / 轮机 7 / 事务 2 列队与装备挂接（大厨帽/围裙、焊工面罩+薄荷镜片、大台领结/托盘、对讲机、安全帽+工具袋）；微动峰值 head 0.22 ≤ 0.30 / torso 0.084 ≤ 0.10；名牌错层在屏内且 `pointer-events:none`；切回核心恢复；配员页 19 卡 + 三部门「看 3D 列队 →」直达；915×412 无溢出；无 console error |
| `.work/v112-audit.mjs`（不随仓库分发） | **15/15 passed** | v1.12：标题 P0 v1.12；运行时 19 岗/三部门/optional 4/named 6/cards 67；档案默认页仍 8 成就+4 加练；配员页 19 卡·三部门 10/7/2·汇总计数；全部职称（三副/三管/二副/二管/大管/ETO/木工/舵工/焊工/大厨/大台/值班机工/实习机工/实习水手）齐全；每卡职责×3+配员标签+人物卡；6 名核心在船、4 岗特殊标签；844×390 内滚动到底到 steward 并可切回；WX-0412 首卡 bosun 老周·帽子贴纸、一键回梗生效锁定；值班板指向 19 岗；915×412 两列无溢出；无 console error |
| `.work/micro-audit.mjs`（不随仓库分发） | **8/8 passed** | v1.10：入场 `fade` 0.039→1 与头部 `-0.15→-0.02` 回正；驾驶台 NPC 头部 yaw 摆动 0.22 rad 在限位内（最大头 0.20 / 躯干 0.07）；基础俯仰 `headX ≤ 0.032` 未放大；名牌 opacity 回 1；工位老周 0.1168 / 阿岚 0.2184 rad；换拍后 `enterT=0.05 fade=0.039` 重启入场；无 console error |
| `.work/flow-audit.mjs`（不随仓库分发） | **26/26 passed** | 操作帮助、断点续玩与刷新恢复、90 天合同时钟、完成态进度 100%、结算清存档、放弃断点 |
| `.work/modes-audit.mjs`（不随仓库分发） | **16/16 passed** | 玩家可见 UI 无主参考文案、三模式卡与禁用态、文案覆盖、844×390 布局无溢出、Esc/M 键、生涯入口、`btnStart` 兼容 |
| `demo/tests/browser-smoke.mjs` | **44/44 passed**（单独运行） | 844×390 横屏整体布局、手指/鼠标、HUD、警报在右列不挡中心、角色图鉴六页/第三人称、暂停/Esc/切后台释放输入、第三人称 `你/实习水手`+当班大副+船长名牌（无老轨）、3D 绑扎真实手势、多尺寸/竖屏旋转、重开复位；无 console error |

### 7.2 最近一次日志摘要

- `.work/actions-smoke-v115f.log`：`ACTIONS SUMMARY 46/46 passed`、`EXIT=0`；8 项动作、职责链、作息、音效、结算与再开复位全部通过，无控制台错误。
- `.work/browser-smoke-v115b.log`：`SMOKE SUMMARY 44/44 passed`、`EXIT=0`；844×390 / 915×412 / 896×414 横屏、摇杆与输入生命周期、3D 工位、图鉴和旋转降级全部通过，无控制台错误。
- `.work/v113-audit-v115.log`：**17/17**；`.work/v114-audit-v115g.log`：**14/14**；`game.test` 通过、`rig.test` **55,542 assertions passed**。
- `docs/assets/demo/`：**85 个图像文件**（84 JPG + 1 历史 PNG）；v1.15 新增标题/驾驶台/绑扎/第三人称/两部门列队/整船与三张手机横屏图共 10 张。
- 远程主提交 `811ba5d8986c983c2496812d953cc3fd578e3283` 已做全新浅克隆：`game.test` / `rig.test` 通过，326 OBJ / 85 图 / APK 2,936,069 B 与本地一致；GitHub API blob `e35d4a1dc35446c2fb82f8e30d2a96e0e224ab05` 完整下载后 SHA-256 同为 `9A3CB01925FE82FF94531C2E4C16517891683A868F86C3D620BAC253AD86ABFE`。
- 浏览器测试与截图依赖本地 HTTP 服务；本轮用 `Start-Job` 在同条命令内启动、探测 200、执行并在 finally 停止，避免后台服务被工具清理。

### 7.3 已知测试/运行注意点

1. **并行跑浏览器测试会偶发超时**：只跑 `browser-smoke` 单独一次即可；不要以 actions 与 browser 并行失败的 rig carry 当作产品回归。
2. **SwiftShader 慢**：整套 actions 数分钟；driver 脚本与真机不同，不代表真机帧率。Edge headless 用独立 `--user-data-dir=.work/edge-*` profile，脚本 finally `edge.kill()`；不要杀用户 GUI Edge。
3. **browser-smoke 的第三人称名牌查询**曾用全页 `.crew-tag:not(.hidden)`，可能把关闭后仅图层隐藏的 workCrew 子节点也读进 tags；产品显示由 `#workCrewLabels.hidden`/`#crewLabels.hidden` 控制、实际不显示。若要收紧测试可改成 `#crewLabels .crew-tag:not(.hidden)`，但改后请单独复跑 browser-smoke。
4. **Sculta `--only` 缓存坑**见 §6.1。
5. **文档是 UTF-8 无 BOM**；编辑中文后确认编码。PowerShell 重定向或 Python 写文件需显式 UTF-8。
6. **`git push` 偶尔 `Recv failure: Connection was reset`**：可重试；持续失败时前几轮成功用 GitHub Git Data API（blobs→trees→commits→refs）兜底且提交 SHA 与本地一致；不要把 token 写进仓库/日志。
7. `.work/`、`.artifacts/`、`.work/edge-*`、日志与临时驱动均不提交；只提交 `demo/`、`tools/`、`docs/`、`README/AGENTS` 等。

---

## 8. 当前边界 / 尚未完成（诚实清单）

1. **八项动作已全部 3D 化（v1.2–v1.5）**：Canvas2D 手势层（`demo/src/actions.js`）仅作代码回退路径，当前没有任何节拍使用；八工位均有 Sculta 3D 场景、现场 NPC 与头顶职责牌（泡面为个人休息，无 NPC）。
2. **NPC 只有 Idle + 微动作；全船 19 岗均有立绘，但 13 个非核心岗只进图鉴列队**：v1.13 已给 13 个非核心岗补 `CrewActor` 同画风立绘 + 7 件 Sculta 岗位装备，在角色图鉴部门列队（10/7/2）中有弧形站位、`look/scan/nod/attend` 微动与错层名牌；八拍主场景仍只按 `CREW_SCHEDULE` 显示 6 名值班核心（`CREW_SLOTS` 未动），13 岗**未进入实时作息/无专属交互动作/无跨房间行走**；v1.10 已给驾驶台/走廊/十名工位 NPC 加 `look/scan/nod/attend` 轻微偏航/俯仰（叠加在 idle 上、限位内、纯时间函数），换拍/进工位有 0.42s 转身 + 名牌淡入；仍**没有跨房间行走路径/位移插值**，也不与玩家做视线追踪/递工具交互；手持道具与工位设备没有物理联动。
3. **可进入空间有限**：P0 主场景只有驾驶台/走廊/宿舍（图鉴/验收另有整船/机舱/舞台等视图）；机舱、船首/甲板其他位置、船员休息舱不是可走进去的场景，所以 `CREW_SCHEDULE` 里这些去向只在岗位板文字说明，**不显示真身**；整船外景 `port` 故意不显示内部 NPC，避免穿帮。
4. **联机未实现**：`CrewActor`/`getCrewLabelData`/`ROLE_TAGS` 契约已留好，但无 WebSocket/服务器权威同步/远端玩家移动插值/防冒名/房间匹配。未来联机时远端玩家必须走同一 ROLES/模型工厂/名牌。v1.9 起主菜单提供模式选择界面（生涯可进入；联机/无限为规划态，按钮禁用并写明所需条件，不做假存档/假匹配），完全体三模式规格见 `docs/GAME_MODES.md`。
5. **APK 已打包，真机安装仍未验收**：离线 Android WebView APK v1.15.0 已入库并完成包信息、资源、zip 与 v2/v3 签名校验；本机无 emulator/system image，尚未在 Android 真机/模拟器验证 WebGL、横屏方向锁、触控、音频解锁、返回键、断点续玩、帧率与发热。TapTap CLI 已配置并上传 v1.14 H5 草稿，尚未提审/发布；bilibilitoy 打包与许可证仍待确认。
6. **音频**：零资源 WebAudio 合成，无 BGM/语音/外置文件；静音持久化 `localStorage['pc90-muted-v1']`；真机音量平衡/蓝牙/静音键未人耳验收；短声部计数随操作时序略变（约 268–270，17 类齐全、循环清理已测）。
7. **内容量/数值**：8 拍垂直切片 + v1.11 的 7 件装备/6 种子/6 结局/8 成就/4 加练 + v1.12 全船配员册 19 岗与 **78 张事件卡**（67 张人物卡绑定岗位，41 张新卡）；15 分钟完整节奏、岸上卡片流/P1/P2/P3 未做；**13 个非核心岗已有 3D 立绘/部门列队/岗位微动（v1.13），但尚未进入八拍实时主场景、无专属交互动作**；事件卡仍是**单机确定性播报**（无服务器推送、无玩家间互动、回复只影响心理与节目效果），并非联机事件；数值（+6/¥7,280、装备与事件回复值）待试玩校准。
8. **其他**：渲染/UI 以 844×390 为最紧验收尺寸（v1.11 增测 915×412 准备弹层），更高/更窄横屏由 CSS/Stage 适配回归覆盖，但更多机型待测；没有遥测/上传，`localStorage` 存已跑船期数（`paochuan90.runs.v1`）、断点快照（`paochuan90.save.v1`，v1.11 含事件/装备/消耗品字段）、上船准备（`paochuan90.prep.v1`）、航海档案（`paochuan90.profile.v1`）与静音标志。

---

## 9. 下一步建议（按优先级）

0. **（已完成，v1.13）13 个非核心岗 3D 立绘 → 部门列队/站位/微动作 → 配员页直达**：`build_sculta_assets.py` 新增 7 件岗位装备（`npc_chef_toque/npc_apron/npc_welding_mask/npc_welding_lens/npc_bow_tie/npc_steward_tray/npc_shoulder_radio`）；`crew.js` 增 `ROSTER_CREW_IDS/ROSTER_CAST_IDS/crewIdentity()` 与 13 岗衣色/着装；`stage.js` 增 `rosterNpcs` 独立层、`ROSTER_LINEUP` 弧形列队、`ROSTER_CAMERA`、`ROSTER_MICRO`；`main.js/index.html/styles.css` 角色图鉴 `#crewDeptTabs` 四档 + `#galleryCrewLabels` 错层名牌 + 配员页「看 3D 列队 →」；全库 326 OBJ / 305,222 tris / 11,848,680 B（character 37）；`ROLES` 六键 / `CREW_ROLE_IDS` / `CREW_SCHEDULE` / `CREW_SLOTS` 零改动；`game.test` 增 v1.13 断言、`rig.test` 55,542、`v113-audit` 17/17、`actions-smoke` 46/46、`browser-smoke` 44/44。
0a. **（已完成，v1.12）全船配员册 19 岗 → 人物事件卡 78 张 → 航海档案配员分页**：`roster.js`（三部门 19 岗/职责/证书/配员/上级/口癖/在船映射）+ `events.js` 追加 41 张人物卡（67 张 who 卡，全部自动效果仅节目效果 +1）+ `main.js/index.html/styles.css` 档案分页/值班板提示/事件卡岗位标签；`game.test` v1.12 断言、`v112-audit` 15/15 与全量回归通过。下一步可做：为 ETO、三副、三管、二管、大管、大厨/大台/木工/焊工/舵工/值班机工等 13 岗逐步补 3D 立绘与站位/微动作（复用 `CrewActor` 与 `CREW_SLOTS`，注意第三视角热区与名牌不重叠）、继续扩充人物卡到 100+ 并给每个种子加权专属人物事件。
0b. **（已完成，v1.11）生存压力软失败 → 开局构筑+船期种子 → 元进程 → 37 张确定性梗事件卡**：`events.js` + `GameSession` 警告/软失败/装备被动/消耗品/一键回梗/六结局/8 成就/4 单项加练；`main.js` 上船准备/航海档案/随身补给三弹层 + HUD 事件卡/警告条；`game.test`、`v111-audit` 29/29、五项回归全过。后续可做：事件池扩到 74 并给不同种子加权专属事件（保持 seed 哈希确定性）、成就与联机档案打通。
1. **（已完成，v1.2–v1.5）八项动作全部升级为 Sculta 3D 工位并纳入现场 NPC**：交接章/泡面/洗脸/汽笛四工位已 3D 化，8/8 完成；后续新增工位仍走 Sculta Rattle + 更新 `index.json`/资产计数/文档 + actions-smoke 真实触摸与截图。以下子项保留作历史索引：
   - 值班交接章：值班室/驾驶台桌、真实 3D 交接记录簿与值班交接章、阿岚在旁填写交接/大副复核、头顶职责牌；保留“你只代盖交接章、不拿船长章”。3D 盖章手势与 2D 保持同样评分。
   - 泡面注水：茶水间/生活区桌、水壶/泡面杯、老周/阿岚休息状态在附近（或玩家个人休息，不强行布置 NPC），注水保持真实按住手势。
   - 冷水洗脸：走廊/盥洗区 3D 水龙头/冷水阀/镜面；夜班阿岚巡视可见（走廊已存在），玩家在盥洗区。
   - 离泊鸣笛：驾驶台/船首 3D 汽笛拉环/铜汽笛与蒸汽效果、船长下令/老轨见证现场；外景仍保持不穿帮。
   - 每次新增几何走 Sculta Rattle + 更新 `index.json`/资产计数/文档；更新 actions-smoke 真实触摸与截图。
2. **（已完成，v1.10）NPC 岗位微动作**：`look/scan/nod/attend` 叠加在 idle 上并钳制到 `headYawMax 0.30`/`torsoYawMax 0.10`，工位与驾驶台/走廊按人配置；仍未做「递工具/指向具体面板」的 IK 接触动作。
3. **（部分完成，v1.10）跨拍过渡**：换拍/进工位已有 0.42s 转身回正 + 名牌 `fade` 淡入；跨房间行走路径仍未做（若做需保持横屏触控热区与性能，别引入自由布娃娃）。
4. **扩场景前的判断**：若做机舱/休息舱可走，需同步扩展主 Stage 布局与 `CREW_SCHEDULE.place` 可见性；否则继续用岗位板如实说明。
5. **APK 真机验收 / TapTap 同步**：先把仓库 `release/` 的 v1.15.0 APK 装到 Android 7.0+ 真机，验 WebGL、横屏、触控热区、音频、返回键、断点续玩与帧率；再按用户授权重传 TapTap v1.15 H5 包和商店图，并进行提审/发布。bilibilitoy 打包与许可证另待确认。
6. **联机阶段**：再引入房间/工位槽/班次级同步；角色 avatar 与名牌统一走 `ROLES` + `crewMaterials/CrewActor` + 头顶名牌投影，避免远端画风不一；鉴权/昵称审核先于匹配。
7. **完全体三模式**：按 [`docs/GAME_MODES.md`](GAME_MODES.md) 推进——生涯先补专业/起点与资历晋升界面，联机先定证书/资历/金钱同步协议与服务端存档签名，无限先定 `voyageId + shipType + shipAgeBand` 匹配键与统一实习起步；P0 的 `#modeSelect` 已把三个入口摆上主菜单。

---

## 10. 近期提交记录（Git）

```text
（v1.15）docs: record v1.15 release verification and handoff          # 本提交（git log -1 校验）
811ba5d 2026-12-26 feat: ship v1.15 cozy storybook art and offline Android APK
aae6b02 docs: add GitHub clone onboarding quickstart to handoff
70431ba docs: fix v1.12 handoff docs commit hash
1dbcc8a 2026-12-24 docs: record v1.12 commit hash in handoff
（v1.12）docs: fix v1.12 handoff docs commit hash                   # 本提交（git log -1 校验）
ea4109b 2026-12-24 feat: add full ship manning roster and 41 crew event cards
fb5960a 2026-12-24 feat: add survival pressure, loadout budget, voyage seeds, meme events and achievements
ab9e2df docs: record v1.11 commit hash in handoff
e28cf04 2026-12-24 上午 docs: record v1.10 commit hash in handoff
cbe495b 2026-12-24 上午 feat: add NPC post micro-motions and entrance fade transitions
6d9ee64 2026-12-23 上午 feat: hide art-reference card and add three-mode select
253b0d7 2026-12-23 上午 docs: record v1.9 commit hash in handoff
bba1e80 2026-12-23 上午 feat: add guided help, checkpoint resume and advancing 90-day contract clock
798547b 2026-12-23 07:52 feat: align gameplay/HTML wording and add 30 Sculta detail props with staging fixes
7f4a63e 2026-12-23 07:15 feat: add creased smooth normals and rebuild ship with 3D departure harbour
2553a6c 2026-12-23 02:43 feat: add on-site crew to steering separator and maintenance stations
cf0639d 2026-12-23 02:03 feat: drive NPC presence by crew work-rest schedule and posts
be330eb 2026-12-23 01:34 feat: add realistic equipment detail and bridge-floor crew staging
f715a6b 2026-12-23 00:44 feat: add consistent 3D crew models and overhead name-role tags
a7e2fe1 2026-12-23 00:20 feat: add role duty chains and crew responsibility board
27c3b83 2026-12-22 23:49 feat: add procedural WebAudio feedback for all hands-on actions
```

前序版本（v0.1–v0.6）在 git 历史与 `README.md`/`docs/DEMO_ACCEPTANCE.md` 中；远端 `origin/main` 应指向最新提交。接手后改完记得同步更新：`README.md` 当前状态、`demo/README.md`、`docs/DEMO_ACCEPTANCE.md`、`AGENTS.md`、`docs/RESEARCH_LOG.md`（先调研再写代码）、必要时 `docs/ASSET_PIPELINE.md`、截图与测试日志。

---

- [x] v1.14 第三人称手感与操作摇杆：固定左虚拟摇杆（模拟量/死区/回弹）+ 右手拖动环顾（限位平滑）+ 按住加速 + 惯性/转向阻尼/横移/自由行走 + 脚步音效/镜头微晃/触感 + WASD/Shift + 加载手记 6 条 + 虚构航次声明；`.work/v114-audit.mjs` 14/14、`actions-smoke` 46/46、`browser-smoke` 44/44、实拍 `p0-v114-third-controls.jpg` 见 §0 v1.14 导读与 §7。
- [x] v1.13 全船 19 岗 3D 立绘（13 非核心岗 + 7 件新 Sculta 岗位装备，character 37 / 全库 326 OBJ / 305,222 tris）；角色图鉴 `#crewDeptTabs`（核心 6 / 甲板 10 / 轮机 7 / 事务 2）+ `#galleryCrewLabels` 错层名牌 + 配员页「看 3D 列队 →」；`ROLES` 六键 / `CREW_ROLE_IDS` / `CREW_SCHEDULE` / `CREW_SLOTS` 零改动；`game.test`、`rig.test` 55,542、`.work/v113-audit.mjs`、`actions-smoke` 46/46、`browser-smoke` 44/44 与实拍 `p0-v113-*.jpg` 见 §0 v1.13 导读与 §7。

## 11. 交付核对清单

- [x] v1.2–v1.15 全部提交已落到本地 `main` 并推送 `origin/main`（v1.15 功能提交 `811ba5d8986c983c2496812d953cc3fd578e3283`，交接回填提交见 `git log -1`）；最终核验要求 `HEAD == origin/main`、`git status --short` 无输出。`.work/`、JDK、临时审计脚本与演示签名私钥均未入库。
- [x] 本地 HTTP 服务已实测返回 200（本轮最终截图使用 `http://127.0.0.1:8786/`；上手示例端口为 8765）；纯 HTML Demo 可直接试玩。
- [x] `node demo/tests/game.test.mjs`、`rig.test.mjs`（**55,542**）通过。
- [x] **GitHub 全新克隆可接手**（2026-12-26 实测主提交 `811ba5d`）：`git clone --depth 1 https://github.com/42131-ship/paochuan-90-days.git` 后仓库含 `demo/` 可玩代码、326 个 OBJ、85 个实拍图像文件（84 JPG + 1 PNG）、`android/`、构建脚本与 APK；克隆目录内 `game.test` 与 `rig.test`（55,542）直接通过，APK 2,936,069 B 且 SHA-256 与本地一致。`.work/` 按设计不入库（§6.4 自建）。
- [x] `actions-smoke.mjs` **46/46**（v1.15 基线数值不变）、`browser-smoke.mjs` 单独 **44/44**、`.work/v113-audit.mjs` **17/17**、`.work/v114-audit.mjs` **14/14**；历史证据保留 `flow-audit` 26/26、`modes-audit` 16/16、`micro-audit` 8/8、`v111-audit` 29/29、`v112-audit` 15/15。
- [x] 326 个 Sculta OBJ 全部在 `demo/assets/models/` 并与 `index.json` 一致（306,488 tris / 11,904,275 B，character 37 / port 51 / work3d 150）；85 个实拍图像文件（84 JPG + 1 PNG `p0-log-card.png`）在 `docs/assets/demo/`，其中 v1.15 新增 10 张 `p0-v115-*.jpg`。
- [x] 设计口径、调研留痕、验收记录、资产说明、DEMO README、完全体模式规格、Android 构建说明与本交接文档齐备；本交接文档已刷新到 v1.15 真实提交、测试、截图与远程下载校验状态。
- [ ] 正式发布前确认许可证选择与 bilibilitoy 打包方案（待用户；TapTap CLI 已配置，见下条）。
- [x] TapTap 应用创建与项目绑定（2026-12-25）：《我的跑船躺平人生》app_id **1206272**（developer 489018 / starxin的工作室，simulation / h5 / is_level=false），`.taptap/project.json` 已绑定并实测 `live_status=completed`。
- [x] TapTap H5 主包体上传与绑定（2026-12-25）：`.work/h5-dist`（345 文件 / 12.6 MB，干净目录）→ h5VersionId **968375** / artifactId 423327 / zip 2,811,627 B / screenOrientation 0；`app select-package` 绑定 main（revision 1578878），`list-packages` 回读 main=`{"h5_version_id":"968375","kind":"h5"}`。
- [x] TapTap 商店资料与资质草稿（2026-12-25）：`icon`（1024 PNG）/ `screenshots` 6 张 1920×1080 / `banner_4` 1920×1080 / `square_promo_image` 1440×1440 / `description` / `promotion_material_type=BANNER_4` / `promotion_text` / `developer_message` / `author_name` 已保存（9 项 `stale=[]`，`analyze-status` blockers=[]）；`app_features`（不联网/无内购/无 AI 内容/无 IP/预约）、`ai-declaration`（未接入，已保存）、`age_grade=12`（已保存）、独立隐私「不处理个人信息」草稿（draft，audit 45259）已保存。
- [x] v1.15 动森式暖绘本画风迭代（2026-12-25）：`docs/ART_DIRECTION.md` 重写 + `materials.js` 新色板/`MODEL_PALETTE_OVERRIDES`/哑光 PBR + `environment.js` 三心情/团块云/色带海面 + `stage.js`/`work3d.js` Neutral + PMREM（`softGL` 跳过）+ 暖光组 + Sculta 重雕 `char_*`/`npc_*`（326 OBJ / 306,488 tris / 11,904,275 B ≈ 11.35 MiB，`RIG` 不变）+ 19 岗新配色 + `styles.css` 暖绘本 UI；`game.test` / `rig.test` 55,542 / `v113-audit` / `v114-audit` 14/14 / `actions-smoke` 46/46 / `browser-smoke` 44/44；实拍新增 `p0-v115-*.jpg` 10 张（`docs/assets/demo` 共 85 个图像文件）。
- [x] 离线 Android APK v1.15.0（2026-12-25）：`android/` 壳源码 + `tools/build_android_apk.py` + `release/wode-paochuan-tangping-rensheng-v1.15.0.apk`（2.8 MB，`cn.starxin.paochuantangping`，versionCode 115 / versionName 1.15.0，minSdk 24 / targetSdk 34，零权限离线，v2+v3 签名）；已做 badging/zip/`assets/www` 345 文件 & 326 OBJ 清点/apksigner verify；**未真机安装实测**（本机无 emulator/system image）。
- [x] v1.13~v1.15 全量收束提交并推送 `origin/main`（含 `android/`、`release/*.apk`、`.taptap/project.json`、全部 docs 与 85 张图；功能提交 `811ba5d`，交接回填提交见 `git log -1`）。
- [x] APK 远程内容下载校验：GitHub 文件页可访问；全新浅克隆与 GitHub API blob `e35d4a1dc35446c2fb82f8e30d2a96e0e224ab05` 均取回 2,936,069 B，SHA-256 `9A3CB01925FE82FF94531C2E4C16517891683A868F86C3D620BAC253AD86ABFE`。本机访问 `raw.githubusercontent.com` 遇到 DNS/连接限制，故 Raw 直链未在本机直连成功；这不影响远程仓库内容已通过两条独立路径核实。
- [ ] TapTap 提审与发布（待用户明确授权）：`submit-privacy-review`、AI/适龄独立提审、整版预检与提审、发布（含 `miniapp_ad_enabled` 选择）与真机验收；如要让 TapTap 线上同步 v1.15 新画风，还需重新上传 v1.15 H5 包（当前 968375 是 v1.14 画面）并重拍商店截图/宣传图。
- [ ] 跨房间行走路径、真机与联机（后续迭代；8 项动作已全部 3D 化，NPC 微动作与入场淡入已于 v1.10 完成，生存压力/上船构筑/梗事件/元进程已于 v1.11 完成，全船配员册 19 岗与 41 张人物事件卡已于 v1.12 完成；13 岗 3D 立绘已于 v1.13 完成；第三人称手感与操作摇杆已于 v1.14 完成；动森式画风与离线 APK 已于 v1.15 完成；APK 真机实测与联机档案同步待做）。

> 有任何口径冲突，以当前用户最新指示优先，其次 `AGENTS.md` 的最高优先级修正；不确定时先记入 `docs/spec/OPEN_QUESTIONS.md` 并问用户，不悄悄改设计基线。
