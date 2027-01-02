## 0.4.10

**Less of the same note over and over**
- Fast songs often came out as one chord, hit again and again. Long runs like that on Expert and Hard guitar now switch between the chord and a low single note, the way the official Guitar Hero charts do it.
- The app listens to the guitar in the song to decide which hits are the accents, and moves your hand when the guitar moves.
- Every note keeps its timing. Charts you made or edited by hand keep their notes.

**Room at the start and the end**
- Songs that start too quickly get 5 seconds before the first note. Songs that end too quickly get about 4 seconds after the last one.
- This works for hand-made and `.sng` songs too. Their notes only move along with the music.

**Much faster**
- Sending a song again when only its notes changed no longer makes its sound again, and only the changed files are copied. In a test on a one-file song this went from 4 seconds to under a quarter of a second. The first time you send a song after this update still takes the full time.
- Silence is now added without saving the sound again, so there's no quality loss. Before, it was saved a second time.
- New songs are split into instruments faster, and up to four songs are improved at once.

**Smaller songs**
- Exported songs no longer carry working files the game doesn't use, and the project file inside each song is zipped to about a sixth of its size. The music is untouched.

To get all of this in songs you already have, press **Improve them** next to "Can play better" on the Songs page, then **Update** in the Guitar Hero launcher. The old files are kept in Documents, in "Autochart replaced songs".

## 0.4.9

**No more walls of three-note chords**
- Now and then the AI charts a whole strummed song as the same three-note chord over and over. "Overdone charts" on the Songs page now finds these songs, and **Fix it** opens them up.
- Chords become two notes, and quick repeats of a chord become a single note. Three notes stay only where a chord is held. Every note keeps its timing.
- Hard, Medium and Easy are made again from the fixed Expert, so they're lighter too.
- New charts get this by themselves.
- Only charts Autochart made are changed. Charts you made or edited by hand are left alone.

## 0.4.8

**Better Star Power in every song**
- "Improve them" now also fixes Star Power in hand-made songs and `.sng` songs, not only the ones Autochart made.
- Sections with only a note or two are made longer. Sections too close to the end of the song, where you couldn't use them, are moved earlier.
- Parts with no Star Power at all, or only one section, get some.
- **Notes are never changed.** The app compares every note before saving, and leaves the song alone if even one is different. In hand-made songs, sections that were already fine stay exactly where the charter put them.
- The original of each changed song is kept in "Autochart replaced songs" in your Documents.

## 0.4.7

**Missed notes cut out, and the whammy bar bends the sound**
- Songs are now sent with a file for each instrument. Before, most were one file, so the game had nothing to mute or bend. You can turn this off with **Settings > "Mute a part on a miss"**.
- Instruments are split from the full song by AI, so you may still faintly hear your part after a miss.
- Sending a song again now updates its sound too. Before, it often kept the old file.

**Better Star Power**
- No more Star Power for hitting one or two notes.
- No more Star Power so near the end that there's no time to use it.
- This covers the guitar, bass and drums charts Autochart made. Parts you charted or edited by hand are left alone.

**Songs already in your game:** the app checks them in the background after updating. Press **Improve them** on "Can play better", then press **Update** in the Guitar Hero launcher.
- The notes stay exactly as they are.
- Your old files are kept in Documents, in "Autochart replaced songs".
- Songs with separate instruments are about three and a half times the size.

## 0.4.6

**Easier shapes on guitar and bass**

- **No more walls of green and orange.** Green and orange together is now rare: a lone one can stay, but repeated ones become chords your hand can hold.
- **No more "Z" shapes.** A single note between two chords is now the chord's lowest note. Higher ones could be hit without letting go of the chord, so they only looked hard.
- **Fast strumming is less tiring.** Where a song breaks up long walls of chords, very fast parts now give you longer between chords.
- **Hard, Medium and Easy** follow the same rules, including when they're made from Expert.

