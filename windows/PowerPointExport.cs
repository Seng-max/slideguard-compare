// Optional Windows exporter for SlideGuard. Requires desktop Microsoft PowerPoint.
// This is separate from the offline pixel comparison in the web app.
using System;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Windows.Forms;
using System.Xml;
using System.Xml.Linq;

[assembly: AssemblyTitle("SlideGuard PowerPoint Export")]
[assembly: AssemblyProduct("SlideGuard")]
[assembly: AssemblyFileVersion("0.1.0.0")]
[assembly: AssemblyVersion("0.1.0.0")]

internal static class PowerPointExport
{
    private const string Caption = "SlideGuard · 导出幻灯片";
    private const string PptxType = "application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml";

    private static XDocument ParseXml(ZipArchiveEntry e)
    {
        if (e.Length > 8 * 1024 * 1024) throw new InvalidDataException("文档关系表过大。");
        var s = new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null };
        using (var input = e.Open())
        using (var xml = XmlReader.Create(input, s)) return XDocument.Load(xml);
    }

    private static string CheckDeck(string file)
    {
        if (Path.GetExtension(file).ToLowerInvariant() != ".pptx" || !File.Exists(file))
            throw new InvalidDataException("请选择保存在本机的 .pptx 文件。");
        using (var stream = File.Open(file, FileMode.Open, FileAccess.Read, FileShare.Read))
        {
            // Only standard PPTX. External hyperlinks are not followed.
            using (var contents = new ZipArchive(stream, ZipArchiveMode.Read, true))
            {
                var types = contents.GetEntry("[Content_Types].xml");
                if (types == null || !ParseXml(types).Descendants().Any(x =>
                    (string)x.Attribute("PartName") == "/ppt/presentation.xml" &&
                    (string)x.Attribute("ContentType") == PptxType))
                    throw new InvalidDataException("请先另存为标准 PowerPoint 演示文稿（.pptx）。");
                foreach (var e in contents.Entries)
                {
                    if (e.FullName.EndsWith("vbaProject.bin", StringComparison.OrdinalIgnoreCase))
                        throw new InvalidDataException("含宏的文件请在 PowerPoint 中手动导出。");
                    if (!e.FullName.EndsWith(".rels", StringComparison.OrdinalIgnoreCase)) continue;
                    foreach (var rel in ParseXml(e).Descendants())
                    {
                        if (String.Equals((string)rel.Attribute("TargetMode"), "External", StringComparison.OrdinalIgnoreCase)
                            && !((string)rel.Attribute("Type") ?? "").EndsWith("/hyperlink", StringComparison.Ordinal))
                            throw new InvalidDataException("发现外链素材，请在 PowerPoint 中确认素材后手动导出。");
                    }
                }
            }
            stream.Position = 0;
            using (var sha = SHA256.Create()) {
                return BitConverter.ToString(sha.ComputeHash(stream), 0, 6).Replace("-", "").ToLowerInvariant();
            }
        }
    }

    private static void Free(object o)
    {
        if (o != null && Marshal.IsComObject(o)) {
            try { Marshal.FinalReleaseComObject(o); }
            catch (COMException) { /* A hidden presentation may already have closed. */ }
            catch (InvalidComObjectException) { }
        }
    }

    // Keep the interactive, read-only run visible while PowerPoint is working.
    private sealed class ExportProgress : Form
    {
        readonly Label message = new Label();
        readonly ProgressBar progress = new ProgressBar();
        bool stopped;
        public ExportProgress()
        {
            Text = Caption;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MinimizeBox = true; MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            Width = 470; Height = 168;
            AutoScaleMode = AutoScaleMode.Dpi;
            message.SetBounds(20, 16, 412, 26);
            message.Text = "正在检查 PPTX 并打开 PowerPoint…";
            progress.SetBounds(20, 42, 412, 18);
            var stop = new Button { Text = "取消" };
            stop.SetBounds(338, 77, 94, 30);
            stop.Click += delegate { stopped = true; stop.Enabled = false; };
            FormClosing += delegate(object sender, FormClosingEventArgs e) {
                stopped = true; e.Cancel = true;
            };
            Controls.Add(message); Controls.Add(progress); Controls.Add(stop);
            Show();
            Application.DoEvents();
        }

        public void UpdateSlide(int done, int total)
        {
            message.Text = "已导出 " + done + " / " + total + " 页静态图片";
            progress.Maximum = total;
            progress.Value = done;
            Application.DoEvents();
            if (stopped) throw new OperationCanceledException("已取消。");
        }
    }

    private static int Export(string file, string dest, ExportProgress progress)
    {
        if (File.Exists(dest) || Directory.Exists(dest))
            throw new IOException("输出目录已存在。请换一个全新的目录，避免覆盖或混入旧文件。");
        string fingerprint = CheckDeck(file);
        var office = Type.GetTypeFromProgID("PowerPoint.Application");
        if (office == null)
            throw new ApplicationException("未找到桌面版 PowerPoint。也可以在演示软件内手动将每页另存为 PNG。");

        dynamic app = null, decks = null, deck = null, slides = null, layout = null;
        bool previouslyOpen = true;
        try
        {
            try {
                var running = Marshal.GetActiveObject("PowerPoint.Application");
                Free(running);
            } catch (COMException) { previouslyOpen = false; }
            app = Activator.CreateInstance(office);
            decks = app.Presentations;
            if (decks.Count > 0) previouslyOpen = true;
            for (int i=1; i<=decks.Count; i++) {
                dynamic openDeck = decks.Item(i);
                try {
                    if (String.Equals((string)openDeck.FullName, file, StringComparison.OrdinalIgnoreCase))
                        throw new IOException("请先保存并关闭要导出的演示文稿，或在 PowerPoint 里手动另存为 PNG。");
                } finally { Free((object)openDeck); }
            }

            // Save and immediately restore the application's original automation setting.
            int previousMode = (int)app.AutomationSecurity;
            try {
                app.AutomationSecurity = 3; // msoAutomationSecurityForceDisable
                deck = decks.Open(file, -1, 0, 0); // read-only, no new window
            } finally { app.AutomationSecurity = previousMode; }

            layout = deck.PageSetup;
            double w = (double)layout.SlideWidth, h = (double)layout.SlideHeight;
            int width = Math.Max(1, (int)Math.Round(1920 * w / Math.Max(w, h)));
            int height = Math.Max(1, (int)Math.Round(1920 * h / Math.Max(w, h)));
            slides = deck.Slides;
            int count = slides.Count;
            if (count < 1 || count > 300)
                throw new InvalidDataException("每次支持 1 至 300 页；更长的演示文稿请分批手动导出。");
            if (progress != null) progress.UpdateSlide(0, count);
            string working = dest + ".partial-" + Guid.NewGuid().ToString("N").Substring(0, 8);
            Directory.CreateDirectory(working);
            for (int i=1; i<=count; i++)
            {
                dynamic slide = slides.Item(i);
                string png = Path.Combine(working, "SG-" + fingerprint + "-" + i.ToString("D4", CultureInfo.InvariantCulture) + ".png");
                try { slide.Export(png, "PNG", width, height); }
                finally { Free((object)slide); }
                if (!File.Exists(png) || new FileInfo(png).Length < 8)
                    throw new IOException("第 " + i + " 页导出失败。");
                if (progress != null) progress.UpdateSlide(i, count);
            }
            if (CheckDeck(file) != fingerprint) throw new IOException("导出期间源文件已变化，请重试。");
            Directory.Move(working, dest);
            return count;
        }
        finally
        {
            Free((object)slides); Free((object)layout);
            try { if ((object)deck != null) deck.Close(); }
            finally {
                Free((object)deck);
                // Do not quit an instance used for other presentations.
                try {
                    if ((object)app != null && !previouslyOpen && (object)decks != null && decks.Count==0 && app.Windows.Count==0 && app.ProtectedViewWindows.Count==0)
                        app.Quit();
                } catch (COMException) { }
                Free((object)decks); Free((object)app);
            }
        }
    }

    [STAThread]
    public static int Main(string[] args)
    {
        bool interactive = args.Length < 2;
        try {
            if (args.Length > 2) throw new ArgumentException("Usage: PowerPointExport.exe [deck.pptx] [new-folder]");
            string file;
            if (interactive) Application.EnableVisualStyles();
            if (args.Length == 0) {
                using (var pick = new OpenFileDialog {
                    Title = "选择已保存、已关闭的 PPTX 文件", Filter = "PowerPoint (*.pptx)|*.pptx",
                    Multiselect = false, CheckFileExists = true, RestoreDirectory = true })
                {
                    if (pick.ShowDialog() != DialogResult.OK) return 2;
                    file = pick.FileName;
                }
            } else { file = Path.GetFullPath(args[0]); }
            string dest = args.Length==2 ? Path.GetFullPath(args[1]).TrimEnd('\\','/') :
                Path.Combine(Path.GetDirectoryName(file), "SlideGuard-" + DateTime.Now.ToString("yyyyMMdd-HHmmss"));
            if (new Uri(file).IsUnc || new Uri(dest).IsUnc)
                throw new IOException("请选择本机文件及输出目录。");
            int pages;
            using (var progress = interactive ? new ExportProgress() : null) {
                pages = Export(file, dest, progress);
            }
            if (interactive)
                MessageBox.Show("已导出 " + pages + " 页静态图片（含隐藏页）：\n\n" + dest +
                    "\n\n将整组 PNG 导入 SlideGuard 的一侧即可。",Caption,MessageBoxButtons.OK,MessageBoxIcon.Information);
            else Console.WriteLine(pages + " slides exported.");
            return 0;
        } catch (OperationCanceledException) {
            if (interactive) MessageBox.Show("已取消导出。生成的部分图片保留在 .partial- 目录中。",Caption);
            return 2;
        } catch (Exception e) {
            string msg="导出未完成，可使用 PowerPoint 自带的“另存为 PNG → 所有幻灯片”。如有部分图片，保留在 .partial- 目录中。\n\n" + e.Message;
            if (interactive) MessageBox.Show(msg,Caption,MessageBoxButtons.OK,MessageBoxIcon.Warning);
            else {
                try {
                    var output = System.Text.Encoding.UTF8.GetBytes(msg + Environment.NewLine);
                    using (var err = Console.OpenStandardError()) err.Write(output, 0, output.Length);
                } catch (IOException) { /* CLI exit code still indicates failure. */ }
            }
            return 1;
        }
    }
}
