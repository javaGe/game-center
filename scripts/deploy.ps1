[CmdletBinding()]
param(
  [string]$HostAlias = "oci-phx-arm",
  [string]$RemoteDir = "/opt/game-center",
  [string]$SiteUrl = "https://game.xiaogedev.com",
  [switch]$DryRun,
  [switch]$Force,
  [switch]$SkipVerify
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

$excludedDirs = @(
  ".git",
  ".github",
  ".vscode",
  ".idea",
  "scripts",
  "docs",
  "node_modules"
)

$excludedFilePatterns = @(
  ".gitignore",
  ".gitattributes",
  ".DS_Store",
  "Thumbs.db",
  "desktop.ini",
  "*.md",
  "*.ps1",
  "*.bat",
  "*.cmd",
  "*.sh",
  "*.log",
  "*.tmp",
  "*.bak"
)

function Test-IsDeployableRelativePath {
  param([string]$RelativePath)

  $segments = $RelativePath -split "/"
  if ($segments.Count -gt 1) {
    for ($index = 0; $index -lt $segments.Count - 1; $index++) {
      if ($excludedDirs -contains $segments[$index]) {
        return $false
      }
    }
  }

  $fileName = $segments[$segments.Count - 1]
  foreach ($pattern in $excludedFilePatterns) {
    if ($fileName -like $pattern) {
      return $false
    }
  }

  return $true
}

function Get-LocalDeployManifest {
  param([string]$RootPath)

  $manifest = @{}
  $allFiles = Get-ChildItem -LiteralPath $RootPath -Recurse -File
  foreach ($item in $allFiles) {
    $relative = $item.FullName.Substring($RootPath.Length + 1) -replace "\\", "/"
    if (-not (Test-IsDeployableRelativePath -RelativePath $relative)) {
      continue
    }
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $item.FullName).Hash.ToLowerInvariant()
    $manifest[$relative] = $hash
  }
  return $manifest
}

