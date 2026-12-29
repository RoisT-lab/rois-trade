export function access({role,auth,activated}){
 const form=document.querySelector('#form'),hint=document.querySelector('#hint');
 const call=(op,data)=>auth('collector',{op,...data,practice:role==='practice'});
 form.autocomplete='on';
 const email='<label>Correo electrónico<input name="email" type="email" maxlength="254" autocomplete="username" required></label>';
 const password=(setup=false)=>'<label>'+(setup?'Crea una contraseña de 12 caracteres o más':'Contraseña')+'<input name="password" type="password" required minlength="12" maxlength="128" autocomplete="'+(setup?'new':'current')+'-password"></label>';
 const otp='<label>Código de tu aplicación de autenticación<input name="code" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" placeholder="6 dígitos" required></label>';
 function screen(title,fields,action,submit,other,go){
  hint.textContent=title;
  form.innerHTML=fields+'<button class="main-key" type="submit">'+action+'</button><p role="status"></p><button id="change" type="button">'+other+'</button>';
  const change=form.querySelector('#change'),button=form.querySelector('[type=submit]'),message=form.querySelector('[role=status]');
  change.onclick=go;
  form.onsubmit=async e=>{
   e.preventDefault();if(button.disabled)return;
   button.disabled=change.disabled=true;message.textContent='Verificando…';
   try{await submit(Object.fromEntries(new FormData(form)))}
   catch(err){message.textContent=err.name==='Error'?err.message:'No se pudo completar la solicitud. Revisa tu conexión.'}
   finally{button.disabled=change.disabled=false}
  };
 }
 function enter(result){form.replaceChildren();form.onsubmit=null;activated(result)}
 function login(){
  screen(role==='practice'?'Inicia sesión para practicar durante 15 minutos sin cargos.':'Entra a tu cuenta. Solo necesitas invitación para las subastas privadas.',email+password()+otp,'Iniciar sesión',async data=>enter(await call('login',data)),'Crear cuenta de coleccionista',signup);
 }
 function signup(){
  screen('Puedes registrarte sin invitación. Si ya recibiste una, usa ese mismo correo.',email,'Enviar código de verificación',async ({email})=>{
   const {ticket}=await call('register',{email});
   screen('Revisa tu correo y la carpeta de spam. El código de registro vence en 10 minutos.',
    '<label>Código del correo<input required name="code" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" autocomplete="one-time-code" placeholder="8 dígitos"></label>'+password(true)+'<label>Confirma la contraseña<input name="repeat" type="password" autocomplete="new-password" required></label>',
    'Vincular autenticador',async ({code,password,repeat})=>{
     if(password!==repeat)throw Error('Las contraseñas no coinciden.');
     const {toCanvas}=await import('./qr.js');
     const result=await call('begin',{email,ticket,password,code});
     screen('Añade ROIS Puja a tu autenticador. Escanea el QR o copia la clave y elige la opción basada en tiempo.',
      '<canvas aria-label="QR para vincular el autenticador"></canvas><label>Clave manual privada<input id="secret" readonly autocomplete="off"></label><button type="button" id="copy">Copiar clave</button><p>No compartas esta clave. Confirma en menos de 10 minutos.</p>'+otp,
      'Confirmar y entrar',async ({code})=>enter(await call('confirm',{email,ticket,password,code})),'Cancelar',login);
     const secret=form.querySelector('#secret'),copy=form.querySelector('#copy');secret.value=result.secret;
     copy.onclick=async()=>{try{await navigator.clipboard.writeText(secret.value);copy.textContent='Clave copiada'}catch{secret.select();copy.textContent='Selecciona Copiar'}};
     await toCanvas(form.querySelector('canvas'),result.uri,{width:210,margin:4});
     window.scrollTo(0,0);
    },'Volver al inicio de sesión',login);
  },'Ya tengo cuenta',login);
 }
 login();
}
