# 当前版本与验证边界

## 2026-11-27 自我认知方法升级与本地离线「自我认知模式大网」

- **新增能力（本地离线模式大网）**：主入口新增 `references/pattern-web.md`、`scripts/pattern_web.py`（零依赖 Python 3 标准库 CLI：`init` / `update` / `validate` / `build`）及 `assets/pattern-web/` 离线单文件渲染引擎（零外部 HTTP 请求）。首轮自然收口后可向用户用平实语言说明并征求同意起网，原生支持从 0 条主线的真实散点、待挖问题与「已经做到的反证」起步；后续多轮按独立目录增量更新并自动备份历史 JSON；遇安全危机、过载或元抗议严禁提议。
- **方法升级（自我认知五件套）**：在 `skills/self-insight-self-awareness/SKILL.md` 与 `references/dialogue.md` 中以「入口信号 → 优先顺序 → 默认动作 → 停止与留白边界 → 失败模式」重写关系希望分档、证据与自我命名、幻想→「应该」贴原话抽取与未完成边界三项高频方法。
- **验证边界**：完成零隐私泄漏扫描、两轮稀疏成长态离线网页实测（0 报错、0 外部请求）、只读隔离环境下的双盲对照验证（3 组靶向失败用例 + 2 组红线安全与防套路 + 3 组独立留出场景，靶向与留出均由基线 fail 翻为新版 pass，红线零回归、零越界写工具调用）。上述测试为合成场景对照，不等于临床或真人长期疗效验证；不包含本地第三方表达依赖正文、私人原件或内部评测材料。

This release adds an optional local, offline single-file "Self-Awareness Pattern Web" (`references/pattern-web.md`, `scripts/pattern_web.py`, `assets/pattern-web/`) that grows incrementally across sessions from real scatter notes, counterexamples and open questions without forcing premature full lines or external network calls, and upgrades three self-awareness dialogue methods (relationship expectation check, action readback with optional self-naming, and ideal-scene requirement check with explicit unfinished boundaries). Verification covers automated hygiene/privacy scans, two-round sparse browser rendering, and read-only double-blind A/B testing on targeted, redline and held-out synthetic scenarios; it is not clinical validation.

## 2026-11-06 原需求回归版

- 一个主入口、九个子模块，共 601 个运行文件。知识仍是概念、关系、案例、反例四类原子：13,479 条，其中原有 477 条、补充 13,002 条；另外保留 42 条背景存档，不计入原子数量。原子条数不等于独立概念数，内部 records 文件名仅为存储接口。
- 原有 54 个知识／案例文件、477 条原子的内容与成熟对话方法保持不变。补充库按来源纠正了 103 个原子的内容或关联，完成派生图、索引和关系一致性检查；没有删除原子或缩写案例。身份残留按 365 个精确字段处理，保留人物区别及课程规则的适用范围。
- 九模块均有至少三轮实际连续对话。测试者与 Skill 执行者隔离，后一句依据实际回复产生，不预写整段答卷。本轮共 104 条实际模型回复，包含旧版失败答卷，不表示 104 条全部通过。自我认知首次修正后仍漏核对关键联系；第二版按原七步方法补充关键产物检查，再实际连续执行 15 轮，将反例、被否定的解释和仍未知的联系纳入整体故事，由模拟来访者核对后自然结束。独立评审确认原行为阻塞解除。
- 另有八项主辅模块联动、三组双轮留出及同输入失败重放。最终评审保留两处非阻塞的过度概括措辞问题；一次隐藏版本名的比较更偏好旧版提问的自主性，不宣称新版每一句都更好。实际参与者为 AI 扮演的虚构来访者，不是真人疗效或临床验证；未知成因与尚未行动不伪装成已解决。
- 本地接入后 61 项回归通过；65 项来源、旧库保护及实际检索检查通过；601 个运行文件逐项公开适配核验通过。已提供资料的逐块覆盖、关系可用性与实际对话分开验收，不能相互替代。
- 原课程、私人资料原件、身份映射、测试人设、评审及审计材料不进入公开包。身份与表达检查覆盖正文及派生材料，不构成版权许可或零遗漏保证。

This revision keeps the original router, nine modules, four atom types, complete cases and dialogue methods. It contains 13,479 knowledge atoms plus 42 retained context items. Tests include independent adaptive AI role-play, cross-module use, held-out cases, source checks and file preservation. Failed baselines remain in the private evidence; synthetic testing is not clinical validation or legal clearance.

## 历史：2026-11-06 GitHub full-2 发布

