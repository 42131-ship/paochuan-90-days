# 《跑船90天》项目协作约定

## 设计基线

- 项目的概念与设计基线来自根目录之外的原始规格 HTML 快照：[`docs/source/concept-spec.html`](docs/source/concept-spec.html)，可检索全文为 [`docs/spec/CONCEPT_SPEC.md`](docs/spec/CONCEPT_SPEC.md)。
- 先读 [`docs/spec/DESIGN_BASELINE.md`](docs/spec/DESIGN_BASELINE.md) 再动手。实现不得默默改写四张总表、红线、数值口径；发现冲突或缺口记录到 [`docs/spec/OPEN_QUESTIONS.md`](docs/spec/OPEN_QUESTIONS.md)，再给出建议。
- 当前阶段已从概念基线进入 **P0 H5 可玩 Demo**（无构建 ES Modules + vendored Three.js）；未来 Steam 加厚层的引擎/服务端方案仍不写成既定事实。
- 文档默认使用简体中文；新增设计决策要说明来源章节、是否属于新增设定、影响哪些配置表。
- **2026-12-22 已确认**：美术/人物/建模主参考锁定《渔力全开 How to Fish》×《求救航空 Mayday Airways》；整船外观、机舱与 P0 三空间统一为同一套 Sculta 风格资产；首版是手机 H5（bilibilitoy + TapTap，等用户后续给打包 CLI），P0 可玩范围仍为驾驶台/走廊/宿舍 + 压缩港口节拍，不扩成全船可走。
- **最新修正（最高优先级）**：**一切都是为手机横屏**——布局、HUD、事件卡、触控热区、镜头、验收页与所有后续画面都以手机横屏（如 844×390 / 896×414 / 915×412）为第一设计尺寸；竖屏至多做合理降级，不再是设计目标。之前所有“竖屏优先/竖屏默认”口径全部作废。
- **每次开发前必须先调研 GitHub 开源项目对照**：进入新的开发任务时，先搜索并实际查看 2~3 个相关开源仓库的做法，把链接、可借鉴点与项目取舍记到 [`docs/RESEARCH_LOG.md`](docs/RESEARCH_LOG.md) 后再动手；不得盲目开做。最近一次调研结论与本次改动绑定。
- **事件与玩法红线（2026-12-22 晚用户纠偏，最高优先级）**：事件**不是 A/B 选择题弹窗**。现场问题触发后，只在屏幕右上角或左侧给出不挡视野的「警报/工作提示」，让玩家先判断下一步该做什么，再亲手完成真实动作。**绑扎必须真的拖绑带/拉紧，除锈必须真的来回刷，刷漆必须真的刷过掉漆面；后续阀门、手轮、盖章等同理。** 未完成动作不得直接给结果；禁止用选项按钮代替劳动过程，禁止只靠进度条自动涨满冒充动作。动作反馈要当帧可见（污垢消失、漆面覆盖、绑带收紧、货箱稳定），动作完成后才回写状态/考核/广播。
- **Demo 入口**：[`demo/README.md`](demo/README.md)；验收证据 [`docs/DEMO_ACCEPTANCE.md`](docs/DEMO_ACCEPTANCE.md)；风格与骨骼红线 [`docs/ART_DIRECTION.md`](docs/ART_DIRECTION.md)。
- **v0.4 3D 工位（2026-12-22 深夜）**：绑扎与除锈→刷漆已由 `demo/src/work3d.js`（Three.js，几何全部来自 Sculta `work3d` 19 个 OBJ）实现，该版其余 6 项仍由 `src/actions.js` Canvas2D 手势层承担（v0.5 再把其中两项手轮动作升级为 3D）；`main.js` 按 `task.renderer === '3d'` 在 `state.work3d` / `state.actions` 间切换 `state.workEngine`。后续改测试请读 `state.workEngine`，勿假设所有任务都是 `state.actions`。
- **v0.5 双 3D 手轮（2026-12-22 深夜第二轮）**：应急舵机与油水分离器也由 `Work3DStation` 的 `kind:'wheel'` 实现（Sculta 新增 13 个 OBJ：舵机台/面板/铭牌、通用表盘/刻度/指针/状态灯、橙/红各一手轮、分离器机柜/嵌板/电子屏/安全条；`work3d` 共 32 个）。真实手势为按住 3D 手轮投影轮缘做圆周 `atan2` 顺时针拖动，舵机 2.0 圈 / 排污阀 1.5 圈，倒转记 waste；指针/状态灯/分离器电子屏随动。当前 4 项 3D + 4 项 2D（日志章、泡面、冲脸、汽笛）。
- **v0.6 程序化动作音效（2026-12-22 夜）**：新增 `demo/src/audioscape.js`（`GameAudio`，零外部音频/零依赖）：首次 pointerdown/keydown/touchstart 解锁，master 0.82，muted 持久化 `localStorage['pc90-muted-v1']`，环境底噪 + 3D 工作台 Duck；`ActionStation`/`Work3DStation` 接 `onSound` 回调，`main.js:handleActionSound` 分派短音与 `water`/`horn` 循环。HUD 新增 `#btnSound`（🔊/🔇、aria-pressed）。测试 `actions-smoke` 现为 39/39（含真实 AudioContext running、静音阻断声部/持久化、269 声部、17 类音效命中、循环零残留）。
- **v0.7 岗位职责链（2026-12-22 深夜第三轮）**：用户追问“每个人每职位的职责有没有表现出来”。`game.js` 新增 `ROLES` 六岗（intern 你/chiefEngineer 老轨/chiefMate 大副/bosun 老周/ratedSeafarer 阿岚/captain 船长），每岗含 department/supervisor/duties/authority；`TASKS` 加 `workType`（role 6 项 / personal 2 项）、`department/dispatcher/executor/onSite/verifier/authority`；`resolveTask` 写入 summary.actions。阿岚统一“值班水手”，日志改为值班交接章（大副复核、阿岚填写），船长仅下令/验收离泊鸣笛，老周带班绑扎/保养，老轨授权旁站舵机/排污，泡面洗脸为个人休息不派工不占考核。HUD `#btnRoles` 打开六卡 `#roleBoard`；`#alertDuty`/`#wsDutyChain` 显示职责链；日志卡 `[岗位]/[个人]`、结算 crew 6 人。测试：`game.test` 岗位断言通过，`actions-smoke` 41/41（岗位板/8 拍职责链），`browser-smoke` 43/43，`rig.test` 38,262。NPC 现场模型/头像尚未补齐，目前职责通过文本/声音/验收反馈呈现。
- **v0.8 六名船员 3D 现场模型与头顶名牌（2026-12-23 凌晨）**：用户明确每个船员都要有同画风 3D 现场模型，联机也复用，头顶显示名字+职位。新增 `demo/src/crew.js` 的 `CrewActor(lib,materials,roleId)`、`crewMaterials`、`ROLE_TAGS`、`CREW_ROLE_IDS`；新增 6 件 Sculta 装备 `npc_captain_visor/npc_captain_braid/npc_epaulettes/npc_safety_helmet/npc_hi_vis_vest/npc_toolbelt_pouch`（全库 129 OBJ / 101,300 tris / 约 3.85 MiB）。六人同款 `char_*` 刚体骨架，按岗位换装/调色：你橙帽奶白衫（Stage.rig 使用 intern 调色，不再与阿岚同模）、阿岚原版奶油帽橙衫、老轨橙安全帽+深青制服+工具袋、大副白安全帽+金肩章、老周黄安全帽+橙背心、船长白顶帽+深青帽檐+金徽/肩章。`Stage._layoutCrew` 在 bridge* 显示老轨(左前)/大副(右后)/船长(中后)，corridor 显示老周(前左)/阿岚(后右)，stage 图鉴六人列队；`Stage.getCrewLabelData` + `main.updateCrewLabels` 用世界锚点→camera.project→NDC→DOM 胶囊名牌（名字+职位，位置随镜头/站位，pointer-events none，photo/workOpen 隐藏；第三人称显示「你 实习水手」）。联机仅留工厂/名牌数据契约，未实现网络。测试：`actions-smoke` 43/43（驾驶台三船员+走廊两名牌），`browser-smoke` 44/44（第三人称 intern 名牌），`game.test`/`rig.test` 通过。
- **v0.9 四工位设备细节与写实重摆（2026-12-23 凌晨第二轮）**：用户要求“建模和设备摆放更细节更清晰，不空旷，按现实摆放”。`tools/build_sculta_assets.py` 新增 `DETAIL` 31 件（全库 160 OBJ / 121,154 tris / 4,800,476 B；work3d 63）。`work3d.js`：货箱加 `work_cargo_ribs/hazard`（随 cargoRig 摇动），背景青/珊瑚叠箱加波纹板+双门锁杆（`work_bg_teal_ribs/bars`、`work_bg_coral_ribs/bars`），甲板加 4 只 `work_cargo_eye`、2 组 `work_cargo_bollard`、珊瑚箱上 `work_cargo_firebox`；保养区加 `work_maint_floor/stand/mat`（警示胶带四边细线）/`pipes/valve/toolcart/cart_tray/paint_can/paint_top`；舵机加 `work_steer_telegraph`+`telegraph_lever`（左下）、`vhf`+`vhf_display`（右下）、`switches`（右盘）、`grabrail`（下沿）；分离器加 `work_sep_wall/floor/pipes/valve/bucket/oil`、`work_sep_vent`（5 片钢蓝百叶无背板）。注意脚本改资产定义后要 `--only <id> --force` 才会重编缓存；`--only` 会因其他新资产缺缓存报 missing metadata，先用无 force 的 `--only work_` 或全量补齐。`stage.js` 驾驶台船员改为地板站位：老轨 x=-3.05,y=1.05,scale.68,yaw π+.45；大副 x=-1.85,y=.65,scale.68,yaw π+.50；船长 x=.69,y=.35,scale.70,yaw π-.40（不再穿控制台只剩头/腰斩；名牌不重叠且全在警报左侧）。测试：`actions-smoke` 43/43、`browser-smoke` 单独复跑 44/44（与 actions 并行时曾 rig carry 4s 等待超时一次）、`game.test`/`rig.test` 通过；34 张实拍中 alert/lash-initial/steering-initial/separator-initial/rust-before 已更新为 v0.9。
- 修改 Demo 后至少跑 `node demo/tests/rig.test.mjs`、`node demo/tests/game.test.mjs`；涉及 DOM/渲染/场景再跑 `node demo/tests/browser-smoke.mjs`，涉及完整 8 动作再跑 `node demo/tests/actions-smoke.mjs`（均需先起本地 HTTP 服务）。角色动作不得放开关节限位或给主角接自由布娃娃；保持 H5 相对路径、无外网请求、**移动端横屏优先**。

