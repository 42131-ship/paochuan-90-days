# P0 手机横屏 H5 Demo 验收记录

日期：2026-12-22 晚 — 2026-12-26（Asia/Shanghai）  
范围：`demo/` 静态 H5 原型 **v1.15（纯 HTML/CSS/ES Modules + vendored Three.js + Sculta OBJ；手机横屏 + 真实手势 + 八工位写实设备/现场 NPC + 八拍工作作息 + 头顶名字/职位名牌 + 零资源 WebAudio + 全库折痕平滑法线 + 整船/3D 离泊港区 + 玩法/HTML 一致性复核 + 30 件细节道具与摆放修正 + GitHub 同类流程对照/引导/断点续玩/合同时钟 + 主菜单主参考显示移除 + 三模式选择界面与完全体模式规格 + 船员岗位微动与换拍入场过渡 + 生存压力软失败/上船准备预算构筑/六条船期种子/确定性梗事件卡/八项成就与本地档案/四项单项加练 + 全船配员册 19 岗/人物事件卡扩到 78 张/配员档案分页 + 全船 19 岗 3D 立绘/部门列队/岗位微动作 + 第三人称虚拟摇杆/拖动环顾/加速/惯性/脚步与镜头微晃 + 动森式暖绘本画风迭代 + 离线 Android APK v1.15.0）** · 8 节拍 / 8 项工作 / 单机（联机契约已留、网络未实现） · TapTap H5 草稿已上传、尚未提审发布（`taptap-cli@2026.12.25` 已全局安装到 `%APPDATA%\npm` 且登录有效；**《我的跑船躺平人生》app_id 1206272 已创建并绑定 `.taptap/project.json`**：developer 489018 / starxin的工作室、simulation / h5 / is_level=false / miniapp_id tapmcxysyu1fp8dju6、草稿 V-20261225；H5 包体已上传并绑定主槽位（h5VersionId 968375 / artifactId 423327 / 横屏 orient 0，画面为 v1.14），商店图标、6 张 1920×1080 截图、横版宣传图、1:1 宣传图与简介/推荐语/开发者的话已保存（`analyze-status` blockers=[]），资质已保存游戏情况、AI 未接入声明、适龄 12 与「不处理个人信息」隐私草稿；尚未提审、未发布）。

## v1.15 验收（2026-12-25，最新）

范围：用户指令「整体画风风格迭代成动物之森那种，既然已经是 Q 版了，就朝着 Q 版去，且年龄划分别太低龄了，动森谁都喜欢玩，但玩法基调其他的都别变，只变画风和美术风格」。本轮**只改画风与美术**：八拍、8 项 3D 动作、职责链、`CREW_SCHEDULE` 40 条、`ROLES` 六键、数值基线、`RIG`/`LIMITS`/角色包络全部零改动；TapTap 适龄保持 12+；同步交付离线 Android APK v1.15.0 到 GitHub 仓库 `release/`。

- **美术方向**：`docs/ART_DIRECTION.md` 重写为「动森式 · 暖绘本手办风（Cozy Vinyl Storybook）」，定六条硬口径（符号化剪影、无描边软明暗、鲜艳低反差、圆胖厚玩具感、暖光包裹、全船一套语言）与全色板/材质/环境/角色/UI 口径；How to Fish × Mayday 降为结构与工位感来源；调研留痕 `docs/RESEARCH_LOG.md` 第十八轮（CEDEC 2020 动森艺术设计、AC:NH 特征、CandyCrossing、ghibli-shader 色阶量化、three.js 无光照泡沫水面）。
- **色板与材质（`demo/src/materials.js`、`assets.js`）**：35 个既有 key 换代（杏橙船壳 `#F58C52`、香草奶油 `#FFF3DA`、西瓜珊瑚 `#F8715C`、黄油 `#FFD46B`、天空蓝 `#57A5D3`、青苹果 `#3DBBB0`、薄荷 `#9DE5D1`、蓝莓石板 `#3E5B71`、海盐灰青 `#7FA7A8`、奶油金 `#F7D795`、蜂蜜木 `#D69A63`）；新增 `floor_wood/wall_sage/wall_butter/cocoa/leaf_green`；`MODEL_PALETTE_OVERRIDES` 逐模型改色并在 `loadAssetLibrary` 套用（`bridge_floor/corridor_floor/work_*_floor/work_cargo_deck/work_horn_deck/port_quay` → 蜂蜜木；`work_meal_wall/work_hand_wall` → 黄油、`work_wash_wall` → 鼠尾草；`port_land` → 叶绿；`work_maint_mat/work_meal_mat` → 叶绿、`work_wash_mat` → 金黄；`work_cargo_bollard/work_bg_*_bars` → 蓝莓）；PBR 改哑光搪胶/缎面漆（metalness ≤0.06、黄铜 ≤0.12、roughness 0.4–0.86；灯/窗/表盘/指针/徽章微自发光）。
- **环境与光影（`environment.js` / `stage.js` / `work3d.js`）**：`sunny` 奶油蓝白日 / `warm` 金色黄昏 / `storm` 靛紫绘本风暴夜；天空改为圆润团块云 + 缓慢漂移；海面 4 段色带 + 奶油白浪尖（保留 64 段网格）；雨 360 条更细更亮；`stage.js` `NeutralToneMapping`（曝光 1.12）+ 程序化 64×32 渐变 PMREM 环境光（`scene.environment`）+ 暖主光 + 薄荷补光 + 抬亮半球光；`work3d.js` `NeutralToneMapping`（曝光 1.14）+ 灯组 + 背景板/镜面/汽笛天空与海 CanvasTexture 换暖色；**软件光栅（SwiftShader/llvmpipe）自动跳过 PMREM 逐像素 IBL**（`softGL` 检测；真机 GPU 保留环境光），避免无 GPU 兜底渲染时帧率掉到让手感与步态采样失准。
- **角色与 19 岗（`tools/build_sculta_assets.py:CHAR`、`crew.js`）**：经 Sculta Rattle 重建 `char_*`/`npc_*`——头 0.39→0.41 + 圆腮帮 + 小圆鼻头、大黑瞳 0.056→0.078 + 双高光、圆球软眉、腮红加大、手臂/腿更圆胖、圆角雨靴；**`rigMath.RIG` / `LIMITS` 零改动**，靴底 z=-0.19 / 脚尖与脚掌采样包络 / 躯干 0.29×0.99 / 手半径 0.115 不变；`npc_safety_helmet/chef_toque/captain_braid/captain_visor/welding_mask/lens` 按新头围 +0.02；全库 **326 OBJ / 306,488 tris / 11,904,275 B ≈ 11.35 MiB**（比 v1.14 +1,266 tris）；`crew.js` `PALETTES` 19 岗换珊瑚/杏橙/黄油/薄荷/天蓝/葡萄紫 + 可可短靴，安全帽改哑光（roughness 0.5），厨师帽名牌锚点 2.48→2.52、其余 2.18→2.22。
- **UI（`demo/styles.css` / `index.html` / `main.js`）**：349 处 hex 与全部深青玻璃 rgba 映射为暖绘本色板（奶油纸卡、杏橙主按钮、蜜桃青、蓝莓墨字、暖棕软阴影）；加载页晨光渐变、标题遮罩更柔、图鉴遮罩更透；`main.js` 日志卡 Canvas 色同步；`theme-color=#24505f`；`TITLE_VERSION='P0 v1.15'`、`demo/package.json 1.15.0`、标题 chip `P0 v1.15 · 虚构航次 · 请勿模仿`；所有布局/字号/触控热区尺寸不变。
- **离线 Android APK（`android/`、`tools/build_android_apk.py`、`release/`）**：`android/java/cn/starxin/paochuantangping/MainActivity.java`（WebView 拦截 `https://appassets.local/*` → `assets/www/*` 虚拟同源，JS/DOM Storage/媒体免手势/刘海全屏，横屏 `sensorLandscape`）+ `AndroidManifest.xml`（`cn.starxin.paochuantangping`，versionCode 115 / versionName 1.15.0，minSdk 24 / targetSdk 34，零权限、无 INTERNET、`usesCleartextTraffic=false`）+ `res/values/strings.xml`（我的跑船躺平人生）+ 5 档 `mipmap-*/ic_launcher.png`；构建脚本 `tools/build_android_apk.py` 用 aapt2 + javac + d8 + zipfile 追加 `classes.dex` + zipalign + apksigner（无 Gradle；JDK 17 放 `.work/jdk`、演示 keystore 放 `.work/apk/paochuan-demo.keystore` 均不入库）；产物 `release/wode-paochuan-tangping-rensheng-v1.15.0.apk`（2.8 MB；`assets/www` 345 文件 / 326 OBJ；`aapt2 dump badging` 包名/版本/标签/启动 Activity 正确；整包 zip `testzip()` 通过；`apksigner verify` v2+v3 通过）。**诚实边界**：本机 SDK 无 emulator/system image，APK 未真机安装实测。
- **自检实测**：`game.test` 通过；`rig.test` **55,542**；`.work/v113-audit.mjs` **17/17**（版本断言同步 `P0 v1.15`）；`.work/v114-audit.mjs` **14/14**（版本断言同步 `P0 v1.15`；其中「满推快速档」改为页面内 rAF 峰值速度判定，避免帧率变快后已到前限位速度归零的采样抖动）；`actions-smoke` **46/46**；`browser-smoke` **44/44**；实拍新增 `docs/assets/demo/p0-v115-title / bridge / lashing / third / roster-deck / roster-catering / ship / phone-bridge / phone-workstation / phone-roster-deck.jpg` 10 张。
- **边界**：仍为 P0 单机垂直切片；仅改画风与美术，未改玩法/数值；TapTap 线上 H5 主包（968375）仍是 v1.14 画面，若需同步需重新上传 H5 包、重拍商店截图与宣传图；APK 为离线 WebView 壳（无广告/无支付/无网络/无更新），未做大屏平板适配；未提交 TapTap 提审或发布。

---


## v1.14 验收（2026-12-25，历史）

范围：对标《鳌太线模拟器》实测暴露的「手感 + 操作摇杆」差距，按投入产出排序补齐——固定左虚拟摇杆、右手拖动环顾、按住加速、惯性加减速、转向阻尼、脚步音效/镜头微晃/触感、键盘 WASD+Shift、加载页航海手记与虚构声明；不改八拍规则、八项动作、职责链、`CREW_SCHEDULE`、`ROLES` 与 326 件资产，裸基线零漂移。

- **输入底座（`demo/index.html` / `demo/src/main.js`）**：`#thirdControls` 改为固定左摇杆 `#joystick`（120~128px 底座 + 装饰环/刻度 `pointer-events:none`；knob 复用 `#btnForward` 58×58，保持既有 `browser-smoke` 触摸回归与可访问性）+ `walk-label` + `#btnSprint` 按住加速；旧 `#btnBack` 删除；`#lookPad` 作为 `#hud` 首个子节点承接第三人称拖动环顾；`JOY_RADIUS=36`、`JOY_DEAD=0.14`，死区外重映射 `(raw-dead)/(1-dead)`，松手回弹；每指按 `pointerId` 独立跟踪（摇杆/环顾/加速/点按互不抢占）；`releaseAllInputs()` 统一回弹并释放捕获（转屏、切后台、开菜单、切镜头、暂停）。
- **移动手感（`main.js:updatePlay`）**：速度向量 `vx/vy` + 指数加减速（输入 9.5/s、松手 12.5/s，松手保留短暂滑行）、转向 14 rad/s 阻尼；摇杆模拟量 × 上限（走 1.08 / 冲刺 1.72，轻推 0.29 档实测 0.27 速、推满实测 0.98~1.04 速、按住加速 1.56~1.72 速）；横移 ±0.55、前后 -0.12..0.82；自由行走不再被 `taskActive` 禁用（警报挂起时仍可走动，但必须进工位亲手完成手势才回写）。
- **镜头与反馈（`stage.js` / `audioscape.js`）**：`setCharacterY(y,yaw,x)` 支持横向跟随；`setLookOffset` + `updateCamera` 实现跟随相机环绕（yaw ±0.62）/俯仰（pitch -0.22..0.26）平滑、镜头限位在驾驶台内、行走镜头微晃（`camBob/camPhase`）；`audioscape.js` 新增 `step` 合成脚步声（110ms 节流，冲刺 pitch +6）+ `navigator.vibrate`（走 5ms / 冲刺 10ms）。
- **表现项**：加载页 `#loadingNote` 6 条「航海手记」轮播（1.9s；对标 8 条山中手记）；标题 chip `P0 v1.14 · 虚构航次 · 请勿模仿`；`howto` 补安全/免责说明并更新操作提示（WASD/Shift/拖动/摇杆）；`TITLE_VERSION='P0 v1.14'`、`package.json 1.14.0`。
- **测试实测**：`game.test` 通过、`rig.test` **55,542**、`.work/v114-audit.mjs` **14/14**（标题/声明/手记；摇杆布局；4px 死区零输入；轻推 vs 推满模拟量；回弹+惯性滑行；横移/后退/边界；二指加速与镜头微晃；二指摇杆+环顾相机移动；视角限位；键盘 W/Shift/D；`step` 音效与震动；转屏与暂停释放输入；无 console error）、`actions-smoke` **46/46**、`browser-smoke` **44/44**（`touch hold survives thumb slide` 由新摇杆通过：y -0.12→0.19、`.down` 保持、转屏释放）。
- **实拍**：新增 `docs/assets/demo/p0-v114-third-controls.jpg`（1266×585 JPEG q88）；`docs/assets/demo/` 共 **75 个图像文件**（74 JPG + 1 PNG）。
- **边界**：场景仍是 P0 驾驶台/走廊/宿舍（第三人称自由行走仅驾驶台安检走廊范围，x ±0.55 / y -0.12..0.82）；无跳跃/蹲伏/抓紧等登山专属动作；BGM 仍为程序化环境底噪而非成品配乐；未新增联机/排行榜/云存档（见对标比分对比的遗留项）。

---

## v1.13 验收（2026-12-25，历史）

范围：按 HANDOFF §9 第一优先级与用户确认，为 13 个非核心岗（二副/三副/木工/舵工/焊工/大管/二管/三管/电机员 ETO/值班机工/实习机工/大厨/大台）补 3D 立绘、配员列队站位与岗位微动作；复用 `CrewActor` / `char_*` 刚体骨架，不改 `ROLES` 六键、`CREW_ROLE_IDS` 五名值班核心、`CREW_SCHEDULE` 40 条、`CREW_SLOTS` 与八拍主场景 NPC 名单，不破坏第三人称触控热区与名牌投影；裸 `new GameSession()` 基线（WX-0412 空装备 42/38/72 → 全 good 56/47/94、¥7,280、auto meme 8、steady 三成就）零漂移。

- **新增 Sculta 岗位装备 7 件**（`tools/build_sculta_assets.py:NPC`，全部 `sculta_compose` + `sculta_inspect` 闭合通过）：`npc_chef_toque`（1,140 tris，大厨高筒帽）、`npc_apron`（1,344，围裙：胸挡/下摆/腰带/颈带，大厨/大台/木工/焊工运行时着色）、`npc_welding_mask`（1,280，面罩罩壳+头箍）+ `npc_welding_lens`（332，护目镜片）、`npc_bow_tie`（956，大台领结）、`npc_steward_tray`（1,764，托盘+两茶杯+小碗）、`npc_shoulder_radio`（464，机身+天线+扬声器）。全库 **326 OBJ / 305,222 三角面 / 11,848,680 B（约 11.30 MiB）**（character 37 / ship 19 / engine 13 / bridge 15 / corridor 17 / cabin 24 / work3d 150 / port 51）。
- **角色工厂（`demo/src/crew.js`）**：新增 `ROSTER_CREW_IDS`（13，`ROSTER` 中 `roleId:null` 的岗位）、`ROSTER_CAST_IDS`（14，含 `cadetDeck` 列队替身）、`ROSTER_CREW_NAMES`/`ROSTER_CREW_TAGS` 与 `crewIdentity()`；`CrewActor` 同时接受 ROLES 六键与配员岗位 id；`PALETTES` 增 13 岗 + `cadetDeck` 衣色；`_tint()` 克隆材质着色（围裙木色/皮红/奶白/青绿、安全帽 黄/白/蓝/薄荷/紫、对讲机深青/紫、工具袋紫）；焊工面罩深青罩壳 + 薄荷镜片、大厨高筒帽标签锚点抬到 z 2.48。`ROLES`/`ROLE_TAGS`/`CREW_ROLE_IDS` 与六名核心造型不变；`rosterStats()` 仍 `{total:19, byDept:{deck:10,engine:7,catering:2}, optional:4, named:6, cards:67}`。
- **舞台与列队（`demo/src/stage.js`）**：新增 `rosterNpcs` 独立层（14 个 `CrewActor`，不混入 `npcs` 五名核心）；`ROSTER_LINEUP` 部门弧形列队（甲板 10 / 轮机 7 / 事务 2，按索引计算唯一屏幕 X + 两端略后撤，无前后排遮挡）、`ROSTER_CAMERA` 居中合影相机、`ROSTER_MICRO` 为 14 个岗位配置 `look/scan/nod/attend`（含核心列队时的 look/scan/nod）；`setGalleryCrew(filter)` 仅在 `stage` 视图生效并负责核心相机还原；`getCrewLabelData()` 同时输出两层的 visible actor，`update()` 同时驱动两层 actor；`CREW_SLOTS` 与 play 八拍逻辑零改动。
- **界面（`demo/src/main.js` / `index.html` / `styles.css`）**：`TITLE_VERSION='P0 v1.13'`、`package.json 1.13.0`；角色图鉴新增 `#crewDeptTabs`（值班核心 6 / 甲板部 10 / 轮机部 7 / 事务部 2，默认核心）与 `#galleryCrewLabels` 错层名牌层（相邻标签上下交错 17px、缩小胶囊 `.84`，`pointer-events:none`）；部门列队隐藏实习水手行走控制器与 `#characterActions`，核心模式恢复；航海档案 → 全船配员每个部门标题右侧新增 `.roster-view-3d[data-roster-view]`「看 3D 列队 →」，`openRosterGallery(dept)` 直达对应部门列队；`window.__poachuan` 暴露 `setGalleryCrew`、`openRosterGallery`；默认「角色动作」仍为原六人 + 实习水手待机/走路/搬货，44/46 既有回归链路不变。
- **测试实测**：`game.test` 通过（新增 v1.13 断言：13 岗 ID 与 14 列队演员/13 个不重复职责短标签/`crewIdentity()` 核心与岗位解析/`cadetDeck` 替身/`ROLES` 六键与 `CREW_ROLE_IDS` 五名核心不变/`CREW_SCHEDULE` 8 拍×5 人 40 条且无配员演员混入/`rosterStats()` 不变）；`rig.test` **55,542**；`.work/v113-audit.mjs` 全项通过（Bootstrap 326 模型/37 character/14 配员+5 核心演员/标题 P0 v1.13；核心视图与部门 tab 布局；甲板 10 人列队与 10 个名牌；13 岗装备挂接；微动限位 `peakHead 0.215 <= 0.30`、`peakTorso 0.084 <= 0.10`；轮机 7 / 事务 2 列队；切回核心恢复；配员页 19 卡 + 三部门「看 3D 列队」跳转；915×412 无溢出；无 console error）；`actions-smoke` **46/46**、`browser-smoke` **44/44** 全量回归通过（基线数值不变）。
- **实拍**：新增 `docs/assets/demo/p0-v113-{roster-deck,roster-engine,roster-catering,roster-engine-915}.jpg` 4 张；`docs/assets/demo/` 共 **74 个图像文件**（73 JPG + 1 历史日志卡 PNG）。
- **明确边界 / 拒绝**：13 岗列队只在角色图鉴/配员页入口展示，未进入八拍实时主场景 `CREW_SCHEDULE`，没有专属交互动作与跨房间行走；角色图鉴部门列队为 10 人同屏（约 280 draw calls）仅作验收/展示用途，正常游玩场景仍只显示当班核心；不引入 GLB/VRM/React/新依赖，不放开骨骼限位或改用软蒙皮。

