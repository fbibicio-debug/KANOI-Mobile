// Núcleo compartilhado do Kanoi (adaptado para web/mobile)
const K = {
  DEFAULTS: {
    on: true,
    every: 20,                                   // avisar a cada X min de uso
    wins: [{ a: "20:00", b: "23:00" }],          // horários de doomscrolling
    dl: true, ds: "06:00", de: "10:00",          // Dopamine loading (manhã)
    sites: [
      "youtube.com", "netflix.com", "twitch.tv", "tiktok.com",
      "instagram.com", "facebook.com", "x.com", "twitter.com",
      "reddit.com", "kwai.com"
    ],
    action: "pause",                             // no mobile, "pause" leva para a tela de pausa
    tasks: [],                                   // coisas para fazer no lugar
    name: "Kanoi",
    phrases: [],
    strict: false,
    snoozeMin: 10,
    dismissMin: 5,
    blockMin: 5
  },
  RT0: {
    usedMs: 0,
    lastPromptAt: 0,
    lastTickAt: 0,
    watchingSite: "",
    watchStartedAt: 0,
    blockAt: 0,
    blockUntil: 0,
    finalAt: 0,
    kind: "doom",
    blocks: 0
  },
  SUG: {
    dopa: [
      "Beber um copo de água", "Arrumar a cama", "Alongar por 5 minutos",
      "Respirar fundo por 2 minutos", "Escrever as 3 prioridades do dia",
      "Dar uma caminhada curta", "Ler algumas páginas de um livro",
      "Tomar um pouco de sol", "Preparar um café da manhã com calma",
      "Abrir a janela e arejar o quarto", "Regar as plantas",
      "Anotar um sonho ou uma ideia", "Separar a roupa do dia",
      "Tomar um banho sem pressa"
    ],
    doom: [
      "Levantar e esticar o corpo", "Beber água", "Ler algumas páginas de um livro",
      "Desenhar ou rabiscar algo", "Organizar a mesa", "Ouvir uma música sem tela",
      "Escrever uma ideia no papel", "Dar uma volta de 5 minutos",
      "Mandar mensagem para alguém querido", "Lavar a louça que ficou",
      "Preparar algo para amã", "Fazer 10 agachamentos",
      "Olhar pela janela por 2 minutos", "Arrumar uma gaveta"
    ]
  },
  MSG: {
    dopa: [
      "Bom dia! Deixa o prazer fácil pra mais tarde, tá? Bora fazer algo mais tranquilo?",
      "Ei, ainda é cedo pra rede social e vídeo curto. Seu cérebro agradece se você esperar um pouquinho.",
      "Psiu! De manhã o ritmo é calmo. Que tal uma dessas aqui?",
      "Acordou agora e já tá aqui? Vamos devagar, vai.",
      "Manhã é hora de carregar a bateria, não de gastar. Escolhe uma dessas?",
      "Opa, bom dia! Esse site pode esperar o café.",
      "Seu eu de mais tarde vai agradecer se a manhã for leve.",
      "Cedo assim? Guarda essa vontade pra depois do almoço.",
      "Bom dia, bom dia! Que tal começar o dia do seu jeito, e não do jeito do feed?",
      "Eu sei, é tentador. Mas a manhã rende mais sem isso."
    ],
    doom: [
      "Ei, faz um tempinho que você tá rolando a tela, né? Que tal uma pausa?",
      "Será que esse scroll tá te fazendo bem? Olha o que dá pra fazer no lugar.",
      "Opa, acho que já deu de rolar a tela por agora. Bora trocar por algo legal?",
      "Toc, toc. Sou eu, o cubo. Já viu a hora?",
      "Mais um vídeo e mais um e mais um... Bora quebrar esse ciclo?",
      "Você pediu pra eu avisar. Tô avisando!",
      "O feed não acaba nunca, mas o seu tempo acaba. Vamos fazer outra coisa?",
      "Olhos cansados? Dá um descanso pra eles.",
      "Isso aqui ainda tá divertido ou só tá passando o tempo?",
      "Pausa rapidinha? Depois você decide se volta.",
      "Lembra daquilo que você queria fazer hoje? Ainda dá tempo.",
      "Ei, você! Sim, você. Bora levantar um pouquinho?"
    ]
  },
  FINAL: [
    "Isso mesmo? Só estou fazendo o que você me pediu.",
    "Acabou o tempo. Combinado é combinado!",
    "Hora de fechar. Não fica bravo comigo, foi você que pediu.",
    "Prontinho, o tempo extra terminou. Até daqui a pouco!",
    "Vou pausar por aqui, tá? Você consegue."
  ],
  SURE: [
    "Tem certeza? Não acho que isso é bom...",
    "Certeza mesmo? Eu ficaria mais feliz com uma pausa.",
    "Hmm... tem certeza? Pensa mais um segundinho.",
    "Você que manda, mas tem certeza?"
  ],
  cleanSettings(x) {
    const d = K.DEFAULTS, o = x && typeof x === "object" ? x : {};
    const num = (v, def, max) => Math.min(max, Math.max(1, Math.round(+v) || def));
    const hm = (v, def) => /^\d\d:\d\d$/.test(v || "") ? v : def;
    const strs = (v, max) => (Array.isArray(v) ? v : [])
      .filter(i => typeof i === "string" && i.trim())
      .map(i => i.trim().slice(0, 200))
      .slice(0, max);
    return {
      on: o.on !== false,
      every: num(o.every, d.every, 240),
      wins: (Array.isArray(o.wins) ? o.wins : d.wins).slice(0, 12).map(w => ({
        a: hm(w && w.a, "20:00"),
        b: hm(w && w.b, "23:00")
      })),
      dl: o.dl !== false,
      ds: hm(o.ds, d.ds),
      de: hm(o.de, d.de),
      sites: Array.isArray(o.sites) ? strs(o.sites, 200) : d.sites,
      tasks: strs(o.tasks, 100),
      snoozeMin: num(o.snoozeMin, d.snoozeMin, 60),
      dismissMin: num(o.dismissMin, d.dismissMin, 60),
      blockMin: num(o.blockMin, d.blockMin, 120),
      action: o.action === "close" ? "close" : "pause",
      name: (typeof o.name === "string" && o.name.trim().slice(0, 20)) || d.name,
      phrases: strs(o.phrases, 20).map(i => i.slice(0, 140)),
      strict: o.strict === true
    };
  },
  mins(h) { const [a, b] = String(h || "0:0").split(":"); return +a * 60 + +b; },
  inWin(n, a, b) { a = K.mins(a); b = K.mins(b); return a <= b ? n >= a && n < b : n >= a || n < b; },
  windowKind(s, d) {
    const n = d.getHours() * 60 + d.getMinutes();
    if (s.dl && K.inWin(n, s.ds, s.de)) return "dopa";
    if ((s.wins || []).some(w => K.inWin(n, w.a, w.b))) return "doom";
    return null;
  },
  normSite(raw) {
    let s = String(raw || "").trim().toLowerCase();
    if (!s) return null;
    s = s.replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
    if (!s) return null;
    const i = s.indexOf("/");
    const host = i < 0 ? s : s.slice(0, i), path = i < 0 ? "" : s.slice(i);
    if (!/^[a-z0-9.-]+$/.test(host)) return null;
    return { host, path };
  }
};
