using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

// The game reports the car's heading and velocity but no camera matrix.
// These anchors match the normal rear chase camera, in a 1280 x 720 frame.
internal static class Jump
{
    public const double Duration = 1.45;
    static readonly Color Ice = Color.FromArgb(46, 166, 255);
    static readonly Color Core = Color.FromArgb(236, 253, 255);
    static readonly Color Fire = Color.FromArgb(255, 83, 8);
    static float Clamp(double x) { return (float)Math.Max(0, Math.Min(1, x)); }
    static Color Tint(Color color, double opacity)
    {
        return Color.FromArgb((int)(255 * Clamp(opacity)), color);
    }

    static void Light(Graphics g, float x, float y, float w, float h, Color color, float opacity)
    {
        if (opacity <= 0) return;
        using (var path = new GraphicsPath())
        {
            path.AddEllipse(x - w, y - h, w * 2, h * 2);
            using (var fill = new PathGradientBrush(path))
            {
                fill.CenterColor = Tint(color, opacity);
                fill.SurroundColors = new[] { Tint(color, 0) };
                fill.Blend = new Blend {
                    Factors = new[] {0f, 0.13f, 0.45f, 1f},
                    Positions = new[] {0f, 0.40f, 0.74f, 1f}
                };
                g.FillPath(fill, path);
            }
        }
    }

    static void Stroke(Graphics g, PointF[] points, Color color, float alpha, float size)
    {
        using (var pen = new Pen(Tint(color, alpha), size))
        {
            pen.LineJoin = LineJoin.Round;
            pen.StartCap = pen.EndCap = LineCap.Round;
            g.DrawLines(pen, points);
        }
    }

    // Subdivide a segment into a branching electrical arc. Changing the seed
    // a few times per second keeps the corona moving without a full-screen strobe.
    static void Arc(Graphics g, PointF a, PointF b, Random rng, float opacity, bool branch)
    {
        var points = new PointF[33];
        points[0] = a;
        points[32] = b;
        for (int step = 16; step > 0; step /= 2)
        {
            for (int i = step; i < 32; i += step * 2)
            {
                var p = points[i - step];
                var q = points[i + step];
                float kick = (float)(rng.NextDouble() - 0.5) * 0.38f;
                points[i] = new PointF((p.X + q.X) / 2 - (q.Y - p.Y) * kick,
                                       (p.Y + q.Y) / 2 + (q.X - p.X) * kick);
            }
        }
        float width = branch ? 1.2f : 2.5f;
        Stroke(g, points, Ice, opacity * 0.15f, width * 6);
        Stroke(g, points, Ice, opacity * 0.8f, width * 2);
        Stroke(g, points, Core, opacity, width);
        if (branch) return;
        for (int i = 1; i <= 2; i++)
        {
            var start = points[rng.Next(5, 26)];
            var end = new PointF(start.X + rng.Next(-75, 75), start.Y + rng.Next(-65, 65));
            Arc(g, start, end, rng, opacity * 0.7f, true);
        }
    }

    static void Trails(Graphics g, double t, float drift, float power)
    {
        // Two parallel tyre paths widen in perspective. A slide bends both
        // paths together away from the direction of travel.
        var random = new Random(88);
        float stretch = Clamp((t - 0.08) * 4.4);
        for (int side = -1; side <= 1; side += 2)
        {
            using (var brush = new SolidBrush(Fire))
            {
                for (int i = 0; i < 80; i++)
                {
                    float f = i / 80f;
                    float y = 626 + f * 158;
                    float x = 640 + side * (135 + f * 65) + drift * (125 + f * 96);
                    float intensity = power * Clamp((stretch - f) * 6);
                    if (intensity <= 0) continue;
                    if (i % 8 == 0) Light(g, x, y, 80, 35, Fire, 0.26f * intensity);
                    float phase = (float)(random.NextDouble() * 6.28 + t * 16);
                    float jitter = (float)Math.Sin(phase);
                    float w = 7 + 13 * f;
                    float h = (18 + 48 * f) * (1 + 0.6f * jitter);
                    float d = (float)(random.NextDouble() - 0.5) * 2 * w;
                    float tip = d + w * (float)Math.Sin(phase + i) * 1.6f;
                    brush.Color = Tint(Fire, 0.53f * intensity);
                    g.FillPolygon(brush, new[] {
                        new PointF(x + d - w, y), new PointF(x + d - w * 0.6f, y - h * 0.5f),
                        new PointF(x + tip, y - h), new PointF(x + d + w * 0.6f, y - h * 0.32f),
                        new PointF(x + d + w, y)
                    });
                    brush.Color = Tint(Color.Orange, 0.7f * intensity);
                    g.FillPolygon(brush, new[] {
                        new PointF(x + d - w * 0.67f, y), new PointF(x + tip - w * 0.2f, y - h * 0.74f),
                        new PointF(x + d + w * 0.64f, y)
                    });
                    brush.Color = Tint(Color.LightYellow, 0.78f * intensity);
                    g.FillPolygon(brush, new[] {
                        new PointF(x - 0.65f * w, y), new PointF(x + d, y - h * 0.48f),
                        new PointF(x + 0.65f * w, y)
                    });
                }
            }
        }
    }

