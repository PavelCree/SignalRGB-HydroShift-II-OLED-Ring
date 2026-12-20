# Discovery only unless -TestCyan is specified. Never log device paths.
param([switch]$TestCyan)
$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:11021/?action='
$list = Invoke-RestMethod -Uri ($base + 'SyncControllerList') -Method Post -Body '' -ContentType 'text/plain' -TimeoutSec 5 -MaximumRedirection 0
$paths = @($list.PSObject.Properties.Name | Where-Object { $_ -match 'usb#vid_1cbe&pid_a068#' })
if ($paths.Count -ne 1) { throw "Expected one 1CBE:A068 controller. Found $($paths.Count)." }
Write-Output 'Found the HydroShift II OLED Curved controller through L-Connect.'
if (-not $TestCyan) { return }
$encoded = [Uri]::EscapeDataString([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($paths[0])))
$body = '{"IgnoreApply":false,"Mode":2,"Setting":{"Colors":[{"ColorContext":null,"A":255,"R":0,"G":255,"B":255,"ScA":1,"ScR":0,"ScG":1,"ScB":1}],"Brightness":100,"Speed":null,"IsReverseDirection":null}}'
try {
    $reply = Invoke-WebRequest -UseBasicParsing -Uri ($base + 'Device&devicePath=' + $encoded + '&type=SetLightingEffectSetting') -Method Post -Body $body -ContentType 'application/json' -MaximumRedirection 0 -TimeoutSec 5
} catch {
    throw 'Lighting request failed. Check L-Connect and the ring before retrying.'
}
Write-Output "Lighting HTTP $($reply.StatusCode). Check visually for cyan."
if ($reply.Content -match '^(true|false|[0-9]+)$') { Write-Output "Reply: $($reply.Content)" }
