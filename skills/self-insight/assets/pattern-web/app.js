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
const roots=[...lines,...beliefs],canvas=$('canvas'),ctx=canvas.getContext('2d'),box=$('#sky'),nodes=$('#nodes');
const labels=roots.length?roots:[...all.values()].slice(0,16);
// Orbit geometry is decoration. Only saved edges connect individual records.
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const spin=$('#spin'),origin=$('#origin'),controls=$('#motion');
let angle=0,tilt=0,phase=0,clock=0,paused=reduce.matches,grab=null,stillUntil=0,hot='',frame=0,drawOrb=null,last=0,targets=[];
function motionLabel(){
 spin.textContent=paused?'▷ 继续转动':'Ⅱ 暂停转动';
 spin.setAttribute('aria-pressed',String(paused))
}
function animate(now){
 frame=0;
 if(!drawOrb||document.hidden)return;
 const dt=Math.min(.07,(now-last)/1000);
 if(dt<.032){frame=requestAnimationFrame(animate);return}
 last=now;
 if(!paused&&!grab&&!hot&&now>stillUntil&&document.activeElement!==q&&!nodes.contains(document.activeElement)){
  phase+=dt*.235;clock+=dt;drawOrb()
 }
 if(!paused)frame=requestAnimationFrame(animate)
}
function wake(){if(!frame&&drawOrb&&!paused)frame=requestAnimationFrame(animate)}
function toggle(){angle+=Math.sin(phase)*.31;phase=0;paused=!paused;motionLabel();wake()}
spin.onclick=toggle;
origin.onclick=()=>{angle=tilt=phase=0;stillUntil=performance.now()+1400;drawOrb?.()};
reduce.onchange=()=>{paused=reduce.matches;motionLabel();wake()};
document.addEventListener('visibilitychange',wake);
function over(id){if(id===hot)return;hot=id;drawOrb?.()}
function near(e){
 const rect=box.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
 let best=null,dist=e.pointerType==='touch'?24:18;
 for(const a of targets){let d=Math.hypot(x-a.x,y-a.y)-(a.major?6:0);if(d<dist){best=a;dist=d}}
 return best?.id||''
}
box.addEventListener('pointerdown',e=>{
 if(!drawOrb||e.button!==0||!e.isPrimary||e.target.closest('#motion'))return;
 grab={x:e.clientX,y:e.clientY,a:angle,b:tilt,id:e.pointerId,target:e.target.closest('[data-id]')?.dataset.id||near(e)}
});
box.addEventListener('pointermove',e=>{
 if(!drawOrb)return;
 if(grab&&e.pointerId===grab.id){
  let dx=e.clientX-grab.x,dy=e.clientY-grab.y;
  if(Math.hypot(dx,dy)>5||grab.drag){
   if(!grab.drag){box.setPointerCapture(e.pointerId);grab.drag=true;box.classList.add('turning');hot=''}
   angle=grab.a+dx/Math.min(260,box.clientWidth*.42);tilt=Math.max(-1.3,Math.min(1.3,grab.b+dy/220));drawOrb()
  }
 }else if(e.pointerType!=='touch'){
  stillUntil=performance.now()+900;
  over(e.target.closest('[data-id]')?.dataset.id||near(e))
 }
});
function release(e){
 if(!grab||grab.id!==e.pointerId)return;
 const g=grab;grab=null;box.classList.remove('turning');stillUntil=performance.now()+2200;
 if(g.drag){box.dataset.drag='1';setTimeout(()=>delete box.dataset.drag,0);drawOrb?.()}
 else if(e.type==='pointerup'&&g.target&&!e.target.closest('button')&&drawOrb){
  render({mode:'detail',id:g.target})
 }
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])box.addEventListener(type,release);
box.addEventListener('pointerleave',e=>{if(!grab)over('');else if(!grab.drag)grab=null});
box.addEventListener('click',e=>{if(box.dataset.drag)e.stopPropagation()},true);
nodes.addEventListener('focusin',e=>{if(drawOrb)over(e.target.dataset.id||'')});
nodes.addEventListener('focusout',()=>{if(drawOrb)over('')});
function orbit(w,H,rand,point,glow){
 const tau=Math.PI*2,cos=Math.cos,sin=Math.sin,phone=w<740;
 const cx=w/2,cy=(H-47)*.5,R=Math.max(35,Math.min((H-66)*.434,w*(phone?.405:.273)));
 box.classList.add('orbit');controls.hidden=false;motionLabel();
 const caption=$('#caption');caption.textContent=phone?'拖动旋转 · 轻点查看':'拖动旋转　·　点选星点或名称';
 const palette=['#95c6dc','#9ed6c9','#b7b2d6','#a0b6d1'];
 const field=document.createElement('canvas');field.width=canvas.width;field.height=canvas.height;
 const fog=(x,y,r,c,a)=>glow(cx+x*R,cy+y*R,r*R,c,a);
 fog(-.56,-.31,1.7,'#508398',.105);fog(.74,.2,1.67,'#746c9d',.115);
 fog(0,0,1.26,'#38597c',.32);
 const rim=ctx.createRadialGradient(cx,cy,0,cx,cy,R*1.12);
 for(const [at,col] of [[0,'#0c1727df'],[.65,'#15293cbd'],[.82,'#28445aad'],[.88,'#5377927c'],[.893,'#b5d9e795'],[.90,'#6396b634'],[1,'#233e5b00']])rim.addColorStop(at,col);
 ctx.globalAlpha=1;ctx.fillStyle=rim;ctx.fillRect(0,0,w,H);
 for(let i=0;i<w*H/1300;i++){
  const x=rand()*w,y=rand()*H,size=.2+rand()**6*1.1;
  point(x,y,size,'#d2eaff',rand()*.64);
  if(i%79===0)glow(x,y,4,'#74cfff',.20)
 }
 // The equatorial dust belt is projected as a set of tilted ellipses.
 function belt(t,r){return [cx+R*r*(cos(t)*.955+sin(t)*.074),cy+R*r*(-cos(t)*.296+sin(t)*.239)]}
 for(let i=0;i<870;i++){
  let t=rand()*tau,r=1.49+(rand()-.5)*(.09+rand()**3*.6),[x,y]=belt(t,r);
  if(sin(t)<0&&Math.hypot(x-cx,y-cy)<R)continue;
  point(x,y+(rand()-.5)*R*.04,.2+rand()*.8,x<cx?'#a3c5d4':'#c7c3dd',.05+rand()*.32)
 }
 for(let j of [1.32,1.46,1.51,1.75]){
  ctx.beginPath();ctx.ellipse(cx,cy,R*j,R*j*.25,-.3,-.85,Math.PI+.85);ctx.strokeStyle='#a3bed6';ctx.globalAlpha=j===1.51?.45:.17;ctx.lineWidth=.75;ctx.stroke()
 }
 field.getContext('2d').drawImage(canvas,0,0);
 let cloud=[];
 for(let i=0;i<310;i++){
  let y=rand()*2-1,a=rand()*tau,r=Math.sqrt(1-y*y)*(.985+rand()*.025);
  cloud.push([r*cos(a),y,r*sin(a),.32+rand()**3*.85])
 }
 const anchors=new Map(),subjects=labels.filter(x=>!beliefs.includes(x));
 const add=(item,x,y,z,c,core=false)=>anchors.set(item.id,{item,x,y,z,c,core});
 subjects.forEach((x,i)=>{
  let side=i%2?1:-1,k=Math.floor(i/2),n=Math.ceil((subjects.length-i%2)/2),y=((k+.5)/n-.5)*1.82;
  const lon=side*(k%2?.54:1.15)+(k%3-.8)*.12,rad=Math.sqrt(1-y*y)*.97;
  add(x,sin(lon)*rad,y,cos(lon)*rad,palette[(i+Math.floor(i/2))%4])
 });
 beliefs.forEach((x,i)=>add(x,i%2?.24:-.24,i%2?.23:-.19,.16,i%2?'#edce9f':'#abdfd0',true));
 const satellites=[];
 for(const x of roots.length?dots:[]){
  const a=anchors.get(x.attach?.line)||anchors.get(x.belief);
  const t=rand()*tau,y=rand()*2-1,r=Math.sqrt(1-y*y),scale=a?.22+rand()*.14:.98;
  satellites.push({item:x,x:(a?.x||0)+r*cos(t)*scale,y:(a?.y||0)+y*scale,z:(a?.z||0)+r*sin(t)*scale,c:a?.c||'#88bfff',a})
 }
 const major=[...anchors.values()],links=edges.filter(e=>anchors.has(e.a)&&anchors.has(e.b));
 const byDot=new Map(satellites.map(x=>[x.item.id,x]));
 nodes.innerHTML=major.map(a=>'<button class="orbitName" data-id="'+esc(a.item.id)+'" style="--tone:'+a.c+'">'+esc(a.item.name||a.item.title)+'</button>').join('')+'<div id="tip" hidden></div>';
 const tip=$('#tip');major.forEach((a,i)=>a.el=nodes.children[i]);
 function stroke(x,y,u,v,c,alpha,l=.8){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=c;ctx.globalAlpha=alpha;ctx.lineWidth=l;ctx.stroke()
 }
 let order=0;
 drawOrb=()=>{
  // Replace every pixel, including transparent ones, to prevent glow accumulation.
  ctx.save();
  ctx.resetTransform();
  ctx.globalAlpha=1;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(field,0,0);
  ctx.restore();
  const t=angle+.31*sin(phase),ca=cos(t),sa=sin(t),cb=cos(tilt),sb=sin(tilt);
  targets=[];
  function project(a){
   const x=a.x*ca+a.z*sa,z=a.z*ca-a.x*sa;
   a.depth=z*cb-a.y*sb;
   a.X=cx+(a.core?a.x+.035*sa:x)*R;a.Y=cy+(a.core?a.y+.035*sb:a.y*cb+z*sb)*R;
   targets.push({id:a.item.id,x:a.X,y:a.Y,major:!!a.el})
  }
  major.forEach(project);satellites.forEach(project);
  for(const [x,y,z,s] of cloud){
   const u=x*ca+z*sa,v=z*ca-x*sa,d=v*cb-y*sb;
   
   point(cx+R*u,cy+R*(y*cb+v*sb),s*.75,'#d2e2eb',d<0?.08:.17+.15*d)
  }
  for(let j=0;j<3;j++){
   const t=clock*(.24+j*.037)+j*2.1;
   for(let i=0;i<35;i++){const [x,y]=belt(t-i*.006,j===1?1.32:1.51);if(sin(t)<0&&Math.hypot(x-cx,y-cy)<R)continue;
    if(!i)glow(x,y,10,'#abd6e8',.65);point(x,y,i?.98:2.25,'#e1ffff',1-i/35)}
  }
  for(const x of list(D.pairs)){
   let a=byDot.get(x.a),b=byDot.get(x.b);
   if(a&&b&&!block(x.a,x.b))stroke(a.X,a.Y,b.X,b.Y,'#a0bfff',.22)
  }
  for(const a of satellites){
   const on=a.item.id===hot||a.a?.item.id===hot;
   if(a.a)stroke(a.X,a.Y,a.a.X,a.a.Y,a.c,on?.86:.17);
   point(a.X,a.Y,on?3.2:1.45+.55*a.depth,a.c,on?1:.65+.25*a.depth);
   if(on)glow(a.X,a.Y,9,a.c,.38)
  }
  links.forEach((e,i)=>{
   const a=anchors.get(e.a),b=anchors.get(e.b),on=hot===e.a||hot===e.b;
   const mx=(a.X+b.X)*.5+(b.Y-a.Y)*.16,my=(a.Y+b.Y)*.5+(a.X-b.X)*.16;
   ctx.beginPath();ctx.moveTo(a.X,a.Y);ctx.quadraticCurveTo(mx,my,b.X,b.Y);
   ctx.globalAlpha=on?.98:hot?.09:.34;ctx.lineWidth=on?1.65:.85;ctx.strokeStyle=a.c;ctx.stroke();
   if(i%4===0||on){
    let v=(i*.318+clock*.19)%1,u=1-v,x=u*u*a.X+2*u*v*mx+v*v*b.X,y=u*u*a.Y+2*u*v*my+v*v*b.Y;
    glow(x,y,6,a.c,.75);point(x,y,1.3,'#fff',.96)
   }
  });
  const layout=()=>{order=angle;
   const sorted=major.filter(a=>!a.core).sort((a,b)=>a.X-b.X);
   for(let s of [-1,1]){
    const half=Math.ceil(sorted.length/2),group=(s<0?sorted.slice(0,half):sorted.slice(half)).sort((a,b)=>a.Y-b.Y);
    group.forEach((a,i)=>{a.side=s;a.slot=(i+.5)/group.length})
   }
  };
  if(!major[0]?.slot||Math.abs(order-angle)>.42||grab?.drag)layout();
  for(const a of major){
   let core=a.core,on=hot===a.item.id,size=(core?8:4.5)+a.depth*1.15+(on?2:0);
   glow(a.X,a.Y,size*4.4,a.c,on?.78:.41);point(a.X,a.Y,size,a.c,1);point(a.X,a.Y,size*.56,'#fff',1);
   ctx.strokeStyle=a.c;ctx.globalAlpha=.64;ctx.lineWidth=1;ctx.beginPath();ctx.arc(a.X,a.Y,size+4+sin(clock*1.55+a.y)*1.5,0,tau);ctx.stroke();
   let el=a.el;
   el.classList.toggle('lit',on);
   el.classList.toggle('nearby',!!hot&&!on&&adj.get(hot)?.some(r=>r.id===a.item.id));
   if(core||phone){
    el.classList.toggle('coreName',core);
    if(phone&&!core){
     const side=a.side,count=Math.min(4,Math.max(1,Math.floor((H-60)/92))),idx=Math.floor(a.slot*Math.ceil(subjects.length/2));
     const show=idx<count*2&&idx%2===0;
     el.hidden=!show&&!on;if(el.hidden)continue;
     const yy=show?cy+(idx/2-(count-1)/2)*Math.min(165,(H-56)/count):a.Y;
     el.style.left=(side<0?8:w-8)+'px';el.style.top=yy+'px';el.style.transform=side<0?'translateY(-50%)':'translate(-100%,-50%)';
     stroke(a.X,a.Y,side<0?50:w-50,yy,a.c,on?.88:.32)
    }else{
     el.style.left=a.X+'px';el.style.top=(a.Y+14)+'px';el.style.transform='translateX(-50%)'
    }
   }else{
    const v=(a.slot-.5)*2,yy=cy+v*R*1.09,xx=cx+a.side*Math.min(w*.5-(w<960?164:198),R*(1.52-.43*v*v));
    el.style.top=yy+'px';el.style.left=xx+'px';el.style.transform=a.side<0?'translate(-100%,-50%)':'translateY(-50%)';
    const end=xx-a.side*6;
    ctx.beginPath();ctx.moveTo(a.X,a.Y);ctx.lineTo(end-a.side*24,yy);ctx.lineTo(end,yy);ctx.strokeStyle=a.c;ctx.lineWidth=on?1.5:.8;ctx.globalAlpha=on?.95:.46;ctx.stroke();point(end,yy,2.4,a.c,.9)
   }
  }
  const dot=byDot.get(hot);tip.hidden=!dot;
  if(dot){tip.textContent=dot.item.title;tip.style.left=Math.max(95,Math.min(w-95,dot.X))+'px';tip.style.top=Math.max(2,dot.Y-46)+'px'}
  box.style.cursor=hot?'pointer':'grab';
 };
 drawOrb();wake()
}

