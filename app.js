const $=(s,c=document)=>c.querySelector(s), $$=(s,c=document)=>[...c.querySelectorAll(s)];
function readStoredCart(){try{const value=JSON.parse(localStorage.getItem('jopeem-cart')||'[]');return Array.isArray(value)?value:[]}catch{return[]}}
const state={category:'Cosmetics',subgroup:'all',search:'',limit:18,catalog:{},cart:readStoredCart(),number:'256788570123',branch:'Nyanama Trading Centre'};
const FEEDBACK_ENDPOINT="https://script.google.com/macros/s/AKfycbwt77YE3EHukWLKugkTHCh4Qty5oKSKxKv9o7F3OMEBpLqwmnYJPJd52BCxr4xqyXDl8g/exec";
const FEEDBACK_TYPES=["Website experience","Product availability","Service experience","Staff/customer care","Other"];
const BRANCHES={
  "Nyanama Trading Centre":{key:"nyanama",short:"Nyanama",hours:"7:00 AM–12 Midnight",notice:"Nyanama until 12 Midnight",phone:"256702774852",phoneDisplay:"0702 774 852",whatsapp:"256788570123",openMinutes:420,closeMinutes:1440,closeLabel:"12 Midnight",lat:0.27092,lng:32.55366,mapEmbedUrl:"https://www.google.com/maps/embed?pb=!1m17!1m12!1m3!1d3989.7737160787146!2d32.55108507766623!3d0.2709253640879764!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m2!1m1!2zMMKwMTYnMTUuMyJOIDMywrAzMycxMy4yIkU!5e0!3m2!1sen!2sug!4v1788962420904!5m2!1sen!2sug"},
  "Lebron Shopping Complex, Nalumunye":{key:"nalumunye",short:"Nalumunye",hours:"7:00 AM–10:00 PM",notice:"Nalumunye until 10:00 PM",phone:"256756744345",phoneDisplay:"0756 744 345",whatsapp:"256777094870",openMinutes:420,closeMinutes:1320,closeLabel:"10:00 PM",lat:0.26641,lng:32.53006,mapEmbedUrl:"https://www.google.com/maps/embed?pb=!1m17!1m12!1m3!1d3989.7751887389795!2d32.527485077666256!3d0.2664153640945249!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m2!1m1!2zMMKwMTUnNTkuMSJOIDMywrAzMSc0OC4yIkU!5e0!3m2!1sen!2sug!4v1788962294353!5m2!1sen!2sug"}
};
const escapeHtml=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const PREFERENCES_KEY='jopeem-preferences',PREFERENCES_VERSION=1,SAFE_PREFERENCE_CATEGORIES=new Set(['Cosmetics']),SAFE_PREFERENCE_GROUPS=new Set(['Shaving','Oral Care']);
const preferenceDefaults=()=>({version:PREFERENCES_VERSION,enabled:null,preferredBranch:'',categories:{},subgroups:{},recentItems:[],updatedAt:0});
function loadPreferences(){
  const fallback=preferenceDefaults();
  try{
    const raw=JSON.parse(localStorage.getItem(PREFERENCES_KEY)||'null');
    if(!raw||raw.version!==PREFERENCES_VERSION)return fallback;
    const result={...fallback,...raw,categories:{...(raw.categories||{})},subgroups:{...(raw.subgroups||{})},recentItems:Array.isArray(raw.recentItems)?raw.recentItems.slice(0,6):[]};
    Object.keys(result.categories).forEach(key=>{if(!SAFE_PREFERENCE_CATEGORIES.has(key))delete result.categories[key]});
    Object.keys(result.subgroups).forEach(key=>{if(!SAFE_PREFERENCE_GROUPS.has(key))delete result.subgroups[key]});
    if(result.enabled===false)result.preferredBranch='';
    result.recentItems=result.recentItems.filter(item=>(item&&SAFE_PREFERENCE_CATEGORIES.has(item.category))||(item&&SAFE_PREFERENCE_GROUPS.has(item.group))).slice(0,6);
    return result;
  }catch{return fallback}
}
let preferences=loadPreferences(),pendingPreferenceSignal=null;
if(preferences.preferredBranch&&BRANCHES[preferences.preferredBranch])state.branch=preferences.preferredBranch;
function savePreferences(){try{preferences.updatedAt=Date.now();localStorage.setItem(PREFERENCES_KEY,JSON.stringify(preferences))}catch{}}
function preferenceEnabled(){return preferences.enabled===true}
function isSafeProduct(category,group){return SAFE_PREFERENCE_CATEGORIES.has(category)||(category==='Sundries'&&SAFE_PREFERENCE_GROUPS.has(group))}
function ageScore(entry){const days=Math.max(0,(Date.now()-(entry.updatedAt||Date.now()))/86400000);return Math.max(0,Number(entry.score||0)*Math.pow(.85,days/30))}
function preferenceSignal(signal){
  if(!signal||!isSafeProduct(signal.category,signal.group))return;
  if(!preferenceEnabled()){
    if(preferences.enabled===null){pendingPreferenceSignal=signal;window.__jopeemPendingPreferenceSignal=signal;showPreferencePrompt()}
    return;
  }
  const bucket=signal.type==='category'?preferences.categories:preferences.subgroups;
  const key=signal.type==='category'?signal.category:signal.group;
  if(signal.type==='product'){
    const existing=preferences.recentItems.filter(item=>item.name!==signal.name);
    preferences.recentItems=[{name:signal.name,category:signal.category,group:signal.group,updatedAt:Date.now()},...existing].slice(0,6);
  }else{
    const current=bucket[key]||{score:0,updatedAt:0};
    bucket[key]={category:signal.category,score:Math.min(20,ageScore(current)+signal.weight),updatedAt:Date.now()};
  }
  savePreferences();renderQuickAccess();
}
function recordCategoryInterest(category){if(SAFE_PREFERENCE_CATEGORIES.has(category))preferenceSignal({type:'category',category,group:'',weight:1})}
function recordSubgroupInterest(category,group){if(group!=='all'&&isSafeProduct(category,group))preferenceSignal({type:'subgroup',category,group,weight:1.5})}
function recordProductInterest(product){if(isSafeProduct(product.category,product.group))preferenceSignal({type:'product',category:product.category,group:product.group,name:product.name,weight:3})}
function showPreferencePrompt(){
  const area=document.getElementById("quick-access"),items=document.getElementById("quick-access-items");
  if(!area||preferences.enabled!==null)return;
  area.hidden=false;
  items.innerHTML='<div class="quick-access-prompt"><b>Make future visits quicker?</b><p>We can remember safe browsing preferences on this device only. <button type="button" class="text-button" id="prompt-enable">Allow</button> <button type="button" class="text-button" id="prompt-decline">No thanks</button></p></div>';
}
function activatePreferences(){
  preferences.enabled=true;savePreferences();
  const signal=window.__jopeemPendingPreferenceSignal;
  window.__jopeemPendingPreferenceSignal=null;pendingPreferenceSignal=null;
  renderQuickAccess();
  if(signal)preferenceSignal(signal);
  const dialog=$('#preferences-dialog');if(dialog&&dialog.open)dialog.close();
}
function disablePreferences(){preferences.enabled=false;preferences.preferredBranch='';pendingPreferenceSignal=null;window.__jopeemPendingPreferenceSignal=null;savePreferences();renderQuickAccess();const dialog=$('#preferences-dialog');if(dialog&&dialog.open)dialog.close()}
function clearPreferences(){
  try{localStorage.removeItem(PREFERENCES_KEY)}catch{}
  preferences=preferenceDefaults();pendingPreferenceSignal=null;window.__jopeemPendingPreferenceSignal=null;state.branch='Nyanama Trading Centre';applyBranch(state.branch,false);renderQuickAccess();updatePreferencesDialog()
}
function renderQuickAccess(){
  const area=document.getElementById("quick-access"),items=document.getElementById("quick-access-items");
  if(!area||!items)return;
  if(preferences.enabled!==true){area.hidden=true;return}
  const categories=Object.entries(preferences.categories).map(([key,value])=>({key,score:ageScore(value)})).filter(x=>x.score>.2).sort((a,b)=>b.score-a.score).slice(0,2);
  const groups=Object.entries(preferences.subgroups).map(([key,value])=>({key,category:value.category||'Sundries',score:ageScore(value)})).filter(x=>x.score>.2).sort((a,b)=>b.score-a.score).slice(0,2);
  const recent=preferences.recentItems.filter(x=>Object.values(state.catalog[x.category]||{}).some(items=>items.some(item=>(typeof item==="string"?item:item?.name)===x.name&&hasCatalogImage(item)))).slice(0,6),cards=[];
  const icons={branch:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/></svg>',category:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/></svg>',recent:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>'};
  const card=(icon,label,title,action,attrs)=>'<button type="button" class="quick-access-card" '+attrs+'><span class="quick-access-icon" aria-hidden="true">'+icon+'</span><span class="quick-access-card-copy"><small>'+label+'</small><b>'+title+'</b><span>'+action+'</span></span><i aria-hidden="true">→</i></button>';
  if(preferences.preferredBranch&&BRANCHES[preferences.preferredBranch])cards.push(card(icons.branch,'Your usual branch',escapeHtml(BRANCHES[preferences.preferredBranch].short),'Use this branch','data-quick-branch="'+escapeHtml(preferences.preferredBranch)+'"'));
  categories.forEach(x=>cards.push(card(icons.category,'Category',escapeHtml(displayCategory(x.key)),'Open category','data-quick-category="'+escapeHtml(x.key)+'"')));
  groups.forEach(x=>cards.push(card(icons.category,'Subgroup',escapeHtml(displayGroup(x.key)),'Browse subgroup','data-quick-category="'+escapeHtml(x.category)+'" data-quick-group="'+escapeHtml(x.key)+'"')));
  recent.forEach(x=>cards.push(card(icons.recent,'Recently viewed',escapeHtml(x.name),'View again · '+escapeHtml(displayCategory(x.category)),'data-quick-product="'+escapeHtml(x.name)+'" data-quick-category="'+escapeHtml(x.category)+'" data-quick-group="'+escapeHtml(x.group)+'"')));
  area.hidden=false;
  items.innerHTML=cards.length?cards.join(''):'<div class="quick-access-empty"><p>Quick access becomes more useful as you browse Jopeem.</p><a class="button button-outline" href="#products">Browse products <span>→</span></a></div>';
}
function openCatalogContext(category,group='all',search=''){
  if(!$('#catalog-results')){const query=new URLSearchParams({category:category||'Cosmetics'});if(group&&group!=='all')query.set('subcategory',group);if(search)query.set('search',search);window.location.href='products.html?'+query.toString();return}
  const validCategory=state.catalog[category]?category:'Cosmetics';
  state.category=validCategory;state.subgroup=group||'all';state.search=search||'';state.limit=18;
  $$('.catalog-category-card').forEach(button=>{const active=button.dataset.category===validCategory;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active))});
  const input=$('#product-search');if(input)input.value=state.search;
  renderCatalog();
  const results=$('#catalog-results'),reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  requestAnimationFrame(()=>results&&results.scrollIntoView({behavior:reduceMotion?'auto':'smooth',block:'start'}));
}
function updatePreferencesDialog(){
  const dialog=$('#preferences-dialog'),status=$('#preferences-state'),enable=$('#enable-preferences'),disable=$('#disable-preferences');
  if(!dialog||!status)return;
  if(preferences.enabled===true){status.textContent='Personalization is on for this device.';enable.hidden=true;disable.hidden=false}
  else if(preferences.enabled===false){status.textContent='Personalization is disabled. The catalog and checkout still work normally.';enable.hidden=false;disable.hidden=true}
  else{status.textContent='No browsing preferences have been saved yet.';enable.hidden=false;disable.hidden=false}
}
function openPreferences(){const dialog=$('#preferences-dialog');if(dialog){updatePreferencesDialog();dialog.showModal()}}
function maybeShowPreferenceDialog(){const dialog=$('#preferences-dialog'),branchDialog=$('#branch-dialog');if(!dialog||preferences.enabled===true||dialog.open)return;if(branchDialog&&branchDialog.open){setTimeout(maybeShowPreferenceDialog,350);return}updatePreferencesDialog();dialog.showModal()}

