# TV SEC · Painel da TV

Tela **somente de exibição** (sem login, sem administração) com o design e as animações do painel verde: cards atravessando a tela em faixas, cartões **AGORA / EM SEGUIDA** com barra de progresso e faixa “CHAMADA · COMPAREÇA AGORA”, destaque **PRÓXIMA REUNIÃO** (10 e 5 min antes), piscadas amarelas para **nova/reagendada**, tremida vermelha para **cancelada**, fundo com esferas e anéis, cortina de reinício e respeito a `prefers-reduced-motion`.

Lê a tabela `programacao` do **mesmo Supabase** do painel de administração (outro ZIP) a cada **2 minutos**, sem recarregar a página, no fuso **America/Bahia**. Se a internet cair, mantém os últimos dados e mostra “Sem conexão” no rodapé; volta sozinha.

É um site estático (HTML + CSS + JS): **não precisa de Node nem de instalação**.

## 1. Como extrair o ZIP
Extraia `tv-sec-tv.zip` em uma pasta (ex.: `C:\projetos\tv-sec-tv`).

## 2. Como abrir no VS Code
**Arquivo → Abrir Pasta…** → `tv-sec-tv`.

## 3. Instalação de dependências
Nenhuma. (Para servir localmente use o item 8.)

## 4. Como configurar (equivalente ao `.env`)
Edite `js/config.js` e preencha só:
```js
supabase: {
  url: "https://SEU-PROJETO.supabase.co",
  chave: "sua-chave-publica-aqui",   // publishable / anon
  intervaloMs: 120000
}
```
> Use apenas a chave **pública**. **Nunca** `service_role`. A TV só **lê** e o banco (RLS) só entrega itens ativos.
> Este ZIP não contém nenhuma credencial.

## 5. Como conectar ao Supabase existente
Use a URL/chave do **mesmo projeto** do painel de administração. Nada a criar na TV.

## 6. Migrações
Estão no ZIP do **Admin** (`supabase/migrations`, 0001→0009). A TV precisa da `0006` (situação), da `0009` (ilustrações e Realtime).  No projeto `dwuckwfqnnbmigiwrcum` já está.

## 7. Primeiro administrador
Feito no projeto Admin (README dele). A TV não tem login.

## 8. Como iniciar o servidor local
Dentro da pasta, em qualquer um:
```bash
python -m http.server 8080     # ou: py -m http.server 8080 (Windows)
npx serve .
```
Abra `http://localhost:8080`. (Abrir o `index.html` com duplo clique também mostra o painel, mas navegadores podem bloquear a consulta ao Supabase; prefira servir.)

## 9. Como acessar o painel administrativo
Não existe aqui. O cadastro é feito no projeto **TV SEC · Administração**.

## 10. Como abrir a televisão
Abra o endereço no navegador da TV, tecle **F11** (tela cheia) e deixe aberto. Para produção, publique esta pasta em qualquer hospedagem estática (Netlify, Vercel, Cloudflare Pages, Nginx…). O palco é 1920×1080 e se ajusta a qualquer tela.

## Como a TV mostra a “situação”
| Situação no Admin | Na TV |
| --- | --- |
| Confirmada | card normal; verde “em andamento” quando chega a hora |
| Nova | âmbar, pisca em amarelo ao aparecer |
| Reagendada | âmbar, “ANTES 11:00”, pisca |
| Cancelada | vermelho, riscado, tremida; some após 10 min (`cancelamentoVisivelMs`) |

Itens sem término contam 1 h de duração. Aparecem itens de **hoje até 2 dias à frente** (Bahia) com “Exibir na TV” ligado.

## O que a TV mostra
- **Cabeçalho:** símbolo da SEC (`img/logo.png`), data e relógio discretos. Sem textos de marca.
- **Letreiro:** reuniões de **hoje** e de **amanhã** sempre; o **3º dia** só entra se sobrar espaço (nunca tira hoje/amanhã). Cards de outros dias mostram a data (“AMANHÃ · 04/12”, “SÁBADO · 05/12”). Desligue o 3º dia com `dias.terceiroDia: false` em `config.js`.
- **Avisos de tela cheia:** só reuniões de **hoje**; reunião de amanhã nunca avisa hoje.
- **`js/config.js` já vem com a URL e a chave PÚBLICA (anon) do seu projeto Supabase.** Sem elas a TV mostra “sem reuniões”. Se trocar de projeto, edite esses dois campos.
- Use sempre a pasta **deste ZIP**; pastas de versões antigas não têm o símbolo nem os dias seguintes.

