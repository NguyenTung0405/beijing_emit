"""The animation may move aircraft, but cannot move a computed CTOT.

These view-contract tests use the accepted five-flight scenario and real solver
output. Scientific regression remains in the existing independent test suites.
"""
import json
import shutil
import subprocess
import unittest
from pathlib import Path

from beijing_emit.scenarios import get_scenarios
from beijing_emit.solver import run

ROOT = Path(__file__).resolve().parents[1]


@unittest.skipUnless(shutil.which('node'), 'Node needed for view projection contracts.')
class KineticProjectionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bundle = run(get_scenarios()[1])

    def node(self, script):
        payload = {
            'playback': (ROOT / 'web/playback.js').read_text(encoding='utf-8'),
            'flights': self.bundle['results'][0]['flights'],
        }
        setup = """
import assert from 'node:assert/strict';
let input=[];for await (const part of process.stdin) input.push(part);
const payload=JSON.parse(Buffer.concat(input));
const {advanceMinutes,flightVisualState}=await import('data:text/javascript;base64,'+Buffer.from(payload.playback).toString('base64'));
"""
        completed = subprocess.run(
            ['node', '--input-type=module', '-e', setup + script],
            input=json.dumps(payload), text=True, encoding='utf-8',
            capture_output=True, check=False, timeout=20,
        )
        self.assertEqual(completed.returncode, 0, completed.stderr)

    def test_real_time_speed_pause_and_horizon_clamp(self):
        self.node("""
assert.equal(advanceMinutes(24,1000,1,120),24+1/60);
assert.equal(advanceMinutes(24,1000,30,120),24.5);
assert.equal(advanceMinutes(24,0,30,120),24,'Paused playback has no elapsed time');
assert.equal(advanceMinutes(24,-1000,30,120),24,'A stale timestamp cannot reverse time');
assert.equal(advanceMinutes(119.9,60000,30,120),120,'No automatic respawn at the horizon');
""")

    def test_all_five_aircraft_complete_at_exact_solver_ctot(self):
        self.node("""
assert.deepEqual(payload.flights.map(f=>f.id).sort(),['A01','A02','A03','B01','B02']);
const unchanged=JSON.stringify(payload.flights);
for(const f of payload.flights){
 assert.equal(flightVisualState(f,f.ctot-1e-7).state==='assigned',false,`${f.id} cannot complete early`);
 assert.equal(flightVisualState(f,f.ctot).state,'assigned',`${f.id} completes at CTOT`);
 assert.equal(flightVisualState(f,f.ctot+60).progress,1,`${f.id} cannot respawn later`);
}
assert.equal(JSON.stringify(payload.flights),unchanged,'Projection cannot edit solver flights');
""")

    def test_delayed_flight_six_minute_window_is_monotone(self):
        self.node("""
const f=payload.flights.find(f=>f.id==='A02');
assert.equal(f.etot,1);assert.equal(f.ctot,30);
assert.equal(flightVisualState(f,0).state,'future');
assert.equal(flightVisualState(f,1).state,'waiting');
assert.equal(flightVisualState(f,23.99).progress,0);
assert.equal(flightVisualState(f,24).progress,0);
assert.equal(flightVisualState(f,27).state,'moving');
assert.equal(flightVisualState(f,27).progress,.5);
let previous=0;
for(let t=24;t<30;t+=.03125){
 const visual=flightVisualState(f,t);
 assert(visual.progress>=previous&&visual.progress<1);
 assert.notEqual(visual.state,'assigned');previous=visual.progress;
}
assert.equal(flightVisualState(f,30).progress,1);
""")


if __name__ == '__main__':
    unittest.main()
