# VS Code, with an envFile for tasks

<!-- modjolt:generated start -->
<img src="images/modjolt-mark.png" alt="ModJolt" width="160">

**Official [ModJolt](https://github.com/modjolt/modjolt) mod.** ModJolt: you describe the feature you want in an app, Claude Code builds it, and ModJolt keeps it working when the app updates. Not endorsed by Microsoft or the VS Code project.

![VS Code with tasks.json open: a shell task serve has options envFile set to the workspace .env file, and the terminal below shows the task printed GREETING=hello world PORT=8080, values read from that file](images/task-env-file.png)

In [VS Code](https://github.com/microsoft/vscode) **1.151.0** a debug configuration can load its environment from a `.env` file, but a task in `tasks.json` cannot. One more task option does it:

```json
"options": { "envFile": "${workspaceFolder}/.env" }
```

[155 people asked for this](https://github.com/microsoft/vscode/issues/36769), in a request open since October 2017 (counted on 2026-12-20).

**Get it.** Code - OSS 1.151.0 with this mod, next to your VS Code (your settings and extensions are not touched). On Linux x64:

```bash
curl -fsSL https://github.com/modjolt/vscode-task-env-file/releases/download/v1/code-oss-task-env-file-linux-x64.tar.gz | tar xz && ./VSCode-linux-x64/code-oss
```

[All downloads](https://github.com/modjolt/vscode-task-env-file/releases/latest): Linux x64, macOS (Intel; on Apple silicon it runs through Rosetta 2) and Windows x64. It is Code - OSS, not Microsoft's build: no Microsoft branding, telemetry or extension marketplace.

**Asked for in** [vscode #36769](https://github.com/microsoft/vscode/issues/36769).

## Install

**Runs on macOS.** Its checks need a browser, so they do not run on a Mac: ModJolt adds the mod and marks it NOT CHECKED ON THIS MAC. Not tried on Linux yet.

**1.** Once, in Claude Code:

```text
/plugin install modjolt --marketplace modjolt/modjolt
```

**2.** Paste:

```text
Give me microsoft/vscode with this exact mod: https://github.com/modjolt/vscode-task-env-file/tree/bd38f5d1da150cc9c5aeeacc3d13314221d5bfd9/task-env-file and nothing else. Use ModJolt from its Claude Code plugin; if ModJolt is not installed, stop and ask me to run /plugin install modjolt --marketplace modjolt/modjolt first. Use a fresh copy of the VS Code version the mod names. VS Code needs Node.js 24.22.3 and pnpm (corepack enable) on PATH before the install. After the install and before the import, run pnpm run build-fast once in that copy: it builds plain VS Code with VS Code's own command, outside ModJolt's isolation, and without it the import fails, because a first build writes files the isolation refuses. Then set the build command with modjolt config build 'mkdir -p .build/bin && corepack enable --install-directory .build/bin pnpm && PATH="$PWD/.build/bin:$PATH" node build/next/build-fast.ts'. Ask me to approve in a terminal where node -v prints v24.22.3. If the approval says the build folder could not be brought up to date, run pnpm run build-fast once more, with that Node.js, before the import. Show me what the mod changes and stop for my own approval before any third-party code runs. Then open the working app.
```

Nothing from the mod runs until you approve it in your own terminal. The link is pinned to commit `bd38f5d1da150cc9c5aeeacc3d13314221d5bfd9`.

## What it does and does not do

**The option.** `options.envFile` in a task names a file of `KEY=value` lines, the format of a `.env` file: comments, an `export` prefix and quoted values are understood, with the parser VS Code already uses for `.env` files. Its variables are set for the task's program or shell. Variables such as `${workspaceFolder}` work in the path, and a relative path is taken from the task's working directory.

**`env` wins.** A variable that is both in the file and in the task's `options.env` gets the value from `env`.

**A missing file** is reported with a warning that names it, and the task still runs, without the file's variables.

**Limits.** The checks run shell tasks, on Linux and macOS. `${...}` references inside the file's values are not expanded. It is a change to the source, so it works in a VS Code you build yourself (Code - OSS), not in the one downloaded from Microsoft. Code - OSS does not come set up for Microsoft's extension marketplace.

**Without ModJolt.** It is an ordinary patch. With Node.js 24.22.3 and pnpm:

```bash
git clone --depth 1 -b 1.151.0 https://github.com/microsoft/vscode.git vscode-task-env-file-app
cd vscode-task-env-file-app
curl -fsSL https://raw.githubusercontent.com/modjolt/vscode-task-env-file/main/task-env-file/patch.diff | git apply
pnpm install --frozen-lockfile
pnpm run build-fast
./scripts/code.sh
```

**Until now** the ways shared in the request were to source the `.env` file in front of the task's command, or to start the shell with an rc file that loads it.

**Tests.** The checks start VS Code's own server, open a folder in Chrome and run its default build task with **Tasks: Run Build Task** from the Command Palette. The task writes `$GREETING,$PORT,$OVERRIDE` to a file, which the check reads. With `envFile` set to `${workspaceFolder}/.env`, a file with a comment, quotes and an `export` line, the task gets `hello world` and `8080` from it, and `OVERRIDE` from `env`. With a relative path, `config/dev.env`, it gets that file's values. With a file that does not exist, a warning names it and the task runs with `env` only. A guard checks that a task without `envFile` runs as before. VS Code's type check and its linter (oxlint) pass, and the thirteen other VS Code mods' checks still pass with this one.

**Create.** Ask Claude to extend this mod and keep these checks. That stays on your machine until you share it.

**Share.** A mod you publish is a community mod under your name. It is not an official ModJolt mod.

## Checks and the tested code

| | Application runtime | Check record |
|---|---|---|
| macOS | Native. Installed, built and the feature tried on a Mac, 2026-12-19, with ModJolt 0.4.0-rc.6. | Its checks need a browser and do not run on a Mac when you add the mod. They passed on the maintainers' Mac when the mod was saved, 2026-12-19. Code: VS Code 1.151.0, mod tree `bd38f5d1da150cc9c5aeeacc3d13314221d5bfd9`. Evidence: `task-env-file/images/task-env-file.png` in that tree. Checks: `file`, `relative`, `missing` and `stock`. |
| Linux | The app can run on Linux. | Not recorded. |

Checked with Node.js 24. Node.js 24.22.3 and pnpm. VS Code is large: about 5 GB on disk, and about 5 minutes to install and build on the Mac it was tested on. The download at the top needs neither Node.js nor ModJolt.

## Licence

Independent mod, not endorsed by Microsoft or the VS Code project; the code change follows VS Code's MIT licence ([UPSTREAM-LICENSE](task-env-file/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

Made with [ModJolt](https://github.com/modjolt/modjolt). Make the feature. Keep the change. Share the feature, not the fork.
<!-- modjolt:generated end -->