---

## v1.12 验收（2026-12-24，历史）

范围：按用户「全量收束然后更新交接文档然后提交最新版本到 GitHub；人物目前也有点少，完整船只人员配给：实习水手/机工、值班机工/水手、三副三管、二副二管、大副大管、船长、轮机长（老轨）、大厨，有些船型还会配给电机员（eto）和木工、舵工、焊工、大台等等，这些都要慢慢扩充上去，不同人物职责还有人物事件卡都需要同步大量补充」推进。**裸 `new GameSession()` 基线不漂移**（WX-0412 空装备仍 42/38/72 → 全 good 56/47/94、¥7,280、auto meme 8、结局稳如老狗、`first_watch/all_good/saver` 三成就）；**不新增 OBJ**（仍 319 件 / 297,942 tris / 11,551,961 B），不改八拍规则、八项动作、六岗职责链、`CREW_SCHEDULE` 40 条、3D 骨架、投影矩阵、关节限位与触控热区。

- **新模块 `demo/src/roster.js`**（纯数据 + 纯函数，无 DOM、无 `Math.random`、无 `Date`）：`DEPARTMENTS` 3 部门（`deck` 甲板部 / `engine` 轮机部 / `catering` 事务部）；`ROSTER` **19 岗**——甲板部 10：`captain` 船长、`chiefMate` 大副、`secondMate` 二副、`thirdMate` 三副、`bosun` 水手长、`carpenter` 木工（部分船型）、`qm` 舵工、`ab` 值班水手、`cadetDeck` 实习水手、`welder` 焊工（部分船型）；轮机部 7：`chiefEngineer` 轮机长（老轨）、`secondEngineer` 大管、`thirdEngineer` 二管、`fourthEngineer` 三管、`eto` 电机员（ETO，自动化船）、`oiler` 值班机工、`cadetEngine` 实习机工；事务部 2：`cook` 大厨、`steward` 大台（部分船型）。每岗含 `title/short/en/dept/level/cert/berth/manning/optional/supervisor/roleId/color/quote/duties[3]/authority/note`；`ROSTER_IDS`、`rankById`、`rosterByDept`、`crewNameForRank`、`cardsForRank`、`rosterStats()`（total 19、byDept deck 10 / engine 7 / catering 2、optional 4、named 6、cards 67）。6 名值班核心通过 `roleId` 映射并标注「在船」：你 `intern`→`cadetDeck`、阿岚 `ratedSeafarer`→`ab`、老周 `bosun`→`bosun`、大副→`chiefMate`、老轨→`chiefEngineer`、船长→`captain`；其余 13 岗注明双人/三班人数与兼任情况（集装箱船木工常由水手长兼、舵工常由值班水手兼、自动化船单配 ETO、部分船型大厨兼大台等）。
- **`demo/src/events.js`**：`EVENTS` **37 → 78 张**，新增 41 张人物卡（`s1_2nd_chart` 二副海图更新、`s1_3rd_drill` 三副救生衣点验、`s1_oiler_dip` 值班机工量油尺、`s1_eto_alarm` 电机员报警合唱团、`s1_cook_porridge` 大厨早餐玄学、`st_2e_ballast` 大管压载水跳舞、`st_qm_helm` 舵工手操舵、`st_carpenter_plug` 木工木楔子、`st_welder_grind` 焊工焊花四溅、`st_humid_2e` 二管分油机叹气、`ho_4e_oily` 三管袖口、`ho_ab_tea` 值班水手缸子文化、`me_cook_noodle` 大厨泡面自由、`me_steward_mop` 大台拖把、`me_cadet_engineroom` 实习机工机舱第一课、`me_cadet_deck_mop` 实习水手、`me_carpenter_water` 木工淡水舱读数、`n4_4e_patrol` 三管夜班巡礼、`s3_steward_dishes` 大台夜宵窗口、`da_2e_paint` 大管机舱也要面子、`da_cook_sunrise` 大厨凌晨四点的粥、`po_eto_shore` 岸电切换、`po_welder_after` 收工面罩 …）；每张 `who` 指向配员岗位，全部 **67 张事件卡绑定岗位**（含对既有 26 张补充 `who`，11 张通用卡无 `who`）。新卡自动 `effects` 全部 `{meme:1}`、`replyEffects` 仅 `{sanity:+1~+4}`，无 A/B `options`；6 张带种子专属（WX-0414/0417/0419/0503/0508）、5 张带状态条件（晕船≥55、疲劳≥55/65、心理≤45、天数≥25）。`pickEvent()` 纯哈希不变。事件记录增 `who` 字段（`serialize/restore` 自动携带；旧快照缺省为 `null`）。
- **界面（`demo/src/main.js` / `index.html` / `styles.css`）**：`TITLE_VERSION='P0 v1.12'`、`package.json 1.12.0`；`#profile` 头部新增 `#profileTabs`（`data-ptab="log"|"roster"`），原成就/记录/加练包进 `#profileBodyLog`，新增 `#profileRoster`（汇总条 `#rosterTotal/rosterDeck/rosterEngine/rosterCatering/rosterOptional/rosterCards`、`#rosterList` 按部门 2 列 `.rank-card[data-rank]`：岗位名 + 英文 + 配员标签、部门/层级/人数/证书/上级/在船、职责×3、口癖、人物卡数、备注）；`setProfileTab()`/`renderRoster()`；Esc 关闭逻辑沿用。`#roleBoard` 加 `.role-board-full` 指向 19 岗；HUD 事件卡标签对人物卡显示「来源 · 岗位」（如 `甲板 · 水手长`）；图鉴角色页文案更新为「六名值班核心 + 全船 19 岗配员册」。
- **新建模/第一/第三人称**：未改 3D 资产、骨架、相机、名牌与 `CREW_SLOTS`；`v111-audit` 29/29 复跑仍过（第一人称相机漂移 <0.3、NPC 变换有限、第三人称前行 `y -0.12→0.594`、按键不重叠、截图模式隐藏事件卡）。
- **测试实测**：`game.test` 通过（新增 v1.12 断言：19 岗唯一/三部门/全部要求职称齐全/每岗≥3 职责与 ≥1 人物卡/6 映射与在船/78 卡与 67 人物卡/新卡仅 meme+1 且 reply 只加心理/裸基线 8 梗与 56/47/94/¥7,280/各 seed 稳定且≥3 张人物卡/装备局仍风暴夜传说/练习与快照 `who` 往返）；`rig.test` **55,542**；`.work/v112-audit.mjs` **15/15**（标题 v1.12 / 运行时 19 岗数据 / 档案默认页 / 配员页 19 卡 + 三部门 10/7/2 + 汇总数 / 岗位齐全 / 每卡职责×3 与人物卡数 / 6 人在船标注与 4 岗特殊标签 / 844×390 内滚动到底到 `steward` / 切回原页 / WX-0412 首卡「老周·水手长·帽子贴纸」一键回梗 / 值班板提示 / 915×412 两列无溢出 / 无 console error）；`v111-audit` **29/29**、`actions-smoke` **46/46**、`browser-smoke` **44/44**、`flow-audit` **26/26**、`modes-audit` **16/16**、`micro-audit` **8/8** 全部通过，均无 console error。
- **实拍**：新增 `docs/assets/demo/p0-v112-{roster-top,roster-bottom,crew-event,roleboard,roster-915}.jpg` 5 张（1266 宽 JPEG quality 88）；`docs/assets/demo/` 现共 **70 个图像文件**（69 张 JPG + 1 张历史日志卡 PNG `p0-log-card.png`）。
- **明确边界 / 拒绝**：13 个非核心岗当前只有配员册数据 + 人物事件卡 + 值班板提示，**没有新增 3D 站立模型**（「慢慢扩充上去」，3D 逐岗后续版本做，可复用 `CrewActor` 工厂与 `CREW_SLOTS`）；新人物事件卡仍是单机确定性播报，不做联机服务器推送/玩家间互动；新卡不得改变考核、工资、基线数值或工位动作。

---

## v1.11 验收（2026-12-24，历史）

范围：按用户「根据你排的，按顺序来（P0 生存压力最小闭环 → P1 开局构筑 + 船期种子 → P1 元进程），再加一条：事件卡和触发条件还有文案都太正经，要大量梗和一些现实可能出现的来扩充可玩性、玩家联机与意外性，并保证第一人称手感和第二人称看别人模型不出现 bug 或问题」推进。**裸 `new GameSession()` 基线不漂移**：WX-0412、空装备、初始 42/38/72、全 good 终态 51/42/73 … 56/47/94 与薪津 ¥7,280 全部保持（`actions-smoke` 46/46 硬编码断言未改）；不新增 OBJ（仍 319 件 / 297,942 tris / 11,551,961 B），不改八项动作、职责链与 `CREW_SCHEDULE`。

- **新模块 `demo/src/events.js`**（纯数据 + 纯函数，无 DOM、无 `Math.random`、无 `Date`）：`LOADOUT_BUDGET = 150`；`LOADOUT_ITEMS` 7 件——被动 3（`grip_shoes` ¥60 绑扎/保养拍疲劳额外 -3；`earplugs` ¥30 心理下限 55；`lucky_sock` ¥10 开局节目效果 +2）+ 消耗品 4（`sea_patch` ¥30×2 晕船 -14；`ginger_tea` ¥35×2 疲劳 -10/晕船 -5/心理 +2；`energy_bar` ¥30×1 疲劳 -14；`family_voice` ¥25×1 心理 +16/疲劳 -2）；`normalizeLoadout(ids, budget)` 去未知/去重/按预算截断。`VOYAGE_SEEDS` 6 条（WX-0412 雾夜风暴 / WX-0414 冷锋横摇 / WX-0417 季风大浪 / WX-0419 闷热低压 / WX-0503 平流雾 / WX-0508 回南天）与 `seedForVoyage(n)`、`getSeaState(seed)`。`EVENTS` 37 张 + `pickEvent(ctx)`：`hash32(seed|beatId|beatIndex|dayOffset|practice|finalists)` 确定性抽取，`when:{seed,minFatigue,minSeasick,maxSanity,minDay,hasItem}` 条件切换。`deriveEnding` 六结局、`ACHIEVEMENTS` 8 项、`deriveAchievements`/`applyMemeAchievements`（节目效果≥12 补 `meme_lord`）。`eventHighlight(log)` 供结算与日志卡高光行。
- **`GameSession`（`demo/src/game.js`）**：构造函数新增 `{dayOffset, seed, loadout, practiceTask}`；新增 `warnings` getter（疲劳/晕船/心理阈值分级）、`_applyStatEffects(e,{floorSanity})`（耳塞心理下限 55；防滑鞋 -3 疲劳）、`_pullEvent`、`reactEvent()`（一键回梗，每张仅一次，心理 +1~+4 与节目效果）、`useItem(id)`（返回 `{ok,reason,left,effect,quip,stats}`）、`_pressureReason()`。每拍 `_startBeat` 末尾抽事件；`resolveTask` 应用被动与状态效果后若越界（疲劳≥85 / 晕船≥90 / 心理≤8）置 `lastOutcome.earlyEnd=true; failReason` 并 `_finalize(reason)` 软「提前下船」（保留底薪、不死亡）。`_finalize` 增结局/成就/种子/节目效果/装备/消耗/练习字段。`serialize()/restore()` 增 `seed/practiceTask/loadout/bag/itemUses/meme/event/eventLog/seenEventIds`，旧快照（无 `eventLog` 数组）静默重抽事件并复位元字段；伪造 `loadout` 经 `normalizeLoadout` 拒绝、`bag/itemUses` 钳制整数 0–9 / 0–99。
- **界面（`demo/src/main.js` / `index.html` / `styles.css`）**：`TITLE_VERSION='P0 v1.11'`、`package.json 1.11.0`；标题新增「🎒 上船准备」「🏅 航海档案」两枚可选入口（`#btnStart` 一键开局不变，`#btnPrepare` 显示上次装备件数、`#btnMeta` 显示成就数）。三个新弹层：`#prepare`（预算条/6 种子/7 装备卡/超预算置灰+逻辑拒绝/清空/出发）、`#profile`（8 成就墙 + 最近 12 条本地记录 + 4 项单项加练入口）、`#bagSheet`（被动标“已生效”、消耗品排前可随时用）。HUD 新增左上 `#eventCard`（标签/期号/标题/正文/节目效果/一键回梗按钮，已回变“已回 1 ✓”禁用）、`#warnRow` 警告条、右下 `#btnBag` 补给按钮；`.sheet{z-index:66}` 保证弹层高于警报栏。结算与 1080×1920 日志卡：印章按 practice/earlyEnd/passed 切换，追加结局标题/船期种子/节目效果/成就行/高光行。localStorage：`paochuan90.prep.v1`、`paochuan90.profile.v1`（成就合法 id 过滤、records ≤12、practiceDone）、`paochuan90.save.v1` 扩展字段；练习局不计合同趟数、不计 runs、只累加 `practiceDone`。
- **第一人称与第三人称（“第二人称看别人模型”）核查**：第一人称驾驶台相机 0.65s 位移 <0.3（无漂移/抖动）；所有 NPC `CrewActor` 世界矩阵有限、无 NaN；第一人称与第三人称下大副/船长/阿岚/老周/老轨名牌 `nx/ny` 均在屏内；第三人称玩家 `intern` 模型 + 阿岚/大副/船长同屏可见，按住 ▲ 真实触摸前行 `y -0.12→0.594` 不出界不穿模；事件卡与第三人称 `▼/▲` 行走键、`先处理现场警报` 跳班键、`#btnBag` 补给按钮包围盒均不重叠；截图模式隐藏事件卡与警报栏。另实拍 915×412 手机尺寸准备弹层无溢出。**结论：第一人称手感与第二人称查看 NPC 模型未发现 bug，唯一注意点是事件卡内嵌在左上，第三人称紧贴镜头时可能与左侧大副名牌局部相叠（卡片层级在上，不影响名牌主体识别与全部操作热区），已记录不改动布局。**
- **测试实测**：`game.test` 通过（原断言全保留 + v1.11 断言：预算归一化/事件字段形状/六结局/成就/同 seed 确定性序列与不同 seed 差异/一键回梗仅一次/消耗品次数与数值/耳塞下限 55/防滑鞋 -3/三阈值提前下船/警告分级/风暴夜传说/单项加练/快照往返与伪造钳制/旧快照迁移）；`rig.test` **55,542**；`.work/v111-audit.mjs` **29/29**（标题入口/准备弹层预算种子就绪/出发落装备/事件卡位置与一键回梗/无选项按钮/第一人称相机与 NPC 有限/第三人称名牌与模型/真实触摸前行/按键与卡片不重叠/截图模式隐藏事件卡/补给面板用能量棒/警告条 3 chips/结算/档案/单项加练/915 布局/无 console error）；`actions-smoke` **46/46**（基线数值 51/42/73 … 7280 不变）；`browser-smoke` **44/44**、`flow-audit` **26/26**（版本断言升 `P0 v1.11`）、`modes-audit` **16/16**、`micro-audit` **8/8** 全过。
- **实拍**：新增 `docs/assets/demo/p0-v111-{title,prepare,event,third,bag,warn,settlement,profile,practice}.jpg` 共 9 张（1266×585 JPEG quality 88）；`docs/assets/demo/` 现共 **65 张**（v1.11 前目录实际 56 张，本轮新增 9 张；此前文档写作 55 张，以目录实际计数为准）。
- **明确拒绝**：随机事件/概率触发、时间种子、A/B 选项式两难卡、死亡硬重来、事件影响考核/工资、服务器同步（联机/无限仍为规划态，事件卡当前仅单机确定性播报）。

---

## v1.10 验收（2026-12-24 上午）

范围：推进 HANDOFF §9「NPC 岗位微动作与跨拍进场过渡」。**不改八拍规则、八项动作、职责链、CREW_SCHEDULE 与骨骼，不新增 OBJ**（仍 319 件 / 297,942 tris / 11,551,961 B）。

