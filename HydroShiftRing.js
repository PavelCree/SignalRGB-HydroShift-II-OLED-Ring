// HydroShift II OLED Curved 360. L-Connect owns both USB interfaces.
/* global device, service, RingMode, CanvasFPS, XMLHttpRequest */
export function Name() { return "HydroShift II OLED Curved - L-Connect Ring"; }
export function Version() { return "2.3.0"; }
export function Publisher() { return "Community"; }
export function Type() { return "network"; }
export function Validate() { return true; }
export function SubdeviceController() { return false; }
// Sample clockwise from the top. L-Connect controls the physical animation.
const points = [];
for (let i = 0; i < 6; i++) {
    const angle = 2 * Math.PI * i / 6;
    points.push([12 + Math.round(12 * Math.sin(angle)), 12 - Math.round(12 * Math.cos(angle))]);
}
export function Size() { return [25, 25]; }
export function LedNames() { return points.map((_, i) => "Ring " + (i + 1)); }
export function LedPositions() { return points; }
export function ConflictingProcesses() { return []; }
// Captured SetLightingEffectSetting modes. These are palette slots, not LED indices.
const effects = {
    "Test cyan once": {id: 2, once: true},
    "Canvas": {id: 2},
    "Test Wave once": {id: 1, once: true},
    "Canvas Paint": {id: 5},
    "Canvas Wave": {id: 1},
    "Canvas Tide": {id: 7},
    "Prism Wave": {id: 1, offsets: [0, 60, 120, 180, 240, 300]},
    "Aurora Tide": {id: 7, offsets: [-48, -24, 0, 24, 48, 72]}
};

export function ControllableParameters() {
    return [
        {property: "RingMode", label: "Ring output", type: "combobox",
            values: ["Paused"].concat(Object.keys(effects)), default: "Paused"},
        {property: "CanvasFPS", label: "Canvas updates per second", type: "number",
            min: 2, max: 20, default: 20}
    ];
}

// Announce one local bridge. No polling, LAN discovery or USB handle.
export function DiscoveryService() {
    this.Initialize = function() {
        const bridge = {id: "hydroshift-curved-lconnect-local", name: Name()};
        if (!service.hasController(bridge.id)) service.addController(bridge);
        service.announceController(bridge);
    };
    this.Update = function() {};
}

const base = "http://127.0.0.1:11021/?action=";
let active = false;
let mode = "";
let target = "";
let pending = null;
let failed = false;
let lastColor = "";
let nextWrite = 0;
let deadline = 0;
let replies = 0;
let lastReport = 0;

function reset() {
    const old = pending;
    pending = null;
    if (old && typeof old.abort === "function") old.abort();
    replies = 0;
    lastReport = 0;
    target = "";
    failed = false;
    lastColor = "";
}

export function Initialize() {
    reset();
    active = true;
    mode = "";
    nextWrite = 0;
    device.log("L-Connect Ring 2.3.0 | local HTTP | six-color palettes | USB disabled");
}

export function Shutdown() {
    active = false;
    reset();
}

function fail(reason) {
    failed = true;
    device.log("Ring paused: " + reason + ". Select Paused, then retry.");
}

function post(action, body, callback) {
    const sentMode = mode;
    const label = body ? "Lighting" : "Discovery";
    try {
        const req = new XMLHttpRequest();
        pending = req;
        deadline = Date.now() + 4000;
        req.open("POST", base + action, true);
        req.setRequestHeader("Content-Type", body ? "application/json" : "text/plain");
        req.onreadystatechange = function() {
            if (req.readyState !== 4 || pending !== req) return;
            pending = null;
            if (!active || RingMode !== sentMode) return;
            if (req.status < 200 || req.status >= 300 || !req.status) {
                fail(label + " HTTP " + req.status + " (check L-Connect)");
                return;
            }
            try {
                callback(req.responseText, req.status);
            } catch (_) {
                fail(label + " response could not be processed");
            }
        };
        req.send(body);
    } catch (_) {
        pending = null;
        fail(label + " request unavailable");
    }
}

// Windows USB interface paths are ASCII. Avoid depending on browser-only btoa.
function encodePath(path) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let out = "";
    for (let i = 0; i < path.length; i += 3) {
        const n = (path.charCodeAt(i) << 16) | (path.charCodeAt(i + 1) << 8) | path.charCodeAt(i + 2);
        out += chars[n >>> 18] + chars[(n >>> 12) & 63];
        out += i + 1 < path.length ? chars[(n >>> 6) & 63] : "=";
        out += i + 2 < path.length ? chars[n & 63] : "=";
    }
    return encodeURIComponent(out);
}

