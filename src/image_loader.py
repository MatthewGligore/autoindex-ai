"""
Image loading and validation module
"""

import cv2
import numpy as np
from pathlib import Path
from typing import Optional, Tuple, List
from PIL import Image
import logging

logger = logging.getLogger(__name__)


class ImageLoader:
    """Handle image loading, validation, and preprocessing."""
    
    def __init__(self, supported_formats: List[str]):
        """
        Initialize image loader.
        
        Args:
            supported_formats: List of supported image extensions
        """
        self.supported_formats = supported_formats
    
    def load_image(self, image_path: Path) -> Optional[np.ndarray]:
        """
        Load an image from file.
        
        Args:
            image_path: Path to image file
            
        Returns:
            Image as numpy array (BGR format for OpenCV), or None if failed
        """
        if not image_path.exists():
            logger.error(f"Image file not found: {image_path}")
            return None
        
        if image_path.suffix.lower() not in self.supported_formats:
            logger.error(f"Unsupported image format: {image_path.suffix}")
            return None
        
        try:
            image = cv2.imread(str(image_path))
            if image is None:
                logger.error(f"Failed to load image: {image_path}")
                return None
            return image
        except Exception as e:
            logger.error(f"Error loading image {image_path}: {str(e)}")
            return None
    
    def validate_image(self, image_path: Path) -> Tuple[bool, str]:
        """
        Validate image file.
        
        Args:
            image_path: Path to image file
            
        Returns:
            Tuple of (is_valid, message)
        """
        # Check file exists
        if not image_path.exists():
            return False, "File not found"
        
        # Check file extension
        if image_path.suffix.lower() not in self.supported_formats:
            return False, f"Unsupported format: {image_path.suffix}"
        
        # Check file size (not too small or too large)
        file_size = image_path.stat().st_size
        if file_size < 1024:  # Less than 1KB
            return False, "File too small (< 1KB)"
        if file_size > 500 * 1024 * 1024:  # More than 500MB
            return False, "File too large (> 500MB)"
        
        # Try to open with PIL to ensure it's a valid image
        try:
            with Image.open(image_path) as img:
                img.verify()
            return True, "Valid image"
        except Exception as e:
            return False, f"Invalid image: {str(e)}"
    
    def get_image_size(self, image: np.ndarray) -> Tuple[int, int]:
        """
        Get image dimensions.
        
        Args:
            image: Image as numpy array
            
        Returns:
            Tuple of (height, width)
        """
        if image is None:
            return 0, 0
        return image.shape[:2]
    
    def resize_image(self, image: np.ndarray, max_size: int = 1280) -> np.ndarray:
        """
        Resize image if it exceeds max size while maintaining aspect ratio.
        
        Args:
            image: Image as numpy array
            max_size: Maximum dimension size
            
        Returns:
            Resized image
        """
        if image is None:
            return None
        
        height, width = image.shape[:2]
        
        if max(height, width) <= max_size:
            return image
        
        if width > height:
            new_width = max_size
            new_height = int((max_size / width) * height)
        else:
            new_height = max_size
            new_width = int((max_size / height) * width)
        
        return cv2.resize(image, (new_width, new_height), interpolation=cv2.INTER_AREA)
    
    def get_image_metadata(self, image_path: Path) -> dict:
        """
        Extract metadata from image file.
        
        Args:
            image_path: Path to image file
            
        Returns:
            Dictionary with image metadata
        """
        metadata = {
            "path": str(image_path),
            "filename": image_path.name,
            "file_size": image_path.stat().st_size,
            "created_time": image_path.stat().st_ctime,
            "modified_time": image_path.stat().st_mtime,
        }
        
        try:
            with Image.open(image_path) as img:
                metadata["width"] = img.width
                metadata["height"] = img.height
                metadata["format"] = img.format
                metadata["mode"] = img.mode
                
                # Try to get EXIF data
                if hasattr(img, "_getexif") and img._getexif():
                    metadata["exif"] = True
                else:
                    metadata["exif"] = False
        except Exception as e:
            logger.warning(f"Could not extract metadata from {image_path}: {str(e)}")
        
        return metadata