- **叠加式微动（`demo/src/rigMath.js`）**：新增 `composePose(pose, additive)` —— 与 three.js `AnimationUtils.makeClipAdditive` 同思路，微动是相对基础姿态的偏移，不是替换姿态；新增限位 `headYawMax 0.30`（约 17°，转头看仪表/同事）与 `torsoYawMax 0.10`（约 6°，上身跟随）；所有通道在叠加后重新钳制到 `LIMITS`（`headMax 0.105` / `torsoMax 0.052` 等原有限位不变，手脚通道完全不参与微动）。
- **角色骨架（`demo/src/character.js`）**：`CharacterRig` 新增 `additive = {headX,headY,headZ,torsoX,torsoY,torsoZ}` 与 `setAdditive(offsets)`；`POSE_KEYS` 扩为含 `torsoY/headY`；`applyPose` 写入 `torso.rotation.set(x, y|0, z)` / `head.rotation.set(x, y|0, z)`；`setMode` 切 carry 时仍以 `composePose` 快照，`reset` 清零 additive，`update` 平滑插值后叠加并钳制。
- **NPC 微动作（`demo/src/crew.js`）**：新增导出 `MICRO_KINDS = ['none','look','scan','nod','attend']`；`CrewActor.setMicro({kind,yaw,pitch,period,duty})` 钳制 yaw/pitch 到限位、period 2.4–9s、duty 0.25–0.7；`update(dt, mode)` 用 `actor` 时钟 + 按角色哈希得到的相位 `offset` 计算平滑 on/off 窗（无 `Math.random`/`Date`，两次运行一致）；`scan` 为慢速左右扫视、`nod` 叠加 7 rad/s 点头、`attend` 前倾注视；`playEnter()` 重置 `enterT=0`，0.42s 内 `-0.24 rad` 转头/上身转身回正，`micro.fade = smooth(enterT/0.42)`。
- **岗位配置**：`stage.js:CREW_SLOTS.bridge` 老轨 `look` / 阿岚 `look` / 大副 `scan` / 船长 `nod`；`corridor` 老周 `scan` / 阿岚 `look`；`work3d.js:workCrew` 十名现场 NPC 各配 `attend/look/scan/nod`。`_layoutCrew` 显示 NPC 与 `_showCrewFor` 打开工位时调用 `setMicro(slot.micro)` + `playEnter()`；`getCrewLabelData()` 两处均输出 `fade`；`main.js:updateCrewLabels/updateWorkCrewLabels` 把 `fade` 写到名牌 `style.opacity`。
- **测试实测**：`rig.test` **55,542** 条断言（新增微动限位/叠加不越界/俯仰通道保留/入场平滑单调）；`.work/micro-audit.mjs` **8/8**（入场淡入 0.039→1 与头部回正；驾驶台 NPC 头部 yaw 实测摆动 0.22 rad 在限位内；头部/躯干最大 0.20 / 0.07；基础俯仰通道未被放大；名牌 `opacity` 回到 1；工位微动 老周 0.1168 / 阿岚 0.2184 rad 在限位内；换拍后 `enterT=0.05, fade=0.039` 重启入场；无 console error）；`game.test` 通过；`browser-smoke` **44/44**、`actions-smoke` **46/46**、`flow-audit` **26/26**、`modes-audit` **16/16** 全过。
- **实拍**：新增 `docs/assets/demo/p0-v110-micro-bridge.jpg`（驾驶台大副/船长在岗微动）与 `p0-v110-micro-workstation.jpg`（绑扎工位老周/阿岚现场微动），1266×585 JPEG；`docs/assets/demo/` 现共 **55 张实拍**。

---

## v1.9 验收（2026-12-23 上午，最新）

范围：用户要求「主菜单中的美术主参考删掉（只是删掉显示）；现在进度还是垂直切片，完全体至少要几个界面选择：生涯/联机/无限模式」。本轮**不改八拍规则、八项动作、职责链、CREW_SCHEDULE、骨骼与 319 个 OBJ**，只做 UI 显示清理、模式选择界面与完全体规格文档。

- **只删显示**：`demo/index.html` 标题页 `.ref-card`（「美术主参考 / 渔力全开 × 求救航空」）及 `demo/styles.css` 对应样式移除；`docs/ART_DIRECTION.md`、`docs/spec/OPEN_QUESTIONS.md`、`AGENTS.md`、`README.md` 的美术参考口径原样保留，实际美术与参考仍按锁定口径执行。
- **模式选择界面**：`#btnModes`「选择游戏模式」（沿用原参考卡位置与色板）+ `#modeSelect` 三卡（生涯可进入 P0 垂直切片；联机/无限按钮禁用并写明所需条件）；`M` 键开关、`Esc` 优先关闭；`updateCrewLabels` 与 `updatePlay` 把 `modeSelect` 纳入 overlay 判定；`openTitle`/`startRun` 清理层；`btnStart` 保留为默认生涯入口。
- **完全体规格**：[`docs/GAME_MODES.md`](GAME_MODES.md) 定义界面结构、生涯成长链、联机同步三字段（证书/资历/金钱）与冲突规则、无限模式匹配键 `voyageId + shipType + shipAgeBand`（散货/集装箱/油轮/杂货/滚装；0–5/5–10/10–15/15+ 年）、统一实习起步与人数不足补 NPC；界面概念参考 [`docs/assets/README.md`](assets/README.md) 的 02 船期匹配界面与 07 好友船期房。
- **测试实测**：`.work/modes-audit.mjs` **16/16**（无参考文案/三模式卡与禁用态/文案覆盖/视口布局无溢出/Esc 与 M 键/生涯入口/名牌与节拍 overlay/无 console error）；`game.test`、`rig.test` 38,262、`browser-smoke` **44/44**、`actions-smoke` **46/46**、`flow-audit` **26/26** 全部保持。
- **实拍**：新增 `p0-mode-select.jpg`，重拍 `p0-title.jpg`（1266×585 JPEG，quality 88）；`docs/assets/demo/` 现共 **54 张实拍**。

---

## v1.8 验收（2026-12-23 上午）

范围：用户要求「查看 GitHub 上同类型游戏玩法以及流程，先自己跑通一遍查看是否有 bug 或者未完善的地方，再根据 GitHub 针对性修缮」。本轮**不改八拍规则、八项动作、职责链、CREW_SCHEDULE 数值与骨骼，不新增 OBJ**（仍 319 件 / 297,942 tris / 11,551,961 B），只做完整流程走查 + 对照修缮 + 防御性修复。

- **跑通自查**：`.work/playthrough-audit.mjs` 用真实 UI 点击逐拍快照 8 拍，核对 `beatIndex/scene/crewBeat/view/hudTime/alertStep/alertTitle/skip 状态/stats/assessment`，结算 `assessment 6 / salary 7280 / goodCount 8` 与日志卡导出、再跑一局复位均正常，无 console error。GitHub 对照见 `docs/RESEARCH_LOG.md` 第十一轮（5 个仓库）。
- **修掉的瑕疵**：`refreshActionUI` 完成态进度条钉 100%（原可能「✓ 动作到位」横幅与 0% 并存）；`startRun` 清隐藏层文本与 toast 定时器；`updateCrewLabels` 在结算/菜单/职责板/帮助任一全屏 overlay 时隐藏名牌层（原 `#crewLabels` z-index 7 会浮在结算「返回标题」按钮上）。
- **流程闭环**：opt-in `#howto`（标题链接 / 菜单「操作帮助」 / `H` 键 / `Esc` 优先关闭 / 打开时暂停节拍）；`GameSession.serialize()/restore()` 版本化 `v:1` 快照 + `paochuan90.save.v1` 断点续玩（刷新后「继续值班 · 第 NN / 08 班」，另有「重开一条船期（放弃断点）」；动作中途快照重放警报开头，不给免费完成）；`dayOffset` 由完成船期数推进 90 天合同时钟（首局 23/90、第二局 24/90 与倒计时 66，HUD/标题 chip/结算 summary 一致）。
- **测试实测**：`game.test.mjs`（新增快照/恢复/损坏快照拒绝/天数推进单测）通过；`rig.test.mjs` 38,262；`browser-smoke.mjs` **44/44**；`actions-smoke.mjs` **46/46**；`.work/flow-audit.mjs` **26/26**（含刷新恢复、帮助暂停时钟、完成态 100%、菜单帮助、返回标题与放弃断点），无 console error。
- **实拍**：新增 `p0-flow-howto`、`p0-title-resume`、`p0-flow-settlement`，重拍 `p0-title`（1266×585 JPEG，quality 88）；`docs/assets/demo/` 现共 **53 张实拍**。

---

## v1.7 验收（2026-12-23 07:52，历史；数值已被 v1.8 覆盖）


范围：用户要求「检查玩法和 html 是否一致，然后继续推进和优化细节和道具摆放」。本轮不动八拍规则、八项动作、职责链、CREW_SCHEDULE 数值与骨骼，只做一致性复核、细节资产扩充与摆放/构图修正。

- **一致性核对**：`main.js` 中 75 个 `$('id')` 全部在 `demo/index.html` 存在；HTML 中另有 `statFatigue`/`barFatigue`/`statSeasick`/`barSeasick`/`statSanity`/`barSanity`/`settlementTitle` 为静态 ID、不被 `$()` 直接引用，无缺失。`game.js` 八拍（shift1/storm/handover/meal/shift3/night4/dawn/port）与八任务一一对应，scene/task/place/station 一致；`work3d.js:_showCrewFor` 与 `CREW_SCHEDULE` 的 station 匹配；`VIEWS` 与 `SCENE_LABELS`/`GALLERY_VIEWS` 对应。
- **修掉的不一致**：标题页 `P0 v1.1` → `P0 v1.7`、`refreshRunCount` chip `P0 v1.1` → `P0 v1.7`；工作台注释与 eyebrow 由 Canvas2D 特写改为 Sculta 3D 岗位工位；`SCENE_LABELS.ship` 与 `controlHint` 由「港口窗口压缩演示」改为 3D 离泊港区；角色图鉴信息行硬编码 `129 个 Sculta OBJ · 角色/装备 30 个` → `character · 30 个 Sculta OBJ（含 6 件岗位装备）`，六页图鉴 OBJ 数改 `libEntries()` 动态；`openGallery` 与 `openTitle` 增加 `setCrewBeat(null)`，图鉴/标题不再残留上一拍排班。
- **摆放与站位**：`work3d.js` 交接桌 `work_hand_pen` 定位 `(0.34,-0.60,1.255)`、`rotation.z=0.14`（原来躺在桌下地板）；`stage.js:CREW_SLOTS.bridge.captain` 从 `(0.69,0.35)` 移到 `(1.42,0.70, yaw π-0.52)` 让开四个表盘与车钟杆；`_layoutCrew` 无排班时按 `x|y` 对共用槽位去重（老轨与阿岚不再叠位）。
- **构图避让**：新增 `Stage._panView([fx,fy])`，用 `halfH = tan(fov/2)*dist` 与 `aspect` 把半画幅比例换算成世界位移，只挪 `lookAt` 目标，不动相机位置/投影矩阵（保证 `camera.project` 与 3D 工位手势命中、头顶名牌投影链一致）；`main.js:SHIP_PAN` 试玩 `[0.26,0]` 左移让开右上 254px 警报卡、图鉴 `[0,-0.08]` 上移避开左下信息卡。
- **新增 30 件 Sculta 资产**（`--only bridge_ corridor_ cabin_ port_` 构建、全部 `sculta_inspect` 闭合通过）：bridge 1（`bridge_binoculars`）、corridor 6（`corridor_extinguisher`/`corridor_lifebuoy`/`corridor_notice_board`/`corridor_board_notes`/`corridor_fittings_navy`/`corridor_accents_cream`）、cabin 8（`cabin_wood_furniture`/`cabin_teal_details`/`cabin_cream_textiles`/`cabin_navy_details`/`cabin_books_blue`/`cabin_stool_seat`/`cabin_coral_details`/`cabin_lamp_glow`）、port 15（高杆灯杆/灯头、集卡车头/挂车/三色箱、储罐/罐顶/围堰、仓库雨棚/通风帽、北堆场三色箱）。`port_truck`/`port_yard_north` 首次构建因 `round_box` 圆角半径与悬空件不合 Sculta 校验失败，已调整尺寸/贴合码头面后重建通过。
- **规模**：全库 **319 OBJ / 297,942 三角面 / 11,551,961 B（约 11.02 MiB）**；分组 character 30 / ship 19 / engine 13 / bridge 15 / corridor 17 / cabin 24 / work3d 150 / port 51。
- **测试实测**：`game.test.mjs` 通过；`rig.test.mjs` 38,262 断言通过；`actions-smoke.mjs` **46/46**（含夜班走廊只有阿岚、绑扎现场老周+阿岚、八拍主场景真身与职责链、`再跑一条船期` 复位）；`browser-smoke.mjs` **44/44**；`view-audit.mjs` 六页图鉴 + 标题 + 离泊船外镜头无 console error，`port-audit.mjs` 港区近景四机位、`handover-shot.mjs` 交接章真实手势仍 100% good。
- **实拍**：重拍 `p0-title`、`p0-gallery-{ship,character-walk,bridge,corridor,cabin,engine}`、`p0-crew-gallery`、`p0-work-handover-{initial,mid,done}`，新增 `p0-departure-ship`、`p0-port-apron`、`p0-port-trucks`、`p0-port-tanks`（均为 1266×585 JPEG），`docs/assets/demo/` 现共 **50 张**实拍。

---

## v1.6 验收（2026-12-23 07:15，历史；数值已被 v1.7/v1.8 覆盖）

范围：`demo/` 静态 H5 原型 **v1.6**（手机横屏 + 真实手势 + 8 个 3D 工位 + 八拍工作作息 + 头顶名牌 + 零资源 WebAudio + 平滑法线 + 整船/港区 3D 外景） · 8 节拍 / 8 项工作 / 单机（联机未实现） · 未打包到 TapTap。下方 v0.x–v1.6 各节保留为历史验收记录。

- **触发与根因**：用户反馈「人物建模和其他资产建模还有港口建模似乎都有棱有角的，没有 3D 渲染和实时」。查证：`demo/assets/models/*.obj` 全部没有 `vn` 行（`grep -c "^vn "` = 0），`assets.js:buildGeometryFromOBJ` 只按顶点位置算面法线并做 48° 折痕合并，但面对 `round_box` 圆角/球极点处的大小面用等权求和，法线偏向小面一侧；外景原本只有 13 件整船资产、无港口。
- **平滑法线（`demo/src/assets.js`）**：邻面贡献从 1.0 改为该邻面在当前顶点处的内角（角加权），仍保留 48° 折痕阈值；只改运行时法线，不改 OBJ 顶点。角色（30 件）、整船、港区、工位设备共 289 件一次生效；标题/角色图鉴/驾驶台/宿舍/整船实拍确认圆润且硬边保留。
- **整船重建（`SHIP` 19 件，`--only ship_ port_ --force` 重编）**：船壳/底部/甲板/上建/橙色件/集装箱段数提到 seg 36–48；集装箱阵列改圆角 `round_box`（半径 0.22）；新增 `ship_bow_rail`、`ship_bridge_rail`、`ship_hawse`、`ship_anchor`、`ship_forecastle`、`ship_forecastle_trim`。ship 组 47,744 三角面（原 13 件）。
- **3D 离泊港区（`PORT` 36 件 `port_*`）**：`port_land`、`port_quay`、`port_quay_coping`、`port_quay_fender`、`port_quay_markings`、`port_crane_rails`、`port_bollards`、`port_crane_frame/boom/cabin/glass/cables`、`port_yard_teal/coral/cream`、`port_shed_body/roof/doors`、`port_tower_body/glass/top`、`port_lights`、`port_breakwater`、`port_lighthouse`、`port_lighthouse_band/lamp`、`port_tug_hull/cabin/trim/fender/glass`、`port_buoys`、`port_skyline`、`port_skyline_windows`、`port_skyline_roof`；全部 `sculta_compose` + `sculta_inspect` 闭合通过；port 组 56,160 三角面。全库 **289 OBJ / 269,934 三角面 / 10,469,451 B（约 10,224 KiB / 9.98 MiB）**，分组 character 30 / ship 19 / engine 13 / bridge 14 / corridor 11 / cabin 16 / work3d 150 / port 36。
- **舞台与天空**：`stage.js:VIEWS.ship.groups = ['ship','port']`（`title` 仍只 `ship`），`groups.port` 挂载时 `castShadow:false`；`environment.js:SkyDome` 非风暴时用 `fbm` 叠低对比暖白云带；`main.js` 整船图鉴标题/说明/三角面计数改为 `ship + 港口`（`19 个整船 OBJ + 36 个港口 OBJ`）。
- **构建脚本修复**：`chain()` 数组基座 `n=2` 不再产生 `copies=1`（Sculta 报 `Linear arrays need multiple copies and nonzero pitch`），改普通 union；`sculta_compose` 单次 ≤64 步，`port_skyline_windows` 用「每立面 1 步线性阵列」（21 步）。
- **测试实测**：`game.test.mjs` 通过；`rig.test.mjs` **38,262** 断言通过；`actions-smoke.mjs` **46/46**；`browser-smoke.mjs` 单独运行 **44/44**（四项均在最终 289 件状态下依次重跑，无 console error）。`view-audit.mjs` 实拍：`ship` 视图 `tris=109,198, calls=54`、gallery tabs 正常、无日志错误。
- **实拍**：重拍 `p0-title.jpg`、`p0-gallery-ship.jpg`（整船 + 3D 港区）、`p0-gallery-character-walk.jpg`、`p0-gallery-bridge.jpg`、`p0-gallery-cabin.jpg`（1266×585，由 `.work/view-audit.mjs` 截 `.work/action-shots/audit-*.png` 转 JPEG），`docs/assets/demo/` 现共 46 张。
- **调研留痕**：`docs/RESEARCH_LOG.md` 第九轮：three.js `BufferGeometryUtils.toCreasedNormals`（采用折痕分组、拒绝等权求和）、`OBJLoader.addFaceNormal`（确认无 `vn` 走逐面平面着色，不换加载器）、`BufferGeometry.computeVertexNormals`（面积加权拒绝）。
- **边界（更新）**：轮廓圆润问题是着色法线而非模型段数不足（段数已随整船/港口提高）；港口为静态布景不投影阴影、不参与拾取；NPC 仍只有 Idle、无岗位微动作/跨拍过渡；真机打包/联机未实现；其余口径不变。

---

## v1.5 验收（2026-12-23 05:48（历史））

范围：`demo/` 静态 H5 原型 **v1.5**（手机横屏 + 真实手势 + 8 个 3D 工位 + 0 个 Canvas2D 节拍 + 八拍工作作息 + 头顶名牌 + 零资源 WebAudio） · 8 节拍 / 8 项工作 / 单机（联机未实现） · 未打包到 bilibilitoy / TapTap（等用户提供打包 CLI）。下方 v0.x–v1.4 各节保留为历史验收记录。

