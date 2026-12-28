import os
"""CLI lexical-input regression, unchanged public baseline versus isolated candidate."""
import json,subprocess,pathlib
D=pathlib.Path(__file__).resolve().parent; BASE=pathlib.Path(os.environ.get('OMRL_BASELINE',D.parents[2])).resolve()
CAND=D.parents[2]
root=lambda spec: '{"type":"reconstruction","spec":'+spec+'}'
valid_spec='{"variables":["x"],"terms":["1","x"],"rows":[[0,2],[1,5],[2,8],[3,11]],"trainCount":3,"maxTerms":2}'
cases=[
 ('underflow_target',root(valid_spec.replace('[0,2]','[0,1e-999]')),False),
 ('integer_rounding',root(valid_spec.replace('[1,5]','[9007199254740993,5]')),False),
 ('fraction_rounding',root(valid_spec.replace('[1,5]','[1.00000000000000001,5]')),False),
 ('negative_underflow',root(valid_spec.replace('[1,5]','[1,-1e-999]')),False),
 ('overflow',root(valid_spec.replace('[1,5]','[1,1e999]')),False),
 ('duplicate_outer_key','{"type":"enclosure","type":"reconstruction","spec":'+valid_spec+'}',False),
 ('duplicate_inner_key',root(valid_spec.replace('"trainCount":3','"trainCount":2,"trainCount":3')),False),
 ('escaped_duplicate_key',root(valid_spec.replace('"trainCount":3','"trainCount":2,"train\\u0043ount":3')),False),
 ('valid_reconstruction',root(valid_spec),True),
 ('valid_decimal_spellings',root(valid_spec.replace('[0,2]','[-0.0,2.000e+0]').replace('[1,5]','[1e0,5.0]')),True),
 ('valid_precise_number',root(valid_spec.replace('[1,5]','[1.2345678901234567,5]')),True),
 ('valid_small_number',root(valid_spec.replace('[1,5]','[1,5e-100]')),True),
 ('valid_exponent_number',root(valid_spec.replace('[1,5]','[1e100,5]')),True),
 ('exact_decimal_enclosure','{"type":"enclosure","spec":{"expression":"x","bindings":{"x":["9007199254740993","9007199254740993"]}}}',True),
 ('nested_strings_contain_numeric_tokens','{"type":"enclosure","spec":{"expression":"x+1e-999","bindings":{"x":["1","2"]}}}',True),
 ('malformed_json','{"type":"reconstruction","spec":'+valid_spec,False),
 ('nested_distinct_key_names','{"type":"enclosure","spec":{"expression":"x+y","bindings":{"x":["1","2"],"y":["1","2"]}}}',True),
 ('escaped_valid_string_key','{"type":"reconstruction","spe\\u0063":'+valid_spec+'}',True),
 ('valid_escaped_string_token','{"type":"reconstruction","spec":'+valid_spec.replace('"x"','"\\u0078"')+'}',True),
 ]
def run(where,raw):
 p=subprocess.run(['node','tools/run-research.mjs'],input=raw,capture_output=True,text=True,cwd=where)
 return {'status':p.returncode,'payload':json.loads(p.stdout)}
rows=[]
for name,raw,success in cases:
 baseline=run(BASE,raw);candidate=run(CAND,raw)
 assert candidate['payload']['ok'] is success,(name,candidate)
 assert candidate['status']==(0 if success else 1)
 if success:assert candidate==baseline,(name,'valid payload changed')
 if name=='exact_decimal_enclosure':assert candidate['payload']['result']['exactLower']=='9007199254740993'
 rows.append({'name':name,'request':raw,'expectedSuccess':success,'baseline':baseline,'candidate':candidate})
(D/'rerun-cli_guard_audit.json').write_text(json.dumps(rows,indent=2)+'\n')
print(len(rows),'lexical input regressions passed; all accepted candidate outputs identical to baseline')
