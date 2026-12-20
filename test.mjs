import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const path = "\\\\?\\usb#vid_1cbe&pid_a068#demo#{guid}";
const base = "http://127.0.0.1:11021/?action=";
let now = 0;
let controllers = {[path]: 17104896};
let discoveryStatus = 200;
let lightingStatus = 200;
let lightingReply = "true";
let deferDiscovery = false;
let deferLighting = false;
let canvasColor = [12, 34, 56];
let canvasPixels = null;
const requests = [];
const logs = [];
const sampledPoints = [];

Date.now = () => now;

class FakeXMLHttpRequest {
    constructor() {
        this.readyState = 0;
        this.status = 0;
        this.responseText = "";
        this.headers = {};
        this.aborted = false;
    }

    open(method, url, async) {
        this.method = method;
        this.url = url;
        this.async = async;
    }

    setRequestHeader(name, value) {
        this.headers[name] = value;
    }

    send(body) {
        this.body = body;
        requests.push(this);
        if (deferDiscovery && this.url === base + "SyncControllerList") return;
        if (this.url === base + "SyncControllerList") {
            this.complete(discoveryStatus, JSON.stringify(controllers));
        } else {
            if (!deferLighting) this.complete(lightingStatus, lightingReply);
        }
    }

    abort() {
        this.aborted = true;
    }

    complete(status, responseText) {
        this.status = status;
        this.responseText = responseText;
        this.readyState = 4;
        this.onreadystatechange?.();
    }
}

globalThis.XMLHttpRequest = FakeXMLHttpRequest;
globalThis.device = {
    color: (x, y) => {
        sampledPoints.push([x, y]);
        return canvasPixels?.get(`${x},${y}`) ?? canvasColor;
    },
    log: message => logs.push(message),
};

const added = [];
const announced = [];
const controllerIds = new Set();
globalThis.service = {
    hasController: id => controllerIds.has(id),
    addController(controller) {
        controllerIds.add(controller.id);
        added.push(controller);
    },
    announceController: controller => announced.push(controller),
};

const source = readFileSync(new URL("./HydroShiftRing.js", import.meta.url));
const p = await import("data:text/javascript;base64," + source.toString("base64"));
const parameters = p.ControllableParameters();
for (const spec of parameters) globalThis[spec.property] = spec.default;

function advance(ms = 1000) {
    now += ms;
}

function lightingRequests() {
    return requests.filter(request => request.url.includes("action=Device&"));
}

function resetHttp() {
    requests.length = 0;
    controllers = {[path]: 17104896};
    discoveryStatus = 200;
    lightingStatus = 200;
    lightingReply = "true";
    deferDiscovery = false;
    deferLighting = false;
}

function initialize(mode = "Paused") {
    resetHttp();
    RingMode = mode;
    p.Initialize();
}

assert.equal(p.Type(), "network");
assert.equal(p.Version(), "2.6.3");
assert.deepEqual(parameters[0].values, [
    "Paused",
    "Canvas",
    "Canvas Breathing",
    "Canvas Paint",
    "Canvas Wave",
    "Canvas Tide",
    "Canvas Runway",
    "Canvas Blow Up",
    "Canvas Meteor",
    "Canvas Snooker",
    "Canvas Mixing",
    "Canvas Ping Pong",
    "Canvas River",
    "Canvas Hourglass",
    "Canvas Electric Current",
    "Prism Wave",
    "Aurora Tide",
    "Native Rainbow",
    "Native Rainbow Morph",
    "Native Bullet Stack",
    "Native Twinkle",
    "Native Rainbow Wave",
]);
assert.equal(globalThis.PaletteTiming, "Effect step");
function show(color, elapsed) {
    canvasColor = color;
    advance(elapsed);
    p.Render();
}
const red = [255,0,0], blue = [0,0,255], green = [0,255,0];
initialize("Canvas Paint");
show(red, 1000);
show(blue, 690);
show(blue, 51);
assert.equal(lightingRequests().length, 1);
show(green, 51); // A lone flash coincides with the 792 ms boundary.
assert.equal(lightingRequests().length, 2);
assert.equal(JSON.parse(lightingRequests()[1].body).Setting.Colors[0].B, 255);
show(blue, 792); // Same palette, preserve the original rhythm.
show(green, 100);
assert.equal(lightingRequests().length, 2);
show(green, 692);
assert.equal(lightingRequests().length, 3);

