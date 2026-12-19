// These four neighbours and their dialogue are fictional. The notes below
// describe the county, town or village at the scale of each public record.
export const encounters = {
  village: {
    bit: 1, name: '兰姨', title: '两盏焦枣茶', action: '倒焦枣茶',
    greeting: '刚泡的焦枣茶。帮姨倒两盏，咱俩坐下歇会儿。',
    farewell: '你端这盏。闻见没？枣烤过，泡出来有股甜香。',
    locale: '行唐县 · 口头镇',
    fact: '行唐人有烤枣泡水的习惯。口头镇枣园的红枣，经过挑选和加工，也能做成焦枣茶。兰姨的小院是故事里的歇脚处。',
    sources: [
      {label: '石家庄市林业局', url: 'https://lyj.sjz.gov.cn/columns/4b6f0539-87bd-451f-9447-91bf64435edd/202211/01/316dd593-df07-49e8-b9fb-7af6b513fffd.html'},
      {label: '河北日报走访合作社', url: 'https://hebfb.hebccw.cn/system/2026/07/20/102205571.shtml'},
    ],
  },
  orchard: {
    bit: 2, name: '顺叔', title: '枣木擀面杖', action: '磨亮枣木杖',
    greeting: '这根擀面杖还差最后一遍。来，顺着木纹磨一磨。',
    farewell: '摸摸，顺溜了吧？今晚包饺子，头一碗给你。',
    locale: '河北 · 行唐县',
    fact: '行唐枣木制品制作技艺列入石家庄市非遗名录。枣木能做茶具，也能做包饺子用的擀面杖、馅尺。顺叔带来的是半成品。',
    sources: [
      {label: '石家庄市非遗名录', url: 'https://wglj.sjz.gov.cn/atm/7/20231229170036808.pdf#page=4'},
      {label: '新华社探访枣木工坊', url: 'https://zhb.hebccw.cn/system/2021/06/10/100690870.shtml'},
      {label: '枣木厨具资料', url: 'https://www.agricoop.cn/mobile/sell/show.php?itemid=451'},
    ],
  },
  market: {
    bit: 4, name: '小满', title: '一斤红薯', action: '给红薯过秤',
    greeting: '咱秦台村比过薯王。帮我给这位大姐称一斤。',
    farewell: '一斤整！等红薯烤出蜜，热乎的那块留给你。',
    locale: '口头镇 · 秦台村',
    fact: '2025 年，口头镇秦台村办过行唐县首届薯王争霸赛。现场给红薯称重、看外形，还尝了蒸的和烤的。小满在口头集摆的是自家摊。',
    sources: [
      {label: '长城网 · 冀云', url: 'https://economy.hebccw.cn/system/2025/11/25/102126678.shtml'},
      {label: '石家庄新闻网赛事报道', url: 'https://sjz.hebccw.cn/system/2025/11/27/102127752.shtml'},
    ],
  },
  lake: {
    bit: 8, name: '阿青', title: '落日湾', action: '拼回落日湾',
    greeting: '上回在九口子乡画了落日湾。瞧，有两页装倒了。',
    farewell: '看，晚霞又落进湖里了。带回去给朋友看看。',
    locale: '九口子乡 · 东寺渔村',
    fact: '口头水库也叫孔雀湖。依湖而建的东寺渔村在九口子乡周家庄村南，景区有一处落日湾。阿青在这儿整理的是上次出游的画稿。',
    sources: [
      {label: '行唐县政府 · 风景名胜', url: 'https://www.xingtang.gov.cn/columns/51d34441-b679-4297-bda7-f7685038cd67/202004/23/627cf9e0-3849-4e69-a985-5ba24b5d5bd3.html'},
      {label: '石家庄市景区名录', url: 'https://wglj.sjz.gov.cn/columns/78ae016a-9b7c-4e84-9855-358e950c4b6b/201909/29/e180a7a4-1769-4748-b305-ad6cea23d762.html'},
    ],
  },
};

// Measure from the start of the press, so extra animation frames cannot add tea.
export const pourDuration = 1050;
export function pourTea(start, index, milliseconds, released = false) {
  const cups = [...start];
  const amount = Math.max(released ? 0.5 : 0, milliseconds / pourDuration);
  cups[index] = Math.min(1, cups[index] + amount);
  return { cups, done: cups[0] === 1 && cups[1] === 1 };
}

export const woodSections = 5;
export function polish(mask, from, to = from) {
  for (let i = Math.min(from, to); i <= Math.max(from, to); i++) mask |= 1 << i;
  return { mask, done: mask === (1 << woodSections) - 1 };
}

export const weights = [180, 270, 320, 230];
export const oneJin = 500;
export function weigh(mask, index) {
  mask ^= 1 << index;
  const grams = weights.reduce((sum, weight, i) => sum + ((mask & (1 << i)) ? weight : 0), 0);
  return { mask, grams, done: grams === oneJin };
}

export const landscapePages = 4;
export const upsideDown = 0b0110;
export function turnPage(mask, index) {
  mask ^= 1 << index;
  return { mask, done: mask === 0 };
}
