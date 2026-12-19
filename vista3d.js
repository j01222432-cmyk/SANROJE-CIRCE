import * as THREE from "https://esm.sh/three@0.170.0";
import { OrbitControls } from "https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js";

const ARCH_STORE = "hogar-maqueta-3d";

let roomSize = { w: 8.4, d: 6.2, h: 2.75, floors: 1 };
let archItems = [];
let nextArchId = 1;
let activeTool = "select"; // select | wall | stairs | floor | ceiling
let placeRot = 0; // radians
let selectedArchId = null;
let magnetOn = true;

// Hogwarts Legacy Alteration (Carry) state
let carryState = null; // { id, orig: { x, y, z, rot }, valid, reason }
let ghostValid = true;
let ghostReason = "";

const COLORS = {
  linea: 0xdc2626,
  neutro: 0x2563eb,
  viajero: 0x16a34a,
  viajero1: 0x16a34a,
  viajero2: 0x0d9488,
  retorno: 0xea580c,
  tubo: 0x64748b,
  wall: 0xe7e1d5,
  wallSolid: 0xdcd5c7,
  wallCut: 0xd7cfc0,
  floor: 0xd4cdc0,
  stairs: 0xc2b8a8,
  ceiling: 0xdbeafe,
  box: 0x16191f,
};

const STYLES = {
  concreto: { wall: 0xdcd5c7, stairs: 0xc2b8a8, floor: 0xd4cdc0, roughness: 0.85 },
  madera: { wall: 0xb6865c, stairs: 0xa47148, floor: 0x9c6b43, roughness: 0.72 },
  piedra: { wall: 0x8a939e, stairs: 0x7c8591, floor: 0x767f8b, roughness: 0.9 },
  blanco: { wall: 0xf1efe9, stairs: 0xe8e5dd, floor: 0xeae7df, roughness: 0.82 },
  ladrillo: { wall: 0xb55d46, stairs: 0xa24f3a, floor: 0x9e5440, roughness: 0.88 },
};

const KIND_NAMES = {
  wall: "Pared sólida",
  stairs: "Escalera recta",
  stairsL: "Escalera en L (abanico)",
  floor: "Piso sólido",
  ceiling: "Techo transparente",
};

function isStairsKind(kind) {
  return kind === "stairs" || kind === "stairsL";
}

function getStairsLMetrics(w, d) {
  // Proporción exacta 60 (tramo recto) : 50 (cola en L) => 6/11 y 5/11 del ancho total w
  const totalW = Math.max(0.25, Number(w) || 2.2);
  const totalD = Math.max(0.4, Number(d) || 3.2);
  const runW = totalW * (6 / 11);
  const tailW = totalW * (5 / 11);
  const turnD = Math.min(runW, Math.max(0.18, totalD * 0.65));
  return { runW, tailW, turnD };
}

const ROUTE_INFO = {
  linea: {
    title: "Recorrido eléctrico · Línea / Fase (220 V)",
    desc: "Sale de la llave térmica (borne L) → pasa por la caja B1 sin tocar el foco → baja por el tubo del muro → entra por la boquilla PVC y se atornilla al borne central C (Común) del Conmutador A.",
    color: COLORS.linea,
  },
  neutro: {
    title: "Recorrido eléctrico · Neutro",
    desc: "Sale de la llave térmica (borne N) → pasa sin conectarse por cajas de solo paso → deriva en T al borne dorado X2 de cada luminaria activa hasta la última bornera.",
    color: COLORS.neutro,
  },
  viajero1: {
    title: "Recorrido eléctrico · Viajero L1 (Borne 1 ↔ Borne 1)",
    desc: "Cable verde que nace en la bornera 1 del Conmutador A → sube por la pared → cruza las cajas del techo sin tocar los focos → baja hasta la bornera 1 del Conmutador B.",
    color: COLORS.viajero1,
  },
  viajero2: {
    title: "Recorrido eléctrico · Viajero L2 (Borne 2 ↔ Borne 2)",
    desc: "Cable turquesa que nace en la bornera 2 del Conmutador A → sube por la pared → cruza las cajas del techo sin tocar los focos → baja hasta la bornera 2 del Conmutador B.",
    color: COLORS.viajero2,
  },
  viajero: {
    title: "Recorrido eléctrico · Viajeros L1 / L2",
    desc: "Unen los bornes 1 y 2 entre conmutadores (y cruzamiento) pasando por los zócalos del techo sin conectarse a la luminaria.",
    color: COLORS.viajero,
  },
  retorno: {
    title: "Recorrido eléctrico · Retorno (Fase controlada)",
    desc: "Sale de la bornera central C (Común) del Conmutador B → sube a la última bornera → se reparte en paralelo hacia el borne dorado X1 solo de las luminarias conmutadas.",
    color: COLORS.retorno,
  },
};

const TOOL_DEFAULTS = {
  lamp: { hint: "Clic en el techo / ambiente 3D para colocar una nueva bornera / foco (B1, B2, B3...)." },
  switch: { hint: "Clic sobre la pared elegida para colocar un interruptor (Conmutador / Simple / Cruzamiento)." },
  conduit: { hint: "Clic en el origen (Llave o Bornera) y luego clic en el destino para tender un tubo PVC." },
  wall: { w: 3.0, h: 2.75, d: 0.16, y: 0, steps: 10, hint: "Mueve el cursor (Verde=libre, Rojo=colisión). Rueda: rotar 360° · Clic: colocar." },
  stairs: { w: 1.1, h: 2.75, d: 2.8, y: 0, steps: 11, openFrac: 0.5, hint: "Mueve el cursor (Verde=libre, Rojo=colisión). Rueda: rotar 360° · Clic: colocar." },
  stairsL: { w: 2.2, h: 2.8, d: 3.2, y: 0, steps: 14, turn: "left", openFrac: 0.5, hint: "Escalera en L con giro en abanico (proporción 60:50), hueco abajo y abertura superior al 50%." },
  floor: { w: 3.5, h: 0.14, d: 3.0, y: 2.75, steps: 10, hint: "Clic para colocar un PISO SÓLIDO (ej. segundo nivel en Y=2.75 m)." },
  ceiling: { w: 4.0, h: 0.08, d: 3.5, y: 2.75, steps: 10, hint: "Clic para colocar un TECHO TRANSPARENTE y ver el cableado a través." },
  select: { hint: "Modo explorar: clic en interruptores, cables o piezas 3D. Doble clic o M para mover." },
};

let conduitFromId = null;
let activeSwCfgId = null;
let selectedRoomPart = null;
let selectedLampId = null;
let carryLampState = null; // { id, origX, origZ, origFloor }
const hiddenRoomParts = new Set();

function ensureAllLampPos3D() {
  if (!window.Hogar || !window.Hogar.getState3D) return;
  const st = window.Hogar.getState3D();
  if (!st || !st.pieces) return;
  st.pieces.forEach((p) => {
    if (p.kind !== "lamp") return;
    if (!p.pos3d || p.pos3d.autoXZ || p.pos3d.x == null || p.pos3d.z == null) {
      const lp = lampPosMap[p.id];
      if (lp) {
        window.Hogar.movePiece3D(
          p.id,
          { x: Number(lp.x.toFixed(2)), z: Number(lp.z.toFixed(2)), floor: (p.pos3d && p.pos3d.floor) || 1 },
          { silent: true }
        );
      }
    }
  });
}

function pickBestHit(hits) {
  if (!hits || !hits.length) return null;
  const prio = (h) => {
    const a = h.object && h.object.userData && h.object.userData.action;
    if (a === "switch" || a === "breaker" || a === "lamp" || a === "wire") return 1;
    if (a === "arch") return 2;
    if (a === "roomPart") return 3;
    return 4;
  };
  let best = hits[0];
  let bestP = prio(best);
  for (let i = 1; i < hits.length; i++) {
    const p = prio(hits[i]);
    if (p < bestP) {
      best = hits[i];
      bestP = p;
      if (bestP === 1) break;
    }
  }
  return best;
}

let renderer = null;
let scene = null;
let camera = null;
let controls = null;
let roomGroup = null;
let archGroup = null;
let ghostMesh = null;
let guideGroup = null;
let circuitGroup = null;
let pulseGroup = null;
let ceilingMeshes = [];
let xrayOn = true;
let showSplices = false;
let showTape = false;
let switchPosMapGlobal = {};
let freeCam = false;
let yaw = 0;
let pitch = 0;
let targetYaw = 0;
let targetPitch = 0;
let freeDragging = false;
let lastLookXY = null;
let animId = 0;
let lastTime = 0;
let clickables = [];
let wireEntries = [];
let dynamicRouteInfo = {};
let activeRouteGroup = null;
let pulseItems = [];
let hoveredMesh = null;
let hoveredOrigEmissive = null;
let lampPosMap = {};
let firstLampPos = new THREE.Vector3(0, 2.65, 0);

let clickCount = 0;
let clickTimer = 0;
let lastClickedKey = "";

const keys = new Set();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();
let downXY = null;
let lastPointerShift = false;

function loadArchStore() {
  try {
    const raw = localStorage.getItem(ARCH_STORE);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (data.roomSize) {
      roomSize.w = Math.max(3, Math.min(24, Number(data.roomSize.w) || 8.4));
      roomSize.d = Math.max(3, Math.min(24, Number(data.roomSize.d) || 6.2));
      roomSize.h = Math.max(2, Math.min(6, Number(data.roomSize.h) || 2.75));
      roomSize.floors = Math.max(1, Math.min(4, Math.round(Number(data.roomSize.floors) || 1)));
    }
    if (Array.isArray(data.archItems)) {
      archItems = data.archItems;
      nextArchId = archItems.reduce((m, it) => Math.max(m, Number(String(it.id).replace(/\D/g, "")) || 0), 0) + 1;
    }
  } catch (err) {}
}

function syncFloorsUI() {
  document.querySelectorAll("#room-floors button").forEach((b) => {
    b.classList.toggle("is-active", Number(b.dataset.floors) === roomSize.floors);
  });
  const shapeSel = document.getElementById("room-shape");
  const curShape = roomSize.shape || "rect";
  if (shapeSel) shapeSel.value = curShape;
  const lWrap = document.getElementById("room-l-wrap");
  if (lWrap) lWrap.hidden = !(curShape === "L" || curShape === "L-inv");
  const fwEl = document.getElementById("room-l-fw");
  const fdEl = document.getElementById("room-l-fd");
  const bwEl = document.getElementById("room-l-bw");
  const bdEl = document.getElementById("room-l-bd");
  if (fwEl) fwEl.value = Number(roomSize.lFrontW ?? 6);
  if (fdEl) fdEl.value = Number(roomSize.lFrontD ?? 6);
  if (bwEl) bwEl.value = Number(roomSize.lBackW ?? 10);
  if (bdEl) bdEl.value = Number(roomSize.lBackD ?? 4);
  const rwEl = document.getElementById("room-w");
  const rdEl = document.getElementById("room-d");
  if (rwEl) rwEl.value = Number(roomSize.w);
  if (rdEl) rdEl.value = Number(roomSize.d);
  const polyWrap = document.getElementById("room-poly-wrap");
  if (polyWrap) polyWrap.hidden = curShape !== "custom";
}

function saveArchStore(showNote = false) {
  try {
    localStorage.setItem(ARCH_STORE, JSON.stringify({ roomSize, archItems }));
    if (showNote) {
      const note = document.getElementById("pal-save-note");
      if (note) note.textContent = "Maqueta 3D guardada.";
    }
  } catch (err) {}
}

// =========================================================================
// Hogwarts Legacy style OBB Collision + Wall Magnet + Green/Red Silhouette
// =========================================================================

function getFootprintCorners(item, shrink = 0) {
  const hw = Math.max(0.02, (Number(item.w) || 1) / 2 - shrink);
  const hd = Math.max(0.02, (Number(item.d) || 1) / 2 - shrink);
  const rot = Number(item.rot) || 0;
  // Three.js rotation.y: x' = x*cos(r) + z*sin(r), z' = -x*sin(r) + z*cos(r)
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const cx = Number(item.x) || 0;
  const cz = Number(item.z) || 0;
  const locals = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ];
  return locals.map(([lx, lz]) => ({
    x: cx + lx * c + lz * s,
    z: cz - lx * s + lz * c,
  }));
}

function getRotatedExtents(w, d, rot) {
  const c = Math.abs(Math.cos(rot));
  const s = Math.abs(Math.sin(rot));
  return {
    halfX: (w / 2) * c + (d / 2) * s,
    halfZ: (w / 2) * s + (d / 2) * c,
  };
}

function polysOverlapSAT(polyA, polyB) {
  const polys = [polyA, polyB];
  for (let p = 0; p < 2; p++) {
    const poly = polys[p];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const ax = -(b.z - a.z);
      const az = b.x - a.x;
      let minA = Infinity, maxA = -Infinity;
      for (const pt of polyA) {
        const proj = pt.x * ax + pt.z * az;
        if (proj < minA) minA = proj;
        if (proj > maxA) maxA = proj;
      }
      let minB = Infinity, maxB = -Infinity;
      for (const pt of polyB) {
        const proj = pt.x * ax + pt.z * az;
        if (proj < minB) minB = proj;
        if (proj > maxB) maxB = proj;
      }
      if (maxA <= minB || maxB <= minA) return false;
    }
  }
  return true;
}

function checkPlacementValid(candidate, ignoreId = null) {
  const corners = getFootprintCorners(candidate, 0);
  const maxX = roomSize.w / 2 + 0.04;
  const maxZ = roomSize.d / 2 + 0.04;
  for (const pt of corners) {
    if (pt.x < -maxX || pt.x > maxX || pt.z < -maxZ || pt.z > maxZ) {
      return { valid: false, reason: "Fuera de los límites del ambiente" };
    }
  }

  const candY0 = Number(candidate.y) || 0;
  const candY1 = candY0 + (Number(candidate.h) || 0.1);
  const candPoly = getFootprintCorners(candidate, 0.025);

  for (const other of archItems) {
    if (ignoreId && other.id === ignoreId) continue;
    const othY0 = Number(other.y) || 0;
    const othY1 = othY0 + (Number(other.h) || 0.1);
    const yOverlap = candY0 < othY1 - 0.03 && candY1 > othY0 + 0.03;
    if (!yOverlap) continue;
    const othPoly = getFootprintCorners(other, 0.025);
    if (polysOverlapSAT(candPoly, othPoly)) {
      return { valid: false, reason: `Choca con ${KIND_NAMES[other.kind] || "otra pieza"}` };
    }
  }
  return { valid: true, reason: "" };
}

function applySoftMagnet(x, z, w, d, rot, useMagnet) {
  if (!useMagnet) return { x, z };
  const { halfX, halfZ } = getRotatedExtents(w, d, rot);
  const snapDist = 0.28;
  let nx = x;
  let nz = z;

  const leftWall = -roomSize.w / 2 + halfX;
  const rightWall = roomSize.w / 2 - halfX;
  const backWall = -roomSize.d / 2 + halfZ;
  const frontWall = roomSize.d / 2 - halfZ;

  if (Math.abs(nx - leftWall) < snapDist) nx = leftWall;
  else if (Math.abs(nx - rightWall) < snapDist) nx = rightWall;

  if (Math.abs(nz - backWall) < snapDist) nz = backWall;
  else if (Math.abs(nz - frontWall) < snapDist) nz = frontWall;

  return { x: Number(nx.toFixed(3)), z: Number(nz.toFixed(3)) };
}

function updateGuideSilhouette(item, valid) {
  if (!scene) return;
  if (guideGroup) {
    scene.remove(guideGroup);
    guideGroup = null;
  }
  if (!item) return;

  const color = valid ? 0x22c55e : 0xef4444;
  const w = Math.max(0.1, Number(item.w) || 1);
  const h = Math.max(0.05, Number(item.h) || 1);
  const d = Math.max(0.05, Number(item.d) || 1);

  guideGroup = new THREE.Group();
  guideGroup.position.set(Number(item.x) || 0, Number(item.y) || 0, Number(item.z) || 0);
  guideGroup.rotation.y = Number(item.rot) || 0;

  // Projected green/red footprint pad on the floor/surface
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(w + 0.06, d + 0.06),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: valid ? 0.32 : 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.015;
  guideGroup.add(pad);

  // Crisp glowing border around footprint
  const padEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.08, 0.02, d + 0.08)),
    new THREE.LineBasicMaterial({ color })
  );
  padEdges.position.y = 0.02;
  guideGroup.add(padEdges);

  // 3D bounding wireframe halo (levitated slightly if carrying)
  const halo = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.04, h + 0.04, d + 0.04)),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 })
  );
  halo.position.y = h / 2 + (carryState ? 0.06 : 0);
  guideGroup.add(halo);

  // Translucent red tint shell when blocked so collision is unmistakable
  if (!valid) {
    const tint = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.03, h + 0.03, d + 0.03),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.22, depthWrite: false })
    );
    tint.position.y = h / 2 + (carryState ? 0.06 : 0);
    guideGroup.add(tint);
  }

  scene.add(guideGroup);
}

function clearGuideSilhouette() {
  if (guideGroup && scene) {
    scene.remove(guideGroup);
    guideGroup = null;
  }
}

function updateTopActions() {
  const box = document.getElementById("view3d-top-actions");
  if (!box) return;

  if (carryLampState && window.Hogar) {
    const st = window.Hogar.getState3D();
    const lamps = (st && st.pieces ? st.pieces : []).filter((p) => p.kind === "lamp");
    const idx = lamps.findIndex((l) => l.id === carryLampState.id);
    const lObj = lamps[idx];
    if (!lObj) {
      box.hidden = true;
      return;
    }
    const fl = (lObj.pos3d && lObj.pos3d.floor) || 1;
    box.hidden = false;
    box.innerHTML =
      `<div class="top-act-head"><strong>Moviendo B${idx + 1} · ${lObj.title}</strong><button type="button" class="is-close" data-top="cancel-lamp" title="Cancelar">×</button></div>` +
      `<div class="top-act-sub">Desliza el cursor por el techo del Piso ${fl} · Clic izquierdo para fijar</div>` +
      `<div class="top-act-btns">` +
      `<button type="button" class="is-primary" data-top="drop-lamp">Fijar aquí</button>` +
      `<button type="button" data-top="cancel-lamp">Cancelar (Esc)</button>` +
      `</div>`;
    box.querySelector("[data-top='drop-lamp']")?.addEventListener("click", finishCarryLamp);
    box.querySelectorAll("[data-top='cancel-lamp']").forEach((b) => b.addEventListener("click", cancelCarryLamp));
    return;
  }

  if (carryState) {
    const item = archItems.find((a) => a.id === carryState.id);
    if (!item) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.innerHTML =
      `<div class="top-act-head"><strong>${KIND_NAMES[item.kind] || "Objeto"}</strong><button type="button" class="is-close" data-top="cancel" title="Cancelar">×</button></div>` +
      `<div class="top-act-sub">Moviendo objeto · ${carryState.valid ? "Espacio libre" : carryState.reason}</div>` +
      `<div class="top-act-btns">` +
      `<button type="button" class="is-danger" data-top="del">Eliminar objeto (Supr)</button>` +
      `<button type="button" data-top="cancel">Cancelar movimiento</button>` +
      `</div>`;
    box.querySelector("[data-top='del']")?.addEventListener("click", deleteSelected);
    box.querySelectorAll("[data-top='cancel']").forEach((b) => b.addEventListener("click", cancelCarry));
    return;
  }

  if (activeTool !== "select") {
    const last = archItems[archItems.length - 1];
    box.hidden = false;
    box.innerHTML =
      `<div class="top-act-head"><strong>Agregando: ${KIND_NAMES[activeTool] || "Pieza"}</strong><button type="button" class="is-close" data-top="exit" title="Salir">×</button></div>` +
      `<div class="top-act-sub">Clic en el plano para colocar · Rueda para rotar</div>` +
      `<div class="top-act-btns">` +
      (last ? `<button type="button" class="is-danger" data-top="del-last">Eliminar último (${KIND_NAMES[last.kind] || last.id})</button>` : "") +
      `<button type="button" data-top="exit">Salir de agregar (Esc)</button>` +
      `</div>`;
    box.querySelector("[data-top='del-last']")?.addEventListener("click", () => {
      if (!archItems.length) return;
      const removed = archItems.pop();
      if (selectedArchId === removed.id) selectedArchId = null;
      saveArchStore();
      buildRoom();
      rebuildArchItems();
      rebuildCircuit();
      syncSelectedPanel();
      updateSpellbar();
    });
    box.querySelectorAll("[data-top='exit']").forEach((b) => b.addEventListener("click", () => setActiveTool("select")));
    return;
  }

  if (selectedArchId) {
    const item = archItems.find((a) => a.id === selectedArchId);
    if (!item) {
      box.hidden = true;
      return;
    }
    const floorNum = Math.floor((Number(item.y) || 0) / Math.max(0.5, roomSize.h)) + 1;
    const isWall = item.kind === "wall";
    const isStair = isStairsKind(item.kind);
    const isStairL = item.kind === "stairsL";
    const curOpenFrac = Number(item.openFrac != null ? item.openFrac : 0.5);
    const openPct = Math.round(curOpenFrac * 100);
    const stairLSub = isStairL
      ? (() => {
          const m = getStairsLMetrics(item.w, item.d);
          return `Piso ${floorNum} · Recta ${m.runW.toFixed(2)} m + Cola L ${m.tailW.toFixed(2)} m (60:50) · Alto ${Number(item.h).toFixed(2)} m`;
        })()
      : `Piso ${floorNum} · Largo ${Number(item.w).toFixed(2)} m · Alto ${Number(item.h).toFixed(2)} m`;
    box.hidden = false;
    box.innerHTML =
      `<div class="top-act-head"><strong>${KIND_NAMES[item.kind] || "Objeto"} (${item.id})</strong><button type="button" class="is-close" data-top="desel" title="Deseleccionar">×</button></div>` +
      `<div class="top-act-sub">${stairLSub}</div>` +
      `<div class="top-act-dim">` +
      `<div class="top-dim-row"><span>Largo (costados)</span><div class="top-dim-btns">` +
      `<button type="button" data-dim="w" data-delta="-0.5">−0.5</button>` +
      `<button type="button" data-dim="w" data-delta="-0.1">−0.1</button>` +
      `<b>${Number(item.w).toFixed(2)}m</b>` +
      `<button type="button" data-dim="w" data-delta="0.1">+0.1</button>` +
      `<button type="button" data-dim="w" data-delta="0.5">+0.5</button>` +
      `</div></div>` +
      `<div class="top-dim-row"><span>Altura</span><div class="top-dim-btns">` +
      `<button type="button" data-dim="h" data-delta="-0.5">−0.5</button>` +
      `<button type="button" data-dim="h" data-delta="-0.1">−0.1</button>` +
      `<b>${Number(item.h).toFixed(2)}m</b>` +
      `<button type="button" data-dim="h" data-delta="0.1">+0.1</button>` +
      `<button type="button" data-dim="h" data-delta="0.5">+0.5</button>` +
      `</div></div>` +
      `<div class="top-dim-row"><span>Fondo / Espesor</span><div class="top-dim-btns">` +
      `<button type="button" data-dim="d" data-delta="-0.5">−0.5</button>` +
      `<button type="button" data-dim="d" data-delta="-0.05">−0.05</button>` +
      `<b>${Number(item.d).toFixed(2)}m</b>` +
      `<button type="button" data-dim="d" data-delta="0.05">+0.05</button>` +
      `<button type="button" data-dim="d" data-delta="0.5">+0.5</button>` +
      `</div></div>` +
      (isWall
        ? `<div class="top-dim-presets">` +
          `<button type="button" data-set-h="1.05">Baranda (1.05m)</button>` +
          `<button type="button" data-set-h="1.6">Media (1.6m)</button>` +
          `<button type="button" data-set-h="${roomSize.h}">Completa (${roomSize.h}m)</button>` +
          `</div>`
        : "") +
      (isStair
        ? `<div class="top-dim-row"><span>Hueco arriba</span><div class="top-dim-btns">` +
          `<button type="button" data-open-delta="-0.1">−10%</button>` +
          `<button type="button" data-open-delta="-0.05">−5%</button>` +
          `<b>${openPct}%</b>` +
          `<button type="button" data-open-delta="0.05">+5%</button>` +
          `<button type="button" data-open-delta="0.1">+10%</button>` +
          `</div></div>` +
          `<div class="top-dim-presets">` +
          (isStairL
            ? `<button type="button" data-stair-turn="toggle">Giro: ${item.turn === "right" ? "Derecha ↱" : "Izquierda ↰"}</button>`
            : "") +
          `<button type="button" data-stair-open="0.5" class="${Math.abs(curOpenFrac - 0.5) < 0.03 ? "is-primary" : ""}">Hueco 50%</button>` +
          `<button type="button" data-stair-open="1" class="${curOpenFrac >= 0.95 ? "is-primary" : ""}">Hueco 100%</button>` +
          `</div>`
        : "") +
      `</div>` +
      `<div class="top-act-btns">` +
      `<button type="button" class="is-primary" data-top="move">Mover libre (M)</button>` +
      `<button type="button" data-top="rot">Rotar 90° (R)</button>` +
      `<button type="button" class="is-danger" data-top="del">Eliminar (Supr)</button>` +
      `</div>`;
    const applyDim = (prop, nextVal) => {
      const minV = prop === "d" ? 0.05 : prop === "w" ? 0.25 : 0.2;
      const maxV = prop === "h" ? 8 : 20;
      item[prop] = Number(Math.max(minV, Math.min(maxV, nextVal)).toFixed(2));
      saveArchStore();
      if (isStairsKind(item.kind)) buildRoom();
      rebuildArchItems();
      syncSelectedPanel();
      updateSpellbar();
    };
    box.querySelectorAll("[data-dim]").forEach((b) => {
      b.addEventListener("click", () => {
        const prop = b.dataset.dim;
        const delta = Number(b.dataset.delta) || 0;
        applyDim(prop, (Number(item[prop]) || 1) + delta);
      });
    });
    box.querySelectorAll("[data-set-h]").forEach((b) => {
      b.addEventListener("click", () => applyDim("h", Number(b.dataset.setH) || roomSize.h));
    });
    box.querySelector("[data-stair-turn='toggle']")?.addEventListener("click", () => {
      item.turn = item.turn === "right" ? "left" : "right";
      saveArchStore();
      buildRoom();
      rebuildArchItems();
      updateSpellbar();
    });
    box.querySelectorAll("[data-open-delta]").forEach((b) => {
      b.addEventListener("click", () => {
        const delta = Number(b.dataset.openDelta) || 0;
        const nextF = Math.max(0.15, Math.min(1, Number((curOpenFrac + delta).toFixed(2))));
        item.openFrac = nextF;
        saveArchStore();
        buildRoom();
        rebuildArchItems();
        updateSpellbar();
      });
    });
    box.querySelectorAll("[data-stair-open]").forEach((b) => {
      b.addEventListener("click", () => {
        item.openFrac = Number(b.dataset.stairOpen) || 0.5;
        saveArchStore();
        buildRoom();
        rebuildArchItems();
        updateSpellbar();
      });
    });
    box.querySelector("[data-top='del']")?.addEventListener("click", deleteSelected);
    box.querySelector("[data-top='move']")?.addEventListener("click", () => startCarry(item.id));
    box.querySelector("[data-top='rot']")?.addEventListener("click", () => rotateSelected(Math.PI / 2));
    box.querySelector("[data-top='desel']")?.addEventListener("click", () => {
      selectedArchId = null;
      syncSelectedPanel();
      rebuildArchItems();
      updateSpellbar();
    });
    return;
  }

  if (selectedLampId && window.Hogar) {
    const st = window.Hogar.getState3D();
    const lamps = (st && st.pieces ? st.pieces : []).filter((p) => p.kind === "lamp");
    const idx = lamps.findIndex((l) => l.id === selectedLampId);
    const lObj = lamps[idx];
    if (!lObj) {
      selectedLampId = null;
      box.hidden = true;
      return;
    }
    const lp = lampPosMap[lObj.id] || { x: 0, z: 0 };
    const fl = Math.max(1, Math.min(roomSize.floors || 1, Math.round(Number(lObj.pos3d && lObj.pos3d.floor) || 1)));
    const totalFl = Math.max(1, Math.min(4, Math.round(roomSize.floors || 1)));
    const floorBtns = Array.from({ length: totalFl }, (_, i) => i + 1)
      .map((f) => `<button type="button" data-lamp-fl="${f}" class="${f === fl ? "is-primary" : ""}">Piso ${f}</button>`)
      .join("");
    box.hidden = false;
    box.innerHTML =
      `<div class="top-act-head"><strong>Bornera B${idx + 1} · ${lObj.title}</strong><button type="button" class="is-close" data-top="desel-lamp" title="Deseleccionar">×</button></div>` +
      `<div class="top-act-sub">Techo Piso ${fl} · X ${(lp.x + roomSize.w / 2).toFixed(2)} m · Z ${(lp.z + roomSize.d / 2).toFixed(2)} m</div>` +
      `<div class="top-act-dim">` +
      `<div class="top-dim-row"><span>Izq / Der (X)</span><div class="top-dim-btns">` +
      `<button type="button" data-lamp-move="x" data-delta="-0.5">−0.5</button>` +
      `<button type="button" data-lamp-move="x" data-delta="-0.2">−0.2</button>` +
      `<b>${(lp.x + roomSize.w / 2).toFixed(1)}m</b>` +
      `<button type="button" data-lamp-move="x" data-delta="0.2">+0.2</button>` +
      `<button type="button" data-lamp-move="x" data-delta="0.5">+0.5</button>` +
      `</div></div>` +
      `<div class="top-dim-row"><span>Atrás / Adel. (Z)</span><div class="top-dim-btns">` +
      `<button type="button" data-lamp-move="z" data-delta="-0.5">−0.5</button>` +
      `<button type="button" data-lamp-move="z" data-delta="-0.2">−0.2</button>` +
      `<b>${(lp.z + roomSize.d / 2).toFixed(1)}m</b>` +
      `<button type="button" data-lamp-move="z" data-delta="0.2">+0.2</button>` +
      `<button type="button" data-lamp-move="z" data-delta="0.5">+0.5</button>` +
      `</div></div>` +
      (totalFl > 1 ? `<div class="top-dim-presets">${floorBtns}</div>` : "") +
      `</div>` +
      `<div class="top-act-btns">` +
      `<button type="button" class="is-primary" data-top="carry-lamp">Mover libre en 3D (M)</button>` +
      `<button type="button" data-top="lamp-2d">Arrastrar en 2D (Techo P${fl})</button>` +
      `<button type="button" class="is-danger" data-top="del-lamp">Quitar bornera</button>` +
      `</div>`;
    box.querySelectorAll("[data-lamp-move]").forEach((b) => {
      b.addEventListener("click", () => {
        ensureAllLampPos3D();
        const axis = b.dataset.lampMove;
        const delta = Number(b.dataset.delta) || 0;
        const cur = lampPosMap[lObj.id] || { x: 0, z: 0 };
        const nx = axis === "x" ? Math.max(-roomSize.w / 2 + 0.55, Math.min(roomSize.w / 2 - 0.55, cur.x + delta)) : cur.x;
        const nz = axis === "z" ? Math.max(-roomSize.d / 2 + 0.55, Math.min(roomSize.d / 2 - 0.55, cur.z + delta)) : cur.z;
        window.Hogar.movePiece3D(lObj.id, { x: Number(nx.toFixed(2)), z: Number(nz.toFixed(2)), floor: fl });
        rebuildCircuit();
        updateTopActions();
      });
    });
    box.querySelectorAll("[data-lamp-fl]").forEach((b) => {
      b.addEventListener("click", () => {
        ensureAllLampPos3D();
        const nextFl = Number(b.dataset.lampFl) || 1;
        const cur = lampPosMap[lObj.id] || { x: 0, z: 0 };
        window.Hogar.movePiece3D(lObj.id, { x: Number(cur.x.toFixed(2)), z: Number(cur.z.toFixed(2)), floor: nextFl });
        rebuildCircuit();
        updateTopActions();
      });
    });
    box.querySelector("[data-top='carry-lamp']")?.addEventListener("click", () => startCarryLamp(lObj.id));
    box.querySelector("[data-top='lamp-2d']")?.addEventListener("click", () => {
      openFace2D({ kind: "ceiling", floor: fl, selectedId: lObj.id });
    });
    box.querySelector("[data-top='del-lamp']")?.addEventListener("click", () => {
      window.Hogar.removePiece3D(lObj.id);
      selectedLampId = null;
      rebuildCircuit();
      updateTopActions();
    });
    box.querySelector("[data-top='desel-lamp']")?.addEventListener("click", () => {
      selectedLampId = null;
      updateTopActions();
    });
    return;
  }

  if (selectedRoomPart) {
    const p = selectedRoomPart;
    const isWall = p.kind === "wall";
    const ceilFloor = p.kind === "floor" && p.floor > 1 ? p.floor - 1 : p.floor;
    box.hidden = false;
    box.innerHTML =
      `<div class="top-act-head"><strong>${p.label}</strong><button type="button" class="is-close" data-top="desel-rp" title="Deseleccionar">×</button></div>` +
      `<div class="top-act-sub">Estructura seleccionable · Nivel Piso ${p.floor} (${xrayOn ? "transparente" : "sólida"})</div>` +
      `<div class="top-act-btns">` +
      `<button type="button" class="is-primary" data-top="edit-2d">${
        isWall ? "Editar esta pared en 2D" : `Editar techo Piso ${ceilFloor} en 2D`
      }</button>` +
      `<button type="button" data-top="use-floor">Trabajar en Piso ${p.floor}</button>` +
      `<button type="button" data-top="hide-rp">Ocultar esta cara</button>` +
      (hiddenRoomParts.size ? `<button type="button" data-top="show-all-rp">Mostrar ocultas (${hiddenRoomParts.size})</button>` : "") +
      `</div>`;
    box.querySelector("[data-top='edit-2d']")?.addEventListener("click", () => {
      if (isWall) openFace2D({ kind: "wall", wall: p.wall || "east", floor: p.floor });
      else openFace2D({ kind: "ceiling", floor: ceilFloor });
    });
    box.querySelector("[data-top='use-floor']")?.addEventListener("click", () => {
      const fSel = document.getElementById("el-new-floor");
      if (fSel) fSel.value = String(p.floor);
      if (p.wall) {
        const wSel = document.getElementById("el-new-sw-wall");
        if (wSel) wSel.value = p.wall;
      }
      showHud(`Nivel activo: Piso ${p.floor}`, [
        `Los nuevos elementos de la paleta (borneras e interruptores) se colocarán en <b>Piso ${p.floor}</b>${p.wall ? ` · pared <b>${p.wall}</b>` : ""}.`,
      ]);
    });
    box.querySelector("[data-top='hide-rp']")?.addEventListener("click", () => {
      hiddenRoomParts.add(p.partId);
      selectedRoomPart = null;
      buildRoom();
      updateTopActions();
    });
    box.querySelector("[data-top='show-all-rp']")?.addEventListener("click", () => {
      hiddenRoomParts.clear();
      buildRoom();
      updateTopActions();
    });
    box.querySelector("[data-top='desel-rp']")?.addEventListener("click", () => {
      selectedRoomPart = null;
      buildRoom();
      updateTopActions();
    });
    return;
  }

  box.hidden = true;
}

