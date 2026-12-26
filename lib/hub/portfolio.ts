import type {HubThemeId} from './theme';

export const works = [
  {
    id:'astra', target:'astra', name:'Astra 万花琴', short:'万花琴',
    skill:'交互设计与音频编程',
    decision:'把镜面和纸谱放在同一套坐标里。横向选拍，纵向选音，八个孔位就能把一次即兴演奏带到另一台设备。',
    title:'把照片和哼唱变成八拍', action:'打开万花琴',
    result:'带走一段万花短片，或一张可打孔的纸谱',
    experience:{label:'手摇八音盒',url:'https://dingkang.vercel.app/?space=play&demo=music-box'},
    audience:'博物馆、品牌活动与数字展览',
    poster:'/assets/portfolio/astra-thumb.webp',
    method:'拨动镜面同时改变取景和音高。哼唱时浏览器估计单音旋律，按八个音轨排出纸谱，允许逐拍校正。',
    deliver:'拨出八拍，或把一段哼唱装入手摇八音盒，打印试打纸带。也能导入图片，在万花琴里录制短片、带走离线展品或制作音乐瓷。',
    proof:'用合成示例核对八拍和打孔位置，实物纸带需按机芯试打。图片和原声留在本机，分享旋律只带曲谱参数。',
    needs:'有权使用的图片、屏幕尺寸与展场音响条件',
    scenarios:['触屏互动展柜','活动现场大屏','品牌短片制作'],
    custom:'定制品牌镜框、展品说明、无人值守设备接入',
  },
  {
    id:'hometown', target:'xilizhuang-koutou', name:'西李庄到口头集', short:'家乡漫游',
    skill:'地理数据与三维叙事',
    decision:'我用路口和相连的道路还原赶集路。拖动图上的进度条，可以逐点核对骑行和飞览经过的弯道。',
    maps:[
      {label:'全程三维沙盘',url:'https://dingkang.vercel.app/?app=xilizhuang-koutou&map=sandbox'},
      {label:'沿路飞览',url:'https://dingkang.vercel.app/?app=xilizhuang-koutou&map=flight'},
    ],
    title:'从西李庄村骑到口头镇', action:'进村逛一逛',
    result:'选礼物送到集上，带走一张行唐赶集票',
    experience:{label:'骑车赶集',url:'https://dingkang.vercel.app/?app=xilizhuang-koutou&map=ride'},
    audience:'文旅机构、乡村展馆与研学团队',
    poster:'/assets/portfolio/hometown-thumb.webp',
    method:'用河北行唐的公开路网推算候选路线，叠加地势、地表和 4,083 个建筑轮廓。在双沙盘上用同一比例对照街巷。',
    deliver:'从西李庄村沿 5.32 公里乡路骑向口头镇，选礼物、装满四篮，保存赶集票。也能录制配乐飞览、进村印蓝布，用亲手印的图案做一份能转动和拆开的枣礼样册。',
    proof:'道路取自 2026-12-01 的河北快照，© OpenStreetMap contributors，ODbL 1.0。路线不可用于导航，路况待实地核对。屋顶和人物为艺术创作。',
    needs:'经核实的地方故事、有使用授权的素材与当地校对人',
    scenarios:['文旅推广网页','研学活动','乡村展厅'],
    custom:'其他村镇的建筑、故事、地理核查与现场导览',
  },
  {
    id:'research', target:'zhizheng-research', name:'知证', short:'证据对照',
    skill:'文档检索与证据核验',
    decision:'同一句话放进不同的上下文，结论可能相反。我把引文、批注和例外分开，让审阅者能回到原页检验判断。',
    title:'让每条摘录找得到原文', action:'打开证据对照',
    result:'一份能回查页码的对照报告',
    audience:'研究团队、咨询顾问与技术编辑',
    poster:'/assets/portfolio/research-thumb.webp',
    method:'逐页找出可能对应的段落，把数字差异、原文和判断分开呈现。复核清单同时记录文件指纹、页码和页内位置。',
    deliver:'从一份材料中检索原文、摘录和批注。也可以选择「对读两份 PDF」，核对原页与配对。带走可打印的报告与复核清单，配合原件重开。',
    proof:'文件在本机匹配文字，每份上限 20 MiB、120 页、30 万字。复核时逐字核验实际引文。纯扫描件需先识别文字。',
    needs:'可使用的参考资料、引用格式和审阅规则',
    scenarios:['研究组共读','项目尽调','技术选型评审'],
    custom:'接入单位文库、权限目录和专用审阅流程',
  },
  {
    id:'agent', target:'agent-architecture-journey', name:'Agent 架构实验室', short:'架构实验室',
    skill:'智能体评测与故障定位',
    decision:'一次跨月改期要改两份记录。我用日历的实际写入函数构造样例，再故意漏掉一份写入，检查任务最终落在哪一天。',
    title:'找出智能体漏掉的那一步', action:'开始推演',
    result:'一份可回查失败步骤的耗时对比报告',
    audience:'AI 产品团队、工程培训与课程设计者',
    poster:'/assets/portfolio/agent-thumb.webp',
    method:'先用日程案例复现漏写，再在运行复盘里按父子关系展开真实调用。对比两组耗时和错误状态，回查具体失败的步骤。',
    deliver:'打开「运行复盘」，用示例或一至两份 OpenTelemetry 轨迹对比两次运行，下载脱敏 HTML 或 Markdown 报告。',
    proof:'文件在本机分析，报告去除原始名称和标识符，保留调用关系、耗时、HTTP 状态和 token 数量。转交前可先检查内容。',
    needs:'教学目标、可公开的问题样例与预期结果',
    scenarios:['研发复盘','产品方案评审','课堂演示'],
    custom:'业务专用案例、组织内课程与定制字段映射',
  },
] as const;

export type Work = (typeof works)[number];
export type WorkId = Work['id'];
export const workFor = (id: unknown): Work => works.find(item => item.id===id) ?? works[0];

export function portfolioPath(theme: HubThemeId, work: WorkId) {
  return '/?'+new URLSearchParams({space:'portfolio',view:'show',work:workFor(work).id,style:theme});
}
