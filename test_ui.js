const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert')
const chart={}, elements={chart}
const sandbox={document:{getElementById:id=>elements[id]??={}}}
vm.runInNewContext(fs.readFileSync('static/app.js','utf8').split('\ninit().catch')[0],sandbox)
const hours=Array.from({length:73},(_,i)=>({
 time:new Date(Date.UTC(2026,11,25,i)).toISOString(),temp:Math.sin(i/4)*4,
 gust:8,wind:4,direction:60,rain:i===12?1:0,snow:i===12?2:0,
 high:70,mid:25,low:37,total:80
}))
const daily={data:Array.from({length:10},(_,i)=>({time:hours[i].time,rain_sum:1,snowfall_sum:2,temperature_2m_max:4,temperature_2m_min:-2}))}
sandbox.render({hours,daily,weekly:{data:[['2026-12-25','2026-12-31',1,-1,20,24]]},failed:[]})
assert(!/NaN|undefined|Infinity|Rosný/.test(chart.innerHTML))
for(const text of ['Déšť','Sníh','❄','Normál','+2,0 °C'])assert(chart.innerHTML.includes(text))
sandbox.render({hours:[],daily:{},weekly:{},failed:['ČHMÚ']})
assert(chart.innerHTML.includes('Data nejsou dostupná'))
assert(!chart.innerHTML.includes('100 %'))
assert.strictEqual(vm.runInNewContext("fold('Žďár nad Sázavou')",sandbox),'zdar nad sazavou')
assert(!fs.readFileSync('static/index.html','utf8').includes('<footer'))
sandbox.innerWidth=1920
sandbox.innerHeight=1080
chart.getBoundingClientRect=()=>({top:88,left:0,width:1920,height:972})
elements.tip.style={}
elements.tip.offsetWidth=150
elements.tip.offsetHeight=90
elements.cross={setAttribute(){}}
sandbox.render({hours,daily,weekly:{},failed:[]})
chart.onpointermove({clientX:490,clientY:240})
const top=elements.tip.style.top
assert(elements.tip.textContent.includes('Teplota'))
chart.onpointermove({clientX:492,clientY:480})
assert.notEqual(top,elements.tip.style.top)
assert(elements.tip.textContent.includes('Sníh')&&!elements.tip.textContent.includes('Teplota'))
chart.onpointermove({clientX:1860,clientY:610})
assert(parseFloat(elements.tip.style.left)<1860)
assert(elements.tip.textContent.includes('Vysoká'))
