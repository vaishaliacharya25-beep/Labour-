const STORAGE_KEY = "serviceHubDataV1";

const workers = [
  { id: "w1", name: "Rahul Sharma", service: "Labour", phone: "+1-555-0181", rate: 22 },
  { id: "w2", name: "Sanjay Patel", service: "Plumber", phone: "+1-555-0182", rate: 35 },
  { id: "w3", name: "David Lee", service: "Electrician", phone: "+1-555-0183", rate: 40 },
  { id: "w4", name: "Alex Johnson", service: "Contractor", phone: "+1-555-0184", rate: 55 }
];

const seedData = {
  bookings: [
    {
      id: "B1001",
      customerName: "Emma Clark",
      phone: "+1-555-0120",
      address: "120 Lakeview St",
      service: "Plumber",
      workerId: "w2",
      date: "2026-02-28",
      notes: "Kitchen sink leakage",
      status: "Open",
      progress: 0,
      estimatedCost: 180,
      createdAt: new Date().toISOString()
    }
  ],
  contacts: [],
  payments: [
    {
      id: "P2001",
      bookingId: "B1001",
      amount: 50,
      method: "Cash",
      paidAt: new Date().toISOString()
    }
  ]
};

function getData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seedData));
    return structuredClone(seedData);
  }
  try {
    return JSON.parse(raw);
  } catch (_e) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seedData));
    return structuredClone(seedData);
  }
}

function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function uid(prefix) {
  return `${prefix}${Math.floor(1000 + Math.random() * 9000)}`;
}

function statusClass(status) {
  if (status === "Open") return "open";
  if (status === "In Progress") return "progress";
  return "done";
}

function workerById(id) {
  return workers.find((w) => w.id === id);
}

function bookingPaidAmount(data, bookingId) {
  return data.payments
    .filter((p) => p.bookingId === bookingId)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
}

function mountNav() {
  const nav = document.querySelector(".nav-links");
  if (!nav) return;
  const page = document.body.dataset.page;
  nav.querySelectorAll("a").forEach((a) => {
    if (a.dataset.page === page) a.classList.add("active");
  });
}

function mountHome() {
  if (document.body.dataset.page !== "home") return;
  const data = getData();
  const total = data.bookings.length;
  const active = data.bookings.filter((b) => b.status !== "Completed").length;
  const completed = data.bookings.filter((b) => b.status === "Completed").length;
  const totalRevenue = data.payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  document.querySelector("#metric-total").textContent = total;
  document.querySelector("#metric-active").textContent = active;
  document.querySelector("#metric-completed").textContent = completed;
  document.querySelector("#metric-revenue").textContent = `$${totalRevenue.toFixed(2)}`;

  const list = document.querySelector("#workers-list");
  list.innerHTML = workers
    .map(
      (w) => `
      <article class="card">
        <span class="service-tag">${w.service}</span>
        <h3>${w.name}</h3>
        <p>${w.phone}</p>
        <p>Rate: $${w.rate}/hour</p>
      </article>
    `
    )
    .join("");
}

function mountBooking() {
  if (document.body.dataset.page !== "booking") return;
  const data = getData();

  const serviceSelect = document.querySelector("#service");
  const workerSelect = document.querySelector("#workerId");
  const dateInput = document.querySelector("#date");

  function refreshWorkers(service) {
    const filtered = workers.filter((w) => w.service === service);
    workerSelect.innerHTML = filtered
      .map((w) => `<option value="${w.id}">${w.name} (${w.service})</option>`)
      .join("");
  }

  refreshWorkers(serviceSelect.value);
  serviceSelect.addEventListener("change", () => refreshWorkers(serviceSelect.value));
  dateInput.value = new Date().toISOString().split("T")[0];

  const form = document.querySelector("#booking-form");
  const msg = document.querySelector("#booking-msg");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const booking = {
      id: uid("B"),
      customerName: fd.get("customerName").toString().trim(),
      phone: fd.get("phone").toString().trim(),
      address: fd.get("address").toString().trim(),
      service: fd.get("service").toString(),
      workerId: fd.get("workerId").toString(),
      date: fd.get("date").toString(),
      notes: fd.get("notes").toString().trim(),
      status: "Open",
      progress: 0,
      estimatedCost: Number(fd.get("estimatedCost") || 0),
      createdAt: new Date().toISOString()
    };

    data.bookings.unshift(booking);
    saveData(data);

    msg.textContent = `Booking ${booking.id} created successfully.`;
    form.reset();
    serviceSelect.value = "Labour";
    refreshWorkers(serviceSelect.value);
    dateInput.value = new Date().toISOString().split("T")[0];
  });
}

