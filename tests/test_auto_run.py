"""Automatic runs must use the latest valid input without concurrent solver calls."""
import copy
import json
import shutil
import subprocess
import unittest
from pathlib import Path

from beijing_emit.model import validate
from beijing_emit.scenarios import get_scenarios

ROOT = Path(__file__).resolve().parents[1]
NODE_SETUP = """
import assert from 'node:assert/strict';
let chunks=[];for await(const part of process.stdin)chunks.push(part);
const payload=JSON.parse(Buffer.concat(chunks));
const {createRunCoordinator,scenarioInputError,balancedCounts,deriveScenario}=await import('data:text/javascript;base64,'+Buffer.from(payload.source).toString('base64'));
const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
"""


@unittest.skipUnless(shutil.which('node'), 'Node is needed for automatic-run JS checks.')
class AutomaticRunTests(unittest.TestCase):
    def node(self, script, **payload):
        payload['source'] = (ROOT / 'web/controls.js').read_text(encoding='utf-8')
        return subprocess.run(
            ['node', '--input-type=module', '-e', NODE_SETUP + script],
            input=json.dumps(payload), text=True, encoding='utf-8', capture_output=True,
            check=True, timeout=20,
        )

    def test_debounce_serial_transport_stale_guards_and_manual_retry(self):
        self.node("""
let now=0,serial=0,timers=new Map(),calls=[],published=[],errors=[],starts=[];
const setTimer=(fn,ms)=>{const id=++serial;timers.set(id,{fn,at:now+ms});return id;};
const clearTimer=id=>timers.delete(id);
const advance=async ms=>{now+=ms;for(const [id,t] of [...timers])if(t.at<=now){timers.delete(id);t.fn();}await settle();};
const runner=createRunCoordinator({delay:550,setTimer,clearTimer,
 execute:(input,rev)=>new Promise((resolve,reject)=>calls.push({input,rev,resolve,reject})),
 onStart:(_,rev)=>starts.push(rev),onResult:(data,_,rev)=>published.push([rev,data]),onError:error=>errors.push(error.message)});
runner.invalidate(1);const first=runner.request({name:'first'},1);
await advance(300);assert.equal(calls.length,0);
runner.invalidate(2);runner.request({name:'second'},2);
await advance(300);assert.equal(calls.length,0);
runner.invalidate(3);const input={name:'latest',nested:{capacity:3}};const latest=runner.request(input,3);input.nested.capacity=999;
await advance(549);assert.equal(calls.length,0);await advance(1);
assert.equal(calls.length,1);assert.equal(calls[0].rev,3);assert.equal(calls[0].input.nested.capacity,3);
assert.equal((await first).status,'stale');
runner.invalidate(4);const replaced=runner.request({name:'replaced'},4);await advance(550);
assert.equal(calls.length,1,'Never overlap Python solver requests');
runner.invalidate(5);const fifth=runner.request({name:'fifth'},5,{immediate:true});
assert.equal((await replaced).status,'stale');assert.equal(calls.length,1);
calls[0].resolve('old-data');await settle();
assert.equal((await latest).status,'stale');assert.deepEqual(published,[]);
assert.equal(calls.length,2);assert.equal(calls[1].rev,5);
const duplicate=runner.request({name:'same-revision'},5,{immediate:true});
assert.equal(calls.length,2,'Manual flush while active must not duplicate the request');
calls[1].resolve('new-data');await settle();assert.equal((await fifth).status,'ok');assert.equal((await duplicate).status,'ok');
assert.deepEqual(published,[[5,'new-data']]);
const retry=runner.request({name:'explicit-retry'},5,{immediate:true});
assert.equal(calls.length,3,'An explicit retry after completion must compute again');
calls[2].resolve('recomputed');await retry;await settle();
runner.invalidate(6);const obsolete=runner.request({name:'obsolete'},6,{immediate:true});runner.invalidate(7);
calls[3].reject(new Error('old failure'));await obsolete;await settle();assert.deepEqual(errors,[]);
const failed=runner.request({name:'current-failure'},7,{immediate:true});calls[4].reject(new Error('current failure'));
assert.equal((await failed).status,'error');assert.deepEqual(errors,['current failure']);
runner.invalidate(8);const flushed=runner.request({name:'flush'},8);assert.equal(calls.length,5);
const flushAgain=runner.request({name:'flush'},8,{immediate:true});assert.equal(calls.length,6);
calls[5].resolve('flush-data');await flushed;await flushAgain;await advance(600);assert.equal(calls.length,6);
assert.equal(runner.state.inFlight,false);assert.equal(runner.state.queued,false);
""")

    def test_preflight_matches_backend_supported_input_domain(self):
        original = get_scenarios()[1]
        cases = get_scenarios() + [None, [], {}, 'invalid']
        changes = [
            ('profile', 'other'), ('tau', 25), ('tau', True), ('start_hour', 24),
            ('corridors', []), ('capacities', []), ('capacities', [6]),
            ('capacities', [1.5]), ('capacities', [True]), ('normal_capacity', 8),
            ('data_periods', 0), ('data_periods', 49), ('alpha', -1), ('beta', True),
            ('flights', [dict(original['flights'][0], type='X')]),
            ('flights', [dict(original['flights'][0], etot=60)]),
            ('flights', [dict(original['flights'][0], etot=True)]),
            ('flights', [dict(original['flights'][0], ordinary='1')]),
            ('flights', [dict(original['flights'][0], important=-1)]),
            ('flights', [original['flights'][0], original['flights'][0]]),
            ('flights', []), ('capacities', [0]),
        ]
        for field, value in changes:
            case = copy.deepcopy(original)
            case[field] = value
            cases.append(case)
        duplicate = copy.deepcopy(original)
        duplicate['corridors'][1]['id'] = duplicate['corridors'][0]['id']
        cases.append(duplicate)
        expected = []
        for case in cases:
            try:
                validate(case)
                expected.append(True)
            except (ValueError, TypeError, KeyError):
                expected.append(False)
        result = self.node('process.stdout.write(JSON.stringify(payload.cases.map(s=>!scenarioInputError(s))));', cases=cases)
        self.assertEqual(json.loads(result.stdout), expected)

    def test_selected_subset_and_capacity_are_the_actual_immutable_request(self):
        self.node("""
const base=payload.scenario,subset=deriveScenario(base,balancedCounts(base,4),[2]);let posted;
const runner=createRunCoordinator({execute:async input=>{posted=input;return {fresh:true};}});
runner.invalidate(1);await runner.request(subset,1,{immediate:true});
assert.equal(posted.flights.length,4);assert.deepEqual(posted.capacities,[2]);
assert.equal(new Set(posted.flights.map(f=>f.id)).size,4);
for(const f of posted.flights)assert.deepEqual(f,base.flights.find(x=>x.id===f.id));
subset.flights[0].type='H';subset.capacities[0]=3;
assert.equal(posted.flights[0].type,'L');assert.deepEqual(posted.capacities,[2]);
""", scenario=get_scenarios()[1])


if __name__ == '__main__':
    unittest.main()
