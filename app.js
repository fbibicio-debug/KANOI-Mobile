const $ = id => document.getElementById(id);
const fmt = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
const pick = a => a[Math.floor(Math.random() * a.length)];

const getS = () => K.cleanSettings(JSON.parse(localStorage.getItem("kanoi_settings") || "null") || K.DEFAULTS);
const setS = s => localStorage.setItem("kanoi_settings", JSON.stringify(K.cleanSettings(s)));
const getR = () => Object.assign({}, K.RT0, JSON.parse(localStorage.getItem("kanoi_rt") || "null") || {});
const setR = rt => localStorage.setItem("kanoi_rt", JSON.stringify(rt));

/* ---------- Registro PWA & Instalação ---------- */
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  deferredPrompt = e;
  $("installBanner").style.display = "block";
});
$("installBtn").onclick = async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $("installBanner").style.display = "none";
};

/* ---------- Notificações Mobile ---------- */
function pushNotify(title, body) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  if (navigator.serviceWorker && navigator.serviceWorker.controller) {
    navigator.serviceWorker.ready.then(reg =>
      reg.showNotification(title, { body, icon: "icons/icon128.png", badge: "icons/icon128.png", tag: "kanoi-alert" })
    );
  } else {
    new Notification(title, { body, icon: "icons/icon128.png" });
  }
}

$("notifBtn").onclick = async () => {
  if (!("Notification" in window)) return alert("Este navegador não suporta notificações.");
  const perm = await Notification.requestPermission();
  $("notifBtn").textContent = perm === "granted" ? "Avisos ativos ✓" : "Avisos bloqueados";
};

/* ---------- Bloqueio / Tela de Pausa Forçada ---------- */
function startBlock(rt, s) {
  const now = Date.now();
  rt.blockUntil = now + s.blockMin * 60000;
  rt.blocks = (rt.blocks || 0) + 1;
  rt.blockAt = 0;
  rt.finalAt = 0;
  rt.usedMs = 0;
  rt.watchingSite = "";
  rt.watchStartedAt = 0;
  rt.lastPromptAt = now;
  setR(rt);
  pushNotify(s.name || "Kanoi", "Tempo esgotado! Hora da pausa forçada.");
  location.href = "blocked.html" + (rt.lastTarget ? "?u=" + encodeURIComponent(rt.lastTarget) : "");
}

/* ---------- Balão do Cubo ---------- */
let promptOpen = false;
function showOverlay(kind, s, test = false, finalMode = false) {
  promptOpen = true;
  let sure = false;
  $("overlay").hidden = false;
  $("knName").textContent = s.name || "Kanoi";
  $("knList").innerHTML = "";

  if (finalMode) {
    $("knMsg").textContent = pick(K.FINAL);
    $("knBtns").hidden = true;
    setTimeout(() => {
      promptOpen = false;
      $("overlay").hidden = true;
      const rt = getR();
      startBlock(rt, getS());
    }, 3500);
    return;
  }

  $("knBtns").hidden = false;
  const pool = [...K.SUG[kind]].sort(() => Math.random() - .5).slice(0, 3);
  const tasks = (s.tasks || []).filter(Boolean);
  const items = tasks.length ? ["Que tal adiantar: " + pick(tasks), ...pool.slice(0, 2)] : pool;
  const own = (s.phrases || []).filter(Boolean);
  $("knMsg").textContent = own.length && Math.random() < .5 ? pick(own) : pick(K.MSG[kind]);

  items.forEach(t => {
    const li = document.createElement("li");
    li.textContent = t;
    $("knList").appendChild(li);
  });

  const answer = choice => {
    promptOpen = false;
    $("overlay").hidden = true;
    if (test) return;
    const rt = getR(), now = Date.now();
    rt.usedMs = 0;
    rt.lastPromptAt = now;
    if (choice === "ok") {
      rt.watchingSite = "";
      rt.watchStartedAt = 0;
    } else if (choice === "snooze" || choice === "dismiss") {
      const waitMin = choice === "snooze" ? s.snoozeMin : s.dismissMin;
      rt.blockAt = now + waitMin * 60000;
    }
    setR(rt);
    refresh();
  };

  const labels = () => {
    $("knC1").textContent = sure ? "Tá, você tem razão" : "Beleza, vou lá";
    $("knC2").textContent = "Me dá " + s.snoozeMin + " min";
    $("knC2").style.display = sure || s.strict ? "none" : "";
    $("knC3").textContent = sure ? "Dispensar mesmo" : "Dispensar";
  };
  labels();

  $("knC1").onclick = () => answer("ok");
  $("knC2").onclick = () => answer("snooze");
  $("knC3").onclick = () => {
    if (kind === "doom" && !sure) {
      sure = true;
      $("knMsg").textContent = pick(K.SURE);
      $("knList").innerHTML = "";
      labels();
      return;
    }
    answer("dismiss");
  };
}