function updateSpellbar() {
  updateTopActions();
  const bar = document.getElementById("view3d-spellbar");
  if (!bar) return;

  if (carryState) {
    const item = archItems.find((a) => a.id === carryState.id);
    const deg = Math.round((((Number(item?.rot) || 0) * 180) / Math.PI) % 360);
    const normDeg = deg < 0 ? deg + 360 : deg;
    bar.hidden = false;
    bar.innerHTML =
      `<span class="spell-badge ${carryState.valid ? "is-ok" : "is-blocked"}">${
        carryState.valid ? "Espacio libre · Clic para soltar" : `Bloqueado · ${carryState.reason}`
      }</span>` +
      `<span class="spell-keys">Rueda: rotar 360° (${normDeg}°) · R: 90° · Shift: sin imán · Clic der. / Esc: cancelar</span>` +
      `<button type="button" data-sp="cancel">Cancelar</button>`;
    bar.querySelector("[data-sp='cancel']")?.addEventListener("click", cancelCarry);
    return;
  }

  if (activeTool !== "select") {
    const deg = Math.round(((placeRot * 180) / Math.PI) % 360);
    const normDeg = deg < 0 ? deg + 360 : deg;
    const totalFl = Math.max(1, Math.min(4, Math.round(roomSize.floors || 1)));
    const curY = Number(document.getElementById("pal-y")?.value) || 0;
    const curFl = Math.max(1, Math.min(totalFl, Math.floor((curY + 0.05) / Math.max(0.5, roomSize.h)) + 1));
    const floorBtns =
      isArchTool(activeTool) && totalFl > 1
        ? Array.from({ length: totalFl }, (_, i) => {
            const fl = i + 1;
            return `<button type="button" class="${fl === curFl ? "is-primary" : ""}" data-sp-fl="${fl}">Piso ${fl}</button>`;
          }).join("")
        : "";
    bar.hidden = false;
    bar.innerHTML =
      `<span class="spell-badge ${ghostValid ? "is-ok" : "is-blocked"}">${
        ghostValid ? `Colocar ${KIND_NAMES[activeTool] || "pieza"} (Piso ${curFl}) · Clic` : `Bloqueado · ${ghostReason}`
      }</span>` +
      floorBtns +
      `<span class="spell-keys">Rueda: rotar 360° (${normDeg}°) · R: 90° · Esc: salir</span>` +
      `<button type="button" data-sp="exit">Salir</button>`;
    bar.querySelectorAll("[data-sp-fl]").forEach((b) => {
      b.addEventListener("click", () => {
        const fl = Math.max(1, Math.min(totalFl, Number(b.dataset.spFl) || 1));
        const yEl = document.getElementById("pal-y");
        if (yEl) yEl.value = String(Number(((fl - 1) * roomSize.h).toFixed(2)));
        const elFl = document.getElementById("el-new-floor");
        if (elFl) elFl.value = String(fl);
        if (ghostMesh) updateGhost(ghostMesh.position.x, ghostMesh.position.z, true);
        else updateGhost(0, 0, true);
      });
    });
    bar.querySelector("[data-sp='exit']")?.addEventListener("click", () => setActiveTool("select"));
    return;
  }

  if (selectedArchId) {
    const item = archItems.find((a) => a.id === selectedArchId);
    if (!item) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    bar.innerHTML =
      `<span class="spell-badge is-sel">${KIND_NAMES[item.kind] || "Pieza"}</span>` +
      `<button type="button" class="is-primary" data-sp="move">Mover libre (M)</button>` +
      `<button type="button" data-sp="rot">Rotar 90° (R)</button>` +
      `<button type="button" data-sp="s">Pequeño</button>` +
      `<button type="button" data-sp="m">Mediano</button>` +
      `<button type="button" data-sp="l">Grande</button>` +
      `<button type="button" class="is-danger" data-sp="del">Eliminar (Supr)</button>`;
    bar.querySelector("[data-sp='move']")?.addEventListener("click", () => startCarry(item.id));
    bar.querySelector("[data-sp='rot']")?.addEventListener("click", () => rotateSelected(Math.PI / 2));
    bar.querySelector("[data-sp='s']")?.addEventListener("click", () => applyScalePreset(0.85));
    bar.querySelector("[data-sp='m']")?.addEventListener("click", () => applyScalePreset(1));
    bar.querySelector("[data-sp='l']")?.addEventListener("click", () => applyScalePreset(1.2));
    bar.querySelector("[data-sp='del']")?.addEventListener("click", deleteSelected);
    return;
  }

  bar.hidden = true;
}

function startCarryLamp(id) {
  if (!window.Hogar || !window.Hogar.getState3D) return;
  const st = window.Hogar.getState3D();
  const lObj = (st && st.pieces ? st.pieces : []).find((p) => p.kind === "lamp" && p.id === id);
  if (!lObj) return;
  ensureAllLampPos3D();
  if (carryState) cancelCarry();
  if (activeTool !== "select") setActiveTool("select");
  selectedArchId = null;
  selectedRoomPart = null;
  selectedLampId = id;
  const lp = lampPosMap[id] || { x: 0, z: 0 };
  const fl = Math.max(1, Math.min(roomSize.floors || 1, Math.round(Number(lObj.pos3d && lObj.pos3d.floor) || 1)));
  carryLampState = { id, origX: lp.x, origZ: lp.z, origFloor: fl };
  const stage = document.getElementById("view3d-stage");
  if (stage) stage.classList.add("is-carrying");
  updateSpellbar();
}

function finishCarryLamp() {
  if (!carryLampState) return;
  const id = carryLampState.id;
  carryLampState = null;
  const stage = document.getElementById("view3d-stage");
  if (stage) stage.classList.remove("is-carrying");
  if (window.Hogar) window.Hogar.movePiece3D(id, {});
  rebuildCircuit();
  updateSpellbar();
}

function cancelCarryLamp() {
  if (!carryLampState) return;
  const { id, origX, origZ, origFloor } = carryLampState;
  carryLampState = null;
  const stage = document.getElementById("view3d-stage");
  if (stage) stage.classList.remove("is-carrying");
  if (window.Hogar) window.Hogar.movePiece3D(id, { x: origX, z: origZ, floor: origFloor });
  rebuildCircuit();
  updateSpellbar();
}

function startCarry(id) {
  const item = archItems.find((a) => a.id === id);
  if (!item) return;
  if (activeTool !== "select") setActiveTool("select");
  selectedArchId = id;
  const check = checkPlacementValid(item, id);
  carryState = {
    id,
    orig: { x: item.x, y: item.y, z: item.z, rot: Number(item.rot) || 0 },
    valid: check.valid,
    reason: check.reason,
  };
  if (controls) controls.enableZoom = false;
  const stage = document.getElementById("view3d-stage");
  if (stage) stage.classList.add("is-carrying");
  syncSelectedPanel();
  rebuildArchItems();
  updateGuideSilhouette(item, carryState.valid);
  updateSpellbar();
}

function finishCarry() {
  if (!carryState) return;
  if (!carryState.valid) {
    updateSpellbar();
    return;
  }
  const moved = archItems.find((a) => a.id === carryState.id);
  carryState = null;
  if (controls) controls.enableZoom = true;
  const stage = document.getElementById("view3d-stage");
  if (stage) stage.classList.remove("is-carrying");
  clearGuideSilhouette();
  saveArchStore();
  if (moved && isStairsKind(moved.kind)) buildRoom();
  rebuildArchItems();
  syncSelectedPanel();
  updateSpellbar();
}

function cancelCarry() {
  if (!carryState) return;
  const item = archItems.find((a) => a.id === carryState.id);
  if (item && carryState.orig) {
    item.x = carryState.orig.x;
    item.y = carryState.orig.y;
    item.z = carryState.orig.z;
    item.rot = carryState.orig.rot;
  }
  carryState = null;
  if (controls) controls.enableZoom = true;
  const stage = document.getElementById("view3d-stage");
  if (stage) stage.classList.remove("is-carrying");
  clearGuideSilhouette();
  if (item && isStairsKind(item.kind)) buildRoom();
  rebuildArchItems();
  syncSelectedPanel();
  updateSpellbar();
}

function rotateSelected(deltaRad) {
  const item = archItems.find((a) => a.id === selectedArchId);
  if (!item) return;
  item.rot = ((Number(item.rot) || 0) + deltaRad) % (Math.PI * 2);
  if (carryState && carryState.id === item.id) {
    const check = checkPlacementValid(item, item.id);
    carryState.valid = check.valid;
    carryState.reason = check.reason;
    updateGuideSilhouette(item, carryState.valid);
  }
  saveArchStore();
  if (isStairsKind(item.kind)) buildRoom();
  rebuildArchItems();
  syncSelectedPanel();
  updateSpellbar();
}

function applyScalePreset(mult) {
  const item = archItems.find((a) => a.id === selectedArchId);
  if (!item) return;
  if (!item.baseDims) {
    item.baseDims = { w: item.w, h: item.h, d: item.d };
  }
  item.w = Number((item.baseDims.w * mult).toFixed(2));
  if (item.kind !== "wall" && item.kind !== "floor" && item.kind !== "ceiling") {
    item.h = Number((item.baseDims.h * mult).toFixed(2));
  }
  if (item.kind !== "wall") {
    item.d = Number((item.baseDims.d * mult).toFixed(2));
  }
  saveArchStore();
  if (isStairsKind(item.kind)) buildRoom();
  rebuildArchItems();
  syncSelectedPanel();
  if (carryState && carryState.id === item.id) {
    const check = checkPlacementValid(item, item.id);
    carryState.valid = check.valid;
    carryState.reason = check.reason;
    updateGuideSilhouette(item, carryState.valid);
  }
  updateSpellbar();
}

function deleteSelected() {
  if (!selectedArchId) return;
  const victim = archItems.find((a) => a.id === selectedArchId);
  if (carryState && carryState.id === selectedArchId) {
    carryState = null;
    if (controls) controls.enableZoom = true;
    const stage = document.getElementById("view3d-stage");
    if (stage) stage.classList.remove("is-carrying");
    clearGuideSilhouette();
  }
  archItems = archItems.filter((a) => a.id !== selectedArchId);
  selectedArchId = null;
  saveArchStore();
  if (victim && isStairsKind(victim.kind)) buildRoom();
  syncSelectedPanel();
  rebuildArchItems();
  rebuildCircuit();
  updateSpellbar();
}

// =========================================================================
// 3D Geometry Builders
// =========================================================================

function makeLabel(text, bg = "#221e1a", fg = "#f6f1e8", scaleX = 0.78) {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 68;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(4, 8, 312, 52, 12);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.font = "bold 22px 'Source Sans 3', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 160, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scaleX, scaleX * (68 / 320), 1);
  return sprite;
}

function buildArchMesh(item, isGhost = false, ghostOk = true) {
  const group = new THREE.Group();
  const isCarried = !isGhost && carryState && carryState.id === item.id;
  const selected = !isGhost && item.id === selectedArchId;
  const style = STYLES[item.style] || STYLES.concreto;
  const w = Math.max(0.1, Number(item.w) || 1);
  const h = Math.max(0.05, Number(item.h) || 1);
  const d = Math.max(0.05, Number(item.d) || 1);
  const liftY = isCarried ? 0.06 : 0;

  const emissiveHex = isCarried
    ? carryState.valid
      ? 0x15803d
      : 0xb91c1c
    : selected
    ? 0x6b5314
    : 0x000000;
  const emissiveInt = isCarried ? 0.35 : selected ? 0.22 : 0;

  if (item.kind === "wall") {
    const mat = isGhost
      ? new THREE.MeshStandardMaterial({ color: ghostOk ? 0x22c55e : 0xef4444, transparent: true, opacity: 0.45 })
      : new THREE.MeshStandardMaterial({
          color: style.wall,
          roughness: style.roughness,
          emissive: emissiveHex,
          emissiveIntensity: emissiveInt,
        });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    wall.position.set(0, h / 2 + liftY, 0);
    if (!isGhost) wall.userData = { action: "arch", id: item.id };
    group.add(wall);
    if (!isGhost) {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.01, 0.1, d + 0.025),
        new THREE.MeshStandardMaterial({ color: 0xa89f91, roughness: 0.85 })
      );
      base.position.set(0, 0.05 + liftY, 0);
      base.userData = { action: "arch", id: item.id };
      group.add(base);
    }
  } else if (item.kind === "stairs") {
    const steps = Math.max(3, Math.min(24, Math.round(Number(item.steps) || 10)));
    const stepH = h / steps;
    const stepD = d / steps;
    const mat = isGhost
      ? new THREE.MeshStandardMaterial({ color: ghostOk ? 0x22c55e : 0xef4444, transparent: true, opacity: 0.45 })
      : new THREE.MeshStandardMaterial({
          color: style.stairs,
          roughness: style.roughness,
          emissive: emissiveHex,
          emissiveIntensity: emissiveInt,
        });
    for (let s = 0; s < steps; s++) {
      const sh = stepH * (s + 1);
      const slabThick = Math.min(sh, stepH + 0.16);
      const tread = new THREE.Mesh(new THREE.BoxGeometry(w, slabThick, stepD + 0.015), mat);
      tread.position.set(0, sh - slabThick / 2 + liftY, -d / 2 + stepD * (s + 0.5));
      if (!isGhost) tread.userData = { action: "arch", id: item.id };
      group.add(tread);
    }
    if (!isGhost) {
      const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.4 });
      const postH = 0.85;
      const rx = w / 2 - 0.04;
      const zStart = -d / 2 + stepD * 0.5;
      const zEnd = d / 2 - stepD * 0.5;
      const yStart = stepH;
      const yEnd = h;

      [
        { z: zStart, baseY: yStart },
        { z: (zStart + zEnd) / 2, baseY: (yStart + yEnd) / 2 },
        { z: zEnd, baseY: yEnd },
      ].forEach((p) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.035, postH, 0.035), railMat);
        post.position.set(rx, p.baseY + postH / 2 + liftY, p.z);
        post.userData = { action: "arch", id: item.id };
        group.add(post);
      });

      const dz = zEnd - zStart;
      const dy = yEnd - yStart;
      const railLen = Math.hypot(dz, dy);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, railLen + 0.06), railMat);
      rail.position.set(rx, (yStart + yEnd) / 2 + postH + liftY, (zStart + zEnd) / 2);
      rail.rotation.x = -Math.atan2(dy, dz);
      rail.userData = { action: "arch", id: item.id };
      group.add(rail);
    }
  } else if (item.kind === "stairsL") {
    const totalSteps = Math.max(8, Math.min(24, Math.round(Number(item.steps) || 14)));
    const turnSign = item.turn === "right" ? 1 : -1; // -1 = giro a la izquierda (-X), +1 = derecha (+X)
    const { runW, tailW, turnD } = getStairsLMetrics(w, d);
    const nWinder = 4; // 4 peldaños triangulares en abanico (giro 90° real)
    const n2 = Math.max(1, Math.min(4, Math.round((totalSteps - nWinder) * 0.22)));
    const n1 = Math.max(3, totalSteps - nWinder - n2);
    const stepH = h / (n1 + nWinder + n2);

    const mat = isGhost
      ? new THREE.MeshStandardMaterial({ color: ghostOk ? 0x22c55e : 0xef4444, transparent: true, opacity: 0.45 })
      : new THREE.MeshStandardMaterial({
          color: style.stairs,
          roughness: style.roughness,
          emissive: emissiveHex,
          emissiveIntensity: emissiveInt,
        });
    const mureteMat = isGhost
      ? mat
      : new THREE.MeshStandardMaterial({
          color: 0xa8a29e,
          roughness: 0.88,
          emissive: emissiveHex,
          emissiveIntensity: emissiveInt,
        });

    const edgeMat = !isGhost
      ? new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.42 })
      : null;
    const addEdges = (mesh) => {
      if (!edgeMat) return;
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 25), edgeMat);
      mesh.add(e);
    };

    const x1Center = -turnSign * (w / 2 - runW / 2);
    const outerX = x1Center - turnSign * (runW / 2);
    const pivotX = x1Center + turnSign * (runW / 2);
    const zStart = -d / 2;
    const zTurnStart = d / 2 - turnD;
    const len1 = Math.max(0.25, zTurnStart - zStart);
    const stepD1 = len1 / n1;

    // 1. Tramo 1 recto (60/110 del ancho total, hueco abajo como losa inclinada real)
    for (let s = 0; s < n1; s++) {
      const sh = stepH * (s + 1);
      const slabThick = Math.min(sh, stepH + 0.16);
      const tread = new THREE.Mesh(new THREE.BoxGeometry(runW, slabThick, stepD1 + 0.015), mat);
      tread.position.set(x1Center, sh - slabThick / 2 + liftY, zStart + stepD1 * (s + 0.5));
      if (!isGhost) tread.userData = { action: "arch", id: item.id };
      addEdges(tread);
      group.add(tread);
    }

    // 2. Giro en abanico 90°: 4 peldaños triangulares compensados (también hueco abajo!)
    const perim = [
      { x: outerX, z: zTurnStart },
      { x: outerX, z: zTurnStart + turnD * 0.5 },
      { x: outerX, z: d / 2 },
      { x: outerX + turnSign * (runW * 0.5), z: d / 2 },
      { x: pivotX, z: d / 2 },
    ];
    for (let k = 0; k < nWinder; k++) {
      const sh = stepH * (n1 + k + 1);
      const slabThick = Math.min(sh, stepH + 0.18);
      const pA = perim[k];
      const pB = perim[k + 1];
      const tri = new THREE.Shape();
      tri.moveTo(pivotX, zTurnStart);
      tri.lineTo(pA.x, pA.z);
      tri.lineTo(pB.x, pB.z);
      tri.closePath();
      const wedgeGeo = new THREE.ExtrudeGeometry(tri, { depth: slabThick, bevelEnabled: false });
      wedgeGeo.rotateX(Math.PI / 2);
      const wedge = new THREE.Mesh(wedgeGeo, mat);
      wedge.position.set(0, sh + liftY, 0);
      if (!isGhost) wedge.userData = { action: "arch", id: item.id };
      addEdges(wedge);
      group.add(wedge);
    }

    // 3. Tramo 2 de salida / cola en L (50/110 del ancho total, hueco abajo!)
    const len2 = tailW;
    const stepD2 = len2 / n2;
    for (let j = 0; j < n2; j++) {
      const sh = stepH * (n1 + nWinder + j + 1);
      const slabThick = Math.min(sh, stepH + 0.16);
      const tread = new THREE.Mesh(new THREE.BoxGeometry(stepD2 + 0.015, slabThick, turnD), mat);
      tread.position.set(pivotX + turnSign * stepD2 * (j + 0.5), sh - slabThick / 2 + liftY, zTurnStart + turnD / 2);
      if (!isGhost) tread.userData = { action: "arch", id: item.id };
      addEdges(tread);
      group.add(tread);
    }

    // 4. Murete / baranda central de concreto (sigue la losa inclinada dejando hueco abajo!)
    const mThick = Math.min(0.14, Math.max(0.05, tailW * 0.22));
    const mX = pivotX + turnSign * (mThick / 2);
    const mZ0 = zStart + Math.min(0.35, len1 * 0.18);
    const mZ1 = zTurnStart + Math.min(0.08, turnD * 0.12);
    const mBot0 = Math.max(0, stepH * 1 - 0.14);
    const mBot1 = Math.max(0, stepH * n1 - 0.16);
    const mHStart = Math.min(h + 0.92, stepH * 2 + 0.92);
    const mHEnd = Math.min(h + 0.92, stepH * (n1 + 1) + 0.95);
    const mShape = new THREE.Shape();
    mShape.moveTo(mZ0, mBot0);
    mShape.lineTo(mZ1, mBot1);
    mShape.lineTo(mZ1, mHEnd);
    mShape.lineTo(mZ0, mHStart);
    mShape.closePath();
    const mGeo = new THREE.ExtrudeGeometry(mShape, { depth: mThick, bevelEnabled: false });
    // Local (z, y, depth) -> rotateY(-PI/2) maps (z -> +Z, y -> +Y, depth -> -X)
    mGeo.rotateY(-Math.PI / 2);
    const murete = new THREE.Mesh(mGeo, mureteMat);
    murete.position.set(mX + mThick / 2, liftY, 0);
    if (!isGhost) murete.userData = { action: "arch", id: item.id };
    addEdges(murete);
    group.add(murete);

    // Remate de borde superior del murete (esquina limpia sin bloquear el hueco inferior)
    if (!isGhost) {
      const capH = Math.max(0.4, mHEnd - mBot1 + 0.04);
      const post = new THREE.Mesh(new THREE.BoxGeometry(mThick + 0.02, capH, mThick + 0.02), mureteMat);
      post.position.set(mX, mBot1 + capH / 2 + liftY, zTurnStart + 0.02);
      post.userData = { action: "arch", id: item.id };
      group.add(post);
    }
  } else if (item.kind === "floor") {
    const mat = isGhost
      ? new THREE.MeshStandardMaterial({ color: ghostOk ? 0x22c55e : 0xef4444, transparent: true, opacity: 0.45 })
      : new THREE.MeshStandardMaterial({
          color: style.floor,
          roughness: style.roughness,
          emissive: emissiveHex,
          emissiveIntensity: emissiveInt,
        });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    slab.position.set(0, h / 2 + liftY, 0);
    if (!isGhost) slab.userData = { action: "arch", id: item.id };
    group.add(slab);
  } else if (item.kind === "ceiling") {
    const mat = isGhost
      ? new THREE.MeshStandardMaterial({ color: ghostOk ? 0x22c55e : 0xef4444, transparent: true, opacity: 0.35 })
      : new THREE.MeshStandardMaterial({
          color: selected ? 0x93c5fd : COLORS.ceiling,
          transparent: true,
          opacity: xrayOn ? 0.2 : 0.72,
          roughness: 0.5,
          side: THREE.DoubleSide,
        });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    slab.position.set(0, h / 2 + liftY, 0);
    if (!isGhost) slab.userData = { action: "arch", id: item.id };
    group.add(slab);

    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: selected ? 0x2563eb : 0x64748b, transparent: true, opacity: 0.6 })
    );
    line.position.set(0, h / 2 + liftY, 0);
    group.add(line);
  }

  // Golden subtle selection wireframe when selected (and not currently carrying)
  if (selected && !isCarried) {
    const selBox = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.03, h + 0.03, d + 0.03)),
      new THREE.LineBasicMaterial({ color: 0xfacc15 })
    );
    selBox.position.y = h / 2;
    group.add(selBox);
  }

  group.position.set(Number(item.x) || 0, Number(item.y) || 0, Number(item.z) || 0);
  group.rotation.y = Number(item.rot) || 0;
  return group;
}

function getStairHoleCorners(st, shrink = 0.04) {
  const w = Math.max(0.2, Number(st.w) || 1);
  const d = Math.max(0.2, Number(st.d) || 1);
  const openFrac = Math.max(0.15, Math.min(1, Number(st.openFrac != null ? st.openFrac : 0.5)));
  const hw = Math.max(0.05, w / 2 - shrink);
  const zMax = d / 2 - shrink;
  const zMin = d / 2 - d * openFrac + shrink;
  const rot = Number(st.rot) || 0;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const cx = Number(st.x) || 0;
  const cz = Number(st.z) || 0;

  let locals;
  if (st.kind === "stairsL") {
    const turnSign = st.turn === "right" ? 1 : -1;
    const { runW, turnD } = getStairsLMetrics(w, d);
    const zTurnStart = d / 2 - turnD;
    const pivotX = -turnSign * (w / 2 - runW);
    if (zMin >= zTurnStart - 0.04) {
      // Hueco reducido dentro del tramo final (siempre partiendo desde zMax = final de la escalera)
      locals = [
        [-hw, zMin],
        [hw, zMin],
        [hw, zMax],
        [-hw, zMax],
      ];
    } else if (turnSign < 0) {
      locals = [
        [hw, zMin],
        [hw, zMax],
        [-hw, zMax],
        [-hw, zTurnStart + shrink],
        [pivotX + shrink, zTurnStart + shrink],
        [pivotX + shrink, zMin],
      ];
    } else {
      locals = [
        [-hw, zMin],
        [pivotX - shrink, zMin],
        [pivotX - shrink, zTurnStart + shrink],
        [hw, zTurnStart + shrink],
        [hw, zMax],
        [-hw, zMax],
      ];
    }
  } else {
    locals = [
      [-hw, zMin],
      [hw, zMin],
      [hw, zMax],
      [-hw, zMax],
    ];
  }

  return locals.map(([lx, lz]) => ({
    x: cx + lx * c + lz * s,
    z: cz - lx * s + lz * c,
  }));
}

function getStairHolesAtLevel(W, D, slabY) {
  const holes = [];
  const halfW = W / 2 - 0.04;
  const halfD = D / 2 - 0.04;

  const stairsList = archItems.filter((it) => {
    if (!isStairsKind(it.kind)) return false;
    const y0 = Number(it.y) || 0;
    const y1 = y0 + (Number(it.h) || 0);
    return y0 < slabY - 0.1 && y1 >= slabY - 0.45;
  });

  for (const st of stairsList) {
    const raw = getStairHoleCorners(st, 0.04).map((p) => ({
      x: Math.max(-halfW, Math.min(halfW, p.x)),
      z: Math.max(-halfD, Math.min(halfD, p.z)),
    }));

    // Signed area in (x, z)
    let area = 0;
    for (let i = 0; i < raw.length; i++) {
      const a = raw[i];
      const b = raw[(i + 1) % raw.length];
      area += a.x * b.z - b.x * a.z;
    }
    if (Math.abs(area) < 0.08) continue;

    // Skip if overlapping an already carved hole to keep triangulation clean
    if (holes.some((h) => polysOverlapSAT(h, raw))) continue;

    // Ensure clockwise winding for THREE.Shape holes
    const poly = area > 0 ? raw.slice().reverse() : raw;
    holes.push(poly);
  }
  return holes;
}

function getRoomPolygon(W, D) {
  const hw = W / 2;
  const hd = D / 2;
  const shape = (roomSize && roomSize.shape) || "rect";

  if (shape === "L" || shape === "L-inv") {
    // 2 bloques pegados (Adelante: frontW x frontD, Al fondo: backW x backD) formando una L unificada!
    const frontW = Math.max(1.5, Math.min(24, Number(roomSize && roomSize.lFrontW) || 6));
    const frontD = Math.max(1.5, Math.min(24, Number(roomSize && roomSize.lFrontD) || 6));
    const backW = Math.max(1.5, Math.min(24, Number(roomSize && roomSize.lBackW) || 10));
    const backD = Math.max(1.5, Math.min(24, Number(roomSize && roomSize.lBackD) || 4));
    const totW = Math.max(frontW, backW);
    const totD = frontD + backD;
    const hW = totW / 2;
    const hD = totD / 2;
    const zSplit = -hD + backD; // Norte (-hD..zSplit) = Al fondo; Sur (zSplit..+hD) = Adelante

    if (Math.abs(frontW - backW) < 0.05) {
      return [
        { x: -hW, z: -hD },
        { x: hW, z: -hD },
        { x: hW, z: hD },
        { x: -hW, z: hD },
      ];
    }
    if (shape === "L") {
      // Pegados al borde izquierdo (-hW)
      return [
        { x: -hW, z: -hD },
        { x: -hW + backW, z: -hD },
        { x: -hW + backW, z: zSplit },
        { x: -hW + frontW, z: zSplit },
        { x: -hW + frontW, z: hD },
        { x: -hW, z: hD },
      ];
    }
    // L inversa: pegados al borde derecho (+hW)
    return [
      { x: hW - backW, z: -hD },
      { x: hW, z: -hD },
      { x: hW, z: hD },
      { x: hW - frontW, z: hD },
      { x: hW - frontW, z: zSplit },
      { x: hW - backW, z: zSplit },
    ];
  }
  if (shape === "U") {
    // Terreno en U con patio central al fondo
    const armW = W * 0.3;
    const innerZ = hd * 0.1;
    return [
      { x: -hw, z: -hd },
      { x: -hw + armW, z: -hd },
      { x: -hw + armW, z: innerZ },
      { x: hw - armW, z: innerZ },
      { x: hw - armW, z: -hd },
      { x: hw, z: -hd },
      { x: hw, z: hd },
      { x: -hw, z: hd },
    ];
  }
  if (shape === "hex") {
    // Hexágono de 6 lados inscrito en el lote W x D
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      pts.push({ x: Number((Math.cos(a) * hw).toFixed(3)), z: Number((Math.sin(a) * hd).toFixed(3)) });
    }
    return pts;
  }
  if (shape === "trap") {
    // Terreno trapezoidal / esquina en chaflán
    return [
      { x: -hw * 0.72, z: -hd },
      { x: hw * 0.85, z: -hd },
      { x: hw, z: hd * 0.35 },
      { x: hw * 0.55, z: hd },
      { x: -hw, z: hd },
    ];
  }
  if (shape === "custom" && Array.isArray(roomSize.customPoly) && roomSize.customPoly.length >= 3) {
    return roomSize.customPoly.map((p) => ({ x: Number(p.x) || 0, z: Number(p.z) || 0 }));
  }

  return [
    { x: -hw, z: -hd },
    { x: hw, z: -hd },
    { x: hw, z: hd },
    { x: -hw, z: hd },
  ];
}

function buildSlabWithStairHoles(W, D, thickness, slabY) {
  const outerPoly = getRoomPolygon(W, D);
  const holes = slabY > 0.05 ? getStairHolesAtLevel(W, D, slabY) : [];
  const shape = new THREE.Shape();
  shape.moveTo(outerPoly[0].x, outerPoly[0].z);
  for (let i = 1; i < outerPoly.length; i++) shape.lineTo(outerPoly[i].x, outerPoly[i].z);
  shape.closePath();

  holes.forEach((poly) => {
    const path = new THREE.Path();
    path.moveTo(poly[0].x, poly[0].z);
    for (let i = 1; i < poly.length; i++) path.lineTo(poly[i].x, poly[i].z);
    path.closePath();
    shape.holes.push(path);
  });

  try {
    const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
    // rotateX(+90deg): (u, v, t) -> (u, -t, v), so top face is at y=0 and bottom at y=-thickness
    geo.rotateX(Math.PI / 2);
    return { geo, holes, outerPoly };
  } catch (err) {
    const fallback = new THREE.BoxGeometry(W, thickness, D);
    fallback.translate(0, -thickness / 2, 0);
    return { geo: fallback, holes: [], outerPoly };
  }
}

function addHoleTrimOutlines(parent, holes, yLevel, color = 0x334155) {
  holes.forEach((poly) => {
    const pts = poly.map((p) => new THREE.Vector3(p.x, yLevel, p.z));
    pts.push(pts[0].clone());
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    parent.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color })));
  });
}

function pointInPolyXZ(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, zi = poly[i].z;
    const xj = poly[j].x, zj = poly[j].z;
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function addCleanGrid(parent, W, D, yLevel, holes = [], outerPoly = null) {
  const step = 0.5;
  const pts = [];
  const isNonRect = outerPoly && ((roomSize && roomSize.shape) || "rect") !== "rect";
  let minX = -W / 2;
  let maxX = W / 2;
  let minZ = -D / 2;
  let maxZ = D / 2;
  if (isNonRect && outerPoly.length >= 3) {
    minX = Math.min(...outerPoly.map((p) => p.x));
    maxX = Math.max(...outerPoly.map((p) => p.x));
    minZ = Math.min(...outerPoly.map((p) => p.z));
    maxZ = Math.max(...outerPoly.map((p) => p.z));
  }
  const sampleSeg = (x0, z0, x1, z1) => {
    if (!holes.length && !isNonRect) {
      pts.push(new THREE.Vector3(x0, yLevel, z0), new THREE.Vector3(x1, yLevel, z1));
      return;
    }
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(4, Math.ceil(len / 0.15));
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const mx = x0 + (x1 - x0) * ((t0 + t1) / 2);
      const mz = z0 + (z1 - z0) * ((t0 + t1) / 2);
      if (isNonRect && !pointInPolyXZ(mx, mz, outerPoly)) continue;
      if (holes.some((h) => pointInPolyXZ(mx, mz, h))) continue;
      pts.push(
        new THREE.Vector3(x0 + (x1 - x0) * t0, yLevel, z0 + (z1 - z0) * t0),
        new THREE.Vector3(x0 + (x1 - x0) * t1, yLevel, z0 + (z1 - z0) * t1)
      );
    }
  };
  for (let x = minX; x <= maxX + 0.001; x += step) sampleSeg(x, minZ, x, maxZ);
  for (let z = minZ; z <= maxZ + 0.001; z += step) sampleSeg(minX, z, maxX, z);
  if (!pts.length) return;
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  parent.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xc2b9aa, transparent: true, opacity: 0.7 })));
}

