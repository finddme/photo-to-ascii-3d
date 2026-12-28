# The studio

What it looks like: [README](../README.md#the-studio). This page explains each part.

## Open it

Ask Claude to "open the studio" once there are test frames. It looks at them,
picks three to six values that would help most, and opens a page on your
machine (`http://127.0.0.1:8765`).

## Projects

With several projects side by side in one folder, ask for that folder: the studio then opens on a
page with all of them, says which ones wait for your answer, and lets you go from one to
another at the name on the top left. One is open at a time; a video being made goes on.
*Finish* moves a project to the finished ones below; its files stay, and changing something brings it back.

A full render leaves many GB of working files. *Finish* offers to delete them, and the page with the projects shows
how large they are, with *Clean up* beside it. Videos, versions, test frames and requests stay. What goes is what
the video is made from: changing even the brightness or a color later then needs a full new render.

## Start with a photo

The page with the projects also starts a new one: drop a photo (an empty folder is fine), say what should happen in the video, and
press *Start*. Claude Code takes it from there and asks on the page: what the photo is about when
that is unclear, which of two or three motions, and whether the first frames are right. Pick one, write your own, or leave the
first two to it. While it works you see what it says and does, and the scene as it grows beside your photo; you can
add something at any time. Your decisions stay listed there, and the
project turns into the studio once you approve the first frames. The photo is copied into the new
project without its location and camera data.

## Change a scene

The picture is either the *Video* or *Free view*: go round the scene from any
side and at any moment, as solid shapes drawn by the browser, or as characters,
drawn by Blender once the camera rests. Beside it, in a panel you can make wider or
narrower by its edge, are four tabs, and a button for a review:

- **Adjust:** turn the values with the picture beside the photo or the saved
  version. *Save* changes only those numbers in `scene.py`.
- **Camera:** see the way the camera goes as a line, drag its points and
  what it looks at, and zoom, with the video picture beside it. Only the piece
  up to the neighbouring points bends; the full render follows the same path.
  *Preview* shows it through the video's camera, before or after saving.
  Every saved path stays in a list: play an older one, or go back to it.
- **Versions:** save the scene as it is under a name, as often as you like: with requests 1 and 2
  in it, and later once more with 1 to 5. Open a saved one to go on from there, set it beside the scene as it
  is now, or download its video. Each change is also recorded by itself for a while.
  Play a comparison and both sides run together, at the same moment, as characters or in 3D (the switch at the
  top). The pictures are drawn as it plays: a few at first, then smoother, and the next time at once.
- **Chat:** say what should change, for the whole picture, a box you draw (*Select area*, below the message) or an object
  you click in the picture; send as many as you like, and go on with "a bit more" after an answer.
  Add up to four pictures as an example of what you mean, a typeface or a mood say: with the picture button, by pasting,
  or by dropping them on the page. Like the photo they stay in the project folder, without their location and camera data, and Claude Code reads them.
  Claude works on a copy for each one, and you see it at work: what it says, the
  steps it takes, the lines it changes, and pictures on the way. Compare before and after, walk
  round in the draft, and apply only the ones you want: 1 and 4 of five, say.
  An applied one can be taken out again later without touching the others.
  Requests you no longer need can be deleted; the scene stays as it is.
- **AI review**, a button under the chat: Claude looks at the whole video, lists what it saw and suggests what
  would make it better; it also does so after you save a change to the camera or the scene. Click a time to play
  that part, try a suggestion with one click, then save it or undo it, or write back about the review.

## Make the video

*Make video*, at the top, tells how long the full render takes, going by the last
frames made on your machine, and hands it to Claude once you confirm; the page then counts the frames.

## What runs where

The chat reaches the Claude Code session that opened the studio, so keep that one
open; permissions are still asked there. Its steps are shown by hooks that run only
in that session, and only while a request is open. The page talks only to a server
on your own machine. The page is in English; under *?* you can switch it to Korean. Claude answers in
the language you write in.