/* ---------- Abrir Site Monitorado no Mobile ---------- */
function openMonitoredSite(rawSite) {
  const s = getS(), rt = getR(), now = Date.now();
  const parsed = K.normSite(rawSite);
  if (!parsed) return;
  const url = "https://" + parsed.host + parsed.path;

  if (rt.blockUntil > now) {
    location.href = "blocked.html?u=" + encodeURIComponent(url);
    return;
  }

  const kind = K.windowKind(s, new Date());
  rt.watchingSite = parsed.host;
  rt.watchStartedAt = now;
  rt.lastTarget = url;
  setR(rt);

  if (s.on && kind === "dopa" && now - rt.lastPromptAt >= s.every * 60000) {
    showOverlay("dopa", s, false, false);
    return;
  }
  window.open(url, "_blank", "noopener");
  refresh();
}

/* ---------- Coração (Tick) ---------- */
function tick() {
  const s = getS(), rt = getR(), now = Date.now();
  const gap = rt.lastTickAt ? Math.min(now - rt.lastTickAt, 65000) : 0;
  rt.lastTickAt = now;

  if (rt.blockUntil && now >= rt.blockUntil) {
    rt.blockUntil = 0;
  }
  if (rt.blockUntil > now) {
    setR(rt);
    location.href = "blocked.html" + (rt.lastTarget ? "?u=" + encodeURIComponent(rt.lastTarget) : "");
    return;
  }

  if (rt.blockAt && now >= rt.blockAt && !promptOpen) {
    setR(rt);
    showOverlay(rt.kind || "doom", s, false, true);
    return;
  }

  const kind = K.windowKind(s, new Date());
  if (s.on && kind && rt.watchingSite && !rt.blockAt && !promptOpen) {
    rt.usedMs += gap;
    const every = s.every * 60000;
    if (rt.usedMs >= every) {
      rt.kind = kind;
      setR(rt);
      pushNotify(s.name || "Kanoi", pick(K.MSG[kind]));
      showOverlay(kind, s, false, false);
      return;
    }
  }
  setR(rt);
}

/* ---------- Renderização da Interface ---------- */
function renderSites() {
  const s = getS();
  const grid = $("sitesGrid");
  grid.innerHTML = "";
  (s.sites || []).forEach(site => {
    const b = document.createElement("button");
    b.className = "site-btn";
    b.innerHTML = `<span>${site}</span><b>↗</b>`;
    b.onclick = () => openMonitoredSite(site);
    grid.appendChild(b);
  });
}

