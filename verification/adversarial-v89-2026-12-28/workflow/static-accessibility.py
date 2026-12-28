import os
from lxml import html
from pathlib import Path
from collections import Counter
import json
ROOT=Path(os.environ.get('OMRL_BASELINE',Path(__file__).resolve().parents[3])).resolve()
results=[]
def named(e,ids):
 if e.get('aria-label','').strip(): return True
 if e.get('aria-labelledby') and all(i in ids for i in e.get('aria-labelledby').split()): return True
 eid=e.get('id')
 if eid and e.getroottree().xpath('//label[@for=$x]',x=eid): return True
 if e.xpath('ancestor::label[normalize-space(string(.))!=""]'): return True
 if e.tag in ('button','a') and (e.text_content().strip() or e.xpath('.//img[@alt and normalize-space(@alt)!=""]')): return True
 if e.tag=='input' and e.get('type') in ('button','submit','reset') and e.get('value'): return True
 return False
counts=Counter()
for p in sorted(ROOT.rglob('*.html')):
 if 'verification' in p.parts:continue
 doc=html.parse(str(p));ids=[x.get('id') for x in doc.xpath('//*[@id]')];idset=set(ids)
 counts['pages']+=1
 for i,n in Counter(ids).items():
  if n>1:results.append({'page':str(p.relative_to(ROOT)),'kind':'duplicate-id','id':i,'count':n})
 for e in doc.xpath('//input|//select|//textarea|//button|//a[@href]'):
  if e.get('type')=='hidden' or e.get('hidden') is not None:continue
  counts['controls']+=1
  if not named(e,idset):
   results.append({'page':str(p.relative_to(ROOT)),'kind':'no-static-name','id':e.get('id'),'tag':e.tag,'type':e.get('type'),'title':e.get('title')})
 for e in doc.xpath('//*[@tabindex]'):
  counts['tabindex']+=1
  if int(e.get('tabindex'))>0:results.append({'page':str(p.relative_to(ROOT)),'kind':'positive-tabindex','id':e.get('id')})
 for e in doc.xpath('//*[@role="button"]'):
  counts['role-button']+=1
  if e.tag not in ('button','a','input'):results.append({'page':str(p.relative_to(ROOT)),'kind':'custom-button-review','id':e.get('id'),'tag':e.tag})
 for e in doc.xpath('//img|//canvas|//*[local-name()="svg"]'):
  counts['visuals']+=1
  if e.tag=='img' and e.get('alt') is None:results.append({'page':str(p.relative_to(ROOT)),'kind':'missing-alt','id':e.get('id')})
  elif e.tag in ('canvas','svg') and not(e.get('aria-label') or e.get('aria-labelledby') or e.get('aria-hidden')=='true' or e.xpath('./title[normalize-space(text())]')):
   results.append({'page':str(p.relative_to(ROOT)),'kind':'unnamed-visual-review','id':e.get('id'),'tag':e.tag})
out={'counts':counts,'findings':results,'limits':'Static markup only; custom dynamic controls, contrast, accessible tree, focus, physical keyboards, screen readers, and responsive layout not tested. Review findings are not definitive failures.'}
Path(__file__).with_name('rerun-static-accessibility-results.json').write_text(json.dumps(out,indent=2))
print(json.dumps(out,indent=2))
