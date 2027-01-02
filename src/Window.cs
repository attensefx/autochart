using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;

[assembly: AssemblyTitle("GH Updater")]
[assembly: AssemblyProduct("GH Updater")]
[assembly: AssemblyDescription("Keeps the Guitar Hero launcher edit and mods up to date")]

namespace GhUpdater
{
    public class Main : Window
    {
        static Brush C(string hex) { Brush b = new SolidColorBrush((Color)ColorConverter.ConvertFromString(hex)); b.Freeze(); return b; }
        static readonly Brush Back = C("#1B1714"), Ink = C("#F0E8DA"), Quiet = C("#B8AB95"), Line = C("#3C342A"), Gold = C("#E8B93A"), Dark = C("#241A04"), Good = C("#8CCF7E"), Bad = C("#F0907F");
        readonly StackPanel page = new StackPanel { Margin = new Thickness(24, 20, 24, 22) };
        readonly TextBlock title = new TextBlock { FontSize = 20, FontWeight = FontWeights.Medium, Foreground = Ink, TextWrapping = TextWrapping.Wrap };
        readonly TextBlock said = new TextBlock { FontSize = 13, Foreground = Quiet, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 4, 0, 12) };
        readonly StackPanel rows = new StackPanel();
        readonly ProgressBar bar = new ProgressBar { Height = 4, Margin = new Thickness(0, 14, 0, 0), Maximum = 1, Background = Line, Foreground = Gold, BorderThickness = new Thickness(0), Visibility = Visibility.Hidden };
        readonly Button go, other, third;
        string game; State state; Feed feed; Action onGo, onOther, onThird; List<Pack> mine;
        readonly Dictionary<string, TextBlock> marks = new Dictionary<string, TextBlock>();

        public Main()
        {
            Title = "GH Updater"; Width = 460; SizeToContent = SizeToContent.Height; ResizeMode = ResizeMode.CanMinimize; WindowStartupLocation = WindowStartupLocation.CenterScreen;
            Background = Back; FontFamily = new FontFamily("Segoe UI"); UseLayoutRounding = true; SnapsToDevicePixels = true;
            go = Make(true); other = Make(false); third = Make(false);
            go.Click += delegate { if (onGo != null) onGo(); };
            other.Click += delegate { if (onOther != null) onOther(); };
            third.Click += delegate { if (onThird != null) onThird(); };
            Closed += delegate { Core.StopSignIn(); };
            foreach (UIElement e in new UIElement[] { title, said, rows, bar, go, other, third }) page.Children.Add(e);
            Content = page;
            Loaded += delegate { Look(); };
        }
        Button Make(bool main)
        {
            Button b = new Button { Height = main ? 42 : 30, FontSize = main ? 15 : 13, FontWeight = main ? FontWeights.Medium : FontWeights.Normal, Foreground = main ? Dark : Quiet, Background = main ? Gold : Brushes.Transparent, BorderThickness = new Thickness(0), Margin = new Thickness(0, main ? 14 : 6, 0, 0), Cursor = System.Windows.Input.Cursors.Hand };
            FrameworkElementFactory edge = new FrameworkElementFactory(typeof(Border)), text = new FrameworkElementFactory(typeof(ContentPresenter));
            edge.SetValue(Border.CornerRadiusProperty, new CornerRadius(6)); edge.SetBinding(Border.BackgroundProperty, new System.Windows.Data.Binding("Background") { RelativeSource = System.Windows.Data.RelativeSource.TemplatedParent });
            text.SetValue(HorizontalAlignmentProperty, HorizontalAlignment.Center); text.SetValue(VerticalAlignmentProperty, VerticalAlignment.Center); edge.AppendChild(text);
            b.Template = new ControlTemplate(typeof(Button)) { VisualTree = edge };
            b.MouseEnter += delegate { b.Opacity = 0.88; }; b.MouseLeave += delegate { b.Opacity = 1; };
            return b;
        }
        void Say(string head, string text, string button, Action press, string second = null, Action pressSecond = null, string last = null, Action pressLast = null)
        {
            title.Text = head; said.Text = text; said.Foreground = Quiet;
            go.Content = button; go.Visibility = button == null ? Visibility.Collapsed : Visibility.Visible; onGo = press;
            other.Content = second; other.Visibility = second == null ? Visibility.Collapsed : Visibility.Visible; onOther = pressSecond;
            third.Content = last; third.Visibility = last == null ? Visibility.Collapsed : Visibility.Visible; onThird = pressLast;
        }
        void Row(string key, UIElement what, string mark, Brush color)
        {
            TextBlock m = new TextBlock { Text = mark, Foreground = color, FontSize = 13, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(12, 0, 0, 0) };
            DockPanel d = new DockPanel { LastChildFill = true };
            DockPanel.SetDock(m, Dock.Right); d.Children.Add(m); d.Children.Add(what);
            rows.Children.Add(new Border { BorderBrush = Line, BorderThickness = new Thickness(0, 0, 0, 1), Padding = new Thickness(0, 9, 0, 9), Child = d });
            marks[key] = m;
        }
        static TextBlock Words(string text) { return new TextBlock { Text = text, FontSize = 14, Foreground = Ink, TextWrapping = TextWrapping.Wrap }; }
        void Mark(string key, string text, Brush color) { TextBlock m; if (marks.TryGetValue(key, out m)) { m.Text = text; m.Foreground = color; } }
        void Clear() { rows.Children.Clear(); marks.Clear(); bar.Visibility = Visibility.Hidden; }
        static string Reason(Exception e)
        {
            while (e is AggregateException && e.InnerException != null) e = e.InnerException;
            if (e is Told) return e.Message;
            if (e is WebException) return "GitHub can't be reached right now. Check your internet.";
            if (e is UnauthorizedAccessException) return "Windows won't let the updater change the game's folder. Close it, right-click GH Updater and choose Run as administrator.";
            return e.Message;
        }

