export function access({role,auth,invite,activated}){
 const form=document.querySelector('#form'),practice=role==='practice';
 const heading=document.querySelector('#hint');
 function show(mode,notice=''){
  const sending=mode==='email',pasting=mode==='paste';
  heading.textContent=practice?'Simulación individual de 15 minutos para coleccionistas invitados. Sin cargos.':
    sending?'Usa el correo al que ROIS TRADE envió tu invitación.':'El acceso es personal y está limitado a las invitaciones de tu correo.';
  form.innerHTML='<h2>'+(sending?'Acceso por correo':pasting?'Pegar enlace':'Invitación privada')+'</h2>'+
   (sending?'<label>Correo electrónico<input name="email" type="email" autocomplete="email" maxlength="254" required></label>':
   pasting?'<label>Enlace del correo<input name="link" type="url" autocomplete="off" spellcheck="false" required></label>':
   '<p>El enlace solo se puede usar una vez. Si prefieres entrar en la app instalada, copia el enlace del correo y pégalo en ROIS Puja antes de continuar.</p>')+
   '<button class="main-key" type="submit">'+(sending?'Solicitar enlace':'Entrar a ROIS Puja')+'</button>'+
   '<p id="feedback" role="status"></p><button type="button">'+(sending?'Pegar enlace':'Solicitar otro enlace')+'</button>';
  const msg=form.querySelector('#feedback'),btn=form.querySelector('[type=submit]'),other=form.querySelector('[type=button]');
  msg.textContent=notice;
  other.onclick=()=>show(sending?'paste':'email');
  form.onsubmit=async e=>{
   e.preventDefault();if(btn.disabled)return;
   btn.disabled=other.disabled=true;msg.textContent='Procesando…';
   try{
    if(sending){
     await auth('collector',{op:'request',email:form.elements.email.value.trim(),practice});
     msg.textContent='Si tienes una invitación vigente, recibirás un enlace. Revisa también el correo no deseado.';
     return;
    }
    let code=invite;
    if(pasting){
     const url=new URL(form.elements.link.value.trim());
     if(url.origin!=='https://roistrade.com'||url.pathname!=='/coleccionistas/')throw Error('Pega el enlace completo de ROIS Puja.');
     if((url.searchParams.get('modo')==='practica')!==practice)throw Error('Selecciona la pestaña de la invitación antes de pegar el enlace.');
     code=new URLSearchParams(url.hash.slice(1)).get('invitacion');
    }
    if(!/^[a-f0-9]{64}$/.test(code))throw Error('Revisa el enlace o solicita uno nuevo.');
    const result=await auth('collector',{op:'activate',code,practice});
    form.replaceChildren();activated(result);
   }catch(err){msg.textContent=err.name==='Error'?err.message:'No se pudo verificar la invitación. Intenta nuevamente.'}
   finally{btn.disabled=other.disabled=false}
  };
 }
 show(invite&&invite!=='old'?'open':'email',invite==='old'?'Tu enlace es anterior al acceso por correo. Solicita uno nuevo.':'');
}
