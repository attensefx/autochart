@echo off
setlocal
title Drum kit recorder
set "DRUM_FILE=%~f0"
set "DRUM_DIR=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:DRUM_FILE); Invoke-Expression $t.Substring($t.LastIndexOf('#DRUM#'))"
echo.
pause
exit /b
#DRUM#
$ErrorActionPreference = 'Stop'
$result = Join-Path $env:DRUM_DIR 'Drum kit recording.txt'
try {
Add-Type -TypeDefinition @'
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
public static class Drum {
  [StructLayout(LayoutKind.Sequential)] struct State { public uint Packet; public ushort Buttons; public byte LT, RT; public short LX, LY, RX, RY; }
  [StructLayout(LayoutKind.Sequential)] struct Caps { public byte Type, SubType; public ushort Flags; public ushort Buttons; public byte LT, RT; public short LX, LY, RX, RY; public ushort L, R; }
  [DllImport("xinput1_4.dll")] static extern uint XInputGetState(uint slot, out State state);
  [DllImport("xinput1_4.dll")] static extern uint XInputGetCapabilities(uint slot, uint flags, out Caps caps);
  [DllImport("winmm.dll")] static extern uint timeBeginPeriod(uint ms);
  static uint slot; static bool noKeys = Console.IsInputRedirected;
  public static string Find() {
    StringBuilder said = new StringBuilder(); bool found = false;
    for (uint i = 0; i < 4; i++) {
      Caps c; if (XInputGetCapabilities(i, 0, out c) != 0) continue;
      said.AppendFormat("Slot {0}: type {1}, kind {2}, flags {3:X4}, buttons {4:X4}\r\n", i, c.Type, c.SubType, c.Flags, c.Buttons);
      if (c.SubType == 8 && !found) { slot = i; found = true; }
    }
    return (found ? "+" : "-") + said;
  }
  static string Names(int b) {
    string s = "";
    if ((b & 0x1000) != 0) s += "GREEN "; if ((b & 0x2000) != 0) s += "RED "; if ((b & 0x4000) != 0) s += "BLUE "; if ((b & 0x8000) != 0) s += "YELLOW ";
    if ((b & 0x0200) != 0) s += "ORANGE "; if ((b & 0x0100) != 0) s += "KICK "; return s;
  }
  // Writes down each change until a key on the keyboard, or `seconds`.
  public static string Listen(int seconds, string file) {
    timeBeginPeriod(1);
    StringBuilder log = new StringBuilder(); double saved = 0; int written = 0; Stopwatch clock = Stopwatch.StartNew(); uint packet = 0; int before = -1;
    while (clock.Elapsed.TotalSeconds < seconds) {
      State s;
      if (XInputGetState(slot, out s) != 0) { if (packet != 0xFFFFFFFF) { log.AppendFormat("{0:0.0} gone\r\n", clock.Elapsed.TotalMilliseconds); packet = 0xFFFFFFFF; before = 0; } if (file == null || clock.Elapsed.TotalSeconds > seconds || (!noKeys && Console.KeyAvailable)) break; Thread.Sleep(20); continue; }
      if (before < 0 || s.Packet != packet) {
        log.AppendFormat("{0:0.0} {1:X4} {2:X2} {3:X2} {4:X4} {5:X4} {6:X4} {7:X4} {8}\r\n", clock.Elapsed.TotalMilliseconds, s.Buttons, s.LT, s.RT, (ushort)s.LX, (ushort)s.LY, (ushort)s.RX, (ushort)s.RY, Names(s.Buttons));
        int fresh = before < 0 ? 0 : s.Buttons & ~before;
        if (Names(fresh) != "") Console.WriteLine("   " + Names(fresh));
        before = s.Buttons; packet = s.Packet;
      }
      if (file != null && clock.Elapsed.TotalMilliseconds - saved > 1000 && log.Length > written) {
        System.IO.File.AppendAllText(file, log.ToString(written, log.Length - written)); written = log.Length; saved = clock.Elapsed.TotalMilliseconds;
      }
      if (!noKeys && Console.KeyAvailable) { Console.ReadKey(true); break; }
      Thread.Sleep(1);
    }
    if (file != null) System.IO.File.AppendAllText(file, log.ToString(written, log.Length - written));
    return log.ToString();
  }
}
'@
$found = [Drum]::Find()
$text = "Drum kit recording 1`r`n" + $found.Substring(1)
if ($found[0] -eq '-' -and !$env:DRUM_TEST) {
  Write-Host "No drum kit found. Turn it on, wait for its light, and open this again."
  Write-Host $found.Substring(1)
} else {
  Write-Host "Your drum kit is connected. Hit the pads as it asks, the way you play."
  Write-Host "After each one, press SPACE on your keyboard."
  $steps = @('RED, 10 times, the way you play', 'YELLOW, 10 times, the way you play', 'ORANGE, 10 times, the way you play',
    'RED and YELLOW at the same time, 10 times', 'RED and ORANGE at the same time, 10 times')
  [IO.File]::WriteAllText($result, $text)
  $n = 0
  foreach ($step in $steps) {
    $n++
    Write-Host ""
    Write-Host "$n of $($steps.Count + 1): hit $step. Then press SPACE."
    [IO.File]::AppendAllText($result, "== $step`r`n")
    [void][Drum]::Listen($(if ($env:DRUM_TEST) { 1 } else { 120 }), $result)
  }
  Write-Host ""
  Write-Host "$($steps.Count + 1) of $($steps.Count + 1): leave this window open, go to the game and play Landmines once."
  Write-Host "Every hit is being written down. When the song is over, come back and press SPACE."
  [IO.File]::AppendAllText($result, "== SONG $([DateTime]::Now.ToString('yyyy-MM-dd HH:mm:ss.fff'))`r`n")
  [void][Drum]::Listen($(if ($env:DRUM_TEST) { 2 } else { 1800 }), $result)
  Write-Host ""
  Write-Host "All done, thank you. You can close this."
}
if ($found[0] -eq '-' -and !$env:DRUM_TEST) { [IO.File]::WriteAllText($result, $text) }
} catch { Write-Host "That didn't work: $($_.Exception.Message)"; [IO.File]::WriteAllText($result, "error: $($_ | Out-String)") }