        async void Look()
        {
            Clear();
            game = Core.FindGame(AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\'));
            if (game == null) { Say("Where is your game?", "Choose the folder that has GHWoRRecomp.exe in it. You only do this once.", "Choose the folder", Choose); return; }
            state = Core.ReadState(game);
            Say("Looking for updates...", "", null, null);
            try { feed = await Task.Run(delegate { Feed got = Core.ReadFeed(Core.Get(Core.Releases), Core.CanSend(game)); mine = Core.CanSend(game) ? Core.MyPacks(game, state) : null; return got; }); }
            catch (Exception e) { Say("Couldn't look for updates", Reason(e) + " You can still play.", "Play", Play, "Try again", Look); return; }
            string self = Assembly.GetExecutingAssembly().Location;
            if (feed.Updater != null && feed.Updater.Number > Assembly.GetExecutingAssembly().GetName().Version.Major && !Environment.GetCommandLineArgs().Contains("--updated"))
            {
                Say("Updating the updater...", "", null, null);
                try { string next = await Task.Run(delegate { return Core.Download(feed.Updater, Temp, null); }); Core.ReplaceSelf(self, next); Process.Start(self, "--updated" + (Now ? " --now" : "")); Close(); return; }
                catch (Exception) { Say("Looking for updates...", "", null, null); }  // it goes on with the one there is
            }
            if (Now && (Core.LauncherDue(game, state, feed) || Core.ModsDue(state, feed))) { Offer(); Update(); } else Offer();
        }
        // The launcher opened it, and closes: no button to press.
        static bool Now { get { return Environment.GetCommandLineArgs().Contains("--now"); } }
        static string Temp { get { return Path.Combine(Path.GetTempPath(), "GH Updater"); } }
        void Offer()
        {
            Clear();
            bool launcher = Core.LauncherDue(game, state, feed), mods = Core.ModsDue(state, feed);
            int n = (launcher ? 1 : 0) + (mods ? 1 : 0);
            if (feed.Launcher != null) Row("launcher", Words("Launcher " + feed.Launcher.Number), launcher ? "New" : "Up to date", launcher ? Gold : Good);
            if (feed.Mods != null) Row("mods", Words("Characters and mods " + feed.Mods.Number), mods ? "New" : "Up to date", mods ? Gold : Good);
            Row("songs", Words("Songs"), "Google Drive", Quiet);
            if (mine == null)
            {
                if (n == 0) Say("You're up to date", "Your settings, scores and your own mods are never touched.", "Play", Play);
                else Say(n == 1 ? "1 update from Daniel" : n + " updates from Daniel", "Your settings, scores and your own mods stay as they are.", "Update and play", Update, "Play without updating", Play);
                return;
            }
            // Daniel's: his own update first, then what his friends don't have.
            List<Pack> chosen = Core.Chosen(state, mine);
            bool sendLauncher = Core.LauncherToSend(feed), sendMods = Core.ModsToSend(state, feed, chosen);
            if (sendLauncher && !launcher) Mark("launcher", "Not sent yet", Gold);
            if (sendMods && !mods) { if (feed.Mods == null) Row("mods", Words("Characters and mods"), "Not sent yet", Gold); else Mark("mods", "Changed", Gold); }
            string choose = "Choose what to send";
            if (n > 0) Say(n == 1 ? "1 update for you" : n + " updates for you", sendLauncher ? "Try it first. Your friends only get it when you press Send." : "Your settings, scores and your own mods stay as they are.", "Update and play", Update, sendLauncher || sendMods ? "Send to friends now" : "Play without updating", sendLauncher || sendMods ? (Action)Send : Play, choose, Choices);
            else if (sendLauncher || sendMods) Say("Ready to send", "Your friends get everything marked in yellow. Their launcher tells them." + (state.Ticked.Count == 0 && sendMods ? " This sends " + string.Join("; ", chosen.Select(p => p.Name)) + ", and your GitHub page is public, so anyone could download it." : ""), "Send to friends", Send, "Play", Play, choose, Choices);
            else Say("Everyone's up to date", "Change a mod and it shows up here, ready to send.", "Play", Play, choose, Choices);
        }
        async void Update()
        {
            Say("Updating...", "", null, null);
            bar.Value = 0; bar.Visibility = Visibility.Visible;
            Progress<double> at = new Progress<double>(delegate (double v) { bar.Value = v; });
            bool any = false;
            try
            {
                if (Now && Core.Running()) { said.Text = "Waiting for the launcher to close..."; for (int i = 0; i < 240 && Core.Running(); i++) await Task.Delay(500); said.Text = ""; }
                if (Core.Running()) throw new Told("Close Guitar Hero and its launcher first, then try again.");
                if (Core.LauncherDue(game, state, feed))
                {
                    any = true; Mark("launcher", "Downloading", Gold);
                    await Task.Run(delegate { Core.InstallLauncher(game, state, feed.Launcher, Core.Download(feed.Launcher, Temp, ((IProgress<double>)at).Report)); });
                    Mark("launcher", "Updated", Good);
                }
                if (Core.ModsDue(state, feed))
                {
                    any = true; bar.Value = 0; Mark("mods", "Downloading", Gold);
                    await Task.Run(delegate { Core.InstallMods(game, state, feed.Mods, Core.Download(feed.Mods, Temp, ((IProgress<double>)at).Report)); });
                    Mark("mods", "Updated", Good);
                }
            }
            catch (Exception e) { bar.Visibility = Visibility.Hidden; Say("That didn't finish", Reason(e), "Try again", Update, "Play anyway", Play); said.Foreground = Bad; return; }
            finally { try { if (Directory.Exists(Temp)) Directory.Delete(Temp, true); } catch (IOException) { } }
            bar.Visibility = Visibility.Hidden;
            Say(any ? "All updated" : "You're up to date", "Starting the game...", null, null);
            Play();
        }
        async void Play()
        {
            try { Core.Play(game); } catch (Exception e) { Say("The game didn't start", Reason(e), "Try again", Play); return; }
            await Task.Delay(1200); Close();
        }
        void Choose()
        {
            Microsoft.Win32.OpenFileDialog d = new Microsoft.Win32.OpenFileDialog { Title = "Choose GHWoRRecomp.exe", Filter = "The game|GHWoRRecomp.exe" };
            if (d.ShowDialog(this) != true) return;
            string folder = Path.GetDirectoryName(d.FileName);
            if (!Core.IsGame(folder)) { Say("That isn't the game's folder", "Choose GHWoRRecomp.exe in the folder you play from.", "Choose the folder", Choose); return; }
            Core.Remember(folder); Look();
        }

        // ---- Daniel's side ----
        void Choices()
        {
            Clear();
            Dictionary<Pack, CheckBox> ticks = new Dictionary<Pack, CheckBox>();
            List<Pack> now = Core.Chosen(state, mine);
            foreach (Pack p in mine)
            {
                CheckBox box = new CheckBox { Content = Words(p.Name), IsChecked = now.Contains(p), VerticalContentAlignment = VerticalAlignment.Center };
                ticks[p] = box;
                Row(p.Id, box, state.Sent.ContainsKey(p.Id) ? (p.Changed ? "Changed" : "Sent") : "Not sent yet", p.Changed && state.Sent.ContainsKey(p.Id) ? Gold : Quiet);
            }
            Say("What should friends have?", "Send uses these from now on. Your GitHub page is public, so only tick mods you're happy for anyone to download.", "Done", delegate
            {
                List<string> on = ticks.Where(t => t.Value.IsChecked == true).Select(t => t.Key.Id).ToList();
                if (on.Count == 0) { said.Text = "Tick at least one first."; said.Foreground = Bad; return; }
                state.Ticked = on; Core.WriteState(game, state); Offer();
            }, "Back", Offer);
        }
        async void Send()
        {
            List<Pack> chosen = Core.Chosen(state, mine);
            bool launcher = Core.LauncherToSend(feed), mods = Core.ModsToSend(state, feed, chosen);
            Clear();
            if (launcher) Row("launcher", Words("Launcher " + feed.Launcher.Number), "Waiting", Quiet);
            if (mods) foreach (Pack p in chosen) Row(p.Id, Words(p.Name), "Waiting", Quiet);
            Say("Sending...", "", null, null);
            bar.IsIndeterminate = true; bar.Visibility = Visibility.Visible;
            string folder = Path.Combine(Path.GetTempPath(), "GH Updater send");
            try
            {
                await Task.Run(delegate { Core.EnsureGh(null); });
                if (!await Task.Run(delegate { return Core.SignedIn(); }))
                {
                    Say("Sign in to GitHub, once", "Getting your code...", null, null);
                    await Task.Run(delegate { Core.SignIn(delegate (string code) { Dispatcher.BeginInvoke((Action)delegate { Code(code); }); }); });
                    Activate(); Say("Sending...", "", null, null);
                }
                if (mods)
                {
                    foreach (Pack p in chosen) Mark(p.Id, "Uploading", Gold);
                    int next = (feed.Mods == null ? 0 : feed.Mods.Number) + 1;
                    await Task.Run(delegate { Core.SendMods(Core.PackUpdate(game, chosen, next, folder), "gh-mods-" + next, chosen); });
                    state.Sent = chosen.ToDictionary(p => p.Id, p => p.Print);
                    foreach (Pack p in chosen) { p.Changed = false; state.Packs[p.Id] = p.Print; Mark(p.Id, "Sent", Good); }
                    state.Ticked = chosen.Select(p => p.Id).ToList(); state.Mods = next;  // these are his own
                    Core.WriteState(game, state);
                }
                if (launcher) { Mark("launcher", "Sending", Gold); await Task.Run(delegate { Core.SendLauncher(feed.Launcher); }); Mark("launcher", "Sent", Good); feed.Launcher.Held = false; }
            }
            catch (Exception e) { bar.IsIndeterminate = false; bar.Visibility = Visibility.Hidden; Say("That didn't send", Reason(e), "Try again", Look); said.Foreground = Bad; return; }
            finally { try { if (Directory.Exists(folder)) Directory.Delete(folder, true); } catch (IOException) { } }
            bar.IsIndeterminate = false; bar.Visibility = Visibility.Hidden;
            Say("Sent", "Your friends' launcher tells them within 20 minutes, or the next time they open it.", "Play", Play, "Done", Close);
        }
        void Code(string code)
        {
            try { Clipboard.SetText(code); } catch (Exception) { }
            Action open = delegate { Process.Start(new ProcessStartInfo("https://github.com/login/device") { UseShellExecute = true }); };
            Say("Sign in to GitHub, once", "Your code is " + code + ". It's copied already.\n\n1. Press the button below and sign in if it asks.\n2. Paste the code and press Continue, then Authorize.\n\nThe page calls it GitHub CLI, which is GitHub's own program. Sending carries on by itself after that.", "Open GitHub", open, "Cancel", delegate { Core.StopSignIn(); });
        }

        [STAThread]
        public static void Main_()
        {
            try { string old = Assembly.GetExecutingAssembly().Location + ".old"; if (File.Exists(old)) File.Delete(old); } catch (Exception) { }
            new Application().Run(new Main());
        }
    }
    static class Start { [STAThread] static void Main() { GhUpdater.Main.Main_(); } }
}
