# 010 T07G · 故事村动物骨架

## 目标和取舍

Khronos glTF Validator 2.0.0-dev.3.10 对公开驴和柴犬分别报告 SKIN_SKELETON_INVALID。原件指定 Body 为全部关节的公共根，实际该处与腿部约束并列于 AnimalArmature。另两条警告指出蒙皮网格本地变换和父节点变换在 glTF 中不生效。目标是在通用工具中正确导入，保留故事村已有动作与尺寸。选择在素材预处理阶段一次修正。浏览器加载仍使用原生 glTF。

## 契约与两轮核对

1. scripts/prepare-hometown-models.py 从固定来源读取 CC0 文件。仅两种动物重设共同祖先，移除原先指向 Body 的声明，把蒙皮网格直接放入场景并去掉不生效的局部 TRS。关节次序、逆绑定矩阵、几何数据、各动画通道与材质不变。源图或节点上的动画约束变化时停止，禁止按固定数字猜节点。其余模型字节不变。同步 fair/models 的 Donkey.glb、ShibaInu.glb 和 SOURCES.txt。
2. 复核 fair/models.mjs 的 loadVillageModels 和 actor，valley.mjs 中动物的尺寸、居中、克隆和动画，files.mjs 线上路径及离线地址，scripts/build-hometown-kiosk.mjs 对来源与 ZIP 的校验，scripts/showcase 和既往交付版本。构建重新生成站内展台，既往独立发行包保留版本摘要。模型未列在 asset-pack 中。无 API、数据表、游戏存档、路网、身份或用户行为记录变化。

## 检查清单

- [x] tests/hometown-fair.test.mjs 以整张图验证每个关节可由声明根到达，蒙皮网格放于场景根且无无效变换，必要动作存在。
- [x] 用固定 CC0 原件重建，比较二进制和模型散列。Khronos 校验、游戏自身的加载、克隆、走路进食待机对比。两个动物均应有实际位移，世界顶点差低于 0.00001 场景单位。
- [x] 重新打包，使用桌面与移动尺寸检查离线展台。Node、TypeScript 通过，本机结果见 [T07G](TEST-RECORD.md)。托管状态、第三方编辑器导入和真机观察另列。
