using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;

namespace FocoEstudos;

/// Estado enviado pela interface. Entre dois envios, a janela conta o tempo sozinha.
record EstadoFlutuante(string nome, string fase, string status, bool livre, double len, double decorrido);

/// Janela pequena, sem barra de título e sempre por cima das outras.
sealed class Flutuante : Form
{
    const int L = 232, A = 124; // medidas do desenho; Escala define o tamanho real
    const float Escala = .6f;
    const double Virada = 380; // duração da virada, em milissegundos
    readonly Action<string> comando;
    readonly string arquivo;
    readonly System.Windows.Forms.Timer relogio = new();
    readonly Carta min = new(new RectangleF(8, 8, 104, 108)), seg = new(new RectangleF(120, 8, 104, 108));
    readonly ToolTip dica = new();
    EstadoFlutuante e = new("", "work", "idle", false, 1500, 0);
    long recebido;
    string sobre = "";
    Point? pega;
    bool arrastou, dentro;

    /// Um cartão do relógio: guarda o número atual e o anterior enquanto vira.
    sealed class Carta(RectangleF r) { public readonly RectangleF R = r; public string Agora = "", Antes = ""; public long Inicio = -10000; }

    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int n);

    [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint a, uint b, ref int v, uint f);

    public Flutuante(string dataDir, Action<string> comando)
    {
        this.comando = comando;
        arquivo = Path.Combine(dataDir, "flutuante.txt");
        Text = "Foco Estudos, janela flutuante";
        FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; TopMost = true;
        StartPosition = FormStartPosition.Manual; AutoScaleMode = AutoScaleMode.None;
        BackColor = Color.Black; DoubleBuffered = true;
        relogio.Tick += (_, _) => Passo();
    }

    // Não rouba o foco do que a pessoa está fazendo e não aparece no Alt+Tab.
    protected override bool ShowWithoutActivation => true;
    protected override CreateParams CreateParams { get { var p = base.CreateParams; p.ExStyle |= 0x08000000 | 0x80; return p; } }
    float Z => DeviceDpi / 96f * Escala;

    protected override void OnHandleCreated(EventArgs a)
    {
        base.OnHandleCreated(a);
        int redondo = 2; DwmSetWindowAttribute(Handle, 33, ref redondo, 4);
        ClientSize = new Size((int)(L * Z), (int)(A * Z));
        Location = Posicao();
    }

    Point Posicao()
    {
        var t = Screen.PrimaryScreen!.WorkingArea; int m = DeviceDpi / 6;
        var padrao = new Point(t.Right - Width - m, t.Bottom - Height - m);
        try
        {
            var v = File.ReadAllText(arquivo).Split(',').Select(int.Parse).ToArray();
            var r = new Rectangle(v[0], v[1], Width, Height);
            // Se o monitor onde ela estava sumiu, volta para o canto.
            return Screen.AllScreens.Any(s => s.WorkingArea.Contains(r)) ? r.Location : padrao;
        }
        catch (Exception) { return padrao; }
    }

    public void Atualizar(EstadoFlutuante novo) { e = novo; recebido = Environment.TickCount64; Passo(); }
    protected override void OnVisibleChanged(EventArgs a) { base.OnVisibleChanged(a); Passo(); }

    double Decorrido => e.decorrido + (e.status == "running" ? (Environment.TickCount64 - recebido) / 1000.0 : 0);

    double Segundos => e.livre ? Math.Floor(Decorrido) : Math.Ceiling(Math.Max(0, e.len - Decorrido));

    /// Troca os números que mudaram e marca a hora do próximo desenho.
    void Passo()
    {
        long s = (long)Segundos, t = Environment.TickCount64;
        int anima = 1; if (Environment.GetEnvironmentVariable("FOCO_VIRAR") != "1") SystemParametersInfo(0x1042, 0, ref anima, 0); // respeita "Efeitos de animação" do Windows
        foreach (var (c, v) in new[] { (min, $"{s / 60:00}"), (seg, $"{s % 60:00}") })
        {
            if (c.Agora == v) continue;
            c.Antes = c.Agora; c.Agora = v; c.Inicio = Visible && anima != 0 && c.Antes != "" ? t : -10000;
        }
        Invalidate();
        bool virando = t - Math.Max(min.Inicio, seg.Inicio) < Virada, corre = e.status == "running";
        double resto = e.livre ? 1 - Decorrido % 1 : (e.len - Decorrido) % 1;
        relogio.Interval = virando ? 15 : Math.Clamp((int)(resto * 1000) + 8, 15, 1000);
        relogio.Enabled = Visible && (virando || corre);
    }

    IEnumerable<(string acao, string dica, RectangleF r)> Botoes()
    {
        yield return (e.status == "running" ? "pausar" : "play", e.status == "running" ? "Pausar" : "Começar", new RectangleF(89, 46, 54, 54));
        if (e.fase == "break") yield return ("pularpausa", "Pular pausa", new RectangleF(156, 51, 44, 44));
        else if (e.status == "paused")
        {
            yield return ("encerrar", "Concluir e registrar o tempo", new RectangleF(32, 51, 44, 44));
            yield return ("reiniciar", "Reiniciar", new RectangleF(156, 51, 44, 44));
        }
        yield return ("abrir", "Abrir o Foco Estudos", new RectangleF(156, 4, 36, 36));
        yield return ("fechar", "Fechar a janela flutuante", new RectangleF(193, 4, 36, 36));
    }

    string Em(Point p) => Botoes().FirstOrDefault(b => b.r.Contains(p.X / Z, p.Y / Z)).acao ?? "";

    protected override void OnPaint(PaintEventArgs a)
    {
        var g = a.Graphics; g.ScaleTransform(Z, Z); g.SmoothingMode = SmoothingMode.AntiAlias; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAlias;
        string rotulo = e.status == "paused" ? "PAUSADO" : e.fase == "break" ? "DESCANSO" : "FOCO";
        Desenhar(g, min, rotulo); Desenhar(g, seg, "");
        if (!dentro) return;

        // Com o mouse em cima, os números escurecem e aparecem os controles.
        using var veu = new SolidBrush(Color.FromArgb(205, 0, 0, 0)); g.FillRectangle(veu, 0, 0, L, A);
        foreach (var (acao, _, r) in Botoes())
        {
            bool h = acao == sobre, principal = r.Width > 50;
            using var fundo = new SolidBrush(Color.FromArgb(h ? 70 : principal ? 38 : 0, 255, 255, 255)); g.FillEllipse(fundo, r);
            var antes = g.Save(); g.TranslateTransform(r.X + r.Width / 2, r.Y + r.Height / 2); g.ScaleTransform(1.45f, 1.45f);
            Icone(g, acao, 0, 0, h || principal ? Color.White : Color.FromArgb(200, 200, 200)); g.Restore(antes);
        }
        using var fino = new Font("Segoe UI", 18, GraphicsUnit.Pixel); using var claro = new SolidBrush(Color.FromArgb(215, 215, 215));
        using var sf = new StringFormat(StringFormatFlags.NoWrap) { Trimming = StringTrimming.EllipsisCharacter };
        g.DrawString(e.nome, fino, claro, new RectangleF(8, 8, 148, 27), sf);
    }

    void Desenhar(Graphics g, Carta c, string rotulo)
    {
        double p = (Environment.TickCount64 - c.Inicio) / Virada;
        if (p >= 1) { Metade(g, c, c.Agora, rotulo, true, 1); Metade(g, c, c.Agora, rotulo, false, 1); return; }
        Metade(g, c, c.Agora, rotulo, true, 1); Metade(g, c, c.Antes, rotulo, false, 1);
        // A aba: primeiro a metade de cima antiga cai, depois a metade de baixo nova assenta.
        double q = p * p * (3 - 2 * p), escala = Math.Abs(Math.Cos(q * Math.PI));
        Metade(g, c, q < .5 ? c.Antes : c.Agora, rotulo, q < .5, (float)Math.Max(.01, escala));
    }

    void Metade(Graphics g, Carta c, string texto, string rotulo, bool cima, float escala)
    {
        var r = c.R; float meio = r.Y + r.Height / 2; var antes = g.Save();
        g.TranslateTransform(0, meio); g.ScaleTransform(1, escala); g.TranslateTransform(0, -meio);
        g.SetClip(cima ? new RectangleF(r.X, r.Y, r.Width, r.Height / 2 - .7f) : new RectangleF(r.X, meio + .7f, r.Width, r.Height / 2), CombineMode.Intersect);
        int luz = (int)(17 * (.45 + .55 * escala)) + 3;
        using (var fundo = new SolidBrush(Color.FromArgb(luz, luz, luz))) using (var forma = Redondo(r, 10)) g.FillPath(fundo, forma);
        int cinza = (int)((e.status == "running" ? 188 : 128) * (.5 + .5 * escala));
        using (var tinta = new SolidBrush(Color.FromArgb(cinza, cinza, cinza)))
        {
            using var n = Numeros(texto, r); g.FillPath(tinta, n);
            if (rotulo != "") { using var f = new Font("Arial", 12, FontStyle.Bold, GraphicsUnit.Pixel); g.DrawString(rotulo, f, tinta, r.X + 5, r.Bottom - 16); }
        }
        g.Restore(antes);
    }

    /// Números altos e estreitos, ajustados ao cartão mesmo com três algarismos.
    static GraphicsPath Numeros(string s, RectangleF r)
    {
        var p = new GraphicsPath(); using var fam = new FontFamily("Arial"); using var sf = new StringFormat(StringFormat.GenericTypographic);
        for (int i = 0; i < s.Length; i++) p.AddString(s[i].ToString(), fam, (int)FontStyle.Bold, 100, new PointF(i * 55.6f, 0), sf);
        using var zero = new GraphicsPath(); zero.AddString("0", fam, (int)FontStyle.Bold, 100, PointF.Empty, sf); var z = zero.GetBounds();
        float larg = s.Length * 55.6f, alt = 78, ey = alt / z.Height, ex = Math.Min(ey * .74f, (r.Width - 14) / larg);
        using var m = new Matrix(); m.Translate(r.X + r.Width / 2, r.Y + r.Height / 2 - 2); m.Scale(ex, ey); m.Translate(-larg / 2, -(z.Y + z.Height / 2)); p.Transform(m);
        return p;
    }

    static GraphicsPath Redondo(RectangleF r, float c)
    {
        var p = new GraphicsPath(); float d = c * 2;
        p.AddArc(r.X, r.Y, d, d, 180, 90); p.AddArc(r.Right - d, r.Y, d, d, 270, 90); p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90); p.AddArc(r.X, r.Bottom - d, d, d, 90, 90); p.CloseFigure();
        return p;
    }

    static void Icone(Graphics g, string a, float x, float y, Color c)
    {
        using var b = new SolidBrush(c); using var p = new Pen(c, 1.7f) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round };
        switch (a)
        {
            case "play": g.FillPolygon(b, new PointF[] { new(x - 4.5f, y - 7), new(x - 4.5f, y + 7), new(x + 7, y) }); break;
            case "pausar": g.FillRectangle(b, x - 6, y - 7, 4, 14); g.FillRectangle(b, x + 2, y - 7, 4, 14); break;
            case "reiniciar": g.FillRectangle(b, x - 5, y - 5, 10, 10); break;
            case "encerrar": g.DrawEllipse(p, x - 8, y - 8, 16, 16); g.DrawLines(p, new PointF[] { new(x - 3.5f, y), new(x - 1, y + 2.8f), new(x + 3.8f, y - 2.8f) }); break;
            case "pularpausa": g.DrawLines(p, new PointF[] { new(x - 2.5f, y - 5.5f), new(x + 3, y), new(x - 2.5f, y + 5.5f) }); break;
            case "abrir": g.DrawLines(p, new PointF[] { new(x + 1, y - 6), new(x + 6, y - 6), new(x + 6, y - 1) }); g.DrawLine(p, x + 6, y - 6, x + 1, y - 1); g.DrawLines(p, new PointF[] { new(x - 6, y + 1), new(x - 6, y + 6), new(x - 1, y + 6) }); g.DrawLine(p, x - 6, y + 6, x - 1, y + 1); break;
            case "fechar": g.DrawLine(p, x - 4.5f, y - 4.5f, x + 4.5f, y + 4.5f); g.DrawLine(p, x + 4.5f, y - 4.5f, x - 4.5f, y + 4.5f); break;
        }
    }

    protected override void OnMouseDown(MouseEventArgs m) { if (m.Button == MouseButtons.Left) { pega = m.Location; arrastou = false; } }
    protected override void OnMouseMove(MouseEventArgs m)
    {
        if (pega is Point o)
        {
            if (!arrastou && Math.Abs(m.X - o.X) + Math.Abs(m.Y - o.Y) < 6) return;
            arrastou = true; Location = new Point(Left + m.X - o.X, Top + m.Y - o.Y); return;
        }
        if (!dentro) { dentro = true; Invalidate(); }
        string s = Em(m.Location); if (s == sobre) return;
        sobre = s; Cursor = s == "" ? Cursors.SizeAll : Cursors.Hand;
        dica.SetToolTip(this, s == "" ? "" : Botoes().First(b => b.acao == s).dica); Invalidate();
    }
    protected override void OnMouseLeave(EventArgs a) { sobre = ""; dentro = false; Invalidate(); }
    protected override void OnMouseUp(MouseEventArgs m)
    {
        if (pega is not Point o) return; pega = null;
        if (arrastou)
        {
            // Não deixa a janela escapar para fora da tela.
            var t = Screen.FromControl(this).WorkingArea;
            Location = new Point(Math.Clamp(Left, t.Left, Math.Max(t.Left, t.Right - Width)), Math.Clamp(Top, t.Top, Math.Max(t.Top, t.Bottom - Height)));
            try { File.WriteAllText(arquivo, $"{Left},{Top}"); } catch (IOException) { }
            return;
        }
        string s = Em(o); if (s != "" && s == Em(m.Location)) comando(s);
    }
}
