import json
D=json.load(open('/tmp/D.json'));F=D['fig']
def dump(c,fr):
    v=[(x if not isinstance(x,list) else x[fr])/100 for x in c['c']];o=0;r={}
    for p in c['p']: r[p[0]]=v[o:o+p[3]];o+=p[3]
    return ' '.join(f"{t}({round(r[t][i])},{-round(r[t][i+1])})" for t,i in (('Lnc1',0),('Lnc1',2),('Lnc0',2),('Lfc1',2),('Lfc0',2),('Anc0',0),('Anc0',2),('Anc1',2),('Afc0',2),('Afc1',2),('Tc0',2),('Tc1',2),('Ha0',0),('Do0',0),('Da0',0)) if t in r)
print('order: near hip knee ankle farknee farankle sho elb hand farelb farhand waist chest head db')
for k in F['bad']: print(k, dump(F['bad'][k],13))
for k in 'superman plank sideplank climber hamwalk thruster march deadbug revcrunch calf bridge slbridge slrdl rdl lunge split goblet w-walkout c-hipflex c-fold c-child c-quad'.split():
    c=F['clips'][k]; print(k,0,dump(c,0)); print(k,c['i'],dump(c,c['i']))
