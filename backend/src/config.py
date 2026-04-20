"""
Configuration management for Smart Image File Organizer
"""

import os
from pathlib import Path
from typing import List

# Project root
PROJECT_ROOT = Path(__file__).parent.parent

# Supported image formats
SUPPORTED_FORMATS: List[str] = [
    ".jpg",
    ".jpeg",
    ".png",
    ".tiff",
    ".tif",
    ".bmp",
    ".gif",
    ".webp",
    ".heic",
    ".heif",
]

# AI Model Configuration
AI_MODEL_NAME = "yolov8l"  # YOLOv8 large model
MODEL_CONFIDENCE_THRESHOLD = 0.5  # Minimum confidence for detection
TOP_N_DETECTIONS = 5  # Number of top detections to use for naming

# Filename Generation
MAX_FILENAME_LENGTH = 200
MIN_FILENAME_LENGTH = 5
FILENAME_SEPARATOR = "_"
ALLOWED_SPECIAL_CHARS = "-_"

# File Organization
ORGANIZE_BY_CATEGORY = False  # Option to create folders by object category
ENABLE_BACKUP = True
BACKUP_EXTENSION = ".bak"

# Logging
LOG_LEVEL = "INFO"
LOG_FILE = PROJECT_ROOT / "logs" / "organizer.log"

# Performance
BATCH_SIZE = 1
MAX_WORKERS = 4  # For parallel processing

# Naming Templates
NAMING_TEMPLATES = {
    "simple": "{object}",  # e.g., "dog.jpg"
    "with_location": "{object}_in_{location}",  # e.g., "dog_in_park.jpg"
    "detailed": "{primary_object}_{secondary_object}_{scene}",  # e.g., "dog_cat_indoors.jpg"
    "with_count": "{count}_{object}",  # e.g., "2_dogs.jpg"
}

DEFAULT_TEMPLATE = "with_location"

# Create logs directory if it doesn't exist
LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
