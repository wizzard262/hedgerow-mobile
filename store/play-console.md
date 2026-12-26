# Bocage Tactics: Play Console answers, release and YouTube text

The listing's own words and pictures are in [listing.md](listing.md). If a question isn't here, the facts to answer from are "no data leaves the phone, no permissions, no ads, no purchases, no accounts, no chat, no links".

## App content (only needed before production, not for internal testing)

| Form | Answer |
|---|---|
| Privacy policy | https://www.harriercarrier.com/bocage-tactics-privacy.html (made in the website repo; push it first) |
| App access | All of it works without signing in |
| Ads | No ads |
| Advertising ID | Not used |
| Target age | 13 and over (Claude's pick: a war game, and as for Harrier Carrier) |
| Data safety | No data collected or shared (the battle being fought is kept on the phone only) |
| News app, health, financial features, government app | No to each |

### Content rating

| Question | Answer |
|---|---|
| Category | Game |
| Violence | Yes: war between model soldiers and tanks on a tabletop. Pieces are taken off the table or tanks burn; no blood, no injuries shown, seen from above |
| Real-world setting | The Second World War. German pieces carry the plain Balkenkreuz; no Nazi symbols |
| Gambling | No: dice decide shots, nothing is bet or won |
| Fear, sex, bad language, drugs | No |
| Players can talk to each other, share things or location, or buy anything | No |

## Release

Internal testing: `android/build-release.ps1` builds `android/bin/Release/net10.0-android/publish/com.harriercarrier.bocagetactics-Signed.aab`. Each new upload: bump `ApplicationVersion` in `android/BocageTactics.csproj` first.

Release notes:

```
<en-US>
First test release: 14 battles, from basic training to Paris.
</en-US>
```

Before production: check where the tank-track sound (`assets/audio/tracks.mp3`) came from. It looks like a Pixabay download, which is free to use, but nobody has confirmed it (`assets/audio/CREDITS.md`).

## YouTube

On the **harrier carrier** channel, in their own playlist, Unlisted until the game is out, then Public. Not made for kids (a war game; matches 13 and over).

Playlist title:

```
Bocage Tactics: WW2 1944
```

### Trailer: `videos/bocage-tactics-trailer.mp4` (38 seconds, 1920 x 1080)

Title:

```
Bocage Tactics: WW2 1944 (trailer)
```

Description:

```
A WW2 tabletop battle on your phone: model tanks, high hedges, real dice rolls and a blind bag that decides who moves next.

14 battles, from basic training and the Normandy beaches to Paris, with Dunkirk, Stalingrad, Kursk and the Bulge. Play either side against the computer, or two players on one device. Works offline.

https://www.harriercarrier.com/
```

### Short: `videos/bocage-tactics-short.mp4` (28 seconds, 1080 x 1920)

Title:

```
A WW2 tabletop battle on your phone #shorts
```

### Gameplay: `videos/bocage-tactics-kursk-gameplay.mp4` (87 seconds, 1920 x 1080)

Title:

```
Bocage Tactics: Kursk, the opening moves
```

Description:

```
The start of the Battle of Kursk, tanks only, played by two computer players with the game's own rules and sounds.
```

The trailer's music is our own, made in code (`tools/make-music.py`). The game's sounds are listed in `assets/audio/CREDITS.md`.