function renderTrackingTable() {
  if (document.body.dataset.page !== "tracking") return;
  const data = getData();
  const tbody = document.querySelector("#tracking-rows");

  tbody.innerHTML = data.bookings
    .map((b) => {
      const worker = workerById(b.workerId);
      const paid = bookingPaidAmount(data, b.id);
      return `
      <tr>
        <td>${b.id}</td>
        <td>${b.customerName}</td>
        <td>${b.service}</td>
        <td>${worker ? worker.name : "-"}</td>
        <td><span class="badge ${statusClass(b.status)}">${b.status}</span></td>
        <td>${b.progress}%</td>
        <td>$${Number(b.estimatedCost).toFixed(2)}</td>
        <td>$${paid.toFixed(2)}</td>
        <td class="row-actions">
          <button data-act="progress" data-id="${b.id}" class="secondary">+20%</button>
          <button data-act="status" data-id="${b.id}">Next Status</button>
        </td>
      </tr>`;
    })
    .join("");

  tbody.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const act = btn.dataset.act;
      const target = data.bookings.find((x) => x.id === id);
      if (!target) return;

      if (act === "progress") {
        target.progress = Math.min(100, (target.progress || 0) + 20);
        if (target.progress === 100) target.status = "Completed";
      }

      if (act === "status") {
        if (target.status === "Open") target.status = "In Progress";
        else if (target.status === "In Progress") {
          target.status = "Completed";
          target.progress = 100;
        } else {
          target.status = "Open";
          target.progress = 0;
        }
      }

      saveData(data);
      renderTrackingTable();
    });
  });
}

function mountPayments() {
  if (document.body.dataset.page !== "payments") return;
  const data = getData();

  const bookingSelect = document.querySelector("#bookingId");
  bookingSelect.innerHTML = data.bookings
    .map((b) => `<option value="${b.id}">${b.id} - ${b.customerName} (${b.service})</option>`)
    .join("");

  const form = document.querySelector("#payment-form");
  const msg = document.querySelector("#payment-msg");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    data.payments.unshift({
      id: uid("P"),
      bookingId: fd.get("bookingId").toString(),
      amount: Number(fd.get("amount") || 0),
      method: fd.get("method").toString(),
      paidAt: new Date().toISOString()
    });
    saveData(data);
    msg.textContent = "Payment recorded.";
    form.reset();
    mountPaymentsTable();
  });

  mountPaymentsTable();
}

function mountPaymentsTable() {
  const data = getData();
  const tbody = document.querySelector("#payment-rows");
  if (!tbody) return;

  tbody.innerHTML = data.payments
    .map((p) => {
      const book = data.bookings.find((b) => b.id === p.bookingId);
      return `
      <tr>
        <td>${p.id}</td>
        <td>${p.bookingId}</td>
        <td>${book ? book.customerName : "-"}</td>
        <td>$${Number(p.amount).toFixed(2)}</td>
        <td>${p.method}</td>
        <td>${new Date(p.paidAt).toLocaleString()}</td>
      </tr>`;
    })
    .join("");
}

