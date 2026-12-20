import json,collections,itertools,pickle,re
from datetime import date
from ml.scoring.two_mode import bands_from_facts,clean_facts
p=json.load(open('eval-inbox/antigravity_pack/data/pairs_pack.json',encoding='utf-8'))
AS=date(2026,6,1);ORDER=['No Fit','Potential Fit','Good Fit']

CUR=re.compile(r"(?:\d{4}|[A-Za-z]{3,9}\.?\s*\d{4}|\d{1,2}/\d{4})\s*(?:-|–|—|to|until)\s*(?:present|current|now|till date|to date|ongoing|today)",re.I)
BACH=re.compile(r"bachelor|\bb\.?\s?sc?\b|\bb\.?\s?a\b|\bb\.?\s?tech|\bb\.?\s?e\b|master|\bm\.?\s?sc?\b|\bm\.?\s?tech|\bmba\b|ph\.?d|doctor",re.I)
def jd_flags(jd):
    j=jd.lower()
    m=re.search(r"(\d{1,2})\s*\+?\s*(?:-\s*\d+\s*)?(?:months?|mos)\b",j)
    months=int(m.group(1)) if m else None
    contract=bool(re.search(r"\bcontract\b|\bc2c\b|\bw2\b|contract[- ]to[- ]hire|\btemporary\b",j))
    return dict(short_contract=int(contract and months is not None and months<=12),contract=int(contract),months=months,
                degree_req=int(bool(re.search(r"bachelor|b\.?s\.? degree|degree in|university degree",j))),
                senior=int(bool(re.search(r"\bsenior\b|\bsr\.?\b|\blead\b|\bprincipal\b|\bstaff\b|\bmanager\b",j[:300]))))
def feats(o):
    r=bands_from_facts(o['ai_facts_v5'],o['resume_text'],as_of=AS)
    F=clean_facts(o['ai_facts_v5']); reqs=r['requirements_checked']; core=[q for q in reqs if q.get('core')]; non=[q for q in reqs if not q.get('core')]
    ev=lambda L,e:sum(q['evidence_level']==e for q in L)
    y=r['years_checked']; asked=y.get('asked'); shown=y.get('shown_by_dates'); last=y.get('last_matching_job_end_year')
    f=dict(core_n=len(core),core_none=ev(core,'none'),core_ment=ev(core,'mentioned'),core_used=ev(core,'used')+ev(core,'owned'),
      nc_n=len(non),nc_none=ev(non,'none'),nc_ment=ev(non,'mentioned'),flags=len(F['quality_flags']),unver=r['unverified_quotes'],
      first_core_ment=int(bool(core) and core[0]['evidence_level']=='mentioned'),first_core_none=int(bool(core) and core[0]['evidence_level']=='none'),
      close_core_none=sum(q['evidence_level']=='none' and bool(q.get('close_skill')) for q in core),alt=sum(bool(q.get('accepted_alternative')) for q in core),
      ratio=(shown/asked if isinstance(asked,(int,float)) and asked and isinstance(shown,(int,float)) else None),
      age=(AS.year-last if isinstance(last,(int,float)) else None),role_same=F['role_same'],reqs_n=len(reqs))
    jf=jd_flags(o['jd_text']); f.update(jf)
    f['cur']=int(bool(CUR.search(o['resume_text']))); f['res_bach']=int(bool(BACH.search(o['resume_text'])))
    f['intern']=int(bool(re.search(r'\bintern(ship)?\b|\bstudent\b|\bfresher\b|entry[- ]level',o['resume_text'][:3000],re.I)))
    f['unshown']=f['core_none']+f['core_ment']+f['nc_none']+f['nc_ment']; f['nc_gap']=f['nc_none']+f['nc_ment']
    return r,f
data=[]
for o in p:
    r,f=feats(o); data.append((o,r,f))
