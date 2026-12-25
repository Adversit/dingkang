export type ModuleCategory = 'research' | 'product' | 'life' | 'games';
export const hubSpaces = [
  { id: 'personal', name: '个人管理' },
  { id: 'portfolio', name: '技术作品集' },
  { id: 'play', name: '游戏与 Demo' },
] as const;
export type HubSpaceId = typeof hubSpaces[number]['id'];

export const lanternGame = {id:'lantern', name:'潮汐灯港',space:'play',path:'/?space=play&demo=lantern'} as const;
export const tideDemo = {id:'tide', name:'潮汐剧场', space:'play', path:'/?space=play&demo=tide'} as const;

export const bloomDemo = {id:'bloom', name:'光蝶星云',space:'play',path:'/?space=play&demo=bloom'} as const;

export const astraDemo = {id:'astra', name:'Astra 万花琴',space:'play',path:'/?space=play&demo=astra'} as const;
export const porcelainDemo = {id:'porcelain',name:'音乐瓷',space:'play',path:'/?space=play&demo=porcelain'} as const;
export const musicBoxDemo = {id:'music-box',name:'手摇八音盒',space:'play',path:'/?space=play&demo=music-box'} as const;
export const showcases = [lanternGame, tideDemo, bloomDemo, astraDemo, porcelainDemo, musicBoxDemo] as const;

