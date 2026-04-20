"""
Core API service operations for image analysis and organization.
"""

from pathlib import Path

import cv2
import numpy as np

from src.api.image_decode import decode_upload_to_bgr
from src import config, utils
from src.file_organizer import FileOrganizer
from src.filename_generator import FilenameGenerator
from src.image_loader import ImageLoader
from src.object_detector import ObjectDetector


class ApiService:
    def __init__(self):
        self.image_loader = ImageLoader(config.SUPPORTED_FORMATS)
        self.object_detector = ObjectDetector(
            model_name=config.AI_MODEL_NAME,
            confidence_threshold=config.MODEL_CONFIDENCE_THRESHOLD,
        )
        self.filename_generator = FilenameGenerator(
            template=config.DEFAULT_TEMPLATE,
            max_length=config.MAX_FILENAME_LENGTH,
        )
        self.file_organizer = FileOrganizer(
            enable_backup=config.ENABLE_BACKUP,
            backup_extension=config.BACKUP_EXTENSION,
        )

    def _analyze_image(self, image) -> dict:
        detections = self.object_detector.detect_objects(image)
        scene = self.object_detector.detect_scene(detections)
        suggested_stem = utils.sanitize_filename(
            self.filename_generator.generate_filename(detections, scene=scene)
        )
        return {
            "detections": detections,
            "scene": scene,
            "suggested_stem": suggested_stem,
        }

    def analyze_path(self, image_path_str: str) -> dict:
        image_path = Path(image_path_str).expanduser()
        is_valid, message = self.image_loader.validate_image(image_path)
        if not is_valid:
            raise ValueError(message)

        image = self.image_loader.load_image(image_path)
        if image is None:
            raise ValueError("Unable to load image")

        result = self._analyze_image(image)
        result["image_path"] = str(image_path)
        result["filename"] = image_path.name
        result["suggested_name"] = f"{result['suggested_stem']}{image_path.suffix}"
        return result

    def analyze_upload(self, filename: str, content: bytes) -> dict:
        if not content:
            raise ValueError("Empty file upload")

        image = decode_upload_to_bgr(content, filename)
        if image is None:
            raise ValueError("Unable to decode uploaded image")

        result = self._analyze_image(image)
        suffix = Path(filename or "").suffix or ".jpg"
        result["filename"] = filename or "uploaded_image"
        result["suggested_name"] = f"{result['suggested_stem']}{suffix}"
        return result

    def preview_directory(self, directory_str: str, recursive: bool = True) -> dict:
        directory = Path(directory_str).expanduser()
        if not directory.is_dir():
            raise ValueError(f"Directory not found: {directory}")

        image_files = utils.get_image_files(directory, config.SUPPORTED_FORMATS, recursive)
        if not image_files:
            return {"total": 0, "ready": 0, "failed": 0, "skipped": 0, "file_mappings": []}

        file_mappings = []
        failed = 0
        skipped = 0

        for image_path in image_files:
            is_valid, _ = self.image_loader.validate_image(image_path)
            if not is_valid:
                skipped += 1
                continue

            image = self.image_loader.load_image(image_path)
            if image is None:
                failed += 1
                continue

            result = self._analyze_image(image)
            detections = result["detections"]
            if not detections:
                skipped += 1
                continue

            file_mappings.append(
                {
                    "source": str(image_path),
                    "original_name": image_path.name,
                    "new_name": result["suggested_stem"],
                    "detections": [d["label"] for d in detections],
                    "scene": result["scene"],
                }
            )

        return {
            "total": len(image_files),
            "ready": len(file_mappings),
            "failed": failed,
            "skipped": skipped,
            "file_mappings": file_mappings,
        }

    def preview_uploads(self, uploads: list[tuple[str, bytes]]) -> dict:
        if not uploads:
            raise ValueError("At least one file is required")

        file_mappings = []
        failed = 0
        skipped = 0

        for filename, content in uploads:
            if not content:
                skipped += 1
                continue

            try:
                result = self.analyze_upload(filename, content)
            except ValueError:
                failed += 1
                continue

            detections = result["detections"]
            if not detections:
                skipped += 1
                continue

            suffix = Path(filename or "").suffix or ".jpg"
            file_mappings.append(
                {
                    "source": "",
                    "original_name": filename or "uploaded_image.jpg",
                    "new_name": result["suggested_stem"],
                    "new_name_with_ext": f"{result['suggested_stem']}{suffix}",
                    "detections": [d["label"] for d in detections],
                    "scene": result["scene"],
                }
            )

        return {
            "total": len(uploads),
            "ready": len(file_mappings),
            "failed": failed,
            "skipped": skipped,
            "upload_mode": True,
            "file_mappings": file_mappings,
        }

    def apply_renames(self, file_mappings: list[dict]) -> dict:
        if not isinstance(file_mappings, list) or not file_mappings:
            raise ValueError("file_mappings must be a non-empty array")
        return self.file_organizer.batch_rename_files(file_mappings, dry_run=False)
