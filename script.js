/* Migrante Pizza — landing franquicia
   Envío de leads.
   ------------------------------------------------------------------
   El endpoint replica el de la landing de Santas Alitas
   (POST /api/submit-lead, mismo payload LeadInput), que en ese
   proyecto vive en su propio api-server: guarda el lead y lo
   reenvía al CRM HERO con la clave en servidor (nunca en el
   navegador). Este sitio es estático y NO tiene api-server, así
   que el POST solo funciona si detrás de esta landing se conecta
   el mismo api-server. Si el POST falla, el formulario abre el
   correo del candidato con los datos listos para enviarse a
   franquicias@xbrands.mx (el lead queda etiquetado como
   Migrante / "X Brands (multimarca)" en el asunto y el cuerpo).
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

  function territorioDe(estado) {
    if (estado === "Ciudad de México") return "CDMX";
    if (estado === "Estado de México") return "EDOMEX";
    return "FUERA";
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

    var payload = {
      nombre: nombre.value.trim(),
      whatsapp: wa,
      codigoPais: "52",
      email: email.value.trim(),
      ciudad: ciudad.value.trim(),
      territorio: territorioDe(estado.value),
      estado: estado.value,
      deviceId: getDeviceId(),
      consentimientoPrivacidad: true,
      consentimientoMarketing: false,
      answers: [
        {
          questionId: 0,
          questionText: "Marca de interés",
          answerId: "migrante",
          answerText: "Migrante — X Brands (multimarca)"
        }
      ],
      atribucion: getUtm()
    };

    submitBtn.disabled = true;
    submitBtn.textContent = "Enviando…";

    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 8000);

    fetch("/api/submit-lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal
    })
      .then(function (res) {
        clearTimeout(timeout);
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json().catch(function () { return {}; });
      })
      .then(function () {
        showSuccess("¡Listo, " + payload.nombre.split(" ")[0] + "! Recibimos tus datos. El equipo de X Brands te contactará para la llamada de calificación.");
        form.reset();
      })
      .catch(function () {
        // Sin api-server detrás de este sitio estático: respaldo por correo.
        clearTimeout(timeout);
        var subject = "Quiero mi franquicia Migrante — " + payload.nombre + " (" + payload.ciudad + ", " + payload.estado + ")";
        var body = [
          "Hola equipo X Brands,",
          "",
          "Quiero información de la franquicia Migrante (X Brands multimarca).",
          "",
          "Nombre: " + payload.nombre,
          "WhatsApp: +52 " + payload.whatsapp,
          "Correo: " + payload.email,
          "Ciudad: " + payload.ciudad,
          "Estado: " + payload.estado,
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
