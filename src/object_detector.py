"""
Object detection module using YOLOv8
"""

import numpy as np
from pathlib import Path
from typing import List, Optional, Dict
import logging

logger = logging.getLogger(__name__)

try:
    from ultralytics import YOLO
except ImportError:
    logger.warning("YOLOv8 not installed. Install with: pip install ultralytics")
    YOLO = None


class ObjectDetector:
    """Handle object detection and classification."""
    
    def __init__(self, model_name: str = "yolov8n", confidence_threshold: float = 0.5):
        """
        Initialize object detector.
        
        Args:
            model_name: YOLOv8 model variant (n, s, m, l, x)
            confidence_threshold: Minimum confidence for detections
        """
        self.model_name = model_name
        self.confidence_threshold = confidence_threshold
        self.model = None
        self.device = "cpu"  # Will use CPU by default
        
        try:
            if YOLO is None:
                logger.error("YOLOv8 not available. Please install: pip install ultralytics")
                self.available = False
            else:
                self.model = YOLO(f"{model_name}.pt")
                self.available = True
                logger.info(f"Loaded YOLOv8 model: {model_name}")
        except Exception as e:
            logger.error(f"Failed to load YOLOv8 model: {str(e)}")
            self.available = False
    
    def detect_objects(self, image: np.ndarray) -> List[Dict]:
        """
        Detect objects in an image.
        
        Args:
            image: Image as numpy array
            
        Returns:
            List of detection dictionaries with keys:
            - label: Object class name
            - confidence: Detection confidence (0-1)
            - bbox: Bounding box coordinates [x1, y1, x2, y2]
        """
        if not self.available or self.model is None:
            logger.warning("Object detector not available")
            return []
        
        if image is None:
            return []
        
        try:
            # Run inference
            results = self.model(image, conf=self.confidence_threshold, verbose=False)
            
            detections = []
            for result in results:
                for box in result.boxes:
                    detection = {
                        "label": result.names[int(box.cls)],
                        "confidence": float(box.conf),
                        "bbox": box.xyxy[0].cpu().numpy().tolist()
                    }
                    detections.append(detection)
            
            return detections
        except Exception as e:
            logger.error(f"Error during object detection: {str(e)}")
            return []
    
    def detect_scene(self, detections: List[Dict]) -> Optional[str]:
        """
        Infer scene type from detections.
        
        Args:
            detections: List of detected objects
            
        Returns:
            Scene classification (indoor, outdoor, etc.)
        """
        if not detections:
            return None
        
        # Simple scene logic based on detected objects
        labels = [d["label"].lower() for d in detections]
        
        outdoor_indicators = ["tree", "grass", "sky", "mountain", "water", "beach", "park"]
        indoor_indicators = ["chair", "table", "bed", "lamp", "sofa", "desk", "computer"]
        food_indicators = ["food", "apple", "pizza", "sandwich", "cake", "fruit"]
        
        outdoor_count = sum(1 for label in labels if any(ind in label for ind in outdoor_indicators))
        indoor_count = sum(1 for label in labels if any(ind in label for ind in indoor_indicators))
        food_count = sum(1 for label in labels if any(ind in label for ind in food_indicators))
        
        if food_count > 0:
            return "food"
        elif outdoor_count > indoor_count:
            return "outdoor"
        elif indoor_count > outdoor_count:
            return "indoor"
        
        return None
    
    def get_top_detections(self, detections: List[Dict], top_n: int = 3) -> List[Dict]:
        """
        Get top N detections by confidence.
        
        Args:
            detections: List of all detections
            top_n: Number of top detections to return
            
        Returns:
            Top N detections sorted by confidence (descending)
        """
        sorted_detections = sorted(detections, key=lambda x: x["confidence"], reverse=True)
        return sorted_detections[:top_n]
    
    def filter_detections_by_confidence(self, detections: List[Dict], threshold: float) -> List[Dict]:
        """
        Filter detections by confidence threshold.
        
        Args:
            detections: List of detections
            threshold: Minimum confidence threshold
            
        Returns:
            Filtered detections
        """
        return [d for d in detections if d["confidence"] >= threshold]
    
    def combine_small_detections(self, detections: List[Dict]) -> List[Dict]:
        """
        Combine similar detections and handle small objects.
        
        Args:
            detections: List of detections
            
        Returns:
            Cleaned detections
        """
        # Group by label and keep highest confidence for each
        label_detections = {}
        for det in detections:
            label = det["label"]
            if label not in label_detections or det["confidence"] > label_detections[label]["confidence"]:
                label_detections[label] = det
        
        return list(label_detections.values())