function Get-RemoteManifest {
  param(
    [string]$TargetHost,
    [string]$TargetDir
  )

  $remoteCmd = "if [ -d '$TargetDir' ]; then cd '$TargetDir' && find . -type f -printf '%P\n' | sort | while IFS= read -r rel; do [ -n `"`$rel`" ] && sha256sum `"`$rel`"; done; fi"
  $prevPreference = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  $output = & ssh -o BatchMode=yes -o ConnectTimeout=10 $TargetHost $remoteCmd 2>&1
  $exitCode = $LASTEXITCODE
  $ErrorActionPreference = $prevPreference
  if ($exitCode -ne 0) {
    throw "Failed to inspect remote directory ${TargetHost}:${TargetDir}`n$($output -join "`n")"
  }

  $manifest = @{}
  foreach ($line in $output) {
    $trimmed = ([string]$line).Trim()
    if (-not $trimmed) { continue }
    if ($trimmed -match "^([0-9a-fA-F]{64})\s+\*?(.+)$") {
      $hash = $Matches[1].ToLowerInvariant()
      $rel = $Matches[2] -replace "^\./", ""
      $manifest[$rel] = $hash
    }
  }
  return $manifest
}

function Compare-Manifests {
  param(
    [hashtable]$Local,
    [hashtable]$Remote
  )

  $added = New-Object System.Collections.Generic.List[string]
  $modified = New-Object System.Collections.Generic.List[string]
  $deleted = New-Object System.Collections.Generic.List[string]

  foreach ($key in ($Local.Keys | Sort-Object)) {
    if (-not $Remote.ContainsKey($key)) {
      $added.Add($key)
    } elseif ($Remote[$key] -ne $Local[$key]) {
      $modified.Add($key)
    }
  }

  foreach ($key in ($Remote.Keys | Sort-Object)) {
    if (-not $Local.ContainsKey($key)) {
      $deleted.Add($key)
    }
  }

  return [PSCustomObject]@{
    Added    = $added
    Modified = $modified
    Deleted  = $deleted
    HasDiff  = ($added.Count -gt 0 -or $modified.Count -gt 0 -or $deleted.Count -gt 0)
  }
}

Write-Host "=== Game Center Deploy ===" -ForegroundColor Cyan
Write-Host "Local : $repoRoot"
Write-Host "Target: ${HostAlias}:${RemoteDir}"
if ($DryRun) {
  Write-Host "Mode  : DRY RUN (no remote files will be changed)" -ForegroundColor Yellow
}

$localManifest = Get-LocalDeployManifest -RootPath $repoRoot
if ($localManifest.Count -eq 0) {
  throw "No deployable files found in $repoRoot"
}

$remoteManifest = Get-RemoteManifest -TargetHost $HostAlias -TargetDir $RemoteDir
$diff = Compare-Manifests -Local $localManifest -Remote $remoteManifest

Write-Host ""
Write-Host ("Local files: {0} | Remote files: {1}" -f $localManifest.Count, $remoteManifest.Count)
Write-Host ("Diff summary: +{0} added, ~{1} modified, -{2} deleted" -f $diff.Added.Count, $diff.Modified.Count, $diff.Deleted.Count)

foreach ($path in $diff.Added) {
  Write-Host "  [ADD] $path" -ForegroundColor Green
}
foreach ($path in $diff.Modified) {
  Write-Host "  [MOD] $path" -ForegroundColor Yellow
}
foreach ($path in $diff.Deleted) {
  Write-Host "  [DEL] $path" -ForegroundColor Red
}

if (-not $diff.HasDiff -and -not $Force) {
  Write-Host ""
  Write-Host "Remote is already identical to local deployable files." -ForegroundColor Green
  exit 0
}

if ($DryRun) {
  Write-Host ""
  Write-Host "Dry run complete. Run without -DryRun to sync to ${HostAlias}:${RemoteDir}." -ForegroundColor Cyan
  exit 0
}

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$tempTar = Join-Path $env:TEMP "game-center-$timestamp.tar.gz"
$tempList = Join-Path $env:TEMP "game-center-$timestamp.files.txt"
$remoteTar = "/tmp/game-center-$timestamp.tar.gz"

try {
  $sortedFiles = $localManifest.Keys | Sort-Object
  $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText($tempList, ($sortedFiles -join "`n") + "`n", $utf8NoBom)

  Write-Host ""
  Write-Host "Packing $($sortedFiles.Count) files into archive..."
  & tar.exe -C $repoRoot -czf $tempTar -T $tempList
  if ($LASTEXITCODE -ne 0) {
    throw "tar.exe failed with exit code $LASTEXITCODE"
  }

  $tarSizeKb = [Math]::Round((Get-Item -LiteralPath $tempTar).Length / 1KB, 1)
  Write-Host "Uploading archive ($tarSizeKb KB) to ${HostAlias}:${remoteTar}..."
  & scp -o BatchMode=yes -o ConnectTimeout=10 $tempTar "${HostAlias}:${remoteTar}"
  if ($LASTEXITCODE -ne 0) {
    throw "scp failed with exit code $LASTEXITCODE"
  }

  Write-Host "Syncing staging directory into ${RemoteDir}..."
  $remoteSyncScript = @"
set -euo pipefail
STAGE_DIR=`$(mktemp -d /tmp/game-center-stage.XXXXXX)
cleanup() {
  rm -rf "`$STAGE_DIR" '$remoteTar'
}
trap cleanup EXIT

tar -xzf '$remoteTar' -C "`$STAGE_DIR"
chmod -R u=rwX,go=rX "`$STAGE_DIR"
mkdir -p '$RemoteDir'
rsync -a --delete "`$STAGE_DIR/" '$RemoteDir/'
HTTP_STATUS=`$(curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/)
echo "LOCAL_NGINX_HTTP=`$HTTP_STATUS"
if [ "`$HTTP_STATUS" != "200" ]; then
  exit 1
fi
"@ -replace "`r`n", "`n"

  $scriptBase64 = [Convert]::ToBase64String($utf8NoBom.GetBytes($remoteSyncScript + "`n"))
  $prevPreference = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  $syncOutput = & ssh -o BatchMode=yes -o ConnectTimeout=10 $HostAlias "printf '%s' '$scriptBase64' | base64 -d | bash -s" 2>&1
  $syncExitCode = $LASTEXITCODE
  $ErrorActionPreference = $prevPreference
  if ($syncExitCode -ne 0) {
    throw "Remote sync failed:`n$($syncOutput -join "`n")"
  }
  foreach ($line in $syncOutput) {
    Write-Host "  $([string]$line)"
  }

  if (-not $SkipVerify) {
    Write-Host "Verifying SHA256 parity with remote..."
    $verifiedRemote = Get-RemoteManifest -TargetHost $HostAlias -TargetDir $RemoteDir
    $postDiff = Compare-Manifests -Local $localManifest -Remote $verifiedRemote
    if ($postDiff.HasDiff) {
      throw "Post-deploy SHA256 mismatch detected! (+$($postDiff.Added.Count) ~$($postDiff.Modified.Count) -$($postDiff.Deleted.Count))"
    }
    Write-Host ("SHA256 verified: {0}/{0} files match." -f $localManifest.Count) -ForegroundColor Green

    if ($SiteUrl) {
      try {
        $resp = Invoke-WebRequest -Uri $SiteUrl -Method Head -TimeoutSec 10 -UseBasicParsing
        Write-Host ("Public check: {0} -> HTTP {1}" -f $SiteUrl, $resp.StatusCode) -ForegroundColor Green
      } catch {
        Write-Host ("Public check warning ({0}): {1}" -f $SiteUrl, $_.Exception.Message) -ForegroundColor Yellow
      }
    }
  }

  Write-Host ""
  Write-Host "Deploy completed successfully." -ForegroundColor Green
} finally {
  if (Test-Path -LiteralPath $tempTar) {
    Remove-Item -LiteralPath $tempTar -Force -ErrorAction SilentlyContinue
  }
  if (Test-Path -LiteralPath $tempList) {
    Remove-Item -LiteralPath $tempList -Force -ErrorAction SilentlyContinue
  }
}