## 建模与构建：统一使用 Sculta Rattle

- 所有 3D 建模、CAD、参数化零件、装配、工程图、网格处理、运动仿真、格式转换与几何验证，统一使用已接入的 **Sculta Rattle**。
- DSH MCP serverName：`sculta`；工具名前缀：`mcp__sculta__`。完整操作手册见全局技能 `sculta-rattle`（`C:\Users\Administrator\.dsh\skills\sculta-rattle\SKILL.md`）。
- MCP 工作/输出目录：`D:\tools\sculta-rattle\models`；工具只接受该目录内的文件名 basename。外部输入先复制进去，最终产物再复制到本仓库的 `models/` 或 `assets/models/` 并报告绝对路径。
- 不使用 Blender、Scenario、Three.js 手写几何、OpenSCAD 或手搓 OBJ/STL 脚本替代 Sculta Rattle，除非用户明确要求更换工具。Sculta 不具备的能力，先说明缺口并征询用户，不默默换引擎。
- 生成后用 `sculta_inspect` 校验闭合与尺寸，用 `sculta_render` / `sculta_assemble` 验收外观与干涉，再交付。

## 仓库卫生

- 不把临时提取目录 `.work/`、集成冒烟测试样例 `models/sculta-validation/` 或任何密钥提交进仓库。
- 概念图使用 `docs/assets/` 下的压缩版本；原始单文件保留在 `docs/source/`，用于离线阅读与溯源自截。
