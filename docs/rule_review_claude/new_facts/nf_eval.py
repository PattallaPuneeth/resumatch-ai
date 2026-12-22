import collections,random,sys
exec(open('newfacts_test.py').read().split("if __name__")[0])
def eng(o,r):
    reqs=r['requirements_checked']; core=[q for q in reqs if q.get('core')]
    return dict(core_none=sum(q['evidence_level']=='none' for q in core),close=sum(q['evidence_level']=='none' and bool(q.get('close_skill')) for q in core))
D=[(o,r,feats(o,r,nf),eng(o,r)) for o,r,nf in rows]
RULES={
 'RA lenient No->Pot: currently in an adjacent active technical role AND a missing core has a close skill':('non_strict','No Fit','Potential Fit',lambda f,e:f['adj'] is True and f['cur'] is True and e['close']>=1),
 'RB lenient Good->Pot: 3+ required items missing':('non_strict','Good Fit','Potential Fit',lambda f,e:f['musts_missing']>=3),
 'RC strict Pot->No: 60%+ of required items missing':('strict','Potential Fit','No Fit',lambda f,e:f['musts_frac']>=0.6),
}
def apply(name_set,data):
    out={}
    for o,r,f,e in data:
        s,l=r['strict'],r['non_strict']
        for n in name_set:
            ek,base,to,pred=RULES[n]
            cur=s if ek=='strict' else l
            if cur==base and pred(f,e):
                if ek=='strict': s=to
                else: l=to
        if RANK[l]<RANK[s]: l=s
        out[o['pair_id']]=(s,l)
    return out
def score(out,sub):
    return sum(out[o['pair_id']][0]==o['owner_strict'] for o,_,_,_ in sub),sum(out[o['pair_id']][1]==o['owner_lenient'] for o,_,_,_ in sub)
if __name__=='__main__':
    base=apply([],D); sealed=[d for d in D if d[0]['set'].endswith('sealed_unseen')]; tun=[d for d in D if not d[0]['set'].endswith('sealed_unseen')]
    groups=sorted({d[0]['job_group'] for d in D})
    for name in list(RULES)+['ALL3']:
        names=list(RULES) if name=='ALL3' else [name]; new=apply(names,D)
        chg=[(o,base[o['pair_id']],new[o['pair_id']]) for o,_,_,_ in D if base[o['pair_id']]!=new[o['pair_id']]]
        fix=brk=0; fg=set()
        for o,b,n in chg:
            for i,k in enumerate(('owner_strict','owner_lenient')):
                if b[i]!=n[i]:
                    if n[i]==o[k]: fix+=1; fg.add(o['job_group'])
                    elif b[i]==o[k]: brk+=1
        worse=[g[:12] for g in groups if sum(score(new,[d for d in D if d[0]['job_group']==g]))<sum(score(base,[d for d in D if d[0]['job_group']==g]))]
        print(f"{name[:100]}\n   fixed {fix} broken {brk} groups(fix) {len(fg)} groups worse {worse} | strict/lenient ALL {score(base,D)}->{score(new,D)} | tuning {score(base,tun)}->{score(new,tun)} | sealed60 {score(base,sealed)}->{score(new,sealed)}")
