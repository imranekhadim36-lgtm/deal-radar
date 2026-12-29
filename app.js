
const SERVER_URL = "https://deal-radar-server.imrane-khadim36.workers.dev";
const KEY = "deal-radar-v2";

const $ = (selector) => document.querySelector(selector);

function money(value) {
  return Number(value).toLocaleString("fr-FR", {
    style: "currency",
    currency: "EUR"
  });
}

function numberValue(id) {
  return Number($(id)?.value);
}

function showMessage(element, message, type = "info") {
  element.textContent = message;
  element.dataset.type = type;
}

async function api(path, options = {}) {
  const response = await fetch(`${SERVER_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error("Réponse invalide du serveur.");
  }

  if (!response.ok) {
    throw new Error(data.error || "Erreur du serveur.");
  }

  return data;
}

// PARAMÈTRES DE L'APPLICATION

function loadSettings() {
  let saved = {};

  try {
    saved = JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    saved = {};
  }

  const defaults = {
    budget: 100,
    minProfit: 10,
    minRoi: 30,
    category: "all",
    brands: "",
    reminders: true,
    bigAlerts: true
  };

  const settings = { ...defaults, ...saved };

  for (const id of ["budget", "minProfit", "minRoi", "category", "brands"]) {
    const element = $(`#${id}`);
    if (element && settings[id] !== undefined) {
      element.value = settings[id];
    }
  }

  for (const id of ["reminders", "bigAlerts"]) {
    const element = $(`#${id}`);
    if (element) element.checked = Boolean(settings[id]);
  }

  return settings;
}

function saveSettings() {
  const settings = {};

  for (const id of ["budget", "minProfit", "minRoi", "category", "brands"]) {
    const element = $(`#${id}`);
    if (element) settings[id] = element.value;
  }

  for (const id of ["reminders", "bigAlerts"]) {
    const element = $(`#${id}`);
    if (element) settings[id] = element.checked;
  }

  localStorage.setItem(KEY, JSON.stringify(settings));

  const feedback = $("#feedback");
  if (feedback) {
    showMessage(feedback, "Paramètres enregistrés.", "success");
  }
}

$("#save")?.addEventListener("click", saveSettings);

// ÉTAT DU SERVEUR

const serverPanel = document.createElement("section");
serverPanel.className = "panel";
serverPanel.innerHTML = `
  <h2>Connexion au moteur</h2>
  <p id="serverStatus">Vérification du serveur...</p>
  <button id="serverRetry" type="button">Vérifier à nouveau</button>
`;

const main = $("main");

if (main) {
  const feedback = $("#feedback");

  if (feedback) {
    feedback.parentNode.insertBefore(serverPanel, feedback.nextSibling);
  } else {
    main.appendChild(serverPanel);
  }
}

async function checkServer() {
  const status = $("#serverStatus");
  if (!status) return;

  status.textContent = "Connexion en cours...";

  try {
    const data = await api("/api/status");

    status.textContent =
      `Serveur : ${data.server} | Analyse : ${data.analysis} | ` +
      `Scoring : ${data.scoring} | Catalogue : ${data.catalog} | ` +
      `Recherche Vinted : ${data.vintedSearch} | ` +
      `Comparaison des prix : ${data.priceComparison} | ` +
      `Notifications : ${data.notifications}`;

  } catch (error) {
    status.textContent = `Connexion impossible : ${error.message}`;
  }
}

$("#serverRetry")?.addEventListener("click", checkServer);
checkServer();

// CALCULATEUR ET SCORING

const analysisPanel = document.createElement("section");
analysisPanel.className = "panel";
analysisPanel.innerHTML = `
  <h2>Analyse d'une opportunité</h2>
  <p>Renseigne les informations de l'annonce pour calculer sa rentabilité et obtenir un score indicatif.</p>

  <label for="drCategory">Catégorie</label>
  <select id="drCategory">
    <option value="sneakers">Sneakers</option>
    <option value="vetements">Vêtements</option>
  </select>

  <label for="drBrand">Marque</label>
  <select id="drBrand">
    <option value="">Chargement du catalogue...</option>
  </select>

  <label for="drCondition">État de l'article</label>
  <select id="drCondition">
    <option value="neuf">Neuf</option>
    <option value="excellent" selected>Excellent</option>
    <option value="tres_bon">Très bon</option>
    <option value="bon">Bon</option>
    <option value="acceptable">Acceptable</option>
  </select>

  <label for="drBuy">Prix d'achat (€)</label>
  <input id="drBuy" type="number" min="0.01" step="0.01" value="20">

  <label for="drSell">Prix de revente estimé (€)</label>
  <input id="drSell" type="number" min="0.01" step="0.01" value="60">

  <label for="drShipping">Frais de livraison (€)</label>
  <input id="drShipping" type="number" min="0" step="0.01" value="3">

  <label for="drFees">Frais de plateforme (€)</label>
  <input id="drFees" type="number" min="0" step="0.01" value="2">

  <label for="drOther">Autres frais (€)</label>
  <input id="drOther" type="number" min="0" step="0.01" value="0">

  <hr>

  <h3>Estimations provisoires</h3>
  <p>Ces deux valeurs sont manuelles pour le moment. Elles ne sont pas calculées à partir des ventes réelles.</p>

  <label for="drConfidence">Fiabilité de ton estimation : <span id="drConfidenceValue">50</span>/100</label>
  <input id="drConfidence" type="range" min="0" max="100" value="50">

  <label for="drDemand">Demande estimée : <span id="drDemandValue">50</span>/100</label>
  <input id="drDemand" type="range" min="0" max="100" value="50">

  <button id="drAnalyze" type="button">Analyser l'opportunité</button>
  <div id="drResult" aria-live="polite"></div>
`;

