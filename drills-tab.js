(function(){
// The Drills tab: the banner stats, a suggested drill, and each card's sessions, best score and last date.
// plan-gate.js marks locked drills with a .qb-badge inside the card; the suggestion skips those.
function mine(key){
  var me=localStorage.getItem('qbsense_user')||'guest';
  try{return JSON.parse(localStorage.getItem(key)||'[]').filter(function(r){return (r.email||'guest')===me&&(!window.QBMode||QBMode.keep(r))})}catch(e){return []}
}
function scoreClass(v){return v>=80?'rs-good':v>=60?'rs-ok':'rs-low'}
function day(d){return new Date(d).toLocaleDateString(undefined,{month:'short',day:'numeric'})}
function render(){
  var sec=document.getElementById('drills');if(!sec)return;
  var cards=[].slice.call(sec.querySelectorAll('.dr-card[data-key]'));if(!cards.length)return;
  var weekStart=new Date();weekStart.setDate(weekStart.getDate()-((weekStart.getDay()+6)%7));weekStart.setHours(0,0,0,0);
  var tried=0,total=0,week=0,info=[],mode=window.QBMode?QBMode.now():'all',say=window.QBMode?QBMode.chosen():'';
  // The card's link into the chosen mode. 7v7 has no pass rush, so two drills do not have it.
  function into(card){return card.querySelector('a[href*="style='+mode+'"]')}
  function has(card){return mode==='all'||mode==='11v11'||!!into(card)}
  cards.forEach(function(card){
    // A card with a 2D and a 3D page counts both pages' results (data-keys).
    var keys=(card.getAttribute('data-keys')||card.getAttribute('data-key')).split(',');
    var rs=[].concat.apply([],keys.map(mine)),me=card.querySelector('.dr-me');
    if(!has(card)){if(me)me.textContent='Not a '+say+' drill';return}
    total+=rs.length;
    rs.forEach(function(r){if(new Date(r.date)>=weekStart)week++});
    if(!rs.length){if(me)me.innerHTML='Not played yet';info.push({card:card,n:0});return}
    tried++;
    rs.sort(function(a,b){return new Date(b.date)-new Date(a.date)});
    var best=Math.max.apply(null,rs.map(function(r){return Number(r.accuracy)||0}));
    var recent=rs.slice(0,3),avg=Math.round(recent.reduce(function(s,r){return s+(Number(r.accuracy)||0)},0)/recent.length);
    if(me)me.innerHTML='<b>'+rs.length+' session'+(rs.length===1?'':'s')+'</b> · Best <span class="'+scoreClass(best)+'">'+best+'%</span> · Last '+day(rs[0].date);
    info.push({card:card,n:rs.length,avg:avg});
  });
  var stats=document.getElementById('drillStats');
  if(stats)stats.innerHTML='<div class="rp-stat"><b>'+tried+'/'+cards.filter(has).length+'</b><span>Drills tried</span></div><div class="rp-stat"><b>'+total+'</b><span>Sessions</span></div><div class="rp-stat"><b>'+week+'</b><span>This week</span></div>';
  // Suggest a drill the player has not tried; once all are tried, the one with the lowest recent score.
  var open=info.filter(function(x){return !x.card.querySelector('.qb-badge')});
  if(!open.length)open=info;
  var fresh=open.filter(function(x){return !x.n}),pick,why;
  if(fresh.length){
    // A new player starts with Read & Throw, or with something else if they just finished it as a guest.
    var guestDone=localStorage.getItem('qbsense_guest_done'),other=fresh.filter(function(x){return x.card.getAttribute('data-key')!=='qbsense_readthrow_results'});
    if(guestDone&&other.length)fresh=other;
    pick=(!total&&!guestDone&&fresh.filter(function(x){return x.card.getAttribute('data-key')==='qbsense_readthrow_results'})[0])||fresh[0];why=total?'You have not tried this one'+(say?' in '+say:'')+' yet':'Suggested first drill';
  }
  else{pick=open.slice().sort(function(a,b){return a.avg-b.avg})[0];why='Your lowest recent score: '+pick.avg+'%'}
  var next=document.getElementById('drillNext'),link=pick&&(mode!=='all'&&into(pick.card)||pick.card.querySelector('a[href]')),name=pick&&pick.card.querySelector('.dr-name b');
  if(next&&link&&name){
    next.href=link.getAttribute('href');
    next.querySelector('span').innerHTML=(fresh.length?'Try ':'Work on ')+name.textContent.replace(/[&<>]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;'}[c]})+'<small>'+why+'</small>';
  }
}
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-page="drills"],[data-goto="drills"]'))setTimeout(render,0)});
window.addEventListener('storage',render);
window.addEventListener('pageshow',render);
// plan-gate.js reports the account after sign-in: locked drills and the order of the 2D and 3D buttons are known then.
window.addEventListener('qbplan',render);
render();
})();