## Carrossel automático (3º ciclo, nunca junto dos outros)
A cada **2 min** a TV mostra **uma** reunião por **6 s** (`destaque.carrosselMinutos` / `carrosselDuracaoSeg`; `carrossel: false` desliga). Ordem fixa de prioridade: **1) em andamento, 2) próximas (≤ 30 min), 3) demais de hoje e outros dias (amarelo, fixo), 4) canceladas (vermelho), 5) concluídas** — em cada grupo, do horário mais próximo ao mais distante. Passa por todas as da fila antes de repetir; quem acabou de aparecer nos outros ciclos é pulado. Ordem de vez: próxima → em andamento → carrossel, um aviso por vez.

## Tempo real, avisos e mídia
- **Realtime:** a TV assina `programacao` e `ilustracoes`; mudanças chegam em instantes. Se a conexão cair, o último conteúdo continua na tela e, ao voltar, a TV ressincroniza; há também sincronização de segurança (a cada 30 s com Realtime fora, a cada 5 min normalmente). Não aparece “Atualizado às”.
- **Dois ciclos de aviso em tela cheia, nunca juntos (um por vez, sem som):**
  1. **PRÓXIMA REUNIÃO** (prioridade): aos 30 min do início e a cada **2 min**, 6 s cada, até começar.
  2. **EM ANDAMENTO:** ao começar e a cada **3 min**, 5 s cada, até o horário de encerramento (`andamentoRepetirMinutos`, `andamentoDuracaoSeg`).
  Se coincidirem, a PRÓXIMA vai primeiro e a EM ANDAMENTO entra logo depois. Avisos já exibidos não se repetem ao apertar F5.
- **Detalhe do ciclo 1:** 30 min antes do início, **6 s**, e repete **a cada 2 min** até começar (título, horário e tempo restante; 13–15 avisos). Só reuniões de hoje. Sem duplicidade. Configurável em `destaque`.
- **Próxima reunião** fica sempre destacada (EM SEGUIDA) e vira EM ANDAMENTO (AGORA) na hora.
- **Fotos e vídeos:** passam **na mesma faixa da agenda (direita → esquerda)**, como cards normais, sem tela cheia nem destaque, na ordem cadastrada e em loop. Vídeo toca mudo e em repetição enquanto está na tela. Arquivo quebrado some da faixa. `midia.max` limita quantos circulam ao mesmo tempo.
- **Dias seguintes** (amanhã e depois) nunca piscam; só os itens novos/reagendados **de hoje** têm o realce.

## Ajustes (`js/config.js`)
`maxLinhas`, `maxConcluidas`, `avisoMinutos`, `cancelamentoVisivelMs`, `chamadaDuracaoMs`, `fpsMax` (use 30 em PC antigo), `velocidade`, `destaque.avisoMinutos/repetirMinutos/duracaoSeg`, `midia.max`.
O painel **não traz nenhuma reunião de exemplo**: tudo o que aparece vem do que você cadastra no administrador. Sem reuniões, a tela fica vazia.

## Testes realizados
Veja o relatório na resposta de entrega (teste automatizado em navegador com Supabase simulado; a conexão real não pôde ser testada do ambiente de desenvolvimento).

---
## Novidades
- **Cancelada em tela cheia:** reunião cancelada hoje aparece em tela cheia ao chegar o cancelamento e se repete a cada 4 min enquanto o cancelamento estiver visível (10 min). Ajuste em `js/config.js` → `destaque.cancelada`.
- **Fotos e vídeos maiores:** cards 456×256 (altura máxima da faixa), com decodificação assíncrona.
- **Destaque de mídia em tamanho grande:** a cada 3 min uma foto/vídeo ocupa a tela (até 1840×1000, no original, sem recompressão), em rodízio. Foto: pelo tempo `duracao_seg` do admin; vídeo: até o fim. Aviso de reunião sempre passa na frente. Ajuste em `js/config.js` → `midia.destaque` (`ativo`, `intervaloMin`, `maxSeg`).
- Fotos e vídeos na faixa agora andam em pixel inteiro (mais nítidos).
