"""
API route registration.
"""

from flask import Blueprint, current_app, request

from src.api.http import fail, ok


api_v1 = Blueprint("api_v1", __name__, url_prefix="/api/v1")
api_legacy = Blueprint("api_legacy", __name__, url_prefix="/api")


def _service():
    return current_app.config["API_SERVICE"]


def _check_upload_size() -> tuple[bool, tuple | None]:
    content_length = request.content_length or 0
    max_bytes = current_app.config["MAX_UPLOAD_BYTES"]
    if content_length > max_bytes:
        return False, fail(
            "Upload is too large",
            status=413,
            code="payload_too_large",
            details={"max_bytes": max_bytes},
        )
    return True, None


def _register(v1_route_obj, legacy_route_obj):
    api_v1.add_url_rule(v1_route_obj["path"], view_func=v1_route_obj["fn"], methods=v1_route_obj["methods"])
    api_legacy.add_url_rule(
        legacy_route_obj["path"],
        view_func=legacy_route_obj["fn"],
        methods=legacy_route_obj["methods"],
    )


def health():
    return ok({"ok": True, "service": "smart-image-backend"})


def readiness():
    return ok({"ready": True})


def analyze():
    data = request.get_json(silent=True) or {}
    image_path = data.get("image_path")
    if not image_path:
        return fail("image_path is required", code="validation_error")
    try:
        return ok(_service().analyze_path(image_path))
    except ValueError as exc:
        return fail(str(exc), code="validation_error")
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), status=500, code="processing_error")


def analyze_upload():
    allowed, response = _check_upload_size()
    if not allowed:
        return response

    uploaded = request.files.get("file")
    if uploaded is None:
        # Be tolerant of browser/framework multipart key variations.
        for key in ("files", "file[]", "files[]"):
            uploaded = request.files.get(key)
            if uploaded is not None:
                break
    if uploaded is None and request.files:
        uploaded = next(iter(request.files.values()), None)
    if uploaded is None:
        return fail("file is required", code="validation_error")
    try:
        return ok(_service().analyze_upload(uploaded.filename or "", uploaded.read()))
    except ValueError as exc:
        return fail(str(exc), code="validation_error")
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), status=500, code="processing_error")


def organize_preview():
    data = request.get_json(silent=True) or {}
    directory = data.get("directory")
    recursive = bool(data.get("recursive", True))
    if not directory:
        return fail("directory is required", code="validation_error")
    try:
        return ok(_service().preview_directory(directory, recursive))
    except ValueError as exc:
        return fail(str(exc), code="validation_error")
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), status=500, code="processing_error")


def organize_preview_upload():
    allowed, response = _check_upload_size()
    if not allowed:
        return response

    uploads = request.files.getlist("files")
    if not uploads:
        for key in ("file", "file[]", "files[]"):
            uploads = request.files.getlist(key)
            if uploads:
                break
    if not uploads and request.files:
        uploads = list(request.files.values())

    file_payload = [(upload.filename or "", upload.read()) for upload in uploads]
    try:
        return ok(_service().preview_uploads(file_payload))
    except ValueError as exc:
        return fail(str(exc), code="validation_error")
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), status=500, code="processing_error")


def organize_apply():
    data = request.get_json(silent=True) or {}
    file_mappings = data.get("file_mappings")
    try:
        return ok(_service().apply_renames(file_mappings))
    except ValueError as exc:
        return fail(str(exc), code="validation_error")
    except Exception as exc:  # noqa: BLE001
        return fail(str(exc), status=500, code="processing_error")


def register_routes(app):
    def health_legacy():
        return {"ok": True, "service": "smart-image-backend"}, 200

    def readiness_legacy():
        return {"ready": True}, 200

    def analyze_legacy():
        response, status = analyze()
        payload = response.get_json()
        if status >= 400:
            return {"error": payload["error"]["message"]}, status
        return payload["data"], status

    def analyze_upload_legacy():
        response, status = analyze_upload()
        payload = response.get_json()
        if status >= 400:
            return {"error": payload["error"]["message"]}, status
        return payload["data"], status

    def organize_preview_legacy():
        response, status = organize_preview()
        payload = response.get_json()
        if status >= 400:
            return {"error": payload["error"]["message"]}, status
        return payload["data"], status

    def organize_preview_upload_legacy():
        response, status = organize_preview_upload()
        payload = response.get_json()
        if status >= 400:
            return {"error": payload["error"]["message"]}, status
        return payload["data"], status

    def organize_apply_legacy():
        response, status = organize_apply()
        payload = response.get_json()
        if status >= 400:
            return {"error": payload["error"]["message"]}, status
        return payload["data"], status

    routes = [
        (
            {"path": "/health", "fn": health, "methods": ["GET"]},
            {"path": "/health", "fn": health_legacy, "methods": ["GET"]},
        ),
        (
            {"path": "/ready", "fn": readiness, "methods": ["GET"]},
            {"path": "/ready", "fn": readiness_legacy, "methods": ["GET"]},
        ),
        (
            {"path": "/analyze", "fn": analyze, "methods": ["POST"]},
            {"path": "/analyze", "fn": analyze_legacy, "methods": ["POST"]},
        ),
        (
            {"path": "/analyze-upload", "fn": analyze_upload, "methods": ["POST"]},
            {"path": "/analyze-upload", "fn": analyze_upload_legacy, "methods": ["POST"]},
        ),
        (
            {"path": "/organize/preview", "fn": organize_preview, "methods": ["POST"]},
            {"path": "/organize/preview", "fn": organize_preview_legacy, "methods": ["POST"]},
        ),
        (
            {"path": "/organize/preview-upload", "fn": organize_preview_upload, "methods": ["POST"]},
            {"path": "/organize/preview-upload", "fn": organize_preview_upload_legacy, "methods": ["POST"]},
        ),
        (
            {"path": "/organize/apply", "fn": organize_apply, "methods": ["POST"]},
            {"path": "/organize/apply", "fn": organize_apply_legacy, "methods": ["POST"]},
        ),
    ]
    for v1_route_obj, legacy_route_obj in routes:
        _register(v1_route_obj, legacy_route_obj)

    app.register_blueprint(api_v1)
    app.register_blueprint(api_legacy)
