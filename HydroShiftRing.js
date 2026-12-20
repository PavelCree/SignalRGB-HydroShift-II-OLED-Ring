// HydroShift II OLED Curved 360. Only the LED MCU's RGB command is permitted.
// Protocol references and Windows limitations in README.md.
/* global device, RingMode, RingOffset, ReverseRing */
export function Name() { return "Lian Li HydroShift II OLED Curved 360 - Ring"; }
export function Publisher() { return "Community"; }
export function VendorId() { return 0x0416; }
export function ProductId() { return 0x8051; }
export function Type() { return "RAWUSB"; }
export function DeviceType() { return "lightingcontroller"; }
export function Validate(endpoint) { return endpoint.interface === 0; }
export function ConflictingProcesses() { return []; }
export function Size() { return [25, 25]; }

const count = 35;
const names = [];
const points = [];
for (let i = 0; i < count; i++) {
    const angle = 2 * Math.PI * i / count;
    names.push("Ring " + (i + 1));
    points.push([12 + Math.round(12 * Math.sin(angle)), 12 - Math.round(12 * Math.cos(angle))]);
}
export function LedNames() { return names; }
export function LedPositions() { return points; }
export function ControllableParameters() {
    return [
        {property:"RingMode", label:"Ring output", type:"combobox",
            values:["Paused", "Test teal once", "Canvas"], default:"Paused"},
        {property:"RingOffset", label:"First LED offset", type:"number", min:0, max:34, default:0},
        {property:"ReverseRing", label:"Reverse ring", type:"boolean", default:"false"}
    ];
}

let warned = false;
let stopped = true;
let fault = false;
let tested = false;
let nextFrame = 0;
let previous = "";

export function Initialize() {
    stopped = false;
    warned = false;
    fault = tested = false;
    nextFrame = 0;
    previous = "";
    device.log("Ring only. Check L-Connect telemetry before and after the one-shot test.");
}

function sample(test) {
    const offset = Number(RingOffset) || 0;
    const direction = ReverseRing === true || ReverseRing === "true" ? -1 : 1;
    const rgb = [];
    for (let i = 0; i < count; i++) {
        const point = points[(count + offset + direction * i) % count];
        const color = test ? [0, 96, 80] : device.color(point[0], point[1]);
        for (let c = 0; c < 3; c++) {
            rgb.push(Math.max(0, Math.min(255, Math.round(color[c]) || 0)));
        }
    }
    return rgb;
}

function transmit(rgb) {
    // 45 wire slots, 35 active. Header is opcode, slot offset, two reserved bytes.
    for (let start = 0; start < 45; start += 15) {
        const packet = [0x11, start, 0, 0].concat(rgb.slice(start * 3, start * 3 + 45));
        while (packet.length < 64) packet.push(0);
        const result = device.bulk_transfer(0x01, packet, 64, 100);
        if (result === false || (typeof result === "number" && result !== 64)) {
            throw new Error("USB write failed at slot " + start);
        }
        // Drain one reply per chunk. No documented status byte.
        let reply;
        try {
            reply = device.bulk_transfer(0x81, [], 64, 200);
        } catch (error) {
            if (!/timeout|timed out/i.test(String(error))) throw error;
        }
        if ((!reply || !reply.length) && !warned) {
            warned = true;
            device.log("No RGB acknowledgement. Check ring and live L-Connect readings.");
        }
    }
}

export function Render() {
    if (stopped || fault) return;
    if (RingMode === "Paused") {
        tested = false;
        previous = "";
        return;
    }
    const test = RingMode === "Test teal once";
    if (!test && RingMode !== "Canvas") return;
    const now = Date.now();
    if ((test && tested) || now < nextFrame) return;
    nextFrame = now + 50;
    try {
        const rgb = sample(test);
        const key = rgb.join(",");
        if (!test && key === previous) return;
        transmit(rgb);
        previous = key;
        tested = test;
        if (test) device.log("One teal frame sent. Verify ring, OLED and live pump readings.");
    } catch (error) {
        fault = true;
        device.log("Ring stopped until reinitialization. Check L-Connect and USB access. " + error);
    }
}

// No reset, blackout, or other commands on exit.
export function Shutdown() { stopped = true; }
