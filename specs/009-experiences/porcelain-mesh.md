# 009 · T58 音乐瓷的器型和模型文件

北京时间 2026-12-19 23:24。当访客把八拍旋律交给文创方，网页里的轮廓、可旋转的数字文件和讨论打样的尺寸应当对应同一件器物。设计用于概念样品。烧成收缩、釉料、坯体工艺、打印支撑及制成品用途需由实际工坊复核。

## 两轮核对

1. 入口由主控编写，复用 [Astra 万花琴](astra.md) 与 `lib/astra/instrument.ts` 的八个音级。`Lens.notes`、三个示例和分享链接均使用 0–7 的 8 个整数。几何只读取器型与音级。旋转、材质、曲速、音乐、纹理来源、用户界面及下载按钮由主控负责。
2. 核查 `package.json`、`tsconfig.json`、现有 Three 场景、`node_modules/three/examples/jsm/exporters/{GLTFExporter,STLExporter}.js`、对应类型和加载器。使用仓库已有 Three.js 0.186.0。GLTFExporter 会输出对象、几何和材质的 userData 及部分名称，直接传入舞台对象还会带出子节点和变换。STLExporter 按 matrixWorld 写坐标。需要为两种导出创建独立、无舞台状态的对象。无远端请求、浏览器存储、账号、日志和旧数据迁移。无可替代的旧模型导出路径。

## 参考与取舍

- 故宫博物院的[梅瓶](https://www.dpm.org.cn/lemmas/239389.html)、[玉壶春瓶](https://www.dpm.org.cn/lemmas/241111.html)与[官窑青釉圆洗](https://www.dpm.org.cn/collection/ceramic/226749.html)提供辨认器型的要点。取梅瓶的丰肩与短颈、玉壶春的低腹与撇口、洗的低阔轮廓和圈足。原创参数曲线，钵比该馆藏圆洗更深。无馆藏图片、扫描或复制模型。
- [glTF 2.0](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html) 使用米与 Y 轴向上，金属度贴图蓝通道、粗糙度贴图绿通道，数据贴图取线性值。[Three GLTFExporter](https://threejs.org/docs/pages/GLTFExporter.html) 支持二进制纹理和透明釉面用的清漆扩展。[Three STLExporter](https://threejs.org/docs/pages/STLExporter.html) 输出三角面，无原生单位和贴图。
- 单层 Lathe 加双面材质无法表达器壁，布尔挖空会增大运行时成本。改用一条从底部凹心经圈足、外腹、唇口、内腹到内底的连续截线，沿圆周离散扫掠，统一接缝、法线和 UV。避免重复封口三角形。

## 接口与单一来源

- `lib/porcelain/vessel.ts` 导出 `type Shape = 'plum' | 'pear' | 'bowl'`、`vessel(shape: Shape, notes: readonly number[]): THREE.BufferGeometry`。仅此函数定义形体。尺寸用 mm 设计，写入位置属性时换成 m。Y 向上，圈足接地面中心为原点。梅瓶高 0.180、玉壶春高 0.160、钵高 0.100 m。底下有浅凹，开口内有真正内底。主控负责释放旧几何。
- 外壁 U 从 0 到 1，角度 θ = 2π(u − 0.5)，x = r sin θ，z = r cos θ。+Z 对应正面 u=0.5，正面向右为 +X。V 按 y/H 映射。接缝两侧位置与法线相同，U 分别为 0 和 1。圈足外缘至唇顶用材质组 0，唇顶至内底、圈足底和下方凹心用材质组 1。原生 CanvasTexture 在 flipY=true 时画布顶部对应唇顶。
- 三次贝塞尔轮廓、法向偏移的内壁、小圆唇与实底。标称主壁厚分别约 3.6、3.6、4.8 mm。音级的平滑局部曲线改变腰线，音程与整体走向调整浅棱强度和扭转。主体变化在圈足和圆唇退至零，内外壁共享位移。花口钵另按下述八瓣规则处理。细分固定，便于每次改音重算。平底、口沿和中心扇面不得出现零面积面。
- `lib/porcelain/model-export.ts` 导出 `async glb(mesh: THREE.Mesh): Promise<Blob>` 与 `async stl(geometry: THREE.BufferGeometry): Promise<Blob>`。GLB 为 `model/gltf-binary`，只选本体的 POSITION、NORMAL、TEXCOORD_0、索引和必要的釉色 PBR 参数与画布纹理。通过新材质保留 baseColor、metalness、roughness、clearcoat，内外分组，排除环境、灯光、相机、父级、子对象、定位、名称和 userData。已印到器身的纹样作为交付物的一部分保留。STL 为 `model/stl` 二进制，坐标采用 1000 × (x, −z, y)，圈足朝下，头部写明毫米约定。使用软件导入时选择 mm。
- 无效器型、音级数量和范围直接拒绝。几何无效、贴图无法读取时向调用方返回失败，不写伪文件。导出不得改变原几何、变换、纹理和材质。无需额外依赖和渲染服务。
- 新增 `tests/porcelain-mesh*.test.mjs`、`scripts/verify-porcelain-mesh.py` 和 [验证记录](porcelain-mesh-test.md)。浏览器测试离线拦截本机资源，输出仅放忽略目录 `work/v7/porcelain/`。不启动 Vite、不执行构建、不渲染场景。

## 验收条目

- [x] PM1 三款比例、内外方向、实际高度、底面、口径与唇宽符合设计。有限属性、法线归一、正面和接缝 UV 正确，两个组完整覆盖所有索引。修改八拍能改变腰线与浅棱，同一旋律输出一致，非法输入被拒绝。
- [x] PM2 焊合相同坐标后每条无向边恰好出现两次且方向相反，所有三角形面积为正，有向体积为正。检查截线自交、壁厚、底厚与足圈接地。覆盖预设、全高全低、跳进和随机旋律，记录重算耗时和取样范围。
- [x] PM3 逐三角解析实际 STL，核验毫米、Z-up、底高和体积。GLB 真实浏览器导出再经 GLTFLoader 读回，核验米制、材质组、贴图、金属度与粗糙度、清漆、UV 和隐私标记。原网格有变换时结果一致。
- [x] PM4 运行专项 Node、独立 TS、ESLint 与浏览器结构测试，记录结果和边界。主站实时视觉、移动实机、生产部署、实际打样和用户验收分别由主控推进。

### 北京时间 23:34 花口钵

主控将第三款命名为花口钵。为保证轮廓与文案相符，从器身上段平滑进入八瓣口沿，标称口沿外半径 88 mm，径向变化不超过 ±2.8 mm。正面 +Z 为第一瓣，沿 U 增大方向依次对应八拍。每瓣的音高能微调该瓣向外的幅度，使用循环平滑插值连接。外壁、窄圆唇及内壁沿同一径向曲线移动。Y 仍为 0–100 mm，V 仍按 y/H，外壁纹样和兼容轮廓从同一几何读取。两款瓶口保持圆形。

- [x] PM5 八瓣中心与瓣间低点可辨，每拍只改变对应瓣顶。重跑厚度与朝向检验。数字文件增加 2048 × 1024 贴图回读，确认导出保持分辨率与方向。
PM1–PM5 的勾选对应独立几何和文件验收。实测条件、证据与待验项见[专项记录](porcelain-mesh-test.md)。
