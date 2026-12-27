export function access({role,auth,activated,invite}){
 const form=document.querySelector('#form'),guest=role==='guest',priv=['admin','partner'].includes(role);
 form.innerHTML=`<h2>Llave de acceso</h2><p>Confirma con tu huella, rostro o desbloqueo del dispositivo. ROIS TRADE no recibe tus datos biométricos.</p>
 <button class="main-key" id="unlock" type="button">Entrar con mi llave</button>
 <details id="activate"><summary>${invite?'Activar invitación':'Primera vez · Crear llave'}</summary>
 <p>${invite?'Este enlace es personal. Activa la llave para el lote que te compartieron.':guest?'Abre el enlace de tu invitación. Si recibiste un código anterior, úsalo aquí una sola vez.':'Usa tu código actual para vincular la llave. Elige un dispositivo de confianza.'}</p>
 ${invite?'':'<label>Código de activación<input type="password" inputmode="numeric" autocomplete="off" name="pin" required></label>'}
 ${priv?'<details id="restore"><summary>Recuperar una llave perdida</summary><p>Selecciona el archivo de recuperación y escribe tu código original arriba. La nueva llave reemplazará la anterior.</p><input aria-label="Archivo de recuperación" type="file" name="backup"></details>':''}
 <button class="main-key" type="submit">Crear llave de acceso</button></details>
 <p id="feedback" role="status"></p>`;
 const get=s=>form.querySelector(s),msg=get('#feedback'),start=get('#unlock'),setup=get('#activate');
 if(invite){setup.open=true;start.hidden=true}
 if(!window.PublicKeyCredential||!window.SimpleWebAuthnBrowser){
  form.querySelectorAll('button').forEach(b=>b.disabled=true);
  msg.textContent='Abre este sitio en Safari, Chrome o Edge actualizado en un teléfono o equipo compatible con llaves de acceso.';return;
 }
 const {startRegistration,startAuthentication}=window.SimpleWebAuthnBrowser;
 let busy=false;
 async function run(register){
  if(busy)return;
  busy=true;form.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{
   msg.textContent='Preparando el acceso…';
   let restore;
   if(register&&get('#restore')?.open){
    const file=form.elements.backup.files[0];
    if(!file||file.size>256)throw Error('Selecciona tu archivo de recuperación.');
    restore=(await file.text()).trim();
   }
   const {id,registration,options}=await auth('keys',{action:register?'register':'options',role,pin:register?(invite||form.elements.pin.value):undefined,restore});
   let created;
   if(register){
    msg.textContent='Guarda la llave y confirma tu identidad para entrar.';
    created=await startRegistration({optionsJSON:registration});
    options.allowCredentials=[{id:created.id,type:'public-key'}];
   }
   msg.textContent='Confirma tu identidad en el dispositivo.';
   const assertion=await startAuthentication({optionsJSON:options});
   const result=await auth('keys',{action:'finish',id,role,registration:created,assertion});
   if(result.recovery){
    const file=URL.createObjectURL(new Blob([result.recovery],{type:'text/plain'}));
    form.innerHTML='<h2>Llave activada</h2><p>Guarda el archivo en un lugar seguro, separado de tu código original. Necesitarás ambos si pierdes la llave. El archivo solo está disponible ahora.</p><a class="main-key">Guardar recuperación</a><button type="button">Continuar al panel</button>';
    const a=get('a');a.href=file;a.download='ROIS-'+role+'-recuperacion.txt';
    get('button').onclick=()=>{URL.revokeObjectURL(file);form.replaceChildren();activated(result)};
   }else{form.reset();activated(result)}
  }catch(e){
   msg.textContent=e.name==='Error'?e.message:'No se completó la verificación. Usa la llave de este perfil en un dispositivo compatible y vuelve a intentarlo.';
  }finally{busy=false;form.querySelectorAll('button').forEach(b=>b.disabled=false)}
 }
 start.onclick=()=>run(false);
 form.onsubmit=e=>{e.preventDefault();run(true)};
}
