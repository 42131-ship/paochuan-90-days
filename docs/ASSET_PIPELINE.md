# Sculta Rattle 资产管线

所有游戏 3D 几何都在 **Sculta Rattle** 中建模、组合、导出与验收。管线只负责调用工具、复制产物、记录清单与在浏览器中着色。

## 一键重建

```powershell
& 'D:\tools\sculta-rattle\.venv\Scripts\python.exe' `
  'D:\Downloads\我的跑船躺平人生\tools\build_sculta_assets.py'
```

可选参数：

- `--only char_ ship_`：只重建指定前缀的资产（修改后快速迭代；完整 manifest 仍需已有其它资产缓存）。
- `--force`：忽略缓存，全部重新调用 Sculta Rattle。

## 产物

- Sculta 原始输出：`D:\tools\sculta-rattle\models\assembly-*.obj`（MCP 的 `--output-dir`）。
- 游戏用 OBJ：`demo/assets/models/<asset-id>.obj`，由脚本从 Sculta 产物原样复制、重命名，不改顶点。
- 运行时 manifest：`demo/assets/models/index.json`，记录 id、分组、材质色键、尺寸、顶点/三角面数。
- 构建缓存：`D:\tools\sculta-rattle\models\.sculta_p0_demo_cache.json`。

## 资产分组

| 分组 | 说明 |
| --- | --- |
| `character` | 阿岚 Q 版角色：刚性分段骨骼部件、可搬运货箱、验收舞台地板/条纹，以及全船 19 岗岗位装备（v0.8 六名值班核心装备 6 件 + v1.13 新增 7 件） |
| `ship` | 215 m 级 Q 化集装箱船整船外观（19 件）：橙色船壳、红色船底、奶油上建/甲板、窗、烟囱、救生艇、甲板栏杆、船首护栏、桥楼栏杆、锚链孔、船锚、首楼与压顶、多色集装箱 |
| `port` | 3D 离泊港区（51 件：v1.6 的 36 件 + v1.7 的 15 件）：陆域台地、岸壁码头+压顶/护舷/标线/岸桥轨/系缆桩、三台岸桥（门架/大梁/机房/玻璃/吊索）、三色堆场、两座仓库（主体/双坡屋面/卷帘门）、调度塔（塔身/玻璃指挥舱/顶盖天线）、港区灯、防波堤+灯塔（基座塔身/红箍顶帽/灯室）、两艘拖轮（船体/驾驶室/烟囱桅杆/红箍腰线/舷窗）、航标浮筒、远景天际线（楼体/三面窗带/女儿墙屋顶）；v1.7 补五座高杆灯（灯杆/灯头）、三辆带箱集卡（车头/挂车/三色箱）、储罐罐区（罐体/罐顶/围堰）、仓库装卸雨棚与屋顶通风帽、北堆场三色箱 |
| `engine` | 剖面机舱：壳体、主机、缸盖、飞轮、辅机、锅炉、管线、吊轨、控制台、灯具 |
| `bridge` | P0 主空间驾驶台：墙/顶/地、控制台、深色仪表台、表盘、指针、舵轮、拨杆、警示灯、玻璃、顶灯；v1.7 左控制台顶双筒望远镜 |
| `corridor` | P0 走廊：墙、门、舷窗、扶手、管线、顶灯；v1.7 左墙灭火器、右墙救生圈与值班公告板、门牌脚灯与浅色五金 |
| `cabin` | P0 宿舍：床、桌、窗、豆芽、泡面、家人照片、海报、地毯、灯；v1.7 挂钟、搁板与书、圆凳、床头台灯、挂毛巾与航线图 |

## 规则

1. **不手写模型网格**：零件定义只使用 Sculta 的 `box`、`cylinder`、`cone`、`round_box`、`sphere`、`torus` 等合法基元与 `union`/数组参数；`sculta_compose` 完成真实布尔与导出。
2. **校验后才入包**：`sculta_inspect` 必须报告 `solid_check_passed: true`，角色部件再核对包围盒；否则构建失败。
3. **尺度统一**：1 单位 = 1 m，Z-up。运行时 `demo/src/assets.js` 解析 OBJ（无 `vn`），按 48° 折痕阈值 + **角加权**重算平滑法线（v1.6），在 `demo/src/materials.js` 按色键分配 PBR 材质。
   - 构建约束（v1.6 踩坑）：`sculta_compose` 单次最多 **64 步**（超出报 `List should have at most 64 items`），重复件用线性阵列 `C(shape, dims, pos, n=, pitch=)` 压成 1 步；`copies` 必须 ≥2 且 `pitch` 非零（`chain()` 已对 `n=2` 的数组基座自动改为普通 union）。
4. **程序化环境与交互材质不是模型**：海面、雨、闪电、星空/天空渐变、HUD、日志卡、动作工位里的 CanvasTexture 锈层/漆层由 WebGL/DOM/Canvas 代码生成；不冒充 Sculta 建模资产。3D 工位的货箱、导环、棘轮、绑带链节、刷具、面板、框体等全部是 Sculta OBJ；运行时只做刚性摆位/实例、UV 和材质。
5. **不混用其它 DCC**：Blender、Scenario、Tripo、Three.js 手搓几何等均不参与模型生产；若 Sculta 确有能力缺口，先记录到 [`spec/OPEN_QUESTIONS.md`](spec/OPEN_QUESTIONS.md) 并征求用户意见。

## 模型数量（以本次构建为准）

当前构建结果（`demo/assets/models/index.json`）：

| 分组 | OBJ 数量 | 说明 |
| --- | ---: | --- |
| `character` | 37 | 原有阿岚/货箱/舞台部件 24 个 + v0.8 岗位装备 6 个（船长帽檐/帽箍帽徽、高级船员肩章、通用安全帽几何、水手长高可视背心、轮机长工具袋）+ v1.13 新增 7 个：`npc_chef_toque`（大厨高筒帽）、`npc_apron`（围裙，大厨/大台/木工/焊工运行时换色）、`npc_welding_mask` + `npc_welding_lens`（焊工面罩+护目镜片）、`npc_bow_tie`（大台领结）、`npc_steward_tray`（大台托盘）、`npc_shoulder_radio`（二副/三副/舵工/ETO 肩挂对讲机） |
| `ship` | 19 | v1.6 重建：13 个原有材质分组（段数提到 seg 36–48、集装箱改圆角 `round_box`）+ 6 个新增：`ship_bow_rail`、`ship_bridge_rail`、`ship_hawse`、`ship_anchor`、`ship_forecastle`、`ship_forecastle_trim` |
| `port` | 51 | v1.6 新增 3D 离泊港区（36 件）＋ v1.7 细节 15 件：`port_mast_poles`/`port_mast_lamps`（五座高杆灯）、`port_truck_cab`/`port_truck_dark`/`port_truck_cargo_teal`/`port_truck_cargo_coral`/`port_truck_cargo_cream`（三辆带箱集卡）、`port_tanks`/`port_tank_roofs`/`port_tank_bund`（储罐罐区）、`port_shed_canopy`/`port_shed_vents`（仓库装卸雨棚与屋顶通风帽）、`port_yard_north_teal`/`port_yard_north_coral`/`port_yard_north_cream`（北堆场）。v1.6 明细：（`PORT` 列表）：`port_land` 陆域台地、`port_quay` + 压顶/护舷/标线/岸桥轨/系缆桩、岸桥 5 件（三台）、堆场 3 色、仓库 3 件（两座）、调度塔 3 件、`port_lights`、防波堤 + 灯塔 3 件、拖轮 5 件（两艘）、航标浮筒、天际线 3 件（楼体/窗带/屋顶）；全部做 `--only ship_ port_ --force` 重编与闭合校验 |
| `engine` | 13 | 主机的缸盖/缸体/飞轮/辅机/锅炉/管线/控制台/灯 |
| `bridge` | 15 | 墙面/地面/桌体/仪表台/表盘/指针/舵轮/拨杆/杯/玻璃/灯 + v1.7 `bridge_binoculars`（双筒望远镜） |
| `corridor` | 17 | 上下墙/地面/门/舷窗/扶手/管线/灯 + v1.7 六件：`corridor_extinguisher`（灭火器）、`corridor_lifebuoy`（救生圈）、`corridor_notice_board`/`corridor_board_notes`（公告板与便签）、`corridor_fittings_navy`（门牌脚灯五金）、`corridor_accents_cream`（浅色收边） |
| `cabin` | 24 | 床/床品/桌/窗/豆芽/泡面/照片/海报/地毯/灯 + v1.7 八件：`cabin_wood_furniture`、`cabin_teal_details`、`cabin_cream_textiles`、`cabin_navy_details`、`cabin_books_blue`、`cabin_stool_seat`、`cabin_coral_details`、`cabin_lamp_glow`（挂钟/搁板与书/圆凳/台灯/挂毛巾/航线图等） |
| `work3d` | 150 | v0.4 3D 动作工位（19 个）＋ v0.5 双 3D 手轮（13 个）＋ v0.9 真实设备/环境细节 31 个（货箱波纹/反光/系固环/系缆桩/消防箱/叠箱筋与锁杆；保养地台/底座/警示胶带/工具车/漆桶/墙管/阀门；车钟/VHF/频道屏/开关/扶手；分离器机舱墙/地台/管路/旁通阀/排油桶/废油/百叶）＋ v1.1 应急舵机驾驶台承托环境 2 个：`work_steer_floor`（防滑地台）与 `work_steer_wall`（背景舱壁+腰线/踢脚）＋ v1.2 值班交接章 3D 值班桌 16 个（`work_hand_*`：舱壁/地面/侧窗与金框、木质值班桌与抽屉、青绿桌面、书写垫、记录簿硬封+纸页、印泥盒与朱红印泥、铜章体+木柄、签字笔、铜台灯+奶油灯罩）＋ v1.3 泡面注水 3D 茶水桌 19 个（`work_meal_*`：舱壁+护墙腰线/踢脚、地面、圆舷窗+金框、木质茶水桌+奶油台面、餐垫、墙置物架+瓷碗叠+保温壶、电热水壶+深青盖/提手、开口泡面纸杯（difference 挖空）+珊瑚空心标签环、干面饼、汤面水位盘、水柱、蒸汽团）＋ v1.4 冷水洗脸 3D 盥洗区 26 个（`work_wash_*`：走廊舱壁+腰线/踢脚、奶油墙砖+珊瑚腰花、地面+防滑筋、防滑垫、黄铜地漏、黄铜镜框+铆钉、镜下水木架、漱口杯+牙刷、按压洗手液瓶、黄铜毛巾杆、奶油毛巾+珊瑚条纹、difference 挖空的陶瓷盥洗槽+前缘挡水、黄铜托架+排水口、加粗黄铜鹅颈水龙头、红色冷水环、红色阀体、红色手轮、奶油轮帽、青绿冷水管路+管卡、壁灯，以及水面/水柱/双圈涟漪 3 件动态件）＋ v1.5 离泊鸣笛 3D 侧翼汽笛台 24 个（`work_horn_*`：侧翼甲板+防滑筋、黄色警示线、前舷墙+踢脚、7 道加强嵌板、柚木扶手帽、右侧奶油栏杆、汽笛立柱+底座+斜撑+装饰箍、分段扩张黄铜喇叭口+喉管+箍环、深色喇叭内壁、托架、压缩空气管、控制盒、黄铜铭牌、压力表盘/表圈、可摆橙针、拉索悬臂、黄铜滑轮组、拉索静态段、可变长度拉索、橙色拉环、救生圈+四段反光带、汽笛音波环） |
| **合计** | **326** | **305,222 三角面 · 11,848,680 B（约 11,571 KiB / 11.30 MiB）OBJ**；其中 character 30,484（v1.13 新增 7 件岗位装备 7,280）、ship 47,744、port 77,062、bridge 11,218、corridor 8,292、cabin 12,688、work3d 107,860 三角面 |

构建脚本结束时会重新打印资产数、三角面总数、包体大小；`index.json` 是运行时唯一资产清单。

## v1.16 增补（2026-12-26）

- 角色头脸重雕：`char_head_skin/hair/eye_white/eye_ink/eye_glint/blush/cap/cap_band`（`--only char_head_ char_cap`），`RIG`/`LIMITS`/靴底包络不变。
- 瞭望与目标 6 件（`work3d` 组）：`work_lookout_buoy`、`work_lookout_buoy_lamp`、`work_lookout_tug`、`work_lookout_tug_light`、`work_lookout_beacon`、`work_lookout_rail`（`--only work_lookout_`）。
- 全库 **332 OBJ / 315,900 三角面 / 12,300,457 B**：character 37 / ship 19 / engine 13 / bridge 15 / corridor 17 / cabin 24 / work3d 156 / port 51。运行期新增的 `bridge-live-radar` 雷达屏、`lookoutCanvas` 场景与角色预览 CanvasTexture 属运行时材质/独立 Three 场景，不计入 OBJ。

## v1.18 增补（2026-12-26）

- 角色重雕（Sculta `--only char_head_ char_cap char_neck char_collar char_torso_detail char_bib`）：`char_head_skin` 0.713×0.718×0.745 m（2760 tris）、`char_head_hair` 0.697×0.713×0.437（3084）、`char_head_eye_white/eye_ink/eye_glint/blush`、`char_cap` 0.641×0.770×0.352（2022）、`char_cap_band`、`char_neck`（0.255×0.217×0.215）、`char_collar`、`char_torso_detail`（0.47×0.108×0.37）、`char_bib`（0.29×0.075×0.25）；全部 `solid_check_passed=true`，`RIG`/`LIMITS`/手部-货箱-脚底包络未改。
- 全库校验：**332 OBJ / 318,670 三角面 / 12,424,210 B**；332/332 闭合流形（逐边计数均 2），332/332 材质 key 命中 `materials.js` PALETTE；分组不变：character 37 / ship 19 / engine 13 / bridge 15 / corridor 17 / cabin 24 / work3d 156 / port 51。
- 新增国家/代码资产：无。碰撞/门窗/数值为纯逻辑（`nav.js`、`game.js`、`main.js`），不产生 OBJ。
