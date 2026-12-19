export const MODULES = [
  {
    id: 'spec-context',
    num: '01',
    title: '规格与上下文 (Spec & Context)',
    summary: '先把任务目标、约束和完成条件写清楚，再给模型提供本轮需要的上下文。',
    codeTitle: '01-context-assembler.ts',
    principles: [
      {
        title: '指令与不可信数据严格隔离',
        text: '用户输入、网页抓取内容和文件返回值必须封装在独立数据标签或 tool_result 中，防止提示词注入覆盖系统边界。'
      },
      {
        title: '固定前缀以最大化 KV Cache 命中',
        text: '保持 System Prompt 和 Tool Schema 顺序恒定；严禁在 System Prompt 头部塞入每秒变化的动态时间戳。'
      },
      {
        title: '大结果外置 (Offloading Large Outputs)',
        text: '当工具返回超过阈值（如 40KB 日志），只向 Context 注入摘要与文件引用路径，按行号范围按需二次读取。'
      },
      {
        title: '明确完成条件 (Completion Contract)',
        text: '在进入循环前明确定义“什么算任务完成”，避免模型无限自我发散或提前半途而废。'
      }
    ],
    code: `export interface AgentContextInput {
  systemConstitution: string;
  activeSpecSummary: string;
  recentMessages: Array<{ role: 'user' | 'assistant' | 'tool'; content: string }>;
}

export function buildBoundedContext(input: AgentContextInput, maxChars = 48000) {
  // 1. 固定前缀：确保 LLM KV-Cache 高命中率
  const pinnedHeader = [
    { role: 'system' as const, content: input.systemConstitution },
    { role: 'system' as const, content: \`[ACTIVE_SPEC]\\n\${input.activeSpecSummary}\` },
  ];

  // 2. 滑动窗口 + 超长工具输出截断保护
  let used = pinnedHeader.reduce((acc, m) => acc + m.content.length, 0);
  const tail: typeof input.recentMessages = [];

  for (let i = input.recentMessages.length - 1; i >= 0; i--) {
    const msg = input.recentMessages[i];
    const safeContent =
msg.content.length > 8000
  ? msg.content.slice(0, 8000) + '\\n...[输出已截断，请使用 read_file 分段读取]'
  : msg.content;
    if (used + safeContent.length > maxChars) break;
    used += safeContent.length;
    tail.unshift({ ...msg, content: safeContent });
  }

  return [...pinnedHeader, ...tail];
}`
  },
  {
    id: 'memory-rag',
    num: '02',
    title: '记忆与上下文压缩 (Memory & Compact)',
    summary: '长任务中，保留结论、来源和未决问题，把旧的工具输出压缩成可追溯的记录。',
    codeTitle: '02-memory-compact.ts',
    principles: [
      {
        title: '为什么不能只留一段自然语言 Summary？',
        text: '纯文本摘要极易丢失精确的文件路径、错误码、已修改函数名和未完成检查项。必须配合结构化 JSON 状态。'
      },
      {
        title: 'Microcompact（旧工具输出折叠）',
        text: '对于 5 轮之前的历史 read_file / grep 大块输出，在上下文中替换为“[已读文件 path，关键结论已写入工作记忆]”。'
      },
      {
        title: '乐观并发与版本校验 (CAS)',
        text: '跨端或跨会话写入持久记忆时，必须携带 expectedRevision，防止多个标签页或子 Agent 静默覆盖状态。'
      },
      {
        title: '按需检索而非全量灌入',
        text: '让 Agent 通过精确搜索工具（Grep / AST / SQL）主动拉取所需片段，而不是预加载整个代码库。'
      }
    ],
    code: `export interface SessionCheckpoint {
  goal: string;
  completedSteps: string[];
  modifiedFiles: string[];
  openIssues: string[];
}

export function microcompactHistory(
  messages: Array<{ role: string; content: string; toolName?: string }>,
  keepRecentTurns = 4
) {
  const cutoff = Math.max(0, messages.length - keepRecentTurns);
  return messages.map((msg, index) => {
    if (index < cutoff && msg.role === 'tool' && msg.content.length > 600) {
      return {
        ...msg,
        content: \`[已折叠历史工具输出 (\${msg.toolName || 'tool'})，原始长度 \${msg.content.length} 字符]\`,
};
    }
    return msg;
  });
}`
  },
  {
    id: 'plan-tasks',
    num: '03',
    title: '规划与任务拆解 (Plan & Tasks)',
    summary: '把任务拆成能单独验证的小步。遇到新证据时，更新清单和下一步动作。',
    codeTitle: '03-task-planner.ts',
    principles: [
      {
        title: 'SpecKit 三段式主线',
        text: '先澄清需求边界 (Spec)，再确定技术架构与改动范围 (Plan)，最后拆解为可独立验证的原子任务 (Tasks)。'
      },
      {
        title: '同一时刻聚焦单一核心阻塞点',
        text: '将大任务拆解为 3~7 个可验证检查点，每完成一步立即通过编译器或测试确认，不把错误累积到最后。'
      },
      {
        title: '支持基于反馈的 Re-plan',
        text: '当工具返回报错或发现架构假设不成立时，优先更新 Plan 与 Tasks，而不是盲目重试同一条失败命令。'
      },
      {
        title: '人机协同审批点 (Approval Gate)',
        text: '涉及破坏性变更、外部发布或架构级调整时，在 Plan 阶段暂停并交由人类审批确认版本。'
      }
    ],
    code: `export type StepStatus = 'pending' | 'in_progress' | 'done' | 'failed';

export interface PlanStep {
  id: string;
  title: string;
  verifyCommand: string;
  status: StepStatus;
}

export function advancePlan(steps: PlanStep[], finishedId: string, passed: boolean): PlanStep[] {
  const updated = steps.map((s) =>
    s.id === finishedId ? { ...s, status: (passed ? 'done' : 'failed') as StepStatus } : s
  );
  if (!passed) return updated;

  const nextPending = updated.find((s) => s.status === 'pending');
  return updated.map((s) =>
    nextPending && s.id === nextPending.id ? { ...s, status: 'in_progress' } : s
  );
}`
  },
  {
    id: 'tool-mcp',
    num: '04',
    title: '工具调用与 MCP (Tool Use & MCP)',
    summary: '工具给模型提供可控的读写能力。每次调用都要检查参数、权限和返回结果。',
    codeTitle: '04-tool-dispatcher.ts',
    principles: [
      {
        title: '错误也是模型的观察信号 (is_error: true)',
        text: '当文件不存在或参数校验失败时，返回清晰的错误提示给 LLM，让模型自行修正参数，而不是中断整个进程。'
      },
      {
        title: '读写分离与路径沙箱校验',
        text: '只读检索工具可并行批量调用；写入与命令执行工具必须校验工作区路径边界与超时上限。'
      },
      {
        title: '精确局部编辑优于全文件覆盖',
        text: 'Edit 工具通过精确匹配 Target 块进行替换，既节省输出 Token，又避免意外删改无关代码。'
      },
      {
        title: 'MCP (Model Context Protocol) 标准化扩展',
        text: '通过统一的 JSON Schema 注册外部数据源与专业工具，实现按需懒加载 (Lazy Tool Loading)。'
      }
    ],
    code: `export interface ToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export async function dispatchToolSafely(
  call: ToolCall,
  registry: Record<string, (args: Record<string, unknown>) => Promise<string>>
) {
  const handler = registry[call.name];
  if (!handler) {
    return { toolCallId: call.id, isError: true, content: \`未知工具: \${call.name}\` };
  }
  try {
    const output = await handler(call.args);
    return { toolCallId: call.id, isError: false, content: output };
  } catch (err) {
    // 将异常转化为模型可读的结构化反馈，交由下一轮推理自我修正
    const message = err instanceof Error ? err.message : String(err);
    return { toolCallId: call.id, isError: true, content: \`工具执行失败: \${message}\` };
  }
}`
  },
  {
    id: 'eval-loop',
    num: '05',
    title: '评估与反思闭环 (Eval & Reflection)',
    summary: '用独立的测试或原文核查判断任务能否交付。失败时，把具体问题送回计划阶段。',
    codeTitle: '05-verification-loop.ts',
    principles: [
      {
        title: '永远用客观验证器代替模型自我感觉',
        text: '不要问模型“你觉得改对了吗？”，而是直接运行 tsc --noEmit、node --test 或实际请求 API 检查状态码。'
      },
      {
        title: '最大迭代预算与熔断保护',
        text: '设置明确的最大步数与连续失败熔断机制，当连续两次修复同一错误未果时，主动汇报阻塞原因。'
      },
      {
        title: '可追溯的证据锚定',
        text: '无论是回答研究问题还是交付代码变更，最终结论都必须绑定具体的文件行号、测试回执或命令输出。'
      },
      {
        title: '端到端验收 (E2E Verification)',
        text: '不仅检查编译通过，还要验证真实路由响应、数据库迁移状态以及前端交互是否符合 Spec 验收标准。'
      }
    ],
    code: `export async function runVerifiedAgentLoop(
  stepOnce: () => Promise<{ done: boolean; summary: string }>,
  verifyGate: () => Promise<{ ok: boolean; diagnostics: string }>,
  injectFeedback: (msg: string) => void,
  maxSteps = 12
) {
  for (let step = 1; step <= maxSteps; step++) {
    const turn = await stepOnce();
    if (!turn.done) continue;

    // 模型声称已完成时，强制执行客观验收门禁
    const check = await verifyGate();
    if (check.ok) {
      return { status: 'verified', stepsUsed: step, summary: turn.summary };
    }
    injectFeedback(\`验收未通过，请修复以下问题后重试：\\n\${check.diagnostics}\`);
  }
  return { status: 'budget_exceeded', stepsUsed: maxSteps };
}`
  }
];
