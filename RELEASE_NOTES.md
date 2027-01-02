**If you have gh-launcher-20, replace it with this: 20 crashes the game when it starts.**

**Fixed**
- **A drum pad that hits twice.** On a worn Guitar Hero kit, one stroke on red could count as two hits about 0.06 seconds apart, and the second one ended your streak. The second one is now dropped, on every pad but the kick. It only affects hits closer together than anyone plays one pad by hand. A hard orange no longer sets off green or blue either. In a recorded song this removed 15 wrong hits and kept all 607 right ones.
- **A false blue just before a green.** Hitting green could set off a very soft blue a moment earlier, which still counted. It's dropped now. A very soft real blue counts 0.01 seconds later because of this.
- **Red and orange hit together on a drum kit.** A softer orange under a hard red could be taken for a false hit and dropped. So could a soft second hit in a fast roll. Both count now.
- **The launcher extras load again.** In versions 38 and 41, the songs-each and countdown lines in the lobby, your songs as menu music and NEW! on new songs could all be missing. One of the game's other language files had no room for the new lines, and that stopped the whole pack.

**New**
- **Drum hits are written down.** While you play on a Guitar Hero kit, every hit it sends and every hit the game gets goes in logs\drum_hits.txt, so a false hit can be found afterwards. It stays on your PC, and only the last two games are kept.
- **Guitar Hero drum kits: no more false hits.** Hitting the blue pad shook the green one enough to count as a hit too, and green did the same to blue and yellow. The launcher's controller file now compares how hard each pad was hit and drops the one that only shook. Set up from a real Warriors of Rock kit on Xbox 360. Hitting two pads together still counts as both, though a soft green under a hard yellow can be missed.
- **Custom songs use all five drum lanes of a Guitar Hero kit.** They're charted for Rock Band's four pads, so the orange cymbal never had a note. Now the hi-hat is yellow, ride and crash cymbals are orange, the snare is red, and the toms are blue and green. Charts that don't say which hits are cymbals get a best guess. Your songs are converted again once, by themselves. Everyone you play online with needs this launcher.
- **The launcher tells you when Daniel sends an update.** A window says what's new. Press Update and the launcher closes, updates and opens again by itself. Press Later and a yellow card stays on the first page until you're ready.
- **Pick more than one song each in Quickplay+ online.** The lobby has two new lines under Venue, which the host sets by pressing green:
  - **Songs each:** 1, 2, 3, 4, 5 or 10. It starts at 3.
  - **Countdown:** 15, 30, 60 or 120 seconds, or None. It starts at 60. With None, picking ends once everyone has used all their picks.
  - Everyone in the session needs this launcher. Both go back to 3 and 60 when you restart the game. **This hasn't been tried in a real online session yet.**
- **The singer is picked for you.** The launcher listens to each song's vocals and sets the singer on stage to male or female. With two singers, it picks the one who sings more.
  - It happens by itself while the launcher is open. The first time can take around 10 to 20 minutes for about 300 songs. Each song is only listened to once, so after that it's only new songs. You can play at any time: it carries on next time the launcher is open.
  - It goes by the sound of the voice, not how high it is, as many men in rock sing higher than women. In a test on 134 songs, 133 came out right. The miss was Michael Jackson as a child in the Jackson 5.
  - To change one, pick the singer on the song's page as before. Your choice always wins.
  - Songs without a separate vocals file are skipped and stay as they were.
- **Your songs come first in the song list.** It opens on songs added in the last 5 days ("Custom Songs / New"), then the rest of yours ("Custom Songs / Your Library"), then the game's own ("Official Songs (GHWoR)", then "Official Songs (Still Locked)"). The Jump menu uses the same names. Playlists you made with folders stay, inside Your Library. No song or chart is changed.
- **Calibration for each sound output.** Settings > Calibration keeps an audio and video lag for your speakers, headphones and TV. Switch output while you play, and the next song (or a restart) uses the right one. Set the calibration inside the game to 0 and 0 first, as the two add up. The launcher tells you if you forget. **This hasn't been tried in the real game with this launcher yet.**

**From version 26**
- **A fix for the short freezes in songs** (a second file in the zip, SDL3.dll). On the PC it was tested on, with two guitars, the random freezes stopped. A short one can still happen when a guitar switches off. The two causes:
  - Windows sometimes takes 0.1 seconds to answer about a guitar or its battery, and the whole game waited. Each guitar is now read on the side.
  - Whenever a USB or wireless device came or went, the game searched for controllers up to three times, 0.1 seconds each. That now happens on the side too, and the game only waits when a real controller came or went.
- **Stutter record.** If the game still stands still for a moment in a song, the launcher writes down where it was stuck, in logs\stutters.txt.

**Fixed**
- **The crash at the start in version 20.** The launcher now checks the game scripts it makes the same way the game reads them.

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

**To install:** update the game to 2.5.0. Close the game and its launcher, rename gxnova.dll and SDL3.dll in the game folder to gxnova.dll.original and SDL3.dll.original, copy the two new ones in, then open the launcher. It updates your songs by itself. To undo it, delete the new files and rename the old ones back.

An official update replaces these files.

Includes code from [GHWoR: Ultimate Edition](https://github.com/ElGuslml/GHWoR-Ultimate-Edition), Copyright (c) 2026 Gustavo Garcia and the GHWoR: Ultimate Edition contributors. GPL-3.0-only with additional terms; the source is the `launcher` branch.
