import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source = readFileSync(new URL("./HydroShiftRing.js", import.meta.url));
const p = await import("data:text/javascript;base64," + source.toString("base64"));
const transfers = [];
let time = 0, failure = "";
Date.now = () => time;
globalThis.device = {
    color: (x,y) => [x,y,255],
    log: () => {},
    bulk_transfer(ep,data,len,timeout) {
        transfers.push([ep,data,len,timeout]);
        if (failure === "throw") throw Error("busy");
        if (failure === "timeout" && ep === 129) throw Error("timed out");
        if (failure === "short") return 2;
        return ep === 1 || failure === "empty" ? [] : [1];
    }
};
for (const spec of p.ControllableParameters()) globalThis[spec.property] = spec.default;
function tick(ms=55) { time += ms; p.Render(); }
assert.equal(p.Type(),"RAWUSB");
assert.equal(p.VendorId(),0x0416);
assert.equal(p.ProductId(),0x8051);
assert.ok(p.Validate({interface:0}) && !p.Validate({interface:1}));
assert.deepEqual(p.ConflictingProcesses(),[]);
assert.equal(new Set(p.LedPositions().map(String)).size,35);
assert.equal(p.LedNames().length,35);
p.Initialize();
tick();
assert.equal(transfers.length,0);
function verify(colors) {
    assert.equal(transfers.length,6);
    for (const pos of [0,15,30]) {
        const data = [17,pos,0,0,...colors.slice(pos,pos+15).flat()];
        data.push(...Array(64-data.length).fill(0));
        assert.deepEqual(transfers.shift(),[1,data,64,100]);
        assert.deepEqual(transfers.shift(),[129,[],64,200]);
    }
}
RingMode = "Test teal once";
tick(); tick();
verify(Array(35).fill([0,96,80]));
RingMode = "Canvas";
tick(); tick();
verify(p.LedPositions().map(([x,y])=>[x,y,255]));
ReverseRing = true;
RingOffset = 2;
tick(1);
assert.equal(transfers.length,0);
tick();
verify(Array.from({length:35},(_,i)=>[...p.LedPositions()[(37-i)%35],255]));
p.Shutdown();
RingOffset = 3;
tick();
assert.equal(transfers.length,0);
for (failure of ["throw","short"]) {
    p.Initialize();
    tick(); tick();
    assert.equal(transfers.length,1);
    transfers.length = 0;
}
for (failure of ["empty","timeout"]) {
    p.Initialize();
    tick(); tick();
    verify(Array.from({length:35},(_,i)=>[...p.LedPositions()[(38-i)%35],255]));
}
console.log("PASS identity, layout, pause, one-shot, RGB bytes, padding, rate limit, deduplication, reversal, shutdown, USB faults");
