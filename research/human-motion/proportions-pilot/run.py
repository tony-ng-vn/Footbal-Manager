"""Run from repo root after sourcing cloud/env.sh. Outputs go to a fresh /tmp directory."""
import os, sys, tempfile, time, hashlib, json, shutil, warnings, platform, math
from pathlib import Path
import xml.etree.ElementTree as ET
start=time.perf_counter(),time.process_time()
assert __debug__ and sys.dont_write_bytecode
for key in ('OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','OMP_NUM_THREADS','NUMEXPR_NUM_THREADS','BLIS_NUM_THREADS','VECLIB_MAXIMUM_THREADS'):
    os.environ[key]='1'
os.sched_setaffinity(0,{min(os.sched_getaffinity(0))})
src=Path('research/body').resolve()
sys.path.insert(0,str(src))
here=Path(__file__).resolve().parent
out=Path(tempfile.mkdtemp(prefix='fm-repeat-',dir='/tmp')) if (here/'validation.json').exists() else here
if out!=here:
    for name in ['plan.txt','run.py']: shutil.copyfile(here/name,out/name)
os.chdir(out)
print(out,flush=True)
def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('plan.txt')=='bd7209116f9a6fa4398861ff360b23d549845c8b5cedd1f2d8e8fa038270349b'
def save(name,obj):
    with open(name,'x') as f: json.dump(obj,f,indent=2,allow_nan=False)
import numpy as np
import mujoco as mj
import body, evaluate as ev
from recovery import Recovery
warnings.simplefilter('error')
np.seterr(invalid='raise',over='raise',divide='raise')
warn=[]
mj.set_mju_user_warning(warn.append)
def nthreads(): return len(list(Path('/proc/self/task').iterdir()))
assert nthreads()==1
v=dict(head='f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989',python=platform.python_version(),numpy=np.__version__,mujoco=mj.mj_versionString(),threads=nthreads(),cpu=next(x.split(':')[1].strip() for x in Path('/proc/cpuinfo').read_text().splitlines() if x.startswith('model name')),sources={p:sha(src/p) for p in ['body.py','evaluate.py','player.xml','learn.py','recovery.py']},models={})
sides=['left','right']
xml=ET.parse(src/'player.xml')
a=math.hypot(.44,.04)
x=.04*math.sqrt(1-(.03/a)**2)
for side in sides:
    for parent,child,offset in [('thigh','shin',f'{x} 0 -0.47'),('shin','foot',f'{-x} 0 -0.41')]:
        node=xml.find(f".//body[@name='{side}_{parent}']")
        node.find('geom').set('fromto','0 0 0 '+offset)
        node.find(f"body[@name='{side}_{child}']").set('pos',offset)
xml.write('changed.xml')
ref=body.make_model()
d0=body.reset(ref)
assert ref.nu==27 and ref.opt.timestep==.002 and ev.FALL_HEIGHT==.65
assert np.all(ref.actuator_ctrllimited) and np.all(ref.actuator_gear[:,0]==1)
v.update(caps=ref.actuator_ctrlrange.tolist(),dt=ref.opt.timestep,gravity=ref.opt.gravity.tolist(),integrator=int(ref.opt.integrator),cone=int(ref.opt.cone))
def eq(x,y): assert np.array_equal(x,y)
def close(x,y): assert np.allclose(x,y,atol=1e-12,rtol=0)
def build(kind,mu):
    m=body.make_model() if kind=='O' else mj.MjModel.from_xml_path('changed.xml')
    ids=[m.geom(n).id for n in ('ground','left_sole','right_sole')]
    eq(m.geom_friction,ref.geom_friction)
    eq(m.geom_friction[ids,0],[.85]*3)
    m.geom_friction[ids,0]=mu
    expected=ref.geom_friction.copy()
    expected[ids,0]=mu
    eq(m.geom_friction,expected)
    for attr in ('body_mass qpos0 jnt_range jnt_axis jnt_pos dof_armature dof_damping actuator_user actuator_ctrlrange actuator_ctrllimited actuator_gear actuator_trnid geom_priority geom_solref geom_solimp geom_condim geom_type geom_contype geom_conaffinity').split():
        eq(getattr(m,attr),getattr(ref,attr))
    for attr in dir(ref.opt):
        if not attr.startswith('_') and not callable(getattr(ref.opt,attr)):
            eq(getattr(m.opt,attr),getattr(ref.opt,attr))
    close(sum(m.body_mass),75)
    d=body.reset(m)
    record=dict(mass=sum(m.body_mass),geom_mu=m.geom_friction[ids,0].tolist(),legs={})
    for side in sides:
        keys=[side+'_'+b for b in ('thigh','shin','foot')]
        h,k,f=[d.body(b).xpos for b in keys]
        close(h,d0.body(keys[0]).xpos)
        close(f,d0.body(keys[2]).xpos)
        close(k-h,[x,0,-.47] if kind=='X' else [.04,0,-.44])
        lengths=[np.linalg.norm(k-h),np.linalg.norm(f-k)]
        close(sum(lengths),2*a)
        if kind=='X': assert lengths[0]>a>lengths[1]
        sole=d.geom(side+'_sole')
        bottom=sole.xpos[2]-abs(sole.xmat[6:])@m.geom_size[sole.id]
        close(bottom,-1e-6)
        leg=dict(lengths=lengths,bottom=bottom,knee=k.tolist())
        for i,b in enumerate(keys[:2]):
            j=m.body(b).id
            g=m.body_geomadr[j]
            I=m.body_inertia[j]
            assert np.all(I>0) and I.max()*2<I.sum()
            ratio=I/ref.body_inertia[j]
            assert np.all((ratio>.75)&(ratio<1.25))
            if kind=='X': assert (I.max()-ref.body_inertia[j].max())*(1-2*i)>0
            close(m.geom_size[g,1]*2,lengths[i])
            close(m.geom_pos[g],m.body_pos[m.body(keys[i+1]).id]/2)
            axis=d.geom_xmat[g].reshape(3,3)[:,2]*lengths[i]/2
            p,q=[(h,k),(k,f)][i]
            close(d.geom_xpos[g]-axis,q)
            close(d.geom_xpos[g]+axis,p)
            leg[b]=dict(mass=m.body_mass[j],inertia=I.tolist(),ratio=ratio.tolist())
        record['legs'][side]=leg
    v['models'][kind+str(mu)]=record
    return m,ids