- **本轮改动**：`port_horn`（离泊鸣笛）由 Canvas2D 升级为 Sculta 3D 驾驶台侧翼汽笛台，`renderer:'3d'`。`tools/build_sculta_assets.py` 新增 `HORN` 24 件 `work_horn_*`：侧翼甲板+防滑筋、黄色警示线、前舷墙+踢脚、7 道加强嵌板、柚木扶手帽、右侧奶油栏杆、汽笛立柱+底座+斜撑+装饰箍、分段扩张黄铜喇叭口+喉管+三道箍环、深色喇叭内壁、托架、青绿压缩空气管、控制盒、黄铜铭牌、压力表盘、黄铜表圈、可摆橙针、拉索悬臂、黄铜滑轮组、橙色拉索静态段、可变长度拉索、橙色拉环、救生圈+四段反光带、汽笛音波环。全部 `sculta_compose` + `sculta_inspect` 闭合通过；全库 **247 OBJ / 180,486 三角面 / 7,097,537 B（约 6,931 KiB / 6.77 MiB）**（work3d 150）。
- **3D 工位与按住手势**：`work3d.js` 新增 `hornRoot`、`_buildHorn`、`_drawHornBackdrop`、`_setupHorn`、`_projectHorn`、`_updateHornVisuals`；相机 fov37 pos(0.35,2.62,4.55) lookAt(0.35,1.58,0)。按住橙色拉环（实时投影 `ringScreen/ringRadiusPx`）→ `holding=true`、`progress += dt/1.5`，松手即停并 `breaks++`（与 2D 同口径），`breaks<=2` 为 good 否则 rough；未完成不 `_finish`、未收工不回写数值。视觉：`pullK` damp 驱动拉环下拉 0.22+抖动、拉索 `scale.z` 随环高伸缩、压力表指针 rest -2.35→full 0.95、7 个 `THREE.Sprite` 蒸汽团（程序化径向渐变 CanvasTexture）从喇叭口喷出、3 个 `work_horn_wave` 克隆环沿长笛轴线扩散淡出；完成后进度 100%、显示 `✓ 动作到位 · 船长已验收`。
- **晨景背板**：静态 `CanvasTexture` 1024×512（天光渐变/低角度太阳与光晕/云带/港口仓库与岸桥剪影/防波堤灯塔/海面波纹与日影柱），贴 `PlaneGeometry(10,5)`（`rotation.x=π/2`、`MeshBasicMaterial`、`toneMapped:false`）；不引入 `Sky` 体积云 shader。
- **职责/作息**：`CREW_SCHEDULE.port.captain.station='horn'`、`port.chiefEngineer.station='horn'`（`place` 仍 `bridge`/`engine`、`status` 仍 `onWatch`），3D 侧翼左站 **船长（船长·下令验收）**、右站 **老轨（轮机长·见证）**，`#workCrewLabels` 新增 `captain` 名牌槽并显示两人名牌；主场景外景仍无 NPC 穿帮。`main.js` 仪表标签 `action==='hold' && variant==='horn'` 显示「鸣笛进度」。
- **测试实测**：`game.test.mjs` 通过（3D 8 / 2D 0、`port_horn.renderer` 与 `port.captain/chiefEngineer.station='horn'` 断言）；`rig.test.mjs` 38,262 断言通过；`actions-smoke.mjs` **46/46**（`hold()` 兼容 3D `ringScreen`；3D 拉环按住满 100% 评 good、收工后统计正确；`stationExpect.port_horn` 断言现场仅船长+老轨名牌；汽笛循环音效/蒸汽/音波零残留、无 console error）；`browser-smoke.mjs` 单独运行 **44/44**。用 `.work/with-server.mjs` 托管本地 8765 服务运行。
- **实拍**：新增 `docs/assets/demo/p0-work-horn3d-initial.jpg`、`p0-work-horn3d-mid.jpg`、`p0-work-horn3d-done.jpg`（1266×585，由 `.work/horn-shot.mjs` 截 `.work/action-shots/v15-horn-*.png` 转 JPEG；旧 2D 汽笛图 `p0-work-horn-mid/done.jpg` 保留作历史证据），`docs/assets/demo/` 现共 45 张。
- **调研留痕**：`docs/RESEARCH_LOG.md` 第八轮：`mrdoob/three.js` `examples/jsm/objects/Sky.js`（新版含 4 步体积云 ray marching + 512² HalfFloat 噪声 RT + WebGL2 要求，评估后拒绝）、`src/objects/Sprite.js`（采用 billboard 蒸汽思路，shared geometry/不投影/不参与拾取）。
- **边界（更新）**：8 个节拍已全部为 Sculta 3D 工位，Canvas2D 仅作历史回退；NPC 仍只有 Idle、无岗位微动作/跨拍过渡；真机打包/联机未实现；资产/数值/职责/作息其余口径不变。

---

## v1.4 验收（2026-12-23 04:55（历史））

范围：`demo/` 静态 H5 原型 **v1.4**（手机横屏 + 真实手势 + 7 个 3D 工位 + 1 个 2D 手势 + 八拍工作作息 + 头顶名牌 + 零资源 WebAudio） · 8 节拍 / 8 项工作 / 单机（联机未实现） · 未打包到 bilibilitoy / TapTap（等用户提供打包 CLI）。下方 v0.x–v1.3 各节保留为历史验收记录。

- **本轮改动**：`wash_face`（夜班冷水洗脸、个人状态）由 Canvas2D 升级为 Sculta 3D 走廊盥洗区工位，`renderer:'3d'`。`tools/build_sculta_assets.py` 新增 `WASH` 26 件 `work_wash_*`：走廊舱壁+奶油腰线/踢脚、奶油釉面墙砖+珊瑚腰花砖、地面+防滑筋、深青防滑垫、黄铜地漏、黄铜镜框+四角铆钉、镜下水木架、漱口杯+牙刷、按压洗手液瓶、黄铜毛巾杆、奶油毛巾+珊瑚条纹、`difference` 真中空陶瓷盥洗槽+前缘挡水条、黄铜托架+排水口、加粗黄铜鹅颈水龙头+红色冷水环、红色阀体+可旋转红色手轮+奶油轮帽、青绿冷水管路+管卡、镜上壁灯，以及槽内水面、落水柱、双圈涟漪 3 件动态件。全部 `sculta_compose` + `sculta_inspect` 闭合通过；全库 **223 OBJ / 163,802 三角面 / 6,447,533 B（约 6,296 KiB / 6.15 MiB）**（work3d 126）。
- **3D 工位与按住手势**：`work3d.js` 新增 `washRoot`、`_buildWash`、`_setupWash`、`_projectWash`、`_drawWashMirror`、`_updateWashVisuals`；相机 fov37 pos(0.48,2.88,4.05) lookAt(0.48,2.10,0)。按住墙上红色冷水阀手轮（实时投影 `wheelScreen/wheelRadiusPx`）→ `holding=true`、`progress += dt/1.6`，松手即停并 `breaks++`（与 2D 同口径），`breaks<=2` 为 good 否则 rough；未完成不 `_finish`、未收工不回写数值。视觉：手轮绕 Y 轴旋转、水柱闪烁落下、双圈涟漪扩散、槽内水面铺开、镜面水汽从落水点向外散开露出倒影底图（`CanvasTexture` 640×342，仅 `round(p*250)` 变化时重绘并 `needsUpdate`，不引入 `Reflector` 整场景 pass）；完成后镜面清明带高光、显示 `✓ 动作到位 · 个人状态调整`。
- **职责/作息**：`wash_face` 为个人状态、非岗位；`CREW_SCHEDULE.night4.ratedSeafarer.station='wash'`（`place` 仍 `corridor`、`status` 仍 `onWatch`），3D 盥洗区右侧站 **阿岚（值班水手·巡夜）** 及 `#workCrewLabels` 名牌；主场景走廊仍只阿岚一人。`main.js` 仪表标签 `action==='hold' && variant==='wash'` 显示「冲脸进度」。
- **测试实测**：`game.test.mjs` 通过（3D 7 / 2D 1、`wash_face.renderer` 与 `night4.ratedSeafarer.station='wash'` 断言）；`rig.test.mjs` 38,262 断言通过；`actions-smoke.mjs` **46/46**（`hold()` 兼容 3D `wheelScreen`；3D 冷水阀按住满 100% 评 good、收工后统计正确；`stationExpect.wash_face` 断言现场仅阿岚·巡夜名牌；水声/ripple 音效与循环零残留、无 console error）；`browser-smoke.mjs` 单独运行 **44/44**。用 `.work/with-server.mjs` 托管本地 8765 服务运行。
- **实拍**：新增 `docs/assets/demo/p0-work-wash3d-initial.jpg`、`p0-work-wash3d-mid.jpg`、`p0-work-wash3d-done.jpg`（1266×585，由 `.work/wash-shot.mjs` 截 `.work/action-shots/v14-wash-*.png` 转 JPEG；旧 2D 洗漱图 `p0-work-wash-done.jpg` 保留作历史证据），`docs/assets/demo/` 现共 42 张。
- **调研留痕**：`docs/RESEARCH_LOG.md` 第七轮：`mrdoob/three.js` `examples/jsm/objects/Reflector.js`（读后拒绝：额外整场景渲染 pass / WebGLRenderTarget / 斜裁剪投影，移动端不划算）、`src/textures/CanvasTexture.js`（采用按需 `needsUpdate`）、`examples/webgl_mirror.html`（仅取到页面标题/导航壳，未作实现依据）。
- **边界（更新）**：仅剩 1 个 Canvas2D 手势（离泊鸣笛）待 3D 化；NPC 仍只有 Idle、无岗位微动作/跨拍过渡；真机打包/联机未实现；资产/数值/职责/作息其余口径不变。

---

## v1.3 验收（2026-12-23 04:05（历史））

范围：`demo/` 静态 H5 原型 **v1.3**（手机横屏 + 真实手势 + 6 个 3D 工位 + 2 个 2D 手势 + 八拍工作作息 + 头顶名牌 + 零资源 WebAudio） · 8 节拍 / 8 项工作 / 单机（联机未实现） · 未打包到 bilibilitoy / TapTap（等用户提供打包 CLI）。下方 v0.x–v1.2 各节保留为历史验收记录。

- **本轮改动**：`meal_pour`（泡面注水、个人休息）由 Canvas2D 升级为 Sculta 3D 生活区茶水桌工位，`renderer:'3d'`。`tools/build_sculta_assets.py` 新增 `MEAL` 19 件 `work_meal_*`：生活区舱壁+护墙腰线/踢脚、地面、右墙圆舷窗+金框、木质茶水桌+奶油台面、深青餐垫、墙置物架+瓷碗叠+保温壶、电热水壶（青绿壶体/壶嘴/底座 + 深青盖/盖钮/提手）、真实开口泡面纸杯（`difference` 挖空）+珊瑚空心标签环、干面饼、汤面水位盘、水柱、蒸汽团。全部 `sculta_compose` + `sculta_inspect` 闭合通过；全库 **197 OBJ / 147,938 三角面 / 5,841,282 B（约 5,704 KiB）**（work3d 100）。
- **3D 工位与按住手势**：`work3d.js` 新增 `mealRoot`、`_buildMeal`、`_setupMeal`、`_projectMeal`、`_updateMealVisuals` 与帧率无关 `damp`；相机 fov37 pos(0.45,3.00,5.90) lookAt(0.45,1.55,0)。`handleScreen/handleRadiusPx` 由实时投影算出；按住水壶提手 → `holding=true`、`progress += dt/2.1`，松手即停并 `breaks++`（与 2D 同口径），`breaks<=2` 为 good 否则 rough；未完成不 `_finish`、未收工不回写数值。视觉：按住时水壶抬起并向杯口倾斜、水柱显隐、水位 `1.59→1.695` 随进度抬升、干面饼 `p<0.5` 后隐藏、蒸汽出现；完成时蒸汽持续、显示 `✓ 动作到位 · 个人状态调整`。
- **职责/作息**：`meal_pour` 为个人休息、非岗位，`CREW_SCHEDULE.meal` 未改（老周/阿岚 resting、station null），3D 工位现场 crew 为空、`#workCrewLabels` 无名牌；`main.js` 仪表标签 `action==='hold' && variant==='pour'` 显示「注水进度」。
- **测试实测**：`game.test.mjs` 通过（3D 6 / 2D 2、`meal_pour.renderer` 断言）；`rig.test.mjs` 38,262 断言通过；`actions-smoke.mjs` **46/46**（`hold()` 兼容 3D `handleScreen`、等待上限 30s；3D 注水按住满 100% 评 good、收工后统计正确；`stationExpect.meal_pour` 断言现场 crew 为空；bubble/water 音效与循环零残留、无 console error）；`browser-smoke.mjs` 单独运行 **44/44**。用 `.work/with-server.mjs` 托管本地 8765 服务运行，避免后台服务被回收导致 ERR_CONNECTION_REFUSED。
- **实拍**：新增 `docs/assets/demo/p0-work-meal-initial.jpg`、`p0-work-meal-mid.jpg`、`p0-work-meal-done.jpg`（1266×585，由 `.work/meal-shot.mjs` 截 `.work/action-shots/v13-meal-*.png` 转 JPEG），`docs/assets/demo/` 现共 40 张。
- **调研留痕**：`docs/RESEARCH_LOG.md` 第六轮：`mrdoob/three.js` `src/math/MathUtils.js` 的 `damp/lerp/clamp` 帧率无关公式 + `tweenjs/tween.js` README 的缓动/外驱 `update` 语义；采用 `damp` 公式与进度推进，不引入依赖。
- **边界（更新）**：仍剩 2 个 Canvas2D 手势（冷水洗脸、离泊鸣笛）待 3D 化；NPC 仍只有 Idle、无跨拍过渡；真机打包/联机未实现；资产/数值/职责/作息其余口径不变。

---

## v1.2 验收（2026-12-23 03:45（历史））

范围：`demo/` 静态 H5 原型 **v1.2**（手机横屏 + 真实手势 + 五工位 3D 设备/现场 NPC + 三工位 2D 手势 + 八拍工作作息 + 头顶名牌 + 零资源 WebAudio） · 8 节拍 / 8 项工作 / 单机（联机未实现） · 未打包到 bilibilitoy / TapTap（等用户提供打包 CLI）。下方 v0.x–v1.1 各节保留为历史验收记录。

- **本轮改动**：`handover_stamp`（值班交接章）由 Canvas2D 升级为 Sculta 3D 值班桌工位。`tools/build_sculta_assets.py` 新增 `HANDOVER` 16 件 `work_hand_*`（值班舱壁/地面/侧窗+金框、木质值班桌+双抽屉柜、青绿桌面、书写垫、记录簿硬封+纸页、印泥盒+朱红印泥、铜章体+木柄、签字笔、铜台灯+奶油灯罩），全部 `sculta_compose` 构建 + `sculta_inspect` `solid_check_passed=true`；全库 **178 OBJ / 134,904 三角面 / 5,332,243 B**（work3d 81）。
- **3D 工位与手势**：`work3d.js` 新增 `handoverRoot`、`_buildHandover`、`_setupHandover`；记录簿硬封+纸页挂在 0.72 rad 斜置阅读板上（`HAND.tilt`）；1024×448 纸页 `CanvasTexture` 绘制阿岚填写记录、大副复核、虚线“值班交接章·盖印处”，完成压实后按 `ink` 逐步显示朱红印章。按下桌面右侧铜章（桌面平面 `_planeHitY`，半径 0.62）→ 沿纸页平面拖动（`_pageHit`）→ 松手在签名线中央（`handTarget`，半径 0.36）→ 压实 0.26s → `misses<=1` 为 good 否则 rough；松手偏了记失手并回位；只有完成动作才 `_finish`，未收工不回写数值。相机 fov37 pos(0.65,3.12,7.45) lookAt(0.65,1.98,0)。
- **职责/作息驱动现场 NPC**：`CREW_SCHEDULE.handover.ratedSeafarer.station='handover'`（阿岚·`值班水手 · 填写交接`，桌右 x=2.62,y=-0.28）与 `chiefMate.station='handover'`（大副·`甲板部 · 复核`，桌左 x=-3.05,y=-0.18）；`main.js:initWorkCrewLabels` 增加 `chiefMate`，名牌走 `#workCrewLabels` 实时投影；船长仍留主场景驾驶台。仪表标签 `stamp` 显示“交接章进度”。
- **测试实测**：`game.test.mjs` 通过（3D 任务 5 / 2D 3、handover station 断言）；`rig.test.mjs` 38,262 断言通过；`actions-smoke.mjs` **46/46**（交接章用 `homeScreen/targetScreen` 实时投影真实触摸完成，交接桌现场仅阿岚+大副且名牌文字匹配；音效含 `stampUp/stampThud`，总声部 268，17 类齐全、openLoops=0）；`browser-smoke.mjs` 单独运行 **44/44**（无 console error）。两次浏览器测试未并行，且服务需保持 `http://127.0.0.1:8765/` 为 200（曾因后台服务被回收出现连接拒绝/`#app` null，重启服务后复跑通过）。
- **实拍**：新增 `docs/assets/demo/p0-work-handover-initial.jpg`、`p0-work-handover-mid.jpg`、`p0-work-handover-done.jpg`（1266×585，由 `.work/handover-shot.mjs` 截 `.work/action-shots/v12-handover-*.png` 转 JPEG），`docs/assets/demo/` 现共 37 张。
- **调研留痕**：`docs/RESEARCH_LOG.md` 第五轮，核对 `mrdoob/three.js` DragControls/DecalGeometry、`pmndrs/use-gesture`；采用拖动状态机，不引 addon/依赖，章印迹改用运行时 CanvasTexture。
- **边界（更新）**：仍剩 3 个 Canvas2D 手势（泡面注水、冷水洗脸、离泊鸣笛）待 3D 化；NPC 仍只有 Idle；联机/真机打包未实现；资产/数值/工作作息其余口径不变。

---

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

