import json,glob,collections,itertools,re,sys
from datetime import date
from ml.scoring.two_mode import bands_from_facts
p=json.load(open('eval-inbox/antigravity_pack/data/pairs_pack.json',encoding='utf-8'))
NF={}
for f in glob.glob('../nf/out/chunk_*.json'):
    for x in json.load(open(f,encoding='utf-8')): NF[x['id']]=x
print('new facts for',len(NF),'of',len(p),'pairs')
AS=date(2026,6,1); RANK={'No Fit':0,'Potential Fit':1,'Good Fit':2}; INV=['No Fit','Potential Fit','Good Fit']
rows=[]
for o in p:
    nf=NF.get(o['pair_id'][:10])
    if not nf: continue
    r=bands_from_facts(o['ai_facts_v5'],o['resume_text'],as_of=AS)
    rows.append((o,r,nf))
def feats(o,r,nf):
    sen={'intern':0,'junior':1,'mid':2,'senior':3,'lead_or_manager':4}
    js,rs=sen.get(nf.get('jd_seniority')),sen.get(nf.get('resume_seniority'))
    t,m=nf.get('hard_musts_total') or 0,nf.get('hard_musts_missing') or 0
    return dict(eng=nf.get('engagement'),short=int(nf.get('engagement') in('contract','contract_to_hire') and (nf.get('contract_months') or 99)<=12),
      contract=int(nf.get('engagement') in('contract','contract_to_hire')),full=int(nf.get('engagement')=='full_time'),
      cur=nf.get('currently_employed'),same=nf.get('current_job_same_work'),adj=nf.get('adjacent_technical_active'),
      ten=nf.get('current_job_years'),gap=(js-rs) if js is not None and rs is not None else None,
      resj=int(rs is not None and rs<=1),musts_missing=m,musts_frac=(m/t if t else 0))
if __name__=='__main__':
    print('lenient: owner vs engine, by engagement type'); c=collections.Counter()
    for o,r,nf in rows:
        f=feats(o,r,nf); c[(f['eng'],o['owner_lenient'][:3],r['non_strict'][:3])]+=1
    for k in sorted(c,key=str): print(' ',k,c[k])
