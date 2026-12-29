# The soundtrack, made from nothing but numbers: 150 beats a minute, so a beat is 12 pictures and a bar 48.
import numpy as np, sys
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
R=48000; LEN=38.4; N=int(R*LEN); B=.4; BAR=1.6
rng=np.random.default_rng(12)
def t(d): return np.arange(int(R*d))/R
def f(x,lo=None,hi=None,o=2):
    if lo and hi: s=butter(o,[lo,hi],'band',fs=R,output='sos')
    elif lo: s=butter(o,lo,'high',fs=R,output='sos')
    else: s=butter(o,hi,'low',fs=R,output='sos')
    return sosfilt(s,x)
def noise(d): return rng.standard_normal(int(R*d))
class Bus:
    def __init__(s): s.b=np.zeros((N,2))
    def add(s,x,at,g=1.,pan=0.):
        i=int(round(at*R)); 
        if x.ndim==1: x=np.stack([x*np.cos((pan+1)*np.pi/4)*1.414,x*np.sin((pan+1)*np.pi/4)*1.414],1)
        if i<0: x=x[-i:]; i=0
        n=min(len(x),N-i)
        if n>0: s.b[i:i+n]+=x[:n]*g
drums,bass,music,fx,amb=Bus(),Bus(),Bus(),Bus(),Bus()
def fade(x,a=.003,r=.01):
    n=len(x);a=int(a*R);r=int(r*R);e=np.ones(n);e[:a]=np.linspace(0,1,a);e[-r:]*=np.linspace(1,0,r);return x*e
# ---- drums
def kick(d=.38):
    x=t(d);p=2*np.pi*np.cumsum(48+130*np.exp(-x*38))/R;return fade(np.tanh(1.8*np.sin(p))*np.exp(-x*8)+f(noise(d),2500)*np.exp(-x*260)*.35,.0005)
def snare(d=.42):
    x=t(d);s=np.sin(2*np.pi*192*x)*np.exp(-x*26)*.7+f(noise(d),900,9000)*np.exp(-x*15)*.75
    for k in (0,.011,.023): i=int(k*R);s[i:]+=(f(noise(d),1100,5200)*np.exp(-x*60))[:len(s)-i]*.45
    return fade(np.tanh(1.4*s),.0005)
def hat(d=.06,g=60): x=t(d);return fade(f(noise(d),7500)*np.exp(-x*g),.0005)
def taiko(d=1.4,p0=62):
    x=t(d);p=2*np.pi*np.cumsum(p0+55*np.exp(-x*22))/R;return fade(np.tanh(1.7*np.sin(p)*np.exp(-x*3.6)+f(noise(d),120,900)*np.exp(-x*24)*.9),.0008,.2)
def boom(d=3.2):
    x=t(d);p=2*np.pi*np.cumsum(30+75*np.exp(-x*5))/R;s=np.sin(p)*np.exp(-x*1.5)*1.2+f(noise(d),None,2400)*np.exp(-x*5)*.8+f(noise(d),2500)*np.exp(-x*9)*.35
    return fade(np.tanh(1.6*s),.0005,.4)
def clunk():
    d=.9;x=t(d);s=sum(a*np.sin(2*np.pi*fr*x+k)*np.exp(-x*q) for k,(fr,a,q) in enumerate([(148,.9,16),(311,.5,20),(587,.4,26),(1130,.32,30),(1873,.22,34),(2960,.16,42)]))
    s+=f(noise(d),300,5000)*np.exp(-x*70)*1.1; hum=sum(np.sign(np.sin(2*np.pi*100*h*x))*.05/h for h in (1,2,3))*np.exp(-x*5)*(1-np.exp(-x*30));return fade(np.tanh(1.3*(s+f(hum,200,4000)*2)),.0005,.1)
def whoosh(d,lo=300,hi=5200,peak=.7):
    n=int(R*d);x=np.linspace(0,1,n);env=np.where(x<peak,(x/peak)**2.4,((1-x)/(1-peak))**1.7);z=noise(d);out=np.zeros(n);K=24;e=np.linspace(0,n,K+1).astype(int)
    parts=[f(z,lo*(1+k*.5),lo*(1+k*.5)*2.2) for k in range(int(np.log(hi/lo)*4)+1)]
    pos=np.clip(np.where(x<peak,x/peak,(1-x)/(1-peak)+.0),0,1)*(len(parts)-1)
    for k,p in enumerate(parts): out+=p*np.clip(1-np.abs(pos-k),0,1)
    return out*env