if (main) {
  main.appendChild(analysisPanel);
}

const categorySelect = $("#drCategory");
const brandSelect = $("#drBrand");

let catalog = null;

async function loadCatalog() {
  try {
    const data = await api("/api/catalog");

    if (!data.success || !data.categories) {
      throw new Error("Catalogue indisponible.");
    }

    catalog = data.categories;
    updateBrands();

  } catch (error) {
    brandSelect.innerHTML = "";
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Catalogue indisponible";
    brandSelect.appendChild(option);

    showMessage($("#drResult"), error.message, "error");
  }
}

function updateBrands() {
  if (!catalog || !brandSelect) return;

  const category = categorySelect.value;
  const brands = catalog[category] || [];

  brandSelect.innerHTML = "";

  for (const brand of brands) {
    const option = document.createElement("option");
    option.value = brand;
    option.textContent = brand;
    brandSelect.appendChild(option);
  }
}

categorySelect?.addEventListener("change", updateBrands);

$("#drConfidence")?.addEventListener("input", (event) => {
  $("#drConfidenceValue").textContent = event.target.value;
});

$("#drDemand")?.addEventListener("input", (event) => {
  $("#drDemandValue").textContent = event.target.value;
});

function resultLine(label, value) {
  const p = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = `${label} : `;
  p.append(strong, document.createTextNode(value));
  return p;
}

function displayScore(data) {
  const result = $("#drResult");
  result.innerHTML = "";

  const heading = document.createElement("h3");
  heading.textContent = `${data.score}/100 — ${data.verdict}`;
  result.appendChild(heading);

  result.appendChild(resultLine(
    "Marge nette estimée",
    money(data.financial.netProfit)
  ));

  result.appendChild(resultLine(
    "Coût total",
    money(data.financial.totalCost)
  ));

  result.appendChild(resultLine(
    "ROI",
    `${data.financial.roi} %`
  ));

  const breakdownTitle = document.createElement("h4");
  breakdownTitle.textContent = "Détail du score";
  result.appendChild(breakdownTitle);

  const labels = {
    profit: "Rentabilité",
    roi: "Retour sur investissement",
    confidence: "Fiabilité estimée",
    demand: "Demande estimée",
    condition: "État de l'article"
  };

  for (const [key, label] of Object.entries(labels)) {
    result.appendChild(resultLine(
      label,
      `${data.breakdown[key]} points`
    ));
  }

  result.appendChild(resultLine("Attention", data.warning));

  if (!data.financial.profitable) {
    result.appendChild(resultLine(
      "Alerte",
      "Cette opération est actuellement déficitaire."
    ));
  }
}

$("#drAnalyze")?.addEventListener("click", async () => {
  const button = $("#drAnalyze");
  const result = $("#drResult");

  const payload = {
    category: categorySelect.value,
    brand: brandSelect.value,
    condition: $("#drCondition").value,
    purchasePrice: numberValue("#drBuy"),
    resalePrice: numberValue("#drSell"),
    shippingCost: numberValue("#drShipping"),
    platformFees: numberValue("#drFees"),
    otherCosts: numberValue("#drOther"),
    confidence: numberValue("#drConfidence"),
    demand: numberValue("#drDemand")
  };

  const numericValues = [
    payload.purchasePrice,
    payload.resalePrice,
    payload.shippingCost,
    payload.platformFees,
    payload.otherCosts,
    payload.confidence,
    payload.demand
  ];

  if (
    !payload.brand ||
    numericValues.some(value => !Number.isFinite(value) || value < 0) ||
    payload.purchasePrice <= 0 ||
    payload.resalePrice <= 0 ||
    payload.confidence > 100 ||
    payload.demand > 100
  ) {
    showMessage(result, "Vérifie les informations saisies.", "error");
    return;
  }

  button.disabled = true;
  button.textContent = "Analyse en cours...";
  result.textContent = "";

  try {
    const data = await api("/api/score", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    displayScore(data);

  } catch (error) {
    showMessage(result, error.message, "error");

  } finally {
    button.disabled = false;
    button.textContent = "Analyser l'opportunité";
  }
});

loadCatalog();

// NOTIFICATIONS LOCALES

$("#permission")?.addEventListener("click", async () => {
  if (!("Notification" in window)) {
    alert("Les notifications ne sont pas disponibles sur ce navigateur.");
    return;
  }

  const permission = await Notification.requestPermission();

  alert(
    permission === "granted"
      ? "Autorisation des notifications accordée."
      : "Autorisation des notifications non accordée."
  );
});

$("#allow")?.addEventListener("click", async () => {
  if (!("Notification" in window)) return;

  const permission = await Notification.requestPermission();

  if (permission === "granted") {
    new Notification("Deal Radar", {
      body: "Les notifications sont activées sur cet appareil."
    });
  }
});

$("#test")?.addEventListener("click", () => {
  if (!("Notification" in window)) {
    alert("Notifications non disponibles.");
    return;
  }

  if (Notification.permission !== "granted") {
    alert("Autorise d'abord les notifications.");
    return;
  }

  new Notification("Deal Radar — Test", {
    body: "La notification de test fonctionne."
  });
});

// SERVICE WORKER

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(error => {
      console.error("Service worker :", error);
    });
  });
}
