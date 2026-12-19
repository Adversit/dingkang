# 009 · 走到跟前，帮一把

北京时间 2026-12-19 22:32。衔接 [西李庄到口头集](hometown.md) H1–H7 和 [首轮本土资料](hometown-research.md)。主控已确认四项自选活动、交接方式和存档边界。先独立制作与验收，接入安排在第二轮。

## 目标与两轮核对

访客走到近前，能看到一个人在忙什么，伸手做一件具体的小事，听到他回应，走开后留下变化。四处原活动维持蓝印花、采红枣、接唱、放纸鸢。新内容可以按任意顺序体验，首次不要求完成旧活动。

1. 从 `index.html`、`game.mjs`、`fair/main.mjs` 追到 `explore.mjs` 的走动与命中、`valley.mjs` 的角色和现有道具、`guide.mjs`、`activities.mjs` 与 `fair.css`。已有角色身体会触发原活动，摊位和舞台也能进接唱。主控将另设人物触发，保留原物件、快速体验和四地直达。主场景继续负责三维、暂停和账户。
2. 复核 `rules.mjs`、`world.mjs` 的旧档恢复和序列化，`journal.mjs`、`prints.mjs` 的手记、下载与来源，`postcard-view.mjs` 的轻量画面，`ensemble.mjs` 的声音，`tests/{hometown-fair,xilizhuang-koutou}.test.mjs` 的历史数据、坏档、旧路线和四枚章。手上的半杯茶、木面进度、秤盘和画页皆为临时值。保留 `xilizhuang-koutou.v1`、现有服务端版本与归属校验。没有新增日志、收集、账本、外部模型请求或数据库。

## 原始资料与地理边界

以下按查到的事实使用。人物、动作、场景、重量、画稿与台词均为游戏原创。外部材料只用于查证，不采用新闻照片、影像、人物肖像、商标或原话。资料按需打开，不把外站嵌进游戏。

