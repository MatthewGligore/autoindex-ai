"""
Desktop GUI for Smart Image File Organizer.
"""

import queue
import threading
import tkinter as tk
from pathlib import Path
from tkinter import filedialog, messagebox, simpledialog, ttk
from typing import Dict, List

from src import config, utils
from src.file_organizer import FileOrganizer
from src.filename_generator import FilenameGenerator
from src.image_loader import ImageLoader
from src.object_detector import ObjectDetector

try:
    from tkinterdnd2 import DND_FILES, TkinterDnD
    HAS_DND = True
except ImportError:
    HAS_DND = False
    DND_FILES = None
    TkinterDnD = None


class ImageOrganizerGUI:
    """GUI app that supports drag-and-drop image analysis and renaming."""

    def __init__(self):
        if HAS_DND:
            self.root = TkinterDnD.Tk()
        else:
            self.root = tk.Tk()

        self.root.title("Smart Image File Organizer")
        self.root.geometry("1100x700")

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

        self.records: Dict[str, Dict] = {}
        self.analysis_queue: "queue.Queue[Dict]" = queue.Queue()
        self.processing = False

        self._build_ui()
        self.root.after(150, self._poll_analysis_queue)

    def _build_ui(self):
        top = ttk.Frame(self.root, padding=12)
        top.pack(fill="x")

        title = ttk.Label(
            top,
            text="Drag images here or choose files/folders to generate new names",
            font=("Helvetica", 14, "bold"),
        )
        title.pack(anchor="w")

        subtitle_text = "Drag-and-drop enabled" if HAS_DND else "Drag-and-drop unavailable (install tkinterdnd2)"
        subtitle = ttk.Label(top, text=subtitle_text)
        subtitle.pack(anchor="w", pady=(2, 8))

        controls = ttk.Frame(top)
        controls.pack(fill="x")

        self.add_files_btn = ttk.Button(controls, text="Add Files", command=self._pick_files)
        self.add_files_btn.pack(side="left", padx=(0, 8))

        self.add_folder_btn = ttk.Button(controls, text="Add Folder", command=self._pick_folder)
        self.add_folder_btn.pack(side="left", padx=(0, 8))

        self.rename_btn = ttk.Button(controls, text="Rename Ready Files", command=self._rename_ready_files)
        self.rename_btn.pack(side="left", padx=(0, 8))

        self.clear_btn = ttk.Button(controls, text="Clear", command=self._clear_all)
        self.clear_btn.pack(side="left")

        self.progress = ttk.Progressbar(top, mode="indeterminate", length=220)
        self.progress.pack(side="right")

        self.drop_frame = ttk.LabelFrame(self.root, text="Drop Zone", padding=10)
        self.drop_frame.pack(fill="x", padx=12)
        self.drop_label = ttk.Label(
            self.drop_frame,
            text="Drop image files or folders here",
            anchor="center",
            font=("Helvetica", 12),
        )
        self.drop_label.pack(fill="x")

        if HAS_DND:
            self.drop_frame.drop_target_register(DND_FILES)
            self.drop_frame.dnd_bind("<<Drop>>", self._on_drop)

        table_frame = ttk.Frame(self.root, padding=12)
        table_frame.pack(fill="both", expand=True)

        columns = ("original", "suggested", "objects", "status")
        self.tree = ttk.Treeview(table_frame, columns=columns, show="headings", height=22)
        self.tree.heading("original", text="Original")
        self.tree.heading("suggested", text="Suggested New Name")
        self.tree.heading("objects", text="Detections")
        self.tree.heading("status", text="Status")

        self.tree.column("original", width=280)
        self.tree.column("suggested", width=290)
        self.tree.column("objects", width=350)
        self.tree.column("status", width=140)

        y_scroll = ttk.Scrollbar(table_frame, orient="vertical", command=self.tree.yview)
        self.tree.configure(yscrollcommand=y_scroll.set)

        self.tree.pack(side="left", fill="both", expand=True)
        y_scroll.pack(side="right", fill="y")

        self.tree.bind("<Double-1>", self._edit_suggested_name)

        self.status_var = tk.StringVar(value="Ready")
        status_bar = ttk.Label(self.root, textvariable=self.status_var, anchor="w", padding=(12, 6))
        status_bar.pack(fill="x")

    def run(self):
        """Start GUI event loop."""
        self.root.mainloop()

    def _set_processing(self, active: bool):
        self.processing = active
        state = "disabled" if active else "normal"
        self.add_files_btn.config(state=state)
        self.add_folder_btn.config(state=state)
        self.rename_btn.config(state=state)
        self.clear_btn.config(state=state)
        if active:
            self.progress.start(10)
        else:
            self.progress.stop()

    def _pick_files(self):
        paths = filedialog.askopenfilenames(
            title="Select image files",
            filetypes=[("Images", "*.jpg *.jpeg *.png *.tiff *.tif *.bmp *.gif *.webp")],
        )
        self._enqueue_paths([Path(p) for p in paths])

    def _pick_folder(self):
        folder = filedialog.askdirectory(title="Select image folder")
        if not folder:
            return
        files = utils.get_image_files(Path(folder), config.SUPPORTED_FORMATS, recursive=True)
        self._enqueue_paths(files)

    def _on_drop(self, event):
        dropped = self.root.tk.splitlist(event.data)
        paths: List[Path] = []
        for value in dropped:
            p = Path(value)
            if p.is_dir():
                paths.extend(utils.get_image_files(p, config.SUPPORTED_FORMATS, recursive=True))
            else:
                paths.append(p)
        self._enqueue_paths(paths)

    def _enqueue_paths(self, paths: List[Path]):
        if self.processing:
            return

        unique_paths: List[Path] = []
        seen = set(self.records.keys())
        for p in paths:
            if not p.exists():
                continue
            if p.is_file() and p.suffix.lower() not in config.SUPPORTED_FORMATS:
                continue
            key = str(p.resolve())
            if key in seen:
                continue
            seen.add(key)
            unique_paths.append(p)

        if not unique_paths:
            self.status_var.set("No new valid image files to process")
            return

        self._set_processing(True)
        self.status_var.set(f"Analyzing {len(unique_paths)} image(s)...")

        worker = threading.Thread(target=self._analyze_worker, args=(unique_paths,), daemon=True)
        worker.start()

    def _analyze_worker(self, paths: List[Path]):
        processed = 0
        failed = 0

        for path in paths:
            source = str(path.resolve())
            result = {
                "type": "item",
                "source": source,
                "original": path.name,
                "suggested": "",
                "objects": "",
                "status": "Skipped",
                "error": None,
            }

            is_valid, msg = self.image_loader.validate_image(path)
            if not is_valid:
                result["status"] = "Invalid"
                result["error"] = msg
                failed += 1
                self.analysis_queue.put(result)
                continue

            image = self.image_loader.load_image(path)
            if image is None:
                result["status"] = "Load failed"
                result["error"] = "Could not load image"
                failed += 1
                self.analysis_queue.put(result)
                continue

            detections = self.object_detector.detect_objects(image)
            if not detections:
                result["status"] = "No objects"
                result["error"] = "No objects detected"
                failed += 1
                self.analysis_queue.put(result)
                continue

            scene = self.object_detector.detect_scene(detections)
            new_filename = self.filename_generator.generate_filename(detections, scene=scene)
            new_filename = utils.sanitize_filename(new_filename)

            labels = [d["label"] for d in detections[:5]]
            result["suggested"] = new_filename
            result["objects"] = ", ".join(labels)
            result["status"] = "Ready"
            result["scene"] = scene
            result["detections"] = labels
            processed += 1
            self.analysis_queue.put(result)

        self.analysis_queue.put({"type": "done", "processed": processed, "failed": failed})

    def _poll_analysis_queue(self):
        try:
            while True:
                message = self.analysis_queue.get_nowait()
                if message["type"] == "item":
                    self._upsert_record(message)
                elif message["type"] == "done":
                    self._set_processing(False)
                    self.status_var.set(
                        f"Analysis complete: {message['processed']} ready, {message['failed']} skipped/failed"
                    )
        except queue.Empty:
            pass

        self.root.after(150, self._poll_analysis_queue)

    def _upsert_record(self, item: Dict):
        source = item["source"]
        existing = self.records.get(source)

        if existing is None:
            tree_id = self.tree.insert(
                "",
                "end",
                values=(item["original"], item["suggested"], item["objects"], item["status"]),
            )
            self.records[source] = {
                "source": source,
                "original": item["original"],
                "suggested": item["suggested"],
                "objects": item["objects"],
                "status": item["status"],
                "tree_id": tree_id,
            }
        else:
            existing.update(
                {
                    "suggested": item["suggested"],
                    "objects": item["objects"],
                    "status": item["status"],
                }
            )
            self.tree.item(
                existing["tree_id"],
                values=(
                    existing["original"],
                    existing["suggested"],
                    existing["objects"],
                    existing["status"],
                ),
            )

    def _edit_suggested_name(self, _event):
        selected = self.tree.selection()
        if not selected:
            return

        row_id = selected[0]
        record = None
        for value in self.records.values():
            if value["tree_id"] == row_id:
                record = value
                break

        if record is None or not record.get("suggested"):
            return

        new_name = simpledialog.askstring(
            "Edit Suggested Name",
            f"Enter new filename for {record['original']} (without extension):",
            initialvalue=record["suggested"],
            parent=self.root,
        )
        if new_name is None:
            return

        sanitized = utils.sanitize_filename(new_name.strip())
        if not sanitized:
            messagebox.showerror("Invalid Name", "Filename cannot be empty after sanitizing.")
            return

        record["suggested"] = sanitized
        if record["status"] == "Renamed":
            record["status"] = "Ready"

        self.tree.item(
            row_id,
            values=(record["original"], record["suggested"], record["objects"], record["status"]),
        )

    def _rename_ready_files(self):
        if self.processing:
            return

        mappings = []
        for rec in self.records.values():
            if rec.get("status") != "Ready":
                continue
            if not rec.get("suggested"):
                continue
            mappings.append({"source": rec["source"], "new_name": rec["suggested"]})

        if not mappings:
            messagebox.showinfo("Nothing To Rename", "No files are marked as Ready.")
            return

        if not messagebox.askyesno("Confirm Rename", f"Rename {len(mappings)} file(s)?"):
            return

        successful = 0
        failed = 0
        for mapping in mappings:
            source = mapping["source"]
            record = self.records.get(source)
            if record is None:
                continue

            success, _ = self.file_organizer.rename_file(
                Path(source),
                mapping["new_name"],
                dry_run=False,
            )

            if success:
                record["status"] = "Renamed"
                successful += 1
            else:
                record["status"] = "Rename failed"
                failed += 1

            self.tree.item(
                record["tree_id"],
                values=(record["original"], record["suggested"], record["objects"], record["status"]),
            )

        self.status_var.set(f"Renamed: {successful} successful, {failed} failed")

    def _clear_all(self):
        if self.processing:
            return
        self.records.clear()
        for row in self.tree.get_children():
            self.tree.delete(row)
        self.status_var.set("Cleared")


def launch_gui():
    """Launch the desktop GUI."""
    app = ImageOrganizerGUI()
    app.run()
