const $=id=>document.getElementById(id),S=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},W=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
let cfg={key:'',model:'gemini-3.5-flash-lite',lang:'en-IN',speak:true,...S('cfg',{})},hist=[],notes=S('notes',[]),rem=S('rem',[]),busy=false;
const SYSTEM=()=>`You are Jarvis, a personal assistant inside the user's phone/browser app. Keep replies short and natural since they may be spoken aloud. Reply in the language the user speaks (Tamil if they use Tamil). When asked to open an app, message, call, navigate, play music, remind, take a note or check weather, USE YOUR TOOLS instead of explaining. Opening apps shows the user a tap button, so tell them to tap it. Never claim you did something a tool didn't do. Current date/time: ${new Date().toString()}`;

// ---------- app deep links (https links open the installed app on phones)
const APPS={whatsapp:'https://wa.me/',youtube:'https://www.youtube.com/',spotify:'https://open.spotify.com/',gmail:'https://mail.google.com/',maps:'https://maps.google.com/',instagram:'https://www.instagram.com/',telegram:'https://t.me/',facebook:'https://www.facebook.com/',twitter:'https://x.com/',x:'https://x.com/',linkedin:'https://www.linkedin.com/',netflix:'https://www.netflix.com/',amazon:'https://www.amazon.in/',flipkart:'https://www.flipkart.com/',swiggy:'https://www.swiggy.com/',zomato:'https://www.zomato.com/',uber:'https://m.uber.com/',ola:'https://www.olacabs.com/',phonepe:'https://www.phonepe.com/',paytm:'https://paytm.com/',drive:'https://drive.google.com/',calendar:'https://calendar.google.com/',photos:'https://photos.google.com/',chatgpt:'https://chatgpt.com/',claude:'https://claude.ai/',github:'https://github.com/',keep:'https://keep.google.com/'};
function act(label,url){const a=document.createElement('a');a.className='act';a.href=url;a.target='_blank';a.rel='noopener';a.textContent='▶ '+label;
 const last=[...document.querySelectorAll('.b.ai')].pop();(last||$('log')).appendChild(document.createElement('br'));(last||$('log')).appendChild(a);
 try{window.open(url,'_blank')}catch{}}   // may be blocked by the browser; the button always works
async function pos(){return new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(p=>ok([p.coords.latitude,p.coords.longitude]),()=>no(new Error('Location permission denied'))))}
function notify(t,b){if('Notification'in window&&Notification.permission=='granted')navigator.serviceWorker.ready.then(g=>g.showNotification(t,{body:b,icon:'icons/icon-192.png'}))}

