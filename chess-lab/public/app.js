import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Chess } from 'chess.js'

// ---------------------------------------------------------------- estado

const game = new Chess()
let selected = null          // casa selecionada, ex. "e2"
let orientation = 'w'        // lado que fica embaixo
let pieceSet = 'procedural'
const pieceModels = new Map() // 'p'|'n'|... -> THREE.Object3D (protótipo)

const $ = (id) => document.getElementById(id)
const status = (msg) => ($('status').textContent = msg)

// ---------------------------------------------------------------- three.js

const canvas = $('scene')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.toneMapping = THREE.ACESFilmicToneMapping

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x0f1113)

const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100)
camera.position.set(0, 12, 11)

const controls = new OrbitControls(camera, canvas)
controls.target.set(0, 0, 0)
controls.enablePan = false
controls.minDistance = 6
controls.maxDistance = 22
controls.maxPolarAngle = Math.PI / 2.15

scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x24160c, 0.75))

const key = new THREE.DirectionalLight(0xfff2dd, 2.4)
key.position.set(6, 12, 6)
key.castShadow = true
key.shadow.mapSize.set(2048, 2048)
key.shadow.camera.left = -8
key.shadow.camera.right = 8
key.shadow.camera.top = 8
key.shadow.camera.bottom = -8
scene.add(key)

const fill = new THREE.DirectionalLight(0x8fb4ff, 0.5)
fill.position.set(-7, 5, -6)
scene.add(fill)

// ---------------------------------------------------------------- tabuleiro

const FILES = 'abcdefgh'
const boardGroup = new THREE.Group()
const pieceGroup = new THREE.Group()
const hintGroup = new THREE.Group()
scene.add(boardGroup, pieceGroup, hintGroup)

const MAT = {
  light: new THREE.MeshStandardMaterial({ color: 0xdcc9a8, roughness: 0.55, metalness: 0.05 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.6, metalness: 0.05 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.35, metalness: 0.1 }),
  black: new THREE.MeshStandardMaterial({ color: 0x22282e, roughness: 0.4, metalness: 0.2 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x3b2a1d, roughness: 0.7 }),
}

// moldura
const frame = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.5, 9.2), MAT.frame)
frame.position.y = -0.3
frame.receiveShadow = true
boardGroup.add(frame)

const squareMeshes = new Map()
for (let r = 0; r < 8; r++) {
  for (let f = 0; f < 8; f++) {
    const sq = FILES[f] + (8 - r)
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.1, 1),
      (f + r) % 2 === 0 ? MAT.light : MAT.dark,
    )
    mesh.position.set(f - 3.5, 0, r - 3.5)
    mesh.receiveShadow = true
    mesh.userData.square = sq
    boardGroup.add(mesh)
    squareMeshes.set(sq, mesh)
  }
}

// Converte casa ("e4") em posição no mundo, respeitando a orientação.
function squareToVec(sq) {
  const f = FILES.indexOf(sq[0])
  const r = 8 - Number(sq[1])
  return orientation === 'w'
    ? new THREE.Vector3(f - 3.5, 0.05, r - 3.5)
    : new THREE.Vector3(3.5 - f, 0.05, 3.5 - r)
}

function applyOrientation() {
  boardGroup.rotation.y = orientation === 'w' ? 0 : Math.PI
}

// ------------------------------------------------- peças (procedural + GLB)

