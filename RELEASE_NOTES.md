**Test version, to find what causes the stutter. Wait for the next one unless you're helping to test.**

An edited launcher file (gxnova.dll) for GHWoR: Ultimate Edition **v2.5.0**. It isn't an official release.

**If you have gh-launcher-20, replace it with this: 20 crashes the game when it starts.**

**Fixed**
- **The crash at the start.** Two mistakes in the game scripts that version 20 makes: a gap the game couldn't read past, and a missing end. The launcher now checks the scripts the same way the game reads them before it uses them.

**New**
- **Stutter record.** If the game stands still for a moment in the middle of a song, the launcher writes down where it was stuck, in logs\stutters.txt. It only reads the game. This is to find the cause; it doesn't fix the stutter yet.

**From version 20, now played in the real game**
- **Your songs as menu music.** The main menu plays 30-second clips of your own songs at random. 120 songs are in the mix at a time, and a different 120 are picked each day.
- **NEW! on new songs.** Songs added in the last 5 days have a yellow "NEW!" after their title in the song list. It starts with songs you add from now on, and goes away by itself.
- **Guests keep Quest progress.** When you win a song in someone else's Quest, your own save gets that song's stars (if they're better than yours) and the chapters the host has opened or finished. Nothing is taken away. The guest needs this launcher. **This one hasn't been tried yet**, as it takes two people online.

These are in one pack, "Launcher extras", in Mods > Packs.

**From before**
- Songs update by themselves when the launcher opens and when you press Play.
- Made for GHWoR 2.5.0. Update the game first: this file doesn't fit older versions.
- Faster song list when you hold up or down.
- Fairer difficulty bars, worked out from how the notes play.
- Up to three automatic band moments in custom songs, or the ones you place yourself in Autochart Extended.
- Each custom song carries its own challenge note counts.
- The game only offers a song online when everyone's copy was converted in the same way, so everyone in the session needs this launcher and the same songs folder.

**Good to know**
- The first time you open it, every song is converted again. For about 260 songs that takes around 10 to 30 seconds.
- Challenges you've already completed stay completed.

**Tested:** the game starts, the menu music changes every 30 seconds, NEW! shows, song previews work, and songs play through to the results.

**To install:** update the game to 2.5.0. Close the game and its launcher, rename gxnova.dll in the game folder to gxnova.dll.original (delete one left from an older version first), copy this one in, then open the launcher. It updates your songs by itself. To undo it, delete the new file and rename the old one back.

An official update replaces this file.

Includes code from [GHWoR: Ultimate Edition](https://github.com/ElGuslml/GHWoR-Ultimate-Edition), Copyright (c) 2026 Gustavo Garcia and the GHWoR: Ultimate Edition contributors. GPL-3.0-only with additional terms; the source is the `launcher` branch.