export type HubModule = {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  space: HubSpaceId;
  category: ModuleCategory;
  path: string;
  icon: string;
  color: string;
  archived?: boolean;
  archiveNote?: string;
};
export const categories: {id:ModuleCategory;name:string;description:string;icon:string}[] = [
  {id:'research',name:'研究与学习',description:'AI 情报、论文精读与 Agent 架构实验。',icon:'book'},
  {id:'product',name:'产品与开发',description:'以 SpecKit 为主线的研发工作台与小说创作。',icon:'layers'},
  {id:'life',name:'生活与陪伴',description:'数字陪伴与每日手账。',icon:'heart'},
  {id:'games',name:'游戏大厅',description:'探索游戏世界，管理账号存档。',icon:'game'},
];
export const modules:HubModule[] = [
  {id:'evopm-workbench',name:'SpecKit 研发工作台',subtitle:'五阶段规范驱动研发与架构画布',description:'合并 AI PM、需求演进与研发交付，按 SpecKit 五个阶段推进',space:'portfolio',category:'product',path:'/m/evopm-workbench',icon:'evolve',color:'#4F46E5'},
  {id:'novel-studio',name:'AI 小说工坊',subtitle:'设定、大纲与章节写作',description:'三栏极简小说创作台：世界观设定、章节正文与 AI 续写审校',space:'portfolio',category:'product',path:'/apps/novel-studio/canvas.html',icon:'book',color:'#D97706'},
  {id:'zhiliu-radar',name:'知流',subtitle:'采集 AI 情报与编写每日简报',description:'采集 AI 情报或导入自己的稿件，整理成可检索的离线简报',space:'portfolio',category:'research',path:'/m/zhiliu-radar',icon:'radar',color:'#0284C7'},
  {id:'zhizheng-research',name:'知证',subtitle:'论文检索、精读与证据笔记',description:'检索论文、摘录原文、对读两份 PDF，导出带批注的证据报告',space:'portfolio',category:'research',path:'/m/zhizheng-research',icon:'research',color:'#059669'},
  {id:'agent-architecture-journey',name:'Agent 架构实验室',subtitle:'推演智能体架构与运行轨迹',description:'可视化拆解 Spec、Memory、Plan、MCP 工具与反思闭环',space:'portfolio',category:'research',path:'/apps/agent-architecture-journey/index.html',icon:'code',color:'#7C3AED'},
  {id:'wandeng-evening',name:'晚灯',subtitle:'晚间对话与日常复盘',description:'聊聊今天，留下一页手账，做成插画信笺',space:'personal',category:'life',path:'/m/wandeng-evening',icon:'lamp',color:'#EA580C'},
  {id:'jlu-campus',name:'吉大校园漫游',subtitle:'前卫校园 · 像素世界',description:'南北校区地图、多人同行与建设计划',space:'play',category:'games',path:'/apps/jlu-campus/index.html',icon:'home',color:'#527e6b'},
  {id:'xilizhuang-koutou',name:'西李庄到口头集',subtitle:'河北行唐 · 家乡漫游',description:'逛口头集，沿乡路飞览村镇，带走家乡明信片或配乐短片',space:'play',category:'games',path:'/apps/xilizhuang-koutou/index.html',icon:'map',color:'#aa6541'},
  {id:'cloudrush-runner',name:'逐风奇旅',subtitle:'云端跑酷',description:'跑者、坐骑与浮空岛',space:'play',category:'games',path:'/apps/cloudrush-runner/index.html',icon:'wind',color:'#517a9b',archived:true,archiveNote:'保留旧版存档与原链接'},
  {id:'starfall-creature-isles',name:'星屿大营救',subtitle:'连线救援',description:'连起相同的伙伴或画圈，救回小动物',space:'play',category:'games',path:'/apps/starfall-creature-isles/index.html',icon:'sparkles',color:'#6a8a6b'},
  {id:'pocket-arcade-ten',name:'星海三章',subtitle:'三段接力',description:'选航线、收星星、奏风铃，一场指尖接力',space:'play',category:'games',path:'/apps/pocket-arcade-ten/index.html',icon:'game',color:'#8a6f99'},
  {id:'yourwar-battle-forge',name:'YourWar',subtitle:'你的战争',description:'自由布阵的战争沙盘',space:'play',category:'games',path:'/apps/yourwar-battle-forge/index.html',icon:'swords',color:'#8a7863',archived:true,archiveNote:'保留旧版存档与原链接'},
  {id:'mistbound-letters',name:'灯塔邮航',subtitle:'绕礁送信',description:'掌舵绕开暗礁，把信送到灯塔',space:'play',category:'games',path:'/apps/mistbound-letters/index.html',icon:'mail',color:'#4f7c88'},
  {id:'moonlit-immortal-chronicle',name:'月下问仙录',subtitle:'文字修仙模拟',description:'奇遇、宗门与修行',space:'play',category:'games',path:'/m/moonlit-immortal-chronicle',icon:'moon',color:'#6e7492',archived:true,archiveNote:'保留旧版存档与原链接'},
  {id:'yunque-sanguo',name:'云阙三国',subtitle:'群星觉醒',description:'招募武将，谋划阵容',space:'play',category:'games',path:'/m/yunque-sanguo',icon:'flag',color:'#9b6e60',archived:true,archiveNote:'保留旧版存档与原链接'},
  {id:'roommate-housekeeper',name:'同住',subtitle:'合租生活管家（已归档）',description:'AI 面试作品归档保留',space:'personal',category:'life',path:'/apps/roommate-housekeeper/index.html',icon:'home',color:'#64748b',archived:true,archiveNote:'AI 面试作品 · 已归档'},
  {id:'aipm-studio-dk',name:'AI PM Studio',subtitle:'产品构想（已并入 SpecKit）',description:'已合并至 SpecKit 研发工作台',space:'portfolio',category:'product',path:'/apps/aipm-studio-dk/index.html',icon:'idea',color:'#64748b',archived:true,archiveNote:'已并入 SpecKit 研发工作台'},
  {id:'ai-dev-collaboration-workbench',name:'AI 研发协作',subtitle:'交付画布（已并入 SpecKit）',description:'已合并至 SpecKit 研发工作台',space:'portfolio',category:'product',path:'/m/ai-dev-collaboration-workbench',icon:'code',color:'#64748b',archived:true,archiveNote:'已并入 SpecKit 研发工作台'},
];
export const moduleById = (id:string) => modules.find(module=>module.id===id);
