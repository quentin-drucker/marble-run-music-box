# Marble Run Music Box

https://github.com/user-attachments/assets/56b79769-0f77-4c87-903d-ce7969e47a82

[![A chrome marble bouncing along plastic keys that light up as it plays them, while the studio cuts between day, dusk and night](docs/run.webp)](https://quentin-drucker.github.io/marble-run-music-box/trailer.mp4)

A 3D marble run that builds itself from any song. Every note becomes a xylophone key, and the marble lands on each key exactly when its note sounds.

**[Play it](https://quentin-drucker.github.io/marble-run-music-box/)** · [Watch the trailer in full quality](https://quentin-drucker.github.io/marble-run-music-box/trailer.mp4)

## What you can do

- **Play an album:** 50 built-in songs in nine albums: First Spins, Family Holiday, Campus Party, Concert Hall, Late Night Lo-Fi, Corner Jazz Club, Arcade Cabinet, Folk Road Trip and Little Listeners. Play a whole album, add it to the queue, or pick one song. It opens with Canon in D.
- **Use your own:** drop in an audio or MIDI file, record with the microphone, or play a tune on the on-screen keys. A new run is built for it. Files stay on your device.
- **Let it play through:** the next song in the queue starts by itself. Under Songs, the Queue tab lets you reorder, remove and shuffle songs. Drop in several songs or a whole folder and they become the queue, in name order. Each next song is prepared in the background, so there is little or no wait.
- **Paste an Audius link:** a public playlist, album or song from [Audius](https://audius.co) becomes the queue, with a run built for each song. Under Songs, open Your music and press Browse Audius to find one, copy its link, then paste it and press Play link. Songs that are locked, longer than 15 minutes, or licensed against adaptations are left out.
- **Skip, volume and key sound:** the arrows beside Play go to the previous and next song. Song volume and an on/off switch for the marble's own notes are always on the player.
- **Loop it:** with Loop on, a cup catches the marble at the end and carries it back to the top. It is off by default.
- **Play with it live:** slow motion, lights out, underwater and echo, all while the song runs.
- **Tune everything:** Settings has tabs for the track, light, effects, camera and sound. *Surprise me* mixes a new combination, and *Reset* brings back the defaults. Both can be undone.

The keys are glossy ivory plastic, and each one takes on its color when the marble touches it. The colors follow the mood of the song. Under Effects you can keep the keys colorful all the time, or pick Rainbow, Random, Candy or Neon. The marble is polished chrome that mirrors the keys and the wall around it, and there are eight others: gold, rose copper, oil slick, art glass, galaxy, peppermint, white lamp and malachite. The studio is dark by default, lit by moonlight, the keys and the marble. Under Light you can switch to day or dusk, or choose Auto, which starts in white daylight and falls into night as the song builds.

| Control | Action |
|---|---|
| Space | Play or pause |
| Leave the mouse still while playing | Hide the controls |
| Drag the paper strip, or arrow keys on it | Move through the song |
| Drag the scene | Look around |
| Scroll or pinch | Zoom |
| Double-click the scene | Straighten the view |

## How it works

1. **Notes.** Built-in songs and MIDI files already list their notes. For a recording, `src/listen.js` finds the moments where new sound begins (spectral flux) and estimates a pitch for each one. A moment only gets a key if something new starts there, such as a pitch that was not sounding or a clear beat, so held chords become rails. Each key then plays a note that is really sounding at that moment, at the recording's own tuning, and stops when the music moves on. Drum hits with no note in them just knock. If a recording has no clear beats, it looks for softer swells instead. The *Bounces in recordings* slider sets how many of them become tiles.
2. **Track.** `src/track.js` picks a launch speed for each bounce so that gravity brings the marble to the next tile exactly on time. The tile is tilted to match the bounce. It tries many directions and backs up when a path would hit something already placed. Rails only ever fill silence. Built-in songs and MIDI files pause for a moment between phrases, and the marble rides a rail, sometimes through a loop, until the music returns. Recordings keep their own timing, so rails appear only in their real gaps. Phrases turn back and forth so the run travels sideways.
3. **Camera.** `src/camera.js` plans the whole camera path before the song starts, so it can glide through fast bounces instead of chasing them.
4. **Shadows.** Each object's outline is flattened onto the wall as geometry, once for the sun and once for the marble's own light. There is no shadow texture, so there are no pixels to see.
5. **Key notes.** The marble plays every key it hits. On a recording, each key gets a note that is really sounding at that moment and belongs to the song's key, and the recording steps back a little underneath. *Key notes* under Sound sets how loud they are.
6. **Playback.** The audio clock drives the marble's position directly, so picture and sound cannot drift apart.

Recordings of full bands work, but the tiles follow the strongest beats rather than one instrument.

## Run it

```
npm install
npm run dev
npm test
```

Built with [three.js](https://threejs.org) and the [Instrument Sans](https://fontsource.org/fonts/instrument-sans) typeface. All models, textures and sounds are made in code, except the recording *Fashion Upbeat* by BleskSound, from [Pixabay](https://pixabay.com/music/) under the Pixabay Content License. The classical, holiday, folk and nursery melodies are in the public domain, and the songs marked "Original tune" were written for this project. Songs opened from Audius belong to their artists. They stream under the [Audius Open Music License](https://audius.org/open-music-license.pdf) or the license each artist chose, are credited in the player, and are not stored.

The visual style is inspired by marble music animations from [Animated By Tamzid](https://www.youtube.com/shorts/2iuU3cR3Kds), [bkblend](https://www.youtube.com/shorts/BhhN5HFHqLA) and [Marvin Blend 2](https://www.youtube.com/watch?v=4GWJX5_FXbY).
