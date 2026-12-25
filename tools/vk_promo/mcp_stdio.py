"""Shared Content-Length JSON-RPC framing for stdio MCP servers."""

from __future__ import annotations

import json
import sys
from typing import Any

SUPPORTED_PROTOCOL_VERSIONS = (
    "2024-11-05",
    "2025-03-26",
    "2025-06-18",
)
DEFAULT_PROTOCOL_VERSION = "2024-11-05"


def negotiate_protocol_version(params: dict[str, Any] | None) -> str:
    """Return the MCP protocol version to advertise after initialize."""
    requested = str((params or {}).get("protocolVersion") or DEFAULT_PROTOCOL_VERSION)
    if requested in SUPPORTED_PROTOCOL_VERSIONS:
        return requested
    return DEFAULT_PROTOCOL_VERSION


def read_message(buffer) -> dict[str, Any] | None:
    headers: dict[str, str] = {}
    while True:
        line = buffer.readline()
        if not line:
            return None
        if line in (b"\r\n", b"\n"):
            break
        decoded = line.decode("utf-8")
        if ":" not in decoded:
            continue
        key, value = decoded.split(":", 1)
        headers[key.strip().lower()] = value.strip()
    length = int(headers.get("content-length") or "0")
    if length <= 0:
        return None
    body = buffer.read(length)
    if not body:
        return None
    return json.loads(body.decode("utf-8"))


def write_message(buffer, message: dict[str, Any]) -> None:
    body = json.dumps(message, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    buffer.write(f"Content-Length: {len(body)}\r\n\r\n".encode("ascii") + body)
    buffer.flush()


def log_stderr(message: str) -> None:
    print(message, file=sys.stderr, flush=True)
