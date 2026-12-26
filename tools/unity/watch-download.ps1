param([int]$IntervalSeconds = 3)

$installerPath = Join-Path $env:TEMP 'UnitySetup64-6000.7.1f1.exe'
$totalBytes = 3878950480
$initialFile = Get-Item -LiteralPath $installerPath -ErrorAction SilentlyContinue
$lastBytes = if ($initialFile) { $initialFile.Length } else { 0L }
$lastTime = Get-Date

while ($true) {
    $now = Get-Date
    $file = Get-Item -LiteralPath $installerPath -ErrorAction SilentlyContinue
    $bytes = if ($file) { $file.Length } else { 0L }
    $seconds = ($now - $lastTime).TotalSeconds
    $rate = if ($seconds -gt 0) { [Math]::Max([double]0, [double](($bytes - $lastBytes) / $seconds)) } else { 0 }
    $percent = [Math]::Min([double]100, [double](100.0 * $bytes / $totalBytes))
    $eta = if ($rate -gt 0 -and $lastBytes -gt 0) {
        [TimeSpan]::FromSeconds([Math]::Min([double]8640000, [Math]::Max([double]0, [double](($totalBytes - $bytes) / $rate)))).ToString('c')
    } else { 'Calculating or paused' }
    Write-Host ("{0:0.00}%  {1:0.0} / {2:0.0} MB  {3:0.0} KB/s  ETA {4}" -f $percent, ($bytes / 1MB), ($totalBytes / 1MB), ($rate / 1KB), $eta)
    if ($bytes -ge $totalBytes) { break }
    $lastBytes = $bytes
    $lastTime = $now
    Start-Sleep -Seconds ([Math]::Max(1, $IntervalSeconds))
}
