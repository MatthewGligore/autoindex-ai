"""
Main CLI interface for Smart Image File Organizer
"""

import click
import logging
from pathlib import Path
from typing import Optional
from tqdm import tqdm
import sys

# Add src to path
sys.path.insert(0, str(Path(__file__).parent))

from src import config
from src.image_loader import ImageLoader
from src.object_detector import ObjectDetector
from src.filename_generator import FilenameGenerator
from src.file_organizer import FileOrganizer
from src import utils

# Configure logging
logging.basicConfig(
    level=getattr(logging, config.LOG_LEVEL),
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


class ImageOrganizerCLI:
    """CLI for Smart Image File Organizer."""
    
    def __init__(self):
        """Initialize CLI components."""
        self.image_loader = ImageLoader(config.SUPPORTED_FORMATS)
        self.object_detector = ObjectDetector(
            model_name=config.AI_MODEL_NAME,
            confidence_threshold=config.MODEL_CONFIDENCE_THRESHOLD
        )
        self.filename_generator = FilenameGenerator(
            template=config.DEFAULT_TEMPLATE,
            max_length=config.MAX_FILENAME_LENGTH
        )
        self.file_organizer = FileOrganizer(
            enable_backup=config.ENABLE_BACKUP,
            backup_extension=config.BACKUP_EXTENSION
        )
    
    def process_directory(self, directory: Path, dry_run: bool = False, 
                         recursive: bool = True, approve_all: bool = False) -> dict:
        """
        Process all images in a directory.
        
        Args:
            directory: Path to directory containing images
            dry_run: If True, don't actually rename files
            recursive: If True, process subdirectories
            approve_all: If True, don't ask for confirmation
            
        Returns:
            Processing results
        """
        # Validate directory
        if not directory.is_dir():
            logger.error(f"Directory not found: {directory}")
            return {"success": False, "error": "Directory not found"}
        
        # Get image files
        try:
            image_files = utils.get_image_files(directory, config.SUPPORTED_FORMATS, recursive)
        except Exception as e:
            logger.error(f"Error getting image files: {str(e)}")
            return {"success": False, "error": str(e)}
        
        if not image_files:
            logger.warning(f"No image files found in {directory}")
            return {"success": False, "error": "No image files found"}
        
        logger.info(f"Found {len(image_files)} image files")
        
        # Process images
        results = {
            "total": len(image_files),
            "processed": 0,
            "skipped": 0,
            "failed": 0,
            "file_mappings": []
        }
        
        with tqdm(total=len(image_files), desc="Processing images") as pbar:
            for image_path in image_files:
                try:
                    # Validate image
                    is_valid, msg = self.image_loader.validate_image(image_path)
                    if not is_valid:
                        logger.warning(f"Skipping invalid image {image_path}: {msg}")
                        results["skipped"] += 1
                        pbar.update(1)
                        continue
                    
                    # Load image
                    image = self.image_loader.load_image(image_path)
                    if image is None:
                        logger.warning(f"Failed to load image: {image_path}")
                        results["failed"] += 1
                        pbar.update(1)
                        continue
                    
                    # Detect objects
                    detections = self.object_detector.detect_objects(image)
                    if not detections:
                        logger.warning(f"No objects detected in {image_path.name}")
                        results["skipped"] += 1
                        pbar.update(1)
                        continue
                    
                    # Get scene classification
                    scene = self.object_detector.detect_scene(detections)
                    
                    # Generate filename
                    new_filename = self.filename_generator.generate_filename(
                        detections, scene=scene
                    )
                    
                    # Sanitize filename
                    new_filename = utils.sanitize_filename(new_filename)
                    
                    # Record mapping
                    results["file_mappings"].append({
                        "source": str(image_path),
                        "new_name": new_filename,
                        "detections": [d["label"] for d in detections],
                        "scene": scene,
                        "original_name": image_path.stem
                    })
                    
                    results["processed"] += 1
                    
                except Exception as e:
                    logger.error(f"Error processing {image_path}: {str(e)}")
                    results["failed"] += 1
                
                pbar.update(1)
        
        # Show results
        logger.info(f"\\nProcessing Summary:")
        logger.info(f"  Total: {results['total']}")
        logger.info(f"  Processed: {results['processed']}")
        logger.info(f"  Skipped: {results['skipped']}")
        logger.info(f"  Failed: {results['failed']}")
        
        # Apply renaming
        if results["file_mappings"] and not dry_run:
            if approve_all or self._confirm_renaming(results["file_mappings"]):
                logger.info("\\nApplying file renames...")
                rename_results = self.file_organizer.batch_rename_files(
                    results["file_mappings"],
                    dry_run=False
                )
                results["rename_results"] = rename_results
        elif dry_run:
            logger.info("\\nDry run mode - files would be renamed as follows:")
            for mapping in results["file_mappings"][:5]:
                logger.info(f"  {mapping['original_name']} -> {mapping['new_name']}")
            if len(results["file_mappings"]) > 5:
                logger.info(f"  ... and {len(results['file_mappings']) - 5} more")
        
        return results
    
    def _confirm_renaming(self, file_mappings: list) -> bool:
        """Ask user to confirm renaming."""
        print("\\nProposed renames:")
        for i, mapping in enumerate(file_mappings[:3]):
            print(f"  {mapping['original_name']} -> {mapping['new_name']}")
        if len(file_mappings) > 3:
            print(f"  ... and {len(file_mappings) - 3} more files")
        
        response = input("\\nProceed with renaming? (yes/no): ").strip().lower()
        return response in ["yes", "y"]


@click.group()
def cli():
    """Smart Image File Organizer - AI-powered image renaming tool."""
    pass


@cli.command()
@click.argument('directory', type=click.Path(exists=True))
@click.option('--dry-run', is_flag=True, help='Show what would be done without making changes')
@click.option('--recursive', is_flag=True, default=True, help='Process subdirectories')
@click.option('--approve-all', is_flag=True, help='Skip confirmation and rename all files')
def organize(directory: str, dry_run: bool, recursive: bool, approve_all: bool):
    """Organize images in a directory."""
    cli_tool = ImageOrganizerCLI()
    results = cli_tool.process_directory(
        Path(directory),
        dry_run=dry_run,
        recursive=recursive,
        approve_all=approve_all
    )
    
    if results.get("success") == False:
        click.echo(f"Error: {results.get('error')}", err=True)
        sys.exit(1)


@cli.command()
@click.argument('image_path', type=click.Path(exists=True))
def analyze(image_path: str):
    """Analyze a single image and show detections."""
    cli_tool = ImageOrganizerCLI()
    image_path = Path(image_path)
    
    # Load and process image
    image = cli_tool.image_loader.load_image(image_path)
    if image is None:
        click.echo(f"Failed to load image: {image_path}", err=True)
        sys.exit(1)
    
    # Detect objects
    detections = cli_tool.object_detector.detect_objects(image)
    
    click.echo(f"\\nAnalysis for: {image_path.name}")
    click.echo(f"Detections: {len(detections)}")
    
    for i, det in enumerate(detections[:10], 1):
        click.echo(f"  {i}. {det['label']} (confidence: {det['confidence']:.2%})")
    
    # Generate filename suggestions
    scene = cli_tool.object_detector.detect_scene(detections)
    primary_name = cli_tool.filename_generator.generate_filename(detections, scene=scene)
    
    click.echo(f"\\nScene: {scene}")
    click.echo(f"Suggested filename: {primary_name}{image_path.suffix}")


@cli.command()
def version():
    """Show version information."""
    from src import __version__
    click.echo(f"Smart Image File Organizer v{__version__}")


@cli.command()
def gui():
    """Launch desktop GUI for drag-and-drop image renaming."""
    from src.gui_app import launch_gui
    launch_gui()


if __name__ == '__main__':
    cli()
