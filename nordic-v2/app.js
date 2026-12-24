'use strict';
let flightMonitorData=null;
let countries=[],days=[],points=[],experiences=[],lodgings=[],backupLodgings=[],currentCountry='finland',view={type:'home'},maps=[],observer=null,expanded=null,expandedPoints=[],navLock=false,lastFocus=null,keepNavOnRoute=false,budgetReturnState=null;
function syncNavigationUI(){document.querySelectorAll('.mobile-packing,.packing-icon').forEach(el=>{const active=location.hash==='#packing';el.classList.toggle('active',active);if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});}
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const allText=n=>'t'in n?[n.t]:(n.c||[]).flatMap(allText);
const countryOf=d=>countries.find(c=>c.days.includes(d));
const countryById=id=>countries.find(c=>c.id===id)||countries[0];
const tagHTML=tags=>`<div class="tagline">${tags.map(t=>`<span class="tag ${t.includes('✈')?'flight':''}">${esc(t)}</span>`).join('')}</div>`;
const photoSrc=(src,width=480)=>{const match=src.match(/^(.*assets\/)(day-\d{2}-[0-2])\.jpg$/);return match?`${match[1]}optimized/${match[2]}-${width}.jpg`:src;};
const photoSizes='(max-width: 860px) 30vw, (max-width: 1470px) 22vw, 330px';
const photoHTML=(photos,compact=false,priority=false)=>photos.length?`<div class="photo-strip ${compact?'compact':''}">${photos.map((p,i)=>`<figure class="photo"><img src="${photoSrc(p.src)}" srcset="${p.srcset?p.srcset:p.thumb?`${p.thumb} 240w, ${p.src} 960w`:`${photoSrc(p.src,480)} 480w, ${photoSrc(p.src,640)} 640w, ${photoSrc(p.src,960)} 960w`}" sizes="${photoSizes}" width="960" height="540" alt="${esc(p.label)}" loading="${priority&&i<3?'eager':'lazy'}" fetchpriority="${priority&&i===0?'high':'auto'}" decoding="async"><figcaption>${esc(p.label)}</figcaption></figure>`).join('')}</div>`:'';
let placeAliases=[],placePattern=null;
const mapPlaceIds=new Map();
function mapPlaceParam(query,role){const id=mapPlaceIds.get(query);return id?'&'+role+'_place_id='+encodeURIComponent(id):'';}
const mapsURL=query=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(query)+mapPlaceParam(query,'query');
const shoppingLinks=new Map();
function addShoppingLinks(aliases){
  shoppingLinks.clear();
  for(const point of points){
    if(!point.shops)continue;
    const register=(label,index)=>{
      aliases.set(label,point.query);
      shoppingLinks.set(label,{point,index});
    };
    for(const label of point.dailyLabels||[])register(label,0);
    point.shops.forEach((shop,index)=>{
      for(const label of shop.dailyLabels||[])register(label,index);
    });
  }
}
function buildPlaceLinks(){mapPlaceIds.clear();for(const p of points)if(p.placeId)mapPlaceIds.set(p.query,p.placeId);const cities=new Set(['Helsinki Finland','Rovaniemi Finland','Tromso Norway','Reykjavik Iceland','Copenhagen Denmark','Shanghai China','Milan Italy']);const aliases=new Map(),add=(label,query)=>{if(!cities.has(query)&&label&&(label.length>1||label==='Å')&&!aliases.has(label))aliases.set(label,query);};for(const c of countries)for(const p of c.mapAliases||[])add(p.label,p.query);for(const p of points){const name=p.name.replace(/（.*?）/g,'');add(name,p.query);const latin=name.match(/^([\p{Script=Latin}\d .’'／·()-]+?)\s+(?=[\u3400-\u9fff])/u);if(latin)add(latin[1].trim(),p.query);const chinese=name.match(/([\u3400-\u9fff][\u3400-\u9fff\s]*)$/);if(chinese&&chinese[1].trim().length>2&&!/^(海滩|观景台|渔村|购物街|地铁站|集合点|住宿区域|徒步起点|冰川徒步区域|峡湾|主街|百货|黄色渔屋|红色渔屋|桥梁)$/.test(chinese[1]))add(chinese[1].trim(),p.query);}
const extra={'p1':['中央车站'],'p3':['大教堂外观'],'p4':['港口街区','赫尔辛基 · 南港'],'p5':['Esplanadi'],'p6':['Marimekko'],'p8':['Stockmann'],'p10':['Liberty or Death'],'p11':['老市场'],'p12':['Design District'],'p14':['岩石教堂','Temppeliaukio Church'],'p16':['树怪森林','Riisitunturi 森林公园'],'p18':['Apukka','Apukka 私人湖畔桑拿与冰浴'],'p19':['圣诞老人集市'],'p21':['Ersfjordbotn'],'p23':['Storgata'],'p25':['Radisson Blu'],'p26':['Kvaløya','鲸岛'],'p30':['Mefjordvær'],'p40':['斯沃尔维尔'],'p42':['亨宁斯维尔'],'p44':['雷纳'],'p49':['Å'],'p51':['凯夫拉维克机场（KEF）','凯夫拉维克机场'],'p52':['雷克雅未克'],'p55':['Seljalandsfoss'],'p56':['斯科加瀑布'],'p58':['维克','Vík'],'p63':['斯卡夫塔山'],'p65':['Hof 村','Hof'],'p68':['冰河湖'],'p69':['钻石沙滩'],'p71':['Blue Lagoon','蓝湖'],'p74':['阿美琳堡宫','Amalienborg','Amalienborg Palace'],'p77':['丹麦设计博物馆','Designmuseum Danmark'],'p78':['Strøget'],'p79':['路易斯安那现代艺术博物馆','Louisiana','Louisiana Museum of Modern Art'],'p80':['Torvehallerne','TorvehallerneKBH'],'p81':['Rosenborg'],'p83':['Nørrebro','Nørrebro／Jægersborggade'],'p84':['Vesterbro','Vesterbro／Istedgade']};for(const [id,labels] of Object.entries(extra)){const p=points.find(x=>x.id===id);if(p)labels.forEach(label=>add(label,p.query));}
for(const [label,query] of Object.entries({'赫尔辛基':'Helsinki Finland','罗瓦涅米':'Rovaniemi Finland','特罗姆瑟':'Tromso Norway','塞尼亚岛':'Senja Norway','塞尼亚':'Senja Norway','罗弗敦群岛':'Lofoten Norway','罗弗敦岛':'Lofoten Norway','罗弗敦':'Lofoten Norway','哥本哈根':'Copenhagen Denmark','上海':'Shanghai China','米兰':'Milan Italy','Pohjoisesplanadi':'Pohjoisesplanadi Helsinki','Aleksanterinkatu 50':'Aleksanterinkatu 50 Helsinki','Aleksanterinkatu 52':'Aleksanterinkatu 52 Helsinki','Fredrikinkatu':'Fredrikinkatu Helsinki','Erottaja':'Erottaja Helsinki','Keramiker Inge Vincents':'Keramiker Inge Vincents Copenhagen','Ladyfingers':'Ladyfingers Copenhagen','Coffee Collective':'Coffee Collective Jaegersborggade Copenhagen','Kyoto':'Kyoto Istedgade 95 Copenhagen','Víkurkirkja 维克教堂外观':'Vikurkirkja Vik Iceland','Kirkjubæjarklaustur 教堂镇':'Kirkjubaejarklaustur Iceland'}))add(label,query);
addShoppingLinks(aliases);
placeAliases=[...aliases].sort((a,b)=>b[0].length-a[0].length);placePattern=new RegExp(placeAliases.map(([label])=>label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gu');}
function placeText(text,links=[]){
  if(!placePattern)return esc(text);
  const lookup=new Map(placeAliases),pattern=new RegExp(placePattern.source,'gu');
  let html='',last=0;
  for(const match of text.matchAll(pattern)){
    const label=match[0],i=match.index,before=text[i-1]||'',after=text[i+label.length]||'';
    const word=/[\p{Script=Latin}\d]/u;
    if((word.test(label[0])&&word.test(before))||(word.test(label.at(-1))&&word.test(after)))continue;
    // A numbered address inside a different venue's directions is not a shopping stop.
    if(label==='Laugavegur'&&/^\s+\d/.test(text.slice(i+label.length)))continue;
    if(label==='主街'&&view.num!==2)continue;
    html+=esc(text.slice(last,i));
    html+=shoppingLinks.has(label)
      ?`<button type="button" class="place-link shop-stop" data-shop-stop="${esc(label)}" aria-haspopup="dialog" aria-label="查看${esc(label)}详情">${esc(label)}</button>`
      :`<a class="place-link" href="${esc(mapsURL(lookup.get(label)))}" target="_blank" rel="noopener" aria-label="在 Google Maps 中打开${esc(label)}">${esc(label)}</a>`;
    last=i+label.length;
  }
  return html+esc(text.slice(last));
}
document.addEventListener('click',event=>{
  const trigger=event.target.closest('[data-shop-stop]');
  if(!trigger)return;
  const stop=shoppingLinks.get(trigger.dataset.shopStop);
  if(!stop)return;
  const {point,index}=stop;
  const visitDays=[...new Set([...point.days,view.num].filter(Boolean))].sort((a,b)=>a-b);
  openPoint({...point,days:visitDays},index,trigger);
});
function inlineText(text,links=[],emphasize=false){const colon=text.indexOf('：');if(emphasize&&colon>=0&&colon<75)return `<strong>${placeText(text.slice(0,colon+1),links)}</strong>${placeText(text.slice(colon+1),links)}`;return placeText(text,links);}
function textHTML(node){return node.t.split('\n').map(line=>`<span class="text-line">${inlineText(line,node.links||[],true)}</span>`).join('');}
function renderCopy(n){if(!n.t||/官网\s*[／/]\s*详情/.test(n.t))return '';const lines=n.t.split('\n').filter(Boolean);if(lines.length>1)return `<ul class="copy copy-list">${lines.map(line=>`<li>${inlineText(line,n.links||[],true)}</li>`).join('')}</ul>`;return `<p class="copy">${textHTML(n)}</p>`;}
function renderInfo(n){const paragraph=(n.c||[]).find(x=>x.name==='Paragraph');let main=paragraph?.c||n.c||[];if(main.length===1&&main[0].name==='Frame 55')main=main[0].c||[];const flight=main.some(x=>'t'in x&&/航空/.test(x.t))||(main.length>=3&&main.some(x=>'t'in x&&/\d[:：]\d/.test(x.t))&&main.some(x=>'t'in x&&/[¥￥€]/.test(x.t)));const cell=t=>`<span class="${/[¥￥€]/.test(t)?'price':/\d[:：]\d|分钟|营业|全程/.test(t)?'schedule':''}">${placeText(t).replace(/\n/g,'<br>')}</span>`;const row=main.map((x,i)=>{if('t'in x)return `<span class="info-cell ${/[¥￥€]/.test(x.t)?'price':i===0?'info-label':flight||/\d[:：]\d|分钟|全程|营业/.test(x.t)?'schedule':''}">${placeText(x.t)}</span>`;return `<span class="info-end">${allText(x).map(cell).join('')}</span>`;}).join('');const details=(n.c||[]).filter(x=>x!==paragraph);return `<div class="info-box ${flight?'flight-box':''}"><div class="info-row">${row}</div>${paragraph?details.map(x=>'t'in x?`<p class="info-detail">${inlineText(x.t,x.links||[])}</p>`:renderNode(x)).join(''):''}</div>`;}
function renderNode(n){if('t'in n)return renderCopy(n);const list=allText(n).filter(Boolean);if(!list.length)return '';if(/拍照点/.test(n.name))return `<div class="photo-note"><span class="note-label">📸 拍照点</span><span>${placeText(list.filter(t=>!['📸','拍照点'].includes(t)).join(' '))}</span></div>`;if(/交通胶囊|时长胶囊|活动时长标签|chip|badge/i.test(n.name))return `<div class="pill-box">${list.map(t=>`<p class="copy"><span class="text-line">${placeText(t).replace(/\n/g,'<br>')}</span></p>`).join('')}</div>`;if(n.name==='Background'||n.name==='价格与时长卡')return renderInfo(n);if((n.c||[]).some(x=>/交通胶囊|活动时长标签/.test(x.name||'')))return `<div class="activity-tags">${n.c.map(renderNode).join('')}</div>`;return `<div>${(n.c||[]).map(renderNode).join('')}</div>`;}

function destinationLink(p){return `<a class="place-link" href="${esc(mapsURL(p.query))}" target="_blank" rel="noopener" aria-label="在 Google Maps 中打开${esc(p.label)}">${esc(p.label)}</a>`;}

const isActivityInfoNode=n=>n.name==='Background'||n.name==='价格与时长卡';
function activityInfoHTML(a){const card=a.infoCard;if(!card||card.type!=='experience')return '';let price=esc(card.price);if(card.price==='stay'){const stay=lodgings.find(s=>s.id===card.stayId);price=stay?`住宿 ${stayPrice(stay)}／${stay.nights}晚`:'住宿价格待确认';}return `<div class="info-box activity-info-card"><div class="info-row"><span class="info-cell schedule">${esc(card.time)}</span><span class="info-cell price">${price}</span></div>${card.note?`<p class="info-detail">${esc(card.note)}</p>`:''}${card.experienceId?`<a class="place-link" href="#experience/${esc(card.experienceId)}">活动详情 ↗</a>`:''}</div>`;}

function activityNavigationHTML(a){const n=a.navigation;if(!n)return '';const copy=n.description?renderCopy({t:n.description}):'';if(!n.walking)return copy;const url='https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(n.walking.origin)+'&destination='+encodeURIComponent(n.walking.destination)+mapPlaceParam(n.walking.destination,'destination')+'&travelmode=walking';return copy+`<p class="copy"><a class="place-link" href="${esc(url)}" target="_blank" rel="noopener">🚶 ${esc(n.walking.label||'打开步行路线')} ↗</a></p>`;}
const driveLabel=name=>({'Super central studio apartment':'市中心公寓','EIRA Fjord Stay':'EIRA民宿','Zero Car取还车点':'Zero Car','Hesten徒步起点':'Hesten起点','Ytterviks Rorbu':'Stamsund民宿','Lofoten Rorbuer':'Lofoten Rorbuer'})[name]||name;

function airportTransferHTML(tr){
  if(!tr)return '';
  const directions='https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(tr.origin)+'&destination='+encodeURIComponent(tr.destination);
  const walking=w=>{
    if(!w)return '';
    const [from,to]=w.direction==='toStay'?[w.stop,tr.destination]:[tr.origin,w.stop];
    const url='https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(from)+'&destination='+encodeURIComponent(to)+'&waypoints='+encodeURIComponent(w.via)+'&travelmode=walking';
    return `<div class="transfer-walk"><a class="transfer-mode" href="${esc(url)}" target="_blank" rel="noopener">拖箱步行 ${esc(w.minutes)} 分钟 ↗</a><span> · ${esc(w.effort)}</span><p>${esc(w.note)}</p></div>`;
  };
  const option=(item,mode)=>`<div class="transfer-option">
    <div class="transfer-line">
      <a class="transfer-mode" href="${esc(directions+'&travelmode='+mode)}" target="_blank" rel="noopener">${esc(item.label)} ↗</a>
      <span>${esc(item.minutes)} 分钟</span>
      <strong>${esc(item.price)}</strong>
    </div>
    ${item.route?`<p>${placeText(item.route)}</p>`:''}
    <p><a class="place-link" href="${esc(item.url)}" target="_blank" rel="noopener">${esc(item.source)}</a> · ${esc(item.detail)}</p>
    ${walking(item.walk)}
  </div>`;
  return `<div class="airport-transfer" role="group" aria-label="机场交通方案">${option(tr.transit,'transit')}${option(tr.taxi,'driving')}</div>`;
}
function activityDrivesHTML(a){if(!a.drives?.length)return '';return `<div class="drive-tags" aria-label="交通路段">${a.drives.map(d=>{const url=d.url||('https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(d.origin)+'&destination='+encodeURIComponent(d.destination)+'&travelmode=driving'+(d.waypoints?.length?'&waypoints='+encodeURIComponent(d.waypoints.join('|')):''));const label=d.label||`🚗 ${driveLabel(d.from)} → ${driveLabel(d.to)} · ${d.duration}`;return `<a class="drive-tag" href="${esc(url)}" target="_blank" rel="noopener" aria-label="查看路线：${esc(label)}">${esc(label)}</a>`;}).join('')}</div>`;}

const flightLabel=(d,t)=>t;
const daylightByDay={"1": {"date": "2027-02-06", "location": "赫尔辛基", "sunrise": "08:25", "sunset": "16:45"}, "2": {"date": "2027-02-07", "location": "特罗姆瑟", "sunrise": "08:55", "sunset": "15:00"}, "9": {"date": "2027-02-14", "location": "雷克雅未克", "sunrise": "09:25", "sunset": "18:00"}, "14": {"date": "2027-02-19", "location": "哥本哈根", "sunrise": "07:25", "sunset": "17:20"}};
const referenceRates={finland:'1 EUR ≈ 7.5 RMB',norway:'1 NOK ≈ 0.7 RMB',iceland:'100 ISK ≈ 5.5 RMB',denmark:'1 DKK ≈ 1 RMB'};
function countryReferenceHTML(c){const light=daylightByDay[c.days[0].num];if(!light)return '';return `<div class="country-reference" aria-label="${esc(c.name)}日照与汇率参考"><div class="country-reference-row"><span title="${esc(light.date+' · '+light.location+' · 当地时间参考')}">日出/日落：${light.sunrise} - ${light.sunset}</span><a class="country-rate" href="https://www.ecb.europa.eu/stats/exchange/eurofxref/shared/pdf/2026/11/20261103.pdf" target="_blank" rel="noopener" title="2026-11-03 欧洲央行参考汇率取近似值，非实时汇率">${esc(referenceRates[c.id])}</a></div></div>`;}
function rememberBudgetPosition(href){if(view.type!=='budget')return;budgetReturnState={top:window.scrollY||0,excludedOpen:!!$('.budget-excluded:not(.budget-stay-alternatives)')?.open,staysOpen:!!$('.budget-stay-alternatives')?.open,calculationOpen:!!$('#budget-calculation-drawer')?.open,calculationTop:$('#budget-calculation-drawer')?.scrollTop||0,href};}
function restoreBudgetPosition(state){if(state.calculationOpen)openBudgetCalculation(state.calculationTop||0);const excluded=$('.budget-excluded:not(.budget-stay-alternatives)');if(excluded)excluded.open=state.excludedOpen;const alternatives=$('.budget-stay-alternatives');if(alternatives)alternatives.open=!!state.staysOpen;const link=state.href?document.querySelector(`.budget-project[href="${state.href}"]`):null;link?.focus({preventScroll:true});const restore=()=>{if(view.type==='budget'&&budgetReturnState===state)window.scrollTo({top:state.top,behavior:'instant'});};restore();if(typeof requestAnimationFrame==='function')requestAnimationFrame(restore);}
if(window.history&&'scrollRestoration' in window.history)window.history.scrollRestoration='manual';
function mediaDay(d,c,home=false){const meta=home?`<p class="overview-meta">${[d.tags.filter(t=>!t.includes('✈')).join(' · ')||'无自驾'].map(t=>`<span class="driving-text">${esc(t)}</span>`).join('')}${d.tags.filter(t=>t.includes('✈')).map(t=>`<span class="flight-text">${esc(flightLabel(d,t))}</span>`).join('')}</p>`:tagHTML(d.tags.map(t=>flightLabel(d,t)));return `<a class="media-day ${home?'home-day':!d.photos.length?'no-photos':''}" href="#day/${d.num}" style="--theme:${c.color}">${home?`<div class="side-thumb home-thumb">${dayThumbnail(d)?`<img src="${dayThumbnail(d)}" width="160" height="90" alt="" loading="lazy" decoding="async">`:''}<span>D${d.num}</span></div>`:`<span class="day-num">${String(d.num).padStart(2,'0')}</span>`}<div><h3>${esc(d.title)}</h3><p class="date">${esc(d.date)}</p>${meta}</div>${home?'':photoHTML(d.photos,true)}</a>`;}
function dayRanges(dayNumbers){const sorted=[...new Set(dayNumbers)].sort((a,b)=>a-b),groups=[];for(const day of sorted){const last=groups.at(-1);if(last&&day===last[1]+1)last[1]=day;else groups.push([day,day]);}return groups.map(([first,last])=>first===last?`D${first}`:`D${first}–D${last}`).join(' · ');}
function cityMapLabel(p){return `<span class="city-label-name">${esc(p.name)}</span><span class="city-label-days">${esc(dayRanges(p.days))}</span>`;}
const cityProfiles={"p24": {"intro": "特罗姆瑟是鲸岛和塞尼亚自驾的起点。", "plan": "D2 雪林、萨米集市、驯鹿竞速与缆车。D3 鲸岛和驯鹿雪橇。D4 海钓后去塞尼亚。D8 返城，次日飞冰岛。", "highlights": ["Ersfjordbotn 峡湾与雪峰", "极地博物馆、Storgata 和港口"], "source": "https://www.visittromso.no/winter"}, "p30": {"intro": "塞尼亚的海岸公路串起峡湾、渔村与白沙滩。", "plan": "D4–5 住 Botnhamn，D6 沿海岸自驾后去 Ballstad。", "highlights": ["Hesten 看 Segla 侧峰，冬季先评估雪崩风险", "Tungeneset 木栈道、Bergsbotn 观景台", "Ersfjordstranda 白沙滩与 Mefjordvær 渔港"], "source": "https://www.visittromso.no/region/senja"}, "p40": {"intro": "沿 E10 看雪山、渔港与海湾。", "plan": "D6–7 住 Ballstad，D7 南下往返 Å，D8 经北部渔村回特罗姆瑟。", "highlights": ["Hamnøy 红屋、Sakrisøy 黄屋和雷纳全景", "亨宁斯维尔的桥梁与海港", "斯沃尔维尔码头"], "source": "https://www.nasjonaleturistveger.no/en/routes/lofoten"}, "p52": {"intro": "市中心适合步行，教堂、购物街和旧港相距不远。", "plan": "D9 取车入住，晚餐去 ÆGIR 101 Bar。D10 出发去黄金圈。", "highlights": ["哈尔格林姆斯教堂与彩虹街", "Harpa 音乐厅与海港"], "source": "https://www.visiticeland.com/the-regions/reykjavik-the-capital/"}, "p58": {"intro": "维克是南岸双瀑布与冰川区之间的补给点。", "plan": "D10 住 Black Beach Suites，次日经教堂镇东行。", "highlights": ["Reynisfjara 黑沙滩与玄武岩柱，远离浪线", "镇内午餐、加油"], "source": "https://www.south.is/en/destinations/towns/vik"}, "p65": {"intro": "Hof 村在南岸前往冰河湖的路上。", "plan": "D11 东行，路况允许时短停。", "highlights": ["Hofskirkja 草皮教堂", "冰川与山景"], "source": "https://www.visiticeland.com/the-regions/the-south/"}, "p73": {"intro": "沿运河步行，串起旧港、宫殿区与设计店。", "plan": "D14 逛新港和 FRAMA，D15 看展、购物，晚上飞上海。", "highlights": ["阿美琳堡宫、腓特列教堂外观", "丹麦设计博物馆与 Illums Bolighus", "黑钻图书馆的水岸中庭"], "source": "https://www.visitcopenhagen.com/copenhagen/planning/inspiration/72-hours-in-copenhagen"}, "p1": {"intro": "赫尔辛基市中心以公共建筑和设计店为主。", "plan": "D1 下午逛市区，D2 早班机去特罗姆瑟。", "highlights": ["Oodi 的木质立面和阅读层", "参议院广场与白色大教堂", "Esplanadi、Marimekko 和 Stockmann"], "source": "https://oodihelsinki.fi/en/"}};
cityProfiles["p-reystays"]={"intro": "REY Stays 位于霍芬镇外。", "plan": "D12 住一晚，D13 经 Stokksnes 西返。", "highlights": ["两卧室、厨房及露台", "蝙蝠山、黑沙丘与倒影"], "source": "https://www.booking.com/hotel/is/reystays-lodges.zh-cn.html"};
cityProfiles["p-jokulsarlon-hotel"]={"intro": "冰河湖与钻石沙滩隔路相望。", "plan": "D11 住冰川湖酒店，D12 下午去霍芬。", "highlights": ["钻石沙滩拍冰块与海浪，远离浪线", "冰河湖岸边看浮冰"], "source": "https://www.booking.com/hotel/is/jokulsarlon.zh-cn.html"};
const cityVisitStops={p1:'p6',p24:'p23',p30:'p30',p40:'p42',p52:'p54',p58:'p58','p-jokulsarlon-hotel':'p68','p-reystays':'p-reystays',p73:'p-frama'};
function coreCities(){const specs=[["p1", "赫尔辛基", "Helsinki Finland", null, [1, 2], "right", [9, 8]], ["p24", "特罗姆瑟", "Tromso Norway", null, [2, 3, 4, 8, 9], "right", [9, -24]], ["p30", "塞尼亚", "Senja Norway", null, [4, 5, 6], "left", [-9, 0]], ["p40", "罗弗敦群岛", "Lofoten Norway", null, [6, 7, 8], "left", [-9, 24]], ["p52", "雷克雅未克", "Reykjavik Iceland", null, [9, 10, 13, 14], "top", [0, -12]], ["p58", "维克", "Vik Iceland", null, [10, 11], "bottom", [0, 9]], ["p-jokulsarlon-hotel", "冰河湖 Jökulsárlón", "Jokulsarlon Iceland", null, [11, 12], "top", [0, -12]], ["p-reystays", "霍芬 Höfn", "Hofn Iceland", null, [12, 13], "right", [9, 0]], ["p73", "哥本哈根", "Copenhagen Denmark", null, [14, 15], "right", [9, 0]]];return specs.map(([id,name,query,coord,ds,direction,offset])=>{const original=points.find(p=>p.id===id),profile=cityProfiles[id];return {...original,visit:points.find(pt=>pt.id===cityVisitStops[id])?.visit,cityProfile:profile,id:'core-'+id,name,query,coord:coord||original.coord,days:ds,core:true,kind:'city',direction,offset,description:profile.intro,imageReference:true};});}

function sideRender(){const c=countryById(currentCountry);$('#side-tabs').innerHTML=countries.map(x=>`<button data-side-country="${x.id}" style="--theme:${x.color}" class="${c.id===x.id?'active':''}" aria-selected="${c.id===x.id}">${x.name}</button>`).join('');$('#side-content').innerHTML=`<div class="side-guide-links" style="--theme:${c.color}"><a class="side-guide-card ${['attractions','attraction','country-intro'].includes(view.type)?'active':''}" href="#attractions/${c.id}">经典景点</a><a class="side-guide-card ${['restaurants','restaurant'].includes(view.type)?'active':''}" href="#restaurants/${c.id}">餐厅／酒吧</a><a class="side-guide-card ${['hikes','hike'].includes(view.type)?'active':''}" href="#hikes/${c.id}">徒步路线</a></div><div class="side-label">DAILY ITINERARY / 每日行程</div>${c.days.map(d=>`<a href="#day/${d.num}" class="side-day ${view.num===d.num?'active':''}" style="--theme:${c.color}"><div class="side-thumb">${dayThumbnail(d)?`<img src="${dayThumbnail(d)}" width="160" height="90" alt="" loading="lazy" fetchpriority="low" decoding="async">`:''}<span>DAY ${String(d.num).padStart(2,'0')}</span></div><div><h3>${esc(d.title)}</h3><small>${esc(d.date.split(' · ')[0])}</small></div></a>`).join('')}`;document.documentElement.style.setProperty('--accent',c.color);$$('.budget-icon,.mobile-budget').forEach(el=>{el.classList.toggle('active',['budget','experience','stay'].includes(view.type));if(['budget','experience','stay'].includes(view.type))el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});}
function setCountry(id){currentCountry=id;sideRender();$$('[data-home-country]').forEach(b=>{const a=b.dataset.homeCountry===id;b.classList.toggle('active',a);b.setAttribute('aria-selected',String(a));});}
function mapMarkup(id,title,pts){return `<div class="map-block"><div class="map-canvas" id="${id}" aria-label="${esc(title)}"></div><div class="map-banner"><strong>${esc(title)}</strong><div class="map-banner-meta"><span>${pts.length} 个${pts[0]?.core?'核心城市／区域':'行程点位'}</span>${id==='country-map'?'<span class="map-route-legend">虚线：自驾／飞行／轮渡</span>':''}</div></div><button class="expand-map" data-expand="${id}" aria-label="展开地图与点位列表"><svg class="map-control-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M14 3h7v7M21 3l-7 7M10 21H3v-7M3 21l7-7"/></svg></button></div>`;}
function getPoints(type,id){if(type==='home')return coreCities();if(type==='country'){const c=countryById(id);return points.filter(p=>p.coord&&p.countryId===c.id&&p.days.some(n=>c.days.some(d=>d.num===n)));}const excluded={9:['p0','p20'],14:['p51']};const ordered=countryDayStops[Number(id)]||[];return points.filter(p=>p.coord&&p.days.includes(Number(id))&&!(excluded[Number(id)]||[]).includes(p.id)).sort((a,b)=>{const ai=ordered.indexOf(a.id),bi=ordered.indexOf(b.id);return (ai<0?999:ai)-(bi<0?999:bi);});}
function staySummaryTable(){const rows=[["2.6", "浦东✈️赫尔辛基", "约11h15m", ["2.6 上海 08:40 → 赫尔辛基 12:55 · 直飞 ¥6,141"]], ["2.7", "赫尔辛基✈️特罗姆瑟", "2h", ["2.7 赫尔辛基 07:35 → 特罗姆瑟 08:35 · 直飞 ¥2,265"]], ["2.7–2.14", "挪威北部", "—", []], ["2.14–2.19", "冰岛南岸", "7h30m（含转机）", ["2.14 特罗姆瑟 07:50 → 雷克雅未克 14:20 / 卑尔根中转2h50m · ¥1,487"]], ["2.19–2.20", "哥本哈根", "直飞3h15m", ["2.19 雷克雅未克 07:30 → 哥本哈根 11:45 · 直飞 ¥1,692"]], ["2.20–2.21", "哥本哈根✈️上海", "10h30m", ["2.20 哥本哈根 20:00 → 上海 次日13:30 · 直飞 ¥4,376"]]];return `<section class="stay-summary" aria-label="日期、地点与飞行时长"><div class="stay-table-scroll" role="region" aria-label="横向滚动完整行程表格" tabindex="0"><table><thead><tr><th scope="col">日期</th><th scope="col">地点</th><th scope="col"><span class="stay-flight-heading">飞行时长</span></th></tr></thead><tbody>${rows.map(([date,place,duration,details])=>`<tr class="stay-main-row"><td>${esc(date)}</td><td>${esc(place)}</td><td class="stay-flight-cell"><span>${esc(duration)}</span>${details.length?`<small class="stay-flight-options" tabindex="0" title="${esc(details.join(' / '))}">${esc(details.join(' / '))}</small>`:''}</td></tr>`).join('')}</tbody></table></div></section><p class="holiday-note">春节假期：2.5-2.13<span class="flight-local-time">航班时刻均为当地时间</span></p>`;}

function renderHome(){const pts=getPoints('home');$('#main').innerHTML=`<div class="page-wrap"><header class="home-intro"><div><span class="eyebrow">NORDIC JOURNEY / 2027</span><h1>北欧<span>旅行计划</span></h1></div><div class="intro-meta"><strong>4 个国家 · 16 天</strong><br>2027.02.06 — 02.21</div></header>${mapMarkup('home-map','四国路线总览',pts)}${staySummaryTable()}<nav class="country-tabs" aria-label="国家电梯导航">${countries.map(c=>`<button data-home-country="${c.id}" style="--theme:${c.color}" aria-selected="false">${c.name}</button>`).join('')}</nav>${countries.map(c=>`<section class="country-card home-country-card" aria-label="${c.name}行程" id="section-${c.id}" data-country-section="${c.id}" style="--theme:${c.color}">${countryReferenceHTML(c)}${c.days.map(d=>mediaDay(d,c,true)).join('')}</section>`).join('')}${memoEntryHTML()}</div>`;createMap('home-map',pts,'四国路线总览');setCountry(currentCountry);observer=new IntersectionObserver(entries=>{if(navLock)return;const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);if(visible[0])setCountry(visible[0].target.dataset.countrySection);},{rootMargin:'-130px 0px -55% 0px',threshold:0});$$('[data-country-section]').forEach(n=>observer.observe(n));}
function renderCountry(c){const pts=getPoints('country',c.id);$('#main').innerHTML=`<div class="page-wrap" style="--theme:${c.color}"><header class="country-cover"><span class="eyebrow">NORDIC JOURNEY / 2027</span><h1>${esc(c.cover[1])}<span>${c.subtitle}</span></h1></header>${mapMarkup('country-map',c.name+'路线总览',pts)}<section class="country-card">${countryReferenceHTML(c)}${c.days.map(d=>mediaDay(d,c,true)).join('')}</section>${c.notes.map(t=>`<p class="source-note">${esc(t)}</p>`).join('')}</div>`;createMap('country-map',pts,c.name+'路线总览',false,c.id);}
function renderDay(d,c){const pts=getPoints('day',d.num),prev=days.find(x=>x.num===d.num-1),next=days.find(x=>x.num===d.num+1);$('#main').innerHTML=`<div class="page-wrap" style="--theme:${c.color}"><nav class="breadcrumb"><a href="#home">首页</a><span>/</span><a href="#country/${c.id}">${c.name}</a><span>/ DAY ${String(d.num).padStart(2,'0')}</span></nav><article class="detail-card"><header class="day-heading day-heading-flow"><span class="day-num">${String(d.num).padStart(2,'0')}</span><div class="heading-info"><h1>${placeText(d.title)}</h1><p>${esc(d.date)}</p>${d.tags.filter(t=>!t.includes('✈')).length?`<p class="day-drive-meta">${d.tags.filter(t=>!t.includes('✈')).map(esc).join(' · ').replace(/^(?:🚗 )?(?:约 )?/,'🚗 约 ')}</p>`:''}${d.tags.some(t=>t.includes('✈'))?`<p class="day-flight-meta">${d.tags.filter(t=>t.includes('✈')).map(t=>esc(flightLabel(d,t))).join('<br>')}</p>`:''}</div></header>${dayPhotos(d).length?`<div class="detail-photos">${photoHTML(dayPhotos(d),false,true)}</div>`:''}<div class="timeline">${d.activities.map(a=>`<section class="activity${a.excluded?' is-excluded':''}"><div class="activity-time"><span>${esc(a.time[0]||'')}</span><strong>${esc(a.time.slice(1).join(' · '))}</strong></div><span class="activity-emoji">${esc(a.emoji)}</span><div class="activity-content"><h2>${placeText(a.title)}</h2>${a.body.filter(n=>!/拍照点/.test(n.name||'')&&!(a.infoCard&&isActivityInfoNode(n))).map(renderNode).join('')}${activityNavigationHTML(a)}${activityInfoHTML(a)}${airportTransferHTML(a.airportTransfer)}${activityDrivesHTML(a)}${a.body.filter(n=>/拍照点/.test(n.name||'')).map(renderNode).join('')}</div></section>`).join('')}</div>${dailyStayHTML(d)}</article><section class="map-section"><div class="map-heading"><h2 class="section-heading">当日地图</h2></div>${mapMarkup('day-map',`DAY ${String(d.num).padStart(2,'0')} · 沿途点位`,pts)}</section><nav class="day-pagination">${prev?`<a href="#day/${prev.num}"><small>← 上一天 · DAY ${String(prev.num).padStart(2,'0')}</small>${esc(prev.title)}</a>`:'<span></span>'}${next?`<a href="#day/${next.num}"><small>下一天 · DAY ${String(next.num).padStart(2,'0')} →</small>${esc(next.title)}</a>`:''}</nav></div>`;createMap('day-map',pts,`DAY ${String(d.num).padStart(2,'0')} · 当日地图`,false,null,d.num);}
const budget={"people": 2, "nights": 14, "nightly": 1000, "visa": 709, "insurance": 189.2, "flights": [["上海 → 赫尔辛基", 6141], ["赫尔辛基 → 特罗姆瑟", 2265], ["特罗姆瑟 → 雷克雅未克", 1487], ["雷克雅未克 → 哥本哈根", 1692], ["哥本哈根 → 上海", 4376]], "car": [["挪威租车", "2.7 10:00 – 2.14 10:00 · 7天", 5488], ["冰岛租车", "2.14 15:00 – 2.19 15:00 · 5天", 5213.395]], "activities": [["塞尼亚岛｜Hesten／Segla 自主徒步", 0], ["特罗姆瑟｜峡湾游船与海钓", 1358], ["特罗姆瑟｜驯鹿雪橇25–30分钟", 1534.2], ["特罗姆瑟｜挪威驯鹿竞速锦标赛", "已购 2 张 · 250 NOK／人", 175]], "excluded": [["罗弗敦｜传统渔船冬季海钓", 900], ["冰岛｜Blue Lagoon 蓝湖 · Comfort", 1059.8], ["冰岛｜Katla 冰洞＋超级吉普车", 1616.8], ["特罗姆瑟｜哈士奇雪橇", 2399], ["罗弗敦｜海鹰 RIB 与 Trollfjord", 560], ["特罗姆瑟｜Kvaløya 雪鞋登高徒步", 1054], ["冰岛｜Jökulsárlón 蓝冰洞＋冰川徒步", 2150.7]], "fuelByCountry": {"norway": 2000, "iceland": 2000}, "mixedStayOptions": {"reykjavik": ["reykjavik","reykjavik-extra"], "vik": "vik-apartments", "jokulsarlon-hotel": "jokulsarlon-family", "kef": "kef-castle-inn", "copenhagen": "copenhagen-attic"}};
const money=(n,digits=0)=>'¥'+n.toLocaleString('zh-CN',{minimumFractionDigits:digits,maximumFractionDigits:digits});
function budgetTotals(){const sum=xs=>xs.reduce((a,x)=>a+x.at(-1),0),catalog=experiences.filter(x=>!x.excluded),flights=sum(budget.flights),car=sum(budget.car)+Object.values(budget.fuelByCountry).reduce((a,x)=>a+x,0),activities=sum(budget.activities.filter((x,i)=>!catalog[i]?.budgetAlternative)),alternativeActivities=activities+budget.activities.reduce((delta,x,i)=>{const item=catalog[i];if(!item?.budgetAlternative)return delta;const primary=catalog.find(e=>e.choiceGroup===item.choiceGroup&&!e.budgetAlternative);return delta+x.at(-1)-(primary?.price||0);},0),stay=lodgings.length?lodgings.reduce((sum,s)=>sum+stayBudget(s),0):budget.nights*budget.nightly,base=budget.visa+budget.insurance+flights+car/budget.people+stay;return {flights,car,activities,alternativeActivities,stay,base,perPerson:base+activities,alternativePerPerson:base+alternativeActivities,total:(base+activities)*budget.people};}

function budgetStayChoices(mixed=false){
 return lodgings.map(stay=>{
  const guests=mixed&&['iceland','denmark'].includes(stay.country)?3:budget.people;
  const selection=guests===3?budget.mixedStayOptions[stay.id]:null;
  const ids=Array.isArray(selection)?selection:[selection||stay.id];
  const rooms=ids.map(id=>id===stay.id?stay.options[0]:stay.options.find(o=>o.optionId===id));
  if(rooms.some(o=>!o||o.status?.includes('已取消'))||
     (rooms.every(o=>Number.isFinite(o.maxGuests))&&rooms.reduce((sum,o)=>sum+o.maxGuests,0)<guests))
    throw Error('Missing budget room: '+stay.id);
  const total=rooms.reduce((sum,o)=>sum+roomBudgetTotal(stay,o,guests),0);
  return {stay,option:rooms[0],rooms,guests,total,quantity:rooms.length,share:total/guests};
 });
}
function budgetScenarios(t){const sum=xs=>xs.reduce((a,x)=>a+x,0),twoChoices=budgetStayChoices(),mixedChoices=budgetStayChoices(true),mixedStay=sum(mixedChoices.map(x=>x.share)),mixedCar=(budget.car[0][2]+budget.fuelByCountry.norway)/2+(budget.car[1][2]+budget.fuelByCountry.iceland)/3,mixedBase=budget.visa+budget.insurance+t.flights+mixedStay+mixedCar;return [{id:'two',title:'方案一 · 全程2人',description:'住宿、租车和油费各半',stay:t.stay,car:t.car/2,base:t.base,perPerson:t.perPerson,choices:twoChoices},{id:'mixed',title:'方案二 · 冰岛、丹麦3人',description:'芬兰、挪威 2 人，冰岛自驾及冰岛、丹麦多人房均 3 人分摊',stay:mixedStay,car:mixedCar,base:mixedBase,perPerson:mixedBase+t.activities,choices:mixedChoices}];}
function budgetScenarioSummary(scenarios){return `<section class="budget-summary budget-scenarios" aria-label="两种预算方案"><div class="budget-summary-header"><h2>全程人均预算${lodgings.some(s=>s.options[0].pricePending)?'（部分费用待核）':''}</h2><button type="button" class="budget-calculation-trigger" data-budget-calculation aria-haspopup="dialog" aria-controls="budget-calculation-drawer">计算明细<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button></div>${lodgings.some(s=>s.options[0].pricePending)?'<p class="budget-section-note">待核价的住宿暂未计入。</p>':''}${scenarios.map(s=>`<div class="budget-scenario"><span>${esc(s.title)}</span><strong data-budget-estimate="${s.id}">${money(s.perPerson)}<small>／人</small></strong></div>`).join('')}</section>`;}
function budgetScenarioBase(scenarios){return `<section class="budget-base budget-base-scenarios" aria-label="两种方案基础开支"><div class="budget-base-label"><span>基础开支${lodgings.some(s=>s.options[0].pricePending)?'（部分费用待核对）':''}</span><small>签证＋保险＋机票＋住宿＋自驾</small></div><div class="budget-base-options">${scenarios.map(s=>`<div><span>${esc(s.title)}</span><strong data-budget-base="${s.id}">${money(s.base)}<small>／人</small></strong></div>`).join('')}</div></section>`;}
function budgetRoomChoiceHTML({stay,option,rooms,quantity,total,share,guests}){
 const pending=rooms.some(o=>o.pricePending);
 const digits=option.priceDigits||0;
 const name=quantity>1?option.hotelName+' · '+option.roomType+' × '+quantity+' 间':option.name;
 const detail=quantity>1&&!pending?'<small>'+rooms.map(o=>money(o.total,o.priceDigits||0)).join(' + ')+'</small>':'';
 return `<a href="#stay/${option.optionId||stay.id}"><span><small>${esc(stay.dates)} · ${esc(stay.location)}</small><strong>${esc(name)}</strong>${detail}</span><span>${pending?'房价待核':money(total,digits)+' ÷ '+guests}<small>${pending?'暂未计入':money(share,digits)+'／人'}</small></span></a>`;
}
function budgetScenarioDetails(t,scenarios){const mixed=scenarios[1],rows=[['签证',budget.visa,budget.visa],['旅游保险',budget.insurance,budget.insurance],['机票',t.flights,t.flights],['住宿分摊',scenarios[0].stay,mixed.stay],['租车与油费分摊',scenarios[0].car,mixed.car],['基础开支',scenarios[0].base,mixed.base],['游玩项目',t.activities,t.activities],['每人预计',scenarios[0].perPerson,mixed.perPerson]];return `<div class="budget-calculation-content"><p>仅计算全程旅客的人均费用。方案二的第 3 人只分摊冰岛、丹麦住宿和冰岛自驾费。</p><table><caption>人均费用比较</caption><thead><tr><th>费用</th><th>方案一／人</th><th>方案二／人</th></tr></thead><tbody>${rows.map(([label,a,b])=>`<tr><th scope="row">${esc(label)}</th><td>${money(a,label==='旅游保险'?2:0)}</td><td>${money(b,label==='旅游保险'?2:0)}</td></tr>`).join('')}</tbody></table><h3>方案二 · 冰岛、丹麦住宿分摊</h3><div class="budget-room-choices">${mixed.choices.filter(x=>x.guests===3).map(budgetRoomChoiceHTML).join('')}</div><p>租车和油费按 2 人分摊，方案二的冰岛段按 3 人分摊。油费预估为挪威 ${money(budget.fuelByCountry.norway)}、冰岛 ${money(budget.fuelByCountry.iceland)}。</p><p>2.14 雷克雅未克按两人住 1 间、三人住 2 间计算。REY Stays（2.17–2.18）按 €288.83 折算，已登记 2 人，增住费用待确认。总预算按原值计算，显示到元。</p></div>`;}

let budgetCalculationFocus=null;
function openBudgetCalculation(scrollTop=0){if(view.type!=='budget'||document.getElementById('budget-calculation-drawer'))return;const t=budgetTotals(),dialog=document.createElement('dialog');budgetCalculationFocus=document.activeElement;dialog.id='budget-calculation-drawer';dialog.className='budget-calculation-drawer';dialog.setAttribute('aria-labelledby','budget-calculation-title');dialog.innerHTML=`<header class="budget-drawer-header"><div><h2 id="budget-calculation-title">两种方案计算明细</h2><p>全程旅客人均费用</p></div><button type="button" class="budget-drawer-close" data-close-budget-calculation aria-label="关闭计算明细"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>${budgetScenarioDetails(t,budgetScenarios(t))}`;document.body.append(dialog);document.body.classList.add('budget-calculation-open');dialog.addEventListener('cancel',event=>{event.preventDefault();closeBudgetCalculation();});dialog.addEventListener('click',event=>{if(event.target.closest('[data-close-budget-calculation]'))closeBudgetCalculation();else if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeBudgetCalculation();}});dialog.showModal();dialog.scrollTop=scrollTop;requestAnimationFrame(()=>{if(dialog.open)dialog.scrollTop=scrollTop;});}
function closeBudgetCalculation(immediate=false,restoreFocus=true){const dialog=document.getElementById('budget-calculation-drawer');if(!dialog)return;const focus=budgetCalculationFocus,finish=()=>{if(!dialog.isConnected)return;dialog.close();dialog.remove();document.body.classList.remove('budget-calculation-open');if(budgetCalculationFocus===focus)budgetCalculationFocus=null;if(restoreFocus&&focus?.isConnected)focus.focus({preventScroll:true});};if(immediate||window.matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return;}if(dialog.classList.contains('is-closing'))return;dialog.classList.add('is-closing');setTimeout(finish,180);}
document.addEventListener('click',event=>{if(event.target.closest('[data-budget-calculation]'))openBudgetCalculation();const room=event.target.closest('.budget-room-choices a');if(room&&view.type==='budget'&&!event.defaultPrevented&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&(event.button===0||event.button===undefined))rememberBudgetPosition(room.getAttribute('href'));});


function ctripSearch(f,people=2){
   // Ctrip's mobile route uses city codes; airport filters are separate parameters.
   const cities={PVG:{code:'SHA',name:'上海'},KEF:{code:'REK',name:'雷克雅未克'},HEL:{code:'HEL',name:'赫尔辛基'},TOS:{code:'TOS',name:'特罗姆瑟'},CPH:{code:'CPH',name:'哥本哈根'}};
   const from=cities[f.origin]||{code:f.origin,name:f.origin},to=cities[f.destination]||{code:f.destination,name:f.destination};
   const params=new URLSearchParams({dcode:from.code,acode:to.code,ddate:f.date,nop:people+'-0-0',seat:'5',dcityName:from.name,acityName:to.name});
   if(f.origin==='PVG')params.set('dfilter','dport:PVG');
   const url=new URL('https://m.ctrip.com/html5/flight/taro/interFirst');url.search=params;return url.href;
}

// Parameters verified against Ctrip's getUniversalLink service for these five routes.
// Use absolute dates here; the legacy web converter accepts relative day offsets.
function ctripNativeSearch(f){
 const cities={PVG:'SHA',KEF:'REK'},params=new URLSearchParams({c1:'1',c2:cities[f.origin]||f.origin,c3:cities[f.destination]||f.destination,c4:f.date.replaceAll('-',''),c7:'5',needguid:'1'});
 return 'ctrip://wireless/flight_int_singlelist?'+params;
}
function ctripFlightLink(f,people=2,label=f.title){const url=ctripSearch(f,people),app=ctripNativeSearch(f);return `<a class="monitor-flight-link" href="${esc(isCtripMobileDevice()?app:url)}" data-ctrip-search data-web-href="${esc(url)}" data-app-href="${esc(app)}">${esc(label)}</a>`;}
async function populateBudgetFlightDetails(){
 const section=$('#main').querySelector('.budget-section[data-budget-section="机票"]');
 if(!section)return;
 try{
  const data=flightMonitorData||await fetch('../nordic-v2/flight-monitor.json?t='+Date.now(),{cache:'no-store'}).then(response=>{if(!response.ok)throw Error('flight details');return response.json();});if(!section.isConnected)return;
  const ids=['pvg-hel','hel-tos','tos-kef','kef-cph','cph-pvg'];
  [...section.querySelectorAll(':scope>.budget-row')].forEach((row,i)=>{
   const flight=data.flights.find(f=>f.id===ids[i]);if(!flight)return;
   const [,month,day]=flight.date.split('-'),date=Number(month)+'.'+Number(day);
   const times=flight.time.split(' · '),[departure,arrival]=times[0].split('–');
   row.classList.add('budget-flight-row');
   row.firstElementChild.innerHTML=`<strong>${ctripFlightLink(flight,data.passengers,date+' '+budget.flights[i][0])}</strong><small>起飞 ${esc(departure)} · 降落 ${esc(arrival)} · ${esc(flight.flight)}${times[1]?' · '+esc(times[1]):''}</small>`;
  });
 }catch(error){console.warn('Budget flight details unavailable; original budget remains visible.');}
}
function renderBudget(){const t=budgetTotals(),scenarios=budgetScenarios(t),rows=(xs,shared=false,projects=false)=>xs.map((x,i)=>({x,i})).sort((a,b)=>{if(!projects)return a.i-b.i;const catalog=experiences.filter(item=>!!item.excluded===(projects==='excluded'));const rank=i=>catalog[i]?.day??999;return rank(a.i)-rank(b.i)||a.i-b.i;}).map(({x,i})=>`${projects?`<a class="budget-row budget-project" href="#experience/${experiences.filter(item=>!!item.excluded===(projects==='excluded'))[i].id}">`:'<div class="budget-row">'}<div><strong>${projects&&projects!=='excluded'?(()=>{const item=experiences.filter(item=>!item.excluded)[i],day=days.find(d=>d.num===item?.day),match=day?.date.match(/(\d+)月(\d+)日/);return match?`${match[1]}.${match[2]} `:'';})():''}${esc(x[0])}</strong>${x.length===3?`<small>${esc(x[1])}</small>`:''}</div><span>${money(x.at(-1),x[0]==='旅游保险'?2:0)}${shared?'<small>2人合计</small>':'<small>／人</small>'}</span>${projects?'</a>':'</div>'}`).join(''),section=(title,content,total,label='／人')=>`<section class="budget-section" data-budget-section="${esc(title)}"><header${title==='住宿'?' class="stay-budget-heading"':''}><h2>${title}${title==='签证'?'（各自支付）':['机票','旅游保险'].includes(title)?'（已A）':''}</h2>${title==='住宿'?'<p class="stay-recommendation-legend">🔥 强烈推荐　⭐ 比较推荐</p>':title==='机票'?'<a class="flight-monitor-entry" href="#flights">票价监测 ↗</a>':''}${title==='\u79df\u8f66\u4e0e\u6cb9\u8d39'?'<p class="budget-section-note">方案一均按2人分摊；方案二挪威按2人、冰岛按3人分摊。</p>':''}</header>${content}<div class="budget-subtotal"><span>${title==='住宿'?'方案一小计':'小计'}</span><strong>${typeof total==='string'?total:money(total,title==='旅游保险'?2:0)}<small>${label}</small></strong></div></section>`;$('#main').innerHTML=`<div class="page-wrap budget-page"><header class="budget-heading"><h1>旅行预算单</h1></header>${budgetScenarioSummary(scenarios)}${section('签证',rows([['挪威签证',budget.visa]]),budget.visa)}${section('旅游保险',rows([['旅游保险',budget.insurance]]),budget.insurance)}${section('机票',rows(budget.flights),t.flights)}${section('住宿',stayBudgetRows(),`${lodgings.some(s=>s.options[0].pricePending)?'已核实部分 · ':'总价 '}${money(t.stay*budget.people)} · ${money(t.stay)}`)}${alternativeStayBudgetHTML()}${section('租车与油费',carBudgetRows(),t.car,'合计')}${budgetScenarioBase(scenarios)}${section('游玩项目',rows(budget.activities,false,true),t.activities)}<details class="budget-excluded"><summary>已排除项目 · 不计入预算</summary>${rows(budget.excluded,false,'excluded')}</details></div>`;populateBudgetFlightDetails();}
async function route(){const request=++routeRequest,kind=location.hash.slice(1).split('/')[0];
 const needsLodgings=['day','budget','stay'].includes(kind),needsExperiences=['budget','experience'].includes(kind);
 if((needsLodgings&&!lodgings.length)||(needsExperiences&&!experiences.length)){
  $('#main').innerHTML='<div class="loading" role="status">加载行程…</div>';
  try{await Promise.all([needsLodgings?ensureLodgings():null,needsExperiences?ensureExperiences():null]);}catch{if(request===routeRequest)loadingFailure();return;}
  if(request!==routeRequest)return;
 }
 closeStayPhotos();const restoreState=location.hash==='#budget'&&['experience','stay','car','flights'].includes(view.type)?budgetReturnState:null;if(view.type==='budget'&&(location.hash.startsWith('#experience/')||location.hash.startsWith('#stay/')||location.hash.startsWith('#car/')||location.hash==='#flights')&&budgetReturnState?.href!==location.hash)rememberBudgetPosition(location.hash);closeBudgetCalculation(true,false);closePoint();closeMap();if(!keepNavOnRoute)closeNav();keepNavOnRoute=false;if(observer){observer.disconnect();observer=null;}maps.forEach(x=>x.map.remove());maps=[];const hash=location.hash.slice(1).split('/');if(hash[0]==='memo'){renderTravelMemo(hash[1]);}else if(hash[0]==='hikes'&&countries.some(c=>c.id===hash[1])){view={type:'hikes',id:hash[1]};currentCountry=hash[1];renderHikes(hash[1]);}else if(hash[0]==='hike'&&hash[1]){view={type:'hike',id:hash[1]};renderHikes(currentCountry,hash[1]);}else if(hash[0]==='restaurants'&&countries.some(c=>c.id===hash[1])){view={type:'restaurants',id:hash[1]};currentCountry=hash[1];renderDining(hash[1]);}else if(hash[0]==='restaurant'&&hash[1]){view={type:'restaurant',id:hash[1]};renderDining(currentCountry,hash[1]);}else if(hash[0]==='attractions'&&countries.some(c=>c.id===hash[1])){view={type:'attractions',id:hash[1]};currentCountry=hash[1];renderAttractions(hash[1]);}else if(hash[0]==='country-intro'&&countries.some(c=>c.id===hash[1])){view={type:'country-intro',id:hash[1]};currentCountry=hash[1];renderCountryIntro(countryById(hash[1]));}else if(hash[0]==='attraction'&&hash[1]){view={type:'attraction',id:hash[1]};renderAttractions(currentCountry,hash[1]);}else if(hash[0]==='car'&&rentalCars.some(car=>car.id===hash[1])){const car=rentalCars.find(car=>car.id===hash[1]);view={type:'car',id:car.id};currentCountry=car.id;renderCar(car);document.title=car.title+' — 北欧旅行计划';}else if(hash[0]==='stay'&&stayRecords().some(x=>x.id===hash[1])){const item=stayRecords().find(x=>x.id===hash[1]);view={type:'stay',id:item.id,option:0};currentCountry=item.country;renderStay(item);document.title=item.options[0].name+' · 住宿 — 北欧旅行计划';}else if(hash[0]==='experience'&&experiences.some(x=>x.id===hash[1])){const item=experiences.find(x=>x.id===hash[1]);view={type:'experience',id:item.id};currentCountry=item.country;renderExperience(item);document.title=item.title+' — 北欧旅行计划';}else if(hash[0]==='flights'){view={type:'flights'};renderFlightMonitor();document.title='机票价格监测 — 北欧旅行计划';}else if(hash[0]==='packing'){view={type:'packing'};window.renderPacking();document.title='行李清单 — 北欧旅行计划';}else if(hash[0]==='budget'){view={type:'budget'};renderBudget();document.title='预算清单 — 北欧旅行计划';}else if(hash[0]==='day'&&days.some(d=>d.num===Number(hash[1]))){const d=days.find(d=>d.num===Number(hash[1]));view={type:'day',num:d.num};currentCountry=countryOf(d).id;renderDay(d,countryOf(d));document.title=`DAY ${d.num} · ${d.title} — 北欧旅行计划`;}else if(hash[0]==='country'&&countries.some(c=>c.id===hash[1])){view={type:'country',id:hash[1]};currentCountry=hash[1];renderCountry(countryById(hash[1]));document.title=countryById(hash[1]).name+' · 路线总览 — 北欧旅行计划';}else{view={type:'home'};renderHome();document.title='北欧旅行计划 · 2027';}sideRender();syncNavigationUI();if(restoreState)restoreBudgetPosition(restoreState);else if(location.hash==='#home/memo')$('#memo-entry')?.scrollIntoView({block:'end',behavior:'instant'});else window.scrollTo({top:0,behavior:'instant'});}
const icons={airport:'✈️',transport:'🚏',nature:'🏔️',sight:'📍',shopping:'🛍️',food:'🍽️',spa:'♨️',stay:'🏡',optional:'◌'};
let mapLibraryRequest=null,clusterLibraryRequest=null;
function loadMapScript(src){return new Promise((resolve,reject)=>{const el=document.createElement('script');el.src=src;el.onload=resolve;el.onerror=()=>{el.remove();reject(Error('map'));};document.head.append(el);});}
function loadMapLibraries(cluster=true){
 if(!mapLibraryRequest)mapLibraryRequest=(window.L?Promise.resolve():loadMapScript('leaflet.js')).catch(error=>{mapLibraryRequest=null;throw error;});
 if(!cluster)return mapLibraryRequest;
 if(!clusterLibraryRequest)clusterLibraryRequest=mapLibraryRequest.then(()=>window.L.markerClusterGroup?undefined:loadMapScript('markercluster.js')).catch(error=>{clusterLibraryRequest=null;throw error;});
 return clusterLibraryRequest;
}
// Start the home map engine alongside itinerary data, before the map enters view.
if(!location.hash||location.hash==='#home')loadMapLibraries(false).catch(()=>{});
function createMap(id,pts,title,modal=false,routeCountryId=null,dayNumber=null){
 if(modal)return createMapNow(id,pts,title,modal,routeCountryId,dayNumber);
 const el=document.getElementById(id);if(!el)return;
 const initialize=()=>{loadMapLibraries(id!=='home-map').then(()=>{if(el.isConnected&&document.getElementById(id)===el&&!el._leaflet_id)createMapNow(id,pts,title,false,routeCountryId,dayNumber);}).catch(()=>{if(el.isConnected){el.innerHTML='<button class="map-load-retry">加载地图</button>';el.querySelector('button').onclick=()=>{el.textContent='';initialize();};}});};
 if(id==='home-map'){initialize();return;}
 if('IntersectionObserver' in window){const watcher=new IntersectionObserver(entries=>{if(!el.isConnected){watcher.disconnect();return;}if(entries.some(entry=>entry.isIntersecting)){watcher.disconnect();requestAnimationFrame(initialize);}},{rootMargin:'200px'});watcher.observe(el);}else setTimeout(initialize,0);
}
function createMapNow(id,pts,title,modal=false,routeCountryId=null,dayNumber=null){const el=document.getElementById(id);if(!el)return;if(!window.L){el.innerHTML='<div class="empty-map">地图资源暂时无法加载，请稍后重试。</div>';return;}const map=L.map(el,{scrollWheelZoom:modal,zoomControl:false,attributionControl:true,minZoom:2,maxZoom:18});map.zoomControl=L.control.zoom({zoomInText:'<svg class="map-control-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg>',zoomOutText:'<svg class="map-control-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M5 12h14"/></svg>',zoomInTitle:'放大地图',zoomOutTitle:'缩小地图'}).addTo(map);const tile=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',{attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · Esri, HERE, Garmin',maxNativeZoom:16,maxZoom:19});tile.addTo(map);let failures=0;tile.on('tileerror',()=>{if(++failures===5&&!el.querySelector('.map-error')){const n=document.createElement('div');n.className='map-error';n.textContent='底图加载较慢';el.appendChild(n);}});const numberedDay=Number(dayNumber)||null,coreMap=pts.some(p=>p.core);
const group=L.markerClusterGroup&&!coreMap&&!numberedDay?pinGroup().addTo(map):map;const baseLines=[];const markers=[];pts.forEach((p,index)=>{const marker=L.marker([p.coord[1],p.coord[0]],{icon:numberedDay?dayPointIcon(p,index+1):p.core?L.divIcon({className:'geo-pin geo-city',html:cityMapLabel(p),iconSize:null,iconAnchor:[0,0]}):namedPin(p),shortName:p.mapLabel||p.name,region:pinRegion(p),title:p.core?p.name+' '+dayRanges(p.days):p.name,keyboard:true}).addTo(group);marker.on('click',()=>openPoint(p));markers.push({p,marker});});
// The departure airport remains on the map and in the list when the initial view fits Tromsø.
const framePoints=numberedDay===2?pts.filter(p=>p.id!=='p0'):pts;
if(framePoints.length){map.fitBounds(framePoints.map(p=>[p.coord[1],p.coord[0]]),{paddingTopLeft:[42,72],paddingBottomRight:[42,44],maxZoom:13});}else map.setView([63,15],3);watchMapPins(map,group);if(coreMap){const routeIds=['core-p1','core-p24','core-p30','core-p40','core-p24','core-p52','core-p58','core-p65','core-p73'];const route=routeIds.map(id=>pts.find(p=>p.id===id)).filter(Boolean).map(p=>[p.coord[1],p.coord[0]]);baseLines.push(L.polyline(route,{color:'#a4bdb1',weight:2,opacity:.7,dashArray:'4 8',interactive:false}).addTo(map));}if(!coreMap&&pts.length>1&&pts.length<35){const coords=framePoints.filter(p=>p.kind!=='optional').map(p=>[p.coord[1],p.coord[0]]);baseLines.push(L.polyline(coords,{color:'#94b4ba',weight:2,opacity:.6,dashArray:'4 8',interactive:false}).addTo(map));}map.zoomControl.setPosition('bottomleft');const obj={id,map,pts,title,markers,group,baseLines,dayNumber:numberedDay,activePoints:pts,routeVisible:false,routeDay:'all',routeCountry:routeCountryId?countryById(routeCountryId):null};if(obj.routeCountry)addCountryRouteControl(obj);if(modal)expanded=obj;else maps.push(obj);setTimeout(()=>map.invalidateSize(),100);return obj;}
// Ordered main stops, not turn-by-turn road geometry. Alternatives remain on the POI map.
const countryDayStops={"1": ["p0", "p1", "p13", "p2", "p3", "p5", "p6", "p8"], "2": ["p0", "p20", "p-prestvannet", "p-sami-market", "p-reindeer-racing", "p-fjellheisen", "p24", "p23", "p22"], "3": ["p26", "p21", "p-reindeer", "p24", "p-pust"], "4": ["p24", "p28", "p29", "p30"], "5": ["p30", "p-hesten", "p30"], "6": ["p30", "p31", "p32", "p33", "p38", "p39", "p-solsiden"], "7": ["p-solsiden", "p43", "p47", "p44", "p-solsiden"], "8": ["p-solsiden", "p42", "p-kabelvag", "p39", "p20"], "9": ["p51", "p53", "p-reykjavik-residence", "p-aegir-101", "p-reykjavik-residence"], "10": ["p-reykjavik-residence", "p-thingvellir", "p-geysir", "p-gullfoss", "p55", "p56", "p58"], "11": ["p58", "p59", "p63", "p65", "p-jokulsarlon-hotel"], "12": ["p-jokulsarlon-hotel", "p69", "p68", "p66", "p-reystays"], "13": ["p-reystays", "p-vestrahorn", "p70", "p51"], "14": ["p72", "p75", "p73", "p74", "p-frederik", "p-frama"], "15": ["p77", "p78", "p-illums", "p-diamond", "p75", "p72"], "16": []};
const transferLegs=new Set(['p0:p15','p28:p29']);
function countryRoutes(c){return c.days.map(day=>({day,stops:(countryDayStops[day.num]||[]).map(id=>points.find(p=>p.id===id&&p.countryId===c.id&&p.days.includes(day.num))).filter(p=>p?.coord)})).filter(r=>r.stops.length);}
// Names live inside the focusable marker, so tapping a label opens the same point.
function namedPin(p,number='',extra=''){
  const name=esc(p.mapLabel||p.name);
  const prefix=number?`<span class="route-stop-number">${esc(String(number))}</span>`:'';
  const symbol=`<span class="route-stop-emoji" aria-hidden="true">${routePlaceEmoji(p)}</span>`;
  return L.divIcon({
    className:`geo-pin route-stop route-stop-detailed ${extra}`,
    html:`${prefix}${symbol}<span class="pin-name">${name}</span>`,
    iconSize:null,iconAnchor:[0,0]
  });
}
function dayPointIcon(point,number){return namedPin(point,number,'day-numbered-stop');}
function pinRegion(p){
  if(p.countryId==='finland')return '赫尔辛基';
  if(p.countryId==='denmark')return '哥本哈根';
  if(p.countryId==='norway'){
    if(p.days.includes(2)||p.days.includes(3))return '特罗姆瑟';
    if(['p38','p39','p28'].includes(p.id))return '';
    return p.days.some(day=>day===4||day===5)||['p31','p32','p33'].includes(p.id)?'塞尼亚':'罗弗敦';
  }
  return '';
}
function pinGroup(){
  return L.markerClusterGroup({showCoverageOnHover:false,maxClusterRadius:45,
    disableClusteringAtZoom:13,spiderfyOnMaxZoom:true,iconCreateFunction:areaPin});
}
function areaPin(cluster){
  const members=cluster.getAllChildMarkers(),center=cluster.getLatLng();
  const nearest=members.reduce((a,b)=>center.distanceTo(a.getLatLng())<center.distanceTo(b.getLatLng())?a:b);
  const areas=[...new Set(members.map(m=>m.options.region).filter(Boolean))];
  const name=areas.length&&areas.length<=2&&members.length>=4?areas.join(' · '):(nearest.options.shortName||nearest.options.title)+'一带';
  return L.divIcon({className:'geo-pin geo-group',iconSize:null,iconAnchor:[0,0],
    html:`<b>${members.length}</b><span class="pin-name">${esc(name)}</span>`});
}
// Fit each label in the nearest free row. Measure rendered names, including extended Latin letters.
function closestPinBox(pin,bounds,occupied){
  const {x,y,w,h}=pin,gap=5;
  const left=bounds.left,right=bounds.right-w,top=bounds.top,bottom=bounds.bottom-h;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
  const preferred=clamp(x-w/2,left,right);
  let best=null,cost=Infinity;
  function tryRow(t){
    if(t<top||t>bottom||(t+h/2-y)**2>=cost)return;
    const row=occupied.filter(r=>t<r.bottom+gap&&t+h+gap>r.top);
    function place(l){
      if(l<left||l>right||row.some(r=>l<r.right+gap&&l+w+gap>r.left))return;
      const d=(l+w/2-x)**2+(t+h/2-y)**2;
      if(d<cost){cost=d;best={left:l,top:t,right:l+w,bottom:t+h};}
    }
    place(preferred);
    for(const r of row){place(r.left-gap-w);place(r.right+gap);}
  }
  tryRow(clamp(y-h/2,top,bottom));
  for(const r of occupied){tryRow(r.top-gap-h);tryRow(r.bottom+gap);}
  return best;
}
function layoutMapPins(map){
  const el=map.getContainer(),size=map.getSize(),view=el.getBoundingClientRect();
  if(!el.isConnected||!size.x||!size.y)return;
  const pane=map.getPanes().overlayPane;
  let leaders=pane.querySelector('.pin-leaders');
  if(!leaders)leaders=L.DomUtil.create('div','pin-leaders leaflet-zoom-hide',pane);
  leaders.replaceChildren();
  const occupied=[],pins=[],bounds={left:7,top:7,right:size.x-7,bottom:size.y-20};
  const protect=node=>{
    if(!node||!node.offsetWidth)return;
    const r=node.getBoundingClientRect();
    occupied.push({left:r.left-view.left,top:r.top-view.top,right:r.right-view.left,bottom:r.bottom-view.top});
  };
  el.querySelectorAll('.leaflet-control-zoom,.country-route-control,.map-error').forEach(protect);
  if(el.parentElement.classList.contains('map-block')){
    protect(el.parentElement.querySelector('.expand-map'));
    protect(el.parentElement.querySelector('.map-banner'));
  }
  map.eachLayer(layer=>{
    const node=layer.getElement?.();
    if(!node?.classList.contains('geo-pin')||!node.isConnected)return;
    const {x,y}=map.latLngToContainerPoint(layer.getLatLng());
    const w=node.offsetWidth,h=node.offsetHeight;
    pins.push({node,x,y,w,h,visible:x>=0&&x<=size.x&&y>=0&&y<=size.y});
  });
  // Place edge points before interior ones, with the widest labels first in each group.
  const priority=p=>Math.min(p.x,size.x-p.x,p.y,size.y-p.y)-p.w/5;
  pins.sort((a,b)=>priority(a)-priority(b));
  for(const pin of pins){
    const {node,x,y,w,h}=pin;
    node.style.visibility=pin.visible?'':'hidden';
    if(!pin.visible)continue;
    const box=closestPinBox(pin,bounds,occupied);
    if(box)occupied.push(box);
    const dx=box?Math.round(box.left-x):-Math.round(w/2);
    const dy=box?Math.round(box.top-y):-Math.round(h/2);
    node.style.marginLeft=dx+'px';
    node.style.marginTop=dy+'px';
    // Leaders are under every marker, so they never cross a name or intercept a tap.
    const vx=dx+w/2,vy=dy+h/2,d=Math.hypot(vx,vy);
    if(Math.abs(vx)>w/2+3||Math.abs(vy)>h/2+3){
      const pt=map.containerPointToLayerPoint([x,y]);
      const line=L.DomUtil.create('i','pin-leader',leaders);
      line.style.cssText=`left:${pt.x}px;top:${pt.y}px;width:${d}px;transform:rotate(${Math.atan2(vy,vx)}rad)`;
    }
  }
}
function watchMapPins(map,group){
  let pending=0;
  const request=()=>{if(!pending)pending=requestAnimationFrame(()=>{pending=0;layoutMapPins(map);});};
  map.on('moveend zoomend resize layeradd layerremove',request);
  if(group!==map)group.on('animationend spiderfied unspiderfied',request);
  map.once('unload',()=>{cancelAnimationFrame(pending);if(group!==map)group.off('animationend spiderfied unspiderfied',request);});
  request();
}
function syncRoutePoints(obj,shown){obj.activePoints=shown;const container=obj.map.getContainer?.(),banner=container?.parentElement?.querySelector('.map-banner-meta>span:first-child');if(banner)banner.textContent=`${shown.length} 个行程点位`;if(obj===expanded){expandedPoints=shown;renderPointList($('#point-search')?.value||'');}}
function updateRouteControl(obj){if(!obj.routeUI)return;const ui=obj.routeUI;ui.querySelector('[data-route-action="toggle"]').setAttribute('aria-pressed',String(obj.routeVisible));ui.querySelector('[data-route-action="toggle"]').hidden=obj.routeVisible;ui.querySelector('.route-picker').hidden=!obj.routeVisible;ui.querySelectorAll('[data-route-day]').forEach(button=>{const selected=button.dataset.routeDay===String(obj.routeDay);button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected));});}
function addCountryRouteControl(obj){const available=countryRoutes(obj.routeCountry);if(!available.length)return;const control=L.control({position:'bottomright'});control.onAdd=()=>{const ui=document.createElement('div');ui.className='country-route-control';ui.setAttribute('role','group');ui.setAttribute('aria-label','按天查看行程路线');ui.innerHTML=`<button class="route-toggle" data-route-action="toggle" aria-pressed="false"><span class="route-toggle-label">查看行程路线</span></button><div class="route-picker" hidden><div class="route-day-tabs" aria-label="选择日期"><button data-route-day="all" aria-pressed="true" class="active">全部</button>${available.map(r=>`<button data-route-day="${r.day.num}" aria-pressed="false">Day ${r.day.num}</button>`).join('')}</div></div>`;ui.addEventListener('click',event=>{const button=event.target.closest('button');if(!button)return;if(button.dataset.routeAction==='toggle')showCountryRoutes(obj,!obj.routeVisible);else if(button.dataset.routeDay){obj.routeDay=button.dataset.routeDay;showCountryRoutes(obj,true);}});L.DomEvent.disableClickPropagation(ui);L.DomEvent.disableScrollPropagation(ui);obj.routeUI=ui;return ui;};control.addTo(obj.map);obj.routeControl=control;}
function animateRouteLine(line,delay){const path=line.getElement?.();if(!path||typeof path.animate!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;const length=path.getTotalLength();if(!length)return;path.animate([{strokeDasharray:`${length} ${length}`,strokeDashoffset:length},{strokeDasharray:`${length} ${length}`,strokeDashoffset:0}],{duration:1000,delay,fill:'backwards',easing:'ease-out'});}
function routeDistance(a,b){const rad=Math.PI/180,dlat=(b.coord[1]-a.coord[1])*rad,dlon=(b.coord[0]-a.coord[0])*rad,x=Math.sin(dlat/2)**2+Math.cos(a.coord[1]*rad)*Math.cos(b.coord[1]*rad)*Math.sin(dlon/2)**2;return 6371*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));}
function routeLegMode(day,from,to){if(day===2&&(from.id==='p-prestvannet'||to.id==='p-prestvannet'))return 'drive';if(from.id==='p28'&&to.id==='p29')return 'ferry';if([1,14,15].includes(day)&&routeDistance(from,to)>2)return 'rail';return day>=2&&day<=13&&routeDistance(from,to)>2?'drive':'walk';}
function routePlaceEmoji(p){return ({'p-prestvannet':'🌲','p-reindeer-racing':'🦌','p-fjellheisen':'🚠','p-reindeer':'🦌',p24:'⚓',p5:'🛍️',p6:'🛍️',p7:'🛍️',p8:'🛍️',p10:'🍸',p11:'🥐',p12:'🛍️',p13:'📚',p14:'⛪',p18:'♨️',p19:'🎅',p22:'🏛️',p25:'🚐',p28:'⛴️',p29:'⛴️',p41:'🎣',p53:'⛪',p55:'💦',p56:'💦',p59:'🏖️',p66:'🧊',p68:'🧊',p69:'💎',p71:'♨️',p74:'🏛️',p77:'🏛️',p78:'🛍️',p79:'🖼️',p80:'🥐',p81:'🏰'})[p.id]||icons[p.kind]||'📍';}
function showCountryRoutes(obj,visible){const map=obj.map;if(obj.routeLayer){map.removeLayer(obj.routeLayer);obj.routeLayer=null;}
obj.routeVisible=visible;if(!visible){syncRoutePoints(obj,obj.pts);if(obj.group!==map&&!map.hasLayer(obj.group))obj.group.addTo(map);else if(obj.group===map)obj.markers.forEach(({marker})=>marker.addTo(map));obj.baseLines.forEach(line=>line.addTo(map));if(obj.pts.length)map.fitBounds(obj.pts.map(p=>[p.coord[1],p.coord[0]]),{padding:[42,55],maxZoom:13});updateRouteControl(obj);return;}
if(obj.group!==map)map.removeLayer(obj.group);else obj.markers.forEach(({marker})=>map.removeLayer(marker));obj.baseLines.forEach(line=>map.removeLayer(line));const routes=countryRoutes(obj.routeCountry).filter(r=>obj.routeDay==='all'||r.day.num===Number(obj.routeDay));const shown=[...new Map(routes.flatMap(r=>r.stops).map(p=>[p.id,p])).values()];syncRoutePoints(obj,shown);const coords=routes.flatMap(r=>r.stops.map(p=>[p.coord[1],p.coord[0]]));obj.routeLayer=L.layerGroup().addTo(map);if(!coords.length){updateRouteControl(obj);return;}map.fitBounds(coords,{paddingTopLeft:[45,70],paddingBottomRight:[45,95],maxZoom:14,animate:false});const palette={finland:['#a4d4b9','#d4e8aa','#81c8b5'],norway:['#9bcbe7','#d5dfb0','#91d8d7','#b5b5ec','#f0cf9f','#a8d4bd'],iceland:['#85d5db','#bcd7a5','#c7c1ee','#e4d09a','#91c6ea'],denmark:['#efb7a4','#d6c4eb','#dfd7ac','#a6cfd0']}[obj.routeCountry.id];const overview=routes.length>1;
const layer=overview&&L.markerClusterGroup?pinGroup().addTo(obj.routeLayer):obj.routeLayer;
const pinned=new Set(),transportEmoji={flight:'✈️',ferry:'⛴️',drive:'🚗',rail:'🚆'};
routes.forEach(r=>{const dayIndex=obj.routeCountry.days.findIndex(d=>d.num===r.day.num),color=palette[dayIndex%palette.length],stopsByPlace=new Map();r.stops.forEach((point,i)=>{if(i){const from=r.stops[i-1],a=[from.coord[1],from.coord[0]],b=[point.coord[1],point.coord[0]],mode=routeLegMode(r.day.num,from,point),line=L.polyline([a,b],{color,weight:3,opacity:.95,dashArray:mode==='walk'?null:'7 7',lineCap:'round',interactive:false}).addTo(obj.routeLayer);animateRouteLine(line,dayIndex*160+(i-1)*100);const p1=map.project(a),p2=map.project(b),screenLength=p1.distanceTo(p2),midpoint=L.point((p1.x+p2.x)/2,(p1.y+p2.y)/2),mid=map.unproject(midpoint),crowded=coords.filter(coord=>map.project(coord).distanceTo(midpoint)<60).length>2;
if(!overview&&mode!=='walk'&&screenLength>65&&!crowded)L.marker(mid,{interactive:false,keyboard:false,icon:L.divIcon({className:'route-transport',html:`<span>${transportEmoji[mode]}</span>`,iconSize:[26,26],iconAnchor:[13,13]})}).addTo(obj.routeLayer);else if(!overview&&mode==='walk'&&routeDistance(from,point)<2&&screenLength>110&&!crowded){const angle=Math.atan2(p2.y-p1.y,p2.x-p1.x)*180/Math.PI;L.marker(mid,{interactive:false,keyboard:false,icon:L.divIcon({className:'route-direction',html:`<svg viewBox="0 0 20 20" width="12" height="12" style="transform:rotate(${angle}deg);color:${color}" aria-hidden="true"><path d="M4 3l12 7-12 7 3-7Z"/></svg>`,iconSize:[12,12],iconAnchor:[6,6]})}).addTo(obj.routeLayer);}}
const existing=stopsByPlace.get(point.id);if(existing)existing.numbers.push(i+1);else stopsByPlace.set(point.id,{point,numbers:[i+1]});});

for(const {point,numbers} of stopsByPlace.values()){
  // One physical point per place on the multi-day map, even on return journeys.
  if(pinned.has(point.id))continue;
  pinned.add(point.id);
  const pin=namedPin(point,overview?'':numbers.join('/'));
  L.marker([point.coord[1],point.coord[0]],{title:point.name,shortName:point.mapLabel,region:pinRegion(point),icon:pin})
    .on('click',()=>openPoint(point)).addTo(layer);
}
});
updateRouteControl(obj);}

function openMap(id){const origin=maps.find(x=>x.id===id);if(!origin)return;lastFocus=document.activeElement;expandedPoints=origin.activePoints||origin.pts;$('#map-modal').hidden=false;$('#map-modal-title').textContent=origin.title;$('#map-list').classList.toggle('closed',innerWidth<=860);$('#points-toggle').setAttribute('aria-expanded',String(innerWidth>860));$('#point-search').value='';document.body.style.overflow='hidden';const expandedMap=createMap('expanded-map',origin.pts,origin.title,true,origin.routeCountry?.id,origin.dayNumber);if(origin.routeVisible){expandedMap.routeDay=origin.routeDay;showCountryRoutes(expandedMap,true);}renderPointList();$('#map-close').focus();}
function closeMap(){if($('#map-modal').hidden)return;if(expanded){expanded.map.remove();expanded=null;}$('#map-modal').hidden=true;document.body.style.overflow='';if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});}
const foldPlace=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/ø/g,'o').trim();
function renderPointList(query=''){const words=foldPlace(query).split(/\s+/);const found=expandedPoints.filter(p=>{const text=foldPlace([p.name,p.mapLabel,p.query,...(p.searchTerms||[])].join(' '));return words.every(w=>text.includes(w));});$('#point-count').textContent=`${found.length} 个`;$('#point-items').innerHTML=found.map(p=>`<button class="point-item" data-point="${p.id}"><img src="${p.image}" alt="${esc(p.imageLabel)}" loading="lazy"><span><strong>${esc(p.name)}</strong><small>${esc(p.kind==='optional'?'备选／冬季有条件开放':p.kind==='airport'?'机场':p.kind==='transport'?'交通与集合点':p.kind==='stay'?'住宿区域':'行程点位')} · DAY ${p.days.map(n=>String(n).padStart(2,'0')).join(' / ')}</small></span></button>`).join('')||'<p style="padding:24px">没有找到匹配的点位</p>';}
function visitLink(text,query){
  return `<a class="visit-link" href="${esc(mapsURL(query))}" target="_blank" rel="noopener noreferrer">${esc(text)}<span aria-hidden="true"> ↗</span></a>`;
}
function pointVisitHTML(p){
  const v=p.visit;
  if(!v)return '';
  const anchor=p.core&&points.find(pt=>pt.id===cityVisitStops[p.id.slice(5)]);
  const title=anchor&&anchor.id!=='p-reystays'?`<strong>${esc(anchor.name)}</strong>`:'';
  return `<dl class="visit-list"><dt>${p.core?'推荐':'玩法'}</dt><dd>${title}${esc(v.do)}${p.hoursSource?` <a class="visit-link" href="${esc(p.hoursSource)}" target="_blank" rel="noopener noreferrer">营业时间 ↗</a>`:''}</dd><dt>顺路</dt><dd>${visitLink(v.near,v.query)}</dd></dl>`;
}
function pointStayHTML(p){
  if(p.core||!p.stayId)return '';
  const o=lodgings.find(s=>s.id===p.stayId)?.options[0];
  return o?`<a class="visit-stay" href="#stay/${esc(p.stayId)}" data-point-day>${stayAccessLine(o)}<span>住宿详情 →</span></a>`:'';
}
function shopLink(shop){
  if(shop.mapUrl)return shop.mapUrl;
  const query=shop.query||shop.name+', '+shop.address;
  return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(query)+(shop.placeId?'&query_place_id='+encodeURIComponent(shop.placeId):'');
}
function shopCaption(shop){
  return `<span class="shop-name"><strong>${esc(shop.name)}</strong><small>${esc(shop.product)}</small></span><a class="shop-score" href="${esc(shopLink(shop))}" aria-label="在 Google Maps 中查看${esc(shop.name)}，评分 ${shop.rating.toFixed(1)}" target="_blank" rel="noopener noreferrer">Google <span aria-hidden="true">★</span> <b>${shop.rating.toFixed(1)}</b> ↗</a>`;
}
function shopCredit(shop){
  return `<a href="${esc(shop.source)}" target="_blank" rel="noopener noreferrer">图源 · ${esc(shop.credit)} ↗</a><br>${esc(shop.location)} · Google 评分 · ${esc(shop.checked)}`;
}
function shopGalleryHTML(p,closeButton=''){
  const first=p.shops[0],n=p.shops.length,oneStore=p.shops.every(s=>s.name===first.name);
  const control=(dir,label)=>`<button type="button" class="shop-step" data-shop-step="${dir}" aria-label="${label}"><span><svg viewBox="0 0 24 24" aria-hidden="true" width="19" height="19"><path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>`;
  return `<div class="point-cover shop-gallery" role="group" aria-roledescription="轮播图" aria-label="${esc(p.name)} · 店内商品" data-shop-index="0">
    ${closeButton}
    <button type="button" class="shop-browse" aria-haspopup="dialog" aria-label="查看全部 ${n} 张商品照片">
      <span class="shop-track" aria-hidden="true">${p.shops.map((s,i)=>`<img src="${esc(s.image)}" alt="${esc(s.name)} · ${esc(s.product)}" draggable="false" fetchpriority="${i?'low':'high'}" style="object-position:${esc(s.position||'50% 50%')}">`).join('')}</span>
      <span class="shop-context">${p.shopContext?esc(p.shopContext)+' · ':''}全部 ${n} 张</span>
    </button>
    ${control(-1,oneStore?'上一张':'上一家')}${control(1,oneStore?'下一张':'下一家')}
    <div class="shop-caption" aria-live="polite" aria-atomic="true">${shopCaption(first)}</div>
    <div class="shop-dots" role="group" aria-label="选择商品照片">${p.shops.map((s,i)=>`<button type="button" data-shop-at="${i}" aria-label="第 ${i+1} 张，共 ${n} 张，${esc(s.name)} · ${esc(s.product)}" aria-pressed="${i===0}"></button>`).join('')}</div>
  </div>`;
}
function bindShopGallery(sheet,point,initial=0){
  const shops=point.shops;
  const gallery=sheet.querySelector('.shop-gallery');
  if(!gallery)return;
  const track=gallery.querySelector('.shop-track'),caption=gallery.querySelector('.shop-caption'),credit=sheet.querySelector('.shop-credit');
  const dots=gallery.querySelectorAll('[data-shop-at]');
  let current=0,gesture=null;
  function show(index){
    current=(index+shops.length)%shops.length;
    const shop=shops[current];
    gallery.dataset.shopIndex=current;
    track.style.transform=`translateX(${-100*current}%)`;
    dots.forEach((dot,i)=>dot.setAttribute('aria-pressed',String(i===current)));
    caption.innerHTML=shopCaption(shop);
    credit.innerHTML=shopCredit(shop);
  }
  if(initial)show(initial);
  const browse=gallery.querySelector('.shop-browse');
  browse.addEventListener('click',()=>openPhotoGrid(point.name,shops,{onSelect:show,trigger:browse}));
  gallery.addEventListener('click',event=>{
    const btn=event.target.closest('[data-shop-step],[data-shop-at]');
    if(btn)show(btn.hasAttribute('data-shop-at')?Number(btn.dataset.shopAt):current+Number(btn.dataset.shopStep));
  });
  gallery.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||!['ArrowRight','ArrowLeft'].includes(event.key))return;
    event.preventDefault();
    show(current+(event.key==='ArrowRight'?1:-1));
  });
  gallery.addEventListener('touchstart',event=>{
    gesture=event.touches.length===1?event.touches[0]:null;
  },{passive:true});
  gallery.addEventListener('touchcancel',()=>{gesture=null;},{passive:true});
  gallery.addEventListener('touchend',event=>{
    if(!gesture)return;
    const finger=event.changedTouches[0],dx=finger.clientX-gesture.clientX,dy=finger.clientY-gesture.clientY;
    gesture=null;
    if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.4){
      if(event.cancelable)event.preventDefault();
      show(current+(dx<0?1:-1));
    }
  },{passive:false});
}
function pointCoverHTML(p){
  const closeButton='<button class="icon-button point-close" data-close-point aria-label="关闭点位详情"><svg class="point-close-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
  if(p.shops&&!p.shopInline)return shopGalleryHTML(p,closeButton);
  return `<div class="point-cover"><img src="${esc(p.image)}" alt="${esc(p.imageLabel)}">${closeButton}</div>`;
}
function pointImageCreditHTML(p){
  const main=!p.shops||p.shopInline?`<p style="font-size:10px">图片：${esc(p.imageLabel)}${p.imageReference?'（参考图）':''}${p.imageSource?` · <a href="${esc(p.imageSource)}" target="_blank" rel="noopener noreferrer">查看来源</a>`:''}</p>`:'';
  return main+(p.shops?`<p class="shop-credit">${shopCredit(p.shops[0])}</p>`:'');
}
function openPoint(p,initial=0,trigger=document.activeElement){
  lastFocus=trigger;
  const sheet=$('#point-sheet');
  $('#point-scrim').hidden=false;
  sheet.hidden=false;
  const gmap=mapsURL(p.query),directions='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(p.query)+mapPlaceParam(p.query,'destination');
  sheet.innerHTML=`${pointCoverHTML(p)}<div class="point-body">
    <span class="eyebrow">${esc(p.countryName)} / ${esc(p.kind==='optional'?'OPTIONAL STOP':'ON THE ROUTE')}</span>
    <h2>${esc(p.name)}</h2>
    <div class="point-days">${p.days.map(n=>`<a href="#day/${n}" data-point-day>DAY ${String(n).padStart(2,'0')}</a>`).join('')}</div>
    ${p.description?`<p>${esc(p.description)}</p>`:''}${pointVisitHTML(p)}
    ${p.shops&&p.shopInline?shopGalleryHTML(p):''}
    ${p.cityProfile?`<div class="city-introduction"><h3>本次停留</h3><p>${esc(p.cityProfile.plan)}</p><h3>城市与区域看点</h3><ul>${p.cityProfile.highlights.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><a class="city-source" href="${esc(p.cityProfile.source)}" target="_blank" rel="noopener noreferrer">地点介绍 ↗</a></div>`:''}
    ${pointStayHTML(p)}
    <a class="google-button" href="${esc(gmap)}" target="_blank" rel="noopener noreferrer">Google Maps · 位置与评分 ↗</a>
    <a class="secondary-google" href="${esc(directions)}" target="_blank" rel="noopener noreferrer">路线导航 ↗</a>
    ${pointImageCreditHTML(p)}</div>`;
  if(p.shops)bindShopGallery(sheet,p,initial);
  document.body.style.overflow='hidden';
  sheet.scrollTop=0;
  $('#point-sheet button').focus();
}
function closePoint(){if($('#point-sheet').hidden)return;$('#point-sheet').hidden=true;$('#point-scrim').hidden=true;if($('#map-modal').hidden)document.body.style.overflow='';if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});}
function openNav(){$('#sidebar').classList.add('open');$('#nav-scrim').hidden=false;document.body.style.overflow='hidden';$('#sidebar .home-icon').focus();}
function closeNav(){keepNavOnRoute=false;$('#sidebar').classList.remove('open');$('#nav-scrim').hidden=true;if($('#map-modal').hidden&&$('#point-sheet').hidden)document.body.style.overflow='';}
document.addEventListener('click',e=>{const project=e.target.closest('a.budget-project,a.flight-monitor-entry');const budgetBack=e.target.closest('a[href="#budget"]');if(!e.defaultPrevented&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&(e.button===0||e.button===undefined)&&(project&&view.type==='budget'||budgetBack&&['stay','experience','car','flights'].includes(view.type))){const href=(project||budgetBack).getAttribute('href');if(project)rememberBudgetPosition(href);e.preventDefault();history.pushState(null,'',href);route();}const exp=e.target.closest('[data-expand]');if(exp)openMap(exp.dataset.expand);const pt=e.target.closest('[data-point]');if(pt){const p=expandedPoints.find(p=>p.id===pt.dataset.point)||points.find(p=>p.id===pt.dataset.point);if(expanded){expanded.map.flyTo([p.coord[1],p.coord[0]],Math.max(expanded.map.getZoom(),12),{duration:.5});}openPoint(p);}if(e.target.closest('[data-close-point]')||e.target.closest('[data-point-day]')?.hash===location.hash)closePoint();const st=e.target.closest('[data-side-country]');if(st){setCountry(st.dataset.sideCountry);if(view.type!=='home'){const nextHash=(['hikes','hike'].includes(view.type)?'#hikes/':['restaurants','restaurant'].includes(view.type)?'#restaurants/':['attractions','attraction','country-intro'].includes(view.type)?'#attractions/':'#country/')+st.dataset.sideCountry;keepNavOnRoute=location.hash!==nextHash&&$('#sidebar').classList.contains('open');location.hash=nextHash;}else if(innerWidth>860){scrollCountry(st.dataset.sideCountry);}}const ht=e.target.closest('[data-home-country]');if(ht)scrollCountry(ht.dataset.homeCountry);if(e.target.closest('#sidebar a'))closeNav();});
function scrollCountry(id){setCountry(id);navLock=true;$('#section-'+id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});setTimeout(()=>navLock=false,1000);}
$('#menu-open').onclick=openNav;$('#nav-scrim').onclick=closeNav;$('#map-close').onclick=closeMap;$('#point-scrim').onclick=closePoint;$('#points-toggle').onclick=()=>{$('#map-list').classList.toggle('closed');$('#points-toggle').setAttribute('aria-expanded',String(!$('#map-list').classList.contains('closed')));setTimeout(()=>expanded?.map.invalidateSize(),260);};$('#point-search').oninput=e=>renderPointList(e.target.value);
document.addEventListener('keydown',e=>{if(e.target.closest?.('dialog[open]'))return;if(e.key==='Escape'){if(!$('#point-sheet').hidden)closePoint();else if(!$('#map-modal').hidden)closeMap();else closeNav();}if(e.key==='Tab'){const scope=!$('#point-sheet').hidden?$('#point-sheet'):!$('#map-modal').hidden?$('#map-modal'):$('#sidebar').classList.contains('open')?$('#sidebar'):null;if(scope){const focusable=[...scope.querySelectorAll('a,button,input,[tabindex="0"]')].filter(n=>n.getClientRects().length);const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}});
window.addEventListener('hashchange',route);
// Cache immutable, versioned itinerary data separately from personal packing state.
const itineraryCachePrefix='nordic-public-data:';
const itineraryCacheBuild=document.documentElement.dataset.itineraryBuild||new URL(document.currentScript?.src||location.href).searchParams.get('v')||'current';
async function loadItineraryJSON(url){
 const key=itineraryCachePrefix+url+'@'+itineraryCacheBuild;
 try{const cached=localStorage.getItem(key);if(cached)return JSON.parse(cached);}catch{}
 const response=await fetch(url);if(!response.ok)throw Error('无法加载行程资料');
 const data=await response.json();
 try{const resource=url.split('?')[0];for(let i=localStorage.length-1;i>=0;i--){const old=localStorage.key(i);if(old?.startsWith(itineraryCachePrefix+resource+'?')&&old!==key)localStorage.removeItem(old);}localStorage.setItem(key,JSON.stringify(data));}catch{}
 return data;
}
let lodgingRequest=null,experienceRequest=null,routeRequest=0;
function ensureLodgings(){return lodgingRequest||(lodgingRequest=loadItineraryJSON('../nordic-v2/stays.json?v=39').then(hs=>{lodgings=hs.filter(s=>!s.backup);backupLodgings=hs.filter(s=>s.backup);}).catch(error=>{lodgingRequest=null;throw error;}));}
function ensureExperiences(){return experienceRequest||(experienceRequest=loadItineraryJSON('../nordic-v2/experiences.json?v=23').then(xs=>{experiences=xs;}).catch(error=>{experienceRequest=null;throw error;}));}
function loadingFailure(){if(!$('#main').querySelector('.loading'))return;$('#main').innerHTML='<div class="loading"><h1>行程暂时无法加载</h1><p>请检查网络后重试。</p><button onclick="countries.length?route():location.reload()">重新加载</button></div>';}
function initializeItinerary(payload){flightMonitorData=payload['flight-monitor']||null;lodgings=payload.stays.filter(s=>!s.backup);backupLodgings=payload.stays.filter(s=>s.backup);experiences=payload.experiences;countries=payload.data;days=countries.flatMap(c=>c.days);points=payload.points;attractionData=payload.attractions||null;diningData=payload.dining||null;hikingData=payload.hikes||null;buildPlaceLinks();route();}
// Production embeds the current catalogs during publishing; keep a source-preview fallback.
Promise.resolve().then(async()=>{
 const inline=document.getElementById('itinerary-bootstrap');
 if(inline){const payload=JSON.parse(inline.textContent);inline.remove();initializeItinerary(payload);return;}
 const [data,points,stays,experiences]=await Promise.all([loadItineraryJSON('../nordic-v2/data.json?v=60'),loadItineraryJSON('../nordic-v2/points.json?v=36'),loadItineraryJSON('../nordic-v2/stays.json?v=39'),loadItineraryJSON('../nordic-v2/experiences.json?v=23')]);
 initializeItinerary({data,points,stays,experiences});
}).catch(loadingFailure);


function renderExperience(item){const c=countryById(item.country),photo=item.photos[0],refPoint=item.mapPointId&&points.find(p=>p.id===item.mapPointId);$('#main').innerHTML=`<div class="page-wrap experience-page" style="--theme:${c.color}"><nav class="breadcrumb"><a href="#budget">预算单</a><span>/ 游玩项目</span></nav><article class="experience-card"><div class="experience-gallery" data-experience="${item.id}" data-photo-index="0"><div class="experience-stage"><img id="experience-photo" src="${photo.src}" alt="${esc(photo.label)}" fetchpriority="high"><button class="gallery-arrow gallery-prev" data-gallery-step="-1" aria-label="上一张图片"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m14 6-6 6 6 6"/></svg></button><button class="gallery-arrow gallery-next" data-gallery-step="1" aria-label="下一张图片"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m10 6 6 6-6 6"/></svg></button><span class="gallery-count" aria-live="polite">1 / ${item.photos.length}</span></div><div class="gallery-caption" id="gallery-caption">${esc(photo.label)}</div><div class="experience-thumbnails" aria-label="选择项目图片">${item.photos.map((p,i)=>`<button data-gallery-photo="${i}" aria-label="查看图片${i+1}：${esc(p.label)}" aria-pressed="${i===0}"><img src="${p.src}" alt="" loading="lazy"></button>`).join('')}</div></div><div class="experience-content"><p class="experience-location">${esc(item.location)}${item.day?` · DAY ${String(item.day).padStart(2,'0')}`:' · 日期待安排'}</p>${item.excluded?'<p class="experience-status">已排除 · 不计入预算</p>':''}<h1>${esc(item.title)}</h1><p class="experience-intro">${esc(item.intro)}</p><div class="experience-facts"><div><small>游玩时长</small><strong>${esc(item.duration)}</strong></div><div><small>${item.excluded?'原参考价格':'每人预算'}</small><strong>${money(item.price)}<small>／人</small></strong></div></div><section><h2>项目体验</h2><ul>${item.includes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section><section><h2>集合与安排</h2><p>${esc(item.meeting)}</p></section><section><h2>价格说明</h2><p>${esc(item.priceNote)}</p></section><section><h2>行前准备</h2><ul>${item.notes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section><div class="experience-links">${refPoint?`<a href="${esc(mapsURL(refPoint.query))}" target="_blank" rel="noopener">打开地图定位 ↗</a>`:''}${item.day?`<a href="#day/${item.day}">查看 DAY ${String(item.day).padStart(2,'0')} 行程 ↗</a>`:''}${item.url?`<a href="${esc(item.url)}" target="_blank" rel="noopener">${esc(item.operator)} 项目官网 ↗</a>`:''}</div><p class="experience-credit">资料 · ${esc(item.operator)}${item.imageCredit?` · 图片 <a href="${esc(item.imageSource)}" target="_blank" rel="noopener">${esc(item.imageCredit)}</a>`:item.id==='blue-lagoon'?' · 图片 <a href="https://www.visitreykjanes.is/en/moya/gallery/index/index/myndir-fra-reykjanesi/natturan/blue-lagoon-nature-3-1" target="_blank" rel="noopener">Visit Reykjanes</a>':' · 运营方图片'}</p></div></article><a class="experience-back" href="#budget">← 返回旅行预算单</a></div>`;}
function selectExperiencePhoto(index){const gallery=$('.experience-gallery');if(!gallery)return;const item=experiences.find(x=>x.id===gallery.dataset.experience);if(!item)return;const next=(index%item.photos.length+item.photos.length)%item.photos.length,p=item.photos[next];gallery.dataset.photoIndex=String(next);$('#experience-photo').src=p.src;$('#experience-photo').alt=p.label;$('#gallery-caption').textContent=p.label;$('.gallery-count').textContent=`${next+1} / ${item.photos.length}`;$$('[data-gallery-photo]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===next)));}
document.addEventListener('click',event=>{const thumb=event.target.closest('[data-gallery-photo]'),arrow=event.target.closest('[data-gallery-step]');if(thumb)selectExperiencePhoto(Number(thumb.dataset.galleryPhoto));if(arrow)selectExperiencePhoto(Number($('.experience-gallery').dataset.photoIndex)+Number(arrow.dataset.galleryStep));});
document.addEventListener('keydown',event=>{if(event.target.closest?.('.experience-gallery')&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();selectExperiencePhoto(Number($('.experience-gallery').dataset.photoIndex)+(event.key==='ArrowRight'?1:-1));}});

function stayForDay(day){return lodgings.find(s=>s.days.includes(day.num));}
function roomBudgetTotal(s,o,guests){
 if(o.pricePending)return 0;
 return Number.isFinite(o.total)?o.total:s.nights*budget.nightly*guests;
}
function stayBudget(s){return roomBudgetTotal(s,s.options[0],budget.people)/budget.people;}
function stayPrice(s,o=s.options[0]){if(o.pricePending&&!Number.isFinite(o.total))return '价格待核对';return Number.isFinite(o.total)?(o.pricePending?'约':'')+money(o.total,o.priceDigits||0):o===s.options[0]?money(s.nights*budget.nightly*budget.people):'价格待核实';}
function stayStatus(s,o=s.options[0]){if(o.priceNote)return o.priceNote;const party=o.bookedGuests?o.bookedGuests+'位成人订单':'整笔订单';if(o.originalTotal)return '订单应付 '+o.currency+' '+o.originalTotal+' · '+party+'总价 '+money(o.total);return Number.isFinite(o.total)?party+'总价 '+money(o.total):'指定日期报价待核实';}
function stayPhotoSrc(p,thumbnail=false){const src=thumbnail&&p.thumb?p.thumb:p.src;return /^https?:\/\//.test(src)?src:'../nordic-v2/'+src;}
function stayPhotoSet(p){return p.medium?`${stayPhotoSrc({...p,src:p.medium})} 480w, ${stayPhotoSrc({...p,src:p.mobile})} 640w, ${stayPhotoSrc(p)} ${p.width||960}w`:'';}
function stayStagePhoto(p){return `<img id="stay-photo" src="${stayPhotoSrc({...p,src:p.mobile||p.src})}" srcset="${stayPhotoSet(p)}" sizes="(max-width: 700px) 100vw, 960px" alt="${esc(p.label)}" width="${p.width||960}" height="${p.height||640}" decoding="async" fetchpriority="high">`;}

function dayThumbnail(d){return d.photos[0]?photoSrc(d.photos[0].src,160):'';}
function dayPhotos(d){return d.photos;}
function dailyStayPhotos(o){const photos=o.photos||[],selected=[],used=new Set(),groups=[['卧室',/卧室|睡眠|床/],['客厅',/客厅|客餐厅|起居/],['厨房',/厨房/],['卫生间',/浴室|卫生间|厕所/]];for(const [label,pattern] of groups){const candidates=photos.filter(p=>!used.has(p)&&pattern.test(p.category||p.caption||p.label||''));const photo=label==='卫生间'?candidates.find(p=>/厕所/.test(p.caption||p.label||''))||candidates[0]:candidates.find(p=>p.category===label)||candidates[0];if(photo){used.add(photo);selected.push({photo,label:photo.dailyLabel||label});}}for(const photo of photos){if(selected.length>=4)break;if(!used.has(photo)){used.add(photo);selected.push({photo,label:photo.dailyLabel||photo.category||photo.caption||'客房'});}}return selected;}
function stayAccessLine(o){
  const a=o.access;
  if(!a)return '';
  return `<span class="access-line" data-access="${esc(a.state)}"><span class="access-tag">${esc(a.tag)}</span><span>${esc(a.floor)}${a.tag===a.lift?'':' · '+esc(a.lift)}</span></span>`;
}
function stayAccessHTML(o){
  const a=o.access,v=o.nearby;
  if(!a&&!v)return '';
  const source=a?.source?` <a class="access-source" href="${esc(a.source)}" target="_blank" rel="noopener noreferrer">来源 ↗</a>`:'';
  return `<dl class="visit-list stay-visit">
    ${a?`<dt>行李</dt><dd>${stayAccessLine(o)}<span class="access-note">${esc(a.note)}${source}</span></dd>`:''}
    ${v?`<dt>附近</dt><dd>${visitLink(v.text,v.query)}</dd>`:''}
  </dl>`;
}
function dailyStayHTML(d){const s=stayForDay(d);if(!s)return '';const o=s.options[0],photos=dailyStayPhotos(o);return `<section class="day-lodging"><div class="day-stay-top"><small>${esc(s.dates)} · ${s.nights}晚</small><span class="stay-card-price">${stayPrice(s)}<small>/${s.nights}晚</small></span></div>${o.checkInTime||o.checkOutTime?`<p class="day-stay-times">入住：${esc(o.checkInTime||'待确认')} · 退房：${esc(o.checkOutTime||'待确认')}</p>`:''}<h2><a class="day-stay-title" href="#stay/${s.id}">${esc(o.name)}</a></h2><p>${esc(o.features)}</p>${stayAccessLine(o)}${photos.length?`<div class="day-stay-photos" style="--stay-photo-count:${photos.length}">${photos.map(({photo,label})=>`<figure><img src="${stayPhotoSrc(photo,true)}" alt="${esc(photo.label)}" width="240" height="180" loading="lazy" decoding="async"><figcaption>${esc(label)}</figcaption></figure>`).join('')}</div>`:''}</section>`;}
const stayDateMarkers={'lofoten-paradise':'🔥',solsiden:'🔥','solsiden-suite':'⭐','jokulsarlon-hotel':'🔥',helsinki:'⭐','tromso-fjord':'🔥',senja:'⭐',fredvang:'⭐',reykjavik:'⭐',vik:'⭐',hof:'⭐',copenhagen:'⭐'};
function stayOptionRecord(stay,index){const option=stay.options[index];return {...stay,id:option.optionId||stay.id+'-backup-'+index,dates:option.dates||stay.dates,nights:option.nights||stay.nights,location:option.location||stay.location,parentStayId:stay.id,selectedOption:index,options:[option],backup:true};}
function alternativeStays(){return [...backupLodgings.filter(s=>!s.options[0]?.status?.includes('已取消')),...lodgings.flatMap(s=>s.options.flatMap((o,i)=>i&&!o.status?.includes('已取消')?[stayOptionRecord(s,i)]:[]))];}
function stayTabOccupancy(option){const layout=option.isStudio?'开放式1室':Number.isInteger(option.bedrooms)?option.bedrooms+'卧室':'房型待确认',capacity=Number.isFinite(option.maxGuests)?option.maxGuests+'人入住':'人数上限待确认';return option.roomCount?option.roomCount+' 间 · '+capacity:layout+'＋'+capacity;}
function stayOptionTabs(stay,index){const choices=stay.options.map((o,i)=>({o,i})).filter(({o})=>!o.status?.includes('已取消'));if(choices.length<2)return '';return `<nav class="stay-option-tabs${choices.length>2?' stay-option-tabs-many':''}" style="--stay-option-count:${choices.length}" aria-label="切换已预订房型">${choices.map(({o,i})=>`<a href="#stay/${i?stayOptionRecord(stay,i).id:stay.id}" class="stay-option-tab${i===index?' is-active':''}"${i===index?' aria-current="page"':''}><strong><span class="stay-option-hotel">${esc(o.hotelName||o.name)}</span><span class="stay-option-room">${esc(o.tabRoomType||o.roomType||o.tabLabel)}</span></strong><small class="stay-option-occupancy">${esc(stayTabOccupancy(o))}${i?'<span class="stay-option-backup">（备选）</span>':''}</small></a>`).join('')}</nav>`;}
function stayOptionRelation(stay){const choices=stay.options.filter(o=>!o.status?.includes('已取消'));if(choices.length<2)return '';const hotels=new Set(choices.map(o=>o.hotelKey||o.hotelName||o.name));if(hotels.size===1&&choices.every(o=>o.roomCount===1&&o.roomType===choices[0].roomType))return '<span class="stay-option-relation" data-hotel-relation="same">同一房型 · '+choices.length+' 间</span>';return `<span class="stay-option-relation" data-hotel-relation="${hotels.size===1?'same':'different'}">${hotels.size===1?'同一家酒店 · '+choices.length+'种房型':'不同酒店 · '+hotels.size+'家'}</span>`;}
function stayRecords(){return [...lodgings,...alternativeStays()];}
function alternativeStayBudgetHTML(){const items=alternativeStays();return items.length?`<details class="budget-excluded budget-stay-alternatives"><summary>有效备选住宿 · 不计入默认预算</summary>${stayBudgetRows(items)}</details>`:'';}
function stayRoomText(o){return [o.roomLayout||'房型待核实',o.capacityLabel||(o.maxGuests?'最多入住'+o.maxGuests+'人':'')].filter(Boolean).join(' · ');}
function stayBudgetRows(items=lodgings){const seenCountries=new Set();return items.map(s=>{const countryHeading=seenCountries.has(s.country)?'':`<h3 class="stay-country-heading">${esc(countryById(s.country).name)}</h3>`;seenCountries.add(s.country);const o=s.options[0],room=stayRoomText(o).replace('1张双人床＋2张单人床＋1张沙发床','4张床').replace('1张特大床＋1张沙发床','2张床').replace('1张双人床＋1张沙发床','2张床');return `${countryHeading}<a class="budget-row budget-project budget-stay" href="#stay/${s.id}"><div class="stay-budget-main"><strong>${esc(s.dates)}${stayDateMarkers[s.id]||''} ${esc(s.location)}｜${esc(o.name)}</strong></div><span class="stay-budget-price">${stayPrice(s,o)}<small>/${s.nights}晚</small></span><small class="stay-budget-description">${esc(o.budgetSummary||[o.features,o.userNote].filter(Boolean).join('；'))}${stayAccessLine(o)}</small><div class="stay-budget-meta"><small>${esc(room)}</small><small class="stay-budget-cancellation">${esc(o.cancellation||'取消政策以所选报价为准')}</small></div></a>`;}).join('');}
function stayFacilitiesHTML(o,heading='h2'){
 const f=o.householdFacilities,facilities=(o.hotelFacilities||[]).filter(item=>item.detail);
 const home=f?`<section class="stay-facilities"><${heading}>厨房、洗衣与充电</${heading}><dl>${[['kitchen','厨房'],['washer','洗衣机'],['dryer','烘干机'],['charging','电车充电']].map(([key,label])=>{const item=f[key]||{status:'未确认',detail:'公开资料未列明'};return `<div><dt>${label}</dt><dd><strong>${esc(item.status)}</strong>${item.detail?`<span>${esc(item.detail)}</span>`:''}</dd></div>`;}).join('')}</dl>${(f.notes||[]).map(t=>`<p class="stay-facility-note">${esc(t)}</p>`).join('')}<p class="stay-facility-source">${(f.sources||[]).map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)} ↗</a>`).join(' · ')}${f.checked?' · '+esc(f.checked.replace(/-/g,'.'))+'核对':''}</p></section>`:'';
 const hotel=facilities.length?`<section class="stay-facilities"><${heading}>酒店与公共设施</${heading}><dl>${facilities.map(x=>`<div><dt>${esc(x.name)}</dt><dd><span>${esc(x.detail)}</span></dd></div>`).join('')}</dl></section>`:'';
 return home+hotel;
}
function stayAddressHTML(o){
 if(!o.address)return '';
 return `<div class="stay-address"><div class="stay-address-main"><span class="stay-address-label">详细地址</span><address>${esc(o.address)}</address>${o.addressNote?`<p class="stay-address-note">${esc(o.addressNote)}</p>`:''}<span class="stay-copy-status" role="status" aria-live="polite"></span></div><button type="button" class="stay-address-copy" data-copy-stay-address="${esc(o.address)}" aria-label="复制住宿地址" title="复制地址"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg></button></div>`;
}
async function copyStayAddress(button){
 if(button.disabled)return;
 const text=button.dataset.copyStayAddress,status=button.closest('.stay-address').querySelector('.stay-copy-status');
 button.disabled=true;status.textContent='';
 try{
  if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);
  else{
   const field=document.createElement('textarea'),focused=document.activeElement;
   field.value=text;field.readOnly=true;field.style.cssText='position:fixed;left:0;top:0;opacity:0;font-size:16px';document.body.append(field);
   let copied=false;
   try{field.focus({preventScroll:true});field.select();field.setSelectionRange(0,text.length);copied=document.execCommand('copy');}
   finally{field.remove();focused?.focus({preventScroll:true});}
   if(!copied)throw Error('clipboard unavailable');
  }
  status.textContent='地址已复制';
 }catch{status.textContent='复制失败，请长按地址复制';}
 finally{button.disabled=false;}
}
document.addEventListener('click',event=>{const button=event.target.closest('[data-copy-stay-address]');if(button)copyStayAddress(button);});
function renderStay(requested){const s=lodgings.find(x=>x.id===requested.parentStayId)||requested,index=requested.selectedOption||0,o=s.options[index],c=countryById(s.country),dates=o.dates||s.dates,nights=o.nights||s.nights,location=o.location||s.location;view.option=index;const photos=o.photos||[],tabs=stayOptionTabs(s,index);$('#main').innerHTML=`<div class="page-wrap stay-page" style="--theme:${c.color}"><div class="stay-page-heading"><nav class="breadcrumb"><a href="#budget">预算单</a><span>/ 住宿详情</span></nav>${stayOptionRelation(s)}</div><article class="experience-card stay-detail${tabs?' has-stay-options':''}"><div class="stay-panel">${tabs}${photos.length?`<div class="stay-gallery" data-stay="${s.id}" data-option="${index}" data-photo-index="0"><div class="experience-stage">${stayStagePhoto(photos[0])}${photos.length>1?'<button class="gallery-arrow gallery-prev" data-stay-step="-1" aria-label="上一张住宿图片"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m14 6-6 6 6 6"/></svg></button><button class="gallery-arrow gallery-next" data-stay-step="1" aria-label="下一张住宿图片"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m10 6 6 6-6 6"/></svg></button>':''}<button class="stay-browse-all" data-stay-browse="${s.id}">全部浏览 · ${photos.length}张</button><span class="gallery-count">1 / ${photos.length}</span></div><div class="gallery-caption" id="stay-caption">${esc(photos[0].caption||photos[0].label)}</div>${photos.length>1?`<div class="experience-thumbnails" aria-label="选择住宿图片">${photos.map((p,i)=>`<button data-stay-photo="${i}" aria-label="查看住宿图片${i+1}：${esc(p.caption||p.label)}" aria-pressed="${i===0}"><img src="${stayPhotoSrc(p,true)}" alt="" loading="lazy" decoding="async"></button>`).join('')}</div>`:''}</div>`:'<div class="stay-photo-empty">房源照片待补充</div>'}<div class="experience-content"><p class="experience-location">${esc(dates)} · ${esc(location)} · ${nights}晚</p><h1>${esc(o.name)}</h1><div class="experience-facts"><div><small>住宿总价</small><strong>${stayPrice(s,o)}<small>/${nights}晚</small></strong></div><div><small>入住／退房</small><strong>${esc(dates)}</strong></div></div>${stayAddressHTML(o)}<p class="stay-feature">${esc(o.features)}</p>${o.description?`<p class="experience-intro">${esc(o.description)}</p>`:''}${stayAccessHTML(o)}${stayFacilitiesHTML(o)}${o.userNote?`<section class="stay-personal-notes"><h2>我的备注</h2><p>${esc(o.userNote)}</p></section>`:''}<section><h2>房型与取消</h2>${o.bookedGuests?`<p>订单人数：${o.bookedGuests}位成人${o.occupancyNote?`；${esc(o.occupancyNote)}`:""}</p>`:""}<p>${esc(stayRoomText(o))}</p><p>${esc(o.cancellation||'取消政策以所选报价为准')}</p></section><section><h2>价格</h2><p>${esc(stayStatus(s,o))}</p></section>${o.notes?.length?`<section><h2>入住与路线</h2><ul>${o.notes.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></section>`:''}<div class="experience-links">${s.days.map(n=>`<a href="#day/${n}">查看 D${n} 行程 ↗</a>`).join('')}${o.url?`<a href="${esc(o.url)}" target="_blank" rel="noopener">查看公开房源 ↗</a>`:''}</div>${photos.length?`<p class="experience-credit">图片 · 房源页${o.imageCredit?`，补充浴室图来自 <a href="${esc(o.imageSource)}" target="_blank" rel="noopener">${esc(o.imageCredit)}</a>`:''}</p>`:''}</div></div></article><a class="experience-back" href="#budget">← 返回旅行预算单</a></div>`;}
function selectStayPhoto(index){const gallery=$('.stay-gallery');if(!gallery)return;const s=stayRecords().find(x=>x.id===gallery.dataset.stay),o=s?.options[Number(gallery.dataset.option)];if(!o?.photos.length)return;const next=(index%o.photos.length+o.photos.length)%o.photos.length,p=o.photos[next];gallery.dataset.photoIndex=String(next);const img=$('#stay-photo');img.srcset=stayPhotoSet(p);img.src=stayPhotoSrc({...p,src:p.mobile||p.src});$('#stay-photo').alt=p.label;$('#stay-caption').textContent=p.caption||p.label;gallery.querySelector('.gallery-count').textContent=`${next+1} / ${o.photos.length}`;$$('[data-stay-photo]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===next)));}
document.addEventListener('click',event=>{const photo=event.target.closest('[data-stay-photo]'),step=event.target.closest('[data-stay-step]');if(photo)selectStayPhoto(Number(photo.dataset.stayPhoto));if(step)selectStayPhoto(Number($('.stay-gallery').dataset.photoIndex)+Number(step.dataset.stayStep));});
document.addEventListener('keydown',event=>{if(event.target.closest?.('.stay-gallery')&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();selectStayPhoto(Number($('.stay-gallery').dataset.photoIndex)+(event.key==='ArrowRight'?1:-1));}});

function closeStayLightbox(){const box=document.getElementById('stay-lightbox');if(!box)return;const focus=box.returnFocus;box.close();box.remove();focus?.focus({preventScroll:true});}
function openPhotoLightbox(photos,index,returnFocus,onSelect){
 closeStayLightbox();
 const box=document.createElement('dialog');box.id='stay-lightbox';box.className='stay-lightbox';box.returnFocus=returnFocus;box.setAttribute('aria-label',onSelect?'全屏查看商品照片':'全屏查看住宿照片');
 box.innerHTML=`<header class="stay-lightbox-header"><span class="stay-lightbox-count" aria-live="polite"></span><button class="stay-lightbox-close" aria-label="关闭全屏照片"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header><div class="stay-lightbox-stage"><img alt="" draggable="false" decoding="async"><button class="stay-lightbox-arrow prev" aria-label="上一张"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg></button><button class="stay-lightbox-arrow next" aria-label="下一张"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg></button></div><p class="stay-lightbox-caption" aria-live="polite"></p>`;
 const img=box.querySelector('img');let current=index,start=null;
 const fullSrc=p=>onSelect?p.image:stayPhotoSrc(p);
 const show=i=>{
   current=(i+photos.length)%photos.length;
   const p=photos[current];
   img.src=fullSrc(p);
   img.alt=onSelect?`${p.name} · ${p.product}`:p.caption||p.label||'';
   box.querySelector('.stay-lightbox-count').textContent=`${current+1} / ${photos.length}`;
   const caption=box.querySelector('.stay-lightbox-caption');
   if(onSelect)caption.innerHTML=`<strong>${esc(p.name)}</strong> <span>Google ★ ${p.rating.toFixed(1)}</span><small>${esc(p.product)}</small>`;
   else caption.textContent=img.alt;
   (onSelect||selectStayPhoto)(current);
   if(photos.length>1)for(const n of [-1,1]){
     const preload=new Image();
     preload.src=fullSrc(photos[(current+n+photos.length)%photos.length]);
   }
 };
 box.querySelector('.prev').onclick=()=>show(current-1);box.querySelector('.next').onclick=()=>show(current+1);box.querySelector('.stay-lightbox-close').onclick=closeStayLightbox;
 box.addEventListener('cancel',e=>{e.preventDefault();closeStayLightbox();});
 box.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopPropagation();show(current+(e.key==='ArrowRight'?1:-1));}});
 const stage=box.querySelector('.stay-lightbox-stage');
 stage.addEventListener('touchstart',e=>{start=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;},{passive:true});
 stage.addEventListener('touchend',e=>{if(!start)return;const t=e.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;start=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.3)show(current+(dx<0?1:-1));},{passive:true});
 stage.addEventListener('touchcancel',()=>start=null);
 if(photos.length<2)box.querySelectorAll('.stay-lightbox-arrow').forEach(b=>b.hidden=true);
 document.body.append(box);show(index);box.showModal();
}
let stayPhotosFocus=null;
function closeStayPhotos(){closeStayLightbox();const dialog=document.getElementById('stay-all-photos');if(!dialog)return;dialog.close();dialog.remove();document.body.classList.remove('stay-photos-open');stayPhotosFocus?.focus({preventScroll:true});stayPhotosFocus=null;}
function stayPhotoTile(p,i){
  const label=esc(p.caption||p.label);
  return `<button type="button" class="stay-photo-tile" data-stay-full-photo="${i}" aria-label="查看第${i+1}张：${label}"><img src="${stayPhotoSrc({...p,src:p.medium||p.src})}" srcset="${stayPhotoSet(p)}" sizes="(max-width:700px) 48vw, 440px" width="${p.width||960}" height="${p.height||640}" alt="${label}" loading="${i<2?'eager':'lazy'}" decoding="async"><span>${label}</span></button>`;
}
function shopPhotoTile(p,i){
  return `<article class="shop-tile">
    <button type="button" data-stay-full-photo="${i}" aria-label="查看第${i+1}张，${esc(p.name)} · ${esc(p.product)}">
      <img src="${esc(p.image)}" width="${p.width}" height="${p.height}" alt="${esc(p.product)}" decoding="async">
      <strong>${esc(p.name)}</strong><span>${esc(p.product)}</span>
    </button>
    <a href="${esc(shopLink(p))}" target="_blank" rel="noopener noreferrer" aria-label="在 Google Maps 中查看${esc(p.name)}，评分 ${p.rating.toFixed(1)}">Google <span aria-hidden="true">★</span> ${p.rating.toFixed(1)} ↗</a>
  </article>`;
}
function openPhotoGrid(title,photos,{onSelect,trigger}={}){
  if(!photos?.length)return;
  closeStayPhotos();
  stayPhotosFocus=trigger||document.activeElement;
  const shopping=!!onSelect,columns=[[],[]],heights=[0,0];
  const tileHTML=shopping?shopPhotoTile:stayPhotoTile;
  photos.forEach((p,i)=>{
    const col=heights[0]<=heights[1]?0:1;
    columns[col].push(tileHTML(p,i));
    heights[col]+=(p.height||640)/(p.width||960)+(shopping ? .49 : .18);
  });
  const dialog=document.createElement('dialog');
  dialog.id='stay-all-photos';
  dialog.className='stay-all-photos'+(shopping?' shop-photos':'');
  dialog.setAttribute('aria-label',title+' · 全部照片');
  dialog.innerHTML=`<header class="stay-photos-header"><div><h2>${esc(title)}</h2><span>全部照片 · ${photos.length}张</span></div><button type="button" class="stay-photos-close" aria-label="关闭全部照片"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
    <div class="stay-photo-masonry">${columns.map(column=>`<div class="stay-photo-column">${column.join('')}</div>`).join('')}</div>`;
  document.body.append(dialog);
  document.body.classList.add('stay-photos-open');
  dialog.addEventListener('cancel',event=>{event.preventDefault();closeStayPhotos();});
  dialog.addEventListener('click',event=>{
    if(event.target.closest('.stay-photos-close')||event.target===dialog)return closeStayPhotos();
    const tile=event.target.closest('[data-stay-full-photo]');
    if(tile)openPhotoLightbox(photos,Number(tile.dataset.stayFullPhoto),tile,onSelect);
  });
  dialog.showModal();
}
function openStayPhotos(id){
  const stay=stayRecords().find(s=>s.id===id);
  if(!stay)return;
  const option=stay.options[Number($('.stay-gallery')?.dataset.option)||0];
  openPhotoGrid(option.name,option.photos);
}
document.addEventListener('click',event=>{const button=event.target.closest('[data-stay-browse]');if(button)openStayPhotos(button.dataset.stayBrowse);});


const norwayRental={id:'norway',title:'挪威租车 · 沃尔沃 EX30',model:'沃尔沃 EX30 或同组车型',category:'紧凑型 SUV · IGBE',supplier:'Keddy by Europcar（由 Europcar 提供服务）',features:['自动挡','5座','4门','四驱','纯电动'],total:5488,pickup:'2027.2.7 10:00',dropoff:'2027.2.14 10:00',duration:'7天',station:'特罗姆瑟机场店（TOS）· 机场外',address:'SJOLUNDVEIEN 1, 9016, TROMSO, NORWAY',phone:'+47 2222 2209',hours:'10:00–18:00（以门店安排为准）',photo:'../nordic-v2/assets/cars/volvo-ex30.png'};
function carBudgetRows(){return budget.car.slice(0,2).map((row,i)=>{const car=rentalCars[i];return `<a class="budget-row budget-project budget-car" href="#car/${car.id}"><div><strong>${esc(row[0])}</strong></div><span>${money(row[2])}<small>车辆总价</small></span><small class="car-budget-dates">${esc(row[1])}</small><small class="car-budget-description">${esc(car.model)} · ${car.features.includes('纯电动')?'四驱纯电 SUV':'自动挡四驱 SUV'}</small></a>`;}).join('')+`<div class="budget-row"><div><strong>油费</strong><small>挪威与冰岛全程暂估</small></div><span>${money(Object.values(budget.fuelByCountry).reduce((sum,total)=>sum+total,0))}<small>合计</small></span></div>`;}
function renderNorwayCar(car){const c=countryById('norway');$('#main').innerHTML=`<div class="page-wrap experience-page car-page" style="--theme:${c.color}"><nav class="breadcrumb"><a href="#budget">预算单</a><span>/ 租车详情</span></nav><article class="experience-card"><div class="car-gallery"><div class="experience-stage car-stage"><img src="${esc(car.photo)}" alt="沃尔沃 EX30 车型参考图" width="450" height="300" fetchpriority="high"></div><div class="gallery-caption">沃尔沃 EX30 · 车型参考</div></div><div class="experience-content"><p class="experience-location">挪威 · 特罗姆瑟 · ${esc(car.duration)}</p><h1>${esc(car.title)}</h1><p class="stay-feature">${car.features.map(esc).join(' · ')}</p><p class="experience-intro">${esc(car.supplier)} · 特罗姆瑟、塞尼亚、罗弗敦</p><div class="experience-facts"><div><small>租车总价 · 2 人</small><strong>${money(car.total)}</strong></div><div><small>人均费用</small><strong>${money(car.total/budget.people)}</strong></div><div><small>取车时间</small><strong>${esc(car.pickup)}</strong></div><div><small>订单还车时间</small><strong>${esc(car.dropoff)}</strong></div></div><section><h2>车辆与配置</h2><ul><li>${esc(car.model)} · ${esc(car.category)}</li><li>品牌、颜色和配置以交车为准。</li></ul></section><section><h2>取还车安排</h2><p>${esc(car.station)}</p><p>${esc(car.address)}</p><p>电话 ${esc(car.phone)}<br>营业时间 ${esc(car.hours)}</p><ul><li>落地后致电门店，确认机场外取车点和接驳。</li><li>原店还车，具体停车位置待确认。</li></ul></section><section class="car-schedule-note"><h2>清晨还车待确认</h2><p>2 月 14 日 07:50 起飞，早于订单还车时间 10:00。提前联系门店，确认营业前还车、投钥匙和返回航站楼的流程。</p></section><section><h2>费用与保险</h2><p>已全额支付，到店应付 NOK 0。</p><ul><li>含租金、税费和无限里程。</li><li>碰撞险和盗窃险起赔额均为 NOK 17,500。第三者责任险以门店合同为准。</li><li>租租车超级补充全险由国内保险公司承保，涵盖玻璃、轮胎、底盘、道路救援费及碰撞和盗窃起赔额。</li><li>超级全车驾乘险含人员意外和财物损失，保障及除外责任以条款为准。</li><li>补充险需先垫付，还车后联系租租车理赔。</li></ul></section><section><h2>取车前准备</h2><ul><li>带驾照原件、认可的翻译或认证文件、护照、主驾信用卡和提车凭证。</li><li>检查冬胎和车况，拍照留存。</li><li>向门店确认充电方法和还车电量，按冬季路况规划充电。</li></ul></section><p class="experience-credit">租租车确认邮件、订单与提车凭证 · 挪威当地时间</p></div></article><a class="experience-back" href="#budget">← 返回旅行预算单</a></div>`;}

const icelandRental={id:'iceland',title:'冰岛租车 · 丰田 RAV4',model:'丰田 RAV4 或同组车型',features:['自动挡','5座','四驱'],total:94789*.055,originalTotal:94789,pickup:'2027.2.14 15:00',dropoff:'2027.2.19 15:00',duration:'5天',photo:'../nordic-v2/assets/cars/toyota-rav4-transparent.png'};
const rentalCars=[norwayRental,icelandRental];
function renderCar(car){if(car.id==='iceland')renderIcelandCar(car);else renderNorwayCar(car);}
function renderIcelandCar(car){const c=countryById('iceland');$('#main').innerHTML=`<div class="page-wrap experience-page car-page" style="--theme:${c.color}"><nav class="breadcrumb"><a href="#budget">预算单</a><span>/ 租车详情</span></nav><article class="experience-card"><div class="car-gallery"><div class="experience-stage car-stage"><img src="${esc(car.photo)}" alt="丰田 RAV4 车型参考图" width="600" height="400" fetchpriority="high"></div><div class="gallery-caption">丰田 RAV4 · 车型参考</div></div><div class="experience-content"><p class="experience-location">冰岛 · 凯夫拉维克机场 KEF · ${esc(car.duration)}</p><h1>${esc(car.title)}</h1><p class="stay-feature">${car.features.map(esc).join(' · ')} · 零起赔额 · 钥匙箱取还车</p><p class="experience-intro">通过 Zero Car 预订，Blue Car Rental 提供车辆。</p><div class="experience-facts"><div><small>订单总价 · 已支付</small><strong>94,789 ISK</strong></div><div><small>2人合计 · 参考折算</small><strong>约${money(car.total)}</strong></div><div><small>订单取车时间</small><strong>${esc(car.pickup)}</strong></div><div><small>订单还车时间</small><strong>${esc(car.dropoff)}</strong></div></div><section><h2>车辆与配置</h2><ul><li>RAV4 或同组 SUV，如 Kia Sportage、Hyundai Tucson、Jeep Compass。</li><li>座椅加热、蓝牙、USB/AUX 和 12V 接口以交车为准。</li><li>后备厢约长 90 × 高 70 × 宽 100 厘米，后排可分折。</li></ul></section><section><h2>取还车安排</h2><p>订单号 <strong>O0K52Z</strong>（取车码另发）</p><p>Blikavöllur 3 · Blue Car Rental / Zero Car 交付点</p><ul><li>从到达厅经出发厅出站，穿过 P1 停车区，步行约 3–4 分钟。</li><li>沿 Zero Car 和 Blue Express 标识进办公室，凭取车码开钥匙箱。</li><li>取车前 7 天开放线上登记。完成后，取车码最迟于取车前 30 分钟发至邮箱。</li><li>取车时确认油品。汽油、柴油及混动车满油取还，预购燃油除外。</li></ul></section><section class="car-schedule-note"><h2>清晨还车待确认</h2><p>2 月 19 日 07:30 起飞，计划 06:00 提前还车。订单时间仍为 15:00，需向车行确认清晨还车流程、钥匙箱位置和航站楼接驳。</p></section><section><h2>价格明细</h2><ul><li>车费 102,216 ISK</li><li>道路税 8,850 ISK</li><li>折扣 −16,277 ISK</li><li>额外项目、保险和取还车费各 0 ISK</li></ul><p>按 100 ISK ≈ ¥5.5 折算，每人约 ${money(car.total/budget.people)}，以支付账单为准。</p></section><section><h2>保险与服务</h2><ul><li>含零起赔额保险（Zero Excess）和道路救援豁免，保障及除外责任以租赁和保险条款为准。</li><li>Blue Car Rental 提供全天候道路救援。</li><li>发现车损及时告知 Blue Car Rental。</li></ul></section><div class="experience-links"><a href="https://www.zerocar.is/icelandic-rental-cars/toyota-rav4" target="_blank" rel="noopener">Zero Car 车型详情 ↗</a><a href="https://www.zerocar.is/info/pickup-dropoff-process" target="_blank" rel="noopener">官方取还车指引 ↗</a></div><p class="experience-credit">Zero Car 确认单及官网 · 车型图已去背景 · 冰岛当地时间</p></div></article><a class="experience-back" href="#budget">← 返回旅行预算单</a></div>`;}

// Quotes are fetched separately so a monitoring outage never blocks the itinerary.
async function renderFlightMonitor(){
 const main=$('#main');
 main.innerHTML='<div class="page-wrap flight-monitor"><header class="monitor-heading"><div class="monitor-title"><a class="monitor-back" href="#budget" aria-label="返回预算单"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m14 5-7 7 7 7M7 12h14"/></svg></a><h1>机票价格监测</h1></div></header><p role="status">正在读取最近一次核实记录…</p></div>';
 try{
  const data=flightMonitorData||await fetch('../nordic-v2/flight-monitor.json?t='+Date.now(),{cache:'no-store'}).then(response=>{if(!response.ok)throw Error('monitor');return response.json();});
  if(view.type!=='flights')return;
  const fmt=d=>new Date(d).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
  const link=(url,label)=>/^https:\/\//.test(url||'')?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:esc(label);
  // Storage retains the verified booking total; all displayed prices use the same per-person basis.
  const people=Number.isFinite(data.passengers)&&data.passengers>0?data.passengers:2;
  const priceNote=text=>String(text??'').replace(/两人|2人|2位成人|每人|单人/g,'');
  const quote=q=>q&&q.availabilityVerified!==false&&Number.isFinite(q.baseCny)?{...q,cny:q.baseCny/people,provider:'携程国内站',fare:q.fare||'经济舱 · 含税起价',seats:q.seats??null}:null;
  const flights=data.flights.map(f=>({...f,budgetCny:f.budgetCny/people,latest:quote(f.ctrip),history:(f.ctripHistory||[]).map(quote).filter(Boolean),ctrip:f.ctrip?{...f.ctrip,baseCny:f.ctrip.baseCny/people}:null,google:{...f.google,baseCny:f.google.baseCny==null?null:f.google.baseCny/people,typicalRange:f.google.typicalRange?.map(n=>n/people)}})), total=flights.reduce((s,f)=>s+(f.latest?.cny||0),0),baseline=flights.reduce((s,f)=>s+f.budgetCny,0),complete=flights.every(f=>Number.isFinite(f.latest?.cny));
  const delta=n=>`${n>0?'+':n<0?'−':''}${money(Math.abs(n))}`;
  const chart=f=>{
   const history=f.history.filter(q=>Number.isFinite(q.cny)).slice(-30);
   if(history.length<2)return '';
   const values=history.map(q=>q.cny),lo=Math.min(f.budgetCny,...values)*.97,hi=Math.max(f.budgetCny,...values)*1.03;
   const y=v=>110-(v-lo)/(hi-lo||1)*90,x=i=>20+i/(history.length-1)*460;
   return `<svg class="monitor-chart" viewBox="0 0 500 140" role="img" aria-label="${esc(f.title)}最近${history.length}次携程报价，最低${money(Math.min(...values))}，最高${money(Math.max(...values))}"><line x1="20" x2="480" y1="${y(f.budgetCny)}" y2="${y(f.budgetCny)}" stroke="#9ba6a0" stroke-dasharray="4 4"/><polyline points="${values.map((v,i)=>x(i)+','+y(v)).join(' ')}" fill="none" stroke="#386451" stroke-width="3"/>${values.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="#386451"><title>${esc(fmt(history[i].checkedAt))} ${money(v)}</title></circle>`).join('')}<text x="20" y="135">${esc(fmt(history[0].checkedAt))}</text><text x="480" y="135" text-anchor="end">${esc(fmt(history.at(-1).checkedAt))}</text></svg><small>虚线为预算，实线为携程报价。</small>`;
  };
  main.innerHTML=`<div class="page-wrap flight-monitor">
   <header class="monitor-heading"><div class="monitor-title"><a class="monitor-back" href="#budget" aria-label="返回预算单"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m14 5-7 7 7 7M7 12h14"/></svg></a><h1>机票价格监测</h1></div><span class="monitor-schedule">${data.schedule.active?'每天10:00检查':'每日检查待启用'}</span></header>
   <div class="monitor-summary"><div><small>${complete?'最近核实合计':'已核实项目合计'}</small><strong>${money(total)}</strong></div><div><small>原预算</small><div class="monitor-budget-value"><strong>${money(baseline)}</strong><span>${complete?`与预算 ${delta(total-baseline)}`:'部分航段待核实'}</span></div></div></div>
   ${flights.map(f=>{
    const q=f.latest,g=f.google,history=f.history.filter(h=>Number.isFinite(h.cny)),diff=q?q.cny-f.budgetCny:null,low=history.length?Math.min(...history.map(h=>h.cny)):null;
    return `<article class="monitor-card">
     <header><p class="monitor-eyebrow">${esc(f.date)} · ${esc(f.flight)}</p><h2>${ctripFlightLink(f,people)}</h2><div class="monitor-quote"><strong>${q?money(q.cny):'待核实'}</strong></div><p class="monitor-time">${esc(f.time)}</p></header>
     <div class="monitor-metrics"><div><small>对比预算 ${money(f.budgetCny)}</small><b>${q?`${delta(diff)} · ${diff>0?'+':diff<0?'−':''}${Math.abs(diff/f.budgetCny*100)<.1?'<0.1':Math.abs(diff/f.budgetCny*100).toFixed(1)}%`:'待核实'}</b></div><div><small>票档余票</small><b>${q?.seats!=null?esc(q.seats)+'席':'未公开'}</b></div><div><small>监测期最低</small><b>${low!=null?money(low):'待积累'}</b></div></div>
     <div class="monitor-comparison">
      <div class="monitor-ctrip"><div class="monitor-row"><b>携程国内站</b><span>${f.ctrip?`含税起价 <strong>${money(f.ctrip.baseCny)}</strong>`:'待核实'}</span>${f.ctrip?link(f.ctrip.url,'查看'):''}</div><small>${f.ctrip?`${f.ctrip.baggageVerified?'含23kg托运已核实':'托运待核实'}${f.ctrip.availabilityVerified===false?' · 票量需复核':''} · ${esc(fmt(f.ctrip.checkedAt))}`:esc(priceNote(f.ctripStatus))}</small></div>
      <div class="monitor-google"><div class="monitor-row"><b>Google Flights</b><span>${g.status==='no_matching_itinerary'?'未返回同款':g.judgment?(g.judgmentScope==='route'?({低:'航线低价',正常:'航线正常',高:'航线高价'}[g.judgment]):'价格'+esc(g.judgment)):g.baseCny?'未提供价格判断':'待核实'}</span>${link(g.url,'查看')}</div><small>${g.baseCny?`基础票价 ${money(g.baseCny)} · `:''}${g.typicalRange?`通常 ${money(g.typicalRange[0])}–${money(g.typicalRange[1])} · `:''}${esc(priceNote(g.note))} · ${esc(fmt(g.checkedAt))}</small></div>
     </div>
     ${f.lastError?`<p class="monitor-error">检查未完成：${esc(f.lastError)}。保留最近记录。</p>`:''}${chart(f)}
     <details class="monitor-history"><summary>报价记录 · ${f.history.length}次${q?' · '+esc(fmt(q.checkedAt)):''}</summary><div class="monitor-table-wrap"><table><thead><tr><th>核实时间</th><th>来源</th><th>携程报价</th><th>票档余票</th></tr></thead><tbody>${[...f.history].reverse().map(h=>`<tr><td>${esc(fmt(h.checkedAt))}</td><td class="monitor-fare-source">${link(h.url,h.provider)}</td><td>${money(h.cny)}</td><td>${h.seats==null?'未公开':esc(h.seats)+'席'}</td></tr>`).join('')}</tbody></table></div></details>
    </article>`;
   }).join('')}
   <footer class="monitor-footer"><p>票价和余票以支付页为准。Google 公布的基础票价区间不适用于含托运票档，不预测最低价。</p><p>参考汇率 ${esc(data.fx.date)} · ${link(data.fx.url,data.fx.source)}。每日查价需开机并运行 Codex。查价失败时保留上次记录并标注。</p></footer>
  </div>`;
 }catch(error){if(view.type==='flights')main.innerHTML='<div class="page-wrap flight-monitor"><header class="monitor-heading"><div class="monitor-title"><a class="monitor-back" href="#budget" aria-label="返回预算单"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m14 5-7 7 7 7M7 12h14"/></svg></a><h1>机票价格监测</h1></div></header><p role="alert">监测记录暂时无法读取，请稍后刷新。</p></div>';}
}

// Use a real app anchor on phones so the browser keeps the trusted user gesture.
// Never redirect on a timer: the OS app-opening prompt can remain visible for seconds.
function isCtripMobileDevice(){return /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);}
document.addEventListener('click',event=>{
 const anchor=event.target.closest('a[data-ctrip-search]');
 if(!anchor||event.defaultPrevented||event.button>0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 anchor.href=isCtripMobileDevice()?anchor.dataset.appHref:anchor.dataset.webHref;
});

// Curated recommendations are kept separate from the actual daily itinerary.
let attractionData=null,attractionRequest=null,attractionListReturn=null;
const attractionCountryIntro={
 finland:'中央车站 → Oodi → 参议院广场 → Esplanadi',
 norway:'特罗姆瑟 → 塞尼亚 → Ballstad（连住两晚）→ Hamnøy／Reine往返 → Henningsvær → 特罗姆瑟。',
 iceland:'雷克雅未克 → 黄金圈 → 维克 → 冰河湖 → 霍芬 → 凯夫拉维克',
 denmark:'新港 → 王宫 → FRAMA · 次日逛设计博物馆、家居店与黑钻图书馆'
};
const countryIntroductions={
 finland:{hero:'helsinki-cathedral',tagline:'赫尔辛基的建筑与设计',lead:'从中央车站步行到港口，沿途看三种建筑。',sections:[
  ["参议院广场", "白色大教堂和广场周围的建筑保留着新古典主义风格。"],
  ["中央车站与 Oodi", "中央车站于 1919 年启用。附近的 Oodi 用弧形木立面围合开放的阅读和创作空间。"],
  ["芬兰设计", "沿 Esplanadi 看橱窗，去 Marimekko 看印花、服饰与家居。"]
 ],sources:['https://oodihelsinki.fi/en/what-is-oodi/architecture/','https://paarautatieasema.fi/en/info/history','https://media.visitfinland.com/en/media-press-releases/finnish-sauna-culture-new-experiences-finland/']},
 norway:{hero:'ersfjordbotn',tagline:'北挪威的峡湾与渔村',lead:'从特罗姆瑟经塞尼亚到罗弗敦，沿海湾一路南下。',sections:[
  ["特罗姆瑟", "极地博物馆记录捕猎与探险史。萨米周有手工艺集市和驯鹿竞速。"],
  ["塞尼亚", "海岸平地少，码头和村落挤在山脚。沿海公路、隧道和轮渡把它们连起来。"],
  ["罗弗敦", "冬季鳕鱼捕捞和鱼干贸易留下了渔屋、晾鱼架与码头。"]
 ],sources:['https://www.visitnorway.com/places-to-go/northern-norway/the-lofoten-islands/','https://www.visittromso.no/learn-about-history-tromso','https://www.visitnorway.no/om-norge/historie-og-tradisjoner/']},
 iceland:{hero:'jokulsarlon',tagline:'南岸的火山、冰川与黑沙滩',lead:'从黄金圈向东到霍芬，再沿南岸西返。',sections:[
  ["辛格维利尔", "约公元 930 年，冰岛议会 Alþingi 在这片裂谷间成立。"],
  ["火山海岸", "维克附近可看黑色火山沙、玄武岩柱和离岸海蚀柱。"],
  ["冰川入海", "冰川碎冰经冰河湖入海，又被浪推回钻石沙滩。"]
 ],sources:['https://www.south.is/en/destinations/travel-routes/the-golden-circle','https://www.south.is/en/destinations/travel-routes/the-south-coast','https://whc.unesco.org/fr/listesindicatives/5589']},
 denmark:{hero:'nyhavn',tagline:'哥本哈根的港口与设计',lead:'从新港的彩色老屋走到黑钻图书馆的玻璃中庭。',sections:[
  ["新港", "昔日的商业港口保留了彩色联排屋、木船与水岸街道。"],
  ["宫殿区", "阿美琳堡宫的四座宫殿环绕八角广场，附近是腓特列教堂的穹顶。"],
  ["建筑与家居", "设计博物馆由旧医院改建，FRAMA 开在老药房里。黑钻图书馆连接旧馆和海港。"]
 ],sources:['https://www.visitdenmark.com/denmark/things-do/design-art-architecture','https://denmark.dk/people-and-culture/biking/','https://www.kongehuset.dk/en/palaces-and-the-royal-yacht/amalienborg/']}
};
function countryIntroPhoto(c,data){const info=countryIntroductions[c.id];return data.items.find(a=>a.id===info.hero)?.photos[0];}
function countryIntroCardHTML(c,data){const info=countryIntroductions[c.id],photo=countryIntroPhoto(c,data);return `<a class="attractions-country-card" href="#country-intro/${c.id}" aria-label="查看${esc(c.name)}国家介绍">${photo?`<img src="${esc(photo.thumbnail||photo.thumb||photoSrc(photo.src,480))}" alt="" width="90" height="68" loading="lazy">`:''}<div><strong>${esc(c.name)} · 国家介绍</strong><p>${esc(info.tagline)}</p></div><span aria-hidden="true">↗</span></a>`;}
async function renderCountryIntro(c){
 const expectedHash=location.hash,info=countryIntroductions[c.id];document.title=c.name+' · 国家介绍 — 北欧旅行计划';
 $('#main').innerHTML='<div class="page-wrap"><p class="attraction-loading" role="status">加载中…</p></div>';
 try{const data=await loadAttractions();if(location.hash!==expectedHash)return;const photo=countryIntroPhoto(c,data);
 $('#main').innerHTML=`<div class="page-wrap country-intro-page" style="--theme:${c.color}"><nav class="attraction-breadcrumb"><a href="#attractions/${c.id}">← ${esc(c.name)} · 经典景点</a></nav><article class="country-intro-article">${photo?`<img class="country-intro-photo" src="${esc(photoSrc(photo.src,960))}" alt="${esc(photo.label)}" width="960" height="540" fetchpriority="high">`:''}<div class="country-intro-body"><header><p class="country-intro-en">${esc(c.en)}</p><h1>${esc(c.name)}</h1><p class="country-intro-lead">${esc(info.lead)}</p></header>${info.sections.map(([title,text])=>`<section><h2>${esc(title)}</h2><p>${esc(text)}</p></section>`).join('')}<nav class="country-intro-links"><a href="#attractions/${c.id}">经典景点 ↗</a><a href="#country/${c.id}">路线地图 ↗</a></nav></div></article></div>`;
 }catch(error){if(location.hash===expectedHash)$('#main').innerHTML=`<div class="page-wrap"><div class="attraction-error"><h1>国家介绍暂时无法加载</h1><a href="#attractions/${c.id}">返回经典景点</a></div></div>`;}
}
function attractionStage(a){
 if(a.country==='finland')return '赫尔辛基 · 抵达日下午与周边候选';
 if(a.country==='norway'){
  if(['ersfjordbotn','sommaroy','fjellheisen','arctic-cathedral','skansen','polar-museum','charlottenlund','pust'].includes(a.id))return '01 · 特罗姆瑟｜D2–D4';
  if(['hesten-segla','mefjordvaer','ersfjordstranda','tungeneset','bergsbotn'].includes(a.id))return '02 · 塞尼亚｜D5–D6';
  if(['henningsvaer','kabelvag','svolvaer'].includes(a.id))return '04 · 罗弗敦北部与返程｜D7–D8';
  return '03 · 罗弗敦南部与北返｜D7';
 }
 if(a.country==='iceland'){
  if(a.id==='hallgrimskirkja')return '01 · 雷市教堂 → 市中心酒店／酒吧｜D9';
  if(a.id==='reykjadalur')return '惠拉盖尔济 · INNI住宿备选周边';
  if(['thingvellir','geysir','gullfoss'].includes(a.id))return '02 · 黄金圈东行 → 南岸｜D10';
  if(['seljalandsfoss','gljufrabui','skogafoss','kvernufoss','solheimajokull','dyrholaey','vik-church'].includes(a.id))return '02 · 南岸瀑布 → 维克｜D10';
  if(['reynisfjara','fjadrargljufur','stjornarfoss'].includes(a.id))return '03 · 维克 → 霍芬｜D11';
  if(['hofskirkja','skaftafell-ice','fjallsarlon','jokulsarlon','diamond-beach'].includes(a.id))return '04 · 冰川区与冰河湖｜D12';
  if(a.id==='vestrahorn')return '05 · Stokksnes → 西返｜D13';
  return '06 · 额外支线｜需要替换现有行程';
 }
 if(['nyhavn','amalienborg','frederiks-church','frama'].includes(a.id))return '01 · 新港 → 皇宫区 → FRAMA｜D14';
 if(a.id==='louisiana')return '03 · 北郊支线｜需要替换半天';
 return '02 · 设计 → 市中心 → 河岸｜D15';
}
function attractionRating(a){return a.score>=9?'强烈推荐':a.score>=8?'值得去':'有余裕再去';}
function attractionScoreHTML(a){const tier=a.score>=9?'high':a.score>=8?'mid':'low';return `<span class="attraction-score attraction-score-${tier}" aria-label="推荐分 ${a.score.toFixed(1)} / 10，${attractionRating(a)}"><strong>${a.score.toFixed(1)}</strong><small>/ 10</small></span>`;}
function attractionBadge(a){return a.days.length?`<span class="attraction-included">D${a.days.join(' / D')}</span>`:'<span class="attraction-optional">未包含</span>';}
async function loadAttractions(){
 if(attractionData)return attractionData;
 if(!attractionRequest)attractionRequest=fetch('../nordic-v2/attractions.json?v=13').then(r=>{if(!r.ok)throw Error('attractions');return r.json();}).then(data=>attractionData=data).catch(error=>{attractionRequest=null;throw error;});
 return attractionRequest;
}
function shoppingAttraction(a){
  const id=({esplanadi:'p5',frama:'p-frama',illums:'p-illums'})[a.id];
  const point=id&&points.find(p=>p.id===id);
  if(!point?.shops)return a;
  const photos=point.shops.map(s=>({src:s.image,position:s.position,label:s.name+' · '+s.product,credit:{url:s.source,author:s.credit,license:'来源'}}));
  return {...a,photos,shopPoint:point};
}
async function renderAttractions(countryId,attractionId){
 const c=countryById(countryId),expectedHash=location.hash;
 if(!attractionData)$('#main').innerHTML='<div class="page-wrap"><p class="attraction-loading" role="status">正在整理景点…</p></div>';
 try{
  const raw=await loadAttractions();if(location.hash!==expectedHash)return;
  const data={...raw,items:raw.items.map(shoppingAttraction)};
  if(attractionId){const a=data.items.find(x=>x.id===attractionId);if(!a){renderAttractionMissing(c);return;}renderAttractionDetail(a,data);return;}
  const items=data.items.filter(x=>x.country===c.id);let previousStage='';document.title=c.name+' · 经典景点 — 北欧旅行计划';
  $('#main').innerHTML=`<div class="page-wrap attractions-page" style="--theme:${c.color}">
   <header class="attractions-heading"><h1>经典景点</h1><a class="attractions-route-link" href="#country/${c.id}">路线地图 ↗</a></header><p class="attractions-eyebrow attractions-count">${esc(c.name)} · ${items.length} 个景点</p>
   <p class="attractions-intro">${esc(attractionCountryIntro[c.id])}</p>
   ${countryIntroCardHTML(c,data)}
   <div class="attractions-sticky-bar"><nav class="attractions-countries" aria-label="选择国家景点">${countries.map(x=>`<a href="#attractions/${x.id}" ${x.id===c.id?'aria-current="page"':''}>${esc(x.name)}</a>`).join('')}</nav><span class="attractions-current-stage" title="${esc(attractionStage(items[0]))}">${esc(attractionStage(items[0]))}</span></div>
   <div class="attractions-list">${items.map((a,i)=>{const stage=attractionStage(a),heading=stage!==previousStage?`<h2 class="attraction-stage">${esc(stage)}</h2>`:'';previousStage=stage;return `${heading}<a class="attraction-row" href="#attraction/${a.id}"><div class="attraction-row-title"><h3><span class="attraction-title-number">${String(i+1).padStart(2,'0')}</span> ${esc(a.name)}</h3>${attractionScoreHTML(a)}</div><div class="attraction-row-bottom"><img class="attraction-thumbnail" src="${esc(a.photos[0]?.thumbnail||a.photos[0]?.thumb||photoSrc(a.photos[0]?.src||'',480))}" style="object-position:${esc(a.photos[0]?.position||'50% 50%')}" alt="" width="104" height="88" loading="${i<2?'eager':'lazy'}" decoding="async"><div class="attraction-row-content"><p>${esc(a.summary)}</p><div class="attraction-row-meta">${attractionBadge(a)}<span>${esc(a.duration)}</span></div></div></div></a>`;}).join('')}</div><details class="attraction-photo-credits"><summary>图片来源</summary>${items.flatMap(a=>a.photos.filter(p=>p.credit).map(p=>`<p><a href="${esc(p.credit.url)}" target="_blank" rel="noopener noreferrer">${esc(p.label)} · ${esc(p.credit.author)} · ${esc(p.credit.license)} ↗</a></p>`)).join('')}</details>
  </div>`;
  requestAnimationFrame(updateAttractionStickyStage);
  if(attractionListReturn?.hash===expectedHash){const saved=attractionListReturn;requestAnimationFrame(()=>{if(location.hash===expectedHash)window.scrollTo({top:saved.y,behavior:'instant'});});}
 }catch(error){if(location.hash===expectedHash)$('#main').innerHTML=`<div class="page-wrap"><div class="attraction-error"><h1>景点暂时无法加载</h1><p>请检查网络后重试。</p><a href="#country/${c.id}">返回路线</a><button type="button" data-retry-attractions>重试</button></div></div>`;}
}
function updateAttractionStickyStage(){
 const bar=$('.attractions-sticky-bar');if(!bar)return;
 const label=bar.querySelector('.attractions-current-stage'),stages=$$('.attractions-list>.attraction-stage');
 const edge=bar.getBoundingClientRect().bottom+12;let current=stages[0];
 for(const stage of stages){if(stage.getBoundingClientRect().top<=edge)current=stage;else break;}
 if(current&&label.textContent!==current.textContent){label.textContent=current.textContent;label.title=current.textContent;}
}
let attractionScrollFrame=0;
function scheduleAttractionStickyStage(){if(attractionScrollFrame||!$('.attractions-sticky-bar'))return;attractionScrollFrame=requestAnimationFrame(()=>{attractionScrollFrame=0;updateAttractionStickyStage();});}
window.addEventListener('scroll',scheduleAttractionStickyStage,{passive:true});
window.addEventListener('resize',scheduleAttractionStickyStage);
function renderAttractionMissing(c){$('#main').innerHTML=`<div class="page-wrap"><div class="attraction-error"><h1>未找到这个景点</h1><a href="#attractions/${c.id}">返回景点列表</a></div></div>`;}
function attractionGalleryHTML(a){
 if(!a.photos.length)return '';
 const multiple=a.photos.length>1;
 return `<div class="attraction-gallery" data-attraction="${esc(a.id)}" data-photo-index="0"><div class="attraction-gallery-stage"><div class="attraction-track" tabindex="0" role="region" aria-label="${esc(a.name)}图片，左右滑动查看">${a.photos.map((p,i)=>`<figure class="attraction-hero"><img src="${esc(photoSrc(p.src,960))}" alt="${esc(p.label)}" style="object-position:${esc(p.position||'50% 50%')}" width="960" height="540" loading="${i===0?'eager':'lazy'}" decoding="async" fetchpriority="${i===0?'high':'auto'}">${a.photoCaptions?`<figcaption>${esc(p.label)}</figcaption>`:''}</figure>`).join('')}</div>${multiple?`<button class="gallery-arrow gallery-prev" data-attraction-step="-1" aria-label="上一张图片"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg></button><button class="gallery-arrow gallery-next" data-attraction-step="1" aria-label="下一张图片"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg></button><span class="gallery-count" aria-live="polite">1 / ${a.photos.length}</span>`:''}</div>${multiple?`<div class="experience-thumbnails attraction-thumbnails" aria-label="选择图片">${a.photos.map((p,i)=>`<button data-attraction-photo="${i}" aria-label="查看图片${i+1}：${esc(p.label)}" aria-pressed="${i===0}"><img src="${esc(p.thumbnail||p.thumb||photoSrc(p.src,480))}" alt="" loading="lazy" decoding="async"></button>`).join('')}</div>`:''}</div>`;
}
function selectAttractionPhoto(index){
 const gallery=$('.attraction-gallery');if(!gallery)return;
 const track=gallery.querySelector('.attraction-track'),count=track.children.length,next=(index%count+count)%count;
 track.scrollTo({left:next*track.clientWidth,behavior:'instant'});
 gallery.dataset.photoIndex=String(next);const counter=gallery.querySelector('.gallery-count');if(counter)counter.textContent=`${next+1} / ${count}`;gallery.querySelectorAll('[data-attraction-photo]').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===next)));
}
document.addEventListener('click',event=>{const thumb=event.target.closest('[data-attraction-photo]'),arrow=event.target.closest('[data-attraction-step]');if(thumb)selectAttractionPhoto(Number(thumb.dataset.attractionPhoto));if(arrow)selectAttractionPhoto(Number(arrow.closest('.attraction-gallery').dataset.photoIndex)+Number(arrow.dataset.attractionStep));});
document.addEventListener('keydown',event=>{if(event.target.closest?.('.attraction-gallery')&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();selectAttractionPhoto(Number($('.attraction-gallery').dataset.photoIndex)+(event.key==='ArrowRight'?1:-1));}});
document.addEventListener('scroll',event=>{const track=event.target;if(!track.matches?.('.attraction-track'))return;const gallery=track.closest('.attraction-gallery'),index=Math.max(0,Math.min(track.children.length-1,Math.round(track.scrollLeft/track.clientWidth)));gallery.dataset.photoIndex=String(index);const counter=gallery.querySelector('.gallery-count');if(counter)counter.textContent=`${index+1} / ${track.children.length}`;gallery.querySelectorAll('[data-attraction-photo]').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));},true);
function renderAttractionDetail(a,data){
 const c=countryById(a.country),siblings=data.items.filter(x=>x.country===a.country),index=siblings.indexOf(a),prev=siblings[index-1],next=siblings[index+1];
 currentCountry=a.country;sideRender();document.title=a.name+' — 北欧经典景点';
 $('#main').innerHTML=`<div class="page-wrap attraction-detail-page" style="--theme:${c.color}">
  <nav class="attraction-breadcrumb"><a href="#attractions/${c.id}" aria-label="返回${esc(c.name)}景点列表">← ${esc(c.name)} · 经典景点</a></nav>
  <article class="attraction-detail">
   ${a.shopPoint?shopGalleryHTML(a.shopPoint):attractionGalleryHTML(a)}
   <div class="attraction-detail-body"><header class="attraction-detail-title"><h1>${esc(a.name)}</h1>${attractionScoreHTML(a)}</header>
    <div class="attraction-detail-meta">${attractionBadge(a)}<span>建议 ${esc(a.duration)}</span></div>
    <p class="attraction-lead">${esc(a.summary)}</p>
    ${a.openingHours?`<section class="attraction-opening${a.openingHours.status==='closed-during-trip'?' is-closed':''}" aria-label="开放时间"><h2>开放时间</h2>${a.openingHours.lines.map(line=>`<p>${esc(line)}</p>`).join('')}<p class="opening-note">${esc(a.openingHours.note)}</p><div class="opening-source"><span>当地时间 · 核实于 ${esc(a.openingHours.checkedAt)}</span><a href="${esc(a.openingHours.sourceUrl)}" target="_blank" rel="noopener noreferrer">查看官方开放安排 ↗</a></div></section>`:''}
    ${a.description?.length?`<div class="attraction-story">${a.description.map(paragraph=>`<p>${esc(paragraph)}</p>`).join('')}</div>`:''}
    <section class="attraction-plan"><h2>路线</h2><p>${esc(a.route)}</p><a class="attraction-map-link" href="${mapsURL(a.query)}" target="_blank" rel="noopener noreferrer">${esc(a.name)} · Google Maps ↗</a></section>
    ${a.days.length?`<div class="attraction-day-links"><span>行程</span>${a.days.map(n=>`<a href="#day/${n}">DAY ${String(n).padStart(2,'0')} ↗</a>`).join('')}</div>`:'<p class="attraction-not-scheduled">备选景点</p>'}
    ${a.shopPoint?pointImageCreditHTML(a.shopPoint):''}
   </div>
  </article>
  <nav class="attraction-neighbours" aria-label="按路线浏览景点">${prev?`<a href="#attraction/${prev.id}"><small>上一站</small><span>← ${esc(prev.name)}</span></a>`:'<span></span>'}${next?`<a href="#attraction/${next.id}"><small>下一站</small><span>${esc(next.name)} →</span></a>`:'<span></span>'}</nav>
 </div>`;
 if(a.shopPoint)bindShopGallery($('#main'),a.shopPoint);
}
document.addEventListener('click',e=>{const a=e.target.closest('a.attraction-row,a.attractions-country-card');if(a&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&(e.button===0||e.button===undefined))attractionListReturn={hash:location.hash,y:window.scrollY};if(e.target.closest('[data-retry-attractions]'))renderAttractions(currentCountry,view.type==='attraction'?view.id:null);});


