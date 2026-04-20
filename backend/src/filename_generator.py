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
            "outdoor": ["outside", "park", "street", "sky"],
            "indoor": ["inside", "home", "room", "building"],
            "food": ["meal", "food", "eating"],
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
        if not detections or (not detections and not primary_label):
            return "image"
        
        # Extract labels from detections
        labels = [det["label"].lower() for det in detections]
        
        # Use primary label if provided, otherwise use first detection
        if primary_label:
            primary = primary_label.lower()
        else:
            primary = labels[0] if labels else "image"
        
        # Get secondary objects (if any)
        secondary = labels[1] if len(labels) > 1 else None
        
        # Generate filename based on template
        if self.template == "simple":
            filename = self._template_simple(primary)
        elif self.template == "with_location":
            filename = self._template_with_location(primary, secondary, scene)
        elif self.template == "detailed":
            filename = self._template_detailed(primary, secondary, scene)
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
    
    def _template_with_location(self, primary: str, secondary: Optional[str] = None, 
                               scene: Optional[str] = None) -> str:
        """Template with location/scene: object_in_location."""
        primary = self._format_label(primary)
        
        # Determine location
        location = None
        if secondary:
            location = self._format_label(secondary)
        elif scene:
            location = self.scene_descriptors.get(scene, [scene])[0]
        
        if location:
            return f"{primary}_in_{location}"
        return primary
    
    def _template_detailed(self, primary: str, secondary: Optional[str] = None, 
                          scene: Optional[str] = None) -> str:
        """Detailed template: primary_secondary_scene."""
        primary = self._format_label(primary)
        
        parts = [primary]
        
        if secondary:
            parts.append(self._format_label(secondary))
        
        if scene:
            scene_label = self.scene_descriptors.get(scene, [scene])[0]
            parts.append(self._format_label(scene_label))
        
        return "_".join(parts)
    
    def _template_with_count(self, detections: List[Dict], primary: str) -> str:
        """Template with count: count_object."""
        primary = self._format_label(primary)
        
        # Count occurrences of primary object
        count = sum(1 for det in detections if det["label"].lower() == primary)
        
        if count > 1:
            return f"{count}_{primary}s"
        return primary
    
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
        
        labels = [det["label"] for det in detections]
        
        # Suggestion 1: Simple (just primary object)
        primary = labels[0].lower()
        suggestions.append(self._format_label(primary))
        
        # Suggestion 2: With secondary object
        if len(labels) > 1:
            secondary = labels[1].lower()
            combined = f"{self._format_label(primary)}_and_{self._format_label(secondary)}"
            suggestions.append(combined)
        
        # Suggestion 3: With scene
        if scene:
            with_scene = f"{self._format_label(primary)}_{scene}"
            suggestions.append(with_scene)
        
        # Remove duplicates and return top N
        suggestions = list(dict.fromkeys(suggestions))
        return suggestions[:num_suggestions]
