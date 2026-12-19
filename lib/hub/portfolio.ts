import type {HubThemeId} from './theme';

export const works = [
  {
    id:'astra', target:'astra', name:'Astra 万花琴', short:'万花琴',
    title:'把照片弹成音乐', action:'打开万花琴',
    result:'一段带音乐的万花短片',
    audience:'博物馆、品牌活动与数字展览',
    poster:'/assets/portfolio/astra-thumb.webp',
    method:'把一张图在镜面里反射成不同花纹。每次拨动同时改变取景与音高，浏览器用同一个节拍播放旋律和画面。',
    deliver:'导入一张图片，演奏八拍，保存静帧或在兼容浏览器录下短片。也能带走离线展品，或按八拍制作一件能转动、演奏和导出模型的音乐瓷。',
    proof:'自己选的图片只在本机处理。用私人图片时，分享链接带走八拍旋律，图片留在当前页面。',
    needs:'有权使用的图片、屏幕尺寸与展场音响条件',
    scenarios:['触屏互动展柜','活动现场大屏','品牌短片制作'],
    custom:'定制品牌镜框、展品说明、无人值守设备接入',
  },
  {
    id:'hometown', target:'xilizhuang-koutou', name:'西李庄到口头集', short:'家乡漫游',
    title:'走进太行山里的村庄', action:'进村逛一逛',
    result:'飞过 5.32 公里乡路，带走一张行唐明信片',
    audience:'文旅机构、乡村展馆与研学团队',
    poster:'/assets/portfolio/hometown-thumb.webp',
    method:'把公开路网、卫星地表、地势与 4,083 个建筑轮廓放到同一张图上。沿路飞览，随时停下切到平面图，对照两地的街巷。',
    deliver:'录一段配乐飞览，或做一张可扫码重游的明信片。进故事村印蓝布、摘红枣、接唱、放风筝，再把花纹带到万花琴里演奏。',
    proof:'手记列出当地文化来源，地图提供资料说明。路线由路网推算，屋顶与角色为艺术创作，实地通行与街巷现状待当地核对。',
    needs:'经核实的地方故事、有使用授权的素材与当地校对人',
    scenarios:['文旅推广网页','研学活动','乡村展厅'],
    custom:'其他村镇的建筑、故事、地理核查与现场导览',
  },
  {
    id:'research', target:'zhizheng-research', name:'知证', short:'证据对照',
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
