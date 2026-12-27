# Developing Portalphiliac (Exiled Exchange 2)

Run the overlay in two terminals. Start [the Vue renderer](renderer/package.json) first, then [the Electron app](main/package.json) that handles shortcuts and displays the overlay. Keep both terminals open while you work.

## Set up VS Code on Windows

1. Use [Node.js 24](https://nodejs.org/en/download) with npm to match [CI](.github/workflows/main.yml). Check with `node --version` and `npm.cmd --version`. The [main lockfile](main/package-lock.json) pins Electron 45.8.2.
2. In VS Code, choose **File → Open Workspace from File…** and open [`exiled-exchange-2.code-workspace`](exiled-exchange-2.code-workspace) from your clone.
3. In Explorer, right-click **renderer** and choose [Open in Integrated Terminal](https://code.visualstudio.com/docs/terminal/basics). Repeat for **main**. Each folder has its own `package.json` and lockfile.
4. On a fresh clone, run this in **each** terminal to install its locked dependencies.

   ```powershell
   npm.cmd ci
   ```

Repeat this step only when you need a clean install or a lockfile changes. Stop the affected process first because [`npm ci`](https://docs.npmjs.com/cli/v11/commands/npm-ci/) replaces that folder's `node_modules`.

**If PowerShell blocks `npm.ps1`**, use `npm.cmd` as shown throughout this guide. It runs the Windows command wrapper without changing your execution policy. In Command Prompt, macOS or Linux terminals, use `npm` in place of `npm.cmd`.

## Run the dev build

Quit any running copy of Exiled Exchange 2 from its system tray menu. The app allows only one instance.

### Terminal 1 — renderer

```powershell
npm.cmd run dev -- --strictPort
```

Wait for Vite to print `http://localhost:5173/`. [Electron loads that exact address](main/build/script.mjs). `--strictPort` prevents Vite from switching ports if 5173 is busy.

Vite [generates the indexes](renderer/src/assets/vite-plugin-make-indexes.ts) at startup, when you edit `.ndjson` data and during production builds. Skip the old `make-index-files` step.

### Terminal 2 — main

```powershell
npm.cmd run dev
```

The first launch may download Electron. Look for the Exiled Exchange 2 tray icon and a separate DevTools window. With Path of Exile 2 focused, press **Shift+Space** (the default shortcut) to open the overlay.

- **While editing**, Vite reloads the UI and esbuild restarts Electron when the main bundle changes. Restart the main command manually after editing the vision worker.
- **Settings changes are temporary.** The [config store](main/src/host-files/ConfigStore.ts) skips writes to `config.json` in dev mode.
- **To stop**, choose **Quit** from the tray menu and press **Ctrl+C** in both terminals.

### Troubleshooting

| Symptom | What to check |
| --- | --- |
| npm cannot find `package.json` or the `dev` script | Run `Get-Location` in PowerShell. Check that you are in `renderer` or `main`, then use `npm.cmd run` to list the scripts. |
| Port 5173 is busy | Stop the previous Vite process, then start the renderer again. |
| Connection refused on port 8584 | Start the main process and check its terminal for errors. [Vite](renderer/vite.config.mts) forwards requests to [Electron's local server](main/src/server.ts) at `127.0.0.1:8584`. |
| Electron exits immediately | Quit any installed or portable copy from the system tray, then restart `main`. |

## Test, lint and format

Run each command from the indicated folder. The format command rewrites files.

| Task | `renderer` | `main` |
| --- | --- | --- |
| Run tests once | `npm.cmd test -- --run` | `npm.cmd test` |
| Check types | `npm.cmd run check-types` | `npm.cmd run check-types` |
| Lint | `npm.cmd run lint` | `npm.cmd run lint` |
| Format | `npm.cmd run format` | `npm.cmd run format` |

If the full campaign log test fails on Windows, check the line endings in [`FullCampaign.txt`](renderer/specs/web/FullCampaign.txt). The test splits lines on LF. If VS Code shows **CRLF** in the status bar, select it, choose **LF**, save that file and rerun the renderer tests.

## Build a local Windows package

After setup, stop both dev processes. Right-click **root** in VS Code and select **Open in Integrated Terminal**. Run these commands in order.

```powershell
npm.cmd --prefix renderer run build
npm.cmd --prefix main run build
npm.cmd --prefix main run package -- --win --x64 --publish never
```

The [packager](main/electron-builder.yml) writes the x64 installer and portable executable to `main/dist/` without publishing them. On macOS or Linux, use `npm` and omit `--win --x64` to package for the host platform.

**For testing the fork**, prefer the [portable build](main/src/AppUpdater.ts). It skips automatic update downloads. The installed app still checks the upstream repository from [`main/package.json`](main/package.json).

Review the older [`testUpdate.sh`](testUpdate.sh) helper before using it. It requires Bash, deletes both output directories and runs `npm install` before building.

## Preparing a release

Local development and packaging require no version bump, tag or release.

1. For a release, update the app version in `main/package.json`, `README.md`, `.github/ISSUE_TEMPLATE/bug-report.yml` and `docs/.vitepress/config.js`. Refresh the lockfile from the root with `npm.cmd --prefix main install --package-lock-only`.
2. Run `python versionCheck.py` from the root to check all five files, including `main/package-lock.json`. Test and build before committing the version changes.
3. Check the repository and publishing settings before distributing a fork build. The [build workflow](.github/workflows/main.yml) runs on eligible pushes to `master` and ignores tag pushes.
4. For a manual release, push the tested commit to your fork, tag it `vX.Y.Z` and push the tag to `origin`. Draft the release on your fork and attach the verified packages before publishing.
