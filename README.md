# Marble Run Music Box

![A glowing marble, a malachite marble and two glass ones bouncing down musical tiles in four different looks](docs/looks.webp)

A 3D marble run that builds itself from any song. Every note becomes a tile, and the marble lands on each tile exactly when its note sounds.

**[Play it](https://quentin-drucker.github.io/marble-run-music-box/)**

## What you can do

- **Play a built-in song:** Carol of the Bells, Canon in D, Für Elise, In the Hall of the Mountain King, Korobeiniki, or the original Bubble Grotto Waltz.
- **Use your own:** drop in an audio or MIDI file, record with the microphone, or play a tune on the on-screen keys. A new run is built for it. Files stay on your device.
- **Loop it:** with Loop on, a cup catches the marble at the end and carries it back to the top. It is off by default.
- **Change the look:** midnight neon, rose gallery, white studio, or bubble grotto. Each built-in song has its own, and you can override it.
- **Change the sound:** marimba, music box, glass bells or 8-bit, with separate levels for the music and the marble.

| Control | Action |
|---|---|
| Space | Play or pause |
| Drag the paper strip, or arrow keys on it | Move through the song |
| Drag the scene | Look around |
| Scroll or pinch | Zoom |
| Double-click the scene | Straighten the view |

## How it works

1. **Notes.** Built-in songs and MIDI files already list their notes. For a recording, `src/listen.js` finds the moments where new sound begins (spectral flux) and estimates a pitch for each one. The *Bounces* slider sets how many of them become tiles.
2. **Track.** `src/track.js` picks a launch speed for each bounce so that gravity brings the marble to the next tile exactly on time. The tile is tilted to match the bounce. It tries many directions and backs up when a path would hit something already placed. Long gaps become rails.
3. **Playback.** The audio clock drives the marble's position directly, so picture and sound cannot drift apart.

Recordings of full bands work, but the tiles follow the strongest beats rather than one instrument.

## Run it

```
npm install
npm run dev
npm test
```

Built with [three.js](https://threejs.org) and the [Epilogue](https://fontsource.org/fonts/epilogue) typeface. All models, textures and sounds are made in code. The classical and folk melodies are in the public domain.

The visual style is inspired by marble music animations from [Animated By Tamzid](https://www.youtube.com/shorts/2iuU3cR3Kds), [bkblend](https://www.youtube.com/shorts/BhhN5HFHqLA) and [Marvin Blend 2](https://www.youtube.com/watch?v=4GWJX5_FXbY).
