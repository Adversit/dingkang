# 010 · 作品直达专项验收

| 编号 | 场景与观察点 |
| --- | --- |
| R1 | 公开和站内四种展示。家乡昼夜切换后试骑，核对地点、里程、真实游戏进程、主题连续性和返回。 |
| R2 | 万花琴试弹后带谱手摇，拨动一拍；从作品集进入转谱并取消、用本机合成示例确认，返回时取回当前曲谱。 |
| R3 | 320、390 和桌面布局，手势和键盘，按钮信息可见可点，旧入口可达，账户切换与公开页边界。 |
| R4 | 断网打开离线包，核对 KML、授权与里程、离线琴与曲谱。主动打开的链接路径可核对，禁止复制个人字段。 |
| R5 | 现有作品集、主题、音乐与骑行关联测试，类型与 lint。 |

本次使用合成账号、空日历、本地公开画面和合成音符。Chrome 为 159.0.8154.113，地址为 `http://127.0.0.1:49314`，本机 Vite 独立缓存。日志、下载件与图片对应 `G:/AI_projects/1124/outputs/v8/tools/route-entry/`。

## 首屏基线

在 Chrome 159 独立浏览器上下文以 `verify-portfolio-route.py --area layout --sizes 390 1440 320 812 920` 检查首版呈现。四种主题共 20 套组合，分别检查两个作品，均未横向溢出。1440 和 390 的新入口首屏可见，按钮中心命中、尺寸与文字检查通过。复看经典、夜航桌面和四种手机截图，后续同步文案再回归。

## 产品跳转首查

- `--area ride --themes classic --sizes 1440 390` 两次进入真正的三维骑行，从 0 米推进到 346 米并取到第一件货，回到原夜景。桌面实测骑行帧连续切肤未重建。
- 暖居移动首访进入机芯后定位「返回作品集」超时，同一时段 Vite 生成开发依赖缓存。单独记录了同页时间原点、工作台根实例和实际按钮，复查后 `--area music --themes cozy --sizes 390 1440` 两次完整通过。后续复测全量，并保留首访超时记录。

## 增量复查

- 公开版 `--area ride --sizes 1440 390 320` 和 `--area music --sizes 1440 390 320` 分开复查，各 12 组完整走通。首轮 1440 并行验证留下两个失败截图，原始日志上下文未保留，未归因为具体产品问题。分项日志为 `ride.txt` 和 `music.txt`。
- `--area offline --sizes 390 1440` 的 8 组均保存并断网重开两份方案、路书与万花琴，打包时输入额外地址字段和含标签的合成备注。核对离线琴改音、导出时的原谱链接、路书切换、KML 逐字节、方案二维码宽度和所有对应链接，未发出网络请求。日志为 `offline.txt`。
- 复看暖居 320 发现地名与里程重复，夜航桌面、轨道和手机飞览也有同类问题。随后收紧显示并增加断言，最终结果另记。

## 家乡标题、切换和失败恢复

- 增加家乡可见地名与里程各一次的检查后，1440 经典主题命中左侧目录与当前作品两处地名。目录改为展示赶集结果，详情标题写完整两地名，四套布局用「飞览路线」且保留原无障碍名称。重跑 `--area layout --sizes 1440 390 320 812 920` 的 20 组，40 张作品画面，无横向滚动和遮挡。新入口至少 44 像素，文字至少 16 像素，390、1440 均在首屏；离线与线上标题区分。
- `--area internal --sizes 390 1440` 参测四主题 8 组。站内转谱、手摇、返回、再试骑、切回万花琴取回改谱、独立八音盒返回游戏厅均走通。此轮先于经典目录文字收尾，最终复测另记。
- `--area recovery --sizes 390 1440` 8 组通过。刻意拦截首次载入转谱块后可重试，模拟拒绝录音时给出提示，仍能用合成示例调谱。取消后保留原曲，未访问物理麦克风。
- `verify-portfolio-take.py --width 390` 回归四主题原件、内部模块返回、模拟登录和 HTTP 401 清理、损坏 PDF 重试与中断均通过。证据见 `prior.txt`。

## 最终证据

北京时间 2026-12-25 23:53 至 23:59 在本工作树验证。除首轮问题记录外，结果均对应本次提交内容。测试端口已关闭。

