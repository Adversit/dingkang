import type {HubModule,ModuleCategory} from './catalog';

export type HubThemeId = 'classic' | 'night-harbor' | 'kinetic' | 'cozy';
export type HubAppearance = {theme:HubThemeId;motion:boolean};
/** Scene presenters receive actions; all account, routing and save logic stays in the portal. */
export type HubSceneProps = {
  motion:boolean;
  recentModules:readonly HubModule[];
  onLaunch(module:HubModule):void;
  onExplore():void;
  onSelectCategory(category:ModuleCategory):void;
  onOpenData():void;
  disabled:boolean;
};
export type HubTheme = {
  id:HubThemeId;
  name:string;
  description:string;
  identity:string;
  colors:{
    background:string;surface:string;raised:string;text:string;muted:string;accent:string;accentText:string;line:string;
    surfaceStrong:string;surfaceHover:string;accent2:string;borderStrong:string;specular:string;shadowCard:string;shadowFloat:string;
  };
  scene:{src:string|null;position:string;shade:string};
  motion:{supported:boolean;durationSeconds:number};
};

export const hubThemes:readonly HubTheme[] = [
  {
    id:'classic',name:'经典工作台',description:'清晰有序，专注手头的事。',identity:'经典工作台',
    colors:{
      background:'#F6F8FB',surface:'rgba(255, 255, 255, 0.84)',raised:'#EDF2F7',text:'#0F172A',muted:'#475569',
      accent:'#1D4ED8',accentText:'#FFFFFF',line:'rgba(15, 23, 42, 0.09)',surfaceStrong:'rgba(255, 255, 255, 0.96)',surfaceHover:'rgba(255, 255, 255, 0.98)',
      accent2:'#0284C7',borderStrong:'rgba(29, 78, 216, 0.28)',specular:'inset 0 1px 0 rgba(255,255,255,0.92)',shadowCard:'0 8px 24px -10px rgba(15,23,42,0.08)',shadowFloat:'0 20px 48px -16px rgba(15,23,42,0.16)',
    },
    scene:{src:null,position:'center',shade:'transparent'},
    motion:{supported:true,durationSeconds:26},
  },
  {
    id:'night-harbor',name:'夜航实验室',description:'山海夜色，留一盏灯。',identity:'夜航实验室',
    colors:{
      background:'#071014',surface:'rgba(12, 24, 30, 0.74)',raised:'#0D191E',text:'#ECF6F8',muted:'#9BB4BE',
      accent:'#D7F957',accentText:'#081214',line:'rgba(226, 245, 250, 0.12)',surfaceStrong:'rgba(16, 31, 39, 0.90)',surfaceHover:'rgba(22, 41, 51, 0.86)',
      accent2:'#38BDF8',borderStrong:'rgba(215, 249, 87, 0.36)',specular:'inset 0 1px 0 rgba(255,255,255,0.11)',shadowCard:'0 16px 38px -14px rgba(0,0,0,0.58)',shadowFloat:'0 24px 60px -16px rgba(0,0,0,0.72)',
    },
    scene:{src:'/assets/hub/night-harbor.webp',position:'center 56%',shade:'rgba(5,16,18,.78)'},
    motion:{supported:true,durationSeconds:26},
  },
  {
    id:'kinetic',name:'灵感轨道',description:'让想法相遇，让灵感流动。',identity:'灵感轨道',
    colors:{
      background:'#F1F4FE',surface:'rgba(255,255,255,.74)',raised:'#E6EAF9',text:'#111B3F',muted:'#45547A',
      accent:'#374BCC',accentText:'#FFFFFF',line:'rgba(55,74,137,.14)',surfaceStrong:'rgba(255,255,255,.97)',surfaceHover:'#FFFFFF',
      accent2:'#116B88',borderStrong:'rgba(55,75,204,.28)',specular:'inset 0 1px 0 #fff',shadowCard:'0 14px 38px -22px #273F8A38',shadowFloat:'0 26px 64px -18px #25347A45',
    },
    scene:{src:null,position:'center',shade:'transparent'},
    motion:{supported:true,durationSeconds:28},
  },
  {
    id:'cozy',name:'暖居小镇',description:'在自己的小天地，慢慢生长。',identity:'暖居小镇',
    colors:{
      background:'#F5EFE4',surface:'rgba(255, 251, 244, 0.86)',raised:'#ECE2D1',text:'#2B2118',muted:'#6B5846',
      accent:'#B45309',accentText:'#FFFDF9',line:'rgba(74, 52, 33, 0.12)',surfaceStrong:'rgba(255, 252, 247, 0.96)',surfaceHover:'rgba(255, 248, 238, 0.98)',
      accent2:'#0F766E',borderStrong:'rgba(180, 83, 9, 0.32)',specular:'inset 0 1px 0 rgba(255,255,255,0.85)',shadowCard:'0 12px 28px -12px rgba(74,52,33,0.16)',shadowFloat:'0 22px 50px -16px rgba(61,40,22,0.24)',
    },
    scene:{src:'/assets/hub/cozy/island-v2.webp',position:'69% center',shade:'transparent'},
    motion:{supported:true,durationSeconds:30},
  },
];