**v0.4 追加调研（仍先于写 3D 代码）**：`ceramicSoda/TexturePaint`（raycaster.intersectObject→`intersect.uv` 连续笔刷写入 DataTexture + marker 跟随；WIP，不照搬其整张 RGBA 逐 texel 循环）、`dgreenheck/threejs-3d-paint`（setFromCamera/intersectObjects 拾取；仅离散换色）、`benpurdy/threejs-decals`（动态贴花技术较老，不适用于实时擦除/覆盖）。结论：绑带用 Sculta 建模的刚性链节沿 3D 路径排布；维护面板用 Sculta 网格 + 运行时 UV + CanvasTexture 动态擦除/沉积；工具为 Sculta 网格刚体贴手。详见 [`RESEARCH_LOG.md`](RESEARCH_LOG.md) 深夜条目。

**v0.5 追加调研（先于写手轮 3D 代码）**：`neongloom/3d-knobs`（Three.js Raycaster 选中旋钮→`rotation.y`、上下限裁剪；但它是纵向拖动线性映射且自述 WIP，不照搬）、`g200kg/webaudio-controls`（pointerdown/move/up 起点与值、preventDefault、统一清理 mouse/touch/cancel；线性拖动只借输入生命周期）、`hacksalot/revolve.js`（`RadialAxis` 将数值范围线性映射到角度范围；只借角度映射，不引 2D 库）。结论：真手轮用 `atan2` 圆周拖动、跳变阈值、waste 质量；仪表指针由 Sculta 建模，progress→角度旋转。详见 [`RESEARCH_LOG.md`](RESEARCH_LOG.md) 深夜第二轮条目。

**v0.6 追加调研（先于写音效代码）**：`KilledByAPixel/ZzFX`（`AudioContext.createBuffer`/`createBufferSource`/`createGain` 纯代码合成，无资源短音效；不照搬逐样本大缓冲，改用振荡器+噪声节点实时合成）、`chr15m/jsfxr`（波形/频率滑变/包络设计；偏 8-bit，全用会假且不引库）、`goldfire/howler.js`、`Tonejs/Tone.js`（成熟库的超集，仅借首次手势解锁/master mute/切页暂停约定）。详见 [`RESEARCH_LOG.md`](RESEARCH_LOG.md) v0.6 条目。

**v0.7 追加调研（先于改岗位职责）**：`Space-Wizards/space-station-14`（Captain/ChiefEngineer 岗位 YAML：description、supervisors、accessGroups、startingGear、职责描述本地化）、`tgstation/tgstation`（`job_types/captain.dm` 的职责描述/supervisors/departments/job_flags）、`goonstation/goonstation`（`job_parent.dm` 的 requires_supervisor_job/ID卡权限、`jobs_command.dm` 的 Captain access_string/slot_card）。结论：岗位是数据实体，职责/上级/权限边界必须显式；任务带派工→执行→带班旁站→验收链；实习生只在授权旁站下协助，不代盖船长章；个人休息不派工不占考核。详见 [`RESEARCH_LOG.md`](RESEARCH_LOG.md) v0.7 条目。

**v0.8 追加调研（先于写船员模型/名牌）**：`mrdoob/three.js` `examples/jsm/renderers/CSS2DRenderer.js`（raw 7,971B：世界矩阵→相机投影→NDC→DOM，`visible = z in [-1,1]`，translate(-center%)；自写轻量投影，不引库）、`pmndrs/drei` README（屏幕空间/HTML overlay 是角色名牌常规方式；不引 React）、`mozilla/hubs` README（在线 3D 协作客户端，avatar/身份跨端统一）。取舍：六人共用 Sculta 刚体身体+岗位装备/配色；头顶 DOM 胶囊「名字+职位」；`CrewActor`+`getCrewLabelData()` 留作联机远端玩家复用。详见 [`RESEARCH_LOG.md`](RESEARCH_LOG.md) v0.8 条目。

**v0.9 追加调研（先于设备细节/重摆）**：`MrHakan/bridge3d` README（浏览器船桥模拟器：ECDIS 按型式认可海图系统排布、X-band radar PPI、驾驶台 3D 窗景同一模拟）→ 真实驾驶台是围绕操舵位的多工位/多仪表组织，给舵机控制台补车钟、VHF 电台/手麦/屏、六键开关阵列、下沿扶手；`jonghyun0000/project-poseidon` README（浏览器探索 12 艘船，从外部剪影到机舱内部机械，带航程照明）→ 机舱设备须有相邻管路/阀门/收集桶/地台，保养区须有地台/底座/工具车/耗材。取舍记录于 [`RESEARCH_LOG.md`](RESEARCH_LOG.md) v0.9 条目；细节多而有功能，不随机堆箱，不改变任何交互手势与评分逻辑。

**v1.0 追加调研（先于工作作息系统）**：`OpenMW/openmw` 的 `apps/openmw/mwmechanics/aiwander.cpp`、`aipackage.hpp`（实际读取）：AI package 持有活动半径 `mDistance`、持续时间/剩余时间 `mDuration/mRemainingDuration`、是否循环 `mShouldRepeat`、8 组 idle 权重与 `AiWanderStorage` 状态；说明 NPC 去处应结构化并随剩余时间/班次推进，不能固定站桩。`CleverRaven/Cataclysm-DDA` 的 `doc/JSON/NPCs.md`（raw 128KB 实际读取）：NPC 有 `job_description`、各自补货周期与睡眠/叫醒状态（`talk_wake_up`），说明静态岗位职责与动态值守/休息状态要分开存。取舍：`ROLES.duties/authority` 保持静态岗位；新增 `CREW_SCHEDULE[beat][role] = {status, place, station, location, brief, task}` 8×5=40 条驱动主场景/绑扎工位/值守板；不引入寻路/对话状态机。详见 [`RESEARCH_LOG.md`](RESEARCH_LOG.md) v1.0 条目。

**v1.1 追加调研（纯 HTML 路线延续）**：再次读取 `MrHakan/bridge3d` 的 `index.html`（111KB 单入口、viewport、相对资源）与 `package.json`（`type:module`，仅本地检查/测试，无原生壳），确认纯 HTML + ES Modules + 本地 Three.js 可持续承载密集仪表/多状态场景；`jonghyun0000/project-poseidon` README 证明浏览器 WebGL 可做多空间探索（其根 package.json 404，不假设构建细节）。取舍：不转 Unity/App、不引框架/在线素材，继续单入口 `demo/index.html` + 本地 vendored Three.js + Sculta Rattle；把既有 `CrewActor`/`#workCrewLabels` 投影层复用到其余三工位，新增背景仅 2 件 Sculta 模型保持同画风。详见 [`RESEARCH_LOG.md`](RESEARCH_LOG.md) v1.1 条目。

## 2. 资产口径（延续）

- 全部 **3D 模型仍是 Sculta Rattle**：v0.5 实测 **123 个 OBJ、96,478 三角面、3,842,704 B（约 3.66 MiB）**，全部通过 `sculta_inspect` 闭合校验；原 91 个未改，v0.4 新增 19 个，v0.5 再新增 13 个，`work3d` 合计 **32 个 / 28,674 三角面 / 1,185,075 B**。
- v0.4 的 19 个 `work3d` 资产：`work_cargo_deck / work_cargo_crate / work_cargo_guards / work_cargo_label / work_bg_containers_teal / work_bg_containers_coral / work_rig_spool / work_rig_ring / work_rig_ratchet_body / work_rig_lever / work_strap_link / work_maint_wall / work_maint_frame / work_maint_panel / work_tool_wire_handle / work_tool_wire_head / work_tool_paint_handle / work_tool_paint_ferrule / work_tool_paint_bristles`。
- v0.5 的 13 个 `work3d` 资产：`work_steer_console / work_steer_panel / work_steer_label / work_gauge_face / work_gauge_trim / work_gauge_needle / work_status_lamp / work_wheel_orange / work_sep_cabinet / work_sep_panel / work_sep_screen / work_sep_stripe / work_wheel_red`；全部由 `tools/build_sculta_assets.py` 经 MCP `sculta_compose` 建出、`sculta_inspect` 闭合通过。
- `src/work3d.js` 是 Three.js 3D 工位，几何全部来自上述 Sculta OBJ；运行时只做透视相机、灯光/阴影、相机射线与平面求交、UV 映射、姿态/实例排布与 CanvasTexture 更新。`work_maint_panel` 的 UV 由运行时按 Sculta 网格包围盒生成（只补贴图坐标，不改几何）；锈层/漆层为运行时交互材质，不是新的 3D 模型。
- `src/actions.js` 的 Canvas2D 真实手势引擎保留：v0.3 时负责全部 8 项；v0.4 后负责其余 6 项；v0.5 后负责 4 项 2D 动作（值班交接章、注水、冲脸、汽笛）以及无 WebGL 时的 2D 手轮回退；其 2D 画面不冒充 3D 模型资产。
- 角色刚性分段骨骼未改：`rig.test.mjs` 仍 **38,262 断言通过**，无软蒙皮权重。

## 2b. v0.4 Sculta 3D 工位验收

**绑扎（`lash_cargo`, `task.renderer='3d'`）**

- Sculta 3D 场景：风暴甲板、橙/奶标牌货箱、6 个护角、叠放集装箱剪影、左缠带轴、2 个 3D 导环、右棘轮底座+橙色可动手柄、最多 72 节 Sculta 绑带链节；Three 透视相机 `(1.55,3.05,8.9)` 望向货箱，ACES 色调、PBR 暖主光+冷补光+1024 阴影。
- 触控命中：输入端按相机投影点（带扣/导环/棘轮）接收真实 Pointer Events；拖动经相机射线与交互平面 `local y=-1.16` 求交，得到 3D 绑带端点。按手指端点与左/右 3D 导环距离 ≤0.40m 自动卡扣并固定该点。
- 可见动作：货箱绕底部枢轴随 `sin(clock*7.2)` 左右摇摆，张力↑摆幅从约 3.9° 降到 0；Sculta 绑带链节按折线累积长度动态排布（每 0.235m 一节、朝向切线、按段长缩放），从带扣一路铺过导环到棘轮；棘轮手柄（Sculta `work_rig_lever`）随手指左右偏移最多 ±0.26m，张力每移动 1m 增加 45，达到 100% 进入 locked，货箱静止、绑带绷直、目标脉冲圈消失并显示「动作到位」横幅。
- 质量：松开导致 `slackDrops≤2`、误点≤4 为 good；否则 rough。

**除锈→刷漆（`rust_paint`, `task.renderer='3d'`）**

- Sculta 3D 场景：深青墙、圆角框体、可贴图底板、Sculta 钢丝刷（木柄+双排钢丝束）与 Sculta 漆刷（橙柄+金属箍+青漆毛）。相机 `(0.55,2.72,7.35)`，真实阴影落在面板上。
- 射线→面板 UV：Pointer Events → 逻辑 960×540 → NDC → Raycaster → 平面 `local y=+0.49` → 面板 1024×512 纹理坐标；只在命中面板前表面时改 mask。
- 除锈：锈层离屏 canvas 用 `destination-out` 软边笔刷擦除，Sculta 网格上的 CanvasTexture 即时刷新；184 个锈点网格实时计数；80% 以后残余提示、94% 自动清除残锈、切到 paint 阶段并把钢丝刷换成漆刷模型；`wastedScrub` 超 6500 或漆越界 `overspray>1500` 为 rough。
- 刷漆：漆层 Canvas 以径向渐变湿漆笔划沉积，1024×512 纹理即时更新，702 个覆盖点计数；94% 自动补匀整面，漆材质 roughness 0.58→0.24、metalness 0.16→0.22，并叠高光斜条与闪光点，呈湿亮新漆。工具模型在命中点悬停、随指尖移动并随移动方向轻微倾斜，产生投影。
- 实测（真实触摸）：rust 184/184 清完、切 paint、waste=3588；paint 702/702 覆完、overspray=0、completed=true、quality=good、无 console error。

## 2c. v0.5 Sculta 3D 手轮工位验收

**应急舵机（`emergency_steer`, `action:'wheel', variant:'steering', renderer:'3d'`）**

- Sculta 3D 场景：深青圆角控制台台体/底座/顶檐/两侧握边、engine_teal 左右仪表嵌板、奶油铭牌条、左侧通用模拟表盘（gauge_cream 面 + 金色外圈与 7 枚立体刻度 + 橙色指针）、右侧两个状态灯球、中央橙色六辐手轮（轮缘 torus、轮毂圆柱、6 根辐条、6 个握球，共 2,404 三角面）。
- 相机 `(0.42,2.12,7.05)` 看 `(0,1.93,0)`，FOV33；工位面被完整框入横向 16:9 画布，真实 Three 阴影/高光/透视。
- 手势：按下须落在手轮相机投影圆心半径 0.25R–1.30R 内（R 为 3D 轮缘投影半径，实测 `center=(477.6,285.9)`、`radiusPx=83.79`、`outerRadiusPx=96.03`）；按住后以 pointermove 的屏幕相对于圆心 `atan2` 角度差累计**顺时针转动**（`|Δ|>0.8 rad` 视为跳变忽略；逆时针为 waste；误抓也累计）。累计 2π rad = 1 圈，目标 4π rad = 2.0 圈；`waste ≤ 0.3×4π` 且 `missedGrabs≤5` 为 good。
- 随动：`work_wheel_orange.rotation.y = rotation` 实际 3D 转动；指针按 `-135° + 270°×progress` 绕自身局部 Y 轴旋转（0% 指左下，50% 指正上，100% 指右下）；两个状态灯由红橙脉冲变绿色；进度条与教练提示显示当前圈数/目标圈数。
- 实测（真实触摸）：32 步 × 约 0.4 rad 圆周拖动完成 2 圈，`rotation=12.56637`、`waste=0`、`quality=good`、`percent=100%`、hint「手轮到位，压力表回稳，应急舵机绿灯亮起。」；完成未收工 `actionDone=true` 且 `session.actions` 仍不含该动作；收工后累计 actions=2、assessment=2、stats=(56,45,75)。

**油水分离器（`separator_valve`, `action:'wheel', variant:'separator', renderer:'3d'`）**

- Sculta 3D 场景：青绿机柜（主柜/底座/顶檐/双立柱，trim_teal）、dash_navy 左屏/右仪表/下板嵌板、黄色安全条、通用模拟表盘（缩放 0.76）、红色六辐排污阀手轮（2,580 面轮缘/轮毂/6 辐条/6 握球）、状态灯球、以及 `work_sep_screen` 面板上的运行时 CanvasTexture 电子屏。
- 电子屏内容：CanvasTexture 512×332 实时绘制 `油水分离器 · OIL SEPARATOR`、当前 ppm 大字、旁通进度条、`排油旁通 N% · 需要排污` / 完工 `排油正常 · 可继续值班`；随 progress 由 15 ppm→5 ppm 变色（黄→绿），与真实 3D 指针/状态灯一致。
- 手势：同样按住 3D 红色手轮投影轮缘做真实圆周顺时针拖动；目标 **1.5 圈 = 3π rad**（实测圆心 `(655.2,313.4)`、`radiusPx=67.76`、`outerRadiusPx=78.41`）。指针按 `-135° + 270°×(ppm/20)` 从 15 ppm 的高右位回转到 5 ppm 的高左位；报警灯红橙→绿。质量规则同舵机。
- 实测（真实触摸）：24 步圆周拖动完成 1.5 圈：`rotation=9.42478`、`waste=0`、`quality=good`、`percent=100%`、hint「排污阀到位，油水分离器回落 5 ppm，绿灯亮起。」；电子屏可见 `15 → 12 → 5 ppm`、旁通从 100% 回落；收工后累计 actions=5、assessment=4、stats=(53,45,84)。
- 说明：在 v0.5 自动化中，舵机与排污阀均使用真实 CDP touchMove 沿相机投影轮的圆周驱动；旧 2D 手轮引擎仍保留为无 WebGL 回退，但 `TASKS` 中两者 `renderer:'3d'`。

## 2d. v0.6 零资源 WebAudio 动作音效验收

- **实现**：`demo/src/audioscape.js` 的 `GameAudio` 类，约 280 行；不使用任何 mp3/wav/ogg、不 fetch 外部音频、不引第三方音频库。全部通过 `AudioContext.createOscillator` / `createBufferSource`（程序生成棕噪声缓冲）/ `createBiquadFilter` / `createGain` 包络连接 `master`（0.82）→destination。
- **解锁**：构造函数监听 `window pointerdown/keydown/touchstart`（capture，passive），首次真实手势懒创建 AudioContext 并 `resume()`；主试玩和静音按钮也会显式 `unlock()`。`state.audio.isRunning` 在首次真实点击后为 true。
- **环境底噪**：`startAmbient` 在 `startRun` 调用；棕噪声过 340Hz 低通 + 55Hz 正弦 + 82.41Hz 三角波，极低音量；进入工作台 `setDuck(true)` 目标电平降为 32%；关闭工作台恢复；结算/标题/图鉴停；HUD 静音时拆除环境节点，取消静音后在 play 中重建。
- **HUD 静音开关**：`#btnSound` 位于 HUD 右上（与 🎥、☰ 同区，不压警报栏）。点击 `toggleSound()`：`audio.toggleMuted()` → `master.gain.value=0`、停所有活动循环并拆环境节点，写 `localStorage['pc90-muted-v1']='1'`，按钮变 🔇、`aria-pressed='true'`、`aria-label='开启音效'`；再点恢复 `master=0.82`/重建环境/写 `'0'`/按钮 🔊/`aria-pressed='false'`。静音期间 `sfx()` 只累加 `mutedEvents` 并返回 false，**不创建任何 WebAudio 声部**。
- **动作声部映射（17 类短音 + 2 类循环）**：见 [`demo/README.md`](../demo/README.md) 的 v0.6 音效节；`ActionStation` 与 `Work3DStation` 均接收 `onSound` 回调，由 `main.js:handleActionSound` 分派短音与 `water/horn` 循环。所有音频异常被隔离（audio 失败不影响手势/结算）。
- **自动化实测（`actions-smoke.mjs`，v0.6 时 39/39、v0.7 时 41/41、v0.9 现 43/43，Edge headless + Swiftshader，真实 CDP 触摸）**：
  - 首次点击开始后：`{supported:true, unlocked:true, running:true, ambient:true, total:1, aria:'false', text:'🔊', ui:1}`。
  - 点击 HUD 静音后：`{muted:true, gain:0, aria:'true', text:'🔇', before:3, after:3, mutedEvents:1, ambient:false, loops:0, stored:'1'}`。
  - 再点取消静音：`{muted:false, gain:0.81999999, aria:'false', text:'🔊', ambient:true, stored:'0'}`。
