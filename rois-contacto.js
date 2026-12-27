(() => {
 const field=document.querySelector('#motivo');
 const tips={invitacion:'¿Qué tipo de piezas te interesa coleccionar?',coleccion:'¿Qué pieza quieres presentar y en qué estado se encuentra?',compra:'¿En qué zona buscas y cuál es tu presupuesto?',venta:'¿Qué inmueble quieres vender y en qué zona se encuentra?',proyecto:'¿Qué proyecto representas y dónde se ubica?',soporte:'¿En qué paso necesitas ayuda?'};
 const param=new URLSearchParams(location.search).get('tipo');
 if(Object.hasOwn(tips,param))field.value=param;
 const update=()=>document.querySelector('#detalle').textContent=tips[field.value]+' *';
 field.onchange=update;update();
  document.querySelectorAll('form[data-application]').forEach(form => {
    const review = form.querySelector('[data-review]');
    // A changed field invalidates the previous draft, so stale details cannot be sent.
    form.addEventListener('input', event => {
      if (!review.contains(event.target)) review.hidden = true;
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const subject = 'ROIS TRADE | '+field.selectedOptions[0].textContent;
      const lines = [...form.querySelectorAll('[data-label]')].map(input => `${input.dataset.label}: ${(input===field?field.selectedOptions[0].textContent:input.value.trim()) || 'No indicado'}`);
      const body = `${subject}\n\n${lines.join('\n')}\n\nHe leído el aviso de privacidad y solicito contacto para evaluar mi solicitud.`;
      review.querySelector('textarea').value = body;
      review.querySelector('[data-mail]').href = `mailto:contacto@roistrade.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      review.querySelector('[data-copy-status]').textContent = '';
      review.hidden = false;
      review.focus();
    });
    form.querySelector('[data-copy]').addEventListener('click', async () => {
      const text = review.querySelector('textarea');
      try {
        await navigator.clipboard.writeText(text.value);
        review.querySelector('[data-copy-status]').textContent = 'Texto copiado. Pégalo en un correo a contacto@roistrade.com y envíalo.';
      } catch {
        text.focus(); text.select();
        review.querySelector('[data-copy-status]').textContent = 'Seleccionamos el texto. Cópialo y envíalo a contacto@roistrade.com desde tu correo.';
      }
    });
  });
})();