globalThis.PaletteTiming = "Full cycle";
for (const [name, length] of [["Paint",18*6],["Hourglass",97*4],["River",6]]) {
    initialize("Canvas " + name);
    show(red, 1000);
    show(blue, length * 44 - 50);
    assert.equal(lightingRequests().length, 1);
    show(blue, 50);
    assert.equal(lightingRequests().length, 2);
    show([0,0,0], 50);
    show(green, 50);
    assert.equal(lightingRequests().length, 4, "blackout and recovery bypass a long hold");
}
initialize("Canvas Hourglass");
show(red, 1000);
show(blue, 100);
RingMode = "Canvas Mixing";
show(green, 50);
assert.equal(JSON.parse(lightingRequests().at(-1).body).Mode,11);
globalThis.PaletteTiming = "Live";
show(red, 50);
assert.equal(lightingRequests().length, 3);

const discovery = new p.DiscoveryService();
assert.match(discovery.IconUrl, /^data:image\/png;base64,/);
const icon = discovery.IconUrl.split(",")[1];
const png = Buffer.from(icon, "base64");
assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
assert.equal(png.readUInt32BE(16), 300);
assert.equal(png.readUInt32BE(20), 300);
assert.equal(png[25], 6, "device tile uses RGBA for transparency");
assert.equal(png.subarray(-8, -4).toString(), "IEND");
let tile;
device.setImageFromBase64 = data => { tile = data; };
initialize();
assert.equal(tile, icon, "device image uses raw PNG base64");
device.setImageFromBase64 = () => { throw Error("image unavailable"); };
initialize("Canvas");
show(blue, 100);
assert.equal(lightingRequests().length, 1, "an image error must not stop lighting");
delete device.setImageFromBase64;
discovery.Initialize();
assert.deepEqual(added, [{
    id: "hydroshift-curved-lconnect-local",
    name: p.Name(),
}]);
assert.deepEqual(announced, added);

initialize();
p.Render();
assert.equal(requests.length, 0, "Paused must not make HTTP requests");

RingMode = "Canvas";
canvasColor = [0,255,255];
advance();
p.Render();
assert.equal(requests[0].method, "POST");
assert.equal(requests[0].url, base + "SyncControllerList");
assert.equal(requests[0].async, true);
assert.equal(requests[0].body, "");
assert.equal(requests[1].method, "POST");
assert.equal(requests[1].url, base + "Device&devicePath=" +
    encodeURIComponent(Buffer.from(path).toString("base64")) + "&type=SetLightingEffectSetting");
assert.equal(requests[1].async, true);
assert.deepEqual(JSON.parse(requests[1].body), {
    IgnoreApply: false,
    Mode: 2,
    Setting: {
        Colors: [{
            ColorContext: null,
            A: 255,
            R: 0,
            G: 255,
            B: 255,
            ScA: 1,
            ScR: 0,
            ScG: 1,
            ScB: 1,
        }],
        Brightness: 100,
        Speed: null,
        IsReverseDirection: null,
    },
});
advance();
p.Render();
assert.equal(lightingRequests().length, 1, "unchanged cyan should not be resent");

const ringPositions = p.LedPositions();
assert.deepEqual(p.Size(), [25, 25]);
assert.equal(ringPositions.length, 6);
assert.equal(new Set(ringPositions.map(point => point.join(","))).size, 6);
assert.ok(ringPositions.every(([x, y]) => x >= 0 && x < 25 && y >= 0 && y < 25));

initialize("Canvas Wave");
const rainbow = [[255,0,0],[0,255,0],[0,0,255],[255,255,0],[0,255,255],[255,0,255]];
canvasPixels = new Map(ringPositions.map((point, i) => [point.join(","), rainbow[i]]));
advance();
p.Render();
let payload = JSON.parse(lightingRequests().at(-1).body);
assert.equal(payload.Mode, 1);
assert.deepEqual(payload.Setting.Colors.map(({R, G, B}) => [R, G, B]), [
    [255, 0, 0],
    [0, 255, 0],
    [0, 0, 255],
    [255, 255, 0],
    [0, 255, 255],
    [255, 0, 255],
]);
assert.equal(payload.Setting.Brightness, 100);
assert.equal(payload.Setting.Speed, 75);
assert.equal(payload.Setting.IsReverseDirection, false);
advance();
p.Render();
assert.equal(lightingRequests().length, 1, "unchanged Wave palette should not be resent");

