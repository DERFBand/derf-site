"""Command-line entry for the concert short-clip pipeline."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from short_clips.captions import write_captions
from short_clips.fetch import fetch_sources
from short_clips.manifest import ManifestError, load_clip_set
from short_clips.media import MediaError
from short_clips.plan import draft_manifest, dump_draft, playlist_urls, read_source_urls
from short_clips.preview import write_previews
from short_clips.render import render_clips
from short_clips.workspace import workspace_from_root


def build_parser() -> argparse.ArgumentParser:
    """Return the ``short-clips`` argument parser.

    Returns:
        Parser with ``plan``, ``fetch``, ``preview``, ``render``, and ``captions``.
    """
    parser = argparse.ArgumentParser(
        prog="short-clips",
        description="Download, preview, render, and caption concert short clips.",
    )
    parser.add_argument(
        "--root",
        help="Operator workspace. Defaults to SHORT_CLIPS_ROOT or /tmp/derf-short-clips.",
    )
    parser.add_argument(
        "--manifest",
        help="clip-set.yaml path. Defaults to <root>/clip-set.yaml.",
    )
    commands = parser.add_subparsers(dest="command", required=True)

    plan = commands.add_parser("plan", help="Write a draft manifest. Does not download.")
    plan.add_argument("--playlist", help="Optional VK or YouTube listing URL.")
    plan.add_argument("--id", default="draft", help="Draft clip-set id.")

    commands.add_parser("fetch", help="Download sources into src/.")
    commands.add_parser("preview", help="Write frames/<slug>.jpg and mid-clip JPEGs.")
    commands.add_parser("render", help="Write out/*.mp4 from the manifest.")
    commands.add_parser("captions", help="Write captions.json from the manifest.")
    return parser


def main(argv: list[str] | None = None) -> int:
    """Run one pipeline command.

    Args:
        argv: Optional argument list. ``sys.argv[1:]`` is used when omitted.

    Returns:
        Process exit code: 0 on success, 1 on a refused recipe or media error.
    """
    parser = build_parser()
    args = parser.parse_args(argv)
    workspace = workspace_from_root(args.root)
    manifest_path = Path(args.manifest) if args.manifest else workspace.manifest_path
    try:
        if args.command == "plan":
            urls = playlist_urls(args.playlist) if args.playlist else read_source_urls(sys.stdin)
            dump_draft(draft_manifest(urls, args.id))
            return 0
        clip_set = load_clip_set(manifest_path)
        workspace.ensure_directories()
        if args.command == "fetch":
            fetch_sources(clip_set, workspace)
        elif args.command == "preview":
            write_previews(clip_set, workspace)
        elif args.command == "render":
            render_clips(clip_set, workspace)
        elif args.command == "captions":
            write_captions(clip_set, workspace.captions_path)
        return 0
    except (ManifestError, MediaError) as exc:
        print(exc, file=sys.stderr)
        return 1
