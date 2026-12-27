import {executiveViews} from './executive-map.js';

export const stages={
  idea:['Idea','Idea'],draft:['Borrador','Draft'],production:['En producción','In production'],
  ready:['Listo para publicar','Ready to publish'],published:['Publicado','Published']
};
const kinds={
  pillar:{table:'pillars',parent:null,labels:['Pilar','Pillar']},
  mother:{table:'mothers',parent:'pillar_id',labels:['Pieza madre','Source piece']},
  derivative:{table:'derivatives',parent:'mother_id',labels:['Derivado','Derivative']}
};
const clean=value=>typeof value==='string'?value.trim():'';
const formats={video:['Video','Video'],audio:['Audio','Audio'],image:['Imagen','Image'],
  text:['Texto o artículo','Text or article'],document:['Documento','Document'],other:['Otro','Other']};
export function editorialMedia(value){
  if(!value||value.length>2048||/[\s\\]/u.test(value)||!/^https:\/\//i.test(value))return null;
  let url;
  try{url=new URL(value);}catch{return null;}
  if(url.protocol!=='https:'||!url.hostname||url.username||url.password)return null;
  const segments=url.pathname.split('/').filter(Boolean);
  const youtube=['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname);
  const id=(url.hostname==='youtu.be'?segments[0]:youtube?
    (segments[0]==='watch'?url.searchParams.get('v'):['shorts','live','embed'].includes(segments[0])?segments[1]:null):null)??'';
  const videoId=/^[A-Za-z0-9_-]{11}$/.test(id)?id:null;
  return {href:url.href,videoId};
}
const formatOf=row=>row.media_kind||(editorialMedia(row.media_url)?.videoId||clean(row.channel).toLowerCase()==='tiktok'?'video':null);
export function contentPayload(kind,values){
  if(!Object.hasOwn(kinds,kind))throw Error('Invalid content type');
  const title=clean(values.title);
  if(!title||title.length>140)throw Error('Invalid title');
  if(kind==='pillar')return {title};
  const channel=clean(values.channel);
  if(!channel||channel.length>60||!Object.hasOwn(stages,values.status))throw Error('Invalid channel or status');
  const payload={title,channel,status:values.status};
  if(Object.hasOwn(values,'media_kind')){
    const format=clean(values.media_kind);
    if(format&&!Object.hasOwn(formats,format))throw Error('Invalid format');
    payload.media_kind=format||null;
  }
  if(Object.hasOwn(values,'media_url')){
    const url=clean(values.media_url), media=editorialMedia(url);
    if(url&&!media)throw Error('Invalid link');
    payload.media_url=media?.href??null;
  }
  return payload;
}
const make=(tag,text,className)=>{
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  if(className)el.className=className;
  return el;
};
const bucket=(rows,key)=>{
  const output=new Map();
  for(const row of rows){const list=output.get(row[key])??[];list.push(row);output.set(row[key],list);}
  return output;
};

export async function mountContentWeb(host,{t,auth}){
  const editorial=change=>auth('editorial',change||{read:true});
  const waiting=make('p',t('Cargando tu telaraña…','Loading your content web…'),'loading');
  waiting.setAttribute('role','status');host.replaceChildren(waiting);
  try{
    const state=await editorial();
    if(!host.isConnected)return;
    if(!state){waiting.textContent=t('Tu cuenta no tiene acceso a Telaraña de contenido.','Your account does not have access to Content Web.');return;}
    const compare=(a,b)=>a.title.localeCompare(b.title,t('es-MX','en-US'));
    const button=(title,action,cls)=>{
      const el=make('button',title,cls);el.type='button';el.addEventListener('click',action);return el;
    };
    const statusCaption=key=>Object.hasOwn(stages,key)?t(...stages[key]):'';
    const tag=(value,cls)=>make('span',value,cls);
    const feedback=make('p',null,'muted content-feedback');feedback.setAttribute('role','status');
    const label=(title,control)=>{const el=make('label',title);el.append(control);return el;};
    function edit(kind,{parentId,entry}={}){
      const spec=kinds[kind], dialog=make('dialog',null,'content-dialog'), title=make('h2',entry?t('Editar','Edit')+' · '+t(...spec.labels):t('Nueva entrada','New entry')+' · '+t(...spec.labels));
      title.id='content-dialog-title';dialog.setAttribute('aria-labelledby',title.id);
      const form=make('form');
      const name=make('input');name.name='title';name.required=true;name.maxLength=140;name.value=entry?.title??'';
      form.append(label(t('Título','Title'),name));
      if(spec.parent){
        const channel=make('input');channel.name='channel';channel.required=true;channel.maxLength=60;channel.value=entry?.channel??'';
        const list=make('datalist');list.id='content-channel-suggestions';channel.setAttribute('list',list.id);
        for(const item of ['YouTube','Instagram','Facebook','LinkedIn','TikTok','WhatsApp','Podcast','Web','Newsletter']){
          const option=make('option');option.value=item;list.append(option);
        }
        const status=make('select');status.name='status';status.required=true;
        for(const key of Object.keys(stages)){const option=make('option',statusCaption(key));option.value=key;status.append(option);}
        status.value=entry?.status??'idea';
        form.append(label(t('Canal','Channel'),channel),list,label(t('Estado','Status'),status));
        const format=make('select');format.name='media_kind';
        const none=make('option',t('Sin especificar','Not specified'));none.value='';format.append(none);
        for(const [key,captions] of Object.entries(formats)){const option=make('option',t(...captions));option.value=key;format.append(option);}
        format.value=entry?formatOf(entry)??'':'';
        const url=make('input');url.name='media_url';url.type='url';url.maxLength=2048;url.placeholder='https://…';url.value=entry?.media_url??'';
        form.append(label(t('Formato','Format'),format),label(t('Enlace de la pieza (opcional)','Content link (optional)'),url));
      }
      const message=make('p',null,'muted');message.setAttribute('role','alert');
      const actions=make('div',null,'actions');
      const save=make('button',t('Guardar','Save'),'primary');save.type='submit';
      const cancel=button(t('Cancelar','Cancel'),()=>dialog.close());
      actions.append(save,cancel);form.append(actions,message);dialog.append(title,form);
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      dialog.addEventListener('cancel',event=>{if(save.disabled)event.preventDefault();});
      let saving=false;
      form.addEventListener('submit',async event=>{
        event.preventDefault();if(saving)return;
        const values=Object.fromEntries(new FormData(form));
        try{contentPayload(kind,values);}catch(err){message.textContent=err.message==='Invalid link'?
          t('Usa un enlace válido que empiece con https://.','Use a valid link that starts with https://.'):
          t('Revisa los campos obligatorios.','Check the required fields.');return;}
        saving=true;save.disabled=true;cancel.disabled=true;message.textContent='';
        try{
          const record=await editorial({kind,values,parentId,id:entry?.id,revision:entry?.revision});
          if(!host.isConnected)return;
          const rows=state[spec.table];
          state[spec.table]=[...rows.filter(row=>row.id!==record.id),record];
          dialog.close();
          render([kind==='pillar'?record.id:null,parentId,entry?.id]);
          feedback.textContent=t('Cambios guardados.','Changes saved.');
        }catch{
          message.textContent=t('No se confirmó el guardado. Si otra sesión cambió la pieza, actualiza el panel y vuelve a intentarlo.','Changes were not confirmed. If another session edited this item, refresh and try again.');
        }finally{saving=false;save.disabled=false;cancel.disabled=false;}
      });
      host.append(dialog);dialog.showModal();name.focus();
    }
    function meta(row){
      const details=make('span',null,'content-meta');
      details.append(tag(row.channel,'content-channel'),tag(statusCaption(row.status),'content-status'));
      const format=formatOf(row);
      if(Object.hasOwn(formats,format))details.append(tag(t(...formats[format]),'content-channel'));
      return details;
    }
    function mediaControls(row){
      const media=editorialMedia(row.media_url);
      if(!media)return null;
      const panel=make('div',null,'cw-media');
      const links=make('div',null,'actions');
      const open=make('a',t('Abrir publicación','Open publication'));
      open.href=media.href;open.target='_blank';open.rel='noopener noreferrer';
      if(media.videoId){
        const play=button(t('Reproducir aquí','Play here'),()=>{
          const player=make('iframe');player.className='content-video';player.title=row.title;
          player.src='https://www.youtube-nocookie.com/embed/'+media.videoId+'?autoplay=1&playsinline=1';
          player.allow='autoplay; encrypted-media; picture-in-picture';player.allowFullscreen=true;
          player.referrerPolicy='strict-origin-when-cross-origin';
          panel.append(player);play.remove();player.focus();
        });
        links.append(play);
      }
      links.append(open);panel.append(links);
      return panel;
    }
    function render(openIds=[]){
      const open=new Set([...host.querySelectorAll('details[open]')].map(el=>el.dataset.entry));
      for(const id of openIds)if(id)open.add(id);
      const intro=make('div',null,'content-intro');
      const copy=make('div');
      copy.append(make('p',t('Pilar → Pieza madre → Derivados','Pillar → Source piece → Derivatives'),'eyebrow'),
        make('p',t('Organiza la producción por canal. Marcar una pieza como publicada sólo registra su estado; no la publica en redes.','Organize production by channel. Marking an item as published only records its status; it does not publish it online.'),'muted'));
      intro.append(copy,button(t('Nuevo pilar','New pillar'),()=>edit('pillar'),'primary'));
      const metrics=make('div',null,'content-metrics');
      for(const [key,es,en] of [['pillars','Pilares','Pillars'],['mothers','Piezas madre','Source pieces'],['derivatives','Derivados','Derivatives']]){
        const cell=make('div');cell.append(make('strong',String(state[key].length)),make('span',t(es,en)));metrics.append(cell);
      }
      const tree=make('div',null,'content-tree');
      if(!state.pillars.length)tree.append(make('p',t('Todavía no hay pilares. Crea uno para organizar tu primera pieza.','No pillars yet. Create one to organize your first item.'),'empty'));
      const mothers=bucket(state.mothers,'pillar_id'),derivatives=bucket(state.derivatives,'mother_id');
      for(const pillar of [...state.pillars].sort(compare)){
        const root=make('details',null,'content-pillar');
        root.dataset.entry=pillar.id;root.open=open.has(pillar.id);
        const summary=make('summary');summary.append(make('strong',pillar.title));
        const body=make('div',null,'content-branch');
        const actions=make('div',null,'actions');
        actions.append(button(t('Nueva pieza madre','New source piece'),()=>edit('mother',{parentId:pillar.id})),
          button(t('Editar pilar','Edit pillar'),()=>edit('pillar',{entry:pillar})));
        body.append(actions);
        const pieces=mothers.get(pillar.id)??[];
        if(!pieces.length)body.append(make('p',t('Sin piezas madre todavía.','No source pieces yet.'),'muted'));
        for(const mother of [...pieces].sort(compare)){
          const branch=make('details',null,'content-mother');branch.dataset.entry=mother.id;branch.open=open.has(mother.id);
          const heading=make('summary');heading.append(make('strong',mother.title),meta(mother));
          const children=make('div',null,'content-branch');
          const controls=make('div',null,'actions');
          controls.append(button(t('Nuevo derivado','New derivative'),()=>edit('derivative',{parentId:mother.id})),
            button(t('Editar pieza madre','Edit source piece'),()=>edit('mother',{entry:mother})));
          children.append(controls);
          const media=mediaControls(mother);if(media)children.append(media);
          const items=derivatives.get(mother.id)??[];
          if(!items.length)children.append(make('p',t('Sin derivados todavía.','No derivatives yet.'),'muted'));
          for(const item of [...items].sort(compare)){
            const row=make('div',null,'content-derivative');
            const info=make('div');info.append(make('strong',item.title),meta(item));
            const media=mediaControls(item);if(media)info.append(media);
            const change=button(t('Editar derivado','Edit derivative'),()=>edit('derivative',{entry:item}));
            change.setAttribute('aria-label',t('Editar derivado','Edit derivative')+': '+item.title);
            row.append(info,change);children.append(row);
          }
          branch.append(heading,children);body.append(branch);
        }
        root.append(summary,body);tree.append(root);
      }
      const roots=[...state.pillars].sort(compare).map(p=>({id:p.id,label:p.title}));
      const card=(row,parent)=>({id:row.id,parent,label:row.title,caption:row.channel,
        detail:[row.channel,statusCaption(row.status)].filter(Boolean).join(' · ')});
      const views=executiveViews(tree,{t,roots,rootLabel:t('Pilar','Pillar'),
        empty:t('Crea un pilar en la lista para ver sus conexiones.','Create a pillar in the list to see its connections.'),
        load:id=>{
          const root=roots.find(p=>p.id===id), pieces=[...(mothers.get(id)??[])].sort(compare);
          return {
            headers:[t('Pilar','Pillar'),t('Piezas madre','Source pieces'),t('Derivados','Derivatives')],
            empty:[null,t('Sin piezas madre','No source pieces'),t('Sin derivados','No derivatives')],
            levels:[[root],pieces.map(p=>card(p,id)),pieces.flatMap(p=>[...(derivatives.get(p.id)??[])].sort(compare).map(d=>card(d,p.id)))],
            initial:pieces[0]?.id??id
          };
        }});
      host.replaceChildren(intro,metrics,feedback,views);
    }
    render();
  }catch{
    if(host.isConnected){waiting.setAttribute('role','alert');waiting.textContent=t('No pudimos consultar la telaraña. Usa Actualizar para reintentar.','Could not load the content web. Use Refresh to try again.');}
  }
}