function loadForm() {
  const s = getS();
  $("appTitle").textContent = s.name || "Kanoi";
  $("cfgEvery").value = s.every;
  $("cfgBlock").value = s.blockMin;
  $("cfgSnooze").value = s.snoozeMin;
  $("cfgDismiss").value = s.dismissMin;
  $("cfgDs").value = s.ds;
  $("cfgDe").value = s.de;
  $("cfgWa").value = (s.wins[0] && s.wins[0].a) || "20:00";
  $("cfgWb").value = (s.wins[0] && s.wins[0].b) || "23:00";
  $("cfgSites").value = (s.sites || []).join("\n");
  $("cfgTasks").value = (s.tasks || []).join("\n");
  $("cfgStrict").checked = !!s.strict;
  if ("Notification" in window && Notification.permission === "granted") {
    $("notifBtn").textContent = "Avisos ativos ✓";
  }
}

function refresh() {
  const s = getS(), rt = getR(), now = Date.now();
  const kind = K.windowKind(s, new Date());
  const blockLeft = Math.max(0, rt.blockUntil - now);
  const pending = rt.blockAt ? Math.max(0, rt.blockAt - now) : 0;

  $("toggleOn").textContent = s.on ? "Pausar" : "Ativar";
  $("winBadge").textContent = !s.on ? "Pausado" : kind === "dopa" ? "☀️ Manhã" : kind === "doom" ? "🌙 Noite" : "😌 Livre";
  $("unblockBtn").hidden = !blockLeft || !!s.strict;
  $("stopWatchBtn").hidden = !rt.watchingSite;
  $("activeWatch").textContent = rt.watchingSite ? `⏱ Contando tempo em: ${rt.watchingSite}` : "";

  if (blockLeft) $("st").textContent = "🔒 Pausa forçada: faltam " + fmt(blockLeft);
  else if (pending) $("st").textContent = "⏳ O bloqueio começa em " + fmt(pending);
  else if (!s.on) $("st").textContent = "Kanoi pausado.";
  else if (kind === "dopa") $("st").textContent = "☀️ Janela de Dopamine loading agora. Aviso rápido antes de abrir os sites.";
  else if (kind === "doom") $("st").textContent = "🌙 Janela de doomscrolling agora. Já usou " + Math.floor(rt.usedMs / 60000) + " de " + s.every + " min.";
  else $("st").textContent = "Fora dos seus horários. Descansa! 😌";
}

$("toggleOn").onclick = () => {
  const s = getS();
  s.on = !s.on;
  setS(s);
  refresh();
};
$("testBtn").onclick = () => {
  const s = getS();
  const kind = K.windowKind(s, new Date()) === "dopa" ? "dopa" : "doom";
  showOverlay(kind, s, true, false);
};
$("unblockBtn").onclick = () => {
  const s = getS(), rt = getR();
  if (s.strict) return;
  rt.blockUntil = 0;
  rt.blockAt = 0;
  setR(rt);
  refresh();
};
$("stopWatchBtn").onclick = () => {
  const rt = getR();
  rt.watchingSite = "";
  rt.watchStartedAt = 0;
  setR(rt);
  refresh();
};
$("saveBtn").onclick = () => {
  const s = getS();
  s.every = +$("cfgEvery").value;
  s.blockMin = +$("cfgBlock").value;
  s.snoozeMin = +$("cfgSnooze").value;
  s.dismissMin = +$("cfgDismiss").value;
  s.ds = $("cfgDs").value;
  s.de = $("cfgDe").value;
  s.wins = [{ a: $("cfgWa").value, b: $("cfgWb").value }];
  s.sites = $("cfgSites").value.split("\n");
  s.tasks = $("cfgTasks").value.split("\n");
  s.strict = $("cfgStrict").checked;
  setS(s);
  loadForm();
  renderSites();
  refresh();
  $("saveBtn").textContent = "Salvo ✓";
  setTimeout(() => { $("saveBtn").textContent = "Salvar ajustes"; }, 1500);
};

// Recalcula o tempo real sempre que o usuário volta para o app no celular
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) { tick(); refresh(); }
});

loadForm();
renderSites();
tick();
refresh();
setInterval(() => { tick(); refresh(); }, 1000);