const frame = ringPositions.map((_, index) => [index, 255 - index, index * 7 % 256]);
canvasPixels = new Map(ringPositions.map((point, index) => [point.join(","), frame[index]]));
const opposite = [0, 3];
const four = [0, 2, 3, 5];
for (const [canvasMode, effectMode, reverse, indices = [0, 1, 2, 3, 4, 5]] of [
    ["Canvas Paint", 5, null],
    ["Canvas Wave", 1, false],
    ["Canvas Tide", 7, null],
    ["Canvas Runway", 6, null, opposite],
    ["Canvas Blow Up", 8, null],
    ["Canvas Meteor", 9, false],
    ["Canvas Snooker", 10, null],
    ["Canvas Mixing", 11, null, opposite],
    ["Canvas Ping Pong", 12, null],
    ["Canvas River", 15, false, opposite],
    ["Canvas Hourglass", 16, null, four],
    ["Canvas Electric Current", 17, null, four],
]) {
    sampledPoints.length = 0;
    initialize(canvasMode);
    advance();
    p.Render();
    payload = JSON.parse(lightingRequests().at(-1).body);
    assert.equal(payload.Mode, effectMode, canvasMode);
    assert.deepEqual(sampledPoints, indices.map(i => ringPositions[i]), canvasMode);
    assert.deepEqual(payload.Setting.Colors.map(({R, G, B}) => [R, G, B]), indices.map(i => frame[i]));
    assert.equal(payload.Setting.Brightness, 100);
    assert.equal(payload.Setting.Speed, 75);
    assert.equal(payload.Setting.IsReverseDirection, reverse);
}

initialize("Canvas Paint");
advance();
p.Render();
const changedLast = [254, 1, 128];
canvasPixels.set(ringPositions.at(-1).join(","), changedLast);
advance(49);
p.Render();
assert.equal(lightingRequests().length, 1, "Canvas Paint writes must be limited to 20 Hz");
advance(1);
p.Render();
assert.equal(lightingRequests().length, 2, "changing only the last LED must send a full frame");
payload = JSON.parse(lightingRequests().at(-1).body);
assert.equal(payload.Setting.Colors.length, 6);
assert.deepEqual(payload.Setting.Colors.slice(0, -1).map(({R, G, B}) => [R, G, B]), frame.slice(0, -1));
assert.deepEqual((({R, G, B}) => [R, G, B])(payload.Setting.Colors.at(-1)), changedLast);
advance();
p.Render();
assert.equal(lightingRequests().length, 2, "an unchanged six-point frame must be deduplicated");

canvasPixels = null;
canvasColor = [5, 6, 7];
RingMode = "Canvas";
advance();
p.Render();
payload = JSON.parse(lightingRequests().at(-1).body);
assert.equal(payload.Setting.Colors.length, 1, "switching back to Canvas must restore one-color output");
assert.deepEqual((({R, G, B}) => [R, G, B])(payload.Setting.Colors[0]), canvasColor);
assert.equal(payload.Setting.Brightness, 100);
assert.equal(payload.Setting.Speed, null);
assert.equal(payload.Setting.IsReverseDirection, null);

initialize("Canvas");
canvasColor = [12, 34, 56];
advance();
p.Render();
assert.equal(lightingRequests().length, 1);
canvasColor = [90, 80, 70];
advance(49);
p.Render();
assert.equal(lightingRequests().length, 1, "Canvas defaults to at most 20 Hz");
advance(1);
p.Render();
assert.equal(lightingRequests().length, 2);
advance();
p.Render();
assert.equal(lightingRequests().length, 2, "unchanged canvas color must be deduplicated");

advance(1000);
p.Render();
assert.equal(lightingRequests().length, 3, "refresh unchanged static color after two seconds");
assert.equal(lightingRequests()[2].body, lightingRequests()[1].body);
assert.equal(requests.length, 4, "keep the existing controller path");
assert.doesNotMatch(logs.at(-1), /Canvas unchanged/);

