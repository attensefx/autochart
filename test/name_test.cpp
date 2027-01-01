// The song list's name for the player's songs, tried on the released game: started and never let run.
#include "song_list_name.h"
#include <cstdio>
int wmain(int, wchar_t** a) {
  STARTUPINFOW s{sizeof s};
  PROCESS_INFORMATION p{};
  std::wstring line = L"\"" + std::wstring(a[1]) + L"\"";
  if (!CreateProcessW(a[1], line.data(), nullptr, nullptr, FALSE, CREATE_SUSPENDED, nullptr, nullptr, &s, &p)) return 2;
  const std::string first = launcher::NameCustomSongs(p.hProcess, a[1]), again = launcher::NameCustomSongs(p.hProcess, a[1]);
  const std::string other = launcher::NameCustomSongs(p.hProcess, L"C:\\Windows\\System32\\notepad.exe");
  TerminateProcess(p.hProcess, 0);
  std::printf("song list name: %s; again: %s; another program: %s\n", first.c_str(), again.c_str(), other.c_str());
  return first == "changed" && again == "not found in memory" && other == "not in this version of the game" ? 0 : 1;
}
