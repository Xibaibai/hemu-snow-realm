# 禾木雪境 · 霜龙之歌

以新疆禾木村为灵感的第三人称网页动作冒险游戏。可以在雪村、河谷和林地收集冰晶，击退村口霜狼，越过木桥挑战北岸魔像，最后前往霜龙谷讨伐霜魇。

## 游玩与预览

- 双击 [离线游戏](dist/index.html)，用支持 WebGL 2 和硬件加速的浏览器打开。模型和贴图已嵌入单个 HTML。进度保存在当前浏览器，开发版与离线版的存档可能分开。
- [美术前后对比](screenshots/美术对比.html) 可以拖动分界线查看同一位置的新旧版本。
- [实机演示](screenshots/实机演示.mp4) 直接录制游戏画布和游戏音轨，隐藏了操作界面。演示依次切到村口、木桥和霜龙谷，使用测试存档定位场景。
- [动作升级实机](screenshots/动作升级实机.mp4) 展示奔跑、跳跃、闪避、连斩和怪物战斗。录像隐藏了操作界面，并使用测试存档切换场景。
- WASD 移动，拖动鼠标或按方向键调整镜头，滚轮缩放。左键或 J 连斩，空格跳跃，Shift 闪避，Q 冰法，E 火法，R 雷法。M 打开地图，H 查看指南，Esc 打开设置。性能不足时可以调低画质或关闭镜头震动。

## 模型和动作

游戏读取 `assets/` 下的 GLB。主角使用 24 根骨骼和 12 段动作，包括三段斩击、三种施法、待机、移动、跳跃、翻滚、受击和倒地。霜狼、魔像与霜龙各有 5 段动作。攻击判定控制动作进度，施法后的收势可以被下一个指令打断。

| 内容 | Blender 源文件 | 游戏模型 | 生成脚本 |
| --- | --- | --- | --- |
| 凌霜、服饰与骨骼动作 | warden.blend | warden.glb | make_hero.py |
| 冰晶长剑 | sword.blend | sword.glb | make_sword.py |
| 魔物甲壳、冠饰与护甲 | dragon-armor.blend | dragon-armor.glb | make_dragon_armor.py |
| 霜狼、魔像、霜龙及动作 | 使用上行的护甲数据 | creatures.glb | make_creatures.mjs |
| 云杉与白桦 | forest.blend | forest.glb | make_forest.py |
| 木屋及木材贴图 | cabin.blend | cabin.glb | make_cabins.py |
| 木桥与灯笼 | village-props.blend | village-props.glb | make_props.py |
| 栅栏、草穗、花楸、雪堆、木桶、柴垛、雪橇与晶核 | dressing.blend | dressing.glb | make_dressing.py |
| 冰柱 | crystals.blend | crystals.glb | make_crystals.py |
| 积雪岩石 | boulders.blend | boulders.glb | make_boulders.py |

## 实时渲染

- `sky.js` 生成远山天际线、天空和流云。`valley.js` 处理雪地、车辙、接触阴影、流动河水和薄冰。倒影根据两岸轮廓近似计算。地表纹理由 `make_surfaces.py` 生成。
- `woodland.js` 在近处加载树木模型，在远处逐级简化树干、枝杈与积雪。树木使用四档几何细节。重复的岩石和村庄道具使用实例化绘制。
- `effects.js`、`sigils.js`、`frost.js`、`inferno.js`、`tempest.js` 和 `melee.js` 生成粒子、法阵、冰晶、陨火、雷暴与剑光。`main.js`、`lens.js` 和 `audio.js` 控制灯光、调色、镜头及音效。

## 动作系统

- `hero.js` 混合待机、跑步和战斗动作，按地面高度修正腿部骨骼和脚掌倾角，并根据转向修正躯干姿势。发丝和系带使用弹簧运动。`hero-motion.js` 按速度推进跑步周期。
- `beasts.js` 为不同体型的魔物调整步频，混合移动、攻击和受击动作，并叠加躯干、翼部和尾部运动。
- `hero-motion.test.js` 检查跑步接触阶段的滑动、坡面姿势和重置。`creature-motion.test.js` 检查步频与混合权重。

## 雪地破坏

普通攻击、冰法、火法、雷法和魔物重击会在命中位置压低雪面，留下裂缝、堆雪与飞散碎屑。火法还会留下焦痕。角色和魔物会沿变形后的地面移动。痕迹在当前页面游玩期间保留，刷新页面或重新开始游戏后清除。河水、桥面和房屋周边受到保护。

`terrain-destruction.js` 管理地表位移、裂缝和碎屑，`terrain-destruction.test.js` 检查保护区域、重置和着色器接入。

## 木屋破坏

靠近木屋使用普通攻击，或朝木屋施放冰、火、雷法，可以逐步破坏局部结构。碎块受冲量和重力影响，失去支撑的部分会坠落。角色与镜头会受到剩余结构和落地碎块的阻挡。火法留下焦痕。木屋破坏状态在当前游玩期间保留，重新开始旅程或刷新后重置。

系统使用预切分的木屋网格、支撑关系和简化碰撞体进行实时近似。桥梁、围栏和其他道具目前不参与结构破坏。`building-destruction.js` 管理破坏和运动，`cabin-fracture-render.js` 保留原模型的材质与贴图。

## 开发与检查

在项目目录执行以下命令。日常开发与打包直接使用已有模型，无需运行 Blender。

```powershell
npm install
npm run dev
```

打开终端显示的本地地址。退出开发服务器后可运行下面的检查。浏览器测试使用本机 Microsoft Edge 打开离线文件。

```powershell
npm test
npm run build
npm run test:browser
```

## 重新生成模型

下面的脚本会覆盖对应的 Blender 文件、GLB 和纹理。若手工改过源文件，请先保留副本。先安装 npm 依赖，再按顺序生成木屋、桥梁、魔物护甲与骨骼模型。只改了一组模型时，可以仅执行对应脚本和依赖它的后续步骤。导出后重新运行测试和打包。

```powershell
$blender = "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"
$scripts = @("make_surfaces.py", "make_cabins.py", "make_forest.py", "make_sword.py", "make_dragon_armor.py", "make_props.py", "make_crystals.py", "make_boulders.py", "make_dressing.py", "make_hero.py")
foreach ($script in $scripts) {
    & $blender --background --factory-startup --python-exit-code 1 --python $script
    if ($LASTEXITCODE -ne 0) { throw "生成失败 $script" }
}
node make_creatures.mjs
if ($LASTEXITCODE -ne 0) { throw "生成魔物失败" }
npm test
if ($LASTEXITCODE -ne 0) { throw "测试未通过" }
npm run build
```
