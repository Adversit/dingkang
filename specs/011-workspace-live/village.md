# 011 · 飞览村落补景

2026-12-26 北京时间，分支 `codex/v7-games`。11:57 执行 `specify --version` 为 0.10.2，执行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 指向 011-workspace-live 并列出 tasks.md。按 Spec Kit 规格、计划、任务和清单模板，在开发前承接 [增补计划第 1 项](next.md)。

## 故事和方案

沿路飞览或放纸鸢时，希望透过瓦脊、院门与晾晒的作物看出沿路村庄的起伏和生活气息。切回全程沙盘，仍按资料状态辨认建筑。保留已有白色低模，给适合居住尺度的轮廓加灰砖外皮、屋面与小件。坡屋面沿实有的长檐布置分坡、收脊，平顶保留折角和凹口。窗格和屋门复用本项目原有绘制。补景只作游戏美术表现。

## 契约与边界

1. **单一来源**。第一遍核对 index、game、fair/geo.loadAtlas、corridor/main → scene.sculpt → relief.makeRelief → cropHouses。地形取 XKT1 的 groundAt，坐标为向东 X、向南 Z 与向上 Y，单位米。原始轮廓、两类高度、道路和水面复核标记始终由 geo-data.checkBuildings、geo-buildings.buildingProfile 决定。当前裁剪后 2846 条，其中有高度的有效屋舍 1797、复核面 173、缺高度示意 876。材料说明见 public/apps/xilizhuang-koutou/data/FOOTPRINTS.txt。所有补景尺寸、纹理与生活小件都是示意，不写入原件或导出。
2. **输入输出**。`makeVillage(homes,groundAt)` 同步返回可独立显隐、可挂场景的 THREE.Group。仅取两种高度均缺失、来源 supplement 且 buildingProfile 标为 schematic 的轮廓，再按进深、面积、宽长比和坡度筛选。用确定种子分配深浅青瓦、少量烧瓦和砖灰，门和晾晒物依屋面方向放置。用真实地形沿边采样，薄外饰和檐口与原低模错开，不产生共面闪烁。按空间格和材质合批，复用 geo-buildings-paint 的纹理，不启动帧循环，不逐屋创建场景对象。主控在 relief 首次进入空中模式创建，切换可见性，退出交给 releaseScene。
3. **文件**。只新增 public/apps/xilizhuang-koutou/corridor/village.mjs、tests/v9-village.test.mjs 和本文。临时验收脚本 work/v9/village，本地证据 outputs/v9/village。主控负责 relief、scene、路标、打包和全局集成。
4. **保留和删除**。第二遍复核 geo-data、geo-buildings、geo-buildings-paint、geo-grove、route、files、离线资源入口、releaseScene、hometown-footprints-render 与 v9-corridor 用例。无旧路径删除。原沙盘、平面回退、标注、路网、路线里程、旧入口与真实或估算高度全部保留。无接口、用户存档、数据库、日志、账号或迁移变化。
5. **验收**。下列清单独立检查。预算按本次 2846 条裁剪结果，补景覆盖至少 650 条可用屋舍，新增低于 60000 个三角面、100 个静态批次和 4 张纹理，资源由 releaseScene 统一释放。实测记录构造耗时、批次和释放，单次构造耗时不作为帧率。
6. **失败**。无补层或没有合格地块返回空组，不分配纹理。水体、道路、细条、已带任一种高度、非补层来源或坡度超限保持原貌。采样出现非有限数时明确报错，避免损坏几何。无 WebGL 时沿用主控的平面路径。未接入时用 Playwright 路由在单个测试页内挂接，注明与正式集成的区别。

## 清单

- [x] V01 阅读两遍调用链、原件说明、几何判定、绘制和销毁，统计实际输入。
- [x] V02 用合成轮廓和实际裁剪数据验证复核排除、输入不变、地形贴合、朝向和稳定性。
- [x] V03 合批、屋面与生活细节实现，记录面数、资源和销毁结果。
- [x] V04 在桌面与手机仿真中核对沙盘、沿路飞览和纸鸢的显示与返回，保存截图。
- [x] V05 核对文件边界、UTF-8 回读，写明验收结论和未验证项。

## 验证记录