const wa=(text='Hello Jopeem Pharmacy, I would like some assistance.')=>`https://wa.me/${state.number}?text=${encodeURIComponent(text)}`;
function setWaLinks(){ document.querySelectorAll(".wa-link").forEach(a=>a.href=wa()); document.querySelectorAll("[data-wa-message]").forEach(a=>a.href=wa(a.dataset.waMessage)); }
function applyBranch(name,remember=false){
  const branchName=BRANCHES[name]?name:"Nyanama Trading Centre",config=BRANCHES[branchName];
  state.branch=branchName;state.number=config.whatsapp;if(remember&&preferenceEnabled()){preferences.preferredBranch=branchName;savePreferences();renderQuickAccess()}
  const notice=document.querySelector("[data-notice-branch]");if(notice)notice.textContent=config.short;
  const heroBranch=$("[data-hero-branch]"),heroHours=$("[data-hero-hours]");
  if(heroBranch)heroBranch.textContent=branchName;
  $$("[data-branch-call]").forEach(link=>link.href=`tel:+${config.phone}`);
  const callText=document.querySelector("[data-branch-call-text]");if(callText)callText.textContent=config.key==="nyanama"?"Choose Airtel or MTN":"Speak with our team · "+config.phoneDisplay;
  const closingBranch=$("[data-closing-branch]"),closingHours=$("[data-closing-hours]");
  if(closingBranch)closingBranch.textContent=branchName;if(closingHours)closingHours.textContent=config.hours;
  $$("form select[name=branch]").forEach(select=>select.value=branchName);
  $$("[data-branch-card]").forEach(card=>{
    const selected=card.dataset.branchCard===config.key;
    card.classList.toggle("selected-branch",selected);
    const label=$("[data-branch-label]",card);if(label)label.textContent=selected?"Preferred branch":card.dataset.branchCard==="nyanama"?"Main branch":"Other branch";
    const action=$(".branch-wa-link",card);if(action){action.classList.toggle("button-primary",selected);action.classList.toggle("button-outline",!selected);action.textContent=selected?"Message preferred branch":"Message this branch"}
  });
  $$("[data-select-branch]").forEach(button=>{const selected=button.dataset.selectBranch===branchName;button.classList.toggle("selected",selected);button.setAttribute("aria-pressed",String(selected))});
  setWaLinks();updateBranchStatus();
  updateFeedbackBranch(branchName);
  if(branchMapController)focusBranchOnMap(branchName);
}
let branchMapController=null;
function branchDirectionsUrl(branch){
  return "https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(branch.lat+","+branch.lng)+"&travelmode=driving";
}
function branchMapEmbedUrl(branch){
  return branch.mapEmbedUrl;
}
function setFocusedBranchCard(name){
  $$("[data-branch-card]").forEach(card=>{
    const branchName=Object.keys(BRANCHES).find(key=>BRANCHES[key].key===card.dataset.branchCard);
    card.classList.toggle("map-focused",branchName===name);
  });
  $$("[data-map-branch]").forEach(button=>{
    const active=button.dataset.mapBranch===BRANCHES[name]?.key;
    button.classList.toggle("active",active);
    button.setAttribute("aria-pressed",String(active));
  });
}
function updateBranchMap(name){
  const branch=BRANCHES[name],frame=$("#branch-map-frame"),status=$("#branch-map-status");
  if(!branch||!frame)return;
  setFocusedBranchCard(name);
  const nextUrl=branchMapEmbedUrl(branch);
  if(frame.src!==nextUrl)frame.src=nextUrl;
  frame.title="Jopeem Pharmacy "+name+" map";
  const directions=$(".branch-directions",$$("[data-branch-card]").find(card=>card.dataset.branchCard===branch.key));
  if(directions)directions.href=branchDirectionsUrl(branch);
  if(status)status.textContent="Showing "+name+" · "+branch.hours+".";
}
function focusBranchOnMap(name){
  if(branchMapController)branchMapController.focus(name);
}
function initBranchMap(){
  const frame=$("#branch-map-frame"),status=$("#branch-map-status");
  if(!frame)return;
  const initialName=Object.keys(BRANCHES).find(name=>BRANCHES[name].key===state.branch)||"Nyanama Trading Centre";
  frame.addEventListener("error",()=>{
    if(status)status.textContent="The map is unavailable right now. Branch details and directions remain available below.";
  });
  $$("[data-map-branch]").forEach(button=>{
    button.addEventListener("click",()=>focusBranchOnMap(button.dataset.mapBranch==="nalumunye"?"Lebron Shopping Complex, Nalumunye":"Nyanama Trading Centre"));
  });
  $$("[data-branch-card]").forEach(card=>{
    const name=Object.keys(BRANCHES).find(key=>BRANCHES[key].key===card.dataset.branchCard);
    if(name)card.addEventListener("click",event=>{
      if(event.target.closest("a,button"))return;
      focusBranchOnMap(name);
    });
  });
  branchMapController={focus:updateBranchMap};
  updateBranchMap(initialName);
}