// Perfis de revolução (raio, altura) — silhueta estilo Staunton simplificada.
const PROFILES = {
  p: [[0.28, 0], [0.28, 0.06], [0.20, 0.13], [0.12, 0.22], [0.11, 0.46], [0.19, 0.53],
      [0.16, 0.58], [0.13, 0.62], [0.17, 0.70], [0.15, 0.78], [0.09, 0.85], [0.00, 0.88]],
  r: [[0.32, 0], [0.32, 0.07], [0.24, 0.15], [0.20, 0.30], [0.21, 0.70], [0.29, 0.78],
      [0.29, 0.86], [0.24, 0.86], [0.24, 1.00], [0.00, 1.00]],
  n: [[0.32, 0], [0.32, 0.07], [0.24, 0.15], [0.19, 0.32], [0.17, 0.62], [0.22, 0.72],
      [0.18, 0.86], [0.12, 1.00], [0.00, 1.05]],
  b: [[0.31, 0], [0.31, 0.07], [0.23, 0.15], [0.18, 0.30], [0.13, 0.62], [0.22, 0.72],
      [0.18, 0.78], [0.16, 0.86], [0.10, 1.05], [0.06, 1.14], [0.09, 1.18], [0.00, 1.22]],
  q: [[0.36, 0], [0.36, 0.08], [0.27, 0.17], [0.21, 0.34], [0.15, 0.72], [0.26, 0.86],
      [0.29, 0.96], [0.22, 1.06], [0.24, 1.18], [0.10, 1.26], [0.07, 1.34], [0.00, 1.38]],
  k: [[0.37, 0], [0.37, 0.08], [0.28, 0.17], [0.22, 0.34], [0.16, 0.76], [0.27, 0.90],
      [0.30, 1.00], [0.24, 1.10], [0.26, 1.22], [0.12, 1.30], [0.00, 1.34]],
}

function proceduralPiece(type) {
  const pts = PROFILES[type].map(([x, y]) => new THREE.Vector2(Math.max(x, 0.001), y))
  const group = new THREE.Group()
  group.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 48)))

  if (type === 'k') {
    // cruz no topo
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.08))
    stem.position.y = 1.46
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.08))
    arm.position.y = 1.50
    group.add(stem, arm)
  }
  if (type === 'n') {
    // focinho do cavalo, para distinguir de longe
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.17, 0.15))
    snout.position.set(0.15, 0.90, 0)
    snout.rotation.z = -0.28
    group.add(snout)
  }
  return group
}

async function loadPieceSet(name) {
  pieceModels.clear()
  if (name === 'procedural') return

  // Um set custom vive em /pieces/<name>/manifest.json:
  //   { "scale": 1, "yOffset": 0, "files": { "p": "pawn.glb", "n": "knight.glb", ... } }
  const base = `/pieces/${name}/`
  const manifest = await fetch(base + 'manifest.json').then((r) => r.json())
  const loader = new GLTFLoader()

  await Promise.all(
    Object.entries(manifest.files).map(async ([type, file]) => {
      const gltf = await loader.loadAsync(base + file)
      const root = gltf.scene
      const scale = manifest.scale ?? 1
      root.scale.setScalar(scale)

      // normaliza: apoia a peça no chão e centra no eixo XZ
      const box = new THREE.Box3().setFromObject(root)
      const center = box.getCenter(new THREE.Vector3())
      root.position.x -= center.x
      root.position.z -= center.z
      root.position.y -= box.min.y - (manifest.yOffset ?? 0)

      const wrapper = new THREE.Group()
      wrapper.add(root)
      pieceModels.set(type, wrapper)
    }),
  )
}

function buildPiece(type, color) {
  const proto = pieceModels.get(type)
  const obj = proto ? proto.clone(true) : proceduralPiece(type)
  const material = color === 'w' ? MAT.white : MAT.black
  obj.traverse((n) => {
    if (n.isMesh) {
      n.material = material
      n.castShadow = true
      n.receiveShadow = true
    }
  })
  if (color === 'b') obj.rotation.y = Math.PI
  return obj
}

// ---------------------------------------------------------------- render 2D→3D

function renderPieces() {
  pieceGroup.clear()
  for (const row of game.board()) {
    for (const cell of row) {
      if (!cell) continue
      const obj = buildPiece(cell.type, cell.color)
      obj.position.copy(squareToVec(cell.square))
      obj.userData.square = cell.square
      pieceGroup.add(obj)
    }
  }
}

