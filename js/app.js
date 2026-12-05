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

  /* ---------- dias: 0 = hoje, 1 = amanhã, 2 = depois de amanhã (calculado ao vivo pelo relógio de Bahia) ---------- */
  var hojeStr = "";
  function numDia(iso) { var p = String(iso).split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000; }
  function somaDias(iso, n) { return new Date((numDia(iso) + n) * 86400000).toISOString().slice(0, 10); }
  function diaDe(r) { return Math.round(numDia(r.data) - numDia(hojeStr)); }
  function eHoje(r) { return diaDe(r) === 0; }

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
  hojeStr = (function () { var b = bahia(); return b.ano + "-" + pad(b.mes) + "-" + pad(b.dia); })();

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
    var lista = reunioes.filter(function (r) { return eHoje(r) && !r.cancelada && t < inicio(r); });
    lista.sort(function (a, b) { return inicio(a) - inicio(b) || cmpId(a, b); });
    return lista[0] || null;
  }
  function estadoDe(r, t, prox) {
    if (diaDe(r) > 0) return r.cancelada ? "cancelada" : r.pendente ? "pendente" : "confirmada";   // amanhã e depois: sem relógio
    if (r.cancelada) return "cancelada";
    if (t >= fim(r)) return "concluida";
    if (t >= inicio(r)) return "andamento";
    if (r.pendente) return "pendente";
    if (prox && prox.id === r.id) return "proxima";
    return "confirmada";
  }
  function emAndamento(t) {
    var lista = reunioes.filter(function (r) { return eHoje(r) && !r.cancelada && t >= inicio(r) && t < fim(r); });
    lista.sort(function (a, b) { return inicio(a) - inicio(b) || cmpId(a, b); });
    return lista[0] || null;
  }
  /* Hoje e amanhã nunca são cortados para dar lugar ao 3º dia; o 3º dia só entra se sobrar espaço (maxLinhas). */
  function visiveis(t, ms) {
    var hoje = reunioes.filter(function (r) {
      if (!eHoje(r)) return false;
      if (r.cancelada) { return t < fim(r) || (r.canceladaEm ? ms - r.canceladaEm < C.cancelamentoVisivelMs : false); }
      return true;
    });
    var concl = hoje.filter(function (r) { return !r.cancelada && t >= fim(r); })
      .sort(function (a, b) { return fim(b) - fim(a); })
      .slice(0, C.maxConcluidas).map(function (r) { return r.id; });
    hoje = hoje.filter(function (r) { return r.cancelada || t < fim(r) || concl.indexOf(r.id) >= 0; });
    var porHora = function (a, b) { return inicio(a) - inicio(b) || a.titulo.localeCompare(b.titulo); };
    hoje.sort(porHora);
    var amanha = reunioes.filter(function (r) { return diaDe(r) === 1; }).sort(porHora);
    var base = hoje.concat(amanha).slice(0, 20);
    var terceiro = (C.dias && C.dias.terceiroDia === false) ? [] : reunioes.filter(function (r) { return diaDe(r) === 2; }).sort(porHora);
    return base.concat(terceiro.slice(0, Math.max(0, (C.maxLinhas || 9) - base.length)));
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
  var SEM_CURTO = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
  var SEM_LONGO = ["DOMINGO", "SEGUNDA-FEIRA", "TERÇA-FEIRA", "QUARTA-FEIRA", "QUINTA-FEIRA", "SEXTA-FEIRA", "SÁBADO"];
  function dataCurta(iso) { var p = iso.split("-"); return p[2] + "/" + p[1]; }
  function semanaDe(iso) { return new Date(numDia(iso) * 86400000).getUTCDay(); }
  function rotuloDia(r) {                                  // "AMANHÃ · 04/12" · "SÁBADO · 05/12"
    var d = diaDe(r);
    return (d === 1 ? "AMANHÃ" : SEM_LONGO[semanaDe(r.data)]) + " · " + dataCurta(r.data);
  }
  var ROTULO_TIPO = { reuniao: "REUNIÃO", atividade: "ATIVIDADE", evento: "EVENTO" };
  function mapearLinha(row) {
    var ini = hhmm(row.horario_inicio);
    if (!ini) return null;
    var fimH = hhmm(row.horario_fim) || paraHora(paraSeg(ini) + 3600);
    var sit = String(row.situacao || "confirmada");
    return {
      id: row.id, data: String(row.data || dataHoje()).slice(0, 10), inicio: ini, fim: fimH,
      titulo: row.titulo || "(sem título)", tipo: ROTULO_TIPO[row.tipo] || String(row.tipo || "REUNIÃO").toUpperCase(), local: row.local || "",
      antes: sit === "reagendada" && row.horario_anterior ? hhmm(row.horario_anterior) : "",
      cancelada: sit === "cancelada", pendente: sit === "nova" || sit === "reagendada", situacao: sit
    };
  }
  function buscarSupabase() {
    var hoje = dataHoje();
    var url = SB.url.replace(/\/$/, "") + "/rest/v1/programacao?select=id,data,titulo,tipo,local,horario_inicio,horario_fim,situacao,horario_anterior" +
      "&data=gte." + hoje + "&data=lte." + somaDias(hoje, 2) + "&ativo=eq.true&order=data.asc,horario_inicio.asc,ordem.asc";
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
      if (r.data !== n.data) { r.data = n.data; r._marca = true; r._flash = "reagendada"; }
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
  /* ---------- sincronização: tempo real (Supabase Realtime) + busca de segurança ----------
     - Qualquer mudança em programacao/ilustracoes chega na hora pelo Realtime (WebSocket).
     - Se o Realtime cair, a TV continua mostrando o último conteúdo e busca a cada 30 s até voltar.
     - Com o Realtime ligado, ainda há uma busca de segurança a cada 5 min (intervaloMs).
     - Respostas antigas nunca sobrescrevem dados mais novos (numeração das buscas). */
  var seqBusca = 0, seqAplicada = 0, rtOk = false, tDeb = null, semConexao = false;
  function marcaConexao(ok) {
    semConexao = !ok;
    $("#statusConexao").textContent = ok ? "" : "Sem conexão · mantendo dados anteriores";
  }
  function atualizarDados() {
    var minha = ++seqBusca;
    return buscarSupabase().then(function (remotos) {
      if (minha < seqAplicada) return;                 // resposta velha: descarta
      seqAplicada = minha;
      sincronizar(remotos);
      marcaConexao(true);
    }).catch(function () { marcaConexao(false); });     // mantém o que já está na tela
  }
  function agendarDados() { clearTimeout(tDeb); tDeb = setTimeout(atualizarDados, 150); }
  function agendarMidia() { clearTimeout(agendarMidia.t); agendarMidia.t = setTimeout(atualizarMidia, 150); }
  function iniciarRealtime() {
    if (!window.supabase || !window.supabase.createClient) return;
    try {
      var cli = window.supabase.createClient(SB.url, SB.chave, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
      cli.channel("tv-sec")
        .on("postgres_changes", { event: "*", schema: "public", table: "programacao" }, agendarDados)
        .on("postgres_changes", { event: "*", schema: "public", table: "ilustracoes" }, agendarMidia)
        .subscribe(function (st) {
          rtOk = st === "SUBSCRIBED";
          if (rtOk) { atualizarDados(); atualizarMidia(); }   // ao (re)conectar, sincroniza o que pode ter se perdido
        });
    } catch (e) { rtOk = false; }
  }
  var contSeg = 0, diaVisto = dataHoje();
  function vigiaSync() {                                // roda a cada 30 s
    contSeg++;
    var virouDia = diaVisto !== dataHoje();
    if (virouDia) diaVisto = dataHoje();
    var segura = Math.max(1, Math.round((SB.intervaloMs || 300000) / 30000));
    if (virouDia || !rtOk || semConexao || contSeg % segura === 0) { atualizarDados(); atualizarMidia(); }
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
    D:  { w: 320, h: 132 },   // concluída (menor)
    M:  { w: 456, h: 256 }    // foto ou vídeo (16:9), mesma faixa da agenda (altura máxima da faixa)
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
  // linhas 2 e 3 misturadas: cada tipo (reunião, foto, vídeo) é repartido por igual entre as duas, alternando
  function faixaPorTipo(c) {
    var kind = c.kind || "r", n = { 1: 0, 2: 0 }, tot = { 1: 0, 2: 0 };
    lista.forEach(function (o) {
      if (o === c || o.saindo || o.hero || !(o.f === 1 || o.f === 2)) return;
      tot[o.f]++; if ((o.kind || "r") === kind) n[o.f]++;
    });
    if (n[1] !== n[2]) return n[1] < n[2] ? 1 : 2;
    if (tot[1] !== tot[2]) return tot[1] < tot[2] ? 1 : 2;
    return 1;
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
    var f = c.hero ? 0 : faixaPorTipo(c), F = FAIXAS[f], melhor = null, melhorVis = false, melhorNota = -Infinity;
    for (var tent = 0; tent < 6 && melhor === null; tent++) {
      for (var u = -ENTRADA; u < F.anel - ENTRADA; u += 12) {
        var s = folga(f, u, c.w, c);
        if (s < 0) continue;
        if (c.media) { melhor = u; break; }                    // mídia: primeiro encaixe, mantém a ordem cadastrada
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
    var futuro = diaDe(r) > 0;
    var pil = futuro && est === "confirmada" ? (diaDe(r) === 1 ? "AMANHÃ" : SEM_CURTO[semanaDe(r.data)])
      : est === "concluida" ? SVG_CHECK + ROTULO[est]
      : est === "cancelada" ? SVG_X + ROTULO[est]
      : est === "andamento" ? '<span class="pt"></span>' + ROTULO[est]
      : est === "pendente" ? (r.antes ? "Reagendada" : "Nova reunião")
      : ROTULO[est];
    var meta = (futuro ? rotuloDia(r) + " · " : "") + (r.tipo || "REUNIÃO").toUpperCase() + (r.antes ? " · ANTES " + r.antes : "");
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
    if (diaDe(r) > 0) { r._flash = null; return; }          // amanhã e depois: nunca piscam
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
      var dd = diaDe(r), sig = [r.id, r.data, dd, r.inicio, r.fim, est, r.titulo, r.local, r.tipo, r.antes].join("|");
      if (c.sig !== sig) {
        c.el.innerHTML = htmlReuniao(r, est); c.sig = sig;
        c.el.setAttribute("data-status", est);
        c.el.setAttribute("data-dia", dd);
        if (c.novo) { entrar(c); c.novo = false; }
        c.el.classList.toggle("pulsa-ambar", est === "pendente" && dd === 0);
        if (c.estAnt && c.estAnt !== est && dd === 0) anima(c.el.firstElementChild, [{ transform: "scale(.94)" }, { transform: "scale(1.04)", offset: .5 }, { transform: "scale(1)" }], { duration: 700, easing: "ease-out" });
        c.estAnt = est;
      }
      efeito(c, r);
      querer[chave] = true;
    });

    // --- fotos e vídeos publicados (cards normais na faixa da agenda) ---
    sincronizarMidiaCards(querer);

    // --- remove o que saiu ---
    lista.slice().forEach(function (c) { if (!querer[c.chave]) removerCard(c); });
    primeiraVez = false;
    ritmoVideos();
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
      c.el.style.transform = c.media
        ? "translate3d(" + Math.round(xDe(c)) + "px," + Math.round(c.y) + "px,0)"   // mídia em pixel inteiro: nítida (sem reamostragem)
        : "translate3d(" + xDe(c).toFixed(2) + "px," + c.y.toFixed(2) + "px,0)";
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
  var elProx = $("#proximas"), proxAberto = false, proxSig = "", tDestFecha = null, proxModo = "prox", proxCat = "", ultimoFecha = 0, ultimoMostrado = {};

  function proximaUma(t) {
    return reunioes.filter(function (r) { return eHoje(r) && !r.cancelada && t < inicio(r); })
      .sort(function (a, b) { return inicio(a) - inicio(b) || cmpId(a, b); })[0] || null;
  }
  var proxAlvo = null;
  function desenharAndamento(t) {                          // aviso do ciclo EM ANDAMENTO (verde, "termina em …")
    var r = proxAlvo ? achar(proxAlvo) : null;
    if (!r || !eHoje(r) || r.cancelada || t >= fim(r)) return;
    var sig = "A|" + [r.id, r.inicio, r.fim, r.titulo, r.local, r.tipo, r.pendente, r.antes, tempoTexto(fim(r) - t)].join("|");
    if (sig === proxSig) return;
    proxSig = sig;
    var meta = (r.tipo || "REUNIÃO").toUpperCase() + (r.antes ? " · ANTES " + r.antes : "");
    elProx.innerHTML = '<div class="px-painel"><div class="px-grande and' + (r.pendente ? ' pend' : '') + '"><div class="px-barra"></div><div class="px-corpo">' +
      '<div class="px-topo"><span class="px-rot">EM ANDAMENTO</span><span class="px-quando">termina em ' + tempoTexto(fim(r) - t) + '</span></div>' +
      '<div class="px-hora">' + esc(r.inicio) + '<small> – ' + esc(r.fim) + '</small></div>' +
      '<div class="px-nome">' + esc(r.titulo) + '</div>' +
      '<div class="px-local">' + esc(r.local) + '<em>' + esc(meta) + '</em></div></div></div></div>';
  }
  /* Aviso do CARROSSEL: uma reunião por vez, no estilo do painel, conforme a categoria (and/prox/outro/cancel/conc). */
  function desenharCarrossel(t) {
    var r = proxAlvo ? achar(proxAlvo) : null;
    if (!r) return;
    var cat = proxCat, d = diaDe(r), rot, quando, cls = "";
    if (cat === "and") { rot = "EM ANDAMENTO"; quando = "termina em " + tempoTexto(Math.max(0, fim(r) - t)); }
    else if (cat === "prox") { rot = "PRÓXIMA REUNIÃO"; quando = "em " + tempoTexto(Math.max(0, inicio(r) - t)); }
    else if (cat === "cancel") { rot = "CANCELADA"; quando = d > 0 ? rotuloDia(r) : "cancelada"; cls = " canc"; }
    else if (cat === "conc") { rot = "CONCLUÍDA"; quando = "encerrou às " + r.fim; cls = " conc"; }
    else if (d > 0) { rot = rotuloDia(r); quando = "às " + r.inicio; cls = " pend"; }                 // outros dias: amarelo, fixo
    else { rot = "HOJE"; quando = "em " + tempoTexto(Math.max(0, inicio(r) - t)); }
    if (cat !== "cancel" && cat !== "conc" && r.pendente && d === 0) cls += " pend";
    var sig = "C|" + [cat, r.id, r.inicio, r.fim, r.titulo, r.local, r.tipo, r.antes, quando].join("|");
    if (sig === proxSig) return;
    proxSig = sig;
    var meta = (r.tipo || "REUNIÃO").toUpperCase() + (r.antes ? " · ANTES " + r.antes : "");
    elProx.innerHTML = '<div class="px-painel"><div class="px-grande' + cls + '"><div class="px-barra"></div><div class="px-corpo">' +
      '<div class="px-topo"><span class="px-rot">' + esc(rot) + '</span><span class="px-quando">' + esc(quando) + '</span></div>' +
      '<div class="px-hora">' + esc(r.inicio) + '<small> – ' + esc(r.fim) + '</small></div>' +
      '<div class="px-nome">' + esc(r.titulo) + '</div>' +
      '<div class="px-local">' + esc(r.local) + '<em>' + esc(meta) + '</em></div></div></div></div>';
  }
  function desenharProximas(t) {
    if (proxModo === "car") { desenharCarrossel(t); return; }
    if (proxModo === "and") { desenharAndamento(t); return; }
    var r = (proxAlvo && achar(proxAlvo) && eHoje(achar(proxAlvo)) && !achar(proxAlvo).cancelada && t < inicio(achar(proxAlvo))) ? achar(proxAlvo) : proximaUma(t);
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
  function abrirProximas(id, modo, cat, segFixo) {
    if (!elProx || proxAberto || pausadoReinicio) return;     // nunca dois avisos ao mesmo tempo
    if (midAberto) fecharMidia(true);                          // aviso de reunião sempre passa na frente da foto/vídeo em destaque
    proxModo = modo === "and" ? "and" : modo === "car" ? "car" : "prox"; proxCat = cat || "";
    proxAlvo = id || null;
    var ra = id ? achar(id) : null; if (ra) ultimoMostrado[chaveR(ra)] = Date.now();
    proxSig = ""; desenharProximas(agoraSeg());
    proxAberto = true; elProx.classList.add("on");
    clearTimeout(tDestFecha);
    var seg = segFixo || (proxModo === "and" ? (DEST.andamentoDuracaoSeg || 5) : proxModo === "car" ? (DEST.carrosselDuracaoSeg || 6) : (DEST.duracaoSeg || 6));
    tDestFecha = setTimeout(fecharProximas, seg * 1000);
  }
  function fecharProximas() {
    proxAberto = false; clearTimeout(tDestFecha); proxAlvo = null; proxModo = "prox"; proxCat = ""; ultimoFecha = Date.now();
    if (elProx) elProx.classList.remove("on");
  }
  /* Aviso de tela inteira: aos 30 min do início e depois a cada 4 min, até a reunião começar.
     Tudo calculado pelo relógio e pelos horários cadastrados; cada (reunião, horário, aviso) aparece uma só vez.
     Com duas reuniões próximas, os avisos entram um após o outro (nunca dois ao mesmo tempo). */
  var proxVistos = {}, CHAVE_VISTOS = "tvsec.vistos." + hojeStr;
  try { var salvo = sessionStorage.getItem(CHAVE_VISTOS); if (salvo) proxVistos = JSON.parse(salvo) || {}; } catch (e) {}   // F5 não repete avisos já exibidos
  function marcarVisto(chave) {
    proxVistos[chave] = true;
    try { sessionStorage.setItem(CHAVE_VISTOS, JSON.stringify(proxVistos)); } catch (e) {}
  }
  function verificarProximas(t) {
    if (!elProx || DEST.ativo === false || proxAberto) return;
    if (Date.now() - ultimoFecha < (DEST.intervaloMinSeg != null ? DEST.intervaloMinSeg : 90) * 1000) return;   // intervalo mínimo (1 min 30 s) entre o fim de um aviso e o início do próximo
    var i, r, k, chave;
    /* CICLO 0 — CANCELADAS (hoje) em tela inteira: avisa na hora em que o cancelamento chega e repete a cada
       4 min enquanto o cancelamento estiver visível (10 min). Cancelamento já existente ao ligar a TV só avisa
       dentro dos 30 min que antecedem o horário, para não repetir o dia todo. Cada (reunião, aviso) aparece uma só vez. */
    var CAN = DEST.cancelada || {};
    if (CAN.ativo !== false) {
      var repC = (CAN.repetirMinutos || 4) * 60, antesC = (DEST.avisoMinutos || 30) * 60, msC = performance.now();
      var canc = reunioes.filter(function (x) {
        if (!eHoje(x) || !x.cancelada) return false;
        return x.canceladaEm ? (msC - x.canceladaEm < C.cancelamentoVisivelMs) : (t < fim(x) && inicio(x) - t <= antesC);
      }).sort(function (a, b) { return inicio(a) - inicio(b) || cmpId(a, b); });
      for (i = 0; i < canc.length; i++) {
        r = canc[i];
        k = r.canceladaEm ? "v" + Math.floor((msC - r.canceladaEm) / (repC * 1000)) : "p" + Math.floor(t / repC);
        chave = "C|" + r.id + "|" + r.data + "|" + r.inicio + "|" + k;
        if (!proxVistos[chave]) { marcarVisto(chave); abrirProximas(r.id, "car", "cancel", CAN.duracaoSeg || 7); return; }
      }
    }
    /* CICLO 1 — PRÓXIMAS (prioridade): aos 30 min e a cada 2 min até começar. */
    var antes = (DEST.avisoMinutos || 30) * 60, rep = (DEST.repetirMinutos || 2) * 60;
    var cand = reunioes.filter(function (x) { return eHoje(x) && !x.cancelada && t < inicio(x) && inicio(x) - t <= antes; })
      .sort(function (a, b) { return inicio(a) - inicio(b) || cmpId(a, b); });
    for (i = 0; i < cand.length; i++) {
      r = cand[i]; k = Math.floor((antes - (inicio(r) - t)) / rep); chave = r.id + "|" + r.data + "|" + r.inicio + "|" + k;
      if (!proxVistos[chave]) { marcarVisto(chave); abrirProximas(r.id, "prox"); return; }
    }
    /* CICLO 2 — EM ANDAMENTO: ao começar e a cada 3 min até o fim. Só entra quando não há aviso de PRÓXIMA devido;
       se coincidirem, a próxima vai primeiro e este espera a vez (a janela de 3 min comporta a espera). */
    var repA = (DEST.andamentoRepetirMinutos || 3) * 60;
    var and = reunioes.filter(function (x) { return eHoje(x) && !x.cancelada && t >= inicio(x) && t < fim(x); })
      .sort(function (a, b) { return inicio(a) - inicio(b) || cmpId(a, b); });
    for (i = 0; i < and.length; i++) {
      r = and[i]; k = Math.floor((t - inicio(r)) / repA); chave = "A|" + r.id + "|" + r.data + "|" + r.inicio + "|" + k;
      if (!proxVistos[chave]) { marcarVisto(chave); abrirProximas(r.id, "and"); return; }
    }
    /* CICLO 3 — CARROSSEL: a cada 2 min mostra uma reunião, mesmo sem nenhum evento próximo (a TV nunca fica minutos sem programação). */
    if (DEST.carrossel !== false) carrossel(t);
  }

  /* Carrossel: ordem de prioridade fixa — 1) em andamento, 2) próximas (≤ 30 min), 3) demais (hoje mais tarde e outros dias),
     4) canceladas, 5) concluídas; dentro de cada grupo, do horário mais próximo para o mais distante.
     A cada 2 min mostra o PRIMEIRO da fila que ainda não passou na rodada; quando todos passaram, recomeça (nada repete enquanto há outros).
     Só roda quando nenhum outro aviso está na tela (os ciclos de próxima/em andamento têm vez primeiro). */
  var carVistos = {}, carSlot = -1;
  function chaveR(r) { return r.id + "|" + r.data + "|" + r.inicio; }
  function filaCarrossel(t, ms) {
    var antes = (DEST.avisoMinutos || 30) * 60, A = [], P = [], O = [], X = [], K = [];
    reunioes.forEach(function (r) {
      var d = diaDe(r);
      if (d < 0 || d > 2) return;
      if (r.cancelada) { if (d > 0 || t < fim(r) || (r.canceladaEm && ms - r.canceladaEm < C.cancelamentoVisivelMs)) X.push(r); return; }
      if (d > 0) { O.push(r); return; }
      if (t >= fim(r)) K.push(r);
      else if (t >= inicio(r)) A.push(r);
      else if (inicio(r) - t <= antes) P.push(r);
      else O.push(r);
    });
    var porHora = function (a, b) { return (a.data < b.data ? -1 : a.data > b.data ? 1 : 0) || inicio(a) - inicio(b) || cmpId(a, b); };
    A.sort(porHora); P.sort(porHora); O.sort(porHora); X.sort(porHora);
    K.sort(function (a, b) { return fim(b) - fim(a) || cmpId(a, b); });      // concluída mais recente primeiro
    var tag = function (arr, cat) { return arr.map(function (r) { return { r: r, cat: cat }; }); };
    // canceladas entram no rodízio junto com as demais (ordenadas por data e horário), em vez de ficarem só no fim da fila
    var OX = tag(O, "outro").concat(tag(X, "cancel")).sort(function (a, b) { return porHora(a.r, b.r); });
    return tag(A, "and").concat(tag(P, "prox"), OX, tag(K, "conc"));
  }
  function carrossel(t) {
    var slot = Math.floor(t / ((DEST.carrosselMinutos || 2) * 60));
    if (slot === carSlot) return;
    var ms = performance.now(), fila = filaCarrossel(t, ms);
    if (!fila.length) return;                                                  // nada para mostrar (ex.: dados ainda carregando): não gasta a vez
    carSlot = slot;
    var pend = fila.filter(function (x) { return !carVistos[chaveR(x.r)]; });
    if (!pend.length) { carVistos = {}; pend = fila; }                         // rodada completa: recomeça pela prioridade
    var agora = Date.now();
    var pick = pend.filter(function (x) { var u = ultimoMostrado[chaveR(x.r)]; return !u || agora - u > 170000; })[0] || pend[0];   // evita repetir quem acabou de aparecer
    carVistos[chaveR(pick.r)] = true;
    abrirProximas(pick.r.id, "car", pick.cat);
  }

  var pausadoReinicio = false;

  /* ---------- fotos e vídeos (aba Ilustrações do administrador) ----------
     Passam na MESMA faixa da agenda (direita → esquerda), como cards normais, sem destaque:
     entram na ordem cadastrada, em loop contínuo, junto com as reuniões.
     Vídeo toca mudo e em repetição só enquanto está na tela. Arquivo quebrado é retirado. */
  var MID = C.midia || {};
  var midias = [], midiaAssin = "", quebradas = {};
  function urlMidia(m) { return SB.url.replace(/\/$/, "") + "/storage/v1/object/public/ilustracoes/" + String(m.arquivo_path).split("/").map(encodeURIComponent).join("/"); }
  function buscarMidia() {
    var url = SB.url.replace(/\/$/, "") + "/rest/v1/ilustracoes?select=id,titulo,tipo,arquivo_path,duracao_seg,ordem,atualizado_em&publicado=eq.true&order=ordem.asc,criado_em.asc";
    var ctl = window.AbortController ? new AbortController() : null, tmo = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
    return fetch(url, { headers: { apikey: SB.chave, Authorization: "Bearer " + SB.chave }, signal: ctl ? ctl.signal : undefined, cache: "no-store" })
      .then(function (r) { clearTimeout(tmo); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  }
  function atualizarMidia() {
    return buscarMidia().then(function (rows) {
      var assin = JSON.stringify(rows);
      if (assin === midiaAssin) return;
      midiaAssin = assin; midias = rows;
    }).catch(function () { /* mantém as mídias já carregadas */ });
  }
  function htmlMidia(m, chave) {
    var u = urlMidia(m);
    var tag = m.tipo === "video"
      ? '<video src="' + u + '" muted loop playsinline preload="auto" disablepictureinpicture data-k="' + chave + '"></video>'
      : '<img alt="" decoding="async" src="' + u + '" data-k="' + chave + '">';
    return '<div class="c-in c-midia">' + tag + '</div>';
  }
  arena.addEventListener("error", function (e) {            // arquivo que não abre: some da faixa (volta se o administrador trocar o arquivo)
    var k = e.target && e.target.getAttribute && e.target.getAttribute("data-k");
    if (k && cards[k]) quebradas[k] = cards[k].path;
  }, true);
  function sincronizarMidiaCards(querer) {
    var lista2 = midias.slice(0, MID.max || 12).reverse();   // a 1ª da ordem entra primeiro na faixa
    lista2.forEach(function (m) {
      var chave = "m" + m.id;
      if (quebradas[chave] && quebradas[chave] === m.arquivo_path) return;
      var c = cards[chave];
      if (!c) { c = criarCard(chave, "card-midia"); c.media = true; c.kind = m.tipo === "video" ? "v" : "i"; c.novo = true; }
      definirTier(c, "M");
      var sig = [m.id, m.arquivo_path, m.tipo, m.atualizado_em].join("|");
      if (c.sig !== sig) {
        c.el.innerHTML = htmlMidia(m, chave); c.sig = sig; c.path = m.arquivo_path;
        c.videoEl = c.el.querySelector("video"); if (c.videoEl) c.videoEl.muted = true;
        if (c.novo) { entrar(c); c.novo = false; }
      }
      querer[chave] = true;
    });
  }
  /* ---------- DESTAQUE DE MÍDIA: foto/vídeo em TAMANHO GRANDE (até 1840×1000), de tempos em tempos ----------
     Além de passar na faixa, cada foto/vídeo ganha a tela quase inteira, no tamanho original (sem recompressão),
     em rodízio: uma por vez, a cada "intervaloMin" minutos. Aviso de reunião tem prioridade e fecha o destaque.
     Foto: fica "duracao_seg" segundos. Vídeo: toca até o fim (máx. maxSeg). */
  var MD = MID.destaque || {};
  var elMid = $("#midiaDestaque"), midAberto = false, midIdx = 0, tMidFecha = null, midFimEm = Date.now() - ((MD.intervaloMin || 3) * 60000) + ((MD.primeiroEmSeg || 20) * 1000);
  function fecharMidia(rapido) {
    if (!midAberto) return;
    midAberto = false; clearTimeout(tMidFecha); midFimEm = Date.now();
    elMid.classList.remove("on");
    var v = elMid.querySelector("video"); if (v) { try { v.pause(); } catch (e) {} }
    setTimeout(function () { if (!midAberto) elMid.innerHTML = ""; }, rapido ? 100 : 700);
  }
  function ajustarMidia(el, w, h) {
    if (!w || !h) return;
    var k = Math.min(1840 / w, 1000 / h, MD.ampliarMax || 2);   // encaixa na tela; amplia pouco (no máx. 2x) para não estourar fotos pequenas
    el.style.width = Math.round(w * k) + "px"; el.style.height = Math.round(h * k) + "px";
  }
  function abrirMidia(m) {
    var u = urlMidia(m), el, seg;
    var falha = function () { quebradas["m" + m.id] = m.arquivo_path; fecharMidia(true); };
    if (m.tipo === "video") {
      el = document.createElement("video");
      el.muted = true; el.playsInline = true; el.preload = "auto"; el.setAttribute("disablepictureinpicture", "");
      el.onloadedmetadata = function () { ajustarMidia(el, el.videoWidth, el.videoHeight); };
      el.onended = function () { fecharMidia(); };
      el.onerror = falha;
      el.src = u;
      seg = MD.maxSeg || 120;
    } else {
      el = document.createElement("img"); el.alt = ""; el.decoding = "async";
      el.onload = function () { ajustarMidia(el, el.naturalWidth, el.naturalHeight); };
      el.onerror = falha;
      el.src = u;
      seg = Math.max(3, m.duracao_seg || 10);
    }
    elMid.innerHTML = ""; var q = document.createElement("div"); q.className = "md-quadro"; q.appendChild(el); elMid.appendChild(q);
    midAberto = true; elMid.classList.add("on");
    if (el.tagName === "VIDEO") { var pr = el.play(); if (pr && pr.catch) pr.catch(falha); }
    clearTimeout(tMidFecha); tMidFecha = setTimeout(function () { fecharMidia(); }, seg * 1000);
  }
  function verificarMidia() {
    if (!elMid || MD.ativo === false || midAberto || proxAberto || pausadoReinicio) return;
    if (Date.now() - midFimEm < (MD.intervaloMin || 3) * 60000) return;
    var itens = midias.filter(function (m) { return !(quebradas["m" + m.id] && quebradas["m" + m.id] === m.arquivo_path); });
    if (!itens.length) return;
    var m = itens[midIdx % itens.length]; midIdx++;
    abrirMidia(m);
  }

  function ritmoVideos() {                                  // vídeo só roda quando está à vista (poupa a TV)
    lista.forEach(function (c) {
      if (!c.videoEl) return;
      var x = xDe(c), vis = x + c.w > 0 && x < PALCO_W;
      if (vis && c.videoEl.paused) { var pr = c.videoEl.play(); if (pr && pr.catch) pr.catch(function () {}); }
      else if (!vis && !c.videoEl.paused) c.videoEl.pause();
    });
  }

  /* ---------- laço de dados (4x por segundo; o movimento é outro laço) ---------- */
  function tick() {
    var ms = performance.now();
    var dt = (ms - ultimoMs) / 1000;
    ultimoMs = ms;

    hojeStr = dataHoje();
    var t = agoraSeg();
    renderRelogio(t);

    if (pausadoReinicio) return;
    atualizarCards(t, ms);
    verificarProximas(t);
    verificarMidia();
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
  if (SB) {                                            // dados reais: busca já, liga o tempo real e vigia a conexão
    atualizarDados();
    atualizarMidia();
    iniciarRealtime();
    setInterval(vigiaSync, 30000);
    window.addEventListener("online", function () { atualizarDados(); atualizarMidia(); });
  }
})();
