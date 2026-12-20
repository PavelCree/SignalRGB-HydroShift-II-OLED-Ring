# Read-only PnP inventory. No device handles, serial numbers or USB transfers.
$ErrorActionPreference = 'Stop'
$found = Get-PnpDevice -PresentOnly | Where-Object {
    $_.InstanceId -match '^USB\\VID_0416&PID_8051(&|\\)'
}
if (-not $found) {
    Write-Output '0416:8051 absent. Do not edit the plugin to target another device.'
    exit 1
}
foreach ($item in $found) {
    $driver = Get-PnpDeviceProperty -InstanceId $item.InstanceId -KeyName DEVPKEY_Device_Service
    [pscustomobject]@{
        RingID = '0416:8051'
        Name = $item.FriendlyName
        Status = $item.Status
        Service = $driver.Data
    } | Format-List
}
Write-Output 'Presence alone does not establish shared access. Leave the existing driver installed.'