// A real change replaces the previous color and starts a fresh interval.
initialize("Canvas");
show(blue, 50);
show(red, 1900);
show(red, 100);
assert.equal(lightingRequests().length, 2);
show(red, 1900);
assert.equal(lightingRequests().length, 3);
assert.equal(lightingRequests()[2].body, lightingRequests()[1].body);
show([0,0,0], 50);
show([0,0,0], 2000);
assert.equal(lightingRequests().length, 5);
assert.equal(lightingRequests()[4].body, lightingRequests()[3].body);
globalThis.CanvasRefresh = 0;
show([0,0,0], 60000);
assert.equal(lightingRequests().length, 5);
globalThis.CanvasRefresh = "1";
show(blue, 50);
show(blue, 1000);
assert.equal(lightingRequests().length, 7);
RingMode = "Paused";
show(blue, 5000);
assert.equal(lightingRequests().length, 7);

for (const timing of ["Live", "Effect step", "Full cycle"]) {
    globalThis.PaletteTiming = timing;
    for (const name of parameters[0].values.filter(x => !["Paused", "Canvas"].includes(x))) {
        initialize(name);
        show(blue, 50);
        for (let i=0; i<30; i++) show(blue, 1000);
        assert.equal(lightingRequests().length, 1, name + " must never restart on refresh");
    }
}
globalThis.CanvasRefresh = 2;
globalThis.PaletteTiming = "Live";
initialize("Canvas");
deferLighting = true;
show(blue, 100);
show(blue, 2500);
assert.equal(lightingRequests().length, 1);
lightingRequests()[0].complete(200, "true");
show(blue, 1950);
assert.equal(lightingRequests().length, 1);
show(blue, 50);
assert.equal(lightingRequests().length, 2);
p.Shutdown();

// A delayed lighting reply drops intermediate frames. No stale color replay.
initialize("Canvas Wave");
deferLighting = true;
for (let i = 0; i < 10; i++) {
    canvasColor = [i, 0, 0];
    advance(50);
    p.Render();
}
assert.equal(lightingRequests().length, 1);
lightingRequests()[0].complete(200, "true");
p.Render();
assert.equal(lightingRequests().length, 2);
assert.equal(JSON.parse(lightingRequests()[1].body).Setting.Colors[0].R, 9);
p.Shutdown();

for (const [mode, fps, expected] of [["Canvas Wave",20,20], ["Canvas Tide",10,10], ["Canvas Paint",2,2]]) {
    initialize(mode);
    globalThis.CanvasFPS = fps;
    for (let t = 0; t < 1000; t += 10) {
        canvasPixels = new Map(ringPositions.map(([x, y], i) => [[x,y].join(","), [t / 10, i * 40, 0]]));
        advance(10);
        p.Render();
    }
    assert.equal(lightingRequests().length, expected);
    for (const request of lightingRequests()) {
        const colors = JSON.parse(request.body).Setting.Colors;
        assert.deepEqual(colors.map(c => c.G), [0,40,80,120,160,200]);
    }
    canvasPixels = null;
}
globalThis.CanvasFPS = 20;

for (const [mode, id] of [["Prism Wave", 1], ["Aurora Tide", 7]]) {
    initialize(mode);
    for (const sample of [[255,0,0], [0,128,0], [0,0,200], [90,90,90], [0,0,0]]) {
        canvasColor = sample;
        advance(50);
        p.Render();
        const body = JSON.parse(lightingRequests().at(-1).body);
        assert.equal(body.Mode, id);
        const palette = body.Setting.Colors.map(({R,G,B}) => [R,G,B]);
        assert.equal(palette.length, 6);
        for (const pixel of palette) assert.equal(Math.max(...pixel), Math.max(...sample));
        if (sample.some(Boolean)) assert.equal(new Set(palette.map(String)).size, 6);
        if (sample.includes(255) || sample.includes(128) || sample.includes(200)) {
            assert.deepEqual(palette[mode === "Prism Wave" ? 0 : 2], sample);
        }
    }
    advance(1000);
    p.Render();
    assert.equal(lightingRequests().length, 5);
}

