# 禾木雪境 4.4.1 冬季美术样片

这是独立资产包。场景布局为展示用途，未修改正式游戏、真实地图、原版雪山或游戏水体。网页复用游戏的 altai.jpg 与天空着色器。Blender 仅保存资产、场景、相机和照明，背景及水面着色由网页提供。

## 内容

- 12 种白桦、5 种雪松、枯树与倒木，4 种覆雪岩石、3 种岸冰、3 种雪堆。
- 木屋、双层民宿、临街商铺，3 种木栅栏。屋顶积雪、门窗、前廊和冰锥随建筑导出。
- 35 个独立近景模型位于 models，另有雪谷地表与示意水面。LOD0.glb、LOD1.glb、LOD2.glb 按近中远收纳全部 37 种模型，每个文件是共用原点的模型库。按节点名称取用，如 inn_L0。不要把整库作为一栋建筑放入场景。
- Blender 中 Z 向上，房屋正面朝负 Y，米制。layout.json 每行记录模型名、X、Y、Z、绕 Z 轴的弧度和缩放。Three.js 使用 (X,Z,-Y) 并绕 Y 轴旋转。近景模型用顶点颜色和独立暖窗材质，无外部贴图依赖。
- 打开 index.html，底栏切换机位，右上角选单查看单个资产。拖动旋转、滚轮缩放、右键平移。地表和水面固定用高精度，其他模型按距离切换。统计是当前渲染提交量，未测帧率。

## 本地构建

先在项目根目录安装 package.json 的依赖。在本目录执行以下 PowerShell 命令。Blender 5.3.1 已验证，浏览器测试需指定 Chromium 可执行文件。HEMU_OUTPUT 可改到其他输出目录。

```powershell
$env:HEMU_OUTPUT = Join-Path (Get-Location) 'output'
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --disable-autoexec --python-exit-code 1 --python make.py
node preview.mjs
node check.cjs
```

重新生成会覆盖输出目录同名文件。手工编辑工程请先另存。