function renderHints() {
  hintGroup.clear()
  if (!selected) return

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.48, 32),
    new THREE.MeshBasicMaterial({ color: 0xd8a24a, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.copy(squareToVec(selected)).setY(0.07)
  hintGroup.add(ring)

  for (const m of game.moves({ square: selected, verbose: true })) {
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(m.captured ? 0.44 : 0.16, 24),
      new THREE.MeshBasicMaterial({
        color: m.captured ? 0xe06c62 : 0x6fbf73,
        transparent: true,
        opacity: m.captured ? 0.45 : 0.85,
      }),
    )
    dot.rotation.x = -Math.PI / 2
    dot.position.copy(squareToVec(m.to)).setY(0.07)
    hintGroup.add(dot)
  }
}

function renderHistory() {
  const h = game.history()
  const out = []
  for (let i = 0; i < h.length; i += 2) {
    out.push(`<li>${h[i]}${h[i + 1] ? ' &nbsp; ' + h[i + 1] : ''}</li>`)
  }
  $('history').innerHTML = out.join('')
  $('history').scrollTop = $('history').scrollHeight
}

function refresh() {
  renderPieces()
  renderHints()
  renderHistory()

  const white = game.turn() === 'w'
  $('turn').textContent = white ? 'Brancas' : 'Pretas'

  if (game.isCheckmate()) status(`Xeque-mate — ${white ? 'pretas' : 'brancas'} venceram.`)
  else if (game.isStalemate()) status('Afogamento — empate.')
  else if (game.isDraw()) status('Empate.')
  else if (game.isCheck()) status('Xeque!')
  else status('Clique numa peça para mover. Arraste para girar a câmera.')
}

// ---------------------------------------------------------------- interação

const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()
let downAt = null

canvas.addEventListener('pointerdown', (e) => (downAt = { x: e.clientX, y: e.clientY }))

canvas.addEventListener('pointerup', (e) => {
  // ignora se foi arrasto de câmera
  if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return

  const rect = canvas.getBoundingClientRect()
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(pointer, camera)

  const hits = raycaster.intersectObjects([boardGroup, pieceGroup], true)
  for (const hit of hits) {
    let o = hit.object
    while (o && !o.userData.square) o = o.parent
    if (o?.userData.square) return clickSquare(o.userData.square)
  }
})

function clickSquare(sq) {
  if (selected) {
    const move = game
      .moves({ square: selected, verbose: true })
      .find((m) => m.to === sq)

    if (move) {
      game.move({ from: move.from, to: move.to, promotion: 'q' })
      selected = null
      refresh()
      return
    }
  }

  const piece = game.get(sq)
  selected = piece && piece.color === game.turn() ? sq : null
  renderHints()
}

// ---------------------------------------------------------------- conselhos

let providers = []
let enabled = new Set()

async function loadProviders() {
  const { providers: list } = await fetch('/api/providers').then((r) => r.json())
  providers = list
  enabled = new Set(list.filter((p) => p.configured).map((p) => p.id))

  $('providers').innerHTML = list
    .map(
      (p) =>
        `<span class="chip ${p.configured ? (enabled.has(p.id) ? 'on' : '') : 'off'}"
               data-id="${p.id}" title="${p.configured ? p.model : 'Defina ' + p.envKey + ' no .env'}">
           ${p.label}
         </span>`,
    )
    .join('')

  $('providers').querySelectorAll('.chip').forEach((chip) => {
    const p = list.find((x) => x.id === chip.dataset.id)
    if (!p.configured) return
    chip.addEventListener('click', () => {
      if (enabled.has(p.id)) enabled.delete(p.id)
      else enabled.add(p.id)
      chip.classList.toggle('on', enabled.has(p.id))
    })
  })

  if (enabled.size === 0) {
    $('advice').innerHTML =
      `<div class="card">Nenhuma chave configurada. Copie <code>.env.example</code> para <code>.env</code> e preencha ao menos uma chave.</div>`
    $('ask').disabled = true
  }
}

