# RelGraph · 大观园 Astra

Actions → Garden Astra → relgraph-garden-astra.zip

```sh
cd preview
python3 -m http.server 4173 --bind 127.0.0.1
```

http://127.0.0.1:4173/ · WebGL 2

从分支构建（ZIP 已编译）：

```sh
node astra.cjs
cd preview && npm install && npm run build
```

## 精修说明
原位斜向院界内重建潇湘馆主屋、门房、偏屋、临水折墙及水沟；竹丛、石岸、瓦垄、廊架均程序化生成。底图、地点和导出接口不变。截图见 screenshots/astra-*。自动检查不代替人工检查穿插与遮挡。

Chromium 自动检查：基线及精修版均完成拖动和滚轮画面变化、三处标记点击与标题和画面变化、全域切换和全园按钮状态检查。未验证裸建筑射线拾取、移动端或人工视觉还原度。

## 第二轮 · 日光与动线
本分支 preview 已编译，直接启动即可。第一轮构建使用的基准为 25e6e80。保留院界、锚点、坐标变换和原交互。新增园路支线接至 (420,853)，墙外缓坡、窄岸和局部浅水为渲染层补景，不回写底图。增加檐板、椽头、柱础、踏步、石木材质、冠层及大观楼重檐。新增资源均为程序化生成。水光为近似表现，非实时平面反射。入口视图：打开 http://127.0.0.1:4173/#entrance 后选潇湘馆。

第二轮实测：Chrome 拖动、滚轮、三处标记和标题及画面变化、近景旋转、全域切回全园通过。screenshots/daylight-{garden,xiaoxiang,entrance}.png 为本轮截图；first-* 为第一轮。未测试移动端。
