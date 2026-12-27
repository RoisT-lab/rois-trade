const ns='http://www.w3.org/2000/svg';
const make=(tag,text,cls)=>{
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  if(cls)el.className=cls;
  return el;
};

export function mapBranch(nodes,selection){
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const path=[], lit=new Set();
  for(let item=byId.get(selection);item&&!lit.has(item.id);item=byId.get(item.parent)){
    path.unshift(item);lit.add(item.id);
  }
  for(const item of nodes)if(item.parent===selection)lit.add(item.id);
  return {path,lit};
}

function graph(model,t){
  const el=make('div',null,'em-graph');
  const stage=make('div',null,'em-stage'), columns=make('div',null,'em-columns');
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('class','em-wires');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  stage.append(svg,columns);
  const inspector=make('div',null,'em-inspector');
  inspector.setAttribute('aria-live','polite');inspector.setAttribute('aria-atomic','true');
  el.append(stage,inspector);
  const flat=model.levels.flat(), buttons=new Map();
  let selected=model.initial??model.levels[0][0].id, pulseUntil=0, redrawTimer, drawnWidth=0;

  function draw(pulse=false){
    if(!stage.isConnected||!stage.offsetWidth)return;
    const {lit}=mapBranch(flat,selected), marks=[], energy=[];
    const vertical=getComputedStyle(columns).gridTemplateColumns.split(' ').length===1;
    const origin=stage.getBoundingClientRect();
    drawnWidth=origin.width;
    const left=origin.left+stage.clientLeft, top=origin.top+stage.clientTop;
    for(const item of flat){
      const a=buttons.get(item.parent)?.getBoundingClientRect(),b=buttons.get(item.id)?.getBoundingClientRect();
      if(!a||!b)continue;
      const x=(vertical?a.left+a.width/2:a.right)-left,y=(vertical?a.bottom:a.top+a.height/2)-top;
      const x2=(vertical?b.left+b.width/2:b.left)-left,y2=(vertical?b.top:b.top+b.height/2)-top;
      const k=vertical?(y+y2)/2:(x+x2)/2;
      const d=vertical?`M${x} ${y} C${x} ${k} ${x2} ${k} ${x2} ${y2}`:`M${x} ${y} C${k} ${y} ${k} ${y2} ${x2} ${y2}`;
      const visible=lit.has(item.id)&&lit.has(item.parent);
      const wire=document.createElementNS(ns,'path');
      wire.setAttribute('d',d);
      if(visible)wire.setAttribute('class','em-active');
      const terminal=document.createElementNS(ns,'circle');
      terminal.setAttribute('cx',x2);terminal.setAttribute('cy',y2);terminal.setAttribute('r',visible?'2.4':'1.5');
      if(visible)terminal.setAttribute('class','em-terminal');
      marks.push(wire,terminal);
      if(pulse&&visible){
        const trace=document.createElementNS(ns,'path');
        trace.setAttribute('d',d);trace.setAttribute('pathLength','100');trace.setAttribute('class','em-pulse');
        trace.style.setProperty('--em-delay',model.levels[2].includes(item)?'150ms':'0ms');
        energy.push(trace);
      }
    }
    svg.replaceChildren(...marks,...energy);
  }

  function render(animate=false,focus=false){
    const {path,lit}=mapBranch(flat,selected);
    const item=path.at(-1);
    if(!item)return;
    buttons.clear();columns.replaceChildren();
    model.levels.forEach((level,index)=>{
      const col=make('section',null,'em-column'), nodes=make('div',null,'em-nodes');
      const filtered=index===2&&model.focusLeaves?level.filter(n=>n.parent===path[1]?.id):level;
      if(!filtered.length)nodes.append(make('p',model.empty?.[index]||t('Sin conexiones','No connections'),'em-empty'));
      for(const entry of filtered){
        const btn=make('button',null,'em-node');btn.type='button';
        btn.setAttribute('aria-pressed',String(entry.id===selected));btn.dataset.lit=String(lit.has(entry.id));
        btn.append(make('span',entry.label),make('small',entry.caption));
        btn.addEventListener('click',()=>{
          const restoreFocus=document.activeElement===btn;
          selected=entry.id;render(true,restoreFocus);
        });
        buttons.set(entry.id,btn);nodes.append(btn);
      }
      col.append(make('h3',model.headers[index]),nodes);columns.append(col);
    });
    const trail=make('p',path.slice(0,-1).map(n=>n.label).join(' / '),'em-trail');
    inspector.replaceChildren(trail,make('h3',item.label));
    if(item.detail)inspector.append(make('p',item.detail,'em-value'));
    if(item.rows?.length){
      const fields=make('dl',null,'em-fields');
      for(const [label,value] of item.rows){
        const row=make('div');row.append(make('dt',label),make('dd',value));fields.append(row);
      }
      inspector.append(fields);
    }
    if(animate)pulseUntil=performance.now()+920;
    draw(animate);
    if(focus)buttons.get(selected)?.focus({preventScroll:true});
  }
  render();
  const observer=new ResizeObserver(()=>{
    clearTimeout(redrawTimer);
    if(stage.getBoundingClientRect().width!==drawnWidth){pulseUntil=0;draw();return;}
    const delay=pulseUntil-performance.now();
    if(delay>0)redrawTimer=setTimeout(draw,delay);
    else draw();
  });
  observer.observe(stage);
  const removal=new MutationObserver(()=>{if(!el.isConnected)dispose();});
  // Observe only removal of views, not the connector updates inside the graph.
  const adminRoot=document.getElementById('root');
  if(adminRoot)removal.observe(adminRoot,{childList:true,subtree:true});
  function dispose(){clearTimeout(redrawTimer);observer.disconnect();removal.disconnect();}
  return {el,dispose};
}

