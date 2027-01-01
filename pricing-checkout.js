(function(){
'use strict';
// The Stripe customer portal login link (Stripe dashboard: Settings > Billing > Customer portal).
// Players sign in there with their email to switch or cancel their package.
var PORTAL_LINK='https://billing.stripe.com/p/login/00wcMYf6m0of0Vidijdwc00';
// The pause switch for checkout. false = checkout is paused: plans can be browsed but not bought, and
// everything on the site is open while packages are paused (see PACKAGES_ON in plan-gate.js).
var PAYMENTS_ON=true;
var PAUSED_TEXT='Checkout is paused for now. Every drill and feature is free to use while packages are paused.';
// Shown to admin accounts (ADMIN_UIDS in plan-gate.js), which have full access without paying.
var ADMIN_TEXT='Admin account: you have full access to everything (All-Pro). No package or payment needed.';
// parents.html has its own copy of these payment links and of PAYMENTS_ON: change both together.
// trial: the free days, only for the texts here. What counts is the free trial set on the Stripe payment links: change both.
function inject(){
var pricing=document.getElementById('pricing');
if(!pricing||document.getElementById('checkoutCard'))return;
var plans={starter:{name:'Rookie',trial:1,price:20,link:'https://buy.stripe.com/4gM14gcYe5Iz6fC0vxdwc03',yearPrice:200,yearLink:'https://buy.stripe.com/5kQ14gaQ68UL6fC6TVdwc04'},pro:{name:'Varsity',trial:1,price:30,link:'https://buy.stripe.com/dRm00ccYe5IzfQc923dwc05',yearPrice:300,yearLink:'https://buy.stripe.com/28E8wIbUa2wndI44LNdwc06'},team:{name:'All-Pro',price:75,link:'',comingSoon:true}};
// Packages that cannot be bought yet. All-Pro includes VR headset training and rental, which have not
// launched: it stays visible with "Coming soon" and no way to buy it. Remove comingSoon when VR launches
// (and reactivate its Stripe payment link, which stays deactivated until then), and add it to the packages below.
var card=document.createElement('div');
card.id='checkoutCard';card.className='card';card.style.scrollMarginTop='calc(88px + env(safe-area-inset-top,0px))';
// Kept short on purpose: package, monthly or yearly, price, button. What each package holds is on the cards above.
function option(group,value,name,note,on){return '<label><input type="radio" name="'+group+'" value="'+value+'"'+(on?' checked':'')+'><span><b>'+name+'</b><small>'+note+'</small></span></label>';}
// The first paragraph is replaced in the iPhone app (app-mode.js).
card.innerHTML='<h2></h2><p class="ck-intro">Pick a package, then monthly or yearly.</p>'+
'<fieldset class="ck-pick" id="checkoutPlan"><legend>Package</legend>'+option('checkoutPlan','starter','Rookie','All 2D drills')+option('checkoutPlan','pro','Varsity','2D and 3D drills')+'</fieldset>'+
'<fieldset class="ck-pick" id="checkoutBilling"><legend>Billing period</legend>'+option('checkoutBilling','monthly','Monthly','Cancel anytime',true)+option('checkoutBilling','annual','Yearly','2 months free')+'</fieldset>'+
'<div id="checkoutTotal" class="ck-total" aria-live="polite"></div><p class="ck-card" hidden>Use a card with enough money on it when the free trial ends. Prepaid cards are often declined.</p><p id="checkoutStatus" role="status"></p><button type="button" class="btn primary" id="checkoutButton" disabled>Continue to secure checkout</button>'+
'<p class="ck-fine">Renews automatically until you cancel. New subscribers can get a full refund within 14 days of their first payment. Tax may be added at checkout. By paying you confirm that you are 18 or older and accept the <a href="terms.html">Terms of Use</a>.</p>'+
// Always there, also with a package: EU law asks for both, one tap away (withdraw.html).
'<p class="ck-legal"><a href="withdraw.html">Withdraw from contract here</a> · <a href="withdraw.html?do=cancel">Cancel a subscription</a></p>';
pricing.appendChild(card);
// A group of choices, used like a menu: value, "change", focus.
function group(id){
var box=card.querySelector('#'+id);
return {
get value(){var on=box.querySelector('input:checked');return on?on.value:'';},
set value(v){box.querySelectorAll('input').forEach(function(input){input.checked=input.value===v;});},
note:function(v,words){box.querySelector('input[value="'+v+'"]').parentNode.querySelector('small').textContent=words;},
addEventListener:function(type,run){box.addEventListener(type,run);},
show:function(on){box.hidden=!on;},
focus:function(options){(box.querySelector('input:checked')||box.querySelector('input')).focus(options);}
};
}
var billing=group('checkoutBilling');
// The price and Stripe payment link for the chosen billing period (yearly when the plan has one).
function choice(selected){var yearly=billing.value==='annual'&&selected.yearLink;return yearly?{price:selected.yearPrice,link:selected.yearLink,period:'year',note:' (2 months free)',trial:selected.trial}:{price:selected.price,link:selected.link,period:'month',note:'',trial:selected.trial,first:offer?selected.price*(100-offer.percent)/100:null};}
// The discount on the first month (api/offer.js), monthly packages only: the limited offer for the first buyers, or the
// player's own after signing up with an ambassador's code. Null when there is none, it is used up, or the server cannot say.
// asking: the question to the server that is still open. answered: false until the server has said whether there is an offer.
// own: this player came from an ambassador. lost: the server could not be asked at all. offerFor: the account this is about.
var offer=null,asking=null,answered=false,own=false,lost=false,warned=false,offerFor,asks=0;
function money(n){return n%1?n.toFixed(2):String(n);}
// Who it is for is known once plan-gate.js has read the account. Someone with a package has nothing to buy here.
function askFor(){
var account=window.qbAccount;
if(!PAYMENTS_ON||!account||account.uid===offerFor)return;
offer=null;answered=own=lost=warned=false;
if(account.admin||(account.plan&&account.plan!=='none'))return;
offerFor=account.uid;loadOffer();
}
// fresh: ask the server again, not only once per page.
function loadOffer(fresh){
var mine=++asks;
return asking=Promise.resolve(window.qbOffer?window.qbOffer(fresh):null).catch(function(){return null;}).then(function(data){
if(mine!==asks)return asking; // asked again meanwhile
asking=null;answered=Boolean(data&&!data.unavailable);lost=!data;
if(data)own=Boolean(data.own);
var o=data&&data.offer;
offer=o&&(!o.limit||o.left>0)&&o.percent>0&&/^[A-Z0-9]+$/i.test(o.code)?o:null;
showOffer();update();
// A press is still waiting for the account: update() has just cleared what it says.
if(waiting&&waiting===plan.value+billing.value)showWaiting();
});
}
function showOffer(){
var account=window.qbAccount;
var has=account&&(account.admin||(account.plan&&account.plan!=='none'));
var on=Boolean(offer&&!has&&!failed());
var banner=pricing.querySelector('#offerBanner');
if(!on){if(banner)banner.remove();}
else{
if(!banner){banner=document.createElement('div');banner.id='offerBanner';banner.setAttribute('role','status');banner.style.cssText='margin:16px 0 22px;padding:14px 18px;border-radius:14px;background:#FACC15;color:#0A1628;font-size:15px;line-height:1.45;font-weight:700';pricing.insertBefore(banner,pricing.querySelector('#qbParentBox')||pricing.querySelector('.pricing-grid'));}
banner.innerHTML='<b style="font-size:18px;font-weight:900">'+Number(offer.percent)+'% off your first month</b><br>'+(offer.limit?'For '+Number(offer.limit)+' buyers only, '+Number(offer.left)+(offer.left===1?' spot':' spots')+' left.':'With your referral code.')+' Monthly Rookie or Varsity. The discount is added for you at checkout, then the normal monthly price applies.';
}
Object.keys(sources).forEach(function(key){
if(plans[key].comingSoon)return;
var line=sources[key].querySelector('.offer-price');
// sale.js crosses out the normal price and shows the first month's.
var amount=sources[key].querySelector('.price-amount');
if(window.qbSale)window.qbSale.price(amount,key,on?offer:null);
if(!on){if(line)line.remove();return;}
if(!line){line=document.createElement('div');line.className='offer-price';line.style.cssText='align-self:flex-start;background:#FACC15;color:#0A1628;border-radius:8px;padding:6px 10px;font-size:13px;font-weight:900';amount.after(line);}
line.textContent=window.qbSale?'Then $'+plans[key].price+'/month, cancel anytime.':'$'+money(plans[key].price*(100-offer.percent)/100)+' for your first month';
});
}
var plan=group('checkoutPlan'),total=card.querySelector('#checkoutTotal'),button=card.querySelector('#checkoutButton'),status=card.querySelector('#checkoutStatus');
var sources={};
pricing.querySelectorAll('.price-card').forEach(function(source){
var tier=source.querySelector('.price-tier');
var name=tier?tier.textContent.trim().toLowerCase():'';
var key=name==='rookie'?'starter':name==='varsity'?'pro':name==='all-pro'?'team':null;
if(!key)return;
sources[key]=source;
var choose=source.querySelector('button');
if(choose&&plans[key].comingSoon){choose.disabled=true;choose.textContent='Coming soon';choose.title='All-Pro launches with VR training. Rookie and Varsity are available now.';return;}
if(choose)choose.addEventListener('click',function(event){event.preventDefault();plan.value=key;update();card.scrollIntoView({behavior:'smooth',block:'start'});(subscriber()||failed()?button:plan).focus({preventScroll:true});});
});
// One line of the price box: when, how much, and what comes after.
function line(when,amount,note){
var row=document.createElement('div'),label=document.createElement('span'),value=document.createElement('span'),sum=document.createElement('b');
label.textContent=when;sum.textContent=amount;value.appendChild(sum);
if(note)value.appendChild(document.createTextNode(' '+note));
row.appendChild(label);row.appendChild(value);total.appendChild(row);
}
// Someone who already has a package and is not an admin: the button leads to Stripe's page for changing or
// cancelling it, instead of a second payment, also while checkout is paused. Only with a package of their own: one from a team is the coach's.
function subscriber(){var account=window.qbAccount;return account&&account.uid&&!account.admin&&account.plan&&account.plan!=='none'?account:null;}
// The last payment of their package failed (plan-gate.js): they change the card, and do not start a second subscription.
function failed(){var account=window.qbAccount;return Boolean(account&&account.failed);}
function update(){
var member=subscriber(),cardNote=card.querySelector('.ck-card');
cardNote.hidden=true; // shown again below, only when a free trial can be started
plan.show(!member&&!failed());billing.show(!member&&!failed());
button.hidden=Boolean(member&&member.team);button.textContent=member?'Manage subscription':'Continue to secure checkout';
card.querySelector('.ck-fine').hidden=button.hidden||failed();
if(failed()){
card.querySelector('h2').textContent='Your last payment did not work';card.querySelector('.ck-intro').hidden=true;
total.textContent='Change your card. Your package comes back when the payment works. Did a parent pay? Use their email.';
status.textContent='';button.textContent='Change card';button.disabled=false;return;
}
if(member){
card.querySelector('h2').textContent=member.team?'Your package':'Your subscription';card.querySelector('.ck-intro').hidden=true;
total.textContent='You have '+(plans[member.plan]?plans[member.plan].name:'a package')+(member.team?' through your team.':'.');
status.textContent=member.team?'There is nothing for you to pay or cancel here. Players can ask their coach. Coaches can write to hello@qbsense.com.':'To change or cancel it, press the button. Stripe then emails a login link to the address that was used to pay. If a parent paid, enter their email there.';
button.disabled=false;return;
}
var selected=plans[plan.value],account=window.qbAccount,admin=Boolean(account&&account.admin);
total.replaceChildren();
card.querySelector('h2').textContent=admin?'Your subscription':'Start your '+(plans.starter.trial===1?'free day':plans.starter.trial+' free days');
card.querySelector('.ck-intro').hidden=admin;
billing.note('monthly',selected?'$'+selected.price+'/month':'Cancel anytime');
billing.note('annual',selected?'$'+selected.yearPrice+'/year, 2 months free':'2 months free');
if(admin&&PAYMENTS_ON){total.textContent='Nothing to pay with this account.';status.textContent='';button.disabled=!selected||!selected.link;return;}
if(!selected){total.textContent='Pick a package to see your price.';status.textContent=PAYMENTS_ON?'':PAUSED_TEXT;button.disabled=true;return;}
var pick=choice(selected),after='After '+pick.trial+' free day'+(pick.trial===1?'':'s');
if(pick.trial)line('Today','$0');
if(pick.first!=null)line(pick.trial?after:'Today','$'+money(pick.first),'for your first month, then $'+pick.price+'/'+pick.period);
else line(pick.trial?after:'Today','$'+pick.price+'/'+pick.period);
if(!PAYMENTS_ON){button.disabled=true;status.textContent=PAUSED_TEXT;return;}
button.disabled=!pick.link;
// Stripe checks at the start of the trial that the card is real, not that there is money on it. parents.html says the same.
cardNote.hidden=!(pick.link&&pick.trial);
status.textContent=pick.link?(pick.trial?'You enter your card on Stripe’s secure page. '+(pick.trial===1?'Cancel within 24 hours':'Cancel before the '+pick.trial+' days end')+' and you pay nothing.':'You will go to Stripe’s secure checkout to pay.'):'Checkout is not connected yet. A Stripe Payment Link is required before payments can be accepted.';
}
plan.addEventListener('change',update);billing.addEventListener('change',update);
// The checkout carries the player's account id, so the webhook (api/stripe-webhook.js) can put the
// package on the right account. A player who already has a package changes or cancels it in the
// Stripe customer portal instead of starting a second subscription.
// Analytics (analytics.js): checkout_click only when the player is sent to Stripe, checkout_blocked {reason} when a press stops first,
// manage_click when someone with a package goes to Stripe's page to change or cancel it.
function track(name,extra){try{if(window.qbTrack)window.qbTrack(name,Object.assign({plan_name:plan.value,transport_type:'beacon'},extra||{}));}catch(e){}}
// plan-gate.js reads the account and its package a moment after the page opens or the player logs in. Until then
// window.qbAccount is empty, which does not mean signed out: wait for its "qbplan" event. Null when it takes too long.
function knownAccount(){
if(window.qbAccount)return Promise.resolve(window.qbAccount);
return new Promise(function(done){
var timer=setTimeout(finish,15000);
function finish(){clearTimeout(timer);window.removeEventListener('qbplan',finish);done(window.qbAccount||null);}
window.addEventListener('qbplan',finish);
});
}
var presses=0,waiting='';
function showWaiting(){button.disabled=true;status.textContent='Opening checkout…';}
button.addEventListener('click',async function(){
var member=subscriber();
if(member||failed()){
if(member&&member.team)return;
var manage=new URL(PORTAL_LINK),email=window.qbAccount.email;
if(email)manage.searchParams.set('prefilled_email',email);
track('manage_click',member?{plan_name:member.plan}:{plan_name:'none',from:'failed_checkout'});window.location.assign(manage.href);
return;
}
var selected=plans[plan.value];if(!selected||!selected.link||selected.comingSoon)return;
if(!PAYMENTS_ON){status.textContent=PAUSED_TEXT;track('checkout_blocked',{reason:'paused'});return;}
var press=++presses,picked=plan.value+billing.value,account=window.qbAccount;
// False once the player pressed again, chose something else or left this tab: then do not take them to the payment.
function wanted(){return press===presses&&picked===plan.value+billing.value&&pricing.classList.contains('active');}
if(!account){
waiting=picked;showWaiting();
account=await knownAccount();
waiting='';update();showManage();
if(!wanted())return;
if(!account){status.textContent='Your account is still loading. Check your internet connection, then press the button again.';track('checkout_blocked',{reason:'loading'});return;}
}
if(!account.uid){status.textContent='Sign in before choosing a package.';track('checkout_blocked',{reason:'signed_out'});return;}
if(account.admin){status.textContent=ADMIN_TEXT;track('checkout_blocked',{reason:'admin'});return;}
// They pressed "checkout" before their package was known. The card now says what they have: do not send them on to
// Stripe's login page, which is not what they asked for.
if(subscriber()){track('checkout_blocked',{reason:'has_package'});return;}
// They have bought before: wait until it is known whether that payment failed.
if(account.failing){
waiting=picked;showWaiting();
var bad=await account.failing;
waiting='';update();
if(bad||!wanted()){if(bad)track('checkout_blocked',{reason:'payment_failed'});return;}
}
// The last spots can go while this page is open: check again, and show the normal price before paying.
// A quick press comes before the server has said whether there is an offer: wait for it, and ask once more if it could
// not say. Without this the player went to the payment at the full price.
var promised=choice(selected).first,monthly=choice(selected).period==='month';
if(monthly&&(promised!=null||!answered)){
waiting=picked;showWaiting();
var early=asking;
await (early||loadOffer(true));
if(early&&!answered)await loadOffer(true);
waiting='';update();
if(!wanted())return;
// A player with an ambassador's code was promised the discount: say it before they pay the normal price. Without an
// answer nobody knows who has one, so everybody is told once.
if(!offer&&!answered&&(own||lost)&&!warned){warned=true;track('checkout_blocked',{reason:'offer_not_loaded'});status.textContent='We could not check for a first-month discount. Try again in a minute, or press again to pay the normal price.';return;}
if(offer&&promised!=null&&choice(selected).first!==promised){track('checkout_blocked',{reason:'offer_changed'});status.textContent='The first-month price has changed. The new price is shown above. Press the button again to continue.';return;}
if(promised!=null&&!offer){track('checkout_blocked',{reason:'offer_gone'});status.textContent='The first-month discount is no longer available. The normal price is shown above. Press the button again to continue.';return;}
}
try{
var url=new URL(choice(selected).link);
if(url.protocol!=='https:'||url.hostname!=='buy.stripe.com')throw new Error('bad link');
url.searchParams.set('client_reference_id',account.uid);
if(account.email)url.searchParams.set('prefilled_email',account.email);
if(choice(selected).first!=null)url.searchParams.set('prefilled_promo_code',offer.code);
// The payment page in the player's language (lang.js). Empty in English.
if(window.qbLang&&window.qbLang.stripe)url.searchParams.set('locale',window.qbLang.stripe);
// Remembered for the purchase event that plan-gate.js sends once the payment is confirmed.
try{var pick=choice(selected);localStorage.setItem('qbsense_checkout',JSON.stringify({plan:plan.value,name:selected.name,price:pick.first!=null?pick.first:pick.price,period:pick.period,trial:pick.trial||0,at:Date.now()}));}catch(e){}
track('checkout_click',{checkout_environment:'live',billing_period:choice(selected).period,trial_days:choice(selected).trial||0});
window.location.assign(url.href);
}catch(error){status.textContent='The checkout link is invalid.';}
});
// Admin accounts have full access without a subscription: say so above the button.
function showManage(){
var account=window.qbAccount;
var manage=card.querySelector('#manageSubscription');
var admin=Boolean(account&&account.admin);
if(manage)manage.remove();
if(!admin)return;
manage=document.createElement('p');manage.id='manageSubscription';
manage.textContent=ADMIN_TEXT;manage.style.fontWeight='700';button.disabled=true;
card.insertBefore(manage,button);
}
// Also when another player logs in on the open page: update() clears the previous player's message and button.
window.addEventListener('qbplan',function(){askFor();update();showManage();showOffer();});
window.addEventListener('qboffer',function(){if(offerFor!==undefined)loadOffer();}); // the code was sent late, or typed (plan-gate.js)
window.addEventListener('qbfailed',function(){update();showOffer();});
showManage();
update();
// "Buy it myself" (plan-gate.js; from a drill index.html?buy=pro#pricing): straight to this card, with that package picked.
window.qbBuy=function(key,opening){
if(plans[key]&&!plans[key].comingSoon){plan.value=key;update();}
if(window.qbPackages)window.qbPackages(opening,card);
};
var buy=location.hash==='#pricing'&&/[?&]buy(?:=(\w+))?(?:&|$)/.exec(location.search),visit=performance.getEntriesByType('navigation')[0];
// Not after a reload or "Back": the browser returns to the place the player had left.
if(buy&&(!visit||visit.type==='navigate'))window.qbBuy(buy[1],true);
askFor();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',inject);else inject();
})();