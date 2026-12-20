# HydroShift II OLED Curved 360 ring for SignalRGB

Experimental Windows plugin. Version 2 uses the local L-Connect 3 service. Keep L-Connect running for the OLED, pump and fans. SignalRGB does not open USB. Whole-ring sync has worked on a Windows system. Paint, Wave and Tide use six-color palettes captured from L-Connect. Hardware verification of the plugin’s palette modes is pending.

## Install or update

1. Start L-Connect 3. Make sure the screen updates and pump readings are live. Turn off lighting sync for the ring if it would override a static color.
2. In SignalRGB → Settings → Add-ons, add or update `https://github.com/PavelCree/SignalRGB-HydroShift-II-OLED-Ring`. Enable the add-on. Remove any older manual copy of HydroShiftRing.js from Documents/WhirlwindFX/Plugins to avoid duplicate plugins. Restart SignalRGB.
3. Alternatively, with the add-on disabled and SignalRGB closed, put only HydroShiftRing.js from this repo in Documents/WhirlwindFX/Plugins. Start SignalRGB.
4. Look for **HydroShift II OLED Curved - L-Connect Ring** in Devices. Its console should say **L-Connect Ring 2.3.0**. If you see RawUSB or Test teal once, the old plugin is still loaded.

## Quick start for multicolor sync

Select **Prism Wave** for a rainbow that follows the Canvas hue and brightness, or **Aurora Tide** for neighboring hues. Both read the top point of the ring and produce six colors even when the canvas is a single solid color. A neutral input starts from cyan-blue. Black turns all six samples off. L-Connect runs the animation, so a steady input only needs one lighting request.

**Canvas updates per second** defaults to 20 and applies to all Canvas-driven modes. This limits how often the palette can change. Actual speed depends on SignalRGB and L-Connect response times. If the animation keeps restarting or the OLED stutters, reduce the setting to 10 or back to 2. Only one request is outstanding at a time. While waiting, the plugin skips intermediate colors and uses the latest sample at the next opportunity.

## First test

Choose **Test cyan once** under Ring output. This sends one static cyan setting at 100% brightness. Confirm the ring changes, the OLED still updates and pump readings remain live. HTTP success alone does not establish a hardware change. Select **Paused** for a second before repeating the test.

For continuous sync, switch **Ring output** from **Test cyan once** to **Canvas** and leave it there. In SignalRGB, select a solid color effect from Library and change the color in Customize from red to blue. Place the ring inside the active effect area under Layouts. The cyan test always stops after a single change.

**Canvas** samples the top point of the ring and skips repeated colors. L-Connect may persist changes. Avoid prolonged animation until the behavior is verified. Per-LED streaming and thermal-alert interactions are unverified. Keep thermal protections enabled.

**Paused** stops new requests and leaves the last color in place. Select it before quitting because SignalRGB may remember the selected mode. Reapply your preferred effect in L-Connect to restore it. If other functions are disrupted, disable the add-on, restart SignalRGB and verify L-Connect readings.

## Multicolor sync

1. Set **Ring output** to **Test Wave once**. This sends the six captured colors (red, green, blue, yellow, cyan, magenta) in one request. L-Connect runs the animation until another lighting setting replaces it.
2. Select **Canvas Wave**, **Canvas Paint** or **Canvas Tide** to use colors from SignalRGB. In Layouts, place the ring across several bands of a rainbow effect. A uniform canvas produces six identical colors.
3. Switch back to **Canvas** for single-color sync. If the animation restarts too frequently, try a stationary gradient. The plugin skips unchanged palettes.

The six sample points run clockwise from the top. L-Connect controls the physical LEDs and animation. The earlier 35-color Static request was rejected on the tested system and is no longer offered. The six colors are an effect palette with no confirmed one-to-one mapping to LEDs.

| Ring output | L-Connect mode | Colors | Speed |
| --- | --- | --- | --- |
| Prism Wave | Wave (1), rainbow from one sample | 6 | 75 |
| Aurora Tide | Tide (7), neighboring hues from one sample | 6 | 75 |
| Canvas | Static (2) | 1 | — |
| Canvas Paint | Paint (5) | 6 | 75 |
| Canvas Wave | Wave (1), forward | 6 | 75 |
| Canvas Tide | Tide (7) | 6 | 75 |

## Troubleshooting

The network device represents a local bridge. Its presence does not prove a cooler is connected. Right-click it in Devices and select Show Console. The first three lighting responses show the sampled RGB and HTTP status. Version 2.3.0 continues after unfamiliar 2xx reply bodies and labels them unverified. Explicit rejections and HTTP errors still pause output. If the console says Canvas unchanged while effects change, check Layouts and any LED overrides. On errors, select Paused, check L-Connect and retry. Share only status messages, never device paths or full captures.

Optional independent check from Windows PowerShell in the downloaded folder, with SignalRGB paused:

- `.\Check-Ring.ps1` runs controller discovery only.
- `.\Check-Ring.ps1 -TestCyan` also applies static cyan once, replacing the current ring setting.

## Protocol and limits

The older direct USB approach failed with LIBUSB_ERROR_ACCESS while L-Connect was running. This version uses two local POST requests on 127.0.0.1 port 11021. SyncControllerList must return exactly one USB path matching 1CBE:A068. The plugin encodes that path locally for SetLightingEffectSetting. It never uses the first arbitrary controller or sends screen, motor, fan, pump or alert commands.

Mode 2 and the single-color request structure come from a static-blue capture. Intermediate ScRGB values use the standard sRGB transfer function. Response formats and compatibility across L-Connect versions are undocumented. No additional program or USB driver change is required by the plugin.

Run `node test.mjs` for offline mock tests. Run `node loopback.mjs` with Node 18+ to verify the static and six-color requests over HTTP against a temporary loopback server. Node is unnecessary for normal use.

Inspired by [Toufik1247's original HydroShift LCD plugin](https://github.com/Toufik1247/LianLi_HydroShift_LCD_RGB). See also [L-Connect controller discovery](https://github.com/warmblankets/l-connect-mod) and [SignalRGB network plugin examples](https://github.com/Luk-Krn/signalrgb-homeassistant-plugin).