// Dining recommendations share the route-ordered attraction layout and swipe gallery.
let diningData=null,diningRequest=null,diningListReturn=null;
function diningTopRank(a){const x=a.xiaohongshu;return x?.recommended&&x.rankingSource==='user-supplied-diandian-screenshot'&&Number.isInteger(x.rank)&&x.rank>=1&&x.rank<=6?x.rank:null;}
function diningPriceText(a){const p=a.averagePrice;if(!p)return '';const n=v=>v.toLocaleString('en-US',{minimumFractionDigits:Number.isInteger(v)?0:2,maximumFractionDigits:2});const range=p.min===1?'≤'+n(p.max):p.min===p.max?n(p.min):n(p.min)+'–'+n(p.max);return p.currency==='EUR'?'€'+range:range+' '+p.currency;}
function diningTags(a){const rank=diningTopRank(a);return `<span class="attraction-included">${esc(dayRanges(a.days))}</span><span>${esc(a.kind)}</span>${a.visitOnly?'<span class="dining-visit-only">仅参观</span>':''}${(a.viewTags||[]).map(t=>`<span class="dining-view-tag">${esc(t)}</span>`).join('')}${a.hours?.status==='closed-during-trip'?'<span class="dining-closed">二月停业</span>':a.hours?.needsConfirmation?'<span class="dining-seasonal">冬季营业待确认</span>':''}${rank?`<span class="dining-rednote">小红书推荐Top${rank}</span>`:a.xiaohongshu?.recommended&&a.xiaohongshu.evidence?.length>=2?'<span class="dining-rednote">小红书推荐</span>':''}`;}
function diningRating(a,linked=false){const text=`<strong>${a.google.rating.toFixed(1)}<small> / 5</small></strong><span>${a.google.reviewCount.toLocaleString('zh-CN')} 条评论</span>`;return linked?`<a class="dining-rating" href="${esc(a.google.url)}" target="_blank" rel="noopener noreferrer" aria-label="Google Maps ${a.google.rating}分，${a.google.reviewCount}条评论">${text}</a>`:`<span class="dining-rating" aria-label="Google Maps ${a.google.rating}分，${a.google.reviewCount}条评论">${text}</span>`;}
async function renderDining(countryId,itemId){
 const expectedHash=location.hash;
 if(!diningData)$('#main').innerHTML='<div class="page-wrap"><p role="status">正在整理餐厅与酒吧…</p></div>';
 try{
  if(!diningData){if(!diningRequest)diningRequest=fetch('../nordic-v2/dining.json?v=13').then(r=>{if(!r.ok)throw Error('dining');return r.json();}).then(x=>diningData=x).catch(e=>{diningRequest=null;throw e;});await diningRequest;}
  if(location.hash!==expectedHash)return;
  const item=itemId?diningData.items.find(a=>a.id===itemId):null;
  if(itemId&&!item){$('#main').innerHTML='<div class="page-wrap"><h1>未找到这家店</h1><a href="#restaurants/'+currentCountry+'">返回餐厅列表</a></div>';return;}
  const c=countryById(item?.country||countryId),items=diningData.items.filter(a=>a.country===c.id);currentCountry=c.id;sideRender();
  if(item){renderDiningDetail(item,c,items);return;}
  document.title=c.name+' · 餐厅／酒吧 — 北欧旅行计划';let stage='';
  $('#main').innerHTML=`<div class="page-wrap attractions-page dining-page" style="--theme:${c.color}"><header class="attractions-heading"><h1>餐厅／酒吧</h1></header><p class="attractions-eyebrow attractions-count">${esc(c.name)} · ${items.length} 家</p><div class="attractions-sticky-bar"><nav class="attractions-countries" aria-label="选择国家餐厅">${countries.map(x=>`<a href="#restaurants/${x.id}" ${x.id===c.id?'aria-current="page"':''}>${esc(x.name)}</a>`).join('')}</nav><span class="attractions-current-stage">${esc(items[0]?.stage||'')}</span></div><div class="attractions-list">${items.map((a,i)=>{const heading=stage!==a.stage?`<h2 class="attraction-stage">${esc(a.stage)}</h2>`:'';stage=a.stage;return `${heading}<a class="attraction-row dining-row" href="#restaurant/${a.id}"><div class="attraction-row-title"><h3><span class="attraction-title-number">${String(i+1).padStart(2,'0')}</span> ${esc(a.name)}</h3>${diningRating(a)}</div><div class="attraction-row-bottom"><img class="attraction-thumbnail" src="${esc(a.photos[0].thumbnail)}" alt="${esc(a.name)}店铺实景" width="104" height="88" loading="${i<2?'eager':'lazy'}" decoding="async"><div class="attraction-row-content"><p>${esc(a.summary)}</p><p class="dining-row-price">人均 ${esc(diningPriceText(a))}</p><div class="attraction-row-meta">${diningTags(a)}<span>${esc(a.meal)}</span></div></div></div></a>`;}).join('')}</div><p class="dining-data-date">评分与评论数来自 Google Maps · 核对于 ${esc(diningData.updatedAt)}</p></div>`;
  requestAnimationFrame(()=>{updateAttractionStickyStage();if(diningListReturn?.hash===expectedHash&&location.hash===expectedHash)window.scrollTo({top:diningListReturn.y,behavior:'instant'});});
 }catch(error){if(location.hash===expectedHash)$('#main').innerHTML='<div class="page-wrap attraction-error"><h1>餐厅暂时无法加载</h1><p>请检查网络后重试。</p><button type="button" data-retry-dining>重试</button></div>';}
}
function renderDiningDetail(a,c,items){
 document.title=a.name+' · 餐厅／酒吧 — 北欧旅行计划';const index=items.indexOf(a),prev=items[index-1],next=items[index+1];
 $('#main').innerHTML=`<div class="page-wrap attraction-detail-page dining-detail-page" style="--theme:${c.color}"><nav class="attraction-breadcrumb"><a href="#restaurants/${c.id}">← ${esc(c.name)} · 餐厅／酒吧</a></nav><article class="attraction-detail">${attractionGalleryHTML(a)}<div class="attraction-detail-body"><header class="attraction-detail-title"><h1>${esc(a.name)}</h1>${diningRating(a,true)}</header><div class="attraction-detail-meta dining-meta">${diningTags(a)}</div><p class="dining-google-note">Google Maps · ${esc(a.google.checkedAt.slice(0,10))}${a.google.note?' · '+esc(a.google.note):''}</p>${a.visitOnly?`<p class="dining-visit-note"><span>仅参观</span>${esc(a.visitNote)}</p>`:''}<div class="dining-price-detail"><strong>人均 ${esc(diningPriceText(a))}</strong><p>${esc(a.averagePrice.note)}</p><a href="${esc(a.averagePrice.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(a.averagePrice.basis)} ↗</a></div><p class="attraction-lead">${esc(a.summary)}</p><div class="attraction-story">${a.description.map(p=>`<p>${esc(p)}</p>`).join('')}</div><section class="dining-menu"><header><h2>菜单与特色</h2><a href="${esc(a.google.url)}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a></header>${a.menu.dishes?.length?`<div class="dining-dish-grid">${a.menu.dishes.map(d=>`<figure class="dining-dish"><a href="${esc(a.google.url)}" target="_blank" rel="noopener noreferrer" aria-label="在Google Maps查看${esc(d.name)}"><img src="${esc(d.photo)}" alt="${esc(d.name)} · 本店实拍" width="320" height="240" loading="lazy" decoding="async"></a><figcaption><div><strong>${esc(d.name)}</strong><span>${esc(d.price)}</span></div><p>${esc(d.description)}</p></figcaption></figure>`).join('')}</div>${a.menu.dishesWithoutPhoto?.length?`<ul class="dining-more-dishes">${a.menu.dishesWithoutPhoto.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}`:`<ul>${a.menu.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`}${a.menu.note?`<p class="dining-fine">${esc(a.menu.note)}</p>`:''}</section><section class="attraction-opening"><h2>营业时间</h2>${a.hours.lines.map(x=>`<p>${esc(x)}</p>`).join('')}</section><section class="attraction-plan dining-address"><h2>地址</h2><a class="attraction-map-link" href="${esc(a.google.url)}" target="_blank" rel="noopener noreferrer">${esc(a.address)} ↗</a></section>${a.xiaohongshu?.recommended?`<details class="dining-evidence"><summary>小红书推荐依据</summary><p>${esc(a.xiaohongshu.note||'多篇到店笔记推荐。')}</p><p><a href="https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(a.name)}" target="_blank" rel="noopener noreferrer">搜索店名 ↗</a></p>${a.xiaohongshu.evidence.map(x=>`<p><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)} ↗</a></p>`).join('')}</details>`:''}<details class="dining-evidence"><summary>图片与资料来源</summary>${a.sources.map(x=>x.url?`<p><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)} ↗</a></p>`:`<p>${esc(x.title)}</p>`).join('')}<p>${a.photos.some(p=>p.userProvided)?'图片 · Google Maps、小红书':'图片 · Google Maps'}，版权归店方与原作者。</p></details></div></article><nav class="attraction-neighbours" aria-label="沿路线浏览餐厅">${prev?`<a href="#restaurant/${prev.id}"><small>上一家</small><span>← ${esc(prev.name)}</span></a>`:'<span></span>'}${next?`<a href="#restaurant/${next.id}"><small>下一家</small><span>${esc(next.name)} →</span></a>`:'<span></span>'}</nav></div>`;
}
document.addEventListener('click',e=>{if(e.target.closest('a.dining-row')&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&(e.button===0||e.button===undefined))diningListReturn={hash:location.hash,y:window.scrollY};if(e.target.closest('[data-retry-dining]'))renderDining(currentCountry,view.type==='restaurant'?view.id:null);});









// Winter walking alternatives are a separate catalogue, not automatic itinerary additions.
let hikingData=null,hikingRequest=null,hikingListReturn=null;
async function loadHikes(){
 if(hikingData)return hikingData;
 if(!hikingRequest)hikingRequest=fetch('../nordic-v2/hikes.json?v=2').then(r=>{if(!r.ok)throw Error('hikes');return r.json();}).then(data=>hikingData=data).catch(error=>{hikingRequest=null;throw error;});
 return hikingRequest;
}
function hikingSources(a){return `<details class="hiking-sources"><summary>路线资料与图片来源</summary><ul>${a.sources.map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)} ↗</a></li>`).join('')}${a.photos.map(p=>`<li><a href="${esc(p.credit.url)}" target="_blank" rel="noopener noreferrer">${esc(p.label)} · ${esc(p.credit.author)} · ${esc(p.credit.license)}</a></li>`).join('')}</ul><p>${esc(a.checkedAt)} 核对 · 照片不代表当日雪况。</p></details>`;}
async function renderHikes(countryId,id){
 const c=countryById(countryId),expectedHash=location.hash;
 $('#main').innerHTML='<div class="page-wrap"><p role="status">正在加载徒步路线…</p></div>';
 try{
  const data=await loadHikes();if(location.hash!==expectedHash)return;
  if(id){const a=data.items.find(x=>x.id===id);if(!a){$('#main').innerHTML='<div class="page-wrap"><h1>未找到这条路线</h1><a href="#hikes/norway">返回徒步路线</a></div>';return;}renderHikeDetail(a,data);return;}
  const items=data.items.filter(x=>x.country===c.id);document.title=c.name+' · 徒步路线 — 北欧旅行计划';
  $('#main').innerHTML=`<div class="page-wrap attractions-page hiking-page" style="--theme:${c.color}"><header class="attractions-heading"><h1>徒步路线</h1><a class="attractions-route-link" href="#country/${c.id}">行程地图 ↗</a></header><p class="attractions-eyebrow attractions-count">${esc(c.name)} · ${items.length} 条路线</p><p class="attractions-intro">${items.length?'罗弗敦冬季备选':'罗弗敦有 5 条冬季备选路线'}</p><nav class="attractions-countries hiking-country-tabs" aria-label="选择国家徒步路线">${countries.map(x=>`<a href="#hikes/${x.id}" ${x.id===c.id?'aria-current="page"':''}>${esc(x.name)}</a>`).join('')}</nav>${items.length?`<p class="hiking-season-note">选一条替换当天行程，时长含拍照。出发前查风雪、结冰和雪崩风险。</p><div class="attractions-list">${items.map((a,i)=>`<a class="attraction-row hiking-row" href="#hike/${a.id}"><div class="attraction-row-title"><h3><span class="attraction-title-number">${String(i+1).padStart(2,'0')}</span> ${esc(a.name)}</h3><span class="hiking-type">${esc(a.type)}</span></div><div class="attraction-row-bottom"><img class="attraction-thumbnail" src="${esc(a.photos[0].thumbnail||a.photos[0].src)}" alt="${esc(a.photos[0].label)}" width="104" height="88" loading="${i<2?'eager':'lazy'}"><div class="attraction-row-content"><p>${esc(a.summary)}</p><div class="attraction-row-meta"><span class="attraction-included">${esc(a.duration)}</span><span>${esc(a.distance)}</span><span>${esc(a.condition)}</span></div></div></div></a>`).join('')}</div>`:'<p class="hiking-empty">暂无徒步路线<a href="#hikes/norway">查看挪威 · 罗弗敦路线</a></p>'}</div>`;
  if(hikingListReturn?.hash===expectedHash)requestAnimationFrame(()=>{if(location.hash===expectedHash)window.scrollTo({top:hikingListReturn.y,behavior:'instant'});});
 }catch(error){if(location.hash===expectedHash)$('#main').innerHTML='<div class="page-wrap"><h1>徒步路线暂时无法加载</h1><p>请检查网络后重试。</p><button data-retry-hikes>重新加载</button></div>';}
}
function renderHikeDetail(a,data){
 const c=countryById(a.country),items=data.items.filter(x=>x.country===a.country),index=items.indexOf(a),prev=items[index-1],next=items[index+1];currentCountry=a.country;sideRender();document.title=a.name+' · 徒步路线 — 北欧旅行计划';
 $('#main').innerHTML=`<div class="page-wrap attraction-detail-page hiking-detail-page" style="--theme:${c.color}"><nav class="attraction-breadcrumb"><a href="#hikes/${c.id}">← ${esc(c.name)} · 徒步路线</a></nav><article class="attraction-detail">${attractionGalleryHTML(a)}<div class="attraction-detail-body"><header class="attraction-detail-title"><h1>${esc(a.name)}</h1></header><p class="attraction-lead">${esc(a.summary)}</p><dl class="hiking-facts">${[['冬季预计',a.duration],['往返距离',a.distance],['海拔／爬升',a.elevation],['路线类型',a.type]].map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p class="hiking-season-note">${esc(a.condition)}。${esc(a.winter)}</p><section class="hiking-section"><h2>沿途看什么</h2>${a.description.map(p=>`<p>${esc(p)}</p>`).join('')}</section><section class="hiking-section"><h2>怎么走</h2><ol>${a.steps.map(p=>`<li>${esc(p)}</li>`).join('')}</ol><a class="attraction-map-link" href="${mapsURL(a.query)}" target="_blank" rel="noopener noreferrer">起点 · Google Maps ↗</a><p class="hiking-map-note">徒步以地形图、现场标识和向导判断为准。</p></section><section class="hiking-section"><h2>行程取舍</h2><p>${esc(a.plan)}</p><div class="attraction-day-links">${a.planDays.map(n=>`<a href="#day/${n}">DAY ${String(n).padStart(2,'0')} ↗</a>`).join('')}<a href="#stay/solsiden">Ballstad 住宿 ↗</a></div></section><section class="hiking-section"><h2>冬季准备与折返</h2><ul>${a.notes.map(p=>`<li>${esc(p)}</li>`).join('')}</ul><div class="hiking-weather-links"><a href="https://www.yr.no/en" target="_blank" rel="noopener noreferrer">天气与阵风 · Yr ↗</a><a href="https://www.varsom.no/en/" target="_blank" rel="noopener noreferrer">雪崩预警 · Varsom ↗</a></div></section>${a.guides?.length?`<section class="hiking-section"><h2>向导与预约</h2>${a.guides.map(g=>`<p><a href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">${esc(g.name)} ↗</a> · ${esc(g.note)}</p>`).join('')}</section>`:''}${hikingSources(a)}</div></article><nav class="attraction-neighbours" aria-label="浏览徒步路线">${prev?`<a href="#hike/${prev.id}"><small>上一条路线</small><span>← ${esc(prev.name)}</span></a>`:'<span></span>'}${next?`<a href="#hike/${next.id}"><small>下一条路线</small><span>${esc(next.name)} →</span></a>`:'<span></span>'}</nav></div>`;
}
document.addEventListener('click',e=>{if(e.target.closest('a.hiking-row')&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&(e.button===0||e.button===undefined))hikingListReturn={hash:location.hash,y:window.scrollY};if(e.target.closest('[data-retry-hikes]'))renderHikes(currentCountry,view.type==='hike'?view.id:null);});

