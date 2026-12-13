param([ValidateSet('source', 'package', 'check', 'help')][string]$Mode = 'source')
$ErrorActionPreference = 'Stop'
$workspacePath = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $workspacePath
try {
    if ($Mode -eq 'help') {
        Write-Host 'start-desktop.cmd             Build and launch current source (Node.js 22.12+).'
        Write-Host 'start-desktop.cmd --package   Open the package matching package.json version.'
        Write-Host 'start-desktop.cmd --check     Check source prerequisites without installing or launching.'
        exit 0
    }
    # Resolve the package version rather than silently opening an old release.
    if ($Mode -eq 'package') {
        $packageVersion = (Get-Content -LiteralPath (Join-Path $workspacePath 'package.json') -Raw | ConvertFrom-Json).version
        if ($packageVersion -notmatch '^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$') { throw 'Invalid package version.' }
        $executablePath = Join-Path $workspacePath "release\v$packageVersion\WDWorld-Desktop-$packageVersion\WD World.exe"
        if (-not (Test-Path -LiteralPath $executablePath -PathType Leaf)) { throw 'Desktop package not found. Run npm.cmd run package, or start without --package.' }
        Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
        Start-Process -FilePath $executablePath -WorkingDirectory (Split-Path -Parent $executablePath)
        exit 0
    }
    if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) { throw 'Node.js 22.12+ is required. Install Node.js and reopen the terminal.' }
    if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw 'npm.cmd was not found. Check the Node.js installation and PATH.' }
    & node.exe -e "const [a,b]=process.versions.node.split('.').map(Number); if(a<22 || (a===22 && b<12)){console.error('Node.js 22.12+ is required.');process.exit(1)}"
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    $missingDependencies = @('node_modules\typescript\package.json', 'node_modules\vite\package.json', 'node_modules\electron\package.json') | Where-Object { -not (Test-Path -LiteralPath (Join-Path $workspacePath $_)) }
    if ($Mode -eq 'check') {
        if ($missingDependencies.Count -gt 0) { throw 'Dependencies are missing. Run npm.cmd ci or start without --check to install them.' }
        Write-Host 'Node.js, npm and source dependencies are available.'
        if (-not (Test-Path -LiteralPath (Join-Path $workspacePath 'node_modules\electron\dist\electron.exe'))) {
            Write-Host 'Electron binary is not installed. First source launch may download it and requires network access.'
        }
        exit 0
    }
    # npm ci uses the lockfile; never install or depend on test-results runtimes.
    if ($missingDependencies.Count -gt 0) {
        & npm.cmd ci
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }
    Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
    & npm.cmd run desktop
    exit $LASTEXITCODE
} catch {
    Write-Host ('Startup failed: ' + $_.Exception.Message) -ForegroundColor Red
    exit 1
}
