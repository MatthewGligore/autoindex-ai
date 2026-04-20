"""
Utility functions for Smart Image File Organizer
"""

import os
import re
from pathlib import Path
from typing import List, Tuple
from datetime import datetime


def is_valid_image_file(file_path: Path, supported_formats: List[str]) -> bool:
    """
    Check if a file is a valid image file.
    
    Args:
        file_path: Path to the file
        supported_formats: List of supported image extensions
        
    Returns:
        True if valid image file, False otherwise
    """
    if not file_path.is_file():
        return False
    
    return file_path.suffix.lower() in supported_formats


def get_image_files(directory: Path, supported_formats: List[str], recursive: bool = True) -> List[Path]:
    """
    Get all image files from a directory.
    
    Args:
        directory: Path to directory
        supported_formats: List of supported image extensions
        recursive: Whether to search subdirectories
        
    Returns:
        List of image file paths
    """
    if not directory.is_dir():
        raise ValueError(f"Directory not found: {directory}")
    
    pattern = "*/**" if recursive else "*"
    image_files = []
    
    for format_ext in supported_formats:
        # Search for each format
        glob_pattern = f"{pattern}{format_ext}"
        files = list(directory.glob(glob_pattern))
        image_files.extend(files)
    
    return sorted(list(set(image_files)))  # Remove duplicates and sort


def sanitize_filename(filename: str, allowed_chars: str = "-_") -> str:
    """
    Sanitize filename by removing invalid characters.
    
    Args:
        filename: Original filename
        allowed_chars: Additional characters to allow besides alphanumeric
        
    Returns:
        Sanitized filename
    """
    # Replace spaces with underscores
    filename = filename.replace(" ", "_")
    
    # Keep only alphanumeric, underscores, hyphens, and periods
    pattern = f"[^a-zA-Z0-9{re.escape(allowed_chars)}.]"
    filename = re.sub(pattern, "", filename)
    
    # Remove multiple consecutive underscores
    filename = re.sub(r"_+", "_", filename)
    
    # Remove leading/trailing underscores
    filename = filename.strip("_")
    
    return filename


def create_unique_filename(base_filename: str, directory: Path, extension: str) -> str:
    """
    Create a unique filename by appending numbers if file already exists.
    
    Args:
        base_filename: Base filename without extension
        directory: Directory where file will be saved
        extension: File extension (with dot)
        
    Returns:
        Unique filename
    """
    filename = f"{base_filename}{extension}"
    
    if not (directory / filename).exists():
        return filename
    
    # File exists, add number
    counter = 1
    while (directory / f"{base_filename}_{counter}{extension}").exists():
        counter += 1
    
    return f"{base_filename}_{counter}{extension}"


def format_object_label(label: str) -> str:
    """
    Format object label for use in filenames.
    
    Args:
        label: Raw label from detector
        
    Returns:
        Formatted label
    """
    # Convert to lowercase, remove extra spaces
    label = " ".join(label.split()).lower()
    # Replace spaces with underscores
    label = label.replace(" ", "_")
    return label


def scale_detections_by_confidence(detections: List[dict], top_n: int = 5) -> List[dict]:
    """
    Filter and rank detections by confidence score.
    
    Args:
        detections: List of detection dictionaries with 'label' and 'confidence'
        top_n: Maximum number of detections to return
        
    Returns:
        Top N detections sorted by confidence
    """
    # Sort by confidence in descending order
    sorted_detections = sorted(detections, key=lambda x: x.get("confidence", 0), reverse=True)
    return sorted_detections[:top_n]


def get_timestamp() -> str:
    """Get current timestamp for logging."""
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def estimate_processing_time(num_images: int, avg_time_per_image: float = 2.0) -> str:
    """
    Estimate processing time for a batch of images.
    
    Args:
        num_images: Number of images to process
        avg_time_per_image: Average processing time per image in seconds
        
    Returns:
        Formatted time estimate
    """
    total_seconds = num_images * avg_time_per_image
    minutes = int(total_seconds // 60)
    seconds = int(total_seconds % 60)
    return f"{minutes}m {seconds}s" if minutes > 0 else f"{seconds}s"
