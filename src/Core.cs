// What the updater does, without its window: finds the game, asks GitHub what there is, installs it, packs an update.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace GhUpdater
{
    public class Told : Exception { public Told(string text) : base(text) { } }  // a message for the player as it is

    public class Asset { public int Number; public string Kind, Name, Url, Sha256; public long Size, Release; public bool Held; }

    // Held: a launcher only its sender gets, until it is sent. Out: the newest one everybody gets.
    public class Feed { public Asset Launcher, Out, Mods, Updater; }

    public class State
    {
        public int Launcher, Mods;
        public string LauncherSha = "", SdlSha = "";
        public Dictionary<string, string> Packs = new Dictionary<string, string>();  // what was put in: folder -> its print
        public Dictionary<string, string> Sent = new Dictionary<string, string>();   // Daniel's: what was sent last
        public List<string> Ticked = new List<string>();
    }

    public class Pack { public string Id, Name, Folder, Print; public bool Changed; }

    public static class Core
    {
        public static string Releases = Environment.GetEnvironmentVariable("GH_UPDATER_FEED") ?? "https://api.github.com/repos/attensefx/autochart/releases?per_page=100";
        public static string Repo = "attensefx/autochart";
        public const string GameVersion = "2.5.0";
        static readonly string[] Own = { "custom-song-goals", "fast-song-list", "song-list-skip-ten" };  // the launcher makes these itself
        static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };

        // ---- the game ----
        public static bool IsGame(string folder)
        {
            return !string.IsNullOrEmpty(folder) && File.Exists(Path.Combine(folder, "GHWoRRecomp.exe")) && File.Exists(Path.Combine(folder, "gxnova.dll"));
        }
        static string PlaceFile { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "GH Updater", "game.txt"); } }
        public static string FindGame(string beside)
        {
            if (IsGame(beside)) { Remember(beside); return beside; }
            try { string was = File.ReadAllText(PlaceFile).Trim(); if (IsGame(was)) return was; } catch (IOException) { } catch (UnauthorizedAccessException) { }
            return null;
        }
        public static void Remember(string game)
        {
            try { Directory.CreateDirectory(Path.GetDirectoryName(PlaceFile)); File.WriteAllText(PlaceFile, game); } catch (IOException) { } catch (UnauthorizedAccessException) { }
        }
        public static string VersionOf(string game)
        {
            FileVersionInfo v = FileVersionInfo.GetVersionInfo(Path.Combine(game, "GHWoRRecomp.exe"));
            string text = v.ProductVersion ?? v.FileVersion ?? "";
            Match m = Regex.Match(text, @"\d+\.\d+\.\d+");
            return m.Success ? m.Value : text;
        }
        public static bool Running()
        {
            return Process.GetProcesses().Any(p => p.ProcessName.Equals("GHWoRRecomp", StringComparison.OrdinalIgnoreCase) || p.ProcessName.Equals("GH Warriors of Rock Launcher", StringComparison.OrdinalIgnoreCase));
        }
        public static void Play(string game)
        {
            string launcher = Path.Combine(game, "GH Warriors of Rock Launcher.exe");
            if (!File.Exists(launcher)) launcher = Path.Combine(game, "GHWoRRecomp.exe");
            Process.Start(new ProcessStartInfo(launcher) { WorkingDirectory = game, UseShellExecute = true });
        }

        // ---- what was done before ----
        public static string UserData(string game) { return Path.Combine(game, "userdata"); }
        static string StateFile(string game) { return Path.Combine(UserData(game), "gh_updater.json"); }
        public static State ReadState(string game)
        {
            try { return Json.Deserialize<State>(File.ReadAllText(StateFile(game))) ?? new State(); } catch (Exception) { return new State(); }
        }
        public static void WriteState(string game, State state) { Whole(StateFile(game), Encoding.UTF8.GetBytes(Json.Serialize(state))); }
        static void Whole(string path, byte[] data)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            string next = path + ".new";
            File.WriteAllBytes(next, data);
            if (File.Exists(path)) File.Replace(next, path, null); else File.Move(next, path);
        }

        // ---- what there is ----
        public static string Get(string url)
        {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            if (!url.StartsWith("http")) return File.ReadAllText(url);
            HttpWebRequest r = (HttpWebRequest)WebRequest.Create(url);
            r.UserAgent = "GH-Updater"; r.Accept = "application/vnd.github+json"; r.Timeout = 15000;
            using (WebResponse a = r.GetResponse()) using (StreamReader s = new StreamReader(a.GetResponseStream(), Encoding.UTF8)) return s.ReadToEnd();
        }
        public static Feed ReadFeed(string json, bool mine = false)
        {
            Feed feed = new Feed();
            foreach (object o in Json.Deserialize<object[]>(json))
            {
                Dictionary<string, object> release = (Dictionary<string, object>)o;
                if (release.ContainsKey("draft") && (release["draft"] as bool? ?? false)) continue;
                Match tag = Regex.Match(release["tag_name"] as string ?? "", @"^gh-(launcher|mods|updater)-(\d{1,6})$");
                if (!tag.Success) continue;
                string kind = tag.Groups[1].Value;
                bool held = kind == "launcher" && release.ContainsKey("prerelease") && (release["prerelease"] as bool? ?? false);
                if (held && !mine) continue;
                string wanted = kind == "launcher" ? @"^GH-launcher-edit-\d+\.zip$" : kind == "mods" ? @"^GH-mods-\d+\.zip$" : @"^GH[. ]Updater\.exe$";
                foreach (object a in (System.Collections.IEnumerable)release["assets"])
                {
                    Dictionary<string, object> file = (Dictionary<string, object>)a;
                    if (!Regex.IsMatch(file["name"] as string ?? "", wanted)) continue;
                    string digest = file.ContainsKey("digest") ? file["digest"] as string ?? "" : "";
                    Asset found = new Asset { Number = int.Parse(tag.Groups[2].Value), Kind = kind, Name = (string)file["name"], Url = (string)file["browser_download_url"], Size = Convert.ToInt64(file["size"]), Sha256 = digest.StartsWith("sha256:") ? digest.Substring(7) : "", Held = held, Release = release.ContainsKey("id") ? Convert.ToInt64(release["id"]) : 0 };
                    if (kind == "launcher" && (feed.Launcher == null || feed.Launcher.Number < found.Number)) feed.Launcher = found;
                    if (kind == "launcher" && !held && (feed.Out == null || feed.Out.Number < found.Number)) feed.Out = found;
                    if (kind == "mods" && (feed.Mods == null || feed.Mods.Number < found.Number)) feed.Mods = found;
                    if (kind == "updater" && (feed.Updater == null || feed.Updater.Number < found.Number)) feed.Updater = found;
                }
            }
            return feed;
        }
        public static bool LauncherDue(string game, State state, Feed feed)
        {
            if (feed.Launcher == null) return false;
            if (state.Launcher < feed.Launcher.Number) return true;
            // An update of the game, or a file put back by hand, replaces ours.
            return state.LauncherSha != Sha(Path.Combine(game, "gxnova.dll"));
        }
        public static bool ModsDue(State state, Feed feed) { return feed.Mods != null && state.Mods < feed.Mods.Number; }

        public static string Sha(string path)
        {
            if (!File.Exists(path)) return "";
            using (SHA256 h = SHA256.Create()) using (FileStream f = File.OpenRead(path)) return BitConverter.ToString(h.ComputeHash(f)).Replace("-", "").ToLowerInvariant();
        }
        public static string Download(Asset asset, string folder, Action<double> progress)
        {
            Directory.CreateDirectory(folder);
            string to = Path.Combine(folder, asset.Name);
            if (asset.Url.StartsWith("http"))
            {
                ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
                HttpWebRequest r = (HttpWebRequest)WebRequest.Create(asset.Url);
                r.UserAgent = "GH-Updater"; r.Timeout = 30000; r.ReadWriteTimeout = 60000;
                using (WebResponse a = r.GetResponse()) using (Stream from = a.GetResponseStream()) using (FileStream file = File.Create(to))
                {
                    byte[] block = new byte[1 << 16]; long done = 0; int n;
                    while ((n = from.Read(block, 0, block.Length)) > 0) { file.Write(block, 0, n); done += n; if (progress != null && asset.Size > 0) progress(Math.Min(1.0, (double)done / asset.Size)); }
                }
            }
            else File.Copy(asset.Url, to, true);
            if (new FileInfo(to).Length != asset.Size) throw new Told("The download was cut short. Check your internet and try again.");
            if (asset.Sha256 != "" && Sha(to) != asset.Sha256) throw new Told("The download is damaged. Try again.");
            return to;
        }

        // ---- putting it in ----
        public static string Backups(string game) { return Path.Combine(UserData(game), "Updater backups"); }

        public static void InstallLauncher(string game, State state, Asset asset, string zip)
        {
            if (Running()) throw new Told("Close Guitar Hero and its launcher first, then try again.");
            string version = VersionOf(game);
            if (version != GameVersion) throw new Told("This launcher is for game version " + GameVersion + ", and yours is " + version + ". Update the game first.");
            string[] files = { "gxnova.dll", "SDL3.dll" };
            Dictionary<string, byte[]> next = new Dictionary<string, byte[]>();
            using (ZipArchive z = ZipFile.OpenRead(zip))
                foreach (string name in files)
                {
                    ZipArchiveEntry e = z.Entries.FirstOrDefault(x => x.Name.Equals(name, StringComparison.OrdinalIgnoreCase));
                    if (e == null || e.Length < 100000 || e.Length > 200000000) throw new Told("The launcher's download is not complete. Nothing was changed.");
                    using (Stream s = e.Open()) using (MemoryStream m = new MemoryStream()) { s.CopyTo(m); next[name] = m.ToArray(); }
                }
            string keep = Path.Combine(Backups(game), "Launcher");
            Directory.CreateDirectory(keep);
            foreach (string name in files)
            {
                string now = Path.Combine(game, name);
                if (!File.Exists(now)) continue;
                string first = Path.Combine(keep, name + ".original");
                if (!File.Exists(first)) File.Copy(now, first);
                File.Copy(now, Path.Combine(keep, name + ".before"), true);
            }
            List<string> done = new List<string>();
            try { foreach (string name in files) { done.Add(name); Whole(Path.Combine(game, name), next[name]); } }
            catch (Exception)
            {
                foreach (string name in done) { string was = Path.Combine(keep, name + ".before"); if (File.Exists(was)) try { File.Copy(was, Path.Combine(game, name), true); } catch (Exception) { } }
                throw;
            }
            state.Launcher = asset.Number;
            state.LauncherSha = Sha(Path.Combine(game, "gxnova.dll"));
            state.SdlSha = Sha(Path.Combine(game, "SDL3.dll"));
            WriteState(game, state);
        }

        static string Root(string game, string kind) { return kind == "Mods" ? Path.Combine(UserData(game), "Mods") : Path.Combine(game, "Characters"); }

        // A zip of Mods/<folder>/... and Characters/<folder>/...: each folder goes in whole, the one of before kept aside.
        public static List<string> InstallMods(string game, State state, Asset asset, string zip)
        {
            if (Running()) throw new Told("Close Guitar Hero and its launcher first, then try again.");
            string work = Path.Combine(UserData(game), ".updater");
            if (Directory.Exists(work)) Directory.Delete(work, true);
            List<string> names = new List<string>();
            try
            {
                using (ZipArchive z = ZipFile.OpenRead(zip))
                    foreach (ZipArchiveEntry e in z.Entries)
                    {
                        string[] parts = e.FullName.Replace('\\', '/').Split('/');
                        if (e.FullName.EndsWith("/")) continue;
                        if (parts.Length < 3 || (parts[0] != "Mods" && parts[0] != "Characters") || parts.Any(p => p == "" || p == "." || p == ".." || p.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)) throw new Told("The mods' download has files it shouldn't. Nothing was changed.");
                        if (Regex.IsMatch(parts[parts.Length - 1], @"\.(exe|dll|bat|cmd|ps1|vbs|js|msi|scr|lnk|com)$", RegexOptions.IgnoreCase)) throw new Told("The mods' download has a program in it. Nothing was changed.");
                        string to = Path.Combine(work, Path.Combine(parts));
                        Directory.CreateDirectory(Path.GetDirectoryName(to));
                        e.ExtractToFile(to);
                        string id = parts[0] + "/" + parts[1];
                        if (!names.Contains(id)) names.Add(id);
                    }
                if (names.Count == 0) throw new Told("The mods' download is empty. Nothing was changed.");
                foreach (string id in names)
                {
                    string kind = id.Substring(0, id.IndexOf('/')), name = id.Substring(id.IndexOf('/') + 1);
                    string from = Path.Combine(work, kind, name), to = Path.Combine(Root(game, kind), name), keep = Path.Combine(Backups(game), kind, name);
                    string print = Print(from);
                    bool there = Directory.Exists(to);
                    if (there && Print(to) == print) { state.Packs[id] = print; continue; }
                    Directory.CreateDirectory(Path.GetDirectoryName(to));
                    if (there)
                    {
                        if (Directory.Exists(keep)) Directory.Delete(keep, true);
                        Directory.CreateDirectory(Path.GetDirectoryName(keep));
                        Directory.Move(to, keep);
                    }
                    try { Directory.Move(from, to); }
                    catch (Exception) { if (there && !Directory.Exists(to)) Directory.Move(keep, to); throw; }
                    // Switched on the first time only: whoever switched one off keeps it off.
                    if (kind == "Mods" && !there && !state.Packs.ContainsKey(id)) SwitchOn(game, name);
                    state.Packs[id] = print;
                }
                state.Mods = asset.Number;
                WriteState(game, state);
            }
            finally { try { if (Directory.Exists(work)) Directory.Delete(work, true); } catch (IOException) { } }
            return names;
        }
        static void SwitchOn(string game, string name)
        {
            string path = Path.Combine(Root(game, "Mods"), "enabled.txt");
            string text = File.Exists(path) ? File.ReadAllText(path) : "# The mod packs on (the launcher's Mods > Packs): a folder of this one a line, in load order, a later one's file winning. Read by the game when it starts.\n";
            if (text.Split('\n').Any(l => l.Trim().Equals(name, StringComparison.OrdinalIgnoreCase))) return;
            if (!text.EndsWith("\n")) text += "\n";
            Whole(path, new UTF8Encoding(false).GetBytes(text + name + "\n"));
        }
        // A folder's files, their names and contents, as one print.
        public static string Print(string folder)
        {
            StringBuilder all = new StringBuilder();
            foreach (string f in Directory.GetFiles(folder, "*", SearchOption.AllDirectories).Select(x => x.Substring(folder.Length + 1).Replace('\\', '/')).Where(x => !Skip(x)).OrderBy(x => x, StringComparer.Ordinal))
                all.Append(f).Append('\0').Append(Sha(Path.Combine(folder, f))).Append('\n');
            using (SHA256 h = SHA256.Create()) return BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(all.ToString()))).Replace("-", "").ToLowerInvariant();
        }
        static bool Skip(string file) { string n = Path.GetFileName(file).ToLowerInvariant(); return n == "desktop.ini" || n == "thumbs.db"; }

        // ---- Daniel's: an update for the others ----
        public static bool CanSend(string game) { return File.Exists(Path.Combine(UserData(game), "gh_updater_send.txt")); }
        public static List<Pack> MyPacks(string game, State state)
        {
            List<Pack> packs = new List<Pack>();
            foreach (string kind in new[] { "Mods", "Characters" })
            {
                string root = Root(game, kind);
                if (!Directory.Exists(root)) continue;
                foreach (string folder in Directory.GetDirectories(root))
                {
                    string name = Path.GetFileName(folder);
                    if (name.StartsWith(".") || Own.Contains(name.ToLowerInvariant())) continue;
                    string said = name, toml = Path.Combine(folder, "mod.toml");
                    if (kind == "Mods")
                    {
                        if (!File.Exists(toml)) continue;
                        string text = File.ReadAllText(toml);
                        Match n = Regex.Match(text, "^name\\s*=\\s*\"(.*)\"\\s*$", RegexOptions.Multiline), v = Regex.Match(text, "^version\\s*=\\s*\"(.*)\"\\s*$", RegexOptions.Multiline);
                        if (n.Success) said = n.Groups[1].Value + (v.Success ? " " + v.Groups[1].Value : "");
                    }
                    string id = kind + "/" + name, print = Print(folder), was;
                    packs.Add(new Pack { Id = id, Name = said, Folder = folder, Print = print, Changed = !state.Sent.TryGetValue(id, out was) || was != print });
                }
            }
            return packs;
        }
        // The file to put on GitHub, and the page to put it on.
        public static string PackUpdate(string game, List<Pack> packs, int number, string to)
        {
            Directory.CreateDirectory(to);
            foreach (string old in Directory.GetFiles(to, "GH-mods-*.zip")) File.Delete(old);
            string zip = Path.Combine(to, "GH-mods-" + number + ".zip");
            using (ZipArchive z = ZipFile.Open(zip, ZipArchiveMode.Create))
                foreach (Pack p in packs)
                    foreach (string f in Directory.GetFiles(p.Folder, "*", SearchOption.AllDirectories))
                        if (!Skip(f)) z.CreateEntryFromFile(f, p.Id + "/" + f.Substring(p.Folder.Length + 1).Replace('\\', '/'), CompressionLevel.Optimal);
            return zip;
        }
        // Those to send: the ticked ones, or before anything was sent, every pack of his own making.
        public static List<Pack> Chosen(State state, List<Pack> packs)
        {
            return packs.Where(p => state.Ticked.Count > 0 ? state.Ticked.Contains(p.Id) : p.Id.StartsWith("Mods/") && !p.Id.StartsWith("Mods/imported-")).ToList();
        }
        // Whether what the friends have is not what these are: one changed, came or went.
        public static bool ModsToSend(State state, Feed feed, List<Pack> chosen)
        {
            return chosen.Count > 0 && (feed.Mods == null || chosen.Any(p => p.Changed) || state.Sent.Keys.Any(id => chosen.All(p => p.Id != id)));
        }
        public static bool LauncherToSend(Feed feed) { return feed.Launcher != null && feed.Launcher.Held; }

        // ---- GitHub's own program, which signs him in and puts the files up ----
        static string Tools { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GH Updater"); } }
        static string Gh { get { return Path.Combine(Tools, "gh.exe"); } }
        public static string GhReleases = "https://api.github.com/repos/cli/cli/releases/latest";
        public static void EnsureGh(Action<double> progress)
        {
            if (File.Exists(Gh)) return;
            Dictionary<string, object> release = (Dictionary<string, object>)Json.DeserializeObject(Get(GhReleases));
            foreach (object a in (System.Collections.IEnumerable)release["assets"])
            {
                Dictionary<string, object> file = (Dictionary<string, object>)a;
                string name = file["name"] as string ?? "", digest = file.ContainsKey("digest") ? file["digest"] as string ?? "" : "";
                if (!name.EndsWith("_windows_amd64.zip") || !digest.StartsWith("sha256:")) continue;
                string temp = Path.Combine(Path.GetTempPath(), "GH Updater gh");
                string zip = Download(new Asset { Name = name, Url = (string)file["browser_download_url"], Size = Convert.ToInt64(file["size"]), Sha256 = digest.Substring(7) }, temp, progress);
                Directory.CreateDirectory(Tools);
                using (ZipArchive z = ZipFile.OpenRead(zip)) z.Entries.First(e => e.Name.Equals("gh.exe", StringComparison.OrdinalIgnoreCase)).ExtractToFile(Gh + ".new", true);
                File.Move(Gh + ".new", Gh);
                Directory.Delete(temp, true);
                return;
            }
            throw new Told("GitHub's sign-in program couldn't be found. Try again later.");
        }
        static string Quoted(string a) { return "\"" + a.Replace("\"", "'") + "\""; }
        // Runs it: what it said, and whether it went well. `heard` gets each line as it comes.
        static bool RunGh(string[] args, out string said, Action<string> heard = null)
        {
            ProcessStartInfo i = new ProcessStartInfo(Gh, string.Join(" ", args.Select(Quoted))) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true, RedirectStandardInput = true, StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8 };
            i.EnvironmentVariables["GH_PROMPT_DISABLED"] = "1"; i.EnvironmentVariables["NO_COLOR"] = "1"; i.EnvironmentVariables["GH_NO_UPDATE_NOTIFIER"] = "1";
            StringBuilder all = new StringBuilder();
            DataReceivedEventHandler take = delegate (object o, DataReceivedEventArgs e) { if (e.Data == null) return; lock (all) all.AppendLine(e.Data); if (heard != null) heard(e.Data); };
            using (Process p = new Process { StartInfo = i })
            {
                p.OutputDataReceived += take; p.ErrorDataReceived += take;
                p.Start(); SigningIn = heard == null ? null : p; p.StandardInput.Close(); p.BeginOutputReadLine(); p.BeginErrorReadLine();
                p.WaitForExit(); SigningIn = null;
                lock (all) said = all.ToString().Trim();
                return p.ExitCode == 0;
            }
        }
        static Process SigningIn;
        public static void StopSignIn() { Process p = SigningIn; try { if (p != null) p.Kill(); } catch (Exception) { } }
        public static bool SignedIn() { string said; return RunGh(new[] { "auth", "token", "--hostname", "github.com" }, out said); }
        // Gives `code` what to type on GitHub's page, and returns once he has.
        public static void SignIn(Action<string> code)
        {
            string said;
            bool ok = RunGh(new[] { "auth", "login", "--hostname", "github.com", "--git-protocol", "https", "--web", "--skip-ssh-key" }, out said, delegate (string line)
            {
                Match m = Regex.Match(line, @"\b[A-Z0-9]{4}-[A-Z0-9]{4}\b");
                if (m.Success) code(m.Value);
            });
            if (!ok || !SignedIn()) throw new Told("The sign-in to GitHub wasn't finished. Nothing was sent.");
        }
        static void Must(string[] args)
        {
            string said;
            if (RunGh(args, out said)) return;
            if (Regex.IsMatch(said, "HTTP 40[134]|not found|permission", RegexOptions.IgnoreCase)) throw new Told("GitHub didn't allow it. Sign in with the account that owns " + Repo + ".");
            throw new Told("GitHub didn't take it. Try again. (" + said.Split('\n').Last().Trim() + ")");
        }
        public static void SendMods(string zip, string tag, List<Pack> packs, bool draft = false)
        {
            string notes = Path.Combine(Path.GetDirectoryName(zip), "notes.txt");
            File.WriteAllText(notes, "For GH Updater, which installs this by itself.\n\n" + string.Join("\n", packs.Select(p => "- " + p.Name)) + "\n", new UTF8Encoding(false));
            List<string> args = new List<string> { "release", "create", tag, zip, "--repo", Repo, "--title", "Guitar Hero mods " + Regex.Match(tag, @"\d+$").Value, "--notes-file", notes, "--latest=false" };
            if (draft) args.Add("--draft");
            Must(args.ToArray());
            File.Delete(notes);
        }
        public static void SendLauncher(Asset launcher) { Must(new[] { "api", "--method", "PATCH", "repos/" + Repo + "/releases/" + launcher.Release, "-F", "prerelease=false", "-f", "make_latest=false" }); }

        // ---- itself ----
        public static void ReplaceSelf(string exe, string next)
        {
            string old = exe + ".old";
            if (File.Exists(old)) File.Delete(old);
            File.Move(exe, old);
            try { File.Copy(next, exe); } catch (Exception) { File.Move(old, exe); throw; }
        }
    }
}
