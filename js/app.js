/* ==========================================================
   PAINEL DE REUNIÕES · lógica e animações
   Você não precisa mexer aqui. Configurações: js/config.js
   Reuniões: cadastradas no painel de administração (Supabase)
   ========================================================== */
(function () {
  "use strict";

  var C = window.CONFIG;
  var SB = C.supabase && C.supabase.url && C.supabase.chave ? C.supabase : null;
  var cmpId = function (a, b) { return String(a.id).localeCompare(String(b.id), undefined, { numeric: true }); };
  var $ = function (s) { return document.querySelector(s); };
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  var copia = function (o) { return JSON.parse(JSON.stringify(o)); };

  /* ---------- fuso America/Bahia (independe do fuso do computador da TV) ---------- */
  var FUSO = (C.fuso || "America/Bahia");
  var fmtBahia = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  function bahia() {
    var o = {}; fmtBahia.formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
    var dia = new Date(Date.UTC(+o.year, +o.month - 1, +o.day));
    return { ano: +o.year, mes: +o.month, dia: +o.day, h: +o.hour, m: +o.minute, s: +o.second, sem: dia.getUTCDay() };
  }

  function paraSeg(hhmm) { var p = hhmm.split(":"); return (+p[0]) * 3600 + (+p[1]) * 60; }
  function paraHora(seg) { seg = Math.round(seg / 60) * 60; return pad(Math.floor(seg / 3600) % 24) + ":" + pad(Math.floor(seg % 3600 / 60)); }
  function inicio(r) { return paraSeg(r.inicio); }
  function fim(r) { return paraSeg(r.fim); }

  /* ---------- relógio ---------- */
  var ultimoMs = performance.now();
  var pausado = false;

  function agoraSeg() {
    var b = bahia();
    return b.h * 3600 + b.m * 60 + b.s;
  }

  /* ---------- dados ---------- */
  var reunioes = [];
  var proximoId = 100;

  function carregar() {
    reunioes = SB ? [] : [];
    reunioes.forEach(function (r) { if (r.id >= proximoId) proximoId = r.id + 1; });
  }

  function achar(id) { return reunioes.filter(function (r) { return r.id === id; })[0]; }

  /* ---------- ações (podem ser usadas no console: Painel.adicionar(...)) ---------- */
  function adicionar(r) {
    r.id = r.id || proximoId++;
    r.tipo = r.tipo || "REUNIÃO";
    r.pendente = r.pendente !== false;
    r.nova = true;
    r._flash = "nova";
    reunioes.push(r);
    return r.id;
  }
  function reagendar(id, novoInicio, novoFim) {
    var r = achar(id); if (!r) return;
    r.antes = r.antes || r.inicio;
    var dur = fim(r) - inicio(r);
    r.inicio = novoInicio;
    r.fim = novoFim || paraHora(paraSeg(novoInicio) + dur);
    r.pendente = true;
    r._flash = "reagendada";
  }
  function cancelar(id) {
    var r = achar(id); if (!r) return;
    r.cancelada = true;
    r.canceladaEm = performance.now();
    r._flash = "cancelada";
  }
  window.Painel = { adicionar: adicionar, reagendar: reagendar, cancelar: cancelar, reunioes: function () { return reunioes; } };

  /* ---------- estados ---------- */
  function achaProximo(t) {
    var lista = reunioes.filter(function (r) { return !r.cancelada && t < inicio(r); });
    lista.sort(function (a, b) { return inicio(a) - inicio(b) || cmpId(a, b); });
    return lista[0] || null;
  }
  function estadoDe(r, t, prox) {
    if (r.cancelada) return "cancelada";
    if (t >= fim(r)) return "concluida";
    if (t >= inicio(r)) return "andamento";
    if (r.pendente) return "pendente";
    if (prox && prox.id === r.id) return "proxima";
    return "confirmada";
  }
  function emAndamento(t) {
    var lista = reunioes.filter(function (r) { return !r.cancelada && t >= inicio(r) && t < fim(r); });
    lista.sort(function (a, b) { return inicio(a) - inicio(b) || cmpId(a, b); });
    return lista[0] || null;
  }
  function visiveis(t, ms) {
    var lista = reunioes.filter(function (r) {
      if (r.cancelada) { return t < fim(r) || (r.canceladaEm ? ms - r.canceladaEm < C.cancelamentoVisivelMs : false); }
      return true;
    });
    var concl = lista.filter(function (r) { return !r.cancelada && t >= fim(r); })
      .sort(function (a, b) { return fim(b) - fim(a); })
      .slice(0, C.maxConcluidas).map(function (r) { return r.id; });
    lista = lista.filter(function (r) { return r.cancelada || t < fim(r) || concl.indexOf(r.id) >= 0; });
    lista.sort(function (a, b) { return inicio(a) - inicio(b) || a.titulo.localeCompare(b.titulo); });
    return lista.slice(0, C.maxLinhas);
  }

  /* ---------- helpers de animação ---------- */
  function anima(el, kf, op) { return el.animate ? el.animate(kf, op) : null; }
  function troca(el) {
    anima(el, [{ opacity: 0, transform: "translateY(22px)" }, { opacity: 1, transform: "none" }], { duration: 650, easing: "cubic-bezier(.22,.8,.24,1)" });
  }
  function textoAnimado(el, texto) {
    if (el.textContent !== texto) { el.textContent = texto; troca(el); }
  }
  function tempoTexto(seg) {
    var min = Math.ceil(seg / 60);
    if (min <= 0) return "agora";
    if (min < 60) return min + " min";
    var h = Math.floor(min / 60), m = min % 60;
    return h + "h" + (m ? pad(m) : "");
  }

  /* ---------- relógio e data ---------- */
  var diasSemana = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
  var meses = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function renderRelogio(t) {
    $("#hm").textContent = pad(Math.floor(t / 3600) % 24) + ":" + pad(Math.floor(t % 3600 / 60));
    $("#ss").textContent = ":" + pad(Math.floor(t % 60));
    if (!SB) $("#atualizado").textContent = pad(Math.floor(t / 3600) % 24) + ":" + pad(Math.floor(t % 3600 / 60));
    var b = bahia();
    $("#data").textContent = diasSemana[b.sem] + " · " + b.dia + " de " + meses[b.mes - 1] + " de " + b.ano;
  }

  /* ---------- Supabase: busca a cada 2 min, sem recarregar a página ---------- */
  function dataHoje() { var b = bahia(); return b.ano + "-" + pad(b.mes) + "-" + pad(b.dia); }
  function hhmm(v) {
    if (v == null) return "";
    v = String(v);
    if (v.indexOf("T") > 0 || /^\d{4}-\d{2}-\d{2} /.test(v)) {
      var d = new Date(v.replace(" ", "T"));
      if (!isNaN(d.getTime())) return pad(d.getHours()) + ":" + pad(d.getMinutes());
    }
    var m = v.match(/(\d{1,2}):(\d{2})/);
    return m ? pad(+m[1]) + ":" + m[2] : "";
  }
  var ROTULO_TIPO = { reuniao: "REUNIÃO", atividade: "ATIVIDADE", evento: "EVENTO" };
  function mapearLinha(row) {
    var ini = hhmm(row.horario_inicio);
    if (!ini) return null;
    var fimH = hhmm(row.horario_fim) || paraHora(paraSeg(ini) + 3600);
    var sit = String(row.situacao || "confirmada");
    return {
      id: row.id, inicio: ini, fim: fimH,
      titulo: row.titulo || "(sem título)", tipo: ROTULO_TIPO[row.tipo] || String(row.tipo || "REUNIÃO").toUpperCase(), local: row.local || "",
      antes: sit === "reagendada" && row.horario_anterior ? hhmm(row.horario_anterior) : "",
      cancelada: sit === "cancelada", pendente: sit === "nova" || sit === "reagendada", situacao: sit
    };
  }
  function buscarSupabase() {
    var url = SB.url.replace(/\/$/, "") + "/rest/v1/programacao?select=id,titulo,tipo,local,horario_inicio,horario_fim,situacao,horario_anterior" +
      "&data=eq." + dataHoje() + "&ativo=eq.true&order=horario_inicio.asc,ordem.asc";
    var ctl = window.AbortController ? new AbortController() : null;
    var tmo = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
    return fetch(url, { headers: { apikey: SB.chave, Authorization: "Bearer " + SB.chave }, signal: ctl ? ctl.signal : undefined, cache: "no-store" })
      .then(function (r) { clearTimeout(tmo); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (rows) { return rows.map(mapearLinha).filter(Boolean); });
  }
  var primeiraSync = true;
  function sincronizar(remotos) {
    var primeira = primeiraSync; primeiraSync = false;
    var existe = {};
    remotos.forEach(function (n) { existe[String(n.id)] = true; });
    reunioes = reunioes.filter(function (r) { return existe[String(r.id)]; });   // apagadas no banco saem da tela
    remotos.forEach(function (n) {
      var r = reunioes.filter(function (x) { return String(x.id) === String(n.id); })[0];
      if (!r) {                                                       // reunião nova
        if (!primeira) { n.nova = true; n._flash = "nova"; n._marca = true; }
        if (n.cancelada && primeira) n.canceladaEm = null;
        reunioes.push(n); return;
      }
      r.titulo = n.titulo; r.tipo = n.tipo; r.local = n.local;
      if (r.inicio !== n.inicio || r.fim !== n.fim) {                 // reagendada
        r.antes = r.antes || r.inicio; r.inicio = n.inicio; r.fim = n.fim;
        r._marca = true; r._flash = "reagendada";
      }
      if (n.cancelada && !r.cancelada) { r.cancelada = true; r.canceladaEm = performance.now(); r._flash = "cancelada"; }
      else if (!n.cancelada && r.cancelada) { r.cancelada = false; r.canceladaEm = null; }
      if (n.situacao === "nova" && r.situacao && r.situacao !== "nova" && !r._flash) r._flash = "nova";
      r.situacao = n.situacao;
      if (n.antes && !r.antes) r.antes = n.antes;
      r.pendente = n.pendente;
    });
  }
  function atualizarDados() {
    buscarSupabase().then(function (remotos) {
      sincronizar(remotos);
      var b = bahia();
      $("#atualizado").textContent = pad(b.h) + ":" + pad(b.m);
      $("#statusConexao").textContent = "";
    }).catch(function () {
      $("#statusConexao").textContent = "Sem conexão · mantendo dados anteriores · ";   // mantém o que já está na tela
    });
  }


  /* ==========================================================
     INTERFACE EM FLUXO HORIZONTAL
     Os cards atravessam a tela em "faixas" (como esteiras).
     Cada faixa tem UMA direção e UMA velocidade: os cards da mesma
     faixa andam juntos, sempre na mesma distância, e faixas diferentes
     ocupam alturas diferentes. Por construção, ninguém encosta em
     ninguém: não há quique, nem mudança de direção, nem sobe e desce.
     Ao sair por um lado, o card volta pelo lado oposto.
     Um único laço (requestAnimationFrame) move todos usando só
     "transform", o que é leve até em computador antigo.
     ========================================================== */
  var arena = $("#arena");
  var PALCO_W = 1920;
  var VEL = C.velocidade || 1;
  var GAP = 80;          // distância mínima, na faixa, entre um card e o próximo
  var GAP_MIN = 24;      // rede de segurança: abaixo disso o card de trás alivia o passo
  var SAIDA = 2030;      // a partir daqui o card já saiu da tela (sombra incluída) e volta pelo outro lado
  var ENTRADA = 720;     // "fila de espera" fora da tela, antes de entrar
  var ANEL_MIN = SAIDA + ENTRADA;   // comprimento mínimo do circuito de cada faixa

  // faixas horizontais: top/h = altura ocupada · dir = 1 (esquerda→direita) ou -1 (direita→esquerda) · v = px/s
  var FAIXAS = [
    { top: 118, h: 380, dir:  1, v: 44 },   // 0: cards grandes (AGORA e EM SEGUIDA)
    { top: 512, h: 256, dir: -1, v: 58 },   // 1: programação
    { top: 782, h: 256, dir:  1, v: 50 }    // 2: programação
  ];
  FAIXAS.forEach(function (f) { f.anel = ANEL_MIN; });

  // tamanho e camada de cada tipo de card
  var TIER = {
    A:  { w: 640, h: 380 },   // AGORA (ou EM SEGUIDA quando não há reunião em andamento)
    B:  { w: 470, h: 226 },   // EM SEGUIDA (com AGORA na tela)
    C1: { w: 430, h: 196 },   // cancelada / nova / reagendada / em andamento
    C2: { w: 380, h: 176 },   // confirmada / próxima
    D:  { w: 320, h: 132 }    // concluída (menor)
  };
  var cards = {};           // chave -> card
  var lista = [];           // cards em ordem (para o laço de movimento)

  var SVG_X = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var SVG_CHECK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var ROTULO = { concluida: "Concluída", andamento: "Em andamento", proxima: "Próxima", confirmada: "Confirmada", cancelada: "Cancelada", pendente: "Pendente" };

  function esc(x) { var d = document.createElement("div"); d.textContent = x == null ? "" : x; return d.innerHTML; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function mod(a, n) { return ((a % n) + n) % n; }
  // posição na tela: nas faixas da direita para a esquerda o eixo é espelhado
  function xDe(c) { return FAIXAS[c.f].dir > 0 ? c.u : PALCO_W - c.u - c.w; }
  function visivelEm(f, u, w) {
    var x = FAIXAS[f].dir > 0 ? u : PALCO_W - u - w;
    return x >= 30 && x + w <= PALCO_W - 30;
  }
  // folga (px) entre um card em "u" e os demais da mesma faixa, no circuito fechado; negativa = não cabe
  function folga(f, u, w, ignorar) {
    var L = FAIXAS[f].anel, p = u + ENTRADA, menor = Infinity;
    for (var i = 0; i < lista.length; i++) {
      var o = lista[i]; if (o === ignorar || o.saindo || o.f !== f) continue;
      var d = mod(o.u + ENTRADA - p, L);                       // do card novo (atrás) até o outro (à frente)
      var s = Math.min(d - (w + GAP), (L - d) - (o.w + GAP));
      if (s < menor) menor = s;
    }
    return menor;
  }
  function faixaMenosCheia() {
    var melhor = 1, menor = Infinity;
    for (var f = 1; f < FAIXAS.length; f++) {
      var carga = 0;
      lista.forEach(function (o) { if (!o.saindo && o.f === f) carga += o.w + GAP; });
      carga += Math.random();                                  // desempate
      if (carga < menor) { menor = carga; melhor = f; }
    }
    return melhor;
  }
  // escolhe a faixa e o ponto de entrada: o maior vão livre, de preferência já à vista
  function posicionar(c) {
    var f = c.hero ? 0 : faixaMenosCheia(), F = FAIXAS[f], melhor = null, melhorVis = false, melhorNota = -Infinity;
    for (var tent = 0; tent < 6 && melhor === null; tent++) {
      for (var u = -ENTRADA; u < F.anel - ENTRADA; u += 12) {
        var s = folga(f, u, c.w, c);
        if (s < 0) continue;
        var vis = visivelEm(f, u, c.w), nota = Math.min(s, 500) + Math.random() * 40;
        if ((vis && !melhorVis) || (vis === melhorVis && nota > melhorNota)) { melhor = u; melhorVis = vis; melhorNota = nota; }
      }
      if (melhor === null) F.anel += c.w + GAP;                // faixa cheia: alonga o circuito (só aumenta as distâncias)
    }
    if (melhor === null) melhor = -ENTRADA;
    c.f = f; c.u = melhor;
    c.y = F.top + c.yf * (F.h - c.h);
  }

  function criarCard(chave, classeExtra) {
    var el = document.createElement("div");
    el.className = "card " + (classeExtra || "");
    var c = { chave: chave, el: el, f: -1, u: 0, y: 0, yf: 0.1 + Math.random() * 0.8, w: 100, h: 100,
              hero: chave === "agora" || chave === "seguinte", saindo: false, sig: "", tier: "" };
    cards[chave] = c; lista.push(c);
    arena.appendChild(el);
    return c;
  }
  function definirTier(c, tier) {
    if (c.tier === tier) return;
    var t = TIER[tier], primeira = !c.tier;
    c.tier = tier; c.w = t.w; c.h = t.h;
    c.el.className = c.el.className.replace(/\bt-\w+\b/g, "").replace(/\s+/g, " ").trim() + " t-" + tier;
    if (primeira) {
      posicionar(c);
      c.el.style.transform = "translate3d(" + xDe(c).toFixed(2) + "px," + c.y.toFixed(2) + "px,0)";
      c.el.style.opacity = "0";
      requestAnimationFrame(function () { c.el.style.opacity = ""; });
    }
  }
  function removerCard(c) {
    if (c.saindo) return;
    c.saindo = true;
    var inner = c.el.firstElementChild;
    var a = inner ? anima(inner, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.82)" }], { duration: 700, easing: "ease-in", fill: "forwards" }) : null;
    var fim = function () {
      if (c.el.parentNode) c.el.parentNode.removeChild(c.el);
      lista.splice(lista.indexOf(c), 1); delete cards[c.chave];
    };
    if (a) a.onfinish = fim; else fim();
  }
  function entrar(c) {
    var inner = c.el.firstElementChild;
    if (inner) anima(inner, [{ opacity: 0, transform: "scale(.8)" }, { opacity: 1, transform: "scale(1)" }], { duration: 900, easing: "cubic-bezier(.22,.8,.24,1)" });
  }

  /* ---------- conteúdo dos cards ---------- */
  function htmlReuniao(r, est) {
    var pil = est === "concluida" ? SVG_CHECK + ROTULO[est]
      : est === "cancelada" ? SVG_X + ROTULO[est]
      : est === "andamento" ? '<span class="pt"></span>' + ROTULO[est]
      : est === "pendente" ? (r.antes ? "Reagendada" : "Nova reunião")
      : ROTULO[est];
    var meta = (r.tipo || "REUNIÃO").toUpperCase() + (r.antes ? " · ANTES " + r.antes : "");
    return '<div class="c-in"><div class="c-barra"></div><div class="c-corpo">' +
      '<div class="c-topo"><span class="c-hora">' + esc(r.inicio) + '<small> – ' + esc(r.fim) + '</small></span><span class="c-pil">' + pil + '</span></div>' +
      '<div class="c-tit">' + esc(r.titulo) + '</div>' +
      '<div class="c-loc"><span>' + esc(r.local) + '</span><em>' + esc(meta) + '</em></div></div></div>';
  }
  function htmlHero(modo, r, agoraExiste) {
    var topo, rod;
    if (modo === "agora") {
      topo = '<span class="h-rot"><span class="ponto"></span>AGORA</span><span class="chip">' + esc((r.tipo || "REUNIÃO").toUpperCase()) + '</span>';
      rod = '<span>' + esc(r.inicio) + ' – ' + esc(r.fim) + '</span><span class="verde" data-r="rest"></span>';
    } else if (r) {
      topo = '<span class="h-rot">EM SEGUIDA · ' + esc(r.inicio) + '</span><span class="chip">' + esc((r.tipo || "REUNIÃO").toUpperCase()) + '</span>';
      rod = '<span>' + esc(r.inicio) + ' – ' + esc(r.fim) + '</span><span data-r="rest"></span>';
    } else {
      topo = '<span class="h-rot">EM SEGUIDA</span>'; rod = "";
    }
    return '<div class="c-in"><div class="h-band">CHAMADA · COMPAREÇA AGORA</div><div class="c-barra"></div><div class="h-corpo">' +
      '<div class="h-topo">' + topo + '</div>' +
      '<div class="h-tit">' + esc(r ? r.titulo : (agoraExiste ? "Sem mais reuniões hoje" : "Sem mais reuniões hoje")) + '</div>' +
      '<div class="h-loc">' + esc(r ? r.local : "") + '</div>' +
      (modo === "agora" ? '<div class="progresso"><div class="progresso-barra" data-r="barra"></div></div>' : '') +
      '<div class="h-rod">' + rod + '</div></div></div>';
  }

  /* ---------- sincroniza os cards com os dados ---------- */
  var heroAgoraId = null, primeiraVez = true, tChamada = null;

  function efeito(c, r) {
    var inner = c.el.firstElementChild; if (!inner || !r._flash) return;
    if (r._flash === "nova" || r._flash === "reagendada") {
      anima(inner, [{ backgroundColor: "#ffd24a" }], { duration: 800, iterations: 6, direction: "alternate" });
    } else if (r._flash === "cancelada") {
      anima(inner, [{ transform: "translateX(0)" }, { transform: "translateX(-22px)" }, { transform: "translateX(20px)" },
        { transform: "translateX(-14px)" }, { transform: "translateX(10px)" }, { transform: "translateX(0)" }], { duration: 650 });
    }
    r._flash = null;
  }

  function atualizarCards(t, ms) {
    var atual = emAndamento(t), prox = achaProximo(t);
    var vis = visiveis(t, ms);
    var estados = {};
    vis.forEach(function (r) { estados[r.id] = estadoDe(r, t, prox); });
    var querer = {};

    // --- AGORA (grande) ---
    if (atual) {
      var ca = cards["agora"];
      if (!ca) { ca = criarCard("agora", "hero-agora"); definirTier(ca, "A"); ca.novo = true; }
      var sigA = [atual.id, atual.titulo, atual.local, atual.inicio, atual.fim, atual.tipo].join("|");
      if (ca.sig !== sigA) {
        ca.el.innerHTML = htmlHero("agora", atual); ca.sig = sigA;
        ca.refBarra = ca.el.querySelector('[data-r="barra"]'); ca.refRest = ca.el.querySelector('[data-r="rest"]');
        if (ca.novo) { entrar(ca); ca.novo = false; } else troca(ca.el.firstElementChild);
      }
      if (heroAgoraId !== atual.id) { if (!primeiraVez) chamar(ca); heroAgoraId = atual.id; }
      var pct = Math.max(0, Math.min(1, (t - inicio(atual)) / (fim(atual) - inicio(atual))));
      if (ca.refBarra) ca.refBarra.style.transform = "scaleX(" + pct + ")";
      if (ca.refRest) ca.refRest.textContent = "Termina em " + tempoTexto(fim(atual) - t);
      querer["agora"] = true;
    } else { heroAgoraId = null; }

    // --- EM SEGUIDA ---
    var cs = cards["seguinte"];
    var tierS = atual ? "B" : "A";
    if (!cs) { cs = criarCard("seguinte", "hero-seguinte"); cs.novo = true; }
    definirTier(cs, tierS);
    var sigS = [prox ? prox.id : "-", prox && prox.titulo, prox && prox.local, prox && prox.inicio, prox && prox.fim, prox && prox.tipo, tierS].join("|");
    if (cs.sig !== sigS) {
      cs.el.innerHTML = htmlHero("seguinte", prox, !!atual); cs.sig = sigS;
      cs.refRest = cs.el.querySelector('[data-r="rest"]');
      if (cs.novo) { entrar(cs); cs.novo = false; } else troca(cs.el.firstElementChild);
    }
    if (prox && cs.refRest) cs.refRest.textContent = "em " + tempoTexto(inicio(prox) - t);
    var aviso = !!prox && (inicio(prox) - t <= C.avisoMinutos * 60);
    cs.el.classList.toggle("pulsa", aviso);
    querer["seguinte"] = true;

    // --- reuniões da programação ---
    vis.forEach(function (r) {
      var est = estados[r.id];
      if (atual && r.id === atual.id) return;                 // já aparece no card AGORA
      if (est === "proxima") return;                           // já aparece em EM SEGUIDA
      var chave = "r" + r.id, c = cards[chave];
      var tier = est === "concluida" ? "D" : (est === "cancelada" || est === "pendente" || est === "andamento") ? "C1" : "C2";
      if (!c) { c = criarCard(chave, ""); c.novo = true; }
      definirTier(c, tier);
      var sig = [r.id, r.inicio, r.fim, est, r.titulo, r.local, r.tipo, r.antes].join("|");
      if (c.sig !== sig) {
        c.el.innerHTML = htmlReuniao(r, est); c.sig = sig;
        c.el.setAttribute("data-status", est);
        if (c.novo) { entrar(c); c.novo = false; }
        c.el.classList.toggle("pulsa-ambar", est === "pendente");
        if (c.estAnt && c.estAnt !== est) anima(c.el.firstElementChild, [{ transform: "scale(.94)" }, { transform: "scale(1.04)", offset: .5 }, { transform: "scale(1)" }], { duration: 700, easing: "ease-out" });
        c.estAnt = est;
      }
      efeito(c, r);
      querer[chave] = true;
    });

    // --- remove o que saiu ---
    lista.slice().forEach(function (c) { if (!querer[c.chave]) removerCard(c); });
    primeiraVez = false;
  }

  function chamar(c) {
    c.el.classList.add("chamando", "pulsa");
    clearTimeout(tChamada);
    tChamada = setTimeout(function () { c.el.classList.remove("chamando", "pulsa"); }, C.chamadaDuracaoMs);
  }

  /* ---------- movimento: travessia contínua, sempre no mesmo sentido ---------- */
  // Rede de segurança (quase nunca age): se um card mudou de tamanho e ficou perto demais do da frente,
  // o de trás alivia o passo até a distância voltar, sem desviar nem quicar.
  function seguranca(dt) {
    for (var f = 0; f < FAIXAS.length; f++) {
      var F = FAIXAS[f], g = [], i;
      for (i = 0; i < lista.length; i++) if (!lista[i].saindo && lista[i].f === f) g.push(lista[i]);
      if (g.length < 2) continue;
      g.sort(function (a, b) { return a.u - b.u; });
      for (i = 0; i < g.length; i++) {
        var a = g[i], b = g[(i + 1) % g.length];                 // b vem logo à frente de a
        var falta = a.w + GAP_MIN - mod(b.u - a.u, F.anel);
        if (falta > 0) {
          a.u -= Math.min(falta, 0.4 * F.v * VEL * dt);
          if (a.u < -ENTRADA) a.u += F.anel;
        }
      }
    }
  }

  function fisica(dt) {
    var i, c, F;
    for (i = 0; i < lista.length; i++) {
      c = lista[i]; if (c.f < 0) continue;
      F = FAIXAS[c.f];
      c.u += F.v * VEL * dt;
      if (c.u >= F.anel - ENTRADA) c.u -= F.anel;               // saiu por um lado: volta pelo lado oposto
    }
    seguranca(dt);
    for (i = 0; i < lista.length; i++) {
      c = lista[i]; if (c.f < 0) continue;
      F = FAIXAS[c.f];
      var alvo = F.top + c.yf * (F.h - c.h);                     // altura fixa na faixa (só acomoda mudança de tamanho)
      c.y += (alvo - c.y) * Math.min(1, dt * 3);
      c.el.style.transform = "translate3d(" + xDe(c).toFixed(2) + "px," + c.y.toFixed(2) + "px,0)";
    }
  }

  var ultimoQuadro = 0, intervaloMin = 1000 / (C.fpsMax || 60);
  function quadro(ts) {
    requestAnimationFrame(quadro);
    if (ts - ultimoQuadro < intervaloMin - 2) return;
    var dt = Math.min(0.05, (ts - ultimoQuadro) / 1000);
    ultimoQuadro = ts;
    fisica(dt);
  }

  /* ---------- destaque periódico: abre as próximas reuniões, mostra e some ---------- */
  var DEST = C.destaque || {};
  var elProx = $("#proximas"), proxAberto = false, proxSig = "", tDestFecha = null;

  function proximaUma(t) {
    return reunioes.filter(function (r) { return !r.cancelada && t < inicio(r); })
      .sort(function (a, b) { return inicio(a) - inicio(b) || cmpId(a, b); })[0] || null;
  }
  function desenharProximas(t) {
    var r = proximaUma(t);
    var sig = r ? [r.id, r.inicio, r.fim, r.titulo, r.local, r.tipo, r.pendente, r.antes, tempoTexto(inicio(r) - t)].join("|") : "-";
    if (sig === proxSig) return;
    proxSig = sig;
    var corpo;
    if (r) {
      var meta = (r.tipo || "REUNIÃO").toUpperCase() + (r.antes ? " · ANTES " + r.antes : "");
      corpo = '<div class="px-grande' + (r.pendente ? ' pend' : '') + '"><div class="px-barra"></div><div class="px-corpo">' +
        '<div class="px-topo"><span class="px-rot">PRÓXIMA REUNIÃO</span><span class="px-quando">em ' + tempoTexto(inicio(r) - t) + '</span></div>' +
        '<div class="px-hora">' + esc(r.inicio) + '<small> – ' + esc(r.fim) + '</small></div>' +
        '<div class="px-nome">' + esc(r.titulo) + '</div>' +
        '<div class="px-local">' + esc(r.local) + '<em>' + esc(meta) + '</em></div></div></div>';
    } else corpo = '<div class="px-vazio">Sem mais reuniões hoje</div>';
    elProx.innerHTML = '<div class="px-painel">' + corpo + '</div>';
  }
  function abrirProximas() {
    if (!elProx || proxAberto || pausadoReinicio) return;
    proxSig = ""; desenharProximas(agoraSeg());
    proxAberto = true; elProx.classList.add("on");
    clearTimeout(tDestFecha);
    tDestFecha = setTimeout(fecharProximas, (DEST.duracaoSeg || 7) * 1000);
  }
  function fecharProximas() {
    proxAberto = false; clearTimeout(tDestFecha);
    if (elProx) elProx.classList.remove("on");
  }
  // abre quando a próxima reunião chega em cada marco (ex.: faltando 10 min e faltando 5 min)
  var proxVistos = {};
  function verificarProximas(t) {
    if (!elProx || DEST.ativo === false) return;
    var p = proximaUma(t); if (!p) return;
    var falta = (inicio(p) - t) / 60, marcos = DEST.minutosAntes || [10, 5], abrir = false;
    marcos.forEach(function (m) {
      var k = p.id + "|" + p.inicio + "|" + m;
      if (falta <= m && !proxVistos[k]) { proxVistos[k] = true; abrir = true; }
    });
    if (abrir) abrirProximas();
  }

  var pausadoReinicio = false;

  /* ---------- laço de dados (4x por segundo; o movimento é outro laço) ---------- */
  function tick() {
    var ms = performance.now();
    var dt = (ms - ultimoMs) / 1000;
    ultimoMs = ms;

    var t = agoraSeg();
    renderRelogio(t);

    if (pausadoReinicio) return;
    atualizarCards(t, ms);
    verificarProximas(t);
    if (proxAberto) desenharProximas(t);          // contagem regressiva ao vivo enquanto aberto
  }

  /* ---------- ajuste de tela ---------- */
  var palco = $("#palco");
  function ajustar() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    palco.style.transform = "translate(-50%,-50%) scale(" + s + ")";
  }
  window.addEventListener("resize", ajustar);

  /* ---------- começar ---------- */
  ajustar();
  carregar();
  tick();
  setInterval(tick, 250);
  requestAnimationFrame(quadro);
  if (SB) {                                            // dados reais: busca já e repete a cada 2 min
    atualizarDados();
    setInterval(atualizarDados, SB.intervaloMs || 120000);
  }
})();
