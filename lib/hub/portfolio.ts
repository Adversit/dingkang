import type {HubThemeId} from './theme';

export const works = [
  {
    id:'astra', target:'astra', name:'Astra 万花琴', short:'万花琴',
    title:'把照片弹成音乐', action:'打开万花琴',
    result:'一段带音乐的万花短片',
    audience:'博物馆、品牌活动与数字展览',
    poster:'/assets/astra/cover.webp',
    method:'把一张图在镜面里反射成不同花纹。每次拨动同时改变取景与音高，浏览器用同一个节拍播放旋律和画面。',
    deliver:'导入一张图片，演奏八拍，保存静帧或在兼容浏览器录下短片。也能全屏循环播放。',
    proof:'自己选的图片只在本机处理。用私人图片时，分享链接带走八拍旋律，图片留在当前页面。',
    needs:'有权使用的图片、屏幕尺寸与展场音响条件',
    scenarios:['触屏互动展柜','活动现场大屏','品牌短片制作'],
    custom:'定制品牌镜框、展品说明、无人值守设备接入',
  },
  {
    id:'hometown', target:'xilizhuang-koutou', name:'西李庄到口头集', short:'家乡漫游',
    title:'在家乡印一方蓝布', action:'进村逛一逛',
    result:'一张印着自制花纹的行唐明信片',
    audience:'文旅机构、乡村展馆与研学团队',
    poster:'/assets/portfolio/hometown-day.webp',
    method:'同一座三维村镇可以俯瞰，也可以走进院子。四向对称的花版会出现在集市和纸鸢上，还能带到万花琴里演奏。',
    deliver:'自由游览四处场景，印布、摘枣、接唱、放纸鸢，保存自己的盖章明信片。',
    proof:'手记列出地方文化资料和游戏改编内容。三维画面中断时，可以在轻量场景继续完成活动。',
    needs:'经核实的地方故事、有使用授权的素材与当地校对人',
    scenarios:['文旅推广网页','研学活动','乡村展厅'],
    custom:'其他村镇的建筑、故事、地理核查与现场导览',
  },
  {
    id:'research', target:'zhizheng-research', name:'知证', short:'证据对照',
    title:'让每条摘录找得到原文', action:'打开证据对照',
    result:'一份能回查页码的对照报告',
    audience:'研究团队、咨询顾问与技术编辑',
    poster:'/assets/portfolio/research.png',
    method:'把摘录、原件版本、所在页和自己的批注分开保存，逐段比对。原文和判断各有位置，复核时可以回到具体段落。',
    deliver:'比较两段材料，补充批注，打开示例原页，下载摘录和可打印的对照报告。',
    proof:'内置材料为本站原创设计说明。粘贴的文字由使用者提供来源信息，界面不会替它编造出处。',
    needs:'可使用的参考资料、引用格式和审阅规则',
    scenarios:['研究组共读','项目尽调','技术选型评审'],
    custom:'接入单位文库、权限目录和专用审阅流程',
  },
  {
    id:'agent', target:'agent-architecture-journey', name:'Agent 架构实验室', short:'架构实验室',
    title:'找出智能体漏掉的那一步', action:'开始推演',
    result:'一份可复盘的智能体运行轨迹',
    audience:'AI 产品团队、工程培训与课程设计者',
    poster:'/assets/portfolio/agent.png',
    method:'把复现、定位、计划、修改和验证展开到可观察的输入输出。切换一个遗漏条件，对照目标月份的日程有没有更新。',
    deliver:'使用内置模拟场景，逐步检查状态，调整条件和记录判断，导出轨迹与讲义。',
    proof:'课堂推演使用可重放的状态变化，不会操作访客的真实日历或桌面。',
    needs:'教学目标、可公开的问题样例与预期结果',
    scenarios:['团队培训','产品方案评审','课堂演示'],
    custom:'业务专用案例、真实运行记录导入与组织内课程',
  },
] as const;

export type Work = (typeof works)[number];
export type WorkId = Work['id'];
export const workFor = (id: unknown): Work => works.find(item => item.id===id) ?? works[0];

export function portfolioPath(theme: HubThemeId, work: WorkId) {
  return '/?'+new URLSearchParams({space:'portfolio',view:'show',work:workFor(work).id,style:theme});
}
