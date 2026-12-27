// scan_test <songs folder> <library folder>: what pressing Update does.
#include <cstdio>
#include <filesystem>
#include <vector>
#include "clonehero_import.h"
int wmain(int argc, wchar_t** argv) {
  if (argc < 3) return 2;
  const launcher::CloneHeroResult r = launcher::ScanCloneHero(std::vector<std::filesystem::path>{argv[1]}, argv[2]);
  std::printf("ok %d error '%s' songs %d converted %d left out %d\n", int(r.ok), r.error.c_str(), r.songs, r.converted, r.left_out);
  return r.ok ? 0 : 1;
}
