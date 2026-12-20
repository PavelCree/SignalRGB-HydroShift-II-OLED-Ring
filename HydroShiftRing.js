// HydroShift II OLED Curved 360. L-Connect owns both USB interfaces.
/* global device, service, RingMode, EffectSpeed, CanvasFPS, CanvasRefresh, PaletteTiming, XMLHttpRequest */
export function Name() { return "HydroShift II OLED Curved - L-Connect Ring"; }
export function Version() { return "2.6.0"; }
export function ImageUrl() { return "https://lian-li.com/wp-content/uploads/2026/05/FF02.jpg"; }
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
// Mode IDs from the Windows OLED enum. Fixed two-color paths run one whole
// sequence per step. Frame durations are estimates from the OLED renderer.
const frameMs = {"0": 77, "25": 66, "50": 55, "75": 44, "100": 33};
function selectedSpeed() {
    if (effects[mode].id === 2) return null;
    const value = typeof EffectSpeed === "undefined" ? "75" : String(EffectSpeed);
    return Object.prototype.hasOwnProperty.call(frameMs, value) ? Number(value) : 75;
}

const effects = {
    "Canvas": {id: 2},
    "Canvas Breathing": {id: 3},
    "Canvas Paint": {id: 5, colors: 6, steps: 18},
    "Canvas Wave": {id: 1, colors: 6, steps: 48},
    "Canvas Tide": {id: 7, colors: 6, steps: 18},
    "Canvas Runway": {id: 6, colors: 2, steps: 44},
    "Canvas Blow Up": {id: 8, colors: 6, steps: 43},
    "Canvas Meteor": {id: 9, colors: 6, steps: 23},
    "Canvas Snooker": {id: 10, colors: 6, steps: 32},
    "Canvas Mixing": {id: 11, colors: 2, steps: 36},
    "Canvas Ping Pong": {id: 12, colors: 6, steps: 38},
    "Canvas River": {id: 15, colors: 2, steps: 6},
    "Canvas Hourglass": {id: 16, colors: 4, steps: 97},
    "Canvas Electric Current": {id: 17, colors: 4, steps: 40},
    "Prism Wave": {id: 1, offsets: [0, 60, 120, 180, 240, 300]},
    "Aurora Tide": {id: 7, offsets: [-48, -24, 0, 24, 48, 72]},
    // L-Connect generates these animations without a supplied palette.
    "Native Rainbow": {id: 0, native: true},
    "Native Rainbow Morph": {id: 4, native: true},
    "Native Bullet Stack": {id: 13, native: true},
    "Native Twinkle": {id: 14, native: true},
    "Native Rainbow Wave": {id: 18, native: true}
};

export function ControllableParameters() {
    return [
        {property: "RingMode", label: "Ring output", type: "combobox",
            values: ["Paused"].concat(Object.keys(effects)), default: "Paused"},
        {property: "EffectSpeed", label: "Animation speed", type: "combobox",
            values: Object.keys(frameMs), default: "75"},
        {property: "CanvasFPS", label: "Canvas updates per second", type: "number",
            min: 2, max: 20, default: 20},
        {property: "PaletteTiming", label: "Multicolor Canvas timing", type: "combobox",
            values: ["Effect step", "Full cycle", "Live"], default: "Effect step"},
        {property: "CanvasRefresh", label: "Static Canvas refresh (seconds, 0 = off)", type: "number",
            min: 0, max: 30, default: 2}
    ];
}

// Announce one local bridge. No polling, LAN discovery or USB handle.
export function DiscoveryService() {
    this.IconUrl = ImageUrl();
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
let lastSpeed = null;
let lastAppliedAt = 0;
let nextWrite = 0;
let deadline = 0;
let retryIndex = 0;
const retryDelays = [2000, 5000, 10000, 30000];
let paletteStart = 0;
let history = [];

function reset() {
    const old = pending;
    pending = null;
    if (old && typeof old.abort === "function") {
        try { old.abort(); } catch (_) { /* Late callbacks are ignored by identity. */ }
    }
    paletteStart = 0;
    history = [];
    nextWrite = 0;
    retryIndex = 0;
    target = "";
    failed = false;
    lastColor = "";
    lastSpeed = null;
    lastAppliedAt = 0;
}

export function Initialize() {
    reset();
    active = true;
    mode = "";
    device.log("L-Connect Ring " + Version() + " | local L-Connect 3 service");
}

export function Shutdown() {
    active = false;
    reset();
}

function fail(reason) {
    failed = true;
    device.log("Ring paused: " + reason + ". Select Paused, then retry.");
}

// Startup order and service restarts are transient. Rediscover before sending
// the latest sample. Never retry a rejected payload or an ambiguous controller.
function reconnect(reason) {
    const attempt = retryIndex;
    reset();
    const delay = retryDelays[Math.min(attempt, retryDelays.length - 1)];
    retryIndex = attempt + 1;
    nextWrite = Date.now() + delay;
    if (attempt < retryDelays.length) {
        device.log(reason + ". Retrying in " + delay / 1000 + " s.");
    }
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
            const status = Number(req.status);
            if (!status || status === 408 || status === 429 || status >= 500) {
                return reconnect(label + " unavailable (HTTP " + status + ")");
            }
            if (status < 200 || status >= 300) return fail(label + " HTTP " + status);
            try {
                callback(req.responseText, req.status);
            } catch (_) {
                fail(label + " response could not be processed");
            }
        };
        req.send(body);
    } catch (_) {
        pending = null;
        reconnect(label + " request unavailable");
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
    if (!sample || sample.length < 3) throw new Error("Missing Canvas sample");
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
    if (effects[mode].native) return [];
    const offsets = effects[mode].offsets;
    if (offsets) return accentPalette(samplePoint(points[0]), offsets);
    const count = effects[mode].colors || 1;
    const pixels = [];
    for (let i = 0; i < count; i++) {
        pixels.push(samplePoint(points[Math.round(i * points.length / count)]));
    }
    return pixels;
}

