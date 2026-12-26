# 禾木雪境 Windows 样板实施计划

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**目标**　在当前 Iris Xe 电脑上建立可复测的原生第三人称战斗场景，检查动作、破坏、光影和帧时间。

**架构**　Blender 离线处理模型，编辑器生成预制件和场景。战斗模拟拥有统一时钟，表现层消费事件。网页与原始资产独立保留。

**技术栈**　Blender 5.3、Unity 6000.7.1f1、URP 17.7.0、Windows x64。

## 1　模型和蒙皮

- [ ] 用 tools/unity/export_actors.py 重导 Hero、Sword、Wolf，读回 FBX 校验动画段数、握点、蒙皮和展示偏移。
- [ ] 用 tools/unity/export_scenery.py 生成木屋、林地、陈设、山景与 LOD，用 tools/unity/export_fracture.py 生成木屋支撑图、碎块和断面。
- [ ] 在 Unity/Hemu/Assets/Editor 运行三个导入器的 Prepare，确认不丢动画和材质，重新运行时不产生重复资源。

## 2　战斗和破坏

- [ ] 用 Assets/Scripts/Combat/Tests~/CheckTimeline.ps1 复测跨帧命中、冻结和连招。以固定步进驱动 Generic 动作和剑尖轨迹。
- [ ] 在 Assets/Scripts/Destruction 内共享雪地高度和碰撞分块。每次破坏后检查完整墙体阻挡、局部缺口可穿越和支撑失效。
- [ ] 在 Assets/Scripts/Effects 对照冰、火、雷与近战事件，逐帧检查实际命中前后的特效、镜头、音效和敌人状态。

## 3　平台与验收

- [ ] 将 Assets/Scripts/HemuGame.cs、Hud、World 和 Assets/Resources/Shaders 接入 Assets/Editor/HemuBuild.cs。核验暂停、失焦、复活和存档备份恢复。
- [ ] 运行 tools/unity/build.ps1。在 Windows 独立进程测试启动、三次近战、法术和场景重置，留存日志、实机截图和帧时间。
- [ ] 同一条路线分别测性能档与画质档，记录完整帧时间分布。达不到 30 FPS 时按实测瓶颈回调，重新构建复测。
- [ ] 装机验收覆盖干净安装、快捷方式启动、覆盖升级和卸载后存档保留。

所有 Assets 路径相对 Unity/Hemu。缺失编辑器、授权或实机数据时对应条目保持未验收。
