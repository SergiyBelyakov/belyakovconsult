"""ERA5 (опади й температура 0,25°) і ERA5-Land (висота снігу 0,1°) щодня над басейном Дністра, 2000-10-31 ... 2026-10-31,
з відкритого сховища Open-Meteo на AWS (CC BY 4.0, дані Copernicus Climate Change Service). Запуск локально: спершу
python3 fetch_era5.py p; ... t; ... sd (кеш era/), потім без аргументів. Вихід daily.npz (×10 мм і °C, снігу ×1000 м)."""
import fsspec, numpy as np, time
from concurrent.futures import ThreadPoolExecutor
from omfiles import OmFileReader
# bbox lat 48..50.25, lon 22.25..27.25
def grid(res):
    la=np.arange(round((48.0+90)/res),round((50.25+90)/res)+1); lo=np.arange(round((22.25+180)/res),round((27.25+180)/res)+1); return la,lo
V={'p':('precipitation','copernicus_era5',.25),'t':('temperature_2m','copernicus_era5',.25),'sd':('snow_depth','copernicus_era5_land',.1)}
CH=504
H0=np.datetime64('2000-10-31T00','h'); H1=np.datetime64('2026-10-31T23','h')
def one(a):
    v,key=a; var,ds,res=V[v]; la,lo=grid(res)
    fs=fsspec.filesystem('s3',anon=True)
    p=f'openmeteo/data/{ds}/{var}/{key}.om'
    if not fs.exists(p): return v,key,None
    import os; c=f'era/{v}_{key}.npy'
    if os.path.exists(c): return v,key,np.load(c)
    for k in range(3):
        try:
            r=OmFileReader.from_fsspec(fs,p); a=r[la[0]:la[-1]+1,lo[0]:lo[-1]+1,:]; break
        except Exception as e:
            if k==2: raise
    np.save(c,a); print(v,key,round(time.time()-t0),flush=True); return v,key,a
jobs=[]
for v in V:
    fs=fsspec.filesystem('s3',anon=True); var,ds,_=V[v]
    yrs=[y for y in range(2000,2027) if fs.exists(f'openmeteo/data/{ds}/{var}/year_{y}.om')]
    last=yrs[-1]; jobs+=[(v,f'year_{y}') for y in yrs]
    c0=int((np.datetime64(f'{last+1}-01-01T00','h')-np.datetime64('1970-01-01T00','h')).astype(int)//CH)
    c1=int((H1-np.datetime64('1970-01-01T00','h')).astype(int)//CH)
    jobs+=[(v,f'chunk_{c}') for c in range(c0,c1+1)]
import sys; jobs=[j for j in jobs if len(sys.argv)<2 or j[0]==sys.argv[1]]; print(len(jobs)); t0=time.time()
if len(sys.argv)>1:
    with ThreadPoolExecutor(16) as ex: list(ex.map(one,jobs))
    sys.exit()
n=int((H1-H0).astype(int))+1; out={}
for v in V:
    la,lo=grid(V[v][2]); out[v]=np.full((len(la),len(lo),n),np.nan,np.float32)
with ThreadPoolExecutor(16) as ex:
    for v,key,a in ex.map(one,jobs):
        if a is None: print('missing',v,key); continue
        s=np.datetime64(key[5:]+'-01-01T00','h') if key[0]=='y' else np.datetime64(int(key[6:])*CH,'h')
        o=int((s-H0).astype(int)); i0=max(0,-o); i1=min(a.shape[2],n-o)
        if i1>i0:
            b=a[:,:,i0:i1]; cur=out[v][:,:,o+i0:o+i1]; out[v][:,:,o+i0:o+i1]=np.where(np.isfinite(b),b,cur)
print(round(time.time()-t0),'s')
d=n//24; D={}
for v in V:
    a=out[v][:,:,:d*24].reshape(*out[v].shape[:2],d,24); print(v,np.isnan(a).mean(), np.nanmean(a))
    if v=='p': D['p']=a.sum(-1)
    elif v=='t': D['tmean']=a.mean(-1);D['tmin']=a.min(-1);D['tmax']=a.max(-1)
    else: D['sd']=a.mean(-1)
q=lambda a,s: np.round(a*s).astype('int16')
np.savez_compressed('daily.npz',p=q(D['p'],10),tmean=q(D['tmean'],10),tmin=q(D['tmin'],10),tmax=q(D['tmax'],10),sd=q(D['sd'],1000),lat=-90+grid(.25)[0]*.25,lon=-180+grid(.25)[1]*.25,lat1=-90+grid(.1)[0]*.1,lon1=-180+grid(.1)[1]*.1,start='2000-10-31')
