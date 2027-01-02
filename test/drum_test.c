// Plays a Warriors of Rock kit's recorded hits (drum_kit.txt) through the filter taken out of the patched SDL (drumf.c).
#include <stdio.h>
#include <string.h>
#define SDL_zerop(x) memset(x, 0, sizeof(*(x)))
#define SDL_max(a, b) ((a) > (b) ? (a) : (b))
#include "drumf.c"
int main(int argc, char **argv) {
  // What each part of the recording should pass on, red yellow blue orange green kick: at least and at most.
  static const int want[13][6][2] = {{{0,0},{0,0},{10,11},{0,0},{0,0},{0,0}}, {{0,0},{0,0},{0,0},{0,0},{10,10},{0,0}}, {{0,0},{0,0},{5,5},{0,0},{0,0},{0,0}},
    {{0,0},{0,0},{5,5},{0,0},{0,0},{0,0}}, {{0,0},{0,0},{9,10},{0,0},{10,10},{0,0}}, {{0,0},{0,0},{6,6},{0,0},{9,9},{0,0}}, {{5,5},{0,0},{0,0},{0,0},{0,0},{0,0}},
    {{0,0},{5,5},{0,0},{0,0},{0,0},{0,0}}, {{0,0},{0,0},{0,0},{5,5},{0,0},{0,0}}, {{0,0},{0,0},{0,0},{0,0},{0,0},{5,5}}, {{5,5},{0,0},{0,0},{5,5},{0,0},{0,0}}, {{6,6},{0,0},{0,0},{0,0},{0,0},{0,0}}, {{0,0},{0,0},{0,0},{0,0},{1,1},{1,1}}};
  FILE *in = fopen(argv[1], "r"); char line[400]; DrumFilter f; double t = 0, off = 0; int raw = 0, hard[6] = {0}, part = -1, seen[6] = {0}, bad = 0;
  DrumReset(&f);
  for (;;) {
    char *ok = fgets(line, sizeof line, in); double at; unsigned b, lt, rt, lx, ly, rx, ry; int p;
    int row = ok && sscanf(line, "%lf %x %x %x %x %x %x %x", &at, &b, &lt, &rt, &lx, &ly, &rx, &ry) == 8;
    double to = row ? at + off : t + 200;
    for (; t < to; t += 1) { int was = f.down; DrumUpdate(&f, raw, hard, t); for (p = 0; p < 6; p++) seen[p] += (f.down & ~was) >> p & 1; }
    if (row) { raw = 0; for (p = 0; p < 6; p++) if (b & s_DrumButtons[p]) raw |= 1 << p; DrumVelocities(ly, rx, ry, hard); p = f.down; DrumUpdate(&f, raw, hard, t); { int q; for (q = 0; q < 6; q++) seen[q] += (f.down & ~p) >> q & 1; } continue; }
    if (part >= 0 && (!ok || line[0] == '=')) { int fine = 1; for (p = 0; p < 6; p++) fine &= seen[p] >= want[part][p][0] && seen[p] <= want[part][p][1];
      printf("%s part %d: red %d yellow %d blue %d orange %d green %d kick %d\n", fine ? "ok  " : "FAIL", part + 1, seen[0], seen[1], seen[2], seen[3], seen[4], seen[5]); bad |= !fine; }
    if (!ok) break;
    if (line[0] == '=') part++;
    memset(seen, 0, sizeof seen); off = t; raw = 0;
  }
  return bad || part != 12;
}
