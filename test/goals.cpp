// goals_test pak <game's songstat.pak.xen> <library folder> <out>   the pak with the library's songs
// goals_test song <game's songstat.pak.xen> <a game song's _song.pak.xen>...   its record made again, beside the game's
#include "song_goals.h"
#include <cstdio>
using namespace launcher;
int main(int c, char** v) {
  if (c < 4) return 2;
  const std::string what = v[1];
  if (what == "update") { const auto m = goals::Update(v[2], v[3], v[4]); std::printf("%d songs, %d left out\n", m.songs, m.left_out); return 0; }
  if (what == "song") {
    const auto game = goals::ReadPak(gh::Inflate(goals::ReadWhole(v[2])));
    for (int i = 3; i < c; ++i) for (const auto& e : goals::ReadPak(gh::Inflate(goals::ReadWhole(v[i])))) {
      if (e.words[0] != gh::Key(".note")) continue;
      const uint32_t song = gh::BE32(e.data, 4);
      const auto r = goals::Record(song, goals::ReadNotes(e.data), game[0].data);
      for (const auto& g : game) if (g.data.size() == goals::kRecord && gh::BE32(g.data, 4) == song) {
        for (const auto* b : {&g.data, &r}) { for (uint8_t x : *b) std::printf("%02x", x); std::printf("\n"); }
      }
    }
  }
}
