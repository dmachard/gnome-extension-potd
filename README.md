# Picture of the Day (Potd) - GNOME Extension

A GNOME Shell extension that automatically updates your wallpaper with daily images from Bing, Wikimedia Commons, or Windows Spotlight, featuring a minimalist credits overlay.

<img src="potd-overview.png" alt="Picture of the day"/>

## Features

- **Automatic Rotation**: Switches between enabled image sources throughout the day (configurable changes per day).
  - Images provided by [Bing](https://www.bing.com), [Wikimedia Commons](https://commons.wikimedia.org/), or Windows Spotlight (4K).
  - Falls back to the remaining enabled sources if a provider is unavailable.
- **Description Overlay**: Displays a minimalist info box on desktop with the image title, description, and copyright credits.
- **Downloads & Metadata**: Configurable download folder with sidecar `.json` metadata saved alongside wallpapers.

## Requirements

- GNOME Shell `48`, `49`, `50`, or `51`

## Installation

### From GitHub Release (Recommended)

1. Download the latest `potd@dmachard.dev.shell-extension.zip` from [Releases](https://github.com/dmachard/gnome-shell-extension-potd/releases/latest) and install it:
   ```bash
   curl -fLO https://github.com/dmachard/gnome-shell-extension-potd/releases/latest/download/potd@dmachard.dev.shell-extension.zip
   gnome-extensions install --force potd@dmachard.dev.shell-extension.zip
   ```

2. Log out and log back in on Wayland (or press `Alt+F2`, type `r`, and hit Enter on X11), then enable the extension:
   ```bash
   gnome-extensions enable potd@dmachard.dev
   ```

### From Source

1. Clone this repository and run the installer:
   ```bash
   git clone https://github.com/dmachard/gnome-shell-extension-potd.git
   cd gnome-shell-extension-potd
   ./scripts/install.sh
   ```

2. Log out and log back in on Wayland (or restart GNOME Shell on X11), then enable the extension:
   ```bash
   gnome-extensions enable potd@dmachard.dev
   ```

## Development

### Local Testing

Run an isolated nested GNOME Shell session without touching your host configuration:
```bash
./scripts/test.sh
```

### Build Package

Build `~/potd@dmachard.dev.shell-extension.zip` locally (or pass a custom output path):
```bash
./scripts/build.sh
```

Releases are built and published automatically via GitHub Actions whenever a version tag (e.g. `0.5.0`) is pushed.
