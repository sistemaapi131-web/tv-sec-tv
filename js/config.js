
/* ==========================================================
   CONFIGURAÇÕES DO PAINEL DA TV
   ========================================================== */

window.CONFIG = {
  fuso: "America/Bahia",

  // --- Regras de exibição ---
  maxLinhas: 9,
  maxConcluidas: 2,
  avisoMinutos: 10,
  cancelamentoVisivelMs: 600000,
  chamadaDuracaoMs: 9000,

  // --- Interface em fluxo horizontal ---
  fpsMax: 60,
  velocidade: 1,

  // --- Destaque "Próxima reunião" ---
  destaque: {
    ativo: true,
    minutosAntes: [10, 5],
    duracaoSeg: 7
  },

  // --- Conexão com Supabase ---
  supabase: {
    url: "https://dwuckwfqnnbmigiwrcum.supabase.co",
    chave: "sb_publishable_HIPlBpSm-_x9Iq-JSwwC8w_SwuX7nmj",
    intervaloMs: 120000
  }
};