function updateFeedbackBranch(name){
  const branch=$('#feedback-branch');
  if(branch)branch.textContent=BRANCHES[name]?name:state.branch;
}
function setFeedbackStatus(message,type=""){
  const status=$('#feedback-status');
  if(!status)return;
  status.textContent=message;
  status.className="feedback-status"+(type?" "+type:"");
  status.hidden=!message;
}
function resetFeedbackForm(){
  const form=$('#feedback-form');
  if(!form)return;
  form.reset();
  $('#feedback-rating').value="";
  $$('.feedback-star').forEach(star=>{
    star.classList.remove('selected');
    star.setAttribute('aria-pressed','false');
  });
  $('#feedback-count').textContent="0";
  $('#feedback-rating-error').hidden=true;
}
function initFeedback(){
  const dialog=$('#feedback-dialog'),form=$('#feedback-form'),open=$('#open-feedback');
  if(!dialog||!form||!open)return;
  let sending=false;
  const ratingInput=$('#feedback-rating'),typeInput=$('#feedback-type'),commentInput=$('#feedback-comment'),submit=$('#feedback-submit');
  const configured=()=>FEEDBACK_ENDPOINT.indexOf("https://script.google.com/macros/s/")===0;
  const validate=()=>{
    const rating=Number(ratingInput.value),type=String(typeInput.value||"");
    const validRating=rating>=1&&rating<=5;
    $('#feedback-rating-error').hidden=validRating;
    if(!validRating){setFeedbackStatus("Please choose a rating.","error");return false}
    if(!FEEDBACK_TYPES.includes(type)){setFeedbackStatus("Please choose a feedback type.","error");typeInput.focus();return false}
    return true;
  };
  $$('.feedback-star').forEach(star=>star.addEventListener('click',()=>{
    const value=Number(star.dataset.feedbackRating);
    ratingInput.value=String(value);
    $$('.feedback-star').forEach(item=>{
      const selected=Number(item.dataset.feedbackRating)<=value;
      item.classList.toggle('selected',selected);
      item.setAttribute('aria-pressed',String(selected));
    });
    $('#feedback-rating-error').hidden=true;
    if($('#feedback-status').classList.contains('error'))setFeedbackStatus("");
  }));
  commentInput.addEventListener('input',()=>$('#feedback-count').textContent=String(commentInput.value.length));
  open.addEventListener('click',()=>{
    updateFeedbackBranch(state.branch);
    setFeedbackStatus("");
    dialog.showModal();
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(sending||!validate())return;
    if(!configured()){
      setFeedbackStatus("Feedback is temporarily unavailable. Please try again later.","error");
      return;
    }
    sending=true;
    submit.disabled=true;
    submit.textContent="Sending…";
    setFeedbackStatus("Sending your feedback…","sending");
    const payload={
      rating:ratingInput.value,
      feedbackType:typeInput.value,
      branch:state.branch,
      comment:commentInput.value.trim(),
      source:"Website"
    };
    try{
      const response=await fetch(FEEDBACK_ENDPOINT,{method:"POST",body:new URLSearchParams(payload)});
      const result=await response.json();
      if(!response.ok||!result.success)throw new Error("Feedback request failed");
      resetFeedbackForm();
      updateFeedbackBranch(state.branch);
      setFeedbackStatus("Thank you. Your feedback has been received.","success");
    }catch(error){
      console.error("Feedback submission failed.",error);
      setFeedbackStatus("We couldn't send your feedback. Please try again.","error");
    }finally{
      sending=false;
      submit.disabled=false;
      submit.textContent="Submit feedback";
    }
  });
}

