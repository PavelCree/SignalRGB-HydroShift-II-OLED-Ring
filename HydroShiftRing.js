// HydroShift II OLED Curved 360. L-Connect owns both USB interfaces.
/* global device, service, RingMode, XMLHttpRequest */
export function Name() { return "HydroShift II OLED Curved - L-Connect Ring"; }
export function Version() { return "2.0.0"; }
export function Publisher() { return "Community"; }
export function Type() { return "network"; }
export function Validate() { return true; }
export function SubdeviceController() { return false; }
export function Size() { return [1, 1]; }
export function LedNames() { return ["Whole ring"]; }
export function LedPositions() { return [[0, 0]]; }
export function ConflictingProcesses() { return []; }
export function ControllableParameters() {
    return [{property: "RingMode", label: "Ring output", type: "combobox",
        values: ["Paused", "Test cyan once", "Canvas"], default: "Paused"}];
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

function reset() {
    const old = pending;
    pending = null;
    if (old && typeof old.abort === "function") old.abort();
    target = "";
    failed = false;
    lastColor = "";
}

export function Initialize() {
    reset();
    active = true;
    mode = "";
    nextWrite = 0;
    device.log("L-Connect Ring 2.0.0 | local HTTP | one color | USB disabled");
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

function sendColor() {
    const test = mode === "Test cyan once";
    const sample = test ? [0, 255, 255] : device.color(0, 0);
    const rgb = [0, 1, 2].map(i => Math.max(0, Math.min(255, Math.round(sample[i]))));
    if (rgb.some(x => !Number.isFinite(x))) return fail("Invalid canvas color");
    const key = rgb.join(",");
    if (lastColor === key || Date.now() < nextWrite) return;
    const [R, G, B] = rgb;
    const color = {ColorContext: null, A: 255, R, G, B, ScA: 1, ScR: linear(R), ScG: linear(G), ScB: linear(B)};
    const payload = {IgnoreApply: false, Mode: 2, Setting: {
        Colors: [color], Brightness: 100, Speed: null, IsReverseDirection: null
    }};
    nextWrite = Date.now() + 500;
    post("Device&devicePath=" + target + "&type=SetLightingEffectSetting",
        JSON.stringify(payload), function(text, status) {
            const result = String(text || "").trim();
            if (/^(false|0|null|error.*)$/i.test(result)) return fail("L-Connect rejected lighting");
            if (result && !/^true$/i.test(result)) {
                return fail("Unrecognized lighting reply (HTTP " + status + "). Check the ring");
            }
            if (!lastColor) device.log("Lighting HTTP " + status + ". Verify the ring visually.");
            lastColor = key;
        });
}

export function Render() {
    if (!active) return;
    if (mode !== RingMode) {
        reset();
        mode = RingMode;
    }
    if (failed || (mode !== "Test cyan once" && mode !== "Canvas")) return;
    if (pending) {
        if (Date.now() >= deadline) {
            reset();
            fail("Local request timed out");
        }
        return;
    }
    if (Date.now() < nextWrite || (mode === "Test cyan once" && lastColor)) return;
    if (target) return sendColor();
    post("SyncControllerList", "", function(text) {
        const paths = Object.keys(JSON.parse(text)).filter(path =>
            /usb#vid_1cbe&pid_a068#/i.test(path) && /^[ -~]+$/.test(path));
        if (paths.length !== 1) return fail("Expected one 1CBE:A068 controller, found " + paths.length);
        target = encodePath(paths[0]);
        sendColor();
    });
}
