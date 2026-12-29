# The narrator: the Cartesia voice "Daniel" (Sonic 3.6), as in the other QB Sense videos. One recording of ../voice-script.txt is cut into its lines and
# every line is put on its scene, while the music steps back.
#   python3 voice.py <recording> <recording of the first line>     sound.wav + both -> ../sound-voice.wav
# For another recording, write down again where each line starts and ends in it.
import os, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
R=48000; HERE=os.path.dirname(os.path.abspath(__file__))
# at (seconds in the video), until (it may last), from and to (seconds in the recording), what he says, 1: from the second recording
LINES=[
 ( 0.05, 1.50, 0.12, 1.23,'Ambassadors wanted!',1),
 ( 1.63, 3.28, 3.03, 4.62,'Ambassadors get free access.'),
 ( 3.32, 4.80, 6.23, 7.02,'And earn commission.'),
 ( 4.86, 6.60, 8.65, 9.59,'But spots are limited.'),
 ( 7.10, 9.50,11.17,13.14,'QB Sense already has ambassadors.'),
 ( 9.66,11.10,14.70,15.51,'Now we want more.'),
 (11.24,12.60,17.18,17.93,'This spot is open.'),
 (12.78,14.36,19.55,21.11,'Quarterback training in 3D.'),
 (14.52,15.10,22.83,23.17,'Read.'),
 (15.28,15.90,23.71,24.17,'Decide.'),
 (16.08,16.80,24.61,24.84,'Throw.'),
 (17.94,19.60,26.50,27.75,'Rep QB Sense.'),
 (19.94,21.96,29.38,30.14,'Get your own code.'),
 (22.12,24.00,31.71,33.34,'Get more QBs more reps.'),
 (25.58,27.20,35.03,36.34,"Take the spot before it's gone."),
 (27.32,28.60,38.05,38.40,'Want in?'),
 (28.74,30.55,40.08,41.55,'The form is in our Instagram story.'),
 (30.62,33.20,41.99,43.23,'Tap the link, and apply.'),
 (33.72,35.70,44.93,46.59,'Become a QB Sense ambassador.'),
 (35.84,36.70,46.92,47.75,'Spots are limited.'),
 (36.80,37.90,48.06,48.52,'Apply now.'),
]
def ff(args,x=None): return np.frombuffer(subprocess.run(['ffmpeg','-v','error',*args,'-ac','1','-ar',str(R),'-f','f32le','-'],input=x,capture_output=True,check=True).stdout,np.float32).astype(float)
def cut(recs):
    xs=[ff(['-i',r]) for r in recs]
    for at,until,a,b,text,*other in LINES:
        x=xs[other[0] if other else 0]; y=x[max(0,int((a-.05)*R)):int((b+.16)*R)].copy(); n=int(.02*R); y[:n]*=np.linspace(0,1,n); y[-n:]*=np.linspace(1,0,n); q=max(1,(b-a)/(until-at))
        if q>1.005: y=ff(['-f','f32le','-ar',str(R),'-ac','1','-i','-','-af',f'atempo={q:.4f}'],y.astype(np.float32).tobytes())
        print(f'{at:5.2f} to {at+(b-a)/q:5.2f}, tempo {q:.2f}  {text}'); yield max(0,at-.05/q),y
def bp(x,lo=None,hi=None):
    s=butter(2,[lo,hi],'band',fs=R,output='sos') if lo and hi else butter(2,lo or hi,'high' if lo else 'low',fs=R,output='sos'); return sosfilt(s,x,axis=0)
def mix(recs):
    sr,m=wavfile.read(HERE+'/../sound.wav'); m=m.astype(float)/32768; v=np.zeros(len(m))
    spans=[]
    for at,x in cut(recs):
        x=bp(x,85); loud=np.sqrt((x[np.abs(x)>.01]**2).mean()); x=x*.155/loud; k=np.abs(x); x=np.where(k>.24,np.sign(x)*(.24+(k-.24)*.45),x)   # every line equally loud, peaks held
        s=int(at*R); x=x[:len(v)-s]; v[s:s+len(x)]+=x*1.4; spans.append((s,s+len(x)))
    # the music makes room, line by line: as much as it takes for the words to stand CLEAR decibels above it, 4 dB at least and 13 at most;
    # more under the three lines of the offer (free access, commission, limited), which fall on the loudest drums
    CLEAR,OFFER=19,(1,2,3); words=bp(m,900,4200); m=m-words*.35*(np.convolve(np.abs(v)>.002,np.ones(4800)/4800,'same')>.05)[:,None]
    vb,mb=bp(v,300,4200),bp(m,300,4200).mean(1); level=lambda z:20*np.log10(np.sqrt((z**2).mean())+1e-9); dip=np.zeros(len(v)); snr=[]
    for k,(a,b) in enumerate(spans):
        d=level(vb[a:b])-level(mb[a:b]); more=5*(k in OFFER); need=min(13+more,max(4,CLEAR+more-d)); snr.append(d+need); i,j=max(0,a-int(.05*R)),b+int(.05*R); dip[i:j]=np.maximum(dip[i:j],need)
    n=int(.09*R); w=np.hanning(n); dip=np.convolve(dip,w/w.sum(),'same'); y=m*10**(-dip/20)[:,None]+v[:,None]
    y=np.tanh(y*1.15); wavfile.write(HERE+'/../sound-voice.wav',R,(y/np.abs(y).max()*.94*32767).astype(np.int16)); print('words above the music, line by line (dB):',' '.join('%.0f'%q for q in snr))
if __name__=='__main__': mix(sys.argv[1:])
