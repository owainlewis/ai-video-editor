# Sound effects

One folder per kind. Any format ffmpeg reads. Files here are git-ignored.
A kind with no files stays silent (synthesised sounds read as cheap).
A git worktree has an empty copy of this folder, so the mixer uses the main checkout's.

| Folder | Plays when |
| --- | --- |
| `pop/` | a logo, list item or step lands |
| `blip/` | a highlight sweeps over a capture |
| `key/` | a terminal line types |
| `whoosh/` | a new graphic lands in a clean reel's split (peak on the cut), or a shot sets `"sfx": "whoosh"` |
| `thud/` | a graphic takes over from the speaker (clean reels), or a shot sets it |
| `impact/` | a hit word or a huge card beat lands (clean reels), or a shot sets it |
| `chime/` | a logo lands (clean reels), or a shot sets it |

Owain's taste (2026-10-24 audition): real, dry and short. A real click beats a designed one; no zaps, plops or big impacts.
Every file is listed in `SOURCES.md` with its source and licence; add a row for each new one. Trim silence at both ends and set the peak to -3 dBFS.
Sources: Artlist (his subscription), Final Cut Pro's built-in sound effects, and his packs in `~/YouTube/sfx`. `_audition/` holds the shortlist pages; `_retired/` the old set, which does not play.