- 完成 8 个动作+音效流程后（v0.7 多了岗位板一次 UI 音）：共创建 **270** 个短声部；`missing:[]`；计数 `ui:3, alert:8, stampUp:2, hook:3, ratchet:5, lock:3, success:8, collect:8, wheelTick:49, wheelReverse:2, stampThud:1, bubble:14, ripple:16, scratch:10, stageSwap:1, paint:12, hornSteam:15`；循环启动 `water:2, horn:1`，结束时 `openLoops:0, ambient:false`（进入结算环境音停止），无 console error。
- **边界**：验证的是 WebAudio 图与可观察状态/声部生命周期，不替代人耳试听；音量比例/音色可在真机试听后调。无 BGM/人声/音效文件；iOS Safari 首次触摸解锁与静音键行为需真机复验。

## 2e. v0.7 六岗位职责、权限与个人休息区分验收

**数据层（`demo/src/game.js`）**

- `ROLES` 六岗：`intern 你（实习水手）`、`chiefEngineer 老轨（轮机长）`、`chiefMate 大副（甲板部负责人）`、`bosun 老周（水手长）`、`ratedSeafarer 阿岚（值班水手）`、`captain 船长（全船总指挥）`。每岗含 department、supervisor、color、badge、3 条 duties、authority 权限边界。
  - 你（实习水手）：跟随大副/老周/老轨轮岗，在带班/旁站下动手协助；**不独立操作关键设备、不持船长章/部门复核章、不单独签发交接记录**；个人休息调整状态。
  - 老轨（轮机长）：机舱动力/舵机液压/防污染设备总责；先授权→再旁站→后复核；向船长报告。
  - 大副：甲板作业计划/交底、绑扎/保养质量验收、复核交接记录；不替船长下离泊令。
  - 老周（水手长）：带班去现场、盯绑扎受力路线与保养工序、安全看护并向大副报验；不签复核章。
  - 阿岚（值班水手）：巡视/异常报告、填写本班交接记录、搭手协助；不单独盖复核章、不替代带班/船长。**全项目统一为值班水手，不再出现“阿岚（实习水手）”**。
  - 船长：全船安全/船期/对外联络最终责任；离泊等关键节点下令并放行；全船最高指挥权。
- `TASKS` 每项新增 `workType / department / dispatcher / executor / onSite / verifier / authority`；`resolveTask` 把 `workType/department/roles/authority` 写入每个 summary.actions 条目。
- **6 项岗位工作**（派工→执行→带班/旁站→验收）：
  1. 货箱绑扎：大副 → 你 → 老周（带班）→ 大副；警报由老周喊话，广播由大副验收口吻。
  2. 应急舵机：老轨 → 你 → 老轨（授权旁站）→ 老轨；教练明确“老轨授权并旁站，听我口令”。
  3. 值班交接：大副（复核派章）→ 你 → 阿岚（填写/交班）→ 大副；任务标题「航海日志待盖交接章」；教练「拿起值班交接章（不是船长章）」；2D 日志画面写「交班人：阿岚（值班水手）/ 接班人：你（实习水手）/ 复核人：大副（甲板部）」，印章为「交接确认」，页脚「大副复核 · 实习水手代盖交接章」。
  4. 油水分离器：老轨 → 你 → 老轨（授权旁站）→ 老轨；警报/教练均为老轨下令并旁站。
  5. 护栏除锈刷漆：大副 → 你 → 老周（带班）→ 大副；警报/教练由老周带班交底，大副验收。
  6. 离泊鸣笛：船长 → 你 → 老轨（见证）→ 船长；警报/教练/广播均以船长下令与验收口吻。
- **2 项个人休息（非岗位）**：泡面注水、冷水洗脸 `workType:'personal'`，dispatcher/onSite/verifier 均为 null；tag/教练/广播/日志标明「个人休息/个人状态 · 非岗位」；bubble/ripple/water 等音效保留，但无派工链、不占考核加分；assessment 仍为 0，全 good 总分仍 6 / ¥7,280。

**可见层**

- HUD 右上新增 📋 `#btnRoles`；点开 `#roleBoard` 六张岗位卡（角色徽章、姓名/职位、部门/上级、职责列表、权限边界）+ 页脚“岗位工作 vs 个人休息”提示；暂停菜单也加入口。844×390 实测 `scrollHeight=342, clientHeight=342`（无滚动完整可见）；打开时 `updatePlay` 冻结值班，Esc/返回关闭。
- 每拍警报卡 `#alertDuty`：显示 `岗位职责 · 部门` + `派工 X → 执行 你·实习水手 → 带班/旁站 Y → 验收 Z`；个人休息显示 `个人休息 · 非岗位` + 授权说明。
- 工作站 `#wsDutyChain`：四个角色芯片（派工/执行/带班旁站/验收）或个人休息说明；eyebrow 变为「Sculta 3D 岗位工位 / 岗位工位 / 个人状态调整」。
- 2D 完成徽章与 3D 完成横幅显示对应验收人（大副已验收/老轨已验收/船长已验收）或个人状态提示，不再一律“老轨点名”。
- 结算日志卡标题「动手记录 · 岗位工作与个人调整」，8 行以 `[岗位]`/`[个人]` 标记；「同船的人」两行列全六人。

**自动化证据**

- `game.test.mjs` 新增岗位断言全部通过：六岗身份/职责/权限、6 岗位 + 2 个人分类、角色链合法且实习生从不是验收人、关键岗位链（大副/老周/老轨/阿岚/船长）、日志不拿船长章、个人休息 assessment=0、结算 6 人、summary.actions 带职责字段。
- `actions-smoke.mjs` **41/41 通过**：新增两项——
  - 真实点击 HUD 岗位板：`{visible:true,cards:6,roles:[intern,chiefEngineer,chiefMate,bosun,ratedSeafarer,captain],footer:true,scrollH:342,clientH:342}`，返回后隐藏。
  - 8 拍逐拍读取 `#alertDuty + #wsDutyChain` 文本：全部命中预期岗位/部门/角色/验收词；泡面、洗脸两拍只显示个人休息、无派工箭头/无验收；值班交接拍教练含「值班交接章」且不含「拿起船长章」。

## 2f. v0.8 六名船员 3D 现场模型与头顶「名字 + 职位」名牌验收

**模型资产**

- `tools/build_sculta_assets.py` 新增 `NPC` 6 件（全部 `sculta_compose` 建模、`sculta_inspect solid_check_passed=True`）：`npc_captain_visor`（船长深青帽檐，挂头部）、`npc_captain_braid`（金色帽箍+帽徽）、`npc_epaulettes`（船长/大副金肩章，挂躯干）、`npc_safety_helmet`（通用安全帽：老轨橙/大副白/老周黄，运行时克隆材质换色）、`npc_hi_vis_vest`（老周橙色高可视背心）、`npc_toolbelt_pouch`（老轨木色工具袋）。
- 全库 **129 个 Sculta OBJ / 101,300 三角面 / 4,040,584 B（约 3.85 MiB）**；`character` 组由 24→30（含新 NPC 装备），`work3d` 仍 32。
- `demo/src/crew.js`：`CrewActor(lib, baseMaterials, roleId)` 用 `CharacterRig` 同一套刚体 `char_*` 骨架（无软蒙皮/无自由布娃娃）实例化每名 NPC，`crewMaterials` 以岗位调色板重映射材质键；`_addRoleCostume` 挂岗位装备并隐藏原帽子（船长保留白帽体改挂帽檐/帽徽）。`ROLE_TAGS` 提供头顶职位短标签。
- 六人辨识：
  - **你（intern，第三人称头像）**：`cream→hull_orange`（橙帽）、`shirt→container_cream`（奶白衫）、`overalls→trim_teal`、`accent→container_yellow`；与阿岚原版区分，`Stage.rig = new CharacterRig(lib, crewMaterials(materials,'intern'))`。
  - **阿岚（ratedSeafarer）**：不覆盖调色板，保留 Sculta 奶油帽+橙帽带/橙袖+青绿背带裤。
  - **老轨（chiefEngineer）**：橙安全帽（`helmet-chiefEngineer`）+深青衬衫/长裤+工具袋。
  - **大副（chiefMate）**：白安全帽+金色肩章+奶白衫+深青裤。
  - **老周（bosun）**：黄安全帽+橙色高可视背心+青绿裤。
  - **船长（captain）**：白顶帽体+深青帽檐+金帽箍/帽徽+金肩章+奶白衫+深青裤。

**现场站位（主 Stage.scene，非图鉴独享）**

- `Stage._layoutCrew(viewName)`：`bridge/bridge-fixed/bridge-photo/bridge-third` 显示 3 人：老轨（左前 `x=-2.18,y=.62`, yaw π+.32, scale .80，面向镜头略朝中）、大副（右后 `x=1.05,y=1.75`, yaw π-.22, scale .78，位于警报栏左侧不遮挡）、船长（中后 `x=0,y=2.18`, yaw π, scale .78，在控制台后可见头部/帽/上半身）；`corridor` 显示老周（前左 x=-.42,y=.15,yaw π+.16,scale.72）与阿岚（后右 x=.42,y=1.45,yaw π-.16,scale.72，适配 1.7m 窄走廊，不穿墙）；`stage`（角色图鉴）六人列队（你前景大 + 五 NPC 后排）。其他视图隐藏。NPC 每帧 `rig.update(dt,'idle')` 有轻微待机呼吸/摇摆。
- 实拍目视：驾驶台 3 人（老轨橙帽左前、大副白帽中右、船长白顶帽金徽中后）全部可见且名牌不被警报遮挡；走廊老周/阿岚全身可见不穿墙；图鉴六人全部入镜（你橙帽奶白衫、老轨橙帽、大副白帽、船长白帽金扣、老周黄帽橙背心、阿岚奶油帽橙衫）。

**头顶名字 + 职位标签**

- `CrewActor.labelAnchor`（rig 本地 z=2.18，随骨骼 root .92 缩放）与 `Stage.playerLabelAnchor`；`Stage.getCrewLabelData()` 对每个 visible actor `getWorldPosition` → `camera.project` → `{roleId,name,tag,nx,ny,visible}`（`visible = z∈(-1,1) 且 |ndc.x|<1.12, |ndc.y|<1.16`）；第三人称或 `stage` 视图追加 `intern`（名字「你」）。
- `main.js:initCrewLabels/updateCrewLabels`：为 `intern + CREW_ROLE_IDS` 建 `.crew-tag` DOM（`<b class=crew-name>名字</b><span class=crew-role style=--role-color>职位</span>`）；每帧把标签定位到 `nx*rect.width, ny*rect.height`，`transform:translate(-50%,-100%)` 悬在头顶；`.crew-tag::after` 小三角指向角色；`pointer-events:none`；`#hud.photo .crew-labels` 隐藏，`workOpen`/非 play 也隐藏。
- 名牌映射：`你→实习水手`、`老轨→轮机长`、`大副→甲板部负责人`、`老周→水手长`、`阿岚→值班水手`、`船长→全船总指挥`，各带 `ROLES[roleId].color` 职位底色。驾驶台三名牌 + 第三人称玩家名牌实拍见 `p0-alert-rail.jpg`；走廊两名牌实拍见 `p0-crew-corridor.jpg`；角色图鉴实拍见 `p0-crew-gallery.jpg`。

**联机复用边界（本轮不实现网络）**

- `CrewActor(lib,materials,roleId)` 无单机状态；`crewMaterials`/`ROLE_TAGS`/`CREW_ROLE_IDS` 纯数据；`Stage.getCrewLabelData()` 返回数组可以追加远端条目 `{roleId, name: 远端昵称, tag: ROLE_TAGS[roleId], nx, ny, visible}`。远端玩家只需遵循同一 ROLES 岗位与 `CrewActor` 工厂即可保证画风、体型、头顶名字+职位一致。
- 尚未实现：WebSocket/服务器权威同步、远端玩家移动插值、名牌防冒名/审核、房间/匹配；这些不伪装成已落地。

**自动化证据（v0.8）**

- `browser-smoke.mjs` **44/44 通过**（新增第 44 项）：切第三人称后 `playerVisible=true, cameraMode='third'`，可见名牌含 `intern/你/实习水手`、`chiefEngineer/老轨/轮机长`、`chiefMate/大副/甲板部负责人`、`captain/船长/全船总指挥`；无 console error。
- `actions-smoke.mjs` **43/43 通过**（新增两项）：
  - 驾驶台：`npcCount=5, allRigged=true`，visible=[chiefEngineer,chiefMate,captain]，名牌三项文字/坐标均有效，`captainVisor/engineerHelmet/bosunVest` 均存在。
  - 夜班洗脸拍进入走廊前：`view='corridor'`，visible=[bosun,ratedSeafarer]，名牌 `{老周,水手长}`、`{阿岚,值班水手}`，其余 3 人隐藏。
- `game.test.mjs`（规则/六岗）与 `rig.test.mjs`（38,262 断言）继续通过。

## 2g. v0.9 四工位设备细节、真实摆放与驾驶台地板站位验收

**资产与总量**

- Sculta `DETAIL` 新增 31 件（全部 `sculta_compose` 以真实基元/布尔组合，`solid_check_passed=True`）：`work_cargo_ribs/hazard/eye/bollard/firebox`、`work_bg_teal_ribs/bars`、`work_bg_coral_ribs/bars`、`work_maint_floor/stand/mat/toolcart/cart_tray/paint_can/paint_top/pipes/valve`、`work_steer_telegraph/telegraph_lever/vhf/vhf_display/switches/grabrail`、`work_sep_wall/floor/pipes/valve/bucket/oil/vent`。
- 全库 **160 OBJ / 121,154 三角面 / 4,800,476 B（约 4.58 MiB）**；`work3d` 32→63，`character` 仍 30，`ship/engine/bridge/corridor/cabin` 不变。
- 3D 构建全部在 `demo/src/work3d.js` 的 `_buildCargo/_buildMaintenance/_buildWheels` 实例/刚性挂接（不是运行时手搓几何）。旧交互对象（导环、绑带链节、棘轮手柄、手轮、表盘、指针、状态灯、电子屏、钢丝刷/漆刷、锈/漆 CanvasTexture）保持不变，未新增任何选项按钮或评分分支。

**逐工位验收（v0.9 实拍目视 + 结构与尺寸）**

| 工位 | 新放置细节 | 实拍结果 |
| --- | --- | --- |
| 货箱绑扎 `_buildCargo` | `work_cargo_ribs`（主箱左右各 5 条竖筋+顶 3 条横筋，挂 `cargoRig` 随箱体一起摇动）、`work_cargo_hazard`（前下缘反光条+两枚护角反光片，挂 `cargoRig`）；`stage`：背景青/珊瑚叠箱波纹板（各 10/9 条）、右下双门锁杆+把手、甲板前沿 4 只 D 形系固环 `x=-4.05,-2.35,1.95,4.05,y=-2.28`、左右双柱系缆桩、珊瑚箱前消防箱+灭火器轮廓 `(3.55,1.34,1.45)` | 截图 `p0-work-lash-initial.jpg`：背景叠箱不再是光滑大色块，前景甲板有系固点/系缆桩/消防箱；主箱黄色反光条与波纹可见，绑带轴/棘轮/导环仍清楚可操作。 |
| 护栏保养 `_buildMaintenance` | `work_maint_floor`（防滑格栅地台+10 条凸筋）、`work_maint_stand`（深青检修底座柜+两根支撑立柱）、`work_maint_mat`（左前黄色警示胶带四条细边，不是整块大黄色楔形）、`work_maint_pipes`（左右立管+顶横管+弯头+法兰）、`work_maint_valve`（左立管珊瑚红手轮 `(-4.16,.73,1.62)`）、`work_maint_toolcart`（右前青色四轮工具车+推把）、`work_maint_cart_tray`（橙色托盘）、`work_maint_paint_can`（深色开盖桶）、`work_maint_paint_top`（青绿漆液面）均放工具车托盘 `(3.26,-.42,.92)` | 截图 `p0-work-rust-before.jpg`：掉漆底板不再孤悬黑墙；下缘有底座/地台，左管+红阀、上横管、右下工具车与开盖漆桶可见，黄色胶带边框只在底部露出细线，不抢底板主体。 |
| 应急舵机 `_buildWheels` steerRoot | `work_steer_telegraph` 车钟底座 `(-2.02,-.09,.92)`、`work_steer_telegraph_lever` 黄铜手柄 `(-2.02,-.20,.98)` 绕 Y 倾 0.38rad；`work_steer_vhf` 深青电台+手麦+螺旋线 `(2.02,-.06,1.02)`、`work_steer_vhf_display` 薄荷绿频道屏+两键同位置；`work_steer_switches` 六键奶油/黄铜板 `(1.78,0,2.08)`；`work_steer_grabrail` 青色扶手 `z=.56` | 截图 `p0-work-steering-initial.jpg`：左下黄铜车钟、右下 VHF/手麦/绿屏、右盘六键开关、下沿青色横扶手填满原本空白的台面/前脸；橙手轮、表盘、状态灯仍居中可辨。 |
| 油水分离器 `_buildWheels` sepRoot | `work_sep_wall`（青绿机舱墙+踢脚）、`work_sep_floor`（格栅地台）、`work_sep_pipes`（右立管+左立管+顶横管+弯头+底部排油短管）、`work_sep_valve` 左侧红手轮 `(-2.72,.34,2.36)`、`work_sep_vent` 左嵌板下部 5 片钢蓝百叶+四角螺钉（无背板，深色嵌板从缝中透出）、`work_sep_bucket` 油污收集桶 `(1.28,-.84,0)`、`work_sep_oil` 深色废油液面 | 截图 `p0-work-separator-initial.jpg`：顶部左右蓝管/弯头包住机柜、左侧红阀、屏幕下方蓝百叶清晰、底部排油短管对准收集桶，机舱墙/地台不再空荡；电子屏 15ppm、红手轮、压力表保持可读。 |

**主场景船员写实站位（`demo/src/stage.js:CREW_LAYOUTS.bridge`）**

