# Smart Image File Organizer

AI-powered image renaming and organization using YOLOv8 object detection.

## Current Status

- Version: `0.1.0`
- CLI commands implemented: `organize`, `analyze`, `gui`, `version`
- Desktop GUI implemented with optional drag-and-drop
- Safe renaming with conflict handling and `.bak` backups
- Core modules are in place and functional
- Backend unit tests are now in place for filename generation behavior

## Versioning

The project version is defined in `backend/src/__init__.py` as `__version__`.
The CLI reads that same value, so `python backend/main.py version` always prints the release version from one place.

When you release a new version, update `backend/src/__init__.py` first and then mirror the same version number in this README.

## What It Does

The app scans images, detects objects, infers simple scene context, and generates descriptive filenames.

Examples:
- `IMG_1234.jpg` -> `dog_in_park.jpg`
- `DSC00567.JPG` -> `person_in_indoors.jpg`

Supported formats:
- `.jpg`, `.jpeg`, `.png`, `.tiff`, `.tif`, `.bmp`, `.gif`, `.webp`

## Project Structure

```text
.
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   ├── src/
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── file_organizer.py
│   │   ├── filename_generator.py
│   │   ├── gui_app.py
│   │   ├── image_loader.py
│   │   ├── object_detector.py
│   │   └── utils.py
│   └── tests/
└── frontend/
```

## Setup

### 1. Clone

```bash
git clone <your-repo-url>
cd Smart-Image-File-Organizer
```

### 2. Use a supported Python version

This project's pinned ML dependencies are tested with Python 3.11.
Python 3.13+ is not currently supported by the pinned versions in `backend/requirements.txt`.

Check your version:

```bash
python3 --version
```

If needed, install Python 3.11 and use it for this project.

### 3. Create and activate a virtual environment

```bash
python3.11 -m venv .venv
source .venv/bin/activate
```

If your system already maps `python3` to 3.11, you can use:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 4. Install dependencies

```bash
python -m pip install --upgrade pip
python -m pip install -r backend/requirements.txt
```

### 5. Model weights

Default model in config is `yolov8l`.

- If `yolov8l.pt` is already in the project root, it will be used.
- If not present, Ultralytics may download it automatically on first run.

### 6. Verify install

```bash
python backend/main.py version
```

If you get dependency resolution errors, confirm both of these:

1. Your venv is active (`which python` should point to this project's `.venv`).
2. Your Python version is 3.11.

## Usage

### Run backend API (web/mobile)

```bash
python backend/app.py
```

API docs and deployment notes are in `backend/README.md`.

### Run iOS app (Expo)

```bash
cd mobile/AutoIndexIOS
export EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:10034
npm run ios
```

See `mobile/AutoIndexIOS/README.md` for device testing details.

### Show version

```bash
python backend/main.py version
```

### Analyze one image

```bash
python backend/main.py analyze /path/to/image.jpg
```

### Organize a folder (safe preview)

```bash
python backend/main.py organize /path/to/images --dry-run
```

### Organize and rename without prompts

```bash
python backend/main.py organize /path/to/images --approve-all
```

### Launch desktop GUI

```bash
python backend/main.py gui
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

Main settings are in `backend/src/config.py`:

- `AI_MODEL_NAME`
- `MODEL_CONFIDENCE_THRESHOLD`
- `DEFAULT_TEMPLATE`
- `ENABLE_BACKUP`
- `SUPPORTED_FORMATS`

## Known Limitations

- Performance depends on hardware and model size.
- Scene classification uses simple heuristic rules.

## Tests

Run backend unit tests:

```bash
python -m pytest backend/tests -q
```

Current tests cover filename generation behavior, including confidence-based primary label selection, scene-aware location naming, and duplicate label handling.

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

Business/contact and release docs:
- Support: `SUPPORT.md`
- Privacy policy: `PRIVACY_POLICY.md`
- App Store metadata draft: `APP_STORE_CONNECT.md`

Primary contact email:
- contact@simplytechsolutions.dev

## Contributing

Contributions are welcome via issues and pull requests.
