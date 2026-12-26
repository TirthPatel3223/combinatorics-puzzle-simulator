import sys; sys.stdout.reconfigure(encoding="utf-8")
import json,sys,re,html,pathlib,urllib.request,concurrent.futures as cf
root=pathlib.Path('dev-assets/misc41'); jobs=[]
for h in (root/'handles.txt').read_text().split():
    p=json.loads((root/'json'/f'{h}.json').read_text(encoding='utf8'))['product']
    t=re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>',' ',p['body_html'] or ''))).strip()
    print(f"## {h} | {p['title']} | {p['vendor']} | {len(p['images'])} img | {[v['title'] for v in p['variants']][:6]}\n   {t[:700]}")
    for i,im in enumerate(p['images'],1): jobs.append((im['src'],root/'photos'/f'{h}-{i}.jpg'))
def get(j):
    u,f=j
    if f.exists(): return 0
    r=urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}); f.write_bytes(urllib.request.urlopen(r,timeout=30).read()); return 1
with cf.ThreadPoolExecutor(6) as ex:
    n=0
    for f in cf.as_completed([ex.submit(get,j) for j in jobs]):
        try: n+=f.result()
        except Exception as e: print('ERR',e)
print(len(jobs),'images',n,'new')
