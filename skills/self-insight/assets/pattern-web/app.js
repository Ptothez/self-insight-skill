(()=>{
'use strict';
const D=window.__NET__, $=s=>document.querySelector(s), all=new Map(),adj=new Map(),parent=new Map(),edges=[],list=x=>Array.isArray(x)?x:[],str=x=>typeof x==='string'?x:'', norm=x=>str(x).normalize('NFKC').toLowerCase().replace(/[\s，。、？！“”「」,?!·：:；;—]/g,''), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lines=list(D.lines),dots=list(D.dots),beliefs=list(D.beliefs),events=list(D.events);
function add(x,type){if(!x?.id)return;const name=x.name||x.title||x.label||x.id, text=[x.gist,x.text,x.desc,x.short,x.quote,x.why,x.known,x.toDig,x.against,x.question,x.theme,x.domain,x.date,x.boundary,x.voice,x.conclusion,x.attach?.why,x.exit?.text,...list(x.tags),...list(x.exceptions),...list(x.questions),...list(x.evidence).map(y=>y.text)].map(str).filter(Boolean).join(' · ');all.set(x.id,{...x,type,name,body:text,idx:norm(name+' '+text)});adj.set(x.id,[])}
for(const [key,t] of Object.entries({lines:'模式',dots:'记录',events:'经历',beliefs:'信念',clusters:'主题',ghosts:'旧称',candidates:'待核对',digList:'待探索'}))for(const x of list(D[key]))add(x,t);
for(const l of lines)for(const x of list(l.stages)){add(x,'片段');parent.set(x.id,l.id)}
const denied=new Set(),block=(a,b)=>denied.has(a+'|'+b)||denied.has(b+'|'+a);
for(const e of events)for(const [id,r] of Object.entries(e.reviews||{}))if(['没有关系','只是表面像'].includes(r?.verdict))for(const a of list(e.dots))denied.add(a+'|'+id);
function edge(a,b,why,kind){if(!all.has(a)||!all.has(b)||block(a,b)||a===b)return;adj.get(a).push({id:b,why,kind});adj.get(b).push({id:a,why,kind});edges.push({a,b,kind})}
for(const x of list(D.pairs))edge(x.a,x.b,x.why,'记录对照');
for(const x of list(D.links)){edge(x.a,x.b,x.note,x.type||'已有联系');if(parent.has(x.a)||parent.has(x.b))edge(parent.get(x.a)||x.a,parent.get(x.b)||x.b,x.note,x.type||'片段关联')}
for(const l of lines){for(const x of list(l.stages))edge(l.id,x.id,x.label,'路径片段');edge(l.id,l.belief,l.gist,'记录中的信念')}
for(const x of dots){edge(x.id,x.attach?.line,x.attach?.why,'已有归纳');edge(x.id,x.belief,x.against||x.text,'涉及信念')}
for(const x of events)for(const b of list(x.dots))edge(x.id,b,x.date,'同次经历');
for(const x of list(D.ghosts))edge(x.id,x.target,x.conclusion,'旧称');
for(const x of list(D.clusters))for(const id of [...list(x.members),...list(x.lines),...list(x.candidates),...list(x.digList)])edge(x.id,id,x.name,'同一主题');
const aliases=['催促 催他 催孩子 催儿子 催女儿 磨蹭 拖拉 快一点 快点 赶时间','发火 生气 愤怒 脾气 吼 怒火','害怕 担心 恐惧 怕被','焦虑 不安 安全感 不确定','夸奖 被夸 肯定 认可 表扬 赞美','拒绝 推辞 说不 不好意思拒绝','道歉 对不起 认错','放弃 算了 半途而废 不开始','完美 准备好 准备不足 不敢开始','内疚 愧疚 自责 亏欠','委屈 难过 悲伤','拖延 迟迟 拖着','孩子 儿子 女儿 亲子','摄影 拍照 相机','报价 报价单 开价','接纳 接受','界限 边界','控制 掌控','工作 事业 职场'].map(x=>x.split(' '));
function interpret(raw){
 let contrast=/反例|例外|反证|不一样|不同|改变|没再|没有再|哪次没|做到了/.test(raw),rel=/联系|关系|相似|共同|关联|相同|连在|类似/.test(raw);
 let cleaned=raw.replace(/^(想问一下|想看看|查一下|搜一下|搜索|请问|帮我看看)/,'');
 const known=[...all.values()].filter(x=>x.name.length>1&&norm(raw).includes(norm(x.name))).sort((a,b)=>b.name.length-a.name.length);
 let words=cleaned.replace(/哪些时候|有没有|为什么|怎么回事|我想知道|我想看看|帮我找找|帮我找|帮我查|找一下|我以前|以前的|哪一次|有哪些|我总是|我经常|我是不是|我每次|是不是|什么|之间|以前|曾经|有没有|有什么|有过|的时候|模式|相关的|有关的|记录|经历|反例|例外|反证|不一样|哪里不同|联系|关系|相似|共同|关联|类似|有何|哪里|[吗呢啊？?]/g,' ').split(/[\s,，。与和、]+/).map(norm).filter(Boolean);
 if(rel&&known.length>=2)words=known.slice(0,2).sort((a,b)=>norm(raw).indexOf(norm(a.name))-norm(raw).indexOf(norm(b.name))).map(x=>norm(x.name));
 else if(rel&&words.length===1&&words[0].includes('跟')&&!known.length)words=words[0].split('跟');
 const groups=aliases.filter(a=>a.some(k=>words.some(w=>w.includes(k))));
 let keys=[...new Set(words.flatMap(w=>[w,...Array.from({length:w.length-1},(_,i)=>w.slice(i,i+2))]).filter(w=>w.length>1||norm(raw)===w))];
 keys=keys.filter(k=>!['我想','我总','我在','我会','我有','时候','以前','我的','一个','怎么','就是','总是','自己'].includes(k)||norm(raw)===k);return {raw,words,keys,groups,contrast,rel};
}
function search(I){
 const res=[];
 for(const x of all.values()){
 const title=norm(x.name),hits=I.keys.filter(k=>x.idx.includes(k)),syn=I.groups.map(g=>g.find(k=>x.idx.includes(k))).filter(Boolean);
 const rev=x.against||x.status==='resource'||list(x.exceptions).length;
 const exact=title===norm(I.raw)||norm(x.id)===norm(I.raw);
 if(I.contrast&&!rev&&!exact)continue;if(!exact&&!hits.length&&!syn.length&&!(I.contrast&&!I.keys.length&&rev))continue;
 const score=(exact?500:0)+hits.reduce((n,k)=>n+(title.includes(k)?9:2)*Math.min(5,k.length-1)+ (I.words.includes(k)?15:0),0)+syn.length*8+(I.contrast&&rev?24:0)+(x.type==='模式'?3:0);
 res.push({x,score,t:[...new Set([...hits,...syn])].sort((a,b)=>b.length-a.length)});
 }
 const ranked=res.sort((a,b)=>b.score-a.score);
 if(I.groups.length>1&&!I.rel){
  const both=ranked.filter(r=>I.groups.every(g=>g.some(k=>r.x.idx.includes(k))));
  if(both.length)return both;
 }
 return ranked;
}
let center='',route=[];let stack=[],state={},limit=12,marked=new Set(),selected='',q=$('#q'),panel=$('aside'),article=$('article');
const p=t=>t?'<p>'+esc(t)+'</p>':'',h=t=>'<h2>'+esc(t)+'</h2>',hint=t=>'<div class="hint">'+esc(t)+'</div>',source=x=>x.source?'<details><summary>查看出处</summary><small>'+esc(x.source)+' '+esc(x.lines)+(x.archiveRef?'<br>原索引 · '+esc(x.archiveRef):'')+'</small></details>':'';
function row(id,note='',tag=''){let x=all.get(id);if(!x)return '';return '<button class="row" data-id="'+esc(id)+'"><strong>'+esc(x.name)+'</strong><small>'+esc([tag||x.type,note].filter(Boolean).join(' · '))+'</small></button>'}
function neighbors(id){
 const a=[...(adj.get(id)||[])],records=a.filter(r=>all.get(r.id).type==='记录'),other=a.filter(r=>all.get(r.id).type!=='记录'&&r.kind!=='路径片段');
 return [other.shift(),records.shift(),...other,...records,...a.filter(r=>r.kind==='路径片段')].filter(Boolean)
}
function relations(id){
 const seen=new Set(),out=[];
 for(const r of neighbors(id)){if(seen.has(r.id)||r.kind==='路径片段'&&all.get(id).type==='模式')continue;seen.add(r.id);out.push(row(r.id,r.why||all.get(r.id).text,r.kind))}
 return out.length?h('已有联系 · '+out.length)+out.join(''):'';
}
function detail(x){
 const except=list(x.exceptions).map(p).join('')+p(x.against);
 return hint(x.type+'　'+(x.domain||x.theme||x.date||''))+'<h1>'+esc(x.name)+'</h1>'+p(x.gist||x.text||x.short||x.why||x.known)+p(x.desc)+(x.quote?'<blockquote>'+esc(x.quote)+'</blockquote>':'')+source(x)+p(x.boundary)+p(x.conclusion)+p(x.attach?.why)+
 (except?h('也有不同的时候')+except:'')+
 (x.stages?h('这条模式怎样展开')+list(x.stages).map((y,i)=>row(y.id,y.text,'0'+(i+1))).join(''):'')+
 (x.exit?.text?h('原记录里的出口')+p(x.exit.text):'')+
 (x.question||x.toDig||x.questions?h('留待核对')+p(x.question)+p(x.toDig)+list(x.questions).map(p).join(''):'')+
 list(x.evidence).map(y=>p(y.text||y)+source(y)).join('')+relations(x.id)
}
function path(a,b){
 if(!a||!b||a===b||block(a,b))return '';
 let one=adj.get(a).find(r=>r.id===b);
 if(one){route=[a,b];return hint('已有直接联系')+row(a)+p(one.why||one.kind)+row(b)}
 for(let r of adj.get(a)){let s=adj.get(r.id).find(v=>v.id===b);if(s){route=[a,r.id,b];return hint('两条记录都连到这里')+row(a,r.why)+row(r.id,s.why,'共同节点')+row(b)+p('这是已有记录的交集，不能据此确定因果。')}}
 return p('未找到直接联系或共同节点。以下仅按文字匹配。')
}
function results(I){
 const rows=search(I);let title=I.contrast?'找不同的经历':I.rel?'找已有联系':'搜索记录';
 let terms=I.groups.map(a=>a[0]).slice(0,3);if(I.rel||I.contrast)terms=[];
 let out=hint(title+' · '+rows.length+' 条')+'<h1>'+esc(terms.join(' · ')||I.raw)+'</h1>';
 if(!rows.length)return out+p('已有记录里没有匹配。可以换个关键词，或从全部记录里找。');
 if(I.rel&&I.words.length>=2){const [a,b]=I.words.map(w=>search(interpret(w))[0]?.x.id);out+=a&&b&&a!==b?path(a,b):p('没有识别出两个不同的节点。下方为文字匹配。')}
 center=route[0]||rows[0].x.id; if(!route.length){const connected=neighbors(center).filter(r=>r.kind!=='路径片段');out+=hint('最匹配')+row(center,(I.contrast&&(rows[0].x.against||list(rows[0].x.exceptions)[0]))||rows[0].x.gist||rows[0].x.text||rows[0].x.short);out+=connected.length?h('与它相连')+connected.slice(0,2).map(r=>row(r.id,r.why,r.kind)).join(''):p('这条记录还没有标注联系。');}out+=(rows.length>1||route.length?h('文字匹配'):'')+rows.slice(route.length?0:1,limit).map(({x,t})=>{
 const key=t[0]||'',body=(I.contrast&&(x.against||list(x.exceptions)[0]))||x.body,at=body.indexOf(key),start=Math.max(0,at-20);
 let snippet=(start?'…':'')+body.slice(start,start+74)+(body.length>start+74?'…':'');
 return row(x.id,snippet,x.type+(key?' · '+key:''))}).join('');
 if(rows.length>limit)out+='<button id="more">再看 '+Math.min(12,rows.length-limit)+' 条</button>';
 marked=new Set(route.length?route:[center]);
 return out;
}
function render(next,save=true){
 if(save&&state.mode)stack.push({...state,scroll:article.scrollTop,open:[...article.querySelectorAll('details')].findIndex(d=>d.open),limit});state=next;limit=state.limit||12;selected=next.id||'';center=selected;route=[];marked=new Set();q.value=next.raw||'';$('#reset').hidden=!q.value;
 panel.hidden=!next.mode;document.body.classList.toggle('reading',!!next.mode);
 if(selected){marked.add(selected);for(const r of adj.get(selected))marked.add(r.id);article.innerHTML=detail(all.get(selected))}
 else if(next.mode==='search')article.innerHTML=results(interpret(next.raw));
 else if(next.mode==='all')article.innerHTML=hint('本地资料')+'<h1>全部记录</h1>'+[...new Set([...all.values()].map(x=>x.type))].map(t=>{let arr=[...all.values()].filter(x=>x.type===t);return '<details><summary>'+t+' · '+arr.length+'</summary>'+arr.map(x=>row(x.id,x.gist||x.theme)).join('')+'</details>'}).join('');
 else article.innerHTML='';
 if(next.open!=null&&next.mode==='all'){let el=article.querySelectorAll('details')[next.open];if(el)el.open=true}article.scrollTop=state.scroll||0;draw()
}
function reset(){stack=[];render({},false)}
function back(){if(stack.length)render(stack.pop(),false);else reset()}
function run(raw){if(!raw.trim())return reset();stack=[];render({mode:'search',raw:raw.trim()},false)}
$('#find').onsubmit=e=>{e.preventDefault();run(q.value);q.blur()};q.oninput=()=>$('#reset').hidden=!q.value;
$('#home').onclick=$('#close').onclick=$('#reset').onclick=reset;$('#back').onclick=back;$('#library').onclick=()=>render({mode:'all'});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.id)render({mode:'detail',id:b.dataset.id,raw:state.raw});if(b.dataset.query)run(b.dataset.query);if(b.id==='more')render({...state,limit:limit+12,scroll:article.scrollTop},false)});
document.onkeydown=e=>{if(e.key==='Escape')back();if(e.key==='/'&&document.activeElement!==q){e.preventDefault();q.focus()}};
const colors=['#85e9d8','#ffbf84','#a7b5ff','#f2a5bf','#7bd0ff'];
const layout=[[15,29],[42,12],[24,10],[9,57],[77,12],[55,30],[38,55],[19,79],[88,35],[72,82],[28,92],[57,89],[49,71],[87,66],[62,10],[90,89],[30,36],[68,52]];
const roots=[...lines,...beliefs],canvas=$('canvas'),ctx=canvas.getContext('2d'),box=$('#sky'),nodes=$('#nodes');
const labels=roots.length?roots:[...all.values()].slice(0,16);
function draw(){
 const w=box.clientWidth,H=box.clientHeight;if(!w||!H)return;
 const mobile=w<660,small=mobile||H<390,ratio=Math.min(2,devicePixelRatio),h=H-(small?50:65);
 canvas.width=w*ratio;canvas.height=H*ratio;ctx.scale(ratio,ratio);
 let seed=337;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const map=new Map(),fig=[],focus=new Set(marked);
 for(let id of marked)if(!labels.some(x=>x.id===id))for(let r of adj.get(id)||[])focus.add(r.id);
 let shown=labels;
 if(!panel.hidden&&w<770)shown=[...labels.filter(x=>focus.has(x.id)),...labels.filter(x=>!focus.has(x.id))];
 const cols=w<530?2:3,cap=Math.max(2,Math.floor(h/78)*cols);
 if(small)shown=shown.slice(0,cap);else if(shown.length>18)shown=shown.slice(0,18);
 function point(x,y,r,c,alpha=1){ctx.globalAlpha=alpha;ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
 function glow(x,y,r,c,a){let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,c+'00');ctx.fillStyle=g;ctx.globalAlpha=a;ctx.fillRect(x-r,y-r,2*r,2*r)}
 for(let j=0;j<w*H/490;j++)point(rand()*w,rand()*H,rand()**4*1.25+.28,'#b3deff',rand()*.56);
 const path=(a,b,tint,opacity,curve=0,width=1)=>{ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo((a.x+b.x)/2+curve,(a.y+b.y)/2-curve,b.x,b.y);ctx.strokeStyle=tint;ctx.globalAlpha=opacity;ctx.lineWidth=width;ctx.stroke()};
 function put(obj,x,y,c,r,tiny=false){const id=obj.id;map.set(id,{x,y,c});let on=focus.has(id),dim=focus.size&&!on;fig.push('<button data-id="'+esc(id)+'" aria-label="'+esc(obj.name||obj.title||id)+'" class="star '+(tiny?'tiny ':'')+(beliefs.includes(obj)?'core ':'')+(dim?'dim':on?'on':'')+'" style="left:'+x+'px;top:'+y+'px;--c:'+c+';--r:'+r+'px"><i></i><span>'+esc(obj.name||obj.title||id)+'</span></button>')}
 if(center){
 const compact=innerWidth<=760, mid=route.length===3?route[1]:center;
 const around=route.length?route.filter(id=>id!==mid):[...new Set(neighbors(mid).map(x=>x.id))].slice(0,compact?2:7);
 const anchor={x:w*.5,y:H*(compact?.35:.43)};
 glow(anchor.x,anchor.y,Math.min(w,H)*.31,colors[0],.26);put(all.get(mid),anchor.x,anchor.y,colors[0],18);
 around.forEach((id,i)=>{
 let t=2*Math.PI*i/around.length+(around.length===2?Math.PI:around.length===1?-Math.PI/2:-Math.PI/2);
 let a=compact?(i?.82:.18)*w:w*(.5+.35*Math.cos(t)),b=compact?H*.53:H*(.43+.32*Math.sin(t));
 let c=colors[i%4+1];path(anchor,{x:a,y:b},c,.76,16,1.4);glow(a,b,55,c,.16);put(all.get(id),a,b,c,11)
 });
 nodes.innerHTML=fig.join('');$('#caption').textContent=route.length?'记录里已有的联系':around.length?'点开相邻节点，继续回看':'暂未标注联系';box.inert=false;return;
 }
 shown.forEach((x,i)=>{
 let [u,v]=layout[i]||[10+rand()*80,12+rand()*75],m=Math.min(125,w*.13),a=m+(w-2*m)*(u-9)/81,b=12+v*h/100;
 if(small||labels.length<13||labels.length>18){let n=Math.min(shown.length,small?cols:Math.ceil(Math.sqrt(shown.length*1.7)));a=(.5+i%n)*w/n;b=6+(Math.floor(i/n)+.48)*h/Math.ceil(shown.length/n);if(n>1)b+=(i%2?1:-1)*9}
 const core=beliefs.includes(x),c=core?colors[beliefs.indexOf(x)%2]:colors[(i*3+2)%5];
 glow(a,b,core?132:81,c,core?.17:.10);put(x,a,b,c,core?22:11+rand()*5)
 });
 for(const e of edges){let a=map.get(e.a),b=map.get(e.b);if(!a||!b)continue;const active=focus.has(e.a)&&focus.has(e.b);let bend=(rand()-.5)*100;
 path(a,b,a.c,active?.96:focus.size?.11:.36,bend,active?1.9:1);
 if(!focus.size)path(a,b,b.c,.13,bend+14,.7)
 }
 if(roots.length)dots.forEach((x,i)=>{
 const anchor=map.get(x.attach?.line)||map.get(x.belief),angle=i*2.4,r=(small?24:37)+rand()*(small?44:80),a=anchor?anchor.x+Math.cos(angle)*r:24+rand()*(w-48),b=anchor?anchor.y+Math.sin(angle)*r*.7:20+rand()*h;
 const c=anchor?.c||'#92aac7',pos={x:Math.max(15,Math.min(w-15,a)),y:Math.max(14,Math.min(H-38,b))};
 const on=focus.has(x.id);
 if(anchor)path(pos,anchor,c,on?.85:.20,8,.7);
 if(!small&&![...map.values()].some(y=>Math.hypot(y.x-pos.x,y.y-pos.y)<21))put(x,pos.x,pos.y,c,on?9:4,true);
 else {map.set(x.id,{...pos,c});point(pos.x,pos.y,on?4:2,c,on?.95:.65)}
 });
 for(let x of list(D.pairs)){if(block(x.a,x.b))continue;let a=map.get(x.a),b=map.get(x.b);if(a&&b)path(a,b,'#b1d5fa',(focus.has(x.a)||focus.has(x.b))?.7:.15,23,.8)}
 nodes.innerHTML=fig.sort((a,b)=>Number(b.includes('tiny '))-Number(a.includes('tiny '))).join('');
 $('#caption').textContent=!shown.length?'暂无记录，完成自观后可在这里回看':shown.length<labels.length?'部分模式 · 在「全部记录」查看完整内容':focus.size?'亮起的是相关节点 · 点击查看原记录':'点亮一个节点，看看它和哪些经历相连';
 box.inert=!!state.mode&&innerWidth<=760;
}
$('#count').textContent=lines.length+' 条模式　·　'+dots.length+' 个记录点　·　本地离线';
let examples=['催促','道歉','认可','害怕','拒绝','生气','工作'].filter(k=>[...all.values()].some(x=>x.idx.includes(k))).slice(0,3);
if(!examples.length)examples=labels.slice(0,2).map(x=>x.title||x.name);
$('#examples').innerHTML=examples.length?'试试 '+examples.map(x=>'<button data-query="'+esc(x)+'">'+esc(x)+'</button>').join(''):'';
new ResizeObserver(draw).observe(box);reset();
})();
