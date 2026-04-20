# Smart Image File Organizer

AI-powered image renaming and organization using YOLOv8 object detection.

## Current Status

- Version: `0.1.0`
- CLI commands implemented: `organize`, `analyze`, `gui`, `version`
- Desktop GUI implemented with optional drag-and-drop
- Safe renaming with conflict handling and `.bak` backups
- Core modules are in place and functional
- Test suite is not yet implemented

## What It Does

The app scans images, detects objects, infers simple scene context, and generates descriptive filenames.

Examples:
- `IMG_1234.jpg` -> `dog_in_park.jpg`
- `DSC00567.JPG` -> `person_in_indoor.jpg`

Supported formats:
- `.jpg`, `.jpeg`, `.png`, `.tiff`, `.tif`, `.bmp`, `.gif`, `.webp`

## Project Structure

```text
.
├── main.py
├── requirements.txt
├── src/
│   ├── __init__.py
│   ├── config.py
│   ├── file_organizer.py
│   ├── filename_generator.py
│   ├── gui_app.py
│   ├── image_loader.py
│   ├── object_detector.py
│   └── utils.py
└── tests/
```

## Setup

### 1. Clone

```bash
git clone <your-repo-url>
cd Smart-Image-File-Organizer
```

### 2. Set up a Python virtual environment

Create and activate a virtual environment using your preferred tooling.

### 3. Install dependencies

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

### 4. Model weights

Default model in config is `yolov8l`.

- If `yolov8l.pt` is already in the project root, it will be used.
- If not present, Ultralytics may download it automatically on first run.

## Usage

### Show version

```bash
python main.py version
```

### Analyze one image

```bash
python main.py analyze /path/to/image.jpg
```

### Organize a folder (safe preview)

```bash
python main.py organize /path/to/images --dry-run
```

### Organize and rename without prompts

```bash
python main.py organize /path/to/images --approve-all
```

### Launch desktop GUI

```bash
python main.py gui
```

GUI notes:
- Drag-and-drop support requires `tkinterdnd2`.
- Without drag-and-drop, use `Add Files` and `Add Folder` buttons.
- Double-click a suggested name in the table to edit before renaming.

## Safety and File Handling

- The app validates images before processing.
- Renaming handles filename collisions by appending counters.
- Backup files are created by default using `.bak` extension.
- Use `--dry-run` before bulk renaming.

## Configuration

Main settings are in `src/config.py`:

- `AI_MODEL_NAME`
- `MODEL_CONFIDENCE_THRESHOLD`
- `DEFAULT_TEMPLATE`
- `ENABLE_BACKUP`
- `SUPPORTED_FORMATS`

## Known Limitations

- Performance depends on hardware and model size.
- No automated tests in `tests/` yet.
- Scene classification uses simple heuristic rules.

## Roadmap

- Add unit and integration tests
- Improve detection fallback behavior
- Add performance benchmarking
- Expand release packaging

## Support

For troubleshooting:
- Run in dry-run mode first.
- Check logs in `logs/organizer.log`.
- Confirm dependencies are installed in your active Python environment.

## Contributing

Contributions are welcome via issues and pull requests.
