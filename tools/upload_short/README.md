# upload-short

Thin API clients that upload one vertical MP4 to YouTube Shorts, VK Clips, Instagram Reels, or TikTok and print JSON `{ "url", "id" }`. Credentials come from named environment secrets. The command does not open Safari or any other browser.

**One-time OAuth / token setup:** `.cursor/skills/derf-secrets-oauth/SKILL.md` (paths under `~/.config/derf/`). **Daily waves:** `.cursor/skills/derf-short-publish/SKILL.md`.

Clipping stays in the operator clip workspace. This tool only uploads a finished file.

## Command

From the repository root:

```bash
python3 tools/upload-short \
  --platform youtube \
  --file /tmp/derf-short-clips/out/01-schmerz.mp4 \
  --caption /tmp/derf-short-clips/captions/01-schmerz.json \
  --cover /tmp/derf-short-clips/frames/01-schmerz.jpg
```

`--platform` is `youtube`, `vk`, `instagram`, or `tiktok`. `--caption` is a JSON file, or a JSON object, with the issue #96 fields `title`, `description`, and `full_video`. `--cover` is optional. `--dry-run` checks the file and caption and prints the same JSON shape without calling a platform.

A live run needs the secrets for that platform. Missing secrets fail closed.

## Caption

```json
{
  "title": "D.E.R.F. — Schmerz",
  "description": "Live fragment from the concert video.",
  "full_video": "https://vk.com/video-211531138_456239141"
}
```

If `description` does not already contain `full_video`, the client appends that link. Platforms with one text field receive the title, the description, and the full-video link together.

## YouTube Shorts

Channel `UCJHF9n2ttP_5xfiY1W9QyaA`. A vertical video of this length is classified as a Short after `videos.insert`. A custom cover uses `thumbnails.set` after processing succeeds.

1. Create a Google Cloud project and enable YouTube Data API v3.
2. Create an OAuth desktop or web client.
3. Authorise the channel owner once with offline access and scopes `https://www.googleapis.com/auth/youtube.upload` and `https://www.googleapis.com/auth/youtube.readonly`.
4. Store the refresh token. Do not commit it.

| Secret | Purpose |
| --- | --- |
| `YOUTUBE_CLIENT_ID` | OAuth client id |
| `YOUTUBE_CLIENT_SECRET` | OAuth client secret |
| `YOUTUBE_REFRESH_TOKEN` | Offline refresh token for the channel owner |

`--cover` is a local JPEG or PNG.

## VK Clips

Community `-211531138`. The client follows the clip publish flow: `shortVideo.create`, upload the file, wait for encode, `shortVideo.edit`, `shortVideo.publish`. Official `video.save` remains the documented method for ordinary community videos; this tool publishes clips so the result matches the cabinet clip URLs from issue #96.

1. Create a VK app.
2. Obtain a user or community token that can publish clips. The `video` right is issued by VK support at `devsupport@corp.vk.com` when the ordinary token cannot call the clip methods.
3. Store the token. Do not commit it.

| Secret | Purpose |
| --- | --- |
| `VK_UPLOAD_TOKEN` | Access token with clip publish rights |
| `VK_GROUP_ID` | Optional. Defaults to `211531138` |

VK chooses the clip cover from encoded frames. `--cover` is ignored.

## Instagram Reels

Business account `derf.band`. The client creates a Reels container with resumable upload, sends the local MP4 to `rupload.facebook.com`, waits until the container is `FINISHED`, then publishes.

1. Create a Meta app with Facebook Login for Business.
2. Connect the Facebook Page that owns `derf.band`.
3. Grant `instagram_basic`, `instagram_content_publish`, and `pages_read_engagement`.
4. Store a long-lived Page or user token and the Instagram user id. Do not commit them.

| Secret | Purpose |
| --- | --- |
| `INSTAGRAM_ACCESS_TOKEN` | Long-lived Graph API token |
| `INSTAGRAM_USER_ID` | Instagram professional account id |

`--cover` must be a public image URL. Instagram fetches `cover_url`; it does not accept a local file.

## TikTok

Account `@derfmusic`. The client refreshes the user token, queries creator info, initialises a Content Posting API direct post with `FILE_UPLOAD`, sends the file, and waits for `PUBLISH_COMPLETE`. Unaudited apps can post only to a private account.

1. Register an app on the TikTok for Developers portal.
2. Add Content Posting API and turn on Direct Post.
3. Request scopes `video.publish` and `video.upload`.
4. Authorise `@derfmusic` and store the refresh token. TikTok rotates the refresh token on each refresh. Set `TIKTOK_TOKEN_FILE` to a writable path outside git so the client can save the new token.

| Secret | Purpose |
| --- | --- |
| `TIKTOK_CLIENT_KEY` | App client key |
| `TIKTOK_CLIENT_SECRET` | App client secret |
| `TIKTOK_REFRESH_TOKEN` | User refresh token for `@derfmusic` |
| `TIKTOK_TOKEN_FILE` | Optional path that stores the latest rotated refresh token |

TikTok takes the cover from a video frame. `--cover` is ignored.

## Tests

Recorded fixtures live in `fixtures/`. Backend pytest replays one fixture per platform and also runs the CLI `--dry-run` path. Live uploads are not part of CI.