const CONTACT_LANG_KEY = "serviceHubContactLang";
const CONTACT_I18N = {
  en: {
    nav_home: "Home",
    nav_booking: "Book Service",
    nav_tracking: "Track Work",
    nav_payments: "Payments",
    nav_contact: "Contact",
    contact_tag: "24/7 Support Desk",
    contact_title: "Talk to our service team in your language",
    contact_subtitle:
      "Book help, ask questions, and get updates about labour, plumber, electrician, and contractor jobs.",
    language_label: "Language",
    avg_response: "Avg response: 30 minutes",
    form_title: "Contact Us",
    form_subtitle: "Send your request and our team will contact you quickly.",
    label_name: "Name",
    label_email: "Email",
    label_phone: "Phone",
    label_subject: "Subject",
    label_priority: "Priority",
    label_service: "Service Type",
    label_message: "Message",
    priority_low: "Low",
    priority_medium: "Medium",
    priority_high: "High",
    ph_name: "Your full name",
    ph_email: "name@email.com",
    ph_phone: "+1-555-0100",
    ph_subject: "Service query",
    ph_message: "Type your message",
    response_preview: "Expected response: 30 minutes",
    btn_send: "Send Message",
    quick_help: "Quick Help",
    phone_support: "Phone Support:",
    email_support: "Email:",
    hours_support: "Working Hours:",
    faq_title: "Common Questions",
    faq_q1: "How fast can I get a worker?",
    faq_a1: "Most bookings are assigned within 30 to 90 minutes based on your location.",
    faq_q2: "Can I track work progress?",
    faq_a2: "Yes, use the Track Work page to monitor status, progress, and completion.",
    faq_q3: "Do you provide payment history?",
    faq_a3: "Yes, every transaction is available in the Payments page for transparency.",
    recent_requests: "Recent Requests",
    footer_text: "ServiceHub - Dynamic service booking and tracking platform",
    msg_sent: "Message sent. Our team will contact you shortly.",
    no_requests: "No contact requests yet.",
    response_dynamic: "Expected response: {time}"
  },
  hi: {
    nav_home: "Home",
    nav_booking: "Seva Book Karein",
    nav_tracking: "Kaam Track Karein",
    nav_payments: "Bhugtan",
    nav_contact: "Sampark",
    contact_tag: "24/7 Sahayata Desk",
    contact_title: "Apni bhasha me hamari team se baat karein",
    contact_subtitle: "Labour, plumber, electrician aur contractor seva ke liye sampark karein.",
    language_label: "Bhasha",
    avg_response: "Ausat jawab: 30 minute",
    form_title: "Humse Sampark Karein",
    form_subtitle: "Apni request bhejein, team jaldi sampark karegi.",
    label_name: "Naam",
    label_email: "Email",
    label_phone: "Phone",
    label_subject: "Vishay",
    label_priority: "Prathmikta",
    label_service: "Seva Prakar",
    label_message: "Sandesh",
    priority_low: "Kam",
    priority_medium: "Madhyam",
    priority_high: "Uchch",
    ph_name: "Apna poora naam",
    ph_email: "name@email.com",
    ph_phone: "+1-555-0100",
    ph_subject: "Seva sambandhi prashn",
    ph_message: "Apna sandesh likhein",
    response_preview: "Anumanit jawab: 30 minute",
    btn_send: "Sandesh Bhejein",
    quick_help: "Turant Sahayata",
    phone_support: "Phone Sahayata:",
    email_support: "Email:",
    hours_support: "Karya Samay:",
    faq_title: "Samanya Prashn",
    faq_q1: "Mujhe worker kitni jaldi mil sakta hai?",
    faq_a1: "Adhikansh booking 30 se 90 minute me assign ho jati hai.",
    faq_q2: "Kya main kaam ki progress track kar sakta hun?",
    faq_a2: "Haan, Track Work page par status aur progress dekh sakte hain.",
    faq_q3: "Kya payment history milti hai?",
    faq_a3: "Haan, sabhi transaction Payments page par milenge.",
    recent_requests: "Haal ki Requests",
    footer_text: "ServiceHub - Dynamic seva booking aur tracking platform",
    msg_sent: "Sandesh bhej diya gaya. Team jaldi sampark karegi.",
    no_requests: "Abhi tak koi contact request nahi hai.",
    response_dynamic: "Anumanit jawab: {time}"
  },
  es: {
    nav_home: "Inicio",
    nav_booking: "Reservar Servicio",
    nav_tracking: "Seguimiento",
    nav_payments: "Pagos",
    nav_contact: "Contacto",
    contact_tag: "Soporte 24/7",
    contact_title: "Habla con nuestro equipo en tu idioma",
    contact_subtitle:
      "Solicita ayuda y recibe actualizaciones para servicios de mano de obra, plomeria, electricidad y contratista.",
    language_label: "Idioma",
    avg_response: "Respuesta media: 30 minutos",
    form_title: "Contactanos",
    form_subtitle: "Envia tu solicitud y nuestro equipo te respondera pronto.",
    label_name: "Nombre",
    label_email: "Correo",
    label_phone: "Telefono",
    label_subject: "Asunto",
    label_priority: "Prioridad",
    label_service: "Tipo de Servicio",
    label_message: "Mensaje",
    priority_low: "Baja",
    priority_medium: "Media",
    priority_high: "Alta",
    ph_name: "Tu nombre completo",
    ph_email: "name@email.com",
    ph_phone: "+1-555-0100",
    ph_subject: "Consulta de servicio",
    ph_message: "Escribe tu mensaje",
    response_preview: "Respuesta esperada: 30 minutos",
    btn_send: "Enviar Mensaje",
    quick_help: "Ayuda Rapida",
    phone_support: "Soporte telefonico:",
    email_support: "Correo:",
    hours_support: "Horario:",
    faq_title: "Preguntas Frecuentes",
    faq_q1: "Que tan rapido puedo obtener un trabajador?",
    faq_a1: "La mayoria de servicios se asignan entre 30 y 90 minutos segun tu ubicacion.",
    faq_q2: "Puedo seguir el progreso del trabajo?",
    faq_a2: "Si, usa la pagina de seguimiento para ver estado y progreso.",
    faq_q3: "Ofrecen historial de pagos?",
    faq_a3: "Si, cada transaccion aparece en la pagina de Pagos.",
    recent_requests: "Solicitudes Recientes",
    footer_text: "ServiceHub - Plataforma dinamica de reservas y seguimiento",
    msg_sent: "Mensaje enviado. Nuestro equipo te contactara pronto.",
    no_requests: "Aun no hay solicitudes de contacto.",
    response_dynamic: "Respuesta esperada: {time}"
  },
  fr: {
    nav_home: "Accueil",
    nav_booking: "Reserver Service",
    nav_tracking: "Suivi Travaux",
    nav_payments: "Paiements",
    nav_contact: "Contact",
    contact_tag: "Support 24/7",
    contact_title: "Parlez avec notre equipe dans votre langue",
    contact_subtitle:
      "Demandez de l'aide et suivez les services de main d'oeuvre, plomberie, electricite et entrepreneur.",
    language_label: "Langue",
    avg_response: "Reponse moyenne: 30 minutes",
    form_title: "Contactez-nous",
    form_subtitle: "Envoyez votre demande et notre equipe vous repond rapidement.",
    label_name: "Nom",
    label_email: "Email",
    label_phone: "Telephone",
    label_subject: "Sujet",
    label_priority: "Priorite",
    label_service: "Type de Service",
    label_message: "Message",
    priority_low: "Faible",
    priority_medium: "Moyenne",
    priority_high: "Haute",
    ph_name: "Votre nom complet",
    ph_email: "name@email.com",
    ph_phone: "+1-555-0100",
    ph_subject: "Question de service",
    ph_message: "Ecrivez votre message",
    response_preview: "Reponse attendue: 30 minutes",
    btn_send: "Envoyer le Message",
    quick_help: "Aide Rapide",
    phone_support: "Support telephone:",
    email_support: "Email:",
    hours_support: "Horaires:",
    faq_title: "Questions Frequentes",
    faq_q1: "En combien de temps puis-je obtenir un technicien ?",
    faq_a1: "La plupart des demandes sont affectees entre 30 et 90 minutes selon la zone.",
    faq_q2: "Puis-je suivre l'avancement du travail ?",
    faq_a2: "Oui, utilisez la page de suivi pour voir le statut et la progression.",
    faq_q3: "Fournissez-vous l'historique des paiements ?",
    faq_a3: "Oui, chaque transaction est disponible dans la page Paiements.",
    recent_requests: "Demandes Recentes",
    footer_text: "ServiceHub - Plateforme dynamique de reservation et de suivi",
    msg_sent: "Message envoye. Notre equipe vous contactera rapidement.",
    no_requests: "Aucune demande de contact pour le moment.",
    response_dynamic: "Reponse attendue: {time}"
  }
};

