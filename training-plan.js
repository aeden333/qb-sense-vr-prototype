(function(){
function load(key){try{return JSON.parse(localStorage.getItem(key)||'[]')}catch(e){return[]}}
// The mode the plan is for: the one chosen above the numbers, or the one the drills open in.
function planMode(){
  var m=window.QBMode?QBMode.now():'all';
  if(m==='all'){try{m=localStorage.getItem('qbsense_style')}catch(e){m=''}}
  return m==='7v7'||m==='5v5'?m:'11v11';
}
// Advice that does not fit every mode. 7v7 has no pass rush, timeouts or spike; in 5v5 a rusher starts 7 yards off.
var TIPS={
  '7v7':{accuracy:'Find an open receiver before the throw clock runs out.',pressure:'When the one blitz of the game comes, get the ball to the quick outlet sooner.',clock:'The clock never stops in 7v7: throw on time and snap again right after the play.'},
  '5v5':{accuracy:'Find an open receiver before the rusher or the pass clock gets you.',pressure:'Nobody blocks in 5v5: find the rusher early and get to the quick outlet sooner. If you have to move, step aside late.',blitz:'Find the rusher before the snap: who backs up to the 7-yard marker, and who takes that defender\u2019s man.'}
};
function weakest(){
  var me=localStorage.getItem('qbsense_user')||'guest',mode=planMode();
  function mine(r){return (r.email||'guest')===me&&(!window.QBMode||QBMode.of(r)===mode)}
  // With a score (3D, grades.js), the focus is what cost the most points in the last ten sessions, as on the Progress tab.
  var scored=[];
  (window.QB_RESULT_KEYS||[]).forEach(function(k){load(k[0]).forEach(function(r){if(mine(r)&&QBGrades.hasScore(r))scored.push(r)})});
  scored.sort(function(a,b){return new Date(a.date)-new Date(b.date)});
  var parts=QBGrades.partsOf(scored.slice(-10));
  if(parts)return {k:'score',tip:QBGrades.focus(parts)};
  var gs=load('qbsense_game_results').filter(function(r){return mine(r)});
  var pr=load('qbsense_progression_results').filter(function(r){return mine(r)});
  var bl=load('qbsense_blitz_results').filter(function(r){return mine(r)});
  var rz=load('qbsense_redzone_results').filter(function(r){return mine(r)});
  var tm=load('qbsense_twominute_results').filter(function(r){return mine(r)});
  // The 3D drills: Read & Throw saves a 10-rep series, Pocket Pressure and 3D Blitz Recognition one
  // record per rep (so their last five reps are averaged).
  var rt=load('qbsense_readthrow_results').filter(function(r){return mine(r)});
  var pk=load('qbsense_pocket_results').filter(function(r){return mine(r)});
  var b3=load('qbsense_blitz3d_results').filter(function(r){return mine(r)});
  var recent=function(list){var l=list.slice(-5);return l.reduce(function(s,r){return s+(Number(r.accuracy)||0)},0)/l.length};
  var cats=[];
  if(rt.length){var rr=rt[rt.length-1];cats.push({k:'reads',v:1-(Number(rr.accuracy)||0)/100,tip:'Read the coverage and throw to an open receiver, on time.'})}
  if(pk.length)cats.push({k:'pressure',v:1-recent(pk)/100,tip:'Under pressure, find the quick outlet sooner, and move off the rush before you throw.'});
  if(b3.length)cats.push({k:'blitz',v:1-recent(b3)/100,tip:'Find the blitzer before the snap: the linebackers\' depth, the nickel and the safeties.'});
  if(gs.length){var g=gs[gs.length-1];var acc=Number(g.accuracy)||0;cats.push({k:'accuracy',v:1-acc/100,tip:'Find an open receiver before the rush gets home.'});if(g.avgTime!=null){var t=Number(g.avgTime);cats.push({k:'decision',v:Math.max(0,t/2.0-1),tip:'Get the ball out faster — read progression, then throw.'})}if(g.forced){var reps=g.att||g.total;var fr=reps?g.forced/reps:0;cats.push({k:'forced',v:fr,tip:'Do not force into coverage. Take the checkdown or throw it away.'})}if(g.pressureAtt){var pA=g.pressureAtt,pC=g.pressureComp||0;cats.push({k:'pressure',v:1-pC/pA,tip:'Under pressure, get to the quick outlet sooner.'})}}
  if(bl.length){var b=bl[bl.length-1];var ba=Number(b.accuracy)||0;cats.push({k:'blitz',v:1-ba/100,tip:'Identify the extra rusher before the snap.'})}
  if(tm.length){var t2=tm[tm.length-1];var ta=Number(t2.accuracy)||0;cats.push({k:'clock',v:1-ta/100,tip:'Manage the clock — use timeouts or spike when needed.'})}
  if(!cats.length)return {k:'reads',v:0.5,tip:'Start in 3D: read the coverage from the quarterback\u2019s eyes and throw to an open receiver.'};
  cats.sort(function(a,b){return b.v-a.v});
  var own=TIPS[mode]&&TIPS[mode][cats[0].k];
  if(own)cats[0].tip=own;
  return cats[0];
}
// Today's plan: Read & Throw, then Game Situations and the Two-Minute Drill in their 3D quarterback
// view (?view=3d), the closest thing to the real field. Read & Throw is first: it is a new player's
// first free drill, and it starts right away.
// The focus line comes from the latest results.
function plan(){
  var rt={n:'Read & Throw',u:'read-throw.html',why:'Read the coverage from the quarterback’s eyes, then throw to an open receiver.'};
  var gs={n:'Game Situations (3D)',u:'game-scenarios.html?view=3d',why:'Real football moments in 3D: down, distance, the clock and the read.'};
  var tm={n:'Two-Minute Drill (3D)',u:'twominute-sim.html?view=3d',why:'Drive the field against the clock in 3D: manage timeouts, spikes and the sideline.'};
  var mode=planMode();
  if(mode==='7v7')tm.why='Drive the field in 3D against a clock that never stops: read fast, throw and snap again.';
  // Each drill opens in the plan's mode.
  [rt,gs,tm].forEach(function(d){d.u+=(d.u.indexOf('?')<0?'?':'&')+'style='+mode});
  // Someone who just finished the guest series (plan-gate.js) has played Read & Throw: something new first.
  var fresh=localStorage.getItem('qbsense_guest_done')&&!sessions().length;
  return {mode:mode,focus:weakest(),drills:fresh?[gs,tm,rt]:[rt,gs,tm]};
}
// Every session of this player, newest first, with the drill's name (as on the Results tab).
function sessions(){
  var me=localStorage.getItem('qbsense_user')||'guest',all=[];
  (window.QB_RESULT_KEYS||[]).forEach(function(k){
    load(k[0]).forEach(function(r){if((r.email||'guest')===me)all.push({drill:k[1],label:window.drillLabel?drillLabel(k[1],r):k[1],date:r.date,style:r.style,acc:Number(r.accuracy)||0,score:QBGrades.hasScore(r)?r.score:null,challenge:!!r.challenge})});
  });
  all.sort(function(a,b){return new Date(b.date)-new Date(a.date)});
  return all;
}
var PAGES={'Read & Throw':'read-throw.html','Progression Reads':'progression-sim.html','Blitz Recognition':'blitz-sim.html','Blitz Recognition (3D)':'blitz-3d.html','Red-Zone Decisions':'redzone-sim.html','Two-Minute Drill':'twominute-sim.html','Game Situations':'game-scenarios.html','3D Pocket Pressure':'pocket-pressure-3d.html'};
var DAY_GOAL=5;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function ringSvg(n,goal){
  var r=42,c=2*Math.PI*r,f=Math.min(1,n/goal),NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');
  svg.setAttribute('viewBox','0 0 104 104');svg.setAttribute('role','img');svg.setAttribute('aria-label',n+' of '+goal+' training days this week');
  svg.innerHTML='<defs><linearGradient id="hmRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22D3EE"/><stop offset="1" stop-color="#4ADE80"/></linearGradient></defs>'+
    '<circle cx="52" cy="52" r="'+r+'" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="11"/>'+
    (f?'<circle cx="52" cy="52" r="'+r+'" fill="none" stroke="url(#hmRing)" stroke-width="11" stroke-linecap="round" stroke-dasharray="'+(c*f).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 52 52)"/>':'')+
    '<text x="52" y="58" text-anchor="middle" font-size="22" font-weight="900" fill="#fff">'+n+'/'+goal+'</text>';
  return svg;
}
// The hero's side panel: training days this week (Monday on), the day streak and the last drill.
function renderPanel(all,p){
  var panel=document.getElementById('homePanel');if(!panel)return;
  panel.textContent='';
  panel.appendChild(el('div','rs-kicker','This week'));
  var start=new Date();start.setHours(0,0,0,0);start.setDate(start.getDate()-((start.getDay()+6)%7));
  var days={},trained={};all.forEach(function(s){var d=new Date(s.date);trained[d.toDateString()]=true;if(d>=start)days[d.toDateString()]=true});
  var n=Object.keys(days).length;
  var d=new Date();if(!trained[d.toDateString()])d.setDate(d.getDate()-1);
  var streak=0;while(trained[d.toDateString()]){streak++;d.setDate(d.getDate()-1)}
  var week=el('div','hm-week');week.appendChild(ringSvg(n,DAY_GOAL));
  var txt=el('div');
  txt.appendChild(el('b',null,n>=DAY_GOAL?'Goal reached':n?(DAY_GOAL-n)+' more day'+(DAY_GOAL-n===1?'':'s'):'Start your week'));
  txt.appendChild(el('small',null,n>=DAY_GOAL?'You trained '+n+' days this week. Keep it rolling.':'Goal: train '+DAY_GOAL+' days a week.'));
  if(streak)txt.appendChild(el('span','hm-streak','🔥 '+streak+'-day streak'));
  week.appendChild(txt);panel.appendChild(week);
  // The weekly challenge has one try and its own card below: there is nothing to jump back into.
  var latest=all[0],last=all.filter(function(s){return !s.challenge})[0],box=el('div','hm-last'),info=el('div'),a=el('a');
  if(last){
    info.appendChild(el('span',null,'Jump back in'));info.appendChild(el('b',null,last.label+' · '+(last.score!=null?last.score+' / 100 ('+QBGrades.letter(last.score)[0]+')':last.acc+'%')));
    a.href=(PAGES[last.drill]||'#')+(PAGES[last.drill]?'?style='+(window.QBMode?QBMode.of(last):'11v11'):'');a.textContent='Play again →';
  }else{
    var first=p.drills[0];
    info.appendChild(el('span',null,first.n==='Read & Throw'&&!latest?'Your first rep':'Your next drill'));info.appendChild(el('b',null,first.n));
    a.href=first.u;a.textContent='Start →';
  }
  box.appendChild(info);box.appendChild(a);panel.appendChild(box);
  var line=document.getElementById('homeLine');
  if(line&&latest){
    var dayN=Math.round((new Date().setHours(0,0,0,0)-new Date(new Date(latest.date).setHours(0,0,0,0)))/864e5);
    var when=dayN<=0?'today':dayN===1?'yesterday':dayN+' days ago';
    line.className='hm-line';
    line.textContent=all.length+' session'+(all.length===1?'':'s')+' logged. Your last one was '+(latest.challenge?'the ':'')+latest.label+' '+when+'. Your plan for today is below.';
  }
}
function render(){
  var home=document.getElementById('home');
  if(!home)return;
  var old=document.getElementById('dailyPlan');
  if(old)old.remove();
  var p=plan(),all=sessions();
  renderPanel(all,p);
  var card=el('div','rs-card hm-plan');card.id='dailyPlan';
  card.appendChild(el('h3',null,'Today’s training plan: '+(p.mode==='5v5'?'5v5 flag':p.mode)));
  card.appendChild(el('p','rs-sub','Read & Throw, Game Situations and the Two-Minute Drill, in 3D from the quarterback\u2019s eyes. Start at the top and work down.'));
  var focus=el('div','hm-focus');focus.appendChild(el('b',null,'Focus'));focus.appendChild(el('span',null,p.focus.tip));card.appendChild(focus);
  var grid=el('div','hm-drills');
  p.drills.forEach(function(d,i){
    var box=el('div','hm-drill');
    box.appendChild(el('div','hm-num',String(i+1)));
    box.appendChild(el('h4',null,d.n));
    box.appendChild(el('p',null,d.why));
    var a=el('a','btn primary',i?'Start drill':'Start here →');a.href=d.u;box.appendChild(a);
    grid.appendChild(box);
  });
  card.appendChild(grid);
  var stats=home.querySelector('.stats');
  if(stats)stats.after(card);else home.appendChild(card);
}
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-page="home"]'))setTimeout(render,0)});
window.addEventListener('storage',render);
// plan-gate.js reports the account after sign-in.
window.addEventListener('qbplan',render);
render();
})();
