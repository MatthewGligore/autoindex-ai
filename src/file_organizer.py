"""
File organization and renaming operations
"""

import shutil
import logging
from pathlib import Path
from typing import List, Dict, Optional, Tuple
from datetime import datetime

logger = logging.getLogger(__name__)


class FileOrganizer:
    """Handle file renaming and organization operations."""
    
    def __init__(self, enable_backup: bool = True, backup_extension: str = ".bak"):
        """
        Initialize file organizer.
        
        Args:
            enable_backup: Whether to create backups before renaming
            backup_extension: Extension for backup files
        """
        self.enable_backup = enable_backup
        self.backup_extension = backup_extension
        self.operation_log: List[Dict] = []
    
    def rename_file(self, source_path: Path, new_name: str, organize_by_category: bool = False,
                   category: Optional[str] = None, dry_run: bool = False) -> Tuple[bool, str]:
        """
        Rename a file.
        
        Args:
            source_path: Path to the file to rename
            new_name: New filename (without path)
            organize_by_category: Whether to organize into category folders
            category: Category for organization
            dry_run: If True, don't actually rename, just return what would happen
            
        Returns:
            Tuple of (success, message)
        """
        if not source_path.exists():
            msg = f"File not found: {source_path}"
            logger.error(msg)
            return False, msg
        
        # Get file extension
        file_extension = source_path.suffix
        
        # Determine destination directory
        if organize_by_category and category:
            dest_dir = source_path.parent / category
            if not dry_run:
                dest_dir.mkdir(parents=True, exist_ok=True)
        else:
            dest_dir = source_path.parent
        
        # Create destination path
        dest_path = dest_dir / f"{new_name}{file_extension}"
        
        # Handle name conflicts
        if dest_path.exists() and dest_path != source_path:
            dest_path = self._resolve_naming_conflict(dest_path)
        
        # Create backup if enabled
        if self.enable_backup and not dry_run:
            self._create_backup(source_path)
        
        # Perform rename
        if not dry_run:
            try:
                source_path.rename(dest_path)
                logger.info(f"Renamed: {source_path.name} -> {dest_path.name}")
                self._log_operation("rename", str(source_path), str(dest_path), True)
                return True, f"Renamed to: {dest_path.name}"
            except Exception as e:
                msg = f"Failed to rename file: {str(e)}"
                logger.error(msg)
                self._log_operation("rename", str(source_path), str(dest_path), False)
                return False, msg
        else:
            return True, f"Would rename to: {dest_path.relative_to(source_path.parent)}"
    
    def batch_rename_files(self, file_mapping: List[Dict], dry_run: bool = False) -> Dict:
        """
        Rename multiple files.
        
        Args:
            file_mapping: List of dicts with 'source' and 'new_name'
            dry_run: If True, don't actually rename
            
        Returns:
            Dictionary with results summary
        """
        results = {
            "total": len(file_mapping),
            "successful": 0,
            "failed": 0,
            "details": []
        }
        
        for mapping in file_mapping:
            source_path = Path(mapping["source"])
            new_name = mapping["new_name"]
            category = mapping.get("category")
            
            success, message = self.rename_file(
                source_path, new_name, 
                organize_by_category=category is not None,
                category=category,
                dry_run=dry_run
            )
            
            if success:
                results["successful"] += 1
            else:
                results["failed"] += 1
            
            results["details"].append({
                "file": source_path.name,
                "success": success,
                "message": message
            })
        
        return results
    
    def _resolve_naming_conflict(self, dest_path: Path) -> Path:
        """
        Resolve filename conflicts by appending numbers.
        
        Args:
            dest_path: Destination path that already exists
            
        Returns:
            New path with conflict resolved
        """
        stem = dest_path.stem
        suffix = dest_path.suffix
        parent = dest_path.parent
        
        counter = 1
        while True:
            new_path = parent / f"{stem}_{counter}{suffix}"
            if not new_path.exists():
                return new_path
            counter += 1
    
    def _create_backup(self, source_path: Path) -> bool:
        """
        Create a backup of a file.
        
        Args:
            source_path: Path to file to backup
            
        Returns:
            True if successful, False otherwise
        """
        try:
            backup_path = source_path.parent / f"{source_path.name}{self.backup_extension}"
            shutil.copy2(source_path, backup_path)
            logger.info(f"Created backup: {backup_path}")
            return True
        except Exception as e:
            logger.warning(f"Failed to create backup: {str(e)}")
            return False
    
    def restore_from_backup(self, file_path: Path) -> Tuple[bool, str]:
        """
        Restore a file from backup.
        
        Args:
            file_path: Path to file to restore
            
        Returns:
            Tuple of (success, message)
        """
        backup_path = file_path.parent / f"{file_path.name}{self.backup_extension}"
        
        if not backup_path.exists():
            msg = f"Backup not found: {backup_path}"
            logger.error(msg)
            return False, msg
        
        try:
            shutil.copy2(backup_path, file_path)
            logger.info(f"Restored from backup: {backup_path}")
            return True, "File restored from backup"
        except Exception as e:
            msg = f"Failed to restore from backup: {str(e)}"
            logger.error(msg)
            return False, msg
    
    def _log_operation(self, operation: str, source: str, destination: str, success: bool):
        """
        Log file operation for audit trail.
        
        Args:
            operation: Type of operation (rename, move, etc.)
            source: Source file path
            destination: Destination file path
            success: Whether operation succeeded
        """
        self.operation_log.append({
            "timestamp": datetime.now().isoformat(),
            "operation": operation,
            "source": source,
            "destination": destination,
            "success": success
        })
    
    def get_operation_log(self) -> List[Dict]:
        """Get the operation log."""
        return self.operation_log.copy()
    
    def save_operation_log(self, log_file: Path) -> bool:
        """
        Save operation log to file.
        
        Args:
            log_file: Path to save log to
            
        Returns:
            True if successful
        """
        try:
            import json
            with open(log_file, 'w') as f:
                json.dump(self.operation_log, f, indent=2)
            logger.info(f"Operation log saved to: {log_file}")
            return True
        except Exception as e:
            logger.error(f"Failed to save operation log: {str(e)}")
            return False
