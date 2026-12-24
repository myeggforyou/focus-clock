using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace FocoEstudos;

/// Casca nativa: serve a interface só para este PC, grava os dados em disco,
/// mostra avisos do Windows e abre a janela do programa.
static class Program
{
    static string dataDir = "";
    static string token = "";
    static int port;
    static readonly object fileLock = new();
    static NotifyIcon? tray;
    static Control? ui;
    static Process? browser;
    static Flutuante? flutuante;
    static readonly System.Collections.Concurrent.BlockingCollection<string> comandos = new();
    static CancellationTokenSource espera = new();

    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);

    [STAThread]
    static void Main(string[] args)
    {
        string? Arg(string n) { int i = Array.IndexOf(args, n); return i >= 0 && i + 1 < args.Length ? args[i + 1] : null; }
        if (Arg("--marcar-atalho") is string lnk) { Identidade.MarcarAtalho(Path.GetFullPath(lnk)); return; }
        bool headless = args.Contains("--sem-janela");
        dataDir = Path.GetFullPath(Arg("--dados") ?? Path.Combine(AppContext.BaseDirectory, "..", "dados"));
        Directory.CreateDirectory(dataDir);

        // Uma instância por pasta de dados: abrir de novo só traz a janela para a frente.
        string id = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(dataDir.ToLowerInvariant())))[..16];
        using var mutex = new Mutex(true, "FocoEstudos-" + id, out bool first);
        using var wake = new EventWaitHandle(false, EventResetMode.AutoReset, "FocoEstudosAbrir-" + id);
        if (!first) { wake.Set(); return; }

        token = headless ? Arg("--token") ?? "" : "";
        if (token == "") token = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
        port = int.TryParse(Arg("--porta"), out int p) ? p : FreePort();

        var listener = new HttpListener();
        listener.Prefixes.Add($"http://localhost:{port}/");
        listener.Start();
        new Thread(() => Serve(listener)) { IsBackground = true }.Start();

        ApplicationConfiguration.Initialize();
        ui = new Control(); _ = ui.Handle;
        if (!headless)
        {
            tray = new NotifyIcon
            {
                Icon = new Icon(Path.Combine(AppContext.BaseDirectory, "icone.ico")),
                Text = "Foco Estudos", Visible = true,
                ContextMenuStrip = new ContextMenuStrip()
            };
            tray.ContextMenuStrip.Items.Add("Abrir", null, (_, _) => Activate());
            tray.ContextMenuStrip.Items.Add("Sair", null, (_, _) => { try { browser?.CloseMainWindow(); } catch { } });
            tray.MouseClick += (_, e) => { if (e.Button == MouseButtons.Left) Activate(); };
            tray.BalloonTipClicked += (_, _) => Activate();
            new Thread(() => { while (wake.WaitOne()) ui.BeginInvoke(Activate); }) { IsBackground = true }.Start();
            if (!OpenWindow()) { tray.Visible = false; return; }
        }
        Application.Run();
        if (tray != null) { tray.Visible = false; tray.Dispose(); }
        listener.Stop();
        GC.KeepAlive(mutex);
    }

    static int FreePort()
    {
        var l = new TcpListener(IPAddress.Loopback, 0); l.Start();
        int p = ((IPEndPoint)l.LocalEndpoint).Port; l.Stop(); return p;
    }

    static string? FindBrowser()
    {
        string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        const string c = @"Google\Chrome\Application\chrome.exe", e = @"Microsoft\Edge\Application\msedge.exe";
        return new[] { Path.Combine(pf, c), Path.Combine(pf86, c), Path.Combine(local, c), Path.Combine(pf86, e), Path.Combine(pf, e) }
            .FirstOrDefault(File.Exists);
    }

    static bool OpenWindow()
    {
        string? exe = FindBrowser();
        if (exe == null)
        {
            MessageBox.Show("O Foco Estudos usa o Google Chrome ou o Microsoft Edge para desenhar a janela, e nenhum dos dois foi encontrado.", "Foco Estudos");
            return false;
        }
        var psi = new ProcessStartInfo(exe) { UseShellExecute = false };
        foreach (string a in new[] {
            $"--app=http://localhost:{port}/#{token}",
            // Perfil próprio: não toca no histórico, nas contas nem nas extensões do navegador da pessoa.
            $"--user-data-dir={Path.Combine(dataDir, "janela")}",
            "--window-size=1280,820", "--no-first-run", "--no-default-browser-check", "--disable-sync",
            "--disable-extensions", "--disable-background-mode",
            // Sem isto o cronômetro atrasa quando a janela está minimizada.
            "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
            "--disable-backgrounding-occluded-windows", "--disable-features=CalculateNativeWinOcclusion,Translate",
            "--autoplay-policy=no-user-gesture-required" }) psi.ArgumentList.Add(a);
        browser = Process.Start(psi);
        if (browser == null) return false;
        new Thread(() => Identidade.Vigiar(browser)) { IsBackground = true }.Start();
        new Thread(() => { browser.WaitForExit(); Thread.Sleep(300); ui!.BeginInvoke(Application.ExitThread); }) { IsBackground = true }.Start();
        return true;
    }

    static void Flutuar(EstadoFlutuante? e)
    {
        if (e == null) { flutuante?.Hide(); return; }
        flutuante ??= new Flutuante(dataDir, a =>
        {
            if (a == "fechar") flutuante!.Hide();
            if (a is "abrir" or "reiniciar") Activate(); // reiniciar pede confirmação na janela principal
            comandos.Add(a);
        });
        flutuante.Atualizar(e);
        if (!flutuante.Visible) flutuante.Show();
    }

    static void Activate()
    {
        try
        {
            browser?.Refresh();
            IntPtr h = browser?.MainWindowHandle ?? IntPtr.Zero;
            if (h == IntPtr.Zero) return;
            if (IsIconic(h)) ShowWindow(h, 9);
            SetForegroundWindow(h);
        }
        catch (InvalidOperationException) { }
    }

    static void Serve(HttpListener l)
    {
        while (l.IsListening)
        {
            HttpListenerContext ctx;
            try { ctx = l.GetContext(); } catch { return; }
            ThreadPool.QueueUserWorkItem(_ =>
            {
                try { Handle(ctx); }
                catch (Exception ex) { try { Reply(ctx, 500, "text/plain", Encoding.UTF8.GetBytes(ex.Message)); } catch { } }
            });
        }
    }

    static void Reply(HttpListenerContext c, int code, string type, byte[] body)
    {
        c.Response.StatusCode = code;
        c.Response.ContentType = type;
        c.Response.Headers["Cache-Control"] = "no-store";
        c.Response.Headers["X-Content-Type-Options"] = "nosniff";
        c.Response.Headers["Content-Security-Policy"] = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'";
        c.Response.ContentLength64 = body.Length;
        c.Response.OutputStream.Write(body);
        c.Response.Close();
    }

    static void Handle(HttpListenerContext c)
    {
        var rq = c.Request;
        string path = rq.Url!.AbsolutePath;
        if (rq.UserHostName != $"localhost:{port}") { Reply(c, 403, "text/plain", []); return; }

        if (path.StartsWith("/api/"))
        {
            // O token impede que outros sites abertos no PC leiam ou gravem os dados.
            byte[] sent = Encoding.UTF8.GetBytes(rq.Headers["X-Token"] ?? "");
            if (!CryptographicOperations.FixedTimeEquals(sent, Encoding.UTF8.GetBytes(token))) { Reply(c, 403, "text/plain", []); return; }
            string body = "";
            if (rq.HttpMethod == "POST") { using var r = new StreamReader(rq.InputStream, Encoding.UTF8); body = r.ReadToEnd(); }

            if (path == "/api/dados" && rq.HttpMethod == "GET") { Reply(c, 200, "application/json", Load()); return; }
            if (path == "/api/dados" && rq.HttpMethod == "POST")
            {
                using (var d = JsonDocument.Parse(body))
                    if (d.RootElement.ValueKind != JsonValueKind.Object || !d.RootElement.TryGetProperty("tasks", out _)) { Reply(c, 400, "text/plain", []); return; }
                Save(body); Reply(c, 200, "application/json", "{}"u8.ToArray()); return;
            }
            if (path == "/api/aviso" && rq.HttpMethod == "POST")
            {
                using var d = JsonDocument.Parse(body);
                string t = d.RootElement.GetProperty("titulo").GetString() ?? "", m = d.RootElement.GetProperty("texto").GetString() ?? "";
                if (tray != null) ui!.BeginInvoke(() => tray.ShowBalloonTip(6000, t == "" ? "Foco Estudos" : t, m == "" ? " " : m, ToolTipIcon.None));
                Reply(c, 200, "application/json", "{}"u8.ToArray()); return;
            }
            if (path == "/api/flutuante" && rq.HttpMethod == "POST")
            {
                var est = body == "null" ? null : JsonSerializer.Deserialize<EstadoFlutuante>(body);
                ui!.BeginInvoke(() => Flutuar(est));
                Reply(c, 200, "application/json", "{}"u8.ToArray()); return;
            }
            if (path == "/api/comandos" && rq.HttpMethod == "GET")
            {
                // Só a espera mais recente vale: uma página recarregada não perde cliques para a anterior.
                var esta = new CancellationTokenSource(); Interlocked.Exchange(ref espera, esta).Cancel();
                string? cmd = null; try { comandos.TryTake(out cmd, 20000, esta.Token); } catch (OperationCanceledException) { }
                Reply(c, 200, "application/json", JsonSerializer.SerializeToUtf8Bytes(cmd)); return;
            }
            Reply(c, 404, "text/plain", []); return;
        }

        string root = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "web")) + Path.DirectorySeparatorChar;
        string file = Path.GetFullPath(Path.Combine(root, path == "/" ? "index.html" : Uri.UnescapeDataString(path[1..])));
        if (!file.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !File.Exists(file)) { Reply(c, 404, "text/plain", []); return; }
        string type = Path.GetExtension(file) switch
        {
            ".html" => "text/html; charset=utf-8", ".css" => "text/css; charset=utf-8",
            ".js" => "text/javascript; charset=utf-8", ".svg" => "image/svg+xml", _ => "application/octet-stream"
        };
        Reply(c, 200, type, File.ReadAllBytes(file));
    }

    static string DataFile => Path.Combine(dataDir, "dados.json");

    static byte[] Load()
    {
        lock (fileLock)
        {
            if (!File.Exists(DataFile)) return "null"u8.ToArray();
            byte[] b = File.ReadAllBytes(DataFile);
            try { using var _ = JsonDocument.Parse(b); return b; }
            catch (JsonException)
            {
                // Arquivo danificado: guarda como está e volta para a cópia mais recente.
                File.Copy(DataFile, Path.Combine(dataDir, $"dados-danificado-{DateTime.Now:yyyyMMdd-HHmmss}.json"));
                foreach (string f in Directory.GetFiles(dataDir, "copia-*.json").OrderDescending())
                {
                    b = File.ReadAllBytes(f);
                    try { using var _ = JsonDocument.Parse(b); return b; } catch (JsonException) { }
                }
                return "null"u8.ToArray();
            }
        }
    }

    static void Save(string json)
    {
        lock (fileLock)
        {
            // Uma cópia por dia, com as 14 mais recentes mantidas.
            string bak = Path.Combine(dataDir, $"copia-{DateTime.Now:yyyy-MM-dd}.json");
            if (File.Exists(DataFile) && !File.Exists(bak))
            {
                File.Copy(DataFile, bak);
                foreach (string f in Directory.GetFiles(dataDir, "copia-*.json").OrderDescending().Skip(14)) File.Delete(f);
            }
            string tmp = DataFile + ".tmp";
            using (var fs = new FileStream(tmp, FileMode.Create)) { fs.Write(Encoding.UTF8.GetBytes(json)); fs.Flush(true); }
            File.Move(tmp, DataFile, true);
        }
    }
}