| 范围 | 检查结果与本地证据 |
| --- | --- |
| R1 | `python -X utf8 scripts/verify-portfolio-route.py --area ride --sizes 1440 390 320`，四主题共 12 组。实际进入三维骑行，取首件货从 0 到 346 米，回到原作品夜景。经典桌面途中连续切换四种主题，帧时间原点和里程保持。见 `final-ride.txt` 与各主题的 `*-riding.png`。 |
| R2 | 同脚本 `--area music --sizes 1440 390 320` 12 组，`--area internal --sizes 1440 390` 8 组。确认八拍微缩图跟着拨音变化，带谱手摇，取消或确认合成示例，历史回退与万花琴原入口，独立直达默认返回游戏厅。见 `final-music.txt`、`final-internal.txt`、`*-machine.png` 和 `*-hum.png`。 |
| R3 | 上述 20 组布局、8 组加载失败与权限恢复，另有 `--area identity --sizes 390 1440` 8 组。账号甲的调音结果和待确认纸谱在切至乙时消失，乙的方案备注在转访客后清空。首轮夹具拦截了两次空日历初始化 GET，补充空状态模拟响应后通过。见 `layout.txt`、`recovery.txt`、`identity.txt`。 |
| R4 | `--area offline --sizes 1440 390` 8 组，32 个 HTML 文件在断网新上下文检查。无网络请求，路书内的 KML 提取字节一致，展签按原导出谱回访，备注以普通文本显示。见 `final-offline.txt`、`*-offline-map.png`、`*-offline-box.png`。展示二维码沿用同源，新增产品深链直达线上公开域名。 |
| R5 | `node --experimental-strip-types --test --test-reporter=spec` 覆盖 portfolio、music-box、astra-kiosk、hub-theme、hub-launchpad、hometown-ride、hometown-reference、lantern-share-qr、identity-isolation、storage-bridge、storage-panel 共 16 个测试文件，150 项通过。首轮小集 9/12，补齐导出和方案后 12/12，见 `first-node.txt`、`retry-node.txt` 与 `node-final.txt`。 |

- `verify-portfolio-touch.py` 的滑动、试奏、工作台滚动、中断和桌面键鼠 5 组通过，见 `touch.txt`。回归 `verify-portfolio-v7.py --cases gallery --widths 390 1440 --scan` 用临时访客夹具拦截本机账号请求与外部请求，8 组通过。OpenCV 对四作品的方案二维码逐个回读并核对，见 `v7-gallery.txt`。
- `pnpm exec next typegen`、`pnpm exec tsc --noEmit --pretty false --incremental false` 均退出 0。最终版本重跑类型检查无输出。Windows 下 ESLint 改用 `node node_modules/eslint/bin/eslint.js` 传入变动的 18 个 TS、TSX 和 MJS 文件，0 错误。5 条既有 `@next/next/no-img-element` 警告与 `06b4734` 逐个比对一致，分布为 page 2、HubLaunchpad 1、WorkPreview 2，见 `lint.txt` 及 `baseline.txt`。
- 复查 Vite 控制台，在 23:42:02 和 23:42:05 生成两项 Three.js 依赖缓存并触发重载，与首访返回按钮超时时间重合。后续均使用相同开发缓存，实际生产冷加载待主控集成核对。
- 游戏缩略素材来自本次游戏实拍帧 `outputs/v8/clipB/1360x780.8.7.png`，与 `components/portfolio/rider.png` SHA-256 一致，为 `29c65179be9e68beafa235a81eb614cc037a92fd8281ca6a86e9b19f840ea7f8`，页面由各自 CSS 取景。

## 人工复查路径

1. 打开 `/?space=portfolio&view=show&work=hometown&style=cozy`，点灯、看飞览和双沙盘入口，再按「骑车赶集」拿第一件货，返回看夜景。可把 style 换成 classic、night-harbor、kinetic。
2. 切到万花琴，拨动镜面后点「手摇八音盒」，转动机芯再返回。打开「哼成纸谱」选择「试试合成示例」，确认后看纸带。通过浏览器回退，检查万花琴仍带有确认的旋律。
3. 下载路书、乐器和产品方案。断网后打开本地文件，确认昼夜切换、KML 另存、乐器试奏与展签。方案和两个原件中的产品入口在联网后使用。

自动验证使用 Chrome 的手机视口和触控模拟。未使用真机、真实麦克风、真实账户或外部服务，未核验实地路线。回到作品集保留同页同一身份的试用选择，整页刷新重新开始。用户代码评审、人工验收、生产构建和上线由主控另行跟踪。
