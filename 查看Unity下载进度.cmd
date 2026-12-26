@echo off
title Unity Download Progress
powershell.exe -NoLogo -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0tools\unity\watch-download.ps1"
if errorlevel 1 (
    echo.
    echo Unable to display progress. See the error above.
    pause
)
