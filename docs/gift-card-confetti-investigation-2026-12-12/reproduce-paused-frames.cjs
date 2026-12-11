// Run: node docs/gift-card-confetti-investigation-2026-12-12/reproduce-paused-frames.cjs
// Real installed canvas-confetti, simulated canvas and paused requestAnimationFrame.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
let frames = [], fills = 0;
const context = new Proxy({}, {get: (_, key) => key === 'fill' ? () => fills++ : () => {}, set: () => true});
const canvas = {width: 1280, height: 720, getContext: () => context, getBoundingClientRect: () => ({width:1280,height:720})};
const sandbox = {module:{exports:{}}, Promise, Math, Map, setTimeout, clearTimeout,
 requestAnimationFrame: cb => {frames.push(cb); return frames.length;}, cancelAnimationFrame:()=>{}};
sandbox.window = {Promise, matchMedia:()=>({matches:false}), addEventListener:()=>{},removeEventListener:()=>{}};
vm.runInNewContext(fs.readFileSync(require.resolve('canvas-confetti/src/confetti.js'),'utf8'),sandbox);
const fire = sandbox.module.exports.create(canvas, {resize:false,useWorker:false});
function burst() {
 for (const particleCount of [45,45,30]) fire({particleCount,ticks:150});
}
burst(); fire({particleCount:50,ticks:150});
// Sixty seconds of emission while no animation frames advance (stress condition).
for (let ms=500;ms<=60000;ms+=500) {
 if(ms%1500===0) burst();
 if(ms%2500===0) fire({particleCount:50,ticks:150});
}
const next=frames; frames=[]; next.forEach(cb=>cb(1000));
assert.equal(fills,6170);
fire.reset();
console.log(JSON.stringify({scenario:'60s emission with frames paused, then one rendered frame',particles_drawn_in_first_frame:fills,expected:6170,reset_called_after_probe:true},null,2));