// A settings endpoint can return a numeric code or a settings object on HTTP 200.
for (const reply of ["1", '{"Mode":2}', '"OK"', "true", ""]) {
    initialize("Canvas");
    canvasColor = [0,255,255];
    lightingReply = reply;
    advance();
    p.Render();
    RingMode = "Canvas";
    for (const sample of [[255, 0, 0], [0, 0, 255], [0, 255, 0]]) {
        canvasColor = sample;
        advance(550);
        p.Render();
    }
    const colors = lightingRequests().map(req => {
        const {R, G, B} = JSON.parse(req.body).Setting.Colors[0];
        return [R, G, B];
    });
    assert.deepEqual(colors, [[0,255,255], [255,0,0], [0,0,255], [0,255,0]], reply);
}

for (const reply of ["false", "0", "null", '{"Success":false}', '{"error":"busy"}']) {
    initialize("Canvas");
    lightingReply = reply;
    advance();
    p.Render();
    canvasColor = [1,2,3];
    advance();
    p.Render();
    assert.equal(lightingRequests().length, 1);
    assert.match(logs.at(-1), /rejected/);
    canvasColor = [0,255,0];
}

for (const candidateControllers of [
    {},
    {
        [path]: 17104896,
        ["\\\\?\\usb#vid_1cbe&pid_a068#other#{guid}"]: 17104896,
    },
]) {
    initialize("Canvas");
    controllers = candidateControllers;
    advance();
    p.Render();
    assert.equal(lightingRequests().length, 0, "missing or ambiguous targets must not be written");
}

initialize("Canvas Paint");
controllers = {
    [path]: 17104896,
    ["\\\\?\\usb#vid_1cbe&pid_a068#second#{guid}"]: 17104896,
};
canvasPixels = new Map(ringPositions.map((point, index) => [point.join(","), frame[index]]));
advance();
p.Render();
assert.equal(lightingRequests().length, 0, "Canvas Paint must not write to an ambiguous target");

initialize("Canvas Paint");
canvasPixels.set(ringPositions.at(-1).join(","), [NaN, 0, 0]);
advance();
p.Render();
assert.equal(lightingRequests().length, 0, "an invalid six-point sample must not be written");
advance();
p.Render();
assert.equal(lightingRequests().length, 0, "an invalid six-point sample must stop later writes");
canvasPixels = null;

initialize("Canvas");
discoveryStatus = 503;
advance();
p.Render();
advance();
p.Render();
assert.equal(lightingRequests().length, 0, "failed discovery must stop writes");

initialize("Canvas");
lightingReply = "false";
advance();
p.Render();
canvasColor = [1, 2, 3];
advance();
p.Render();
assert.equal(lightingRequests().length, 1, "a rejected write must stop later writes");

initialize("Canvas");
deferDiscovery = true;
advance();
p.Render();
const pausedDiscovery = requests.at(-1);
RingMode = "Paused";
advance();
p.Render();
assert.equal(pausedDiscovery.aborted, true);
pausedDiscovery.complete(200, JSON.stringify({[path]: 17104896}));
assert.equal(lightingRequests().length, 0, "pausing during discovery must prevent writes");

initialize("Canvas");
deferDiscovery = true;
advance();
p.Render();
const shutdownDiscovery = requests.at(-1);
p.Shutdown();
assert.equal(shutdownDiscovery.aborted, true);
shutdownDiscovery.complete(200, JSON.stringify({[path]: 17104896}));
advance();
p.Render();
assert.equal(lightingRequests().length, 0, "shutdown must prevent writes");

for (const request of requests) {
    assert.equal(request.method, "POST");
    assert.equal(request.async, true);
}

for (const name of ["Test cyan once", "Test Wave once", "invalid"]) {
    initialize(name);
    advance();
    p.Render();
    assert.equal(requests.length, 0, "obsolete saved modes must stay idle");
}

