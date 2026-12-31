(function(){
// The top of the Results tab: the latest session as a banner (score ring, verdict, tags, coaching
// focus) and four stat tiles, each compared with the player's average in that drill.
// A 3D session shows its average score and letter (grades.js). Drills without a score, and sessions from before it,
// show their accuracy, and the two are never compared with each other.
function sessions(){
  var me=localStorage.getItem('qbsense_user')||'guest',all=[];
  QB_RESULT_KEYS.forEach(function(k){
    try{
      JSON.parse(localStorage.getItem(k[0])||'[]').forEach(function(r){
        if((r.email||'guest')===me&&(!window.QBMode||QBMode.keep(r))){r.drill=drillLabel(k[1],r);all.push(r)}
      });
    }catch(e){}
  });
  all.sort(function(a,b){return new Date(b.date)-new Date(a.date)});
  return all;
}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function coachFocus(r){
  if(!r)return '';
  // An RPO series (rpo.js) has its own question: the one defender.
  if(r.decideTime!==undefined)return (Number(r.accuracy)||0)>=80?'Good reads, on time. Try the next level.':'Watch the one defender. He goes for the run: throw it. He stays with the pass: give it.';
  if(QBGrades.hasScore(r)&&r.parts)return QBGrades.focus(r.parts);
  var acc=Number(r.accuracy)||0,avg=r.avgTime!=null?Number(r.avgTime):0,f=r.forced||0,pa=r.pressureAtt||0,pc=r.pressureComp||0,pr=pa?pc/pa:1;
  var worst='accuracy',w=1-acc/100;
  var dt=avg/2.0;if(dt-1>w){worst='decision';w=dt-1}
  var fr=r.total? f/r.total : 0;if(fr>w){worst='forced';w=fr}
  if(pa&&(1-pr)>w){worst='pressure';w=1-pr}
  var tips={accuracy:'Find an open receiver before the rush gets home.',decision:'Get the ball out faster — read progression, then throw.',forced:'Do not force into coverage. Take the checkdown or throw it away.',pressure:'Under pressure, get to the quick outlet sooner.'};
  if(r.style==='7v7')tips.accuracy='Find an open receiver before the throw clock runs out.';
  return tips[worst];
}
function mean(a){return a.length?a.reduce(function(x,y){return x+y},0)/a.length:null}
function pressure(r){return r.pressureAtt?Math.round(r.pressureComp/r.pressureAtt*100):null}
// "▲ 6 vs your average" (higher is better unless lower is, as for decision time).
function versus(now,before,unit,lowerBetter,digits,first){
  if(now==null||before==null)return '<small>'+(first||'First session in this drill')+'</small>';
  var d=now-before,shown=digits?Math.abs(d).toFixed(digits):Math.round(Math.abs(d));
  if(Number(shown)===0)return '<small>Level with your average</small>';
  var good=lowerBetter?d<0:d>0;
  return '<small class="'+(good?'rs-up':'rs-down')+'">'+(d>0?'▲ ':'▼ ')+shown+unit+' vs your average</small>';
}
function ring(v,letter){
  var r=50,c=2*Math.PI*r,f=Math.max(0,Math.min(1,v/100)),col=v>=(letter?75:80)?'#4ADE80':v>=60?'#FBBF24':'#F87171';
  return '<svg viewBox="0 0 128 128" role="img" aria-label="Score '+v+(letter?' / 100':'%')+'"><circle cx="64" cy="64" r="'+r+'" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="12"/>'+
    '<circle cx="64" cy="64" r="'+r+'" fill="none" stroke="'+col+'" stroke-width="12" stroke-linecap="round" stroke-dasharray="'+(c*f).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 64 64)"/>'+
    (letter?'<text x="64" y="70" text-anchor="middle" font-size="34" font-weight="900" fill="#fff">'+letter+'</text><text x="64" y="90" text-anchor="middle" font-size="14" font-weight="800" fill="#D5DEEA">'+v+' / 100</text></svg>'
      :'<text x="64" y="72" text-anchor="middle" font-size="28" font-weight="900" fill="#fff">'+v+'%</text></svg>');
}
function render(){
  var top=document.getElementById('resultsTop');
  if(!top)return;
  var all=sessions(),r=all[0];
  var mode=window.QBMode?QBMode.chosen():'';
  if(!r&&mode){
    top.innerHTML='<div class="rs-hero"><div class="rs-main"><div class="rs-kicker">'+mode+'</div><h2>No '+mode+' results yet</h2><p>Finish a drill in '+mode+' and your score, how fast you decided, and what to work on next show up here.</p><a class="btn primary" style="display:inline-block;margin-top:14px;text-decoration:none" href="read-throw.html?style='+QBMode.now()+'">Play '+mode+' →</a></div></div>';
    return;
  }
  if(!r){
    top.innerHTML='<div class="rs-hero"><div class="rs-main"><div class="rs-kicker">Latest session</div><h2>No results yet</h2><p>Complete a drill to see your latest rep here: your score, how fast you decided, and what to work on next.</p></div></div>';
    return;
  }
  var acc=Number(r.accuracy)||0,level=r.level||1,pocket=r.survived!=null,score=QBGrades.hasScore(r)?r.score:null,letter=score==null?'':QBGrades.letter(score)[0];
  var verdict=pocket?(r.sacked?(r.style==='5v5'?'Flag pulled after ':'Sacked after ')+r.survived+' s':(r.style==='5v5'?'Ball out after ':'The pocket held for ')+r.survived+' s')+' at level '+level+'. '+(acc>=80?'Strong rep. Try the next level.':'Feel the rush and slide or step up before it gets home.')
    :score!=null?'Score '+score+' of 100 at level '+level+(r.coverage&&!/^(Random|Mixed)$/.test(r.coverage)?' against '+r.coverage:'')+'. '+(score>=75?'Strong session.':'Keep working this level.')
    :acc+'% accuracy at level '+level+(r.coverage?' against '+r.coverage:'')+'. '+(acc>=80?'Strong session. Try the next level.':'Keep working this level. Read the first option, then the second, then the third, and make the quick decision.');
  var tags=['Level '+level,r.concept,r.coverage,r.result].filter(Boolean).map(function(t){return '<span class="rs-tag">'+esc(t)+'</span>'}).join('');
  var when=new Date(r.date),focus=pocket?'':coachFocus(r);
  var html='<div class="rs-hero"><div class="rs-main"><div class="rs-kicker">Latest session · '+esc(when.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}))+'</div>'+
    '<h2>'+esc(r.drill)+'</h2><p>'+esc(verdict)+'</p>'+(tags?'<div class="rs-tags">'+tags+'</div>':'')+
    (focus?'<div class="rs-focus"><b>Coaching focus</b><span>'+esc(focus)+'</span></div>':'')+
    '</div><div class="rs-score">'+ring(score==null?acc:score,letter)+'<span>'+(pocket?'Pocket score':score!=null?'Average score':'Accuracy')+'</span></div></div>';
  // Earlier sessions of the same drill, for the comparisons.
  var before=all.slice(1).filter(function(a){return a.drill===r.drill});
  var scoreB=mean(before.filter(QBGrades.hasScore).map(function(a){return a.score}));
  var accB=mean(before.map(function(a){return Number(a.accuracy)||0}));
  var tB=mean(before.filter(function(a){return a.avgTime!=null}).map(function(a){return Number(a.avgTime)}));
  var prB=mean(before.map(pressure).filter(function(v){return v!=null}));
  var t=r.avgTime!=null?Number(r.avgTime):null,pr=pressure(r);
  html+='<div class="rs-kpis">'+
    '<div class="rs-kpi"><span class="label">'+(score==null?'Correct reads':'Good reps')+'</span><b>'+(r.total?esc(r.correct)+'/'+esc(r.total):acc+'%')+'</b><small>'+(r.total?Math.round((Number(r.correct)||0)/r.total*100)+(score==null?'% of reads':'% of reps'):'This session')+'</small></div>'+
    '<div class="rs-kpi k2"><span class="label">Decision time</span><b>'+(t!=null?t.toFixed(1)+'s':'—')+'</b>'+(t!=null?versus(t,tB,'s',true,1):'<small>Not timed in this drill</small>')+'</div>'+
    (score==null?'<div class="rs-kpi k3"><span class="label">Accuracy</span><b>'+acc+'%</b>'+versus(acc,accB,' pts')+'</div>'
      :'<div class="rs-kpi k3"><span class="label">Average score</span><b>'+score+' / 100</b>'+versus(score,scoreB,' pts',false,0,before.length?'First session with a score':'')+'</div>')+
    '<div class="rs-kpi k4"><span class="label">Pressure response</span><b>'+(pr!=null?pr+'%':'—')+'</b>'+(pr!=null?versus(pr,prB,' pts'):'<small>No pressure throws this session</small>')+'</div>'+
    '</div>';
  top.innerHTML=html;
}
document.addEventListener('click',function(e){
  if(e.target.closest&&e.target.closest('[data-page="results"]'))setTimeout(render,0);
});
document.addEventListener('click',function(e){
  var button=e.target.closest&&e.target.closest('#mainNav button[data-page="playbook"]');
  if(button){
    e.stopImmediatePropagation();
    e.preventDefault();
    window.location.href='playbook.html';
  }
},true);
window.addEventListener('storage',render);
render();
})();