function buildRoom() {
  if (!scene) return;
  if (roomGroup) scene.remove(roomGroup);
  roomGroup = new THREE.Group();
  ceilingMeshes = [];
  clickables = clickables.filter((m) => !m.userData || m.userData.action !== "roomPart");

  const W = roomSize.w;
  const D = roomSize.d;
  const H = roomSize.h;
  const floors = Math.max(1, Math.min(4, Math.round(roomSize.floors || 1)));

  const makeStructMat = (baseColor, opacityXray, opacitySolid, isSelected) => {
    const transparent = xrayOn || isSelected || opacitySolid < 0.99;
    return new THREE.MeshStandardMaterial({
      color: isSelected ? 0x60a5fa : baseColor,
      roughness: transparent ? 0.45 : 0.88,
      transparent,
      opacity: isSelected ? Math.max(0.28, opacityXray + 0.14) : xrayOn ? opacityXray : opacitySolid,
      depthWrite: !transparent,
      side: THREE.DoubleSide,
    });
  };

  const addRoomPartMesh = (geo, posVec, mat, meta, edgeColor = 0x64748b, edgeOpacity = 0.5) => {
    if (hiddenRoomParts.has(meta.partId)) return null;
    const isSel = selectedRoomPart && selectedRoomPart.partId === meta.partId;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(posVec);
    mesh.userData = { action: "roomPart", ...meta };
    roomGroup.add(mesh);
    clickables.push(mesh);

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({
        color: isSel ? 0x2563eb : edgeColor,
        transparent: true,
        opacity: isSel ? 0.95 : edgeOpacity,
      })
    );
    edges.position.copy(posVec);
    roomGroup.add(edges);
    return mesh;
  };

  const curShape = (roomSize && roomSize.shape) || "rect";
  const outerPoly = getRoomPolygon(W, D);

  const wallDefs = [
    { id: "north", name: "Norte (fondo)", geo: () => new THREE.BoxGeometry(W, H, 0.08), pos: (by) => new THREE.Vector3(0, by + H / 2, -D / 2 - 0.04), solidBack: true },
    { id: "south", name: "Sur (frente)", geo: () => new THREE.BoxGeometry(W, H, 0.08), pos: (by) => new THREE.Vector3(0, by + H / 2, D / 2 + 0.04), solidBack: false },
    { id: "west", name: "Oeste (izq.)", geo: () => new THREE.BoxGeometry(0.08, H, D), pos: (by) => new THREE.Vector3(-W / 2 - 0.04, by + H / 2, 0), solidBack: true },
    { id: "east", name: "Este (der.)", geo: () => new THREE.BoxGeometry(0.08, H, D), pos: (by) => new THREE.Vector3(W / 2 + 0.04, by + H / 2, 0), solidBack: false },
  ];

  for (let f = 0; f < floors; f++) {
    const baseY = f * H;
    const floorNum = f + 1;

    // 1. Transparent & selectable floor slab for each story (supports rect, L, L-inv, U, hex, trap, custom!)
    let floorHoles = [];
    const floorPartId = `floor-${floorNum}`;
    const floorSel = selectedRoomPart && selectedRoomPart.partId === floorPartId;
    const floorMat = makeStructMat(COLORS.floor, f === 0 ? 0.28 : 0.2, 1.0, floorSel);
    if (f === 0 && curShape === "rect") {
      addRoomPartMesh(
        new THREE.BoxGeometry(W, 0.12, D),
        new THREE.Vector3(0, -0.06, 0),
        floorMat,
        { partId: floorPartId, label: `Piso 1 (base)`, floor: 1, kind: "floor" },
        0x64748b,
        0.55
      );
    } else {
      const { geo, holes } = buildSlabWithStairHoles(W, D, 0.12, f === 0 ? -99 : baseY);
      floorHoles = holes;
      addRoomPartMesh(
        geo,
        new THREE.Vector3(0, baseY, 0),
        floorMat,
        { partId: floorPartId, label: f === 0 ? `Piso 1 (base · ${curShape})` : `Piso ${floorNum} (losa / techo P${f})`, floor: floorNum, kind: "floor" },
        0x475569,
        0.62
      );
      if (holes.length) {
        addHoleTrimOutlines(roomGroup, holes, baseY + 0.008, 0x0f172a);
        addHoleTrimOutlines(roomGroup, holes, baseY - 0.125, 0x0f172a);
      }
    }

    if (!hiddenRoomParts.has(floorPartId)) {
      addCleanGrid(roomGroup, W, D, baseY + 0.005, floorHoles, outerPoly);
    }

    // 2. Perimeter walls: 4 cardinal walls for rectangle, or exact polygonal walls for L / L-inv / U / Hex / Custom!
    if (curShape === "rect") {
      wallDefs.forEach((wd) => {
        const partId = `wall-${wd.id}-${floorNum}`;
        const isSel = selectedRoomPart && selectedRoomPart.partId === partId;
        const solidOpacity = wd.solidBack ? 0.92 : 0.14;
        const wMat = makeStructMat(COLORS.wall, 0.11, solidOpacity, isSel);
        addRoomPartMesh(
          wd.geo(),
          wd.pos(baseY),
          wMat,
          { partId, label: `Pared ${wd.name} · Piso ${floorNum}`, floor: floorNum, kind: "wall", wall: wd.id },
          0x64748b,
          xrayOn ? 0.36 : 0.5
        );
      });
    } else {
      outerPoly.forEach((p0, i) => {
        const p1 = outerPoly[(i + 1) % outerPoly.length];
        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        const edgeLen = Math.hypot(dx, dz);
        if (edgeLen < 0.1) return;
        const partId = `wall-edge-${i}-${floorNum}`;
        if (hiddenRoomParts.has(partId)) return;
        const isSel = selectedRoomPart && selectedRoomPart.partId === partId;
        const wMat = makeStructMat(COLORS.wall, 0.12, 0.45, isSel);
        const geo = new THREE.BoxGeometry(edgeLen, H, 0.08);
        const posVec = new THREE.Vector3((p0.x + p1.x) / 2, baseY + H / 2, (p0.z + p1.z) / 2);
        const rotY = Math.atan2(-dz, dx);
        const mesh = new THREE.Mesh(geo, wMat);
        mesh.position.copy(posVec);
        mesh.rotation.y = rotY;
        mesh.userData = {
          action: "roomPart",
          partId,
          label: `Muro ${i + 1} (${edgeLen.toFixed(2)} m) · Piso ${floorNum}`,
          floor: floorNum,
          kind: "wall",
          wall: "north",
        };
        roomGroup.add(mesh);
        clickables.push(mesh);

        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(geo),
          new THREE.LineBasicMaterial({
            color: isSel ? 0x2563eb : 0x64748b,
            transparent: true,
            opacity: isSel ? 0.95 : xrayOn ? 0.42 : 0.6,
          })
        );
        edges.position.copy(posVec);
        edges.rotation.y = rotY;
        roomGroup.add(edges);
      });
    }

    // Story badge on exterior left corner for multi-story buildings
    if (floors > 1) {
      const fLbl = makeLabel(`PISO ${floorNum}`, "#1e293b", "#fde68a", 0.72);
      fLbl.position.set(-W / 2 - 0.55, baseY + H * 0.5, D / 2);
      roomGroup.add(fLbl);
    }
  }

  // 3. Top roof slab: transparent & selectable (carves hollow if stairs reach the roof)
  const roofY = floors * H;
  const ceilThickness = 0.08;
  const { geo: ceilGeo, holes: roofHoles } = buildSlabWithStairHoles(W, D, ceilThickness, roofY);
  const roofSel = selectedRoomPart && selectedRoomPart.partId === "roof";
  const ceilMat = makeStructMat(COLORS.ceiling, 0.15, 0.78, roofSel);
  const roofMesh = addRoomPartMesh(
    ceilGeo,
    new THREE.Vector3(0, roofY + ceilThickness, 0),
    ceilMat,
    { partId: "roof", label: `Techo superior · Piso ${floors}`, floor: floors, kind: "ceiling" },
    0x475569,
    0.6
  );
  if (roofMesh) ceilingMeshes.push(roofMesh);
  addHoleTrimOutlines(roomGroup, roofHoles, roofY + ceilThickness + 0.004, 0x0f172a);
  addHoleTrimOutlines(roomGroup, roofHoles, roofY - 0.004, 0x0f172a);

  scene.add(roomGroup);
}

function rebuildArchItems() {
  if (!scene) return;
  if (archGroup) scene.remove(archGroup);
  archGroup = new THREE.Group();

  clickables = clickables.filter((m) => !m.userData || m.userData.action !== "arch");

  archItems.forEach((item) => {
    const g = buildArchMesh(item, false);
    g.traverse((obj) => {
      if (obj.isMesh && obj.userData && obj.userData.action === "arch") {
        clickables.push(obj);
      }
    });
    archGroup.add(g);
  });

  scene.add(archGroup);
  syncPartitionWallSelects();
}

function readPaletteItem(x = 0, z = 0) {
  const item = {
    kind: activeTool,
    w: Math.max(0.1, Number(document.getElementById("pal-w")?.value) || 2),
    h: Math.max(0.05, Number(document.getElementById("pal-h")?.value) || 2.75),
    d: Math.max(0.05, Number(document.getElementById("pal-d")?.value) || 0.16),
    y: Math.max(0, Number(document.getElementById("pal-y")?.value) || 0),
    steps: Math.max(3, Math.min(24, Number(document.getElementById("pal-steps")?.value) || 10)),
    style: "concreto",
    x,
    z,
    rot: placeRot,
  };
  if (activeTool === "stairs") {
    item.openFrac = 0.5;
  }
  if (activeTool === "stairsL") {
    item.turn = "left";
    item.openFrac = 0.5;
  }
  return item;
}

function isArchTool(tool) {
  return tool === "wall" || tool === "stairs" || tool === "stairsL" || tool === "floor" || tool === "ceiling";
}

function parseArchWall(wallStr) {
  if (typeof wallStr !== "string" || !wallStr.startsWith("arch:")) return null;
  const parts = wallStr.split(":");
  const id = parts[1];
  const side = parts[2] === "-" ? -1 : 1;
  const item = archItems.find((a) => a.id === id && a.kind === "wall");
  if (!item) return null;
  return { item, id, side };
}

function formatWallName(wallStr) {
  const pw = parseArchWall(wallStr);
  if (pw) {
    const walls = archItems.filter((a) => a.kind === "wall");
    const idx = walls.findIndex((a) => a.id === pw.id) + 1;
    return `División #${idx || pw.id} (${pw.side > 0 ? "Cara A" : "Cara B"})`;
  }
  const map = { north: "Norte", south: "Sur", east: "Este", west: "Oeste" };
  return map[wallStr] || wallStr || "Norte";
}

function ensurePartitionReachesCeiling(wallStr, floor = 1, silent = false) {
  const pw = parseArchWall(wallStr);
  if (!pw) return { extended: false };
  const fl = Math.max(1, Math.min(roomSize.floors || 1, Math.round(Number(floor) || 1)));
  const ceilY = fl * roomSize.h;
  const baseY = Number(pw.item.y) || 0;
  const neededH = Math.max(0.5, Number((ceilY - baseY).toFixed(2)));
  if ((Number(pw.item.h) || 0) < neededH - 0.01) {
    pw.item.h = neededH;
    if (pw.item.baseDims) pw.item.baseDims.h = neededH;
    saveArchStore();
    if (!silent) rebuildArchItems();
    return { extended: true, newH: neededH, ceilY, wallName: formatWallName(wallStr) };
  }
  return { extended: false, ceilY, wallName: formatWallName(wallStr) };
}

function syncPartitionWallSelects() {
  const walls = archItems.filter((a) => a.kind === "wall");
  const baseOpts =
    `<option value="north">Norte (fondo)</option>` +
    `<option value="east">Este (der.)</option>` +
    `<option value="west">Oeste (izq.)</option>` +
    `<option value="south">Sur (frente)</option>`;
  const partOpts = walls.length
    ? `<optgroup label="Paredes divisorias (llegan al techo)">` +
      walls
        .map((w, i) => {
          const fl = Math.max(1, Math.min(roomSize.floors || 1, Math.floor((Number(w.y) || 0) / roomSize.h) + 1));
          return (
            `<option value="arch:${w.id}:+">División #${i + 1} · P${fl} (Cara A)</option>` +
            `<option value="arch:${w.id}:-">División #${i + 1} · P${fl} (Cara B)</option>`
          );
        })
        .join("") +
      `</optgroup>`
    : "";
  ["el-new-sw-wall", "el-sw-wall"].forEach((selId) => {
    const sel = document.getElementById(selId);
    if (!sel) return;
    const prev = sel.value || "north";
    sel.innerHTML = baseOpts + partOpts;
    if (Array.from(sel.options).some((o) => o.value === prev)) {
      sel.value = prev;
    }
  });
}

function clampSwitchToWall(x, z, wall) {
  const pw = parseArchWall(wall);
  if (pw) {
    const item = pw.item;
    const rot = Number(item.rot) || 0;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    // In Three.js rotation.y = rot: local +X -> (cos, 0, -sin), local +Z -> (sin, 0, cos)
    const tx = cos;
    const tz = -sin;
    const nx = pw.side * sin;
    const nz = pw.side * cos;
    const halfW = (Number(item.w) || 2) / 2;
    const margin = Math.min(0.22, Math.max(0.08, halfW * 0.25));
    const uRaw = (x - item.x) * tx + (z - item.z) * tz;
    const u = Math.max(-halfW + margin, Math.min(halfW - margin, uRaw));
    const offsetOut = (Number(item.d) || 0.16) / 2 + 0.015;
    return {
      x: item.x + tx * u + nx * offsetOut,
      z: item.z + tz * u + nz * offsetOut,
      rotY: Math.atan2(nx, nz),
      normal: new THREE.Vector3(nx, 0, nz),
    };
  }
  const W = roomSize.w;
  const D = roomSize.d;
  const margin = 0.55;
  if (wall === "south") return { x: Math.max(-W / 2 + margin, Math.min(W / 2 - margin, x)), z: D / 2 - 0.042, rotY: Math.PI, normal: new THREE.Vector3(0, 0, -1) };
  if (wall === "west") return { x: -W / 2 + 0.042, z: Math.max(-D / 2 + margin, Math.min(D / 2 - margin, z)), rotY: Math.PI / 2, normal: new THREE.Vector3(1, 0, 0) };
  if (wall === "east") return { x: W / 2 - 0.042, z: Math.max(-D / 2 + margin, Math.min(D / 2 - margin, z)), rotY: -Math.PI / 2, normal: new THREE.Vector3(-1, 0, 0) };
  return { x: Math.max(-W / 2 + margin, Math.min(W / 2 - margin, x)), z: -D / 2 + 0.042, rotY: 0, normal: new THREE.Vector3(0, 0, 1) };
}

function updateGhost(x = 0, z = 0, visible = true) {
  if (!scene) return;
  if (ghostMesh) {
    scene.remove(ghostMesh);
    ghostMesh = null;
  }
  if (activeTool === "select" || activeTool === "conduit" || !visible) {
    if (!carryState) clearGuideSilhouette();
    updateSpellbar();
    return;
  }
  if (activeTool === "lamp") {
    const W = roomSize.w;
    const D = roomSize.d;
    const fl = Math.max(1, Math.min(roomSize.floors || 1, Number(document.getElementById("el-new-floor")?.value) || 1));
    const cx = Math.max(-W / 2 + 0.6, Math.min(W / 2 - 0.6, x));
    const cz = Math.max(-D / 2 + 0.6, Math.min(D / 2 - 0.6, z));
    ghostMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.165, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, transparent: true, opacity: 0.55 })
    );
    ghostMesh.position.set(cx, fl * roomSize.h - 0.06, cz);
    scene.add(ghostMesh);
    ghostValid = true;
    ghostReason = "";
    updateSpellbar();
    return;
  }
  if (activeTool === "switch") {
    const wall = document.getElementById("el-new-sw-wall")?.value || "north";
    const fl = Math.max(1, Math.min(roomSize.floors || 1, Number(document.getElementById("el-new-floor")?.value) || 1));
    const swP = clampSwitchToWall(x, z, wall);
    ghostMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.25, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6 })
    );
    ghostMesh.position.set(swP.x, (fl - 1) * roomSize.h + 1.18, swP.z);
    ghostMesh.rotation.y = swP.rotY;
    scene.add(ghostMesh);
    ghostValid = true;
    ghostReason = "";
    updateSpellbar();
    return;
  }
  const cand = readPaletteItem(x, z);
  const check = checkPlacementValid(cand, null);
  ghostValid = check.valid;
  ghostReason = check.reason;
  ghostMesh = buildArchMesh(cand, true, ghostValid);
  scene.add(ghostMesh);
  updateGuideSilhouette(cand, ghostValid);
  updateSpellbar();
}

function syncSelectedPanel() {
  const sec = document.getElementById("pal-selected");
  if (!sec) return;
  const item = archItems.find((it) => it.id === selectedArchId);
  sec.hidden = !item;
  if (!item) return;
  const title = document.getElementById("pal-sel-title");
  if (title) title.textContent = `${KIND_NAMES[item.kind] || "Pieza"} (${item.id})`;
  document.getElementById("sel-w").value = item.w;
  document.getElementById("sel-h").value = item.h;
  document.getElementById("sel-d").value = item.d;
  document.getElementById("sel-y").value = item.y;
  document.getElementById("sel-x").value = Number(item.x).toFixed(2);
  document.getElementById("sel-z").value = Number(item.z).toFixed(2);

  const curStyle = item.style || "concreto";
  document.querySelectorAll("#sel-styles button").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.style === curStyle);
  });

  const moveBtn = document.getElementById("sel-move");
  if (moveBtn) {
    moveBtn.textContent = carryState && carryState.id === item.id ? "Soltar pieza (Clic)" : "Mover libre (M)";
  }
}

function setActiveTool(tool) {
  if (carryState) cancelCarry();
  activeTool = tool;
  conduitFromId = null;
  document.querySelectorAll("[data-pal-tool]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.palTool === tool);
  });
  const stage = document.getElementById("view3d-stage");
  if (stage) stage.classList.toggle("is-place", tool !== "select");
  if (controls) controls.enableZoom = !isArchTool(tool);
  const def = TOOL_DEFAULTS[tool] || TOOL_DEFAULTS.select;
  const hint = document.getElementById("pal-hint");
  if (hint) hint.textContent = def.hint;
  if (tool !== "select") {
    const totalFl = Math.max(1, Math.min(4, Math.round(roomSize.floors || 1)));
    const activeFl = Math.max(
      1,
      Math.min(
        totalFl,
        Math.round(Number((selectedRoomPart && selectedRoomPart.floor) || document.getElementById("el-new-floor")?.value || 1))
      )
    );
    const baseY = Number(((activeFl - 1) * roomSize.h).toFixed(2));
    document.getElementById("pal-w").value = def.w;
    document.getElementById("pal-h").value = tool === "wall" || isStairsKind(tool) ? roomSize.h : def.h;
    document.getElementById("pal-d").value = def.d;
    document.getElementById("pal-y").value = tool === "ceiling" ? Number((activeFl * roomSize.h).toFixed(2)) : baseY;
    if (def.steps) document.getElementById("pal-steps").value = def.steps;
    selectedArchId = null;
    syncSelectedPanel();
    rebuildArchItems();
    updateGhost(0, 0, true);
  } else {
    updateGhost(0, 0, false);
  }
  updateSpellbar();
}

function addTube(group, pts, radius, color, opacity = 1, meta = null, worldOffset = null) {
  if (!pts || pts.length < 2) return null;
  const clean = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].distanceTo(clean[clean.length - 1]) > 0.008) clean.push(pts[i]);
  }
  if (clean.length < 2) return null;
  const curve = new THREE.CurvePath();
  for (let i = 0; i < clean.length - 1; i++) {
    curve.add(new THREE.LineCurve3(clean[i], clean[i + 1]));
  }
  const geo = new THREE.TubeGeometry(curve, Math.max(8, clean.length * 8), radius, 8, false);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.42,
    metalness: 0.1,
    transparent: opacity < 1,
    opacity,
  });
  const mesh = new THREE.Mesh(geo, mat);
  if (meta) {
    mesh.userData = meta;
    clickables.push(mesh);
    const worldPts = worldOffset ? clean.map((p) => p.clone().add(worldOffset)) : clean.map((p) => p.clone());
    wireEntries.push({
      mesh,
      baseOpacity: opacity,
      wireGroup: meta.wireGroup || "tubo",
      pts: worldPts,
    });
  }
  group.add(mesh);
  return mesh;
}

function holeOffset3D(index, shape) {
  if (shape === "cuadrado") {
    const s = 0.085;
    if (index === 0) return new THREE.Vector3(-s, 0, -s);
    if (index === 1) return new THREE.Vector3(s, 0, -s);
    if (index === 2) return new THREE.Vector3(s, 0, s);
    return new THREE.Vector3(-s, 0, s);
  }
  const r = 0.11;
  if (index === 0) return new THREE.Vector3(0, 0, -r);
  if (index === 1) return new THREE.Vector3(r, 0, 0);
  if (index === 2) return new THREE.Vector3(0, 0, r);
  return new THREE.Vector3(-r, 0, 0);
}

function showHud(title, lines, actions = []) {
  const hud = document.getElementById("view3d-hud");
  if (!hud) return;
  hud.hidden = false;
  hud.innerHTML =
    `<strong>${title}</strong>` +
    lines.map((l) => `<div>${l}</div>`).join("") +
    `<div class="hud-actions">` +
    actions.map((a, idx) => `<button type="button" data-hud-act="${idx}">${a.label}</button>`).join("") +
    `<button type="button" class="hud-close" data-hud-close="1">Ocultar</button></div>`;
  hud.querySelectorAll("[data-hud-act]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const act = actions[Number(btn.dataset.hudAct)];
      if (act && act.run) act.run();
    });
  });
  const closeBtn = hud.querySelector("[data-hud-close]");
  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      hud.hidden = true;
    });
  }
}

function clearRouteTrace() {
  activeRouteGroup = null;
  if (pulseGroup && scene) {
    scene.remove(pulseGroup);
    pulseGroup = null;
  }
  pulseItems = [];
  wireEntries.forEach((entry) => {
    entry.mesh.material.transparent = entry.baseOpacity < 1;
    entry.mesh.material.opacity = entry.baseOpacity;
    entry.mesh.material.emissive.setHex(0x000000);
    entry.mesh.material.emissiveIntensity = 0;
  });
}

function showRouteTrace(wireGroup) {
  if (!wireGroup || wireGroup === "tubo") {
    clearRouteTrace();
    return;
  }
  activeRouteGroup = wireGroup;
  if (pulseGroup && scene) scene.remove(pulseGroup);
  pulseGroup = new THREE.Group();
  pulseItems = [];

  const info = ROUTE_INFO[wireGroup] || dynamicRouteInfo[wireGroup] || { title: `Recorrido · ${wireGroup}`, desc: "", color: 0xfacc15 };

  wireEntries.forEach((entry) => {
    const match = entry.wireGroup === wireGroup;
    if (match) {
      entry.mesh.material.transparent = false;
      entry.mesh.material.opacity = 1;
      entry.mesh.material.emissive.setHex(info.color);
      entry.mesh.material.emissiveIntensity = 0.75;

      const curve = new THREE.CurvePath();
      for (let i = 0; i < entry.pts.length - 1; i++) {
        curve.add(new THREE.LineCurve3(entry.pts[i], entry.pts[i + 1]));
      }
      const len = curve.getLength();
      const count = Math.max(1, Math.min(6, Math.ceil(len / 0.9)));
      for (let k = 0; k < count; k++) {
        const bead = new THREE.Mesh(
          new THREE.SphereGeometry(0.022, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xfff59d })
        );
        pulseGroup.add(bead);
        pulseItems.push({ bead, curve, t: k / count, speed: Math.max(0.18, 1.35 / Math.max(0.5, len)) });
      }
    } else {
      entry.mesh.material.transparent = true;
      entry.mesh.material.opacity = entry.wireGroup === "tubo" ? 0.08 : 0.14;
      entry.mesh.material.emissive.setHex(0x000000);
      entry.mesh.material.emissiveIntensity = 0;
    }
  });

  if (scene) scene.add(pulseGroup);

  showHud(
    info.title,
    [info.desc, "<i>Los puntos luminosos muestran el recorrido eléctrico completo en 3D.</i>"],
    [
      {
        label: "Ver todos los cables",
        run: () => {
          clearRouteTrace();
          document.getElementById("view3d-hud").hidden = true;
        },
      },
    ]
  );
}

function focusUnderLamp(lampId) {
  const pos = lampPosMap[lampId] || firstLampPos;
  if (!camera) return;
  if (freeCam) {
    camera.position.set(pos.x - 0.56, pos.y - 0.52, pos.z + 0.52);
    camera.lookAt(pos.x, pos.y - 0.08, pos.z);
    syncAnglesFromCamera();
  } else if (controls) {
    camera.position.set(pos.x - 0.56, pos.y - 0.52, pos.z + 0.52);
    controls.target.set(pos.x, pos.y - 0.08, pos.z);
    controls.update();
  }
}

function focusAboveLamp(lampId) {
  const pos = lampPosMap[lampId] || firstLampPos;
  if (!camera) return;
  if (freeCam) {
    camera.position.set(pos.x - 0.58, pos.y + 0.58, pos.z + 0.58);
    camera.lookAt(pos.x, pos.y - 0.04, pos.z);
    syncAnglesFromCamera();
  } else if (controls) {
    camera.position.set(pos.x - 0.58, pos.y + 0.58, pos.z + 0.58);
    controls.target.set(pos.x, pos.y - 0.04, pos.z);
    controls.update();
  }
}

function focusSwitch(swId) {
  const pos = switchPosMapGlobal[swId];
  if (!pos || !camera) return;
  if (freeCam) {
    camera.position.set(pos.x + 0.08, pos.y + 0.06, pos.z + 0.6);
    camera.lookAt(pos.x + 0.08, pos.y + 0.02, pos.z + 0.04);
    syncAnglesFromCamera();
  } else if (controls) {
    camera.position.set(pos.x + 0.08, pos.y + 0.06, pos.z + 0.6);
    controls.target.set(pos.x + 0.08, pos.y + 0.02, pos.z + 0.04);
    controls.update();
  }
}

function addBrassTerminal(parent, x, y, z, screwDir = "y") {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const brass = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.022, 0.022),
    new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.72, roughness: 0.25 })
  );
  g.add(brass);
  const screw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0085, 0.0085, 0.008, 12),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
  );
  if (screwDir === "y") {
    screw.position.y = 0.013;
  } else if (screwDir === "-z") {
    screw.rotation.x = Math.PI / 2;
    screw.position.z = -0.013;
  } else if (screwDir === "z") {
    screw.rotation.x = Math.PI / 2;
    screw.position.z = 0.013;
  }
  g.add(screw);
  parent.add(g);
  return g;
}

function addCopperSplice(parent, centerPos, rotY = 0, taped = false) {
  const g = new THREE.Group();
  g.position.copy(centerPos);
  g.rotation.y = rotY;
  if (taped) {
    const tape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0125, 0.0125, 0.048, 12),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.08 })
    );
    tape.rotation.z = Math.PI / 2;
    g.add(tape);
  } else {
    const copMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.26 });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.044, 10), copMat);
    core.rotation.z = Math.PI / 2;
    g.add(core);
    for (let k = -2; k <= 2; k++) {
      const twist = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0026, 6, 12), copMat);
      twist.rotation.y = Math.PI / 2;
      twist.rotation.x = 0.35;
      twist.position.x = k * 0.0075;
      g.add(twist);
    }
  }
  parent.add(g);
  return g;
}

function addSmoothTube(group, pts, radius, color, opacity = 1, meta = null, worldOffset = null) {
  if (!pts || pts.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const geo = new THREE.TubeGeometry(curve, Math.max(24, pts.length * 14), radius, 10, false);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.35,
    metalness: 0.06,
    transparent: opacity < 1,
    opacity,
  });
  const mesh = new THREE.Mesh(geo, mat);
  if (meta) {
    mesh.userData = meta;
    clickables.push(mesh);
    const sampled = curve.getPoints(Math.max(12, pts.length * 6));
    const worldPts = worldOffset ? sampled.map((p) => p.clone().add(worldOffset)) : sampled;
    wireEntries.push({
      mesh,
      baseOpacity: opacity,
      wireGroup: meta.wireGroup || "tubo",
      pts: worldPts,
    });
  }
  group.add(mesh);
  return mesh;
}

