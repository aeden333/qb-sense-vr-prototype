# The narrator: the Cartesia voice "Zander" (Sonic 3.6). One recording of ../voice-script.txt is cut into its lines and
# every line is put on its scene, while the music steps back.
#   python3 voice.py <recording>     sound.wav + the recording -> ../sound-voice.wav
# For another recording, write down again where each line starts and ends in it.
import os, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
R=48000; HERE=os.path.dirname(os.path.abspath(__file__))
# at (seconds in the video), until (it may last), from and to (seconds in the recording), what he says
LINES=[
 ( 0.08, 1.60, 0.21, 1.72,'Heads up, quarterbacks.'),
 ( 1.63, 3.28, 3.19, 4.95,'Ambassadors get free access.'),
 ( 3.32, 4.80, 6.37, 7.25,'And earn commission.'),
 ( 4.86, 6.60, 8.70, 9.90,'But spots are limited.'),
 ( 7.10, 9.50,11.46,13.50,'QB Sense already has ambassadors.'),
 ( 9.66,11.10,15.09,16.08,'Now we want more.'),
 (11.24,12.60,17.75,18.61,'This spot is open.'),
 (12.70,14.36,20.16,21.90,'Quarterback training in 3D.'),
 (14.39,14.83,23.67,24.15,'Read.'),
 (14.83,15.26,24.54,25.01,'Decide.'),
 (15.27,16.00,25.52,25.82,'Throw.'),
 (16.34,18.00,27.34,28.77,'Rep QB Sense.'),
 (18.34,20.36,30.20,31.14,'Get your own code.'),
 (20.52,22.40,32.68,34.52,'Get more QBs more reps.'),
 (23.98,25.60,36.02,37.50,"Take the spot before it's gone."),
 (25.72,27.00,39.17,39.64,'Want in?'),
 (27.14,28.95,41.16,42.92,'The form is in our Instagram story.'),
 (29.02,31.60,43.26,44.65,'Tap the link, and apply.'),
 (32.12,34.10,46.30,48.19,'Become a QB Sense ambassador.'),
 (34.24,35.10,48.47,49.23,'Spots are limited.'),
 (35.20,36.30,49.47,50.16,'Apply now.'),
]
def ff(args,x=None): return np.frombuffer(subprocess.run(['ffmpeg','-v','error',*args,'-ac','1','-ar',str(R),'-f','f32le','-'],input=x,capture_output=True,check=True).stdout,np.float32).astype(float)
def cut(rec):
    x=ff(['-i',rec])
    for at,until,a,b,text in LINES:
        y=x[max(0,int((a-.05)*R)):int((b+.09)*R)].copy(); n=int(.02*R); y[:n]*=np.linspace(0,1,n); y[-n:]*=np.linspace(1,0,n); q=max(1,(b-a)/(until-at))
        if q>1.005: y=ff(['-f','f32le','-ar',str(R),'-ac','1','-i','-','-af',f'atempo={q:.4f}'],y.astype(np.float32).tobytes())
        print(f'{at:5.2f} to {at+(b-a)/q:5.2f}, tempo {q:.2f}  {text}'); yield max(0,at-.05/q),y
def bp(x,lo=None,hi=None):
    s=butter(2,[lo,hi],'band',fs=R,output='sos') if lo and hi else butter(2,lo or hi,'high' if lo else 'low',fs=R,output='sos'); return sosfilt(s,x,axis=0)
def mix(rec):
    sr,m=wavfile.read(HERE+'/../sound.wav'); m=m.astype(float)/32768; v=np.zeros(len(m))
    spans=[]
    for at,x in cut(rec):
        x=bp(x,85); loud=np.sqrt((x[np.abs(x)>.01]**2).mean()); x=x*.155/loud; k=np.abs(x); x=np.where(k>.24,np.sign(x)*(.24+(k-.24)*.45),x)   # every line equally loud, peaks held
        s=int(at*R); x=x[:len(v)-s]; v[s:s+len(x)]+=x*1.4; spans.append((s,s+len(x)))
    # the music makes room, line by line: as much as it takes for the words to stand CLEAR decibels above it, 4 dB at least and 13 at most
    CLEAR=19; words=bp(m,900,4200); m=m-words*.35*(np.convolve(np.abs(v)>.002,np.ones(4800)/4800,'same')>.05)[:,None]
    vb,mb=bp(v,300,4200),bp(m,300,4200).mean(1); level=lambda z:20*np.log10(np.sqrt((z**2).mean())+1e-9); dip=np.zeros(len(v)); snr=[]
    for a,b in spans:
        d=level(vb[a:b])-level(mb[a:b]); need=min(13,max(4,CLEAR-d)); snr.append(d+need); i,j=max(0,a-int(.05*R)),b+int(.05*R); dip[i:j]=np.maximum(dip[i:j],need)
    n=int(.09*R); w=np.hanning(n); dip=np.convolve(dip,w/w.sum(),'same'); y=m*10**(-dip/20)[:,None]+v[:,None]
    y=np.tanh(y*1.15); wavfile.write(HERE+'/../sound-voice.wav',R,(y/np.abs(y).max()*.94*32767).astype(np.int16)); print('words above the music, line by line (dB):',' '.join('%.0f'%q for q in snr))
if __name__=='__main__': mix(sys.argv[1])
