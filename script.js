/* Migrante Pizza — landing franquicia
   Envío de leads.
   ------------------------------------------------------------------
   El formulario manda el lead directo al ERP de Alianzas
   (POST https://elsantuariobrands.lovable.app/api/public/captar-lead),
   el mismo endpoint público que usan las landings de Santas y Cheesy
   y el bot. La fuente es "landing-migrante" (marca Migrante) y su
   api_key identifica el origen; la llave va en el navegador porque
   el endpoint es público y solo identifica la fuente. El lead cae
   en leads_franquicia con crm='migrante' (módulo Migrante Leads).
   Si el POST falla, el formulario abre el correo del candidato con
   los datos listos para enviarse a franquicias@xbrands.mx.
   ------------------------------------------------------------------ */
(function () {
  "use strict";

  /* ---------- Header sólido al hacer scroll ---------- */
  var header = document.getElementById("siteHeader");
  function onScroll() {
    header.classList.toggle("scrolled", window.scrollY > 40);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Utilidades ---------- */
  function getDeviceId() {
    try {
      var id = localStorage.getItem("migrante_device_id");
      if (!id) {
        id = (window.crypto && crypto.randomUUID)
          ? crypto.randomUUID()
          : "dev-" + Date.now() + "-" + Math.random().toString(36).slice(2, 10);
        localStorage.setItem("migrante_device_id", id);
      }
      return id;
    } catch (e) {
      return "dev-" + Date.now();
    }
  }

  function getUtm() {
    var p = new URLSearchParams(window.location.search);
    return {
      utm_source: p.get("utm_source") || undefined,
      utm_medium: p.get("utm_medium") || undefined,
      utm_campaign: p.get("utm_campaign") || undefined,
      utm_content: p.get("utm_content") || undefined,
      utm_term: p.get("utm_term") || undefined,
      gclid: p.get("gclid") || undefined,
      fbclid: p.get("fbclid") || undefined,
      landing_page: window.location.href
    };
  }

  /* ---------- Formulario ---------- */
  var form = document.getElementById("leadForm");
  if (!form) return;

  var errorBox = document.getElementById("formError");
  var successBox = document.getElementById("formSuccess");
  var submitBtn = document.getElementById("submitBtn");

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = false;
    successBox.hidden = true;
  }
  function showSuccess(msg) {
    successBox.textContent = msg;
    successBox.hidden = false;
    errorBox.hidden = true;
  }
  function markInvalid(el, bad) {
    if (bad) el.setAttribute("aria-invalid", "true");
    else el.removeAttribute("aria-invalid");
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    errorBox.hidden = true;
    successBox.hidden = true;

    var nombre = document.getElementById("nombre");
    var whatsapp = document.getElementById("whatsapp");
    var email = document.getElementById("email");
    var ciudad = document.getElementById("ciudad");
    var estado = document.getElementById("estado");
    var privacidad = document.getElementById("privacidad");
    var honeypot = document.getElementById("website");

    // Honeypot: si un bot lo llenó, fingimos éxito y no enviamos nada.
    if (honeypot.value) {
      showSuccess("¡Gracias! Recibimos tus datos. El equipo de X Brands te contactará pronto.");
      form.reset();
      return;
    }

    var wa = whatsapp.value.replace(/\D/g, "");
    var bad = false;
    markInvalid(nombre, !(nombre.value.trim().length >= 3)); bad = bad || !(nombre.value.trim().length >= 3);
    markInvalid(whatsapp, wa.length !== 10); bad = bad || wa.length !== 10;
    markInvalid(email, !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())); bad = bad || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
    markInvalid(ciudad, !ciudad.value.trim()); bad = bad || !ciudad.value.trim();
    markInvalid(estado, !estado.value); bad = bad || !estado.value;

    if (bad) {
      showError("Revisa los campos marcados: nombre, WhatsApp de 10 dígitos, correo válido, ciudad y estado.");
      return;
    }
    if (!privacidad.checked) {
      showError("Para continuar, acepta el aviso de privacidad.");
      return;
    }

    var utm = getUtm();
    var erpPayload = {
      api_key: "9b9180044a0998aa087781931b0e2745cadb2e1f",
      marca: "Migrante",
      nombre_completo: nombre.value.trim(),
      telefono: wa,
      correo: email.value.trim(),
      ciudad_estado: ciudad.value.trim() + ", " + estado.value,
      consentimiento_privacidad: true,
      utm_source: utm.utm_source,
      utm_medium: utm.utm_medium,
      utm_campaign: utm.utm_campaign,
      utm_content: utm.utm_content,
      utm_term: utm.utm_term,
      landing_path: utm.landing_page,
      visitante_id: getDeviceId()
    };

    submitBtn.disabled = true;
    submitBtn.textContent = "Enviando…";

    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 8000);

    fetch("https://elsantuariobrands.lovable.app/api/public/captar-lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(erpPayload),
      signal: controller.signal
    })
      .then(function (res) {
        clearTimeout(timeout);
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json().catch(function () { return {}; });
      })
      .then(function () {
        showSuccess("¡Listo, " + erpPayload.nombre_completo.split(" ")[0] + "! Recibimos tus datos. El equipo de X Brands te contactará para la llamada de calificación.");
        form.reset();
      })
      .catch(function () {
        // Respaldo por correo si el ERP no responde.
        clearTimeout(timeout);
        var subject = "Quiero mi franquicia Migrante — " + nombre.value.trim() + " (" + ciudad.value.trim() + ", " + estado.value + ")";
        var body = [
          "Hola equipo X Brands,",
          "",
          "Quiero información de la franquicia Migrante (X Brands multimarca).",
          "",
          "Nombre: " + nombre.value.trim(),
          "WhatsApp: +52 " + wa,
          "Correo: " + email.value.trim(),
          "Ciudad: " + ciudad.value.trim(),
          "Estado: " + estado.value,
          "",
          "Me interesa la llamada de calificación para conocer las cifras del modelo.",
          "",
          "Enviado desde la landing de franquicia Migrante."
        ].join("\n");
        window.location.href =
          "mailto:franquicias@xbrands.mx?subject=" + encodeURIComponent(subject) +
          "&body=" + encodeURIComponent(body);
        showSuccess("Se abrió tu correo con los datos listos para enviar a franquicias@xbrands.mx. Solo presiona Enviar; el equipo de X Brands te contactará para la llamada de calificación.");
        form.reset();
      })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = "Quiero mi franquicia Migrante";
      });
  });
})();