// ---------- tools Claude can call
const FN={
 open_app:({name})=>{const u=APPS[name.toLowerCase().trim()];if(!u)return`No shortcut for "${name}". Try open_url or search_web.`;act('Open '+name,u);return`Button to open ${name} shown to user.`},
 open_url:({url})=>{url=/^(https?:|tel:|mailto:|sms:)/.test(url)?url:'https://'+url;act('Open link',url);return'Link button shown.'},
 search_web:({query})=>{act('Search: '+query,'https://www.google.com/search?q='+encodeURIComponent(query));return'Search button shown.'},
 whatsapp_message:({phone,text})=>{act('WhatsApp message','https://wa.me/'+phone.replace(/\D/g,'')+'?text='+encodeURIComponent(text));return'WhatsApp opens with the message ready; user must press send.'},
 call_phone:({number})=>{act('Call '+number,'tel:'+number.replace(/[^\d+]/g,''));return'Call button shown.'},
 email_draft:({to,subject,body})=>{act('Open email draft',`mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);return'Email draft button shown.'},
 navigate:({destination})=>{act('Navigate to '+destination,'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(destination));return'Navigation button shown.'},
 play_music:({query,service})=>{const sp=service=='spotify';act((sp?'Spotify: ':'YouTube: ')+query,sp?'https://open.spotify.com/search/'+encodeURIComponent(query):'https://www.youtube.com/results?search_query='+encodeURIComponent(query));return'Play button shown.'},
 set_reminder:({minutes,text})=>{const r={id:Date.now(),due:Date.now()+minutes*60000,text};rem.push(r);W('rem',rem);sched(r);
  if('Notification'in window&&Notification.permission=='default')Notification.requestPermission();return`Reminder set for ${minutes} min from now. (Works while the app is open.)`},
 add_note:({text})=>{notes.push({at:new Date().toISOString(),text});W('notes',notes);return'Note saved.'},
 read_notes:()=>notes.length?notes.slice(-20).map(n=>`[${n.at.slice(0,16)}] ${n.text}`).join('\n'):'No notes yet.',
 get_time:()=>new Date().toString(),
 get_weather:async({place})=>{let la,lo,name='your location';
  if(place){const g=(await(await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&name='+encodeURIComponent(place))).json()).results?.[0];if(!g)return'Place not found.';la=g.latitude;lo=g.longitude;name=g.name}else[la,lo]=await pos();
  const d=await(await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=temperature_2m,precipitation,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=3&timezone=auto`)).json();
  return JSON.stringify({place:name,now:d.current,next3days:d.daily})}
};
const s=(d)=>({type:'string',description:d});
const T=(name,description,props={},required=[])=>({name,description,input_schema:{type:'object',properties:props,required}});
const TOOLS=[
 T('open_app','Open an app by name (whatsapp, youtube, spotify, gmail, maps, instagram, telegram, amazon, swiggy, zomato, uber, phonepe, drive, calendar, etc).',{name:s('app name')},['name']),
 T('open_url','Open any website URL, tel:, mailto: or sms: link.',{url:s('url')},['url']),
 T('search_web','Google search.',{query:s('query')},['query']),
 T('whatsapp_message','Prepare a WhatsApp message. Phone in international digits e.g. 919876543210.',{phone:s('phone'),text:s('message')},['phone','text']),
 T('call_phone','Prepare a phone call.',{number:s('number')},['number']),
 T('email_draft','Prepare an email draft.',{to:s('to'),subject:s('subject'),body:s('body')},['to','subject','body']),
 T('navigate','Start Google Maps directions.',{destination:s('place or address')},['destination']),
 T('play_music','Search music/videos on YouTube or Spotify.',{query:s('song/artist'),service:{type:'string',enum:['youtube','spotify']}},['query','service']),
 T('set_reminder','Set a reminder in N minutes.',{minutes:{type:'number'},text:s('what to remind')},['minutes','text']),
 T('add_note','Save a note.',{text:s('note')},['text']),T('read_notes','Read saved notes.'),T('get_time','Current date and time.'),
 T('get_weather','Weather now + 3 days. Omit place to use current location.',{place:s('city (optional)')})
];

