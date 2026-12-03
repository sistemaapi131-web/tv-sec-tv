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
Estão no ZIP do **Admin** (`supabase/migrations`, 0001→0006). A TV precisa que a `0006` (campos `situacao` e `horario_anterior`) esteja aplicada. No projeto `dwuckwfqnnbmigiwrcum` já está.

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

Itens sem término contam 1 h de duração. Só aparecem itens **de hoje** (Bahia) com “Exibir na TV” ligado.

## Ajustes (`js/config.js`)
`maxLinhas`, `maxConcluidas`, `avisoMinutos`, `cancelamentoVisivelMs`, `chamadaDuracaoMs`, `fpsMax` (use 30 em PC antigo), `velocidade`, `destaque.minutosAntes/duracaoSeg`.
O painel **não traz nenhuma reunião de exemplo**: tudo o que aparece vem do que você cadastra no administrador. Sem reuniões, a tela fica vazia.

## Testes realizados
Veja o relatório na resposta de entrega (teste automatizado em navegador com Supabase simulado; a conexão real não pôde ser testada do ambiente de desenvolvimento).
