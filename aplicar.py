import json
last=None
for l in open('/Users/errebriel/.claude/projects/-Users-errebriel-Downloads/50d5c40b-bc16-4424-ad16-404ef2d7be3f.jsonl'):
  if 'MapaDelVoto = (' not in l: continue
  try: d=json.loads(l)
  except: continue
  c=d.get('message',{}).get('content')
  if isinstance(c,list):
    for x in c:
      if x.get('type')=='tool_use' and 'MapaDelVoto = (' in x['input'].get('command',''): last=x['input']['command']
b=last.split("python3 - <<'E'\n",1)[1].split("\nE\n",1)[0]
open('aplicar.py','w').write(b);print(len(b))