import sys; sys.stdout.reconfigure(encoding="utf-8")
import json,re,html,pathlib,urllib.request,concurrent.futures as cf,sys
root=pathlib.Path('dev-assets/misc41/cubein') if pathlib.Path('dev-assets').exists() else pathlib.Path('cubein')
def g(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=30).read()
def one(h):
    try:
        f=root/f'{h}.json'
        if not f.exists(): f.write_bytes(g(f'https://cubein.cn/products/{h}.json'))
        p=json.loads(f.read_text(encoding='utf8'))['product']; n=0
        for i,im in enumerate(p['images'],1):
            o=root/f'{h}-{i}.jpg'
            if not o.exists(): o.write_bytes(g(im['src']+('&' if '?' in im['src'] else '?')+'width=1200'))
            n+=1
        t=re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>',' ',p['body_html'] or ''))).strip()
        return f"## {h} | {n} img | {t[:600]}"
    except Exception as e: return f'## {h} ERR {e}'
with cf.ThreadPoolExecutor(6) as ex:
    for r in ex.map(one,sys.argv[1:]): print(r)
