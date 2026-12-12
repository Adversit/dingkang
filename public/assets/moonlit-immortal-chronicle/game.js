(() => {
const KEY='moonlit-immortal-chronicle-v1';
const realms=['炼气','筑基','金丹','元婴','化神','洞虚','合道','飞升'];
const thresholds=[100,180,300,470,700,1000,1400,1900];
const defaultState=()=>({name:'无名',origin:null,realm:0,layer:1,xp:0,stone:80,herb:3,pill:1,energy:5,maxEnergy:5,heart:48,karma:0,life:120,year:1,season:0,sect:null,flags:[],seen:[],event:'intro',result:null,log:[],test:false,chapter:1,ending:null,talent:null,talentDraft:[],disciples:[],candidate:null,debts:[],world:[],worldYear:0,method:'calm',garden:0});
let s=readStoredState()||defaultState();
let tab='story', toastTimer;
let cloudBusy=false,cloudLoading=false,cloudDirty=false,cloudConflict=null,localIssue=false,cloudStatus='正在连接云端…';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// HubStorage owns account/module isolation; this key retains the original save format.
const cacheKey=()=>KEY;
function readCache(key){try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}}
function usable(value){return value&&Number.isInteger(value.realm)&&value.realm>=0&&value.realm<8&&Array.isArray(value.flags)&&Array.isArray(value.seen)&&Array.isArray(value.log)}
function readStoredState(){
  const stored=readCache(KEY),guest=readCache(KEY+':guest');
  const value=usable(stored)?stored:usable(stored?.save)?stored.save:usable(guest?.save)?guest.save:null;
  if(!value)return null;
  const state={...defaultState(),...value};
  for(const key of ['flags','seen','log','disciples','debts','world','talentDraft'])if(!Array.isArray(state[key]))state[key]=[];
  if(state.origin&&!state.talent)state.talent=({'山野散修':'sword','医家遗孤':'dan','旧朝书生':'fate'})[state.origin]||'fate';
  return state;
}
const $=id=>document.getElementById(id), has=f=>s.flags.includes(f), flag=f=>{if(!has(f))s.flags.push(f)}, free=()=>s.test;
const fmt=n=>free()?'∞':Math.max(0,Math.floor(n)).toLocaleString('zh-CN');
const cost=(k,n)=>{if(free())return true;if(s[k]<n)return false;s[k]-=n;return true};
const gain=(k,n)=>{if(!free()||!['stone','herb','pill','energy'].includes(k))s[k]=Math.max(0,s[k]+n)};
const date=()=>`太初历 ${s.year} 年 · ${['春','夏','秋','冬'][s.season]}`;
const log=t=>{s.log.unshift({date:date(),text:t});s.log=s.log.slice(0,40)};
const talents={sword:{name:'天生剑骨',rank:'紫',desc:'执剑时修炼更快，守护之举更有力量；炼丹较难。'},dan:{name:'丹心通明',rank:'紫',desc:'炼丹省一株灵草，丹药格外有效；直面天劫稍弱。'},fate:{name:'气运之子',rank:'金',desc:'更易撞见未了旧缘，奇遇所得更多；旧债也更易找上门。'},void:{name:'五行废灵根',rank:'蓝',desc:'前期吐纳缓慢；金丹后悟出五行归一，修行大增。'},lonely:{name:'天煞孤星',rank:'紫',desc:'破境更强，但弟子游历时更容易遇险。'},mercy:{name:'济世仁心',rank:'绿',desc:'救人时获额外道心，弟子更忠诚；杀孽带来更重心魔。'}};
const talent=t=>s.talent===t;
const news=['北境剑宗与丹谷停战，边城重开了三处山门。','古修洞府现于海上，散修纷纷向东而去。','天骄榜易主，年轻的木灵根修士一夜成名。','灵潮转向南域，药价上涨，商队开始穿越雾岭。','一位老祖渡劫失败，留下无人认领的剑谱。'];
const METHODS={calm:{name:'守一吐纳',energy:1,scale:1,heart:0,desc:'1 神识，标准修为；稳妥修炼一季。'},focus:{name:'凝神冲关',energy:2,scale:1.8,heart:0,desc:'2 神识，1.8 倍修为；以更多神识换取时间。'},reflect:{name:'观心悟道',energy:1,scale:.65,heart:3,desc:'1 神识，0.65 倍修为，道心 +3；道心越稳，渡劫越从容。'}};
const method=()=>METHODS[s.method]||METHODS.calm;
function cultivateGarden(){const level=s.garden||0;if(level>=3){toast('灵田已满级');return}const stone=80*(level+1),herb=3*(level+1);if(!free()&&(s.stone<stone||s.herb<herb)){toast('营建所需灵石或灵草不足');return}cost('stone',stone);cost('herb',herb);s.garden=level+1;log(`灵田升至 ${s.garden} 级，每逢新春收获 ${s.garden*2} 株灵草。`);commit();toast('灵田已扩建，静待来年新春')}
function yearly(){if(s.worldYear!==s.year){s.worldYear=s.year;if(s.garden){gain('herb',s.garden*2);log(`洞府灵田迎来新春，收获 ${s.garden*2} 株灵草。`)}const item=news[Math.floor((s.year-2)/2)%news.length];if(item){s.world.unshift({year:s.year,text:item});s.world=s.world.slice(0,8)}}for(const d of s.disciples){if(d.status!=='在门中')continue;d.age++;if(d.task==='闭关'){d.xp+=talent('void')&&s.realm>=2?3:2;d.bond=Math.max(0,d.bond-1)}else if(d.task==='游历'){d.xp+=3;const hazard=(talent('lonely')?23:10)+(d.personality==='莽撞'?12:0)-(d.personality==='谨慎'?8:0);if(Math.random()*100<hazard){d.bond=Math.max(0,d.bond-9);s.debts.push({id:'disciple',due:s.year+1,name:d.name});log(`${esc(d.name)}游历受困，来信求援。`)}else if(Math.random()<.3){gain('herb',2);log(`${esc(d.name)}从远山寄回两株灵草。`)}}else{d.xp++;d.bond=Math.min(100,d.bond+2)}if(d.xp>=10+d.realm*9&&d.realm<Math.min(s.realm+1,5)){d.xp=0;d.realm++;log(`${esc(d.name)}自行破境，踏入${realms[d.realm]}。`)}if(d.bond<=10&&d.task==='闭关'){d.status='离宗';log(`${esc(d.name)}不告而别，师徒缘分暂断。`)}}}
const advance=(n=1)=>{for(let i=0;i<n;i++){s.season=(s.season+1)%4;if(s.season===0){s.year++;s.life=Math.max(0,s.life-1);yearly()}}if(s.life===0){s.life=40;s.heart=Math.max(10,s.heart-8);log('寿元将尽，残镜替你续上一线生机，代价是道心蒙尘。')}};
const persistLocal=()=>{try{localStorage.setItem(cacheKey(),JSON.stringify(s));localIssue=false}catch{localIssue=true}};
const save=()=>{s.savedAt=Date.now();cloudDirty=true;persistLocal()};
const toast=t=>{const el=$('toast');el.textContent=t;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2500)};
const addXp=n=>{s.xp=Math.min(thresholds[s.realm],s.xp+n);if(s.xp>=thresholds[s.realm])toast('修为圆满，可至洞府尝试破境')};
const power=()=>s.realm*22+s.layer*8+Math.floor(s.heart/5)+(s.sect==='剑宗'?10:0)+(has('sword')?12:0)+(talent('sword')?14:0);
const schedule=(id,years=3,name)=>s.debts.push({id,due:s.year+years,name});
const events=[
 {id:'fox',min:0,title:'雪夜狐灯',place:'北麓 · 雪松林',text:'雪路尽头，一盏青灯在白狐口中晃动。它停下回望你，灯芯里竟映出一座正在燃烧的村庄。是追过去，还是收起疑心？',choices:[
  ['跟随白狐','需要一分信任；可能遇见狐族秘约',()=>{flag('fox');gain('heart',8);gain('herb',3);addXp(34);return '白狐领你绕过猎人的陷阱。破庙中一位狐族长者送你三株凝露草，并嘱托你记住那场火。'}],
  ['夺下青灯','收获灵石，道心可能受损',()=>{gain('stone',90);gain('heart',-10);gain('karma',14);addXp(18);return '青灯化作一袋灵石，白狐的脚印却在雪里戛然而止。镜面一瞬暗了下去。'}],
  ['循火光救人','消耗 1 神识；因果牵连',()=>{if(!cost('energy',1))return null;flag('village');schedule('savedChild',4);gain('heart',11+(talent('mercy')?5:0));gain('karma',5);gain('stone',30);addXp(40);return '你赶到村庄，火还未起。整夜巡守后，你从一个孩子手里收到半枚旧铜钱。镜中，火光悄然熄灭。'}]]},
 {id:'ferryman',min:0,title:'渡口无舟',place:'寒水 · 忘川渡',text:'摆渡人只载有缘人。岸边的老人递给你一封没有署名的信，求你带往对岸。信封上有新鲜的血迹。',choices:[
  ['替老人送信','牵出一段旧案',()=>{flag('letter');gain('heart',6);gain('stone',45);addXp(32);return '对岸收信者是一位盲眼剑客。她听完信里的名字，沉默良久，送你一枚刻着「还」字的铜符。'}],
  ['拆信查看','窥得真相，染上因果',()=>{flag('secret');schedule('ferrymanDebt',3);gain('karma',10);gain('herb',5);addXp(45);return '信里只有一句话：当年沉船的人，没有一个真正死去。夹层中藏着一张古药方。'}],
  ['独自踏水而行','检验自身道心',()=>{if(s.heart>=55){gain('heart',5);addXp(70);return '你踏过水面，身后每一步都泛起明月。摆渡人笑道：「你的道，已经有形。」'}gain('energy',-1);addXp(20);return '江心幻境困住你半日。你最终靠岸，也记下了急于求成的代价。'}]]},
 {id:'market',min:0,title:'夜市赌石',place:'千灯城 · 鬼市',text:'一块布满裂纹的原石，标价八十灵石。摊主说它是废石，镜子却在袖中发烫。',choices:[
  ['买下原石','消耗 80 灵石，开启镜中线索',()=>{if(!cost('stone',80))return null;flag('mirror');gain('pill',1);addXp(40);return '石壳碎裂，一枚月白镜片飞入照夜残镜。你看见万年前，有人亲手封住了天门。'}],
  ['替摊主鉴石','稳妥赚取灵石',()=>{gain('stone',55);gain('heart',3);addXp(25);return '你逐块指出灵脉纹路。摊主收起那块怪石，留下灵石与你结一份善缘。'}],
  ['趁乱取走','收获颇丰，因果加深',()=>{gain('stone',120);gain('karma',18);gain('heart',-8);addXp(30);return '你卷走灵石与原石。镜片却只照出你仓促离去的背影。'}]]},
 {id:'sword',min:0,title:'崖边旧剑',place:'青崖 · 万剑冢',text:'一柄生锈的剑插在无名碑前。山雨落下时，你听见剑中有人轻声问：「你持剑，是为谁？」',choices:[
  ['为众生执剑','道心越明，剑意越盛',()=>{flag('sword');gain('heart',9);addXp(38);return '铁锈剥落，剑身显出一道细月。你不知它从何处来，却知道它愿随你走。'}],
  ['为自己执剑','直取修为，守住本心',()=>{flag('sword');addXp(65);gain('heart',2);return '旧剑铮然出鞘。碑下留着一句话：「先活成自己，再谈天下。」'}],
  ['不执此剑','拾得灵草，避开旧因果',()=>{gain('herb',4);gain('karma',-4);addXp(20);return '你把剑留在雨中，清理了碑前荒草。风停之后，碑上多了一个你从未见过的姓。'}]]},
 {id:'rain',min:1,title:'雨中求丹',place:'雾隐山 · 药庐',text:'雨夜里，一名重伤散修在药庐门口昏倒。他怀中有一张上古丹方，也有一封追杀令。',choices:[
  ['交出一枚丹药','消耗丹药，结下善缘',()=>{if(!cost('pill',1))return null;flag('healer');schedule('healerReturn',3);gain('heart',12+(talent('mercy')?5:0));gain('karma',-5);addXp(65);return '他伤势平复，留下丹方：「救人之恩，来日以命还。」窗外追兵的脚步声也逐渐远去。'}],
  ['取走丹方离去','获得灵草与修为',()=>{gain('herb',7);addXp(85);gain('heart',-10);gain('karma',16);return '你读懂了丹方，却不再敢回望雨里的药庐。照夜残镜上有一道细微裂痕。'}],
  ['设法引开追兵','消耗神识，考验实力',()=>{if(!cost('energy',2))return null;const win=power()>=55;if(win){flag('healer');schedule('healerReturn',3);gain('stone',100);gain('heart',8);addXp(80);return '你以幻术引敌至空谷。破晓时，散修已在药庐煮好一壶新茶。'}gain('heart',4);addXp(30);return '你险些暴露，最终借山雨脱身。人救下了，随身灵气却耗去大半。'}]]},
 {id:'tree',min:1,title:'千年灵树',place:'栖霞谷 · 古木',text:'灵树三千年才结一果。树下守果的少女说：灵果可以换寿元，树根里的水却能救活整片山谷。',choices:[
  ['取灵果延寿','寿元 +18，因果 +8',()=>{gain('life',18);gain('karma',8);addXp(45);return '灵果甘甜。你回头时，山谷比来时更静了。'}],
  ['引灵泉救山谷','道心 +12，灵草 +6',()=>{flag('valley');gain('heart',12);gain('herb',6);addXp(70);return '你划开树根旁的岩缝。泉声逐渐漫过枯叶，少女向你行了一礼。'}],
  ['与守树人论道','修为 +100',()=>{addXp(100);gain('heart',4);return '你们论道三日。分别时她说：「长生若只剩下活着，也不过是另一种枯萎。」'}]]},
 {id:'mirror',min:2,title:'镜中故人',place:'照夜镜 · 内景',text:'镜片终于拼出一张模糊的脸。那人说自己是上一位执镜人，曾为了登天门，舍弃身后整座城。',choices:[
  ['质问他的抉择','揭开天门旧事',()=>{flag('truth');gain('heart',8);addXp(110);return '他没有辩解，只给你看封门那一夜：门外不是仙界，而是一场要吞没众生的潮汐。'}],
  ['承接他的力量','快速修炼，因果加深',()=>{flag('inherit');addXp(190);gain('karma',17);return '庞大的灵力涌入经脉。你听见遥远的海潮，以及无数人未说完的名字。'}],
  ['打碎幻象','斩断旧缘，净化因果',()=>{gain('karma',-15);gain('heart',6);addXp(75);return '镜中人散成月光。你决定自己的路不该由一个幽影来写。'}]]},
 {id:'beast',min:2,title:'山海异兽',place:'落星原 · 夜猎',text:'一只受伤的苍角鹿挡在峡口，身后是幼崽。追猎者悬出二百灵石，邀你合围。',choices:[
  ['护送异兽离开','道心 +10，灵草 +8',()=>{flag('deer');schedule('deerReturn',5);gain('heart',10);gain('herb',8);addXp(95);return '苍角鹿以额角轻触你的掌心。此后你每次穿过落星原，草木都会为你让路。'}],
  ['接受追猎委托','灵石 +200，因果 +15',()=>{gain('stone',200);gain('karma',15);addXp(80);return '委托完成，灵石落袋。幼崽最后的鸣声，久久留在你耳边。'}],
  ['劝退追猎者','实力足够则两全',()=>{if(power()>=90){gain('stone',80);gain('heart',7);addXp(115);return '你只出一剑，便让追猎者收起弓。异兽也安然退回群山。'}gain('energy',-2);addXp(35);return '你没能说服他们，却趁乱放走了幼崽。'}]]},
 {id:'star',min:3,title:'坠星之夜',place:'天外 · 星陨台',text:'陨星坠下，山河一瞬如昼。镜中浮现三条路：登天、守人间，或找到第三种答案。',choices:[
  ['循星光登天','修为 +240，因果 +12',()=>{flag('ascend');addXp(240);gain('karma',12);return '你捧起天火，星轨为你让开了一寸位置。高处的风，冷得像另一个世界。'}],
  ['以星火护山河','道心 +14，修为 +150',()=>{flag('guard');gain('heart',14);addXp(150);return '星火散入千家灯盏。你失去了一次捷径，却第一次觉得脚下的土地如此真实。'}],
  ['让残镜映出第三路','需要镜中真相或两段善缘',()=>{if(!(has('truth')||(has('fox')&&has('valley')))){toast('还需揭开镜中真相，或结下两段善缘');return null}flag('third');gain('heart',10);gain('karma',-10);addXp(180);return '残镜没有照出天门，也没有照出退路。镜面里浮现一个个仍在生活的人，你忽然明白，路可以由后来者一起开。'}]]},
 {id:'savedChild',min:0,title:'旧铜钱的另一半',place:'故人 · 春雨镇',text:'几年前获救的孩子如今拜入仙门。她带着另一半铜钱找到你，问能否跟你修行；她也可以代全村偿还那晚的人情。',choices:[
  ['收她为徒','筑基后可收徒；另结师徒因缘',()=>{if(s.realm<1){toast('筑基之后方可正式收徒');return null}if(s.disciples.filter(d=>d.status==='在门中').length>=3){toast('门下至多收三位弟子');return null}addDisciple({name:'林青竹',personality:'重情',root:'木火双灵根',gift:'丹心通明'});gain('heart',8);return '你接过那半枚铜钱。昔日被救的孩子如今在你门前行了拜师礼。'}],
  ['请她守护故乡','道心与灵草',()=>{gain('heart',9);gain('herb',7);return '她留在春雨镇，成为当地医修。离别时送来一包灵草，与你约定山水有相逢。'}],
  ['索取旧日恩情','灵石较多，因果加重',()=>{gain('stone',180);gain('karma',14);return '铜钱换成了灵石。你们的缘分，到此便算清了。'}]]},
 {id:'ferrymanDebt',min:0,title:'渡口来客',place:'旧债 · 忘川渡',text:'当年被你拆开的血书终于有了主人。盲眼剑客在渡口等候，她知道你读过那句沉船之谜。',choices:[
  ['坦承窥信，合查旧案','神识 -1，因果减轻',()=>{if(!cost('energy',1))return null;gain('karma',-8);gain('heart',7);addXp(80);return '你交还夹层药方，与她沿着沉船的水纹找到一条通往旧城的路。'}],
  ['用灵石买断旧债','灵石 -100，因果减轻',()=>{if(!cost('stone',100))return null;gain('karma',-5);return '剑客收起灵石，转身渡河。她没有原谅你，只是决定到此为止。'}],
  ['以剑论是非','实力不足会伤道心',()=>{if(power()>=70){addXp(100);gain('karma',6);return '你险胜一招。她抛下一句「来年再会」，渡口风声更冷了。'}gain('heart',-8);gain('karma',8);return '你敌不过她。残镜替你挡下剑锋，旧债又沉了一层。'}]]},
 {id:'healerReturn',min:1,title:'雨夜故人还愿',place:'故人 · 山外药庐',text:'曾获你搭救的散修已成为丹师。他带来一枚灵丹，愿为你守一次劫，也愿把救人的丹方教给你的弟子。',choices:[
  ['收下护劫丹','丹药 +2，因果减轻',()=>{gain('pill',2);gain('karma',-5);return '他把丹瓶放在你掌中：「当年那场雨，我一直记得。」'}],
  ['请他教导弟子','弟子修为与忠诚提升',()=>{if(!s.disciples.some(d=>d.status==='在门中')){toast('门下尚无弟子');return null}for(const d of s.disciples.filter(d=>d.status==='在门中')){d.xp+=6;d.bond=Math.min(100,d.bond+12)}gain('heart',5);return '药庐一开，门下弟子围炉听讲。昔日善举成为新的传承。'}],
  ['邀他共研丹道','灵草 +8，修为提升',()=>{gain('herb',8);addXp(75);return '二人燃灯谈丹至天明，旧友与新方，都留在这一夜。'}]]},
 {id:'deerReturn',min:2,title:'苍角鹿的回礼',place:'故缘 · 落星原',text:'多年后，曾被你护送的苍角鹿带着幼崽归来。它在灵脉旁停下，等待你的决定。',choices:[
  ['守护灵脉','道心提升，开启后续善缘',()=>{gain('heart',12);flag('valley');addXp(100);return '你与鹿群一同守护灵脉。晨光里，草木在身后层层生长。'}],
  ['采灵脉中的草药','灵草 +12',()=>{gain('herb',12);addXp(65);return '你只采成熟之株，把根留给鹿群。它们静静看你离开。'}],
  ['以灵脉换取修为','修为增加，因果加重',()=>{addXp(180);gain('karma',15);return '灵脉枯去一角，鹿群转身入雾。你的修为确实涨了，镜中却少了一道影子。'}]]},
 {id:'disciple',min:1,title:'弟子求援',place:'师门 · 千里传音',text:'弟子游历途中陷入险境，一只纸鹤带着急促的求救信落在你掌中。',choices:[
  ['亲赴险地救援','消耗 2 神识，重结师徒之心',()=>{if(!cost('energy',2))return null;const d=s.disciples.find(x=>x.name===s.activeDebt?.name);if(d)d.bond=Math.min(100,d.bond+24);gain('heart',5);addXp(65);return `你循纸鹤而去，救回${d?.name||'弟子'}。山路很远，这一程却让师徒更近。`}],
  ['遣人送丹相助','消耗 1 丹药，弟子安然返门',()=>{if(!cost('pill',1))return null;const d=s.disciples.find(x=>x.name===s.activeDebt?.name);if(d)d.bond=Math.min(100,d.bond+8);return '你托人送去丹药，三日后弟子平安返回，虽有感谢，也有一分失落。'}],
  ['任其自行磨砺','不耗资源，忠诚下降',()=>{const d=s.disciples.find(x=>x.name===s.activeDebt?.name);if(d)d.bond=Math.max(0,d.bond-22);addXp(30);return '弟子最终脱险，信却再没有寄来。师徒之间多出一段沉默。'}]]}
];
const eventById=id=>events.find(e=>e.id===id);
function openingChoice(i){if(cloudLoading)return;s.origin=['山野散修','医家遗孤','旧朝书生'][i];s.name=['望舒','听澜','归云'][i];if(i===0){gain('heart',6);gain('herb',2)}if(i===1){gain('pill',1);gain('heart',4)}if(i===2){gain('stone',60);addXp(12)}const pool=Object.keys(talents).sort(()=>Math.random()-.5);s.talentDraft=pool.slice(0,3);s.event='talent';s.result=null;log(`拾得照夜残镜，命格「${s.origin}」。`);commit()}
function chooseTalent(i){if(cloudLoading)return;if(s.event!=='talent'||!s.talentDraft[i])return;s.talent=s.talentDraft[i];s.talentDraft=[];s.event=null;s.result={title:'命格落定',text:`你选定「${talents[s.talent].name}」。${talents[s.talent].desc}残镜照出第一条山路，从此每一次取舍都属于你。`,reward:'天赋将随修炼、奇遇与师徒经历发挥作用'};log(`先天气运「${talents[s.talent].name}」觉醒。`);commit()}
function addDisciple(info){s.disciples.push({name:info.name,personality:info.personality,root:info.root,gift:info.gift,age:13+Math.floor(Math.random()*6),realm:0,xp:0,bond:talent('mercy')?82:65,task:'随师修行',status:'在门中'});log(`收${info.name}为徒，师徒之缘自此开始。`)}
const candidates=[{name:'沈知微',personality:'谨慎',root:'水木双灵根',gift:'明心守一'},{name:'叶照影',personality:'莽撞',root:'雷灵根',gift:'雷骨'},{name:'顾云岫',personality:'重情',root:'金灵根',gift:'大器晚成'},{name:'许星萝',personality:'沉稳',root:'火灵根',gift:'丹心通明'}];
function recruit(){if(!s.origin||s.realm<1){toast('筑基后方可开门收徒');return}if(s.disciples.filter(d=>d.status==='在门中').length>=3){toast('门下至多收三位弟子');return}if(!s.candidate){s.candidate={...candidates[(s.year+s.disciples.length)%candidates.length]};commit();return}if(!cost('stone',50)){toast('收徒需备 50 灵石作为拜师礼');return}addDisciple(s.candidate);s.candidate=null;advance();commit()}
function declineCandidate(){if(!s.candidate)return;s.candidate=null;advance(2);commit()}
function trainDisciple(index,task){const d=s.disciples[index];if(!d||d.status!=='在门中'||!['随师修行','闭关','游历'].includes(task))return;if(task==='游历'&&s.realm<2){toast('金丹后才能放弟子独自游历');return}d.task=task;d.bond=Math.min(100,d.bond+2);log(`安排${esc(d.name)}${task}。`);commit()}
function giftDisciple(index){const d=s.disciples[index];if(!d||d.status!=='在门中')return;if(!cost('pill',1)){toast('赠丹需要一枚丹药');return}d.bond=Math.min(100,d.bond+12);d.xp+=3;log(`赐丹于${esc(d.name)}，师徒情谊更深。`);commit()}
function explore(){if(cloudLoading||!s.talent){toast('请先完成存档加载与命格选择');return}if(s.event){tab='story';render();toast('眼前的奇遇尚未作出选择');return}if(!cost('energy',1)){toast('神识不足，先去洞府调息');return}advance();let due=s.debts.filter(d=>d.due<=s.year&&eventById(d.id)?.min<=s.realm);let selected=due.length&&(talent('fate')||Math.random()<.6)?due[Math.floor(Math.random()*due.length)]:null;if(selected){s.activeDebt=selected;s.debts.splice(s.debts.indexOf(selected),1)}let pool=events.filter(e=>e.min<=s.realm&&!s.seen.includes(e.id)&&!['savedChild','ferrymanDebt','healerReturn','deerReturn','disciple'].includes(e.id));if(!pool.length){s.seen=[];pool=events.filter(e=>e.min<=s.realm&&!['savedChild','ferrymanDebt','healerReturn','deerReturn','disciple'].includes(e.id))}const e=selected?eventById(selected.id):pool[Math.floor(Math.random()*pool.length)];if(talent('fate')&&!selected)gain('stone',20);s.event=e.id;s.result=null;s.seen.push(e.id);tab='story';log(`踏入${e.place}，遇见「${e.title}」。`);commit()}
function choose(i){if(cloudLoading)return;const e=eventById(s.event);if(!e||!e.choices[i])return;let out=e.choices[i][2]();if(out===null){render();return}s.result={title:e.title,text:out,reward:'这段经历已刻入残镜。'};log(`${e.title}：${e.choices[i][0]}。`);s.event=null;s.activeDebt=null;advance();commit()}
function meditate(){if(cloudLoading||!s.talent){toast('请先完成存档加载与命格选择');return}if(s.xp>=thresholds[s.realm]){toast('修为已圆满，先尝试破境或映照结局');return}if(!cost('energy',method().energy)){toast('神识不足，先调息或切换守一吐纳');return}const n=Math.round(method().scale*Math.max(8,26+s.realm*12+(s.sect==='玄门'?12:0)+(talent('sword')&&has('sword')?12:0)+(talent('void')?(s.realm>=2?28:-12):0)));addXp(n);s.heart=Math.min(100,s.heart+method().heart);advance();log(`${method().name}，获得 ${n} 修为${method().heart?'、道心 +3':''}。`);commit();toast(`修为 +${n}`)}
function rest(){if(s.energy>=s.maxEnergy&&!free()){toast('神识充盈，无需消耗寿元调息');return}advance(2);if(!free())s.energy=s.maxEnergy;gain('life',-1);log('洞府调息，神识已恢复。');commit();toast('神识已恢复')}
const breakChance=()=>Math.max(12,Math.min(95,48+Math.floor(s.heart/5)-Math.floor(Math.max(0,s.karma)/(talent('mercy')?5:8))+(s.sect==='玄门'?8:0)+(talent('sword')&&has('sword')?8:0)+(talent('lonely')?12:0)-(talent('dan')?8:0)));
let breakthroughReceipt=null;
function breakthroughTerms(method){
 const resource=method==='pill'?'pill':method==='steady'?'energy':null;
 const cost=free()?0:method==='pill'?1:method==='steady'?2:0;
 const base=free()?100:breakChance();
 const chance=free()?100:Math.min(95,base+(method==='pill'?24:method==='steady'?12:0));
 return {resource,cost,chance,gain:chance-base};
}
function optionCost(method){
 const {resource,cost,chance,gain}=breakthroughTerms(method);
 const stock=resource?s[resource]:0;
 const price=!resource?'无需外物':(resource==='pill'?'破境丹 ':'神识 ')+stock+(stock<cost?' · 不足':' → '+(stock-cost));
 return price+' · 成功率 '+chance+'%'+(method==='normal'?'':' · 较直面天劫 +'+gain+' 个百分点');
}
function resultReceipt(){
 const won=s.result.title==='破境功成', lost=s.result.title==='天劫未尽';
 if(!won&&!lost)return '';
 const outcome=won && breakthroughReceipt?.result===s.result ?
   realms[breakthroughReceipt.realm]+' → '+realms[s.realm] : won?'当前境界 '+realms[s.realm]:'剩余修为 '+s.xp+' / '+thresholds[s.realm];
 return '<p class="break-result"><img src="/assets/moonlit-immortal-chronicle/lotus.svg" alt="">'+esc(outcome)+'</p>';
}
function breakthrough(method){if(s.xp<thresholds[s.realm]){toast('修为尚未圆满');return}if(s.realm>=realms.length-1){toast('你已立于此界之巅');return}const previousRealm=s.realm,{chance,resource,cost:price}=breakthroughTerms(method);if(resource&&!cost(resource,price)){toast(resource==='pill'?'需要一枚破境丹':'需要 2 神识');return}const roll=Math.random()*100;advance(2);if(free()||roll<chance){s.realm++;s.layer=1;s.xp=0;s.maxEnergy=Math.min(12,s.maxEnergy+1);s.energy=s.maxEnergy;s.life+=12+s.realm*3;s.chapter=Math.min(4,Math.floor(s.realm/2)+1);s.result={title:'破境功成',text:`雷光穿过经脉时，你听见残镜发出一声清鸣。${realms[s.realm]}之境已成，山海在眼前展开新的层次。`,reward:`境界提升 · ${realms[s.realm]}一层，寿元增长`};log(`渡劫成功，踏入${realms[s.realm]}境。`);if(talent('void')&&s.realm===2)log('五行废灵根逆转为「五行归一」，吐纳获得额外修为。');toast('破境功成！')}else{s.xp=Math.max(0,Math.floor(s.xp*.72));s.heart=Math.max(5,s.heart-5);s.life=Math.max(1,s.life-3);s.result={title:'天劫未尽',text:'雷霆击散了你凝聚的灵气。残镜替你挡下最后一道劫光，留下可供重修的根基。',reward:'修为保留七成，可再次修炼后渡劫'};log('渡劫失利，仍留一线生机。');toast('天劫未尽，来日再试')}breakthroughReceipt={result:s.result,realm:previousRealm};tab='story';commit();
 const lotus=document.querySelector('.break-result img');
 if(lotus&&!document.hidden){
  lotus.classList.add('break-reveal');
  const clear=()=>lotus.classList.remove('break-reveal');
  const animation=lotus.getAnimations().find(item=>item.animationName==='moonlit-break-reveal');
  if(animation)animation.finished.then(clear,clear);else clear();
 }}
