"""
HTTP response helpers for API consistency.
"""

from flask import jsonify


def ok(data: dict, status: int = 200):
    return jsonify({"success": True, "data": data}), status


def fail(message: str, status: int = 400, code: str = "bad_request", details: dict | None = None):
    payload = {"success": False, "error": {"code": code, "message": message}}
    if details:
        payload["error"]["details"] = details
    return jsonify(payload), status
