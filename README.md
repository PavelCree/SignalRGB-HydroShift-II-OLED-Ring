# HydroShift II OLED Curved 360 | SignalRGB for Windows

Experimental. No physical Windows test yet. This plugin targets only USB 0416:8051, interface 0. The display is 1CBE:A068. Do not substitute IDs. This is a different controller from the original HydroShift LCD 360R.

## First run

1. Start L-Connect 3 first. Confirm the OLED is updating and record normal pump RPM and temperature readings. Select a static ring color distinct from teal and disable any recurring ring effects or lighting sync for this device if available. Leave cooling and display settings alone.
2. Optional read-only check in Windows PowerShell from the extracted folder, run `.\Check-Ring.ps1`. Alternatively look for USB\VID_0416&PID_8051 in Device Manager under Properties > Details > Hardware Ids. If absent, stop. Keep the existing driver.
3. Completely quit SignalRGB from its tray menu. Open Documents via Win+R and `shell:Personal`. Under Documents create `WhirlwindFX\Plugins` if needed. Copy only HydroShiftRing.js there. Restart SignalRGB.
4. Open Devices and select Lian Li HydroShift II OLED Curved 360 - Ring. The default **Paused** sends no packets. SignalRGB may still open the USB interface. Check L-Connect readings again before enabling output.
5. Choose **Test teal once** under Ring output. Expect one dim teal frame that stays until another writer changes it. Change OLED content in L-Connect and check that screen updates and pump telemetry continue. If successful, select **Canvas** and position the ring in Layouts. Try a moving gradient. Adjust First LED offset and Reverse ring for physical orientation.
6. Verify live readings and OLED updates again during animation. Select Paused before restarting if you want to avoid automatic output. SignalRGB may save the last selected mode. Paused and shutdown leave the last color in place.

## Stop and rollback

If readings freeze, the OLED stops updating, colors fight, or USB errors appear, quit SignalRGB completely, remove HydroShiftRing.js from Plugins and restart L-Connect. Confirm normal cooling readings and reapply your lighting preset. Paused alone may leave a USB handle open. Do not replace drivers, disable cooling services or force exclusive access.

If the device is missing, check the plugin console and the PnP check above. A busy interface with L-Connect running can block this design. The plugin cannot arbitrate access between processes. A separate controller for the OLED does not guarantee simultaneous access to the ring controller, which also handles pump telemetry and motor commands. The plugin never issues those commands, but another application's replies could still be affected. A reported write failure or non-timeout read exception stops output until reinitialization. Empty replies and read timeouts warn once and allow the remaining chunks because the protocol has no defined acknowledgement. Repeated timeouts can slow output. An empty OUT result is normal in SignalRGB and a reply does not prove that the LEDs changed.

## Implementation and evidence

35 active LEDs mapped to a circle, 45 wire slots. Three 64-byte RGB packets per changed frame, opcode 0x11, offsets 0/15/30, RGB starts at byte 4. Remaining slots are zero. Bulk OUT 0x01 and one IN 0x81 per chunk. Maximum 20 frames/s. No initialization commands or writes on exit. Physical orientation, interface visibility and reply behavior need hardware confirmation.

Mock verification with Node.js 18+ from this folder, run `node test.mjs`. Node is unnecessary for normal use.

- [Example for the original LCD model](https://github.com/Toufik1247/LianLi_HydroShift_LCD_RGB)
- [OLED controller protocol and test vectors](https://github.com/sgtaziz/lian-li-linux/blob/2765632b26c5422f568d67e91c504dfbb4a629da/crates/lianli-devices/src/winusb/hs2_oled_led.rs)
- [OLED LED geometry](https://github.com/sgtaziz/lian-li-linux/blob/2765632b26c5422f568d67e91c504dfbb4a629da/crates/lianli-media/src/rgb/hs2_oled/geometry.rs)
- [SignalRGB RAWUSB](https://docs.signalrgb.com/developer/plugins/plugin-exports/) and [transfers](https://docs.signalrgb.com/developer/plugins/advanced-communication/)
- [Windows USB sharing considerations](https://learn.microsoft.com/en-us/windows-hardware/drivers/usbcon/winusb-considerations)
