/* ==========================================================
   CONFIGURAÇÕES DO PAINEL DA TV
   Mexa só nos valores à direita dos dois pontos (:)
   ========================================================== */
window.CONFIG = {
  fuso: "America/Bahia",

  // --- Regras de exibição ---
  maxLinhas: 9,
  maxConcluidas: 2,
  avisoMinutos: 10,
  cancelamentoVisivelMs: 600000,   // reunião cancelada fica riscada por 10 min depois de cancelada
  chamadaDuracaoMs: 9000,

  // --- Interface em fluxo horizontal ---
  fpsMax: 60,
  velocidade: 1.25,       // 1 = original · 1.25 = um pouco mais rápido (legível a distância)

  // --- Destaque "Próxima reunião" ---
  destaque: { ativo: true, avisoMinutos: 30, repetirMinutos: 2, duracaoSeg: 6,      // PRÓXIMAS: 1º aviso aos 30 min, a cada 2 min, 6 s cada
              andamentoRepetirMinutos: 3, andamentoDuracaoSeg: 5,
              carrossel: true, carrosselMinutos: 2, carrosselDuracaoSeg: 6,
              cancelada: { ativo: true, repetirMinutos: 4, duracaoSeg: 7 } },     // CANCELADA (hoje): tela cheia na hora e a cada 4 min enquanto o cancelamento estiver visível (7 s)          // CARROSSEL: a cada 2 min mostra uma reunião por 6 s (nunca fica minutos sem programação)                    // EM ANDAMENTO: ao começar e a cada 3 min até o fim, 5 s cada

  // --- Ilustrações e vídeos (aba Ilustrações do administrador) ---
  midia: { max: 12,
           destaque: { ativo: false, intervaloMin: 3, primeiroEmSeg: 20, maxSeg: 120, ampliarMax: 2 } },   // DESTAQUE: a cada 3 min uma foto/vídeo em tamanho grande (foto: duracao_seg; vídeo: até o fim)
             // fotos e vídeos passam na mesma faixa da agenda (máximo de itens ao mesmo tempo)

  // --- Dias exibidos no letreiro: hoje e amanhã sempre; o 3º dia só se houver espaço ---
  dias: { terceiroDia: true },

  // --- Supabase (mesmo projeto do administrador). Só chave PÚBLICA (anon). NUNCA use service_role. ---
  supabase: {
    url: "https://dwuckwfqnnbmigiwrcum.supabase.co",
    chave: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR3dWNrd2Zxbm5ibWlnaXdyY3VtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyMzUxMTUsImV4cCI6MjExMTgxMTExNX0.G9UU3hzg_BEBmmZr2DaNtdCEXzKYstMOGO2hjNjaXEs",
    intervaloMs: 300000     // busca de segurança (5 min); as mudanças chegam na hora pelo Realtime
  }
};
