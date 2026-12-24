using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

namespace FocoEstudos;

/// Faz a barra de tarefas tratar a janela (desenhada pelo Chrome) como Foco Estudos:
/// nome, ícone e o que abrir quando ela é fixada.
static class Identidade
{
    const string Id = "FocoEstudos.App";
    static readonly Guid Fmt = new("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3");
    static readonly Guid IidStore = new("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99");

    [StructLayout(LayoutKind.Sequential, Pack = 4)] struct Key { public Guid Fmt; public uint Pid; }
    [StructLayout(LayoutKind.Sequential)] struct Var { public ushort Vt; ushort a, b, c; public IntPtr P; IntPtr q; }

    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IStore
    {
        void GetCount(out uint n);
        void GetAt(uint i, out Key k);
        void GetValue(ref Key k, out Var v);
        void SetValue(ref Key k, ref Var v);
        void Commit();
    }

    delegate bool EnumProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("shell32.dll", PreserveSig = false)] static extern void SHGetPropertyStoreForWindow(IntPtr h, ref Guid iid, out IStore s);
    [DllImport("shell32.dll", PreserveSig = false, CharSet = CharSet.Unicode)] static extern void SHGetPropertyStoreFromParsingName(string path, IntPtr ctx, int flags, ref Guid iid, out IStore s);
    [DllImport("ole32.dll")] static extern int PropVariantClear(ref Var v);

    static string? Ler(IStore s, uint pid)
    {
        var k = new Key { Fmt = Fmt, Pid = pid };
        s.GetValue(ref k, out Var v);
        try { return v.Vt == 31 ? Marshal.PtrToStringUni(v.P) : null; } finally { PropVariantClear(ref v); }
    }

    static void Gravar(IStore s, uint pid, string texto)
    {
        var k = new Key { Fmt = Fmt, Pid = pid };
        var v = new Var { Vt = 31, P = Marshal.StringToCoTaskMemUni(texto) };
        try { s.SetValue(ref k, ref v); } finally { PropVariantClear(ref v); }
    }

    static void MarcarJanela(IntPtr h)
    {
        Guid iid = IidStore;
        SHGetPropertyStoreForWindow(h, ref iid, out IStore s);
        try
        {
            if (Ler(s, 5) == Id) return;
            Gravar(s, 2, $"\"{Environment.ProcessPath}\"");
            Gravar(s, 3, Path.Combine(AppContext.BaseDirectory, "icone.ico") + ",0");
            Gravar(s, 4, "Foco Estudos");
            Gravar(s, 5, Id); // por último: é o que faz a barra reler o resto
            s.Commit();
        }
        finally { Marshal.ReleaseComObject(s); }
    }

    /// Repete porque o Chrome cria a janela depois e pode regravar a identidade dele.
    public static void Vigiar(Process p)
    {
        for (int i = 0; !p.HasExited; i++)
        {
            EnumWindows((h, _) =>
            {
                GetWindowThreadProcessId(h, out uint pid);
                if (pid != p.Id || !IsWindowVisible(h)) return true;
                var c = new StringBuilder(64); GetClassName(h, c, 64);
                if (c.ToString().StartsWith("Chrome_WidgetWin")) try { MarcarJanela(h); } catch (Exception) { /* janela fechou no meio */ }
                return true;
            }, IntPtr.Zero);
            Thread.Sleep(i < 100 ? 100 : 1000);
        }
    }

    public static void MarcarAtalho(string lnk)
    {
        Guid iid = IidStore;
        SHGetPropertyStoreFromParsingName(lnk, IntPtr.Zero, 2, ref iid, out IStore s);
        Gravar(s, 5, Id); s.Commit(); Marshal.ReleaseComObject(s);
    }
}
