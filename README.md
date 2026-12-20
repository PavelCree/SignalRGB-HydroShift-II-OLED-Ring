# HydroShift II OLED Curved 360 ring for SignalRGB

Experimental Windows plugin. Version 2 uses the local L-Connect 3 service. Keep L-Connect running for the OLED, pump and fans. SignalRGB does not open USB. Whole-ring sync has worked on a Windows system. The optional 35-color mode is an experiment.

## Install or update

1. Start L-Connect 3. Make sure the screen updates and pump readings are live. Turn off lighting sync for the ring if it would override a static color.
2. In SignalRGB → Settings → Add-ons, add or update `https://github.com/PavelCree/SignalRGB-HydroShift-II-OLED-Ring`. Enable the add-on. Remove any older manual copy of HydroShiftRing.js from Documents/WhirlwindFX/Plugins to avoid duplicate plugins. Restart SignalRGB.
3. Alternatively, with the add-on disabled and SignalRGB closed, put only HydroShiftRing.js from this repo in Documents/WhirlwindFX/Plugins. Start SignalRGB.
4. Look for **HydroShift II OLED Curved - L-Connect Ring** in Devices. Its console should say **L-Connect Ring 2.1.0**. If you see RawUSB or Test teal once, the old plugin is still loaded.

## First test

Choose **Test cyan once** under Ring output. This sends one static cyan setting at 100% brightness. Confirm the ring changes, the OLED still updates and pump readings remain live. HTTP success alone does not establish a hardware change. Select **Paused** for a second before repeating the test.

For continuous sync, switch **Ring output** from **Test cyan once** to **Canvas** and leave it there. In SignalRGB, select a solid color effect from Library and change the color in Customize from red to blue. Place the ring inside the active effect area under Layouts. The cyan test always stops after a single change.

**Canvas** samples the top point of the ring at most twice per second and skips repeated colors. This is a conservative limit for a settings API. L-Connect may persist changes. Avoid prolonged animation until the behavior is verified. Per-LED streaming and thermal-alert interactions are unverified. Keep thermal protections enabled.

**Paused** stops new requests and leaves the last color in place. Select it before quitting because SignalRGB may remember the selected mode. Reapply your preferred effect in L-Connect to restore it. If other functions are disrupted, disable the add-on, restart SignalRGB and verify L-Connect readings.

## Try multiple colors (2.1.0)

1. Select **Test 35 once**. This sends a single lighting setting with 12 red, 12 green and 11 blue entries at full brightness. Look for three simultaneous sections. The setting stays until replaced.
2. If the three sections appear, choose **Canvas 35**. In Layouts, resize the 25×25 ring so it spans several colors of a spatial rainbow effect. A solid color effect will still look uniform. The logical positions start at the top and proceed clockwise. Physical orientation is unverified.
3. If you see solid red, no change, or an error, switch back to **Canvas**. The first entry is red, so a solid red result suggests L-Connect uses only one entry in this mode. A successful HTTP response alone cannot establish that the LEDs are individually addressable through this API.

The [USB driver](https://github.com/sgtaziz/lian-li-linux/blob/2765632b26c5422f568d67e91c504dfbb4a629da/crates/lianli-devices/src/winusb/hs2_oled_led.rs) supports 35 active LED values. L-Connect's handling of a 35-entry Colors array in Mode 2 is undocumented. Both Canvas modes send a maximum of two settings per second. No direct USB access is attempted.

## Troubleshooting

The network device represents a local bridge. Its presence does not prove a cooler is connected. Right-click it in Devices and select Show Console. The first three lighting responses show the sampled RGB and HTTP status. Version 2.1.0 continues after unfamiliar 2xx reply bodies and labels them unverified. Explicit rejections and HTTP errors still pause output. If the console says Canvas unchanged while effects change, check Layouts and any LED overrides. On errors, select Paused, check L-Connect and retry. Share only status messages, never device paths or full captures.

Optional independent check from Windows PowerShell in the downloaded folder, with SignalRGB paused:

- `.\Check-Ring.ps1` runs controller discovery only.
- `.\Check-Ring.ps1 -TestCyan` also applies static cyan once, replacing the current ring setting.

## Protocol and limits

The older direct USB approach failed with LIBUSB_ERROR_ACCESS while L-Connect was running. This version uses two local POST requests on 127.0.0.1 port 11021. SyncControllerList must return exactly one USB path matching 1CBE:A068. The plugin encodes that path locally for SetLightingEffectSetting. It never uses the first arbitrary controller or sends screen, motor, fan, pump or alert commands.

Mode 2 and the single-color request structure come from a static-blue capture. Intermediate ScRGB values use the standard sRGB transfer function. Response formats and compatibility across L-Connect versions are undocumented. No additional program or USB driver change is required by the plugin.

Run `node test.mjs` for offline mock tests. Run `node loopback.mjs` with Node 18+ to verify the captured blue payload over HTTP against a temporary loopback server. Node is unnecessary for normal use.

Inspired by [Toufik1247's original HydroShift LCD plugin](https://github.com/Toufik1247/LianLi_HydroShift_LCD_RGB). See also [L-Connect controller discovery](https://github.com/warmblankets/l-connect-mod) and [SignalRGB network plugin examples](https://github.com/Luk-Krn/signalrgb-homeassistant-plugin).
