# 四季采光

[打开网页版](https://riteam.github.io/siji-caiguang/) · [查看部署记录](https://github.com/Riteam/siji-caiguang/actions/workflows/pages.yml)

每次推送到 `main` 后，GitHub Actions 自动运行测试和构建。两者通过后，GitHub Pages 发布 `dist` 中的静态网页。

观察住宅中一天和一年里的阳光。用 React、TypeScript 和 Three.js 实现，支持手机与电脑浏览器。计算和渲染在浏览器内完成。

![杭州 · 冬至上午的三室两厅](docs/preview.png)

## 先试一次

1. 选择杭州西湖区，保留默认的朝南三室两厅和上午 10:30。
2. 点击上方的播放按钮，观察冬至到夏至之间，光斑如何从沙发退向阳台。点击下方播放按钮，日期会固定，光线开始按一天的时间移动。
3. 拖动模型改变观察视角。单击模型后，拖动罗盘或角度滑杆调整客厅朝向。将房屋改为西向，观察下午的客厅。
4. 打开“采光详情”，查看方向、太阳轨迹、日出日落和客厅空房进深。点击节气名称了解对应节气的日照特点。

## 开发与构建

使用 Node.js 24 和 npm。运行以下命令后打开 Vite 打印的本地地址。

```sh
npm ci
npm run dev
```

```sh
npm test
npm run build
```

构建得到独立的 `dist/index.html`，包含脚本、样式与坐标数据。用支持 WebGL 2 的现代浏览器打开。部分浏览器会限制本地文件的定位权限，可在 localhost 或 HTTPS 环境运行，也可以手选城市。

## 网页与小程序同步开发

界面、样式和三维引擎由两端共用。运行 `npm run check:both` 验证两端，详见[微信小程序开发指引](mini/README.md)。

## 项目结构

| 文件 | 职责 |
|---|---|
| `src/solar.ts` | 北京时间、节气周期、太阳位置与昼夜颜色 |
| `src/plans.ts` | 户型、墙段、门窗、家具和客厅进深估算 |
| `src/model.ts` | 几何模型、木纹、视觉墙体与独立遮光体 |
| `src/scene.ts`、`src/shading.ts` | 正交相机、阴影、接触明暗、手势和辅助线 |
| `src/Timelines.tsx`、`src/App.tsx` | 双时间轴、互斥播放、界面状态 |
| `src/locations.ts`、`src/Panels.tsx` | 地区选择、定位、房屋设置和科普 |
| `tests/solar.test.mjs` | 太阳位置、节气日期、进深和门窗几何测试 |

[产品需求与验收标准](docs/product.md) · [第三方许可与数据来源](THIRD_PARTY_NOTICES.txt)

## 适用范围

四套住宅均为示例。画面按理想晴天表现直射阳光，忽略邻楼、树木、天气和玻璃透光率。客厅进深采用空房几何估算，家具可改变画面中的实际光斑。该工具适合观察趋势，不提供照度测量或建筑规范判定。
