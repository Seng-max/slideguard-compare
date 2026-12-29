# PowerPointExport · 可选的 Windows 导图助手

只需比较图片？直接打开 SlideGuard 网页即可，不必装这个工具。

## 导出同一份 PPTX

1. 在原电脑和现场电脑准备**同一份**本地演示文稿，确保安装了 Windows 桌面版 PowerPoint。保存并关闭目标文件，只打开可信文稿。
2. 分别在两台机器双击 `PowerPointExport.exe`，选中对应的 `.pptx` 文件。也可将文件直接拖到 EXE 上。
3. 源文件旁会生成一个新的 `SlideGuard-日期-时间` 目录。把两侧的 PNG 都带回同一台电脑，打开 `SlideGuard.html`，在 A 和 B 分别选中一整组 PNG。

助手调用 PowerPoint 的[只读打开](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.presentations.open)和[逐页导出](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.slide.export)，不另存或改写 PPTX。按原始宽高比导出、长边固定 1920 像素。若有隐藏页也会导出，分享前请检查。文件名如 `SG-1a2b3c4d5e6f-0001.png`，中间是原始文件 SHA-256 的前 12 个十六进制字符，最后是页号；只用于提醒你识别不同副本，不是完整性证明。仅修改元数据后重新保存，短标识也可能改变。

## 命令行

在解压后的目录运行；指定的输出目录必须是**尚不存在**的本机目录。GUI 程序在 PowerShell 中用 `Start-Process -Wait` 等待结束。

```powershell
$run = Start-Process -FilePath .\PowerPointExport.exe -ArgumentList '"D:\Talk\Talk 1.pptx" "D:\Talk\PNG-A"' -Wait -PassThru
$run.ExitCode
```

退出码：`0` 完成，`1` 出错，`2` 取消。助手不会覆盖已有目录，也不会主动删除文件。中途停止时，部分结果可能仍留在同级的 `.partial-` 临时目录中，不要拿它当完整结果。

## 限制与构建

- 标准 `.pptx`、1–300 页。加密文件、含宏文档、依赖外链素材等情形，请在演示软件中检查后手动「另存为 PNG → 所有幻灯片」。普通超链接不会被点击。助手开启目标文稿前将[自动化宏设置](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.application.automationsecurity)设为禁用，并在打开操作结束后恢复原值。
- PowerPoint 首次启动、需要修复文件或受保护视图提示时，请先在 Office 中处理。无需改变 Office 的安全设置。两台机器尽量使用相同导出方式。
- 源码构建：Windows 10/11、.NET Framework 4.8。运行 `windows\build.cmd`，输出位于同目录的 `PowerPointExport.exe`。编译不需要 Office，导出时需要已安装且可用的桌面 PowerPoint。
