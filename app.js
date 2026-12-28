
const KEY = "deal-radar-v2";

const SERVER_URL =
  "https://deal-radar-server.imrane-khadim36.workers.dev";

const $ = s => document.querySelector(s);

const defaults = {
  budget: 30,
  minProfit: 25,
  minRoi: 100,
  category: "Toutes",
  brands: "",
  reminders: true,
  bigAlerts: true
};

let s = { ...defaults, ...load() };

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(s));
}

function fill() {
  [
    "budget",
    "minProfit",
    "minRoi",
    "category",
    "brands",
    "reminders",
    "bigAlerts"
  ].forEach(k => {
    const el = $("#" + k);
    if (!el) return;

    if (k === "reminders" || k === "bigAlerts") {
      el.checked = s[k];
    } else {
      el.value = s[k];
    }
  });
}

function collect() {
  const budget = Number($("#budget").value);
  const minProfit = Number($("#minProfit").value);
  const minRoi = Number($("#minRoi").value);

  if (
    !Number.isFinite(budget) || budget < 1 ||
    !Number.isFinite(minProfit) || minProfit < 0 ||
    !Number.isFinite(minRoi) || minRoi < 0
  ) {
    $("#feedback").textContent = "Vérifie les valeurs saisies.";
    return;
  }

  s = {
    budget,
    minProfit,
    minRoi,
    category: $("#category").value,
    brands: $("#brands").value.trim(),
    reminders: $("#reminders").checked,
    bigAlerts: $("#bigAlerts").checked
  };

  save();
  $("#feedback").textContent =
    "Critères enregistrés sur cet appareil.";
}

$("#save").addEventListener("click", collect);

["reminders", "bigAlerts"].forEach(k => {
  $("#" + k).addEventListener("change", () => {
    s[k] = $("#" + k).checked;
    save();
  });
});

// CONNEXION AU SERVEUR CLOUDFARE

const serverPanel = document.createElement("section");

serverPanel.id = "serverConnection";
serverPanel.style.cssText = `
  margin:16px 0;
  padding:16px;
  border:1px solid #444;
  border-radius:14px;
  background:#171923;
  color:white;
`;

serverPanel.innerHTML = `
  <div style="font-weight:bold;margin-bottom:8px">
    DEAL RADAR — SERVEUR
  </div>
  <div id="serverState">Vérification en cours...</div>
  <div id="serverDetails"
       style="font-size:12px;opacity:.7;margin-top:8px"></div>
  <button id="serverRetry" type="button"
          style="margin-top:12px;padding:9px 14px">
    Tester la connexion
  </button>
`;

const anchor = $("#feedback") || $("#save");

if (anchor) {
  anchor.parentNode.insertBefore(
    serverPanel,
    anchor.nextSibling
  );
}

async function checkServer() {
  const state = $("#serverState");
  const details = $("#serverDetails");
  const retry = $("#serverRetry");

  if (!state || !details) return;

  state.textContent = "Connexion en cours...";
  details.textContent = "";

  if (retry) retry.disabled = true;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(
      SERVER_URL + "/api/status",
      {
        method: "GET",
        cache: "no-store",
        signal: controller.signal
      }
    );

    if (!response.ok) {
      throw new Error("Erreur HTTP " + response.status);
    }

    const data = await response.json();

    if (data.server !== "online") {
      throw new Error("Statut serveur inattendu");
    }

    state.textContent = "🟢 Serveur connecté !";

    details.textContent =
      "Serveur : " + data.server +
      " | Recherche : " + data.vintedSearch +
      " | Notifications : " + data.notifications;

  } catch (error) {
    state.textContent = "🔴 Serveur inaccessible";

    details.textContent =
      error.name === "AbortError"
        ? "Le serveur met trop de temps à répondre."
        : error.message;
  } finally {
    clearTimeout(timeout);
    if (retry) retry.disabled = false;
  }
}

$("#serverRetry")?.addEventListener("click", checkServer);

// NOTIFICATIONS

function permission() {
  const p = "Notification" in window
    ? Notification.permission
    : "unsupported";

  $("#permission").textContent =
    p === "granted" ? "Autorisées" :
    p === "denied" ? "Bloquées dans les réglages" :
    p === "unsupported" ? "Non prises en charge" :
    "Pas encore autorisées";

  $("#allow").disabled =
    p === "granted" || p === "unsupported";
}

$("#allow").addEventListener("click", async () => {
  if ("Notification" in window) {
    await Notification.requestPermission();
    permission();
  }
});

$("#test").addEventListener("click", () => {
  if (
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    alert("Autorise d'abord les notifications.");
    return;
  }

  new Notification("Deal Radar — test", {
    body: "Les notifications de test fonctionnent.",
    icon: "./icon.svg"
  });
});

// SERVICE WORKER

if (
  "serviceWorker" in navigator &&
  location.protocol.startsWith("http")
) {
  navigator.serviceWorker
    .register("./sw.js")
    .catch(error => console.error(error));
}

fill();
permission();
checkServer();
