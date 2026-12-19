export const SCENARIOS = {
  bugfix: [
    {
      stage: '01 Spec & Context',
      title: '为什么下个月看不到计划？',
      desc: '用户把日程从本月移到下月。原来的日历删掉了记录，但下个月的列表没有刷新。',
      payload: {
        role: 'user',
        task: '修复 WorkspaceCalendar 跨月顺延计划时目标月份列表未刷新的问题',
        constraints: ['保留乐观并发 expectedRevision', '补充单元测试'],
        activeContextTokens: 3420
      }
    },
    {
      stage: '04 Tool Use (Read / Grep)',
      title: '定位核心状态转换函数',
      desc: '调用只读检索工具读取 lib/hub/workspace-calendar.ts。',
      payload: {
        tool_call: 'read_file',
        arguments: { path: 'lib/hub/workspace-calendar.ts', startLine: 1, endLine: 140 },
        tool_result: {
          status: 'ok',
          finding: 'reschedulePlan 跨越自然月时需同时返回 sourceDoc 与 targetDoc 并在 Hook 中同步更新缓存'
        }
      }
    },
    {
      stage: '03 Plan & Tasks',
      title: '制定修改与验证计划',
      desc: '先写失败用例，再改日期计算和页面状态，最后跑回归测试。',
      payload: {
        plan_steps: [
          { id: 'T1', title: '更新 reschedulePlan 跨月双文档保存逻辑', status: 'in_progress' },
          { id: 'T2', title: '在 tests/workspace-calendar.test.mjs 添加跨月断言', status: 'pending' },
          { id: 'T3', title: '运行 tsc 与 node --test 验证', status: 'pending' }
        ]
      }
    },
    {
      stage: '04 Tool Use (Edit)',
      title: '执行精确代码块替换',
      desc: '通过 edit_file 修改目标逻辑并更新对应测试。',
      payload: {
        tool_call: 'edit_file',
        arguments: {
          path: 'lib/hub/use-workspace-calendar.ts',
          target: 'await saveMonthDoc(sourceMonthKey, nextSourceDoc);',
          replacement: 'await saveMonthDoc(sourceMonthKey, nextSourceDoc);\nawait saveMonthDoc(targetMonthKey, nextTargetDoc);'
        },
        result: ' Applied 1 edit cleanly.'
      }
    },
    {
      stage: '05 Eval & Reflection',
      title: '运行回归测试',
      desc: '运行 TypeScript 类型检查与单元测试，全部通过后输出交付结论。',
      payload: {
        verification_gate: 'node --experimental-strip-types --test tests/workspace-calendar.test.mjs',
        exit_code: 0,
        tests_passed: 8,
        final_decision: 'VERIFIED_COMPLETE'
      }
    }
  ],
  research: [
    {
      stage: '01 Spec & Context',
      title: '明确研究课题与证据纪律',
      desc: '设定“仅依据已检索文献元数据与原文摘录回答，严禁虚构引用”边界。',
      payload: {
        research_topic: '多 Agent 评估系统的覆盖率与一致性权衡',
        evidence_rule: '所有结论必须绑定 [paper:id] 或 [evidence:id]'
      }
    },
    {
      stage: '04 Tool Use (Crossref Search)',
      title: '检索 Crossref 学术元数据并去重入库',
      desc: '调用学术检索接口拉取候选文献并按 DOI 规范化合并。',
      payload: {
        endpoint: 'GET /api/m/zhizheng-research/search?q=Multi-Agent+Evaluation',
        imported_papers: 4,
        deduplicated: 1
      }
    },
    {
      stage: '02 Memory & Compact',
      title: '提取结构化精读卡与原文锚点',
      desc: '将长篇 PDF 原文压缩为“问题/方法/数据/局限”结构化精读卡，释放上下文空间。',
      payload: {
        reading_card: {
          paperId: 'p-01',
          status: 'done',
          method: '引入独立参考集与弃权机制 (Abstain)',
          limitations: '高弃权率下选择性一致率会虚高，需同时报告覆盖率'
        }
      }
    },
    {
      stage: '03 Plan & Tasks',
      title: '按 5 大维度对齐跨论文比较矩阵',
      desc: '构建研究问题、方法、数据、结果、局限五维交叉对比表。',
      payload: {
        synthesis_dimensions: ['question', 'method', 'data', 'result', 'limitation'],
        matched_evidence_count: 11
      }
    },
    {
      stage: '05 Eval & Reflection',
      title: '核验引用完整性并导出综述',
      desc: '检查正文内每一个定量论断是否都有对应的原文证据或实验运行哈希支撑。',
      payload: {
        dangling_claims: 0,
        unverified_numbers: 0,
        exported_artifact: '跨论文研究综述.md'
      }
    }
  ],
  speckit: [
    {
      stage: '01 Spec (/speckit.specify)',
      title: '把反馈写成验收条件',
      desc: '将碎片化的用户原话聚类为反馈簇，编写用户故事与明确的验收标准。',
      payload: {
        cluster: '用户看不懂复杂的多级菜单，希望主流程一目了然',
        spec_artifact: 'specs/001-frontend-workspace-v1/spec.md',
        acceptance_criteria: ['主工作台收敛为 6 个核心应用 + 1 个游戏大厅入口', '正文 >= 16px']
      }
    },
    {
      stage: '02 Memory & Constitution',
      title: '核对项目约定',
      desc: '加载 .specify/memory/constitution.md，校验身份鉴权与 CAS 版本控制红线。',
      payload: {
        constitution_checks: {
          server_identity_authoritative: true,
          cas_expected_revision: true,
          preserve_module_api_contracts: true
        }
      }
    },
    {
      stage: '03 Plan & Tasks (/speckit.plan & /speckit.tasks)',
      title: '输出技术方案与可并行任务列表',
      desc: '确定修改的文件边界、回滚方案，并拆解为带编号的执行任务。',
      payload: {
        plan_artifact: 'specs/001-frontend-workspace-v1/plan.md',
        tasks_artifact: 'specs/001-frontend-workspace-v1/tasks.md',
        stages: ['Catalog 归档收敛', '知流/知证/Agent 实验室重构', 'SpecKit 工作台合并', '全量测试与构建']
      }
    },
    {
      stage: '04 Tool Use (/speckit.implement)',
      title: '按阶段执行代码重构与文档同步',
      desc: '在保持后端 API 与存储契约不变的前提下，替换前端视图层。',
      payload: {
        modified_modules: ['zhiliu-radar', 'zhizheng-research', 'agent-architecture-journey', 'evopm-workbench', 'novel-studio'],
        api_breaking_changes: 0
      }
    },
    {
      stage: '05 Eval & Delivery',
      title: '检查构建与交付条件',
      desc: '逐项核对类型检查、单元测试和构建结果。',
      payload: {
        tsc_no_emit: 'PASS',
        unit_tests: '82 / 82 PASS',
        vercel_build: 'PASS'
      }
    }
  ]
};