export const defaultAppearance:HubAppearance = {theme:'night-harbor',motion:true};
/** URLs accept only current exact IDs; the legacy quiet alias is only a saved-preference migration. */
export function parseThemeId(value:unknown):HubThemeId|null {
  return typeof value==='string'&&hubThemes.some(theme=>theme.id===value)?value as HubThemeId:null;
}
export function parseAppearance(raw?:string):HubAppearance {
  try {
    const value=JSON.parse(raw||'null');
    return {
      theme:value?.theme==='quiet'?'classic':parseThemeId(value?.theme)||defaultAppearance.theme,
      motion:typeof value?.motion==='boolean'?value.motion:defaultAppearance.motion,
    };
  } catch {return {...defaultAppearance};}
}
export function appearanceForRoute(saved:HubAppearance,urlTheme:HubThemeId|null):HubAppearance {
  return {...saved,theme:urlTheme||saved.theme};
}
export const hometownId = 'xilizhuang-koutou';
export const mapWelcome={
  route:'村镇全程',village:'西李庄村',town:'口头镇',lake:'口头水库',ride:'骑车赶集',
  sandbox:'全程三维沙盘',flight:'沿路飞览',kite:'纸鸢同行',
  pool:'村口台球',cards:'口头纸牌',ridge:'山径闯关',guardian:'石兽守关',
  indigo:'蓝印对花',echo:'山谷合奏',ferry:'枣舟过河',touhu:'灯下投壶',
} as const;
export type MapPlace = keyof typeof mapWelcome | null;
export function parseMapPlace(value:unknown):MapPlace {
  return typeof value==='string'&&Object.hasOwn(mapWelcome,value)?value as keyof typeof mapWelcome:null;
}

export function hometownPlace(moduleId:string|null|undefined,query:URLSearchParams):MapPlace {
  if(moduleId!==hometownId || query.getAll('app').length>1)return null;
  const places=query.getAll('map');
  return places.length===1 ? parseMapPlace(places[0]) : null;
}

export function buildHubUrl(moduleId:string|null,style:HubThemeId|null,search=''):string {
  const params=new URLSearchParams(search);
  if(!hometownPlace(moduleId,params))params.delete('map');
  params.delete('app');params.delete('style');
  if(style)params.set('style',style);
  if(moduleId)params.set('app',moduleId);
  const query=params.toString();return '/'+(query?'?'+query:'');
}
export const themeById=(id:HubThemeId)=>hubThemes.find(theme=>theme.id===id)||hubThemes[1];
export function themeVariables(theme:HubTheme):Record<string,string> {
  return {
    '--hub-bg':theme.colors.background,'--hub-surface':theme.colors.surface,
    '--hub-raised':theme.colors.raised,'--hub-text':theme.colors.text,
    '--hub-muted':theme.colors.muted,'--hub-accent':theme.colors.accent,
    '--hub-accent-text':theme.colors.accentText,'--hub-line':theme.colors.line,
    '--hub-bg-subtle':theme.colors.raised,'--hub-surface-strong':theme.colors.surfaceStrong,'--hub-surface-hover':theme.colors.surfaceHover,
    '--hub-accent-2':theme.colors.accent2,'--hub-accent-ink':theme.colors.accentText,'--hub-border':theme.colors.line,
    '--hub-border-strong':theme.colors.borderStrong,'--hub-specular':theme.colors.specular,'--hub-shadow-card':theme.colors.shadowCard,
    '--hub-shadow-float':theme.colors.shadowFloat,'--hub-scene-shade':theme.scene.shade,'--hub-motion-duration':theme.motion.durationSeconds+'s',
  };
}
export type HubArtwork={src:string;position?:string;label:string};
export const moduleArtwork:Record<string,HubArtwork> = {
  'xilizhuang-koutou':{src:'/assets/portfolio/hometown-day.webp',position:'50% 55%',label:'西李庄村门楼和蓝印花布'},
  'jlu-campus':{src:'/apps/jlu-campus/data/overview.svg',position:'50% 50%',label:'吉林大学前卫南区真实 OSM 几何地图'},
  'yourwar-battle-forge':{src:'/assets/hub/yourwar.webp',position:'50% 52%',label:'YourWar 战术沙盘场景'},
  'pocket-arcade-ten':{src:'/apps/pocket-arcade-ten/assets/star-sea.svg',position:'65% 50%',label:'星海三章月夜航船'},
  'wandeng-evening':{src:'/assets/wandeng-evening/scenes/evening-room.webp',position:'50% 54%',label:'晚灯中的陪伴场景'},
  'starfall-creature-isles':{src:'/apps/starfall-creature-isles/assets/world-map.webp',position:'50% 45%',label:'星屿大营救群岛地图'},
  'mistbound-letters':{src:'/apps/mistbound-letters/assets/harbor.webp',position:'50% 48%',label:'灯塔邮航港口场景'},
  'moonlit-immortal-chronicle':{src:'/assets/moonlit-immortal-chronicle/moonlit-mountains.webp',position:'50% 47%',label:'月下问仙录山水场景'},
  'yunque-sanguo':{src:'/assets/yunque-sanguo/art/optimized/citadel.webp',position:'50% 42%',label:'云阙三国城池场景'},
  'cloudrush-runner':{src:'/apps/cloudrush-runner/assets/v2/world-night.webp',position:'50% 50%',label:'逐风奇旅夜间世界'},
};
