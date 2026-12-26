import type {HubModule} from './catalog';
import type {MapPlace} from './theme';
import type {ShortDefinition} from '../short-games/types';

type ShortGameIndex = Readonly<Record<string,Pick<ShortDefinition,'title'|'instruction'>>>;

const purposes: Record<string, RegExp> = {
  'evopm-workbench': /产品经理|产品规划|做产品|写需求|用户反馈|架构图|需求文档|研发计划|prd/i,
  'novel-studio': /小说|故事大纲|续写|写.{0,2}故事|写作|人物设定/,
  'zhiliu-radar': /情报|新闻|简报|资讯|新鲜事|行业动态|选编|导入稿件|整理稿件|离线周报/,
  'zhizheng-research': /文献|论文|阅读研究|摘录|批注|对读|回查原文|核对原文|pdf/i,
  'agent-architecture-journey': /智能体|学agent|agent架构|mcp/i,
  'wandeng-evening': /聊聊|聊天|陪伴|心情|手账|日记|复盘|信笺|插画信纸/,
  'pocket-arcade-ten': /小游戏|玩一会|打发时间|星海|风铃|口袋游乐场|接力|数字群岛/,
  'xilizhuang-koutou': /家乡|赶集|老家|乡村|西[李里]?庄|行唐|口头[镇真]|口头水库|葛头镇|枣园|印蓝布|印花布|摘红枣|飞览|全程沙盘|三维沙盘|3d沙盘|纸鸢同行|放风筝|村口台球|打台球|打扑克|口头纸牌|山径闯关|石兽守关|蓝印对花|颗粒度对齐|山谷合奏|枣舟过河|投壶|乡路|村镇地图|卫星图|村子.{0,2}布局|骑行|单车|骑车|kml|谷歌(?:地图|地球)|googleearth|googlemaps?/i,
  'jlu-campus': /吉大|校园|吉林大学/,
  'mistbound-letters': /送信|邮船|雾海来信|邮航/,
  'starfall-creature-isles': /救援|营救|星宇同行|星屿/,
};
export function requestedMapPlace(search:string):MapPlace {
  const q=search.replace(/\s+/g,'').toLowerCase();
  const village=/西[里李]?庄|村子|村里/.test(q);
  const town=/口头[镇真]|镇上|镇子/.test(q);
  if(/村口台球|打台球/.test(q))return 'pool';
  if(/口头纸牌|打扑克/.test(q))return 'cards';
  if(/山径闯关/.test(q))return 'ridge';
  if(/石兽守关/.test(q))return 'guardian';
  if(/蓝印对花|颗粒度对齐/.test(q))return 'indigo';
  if(/山谷合奏/.test(q))return 'echo';
  if(/枣舟过河/.test(q))return 'ferry';
  if(/投壶/.test(q))return 'touhu';
  if(/纸鸢同行|放风筝/.test(q))return 'kite';
  if(/飞览/.test(q))return 'flight';
  if(/沙盘/.test(q))return 'sandbox';
  if(/骑车|骑行|单车/.test(q))return 'ride';
  if(village&&town&&/到|至|→/.test(q))return 'route';
  if(!/布局|街巷|卫星图|实景|地图|路网|路线|航拍|地形|kml|谷歌(?:地图|地球)|googleearth|googlemaps?/.test(q))return null;
  if(village&&town)return 'route';
  if(/水库/.test(q))return 'lake';
  if(village)return 'village';
  if(town)return 'town';
  return 'route';
}

const clipRequest=/动[态效]工坊|动态短片|产品短片|宣传片|产品发布片|短视频|(?:做|剪|生成|导出|制作)(?:一[段个张支条]?|个|支|张)?(?:短片|动图|视频|gif)|mp4|motion[- ]?studio/i;

