# SignalRGB for Lian Li HydroShift II OLED Curved 360

Sync the pump-head RGB ring with SignalRGB while L-Connect 3 keeps running your OLED screen, fans and pump.

This community add-on sends lighting settings to L-Connect over localhost. It never opens the cooler’s USB interfaces. You can keep your screen theme, live readings and cooling settings in L-Connect.

**Windows · SignalRGB · L-Connect 3 · [Supported cooler](https://lian-li.com/product/hs2-oled-curved/)**

## Install

1. Start L-Connect 3 and check that you can change the ring color there.
2. In SignalRGB, open **Settings → Add-ons → Add Add-on** and paste the repository URL.

   ```text
   https://github.com/PavelCree/SignalRGB-HydroShift-II-OLED-Ring
   ```

3. Enable the add-on and restart SignalRGB.
4. Open **Devices → HydroShift II OLED Curved - L-Connect Ring**. Change **Ring output** from **Paused** to **Canvas Paint**.
5. In **Layouts**, place the ring across several colors of your effect. Resize it if all six sample points land on the same color.

Keep L-Connect running. If another lighting sync feature keeps replacing the ring colors, exclude the ring from that sync. No driver changes, scripts or additional services are required.

<details>
<summary>Manual installation and updates</summary>

Use one installation method at a time. Quit SignalRGB and save [HydroShiftRing.js](https://raw.githubusercontent.com/PavelCree/SignalRGB-HydroShift-II-OLED-Ring/main/HydroShiftRing.js) in the custom Plugins folder. You can open Documents with **Win + R** and `shell:Personal`, then open or create `WhirlwindFX\Plugins`. Restart SignalRGB.

For updates, refresh the add-on in SignalRGB or replace the manual file. Remove any older manual copy before switching to the add-on. If you previously selected a test effect, choose a new Ring output after upgrading.

</details>

## Choose an effect

| What you want | Ring output |
| --- | --- |
| Match one Canvas color across the ring | **Canvas** |
| Pulse with one Canvas color | **Canvas Breathing** |
| Follow multiple colors in your layout | **Canvas Paint** or **Canvas Wave** |
| Generate a rainbow from a single Canvas color | **Prism Wave** |
| Generate a softer gradient of neighboring hues | **Aurora Tide** |
| Let L-Connect animate its own colors | Any **Native** mode |

SignalRGB samples the ring clockwise from the top. L-Connect decides where those colors appear on the physical LEDs. **The six points in Layouts are palette samples. Individual LED mirroring is unavailable.**

### All 19 L-Connect effects

| Color source | Ring output options |
| --- | --- |
| One Canvas point | Canvas (Static Color), Canvas Breathing |
| Two Canvas points | Canvas Runway, Canvas Mixing, Canvas River |
| Four Canvas points | Canvas Hourglass, Canvas Electric Current |
| Six Canvas points | Canvas Paint, Canvas Wave, Canvas Tide, Canvas Blow Up, Canvas Meteor, Canvas Snooker, Canvas Ping Pong |
| L-Connect’s own colors | Native Rainbow, Native Rainbow Morph, Native Bullet Stack, Native Twinkle, Native Rainbow Wave |

The five **Native** modes send one lighting setting when selected. Their colors run independently of SignalRGB. **Prism Wave** and **Aurora Tide** are two extra variations on Wave and Tide. They follow the hue and brightness at the top of the ring, use a blue-green base for neutral colors and go dark on black.

### Animation speed

In the HydroShift device settings, choose **Animation speed** to control how fast L-Connect plays the ring effect. The five levels are **0**, **25**, **50**, **75** (default) and **100**. The lowest setting requests the slowest animation. Use **Paused** to stop sending lighting requests. Plain **Canvas** is static, so speed has no effect on it.

For a slower Snooker effect, try **Canvas Snooker** at **50** with **Effect step**. Changing speed reapplies the effect once and may restart its animation. The plugin adjusts the timing estimates to match. **Canvas updates per second** separately limits how often SignalRGB sends colors. Only speed 75 has been confirmed in the Windows captures. If another level is rejected, select **Paused**, restore **75** and reselect the effect.

### Keep fast Canvas changes smooth

Start with **Canvas Paint**, **Effect step** and **20** Canvas updates per second. The times below assume animation speed **75**. If you want faster reactions, try **Canvas River** or **Live**.

| Multicolor Canvas timing | Behavior |
| --- | --- |
| **Effect step** (default) | Holds the palette for one estimated animation step. Paint takes about 0.8 seconds and Wave about 2.1 seconds. |
| **Full cycle** | Lets the effect work through its palette before updating. Paint takes about 4.8 seconds and Wave about 12.7 seconds. |
| **Live** | Sends the latest changed palette as soon as the update limit allows. Some effects may restart with each change. |

Timing applies to the 12 multicolor Canvas effects. Two-color effects use both colors within one step, so **Full cycle** and **Effect step** are equivalent for them. The timed modes filter brief color flashes using recent Canvas samples. Blackout and the first lit sample after it bypass the hold.

**Canvas updates per second** limits sampling and requests to 2–20 Hz. L-Connect response time can lower the effective rate. The plugin keeps only one request in flight and skips unchanged animation palettes. L-Connect does not report animation position in the observed replies, so timing is approximate.

### Keep a solid Canvas color in sync

**Static Canvas refresh** resends the current color every 2 seconds in plain **Canvas** mode. This can restore a steady color if another lighting setting replaces it. Color changes still follow the normal update rate. Set the interval to **0** to disable periodic writes or choose **1–30** seconds.

The refresh never resends animated effects, including Canvas Breathing. If unexpected colors persist, check L-Connect for thermal warnings and competing lighting sync settings. A refresh cannot identify the cause of an override.

## Compatibility

The add-on includes a [Lian Li product thumbnail](https://lian-li.com/product/hs2-oled-curved/) for the device tile. No external image download is needed at startup.

The add-on looks for exactly one HydroShift II OLED Curved controller (`1CBE:A068`) through the local L-Connect 3 service on `127.0.0.1:11021`. It discovers the device path automatically. Other HydroShift models and multiple matching coolers are unsupported.

Single-color sync and Canvas Paint have been reported working on one Windows setup. All 19 mode IDs come from the OLED Curved software. The full set has been checked against a mock service. Physical behavior across firmware and L-Connect versions remains unverified. The local API is undocumented.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| Device appears but the ring stays unchanged | The device entry represents the local connection. Check that L-Connect detects the cooler and **Ring output** is active. Try **Canvas** with a solid color. |
| The ring shows only one color | Use **Canvas Paint** with a multicolor effect and spread the ring across different colors in **Layouts**. A solid Canvas produces identical samples. |
| Colors change too slowly | Switch **Multicolor Canvas timing** to **Live**. If the animation restarts too often, return to **Effect step**. |
| L-Connect starts late or restarts | The add-on retries temporary connection failures with increasing delays up to 30 seconds. To retry immediately, select **Paused** and then your effect. |
| The console says L-Connect rejected lighting | Select **Paused**, then try **Canvas**. If that works, report which effect failed. |
| The screen or pump readings stop updating | Pause the add-on and verify normal operation in L-Connect before continuing. Keep thermal protections enabled. |

To stop syncing, select **Paused** and reapply your preferred ring effect in L-Connect. Pausing or quitting leaves the last lighting setting in place. To uninstall, disable the add-on or remove the manual plugin file, then restart SignalRGB.

[Report an issue](https://github.com/PavelCree/SignalRGB-HydroShift-II-OLED-Ring/issues/new) with your SignalRGB, L-Connect and plugin versions, the selected effect and what happened. Right-click the device and choose **Show Console** for status messages. Remove serial numbers and device paths before posting.

## Development

[HydroShiftRing.js](HydroShiftRing.js) is the only runtime file. With Node.js 18 or newer, run `node test.mjs` for offline checks and `node loopback.mjs` for HTTP integration tests against a temporary local server. Neither test needs the cooler.

The optional Windows tools are for troubleshooting. [Check-Ring.ps1](Check-Ring.ps1) checks discovery and only changes the ring if you pass `-TestCyan`. [Inspect-Ring.ps1](Inspect-Ring.ps1) uses Wireshark’s TShark to summarize local lighting requests without printing device paths.

Inspired by [Toufik1247’s original HydroShift LCD plugin](https://github.com/Toufik1247/LianLi_HydroShift_LCD_RGB). [L-Connect controller discovery](https://github.com/warmblankets/l-connect-mod) and the [OLED renderer in lian-li-linux](https://github.com/sgtaziz/lian-li-linux/tree/main/crates/lianli-media/src/rgb/hs2_oled) informed the protocol and timing estimates.
