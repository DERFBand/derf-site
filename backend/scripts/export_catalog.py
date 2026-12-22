#!/usr/bin/env python3
"""Catalog data lives in ``backend/catalog/*.json``; edit those files directly."""
from __future__ import annotations

import sys


def main() -> None:
    print("Edit backend/catalog/*.json directly.", file=sys.stderr)
    sys.exit(1)


if __name__ == "__main__":
    main()