// ---------- brain (Google Gemini)
const DECLS=()=>TOOLS.map(t=>{const p=t.input_schema,d={name:t.name,description:t.description};if(Object.keys(p.properties).length){d.parameters={type:'object',properties:p.properties};if(p.required.length)d.parameters.required=p.required}return d});
async function api(){
 const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:generateContent`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':cfg.key},
  body:JSON.stringify({systemInstruction:{parts:[{text:SYSTEM()}]},contents:hist,tools:[{functionDeclarations:DECLS()}]})});
 if(!r.ok){const e=(await r.json().catch(()=>({}))).error?.message||'';throw new Error(r.status==429?'Free limit reached. Wait a minute and try again.':(e||'API error '+r.status))}
 const c=(await r.json()).candidates?.[0]?.content;if(!c)throw new Error('No reply (blocked or empty). Try rephrasing.');return c}
function bub(c,t){const d=document.createElement('div');d.className='b '+c;d.textContent=t;$('log').appendChild(d);d.scrollIntoView({block:'end'});return d}
async function send(t){
 t=(t||$('in').value).trim();if(!t||busy)return;$('in').value='';
 if(!cfg.key){$('dlg').showModal();return}
 busy=true;bub('me',t);const start=hist.length;hist.push({role:'user',parts:[{text:t}]});const th=bub('ai','…');
 try{let final='';
  for(let i=0;i<8;i++){
   const c=await api();c.role='model';c.parts=c.parts||[];hist.push(c);
   const txt=c.parts.filter(p=>p.text&&!p.thought).map(p=>p.text).join('');
   const calls=c.parts.filter(p=>p.functionCall);
   if(!calls.length){final=txt;break}
   if(txt)th.textContent=txt;
   const res=[];for(const p of calls){const{name,args}=p.functionCall;let o;try{o=await FN[name](args||{})}catch(e){o='Error: '+e.message}res.push({functionResponse:{name,response:{result:String(o)}}})}
   hist.push({role:'user',parts:res})}
  const keep=[...th.querySelectorAll('a,br')];th.textContent=final||'Done.';keep.forEach(n=>th.appendChild(n));
  if(cfg.speak&&final)say(final);
  while(hist.length>40){hist.shift();while(hist.length&&!(hist[0].role=='user'&&hist[0].parts[0].text!==undefined))hist.shift()}
 }catch(e){hist.length=start;th.textContent='⚠️ '+e.message}
 busy=false}

// ---------- voice
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let rec,wake=false;
function say(t){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t.replace(/[^\p{L}\p{N}\s.,:;!?()%-]/gu,''));u.lang=cfg.lang;speechSynthesis.speak(u)}catch{}}
function listen(cont){if(!SR){bub('ai','Voice input needs Chrome or Edge.');return}
 rec=new SR();rec.lang=cfg.lang;rec.continuous=cont;rec.interimResults=false;
 rec.onresult=e=>{const t=e.results[e.results.length-1][0].transcript.trim();if(cont){const m=t.match(/jarvis[,.\s]*(.*)/i);if(m&&m[1])send(m[1])}else send(t)};
 rec.onend=()=>{if(wake){try{rec.start()}catch{}}else{$('mic').classList.remove('on');$('wake').classList.remove('on')}};
 rec.onerror=()=>{};try{rec.start()}catch{}}
$('mic').onclick=()=>{if(wake)$('wake').click();speechSynthesis.cancel();$('mic').classList.add('on');listen(false)};
$('wake').onclick=()=>{wake=!wake;$('wake').classList.toggle('on',wake);if(wake){speechSynthesis.cancel();listen(true);bub('ai','Hands-free on. Say "Jarvis, …" (keep the app open).')}else rec&&rec.stop()};

// ---------- reminders, settings, install, sw
function sched(r){setTimeout(()=>{rem=rem.filter(x=>x.id!=r.id);W('rem',rem);bub('ai','⏰ '+r.text);say('Reminder: '+r.text);notify('Jarvis reminder',r.text)},Math.max(r.due-Date.now(),0))}
rem.forEach(sched);
$('go').onclick=()=>send();$('in').onkeydown=e=>{if(e.key=='Enter')send()};
$('set').onclick=()=>{$('key').value=cfg.key;$('model').value=cfg.model;$('lang').value=cfg.lang;$('spk').checked=cfg.speak;$('dlg').showModal()};
$('x').onclick=()=>$('dlg').close();
$('save').onclick=()=>{cfg={key:$('key').value.trim(),model:$('model').value.trim()||'gemini-3.5-flash-lite',lang:$('lang').value,speak:$('spk').checked};W('cfg',cfg);$('dlg').close()};
$('wipe').onclick=()=>{notes=[];hist=[];W('notes',notes);$('log').innerHTML='';$('dlg').close()};
[['🌦️ Weather','What is the weather like today?'],['💬 WhatsApp','Open WhatsApp'],['🎵 Play music','Play some Tamil melody songs on YouTube'],['⏰ Remind me','Remind me to drink water in 10 minutes'],['📝 Notes','Read my notes']]
 .forEach(([l,q])=>{const b=document.createElement('button');b.textContent=l;b.onclick=()=>send(q);$('chips').appendChild(b)});
let dp;addEventListener('beforeinstallprompt',e=>{e.preventDefault();dp=e;$('inst').hidden=false});
$('inst').onclick=async()=>{dp.prompt();await dp.userChoice;$('inst').hidden=true};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
bub('ai',cfg.key?'Jarvis online. What do you need?':'Hi, I\'m Jarvis. Tap ⚙️ and paste your free Gemini API key to begin.');
