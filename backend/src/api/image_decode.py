"""
Decode uploaded image bytes to OpenCV BGR, including HEIC/HEIF when available.
"""

import io
from pathlib import Path

import cv2
import numpy as np

try:
    from pillow_heif import register_heif_opener
    from PIL import Image

    register_heif_opener()
    _HEIF_AVAILABLE = True
except ImportError:
    _HEIF_AVAILABLE = False


def decode_upload_to_bgr(content: bytes, filename: str) -> np.ndarray | None:
    """
    Decode raw bytes to BGR ndarray for YOLO. Tries OpenCV first, then Pillow (+ HEIF).
    """
    if not content:
        return None

    buf = np.frombuffer(content, dtype=np.uint8)
    image = cv2.imdecode(buf, cv2.IMREAD_COLOR)
    if image is not None:
        return image

    suffix = Path(filename or "").suffix.lower()
    if suffix in (".heic", ".heif") and not _HEIF_AVAILABLE:
        return None

    try:
        pil = Image.open(io.BytesIO(content)).convert("RGB")
        arr = np.array(pil)
        return cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
    except Exception:
        return None
