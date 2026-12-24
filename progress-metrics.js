(function(){
function load(k){try{return JSON.parse(localStorage.getItem(k)||'[]')}catch(e){return[]}}
function me(){return localStorage.getItem('qbsense_user')||'guest'}
function allResults(){var m=me(),out=[];QB_RESULT_KEYS.forEach(function(k){load(k[0]).forEach(function(r){if((r.email||'guest')===m){r.drill=drillLabel(k[1],r);out.push(r)}})});out.sort(function(a,b){return new Date(b.date)-new Date(a.date)});return out}
function compute(){
var rs=allResults(),today=new Date(),weekStart=new Date(today);
weekStart.setDate(today.getDate()-((today.getDay()+6)%7));weekStart.setHours(0,0,0,0);
var weekReps=0,ratings=[];
rs.forEach(function(r){
var reps=Number(r.plays||r.att||r.total||0),d=new Date(r.date);
if(d>=weekStart)weekReps+=reps;
var acc=Number(r.accuracy)||0,pa=Number(r.pressureAtt||0),pc=Number(r.pressureComp||0),f=Number(r.forced||0),tot=Number(r.total||r.att||r.plays||0);
var pr=pa?pc/pa:1,fr=tot?f/tot:0;
var scored=QBGrades.hasScore(r),rating=scored?r.score:Math.round(Math.max(0,Math.min(100,acc*.6+pr*100*.2+(1-fr)*100*.2)));
if(!window.QBMode||QBMode.keep(r))ratings.push({date:r.date,rating:rating,acc:acc,drill:r.drill,scored:scored});
});
// Once there are sessions with a score (grades.js), the trend is theirs alone: the older rating is on another scale.
var withScore=ratings.filter(function(r){return r.scored}),scores=withScore.length>0;if(scores)ratings=withScore;
return{scores:scores,weekReps:weekReps,ratings:ratings.slice(0,10).reverse()};
}
function spark(vals){if(!vals.length)return '';var w=240,h=64,min=Math.min.apply(null,vals.concat([0])),max=Math.max.apply(null,vals.concat([100])),rng=(max-min)||1;var xy=vals.map(function(v,i){return[i/(vals.length-1||1)*(w-8)+4,h-4-((v-min)/rng)*(h-8)]});var line=xy.map(function(p,i){return(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)}).join(' ');var last=xy[xy.length-1];return '<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Session rating trend"><defs><linearGradient id="rsSpark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2EC4E6" stop-opacity=".3"/><stop offset="1" stop-color="#2EC4E6" stop-opacity="0"/></linearGradient></defs>'+(xy.length>1?'<path d="'+line+' L'+last[0]+' '+h+' L'+xy[0][0]+' '+h+' Z" fill="url(#rsSpark)"/>':'')+'<path d="'+line+'" fill="none" stroke="#2EC4E6" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="'+last[0]+'" cy="'+last[1]+'" r="4.5" fill="#F59E0B" stroke="#fff" stroke-width="2"/></svg>'}
function el(tag,name,text){var e=document.createElement(tag);if(name)e.className=name;if(text)e.textContent=text;return e}
// One badge (badges.js): the medal, the name, and how to earn it or how far the player is. A click opens its card.
function badgeTile(b){
var tile=el('button','rs-badge'+(b.earned?' on t'+b.tier:''));tile.type='button';
var medal=el('span','rs-medal');medal.innerHTML=qbBadges.medal(b,!b.earned);tile.appendChild(medal);
tile.appendChild(el('b','',b.name));
if(b.earned)tile.appendChild(el('small','rs-got','Earned'));
else{
tile.appendChild(el('small','rs-rule',b.rule));
if(b.only3d)tile.appendChild(el('small','rs-3d','3D drills'));
if(b.goal>1){var bar=el('span','rs-bar'),fill=el('span');fill.style.width=b.pct+'%';bar.appendChild(fill);tile.appendChild(bar);if(b.note)tile.appendChild(el('small','rs-left',b.note))}
}
tile.addEventListener('click',function(){qbBadges.view(b.id)});
return tile;
}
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
// Session rating trend (the average score, or accuracy, pressure throws and forced throws without one), above the badges the player is closest to.
var trendCard=document.getElementById('qbRatingTrend');
if(!trendCard){trendCard=document.createElement('div');trendCard.id='qbRatingTrend';trendCard.className='rs-card rs-trend';side.insertBefore(trendCard,side.firstChild)}
var vals=c.ratings.map(function(r){return r.rating}),lastR=vals.length?vals[vals.length-1]:null,firstR=vals.length?vals[0]:null;
var change=vals.length>1?lastR-firstR:null;
trendCard.innerHTML='<h3>Session rating</h3><p class="rs-sub">'+(c.scores?'Average score of your last '+vals.length+' scored session'+(vals.length===1?'':'s')+', out of 100.':'Your last '+(vals.length||10)+' sessions: accuracy, pressure throws and forced throws, out of 100.')+'</p>'+
(vals.length?'<b>'+lastR+(c.scores?' · '+QBGrades.letter(lastR)[0]:'')+'</b>'+(change!==null&&change!==0?' <small class="'+(change>0?'rs-up':'rs-down')+'" style="font-weight:800;font-size:12px">'+(change>0?'▲ ':'▼ ')+Math.abs(change)+' over these sessions</small>':'')+spark(vals):'<small>Complete a few drills to see your trend.</small>');
var badges=qbBadges.list(),earned=badges.filter(function(b){return b.earned}).length;
// All badges, under the latest session.
var wall=document.getElementById('badgeWall'),top=document.getElementById('resultsTop');
if(!wall){wall=document.createElement('div');wall.id='badgeWall';wall.className='rs-card';if(top)top.after(wall);else main.insertBefore(wall,main.firstChild)}
wall.innerHTML='<h3>Badges <span class="rs-count">'+earned+'/'+badges.length+' earned</span></h3><p class="rs-sub">A badge you earn is yours to keep. Tap one to see it up close.</p><div class="rs-bar rs-all"><span style="width:'+Math.round(earned/badges.length*100)+'%"></span></div>';
badges.map(function(b){return b.group}).filter(function(g,i,l){return l.indexOf(g)===i}).forEach(function(g){
wall.appendChild(el('h4','rs-group',g));
var grid=el('div','rs-badges');badges.filter(function(b){return b.group===g}).forEach(function(b){grid.appendChild(badgeTile(b))});wall.appendChild(grid);
});
// The three the player is closest to, under the trend.
var next=badges.filter(function(b){return !b.earned&&b.goal>1&&b.pct>0}).sort(function(a,b){return b.pct-a.pct}).slice(0,3);
var card=document.getElementById('metricsCard');
if(!next.length){if(card)card.remove();return}
if(!card){card=document.createElement('div');card.id='metricsCard';card.className='rs-card';side.appendChild(card)}
card.innerHTML='<h3>Almost there</h3><p class="rs-sub">The badges you are closest to.</p>';
var near=el('div','rs-near');next.forEach(function(b){near.appendChild(badgeTile(b))});card.appendChild(near);
}
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-page="results"],[data-goto="results"]'))setTimeout(render,0)});
window.addEventListener('resize',function(){var l=document.getElementById('resultsLayout');if(l)l.style.gridTemplateColumns=window.matchMedia('(max-width:900px)').matches?'1fr':'minmax(0,1fr) 300px'});
window.addEventListener('storage',render);
window.addEventListener('pageshow',render);
render();
})();