// Travel memo: keep the local notes available when a linked service is offline.
const memoReferences = {
  easy: ["EasyPark 下载","https://www.easypark.com/en-no"],
  senja: ["塞尼亚停车","https://www.senja.kommune.no/tjenester/vann-avlop-vei-renovasjon-og-renhold/vei-og-trafikk/parkering/"],
  vagan: ["Vågan 停车","https://vagan.kommune.no/narmiljo-og-infrastruktur/parkering/finn-parkering-priser-og-betaling/"],
  fjellet: ["停车场说明","https://tromso-parkering.no/parkeringshus/"],
  parka: ["Parka 游客指南","https://parka.app/tourist-info"],
  parkingWeb: ["Parka 网页缴费","https://parka.app/pay-for-parking"],
  rvk: ["雷市停车","https://reykjavik.is/en/parking/payment-apps"],
  checkit: ["Check-it 说明","https://www.checkit.is/spurt-og-svarad"],
  thingpay: ["辛格维利尔","https://www.checkit.is/en-gb/thingvellir"],
  geysir: ["间歇泉","https://parka.is/pay/geysir/"],
  gullfoss: ["黄金瀑布","https://parka.is/pay/gullfoss/"],
  selja: ["塞里雅兰瀑布","https://www.checkit.is/en-gb/seljalandsfoss"],
  skoga: ["斯科加瀑布","https://parka.is/pay/skogafoss/"],
  reynis: ["黑沙滩","https://www.parka.is/pay/reynisfjara/"],
  jokul: ["冰河湖与钻石沙滩","https://parka.is/pay/jokulsarlon/"],
  thingpark: ["公园停车区","https://www.thingvellir.is/en/service/parking-service/"],
  jokulRule: ["冰河湖计费规则","https://parka.is/pay/jokulsarlon/"],
  hel: ["赫尔辛基停车","https://www.hel.fi/en/urban-environment-and-traffic/parking/parking-areas-prices-and-payment-methods"],
  cph: ["哥本哈根停车","https://international.kk.dk/live/transport-and-parking/parking-in-copenhagen/public-parking-in-copenhagen/parking-apps"],
  elton: ["下载 Elton","https://elton.app/home"],
  elmap: ["挪威充电地图","https://elbil.no/lade/ladestasjoner/"],
  elhelp: ["充电帮助","https://elton.app/en/faq"],
  kopledrop: ["Kople 信用卡付款","https://www.kople.no/dropin"],
  kopletromso: ["特罗姆瑟站点","https://www.kople.no/tromso/"],
  kople: ["付款说明","https://www.kople.no/en/charging-support"],
  finn: ["Finnsnes","https://www.tesla.com/findus/location/supercharger/34093"],
  evenes: ["Evenes","https://www.tesla.com/no_NO/findus/location/supercharger/305074"],
  leknes: ["Leknes","https://www.tesla.com/en_GB/findus/location/supercharger/413771"],
  svol: ["Svolvær","https://www.tesla.com/en_EU/findus/location/supercharger/teslasvolvr8carolineharveysvei"],
  operators: ["Elton 合作网络","https://elton.app/operators"],
  on: ["ON App","https://www.on.is/en/on-appid"],
  isorka: ["Ísorka 官网","https://isorka.is/pages/hledsluappid"],
  virta: ["Virta 官网","https://www.virta.global/ev-drivers"],
  clever: ["Clever 充电","https://clever.dk/kontakt/charge-with-clever/"],
  nomap: ["挪威空域图","https://dronesoner.no/"],
  ismap: ["冰岛空域图","https://kort.gis.is/mapview/?app=dronar&lang=en"],
  easaClass: ["机型与飞行类别","https://www.easa.europa.eu/en/domains/drones-air-mobility/operating-drone/open-category-low-risk-civil-drones"],
  easaExam: ["培训要求","https://www.easa.europa.eu/en/faq/116457"],
  noReg: ["挪威登记","https://flydrone.no/"],
  isReg: ["冰岛登记","https://www.flydrone.is/"],
  easaReg: ["跨国登记说明","https://www.easa.europa.eu/en/the-agency/faqs/i-am-non-eu-visitor-and-i-want-fly-drone-europe"],
  noOpen: ["挪威开放类","https://www.luftfartstilsynet.no/en/drones/veiledning/open-category/"],
  isOpen: ["冰岛开放类","https://island.is/en/open-category"],
  nsm: ["NSM 申报与禁摄图","https://registrering.sensor.nsm.cloudgis.no/?initialLang=en"],
  noVisit: ["访挪须知","https://www.luftfartstilsynet.no/en/drones/flying-in-norway"],
  noZones: ["挪威禁飞区","https://www.luftfartstilsynet.no/en/drones/no-drone-zones"],
  tromso: ["特罗姆瑟管制图","https://www.avinor.no/en/practical-info/drone/Drone-ban-advice/"],
  notam: ["临时通告","https://ippc.no/"],
  lofoten: ["Lofotodden 规定","https://www.nasjonalparkstyre.no/Lofotodden/soknader/drone-2"],
  noNature: ["保护区查询","https://www.miljodirektoratet.no/ansvarsomrader/vernet-natur/regler-for-droner-i-naturen/"],
  vatna: ["公园红区图 · 第 IV 类","https://www.vatnajokulsthjodgardur.is/en/thenationalpark/drone-rules"],
  isZones: ["冰岛机场限制","https://island.is/en/drone-map"],
  thingDrone: ["辛格维利尔地图","https://www.thingvellir.is/en/administration/licensing/droneflying-for-personal-use"],
  protected: ["保护区规定","https://www.nattura.is/en/agency/drones-in-protected-areas"],
  south: ["南岸航拍指南","https://www.south.is/en/travel-info/newsblog/guide-drone-flying-south-iceland"],
  vestra: ["蝙蝠山官网","https://www.vestrahorn.is/photography"],
  day12: ["查看 2.17 行程","#day/12"],
  parkaApp: ["下载 Parka","https://parka.app/"]
};
const memoTopics = {
  "parking": {
    "lead": "取车时拍下车牌，缴费前核对停车区号。还车前结束计时、关闭自动扣费并移除车牌。",
    "groups": [
      {
        "area": "挪威",
        "heading": "特罗姆瑟、塞尼亚与罗弗敦",
        "badge": "2.7–2.14",
        "color": "norway",
        "notes": [
          [
            "EasyPark",
            "仅限标有 EasyPark 的车位。按标牌核对区号，选车牌和时长后计时，离场时确认已结束。塞尼亚、罗弗敦的私人停车场另看标牌。",
            [
              "senja",
              "vagan"
            ]
          ],
          [
            "Fjellet P-hus 停车场",
            "逛集市或去码头可停这里。进场按键取票，在缴费机或出口刷卡，驶出前保留票根。",
            ["fjellet"]
          ]
        ]
      },
      {
        "area": "冰岛",
        "heading": "雷克雅未克、黄金圈与南岸",
        "badge": "2.14–2.19",
        "color": "iceland",
        "notes": [
          [
            "Parka 和 EasyPark",
            "雷克雅未克市政车位两者通用，南岸按入口标牌选平台。Parka 网页可输入车牌付款，通常支持海外 Visa 和 Mastercard。",
            [
              "parka",
              "rvk"
            ]
          ],
          [
            "Check-it",
            "辛格维利尔国家公园和塞里雅兰瀑布可在 Check-it 网页或现场机器缴费，无需装 App。两处均不认可 Parka 或 EasyPark 付款。",
            ["checkit"]
          ]
        ],
        "listTitle": "沿途停车缴费",

        "rows": [
          [
            "2.15",
            "辛格维利尔国家公园",
            "Þingvellir",
            "Check-it",
            "thingpay"
          ],
          [
            "2.15",
            "间歇泉",
            "Geysir",
            "Parka 8201",
            "geysir"
          ],
          [
            "2.15",
            "黄金瀑布",
            "Gullfoss",
            "Parka 8220",
            "gullfoss"
          ],
          [
            "2.15",
            "塞里雅兰瀑布",
            "Seljalandsfoss",
            "Check-it",
            "selja"
          ],
          [
            "2.15",
            "斯科加瀑布",
            "Skógafoss",
            "Parka 8205",
            "skoga"
          ],
          [
            "2.16",
            "黑沙滩",
            "Reynisfjara",
            "Parka 8207",
            "reynis"
          ],
          [
            "2.17",
            "冰河湖与钻石沙滩",
            "Jökulsárlón · Fellsfjara",
            "Parka 7202",
            "jokul"
          ]
        ],
        "tail": "辛格维利尔 P1、P2、P5 当天换停只付一次。冰河湖与钻石沙滩东西两侧停车场也共用当日停车费。",
        "tailLinks": [
          "thingpark",
          "jokulRule"
        ]
      },
      {
        "area": "芬兰与丹麦",
        "heading": "市区停车备选",
        "badge": "行程无自驾",
        "color": "finland",
        "notes": [
          [
            "赫尔辛基与哥本哈根",
            "两地市政车位均支持 EasyPark 和 ParkMan，本次无需提前安装。",
            [
              "hel",
              "cph"
            ]
          ]
        ]
      }
    ],
    "quick": [
      "easy",
      "parkaApp",
      "parkingWeb"
    ]
  },
  "charging": {
    "lead": "挪威租纯电车，出发前装好 Elton。冰岛租 RAV4 或同组车，取车时确认动力类型和充电接口。",
    "groups": [
      {
        "area": "挪威",
        "heading": "EX30 或同组纯电车",
        "badge": "2.7–2.14",
        "color": "norway",
        "notes": [
          [
            "Elton",
            "用邮箱或手机验证，出发前绑定支付卡，按车辆接口筛选快充。到站核对桩号和单价，启动后确认车辆正在充电。",
            [
              "operators",
              "elhelp"
            ]
          ],
          [
            "Kople 备用付款",
            "Kople 官网支持信用卡单次付款，无需注册。另查车位是否收费，离场前确认已停止充电。",
            [
              "kopledrop",
              "kopletromso",
              "kople"
            ]
          ]
        ],
        "listTitle": "沿线快充备选",

        "rows": [
          [
            "2.9",
            "Finnsnes",
            "Sjøgata 43",
            "进塞尼亚",
            "finn"
          ],
          [
            "2.11",
            "Evenes",
            "Normann Skoglunds vei 19",
            "跨岛途中",
            "evenes"
          ],
          [
            "2.11–12",
            "Leknes",
            "Leknessletta 2",
            "Ballstad 附近",
            "leknes"
          ],
          [
            "2.13",
            "Svolvær",
            "Caroline Harveys vei 8",
            "长途返程",
            "svol"
          ]
        ],
        "tail": "这四处 Tesla 超充也向兼容 CCS 的其他品牌车辆开放。用 Elton 查询支持的桩。冬季长途出发前选好下一站和备用站，当天再查可用情况。",
        "tailLinks": ["elmap"]
      },
      {
        "area": "冰岛",
        "heading": "按实取车型决定",
        "badge": "2.14–2.19",
        "color": "iceland",
        "notes": [
          [
            "ON App",
            "需外接充电时，可用 ON 查找充电站、启动充电和结算。无冰岛身份号也可注册，或用 48 小时临时账号。油车和非插电混动无需充电。",
            ["on"]
          ],
          [
            "Ísorka",
            "在 Ísorka 充电桩使用同名 App 查看站点、价格和充电状态。",
            ["isorka"]
          ]
        ]
      },
      {
        "area": "芬兰与丹麦",
        "heading": "临时用车备选",
        "badge": "行程无自驾",
        "color": "finland",
        "notes": [
          [
            "赫尔辛基 · Virta",
            "可查公共充电桩，支持银行卡单次付款。",
            ["virta"]
          ],
          [
            "哥本哈根 · Clever",
            "App 和官网均支持银行卡、Apple Pay 和 Google Pay。",
            ["clever"]
          ]
        ]
      }
    ],
    "quick": [
      "elton",
      "elmap"
    ]
  },
  "drone": {
    "lead": "适用于个人旅行的开放类飞行。分别核对空域、禁摄区和场地限制，起飞当天再查临时通告及现场标牌。以下均为当地时间。",
    "quick": [
      "nomap",
      "ismap",
      "nsm"
    ],
    "groups": [
      {
        "area": "出发前",
        "heading": "登记与飞行资格",
        "badge": "挪威 · 冰岛",
        "color": "finland",
        "notes": [
          [
            "机身上的欧盟等级标",
            "带相机的非玩具无人机即使低于 250 克也须登记运营人。C0 须读说明书，C1 须完成 A1/A3 在线培训和考试。新购无等级标机型须核实开放类资格，不能只看重量。",
            [
              "easaClass",
              "easaExam"
            ]
          ],
          [
            "首飞国登记一次",
            "欧洲以外的访客在首个计划飞行的 EASA 成员国登记。若首飞挪威，在 Flydrone.no 登记，编号有效期内冰岛通用。将编号贴在机身，适用时录入远程识别系统。",
            [
              "noReg",
              "isReg",
              "easaReg"
            ]
          ],
          [
            "飞行时保持目视",
            "距最近地表通常不得超过 120 米，山坡和悬崖处随地形调整高度。避开无关人员，禁止飞越密集人群。夜飞也须保持目视并使用绿色闪灯。",
            [
              "noOpen",
              "isOpen"
            ]
          ]
        ]
      },
      {
        "area": "挪威",
        "heading": "先申报相机，再查空域",
        "badge": "2.7–2.14",
        "color": "norway",
        "notes": [
          [
            "境外访客 · 航拍前另报 NSM",
            "使用机载相机前向挪威国家安全局（NSM）申报并查禁摄区。单独确认空域许可，起降须获土地所有者同意。开放类总重低于 250 克免强制责任险，其他常规航拍机须核对保险要求。",
            [
              "nsm",
              "noVisit",
              "noZones"
            ]
          ],
          [
            "2.7–2.8 · 特罗姆瑟与鲸岛",
            "特罗姆瑟市中心、缆车和 Kvaløysletta 属机场限制区，未经空管许可不飞。萨米集市和驯鹿竞速观众上方禁飞。Ersfjordbotn 另查具体起飞点。",
            [
              "tromso",
              "notam"
            ]
          ],
          [
            "2.9–2.13 · 塞尼亚与罗弗敦",
            "在 Hesten 和 Segla 先查保护区边界，避开驯鹿和鸟群。Lofotodden 国家公园未经特批禁飞。Leknes、Svolvær 机场现行 5 公里规则可能调整，出发前复核。",
            [
              "lofoten",
              "noNature",
              "noZones"
            ]
          ]
        ]
      },
      {
        "area": "冰岛",
        "heading": "南岸航拍时间与禁飞区",
        "badge": "2.14–2.19",
        "color": "iceland",
        "notes": [
          [
            "2.17 · 冰河湖与钻石沙滩",
            "计划到访的 12:30–14:30 禁飞。当天仅考虑 11:00 前或 15:00 后，公园地图红区全天禁飞。避开游客和野生动物，给直升机让行。",
            [
              "vatna",
              "day12"
            ],
            "原定到访时段禁飞"
          ],
          [
            "2.14 · 雷克雅未克及机场",
            "分别核对雷克雅未克和凯夫拉维克机场限制区。医院、警局、电站等敏感设施周围 150 米内，未经许可不飞。",
            [
              "ismap",
              "isZones",
              "isOpen"
            ]
          ],
          [
            "2.15 · 黄金圈与双瀑布",
            "辛格维利尔国家公园地图红框内 09:00–18:00 禁飞。斯科加瀑布保护区不向普通游客发放航拍许可。塞里雅兰瀑布先看告示，权限不明只用相机。",
            [
              "thingDrone",
              "protected"
            ]
          ],
          [
            "2.16、2.18 · 黑沙滩与蝙蝠山",
            "Reynisfjara 黑沙滩按地面拍摄安排，留意禁飞牌。蝙蝠山先向 Viking Café 确认起降范围，获准后仍须查空域、避开雷达设施。",
            [
              "south",
              "vestra"
            ]
          ]
        ],
        "tail": "公园时段仅适用于个人休闲航拍，商业拍摄另查许可。"
      }
    ]
  }
};

