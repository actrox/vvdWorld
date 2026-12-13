@echo off
setlocal
cd /d "%~dp0"
set "WDWORLD_LAUNCH_MODE=source"
if "%~1"=="" goto run
if /i "%~1"=="--package" set "WDWORLD_LAUNCH_MODE=package"
if /i "%~1"=="--check" set "WDWORLD_LAUNCH_MODE=check"
if /i "%~1"=="--help" set "WDWORLD_LAUNCH_MODE=help"
if "%WDWORLD_LAUNCH_MODE%"=="source" (
    echo Unknown option: %~1
    exit /b 2
)
:run
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-desktop.ps1" -Mode "%WDWORLD_LAUNCH_MODE%"
set "WDWORLD_EXIT_CODE=%ERRORLEVEL%"
if not "%WDWORLD_EXIT_CODE%"=="0" if "%~1"=="" pause
exit /b %WDWORLD_EXIT_CODE%
