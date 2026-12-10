// Tela de pausa mobile: mostra a contagem e devolve ao site ou ao app quando acabar.
const params = new URLSearchParams(location.search);
const raw = params.get("u") || "";
const target = /^https?:\/\//i.test(raw) ? raw : "";

try {
  if (target) document.getElementById("site").textContent = "Bloqueado: " + new URL(target).hostname;
} catch (e) {}

const bt = document.getElementById("bt");
let done = false;

function leave() {
  if (done) return;
  done = true;
  clearInterval(iv);
  bt.textContent = "0:00";

  const rt = JSON.parse(localStorage.getItem("kanoi_rt") || "{}");
  rt.blockUntil = 0;
  localStorage.setItem("kanoi_rt", JSON.stringify(rt));

  if (target) location.replace(target);
  else location.replace("./index.html");
}

function loop() {
  const rt = JSON.parse(localStorage.getItem("kanoi_rt") || "{}");
  const left = (rt.blockUntil || 0) - Date.now();
  if (left <= 0) return leave();
  const s = Math.ceil(left / 1000);
  bt.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

const iv = setInterval(loop, 500);
loop();