function memoIcon(name) {
  const paths = {
    notebook:'<rect x="5.5" y="3" width="15" height="18" rx="2.5"/><path d="M3.5 7h4m-4 5h4m-4 5h4M11 8h6m-6 4h4"/>',
    parking:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M10 17V7h3a3 3 0 0 1 0 6h-3"/>',
    charging:'<path d="m14 2-10 12h7l-1 8 10-13h-7z"/>',
    drone:'<circle cx="5" cy="5" r="3"/><circle cx="19" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="m5 5 14 14M5 19 19 5"/><rect x="9" y="8.5" width="6" height="7" rx="2" fill="currentColor"/>',
    chevron:'<path d="m9 5 7 7-7 7"/>',
    external:'<path d="M6 18 18 6M7 6h11v11"/>',
    back:'<path d="M20 12H4m7-7-7 7 7 7"/>'
  };
  return `<svg class="memo-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths[name]}</svg>`;
}

function memoEntryHTML() {
  return `<a class="memo-entry" id="memo-entry" href="#memo">
    <span class="memo-book">${memoIcon('notebook')}</span>
    <strong>旅行备忘录</strong><span class="memo-topics">停车 · 充电 · 无人机</span>${memoIcon('chevron')}
  </a>`;
}

function memoLinksHTML(keys, css='memo-links') {
  if (!keys?.length) return '';
  return `<div class="${css}">${keys.map(key=>{
    const [label,url]=memoReferences[key], local=url.startsWith('#');
    return `<a href="${esc(url)}"${local?'':' target="_blank" rel="noopener noreferrer"'}>${esc(label)}${memoIcon(local?'chevron':'external')}</a>`;
  }).join('')}</div>`;
}