def click(p=1800): x=t(.07);return fade(np.sin(2*np.pi*p*x)*np.exp(-x*90)+f(noise(.07),3000)*np.exp(-x*220)*.5,.0005)
def pop(): x=t(.16);p=2*np.pi*np.cumsum(420+900*(1-np.exp(-x*32)))/R;return fade(np.sin(p)*np.exp(-x*24),.001)
# ---- notes
hz=lambda m:440*2**((m-69)/12)
def saw(fr,d,det=.0): x=t(d);ph=rng.random();p=(x*fr*(1+det)+ph)%1;s=2*p-1;return s
def brass(ms,d,cut=2600,a=.012):
    x=t(d);out=np.zeros((len(x),2))
    for m in ms:
        for j,det in enumerate((-.0042,-.0015,.0017,.0045)): out[:,j%2]+=saw(hz(m),d,det)*.25
    e=np.minimum(x/a,1)*np.exp(-x*(2.6/d))
    lo=np.stack([f(out[:,c],None,cut,2) for c in (0,1)],1);hi=np.stack([f(out[:,c],None,cut*2.6,2) for c in (0,1)],1);k=np.exp(-x*7)[:,None]
    r=int(.03*R);e[-r:]*=np.linspace(1,0,r);return np.tanh(1.5*(lo*(1-k)+hi*k)*e[:,None]/np.sqrt(len(ms)))
def pad(ms,d,cut=900):
    x=t(d);out=np.zeros((len(x),2))
    for m in ms:
        for j,det in enumerate((-.005,-.002,.002,.005)): out[:,j%2]+=saw(hz(m),d,det)*.2
    e=np.clip(np.minimum(x/.35,(d-x)/.35),0,1);return np.stack([f(out[:,c],None,cut,3) for c in (0,1)],1)*e[:,None]/np.sqrt(len(ms))
def pluck(m,d=.5):
    x=t(d);s=sum(np.sin(2*np.pi*hz(m)*h*x)*np.exp(-x*(7+h*5))/h**1.15 for h in range(1,8));return fade(s*.6,.001,.05)
def sub(m,d,slide=0):
    x=t(d);fr=hz(m)*2**(slide/12*np.exp(-x*20));s=np.sin(2*np.pi*np.cumsum(fr)/R);s=np.tanh(2.3*s)*np.exp(-x*(1.1/d));return fade(s,.004,.04)
# ---- the harmony: F minor, one chord a bar
CH=[(29,[53,56,60,65]),(25,[53,56,61,65]),(32,[51,56,60,63]),(27,[51,55,58,63])]
KICKS=[]
def beat(bar,full=True,hats=True,snr=True):
    s=bar*BAR
    for k in ([0,1.5,2.75] if bar%2 else [0,.75,2.5]):
        drums.add(kick(),s+k*B,.95);KICKS.append(s+k*B)
    if snr: drums.add(snare(),s+2*B,.72)
    if hats:
        for k in range(8): drums.add(hat(.05 if k%4!=3 else .11,65 if k%4!=3 else 26),s+k*B/2,.20 if k%2 else .27,.25*(-1)**k)
        if bar%2:
            for k in range(6): drums.add(hat(.04,80),s+3*B+k*B/6,.09+.03*k,.4)
def harmony(bar,ch,stabs=True,arp=True,g=1.):
    root,ms=CH[ch%4];s=bar*BAR
    for k,d in ([(0,.62),(.75,.28),(2.5,.55)] if bar%2==0 else [(0,.62),(1.5,.4),(2.75,.45)]): bass.add(sub(root,d,5 if k else 0),s+k*B,.60*g)
    if stabs:
        for k,d,v in ((0,.55,1),(1.5,.3,.6),(3,.34,.7)): music.add(brass([m-12 for m in ms[:2]]+ms,d),s+k*B,.32*v*g)
    music.add(pad([m-12 for m in ms]+ms,BAR+.2,1000),s,.22*g)
    if arp:
        for k,i in enumerate([0,2,3,1,2,3,2,1]): music.add(pluck(ms[i]+12),s+k*B/2,.115*g,.5*np.sin(k*1.9))