function parseCatalog(md){
  ['Cosmetics','Sundries','Diagnostics','Medical Devices'].forEach((cat,i,all)=>{
    const start=md.indexOf(`### ${cat} (`), end=i<all.length-1?md.indexOf(`### ${all[i+1]} (`,start):md.length;
    const block=md.slice(start,end), groups={}; let group='All';
    block.split(/\r?\n/).forEach(line=>{const h=line.match(/^#### (.+?) \(\d+\)$/);if(h){group=h[1];groups[group]=[]}else if(line.startsWith('- ')&&groups[group])groups[group].push(line.slice(2).trim())});
    state.catalog[cat]=groups;
  });
}
function mergeLiveProducts(products){(products||[]).forEach(product=>{if(!state.catalog[product.category]||!product.name)return;let existingGroup='',existingIndex=-1;Object.entries(state.catalog[product.category]).some(([group,items])=>{const index=items.findIndex(item=>(typeof item==='string'?item:item?.name)===product.name);if(index>=0){existingGroup=group;existingIndex=index;return true}return false});const group=existingGroup||product.group||({'Cosmetics':'Skincare (Face & Body)','Sundries':'General Health & Miscellaneous','Diagnostics':'All Diagnostics','Medical Devices':'All Medical Devices'}[product.category]);if(!state.catalog[product.category][group])state.catalog[product.category][group]=[];const photos=Array.isArray(product.images)?product.images:[];if(existingIndex>=0){const old=state.catalog[product.category][existingGroup][existingIndex],previous=typeof old==='string'?{name:old}:old||{},oldImages=Array.isArray(previous.images)?previous.images:[],fallback=previous.image||previous.imageUrl||verifiedProductImages[product.name],merged=photos.concat(oldImages);if(fallback&&!merged.some(image=>image.url===fallback))merged.push({url:fallback,label:'Package'});state.catalog[product.category][existingGroup][existingIndex]={...previous,...product,group:existingGroup,images:merged,image:photos[0]?.url||fallback||previous.image||''}}else state.catalog[product.category][group].push({...product,images:photos,image:photos[0]?.url||''})})}
async function loadCatalog(){try{const md=await fetch('assets/source-data.md').then(r=>{if(!r.ok)throw Error();return r.text()});parseCatalog(md);renderQuickAccess();if($('#product-grid'))renderCatalog();try{const live=await fetch(`${FEEDBACK_ENDPOINT}?action=productsData`).then(r=>r.ok?r.json():null);if(live?.success&&Array.isArray(live.products)){mergeLiveProducts(live.products);renderQuickAccess();if($('#product-grid'))renderCatalog()}}catch(e){console.warn('Live catalogue additions are temporarily unavailable.',e)}}catch(e){if($('#product-grid'))$('#product-grid').innerHTML='<p class="loading">Catalog preview needs a local web server. Please contact us on WhatsApp for availability.</p>'}}// Exact package matches for photographed additions; filenames are archived and served from plan/products/.
const verifiedProductImages={
  "BioMan Food Supplement, 60 Tablets":"plan/products/1000360390.jpg.jpeg",
  "France Lait 1 Infant Formula, 0–6 Months, 900g":"plan/products/1000360394.jpg.jpeg",
  "France Lait 2 Follow-on Formula, 6–12 Months, 400g":"plan/products/1000360395.jpg.jpeg",
  "WelTek Keto Ketogenic Powder, 300g":"plan/products/1000360397.jpg.jpeg",
  "WelTek Joint Collagen Peptides, 10 Sachets × 12g":"plan/products/1000360399.jpg.jpeg",
  "Orthoboost with Hyaluronic Acid, 30 Sachets × 5g":"plan/products/1000360402.jpg.jpeg",
  "Biotica Megacal Fizzy Forte, 1000mg Calcium, 20 Tablets, Lemon-Lime":"plan/products/1000360404.jpg.jpeg",
  "Vitabiotics Jointace Omega-3, 30 Capsules":"plan/products/1000360406.jpg.jpeg",
  "Contractubex Scar Treatment Gel, 20g":"plan/products/1000360410.jpg.jpeg",
  "Sugar Free Gold Low-Calorie Sweetener":"plan/products/1000360414.jpg.jpeg",
  "Vitabiotics Neurozan, 30 Advanced Tablets":"plan/products/IMG-20261126-WA0753.jpg.jpeg",
  "Valupak Omega-3 Fish Oil (18:12), 30 Capsules":"plan/products/IMG-20261126-WA0784.jpg.jpeg",
  "Zandros Fish Oil 1200mg with Vitamin E, 20 Soft Gelatin Capsules":"plan/products/IMG-20261126-WA1808.jpg.jpeg",
  "Vitabiotics Neuromind Original, 30 Tablets":"plan/products/IMG-20261126-WA3721.jpg.jpeg",
  "Vitabiotics Visionace Original with Bilberry":"plan/products/IMG-20261126-WA4238.jpg.jpeg",
  "Good Omega Fish Oil 1000mg, 10 Softgel Capsules":"plan/products/IMG-20261126-WA4551.jpg.jpeg",
  "NeoCell Grassfed Collagen Peptides with Vitamin C & Biotin, 180 Tablets":"plan/products/IMG-20261126-WA5025.jpg.jpeg",
  "Doctor's Choice Replenish+ Plant-Based, 30 Veggie Capsules":"plan/products/IMG-20261126-WA5105.jpg.jpeg",
  "Five Oceans Ultimate Omega Plus Multivitamins, 30 Softgels":"plan/products/IMG-20261126-WA6294.jpg.jpeg",
  "Denk Brain Active, 30":"plan/products/IMG-20261126-WA7153.jpg.jpeg",
  "WelTek Omega 3 Fatty Acids, 30 Softgels":"plan/products/IMG-20261126-WA7308.jpg.jpeg",
  "Vitabiotics Ultra Omega 3-6-9 3-in-1 Formula":"plan/products/IMG-20261126-WA7398.jpg.jpeg",
  "Seven Seas Cod Liver Oil, 60 Capsules":"plan/products/IMG-20261126-WA8432.jpg.jpeg",
  "Hovid Omega-3 1000mg, 60 Softgels":"plan/products/IMG-20261126-WA8821.jpg.jpeg",
  "NeoCell Super Collagen+C Type 1 & 3, 250 Tablets":"plan/products/IMG-20261126-WA9441.jpg.jpeg",
  "Cetaphil Oily Skin Cleanser, 118ml":"plan/products/61QeUII3LUL._AC_UF894,1000_QL80_.jpg.jpeg",
  "Appeton A-Z Kids Vitamin C 30mg Chewable Tablets, Blackcurrant Flavour, 100 Tablets":"plan/products/IMG-20261203-WA1276.jpg.jpeg",
  "Denk Magnes Direct, 400mg Magnesium, 30 Sticks":"plan/products/IMG-20261203-WA1370.jpg.jpeg",
  "Zentokid Omega-3 Oral Suspension, 10 Sticks × 10ml":"plan/products/IMG-20261203-WA2781.jpg.jpeg",
  "Appeton A-Z Kids Vitamin C 30mg Chewable Tablets, Orange Flavour, 100 Tablets":"plan/products/IMG-20261203-WA2906.jpg.jpeg",
  "Vitabiotics Wellteen Him, 13–19 Years":"plan/products/IMG-20261203-WA3484.jpg.jpeg",
  "Vitabiotics Wellkid Multivitamin Smart Chewable, 4–12 Years":"plan/products/IMG-20261203-WA3990.jpg.jpeg",
  "Abivit Strawberry Flavour Spray, 30ml":"plan/products/IMG-20261203-WA4785.jpg.jpeg",
  "Vitabiotics Wellteen Her, 13–19 Years":"plan/products/IMG-20261203-WA5542.jpg.jpeg",
  "Hovid Chewette C Vitamin C 100mg, Orange Flavour, 30 Tablets":"plan/products/IMG-20261203-WA6716.jpg.jpeg",
  "MediWorld Vita-AID Multivitamin Gummy Candy, 30 Gummies":"plan/products/IMG-20261203-WA7087.jpg.jpeg",
  "Appeton Multivitamin Lysine with Prebiotics":"plan/products/IMG-20261203-WA8295.jpg.jpeg",
  "Haliborange Omega-3 & Multivitamin Softies, 30 Softies":"plan/products/IMG-20261203-WA8471.jpg.jpeg",
  "Appeton A-Z Kids Vitamin C 30mg Chewable Tablets, Strawberry Flavour, 100 Tablets":"plan/products/IMG-20261203-WA7609.jpg.jpeg",
  "Vitabiotics Wellkid Immune Multivitamin & Mineral, 4–12 Years":"plan/products/IMG-20261203-WA8686.jpg.jpeg",
  "MediWorld Immu Aid Vitamin C + Zinc Gummies":"plan/products/IMG-20261203-WA8932.jpg.jpeg",
  "Vitabiotics Wellkid Soft Jelly Multivitamin & Flaxseed Oil, 4–12 Years":"plan/products/IMG-20261203-WA9664.jpg.jpeg",
  "Sidak Preg Clear One-Step Pregnancy Test Strip":"plan/products/IMG-20261204-WA3142.jpg.jpeg",
  "Cranmax Aqua Cranberry & Ginger Syrup, 120ml":"plan/products/IMG-20261204-WA3970.jpg.jpeg",
  "Eco-Check Malaria Pf/Pv Antigen Rapid Test Kit, 1 Test":"plan/products/IMG-20261204-WA5474.jpg.jpeg",
  "CRAD-PLUS Urinary Health Supplement, 10 Chewable Tablets":"plan/products/IMG-20261204-WA6596.jpg.jpeg",
  "Cranmax Pro Cranberry Supplement, 10 Sachets":"plan/products/IMG-20261204-WA6679.jpg.jpeg",
  "Cipla Huf Puf Kit":"plan/products/IMG-20261204-WA6786.jpg.jpeg",
  "Valupak Cranberry, 2000mg, 30 Tablets":"plan/products/IMG-20261204-WA7966.jpg.jpeg",
  "OneTouch Select Plus Flex Blood Glucose Meter":"plan/products/IMG-20261204-WA8077.jpg.jpeg",
  "On Call Plus Blood Glucose Meter":"plan/products/IMG-20261204-WA8551.jpg.jpeg",
  "UTI Guard D-Mannose + Ascorbic Acid + Proanthocyanidin, 10 Sachets":"plan/products/IMG-20261204-WA8596.jpg.jpeg",
  "LiteTouch Blood Lancets, 28G, 100 Pieces":"plan/products/IMG-20261204-WA9182.jpg.jpeg",
  "Moderma Xtra Hydration Dry Skin Cream, 300ml":"plan/products/IMG-20261207-WA2602.jpg.jpeg",
  "Cofoe Blood Glucose Meter":"plan/products/IMG-20261204-WA2036.jpg.jpeg",
  "First Aid Plaster":"plan/products/IMG-20261204-WA1910.jpg.jpeg",
  "Contour Plus Blood Glucose Meter":"plan/products/IMG-20261204-WA1914.jpg.jpeg",
  "Gluco-One Touch Select Strips 50s":"plan/products/IMG-20261204-WA2182.jpg.jpeg",
  "Alcohol Swabs 100's":"plan/products/IMG-20261204-WA3282.jpg.jpeg",
  "ASURE HIV TEST KITS":"plan/products/IMG-20261204-WA4151.jpg.jpeg",
  "Digital Thermometer (Evolu)":"plan/products/IMG-20261204-WA4395.jpg.jpeg",
  "Accu Check Safe-T Pro Uno Lancets":"plan/products/IMG-20261204-WA5678.jpg.jpeg",
  "Baby Mask":"plan/products/IMG-20261204-WA6738.jpg.jpeg",
  "Sugachek Glucometer":"plan/products/IMG-20261204-WA6743.jpg.jpeg",
  "Eco-Check HCG Test Pen":"plan/products/IMG-20261204-WA7350.jpg.jpeg",
  "On Call Plus Test Strip, 50s":"plan/products/IMG-20261204-WA7562.jpg.jpeg",
  "Contour Plus Strips 50's":"plan/products/IMG-20261204-WA7575.jpg.jpeg",
  "Eco-Check HIV Test Kit":"plan/products/IMG-20261204-WA8094.jpg.jpeg",
  "Blood Lancets, 100s":"plan/products/IMG-20261204-WA8249.jpg.jpeg",
  "ORAQUICK HIV Self-Test":"plan/products/IMG-20261204-WA9623.jpg.jpeg"
};
function hasCatalogImage(value){
  const product=typeof value==="string"?{name:value}:value||{};
  return Boolean(String(product.image||product.imageUrl||verifiedProductImages[product.name]||product.images?.[0]?.url||"").trim());
}
function categoryItems(){
  return Object.entries(state.catalog[state.category]||{}).flatMap(([group,items])=>items.map(item=>{
    const product=typeof item==="string"?{name:item}:item||{};
    const name=String(product.name||"");
    return {name,group,category:state.category,details:String(product.details||""),images:Array.isArray(product.images)?product.images:[],image:String(product.image||product.imageUrl||verifiedProductImages[name]||product.images?.[0]?.url||"").trim()};
  })).filter(x=>x.image&&(state.subgroup==="all"||x.group===state.subgroup)&&x.name.toLowerCase().includes(state.search.toLowerCase()));
}
function displayCategory(cat){return cat==="Sundries"?"Health Essentials":cat}
function categoryCardClass(cat){return {"Cosmetics":"product-cosmetics","Sundries":"product-health-essentials","Diagnostics":"product-diagnostics","Medical Devices":"product-medical-devices"}[cat]||"product-default"}
function displayGroup(group){const labels={"Skincare (Face & Body)":"Skincare","General Health & Miscellaneous":"General Health","Injection, IV & Catheter Supplies":"Injection & IV Supplies","Family Planning & Sexual Wellness":"Family Planning","Diapers & Incontinence":"Diapers & Incontinence"};return labels[group]||group}
function productVisualMeta(category,group){
  const value=`${category} ${group}`.toLowerCase();
  let motif="orbits";
  if(/skin|lip|soap|body|deodorant|shaving|hair/i.test(value))motif="curves";
  else if(/baby|diaper|wipe|feminine/i.test(value))motif="soft-dots";
  else if(/oral|ppe|hygiene|wound|dressing|first aid/i.test(value))motif="grid";
  else if(/diagnostic|test|laboratory|monitor/i.test(value))motif="measure";
  else if(/device|orthopedic|support|catheter|injection|iv|suture/i.test(value))motif="technical";
  const theme={Cosmetics:"cosmetics",Sundries:"essentials",Diagnostics:"diagnostics","Medical Devices":"devices"}[category]||"essentials";
  const shown=displayGroup(group);
  const label=shown.length<=24?shown:displayCategory(category);
  return {theme,motif,label};
}
function productVisual(product){
  const meta=productVisualMeta(product.category,product.group);
  const images=product.images.length?product.images:[{url:product.image,label:'Package'}];
  const image=product.image?`<div class="product-angle-view" data-angle-index="0" data-angle-photos="${escapeHtml(JSON.stringify(images))}"><img data-product-image src="${escapeHtml(images[0].url||product.image)}" alt="${escapeHtml(product.name)} — ${escapeHtml(images[0].label||'Package')} view" loading="lazy"><span class="product-angle-label">${escapeHtml(images[0].label||'Package')}</span>${images.length>1?`<div class="product-angle-controls"><button type="button" data-angle-step="-1" aria-label="Previous ${escapeHtml(product.name)} photo">Previous</button><span data-angle-count>1 / ${images.length}</span><button type="button" data-angle-step="1" aria-label="Next ${escapeHtml(product.name)} photo">Next</button></div>`:''}</div>`:"";
  return `<div class="product-visual visual-theme-${meta.theme} motif-${meta.motif}${product.image?" has-image":""}"><div class="product-visual-placeholder" aria-hidden="true"><span class="product-visual-shape"></span><small>${escapeHtml(meta.label)}</small></div>${image}</div>`;
}

function renderCatalog(){
  if(!$('#product-grid'))return;
  const groups=Object.keys(state.catalog[state.category]||{}).filter(group=>state.catalog[state.category][group].some(hasCatalogImage));
  const filter=$("#subgroup-filter");
  filter.innerHTML="<option value=\"all\">All</option>"+groups.map(g=>`<option value="${escapeHtml(g)}">${escapeHtml(displayGroup(g))}</option>`).join("");
  filter.value=state.subgroup;
  $("#subgroup-chips").innerHTML=[{value:"all",label:"All"},...groups.map(g=>({value:g,label:displayGroup(g)}))].map(x=>`<button type="button" data-subgroup="${encodeURIComponent(x.value)}" aria-pressed="${state.subgroup===x.value}">${escapeHtml(x.label)}</button>`).join("");
  $("#selected-category-title").textContent=displayCategory(state.category);
  const items=categoryItems(),shown=Math.min(state.limit,items.length);
  $("#result-count").textContent=items.length?`Showing ${shown} of ${items.length} products`:"No matching products";
  const grid=$("#product-grid");
  grid.innerHTML=items.length?items.slice(0,state.limit).map(x=>`<article class="product-card ${categoryCardClass(x.category)}">${productVisual(x)}<h3 title="${escapeHtml(x.name)}">${escapeHtml(x.name)}</h3>${x.details?`<small class="product-package-details">${escapeHtml(x.details)}</small>`:''}<small class="product-subgroup">${escapeHtml(displayGroup(x.group))}</small><button data-add="${encodeURIComponent(x.name)}" data-group="${encodeURIComponent(x.category)}">Add Product</button></article>`).join(""):`<div class="catalog-empty"><b>No matching products found.</b><p>Try another search or ask our pharmacy team to help confirm availability.</p><a class="button button-outline wa-link" href="#">Ask our pharmacy team</a></div>`;
  grid.querySelectorAll("[data-product-image]").forEach(img=>img.addEventListener("error",()=>{const visual=img.closest(".product-visual");if(visual)visual.classList.remove("has-image");img.remove()},{once:true}));
  $("#load-more").hidden=state.limit>=items.length;
  setWaLinks();
}
function saveCart(){try{localStorage.setItem('jopeem-cart',JSON.stringify(state.cart))}catch{}renderCart()}
function renderCart(){const count=state.cart.reduce((n,x)=>n+x.qty,0);$$('.cart-count').forEach(x=>x.textContent=count);$('#cart-items').innerHTML=state.cart.length?state.cart.map((x,i)=>`<div class="cart-row"><b>${escapeHtml(x.name)}</b><div class="qty"><button data-qty="${i}" data-delta="-1">−</button><span>${x.qty}</span><button data-qty="${i}" data-delta="1">+</button></div><button class="remove" data-remove="${i}">Remove</button></div>`).join(''):'<div class="cart-empty"><b>Your checkout is empty</b><p>Browse the catalog and add products for a quick WhatsApp enquiry.</p></div>';$('#start-checkout').disabled=!state.cart.length}
function showBagToast(name){const toast=document.querySelector("#bag-toast");if(!toast)return;toast.textContent=name+" added to checkout";toast.classList.remove("show");requestAnimationFrame(()=>toast.classList.add("show"));clearTimeout(showBagToast.timer);showBagToast.timer=setTimeout(()=>toast.classList.remove("show"),2600)}
function addItem(name,category){const found=state.cart.find(x=>x.name===name);found?found.qty++:state.cart.push({name,category,qty:1});saveCart();showBagToast(name)}
function closeCart(){document.body.classList.remove('cart-open','locked');$('.cart-drawer').setAttribute('aria-hidden','true')}
document.addEventListener('click',e=>{
  const add=e.target.closest("[data-add]");if(add){const productName=decodeURIComponent(add.dataset.add),productCategory=decodeURIComponent(add.dataset.group),product=categoryItems().find(item=>item.name===productName&&item.category===productCategory);addItem(productName,productCategory);if(product)preferenceSignal({type:"product",category:product.category,group:product.group,name:product.name,weight:3})}
  const angle=e.target.closest('[data-angle-step]');if(angle){const view=angle.closest('.product-angle-view'),photos=JSON.parse(view.dataset.anglePhotos),index=(Number(view.dataset.angleIndex)+Number(angle.dataset.angleStep)+photos.length)%photos.length,photo=photos[index];view.dataset.angleIndex=String(index);view.querySelector('[data-product-image]').src=photo.url;view.querySelector('[data-product-image]').alt=view.querySelector('[data-product-image]').alt.split(' — ')[0]+' — '+(photo.label||'Package')+' view';view.querySelector('.product-angle-label').textContent=photo.label||'Package';view.querySelector('[data-angle-count]').textContent=(index+1)+' / '+photos.length}
  const subgroup=e.target.closest("[data-subgroup]");if(subgroup){state.subgroup=decodeURIComponent(subgroup.dataset.subgroup);state.limit=18;renderCatalog();recordSubgroupInterest(state.category,state.subgroup)}
  if(e.target.closest('[data-open-cart]')){document.body.classList.add('cart-open','locked');$('.cart-drawer').setAttribute('aria-hidden','false')}
  if(e.target.closest('[data-close-cart]'))closeCart();
  const qty=e.target.closest('[data-qty]');if(qty){const i=+qty.dataset.qty;state.cart[i].qty+=+qty.dataset.delta;if(state.cart[i].qty<1)state.cart.splice(i,1);saveCart()}
  const remove=e.target.closest('[data-remove]');if(remove){state.cart.splice(+remove.dataset.remove,1);saveCart()}
  const close=e.target.closest('[data-close-dialog]');if(close)close.closest('dialog').close();
  const branch=e.target.closest("[data-select-branch]");if(branch){applyBranch(branch.dataset.selectBranch,true);branch.closest("dialog").close()}
  const quick=e.target.closest("[data-quick-category],[data-quick-group],[data-quick-product],[data-quick-branch]");if(quick){if(quick.dataset.quickBranch){applyBranch(quick.dataset.quickBranch,true);document.querySelector("#contact").scrollIntoView({behavior:"smooth",block:"start"})}else if(quick.dataset.quickProduct){openCatalogContext(quick.dataset.quickCategory,quick.dataset.quickGroup,quick.dataset.quickProduct)}else if(quick.dataset.quickGroup){openCatalogContext(quick.dataset.quickCategory,quick.dataset.quickGroup)}else if(quick.dataset.quickCategory){openCatalogContext(quick.dataset.quickCategory)}}
  if(e.target.closest("#prompt-enable")){activatePreferences()}
  if(e.target.closest("#prompt-decline")){disablePreferences()}
  if(e.target.closest("#open-preferences")||e.target.closest("#open-preferences-footer")){openPreferences()}
  if(e.target.closest("#enable-preferences")){activatePreferences()}
  if(e.target.closest("#disable-preferences")){disablePreferences()}
  if(e.target.closest("#clear-preferences")){clearPreferences()}
  const openBranch=e.target.closest("[data-open-branch]");if(openBranch){const dialog=document.querySelector("#branch-dialog");applyBranch(state.branch);if(!dialog.open)dialog.showModal()}
  const composerTrigger=e.target.closest("[data-wa-compose]");if(composerTrigger){e.preventDefault();openWhatsAppComposer(composerTrigger.dataset.waContext||"general",composerTrigger.dataset.waService||"")}
});
$$(".catalog-category-card").forEach(b=>b.onclick=()=>{$$(".catalog-category-card").forEach(x=>{x.classList.remove("active");x.setAttribute("aria-selected","false")});b.classList.add("active");b.setAttribute("aria-selected","true");state.category=b.dataset.category;state.subgroup="all";recordCategoryInterest(state.category);state.search="";state.limit=18;$("#product-search").value="";renderCatalog();const results=$("#catalog-results"),reduceMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;requestAnimationFrame(()=>results.scrollIntoView({behavior:reduceMotion?"auto":"smooth",block:"start"}))});
if($('#product-search'))$('#product-search').oninput=e=>{state.search=e.target.value;state.limit=18;renderCatalog()};
if($('#subgroup-filter'))$('#subgroup-filter').onchange=e=>{state.subgroup=e.target.value;state.limit=18;renderCatalog();recordSubgroupInterest(state.category,state.subgroup)};
if($('#load-more'))$('#load-more').onclick=()=>{state.limit+=18;renderCatalog()};
$('.menu-button').onclick=e=>{const open=$('#nav').classList.toggle('open');e.currentTarget.setAttribute('aria-expanded',open)};$$('#nav a').forEach(a=>a.onclick=()=>$('#nav').classList.remove('open'));
document.querySelector("#clear-cart").onclick=()=>{state.cart=[];saveCart()};
document.querySelector("#branch-dialog")?.addEventListener("close",()=>setTimeout(maybeShowPreferenceDialog,150));
$$("select[name=branch]").forEach(select=>select.addEventListener("change",event=>applyBranch(event.target.value,true)));document.querySelector("#start-checkout").onclick=()=>{closeCart();document.querySelector("#checkout-form").elements.branch.value=state.branch;document.querySelector("#checkout-dialog").showModal()};
$('#checkout-form').onsubmit=e=>{e.preventDefault();const d=new FormData(e.target),items=state.cart.map(x=>`• ${x.name} × ${x.qty}`).join('\n');const msg=`Hello Jopeem Pharmacy, I would like to submit an order enquiry.\n\nName: ${d.get('name')}\nPhone: ${d.get('phone')}\nPreferred branch: ${d.get('branch')}\n\nItems:\n${items}\n\nNotes: ${d.get('notes')||'None'}\n\nPlease confirm prices and availability.`;window.open(wa(msg),'_blank','noopener')};
applyBranch(state.branch,false);renderCart();renderQuickAccess();initBranchMap();initFeedback();loadCatalog();setInterval(updateBranchStatus,1000);
if(!preferences.preferredBranch)setTimeout(()=>document.querySelector("#branch-dialog").showModal(),900);
setTimeout(maybeShowPreferenceDialog,preferences.preferredBranch?1100:1500);

const whatsappComposer=document.querySelector("#whatsapp-composer"),whatsappComposerForm=document.querySelector("#whatsapp-composer-form"),assistantStepContent=document.querySelector("#assistant-step-content"),assistantStepNavigation=document.querySelector("#assistant-step-navigation");
const assistantState={step:1,type:"",branch:state.branch,medicineName:"",service:"",productName:"",branchAction:"",customMessage:"",message:""},NL=String.fromCharCode(10),assistantServices=["Free Consultation","Blood Pressure Testing","Blood Glucose Testing","Malaria Testing","HIV PrEP Services","Medicine Advice & Counselling"];
function composerText(){const branch=assistantState.branch||state.branch;if(assistantState.type==="medicine")return assistantState.medicineName?"Hello Jopeem Pharmacy, I would like to check whether "+assistantState.medicineName+" is available at "+branch+"."+NL+NL+"Please confirm availability.":"Select Find a medicine and enter the medicine name.";if(assistantState.type==="service")return assistantState.service?"Hello Jopeem Pharmacy, I would like to ask about "+assistantState.service+" at "+branch+"."+NL+NL+"Please let me know about availability and any requirements.":"Select a health service to continue.";if(assistantState.type==="product")return assistantState.productName?"Hello Jopeem Pharmacy, I would like to check availability of "+assistantState.productName+" at "+branch+"."+NL+NL+"Please confirm whether it is currently available.":"Enter the product or item name to continue.";if(assistantState.type==="branch"&&assistantState.branchAction==="question")return "Hello Jopeem Pharmacy, I would like information about your "+branch+" branch, including opening hours and contact details.";if(assistantState.type==="other")return assistantState.customMessage?"Hello Jopeem Pharmacy, I would like some help with the following:"+NL+NL+assistantState.customMessage:"Tell us briefly how we can help.";return "Hello Jopeem Pharmacy, I would like some assistance."}
function updateComposerPreview(){const preview=assistantStepContent.querySelector("[data-message-preview]"),count=assistantStepContent.querySelector("[data-message-count]");if(preview)preview.textContent=assistantState.message;if(count)count.textContent=assistantState.message.length}
function setComposerError(message){let error=assistantStepContent.querySelector("[data-composer-error]");if(!error){error=document.createElement("p");error.className="composer-error";error.dataset.composerError="";assistantStepContent.appendChild(error)}error.textContent=message||"";error.hidden=!message}
function assistantValid(){return assistantState.type==="medicine"&&assistantState.medicineName||assistantState.type==="service"&&assistantState.service||assistantState.type==="product"&&assistantState.productName||assistantState.type==="branch"&&assistantState.branch&&assistantState.branchAction||assistantState.type==="other"&&assistantState.customMessage}
function renderAssistantStep(){let html="";if(assistantState.step===1){html="<fieldset class=\"composer-step\"><legend data-i18n=\"assistant.step1\">Step 1 of 3 · What do you need help with?</legend><div class=\"composer-help-options\" role=\"group\" aria-label=\"Help type\"><button type=\"button\" class=\"composer-help-option\" data-help-type=\"medicine\"><span aria-hidden=\"true\">⌕</span><b data-i18n=\"assistant.medicine\">Find a medicine</b></button><button type=\"button\" class=\"composer-help-option\" data-help-type=\"service\"><span aria-hidden=\"true\">＋</span><b data-i18n=\"assistant.service\">Ask about a health service</b></button><button type=\"button\" class=\"composer-help-option\" data-help-type=\"product\"><span aria-hidden=\"true\">□</span><b data-i18n=\"assistant.product\">Check product availability</b></button><button type=\"button\" class=\"composer-help-option\" data-help-type=\"branch\"><span aria-hidden=\"true\">⌖</span><b data-i18n=\"assistant.branch\">Branch &amp; directions</b></button><button type=\"button\" class=\"composer-help-option\" data-help-type=\"other\"><span aria-hidden=\"true\">⋯</span><b data-i18n=\"assistant.other\">Something else</b></button></div></fieldset>"}else if(assistantState.step===2){html="<fieldset class=\"composer-step\"><legend data-i18n=\"assistant.step2\">Step 2 of 3 · Relevant details</legend>";if(assistantState.type==="medicine")html+="<label class=\"composer-field-label\" data-i18n=\"assistant.medicineName\">Medicine name<input data-assistant-field=\"medicine\" autocomplete=\"off\" placeholder=\"e.g. Paracetamol\"></label>";if(assistantState.type==="service")html+="<span class=\"composer-field-label\" data-i18n=\"assistant.healthService\">Health service</span><div class=\"composer-service-options\" role=\"group\" aria-label=\"Health services\">"+assistantServices.map(service=>"<button type=\"button\" data-service=\""+service+"\" aria-pressed=\""+String(assistantState.service===service)+"\" class=\""+(assistantState.service===service?"selected":"")+"\">"+service+"</button>").join("")+"</div>";if(assistantState.type==="product")html+="<label class=\"composer-field-label\" data-i18n=\"assistant.productName\">Product or item name<input data-assistant-field=\"product\" autocomplete=\"off\" placeholder=\"e.g. body lotion, glucose strips, thermometer\"></label>";if(assistantState.type==="branch")html+="<label class=\"composer-branch\">Preferred branch<select data-assistant-field=\"branch\"><option>Nyanama Trading Centre</option><option>Lebron Shopping Complex, Nalumunye</option></select></label><div class=\"composer-branch-actions\"><button type=\"button\" class=\"button button-outline\" data-composer-directions data-i18n=\"assistant.directions\">Get directions</button><button type=\"button\" class=\"text-button\" data-branch-question data-i18n=\"assistant.branchQuestion\">Ask about branch hours/contact</button></div>";if(assistantState.type==="other")html+="<label class=\"composer-field-label\" data-i18n=\"assistant.customPrompt\">Tell us briefly how we can help.<textarea data-assistant-field=\"other\" rows=\"4\" placeholder=\"Tell us briefly how we can help.\"></textarea></label>";html+="</fieldset>"}else html="<section class=\"composer-step composer-review\"><p class=\"composer-step-label\" data-i18n=\"assistant.step3\">Step 3 of 3 · Review your message</p><p class=\"composer-review-branch\"><b data-i18n=\"assistant.preferredBranch\">Preferred branch</b><span>"+assistantState.branch+"</span></p><label class=\"composer-message\" data-i18n=\"assistant.message\">Your message<textarea data-assistant-field=\"message\" rows=\"4\" maxlength=\"500\"></textarea><small><span data-message-count>0</span>/500</small></label><div class=\"composer-preview\" aria-live=\"polite\"><span data-i18n=\"assistant.preview\">Preview</span><p data-message-preview></p></div><small class=\"composer-note\" data-i18n=\"assistant.safety\">For medical advice, treatment decisions or urgent health concerns, speak directly with our pharmacy team or an appropriate healthcare professional.</small></section>";assistantStepContent.innerHTML=html;if(window.JopeemI18n)window.JopeemI18n.apply(assistantStepContent);const medicine=assistantStepContent.querySelector("[data-assistant-field=medicine]"),product=assistantStepContent.querySelector("[data-assistant-field=product]"),other=assistantStepContent.querySelector("[data-assistant-field=other]"),branch=assistantStepContent.querySelector("[data-assistant-field=branch]"),message=assistantStepContent.querySelector("[data-assistant-field=message]");if(medicine)medicine.value=assistantState.medicineName;if(product)product.value=assistantState.productName;if(other)other.value=assistantState.customMessage;if(branch)branch.value=assistantState.branch;if(message)message.value=assistantState.message;renderAssistantNavigation();setTimeout(()=>{const target=assistantState.step===3?message:assistantStepContent.querySelector("input,select,textarea,[data-service],[data-help-type]");if(target)target.focus()},0)}
function renderAssistantNavigation(){assistantStepNavigation.innerHTML="";if(assistantState.step===2)assistantStepNavigation.innerHTML="<button type=\"button\" class=\"button button-outline\" data-assistant-back><span data-i18n=\"assistant.back\">Back</span></button><button type=\"button\" class=\"composer-next\" data-assistant-next "+(assistantValid()?"":"disabled")+"><span data-i18n=\"assistant.next\">Next</span> →</button>";if(assistantState.step===3)assistantStepNavigation.innerHTML="<button type=\"button\" class=\"button button-outline\" data-assistant-back><span data-i18n=\"assistant.back\">Back</span></button><button class=\"button button-primary composer-submit\" type=\"submit\"><span data-i18n=\"assistant.continue\">Continue to WhatsApp</span> →</button>";if(window.JopeemI18n)window.JopeemI18n.apply(assistantStepNavigation)}
function setComposerType(type,detail){assistantState.step=type?2:1;assistantState.type=type;assistantState.branch=state.branch;assistantState.medicineName="";assistantState.service="";assistantState.productName=detail&&type==="product"?detail:"";assistantState.branchAction="";assistantState.customMessage="";assistantState.message="";renderAssistantStep()}
function openWhatsAppComposer(context,detail){const openDialog=document.querySelector("dialog[open]");if(openDialog)openDialog.close();closeCart();setComposerType(context==="medicine"?"medicine":context==="service"?"service":context==="product"?"product":context==="branch"?"branch":context==="other"?"other":"",detail);if(detail&&context==="service"&&assistantServices.includes(detail))assistantState.service=detail;renderAssistantStep();whatsappComposer.showModal()}
assistantStepContent.addEventListener("click",event=>{const type=event.target.closest("[data-help-type]"),service=event.target.closest("[data-service]"),directions=event.target.closest("[data-composer-directions]"),question=event.target.closest("[data-branch-question]");if(type){setComposerType(type.dataset.helpType);return}if(service){assistantState.service=service.dataset.service;assistantStepContent.querySelectorAll("[data-service]").forEach(item=>{const selected=item===service;item.classList.toggle("selected",selected);item.setAttribute("aria-pressed",String(selected))});renderAssistantNavigation();return}if(directions){assistantState.branchAction="directions";renderAssistantNavigation();return}if(question){assistantState.branchAction="question";renderAssistantNavigation()}});assistantStepContent.addEventListener("input",event=>{const field=event.target.dataset.assistantField;if(field==="medicine")assistantState.medicineName=event.target.value.trim();if(field==="product")assistantState.productName=event.target.value.trim();if(field==="other")assistantState.customMessage=event.target.value.trim();if(field==="message")assistantState.message=event.target.value;setComposerError("");if(assistantState.step===2)renderAssistantNavigation();if(assistantState.step===3)updateComposerPreview()});assistantStepContent.addEventListener("change",event=>{if(event.target.dataset.assistantField==="branch"){assistantState.branch=event.target.value;applyBranch(assistantState.branch,true);renderAssistantStep()}});assistantStepNavigation.addEventListener("click",event=>{if(event.target.closest("[data-assistant-back]")){assistantState.step=assistantState.step===3?2:1;renderAssistantStep();return}if(event.target.closest("[data-assistant-next]")){if(!assistantValid())return;if(assistantState.type==="branch"&&assistantState.branchAction==="directions"){const branch=BRANCHES[assistantState.branch];if(branch){window.open(branchDirectionsUrl(branch),"_blank","noopener");whatsappComposer.close()}return}assistantState.message=composerText();assistantState.step=3;renderAssistantStep()}});whatsappComposerForm.addEventListener("submit",event=>{event.preventDefault();if(assistantState.step!==3)return;const message=String(assistantState.message||"").trim();if(!message){setComposerError("Please enter a message.");return}whatsappComposer.close();window.open(wa(message),"_blank","noopener")});const contactFab=$(".contact-fab"),contactMenu=$("#contact-menu"),contactBackdrop=$(".contact-panel-backdrop");
if(contactFab&&contactMenu){
  const contactClose=$(".contact-menu-close",contactMenu);
  const setContactMenu=(open,restoreFocus=true)=>{
    const wasOpen=contactMenu.classList.contains("open");
    if(open&&document.querySelector("dialog[open]"))return;
    if(open){
      closeCart();
      $("#nav").classList.remove("open");
      $(".menu-button").setAttribute("aria-expanded","false");
    }
    contactMenu.classList.toggle("open",open);
    contactBackdrop.classList.toggle("open",open);
    document.body.classList.toggle("contact-open",open);
    contactMenu.setAttribute("aria-hidden",String(!open));
    contactMenu.setAttribute("aria-modal","false");
    contactFab.setAttribute("aria-expanded",String(open));
    contactFab.setAttribute("aria-label",open?"Close Jopeem contact options":"Open Jopeem contact options");
    if(open)requestAnimationFrame(()=>contactClose.focus());
    else if(wasOpen&&restoreFocus)contactFab.focus();
  };
  const fabCall=document.querySelector("[data-fab-call]");
  if(fabCall)fabCall.addEventListener("click",()=>{
    if(state.branch==="Nyanama Trading Centre"){setContactMenu(false,false);document.querySelector("#call-options-dialog").showModal()}
    else{setContactMenu(false,false);window.location.href="tel:+"+BRANCHES[state.branch].phone}
  });
  contactFab.addEventListener("click",e=>{e.stopPropagation();setContactMenu(!contactMenu.classList.contains("open"))});
  contactMenu.addEventListener("click",e=>e.stopPropagation());
  $$("[data-contact-close]").forEach(el=>el.addEventListener("click",()=>setContactMenu(false)));
  $$(".contact-option",contactMenu).forEach(link=>link.addEventListener("click",()=>setContactMenu(false,false)));
  document.addEventListener("click",e=>{if(contactMenu.classList.contains("open")&&!e.target.closest(".contact-launcher"))setContactMenu(false,false)});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&contactMenu.classList.contains("open"))setContactMenu(false)});
}