- 三人全部站在驾驶台地板（z=0），不再放到控制台后面（旧版会出现只露头，或腿从台底穿出像被腰斩）。`老轨`：x=-3.05,y=1.05,scale .68,yaw π+.45（左舷靠窗机舱联络位，略朝当班中心）；`大副`：x=-1.85,y=.65,scale .68,yaw π+.50（左舷靠舵轮当班位，略朝右）；`船长`：x=.69,y=.35,scale .70,yaw π-.40（右舷舵轮旁，略朝左面对两人）。均位于 `worldRoot` 地板、面向当班中心，名牌不重叠且都在警报栏左侧完整可见。实拍 `p0-alert-rail.jpg`：老轨/大副/船长全身及名牌均可见，舵轮主体与中央仪表可辨，警报卡不被遮挡；走廊老周/阿岚与舞台图鉴排布保持 v0.8。

**回归证据**

- `actions-smoke.mjs` **v0.9 时 43/43、v1.0 现 45/45 通过**：在新增 31 件几何后，8 项真实触摸动作仍全 good（绑扎 3 导环+棘轮 100%、除锈 184/184→刷漆 702/702、舵机 2.0 圈、排污阀 1.5 圈、2D 交接章/泡面/洗脸/汽笛），考核 6 / ¥7,280；岗位/船员名牌/音频生命周期/重置全部保持通过，无 console error（v0.9 日志音频短声部 268，因岗位板打开早于警报音时序少收 1 个 alert 声，17 类音效全部命中、循环零残留）。
- `browser-smoke.mjs` 最终结果见 5.2；`game.test`（六岗/8任务/评分）与 `rig.test`（38,262 关节限位断言）不受模型数量影响，继续通过。

## 2h. v1.0 NPC 工作作息 / 岗位值守与现场出现验收

**数据层（`demo/src/game.js:CREW_SCHEDULE`）**

- 8 拍 × 5 名 NPC = **40 条**值守记录；每条形如 `{status, place, station, location, brief, task}`：
  - `status`: `onWatch`（当班值守）/ `working`（现场作业）/ `resting`（休班休息）；
  - `place`: `bridge`（驾驶台）/ `corridor`（走廊）/ `engine`（机舱）/ `deck`（甲板/船首）/ `rest`（生活区休息）；
  - `station`: 目前绑扎甲板为 `'cargo'`（其余 null，留扩展）；
  - `location` 精确岗位、`brief` 职责板短标签、`task` 该班实际工作/休息理由。
- 八拍在岗/去处表（驾驶台/走廊主场景可见真身）：

| 拍 | 主场景真身 | 其他 NPC 去向 | 休息/不在场理由 |
| --- | --- | --- | --- |
| shift1 04–08 绑扎 | 大副（甲板作业指挥）+船长（全船指挥） | 老轨→机舱主机集控位值班；老周/阿岚→甲板货舱 2 号箱绑扎点（进入绑扎 3D 工位） | 老轨不在驾驶台；老周/阿岚不在驾驶台 |
| storm 06:10 应急舵机 | 老轨（应急舵机旁站）+大副（甲板警戒）+船长（应急指挥） | 老周→甲板巡查加固；阿岚→甲板警戒传令 | 只有应急旁站时老轨才上驾驶台 |
| handover 08:00 交接 | 大副（复核交接）+阿岚（交接填写位）+船长（监督） | 老轨→生活区交班后休息；老周→甲板部交班后休息 | 夜班下来的老轨/老周不围观交接；阿岚是交班记录填写人 |
| meal 09:00 泡面 | 玩家宿舍无同事（机舱/驾驶台/生活区休息舱不在本场景） | 老轨→机舱值守；大副/船长→驾驶台值守；老周/阿岚→生活区船员休息舱休息/用餐 | 玩家个人休息不等于全船停工；只有 NPC 休班的在休息舱，值班者仍在岗 |
| shift3 20–24 排污阀 | 老轨（驾驶台轮机监控位）+大副（甲板值班位）+船长（全船指挥） | 老周→生活区休班休息；阿岚→甲板夜班巡视 | 老周 20:00 后休班，不在驾驶台；老轨为用户告警旁站 |
| night4 00–04 冷水脸 | **走廊只出现阿岚（值班水手·夜班巡视线）** | 老周→生活区休班休息；船长/大副→驾驶台夜航；老轨→机舱夜班值班 | **老周休班不再站在走廊**；夜巡是值班水手阿岚职责 |
| dawn 04:00 护栏保养 | **走廊出现老周（带班前往保养点）+阿岚（随班搭手）** | 老轨→机舱准备交接；大副→驾驶台保养验收位；船长→驾驶台指挥 | 甲板保养由水手长带班+值班水手搭手；大副在驾驶台安排/准备验收，不挤走廊 |
| port 04:30 离泊 | 整船外景不显示内部 NPC | 船长→驾驶台/船首离泊总指挥；大副→船首系解缆指挥；老轨→机舱离泊值守；老周→甲板解缆带班；阿岚→甲板解缆搭手 | 全员在岗但分守各自离泊岗位；不把人物穿帮贴到船壳/甲板外景上 |

**表现层**

- `Stage`：新增 `CREW_SLOTS`（bridge 的 chiefEngineer/ratedSeafarer/chiefMate/captain 四个岗位位；corridor 的 bosun/ratedSeafarer 两个位）、`CREW_GALLERY`（图鉴六人不变）、`Stage.crewBeat` 与 `setCrewBeat(beatId)`；主循环每帧在 play 时调用 `setCrewBeat(session.beat.id)`，仅在换拍时 `_layoutCrew(view)`，按 `schedule[role].place === zone` 决定 hide/show。title/未开班回退旧固定阵；gallery 始终全五人。
- `Work3DStation`：新增 `workCrew` 两名 `CrewActor`（bosun 老周、ratedSeafarer 阿岚）挂在 `cargoRoot`，站在货箱后侧甲板：老周 `(-3.72,1.16,0)` yaw π+.20 scale .70、阿岚 `(2.02,1.12,0)` yaw π-.18 scale .66；不挡绑带轴/导环/棘轮命中区；仅 `lashing` 且 `CREW_SCHEDULE.shift1[role].station==='cargo'` 时显示，reset/切工位隐藏；`update` 每帧 Idle，`getCrewLabelData()` 投影头顶锚点。实拍 `p0-work-lash-initial.jpg`：两人分别位于青/珊瑚背景箱前，名牌 `老周｜水手长 · 带班`、`阿岚｜值班水手 · 搭手`，不遮主操作。
- `index.html`：`.ws-stage` 内新增 `#workCrewLabels` 图层；`main.js:initWorkCrewLabels/updateWorkCrewLabels` 把工作台 3D canvas 投影到该层，只在 `workOpen && workEngine===work3d && state.kind==='lashing'` 时显示两人，其他工位/关闭后整层 hidden；不与主场景 `#crewLabels` 混用（DOM 分开，避免驾驶台标签误显示甲板人员）。
- `roleBoard`：header 下新增 `#roleBoardNow` 实时值守行；`main.updateRoleBoardNow()` 在 `openRoleBoard()` 时写入当前 beat 五人短状态，如 `当前 04:00–08:00 班 值守：老轨 机舱值班｜大副 驾驶台当班｜老周 甲板 · 带班绑扎｜阿岚 甲板 · 搭手作业｜船长 驾驶台指挥`；title 属性附精确 `location · task`。CSS 调整（头部新行 + 间距/内边距收紧）后 844×390 六卡+页脚仍无滚动（actions-smoke `scrollH<=clientH+1` 实测通过）。实拍 `p0-role-board.jpg`。

**自动验证（v1.0 最终）**

- `game.test.mjs`：新增作息断言全部通过（40 条完整/合法、resting 必在 rest/station null、八拍驾驶台/走廊名单逐拍断言、port 全员在岗）；原有六岗/评分/日志断言继续通过。
- `actions-smoke.mjs`：**v1.0 时 45/45 通过（v1.1 现 46/46，见 2i）**（v0.9 43 项 + 新增 2 项）：
  - 职责板检查增加 `roleBoardNow` 文本断言；`scrollH<=clientH+1` 通过。
  - shift1 驾驶台检查改为只可见 `[captain,chiefMate]` 两名真身/名牌、无 chiefEngineer；装备模型仍全部存在。
  - 新增 **8 拍主场景真身与作息匹配**：逐拍捕获 `view/beat/visible/tags`，按上表断言 8 个任务（meal/cabin、port/ship 为空；night4 只有阿岚；dawn 老周+阿岚；其余驾驶台名单如上），全部通过。
  - 新增 **绑扎甲板现场真身**：`workCrew` visible=[bosun,ratedSeafarer]，`#workCrewLabels` visible=true，名牌 `老周 / 水手长 · 带班`、`阿岚 / 值班水手 · 搭手`，坐标 >0；全部通过。夜班走廊检查改为只可见阿岚，老周休班不出现，通过。
  - 8 项真实动作仍全部 good、考核 6、¥7,280、日志 8 条、17 类音效命中、循环零残留、无 console error。
- `browser-smoke.mjs`：**44/44 通过**；第三人称检查改为 shift1 驾驶台只出现 `你 / 实习水手`、`船长 / 全船总指挥`、`大副 / 甲板部负责人` 名牌，不出现老轨；其余布局/镜头/3D 绑扎/暂停/多尺寸回归保持通过。
- 实拍更新：`p0-role-board.jpg`（实时值守行）、`p0-work-lash-initial.jpg`（老周/阿岚绑扎现场）、`p0-crew-corridor.jpg`（夜班只有阿岚巡视）、`p0-alert-rail.jpg`（已重拍为 04:00 驾驶台大副+船长两人，老轨不在驾驶台、去机舱值班）。

**边界**：机舱/船首/休息舱/甲板其他位置尚未做成可进入场景，故只由值守板文字说明去向，不能走进去看到他们；应急舵机、油水分离器、护栏保养三个 3D 工位近景尚未放对应 NPC；NPC 无跨房间行走过渡与指向/交底动作；port 外景刻意不显示内部 NPC。下一步可按同一 `CREW_SCHEDULE` 把老轨旁站/老周带班/大副验收放进其余 3D 工位近景，并给 NPC 加岗位动作与行走过渡。

## 2i. v1.1 四工位现场 NPC（纯 HTML / 同画风）验收

**路线**：仍为单入口 `demo/index.html` + 原生 CSS + 浏览器 ES Modules + 本地 `demo/vendor/three.module.min.js` + Sculta Rattle OBJ；无构建步骤、无 CDN/外网请求、无原生壳/新框架。所有 NPC 复用 `demo/src/crew.js:CrewActor`（同一 `char_*` 刚体骨架、岗位调色、装备：老轨橙安全帽+深青制服+工具袋、老周黄安全帽+橙高可视背心），头顶名牌复用 `.crew-tag` 投影胶囊样式，风格与主场景/图鉴一致。

**资产**：新增 2 件 Sculta 模型（`sculta_compose` 构建、`solid=True`）——

- `work_steer_floor`（floor_slate）：12×4.2m 驾驶台防滑地台+肋条，承托应急舵机控制台与右侧旁站老轨。
- `work_steer_wall`（engine_teal）：12.5m 背景舱壁+腰线/踢脚，避免拉宽镜头后右侧只有渐变空背景。
- 全库 **162 OBJ / 122,810 三角面 / 4,862,831 B（约 4.64 MiB）**；work3d 65（v1.0 63 + 2），character 30 不变。

**工位现场 NPC 与构图（`demo/src/work3d.js`）**

| 工位 | 数据（`CREW_SCHEDULE`） | 现场真身与站位 | 相机 / 可读性 | 实拍目视 |
| --- | --- | --- | --- | --- |
| 应急舵机 `emergency_steer` | `storm.chiefEngineer.station='steering'` | 老轨 chiefEngineer，`steerRoot` 右侧地板 `x=3.62,y=.05,z=0,yaw=π-.32,scale=.68`；名牌 `老轨｜轮机长 · 授权旁站` | fov36, pos(.42,2.05,8.05), lookAt(.22,1.88,0)；控制台偏左中占约六成宽，老轨全身站右侧，橙手轮/表盘/六键开关/VHF 都清楚可见 | `p0-work-steering-initial.jpg`：老轨站在控制台右侧地台、橙帽/深青制服/工具袋与主场景一致，头顶名牌在画布内、不挡手轮或面板 |
| 油水分离器 `separator_valve` | `shift3.chiefEngineer.station='separator'` | 老轨，`sepRoot` 右侧地台 `x=3.55,y=.10,z=0,yaw=π-.32,scale=.68`；名牌同上 | fov36, pos(.46,2.08,8.20), lookAt(.25,1.86,0)；机柜偏左中，老轨站右侧地台，红手轮/电子屏 15ppm/压力表/排油桶无遮挡 | `p0-work-separator-initial.jpg`：老轨全身在机柜右侧，头顶职责牌清楚，机舱墙/地面/管路保持 |
| 护栏保养 `rust_paint` | `dawn.bosun.station='maintenance'` | 老周 bosun，`maintRoot` 地板 `x=4.62,y=-.35,z=0,yaw=π-.34,scale=.68`；名牌 `老周｜水手长 · 带班` | fov39, pos(.55,2.72,8.35), lookAt(.62,2.02,0)；底板/框架仍占左中约七成宽，老周站在四轮工具车右侧地面不被推车/漆桶遮住，全身可见 | `p0-work-rust-before.jpg`：黄帽橙背心的老周全身站在工具车右侧，头顶名牌在画布内；底板锈斑仍完整可操作 |
| 货箱绑扎 `lash_cargo` | `shift1.bosun/ratedSeafarer.station='cargo'` | 老周/阿岚在货箱后侧甲板（v1.0 站位不变） | 相机/手势不变 | `p0-work-lash-initial.jpg`：两名现场真身+职责名牌保持 |

- `Work3DStation.workCrew` 统一登记 5 个 actor 实例：`{roleId, rootName, station, tag, x,y,yaw,scale, actor}`；按 `rootName` 挂 `cargoRoot/maintRoot/steerRoot/sepRoot`（不是每帧新建，不泄漏）。
- `_showCrewFor(station, beatId)`：每拍 `_setup/_setupWheel` 先隐藏全部 workCrew，再只显示 `w.station===station && CREW_SCHEDULE[beatId][w.roleId].station===station` 的 actor 并 reset Idle。lashing→`cargo/shift1`；maintenance→`maintenance/dawn`；steering→`steering/storm`；separator→`separator/shift3`。其他工位/关闭/`reset()` 全隐。
- `getCrewLabelData()` 不再限定 lashing：对当前可见 workCrew 用 `labelAnchor.getWorldPosition→camera.project→NDC` 输出 `{roleId,name,tag,nx,ny,visible}`；`tag` 来自配置（`水手长 · 带班` / `值班水手 · 搭手` / `轮机长 · 授权旁站`）。`main.initWorkCrewLabels` 为 bosun/ratedSeafarer/chiefEngineer 建 DOM；`updateWorkCrewLabels` 只在 `workOpen && workEngine===work3d` 时显示 `#workCrewLabels`，按 `work3d.canvas.getBoundingClientRect()` 相对层定位，随镜头帧更新；不与主场景 `#crewLabels` 混用。
- 手势命中：所有投影（`_projectLashing/_projectWheel/projectPanelToScreen`）由相机实时计算，未写死像素；相机拉宽/移位后逻辑半径、圆心、面板 UV 映射自动同步。

**自动验证（v1.1 最终）**

- `game.test.mjs`：新增 station 断言（storm.chiefEngineer=steering；shift3.chiefEngineer=separator；dawn.bosun=maintenance）通过；原有 40 条作息/六岗/评分断言通过。
- `actions-smoke.mjs`：**46/46 通过**（v1.0 的 45 项 + 新增 1 项三工位现场 NPC 检查）。新增/强化：
  - 绑扎 `workCrew` 检查保持：visible `[bosun,ratedSeafarer]`，名牌 `老周/水手长 · 带班`、`阿岚/值班水手 · 搭手`。
  - 新增：`emergency_steer` 与 `separator_valve` 打开后 `workCrew.visible=[chiefEngineer]`，`#workCrewLabels` 仅 `老轨 / 轮机长 · 授权旁站` 一条、坐标 >0；`rust_paint` 打开后 `workCrew.visible=[bosun]`，仅 `老周 / 水手长 · 带班` 一条、坐标 >0；无无关人员，图层可见。全部通过。
  - 四工位真实触摸在新相机下全部 good：绑扎 3 导环+棘轮 100%、除锈 184/184→刷漆 702/702、舵机 2.0 圈、排污阀 1.5 圈；考核 6 / ¥7,280；主场景八拍作息检查、职责板实时行、音效循环生命周期全部通过、无 console error。
- `browser-smoke.mjs`：**44/44 通过**（横屏布局/第三人称名牌/3D 绑扎/暂停/多尺寸回归），无 console error。
- 实拍：初态 `p0-work-steering-initial.jpg`、`p0-work-separator-initial.jpg`、`p0-work-rust-before.jpg` 已更新为 v1.1；`p0-work-lash-initial.jpg` 保持 v1.0 现场两人；同步重拍各工位 mid/done 流程实拍。

**边界**：四个 3D 工位都有现场 NPC，但目前只做 Idle 待机，无指向/交底/复核动作与跨房间行走过渡；值班交接章、泡面、冷水脸、离泊汽笛四个动作仍是 Canvas2D 手势特写，尚无 Sculta 3D 工位与现场 NPC；机舱/船首/休息舱等仍不是可进入场景；联机网络层未实现。

## 3. 新交互流程与防绕过

1. **现场警报**：班次走到 `alertAt` 时 `session.taskActive=true`、班次计时冻结；`syncAlert()` 在右上角显示卡片（现场警报标签 / 标题 / 现场情况 / 需要动作 / 点按开工·亲手处理）。不弹居中模态，不出现 A/B 选项。
2. **可思考**：警报位置 `left=572, top=55, w=258`（844×390 实测；v0.7 加入职责链后高度约 206px，底边约 261，仍只在右侧列，不遮中央驾驶台；browser-smoke 以 `bottom < 0.70H` + `left > 0.60W` 验收）；不设倒计时。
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

### 5.2 横屏布局/输入生命周期 `node demo/tests/browser-smoke.mjs`（44/44 通过；v1.0 作息版）

环境：Microsoft Edge headless（Chromium SwiftShader WebGL），CDP 模拟 844×390 DPR1.5 触摸手机；另切 390×844 / 915×412 / 896×414。全部真实坐标点击先过 `elementFromPoint` 防遮挡校验；手势用真实 `Input.dispatchTouchEvent`。

