(function(){
function load(){try{return JSON.parse(localStorage.getItem('qbsense_clips')||'[]')}catch(e){return[]}}
function save(a){localStorage.setItem('qbsense_clips',JSON.stringify(a))}
function me(){return localStorage.getItem('qbsense_user')||'guest'}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
// Only http(s) links open; anything else (such as javascript:) is refused.
// The concepts and coverages of the 3D drill (read-throw.html), offered as suggestions so a clip's tags
// match a play there; Read & Throw also matches looser names ("4 verts", "quarters").
var CONCEPTS=['Slant-Flat','Slants','Flood','Levels','Four Verticals','Mesh','Spacing','Smash','Dagger','Curl-Flat','Stick','Y-Cross','China','Shallow Cross','Scissors','Drive','Post-Wheel','Post-Dig','Snag','Bunch Rub','Y-Option','Fade-Out'];
var COVERAGES=['Man','Cover 0','Cover 1','Cover 2','Tampa 2','Cover 3','Cover 3 Cloud','Cover 4','Cover 2 Man','Cover 3 Match','Cover 6','Cover 4 Palms','Fire Zone','Simulated Blitz','Cover 3 Rotate','Cover 1 Robber','Corner Blitz','Prevent'];
// The same for 7v7 and 5v5 (seven-football.js and flag-football.js).
var LISTS={'11v11':[CONCEPTS,COVERAGES],
'7v7':[['Slant-Flat','Smash','Flood','Stick','Snag','Mesh','Four Verticals','Y-Cross','Dagger','Drive','Curl-Flat','Shallow Cross','Levels','Scissors','Post-Wheel','Bunch Rub','Texas','Empty Spacing'],
['Cover 0','Cover 0 Blitz','Cover 1','Cover 1 Bracket','Cover 2 Man','Cover 2','Tampa 2','Inverted Cover 2','Cover 3','Cover 3 Cloud','Cover 3 Rotate','Cover 4','Cover 6','Prevent']],
'5v5':[['Slants','Smash','Flood','Snag','Stick','Mesh','Levels','Four Verticals','Curl-Flat','Drive','Post-Out','Center Corner','Bunch Rub','Stack Switch','Angle'],
['Cover 0','Cover 1','Man Free','Cover 1 Robber','Cover 2','2-1-2 Zone','Cover 2 Man','Cover 3','3-1 Zone','Cover 4','Cover 6','Prevent','Corner Blitz','Double Rush','2-1-2 Blitz']]};
// A clip from before the modes is 11v11.
function styleOf(c){return c&&LISTS[c.style]?c.style:'11v11'}
// Ghost buttons are styled for dark panels; on this white card they need dark text (as the Playbook list does).
var GHOST='color:var(--navy);border-color:var(--border);text-decoration:none';
function options(id,list){return '<datalist id="'+id+'">'+names(list)+'</datalist>'}
function names(list){return list.map(function(n){return '<option value="'+esc(n)+'">'}).join('')}
// Read & Throw set to this clip's concept and coverage (each rep runs that look until the menus change).
function repLink(c){var q=[];if(c.concept)q.push('concept='+encodeURIComponent(c.concept));if(c.coverage)q.push('coverage='+encodeURIComponent(c.coverage));q.push('style='+styleOf(c));q.push('from=clip');return 'read-throw.html?'+q.join('&')}
// A new clip needs a full link (https://...); plain text would otherwise become a link to this site.
function fullUrl(u){try{var x=new URL(u);return x.protocol==='https:'||x.protocol==='http:'?x.href:''}catch(e){return ''}}
function safeUrl(u){try{var x=new URL(u,location.href);return x.protocol==='https:'||x.protocol==='http:'?x.href:''}catch(e){return ''}}
function sameClip(a,b){return (a.email||'guest')===(b.email||'guest')&&a.date===b.date&&a.url===b.url}
function target(){
var sec=document.getElementById('results');if(!sec)return null;
var top=document.getElementById('badgeWall')||document.getElementById('resultsTop');
if(top)return{parent:top.parentNode,before:top.nextSibling};
var main=document.getElementById('resultsMain')||sec;
return{parent:main,before:null};
}
// Result tags get the score colours: green for good, amber for work to do, red for a forced throw.
function tagClass(t){return /great|good/i.test(t)?'rs-good':/forced/i.test(t)?'rs-low':'rs-ok'}
var lastStyle='11v11';
function render(){
var place=target();if(!place)return;
var card=document.getElementById('clipCard');
if(!card){card=document.createElement('div');card.id='clipCard';card.className='rs-card';place.parent.insertBefore(card,place.before)}
var clips=load().filter(function(c){return (c.email||'guest')===me()});
var html='<h3>Clip Review'+(clips.length?'<span class="rs-count">'+clips.length+' clip'+(clips.length===1?'':'s')+'</span>':'')+'</h3>';
html+='<p class="rs-sub">Save game or practice film with what you saw. Tag the coverage and concept, then ▶ Rep it in 3D to practise the same look in Read &amp; Throw.</p>';
html+='<div class="rs-form">';
html+='<div class="field wide"><label for="clipUrl">Video link (YouTube, Hudl, Google Drive)</label><input id="clipUrl" placeholder="https://..."></div>';
html+='<div class="field"><label for="clipDrill">Drill or game</label><input id="clipDrill" placeholder="Example: Week 3 vs Central"></div>';
html+='<div class="field"><label for="clipResult">Result tag</label><select id="clipResult"><option>Good rep</option><option>Needs work</option><option>Great read</option><option>Forced throw</option></select></div>';
html+='<div class="field"><label for="clipStyle">Mode</label><select id="clipStyle">'+Object.keys(LISTS).map(function(s){return '<option value="'+s+'"'+(s===lastStyle?' selected':'')+'>'+(s==='5v5'?'5v5 flag':s)+'</option>'}).join('')+'</select></div>';
html+='<div class="field"><label for="clipCoverage">Coverage</label><input id="clipCoverage" list="clipCoverageList" placeholder="Example: Cover 2 Man">'+options('clipCoverageList',LISTS[lastStyle][1])+'</div>';
html+='<div class="field"><label for="clipConcept">Concept</label><input id="clipConcept" list="clipConceptList" placeholder="Example: Mesh">'+options('clipConceptList',LISTS[lastStyle][0])+'</div>';
html+='<div class="field wide"><label for="clipNote">Note</label><input id="clipNote" placeholder="What did you learn?"></div>';
html+='<button class="btn primary" id="addClip" type="button">+ Add clip</button>';
html+='</div>';
if(!clips.length)html+='<div class="rs-empty">No clips yet. Paste a video link above to add your first.</div>';
else{
html+='<div class="rs-clips">';
clips.forEach(function(c,i){var link=safeUrl(c.url),when=c.date?new Date(c.date).toLocaleDateString(undefined,{month:'short',day:'numeric'}):'';
var chips=[styleOf(c)==='11v11'?'':styleOf(c),c.coverage,c.concept,when].filter(Boolean).map(function(t){return '<span class="rs-chip">'+esc(t)+'</span>'}).join('');
if(c.result)chips='<span class="rs-chip '+tagClass(c.result)+'">'+esc(c.result)+'</span>'+chips;
html+='<div class="rs-clip"><div class="rs-play" aria-hidden="true">▶</div><div style="min-width:0"><h4>'+esc(c.drill||'Clip')+'</h4><div class="rs-chips">'+chips+'</div>'+(c.note?'<p class="rs-note">'+esc(c.note)+'</p>':'')+'</div>';
html+='<div class="rs-actions">'+(link?'<a class="btn ghost" style="'+GHOST+'" href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">Open</a>':'')+(c.concept||c.coverage?'<a class="btn primary" style="text-decoration:none" href="'+esc(repLink(c))+'" title="Practice this concept and coverage in Read &amp; Throw">▶ Rep it in 3D</a>':'')+'<button class="btn ghost" style="'+GHOST+'" data-del="'+i+'" type="button">Delete</button></div></div>'});
html+='</div>';
}
card.innerHTML=html;
// The suggestions follow the mode.
var pick=document.getElementById('clipStyle');
if(pick)pick.onchange=function(){lastStyle=pick.value;document.getElementById('clipCoverageList').innerHTML=names(LISTS[lastStyle][1]);document.getElementById('clipConceptList').innerHTML=names(LISTS[lastStyle][0])};
var add=document.getElementById('addClip');
if(add)add.onclick=function(){
var url=fullUrl(document.getElementById('clipUrl').value.trim());if(!url){var box=document.getElementById('clipUrl');box.style.borderColor='#DC2626';box.placeholder='Paste a link that starts with https://';box.focus();return}
var rec={style:lastStyle,email:me(),date:new Date().toISOString(),url:url,drill:document.getElementById('clipDrill').value,coverage:document.getElementById('clipCoverage').value,concept:document.getElementById('clipConcept').value,result:document.getElementById('clipResult').value,note:document.getElementById('clipNote').value};
var all=load();all.unshift(rec);save(all);render();
};
// data-del is the clip's place in this player's list, not in the stored list, so delete by identity.
card.querySelectorAll('[data-del]').forEach(function(b){b.onclick=function(){var clip=clips[Number(b.getAttribute('data-del'))];if(!clip)return;var all=load(),at=-1;for(var k=0;k<all.length;k++){if(sameClip(all[k],clip)){at=k;break}}if(at>=0){all.splice(at,1);save(all)}render()}});
}
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-page="results"]'))setTimeout(render,0)});
window.addEventListener('storage',render);
render();
})();