    static void Sparks(Graphics g, double t, float drift)
    {
        var random = new Random(1955);
        for (int i = 0; i < 110; i++)
        {
            double age = t - random.NextDouble() * 0.23;
            float x = 640 + drift * 110 + random.Next(-120, 120);
            float y = random.Next(420, 595);
            float vx = random.Next(-700, 700);
            float vy = random.Next(-520, 100);
            float strength = Clamp(1 - age * 1.8);
            if (age <= 0 || strength == 0) continue;
            x += (float)age * vx;
            y += (float)(age * vy + age * age * 900);
            var end = new PointF(x - vx * 0.022f, y - (float)(vy + age * 1800) * 0.022f);
            Stroke(g, new[] { new PointF(x, y), end }, Color.Orange, strength, 2.4f);
            Stroke(g, new[] { new PointF(x, y), end }, Color.White, strength, 1.1f);
        }
    }

    public static void Paint(Graphics g, int width, int height, double t, float drift)
    {
        g.ResetTransform();
        g.ScaleTransform(width / 1280f, height / 720f);
        g.SmoothingMode = SmoothingMode.AntiAlias;
        float x = 640 + 115 * drift;
        float energy = Clamp(1 - t * 1.9);
        float burst = Clamp(1 - Math.Abs(t - 0.17) * 6);
        float fire = Clamp((Duration - t) / 0.7);
        Trails(g, t, drift, fire);
        if (energy > 0)
        {
            var random = new Random(1885 + (int)(t * 18));
            Light(g, x, 482, 450, 340, Ice, energy * 0.75f);
            for (int side = -1; side <= 1; side += 2)
            {
                float sx = x + side * 142;
                var top = new PointF(sx, 438);
                var wheel = new PointF(sx + side * 27, 608);
                Light(g, sx, 489, 116, 177, Ice, 0.72f * energy);
                Arc(g, top, wheel, random, energy, false);
                Arc(g, top, new PointF(x + side * 33, 349), random, energy, false);
                Arc(g, wheel, new PointF(x + side * 221, 535), random, energy * 0.8f, false);
            }
            Arc(g, new PointF(x - 139, 434), new PointF(x + 139, 434), random, energy, false);
            Light(g, x, 488, 402, 160, Ice, burst * 0.85f);
            Light(g, x, 488, 422, 82, Core, burst * 0.63f);
            Light(g, x, 494, 760, 50, Ice, burst * 0.9f);
            Light(g, x, 494, 660, 9, Core, burst);
            Light(g, x, 494, 330, 270, Core, burst * 0.98f);
            Light(g, x, 494, 185, 160, Core, burst);
            using (var brush = new SolidBrush(Tint(Core, 0.13 * burst)))
                g.FillRectangle(brush, 0, 0, 1280, 720);
        }
        Sparks(g, t, drift);
    }

    // Use the very same drawing routine to inspect the sequence with no game running.
    public static void Preview(string filename, string folder, bool animation)
    {
        using (var background = Image.FromFile(filename))
        {
            var frames = new[] { 40, 170, 350, 650, 1050 };
            if (animation)
            {
                frames = new int[100];
                for (int i = 0; i < frames.Length; i++) frames[i] = (i - 10) * 1000 / 50;
            }
            for (int i = 0; i < frames.Length; i++)
            {
                using (var image = new Bitmap(background.Width, background.Height))
                using (var g = Graphics.FromImage(image))
                {
                    g.DrawImageUnscaled(background, 0, 0);
                    double elapsed = frames[i] / 1000.0;
                    if (elapsed >= 0 && elapsed < Duration) Paint(g, image.Width, image.Height, elapsed, 0);
                    string name = animation ? "frame-" + i.ToString("D3") : "jump-" + frames[i];
                    image.Save(Path.Combine(folder, name + ".png"), ImageFormat.Png);
                }
            }
        }
    }
}

