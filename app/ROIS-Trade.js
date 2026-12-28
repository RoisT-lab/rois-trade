// ROIS TRADE · Widget de Scriptable para iPhone
const store='roistrade.widget.v1'
const url='https://roistrade.com/administracion/#actividad'
let key=Keychain.contains(store)?Keychain.get(store):''
if(!config.runsInWidget){
 const a=new Alert()
 a.title='ROIS TRADE'
 a.message='Pega la clave del widget desde Administración. Se guardará en el llavero del iPhone.'
 a.addSecureTextField('Clave del widget')
 a.addAction('Vincular')
 a.addCancelAction('Cancelar')
 if(await a.presentAlert()===0)key=a.textFieldValue(0).trim()
}
const w=new ListWidget()
w.backgroundColor=new Color('#0d192c')
w.setPadding(14,15,14,15)
w.url=url
const text=(s,size,color,bold=false)=>{
 const t=w.addText(String(s))
 t.font=bold?Font.boldSystemFont(size):Font.systemFont(size)
 t.textColor=new Color(color)
 t.lineLimit=1
 t.minimumScaleFactor=0.7
}
text('ROIS TRADE',12,'#94bdff',true)
w.addSpacer(6)
try{
 if(!/^[a-f0-9]{64}$/.test(key))throw Error('Configura el widget')
 const req=new Request('https://ljcfedyosstsnodrzcuy.supabase.co/functions/v1/rois-sales/widget')
 req.method='POST'
 req.headers={'Content-Type':'application/json','x-rois':key}
 req.body='{}'
 req.timeoutInterval=12
 const s=await req.loadJSON()
 if(!Number.isFinite(s.active))throw Error('Vuelve a vincular')
 if(!config.runsInWidget)Keychain.set(store,key)
 text(s.active+' en puja',22,'#ffffff',true)
 text(s.bids+' pujas · '+s.closed+' cierres en 24 h',13,'#d2def1')
 w.addSpacer(5)
 if(s.next){
  text('Próximo cierre',11,'#94bdff')
  const clock=w.addDate(new Date(s.next))
  clock.applyTimerStyle()
  clock.font=Font.semiboldSystemFont(15)
  clock.textColor=Color.white()
 }else text('Sin cierre pendiente',12,'#b1c6e3')
 w.addSpacer()
 const fmt=new DateFormatter()
 fmt.dateFormat='HH:mm'
 text('Datos de las '+fmt.string(new Date(s.now)),11,'#a0b5ce')
}catch(e){
 text('Sin datos actuales',15,'#ffffff',true)
 text('Revisa la conexión y la clave en Scriptable.',11,'#bfd1ea')
}
w.refreshAfterDate=new Date(Date.now()+15*60000)
Script.setWidget(w)
if(!config.runsInWidget)await w.presentMedium()
Script.complete()