- 12:01 先写 tests/v9-village.test.mjs，首次 `node --test tests/v9-village.test.mjs` 因目标模块尚未创建而失败。12:02 首次实现后，合成场景通过，实际轮廓发现 288 个法线为零的顶点。定位到实测轮廓投影接近 ±1 的舍入偏差，在 Float32 下产生退化山墙。改用 frame.outline 已标记的 v=0 屋脊，其余檐口等高。
- 12:02:26 同命令四项通过。实际补景 747 栋，536 个坡屋顶，211 个平屋顶，725 处院门。初版新增 75 个批次、3 个共享材质、2 张纹理，44786 个三角面，几何属性和索引 3131510 字节。该轮本机 Node 构造耗时 122.4 ms。已对空集、缺失高度、既有高度、路水交叠、窄条、陡坡、旋转屋脊、凹形天井、非有限采样和资源只释放一次进行检查。
- 12:04:29–36 运行 `python -X utf8 -u work/v9/village/live.py`，Playwright 使用 Chrome 159.0.8154.113，在本页拦截 relief 临时挂接，源文件未改。登录态使用空访客，首次脚本遗漏 userId 字段，修正为 null 后通过。1440×900 鼠标键盘、390×844 触摸与减弱动画仿真分别构造 36.5、37.6 ms。沙盘无补层，进入飞览创建一次，滑杆选里程，切换纸鸢并移动，切回沙盘后再次飞览复用同一组，原房屋全程可见。退出两端均释放 80/80 资源，无浏览器异常。截图和运行记录见 outputs/v9/village，初次为测试页模拟接入。12:05 对专项模块和测试运行 ESLint，退出码 0。
- 12:07–08 补入 18×2 米长边分段轮廓后，原先按最长单边筛选的断言失败。将进深下限改为面积除以轮廓最远点距离，实景另排除 21 处形状不合适的平顶轮廓。12:08:20 再跑专项四项通过，现为 726 栋、536 坡顶、190 平顶和 712 处院门。墙脚每段取 21 点对照真实地形，全部位于地下 0 至 0.75 米。用 `work/v9/village/detail.py` 在本机合成街巷与院落近景复核，分段留出门洞位置以避免窗格截断，再增加门下纸灯、烟囱压顶、分行晾晒的谷物。
- 12:09 主控已接入原生 relief，临时脚本改为只读出场景、计时和截图对照显隐。两端沙盘、飞览、移动纸鸢、返回和 80/80 资源释放通过。12:09:59 新增纹理断言捕获 2522004 号凹形屋面后翼投影越过参考边，平顶纹理采样混入瓦片。按实际投影范围归一化，并将檐口相对轮廓的伸出量从 24 cm 收至 16 cm，避免 2522747 与 2522749 两栋相邻屋顶跨界。12:10:11 专项四项通过。另对 876 条示意轮廓每条边取 20 点发射垂直射线，76640 次采样中，命中两个不同标高屋顶（高差超过 2 cm）的数量由 2 降至 0。

## 本次交付验证

- 12:10:51 `node --experimental-strip-types --test --test-concurrency=1 tests/v9-village.test.mjs tests/hometown-footprints.test.mjs tests/hometown-footprints-render.test.mjs tests/hometown-geography.test.mjs tests/hometown-terrain.test.mjs tests/v9-corridor.test.mjs` 共 34/34 通过，含 4 项新增验证。另执行 `node node_modules/eslint/bin/eslint.js public/apps/xilizhuang-koutou/corridor/village.mjs tests/v9-village.test.mjs`，退出码 0。裁剪得到的 2846 条原轮廓完整保留，对每条边的顶点与中点用垂直射线检查，合格轮廓 726 条被完整覆盖，其他轮廓的采样点均未命中补景屋面。余下 150 条示意轮廓按面积、短边、形状和坡度筛选后保留原状。新增 53966 个三角面，位置、法线、颜色、UV 和索引共 3834760 字节。25 个区域共 75 个静态批次、3 个材质、2 张共享纹理。该轮 Node 构造 118 ms。
- 12:10 至 12:12 使用 `python -X utf8 -u work/v9/village/detail.py final` 和 `python -X utf8 -u work/v9/village/live.py` 复查。最终 Chrome 本机仿真使用主控原生 makeRelief 切换，脚本在本次页面响应中加入计时与场景读数，另外两组前后对照图临时隐藏子网格。1440×900 和 390×844 下，首次进入飞览分别构造 37.6、38.7 ms，切换晨光、暮色、高低空、里程、纸鸢转向和返回再进入时复用原组。两端均释放 80/80 资源，浏览器异常 0。数据来自各端本轮一次构造，非真机帧率。
- 本机证据在 `outputs/v9/village/`。按 `1440` 或 `390` 开头检查 `-run.json`、`-before-75.png`、`-flight-75.png`、`-dusk-75.png`、`-high-morning-75.png`、`-flight-5322.png`、`-kite.png` 和 `-return.png`。近看合成轮廓用 `study-final-street.png` 和 `study-final-garden.png`，实际游戏截图与近景样例分开保留。
- 12:12 严格 UTF-8 解码回读三个专项文件及两个临时脚本，检查编码往返、替换字符、连续问号、冲突标记和尾空格。专项三个文件均未暂存，未修改公共逻辑和原始地理数据。未做真机、全仓构建或发布。等待主控集成复审和用户手动验收。
