const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const Planner = require('../flight-planner.js');

const polygon = [
  { lat: -15.8000, lon: -47.9000 },
  { lat: -15.8000, lon: -47.8940 },
  { lat: -15.7950, lon: -47.8940 },
  { lat: -15.7950, lon: -47.9000 },
];

const plan = Planner.generateFlightPlan(polygon, {
  altitude: 120,
  speed: 11,
  lineSpacing: 50,
  buffer: 10,
  directionMode: 'auto',
  pairSpacing: 4,
});
assert(plan.areaOriginal > 300000, 'área original deve ser calculada');
assert(plan.areaBuffered > plan.areaOriginal, 'buffer deve aumentar a área');
assert(plan.waypoints.length >= 8, 'deve gerar waypoints');
assert(plan.routeDistance > 0, 'distância deve ser positiva');
assert(plan.lineCount > 0, 'deve gerar linhas');

const originalFirst = plan.waypoints[0];
const originalLast = plan.waypoints[plan.waypoints.length - 1];
const reversedPlan = Planner.reverseFlightPlan(plan);
assert(reversedPlan.routeReversed === true, 'deve marcar a rota como invertida');
assert.deepStrictEqual(
  { lat: reversedPlan.waypoints[0].lat, lon: reversedPlan.waypoints[0].lon },
  { lat: originalLast.lat, lon: originalLast.lon },
  'o último ponto deve virar o primeiro'
);
assert.deepStrictEqual(
  { lat: reversedPlan.waypoints[reversedPlan.waypoints.length - 1].lat, lon: reversedPlan.waypoints[reversedPlan.waypoints.length - 1].lon },
  { lat: originalFirst.lat, lon: originalFirst.lon },
  'o primeiro ponto deve virar o último'
);
const restoredPlan = Planner.reverseFlightPlan(reversedPlan);
assert(restoredPlan.routeReversed === false, 'deve restaurar o sentido original');

const wpml = Planner.buildWaylinesWpml(reversedPlan, { speed: 11, gimbalPitch: 0, droneEnum: 68, droneSubEnum: 0, finishAction: 'goHome' });
assert(wpml.includes('<wpml:executeHeight>120</wpml:executeHeight>'));
assert(wpml.includes('<wpml:droneEnumValue>68</wpml:droneEnumValue>'));
assert((wpml.match(/<Placemark>/g) || []).length === plan.waypoints.length);

const jszipCode = fs.readFileSync(path.join(__dirname, '../vendor/jszip/jszip.min.js'), 'utf8');
const sandbox = {
  window: {}, self: {}, globalThis: {}, setTimeout, clearTimeout, console, Blob,
  Buffer, Uint8Array, ArrayBuffer, TextEncoder, TextDecoder,
};
sandbox.window = sandbox;
sandbox.self = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(jszipCode, sandbox);
const JSZip = sandbox.JSZip;
assert(JSZip, 'JSZip deve carregar');

(async () => {
  const template = Planner.buildTemplateKml({ droneEnum: 68, droneSubEnum: 0 });
  const zip = new JSZip();
  zip.file('wpmz/template.kml', template);
  zip.file('wpmz/waylines.wpml', wpml);
  const bytes = await zip.generateAsync({ type: 'nodebuffer' });
  const loaded = await JSZip.loadAsync(bytes);
  assert(loaded.file('wpmz/template.kml'));
  assert(loaded.file('wpmz/waylines.wpml'));
  console.log(JSON.stringify({ ok: true, waypoints: plan.waypoints.length, lines: plan.lineCount, bytes: bytes.length }));
})().catch((error) => { console.error(error); process.exit(1); });
