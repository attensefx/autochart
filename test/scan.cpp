// scan_test <songs folder> <library folder>: what pressing Update does.
#include <cstdio>
#include <filesystem>
#include <vector>
#include <fstream>
#include "clonehero_import.h"
#include "song_goals.h"
int wmain(int argc, wchar_t** argv) {
  if (argc < 3) return 2;
  const launcher::CloneHeroResult r = launcher::ScanCloneHero(std::vector<std::filesystem::path>{argv[1]}, argv[2]);
  std::printf("ok %d error '%s' songs %d converted %d left out %d\n", int(r.ok), r.error.c_str(), r.songs, r.converted, r.left_out);
  if (argc > 3) {  // the songs' goals, after a stand-in for the game's own file
    namespace gh = launcher::gh;
    const std::filesystem::path files = std::filesystem::path(argv[3]) / "game", mods = std::filesystem::path(argv[3]) / "Mods";
    launcher::goals::Entry one, last;
    one.words = {gh::Key(".stat"), 0, 0, 0, gh::Key("songs\\again.stat"), gh::Key("again"), 0, 0};
    one.data.resize(launcher::goals::kRecord, 0);
    last.words = {gh::Key(".last"), 0, 0, 0, 0, 0, 0, 0};
    last.data.resize(4, 0);
    const auto pak = launcher::goals::Packed(launcher::goals::WritePak({one, last}));
    launcher::goals::Save(files / "data" / "compressed" / "PAK" / "songstat.pak.xen", pak.data(), pak.size());
    for (int again = 0; again < 2; ++again) {
      const auto made = launcher::goals::Update(argv[2], files, mods);
      const auto back = launcher::goals::ReadPak(gh::Inflate(launcher::goals::ReadWhole(
          mods / "custom-song-goals" / "files" / "data" / "compressed" / "PAK" / "songstat.pak.xen")));
      std::printf("goals %d left out %d records %d\n", made.songs, made.left_out, int(back.size()));
    }
    std::ifstream on(mods / "enabled.txt");
    for (std::string line; std::getline(on, line);) std::printf("on: %s\n", line.c_str());
  }
  return r.ok ? 0 : 1;
}
