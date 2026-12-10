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
function inject(){
var pricing=document.getElementById('pricing');
if(!pricing||document.getElementById('checkoutCard'))return;
var plans={starter:{name:'Rookie',price:20,link:'https://buy.stripe.com/4gM14gcYe5Iz6fC0vxdwc03',yearPrice:200,yearLink:'https://buy.stripe.com/5kQ14gaQ68UL6fC6TVdwc04'},pro:{name:'Varsity',price:30,link:'https://buy.stripe.com/dRm00ccYe5IzfQc923dwc05',yearPrice:300,yearLink:'https://buy.stripe.com/28E8wIbUa2wndI44LNdwc06'},team:{name:'All-Pro',price:75,link:'',comingSoon:true}};
// Packages that cannot be bought yet. All-Pro includes VR headset training and rental, which have not
// launched: it stays visible with "Coming soon" and no way to buy it. Remove comingSoon when VR launches
// (and reactivate its Stripe payment link, which stays deactivated until then).
var card=document.createElement('div');
card.id='checkoutCard';card.className='card';card.style.scrollMarginTop='120px';
card.innerHTML='<h2>Start your subscription</h2><p>Select your plan below or use a Choose button above. Hardware offers remain visible for reference, but cannot be purchased yet.</p><div class="field"><label for="checkoutPlan">Choose your plan</label><select id="checkoutPlan"><option value="">Select a plan</option><option value="starter">Rookie — $20/month</option><option value="pro">Varsity — $30/month</option><option value="team" disabled>All-Pro — coming soon</option></select></div><div id="checkoutDetails"></div><div class="field"><label for="checkoutBilling">Billing period</label><select id="checkoutBilling"><option value="monthly">Monthly</option><option value="annual">Yearly — 2 months free</option></select></div><div class="field"><label for="checkoutHeadset">VR headset rental — Coming soon</label><select id="checkoutHeadset" disabled><option>Coming soon — unavailable for purchase</option></select></div><div class="field"><label for="checkoutVest">Haptic vest — Coming soon</label><select id="checkoutVest" disabled><option>Coming soon — unavailable for purchase</option></select></div><div id="checkoutTotal" class="price-total" aria-live="polite"></div><p id="checkoutStatus" role="status"></p><button type="button" class="btn primary" id="checkoutButton" disabled>Continue to secure checkout</button>';
pricing.appendChild(card);
var billing=card.querySelector('#checkoutBilling');
// The price and Stripe payment link for the chosen billing period (yearly when the plan has one).
function choice(selected){var yearly=billing.value==='annual'&&selected.yearLink;return yearly?{price:selected.yearPrice,link:selected.yearLink,period:'year',note:' (2 months free)'}:{price:selected.price,link:selected.link,period:'month',note:''};}
var plan=card.querySelector('#checkoutPlan'),details=card.querySelector('#checkoutDetails'),total=card.querySelector('#checkoutTotal'),button=card.querySelector('#checkoutButton'),status=card.querySelector('#checkoutStatus');
var sources={};
pricing.querySelectorAll('.price-card').forEach(function(source){
var tier=source.querySelector('.price-tier');
var name=tier?tier.textContent.trim().toLowerCase():'';
var key=name==='rookie'?'starter':name==='varsity'?'pro':name==='all-pro'?'team':null;
if(!key)return;
sources[key]=source;
var choose=source.querySelector('button');
if(choose&&plans[key].comingSoon){choose.disabled=true;choose.textContent='Coming soon';choose.title='All-Pro launches with VR training. Rookie and Varsity are available now.';return;}
if(choose)choose.addEventListener('click',function(event){event.preventDefault();plan.value=key;update();card.scrollIntoView({behavior:'smooth',block:'start'});plan.focus({preventScroll:true});});
});
function update(){
details.replaceChildren();
var selected=plans[plan.value];
if(selected&&selected.comingSoon){total.textContent=selected.name+' is coming soon, with VR training.';status.textContent='All-Pro cannot be bought yet. Choose Rookie or Varsity.';button.disabled=true;return;}
if(!selected){total.textContent='Select a plan to see your price.';status.textContent=PAYMENTS_ON?'Choose a software plan to continue to secure checkout.':PAUSED_TEXT;button.disabled=true;return;}
var source=sources[plan.value];
if(source){
var heading=document.createElement('h3');heading.textContent=selected.name+' — existing plan details';details.appendChild(heading);
var features=source.querySelector('.price-features');if(features)details.appendChild(features.cloneNode(true));
var offers=source.querySelector('.price-total');
if(offers){var label=document.createElement('p');label.textContent='Pricing information from your plan card (reference only; hardware is coming soon):';details.appendChild(label);details.appendChild(offers.cloneNode(true));}
}
var pick=choice(selected);
total.textContent=selected.name+' — $'+pick.price+'/'+pick.period+pick.note+', software only. No headset or vest included.';
if(!PAYMENTS_ON){button.disabled=true;status.textContent=PAUSED_TEXT;return;}
button.disabled=!pick.link;
status.textContent=pick.link?'You will go to Stripe’s secure checkout to pay.':'Checkout is not connected yet. A Stripe Payment Link is required before payments can be accepted.';
}
plan.addEventListener('change',update);billing.addEventListener('change',update);
// The checkout carries the player's account id, so the webhook (api/stripe-webhook.js) can put the
// package on the right account. A player who already has a package changes or cancels it in the
// Stripe customer portal instead of starting a second subscription.
button.addEventListener('click',function(){
var selected=plans[plan.value];if(!selected||!selected.link||selected.comingSoon)return;
if(!PAYMENTS_ON){status.textContent=PAUSED_TEXT;return;}
var account=window.qbAccount;
if(!account||!account.uid){status.textContent='Sign in before choosing a package.';return;}
if(account.admin){status.textContent=ADMIN_TEXT;return;}
if(account.plan&&account.plan!=='none'){
status.textContent='You already have a package. To change or cancel it, use Manage subscription.';
if(PORTAL_LINK)window.location.assign(PORTAL_LINK);
return;
}
try{
var url=new URL(choice(selected).link);
if(url.protocol!=='https:'||url.hostname!=='buy.stripe.com')throw new Error('bad link');
url.searchParams.set('client_reference_id',account.uid);
if(account.email)url.searchParams.set('prefilled_email',account.email);
// Remembered for the purchase event that plan-gate.js sends once the payment is confirmed.
try{var pick=choice(selected);localStorage.setItem('qbsense_checkout',JSON.stringify({plan:plan.value,name:selected.name,price:pick.price,period:pick.period,at:Date.now()}));}catch(e){}
window.location.assign(url.href);
}catch(error){status.textContent='The checkout link is invalid.';}
});
// After checkout, show the "Manage subscription" link to players who have a package.
function showManage(){
var account=window.qbAccount;
var manage=card.querySelector('#manageSubscription');
var admin=Boolean(account&&account.admin);
var paying=account&&account.plan&&account.plan!=='none';
if(!paying&&!admin){if(manage)manage.remove();return;}
if(manage)return;
manage=document.createElement('p');manage.id='manageSubscription';
// Admin accounts have full access without a subscription, so there is nothing to manage.
if(admin){manage.textContent=ADMIN_TEXT;manage.style.fontWeight='700';button.disabled=true;}
else if(PORTAL_LINK){var a=document.createElement('a');a.href=PORTAL_LINK;a.textContent='Manage subscription (change or cancel your package)';a.rel='noopener';manage.appendChild(a);}
else manage.textContent='To change or cancel your package, contact support.';
card.insertBefore(manage,button);
}
window.addEventListener('qbplan',showManage);
showManage();
update();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',inject);else inject();
})();