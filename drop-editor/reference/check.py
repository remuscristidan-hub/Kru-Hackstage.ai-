import sys, json, subprocess
import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import analyze as A, flashcheck as fc
for f in sys.argv[1:]:
    ty=fc.yavg(f+'.mp4'); sw=fc.swings(ty)
    worst=max(((t,sum(1 for x in sw if t<=x<t+1)) for t in sw),key=lambda z:z[1],default=(0,0))
    E=json.load(open(f+'.json'))
    env=A.onset_env(A.audio_band(f+'.mp4','lowpass=f=120'))
    m=max(env); pk=[i*0.02 for i in range(1,len(env)-1) if env[i]>0.35*m and env[i]>=env[i-1] and env[i]>=env[i+1]]
    cuts=sorted({s['t_out'] for s in E['shots']})
    d=sorted(round((k-min(cuts,key=lambda c:abs(c-k)))*1000) for k in pk); d=[x for x in d if abs(x)<120]
    r=subprocess.run(['ffmpeg','-nostats','-i',f+'.mp4','-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr
    lu=' '.join(l.split(':')[1].strip() for l in r.splitlines() if l.strip().startswith(('I:','Peak:')))
    pr=subprocess.run(['ffprobe','-v','error','-show_entries','stream=duration','-of','csv=p=0',f+'.mp4'],capture_output=True,text=True).stdout.split()
    print(f, f"flash {worst[1]}ch@{worst[0]:.2f}", 'FAIL' if worst[1]>6 else 'ok', '| kicks', d, '|', lu, '|', pr)
    if worst[1]>6:
        win=[round(t,3) for t in sw if worst[0]-0.01<=t<worst[0]+1]
        for t in win:
            x=[x for x in E['shots'] if x['t_out']<=t+1e-6][-1]
            print('    ',t,x['i'],{k:v for k,v in x.items() if k in('s','t','fx','color','freeze','two','card','frames')})