function rebuildCircuit() {
  if (!scene || !window.Hogar || !window.Hogar.getState3D) return;
  const state = window.Hogar.getState3D();
  const prevRoute = activeRouteGroup;

  if (circuitGroup) scene.remove(circuitGroup);
  if (pulseGroup) {
    scene.remove(pulseGroup);
    pulseGroup = null;
  }
  circuitGroup = new THREE.Group();
  clickables = clickables.filter((m) => m.userData && (m.userData.action === "arch" || m.userData.action === "roomPart"));
  wireEntries = [];
  pulseItems = [];
  hoveredMesh = null;
  lampPosMap = {};

  const W = roomSize.w;
  const D = roomSize.d;
  const H = roomSize.h;
  const numFloors = Math.max(1, Math.min(4, Math.round(roomSize.floors || 1)));

  const wallInNormal = (wall) =>
    wall === "south"
      ? new THREE.Vector3(0, 0, -1)
      : wall === "west"
        ? new THREE.Vector3(1, 0, 0)
        : wall === "east"
          ? new THREE.Vector3(-1, 0, 0)
          : new THREE.Vector3(0, 0, 1);

  const wallOutDir = (wall) => wallInNormal(wall).clone().negate();

  // 1. Electrical Panel (supports ANY floor 1..N and ANY of the 4 walls!)
  const p3 = state.panel3d || { floor: 1, wall: "west", x: -W / 2, z: -D * 0.24, yOffset: 1.55 };
  const panelFloor = Math.max(1, Math.min(numFloors, Math.round(Number(p3.floor) || 1)));
  const panelWall = p3.wall || "west";
  const panelNormal = wallInNormal(panelWall);
  const pClamp = clampSwitchToWall(p3.x != null ? Number(p3.x) : 0, p3.z != null ? Number(p3.z) : -D * 0.24, panelWall);
  const panelPos = new THREE.Vector3(
    pClamp.x + panelNormal.x * 0.048,
    (panelFloor - 1) * H + Math.min(Number(p3.yOffset) || 1.5, H - 0.6),
    pClamp.z + panelNormal.z * 0.048
  );
  const panelGroup = new THREE.Group();
  panelGroup.position.copy(panelPos);
  panelGroup.rotation.y = pClamp.rotY;

  // Box oriented in local Z-forward (facing into the room regardless of which wall!)
  const panelBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.52, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.5 })
  );
  panelBox.userData = { action: "breaker" };
  panelGroup.add(panelBox);
  clickables.push(panelBox);

  const lever = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.14, 0.08),
    new THREE.MeshStandardMaterial({ color: state.breakerClosed ? 0x16a34a : 0xdc2626, roughness: 0.35 })
  );
  lever.position.set(0, state.breakerClosed ? 0.04 : -0.05, 0.08);
  lever.rotation.x = state.breakerClosed ? -0.35 : 0.35;
  lever.userData = { action: "breaker" };
  panelGroup.add(lever);
  clickables.push(lever);

  const panelLabel = makeLabel(
    state.breakerClosed ? `LLAVE P${panelFloor} · CERRADA` : `LLAVE P${panelFloor} · ABIERTA`,
    state.breakerClosed ? "#14532d" : "#7f1d1d",
    "#f6f1e8",
    0.92
  );
  panelLabel.position.set(0, 0.42, 0.16);
  panelGroup.add(panelLabel);
  circuitGroup.add(panelGroup);

  const lamps = state.pieces.filter((p) => p.kind === "lamp");
  const switches = state.pieces.filter((p) => p.kind === "switch");
  const links = state.links || [];
  const hasLink = (a, b) => links.some((p) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a));
  const linkedNeighbors = (id) =>
    links.map((p) => (p[0] === id ? p[1] : p[1] === id ? p[0] : null)).filter(Boolean);

  const lampFloorMap = {};
  const lampCeilYMap = {};
  const lampShapeMap = {};
  const lampHolesMap = {};
  state.flows.forEach((f) => {
    (f.feed || []).concat(f.lamps || []).forEach((id) => {
      lampShapeMap[id] = f.holeShape || "rombo";
      if (f.holes && f.holes[id]) lampHolesMap[id] = f.holes[id];
    });
  });

  // Precompute lamp world positions across ALL floors (floor 1..N)!
  if (lamps.length) {
    const xs = lamps.map((l) => l.x);
    const ys = lamps.map((l) => l.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    lamps.forEach((lamp, i) => {
      let x;
      let z;
      if (lamp.pos3d && !lamp.pos3d.autoXZ && lamp.pos3d.x != null && lamp.pos3d.z != null) {
        x = Math.max(-W / 2 + 0.55, Math.min(W / 2 - 0.55, Number(lamp.pos3d.x)));
        z = Math.max(-D / 2 + 0.55, Math.min(D / 2 - 0.55, Number(lamp.pos3d.z)));
      } else {
        const nx = lamps.length === 1 ? 0.5 : (lamp.x - minX) / spanX;
        const ny = maxY - minY < 10 ? 0.5 : (lamp.y - minY) / spanY;
        x = -W / 2 + 1.35 + nx * Math.max(1, W - 2.7);
        z = -D / 2 + 1.2 + ny * Math.max(1, D - 2.4);
      }
      const floor = Math.max(1, Math.min(numFloors, Math.round(Number(lamp.pos3d && lamp.pos3d.floor) || 1)));
      const yCeilHere = floor * H - 0.062;
      lampFloorMap[lamp.id] = floor;
      lampCeilYMap[lamp.id] = yCeilHere;
      const pos = new THREE.Vector3(x, floor * H - 0.06, z);
      lampPosMap[lamp.id] = pos;
      if (i === 0) firstLampPos.copy(pos);
    });
  }

  // Helper: compute cardinal/horizontal arrival direction from box `fromPos` toward `targetPos`
  const horizDir = (fromPos, targetPos, fallback) => {
    const v = new THREE.Vector3(targetPos.x - fromPos.x, 0, targetPos.z - fromPos.z);
    if (v.lengthSq() < 1e-4) return fallback.clone();
    return v.normalize();
  };
  const perpXZ = (dir) => new THREE.Vector3(-dir.z, 0, dir.x);
  const portPt = (dir, r = 0.14, yOff = -0.002, sideOff = 0) => {
    const p = perpXZ(dir);
    return new THREE.Vector3(dir.x * r + p.x * sideOff, yOff, dir.z * r + p.z * sideOff);
  };

  // Only link switches to lamps they are ACTUALLY connected to in state.links!
  const switchAnchorLamp = {};
  const lampsWithSwitch = new Set();
  switches.forEach((sw) => {
    const linkedLampId = linkedNeighbors(sw.id).find((id) => lampPosMap[id]);
    if (linkedLampId) {
      const anchorLamp = lamps.find((l) => l.id === linkedLampId);
      if (anchorLamp) {
        switchAnchorLamp[sw.id] = anchorLamp;
        lampsWithSwitch.add(anchorLamp.id);
      }
    }
  });

  // Determine which lamps are actually connected to panel (feed) and which are active controlled lamps vs pass-only / unwired!
  const panelLampId = lamps.find((l) => hasLink("panel", l.id))?.id || null;
  const activeLampIds = new Set();
  state.flows.forEach((f) => {
    (f.lamps || []).forEach((id) => activeLampIds.add(id));
  });
  // Also include simple/double switches with explicit lampsA/lampsB or directly linked lamps
  switches.forEach((sw) => {
    if (sw.type === "simple" || sw.type === "doble") {
      const explicit = [...(sw.lampsA || []), ...(sw.lampsB || [])];
      if (explicit.length) explicit.forEach((id) => activeLampIds.add(id));
      else if (switchAnchorLamp[sw.id]) activeLampIds.add(switchAnchorLamp[sw.id].id);
    }
  });
  const hasAnyCircuitWired = Boolean(panelLampId && switches.some((sw) => switchAnchorLamp[sw.id]));
  const hasFlowLamps = activeLampIds.size > 0;
  const isLampActive = (lamp) => hasFlowLamps && activeLampIds.has(lamp.id);
  const activeIndices = lamps.map((l, idx) => (isLampActive(l) ? idx : -1)).filter((idx) => idx >= 0);
  const firstActiveIdx = activeIndices.length ? activeIndices[0] : -1;
  const lastActiveIdx = activeIndices.length ? activeIndices[activeIndices.length - 1] : -1;

  // Precompute panel arrival direction & bridge directions for every lamp so box knockouts & internal wires align 100% with conduits!
  const panelEntryDirMap = {};
  if (panelLampId && lampPosMap[panelLampId]) {
    const first = lampPosMap[panelLampId];
    const swOnFirst = switches.find((s) => switchAnchorLamp[s.id] && switchAnchorLamp[s.id].id === panelLampId);
    const swWallFirst = swOnFirst ? (swOnFirst.pos3d && swOnFirst.pos3d.wall) || "north" : null;
    // If panel and first switch share the same wall (e.g. East wall in 3-floor staircase), approach B1 from the perpendicular back/side face so conduits never collide!
    if (swWallFirst && swWallFirst === panelWall) {
      const sideAxis =
        panelWall === "east" || panelWall === "west"
          ? new THREE.Vector3(0, 0, panelPos.z <= first.z ? -1 : 1)
          : new THREE.Vector3(panelPos.x <= first.x ? -1 : 1, 0, 0);
      panelEntryDirMap[panelLampId] = sideAxis;
    } else {
      panelEntryDirMap[panelLampId] = wallOutDir(panelWall);
    }
  }

  const lampPrevDirMap = {};
  const lampNextDirMap = {};
  for (let i = 0; i < lamps.length - 1; i++) {
    if (!hasLink(lamps[i].id, lamps[i + 1].id)) continue;
    const a = lampPosMap[lamps[i].id];
    const b = lampPosMap[lamps[i + 1].id];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const dOut = Math.abs(dz) >= Math.abs(dx) ? new THREE.Vector3(0, 0, dz >= 0 ? 1 : -1) : new THREE.Vector3(dx >= 0 ? 1 : -1, 0, 0);
    lampNextDirMap[lamps[i].id] = dOut;
    lampPrevDirMap[lamps[i + 1].id] = dOut.clone().negate();
  }

  const lampBoxMeta = {};
  if (lamps.length) {
    const commSwsBox = switches.filter((s) => s.type === "conmutacion" && s.role !== "cruzamiento" && switchAnchorLamp[s.id]);
    const hasCommAny = commSwsBox.length >= 2;
    // Only borneras strictly on the shortest tube path between the two commutators carry internal Viajero L1/L2 pass-throughs!
    const commPathLampIds = new Set();
    if (hasCommAny) {
      const startId = switchAnchorLamp[commSwsBox[0].id].id;
      const endId = switchAnchorLamp[commSwsBox[1].id].id;
      const adj = {};
      lamps.forEach((l) => { adj[l.id] = []; });
      (state.links || []).forEach(([aId, bId]) => {
        if (adj[aId] && adj[bId]) {
          adj[aId].push(bId);
          adj[bId].push(aId);
        }
      });
      const prev = { [startId]: null };
      const q = [startId];
      while (q.length) {
        const cur = q.shift();
        if (cur === endId) break;
        (adj[cur] || []).forEach((nx) => {
          if (!(nx in prev)) {
            prev[nx] = cur;
            q.push(nx);
          }
        });
      }
      if (endId in prev) {
        let node = endId;
        while (node != null) {
          commPathLampIds.add(node);
          node = prev[node];
        }
      }
    }

    lamps.forEach((lamp, i) => {
      const pos = lampPosMap[lamp.id];
      const hasPanelIn = hasLink("panel", lamp.id);
      const hasPrevLamp = i > 0 && hasLink(lamps[i - 1].id, lamp.id);
      const hasLeft = hasPanelIn || hasPrevLamp;
      const hasRight = i < lamps.length - 1 && hasLink(lamp.id, lamps[i + 1].id);
      const swHere = switches.find((s) => switchAnchorLamp[s.id] && switchAnchorLamp[s.id].id === lamp.id) || null;
      const swWallHere = swHere ? (swHere.pos3d && swHere.pos3d.wall) || "north" : null;
      const inDir = hasPanelIn
        ? (panelEntryDirMap[lamp.id] || new THREE.Vector3(-1, 0, 0))
        : (lampPrevDirMap[lamp.id] || new THREE.Vector3(-1, 0, 0));
      const outDir = lampNextDirMap[lamp.id] || inDir.clone().negate();
      const swDir = swWallHere ? wallOutDir(swWallHere) : new THREE.Vector3(0, 0, -1);
      const isPassOnly = hasAnyCircuitWired && !isLampActive(lamp);
      const isUnwired = !hasAnyCircuitWired || (!hasFlowLamps && !hasPanelIn);

      const g = new THREE.Group();
      g.position.copy(pos);

      const shape = lampShapeMap[lamp.id] || "rombo";
      const lampMeta = {
        action: "lamp",
        id: lamp.id,
        title: lamp.title,
        lit: lamp.lit,
        shape,
        holes: lampHolesMap[lamp.id] || null,
      };

      // A. Realistic Black Octagonal Junction Box (hidden when showSplices=true so you inspect splices!)
      if (!showSplices) {
        const boxMat = new THREE.MeshStandardMaterial({
          color: 0x13161d,
          roughness: 0.42,
          metalness: 0.35,
          side: THREE.DoubleSide,
        });
        const octWall = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.095, 8, 1, true), boxMat);
        octWall.userData = lampMeta;
        g.add(octWall);
        clickables.push(octWall);

        const octTop = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.012, 8), boxMat);
        octTop.position.set(0, 0.044, 0);
        octTop.userData = lampMeta;
        g.add(octTop);
        clickables.push(octTop);

        const silverMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, metalness: 0.85, roughness: 0.22 });
        const koPts = [
          [0, 0],
          [-0.072, -0.072],
          [0.072, -0.072],
          [0.072, 0.072],
          [-0.072, 0.072],
        ];
        koPts.forEach(([kx, kz], kIdx) => {
          const koRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0045, 8, 18), silverMat);
          koRing.rotation.x = Math.PI / 2;
          koRing.position.set(kx, 0.051, kz);
          koRing.userData = { ...lampMeta, holeIndex: kIdx % 4 };
          g.add(koRing);
          clickables.push(koRing);
        });

        for (let side = 0; side < 4; side++) {
          const ang = (side * Math.PI) / 2;
          const sRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0038, 8, 16), silverMat);
          sRing.position.set(Math.cos(ang) * 0.153, -0.002, Math.sin(ang) * 0.153);
          sRing.rotation.y = -ang + Math.PI / 2;
          g.add(sRing);
        }
        [-1, 1].forEach((dirX) => {
          const ear = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.006, 0.036), silverMat);
          ear.position.set(dirX * 0.135, -0.046, 0);
          g.add(ear);
        });
      }

      // B. Open White PVC Conduit Mouths are generated in Section 4D along exact real tube directions!

      // C. White Porcelain Lamp Holder (Zócalo blanco) + 2 Brass Screw Terminals (X1 & X2)
      const porcMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.04 });
      const porcBase = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.145, 0.042, 24), porcMat);
      porcBase.position.set(0, -0.21, 0);
      porcBase.userData = lampMeta;
      g.add(porcBase);
      clickables.push(porcBase);

      const porcDome = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), porcMat);
      porcDome.position.set(0, -0.192, 0);
      porcDome.userData = lampMeta;
      g.add(porcDome);
      clickables.push(porcDome);

      const termX1Pos = new THREE.Vector3(0.056, -0.18, 0.024);
      const termX2Pos = new THREE.Vector3(-0.056, -0.18, -0.024);
      addBrassTerminal(g, termX1Pos.x, termX1Pos.y, termX1Pos.z, "y");
      addBrassTerminal(g, termX2Pos.x, termX2Pos.y, termX2Pos.z, "y");

      lampBoxMeta[lamp.id] = {
        pos: pos.clone(),
        g,
        termX1World: pos.clone().add(termX1Pos).add(new THREE.Vector3(0, 0.01, 0)),
        termX2World: pos.clone().add(termX2Pos).add(new THREE.Vector3(0, 0.01, 0)),
        isPassOnly,
        isUnwired,
        idx: i,
        lit: lamp.lit,
      };

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.082, 16, 16),
        new THREE.MeshStandardMaterial({
          color: lamp.lit ? 0xfff3a1 : 0xe2e8f0,
          emissive: lamp.lit ? 0xf59e0b : 0x000000,
          emissiveIntensity: lamp.lit ? 1.8 : 0,
          roughness: 0.18,
          transparent: !lamp.lit,
          opacity: lamp.lit ? 1 : 0.72,
        })
      );
      bulb.position.set(0, -0.295, 0);
      bulb.userData = lampMeta;
      g.add(bulb);
      clickables.push(bulb);

      if (lamp.lit) {
        const ptLight = new THREE.PointLight(0xffe082, 2.2, 6.2, 1.6);
        ptLight.position.set(0, -0.45, 0);
        g.add(ptLight);
      }

      const lblText = isUnwired
        ? `B${i + 1} · SIN CABLEAR`
        : isPassOnly
          ? `B${i + 1} · SOLO PASO`
          : `B${i + 1} · ${lamp.lit ? "PRENDIDA" : "APAGADA"}`;
      const lblBg = isUnwired ? "#475569" : isPassOnly ? "#334155" : lamp.lit ? "#854d0e" : "#1e293b";
      const lblFg = isUnwired ? "#e2e8f0" : isPassOnly ? "#93c5fd" : "#fde68a";
      const lbl = makeLabel(lblText, lblBg, lblFg, 0.64);
      lbl.position.set(0, -0.46, 0);
      g.add(lbl);

      circuitGroup.add(g);
    });
  }

  // 3. Recessed Rectangular Wall Switch Boxes (supports all 4 walls: north, south, east, west!)
  const switchPosMap = {};
  const switchWiringInfo = {};
  switchPosMapGlobal = {};
  const usedSwitchSlots = [];
  switches.forEach((sw, i) => {
    const anchor = switchAnchorLamp[sw.id];
    const wall = (sw.pos3d && sw.pos3d.wall) || "north";
    const t = switches.length === 1 ? 0.5 : i / Math.max(1, switches.length - 1);
    let rawX =
      sw.pos3d && !sw.pos3d.autoX && sw.pos3d.x != null
        ? Number(sw.pos3d.x)
        : anchor && lampPosMap[anchor.id]
          ? lampPosMap[anchor.id].x + 0.028
          : -W / 2 + 1.35 + t * Math.max(1, W - 2.7);
    let rawZ =
      sw.pos3d && !sw.pos3d.autoX && sw.pos3d.z != null
        ? Number(sw.pos3d.z)
        : anchor && lampPosMap[anchor.id]
          ? lampPosMap[anchor.id].z
          : -D / 2 + 1.2 + t * Math.max(1, D - 2.4);

    if (wall === "north" || wall === "south") {
      if (usedSwitchSlots.some((s) => s.wall === wall && Math.abs(s.v - rawX) < 0.35)) rawX += 0.42;
      usedSwitchSlots.push({ wall, v: rawX });
    } else {
      if (usedSwitchSlots.some((s) => s.wall === wall && Math.abs(s.v - rawZ) < 0.35)) rawZ += 0.42;
      usedSwitchSlots.push({ wall, v: rawZ });
    }

    const swFloor = Math.max(
      1,
      Math.min(numFloors, Math.round(Number((sw.pos3d && sw.pos3d.floor) || (anchor && lampFloorMap[anchor.id]) || 1)))
    );
    // Regla: si el interruptor está en una pared divisoria, esta debe llegar al techo para pasar el tubo PVC
    ensurePartitionReachesCeiling(wall, swFloor, false);
    const swYOffset = Number((sw.pos3d && (sw.pos3d.yOffset != null ? sw.pos3d.yOffset : sw.pos3d.y)) || 1.18);
    const wp = clampSwitchToWall(rawX, rawZ, wall);
    const pos = new THREE.Vector3(wp.x, (swFloor - 1) * H + (swYOffset > H ? 1.18 : swYOffset), wp.z);
    const rotY = wp.rotY;
    switchPosMap[sw.id] = pos;
    switchPosMapGlobal[sw.id] = pos;

    const g = new THREE.Group();
    g.position.copy(pos);
    g.rotation.y = rotY;

    const toWorld = (localVec) => localVec.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(pos);

    const swMeta = { action: "switch", id: sw.id, title: sw.title, type: sw.type, on: sw.on, pos: sw.pos };

    const recMat = new THREE.MeshStandardMaterial({ color: 0x13161d, roughness: 0.45, metalness: 0.35 });
    const recBox = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.055), recMat);
    recBox.position.set(0, 0, -0.015);
    recBox.userData = swMeta;
    g.add(recBox);
    clickables.push(recBox);

    const silverMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, metalness: 0.85, roughness: 0.22 });
    [-0.055, 0, 0.055].forEach((ky) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0028, 8, 16), silverMat);
      ring.position.set(0.025, ky, 0.014);
      g.add(ring);
    });
    [-0.095, 0.095].forEach((ey) => {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.024, 0.006), silverMat);
      ear.position.set(0, ey, 0.015);
      g.add(ear);
    });

    const nozzleLocal = new THREE.Vector3(-0.028, 0.096, 0.006);
    const topEntry = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.032, 14),
      new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.35 })
    );
    topEntry.position.copy(nozzleLocal);
    g.add(topEntry);

    const plateGroup = new THREE.Group();
    if (showSplices) {
      plateGroup.position.set(0.17, 0, 0.042);
      plateGroup.rotation.y = -Math.PI * 0.88;
    } else {
      plateGroup.position.set(0, 0, 0.028);
    }

    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.165, 0.25, 0.022),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28 })
    );
    plate.userData = swMeta;
    plateGroup.add(plate);
    clickables.push(plate);

    const active = sw.type === "simple" || sw.type === "doble" ? sw.on : sw.pos === 1;
    // Doble: dos teclas (rockers) independientes; cada una enciende su propio par de cables
    const rockerDefs =
      sw.type === "doble"
        ? [
            { key: 1, x: -0.036, on: !!sw.on },
            { key: 2, x: 0.036, on: !!sw.onB },
          ]
        : [{ key: 1, x: 0, on: active }];
    rockerDefs.forEach((rd) => {
      const rocker = new THREE.Mesh(
        new THREE.BoxGeometry(sw.type === "doble" ? 0.056 : 0.068, 0.115, 0.025),
        new THREE.MeshStandardMaterial({ color: rd.on ? 0x1d4ed8 : 0x64748b, roughness: 0.3 })
      );
      rocker.position.set(rd.x, 0, 0.018);
      rocker.rotation.x = rd.on ? -0.22 : 0.22;
      rocker.userData = { ...swMeta, key: rd.key };
      plateGroup.add(rocker);
      clickables.push(rocker);
    });

    const commOnlySws = switches.filter((s) => s.type === "conmutacion");
    const commIdx = commOnlySws.indexOf(sw);
    const isCruz =
      sw.role === "cruzamiento" ||
      (sw.type === "conmutacion" && commOnlySws.length >= 3 && commIdx > 0 && commIdx < commOnlySws.length - 1);
    const is3Term = !isCruz && sw.type === "conmutacion";
    const termDefs = isCruz
      ? [
          { label: "1", x: -0.042 },
          { label: "2", x: -0.014 },
          { label: "3", x: 0.014 },
          { label: "4", x: 0.042 },
        ]
      : sw.type === "doble"
        ? [
            { label: "L1", x: -0.052 },
            { label: "C1", x: -0.024 },
            { label: "L2", x: 0.024 },
            { label: "C2", x: 0.052 },
          ]
      : is3Term
        ? [
            { label: "1", x: -0.032 },
            { label: "C", x: 0 },
            { label: "2", x: 0.032 },
          ]
        : [
            { label: "L", x: -0.022 },
            { label: "R", x: 0.022 },
          ];

    if (sw.type === "doble") {
      // Dos módulos independientes lado a lado (Tecla 1: L1/C1, Tecla 2: L2/C2)
      [-0.038, 0.038].forEach((mx) => {
        const subMod = new THREE.Mesh(
          new THREE.BoxGeometry(0.058, 0.048, 0.026),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
        );
        subMod.position.set(mx, 0, -0.022);
        plateGroup.add(subMod);
      });
    } else {
      const modW = isCruz ? 0.125 : is3Term ? 0.105 : 0.075;
      const modBox = new THREE.Mesh(
        new THREE.BoxGeometry(modW, 0.045, 0.026),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
      );
      modBox.position.set(0, 0, -0.022);
      plateGroup.add(modBox);
    }

    const terminalsWorld = termDefs.map((td) => {
      addBrassTerminal(plateGroup, td.x, 0, -0.036, "-z");
      const localPt = new THREE.Vector3(td.x, 0, -0.038);
      localPt.applyAxisAngle(new THREE.Vector3(0, 1, 0), plateGroup.rotation.y);
      localPt.add(plateGroup.position);
      return {
        label: td.label,
        localPos: localPt.clone(),
        worldPos: toWorld(localPt),
      };
    });
    g.add(plateGroup);

    switchWiringInfo[sw.id] = {
      pos: pos.clone(),
      wall,
      rotY,
      normal: wp.normal ? wp.normal.clone() : null,
      toWorld,
      nozzleLocal: nozzleLocal.clone(),
      nozzleWorld: toWorld(nozzleLocal),
      terminals: terminalsWorld,
      isCruz,
    };

    const stateTxt =
      sw.type === "doble"
        ? `T1 ${sw.on ? "ON" : "OFF"} · T2 ${sw.onB ? "ON" : "OFF"}`
        : sw.type === "simple"
          ? (sw.on ? "ON" : "OFF")
          : `POS ${sw.pos}`;
    const lbl = makeLabel(`${sw.title} (${stateTxt})`, "#1e293b", "#f6f1e8", 0.72);
    lbl.position.set(0, -0.25, 0.06);
    g.add(lbl);

    circuitGroup.add(g);
  });

  // 4. Conduits & Continuous Cables — 100% driven by ACTUAL state.links!
  function buildCeilingToWallPath(fromPos, info, yCeil, dx = 0, dz = 0) {
    const R = 0.16;
    const wall = info.wall || "north";
    // Compute wall-local right & outward-normal vectors (works for all 4 perimeter walls AND rotated interior partition walls!)
    const normal = info.normal
      ? info.normal.clone().normalize()
      : wall === "south"
        ? new THREE.Vector3(0, 0, -1)
        : wall === "west"
          ? new THREE.Vector3(1, 0, 0)
          : wall === "east"
            ? new THREE.Vector3(-1, 0, 0)
            : new THREE.Vector3(0, 0, 1);
    const tangent = new THREE.Vector3(normal.z, 0, -normal.x); // right along wall facing inward

    const dropBase = info.nozzleWorld.clone().addScaledVector(tangent, dx).addScaledVector(normal, dz);
    const startStub = fromPos.clone().addScaledVector(normal, -0.14).addScaledVector(tangent, dx);
    startStub.y = yCeil;

    const elbowStart = dropBase.clone().addScaledVector(normal, R);
    elbowStart.y = yCeil;

    const pts = [startStub];
    const midCeil = startStub.clone().lerp(elbowStart, 0.5);
    midCeil.y = yCeil;
    pts.push(midCeil);

    const cy = yCeil - R;
    [0, Math.PI / 6, Math.PI / 3, Math.PI / 2].forEach((ang) => {
      const p = dropBase.clone().addScaledVector(normal, R * (1 - Math.sin(ang)));
      p.y = cy + R * Math.cos(ang);
      pts.push(p);
    });

    const yAfterElbow = yCeil - R;
    const yTop = info.nozzleWorld.y;
    const p1 = dropBase.clone();
    p1.y = yAfterElbow - 0.16;
    const p2 = dropBase.clone();
    p2.y = (yAfterElbow + yTop) * 0.5;
    const p3 = dropBase.clone();
    p3.y = yTop + 0.12;
    const p4 = info.nozzleWorld.clone().addScaledVector(tangent, dx * 0.65).addScaledVector(normal, dz);
    p4.y = yTop + 0.02;
    pts.push(p1, p2, p3, p4);
    return pts;
  }

  // Registry of EVERY exact 3D wire endpoint entering each octagonal box (from 4A, 4B, 4C)
  // Used in Section 4D to guarantee 100% physical continuity & isolated splices per independent circuit!
  dynamicRouteInfo = {};
  const boxPorts = {};
  const getBoxPort = (lid) => {
    if (!boxPorts[lid]) boxPorts[lid] = { neutro: [], linea: [], viajero1: [], viajero2: [], dirs: [] };
    return boxPorts[lid];
  };
  const recordBoxDir = (lid, dirVec) => {
    if (!lid || !dirVec) return;
    const bp = getBoxPort(lid);
    const n = new THREE.Vector3(dirVec.x, 0, dirVec.z);
    if (n.lengthSq() < 1e-6) return;
    n.normalize();
    if (!bp.dirs.some((u) => u.dot(n) > 0.92)) bp.dirs.push(n);
  };
  const recordBoxPort = (lid, wireGroup, worldPt, dirVec) => {
    if (!lid || !worldPt || !wireGroup) return;
    const bp = getBoxPort(lid);
    if (!bp[wireGroup]) bp[wireGroup] = [];
    bp[wireGroup].push(worldPt.clone());
    if (dirVec) recordBoxDir(lid, dirVec);
  };

  // 4A. Main Panel Feed Conduit — works from ANY floor and ANY of the 4 walls!
  if (panelLampId && lampPosMap[panelLampId]) {
    const first = lampPosMap[panelLampId];
    const targetCeilY = lampCeilYMap[panelLampId] != null ? lampCeilYMap[panelLampId] : H - 0.062;
    const pR = 0.14;
    const entryDir = panelEntryDirMap[panelLampId] || wallOutDir(panelWall);
    const entryStub = new THREE.Vector3(first.x + entryDir.x * 0.14, targetCeilY, first.z + entryDir.z * 0.14);
    const preEntry = new THREE.Vector3(first.x + entryDir.x * 0.36, targetCeilY, first.z + entryDir.z * 0.36);

    const pTopY = panelPos.y + 0.26;
    const pRiseY = targetCeilY - pR;
    const elbowTop = new THREE.Vector3(
      panelPos.x + panelNormal.x * pR,
      targetCeilY,
      panelPos.z + panelNormal.z * pR
    );
    const feedPts = [
      new THREE.Vector3(panelPos.x, pTopY, panelPos.z),
      new THREE.Vector3(panelPos.x, (pTopY + pRiseY) * 0.5, panelPos.z),
      new THREE.Vector3(panelPos.x, pRiseY, panelPos.z),
      new THREE.Vector3(panelPos.x + panelNormal.x * pR * 0.29, targetCeilY - pR * 0.29, panelPos.z + panelNormal.z * pR * 0.29),
      elbowTop,
      new THREE.Vector3(
        Math.abs(entryDir.z) > 0.5 ? first.x : (elbowTop.x + preEntry.x) * 0.5,
        targetCeilY,
        Math.abs(entryDir.z) > 0.5 ? elbowTop.z : preEntry.z
      ),
      preEntry,
      entryStub,
    ];
    addSmoothTube(circuitGroup, feedPts, 0.028, 0xe2e8f0, 0.52, {
      action: "wire",
      wireGroup: "tubo",
      name: `Tubo PVC blanco · Alimentación principal (Piso ${panelFloor})`,
      live: state.breakerClosed,
      detail: `De la Llave térmica (Piso ${panelFloor}, pared ${panelWall}) hacia ${lamps.find((l) => l.id === panelLampId)?.title || "B1"} (Línea + Neutro).`,
    });
    recordBoxDir(panelLampId, entryDir);
    if (hasFlowLamps || hasAnyCircuitWired) {
      const feedLineaPts = feedPts.map((p) => p.clone().add(new THREE.Vector3(0, 0.004, 0.008)));
      addSmoothTube(
        circuitGroup,
        feedLineaPts,
        0.0072,
        COLORS.linea,
        1,
        { action: "wire", wireGroup: "linea", name: "Línea / Fase (220 V)", live: state.breakerClosed, detail: "Triple clic para ver el recorrido completo de la Línea hasta el borne C." }
      );
      recordBoxPort(panelLampId, "linea", feedLineaPts[feedLineaPts.length - 1], entryDir);

      const feedNeutroPts = feedPts.map((p) => p.clone().add(new THREE.Vector3(0, -0.004, -0.006)));
      addSmoothTube(
        circuitGroup,
        feedNeutroPts,
        0.0072,
        COLORS.neutro,
        1,
        { action: "wire", wireGroup: "neutro", name: "Neutro", live: false, detail: "Triple clic para ver el recorrido completo del Neutro." }
      );
      recordBoxPort(panelLampId, "neutro", feedNeutroPts[feedNeutroPts.length - 1], entryDir);
    }
  }

  // 4B. Ceiling & Multi-Floor Bridges between Lamps (draws EVERY lamp-to-lamp link in state.links, including branches like B4↔B8!)
  const hasComm = switches.filter((s) => s.type === "conmutacion" && switchAnchorLamp[s.id]).length >= 2;
  const lampIdxById = {};
  lamps.forEach((l, idx) => {
    lampIdxById[l.id] = idx;
  });
  const seenLampPairs = new Set();
  const lampLinkPairs = [];
  (state.links || []).forEach(([idA, idB]) => {
    if (lampIdxById[idA] == null || lampIdxById[idB] == null) return;
    const key = idA < idB ? `${idA}|${idB}` : `${idB}|${idA}`;
    if (seenLampPairs.has(key)) return;
    seenLampPairs.add(key);
    const iA = lampIdxById[idA];
    const iB = lampIdxById[idB];
    lampLinkPairs.push(iA <= iB ? [iA, iB] : [iB, iA]);
  });

  // Cable routing PER CIRCUIT: each cable follows only the minimal tube path between its own origin and its own lamps.
  const lampAdj = {};
  lamps.forEach((l) => {
    lampAdj[l.id] = [];
  });
  lampLinkPairs.forEach(([ia, ib]) => {
    lampAdj[lamps[ia].id].push(lamps[ib].id);
    lampAdj[lamps[ib].id].push(lamps[ia].id);
  });
  const edgeKeyOf = (idA, idB) => {
    const ia = lampIdxById[idA];
    const ib = lampIdxById[idB];
    return ia < ib ? `${ia}|${ib}` : `${ib}|${ia}`;
  };
  const pathEdgeKeys = (fromId, toId) => {
    const keys = new Set();
    if (!fromId || !toId || fromId === toId || lampAdj[fromId] === undefined || lampAdj[toId] === undefined) return keys;
    const prev = { [fromId]: null };
    const queue = [fromId];
    while (queue.length) {
      const cur = queue.shift();
      if (cur === toId) break;
      lampAdj[cur].forEach((nx) => {
        if (!(nx in prev)) {
          prev[nx] = cur;
          queue.push(nx);
        }
      });
    }
    if (!(toId in prev)) return keys;
    let node = toId;
    while (prev[node] != null) {
      keys.add(edgeKeyOf(prev[node], node));
      node = prev[node];
    }
    return keys;
  };
  const bfsDist = (fromId, toId) => {
    if (!fromId || !toId) return 9999;
    if (fromId === toId) return 0;
    if (lampAdj[fromId] === undefined || lampAdj[toId] === undefined) return 9999;
    const dist = { [fromId]: 0 };
    const queue = [fromId];
    while (queue.length) {
      const cur = queue.shift();
      if (cur === toId) return dist[cur];
      lampAdj[cur].forEach((nx) => {
        if (!(nx in dist)) {
          dist[nx] = dist[cur] + 1;
          queue.push(nx);
        }
      });
    }
    return 9999;
  };
  const cableSets = { neutro: new Set(), linea: new Set(), trav: new Set() };
  // Neutro: árbol desde la llave térmica hacia todas las borneras alcanzables
  if (panelLampId && lampAdj[panelLampId]) {
    const seen = new Set([panelLampId]);
    const queue = [panelLampId];
    while (queue.length) {
      const cur = queue.shift();
      lampAdj[cur].forEach((nx) => {
        if (!seen.has(nx)) {
          seen.add(nx);
          queue.push(nx);
          cableSets.neutro.add(edgeKeyOf(cur, nx));
        }
      });
    }
  }
  // Conmutadores: el más cercano a la llave térmica recibe la Fase (Línea) en C; el otro entrega el Retorno en C!
  const commSws = switches.filter((s) => s.type === "conmutacion" && s.role !== "cruzamiento" && switchAnchorLamp[s.id]);
  let feedCommSw = commSws[0] || null;
  let retCommSw = commSws[1] || null;
  if (commSws.length >= 2 && panelLampId) {
    const d0 = bfsDist(panelLampId, switchAnchorLamp[commSws[0].id].id);
    const d1 = bfsDist(panelLampId, switchAnchorLamp[commSws[1].id].id);
    if (d1 < d0) {
      feedCommSw = commSws[1];
      retCommSw = commSws[0];
    }
  }
  // Línea: desde la bornera de la llave térmica hasta la bornera de cada interruptor que recibe fase directa
  if (panelLampId) {
    switches.forEach((sw) => {
      const anchor = switchAnchorLamp[sw.id];
      if (!anchor) return;
      const needsLinea = sw.type === "simple" || sw.type === "doble" || (feedCommSw && sw.id === feedCommSw.id);
      if (needsLinea) {
        pathEdgeKeys(panelLampId, anchor.id).forEach((k) => cableSets.linea.add(k));
      }
    });
  }
  // Viajeros: solo entre los dos conmutadores (no toca otros circuitos)
  if (commSws.length >= 2) {
    pathEdgeKeys(switchAnchorLamp[commSws[0].id].id, switchAnchorLamp[commSws[1].id].id).forEach((k) => cableSets.trav.add(k));
  }

  // Retornos COMPLETAMENTE AISLADOS por circuito/tecla (JAMÁS se empalman retornos de interruptores distintos!)
  const retCircuits = [];
  const retCircuitByKey = {};
  const addRetCircuit = (key, wireGroup, color, label, desc, originLampId, targetIds, live, slotIdx) => {
    const lampIds = new Set(targetIds || []);
    const edges = new Set();
    if (originLampId) {
      lampIds.forEach((cid) => pathEdgeKeys(originLampId, cid).forEach((ek) => edges.add(ek)));
    }
    const rc = {
      key,
      wireGroup,
      color,
      label,
      desc,
      originLampId,
      lampIds,
      edges,
      live: Boolean(live),
      sideOffset: -0.006 - slotIdx * 0.007,
      yOffset: 0.004 + (slotIdx % 2) * 0.004,
      spliceOffset: new THREE.Vector3(0.032 + (slotIdx % 2) * 0.014, -0.034 - slotIdx * 0.012, 0.024 - (slotIdx % 3) * 0.016),
    };
    retCircuits.push(rc);
    retCircuitByKey[key] = rc;
    dynamicRouteInfo[wireGroup] = { title: `Recorrido eléctrico · ${label}`, desc, color };
    return rc;
  };
  let retSlot = 0;
  if (retCommSw && switchAnchorLamp[retCommSw.id]) {
    const commTargets = retCommSw.commuteLamps && retCommSw.commuteLamps.length
      ? retCommSw.commuteLamps
      : (feedCommSw && feedCommSw.commuteLamps) || [];
    const anyCommLit = lamps.some((l) => commTargets.includes(l.id) && l.lit);
    addRetCircuit(
      `comm:${retCommSw.id}`,
      "retorno",
      COLORS.retorno,
      `Retorno Conmutado (${retCommSw.title})`,
      `Sale del borne C de ${retCommSw.title} y alimenta solo el borne X1 de sus luminarias conmutadas, sin mezclarse con otros interruptores.`,
      switchAnchorLamp[retCommSw.id].id,
      commTargets,
      state.breakerClosed && anyCommLit,
      retSlot++
    );
  }
  const extraRetColors = [0xeab308, 0xa855f7, 0xec4899, 0x06b6d4];
  let extraColorIdx = 0;
  switches.forEach((sw) => {
    const anchor = switchAnchorLamp[sw.id];
    if (!anchor) return;
    if (sw.type === "doble") {
      const col1 = extraRetColors[extraColorIdx++ % extraRetColors.length];
      addRetCircuit(
        `doble:${sw.id}:1`,
        `ret_${sw.id}_1`,
        col1,
        `Retorno Tecla 1 (${sw.title})`,
        `Sale del borne C1 de ${sw.title} y alimenta únicamente las luminarias asignadas a la Tecla 1.`,
        anchor.id,
        sw.lampsA || [],
        state.breakerClosed && !!sw.on,
        retSlot++
      );
      const col2 = extraRetColors[extraColorIdx++ % extraRetColors.length];
      addRetCircuit(
        `doble:${sw.id}:2`,
        `ret_${sw.id}_2`,
        col2,
        `Retorno Tecla 2 (${sw.title})`,
        `Sale del borne C2 de ${sw.title} y alimenta únicamente las luminarias asignadas a la Tecla 2.`,
        anchor.id,
        sw.lampsB || [],
        state.breakerClosed && !!sw.onB,
        retSlot++
      );
    } else if (sw.type === "simple") {
      addRetCircuit(
        `simple:${sw.id}`,
        `ret_${sw.id}`,
        0x9333ea,
        `Retorno (${sw.title})`,
        `Sale del borne R de ${sw.title} (cable morado) y alimenta únicamente sus luminarias asignadas.`,
        anchor.id,
        sw.lampsA || [],
        state.breakerClosed && !!sw.on,
        retSlot++
      );
    }
  });

  lampLinkPairs.forEach(([idxA, idxB]) => {
    const lampA = lamps[idxA];
    const lampB = lamps[idxB];
    const a = lampPosMap[lampA.id];
    const b = lampPosMap[lampB.id];
    if (!a || !b) return;
    const yA = lampCeilYMap[lampA.id] != null ? lampCeilYMap[lampA.id] : H - 0.062;
    const yB = lampCeilYMap[lampB.id] != null ? lampCeilYMap[lampB.id] : H - 0.062;
    const dxAB = b.x - a.x;
    const dzAB = b.z - a.z;
    const dOut = Math.abs(dzAB) >= Math.abs(dxAB) ? new THREE.Vector3(0, 0, dzAB >= 0 ? 1 : -1) : new THREE.Vector3(dxAB >= 0 ? 1 : -1, 0, 0);
    const dIn = dOut.clone().negate();
    const startPt = new THREE.Vector3(a.x + dOut.x * 0.14, yA, a.z + dOut.z * 0.14);
    const endPt = new THREE.Vector3(b.x + dIn.x * 0.14, yB, b.z + dIn.z * 0.14);

    let pts;
    const multiFloor = Math.abs(yA - yB) > 0.25;
    if (!multiFloor) {
      if (Math.abs(dOut.z) > 0.5) {
        const midZ = (startPt.z + endPt.z) * 0.5;
        pts = [
          startPt,
          new THREE.Vector3(startPt.x, yA, midZ),
          new THREE.Vector3(endPt.x, yB, midZ),
          endPt,
        ];
      } else {
        const midX = (startPt.x + endPt.x) * 0.5;
        pts = [
          startPt,
          new THREE.Vector3(midX, yA, startPt.z),
          new THREE.Vector3(midX, yB, endPt.z),
          endPt,
        ];
      }
    } else {
      // Multi-floor riser/drop: routes along upper ceiling -> 90° elbow down nearest side wall -> 90° elbow onto lower ceiling!
      const wallX = (a.x + b.x) * 0.5 >= 0 ? W / 2 - 0.08 : -W / 2 + 0.08;
      const inSign = wallX > 0 ? -1 : 1;
      const dropZ = (a.z + b.z) * 0.5;
      const R = 0.14;
      const ySign = yB < yA ? -1 : 1;
      pts = [
        startPt,
        new THREE.Vector3(startPt.x, yA, dropZ),
        new THREE.Vector3(wallX + inSign * R, yA, dropZ),
        new THREE.Vector3(wallX + inSign * R * 0.29, yA + ySign * R * 0.29, dropZ),
        new THREE.Vector3(wallX, yA + ySign * R, dropZ),
        new THREE.Vector3(wallX, (yA + yB) * 0.5, dropZ),
        new THREE.Vector3(wallX, yB - ySign * R, dropZ),
        new THREE.Vector3(wallX + inSign * R * 0.29, yB - ySign * R * 0.29, dropZ),
        new THREE.Vector3(wallX + inSign * R, yB, dropZ),
        new THREE.Vector3(endPt.x, yB, dropZ),
        endPt,
      ];
    }

    const perpBridge = perpXZ(dOut);
    const offsetPts = (side, yOff) =>
      pts.map((p) => p.clone().add(new THREE.Vector3(perpBridge.x * side, yOff, perpBridge.z * side)));

    const edgeKey = idxA < idxB ? `${idxA}|${idxB}` : `${idxB}|${idxA}`;
    const bridgeRets = hasFlowLamps ? retCircuits.filter((rc) => rc.edges.has(edgeKey)) : [];
    const bridgeHasNeutro = hasFlowLamps && cableSets.neutro.has(edgeKey);
    const bridgeHasLinea = hasFlowLamps && cableSets.linea.has(edgeKey);
    const bridgeHasTrav = hasFlowLamps && hasComm && cableSets.trav.has(edgeKey);
    const cableNames = [];
    if (bridgeHasLinea) cableNames.push("Línea");
    if (bridgeHasNeutro) cableNames.push("Neutro");
    bridgeRets.forEach((rc) => cableNames.push(rc.label));
    if (bridgeHasTrav) cableNames.push("Viajero L1", "Viajero L2");

    recordBoxDir(lampA.id, dOut);
    recordBoxDir(lampB.id, dIn);

    addSmoothTube(circuitGroup, pts, 0.028, 0xe2e8f0, 0.52, {
      action: "wire",
      wireGroup: "tubo",
      name: `Tubo PVC entre B${idxA + 1} y B${idxB + 1}${multiFloor ? " (entre pisos)" : ""} (${cableNames.length} cables)`,
      live: lampA.lit || lampB.lit,
      detail: cableNames.length
        ? `Lleva ${cableNames.length} cables${multiFloor ? " bajando por pared entre niveles" : " por la losa"}: ${cableNames.join(", ")}.`
        : "Tubo PVC vacío listo para cablear (configura el interruptor en la paleta).",
    });
    const bridgeFn = multiFloor ? addSmoothTube : addTube;
    if (bridgeHasLinea) {
      const lPts = offsetPts(0.0, 0.008);
      bridgeFn(
        circuitGroup,
        lPts,
        0.0068,
        COLORS.linea,
        1,
        { action: "wire", wireGroup: "linea", name: `Paso de Línea (B${idxA + 1} ↔ B${idxB + 1})`, live: state.breakerClosed, detail: "Triple clic para ver el recorrido completo de la Línea / Fase." }
      );
      recordBoxPort(lampA.id, "linea", lPts[0], dOut);
      recordBoxPort(lampB.id, "linea", lPts[lPts.length - 1], dIn);
    }
    bridgeRets.forEach((rc) => {
      const rPts = offsetPts(rc.sideOffset, rc.yOffset);
      bridgeFn(
        circuitGroup,
        rPts,
        0.0068,
        rc.color,
        1,
        { action: "wire", wireGroup: rc.wireGroup, name: `${rc.label} (B${idxA + 1} ↔ B${idxB + 1})`, live: rc.live, detail: rc.desc }
      );
      recordBoxPort(lampA.id, rc.wireGroup, rPts[0], dOut);
      recordBoxPort(lampB.id, rc.wireGroup, rPts[rPts.length - 1], dIn);
    });
    if (bridgeHasNeutro) {
      const nPts = offsetPts(0.006, -0.004);
      bridgeFn(
        circuitGroup,
        nPts,
        0.0068,
        COLORS.neutro,
        1,
        { action: "wire", wireGroup: "neutro", name: `Puente de Neutro (B${idxA + 1} ↔ B${idxB + 1})`, live: false, detail: "Triple clic para ver el recorrido completo del Neutro." }
      );
      recordBoxPort(lampA.id, "neutro", nPts[0], dOut);
      recordBoxPort(lampB.id, "neutro", nPts[nPts.length - 1], dIn);
    }
    if (bridgeHasTrav) {
      const v1Pts = offsetPts(0.015, 0);
      bridgeFn(
        circuitGroup,
        v1Pts,
        0.0064,
        COLORS.viajero1,
        1,
        { action: "wire", wireGroup: "viajero1", name: "Viajero L1 · puente techo (Borne 1 ↔ 1)", live: state.breakerClosed, detail: "Triple clic para seguir el Viajero L1 (verde) de bornera 1 a bornera 1." }
      );
      recordBoxPort(lampA.id, "viajero1", v1Pts[0], dOut);
      recordBoxPort(lampB.id, "viajero1", v1Pts[v1Pts.length - 1], dIn);

      const v2Pts = offsetPts(-0.015, 0);
      bridgeFn(
        circuitGroup,
        v2Pts,
        0.0064,
        COLORS.viajero2,
        1,
        { action: "wire", wireGroup: "viajero2", name: "Viajero L2 · puente techo (Borne 2 ↔ 2)", live: state.breakerClosed, detail: "Triple clic para seguir el Viajero L2 (turquesa) de bornera 2 a bornera 2." }
      );
      recordBoxPort(lampA.id, "viajero2", v2Pts[0], dOut);
      recordBoxPort(lampB.id, "viajero2", v2Pts[v2Pts.length - 1], dIn);
    }
  });

  // 4C. Switch Wall Drops (ONLY drawn for switches actually linked to a lamp in state.links!)
  switches.forEach((sw, idx) => {
    const info = switchWiringInfo[sw.id];
    const anchorLamp = switchAnchorLamp[sw.id];
    if (!info || !anchorLamp || !lampPosMap[anchorLamp.id]) return;

    const from = lampPosMap[anchorLamp.id];
    const dropCeilY = lampCeilYMap[anchorLamp.id] != null ? lampCeilYMap[anchorLamp.id] : H - 0.062;
    const conduitPts = buildCeilingToWallPath(from, info, dropCeilY, 0, 0);

    // Determine exact cables dropping to this switch — 1 cable per brass screw terminal!
    let wireSpecs = [];
    if (hasFlowLamps) {
      if (sw.type === "conmutacion") {
        if (info.isCruz) {
          wireSpecs = [
            { termIdx: 0, dx: -0.013, dz: 0.005, color: COLORS.viajero1, meta: { action: "wire", wireGroup: "viajero1", name: `Viajero L1 entrada → Borne 1 · ${sw.title}`, live: state.breakerClosed, detail: "Entra al borne 1 del cruzamiento." } },
            { termIdx: 1, dx: -0.004, dz: 0.007, color: COLORS.viajero2, meta: { action: "wire", wireGroup: "viajero2", name: `Viajero L2 entrada → Borne 2 · ${sw.title}`, live: state.breakerClosed, detail: "Entra al borne 2 del cruzamiento." } },
            { termIdx: 2, dx: 0.004, dz: 0.007, color: COLORS.viajero1, meta: { action: "wire", wireGroup: "viajero1", name: `Viajero L1 salida → Borne 3 · ${sw.title}`, live: state.breakerClosed, detail: "Sale del borne 3 hacia el siguiente conmutador." } },
            { termIdx: 3, dx: 0.013, dz: 0.005, color: COLORS.viajero2, meta: { action: "wire", wireGroup: "viajero2", name: `Viajero L2 salida → Borne 4 · ${sw.title}`, live: state.breakerClosed, detail: "Sale del borne 4 hacia el siguiente conmutador." } },
          ];
        } else if (feedCommSw && sw.id === feedCommSw.id) {
          wireSpecs = [
            { termIdx: 0, dx: -0.012, dz: 0.005, color: COLORS.viajero1, meta: { action: "wire", wireGroup: "viajero1", name: `Viajero L1 → Borne 1 · ${sw.title}`, live: state.breakerClosed, detail: "Baja por el tubo y se atornilla en la bornera 1 (izquierda). Triple clic para ver recorrido." } },
            { termIdx: 1, dx: 0.0, dz: 0.008, color: COLORS.linea, meta: { action: "wire", wireGroup: "linea", name: `Línea / Fase → Borne C (Común) · ${sw.title}`, live: state.breakerClosed, detail: "Baja desde la llave térmica al borne central C del conmutador de entrada. Triple clic para ver recorrido." } },
            { termIdx: 2, dx: 0.012, dz: 0.005, color: COLORS.viajero2, meta: { action: "wire", wireGroup: "viajero2", name: `Viajero L2 → Borne 2 · ${sw.title}`, live: state.breakerClosed, detail: "Baja por el tubo y se atornilla en la bornera 2 (derecha). Triple clic para ver recorrido." } },
          ];
        } else {
          const rcComm = retCircuitByKey[`comm:${sw.id}`];
          wireSpecs = [
            { termIdx: 0, dx: -0.012, dz: 0.005, color: COLORS.viajero1, meta: { action: "wire", wireGroup: "viajero1", name: `Viajero L1 → Borne 1 · ${sw.title}`, live: state.breakerClosed, detail: "Baja por el tubo y se atornilla en la bornera 1 (izquierda). Triple clic para ver recorrido." } },
            { termIdx: 1, dx: 0.0, dz: 0.008, color: rcComm ? rcComm.color : COLORS.retorno, meta: { action: "wire", wireGroup: rcComm ? rcComm.wireGroup : "retorno", name: `Retorno Conmutado → Borne C · ${sw.title}`, live: rcComm ? rcComm.live : false, detail: "Sale de la bornera central C y sube únicamente hacia las luminarias conmutadas. Triple clic para ver recorrido." } },
            { termIdx: 2, dx: 0.012, dz: 0.005, color: COLORS.viajero2, meta: { action: "wire", wireGroup: "viajero2", name: `Viajero L2 → Borne 2 · ${sw.title}`, live: state.breakerClosed, detail: "Baja por el tubo y se atornilla en la bornera 2 (derecha). Triple clic para ver recorrido." } },
          ];
        }
      } else if (sw.type === "doble") {
        // Doble: 4 cables (2 por tecla) con retornos independientes aislados por tecla!
        const rc1 = retCircuitByKey[`doble:${sw.id}:1`];
        const rc2 = retCircuitByKey[`doble:${sw.id}:2`];
        wireSpecs = [
          { termIdx: 0, dx: -0.02, dz: 0.006, color: COLORS.linea, meta: { action: "wire", wireGroup: "linea", name: `Línea → Borne L1 · ${sw.title}`, live: state.breakerClosed, detail: "Fase directa desde la llave térmica hacia la bornera L1 (tecla 1)." } },
          { termIdx: 1, dx: -0.007, dz: 0.008, color: rc1 ? rc1.color : 0xeab308, meta: { action: "wire", wireGroup: rc1 ? rc1.wireGroup : `ret_${sw.id}_1`, name: `Retorno Tecla 1 → Borne C1 · ${sw.title}`, live: state.breakerClosed && !!sw.on, detail: "Retorno aislado de la tecla 1 hacia sus propias luminarias (no toca el conmutador ni la tecla 2)." } },
          { termIdx: 2, dx: 0.007, dz: 0.008, color: COLORS.linea, meta: { action: "wire", wireGroup: "linea", name: `Línea → Borne L2 · ${sw.title}`, live: state.breakerClosed, detail: "Fase directa desde la llave térmica hacia la bornera L2 (tecla 2)." } },
          { termIdx: 3, dx: 0.02, dz: 0.006, color: rc2 ? rc2.color : 0xa855f7, meta: { action: "wire", wireGroup: rc2 ? rc2.wireGroup : `ret_${sw.id}_2`, name: `Retorno Tecla 2 → Borne C2 · ${sw.title}`, live: state.breakerClosed && !!sw.onB, detail: "Retorno aislado de la tecla 2 hacia sus propias luminarias (no toca el conmutador ni la tecla 1)." } },
        ];
      } else {
        const rcS = retCircuitByKey[`simple:${sw.id}`];
        wireSpecs = [
          { termIdx: 0, dx: -0.009, dz: 0.006, color: COLORS.linea, meta: { action: "wire", wireGroup: "linea", name: `Línea → Borne L · ${sw.title}`, live: state.breakerClosed, detail: "Fase directa desde la llave térmica hasta la bornera L del interruptor." } },
          { termIdx: Math.min(1, info.terminals.length - 1), dx: 0.009, dz: 0.006, color: rcS ? rcS.color : 0x9333ea, meta: { action: "wire", wireGroup: rcS ? rcS.wireGroup : `ret_${sw.id}`, name: `Retorno → Borne R · ${sw.title}`, live: state.breakerClosed && sw.on, detail: "Retorno aislado (morado) de este interruptor simple hacia sus propias luminarias." } },
        ];
      }
    }

    addSmoothTube(circuitGroup, conduitPts, 0.028, 0xe2e8f0, 0.45, {
      action: "wire",
      wireGroup: "tubo",
      name: `Bajada PVC a ${sw.title} (${wireSpecs.length} cables)`,
      live: state.breakerClosed,
      detail: wireSpecs.length
        ? `Tubo PVC por pared ${info.wall} con ${wireSpecs.length} cables continuos hasta las ${wireSpecs.length} borneras de ${sw.title}.`
        : `Tubo PVC vacío hacia ${sw.title} (configura su conexión en la paleta para pasar cables).`,
    });

    wireSpecs.forEach((spec, wi) => {
      const term = info.terminals[spec.termIdx];
      if (!term) return;
      const nozzleEntryLocal = new THREE.Vector3(info.nozzleLocal.x + spec.dx * 0.45, info.nozzleLocal.y - 0.012, info.nozzleLocal.z + 0.008);
      const midLocal = showSplices
        ? new THREE.Vector3(info.nozzleLocal.x + 0.045 + wi * 0.012, 0.025 - wi * 0.014, Math.max(nozzleEntryLocal.z, term.localPos.z) + 0.012)
        : new THREE.Vector3((nozzleEntryLocal.x + term.localPos.x) * 0.5, 0.028 - wi * 0.01, 0.006);
      const preTermLocal = showSplices
        ? new THREE.Vector3(term.localPos.x - 0.022, term.localPos.y + (wi === 1 ? -0.022 : 0.016 - wi * 0.004), term.localPos.z + 0.014)
        : null;

      const fullPts = [
        ...buildCeilingToWallPath(from, info, dropCeilY, spec.dx, spec.dz),
        info.toWorld(nozzleEntryLocal),
        info.toWorld(midLocal),
      ];
      if (preTermLocal) fullPts.push(info.toWorld(preTermLocal));
      fullPts.push(term.worldPos.clone());

      addSmoothTube(circuitGroup, fullPts, 0.006, spec.color, 1, spec.meta);
      const swStubDir = fullPts[0].clone().sub(from);
      recordBoxPort(anchorLamp.id, spec.meta.wireGroup, fullPts[0], swStubDir);
    });
    if (conduitPts.length) {
      recordBoxDir(anchorLamp.id, conduitPts[0].clone().sub(from));
    }
  });

  // 4D. Real Physical Continuity & Splices inside EVERY Octagonal Box (built from exact endpoints recorded in 4A, 4B, 4C!)
  const pvcStubMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.32, metalness: 0.05, side: THREE.DoubleSide });
  const darkMouthMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  lamps.forEach((lamp) => {
    const meta = lampBoxMeta[lamp.id];
    const bp = boxPorts[lamp.id];
    if (!meta || !bp) return;
    const { pos, g, termX1World, termX2World, isPassOnly, idx, lit } = meta;

    // 1) Open PVC conduit stubs for EVERY real tube connected to this box
    bp.dirs.forEach((dVec) => {
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.12, 14, 1, true), pvcStubMat);
      stub.position.set(dVec.x * 0.195, -0.002, dVec.z * 0.195);
      stub.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dVec);
      g.add(stub);

      const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.024, 14), darkMouthMat);
      mouth.position.set(dVec.x * 0.136, -0.002, dVec.z * 0.136);
      mouth.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dVec.clone().negate());
      g.add(mouth);
    });

    // Helper: connect EVERY actual wire endpoint of a wireGroup seamlessly inside the box (0 cut-off ends!)
    const connectGroupInBox = (wireGroup, color, pts, spliceOffset, terminalWorld, live, labelPrefix, radius = 0.0068) => {
      const endpoints = pts ? pts.slice() : [];
      const total = endpoints.length + (terminalWorld ? 1 : 0);
      if (total < 2) return;

      if (total === 2) {
        // Direct continuous pass-through or direct drop to terminal (no splice needed)
        const pA = endpoints[0];
        const pB = terminalWorld || endpoints[1];
        const mid = pA.clone().lerp(pB, 0.5);
        if (terminalWorld) {
          mid.y = Math.min(pA.y, pos.y) - 0.055;
        } else {
          mid.y = pos.y + spliceOffset.y;
        }
        addSmoothTube(
          circuitGroup,
          [pA, mid, pB],
          radius,
          color,
          1,
          {
            action: "wire",
            wireGroup,
            name: `${labelPrefix} · B${idx + 1}`,
            live,
            detail: terminalWorld
              ? `Conexión directa a bornera del zócalo en B${idx + 1} sin empalme innecesario.`
              : `Paso continuo sin corte dentro de la caja B${idx + 1}.`,
          }
        );
        return;
      }

      // 3+ endpoints -> real splice hub inside the box connecting EVERY branch continuously!
      const spliceWorld = pos.clone().add(spliceOffset);
      endpoints.forEach((ep, k) => {
        const mid = ep.clone().lerp(spliceWorld, 0.55);
        mid.y = (ep.y + spliceWorld.y) * 0.5 - 0.006;
        addSmoothTube(
          circuitGroup,
          [ep, mid, spliceWorld],
          radius,
          color,
          1,
          {
            action: "wire",
            wireGroup,
            name: `Empalme ${labelPrefix} (rama ${k + 1}) · B${idx + 1}`,
            live,
            detail: `Empalme continuo en caja B${idx + 1}: une todos los cables de ${labelPrefix} sin cortes.`,
          }
        );
      });
      if (terminalWorld) {
        const dropMid = spliceWorld.clone().lerp(terminalWorld, 0.5);
        dropMid.x = (spliceWorld.x + terminalWorld.x) * 0.5;
        addSmoothTube(
          circuitGroup,
          [spliceWorld, dropMid, terminalWorld],
          radius,
          color,
          1,
          {
            action: "wire",
            wireGroup,
            name: `${labelPrefix} a bornera zócalo · B${idx + 1}`,
            live,
            detail: `Bajada desde el empalme de ${labelPrefix} hacia la bornera dorada del zócalo en B${idx + 1}.`,
          }
        );
      }
      addCopperSplice(circuitGroup, spliceWorld, wireGroup === "retorno" ? -0.25 : 0.15, showTape);
    };

    connectGroupInBox("neutro", COLORS.neutro, bp.neutro, new THREE.Vector3(-0.028, -0.026, -0.026), !isPassOnly && bp.neutro.length ? termX2World : null, false, "Neutro", 0.007);
    // Cada circuito de retorno se empalma y baja a X1 de forma 100% aislada (NUNCA se cruzan retornos de interruptores distintos!)
    retCircuits.forEach((rc) => {
      const rPts = bp[rc.wireGroup] || [];
      if (!rPts.length) return;
      const connectsToThisLamp = !isPassOnly && rc.lampIds.has(lamp.id);
      connectGroupInBox(rc.wireGroup, rc.color, rPts, rc.spliceOffset, connectsToThisLamp ? termX1World : null, rc.live, rc.label, 0.0068);
    });
    connectGroupInBox("linea", COLORS.linea, bp.linea, new THREE.Vector3(0.0, 0.012, -0.022), null, state.breakerClosed, "Línea / Fase", 0.0068);
    connectGroupInBox("viajero1", COLORS.viajero1, bp.viajero1, new THREE.Vector3(-0.018, 0.014, 0.018), null, state.breakerClosed, "Viajero L1", 0.0064);
    connectGroupInBox("viajero2", COLORS.viajero2, bp.viajero2, new THREE.Vector3(0.018, 0.018, -0.018), null, state.breakerClosed, "Viajero L2", 0.0064);
  });

  syncElecPalette(state);

  scene.add(circuitGroup);
  if (prevRoute) showRouteTrace(prevRoute);

  const litCount = lamps.filter((l) => l.lit).length;
  const countEl = document.getElementById("view3d-lamp-count");
  if (countEl) {
    countEl.textContent = `${litCount}/${lamps.length} luminarias · ${switches.length} interruptores · ${archItems.length} piezas 3D`;
  }
  const breakerBtn = document.getElementById("view3d-breaker");
  if (breakerBtn) {
    breakerBtn.textContent = state.breakerClosed ? "Llave: CERRADA" : "Llave: ABIERTA";
    breakerBtn.setAttribute("aria-pressed", String(state.breakerClosed));
  }
}