# ---- the film, bar by bar
x=t(LEN); rain=np.stack([f(noise(LEN),1400,9000)*.5,f(noise(LEN),1400,9000)*.5],1); amb.b+=rain*.030
crowd=np.stack([f(noise(LEN),260,1500),f(noise(LEN),260,1500)],1); level=np.full(N,.018)
for at,g,fall in ((1.6,.05,1.2),(3.2,.09,1.4),(9.6,.05,1.2),(12.8,.045,1.4),(25.6,.12,2.4),(33.6,.13,3.2)):
    q=x-at; level+=np.where(q>0,np.exp(-q/fall)*np.minimum(q/.12,1),np.exp(q/.25)*.25*(q>-.8))*g
level*=1+.35*np.sin(2*np.pi*.37*x)*np.sin(2*np.pi*.13*x+1); amb.b+=crowd*level[:,None]*1.5
# 1. the ball comes
fx.add(taiko(1.2,58),0,.95); fx.add(taiko(1.2,66),.667,1.05); fx.add(pad([29,41,53],1.65,420),0,.8)
d=1.62;q=t(d);k=q/d; spin=np.sin(2*np.pi*np.cumsum(5+34*k**3)/R)*.5+.5; fx.add(f(noise(d),500,2600)*spin*(.05+.8*k**4),0,.55)
fx.add(whoosh(1.0,260,7000,.94),.64,.9); fx.add(f(np.sin(2*np.pi*np.cumsum(90+900*k**4)/R),60,3000)*k**3,0,.20)
# 2. the hit, then the lamps
fx.add(boom(),1.6,1.0); fx.add(clunk(),1.6,.35)
# 2a. free access, then commission: the drums are already in
for b in (1,2): beat(b); harmony(b,b-1)
fx.add(taiko(.8,64),2.0,.6); fx.add(whoosh(.45,350,6500,.88),2.80,.5); fx.add(boom(2.2),3.2,.75); fx.add(taiko(.9,58),3.2,.6); fx.add(taiko(.8,66),3.6,.7)
for k,m in enumerate((77,80,84,89,92,96)): fx.add(pluck(m,.9),3.6+k*.05,.20,(-1)**k*.5)      # a glint of gold
for k in range(14): fx.add(pluck(96+int(rng.integers(0,4))*3,.4),3.9+k*.062,.035,rng.uniform(-.8,.8))
music.add(brass([53,56,60,65,68],.7,3400),3.6,.30)
# 2b. one after the other is taken: a clock, four snatches, one left
fx.add(whoosh(.4,350,6500,.9),4.44,.45); fx.add(boom(2.0),4.8,.7); beat(3,hats=False); harmony(3,1,arp=False)
for k in range(16): fx.add(click(2500 if k%2 else 1900),4.8+k*.1,.10+.012*k,.35*(-1)**k)
fx.add(taiko(1.0,50),5.2,.85); music.add(brass([49,53,56,61,65],.8,3000),5.2,.34)
for k,q in enumerate((5.4,5.6,5.8,6.0)): fx.add(whoosh(.2,900,8000,.35),q-.05,.5,(-.6,.4,.6,-.4)[k]); fx.add(pop(),q,.32,(-.6,.4,.6,-.4)[k])
# 2c. the lamps: everything else goes quiet
S=4.8
class Later:
    def __init__(s,b): s.o=b
    def add(s,x,at,g=1.,pan=0.): s.o.add(x,at+S,g,pan)
