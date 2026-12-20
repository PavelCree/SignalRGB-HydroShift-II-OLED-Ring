# HydroShift II OLED Curved 360 ring for SignalRGB

Experimental Windows plugin. Version 2 uses the local L-Connect 3 service. Keep L-Connect running for the OLED, pump and fans. SignalRGB does not open USB. Whole-ring sync has worked on a Windows system. Paint, Wave and Tide use six-color palettes captured from L-Connect. Hardware verification of the plugin’s palette modes is pending.

## Install or update

1. Start L-Connect 3. Make sure the screen updates and pump readings are live. Turn off lighting sync for the ring if it would override a static color.
2. In SignalRGB → Settings → Add-ons, add or update `https://github.com/PavelCree/SignalRGB-HydroShift-II-OLED-Ring`. Enable the add-on. Remove any older manual copy of HydroShiftRing.js from Documents/WhirlwindFX/Plugins to avoid duplicate plugins. Restart SignalRGB.
3. Alternatively, with the add-on disabled and SignalRGB closed, put only HydroShiftRing.js from this repo in Documents/WhirlwindFX/Plugins. Start SignalRGB.
4. Look for **HydroShift II OLED Curved - L-Connect Ring** in Devices. Its console should say **L-Connect Ring 2.4.0**. If you see RawUSB or Test teal once, the old plugin is still loaded.

## Quick start for multicolor sync

Start with **Canvas Paint** and **Multicolor Canvas timing → Effect step**. In Layouts, place the ring across several colors of the SignalRGB effect. This mode samples the actual Canvas and gives each paint sweep about 0.8 seconds before replacing the colors.

| Multicolor Canvas timing | When the plugin updates the palette |
| --- | --- |
| Effect step (default) | After an estimated animation step. Paint and Tide take about 0.8 s, Wave about 2.1 s. |
| Full cycle | After an estimated pass through the entire palette. Paint takes about 4.8 s, Wave 12.7 s and Hourglass 17.1 s. |
| Live | As soon as allowed by Canvas updates per second. Use for minimal delay if the animation tolerates frequent changes. |

The two timed options choose a representative complete Canvas sample from the last three readings within 250 ms. This rejects isolated color flashes without blending complementary colors into gray. Fully black samples and the first color after black bypass the hold. A repeated palette does not send another request. A stalled request never creates a backlog.

Timing is estimated from the [OLED renderer](https://github.com/sgtaziz/lian-li-linux/blob/main/crates/lianli-media/src/rgb/hs2_oled/mod.rs) and [animation paths](https://github.com/sgtaziz/lian-li-linux/blob/main/crates/lianli-media/src/rgb/hs2_oled/paths.rs), assuming 44 ms per frame at speed 75. L-Connect does not report animation phase in the captured replies. Actual Windows timing can differ. The three two-color effects use both colors within one sequence, so their two timed settings are equivalent.

**Canvas updates per second** caps sampling and requests at 2–20 Hz. It defaults to 20. Timing applies only to the 12 multicolor Canvas effects. Plain Canvas, Prism Wave and Aurora Tide retain live updates.

## First test

Choose **Test cyan once** under Ring output. This sends one static cyan setting at 100% brightness. Confirm the ring changes, the OLED still updates and pump readings remain live. HTTP success alone does not establish a hardware change. Select **Paused** for a second before repeating the test.

For continuous sync, switch **Ring output** from **Test cyan once** to **Canvas** and leave it there. In SignalRGB, select a solid color effect from Library and change the color in Customize from red to blue. Place the ring inside the active effect area under Layouts. The cyan test always stops after a single change.

**Canvas** samples the top point of the ring and skips repeated colors. L-Connect may persist changes. Avoid prolonged animation until the behavior is verified. Per-LED streaming and thermal-alert interactions are unverified. Keep thermal protections enabled.

**Paused** stops new requests and leaves the last color in place. Select it before quitting because SignalRGB may remember the selected mode. Reapply your preferred effect in L-Connect to restore it. If other functions are disrupted, disable the add-on, restart SignalRGB and verify L-Connect readings.

## Multicolor sync

1. Set **Ring output** to **Test Wave once**. This sends the six captured colors (red, green, blue, yellow, cyan, magenta) in one request. L-Connect runs the animation until another lighting setting replaces it.
2. Choose any Canvas effect below. A uniform canvas produces identical colors in each slot. L-Connect controls the animation and physical LEDs. The plugin samples two opposite points, four distributed points or all six points around the ring.
3. Switch back to **Canvas** for single-color sync. **Prism Wave** and **Aurora Tide** remain optional generated palettes based on a single sample.

| Canvas effect | Colors | L-Connect mode | Estimated step |
| --- | ---: | ---: | ---: |
| Wave | 6 | 1 | 2.11 s |
| Paint | 6 | 5 | 0.79 s |
| Runway | 2 | 6 | 1.94 s |
| Tide | 6 | 7 | 0.79 s |
| Blow Up | 6 | 8 | 1.89 s |
| Meteor | 6 | 9 | 1.01 s |
| Snooker | 6 | 10 | 1.41 s |
| Mixing | 2 | 11 | 1.58 s |
| Ping Pong | 6 | 12 | 1.67 s |
| River | 2 | 15 | 0.26 s |
| Hourglass | 4 | 16 | 4.27 s |
| Electric Current | 4 | 17 | 1.76 s |

Wave, Paint and Tide use captured Windows palette settings. The other nine use the Windows mode IDs with palette sizes and direction fields inferred from the public driver. These need hardware verification. Built-in rainbow and random effects without a user palette cannot follow multiple Canvas colors through this interface. The old 35-color Static request was rejected.

## Troubleshooting

The network device represents a local bridge. Its presence does not prove a cooler is connected. Right-click it in Devices and select Show Console. The first three lighting responses show the sampled RGB and HTTP status. Version 2.4.0 continues after unfamiliar 2xx reply bodies and labels them unverified. Explicit rejections and HTTP errors still pause output. If the console says Canvas unchanged while effects change, check Layouts and any LED overrides. On errors, select Paused, check L-Connect and retry. Share only status messages, never device paths or full captures.

Optional independent check from Windows PowerShell in the downloaded folder, with SignalRGB paused:

- `.\Check-Ring.ps1` runs controller discovery only.
- `.\Check-Ring.ps1 -TestCyan` also applies static cyan once, replacing the current ring setting.

## Protocol and limits

The older direct USB approach failed with LIBUSB_ERROR_ACCESS while L-Connect was running. This version uses two local POST requests on 127.0.0.1 port 11021. SyncControllerList must return exactly one USB path matching 1CBE:A068. The plugin encodes that path locally for SetLightingEffectSetting. It never uses the first arbitrary controller or sends screen, motor, fan, pump or alert commands.

Mode 2 and the single-color request structure come from a static-blue capture. Intermediate ScRGB values use the standard sRGB transfer function. Response formats and compatibility across L-Connect versions are undocumented. No additional program or USB driver change is required by the plugin.

Run `node test.mjs` for offline mock tests. Run `node loopback.mjs` with Node 18+ to verify the static and six-color requests over HTTP against a temporary loopback server. Node is unnecessary for normal use.

Inspired by [Toufik1247's original HydroShift LCD plugin](https://github.com/Toufik1247/LianLi_HydroShift_LCD_RGB). See also [L-Connect controller discovery](https://github.com/warmblankets/l-connect-mod) and [SignalRGB network plugin examples](https://github.com/Luk-Krn/signalrgb-homeassistant-plugin).
