# chess-lab

Xadrez 3D no browser onde Claude, GPT, Gemini e Kimi olham a mesma posição e devolvem, cada
um, o lance sugerido com a justificativa. As peças são trocáveis por modelos `.glb` seus.

## Rodar

```bash
cd chess-lab
cp .env.example .env      # preencha ao menos uma chave
node server.mjs           # http://localhost:5173
```

Sem dependências: Node 18+ e nada de `npm install`. O `three` e o `chess.js` vêm de CDN via
importmap, então a primeira carga precisa de internet.

O terminal mostra quais provedores estão configurados:

```
  chess-lab  →  http://localhost:5173

   ✓ Claude   claude-opus-5
   · GPT      gpt-4o          (defina OPENAI_API_KEY)
   ✓ Gemini   gemini-2.0-flash
   · Kimi     kimi-k2-0905-preview   (defina MOONSHOT_API_KEY)
```

## Como usar

- **Clique** numa peça para ver os lances legais (verde = casa livre, vermelho = captura),
  clique no destino para mover. **Arraste** para girar a câmera, scroll para zoom.
- **Perguntar** manda a posição para todos os modelos ligados, em paralelo. Cada card traz
  LANCE / IDEIA / POR QUE / ALTERNATIVA / AVALIAÇÃO. **Clique no lance** para jogá-lo.
- Os *chips* dos provedores ligam e desligam quem é consultado.
- Um lance marcado com ⚠ não está na lista legal — o modelo alucinou e o card não é clicável.

## Arquitetura

```
server.mjs          proxy dos 4 provedores + servidor estático (as chaves ficam aqui)
public/app.js       three.js (cena, peças, picking) + chess.js (regras) + painel de conselhos
public/pieces/      seus sets de peças em .glb — veja pieces/README.md
```

O servidor manda para cada modelo o FEN, o PGN e **a lista completa de lances legais**, e pede
um formato fixo de resposta. Isso mantém as alucinações raras e comparáveis entre modelos.

## Trocar as peças

Ver `public/pieces/README.md`. Resumo: crie `public/pieces/<nome>/` com um `manifest.json`
apontando para seis `.glb` (um por tipo), e liste `<nome>` em `public/pieces/sets.json`.
O set aparece no seletor. O fallback procedural continua disponível.
