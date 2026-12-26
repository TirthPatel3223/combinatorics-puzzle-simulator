import sys; sys.stdout.reconfigure(encoding="utf-8")
import json,urllib.request,urllib.parse,concurrent.futures as cf,sys
def q(s):
    u='https://cubein.cn/search/suggest.json?q='+urllib.parse.quote(s)+'&resources[type]=product&resources[limit]=6'
    try:
        r=json.loads(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=25).read())
        return s,[(p['handle'],p['title'][:70]) for p in r['resources']['results']['products']]
    except Exception as e: return s,str(e)
with cf.ThreadPoolExecutor(4) as ex:
    for s,r in ex.map(q,sys.argv[1:]):
        print('##',s); [print('  ',*x) for x in r] if isinstance(r,list) else print('  ',r)
