import type {Invitation, designs} from '../../components/foil/contract';

type Designs = typeof designs;
export type Assignment = 'shelf' | 'trailer' | 'foil';
export type Book = {
  id: 'whale' | 'snow' | 'scale';
  title: string;
  design: Invitation['design'];
  note: string;
  excerpts: [string, string, string];
  captions: [string, string];
};

// Curated lines are checked against the published manuscript and chapter in tests.
export const books: Book[] = [
  {
    id:'whale', title:'九楼的鲸', design:'pine',
    note:'九楼的窗户里游进了一头鲸。请你坐到窗边，和我们一起听潮。',
    excerpts:[
      '我数了数，屋里三个人，玻璃里两个人。',
      '开盘前，售楼处贴出四个字，推窗见海。',
      '二号楼开着灯，夜色里能听见浪打礁石的声音。',
    ],
    captions:['那片灰蓝色的东西，扇动了一下。','谁给鲸开了门？'],
  },
  {
    id:'snow', title:'十七秒的雪', design:'orbit',
    note:'请带一段你记得的下雪声来。今晚，我们把这场雪留给月球。',
    excerpts:[
      '我在月球上卖了四年雪，第一次遇见退货，理由是里头少了半辆公共汽车。',
      '“门口的公共汽车？早改道了。现在走海里。”',
      '他每走一步，我这里的凳子就颤一下。',
    ],
    captions:['十七秒的雪，少了半辆车。','隔着三十八万公里，能把它找回来吗？'],
  },
  {
    id:'scale', title:'木头秤', design:'bloom',
    note:'赶集的人都带了一杆秤来。你也带张老相片吧，我们一起认认照片里的人。',
    excerpts:[
      '三杆秤。三个长尾巴带钩的千。',
      '墙上簌簌落灰，露出来一个鸡蛋大的洞。',
      '她妈一手端着蒜臼子，一手拿着一枚小圆镜，正对准了秤杆把上头的光引到眼跟前。',
    ],
    captions:['最后一杆秤，刻着带钩的千。','怎么来了三杆？'],
  },
];

export function bookInvitation(book:Book) {
  return {title:book.title+'·首发', note:book.note, guest:'致读者朋友', design:book.design};
}

// Only fixed public editions may populate the initial draft. A name or address is never read from a URL.
export function invitationPreset(search:string, styles:Designs):Partial<Invitation> {
  const params = new URLSearchParams(search);
  const one = (key:string) => {
    const values = params.getAll(key);
    return values.length === 1 ? values[0] : null;
  };
  const id = one('book'), pattern = one('design');
  const book = books.find(item => item.id === id);
  const design = styles.find(item => item.id === pattern);
  return {...(book && bookInvitation(book)), ...(design && {design:design.id})};
}

export const shots = [
  {label:'开场', direction:'先交代地点，缓慢推近'},
  {label:'特写', direction:'把观众的注意力引到一个反常细节'},
  {label:'片尾', direction:'拉回远处，停在还没回答的问题上'},
] as const;
export const chapters = ['第一章','第二章','第三章'];

export type Choices = Record<Assignment,number>;
export function defaults(book:Book, patterns:Designs):Choices {
  return {shelf:0, trailer:0, foil:patterns.findIndex(pattern => pattern.id === book.design)};
}

export function launchPlan(book:Book, choice:Choices, patterns:Designs) {
  const title = '《'+book.title+'》';
  const excerpt = book.excerpts[choice.shelf], chapter = chapters[choice.shelf];
  const captions = [excerpt, ...book.captions];
  const shot = shots[choice.trailer], caption = captions[choice.trailer];
  const design = patterns[choice.foil];
  const query = '?book='+book.id+'&chapter='+(choice.shelf+1);
  const read = '在手机上从链接打开'+chapter+'，能在正文里找到这句原文。调大字号，确认换页后还能接着读。';
  const play = '静音播放能看懂悬念，停在片尾能读清书名。把导出文件在另一个窗口完整播放一遍。';
  const test = '关掉网络，打开下载的请柬。能翻面、读完寄语，并把正确的北京时间加入日历。';
  return {
    book, choice, chapter, design, shot, captions,
    shelf:{
      href:'/apps/novel-studio/shelf.html'+query, button:'打开短篇书架',
      caption:excerpt, check:read,
      prompt:[
        '请用我提供的'+title+'书稿和插图，给独立书店做一个可直接分享的试读页。',
        '从'+chapter+'选出「'+excerpt+'」做引子。书名、章节和可点的入口同时可见。点一下就读到原章，正文保留原有段落，手机单手能翻页。不要添加书稿中没有的情节。',
        '用真实章节生成地址，检查错章、空地址与放大的中文字体。'+read,
      ].join('\n\n'),
    },
    trailer:{
      href:'/apps/novel-studio/trailer.html'+query, button:'打开预告片剪辑台',
      caption, check:play,
      prompt:[
        '为独立书店的'+title+'做一版手机预告片。素材用我提供的书稿与有使用权的插图。',
        '第一镜用'+chapter+'的原句。列出三个镜头，写清每镜起止时间、运镜和字幕。顺序为「'+captions.join('」「')+'」。\n重点打磨'+shot.label+'，'+shot.direction+'。让「'+caption+'」落在画面中有留白的地方，字幕不挡主体，结局留给读者。',
        '生成可预览、能导出的浏览器作品。'+play,
      ].join('\n\n'),
    },
    foil:{
      href:'/studio/foil?book='+book.id+'&design='+design.id, button:'编辑流金请柬',
      caption:book.note, check:test,
      prompt:[
        '给一家独立书店做'+title+'首发活动的'+design.label+'烫金请柬。时间、地点由主办方填写。',
        '正面排书名和活动信息，背面写「'+book.note+'」。把纸纹与金属刻线分层，拖动让光泽跟手，轻触翻面，系统减弱动态时保持安静。',
        '生成一份独立 HTML 和一张高清 PNG，名单和寄语始终在本机。'+test,
      ].join('\n\n'),
    },
  };
}

export type Plan = ReturnType<typeof launchPlan>;