class Monitor:
    # Interpose only on evaluate.trial's two step calls. No state writes.
    def __init__(self,m,ids,mu,onset):
        self.ground=ids[0]
        self.feet=ids[1:]
        self.mu=mu
        self.k=-round(onset/m.opt.timestep)
        self.slip=np.zeros(2)
        self.loaded=np.zeros(2)
        self.distance=self.duration=self.cap_ratio=0.
        self.fall=None
        self.count=[0,0]
        self.J=np.empty((3,m.nv))
        self.F=np.empty(6)
        self.caps=m.actuator_ctrlrange[:,1]
        eq(self.caps,-m.actuator_ctrlrange[:,0])
        self.digest=hashlib.sha256()
    def mj_step1(self,m,d):
        mj.mj_step1(m,d)
        self.digest.update(d.qpos)
        self.digest.update(d.qvel)
        assert np.isfinite(d.qpos).all() and np.isfinite(d.qvel).all()
        if self.k>=0 and self.fall is None and d.qpos[2]<ev.FALL_HEIGHT:
            self.fall=self.k*m.opt.timestep
    def mj_step2(self,m,d):
        vel=d.qvel.copy()
        mj.mj_step2(m,d)
        self.digest.update(d.actuator_force)
        assert np.isfinite(d.qacc).all() and np.isfinite(d.actuator_force).all()
        self.cap_ratio=max(self.cap_ratio,float(np.max(abs(d.actuator_force)/self.caps)))
        assert self.cap_ratio<=1+1e-12 and not d.warning.number.any() and not warn
        speeds=[[],[]]
        for i,c in enumerate(d.contact):
            if c.geom1==self.ground: g=c.geom2
            elif c.geom2==self.ground: g=c.geom1
            else: continue
            if g not in self.feet: continue
            foot=self.feet.index(g)
            assert c.friction[0]==c.friction[1]==self.mu and c.dim>=3
            self.count[foot]+=1
            if self.k<0 or self.fall is not None or c.efc_address<0: continue
            mj.mj_contactForce(m,d,i,self.F)
            assert np.isfinite(self.F).all()
            if self.F[0]<=1e-6: continue
            # step2 has solved forces, but contact and kinematic caches still
            # describe step1. Use saved pre-integration generalized velocity.
            mj.mj_jac(m,d,self.J,None,c.pos,m.geom_bodyid[g])
            u=self.J@vel
            assert abs(c.frame[2])>.999999999
            speeds[foot].append(math.hypot(u[0],u[1]))
        dt=m.opt.timestep
        active=[]
        for i,s in enumerate(speeds):
            if s:
                active.append(sum(s)/len(s))
                self.slip[i]+=active[-1]*dt
                self.loaded[i]+=dt
        if active:
            self.distance+=dt*sum(active)/len(active)
            self.duration+=dt
        self.k+=1