function syncAnglesFromCamera() {
  if (!camera) return;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  yaw = Math.atan2(-dir.x, -dir.z);
  pitch = Math.asin(Math.max(-0.98, Math.min(0.98, dir.y)));
  targetYaw = yaw;
  targetPitch = pitch;
}

function applyFreeAngles() {
  if (!camera) return;
  camera.rotation.order = "YXZ";
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
  camera.rotation.z = 0;
}

function setFreeCam(on) {
  freeCam = Boolean(on);
  freeDragging = false;
  lastLookXY = null;
  const btn = document.getElementById("view3d-cam-free");
  if (btn) {
    btn.setAttribute("aria-pressed", String(freeCam));
    btn.textContent = freeCam ? "Cámara libre: ON" : "Cámara libre";
  }
  const status = document.getElementById("view3d-status");
  if (status) {
    status.textContent = freeCam
      ? "WASD: mover · E/Espacio subir · Q/Ctrl bajar · Doble clic o M en pieza: mover libre."
      : "Arrastra para rotar · Doble clic o tecla M en una pieza para moverla libremente (Verde/Rojo).";
  }
  if (controls) controls.enabled = !freeCam;
  if (freeCam) {
    syncAnglesFromCamera();
    applyFreeAngles();
  } else if (camera && controls) {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    controls.target.copy(camera.position).add(dir.multiplyScalar(3.5));
    controls.update();
  }
}

function setIsoCamera() {
  setFreeCam(false);
  if (!camera || !controls) return;
  const totalH = roomSize.h * (roomSize.floors || 1);
  const span = Math.max(roomSize.w, roomSize.d, totalH * 1.15);
  camera.position.set(span * 0.94, totalH * 0.55 + span * 0.55, span * 0.94);
  controls.target.set(0, totalH * 0.44, 0);
  controls.update();
}

function setUnderLampCamera() {
  if (!camera) return;
  focusUnderLamp(Object.keys(lampPosMap)[0]);
}

function setAboveLampCamera() {
  if (!camera) return;
  focusAboveLamp(Object.keys(lampPosMap)[0]);
}

function nudgeSwitchOnWall(swId, deltaU = 0, deltaY = 0, flipSide = false) {
  if (!window.Hogar || !window.Hogar.getState3D || !window.Hogar.movePiece3D) return null;
  const st = window.Hogar.getState3D();
  const sw = (st.pieces || []).find((p) => p.id === swId);
  if (!sw) return null;
  const p3 = sw.pos3d || {};
  let wall = p3.wall || "north";
  const fl = Math.max(1, Math.min(roomSize.floors || 1, Number(p3.floor) || 1));
  const curY = Number(p3.yOffset != null ? p3.yOffset : p3.y) || 1.18;
  const pw = parseArchWall(wall);
  if (pw && flipSide) {
    wall = `arch:${pw.id}:${pw.side > 0 ? "-" : "+"}`;
  }
  const wpCur = clampSwitchToWall(Number(p3.x) || 0, Number(p3.z) || 0, wall);
  const n = wpCur.normal || new THREE.Vector3(0, 0, 1);
  // Tangent along the wall face (left/right)
  const tx = n.z;
  const tz = -n.x;
  const nextX = wpCur.x + tx * deltaU;
  const nextZ = wpCur.z + tz * deltaU;
  const wpNext = clampSwitchToWall(nextX, nextZ, wall);
  const nextY = Math.max(0.4, Math.min(roomSize.h - 0.35, Number((curY + deltaY).toFixed(2))));
  window.Hogar.movePiece3D(swId, { x: Number(wpNext.x.toFixed(3)), z: Number(wpNext.z.toFixed(3)), yOffset: nextY, wall, floor: fl });
  rebuildCircuit();
  return { wall, fl, yOffset: nextY };
}

function showSwitchHud(swId, fallbackTitle = "Interruptor") {
  if (!window.Hogar || !window.Hogar.getState3D) return;
  const stState = window.Hogar.getState3D();
  const sw = (stState.pieces || []).find((p) => p.id === swId);
  if (!sw) return;
  const st = sw.type === "simple" || sw.type === "doble" ? (sw.on ? "ENCENDIDO" : "APAGADO") : `POSICIÓN ${sw.pos}`;
  const swWall = (sw.pos3d && sw.pos3d.wall) || "north";
  const swFl = (sw.pos3d && sw.pos3d.floor) || 1;
  const swY = Number((sw.pos3d && (sw.pos3d.yOffset != null ? sw.pos3d.yOffset : sw.pos3d.y)) || 1.18);
  const isPartition = Boolean(parseArchWall(swWall));
  showHud(
    sw.title || fallbackTitle,
    [
      `Tipo: ${sw.type || "interruptor"} · Piso ${swFl} (${formatWallName(swWall)}) · Altura ${swY.toFixed(2)} m`,
      `Estado actual: <b>${st}</b>`,
    ],
    [
      {
        label: "Cambiar tecla",
        run: () => {
          window.Hogar.toggleSwitch3D(sw.id, 1);
          rebuildCircuit();
          showSwitchHud(sw.id, fallbackTitle);
        },
      },
      ...(sw.type === "doble"
        ? [
            {
              label: "Cambiar tecla 2",
              run: () => {
                window.Hogar.toggleSwitch3D(sw.id, 2);
                rebuildCircuit();
                showSwitchHud(sw.id, fallbackTitle);
              },
            },
          ]
        : []),
      { label: "← Mover", run: () => { nudgeSwitchOnWall(sw.id, -0.25, 0, false); showSwitchHud(sw.id, fallbackTitle); } },
      { label: "Mover →", run: () => { nudgeSwitchOnWall(sw.id, 0.25, 0, false); showSwitchHud(sw.id, fallbackTitle); } },
      { label: "↑ Subir", run: () => { nudgeSwitchOnWall(sw.id, 0, 0.15, false); showSwitchHud(sw.id, fallbackTitle); } },
      { label: "↓ Bajar", run: () => { nudgeSwitchOnWall(sw.id, 0, -0.15, false); showSwitchHud(sw.id, fallbackTitle); } },
      ...(isPartition
        ? [
            {
              label: "Voltear Cara A/B",
              run: () => {
                nudgeSwitchOnWall(sw.id, 0, 0, true);
                showSwitchHud(sw.id, fallbackTitle);
              },
            },
          ]
        : [
            {
              label: "Mover en plano 2D de su pared",
              run: () => openFace2D({ kind: "wall", wall: swWall, floor: swFl, selectedId: sw.id }),
            },
          ]),
      {
        label: "Inspeccionar borneras",
        run: () => {
          setShowSplices(true);
          focusSwitch(sw.id);
        },
      },
      {
        label: "Eliminar interruptor",
        run: () => {
          if (window.Hogar && window.Hogar.removePiece3D) {
            window.Hogar.removePiece3D(sw.id);
            if (activeSwCfgId === sw.id) activeSwCfgId = null;
            hideHud();
            rebuildCircuit();
          }
        },
      },
    ]
  );
}

function handleObjectClick(data, clickN = 1) {
  if (!data) return;
  if (data.action === "roomPart") {
    selectedArchId = null;
    selectedLampId = null;
    selectedRoomPart =
      selectedRoomPart && selectedRoomPart.partId === data.partId
        ? null
        : { partId: data.partId, label: data.label, floor: data.floor, kind: data.kind, wall: data.wall || null };
    syncSelectedPanel();
    buildRoom();
    updateTopActions();
    if (selectedRoomPart) {
      showHud(selectedRoomPart.label, [
        `Elemento estructural seleccionado (${xrayOn ? "transparente" : "sólido"}).`,
        `Nivel: <b>Piso ${selectedRoomPart.floor}</b>. Puedes trabajar en este piso o esconder/mostrar esta cara desde la barra superior.`,
      ]);
    }
    return;
  }
  if (data.action === "arch") {
    if (clickN >= 2) {
      startCarry(data.id);
      return;
    }
    selectedRoomPart = null;
    selectedLampId = null;
    selectedArchId = data.id;
    syncSelectedPanel();
    buildRoom();
    rebuildArchItems();
    updateSpellbar();
    return;
  }
  if (data.action === "breaker" && window.Hogar) {
    const next = window.Hogar.toggleBreaker3D();
    rebuildCircuit();
    const p3 = next.panel3d || { floor: 1, wall: "west" };
    showHud(
      "Cuadro eléctrico · Llave térmica",
      [
        `Estado: <b>${next.breakerClosed ? "CERRADA (con tensión 220 V)" : "ABIERTA (sin tensión)"}</b>`,
        `Ubicación: Piso ${p3.floor || 1} · pared ${p3.wall || "west"}.`,
      ],
      [
        {
          label: "Mover en plano 2D de su pared",
          run: () => openFace2D({ kind: "wall", wall: p3.wall || "west", floor: p3.floor || 1, selectedId: "panel" }),
        },
      ]
    );
    return;
  }
  if (data.action === "switch" && window.Hogar) {
    activeSwCfgId = data.id;
    window.Hogar.toggleSwitch3D(data.id, data.key === 2 ? 2 : 1);
    rebuildCircuit();
    showSwitchHud(data.id, data.title || "Interruptor");
    return;
  }
  if (data.action === "lamp") {
    selectedArchId = null;
    selectedRoomPart = null;
    selectedLampId = data.id;
    updateTopActions();
    if (clickN >= 2) {
      startCarryLamp(data.id);
      return;
    }
    const st = window.Hogar && window.Hogar.getState3D ? window.Hogar.getState3D() : null;
    const lObj = st && st.pieces ? st.pieces.find((p) => p.id === data.id) : null;
    const lFl = (lObj && lObj.pos3d && lObj.pos3d.floor) || 1;
    const lines = [
      `Estado: <b>${data.lit ? "PRENDIDA" : "APAGADA"}</b> · Ubicación: <b>Techo Piso ${lFl}</b>`,
      `Conexión al foco: 2 borneras doradas (<b>X1 Retorno</b> y <b>X2 Neutro</b>).`,
      `Doble clic o pulsa <b>M</b> para mover libre en 3D, o usa los botones arriba a la derecha.`,
    ];
    if (data.holeIndex != null) lines.push(`Seleccionaste el <b>Hueco ${data.holeIndex + 1}</b> de la caja octogonal.`);
    if (data.holes) {
      const summary = [0, 1, 2, 3].map((h) => `H${h + 1}-${(data.holes[h] || []).length}`).join(" · ");
      lines.push(`Cables por hueco (2D): ${summary}`);
    }
    showHud(`${data.title} · Caja octogonal y zócalo`, lines, [
      { label: "Mover libre en 3D", run: () => startCarryLamp(data.id) },
      { label: `Mover en plano 2D (P${lFl})`, run: () => openFace2D({ kind: "ceiling", floor: lFl, selectedId: data.id }) },
      {
        label: "Ver empalmes",
        run: () => {
          setShowSplices(true);
          focusAboveLamp(data.id);
        },
      },
      { label: "Ver debajo", run: () => focusUnderLamp(data.id) },
    ]);
    return;
  }
  if (data.action === "wire") {
    if (clickN >= 3 && data.wireGroup && data.wireGroup !== "tubo") {
      showRouteTrace(data.wireGroup);
      return;
    }
    const actions = [];
    if (data.wireGroup && data.wireGroup !== "tubo") {
      actions.push({
        label: activeRouteGroup === data.wireGroup ? "Ver todos los cables" : "Ver recorrido eléctrico",
        run: () => {
          if (activeRouteGroup === data.wireGroup) clearRouteTrace();
          else showRouteTrace(data.wireGroup);
        },
      });
    }
    showHud(data.name || "Conductor", [`Tensión: <b>${data.live ? "Con tensión" : "Sin tensión / Neutro"}</b>`, data.detail || ""], actions);
  }
}

function clearHover() {
  if (hoveredMesh && hoveredMesh.material && hoveredMesh.material.emissive && hoveredOrigEmissive) {
    if (!activeRouteGroup) hoveredMesh.material.emissive.copy(hoveredOrigEmissive);
  }
  hoveredMesh = null;
  hoveredOrigEmissive = null;
}

