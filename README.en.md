# SlideGuard

[简体中文](README.md) · [Download v0.1.0](https://github.com/Seng-max/slideguard-compare/releases/tag/v0.1.0) · [Report a bug](https://github.com/Seng-max/slideguard-compare/issues/new/choose)

Check for rendering changes before a talk. The standalone HTML needs no server or Office installation. The optional exporter does.

1. Open **SlideGuard.html** from the release or **index.html** from a source checkout. The five-page demo highlights changes on pages 1 and 3.
2. Export the same deck to PNG on the authoring computer and again on the presentation computer. Use matching settings. With Windows desktop PowerPoint, you can also run **PowerPointExport.exe** on each PC with a trusted, saved and closed PPTX. It includes hidden slides. Keep the original page numbers at the ends of filenames.
3. Add the two sets under **A** and **B**. Review **并排** (side by side), **滑动** (wipe), **热图** (heatmap) or **局部放大** (synchronized magnifier). Match page numbers first, not upload order.
4. Mark **通过** (pass) or **需修改** (needs work), add notes and choose **导出报告**. The standalone HTML report can contain slide previews, filenames and notes. Review it before sharing. Refreshing the app discards unsaved reviews.

This is a pixel check, not a rehearsal. It cannot verify animations, audio, video or projector behavior. Image compression and antialiasing can affect the results.

The UI is in Simplified Chinese. The release includes a SHA-256 file. For source builds and tests, see the commands in [README.md](README.md).