cases={'Q':(0,.326)}
for key,(size,onset) in zip('ABCDE',[(17.3,.414),(27.7,.538),(31.7,.622),(36.7,.478),(42.3,.594)]):
    for sign in (-1,1): cases[key+('+' if sign>0 else '-')]=(sign*size,onset)
grips=[.85,.30]
models={(kind,mu):build(kind,mu) for kind in 'OX' for mu in grips}
print('compiled checks passed',flush=True)
def run(kind,mu,policy,key):
    m,ids=models[kind,mu]
    impulse,onset=cases[key]
    monitor=Monitor(m,ids,mu,onset)
    control=body.control if policy=='S' else Recovery(m).control
    ev.mj=monitor
    try: r=ev.trial(m,control,impulse,onset)
    finally: ev.mj=mj
    assert monitor.k==2500 and min(monitor.count)>0 and min(monitor.loaded)>0
    assert (r.state=='fell')==(monitor.fall is not None)
    assert np.isfinite(r[1:]).all() and not warn
    return dict(body=kind,mu=mu,policy=policy,case=key,Ns=impulse,onset=onset,**r._asdict(),
        fall_time=monitor.fall,slip_m=monitor.distance,slip_LR_m=monitor.slip.tolist(),
        loaded_LR_s=monitor.loaded.tolist(),any_loaded_s=monitor.duration,contact_counts_LR=monitor.count,
        checked_effective_mu=mu,max_cap_fraction=monitor.cap_ratio,trajectory_sha256=monitor.digest.hexdigest())
rows={}
with open('rows.jsonl','x') as f:
    for kind,mu in models:
        for key in cases:
            for policy in 'SR':
                row=run(kind,mu,policy,key)
                rows[kind,mu,policy,key]=row
                print(json.dumps(row,allow_nan=False),file=f,flush=True)
        print('completed',len(rows),flush=True)
assert len(rows)==88
v['replay']=[]
for idx in [('O',.85,'S','A-'),('O',.30,'R','B+'),('X',.85,'R','C-'),('X',.30,'S','E+')]:
    repeat=run(*idx)
    assert repeat==rows[idx]
    v['replay'].append(repeat)
assert not warn and nthreads()==1 and not Path('MUJOCO_LOG.TXT').exists()
v.update(warnings=warn,finite=True,runs=len(rows),max_cap_fraction=max(r['max_cap_fraction'] for r in rows.values()),wall_s=time.perf_counter()-start[0],cpu_s=time.process_time()-start[1])
save('validation.json',v)

def stable(r): return r['state']=='stable'
push=list(cases)[1:]
summary=dict(valid={},invalid={},transfer={},limitations='Five mirrored pairs per grip, one synthetic variant and stance. Shorter exposure on falls. Torque includes post-fall. No real turf calibration or match inference.')
for kind,mu in models:
    group={}
    def get(p,k): return rows[kind,mu,p,k]
    for p in 'SR':
        q=get(p,'Q')
        arows=[get(p,k) for k in push]
        means={field:sum(r[field] for r in arows)/len(arows) for field in ['slip_m','torque','any_loaded_s','peak']}
        group[p]=dict(quiet={field:q[field] for field in ['state','step',*means]},push_mean=means,
            delta_vs_quiet={field:means[field]-q[field] for field in means},
            stable=[r['case'] for r in arows if stable(r)],fell=[r['case'] for r in arows if r['state']=='fell'],
            moving=[r['case'] for r in arows if r['state']=='moving'],
            steps_cm={r['case']:round(100*r['step'],2) for r in arows if r['step']})
    label=kind+str(mu)
    if not all(stable(get(p,'Q')) for p in 'SR'):
        summary['invalid'][label]=group
        continue
    for name,p,b in [('rescues','R','S'),('losses','S','R')]:
        group[name]=[k for k in push if stable(get(p,k)) and not stable(get(b,k))]
    group['benefit']=len(group['rescues'])>len(group['losses'])
    summary['valid'][label]=group
for mu in grips:
    old,new=[summary['valid'].get(kind+str(mu)) for kind in 'OX']
    if old and new:
        diff={p:sorted(set(old[p]['stable'])-set(new[p]['stable'])) for p in 'SR'}
        diff['lost_rescues']=sorted(set(old['rescues'])-set(new['rescues']))
        summary['transfer'][str(mu)]=diff
save('summary.json',summary)
with open('SHA256SUMS','x') as f:
    for path in sorted(out.iterdir()):
        if path.name!='SHA256SUMS': print(sha(path),path.name,sep='  ',file=f)
print(v['cpu_s'],v['wall_s'],v['cpu'])

