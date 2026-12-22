# Sculta Rattle 资产管线

所有游戏 3D 几何都在 **Sculta Rattle** 中建模、组合、导出与验收。管线只负责调用工具、复制产物、记录清单与在浏览器中着色。

## 一键重建

```powershell
& 'D:\tools\sculta-rattle\.venv\Scripts\python.exe' `
  'D:\Downloads\跑船90天\tools\build_sculta_assets.py'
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
| `character` | 阿岚 Q 版角色：刚性分段骨骼部件、可搬运货箱、验收舞台地板/条纹 |
| `ship` | 215 m 级 Q 化集装箱船整船外观：橙色船壳、奶油上建、窗、烟囱、救生艇、栏杆、多色集装箱 |
| `engine` | 剖面机舱：壳体、主机、缸盖、飞轮、辅机、锅炉、管线、吊轨、控制台、灯具 |
| `bridge` | P0 主空间驾驶台：墙/顶/地、控制台、深色仪表台、表盘、指针、舵轮、拨杆、警示灯、玻璃、顶灯 |
| `corridor` | P0 走廊：墙、门、舷窗、扶手、管线、顶灯 |
| `cabin` | P0 宿舍：床、桌、窗、豆芽、泡面、家人照片、海报、地毯、灯 |

## 规则

1. **不手写模型网格**：零件定义只使用 Sculta 的 `box`、`cylinder`、`cone`、`round_box`、`sphere`、`torus` 等合法基元与 `union`/数组参数；`sculta_compose` 完成真实布尔与导出。
2. **校验后才入包**：`sculta_inspect` 必须报告 `solid_check_passed: true`，角色部件再核对包围盒；否则构建失败。
3. **尺度统一**：1 单位 = 1 m，Z-up。运行时 `demo/src/assets.js` 解析 OBJ，按 48° 折痕阈值重算法线，在 `demo/src/materials.js` 按色键分配 PBR 材质。
4. **程序化环境与交互材质不是模型**：海面、雨、闪电、星空/天空渐变、HUD、日志卡、动作工位里的 CanvasTexture 锈层/漆层由 WebGL/DOM/Canvas 代码生成；不冒充 Sculta 建模资产。3D 工位的货箱、导环、棘轮、绑带链节、刷具、面板、框体等全部是 Sculta OBJ；运行时只做刚性摆位/实例、UV 和材质。
5. **不混用其它 DCC**：Blender、Scenario、Tripo、Three.js 手搓几何等均不参与模型生产；若 Sculta 确有能力缺口，先记录到 [`spec/OPEN_QUESTIONS.md`](spec/OPEN_QUESTIONS.md) 并征求用户意见。

## 模型数量（以本次构建为准）

当前构建结果（`demo/assets/models/index.json`）：

| 分组 | OBJ 数量 | 说明 |
| --- | ---: | --- |
| `character` | 30 | 原有阿岚/货箱/舞台部件 24 个 + v0.8 岗位装备 6 个：船长帽檐/帽箍帽徽、高级船员肩章、通用安全帽几何、水手长高可视背心、轮机长工具袋 |
| `ship` | 13 | 整船外观：13 个材质分组由橙色船壳组合到五色集装箱 |
| `engine` | 13 | 主机的缸盖/缸体/飞轮/辅机/锅炉/管线/控制台/灯 |
| `bridge` | 14 | 墙面/地面/桌体/仪表台/表盘/指针/舵轮/拨杆/杯/玻璃/灯 |
| `corridor` | 11 | 上下墙/地面/门/舷窗/扶手/管线/灯 |
| `cabin` | 16 | 床/床品/桌/窗/豆芽/泡面/照片/海报/地毯/灯 |
| `work3d` | 100 | v0.4 3D 动作工位（19 个）＋ v0.5 双 3D 手轮（13 个）＋ v0.9 真实设备/环境细节 31 个（货箱波纹/反光/系固环/系缆桩/消防箱/叠箱筋与锁杆；保养地台/底座/警示胶带/工具车/漆桶/墙管/阀门；车钟/VHF/频道屏/开关/扶手；分离器机舱墙/地台/管路/旁通阀/排油桶/废油/百叶）＋ v1.1 应急舵机驾驶台承托环境 2 个：`work_steer_floor`（防滑地台）与 `work_steer_wall`（背景舱壁+腰线/踢脚）＋ v1.2 值班交接章 3D 值班桌 16 个（`work_hand_*`：舱壁/地面/侧窗与金框、木质地台桌与抽屉、青绿桌面、书写垫、记录簿硬封+纸页、印泥盒与朱红印泥、铜章体+木柄、签字笔、铜台灯+奶油灯罩）＋ v1.3 泡面注水 3D 茶水桌 19 个（`work_meal_*`：舱壁+护墙腰线/踢脚、地面、圆舷窗+金框、木质茶水桌+奶油台面、餐垫、墙置物架+瓷碗叠+保温壶、电热水壶+深青盖/提手、开口泡面纸杯（difference 挖空）+珊瑚空心标签环、干面饼、汤面水位盘、水柱、蒸汽团） |
| **合计** | **197** | **147,938 三角面 · 5,841,282 B（约 5,704 KiB / 5.57 MiB）OBJ** |

构建脚本结束时会重新打印资产数、三角面总数、包体大小；`index.json` 是运行时唯一资产清单。