REAL=(drums,bass,music,fx); drums,bass,music,fx=[Later(b) for b in REAL]; EARLY=list(KICKS); KICKS.clear()
for i,s in enumerate((2.0,2.4,2.8,3.2)): fx.add(clunk(),s,.62,(-.45,.45,-.7,.7)[i]); drums.add(taiko(.9,60+i*3),s,.55)
music.add(pad([41,53,56,60],1.75,700),3.2,.35)
for k in range(4): drums.add(hat(.05),3.2+k*B/1,.18)
for k in range(8): drums.add(snare(.2),4.0+k*B/4,.08+.045*k)
fx.add(whoosh(.9,300,6500,.95),3.95,.55)
# 3. more, and an open spot
fx.add(boom(2.4),4.8,.7)
for b in (3,4): beat(b); harmony(b,b-3)
# 4. the game
fx.add(whoosh(.5,400,6000,.9),7.55,.5)
for b in (5,6,7): beat(b); harmony(b,b-3)
for s in (9.6,10.4,11.2): fx.add(taiko(.7,64),s,.5); fx.add(whoosh(.24,700,6000,.5),s-.1,.35)
# 5. three things an ambassador does
EARLY+=[k+S for k in KICKS]; KICKS.clear(); S=6.4
for b in (7,8,9,10): beat(b); harmony(b,b-7)
for s in (11.2,13.2,15.6): fx.add(whoosh(.45,350,6500,.85),s-.38,.55); fx.add(taiko(.8,60),s,.45)
for i in range(8): fx.add(click(1500+rng.random()*500),13.2+(12+3*i)/30,.17,.2)
# 6. the walk: the drums stop, then everything
music.add(pad([41,48,53,56,60],1.75,520),17.6,.55); bass.add(sub(29,1.5),17.6,.45)
for i in range(4): s=17.62+i*.36; fx.add(f(noise(.16),80,700)*np.exp(-t(.16)*32),s,.8,(-1)**i*.18); fx.add(taiko(.5,52),s,.32)
fx.add(whoosh(1.45,240,8000,.97),17.78,.75)
for k in range(8): drums.add(snare(.2),18.4+k*B/4,.06+.05*k)
fx.add(boom(),19.2,1.0); fx.add(clunk(),19.2,.5)
beat(12); harmony(12,1); fx.add(taiko(.8,64),19.4,.6); fx.add(taiko(.9,54),19.8,.7)
# 7. how to apply
fx.add(whoosh(.5,350,6500,.9),20.35,.5); fx.add(taiko(.9,60),20.8,.55)
for b in (13,14,15,16): beat(b,snr=b>13); harmony(b,b-13,stabs=b>13,g=.86)
fx.add(click(1500),22.0,.5); fx.add(whoosh(.35,500,6000,.5),22.35-.05,.4); fx.add(pop(),22.95,.6)
for s in (24.0,24.8,25.6,26.4): fx.add(click(1900),s,.42); fx.add(pop(),s+.02,.22)
for k in range(8): drums.add(snare(.2),26.4+k*B/4,.05+.04*k)
fx.add(whoosh(.9,300,7500,.96),26.33,.6)
# 8. the last card
fx.add(boom(),27.2,.95); fx.add(clunk(),27.2,.4)
for b in (17,18): beat(b); harmony(b,b-17)
fx.add(taiko(.8,62),27.6,.45); fx.add(taiko(.9,54),28.4,.6); fx.add(pop(),28.8,.35)
drums.add(kick(),30.4,1);drums.add(snare(),30.4,.5);fx.add(boom(2.0),30.4,.7);music.add(brass([41,53,56,60,65],1.5,2200),30.4,.42);bass.add(sub(29,1.4),30.4,.6);music.add(pad([41,53,56,60,65],1.6,900),30.4,.3)
drums,bass,music,fx=REAL; KICKS[:]=EARLY+[k+S for k in KICKS]
# ---- a hall around it, the kick makes room, then together
def hall(d=2.4,seed=3):
    r=np.random.default_rng(seed);x=t(d);h=np.stack([f(r.standard_normal(len(x)),250,6500)*np.exp(-x*2.7) for _ in (0,1)],1);h[:int(.018*R)]=0;return h/np.sqrt((h**2).sum(0))
H=hall(); wet=lambda b:np.stack([fftconvolve(b[:,c],H[:,c])[:N] for c in (0,1)],1)
duck=np.ones(N)
for s in KICKS: i=int(s*R);n=int(.26*R);e=1-.62*np.exp(-t(.26)*13);j=min(n,N-i);duck[i:i+j]=np.minimum(duck[i:i+j],e[:j])
mix=drums.b*.9+(bass.b*.95+music.b)*duck[:,None]+fx.b*.85+amb.b+wet(drums.b)*.10+wet(music.b)*.20+wet(fx.b)*.22
mix=np.stack([f(mix[:,c],28) for c in (0,1)],1); mix/=np.abs(mix).max(); mix=np.tanh(1.45*mix)/np.tanh(1.45)
e=np.ones(N);n=int(.5*R);e[-n:]=np.linspace(1,0,n)**1.4;mix*=e[:,None]
wavfile.write(sys.argv[1],R,(mix*.89*32767).astype(np.int16)); print('peak',np.abs(mix).max(),'rms',np.sqrt((mix**2).mean()))
