# Run manually when automated filesystem cleanup is unavailable.
[CmdletBinding(SupportsShouldProcess = $true)]
param([switch]$IncludeTestProfiles)
$ErrorActionPreference = 'Stop'
$workspacePath = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path
$temporaryRoot = (Resolve-Path -LiteralPath $env:TEMP).Path
$cleanupTargets = @()
foreach ($relativePath in @('test-results', 'coverage', 'node_modules\.vite')) {
    $candidatePath = Join-Path $workspacePath $relativePath
    if (Test-Path -LiteralPath $candidatePath) {
        $resolvedPath = (Resolve-Path -LiteralPath $candidatePath).Path
        if (-not $resolvedPath.StartsWith($workspacePath + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Target outside workspace.' }
        $cleanupTargets += $resolvedPath
    }
}
if ($IncludeTestProfiles) {
    Get-ChildItem -LiteralPath $temporaryRoot -Directory | Where-Object Name -Match '^wdworld-(auto|characters|lan|layout|studio|test|world)-[a-zA-Z0-9]{6}$' | ForEach-Object {
        $resolvedPath = (Resolve-Path -LiteralPath $_.FullName).Path
        if ((Split-Path -Parent $resolvedPath) -ne $temporaryRoot) { throw 'Invalid profile path.' }
        $cleanupTargets += $resolvedPath
    }
}
# Refuse active profiles and junctions; do not traverse other applications' data.
$runningProcesses = @(Get-CimInstance Win32_Process)
foreach ($targetPath in $cleanupTargets) {
    if (@($runningProcesses | Where-Object {
        ($_.ExecutablePath -and $_.ExecutablePath.StartsWith($targetPath + '\', [StringComparison]::OrdinalIgnoreCase)) -or
        ($_.CommandLine -and $_.CommandLine.Contains($targetPath))
    }).Count) { throw "Target is in use: $targetPath" }
    $targetItem = Get-Item -LiteralPath $targetPath -Force
    $children = @(Get-ChildItem -LiteralPath $targetPath -Recurse -Force)
    if (($targetItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -or @($children | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }).Count) { throw "Reparse point found: $targetPath" }
}
# Validate every target before deleting the first one. -WhatIf only lists actions.
foreach ($targetPath in $cleanupTargets) {
    if ($PSCmdlet.ShouldProcess($targetPath, 'Remove generated test artifacts')) {
        Remove-Item -LiteralPath $targetPath -Recurse -Force
        Write-Host "Removed: $targetPath"
    }
}
