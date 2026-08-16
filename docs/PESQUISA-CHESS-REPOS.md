# Pesquisa: repos de xadrez com LLMs + peças 3D trocáveis

Objetivo: um xadrez onde eu jogo, pergunto para Claude / GPT / Gemini / Kimi qual o lance,
vejo a resposta sugerida de cada um, e troco os assets 3D das peças.

**Conclusão da pesquisa: esses dois eixos não existem juntos em nenhum repo público.**
Os repos de LLM-xadrez são todos 2D (ou terminal) e existem para *benchmark*, não para jogar.
Os repos de xadrez 3D bonito não falam com LLM nenhum. A escolha real é qual metade adotar
e qual construir — está no plano no fim do documento.

---

## Eixo A — LLM jogando xadrez

Do mais simples ao mais avançado.

### 1. `llm-chess-arena/llm-chess-arena` — o mais fácil de rodar
[github.com/llm-chess-arena/llm-chess-arena](https://github.com/llm-chess-arena/llm-chess-arena) · MIT · ~40 ★

HTML/CSS/JS puro, 100% client-side. Abre o `index.html` e pronto, sem build e sem backend.
Chaves ficam no LocalStorage. Mostra a análise e o raciocínio de cada lance, e os modelos
disponíveis são editáveis em `models-config.js`.

- **A favor:** zero setup, é literalmente abrir o arquivo. Interface de partida, não de benchmark.
- **Contra:** tabuleiro 2D sem qualquer camada 3D. Groq/OpenAI/Gemini/xAI nativos; **Claude só
  via OpenRouter** e a config vem congelada no Claude 3 — dá para atualizar, mas é edição manual.
  **Kimi não está lá.** O `models-config.js` só guarda nome de exibição e faixa de temperatura;
  endpoint e header ficam no código, então adicionar um provedor novo é mexer no fetch.

### 2. `adamkarvonen/chess_gpt_eval` — LLM vs Stockfish, em Python
[github.com/adamkarvonen/chess_gpt_eval](https://github.com/adamkarvonen/chess_gpt_eval)

Coloca dois jogadores um contra o outro em qualquer combinação: LLM vs Stockfish, LLM vs LLM,
Stockfish vs Stockfish. O foco é registrar desempenho, não jogar.

- **A favor:** o arcabouço mais simples para medir força de modelo.
- **Contra:** sem UI. É script de avaliação.

### 3. `maxim-saplin/llm_chess` — o benchmark sério
[github.com/maxim-saplin/llm_chess](https://github.com/maxim-saplin/llm_chess) · Apache-2.0 · ~117 ★
· [leaderboard](https://maxim-saplin.github.io/llm_chess/)

Avalia raciocínio e obediência a instruções num loop agêntico multi-turno: o LLM dialoga para
descobrir o tabuleiro e jogar, contra um jogador aleatório ou contra o Komodo Dragon. Usa
Autogen para orquestrar e `uv` para o ambiente. **Suporta OpenAI, Anthropic e Gemini
nativamente** (e modelos locais via Ollama/LM Studio); Kimi não é citado.

- **A favor:** é a referência de como estruturar o prompt e medir modelo em xadrez. O leaderboard
  público é ótimo para calibrar expectativa antes de escolher os modelos.
- **Contra:** benchmark, não jogo. Config por variáveis de ambiente (`MODEL_KIND_W`/`_B`).

### 4. `crafter-station/chess-battle` — torneio LLM vs LLM, produção
[github.com/crafter-station/chess-battle](https://github.com/crafter-station/chess-battle) · MIT

Next.js 14 + React 19 + Postgres/Drizzle + ElectricSQL + Clerk + Trigger.dev. Torneios round-robin
onde todo modelo joga contra todo modelo, com Elo atualizado a cada partida, visualizador ao vivo
lance a lance e analytics comparativo.

- **A favor:** o mais completo do eixo A. Acessa centenas de modelos por um endpoint único
  (Vercel AI Gateway), então incluir Kimi é trivial.
- **Contra:** o setup mais pesado da lista — banco, auth, background jobs e quatro serviços
  externos antes da primeira partida. E é LLM contra LLM: você assiste, não joga.

---

## Eixo B — xadrez 3D no browser

### 1. `jtiscione/chessboard3js` — biblioteca de tabuleiro
[github.com/jtiscione/chessboard3js](https://github.com/jtiscione/chessboard3js) · MIT · ~50 ★

Substituto drop-in do chessboard.js em WebGL: troca `new ChessBoard()` por `new ChessBoard3()`
e a mesma API passa a renderizar em 3D. As peças vêm de arquivos de modelo carregados via JSON
do diretório de assets.

- **A favor:** o caminho mais curto para 3D com assets trocáveis, e a API do chessboard.js já é
  conhecida. É biblioteca, não aplicativo — encaixa em qualquer front.
- **Contra:** parado (53 commits, testado no three.js r80 — muito antigo). O formato de modelo é
  o JSON legado do three, não glTF. Modernizar dá trabalho.

### 2. `nayeemahmed84/Chess-3D` — o app 3D mais completo
[github.com/nayeemahmed84/Chess-3D](https://github.com/nayeemahmed84/Chess-3D) · MIT · 3 ★

React 18 + TypeScript 5.6 + three.js 0.181 + Vite 5.4, com `@react-three/fiber`, `chess.js` para
as regras e **Stockfish em Web Worker** (`src/workers/ai.worker.ts`, com profundidade por
dificuldade). As peças são **modelos glTF carregados de arquivo**, com material glassmorphic
(transmission + clearcoat).

- **A favor:** o alvo mais próximo do que você quer no eixo B — stack atual, peças em glTF (ou
  seja, trocáveis por definição), motor real embutido. Estrutura limpa: `components/`, `hooks/useChessGame.ts`, `workers/`, `public/`.
- **Contra:** 3 estrelas, zero forks — código essencialmente não revisado por ninguém. Nenhuma
  camada de LLM.

### 3. `marcin2121/MuseumChess` — referência de acabamento
[github.com/marcin2121/MuseumChess](https://github.com/marcin2121/MuseumChess) · Next.js + R3F

Showcase com peças Staunton **procedurais** e replay automático de Byrne vs Fischer.

- **A favor:** melhor referência de iluminação e apresentação; e mostra que Staunton procedural
  (sem asset externo) rende bem.
- **Contra:** é showcase, não jogo — peças procedurais são o oposto de assets trocáveis.

### 4. Outros vistos, descartados
`AtmanTest/modern-chess-3d` e `harsh-pandhe/3d-chess` (Next.js + R3F + Stockfish + Supabase) são
mais completos no papel — multiplayer, auth, PBR — mas ambos têm 0 ★ e 0 forks e READMEs com cara
de gerado. `Henrik-Hey/Chess3D`, `ernest-rudnicki/chess-3d`, `trindadematheus/havalo` e
`faisal004/3d-chess` são demos pequenas e sem manutenção. `jpbruyere/Chess` (3D + Stockfish)
é desktop, não browser.

---

## O que isso significa

| | Jogar (não benchmark) | 3D | Claude nativo | Kimi | Assets trocáveis |
|---|---|---|---|---|---|
| llm-chess-arena | ✅ | ❌ | via OpenRouter | ❌ | ❌ |
| chess_gpt_eval | ❌ | ❌ | ✅ | ❌ | ❌ |
| llm_chess | ❌ | ❌ | ✅ | ❌ | ❌ |
| chess-battle | ❌ (assiste) | ❌ | via gateway | ✅ | ❌ |
| Chess-3D | ✅ | ✅ | ❌ | ❌ | ✅ (glTF) |
| chessboard3js | — (lib) | ✅ | ❌ | ❌ | ✅ (JSON legado) |

Nenhuma linha fecha as cinco colunas. Adotar um repo pronto significa escolher qual metade
herdar e escrever a outra.

---

## Plano

### Agora — `chess-lab/` (feito, neste repo)

Protótipo próprio, jogável já: three.js + chess.js no browser, proxy Node de 4 provedores no
servidor. **Claude, GPT, Gemini e Kimi respondem em paralelo sobre a mesma posição**, cada um
com LANCE / IDEIA / POR QUE / ALTERNATIVA / AVALIAÇÃO, e o lance é clicável para jogar.
Peças procedurais estilo Staunton, com carregador de `.glb` já pronto para os seus assets.

O que justifica escrever em vez de adotar: o núcleo do que você quer — mandar a mesma posição
para N modelos e comparar as respostas lado a lado — cabe em ~150 linhas de servidor. É menos
trabalho que adaptar o `llm-chess-arena` (que teria que ganhar Claude nativo, Kimi, backend
para as chaves e uma camada 3D inteira).

Duas decisões que valem explicar:

- **Proxy no servidor, não fetch do browser.** A API da Anthropic exige um header extra para
  chamada direta do navegador, e nesse modelo a chave fica exposta no cliente. Com o proxy as
  quatro chaves ficam no `.env` e o browser nunca as vê.
- **A lista completa de lances legais vai no prompt.** Sem isso os modelos alucinam lances
  ilegais com frequência alta. Com ela, alucinação vira exceção — e quando acontece, o card
  marca ⚠ e não deixa jogar.

### Próximo — decidir o eixo 3D

Duas rotas, e a escolha depende de quanto os assets do repo (`images/`) vão virar peças:

1. **Ficar no `chess-lab` e só alimentar `public/pieces/`.** Gera image-to-3D via
   Hyper3D Rodin / Hunyuan3D a partir das referências, limpa no Blender, exporta `.glb`.
   Menor caminho até ver os seus modelos no tabuleiro.
2. **Migrar o front para o `nayeemahmed84/Chess-3D`** e portar o painel de conselhos para lá.
   Ganha React Three Fiber, materiais PBR e Stockfish em worker de graça; paga em ter que
   auditar um repo de 3 ★ antes de confiar.

Recomendação: rota 1 até os primeiros `.glb` estarem no tabuleiro. Só migrar se o gargalo
virar qualidade de render, não conteúdo.

### Depois — o que dá para roubar de cada repo

- **Stockfish em Web Worker** (padrão do `Chess-3D`): dá uma avaliação numérica de referência
  para comparar contra o que cada LLM chutou. É o que transforma "o Claude disse +0.8" em
  "o Claude disse +0.8 e o motor diz -0.3".
- **Formato de prompt agêntico do `llm_chess`**: se a taxa de lance ilegal incomodar, o loop
  multi-turno dele (o modelo pergunta o tabuleiro antes de jogar) é a mitigação testada.
- **Elo round-robin do `chess-battle`**: se a ideia evoluir para modelo vs modelo, o esquema de
  torneio com Elo por partida já está desenhado lá.

---

## Fontes

- [llm-chess-arena/llm-chess-arena](https://github.com/llm-chess-arena/llm-chess-arena/)
- [crafter-station/chess-battle](https://github.com/crafter-station/chess-battle)
- [maxim-saplin/llm_chess](https://github.com/maxim-saplin/llm_chess) · [leaderboard](https://maxim-saplin.github.io/llm_chess/)
- [adamkarvonen/chess_gpt_eval](https://github.com/adamkarvonen/chess_gpt_eval)
- [nayeemahmed84/Chess-3D](https://github.com/nayeemahmed84/Chess-3D)
- [jtiscione/chessboard3js](https://github.com/jtiscione/chessboard3js)
- [marcin2121/MuseumChess](https://github.com/marcin2121/MuseumChess)
- [Henrik-Hey/Chess3D](https://github.com/Henrik-Hey/Chess3D) · [ernest-rudnicki/chess-3d](https://github.com/ernest-rudnicki/chess-3d) · [jpbruyere/Chess](https://github.com/jpbruyere/Chess)
