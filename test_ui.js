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
