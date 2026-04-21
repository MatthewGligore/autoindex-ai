from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.filename_generator import FilenameGenerator


def test_simple_template_uses_highest_confidence_detection():
    generator = FilenameGenerator(template="simple")

    filename = generator.generate_filename(
        [
            {"label": "cat", "confidence": 0.72},
            {"label": "dog", "confidence": 0.91},
        ]
    )

    assert filename == "dog"


def test_with_location_template_uses_scene_not_secondary_object():
    generator = FilenameGenerator(template="with_location")

    filename = generator.generate_filename(
        [
            {"label": "chair", "confidence": 0.93},
            {"label": "oven", "confidence": 0.84},
        ],
        scene="indoor",
    )

    assert filename == "chair_in_indoors"
    assert "oven" not in filename


def test_detailed_template_skips_duplicate_labels():
    generator = FilenameGenerator(template="detailed")

    filename = generator.generate_filename(
        [
            {"label": "cake", "confidence": 0.97},
            {"label": "cake", "confidence": 0.88},
        ],
        scene="food",
    )

    assert filename == "cake_food"
