# The narrator: "Daniel" from Cartesia, the voice of the other QB Sense videos. One recording of ../voice-script.txt, made
# in the Cartesia playground, is cut at its long pauses and every line is put on its scene.
#   python3 voice.py split <recording>   -> ../voice/lines/01.wav ...
#   python3 voice.py mix                 sound.wav + the lines -> ../sound-voice.wav, the music steps back while he talks
#   python3 voice.py script              writes ../voice-script.txt again from LINES
import os, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample_poly
R=48000; HERE=os.path.dirname(os.path.abspath(__file__)); V=os.path.join(HERE,'../voice/lines/')
# from, until (seconds: the scene the line belongs to), what he says
LINES=[
 ( 0.10, 1.58,'Heads up, quarterbacks.'),
 ( 1.66, 3.20,'Ambassadors get free access.'),
 ( 3.26, 4.80,'And earn commission.'),
 ( 4.86, 6.60,'But spots are limited.'),
 ( 7.10, 9.50,'QB Sense already has ambassadors.'),
 ( 9.70,11.10,'Now we want more.'),
 (11.26,12.76,'This spot is open.'),
 (12.90,14.42,'Quarterback training in 3D.'),
 (14.44,16.00,'Read. Decide. Throw.'),
 (16.30,18.00,'Rep QB Sense.'),
 (18.30,20.36,'Get your own code.'),
 (20.62,22.40,'Get more QBs more reps.'),
 (23.96,25.62,"Take the spot before it's gone."),
 (25.76,27.10,'Want in?'),
 (27.24,31.80,'The form is in our Instagram story. Tap the link, and apply.'),
 (32.20,36.40,'Become a QB Sense ambassador. Spots are limited. Apply now.'),
]
def name(i): return f'{V}{i+1:02d}.wav'
def load(p):
    sr,x=wavfile.read(p); x=x.astype(float)/(32768 if x.dtype==np.int16 else 1); x=x if x.ndim==1 else x.mean(1)
    if sr!=R: g=np.gcd(sr,R); x=resample_poly(x,R//g,sr//g)
    e=np.convolve(np.abs(x),np.ones(480)/480,'same'); on=np.flatnonzero(e>e.max()*.02); return x[max(0,on[0]-480):on[-1]+2400]
def script():
    open(HERE+'/../voice-script.txt','w').write('<emotion value="excited"/>'+' <break time="1.2s"/>\n'.join(t for _,_,t in LINES)+'\n')
def split(path):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',path,'-ac','1','-ar',str(R),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).astype(float)
    n=480; e=np.sqrt(np.array([(x[i:i+n]**2).mean() for i in range(0,len(x)-n,n)])); on=np.flatnonzero(e>np.percentile(e,95)*.06); gaps=sorted(((q-p,p,q) for p,q in zip(on[:-1],on[1:]) if q-p>5),reverse=True); k=len(LINES)-1
    if len(gaps)<k or (len(gaps)>k and gaps[k-1][0]<gaps[k][0]*1.15): sys.exit('cannot tell the %d lines apart; pauses (s): %s'%(len(LINES),[g[0]/100 for g in gaps[:k+4]]))
    cut=sorted((p,q) for _,p,q in gaps[:k]); starts=[on[0]]+[q for _,q in cut]; ends=[p for p,_ in cut]+[on[-1]]; os.makedirs(V,exist_ok=True)
    for i,((a,b,text),s,z) in enumerate(zip(LINES,starts,ends)):
        y=x[max(0,s*n-960):(z+1)*n+2400]; d=(z-s+1)/100; q=min(1.18,max(1,d/(b-a))); wavfile.write(name(i),R,(np.clip(y,-1,1)*32767).astype(np.int16))
        if q>1.01: subprocess.run(['ffmpeg','-v','error','-y','-i',name(i),'-af',f'atempo={q:.3f}',V+'t.wav'],check=True); os.replace(V+'t.wav',name(i))
        print(f'{i+1:2d} {d/q:.2f}s of {b-a:.2f}s, tempo {q:.2f} {"TOO LONG" if d/q>b-a+.08 else ""} {text}')
def bp(x,lo=None,hi=None): 
    s=butter(2,[lo,hi],'band',fs=R,output='sos') if lo and hi else butter(2,lo or hi,'high' if lo else 'low',fs=R,output='sos'); return sosfilt(s,x,axis=0)
def mix():
    sr,m=wavfile.read(HERE+'/../sound.wav'); m=m.astype(float)/32768; v=np.zeros(len(m))
    for i,(a,b,text) in enumerate(LINES):
        x=bp(load(name(i)),85); loud=np.sqrt((x[np.abs(x)>.01]**2).mean()); x*=.155/loud; k=.24/(np.abs(x)+1e-9); x=np.where(np.abs(x)>.24,np.sign(x)*(.24+(np.abs(x)-.24)*.45),x)   # every line equally loud, peaks held
        s=int(a*R); x=x[:len(v)-s]; n=min(480,len(x)); x[-n:]*=np.linspace(1,0,n); v[s:s+len(x)]+=x
    # the music makes room: 9 dB down while he talks, more in the band where words live
    e=np.abs(v); n=int(.03*R); e=np.convolve(e,np.ones(n)/n,'same')>.004; n=int(.16*R); g=np.convolve(e,np.ones(n)/n,'same'); g=np.clip(np.convolve(np.minimum(g*2.2,1),np.ones(n)/n,'same'),0,1)[:,None]
    words=bp(m,900,4200); y=(m-words*g*.45)*(1-g*.62)+v[:,None]*1.55
    np.clip(y,-1.6,1.6,out=y); y=np.tanh(y*1.15)/np.tanh(1.15*max(1,np.abs(y).max())); wavfile.write(HERE+'/../sound-voice.wav',R,(y/np.abs(y).max()*.94*32767).astype(np.int16))
    say_=g[:,0]>.9; q=lambda z:20*np.log10(np.sqrt((z[say_]**2).mean())+1e-9); mm=(m-words*g*.45)*(1-g*.62); print('voice over music, in the band of words: %.1f dB'%(q(bp(v*1.55,300,4200))-q(bp(mm,300,4200).mean(1))))
if __name__=='__main__':
    w=sys.argv[1]
    if w=='script': script()
    if w=='split': split(sys.argv[2])
    if w=='mix': mix()