// This window only paints the effect above the game's client area. Pass
// mouse and controller input through and leave focus with the game.
internal sealed class JumpWindow : Form
{
    [StructLayout(LayoutKind.Sequential)]
    struct Rect { public int x, y, width, height; }
    [StructLayout(LayoutKind.Sequential)]
    struct Blend { public byte operation, flags, alpha, mode; }
    [StructLayout(LayoutKind.Sequential)]
    struct BitmapHeader
    {
        public int size, width, height;
        public short planes, bits;
        public int compression, imageSize, xResolution, yResolution, used, important;
    }
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr window, out Rect rect);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr window, ref Point point);
    [DllImport("user32.dll")] static extern bool UpdateLayeredWindow(IntPtr window, IntPtr screen,
        ref Point position, ref Size size, IntPtr source, ref Point origin, int key, ref Blend blend, int flags);
    [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr source);
    [DllImport("gdi32.dll")] static extern IntPtr CreateDIBSection(IntPtr dc, ref BitmapHeader header,
        uint usage, out IntPtr pixels, IntPtr file, uint offset);
    [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc, IntPtr bitmap);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr bitmap);
    [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);

    readonly Process game;
    readonly Stopwatch clock = new Stopwatch();
    readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
    IntPtr dc, bitmap, previous;
    Bitmap surface;
    Graphics graphics;
    float drift;

    protected override bool ShowWithoutActivation { get { return true; } }
    protected override CreateParams CreateParams
    {
        get
        {
            var p = base.CreateParams;
            p.ExStyle |= 0x80000 | 0x8000000 | 0x20 | 0x80; // layered, no activate, transparent, tool window
            return p;
        }
    }

    JumpWindow(Process target)
    {
        game = target;
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        Bounds = new Rectangle(0, 0, 1, 1);
        timer.Interval = 120;
        timer.Tick += Tick;
        timer.Start();
        var handle = Handle;
        var input = new Thread(Listen) { IsBackground = true };
        input.Start();
    }

    void Listen()
    {
        while (true)
        {
            string command = Console.ReadLine();
            try { BeginInvoke(new Action(() => Receive(command))); }
            catch (InvalidOperationException) { return; }
            if (command == null) return;
        }
    }

    void Receive(string command)
    {
        if (command == null) { Application.ExitThread(); return; }
        if (command == "clear") { Stop(); return; }
        float angle;
        if (command.StartsWith("jump ") && float.TryParse(command.Substring(5), NumberStyles.Float,
                CultureInfo.InvariantCulture, out angle))
        {
            drift = angle;
            timer.Interval = 15;
            clock.Restart();
            Draw();
        }
    }

    void Stop()
    {
        clock.Reset();
        timer.Interval = 120;
        Hide();
    }

    void Tick(object sender, EventArgs args)
    {
        if (game.HasExited) { Application.ExitThread(); return; }
        if (clock.IsRunning) Draw();
    }

    void Draw()
    {
        var elapsed = clock.Elapsed.TotalSeconds;
        game.Refresh();
        var window = game.MainWindowHandle;
        Rect bounds;
        var origin = Point.Empty;
        if (elapsed >= Jump.Duration || window == IntPtr.Zero || window != GetForegroundWindow() ||
            !GetClientRect(window, out bounds) || !ClientToScreen(window, ref origin) ||
            bounds.width <= 0 || bounds.height <= 0)
        {
            Stop();
            return;
        }
        var size = new Size(bounds.width, bounds.height);
        if (surface == null || surface.Size != size) Allocate(size);
        graphics.ResetTransform();
        graphics.Clear(Color.Transparent);
        Jump.Paint(graphics, size.Width, size.Height, elapsed, drift);
        graphics.Flush();
        var source = Point.Empty;
        var blend = new Blend { alpha = 255, mode = 1 };
        if (!UpdateLayeredWindow(Handle, IntPtr.Zero, ref origin, ref size, dc, ref source, 0, ref blend, 2))
            throw new System.ComponentModel.Win32Exception();
        if (!Visible) Show();
    }

    void Allocate(Size size)
    {
        Release();
        dc = CreateCompatibleDC(IntPtr.Zero);
        var header = new BitmapHeader { size = 40, width = size.Width, height = -size.Height, planes = 1, bits = 32 };
        IntPtr pixels;
        bitmap = CreateDIBSection(dc, ref header, 0, out pixels, IntPtr.Zero, 0);
        if (bitmap == IntPtr.Zero) throw new OutOfMemoryException();
        previous = SelectObject(dc, bitmap);
        surface = new Bitmap(size.Width, size.Height, size.Width * 4, PixelFormat.Format32bppPArgb, pixels);
        graphics = Graphics.FromImage(surface);
    }

    void Release()
    {
        if (graphics != null) graphics.Dispose();
        if (surface != null) surface.Dispose();
        if (previous != IntPtr.Zero) SelectObject(dc, previous);
        if (bitmap != IntPtr.Zero) DeleteObject(bitmap);
        if (dc != IntPtr.Zero) DeleteDC(dc);
        previous = bitmap = dc = IntPtr.Zero;
        surface = null;
        graphics = null;
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) { timer.Dispose(); Release(); }
        base.Dispose(disposing);
    }

    [STAThread]
    static void Main(string[] args)
    {
        if (args.Length == 3 && (args[0] == "preview" || args[0] == "animation"))
        {
            Jump.Preview(args[1], args[2], args[0] == "animation");
            return;
        }
        SetProcessDPIAware();
        using (var target = Process.GetProcessById(int.Parse(args[0])))
        using (var overlay = new JumpWindow(target))
            Application.Run();
    }
}