function updateKeyboardMove(dt) {
  if (!camera || !keys.size) return;
  const win = document.getElementById("view3d-window");
  if (!win || win.hidden) return;
  if (document.activeElement && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
  const speed = (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 4.8 : 3.2) * dt;
  const forward = new THREE.Vector3();
  camera.getWorldDirection(forward);
  if (!freeCam) forward.y = 0;
  if (forward.lengthSq() > 0.0001) forward.normalize();
  const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
  const delta = new THREE.Vector3();

  if (keys.has("KeyW") || keys.has("ArrowUp")) delta.addScaledVector(forward, speed);
  if (keys.has("KeyS") || keys.has("ArrowDown")) delta.addScaledVector(forward, -speed);
  if (keys.has("KeyD") || keys.has("ArrowRight")) delta.addScaledVector(right, speed);
  if (keys.has("KeyA") || keys.has("ArrowLeft")) delta.addScaledVector(right, -speed);
  if (keys.has("KeyE") || keys.has("Space")) delta.y += speed;
  if (keys.has("KeyQ") || keys.has("ControlLeft")) delta.y -= speed;

  if (delta.lengthSq() === 0) return;
  camera.position.add(delta);
  if (!freeCam && controls) controls.target.add(delta);
}

function resize3D() {
  const stage = document.getElementById("view3d-stage");
  if (!renderer || !camera || !stage) return;
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

function init3D() {
  const stage = document.getElementById("view3d-stage");
  if (!stage || renderer) return;

  loadArchStore();
  document.getElementById("room-w").value = roomSize.w;
  document.getElementById("room-d").value = roomSize.d;
  document.getElementById("room-h").value = roomSize.h;
  syncFloorsUI();

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf2ede2);

  camera = new THREE.PerspectiveCamera(45, Math.max(1, stage.clientWidth) / Math.max(1, stage.clientHeight), 0.08, 80);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  stage.innerHTML = "";
  stage.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxDistance = 36;
  controls.minDistance = 0.35;

  scene.add(new THREE.HemisphereLight(0xfffdf7, 0xb7aea0, 1.05));
  const dir = new THREE.DirectionalLight(0xffffff, 0.85);
  dir.position.set(7, 12, 8);
  scene.add(dir);

  buildRoom();
  rebuildArchItems();
  setIsoCamera();

  const dom = renderer.domElement;

  dom.addEventListener("contextmenu", (e) => {
    if (carryState || carryLampState || activeTool !== "select") e.preventDefault();
  });

  dom.addEventListener("pointerdown", (e) => {
    if (e.button === 2) {
      if (carryLampState) {
        cancelCarryLamp();
        return;
      }
      if (carryState) {
        cancelCarry();
        return;
      }
      if (activeTool !== "select") {
        setActiveTool("select");
        return;
      }
    }
    downXY = { x: e.clientX, y: e.clientY };
    if (freeCam && e.button === 0) {
      freeDragging = true;
      lastLookXY = { x: e.clientX, y: e.clientY };
    }
  });

  dom.addEventListener("pointermove", (e) => {
    lastPointerShift = e.shiftKey;
    if (freeCam && freeDragging && lastLookXY) {
      if ((e.buttons & 1) === 0) {
        freeDragging = false;
        lastLookXY = null;
        return;
      }
      const dx = Math.max(-80, Math.min(80, e.clientX - lastLookXY.x));
      const dy = Math.max(-80, Math.min(80, e.clientY - lastLookXY.y));
      lastLookXY = { x: e.clientX, y: e.clientY };
      const lookSens = 0.0022;
      targetYaw -= dx * lookSens;
      targetPitch = Math.max(-1.48, Math.min(1.48, targetPitch - dy * lookSens));
      return;
    }

    const rect = dom.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    // 0. Free-glide ceiling bornera carry in 3D!
    if (carryLampState && window.Hogar) {
      const fl = carryLampState.origFloor || 1;
      groundPlane.constant = -(fl * roomSize.h - 0.06);
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        const cx = snapM(Math.max(-roomSize.w / 2 + 0.55, Math.min(roomSize.w / 2 - 0.55, hitPoint.x)));
        const cz = snapM(Math.max(-roomSize.d / 2 + 0.55, Math.min(roomSize.d / 2 - 0.55, hitPoint.z)));
        window.Hogar.movePiece3D(carryLampState.id, { x: cx, z: cz, floor: fl }, { silent: true });
        rebuildCircuit();
      }
      return;
    }

    // 1. Hogwarts Legacy Carry Mode (Alteración): smooth free glide + wall magnet + green/red collision!
    if (carryState) {
      const item = archItems.find((a) => a.id === carryState.id);
      if (!item) return;
      groundPlane.constant = -(Number(item.y) || 0);
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        const useMag = magnetOn && !e.shiftKey;
        const pos = applySoftMagnet(hitPoint.x, hitPoint.z, item.w, item.d, Number(item.rot) || 0, useMag);
        item.x = pos.x;
        item.z = pos.z;
        const check = checkPlacementValid(item, item.id);
        carryState.valid = check.valid;
        carryState.reason = check.reason;
        if (isStairsKind(item.kind)) buildRoom();
        rebuildArchItems();
        updateGuideSilhouette(item, carryState.valid);
        syncSelectedPanel();
        updateSpellbar();
      }
      return;
    }

    // 2. Placement ghost preview: electrical (lamp/switch) OR architectural (wall/stairs/floor/ceiling)
    if (activeTool === "lamp") {
      const fl = Math.max(1, Math.min(roomSize.floors || 1, Number(document.getElementById("el-new-floor")?.value) || 1));
      groundPlane.constant = -(fl * roomSize.h - 0.06);
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        updateGhost(hitPoint.x, hitPoint.z, true);
      }
      return;
    }
    if (activeTool === "switch") {
      const fl = Math.max(1, Math.min(roomSize.floors || 1, Number(document.getElementById("el-new-floor")?.value) || 1));
      groundPlane.constant = -((fl - 1) * roomSize.h + 1.18);
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        updateGhost(hitPoint.x, hitPoint.z, true);
      }
      return;
    }
    if (activeTool !== "select" && activeTool !== "conduit") {
      const yLevel = Math.max(0, Number(document.getElementById("pal-y")?.value) || 0);
      const pw = Math.max(0.1, Number(document.getElementById("pal-w")?.value) || 2);
      const pd = Math.max(0.05, Number(document.getElementById("pal-d")?.value) || 0.16);
      groundPlane.constant = -yLevel;
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        const useMag = magnetOn && !e.shiftKey;
        const pos = applySoftMagnet(hitPoint.x, hitPoint.z, pw, pd, placeRot, useMag);
        updateGhost(pos.x, pos.z, true);
      }
      return;
    }

    const hits = raycaster.intersectObjects(clickables, false);
    const bestHover = pickBestHit(hits);
    if (bestHover) {
      const hitObj = bestHover.object;
      stage.classList.add("is-hover");
      if (hoveredMesh !== hitObj && !activeRouteGroup) {
        clearHover();
        hoveredMesh = hitObj;
        if (hitObj.material && hitObj.material.emissive && hitObj.userData?.action !== "roomPart") {
          hoveredOrigEmissive = hitObj.material.emissive.clone();
          hitObj.material.emissive.setHex(0x3b82f6);
        }
      }
    } else {
      stage.classList.remove("is-hover");
      clearHover();
    }
  });

  dom.addEventListener("pointercancel", () => {
    freeDragging = false;
    lastLookXY = null;
  });
  window.addEventListener("pointerup", () => {
    freeDragging = false;
    lastLookXY = null;
  });

  dom.addEventListener("pointerup", (e) => {
    freeDragging = false;
    lastLookXY = null;
    if (e.button !== 0 || !downXY) {
      downXY = null;
      return;
    }
    const dist = Math.hypot(e.clientX - downXY.x, e.clientY - downXY.y);
    downXY = null;
    if (dist > 6) return;

    // 0. Finish carrying a bornera on left-click!
    if (carryLampState) {
      finishCarryLamp();
      return;
    }

    // 1. Finish carrying on left-click if green!
    if (carryState) {
      finishCarry();
      return;
    }

    const rect = dom.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    // 2. Electrical placement tools (+ Bornera / Foco, + Interruptor, + Tubo PVC)
    if (activeTool === "lamp" && window.Hogar && window.Hogar.addLamp3D) {
      const fl = Math.max(1, Math.min(roomSize.floors || 1, Number(document.getElementById("el-new-floor")?.value) || 1));
      groundPlane.constant = -(fl * roomSize.h - 0.06);
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        const cx = Math.max(-roomSize.w / 2 + 0.6, Math.min(roomSize.w / 2 - 0.6, hitPoint.x));
        const cz = Math.max(-roomSize.d / 2 + 0.6, Math.min(roomSize.d / 2 - 0.6, hitPoint.z));
        window.Hogar.addLamp3D({ x3d: cx, z3d: cz, floor: fl });
        rebuildCircuit();
      }
      return;
    }
    if (activeTool === "switch" && window.Hogar && window.Hogar.addSwitch3D) {
      const swType = document.getElementById("el-new-sw-type")?.value || "conmutacion";
      // 1) Permitir clic directo sobre cualquier pared divisoria interior en 3D
      const archHits = raycaster.intersectObjects(clickables, false).filter((h) => {
        const d = h.object && h.object.userData;
        if (!d || d.action !== "arch") return false;
        const aItem = archItems.find((a) => a.id === d.id);
        return aItem && aItem.kind === "wall";
      });
      if (archHits.length) {
        const hit = archHits[0];
        const wallItem = archItems.find((a) => a.id === hit.object.userData.id);
        if (wallItem) {
          const rot = Number(wallItem.rot) || 0;
          const plusZ = new THREE.Vector3(Math.sin(rot), 0, Math.cos(rot));
          let side = 1;
          if (hit.face) {
            const worldN = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
            side = worldN.dot(plusZ) >= 0 ? 1 : -1;
          } else {
            const toCam = camera.position.clone().sub(hit.point);
            side = toCam.dot(plusZ) >= 0 ? 1 : -1;
          }
          const fl = Math.max(1, Math.min(roomSize.floors || 1, Math.floor(Math.max(0, hit.point.y) / roomSize.h) + 1));
          const wallKey = `arch:${wallItem.id}:${side > 0 ? "+" : "-"}`;
          const ext = ensurePartitionReachesCeiling(wallKey, fl, false);
          const swP = clampSwitchToWall(hit.point.x, hit.point.z, wallKey);
          const yOff = Math.max(0.45, Math.min(roomSize.h - 0.35, hit.point.y - (fl - 1) * roomSize.h));
          const res = window.Hogar.addSwitch3D({ type: swType, wall: wallKey, floor: fl, x3d: swP.x, yOffset: Number(yOff.toFixed(2)), z3d: swP.z });
          if (res && res.id) activeSwCfgId = res.id;
          rebuildCircuit();
          if (ext.extended) {
            showHud("Interruptor en pared divisoria", [
              `Colocado en <b>${ext.wallName}</b> (Piso ${fl}).`,
              `La pared se extendió automáticamente hasta el techo (<b>${ext.ceilY.toFixed(2)} m</b>) para completar el tubo PVC.`,
            ]);
          }
          return;
        }
      }
      // 2) Fallback: pared elegida en el selector (perimetral o divisoria)
      const fl = Math.max(1, Math.min(roomSize.floors || 1, Number(document.getElementById("el-new-floor")?.value) || 1));
      groundPlane.constant = -((fl - 1) * roomSize.h + 1.18);
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        const wall = document.getElementById("el-new-sw-wall")?.value || "north";
        const ext = ensurePartitionReachesCeiling(wall, fl, false);
        const swP = clampSwitchToWall(hitPoint.x, hitPoint.z, wall);
        const res = window.Hogar.addSwitch3D({ type: swType, wall, floor: fl, x3d: swP.x, yOffset: 1.18, z3d: swP.z });
        if (res && res.id) activeSwCfgId = res.id;
        rebuildCircuit();
        if (ext.extended) {
          showHud("Interruptor en pared divisoria", [
            `Colocado en <b>${ext.wallName}</b> (Piso ${fl}).`,
            `La pared se extendió automáticamente hasta el techo (<b>${ext.ceilY.toFixed(2)} m</b>) para completar el tubo PVC.`,
          ]);
        }
      }
      return;
    }
    if (activeTool === "conduit" && window.Hogar && window.Hogar.addLink3D) {
      const hits = raycaster.intersectObjects(clickables, false);
      const bestC = pickBestHit(hits);
      const hitData = bestC ? bestC.object.userData : null;
      const nodeId =
        hitData && hitData.action === "breaker"
          ? "panel"
          : hitData && (hitData.action === "lamp" || hitData.action === "switch")
            ? hitData.id
            : null;
      if (!nodeId) return;
      if (!conduitFromId) {
        conduitFromId = nodeId;
        const hint = document.getElementById("pal-hint");
        if (hint) hint.textContent = `Origen fijado (${nodeId === "panel" ? "Llave térmica" : hitData.title || nodeId}). Ahora haz clic en el destino del tubo PVC.`;
      } else if (conduitFromId !== nodeId) {
        window.Hogar.addLink3D(conduitFromId, nodeId);
        conduitFromId = null;
        rebuildCircuit();
        const hint = document.getElementById("pal-hint");
        if (hint) hint.textContent = "Tubo PVC tendido. Haz clic en otro origen y destino para seguir uniendo.";
      }
      return;
    }

    // 3. Place new architectural piece if green!
    if (activeTool !== "select") {
      const yLevel = Math.max(0, Number(document.getElementById("pal-y")?.value) || 0);
      const pw = Math.max(0.1, Number(document.getElementById("pal-w")?.value) || 2);
      const pd = Math.max(0.05, Number(document.getElementById("pal-d")?.value) || 0.16);
      groundPlane.constant = -yLevel;
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        const useMag = magnetOn && !e.shiftKey;
        const pos = applySoftMagnet(hitPoint.x, hitPoint.z, pw, pd, placeRot, useMag);
        const cand = readPaletteItem(pos.x, pos.z);
        const check = checkPlacementValid(cand, null);
        if (!check.valid) {
          ghostValid = false;
          ghostReason = check.reason;
          updateSpellbar();
          return;
        }
        const item = { id: "a" + nextArchId++, ...cand, baseDims: { w: cand.w, h: cand.h, d: cand.d } };
        archItems.push(item);
        selectedArchId = item.id;
        saveArchStore();
        if (isStairsKind(item.kind)) buildRoom();
        rebuildArchItems();
        rebuildCircuit();
        syncSelectedPanel();
        updateGhost(pos.x, pos.z, true);
      }
      return;
    }

    const hits = raycaster.intersectObjects(clickables, false);
    const bestHit = pickBestHit(hits);
    if (!bestHit) {
      if (activeRouteGroup) clearRouteTrace();
      if (selectedArchId || selectedRoomPart || selectedLampId) {
        selectedArchId = null;
        selectedRoomPart = null;
        selectedLampId = null;
        syncSelectedPanel();
        buildRoom();
        rebuildArchItems();
        updateSpellbar();
      }
      return;
    }
    const data = bestHit.object.userData;
    const key = data && data.action === "wire" ? `wire:${data.wireGroup}:${data.name}` : `${data && data.action}:${data && data.id}`;
    if (key === lastClickedKey) clickCount += 1;
    else {
      clickCount = 1;
      lastClickedKey = key;
    }
    clearTimeout(clickTimer);
    clickTimer = setTimeout(() => {
      clickCount = 0;
      lastClickedKey = "";
    }, 480);

    const n = clickCount;
    if ((data && (data.action === "arch" || data.action === "lamp") && n >= 2) || n >= 3) {
      clickCount = 0;
      lastClickedKey = "";
    }
    handleObjectClick(data, n);
  });

  // Mouse wheel: Hogwarts Legacy smooth 360° rotation while carrying or placing!
  dom.addEventListener(
    "wheel",
    (e) => {
      const stepDeg = e.shiftKey ? 5 : 15;
      const deltaRad = ((e.deltaY < 0 ? 1 : -1) * stepDeg * Math.PI) / 180;

      if (carryState) {
        e.preventDefault();
        e.stopPropagation();
        const item = archItems.find((a) => a.id === carryState.id);
        if (item) {
          item.rot = ((Number(item.rot) || 0) + deltaRad) % (Math.PI * 2);
          const check = checkPlacementValid(item, item.id);
          carryState.valid = check.valid;
          carryState.reason = check.reason;
          if (isStairsKind(item.kind)) buildRoom();
          rebuildArchItems();
          updateGuideSilhouette(item, carryState.valid);
          updateSpellbar();
        }
        return;
      }

      if (activeTool !== "select") {
        e.preventDefault();
        e.stopPropagation();
        placeRot = (placeRot + deltaRad) % (Math.PI * 2);
        if (ghostMesh) updateGhost(ghostMesh.position.x, ghostMesh.position.z, true);
        return;
      }

      if (freeCam && camera) {
        e.preventDefault();
        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        camera.position.addScaledVector(forward, e.deltaY < 0 ? 0.45 : -0.45);
      }
    },
    { passive: false }
  );

  window.addEventListener("keydown", (e) => {
    const win = document.getElementById("view3d-window");
    if (!win || win.hidden) return;
    if (document.activeElement && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;

    if (e.code === "KeyM" && selectedLampId) {
      if (carryLampState) finishCarryLamp();
      else startCarryLamp(selectedLampId);
      return;
    }
    if (e.code === "KeyM" && selectedArchId) {
      if (carryState) finishCarry();
      else startCarry(selectedArchId);
      return;
    }
    if (e.code === "KeyR") {
      if (carryState) {
        rotateSelected(Math.PI / 2);
      } else if (activeTool !== "select") {
        placeRot = (placeRot + Math.PI / 2) % (Math.PI * 2);
        if (ghostMesh) updateGhost(ghostMesh.position.x, ghostMesh.position.z, true);
      } else if (selectedArchId) {
        rotateSelected(Math.PI / 2);
      }
      return;
    }
    if ((e.code === "Delete" || e.code === "Backspace") && selectedArchId) {
      deleteSelected();
      return;
    }
    if (e.code === "Escape") {
      if (carryLampState) cancelCarryLamp();
      else if (carryState) cancelCarry();
      else if (activeTool !== "select") setActiveTool("select");
      else if (selectedLampId) {
        selectedLampId = null;
        updateSpellbar();
      } else if (selectedArchId) {
        selectedArchId = null;
        syncSelectedPanel();
        rebuildArchItems();
        updateSpellbar();
      } else if (activeRouteGroup) {
        clearRouteTrace();
        const hud = document.getElementById("view3d-hud");
        if (hud) hud.hidden = true;
      }
      return;
    }
    if (
      [
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
        "KeyQ",
        "KeyE",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Space",
        "ShiftLeft",
        "ShiftRight",
        "ControlLeft",
      ].includes(e.code)
    ) {
      keys.add(e.code);
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  window.addEventListener("resize", () => {
    const win = document.getElementById("view3d-window");
    if (!win || win.hidden) return;
    resize3D();
  });
}

function animate(now) {
  const win = document.getElementById("view3d-window");
  if (!win || win.hidden) {
    animId = 0;
    return;
  }
  animId = requestAnimationFrame(animate);
  const dt = Math.min(0.05, lastTime ? (now - lastTime) / 1000 : 0.016);
  lastTime = now;
  updateKeyboardMove(dt);
  if (pulseItems.length) {
    pulseItems.forEach((item) => {
      item.t = (item.t + item.speed * dt) % 1;
      const pt = item.curve.getPointAt(item.t);
      if (pt) item.bead.position.copy(pt);
    });
  }
  if (freeCam) {
    const smooth = 1 - Math.exp(-14 * dt);
    yaw += (targetYaw - yaw) * smooth;
    pitch += (targetPitch - pitch) * smooth;
    applyFreeAngles();
  } else if (controls) {
    controls.update();
  }
  if (renderer && scene && camera) renderer.render(scene, camera);
}

function openView3D() {
  const win = document.getElementById("view3d-window");
  if (!win) return;
  win.hidden = false;
  init3D();
  resize3D();
  rebuildArchItems();
  rebuildCircuit();
  updateSpellbar();
  lastTime = 0;
  if (!animId) animId = requestAnimationFrame(animate);
}

function closeView3D() {
  if (carryState) cancelCarry();
  const win = document.getElementById("view3d-window");
  if (win) win.hidden = true;
  keys.clear();
  if (animId) {
    cancelAnimationFrame(animId);
    animId = 0;
  }
}

function setShowSplices(on) {
  showSplices = Boolean(on);
  const btn = document.getElementById("view3d-splices");
  if (btn) {
    btn.textContent = showSplices ? "Ver empalmes: ON" : "Ver empalmes: OFF";
    btn.setAttribute("aria-pressed", String(showSplices));
  }
  rebuildCircuit();
}

function setShowTape(on) {
  showTape = Boolean(on);
  const btn = document.getElementById("view3d-tape");
  if (btn) {
    btn.textContent = showTape ? "Cinta aislante: ON" : "Cinta aislante: OFF";
    btn.setAttribute("aria-pressed", String(showTape));
  }
  rebuildCircuit();
}

function syncElecPalette(stateArg) {
  const state = stateArg || (window.Hogar && window.Hogar.getState3D ? window.Hogar.getState3D() : null);
  if (!state) return;

  const lamps = state.pieces.filter((p) => p.kind === "lamp");
  const switches = state.pieces.filter((p) => p.kind === "switch");
  const links = state.links || [];

  const nodeLabel = (id) => {
    if (id === "panel") return "Llave térmica";
    const li = lamps.findIndex((l) => l.id === id);
    if (li >= 0) return `B${li + 1} (${lamps[li].title})`;
    const sw = switches.find((s) => s.id === id);
    if (sw) return sw.title;
    return id;
  };

  // 1. Conduit From / To dropdowns + active links chips
  const linkA = document.getElementById("el-link-a");
  const linkB = document.getElementById("el-link-b");
  const linksList = document.getElementById("el-links-list");
  if (linkA && linkB) {
    const prevA = linkA.value;
    const prevB = linkB.value;
    const nodes = [
      { id: "panel", label: "Llave térmica" },
      ...lamps.map((l, i) => ({ id: l.id, label: `B${i + 1} · ${l.title}` })),
      ...switches.map((s) => ({ id: s.id, label: s.title })),
    ];
    const optsHtml = nodes.map((n) => `<option value="${n.id}">${n.label}</option>`).join("");
    linkA.innerHTML = optsHtml;
    linkB.innerHTML = optsHtml;

    const hasL = (a, b) => links.some((p) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a));
    // Smart suggestion for next missing conduit!
    let sugA = prevA;
    let sugB = prevB;
    if (!nodes.some((n) => n.id === sugA) || !nodes.some((n) => n.id === sugB) || sugA === sugB || hasL(sugA, sugB)) {
      if (lamps.length && !hasL("panel", lamps[0].id)) {
        sugA = "panel";
        sugB = lamps[0].id;
      } else {
        let found = false;
        for (let i = 0; i < lamps.length - 1; i++) {
          if (!hasL(lamps[i].id, lamps[i + 1].id)) {
            sugA = lamps[i].id;
            sugB = lamps[i + 1].id;
            found = true;
            break;
          }
        }
        if (!found && switches.length && lamps.length) {
          for (let si = 0; si < switches.length; si++) {
            const sw = switches[si];
            const anyLink = links.some((p) => p[0] === sw.id || p[1] === sw.id);
            if (!anyLink) {
              sugA = si === 0 ? lamps[0].id : lamps[lamps.length - 1].id;
              sugB = sw.id;
              found = true;
              break;
            }
          }
        }
        if (!found) {
          sugA = nodes[0] ? nodes[0].id : "";
          sugB = nodes[1] ? nodes[1].id : "";
        }
      }
    }
    if (sugA) linkA.value = sugA;
    if (sugB) linkB.value = sugB;
  }

  if (linksList) {
    if (!links.length) {
      linksList.innerHTML = `<span class="pal-hint">Sin tubos todavía. Une Llave → B1 → B2...</span>`;
    } else {
      linksList.innerHTML = links
        .map(
          ([a, b]) =>
            `<div class="el-link-row"><span>${nodeLabel(a)} → ${nodeLabel(b)}</span><button type="button" data-rm-link-a="${a}" data-rm-link-b="${b}" title="Quitar tubo PVC">×</button></div>`
        )
        .join("");
      linksList.querySelectorAll("[data-rm-link-a]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (window.Hogar && window.Hogar.removeLink3D) {
            window.Hogar.removeLink3D(btn.dataset.rmLinkA, btn.dataset.rmLinkB);
            rebuildCircuit();
          }
        });
      });
    }
  }

  // 2. Switch Connection & Controlled Lamps Panel
  const swEmpty = document.getElementById("el-sw-empty");
  const swForm = document.getElementById("el-sw-form");
  const swSelect = document.getElementById("el-sw-select");
  const swType = document.getElementById("el-sw-type");
  const swWall = document.getElementById("el-sw-wall");
  const swExit = document.getElementById("el-sw-exit");
  const swPair = document.getElementById("el-sw-pair");
  const swPairWrap = document.getElementById("el-sw-pair-wrap");
  const swLampsWrap = document.getElementById("el-sw-lamps");
  const swSummary = document.getElementById("el-flow-summary");

  // Sync breaker panel location selectors even on a blank board
  const pFloorEl = document.getElementById("el-panel-floor");
  const pWallEl = document.getElementById("el-panel-wall");
  if (pFloorEl && state.panel3d && state.panel3d.floor) pFloorEl.value = String(state.panel3d.floor);
  if (pWallEl && state.panel3d && state.panel3d.wall) pWallEl.value = state.panel3d.wall;

  if (!swEmpty || !swForm || !swSelect) return;
  if (!switches.length) {
    swEmpty.hidden = false;
    swForm.hidden = true;
    activeSwCfgId = null;
    return;
  }
  swEmpty.hidden = true;
  swForm.hidden = false;

  if (!activeSwCfgId || !switches.some((s) => s.id === activeSwCfgId)) {
    activeSwCfgId = switches[0].id;
  }

  swSelect.innerHTML = switches.map((s) => `<option value="${s.id}">${s.title}</option>`).join("");
  swSelect.value = activeSwCfgId;

  const curSw = switches.find((s) => s.id === activeSwCfgId) || switches[0];
  if (swType) {
    swType.value = curSw.role === "cruzamiento" ? "cruzamiento" : curSw.type || "conmutacion";
  }
  const swFloorEl = document.getElementById("el-sw-floor");
  if (swFloorEl) {
    swFloorEl.value = String((curSw.pos3d && curSw.pos3d.floor) || 1);
  }
  if (swWall) {
    syncPartitionWallSelects();
    swWall.value = (curSw.pos3d && curSw.pos3d.wall) || "north";
  }
  if (swExit) {
    const linkedLampId = links
      .map((p) => (p[0] === curSw.id ? p[1] : p[1] === curSw.id ? p[0] : null))
      .find((id) => lamps.some((l) => l.id === id));
    swExit.innerHTML =
      `<option value="">(Sin conectar)</option>` +
      lamps.map((l, i) => `<option value="${l.id}">B${i + 1} · ${l.title}</option>`).join("");
    swExit.value = linkedLampId || "";
  }
  if (swPair && swPairWrap) {
    const isComm = curSw.type === "conmutacion" && curSw.role !== "cruzamiento";
    swPairWrap.hidden = !isComm;
    const others = switches.filter((s) => s.id !== curSw.id && s.role !== "cruzamiento");
    swPair.innerHTML =
      `<option value="">(Elegir pareja)</option>` +
      others.map((s) => `<option value="${s.id}">${s.title}</option>`).join("");
    swPair.value = curSw.pair || "";
  }
  if (swLampsWrap) {
    const controlled = new Set(
      curSw.type === "conmutacion"
        ? curSw.commuteLamps || []
        : curSw.lampsA || []
    );
    if (!lamps.length) {
      swLampsWrap.innerHTML = `<span class="pal-hint">Agrega borneras B1, B2... primero.</span>`;
    } else {
      swLampsWrap.innerHTML = lamps
        .map((l, i) => {
          const on = controlled.has(l.id);
          return `<label class="el-lamp-chip ${on ? "is-on" : ""}"><input type="checkbox" value="${l.id}" ${on ? "checked" : ""}>B${i + 1}</label>`;
        })
        .join("");
      swLampsWrap.querySelectorAll("input[type='checkbox']").forEach((cb) => {
        cb.addEventListener("change", () => {
          cb.parentElement.classList.toggle("is-on", cb.checked);
        });
      });
    }
  }
  if (swSummary) {
    const controlledIds =
      curSw.type === "conmutacion" ? curSw.commuteLamps || [] : curSw.lampsA || [];
    const passLabels = lamps
      .map((l, i) => (controlledIds.length && !controlledIds.includes(l.id) ? `B${i + 1}` : null))
      .filter(Boolean);
    const actLabels = lamps
      .map((l, i) => (controlledIds.includes(l.id) ? `B${i + 1}` : null))
      .filter(Boolean);
    swSummary.textContent = actLabels.length
      ? `Controla: ${actLabels.join(", ")}` + (passLabels.length ? ` · Solo paso: ${passLabels.join(", ")}` : "")
      : "Marca qué borneras controla este interruptor y pulsa Aplicar conexión.";
  }
  // Doble: dos teclas independientes (Tecla 1 = L1/C1 → lampsA, Tecla 2 = L2/C2 → lampsB)
  const isDobleCfg = curSw.type === "doble" && curSw.role !== "cruzamiento";
  const lblA = document.getElementById("el-sw-lamps-label");
  if (lblA) {
    lblA.textContent = isDobleCfg
      ? "Tecla 1 (L1/C1) · focos que controla"
      : curSw.type === "simple"
        ? "Interruptor simple · focos que prende/apaga (sin marcar = solo paso)"
        : "Focos controlados (sin marcar = solo paso)";
  }
  const swLampsBWrap = document.getElementById("el-sw-lamps-b-wrap");
  const swLampsBEl = document.getElementById("el-sw-lamps-b");
  if (swLampsBWrap) swLampsBWrap.hidden = !isDobleCfg;
  if (swLampsBEl) {
    const ctrlB = new Set(curSw.lampsB || []);
    swLampsBEl.innerHTML = lamps
      .map((l, i) => `<label class="el-lamp-chip ${ctrlB.has(l.id) ? "is-on" : ""}"><input type="checkbox" value="${l.id}" ${ctrlB.has(l.id) ? "checked" : ""}>B${i + 1}</label>`)
      .join("");
    swLampsBEl.querySelectorAll("input[type='checkbox']").forEach((cb) => {
      cb.addEventListener("change", () => cb.parentElement.classList.toggle("is-on", cb.checked));
    });
  }
  if (swSummary && isDobleCfg) {
    const bLabels = lamps.map((l, i) => ((curSw.lampsB || []).includes(l.id) ? `B${i + 1}` : null)).filter(Boolean);
    swSummary.textContent += ` · Tecla 2 controla: ${bLabels.length ? bLabels.join(", ") : "ninguna"}`;
  }
  if (face2d.open && !face2d.drag) renderFace2D();
}

// ============================================================================
// INTERACTIVE 2D FACE EDITOR (Wall Elevation & Ceiling Plan synced LIVE with 3D)
// ============================================================================
const WALL_LABELS = {
  north: "Pared Norte (fondo)",
  south: "Pared Sur (frente)",
  east: "Pared Este (der.)",
  west: "Pared Oeste (izq.)",
};

const face2d = {
  open: false,
  kind: "wall", // "wall" | "ceiling"
  wall: "east",
  floor: 1,
  mode: "drag", // "drag" | "add-conmutacion" | "add-simple" | "add-cruzamiento" | "add-doble" | "add-lamp" | "link"
  selectedId: null,
  linkFrom: null,
  drag: null,
};

function wallLength2D(wall) {
  return wall === "east" || wall === "west" ? roomSize.d : roomSize.w;
}

function worldXZToWallU(x, z, wall) {
  const W = roomSize.w;
  const D = roomSize.d;
  if (wall === "north") return x + W / 2;
  if (wall === "south") return W / 2 - x;
  if (wall === "east") return z + D / 2;
  return D / 2 - z; // west
}

function wallUToWorldXZ(u, wall) {
  const W = roomSize.w;
  const D = roomSize.d;
  if (wall === "north") return { x: -W / 2 + u, z: -D / 2 + 0.042 };
  if (wall === "south") return { x: W / 2 - u, z: D / 2 - 0.042 };
  if (wall === "east") return { x: W / 2 - 0.042, z: -D / 2 + u };
  return { x: -W / 2 + 0.042, z: D / 2 - u }; // west
}

function snapM(val, step = 0.05) {
  return Math.round(val / step) * step;
}

function openFace2D(opts = {}) {
  const floors = Math.max(1, Math.min(4, Math.round(roomSize.floors || 1)));
  if (opts.kind) face2d.kind = opts.kind;
  if (opts.wall) face2d.wall = opts.wall;
  if (opts.floor != null) face2d.floor = Math.max(1, Math.min(floors, Math.round(Number(opts.floor) || 1)));
  if (opts.selectedId !== undefined) face2d.selectedId = opts.selectedId;
  face2d.mode = "drag";
  face2d.linkFrom = null;
  face2d.open = true;

  // Highlight the corresponding wall/ceiling in 3D so user always knows which face they are editing!
  if (face2d.kind === "wall") {
    selectedRoomPart = {
      partId: `wall-${face2d.wall}-${face2d.floor}`,
      label: `${WALL_LABELS[face2d.wall] || face2d.wall} · Piso ${face2d.floor}`,
      floor: face2d.floor,
      kind: "wall",
      wall: face2d.wall,
    };
  } else {
    selectedRoomPart = {
      partId: face2d.floor >= floors ? "roof" : `floor-${face2d.floor + 1}`,
      label: `Techo Piso ${face2d.floor}`,
      floor: face2d.floor,
      kind: "ceiling",
      wall: null,
    };
  }

  const panel = document.getElementById("view3d-face2d");
  if (panel) panel.hidden = false;
  const topBtn = document.getElementById("view3d-face2d-btn");
  if (topBtn) topBtn.setAttribute("aria-pressed", "true");

  buildRoom();
  renderFace2D();
  requestAnimationFrame(resize3D);
}

function closeFace2D() {
  face2d.open = false;
  face2d.drag = null;
  const panel = document.getElementById("view3d-face2d");
  if (panel) panel.hidden = true;
  const topBtn = document.getElementById("view3d-face2d-btn");
  if (topBtn) topBtn.setAttribute("aria-pressed", "false");
  requestAnimationFrame(resize3D);
}

function getFace2DGeometry() {
  const svgW = 420;
  const svgH = 290;
  const padL = 38;
  const padR = 18;
  const padT = 26;
  const padB = 30;
  const availW = svgW - padL - padR;
  const availH = svgH - padT - padB;
  const realW = face2d.kind === "wall" ? wallLength2D(face2d.wall) : roomSize.w;
  const realH = face2d.kind === "wall" ? roomSize.h : roomSize.d;
  const scale = Math.min(availW / realW, availH / realH);
  const drawW = realW * scale;
  const drawH = realH * scale;
  const ox = padL + (availW - drawW) / 2;
  const oy = padT + (availH - drawH) / 2;
  return { svgW, svgH, ox, oy, drawW, drawH, realW, realH, scale };
}