function linear(byte) {
    const v = byte / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

// The settings endpoint has no documented success schema. Treat HTTP status
// and explicit errors separately from an unknown, potentially valid payload.
function rejected(text) {
    if (/^(false|0|null|error.*|failed.*|failure.*)$/i.test(text)) return true;
    if (text[0] !== "{") return false;
    try {
        const value = JSON.parse(text);
        return value.Success === false || value.success === false ||
            value.ok === false || !!value.Error || !!value.error;
    } catch (_) {
        return false;
    }
}

function samplePoint(point) {
    const sample = device.color(point[0], point[1]);
    return [0, 1, 2].map(i => Math.max(0, Math.min(255, Math.round(sample[i]))));
}

// Keep the sampled HSV value (peak channel), including fades to black.
// Near-neutral inputs use a stable cyan-blue hue instead of amplifying RGB noise.
function accentPalette([r, g, b], offsets) {
    const peak = Math.max(r, g, b);
    const range = peak - Math.min(r, g, b);
    let hue = 195;
    if (range > peak * 0.08) {
        if (peak === r) hue = 60 * (g - b) / range;
        else if (peak === g) hue = 120 + 60 * (b - r) / range;
        else hue = 240 + 60 * (r - g) / range;
    }
    const chroma = Math.max(range, peak * 0.75);
    return offsets.map(offset => {
        const h = (hue + offset + 360) % 360;
        // HSV to RGB, with one triangular ramp per channel.
        return [5, 3, 1].map(phase => {
            const k = (h / 60 + phase) % 6;
            return Math.round(peak - chroma * Math.max(0, Math.min(k, 4 - k, 1)));
        });
    });
}

function frame() {
    if (mode === "Test cyan once") return [[0, 255, 255]];
    if (mode === "Test Wave once") {
        return [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0], [0, 255, 255], [255, 0, 255]];
    }
    const offsets = effects[mode].offsets;
    if (offsets) return accentPalette(samplePoint(points[0]), offsets);
    return effects[mode].id === 2 ? [samplePoint(points[0])] : points.map(samplePoint);
}

function colorSetting([R, G, B]) {
    return {ColorContext: null, A: 255, R, G, B, ScA: 1, ScR: linear(R), ScG: linear(G), ScB: linear(B)};
}

function sendColor() {
    const pixels = frame();
    if (pixels.some(rgb => rgb.some(x => !Number.isFinite(x)))) return fail("Invalid canvas color");
    const key = pixels.join(";");
    const summary = (pixels.length === 1 ? "RGB " : "palette ") + key;
    if (Date.now() < nextWrite) return;
    if (lastColor === key) {
        if (!effects[mode].once && Date.now() - lastReport >= 15000) {
            device.log("Canvas unchanged " + summary + ". Check the ring position in Layouts.");
            lastReport = Date.now();
        }
        return;
    }
    const id = effects[mode].id;
    const payload = {IgnoreApply: false, Mode: id, Setting: {
        Colors: pixels.map(colorSetting), Brightness: 100,
        Speed: id === 2 ? null : 75, IsReverseDirection: id === 1 ? false : null
    }};
    // Only one HTTP request can be pending. Sample fresh on the next render.
    const fps = typeof CanvasFPS === "undefined" ? 20 : Math.max(2, Math.min(20, Number(CanvasFPS) || 20));
    nextWrite = Date.now() + Math.ceil(1000 / fps);
    post("Device&devicePath=" + target + "&type=SetLightingEffectSetting",
        JSON.stringify(payload), function(text, status) {
            const result = String(text || "").trim();
            if (rejected(result)) return fail("L-Connect rejected lighting");
            replies++;
            if (replies <= 3 || Date.now() - lastReport >= 15000) {
                const kind = !result ? "empty" : /^true$/i.test(result) ? "true" : "unverified";
                device.log(mode + " " + summary + " | Lighting HTTP " + status +
                    " | reply " + kind + " | updates " + replies);
                lastReport = Date.now();
            }
            lastColor = key;
        });
}

export function Render() {
    if (!active) return;
    if (mode !== RingMode) {
        reset();
        mode = RingMode;
    }
    if (failed || !Object.prototype.hasOwnProperty.call(effects, mode)) return;
    if (pending) {
        if (Date.now() >= deadline) {
            reset();
            fail("Local request timed out");
        }
        return;
    }
    if (Date.now() < nextWrite || (effects[mode].once && lastColor)) return;
    if (target) return sendColor();
    post("SyncControllerList", "", function(text) {
        const paths = Object.keys(JSON.parse(text)).filter(path =>
            /usb#vid_1cbe&pid_a068#/i.test(path) && /^[ -~]+$/.test(path));
        if (paths.length !== 1) return fail("Expected one 1CBE:A068 controller, found " + paths.length);
        target = encodePath(paths[0]);
        sendColor();
    });
}
