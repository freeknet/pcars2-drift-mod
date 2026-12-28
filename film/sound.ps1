# Writes the sound of the running game into a .wav, also when the speakers are muted. Only the game's own sound, no microphone, no other program.
#   powershell -NoProfile -ExecutionPolicy Bypass -File film\sound.ps1 -Out x.wav -Seconds 20          prints when it began (seconds since 1970)
param([string]$Out, [double]$Seconds = 10, [string]$Program = 'pCARS2AVX')
$ErrorActionPreference = 'Stop'
$game = Get-Process $Program | Select-Object -First 1
Add-Type -TypeDefinition @'
using System; using System.IO; using System.Runtime.InteropServices; using System.Threading; using System.Diagnostics;
[ComImport, Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAudioClient {
  int Initialize(int mode, uint flags, long dur, long per, IntPtr fmt, IntPtr guid); int GetBufferSize(out uint n); int GetStreamLatency(out long l); int GetCurrentPadding(out uint n); int IsFormatSupported(int m, IntPtr f, out IntPtr c); int GetMixFormat(out IntPtr f); int GetDevicePeriod(out long a, out long b); int Start(); int Stop(); int Reset(); int SetEventHandle(IntPtr h); int GetService(ref Guid id, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAudioCaptureClient { int GetBuffer(out IntPtr data, out uint n, out uint flags, out ulong pos, out ulong qpc); int ReleaseBuffer(uint n); int GetNextPacketSize(out uint n); }
[ComImport, Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] public interface IOperation { int GetActivateResult(out int hr, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("41D949AB-9862-444A-80F6-C261334DA5EB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] public interface IHandler { void ActivateCompleted(IOperation op); }
[ComImport, Guid("94EA2B94-E9CC-49E0-C0FF-EE64CA8F5B90"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] public interface IAgile { }
public class Done : IHandler, IAgile { public ManualResetEvent E = new ManualResetEvent(false); public int Hr; public object O; public void ActivateCompleted(IOperation op) { op.GetActivateResult(out Hr, out O); E.Set(); } }
public static class Loop {
  [DllImport("Mmdevapi.dll", ExactSpelling = true, CharSet = CharSet.Unicode)] static extern int ActivateAudioInterfaceAsync(string path, ref Guid id, IntPtr par, IHandler h, out IOperation op);
  static void Ok(int hr) { if (hr < 0) Marshal.ThrowExceptionForHR(hr); }
  // Windows hands this object out on a thread of another kind than the one PowerShell runs on, so we work on such a thread as well
  public static string Run(string file, double seconds, int pid) { string r = null; Exception bad = null; var t = new Thread(() => { try { r = Work(file, seconds, pid); } catch (Exception e) { bad = e; } }); t.SetApartmentState(ApartmentState.MTA); t.Start(); t.Join(); if (bad != null) throw bad; return r; }
  static string Work(string file, double seconds, int pid) {
    IntPtr a = Marshal.AllocHGlobal(12); Marshal.WriteInt32(a, 0, 1); Marshal.WriteInt32(a, 4, pid); Marshal.WriteInt32(a, 8, 0); // process loopback, with its children
    IntPtr v = Marshal.AllocHGlobal(24); for (int i = 0; i < 24; i += 4) Marshal.WriteInt32(v, i, 0); Marshal.WriteInt16(v, 0, 65); Marshal.WriteInt32(v, 8, 12); Marshal.WriteIntPtr(v, 16, a); // PROPVARIANT, blob
    var h = new Done(); var id = typeof(IAudioClient).GUID; IOperation op; Ok(ActivateAudioInterfaceAsync("VAD\\Process_Loopback", ref id, v, h, out op)); if (!h.E.WaitOne(5000)) throw new Exception("no answer from Windows"); Ok(h.Hr); var c = (IAudioClient)h.O;
    const int ch = 2, rate = 48000, align = 8; IntPtr f = Marshal.AllocHGlobal(18); Marshal.WriteInt16(f, 0, 3); Marshal.WriteInt16(f, 2, ch); Marshal.WriteInt32(f, 4, rate); Marshal.WriteInt32(f, 8, rate * align); Marshal.WriteInt16(f, 12, align); Marshal.WriteInt16(f, 14, 32); Marshal.WriteInt16(f, 16, 0);
    Ok(c.Initialize(0, 0x20000, 5000000, 0, f, IntPtr.Zero)); object o; id = typeof(IAudioCaptureClient).GUID; Ok(c.GetService(ref id, out o)); var cap = (IAudioCaptureClient)o; var head = new byte[18]; Marshal.Copy(f, head, 0, 18);
    using (var w = new BinaryWriter(File.Create(file))) { w.Write(0x46464952); w.Write(0); w.Write(0x45564157); w.Write(0x20746d66); w.Write(18); w.Write(head); w.Write(0x61746164); w.Write(0); long start = w.BaseStream.Position, done = 0; Ok(c.Start()); var t = Stopwatch.StartNew(); byte[] buf = new byte[0]; float top = 0; var one = new float[1];
      double begin = (DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalSeconds;
      while (t.Elapsed.TotalSeconds < seconds) { uint n; Ok(cap.GetNextPacketSize(out n)); if (n == 0) { Thread.Sleep(5);
            long due = (long)((t.Elapsed.TotalSeconds - 0.25) * rate); if (done < due) { w.Write(new byte[(due - done) * align]); done = due; } continue; } // silence may not be delivered at all: fill it, so that the time stays right
        IntPtr p; uint k, flags; ulong x, y; Ok(cap.GetBuffer(out p, out k, out flags, out x, out y)); int len = (int)k * align; if (buf.Length < len) buf = new byte[len]; if ((flags & 2) != 0) Array.Clear(buf, 0, len); else Marshal.Copy(p, buf, 0, len); w.Write(buf, 0, len); done += k; for (int i = 0; i < len; i += 64) top = Math.Max(top, Math.Abs(BitConverter.ToSingle(buf, i))); Ok(cap.ReleaseBuffer(k)); }
      c.Stop(); long end = w.BaseStream.Position; w.Seek(4, SeekOrigin.Begin); w.Write((int)(end - 8)); w.Seek((int)start - 4, SeekOrigin.Begin); w.Write((int)(end - start)); return begin.ToString("F3", System.Globalization.CultureInfo.InvariantCulture) + " peak " + top.ToString("F3", System.Globalization.CultureInfo.InvariantCulture); } } }
'@
[Loop]::Run([IO.Path]::GetFullPath($Out), $Seconds, $game.Id)
