"""
Intelligent filename generation from image detections
"""

from typing import List, Dict, Optional
import logging

logger = logging.getLogger(__name__)


class FilenameGenerator:
    """Generate descriptive filenames from object detections."""
    
    def __init__(self, template: str = "with_location", max_length: int = 200):
        """
        Initialize filename generator.
        
        Args:
            template: Naming template to use
            max_length: Maximum filename length
        """
        self.template = template
        self.max_length = max_length
        
        # Define naming rules
        self.noun_synonyms = {
            "dog": ["puppy", "canine", "hound"],
            "cat": ["kitten", "feline"],
            "person": ["human", "people", "man", "woman", "child"],
            "car": ["vehicle", "automobile", "truck", "van"],
        }
        
        self.scene_descriptors = {
            "outdoor": ["outdoors", "outside", "park", "street", "sky"],
            "indoor": ["indoors", "inside", "home", "room", "building"],
            "food": ["food", "meal", "eating"],
        }
    
    def generate_filename(self, detections: List[Dict], scene: Optional[str] = None, 
                         primary_label: Optional[str] = None) -> str:
        """
        Generate a descriptive filename from detections.
        
        Args:
            detections: List of detected objects with labels and confidence
            scene: Scene classification (optional)
            primary_label: Force primary object label (optional)
            
        Returns:
            Generated filename without extension
        """
        if not detections and not primary_label:
            return "image"
        
        labels = self._get_unique_labels_by_confidence(detections)
        
        # Use primary label if provided, otherwise use first detection
        if primary_label:
            primary = self._format_label(primary_label)
        else:
            primary = labels[0] if labels else "image"
        
        secondary = next((label for label in labels if label != primary), None)
        scene_location = self._get_scene_location(scene)
        
        # Generate filename based on template
        if self.template == "simple":
            filename = self._template_simple(primary)
        elif self.template == "with_location":
            filename = self._template_with_location(primary, scene_location)
        elif self.template == "detailed":
            filename = self._template_detailed(primary, secondary, scene_location)
        elif self.template == "with_count":
            filename = self._template_with_count(detections, primary)
        else:
            filename = self._template_simple(primary)
        
        # Enforce max length
        if len(filename) > self.max_length:
            filename = filename[:self.max_length].rstrip("_")
        
        return filename
    
    def _template_simple(self, primary: str) -> str:
        """Simple template: just the object name."""
        primary = self._format_label(primary)
        return primary
    
    def _template_with_location(self, primary: str, scene_location: Optional[str] = None) -> str:
        """Template with location/scene: object_in_location."""
        primary = self._format_label(primary)

        if scene_location:
            return f"{primary}_in_{self._format_label(scene_location)}"
        return primary
    
    def _template_detailed(self, primary: str, secondary: Optional[str] = None, 
                          scene: Optional[str] = None) -> str:
        """Detailed template: primary_secondary_scene."""
        primary = self._format_label(primary)
        
        parts = [primary]
        
        if secondary:
            secondary_label = self._format_label(secondary)
            if secondary_label and secondary_label != primary:
                parts.append(secondary_label)
        
        if scene:
            scene_label = self._format_label(scene)
            if scene_label and scene_label not in parts:
                parts.append(scene_label)
        
        return "_".join(parts)
    
    def _template_with_count(self, detections: List[Dict], primary: str) -> str:
        """Template with count: count_object."""
        primary = self._format_label(primary)
        
        # Count occurrences of primary object
        count = sum(1 for det in detections if self._format_label(det["label"]) == primary)
        
        if count > 1:
            return f"{count}_{primary}s"
        return primary

    def _get_unique_labels_by_confidence(self, detections: List[Dict]) -> List[str]:
        """Return unique formatted labels ordered by confidence."""
        unique_labels = []
        seen = set()

        for detection in sorted(detections, key=lambda item: item.get("confidence", 0), reverse=True):
            label = self._format_label(detection.get("label", ""))
            if not label or label in seen:
                continue
            seen.add(label)
            unique_labels.append(label)

        return unique_labels

    def _get_scene_location(self, scene: Optional[str]) -> Optional[str]:
        """Convert a scene tag into a filename-friendly location token."""
        if not scene:
            return None

        return self.scene_descriptors.get(scene, [scene])[0]
    
    def _format_label(self, label: str) -> str:
        """
        Format object label for filename.
        
        Args:
            label: Raw label
            
        Returns:
            Formatted label
        """
        # Convert to lowercase
        label = label.lower().strip()
        
        # Replace spaces with underscores
        label = label.replace(" ", "_")
        
        # Remove special characters except underscore
        label = "".join(c if c.isalnum() or c == "_" else "" for c in label)
        
        # Remove multiple consecutive underscores
        while "__" in label:
            label = label.replace("__", "_")
        
        return label.strip("_")
    
    def suggest_alternatives(self, detections: List[Dict], scene: Optional[str] = None,
                            num_suggestions: int = 3) -> List[str]:
        """
        Suggest alternative filenames.
        
        Args:
            detections: List of detected objects
            scene: Scene classification
            num_suggestions: Number of suggestions to return
            
        Returns:
            List of suggested filenames
        """
        suggestions = []
        
        if not detections:
            return suggestions
        
        labels = self._get_unique_labels_by_confidence(detections)
        if not labels:
            return suggestions
        
        # Suggestion 1: Simple (just primary object)
        primary = labels[0]
        suggestions.append(self._format_label(primary))
        
        # Suggestion 2: With secondary object
        if len(labels) > 1:
            secondary = labels[1]
            combined = f"{self._format_label(primary)}_and_{self._format_label(secondary)}"
            suggestions.append(combined)
        
        # Suggestion 3: With scene
        if scene:
            scene_token = self._get_scene_location(scene) or scene
            with_scene = f"{self._format_label(primary)}_{self._format_label(scene_token)}"
            suggestions.append(with_scene)
        
        # Remove duplicates and return top N
        suggestions = list(dict.fromkeys(suggestions))
        return suggestions[:num_suggestions]
