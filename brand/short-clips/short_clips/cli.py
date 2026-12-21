"""Command-line entry for ``short-clips plan``."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import yaml

from short_clips.offsets import load_setlist_offsets
from short_clips.plan import plan_clip_set
from short_clips.policy import load_selection_policy

PACKAGE_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_POLICY = PACKAGE_ROOT / "selection-policy.yaml"
DEFAULT_OFFSETS = PACKAGE_ROOT / "setlist-offsets.yaml"


def build_parser() -> argparse.ArgumentParser:
    """Return the ``short-clips`` argument parser."""
    parser = argparse.ArgumentParser(prog="short-clips")
    commands = parser.add_subparsers(dest="command", required=True)
    plan = commands.add_parser("plan", help="Draft a clip set from the selection policy.")
    plan.add_argument("--policy", type=Path, default=DEFAULT_POLICY)
    plan.add_argument("--offsets", type=Path, default=DEFAULT_OFFSETS)
    plan.add_argument("--candidates", type=Path, required=True)
    plan.add_argument("--output", type=Path, required=True)
    return parser


def load_request(path: Path) -> dict:
    """Read a candidate request from YAML or JSON."""
    text = path.read_text(encoding="utf-8")
    if path.suffix.lower() == ".json":
        payload = json.loads(text)
    else:
        payload = yaml.safe_load(text)
    if not isinstance(payload, dict):
        raise ValueError("candidate request must be a mapping")
    return payload


def run_plan(policy_path: Path, offsets_path: Path, candidates_path: Path, output_path: Path) -> dict:
    """Write a draft clip-set and return the plan mapping.

    Args:
        policy_path: Selection policy YAML.
        offsets_path: Setlist offsets YAML.
        candidates_path: Candidate request YAML or JSON.
        output_path: Destination clip-set YAML.

    Returns:
        The plan mapping, including ``status``.
    """
    policy = load_selection_policy(policy_path)
    offsets = load_setlist_offsets(offsets_path)
    plan = plan_clip_set(policy, offsets, load_request(candidates_path))
    output_path.write_text(yaml.safe_dump(plan, sort_keys=False, allow_unicode=True), encoding="utf-8")
    return plan


def main(argv: list[str] | None = None) -> int:
    """Run the CLI.

    Args:
        argv: Optional argument list. Defaults to ``sys.argv[1:]``.

    Returns:
        Process exit code. ``2`` means the plan needs a person.
    """
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.command != "plan":
        parser.error("only plan is implemented here; fetch and render belong to the clipping pipeline")
    try:
        plan = run_plan(args.policy, args.offsets, args.candidates, args.output)
    except (OSError, ValueError, yaml.YAMLError) as error:
        print(str(error), file=sys.stderr)
        return 1
    print(json.dumps({"status": plan["status"], "id": plan["id"]}, ensure_ascii=False))
    if plan["status"] == "NEEDS_DECISION":
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
