"""Direct manipulation edits real inputs and preserves the preset flight records."""
import json
import shutil
import subprocess
import unittest
from pathlib import Path

from beijing_emit.scenarios import get_scenarios


ROOT = Path(__file__).resolve().parents[1]


@unittest.skipUnless(shutil.which('node'), 'Node is needed for academy control checks.')
class AcademyControlTests(unittest.TestCase):
    def test_sliders_edit_actual_inputs_preserve_records_and_reject_invalid_drafts(self):
        # Reuse the source-level DOM shim. This test does not claim browser or
        # visual acceptance; the bridge records precisely what the UI submits.
        harness = (ROOT / 'tests/dom_harness.mjs').read_text(encoding='utf-8')
        setup = harness.split("await import(moduleUrl('app.js'));", 1)[0]
        script = """
globalThis.fetch=async()=>({ok:true,json:async()=>({notes:[]})});
const {initAcademy,updateAcademy}=await import(moduleUrl('academy.js'));
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const original=JSON.stringify(config.scenario),base=freeze(config.scenario);
const state={base,current:structuredClone(base),dirty:true,bundle:null};
const submitted=[];let invalidations=0;
initAcademy({getState:()=>state,setMode(){},resetPreset(){},
  setInput(input){submitted.push(structuredClone(input));state.current=input;updateAcademy();},
  invalidateDraft(){invalidations++;state.current=null;updateAcademy();}});
updateAcademy();
const $=id=>document.getElementById(id);
const number=document.querySelector('[data-capacity="0"]');
const slider=document.querySelector('[data-capacity-slider="0"]');
assert(number);assert(slider);
assert.equal(slider.getAttribute('min'),'0');
assert.equal(slider.getAttribute('max'),String(base.corridors.reduce((sum,c)=>sum+c.normal-1,0)));
assert.equal(slider.getAttribute('step'),'1');
slider.value='2';await slider.fire('input');
assert.equal(number.value,'2');assert.deepEqual(submitted.at(-1).capacities,[2]);
assert.deepEqual(submitted.at(-1).flights,base.flights);
number.value='4';await number.fire('input');
assert.equal(slider.value,'4');assert.deepEqual(submitted.at(-1).capacities,[4]);
const count=submitted.length;
for(const invalid of ['',' ','invalid','1.5']){
  number.value=invalid;await number.fire('input');
  assert.equal(state.current,null,'Malformed drafts must invalidate the input');
  assert.equal(submitted.length,count,'Malformed drafts must never submit zero or a clamped value');
  assert.equal(slider.value,'4');
  assert.equal(number.getAttribute('aria-invalid'),'true');
}
assert.equal(invalidations,4);
number.value='2';await number.fire('input');
assert.equal(number.getAttribute('aria-invalid'),'false');
$('flight-count').value='4';await $('flight-count').fire('input');
const actual=submitted.at(-1);
assert.equal(actual.flights.length,4);assert.deepEqual(actual.capacities,[2]);
assert.deepEqual(actual.flights.map(f=>f.id),['A01','A02','B01','B02']);
for(const flight of actual.flights)assert.deepEqual(flight,base.flights.find(f=>f.id===flight.id));
state.current={...structuredClone(base),capacities:[1]};updateAcademy();
assert.equal(number.value,'1');assert.equal(slider.value,'1');
assert.equal($('flight-count').value,'5');
assert.equal(JSON.stringify(base),original,'The frozen scientific preset must remain unchanged');
"""
        payload = {
            'html': (ROOT / 'web/index.html').read_text(encoding='utf-8'),
            'modules': {name: (ROOT / 'web' / name).read_text(encoding='utf-8')
                        for name in ('academy.js', 'controls.js', 'problem.js')},
            'scenario': get_scenarios()[1],
        }
        result = subprocess.run(
            ['node', '--input-type=module', '-e', setup + script],
            input=json.dumps(payload), text=True, encoding='utf-8', capture_output=True,
            timeout=20,
        )
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == '__main__':
    unittest.main()
