"""python3 -m tools.vk_promo mcp"""

from __future__ import annotations

import argparse
import sys


def main() -> int:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("mcp", help="Stdio MCP server")
    args = parser.parse_args()
    if args.cmd == "mcp":
        from tools.vk_promo.mcp_server import serve_stdio

        serve_stdio()
        return 0
    return 1


if __name__ == "__main__":
    sys.exit(main())
