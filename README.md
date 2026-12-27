# 禾木雪境 4.3 · 冬日流光

以禾木村为原型的第三人称风格化 3D 开放世界网页游戏。根目录为当前版本源码。

## 直接游玩

双击 [离线游戏](dist/index.html)，使用支持 WebGL 2 的桌面浏览器。根目录的 [入口](index.html) 也会跳转至游戏。商户来源链接需要联网。存档保存在浏览器本地。

## 操作

| 操作 | 按键 |
| --- | --- |
| 行走、跑步 | WASD、Shift |
| 镜头、缩放 | 拖动、滚轮 |
| 地图与商铺、互动 | M、E |
| 选择公交线路 | 1 / 2 / 3 |
| 冰、火、雷、风及其他技能 | R / F / T / U / I / O |
| 剑击、天气、时段、画质 | J、C、N、F2 |

在站点选择线路后按 E 上车。车上打开地图可预约站点。搜索店名或门牌后可指路。河岸施放 R 可搭建临时冰桥，T 可在冰面导电，F 可融冰。滑雪场接驳站可前往缆车，Q 换线，E 上山。

## 4.3 画面与河流

角色可直接进入河水，水阻和河流流向会影响移动。入水会产生水花和波纹，移动会留下尾迹。河面使用菲涅尔反射、屏幕空间反射与折射，河底焦散由太阳光穿过波面后的前向折射光线生成。岸边的湿润程度与水线高度相关。晴天和日照较强时焦散更明显。

全图增加了随时间和天气变化的天空光晕与云层、低空薄雾、地表微细节和建筑材质变化，并按实际降雪量更新雪粒子。F2 可切换画质。反射与折射使用屏幕空间数据，屏幕外的物体会回退到天空反射。河流水动力使用局部二维波动近似。

## 地图与资料

街道、河道和建筑轮廓 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，适用 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。衍生地图数据随 `game-reference.json` 和 `hemumap.json` 提供，并按相同许可提供该地图数据库。

村区按约 42% 距离缩尺，采用程序化建筑和地形。95 条道路要素、1,088 个建筑轮廓中生成 1,041 栋实例建筑。125 条商户及服务记录中，85 条有估算坐标，7 条依靠附近地标，33 条仅供检索。入口、站位、价格和互动均有游戏化处理。资料来源见 `business-map-points.json`、`prepare-map.mjs` 和 `transit.json`。请勿用于现实导航。

## 开发

需要 Node.js 18 或更新版本。

```powershell
npm install
npm run dev
```

开发服务默认在本机 5173 端口。构建离线文件可运行 `npm run build`。生成的文件为 `dist/index.html`。

测试需要 Chrome 或 Chromium。将环境变量 `BROWSER_PATH` 设为浏览器可执行文件的绝对路径，然后运行 `npm test`。测试覆盖地图与商户入口、公交预约、冰面交互、元素技能、委托和滑雪返村。

核心逻辑位于 `main.js`、`valley.js`、`landscape.js`、`bus.js`、`atlas42.js` 和 `weather42.js`。水面模拟与光学位于 `water.js`，环境和材质位于 `atmosphere.js`。地图准备使用 `prepare-map.mjs`，离线打包使用 `build.mjs`。

水面数值测试使用 `node water-test.mjs`，浏览器涉水及着色器测试使用 `node water-browser.cjs`。
