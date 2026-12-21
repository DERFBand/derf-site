# Concert short clips

This package cuts vertical concert clips from a filled `clip-set.yaml`. It downloads sources, writes preview JPEGs, renders `out/*.mp4`, and emits the `captions.json` that the publisher reads. It does not upload, open a browser, or choose the in-point.

Issue #96 is the quality bar: about 35 seconds, 9:16 at 1080×1920, `D.E.R.F.` and the song title on screen, `libx264` / `aac`, and a description that names the full video and https://derfband.com.

## Dependencies

* Python 3.11 or later
* `ffmpeg` on `PATH` (or `SHORT_CLIPS_FFMPEG`)
* `yt-dlp` on `PATH` (or `SHORT_CLIPS_YTDLP`) for `plan --playlist` and `fetch`
* A Unicode TrueType font. The command looks for Arial Unicode, then DejaVu, Liberation, or Noto. `SHORT_CLIPS_FONT` overrides that search.

```bash
python3 -m pip install -r tools/short-clips/requirements.txt
```

VK downloads that need a signed-in session read a Netscape cookie file from `SHORT_CLIPS_COOKIES`. Do not commit that file.

## Workspace

Operator artifacts stay off the repository, by default under `/tmp/derf-short-clips/` (`SHORT_CLIPS_ROOT` or `--root`):

```
clip-set.yaml
src/           downloaded concert recordings
frames/        preview JPEGs
out/           rendered clips
captions.json  publisher manifest
```

The repository keeps the package, the tests, and `examples/issue-96.clip-set.yaml`.

## Recipe

Set-level fields: `id`, `provenance`.

Each clip:

| Field | Meaning |
| --- | --- |
| `source_url` | VK or YouTube video URL |
| `start_sec` | In-point in seconds. Required before `preview` and `render`. |
| `duration_sec` | Length. Default 35. |
| `crop` | Preset `ionoteka_widescreen`, preset `stage_720` with `crop_x`, or `w:h:x:y` |
| `song` | Published song title |
| `venue` | Place named in the caption |
| `date` | `YYYY-MM-DD` |
| `file` | Optional output name. Default `NN-<song>.mp4`. |
| `notes` | Optional |
| `skip` / `reject_reason` | Leave the row out of fetch, preview, render, and captions |

Crop presets from issue #96:

* Ionoteka widescreen: `crop=608:1080:656:0` then `scale=1080:1920`
* 1280×720 stage: `crop=405:720:<crop_x>:0` then `scale=1080:1920`

## Commands

Run from `tools/short-clips`:

```bash
# Draft only. Reads URLs on stdin. Does not download.
printf '%s\n' 'https://vkvideo.ru/video-211531138_456239141' \
  | python3 -m short_clips --root /tmp/derf-short-clips plan

python3 -m short_clips --root /tmp/derf-short-clips fetch
python3 -m short_clips --root /tmp/derf-short-clips preview
python3 -m short_clips --root /tmp/derf-short-clips render
python3 -m short_clips --root /tmp/derf-short-clips captions
```

`--manifest` overrides `<root>/clip-set.yaml`. Fill `start_sec`, `crop`, `song`, `venue`, and `date` after `plan` and after reviewing `frames/`.

## Tests

```bash
cd tools/short-clips
python3 -m pytest -q
```

The golden render uses a generated two-second fixture and checks the 1080×1920 encode. Captions tests match the issue #96 title and description shape.