function memoGroupHTML(group) {
  const {area,heading,badge,color,notes,rows,tail,tailLinks}=group;
  const stops=rows?`<div class="memo-stops">
    <div class="memo-list-heading"><h3>${esc(group.listTitle)}</h3></div>
    ${rows.map(([date,title,detail,action,key])=>`<a class="memo-stop" href="${esc(memoReferences[key][1])}" target="_blank" rel="noopener noreferrer">
      <small>${esc(date)}</small><span><strong>${esc(title)}</strong><small>${esc(detail)}</small></span>
      <span class="memo-provider">${esc(action)}${memoIcon('external')}</span>
    </a>`).join('')}
  </div>`:'';
  return `<section class="memo-group" style="--memo-color:${countryById(color).color}">
    <header><div><span>${esc(area)}</span><h2>${esc(heading)}</h2></div><small>${esc(badge)}</small></header>
    <div class="memo-body">${notes.map(([title,body,links,alert])=>`<div class="memo-note${alert?' memo-caution':''}">
      ${alert?`<strong class="memo-warning">${esc(alert)}</strong>`:''}<h3>${esc(title)}</h3><p>${esc(body)}</p>${memoLinksHTML(links)}
    </div>`).join('')}${stops}
    ${tail?`<div class="memo-tail"><p>${esc(tail)}</p>${memoLinksHTML(tailLinks)}</div>`:''}</div>
  </section>`;
}

function renderTravelMemo(key) {
  const tabs=[['parking','停车'],['charging','充电'],['drone','无人机']];
  if (!tabs.some(([id])=>id===key)) key='parking';
  const {lead,quick,groups}=memoTopics[key];
  view={type:'memo',id:key};
  document.title=`旅行备忘录 · ${tabs.find(([id])=>id===key)[1]} — 北欧旅行计划`;
  $('#main').innerHTML=`<div class="page-wrap memo-page">
    <header class="memo-heading"><h1>旅行备忘录</h1><a href="#home/memo">${memoIcon('back')}返回行程</a></header>
    <nav class="memo-nav" aria-label="备忘录分类">${tabs.map(([id,title])=>`<a href="#memo/${id}"${key===id?' aria-current="page"':''}>${memoIcon(id)}${title}</a>`).join('')}</nav>
    <div class="memo-intro"><p>${esc(lead)}</p>${memoLinksHTML(quick,'memo-actions')}</div>
    ${groups.map(memoGroupHTML).join('')}
    <div class="memo-foot"><span>信息核对于 2026 年 12 月 22 日</span><a href="#home/memo">返回行程</a></div>
  </div>`;
}
