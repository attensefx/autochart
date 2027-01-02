// Runs the updater's work on the real game's files and made-up updates.
using System; using System.Collections.Generic; using System.IO; using System.IO.Compression; using System.Linq; using GhUpdater;
static class Test {
  static void Is(bool ok, string what) { Console.WriteLine((ok ? "ok   " : "FAIL ") + what); if (!ok) Environment.ExitCode = 1; }
  static string Fails(Action a) { try { a(); return null; } catch (Exception e) { return e.Message; } }
  static void Zip(string path, params string[] files) { if (File.Exists(path)) File.Delete(path); using (ZipArchive z = ZipFile.Open(path, ZipArchiveMode.Create)) for (int i = 0; i < files.Length; i += 2) using (StreamWriter w = new StreamWriter(z.CreateEntry(files[i]).Open())) w.Write(files[i + 1]); }
  static Asset A(string kind, int n, string path) { return new Asset { Kind = kind, Number = n, Name = Path.GetFileName(path), Url = path, Size = new FileInfo(path).Length, Sha256 = Core.Sha(path) }; }
  static string T(string g, string f) { return File.ReadAllText(Path.Combine(g, f.Replace('/', '\\'))); }
  static void Main(string[] a) {
    string g = a[0], w = Path.GetFullPath("work"); Directory.CreateDirectory(w);
    Is(Core.IsGame(g), "the game's folder"); Is(Core.VersionOf(g) == Core.GameVersion, "its version: " + Core.VersionOf(g));
    Feed real = Core.ReadFeed(Core.Get(Core.Releases)); Is(real.Launcher != null && real.Launcher.Number >= 33 && real.Launcher.Sha256.Length == 64, "GitHub's launcher: " + real.Launcher.Number + " " + real.Launcher.Name);
    State s = Core.ReadState(g); string dll = Path.Combine(g, "gxnova.dll"), was = Core.Sha(dll);
    Is(Core.LauncherDue(g, s, real), "a launcher to put in");
    string zip = Core.Download(real.Launcher, w, null); Core.InstallLauncher(g, s, real.Launcher, zip); s = Core.ReadState(g);
    Is(Core.Sha(dll) != was && s.Launcher == real.Launcher.Number && !Core.LauncherDue(g, s, real), "put in, and not again");
    Is(Core.Sha(Path.Combine(Core.Backups(g), "Launcher", "gxnova.dll.original")) == was, "the first one is kept");
    File.Copy(Path.Combine(Core.Backups(g), "Launcher", "gxnova.dll.original"), dll, true); Is(Core.LauncherDue(g, s, real), "put back by hand: offered again");
    Core.InstallLauncher(g, s, real.Launcher, zip);
    string cut = Path.Combine(w, "cut.zip"); File.WriteAllBytes(cut, File.ReadAllBytes(zip).Take(500000).ToArray()); string now = Core.Sha(dll);
    Is(Fails(() => Core.InstallLauncher(g, s, real.Launcher, cut)) != null && Core.Sha(dll) == now, "a broken zip changes nothing");
    Asset bad = A("mods", 1, cut); bad.Sha256 = new string('0', 64); Is(Fails(() => Core.Download(bad, Path.Combine(w, "d"), null)).Contains("damaged"), "a wrong file is refused");
    string mods = Path.Combine(g, "userdata", "Mods"); Directory.CreateDirectory(Path.Combine(mods, "mine")); File.WriteAllText(Path.Combine(mods, "mine", "mod.toml"), "name = \"Mine\""); File.WriteAllText(Path.Combine(mods, "enabled.txt"), "# on\nmine\n");
    string m1 = Path.Combine(w, "GH-mods-1.zip"); Zip(m1, "Mods/blink/mod.toml", "name = \"Blink\"\nversion = \"1\"", "Mods/blink/files/a.pak", "one", "Mods/blink/files/gone.pak", "x", "Characters/Duck/character.ini", "duck");
    List<string> got = Core.InstallMods(g, s, A("mods", 1, m1), m1); s = Core.ReadState(g);
    Is(got.Count == 2 && T(g, "userdata/Mods/blink/files/a.pak") == "one" && T(g, "Characters/Duck/character.ini") == "duck" && s.Mods == 1, "mods and a character put in");
    Is(T(g, "userdata/Mods/enabled.txt") == "# on\nmine\nblink\n", "the new one is on, the player's stays");
    File.WriteAllText(Path.Combine(mods, "enabled.txt"), "# on\nmine\n");
    string m2 = Path.Combine(w, "GH-mods-2.zip"); Zip(m2, "Mods/blink/mod.toml", "name = \"Blink\"\nversion = \"2\"", "Mods/blink/files/a.pak", "two", "Characters/Duck/character.ini", "duck");
    Core.InstallMods(g, s, A("mods", 2, m2), m2);
    Is(T(g, "userdata/Mods/blink/files/a.pak") == "two" && !File.Exists(Path.Combine(mods, @"blink\files\gone.pak")) && T(g, "userdata/Updater backups/Mods/blink/files/a.pak") == "one", "the next version replaces it, the one before is kept");
    Is(T(g, "userdata/Mods/enabled.txt") == "# on\nmine\n" && File.Exists(Path.Combine(mods, @"mine\mod.toml")), "switched off stays off");
    foreach (string evil in new[] { "Mods/../../x.txt", "gxnova.dll", "Mods/a/b.exe", "Other/a/b.txt", "Mods/a/../../../x.txt" }) { string e = Path.Combine(w, "evil.zip"); Zip(e, "Mods/fine/mod.toml", "x", evil, "y"); Is(Fails(() => Core.InstallMods(g, s, A("mods", 3, e), e)) != null && !Directory.Exists(Path.Combine(mods, "fine")), "refused whole: " + evil); }
    Is(!Core.CanSend(g), "friends don't get the sending side"); File.WriteAllText(Path.Combine(g, "userdata", "gh_updater_send.txt"), "");
    Directory.CreateDirectory(Path.Combine(mods, "custom-song-goals")); File.WriteAllText(Path.Combine(mods, "custom-song-goals", "mod.toml"), "name = \"x\"");
    List<Pack> mine = Core.MyPacks(g, s); Console.WriteLine("     " + string.Join(", ", mine.Select(p => p.Id + " = " + p.Name)));
    Is(mine.Count == 3 && mine.Any(p => p.Name == "Blink 2"), "what can be sent, without the launcher's own");
    string sent = Core.PackUpdate(g, mine.Where(p => p.Id != "Mods/mine").ToList(), 7, Path.Combine(w, "send"));
    string g2 = Path.Combine(w, "friend"); Directory.CreateDirectory(g2); State f = new State(); Core.InstallMods(g2, f, A("mods", 7, sent), sent);
    Is(T(g2, "userdata/Mods/blink/files/a.pak") == "two" && T(g2, "userdata/Mods/enabled.txt").EndsWith("\nblink\n") && Core.Print(Path.Combine(g2, @"userdata\Mods\blink")) == Core.Print(Path.Combine(mods, "blink")), "sent from here, the same there");
    string held = "[{\"id\":5,\"tag_name\":\"gh-launcher-90\",\"prerelease\":true,\"assets\":[{\"name\":\"GH-launcher-edit-90.zip\",\"browser_download_url\":\"x\",\"size\":1}]},{\"id\":4,\"tag_name\":\"gh-launcher-89\",\"prerelease\":false,\"assets\":[{\"name\":\"GH-launcher-edit-89.zip\",\"browser_download_url\":\"x\",\"size\":1}]}]";
    Feed theirs = Core.ReadFeed(held), his = Core.ReadFeed(held, true);
    Is(theirs.Launcher.Number == 89 && !Core.LauncherToSend(theirs), "a launcher not sent yet is not offered to friends"); Is(his.Launcher.Number == 90 && his.Out.Number == 89 && Core.LauncherToSend(his) && his.Launcher.Release == 5, "and is to its sender, ready to send");
    State st = new State(); List<Pack> three = mine.Concat(new[] { new Pack { Id = "Mods/imported-ghwtde", Name = "x", Changed = true } }).ToList(); List<Pack> ch = Core.Chosen(st, three);
    Is(ch.Count == 2 && ch.All(p => p.Id.StartsWith("Mods/") && p.Id != "Mods/imported-ghwtde"), "the first time: his own packs"); Is(Core.ModsToSend(st, his, ch), "never sent: to send");
    his.Mods = new Asset { Number = 1 }; foreach (Pack p in ch) { st.Sent[p.Id] = p.Print; p.Changed = false; st.Ticked.Add(p.Id); } Is(!Core.ModsToSend(st, his, ch), "sent: nothing more"); ch[0].Changed = true; Is(Core.ModsToSend(st, his, ch), "one changed: to send"); ch[0].Changed = false; Is(Core.ModsToSend(st, his, ch.Skip(1).ToList()), "one taken out: to send");
    Core.EnsureGh(null); Is(Core.SignedIn(), "GitHub's program, signed in here by the build's own key");
    string tag = Environment.GetEnvironmentVariable("SEND_TAG"); Core.SendMods(sent, tag, mine, true); Is(true, "put up as a draft: " + tag);
    Is(Fails(() => Core.SendLauncher(new Asset { Release = 1 })) != null, "a launcher that isn't there can't be sent");
    string token = Environment.GetEnvironmentVariable("GH_TOKEN"); Environment.SetEnvironmentVariable("GH_TOKEN", null); Is(!Core.SignedIn(), "without the key: not signed in");
    string code = null; string stop = Fails(() => Core.SignIn(c => { code = c; Core.StopSignIn(); })); Is(code != null && stop.Contains("wasn't finished"), "signing in gives a code, and can be stopped: " + (code == null ? "none, " + stop : "****-****")); Environment.SetEnvironmentVariable("GH_TOKEN", token);
    File.WriteAllText(Path.Combine(w, "feed.json"), "[]");
    foreach (string d in new[] { "mine", "custom-song-goals" }) Directory.Delete(Path.Combine(mods, d), true);
  }
}