for (const [name, id, reverse] of [
    ["Rainbow", 0, false], ["Rainbow Morph", 4, null], ["Bullet Stack", 13, false],
    ["Twinkle", 14, null], ["Rainbow Wave", 18, false]
]) {
    initialize("Native " + name);
    sampledPoints.length = 0;
    show(red, 1000);
    show(blue, 5000);
    assert.equal(sampledPoints.length, 0);
    assert.equal(lightingRequests().length, 1);
    assert.deepEqual(JSON.parse(lightingRequests()[0].body), {
        IgnoreApply: false, Mode: id,
        Setting: {Colors: null, Brightness: 100, Speed: 75, IsReverseDirection: reverse}
    });
}
initialize("Canvas Breathing");
show(red, 1000);
const breathing = JSON.parse(lightingRequests()[0].body);
assert.equal(breathing.Mode, 3);
assert.equal(breathing.Setting.Speed, 75);
assert.equal(breathing.Setting.Colors.length, 1);
assert.equal(breathing.Setting.Colors[0].R, 255);

initialize("Canvas");
discoveryStatus = 0;
show(red, 10);
show(blue, 1999);
assert.equal(requests.length, 1);
discoveryStatus = 200;
show(green, 1);
assert.equal(lightingRequests().length, 1);
assert.equal(JSON.parse(lightingRequests()[0].body).Setting.Colors[0].G, 255);
lightingStatus = 503;
show(red, 100);
lightingStatus = 200;
show(blue, 2000);
assert.equal(requests.filter(req => req.url.endsWith("SyncControllerList")).length, 3);
assert.equal(JSON.parse(lightingRequests().at(-1).body).Setting.Colors[0].B, 255);

initialize("Canvas");
deferLighting = true;
show(red, 100);
const stale = lightingRequests()[0];
show(red, 4000);
assert.ok(stale.aborted);
stale.complete(200, "true");
deferLighting = false;
show(red, 2000);
assert.equal(lightingRequests().length, 2, "timeout must rediscover and restore the current color");
initialize("Canvas");
controllers = {};
show(red, 100);
RingMode = "Paused";
show(red, 10000);
assert.equal(requests.length, 1, "pause cancels pending recovery");

initialize("Canvas");
controllers = {};
show(red, 100);
for (const delay of [2000, 5000, 10000, 30000, 30000]) {
    const attempts = requests.length;
    show(red, delay - 1);
    assert.equal(requests.length, attempts);
    show(red, 1);
    assert.equal(requests.length, attempts + 1);
}
controllers = {[path]: 17104896};
show(blue, 30000);
assert.equal(lightingRequests().length, 1);

assert.equal(globalThis.EffectSpeed, "75");
const speeds = parameters.find(p => p.property === "EffectSpeed").values;
assert.deepEqual(speeds, ["0", "25", "50", "75", "100"]);
globalThis.PaletteTiming = "Full cycle";
for (const name of parameters[0].values.filter(x => x !== "Paused")) {
    initialize(name);
    globalThis.EffectSpeed = "75";
    show(blue, 100);
    globalThis.EffectSpeed = "25";
    show(blue, 100);
    show(blue, 100);
    const actual = lightingRequests().map(r => JSON.parse(r.body).Setting.Speed);
    assert.deepEqual(actual, name === "Canvas" ? [null] : [75,25], name);
}
globalThis.PaletteTiming = "Effect step";
for (const [speed, tick] of [["0",77],["25",66],["50",55],["75",44],["100",33]]) {
    initialize("Canvas Snooker");
    globalThis.EffectSpeed = speed;
    show(blue, 100);
    assert.equal(JSON.parse(lightingRequests()[0].body).Setting.Speed, Number(speed));
    show(red, tick * 32 - 50);
    assert.equal(lightingRequests().length, 1);
    show(red, 50);
    assert.equal(lightingRequests().length, 2);
}
initialize("Native Rainbow");
globalThis.EffectSpeed = "75";
deferLighting = true;
show(blue, 100);
globalThis.EffectSpeed = "25";
show(blue, 100);
assert.equal(lightingRequests().length, 1);
globalThis.EffectSpeed = "100";
lightingRequests()[0].complete(200, "true");
deferLighting = false;
show(blue, 100);
assert.deepEqual(lightingRequests().map(r=>JSON.parse(r.body).Setting.Speed), [75,100]);
initialize("Canvas Snooker");
globalThis.EffectSpeed = "bad";
show(blue, 100);
assert.equal(JSON.parse(lightingRequests()[0].body).Setting.Speed,75);

console.log("PASS speed changes, Snooker timing, 19 modes, generated palettes, recovery, timing, filtering, blackout, throttle, deduplication, target safety, cancellation, shutdown");