function renderFace2D() {
  if (!face2d.open || !window.Hogar) return;
  const state = window.Hogar.getState3D();
  const floors = Math.max(1, Math.min(4, Math.round(roomSize.floors || 1)));
  if (face2d.floor > floors) face2d.floor = floors;

  const titleEl = document.getElementById("f2d-title");
  const subEl = document.getElementById("f2d-sub");
  const flSel = document.getElementById("f2d-floor");
  const faceSel = document.getElementById("f2d-face");
  const toolbarEl = document.getElementById("f2d-toolbar");
  const svg = document.getElementById("f2d-svg");
  const coordsEl = document.getElementById("f2d-coords");

  if (!svg) return;

  if (flSel) {
    flSel.innerHTML = Array.from({ length: floors }, (_, i) => `<option value="${i + 1}">Piso ${i + 1}</option>`).join("");
    flSel.value = String(face2d.floor);
  }
  if (faceSel) {
    faceSel.value = face2d.kind === "wall" ? `wall:${face2d.wall}` : "ceiling";
  }

  if (face2d.kind === "wall") {
    if (titleEl) titleEl.textContent = `${WALL_LABELS[face2d.wall] || face2d.wall} · Piso ${face2d.floor}`;
    if (subEl) subEl.textContent = "Arrastra interruptores o llave en el plano 2D · se mueve en vivo en 3D";
  } else {
    if (titleEl) titleEl.textContent = `Techo Piso ${face2d.floor} (plano superior 2D)`;
    if (subEl) subEl.textContent = "Agrega o arrastra borneras B y tiende tubos PVC · sincronizado en vivo con 3D";
  }

  // Toolbar buttons
  if (toolbarEl) {
    if (face2d.kind === "wall") {
      toolbarEl.innerHTML =
        `<button type="button" data-f2d-mode="drag" class="${face2d.mode === "drag" ? "is-active" : ""}">Mover / Elegir</button>` +
        `<button type="button" data-f2d-mode="add-conmutacion" class="${face2d.mode === "add-conmutacion" ? "is-active" : ""}">+ Conmutador</button>` +
        `<button type="button" data-f2d-mode="add-simple" class="${face2d.mode === "add-simple" ? "is-active" : ""}">+ Simple</button>` +
        `<button type="button" data-f2d-mode="add-doble" class="${face2d.mode === "add-doble" ? "is-active" : ""}">+ Doble</button>` +
        `<button type="button" data-f2d-mode="add-cruzamiento" class="${face2d.mode === "add-cruzamiento" ? "is-active" : ""}">+ Cruzamiento</button>` +
        `<button type="button" data-f2d-act="move-panel">Ubicar Llave aquí</button>`;
    } else {
      toolbarEl.innerHTML =
        `<button type="button" data-f2d-mode="drag" class="${face2d.mode === "drag" ? "is-active" : ""}">Mover / Elegir</button>` +
        `<button type="button" data-f2d-mode="add-lamp" class="${face2d.mode === "add-lamp" ? "is-active" : ""}">+ Bornera / Foco</button>` +
        `<button type="button" data-f2d-mode="link" class="${face2d.mode === "link" ? "is-active" : ""}">Unir tubo PVC</button>`;
    }
    toolbarEl.querySelectorAll("[data-f2d-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        face2d.mode = btn.dataset.f2dMode;
        face2d.linkFrom = null;
        renderFace2D();
      });
    });
    toolbarEl.querySelector("[data-f2d-act='move-panel']")?.addEventListener("click", () => {
      const midU = wallLength2D(face2d.wall) * 0.2;
      const xz = wallUToWorldXZ(midU, face2d.wall);
      window.Hogar.setPanel3D({ floor: face2d.floor, wall: face2d.wall, x: xz.x, z: xz.z, yOffset: 1.5 });
      face2d.selectedId = "panel";
      rebuildCircuit();
      renderFace2D();
    });
  }

  const g = getFace2DGeometry();
  const { ox, oy, drawW, drawH, realW, realH, scale } = g;
  const lamps = state.pieces.filter((p) => p.kind === "lamp");
  const switches = state.pieces.filter((p) => p.kind === "switch");
  const links = state.links || [];
  const p3 = state.panel3d || { floor: 1, wall: "west", x: -roomSize.w / 2, z: -roomSize.d * 0.24, yOffset: 1.55 };

  const out = [];
  // Blueprint rectangle + background
  out.push(`<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="#0f172a" stroke="#60a5fa" stroke-width="1.6" rx="3"/>`);

  // Grid every 0.5m + meter labels
  for (let m = 0; m <= realW + 0.001; m += 0.5) {
    const px = ox + m * scale;
    const major = Math.abs(m - Math.round(m)) < 0.01;
    out.push(`<line x1="${px}" y1="${oy}" x2="${px}" y2="${oy + drawH}" stroke="${major ? "#1e3a5f" : "#16243b"}" stroke-width="${major ? 1 : 0.6}"/>`);
    if (major && m <= realW) {
      out.push(`<text x="${px}" y="${oy + drawH + 14}" fill="#94a3b8" font-size="9" text-anchor="middle">${m.toFixed(0)}m</text>`);
    }
  }
  for (let m = 0; m <= realH + 0.001; m += 0.5) {
    const py = face2d.kind === "wall" ? oy + drawH - m * scale : oy + m * scale;
    const major = Math.abs(m - Math.round(m)) < 0.01;
    out.push(`<line x1="${ox}" y1="${py}" x2="${ox + drawW}" y2="${py}" stroke="${major ? "#1e3a5f" : "#16243b"}" stroke-width="${major ? 1 : 0.6}"/>`);
    if (major && m <= realH) {
      out.push(`<text x="${ox - 6}" y="${py + 3}" fill="#94a3b8" font-size="9" text-anchor="end">${m.toFixed(0)}m</text>`);
    }
  }

  if (face2d.kind === "wall") {
    // Wall edge orientation labels
    const leftEdge = face2d.wall === "east" ? "Norte (fondo)" : face2d.wall === "west" ? "Sur (frente)" : face2d.wall === "north" ? "Oeste (izq.)" : "Este (der.)";
    const rightEdge = face2d.wall === "east" ? "Sur (frente)" : face2d.wall === "west" ? "Norte (fondo)" : face2d.wall === "north" ? "Este (der.)" : "Oeste (izq.)";
    out.push(`<text x="${ox}" y="${oy - 8}" fill="#93c5fd" font-size="9.5" font-weight="600">← ${leftEdge}</text>`);
    out.push(`<text x="${ox + drawW}" y="${oy - 8}" fill="#93c5fd" font-size="9.5" font-weight="600" text-anchor="end">${rightEdge} →</text>`);
    out.push(`<text x="${ox + drawW / 2}" y="${oy - 8}" fill="#64748b" font-size="9" text-anchor="middle">TECHO P${face2d.floor} (${roomSize.h} m)</text>`);

    // 1.18m standard switch height dashed reference line
    const yStd = oy + drawH - 1.18 * scale;
    out.push(`<line x1="${ox}" y1="${yStd}" x2="${ox + drawW}" y2="${yStd}" stroke="#f59e0b" stroke-dasharray="4 4" stroke-width="1" opacity="0.55"/>`);
    out.push(`<text x="${ox + 4}" y="${yStd - 3}" fill="#fbbf24" font-size="8.5" opacity="0.8">1.18 m altura interruptor</text>`);

    // Staircase side silhouette if stairs exist on this floor along this wall!
    archItems
      .filter((it) => isStairsKind(it.kind) && Math.round((Number(it.y) || 0) / roomSize.h) + 1 === face2d.floor)
      .forEach((st) => {
        const corners = getFootprintCorners(st, 0);
        const us = corners.map((c) => worldXZToWallU(c.x, c.z, face2d.wall));
        const uMin = Math.max(0, Math.min(...us));
        const uMax = Math.min(realW, Math.max(...us));
        const steps = Math.max(4, Number(st.steps) || 12);
        // Determine climb direction along wall U
        const topLocal = { x: 0, z: (Number(st.d) || 3) / 2 };
        const cR = Math.cos(Number(st.rot) || 0);
        const sR = Math.sin(Number(st.rot) || 0);
        const topWorld = { x: (Number(st.x) || 0) + topLocal.z * sR, z: (Number(st.z) || 0) + topLocal.z * cR };
        const topU = worldXZToWallU(topWorld.x, topWorld.z, face2d.wall);
        const climbsLeft = Math.abs(topU - uMin) < Math.abs(topU - uMax);
        const pts = [];
        for (let s = 0; s < steps; s++) {
          const t0 = s / steps;
          const t1 = (s + 1) / steps;
          const uA = climbsLeft ? uMax - (uMax - uMin) * t0 : uMin + (uMax - uMin) * t0;
          const uB = climbsLeft ? uMax - (uMax - uMin) * t1 : uMin + (uMax - uMin) * t1;
          const yStep = ((s + 1) / steps) * (Number(st.h) || roomSize.h);
          pts.push(`${ox + uA * scale},${oy + drawH - ((s / steps) * (Number(st.h) || roomSize.h)) * scale}`);
          pts.push(`${ox + uA * scale},${oy + drawH - yStep * scale}`);
          pts.push(`${ox + uB * scale},${oy + drawH - yStep * scale}`);
        }
        pts.push(`${ox + (climbsLeft ? uMin : uMax) * scale},${oy + drawH}`);
        pts.push(`${ox + (climbsLeft ? uMax : uMin) * scale},${oy + drawH}`);
        out.push(`<polygon points="${pts.join(" ")}" fill="rgba(148,163,184,0.14)" stroke="rgba(148,163,184,0.38)" stroke-width="1"/>`);
        out.push(`<text x="${ox + ((uMin + uMax) / 2) * scale}" y="${oy + drawH - 12}" fill="#94a3b8" font-size="9" text-anchor="middle">Escalera (referencia)</text>`);
      });

    // Projected ceiling lamps on this floor along the top ceiling bar (also draggable horizontally!)
    lamps.forEach((l, idx) => {
      const lFl = (l.pos3d && l.pos3d.floor) || 1;
      if (lFl !== face2d.floor) return;
      const wp = lampPosMap[l.id];
      if (!wp) return;
      const u = Math.max(0.25, Math.min(realW - 0.25, worldXZToWallU(wp.x, wp.z, face2d.wall)));
      const px = ox + u * scale;
      const isSel = face2d.selectedId === l.id;
      out.push(
        `<g class="f2d-draggable" data-f2d-drag="${l.id}" data-f2d-kind="lamp-wall" data-f2d-floor="${lFl}">` +
          `<circle cx="${px}" cy="${oy + 4}" r="8" fill="${l.lit ? "#facc15" : "#334155"}" stroke="${isSel ? "#60a5fa" : "#e2e8f0"}" stroke-width="${isSel ? 2.4 : 1.3}"/>` +
          `<text x="${px}" y="${oy + 19}" fill="#fde68a" font-size="8.5" font-weight="700" text-anchor="middle">B${idx + 1}</text>` +
          `</g>`
      );
    });

    // Breaker panel if on this wall & floor
    const pFl = Math.max(1, Math.min(floors, Math.round(Number(p3.floor) || 1)));
    const pWall = p3.wall || "west";
    if (pFl === face2d.floor && pWall === face2d.wall) {
      const u = Math.max(0.35, Math.min(realW - 0.35, worldXZToWallU(p3.x != null ? p3.x : 0, p3.z != null ? p3.z : -roomSize.d * 0.24, pWall)));
      const v = Math.max(0.3, Math.min(realH - 0.35, Number(p3.yOffset) || 1.5));
      const px = ox + u * scale;
      const py = oy + drawH - v * scale;
      const isSel = face2d.selectedId === "panel";
      // Vertical PVC conduit line up to ceiling
      out.push(`<line x1="${px}" y1="${oy}" x2="${px}" y2="${py - 18}" stroke="#cbd5e1" stroke-width="3" stroke-dasharray="5 2" opacity="0.65"/>`);
      out.push(
        `<g class="f2d-draggable" data-f2d-drag="panel">` +
          `<rect x="${px - 17}" y="${py - 22}" width="34" height="44" rx="4" fill="#1e293b" stroke="${isSel ? "#60a5fa" : state.breakerClosed ? "#22c55e" : "#ef4444"}" stroke-width="${isSel ? 2.6 : 1.8}"/>` +
          `<rect x="${px - 5}" y="${py - 7}" width="10" height="14" rx="2" fill="${state.breakerClosed ? "#16a34a" : "#dc2626"}"/>` +
          `<text x="${px}" y="${py + 33}" fill="#86efac" font-size="9" font-weight="700" text-anchor="middle">Llave (${u.toFixed(2)}m)</text>` +
          `</g>`
      );
    }

    // Switches on this wall & floor
    switches.forEach((sw) => {
      const swFl = (sw.pos3d && sw.pos3d.floor) || 1;
      const swWall = (sw.pos3d && sw.pos3d.wall) || "north";
      if (swFl !== face2d.floor || swWall !== face2d.wall) return;
      const wp = switchPosMapGlobal[sw.id];
      const uRaw = wp ? worldXZToWallU(wp.x, wp.z, swWall) : worldXZToWallU(sw.pos3d?.x || 0, sw.pos3d?.z || 0, swWall);
      const u = Math.max(0.35, Math.min(realW - 0.35, uRaw));
      const v = Math.max(0.25, Math.min(realH - 0.3, Number(sw.pos3d?.yOffset ?? sw.pos3d?.y ?? 1.18)));
      const px = ox + u * scale;
      const py = oy + drawH - v * scale;
      const isSel = face2d.selectedId === sw.id;
      const active = sw.type === "simple" || sw.type === "doble" ? sw.on : sw.pos === 1;
      // Vertical PVC drop line to ceiling
      out.push(`<line x1="${px}" y1="${oy}" x2="${px}" y2="${py - 16}" stroke="#38bdf8" stroke-width="2.5" opacity="0.7"/>`);
      out.push(
        `<g class="f2d-draggable" data-f2d-drag="${sw.id}">` +
          `<rect x="${px - 13}" y="${py - 18}" width="26" height="36" rx="4" fill="#f8fafc" stroke="${isSel ? "#3b82f6" : "#475569"}" stroke-width="${isSel ? 3 : 1.6}"/>` +
          `<rect x="${px - 5}" y="${py - 8}" width="10" height="16" rx="2" fill="${active ? "#2563eb" : "#64748b"}"/>` +
          `<text x="${px}" y="${py + 29}" fill="#f8fafc" font-size="9" font-weight="700" text-anchor="middle">${sw.title}</text>` +
          `<text x="${px}" y="${py + 39}" fill="#93c5fd" font-size="8" text-anchor="middle">${u.toFixed(2)}m · h=${v.toFixed(2)}m</text>` +
          `</g>`
      );
    });
  } else {
    // CEILING TOP-DOWN PLAN (Piso F)
    out.push(`<text x="${ox + drawW / 2}" y="${oy - 8}" fill="#93c5fd" font-size="9.5" font-weight="600" text-anchor="middle">Norte (fondo)</text>`);
    out.push(`<text x="${ox + drawW / 2}" y="${oy + drawH + 24}" fill="#64748b" font-size="9" text-anchor="middle">Sur (frente / entrada)</text>`);
    out.push(`<text x="${ox + drawW + 4}" y="${oy + drawH / 2}" fill="#93c5fd" font-size="8.5" writing-mode="tb">Este (der.)</text>`);

    // Draw real lot polygon outline + edge lengths in meters if non-rectangular (L, L-inv, U, Hex, Trap, Custom)
    if (((roomSize && roomSize.shape) || "rect") !== "rect") {
      const lotPoly = getRoomPolygon(roomSize.w, roomSize.d);
      const polyPts = lotPoly
        .map((p) => `${ox + (p.x + roomSize.w / 2) * scale},${oy + (p.z + roomSize.d / 2) * scale}`)
        .join(" ");
      out.push(`<polygon points="${polyPts}" fill="rgba(59,130,246,0.14)" stroke="#60a5fa" stroke-width="2"/>`);
      if (roomSize.shape === "L" || roomSize.shape === "L-inv") {
        const fw = Number(roomSize.lFrontW) || 6;
        const fd = Number(roomSize.lFrontD) || 6;
        const bw = Number(roomSize.lBackW) || 10;
        const bd = Number(roomSize.lBackD) || 4;
        const splitY = oy + bd * scale;
        const xA = roomSize.shape === "L" ? ox : ox + (roomSize.w - Math.min(fw, bw)) * scale;
        const xB = roomSize.shape === "L" ? ox + Math.min(fw, bw) * scale : ox + roomSize.w * scale;
        out.push(`<line x1="${xA}" y1="${splitY}" x2="${xB}" y2="${splitY}" stroke="#38bdf8" stroke-dasharray="4 3" stroke-width="1.1" opacity="0.7"/>`);
        const backCx = roomSize.shape === "L" ? ox + (bw / 2) * scale : ox + (roomSize.w - bw / 2) * scale;
        const frontCx = roomSize.shape === "L" ? ox + (fw / 2) * scale : ox + (roomSize.w - fw / 2) * scale;
        out.push(`<text x="${backCx}" y="${oy + (bd / 2) * scale}" fill="#bfdbfe" font-size="9" font-weight="600" text-anchor="middle" opacity="0.85">Al fondo (${bw}×${bd} m)</text>`);
        out.push(`<text x="${frontCx}" y="${oy + (bd + fd / 2) * scale}" fill="#bfdbfe" font-size="9" font-weight="600" text-anchor="middle" opacity="0.85">Adelante (${fw}×${fd} m)</text>`);
      }
      lotPoly.forEach((p0, i) => {
        const p1 = lotPoly[(i + 1) % lotPoly.length];
        const edgeLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        if (edgeLen < 0.4) return;
        const mx = ox + ((p0.x + p1.x) / 2 + roomSize.w / 2) * scale;
        const my = oy + ((p0.z + p1.z) / 2 + roomSize.d / 2) * scale;
        out.push(`<text x="${mx}" y="${my - 3}" fill="#93c5fd" font-size="8.5" font-weight="700" text-anchor="middle">${edgeLen.toFixed(1)}m</text>`);
      });
    }

    // Show staircases & stairwell hole on this ceiling slab
    const slabY = face2d.floor * roomSize.h;
    archItems
      .filter((it) => isStairsKind(it.kind))
      .forEach((st) => {
        const y0 = Number(st.y) || 0;
        const y1 = y0 + (Number(st.h) || 0);
        if (y0 < slabY - 0.1 && y1 >= slabY - 0.45) {
          const allC = getFootprintCorners(st, 0).map((p) => `${ox + (p.x + roomSize.w / 2) * scale},${oy + (p.z + roomSize.d / 2) * scale}`);
          out.push(`<polygon points="${allC.join(" ")}" fill="rgba(148,163,184,0.16)" stroke="#94a3b8" stroke-width="1"/>`);
          const holeC = getStairHoleCorners(st, 0.04).map((p) => `${ox + (p.x + roomSize.w / 2) * scale},${oy + (p.z + roomSize.d / 2) * scale}`);
          out.push(`<polygon points="${holeC.join(" ")}" fill="rgba(239,68,68,0.16)" stroke="#f87171" stroke-dasharray="4 3" stroke-width="1.4"/>`);
        }
      });

    // Helper: 2D ceiling position for any node (lamp, switch on perimeter, or panel)
    const nodePos2D = (id) => {
      if (id === "panel") {
        const px = p3.x != null ? p3.x : p3.wall === "east" ? roomSize.w / 2 : p3.wall === "west" ? -roomSize.w / 2 : 0;
        const pz = p3.z != null ? p3.z : p3.wall === "north" ? -roomSize.d / 2 : p3.wall === "south" ? roomSize.d / 2 : -roomSize.d * 0.24;
        return { x: ox + (px + roomSize.w / 2) * scale, y: oy + (pz + roomSize.d / 2) * scale, floor: p3.floor || 1 };
      }
      const lp = lampPosMap[id];
      if (lp) {
        const lObj = lamps.find((l) => l.id === id);
        return { x: ox + (lp.x + roomSize.w / 2) * scale, y: oy + (lp.z + roomSize.d / 2) * scale, floor: (lObj?.pos3d?.floor) || 1 };
      }
      const sp = switchPosMapGlobal[id];
      if (sp) {
        const sObj = switches.find((s) => s.id === id);
        return { x: ox + (sp.x + roomSize.w / 2) * scale, y: oy + (sp.z + roomSize.d / 2) * scale, floor: (sObj?.pos3d?.floor) || 1 };
      }
      return null;
    };

    // Draw PVC conduit links on this floor (dashed if crossing floors!)
    links.forEach(([a, b]) => {
      const pa = nodePos2D(a);
      const pb = nodePos2D(b);
      if (!pa || !pb) return;
      if (pa.floor !== face2d.floor && pb.floor !== face2d.floor) return;
      const cross = pa.floor !== pb.floor;
      out.push(`<line x1="${pa.x}" y1="${pa.y}" x2="${pb.x}" y2="${pb.y}" stroke="${cross ? "#f59e0b" : "#94a3b8"}" stroke-width="2.4" ${cross ? 'stroke-dasharray="5 3"' : ""} opacity="0.8"/>`);
    });

    // Draw panel marker on perimeter if on this floor
    if ((p3.floor || 1) === face2d.floor) {
      const pp = nodePos2D("panel");
      if (pp) {
        out.push(
          `<g data-f2d-node="panel" style="cursor:pointer">` +
            `<rect x="${pp.x - 10}" y="${pp.y - 10}" width="20" height="20" rx="3" fill="${state.breakerClosed ? "#16a34a" : "#dc2626"}" stroke="#fff" stroke-width="1.4"/>` +
            `<text x="${pp.x}" y="${pp.y - 13}" fill="#86efac" font-size="8.5" font-weight="700" text-anchor="middle">Llave</text>` +
            `</g>`
        );
      }
    }

    // Draw switch markers on perimeter if on this floor
    switches.forEach((sw) => {
      if (((sw.pos3d && sw.pos3d.floor) || 1) !== face2d.floor) return;
      const sp = nodePos2D(sw.id);
      if (!sp) return;
      out.push(
        `<g data-f2d-node="${sw.id}" style="cursor:pointer">` +
          `<rect x="${sp.x - 9}" y="${sp.y - 9}" width="18" height="18" rx="3" fill="#2563eb" stroke="#f8fafc" stroke-width="1.5"/>` +
          `<text x="${sp.x - 12}" y="${sp.y + 3}" fill="#bfdbfe" font-size="8.5" font-weight="700" text-anchor="end">${sw.title}</text>` +
          `</g>`
      );
    });

    // Draw ALL ceiling borneras draggable (active floor bold, other floors translucent — ALL movable!)
    lamps.forEach((l, idx) => {
      const lFl = (l.pos3d && l.pos3d.floor) || 1;
      const lp = lampPosMap[l.id];
      if (!lp) return;
      const px = ox + (lp.x + roomSize.w / 2) * scale;
      const py = oy + (lp.z + roomSize.d / 2) * scale;
      const isSel = face2d.selectedId === l.id || face2d.linkFrom === l.id;
      if (lFl !== face2d.floor) {
        // Other floor bornera: STILL draggable on its own floor, with clear floor badge!
        out.push(
          `<g class="f2d-draggable" data-f2d-drag="${l.id}" data-f2d-kind="lamp" data-f2d-floor="${lFl}" data-f2d-node="${l.id}" opacity="0.72">` +
            `<circle cx="${px}" cy="${py}" r="11.5" fill="#334155" stroke="${isSel ? "#60a5fa" : "#cbd5e1"}" stroke-dasharray="3 2" stroke-width="${isSel ? 2.6 : 1.5}"/>` +
            `<text x="${px}" y="${py + 3}" fill="#f8fafc" font-size="8" font-weight="700" text-anchor="middle">B${idx + 1}(P${lFl})</text>` +
            `</g>`
        );
        return;
      }
      out.push(
        `<g class="f2d-draggable" data-f2d-drag="${l.id}" data-f2d-kind="lamp" data-f2d-floor="${lFl}" data-f2d-node="${l.id}">` +
          `<circle cx="${px}" cy="${py}" r="13" fill="${l.lit ? "#eab308" : "#1e293b"}" stroke="${isSel ? "#60a5fa" : "#e2e8f0"}" stroke-width="${isSel ? 3 : 1.8}"/>` +
          `<text x="${px}" y="${py + 3.5}" fill="${l.lit ? "#0f172a" : "#f8fafc"}" font-size="9.5" font-weight="800" text-anchor="middle">B${idx + 1}</text>` +
          `</g>`
      );
    });
  }

  svg.innerHTML = out.join("");

  // Live hint bar
  if (coordsEl) {
    if (face2d.mode.startsWith("add-")) {
      const lbl = face2d.mode === "add-lamp" ? "una Bornera / Foco" : `un interruptor (${face2d.mode.replace("add-", "")})`;
      coordsEl.textContent = `Haz clic en cualquier punto del plano azul 2D para colocar ${lbl} en Piso ${face2d.floor}.`;
    } else if (face2d.mode === "link") {
      coordsEl.textContent = face2d.linkFrom
        ? `Origen fijado (${face2d.linkFrom}). Ahora haz clic en el destino para tender el tubo PVC.`
        : "Haz clic en el origen (Llave, B1..B4 o Interruptor) y luego en el destino para tender tubo PVC.";
    } else {
      coordsEl.textContent =
        face2d.kind === "wall"
          ? "Arrastra cualquier interruptor o la llave térmica dentro de la pared 2D. Clic en un elemento para configurarlo."
          : "Arrastra las borneras B1..B4 por el techo 2D. La zona roja punteada es el hueco abierto de la escalera.";
    }
  }

  renderFace2DInspector(state);
}

function renderFace2DInspector(state) {
  const insp = document.getElementById("f2d-inspector");
  if (!insp) return;
  if (!face2d.selectedId) {
    insp.hidden = true;
    return;
  }
  const lamps = state.pieces.filter((p) => p.kind === "lamp");
  const switches = state.pieces.filter((p) => p.kind === "switch");

  if (face2d.selectedId === "panel") {
    const p3 = state.panel3d || { floor: 1, wall: "west", yOffset: 1.5 };
    insp.hidden = false;
    insp.innerHTML =
      `<div class="f2d-insp-head"><strong>Llave térmica · Piso ${p3.floor || 1} (${p3.wall || "west"})</strong><span>${state.breakerClosed ? "CERRADA" : "ABIERTA"}</span></div>` +
      `<div class="f2d-insp-actions">` +
      `<button type="button" id="f2d-brk-toggle">${state.breakerClosed ? "Abrir llave térmica" : "Cerrar llave térmica"}</button>` +
      `</div>`;
    insp.querySelector("#f2d-brk-toggle")?.addEventListener("click", () => {
      window.Hogar.toggleBreaker3D();
      rebuildCircuit();
      renderFace2D();
    });
    return;
  }

  const piece = state.pieces.find((p) => p.id === face2d.selectedId);
  if (!piece) {
    face2d.selectedId = null;
    insp.hidden = true;
    return;
  }

  if (piece.kind === "lamp") {
    const idx = lamps.findIndex((l) => l.id === piece.id);
    const lFl = (piece.pos3d && piece.pos3d.floor) || 1;
    const totalFl = Math.max(1, Math.min(4, Math.round(roomSize.floors || 1)));
    const lp = lampPosMap[piece.id] || { x: 0, z: 0 };
    insp.hidden = false;
    insp.innerHTML =
      `<div class="f2d-insp-head"><strong>B${idx + 1} · ${piece.title}</strong><span>Techo Piso ${lFl}</span></div>` +
      (totalFl > 1
        ? `<div class="f2d-insp-grid"><label><span>Nivel (Piso)</span><select id="f2d-lamp-fl">` +
          Array.from({ length: totalFl }, (_, i) => i + 1)
            .map((f) => `<option value="${f}" ${f === lFl ? "selected" : ""}>Techo Piso ${f}</option>`)
            .join("") +
          `</select></label></div>`
        : "") +
      `<div class="f2d-insp-actions">` +
      `<button type="button" id="f2d-lamp-focus">Enfocar en 3D</button>` +
      `<button type="button" class="is-danger" id="f2d-piece-del">Quitar</button>` +
      `</div>`;
    insp.querySelector("#f2d-lamp-fl")?.addEventListener("change", (ev) => {
      ensureAllLampPos3D();
      const nextFl = Number(ev.target.value) || 1;
      window.Hogar.movePiece3D(piece.id, { x: Number(lp.x.toFixed(2)), z: Number(lp.z.toFixed(2)), floor: nextFl });
      face2d.floor = nextFl;
      rebuildCircuit();
      renderFace2D();
    });
    insp.querySelector("#f2d-lamp-focus")?.addEventListener("click", () => focusAboveLamp(piece.id));
    insp.querySelector("#f2d-piece-del")?.addEventListener("click", () => {
      window.Hogar.removePiece3D(piece.id);
      face2d.selectedId = null;
      if (selectedLampId === piece.id) selectedLampId = null;
      rebuildCircuit();
      renderFace2D();
      updateTopActions();
    });
    return;
  }

  // Switch quick inline configuration!
  const links = state.links || [];
  const linkedLampId = links
    .map((p) => (p[0] === piece.id ? p[1] : p[1] === piece.id ? p[0] : null))
    .find((id) => lamps.some((l) => l.id === id));
  const others = switches.filter((s) => s.id !== piece.id && s.role !== "cruzamiento");
  const controlled = new Set(piece.type === "conmutacion" ? piece.commuteLamps || [] : piece.lampsA || []);

  insp.hidden = false;
  insp.innerHTML =
    `<div class="f2d-insp-head"><strong>${piece.title}</strong><span>Piso ${(piece.pos3d && piece.pos3d.floor) || 1} · ${(piece.pos3d && piece.pos3d.wall) || "north"}</span></div>` +
    `<div class="f2d-insp-grid">` +
    `<label><span>Conexión</span><select id="f2d-i-type">` +
    `<option value="conmutacion" ${piece.type === "conmutacion" && piece.role !== "cruzamiento" ? "selected" : ""}>Conmutada</option>` +
    `<option value="simple" ${piece.type === "simple" ? "selected" : ""}>Simple</option>` +
    `<option value="cruzamiento" ${piece.role === "cruzamiento" ? "selected" : ""}>Cruzamiento</option>` +
    `<option value="doble" ${piece.type === "doble" ? "selected" : ""}>Doble</option>` +
    `</select></label>` +
    `<label><span>Sale de bornera</span><select id="f2d-i-exit"><option value="">(Sin conectar)</option>` +
    lamps.map((l, i) => `<option value="${l.id}" ${linkedLampId === l.id ? "selected" : ""}>B${i + 1} · ${l.title}</option>`).join("") +
    `</select></label>` +
    `<label><span>Emparejar con</span><select id="f2d-i-pair"><option value="">(Ninguno)</option>` +
    others.map((s) => `<option value="${s.id}" ${piece.pair === s.id ? "selected" : ""}>${s.title}</option>`).join("") +
    `</select></label>` +
    `<label><span>Tecla</span><button type="button" id="f2d-i-toggle" style="padding:5px;border-radius:6px;background:#1e293b;color:#f8fafc;border:1px solid #475569;cursor:pointer">Probar tecla (${piece.type === "conmutacion" ? "POS " + piece.pos : piece.on ? "ON" : "OFF"})</button></label>` +
    `</div>` +
    (piece.type === "doble" ? `<div class="f2d-insp-head" style="margin-top:6px"><strong>Tecla 1 (L1/C1) · focos</strong></div>` : "") +
    `<div class="el-lamp-checks" id="f2d-i-lamps">` +
    lamps
      .map((l, i) => {
        const on = controlled.has(l.id);
        return `<label class="el-lamp-chip ${on ? "is-on" : ""}"><input type="checkbox" value="${l.id}" ${on ? "checked" : ""}>B${i + 1}</label>`;
      })
      .join("") +
    `</div>` +
    (piece.type === "doble"
      ? `<div class="f2d-insp-head" style="margin-top:6px"><strong>Tecla 2 (L2/C2) · focos</strong><span>${piece.onB ? "ON" : "OFF"}</span></div>` +
        `<div class="el-lamp-checks" id="f2d-i-lamps-b">` +
        lamps
          .map((l, i) => {
            const on = (piece.lampsB || []).indexOf(l.id) >= 0;
            return `<label class="el-lamp-chip ${on ? "is-on" : ""}"><input type="checkbox" value="${l.id}" ${on ? "checked" : ""}>B${i + 1}</label>`;
          })
          .join("") +
        `</div>` +
        `<div class="f2d-insp-actions"><button type="button" id="f2d-i-toggle2">Probar tecla 2 (${piece.onB ? "ON" : "OFF"})</button></div>`
      : "") +
    `<div class="f2d-insp-actions">` +
    `<button type="button" id="f2d-i-apply">Aplicar conexión</button>` +
    `<button type="button" class="is-danger" id="f2d-i-del">Quitar</button>` +
    `</div>`;

  insp.querySelectorAll("#f2d-i-lamps input").forEach((cb) => {
    cb.addEventListener("change", () => cb.parentElement.classList.toggle("is-on", cb.checked));
  });
  insp.querySelector("#f2d-i-toggle")?.addEventListener("click", () => {
    window.Hogar.toggleSwitch3D(piece.id);
    rebuildCircuit();
    renderFace2D();
  });
  insp.querySelector("#f2d-i-toggle2")?.addEventListener("click", () => {
    window.Hogar.toggleSwitch3D(piece.id, 2);
    rebuildCircuit();
    renderFace2D();
  });
  insp.querySelector("#f2d-i-apply")?.addEventListener("click", () => {
    const type = insp.querySelector("#f2d-i-type").value;
    const exitLampId = insp.querySelector("#f2d-i-exit").value;
    const pairId = insp.querySelector("#f2d-i-pair").value;
    const commuteLamps = Array.from(insp.querySelectorAll("#f2d-i-lamps input:checked")).map((cb) => cb.value);
    window.Hogar.configureSwitch3D(piece.id, {
      type,
      wall: face2d.kind === "wall" ? face2d.wall : (piece.pos3d && piece.pos3d.wall) || "north",
      floor: (piece.pos3d && piece.pos3d.floor) || face2d.floor,
      exitLampId,
      pairId,
      commuteLamps,
      lampsA: commuteLamps,
      lampsB:
        type === "doble"
          ? Array.from(insp.querySelectorAll("#f2d-i-lamps-b input:checked")).map((cb) => cb.value)
          : undefined,
    });
    rebuildCircuit();
    renderFace2D();
  });
  insp.querySelector("#f2d-i-del")?.addEventListener("click", () => {
    window.Hogar.removePiece3D(piece.id);
    face2d.selectedId = null;
    rebuildCircuit();
    renderFace2D();
  });
}

