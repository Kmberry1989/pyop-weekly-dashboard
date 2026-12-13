const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const source=html.slice(html.indexOf('function renderFollowerChart('),html.indexOf('function spark('));
function chart(deltas,width=600){
 const node=(name,attrs={},text='')=>({name,attrs,text,children:[],append(...items){this.children.push(...items)}});
 const svg=node('svg');Object.assign(svg,{dataset:{deltaWeek:'test'},getBoundingClientRect:()=>({width}),replaceChildren(){this.children=[]},setAttribute(k,v){this.attrs[k]=v}});
 const ctx={HOME:'Home',shortWeekLabels:{test:'Test'},labelLines:n=>[n],svgEl:node,followerSeries:{test:deltas.map((delta,i)=>({name:'Studio '+i,from:100,to:100+delta,delta}))},svg};
 vm.runInNewContext(source+';renderFollowerChart(svg)',ctx);
 return {svg,bars:svg.children.filter(n=>n.name==='rect'&&/^bar/.test(n.attrs.class)),zero:svg.children.find(n=>n.name==='line'&&n.attrs.class==='baseline').attrs.x1};
}
for(const width of [320,600]){
 test(`equal gains and losses share units at ${width}px`,()=>{const {bars}=chart([-2,2,30],width);assert.ok(Math.abs(bars[0].attrs.width-bars[1].attrs.width)<1e-8)});
 test(`losses end at zero and gains start at zero at ${width}px`,()=>{const {bars,zero}=chart([-2,2,30],width);assert.ok(Math.abs(bars[0].attrs.x+bars[0].attrs.width-zero)<1e-8);assert.equal(bars[1].attrs.x,zero)});
}
test('all-positive series begins at left plot edge',()=>{const {bars,zero}=chart([1,2,3]);assert.equal(zero,165);assert.equal(bars[0].attrs.x,zero)});
test('zero-only series has finite SVG geometry',()=>{const {svg}=chart([0,0]);for(const n of svg.children)for(const v of Object.values(n.attrs))assert.doesNotMatch(String(v),/NaN|Infinity/)});
test('negative and positive tick spacing uses the same scale',()=>{const {svg}=chart([-2,2,30]);const ticks=svg.children.filter(n=>n.name==='text'&&n.attrs.class==='axis-text');const at=n=>ticks.find(t=>Number(t.text)===n).attrs.x;assert.ok(Math.abs((at(0)-at(-2))-(at(6)-at(0))/3)<1e-8)});
const ctx={};vm.createContext(ctx);vm.runInContext(html.slice(html.indexOf('const HOME ='),html.indexOf('const titles ='))+';globalThis.audit={data,trendData,STUDIOS,followerSeries,shortWeekLabels};',ctx);
const {data,trendData,STUDIOS,followerSeries,shortWeekLabels}=ctx.audit;
test('all fourteen weeks have ten valid scores per category',()=>{assert.equal(Object.keys(data).length,14);for(const [week,categories] of Object.entries(data)){assert.ok(shortWeekLabels[week]);for(const scores of Object.values(categories)){assert.equal(scores.length,STUDIOS.length);for(const score of scores)assert.ok(Number.isInteger(score)&&score>=1&&score<=10)}}});
test('all follower changes equal final minus initial count',()=>{for(const rows of Object.values(followerSeries)){assert.equal(new Set(rows.map(r=>r.name)).size,rows.length);for(const r of rows)assert.equal(r.delta,r.to-r.from)}});
test('week buttons and panes cover the same fourteen dates',()=>{const keys=attribute=>[...html.matchAll(new RegExp(attribute+'="(2026-[0-9-]+)"','g'))].map(m=>m[1]).sort();assert.deepEqual(keys('data-week-button'),Object.keys(data).sort());assert.deepEqual(keys('data-week-pane'),Object.keys(data).sort())});
if(process.env.AUDIT_DATA_OUTPUT){const mismatches=[];for(const [week,categories] of Object.entries(data))for(const [category,scores] of Object.entries(categories))scores.forEach((score,i)=>{const trend=trendData[week]?.[category]?.[i];if(trend!==undefined&&trend!==score)mismatches.push({week,category,studio:STUDIOS[i],weeklyScore:score,trendScore:trend})});fs.writeFileSync(process.env.AUDIT_DATA_OUTPUT,JSON.stringify({mismatchCount:mismatches.length,mismatches},null,2)+'\n')}
