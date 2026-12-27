@rem Starts `honsha-hub` in cmd on Windows; PowerShell takes honsha-hub.ps1, beside this file. cmd reads the caller's
@rem line before this file runs, and the last line below once more: an argument that holds a sign of cmd or a double
@rem quote has to be escaped by the caller.
@rem
@rem cmd looks for a program in the current folder, which may be a project's, before the PATH: the variable stops it.
@setlocal
@set "NoDefaultCurrentDirectoryInExePath=1"
@goto start

@rem Called by its name in quotes, the launcher would take the current folder for its own; in a subroutine, cmd gives
@rem the right one.
:plugin
@set "HONSHA_HUB_PLUGIN=%~dp0.."
@exit /b

@rem cmd expands the variable before the line clears it, so Node.js does not inherit it. The line runs last, so that the
@rem status is that of Node.js.
:start
@call :plugin
@set "HONSHA_HUB_PLUGIN=" & node "%HONSHA_HUB_PLUGIN%\base\start.mjs" %*
