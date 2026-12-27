@echo off
setlocal
title Kramer joystick check
set "KRAMER_FILE=%~f0"
set "KRAMER_DIR=%~dp0"
cd /d "%~dp0"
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
  public static bool Fake = false;
  static readonly System.Diagnostics.Stopwatch run = System.Diagnostics.Stopwatch.StartNew();
  public static Dictionary<string, int> Read() {
    if (Fake) { Dictionary<string, int> f = new Dictionary<string, int>(); long t = run.ElapsedMilliseconds; f["pad1 hat0"] = t % 500 < 200 ? 40000 : 0; f["pad1 axis1"] = t % 700 < 200 ? -32000 : 0; f["pad1 axis3"] = -32768; f["pad1 button8"] = 0; return f; }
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
  if ($env:KRAMER_TEST) { [Pad]::Fake = $true }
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
  $hats = @{ 1 = 'D-pad up'; 2 = 'D-pad right'; 4 = 'D-pad down'; 8 = 'D-pad left' }
  # What is held right now, by name. Axes count from where they rest.
  function Get-Held($rest) {
    $now = [Pad]::Read()
    $held = @()
    foreach ($k in $now.Keys) {
      $v = $now[$k]
      if ($k -like '*hat*') { foreach ($bit in 1, 2, 4, 8) { if (([int]($v / 10000)) -band $bit) { $held += $hats[$bit] } } }
      elseif ($k -like '*axis*') {
        $was = 0
        if ($rest.ContainsKey($k)) { $was = $rest[$k] }
        if ([Math]::Abs($v - $was) -gt 9000) { $held += ($k -replace '^pad\d+ ', '') + $(if ($v -gt $was) { ' plus' } else { ' minus' }) }
      }
      elseif ($k -like '*button*' -and $v) { $held += ($k -replace '^pad\d+ ', '') }
      elseif ($k -like 'key*' -and $v -and [int]$k.Substring(3) -lt 195) { $held += $k }
    }
    return ,$held
  }
  $clock = [Diagnostics.Stopwatch]::StartNew()
  $trace = New-Object System.Collections.Generic.List[string]
  Write-Host ''
  Write-Host '  Hands off for a moment...' -ForegroundColor DarkGray
  Start-Sleep -Seconds 2
  $rest = [Pad]::Read()
  foreach ($way in 'UP', 'DOWN', 'LEFT', 'RIGHT') {
    Write-Host ''
    Write-Host "  Flick the FRONT STICK $way ten times, about one a second. Don't touch the strum bar." -ForegroundColor Cyan
    $count = @{}
    $before = @()
    $flicks = 0
    $end = [DateTime]::Now.AddSeconds(15)
    while ([DateTime]::Now -lt $end -and $flicks -lt 10) {
      $held = Get-Held $rest
      foreach ($h in $held) {
        if ($before -notcontains $h) {
          $count[$h] = 1 + [int]$count[$h]
          $flicks = ($count.Values | Measure-Object -Maximum).Maximum
          Write-Host "    $flicks  $h"
          $trace.Add("$($clock.ElapsedMilliseconds) $way + $h")
        }
      }
      foreach ($h in $before) { if ($held -notcontains $h) { $trace.Add("$($clock.ElapsedMilliseconds) $way - $h") } }
      $before = $held
      Start-Sleep -Milliseconds 5
    }
    $what = @($count.Keys | Sort-Object | ForEach-Object { "$_ x$($count[$_])" }) -join ', '
    if (-not $what) { $what = 'nothing' }
    Write-Host "  Seen: $what" -ForegroundColor Green
    $lines.Add("Front stick ${way}: $what")
    Start-Sleep -Milliseconds 1200
  }
  $lines.Add('')
  $lines.AddRange($trace)
  [IO.File]::WriteAllLines($result, $lines)
  Write-Host ''
  Write-Host '  Done. Tell Claude you have run it: the result is saved in this folder.' -ForegroundColor Green
} catch {
  Write-Host "  Something went wrong: $($_.Exception.Message)" -ForegroundColor Red
  [IO.File]::WriteAllText($result, "Error: $($_ | Out-String)")
}