function initFace2DEvents() {
  const svg = document.getElementById("f2d-svg");
  const closeBtn = document.getElementById("f2d-close");
  const flSel = document.getElementById("f2d-floor");
  const faceSel = document.getElementById("f2d-face");
  const topBtn = document.getElementById("view3d-face2d-btn");

  if (topBtn) {
    topBtn.addEventListener("click", () => {
      if (face2d.open) closeFace2D();
      else {
        const fl = (selectedRoomPart && selectedRoomPart.floor) || Math.min(roomSize.floors || 1, 2);
        const wall = (selectedRoomPart && selectedRoomPart.wall) || "east";
        openFace2D({ kind: selectedRoomPart && selectedRoomPart.kind === "ceiling" ? "ceiling" : "wall", wall, floor: fl });
      }
    });
  }
  if (closeBtn) closeBtn.addEventListener("click", closeFace2D);
  if (flSel) {
    flSel.addEventListener("change", () => {
      openFace2D({ floor: Number(flSel.value) || 1 });
    });
  }
  if (faceSel) {
    faceSel.addEventListener("change", () => {
      const val = faceSel.value;
      if (val === "ceiling") openFace2D({ kind: "ceiling" });
      else openFace2D({ kind: "wall", wall: val.replace("wall:", "") });
    });
  }
  if (!svg) return;

  const clientToUV = (e) => {
    const rect = svg.getBoundingClientRect();
    const g = getFace2DGeometry();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * g.svgW;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * g.svgH;
    const u = (sx - g.ox) / g.scale;
    const v = face2d.kind === "wall" ? (g.oy + g.drawH - sy) / g.scale : (sy - g.oy) / g.scale;
    return { u, v, g };
  };

  svg.addEventListener("pointerdown", (e) => {
    if (!window.Hogar) return;
    const { u, v, g } = clientToUV(e);

    // Link mode on ceiling plan
    if (face2d.mode === "link") {
      const nodeEl = e.target.closest("[data-f2d-node]");
      if (!nodeEl) return;
      const nid = nodeEl.dataset.f2dNode;
      if (!face2d.linkFrom) {
        face2d.linkFrom = nid;
        renderFace2D();
      } else if (face2d.linkFrom !== nid) {
        window.Hogar.addLink3D(face2d.linkFrom, nid);
        face2d.linkFrom = null;
        rebuildCircuit();
        renderFace2D();
      }
      return;
    }

    // Add mode: click anywhere inside the 2D blueprint rectangle!
    if (face2d.mode.startsWith("add-")) {
      if (u < 0 || u > g.realW || v < 0 || v > g.realH) return;
      if (face2d.mode === "add-lamp" && face2d.kind === "ceiling") {
        const cx = snapM(Math.max(-roomSize.w / 2 + 0.45, Math.min(roomSize.w / 2 - 0.45, -roomSize.w / 2 + u)));
        const cz = snapM(Math.max(-roomSize.d / 2 + 0.45, Math.min(roomSize.d / 2 - 0.45, -roomSize.d / 2 + v)));
        const res = window.Hogar.addLamp3D({ x3d: cx, z3d: cz, floor: face2d.floor });
        face2d.selectedId = res && res.id ? res.id : null;
        face2d.mode = "drag";
        rebuildCircuit();
        renderFace2D();
        return;
      }
      if (face2d.kind === "wall") {
        const swType = face2d.mode.replace("add-", "");
        const cu = snapM(Math.max(0.35, Math.min(g.realW - 0.35, u)));
        let cv = snapM(Math.max(0.3, Math.min(g.realH - 0.35, v)));
        if (Math.abs(cv - 1.18) <= 0.08) cv = 1.18;
        const xz = wallUToWorldXZ(cu, face2d.wall);
        const res = window.Hogar.addSwitch3D({
          type: swType,
          wall: face2d.wall,
          floor: face2d.floor,
          x3d: xz.x,
          z3d: xz.z,
          yOffset: cv,
        });
        face2d.selectedId = res && res.id ? res.id : null;
        if (res && res.id) activeSwCfgId = res.id;
        face2d.mode = "drag";
        rebuildCircuit();
        renderFace2D();
        return;
      }
    }

    // Drag mode: grab any draggable switch, panel, or ceiling bornera (on ANY floor!)
    const dragEl = e.target.closest("[data-f2d-drag]");
    if (dragEl) {
      const id = dragEl.dataset.f2dDrag;
      const dKind = dragEl.dataset.f2dKind || (face2d.kind === "ceiling" ? "lamp" : "switch");
      const dFloor = Number(dragEl.dataset.f2dFloor) || face2d.floor;
      if (dKind === "lamp" || dKind === "lamp-wall") {
        ensureAllLampPos3D();
        selectedLampId = id;
        selectedArchId = null;
      } else if (id !== "panel") {
        activeSwCfgId = id;
      }
      face2d.selectedId = id;
      face2d.drag = { id, kind: dKind, floor: dFloor, pointerId: e.pointerId };
      try {
        svg.setPointerCapture(e.pointerId);
      } catch (_) {}
      renderFace2D();
      if (!face2d.open) updateTopActions();
    } else {
      face2d.selectedId = null;
      renderFace2D();
    }
  });

  svg.addEventListener("pointermove", (e) => {
    if (!face2d.drag || !window.Hogar) return;
    const { u, v, g } = clientToUV(e);
    const coordsEl = document.getElementById("f2d-coords");

    if (face2d.drag.kind === "lamp-wall") {
      // Dragging a ceiling bornera horizontally along the active wall's axis!
      const cu = snapM(Math.max(0.45, Math.min(g.realW - 0.45, u)));
      const cur = lampPosMap[face2d.drag.id] || { x: 0, z: 0 };
      const xzWall = wallUToWorldXZ(cu, face2d.wall);
      const nx = face2d.wall === "north" || face2d.wall === "south" ? xzWall.x : cur.x;
      const nz = face2d.wall === "east" || face2d.wall === "west" ? xzWall.z : cur.z;
      window.Hogar.movePiece3D(face2d.drag.id, { x: Number(nx.toFixed(2)), z: Number(nz.toFixed(2)), floor: face2d.drag.floor }, { silent: true });
      if (coordsEl) coordsEl.textContent = `Moviendo bornera en techo Piso ${face2d.drag.floor} · Posición: ${cu.toFixed(2)} m`;
    } else if (face2d.kind === "wall") {
      const cu = snapM(Math.max(0.35, Math.min(g.realW - 0.35, u)));
      let cv = snapM(Math.max(0.25, Math.min(g.realH - 0.35, v)));
      if (Math.abs(cv - 1.18) <= 0.06) cv = 1.18;
      const xz = wallUToWorldXZ(cu, face2d.wall);
      if (face2d.drag.id === "panel") {
        window.Hogar.setPanel3D({ floor: face2d.floor, wall: face2d.wall, x: xz.x, z: xz.z, yOffset: cv }, { silent: true });
      } else {
        window.Hogar.movePiece3D(face2d.drag.id, { x: xz.x, z: xz.z, yOffset: cv, wall: face2d.wall, floor: face2d.floor }, { silent: true });
      }
      if (coordsEl) coordsEl.textContent = `Moviendo en vivo · Posición horizontal: ${cu.toFixed(2)} m · Altura desde piso: ${cv.toFixed(2)} m`;
    } else {
      const cx = snapM(Math.max(-roomSize.w / 2 + 0.45, Math.min(roomSize.w / 2 - 0.45, -roomSize.w / 2 + u)));
      const cz = snapM(Math.max(-roomSize.d / 2 + 0.45, Math.min(roomSize.d / 2 - 0.45, -roomSize.d / 2 + v)));
      const targetFl = face2d.drag.floor || face2d.floor;
      window.Hogar.movePiece3D(face2d.drag.id, { x: cx, z: cz, floor: targetFl }, { silent: true });
      if (coordsEl) coordsEl.textContent = `Moviendo bornera en techo Piso ${targetFl} · X=${(cx + roomSize.w / 2).toFixed(2)} m · Z=${(cz + roomSize.d / 2).toFixed(2)} m`;
    }
    rebuildCircuit();
    renderFace2D();
    if (!face2d.open) updateTopActions();
  });

  const endDrag = (e) => {
    if (!face2d.drag) return;
    const id = face2d.drag.id;
    face2d.drag = null;
    try {
      svg.releasePointerCapture(e.pointerId);
    } catch (_) {}
    // Commit save cleanly once on pointerup
    if (id === "panel") window.Hogar.setPanel3D({});
    else window.Hogar.movePiece3D(id, {});
    rebuildCircuit();
    renderFace2D();
  };
  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", endDrag);
}

document.addEventListener("DOMContentLoaded", () => {
  initFace2DEvents();
  const openBtn = document.getElementById("zoom-3d");
  const closeBtn = document.getElementById("view3d-close");
  const isoBtn = document.getElementById("view3d-cam-iso");
  const freeBtn = document.getElementById("view3d-cam-free");
  const underBtn = document.getElementById("view3d-cam-under");
  const aboveBtn = document.getElementById("view3d-cam-above");
  const blankBtn = document.getElementById("view3d-blank");
  const blank3Btn = document.getElementById("view3d-blank3");
  const presetComm2Btn = document.getElementById("view3d-preset-comm2");
  const presetComm4Btn = document.getElementById("view3d-preset-comm4");
  const presetStair3Btn = document.getElementById("view3d-preset-stair3");
  const splicesBtn = document.getElementById("view3d-splices");
  const tapeBtn = document.getElementById("view3d-tape");
  const xrayBtn = document.getElementById("view3d-xray");
  const breakerBtn = document.getElementById("view3d-breaker");

  if (openBtn) openBtn.addEventListener("click", openView3D);
  if (closeBtn) closeBtn.addEventListener("click", closeView3D);

  // Diseño 1: exportar, importar y carga automática en ordenadores nuevos
  const applyDesignPayload = (payload, reloadAfter = true) => {
    if (!payload || typeof payload !== "object") return false;
    try {
      if (payload.instalacion != null) {
        localStorage.setItem("hogar-instalacion", typeof payload.instalacion === "string" ? payload.instalacion : JSON.stringify(payload.instalacion));
      }
      if (payload.huecos != null) {
        localStorage.setItem("hogar-huecos", typeof payload.huecos === "string" ? payload.huecos : JSON.stringify(payload.huecos));
      }
      if (payload.maqueta3d != null) {
        localStorage.setItem(ARCH_STORE, typeof payload.maqueta3d === "string" ? payload.maqueta3d : JSON.stringify(payload.maqueta3d));
      }
      if (reloadAfter) {
        sessionStorage.setItem("sanroje-open-3d", "1");
        window.location.reload();
      }
      return true;
    } catch (_) {
      return false;
    }
  };

  const loadDesign1FromServer = async (silent = false) => {
    try {
      const res = await fetch(`./diseno1.json?ts=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) {
        if (!silent) showHud("Diseño 1 no encontrado", ["Todavía no existe <b>diseno1.json</b> en el proyecto. Pulsa <b>Exportar .json</b> y guarda ese archivo en la carpeta del proyecto."]);
        return false;
      }
      const data = await res.json();
      if (!data || (!data.instalacion && !data.maqueta3d)) return false;
      return applyDesignPayload(data, true);
    } catch (_) {
      if (!silent) showHud("No se pudo cargar Diseño 1", ["Verifica que <b>diseno1.json</b> esté junto a <b>index.html</b>."]);
      return false;
    }
  };

  const exportBtn = document.getElementById("view3d-export-json");
  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      saveArchStore();
      const payload = {
        name: "Diseño 1",
        exportedAt: new Date().toISOString(),
        instalacion: JSON.parse(localStorage.getItem("hogar-instalacion") || "null"),
        huecos: JSON.parse(localStorage.getItem("hogar-huecos") || "null"),
        maqueta3d: JSON.parse(localStorage.getItem(ARCH_STORE) || "null"),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "diseno1.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showHud("Diseño exportado (diseno1.json)", [
        "Se descargó <b>diseno1.json</b> con toda tu maqueta 3D y circuitos eléctricos.",
        "Guárdalo dentro de la carpeta del proyecto junto a <b>index.html</b> para subirlo al repositorio Git.",
      ]);
    });
  }

  const loadD1Btn = document.getElementById("view3d-load-d1");
  if (loadD1Btn) {
    loadD1Btn.addEventListener("click", () => loadDesign1FromServer(false));
  }

  const importBtn = document.getElementById("view3d-import-json");
  const importFile = document.getElementById("view3d-import-file");
  if (importBtn && importFile) {
    importBtn.addEventListener("click", () => importFile.click());
    importFile.addEventListener("change", () => {
      const f = importFile.files && importFile.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(String(reader.result || "{}"));
          applyDesignPayload(data, true);
        } catch (_) {
          showHud("Archivo inválido", ["El archivo seleccionado no es un JSON de diseño válido."]);
        }
      };
      reader.readAsText(f);
      importFile.value = "";
    });
  }

  // En cualquier ordenador nuevo (localStorage vacío), cargar automáticamente diseno1.json si existe
  if (!localStorage.getItem("hogar-instalacion") && !localStorage.getItem(ARCH_STORE) && !sessionStorage.getItem("sanroje-d1-tried")) {
    sessionStorage.setItem("sanroje-d1-tried", "1");
    loadDesign1FromServer(true);
  }
  if (sessionStorage.getItem("sanroje-open-3d") === "1") {
    sessionStorage.removeItem("sanroje-open-3d");
    setTimeout(() => openView3D(), 80);
  }
  if (isoBtn) isoBtn.addEventListener("click", setIsoCamera);
  if (freeBtn) freeBtn.addEventListener("click", () => setFreeCam(!freeCam));
  if (underBtn) underBtn.addEventListener("click", setUnderLampCamera);
  if (aboveBtn) aboveBtn.addEventListener("click", setAboveLampCamera);
  if (blankBtn) {
    blankBtn.addEventListener("click", () => {
      if (window.Hogar && window.Hogar.clearBoard3D) {
        roomSize.floors = 1;
        archItems = [];
        selectedArchId = null;
        selectedRoomPart = null;
        hiddenRoomParts.clear();
        syncFloorsUI();
        saveArchStore(true);
        window.Hogar.clearBoard3D();
        activeSwCfgId = null;
        clearRouteTrace();
        buildRoom();
        rebuildArchItems();
        rebuildCircuit();
        setIsoCamera();
        showHud("Plano eléctrico en blanco (1 piso)", [
          "1. Usa <b>+ Bornera / Foco</b> (o <b>+ Bornera rápida</b>) para agregar B1, B2, B3, B4.",
          "2. Usa <b>+ Interruptor</b> (o <b>+ Int. rápido</b>) y tiende los <b>tubos PVC</b> (Llave → B1 → B2...).",
          "3. En <b>Conexión y focos que intervienen</b> elige Conmutada, de qué bornera sale cada interruptor y marca qué focos controla.",
        ]);
      }
    });
  }

  if (blank3Btn) {
    blank3Btn.addEventListener("click", () => {
      if (window.Hogar && window.Hogar.clearBoard3D) {
        roomSize = { w: 7.6, d: 7.2, h: 2.8, floors: 3 };
        archItems = [];
        selectedArchId = null;
        selectedRoomPart = null;
        hiddenRoomParts.clear();
        xrayOn = true;
        if (xrayBtn) {
          xrayBtn.textContent = "Estructura transparente: ON";
          xrayBtn.setAttribute("aria-pressed", "true");
        }
        syncFloorsUI();
        saveArchStore(true);
        window.Hogar.clearBoard3D({ panel3d: { floor: 2, wall: "east", z: -2.85, yOffset: 1.5 } });
        activeSwCfgId = null;
        clearRouteTrace();
        buildRoom();
        rebuildArchItems();
        rebuildCircuit();
        if (camera && controls) {
          camera.position.set(-8.8, 7.6, 10.6);
          controls.target.set(0.4, 3.6, 0);
          controls.update();
        }
        showHud("Plano en blanco · 3 pisos transparentes y seleccionables", [
          "Las <b>4 paredes del contorno</b> (Norte, Sur, Este, Oeste), los <b>3 pisos</b> y el <b>techo</b> son transparentes y seleccionables con clic.",
          "Elige <b>Piso 1, Piso 2 o Piso 3</b> en la paleta para agregar borneras, interruptores, escalera y llave térmica en cualquier nivel.",
        ]);
      }
    });
  }

  // Quick electrical palette controls (multi-floor aware!)
  const quickLampBtn = document.getElementById("el-quick-lamp");
  if (quickLampBtn) {
    quickLampBtn.addEventListener("click", () => {
      if (!window.Hogar || !window.Hogar.addLamp3D) return;
      const st = window.Hogar.getState3D();
      const lamps = st.pieces.filter((p) => p.kind === "lamp");
      const fl = Math.max(1, Math.min(roomSize.floors || 1, Number(document.getElementById("el-new-floor")?.value) || 1));
      const sameFloorIdx = lamps.filter((l) => ((l.pos3d && l.pos3d.floor) || 1) === fl).length;
      const W = roomSize.w;
      const x = Math.min(W / 2 - 1.0, -W / 2 + 1.35 + sameFloorIdx * 1.9);
      window.Hogar.addLamp3D({ x3d: x, z3d: 0, floor: fl });
      rebuildCircuit();
    });
  }

  const quickSwBtn = document.getElementById("el-quick-switch");
  if (quickSwBtn) {
    quickSwBtn.addEventListener("click", () => {
      if (!window.Hogar || !window.Hogar.addSwitch3D) return;
      const swType = document.getElementById("el-new-sw-type")?.value || "conmutacion";
      const wall = document.getElementById("el-new-sw-wall")?.value || "north";
      const fl = Math.max(1, Math.min(roomSize.floors || 1, Number(document.getElementById("el-new-floor")?.value) || 1));
      const res = window.Hogar.addSwitch3D({ type: swType, wall, floor: fl });
      if (res && res.id) activeSwCfgId = res.id;
      rebuildCircuit();
    });
  }

  const panelApplyBtn = document.getElementById("el-panel-apply");
  if (panelApplyBtn) {
    panelApplyBtn.addEventListener("click", () => {
      if (!window.Hogar || !window.Hogar.setPanel3D) return;
      const fl = Math.max(1, Math.min(roomSize.floors || 1, Number(document.getElementById("el-panel-floor")?.value) || 1));
      const wall = document.getElementById("el-panel-wall")?.value || "west";
      window.Hogar.setPanel3D({ floor: fl, wall });
      rebuildCircuit();
      showHud(`Llave térmica ubicada en Piso ${fl}`, [
        `Montada en pared <b>${wall}</b> del <b>Piso ${fl}</b>.`,
      ]);
    });
  }

  const linkAddBtn = document.getElementById("el-link-add");
  if (linkAddBtn) {
    linkAddBtn.addEventListener("click", () => {
      const a = document.getElementById("el-link-a")?.value;
      const b = document.getElementById("el-link-b")?.value;
      if (a && b && a !== b && window.Hogar && window.Hogar.addLink3D) {
        window.Hogar.addLink3D(a, b);
        rebuildCircuit();
      }
    });
  }

  const swSelectEl = document.getElementById("el-sw-select");
  if (swSelectEl) {
    swSelectEl.addEventListener("change", () => {
      activeSwCfgId = swSelectEl.value;
      syncElecPalette();
    });
  }

  const swTypeDoble = document.getElementById("el-sw-type");
  if (swTypeDoble) {
    swTypeDoble.addEventListener("change", () => {
      const isD = swTypeDoble.value === "doble";
      const wrapB = document.getElementById("el-sw-lamps-b-wrap");
      if (wrapB) wrapB.hidden = !isD;
      const lbl = document.getElementById("el-sw-lamps-label");
      if (lbl) lbl.textContent = isD ? "Tecla 1 (L1/C1) · focos que controla" : "Focos controlados (sin marcar = solo paso)";
    });
  }

  const swApplyBtn = document.getElementById("el-sw-apply");
  if (swApplyBtn) {
    swApplyBtn.addEventListener("click", () => {
      if (!window.Hogar || !window.Hogar.configureSwitch3D || !activeSwCfgId) return;
      const type = document.getElementById("el-sw-type")?.value || "conmutacion";
      const wall = document.getElementById("el-sw-wall")?.value || "north";
      const floor = Math.max(1, Math.min(roomSize.floors || 1, Number(document.getElementById("el-sw-floor")?.value) || 1));
      const exitLampId = document.getElementById("el-sw-exit")?.value || "";
      const pairId = document.getElementById("el-sw-pair")?.value || "";
      const commuteLamps = Array.from(document.querySelectorAll("#el-sw-lamps input:checked")).map((cb) => cb.value);
      const lampsB = Array.from(document.querySelectorAll("#el-sw-lamps-b input:checked")).map((cb) => cb.value);
      const ext = ensurePartitionReachesCeiling(wall, floor, false);
      window.Hogar.configureSwitch3D(activeSwCfgId, {
        type,
        wall,
        floor,
        exitLampId,
        pairId,
        commuteLamps,
        lampsA: commuteLamps,
        lampsB: type === "doble" ? lampsB : undefined,
      });
      rebuildCircuit();
      showHud("Conexión eléctrica aplicada", [
        `Interruptor actualizado (${type}) en <b>Piso ${floor} · ${formatWallName(wall)}</b>.`,
        ...(ext.extended ? [`La pared divisoria se extendió automáticamente hasta el techo (<b>${ext.ceilY.toFixed(2)} m</b>) para pasar el tubo PVC.`] : []),
        commuteLamps.length
          ? `Focos controlados: <b>${commuteLamps.length}</b> (las borneras sin marcar actúan como <b>SOLO PASO</b>).`
          : "Marca al menos una bornera para completar el circuito.",
      ]);
    });
  }

  const swDelBtn = document.getElementById("el-sw-del");
  if (swDelBtn) {
    swDelBtn.addEventListener("click", () => {
      if (!window.Hogar || !window.Hogar.removePiece3D || !activeSwCfgId) return;
      window.Hogar.removePiece3D(activeSwCfgId);
      activeSwCfgId = null;
      rebuildCircuit();
    });
  }
  if (presetComm2Btn) {
    presetComm2Btn.addEventListener("click", () => {
      if (window.Hogar && window.Hogar.installDemoCommutacion2) {
        roomSize.floors = 1;
        archItems = [];
        syncFloorsUI();
        saveArchStore(true);
        window.Hogar.installDemoCommutacion2();
        clearRouteTrace();
        buildRoom();
        rebuildArchItems();
        rebuildCircuit();
        setIsoCamera();
        showHud("Conmutación · 3 focos y 2 interruptores", [
          "Luminarias: B1, B2 y B3 en paralelo.",
          "Conmutador A (3 cables: Viajero L1, Línea→C, Viajero L2).",
          "Conmutador B (3 cables: Viajero L1, Retorno→C, Viajero L2).",
        ]);
      }
    });
  }
  if (presetComm4Btn) {
    presetComm4Btn.addEventListener("click", () => {
      if (window.Hogar && window.Hogar.installDemoCommutacion4Paso1) {
        roomSize.floors = 1;
        archItems = [];
        syncFloorsUI();
        saveArchStore(true);
        window.Hogar.installDemoCommutacion4Paso1();
        clearRouteTrace();
        buildRoom();
        rebuildArchItems();
        rebuildCircuit();
        setIsoCamera();
        showHud("4 borneras · B1 solo paso · Conmutación B2, B3 y B4", [
          "B1 (SOLO PASO): sin empalmes ni cables al zócalo. Pasan Línea→Conm. A, Neutro→B2 y Viajeros L1/L2→B2.",
          "Tubo B1→B2: solo 3 cables (Neutro, L1, L2). ¡Sin Retorno!",
          "B2, B3 y B4: conmutadas por Conmutador A (sale de B1) y Conmutador B (sale de B4).",
        ]);
      }
    });
  }
  if (presetStair3Btn) {
    presetStair3Btn.addEventListener("click", () => {
      if (window.Hogar && window.Hogar.installDemoStaircase3Floors) {
        roomSize = { w: 7.6, d: 7.2, h: 2.8, floors: 3 };
        xrayOn = true;
        hiddenRoomParts.clear();
        selectedArchId = null;
        selectedRoomPart = null;
        if (xrayBtn) {
          xrayBtn.textContent = "Estructura transparente: ON";
          xrayBtn.setAttribute("aria-pressed", "true");
        }
        // Escalera del Piso 1 al Piso 2 en el lado derecho, con SOLO LA MITAD SUPERIOR libre en la losa del Piso 2 (openFrac: 0.5)
        archItems = [
          {
            id: "a1",
            kind: "stairs",
            style: "concreto",
            x: 2.65,
            y: 0,
            z: 0.75,
            w: 1.9,
            h: 2.8,
            d: 3.6,
            steps: 14,
            rot: Math.PI,
            openFrac: 0.5,
            baseDims: { w: 1.9, h: 2.8, d: 3.6 },
          },
        ];
        nextArchId = 2;
        syncFloorsUI();
        saveArchStore(true);
        window.Hogar.installDemoStaircase3Floors();
        clearRouteTrace();
        buildRoom();
        rebuildArchItems();
        rebuildCircuit();
        if (camera && controls) {
          camera.position.set(-7.6, 6.2, 8.8);
          controls.target.set(1.6, 3.1, 0.0);
          controls.update();
        }
        showHud("Escalera 3 pisos · Conmutación P1 ↔ P2 con B1 solo paso", [
          "<b>Escalera (P1→P2):</b> solo la mitad superior queda abierta en P2; la primera mitad forma techo sobre la entrada con <b>B4</b> debajo.",
          "<b>Techo Piso 2:</b> <b>B2</b> y <b>B3</b> en dirección de la escalera + <b>B1 (SOLO PASO)</b> sobre el descanso al terminar la escalera.",
          "<b>Pared derecha (Este):</b> <b>Conmutador B</b> al inicio (P1) y <b>Conmutador A + Llave térmica</b> al final de la escalera (P2) enlazados a B1.",
        ]);
      }
    });
  }
  if (splicesBtn) splicesBtn.addEventListener("click", () => setShowSplices(!showSplices));
  if (tapeBtn) tapeBtn.addEventListener("click", () => setShowTape(!showTape));
  if (xrayBtn) {
    xrayBtn.addEventListener("click", () => {
      xrayOn = !xrayOn;
      xrayBtn.textContent = xrayOn ? "Estructura transparente: ON" : "Estructura transparente: OFF";
      xrayBtn.setAttribute("aria-pressed", String(xrayOn));
      buildRoom();
      rebuildArchItems();
    });
  }
  if (breakerBtn) {
    breakerBtn.addEventListener("click", () => handleObjectClick({ action: "breaker" }));
  }

  document.querySelectorAll("[data-pal-tool]").forEach((btn) => {
    btn.addEventListener("click", () => setActiveTool(btn.dataset.palTool));
  });

  ["pal-w", "pal-h", "pal-d", "pal-y", "pal-steps"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", () => {
        if (activeTool !== "select" && ghostMesh) {
          updateGhost(ghostMesh.position.x, ghostMesh.position.z, true);
        }
      });
    }
  });

  const palRotBtn = document.getElementById("pal-rotate");
  if (palRotBtn) {
    palRotBtn.addEventListener("click", () => {
      placeRot = (placeRot + Math.PI / 2) % (Math.PI * 2);
      if (activeTool !== "select" && ghostMesh) {
        updateGhost(ghostMesh.position.x, ghostMesh.position.z, true);
      }
    });
  }

  document.querySelectorAll("#room-floors button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const f = Math.max(1, Math.min(4, Number(btn.dataset.floors) || 1));
      roomSize.floors = f;
      syncFloorsUI();
      saveArchStore(true);
      buildRoom();
      setIsoCamera();
    });
  });

  const parseCustomPoly = () => {
    const txt = document.getElementById("room-poly-text")?.value || "";
    const pts = txt
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split(/[,\s;]+/).map(Number);
        return parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1]) ? { x: parts[0], z: parts[1] } : null;
      })
      .filter(Boolean);
    return pts.length >= 3 ? pts : null;
  };

  const applyLBlocks = () => {
    const fw = Math.max(1.5, Math.min(24, Number(document.getElementById("room-l-fw")?.value) || roomSize.lFrontW || 6));
    const fd = Math.max(1.5, Math.min(24, Number(document.getElementById("room-l-fd")?.value) || roomSize.lFrontD || 6));
    const bw = Math.max(1.5, Math.min(24, Number(document.getElementById("room-l-bw")?.value) || roomSize.lBackW || 10));
    const bd = Math.max(1.5, Math.min(24, Number(document.getElementById("room-l-bd")?.value) || roomSize.lBackD || 4));
    roomSize.lFrontW = fw;
    roomSize.lFrontD = fd;
    roomSize.lBackW = bw;
    roomSize.lBackD = bd;
    roomSize.w = Math.max(fw, bw);
    roomSize.d = fd + bd;
  };

  const shapeSel = document.getElementById("room-shape");
  if (shapeSel) {
    shapeSel.addEventListener("change", () => {
      roomSize.shape = shapeSel.value || "rect";
      if (roomSize.shape === "L" || roomSize.shape === "L-inv") {
        applyLBlocks();
      } else if (roomSize.shape === "custom") {
        const parsed = parseCustomPoly();
        if (parsed) roomSize.customPoly = parsed;
      }
      syncFloorsUI();
      saveArchStore(true);
      buildRoom();
      rebuildCircuit();
      setIsoCamera();
      if (face2d.open) renderFace2D();
    });
  }

  ["room-l-fw", "room-l-fd", "room-l-bw", "room-l-bd"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      const v = Number(el.value);
      if (!Number.isFinite(v) || v < 1.5) return;
      applyLBlocks();
      const rwEl = document.getElementById("room-w");
      const rdEl = document.getElementById("room-d");
      if (rwEl) rwEl.value = roomSize.w;
      if (rdEl) rdEl.value = roomSize.d;
      saveArchStore();
      buildRoom();
      rebuildCircuit();
      if (face2d.open) renderFace2D();
    });
  });

  const roomApply = document.getElementById("room-apply");
  if (roomApply) {
    roomApply.addEventListener("click", () => {
      roomSize.h = Math.max(2, Math.min(6, Number(document.getElementById("room-h").value) || 2.75));
      roomSize.shape = document.getElementById("room-shape")?.value || "rect";
      if (roomSize.shape === "L" || roomSize.shape === "L-inv") {
        applyLBlocks();
      } else {
        roomSize.w = Math.max(3, Math.min(24, Number(document.getElementById("room-w").value) || 8.4));
        roomSize.d = Math.max(3, Math.min(24, Number(document.getElementById("room-d").value) || 6.2));
      }
      if (roomSize.shape === "custom") {
        const parsed = parseCustomPoly();
        if (parsed) roomSize.customPoly = parsed;
      }
      syncFloorsUI();
      saveArchStore(true);
      buildRoom();
      rebuildCircuit();
      setIsoCamera();
      if (face2d.open) renderFace2D();
    });
  }

  const selMove = document.getElementById("sel-move");
  if (selMove) {
    selMove.addEventListener("click", () => {
      if (!selectedArchId) return;
      if (carryState && carryState.id === selectedArchId) finishCarry();
      else startCarry(selectedArchId);
    });
  }

  const selMagnet = document.getElementById("sel-magnet");
  if (selMagnet) {
    selMagnet.addEventListener("click", () => {
      magnetOn = !magnetOn;
      selMagnet.setAttribute("aria-pressed", String(magnetOn));
      selMagnet.textContent = magnetOn ? "Imán: ON" : "Imán: OFF";
    });
  }

  document.querySelectorAll("#sel-styles button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const it = archItems.find((a) => a.id === selectedArchId);
      if (!it) return;
      it.style = btn.dataset.style;
      saveArchStore();
      rebuildArchItems();
      syncSelectedPanel();
    });
  });

  document.querySelectorAll("#pal-selected [data-scale]").forEach((btn) => {
    btn.addEventListener("click", () => applyScalePreset(Number(btn.dataset.scale) || 1));
  });

  ["sel-w", "sel-h", "sel-d", "sel-y", "sel-x", "sel-z"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      const it = archItems.find((a) => a.id === selectedArchId);
      if (!it) return;
      const key = id.replace("sel-", "");
      it[key] = Number(el.value) || 0;
      saveArchStore();
      if (isStairsKind(it.kind)) buildRoom();
      rebuildArchItems();
      updateTopActions();
    });
  });

  const selRot = document.getElementById("sel-rot");
  if (selRot) selRot.addEventListener("click", () => rotateSelected(Math.PI / 2));

  const selDel = document.getElementById("sel-del");
  if (selDel) selDel.addEventListener("click", deleteSelected);

  const palSave = document.getElementById("pal-save");
  if (palSave) palSave.addEventListener("click", () => saveArchStore(true));

  const palClear = document.getElementById("pal-clear");
  if (palClear) {
    palClear.addEventListener("click", () => {
      if (carryState) cancelCarry();
      archItems = [];
      selectedArchId = null;
      saveArchStore(true);
      syncSelectedPanel();
      buildRoom();
      rebuildArchItems();
      rebuildCircuit();
      updateSpellbar();
    });
  }
});

window.Vista3D = {
  open: openView3D,
  close: closeView3D,
  refresh: rebuildCircuit,
  openFace2D,
  closeFace2D,
  setFreeCam,
  showRouteTrace,
  clearRouteTrace,
  setActiveTool,
  startCarry,
  finishCarry,
  cancelCarry,
  setShowSplices,
  setShowTape,
  focusAboveLamp,
  focusSwitch,
  setFloors(n) {
    roomSize.floors = Math.max(1, Math.min(4, Math.round(Number(n) || 1)));
    syncFloorsUI();
    saveArchStore();
    buildRoom();
    setIsoCamera();
  },
  setRoomShape(shape, customPoly) {
    roomSize.shape = shape || "rect";
    if (roomSize.shape === "L" || roomSize.shape === "L-inv") {
      roomSize.lFrontW = roomSize.lFrontW || 6;
      roomSize.lFrontD = roomSize.lFrontD || 6;
      roomSize.lBackW = roomSize.lBackW || 10;
      roomSize.lBackD = roomSize.lBackD || 4;
      roomSize.w = Math.max(roomSize.lFrontW, roomSize.lBackW);
      roomSize.d = roomSize.lFrontD + roomSize.lBackD;
    }
    if (Array.isArray(customPoly) && customPoly.length >= 3) roomSize.customPoly = customPoly;
    syncFloorsUI();
    saveArchStore();
    buildRoom();
    rebuildCircuit();
    setIsoCamera();
    if (face2d.open) renderFace2D();
  },
  addItem(item) {
    const entry = {
      id: "a" + nextArchId++,
      style: "concreto",
      ...item,
      baseDims: { w: item.w, h: item.h, d: item.d },
    };
    archItems.push(entry);
    selectedArchId = entry.id;
    saveArchStore();
    if (isStairsKind(entry.kind)) buildRoom();
    rebuildArchItems();
    rebuildCircuit();
    syncSelectedPanel();
    updateSpellbar();
    return entry;
  },
  moveCarryTo(x, z, rot) {
    if (!carryState) return null;
    const item = archItems.find((a) => a.id === carryState.id);
    if (!item) return null;
    item.x = x;
    item.z = z;
    if (rot != null) item.rot = rot;
    const check = checkPlacementValid(item, item.id);
    carryState.valid = check.valid;
    carryState.reason = check.reason;
    if (isStairsKind(item.kind)) buildRoom();
    rebuildArchItems();
    updateGuideSilhouette(item, carryState.valid);
    syncSelectedPanel();
    updateSpellbar();
    return { valid: carryState.valid, reason: carryState.reason };
  },
};