function draw(){
 drawOrb=null;controls.hidden=true;box.classList.remove("orbit");box.style.cursor="";hot="";targets=[];
 const w=box.clientWidth,H=box.clientHeight;if(!w||!H)return;
 const mobile=w<660,small=mobile||H<390,ratio=Math.min(2,devicePixelRatio),h=H-(small?50:65);
 canvas.width=w*ratio;canvas.height=H*ratio;ctx.scale(ratio,ratio);
 let seed=337;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 if(!center&&labels.length&&panel.hidden){orbit(w,H,rand,point,glow);return}
 const map=new Map(),fig=[],focus=new Set(marked);
 for(let id of marked)if(!labels.some(x=>x.id===id))for(let r of adj.get(id)||[])focus.add(r.id);
 let shown=labels;
 if(!panel.hidden&&w<770)shown=[...labels.filter(x=>focus.has(x.id)),...labels.filter(x=>!focus.has(x.id))];
 const cols=w<530?2:3,cap=Math.max(2,Math.floor(h/78)*cols);
 if(small)shown=shown.slice(0,cap);else if(shown.length>18)shown=shown.slice(0,18);
 function point(x,y,r,c,alpha=1){ctx.globalAlpha=alpha;ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
 function glow(x,y,r,c,a){let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,c+'00');ctx.fillStyle=g;ctx.globalAlpha=a;ctx.fillRect(x-r,y-r,2*r,2*r)}
 for(let j=0;j<w*H/1300;j++)point(rand()*w,rand()*H,rand()**4*1.25+.28,'#b3deff',rand()*.56);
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
 nodes.replaceChildren();$("#caption").textContent=labels.length?"":"暂无记录，完成自观后可在这里回看";
}
$('#count').textContent=lines.length+' 条模式　·　'+dots.length+' 个记录点　·　本地离线';
let examples=['催促','道歉','认可','害怕','拒绝','生气','工作'].filter(k=>[...all.values()].some(x=>x.idx.includes(k))).slice(0,3);
if(!examples.length)examples=labels.slice(0,2).map(x=>x.title||x.name);
$('#examples').innerHTML=examples.length?'试试 '+examples.map(x=>'<button data-query="'+esc(x)+'">'+esc(x)+'</button>').join(''):'';
new ResizeObserver(draw).observe(box);reset();
})();

