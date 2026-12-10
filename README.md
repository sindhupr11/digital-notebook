# Digital Notebook

A desktop app for creating and managing digital notebooks with rich text editing. Built with Electron. All data is stored locally; no internet connection required.

## Getting Started

Requires [Node.js](https://nodejs.org/) (v14 or higher).

```bash
npm install
npm start
```

## Building

```bash
npm run build         # current platform defaults
npm run build:mac     # macOS
npm run build:win     # Windows
npm run build:linux   # Linux
```

Output is written to the `dist` folder.

## Data Storage

Each notebook is saved in its own folder, stored locally at:

- **macOS**: `~/Library/Application Support/Digital Notebook/notebooks-data/`
- **Windows**: `%APPDATA%/Digital Notebook/notebooks-data/`
- **Linux**: `~/.config/Digital Notebook/notebooks-data/`

To back up or move your notebooks, copy that folder.

## Project Structure

```
├── main.js       # Electron main process
├── preload.js    # IPC bridge
├── index.html    # UI
├── styles.css    # Styling
├── app.js        # Application logic
└── package.json  # Dependencies and build config
```