**Songs you've already charted:** the app checks your library once after updating. Press **Fix them** on "Overdone charts", then send the songs to the game. Nothing is charted again, and charts you made or edited by hand are left alone.

## 0.4.5

**Fixed: every click and scroll freezing the app**
- Each time the song list was drawn, the app unpacked the saved styles of all your songs again, hundreds of times over. The more songs you'd charted, the longer it froze. They're kept in memory now, so clicks, scrolling, searching and switching pages respond straight away.
- Fix them is several times faster, and the app stays usable while it runs.
- Fix them saves its place after each song, so closing the app partway loses nothing.

## 0.4.4

**Fixed: reading songs took forever**
- Google Drive keeps a hidden file in every song folder and changes its date each time Drive starts. The app took that as every song having changed, and read them all again. It ignores that file now.
- What the app has already read is kept, so this update doesn't read everything again.
- New and changed songs are read several at a time, in the background, while you use the app.

## 0.4.3

**Fixed: the app freezing**
- Every time you came back to the window, all the buttons locked while the app looked through your song folder. With the folder on Google Drive that took a long time. It now happens in the background and nothing locks.
- Starting the app opened most of your songs again every time, because 0.4.2 didn't remember songs that have both an MP3 and a chart. It remembers them now, and starts from the last list it had.
- Closing the app while it's still reading no longer loses what it had read.
- New MP3s could leave the window blank the next time the app started.

The first start after this update still looks through everything once.

## 0.4.2

**Charts follow the song again**
- The harder levels were asking the AI for more notes than the guitar plays. The Search went from 535 notes to 2,523, most of them not on anything you can hear. Levels no longer ask for extra notes.
- New songs are charted the way the original Fretformer hears them (Standard). You can still pick a harder level.
- Runs too fast for anyone to play are thinned out.

**Tap notes**
- Fast runs are no longer turned into taps, which is what made whole songs tapped. The AI decides where taps go, as it did originally.
- Taps stay in one unbroken passage, with no normal notes scattered through it. A few taps on their own become normal notes.

**Easy and Medium**
- No orange notes. Orange starts at Hard.

**Fix the songs already charted**
- Songs with extra notes, taps or oranges are listed as Overdone charts at the top of Songs. Fix them puts their earlier charts back without charting them again. Then press Send.

**Hand-made songs**
- Another pass never redoes an Expert that came with the song, even if one of Autochart's was in its place.
- Another pass now lists every song it will change, with a tick beside each. Songs with a hand-made Expert are unticked.

**Faster start**
- The app remembers what it read, so opening it again only reads songs that changed. The first start after this update still reads everything once.

## 0.4.1

**Fixed**
- Songs with silence added before the first note showed as "Couldn't be read" in 0.4.0. The songs were fine, and they show normally again.
- Tidy up kept bringing the same song back after Update.
- The number on Send now always matches the songs under Charted.
- Filling in a song that was already in your game moved it back to Need charting.

**Fill in empty spots**
- Pick the difficulties for each instrument separately, such as Easy guitar with Expert drums, bass and vocals. What's already charted stays as it is.

**Another pass**
- Uses the same window, so you can pick the difficulties for each instrument. Charts made or edited by hand stay as they are.
- Works on charted songs you haven't sent yet.
- Difficulties you don't pick keep their playing style. If Hard, Medium and Easy are made from Expert, they follow a new Expert.

**One set of settings**
- Fill in and Another pass both use the difficulty, playing style and fine tune in the panel on the right. You can change them in the window too.

**A cleaner Songs page**
- One row of buttons that act on the songs in the list, in place of the three cards and the row of filters.
- Anything that needs a look has its own line with the song, the reason and, where there is one, a button that fixes it.
- The "Send these songs again?" message is gone. Those songs are under Charted.

## 0.4.0

**Better notes**
- Guitar and bass charts made by Autochart no longer hold a note over the ones after it.
- Notes that start one after another and ring together keep their starts, and their tails now end together.
- In a quick run, only the first note is strummed. The rest are hammer-ons.
- Tails too short to hold are gone.
- Hand-made charts and hand edits aren't changed. AI songs you've already charted get this with another pass.