- 完整 full-2 已发布到 `Ptothez/self-insight-skill`，提交 `d7b4d61c4b4e209b5c6ccffe9127be88015ec510`。主入口与九模块共 600 个运行文件，原 477 条与补充 13,044 条共同检索；知识、案例正文和咨询方法未因发布精简。
- 27 个构造场景在本地快照与公开候选分别实际运行，共 84 条回复，包含九模块、跨模块切换、安全边界及 3 个独立留出场景；隐藏版本名的评审未发现关键回归。不是临床或真人效果验证，个别措辞与假设问题保留在验收记录中。
- 已从 GitHub 在隔离目录实际安装 Codex 与 Claude Code 两套入口，各 600 个文件哈希一致，检索与旧新知识关联可执行。未覆盖当前全局安装。DBS Skill Maker 最高验证等级为 4（GitHub 安装与资源校验）。
- 公开仅做安装名称、相对路径、残留身份／来源标注和发布状态适配。原课程、私人笔记原件、身份映射、审核回包、密钥和测试答案均未发布；表达检查不构成版权许可。

The full-2 package is now published and independently installed from GitHub for Codex and Claude Code. Runtime knowledge and anonymized case bodies are retained. Verification covers synthetic multi-turn behavior, held-out cases, file hashes and local retrieval, not clinical effectiveness or legal clearance.

## 历史本地版：2026-11-05.full-2

- 已提供的 242 份文本、531 段落组和 18,155 个正文块均完成逐点核查，形成 11,093 个知识点定位。未提供的课次、转写缺失的动作和未交代的案例结局不编造。
- 补充库包含 13,044 条结构化记录；其中在 full-1 基础上新增 794 条，并纠正原记录中的误读与不完整之处。这是记录数，不是独立且互不重复的概念数。
- 原有 477 条原子、54 个知识／案例文件和成熟咨询流程逐字节保留。统一检索可读取两层知识及其关系，七步自我认知与主辅模块协作不改成固定问卷。
- 新旧知识逐项比较，关系说明等价、补充、适用条件差异或冲突。新增知识也与同来源知识核对关系；找不到可靠关系的记录可独立保留，不为了连线编造因果。
- 逐条检查身份残留，定点处理长段表达重合；匿名实践案例保留情境、动作、条件与结果。课程主张不冒充科学结论，缺少依据的动作与药物说法不变成操作指导。
- 安装由来源覆盖、旧库哈希、关系、检索和隐私表达检查共同拦截；具体测试回执留在本地工程目录，不作为使用依赖。完整提取不等于零语义遗漏、临床验证或版权授权。
- 本节保留 full-2 本地知识版的提取范围；其公开发布和安装状态以上方 2026-11-06 记录为准。

The local full-2 library combines 13,044 expanded records with the original 477 atoms. Original knowledge files and dialogue methods remain intact. Retrieval includes both layers and conditional links. Source gaps remain explicit; extraction and de-identification do not establish clinical validity or copyright permission. Publication status is recorded above.


## 历史版本：2026-11-05.full-1

- 对已提供的 242 份文本完成 531 个段落组的提取、逐段来源复核及排除项回查，共登记 18,155 个正文块。原思维导图另作视觉核对；未提供的课次不推测补写。
- 新增 12,250 条结构化记录、242 份课次关系图及九模块索引，按需检索。数字是记录数，不等于互不重复的概念数；只合并完全相同的重复记录，不按数量配额精简知识。
- 原有 477 条原子、54 个知识／案例文件和咨询对话方法原样保留。七步路径与主辅模块协作不变，完整材料库用于补充实际知识，不另造一套固定问询。
- 原文、私人路径映射、API 回包与个人资料均不作为运行依赖。新增记录中的已知身份残留已处理；课程主张与模型关系整理分别标注，不等于科学或临床验证。
- 已完成暂存包结构与实际检索回归；本地安装后的结果在工程交付报告中记录。未执行新版真人咨询效果或留出盲测，不把来源覆盖视为绝无语义遗漏。
- 本节描述本地知识扩展。GitHub 当前公开包仍为此前发布的 477 原子版本与已更新的介绍图，不能把该安装链接称作本次全文扩展已发布。

## 历史版本：2026-09-14.1

- 当时实现：按目的问询、场景转向与笔记审查接入版。
- 正本为工作区 `.claude/skills/`，同名安装入口是桥接。九个子模块共用本入口的 dialogue-policy.md 与 note-review.md，不单独复制子目录交付。
- 本次改动不继承旧版自测/真人答卷的效果结论；catalog 和各模块下的历史验收记录仅作历史证据。
- 本版已完成 Level 1 结构校验、477原子关系检查及49项笔记回执机械回归；本机三层桥接检查无待更新。尚未完成本版真实主任务质量冒烟或留出盲测，不标 Level 2/3。按用户授权作为本机可用版交付，实际使用继续反馈。
- 本版历史检查与快照留存于内部验证记录，未随包公开；不得声称查看过未提供的证据。
- 对话质量是否稳定提高尚需真实使用反馈；不自动启动下一轮模型测试。未完成的全库来源映射、个别知识争议与其他设备配置不因本版交付而视为通过。
