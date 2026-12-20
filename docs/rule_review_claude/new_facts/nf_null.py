import collections,random,sys
exec(open('nf_eval.py').read().split(chr(10)+'if __name__==')[0])
A=[]
for k in ('short','contract','full'): A+=[(k+'==1',lambda f,k=k:f[k]==1),(k+'==0',lambda f,k=k:f[k]==0)]
A+=[('cur',lambda f:f['cur'] is True),('notcur',lambda f:f['cur'] is False),('same',lambda f:f['same'] is True),('notsame',lambda f:f['same'] is False),('adj',lambda f:f['adj'] is True),('notadj',lambda f:f['adj'] is not True)]
for t in (1,2,3): A.append((f'mm>={t}',lambda f,t=t:f['musts_missing']>=t))
for t in (0.25,0.4,0.5,0.6,0.75): A.append((f'fr>={t}',lambda f,t=t:f['musts_frac']>=t))
for t in (1,2,3): A.append((f'gap>={t}',lambda f,t=t:f['gap'] is not None and f['gap']>=t))
A.append(('resjr',lambda f:f['resj']==1)); A.append(('mm==0',lambda f:f['musts_missing']==0))
EA=[('core_none>=1',lambda e:e['core_none']>=1),('core_none>=2',lambda e:e['core_none']>=2),('close>=1',lambda e:e['close']>=1),('core_none==0',lambda e:e['core_none']==0)]
def search(D):
    n=0; hits=[]
    for mode,ek,okey in (('strict','strict','owner_strict'),('lenient','non_strict','owner_lenient')):
        for base in INV:
            pool=[d for d in D if d[1][ek]==base]
            if len(pool)<8: continue
            for to in INV:
                if to==base: continue
                cs=[((a[0],),lambda d,a=a:a[1](d[2])) for a in A]+[((a[0],b[0]),lambda d,a=a,b=b:a[1](d[2]) and b[1](d[2])) for a in A for b in A if a[0]<b[0]]+[((a[0],e[0]),lambda d,a=a,e=e:a[1](d[2]) and e[1](d[3])) for a in A for e in EA]
                for nm,fn in cs:
                    hit=[d for d in pool if fn(d)]
                    if len(hit)<3: continue
                    sup=[d for d in hit if d[0][okey]==to]; con=[d for d in hit if d[0][okey]==base]
                    if len(sup)<3 or len(con)>len(sup)/3: continue
                    if len({d[0]['job_group'] for d in sup})<3: continue
                    g=collections.Counter()
                    for d in hit: g[d[0]['job_group']]+=(d[0][okey]==to)-(d[0][okey]==base)
                    if any(v<0 for v in g.values()): continue
                    if sum((d[0][okey]==to)-(d[0][okey]==base) for d in hit if d[0]['set'].endswith('sealed_unseen'))<0: continue
                    n+=1
    return n
real=search(D); print('real facts: passing rules (3+ job groups):',real,flush=True)
random.seed(1); res=[]
for i in range(6):
    F=[d[2] for d in D]; random.shuffle(F)
    D2=[(d[0],d[1],F[j],d[3]) for j,d in enumerate(D)]
    res.append(search(D2)); print('shuffle',i+1,'passing rules:',res[-1],flush=True)