覆盖摘要：
1. 844×390 加载直接横屏、无旋转提示、无 scroll overflow、**DOM 中无 `#eventLayer` / `.option-btn` 选择题元素**。
2. 标题分栏、主按钮 44px；渲染 15 draw calls / 24,488 tris，缓冲 1266×585。
3. 竖屏提示可真实点击「仍要继续竖屏预览」，转回横屏自动消失。
4. 六页签单行 40px 高、验收信息与角色按钮不重叠、角色搬货切换正常。
5. 开始 → 等现场警报：`left=572, top=55, w=258`，bottom≈196；HUD 状态左/广播中右仍可见；跳过按钮 disabled，文案含警报；**此时 actions=0/assessment=0**。
6. 点警报开工作台：`workEngine===work3d`，16:9 的 `#action3dCanvas` 552×318 在左，教练栏 232 在右，均在视口内；两步清单；收工按钮隐藏；屏幕出现 Sculta 3D 货箱/导环/棘轮/集装箱。
7. **真实触摸从带扣拖挂第 1 个 3D 导环** → state.next=1；点「先回驾驶台」→ 任务仍 pending、无奖励、警报 CTA 变「继续动作」；重开 → next 仍 1（3D 进度不重置）；继续拖过第 2/3 个 3D 受力点（右导环→棘轮）→ phase=tension、points=4。
8. 真实触摸按住 3D 棘轮手柄、沿张力左右投影点往复滑动 → 张力 100%、phase=locked、quality=good、actionDone=true，3D 货箱停止摇摆并出现绿色「动作到位」横幅；**此时 session.actions 仍 0、assessment 仍 0**（奖励等待收工）。
9. 收工按钮可见且高 38px 在视口内；真实点击收工后：actions=1、assessment=1、疲劳 51/晕船 42/心理 73、广播含「绑带吃上劲」、警报隐藏、跳过按钮解锁并显示「下班 · 下一班 ⏩」。
10. 回归：第三人称 58px 拇指键、真实触摸长按滑手前进、长按中旋转清输入并冻结计时、转回横屏可用、截图模式隐藏 HUD、暂停冻结/恢复。
11. 进入下一拍：出现不同工作警报「应急舵机失压 / 转动手轮，建立应急油压」，仍无选项。
12. 915×412 与 896×414 视口不溢出、警报卡在视口内；无 console error。

### 5.3 八项动作 + 音效 + 岗位职责 + 3D 船员名牌 + 工作作息 + 四工位现场 NPC 全流程 `node demo/tests/actions-smoke.mjs`（46/46 通过）

用真实 CDP touchStart / touchMove / touchEnd 逐项完成：

| 轮次 | 任务 | 引擎 | 收工后累计考核 | 收工后状态（疲劳/晕船/心理） |
| ---: | --- | --- | ---: | --- |
| 1 | 绑扎货箱 | lashing（Sculta 3D 工位） | 1 | 51 / 42 / 73 |
| 2 | 应急舵机 | wheel 2.0圈（Sculta 3D 手轮台） | 2 | 56 / 45 / 75 |
| 3 | 值班交接章（阿岚填写·大副复核） | stamp | 3 | 58 / 45 / 77 |
| 4 | 注水泡面 | hold 2.1s | 3 | 48 / 43 / 83 |
| 5 | 排污阀 | wheel 1.5圈（Sculta 3D 手轮台） | 4 | 53 / 45 / 84 |
| 6 | 冷水冲脸 | hold 1.6s | 4 | 45 / 44 / 88 |
| 7 | 除锈→刷漆 | maintenance（Sculta 3D 工位 + CanvasTexture） | 5 | 53 / 46 / 91 |
| 8 | 汽笛离泊 | hold 1.5s | 6 | 56 / 47 / 94 |

- 每项都检查：工作台 2 个步骤、0 个 `.option-btn`、开始前 actions=0；完成后 percent=100%、quality=good，**但收工前 session.actions 仍为 i**；收工后才变 i+1 且统计精确等于上表；skip 仅在该项完成后推进到下一拍。
- 3D 手轮实测（`actions-smoke` 走真实触摸+相机投影）：舵机与排污阀由 `workEngine===work3d`、`state.kind==='wheel'` 驱动，分别顺时针 2.0 / 1.5 圈，真实手势均一次 quality=good、percent=100%，收工前无奖励，收工后统计精确；`actions-smoke` 日志摘要 43/43 通过（含 v0.6 音效四项 + v0.7 岗位两项 + v0.8 3D 船员/名牌两项）。驱动端细测 waste=0、rotation 精确到 12.56637 / 9.42478。
- v0.6 音效实测：4 项——首次手势解锁 AudioContext/环境启动/HUD🔊、HUD 静音（gain=0、阻断声部、停 ambient/loops、localStorage=1、aria 更新）、再次点击恢复（gain≈0.82、ambient=true、stored=0）、整局声部统计（270 次短声部、17 种均命中、water 循环2/horn循环1、结束 openLoops=0、结算 ambient=false）。详见 2d。
- v0.7/v0.8/v0.9 实测：`actions-smoke` 现为 **43/43**；岗位板六卡无滚动 + 8 拍职责链（41/41 基础），再加驾驶台 3 名 3D 船员/头顶名牌/装备与走廊老周/阿岚实拍视野（43/43）；`browser-smoke` 44/44 新增第三人称玩家 `你/实习水手` 名牌与 intern 独立外观，v0.9 加 31 件细节/改地板站位后复跑 44/44（单独运行；与 actions-smoke 并行时软件渲染曾使 rig carry 的 4s 等待超时一次）。`game.test.mjs` 岗位断言通过；具体见 2e/2f/2g。
- 3D 维护扫刷实测（`actions-smoke` 走真实触摸+相机投影）：钢丝刷一趟横扫 6 行 → 3D 面板锈点 184/184 全部清除，自动进 paint 阶段并换成 Sculta 漆刷，`wastedScrub=3588`；漆刷 7 行 → 702/702 点全覆盖、`overspray=0`、quality=good、Three 面板变湿亮高光。
- 最终：8/8 good、考核 6、薪津 ¥7,280、通过、结算可见、日志卡 1080×1920、8 条动手记录全部 `:good`、PNG blob 有效；点「再跑一条船期」后工作台复位为全新未完成的绑扎任务（`completed=false, next=0, tension=0, actions=0, assessment=0`，防重玩沿用上一局完成态）；无 console error。
- 说明：SwiftShader 软件渲染下 2D/3D 动作全流程耗时数分钟，属于测试环境性能特征；工作台打开时已冻结主 Stage 的 Three 渲染，仅 `Work3DStation` 按当前动作渲染，仍待真机 GPU 性能验收与进一步按需重绘优化。

## 6. 实拍证据（34 张，均位于 `docs/assets/demo/`）

- **v1.1 四工位现场 NPC 实拍（本次更新）**：[`p0-work-steering-initial.jpg`](assets/demo/p0-work-steering-initial.jpg)（右侧地台老轨「轮机长 · 授权旁站」+ 新驾驶台舱壁/地台）、[`p0-work-separator-initial.jpg`](assets/demo/p0-work-separator-initial.jpg)（机柜右侧老轨「轮机长 · 授权旁站」）、[`p0-work-rust-before.jpg`](assets/demo/p0-work-rust-before.jpg)（工具车右侧老周「水手长 · 带班」全身可见）、[`p0-work-lash-initial.jpg`](assets/demo/p0-work-lash-initial.jpg)（老周带班+阿岚搭手）；同步重拍 steering/separator/rust/lashing 的 mid/done 流程实拍。

- **v1.0 工作作息实拍（本次更新）**：[`p0-role-board.jpg`](assets/demo/p0-role-board.jpg)（顶部实时值守行：老轨 机舱值班｜大副 驾驶台当班｜老周 甲板·带班绑扎｜阿岚 甲板·搭手作业｜船长 驾驶台指挥；六卡/页脚仍无滚动）；[`p0-alert-rail.jpg`](assets/demo/p0-alert-rail.jpg)（04:00 班驾驶台只站当班大副+船长，老轨去机舱；警报仍写老周甲板喊话+职责链）；[`p0-work-lash-initial.jpg`](assets/demo/p0-work-lash-initial.jpg)（绑扎 3D 工位甲板现场：老周「水手长·带班」在青箱前左、阿岚「值班水手·搭手」在珊瑚箱前右，名牌在头顶、避开操作热区）；[`p0-crew-corridor.jpg`](assets/demo/p0-crew-corridor.jpg)（00:00–04:00 夜班走廊只出现值班水手阿岚巡视，休班老周不再站走廊）。
- **v0.9 四工位设备细节实拍（本次更新）**：[`p0-work-lash-initial.jpg`](assets/demo/p0-work-lash-initial.jpg)（波纹箱体/背景叠箱筋与门锁杆/D 形系固环/双柱系缆桩/消防箱）、[`p0-work-steering-initial.jpg`](assets/demo/p0-work-steering-initial.jpg)（左下黄铜车钟、右下 VHF/手麦/绿屏、右盘六键开关、下沿扶手），已同步重拍 `p0-work-steering-mid/done.jpg`；[`p0-work-separator-initial.jpg`](assets/demo/p0-work-separator-initial.jpg)（机舱墙/地台/蓝管路/旁通阀/钢蓝百叶/排油桶与废油），已同步重拍 `p0-work-separator-mid/done.jpg`；[`p0-work-rust-before.jpg`](assets/demo/p0-work-rust-before.jpg)（防滑地台/警示胶带边框/检修底座/双墙管+红阀/工具车/开盖漆桶），已同步重拍 `p0-work-rust-cleaned.jpg`、`p0-work-paint-done.jpg`。
- **v1.0 3D 船员现场（驾驶台）**：[`p0-alert-rail.jpg`](assets/demo/p0-alert-rail.jpg)（v1.0 更新：04:00 班驾驶台仅大副在左舷靠舵轮当班位、船长在右舷舵轮旁，两人均站地板全身、名牌完整可见；老轨在机舱值班不出现。到 06:10 应急舵机拍，老轨才出现在驾驶台应急旁站位——由 `CREW_SCHEDULE` 驱动）。
- **v1.0 3D 船员现场（走廊）**：[`p0-crew-corridor.jpg`](assets/demo/p0-crew-corridor.jpg)（00:00–04:00 夜班：只有值班水手阿岚在走廊巡视，名牌「阿岚｜值班水手」；休班的老周不在走廊。04:00 保养拍才是老周黄帽橙背心「老周｜水手长」+阿岚奶油帽橙衫同行去甲板）。
- **v0.8 六名船员图鉴**：[`p0-crew-gallery.jpg`](assets/demo/p0-crew-gallery.jpg)（角色图鉴：你橙帽奶白衫前景 + 老轨橙帽、大副白帽、船长白帽金扣、老周黄帽橙背心、阿岚奶油帽橙衫后排；同一套 Sculta 刚体骨架/画风）。
- **六岗位职责板**：[`p0-role-board.jpg`](assets/demo/p0-role-board.jpg)（v1.0 更新：六卡职责/权限/上级 + 顶部实时值守行 + 页脚岗位/个人休息区分，844×390 无滚动）。
- **现场警报**：[`p0-alert-rail.jpg`](assets/demo/p0-alert-rail.jpg)（v0.7 更新：HUD 右上 📋/🔊/🎥/☰ 四按钮；警报含「老周」喊话与岗位职责链「派工 大副→执行 你·实习水手→带班/旁站 老周·水手长→验收 大副」；底栏禁用跳过）。
- **Sculta 3D 绑扎**：[`p0-work-lash-initial.jpg`](assets/demo/p0-work-lash-initial.jpg)（v0.9 更新：3D 波纹货箱/反光条/导环/缠带轴/棘轮 + 系固环/系缆桩/背景箱锁杆 + 工作站职责芯片栏）→ [`p0-work-lashing-route.jpg`](assets/demo/p0-work-lashing-route.jpg)（绑带链节铺过两个 3D 导环、棘轮手柄待命、32%）→ [`p0-work-lashing-done.jpg`](assets/demo/p0-work-lashing-done.jpg)（手柄拉满、货箱停稳、100%、绿色横幅）。
- **Sculta 3D 应急舵机（v0.9）**：[`p0-work-steering-initial.jpg`](assets/demo/p0-work-steering-initial.jpg)（车钟/VHF/开关/扶手 + 3D 台体+表盘+橙手轮，指针 0%、灯未转绿）→ [`p0-work-steering-mid.jpg`](assets/demo/p0-work-steering-mid.jpg)（手轮已实际旋转、指针抬起）→ [`p0-work-steering-done.jpg`](assets/demo/p0-work-steering-done.jpg)（指针回稳、绿灯、100%、绿色横幅）。
- **值班交接章**：[`p0-work-stamp-initial.jpg`](assets/demo/p0-work-stamp-initial.jpg) → [`p0-work-stamp-done.jpg`](assets/demo/p0-work-stamp-done.jpg)（v0.7 更新：交班人阿岚·值班水手、接班人与复核人明确，红章「交接确认」，教练明确值班交接章而非船长章）。
- **注水泡面**：[`p0-work-pour-mid.jpg`](assets/demo/p0-work-pour-mid.jpg)（壶身倾斜、水柱/蒸汽、60%）→ [`p0-work-pour-done.jpg`](assets/demo/p0-work-pour-done.jpg)（「泡面好了！」满杯）。
- **夜班冲脸**：[`p0-work-wash-done.jpg`](assets/demo/p0-work-wash-done.jpg)（水花、睁眼、成功徽章）。
- **Sculta 3D 油水分离器（v0.9）**：[`p0-work-separator-initial.jpg`](assets/demo/p0-work-separator-initial.jpg)（机舱墙/地面/管束/旁通阀/百叶/排油桶 + 机柜/电子屏 15 ppm/红手轮）→ [`p0-work-separator-mid.jpg`](assets/demo/p0-work-separator-mid.jpg)（手轮转动中、电子屏 12 ppm、旁通 75%、进度 34%）→ [`p0-work-separator-done.jpg`](assets/demo/p0-work-separator-done.jpg)（屏幕 5 ppm「排油正常」、绿灯、100%）。
- **Sculta 3D 除锈→刷漆（v0.9）**：[`p0-work-rust-before.jpg`](assets/demo/p0-work-rust-before.jpg)（地台/底座/警示胶带/墙管红阀/工具车/开盖漆桶 + 底板满板锈斑、钢丝刷就位）→ [`p0-work-rust-cleaned.jpg`](assets/demo/p0-work-rust-cleaned.jpg)（锈层擦净露出拉丝钢，自动换成漆刷，② 刷漆覆盖 50%）→ [`p0-work-paint-done.jpg`](assets/demo/p0-work-paint-done.jpg)（湿亮青漆、Three 高光、100%、绿色横幅）。
- **汽笛离泊**：[`p0-work-horn-mid.jpg`](assets/demo/p0-work-horn-mid.jpg)（拉环吃劲、蒸汽/声波、71%）→ [`p0-work-horn-done.jpg`](assets/demo/p0-work-horn-done.jpg)。
- **结算与日志卡**：[`p0-work-settlement.jpg`](assets/demo/p0-work-settlement.jpg)、[`p0-log-card.png`](assets/demo/p0-log-card.png)（1080×1920；「动手记录」8 条 ✓；结余 ¥7,280）。
- **横屏标题/模型验收回归**：[`p0-title.jpg`](assets/demo/p0-title.jpg)、`p0-gallery-ship/engine/bridge/corridor/cabin/character-walk/character-carry.jpg`、[`p0-rotate-gate.jpg`](assets/demo/p0-rotate-gate.jpg)。旧 v0.2 选择题截图（`p0-event-card.jpg`、`p0-after-choice.jpg`）已从截图库删除，避免与现玩法混淆。

## 7. 尚未验证 / 下一步

- **4 项主工作已完成 Sculta 3D 工位**：绑扎、除锈→刷漆、应急舵机、油水分离器由 `Work3DStation` 渲染真实 Sculta 模型（货箱/导环/棘轮/绑带链节/护栏底板/钢丝刷/漆刷、舵机台/橙手轮/表盘/指针/状态灯、分离器机柜/红手轮/表盘/电子屏），带 Three 光照/阴影/透视；工具/手轮随手指刚体移动或旋转，**暂无独立船员手部骨骼动画**，锈/漆/电子屏为动态贴图材质而非独立几何；其余 4 项（值班交接章、泡面注水、冷水冲脸、汽笛）仍是 Canvas2D 真实手势特写，后续可继续升级为 Sculta 3D 工位。
- **六名船员按工作作息出现在该待的地方；四个 3D 工位都有现场 NPC，但仍是 Idle 待机、无行走过渡**：v1.1 应急舵机/油水分离器右侧地台有老轨（轮机长·授权旁站），护栏保养工具车右侧有老周（水手长·带班），货箱绑扎有老周（带班）+阿岚（搭手）；主场景驾驶台/走廊按 `CREW_SCHEDULE` 换拍换人。边界：机舱/船首/休息舱/甲板其他位置尚不是可进入的 P0 场景，只由值守板文字说明去向；值班交接章、泡面、冷水脸、离泊汽笛仍是 Canvas2D 手势特写，尚无 Sculta 3D 工位/现场 NPC；NPC 无跨房间行走过渡、指向/交底/复核微动作或对讲头像；联机 `CrewActor`/名牌契约已留好，但 WebSocket 同步/防冒名/房间匹配尚未实现。
- **真机**：iOS/Android WebView、bilibilitoy/TapTap 触摸精度、帧率与发热；当前只在 Edge headless 验收；Canvas 每帧重绘可在真机数据后做脏区/按需重绘优化。
- **音频边界**：v0.6 已接入零资源 WebAudio 合成音效、环境底噪、Duck、静音持久化、连续水流/汽笛循环清理，并在 Edge headless 自动验证；**仍未做真机 iOS Safari/Android WebView 的首次手势解锁、静音键/蓝牙路由、音量平衡与人耳试听**；无 BGM/语音/外置音频文件。
- **内容量和数值**：8 个任务为首轮真实动作样片，数值/质量阈值需试玩校准；终版 15 分钟节奏、完整 74 卡池、更多动作类型（阀门、消防、厨房、系解缆等）待后续。
- **打包**：等用户提供 bilibilitoy/TapTap 打包 CLI 后验证真机包体、方向锁定与全屏。
