# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Rules, commands, tests and architecture are shared with other agents and live in one file:

@AGENTS.md

## Only for Claude Code

- The three guides in `.claude/skills/` load by themselves when they fit: `build-install`, `game-test`, `new-car`. Read the one that fits before you build, start the game or add a car.
- Sessions often start in the game folder above this one. Change into `_DriftMod` first: tools, links and git expect it.
- Shell: Git Bash turns `/c/...` paths around only in arguments. Inside a script use `C:/...`. Start PowerShell files with `-NoProfile -ExecutionPolicy Bypass`.
- Never put `timeout` in front of `tools/go.js`. It kills the game half-way, and the game then stays without a window. Use `--limit <seconds>`.
- Computer use is the last way, only for what no tool can do, such as the options menu. Game menus miss short clicks: press, hold for a quarter of a second, let go.
- Split long work between subagents by files, and give two agents never the same file. Subagents do not start the game, install or commit.
- Check a helper's work yourself before you call it done. If you stop a run early, say which checks did not happen.
