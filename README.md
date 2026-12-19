# NEXORA Gaming Browser 1.0

NEXORA is a Windows x64 desktop browser based on the provided NEXORA browser source, rebranded and adapted as NEXORA. The application uses C# Windows Forms and Microsoft Edge WebView2 (Chromium).

## Included features

- Animated launch greeting with time-aware message; click or press a key to skip.
- Seven landscape themes, custom wallpaper, matching color palettes and per-mode styling.
- Normal and Game modes (`Ctrl+Shift+G`).
- Flexible tabs, drag-and-drop ordering, restore closed tab, tab context actions and session restore.
- Pinned sidebar websites with drag sorting.
- Built-in ad/tracker shield based on bundled EasyList and RU AdList rules, with site exceptions.
- Downloads manager with progress, pause/resume/cancel and reveal-in-folder.
- Bookmarks, history, search engine selection, private tabs and keyboard shortcuts.
- Widgets: clocks, focus timer, calendar and notes.
- Performance settings, lightweight UI and background tab suspension.
- Customizable colors, contours, tab/button shapes, fonts, layout and animation.

## Build on Windows 10/11 x64

Requirements: .NET 10 SDK (10.0.405 or newer patch) and Microsoft Edge WebView2 Runtime.

Run `build-windows.bat` or use PowerShell:

```powershell
dotnet restore NEXORA.csproj -r win-x64 --locked-mode
dotnet publish NEXORA.csproj -c Release -r win-x64 --self-contained true --no-restore -o .\out
```

The executable is `out\NEXORA.exe`. This source archive does not include a compiled Windows executable.

## Upgrade note

This build changes the underlying browser engine from the previous Electron prototype to the Klever-based WebView2 architecture. The old Electron profile is not imported automatically; existing bookmarks, history and site logins from the earlier NEXORA prototype may need to be recreated.

## Data location

User profile is stored in `%LOCALAPPDATA%\NEXORA\Profile`. Site data, settings, bookmarks, history and downloads metadata remain local to this Windows account.

## Source and notices

This project is an adaptation of the user-provided NEXORA source archive. Original third-party component notices, filter-list attributions, WebView2/.NET notices and the Manrope font license are retained in `THIRD_PARTY.md`, `filters/NOTICE.md`, `licenses/` and `ui/OFL.txt`. The original source did not specify a license for its own application code; do not redistribute this adapted source publicly without obtaining permission from its author.
