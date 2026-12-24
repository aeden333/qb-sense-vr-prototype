(function(){
var KEYS=QB_RESULT_KEYS;
function load(every){
  var me=localStorage.getItem('qbsense_user')||'guest',all=[];
  KEYS.forEach(function(k){
    try{
      JSON.parse(localStorage.getItem(k[0])||'[]').forEach(function(r){
        if((r.email||'guest')===me){
          if(!every&&window.QBMode&&!QBMode.keep(r))return;
          all.push({drill:drillLabel(k[1],r),date:r.date,level:r.level||1,acc:Number(r.accuracy)||0,score:QBGrades.hasScore(r)?r.score:null,parts:r.parts||null,time:r.avgTime!=null?Number(r.avgTime):null,pr:r.pressureResponse!=null?Number(r.pressureResponse):(r.pressureAtt?Number(r.pressureComp)/Number(r.pressureAtt)*100:null),concept:r.concept||'',cov:r.coverage||'',result:r.result||'',tot:Number(r.total)||0,pa:Number(r.passAtt)||0,pc:Number(r.passComp)||0,py:Number(r.passYds)||0,pt:Number(r.passTd)||0,pi:Number(r.passInt)||0,forced:Number(r.forced)||0,pAtt:Number(r.pressureAtt)||0,pComp:Number(r.pressureComp)||0});
        }
      });
    }catch(e){}
  });
  all.sort(function(a,b){return new Date(a.date)-new Date(b.date)});
  return all;
}
function avg(a){return a.length?a.reduce(function(x,y){return x+y},0)/a.length:0}
function rate(a,c,y,t,i){
  if(!a)return 0;
  function k(v){return Math.max(0,Math.min(2.375,v))}
  return (k((c/a-0.3)*5)+k((y/a-3)*0.25)+k(t/a*20)+k(2.375-i/a*25))/6*100;
}
function mk(tag,txt,attrs){
  var e=document.createElement(tag);
  if(txt!=null)e.textContent=txt;
  if(attrs)for(var k in attrs)e.setAttribute(k,attrs[k]);
  return e;
}
// Sessions with a score (3D, since 2026-12-24) and the others: never averaged together.
function scoredOf(list){return list.filter(function(a){return a.score!=null})}
function scoreOf(a){return a.score}
function accOf(a){return a.acc}
function coachFocus(list){
  var parts=QBGrades.partsOf(scoredOf(list).slice(-10));
  if(parts)return QBGrades.focus(parts);
  var gs=list.filter(function(a){return a.drill.indexOf('Game Situations')===0}).slice(-10);
  if(!gs.length)return '';
  var acc=avg(gs.map(function(a){return a.acc}));
  var ts=gs.filter(function(a){return a.time!=null}).map(function(a){return a.time});
  var t=ts.length?avg(ts):0;
  var f=gs.reduce(function(s,a){return s+a.forced},0),tot=gs.reduce(function(s,a){return s+a.tot},0);
  var fr=tot?f/tot:0;
  var pA=gs.reduce(function(s,a){return s+a.pAtt},0),pC=gs.reduce(function(s,a){return s+a.pComp},0);
  var pr=pA?pC/pA:1;
  var worst='accuracy',w=1-acc/100;
  var dt=t?t/2.0:0;if(dt-1>w){worst='decision';w=dt-1}
  if(fr>w){worst='forced';w=fr}
  if(pA&&(1-pr)>w){worst='pressure';w=1-pr}
  var tips={accuracy:'Find an open receiver before the rush gets home.',decision:'Get the ball out faster — read progression, then throw.',forced:'Do not force into coverage. Take the checkdown or throw it away.',pressure:'Under pressure, get to the quick outlet sooner.'};
  if(window.QBMode&&QBMode.now()==='7v7')tips.accuracy='Find an open receiver before the throw clock runs out.';
  return tips[worst];
}
// The average over all sessions with a score: the same number on Home and on the Progress tab.
function meanScore(all){return Math.round(avg(scoredOf(all).map(scoreOf)))}
// The score card on Home is there once the player has a session with a score.
function homeScore(all){
  var box=document.querySelector('#home .stats'),card=box&&box.querySelector('.hm-score'),on=scoredOf(all).length>0;
  if(!box)return;
  box.classList.toggle('has-score',on);
  if(!on){if(card)card.remove();return}
  if(!card){
    card=mk('div',null,{'class':'stat-card hm-score',title:'The average score of your 3D throws, out of 100.'});
    card.innerHTML='<div class="stat-top"><div><div class="label">Avg score</div><div class="stat"></div></div><div class="icon green">AVG</div></div><div class="bar"><span></span></div>';
    box.appendChild(card);
  }
  var v=meanScore(all);
  card.querySelector('.stat').textContent=v+' · '+QBGrades.letter(v)[0];
  card.querySelector('.bar span').style.width=v+'%';
}
function homeRender(){
  var cards=document.querySelectorAll('#home .stat-card');
  if(!cards.length)return;
  var all=load(),recent=all.slice(-10);
  homeScore(all);
  var prs=recent.filter(function(a){return a.pr!=null}).map(function(a){return a.pr});
  var prA=avg(prs);
  var ts=recent.filter(function(a){return a.time!=null}).map(function(a){return a.time});
  var tA=avg(ts);
  var weekAgo=Date.now()-7*864e5;
  var reps=all.filter(function(a){return new Date(a.date).getTime()>=weekAgo}).reduce(function(s,a){return s+a.tot},0);
  var ps=all.filter(function(a){return a.pa>0}).slice(-10),rt=null;
  if(ps.length){
    var A=0,C=0,Y=0,T=0,I=0;
    ps.forEach(function(a){A+=a.pa;C+=a.pc;Y+=a.py;T+=a.pt;I+=a.pi});
    rt=rate(A,C,Y,T,I);
  }
  cards.forEach(function(c){
    var lb=c.querySelector('.label'),v=c.querySelector('.stat'),b=c.querySelector('.bar span');
    if(!lb||!v)return;
    var name=lb.textContent.trim(),txt='--',w=0;
    if(name==='QB Rating'){
      c.title='NFL passer rating (0 to 158.3) from your passing stats: completions, yards, touchdowns and interceptions per attempt.';
      if(rt!==null){txt=rt.toFixed(1);w=Math.round(rt/158.3*100)}
    }
    else if(name==='Decision Time'){if(ts.length){txt=tA.toFixed(1)+'s';w=Math.max(5,Math.min(100,Math.round(100-(tA-1)*25)))}}
    else if(name==='Pressure Response'){if(prs.length){txt=Math.round(prA)+'%';w=Math.round(prA)}}
    else if(name==='Reps This Week'){txt=String(reps);w=Math.min(100,Math.round(reps/70*100))}
    else return;
    v.textContent=txt;
    if(b)b.style.width=w+'%';
  });
}
// ---- Progress tab ----------------------------------------------------------------------------
// The tab is drawn here from the saved results: a summary banner, this week's rings, the score
// chart (and an accuracy chart for the sessions without a score), a coaching tip, a tile per drill and the latest sessions.
var NS='http://www.w3.org/2000/svg';
function svgEl(tag,attrs){var e=document.createElementNS(NS,tag);for(var k in attrs)e.setAttribute(k,attrs[k]);return e}
function addStyles(){
  if(document.getElementById('pgStyles'))return;
  var css=''+
  '.pg-hero{background:linear-gradient(135deg,#0A1628 0%,#12305A 60%,#0C4660 100%);color:#fff;border-radius:16px;padding:24px;margin-bottom:16px;position:relative;overflow:hidden}'+
  '.pg-hero:after{content:"";position:absolute;right:-60px;top:-60px;width:220px;height:220px;border-radius:50%;background:radial-gradient(circle,rgba(34,211,238,.18),transparent 70%)}'+
  '.pg-hero h2{margin:0 0 6px;font-size:26px;letter-spacing:.02em}'+
  '.pg-hero p{margin:0;color:#D5DEEA;max-width:640px;line-height:1.5}'+
  '.pg-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:18px;position:relative;z-index:1}'+
  '.pg-kpi{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:12px;padding:12px 14px}'+
  '.pg-kpi b{display:block;font-size:26px;font-weight:900;line-height:1.1;letter-spacing:-.01em}'+
  '.pg-kpi span{display:block;font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#B9C7DB;margin-top:4px}'+
  '.pg-up{color:#4ADE80}.pg-down{color:#F87171}'+
  '.pg-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:14px;align-items:start}'+
  '.pg-card{background:var(--panel);border:1px solid var(--border);border-radius:14px;padding:18px 20px;box-shadow:0 1px 3px rgba(0,0,0,.05);margin-bottom:14px}'+
  '.pg-card h3{margin:0 0 4px;font-size:15px;color:var(--chalk);letter-spacing:.02em}'+
  '.pg-sub{margin:0 0 12px;font-size:12px;color:var(--muted)}'+
  '.pg-rings{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;text-align:center}'+
  '.pg-ring svg{width:100%;max-width:110px;height:auto;display:block;margin:0 auto}'+
  '.pg-ring div{font-size:11px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;margin-top:6px}'+
  '.pg-tip{display:flex;gap:12px;align-items:flex-start;background:#2C2C38;border:1px solid #6E5A2C;border-left:5px solid var(--gold);border-radius:12px;padding:14px 16px;margin-bottom:14px}'+
  '.pg-tip .i{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--gold);color:#fff;font-weight:900}'+
  '.pg-tip b{display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#fcd34d;margin-bottom:2px}'+
  '.pg-tip p{margin:0;color:#fde68a;font-weight:600}'+
  '.pg-drills{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}'+
  '.pg-drill{border:1px solid var(--border);border-radius:12px;padding:14px;background:linear-gradient(180deg,#16213A,#111B2F)}'+
  '.pg-drill h4{margin:0 0 8px;font-size:13px;color:var(--chalk)}'+
  '.pg-drill .row{display:flex;justify-content:space-between;align-items:flex-end;gap:8px}'+
  '.pg-drill .big{font-size:24px;font-weight:900;color:var(--chalk);line-height:1}'+
  '.pg-drill .meta{font-size:11px;color:var(--muted);margin-top:6px}'+
  '.pg-meter{height:6px;background:#2A3A58;border-radius:99px;overflow:hidden;margin-top:10px}'+
  '.pg-meter span{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#16A34A,#0C4660)}'+
  '.pg-list{display:grid;gap:8px}'+
  '.pg-item{display:grid;grid-template-columns:58px minmax(0,1fr) auto;gap:12px;align-items:center;border:1px solid var(--border);border-radius:12px;padding:10px 12px;background:var(--panel)}'+
  '.pg-date{text-align:center;background:#253454;border-radius:10px;padding:6px 0;line-height:1.1}'+
  '.pg-date b{display:block;font-size:18px;color:var(--chalk)}'+
  '.pg-date span{font-size:10px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:.08em}'+
  '.pg-item h4{margin:0 0 4px;font-size:14px;color:var(--chalk)}'+
  '.pg-chips{display:flex;flex-wrap:wrap;gap:4px}'+
  '.pg-chip{font-size:10.5px;font-weight:700;color:#d5deea;background:#253454;border-radius:99px;padding:3px 8px}'+
  '.pg-score{text-align:right}'+
  '.pg-pill{display:inline-block;min-width:52px;text-align:center;font-weight:900;font-size:14px;border-radius:99px;padding:5px 10px}'+
  '.pg-good{background:#1D4038;color:#86efac}.pg-ok{background:#40372B;color:#fcd34d}.pg-low{background:#4A2733;color:#fca5a5}'+
  '.pg-score small{display:block;font-size:11px;color:var(--muted);margin-top:4px}'+
  '.pg-empty{text-align:center;padding:30px 20px}'+
  '.pg-empty .btn{margin-top:14px}'+
  '@media(max-width:900px){.pg-grid{grid-template-columns:1fr}}'+
  '@media(max-width:640px){.pg-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.pg-hero{padding:20px}.pg-hero h2{font-size:22px}.pg-item{grid-template-columns:48px minmax(0,1fr)}.pg-score{grid-column:2;text-align:left}.pg-score small{display:inline;margin-left:8px}}';
  var s=document.createElement('style');s.id='pgStyles';s.textContent=css;document.head.appendChild(s);
}
function grade(v){return v>=80?'pg-good':v>=60?'pg-ok':'pg-low'}
// The same three colours for a score: A and B are good, C is OK.
function gradeS(v){return v>=75?'pg-good':v>=60?'pg-ok':'pg-low'}
// Days in a row with at least one session, ending today (or yesterday, if today has none yet).
function streakOf(list){
  var days={};list.forEach(function(a){var d=new Date(a.date);days[d.toDateString()]=true});
  var d=new Date();if(!days[d.toDateString()])d.setDate(d.getDate()-1);
  var n=0;while(days[d.toDateString()]){n++;d.setDate(d.getDate()-1)}
  return n;
}
function ring(value,max,label,text,color){
  var box=mk('div',null,{'class':'pg-ring'}),r=40,c=2*Math.PI*r,f=Math.max(0,Math.min(1,max?value/max:0));
  var svg=svgEl('svg',{viewBox:'0 0 100 100',role:'img','aria-label':label+': '+text});
  svg.appendChild(svgEl('circle',{cx:50,cy:50,r:r,fill:'none',stroke:'#2A3A58','stroke-width':10}));
  svg.appendChild(svgEl('circle',{cx:50,cy:50,r:r,fill:'none',stroke:color,'stroke-width':10,'stroke-linecap':'round','stroke-dasharray':(c*f)+' '+c,transform:'rotate(-90 50 50)'}));
  var t=svgEl('text',{x:50,y:56,'text-anchor':'middle','font-size':20,'font-weight':900,fill:'#F4F1EA'});t.textContent=text;svg.appendChild(t);
  box.appendChild(svg);box.appendChild(mk('div',label));
  return box;
}
// value: scoreOf (0 to 100) or accOf (percent).
function chart(list,value,unit){
  var W=600,H=200,L=34,R=12,T=14,B=26,iw=W-L-R,ih=H-T-B;
  var svg=svgEl('svg',{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':value===scoreOf?'Score by session':'Accuracy by session',style:'width:100%;height:auto;display:block'});
  var defs=svgEl('defs',{}),g=svgEl('linearGradient',{id:value===scoreOf?'pgFillS':'pgFill',x1:0,y1:0,x2:0,y2:1});
  g.appendChild(svgEl('stop',{offset:'0%','stop-color':'#2EC4E6','stop-opacity':.35}));
  g.appendChild(svgEl('stop',{offset:'100%','stop-color':'#2EC4E6','stop-opacity':0}));
  defs.appendChild(g);svg.appendChild(defs);
  var y=function(v){return T+ih-(v/100)*ih},x=function(i){return L+(list.length<2?iw/2:i*iw/(list.length-1))};
  [0,25,50,75,100].forEach(function(v){
    svg.appendChild(svgEl('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:v%50?'#223150':'#2F4166'}));
    var tx=svgEl('text',{x:L-6,y:y(v)+4,'text-anchor':'end','font-size':10,fill:'#A9B8CE'});tx.textContent=v+unit;svg.appendChild(tx);
  });
  var pts=list.map(function(a,i){return[x(i),y(value(a))]});
  var line=pts.map(function(p,i){return(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)}).join(' ');
  if(pts.length>1)svg.appendChild(svgEl('path',{d:line+' L'+pts[pts.length-1][0]+' '+(T+ih)+' L'+pts[0][0]+' '+(T+ih)+' Z',fill:value===scoreOf?'url(#pgFillS)':'url(#pgFill)'}));
  var mean=avg(list.map(value));
  svg.appendChild(svgEl('line',{x1:L,x2:W-R,y1:y(mean),y2:y(mean),stroke:'#F59E0B','stroke-width':1.5,'stroke-dasharray':'5 5'}));
  var mt=svgEl('text',{x:L+6,y:mean>85?y(mean)+14:y(mean)-6,'font-size':10,'font-weight':800,fill:'#FBBF24',stroke:'#16213A','stroke-width':3,'paint-order':'stroke'});mt.textContent='Average '+Math.round(mean)+unit;svg.appendChild(mt);
  svg.appendChild(svgEl('path',{d:line,fill:'none',stroke:'#2EC4E6','stroke-width':3,'stroke-linejoin':'round','stroke-linecap':'round'}));
  pts.forEach(function(p,i){
    var a=list[i],last=i===pts.length-1;
    var c=svgEl('circle',{cx:p[0],cy:p[1],r:last?6:4,fill:last?'#F2A33A':'#16213A',stroke:last?'#fff':'#2EC4E6','stroke-width':2});
    var tt=svgEl('title',{});tt.textContent=new Date(a.date).toLocaleDateString()+' · '+a.drill+' · '+value(a)+unit;c.appendChild(tt);
    svg.appendChild(c);
  });
  if(list.length){
    var d0=svgEl('text',{x:L,y:H-6,'font-size':10,fill:'#A9B8CE'});d0.textContent=new Date(list[0].date).toLocaleDateString();svg.appendChild(d0);
    var d1=svgEl('text',{x:W-R,y:H-6,'text-anchor':'end','font-size':10,fill:'#A9B8CE'});d1.textContent=new Date(list[list.length-1].date).toLocaleDateString();svg.appendChild(d1);
  }
  return svg;
}
function emptyState(sec){
  var card=mk('div',null,{'class':'pg-card pg-empty'});
  card.appendChild(mk('h3','Your progress shows up here'));
  card.appendChild(mk('p','Complete a drill and your accuracy, decision time and pressure response are tracked here, session by session.',{'class':'pg-sub'}));
  var b=mk('button','Start a drill →',{'class':'btn primary',type:'button'});
  b.addEventListener('click',function(){var n=document.querySelector('nav button[data-page="drills"]');if(n)n.click()});
  card.appendChild(b);sec.appendChild(card);
}
function render(){
  homeRender();
  var sec=document.getElementById('progress');
  if(!sec)return;
  addStyles();
  var all=load();
  sec.textContent='';
  var hero=mk('div',null,{'class':'pg-hero'});
  hero.appendChild(mk('h2','Your progress'));
  sec.appendChild(hero);
  var mode=window.QBMode?QBMode.chosen():'';
  if(!all.length&&mode){
    hero.appendChild(mk('p','No '+mode+' sessions yet. Finish a drill in '+mode+' to start tracking it here.'));
    hero.appendChild(mk('a','Play '+mode+' →',{'class':'btn primary',style:'display:inline-block;margin-top:14px;text-decoration:none',href:'read-throw.html?style='+QBMode.now()}));
    return;
  }
  if(!all.length){hero.appendChild(mk('p','No training data yet. Complete a drill to start tracking your progress.'));emptyState(sec);return}
  // The averages and the trend come from the sessions with a score once there is one, and from the accuracy until then.
  var scored=scoredOf(all),S=scored.length>0,base=S?scored:all,val=S?scoreOf:accOf;
  // The trend compares the first and the latest sessions, up to five each and never the same ones: from four sessions on.
  var n=all.length,k=Math.min(5,Math.floor(base.length/2)),trend=k>=2,first=base.slice(0,k),last=base.slice(-k);
  var overall=S?meanScore(all):Math.round(avg(all.map(accOf)));
  var diff=Math.round(avg(last.map(val))-avg(first.map(val)));
  var t=n+' session'+(n===1?'':'s')+' saved.';
  if(trend)t+=(S?' Your latest '+last.length+' scored sessions are ':' Your latest '+last.length+' sessions are ')+(diff>=0?'up ':'down ')+Math.abs(diff)+' point'+(Math.abs(diff)===1?'':'s')+' on your first '+first.length+'.';
  hero.appendChild(mk('p',t));
  var streak=streakOf(load(true)),kpis=mk('div',null,{'class':'pg-kpis'});
  [[String(n),'Sessions'],[S?overall+' · '+QBGrades.letter(overall)[0]:overall+'%',S?'Avg score':'Avg accuracy'],[trend?(diff>=0?'▲ ':'▼ ')+Math.abs(diff):'–','Trend (points)',trend?(diff>=0?'pg-up':'pg-down'):''],[String(streak),'Day streak']].forEach(function(k){
    var d=mk('div',null,{'class':'pg-kpi'}),b=mk('b',k[0]);if(k[2])b.className=k[2];d.appendChild(b);d.appendChild(mk('span',k[1]));kpis.appendChild(d);
  });
  hero.appendChild(kpis);
  var grid=mk('div',null,{'class':'pg-grid'}),left=mk('div'),right=mk('div');
  grid.appendChild(left);grid.appendChild(right);sec.appendChild(grid);
  // The score chart, then the accuracy of the sessions without a score
  function chartCard(title,list,value,unit,note){
    var ch=mk('div',null,{'class':'pg-card'}),k=Math.min(30,list.length);
    ch.appendChild(mk('h3',title));
    ch.appendChild(mk('p',note+(k===1?'Your last 1 session.':'Your last '+k+' sessions.')+' The gold dot is your latest session.',{'class':'pg-sub'}));
    ch.appendChild(chart(list.slice(-30),value,unit));
    left.appendChild(ch);
  }
  if(S)chartCard('Score by session',scored,scoreOf,'','Your 3D throws, out of 100. ');
  var others=all.filter(function(a){return a.score==null});
  if(others.length)chartCard('Accuracy by session',others,accOf,'%',S?'Older sessions and drills without a score. ':'');
  // This week
  var weekAgo=Date.now()-7*864e5;
  var wk=all.filter(function(a){return new Date(a.date).getTime()>=weekAgo});
  var prs=wk.filter(function(a){return a.pr!=null}).map(function(a){return a.pr}),prAvg=Math.round(avg(prs));
  var wkBase=S?scoredOf(wk):wk,wkAcc=wkBase.length?Math.round(avg(wkBase.map(val))):0;
  var rc=mk('div',null,{'class':'pg-card'});
  rc.appendChild(mk('h3','This week'));
  rc.appendChild(mk('p','Goal: 10 sessions a week.',{'class':'pg-sub'}));
  var rings=mk('div',null,{'class':'pg-rings'});
  rings.appendChild(ring(wk.length,10,'Sessions',String(wk.length),'#2EC4E6'));
  rings.appendChild(ring(wkAcc,100,S?'Score':'Accuracy',wkBase.length?wkAcc+(S?'':'%'):'–','#16A34A'));
  rings.appendChild(ring(prAvg,100,'Pressure',prs.length?prAvg+'%':'–','#F59E0B'));
  rc.appendChild(rings);
  right.appendChild(rc);
  // Coaching tip
  var cf=coachFocus(all);
  if(cf){
    var tip=mk('div',null,{'class':'pg-tip'});tip.appendChild(mk('div','!',{'class':'i','aria-hidden':'true'}));
    var tx=mk('div');tx.appendChild(mk('b','Coaching focus'));tx.appendChild(mk('p',cf));tip.appendChild(tx);right.appendChild(tip);
  }
  // A tile per drill
  var perDrill={};all.forEach(function(a){(perDrill[a.drill]=perDrill[a.drill]||[]).push(a)});
  var dc=mk('div',null,{'class':'pg-card'});
  dc.appendChild(mk('h3','By drill'));
  dc.appendChild(mk('p',S?'Your average score in each drill you have trained, or your accuracy where there is no score.':'Average accuracy in each drill you have trained.',{'class':'pg-sub'}));
  var tiles=mk('div',null,{'class':'pg-drills'});
  Object.keys(perDrill).sort(function(a,b){return perDrill[b].length-perDrill[a].length}).forEach(function(d){
    var l=perDrill[d],ls=scoredOf(l),sc=ls.length>0,use=sc?ls.map(scoreOf):l.map(accOf),ac=Math.round(avg(use)),best=Math.max.apply(null,use),unit=sc?'':'%';
    var tile=mk('div',null,{'class':'pg-drill'});tile.appendChild(mk('h4',d));
    var row=mk('div',null,{'class':'row'});row.appendChild(mk('div',ac+(sc?' / 100':'%'),{'class':'big'}));
    row.appendChild(sc?mk('span',QBGrades.letter(ac)[0],{'class':'pg-pill '+gradeS(ac),style:'min-width:0'}):mk('span',ac>=80?'Sharp':ac>=60?'Building':'Keep at it',{'class':'pg-pill '+grade(ac),style:'font-size:11px;min-width:0'}));
    tile.appendChild(row);
    var m=mk('div',null,{'class':'pg-meter'}),s=mk('span');s.style.width=ac+'%';m.appendChild(s);tile.appendChild(m);
    tile.appendChild(mk('div',l.length+' session'+(l.length===1?'':'s')+' · best '+best+unit,{'class':'meta'}));
    tiles.appendChild(tile);
  });
  dc.appendChild(tiles);
  sec.appendChild(dc);
  // Latest sessions
  var lc=mk('div',null,{'class':'pg-card'});
  lc.appendChild(mk('h3','Recent sessions'));
  lc.appendChild(mk('p','Your last '+Math.min(8,n)+', newest first.',{'class':'pg-sub'}));
  var list=mk('div',null,{'class':'pg-list'});
  all.slice(-8).reverse().forEach(function(a){
    var it=mk('div',null,{'class':'pg-item'}),dt=new Date(a.date);
    var date=mk('div',null,{'class':'pg-date'});date.appendChild(mk('b',String(dt.getDate())));date.appendChild(mk('span',dt.toLocaleDateString(undefined,{month:'short'})));it.appendChild(date);
    var mid=mk('div',null,{style:'min-width:0'});mid.appendChild(mk('h4',a.drill));
    var chips=mk('div',null,{'class':'pg-chips'});
    ['Level '+a.level,a.concept,a.cov,a.result,a.forced?a.forced+' forced':'',a.pAtt?a.pComp+'/'+a.pAtt+' under pressure':''].forEach(function(c){if(c)chips.appendChild(mk('span',c,{'class':'pg-chip'}))});
    mid.appendChild(chips);it.appendChild(mid);
    var sc=mk('div',null,{'class':'pg-score'});sc.appendChild(a.score!=null?mk('span',a.score+' · '+QBGrades.letter(a.score)[0],{'class':'pg-pill '+gradeS(a.score)}):mk('span',a.acc+'%',{'class':'pg-pill '+grade(a.acc)}));
    if(a.time!=null)sc.appendChild(mk('small','avg '+a.time.toFixed(1)+'s'));
    it.appendChild(sc);list.appendChild(it);
  });
  lc.appendChild(list);
  sec.appendChild(lc);
}
document.addEventListener('click',function(e){
  if(e.target.closest&&e.target.closest('[data-page],[data-goto]'))setTimeout(render,0);
});
window.addEventListener('storage',render);
render();
})();