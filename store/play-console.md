# Bocage Tactics: Play Console answers, release and YouTube text

The listing's own words and pictures are in [listing.md](listing.md). If a question isn't here, the facts to answer from are "no data leaves the phone, no permissions, no ads, no purchases, no accounts, no chat, no links".

## Where it stands (2026-12-26)

- App made in Play Console: app ID `4973313325239812687`, package `com.harriercarrier.bocagetactics`
- Internal testing: 1.0 (version code 1) is out to the tester list **Me**. Testers join at https://play.google.com/apps/internaltest/4701349703519202196
- Until Google has reviewed the app, testers see it as "com.harriercarrier.bocagetactics (unreviewed)"
- Store listing: words, icon, banner, 24 screenshots and trailer saved as a draft; nothing sent for review
- Saved, not sent for review: category Strategy, and 7 of the 10 forms below (ads, advertising ID, sign in, target age 13+, government, finance, health)
- Data safety: filled in and saved as a draft; it needs the privacy policy link to finish
- Still to do before production: the privacy page live and its link in the form; the content rating (needs a contact email and Steve's yes to IARC's terms); the public contact email in store settings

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

## YouTube

On the **harrier carrier** channel, in their own playlist, Unlisted until the game is out, then Public. Not made for kids (a war game; matches 13 and over).

- Playlist: https://www.youtube.com/playlist?list=PLfwa2ZD0zDSY
- Trailer: https://youtu.be/zUuASRcK9N8
- Short: https://youtube.com/shorts/Di9abwghoDg
- Kursk: https://youtu.be/O_ZwE8ReRGM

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
