"""The radar is a pure projection: real IDs, authoritative counts and finite poses."""
import copy
import json
import shutil
import subprocess
import unittest
from pathlib import Path

from beijing_emit.model import evaluate
from beijing_emit.scenarios import get_scenarios


ROOT = Path(__file__).resolve().parents[1]
NODE_SETUP = r"""
import assert from 'node:assert/strict';
let chunks=[];for await(const c of process.stdin)chunks.push(c);
const p=JSON.parse(Buffer.concat(chunks));
const playback='data:text/javascript;base64,'+Buffer.from(p.playback).toString('base64');
const source=p.source.replace("from '/playback.js'",`from '${playback}'`);
const {radarFrame,radarMarkup,periodFlights}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const deepFreeze=x=>{if(x&&typeof x==='object'){Object.freeze(x);for(const v of Object.values(x))deepFreeze(v);}return x;};
"""


@unittest.skipUnless(shutil.which('node'), 'Node is needed for radar presentation checks.')
class RadarViewTests(unittest.TestCase):
    def node(self, script, **payload):
        payload['source'] = (ROOT / 'web/simulation-view.js').read_text(encoding='utf-8')
        payload['playback'] = (ROOT / 'web/playback.js').read_text(encoding='utf-8')
        return subprocess.run(
            ['node', '--input-type=module', '-e', NODE_SETUP + script],
            input=json.dumps(payload), text=True, encoding='utf-8', capture_output=True,
            check=True, timeout=30,
        )

    def test_frozen_evidence_only_real_unique_ids_and_exact_current_period_count(self):
        bundles = [json.loads(path.read_text(encoding='utf-8')) for path in
                   (ROOT / 'evidence/review-2026-10-15').glob('run-*.json')]
        self.assertTrue(bundles)
        self.node(r"""
for(const b of p.bundles){deepFreeze(b);const s=b.scenario;
  for(const r of b.results){if(r.status!=='ok')continue;
    const ids=new Set(r.flights.map(f=>f.id));
    for(const ledger of r.periods)for(const offset of [0,s.tau/2,s.tau-1e-6]){
      const time=ledger.period*s.tau+offset;
      for(const selected of [null,r.flights.at(-1)?.id]){
        const view=radarFrame(s,r,ledger,time,selected);
        assert.equal(view.completed,r.flights.filter(f=>f.period===ledger.period&&f.ctot<=time).length);
        assert.equal(view.capacity,ledger.capacity);
        assert.equal(new Set(view.planes.map(f=>f.id)).size,view.planes.length);
        for(const pose of view.planes){assert(ids.has(pose.id));assert.equal(pose.flight,r.flights.find(f=>f.id===pose.id));
          for(const key of ['x','y','angle','progress','opacity'])assert(Number.isFinite(pose[key]));
          assert(pose.progress>=0&&pose.progress<=1);assert(pose.opacity>=0&&pose.opacity<=1);
        }
        const html=radarMarkup(s,r,ledger,time,selected,String);
        assert(!/NaN|Infinity/.test(html));
        assert.equal((html.match(/data-radar-flight=/g)||[]).length,view.planes.length);
      }
    }
  }
}
""", bundles=bundles)

    def test_empty_closed_and_four_corridor_cases_remain_finite(self):
        original = get_scenarios()[1]
        empty = copy.deepcopy(original)
        empty['flights'] = []
        closed = copy.deepcopy(original)
        closed['capacities'] = [0]
        four = copy.deepcopy(next(s for s in get_scenarios() if len(s['corridors']) == 4))
        cases = [
            {'scenario': empty, 'result': evaluate(empty, [[1], [2]], 'test-empty')},
            {'scenario': closed, 'result': evaluate(closed, [[0], [0]], 'test-closed')},
            {'scenario': four, 'result': evaluate(four, [[0] * len(four['capacities']) for _ in four['corridors']], 'test-four-closed')},
        ]
        self.node(r"""
for(const b of p.cases){deepFreeze(b);const s=b.scenario,r=b.result;
  for(const ledger of r.periods){const view=radarFrame(s,r,ledger,ledger.period*s.tau,null);
    assert.equal(view.lanes.length,s.corridors.length);
    assert(view.lanes.every(lane=>lane.points.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y))));
    assert(!/NaN|Infinity/.test(radarMarkup(s,r,ledger,ledger.period*s.tau,null,String)));
  }
}
assert.equal(radarFrame(p.cases[0].scenario,p.cases[0].result,p.cases[0].result.periods[0],0,null).planes.length,0);
assert.equal(radarFrame(p.cases[1].scenario,p.cases[1].result,p.cases[1].result.periods[0],0,null).completed,0);
""", cases=cases)

    def test_automatic_playback_never_respawns_a_passed_flight_or_reverses_its_path(self):
        bundles = [json.loads(path.read_text(encoding='utf-8')) for path in
                   (ROOT / 'evidence/review-2026-10-15').glob('run-*.json')]
        self.node(r"""
for(const b of p.bundles){deepFreeze(b);const s=b.scenario;
  for(const r of b.results){if(r.status!=='ok')continue;
    const previous=new Map(),departed=new Set();let lastIds=new Set();
    const end=r.periods.length*s.tau;
    for(let time=0;time<=end;time+=.5){const ledger=r.periods[Math.min(r.periods.length-1,Math.floor(time/s.tau))];
      const v=radarFrame(s,r,ledger,time,null),now=new Set(v.planes.map(q=>q.id));
      for(const id of lastIds)if(!now.has(id)&&r.flights.find(f=>f.id===id).ctot<=time)departed.add(id);
      for(const q of v.planes){assert(!departed.has(q.id),'A passed flight must not respawn: '+q.id);
        const lane=v.lanes.find(l=>l.id===q.flight.corridor),gate=lane.points.at(-1),distance=Math.hypot(q.x-gate.x,q.y-gate.y);
        const old=previous.get(q.id);if(old!==undefined)assert(distance<=old+1e-7,'Path reversed for '+q.id+' at '+time);
        previous.set(q.id,distance);
      }
      lastIds=now;
    }
  }
}
""", bundles=bundles)

    def test_selected_future_flight_keeps_its_position_when_its_etot_period_arrives(self):
        bundle = json.loads((ROOT / 'evidence/review-2026-10-15/run-huang.json').read_text(encoding='utf-8'))
        self.node(r"""
deepFreeze(p.bundle);const s=p.bundle.scenario;
for(const r of p.bundle.results){if(r.status!=='ok')continue;
  for(const id of ['BJ2101','BJ2102','BJ2103']){
    const flight=r.flights.find(f=>f.id===id);assert(flight);assert(flight.etot>=s.tau);
    let oldDistance=Infinity;
    const samples=[...Array.from({length:Math.ceil(flight.ctot*2)+1},(_,i)=>i/2),s.tau-1e-7,s.tau,flight.ctot,flight.ctot+10].sort((a,b)=>a-b);
    for(const time of samples){const ledger=r.periods[Math.min(r.periods.length-1,Math.floor(time/s.tau))];
      const view=radarFrame(s,r,ledger,time,id),pose=view.planes.find(q=>q.id===id);
      assert(pose,'A selected real flight must remain available');assert.equal(pose.flight,flight);
      const gate=view.lanes.find(lane=>lane.id===flight.corridor).points.at(-1),distance=Math.hypot(pose.x-gate.x,pose.y-gate.y);
      assert(distance<=oldDistance+1e-7,'Selected future flight reversed at '+time+': '+id);oldDistance=distance;
      if(time>=flight.ctot){assert.equal(pose.state,'assigned');assert(distance<1e-7);}
    }
  }
}
""", bundle=bundle)


if __name__ == '__main__':
    unittest.main()
