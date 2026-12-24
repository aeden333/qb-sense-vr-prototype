(function(){
function load(k){try{return JSON.parse(localStorage.getItem(k)||'[]')}catch(e){return[]}}
function me(){return localStorage.getItem('qbsense_user')||'guest'}
function allResults(){var m=me(),out=[];QB_RESULT_KEYS.forEach(function(k){load(k[0]).forEach(function(r){if((r.email||'guest')===m){r.drill=drillLabel(k[1],r);out.push(r)}})});out.sort(function(a,b){return new Date(b.date)-new Date(a.date)});return out}
function dayKey(d){var x=new Date(d);return x.getFullYear()+'-'+(x.getMonth()+1)+'-'+x.getDate()}
function compute(){
var rs=allResults(),today=new Date(),weekStart=new Date(today);
weekStart.setDate(today.getDate()-((today.getDay()+6)%7));weekStart.setHours(0,0,0,0);
var weekReps=0,streak=0,ratings=[],days={};
rs.forEach(function(r){
var reps=Number(r.plays||r.att||r.total||0),d=new Date(r.date);
if(d>=weekStart)weekReps+=reps;days[dayKey(r.date)]=true;
var acc=Number(r.accuracy)||0,pa=Number(r.pressureAtt||0),pc=Number(r.pressureComp||0),f=Number(r.forced||0),tot=Number(r.total||r.att||r.plays||0);
var pr=pa?pc/pa:1,fr=tot?f/tot:0;
var scored=QBGrades.hasScore(r),rating=scored?r.score:Math.round(Math.max(0,Math.min(100,acc*.6+pr*100*.2+(1-fr)*100*.2)));
if(!window.QBMode||QBMode.keep(r))ratings.push({date:r.date,rating:rating,acc:acc,drill:r.drill,scored:scored});
});
// Once there are sessions with a score (grades.js), the trend is theirs alone: the older rating is on another scale.
var withScore=ratings.filter(function(r){return r.scored}),scores=withScore.length>0;if(scores)ratings=withScore;
var d=new Date(today);d.setHours(0,0,0,0);if(!days[dayKey(d)])d.setDate(d.getDate()-1);
while(days[dayKey(d)]){streak++;d.setDate(d.getDate()-1)}
var totalReps=rs.reduce(function(a,r){return a+Number(r.plays||r.att||r.total||0)},0);
return{scores:scores,weekReps:weekReps,streak:streak,ratings:ratings.slice(0,10).reverse(),totalReps:totalReps,sessions:rs.length,latestAccuracy:rs.length?Number(rs[0].accuracy)||0:0,hasResults:rs.length>0};
}
function spark(vals){if(!vals.length)return '';var w=240,h=64,min=Math.min.apply(null,vals.concat([0])),max=Math.max.apply(null,vals.concat([100])),rng=(max-min)||1;var xy=vals.map(function(v,i){return[i/(vals.length-1||1)*(w-8)+4,h-4-((v-min)/rng)*(h-8)]});var line=xy.map(function(p,i){return(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)}).join(' ');var last=xy[xy.length-1];return '<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Session rating trend"><defs><linearGradient id="rsSpark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2EC4E6" stop-opacity=".3"/><stop offset="1" stop-color="#2EC4E6" stop-opacity="0"/></linearGradient></defs>'+(xy.length>1?'<path d="'+line+' L'+last[0]+' '+h+' L'+xy[0][0]+' '+h+' Z" fill="url(#rsSpark)"/>':'')+'<path d="'+line+'" fill="none" stroke="#2EC4E6" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="'+last[0]+'" cy="'+last[1]+'" r="4.5" fill="#F59E0B" stroke="#fff" stroke-width="2"/></svg>'}
function badgeList(c){return[
{name:'100 Reps',icon:'100',goal:100,value:c.totalReps,unit:'reps',rule:'Complete 100 recorded reps.'},
{name:'500 Reps',icon:'500',goal:500,value:c.totalReps,unit:'reps',rule:'Complete 500 recorded reps.'},
{name:'3-Day Streak',icon:'3D',goal:3,value:c.streak,unit:'consecutive days',rule:'Maintain a current 3-day training streak.'},
{name:'7-Day Streak',icon:'7D',goal:7,value:c.streak,unit:'consecutive days',rule:'Maintain a current 7-day training streak.'},
{name:'80%+ Accuracy',icon:'80%',goal:80,value:c.latestAccuracy,unit:'%',rule:'Score at least 80% accuracy in your latest recorded session.'},
{name:'10 Sessions',icon:'10',goal:10,value:c.sessions,unit:'sessions',rule:'Complete 10 recorded sessions.'}
] }
function render(){
var sec=document.getElementById('results');if(!sec)return;var c=compute();
var layout=document.getElementById('resultsLayout');
if(!layout){
layout=document.createElement('div');layout.id='resultsLayout';
layout.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:14px;align-items:start';
var main=document.createElement('div');main.id='resultsMain';main.style.minWidth='0';
var side=document.createElement('aside');side.id='resultsSidebar';side.style.minWidth='0';
var children=Array.prototype.slice.call(sec.children);
children.forEach(function(child){main.appendChild(child)});
layout.appendChild(main);layout.appendChild(side);sec.appendChild(layout);
if(window.matchMedia&&window.matchMedia('(max-width:900px)').matches){layout.style.gridTemplateColumns='1fr'}
}
var main=document.getElementById('resultsMain'),side=document.getElementById('resultsSidebar');
// Session rating trend (the average score, or accuracy, pressure throws and forced throws without one), above the badges.
var trendCard=document.getElementById('qbRatingTrend');
if(!trendCard){trendCard=document.createElement('div');trendCard.id='qbRatingTrend';trendCard.className='rs-card rs-trend';side.insertBefore(trendCard,side.firstChild)}
var vals=c.ratings.map(function(r){return r.rating}),lastR=vals.length?vals[vals.length-1]:null,firstR=vals.length?vals[0]:null;
var change=vals.length>1?lastR-firstR:null;
trendCard.innerHTML='<h3>Session rating</h3><p class="rs-sub">'+(c.scores?'Average score of your last '+vals.length+' scored session'+(vals.length===1?'':'s')+', out of 100.':'Your last '+(vals.length||10)+' sessions: accuracy, pressure throws and forced throws, out of 100.')+'</p>'+
(vals.length?'<b>'+lastR+(c.scores?' · '+QBGrades.letter(lastR)[0]:'')+'</b>'+(change!==null&&change!==0?' <small class="'+(change>0?'rs-up':'rs-down')+'" style="font-weight:800;font-size:12px">'+(change>0?'▲ ':'▼ ')+Math.abs(change)+' over these sessions</small>':'')+spark(vals):'<small>Complete a few drills to see your trend.</small>');
var card=document.getElementById('metricsCard');
if(!card){card=document.createElement('div');card.id='metricsCard';card.className='rs-card';side.appendChild(card)}
var badges=badgeList(c),unlocked=badges.filter(function(b){return b.value>=b.goal}).length;
card.innerHTML='<h3>Badges <span class="rs-count">'+unlocked+'/'+badges.length+' earned</span></h3><p class="rs-sub">Streak badges use your current streak. Accuracy uses your latest session.</p><div class="rs-badges"></div>';
var grid=card.querySelector('.rs-badges');
badges.forEach(function(b){
var earned=b.value>=b.goal,remaining=Math.max(0,b.goal-b.value),pct=Math.round(Math.min(1,Math.max(0,b.value/b.goal))*100);
var tile=document.createElement('div');tile.className='rs-badge'+(earned?' on':'');tile.title=b.rule;
var medal=document.createElement('div');medal.className='rs-medal';medal.textContent=earned?'★':b.icon;medal.setAttribute('aria-hidden','true');tile.appendChild(medal);
var name=document.createElement('b');name.textContent=b.name;tile.appendChild(name);
var note=document.createElement('small');
note.textContent=earned?'Earned':b.unit==='%'?(c.hasResults?b.value+'% latest · goal 80%':'No session yet'):remaining+' '+b.unit+' to go';
tile.appendChild(note);
if(!earned){var bar=document.createElement('div');bar.className='rs-bar';bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',b.name+' progress');bar.setAttribute('aria-valuenow',pct);var fill=document.createElement('span');fill.style.width=pct+'%';bar.appendChild(fill);tile.appendChild(bar)}
grid.appendChild(tile);
});
}
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-page="results"],[data-goto="results"]'))setTimeout(render,0)});
window.addEventListener('resize',function(){var l=document.getElementById('resultsLayout');if(l)l.style.gridTemplateColumns=window.matchMedia('(max-width:900px)').matches?'1fr':'minmax(0,1fr) 300px'});
window.addEventListener('storage',render);
window.addEventListener('pageshow',render);
render();
})();
