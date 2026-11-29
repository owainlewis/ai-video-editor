# Contributing

Thanks for helping. Studio is one person's editor first, so changes that make it better for everyone are welcome; changes to the house look are Owain's call.

## Set up

Follow the quick start in `README.md`, then:

```bash
npm run typecheck
```

```bash
npm test
```

Both must pass before a pull request. The Python mix has its own tests in `tests/test_audio.py` (`uv run --with numpy --with scipy --with soundfile --with pytest pytest tests/test_audio.py`).

## Where things are

`docs/ARCHITECTURE.md` explains how it fits together, and each folder has a README with its contract. In short: `engine/` is pure logic (no files, no processes), `effects/` draws the picture, `media/` and `audio/` do the work on disk, `server/` and `app/` are the editor.

## Seeing a change

Open the gallery at <http://localhost:4747/#/gallery>. Every card and every project graphic plays there live from the real compositions and reloads as you change the code. No rendering needed.

## Pull requests

- One change per pull request, with a test where the change has logic.
- When you fix a layout or pacing problem, add a check to `engine/qc.ts` so it can't come back.
- Keep the plan schema (`engine/schema.ts`) backwards compatible: existing `edit.json` files must still load.
- Don't commit media: footage, music and sound effects stay out of git.
