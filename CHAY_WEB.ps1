param([int]$Port = 8766)
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$taskBundledPython = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
if (Test-Path -LiteralPath $taskBundledPython) {
    $taskPython = $taskBundledPython
} else {
    $taskPython = (Get-Command python -ErrorAction Stop).Source
}
Push-Location -LiteralPath $taskRoot
try {
    & $taskPython -m beijing_emit.server --port $Port
    if ($LASTEXITCODE -ne 0) { throw "Server exited with code $LASTEXITCODE." }
}
finally { Pop-Location }