export const cases = {
  bugfix: {
    title: '修复跨月日程',
    labels: ['复现', '定位', '计划', '修改', '测试'],
    outputs: ['确认问题出在跨月移动，保留版本校验。', '源月份和目标月份的缓存都要更新。', '建立 3 项任务，补一条跨月测试。', '同时更新新旧两个月的日程。', '8 项测试通过，可以交付。'],
    fault: '漏写目标月份',
    exercise: {
      prompt:'原月份已更新，怎样让跨月移动真正完成？',
      choices:['重新加载原来的月份','写回两个自然月，并核对收发两端的记录','只更新画面上的日期'],
      answer:1,
      why:'计划属于目标月份。保留版本校验，验证原月份移除一次、目标月份新增一次，才能覆盖跨月迁移。',
    },
    changed: {title:'只清空原日历',desc:'去掉写回新月份的操作，检查回归测试会发现什么。',payload:{updated:['sourceMonth'],missing:['targetMonth']}},
    blocked: {title:'跨月用例失败',desc:'目标月份缺少移入的计划。返回修改步骤，补全目标月份的写入。',payload:{exit_code:1,tests_passed:7,tests_failed:1,final_decision:'FIX_REQUIRED'}},
  },
  research: {
    title: '核对研究引用',
    labels: ['提问', '检索', '精读', '比对', '核验'],
    outputs: ['每条结论需要对应的论文或原文。', '保留 4 篇候选，合并 1 条重复记录。', '提炼方法和局限，保留纸面依据。', '五个维度关联了 11 条证据。', '所有数字都可追溯，允许导出综述。'],
    fault: '移除一条证据',
    exercise: {
      prompt:'一项数字找不到原文，怎样继续交付综述？',
      choices:['核对原文并重新关联证据，无法核对时撤下数字','保留数字，用整篇论文标题替代出处','直接增加新的检索关键词'],
      answer:0,
      why:'检索结果提供候选来源。具体的数字还需要可定位的原文与版本，才能进入综述。',
    },
    changed: {title:'丢失一条数字的出处',desc:'保留定量结论，移走与它对应的原文，模拟一次漏引。',payload:{matched_evidence_count:10,missing:'evidence:11'}},
    blocked: {title:'发现没有来源的数字',desc:'综述暂缓导出。补上原文出处或删除无法核验的结论。',payload:{dangling_claims:1,unverified_numbers:1,exported_artifact:null}},
  },
  speckit: {
    title: '交付产品需求',
    labels: ['需求', '约定', '拆解', '实现', '交付'],
    outputs: ['提取导航目标与正文字号要求。', '确认身份、版本、接口三项约束。', '将改动拆成四个工作阶段。', '五个页面已改写，旧接口保持兼容。', '构建和测试都通过，允许交付。'],
    fault: '改动旧接口',
    exercise: {
      prompt:'旧客户端依赖 revision，怎样在发布前修复？',
      choices:['把构建状态改成通过','提醒所有人清理浏览器缓存','恢复字段并让旧版客户端通过契约测试'],
      answer:2,
      why:'客户端使用版本号识别写冲突。恢复协议并对旧版读写做回归验证，能避免静默覆盖他人的更改。',
    },
    changed: {title:'实现时移除了旧字段',desc:'页面已经改完，但旧版本依赖的数据字段丢失。',payload:{api_breaking_changes:1,missing_field:'revision'}},
    blocked: {title:'接口兼容检查未通过',desc:'保留原有字段并重跑旧版用例，随后再继续发布。',payload:{contract_tests:'FAIL',vercel_build:'SKIPPED',final_decision:'BLOCKED'}},
  },
};

export function traceSteps(scenario, fault) {
  const config = cases[scenario];
  return SCENARIOS[scenario].map((step,i) => {
    const change = fault && (i === 3 ? config.changed : i === 4 ? config.blocked : null);
    return {...step, ...change, label:config.labels[i], output:change ? change.title : config.outputs[i]};
  });
}

export function exportTrace(state, modules, fault) {
  const scenario = cases[state.scenario];
  const lines = ['# ' + scenario.title + ' · 模拟轨迹', '', '本地场景演示，所有结果均为模拟数据。',
    '', '条件　'+(fault ? scenario.fault : '正常运行'), '当前步骤　'+(state.traceIndex + 1)];
  for (const [index, step] of traceSteps(state.scenario,fault).entries()) {
    lines.push('', '## '+(index+1)+'. '+step.title, '',step.desc, '',step.output,'',
      '```json',JSON.stringify(step.payload,null,2),'```');
  }
  for (const mod of modules) {
    if (state.notes[mod.id]) lines.push('', '## '+mod.title+' · 笔记', '',state.notes[mod.id]);
  }
  return lines.join('\n')+'\n';
}
