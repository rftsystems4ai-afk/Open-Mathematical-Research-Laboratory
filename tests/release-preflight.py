#!/usr/bin/env python3
"""Static HTML route, label and local-resource checks. Requires Python only."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit,unquote
import json
ROOT=Path(__file__).resolve().parents[1]
VOID={'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
class Page(HTMLParser):
    def __init__(self,text):
        super().__init__(convert_charrefs=True);self.ids=[];self.links=[];self.controls=[];self.labels=set();self.stack=[];self.images=[];self.feed(text)
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if a.get('id'):self.ids.append(a['id'])
        for attr in ('href','src'):
            if a.get(attr):self.links.append((tag,attr,a[attr]))
        if tag=='label' and a.get('for'):self.labels.add(a['for'])
        if tag in ('input','select','textarea') and a.get('type')!='hidden' and 'hidden' not in a:
            self.controls.append((a,'label' in self.stack))
        if tag=='img':self.images.append(a)
        if tag not in VOID:self.stack.append(tag)
    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs)
        if tag not in VOID:self.handle_endtag(tag)
    def handle_endtag(self,tag):
        if tag in self.stack:
            i=len(self.stack)-1-self.stack[::-1].index(tag);self.stack=self.stack[:i]
pages={p:Page(p.read_text(encoding='utf-8')) for p in ROOT.rglob('*.html')}
failures=[];external=set();local=0;anchors=0;controls=0
def fail(p,kind,value):failures.append({'page':str(p.relative_to(ROOT)),'kind':kind,'value':value})
for p,d in pages.items():
    for key,n in Counter(d.ids).items():
        if n>1:fail(p,'duplicate-id',key)
    for a,wrapped in d.controls:
        controls+=1
        if not (wrapped or a.get('aria-label') or a.get('aria-labelledby') or a.get('id') in d.labels):fail(p,'control-without-static-label',a.get('id'))
    for a in d.images:
        if 'alt' not in a:fail(p,'image-missing-alt',a.get('src'))
    for tag,attr,value in d.links:
        u=urlsplit(value)
        if u.scheme in ('http','https') or u.netloc:
            external.add(value)
            if tag!='a':fail(p,'external-runtime-resource',value)
        elif not u.scheme:
            local+=1; target=(p.parent/unquote(u.path)).resolve() if u.path else p
            if target.is_dir():target/= 'index.html'
            if not target.exists():fail(p,'missing-local-link',value)
            elif u.fragment and target in pages:
                anchors+=1
                if unquote(u.fragment) not in pages[target].ids:fail(p,'missing-fragment',value)
report={'pages':len(pages),'local_links_checked':local,'local_fragments_checked':anchors,'static_controls_checked':controls,'external_links_inventory':len(external),'failures':failures,'limits':'Static source only: not a WCAG compliance test, runtime network capture, licence clearance or live link/interaction test.'}
print(json.dumps(report,indent=2));raise SystemExit(bool(failures))
