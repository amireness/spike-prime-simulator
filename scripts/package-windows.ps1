$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$output = Join-Path $root 'RobotAcademy.local'
$package = Join-Path $output 'Robot Academy Offline'
$site = Join-Path $package 'site'
$zip = Join-Path $output 'Robot Academy Offline.zip'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'

Push-Location $root
try {
    npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Production build failed.' }
    New-Item -ItemType Directory -Force -Path $package | Out-Null
    $resolvedPackage = (Resolve-Path -LiteralPath $package).Path
    if (Test-Path -LiteralPath $site) {
        if ((Resolve-Path -LiteralPath $site).Path -ne (Join-Path $resolvedPackage 'site') -or
            (Get-Item -LiteralPath $site).Attributes -band [IO.FileAttributes]::ReparsePoint) {
            throw 'The package site directory must be inside the output folder.'
        }
        Remove-Item -LiteralPath $site -Recurse -Force
    }
    Copy-Item -LiteralPath (Join-Path $root 'dist') -Destination $site -Recurse
    Copy-Item -LiteralPath (Join-Path $root 'windows/START-HERE.txt') -Destination $package -Force
    & $compiler /nologo /optimize+ /platform:anycpu "/out:$package\Robot Academy.exe" (Join-Path $root 'windows/RobotAcademy.cs')
    if ($LASTEXITCODE -ne 0) { throw 'Launcher compilation failed.' }
    Compress-Archive -LiteralPath $package -DestinationPath $zip -Force
    Write-Output $zip
} finally {
    Pop-Location
}
