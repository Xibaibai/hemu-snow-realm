# 禾木村地图资料

本资料为公开页面查询快照，未经现场测量或营业状态核实。查询日期以地图页显示的北京时间为准。

## 文件

- **地图.html** 可直接离线打开。支持缩放、拖动、搜索、村区、类别和来源筛选。地图上可单独开关公交站点，并查看线路站序。
- **osm-raw.json** 从 Overpass 下载的 OpenStreetMap 原始数据。底库时间见 `osm3s.timestamp_osm_base`。
- **osm-hemu.geojson** 为 WGS84 矢量要素，可用 GIS 软件打开。
- **game-reference.json** 为裁剪到查询范围的局部米制矢量，x 向东，z 向南。没有高程数据。
- **businesses.json** 保存原有商家快照。**additional-businesses.json** 保存前次新增的高德和携程记录。**research-businesses.json** 保存本次补充的携程、OpenStreetMap 和其他公开页面记录。**restaurant-research.json** 保存本轮从高德周边搜索及携程禾木餐馆列表补录的餐饮点。**business-map-points.json** 保存合并后的展示数据和估算坐标。
- **transit.json** 保存景区环线公交的公开线路记录、来源和有来源坐标的站点。
- **query.overpass** 保存底图查询条件。范围为西 87.410、南 48.563、东 87.475、北 48.599。

## 商家资料

本次合并 115 条商家及服务点记录，85 条具有可展示坐标。来源含高德地图、携程、OpenStreetMap、永安旅遊和公开报道或游记。部分住宿与其餐厅分别记录，可能位于同一院落。新村、老村和入口服务区依据公开地址、名称或介绍判断，无法确认的归入村区未确认。历史游记或新闻条目已标注核实提示，不能视为实时营业目录。

平台坐标保留在各记录的 `sourcePosition` 中。高德 GCJ-02、百度 BD-09 与 OSM 的 WGS84 不同。展示点使用非官方近似换算，不能用于测绘或精确导航。高德页面坐标被脱敏的条目只保留地址和链接。名单仍可能遗漏商户，营业状态尚未核实。

## 公交线路

线路记录依据 2025 年游客发布的村内 1、2、3 路站序，以及 2026 年 1 月交通攻略中的另一种环线和新村往返描述。不同来源对线路编号和站点顺序存在差别，因此分别保存来源版本，不拼接成实时官方线路。公开资料没有可靠班次表，运行季节、站点和是否合并发车均请以禾木景区现场公告为准。

当前收录 5 份线路记录和 8 个高德站点坐标。无可靠坐标的站名会保留在站序列表里并标明待核实，地图不为这些站点猜测位置。进村区间车、村内环线和雪场接驳属于不同服务，雪场接驳没有混写到村内公交线路。

## 来源与许可

底图 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。下载使用 [Overpass API](https://overpass.openstreetmap.fr/) 的公开接口。公开使用衍生数据库时请核对署名及共享要求。

商家来源链接保存在各条记录中。网页内容、照片和商标的权利归各权利人。商业游戏使用店名、标识或底图前需核对相关许可及适用的地图规定。

## 更新

先备份当前快照。以下命令会重新查询已列出的携程页面并重建离线地图。页面结构变化可能导致坐标缺失。

```powershell
node map-data/hemu/collect-coordinates.mjs
node map-data/hemu/collect-restaurant-coordinates.mjs
node map-data/hemu/collect-extra-coordinates.mjs
node map-data/hemu/collect-extra-coordinates.mjs research-businesses.json
node map-data/hemu/build-map.mjs
```

公交及公开游记记录需人工核对更新。底图更新可用 Overpass 执行 `query.overpass`，确认返回包含 `elements` 的完整 JSON 后替换 `osm-raw.json`，再运行构建脚本。游戏地图的「禾木实景资料」标签页读取生成的地图。更新后在项目根目录运行 `npm run build` 以刷新离线游戏，冒险场景的布局单独维护。
