let s
const navy='#152f49',grey='#576e84',grid='#dae4eb',red='#e7533f',teal='#008b87',blue='#237fcf',purple='#7852bc',white='#fff'
function box(x,y,w,h,c,r=0,a=1){s+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" opacity="'+a+'"/>'}
function t(x,y,v,z=16,c=navy,b=500,p='start'){s+='<text x="'+x+'" y="'+y+'" text-anchor="'+p+'" font-size="'+z+'" font-weight="'+b+'" fill="'+c+'">'+v+'</text>'}
function path(d,c,w=1,f='none',dash=''){s+='<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" fill="'+f+'" stroke-dasharray="'+dash+'"/>'}
function line(x,y,X,Y,c=grid,w=1){path('M'+x+' '+y+'L'+X+' '+Y,c,w)}
function icon(x,y,k=0,a=1){
s+='<g transform="translate('+x+' '+y+') scale('+a+')">'
if(k<2){s+='<g transform="translate('+(k?'-8 -5':'0 0')+')"><circle r="9" fill="#ffbc33"/>'
for(let i=0;i<8;i++)s+='<path d="M0 -13v-4" stroke="#f6a817" stroke-width="2.6" stroke-linecap="round" transform="rotate('+45*i+')"/>'
s+='</g>'}
if(k){path('M-10 10a8 8 0 0 1 0-16a12 12 0 0 1 23 1a7.5 7.5 0 0 1 0 15Z','#6685a1',1.6,k===1?'#edf5fc':'#c4d6e5')}
if(k===3)for(let i=-1;i<=1;i++)line(i*9,15,i*9-2,20,blue,3)
s+='</g>'}
const el=id=>document.getElementById(id)
const city=el('city'), chart=el('chart'), tip=el('tip')
const fmt=(n,d=1)=>n==null?'—':Number(n).toFixed(d).replace('.',',')
const cz=(date,opts)=>new Date(date).toLocaleString('cs-CZ',{timeZone:'Europe/Prague',...opts})
const day=date=>cz(date,{weekday:'short',day:'numeric',month:'numeric'})
const hour=date=>cz(date,{hour:'2-digit',hourCycle:'h23'})
const stamp=date=>cz(date,{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})
const x=h=>226+22.75*h
function legend(y,c,v){line(45,y-5,63,y-5,c,3);t(72,y,v,16,grey)}
function heading(y,v,u){t(44,y,v,20,navy,680);t(44,y+22,u,16,grey)}
function axis(top,bottom,min,max,n){
  const y=v=>bottom-(v-min)/(max-min)*(bottom-top)
  for(let i=0;i<=n;i++){
    const v=min+(max-min)*i/n
    line(x(0),y(v),x(72),y(v))
    t(210,y(v)+5,fmt(v,Number.isInteger(v)?0:1),15,grey,500,'end')
  }
  return y
}
function hoursGraph(rows){
  const data=rows.slice(1), temps=data.map(r=>r.temp)
  let last='', start=0
  for(let i=0;i<=72;i++){
    const dt=rows[i].time, h=+hour(dt), label=day(dt)
    if(i>0 && (last!==label||i===72)){
      if(i-start>=5)t(x((start+i)/2),129,last,19,navy,700,'middle')
      start=i
    }
    last=label
    if(i<72&&(h<6||h>=21))box(x(i),143,22.75,541,'#f1f5fa')
    if(h%3===0){
      line(x(i),143,x(i),684,h?grid:'#acbdce',h?1:1.6)
      t(x(i),165,hour(dt),15,grey,550,'middle')
    }
  }
  const low=Math.floor(Math.min(...temps)/4)*4
  const high=Math.ceil(Math.max(...temps)/4)*4
  const ty=axis(187,295,low,low+4*Math.max(1,Math.ceil((high-low)/4)),4)
  const wy=axis(349,421,0,3*Math.max(1,Math.ceil(Math.max(...data.map(r=>Math.max(r.wind,r.gust)))/3)),3)
  const py=axis(448,526,0,Math.max(2,Math.ceil(Math.max(...data.map(r=>r.rain+r.snow))/2)*2),4)
  for(const [key,y,c] of [['temp',ty,red],['gust',wy,purple],['wind',wy,'#38557f']]){
    path(data.map((r,i)=>(i?'L':'M')+x(i+1)+' '+y(r[key])).join(''),c,3)
  }
  data.forEach((r,i)=>{
    const X=x(i+.5)
    if(i%2===0)s+='<path d="M0 -8V8M-5 2L0 8L5 2" transform="translate('+X+' 325) rotate('+r.direction+')" stroke="#506782" fill="none" stroke-width="2"/>'
    if(r.rain>0)box(X-7,py(r.rain),14,526-py(r.rain),blue,1)
    if(r.snow>0)box(X-7,py(r.rain+r.snow),14,py(r.rain)-py(r.rain+r.snow),purple,1)
    ;[r.high,r.mid,r.low].forEach((v,j)=>box(X-10.75,570+j*30,21.5,26,'#34577c',2,.045+.94*v/100))
    if(i%3===1){
      box(X-33,660,66,26,teal,2,.05+.95*r.total/100)
      t(X,679,Math.round(r.total)+' %',15,r.total>55?white:navy,650,'middle')
    }
  })
  const at=(Date.now()-Date.parse(rows[0].time))/3600000
  if(at>=0&&at<=72)line(x(at),173,x(at),686,teal,2)
  const cur=rows[Math.floor(at)]
  el('now').textContent=cur?fmt(cur.temp)+' °C':''
  s+='<line id="cross" y1="173" y2="686" stroke="#142c47" stroke-dasharray="4 3" visibility="hidden"/>'
}
function render(model){
  s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 88 1920 972" preserveAspectRatio="none">'
  box(22,98,1876,606,white,14)
  t(44,129,'72 hodin',21,navy,700)
  heading(207,'Teplota','°C')
  heading(342,'Vítr','m/s');legend(391,purple,'Nárazy');legend(414,'#38557f','Rychlost')
  heading(454,'Srážky','mm/h');legend(501,blue,'Déšť');legend(524,purple,'Sníh')
  t(44,557,'Oblačnost',19,navy,680)
  ;['Vysoká','Střední','Nízká','Celkem'].forEach((v,i)=>t(44,588+i*30,v,16,grey,i===3?700:500))
  const missing=(y,label)=>t(1030,y,model.failed.includes(label)?'Data nejsou dostupná':'Načítám předpověď…',20,grey,500,'middle')
  el('now').textContent=''
  if(model.hours.length)hoursGraph(model.hours)
  else missing(370,'ČHMÚ')
  box(22,718,1876,168,white,14);t(44,756,'10 dní',22,navy,700)
  t(44,789,'Max. / min.',16,grey);legend(844,blue,'Déšť · mm');legend(871,purple,'Sníh · cm')
  if(!model.daily.data)missing(805,'10 dní')
  else model.daily.data.forEach((r,i)=>{
    const X=308+164*i
    line(X-82,735,X-82,870)
    t(X,747,day(r.time),18,navy,650,'middle')
    icon(X,774,r.rain_sum>0?3:r.snowfall_sum>0||r.weather_code>2?2:r.weather_code>0?1:0,1)
    if(r.snowfall_sum>0)t(X+25,789,'❄',22,purple)
    t(X-5,819,fmt(r.temperature_2m_max,0)+'°',23,navy,700,'end')
    t(X+6,819,fmt(r.temperature_2m_min,0)+'°',19,grey)
    t(X,844,fmt(r.rain_sum),17,r.rain_sum?blue:grey,550,'middle')
    t(X,871,fmt(r.snowfall_sum),17,r.snowfall_sum?purple:grey,550,'middle')
  })
  box(22,900,1876,151,white,14);t(44,933,'6 týdnů',21,navy,700)
  t(44,990,'Průměrná teplota',16);t(44,1030,'Úhrn srážek',16)
  if(!model.weekly.data)missing(980,'6 týdnů')
  else model.weekly.data.forEach(([a,b,temp,tn,p,pn],i)=>{
    const X=226+273*i, short=d=>cz(d,{day:'numeric',month:'numeric'})
    t(X+135,925,short(a)+' – '+short(b),17,navy,600,'middle')
    ;['Předpověď','Normál','Odchylka'].forEach((label,k)=>t(X+[48,138,224][k],951,label,15,grey,550,'middle'))
    for(let j=0;j<2;j++){
      const v=j?(pn?(p/pn-1)*100:null):temp-tn, y=990+j*40,unit=j?' mm':' °C'
      box(X,966+40*j,269,35,Math.abs(v)<(j?8:.5)?'#eef3f6':j?v>0?'#c5e7ee':'#f6e8cd':v>0?'#ffdad0':'#d7e8fc',5)
      t(X+48,y,fmt(j?p:temp)+unit,17,navy,700,'middle')
      t(X+138,y,fmt(j?pn:tn)+unit,16,grey,550,'middle')
      t(X+224,y,(v>0?'+':'')+fmt(v,j?0:1)+(j?' %':' °C'),16,navy,550,'middle')
    }
  })
  chart.innerHTML=s+'</svg>'
  tip.hidden=true
  chart.onpointermove=e=>{
    const rect=chart.getBoundingClientRect()
    const y=88+(e.clientY-rect.top)*972/rect.height
    const i=Math.ceil(((e.clientX-rect.left)/rect.width*1920-226)/22.75)
    const r=model.hours[i],l=el('cross')
    if(!r||i<1||y<143||y>686){
      tip.hidden=true
      l?.setAttribute('visibility','hidden')
      return
    }
    for(const k of ['x1','x2'])l.setAttribute(k,x(i))
    l.setAttribute('visibility','visible')
    let lines
    if(y<310)lines=['Teplota  '+fmt(r.temp)+' °C']
    else if(y<435)lines=['Vítr  '+fmt(r.wind)+' m/s · '+fmt(r.direction,0)+'°','Nárazy  '+fmt(r.gust)+' m/s']
    else if(y<557)lines=['Déšť  '+fmt(r.rain,2)+' mm','Sníh  '+fmt(r.snow,2)+' mm vody']
    else lines=['Vysoká','Střední','Nízká','Celkem'].map((k,j)=>k+'  '+fmt([r.high,r.mid,r.low,r.total][j],0)+' %')
    tip.textContent=[stamp(r.time),...lines].join('\n')
    tip.hidden=false
    const w=tip.offsetWidth,h=tip.offsetHeight
    tip.style.left=(e.clientX+w+22>innerWidth?e.clientX-w-14:e.clientX+14)+'px'
    tip.style.top=Math.max(6,Math.min(innerHeight-h-6,e.clientY-h/2))+'px'
  }
  chart.onpointerleave=()=>{tip.hidden=true;el('cross')?.setAttribute('visibility','hidden')}
}
let timer,seq=0
async function load(force=false){
  clearTimeout(timer)
  const id=++seq
  try{
    const res=await fetch('/forecast?city='+encodeURIComponent(selected),force?{method:'POST',headers:{'X-Meteo':'1'}}:{})
    if(!res.ok)throw Error()
    const m=await res.json()
    if(id!==seq)return
    render(m)
    const info=[]
    if(m.run)info.push('Běh ČHMÚ '+stamp(m.run))
    if(m.busy)info.push('Aktualizuji…')
    if(m.failed.length)info.push('Výpadek · '+m.failed.join(', '))
    el('status').textContent=info.join('   /   ')
    el('refresh').disabled=m.busy
    timer=setTimeout(load,m.busy?4000:60000)
  }catch{
    if(id!==seq)return
    el('status').textContent='Chyba načítání · zkusím znovu za minutu'
    el('refresh').disabled=false
    timer=setTimeout(load,60000)
  }
}
const fold=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
let selected=''
function setupPicker(cities){
  const list=el('places')
  selected=city.value=cities.includes(localStorage.city)?localStorage.city:cities[0]
  const index=cities.slice().sort(new Intl.Collator("cs").compare).map(label=>({label,key:fold(label)}))
  let matches=[],pos=0
  function close(){
    city.value=selected
    list.hidden=true
    city.setAttribute('aria-expanded','false')
    city.removeAttribute('aria-activedescendant')
  }
  function choose(label){
    if(!label)return
    selected=localStorage.city=label
    close()
    city.blur()
    chart.innerHTML=''
    tip.hidden=true
    el('now').textContent=''
    load()
  }
  function mark(){
    list.querySelector('[aria-selected=true]')?.removeAttribute('aria-selected')
    list.children[pos]?.setAttribute('aria-selected','true')
    city.setAttribute('aria-activedescendant','option'+pos)
    list.children[pos]?.scrollIntoView({block:'nearest'})
  }
  function show(query){
    const q=fold(query)
    matches=q?index.filter(v=>v.key.startsWith(q)).concat(index.filter(v=>!v.key.startsWith(q)&&v.key.includes(q))):index
    list.replaceChildren()
    const frag=document.createDocumentFragment()
    for(const [i,v] of matches.entries()){
      const o=document.createElement('div')
      o.textContent=v.label
      o.id='option'+i
      o.setAttribute('role','option')
      o.onmousedown=e=>{e.preventDefault();choose(v.label)}
      frag.append(o)
    }
    list.append(frag)
    if(!matches.length)list.textContent='Obec nenalezena'
    pos=0
    list.hidden=false
    city.setAttribute('aria-expanded','true')
    mark()
  }
  city.onfocus=()=>city.select()
  city.onclick=()=>{if(list.hidden){city.select();show('')}}
  city.oninput=()=>show(city.value)
  city.onblur=close
  city.onkeydown=e=>{
    if(e.key==='Escape'){close();city.blur()}
    if(e.key==='Enter'&&!list.hidden)choose(matches[pos]?.label)
    if(['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault()
      if(list.hidden)return show('')
      pos=Math.max(0,Math.min(matches.length-1,pos+(e.key==='ArrowDown'?1:-1)))
      mark()
    }
  }
}
async function init(){
  const cities=await (await fetch('/cities')).json()
  setupPicker(cities)
  el('refresh').onclick=()=>load(true)
  const tick=()=>el('clock').textContent=stamp(Date.now())
  tick();setInterval(tick,15000)
  load()
}
init().catch(()=>{el('status').textContent='Server není dostupný';setTimeout(()=>location.reload(),30000)})
