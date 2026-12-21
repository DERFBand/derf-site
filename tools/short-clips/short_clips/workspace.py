"""Operator workspace paths for one clip-set run."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

DEFAULT_ROOT = Path("/tmp/derf-short-clips")
ROOT_ENV = "SHORT_CLIPS_ROOT"
MANIFEST_NAME = "clip-set.yaml"
CAPTIONS_NAME = "captions.json"


@dataclass(frozen=True)
class Workspace:
    """Directories the pipeline reads and writes under one root."""

    root: Path

    @property
    def manifest_path(self) -> Path:
        """Return the default recipe path."""
        return self.root / MANIFEST_NAME

    @property
    def src_dir(self) -> Path:
        """Return the downloaded-source directory."""
        return self.root / "src"

    @property
    def frames_dir(self) -> Path:
        """Return the preview-JPEG directory."""
        return self.root / "frames"

    @property
    def out_dir(self) -> Path:
        """Return the rendered-MP4 directory."""
        return self.root / "out"

    @property
    def captions_path(self) -> Path:
        """Return the captions manifest path."""
        return self.root / CAPTIONS_NAME

    def source_path(self, stem: str) -> Path:
        """Return the downloaded MP4 path for ``stem``.

        Args:
            stem: Filename stem from the source URL.

        Returns:
            ``src/<stem>.mp4`` under this workspace.
        """
        return self.src_dir / f"{stem}.mp4"

    def ensure_directories(self) -> None:
        """Create the workspace directories if they are missing."""
        for directory in (self.root, self.src_dir, self.frames_dir, self.out_dir):
            directory.mkdir(parents=True, exist_ok=True)


def workspace_from_root(root: str | Path | None = None) -> Workspace:
    """Return the workspace named by ``root``, the environment, or the default.

    Args:
        root: Optional operator directory. ``SHORT_CLIPS_ROOT`` is used when this
            is omitted.

    Returns:
        The workspace rooted at that directory.
    """
    if root:
        return Workspace(Path(root))
    env_root = os.environ.get(ROOT_ENV)
    if env_root:
        return Workspace(Path(env_root))
    return Workspace(DEFAULT_ROOT)