function colorSetting([R, G, B]) {
    return {ColorContext: null, A: 255, R, G, B, ScA: 1, ScR: linear(R), ScG: linear(G), ScB: linear(B)};
}

// Compare complete Canvas snapshots. Keep a real sampled palette instead of
// mixing complementary hues into gray when a transient lands on the boundary.
function distance(a, b) {
    let total = 0;
    for (let i = 0; i < a.length; i++) {
        for (let c = 0; c < 3; c++) total += Math.abs(a[i][c] - b[i][c]);
    }
    return total;
}

function timedPalette(current, now, speed) {
    const effect = effects[mode];
    const timing = typeof PaletteTiming === "undefined" ? "Effect step" : PaletteTiming;
    if (!effect.steps || timing === "Live" || !lastColor) {
        history = [];
        return current;
    }
    // A blackout should not wait for a long sequence. Resume on the first lit sample.
    const dark = current.every(rgb => rgb.every(v => v === 0));
    if (dark || paletteStart === null) {
        history = [];
        return current;
    }
    const cycle = timing === "Full cycle" && effect.colors > 2 ? effect.colors : 1;
    const interval = effect.steps * frameMs[speed] * cycle;
    history = history.filter(entry => now - entry.at <= 250).slice(-2);
    history.push({at: now, pixels: current});
    const elapsed = now - paletteStart;
    if (elapsed < interval) return null;
    // Keep the original rhythm even when an unchanged palette needs no POST.
    paletteStart += Math.floor(elapsed / interval) * interval;
    if (history.length < 3) return current;
    const [a, b, c] = history.map(entry => entry.pixels);
    const ab = distance(a, b), ac = distance(a, c), bc = distance(b, c);
    // The sample opposite the longest edge has least total distance. Favor newest on ties.
    if (ab >= ac && ab >= bc) return c;
    return ac >= bc ? b : a;
}

function sendColor() {
    const now = Date.now();
    if (now < nextWrite) return;
    let sample;
    try { sample = frame(); } catch (_) { return fail("Canvas unavailable"); }
    if (sample.some(rgb => rgb.some(x => !Number.isFinite(x)))) return fail("Invalid canvas color");
    const fps = typeof CanvasFPS === "undefined" ? 20 : Math.max(2, Math.min(20, Number(CanvasFPS) || 20));
    nextWrite = now + Math.ceil(1000 / fps);
    const speed = selectedSpeed();
    // A speed change must apply even when the sampled colors are unchanged.
    // Wait for any in-flight request, then send only the latest selection.
    if (speed !== lastSpeed) history = [];
    const pixels = speed !== lastSpeed ? sample : timedPalette(sample, now, speed);
    if (!pixels) return;
    const key = effects[mode].native ? "native" : pixels.join(";");
    if (lastColor === key && speed === lastSpeed) {
        // Reapplying an animated setting can restart the effect. Only Static
        // has no playback position, including when its color is black.
        if (mode !== "Canvas") return;
        const seconds = typeof CanvasRefresh === "undefined" ? 2 : Number(CanvasRefresh);
        if (!Number.isFinite(seconds) || seconds <= 0 ||
            now - lastAppliedAt < Math.min(30, Math.max(1, seconds)) * 1000) return;
    }
    const id = effects[mode].id;
    const payload = {IgnoreApply: false, Mode: id, Setting: {
        Colors: effects[mode].native ? null : pixels.map(colorSetting), Brightness: 100,
        Speed: speed, IsReverseDirection: [0, 1, 9, 13, 15, 18].includes(id) ? false : null
    }};
    post("Device&devicePath=" + target + "&type=SetLightingEffectSetting",
        JSON.stringify(payload), function(text, status) {
            const result = String(text || "").trim();
            if (rejected(result)) return fail("L-Connect rejected lighting");
            if (!lastColor) device.log(mode + " | Lighting HTTP " + status);
            retryIndex = 0;
            lastAppliedAt = Date.now();
            paletteStart = pixels.every(rgb => rgb.every(v => v === 0)) ? null : lastAppliedAt;
            history = [];
            lastColor = key;
            lastSpeed = speed;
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
            reconnect("Local request timed out");
        }
        return;
    }
    if (Date.now() < nextWrite || (effects[mode].native && lastColor && selectedSpeed() === lastSpeed)) return;
    if (target) return sendColor();
    post("SyncControllerList", "", function(text) {
        const controllers = JSON.parse(text);
        if (!controllers || typeof controllers !== "object" || Array.isArray(controllers)) {
            return fail("Unexpected L-Connect discovery response");
        }
        const paths = Object.keys(controllers).filter(path =>
            /usb#vid_1cbe&pid_a068#/i.test(path) && /^[ -~]+$/.test(path));
        if (!paths.length) return reconnect("Waiting for HydroShift II OLED Curved");
        if (paths.length !== 1) return fail("Expected one 1CBE:A068 controller, found " + paths.length);
        target = encodePath(paths[0]);
        sendColor();
    });
}
