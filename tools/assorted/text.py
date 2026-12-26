import sys; sys.stdout.reconfigure(encoding="utf-8")
import sys,re,html
t=open(sys.argv[1],encoding='utf8',errors='replace').read()
t=re.sub(r'(?s)<(script|style).*?</\1>','',t)
t=re.sub(r'<a [^>]*href="([^"]+)"[^>]*>',lambda m:' ['+m[1]+'] ' if len(sys.argv)>2 else ' ',t)
t=re.sub(r'<img[^>]*src="([^"]+)"[^>]*>',lambda m:' {IMG '+m[1]+'} ' if len(sys.argv)>2 else ' ',t)
t=html.unescape(re.sub('<[^>]+>','\n',t)); print(re.sub(r'\n\s*\n+','\n',t))
