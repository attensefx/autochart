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
        readonly Button go, other;
        string game; State state; Feed feed; Action onGo, onOther;
        readonly Dictionary<string, TextBlock> marks = new Dictionary<string, TextBlock>();

        public Main()
        {
            Title = "GH Updater"; Width = 460; SizeToContent = SizeToContent.Height; ResizeMode = ResizeMode.CanMinimize; WindowStartupLocation = WindowStartupLocation.CenterScreen;
            Background = Back; FontFamily = new FontFamily("Segoe UI"); UseLayoutRounding = true; SnapsToDevicePixels = true;
            go = Make(true); other = Make(false);
            go.Click += delegate { if (onGo != null) onGo(); };
            other.Click += delegate { if (onOther != null) onOther(); };
            foreach (UIElement e in new UIElement[] { title, said, rows, bar, go, other }) page.Children.Add(e);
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
        void Say(string head, string text, string button, Action press, string second = null, Action pressSecond = null)
        {
            title.Text = head; said.Text = text; said.Foreground = Quiet;
            go.Content = button; go.Visibility = button == null ? Visibility.Collapsed : Visibility.Visible; onGo = press;
            other.Content = second; other.Visibility = second == null ? Visibility.Collapsed : Visibility.Visible; onOther = pressSecond;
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
            try { feed = await Task.Run(delegate { return Core.ReadFeed(Core.Get(Core.Releases)); }); }
            catch (Exception e) { Say("Couldn't look for updates", Reason(e) + " You can still play.", "Play", Play, "Try again", Look); return; }
            string self = Assembly.GetExecutingAssembly().Location;
            if (feed.Updater != null && feed.Updater.Number > Assembly.GetExecutingAssembly().GetName().Version.Major && !Environment.GetCommandLineArgs().Contains("--updated"))
            {
                Say("Updating the updater...", "", null, null);
                try { string next = await Task.Run(delegate { return Core.Download(feed.Updater, Temp, null); }); Core.ReplaceSelf(self, next); Process.Start(self, "--updated"); Close(); return; }
                catch (Exception) { Say("Looking for updates...", "", null, null); }  // it goes on with the one there is
            }
            Offer();
        }
        static string Temp { get { return Path.Combine(Path.GetTempPath(), "GH Updater"); } }
        void Offer()
        {
            Clear();
            bool launcher = Core.LauncherDue(game, state, feed), mods = Core.ModsDue(state, feed);
            int n = (launcher ? 1 : 0) + (mods ? 1 : 0);
            if (feed.Launcher != null) Row("launcher", Words("Launcher " + feed.Launcher.Number), launcher ? "New" : "Up to date", launcher ? Gold : Good);
            if (feed.Mods != null) Row("mods", Words("Characters and mods " + feed.Mods.Number), mods ? "New" : "Up to date", mods ? Gold : Good);
            Row("songs", Words("Songs"), "Google Drive", Quiet);
            string send = Core.CanSend(game) ? "Send an update to friends" : null;
            if (n == 0) Say("You're up to date", "Your settings, scores and your own mods are never touched.", "Play", Play, send, Send);
            else Say(n == 1 ? "1 update from Daniel" : n + " updates from Daniel", "Your settings, scores and your own mods stay as they are.", "Update and play", Update, send ?? "Play without updating", send == null ? (Action)Play : Send);
        }
        async void Update()
        {
            Say("Updating...", "", null, null);
            bar.Value = 0; bar.Visibility = Visibility.Visible;
            Progress<double> at = new Progress<double>(delegate (double v) { bar.Value = v; });
            bool any = false;
            try
            {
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
        async void Send()
        {
            Clear(); Say("Looking at your mods...", "", null, null);
            List<Pack> packs;
            try { packs = await Task.Run(delegate { return Core.MyPacks(game, state); }); }
            catch (Exception e) { Say("Couldn't read your mods", Reason(e), "Back", Offer); return; }
            int next = (feed.Mods == null ? 0 : feed.Mods.Number) + 1;
            Dictionary<Pack, CheckBox> ticks = new Dictionary<Pack, CheckBox>();
            foreach (Pack p in packs)
            {
                CheckBox box = new CheckBox { Content = Words(p.Name), IsChecked = state.Ticked.Contains(p.Id), VerticalContentAlignment = VerticalAlignment.Center };
                ticks[p] = box;
                Row(p.Id, box, state.Sent.ContainsKey(p.Id) ? (p.Changed ? "Changed" : "Sent") : "Not sent yet", p.Changed && state.Sent.ContainsKey(p.Id) ? Gold : Quiet);
            }
            Say("Send an update to friends", "Tick everything they should have. The launcher goes to them by itself. Anyone can see what's on your GitHub page, so only send mods you're happy to make public.", "Make the update", async delegate
            {
                List<Pack> chosen = ticks.Where(t => t.Value.IsChecked == true).Select(t => t.Key).ToList();
                if (chosen.Count == 0) { said.Text = "Tick at least one first."; said.Foreground = Bad; return; }
                Say("Packing...", "", null, null);
                string folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "GH Updater");
                string zip;
                try { zip = await Task.Run(delegate { return Core.PackUpdate(game, chosen, next, folder); }); }
                catch (Exception e) { Say("That didn't work", Reason(e), "Back", Offer); said.Foreground = Bad; return; }
                Clear();
                Action open = delegate { Process.Start("explorer.exe", "/select,\"" + zip + "\""); Process.Start(new ProcessStartInfo(Core.SendPage(next, chosen)) { UseShellExecute = true }); };
                Say("Two steps left", "1. Drag " + Path.GetFileName(zip) + " onto the box \"Attach binaries\" on the GitHub page, and wait for it to finish.\n2. Press Publish release.\n\nYour friends get it the next time they open GH Updater.", "Open the page and the file", open, "Done, I published it", async delegate
                {
                    Say("Checking...", "", null, null);
                    try { feed = await Task.Run(delegate { return Core.ReadFeed(Core.Get(Core.Releases)); }); } catch (Exception) { }
                    if (feed.Mods == null || feed.Mods.Number < next) { Say("It isn't there yet", "GitHub doesn't show " + Path.GetFileName(zip) + " yet. Check that the file finished uploading and that you pressed Publish release.", "Open the page and the file", open, "Back", Offer); said.Foreground = Bad; return; }
                    foreach (Pack p in chosen) { state.Sent[p.Id] = p.Print; state.Packs[p.Id] = p.Print; }
                    state.Ticked = chosen.Select(p => p.Id).ToList(); state.Mods = next;  // these are his own
                    Core.WriteState(game, state); Offer();
                });
            }, "Back", Offer);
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
