# RelGraph 大观园 3D 场景交接

为《红楼梦》阅读项目 RelGraph 打磨可交互的大观园。交付目标是可以直接打开的 Three.js 园景，用户能旋转、缩放、点选院落，之后由 RelGraph 接入地点详情与原文。

## 打开现有预览

在解压目录运行下列命令，然后打开 http://127.0.0.1:4173 。预编译的场景、Three.js 和许可证已随目录提供。

```sh
cd preview
python3 -m http.server 4173 --bind 127.0.0.1
```

改完 TypeScript 后在 `preview/` 运行下列命令，刷新浏览器。安装使用 npm 上固定版本的 TypeScript 5.9.3。

```sh
npm install
npm run build
```

## 素材与代码

| 路径 | 内容 |
|---|---|
| `base-map.png`、`base-map.json` | 全域及大观园放大图、统一的地图坐标 |
| `places.csv` | 23 处地点及其 ID |
| `references/garden-linework.jpg` | 大观园原始建筑鸟瞰，参考屋顶、廊桥和地形 |
| `references/garden-overview.png` | 即梦全园图，参考灰瓦、暖木、植被、水面和日光 |
| `references/xiaoxiang-linework.jpg` | 潇湘馆线稿裁图，参考院落与建筑关系 |
| `references/xiaoxiang-overview-crop.png` | 从全园彩图裁出的潇湘馆原位参考，核对建筑朝向和入口 |
| `references/xiaoxiang-concept.png` | 以全园裁图重绘的潇湘馆高清近景 |
| `preview/src/garden-model.ts` | 场景几何、材质与院落模型 |
| `preview/src/garden-scene.ts` | 镜头、照明、交互和点选 |
| `preview/src/garden-map.ts` | 供预览运行的底图数据 |
| `screenshots/` | 全园初始视角和潇湘馆点选后的原始效果 |

## 打磨任务

1. 先打开预览。点击地图标记或列表里的潇湘馆，观察定位、院落体量及水岸关系。
2. 优先打磨潇湘馆。按全园裁图和新版近景还原院落内部。以裁图的斜俯视方向为准，主建筑纵向布置，右上为入口门房，左上为横向偏屋。保持前侧临水院墙连续。参考线稿和新版近景描绘瓦顶、木廊、院墙、竹林和临水空间。
3. 统一全园的瓦面、院墙、道路、山石、水岸、树竹和日光。保留大观园在画面里的主体地位，两府作为全域视图中的方位背景。
4. 保留全园和贾府全域、旋转缩放、点选和镜头定位。按现有坐标和 ID 建模，潇湘馆 `xiaoxiang` 是 (377, 929)，怡红院 `yihong` 是 (792, 1053)，蘅芜院 `hengwu` 是 (387, 383)。坐标以主底图左上为原点，原图 1400 × 2603 像素，x 向东，y 向南。
5. 保留 `buildGardenModel`、`toScenePoint`、`mountGardenScene` 的出入口。RelGraph 集成时通过它们载入场景并同步选中地点。新增贴图或模型随目录交付，使用相对路径。新增文件向交付说明补充来源和用途。

## 回传

- 提交修改后的完整 `preview/`，包含 TypeScript 源文件、可以直接运行的预编译文件和新增素材。提供启动命令及主要改动。
- 亲自打开浏览器，检查拖动旋转、缩放、点选三处院落、从局部切回全园。补交两张截图，一张全园初始视角，一张潇湘馆选中视角。使用 `screenshots/` 的取景做对照。
- 简述对底图的任何调整、运行验证结果和剩余问题。把返回的 `preview/`、截图和说明一并压缩。