**One Songs page**
- Need charting, Charted and In your game are together on one page, with shortcuts in the menu on the left, plus Favourites.
- Every song has a Test button that opens it and starts playing. Songs only go to the game when you press Send to the game, from the list or from the song editor.
- MP3s that sound low quality are marked before you chart them, and Chart skips them unless you choose Keep.
- Clearer wording for songs without vocals, bass or drums.

**Fixed**
- "Save to Clone Hero / YARG" made a second "(Autochart)" copy in your songs folder, so the song was listed twice in the game. It now replaces the song that's there.
- Some songs had no sound in the game's song list. Their preview is now saved in the format the game plays.

## 0.3.6

**Single song editor**
- New Chart, Style and Fine tune tabs, the same as in My songs: the Expert difficulty meter, all the playing styles and every fine tune setting.
- The Density, Chords, HOPOs, Taps and Move bars are on the first tab, under the difficulty meter.
- "Use on this chart now" changes the playing style without charting again.
- Hard, Medium and Easy can be made from Expert straight away.
- Sampling, seed and lead-in silence moved to More settings.

**My songs**
- Export one song at a time: every charted song has its own Export button.
- Another pass lets you pick Easy, Medium, Hard and Expert as well as the instruments.
- Every song has "Open in editor", including finished ones.

**Fixed**
- A song that was open in the editor kept showing its old chart after a new pass or style change in My songs.

## 0.3.5

**Fixed**
- A song that failed to export and then worked kept showing the old error under "Need you". The message now goes, including ones left over from before.
- Songs you'd already exported could come back as "Ready to export" once the folder was read again. The count now only has songs with something new to export.

## 0.3.4

**Fixed**
- Exporting failed with "Could not convert song.ogg" on songs that need a few seconds of silence added before the first note. The audio files were fine. Export those songs again; they don't need charting again.

**Fine tune is easy to find again**
- Options in My songs has three tabs: Style, Fine tune, and Speed and folders. Fine tune shows every setting on one page, with a Reset.
- Chart again has a Fine tune tab too.
- The style settings for new charts can be changed while songs are charting. Songs already waiting keep the style they were queued with.

## 0.3.3

**Fixed**
- Exporting could fail with "Couldn't replace the original: EPERM: operation not permitted" when Google Drive or Windows had put a hidden desktop.ini in the song's folder. Those files are now left out. Songs that failed were left as they were, so just export them again.

## 0.3.2

**New and Library chart separately**
- Charting in New only charts your new songs. Unfinished library songs wait until you press Resume on the Library page.
- If the library is already charting, songs you chart in New go next.
- "Charting", the progress bar and the time left only count the songs in the current run.

**Listen in My songs**
- Every cover has a play button. It plays the song's preview, or about 30 seconds of the song if it has none.

**Single song editor**
- It has its own menu on the left: Projects, Favourites, New song and the song you're working on. Projects is no longer in Options.

**Faster lower difficulties**
- When a song in your songs folder has a hand-made Expert, its missing Easy, Medium and Hard are made from that Expert almost instantly.

**Fixed**
- Charts with quotes around their Offset or Resolution, like Far Away, failed to chart or could be read with the wrong timing.

## 0.3.1

**Band moments in the song editor**
- A new **BAND** strip sits under Star Power and Solo in the guitar, bass and drums timelines. It shows where the band moments are.
- Drag on the strip to add one, drag a block to move it, drag its ends to stretch it, and right-click to remove it.
- They belong to the whole song, so every instrument shows the same ones.
- Click **BAND** to go back to the automatic ones.
- Exclusive to Guitar Hero: Warriors of Rock Ultimate Edition. Moments you place yourself need the newest edited launcher, and the song exported again.

**Change playing style**
- Before and After now use the same 3D highway as the song editor.

