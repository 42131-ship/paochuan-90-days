# 《跑船90天》项目协作约定

## 设计基线

- 项目的概念与设计基线来自根目录之外的原始规格 HTML 快照：[`docs/source/concept-spec.html`](docs/source/concept-spec.html)，可检索全文为 [`docs/spec/CONCEPT_SPEC.md`](docs/spec/CONCEPT_SPEC.md)。
- 先读 [`docs/spec/DESIGN_BASELINE.md`](docs/spec/DESIGN_BASELINE.md) 再动手。实现不得默默改写四张总表、红线、数值口径；发现冲突或缺口记录到 [`docs/spec/OPEN_QUESTIONS.md`](docs/spec/OPEN_QUESTIONS.md)，再给出建议。
- 当前阶段是概念与规格基线仓库，尚未选定代码技术栈，不要把任何引擎或服务端方案写成既定事实。
- 文档默认使用简体中文；新增设计决策要说明来源章节、是否属于新增设定、影响哪些配置表。

## 建模与构建：统一使用 Sculta Rattle

- 所有 3D 建模、CAD、参数化零件、装配、工程图、网格处理、运动仿真、格式转换与几何验证，统一使用已接入的 **Sculta Rattle**。
- DSH MCP serverName：`sculta`；工具名前缀：`mcp__sculta__`。完整操作手册见全局技能 `sculta-rattle`（`C:\Users\Administrator\.dsh\skills\sculta-rattle\SKILL.md`）。
- MCP 工作/输出目录：`D:\tools\sculta-rattle\models`；工具只接受该目录内的文件名 basename。外部输入先复制进去，最终产物再复制到本仓库的 `models/` 或 `assets/models/` 并报告绝对路径。
- 不使用 Blender、Scenario、Three.js 手写几何、OpenSCAD 或手搓 OBJ/STL 脚本替代 Sculta Rattle，除非用户明确要求更换工具。Sculta 不具备的能力，先说明缺口并征询用户，不默默换引擎。
- 生成后用 `sculta_inspect` 校验闭合与尺寸，用 `sculta_render` / `sculta_assemble` 验收外观与干涉，再交付。

## 仓库卫生

- 不把临时提取目录 `.work/`、集成冒烟测试样例 `models/sculta-validation/` 或任何密钥提交进仓库。
- 概念图使用 `docs/assets/` 下的压缩版本；原始单文件保留在 `docs/source/`，用于离线阅读与溯源自截。
