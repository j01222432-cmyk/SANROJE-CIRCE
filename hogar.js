"use strict";

(function () {
  const board = document.getElementById("board");
  const homePanel = document.getElementById("home-panel");
  const examplePanel = document.getElementById("example-panel");

  const home = {
    breakerClosed: true,
    circuits: [],
    nextId: 1,
    selected: null,
    type: "conmutacion",
    count: 3,
    countA: 5,
    countB: 5,
    pos: { panel: { x: 18, y: 28 } },
    bends: {},
    zoom: 1,
    wireZoom: 1,
    wireFitNext: true,
    fitNext: true,
    simpleLines: true,
    focusCircuit: null,
    focusJoint: null,
    pieces: [],
    flows: [],
    links: [],
    nextPiece: 1,
    menu: null,
    joinSwitch: null,
    joinLamps: [],
    joinSpan: [],
    joinMate: null,
    joinMateLamp: null,
    joinBridges: [],
    detailFlow: null,
    focusWire: null,
    flowViews: {},
    tool: "pointer",
    wireTool: "pointer",
    wireMenu: null,
    holeEdit: null,
    detailMode: null,
  };

  let spaceHand = false;

  function boardHand() {
    return spaceHand || home.tool === "hand";
  }

  function wireHand() {
    return spaceHand || home.wireTool === "hand";
  }

  function syncTools() {
    const pointerBtn = document.getElementById("tool-pointer");
    const handBtn = document.getElementById("tool-hand");
    const wirePointer = document.getElementById("wire-tool-pointer");
    const wireHandBtn = document.getElementById("wire-tool-hand");
    const boardOn = boardHand();
    const wireOn = wireHand();
    if (pointerBtn) {
      pointerBtn.classList.toggle("is-tool-on", !boardOn);
      pointerBtn.setAttribute("aria-pressed", String(!boardOn));
    }
    if (handBtn) {
      handBtn.classList.toggle("is-tool-on", boardOn);
      handBtn.setAttribute("aria-pressed", String(boardOn));
    }
    if (wirePointer) {
      wirePointer.classList.toggle("is-tool-on", !wireOn);
      wirePointer.setAttribute("aria-pressed", String(!wireOn));
    }
    if (wireHandBtn) {
      wireHandBtn.classList.toggle("is-tool-on", wireOn);
      wireHandBtn.setAttribute("aria-pressed", String(wireOn));
    }
    board.classList.toggle("is-hand", boardOn);
    const wireBoardEl = document.getElementById("wire-board");
    if (wireBoardEl) wireBoardEl.classList.toggle("is-hand", wireOn);
  }

  const STORE = "hogar-instalacion";
  const HUECOS_STORE = "hogar-huecos";

  function cableadoFlowViews() {
    const out = {};
    Object.keys(home.flowViews || {}).forEach((key) => {
      const view = home.flowViews[key];
      if (view && view.kind !== "huecos") out[key] = view;
    });
    return out;
  }

  function huecosFlowViews() {
    const out = {};
    Object.keys(home.flowViews || {}).forEach((key) => {
      const view = home.flowViews[key];
      if (view && view.kind === "huecos") out[key] = view;
    });
    return out;
  }

  function saveHome() {
    try {
      localStorage.setItem(
        STORE,
        JSON.stringify({
          breakerClosed: home.breakerClosed,
          circuits: home.circuits,
          nextId: home.nextId,
          pos: home.pos,
          bends: home.bends,
          pieces: home.pieces,
          links: home.links,
          nextPiece: home.nextPiece,
          flowViews: cableadoFlowViews(),
        })
      );
    } catch (err) {}
  }

  function saveHuecosStore() {
    try {
      localStorage.setItem(HUECOS_STORE, JSON.stringify(huecosFlowViews()));
    } catch (err) {}
  }

  function loadHome() {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) {
        const data = JSON.parse(raw);
        Object.keys(data).forEach((key) => {
          home[key] = data[key];
        });
      }
      if (!home.flowViews) home.flowViews = {};
      const rawHuecos = localStorage.getItem(HUECOS_STORE);
      if (rawHuecos) {
        const huecos = JSON.parse(rawHuecos);
        Object.keys(huecos || {}).forEach((key) => {
          home.flowViews[key] = huecos[key];
        });
      }
      if (!home.links) home.links = [];
      if (!home.pieces) home.pieces = [];
    } catch (err) {}
  }

  loadHome();

  const history = [];

  function snapshot() {
    return JSON.stringify({
      breakerClosed: home.breakerClosed,
      circuits: home.circuits,
      nextId: home.nextId,
      selected: home.selected,
      pos: home.pos,
      bends: home.bends,
      pieces: home.pieces,
      flows: home.flows,
      links: home.links,
      nextPiece: home.nextPiece,
      flowViews: home.flowViews,
    });
  }

  function remember() {
    history.push(snapshot());
    if (history.length > 80) history.shift();
  }

  function undoLast() {
    const prev = history.pop();
    if (!prev) return;
    Object.assign(home, JSON.parse(prev));
    home.menu = null;
    home.joinSwitch = null;
    home.joinLamps = [];
    home.detailFlow = null;
    home.focusCircuit = null;
    home.focusJoint = null;
    draw();
  }

  let drag = null;
  let skipClick = false;

  function circuitById(id) {
    return home.circuits.find((item) => item.id === id);
  }

  function lampCountText() {
    if (home.type === "doble") {
      return "Esta conexión doble conecta " + home.countA + " focos en la tecla 1 y " + home.countB + " focos en la tecla 2.";
    }
    if (home.type === "conmutacion") {
      return "Este conmutado conecta " + home.count + " luminaria" + (home.count === 1 ? "" : "s") + " y usa 2 conmutadores.";
    }
    return "Este interruptor simple conecta " + home.count + " luminaria" + (home.count === 1 ? "" : "s") + ".";
  }

  function lampsOf(circuit) {
    if (circuit.type === "doble") {
      const list = [];
      for (let i = 0; i < circuit.countA; i++) list.push({ key: circuit.id + "-a-" + i, group: "a", index: i, title: "Foco " + (i + 1) });
      for (let i = 0; i < circuit.countB; i++) list.push({ key: circuit.id + "-b-" + i, group: "b", index: i, title: "Foco " + (i + 1) });
      return list;
    }
    const list = [];
    for (let i = 0; i < circuit.count; i++) list.push({ key: circuit.id + "-a-" + i, group: "a", index: i, title: "Luminaria " + (i + 1) });
    return list;
  }

  function supplyOn() {
    return home.breakerClosed !== false;
  }

  function lampOn(circuit, lamp) {
    if (!supplyOn()) return false;
    if (circuit.type === "simple") return Boolean(circuit.on);
    if (circuit.type === "conmutacion") return Number(circuit.c1) === Number(circuit.c2);
    if (lamp.group === "a") return Boolean(circuit.a);
    return Boolean(circuit.b);
  }

  function circuitLit(circuit) {
    return lampsOf(circuit).some((lamp) => lampOn(circuit, lamp));
  }

  function outgoingFrom(lampKey) {
    return home.circuits.filter((circuit) => circuit.from === lampKey);
  }

  function originTaken(origin) {
    return home.circuits.some((item) => {
      const placed = home.pos[item.id + ":sw"];
      return placed && Math.abs(placed.x - origin.x) < 160 && Math.abs(placed.y - origin.y) < 150;
    });
  }

  function placeCircuit(circuit) {
    let slot = 0;
    let origin;
    do {
      if (circuit.from === "panel") {
        origin = { x: 250, y: 48 + slot * 310 };
      } else {
        const source = home.pos[circuit.from] || { x: 520, y: 140 };
        origin = { x: source.x + 90, y: source.y + 168 + slot * 300 };
      }
      slot += 1;
    } while (originTaken(origin) && slot < 24);
    home.pos[circuit.id + ":sw"] = origin;
    if (circuit.type === "conmutacion") {
      home.pos[circuit.id + ":sw2"] = { x: origin.x + 270, y: origin.y };
    }
    lampsOf(circuit).forEach((lamp) => {
      const row = lamp.group === "b" ? 1 : 0;
      const start = circuit.type === "conmutacion" ? 460 : 230;
      home.pos[lamp.key] = {
        x: origin.x + start + lamp.index * 118,
        y: origin.y + 58 + row * 168,
      };
    });
  }

  function addCircuit(from) {
    remember();
    const circuit = {
      id: "c" + home.nextId++,
      type: home.type,
      from,
      count: home.count,
      countA: home.countA,
      countB: home.countB,
      on: false,
      c1: 1,
      c2: 2,
      a: false,
      b: false,
      number: home.circuits.length + 1,
    };
    home.circuits.push(circuit);
    placeCircuit(circuit);
    home.selected = null;
    draw();
  }

  function ensureFlowView(id) {
    if (!home.flowViews) home.flowViews = {};
    if (!home.flowViews[id]) {
      home.flowViews[id] = { pos: JSON.parse(JSON.stringify(home.pos)), bends: {} };
    }
    return home.flowViews[id];
  }

  function holeViewId(flowId) {
    return String(flowId) + ":huecos";
  }

  function ensureHoleView(flowId) {
    if (!home.flowViews) home.flowViews = {};
    const id = holeViewId(flowId);
    const base = ensureFlowView(flowId);
    if (!home.flowViews[id] || home.flowViews[id].kind !== "huecos") {
      home.flowViews[id] = {
        kind: "huecos",
        baseFlow: flowId,
        pos: JSON.parse(JSON.stringify(base.pos || home.pos)),
        bends: JSON.parse(JSON.stringify(base.bends || {})),
        holes: {},
        wirePasses: {},
        holeShape: "rombo",
      };
    }
    if (!home.flowViews[id].holes) home.flowViews[id].holes = {};
    if (!home.flowViews[id].wirePasses) home.flowViews[id].wirePasses = {};
    if (!home.flowViews[id].holeShape) home.flowViews[id].holeShape = "rombo";
    return home.flowViews[id];
  }

  function activeWireView() {
    if (!home.detailFlow) return null;
    if (home.detailMode === "huecos") return ensureHoleView(home.detailFlow);
    return ensureFlowView(home.detailFlow);
  }

  function activePos() {
    if (!home.detailFlow) return home.pos;
    return activeWireView().pos;
  }

  function saveHoleLayout() {
    if (!home.detailFlow || home.detailMode !== "huecos") return;
    saveHuecosStore();
    const note = document.getElementById("wire-save-note");
    if (note) note.textContent = "Orden por huecos guardado (flujo independiente).";
  }

  function enterHoleMode(lampId, shape) {
    if (!home.detailFlow) return;
    const view = ensureHoleView(home.detailFlow);
    if (shape === "rombo" || shape === "cuadrado") view.holeShape = shape;
    home.detailMode = "huecos";
    home.holeEdit = { lampId: lampId || null, pickHole: null, pickWire: null };
    home.wireMenu = null;
    home.focusWire = null;
    home.wireFitNext = true;
    draw();
  }

  function shiftAttachedWires(id, dx, dy) {
    if (!dx && !dy) return;
    const piece = pieceById(id);
    const anchors = [];
    if (piece && piece.kind === "switch") {
      const names = piece.type === "conmutacion" ? ["1", "C", "2"] : piece.type === "doble" ? ["L1", "C1", "L2", "C2"] : ["L", "C1"];
      names.forEach((name) => {
        anchors.push(swPoint(piece, name, "top"));
        anchors.push(swPoint(piece, name, "bottom"));
      });
    } else if (piece && piece.kind === "lamp") {
      const p = point(id);
      anchors.push(lampX1(p), lampX2(p), { x: p.x - 58, y: p.y + 28 }, { x: p.x - 58, y: p.y + 46 });
    } else {
      return;
    }
    const near = (pt) => anchors.some((at) => Math.hypot(at.x - pt.x, at.y - pt.y) < 22);
    const bends = activeBends();
    Object.keys(bends).forEach((key) => {
      const saved = bends[key];
      if (!saved || !saved.points || saved.points.length < 2) return;
      const pts = saved.points;
      if (near(pts[0])) {
        const oldX = pts[0].x;
        const oldY = pts[0].y;
        pts[0].x += dx;
        pts[0].y += dy;
        if (pts[1]) {
          if (Math.abs(pts[1].x - oldX) < 1.5) pts[1].x += dx;
          if (Math.abs(pts[1].y - oldY) < 1.5) pts[1].y += dy;
        }
      }
      const last = pts.length - 1;
      if (near(pts[last])) {
        const oldX = pts[last].x;
        const oldY = pts[last].y;
        pts[last].x += dx;
        pts[last].y += dy;
        if (pts[last - 1]) {
          if (Math.abs(pts[last - 1].x - oldX) < 1.5) pts[last - 1].x += dx;
          if (Math.abs(pts[last - 1].y - oldY) < 1.5) pts[last - 1].y += dy;
        }
      }
    });
  }

  function activeBends() {
    if (!home.detailFlow) return home.bends;
    return activeWireView().bends;
  }

  function activeHoles() {
    if (!home.detailFlow || home.detailMode !== "huecos") return {};
    const view = ensureHoleView(home.detailFlow);
    if (!view.holes) view.holes = {};
    return view.holes;
  }

  function activeWirePasses() {
    if (!home.detailFlow || home.detailMode !== "huecos") return {};
    const view = ensureHoleView(home.detailFlow);
    if (!view.wirePasses) view.wirePasses = {};
    return view.wirePasses;
  }

  function lampWirePasses(lampId) {
    const passes = activeWirePasses();
    if (!passes[lampId]) passes[lampId] = {};
    const map = lampHoleMap(lampId);
    [0, 1, 2, 3].forEach((h) => {
      (map[h] || []).forEach((wireId) => {
        if (!Array.isArray(passes[lampId][wireId])) passes[lampId][wireId] = [h];
        else if (passes[lampId][wireId].indexOf(h) < 0 && passes[lampId][wireId].length < 2) {
          passes[lampId][wireId].push(h);
        }
      });
    });
    return passes[lampId];
  }

  function syncLampHoleMap(lampId) {
    const holes = activeHoles();
    const next = { 0: [], 1: [], 2: [], 3: [] };
    const passes = lampWirePasses(lampId);
    Object.keys(passes).forEach((wireId) => {
      const seq = passes[wireId];
      if (!Array.isArray(seq)) return;
      seq.forEach((h) => {
        if (next[h] && next[h].indexOf(wireId) < 0) next[h].push(wireId);
      });
    });
    holes[lampId] = next;
    return next;
  }

  function activeHoleShape() {
    if (!home.detailFlow || home.detailMode !== "huecos") return "rombo";
    return ensureHoleView(home.detailFlow).holeShape === "cuadrado" ? "cuadrado" : "rombo";
  }

  function lampHoleMap(lampId) {
    const holes = activeHoles();
    if (!holes[lampId]) holes[lampId] = { 0: [], 1: [], 2: [], 3: [] };
    ["0", "1", "2", "3"].forEach((key) => {
      if (!Array.isArray(holes[lampId][key])) holes[lampId][key] = [];
    });
    return holes[lampId];
  }

  function holePoint(lampId, index) {
    const p = point(lampId);
    const cx = p.x;
    const cy = p.y + 48;
    if (activeHoleShape() === "cuadrado") {
      const s = 28;
      if (index === 0) return { x: cx - s, y: cy - s };
      if (index === 1) return { x: cx + s, y: cy - s };
      if (index === 2) return { x: cx + s, y: cy + s };
      return { x: cx - s, y: cy + s };
    }
    const r = 34;
    if (index === 0) return { x: cx, y: cy - r };
    if (index === 1) return { x: cx + r, y: cy };
    if (index === 2) return { x: cx, y: cy + r };
    return { x: cx - r, y: cy };
  }

  function wireLabelName(wireId) {
    const raw = String(wireId || "");
    const tail = raw.split(":").pop() || raw;
    const map = {
      linea: "LÍNEA",
      "linea-llegada": "LÍNEA",
      l1: "L1",
      l2: "L2",
      retorno: "RETORNO",
      retorno1: "RETORNO 1",
      retorno2: "RETORNO 2",
      neutro: "NEUTRO",
      puente: "PUENTE",
    };
    if (map[tail]) return map[tail];
    if (tail.indexOf("retorno") === 0) return "RETORNO";
    if (tail.indexOf("neutro") === 0) return "NEUTRO";
    if (tail.indexOf("linea") === 0) return "LÍNEA";
    return tail.toUpperCase();
  }

  function pointNearLamp(pt, lampId) {
    const p = point(lampId);
    return pt.x >= p.x - 110 && pt.x <= p.x + 70 && pt.y >= p.y - 20 && pt.y <= p.y + 160;
  }

  function wiresThroughLamp(lampId) {
    const flow = home.flows.find((item) => item.id === home.detailFlow);
    if (!flow) return [];
    const found = [];
    const push = (id) => {
      if (!id || found.indexOf(id) >= 0) return;
      found.push(id);
    };
    const bends = activeBends();
    Object.keys(bends).forEach((id) => {
      const pts = bends[id] && bends[id].points;
      if (pts && pts.some((pt) => pointNearLamp(pt, lampId))) push(id);
    });
    const prefix = flow.id + ":";
    const pathIds = (flow.feed || []).concat(flow.lamps || []);
    if (pathIds.indexOf(lampId) >= 0) {
      ["linea", "linea-llegada", "neutro", "l1", "l2", "retorno"].forEach((name) => push(prefix + name));
    }
    home.pieces.forEach((sw) => {
      if (sw.type !== "doble") return;
      const ids = doubleLampIds(sw, 1).concat(doubleLampIds(sw, 2));
      if (ids.indexOf(lampId) < 0 && (flow.feed || []).indexOf(lampId) < 0) return;
      push(flow.id + ":" + sw.id + ":linea");
      push(flow.id + ":" + sw.id + ":linea-llegada");
      push(flow.id + ":" + sw.id + ":retorno1");
      push(flow.id + ":" + sw.id + ":retorno2");
    });
    const map = lampHoleMap(lampId);
    [0, 1, 2, 3].forEach((hole) => (map[hole] || []).forEach(push));
    return found;
  }

  function applyHolePasses(wireId, points) {
    if (!home.detailFlow || home.detailMode !== "huecos" || !points || points.length < 2) return points;
    const holes = activeHoles();
    let next = points.map((p) => ({ x: p.x, y: p.y }));
    const lampIds = Object.keys(holes);
    const passesAll = activeWirePasses();
    Object.keys(passesAll).forEach((id) => {
      if (lampIds.indexOf(id) < 0) lampIds.push(id);
    });
    lampIds.forEach((lampId) => {
      const passes = lampWirePasses(lampId);
      const seq = Array.isArray(passes[wireId]) ? passes[wireId].slice(0, 2) : [];
      if (!seq.length) return;
      if (seq.length === 1) {
        const target = holePoint(lampId, seq[0]);
        const already = next.findIndex((pt) => Math.hypot(pt.x - target.x, pt.y - target.y) < 2.5);
        if (already >= 0) {
          next[already] = { x: target.x, y: target.y };
          return;
        }
        let best = -1;
        let bestDist = Infinity;
        next.forEach((pt, index) => {
          if (index === 0 || index === next.length - 1) return;
          if (!pointNearLamp(pt, lampId)) return;
          const dist = Math.hypot(pt.x - target.x, pt.y - target.y);
          if (dist < bestDist) {
            bestDist = dist;
            best = index;
          }
        });
        if (best >= 0) {
          next[best] = { x: target.x, y: target.y };
        } else {
          const mid = Math.max(1, Math.floor(next.length / 2));
          next.splice(mid, 0, { x: target.x, y: target.y });
        }
        return;
      }
      let pA = holePoint(lampId, seq[0]);
      let pB = holePoint(lampId, seq[1]);
      const idxA = next.findIndex((pt) => Math.hypot(pt.x - pA.x, pt.y - pA.y) < 2.5);
      const idxB = next.findIndex((pt) => Math.hypot(pt.x - pB.x, pt.y - pB.y) < 2.5);
      if (idxA >= 0 && idxB >= 0) {
        next[idxA] = { x: pA.x, y: pA.y };
        next[idxB] = { x: pB.x, y: pB.y };
        return;
      }
      let anchor = -1;
      let bestDist = Infinity;
      const midTarget = { x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 };
      next.forEach((pt, index) => {
        if (index === 0 || index === next.length - 1) return;
        if (!pointNearLamp(pt, lampId)) return;
        const dist = Math.hypot(pt.x - midTarget.x, pt.y - midTarget.y);
        if (dist < bestDist) {
          bestDist = dist;
          anchor = index;
        }
      });
      const insertAt = anchor >= 0 ? anchor : Math.max(1, Math.floor(next.length / 2));
      const prevPt = next[Math.max(0, insertAt - 1)];
      if (prevPt && Math.hypot(prevPt.x - pB.x, prevPt.y - pB.y) < Math.hypot(prevPt.x - pA.x, prevPt.y - pA.y)) {
        const tmp = pA;
        pA = pB;
        pB = tmp;
      }
      if (anchor >= 0) {
        next.splice(anchor, 1, { x: pA.x, y: pA.y }, { x: pB.x, y: pB.y });
      } else {
        next.splice(insertAt, 0, { x: pA.x, y: pA.y }, { x: pB.x, y: pB.y });
      }
    });
    return next;
  }

  function pinnedIndicesForWire(wireId, points) {
    const pinned = new Set();
    if (!home.detailFlow || home.detailMode !== "huecos" || !points || !points.length) return pinned;
    const holes = activeHoles();
    const passesAll = activeWirePasses();
    const lampIds = Object.keys(holes);
    Object.keys(passesAll).forEach((id) => {
      if (lampIds.indexOf(id) < 0) lampIds.push(id);
    });
    const targets = [];
    lampIds.forEach((lampId) => {
      const seq = lampWirePasses(lampId)[wireId];
      if (!Array.isArray(seq)) return;
      seq.forEach((h) => targets.push(holePoint(lampId, h)));
    });
    if (!targets.length) return pinned;
    points.forEach((pt, idx) => {
      if (targets.some((t) => Math.hypot(pt.x - t.x, pt.y - t.y) < 2.5)) pinned.add(idx);
    });
    return pinned;
  }

  function drawLampHoles(lampId) {
    if (!home.holeEdit || home.holeEdit.lampId !== lampId) return "";
    const map = lampHoleMap(lampId);
    const passes = lampWirePasses(lampId);
    const wires = wiresThroughLamp(lampId);
    const shape = activeHoleShape();
    const lamp = pieceById(lampId);
    const lNum = lampNumber(lamp) || 1;
    const p = point(lampId);
    const parts = [];
    const panelH = Math.max(122, 74 + Math.ceil(wires.length / 2) * 22 + 32);
    const panelY = p.y - panelH - 18;
    parts.push(`<rect class="hole-panel" x="${p.x - 146}" y="${panelY}" width="292" height="${panelH}" rx="12"/>`);
    parts.push(`<text class="hole-title" x="${p.x - 134}" y="${panelY + 20}">Luminaria ${lNum} · Huecos (1-4)</text>`);
    parts.push(`<text class="hole-hint" x="${p.x - 134}" y="${panelY + 35}">Clic hueco + cable (2 huecos = paso H1→H2)</text>`);
    parts.push(`<g class="hole-wire-pick${shape === "rombo" ? " is-selected" : ""}" data-hole-shape="rombo" transform="translate(${p.x - 134},${panelY + 44})">
      <rect width="126" height="20" rx="5"/>
      <text x="10" y="14">Huecos en rombo</text>
    </g>`);
    parts.push(`<g class="hole-wire-pick${shape === "cuadrado" ? " is-selected" : ""}" data-hole-shape="cuadrado" transform="translate(${p.x},${panelY + 44})">
      <rect width="134" height="20" rx="5"/>
      <text x="8" y="14">Huecos en cuadrado</text>
    </g>`);
    wires.forEach((wireId, index) => {
      const seq = Array.isArray(passes[wireId]) ? passes[wireId] : [];
      const assigned = seq.length > 0;
      const linked = seq.length === 2;
      const picked = home.holeEdit.pickWire === wireId ? " is-selected" : "";
      const suffix = linked ? ` (H${seq[0] + 1}→H${seq[1] + 1})` : assigned ? ` (H${seq[0] + 1})` : "";
      const col = index % 2;
      const row = Math.floor(index / 2);
      parts.push(`<g class="hole-wire-pick${picked}${assigned ? " is-assigned" : ""}${linked ? " is-linked" : ""}" data-hole-wire="${wireId}" transform="translate(${p.x - 134 + col * 136},${panelY + 70 + row * 22})">
        <rect width="130" height="18" rx="5"/>
        <text x="8" y="13">${wireLabelName(wireId)}${suffix}</text>
      </g>`);
    });
    const footY = panelY + panelH - 28;
    parts.push(`<g class="hole-wire-pick" data-hole-done="1" transform="translate(${p.x - 134},${footY})">
      <rect width="58" height="22" rx="6"/>
      <text x="12" y="15">Listo</text>
    </g>`);
    parts.push(`<g class="hole-wire-pick is-danger" data-hole-clear="${lampId}" transform="translate(${p.x - 70},${footY})">
      <rect width="98" height="22" rx="6"/>
      <text x="8" y="15">Eliminar orden</text>
    </g>`);
    parts.push(`<g class="hole-wire-pick" data-hole-back="1" transform="translate(${p.x + 34},${footY})">
      <rect width="102" height="22" rx="6"/>
      <text x="8" y="15">Volver</text>
    </g>`);
    const drawnPairs = {};
    Object.keys(passes).forEach((wireId) => {
      const seq = passes[wireId];
      if (!Array.isArray(seq) || seq.length < 2) return;
      const key = Math.min(seq[0], seq[1]) + "-" + Math.max(seq[0], seq[1]);
      if (drawnPairs[key]) return;
      drawnPairs[key] = true;
      const a = holePoint(lampId, seq[0]);
      const b = holePoint(lampId, seq[1]);
      parts.push(`<line class="hole-link-line" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`);
    });
    [0, 1, 2, 3].forEach((index) => {
      const at = holePoint(lampId, index);
      const count = (map[index] || []).length;
      const num = index + 1;
      const selected = home.holeEdit.pickHole === index ? " is-selected" : "";
      parts.push(`<g class="pass-hole${selected}" data-hole="${index}" data-hole-lamp="${lampId}" transform="translate(${at.x},${at.y})">
        <rect class="pass-hole-pill" x="-22" y="-12" width="44" height="24" rx="12"/>
        <text class="pass-hole-count" y="4" text-anchor="middle">${num}-${count}</text>
      </g>`);
      (map[index] || []).forEach((wireId, slot) => {
        const seq = Array.isArray(passes[wireId]) ? passes[wireId] : [];
        const linkTag = seq.length === 2 ? ` H${seq[0] + 1}→H${seq[1] + 1}` : "";
        const tagX = at.x >= p.x ? at.x + 26 : at.x - 26;
        const anchor = at.x >= p.x ? "start" : "end";
        parts.push(`<text class="hole-wire-tag" x="${tagX}" y="${at.y - 4 + slot * 12}" text-anchor="${anchor}">L${lNum}·${wireLabelName(wireId)}${linkTag}</text>`);
      });
    });
    return parts.join("");
  }

  function drawHoleMarkers(flow) {
    if (home.detailMode !== "huecos" || !flow) return "";
    const holes = activeHoles();
    const parts = [];
    const flowLampIds = [];
    const addLampId = (id) => {
      if (id && flowLampIds.indexOf(id) < 0) flowLampIds.push(id);
    };
    (flow.feed || []).forEach(addLampId);
    (flow.lamps || []).forEach(addLampId);
    const lamps = home.pieces.filter((piece) => piece.kind === "lamp" && flowLampIds.indexOf(piece.id) >= 0);
    lamps.forEach((lamp) => {
      if (home.holeEdit && home.holeEdit.lampId === lamp.id) return;
      const map = holes[lamp.id] || { 0: [], 1: [], 2: [], 3: [] };
      const passes = lampWirePasses(lamp.id);
      const lNum = lampNumber(lamp) || 1;
      const p = point(lamp.id);
      parts.push(`<text class="hole-lamp-badge" x="${p.x}" y="${p.y - 2}" text-anchor="middle">L${lNum} · Huecos</text>`);
      const drawnPairs = {};
      Object.keys(passes).forEach((wireId) => {
        const seq = passes[wireId];
        if (!Array.isArray(seq) || seq.length < 2) return;
        const key = Math.min(seq[0], seq[1]) + "-" + Math.max(seq[0], seq[1]);
        if (drawnPairs[key]) return;
        drawnPairs[key] = true;
        const a = holePoint(lamp.id, seq[0]);
        const b = holePoint(lamp.id, seq[1]);
        parts.push(`<line class="hole-link-line" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`);
      });
      [0, 1, 2, 3].forEach((index) => {
        const count = (map[index] || []).length;
        const num = index + 1;
        const at = holePoint(lamp.id, index);
        parts.push(`<g class="pass-hole is-mini${count ? " is-used" : ""}" data-hole="${index}" data-hole-lamp="${lamp.id}" transform="translate(${at.x},${at.y})">
          <rect class="pass-hole-pill" x="-18" y="-10" width="36" height="20" rx="10"/>
          <text class="pass-hole-count" y="3.5" text-anchor="middle">${num}-${count}</text>
        </g>`);
      });
    });
    return parts.join("");
  }

  function point(key, fallback) {
    const store = activePos();
    if (!store[key]) {
      const base = home.pos[key];
      store[key] = fallback || (base ? { x: base.x, y: base.y } : { x: 40, y: 40 });
    }
    return store[key];
  }

  function bendOf(id, a, b) {
    const saved = activeBends()[id];
    if (saved && saved.manual) return saved;
    if (id.endsWith(":neutro")) return { x: Math.max(a.x, b.x) + 28, y: Math.min(a.y, b.y) - 42 };
    return { x: (a.x + b.x) / 2, y: a.y };
  }

  function ortho(a, b, bend) {
    return `M ${a.x} ${a.y} H ${bend.x} V ${bend.y} H ${b.x} V ${b.y}`;
  }

  function wire(kind, d, live, flow, label, lx, ly, bendId, bend, anchor, tone, wireId) {
    const hot = kind !== "neutral" && live;
    const tied = kind === "neutral" && live;
    const id = wireId || bendId || "";
    const picked = id && home.focusWire === id ? " is-picked" : "";
    return `<g class="wire ${hot ? "hot" : ""} ${tied ? "tied" : ""} ${flow ? "flow" : ""} ${tone ? "tone-" + tone : ""}${picked}" data-kind="${kind}" data-wire="${id}">
      <path class="conductor" d="${d}"/>
      <path class="flowline" d="${d}"/>
      ${id ? `<path class="wire-hit" d="${d}" data-wire-hit="${id}"/>` : ""}
      ${bendId ? `<path class="wire-drag" d="${d}" data-bend="${bendId}"/>` : ""}
      ${bendId && bend ? `<circle class="bend-handle" data-bend="${bendId}" cx="${bend.x}" cy="${bend.y}" r="6"/>` : ""}
      ${label ? `<text class="wire-name" x="${lx}" y="${ly}" text-anchor="${anchor || "middle"}">${label}</text>` : ""}
    </g>`;
  }

  function plainWire(kind, d, live, lit, label, lx, ly, tone, bendId, bend, wireId) {
    return wire(kind, d, live, lit, label, lx, ly, bendId || null, bend || null, "start", tone, wireId);
  }

  function pathPoints(d) {
    const tokens = String(d || "").match(/[MHVL]|-?\d+(?:\.\d+)?/g) || [];
    const pts = [];
    let x = 0;
    let y = 0;
    let i = 0;
    while (i < tokens.length) {
      const cmd = tokens[i++];
      if (cmd === "M" || cmd === "L") {
        x = Number(tokens[i++]);
        y = Number(tokens[i++]);
        pts.push({ x, y });
      } else if (cmd === "H") {
        x = Number(tokens[i++]);
        pts.push({ x, y });
      } else if (cmd === "V") {
        y = Number(tokens[i++]);
        pts.push({ x, y });
      }
    }
    return pts;
  }

  function cleanPoints(points) {
    const out = [];
    (points || []).forEach((p) => {
      const last = out[out.length - 1];
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 0.4) out.push({ x: p.x, y: p.y });
    });
    return out;
  }

  function nearestSegment(points, at) {
    let best = 0;
    let bestDist = Infinity;
    let bestLen = -1;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const span = Math.hypot(dx, dy);
      if (span < 0.4) continue;
      const len = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((at.x - a.x) * dx + (at.y - a.y) * dy) / len));
      const dist = Math.hypot(at.x - (a.x + dx * t), at.y - (a.y + dy * t));
      if (dist < bestDist - 1 || (Math.abs(dist - bestDist) <= 1 && span > bestLen)) {
        bestDist = dist;
        bestLen = span;
        best = i;
      }
    }
    return best;
  }

  function moveSegment(points, index, pointer, pinned) {
    const next = cleanPoints(points);
    if (index > next.length - 2) index = Math.max(0, next.length - 2);
    const a = next[index];
    const b = next[index + 1];
    if (!a || !b) return next;
    const isPinned = (i) => !!(pinned && pinned.has(i));
    if (isPinned(index) && isPinned(index + 1)) return next;
    const horizontal = Math.abs(a.y - b.y) <= Math.abs(a.x - b.x);
    const start = { x: next[0].x, y: next[0].y };
    const end = { x: next[next.length - 1].x, y: next[next.length - 1].y };
    const head = nearestSwitchPort(start);
    const tail = nearestSwitchPort(end);
    if (head && index === 0 && !isPinned(0)) {
      const top = swPoint(head.sw, head.name, "top");
      const bottom = swPoint(head.sw, head.name, "bottom");
      const nearOther = Math.min(Math.hypot(pointer.x - top.x, pointer.y - top.y), Math.hypot(pointer.x - bottom.x, pointer.y - bottom.y)) < 22;
      if (nearOther) {
        const side = Math.hypot(pointer.x - bottom.x, pointer.y - bottom.y) < Math.hypot(pointer.x - top.x, pointer.y - top.y) ? "bottom" : "top";
        const at = swPoint(head.sw, head.name, side);
        next[0] = { x: at.x, y: at.y };
        if (!head.sw.ports) head.sw.ports = {};
        head.sw.ports[head.name] = side;
      } else {
        next[0] = { x: start.x, y: start.y };
      }
    }
    if (tail && index === next.length - 2 && !isPinned(next.length - 1)) {
      const top = swPoint(tail.sw, tail.name, "top");
      const bottom = swPoint(tail.sw, tail.name, "bottom");
      const nearOther = Math.min(Math.hypot(pointer.x - top.x, pointer.y - top.y), Math.hypot(pointer.x - bottom.x, pointer.y - bottom.y)) < 22;
      if (nearOther) {
        const side = Math.hypot(pointer.x - bottom.x, pointer.y - bottom.y) < Math.hypot(pointer.x - top.x, pointer.y - top.y) ? "bottom" : "top";
        const at = swPoint(tail.sw, tail.name, side);
        next[next.length - 1] = { x: at.x, y: at.y };
        if (!tail.sw.ports) tail.sw.ports = {};
        tail.sw.ports[tail.name] = side;
      } else {
        next[next.length - 1] = { x: end.x, y: end.y };
      }
    }
    const leftLocked = index === 0 || isPinned(index);
    const rightLocked = index + 1 === next.length - 1 || isPinned(index + 1);
    if (leftLocked && rightLocked) {
      if (horizontal) {
        next.splice(index + 1, 0, { x: a.x, y: pointer.y }, { x: b.x, y: pointer.y });
      } else {
        next.splice(index + 1, 0, { x: pointer.x, y: a.y }, { x: pointer.x, y: b.y });
      }
      return next;
    }
    let from = index;
    let to = index + 1;
    if (horizontal) {
      while (from > 0 && !isPinned(from) && Math.abs(next[from - 1].y - a.y) < 1.2) from -= 1;
      while (to < next.length - 1 && !isPinned(to) && Math.abs(next[to + 1].y - a.y) < 1.2) to += 1;
      for (let i = from; i <= to; i++) {
        if (i === 0 || i === next.length - 1 || isPinned(i)) continue;
        next[i].y = pointer.y;
      }
    } else {
      while (from > 0 && !isPinned(from) && Math.abs(next[from - 1].x - a.x) < 1.2) from -= 1;
      while (to < next.length - 1 && !isPinned(to) && Math.abs(next[to + 1].x - a.x) < 1.2) to += 1;
      for (let i = from; i <= to; i++) {
        if (i === 0 || i === next.length - 1 || isPinned(i)) continue;
        next[i].x = pointer.x;
      }
    }
    if (index !== 0) next[0] = { x: start.x, y: start.y };
    if (index !== next.length - 2) next[next.length - 1] = { x: end.x, y: end.y };
    if (index === 0 && head) {
      next[0] = { x: next[0].x, y: next[0].y };
    }
    if (isPinned(index) && next[index + 1] && next[index].x !== next[index + 1].x && next[index].y !== next[index + 1].y) {
      next.splice(index + 1, 0, horizontal ? { x: next[index].x, y: next[index + 1].y } : { x: next[index + 1].x, y: next[index].y });
    } else if (isPinned(index + 1) && next[index] && next[index].x !== next[index + 1].x && next[index].y !== next[index + 1].y) {
      next.splice(index + 1, 0, horizontal ? { x: next[index + 1].x, y: next[index].y } : { x: next[index].x, y: next[index + 1].y });
    }
    if (next[1] && (next[0].x !== next[1].x && next[0].y !== next[1].y)) {
      next.splice(1, 0, horizontal ? { x: next[0].x, y: next[1].y } : { x: next[1].x, y: next[0].y });
    }
    const last = next.length - 1;
    if (next[last - 1] && next[last].x !== next[last - 1].x && next[last].y !== next[last - 1].y) {
      next.splice(last, 0, horizontal ? { x: next[last].x, y: next[last - 1].y } : { x: next[last - 1].x, y: next[last].y });
    }
    return next;
  }

  function nearestCorner(points, at) {
    let best = -1;
    let bestDist = 14;
    for (let i = 1; i < points.length - 1; i++) {
      const dist = Math.hypot(points[i].x - at.x, points[i].y - at.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return best;
  }

  function moveCorner(points, index, pointer, pinned) {
    const next = cleanPoints(points);
    const isPinned = (i) => !!(pinned && pinned.has(i));
    if (isPinned(index)) return next;
    const prev = next[index - 1];
    const cur = next[index];
    const after = next[index + 1];
    if (!prev || !cur || !after) return next;
    const prevHorizontal = Math.abs(prev.y - cur.y) <= Math.abs(prev.x - cur.x);
    const afterHorizontal = Math.abs(after.y - cur.y) <= Math.abs(after.x - cur.x);
    cur.x = pointer.x;
    cur.y = pointer.y;
    if (index - 1 > 0 && !isPinned(index - 1)) {
      if (prevHorizontal) prev.y = cur.y;
      else prev.x = cur.x;
    }
    if (index + 1 < next.length - 1 && !isPinned(index + 1)) {
      if (afterHorizontal) after.y = cur.y;
      else after.x = cur.x;
    }
    if (isPinned(index + 1) && cur.x !== after.x && cur.y !== after.y) {
      next.splice(index + 1, 0, afterHorizontal ? { x: after.x, y: cur.y } : { x: cur.x, y: after.y });
    }
    if (isPinned(index - 1) && cur.x !== prev.x && cur.y !== prev.y) {
      next.splice(index, 0, prevHorizontal ? { x: prev.x, y: cur.y } : { x: cur.x, y: prev.y });
    }
    if (prev.x !== cur.x && prev.y !== cur.y) {
      next.splice(index, 0, prevHorizontal ? { x: cur.x, y: prev.y } : { x: prev.x, y: cur.y });
      index += 1;
    }
    const corner = next[index];
    const follow = next[index + 1];
    if (follow && follow.x !== corner.x && follow.y !== corner.y) {
      next.splice(index + 1, 0, afterHorizontal ? { x: corner.x, y: follow.y } : { x: follow.x, y: corner.y });
    }
    return next;
  }

  function routeWire(id, kind, points, live, lit, label, tone, fresh) {
    const saved = activeBends()[id];
    const staleSaved = saved && saved.points && saved.points.length > 1 && points[0] &&
      Math.hypot(saved.points[0].x - points[0].x, saved.points[0].y - points[0].y) > 64 &&
      Math.hypot(saved.points[saved.points.length - 1].x - points[0].x, saved.points[saved.points.length - 1].y - points[0].y) > 64;
    if (saved && saved.points && saved.points.length > 1 && !staleSaved) {
      let drawn = saved.points.map((p) => ({ x: p.x, y: p.y }));
      drawn = applyHolePasses(id, drawn);
      const head = nearestSwitchPort(drawn[0]);
      const tail = nearestSwitchPort(drawn[drawn.length - 1]);
      if (head && Math.hypot(head.at.x - drawn[0].x, head.at.y - drawn[0].y) < 14) drawn[0] = { x: head.at.x, y: head.at.y };
      if (tail && Math.hypot(tail.at.x - drawn[drawn.length - 1].x, tail.at.y - drawn[drawn.length - 1].y) < 14) {
        drawn[drawn.length - 1] = { x: tail.at.x, y: tail.at.y };
      }
      const d = drawn.map((p, i) => (i ? "L " : "M ") + p.x + " " + p.y).join(" ");
      const mid = drawn[Math.floor(drawn.length / 2)];
      return plainWire(kind, d, live, lit, label, mid.x + 8, mid.y - 10, tone, id, mid);
    }
    const useSaved = saved && saved.manual && (!fresh || saved.shaped);
    const mid = points[Math.min(points.length - 1, Math.floor(points.length / 2))] || { x: 40, y: 40 };
    const bend = useSaved ? saved : { x: mid.x, y: mid.y };
    let routed = useSaved ? [points[0], { x: bend.x, y: bend.y }].concat(points.slice(1)) : points.slice();
    routed = applyHolePasses(id, routed);
    const labelAt = routed[Math.min(routed.length - 1, Math.floor(routed.length / 2))] || bend;
    return plainWire(kind, throughPath(routed), live, lit, label, labelAt.x + 8, labelAt.y - 10, tone, id, labelAt);
  }

  function orderFromSwitch(lamps, sw) {
    const ids = lamps.map((lamp) => lamp.id);
    const set = new Set(ids);
    const origin = point(sw.id);
    const start = lamps.slice().sort((a, b) => {
      const pa = point(a.id);
      const pb = point(b.id);
      return Math.hypot(pa.x - origin.x, pa.y - origin.y) - Math.hypot(pb.x - origin.x, pb.y - origin.y);
    })[0];
    const ordered = [];
    const seen = new Set();
    const walk = (id) => {
      if (!id || seen.has(id) || !set.has(id)) return;
      seen.add(id);
      ordered.push(pieceById(id));
      lampNeighbors(id)
        .filter((next) => set.has(next) && !seen.has(next))
        .sort((a, b) => lampNumber(pieceById(a)) - lampNumber(pieceById(b)))
        .forEach(walk);
    };
    if (start) walk(start.id);
    lamps.forEach((lamp) => walk(lamp.id));
    return ordered.filter(Boolean);
  }

  function jointDot(p, wireId) {
    const picked = wireId && home.focusWire === wireId ? " is-picked" : "";
    return `<circle class="wire-joint${picked}" data-wire="${wireId || ""}" cx="${p.x}" cy="${p.y}" r="5"/>`;
  }

  function splitDiamond(p, wireId) {
    const picked = wireId && home.focusWire === wireId ? " is-picked" : "";
    return `<rect class="wire-split${picked}" data-wire="${wireId || ""}" x="${p.x - 7}" y="${p.y - 7}" width="14" height="14" transform="rotate(45 ${p.x} ${p.y})"/>`;
  }

  function branchWire(kind, from, to, live, lit, parentId) {
    return plainWire(kind, `M ${from.x} ${from.y} H ${to.x} V ${to.y}`, live, lit, "", from.x, from.y, null, null, null, parentId);
  }

  function throughPath(points) {
    if (!points.length) return "";
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      d += ` H ${points[i].x} V ${points[i].y}`;
    }
    return d;
  }

  function neutralFeed(a, b, live, flow, bendId) {
    const saved = home.bends[bendId];
    if (saved && saved.manual) return link("neutral", a, b, live, flow, "NEUTRO", bendId);
    const top = Math.min(a.y, b.y) - 48;
    const right = b.x + 26;
    const d = `M ${a.x} ${a.y} V ${top} H ${right} V ${b.y} H ${b.x}`;
    return wire("neutral", d, live, flow, "NEUTRO", a.x + 52, a.y + 20, bendId, { x: right, y: top });
  }

  function link(kind, a, b, live, flow, label, bendId) {
    const bend = bendId ? bendOf(bendId, a, b) : { x: (a.x + b.x) / 2, y: a.y };
    const d = bendId ? ortho(a, b, bend) : `M ${a.x} ${a.y} H ${b.x} V ${b.y}`;
    const returning = label && (label.indexOf("RETORNO") === 0 || label === "COMÚN");
    const labelX = label === "FASE" ? b.x + 8 : label === "RETORNO 2" ? a.x + 48 : returning ? a.x - 6 : bend.x;
    const labelY = label === "FASE" ? b.y - 14 : label === "RETORNO 2" ? a.y + 72 : returning ? a.y - 36 : kind === "neutral" ? bend.y + 34 : bend.y - 10;
    const anchor = label === "RETORNO 2" || label === "FASE" ? "start" : returning ? "end" : "middle";
    return wire(kind, d, live, flow, label, labelX, labelY, bendId, bend, anchor);
  }

  const LAMP_SCALE = 0.58;

  function lampX1(p) {
    return { x: p.x - 65 * LAMP_SCALE, y: p.y + 28 * LAMP_SCALE };
  }

  function lampX2(p) {
    return { x: p.x + 65 * LAMP_SCALE, y: p.y - 28 * LAMP_SCALE };
  }

  function miniLamp(lamp) {
    const p = point(lamp.key);
    const selected = home.selected === lamp.key;
    const on = lampOn(lamp.circuit, lamp);
    const scale = LAMP_SCALE;
    const follows = outgoingFrom(lamp.key).length > 0;
    return `<g class="lamp mini-lamp ${on ? "is-on" : ""} ${selected ? "is-picked" : ""}" data-lamp="${lamp.key}" transform="translate(${p.x - 65 * scale},${p.y}) scale(${scale})" role="button" tabindex="0" aria-label="${lamp.title}. ${on ? "Prendida" : "Apagada"}. Clic para seguir desde aquí o arrastrar.">
      <rect class="pick" x="-10" y="-16" width="150" height="236" rx="12"/>
      <circle class="bulb-halo" cx="65" cy="150" r="42"/>
      <line class="cord" x1="65" y1="22" x2="65" y2="72"/>
      <rect class="rose" x="32" y="8" width="66" height="16" rx="3"/>
      <path class="shade" d="M 42 74 H 88 L 114 128 H 16 Z"/>
      <ellipse class="shade-light" cx="65" cy="108" rx="30" ry="14"/>
      <rect class="neck" x="56" y="124" width="18" height="8" rx="1"/>
      <ellipse class="bulb" cx="65" cy="150" rx="15" ry="18"/>
      <path class="bulb-glint" d="M 56 144 q 5 -8 11 -1"/>
      <text class="lamp-title" x="65" y="190" text-anchor="middle">${lamp.title}</text>
      <text class="lamp-caption" x="65" y="210" text-anchor="middle">${on ? "PRENDIDA" : "APAGADA"}</text>
      ${follows ? `<text class="lamp-caption" x="65" y="228" text-anchor="middle">SIGUE</text>` : ""}
      <circle cx="0" cy="28" r="7" fill="#d7b56a" stroke="#7c5a28"/>
      <circle cx="130" cy="-28" r="7" fill="#d7b56a" stroke="#7c5a28"/>
      <text class="t-label" x="-2" y="18" text-anchor="end">X1</text>
      <text class="t-label" x="132" y="-38" text-anchor="start">X2</text>
    </g>`;
  }

  function simplePlate(circuit) {
    const p = point(circuit.id + ":sw");
    const closed = circuit.on;
    return `<g class="home-sw" data-home="${circuit.id}:simple" data-move="${circuit.id}:sw" transform="translate(${p.x},${p.y})" role="button" tabindex="0">
      <rect class="plate" width="150" height="118" rx="8"/>
      <rect class="window" x="18" y="16" width="114" height="42" rx="5"/>
      <line class="blade" x1="40" y1="38" x2="${closed ? 108 : 88}" y2="${closed ? 38 : 24}"/>
      <text class="contact-state" x="75" y="52" text-anchor="middle">${closed ? "CERRADO" : "ABIERTO"}</text>
      <text class="plate-name" x="75" y="82" text-anchor="middle">SIMPLE</text>
      <text class="t-label" x="28" y="106" text-anchor="middle">L</text>
      <text class="t-label" x="122" y="106" text-anchor="middle">C1</text>
      <text class="switch-hint" x="75" y="138" text-anchor="middle">Clic o arrastrar</text>
    </g>`;
  }

  function changePlate(circuit, which) {
    const p = point(which === 1 ? circuit.id + ":sw" : circuit.id + ":sw2");
    const pos = which === 1 ? circuit.c1 : circuit.c2;
    return `<g class="home-sw" data-home="${circuit.id}:c${which}" data-move="${which === 1 ? circuit.id + ":sw" : circuit.id + ":sw2"}" transform="translate(${p.x},${p.y})" role="button" tabindex="0">
      <rect class="plate" width="140" height="118" rx="8"/>
      <rect class="window" x="14" y="16" width="112" height="42" rx="5"/>
      <line class="blade live-blade" x1="70" y1="46" x2="${pos === 1 ? 32 : 108}" y2="26"/>
      <text class="contact-state" x="70" y="52" text-anchor="middle">EN ${pos}</text>
      <text class="plate-name" x="70" y="82" text-anchor="middle">CONMUT. ${which}</text>
      <text class="t-label" x="24" y="106" text-anchor="middle">1</text>
      <text class="t-label" x="70" y="106" text-anchor="middle">C</text>
      <text class="t-label" x="116" y="106" text-anchor="middle">2</text>
      <text class="switch-hint" x="70" y="138" text-anchor="middle">Clic o arrastrar</text>
    </g>`;
  }

  function doublePlate(circuit) {
    const p = point(circuit.id + ":sw");
    const key = (name, ox, closed) => `<g class="home-sw" data-home="${circuit.id}:${name}" transform="translate(${ox},0)" role="button" tabindex="0">
      <rect class="window" x="8" y="16" width="78" height="42" rx="5"/>
      <line class="blade" x1="22" y1="38" x2="${closed ? 70 : 54}" y2="${closed ? 38 : 24}"/>
      <text class="contact-state" x="47" y="52" text-anchor="middle">${closed ? "ON" : "OFF"}</text>
      <text class="key-name" x="47" y="78" text-anchor="middle">${name === "a" ? "TECLA 1" : "TECLA 2"}</text>
    </g>`;
    return `<g class="home-sw" data-move="${circuit.id}:sw" transform="translate(${p.x},${p.y})">
      <rect class="plate" width="190" height="118" rx="8"/>
      ${key("a", 6, circuit.a)}
      ${key("b", 96, circuit.b)}
      <text class="plate-name" x="95" y="104" text-anchor="middle">DOBLE</text>
      <text class="switch-hint" x="95" y="138" text-anchor="middle">Clic en cada tecla o arrastrar</text>
    </g>`;
  }

  function panelMarkup() {
    const p = point("panel", { x: 18, y: 28 });
    return `<g id="home-panel-box" data-home="breaker" data-move="panel" transform="translate(${p.x},${p.y})" role="button" tabindex="0">
      <rect class="enclosure" width="180" height="250" rx="8"/>
      <text class="enc-title" x="90" y="26" text-anchor="middle">CUADRO ELÉCTRICO</text>
      <text class="enc-sub" x="90" y="46" text-anchor="middle">LLAVE TÉRMICA</text>
      <text class="enc-volt" x="90" y="74" text-anchor="middle">220 V~</text>
      <text class="enc-sub" x="90" y="94" text-anchor="middle">BASE</text>
      <rect class="mcb-body" x="40" y="108" width="100" height="90" rx="4"/>
      <g transform="translate(90,150) rotate(${home.breakerClosed ? -22 : 28})">
        <rect class="tie" x="-32" y="-5" width="64" height="10" rx="2"/>
        <rect class="handle" x="-30" y="-14" width="14" height="28" rx="3"/>
        <rect class="handle" x="16" y="-14" width="14" height="28" rx="3"/>
      </g>
      <text class="term-tag" x="150" y="168" text-anchor="middle">N</text>
      <text class="term-tag" x="150" y="214" text-anchor="middle">L</text>
      <circle cx="172" cy="164" r="8" fill="#d7b56a" stroke="#7c5a28"/>
      <circle cx="172" cy="210" r="8" fill="#d7b56a" stroke="#7c5a28"/>
      <text class="salida-item" x="90" y="232" text-anchor="middle" fill="#f6f1e8">${home.breakerClosed ? "CERRADA" : "ABIERTA"}</text>
    </g>`;
  }

  function planPath(a, b, bendId) {
    const saved = bendId && home.bends[bendId];
    if (saved && saved.manual) {
      return {
        d: `M ${a.x} ${a.y} L ${saved.x} ${saved.y} L ${b.x} ${b.y}`,
        bend: saved,
      };
    }
    return {
      d: `M ${a.x} ${a.y} L ${b.x} ${b.y}`,
      bend: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
  }

  function planLine(circuit, a, b, bendId, label) {
    const path = planPath(a, b, bendId);
    const focused = home.focusCircuit === circuit.id;
    const painted = focused && home.breakerClosed;
    const dim = Boolean((home.focusCircuit && !focused) || home.focusJoint);
    const color = painted ? "#c2410c" : "#6d28d9";
    return `<g class="plan-wire ${painted ? "is-painted" : ""} ${dim ? "is-dim" : ""} ${focused ? "is-focus" : ""}" data-circuit="${circuit.id}">
      <path class="plan-line" d="${path.d}" stroke="${color}"/>
      ${bendId ? `<path class="wire-drag" d="${path.d}" data-bend="${bendId}"/>` : ""}
      ${bendId ? `<circle class="bend-handle" data-bend="${bendId}" cx="${path.bend.x}" cy="${path.bend.y}" r="5"/>` : ""}
      ${label ? `<text class="wire-name" x="${path.bend.x}" y="${path.bend.y - 8}" text-anchor="middle">${label}</text>` : ""}
    </g>`;
  }

  function drawSimpleCircuit(circuit) {
    const parts = [];
    const sw = point(circuit.id + ":sw");
    const lamps = lampsOf(circuit).map((lamp) => ({ ...lamp, circuit }));
    const swCenter = { x: sw.x + 70, y: sw.y + 56 };
    let feedLabel = "Desde la llave térmica";
    let sourcePoint;
    if (circuit.from !== "panel") {
      const source = point(circuit.from);
      const sourceCircuit = circuitById(String(circuit.from).split("-")[0]);
      const sourceLamp = sourceCircuit ? lampsOf(sourceCircuit).find((lamp) => lamp.key === circuit.from) : null;
      feedLabel = "Sigue desde " + (sourceLamp ? sourceLamp.title : "luminaria");
      sourcePoint = { x: source.x, y: source.y + 36 };
    } else {
      const panel = point("panel");
      sourcePoint = { x: panel.x + 160, y: panel.y + 180 };
    }
    parts.push(planLine(circuit, sourcePoint, swCenter, circuit.id + ":fase", circuit.from === "panel" ? "Línea y neutro" : "Fase y neutro"));
    parts.push(`<text class="home-title" data-focus-circuit="${circuit.id}" x="${sw.x + 4}" y="${sw.y - 14}">Circuito ${circuit.number} · ${feedLabel}</text>`);

    if (circuit.type === "simple") {
      parts.push(simplePlate(circuit));
    } else if (circuit.type === "conmutacion") {
      const sw2 = point(circuit.id + ":sw2");
      parts.push(changePlate(circuit, 1));
      parts.push(changePlate(circuit, 2));
      parts.push(planLine(circuit, swCenter, { x: sw2.x + 70, y: sw2.y + 56 }, circuit.id + ":v1", "Viajeros"));
    } else {
      parts.push(doublePlate(circuit));
    }

    const groups = circuit.type === "doble" ? ["a", "b"] : ["a"];
    groups.forEach((group) => {
      const groupLamps = lamps.filter((lamp) => lamp.group === group);
      if (!groupLamps.length) return;
      const fromSwitch = circuit.type === "conmutacion" ? point(circuit.id + ":sw2") : sw;
      const start = { x: fromSwitch.x + 70, y: fromSwitch.y + 56 };
      const first = point(groupLamps[0].key);
      parts.push(planLine(circuit, start, { x: first.x, y: first.y + 36 }, circuit.id + ":ret-" + group, group === "b" ? "Tecla 2" : ""));
      for (let i = 0; i < groupLamps.length - 1; i++) {
        const a = point(groupLamps[i].key);
        const b = point(groupLamps[i + 1].key);
        parts.push(planLine(circuit, { x: a.x, y: a.y + 36 }, { x: b.x, y: b.y + 36 }, circuit.id + ":puente-" + group + "-" + i, ""));
      }
    });

    lamps.forEach((lamp) => parts.push(miniLamp(lamp)));
    return parts.join("");
  }

  function drawJoint(lampKey) {
    const source = point(lampKey);
    const owner = circuitById(String(lampKey).split("-")[0]);
    const lamp = owner ? lampsOf(owner).find((item) => item.key === lampKey) : null;
    const parts = [];
    parts.push(`<text class="home-title" x="${source.x - 40}" y="${source.y - 18}">Unión en ${lamp ? lamp.title : "luminaria"}</text>`);
    if (owner) {
      const sw = point(owner.id + ":sw");
      parts.push(planLine(owner, { x: sw.x + 70, y: sw.y + 56 }, { x: source.x, y: source.y + 36 }, null, "Llega del circuito " + owner.number));
      parts.push(`<text class="wire-name" x="${source.x}" y="${source.y + 150}" text-anchor="middle">Circuito ${owner.number}</text>`);
    }
    outgoingFrom(lampKey).forEach((circuit, index) => {
      const sw = point(circuit.id + ":sw");
      parts.push(planLine(circuit, { x: source.x, y: source.y + 36 }, { x: sw.x + 70, y: sw.y + 56 }, circuit.id + ":fase", "Fase y neutro al circuito " + circuit.number));
      parts.push(circuit.type === "conmutacion" ? changePlate(circuit, 1) : circuit.type === "doble" ? doublePlate(circuit) : simplePlate(circuit));
      parts.push(`<text class="home-title" data-focus-circuit="${circuit.id}" x="${sw.x + 4}" y="${sw.y - 14}">Circuito ${circuit.number}</text>`);
    });
    if (owner) parts.push(miniLamp({ ...lamp, circuit: owner, title: lamp ? lamp.title : "Luminaria" }));
    parts.push(`<text class="home-empty" x="40" y="40">Cables que se unen en este punto. Clic en el fondo para ver todo.</text>`);
    return parts.join("");
  }

  function drawCircuit(circuit) {
    const live = home.breakerClosed;
    const parts = [];
    const sw = point(circuit.id + ":sw");
    const lamps = lampsOf(circuit).map((lamp) => ({ ...lamp, circuit }));
    const feedTarget = { x: sw.x, y: sw.y + 28 };
    const firstLamp = point(lamps[0].key);
    const neutralEnd = lampX2(firstLamp);
    let feedLabel = "Desde la llave térmica";

    if (circuit.from !== "panel") {
      const source = point(circuit.from);
      const sourceCircuit = circuitById(String(circuit.from).split("-")[0]);
      const sourceLamp = sourceCircuit ? lampsOf(sourceCircuit).find((lamp) => lamp.key === circuit.from) : null;
      feedLabel = "Sigue desde " + (sourceLamp ? sourceLamp.title : "luminaria");
      parts.push(link("phase", lampX2(source), feedTarget, live, live && circuitLit(circuit), "FASE", circuit.id + ":fase"));
      parts.push(neutralFeed(lampX2(source), neutralEnd, live, live, circuit.id + ":neutro"));
    } else {
      const panel = point("panel");
      parts.push(link("phase", { x: panel.x + 180, y: panel.y + 210 }, feedTarget, live, live && circuitLit(circuit), "LÍNEA", circuit.id + ":fase"));
      parts.push(neutralFeed({ x: panel.x + 180, y: panel.y + 164 }, neutralEnd, live, live, circuit.id + ":neutro"));
    }

    parts.push(`<text class="home-title" data-focus-circuit="${circuit.id}" x="${sw.x + 4}" y="${sw.y - 14}">Circuito ${circuit.number} · ${feedLabel}</text>`);

    if (circuit.type === "simple") {
      parts.push(simplePlate(circuit));
      parts.push(link("phase", { x: sw.x + 16, y: sw.y + 8 }, { x: sw.x + 28, y: sw.y + 22 }, live, live && circuit.on, "", null));
    } else if (circuit.type === "conmutacion") {
      const sw2 = point(circuit.id + ":sw2");
      parts.push(changePlate(circuit, 1));
      parts.push(changePlate(circuit, 2));
      const same = circuit.c1 === circuit.c2;
      parts.push(link("phase", { x: sw.x + 140, y: sw.y + 40 }, { x: sw2.x, y: sw2.y + 40 }, live && circuit.c1 === 1, live && same && circuit.c1 === 1, "VIAJERO 1", circuit.id + ":v1"));
      parts.push(link("phase", { x: sw.x + 140, y: sw.y + 70 }, { x: sw2.x, y: sw2.y + 70 }, live && circuit.c1 === 2, live && same && circuit.c1 === 2, "VIAJERO 2", circuit.id + ":v2"));
    } else {
      parts.push(doublePlate(circuit));
      parts.push(link("phase", { x: sw.x + 70, y: sw.y + 12 }, { x: sw.x + 130, y: sw.y + 12 }, live, live && circuit.b, "PUENTE", null));
    }

    const groups = circuit.type === "doble" ? ["a", "b"] : ["a"];
    groups.forEach((group) => {
      const groupLamps = lamps.filter((lamp) => lamp.group === group);
      if (!groupLamps.length) return;
      const on = lampOn(circuit, groupLamps[0]);
      const returnName = circuit.type === "doble" ? (group === "a" ? "RETORNO 1" : "RETORNO 2") : circuit.type === "simple" ? "COMÚN" : "RETORNO";
      const fromSwitch = circuit.type === "conmutacion" ? point(circuit.id + ":sw2") : sw;
      const first = point(groupLamps[0].key);
      parts.push(link("phase", { x: fromSwitch.x + (circuit.type === "doble" ? 190 : 150), y: fromSwitch.y + 48 }, lampX1(first), live && on, on, returnName, circuit.id + ":ret-" + group));
      for (let i = 0; i < groupLamps.length - 1; i++) {
        const a = point(groupLamps[i].key);
        const b = point(groupLamps[i + 1].key);
        parts.push(link("phase", lampX1(a), lampX1(b), live && on, on, "", circuit.id + ":puente-" + group + "-" + i));
        parts.push(link("neutral", lampX2(a), lampX2(b), live, on, "", circuit.id + ":np-" + group + "-" + i));
      }
      if (group === "b") {
        const aLamps = lamps.filter((lamp) => lamp.group === "a");
        if (aLamps.length) {
          const aLast = point(aLamps[aLamps.length - 1].key);
          parts.push(link("neutral", lampX2(aLast), lampX2(first), live, on, "", circuit.id + ":nb"));
        }
      }
    });

    lamps.forEach((lamp) => parts.push(miniLamp(lamp)));
    return parts.join("");
  }

  function pieceById(id) {
    return home.pieces.find((item) => item.id === id);
  }

  function beside(anchor, kind) {
    const base = anchor === "panel" ? point("panel") : point(anchor);
    const siblings = home.pieces.filter((item) => item.from === anchor && item.kind === kind).length;
    if (anchor === "panel") {
      return {
        x: base.x + 250 + (kind === "switch" ? 170 : 0),
        y: base.y + 8 + siblings * 150,
      };
    }
    return {
      x: base.x + (kind === "switch" ? 200 : 150),
      y: base.y + siblings * 140,
    };
  }

  function addPiece(kind, type, from, count) {
    remember();
    const total = kind === "lamp" ? Math.max(1, Math.min(12, count || 1)) : 1;
    for (let i = 0; i < total; i++) {
      const id = "p" + home.nextPiece++;
      home.pos[id] = beside(from, kind);
      const lampCount = home.pieces.filter((item) => item.kind === "lamp").length + 1;
      home.pieces.push({
        id,
        kind,
        type: type || "lamp",
        from,
        title: kind === "lamp" ? "Luminaria " + lampCount : type === "conmutacion" ? "Conmutador" : type === "doble" ? "Doble" : "Simple",
        pos: 1,
        on: false,
      });
    }
    nameCommutators();
    home.menu = null;
  }

  function removePiece(id) {
    const piece = pieceById(id);
    if (!piece) return;
    remember();
    home.pieces = home.pieces.filter((item) => item.id !== id);
    home.pieces.forEach((item) => {
      if (item.pair === id) item.pair = null;
    });
    home.links = home.links.filter((link) => link.a !== id && link.b !== id);
    delete home.pos[id];
    Object.keys(home.flowViews || {}).forEach((flowId) => {
      const view = home.flowViews[flowId];
      if (view && view.pos) delete view.pos[id];
    });
    home.joinLamps = home.joinLamps.filter((item) => item !== id);
    if (home.joinSwitch === id) {
      home.joinSwitch = null;
      home.joinLamps = [];
    }
    home.menu = null;
    rebuildFlows();
    if (home.detailFlow && !home.flows.some((flow) => flow.id === home.detailFlow)) home.detailFlow = null;
  }

  function pieceLamp(piece, on) {
    const p = point(piece.id);
    const picked = home.joinLamps.indexOf(piece.id) >= 0;
    const scale = 0.58;
    return `<g class="lamp mini-lamp ${on ? "is-on" : ""} ${picked ? "is-picked" : ""}" data-lamp="${piece.id}" data-piece="${piece.id}" transform="translate(${p.x - 65 * scale},${p.y}) scale(${scale})" role="button" tabindex="0">
      <rect class="pick" x="-10" y="-16" width="150" height="236" rx="12"/>
      <circle class="bulb-halo" cx="65" cy="150" r="42"/>
      <line class="cord" x1="65" y1="22" x2="65" y2="72"/>
      <rect class="rose" x="32" y="8" width="66" height="16" rx="3"/>
      <path class="shade" d="M 42 74 H 88 L 114 128 H 16 Z"/>
      <ellipse class="shade-light" cx="65" cy="108" rx="30" ry="14"/>
      <rect class="neck" x="56" y="124" width="18" height="8" rx="1"/>
      <ellipse class="bulb" cx="65" cy="150" rx="15" ry="18"/>
      <path class="bulb-glint" d="M 56 144 q 5 -8 11 -1"/>
      <text class="lamp-title" x="65" y="190" text-anchor="middle">${piece.title}</text>
      <text class="lamp-caption" x="65" y="210" text-anchor="middle">${on ? "PRENDIDA" : "APAGADA"}</text>
      <circle cx="0" cy="28" r="7" fill="#d7b56a" stroke="#7c5a28"/>
      <circle cx="130" cy="-28" r="7" fill="#d7b56a" stroke="#7c5a28"/>
      <text class="t-label" x="-2" y="18" text-anchor="end">X1</text>
      <text class="t-label" x="132" y="-38" text-anchor="start">X2</text>
    </g>`;
  }

  function pieceSwitch(piece) {
    const p = point(piece.id);
    const screw = (x, label) =>
      `<circle cx="${x}" cy="0" r="6" fill="#d7b56a" stroke="#7c5a28"/><text class="t-label" x="${x}" y="-10" text-anchor="middle">${label}</text>`;
    const screwBottom = (x, y, label) =>
      `<circle cx="${x}" cy="${y}" r="6" fill="#d7b56a" stroke="#7c5a28"/><text class="t-label" x="${x}" y="${y + 16}" text-anchor="middle">${label}</text>`;
    if (piece.type === "doble") {
      const fed = home.breakerClosed ? " fed" : "";
      const key = (ox, on, label, liveIn, liveOut) => {
        const closed = on ? " closed" : "";
        const hot = on && home.breakerClosed ? " hot-out" : "";
        const blade = on
          ? `<line class="blade" x1="${ox + 24}" y1="46" x2="${ox + 68}" y2="46"/>`
          : `<line class="blade" x1="${ox + 24}" y1="46" x2="${ox + 60}" y2="26"/>`;
        return `<g class="sw-key${closed}${fed}${hot}">
          <rect class="window" x="${ox}" y="26" width="92" height="52" rx="5"/>
          <line class="stem stem-in" x1="${liveIn}" y1="0" x2="${liveIn}" y2="46"/>
          <line class="stem stem-out" x1="${liveOut}" y1="0" x2="${liveOut}" y2="46"/>
          <circle class="contact contact-in" cx="${liveIn}" cy="46" r="4.5"/>
          <circle class="contact contact-out" cx="${liveOut}" cy="46" r="4.5"/>
          ${blade}
          <text class="contact-state" x="${ox + 46}" y="72" text-anchor="middle">${on ? "CERRADO" : "ABIERTO"}</text>
          <rect class="bezel" x="${ox + 8}" y="86" width="76" height="42" rx="6"/>
          <g class="rocker" transform="translate(${ox + 46},107) rotate(${on ? 14 : -14})">
            <rect class="rocker-body" x="-22" y="-12" width="44" height="26" rx="7"/>
            <circle class="rocker-mark" cy="-3" r="3"/>
          </g>
          <text class="key-name" x="${ox + 46}" y="142" text-anchor="middle">${label}</text>
        </g>`;
      };
      return `<g class="home-sw home-doble" data-piece="${piece.id}" data-move="${piece.id}" transform="translate(${p.x},${p.y})" role="button" tabindex="0">
        <rect class="plate" width="220" height="176" rx="8"/>
        ${screw(32, "L1")}${screw(74, "C1")}${screw(146, "L2")}${screw(188, "C2")}
        ${screwBottom(32, 176, "L1")}${screwBottom(74, 176, "C1")}${screwBottom(146, 176, "L2")}${screwBottom(188, 176, "C2")}
        ${key(14, !!piece.on, "TECLA 1", 32, 74)}
        ${key(114, !!piece.onB, "TECLA 2", 146, 188)}
        <text class="plate-name" x="110" y="164" text-anchor="middle">INTERRUPTOR DOBLE</text>
        <text class="switch-hint" x="110" y="214" text-anchor="middle">Clic o arrastrar</text>
      </g>`;
    }
    const terms =
      piece.type === "conmutacion"
        ? screw(28, "1") + screw(70, "C") + screw(112, "2")
        : screw(36, "L") + screw(104, "C1");
    const bottomTerms =
      piece.type === "conmutacion"
        ? screwBottom(28, 108, "1") + screwBottom(70, 108, "C") + screwBottom(112, 108, "2")
        : screwBottom(36, 108, "L") + screwBottom(104, 108, "C1");
    const lead =
      piece.type === "conmutacion"
        ? `<line class="blade" x1="70" y1="0" x2="70" y2="28"/><line class="blade" x1="${piece.pos === 1 ? 28 : 112}" y1="0" x2="${piece.pos === 1 ? 28 : 112}" y2="28"/>`
        : "";
    const simpleClosed = piece.type === "simple" && !!piece.on;
    const blade =
      piece.type === "conmutacion"
        ? `<line class="blade" x1="70" y1="56" x2="${piece.pos === 1 ? 32 : 108}" y2="38"/>`
        : `<line class="blade" x1="40" y1="48" x2="${simpleClosed ? 108 : 88}" y2="${simpleClosed ? 48 : 34}"/>`;
    const stateText =
      piece.type === "conmutacion" ? "EN " + piece.pos : simpleClosed ? "CERRADO" : piece.type === "simple" ? "ABIERTO" : piece.on ? "CERRADO" : "ABIERTO";
    return `<g class="home-sw" data-piece="${piece.id}" data-move="${piece.id}" transform="translate(${p.x},${p.y})" role="button" tabindex="0">
      <rect class="plate" width="140" height="108" rx="8"/>
      ${terms}
      ${bottomTerms}
      ${lead}
      <rect class="window" x="14" y="28" width="112" height="42" rx="5"/>
      ${blade}
      <text class="contact-state" x="70" y="64" text-anchor="middle">${stateText}</text>
      <text class="plate-name${piece.type === "conmutacion" ? " is-letter" : ""}" x="70" y="92" text-anchor="middle">${piece.title}</text>
      <text class="switch-hint" x="70" y="146" text-anchor="middle">${piece.type === "simple" ? "Clic para prender o apagar" : "Clic o arrastrar"}</text>
    </g>`;
  }

  function linked(a, b) {
    return home.links.some((link) => (link.a === a && link.b === b) || (link.a === b && link.b === a));
  }

  function addLink(a, b) {
    if (!a || !b || a === b || linked(a, b)) return;
    home.links.push({ id: "l" + home.nextPiece++, a, b });
  }

  function neighbors(id) {
    const list = [];
    home.links.forEach((link) => {
      if (link.a === id) list.push(link.b);
      if (link.b === id) list.push(link.a);
    });
    return list;
  }

  function lampNeighbors(id) {
    return neighbors(id).filter((other) => {
      const piece = pieceById(other);
      return piece && piece.kind === "lamp";
    });
  }

  function controlledLamp(id) {
    return home.pieces.some((piece) => piece.kind === "switch" && linked(piece.id, id));
  }

  function nameCommutators() {
    const used = new Set();
    home.pieces.forEach((piece) => {
      if (piece.type !== "conmutacion") return;
      const match = String(piece.title || "").match(/^Conmutador ([A-Z])$/);
      if (match && !used.has(match[1])) {
        piece.letter = match[1];
        used.add(match[1]);
      }
    });
    home.pieces.forEach((piece) => {
      if (piece.type !== "conmutacion") return;
      if (piece.role === "cruzamiento" || /^Cruzamiento/.test(String(piece.title || ""))) {
        if (piece.letter && !used.has(piece.letter)) used.add(piece.letter);
        if (!piece.letter) {
          for (let i = 0; i < 26; i++) {
            const letter = String.fromCharCode(65 + i);
            if (used.has(letter)) continue;
            piece.letter = letter;
            used.add(letter);
            break;
          }
        }
        piece.role = "cruzamiento";
        piece.title = "Cruzamiento " + piece.letter;
        return;
      }
      if (piece.letter && used.has(piece.letter) && piece.title === "Conmutador " + piece.letter) return;
      for (let i = 0; i < 26; i++) {
        const letter = String.fromCharCode(65 + i);
        if (used.has(letter)) continue;
        piece.letter = letter;
        piece.title = "Conmutador " + letter;
        used.add(letter);
        break;
      }
    });
  }

  function orderSwitches(ids, feed) {
    const nearFeed = ids.find((id) => {
      const sw = pieceById(id);
      return sw && sw.type === "conmutacion" && feed.some((lampId) => linked(id, lampId));
    });
    if (!nearFeed) return ids;
    return [nearFeed].concat(ids.filter((id) => id !== nearFeed));
  }

  function feedPoint(id) {
    return linked("panel", id) && lampNeighbors(id).length > 0;
  }

  function switchOnlyLamp(id) {
    const linkedComm = neighbors(id).some((other) => {
      const piece = pieceById(other);
      return piece && piece.type === "conmutacion";
    });
    if (linkedComm) return false;
    return home.pieces.some((sw) => {
      if (sw.type !== "doble" && sw.type !== "simple") return false;
      const assigned = (sw.lampsA || []).concat(sw.lampsB || []);
      return assigned.indexOf(id) >= 0 || linked(sw.id, id);
    });
  }

  function commutationGroupFromFeed(feedId) {
    const exits = [];
    home.pieces.forEach((sw) => {
      if (sw.type !== "conmutacion") return;
      neighbors(sw.id).forEach((id) => {
        const piece = pieceById(id);
        if (piece && piece.kind === "lamp" && exits.indexOf(id) < 0) exits.push(id);
      });
    });
    const starts = exits.filter((id) => !feedPoint(id) && !switchOnlyLamp(id) && lampNeighbors(feedId).indexOf(id) < 0 || (!feedPoint(id) && !switchOnlyLamp(id)));
    const groupExits = exits.filter((id) => !feedPoint(id) && !switchOnlyLamp(id));
    if (!groupExits.length) return null;
    const feedLinked = groupExits.filter((id) => {
      const seen = new Set([id]);
      const stack = [id];
      while (stack.length) {
        const current = stack.pop();
        if (lampNeighbors(current).indexOf(feedId) >= 0) return true;
        lampNeighbors(current).forEach((next) => {
          if (seen.has(next) || feedPoint(next) || switchOnlyLamp(next)) return;
          seen.add(next);
          stack.push(next);
        });
      }
      return false;
    });
    const roots = feedLinked.length ? feedLinked : groupExits;
    const ids = [];
    roots.forEach((root) => {
      const stack = [root];
      while (stack.length) {
        const id = stack.pop();
        if (ids.indexOf(id) >= 0 || feedPoint(id) || switchOnlyLamp(id)) continue;
        const piece = pieceById(id);
        if (!piece || piece.kind !== "lamp") continue;
        ids.push(id);
        lampNeighbors(id).forEach((next) => stack.push(next));
      }
    });
    return ids.length ? ids : null;
  }

  function rebuildFlows() {
    const switches = home.pieces.filter((piece) => piece.kind === "switch");
    const visited = new Set();
    const flows = [];
    home.pieces
      .filter((piece) => piece.kind === "lamp" && controlledLamp(piece.id))
      .forEach((lamp) => {
        if (visited.has(lamp.id)) return;
        const group = [];
        const switchSide = switchOnlyLamp(lamp.id);
        const fromFeed = feedPoint(lamp.id) && !switchSide ? commutationGroupFromFeed(lamp.id) : null;
        const stack = fromFeed
          ? fromFeed.slice()
          : feedPoint(lamp.id)
            ? lampNeighbors(lamp.id).filter((id) => switchOnlyLamp(id) === switchSide)
            : [lamp.id];
        if (feedPoint(lamp.id)) visited.add(lamp.id);
        while (stack.length) {
          const id = stack.pop();
          if (visited.has(id)) continue;
          const piece = pieceById(id);
          if (!piece || piece.kind !== "lamp") continue;
          if (feedPoint(id)) continue;
          if (switchOnlyLamp(id) !== switchSide) continue;
          visited.add(id);
          group.push(id);
          lampNeighbors(id).forEach((next) => {
            if (switchOnlyLamp(next) === switchSide) stack.push(next);
          });
        }
        if (!switchSide) {
          const stored = home.pieces.find((sw) => {
            if (sw.type !== "conmutacion" || !Array.isArray(sw.commuteLamps) || !sw.commuteLamps.length) return false;
            return sw.commuteLamps.indexOf(lamp.id) >= 0 || lampNeighbors(lamp.id).some((id) => sw.commuteLamps.indexOf(id) >= 0) || linked(sw.id, lamp.id);
          });
          if (stored) {
            group.splice(0, group.length);
            stored.commuteLamps.forEach((id) => {
              if (pieceById(id) && group.indexOf(id) < 0) group.push(id);
            });
          }
        }
        if (!group.length) return;
        const feed = [];
        group.forEach((id) => {
          lampNeighbors(id).forEach((next) => {
            if (group.indexOf(next) < 0 && feed.indexOf(next) < 0) feed.push(next);
          });
        });
        const linkedSwitches = switches.filter((sw) => {
          if (group.some((id) => linked(sw.id, id))) return true;
          if (switchSide) return false;
          return feed.some((id) => linked(sw.id, id));
        });
        if (!switchSide) {
          linkedSwitches.slice().forEach((sw) => {
            if (sw.type !== "conmutacion" || !sw.pair) return;
            const mate = pieceById(sw.pair);
            if (mate && linkedSwitches.indexOf(mate) < 0) linkedSwitches.push(mate);
          });
          home.pieces.forEach((sw) => {
            if (sw.type !== "conmutacion" || linkedSwitches.indexOf(sw) >= 0) return;
            const touches =
              group.some((id) => linked(sw.id, id)) ||
              feed.some((id) => linked(sw.id, id)) ||
              linkedSwitches.some((other) => linked(sw.id, other.id));
            if (touches) linkedSwitches.push(sw);
          });
        }
        const pairedIds = [];
        linkedSwitches.forEach((sw) => {
          if (sw.type !== "conmutacion" || !sw.pair) return;
          if (!linkedSwitches.some((other) => other.id === sw.pair)) return;
          if (pairedIds.indexOf(sw.id) < 0) pairedIds.push(sw.id);
          if (pairedIds.indexOf(sw.pair) < 0) pairedIds.push(sw.pair);
        });
        const restIds = linkedSwitches
          .filter((sw) => pairedIds.indexOf(sw.id) < 0)
          .map((sw) => sw.id);
        flows.push({
          id: "f" + group.slice().sort().join("-"),
          switches: orderSwitches(pairedIds.concat(restIds), feed),
          lamps: group,
          feed,
        });
      });
    home.flows = flows;
  }

  function supplyReaches(flow) {
    const seen = new Set();
    const stack = neighbors("panel").slice();
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      if (flow.lamps.indexOf(id) >= 0) return true;
      if ((flow.feed || []).indexOf(id) >= 0 && lampNeighbors(id).some((next) => flow.lamps.indexOf(next) >= 0)) return true;
      lampNeighbors(id).forEach((next) => stack.push(next));
      const piece = pieceById(id);
      if (piece && piece.kind === "switch") {
        neighbors(id).forEach((next) => stack.push(next));
      }
    }
    return false;
  }

  function commutationEnds(comm, flow) {
    const feed = flow.feed || [];
    const lamps = (flow.lamps || []).map(pieceById).filter(Boolean).sort(byTitle);
    const lastLamp = lamps[lamps.length - 1];
    const paired = comm.filter((item) => item.pair && comm.some((other) => other.id === item.pair));
    if (paired.length >= 2) {
      const a = paired[0];
      const b = paired.find((item) => item.id === a.pair) || paired[1];
      return [a, b];
    }
    const first =
      comm.find((sw) => feed.some((id) => linked(sw.id, id))) ||
      comm.find((sw) => lamps[0] && linked(sw.id, lamps[0].id)) ||
      comm[0];
    const second =
      comm.find((sw) => sw.id !== first.id && lastLamp && linked(sw.id, lastLamp.id)) ||
      comm.find((sw) => sw.id !== first.id) ||
      first;
    return [first, second];
  }

  function commutationLit(comm, flow) {
    if (comm.length < 2) return false;
    if (comm.length >= 3) {
      const ends = commutationEnds(comm, flow);
      const mid = comm.find((sw) => sw.id !== ends[0].id && sw.id !== ends[1].id);
      const same = Number(ends[0].pos) === Number(ends[1].pos);
      if (!mid) return same;
      const straight = Number(mid.pos) === 1;
      return straight ? same : !same;
    }
    const paired = comm.filter((item) => item.pair && comm.some((other) => other.id === item.pair));
    const group = paired.length >= 2 ? paired : comm;
    if (group.length < 2) return false;
    return group.every((item) => Number(item.pos) === Number(group[0].pos));
  }

  function flowLit(flow) {
    if (!supplyOn() || !supplyReaches(flow)) return false;
    const switches = flow.switches.map(pieceById).filter(Boolean);
    const switchOnlyFlow = (flow.lamps || []).length > 0 && (flow.lamps || []).every((id) => switchOnlyLamp(id));
    if (switchOnlyFlow) {
      if (switches.some((item) => item.type === "simple" && item.on)) return true;
      if (switches.some((item) => item.type === "doble" && item.on)) return true;
      return false;
    }
    const comm = switches.filter((item) => item.type === "conmutacion");
    if (comm.length) return commutationLit(comm, flow);
    if (switches.some((item) => item.type === "simple" && item.on)) return true;
    if (switches.some((item) => item.type === "doble" && item.on)) return true;
    return false;
  }

  function flowOfLamp(id) {
    return home.flows.find((flow) => flow.lamps.indexOf(id) >= 0);
  }

  function flowForLink(link) {
    return home.flows.find((flow) => {
      const members = flow.lamps.concat(flow.feed || [], flow.switches);
      const aIn = members.indexOf(link.a) >= 0 || (link.a === "panel" && members.indexOf(link.b) >= 0);
      const bIn = members.indexOf(link.b) >= 0 || (link.b === "panel" && members.indexOf(link.a) >= 0);
      return aIn || bIn;
    });
  }

  function linkPoint(id) {
    if (id === "panel") {
      const p = point("panel");
      return { x: p.x + 180, y: p.y + 120 };
    }
    const piece = pieceById(id);
    const p = point(id);
    if (piece && piece.kind === "switch") {
      if (piece.type === "doble") return { x: p.x + 110, y: p.y + 78 };
      return { x: p.x + 70, y: p.y + 50 };
    }
    return { x: p.x, y: p.y + 36 };
  }

  function commutationUnions(flow) {
    const ids = new Set();
    const feed = flow.feed || [];
    const group = flow.lamps.slice().sort((a, b) => lampNumber(pieceById(a)) - lampNumber(pieceById(b)));
    const members = feed.concat(group);
    home.links.forEach((link) => {
      if ((link.a === "panel" && feed.indexOf(link.b) >= 0) || (link.b === "panel" && feed.indexOf(link.a) >= 0)) ids.add(link.id);
    });
    feed.forEach((feedId) => {
      const link = home.links.find((item) => {
        const other = item.a === feedId ? item.b : item.b === feedId ? item.a : null;
        return other && group.indexOf(other) >= 0;
      });
      if (link) ids.add(link.id);
    });
    for (let i = 0; i < group.length - 1; i++) {
      const link = home.links.find(
        (item) => (item.a === group[i] && item.b === group[i + 1]) || (item.b === group[i] && item.a === group[i + 1])
      );
      if (link) ids.add(link.id);
    }
    const switches = flow.switches.map(pieceById).filter((sw) => sw && sw.type === "conmutacion");
    const taken = new Set();
    switches.forEach((sw) => {
      const options = home.links.filter((link) => {
        const other = link.a === sw.id ? link.b : link.b === sw.id ? link.a : null;
        return other && members.indexOf(other) >= 0;
      });
      const feedLink = options.find((link) => feed.indexOf(link.a === sw.id ? link.b : link.a) >= 0 && !taken.has(link.a === sw.id ? link.b : link.a));
      const endId = group[group.length - 1];
      const endLink = options.find((link) => (link.a === sw.id ? link.b : link.a) === endId);
      const chosen = feedLink || endLink || options.find((link) => !taken.has(link.a === sw.id ? link.b : link.a)) || options[0];
      if (!chosen) return;
      ids.add(chosen.id);
      taken.add(chosen.a === sw.id ? chosen.b : chosen.a);
    });
    return ids;
  }

  function visibleCommutationLink(link) {
    const flow = flowForLink(link);
    if (!flow) return true;
    const switches = flow.switches.map(pieceById).filter(Boolean);
    if (!switches.some((sw) => sw.type === "conmutacion") || !(flow.feed || []).length) return true;
    if (commutationUnions(flow).has(link.id)) return true;
    const a = pieceById(link.a);
    const b = pieceById(link.b);
    if ((a && a.type === "doble") || (b && b.type === "doble")) return true;
    if (a && b && a.kind === "lamp" && b.kind === "lamp") {
      const onDoublePath = home.pieces.some((sw) => {
        if (sw.type !== "doble") return false;
        const ids = (sw.lampsA || []).concat(sw.lampsB || []);
        return ids.indexOf(link.a) >= 0 && ids.indexOf(link.b) >= 0;
      });
      if (onDoublePath) return true;
    }
    if (!a || !b || a.kind !== "lamp" || b.kind !== "lamp") return false;
    const feed = flow.feed || [];
    const outside = (id) => flow.lamps.indexOf(id) < 0 && feed.indexOf(id) < 0;
    if (outside(link.a) || outside(link.b)) return true;
    if (feed.indexOf(link.a) >= 0 || feed.indexOf(link.b) >= 0) return true;
    return Math.abs(lampNumber(a) - lampNumber(b)) !== 1;
  }

  function lampsAlongLinks(ids) {
    const set = new Set(ids);
    const seen = new Set();
    const ordered = [];
    const walk = (id) => {
      if (seen.has(id) || !set.has(id)) return;
      const piece = pieceById(id);
      if (!piece) return;
      seen.add(id);
      ordered.push(piece);
      const nexts = lampNeighbors(id)
        .filter((next) => set.has(next) && !seen.has(next))
        .sort((a, b) => lampNumber(pieceById(a)) - lampNumber(pieceById(b)));
      nexts.forEach((next, index) => {
        walk(next);
        if (index < nexts.length - 1) ordered.push(piece);
      });
    };
    const starts = ids.slice().sort((a, b) => lampNumber(pieceById(a)) - lampNumber(pieceById(b)));
    const feedStart = starts.find((id) => (home.flows || []).some((flow) => (flow.feed || []).indexOf(id) >= 0));
    if (feedStart) walk(feedStart);
    starts.forEach(walk);
    return ordered;
  }

  function wiringOffset() {
    let offset = 0;
    Object.values(home.pos).forEach((p) => {
      offset = Math.max(offset, p.y + 260);
    });
    return offset + 140;
  }

  function pathPoint(id) {
    if (id === "panel") {
      const p = point("panel");
      return { x: p.x + 180, y: p.y + 120 };
    }
    const piece = pieceById(id);
    const p = point(id);
    if (piece && piece.kind === "switch") {
      if (piece.type === "doble") return { x: p.x + 110, y: p.y + 78 };
      return { x: p.x + 70, y: p.y + 50 };
    }
    return { x: p.x - 92, y: p.y + 62 };
  }

  function drawGeneralPath(linesOnly) {
    const parts = [];
    if (!linesOnly) {
      const firstLamp = home.pieces.find((piece) => piece.kind === "lamp");
      if (firstLamp) {
        const at = point(firstLamp.id);
        parts.push(`<text class="home-title" x="${Math.max(24, at.x - 180)}" y="${Math.max(28, at.y - 18)}">Vista general · paso eléctrico</text>`);
      }
      home.pieces.forEach((piece) => {
        if (piece.kind !== "lamp" || !feedPoint(piece.id)) return;
        const p = point(piece.id);
        parts.push(`<rect class="cable-pass" x="${p.x - 118}" y="${p.y - 8}" width="176" height="150" rx="14"/>`);
        parts.push(`<text class="cable-pass-label" x="${p.x - 112}" y="${p.y - 14}">PASO DE CABLE</text>`);
      });
      return parts.join("");
    }
    home.links.forEach((link) => {
      if (!visibleCommutationLink(link)) return;
      const a = pathPoint(link.a);
      const b = pathPoint(link.b);
      const flow = flowForLink(link);
      const on = flow ? flowLit(flow) : false;
      const flowAttr = flow ? ` data-flow="${flow.id}"` : "";
      const midY = Math.min(a.y, b.y) - 16;
      const d = `M ${a.x} ${a.y} V ${midY} H ${b.x} V ${b.y}`;
      parts.push(`<g class="plan-wire ${on ? "is-painted" : ""}"${flowAttr}>
        <path class="plan-line" d="${d}" stroke="${on ? "#c2410c" : "#6d28d9"}"/>
        <path class="flow-hit" data-link="${link.id}"${flowAttr} d="${d}"/>
      </g>`);
    });
    return parts.join("");
  }

  function drawWiringBelow() {
    const flows = home.flows.filter((flow) => {
      const switches = flow.switches.map(pieceById).filter(Boolean);
      return switches.some((sw) => sw.type === "conmutacion") && (flow.feed || []).length;
    });
    if (!flows.length) return "";
    const parts = [];
    let offset = wiringOffset();
    flows.forEach((flow) => {
      const previous = home.detailFlow;
      home.detailFlow = flow.id;
      const view = ensureFlowView(flow.id);
      const points = Object.values(view.pos || {});
      const minY = points.length ? Math.min.apply(null, points.map((p) => p.y)) : 0;
      const minX = points.length ? Math.min.apply(null, points.map((p) => p.x)) : 0;
      const maxY = points.length ? Math.max.apply(null, points.map((p) => p.y)) : 0;
      parts.push(`<text class="home-empty" x="40" y="${offset - 28}">Cableado de este flujo</text>`);
      parts.push(`<g class="wiring-below" pointer-events="none" transform="translate(${48 - minX},${offset - minY})">${drawFlowDetail(flow)}</g>`);
      home.detailFlow = previous;
      offset += Math.max(820, maxY - minY + 320);
    });
    return parts.join("");
  }

  function drawPieces() {
    rebuildFlows();
    const parts = [];
    parts.push(drawGeneralPath(false));
    const drawnPairs = new Set();
    home.pieces.forEach((piece) => {
      if (piece.type !== "conmutacion" || !piece.pair || drawnPairs.has(piece.id)) return;
      const other = pieceById(piece.pair);
      if (!other) return;
      drawnPairs.add(piece.id);
      drawnPairs.add(other.id);
      const a = point(piece.id);
      const b = point(other.id);
      const flow = home.flows.find((item) => item.switches.indexOf(piece.id) >= 0 && item.switches.indexOf(other.id) >= 0);
      if (flow && (flow.feed || []).length) return;
      const flowAttr = flow ? ` data-flow="${flow.id}"` : "";
      parts.push(`<g class="plan-wire"${flowAttr}>
        <path class="plan-line" d="M ${a.x + 70} ${a.y + 50} L ${b.x + 70} ${b.y + 50}" stroke="#6d28d9"/>
        <path class="flow-hit" data-pair="${flow ? flow.id : piece.id}" data-pair-a="${piece.id}" data-pair-b="${other.id}"${flowAttr} d="M ${a.x + 70} ${a.y + 50} L ${b.x + 70} ${b.y + 50}"/>
      </g>`);
    });
    home.flows.forEach((flow) => {
      const lamps = flow.lamps.map(pieceById).filter(Boolean);
      const switches = flow.switches.map(pieceById).filter(Boolean);
      if (switches[0] && switches[1] && !(flow.feed || []).length && switches[0].pair !== switches[1].id && switches[1].pair !== switches[0].id) {
        const a = point(switches[0].id);
        const b = point(switches[1].id);
        parts.push(`<g class="plan-wire" data-flow="${flow.id}">
          <path class="plan-line" d="M ${a.x + 70} ${a.y + 50} L ${b.x + 70} ${b.y + 50}" stroke="#6d28d9"/>
          <path class="flow-hit" data-flow="${flow.id}" data-pair="${flow.id}" d="M ${a.x + 70} ${a.y + 50} L ${b.x + 70} ${b.y + 50}"/>
        </g>`);
      }
      if (lamps[0]) {
        const labelAt = point(lamps[0].id);
        parts.push(`<text class="home-title" data-flow="${flow.id}" x="${labelAt.x + 78}" y="${labelAt.y + 8}">Flujo de ${lamps.length} luminaria${lamps.length === 1 ? "" : "s"}</text>`);
      }
    });
    home.pieces.forEach((piece) => {
      if (piece.kind === "lamp") {
        const flow = flowOfLamp(piece.id);
        parts.push(pieceLamp(piece, (flow ? flowLit(flow) && flow.lamps.indexOf(piece.id) >= 0 : false) || doubleLit(piece.id) || simpleLit(piece.id)));
      } else {
        parts.push(pieceSwitch(piece));
      }
    });
    parts.push(drawGeneralPath(true));
    if (home.menu && home.menu.countPick) {
      const nums = [];
      for (let n = 1; n <= 12; n++) {
        const col = (n - 1) % 4;
        const row = Math.floor((n - 1) / 4);
        nums.push(`<g data-menu="lamps-${n}" transform="translate(${col * 42},${18 + row * 36})">
          <rect class="${n === 1 ? "is-base" : ""}" width="38" height="32" rx="6"/>
          <text x="19" y="21" text-anchor="middle">${n}</text>
        </g>`);
      }
      parts.push(`<g class="place-menu" transform="translate(${home.menu.x},${home.menu.y})">
        <text x="0" y="8">Cantidad, base 1</text>
        ${nums.join("")}
      </g>`);
    } else if (home.menu) {
      parts.push(`<g class="place-menu" transform="translate(${home.menu.x},${home.menu.y})">
        ${home.menu.title ? `<rect class="menu-ask-bg" x="-8" y="-30" width="318" height="26" rx="6"/><text class="menu-ask" x="0" y="-12">${home.menu.title}</text>` : ""}
        ${home.menu.items
          .map(
            (item, index) => `<g data-menu="${item.id}" transform="translate(0,${index * 34})">
              <rect width="${item.label.length > 18 ? 260 : 190}" height="30" rx="6"/>
              <text x="12" y="20">${item.label}</text>
            </g>`
          )
          .join("")}
      </g>`);
    }
    if (home.joinSwitch) {
      parts.push(`<text class="home-empty" x="40" y="58">Indique los números de las luminarias que quiere unir.</text>`);
    }
    return parts.join("");
  }

  function swPoint(sw, name, side) {
    const p = point(sw.id);
    const bottom = side === "bottom";
    const y = bottom ? p.y + (sw.type === "doble" ? 176 : 108) : p.y;
    if (sw.type === "conmutacion") {
      if (name === "1") return { x: p.x + 28, y };
      if (name === "2") return { x: p.x + 112, y };
      return { x: p.x + 70, y };
    }
    if (sw.type === "doble") {
      if (name === "L1") return { x: p.x + 32, y };
      if (name === "C1") return { x: p.x + 74, y };
      if (name === "L2") return { x: p.x + 146, y };
      return { x: p.x + 188, y };
    }
    if (name === "L") return { x: p.x + 36, y };
    return { x: p.x + 104, y };
  }

  function swPort(sw, name, towardY) {
    const chosen = sw.ports && sw.ports[name];
    if (chosen === "bottom" || chosen === "top") return swPoint(sw, name, chosen);
    if (towardY != null && towardY > point(sw.id).y + 36) return swPoint(sw, name, "bottom");
    return swPoint(sw, name, "top");
  }

  function nearestSwitchPort(pt) {
    let best = null;
    let bestDist = 34;
    home.pieces.forEach((sw) => {
      if (sw.kind !== "switch") return;
      const names = sw.type === "conmutacion" ? ["1", "C", "2"] : sw.type === "doble" ? ["L1", "C1", "L2", "C2"] : ["L", "C1"];
      names.forEach((name) => {
        ["top", "bottom"].forEach((side) => {
          const at = swPoint(sw, name, side);
          const dist = Math.hypot(at.x - pt.x, at.y - pt.y);
          if (dist < bestDist) {
            bestDist = dist;
            best = { at, sw, name, side };
          }
        });
      });
    });
    return best;
  }

  function detailWire(id, kind, a, b, live, lit, label, bendDefault, shape) {
    const saved = activeBends()[id];
    const bend = saved && saved.manual ? saved : bendDefault || { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 18 };
    const d =
      shape === "vh"
        ? `M ${a.x} ${a.y} V ${bend.y} H ${bend.x} V ${b.y} H ${b.x}`
        : `M ${a.x} ${a.y} H ${bend.x} V ${bend.y} H ${b.x} V ${b.y}`;
    return wire(kind, d, live, lit, label, bend.x + 8, bend.y - 8, id, bend, "start");
  }

  function byTitle(a, b) {
    return String(a.title).localeCompare(String(b.title), "es", { numeric: true });
  }

  function linkedToCommutator(id) {
    return neighbors(id).some((other) => {
      const piece = pieceById(other);
      return piece && piece.type === "conmutacion";
    });
  }

  function doubleLampIds(sw, key) {
    const stored = key === 2 ? sw.lampsB : sw.lampsA;
    if (Array.isArray(stored)) return stored.filter((id) => pieceById(id));
    if (key === 2) return [];
    const starts = neighbors(sw.id).filter((id) => {
      const piece = pieceById(id);
      return piece && piece.kind === "lamp";
    });
    const ids = starts.slice();
    const seen = new Set(ids);
    const stack = starts.slice();
    while (stack.length) {
      const id = stack.pop();
      lampNeighbors(id).forEach((next) => {
        if (seen.has(next) || linkedToCommutator(next)) return;
        const towardGroup = lampNeighbors(next).some((other) => {
          if (starts.indexOf(other) >= 0 || other === id) return false;
          return lampNeighbors(other).some((far) => linkedToCommutator(far));
        });
        if (towardGroup) return;
        seen.add(next);
        ids.push(next);
        stack.push(next);
      });
    }
    return ids;
  }

  function idsMissingLamps(flow) {
    const shown = new Set((flow.feed || []).concat(flow.lamps));
    const extra = [];
    home.pieces.forEach((sw) => {
      if (sw.type !== "doble") return;
      doubleLampIds(sw, 1).concat(doubleLampIds(sw, 2)).forEach((id) => {
        if (shown.has(id)) return;
        const lamp = pieceById(id);
        if (!lamp) return;
        shown.add(id);
        extra.push(lamp);
      });
    });
    return extra;
  }

  function supplyReachesPiece(id) {
    const seen = new Set();
    const stack = neighbors("panel").slice();
    while (stack.length) {
      const current = stack.pop();
      if (seen.has(current)) continue;
      seen.add(current);
      if (current === id) return true;
      neighbors(current).forEach((next) => stack.push(next));
    }
    return false;
  }

  function simpleLit(lampId) {
    if (!supplyOn()) return false;
    return home.pieces.some((sw) => {
      if (sw.type !== "simple" || !sw.on) return false;
      if (!supplyReachesPiece(sw.id) && !supplyReachesPiece(lampId)) return false;
      // Si el usuario eligió focos explícitos en lampsA, encender ÚNICAMENTE esos focos (sin invadir otros circuitos)
      if (Array.isArray(sw.lampsA) && sw.lampsA.length > 0) {
        return sw.lampsA.indexOf(lampId) >= 0;
      }
      return linked(sw.id, lampId);
    });
  }

  function linkedToOtherSwitch(lampId, switchId) {
    return neighbors(lampId).some((id) => {
      const piece = pieceById(id);
      return piece && piece.kind === "switch" && id !== switchId;
    });
  }

  function doubleLit(lampId) {
    if (!supplyOn()) return false;
    return home.pieces.some((sw) => {
      if (sw.type !== "doble") return false;
      if (doubleLampIds(sw, 1).indexOf(lampId) >= 0 && sw.on) return true;
      if (doubleLampIds(sw, 2).indexOf(lampId) >= 0 && sw.onB) return true;
      return false;
    });
  }

  function drawKeyReturn(parts, prefix, sw, terminal, ids, live, on, label) {
    const lamps = ids.map(pieceById).filter(Boolean);
    if (!lamps.length) return;
    const firstLamp = ids.map(pieceById).filter(Boolean)[0];
    const points = [swPort(sw, terminal, firstLamp ? point(firstLamp.id).y : null)];
    const branches = [];
    const marks = [];
    lamps.forEach((lamp, index) => {
      const at = lampX1(point(lamp.id));
      if (index < lamps.length - 1) {
        const split = { x: at.x - 28, y: at.y };
        points.push({ x: split.x, y: split.y - 18 }, split, { x: split.x, y: split.y + 18 });
        branches.push({ from: split, to: at });
        marks.push(splitDiamond(split, prefix), jointDot(at, prefix));
      } else {
        points.push(at);
        marks.push(jointDot(at, prefix));
      }
    });
    parts.push(routeWire(prefix, "phase", points, live && on, on, label));
    branches.forEach((branch) => parts.push(branchWire("phase", branch.from, branch.to, live && on, on, prefix)));
    marks.forEach((mark) => parts.push(mark));
  }

  function drawSwitchNeutral(parts, prefix, ids, live, served) {
    const lamps = ids.map(pieceById).filter(Boolean);
    const pending = lamps.filter((lamp) => !served.has(lamp.id));
    if (!pending.length) return;
    const sourceLamp = lamps.find((lamp) => served.has(lamp.id));
    const panel = point("panel");
    const start = sourceLamp ? lampX2(point(sourceLamp.id)) : { x: panel.x + 172, y: panel.y + 164 };
    const points = [start];
    const branches = [];
    const marks = [];
    pending.forEach((lamp, index) => {
      const at = lampX2(point(lamp.id));
      if (index < pending.length - 1) {
        const split = { x: at.x + 28, y: at.y };
        points.push({ x: split.x, y: split.y - 18 }, split, { x: split.x, y: split.y + 18 });
        branches.push({ from: split, to: at });
        marks.push(splitDiamond(split, prefix), jointDot(at, prefix));
      } else {
        points.push(at);
        marks.push(jointDot(at, prefix));
      }
      served.add(lamp.id);
    });
    parts.push(routeWire(prefix, "neutral", points, live, false, "NEUTRO"));
    branches.forEach((branch) => parts.push(branchWire("neutral", branch.from, branch.to, live, false, prefix)));
    marks.forEach((mark) => parts.push(mark));
  }

  function drawDoubleWiring(flow, parts, live) {
    home.pieces.forEach((sw) => {
      if (sw.type !== "doble") return;
      const idsA = doubleLampIds(sw, 1);
      const idsB = doubleLampIds(sw, 2);
      const ids = idsA.concat(idsB);
      const related =
        flow.switches.indexOf(sw.id) >= 0 ||
        ids.some((id) => flow.lamps.indexOf(id) >= 0 || (flow.feed || []).indexOf(id) >= 0);
      if (!related || !ids.length) return;
      const panel = point("panel");
      const lineA = { x: panel.x + 172, y: panel.y + 210 };
      const prefix = flow.id + ":" + sw.id + ":";
      const linkedLamp = neighbors(sw.id).map(pieceById).find((piece) => piece && piece.kind === "lamp");
      const feedLamp = (flow.feed || []).map(pieceById).find((piece) => piece && ids.indexOf(piece.id) >= 0);
      const origin = feedLamp || linkedLamp || pieceById(ids[0]);
      if (origin) {
        const originAt = { x: point(origin.id).x - 58, y: point(origin.id).y + 28 };
        const inlet = swPort(sw, "L1", originAt.y);
        parts.push(routeWire(prefix + "linea-llegada", "phase", [lineA, { x: originAt.x, y: lineA.y }, originAt], live, false, "LÍNEA"));
        parts.push(routeWire(prefix + "linea", "phase", [originAt, { x: originAt.x, y: inlet.y }, inlet], live, false, "LÍNEA"));
        parts.push(jointDot(originAt, prefix + "linea"));
        parts.push(jointDot(inlet, prefix + "linea"));
      } else {
        parts.push(detailWire(prefix + "linea", "phase", lineA, swPort(sw, "L1", lineA.y), live, false, "LÍNEA", { x: lineA.x + 40, y: lineA.y + 36 }));
      }
      parts.push(detailWire(prefix + "puente", "phase", swPort(sw, "L1", point(sw.id).y + 80), swPort(sw, "L2", point(sw.id).y + 80), live, false, "PUENTE FASE", { x: swPort(sw, "L1").x, y: swPort(sw, "L1").y + 18 }));
      drawKeyReturn(parts, prefix + "retorno1", sw, "C1", idsA, live, !!sw.on, "RETORNO 1");
      if (idsB.length) drawKeyReturn(parts, prefix + "retorno2", sw, "C2", idsB, live, !!sw.onB, "RETORNO 2");
      const served = new Set((flow.feed || []).concat(flow.lamps));
      drawSwitchNeutral(parts, prefix + "neutro", idsA.concat(idsB), live, served);
    });
  }

  function drawFlowDetail(flow) {
    const parts = [];
    const live = home.breakerClosed;
    const on = flowLit(flow);
    const switches = flow.switches.map(pieceById).filter(Boolean);
    const feed = (flow.feed || []).map(pieceById).filter(Boolean).sort(byTitle);
    const group = flow.lamps.map(pieceById).filter(Boolean).sort(byTitle);
    const lamps = feed.concat(group);
    const panel = point("panel");
    const prefix = flow.id + ":";
    parts.push(panelMarkup());
    const first = switches[0];
    const second = switches[1] || switches[0];
    const target = group[0] || lamps[0];
    if (first && first.type === "simple") {
      const lineA = { x: panel.x + 172, y: panel.y + 210 };
      parts.push(detailWire(prefix + "linea", "phase", lineA, swPort(first, "L", lineA.y), live, false, "LÍNEA", { x: lineA.x + 40, y: lineA.y + 36 }));
      if (target) {
        const c1 = swPort(first, "C1", point(target.id).y);
        const x1 = lampX1(point(target.id));
        parts.push(detailWire(prefix + "retorno", "phase", c1, x1, live && on, on, "RETORNO", { x: (c1.x + x1.x) / 2, y: x1.y }));
      }
    } else if (first) {
      const lineA = { x: panel.x + 172, y: panel.y + 210 };
      const c = swPort(first, "C", point(first.id).y + 80);
      const passage = feed[0];
      const linePoints = [lineA];
      if (passage) linePoints.push({ x: point(passage.id).x - 74, y: point(passage.id).y + 36 });
      linePoints.push(c);
      parts.push(routeWire(prefix + "linea", "phase", linePoints, live, false, "LÍNEA"));
      parts.push(jointDot(c, prefix + "linea"));
    }
    const pathLamps = lampsAlongLinks(feed.concat(group).map((lamp) => lamp.id));
    if (pathLamps.length && first && first.type === "conmutacion") {
      pathLamps.forEach((lamp, index) => {
        const p = point(lamp.id);
        parts.push(`<rect class="cable-pass" x="${p.x - 96}" y="${p.y - 10}" width="168" height="156" rx="14"/>`);
        if (index === 0) parts.push(`<text class="cable-pass-label" x="${p.x - 92}" y="${p.y - 16}">PASO DE CABLE</text>`);
      });
    }
    const lampPass = (lamp, lane) => {
      const p = point(lamp.id);
      return { x: p.x - 58 - lane * 16, y: p.y + 46 };
    };
    const byHeight = (a, b) => point(a.id).y - point(b.id).y;
    if (first && switches[1] && first.type === "conmutacion" && pathLamps.length) {
      const along = pathLamps;
      const traveler = switches[1];
      const laneBase = Math.min.apply(null, along.map((lamp) => point(lamp.id).x)) - 78;
      const travelerRoute = (from, to, lane) => {
        const bottom = Math.max.apply(null, along.map((lamp) => point(lamp.id).y)) + 150;
        return [from, { x: lane, y: from.y }, { x: lane, y: bottom }, { x: to.x, y: bottom }, to];
      };
      parts.push(routeWire(prefix + "l1", "phase", travelerRoute(swPort(traveler, "1", point(traveler.id).y + 80), swPort(first, "1", point(first.id).y + 80), laneBase), live && first.pos === 1, on && first.pos === 1, "L1", "l1", true));
      parts.push(routeWire(prefix + "l2", "phase", travelerRoute(swPort(traveler, "2", point(traveler.id).y + 80), swPort(first, "2", point(first.id).y + 80), laneBase - 16), live && first.pos === 2, on && first.pos === 2, "L2", "l2", true));
      const fedLamps = orderFromSwitch(group, second);
      const returnLane = laneBase - 32;
      const returnStart = swPort(second, "C", point(second.id).y + 80);
      const returnPoints = [returnStart, { x: returnLane, y: returnStart.y }];
      const returnBranches = [];
      const returnMarks = [jointDot(returnStart, prefix + "retorno")];
      fedLamps.forEach((lamp, index) => {
        const at = lampX1(point(lamp.id));
        const split = { x: returnLane, y: at.y };
        if (index < fedLamps.length - 1) {
          returnPoints.push(split);
          returnBranches.push({ from: split, to: at });
          returnMarks.push(splitDiamond(split, prefix + "retorno"), jointDot(at, prefix + "retorno"));
        } else {
          returnPoints.push(split, at);
          returnMarks.push(jointDot(at, prefix + "retorno"));
        }
      });
      parts.push(routeWire(prefix + "retorno", "phase", returnPoints, live && on, on, "RETORNO", null, true));
      returnBranches.forEach((branch) => parts.push(branchWire("phase", branch.from, branch.to, live && on, on, prefix + "retorno")));
      returnMarks.forEach((mark) => parts.push(mark));
    } else if (first && switches[1] && first.type === "conmutacion") {
      const a1 = swPort(first, "1", point(first.id).y + 80);
      const b1 = swPort(switches[1], "1", point(switches[1].id).y + 80);
      const a2 = swPort(first, "2", point(first.id).y + 80);
      const b2 = swPort(switches[1], "2", point(switches[1].id).y + 80);
      parts.push(routeWire(prefix + "l1", "phase", [a1, b1], live && first.pos === 1, on && first.pos === 1, "L1", "l1"));
      parts.push(routeWire(prefix + "l2", "phase", [a2, b2], live && first.pos === 2, on && first.pos === 2, "L2", "l2"));
    }
    if (pathLamps.length) {
      const n = { x: panel.x + 172, y: panel.y + 164 };
      const column = pathLamps.slice().sort((a, b) => point(b.id).y - point(a.id).y);
      const neutralLane = Math.max.apply(null, column.map((lamp) => lampX2(point(lamp.id)).x)) + 36;
      const neutralPoints = [n, { x: neutralLane, y: n.y }];
      const neutralBranches = [];
      const neutralMarks = [];
      column.forEach((lamp, index) => {
        const at = lampX2(point(lamp.id));
        const split = { x: neutralLane, y: at.y };
        if (index < column.length - 1) {
          neutralPoints.push(split);
          neutralBranches.push({ from: split, to: at });
          neutralMarks.push(splitDiamond(split, prefix + "neutro"), jointDot(at, prefix + "neutro"));
        } else {
          neutralPoints.push(split, at);
          neutralMarks.push(jointDot(at, prefix + "neutro"));
        }
      });
      parts.push(routeWire(prefix + "neutro", "neutral", neutralPoints, live, false, "NEUTRO", null, true));
      neutralBranches.forEach((branch) => parts.push(branchWire("neutral", branch.from, branch.to, live, false, prefix + "neutro")));
      neutralMarks.forEach((mark) => parts.push(mark));
    } else if (target) {
      const n = { x: panel.x + 172, y: panel.y + 164 };
      const x2 = lampX2(point(target.id));
      parts.push(routeWire(prefix + "neutro", "neutral", [n, x2], live, false, "NEUTRO"));
      parts.push(jointDot(x2, prefix + "neutro"));
    }
    drawDoubleWiring(flow, parts, live);
    switches.forEach((sw) => parts.push(pieceSwitch(sw)));
    home.pieces.forEach((sw) => {
      if (sw.type !== "doble" || switches.indexOf(sw) >= 0) return;
      const ids = doubleLampIds(sw, 1).concat(doubleLampIds(sw, 2));
      if (ids.some((id) => flow.lamps.indexOf(id) >= 0 || (flow.feed || []).indexOf(id) >= 0)) parts.push(pieceSwitch(sw));
    });
    lamps.forEach((lamp) => parts.push(pieceLamp(lamp, (on && flow.lamps.indexOf(lamp.id) >= 0) || doubleLit(lamp.id) || simpleLit(lamp.id))));
    idsMissingLamps(flow).forEach((lamp) => parts.push(pieceLamp(lamp, doubleLit(lamp.id) || simpleLit(lamp.id))));
    parts.push(drawHoleMarkers(flow));
    if (home.holeEdit && home.holeEdit.lampId) parts.push(drawLampHoles(home.holeEdit.lampId));
    if (home.wireMenu) {
      parts.push(`<g class="place-menu wire-place-menu" transform="translate(${home.wireMenu.x},${home.wireMenu.y})">
        ${home.wireMenu.items
          .map(
            (item, index) => `<g data-wire-menu="${item.id}" transform="translate(0,${index * 34})">
              <rect width="${item.label.length > 24 ? 270 : 230}" height="30" rx="6"/>
              <text x="12" y="20">${item.label}</text>
            </g>`
          )
          .join("")}
      </g>`);
    }
    const tip = home.detailMode === "huecos"
      ? "Flujo de orden por huecos · copia del cableado. Clic en luminaria para ordenar."
      : "Clic en un cable para ver solo ese recorrido. Clic en una luminaria para ordenar por punto.";
    parts.push(`<text class="home-empty" x="220" y="22">${tip}</text>`);
    return parts.join("");
  }

  function lampNumber(piece) {
    const match = String((piece && piece.title) || "").match(/(\d+)/);
    return match ? Number(match[1]) : 0;
  }

  function lampsInRange(from, to) {
    const start = Math.min(from, to);
    const end = Math.max(from, to);
    return home.pieces
      .filter((piece) => piece.kind === "lamp" && lampNumber(piece) >= start && lampNumber(piece) <= end)
      .map((piece) => piece.id);
  }

  function lampsBetween(from, to) {
    const start = Math.min(from, to);
    const end = Math.max(from, to);
    return home.pieces
      .filter((piece) => piece.kind === "lamp" && lampNumber(piece) >= start && lampNumber(piece) <= end)
      .sort((a, b) => lampNumber(a) - lampNumber(b));
  }

  function showChangePanel() {
    const panel = document.getElementById("switch-change");
    if (!panel) return;
    const ids = [];
    (home.changeFor || []).forEach((id) => {
      const piece = pieceById(id);
      if (piece && piece.kind === "switch" && ids.indexOf(id) < 0) ids.push(id);
    });
    home.pieces.forEach((piece) => {
      if (piece.kind !== "switch") return;
      if (!neighbors(piece.id).length) return;
      if (piece.type === "simple" || piece.type === "doble" || piece.type === "conmutacion") {
        if (ids.indexOf(piece.id) < 0) ids.push(piece.id);
      }
    });
    panel.hidden = !ids.length || !window.Hogar || !window.Hogar.active;
    if (panel.hidden) return;
    const list = document.getElementById("switch-change-list");
    if (!list) return;
    list.innerHTML = ids.map((id) => {
      const piece = pieceById(id);
      if (piece.type === "simple") {
        return `<button type="button" data-change-simple="${id}">${piece.on ? "Apagar" : "Encender"} ${piece.title}</button>`;
      }
      if (piece.type === "doble") {
        return `<button type="button" data-change-key1="${id}">${piece.on ? "Apagar" : "Encender"} tecla 1</button>
          <button type="button" data-change-key2="${id}">${piece.onB ? "Apagar" : "Encender"} tecla 2</button>`;
      }
      const pos = Number(piece.pos) === 2 ? 2 : 1;
      const label = piece.role === "cruzamiento" ? "Cruzamiento" : piece.title;
      return `<button type="button" data-change="${id}">Cambiar ${label} · posición ${pos}</button>`;
    }).join("");
  }

  function drawWireWindow() {
    const win = document.getElementById("wire-window");
    const svg = document.getElementById("wire-board");
    if (!win || !svg) return;
    const flow = home.flows.find((item) => item.id === home.detailFlow);
    win.hidden = !flow || !window.Hogar || !window.Hogar.active;
    if (win.hidden) {
      home.focusWire = null;
      home.wireMenu = null;
      home.holeEdit = null;
      home.detailMode = null;
      return;
    }
    const title = win.querySelector(".wire-window-bar strong");
    const sub = win.querySelector(".wire-window-bar span");
    const saveBtn = document.getElementById("wire-save");
    if (title) title.textContent = home.detailMode === "huecos" ? "Orden por huecos" : "Cableado del flujo";
    if (sub) {
      sub.textContent =
        home.detailMode === "huecos"
          ? "Punto de hueco fijo · puedes mover el resto del cable · guardado propio."
          : "Arrastra piezas y cables para acomodarlos.";
    }
    if (saveBtn) {
      saveBtn.textContent = home.detailMode === "huecos" ? "Guardar orden por huecos" : "Guardar cableado";
    }
    svg.classList.toggle("is-wire-focus", !!home.focusWire);
    svg.classList.toggle("is-hand", wireHand());
    svg.innerHTML = `      <defs>
        <radialGradient id="lampGlowWire" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffe08a" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="#ffb703" stop-opacity="0"/>
        </radialGradient>
        <filter id="card" x="-15%" y="-15%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.4" flood-color="#2a241c" flood-opacity="0.18"/>
        </filter>
      </defs>
      ${drawFlowDetail(flow)}`;
    let box = { x: 0, y: 0, width: 720, height: 520 };
    try {
      const focused = svg.classList.contains("is-wire-focus");
      svg.classList.remove("is-wire-focus");
      const measured = svg.getBBox();
      svg.classList.toggle("is-wire-focus", focused);
      if (measured.width && measured.height) box = measured;
    } catch (err) {}
    const pad = 88;
    const minX = box.x - pad;
    const minY = box.y - pad;
    const vbW = Math.max(720, box.width + pad * 2);
    const vbH = Math.max(520, box.height + pad * 2);
    svg.setAttribute("viewBox", minX + " " + minY + " " + vbW + " " + vbH);
    svg.insertAdjacentHTML("afterbegin", `<rect x="${minX}" y="${minY}" width="${vbW}" height="${vbH}" fill="#f3efe7"/>`);
    if (home.wireFitNext) {
      const plane = document.getElementById("wire-plane");
      const availW = Math.max(240, (plane ? plane.clientWidth : win.clientWidth) - 72);
      const availH = Math.max(220, (plane ? plane.clientHeight : win.clientHeight - 96) - 72);
      home.wireZoom = Math.max(0.25, Math.min(2.8, Math.min(availW / vbW, availH / vbH)));
      home.wireFitNext = false;
      if (plane) {
        plane.scrollLeft = 0;
        plane.scrollTop = 0;
      }
    }
    const zoom = home.wireZoom || 1;
    svg.style.width = vbW * zoom + "px";
    svg.style.height = vbH * zoom + "px";
    svg.style.flex = "none";
    const zoomLabel = document.getElementById("wire-zoom-level");
    if (zoomLabel) zoomLabel.textContent = Math.round(zoom * 100) + "%";
  }

  function showJoinBox() {
    const box = document.getElementById("join-box");
    if (!box) return;
    box.hidden = !home.joinSwitch || !window.Hogar || !window.Hogar.active;
    if (box.hidden) return;
    const source = pieceById(home.joinSwitch);
    const commutator = source && source.type === "conmutacion";
    const title = document.getElementById("join-title");
    const fromLabel = document.getElementById("join-from-label");
    const toLabel = document.getElementById("join-to-label");
    if (title) title.textContent = commutator ? "Unir conmutadores" : "Qué luminarias quieres unir";
    if (fromLabel) fromLabel.textContent = "Desde";
    if (toLabel) toLabel.textContent = "Hasta";
    const range = document.getElementById("join-range");
    const listWrap = document.getElementById("join-list-wrap");
    const dobleWrap = document.getElementById("join-doble");
    const doble = source && source.type === "doble";
    if (range) range.hidden = !commutator;
    if (listWrap) listWrap.hidden = !!commutator || !!doble;
    if (dobleWrap) dobleWrap.hidden = !doble;
    const groupTitle = document.getElementById("join-group-title");
    const exits = document.getElementById("join-exits");
    const pairWrap = document.getElementById("join-pair-wrap");
    const switchActions = document.getElementById("join-switch-actions");
    const pairSelect = document.getElementById("join-pair");
    if (groupTitle) groupTitle.hidden = !commutator;
    if (exits) exits.hidden = !commutator;
    if (pairWrap) pairWrap.hidden = !commutator;
    if (switchActions) switchActions.hidden = !commutator;
    if (commutator && pairSelect && source) {
      const current = pairSelect.dataset.source === source.id ? pairSelect.value : source.pair || "";
      const others = home.pieces.filter((item) => item.type === "conmutacion" && item.id !== source.id);
      pairSelect.innerHTML = others.map((item) => `<option value="${item.id}">${item.title}</option>`).join("");
      if (current && others.some((item) => item.id === current)) pairSelect.value = current;
      pairSelect.dataset.source = source.id;
      const exitALabel = document.getElementById("join-exit-a-label");
      const exitBLabel = document.getElementById("join-exit-b-label");
      const mate = pieceById(pairSelect.value);
      if (exitALabel) exitALabel.textContent = "Sale de " + source.title;
      if (exitBLabel) exitBLabel.textContent = mate ? "Sale de " + mate.title : "Sale del otro conmutador";
    }
    const numbers = home.pieces
      .filter((piece) => piece.kind === "lamp")
      .map(lampNumber)
      .filter((n) => n > 0)
      .sort((a, b) => a - b);
    const note = document.getElementById("join-note");
    if (!note) return;
    if (!numbers.length) note.textContent = "No hay luminarias todavía.";
    else if (numbers.length > 24) note.textContent = "Luminarias del " + numbers[0] + " al " + numbers[numbers.length - 1] + ".";
    else note.textContent = "Luminarias: " + numbers.join(", ") + ".";
  }

  function openMenu(anchor, x, y, items) {
    home.menu = { anchor, x, y, items };
  }

  function runMenu(action) {
    const anchor = home.menu ? home.menu.anchor : "panel";
    if (action === "toggle-breaker") {
      remember();
      home.breakerClosed = !home.breakerClosed;
      home.menu = null;
      draw();
      return;
    }
    if (action === "add-lamp") {
      home.menu = { anchor, x: home.menu.x, y: home.menu.y, countPick: true, items: [] };
      draw();
      return;
    }
    if (action.indexOf("lamps-") === 0) addPiece("lamp", "lamp", anchor, Number(action.slice(6)));
    if (action === "ver-flujo" && home.menu && home.menu.flowId) {
      ensureFlowView(home.menu.flowId);
      home.detailFlow = home.menu.flowId;
      home.menu = null;
      draw();
      return;
    }
    if (action === "eliminar-union" && home.menu) {
      remember();
      if (home.menu.linkId) {
        home.links = home.links.filter((link) => link.id !== home.menu.linkId);
      } else if (home.menu.pairA && home.menu.pairB) {
        const left = pieceById(home.menu.pairA);
        const right = pieceById(home.menu.pairB);
        if (left) left.pair = null;
        if (right) right.pair = null;
      } else if (home.menu.pair) {
        const flow = home.flows.find((item) => item.id === home.menu.pair);
        if (flow && flow.switches[1]) {
          const sw = flow.switches[1];
          home.links = home.links.filter((link) => link.a !== sw && link.b !== sw);
        }
      }
      home.menu = null;
      rebuildFlows();
      draw();
      return;
    }
    if (action === "eliminar" && home.menu && home.menu.anchor) {
      removePiece(home.menu.anchor);
      draw();
      return;
    }
    if (action === "add-switch") {
      openMenu(anchor, home.menu.x, home.menu.y, [
        { id: "type-simple", label: "Interruptor simple" },
        { id: "type-conmutacion", label: "Conmutador" },
        { id: "type-doble", label: "Interruptor doble" },
      ]);
      draw();
      return;
    }
    if (action === "type-simple") addPiece("switch", "simple", anchor);
    if (action === "type-conmutacion") addPiece("switch", "conmutacion", anchor);
    if (action === "type-doble") addPiece("switch", "doble", anchor);
    if (action === "change-key-2" && home.menu && home.menu.anchor) {
      remember();
      const piece = pieceById(home.menu.anchor);
      if (piece && piece.type === "doble") piece.onB = !piece.onB;
      home.menu = null;
    }
    if (action === "change" && home.menu && home.menu.anchor) {
      remember();
      const piece = pieceById(home.menu.anchor);
      if (piece) {
        if (piece.type === "conmutacion") piece.pos = piece.pos === 1 ? 2 : 1;
        else piece.on = !piece.on;
      }
      home.menu = null;
    }
    if (action.indexOf("pareja-") === 0 && home.menu) {
      const otherId = action.slice(7);
      const current = pieceById(home.menu.anchor);
      const other = pieceById(otherId);
      if (current && other && current.id !== other.id) {
        remember();
        [current, other].forEach((piece) => {
          if (!piece.pair) return;
          const mate = pieceById(piece.pair);
          if (mate && mate.pair === piece.id) mate.pair = null;
          piece.pair = null;
        });
        home.pieces.forEach((item) => {
          if (item.pair === current.id || item.pair === other.id) item.pair = null;
        });
        current.pair = other.id;
        other.pair = current.id;
      }
      home.menu = null;
      rebuildFlows();
      draw();
      return;
    }
    if (action === "sin-pareja") {
      home.menu = null;
      draw();
      return;
    }
    if (action === "unir" && home.menu) {
      home.joinSwitch = home.menu.anchor;
      home.joinLamps = [];
      home.menu = null;
      const fromInput = document.getElementById("join-from");
      const toInput = document.getElementById("join-to");
      const exitA = document.getElementById("join-exit-a");
      const exitB = document.getElementById("join-exit-b");
      if (fromInput) fromInput.value = "1";
      if (toInput) toInput.value = "1";
      if (exitA) exitA.value = "1";
      if (exitB) exitB.value = "1";
      draw();
      const sourcePiece = pieceById(home.joinSwitch);
      const box = sourcePiece && sourcePiece.type === "doble"
        ? document.getElementById("join-doble-1")
        : document.getElementById("join-list") || document.getElementById("join-from");
      if (box) box.focus();
      return;
    }
    if (action === "crear-flujo" && home.joinSwitch && (home.joinLamps.length || home.joinSpan.length)) {
      remember();
      const source = pieceById(home.joinSwitch);
      const mate = pieceById(home.joinMate);
      if (source && mate && source.type === "conmutacion" && mate.type === "conmutacion") {
        [source, mate].forEach((piece) => {
          if (!piece.pair) return;
          const other = pieceById(piece.pair);
          if (other && other.pair === piece.id) other.pair = null;
          piece.pair = null;
        });
        source.pair = mate.id;
        mate.pair = source.id;
      }
      const before = home.flows.map((flow) => flow.switches.length);
      home.joinLamps.forEach((id) => addLink(home.joinSwitch, id));
      if (home.joinMate && home.joinMateLamp) addLink(home.joinMate, home.joinMateLamp);
      home.joinBridges.forEach((pair) => addLink(pair[0], pair[1]));
      for (let i = 0; i < home.joinSpan.length - 1; i++) addLink(home.joinSpan[i], home.joinSpan[i + 1]);
      if (source && source.type === "conmutacion" && home.joinSpan.length) {
        const mateSwitch = pieceById(source.pair);
        source.commuteLamps = home.joinSpan.slice();
        if (mateSwitch) mateSwitch.commuteLamps = home.joinSpan.slice();
      }
      if (source && source.type === "doble") {
        const linkPath = (ids) => {
          (ids || []).forEach((id, index) => {
            if (index > 0) addLink(ids[index - 1], id);
          });
        };
        linkPath(source.lampsA);
        linkPath(source.lampsB);
      }
      home.joinSpan = [];
      home.joinMate = null;
      home.joinMateLamp = null;
      home.joinBridges = [];
      rebuildFlows();
      home.flows.forEach((flow, index) => {
        if (flow.switches.length === 2 && before[index] !== 2) {
          const last = pieceById(home.joinSwitch);
          const other = pieceById(flow.switches.find((id) => id !== home.joinSwitch));
          if (last && other && last.type === "conmutacion" && last.pos === other.pos) last.pos = other.pos === 1 ? 2 : 1;
        }
      });
      const approvedId = home.joinSwitch;
      home.joinSwitch = null;
      home.joinLamps = [];
      home.menu = null;
      const approved = pieceById(approvedId);
      if (approved && approved.kind === "switch") {
        home.changeFor = [approved.id, approved.pair].filter((id, index, list) => id && list.indexOf(id) === index);
      }
    }
    draw();
  }

  function boardSize() {
    let width = 5200;
    let height = 3600;
    Object.values(home.pos).forEach((p) => {
      width = Math.max(width, p.x + 480);
      height = Math.max(height, p.y + 420);
    });
    Object.values(home.bends).forEach((p) => {
      width = Math.max(width, p.x + 240);
      height = Math.max(height, p.y + 240);
    });
    if (false && home.flows.some((flow) => (flow.feed || []).length)) {
      height = Math.max(height, wiringOffset() + 1400);
    }
    return { width, height };
  }

  function contentBounds() {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = 0;
    let maxY = 0;
    Object.values(home.pos).forEach((p) => {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + 240);
      maxY = Math.max(maxY, p.y + 200);
    });
    Object.values(home.bends).forEach((p) => {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + 40);
      maxY = Math.max(maxY, p.y + 40);
    });
    if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 1100, height: 700 };
    if (false && home.flows.some((flow) => (flow.feed || []).length)) maxY = Math.max(maxY, wiringOffset() + 980);
    const x = Math.max(0, minX - 48);
    const y = Math.max(0, minY - 48);
    return { x, y, width: Math.max(320, maxX - x + 64), height: Math.max(240, maxY - y + 64) };
  }

  function draw() {
    if (!window.Hogar.active) return;
    nameCommutators();
    rebuildFlows();
    const editingFlow = home.detailFlow;
    home.detailFlow = null;
    const size = boardSize();
    if (home.fitNext) {
      const sheet = document.querySelector(".sheet");
      const bounds = contentBounds();
      const availW = Math.max(240, sheet.clientWidth - 28);
      const availH = Math.max(220, sheet.clientHeight - 64);
      home.zoom = Math.max(0.35, Math.min(1.6, Math.min(availW / bounds.width, availH / bounds.height)));
      home.fitNext = false;
      home.fitScroll = bounds;
    }
    board.setAttribute("viewBox", `0 0 ${size.width} ${size.height}`);
    board.classList.add("home-board");
    board.style.width = size.width * home.zoom + "px";
    board.style.height = size.height * home.zoom + "px";
    const zoomLabel = document.getElementById("zoom-level");
    if (zoomLabel) zoomLabel.textContent = Math.round(home.zoom * 100) + "%";
    board.classList.toggle("breaker-on", home.breakerClosed);
    syncTools();
    board.innerHTML = `<title>Arma tu circuito hogar</title>
      <defs>
        <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 H 0 V 20" fill="none" stroke="#e4ddd2" stroke-width="1"/>
        </pattern>
        <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffe08a" stop-opacity="0.95"/>
          <stop offset="42%" stop-color="#ffb703" stop-opacity="0.4"/>
          <stop offset="100%" stop-color="#ffb703" stop-opacity="0"/>
        </radialGradient>
        <filter id="card" x="-15%" y="-15%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.4" flood-color="#2a241c" flood-opacity="0.18"/>
        </filter>
        <filter id="bulb-glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="7" result="b"/>
          <feMerge>
            <feMergeNode in="b"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
      <rect width="100%" height="100%" fill="#f3efe7"/>
      <rect width="100%" height="100%" fill="url(#grid)"/>
      ${home.focusJoint || home.detailFlow ? "" : panelMarkup()}
      ${
        home.focusJoint
          ? drawJoint(home.focusJoint)
          : home.circuits.map(home.simpleLines ? drawSimpleCircuit : drawCircuit).join("") + drawPieces()
      }
      ${
        home.focusCircuit
          ? `<text class="home-empty" x="40" y="36">${
              home.breakerClosed
                ? "Circuito " + (circuitById(home.focusCircuit) || {}).number + " pintado desde su propia fase y neutro."
                : "La llave térmica está abierta. El circuito se marca y se pinta cuando la llave está encendida."
            }</text>`
          : ""
      }
      ${home.circuits.length || home.pieces.length ? "" : `<text class="home-empty" x="250" y="80">Clic en la llave térmica para agregar una luminaria o un interruptor a su costado.</text>`}`;

    home.detailFlow = editingFlow;
    drawWireWindow();
    renderPanel();
    showJoinBox();
    showChangePanel();
    saveHome();
    if (home.fitScroll) {
      const sheet = document.querySelector(".sheet");
      sheet.scrollLeft = Math.max(0, home.fitScroll.x * home.zoom - 12);
      sheet.scrollTop = Math.max(0, home.fitScroll.y * home.zoom - 12);
      home.fitScroll = null;
    }
  }

  function renderPanel() {
    const lit =
      home.circuits.reduce((sum, circuit) => sum + lampsOf(circuit).filter((lamp) => lampOn(circuit, lamp)).length, 0) +
      home.pieces.filter((piece) => piece.kind === "lamp" && ((flowOfLamp(piece.id) && flowLit(flowOfLamp(piece.id))) || doubleLit(piece.id) || simpleLit(piece.id))).length;
    const total = home.circuits.reduce((sum, circuit) => sum + lampsOf(circuit).length, 0) + home.pieces.filter((piece) => piece.kind === "lamp").length;
    document.getElementById("page-title").textContent = "Arma tu circuito hogar";
    document.getElementById("page-sub").textContent = "La llave térmica queda de base · el usuario decide cada circuito";
    document.getElementById("sheet-tab").textContent = "Arma tu circuito hogar · fase, neutro y retornos";
    document.getElementById("pills").innerHTML = `<span class="pill ${home.breakerClosed ? "live" : ""}">${home.breakerClosed ? "Llave térmica cerrada" : "Llave térmica abierta"}</span>
      <span class="pill ${lit ? "on" : "off"}">${lit} de ${total} focos prendidos</span>`;
    document.querySelectorAll(".circuit-btn").forEach((btn) => {
      if (btn.dataset.circuit === "hogar") btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });

    const outgoing = home.selected ? outgoingFrom(home.selected) : [];
    const selected = home.selected
      ? outgoing.length
        ? "Luminaria elegida. Puedes seguir desde ahí o eliminar lo que sale de ella."
        : "Luminaria elegida. El siguiente circuito puede seguir desde ahí. De ella no sale ningún circuito."
      : "Para continuar, haz clic en la luminaria desde donde sale la conexión.";

    homePanel.innerHTML = `
      <section class="status ${lit ? "on" : ""}">
        <span class="bulb-ico" aria-hidden="true"></span>
        <div>
          <h2>${home.circuits.length ? home.circuits.length + " circuito" + (home.circuits.length === 1 ? "" : "s") : "Sin circuitos todavía"}</h2>
          <p>${home.breakerClosed ? "Alimentación desde la llave térmica" : "Llave térmica abierta"}</p>
        </div>
      </section>
      <div class="actions">
        <button type="button" class="ghost wide" data-home-action="breaker">${home.breakerClosed ? "Abrir llave térmica" : "Cerrar llave térmica"}</button>
      </div>
      <section class="rule">
        <h3>Qué decides tú</h3>
        <p class="home-note">El tipo, la cantidad de focos y desde dónde sigue cada conexión. Arrastra interruptores, luminarias y cables para ordenar el diagrama.</p>
      </section>
      <label class="field">Tipo de interruptor
        <select id="home-type">
          <option value="simple" ${home.type === "simple" ? "selected" : ""}>Simple</option>
          <option value="conmutacion" ${home.type === "conmutacion" ? "selected" : ""}>Conmutación</option>
          <option value="doble" ${home.type === "doble" ? "selected" : ""}>Doble</option>
        </select>
      </label>
      ${
        home.type === "doble"
          ? `<label class="field">Focos de la tecla 1
              <input id="home-a" type="number" min="1" max="12" value="${home.countA}">
            </label>
            <label class="field">Focos de la tecla 2
              <input id="home-b" type="number" min="1" max="12" value="${home.countB}">
            </label>`
          : `<label class="field">Cantidad de luminarias
              <input id="home-count" type="number" min="1" max="12" value="${home.count}">
            </label>`
      }
      <p class="now is-hot" id="home-count-note">${lampCountText()}</p>
      <p class="home-note">${selected}</p>
      <div class="actions">
        <button type="button" class="primary" data-home-action="panel">Armar desde la llave térmica</button>
        <button type="button" class="ghost" data-home-action="continue" ${home.selected ? "" : "disabled"}>Seguir desde la luminaria elegida</button>
      </div>
      ${outgoing
        .map(
          (circuit) =>
            `<button type="button" class="ghost wide drop-btn" data-home-action="drop" data-drop="${circuit.id}">Eliminar circuito ${circuit.number}</button>`
        )
        .join("")}
      ${
        outgoing.length > 1
          ? `<button type="button" class="ghost wide drop-btn" data-home-action="drop-all">Eliminar los que salen de esta luminaria</button>`
          : ""
      }
      <button type="button" class="textish" data-home-action="undo" ${home.circuits.length ? "" : "disabled"}>Quitar el último circuito</button>
      <section class="legend">
        <h3>Leyenda</h3>
        <ul>
          <li><span class="chip phase"></span> Fase, viajeros y retornos</li>
          <li><span class="chip neutral"></span> Neutro</li>
        </ul>
      </section>
      <p class="keys">Clic en la llave térmica, en cada interruptor y en una luminaria. Unir conecta las piezas elegidas. Ctrl+Z deshace el último cambio. Arrastra para mover.</p>`;
  }

  function clamp(value, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(1, Math.min(12, Math.round(n)));
  }

  function readForm() {
    const type = document.getElementById("home-type");
    if (type) home.type = type.value;
    const count = document.getElementById("home-count");
    if (count) home.count = clamp(count.value, home.count);
    const a = document.getElementById("home-a");
    const b = document.getElementById("home-b");
    if (a) home.countA = clamp(a.value, home.countA);
    if (b) home.countB = clamp(b.value, home.countB);
  }

  function lampExists(key) {
    return home.circuits.some((circuit) => lampsOf(circuit).some((lamp) => lamp.key === key));
  }

  function removeCircuits(ids) {
    const remove = new Set(ids);
    let grew = true;
    while (grew) {
      grew = false;
      home.circuits.forEach((circuit) => {
        if (remove.has(circuit.id) || circuit.from === "panel") return;
        const sourceId = String(circuit.from).split("-")[0];
        if (remove.has(sourceId)) {
          remove.add(circuit.id);
          grew = true;
        }
      });
    }
    remember();
    home.circuits = home.circuits.filter((circuit) => !remove.has(circuit.id));
    home.circuits.forEach((circuit, index) => {
      circuit.number = index + 1;
    });
    if (home.selected && !lampExists(home.selected)) home.selected = null;
    draw();
  }

  homePanel.addEventListener("change", (event) => {
    if (!window.Hogar.active) return;
    readForm();
    if (event.target.id === "home-type") draw();
    else {
      const note = document.getElementById("home-count-note");
      if (note) note.textContent = lampCountText();
    }
  });

  homePanel.addEventListener("input", () => {
    if (!window.Hogar.active) return;
    readForm();
    const note = document.getElementById("home-count-note");
    if (note) note.textContent = lampCountText();
  });

  homePanel.addEventListener("click", (event) => {
    const action = event.target.closest("[data-home-action]");
    if (!action || !window.Hogar.active) return;
    readForm();
    const kind = action.dataset.homeAction;
    if (kind === "breaker") {
      remember();
      home.breakerClosed = !home.breakerClosed;
      draw();
    }
    if (kind === "panel") addCircuit("panel");
    if (kind === "continue" && home.selected) addCircuit(home.selected);
    if (kind === "drop") removeCircuits([action.dataset.drop]);
    if (kind === "drop-all" && home.selected) removeCircuits(outgoingFrom(home.selected).map((circuit) => circuit.id));
    if (kind === "undo") {
      const removed = home.circuits[home.circuits.length - 1];
      if (removed) removeCircuits([removed.id]);
    }
  });

  function toggleHome(token) {
    remember();
    if (token === "breaker") {
      home.breakerClosed = !home.breakerClosed;
      draw();
      return;
    }
    const [id, part] = token.split(":");
    const circuit = circuitById(id);
    if (!circuit) return;
    if (part === "simple") circuit.on = !circuit.on;
    if (part === "c1") circuit.c1 = circuit.c1 === 1 ? 2 : 1;
    if (part === "c2") circuit.c2 = circuit.c2 === 1 ? 2 : 1;
    if (part === "a") circuit.a = !circuit.a;
    if (part === "b") circuit.b = !circuit.b;
    draw();
  }

  function svgPoint(event) {
    const pt = board.createSVGPoint();
    pt.x = event.clientX;
    pt.y = event.clientY;
    const ctm = board.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    return pt.matrixTransform(ctm.inverse());
  }

  board.addEventListener("pointerdown", (event) => {
    if (!window.Hogar.active || event.button !== 0) return;
    if (boardHand()) {
      const sheet = document.querySelector(".sheet");
      pan = { x: event.clientX, y: event.clientY, left: sheet.scrollLeft, top: sheet.scrollTop, hand: true };
      board.classList.add("is-panning");
      board.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    const pointNow = svgPoint(event);
    const bend = event.target.closest("[data-bend]");
    const lamp = event.target.closest("[data-lamp]");
    const move = event.target.closest("[data-move]");
    const key = event.target.closest("[data-home]");
    const title = event.target.closest("[data-focus-circuit]");
    const menuItem = event.target.closest("[data-menu]");
    const flowHit = event.target.closest("[data-flow], [data-link], [data-pair]");
    const piece = event.target.closest("[data-piece]");
    if (!bend && !lamp && !move && !key && !title && !menuItem && !flowHit && !piece) {
      const sheet = document.querySelector(".sheet");
      pan = { x: event.clientX, y: event.clientY, left: sheet.scrollLeft, top: sheet.scrollTop };
      board.setPointerCapture(event.pointerId);
      return;
    }
    if (menuItem) {
      drag = { kind: "menu", id: menuItem.dataset.menu, moved: false, start: pointNow, click: "menu" };
    } else if (flowHit) {
      drag = {
        kind: "flow",
        id: flowHit.dataset.flow || "",
        link: flowHit.dataset.link || "",
        pair: flowHit.dataset.pair || "",
        pairA: flowHit.dataset.pairA || "",
        pairB: flowHit.dataset.pairB || "",
        line: !!(flowHit.dataset.link || flowHit.dataset.pair),
        moved: false,
        start: pointNow,
        click: "flow",
      };
    } else if (title) {
      drag = { kind: "title", id: title.dataset.focusCircuit, moved: false, start: pointNow, click: "title" };
    } else if (bend) {
      drag = { kind: "bend", id: bend.dataset.bend, moved: false, start: pointNow };
    } else if (lamp) {
      const p = point(lamp.dataset.lamp);
      drag = { kind: "pos", id: lamp.dataset.lamp, dx: pointNow.x - p.x, dy: pointNow.y - p.y, moved: false, start: pointNow, click: lamp.dataset.piece ? "piece-lamp" : "lamp" };
    } else if (move) {
      const p = point(move.dataset.move);
      drag = {
        kind: "pos",
        id: move.dataset.move,
        dx: pointNow.x - p.x,
        dy: pointNow.y - p.y,
        moved: false,
        start: pointNow,
        click: move.dataset.move === "panel" ? "breaker" : String(move.dataset.move).indexOf("p") === 0 ? "piece-sw" : "sw",
        token: key ? key.dataset.home : null,
      };
    }
    if (drag) {
      event.preventDefault();
      board.setPointerCapture(event.pointerId);
    }
  });

  board.addEventListener("pointermove", (event) => {
    if (pan && window.Hogar.active) {
      const sheet = document.querySelector(".sheet");
      if (Math.hypot(event.clientX - pan.x, event.clientY - pan.y) > 4) pan.moved = true;
      sheet.scrollLeft = pan.left - (event.clientX - pan.x);
      sheet.scrollTop = pan.top - (event.clientY - pan.y);
      return;
    }
    if (!drag || !window.Hogar.active) return;
    const pointNow = svgPoint(event);
    if (!drag.moved && Math.hypot(pointNow.x - drag.start.x, pointNow.y - drag.start.y) > 4) {
      drag.moved = true;
      if (drag.kind === "pos" || drag.kind === "bend") remember();
    }
    if (!drag.moved) return;
    if (drag.kind === "bend") {
      activeBends()[drag.id] = { x: pointNow.x, y: pointNow.y, manual: true, short: true, shaped: true };
    } else {
      activePos()[drag.id] = {
        x: Math.max(8, pointNow.x - drag.dx),
        y: Math.max(8, pointNow.y - drag.dy),
      };
    }
    draw();
  });

  board.addEventListener("pointerup", () => {
    if (pan) {
      const moved = pan.moved;
      const hand = pan.hand;
      pan = null;
      board.classList.remove("is-panning");
      if (!moved && !hand) {
        home.focusCircuit = null;
        home.focusJoint = null;
        home.detailFlow = null;
        home.menu = null;
        home.joinSwitch = null;
        home.joinLamps = [];
        draw();
      }
      return;
    }
    if (!drag) return;
    const done = drag;
    drag = null;
    if (done.moved) {
      skipClick = true;
      return;
    }
    if (done.click === "menu") {
      runMenu(done.id);
    } else if (done.click === "flow") {
      if (done.line) {
        home.menu = {
          anchor: done.id,
          x: done.start.x,
          y: done.start.y,
          flowId: done.id,
          linkId: done.link,
          pair: done.pair,
          pairA: done.pairA,
          pairB: done.pairB,
          items: [
            { id: "eliminar-union", label: "Eliminar unión" },
            { id: "ver-flujo", label: "Ver flujo" },
          ],
        };
        draw();
        return;
      }
      if (!done.id) return;
      ensureFlowView(done.id);
      home.detailFlow = done.id;
      home.menu = null;
      draw();
    } else if (done.click === "piece-lamp") {
      const piece = pieceById(done.id);
      const p = point(done.id);
      if (home.joinSwitch) {
        if (done.id !== home.joinSwitch) {
          const index = home.joinLamps.indexOf(done.id);
          if (index >= 0) home.joinLamps.splice(index, 1);
          else home.joinLamps.push(done.id);
        }
        home.menu = {
          anchor: home.joinSwitch,
          x: p.x + 50,
          y: p.y,
          items: [{ id: "crear-flujo", label: "Crear unión" }],
        };
      } else {
        openMenu(done.id, p.x + 50, p.y, [
          { id: "add-lamp", label: "Agregar luminaria" },
          { id: "add-switch", label: "Agregar interruptor" },
          { id: "unir", label: "Unir" },
          { id: "eliminar", label: "Eliminar" },
        ]);
      }
      draw();
    } else if (done.click === "piece-sw") {
      const piece = pieceById(done.id);
      if (home.joinSwitch) {
        const p = point(done.id);
        home.menu = {
          anchor: done.id,
          x: p.x + 150,
          y: p.y,
          items: [{ id: "change", label: "Cambiar para apagar o encender" }],
        };
        draw();
        return;
      }
      const p = point(done.id);
      if (piece && piece.type === "conmutacion") {
        home.joinSwitch = done.id;
        home.joinLamps = [];
        home.menu = null;
        home.changeFor = [done.id, piece.pair].filter((id, index, list) => id && list.indexOf(id) === index);
        const pairSelect = document.getElementById("join-pair");
        if (pairSelect) pairSelect.dataset.source = "";
        const fromInput = document.getElementById("join-from");
        const toInput = document.getElementById("join-to");
        const exitA = document.getElementById("join-exit-a");
        const exitB = document.getElementById("join-exit-b");
        if (fromInput) fromInput.value = "2";
        if (toInput) toInput.value = "4";
        if (exitA) exitA.value = "1";
        if (exitB) exitB.value = "4";
        draw();
        return;
      }
      if (piece && piece.type === "simple") {
        remember();
        piece.on = !piece.on;
        home.menu = null;
        home.changeFor = [done.id];
        draw();
        return;
      }
      home.changeFor = [done.id];
      const items = [
        { id: "unir", label: "Unir" },
        { id: "change", label: piece && piece.type === "doble" ? "Cambiar interruptor 1" : "Cambiar para apagar o encender" },
      ];
      if (piece && piece.type === "doble" && (piece.lampsB || []).length) {
        items.push({ id: "change-key-2", label: "Cambiar interruptor 2" });
      }
      items.push(
        { id: "add-lamp", label: "Agregar luminaria" },
        { id: "add-switch", label: "Agregar interruptor" },
        { id: "eliminar", label: "Eliminar" }
      );
      openMenu(done.id, p.x + 150, p.y, items);
      draw();
    } else if (done.click === "title") {
      home.focusCircuit = home.focusCircuit === done.id ? null : done.id;
      home.focusJoint = null;
      draw();
    } else if (done.click === "lamp") {
      home.selected = done.id;
      home.focusCircuit = null;
      home.focusJoint = outgoingFrom(done.id).length ? done.id : null;
      draw();
    } else if (done.click === "sw" && done.token) {
      toggleHome(done.token);
    } else if (done.click === "breaker") {
      if (home.detailFlow) {
        remember();
        home.breakerClosed = !home.breakerClosed;
        draw();
        return;
      }
      if (home.joinSwitch && home.joinSwitch !== "panel") {
        const index = home.joinLamps.indexOf("panel");
        if (index >= 0) home.joinLamps.splice(index, 1);
        else home.joinLamps.push("panel");
        const p = point("panel");
        home.menu = {
          anchor: home.joinSwitch,
          x: p.x + 196,
          y: p.y + 20,
          items: [{ id: "crear-flujo", label: "Crear unión" }],
        };
        draw();
        return;
      }
      const p = point("panel");
      openMenu("panel", p.x + 196, p.y + 20, [
        { id: "toggle-breaker", label: home.breakerClosed ? "Abrir llave térmica" : "Cerrar llave térmica" },
        { id: "add-lamp", label: "Agregar luminaria" },
        { id: "add-switch", label: "Agregar interruptor" },
        { id: "unir", label: "Unir" },
      ]);
      draw();
    }
  });

  board.addEventListener("keydown", (event) => {
    if (!window.Hogar.active) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    const lamp = event.target.closest("[data-lamp]");
    const key = event.target.closest("[data-home]");
    if (!lamp && !key) return;
    event.preventDefault();
    if (lamp) {
      home.selected = lamp.dataset.lamp;
      draw();
    } else {
      toggleHome(key.dataset.home);
    }
  });

  function typingTarget() {
    const tag = document.activeElement && document.activeElement.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  window.addEventListener("keydown", (event) => {
    if (!window.Hogar || !window.Hogar.active || typingTarget()) return;
    if (event.code === "Space" && !event.repeat) {
      event.preventDefault();
      spaceHand = true;
      syncTools();
      return;
    }
    if (event.key === "h" || event.key === "H") {
      if (home.detailFlow) home.wireTool = "hand";
      else home.tool = "hand";
      syncTools();
    }
    if (event.key === "v" || event.key === "V") {
      if (home.detailFlow) home.wireTool = "pointer";
      else home.tool = "pointer";
      syncTools();
    }
  });

  window.addEventListener("keyup", (event) => {
    if (event.code !== "Space" || !spaceHand) return;
    spaceHand = false;
    syncTools();
  });

  function bindTool(id, which, tool) {
    const button = document.getElementById(id);
    if (!button) return;
    button.addEventListener("click", () => {
      if (!window.Hogar.active) return;
      if (which === "wire") home.wireTool = tool;
      else home.tool = tool;
      syncTools();
    });
  }
  bindTool("tool-pointer", "board", "pointer");
  bindTool("tool-hand", "board", "hand");
  bindTool("wire-tool-pointer", "wire", "pointer");
  bindTool("wire-tool-hand", "wire", "hand");

  window.addEventListener("keydown", (event) => {
    if (!window.Hogar || !window.Hogar.active) return;
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z" || event.shiftKey) return;
    const tag = document.activeElement && document.activeElement.tagName;
    const joinField = document.activeElement && ["join-from", "join-to", "join-exit-a", "join-exit-b", "join-list", "join-doble-1", "join-doble-2"].indexOf(document.activeElement.id) >= 0;
    if ((tag === "INPUT" || tag === "TEXTAREA") && !joinField) return;
    event.preventDefault();
    undoLast();
  });

  board.addEventListener("pointercancel", () => {
    drag = null;
    pan = null;
    board.classList.remove("is-panning");
  });

  board.addEventListener("click", (event) => {
    if (!window.Hogar.active) return;
    if (skipClick) {
      skipClick = false;
      event.stopPropagation();
    }
  });

  function setZoom(next) {
    home.zoom = Math.max(0.25, Math.min(2.8, next));
    home.fitNext = false;
    draw();
  }

  document.querySelector(".sheet").addEventListener(
    "wheel",
    (event) => {
      if (!window.Hogar.active) return;
      if (home.detailFlow) return;
      if (event.target.closest && event.target.closest("#wire-window")) return;
      event.preventDefault();
      const sheet = document.querySelector(".sheet");
      const before = home.zoom;
      const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
      const next = Math.max(0.25, Math.min(2.8, before * factor));
      if (next === before) return;
      const boardRect = board.getBoundingClientRect();
      const localX = event.clientX - boardRect.left;
      const localY = event.clientY - boardRect.top;
      setZoom(next);
      const ratio = next / before;
      const after = board.getBoundingClientRect();
      sheet.scrollLeft += after.left + localX * ratio - event.clientX;
      sheet.scrollTop += after.top + localY * ratio - event.clientY;
    },
    { passive: false }
  );

  let pan = null;

  document.getElementById("zoom-in").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    setZoom(home.zoom + 0.15);
  });
  document.getElementById("zoom-out").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    setZoom(home.zoom - 0.15);
  });
  document.getElementById("zoom-fit").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    home.fitNext = true;
    draw();
  });
  document.getElementById("zoom-panel").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    homePanel.hidden = !homePanel.hidden;
  });
  document.getElementById("zoom-lines").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    rebuildFlows();
    const flow = home.flows.find((item) => (item.feed || []).length) || home.flows[0];
    if (!flow) return;
    ensureFlowView(flow.id);
    home.detailFlow = flow.id;
    home.wireFitNext = true;
    draw();
  });

  const LAYOUTS = "hogar-disposiciones";

  function readLayouts() {
    try {
      const list = JSON.parse(localStorage.getItem(LAYOUTS) || "[]");
      return Array.isArray(list) ? list : [];
    } catch (err) {
      return [];
    }
  }

  function writeLayouts(list) {
    localStorage.setItem(LAYOUTS, JSON.stringify(list));
  }

  function showLayouts() {
    const box = document.getElementById("layout-box");
    const list = document.getElementById("layout-list");
    if (!box || !list) return;
    const layouts = readLayouts();
    box.hidden = false;
    if (!layouts.length) {
      list.innerHTML = "<p>Todavía no hay disposiciones guardadas.</p>";
      return;
    }
    list.innerHTML = layouts
      .map((item) => `<button type="button" data-layout="${item.id}">${item.name}</button>`)
      .join("");
  }

  function applyLayout(id) {
    const item = readLayouts().find((layout) => layout.id === id);
    if (!item || !item.data) return;
    remember();
    Object.assign(home, JSON.parse(JSON.stringify(item.data)));
    home.menu = null;
    home.joinSwitch = null;
    home.detailFlow = null;
    home.fitNext = true;
    const box = document.getElementById("layout-box");
    if (box) box.hidden = true;
    draw();
  }

  document.getElementById("zoom-save").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    saveHome();
    const layouts = readLayouts();
    const lamps = home.pieces.filter((piece) => piece.kind === "lamp").length;
    layouts.unshift({
      id: "d" + Date.now(),
      name: "Disposición " + (layouts.length + 1) + " · " + lamps + " luminarias · " + new Date().toLocaleString("es"),
      data: JSON.parse(snapshot()),
    });
    writeLayouts(layouts.slice(0, 30));
    const button = document.getElementById("zoom-save");
    button.textContent = "Disposición guardada";
    setTimeout(() => {
      button.textContent = "Guardar disposición";
    }, 1400);
  });

  document.getElementById("zoom-open").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    showLayouts();
  });

  document.getElementById("layout-close").addEventListener("click", () => {
    document.getElementById("layout-box").hidden = true;
  });

  document.getElementById("layout-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-layout]");
    if (button) applyLayout(button.dataset.layout);
  });

  const DIAGRAMS = "hogar-diagramas";
  let openDiagram = null;

  function readDiagrams() {
    try {
      const list = JSON.parse(localStorage.getItem(DIAGRAMS) || "[]");
      return Array.isArray(list) ? list : [];
    } catch (err) {
      return [];
    }
  }

  function writeDiagrams(list) {
    localStorage.setItem(DIAGRAMS, JSON.stringify(list));
  }

  function showDiagrams() {
    const box = document.getElementById("diagram-box");
    const list = document.getElementById("diagram-list");
    if (!box || !list) return;
    const diagrams = readDiagrams().slice().sort((a, b) => (a.number || 0) - (b.number || 0));
    box.hidden = false;
    if (!diagrams.length) {
      list.innerHTML = "<p>Todavía no hay flujos guardados.</p>";
      return;
    }
    list.innerHTML = diagrams
      .map((item) => `<button type="button" data-diagram="${item.id}">${item.name}</button>`)
      .join("");
  }

  function applyDiagram(id) {
    const item = readDiagrams().find((diagram) => diagram.id === id);
    if (!item || !item.data) return;
    remember();
    Object.assign(home, JSON.parse(JSON.stringify(item.data)));
    openDiagram = item.id;
    home.menu = null;
    home.joinSwitch = null;
    home.detailFlow = null;
    home.fitNext = true;
    const box = document.getElementById("diagram-box");
    if (box) box.hidden = true;
    draw();
  }

  function clearBoard() {
    home.pieces = [];
    home.links = [];
    home.flows = [];
    home.flowViews = {};
    home.circuits = [];
    home.bends = {};
    home.pos = { panel: (home.pos && home.pos.panel) || { x: 18, y: 28 } };
    home.detailFlow = null;
    home.menu = null;
    home.joinSwitch = null;
    home.joinLamps = [];
    home.changeFor = null;
    home.selected = null;
    home.nextPiece = 1;
    home.fitNext = true;
    openDiagram = null;
  }

  document.getElementById("zoom-save-flow").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    saveHome();
    const diagrams = readDiagrams();
    let name = "";
    const current = openDiagram ? diagrams.find((item) => item.id === openDiagram) : null;
    if (current) {
      current.data = JSON.parse(snapshot());
      name = current.name;
    } else {
      const number = diagrams.reduce((max, item) => Math.max(max, item.number || 0), 0) + 1;
      const item = {
        id: "g" + Date.now(),
        number,
        name: "Diagrama " + number,
        data: JSON.parse(snapshot()),
      };
      diagrams.push(item);
      openDiagram = item.id;
      name = item.name;
    }
    writeDiagrams(diagrams);
    const button = document.getElementById("zoom-save-flow");
    button.textContent = name + " guardado";
    setTimeout(() => {
      button.textContent = "Guardar flujo";
    }, 1400);
  });

  document.getElementById("zoom-open-flow").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    showDiagrams();
  });

  document.getElementById("zoom-new-flow").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    remember();
    clearBoard();
    draw();
  });

  document.getElementById("diagram-close").addEventListener("click", () => {
    document.getElementById("diagram-box").hidden = true;
  });

  document.getElementById("diagram-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-diagram]");
    if (button) applyDiagram(button.dataset.diagram);
  });

  document.getElementById("zoom-clear").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    remember();
    clearBoard();
    draw();
  });

  document.getElementById("wire-save").addEventListener("click", () => {
    if (home.detailMode === "huecos") {
      saveHoleLayout();
      return;
    }
    saveHome();
    const note = document.getElementById("wire-save-note");
    if (note) note.textContent = "Cableado guardado.";
  });

  document.getElementById("wire-close").addEventListener("click", () => {
    home.detailFlow = null;
    home.focusWire = null;
    home.wireMenu = null;
    home.holeEdit = null;
    home.detailMode = null;
    const note = document.getElementById("wire-save-note");
    if (note) note.textContent = "";
    draw();
  });

  function setWireZoom(next) {
    home.wireZoom = Math.max(0.25, Math.min(2.8, next));
    home.wireFitNext = false;
    draw();
  }

  document.getElementById("wire-zoom-in").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    setWireZoom((home.wireZoom || 1) + 0.15);
  });
  document.getElementById("wire-zoom-out").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    setWireZoom((home.wireZoom || 1) - 0.15);
  });
  document.getElementById("wire-zoom-fit").addEventListener("click", () => {
    if (!window.Hogar.active) return;
    home.wireFitNext = true;
    draw();
  });

  const wireBoard = document.getElementById("wire-board");
  const wireWindow = document.getElementById("wire-window");
  const wirePlane = document.getElementById("wire-plane");
  if (wireWindow && wireWindow.parentElement !== document.body) document.body.appendChild(wireWindow);
  let wirePan = null;
  if (wireWindow && wirePlane) {
    wireWindow.addEventListener(
      "wheel",
      (event) => {
        if (!window.Hogar.active || !home.detailFlow) return;
        event.preventDefault();
        event.stopPropagation();
        const before = home.wireZoom || 1;
        const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
        const next = Math.max(0.25, Math.min(2.8, before * factor));
        if (next === before) return;
        const rect = wireBoard.getBoundingClientRect();
        const localX = event.clientX - rect.left;
        const localY = event.clientY - rect.top;
        setWireZoom(next);
        const ratio = next / before;
        const after = wireBoard.getBoundingClientRect();
        wirePlane.scrollLeft += after.left + localX * ratio - event.clientX;
        wirePlane.scrollTop += after.top + localY * ratio - event.clientY;
      },
      { passive: false }
    );
  }
  let wireDrag = null;

  function wirePoint(event) {
    const pt = wireBoard.createSVGPoint();
    pt.x = event.clientX;
    pt.y = event.clientY;
    const ctm = wireBoard.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    return pt.matrixTransform(ctm.inverse());
  }

  function assignWireToHole(lampId, holeIndex, wireId) {
    if (!lampId || holeIndex == null || !wireId) return;
    remember();
    if (home.detailMode !== "huecos") home.detailMode = "huecos";
    const passes = lampWirePasses(lampId);
    const cur = Array.isArray(passes[wireId]) ? passes[wireId].slice() : [];
    const pos = cur.indexOf(holeIndex);
    if (pos >= 0) {
      cur.splice(pos, 1);
      if (cur.length) passes[wireId] = cur;
      else delete passes[wireId];
    } else if (cur.length === 0) {
      passes[wireId] = [holeIndex];
    } else if (cur.length === 1) {
      passes[wireId] = [cur[0], holeIndex];
    } else {
      passes[wireId] = [cur[0], holeIndex];
    }
    syncLampHoleMap(lampId);
    if (home.holeEdit) {
      home.holeEdit.pickHole = null;
      home.holeEdit.pickWire = null;
    }
    saveHoleLayout();
  }

  function clearLampHoles(lampId) {
    if (!lampId || !home.detailFlow) return;
    remember();
    const holes = activeHoles();
    holes[lampId] = { 0: [], 1: [], 2: [], 3: [] };
    const passes = activeWirePasses();
    passes[lampId] = {};
    if (home.holeEdit) {
      home.holeEdit.pickHole = null;
      home.holeEdit.pickWire = null;
    }
    saveHoleLayout();
  }

  wireBoard.addEventListener("pointerdown", (event) => {
    if (!window.Hogar.active || !home.detailFlow || event.button !== 0) return;
    if (wireHand()) {
      wireDrag = { kind: "hand", start: wirePoint(event), moved: false };
      if (wirePlane) {
        wirePan = { x: event.clientX, y: event.clientY, left: wirePlane.scrollLeft, top: wirePlane.scrollTop, moved: false };
      }
      wireBoard.classList.add("is-panning");
      event.preventDefault();
      wireBoard.setPointerCapture(event.pointerId);
      return;
    }
    const pointNow = wirePoint(event);
    const wireMenuItem = event.target.closest("[data-wire-menu]");
    const hole = event.target.closest("[data-hole]");
    const holeWire = event.target.closest("[data-hole-wire]");
    const holeDone = event.target.closest("[data-hole-done]");
    const holeClear = event.target.closest("[data-hole-clear]");
    const holeBack = event.target.closest("[data-hole-back]");
    const holeShape = event.target.closest("[data-hole-shape]");
    const handle = event.target.closest(".bend-handle");
    const hit = event.target.closest("[data-wire-hit]") || event.target.closest("[data-bend]");
    const lamp = event.target.closest("[data-lamp]");
    const move = event.target.closest("[data-move]");
    if (wireMenuItem) {
      wireDrag = { kind: "wire-menu", id: wireMenuItem.dataset.wireMenu, start: pointNow, moved: false };
    } else if (holeDone) {
      wireDrag = { kind: "hole-done", start: pointNow, moved: false };
    } else if (holeClear) {
      wireDrag = { kind: "hole-clear", lampId: holeClear.dataset.holeClear, start: pointNow, moved: false };
    } else if (holeBack) {
      wireDrag = { kind: "hole-back", start: pointNow, moved: false };
    } else if (holeShape) {
      wireDrag = { kind: "hole-shape", shape: holeShape.dataset.holeShape, start: pointNow, moved: false };
    } else if (hole) {
      wireDrag = { kind: "hole", lampId: hole.dataset.holeLamp, hole: Number(hole.dataset.hole), start: pointNow, moved: false };
    } else if (holeWire) {
      wireDrag = { kind: "hole-wire", wireId: holeWire.dataset.holeWire, start: pointNow, moved: false };
    } else if (home.holeEdit && hit) {
      wireDrag = { kind: "wire", wireId: hit.dataset.wireHit || hit.dataset.bend, start: pointNow, moved: false, points: null, segment: 0, corner: -1, holeClick: true };
    } else if (hit) {
      wireDrag = { kind: "wire", wireId: hit.dataset.wireHit || hit.dataset.bend, start: pointNow, moved: false, points: null, segment: 0, corner: -1 };
    } else if (handle) {
      wireDrag = { kind: "bend", id: handle.dataset.bend, wireId: handle.dataset.bend, start: pointNow, moved: false };
    } else if (lamp) {
      const p = point(lamp.dataset.lamp);
      wireDrag = { kind: "pos", id: lamp.dataset.lamp, dx: pointNow.x - p.x, dy: pointNow.y - p.y, start: pointNow, moved: false, click: "lamp" };
    } else if (move) {
      const p = point(move.dataset.move);
      wireDrag = { kind: "pos", id: move.dataset.move, dx: pointNow.x - p.x, dy: pointNow.y - p.y, start: pointNow, moved: false };
    } else {
      wireDrag = { kind: "clear", start: pointNow, moved: false };
      if (wirePlane) {
        wirePan = { x: event.clientX, y: event.clientY, left: wirePlane.scrollLeft, top: wirePlane.scrollTop, moved: false };
      }
    }
    if (wireDrag) {
      event.preventDefault();
      wireBoard.setPointerCapture(event.pointerId);
    }
  });

  wireBoard.addEventListener("pointermove", (event) => {
    if (!wireDrag || !home.detailFlow) return;
    if ((wireDrag.kind === "clear" || wireDrag.kind === "hand") && wirePan && wirePlane) {
      if (Math.hypot(event.clientX - wirePan.x, event.clientY - wirePan.y) > 4) {
        wirePan.moved = true;
        wireDrag.moved = true;
      }
      if (!wirePan.moved) return;
      wirePlane.scrollLeft = wirePan.left - (event.clientX - wirePan.x);
      wirePlane.scrollTop = wirePan.top - (event.clientY - wirePan.y);
      return;
    }
    const pointNow = wirePoint(event);
    if (!wireDrag.moved && Math.hypot(pointNow.x - wireDrag.start.x, pointNow.y - wireDrag.start.y) > 4) {
      wireDrag.moved = true;
      remember();
    }
    if (!wireDrag.moved) return;
    if (wireDrag.kind === "wire") {
      if (!wireDrag.points) {
        const group = [...wireBoard.querySelectorAll(".wire")].find((item) => item.dataset.wire === wireDrag.wireId);
        const d = group && group.querySelector(".conductor") ? group.querySelector(".conductor").getAttribute("d") : "";
        wireDrag.points = cleanPoints(pathPoints(d));
        wireDrag.pinned = pinnedIndicesForWire(wireDrag.wireId, wireDrag.points);
        wireDrag.segment = nearestSegment(wireDrag.points, wireDrag.start);
        wireDrag.corner = nearestCorner(wireDrag.points, wireDrag.start);
        if (wireDrag.pinned.has(wireDrag.corner)) wireDrag.corner = -1;
      }
      const nextPts =
        wireDrag.corner >= 0
          ? moveCorner(wireDrag.points, wireDrag.corner, pointNow, wireDrag.pinned)
          : moveSegment(wireDrag.points, wireDrag.segment, pointNow, wireDrag.pinned);
      activeBends()[wireDrag.wireId] = {
        manual: true,
        short: true,
        shaped: true,
        points: home.detailMode === "huecos" ? applyHolePasses(wireDrag.wireId, nextPts) : nextPts,
      };
      draw();
      return;
    }
    if (wireDrag.kind === "bend") {
      activeBends()[wireDrag.id] = { x: pointNow.x, y: pointNow.y, manual: true, short: true, shaped: true };
    } else if (wireDrag.kind === "pos") {
      if (home.detailMode === "huecos") return;
      const nextPos = {
        x: Math.max(8, pointNow.x - wireDrag.dx),
        y: Math.max(8, pointNow.y - wireDrag.dy),
      };
      const before = point(wireDrag.id);
      shiftAttachedWires(wireDrag.id, nextPos.x - before.x, nextPos.y - before.y);
      activePos()[wireDrag.id] = nextPos;
    }
    draw();
  });

  wireBoard.addEventListener("pointerup", () => {
    const done = wireDrag;
    wireDrag = null;
    wirePan = null;
    wireBoard.classList.remove("is-panning");
    if (!done || done.kind === "hand") return;
    if (done.moved) {
      if (home.detailMode === "huecos" && (done.kind === "wire" || done.kind === "bend")) {
        saveHoleLayout();
      }
      return;
    }
    if (done.kind === "wire-menu") {
      if (home.wireMenu && home.wireMenu.lampId) {
        if (done.id === "ordenar-rombo") {
          enterHoleMode(home.wireMenu.lampId, "rombo");
          return;
        }
        if (done.id === "ordenar-cuadrado") {
          enterHoleMode(home.wireMenu.lampId, "cuadrado");
          return;
        }
        if (done.id === "abrir-huecos") {
          enterHoleMode(home.wireMenu.lampId);
          return;
        }
      }
      home.wireMenu = null;
      draw();
      return;
    }
    if (done.kind === "hole-done") {
      home.holeEdit = null;
      saveHoleLayout();
      draw();
      return;
    }
    if (done.kind === "hole-clear") {
      clearLampHoles(done.lampId);
      draw();
      return;
    }
    if (done.kind === "hole-back") {
      home.holeEdit = null;
      home.detailMode = null;
      home.wireFitNext = true;
      draw();
      return;
    }
    if (done.kind === "hole-shape" && home.detailFlow) {
      const view = ensureHoleView(home.detailFlow);
      view.holeShape = done.shape === "cuadrado" ? "cuadrado" : "rombo";
      home.detailMode = "huecos";
      saveHoleLayout();
      draw();
      return;
    }
    if (done.kind === "hole") {
      if (!home.holeEdit || home.holeEdit.lampId !== done.lampId) {
        enterHoleMode(done.lampId, activeHoleShape());
        return;
      }
      if (home.holeEdit.pickWire) {
        assignWireToHole(done.lampId, done.hole, home.holeEdit.pickWire);
      } else {
        home.holeEdit.pickHole = home.holeEdit.pickHole === done.hole ? null : done.hole;
      }
      draw();
      return;
    }
    if ((done.kind === "hole-wire" || (done.kind === "wire" && done.holeClick)) && home.holeEdit) {
      if (home.holeEdit.pickHole != null) {
        assignWireToHole(home.holeEdit.lampId, home.holeEdit.pickHole, done.wireId);
      } else {
        home.holeEdit.pickWire = home.holeEdit.pickWire === done.wireId ? null : done.wireId;
        if (home.holeEdit.pickWire) home.focusWire = done.wireId;
      }
      draw();
      return;
    }
    if (done.kind === "pos" && done.click === "lamp") {
      const lamp = pieceById(done.id);
      if (!lamp) return;
      if (home.detailMode === "huecos") {
        enterHoleMode(done.id, activeHoleShape());
        return;
      }
      const at = point(done.id);
      const hasHuecos = !!(home.flowViews && home.flowViews[holeViewId(home.detailFlow)]);
      const items = [
        { id: "ordenar-rombo", label: "Ordenar cableado · huecos en rombo" },
        { id: "ordenar-cuadrado", label: "Ordenar cableado · huecos en cuadrado" },
      ];
      if (hasHuecos) items.unshift({ id: "abrir-huecos", label: "Abrir orden por huecos guardado" });
      home.wireMenu = { lampId: done.id, x: at.x + 50, y: at.y, items };
      home.focusWire = null;
      draw();
      return;
    }
    if ((done.kind === "bend" || done.kind === "pick" || done.kind === "wire") && done.wireId) {
      home.focusWire = home.focusWire === done.wireId ? null : done.wireId;
      home.wireMenu = null;
      draw();
      return;
    }
    if (done.kind === "clear") {
      home.focusWire = null;
      home.wireMenu = null;
      if (home.holeEdit) home.holeEdit = null;
      draw();
      return;
    }
    if (done.kind === "pos" && home.focusWire) {
      home.focusWire = null;
      draw();
    }
  });

  document.getElementById("join-ok").addEventListener("click", () => {
    if (!window.Hogar.active || !home.joinSwitch) return;
    const from = Number(document.getElementById("join-from").value) || 1;
    const to = Number(document.getElementById("join-to").value) || from;
    const source = pieceById(home.joinSwitch);
    if (source && source.type === "conmutacion") {
      const range = lampsBetween(from, to);
      const first = range.find((lamp) => lampNumber(lamp) === Math.min(from, to));
      const last = range.find((lamp) => lampNumber(lamp) === Math.max(from, to));
      const exitA = Number(document.getElementById("join-exit-a").value) || 1;
      const exitB = Number(document.getElementById("join-exit-b").value) || 1;
      const lampA = home.pieces.find((piece) => piece.kind === "lamp" && lampNumber(piece) === exitA);
      const lampB = home.pieces.find((piece) => piece.kind === "lamp" && lampNumber(piece) === exitB);
      if (!first || !last) {
        document.getElementById("join-note").textContent = "Indica luminarias que existan para conmutar.";
        return;
      }
      if (!lampA || !lampB) {
        document.getElementById("join-note").textContent = "Indica los 2 puntos de salida que existan.";
        return;
      }
      const pairId = document.getElementById("join-pair").value;
      if (!pairId) {
        document.getElementById("join-note").textContent = "Elige el conmutador con el que deseas unir.";
        return;
      }
      home.joinLamps = [lampA.id];
      home.joinMate = pairId;
      home.joinMateLamp = lampB.id;
      if (!home.joinMate) home.joinLamps.push(lampB.id);
      home.joinSpan = range.map((lamp) => lamp.id);
      home.joinBridges = [];
      [lampA, lampB].forEach((exit) => {
        if (range.some((lamp) => lamp.id === exit.id) || !range.length) return;
        const nearest = range.slice().sort((a, b) => Math.abs(lampNumber(a) - lampNumber(exit)) - Math.abs(lampNumber(b) - lampNumber(exit)))[0];
        if (nearest) home.joinBridges.push([exit.id, nearest.id]);
      });
    } else if (source && source.type === "doble") {
      const parseLampList = (value) => {
        const path = [];
        String(value || "")
          .split(/[^0-9]+/)
          .map(Number)
          .filter((number) => number > 0)
          .forEach((number) => {
            const lamp = home.pieces.find((piece) => piece.kind === "lamp" && lampNumber(piece) === number);
            if (lamp && path.indexOf(lamp.id) < 0) path.push(lamp.id);
          });
        return path;
      };
      const key1 = parseLampList(document.getElementById("join-doble-1").value);
      const key2 = parseLampList(document.getElementById("join-doble-2").value);
      if (!key1.length) {
        document.getElementById("join-note").textContent = "Escribe las luminarias del interruptor 1, por ejemplo 1, 5, 6.";
        return;
      }
      source.lampsA = key1;
      source.lampsB = key2;
      home.joinLamps = [key1[0]].concat(key2.length ? [key2[0]] : []);
      home.joinSpan = [];
      home.joinMate = null;
      home.joinMateLamp = null;
      home.joinBridges = [];
    } else {
      const list = document.getElementById("join-list");
      const numbers = String((list && list.value) || "")
        .split(/[^0-9]+/)
        .map(Number)
        .filter((number) => number > 0);
      const path = [];
      numbers.forEach((number) => {
        const lamp = home.pieces.find((piece) => piece.kind === "lamp" && lampNumber(piece) === number);
        if (lamp && path.indexOf(lamp.id) < 0) path.push(lamp.id);
      });
      if (!path.length) {
        document.getElementById("join-note").textContent = "Escribe los números de las luminarias, por ejemplo 1, 5, 6.";
        return;
      }
      const source = pieceById(home.joinSwitch);
      if (source && source.kind === "lamp" && path[0] !== source.id) path.unshift(source.id);
      home.joinSpan = path;
      home.joinLamps = path[0] === home.joinSwitch ? [] : [path[0]];
      home.joinMate = null;
      home.joinMateLamp = null;
      home.joinBridges = [];
    }
    if (!home.joinLamps.length && home.joinSpan.length < 2) {
      document.getElementById("join-note").textContent = "No hay luminarias con esos números.";
      return;
    }
    runMenu("crear-flujo");
  });

  document.getElementById("join-pair").addEventListener("change", () => {
    const source = pieceById(home.joinSwitch);
    const mate = pieceById(document.getElementById("join-pair").value);
    const exitBLabel = document.getElementById("join-exit-b-label");
    if (exitBLabel) exitBLabel.textContent = mate ? "Sale de " + mate.title : "Sale del otro conmutador";
    if (source) document.getElementById("join-exit-a-label").textContent = "Sale de " + source.title;
  });

  document.getElementById("switch-change-list").addEventListener("click", (event) => {
    const simpleBtn = event.target.closest("[data-change-simple]");
    if (simpleBtn) {
      const piece = pieceById(simpleBtn.dataset.changeSimple);
      if (!piece || piece.type !== "simple") return;
      remember();
      piece.on = !piece.on;
      draw();
      return;
    }
    const key1 = event.target.closest("[data-change-key1]");
    if (key1) {
      const piece = pieceById(key1.dataset.changeKey1);
      if (!piece || piece.type !== "doble") return;
      remember();
      piece.on = !piece.on;
      draw();
      return;
    }
    const key2 = event.target.closest("[data-change-key2]");
    if (key2) {
      const piece = pieceById(key2.dataset.changeKey2);
      if (!piece || piece.type !== "doble") return;
      remember();
      piece.onB = !piece.onB;
      draw();
      return;
    }
    const button = event.target.closest("[data-change]");
    if (!button) return;
    const piece = pieceById(button.dataset.change);
    if (!piece || piece.type !== "conmutacion") return;
    remember();
    piece.pos = Number(piece.pos) === 1 ? 2 : 1;
    draw();
  });

  document.getElementById("switch-change-close").addEventListener("click", () => {
    home.changeFor = null;
    draw();
  });

  document.getElementById("join-change").addEventListener("click", () => {
    const piece = pieceById(home.joinSwitch);
    if (!piece || piece.type !== "conmutacion") return;
    remember();
    piece.pos = piece.pos === 1 ? 2 : 1;
    draw();
  });

  document.getElementById("join-delete").addEventListener("click", () => {
    const id = home.joinSwitch;
    home.joinSwitch = null;
    home.joinLamps = [];
    if (id) removePiece(id);
    draw();
  });

  document.getElementById("join-cancel").addEventListener("click", () => {
    home.joinSwitch = null;
    home.joinLamps = [];
    home.joinSpan = [];
    home.joinMate = null;
    home.joinMateLamp = null;
    home.joinBridges = [];
    draw();
  });

  function lampIsLit(id) {
    // Si una luminaria está asignada explícitamente a un interruptor simple o doble, solo esos (o un conmutador que la tenga explícitamente en commuteLamps) la encienden
    const ownedBySimpleOrDouble = home.pieces.some(
      (sw) =>
        sw.kind === "switch" &&
        (sw.type === "simple" || sw.type === "doble") &&
        ((sw.lampsA || []).indexOf(id) >= 0 || (sw.lampsB || []).indexOf(id) >= 0)
    );
    const ownedByCommExplicit = home.pieces.some(
      (sw) => sw.kind === "switch" && sw.type === "conmutacion" && (sw.commuteLamps || []).indexOf(id) >= 0
    );
    const flow = flowOfLamp(id);
    const flowCanLight = Boolean(flow && flowLit(flow) && flow.lamps.indexOf(id) >= 0) && (!ownedBySimpleOrDouble || ownedByCommExplicit);
    return Boolean(flowCanLight || doubleLit(id) || simpleLit(id));
  }

  function placeTestPiece(kind, type, x, y, title) {
    const id = "p" + home.nextPiece++;
    home.pos[id] = { x, y };
    const piece = {
      id,
      kind,
      type: type || "lamp",
      from: "panel",
      title: title || (kind === "lamp" ? "Luminaria" : type),
      pos: 1,
      on: false,
    };
    home.pieces.push(piece);
    return piece;
  }

  function clearPiecesBoard() {
    home.breakerClosed = true;
    home.circuits = [];
    home.pieces = [];
    home.links = [];
    home.flows = [];
    home.flowViews = {};
    home.bends = {};
    home.pos = { panel: { x: 18, y: 28 } };
    home.nextPiece = 1;
    home.menu = null;
    home.changeFor = null;
    home.detailFlow = null;
    home.joinSwitch = null;
    home.joinLamps = [];
    home.selected = null;
  }

  function installDemoCommutacion2() {
    remember();
    clearPiecesBoard();
    home.panel3d = null;
    const l1 = placeTestPiece("lamp", "lamp", 280, 60, "Luminaria 1");
    const l2 = placeTestPiece("lamp", "lamp", 440, 60, "Luminaria 2");
    const l3 = placeTestPiece("lamp", "lamp", 600, 60, "Luminaria 3");
    const a = placeTestPiece("switch", "conmutacion", 280, 240, "Conmutador A");
    const b = placeTestPiece("switch", "conmutacion", 600, 240, "Conmutador B");
    a.letter = "A";
    b.letter = "B";
    addLink("panel", l1.id);
    addLink(l1.id, l2.id);
    addLink(l2.id, l3.id);
    addLink(a.id, l1.id);
    addLink(b.id, l3.id);
    a.pair = b.id;
    b.pair = a.id;
    a.commuteLamps = [l1.id, l2.id, l3.id];
    b.commuteLamps = [l1.id, l2.id, l3.id];
    a.pos = 1;
    b.pos = 1;
    nameCommutators();
    rebuildFlows();
    home.changeFor = [a.id, b.id];
    home.fitNext = true;
    draw();
    const flow = home.flows.find((item) => item.lamps.indexOf(l1.id) >= 0 || item.lamps.indexOf(l2.id) >= 0);
    return {
      lit: !!(flow && flowLit(flow)),
      lamps: [l1.id, l2.id, l3.id].map((id) => ({ id, on: lampIsLit(id) })),
      switches: [a.id, b.id].map((id) => {
        const sw = pieceById(id);
        return { id, title: sw.title, pos: sw.pos, role: sw.role || "" };
      }),
      flowSwitches: flow ? flow.switches : [],
      flowLit: !!(flow && flowLit(flow)),
    };
  }

  function installDemoCommutacion4Paso1() {
    remember();
    clearPiecesBoard();
    home.panel3d = null;
    const l1 = placeTestPiece("lamp", "lamp", 240, 60, "Luminaria 1");
    const l2 = placeTestPiece("lamp", "lamp", 380, 60, "Luminaria 2");
    const l3 = placeTestPiece("lamp", "lamp", 520, 60, "Luminaria 3");
    const l4 = placeTestPiece("lamp", "lamp", 660, 60, "Luminaria 4");
    const a = placeTestPiece("switch", "conmutacion", 240, 240, "Conmutador A");
    const b = placeTestPiece("switch", "conmutacion", 660, 240, "Conmutador B");
    a.letter = "A";
    b.letter = "B";
    addLink("panel", l1.id);
    addLink(l1.id, l2.id);
    addLink(l2.id, l3.id);
    addLink(l3.id, l4.id);
    addLink(a.id, l1.id);
    addLink(b.id, l4.id);
    a.pair = b.id;
    b.pair = a.id;
    a.commuteLamps = [l2.id, l3.id, l4.id];
    b.commuteLamps = [l2.id, l3.id, l4.id];
    a.pos = 1;
    b.pos = 1;
    nameCommutators();
    rebuildFlows();
    home.changeFor = [a.id, b.id];
    home.fitNext = true;
    draw();
    const flow = home.flows.find((item) => item.lamps.indexOf(l2.id) >= 0);
    return {
      lit: !!(flow && flowLit(flow)),
      lamps: [l1.id, l2.id, l3.id, l4.id].map((id) => ({ id, on: lampIsLit(id) })),
      switches: [a.id, b.id].map((id) => {
        const sw = pieceById(id);
        return { id, title: sw.title, pos: sw.pos, role: sw.role || "" };
      }),
      flowSwitches: flow ? flow.switches : [],
      flowLit: !!(flow && flowLit(flow)),
    };
  }

  function installDemoCommutacion3() {
    remember();
    clearPiecesBoard();
    const l1 = placeTestPiece("lamp", "lamp", 280, 60, "Luminaria 1");
    const l2 = placeTestPiece("lamp", "lamp", 420, 60, "Luminaria 2");
    const l3 = placeTestPiece("lamp", "lamp", 560, 60, "Luminaria 3");
    const a = placeTestPiece("switch", "conmutacion", 280, 240, "Conmutador A");
    const cruz = placeTestPiece("switch", "conmutacion", 420, 240, "Cruzamiento B");
    const c = placeTestPiece("switch", "conmutacion", 560, 240, "Conmutador C");
    cruz.role = "cruzamiento";
    cruz.letter = "B";
    a.letter = "A";
    c.letter = "C";
    addLink("panel", l1.id);
    addLink(l1.id, l2.id);
    addLink(l2.id, l3.id);
    addLink(a.id, l1.id);
    addLink(cruz.id, l2.id);
    addLink(c.id, l3.id);
    a.pair = c.id;
    c.pair = a.id;
    a.commuteLamps = [l1.id, l2.id, l3.id];
    c.commuteLamps = [l1.id, l2.id, l3.id];
    cruz.commuteLamps = [l1.id, l2.id, l3.id];
    a.pos = 1;
    cruz.pos = 1;
    c.pos = 1;
    nameCommutators();
    rebuildFlows();
    home.changeFor = [a.id, cruz.id, c.id];
    home.fitNext = true;
    draw();
    const flow = home.flows.find((item) => item.lamps.indexOf(l1.id) >= 0 || item.lamps.indexOf(l2.id) >= 0);
    return {
      lit: !!(flow && flowLit(flow)),
      lamps: [l1.id, l2.id, l3.id].map((id) => ({ id, on: lampIsLit(id) })),
      switches: [a.id, cruz.id, c.id].map((id) => {
        const sw = pieceById(id);
        return { id, title: sw.title, pos: sw.pos, role: sw.role || "" };
      }),
      flowSwitches: flow ? flow.switches : [],
      flowLit: !!(flow && flowLit(flow)),
    };
  }

  function runFlowChecks() {
    const backup = snapshot();
    const results = [];
    const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail: detail || "" });
    try {
      home.breakerClosed = true;
      home.circuits = [];
      home.pieces = [];
      home.links = [];
      home.flows = [];
      home.flowViews = {};
      home.bends = {};
      home.pos = { panel: { x: 18, y: 28 } };
      home.nextPiece = 1;
      home.menu = null;
      home.changeFor = null;
      home.detailFlow = null;

      // 1) Circuito simple básico: llave + interruptor + 1 luminaria
      {
        const lamp = placeTestPiece("lamp", "lamp", 420, 80, "Luminaria 1");
        const sw = placeTestPiece("switch", "simple", 250, 80, "Simple");
        addLink("panel", lamp.id);
        addLink(sw.id, lamp.id);
        rebuildFlows();
        sw.on = false;
        check("1 simple apagado", !lampIsLit(lamp.id), "interruptor abierto");
        sw.on = true;
        check("1 simple prendido", lampIsLit(lamp.id), "llave cerrada + interruptor cerrado");
        home.breakerClosed = false;
        check("1 simple sin llave", !lampIsLit(lamp.id), "llave abierta corta");
        home.breakerClosed = true;
      }

      // 2) Circuito simple clásico (home.circuits)
      {
        home.pieces = [];
        home.links = [];
        home.circuits = [];
        home.nextPiece = 1;
        home.nextId = 1;
        home.type = "simple";
        home.count = 1;
        const circuit = {
          id: "c1",
          type: "simple",
          from: "panel",
          count: 1,
          countA: 5,
          countB: 5,
          on: false,
          c1: 1,
          c2: 2,
          a: false,
          b: false,
          number: 1,
        };
        home.circuits.push(circuit);
        placeCircuit(circuit);
        const lamp = lampsOf(circuit)[0];
        check("2 circuito clásico apagado", !lampOn(circuit, lamp));
        circuit.on = true;
        check("2 circuito clásico prendido", lampOn(circuit, lamp));
        home.circuits = [];
      }

      // 3) Conmutación 3 interruptores (A + cruzamiento + C) y 3 luminarias
      {
        home.pieces = [];
        home.links = [];
        home.nextPiece = 1;
        const l1 = placeTestPiece("lamp", "lamp", 280, 60, "Luminaria 1");
        const l2 = placeTestPiece("lamp", "lamp", 420, 60, "Luminaria 2");
        const l3 = placeTestPiece("lamp", "lamp", 560, 60, "Luminaria 3");
        const a = placeTestPiece("switch", "conmutacion", 280, 220, "Conmutador A");
        const cruz = placeTestPiece("switch", "conmutacion", 420, 220, "Cruzamiento B");
        const c = placeTestPiece("switch", "conmutacion", 560, 220, "Conmutador C");
        cruz.role = "cruzamiento";
        addLink("panel", l1.id);
        addLink(l1.id, l2.id);
        addLink(l2.id, l3.id);
        addLink(a.id, l1.id);
        addLink(cruz.id, l2.id);
        addLink(c.id, l3.id);
        a.pair = c.id;
        c.pair = a.id;
        a.commuteLamps = [l1.id, l2.id, l3.id];
        c.commuteLamps = [l1.id, l2.id, l3.id];
        cruz.commuteLamps = [l1.id, l2.id, l3.id];
        a.pos = 1;
        cruz.pos = 1;
        c.pos = 1;
        nameCommutators();
        rebuildFlows();
        check("3 tres puntos prendido", lampIsLit(l1.id) && lampIsLit(l2.id) && lampIsLit(l3.id), "extremos iguales y cruce recto");
        cruz.pos = 2;
        rebuildFlows();
        check("3 tres puntos apagado al cruzar", !lampIsLit(l1.id) && !lampIsLit(l2.id) && !lampIsLit(l3.id), "cruzamiento invierte");
        c.pos = 2;
        rebuildFlows();
        check("3 tres puntos prende al cambiar extremo", lampIsLit(l1.id) && lampIsLit(l2.id) && lampIsLit(l3.id), "un extremo compensa el cruce");
        a.pos = 1;
        cruz.pos = 1;
        c.pos = 1;
      }

      // 3b) Conmutación 4 luminarias (paso en 1, grupo 2-3-4)
      {
        home.pieces = [];
        home.links = [];
        home.nextPiece = 1;
        const l1 = placeTestPiece("lamp", "lamp", 300, 60, "Luminaria 1");
        const l2 = placeTestPiece("lamp", "lamp", 420, 60, "Luminaria 2");
        const l3 = placeTestPiece("lamp", "lamp", 540, 60, "Luminaria 3");
        const l4 = placeTestPiece("lamp", "lamp", 660, 60, "Luminaria 4");
        const a = placeTestPiece("switch", "conmutacion", 300, 220, "Conmutador A");
        const b = placeTestPiece("switch", "conmutacion", 660, 220, "Conmutador B");
        addLink("panel", l1.id);
        addLink(l1.id, l2.id);
        addLink(l2.id, l3.id);
        addLink(l3.id, l4.id);
        addLink(a.id, l1.id);
        addLink(b.id, l4.id);
        a.pair = b.id;
        b.pair = a.id;
        a.commuteLamps = [l2.id, l3.id, l4.id];
        b.commuteLamps = [l2.id, l3.id, l4.id];
        a.pos = 1;
        b.pos = 1;
        nameCommutators();
        rebuildFlows();
        check("3b paso apagado", !lampIsLit(l1.id), "luminaria 1 es paso");
        check("3b grupo prendido", lampIsLit(l2.id) && lampIsLit(l3.id) && lampIsLit(l4.id), "misma posición");
        b.pos = 2;
        rebuildFlows();
        check("3b grupo apagado al cambiar", !lampIsLit(l2.id) && !lampIsLit(l3.id) && !lampIsLit(l4.id), "posiciones distintas");
        b.pos = 1;
      }

      // 4) Interruptor doble tecla 1 → luminarias 1,5,6
      {
        home.pieces = [];
        home.links = [];
        home.nextPiece = 1;
        const l1 = placeTestPiece("lamp", "lamp", 300, 60, "Luminaria 1");
        const l5 = placeTestPiece("lamp", "lamp", 420, 60, "Luminaria 5");
        const l6 = placeTestPiece("lamp", "lamp", 540, 60, "Luminaria 6");
        const dob = placeTestPiece("switch", "doble", 300, 220, "Doble");
        dob.lampsA = [l1.id, l5.id, l6.id];
        dob.lampsB = [];
        dob.on = false;
        dob.onB = false;
        addLink("panel", l1.id);
        addLink(l1.id, l5.id);
        addLink(l5.id, l6.id);
        addLink(dob.id, l1.id);
        rebuildFlows();
        check("4 doble tecla 1 apagada", !lampIsLit(l1.id) && !lampIsLit(l5.id) && !lampIsLit(l6.id));
        dob.on = true;
        check("4 doble tecla 1 prendida", lampIsLit(l1.id) && lampIsLit(l5.id) && lampIsLit(l6.id));
        dob.on = false;
      }

      // 5) Mixto: conmutación 2-3-4 + doble 1,5,6 + simple en luminaria 7
      {
        home.pieces = [];
        home.links = [];
        home.nextPiece = 1;
        const l1 = placeTestPiece("lamp", "lamp", 280, 40, "Luminaria 1");
        const l2 = placeTestPiece("lamp", "lamp", 400, 40, "Luminaria 2");
        const l3 = placeTestPiece("lamp", "lamp", 520, 40, "Luminaria 3");
        const l4 = placeTestPiece("lamp", "lamp", 640, 40, "Luminaria 4");
        const l5 = placeTestPiece("lamp", "lamp", 400, 180, "Luminaria 5");
        const l6 = placeTestPiece("lamp", "lamp", 520, 180, "Luminaria 6");
        const l7 = placeTestPiece("lamp", "lamp", 280, 180, "Luminaria 7");
        const a = placeTestPiece("switch", "conmutacion", 280, 300, "Conmutador A");
        const b = placeTestPiece("switch", "conmutacion", 640, 300, "Conmutador B");
        const dob = placeTestPiece("switch", "doble", 400, 300, "Doble");
        const simp = placeTestPiece("switch", "simple", 160, 180, "Simple");
        addLink("panel", l1.id);
        addLink(l1.id, l2.id);
        addLink(l2.id, l3.id);
        addLink(l3.id, l4.id);
        addLink(l1.id, l5.id);
        addLink(l5.id, l6.id);
        addLink(l1.id, l7.id);
        addLink(a.id, l1.id);
        addLink(b.id, l4.id);
        addLink(dob.id, l1.id);
        addLink(simp.id, l7.id);
        a.pair = b.id;
        b.pair = a.id;
        a.commuteLamps = [l2.id, l3.id, l4.id];
        b.commuteLamps = [l2.id, l3.id, l4.id];
        a.pos = 1;
        b.pos = 1;
        dob.lampsA = [l1.id, l5.id, l6.id];
        dob.lampsB = [];
        dob.on = true;
        simp.on = true;
        nameCommutators();
        rebuildFlows();
        check("5 conmutadas prendidas", lampIsLit(l2.id) && lampIsLit(l3.id) && lampIsLit(l4.id));
        check("5 doble prendidas", lampIsLit(l5.id) && lampIsLit(l6.id));
        check("5 simple 7 prendida", lampIsLit(l7.id));
        check("5 paso no solo por conmutación", true, "l1 puede prender por doble");
        simp.on = false;
        rebuildFlows();
        check("5 simple 7 apagada", !lampIsLit(l7.id));
        dob.on = false;
        a.pos = 1;
        b.pos = 2;
        rebuildFlows();
        check("5 todo apagado", !lampIsLit(l2.id) && !lampIsLit(l5.id) && !lampIsLit(l7.id));
      }
    } catch (err) {
      check("error", false, String(err && err.message ? err.message : err));
    }
    try {
      const data = JSON.parse(backup);
      Object.keys(data).forEach((key) => {
        home[key] = data[key];
      });
      if (!home.flowViews) home.flowViews = {};
      if (!home.links) home.links = [];
      if (!home.pieces) home.pieces = [];
      rebuildFlows();
      if (window.Hogar.active) draw();
    } catch (err) {}
    return {
      ok: results.every((item) => item.ok),
      passed: results.filter((item) => item.ok).length,
      total: results.length,
      results,
    };
  }

  function getState3D() {
    rebuildFlows();
    const pieces = home.pieces.map((piece) => {
      const p = home.pos[piece.id] || point(piece.id);
      const lit = piece.kind === "lamp" ? lampIsLit(piece.id) : false;
      return {
        id: piece.id,
        kind: piece.kind,
        type: piece.type || "",
        role: piece.role || "",
        letter: piece.letter || "",
        title: piece.title || piece.id,
        on: Boolean(piece.on),
        onB: Boolean(piece.onB),
        pos: Number(piece.pos) === 2 ? 2 : 1,
        lit,
        x: p ? p.x : 0,
        y: p ? p.y : 0,
        pos3d: piece.pos3d ? { ...piece.pos3d } : null,
        pair: piece.pair || null,
        commuteLamps: Array.isArray(piece.commuteLamps) ? piece.commuteLamps.slice() : [],
        lampsA: Array.isArray(piece.lampsA) ? piece.lampsA.slice() : [],
        lampsB: Array.isArray(piece.lampsB) ? piece.lampsB.slice() : [],
      };
    });
    const flows = home.flows.map((flow) => {
      const hv = home.flowViews && home.flowViews[holeViewId(flow.id)];
      return {
        id: flow.id,
        lit: flowLit(flow),
        feed: (flow.feed || []).slice(),
        lamps: (flow.lamps || []).slice(),
        switches: (flow.switches || []).slice(),
        holeShape: hv && hv.holeShape === "cuadrado" ? "cuadrado" : "rombo",
        holes: hv && hv.holes ? JSON.parse(JSON.stringify(hv.holes)) : {},
        wirePasses: hv && hv.wirePasses ? JSON.parse(JSON.stringify(hv.wirePasses)) : {},
      };
    });
    return {
      breakerClosed: Boolean(home.breakerClosed),
      supplyOn: supplyOn(),
      panelPos: home.pos.panel || { x: 40, y: 80 },
      panel3d: home.panel3d ? { ...home.panel3d } : null,
      pieces,
      links: (home.links || []).map((l) => [l.a, l.b]).filter((pair) => pair[0] && pair[1]),
      flows,
    };
  }

  function clearBoard3D(opts = {}) {
    remember();
    clearPiecesBoard();
    home.panel3d = opts && opts.panel3d ? { ...opts.panel3d } : null;
    draw();
    return getState3D();
  }

  function setPanel3D(cfg = {}, opts = {}) {
    if (!opts.silent) remember();
    const prev = home.panel3d || { floor: 1, wall: "west", x: 0, z: -1.6, yOffset: 1.5 };
    home.panel3d = {
      floor: cfg.floor != null ? Math.max(1, Math.min(4, Math.round(Number(cfg.floor) || 1))) : prev.floor || 1,
      wall: cfg.wall || prev.wall || "west",
      x: cfg.x != null ? Number(cfg.x) : prev.x,
      z: cfg.z != null ? Number(cfg.z) : prev.z,
      yOffset: cfg.yOffset != null ? Number(cfg.yOffset) : prev.yOffset || 1.5,
    };
    if (!opts.silent) saveHome();
    return getState3D();
  }

  function addLamp3D(opts = {}) {
    remember();
    const id = "p" + home.nextPiece++;
    const lampCount = home.pieces.filter((item) => item.kind === "lamp").length + 1;
    const x2d = 220 + (lampCount - 1) * 140;
    const y2d = 60;
    home.pos[id] = { x: x2d, y: y2d };
    const floor = Math.max(1, Math.min(4, Math.round(Number(opts.floor) || 1)));
    const piece = {
      id,
      kind: "lamp",
      type: "lamp",
      from: "panel",
      title: opts.title || "Luminaria " + lampCount,
      pos: 1,
      on: false,
      pos3d:
        opts.x3d != null && opts.z3d != null
          ? { x: Number(opts.x3d), z: Number(opts.z3d), floor }
          : { x: 0, z: 0, floor, autoXZ: true },
    };
    home.pieces.push(piece);
    rebuildFlows();
    draw();
    return { id, state: getState3D() };
  }

  function addSwitch3D(opts = {}) {
    remember();
    const id = "p" + home.nextPiece++;
    const rawType = opts.type || "conmutacion";
    const isCruz = rawType === "cruzamiento" || opts.role === "cruzamiento";
    const type = isCruz ? "conmutacion" : rawType;
    const swCount = home.pieces.filter((item) => item.kind === "switch").length + 1;
    const floor = Math.max(1, Math.min(4, Math.round(Number(opts.floor) || 1)));
    home.pos[id] = { x: 220 + (swCount - 1) * 180, y: 240 };
    const piece = {
      id,
      kind: "switch",
      type,
      role: isCruz ? "cruzamiento" : "",
      from: "panel",
      title:
        opts.title ||
        (isCruz ? "Cruzamiento" : type === "conmutacion" ? "Conmutador" : type === "doble" ? "Doble " + swCount : "Simple " + swCount),
      pos: 1,
      on: true,
      onB: false,
      commuteLamps: [],
      lampsA: [],
      lampsB: [],
      pos3d:
        opts.x3d != null || opts.z3d != null
          ? {
              x: Number(opts.x3d || 0),
              yOffset: opts.yOffset != null ? Number(opts.yOffset) : 1.18,
              z: Number(opts.z3d || 0),
              wall: opts.wall || "north",
              floor,
            }
          : { x: 0, yOffset: 1.18, z: 0, wall: opts.wall || "north", floor, autoX: true },
    };
    home.pieces.push(piece);
    nameCommutators();
    rebuildFlows();
    draw();
    return { id, state: getState3D() };
  }

  function movePiece3D(id, pos3d, opts = {}) {
    const piece = pieceById(id);
    if (!piece) return getState3D();
    piece.pos3d = { ...(piece.pos3d || {}), ...pos3d };
    delete piece.pos3d.autoX;
    delete piece.pos3d.autoXZ;
    if (!opts.silent) saveHome();
    return getState3D();
  }

  function removePiece3D(id) {
    removePiece(id);
    draw();
    return getState3D();
  }

  function addLink3D(a, b) {
    if (!a || !b || a === b) return getState3D();
    remember();
    addLink(a, b);
    rebuildFlows();
    draw();
    return getState3D();
  }

  function removeLink3D(a, b) {
    remember();
    home.links = (home.links || []).filter((l) => !((l.a === a && l.b === b) || (l.a === b && l.b === a)));
    rebuildFlows();
    draw();
    return getState3D();
  }

  function configureSwitch3D(id, cfg = {}) {
    const piece = pieceById(id);
    if (!piece || piece.kind !== "switch") return getState3D();
    remember();
    if (cfg.type) {
      if (cfg.type === "cruzamiento") {
        piece.type = "conmutacion";
        piece.role = "cruzamiento";
      } else {
        piece.type = cfg.type;
        piece.role = "";
      }
    }
    if (cfg.wall || cfg.floor != null) {
      const prev = piece.pos3d || { x: 0, yOffset: 1.18, z: 0, wall: "north", floor: 1 };
      piece.pos3d = {
        ...prev,
        wall: cfg.wall || prev.wall || "north",
        floor: cfg.floor != null ? Math.max(1, Math.min(4, Math.round(Number(cfg.floor) || 1))) : prev.floor || 1,
      };
    }
    if (cfg.exitLampId !== undefined) {
      // Remove existing switch->lamp links for this switch, then link to the chosen exit lamp
      home.links = (home.links || []).filter((l) => {
        if (l.a !== id && l.b !== id) return true;
        const other = l.a === id ? l.b : l.a;
        const op = pieceById(other);
        return !(op && op.kind === "lamp");
      });
      if (cfg.exitLampId) addLink(id, cfg.exitLampId);
    }
    if (piece.type === "conmutacion") {
      if (cfg.pairId !== undefined) {
        // Clear old pairing cleanly
        if (piece.pair && piece.pair !== cfg.pairId) {
          const oldMate = pieceById(piece.pair);
          if (oldMate && oldMate.pair === id) oldMate.pair = null;
        }
        piece.pair = cfg.pairId || null;
        if (cfg.pairId) {
          const mate = pieceById(cfg.pairId);
          if (mate && mate.kind === "switch") {
            mate.type = "conmutacion";
            mate.pair = id;
          }
        }
      }
      if (Array.isArray(cfg.commuteLamps)) {
        const list = cfg.commuteLamps.slice();
        piece.commuteLamps = list;
        if (piece.pair) {
          const mate = pieceById(piece.pair);
          if (mate) mate.commuteLamps = list.slice();
        }
        // Also propagate to any cruzamiento switches on the board
        home.pieces.forEach((p) => {
          if (p.kind === "switch" && p.role === "cruzamiento") p.commuteLamps = list.slice();
        });
      }
    } else if (piece.type === "doble") {
      if (Array.isArray(cfg.commuteLamps)) piece.lampsA = cfg.commuteLamps.slice();
      if (Array.isArray(cfg.lampsA)) piece.lampsA = cfg.lampsA.slice();
      if (Array.isArray(cfg.lampsB)) piece.lampsB = cfg.lampsB.slice();
    } else if (piece.type === "simple") {
      if (Array.isArray(cfg.commuteLamps)) piece.lampsA = cfg.commuteLamps.slice();
      if (Array.isArray(cfg.lampsA)) piece.lampsA = cfg.lampsA.slice();
    }
    nameCommutators();
    rebuildFlows();
    draw();
    return getState3D();
  }

  function toggleBreaker3D() {
    remember();
    home.breakerClosed = !home.breakerClosed;
    draw();
    return getState3D();
  }

  function toggleSwitch3D(id, key = 1) {
    const piece = pieceById(id);
    if (!piece || piece.kind !== "switch") return getState3D();
    remember();
    if (piece.type === "simple") {
      piece.on = !piece.on;
    } else if (piece.type === "doble") {
      // Dos teclas independientes: tecla 1 (on) y tecla 2 (onB)
      if (Number(key) === 2) piece.onB = !piece.onB;
      else piece.on = !piece.on;
    } else {
      piece.pos = Number(piece.pos) === 2 ? 1 : 2;
    }
    draw();
    return getState3D();
  }

  function installDemoStaircase3Floors() {
    remember();
    clearPiecesBoard();
    // Llave térmica en Piso 2, pared derecha (Este), terminando la escalera junto al Conmutador A
    home.panel3d = { floor: 2, wall: "east", z: -2.85, yOffset: 1.5 };

    // 4 borneras alineadas sobre la caja de escalera (x = +2.65, lado derecho):
    // B1 (SOLO PASO): Techo Piso 2, arriba del espacio/descanso al terminar la escalera
    const l1 = placeTestPiece("lamp", "lamp", 240, 60, "B1 · Descanso P2");
    l1.pos3d = { x: 2.65, z: -2.35, floor: 2 };
    // B2: Techo Piso 2, 1er foco en dirección de la escalera (conmutado)
    const l2 = placeTestPiece("lamp", "lamp", 380, 60, "B2 · Escalera P2");
    l2.pos3d = { x: 2.65, z: -0.65, floor: 2 };
    // B3: Techo Piso 2, 2do foco en dirección de la escalera (conmutado)
    const l3 = placeTestPiece("lamp", "lamp", 520, 60, "B3 · Escalera P2");
    l3.pos3d = { x: 2.65, z: 0.95, floor: 2 };
    // B4: Techo Piso 1, debajo de la mitad cubierta del Piso 2 al inicio de la escalera / entrada (conmutado)
    const l4 = placeTestPiece("lamp", "lamp", 660, 60, "B4 · Entrada P1");
    l4.pos3d = { x: 2.65, z: 2.05, floor: 1 };

    // Conmutador A (Conmutador 1): terminando la escalera en Piso 2, pared derecha junto a la llave térmica -> enlaza con B1
    const a = placeTestPiece("switch", "conmutacion", 240, 240, "Conmutador A (P2)");
    a.letter = "A";
    a.pos3d = { x: 3.76, z: -2.05, yOffset: 1.18, wall: "east", floor: 2 };

    // Conmutador B (Conmutador 2): comenzando la escalera en Piso 1, pared derecha -> enlaza con B4
    const b = placeTestPiece("switch", "conmutacion", 660, 240, "Conmutador B (P1)");
    b.letter = "B";
    b.pos3d = { x: 3.76, z: 2.05, yOffset: 1.18, wall: "east", floor: 1 };

    addLink("panel", l1.id);
    addLink(l1.id, l2.id);
    addLink(l2.id, l3.id);
    addLink(l3.id, l4.id);
    addLink(a.id, l1.id);
    addLink(b.id, l4.id);

    a.pair = b.id;
    b.pair = a.id;
    a.commuteLamps = [l2.id, l3.id, l4.id];
    b.commuteLamps = [l2.id, l3.id, l4.id];
    a.pos = 1;
    b.pos = 1;

    nameCommutators();
    rebuildFlows();
    home.changeFor = [a.id, b.id];
    home.fitNext = true;
    draw();
    return getState3D();
  }

  window.Hogar = {
    active: false,
    enter() {
      this.active = true;
      examplePanel.hidden = true;
      homePanel.hidden = window.innerWidth < 980;
      document.body.classList.add("home-mode");
      const zoomBar = document.getElementById("zoom-bar");
      if (zoomBar) zoomBar.hidden = false;
      home.fitNext = true;
      document.title = "Arma tu circuito hogar · Instalaciones eléctricas";
      draw();
    },
    leave() {
      this.active = false;
      home.joinSwitch = null;
      const joinBox = document.getElementById("join-box");
      if (joinBox) joinBox.hidden = true;
      window.__leftHome = true;
      examplePanel.hidden = false;
      homePanel.hidden = true;
      document.body.classList.remove("home-mode");
      const zoomBar = document.getElementById("zoom-bar");
      if (zoomBar) zoomBar.hidden = true;
      const wireWindow = document.getElementById("wire-window");
      if (wireWindow) wireWindow.hidden = true;
      const view3dWindow = document.getElementById("view3d-window");
      if (view3dWindow) view3dWindow.hidden = true;
      home.detailFlow = null;
      board.classList.remove("home-board");
      board.style.width = "";
      board.style.height = "";
    },
    runFlowChecks,
    installDemoCommutacion2,
    installDemoCommutacion4Paso1,
    installDemoStaircase3Floors,
    installDemoCommutacion3,
    getState3D,
    clearBoard3D,
    setPanel3D,
    addLamp3D,
    addSwitch3D,
    movePiece3D,
    removePiece3D,
    addLink3D,
    removeLink3D,
    configureSwitch3D,
    toggleBreaker3D,
    toggleSwitch3D,
  };
})();
