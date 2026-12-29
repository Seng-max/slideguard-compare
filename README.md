# SlideGuard · 放映前校样

**v0.1.0**　[单文件 HTML](https://github.com/Seng-max/slideguard-compare/releases/download/v0.1.0/SlideGuard.html) · [完整 ZIP · 含可选 Windows 导出助手](https://github.com/Seng-max/slideguard-compare/releases/download/v0.1.0/SlideGuard-v0.1.0.zip) · [发行说明与校验](https://github.com/Seng-max/slideguard-compare/releases/tag/v0.1.0) · [English](README.en.md)

**同一份 PPT，换台电脑，有哪几页变了？** 逐页检查两组实际导出图，不用在两台屏幕间反复切换。

Compare slide images exported on two different machines. A dependency-free browser tool with natural page matching, side-by-side review, a swipe slider, a thresholded heatmap and a standalone HTML report. The interface is in Simplified Chinese. No server, installation, or upload is required.

![SlideGuard：示例第 1 页的副标题在现场机下移，热图同时标出原位置和新位置](docs/preview.png)

## 先试 30 秒

下载仓库并解压，双击根目录的 **index.html**。若使用单文件版，直接打开 **SlideGuard.html**。建议使用现代 Edge 或 Chrome。

1. 启动时自动加载本机生成的 5 页示例。在默认容差 32、开启忽略散点的情况下，第 1、3 页应显示差异。
2. 在第 1 页切换到「滑动」，左右拖动，观察副标题位置；在第 3 页对比太阳是否消失。
3. 为有问题的页面选「需修改」，填写备注，点击「导出报告」。下载的 HTML 可离线打开，也可用浏览器打印成 PDF。

示例是用 Canvas 实时绘制的合成图，不是用户演示文件。每页都经过实际比对。

## 在两台电脑上导出图片

**有 Windows 桌面版 PowerPoint？** 可以直接在两台机器各运行一次发行包中的 `PowerPointExport.exe`，选择同一份已保存且关闭的 `.pptx`。它以只读方式导出各页 PNG，长边 1920 像素，包含隐藏页。导出后把两组 PNG 分别放进 A 和 B。文件名中的短标识来自输入文件；若两侧标识不同，页面和报告会提醒你先检查版本。[导出助手说明和构建方法](windows/)

也可以手动导出：

- **原机 A**：用准备交付的演示文稿，在 PowerPoint 中选择「文件 → 另存为」（部分版本为「导出 → 更改文件类型」），选择 PNG，保存到新目录。询问导出哪些幻灯片时选「所有幻灯片」。
- **现场机 B**：在实际用于放映的电脑上打开同一版本、同一份文件，用同样的方式导出到另一个空目录。确保两台电脑都已加载所需字体与外部素材。不要把原机导出的图片直接复制一份当作 B。
- **校样**：在页面的 A、B 区域分别多选全部导出图，也可以拖入图片文件。首次导入会清空示例；每次导入替换该侧全部图片。优先 PNG，保持相同的画幅及分辨率。每侧 1–300 张，每张最多 5000 万像素，建议分批处理大型图片。
- 若使用 WPS、Keynote 或其他工具，也可以在两个环境中将各页导出为独立的 PNG / JPEG。若是屏幕截图，请先去掉系统栏、边框和鼠标指针。

## 匹配和复核

| 操作 | 行为 |
| --- | --- |
| 页号匹配 | 取文件名末组阿拉伯数字，忽略前导零并规范全角字符。例如「幻灯片０２.png」对应「Slide2.jpg」。无数字则按规范化、忽略大小写后的同名文件匹配。先去掉文件名末尾的日期或分辨率。 |
| 自然排序 | 分别按文件名自然排序（第 2 页先于第 10 页），逐项配对。只适合两侧页数和顺序一致时使用；它不会自动找回中间缺失的一页。 |
| 仅待查 | 只列出有差异、比例变化、缺失、重复或读取失败且未复核的页面。已复核行会从待查列表消失，当前画面仍可继续备注。 |
| 热图 | 红色为变动像素，边框标出按变动像素数量排名前六的区域。结合并排或滑动模式确认变动原因。 |
| 局部放大 | 选中可比页面后点击「局部放大」。在上方热图点按或拖动取景框，同步查看 A、B、热图三处细节。聚焦热图后可用方向键微调、Shift + 方向键大步移动、Home 居中。倍率为采样像素的 2–8 倍；按 Esc 或「关闭」返回。 |
| 导出 | 所有组列出状态、两侧文件名和备注。成功读取且有差异、比例异常或人工要求修改的组，附 A / B / 热图缩略图。缺页、重复与损坏记录需回到原文件确认。 |

导出时不会按「仅待查」过滤。**通过**是人工结论；无明显差异不等于人工通过。无法配对或读取失败的组不能标为通过。换图或改匹配、容差、降噪设置会重新分析并清空旧复核，已有备注时会请求确认。

## 如何计算差异

1. 把两张图用白色填底，按 A 的宽高比缩放到同一采样网格，长边最多 1440 像素，不主动放大低分辨率图片。B 与 A 的宽高比相对偏差超过 0.5% 时另行标记，拉伸后的结果只作参考。
2. 任一 RGB 通道绝对差值**大于**容差时计入变化。开启「忽略散点」时，只保留 3 × 3 邻域（含自身）中至少有 4 个变化像素的位置。降低容差或关闭过滤，可检查细线、小字等微小变化。
3. 分母为采样网格总像素数，分子是过滤后的变动像素。按 24 × 24 像素分块、八方向连通合并区域，附近的变化可能被归为同一处。
4. 并非 OCR 或语义判断。JPEG 压缩、缩放、抗锯齿和颜色管理均可能产生差异；缩小和降噪也可能漏掉微小变动。报告中的图片仅供定位，最终检查应对照原图。

## 边界和隐私

- 比对网页只读图片，不直接解析 PPTX 或 PDF。可选的 Windows 助手在本机调用 PowerPoint。检查不涵盖动画、视频、声音、演讲计时、投影硬件或两边都未导出的页面。静态图也不一定等同于现场放映画面，重要演示仍需现场试播。
- 运行时不发起网络请求，不依赖 CDN，不将复核写入本地存储。刷新或关闭页面会丢失未导出的记录。请保持原图可读直到导出完成。
- 报告包含文件名、用户备注和部分页面内容，分享前请检查。报告不嵌入可执行脚本。请只处理自己信任的图片。

## 开发和测试

纯 HTML、CSS 和 JavaScript。运行网页无需构建。保留同目录的 `index.html`、`style.css`、`core.js` 与 `app.js` 即可部署为静态站点。

```sh
# 可选：使用 Node.js 22+ 打包为一个 HTML
node tools/pack.cjs SlideGuard.html

# 配对、排序、阈值、降噪、区域合并
node --test tests/core.test.cjs
```

浏览器集成测试仅在开发阶段使用 Playwright，默认启动本地 Edge。测试在浏览器内生成真实 PNG / JPEG 文件与损坏文件，验证导入、不同分辨率、缺页、重复号、备注转义、离线导出和多种视口。

```powershell
npm install --no-save --package-lock=false playwright
node tests/browser.cjs

# 可选：测试打包后的单文件
$env:APP_FILE = 'SlideGuard.html'
node tests/browser.cjs
```

设置 `BROWSER_CHANNEL=chrome` 可使用已安装的 Chrome。