const wantsClip=(query:string)=>clipRequest.test(query.replace(/\s+/g,''));
export function matchesAction(section:string, query:string) {
  if(section==='motion-studio')return wantsClip(query);
  if(section==='personal')return /日历|日程|待办|安排今天|今日计划|今天的计划|明天的计划|记个计划/.test(query);
  if(section==='music-box')return /八音盒|音乐盒|手摇|打孔谱|纸谱|孔带|music[ -]?box|demo/i.test(query);
  if(section==='porcelain')return /音乐瓷|瓷器|花瓶|陶艺|梅瓶|拉坯|打样|青花|三维模型|porcelain|glb|stl|demo/i.test(query);
  if(section==='astra')return /万花|光学|旋律|乐器|弹奏|演奏|语音|控制屏幕|持续模式|长任务|astra|chatgpt|gpt[ -]?6[.]3|skydive|persistent|新技能|demo/i.test(query);
  if(section==='bloom')return /光蝶|蝴蝶|星尘|星云|粒子|光绘|请柬|邀请函|光轨|bloom|demo|动画/i.test(query);
  if(section==='tide')return !wantsClip(query)&&/动图|动画|视频|鲸|剧场|片头|开场|分镜|场记|demo|gif|3d/i.test(query);
  if(section==='lantern')return /灯港|水道|海岛益智|转岛|益智|解谜/.test(query);
  if(section==='play')return /^游戏(与 demo|大厅)?$/i.test(query);
  return false;
}
export function matchesPurpose(module: HubModule, query: string, shortGames?: ShortGameIndex) {
  const term = query.replace(/\s+/g,'').toLowerCase();
  if (!term) return false;
  if (purposes[module.id]?.test(term)) return true;
  const round = shortGames?.[module.id];
  if (!round) return false;
  const title = round.title.replace(/\s+/g,'').toLowerCase();
  return title.includes(term) || term.includes(title) || round.instruction.replace(/\s+/g,'').toLowerCase().includes(term);
}

/** The landing view represents the games by a single hall. Searches and favorites
 * always return the individual games, so a player can launch a known title directly. */
export function launchpadEntries(modules: readonly HubModule[], section: string, search: string, favorites: readonly string[], shortGames?: ShortGameIndex) {
  const query = search.trim().toLocaleLowerCase();
  const active = modules.filter(module => !module.archived);
  const grouped = section === 'all' && !query;
  const matches = (module: HubModule) =>
    [module.id, module.name, module.subtitle, module.description].some(value => value.toLocaleLowerCase().includes(query)) || matchesPurpose(module,query,shortGames);
  const entries = active.filter(module =>
    (section === 'all' || module.space === section || module.category === section || (section === 'favorites' && favorites.includes(module.id))) &&
    !(grouped && module.category === 'games') && matches(module));
  return {entries, showGameHall: grouped || (section === 'all' && '游戏大厅'.includes(query)), gameCount: active.filter(module => module.category === 'games').length};
}

const searchActions = [
  {section:'personal',label:'打开日历'},
  {section:'motion-studio',label:'打开动态工坊'},
  {section:'lantern',label:'进入潮汐灯港'},
  {section:'music-box',label:'打开手摇八音盒'},
  {section:'porcelain',label:'做一件音乐瓷'},
  {section:'astra',label:'打开万花琴'},
  {section:'bloom',label:'打开光蝶星云'},
  {section:'tide',label:'打开潮汐剧场'},
] as const;

export function directoryResults(modules:readonly HubModule[], section:string, search:string,
  favorites:readonly string[], shortGames?:ShortGameIndex) {
  const query=search.trim();
  const global=!!query&&section!=='favorites';
  const {entries,showGameHall}=launchpadEntries(modules,global?'all':section,query,favorites,shortGames);
  const actions=global?searchActions.filter(item=>matchesAction(item.section,query)):[];
  const showHallLink=showGameHall||(global&&matchesAction('play',query));
  const count=entries.length+actions.length+Number(showHallLink);
  const target=!query||count!==1?null:showHallLink?'play':actions[0]?.section??entries[0];
  return {entries,actions,showHallLink,target};
}
