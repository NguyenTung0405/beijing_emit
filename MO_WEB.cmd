@echo off
setlocal
title E-MIT Beijing v0.1.3-GVHD
set "EMIT_PYTHON=python"
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe" set "EMIT_PYTHON=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
"%EMIT_PYTHON%" "%~dp0launch.py" %*
if errorlevel 1 pause