async function askAdvisors() {
  if (enabled.size === 0) return
  const btn = $('ask')
  btn.disabled = true
  btn.textContent = 'Pensando…'
  $('advice').innerHTML = '<div class="card">Consultando os modelos…</div>'

  try {
    const res = await fetch('/api/advice', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        fen: game.fen(),
        pgn: game.pgn(),
        turn: game.turn(),
        legalMoves: game.moves(),
        providers: [...enabled],
      }),
    }).then((r) => r.json())

    renderAdvice(res.results || [])
  } catch (err) {
    $('advice').innerHTML = `<div class="card error">${err.message}</div>`
  } finally {
    btn.disabled = false
    btn.textContent = 'Perguntar'
  }
}

function renderAdvice(results) {
  const legal = new Set(game.moves())

  $('advice').innerHTML = results
    .map((r) => {
      if (r.error) {
        return `<div class="card error"><h3>${r.label}</h3>${escapeHtml(r.error)}</div>`
      }
      const playable = legal.has(r.move)
      return `
        <div class="card">
          <h3><span>${r.label}</span><span class="meta">${r.model} · ${r.ms}ms</span></h3>
          <div class="move" data-move="${playable ? escapeHtml(r.move) : ''}"
               title="${playable ? 'Clique para jogar' : 'Lance fora da lista legal'}">
            ${escapeHtml(r.move || '—')}${playable ? '' : ' ⚠'}
          </div>
          ${r.idea ? `<p>${escapeHtml(r.idea)}</p>` : ''}
          ${r.why ? `<p class="meta">${escapeHtml(r.why)}</p>` : ''}
          ${r.alt ? `<p class="meta">Alternativa: ${escapeHtml(r.alt)}</p>` : ''}
          ${r.eval ? `<p class="meta">Avaliação: ${escapeHtml(r.eval)}</p>` : ''}
          ${!r.move ? `<p class="meta">${escapeHtml(r.raw.slice(0, 400))}</p>` : ''}
        </div>`
    })
    .join('')

  $('advice').querySelectorAll('.move[data-move]:not([data-move=""])').forEach((el) => {
    el.addEventListener('click', () => {
      game.move(el.dataset.move)
      selected = null
      refresh()
    })
  })
}

function escapeHtml(s = '') {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
}

// ---------------------------------------------------------------- controles

$('undo').addEventListener('click', () => {
  game.undo()
  selected = null
  refresh()
})

$('reset').addEventListener('click', () => {
  game.reset()
  selected = null
  $('advice').innerHTML = ''
  refresh()
})

$('flip').addEventListener('click', () => {
  orientation = orientation === 'w' ? 'b' : 'w'
  applyOrientation()
  refresh()
})

$('ask').addEventListener('click', askAdvisors)

$('pieceSet').addEventListener('change', async (e) => {
  pieceSet = e.target.value
  try {
    status('Carregando peças…')
    await loadPieceSet(pieceSet)
    refresh()
  } catch (err) {
    status(`Falha ao carregar o set "${pieceSet}": ${err.message}. Voltando ao procedural.`)
    pieceSet = 'procedural'
    e.target.value = 'procedural'
    pieceModels.clear()
    refresh()
  }
})

// Descobre sets extras em /pieces/sets.json -> ["madeira", "sci-fi"]
async function discoverSets() {
  try {
    const names = await fetch('/pieces/sets.json').then((r) => r.json())
    for (const n of names) {
      const opt = document.createElement('option')
      opt.value = n
      opt.textContent = n
      $('pieceSet').append(opt)
    }
  } catch {}
}

// ---------------------------------------------------------------- loop

function resize() {
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  if (canvas.width !== w || canvas.height !== h) {
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
}

renderer.setAnimationLoop(() => {
  resize()
  controls.update()
  renderer.render(scene, camera)
})

applyOrientation()
refresh()
discoverSets()
loadProviders()
