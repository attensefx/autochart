@echo off
setlocal
title Drum kit check
set "DRUM_FILE=%~f0"
set "DRUM_DIR=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:DRUM_FILE); Invoke-Expression $t.Substring($t.LastIndexOf('#DRUM#'))"
echo.
pause
exit /b
#DRUM#
$ErrorActionPreference = 'Stop'
$result = Join-Path $env:DRUM_DIR 'Drum kit result.txt'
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
  static uint slot;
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
  public static string Listen(int seconds) {
    timeBeginPeriod(1);
    StringBuilder log = new StringBuilder(); Stopwatch clock = Stopwatch.StartNew(); uint packet = 0; int before = -1;
    while (clock.Elapsed.TotalSeconds < seconds) {
      State s;
      if (XInputGetState(slot, out s) != 0) { log.AppendLine("gone"); break; }
      if (before < 0 || s.Packet != packet) {
        log.AppendFormat("{0:0.0} {1:X4} {2:X2} {3:X2} {4:X4} {5:X4} {6:X4} {7:X4} {8}\r\n", clock.Elapsed.TotalMilliseconds, s.Buttons, s.LT, s.RT, (ushort)s.LX, (ushort)s.LY, (ushort)s.RX, (ushort)s.RY, Names(s.Buttons));
        int fresh = before < 0 ? 0 : s.Buttons & ~before;
        if (Names(fresh) != "") Console.WriteLine("   " + Names(fresh));
        before = s.Buttons; packet = s.Packet;
      }
      if (Console.KeyAvailable) { Console.ReadKey(true); break; }
      Thread.Sleep(1);
    }
    return log.ToString();
  }
}
'@
$found = [Drum]::Find()
$text = "Drum kit check 1`r`n" + $found.Substring(1)
if ($found[0] -eq '-' -and !$env:DRUM_TEST) {
  Write-Host "No drum kit found. Turn it on, wait for its light, and open this again."
  Write-Host $found.Substring(1)
} else {
  Write-Host "Your drum kit is connected. Hit the pads as it asks, the way you play."
  Write-Host "After each one, press SPACE on your keyboard."
  $steps = @('BLUE, 10 times, at your normal strength', 'GREEN, 10 times, at your normal strength', 'BLUE, 5 times, as hard as you ever play', 'BLUE, 5 times, softly',
    'BLUE and GREEN at the same time, 10 times', 'BLUE then GREEN then BLUE then GREEN, fast, for about 5 seconds', 'RED, 5 times', 'YELLOW, 5 times', 'ORANGE, 5 times', 'the KICK pedal, 5 times')
  if ($env:DRUM_TEST) { $steps = $steps[0..1] }
  $n = 0
  foreach ($step in $steps) {
    $n++
    Write-Host ""
    Write-Host "$n of $($steps.Count): hit $step. Then press SPACE."
    $text += "== $step`r`n" + [Drum]::Listen($(if ($env:DRUM_TEST) { 1 } else { 120 }))
  }
  Write-Host ""
  Write-Host "All done, thank you. You can close this."
}
[IO.File]::WriteAllText($result, $text)
} catch { Write-Host "That didn't work: $($_.Exception.Message)"; [IO.File]::WriteAllText($result, "error: $($_ | Out-String)") }