ATOMS=[]
for k in ('core_none','core_ment','nc_none','nc_ment','flags','unver','unshown','nc_gap','close_core_none','alt'):
    for t in (1,2,3,4):
        if k in('alt','close_core_none','flags','unver') and t>2: continue
        ATOMS.append((f'{k}>={t}',lambda f,k=k,t=t:f[k]>=t))
    ATOMS.append((f'{k}==0',lambda f,k=k:f[k]==0))
for t in (0.5,0.6,0.7,0.8,0.9,1.0): ATOMS.append((f'ratio<{t}',lambda f,t=t:f['ratio'] is not None and f['ratio']<t))
for t in (2,3,4,5): ATOMS.append((f'age>={t}',lambda f,t=t:f['age'] is not None and f['age']>=t))
for t in (1,2,3): ATOMS.append((f'core_n<={t}',lambda f,t=t:f['core_n']<=t))
for t in (3,4,5): ATOMS.append((f'core_n>={t}',lambda f,t=t:f['core_n']>=t))
ATOMS+= [('cur==0',lambda f:f['cur']==0),('cur==1',lambda f:f['cur']==1),('short_contract',lambda f:f['short_contract']==1),('not_short_contract',lambda f:f['short_contract']==0),('contract',lambda f:f['contract']==1),('degree_req',lambda f:f['degree_req']==1),('res_no_bach',lambda f:f['res_bach']==0),('jd_senior',lambda f:f['senior']==1),('intern_or_entry',lambda f:f['intern']==1),('first_core_ment',lambda f:f['first_core_ment']==1),('first_core_none',lambda f:f['first_core_none']==1),('role_unknown',lambda f:f['role_same'] is None)]
pickle.dump(None,open('/dev/null','wb')) if False else None
MODES=[('strict','strict','owner_strict'),('lenient','non_strict','owner_lenient')]
groups=sorted({o['job_group'] for o in p})
res=[]
for mode,ek,ok in MODES:
    for base in ORDER:
        for to in ORDER:
            if to==base: continue
            pool=[(o,r,f) for o,r,f in data if r[ek]==base]
            if len(pool)<8: continue
            conds=[(a,) for a in ATOMS]+list(itertools.combinations(ATOMS,2))
            for c in conds:
                hit=[(o,r,f) for o,r,f in pool if all(fn(f) for _,fn in c)]
                if len(hit)<3 or len(hit)>40: continue
                sup=[x for x in hit if x[0][ok]==to]; con=[x for x in hit if x[0][ok]==base]
                oth=[x for x in hit if x[0][ok] not in (to,base)]
                if len(sup)<3 or len(con)>len(sup)/3: continue
                if len({x[0]['job_group'] for x in sup})<2: continue
                # no job group worse
                g=collections.Counter()
                for x in hit: g[x[0]['job_group']]+= (x[0][ok]==to)-(x[0][ok]==base)
                if any(v<0 for v in g.values()): continue
                sealed=sum((x[0][ok]==to)-(x[0][ok]==base) for x in hit if x[0]['set'].endswith('sealed_unseen'))
                if sealed<0: continue
                res.append(dict(mode=mode,base=base,to=to,cond=' AND '.join(n for n,_ in c),n=len(hit),sup=len(sup),con=len(con),oth=len(oth),groups=len({x[0]['job_group'] for x in sup}),sealed=sealed,net=len(sup)-len(con)-len(oth)))
res.sort(key=lambda d:(-d['net'],d['con'],d['n']))
print('candidates passing the bar:',len(res))
for mode in ('strict','lenient'):
    print('==',mode)
    seen=set()
    for d in [x for x in res if x['mode']==mode][:14]:
        print(f"  {d['base'][:3]}->{d['to'][:3]}  if {d['cond']:48} hit {d['n']:2} sup {d['sup']} con {d['con']} other {d['oth']} groups {d['groups']} sealed {d['sealed']:+d} net {d['net']:+d}")
json.dump(res,open('cands2.json','w'))
