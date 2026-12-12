import type {HubModule} from './catalog';
import type {ShortDefinition} from '../short-games/types';

type ShortGameIndex = Readonly<Record<string,Pick<ShortDefinition,'title'|'instruction'>>>;

const purposes: Record<string, RegExp> = {
  'evopm-workbench': /产品经理|产品规划|做产品|写需求|用户反馈|架构图|需求文档|研发计划|prd/i,
  'novel-studio': /小说|故事大纲|续写|写.{0,2}故事|写作|人物设定/,
  'zhiliu-radar': /情报|新闻|简报|资讯|新鲜事|行业动态/,
  'zhizheng-research': /文献|论文|阅读研究|pdf/i,
  'agent-architecture-journey': /智能体|学agent|agent架构|mcp/i,
  'wandeng-evening': /聊聊|聊天|陪伴|心情|手账|日记|复盘/,
  'pocket-arcade-ten': /小游戏|玩一会|打发时间|种花|花园|解谜/,
  'xilizhuang-koutou': /家乡|赶集|老家|乡村|西李庄/,
  'jlu-campus': /吉大|校园|吉林大学/,
  'cloudrush-runner': /跑酷|跳跃|跑一会/,
  'mistbound-letters': /送信|邮船/,
  'starfall-creature-isles': /宠物|精灵|星宇同行|星屿/,
  'moonlit-immortal-chronicle': /修仙|修行/,
  'yunque-sanguo': /三国|武将/,
  'yourwar-battle-forge': /布阵|沙盘/,
};
export function matchesAction(section:string, query:string) {
  if(section==='personal')return /日历|日程|待办|安排今天|今日计划|今天的计划|明天的计划|记个计划/.test(query);
  if(section==='bloom')return /光蝶|蝴蝶|星尘|星云|粒子|光绘|bloom|chatgpt|新技能|demo|动画/i.test(query);
  if(section==='tide')return /动图|动画|视频|鲸|剧场|潮汐剧场|demo|gif|3d/i.test(query);
  if(section==='lantern')return /灯塔|灯港|水道|海岛益智|转岛|益智/.test(query);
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
