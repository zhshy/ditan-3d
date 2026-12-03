# 我与地坛 · 三维实景

用 Three.js r160 把史铁生《我与地坛》里的那座园子做成可走可看的网页三维场景。
方泽坛、壝墙、棂星门、坍圮的高墙、老柏、荒草、土路与车辙——**全部由代码实时生成，没有外部模型和贴图**。

![预览](preview.jpg)

---

## 打开

双击 `我与地坛-地坛三维实景.html`（Chrome / Edge / Safari 新版本）。

首次打开需要联网加载 Three.js，内置 5 个 CDN 依次重试：
`unpkg → jsdelivr → fastly → esm.sh → skypack`。

课堂投影建议起个本地服务，比 `file://` 稳：

```sh
python3 -m http.server 8080
# 浏览器打开 http://localhost:8080
```

---

## 操作

| 操作 | 作用 |
|---|---|
| 拖拽 | 环视 |
| 滚轮 / 双指捏合 | 推拉 |
| 右键拖拽 / 双指拖动 | 平移 |
| `1`–`5` | 五个章节：进园 / 祭坛 / 颓墙 / 草木 / 母亲 |
| `T` | 时辰：晨 → 午 → 暮 → 夜 |
| `W` | 天气：晴 → 雨 → 雪 → 叶 |
| `L` | 显隐引文锚点 |
| `R` | 复位视角 |
| 点标注 | 弹出原文与解读 |
| 点章节 | 同时切换时辰、机位、图层 |

车辙与脚印是两个可独立开关的图层。「五 · 母亲」会自动打开脚印：两条轨迹全程平行，从不相交。

---

## 改代码

源码被拆成 5 段，改完拼回单文件：

```sh
sh build.sh
```

| 文件 | 内容 |
|---|---|
| `src/head.html` | `<head>`、全部 CSS、界面 DOM、开场页 |
| `src/app_a.js` | 渲染器、天空、光照、程序化贴图、方泽坛、墙与门、殿堂 |
| `src/app_b.js` | 园路、车辙、脚印、柏树、荒草、蚂蚁、麻雀、尘埃、雨雪 |
| `src/app_c.js` | 时辰预设、引文锚点、章节、镜头飞行、UI 绑定、主循环 |
| `src/tail.html` | 收尾标签 |

### 常见改动对照

| 想改什么 | 去哪里 |
|---|---|
| 五个章节的机位、配文、默认时辰/天气 | `app_c.js` → `CHAPTERS` |
| 三维标注的位置、引文、解读 | `app_c.js` → `SPOTS` |
| 晨/午/暮/夜的太阳方位、雾、曝光 | `app_c.js` → `PRESETS` |
| 入场机位与动画时长 | `app_c.js` 文件末尾 `enter` 段 |
| 方泽坛尺寸、台阶级数 | `app_a.js` → `altarGroup` |
| 墙的坍圮缺口宽度 | `app_a.js` → `RUIN.gap` |
| 朱红墙 / 石板 / 黄土的质感 | `app_a.js` → `redWallTexture()`、`stoneTexture()`、`earthTexture()` |
| 柏树形态与分布 | `app_b.js` → `cypress()`、`treeSpots` |
| 草的密度、颜色、风 | `app_b.js` → `bladeGeometry()`、`GRASS_N`、`windUniforms` |
| 雨雪强度 | `app_b.js` → `weather` 段 |
| 界面配色与字号 | `head.html` → `:root` 里的 CSS 变量 |

### 调试

控制台里可以直接摸到场景：

```js
__DITAN__.scene            // 整个场景
__DITAN__.camera.position  // 相机
__DITAN__.controls.target  // 看向哪里
```

---

## 技术要点

1. **程序化贴图**：石板、朱红墙、琉璃瓦、土路、脚印都是 Canvas 2D 画出来的。`worldUV()` 按世界坐标重算 UV，所以石块在长墙和短墙上一样大，不会被拉伸。
2. **合批**：全园 60 多棵柏树合并成 2 个 draw call（树干 / 树冠）；祭坛十几个零件合并成 2 个。
3. **InstancedMesh**：1.8 万株草、330 个脚印、260 块坍砖、42 只蚂蚁都走实例化。
4. **风**：草的 `onBeforeCompile` 里往 `begin_vertex` 注入顶点位移，按实例世界坐标取相位，CPU 完全不参与。
5. **阴影缓存**：场景是静态的，`sun.shadow.autoUpdate = false`，只在光源变化时重烘一次阴影贴图。
6. **GPU 循环粒子**：雨、雪、尘埃、萤火的位移都写在顶点着色器里，每帧只更新一个 `uTime`。
7. **自写轨道控制**：约 90 行的 `OrbitLite`（球坐标 + 阻尼），每帧从相机实际位置反推，和镜头飞行共用一套状态，不会打架。

规模与开销：约 20 万三角面、130 个 draw call。
Intel UHD 630 集显 / 1440×900 约 20–40 fps；独显或 Apple Silicon 可满帧。

---

## 工具

`tool/ghpush.py` 是用 GitHub Git Data API 推送目录的小脚本（纯标准库，按 blob SHA 差分，推完自动回验）：

```sh
GH_TOKEN=ghp_xxx python3 tool/ghpush.py . owner/repo --message "update"
```

---

## 说明

- 引文出自史铁生《我与地坛》，此处仅作教学用途；正式发布请核对版本与授权。
- 场景为写意复原，形制参考地坛公园公开照片，不作测绘依据。
