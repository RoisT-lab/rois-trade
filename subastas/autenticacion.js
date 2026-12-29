import {toCanvas} from './qr.js';
export function adminGate({auth,activated}){
 const form=document.querySelector('#form');
 form.autocomplete='on';
 document.querySelector('#hint').textContent='Usa tu contraseña y el código de seis dígitos de tu aplicación de autenticación.';
 const otp='<label>Código de la aplicación<input name="code" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required></label>';
 const bind=(mode,body,button,submit)=>{
  form.innerHTML='<h2>'+mode+'</h2>'+body+'<button type="submit" class="main-key">'+button+'</button><p id="feedback" role="status"></p>';
  const btn=form.querySelector('button'),feedback=form.querySelector('#feedback');
  form.onsubmit=async e=>{
   e.preventDefault();if(btn.disabled)return;
   btn.disabled=true;feedback.textContent='Verificando…';
   try{await submit(Object.fromEntries(new FormData(form)))}
   catch(err){feedback.textContent=err.message;btn.disabled=false}
  };
 };
 function option(text,fn){
  const b=document.createElement('button');b.type='button';b.textContent=text;
  b.onclick=()=>{if(!form.querySelector('[type=submit]')?.disabled)fn()};form.append(b);
 }
 function enter(result){
  form.reset();form.replaceChildren();form.onsubmit=null;
  if(!result.recovery){activated(result);return}
  form.innerHTML='<h2>Aplicación vinculada</h2><p>Guarda el archivo de recuperación por separado. Si pierdes tu teléfono, podrás vincular otra app con el archivo y tu contraseña. Solo se muestra ahora.</p><a class="main-key" download="ROIS-recuperacion.txt">Guardar recuperación</a>';
  const url=URL.createObjectURL(new Blob([result.recovery],{type:'text/plain'}));
  form.querySelector('a').href=url;
  option('Continuar al panel',()=>{URL.revokeObjectURL(url);form.replaceChildren();activated(result)});
 }
 function show(action='login'){
  const initial=action==='begin',login=action==='login';
  const pass='<input type="hidden" autocomplete="username" value="Administración"><label>'+(initial?'Crea tu contraseña (mínimo 12 caracteres)':'Contraseña')+'<input name="password" type="password" minlength="12" maxlength="128" autocomplete="'+(initial?'new':'current')+'-password" required></label>';
  const setup=initial?'<label>Clave de activación de un solo uso<input name="activation" type="password" autocomplete="off" required></label>':'<label>Archivo de recuperación<input type="file" name="backup" required></label>';
  bind(login?'Entrar al panel':initial?'Configurar mi app':'Recuperar acceso',login?pass+otp:setup+pass+(initial?'<label>Confirma tu contraseña<input name="repeat" type="password" autocomplete="new-password" required></label>':''),login?'Entrar':'Vincular aplicación',async values=>{
   const password=values.password;
   if(login)return enter(await auth('authenticator',{action,password,code:values.code}));
   if(initial&&password!==values.repeat)throw Error('Las contraseñas no coinciden.');
   if(!initial&&values.backup.size>256)throw Error('Elige el archivo de recuperación de ROIS TRADE.');
   const activation=initial?values.activation.trim():(await values.backup.text()).trim();
   const data=await auth('authenticator',{action,password,activation});
   bind('Verifica tu aplicación','<p>Añade una cuenta en tu app de autenticación. Escanea el QR o copia la clave manual y selecciona el modo basado en tiempo.</p><canvas aria-label="QR de configuración" style="display:block;max-width:100%;height:auto;margin:auto"></canvas><label>Clave manual privada<input readonly id="secret" autocomplete="off"></label><button type="button" id="copy">Copiar clave manual</button><p>No compartas esta clave. Confirma en menos de 10 minutos.</p>'+otp,'Confirmar y entrar',async ({code})=>enter(await auth('authenticator',{action:'confirm',password,code,ticket:data.ticket})));
   const input=form.querySelector('#secret');input.value=data.secret;
   form.querySelector('#copy').onclick=async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(input.value);b.textContent='Clave copiada'}catch{input.select();b.textContent='Selecciona Copiar'}};
   option('Cancelar',()=>show());
   await toCanvas(form.querySelector('canvas'),data.uri,{width:228,margin:4});
   form.scrollIntoView({block:'start'});
  });
  if(login){option('Primera vez · Configurar mi app',()=>show('begin'));option('Perdí mi teléfono',()=>show('restore'));
   const help=document.createElement('details');
   help.innerHTML='<summary>Ayuda de acceso</summary>';
   help.append(...form.querySelectorAll('button[type=button]'));form.append(help);
  }
  else option('Volver al inicio de sesión',()=>show());
 }
 show();
}
