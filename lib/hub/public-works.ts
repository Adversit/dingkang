type PublicWork = {
  name:string;
  href:`/${string}`;
  symbol:'shelf'|'foil'|'trailer'|'aperture';
};

const shelf={name:'短篇书架',href:'/apps/novel-studio/shelf.html',symbol:'shelf'} as const;

// These are public destinations. No query or fragment comes from the current page.
export const publicWorks:readonly PublicWork[]=[
  shelf,
  {name:'流金请柬',href:'/studio/foil',symbol:'foil'},
  {name:'小说预告片',href:'/apps/novel-studio/trailer.html',symbol:'trailer'},
  {name:'镜头展台',href:'/studio/aperture',symbol:'aperture'},
];

// Editorial selections from the actual first chapters, checked against the reading room.
const selections=[
  {id:'whale',name:'九楼的鲸',lines:['确实有个女孩子来前台，','问我养鲸要办什么手续。','我说了句“让它带上','户口本自己来”。']},
  {id:'snow',name:'十七秒的雪',lines:['我在月球上卖了四年雪，','第一次遇见退货，','理由是里头少了','半辆公共汽车。']},
  {id:'scale',name:'木头秤',lines:['麦穗花三百块，','在口头集上找她姥爷','做的最后一杆秤。']},
] as const;

export const sampleBooks=selections.map(book=>({...book,quote:book.lines.join(''),href:shelf.href+'?book='+book.id}));
export type SampleBook=(typeof sampleBooks)[number];

/** An exact public title takes precedence over fuzzy actions such as “鲸” or “请柬”. */
export function findPublication(input:string) {
  const query=input.replace(/\s/g,'');
  if (!query) return;
  const name=query.replace(/^(?:我想)?(?:打开|试读|阅读|看看|读读|看|读|翻开)/,'').replace(/^《(.+)》$/,'$1');
  const volume=sampleBooks.find(book=>book.name===name);
  if (volume) return {label:'读《'+volume.name+'》',href:volume.href};
  const reading=/^(?:我想)?(?:阅读|看看|读读|看|读)(?:一本|一篇)?(?:书|小说|短篇|短篇小说)$/.test(query);
  const work=reading||name==='书架'||name==='短篇小说'?shelf:publicWorks.find(item=>item.name===name);
  if (work) return {label:'打开'+work.name,href:work.href};
}
