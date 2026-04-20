"""
Flask API bootstrap for Smart Image File Organizer.
"""

import os
from pathlib import Path
import sys

from flask import Flask
from flask_cors import CORS

# Keep imports working when launched from project root or backend/
sys.path.insert(0, str(Path(__file__).parent))

from src.api.routes import register_routes  # noqa: E402
from src.api.service import ApiService  # noqa: E402


def create_app() -> Flask:
    app = Flask(__name__)

    cors_origins = os.getenv("CORS_ORIGINS", "*")
    if cors_origins == "*":
        CORS(app)
    else:
        origins = [origin.strip() for origin in cors_origins.split(",") if origin.strip()]
        CORS(app, resources={r"/api/*": {"origins": origins}})

    app.config["MAX_UPLOAD_BYTES"] = int(os.getenv("MAX_UPLOAD_BYTES", str(20 * 1024 * 1024)))
    app.config["MAX_CONTENT_LENGTH"] = app.config["MAX_UPLOAD_BYTES"]
    app.config["API_SERVICE"] = ApiService()

    register_routes(app)
    return app


app = create_app()


if __name__ == "__main__":
    port = int(os.getenv("PORT", "10034"))
    app.run(host="0.0.0.0", port=port, debug=os.getenv("FLASK_DEBUG", "true").lower() == "true")