| 故事 | 原始资料和可复核细节 | 场景边界 |
| --- | --- | --- |
| 先歇一会儿 | [市林业局，2022-11-01](https://lyj.sjz.gov.cn/columns/4b6f0539-87bd-451f-9447-91bf64435edd/202211/01/316dd593-df07-49e8-b9fb-7af6b513fffd.html) 介绍口头镇枣园加工焦枣茶。[河北日报客户端，2026-07-20](https://hebfb.hebccw.cn/system/2026/07/20/102205571.shtml) 访问合作社，记述当地烤枣泡水的习惯及 2014 年加工开发。[民生周刊](https://paper.people.com.cn/mszk/pc/content/202602/09/content_30142587.html) 记录农民夜校试饮时茶汤的颜色。 | [石家庄日报图注](https://finance.sina.com.cn/jjxw/2023-05-18/doc-imyucwah5083798.shtml) 确认口头镇西李庄村。兰姨以镇上焦枣茶待客，人物和小院虚构。未查得西李庄是首创地或生产基地的依据。 |
| 木头也能上桌 | [市文旅局非遗名录 PDF 第 4 页第 50 项](https://wglj.sjz.gov.cn/atm/7/20231229170036808.pdf#page=4) 编号 Ⅷ—30 属行唐枣木制品制作技艺。[新华社工坊报道](https://zhb.hebccw.cn/system/2021/06/10/100690870.shtml) 可核对行唐枣木工艺。[农业科技推广网](https://www.agricoop.cn/mobile/sell/show.php?itemid=451) 的行唐产品记录含枣木擀面杖。[河北乡村报道](https://www.sina.cn/news/detail/5333204668256688.html) 补证手工打磨。 | 县级地域，市级项目。游戏中的顺叔带来一根半成品，放在枣园旁收尾。不给西李庄安放真实工坊，不把手指擦拭写成全部工艺。 |
| 红薯一斤 | [长城网·冀云，2025-11-25](https://economy.hebccw.cn/system/2025/11/25/102126678.shtml) 载 11 月 22 日首届活动在口头镇秦台村农产品展销中心举办。[石家庄新闻网，2025-11-27](https://sjz.hebccw.cn/system/2025/11/27/102127752.shtml) 记录称重、看外形和品尝蒸薯烤薯等环节。 | 秦台村办过比赛。小满带薯到口头集，借这个由头请人帮称一斤。摊位、秤和克数为玩法设计，不把比赛搬到口头村，也不标集日和商家。 |
| 帮画师拼回夕阳 | [县政府《行唐简介》风景名胜](https://www.xingtang.gov.cn/columns/51d34441-b679-4297-bda7-f7685038cd67/202004/23/627cf9e0-3849-4e69-a985-5ba24b5d5bd3.html) 将孔雀湖与口头水库对应，记有落日湾。[市文旅局景区名录第 33 项](https://wglj.sjz.gov.cn/columns/78ae016a-9b7c-4e84-9855-358e950c4b6b/201909/29/e180a7a4-1769-4748-b305-ad6cea23d762.html) 将东寺渔村列在九口子乡周家庄村南，3A。[市文旅局 2024 乡村游报道](https://wglj.sjz.gov.cn/columns/59a00cf0-d551-4bd8-bf00-a9a389a40bdf/202410/08/5ca49f11-0fb3-4abb-9857-edf8ab4a5ae3.html) 记东寺庄村参与开发。[北京旅游网](https://www.visitbeijing.com.cn/article/4EAmdkBb8VX) 介绍落日湾。 | 区分景区登记地址和参与开发的村。画师在口头水库远眺处整理先前游览九口子乡的写生稿。游戏画面不证实可直视、直达或当日开放，不引导进入水域、水工设施或私人院落。 |

公开来源还有三条同镇线索，可作将来题材，本轮保留四个内容差异更大的互动。

- [市政府报道王下口村桃园](https://www.sjz.gov.cn/columns/8166f236-f8c8-4504-8077-98e9ec77c1e6/202408/14/4bae2303-d605-4f59-aa91-b1809101b507.html) 中的装筐与原采枣相近。
- [河北日报调查](https://heb.hebccw.cn/system/2026/06/15/102194241.shtml) 将鸡蛋分拣写在口头村，将红薯和养殖循环写在牛下口村。后者与秦台村的薯王赛各有地点。
- [工艺美术资料库](https://www.zjaca.com/master_about.aspx?temp_id=11246) 与 [非遗网](https://www.feiyiw.cn/index.php?act=view&app=article&article_id=69295) 可查 2018 年李台村的授课记录。宣化柳沟草编来自张家口，记录支持到行唐授课，不能将其标成西李庄传承。

## 设计和交接

在整页问答、四处同样的点按和直接操作摊上的物件中，选第三种。把人留在三维里，用靠近手边的桌面特写呈现物件。桌面端靠右，手机放底部，短横屏靠右。保留上方或左侧现场。对话只说需求，动作结果在杯里、木纹上、秤上、画里可见，完成后回话与资料可展开。文字和音效都传达进度，静音可玩。

| 顺序与位 | 人物与动作 | 单手、键盘和反馈 |
| --- | --- | --- |
| village · 1 | 兰姨，两盏焦枣茶 | 先倒哪杯都行，按住持续添茶，到花边即停。短点或回车每次至少半杯。两盏齐有回话。 |
| orchard · 2 | 顺叔，磨亮枣木擀面杖 | 顺着木纹来回拭亮，快速滑动补全跨过的区段。可逐段点或聚焦按键。未磨过的地方保留浅痕。 |
| market · 4 | 小满，称一斤红薯 | 点薯上秤或撤下，秤杆倾斜、净重和增减提示同步。至少两种组合可平衡，没称准能随时改。 |
| lake · 8 | 阿青，拼回落日湾 | 直接转正颠倒的画页，让山脊和水面接上。每片可看可读，转错再翻即可。完成后能看完整画，保留邻乡出处。 |

- `fair/encounters.mjs` 导出 `encounters[place]`，每项 `{bit, name, title, action, greeting, farewell, locale, fact, sources:[{label,url}]}`。导出添茶、磨木、过秤和翻画页的独立判断函数。纯规则不读 DOM、时钟或账号。
- `fair/encounter-ui.mjs` 导出 `mountEncounter({root, place, onClose, onComplete, sound})`，返回 `destroy()` 清理函数。宿主控制专属空容器的显示和回收。成功即触发一次无参 `onComplete()`，不随回话再次触发。宿主负责 `fair.encounters |= encounters[place].bit`、保存和世界变化。完成不关窗。继续走、关闭或 Esc 调用 `onClose()`，由宿主执行 `destroy()`。主动退场直接销毁，不调用完成回调。可选 `sound(midiNumber)` 交给宿主现有音频。无独立音乐循环。
- `fair/encounter.css` 为独立样式，由宿主从同源引入。宿主在相遇期间隐藏原操作和底栏，主键盘分支跳过，保留手势解锁声音。宿主拥有全部原有文件与三维修改、原路、手记、位集读写和联调。位集范围 0–15，旧档缺项视为 0，非法值按坏档处理。原有四章与位集各自独立。临时交互只存在于当前组件，不增加游戏状态键或独立 API。
- `fair/encounter-art.mjs` 在浏览器用 Canvas 画出原创 1920 × 1200 风景小画。临时翻页切自同一幅画。通关后保留完整画面，以图片和下载链接供长按、右键或下载 PNG。边款含行唐县九口子乡、落日湾、游戏署名与地名资料出处。没有下载许可仍能欣赏和保留已亮起的成果。编码失败时允许重试，不撤销完成。关闭释放对象 URL，不自动上传、外发或离线渲染。
- 22:50 增补 `fair/encounter-png.mjs`。完成时将画作 ImageBitmap 转交浏览器同源 Worker，返回 PNG Blob。接收、取消、关窗和编码错误均结束该次 Worker。无 Worker、无 OffscreenCanvas 或线程加载失败时使用原生 HTML Canvas。等待期间仍显示完整画作和生成进度。位图不离开浏览器，宿主契约不变。
- 专属回归 `tests/hometown-encounters.test.mjs` 与 `scripts/verify-hometown-encounters.py`。测试夹具只由浏览器临时挂载同源文件，不改线上入口。连续切换不复用上次的临时进度。现有活动、计时、按钮和桥接逻辑保留，独立组件不重复注册宿主存档和退出。

## 验收与失败分支

- [x] E1 纯规则能覆盖短按、按住、跨段、逆向、取回、不同平衡组合、翻错再改及完成不可重复上报。检查来源、地点、回话和位值不冲突。
- [x] E2 320 和 390 竖屏、横屏和桌面手指或鼠标逐一操作完整互动。检查目标至少 44px、可见范围、周围场景与关键截图。退出、重进、Esc 和仅键盘完成均可用。
- [x] E3 核对按压取消、隐藏、失焦、销毁、静音、减少动效、无外部素材请求。完成不抢走回话。验收在本规格记录，区分独立验证、主站接入和实地核查。
- [x] E4 下载图片与预览像素相同，核读地名和出处，检查首次编码失败、重试、浏览器不接收下载、关闭和重新进入。

## 独立验收记录

2026-12-19 22:45 北京时间。首轮 5 项纯逻辑脚本通过。Chrome 独立挂载 320、390、568、812 和 1280 五种宽度完成逐项操作。键盘组在检查减弱动效时停下，发现共享 `styles.css` 给所有元素设置了 `0.01ms !important`。将新界面的减弱动效规则设为明确关闭过渡，保留原有严格断言，再跑键盘与中断组通过。随后调整画面前景、纸纹与展开动效，以下以最终文件的复测为准。

22:48 原生画布导出在关闭动效并模拟首次编码失败后出现一次重试超过 5 秒。采样定位在 `toBlob` 发起至回调返回之间。[Chromium 编码实现](https://chromium.googlesource.com/chromium/src/%2B/lkgr/third_party/blink/renderer/core/html/canvas/canvas_async_blob_creator.cc) 第 258–288 行说明 PNG 在主线程可按空闲任务处理。独立 Chrome 390 × 844、1920 × 1200 画布、关闭动效，用页面 performance.now() 观察。主线程 OffscreenCanvas 编码 4 次约 1050–1057 毫秒。改在原生 Worker 转移同样的位图，4 次为 51–73 毫秒。该探针只用于选择路径，设备和最终发布环境可能不同。

### 最终独立复测 · 22:52 北京时间

- E1。运行 `node --experimental-strip-types --test tests/hometown-encounters.test.mjs tests/hometown-fair.test.mjs tests/xilizhuang-koutou.test.mjs`，21/21 通过。其中新增 5 项覆盖来源与位、两种先后顺序的添茶、正反方向跨段打磨、两种正好一斤的配重、转错再改。旧活动与旧路的回归使用本轮独立文件接入主游戏前的版本。
- E2。运行 `python -X utf8 scripts/verify-hometown-encounters.py` 退出 0。本机 Chrome 隔离挂载实码，320 × 568、390 × 844、568 × 320、812 × 375 四种触控视口与 1280 × 720 鼠标视口逐一完成四项。核对开始和完成界面的边界、滚动溢出、可见交互控件至少 44px。390 用触摸事件按住左右杯并反向一次划过整根擀面杖。五种视口均实测超重后取回再称、翻错画再转正、展开资料及退出。另用 Tab、空格、回车操作四项，Esc 返回后焦点回到启动按钮。
- E3。分别核对操作系统减弱动效和网页关闭动效。主动播放信号只交给回调，静音不提供回调时四处照常完成。模拟触摸取消、窗口失焦、页面隐藏、按住时销毁，都不会发出完成回调或额外音符。验证重进、直接关闭及完成回话，每局完成回调恰好一次。夹具拦截所有请求，除本地页面、CSS 和脚本外未发生网络请求。独立页不含三维场景、真实账号或保存动作。
- E4。390 触控下载 `work/v7/encounters/sunset.png`，1920 × 1200，2,426,766 字节。实际下载与预览文件 SHA-256 一致，本轮为 `31fbd28b34db1e113e8bb4e0843122ca6846e3eaf4e6f8760f9fbd5ab8766548`。预览解码后与画布 RGBA 逐通道相同。复核图中地名、署名和出处。320 关闭 Worker 走原生备选，其余四种视口验证 Worker 启动及终止。模拟空编码结果可重试，阻止下载的默认动作仍可看完整画面。确认关闭时撤销地址，编码期间退出后迟到结果无效。
- 运行 `pnpm exec eslint public/apps/xilizhuang-koutou/fair/encounters.mjs public/apps/xilizhuang-koutou/fair/encounter-ui.mjs public/apps/xilizhuang-koutou/fair/encounter-art.mjs public/apps/xilizhuang-koutou/fair/encounter-png.mjs tests/hometown-encounters.test.mjs` 退出 0。8 个专属文件严格 UTF-8 复读、行尾空格检查和 Python 语法树检查通过，全部故事资料地址在本规格可追溯。32 张视口截图和下载成品放在忽略目录 `work/v7/encounters/`。

主游戏人物位置、相遇的三维触发、存档位、地图和生产接线由主控在第二轮集成验收。浏览器模拟未覆盖真机、扬声器听感、平台下载权限实况、当地人实地复核及用户验收。