export function executiveViews(list,{t,roots,rootLabel,load,empty}){
  const view=make('div',null,'em-wrap'), tools=make('div',null,'em-tools');
  const map=make('div');map.hidden=true;
  const group=make('div',null,'em-switch');group.setAttribute('role','group');
  group.setAttribute('aria-label',t('Vista del módulo','Module view'));
  const listBtn=make('button',t('Lista','List')), mapBtn=make('button',t('Mapa ejecutivo','Executive map'));
  listBtn.type=mapBtn.type='button';
  listBtn.setAttribute('aria-pressed','true');mapBtn.setAttribute('aria-pressed','false');
  group.append(listBtn,mapBtn);tools.append(group);view.append(tools,list,map);
  let current=roots[0]?.id, ticket=0, mounted;
  async function show(){
    const seq=++ticket;
    mounted?.dispose();mounted=undefined;
    map.replaceChildren();
    if(!roots.length){map.append(make('p',empty,'empty'));return;}
    if(roots.length>1){
      const label=make('label',rootLabel,'em-picker'), select=make('select');
      for(const root of roots){const option=make('option',root.label);option.value=root.id;select.append(option);}
      select.value=current;select.addEventListener('change',()=>{current=select.value;show();map.querySelector('select')?.focus();});
      label.append(select);map.append(label);
    }
    const holder=make('div'), waiting=make('p',t('Cargando conexiones…','Loading connections…'),'loading');
    waiting.setAttribute('role','status');holder.append(waiting);map.append(holder);
    try{
      const model=await load(current);
      if(seq!==ticket||!view.isConnected)return;
      mounted=graph(model,t);holder.replaceChildren(mounted.el);
    }catch{
      if(seq!==ticket||!view.isConnected)return;
      waiting.textContent=t('No pudimos mostrar el mapa.','We could not display the map.');
      waiting.setAttribute('role','alert');
      const retry=make('button',t('Reintentar','Try again'));retry.type='button';retry.addEventListener('click',show);holder.append(retry);
    }
  }
  listBtn.addEventListener('click',()=>{
    if(map.hidden)return;
    ticket++;mounted?.dispose();mounted=undefined;map.replaceChildren();map.hidden=true;list.hidden=false;
    listBtn.setAttribute('aria-pressed','true');mapBtn.setAttribute('aria-pressed','false');
  });
  mapBtn.addEventListener('click',()=>{
    if(!map.hidden)return;
    map.hidden=false;list.hidden=true;listBtn.setAttribute('aria-pressed','false');mapBtn.setAttribute('aria-pressed','true');show();
  });
  return view;
}
