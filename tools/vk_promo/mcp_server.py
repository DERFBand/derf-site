"""Stdio MCP server for VK promo (invites, session). No arbitrary API probes."""

from __future__ import annotations

import json
import sys
from typing import Any

from tools.vk_promo.mcp_stdio import negotiate_protocol_version, read_message, write_message
from tools.vk_promo.tools import call_tool, list_tools

SERVER_NAME = "derf-vk-promo"
_CLIENT_INITIALIZED = False


def handle_rpc(message: dict[str, Any]) -> dict[str, Any] | None:
    global _CLIENT_INITIALIZED
    method = message.get("method")
    message_id = message.get("id")
    if method in (
        "notifications/initialized",
        "notifications/cancelled",
        "notifications/progress",
    ) or (message_id is None and method and method.startswith("notifications/")):
        if method == "notifications/initialized":
            _CLIENT_INITIALIZED = True
        return None
    if method == "initialize":
        params = message.get("params") or {}
        return _result(
            message_id,
            {
                "protocolVersion": negotiate_protocol_version(params),
                "capabilities": {"tools": {}},
                "serverInfo": {"name": SERVER_NAME, "version": "1.0.2"},
            },
        )
    if method == "tools/list":
        return _result(message_id, {"tools": list_tools()})
    if method in ("resources/list", "resources/templates/list"):
        return _result(message_id, {"resources": []})
    if method == "prompts/list":
        return _result(message_id, {"prompts": []})
    if method == "tools/call":
        params = message.get("params") or {}
        try:
            payload = call_tool(str(params.get("name") or ""), params.get("arguments") or {})
        except (RuntimeError, ValueError, OSError) as exc:
            return _result(
                message_id,
                {"content": [{"type": "text", "text": str(exc)}], "isError": True},
            )
        return _result(
            message_id,
            {"content": [{"type": "text", "text": json.dumps(payload, ensure_ascii=False)}]},
        )
    if method == "ping":
        return _result(message_id, {})
    return {
        "jsonrpc": "2.0",
        "id": message_id,
        "error": {"code": -32601, "message": f"Method not found: {method}"},
    }


def serve_stdio() -> None:
    """Run until stdin closes. Avoid stderr in the hot path (Cursor may not drain it)."""
    while True:
        try:
            message = read_message(sys.stdin.buffer)
        except json.JSONDecodeError:
            continue
        if message is None:
            return
        if isinstance(message, list):
            for entry in message:
                if not isinstance(entry, dict):
                    continue
                response = _dispatch(entry)
                if response is not None:
                    write_message(sys.stdout.buffer, response)
            continue
        response = _dispatch(message)
        if response is not None:
            write_message(sys.stdout.buffer, response)


def _dispatch(message: dict[str, Any]) -> dict[str, Any] | None:
    try:
        return handle_rpc(message)
    except Exception as exc:  # noqa: BLE001 — stdio MCP must not traceback to stderr
        message_id = message.get("id")
        if message_id is None:
            return None
        return {
            "jsonrpc": "2.0",
            "id": message_id,
            "error": {"code": -32603, "message": str(exc)},
        }


def _result(message_id: Any, result: dict[str, Any]) -> dict[str, Any]:
    return {"jsonrpc": "2.0", "id": message_id, "result": result}


if __name__ == "__main__":
    serve_stdio()