const galleryPreview=document.querySelector("[data-gallery]");
if(galleryPreview&&"IntersectionObserver" in window&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
  galleryPreview.classList.add("gallery-will-animate");
  const galleryObserver=new IntersectionObserver(entries=>{
    if(entries[0].isIntersecting){galleryPreview.classList.add("gallery-visible");galleryObserver.disconnect()}
  },{threshold:.18,rootMargin:"0px 0px -8% 0px"});
  galleryObserver.observe(galleryPreview);
}

const consultationVideo=document.querySelector(".consultation-video");
if(consultationVideo){
  const media=consultationVideo.closest(".service-feature-media");
  const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
  consultationVideo.muted=true;
  consultationVideo.defaultMuted=true;
  consultationVideo.playsInline=true;
  const useStill=()=>{media?.classList.add("video-fallback");consultationVideo.pause()};
  const tryAutoplay=()=>{
    if(reducedMotion.matches){useStill();return}
    consultationVideo.play().then(()=>media?.classList.remove("video-fallback")).catch(useStill);
  };
  tryAutoplay();
  reducedMotion.addEventListener?.("change",tryAutoplay);
  consultationVideo.addEventListener("error",useStill);
}

const medicineDialog=$("#medicine-dialog"),medicineForm=$("#medicine-enquiry-form");
if(medicineDialog&&medicineForm){
  document.querySelectorAll(".medicine-enquiry-trigger").forEach(trigger=>trigger.addEventListener("click",event=>{event.preventDefault();openWhatsAppComposer("medicine")}));
  medicineForm.addEventListener("submit",event=>{
    event.preventDefault();
    const details=new FormData(medicineForm);
    const medicine=String(details.get("medicine")||"").trim();
    const medicineFormValue=String(details.get("form")||"").trim();
    const branch=String(details.get("branch"));
    const number=branch==="Lebron Shopping Complex, Nalumunye"?"256777094870":"256788570123";
    const message=`Hello Jopeem Pharmacy, I would like to check medicine availability.\n\nMedicine: ${medicine}\nStrength/form: ${medicineFormValue||"Not specified"}\nPreferred branch: ${branch}\n\nPlease confirm availability and pricing.`;
    medicineDialog.close();
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(message)}`,"_blank","noopener");
  });
}


const productEnquiryDialog=document.querySelector("#product-enquiry-dialog"),productEnquiryForm=document.querySelector("#product-enquiry-form");
if(productEnquiryDialog&&productEnquiryForm){
  document.querySelectorAll(".product-enquiry-trigger").forEach(trigger=>trigger.addEventListener("click",event=>{event.preventDefault();openWhatsAppComposer("product",trigger.dataset.productName||"")}));
}


function kampalaSeconds(){
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Kampala",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
  const hour=Number(parts.find(part=>part.type==="hour").value);
  const minute=Number(parts.find(part=>part.type==="minute").value);
  const second=Number(parts.find(part=>part.type==="second").value);
  return hour*3600+minute*60+second;
}
function remainingTime(totalSeconds){
  const hours=Math.floor(totalSeconds/3600);
  const minutes=Math.floor((totalSeconds%3600)/60);
  const seconds=totalSeconds%60;
  return `${hours?`${hours}h `:""}${minutes?`${minutes}m `:""}${seconds}s`;
}
function updateBranchStatus(){
  const config=BRANCHES[state.branch]||BRANCHES["Nyanama Trading Centre"];
  const seconds=kampalaSeconds();
  const openSeconds=config.openMinutes*60,closeSeconds=config.closeMinutes*60;
  const isOpen=seconds>=openSeconds&&seconds<closeSeconds;
  const compact=window.matchMedia("(max-width: 520px)").matches;
  const untilOpen=seconds<openSeconds?openSeconds-seconds:86400-seconds+openSeconds;
  const status=isOpen
    ?(compact?`Open · ${config.closeLabel} · ${remainingTime(closeSeconds-seconds)} left`:`Open now · Closes at ${config.closeLabel} · ${remainingTime(closeSeconds-seconds)} left`)
    :(compact?`Closed · 7:00 AM · ${remainingTime(untilOpen)} left`:`Closed · Opens at 7:00 AM · ${remainingTime(untilOpen)} left`);
  const noticeStatus=document.querySelector("[data-notice-status]");
  const heroHours=document.querySelector("[data-hero-hours]");
  const dot=document.querySelector("[data-notice-dot]");
  if(noticeStatus)noticeStatus.textContent=status;
  if(heroHours)heroHours.textContent=status;
  if(dot)dot.classList.toggle("is-closed",!isOpen);
}


/* Lightweight coordinated motion; content stays visible until initialization. */
(function initVisualPolish(){
  const reduceMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
  document.documentElement.classList.add("motion-ready");
  const header=document.querySelector(".site-header");
  const syncHeader=()=>header&&header.classList.toggle("is-scrolled",window.scrollY>24);
  syncHeader();window.addEventListener("scroll",syncHeader,{passive:true});
  const singles=[".quick-actions-head",".section-heading",".catalog-intro",".browse-catalog-heading",".service-subheading",".catalog-subheading",".about-intro",".about-purpose",".about-guides-head",".contact-bar",".closing-cta"];
  const groups=[".quick-actions-grid",".trust-strip",".health-services-grid",".medicine-form-grid",".catalog-category-grid",".about-values",".branch-grid"];
  document.querySelectorAll(singles.join(",")).forEach(el=>el.classList.add("reveal"));
  document.querySelectorAll(groups.join(",")).forEach(el=>el.classList.add("reveal-group"));
  document.querySelectorAll(".service-feature,.counselling-feature,.medicine-finder,.services-help,.services-catalog-bridge,.about-brand-visual").forEach((el,i)=>el.classList.add("reveal",i%2?"reveal-right":"reveal-left"));
  const items=document.querySelectorAll(".reveal,.reveal-group");
  if(reduceMotion.matches||!("IntersectionObserver" in window)){items.forEach(el=>el.classList.add("is-visible"))}else{
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("is-visible");observer.unobserve(entry.target)}}),{threshold:.08,rootMargin:"0px 0px -5% 0px"});items.forEach(el=>observer.observe(el));
  }
  const grid=document.querySelector("#product-grid");
  if(grid&&"MutationObserver" in window&&!reduceMotion.matches)new MutationObserver(()=>{grid.classList.add("grid-refresh");requestAnimationFrame(()=>requestAnimationFrame(()=>grid.classList.remove("grid-refresh")))}).observe(grid,{childList:true});
  const fab=document.querySelector(".contact-fab");
  if(fab&&!reduceMotion.matches&&!sessionStorage.getItem("jopeem-fab-cued"))setTimeout(()=>{fab.classList.add("attention");sessionStorage.setItem("jopeem-fab-cued","1");fab.addEventListener("animationend",()=>fab.classList.remove("attention"),{once:true})},1800);
})();


/* Opt-in nearest branch finder. Coordinates are compared locally and never stored. */
(function initNearestBranchFinder(){
  const picker=document.querySelector("#branch-dialog"),dialog=document.querySelector("#nearest-branch-dialog");
  const startButton=document.querySelector("[data-find-nearest]");
  if(!picker||!dialog||!startButton)return;
  const points=Object.fromEntries(Object.entries(BRANCHES).map(([name,branch])=>[name,{lat:branch.lat,lng:branch.lng,label:name}]));
  let suggestedBranch="";
  const title=document.querySelector("[data-location-title]",dialog),status=document.querySelector("[data-location-status]",dialog),eyebrow=document.querySelector("[data-location-eyebrow]",dialog),result=document.querySelector("[data-nearest-result]",dialog),retry=document.querySelector("[data-location-retry]",dialog),scan=document.querySelector(".location-scan",dialog);
  const distanceKm=(lat1,lng1,lat2,lng2)=>{const rad=value=>value*Math.PI/180,dLat=rad(lat2-lat1),dLng=rad(lng2-lng1),a=Math.sin(dLat/2)**2+Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLng/2)**2;return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a))};
  const reset=()=>{suggestedBranch="";dialog.classList.add("is-scanning");scan.classList.remove("is-error","is-found");eyebrow.textContent="Finding your nearest Jopeem";title.textContent="Checking your location…";status.textContent="Please allow location access when your browser asks.";status.hidden=false;result.hidden=true;retry.hidden=true};
  const fail=error=>{dialog.classList.remove("is-scanning");scan.classList.add("is-error");eyebrow.textContent="Location unavailable";title.textContent="We could not determine your location";status.hidden=false;status.textContent=error&&error.code===1?"Location access was not allowed. You can enable it in your browser settings or choose a branch manually.":"Please check that location services are enabled and try again.";retry.hidden=false};
  const locate=()=>{reset();if(!navigator.geolocation){fail();return}navigator.geolocation.getCurrentPosition(position=>{const distances=Object.entries(points).map(([name,point])=>({name,point,km:distanceKm(position.coords.latitude,position.coords.longitude,point.lat,point.lng)})).sort((a,b)=>a.km-b.km),nearest=distances[0],other=distances[1];suggestedBranch=nearest.name;dialog.classList.remove("is-scanning");scan.classList.add("is-found");eyebrow.textContent="Nearest branch found";title.textContent="This looks like your closest Jopeem";status.hidden=true;document.querySelector("[data-nearest-name]",dialog).textContent=nearest.point.label;document.querySelector("[data-nearest-detail]",dialog).textContent="Approximately "+(nearest.km<1?Math.round(nearest.km*1000)+" m":nearest.km.toFixed(1)+" km")+" away · "+other.point.label+" is about "+other.km.toFixed(1)+" km away";const directions=dialog.querySelector("[data-nearest-directions]");if(directions)directions.href=branchDirectionsUrl(BRANCHES[nearest.name]);focusBranchOnMap(nearest.name,{lat:position.coords.latitude,lng:position.coords.longitude});result.hidden=false},fail,{enableHighAccuracy:false,timeout:12000,maximumAge:300000})};
  startButton.addEventListener("click",()=>{picker.close();dialog.showModal();locate()});
  retry.addEventListener("click",locate);
  document.querySelector("[data-close-nearest]",dialog).addEventListener("click",()=>dialog.close());
  document.querySelector("[data-confirm-nearest]",dialog).addEventListener("click",()=>{if(suggestedBranch)applyBranch(suggestedBranch,true);dialog.close()});
  document.querySelector("[data-choose-manually]",dialog).addEventListener("click",()=>{dialog.close();picker.showModal()});
})();

function initQuickAccessCarousel(){
  const track=document.getElementById("quick-access-items");
  if(!track)return;
  let timer=0,resumeTimer=0,interacting=false,inViewport=false;
  const cards=()=>[...track.querySelectorAll(".quick-access-card")];
  const narrow=()=>window.matchMedia("(max-width: 767px)").matches;
  const reduced=()=>window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clear=()=>{clearTimeout(timer);clearTimeout(resumeTimer);timer=0;resumeTimer=0};
  const nearest=()=>{const list=cards();if(!list.length)return 0;const center=track.scrollLeft+track.clientWidth/2;return list.reduce((best,card,i)=>Math.abs(card.offsetLeft+card.offsetWidth/2-center)<Math.abs(list[best].offsetLeft+list[best].offsetWidth/2-center)?i:best,0)};
  const schedule=()=>{clearTimeout(timer);timer=0;const list=cards();if(!narrow()||list.length<2||reduced()||!inViewport||document.hidden||interacting)return;timer=setTimeout(()=>{const listNow=cards(),current=nearest(),next=listNow[(current+1)%listNow.length];if(!next)return;track.scrollTo({left:Math.max(0,next.offsetLeft-track.offsetLeft),behavior:"smooth"});schedule()},4000)};
  const pause=()=>{clearTimeout(timer);clearTimeout(resumeTimer);timer=0;interacting=true;resumeTimer=setTimeout(()=>{interacting=false;schedule()},7000)};
  track.addEventListener("pointerdown",pause,{passive:true});
  track.addEventListener("touchstart",pause,{passive:true});
  track.addEventListener("focusin",pause);
  track.addEventListener("pointerenter",()=>{if(window.matchMedia&&window.matchMedia("(hover: hover)").matches)pause()},{passive:true});
  track.addEventListener("pointerleave",pause,{passive:true});
  track.addEventListener("scroll",()=>{if(!interacting)nearest()},{passive:true});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)clear();else{interacting=false;schedule()}});
  if("IntersectionObserver" in window)new IntersectionObserver(entries=>{inViewport=entries[0].isIntersecting;if(inViewport)schedule();else clear()},{rootMargin:"120px 0px"}).observe(track);
  else{inViewport=true;schedule()}
  new MutationObserver(()=>schedule()).observe(track,{childList:true});
  window.addEventListener("resize",()=>{if(!narrow())clear();else schedule()},{passive:true});
}
initQuickAccessCarousel();
