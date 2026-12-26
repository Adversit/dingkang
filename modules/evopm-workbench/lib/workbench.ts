import type {Cluster,Signal} from './contracts';

export const examples=[
  {name:'离线便签',source:`目标：在地铁里也能随手记录灵感
用户：通勤的写作者
功能：离线新建便签
验收：开启飞行模式写下 3 行，重启后内容逐字一致
功能：按关键词搜索便签
验收：搜索“春雨”，只显示含该词的 2 条便签
暂不做：跨设备同步`},
  {name:'门店对账',source:`目标：缩短月末核账时间
用户：门店会计
功能：按月份导出流水
验收：导出四月流水，只有当月 3 笔，合计 268.50 元
功能：按订单号查退款
验收：查询订单号 R204，只返回对应的 1 笔退款
暂不做：跨门店汇总`},
  {name:'会议预约',source:`目标：避免给同一间会议室重复排会
用户：行政助理
功能：检查预约冲突
验收：同一时段提交两次预约，第二次提示冲突
功能：取消预约并释放时段
验收：取消预约后刷新，可再次选择原时段
暂不做：跨楼栋调度`},
];

export type InboxFilter='all'|'open'|'chosen';

// The caller supplies only the current project's signals and groups.
export function feedbackView(signals:Signal[],clusters:Cluster[],selected:string[],filter:InboxFilter,query:string) {
  const grouped=new Set(clusters.flatMap(c=>c.status==='discarded'?[]:c.signalIds));
  const ids=new Set(selected);
  const chosen=signals.filter(s=>ids.has(s.id));
  const open=signals.filter(s=>!grouped.has(s.id));
  const scope=filter==='chosen'?chosen:filter==='open'?open:signals;
  const word=query.trim().toLowerCase();
  const visible=word?scope.filter(s=>[s.text,s.source,s.userKey].some(value=>value?.toLowerCase().includes(word))):scope;
  return {grouped,chosen,open:open.length,visible};
}
