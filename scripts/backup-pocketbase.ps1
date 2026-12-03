<#
.SYNOPSIS
  Backs up a PocketBase data folder (pb_data) into a dated zip.

.DESCRIPTION
  Copies everything in pb_data (data.db, auxiliary.db, uploaded files and
  the notes migrations leave there) into
  <Dest>\pb_data-<yyyyMMdd-HHmmss>.zip and keeps the newest -Keep zips.

  Stop PocketBase first (Ctrl+C in its window). SQLite keeps recent writes
  in side files while it runs, so a copy taken from a running server can
  miss them or be torn. The script checks for a running pocketbase.exe
  that uses this folder and stops with a message if it finds one; -Force
  copies anyway (only for a server you know is idle).

  Run it before restarting PocketBase with new migrations, so a migration
  that goes wrong can be undone by putting the folder back:
    1. stop PocketBase
    2. rename the current pb_data to pb_data-broken
    3. expand the zip into the PocketBase folder (it holds pb_data\...)
    4. start PocketBase with the same serve command as before

  Nothing is deleted except backup zips older than the newest -Keep.

.PARAMETER PbDir
  The folder that holds pb_data (the PocketBase folder), or pb_data itself.
  Default: C:\dev\pocketbase\chief7171

.PARAMETER Dest
  Where the zips go. Default: <PbDir>\backups

.PARAMETER Keep
  How many zips to keep. Default: 10

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\backup-pocketbase.ps1
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\backup-pocketbase.ps1 -PbDir C:\dev\pocketbase\chief7171 -Dest D:\backups\chief -Keep 30
#>
[CmdletBinding()]
param(
	[string]$PbDir = 'C:\dev\pocketbase\chief7171',
	[string]$Dest = '',
	[int]$Keep = 10,
	[switch]$Force
)

$ErrorActionPreference = 'Stop'

$PbDir = (Resolve-Path -LiteralPath $PbDir).Path.TrimEnd('\')
if ((Split-Path -Leaf $PbDir) -ieq 'pb_data') {
	$data = $PbDir
	$PbDir = Split-Path -Parent $PbDir
} else {
	$data = Join-Path $PbDir 'pb_data'
}
if (-not (Test-Path -LiteralPath (Join-Path $data 'data.db'))) {
	throw "No PocketBase data found: $data\data.db does not exist."
}
if (-not $Dest) { $Dest = Join-Path $PbDir 'backups' }

# A running pocketbase.exe that uses this folder: its own copy next to the
# data, or any copy started with --dir pointing here.
$running = @(Get-CimInstance Win32_Process -Filter "Name = 'pocketbase.exe'" -ErrorAction SilentlyContinue | Where-Object {
	$exe = [string]$_.ExecutablePath
	$cmd = [string]$_.CommandLine
	($exe -and ($exe -like "$PbDir\*") -and ($cmd -notmatch '--dir')) -or ($cmd -like "*$data*")
})
if ($running.Count -gt 0 -and -not $Force) {
	$ids = ($running | ForEach-Object { $_.ProcessId }) -join ', '
	Write-Host "PocketBase is running on this data (process $ids)." -ForegroundColor Yellow
	Write-Host 'Stop it first (Ctrl+C in its window), run this again, then start it again.'
	Write-Host 'Use -Force only if you are sure nothing is writing to it.'
	exit 2
}

New-Item -ItemType Directory -Force -Path $Dest | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$zip = Join-Path $Dest "pb_data-$stamp.zip"

# Copy first, then zip the copy: Compress-Archive will not read a file
# another process has open, and the copy is what gets checked.
$stage = Join-Path ([IO.Path]::GetTempPath()) "pb_backup_$stamp"
$stageData = Join-Path $stage 'pb_data'
New-Item -ItemType Directory -Force -Path $stageData | Out-Null
try {
	Copy-Item -Path (Join-Path $data '*') -Destination $stageData -Recurse -Force
	Compress-Archive -Path $stageData -DestinationPath $zip -CompressionLevel Optimal
} finally {
	Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
}

$size = '{0:N1} MB' -f ((Get-Item -LiteralPath $zip).Length / 1MB)
Write-Host "Backed up $data" -ForegroundColor Green
Write-Host "  -> $zip ($size)"

$old = @(Get-ChildItem -LiteralPath $Dest -Filter 'pb_data-*.zip' | Sort-Object Name -Descending | Select-Object -Skip ([Math]::Max($Keep, 1)))
foreach ($f in $old) {
	Remove-Item -LiteralPath $f.FullName -Force
	Write-Host "  removed old backup $($f.Name)"
}
