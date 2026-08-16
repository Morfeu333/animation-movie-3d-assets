# Sets de peças 3D

Cada set é uma pasta aqui dentro com um `manifest.json` e os arquivos `.glb`.

```
public/pieces/
  sets.json            ← lista de sets que aparecem no seletor: ["madeira", "sci-fi"]
  madeira/
    manifest.json
    pawn.glb  knight.glb  bishop.glb  rook.glb  queen.glb  king.glb
```

`manifest.json`:

```json
{
  "scale": 1,
  "yOffset": 0,
  "files": {
    "p": "pawn.glb",
    "n": "knight.glb",
    "b": "bishop.glb",
    "r": "rook.glb",
    "q": "queen.glb",
    "k": "king.glb"
  }
}
```

Regras dos modelos:

- **Uma casa = 1 unidade.** Um peão bem proporcionado tem ~0.45 de altura e ~0.30 de raio.
  Se o seu modelo veio em outra escala, ajuste `scale` no manifesto em vez de reexportar.
- O carregador **centraliza no eixo XZ e apoia a base em Y=0** automaticamente — não precisa
  posicionar a origem com precisão no Blender. Use `yOffset` só para afundar/levantar de propósito.
- Modele **uma peça por tipo**, virada para +X (a peça preta é rotacionada 180° no runtime).
- A **cor é aplicada no runtime** (material claro/escuro). Texturas próprias serão sobrescritas —
  se você quiser manter os materiais do GLB, remova a linha `n.material = material` em `app.js`.
- Exporte com Y-up, sem câmeras/luzes, malha aplicada (aplique os modificadores).

Fluxo com os assets deste repo: gere image-to-3D (Hyper3D Rodin / Hunyuan3D) a partir das
referências em `images/`, limpe no Blender, exporte GLB aqui, e adicione o nome da pasta em
`sets.json`.