function contactText(lang, key) {
  return (CONTACT_I18N[lang] && CONTACT_I18N[lang][key]) || CONTACT_I18N.en[key] || "";
}

function formatText(template, vars) {
  return template.replace(/\{(\w+)\}/g, (_m, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : ""
  );
}

function currentContactLang() {
  return localStorage.getItem(CONTACT_LANG_KEY) || "en";
}

function updateResponsePreview(lang, priorityValue) {
  const preview = document.querySelector("#response-preview");
  if (!preview) return;
  const responseTimes = {
    low: "2 hours",
    medium: "30 minutes",
    high: "10 minutes"
  };
  const template = contactText(lang, "response_dynamic");
  preview.textContent = formatText(template, {
    time: responseTimes[priorityValue] || responseTimes.medium
  });
}

function applyContactLanguage(lang) {
  const safeLang = CONTACT_I18N[lang] ? lang : "en";
  document.documentElement.lang = safeLang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = contactText(safeLang, el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.setAttribute("placeholder", contactText(safeLang, el.dataset.i18nPlaceholder));
  });
  localStorage.setItem(CONTACT_LANG_KEY, safeLang);

  const priority = document.querySelector("#priority");
  if (priority) updateResponsePreview(safeLang, priority.value);
}

function mountContact() {
  if (document.body.dataset.page !== "contact") return;
  const data = getData();
  const form = document.querySelector("#contact-form");
  const msg = document.querySelector("#contact-msg");
  const languageSelect = document.querySelector("#language-select");
  const messageInput = document.querySelector("#message");
  const messageCount = document.querySelector("#message-count");
  const priority = document.querySelector("#priority");

  function updateMessageCount() {
    const len = messageInput.value.length;
    const max = Number(messageInput.getAttribute("maxlength") || 320);
    messageCount.textContent = `${len} / ${max}`;
  }

  const savedLang = currentContactLang();
  languageSelect.value = CONTACT_I18N[savedLang] ? savedLang : "en";
  applyContactLanguage(languageSelect.value);
  renderContactHistory(languageSelect.value);
  priority.value = "medium";
  updateResponsePreview(languageSelect.value, priority.value);
  updateMessageCount();

  messageInput.addEventListener("input", updateMessageCount);
  priority.addEventListener("change", () => updateResponsePreview(languageSelect.value, priority.value));
  languageSelect.addEventListener("change", () => {
    applyContactLanguage(languageSelect.value);
    renderContactHistory(languageSelect.value);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    data.contacts.unshift({
      id: uid("C"),
      name: fd.get("name").toString().trim(),
      email: fd.get("email").toString().trim(),
      phone: fd.get("phone").toString().trim(),
      subject: fd.get("subject").toString().trim(),
      priority: fd.get("priority").toString().trim(),
      serviceType: fd.get("serviceType").toString().trim(),
      message: fd.get("message").toString().trim(),
      submittedAt: new Date().toISOString()
    });
    saveData(data);
    msg.textContent = contactText(languageSelect.value, "msg_sent");
    form.reset();
    priority.value = "medium";
    updateMessageCount();
    updateResponsePreview(languageSelect.value, priority.value);
    renderContactHistory(languageSelect.value);
  });
}

function renderContactHistory(lang = currentContactLang()) {
  const data = getData();
  const wrap = document.querySelector("#contact-history");
  if (!wrap) return;

  if (data.contacts.length === 0) {
    wrap.innerHTML = `<p class="msg">${contactText(lang, "no_requests")}</p>`;
    return;
  }

  const localeMap = { en: "en-US", hi: "hi-IN", es: "es-ES", fr: "fr-FR" };
  const locale = localeMap[lang] || "en-US";

  wrap.innerHTML = data.contacts
    .slice(0, 5)
    .map(
      (c) => `
      <article class="card">
        <h3>${c.subject}</h3>
        <p><strong>${c.name}</strong> (${c.email})</p>
        <p><span class="badge">${c.serviceType || "-"}</span> <span class="badge">${c.priority || "-"}</span></p>
        <p>${c.message}</p>
        <p class="msg">${new Date(c.submittedAt).toLocaleString(locale)}</p>
      </article>`
    )
    .join("");
}

function init() {
  mountNav();
  mountHome();
  mountBooking();
  renderTrackingTable();
  mountPayments();
  mountContact();
}

document.addEventListener("DOMContentLoaded", init);
