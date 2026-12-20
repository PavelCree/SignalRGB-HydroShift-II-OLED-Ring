# Read-only L-Connect lighting diagnostic. No capture file or device paths in output.
param([ValidateRange(10,300)][int]$Seconds = 90)
$ErrorActionPreference = 'Stop'

function Get-RingSummary([string]$Line) {
    $parts = $Line -split "\t", 2
    if ($parts.Count -ne 2 -or $parts[0] -notmatch '[?&]type=SetLightingEffectSetting(&|$)') { return }
    if ($parts[0] -notmatch '[?&]devicePath=([^&]+)') { return }
    try {
        $path = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Uri]::UnescapeDataString($Matches[1])))
        if ($path -notmatch 'usb#vid_1cbe&pid_a068#') { return }
        $json = $parts[1].Trim()
        if ($json -match '^[a-fA-F0-9:]+$') {
            $hex = $json.Replace(':','')
            $bytes = for ($i=0; $i -lt $hex.Length; $i+=2) { [Convert]::ToByte($hex.Substring($i,2),16) }
            $json = [Text.Encoding]::UTF8.GetString([byte[]]$bytes)
        }
        $data = ConvertFrom-Json -InputObject $json
        $summary = [ordered]@{}
        if ($null -eq $data.Mode) { return }
        $summary.Mode = [int]$data.Mode
        $summary.Colors = @(
            foreach ($color in $data.Setting.Colors) {
                '#{0:X2}{1:X2}{2:X2}' -f [byte]$color.R,[byte]$color.G,[byte]$color.B
            }
        )
        foreach ($name in 'Brightness','Speed','IsReverseDirection') {
            $value = $data.Setting.$name
            if ($value -is [bool] -or $value -is [int] -or $value -is [long] -or $value -is [double]) {
                $summary[$name] = $value
            }
        }
        ConvertTo-Json -InputObject $summary -Depth 4 -Compress
    } catch { Write-Output 'Could not parse one lighting request.' }
}

$tool = Join-Path $env:ProgramFiles 'Wireshark\tshark.exe'
if (!(Test-Path -LiteralPath $tool)) { throw 'Wireshark TShark component not found in Program Files.' }
$loop = & $tool -D | Where-Object { $_ -match 'NPF_Loopback' } | Select-Object -First 1
if ($loop -notmatch '^(\d+)\.') { throw 'Npcap loopback adapter unavailable.' }
$adapter = $Matches[1]
Write-Output "Watching for $Seconds seconds. Pause SignalRGB ring output. Apply several ring effects in L-Connect."
& $tool -n -l -i $adapter -f 'tcp dst port 11021 and dst host 127.0.0.1' -a "duration:$Seconds" -d 'tcp.port==11021,http' -Y 'http.request && http.file_data' -T fields -e http.request.uri -e http.file_data -E occurrence=f |
    ForEach-Object { Get-RingSummary $_ }
if ($LASTEXITCODE -ne 0) { throw 'TShark stopped with an error.' }