function brew(type){if(type==='energy'&&s.energy>=s.maxEnergy&&!free()){toast('神识已满，无需炼制清心露');return}const herbs=type==='pill'?(talent('dan')?2:3):2,stones=type==='pill'?30:20;if(!free()&&(s.herb<herbs||s.stone<stones)){toast('炼制材料不足');return}cost('herb',herbs);cost('stone',stones);if(type==='pill'){gain('pill',1);log('炼成一枚破境丹。');toast('破境丹 +1')}else{gain('energy',2);s.energy=Math.min(s.maxEnergy,s.energy);log('炼成清心露，神识回复。');toast('神识恢复')}advance();commit()}
function joinSect(v){if(s.sect){toast('此生已有师门');return}s.sect=v;log(`拜入${v}，仙途自此多了一处归处。`);if(v==='剑宗')flag('sword');if(v==='丹谷')gain('herb',5);if(v==='玄门')gain('heart',6);commit();toast(`已拜入${v}`)}
function takePill(){if(s.xp>=thresholds[s.realm]){toast('修为已圆满，留丹药用于渡劫');return}if(!cost('pill',1)){toast('行囊中没有丹药');return}addXp(85+s.realm*12+(talent('dan')?35:0));gain('heart',-1);log('服下破境丹，灵气奔涌。');commit();toast('服丹得修为，道心微扰')}
function advanceLayer(){if(s.realm>=realms.length-1&&s.xp>=thresholds[s.realm]){s.ending=has('third')?'众生同渡':has('guard')?'人间守望':has('ascend')?'独上天门':'月下长生';s.result={title:`终章 · ${s.ending}`,text:has('third')?'你没有独自踏过天门。残镜把光分给山海众生，从此登天之路不再只属于一人。':has('guard')?'你将一身道行化为人间山河的屏障。今夜月明，千万户灯火如星。':'你推开天门，身后万里云海。无论前路如何，这一生的每一段选择都在镜中发光。',reward:'你的仙途已经写成。仍可继续漫游山海。'};log(`写下终章「${s.ending}」。`);commit()}}
function commit(){save();render();syncHubStatus()}
const button=(text,fn,secondary=false,disabled=false)=>`<button class="${secondary?'secondary':'primary'}" data-action="${fn}" ${disabled?'disabled':''}>${text}</button>`;
function story(){if(s.event==='intro')return `<div class="section-kicker">序章 · 命格初定</div><h2 class="event-title">月下拾镜</h2><p class="narrative">太初历的第一场秋雨里，你拾起一面破碎的古镜。镜背刻着一行字：<strong>「见天地，见众生，最后见自己。」</strong></p><p class="narrative">镜光照出三段可能的来处。选一个名字，便从这里开始你的仙途。</p><div class="choice-grid">${[['望舒 · 山野散修','道心 +6，灵草 +2'],['听澜 · 医家遗孤','道心 +4，丹药 +1'],['归云 · 旧朝书生','灵石 +60，修为 +12']].map((c,i)=>`<button class="choice" data-action="origin:${i}"><span class="num">0${i+1}</span><strong>${c[0]}</strong><small>${c[1]}</small></button>`).join('')}</div>`;
if(s.event==='talent')return `<div class="section-kicker">序章 · 天命未定</div><h2 class="event-title">镜照先天气运</h2><p class="narrative">残镜映出三道命痕。每一种馈赠都有代价；此生只能择其一。</p><div class="choice-grid">${s.talentDraft.map((id,i)=>`<button class="choice" data-action="talent:${i}"><span class="num">${talents[id].rank}阶</span><strong>${talents[id].name}</strong><small>${talents[id].desc}</small></button>`).join('')}</div>`;
if(s.event){const e=eventById(s.event);return `<div class="section-kicker">山海奇遇 · ${e.place}</div><h2 class="event-title">${e.title}</h2><p class="narrative">${e.text}</p><div class="choice-grid">${e.choices.map((c,i)=>`<button class="choice" data-action="choose:${i}"><span class="num">0${i+1}</span><strong>${c[0]}</strong><small>${c[1]}</small></button>`).join('')}</div><div class="notice">每一次选择都会改变修为、道心或因果。有些旧缘，会在更远的山海里再次相逢。</div>`}
if(s.result)return `<div class="section-kicker">照夜残镜 · 新的一页</div><h2 class="event-title">${esc(s.result.title)}</h2><div class="result-panel">${resultReceipt()}<p>${esc(s.result.text)}</p><span class="reward">${esc(s.result.reward)}</span></div><div class="actions">${button('继续踏入山海','explore')}${button('回洞府修行','tab:practice',true)}</div>`;
return `<div class="section-kicker">山海无尽 · 前路自择</div><h2 class="event-title">风从远处来</h2><p class="narrative">残镜在袖中轻轻发烫，似乎有一段新的因缘正在等待。你可以去山海间寻找答案，也可以先闭关，稳固此刻的修为。</p><div class="actions">${button('踏入山海','explore')}${button('回洞府修行','tab:practice',true)}</div>`}
function practice(){let ready=s.xp>=thresholds[s.realm],chance=breakChance();return `<div class="section-kicker">洞府 · 吐纳天地</div><h2 class="section-title">以一息，叩长生</h2><p class="muted">修为圆满后可尝试渡劫。丹药、道心、天赋与师门会左右雷劫，但天意始终留有变数。</p><div class="strip"><span class="chip">当前境界 ${realms[s.realm]} · 一层</span><span class="chip">修为 ${s.xp} / ${thresholds[s.realm]}</span><span class="chip">基础渡劫把握 ${free()?100:chance}%</span><span class="chip">天赋 ${talent('void')&&s.realm>=2?'五行归一':talents[s.talent]?.name||'未定'}</span></div><div class="card-grid"><div class="game-card"><span class="ornament">息</span><h3>${method().name}</h3><p>${method().desc} 玄门与命格加成随后计入。</p>${button(ready?'修为已圆满':'修炼一轮','meditate',false,ready||(!free()&&s.energy<method().energy))}</div><div class="game-card"><span class="ornament">月</span><h3>洞府调息</h3><p>流转两个时节，恢复全部神识；需耗去一岁寿元。</p>${button(s.energy>=s.maxEnergy&&!free()?'神识充盈':'静养调息','rest',true,s.energy>=s.maxEnergy&&!free())}</div></div><div class="section-kicker">功法 · 各有所得</div><div class="card-grid">${Object.entries(METHODS).map(([id,m])=>`<div class="game-card"><h3>${m.name}</h3><p>${m.desc}</p>${button((s.method||'calm')===id?'正在修习':'改修此法','method:'+id,true,(s.method||'calm')===id)}</div>`).join('')}</div><div class="game-card" style="margin:24px 0"><span class="ornament">田</span><h3>洞府灵田 · ${s.garden||0} / 3</h3><p>每逢新春自动收获 ${(s.garden||0)*2} 株灵草。营建不消耗时节；吐纳、游历、调息会推动四季流转。</p><p>${(s.garden||0)>=3?'灵田已臻圆满':`下级营建：${80*((s.garden||0)+1)} 灵石 · ${3*((s.garden||0)+1)} 灵草`}</p>${button((s.garden||0)>=3?'灵田已满级':'扩建灵田','garden',true,(s.garden||0)>=3||!free()&&(s.stone<80*((s.garden||0)+1)||s.herb<3*((s.garden||0)+1)))}</div><div class="section-kicker">雷劫 · 破境之门</div><div class="card-grid"><div class="game-card"><span class="ornament">劫</span><h3>以身承劫</h3><p>${esc(optionCost('normal'))}</p>${button('直面天劫','break:normal',false,!ready||s.realm>=realms.length-1)}</div><div class="game-card"><span class="ornament">丹</span><h3>护脉破境</h3><p>${esc(optionCost('pill'))}</p>${button('服丹渡劫','break:pill',true,!ready||(!free()&&s.pill<1)||s.realm>=realms.length-1)}</div><div class="game-card"><span class="ornament">阵</span><h3>布阵稳境</h3><p>${esc(optionCost('steady'))}</p>${button('布阵渡劫','break:steady',true,!ready||(!free()&&s.energy<2)||s.realm>=realms.length-1)}</div><div class="game-card"><span class="ornament">终</span><h3>写下终章</h3><p>抵达飞升之巅后，照夜残镜将映出由你选择写成的结局。</p>${button(s.ending?'重读终章':'映照结局','ending',true,s.realm<realms.length-1||!ready)}</div></div>`}
function alchemy(){return `<div class="section-kicker">丹房 · 灵火不熄</div><h2 class="section-title">一炉草木，半卷山海</h2><p class="muted">灵草可从奇遇中采得；炼丹需要灵草与灵石。行囊里的丹药也可直接服用，加快修行。</p><div class="card-grid"><div class="game-card"><span class="ornament">丹</span><h3>破境丹</h3><p>灵草 ${talent('dan')?2:3} · 灵石 30。炼成后可助渡劫，也可直接服用获得修为。</p>${button('开炉炼丹','brew:pill',false,!free()&&(s.herb<(talent('dan')?2:3)||s.stone<30))}</div><div class="game-card"><span class="ornament">露</span><h3>清心露</h3><p>灵草 2 · 灵石 20。饮之恢复 2 神识，继续行走山海。</p>${button('凝炼清露','brew:energy',true,!free()&&(s.herb<2||s.stone<20))}</div></div><div class="section-kicker">行囊 · 随身之物</div><div class="strip"><span class="chip">灵石 ${fmt(s.stone)}</span><span class="chip">灵草 ${fmt(s.herb)}</span><span class="chip">破境丹 ${fmt(s.pill)}</span><span class="chip">照夜残镜 · 一枚</span>${has('sword')?'<span class="chip">无名旧剑 · 一柄</span>':''}</div><div class="actions">${button('服下一枚破境丹','use-pill',true,!free()&&s.pill<1)}</div>${!s.sect?`<div class="section-kicker" style="margin-top:36px">仙门 · 择道而行</div><h2 class="section-title">山门向你开启</h2><p class="muted">只能选择一处师门。三条道路，各有其修行之法。</p><div class="sect-options"><div class="game-card"><h3>听雪剑宗</h3><p>一剑照山河。斗法实力提升，入门得旧剑因缘。</p>${button('拜入剑宗','sect:剑宗',true)}</div><div class="game-card"><h3>云岚丹谷</h3><p>百草解千劫。入门获赠五株灵草，便于炼丹。</p>${button('拜入丹谷','sect:丹谷',true)}</div><div class="game-card"><h3>太微玄门</h3><p>观星知天时。吐纳更多修为，渡劫更加稳妥。</p>${button('拜入玄门','sect:玄门',true)}</div></div>`:''}`}
function disciples(){const active=s.disciples.filter(d=>d.status==='在门中'),due=s.debts.filter(d=>d.due<=s.year).length;return `<div class="section-kicker">师门 · 以道相传</div><h2 class="section-title">山海有后来人</h2><p class="muted">筑基后可收徒。每过一年，弟子依性格和安排自行成长；闭关会消磨情谊，游历可能带回机缘，也可能求援。</p><div class="strip"><span class="chip">门下 ${active.length} / 3</span><span class="chip">待兑现因缘 ${due}</span><span class="chip">${s.realm<1?'筑基开启收徒':'已可收徒'}</span></div>${s.candidate?`<div class="recruit-card"><span class="section-kicker">山门候选</span><h3>${s.candidate.name}</h3><p>${s.candidate.root} · ${s.candidate.personality} · 天赋「${s.candidate.gift}」</p><p class="muted">拜师礼 50 灵石。收下后可以安排修行、闭关，金丹后还能派出游历。</p><div class="actions">${button('收为弟子','recruit',false,!free()&&s.stone<50)}${button('婉拒 · 等待下一位','decline',true)}</div></div>`:`<div class="recruit-card"><span class="section-kicker">开山门</span><h3>${s.realm<1?'待筑基后，传一盏灯':'寻访有缘人'}</h3><p class="muted">每次寻访出现一名拥有性格、灵根与天赋的候选。旧日被你救过的人，也可能多年后登门。</p>${button('寻访弟子','recruit',true,s.realm<1||active.length>=3||!s.origin)}</div>`}<div class="section-kicker" style="margin-top:28px">门下弟子</div>${s.disciples.length?`<div class="disciple-grid">${s.disciples.map((d,i)=>`<article class="disciple-card ${d.status==='离宗'?'departed':''}"><div class="disciple-top"><div><span class="mini-avatar">${d.name.slice(0,1)}</span><strong>${esc(d.name)}</strong></div><small>${d.status}</small></div><p>${d.age} 岁 · ${realms[d.realm]} · ${d.root}</p><div class="strip"><span class="chip">${d.personality}</span><span class="chip">${d.gift}</span><span class="chip">${d.task}</span></div><div class="bond"><span>师徒情谊 ${d.bond}</span><i style="width:${d.bond}%"></i></div>${d.status==='在门中'?`<div class="disciple-actions">${button('随师修行',`train:${i}:随师修行`,true,d.task==='随师修行')}${button('闭关修炼',`train:${i}:闭关`,true,d.task==='闭关')}${button('外出游历',`train:${i}:游历`,true,d.task==='游历'||s.realm<2)}${button('赐一枚丹药',`gift:${i}`,true,!free()&&s.pill<1)}</div>`:'<p class="muted">缘分已断，或许会在未来的山海重逢。</p>'}</article>`).join('')}</div>`:'<p class="muted">门下还无人。你会把怎样的道，交给后来者？</p>'}`}
function chronicle(){let entries=s.log.length?s.log:[{date:date(),text:'残镜尚未落笔。'}];return `<div class="section-kicker">仙途手札 · 此生有迹</div><h2 class="section-title">你走过的路</h2><p class="muted">善缘、旧债与每一场渡劫，都在残镜中留下了痕迹。</p><div class="strip"><span class="chip">出身 ${s.origin||'未定'}</span><span class="chip">师门 ${s.sect||'散修'}</span><span class="chip">先天 ${talents[s.talent]?.name||'未定'}</span><span class="chip">弟子 ${s.disciples.filter(d=>d.status==='在门中').length} 人</span><span class="chip">奇遇 ${s.seen.length} 段</span><span class="chip">结局 ${s.ending||'尚未写成'}</span></div><div class="section-kicker" style="margin-top:26px">天下大事</div><div class="world-feed">${s.world.length?s.world.map(x=>`<article><time>太初历 ${x.year} 年</time>${esc(x.text)}</article>`).join(''):'<p class="muted">世事未起波澜，先走出第一步。</p>'}</div><div class="section-kicker" style="margin-top:26px">此生手札</div><div class="timeline">${entries.map(x=>`<article><time>${esc(x.date)}</time>${esc(x.text)}</article>`).join('')}</div>`}
function render(){const guide=$('journey-guide');if(guide){const full=s.xp>=thresholds[s.realm],cost=method().energy;
 const [hint,label,command]=!s.talent
   ? [s.event==='intro'?'先选出身，再定命格':'选定一项天赋，开始修行','查看选择','tab:story']
   : s.event?['奇遇未完，先作出选择','查看奇遇','tab:story']
   : full?['修为圆满，已可破境','前往破境','tab:practice']
   : !free()&&s.energy<cost?['修炼需 '+cost+' 神识，当前 '+s.energy,'调息 · 消耗 1 寿元','rest']
   : ['距下一境还需 '+(thresholds[s.realm]-s.xp)+' 修为','静坐修炼'+(free()?'':' · '+cost+' 神识'),'meditate'];
 guide.innerHTML='<span>'+hint+'</span>'+button(label,command,true);
}let title=s.event==='intro'?'月下拾镜':s.event==='talent'?'镜照天命':s.event?eventById(s.event).title:s.result?.title||'山海无尽',e=eventById(s.event);$('scene-title').textContent=title;$('scene-subtitle').textContent=s.event==='intro'?'一面残镜，三段来处，千万条尚未写下的路。':e?'这一程的答案，由你亲手写下。':s.result?'照夜残镜收拢光芒，前路仍在云海深处。':'残镜轻鸣，远山又传来新的风。';$('location').textContent=e?.place||'青崖 · 望月台';$('chapter').textContent=`卷${['一','二','三','四'][s.chapter-1]} · ${['镜中月','山海路','星河劫','天门外'][s.chapter-1]}`;$('date-label').textContent=date();$('weather-label').textContent=['云深月明','山雨将至','星河澄澈','雪落无声'][s.season];$('player-name').textContent=s.name;$('realm-label').textContent=`${realms[s.realm]} · 一层`;$('exp-text').textContent=`${s.xp} / ${thresholds[s.realm]}`;$('exp-bar').style.width=`${Math.min(100,s.xp/thresholds[s.realm]*100)}%`;for(const k of ['stone','herb','pill','energy'])$(k).textContent=k==='energy'?`${fmt(s.energy)} / ${fmt(s.maxEnergy)}`:fmt(s[k]);$('heart').textContent=s.heart;$('karma').textContent=s.karma;$('life').textContent=`${s.life} 年`;$('sect-name').textContent=s.sect?`${s.sect} · 门下弟子`:'散修 · 自在天地间';$('sect-desc').textContent=s.sect==='剑宗'?'一剑照山河，斗法实力提升。':s.sect==='丹谷'?'百草解千劫，丹道自有传承。':s.sect==='玄门'?'观星知天时，吐纳与破境更稳。':'山野有道，无拘无束。';$('oracle-text').textContent=s.ending?`此生已成「${s.ending}」，山海仍可重游。`:s.karma>35?'因果深重，渡劫时天雷更急。':s.heart>=70?'道心如月，雷劫也会为你让开一线。':has('third')?'镜中已现第三条路。':s.event==='intro'?'残镜未醒，万事仍可改写。':'每一次取舍，都在镜面留下微光。';$('objectives').innerHTML=[['择定命格',!!s.origin],['拜入仙门',!!s.sect],['踏入筑基',s.realm>=1],['找到镜中真相',has('truth')],['写下仙途终章',!!s.ending]].map(([t,d],i)=>`<div class="objective ${d?'done':''}"><b>${d?'✓':'0'+(i+1)} · ${t}</b>${d?'已刻入残镜':'前路未竟'}</div>`).join('');$('recent-log').innerHTML=(s.log.length?s.log.slice(0,3):[{date:date(),text:'你的故事，从今夜开始。'}]).map(x=>`<div><time>${esc(x.date)}</time>${esc(x.text)}</div>`).join('');$('explore-button').disabled=(!free()&&s.energy<1)||!!s.event;$('story-panel').innerHTML=story();$('practice-panel').innerHTML=practice();$('alchemy-panel').innerHTML=alchemy();$('disciples-panel').innerHTML=disciples();$('chronicle-panel').innerHTML=chronicle();document.querySelectorAll('.tabs button').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false')});document.querySelectorAll('.tab-panel').forEach(p=>p.classList.toggle('hidden',p.id!==`${tab}-panel`))}
function updateCloudStatus(status){cloudStatus=status;for(const id of ['cloud-status','save-status']){const el=$(id);if(el)el.textContent=status+(localIssue?' · 本机备份不可用':'')}}
function syncHubStatus(status=window.HubStorage?.status){
  const state=status?.state||'offline';
  cloudDirty=['pending','offline','conflict','error'].includes(state);
  cloudConflict=state==='conflict'?true:null;
  const labels={loading:'正在连接云端…',saved:'云端已同步',pending:'本机已保存 · 等待云端同步',offline:'离线保存 · 联网后继续同步',conflict:'两份进度待选择 · 已保留本机副本',error:'同步未完成 · 本机进度已保留'};
  updateCloudStatus(state==='guest'?status.message:labels[state]||'本机进度已保留');
}
function queueCloudSave(immediate=false){syncHubStatus();if(immediate)void flushCloud()}
async function flushCloud(){
  if(cloudBusy)return;
  cloudBusy=true;
  try{await window.HubStorage?.flush()}catch{updateCloudStatus('同步未完成 · 本机进度已保留')}
  finally{cloudBusy=false;syncHubStatus()}
}
async function initCloud(){
  if(cloudLoading)return;
  cloudLoading=true;
  try{await window.HubStorage?.ready;s=readStoredState()||defaultState();syncHubStatus()}
  catch{updateCloudStatus('云端暂不可用 · 可继续当前设备的旅途')}
  finally{cloudLoading=false;render()}
}
async function resolveCloudConflict(choice){
  if(!cloudConflict)return;
  cloudLoading=true;
  try{
    await window.HubStorage.resolveConflict(choice==='remote'?'cloud':'local');
    s=readStoredState()||defaultState();
    syncHubStatus();render();settings();
    toast(choice==='remote'?'已读取云端仙途':'已保留此设备的仙途');
  }catch{toast('存档选择未完成，两份进度仍保留')}
  finally{cloudLoading=false}
}
window.addEventListener('hub-storage-status',event=>{syncHubStatus(event.detail);if(event.detail?.state==='saved'&&!cloudLoading&&!localIssue){const restored=readStoredState();if(restored&&JSON.stringify(restored)!==JSON.stringify(s)){s=restored;render()}}});
function settings(){const box=$('modal-backdrop');box.classList.remove('hidden');$('modal-content').innerHTML=`<p class="lotus-credit">莲花图案 <a href="https://game-icons.net/1x1/lorc/lotus.html">Lotus · Lorc</a> · <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>，页面已调色。</p><div class="cloud-card"><span class="eyebrow">${window.HubStorage?.guest?'访客试玩':'云端存档'}</span><p id="cloud-status">${cloudStatus}</p>${window.HubStorage?.guest?'':cloudConflict?`<div class="cloud-choices"><div>此设备：${esc(s.name)} · ${realms[s.realm]} · 太初历 ${s.year} 年</div><div>云端存在另一份进度；选择前不会覆盖此设备存档。</div></div><div class="actions">${button('保留此设备','cloud:local',true)}${button('读取云端','cloud:remote')}</div>`:`<div class="actions">${button('重新连接云端','retry-cloud',true)}</div>`}</div><div><span class="eyebrow">道号</span><input id="rename" type="text" maxlength="12" value="${s.name.replace(/[&<>"']/g,'')}" aria-label="道号"></div><div class="actions">${button('改换道号','rename',true)}</div><label><span><strong>测试 · 无限物资</strong><br><small>灵石、灵草、丹药、神识消耗视作无限；渡劫必定成功。</small></span><input type="checkbox" id="test-toggle" ${s.test?'checked':''}></label><div class="actions">${button('注入当前境界所需修为','inject',true)}${button('重开一世','reset',true)}</div><p class="muted">关闭测试后恢复记录的物资数值。</p>`;$('test-toggle').addEventListener('change',e=>{if(cloudLoading){toast('正在加载存档');settings();return}s.test=e.target.checked;commit();settings();toast(s.test?'无限物资已开启':'测试功能已关闭')})}
function action(a){if(cloudLoading&&!a.startsWith('tab:')){toast('正在核对存档，请稍候');return}if(!s.talent&&!/^(origin:|talent:|tab:|cloud:|retry-cloud|reset|rename|inject|settings)/.test(a)){toast('先在山海纪事中选定出身与天赋');tab='story';render();return}if(a.startsWith('cloud:'))return resolveCloudConflict(a.slice(6));if(a.startsWith('tab:')){tab=a.slice(4);render();$(tab+'-panel')?.scrollIntoView?.({block:'nearest'});return}if(a.startsWith('origin:'))return openingChoice(+a.slice(7));if(a.startsWith('talent:'))return chooseTalent(+a.slice(7));if(a.startsWith('method:')){const id=a.slice(7);if(METHODS[id]){s.method=id;commit();toast('已改修'+method().name)}return}if(a==='garden')return cultivateGarden();if(a.startsWith('train:')){const [,i,t]=a.split(':');return trainDisciple(+i,t)}if(a.startsWith('gift:'))return giftDisciple(+a.slice(5));if(a.startsWith('choose:'))return choose(+a.slice(7));if(a.startsWith('break:'))return breakthrough(a.slice(6));if(a.startsWith('brew:'))return brew(a.slice(5));if(a.startsWith('sect:'))return joinSect(a.slice(5));switch(a){case 'settings':settings();break;case 'retry-cloud':void flushCloud();break;case 'explore':explore();break;case 'recruit':recruit();break;case 'decline':declineCandidate();break;case 'meditate':meditate();break;case 'rest':rest();break;case 'use-pill':takePill();break;case 'ending':advanceLayer();break;case 'rename':{let v=$('rename')?.value.trim();if(v){s.name=v.slice(0,12);commit();$('modal-backdrop').classList.add('hidden');toast('道号已改')}break}case 'inject':s.xp=thresholds[s.realm];commit();$('modal-backdrop').classList.add('hidden');toast('当前境界修为已圆满');break;case 'reset':if(confirm('重开一世会清除当前进度，确定吗？')){s=defaultState();tab='story';commit();$('modal-backdrop').classList.add('hidden');toast('新的仙途开始了')}break}}
document.addEventListener('click',e=>{const a=e.target.closest('[data-action]');if(a&&!a.disabled)action(a.dataset.action);const t=e.target.closest('[data-tab]');if(t){tab=t.dataset.tab;render()}});$('explore-button').addEventListener('click',explore);$('settings-open').addEventListener('click',settings);$('modal-close').addEventListener('click',()=>$('modal-backdrop').classList.add('hidden'));$('modal-backdrop').addEventListener('click',e=>{if(e.target===$('modal-backdrop'))e.currentTarget.classList.add('hidden')});document.addEventListener('keydown',e=>{if(e.key==='Escape')$('modal-backdrop').classList.add('hidden')});render();initCloud();window.addEventListener('beforeunload',e=>{if(cloudDirty||cloudBusy){e.preventDefault();e.returnValue=''}});document.addEventListener('visibilitychange',()=>{if(document.hidden&&cloudDirty)void flushCloud();else if(!document.hidden&&!cloudBusy)syncHubStatus()});window.addEventListener('online',()=>{queueCloudSave(true)});
if(document.modelContext?.registerTool){
  const snapshot=()=>({name:s.name,realm:realms[s.realm],cultivation:s.xp,required:thresholds[s.realm],resources:{stone:fmt(s.stone),herb:fmt(s.herb),pill:fmt(s.pill),energy:fmt(s.energy)},currentEvent:s.event,choices:s.event==='intro'?['山野散修','医家遗孤','旧朝书生']:s.event==='talent'?s.talentDraft.map(id=>talents[id].name):eventById(s.event)?.choices.map(c=>c[0])||[],story:s.result?.text||null});
  const register=tool=>{try{Promise.resolve(document.modelContext.registerTool(tool)).catch(()=>{})}catch{}};
  register({name:'read_cultivation_journey',title:'查看仙途',description:'Read the current realm, resources, story event and available choices in 月下问仙录.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true},execute:()=>snapshot()});
  register({name:'choose_story_path',title:'选择故事道路',description:'Complete the current story choice by its zero-based index, including the opening origin choice.',inputSchema:{type:'object',properties:{choiceIndex:{type:'integer',minimum:0,maximum:2}},required:['choiceIndex'],additionalProperties:false},annotations:{readOnlyHint:false},execute:({choiceIndex})=>{if(!Number.isInteger(choiceIndex)||choiceIndex<0||choiceIndex>2)throw Error('Invalid choice index');if(!s.event)throw Error('No current story choice');if(s.event==='intro')openingChoice(choiceIndex);else if(s.event==='talent')chooseTalent(choiceIndex);else choose(choiceIndex);return snapshot()}});
  register({name:'explore_mountains',title:'踏入山海',description:'Start one random story encounter, spending one spirit unless test mode is enabled.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:false},execute:()=>{if(s.event)throw Error('Resolve the current event first');if(!free()&&s.energy<1)throw Error('Spirit is depleted');explore();return snapshot()}});
  register({name:'meditate_once',title:'静坐修炼',description:'Meditate once to gain cultivation, spending one spirit unless test mode is enabled.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:false},execute:()=>{if(!free()&&s.energy<1)throw Error('Spirit is depleted');meditate();return snapshot()}});
}
})();
