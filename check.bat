@echo off
title Kramer joystick check
cd /d "%~dp0"
set "KRAMER_FILE=%~f0"
set "KRAMER_DIR=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:KRAMER_FILE); Invoke-Expression $t.Substring($t.LastIndexOf('#KRAMER#'))"
echo.
pause
exit /b
#KRAMER#
$ErrorActionPreference = 'Stop'
$dir = $env:KRAMER_DIR
$result = Join-Path $dir 'Kramer joystick result.txt'
try {
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class Pad {
  const string L = "SDL3";
  [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern bool SetDllDirectoryW(string path);
  [DllImport("user32")] static extern short GetAsyncKeyState(int key);
  [StructLayout(LayoutKind.Sequential)] struct Point { public int X, Y; }
  [DllImport("user32")] static extern bool GetCursorPos(out Point p);
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_SetHint(byte[] name, byte[] value);
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_Init(uint flags);
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] static extern void SDL_PumpEvents();
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] static extern void SDL_UpdateJoysticks();
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] static extern IntPtr SDL_GetJoysticks(out int count);
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] static extern IntPtr SDL_OpenJoystick(uint id);
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] static extern IntPtr SDL_GetJoystickName(IntPtr pad);
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] static extern ushort SDL_GetJoystickVendor(IntPtr pad);
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] static extern ushort SDL_GetJoystickProduct(IntPtr pad);
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] static extern int SDL_GetNumJoystickAxes(IntPtr pad);
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] static extern int SDL_GetNumJoystickButtons(IntPtr pad);
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] static extern int SDL_GetNumJoystickHats(IntPtr pad);
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] static extern short SDL_GetJoystickAxis(IntPtr pad, int axis);
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_GetJoystickButton(IntPtr pad, int button);
  [DllImport(L, CallingConvention = CallingConvention.Cdecl)] static extern byte SDL_GetJoystickHat(IntPtr pad, int hat);
  static readonly Dictionary<uint, IntPtr> pads = new Dictionary<uint, IntPtr>();
  static byte[] Z(string s) { return Encoding.UTF8.GetBytes(s + "\0"); }
  public static bool OnWindows = true;
  public static bool Start(string dir) {
    if (OnWindows) SetDllDirectoryW(dir);
    SDL_SetHint(Z("SDL_JOYSTICK_ALLOW_BACKGROUND_EVENTS"), Z("1"));
    return SDL_Init(0x200);
  }
  public static string Find() {
    SDL_PumpEvents(); SDL_UpdateJoysticks();
    int count; IntPtr ids = SDL_GetJoysticks(out count);
    StringBuilder text = new StringBuilder();
    for (int i = 0; i < count; i++) {
      uint id = (uint)Marshal.ReadInt32(ids, i * 4);
      if (!pads.ContainsKey(id)) { IntPtr p = SDL_OpenJoystick(id); if (p == IntPtr.Zero) continue; pads[id] = p; }
      IntPtr pad = pads[id];
      text.AppendFormat("Pad {0}: {1} ({2:X4}:{3:X4}), {4} axes, {5} buttons, {6} hats\r\n", id, Marshal.PtrToStringAnsi(SDL_GetJoystickName(pad)),
        SDL_GetJoystickVendor(pad), SDL_GetJoystickProduct(pad), SDL_GetNumJoystickAxes(pad), SDL_GetNumJoystickButtons(pad), SDL_GetNumJoystickHats(pad));
    }
    return text.ToString();
  }
  public static Dictionary<string, int> Read() {
    SDL_PumpEvents(); SDL_UpdateJoysticks();
    Dictionary<string, int> all = new Dictionary<string, int>();
    foreach (KeyValuePair<uint, IntPtr> p in pads) {
      string n = "pad" + p.Key + " ";
      for (int i = 0; i < SDL_GetNumJoystickAxes(p.Value); i++) all[n + "axis" + i] = SDL_GetJoystickAxis(p.Value, i);
      for (int i = 0; i < SDL_GetNumJoystickButtons(p.Value); i++) all[n + "button" + i] = SDL_GetJoystickButton(p.Value, i) ? 32767 : 0;
      for (int i = 0; i < SDL_GetNumJoystickHats(p.Value); i++) all[n + "hat" + i] = SDL_GetJoystickHat(p.Value, i) * 10000;
    }
    if (OnWindows) {
      for (int k = 1; k < 255; k++) all["key" + k] = (GetAsyncKeyState(k) & 0x8000) != 0 ? 32767 : 0;
      Point at; if (GetCursorPos(out at)) { all["mouse x"] = at.X * 100; all["mouse y"] = at.Y * 100; }
    }
    return all;
  }
}
'@
  if ($env:KRAMER_TEST) { [Pad]::OnWindows = $false }
  if (-not [Pad]::Start($dir)) { throw 'The controller library did not start.' }
  Write-Host ''
  Write-Host '  KRAMER JOYSTICK CHECK' -ForegroundColor Magenta
  Write-Host '  Close the game and the launcher first. Keep your hands off the mouse and keyboard.'
  Write-Host ''
  $found = ''
  for ($i = 0; $i -lt 200; $i++) {
    $found = [Pad]::Find()
    if ($found) { break }
    if ($i -eq 10) { Write-Host '  Looking for the guitar. Turn it on...' }
    Start-Sleep -Milliseconds 150
  }
  $lines = New-Object System.Collections.Generic.List[string]
  if ($found) { Write-Host "  Found: $($found.Trim())" -ForegroundColor Green; $lines.Add($found.Trim()) }
  else { Write-Host '  No guitar found. Checking the keyboard and mouse only.' -ForegroundColor Yellow; $lines.Add('No controller found') }
  Start-Sleep -Milliseconds 800
  $steps = @('Hold the joystick UP', 'Hold the joystick DOWN', 'Hold the joystick LEFT', 'Hold the joystick RIGHT', 'Press the joystick in', 'Press the D-pad RIGHT (behind the headstock)', 'Press the D-pad LEFT (behind the headstock)')
  foreach ($step in $steps) {
    Write-Host ''
    Write-Host '  Let go of everything...' -ForegroundColor DarkGray
    Start-Sleep -Milliseconds 1500
    $rest = [Pad]::Read()
    Write-Host "  $step, and keep holding" -ForegroundColor Cyan
    $most = @{}
    $end = [DateTime]::Now.AddSeconds(4)
    while ([DateTime]::Now -lt $end) {
      $now = [Pad]::Read()
      foreach ($k in $now.Keys) {
        $was = 0
        if ($rest.ContainsKey($k)) { $was = $rest[$k] }
        $d = [Math]::Abs($now[$k] - $was)
        if ($d -gt 6000 -and (-not $most.ContainsKey($k) -or $d -gt [Math]::Abs($most[$k] - $was))) { $most[$k] = $now[$k] }
      }
      Start-Sleep -Milliseconds 15
    }
    $what = @($most.Keys | Sort-Object | ForEach-Object { $w = 0; if ($rest.ContainsKey($_)) { $w = $rest[$_] }; "$_ $w to $($most[$_])" }) -join ', '
    if (-not $what) { $what = 'nothing' }
    Write-Host "  $what"
    $lines.Add("${step}: $what")
  }
  [IO.File]::WriteAllLines($result, $lines)
  Write-Host ''
  Write-Host '  Done. Tell Claude you have run it: the result is saved in this folder.' -ForegroundColor Green
} catch {
  Write-Host "  Something went wrong: $($_.Exception.Message)" -ForegroundColor Red
  [IO.File]::WriteAllText($result, "Error: $($_ | Out-String)")
}
