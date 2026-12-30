@echo off
rem Removes the drift mod and restores the original archives. Options: see docs\install.md
setlocal
if exist "%~dp0build\node\node.exe" set "PATH=%~dp0build\node;%PATH%"
where node >nul 2>nul
if errorlevel 1 goto nonode
node --no-warnings --experimental-ffi "%~dp0tools\install.js" uninstall %*
set code=%errorlevel%
if not "%code%"=="0" goto end

rem Smoke, light and ReShade are not part of install.js. A double-click means the whole mod, options mean a test.
if not "%~1"=="" if /i not "%~1"=="--restore-saves" goto end
if not exist "%~dp0visuals\patch.js" goto end
node "%~dp0visuals\patch.js" off >nul
if errorlevel 1 set code=1
node "%~dp0tools\reshade.js" remove
if errorlevel 1 set code=1
if "%code%"=="0" echo The game is the original one again. To put the mod back: setup.cmd
if not "%code%"=="0" echo Smoke, light or ReShade could not be removed. Close the game and start uninstall.cmd again.

:end
if "%~1"=="" pause
exit /b %code%

:nonode
echo Node.js was not found. The uninstaller needs it.
if "%~1"=="" pause
exit /b 1
