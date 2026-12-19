import type {Cluster, Plan, Product, Signal} from './contracts';

export const groups = ['目标', '用户', '功能', '验收', '暂不做'] as const;
export type BriefGroup = typeof groups[number];

const labels: Record<string, BriefGroup> = {
  目标: '目标', 需求: '目标', 用户: '用户', 对象: '用户', 使用者: '用户',
  功能: '功能', 范围: '功能', 验收: '验收', 验收标准: '验收',
  暂不做: '暂不做', 不做: '暂不做', 非目标: '暂不做',
};

/** Preserve the line index so changing a classification edits the original input. */
export function parseBrief(text: string, title = '') {
  const rows: {index: number; group: BriefGroup; value: string; excluded: boolean}[] = [];
  text.split(/\r?\n/).forEach((line, index) => {
    const excluded = /^\[略\]\s+/.test(line);
    const trimmed = line.replace(/^\[略\]\s+/, '').trim().replace(/^[-*•]\s+/, '');
    if (!trimmed) return;
    const pair = trimmed.match(/^([^：:]{1,4})[：:]\s*(.*)$/u);
    const label = pair && labels[pair[1]];
    const value = label ? pair[2] : trimmed;
    if (!value) return;
    const fallback = /^(?:不需要|暂不|不支持|不做)/u.test(value) ? '暂不做'
      : /^(?:当.+时|应当|必须|能够在)/u.test(value) ? '验收'
      : rows.length ? '功能' : '目标';
    rows.push({index, group: label || fallback, value, excluded});
  });
  const sections = groups.map(group => ({
    group,
    rows: rows.filter(r => r.group === group),
  })).filter(s => s.rows.length);
  const included = sections.map(({group, rows}) => ({
    group, rows: rows.filter(row=>!row.excluded),
  })).filter(section=>section.rows.length);
  const count = included.reduce((total, section) => total + section.rows.length, 0);
  const markdown = count ? ['# ' + (title.trim() || '需求简报'), ...included.map(s =>
    '## ' + s.group + '\n\n' + s.rows.map(r =>
      (s.group === '验收' ? '- [ ] ' : '- ') + r.value,
    ).join('\n'),
  )].join('\n\n') + '\n' : '';
  return {sections, markdown, count};
}

/** Review, checklist and dependency view use the same task boundaries. */
export function planTasks(plan:Plan) {
  return (['scope','acceptance'] as const).flatMap(field=>
    plan[field].split(/[\r\n；;]+/).map(item=>item.trim()).filter(Boolean).map(text=>({
      text,kind:field==='scope' ? '实现' as const : '验证' as const,
    })));
}

export function requirementDraft(product:Product, cluster:Cluster, signals:Signal[]) {
  const entries=signals.filter(row=>row.productId===product.id && cluster.signalIds.includes(row.id));
  const lines=entries.flatMap(row=>row.text.split(/\r?\n/)).map(line=>line.trim()).filter(Boolean);
  const checks=lines.filter(line=>/^(?:验收(?:标准)?[：:]|应当|必须|当.+时)/.test(line));
  return {
    entries,
    story:[product.users && '使用者　'+product.users,product.goal && '目标　'+product.goal,
      ...entries.slice(0,3).map(row=>'反馈　'+row.text)].filter(Boolean).join('\n').slice(0,12000),
    scope:cluster.title,
    acceptance:checks.map(line=>line.replace(/^验收(?:标准)?[：:]\s*/,'')).join('\n').slice(0,12000),
  };
}
