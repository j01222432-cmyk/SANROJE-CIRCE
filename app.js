"use strict";

const board = document.getElementById("board");
const tip = document.getElementById("tip");

const CIRCUITS = {
  simple: {
    title: "Circuito simple",
    sub: "Interruptor simple · 3 luminarias · línea y neutro · sin tierra",
    tab: "Circuito simple · 3 luminarias en el mismo interruptor",
    boardTitle: "Circuito simple con interruptor y 3 luminarias",
    viewBox: "0 0 1140 620",
    keys: "Clic en el interruptor o en el breaker. Barra espaciadora cambia el interruptor. Tecla B cambia el breaker.",
    rules: [
      "<b>Neutro</b> del cuadro al borne X2 de la luminaria 1.",
      "<b>Puente de neutro</b> de X2 a X2 entre las 3 luminarias.",
      "<b>Línea</b> (fase) del cuadro al borne L.",
      "<b>Común</b> del borne C1 al borne X1 de la luminaria 1.",
      "<b>Puente de común</b> de X1 a X1 entre las 3 luminarias.",
    ],
    wires: [
      { id: "neutro", name: "Neutro", route: "Cuadro → X2 luminaria 1", kind: "neutral", a: "outN", b: "x2", d: "M 204 340 H 240 V 42 H 761 V 236", lx: 520, ly: 42, nx: 520, ny: 24 },
      { id: "puenteN1", name: "Puente N", route: "X2 luminaria 1 → X2 luminaria 2", kind: "neutral", a: "x2", b: "x2b", d: "M 761 236 V 188 H 901 V 236", lx: 831, ly: 188, nx: 831, ny: 172 },
      { id: "puenteN2", name: "Puente N", route: "X2 luminaria 2 → X2 luminaria 3", kind: "neutral", a: "x2b", b: "x2c", d: "M 901 236 V 188 H 1041 V 236", lx: 971, ly: 188, nx: 971, ny: 172 },
      { id: "linea", name: "Línea", route: "Cuadro → L", kind: "phase", a: "outL", b: "swL", d: "M 204 420 H 286 V 120 H 486 V 330", lx: 386, ly: 120, nx: 386, ny: 102 },
      { id: "comun", name: "Común", route: "C1 → X1 luminaria 1", kind: "phase", a: "swC1", b: "x1", d: "M 552 330 V 410 H 670 V 236", lx: 612, ly: 410, nx: 616, ny: 394, nameAnchor: "start" },
      { id: "puenteC1", name: "Puente C", route: "X1 luminaria 1 → X1 luminaria 2", kind: "phase", a: "x1", b: "x1b", d: "M 670 236 V 410 H 810 V 236", lx: 740, ly: 410, nx: 740, ny: 432 },
      { id: "puenteC2", name: "Puente C", route: "X1 luminaria 2 → X1 luminaria 3", kind: "phase", a: "x1b", b: "x1c", d: "M 810 236 V 410 H 950 V 236", lx: 880, ly: 410, nx: 880, ny: 432 },
    ],
    lamps: [
      { id: "lamp1", title: "LUMINARIA 1", a: "x1", b: "x2", x: 670, y: 236, scale: 0.7 },
      { id: "lamp2", title: "LUMINARIA 2", a: "x1b", b: "x2b", x: 810, y: 236, scale: 0.7 },
      { id: "lamp3", title: "LUMINARIA 3", a: "x1c", b: "x2c", x: 950, y: 236, scale: 0.7 },
    ],
    steps: [
      { focus: "panel", title: "El cuadro", body: "De aquí sale la alimentación: línea y neutro, 220 V~ a 60 Hz. Este circuito es sin tierra." },
      { focus: "neutro", title: "Neutro y sus puentes", body: "El neutro sale del cuadro, llega al borne X2 de la luminaria 1 y se puentea a las luminarias 2 y 3." },
      { focus: "linea", title: "Línea", body: "La línea sale del cuadro y entra al interruptor por el borne L. Con el breaker cerrado, este cable tiene tensión." },
      { focus: "comun", title: "Común y sus puentes", body: "El común sale del borne C1, llega al borne X1 de la luminaria 1 y se puentea a las luminarias 2 y 3. Lleva fase cuando el interruptor está cerrado." },
      { focus: "simple", title: "Prueba el interruptor", body: "" },
    ],
  },
  conmutacion: {
    title: "Conmutación",
    sub: "Dos conmutadores · 3 luminarias · línea y neutro · sin tierra",
    tab: "Conmutación · las mismas 3 lámparas desde dos puntos",
    boardTitle: "Circuito de conmutación con dos conmutadores y 3 luminarias",
    viewBox: "0 0 1200 680",
    keys: "Clic en cada conmutador. Tecla 1 cambia el primero y tecla 2 el segundo. Tecla B cambia el breaker.",
    rules: [
      "<b>Neutro</b> del cuadro al borne X2 de la luminaria 1.",
      "<b>Puente de neutro</b> de X2 a X2 entre las 3 luminarias.",
      "<b>Línea</b> del cuadro al común C del conmutador 1.",
      "<b>Viajero 1</b> del borne 1 al borne 1 del otro conmutador.",
      "<b>Viajero 2</b> del borne 2 al borne 2 del otro conmutador.",
      "<b>Retorno</b> del común C del conmutador 2 al borne X1 de la luminaria 1.",
      "<b>Puente de retorno</b> de X1 a X1 entre las 3 luminarias.",
    ],
    wires: [
      { id: "neutro", name: "Neutro", route: "Cuadro → X2 luminaria 1", kind: "neutral", a: "outN", b: "x2", d: "M 196 372 H 230 V 42 H 876 V 228", lx: 560, ly: 42, nx: 560, ny: 26 },
      { id: "puenteN1", name: "Puente N", route: "X2 luminaria 1 → X2 luminaria 2", kind: "neutral", a: "x2", b: "x2b", d: "M 876 228 V 180 H 996 V 228", lx: 936, ly: 180, nx: 936, ny: 164 },
      { id: "puenteN2", name: "Puente N", route: "X2 luminaria 2 → X2 luminaria 3", kind: "neutral", a: "x2b", b: "x2c", d: "M 996 228 V 180 H 1116 V 228", lx: 1056, ly: 180, nx: 1056, ny: 164 },
      { id: "linea", name: "Línea", route: "Cuadro → C1", kind: "phase", a: "outL", b: "c1", d: "M 196 452 H 248 V 128 H 390 V 360", lx: 318, ly: 128, nx: 318, ny: 110 },
      { id: "viajero1", name: "Viajero 1", route: "Borne 1 → borne 1", kind: "phase", a: "a1", b: "b1", d: "M 330 360 V 200 H 600 V 360", lx: 500, ly: 200, nx: 500, ny: 182 },
      { id: "viajero2", name: "Viajero 2", route: "Borne 2 → borne 2", kind: "phase", a: "a2", b: "b2", d: "M 450 360 V 176 H 720 V 360", lx: 560, ly: 176, nx: 560, ny: 160 },
      { id: "retorno", name: "Retorno", route: "C2 → X1 luminaria 1", kind: "phase", a: "c2", b: "x1", d: "M 660 360 V 146 H 790 V 228", lx: 726, ly: 146, nx: 726, ny: 130 },
      { id: "puenteR1", name: "Puente R", route: "X1 luminaria 1 → X1 luminaria 2", kind: "phase", a: "x1", b: "x1b", d: "M 790 228 V 390 H 910 V 228", lx: 850, ly: 390, nx: 850, ny: 412 },
      { id: "puenteR2", name: "Puente R", route: "X1 luminaria 2 → X1 luminaria 3", kind: "phase", a: "x1b", b: "x1c", d: "M 910 228 V 390 H 1030 V 228", lx: 970, ly: 390, nx: 970, ny: 412 },
    ],
    lamps: [
      { id: "lamp1", title: "LUMINARIA 1", a: "x1", b: "x2", x: 790, y: 228, scale: 0.66 },
      { id: "lamp2", title: "LUMINARIA 2", a: "x1b", b: "x2b", x: 910, y: 228, scale: 0.66 },
      { id: "lamp3", title: "LUMINARIA 3", a: "x1c", b: "x2c", x: 1030, y: 228, scale: 0.66 },
    ],
    steps: [
      { focus: "panel", title: "El cuadro", body: "La alimentación es la misma: línea y neutro, 220 V~ a 60 Hz, sin tierra." },
      { focus: "neutro", title: "Neutro y sus puentes", body: "El neutro va del cuadro al borne X2 de la luminaria 1 y se puentea a las luminarias 2 y 3. Los conmutadores no cortan el neutro." },
      { focus: "linea", title: "Línea", body: "La línea entra al común C del primer conmutador." },
      { focus: "viajero1", title: "Viajeros", body: "Los dos viajeros unen los bornes 1 con 1 y los bornes 2 con 2. Por uno de ellos pasa la fase, según la posición de cada conmutador." },
      { focus: "retorno", title: "Retorno y sus puentes", body: "El común C del segundo conmutador lleva la fase hasta X1 de la luminaria 1 cuando el camino queda cerrado. El retorno se puentea a las luminarias 2 y 3." },
      { focus: "c1", title: "Prueba los dos puntos", body: "" },
    ],
  },
  doble: {
    title: "Circuito doble",
    sub: "Interruptor doble · 3 luminarias por tecla · línea y neutro · sin tierra",
    tab: "Circuito doble · cada tecla manda sus 3 lámparas",
    boardTitle: "Circuito doble con dos teclas y 3 luminarias en cada una",
    viewBox: "0 0 1120 700",
    keys: "Clic en cada tecla del interruptor doble. Tecla 1 cambia la primera y tecla 2 la segunda. Tecla B cambia el breaker.",
    rules: [
      "<b>Neutro</b> del cuadro al borne X2 de la luminaria 1.",
      "<b>Puente de neutro</b> de X2 a X2 entre las luminarias de la tecla 1, hacia la tecla 2 y entre las luminarias de la tecla 2.",
      "<b>Línea</b> del cuadro al borne L1.",
      "<b>Puente de fase</b> de L1 a L2, para alimentar las dos teclas.",
      "<b>Retorno 1</b> de C1 al borne X1 de la luminaria 1, con puente a las luminarias 2 y 3.",
      "<b>Retorno 2</b> de C2 al borne X1 de la luminaria 4, con puente a las luminarias 5 y 6.",
    ],
    wires: [
      { id: "neutro", name: "Neutro", route: "Cuadro → X2 luminaria 1", kind: "neutral", a: "outN", b: "n1", d: "M 196 372 H 230 V 42 H 758 V 148", lx: 500, ly: 42, nx: 500, ny: 26 },
      { id: "puenteN1", name: "Puente N", route: "X2 luminaria 1 → X2 luminaria 2", kind: "neutral", a: "n1", b: "n2", d: "M 758 148 V 108 H 878 V 148", lx: 818, ly: 108, nx: 818, ny: 92 },
      { id: "puenteN2", name: "Puente N", route: "X2 luminaria 2 → X2 luminaria 3", kind: "neutral", a: "n2", b: "n3", d: "M 878 148 V 108 H 998 V 148", lx: 938, ly: 108, nx: 938, ny: 92 },
      { id: "puenteN", name: "Puente neutro", route: "X2 luminaria 3 → X2 luminaria 4", kind: "neutral", a: "n3", b: "n4", d: "M 998 148 V 88 H 1048 V 438 H 758", lx: 1048, ly: 300, nx: 1056, ny: 288, nameAnchor: "start" },
      { id: "puenteN4", name: "Puente N", route: "X2 luminaria 4 → X2 luminaria 5", kind: "neutral", a: "n4", b: "n5", d: "M 758 438 V 398 H 878 V 438", lx: 818, ly: 398, nx: 818, ny: 382 },
      { id: "puenteN5", name: "Puente N", route: "X2 luminaria 5 → X2 luminaria 6", kind: "neutral", a: "n5", b: "n6", d: "M 878 438 V 398 H 998 V 438", lx: 938, ly: 398, nx: 938, ny: 382 },
      { id: "linea", name: "Línea", route: "Cuadro → L1", kind: "phase", a: "outL", b: "L1", d: "M 196 452 H 268 V 132 H 406 V 330", lx: 338, ly: 132, nx: 338, ny: 114 },
      { id: "puenteL", name: "Puente fase", route: "L1 → L2", kind: "phase", a: "L1", b: "L2", d: "M 406 330 V 272 H 520 V 330", lx: 463, ly: 272, nx: 463, ny: 236 },
      { id: "retorno1", name: "Retorno 1", route: "C1 → X1 luminaria 1", kind: "phase", a: "C1", b: "p1", d: "M 450 330 V 292 H 680 V 148", lx: 566, ly: 292, nx: 566, ny: 276 },
      { id: "puenteR1", name: "Puente R", route: "X1 luminaria 1 → X1 luminaria 2", kind: "phase", a: "p1", b: "p2", d: "M 680 148 V 292 H 800 V 148", lx: 740, ly: 292, nx: 740, ny: 314 },
      { id: "puenteR2", name: "Puente R", route: "X1 luminaria 2 → X1 luminaria 3", kind: "phase", a: "p2", b: "p3", d: "M 800 148 V 292 H 920 V 148", lx: 860, ly: 292, nx: 860, ny: 314 },
      { id: "retorno2", name: "Retorno 2", route: "C2 → X1 luminaria 4", kind: "phase", a: "C2", b: "p4", d: "M 564 330 V 582 H 680 V 438", lx: 622, ly: 582, nx: 622, ny: 604 },
      { id: "puenteR4", name: "Puente R", route: "X1 luminaria 4 → X1 luminaria 5", kind: "phase", a: "p4", b: "p5", d: "M 680 438 V 582 H 800 V 438", lx: 740, ly: 582, nx: 740, ny: 604 },
      { id: "puenteR5", name: "Puente R", route: "X1 luminaria 5 → X1 luminaria 6", kind: "phase", a: "p5", b: "p6", d: "M 800 438 V 582 H 920 V 438", lx: 860, ly: 582, nx: 860, ny: 604 },
    ],
    lamps: [
      { id: "lamp1", title: "LUMINARIA 1", a: "p1", b: "n1", x: 680, y: 148, scale: 0.6 },
      { id: "lamp2", title: "LUMINARIA 2", a: "p2", b: "n2", x: 800, y: 148, scale: 0.6 },
      { id: "lamp3", title: "LUMINARIA 3", a: "p3", b: "n3", x: 920, y: 148, scale: 0.6 },
      { id: "lamp4", title: "LUMINARIA 4", a: "p4", b: "n4", x: 680, y: 438, scale: 0.6 },
      { id: "lamp5", title: "LUMINARIA 5", a: "p5", b: "n5", x: 800, y: 438, scale: 0.6 },
      { id: "lamp6", title: "LUMINARIA 6", a: "p6", b: "n6", x: 920, y: 438, scale: 0.6 },
    ],
    steps: [
      { focus: "panel", title: "El cuadro", body: "Sale línea y neutro, 220 V~ a 60 Hz, sin tierra. Las 6 lámparas usan esta misma alimentación." },
      { focus: "neutro", title: "Neutro compartido", body: "El neutro llega al borne X2 de la luminaria 1 y se puentea a las demás, incluidas las 3 de la tecla 2." },
      { focus: "linea", title: "Línea al borne L1", body: "La fase entra por L1. El puente de L1 a L2 alimenta la segunda tecla." },
      { focus: "retorno1", title: "Cada tecla, su retorno", body: "C1 manda las luminarias 1, 2 y 3. C2 manda las luminarias 4, 5 y 6. Una tecla no enciende el grupo de la otra." },
      { focus: "d1", title: "Prueba cada tecla", body: "" },
    ],
  },
};

const params = new URLSearchParams(location.search);
const startCircuit = CIRCUITS[params.get("circuito")] ? params.get("circuito") : "simple";

let state = freshState(startCircuit);

function freshState(circuit) {
  const vista = params.get("vista");
  return {
    circuit,
    breakerClosed: !(circuit === "simple" && vista === "sin-alimentacion"),
    simple: circuit === "simple" && vista === "prendida",
    c1: 1,
    c2: circuit === "conmutacion" && vista === "prendida" ? 1 : 2,
    d1: circuit === "doble" && vista === "prendida",
    d2: circuit === "doble" && vista === "prendida",
    tour: null,
    pin: null,
  };
}

function current() {
  return CIRCUITS[state.circuit];
}

function screw(node, x, y, r) {
  const head = r > 12 ? 8 : 7;
  const slot = r > 12 ? 5 : 4;
  return `<g class="screw" data-node="${node}" transform="translate(${x},${y})">
    <circle class="pot" r="${r}"/>
    <circle class="head" r="${head}"/>
    <line class="slot" x1="${-slot}" y1="0" x2="${slot}" y2="0"/>
  </g>`;
}

function panelMarkup() {
  return `<g id="panel" role="button" tabindex="0" aria-pressed="true" aria-label="Breaker cerrado. Clic para cortar la alimentación." data-tip="Termomagnético bipolar. Clic para abrir o cerrar la alimentación." transform="translate(24,180)">
    <rect class="enclosure" width="172" height="360" rx="8"/>
    <text class="enc-title" x="86" y="28" text-anchor="middle">CUADRO ELÉCTRICO</text>
    <text class="enc-sub" x="86" y="50" text-anchor="middle">ENTRADA</text>
    <text class="enc-volt" x="86" y="76" text-anchor="middle">220 V~</text>
    <text class="enc-sub" x="86" y="94" text-anchor="middle">60 Hz</text>
    <g class="mcb" transform="translate(16,108)">
      <rect class="mcb-body" width="100" height="168" rx="4"/>
      <line class="pole-line" x1="50" y1="8" x2="50" y2="160"/>
      <text class="mcb-mark" x="50" y="20" text-anchor="middle">I</text>
      <g id="lever" transform="translate(50,46) rotate(-22)">
        <rect class="tie" x="-36" y="-5" width="72" height="10" rx="2"/>
        <rect class="handle" x="-34" y="-15" width="15" height="30" rx="3"/>
        <rect class="handle" x="19" y="-15" width="15" height="30" rx="3"/>
      </g>
      <text class="mcb-mark" x="50" y="86" text-anchor="middle">O</text>
      <rect class="mcb-led" x="41" y="98" width="18" height="8" rx="1"/>
      <text class="mcb-type" x="50" y="126" text-anchor="middle">2P</text>
      <text class="mcb-type" x="50" y="144" text-anchor="middle">220 V</text>
    </g>
    <text class="term-tag" x="148" y="168" text-anchor="middle">N</text>
    <text class="term-tag" x="148" y="248" text-anchor="middle">L</text>
    <g class="salida">
      <rect x="14" y="292" width="144" height="54" rx="4"/>
      <text class="salida-title" x="86" y="308" text-anchor="middle">SALIDA</text>
      <rect class="swatch-n" x="24" y="318" width="10" height="10"/>
      <text class="salida-item" x="40" y="328">Neutro</text>
      <rect class="swatch-l" x="92" y="318" width="10" height="10"/>
      <text class="salida-item" x="108" y="328">Línea</text>
    </g>
    ${screw("outN", 172, 172, 14)}
    ${screw("outL", 172, 252, 14)}
  </g>`;
}

function wireMarkup(wire, index) {
  const name = wire.name.toUpperCase();
  const anchor = wire.nameAnchor || "middle";
  return `<g class="wire" data-id="${wire.id}" data-a="${wire.a}" data-b="${wire.b}" data-kind="${wire.kind}" data-tip="${wire.name}. ${wire.route}.">
    <path class="conductor" d="${wire.d}"/>
    <path class="flowline" d="${wire.d}"/>
    <g class="badge" transform="translate(${wire.lx},${wire.ly})">
      <circle r="11"/>
      <text dy="0.35em">${index + 1}</text>
    </g>
    <text class="wire-name" x="${wire.nx}" y="${wire.ny}" text-anchor="${anchor}">${name}</text>
    <path class="hit" d="${wire.d}"/>
  </g>`;
}

function lampMarkup(lamp) {
  const scale = lamp.scale || 1;
  return `<g class="lamp" data-lamp="${lamp.id}" data-a="${lamp.a}" data-b="${lamp.b}" data-tip="${lamp.title}. Prende cuando un borne tiene fase y el otro tiene neutro." transform="translate(${lamp.x},${lamp.y}) scale(${scale})">
    <circle class="bulb-halo" cx="65" cy="150" r="42"/>
    <line class="cord" x1="65" y1="22" x2="65" y2="72"/>
    <rect class="rose" x="32" y="8" width="66" height="16" rx="3"/>
    <path class="shade" d="M 42 74 H 88 L 114 128 H 16 Z"/>
    <ellipse class="shade-light" cx="65" cy="108" rx="30" ry="14"/>
    <rect class="neck" x="56" y="124" width="18" height="8" rx="1"/>
    <ellipse class="bulb" cx="65" cy="150" rx="15" ry="18"/>
    <path class="bulb-glint" d="M 56 144 q 5 -8 11 -1"/>
    <text class="lamp-title" x="65" y="190" text-anchor="middle">${lamp.title}</text>
    <text class="lamp-caption" x="65" y="210" text-anchor="middle">APAGADA</text>
    <text class="t-label" x="-2" y="-10" text-anchor="end">X1</text>
    <text class="t-label" x="132" y="-10" text-anchor="start">X2</text>
    ${screw(lamp.a, 0, 0, 14)}
    ${screw(lamp.b, 130, 0, 14)}
  </g>`;
}

function simpleSwitch() {
  return `<g class="sw" id="switch-simple" data-toggle="simple" data-focus="simple" role="button" tabindex="0" aria-pressed="false" aria-label="Interruptor abierto. Clic para prender la lámpara." data-tip="Interruptor simple. Clic para prender o apagar." transform="translate(424,330)">
    <rect class="plate" width="180" height="200" rx="8"/>
    <rect class="window" x="28" y="28" width="124" height="58" rx="5"/>
    <line class="stem stem-in" x1="62" y1="0" x2="62" y2="46"/>
    <line class="stem stem-out" x1="128" y1="0" x2="128" y2="46"/>
    <circle class="contact contact-in" cx="62" cy="46" r="5"/>
    <circle class="contact contact-out" cx="128" cy="46" r="5"/>
    <line class="blade" x1="62" y1="46" x2="108" y2="24"/>
    <text class="contact-state" x="90" y="78" text-anchor="middle">ABIERTO</text>
    <rect class="bezel" x="28" y="96" width="124" height="58" rx="6"/>
    <g class="rocker" transform="translate(90,124) rotate(-14)">
      <rect class="rocker-body" x="-32" y="-16" width="64" height="34" rx="8"/>
      <circle class="rocker-mark" cy="-5" r="3.5"/>
    </g>
    <text class="plate-name" x="90" y="182" text-anchor="middle">INTERRUPTOR</text>
    <text class="t-label" x="36" y="-20" text-anchor="middle">L</text>
    <text class="t-label" x="156" y="-20" text-anchor="middle">C1</text>
    ${screw("swL", 62, 0, 12)}
    ${screw("swC1", 128, 0, 12)}
    <text class="switch-hint" x="90" y="222" text-anchor="middle">Clic para prender</text>
  </g>`;
}

function changeover(id, x, title, nodes) {
  return `<g class="sw changeover" data-toggle="${id}" data-focus="${id}" role="button" tabindex="0" aria-label="${title}. Clic para cambiar de viajero." data-tip="${title}. Clic para pasar de un viajero al otro." transform="translate(${x},360)">
    <rect class="plate" width="200" height="214" rx="8"/>
    <rect class="window" x="18" y="32" width="164" height="88" rx="5"/>
    <line class="stem stem-t1" data-node="${nodes.t1}" x1="40" y1="0" x2="40" y2="50"/>
    <line class="stem stem-in" data-node="${nodes.c}" x1="100" y1="0" x2="100" y2="78"/>
    <line class="stem stem-t2" data-node="${nodes.t2}" x1="160" y1="0" x2="160" y2="50"/>
    <circle class="contact contact-t1" cx="40" cy="50" r="5"/>
    <circle class="contact contact-c" cx="100" cy="78" r="5"/>
    <circle class="contact contact-t2" cx="160" cy="50" r="5"/>
    <line class="blade" x1="100" y1="78" x2="40" y2="50"/>
    <text class="contact-state" x="100" y="112" text-anchor="middle">EN 1</text>
    <rect class="bezel" x="38" y="126" width="124" height="50" rx="6"/>
    <g class="rocker" transform="translate(100,150) rotate(-14)">
      <rect class="rocker-body" x="-32" y="-14" width="64" height="30" rx="8"/>
      <circle class="rocker-mark" cy="-4" r="3.5"/>
    </g>
    <text class="plate-name" x="100" y="198" text-anchor="middle">${title}</text>
    <text class="t-label" x="16" y="-28" text-anchor="middle">1</text>
    <text class="t-label" x="100" y="-28" text-anchor="middle">C</text>
    <text class="t-label" x="184" y="-28" text-anchor="middle">2</text>
    ${screw(nodes.t1, 40, 0, 12)}
    ${screw(nodes.c, 100, 0, 12)}
    ${screw(nodes.t2, 160, 0, 12)}
    <text class="switch-hint" x="100" y="234" text-anchor="middle">Clic para cambiar</text>
  </g>`;
}

function doubleSwitch() {
  const key = (id, ox, label) => `<g class="sw-key" data-toggle="${id}" data-focus="${id}" role="button" tabindex="0" aria-pressed="false" aria-label="${label} abierto. Clic para cambiar." data-tip="${label}. Clic para prender o apagar su lámpara.">
    <rect class="window" x="${ox}" y="32" width="100" height="58" rx="5"/>
    <line class="stem stem-in" x1="${ox + 28}" y1="0" x2="${ox + 28}" y2="48"/>
    <line class="stem stem-out" x1="${ox + 72}" y1="0" x2="${ox + 72}" y2="48"/>
    <circle class="contact contact-in" cx="${ox + 28}" cy="48" r="5"/>
    <circle class="contact contact-out" cx="${ox + 72}" cy="48" r="5"/>
    <line class="blade" x1="${ox + 28}" y1="48" x2="${ox + 64}" y2="26"/>
    <text class="contact-state" x="${ox + 50}" y="82" text-anchor="middle">ABIERTO</text>
    <rect class="bezel" x="${ox + 8}" y="100" width="84" height="52" rx="6"/>
    <g class="rocker" transform="translate(${ox + 50},126) rotate(-14)">
      <rect class="rocker-body" x="-26" y="-14" width="52" height="30" rx="8"/>
      <circle class="rocker-mark" cy="-4" r="3.5"/>
    </g>
    <text class="key-name" x="${ox + 50}" y="176" text-anchor="middle">${label}</text>
  </g>`;
  return `<g class="sw double" transform="translate(360,330)">
    <rect class="plate" width="250" height="210" rx="8"/>
    ${key("d1", 18, "TECLA 1")}
    ${key("d2", 132, "TECLA 2")}
    <text class="plate-name" x="125" y="198" text-anchor="middle">INTERRUPTOR DOBLE</text>
    <text class="t-label" x="46" y="-32" text-anchor="middle">L1</text>
    <text class="t-label" x="90" y="-32" text-anchor="middle">C1</text>
    <text class="t-label" x="160" y="-32" text-anchor="middle">L2</text>
    <text class="t-label" x="204" y="-32" text-anchor="middle">C2</text>
    ${screw("L1", 46, 0, 12)}
    ${screw("C1", 90, 0, 12)}
    ${screw("L2", 160, 0, 12)}
    ${screw("C2", 204, 0, 12)}
    <text class="switch-hint" x="125" y="230" text-anchor="middle">Clic en cada tecla</text>
  </g>`;
}

function devicesMarkup() {
  if (state.circuit === "simple") {
    return simpleSwitch() + current().lamps.map(lampMarkup).join("");
  }
  if (state.circuit === "conmutacion") {
    return (
      changeover("c1", 290, "CONMUTADOR 1", { t1: "a1", c: "c1", t2: "a2" }) +
      changeover("c2", 560, "CONMUTADOR 2", { t1: "b1", c: "c2", t2: "b2" }) +
      current().lamps.map(lampMarkup).join("")
    );
  }
  return doubleSwitch() + current().lamps.map(lampMarkup).join("");
}

function drawBoard() {
  const circuit = current();
  board.setAttribute("viewBox", circuit.viewBox);
  board.innerHTML = `<title>${circuit.boardTitle}</title>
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
    <rect class="board-bg" width="100%" height="100%" fill="#f3efe7"/>
    <rect class="board-bg" width="100%" height="100%" fill="url(#grid)"/>
    ${circuit.wires.map(wireMarkup).join("")}
    ${panelMarkup()}
    ${devicesMarkup()}`;
  document.getElementById("page-title").textContent = circuit.title;
  document.getElementById("page-sub").textContent = circuit.sub;
  document.getElementById("sheet-tab").textContent = circuit.tab;
  document.getElementById("keys").textContent = circuit.keys;
  document.getElementById("rule-list").innerHTML = circuit.rules.map((item) => `<li>${item}</li>`).join("");
  document.getElementById("cables").innerHTML = circuit.wires
    .map(
      (wire, index) => `<button type="button" class="cable" data-wire="${wire.id}" data-kind="${wire.kind}">
        <span class="mark">${index + 1}</span>
        <span><strong>${wire.name}</strong><small>${wire.route}</small></span>
        <em class="wstat"></em>
      </button>`
    )
    .join("");
  document.querySelectorAll(".cable").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.wire;
      state.tour = null;
      state.pin = state.pin === id ? null : id;
      render();
    });
  });
  const legend = [
    `<li><span class="chip phase"></span> ${
      state.circuit === "conmutacion" ? "Línea, viajeros y retorno (fase)" : state.circuit === "doble" ? "Línea, puente y retornos (fase)" : "Línea y común (fase)"
    }</li>`,
    `<li><span class="chip neutral"></span> Neutro</li>`,
    `<li><svg viewBox="0 0 28 16" width="28" height="16" aria-hidden="true"><rect x="1" y="4" width="26" height="8" fill="#1c1915"/></svg> Cuadro en el plano</li>`,
    `<li><svg viewBox="0 0 28 16" width="28" height="16" aria-hidden="true"><circle cx="6" cy="8" r="3" fill="none" stroke="#1c1915" stroke-width="1.4"/><path d="M9 8c5 0 6 5 12 5" fill="none" stroke="#1c1915" stroke-width="1.4"/></svg> Interruptor en el plano</li>`,
    `<li><svg viewBox="0 0 28 16" width="28" height="16" aria-hidden="true"><circle cx="14" cy="8" r="6" fill="none" stroke="#1c1915" stroke-width="1.4"/><path d="M10 4.5 L18 11.5 M18 4.5 L10 11.5" stroke="#1c1915" stroke-width="1.3"/></svg> Luminaria en el plano</li>`,
  ];
  if (state.circuit === "conmutacion") {
    legend.splice(2, 0, `<li><span class="chip phase"></span> Viajero: une los dos conmutadores</li>`);
  }
  document.getElementById("legend").innerHTML = legend.join("");
  document.querySelectorAll(".circuit-btn").forEach((btn) => {
    if (btn.dataset.circuit === state.circuit && !(window.Hogar && window.Hogar.active)) {
      btn.setAttribute("aria-current", "page");
    } else if (!(window.Hogar && window.Hogar.active)) {
      btn.removeAttribute("aria-current");
    }
  });
  document.title = circuit.title + " · Instalaciones eléctricas";
}

function addEdge(edges, a, b, id) {
  edges.push({ a, b, id });
}

function buildEdges() {
  const edges = [];
  current().wires.forEach((wire) => addEdge(edges, wire.a, wire.b, wire.id));
  if (state.breakerClosed) {
    addEdge(edges, "srcL", "outL", null);
    addEdge(edges, "srcN", "outN", null);
  }
  if (state.circuit === "simple" && state.simple) addEdge(edges, "swL", "swC1", null);
  if (state.circuit === "conmutacion") {
    addEdge(edges, "c1", state.c1 === 1 ? "a1" : "a2", null);
    addEdge(edges, "c2", state.c2 === 1 ? "b1" : "b2", null);
  }
  if (state.circuit === "doble") {
    if (state.d1) addEdge(edges, "L1", "C1", null);
    if (state.d2) addEdge(edges, "L2", "C2", null);
  }
  return edges;
}

function neighbors(edges) {
  const adj = new Map();
  edges.forEach((edge, index) => {
    if (!adj.has(edge.a)) adj.set(edge.a, []);
    if (!adj.has(edge.b)) adj.set(edge.b, []);
    adj.get(edge.a).push({ node: edge.b, index });
    adj.get(edge.b).push({ node: edge.a, index });
  });
  return adj;
}

function reachable(start, edges) {
  const adj = neighbors(edges);
  const seen = new Set();
  const stack = [start];
  while (stack.length) {
    const node = stack.pop();
    if (seen.has(node)) continue;
    seen.add(node);
    for (const next of adj.get(node) || []) stack.push(next.node);
  }
  return seen;
}

function pathEdges(start, goal, edges) {
  if (start === goal) return [];
  const adj = neighbors(edges);
  const prev = new Map();
  const queue = [start];
  prev.set(start, null);
  while (queue.length) {
    const node = queue.shift();
    for (const next of adj.get(node) || []) {
      if (prev.has(next.node)) continue;
      prev.set(next.node, { node, index: next.index });
      if (next.node === goal) {
        const used = [];
        let cursor = goal;
        while (prev.get(cursor)) {
          used.push(prev.get(cursor).index);
          cursor = prev.get(cursor).node;
        }
        return used;
      }
      queue.push(next.node);
    }
  }
  return [];
}

function lampIsOn(lamp, phase, neutral) {
  return (phase.has(lamp.a) && neutral.has(lamp.b)) || (phase.has(lamp.b) && neutral.has(lamp.a));
}

function simulate() {
  const edges = buildEdges();
  const phase = reachable("srcL", edges);
  const neutral = reachable("srcN", edges);
  const lamps = current().lamps.map((lamp) => ({ ...lamp, on: lampIsOn(lamp, phase, neutral) }));
  const flowing = new Set();
  lamps.forEach((lamp) => {
    if (!lamp.on) return;
    const phaseEnd = phase.has(lamp.a) ? lamp.a : lamp.b;
    const neutralEnd = phaseEnd === lamp.a ? lamp.b : lamp.a;
    pathEdges("srcL", phaseEnd, edges).forEach((index) => {
      if (edges[index].id) flowing.add(edges[index].id);
    });
    pathEdges(neutralEnd, "srcN", edges).forEach((index) => {
      if (edges[index].id) flowing.add(edges[index].id);
    });
  });
  return { phase, neutral, lamps, flowing, anyOn: lamps.some((lamp) => lamp.on) };
}

function focusId() {
  if (state.tour !== null) return current().steps[state.tour].focus;
  return state.pin || "";
}

function story(sim) {
  if (!state.breakerClosed) {
    if (state.circuit === "doble") return "El breaker está abierto. El cuadro no entrega alimentación y las lámparas siguen apagadas.";
    return "El breaker está abierto. El cuadro no entrega línea ni neutro, así que las 3 lámparas siguen apagadas.";
  }
  if (state.circuit === "simple") {
    if (!state.simple) {
      return "El breaker está cerrado. La línea tiene tensión hasta el borne L. El interruptor está abierto: la fase se detiene en L y las 3 lámparas siguen apagadas.";
    }
    return "L y C1 quedaron enlazados. La fase sigue por el común hasta X1 de las 3 lámparas, el neutro está en X2 y las 3 prenden juntas.";
  }
  if (state.circuit === "conmutacion") {
    const via = state.c1 === 1 ? "viajero 1" : "viajero 2";
    if (sim.lamps[0].on) {
      return `Los dos conmutadores coinciden en el ${state.c1 === state.c2 ? (state.c1 === 1 ? "viajero 1" : "viajero 2") : via}. La fase sale del común del primero, cruza ese viajero y llega a X1 de las 3 lámparas. Las 3 prenden juntas.`;
    }
    return `El conmutador 1 está en el viajero ${state.c1} y el conmutador 2 en el viajero ${state.c2}. La fase llega al viajero ${state.c1} y se detiene en el segundo conmutador. Las 3 lámparas quedan apagadas.`;
  }
  const on = sim.lamps.filter((lamp) => lamp.on);
  if (!on.length) {
    return "La línea llega a L1 y, por el puente, a L2. Las dos teclas están abiertas, así que ningún retorno lleva fase y las lámparas siguen apagadas.";
  }
  if (on.length === 6) return "Las dos teclas están cerradas. Cada retorno lleva fase a sus 3 lámparas, el neutro es común y las 6 prenden.";
  const which = state.d1
    ? "La tecla 1 está cerrada. El retorno 1 lleva fase a las luminarias 1, 2 y 3."
    : "La tecla 2 está cerrada. El retorno 2 lleva fase a las luminarias 4, 5 y 6.";
  const other = state.d1
    ? "La tecla 2 sigue abierta y las luminarias 4, 5 y 6 siguen apagadas."
    : "La tecla 1 sigue abierta y las luminarias 1, 2 y 3 siguen apagadas.";
  return which + " " + other;
}

function stepBody(sim) {
  const steps = current().steps;
  const last = state.tour === steps.length - 1;
  if (!last) return steps[state.tour].body;
  if (state.circuit === "simple") {
    if (sim.lamps[0].on) return "Las 3 lámparas están prendidas. La fase pasó de L a C1, llegó a X1 y se puenteó a las otras. Haz clic otra vez para apagarlas.";
    if (!state.breakerClosed) return "El breaker está abierto. Ciérralo para tener alimentación y luego pulsa el interruptor.";
    return "Pulsa el interruptor. L se enlaza con C1, la fase llega a X1 de las 3 lámparas y las 3 prenden juntas.";
  }
  if (state.circuit === "conmutacion") {
    if (sim.lamps[0].on) return "Las 3 lámparas están prendidas porque los dos conmutadores están en el mismo viajero. Cambia cualquiera de los dos y se apagan. Cámbialo otra vez y vuelven a prender.";
    return "Ahora los conmutadores están en viajeros distintos y las 3 lámparas están apagadas. Pulsa un conmutador: quedan en el mismo viajero y las 3 prenden.";
  }
  if (sim.anyOn) return "Cada tecla manda sus 3 lámparas. Prueba la otra tecla: el primer grupo puede quedar prendido mientras el segundo cambia.";
  return "Pulsa la tecla 1 y luego la tecla 2. Cada una cierra su retorno y prende solo sus 3 lámparas.";
}

function wireLabel(kind, connected, flow) {
  if (!connected) return kind === "neutral" ? "Desconectado" : "Sin tensión";
  if (flow) return "Con corriente";
  if (kind === "neutral") return "Conectado";
  return "Con tensión";
}

function paintSwitch(group, fed, closed, hotOut) {
  group.classList.toggle("fed", fed);
  group.classList.toggle("closed", closed);
  group.classList.toggle("hot-out", hotOut);
}

function render() {
  const sim = simulate();
  const focus = focusId();
  const circuit = current();

  board.classList.toggle("breaker-on", state.breakerClosed);
  board.classList.toggle("dim-wires", Boolean(board.querySelector(`.wire[data-id="${focus}"]`)));
  board.dataset.focus = focus;

  const lever = document.getElementById("lever");
  lever.setAttribute("transform", state.breakerClosed ? "translate(50,46) rotate(-22)" : "translate(50,46) rotate(28)");

  board.querySelectorAll(".wire").forEach((el) => {
    const hot = sim.phase.has(el.dataset.a) || sim.phase.has(el.dataset.b);
    const tied = !hot && (sim.neutral.has(el.dataset.a) || sim.neutral.has(el.dataset.b));
    el.classList.toggle("hot", hot);
    el.classList.toggle("tied", tied);
    el.classList.toggle("flow", sim.flowing.has(el.dataset.id));
    el.classList.toggle("is-focus", focus === el.dataset.id);
  });

  board.querySelectorAll(".screw").forEach((el) => {
    const hot = sim.phase.has(el.dataset.node);
    const tied = !hot && sim.neutral.has(el.dataset.node);
    el.classList.toggle("hot", hot);
    el.classList.toggle("tied", tied);
  });

  sim.lamps.forEach((lamp) => {
    const el = board.querySelector(`.lamp[data-lamp="${lamp.id}"]`);
    el.classList.toggle("is-on", lamp.on);
    el.querySelector(".lamp-caption").textContent = lamp.on ? "PRENDIDA" : "APAGADA";
  });

  if (state.circuit === "simple") {
    const sw = board.querySelector('[data-toggle="simple"]');
    const fed = sim.phase.has("swL");
    paintSwitch(sw, fed, state.simple, sim.phase.has("swC1"));
    sw.querySelector(".blade").setAttribute("x2", state.simple ? "128" : "108");
    sw.querySelector(".blade").setAttribute("y2", state.simple ? "46" : "24");
    sw.querySelector(".rocker").setAttribute("transform", state.simple ? "translate(90,124) rotate(14)" : "translate(90,124) rotate(-14)");
    sw.querySelector(".contact-state").textContent = state.simple ? "CERRADO" : "ABIERTO";
    sw.querySelector(".switch-hint").textContent = state.simple ? "Clic para apagar" : "Clic para prender";
    sw.setAttribute("aria-pressed", String(state.simple));
    sw.setAttribute("aria-label", state.simple ? "Interruptor cerrado. Clic para apagar la lámpara." : "Interruptor abierto. Clic para prender la lámpara.");
  }

  if (state.circuit === "conmutacion") {
    [
      ["c1", state.c1, "c1", "a1", "a2"],
      ["c2", state.c2, "c2", "b1", "b2"],
    ].forEach(([id, pos, common, t1, t2]) => {
      const sw = board.querySelector(`[data-toggle="${id}"]`);
      const chosen = pos === 1 ? t1 : t2;
      paintSwitch(sw, sim.phase.has(common), true, sim.phase.has(chosen));
      sw.querySelector(".blade").setAttribute("x2", pos === 1 ? "40" : "160");
      sw.querySelector(".blade").setAttribute("y2", "50");
      sw.querySelector(".rocker").setAttribute("transform", pos === 1 ? "translate(100,150) rotate(-14)" : "translate(100,150) rotate(14)");
      sw.querySelector(".contact-state").textContent = pos === 1 ? "EN 1" : "EN 2";
      sw.classList.toggle("pos-2", pos === 2);
    });
  }

  if (state.circuit === "doble") {
    [
      ["d1", state.d1, "L1", "C1"],
      ["d2", state.d2, "L2", "C2"],
    ].forEach(([id, closed, input, output]) => {
      const key = board.querySelector(`[data-toggle="${id}"]`);
      paintSwitch(key, sim.phase.has(input), closed, sim.phase.has(output));
      const ox = id === "d1" ? 18 : 132;
      key.querySelector(".blade").setAttribute("x2", closed ? String(ox + 72) : String(ox + 64));
      key.querySelector(".blade").setAttribute("y2", closed ? "48" : "26");
      key.querySelector(".rocker").setAttribute(
        "transform",
        closed ? `translate(${ox + 50},126) rotate(14)` : `translate(${ox + 50},126) rotate(-14)`
      );
      key.querySelector(".contact-state").textContent = closed ? "CERRADO" : "ABIERTO";
      key.setAttribute("aria-pressed", String(closed));
      key.setAttribute("aria-label", (id === "d1" ? "Tecla 1 " : "Tecla 2 ") + (closed ? "cerrada" : "abierta") + ". Clic para cambiar.");
    });
  }

  const status = document.getElementById("status");
  status.classList.toggle("on", sim.anyOn);
  const litCount = sim.lamps.filter((lamp) => lamp.on).length;
  if (state.circuit === "doble") {
    document.getElementById("status-title").textContent =
      litCount === 0 ? "Lámparas apagadas" : litCount + (litCount === 1 ? " lámpara prendida" : " lámparas prendidas");
    document.getElementById("status-sub").textContent = !state.breakerClosed
      ? "Sin alimentación"
      : `Tecla 1: ${sim.lamps.slice(0, 3).filter((lamp) => lamp.on).length} de 3 · Tecla 2: ${sim.lamps.slice(3).filter((lamp) => lamp.on).length} de 3`;
  } else {
    document.getElementById("status-title").textContent = sim.lamps[0].on ? "3 lámparas prendidas" : "Lámparas apagadas";
    document.getElementById("status-sub").textContent = !state.breakerClosed
      ? "Sin alimentación"
      : sim.lamps[0].on
        ? "Circuito cerrado · 220 V~"
        : state.circuit === "conmutacion"
          ? "El camino entre viajeros está abierto"
          : "Hay tensión hasta el interruptor";
  }

  const pills = document.getElementById("pills");
  const lampPills =
    state.circuit === "doble"
      ? `<span class="pill ${sim.lamps[0].on ? "on" : "off"}">Tecla 1 · ${sim.lamps.slice(0, 3).filter((lamp) => lamp.on).length} de 3</span>
         <span class="pill ${sim.lamps[3].on ? "on" : "off"}">Tecla 2 · ${sim.lamps.slice(3).filter((lamp) => lamp.on).length} de 3</span>`
      : `<span class="pill ${sim.lamps[0].on ? "on" : "off"}" id="pill-lamp">${sim.lamps[0].on ? "3 lámparas prendidas" : "Lámparas apagadas"}</span>`;
  pills.innerHTML = `<span class="pill ${state.breakerClosed ? "live" : ""}" id="pill-breaker">${
    state.breakerClosed ? "Breaker cerrado" : "Breaker abierto"
  }</span>${lampPills}`;

  const text = story(sim);
  const now = document.getElementById("now");
  now.textContent = text;
  now.className = "now " + (!state.breakerClosed ? "is-dead" : sim.anyOn ? "is-on" : "is-hot");
  document.getElementById("live").textContent = text;

  document.querySelectorAll(".cable").forEach((row) => {
    const wire = board.querySelector(`.wire[data-id="${row.dataset.wire}"]`);
    const connected = wire.classList.contains("hot") || wire.classList.contains("tied");
    row.classList.toggle("is-live", connected);
    row.classList.toggle("is-flow", wire.classList.contains("flow"));
    row.classList.toggle("is-pinned", state.pin === row.dataset.wire && state.tour === null);
    row.querySelector(".wstat").textContent = wireLabel(wire.dataset.kind, connected, wire.classList.contains("flow"));
  });

  const actions = document.getElementById("actions");
  if (state.circuit === "simple") {
    actions.innerHTML = `<button type="button" class="primary ${state.simple ? "on" : ""}" data-toggle="simple">${
      state.simple ? "Apagar las 3 lámparas" : "Prender las 3 lámparas"
    }</button><button type="button" class="ghost" data-breaker> ${state.breakerClosed ? "Abrir breaker" : "Cerrar breaker"}</button>`;
  } else if (state.circuit === "conmutacion") {
    actions.innerHTML = `<button type="button" class="primary" data-toggle="c1">Cambiar conmutador 1</button>
      <button type="button" class="primary" data-toggle="c2">Cambiar conmutador 2</button>
      <button type="button" class="ghost wide" data-breaker>${state.breakerClosed ? "Abrir breaker" : "Cerrar breaker"}</button>`;
  } else {
    actions.innerHTML = `<button type="button" class="primary ${state.d1 ? "on" : ""}" data-toggle="d1">${
      state.d1 ? "Apagar tecla 1" : "Prender tecla 1"
    }</button>
      <button type="button" class="primary ${state.d2 ? "on" : ""}" data-toggle="d2">${
        state.d2 ? "Apagar tecla 2" : "Prender tecla 2"
      }</button>
      <button type="button" class="ghost wide" data-breaker>${state.breakerClosed ? "Abrir breaker" : "Cerrar breaker"}</button>`;
  }

  const panel = document.getElementById("panel");
  panel.setAttribute("aria-pressed", String(state.breakerClosed));
  panel.setAttribute(
    "aria-label",
    state.breakerClosed ? "Breaker cerrado. Clic para cortar la alimentación." : "Breaker abierto. Clic para dar alimentación."
  );

  const steps = circuit.steps;
  const step = document.getElementById("step");
  const touring = state.tour !== null;
  step.hidden = !touring;
  document.getElementById("btn-tour").hidden = touring;
  if (touring) {
    const item = steps[state.tour];
    document.getElementById("step-kicker").textContent = `Paso ${state.tour + 1} de ${steps.length}`;
    document.getElementById("step-title").textContent = item.title;
    document.getElementById("step-body").textContent = stepBody(sim);
    document.getElementById("btn-prev").disabled = state.tour === 0;
    document.getElementById("btn-next").textContent = state.tour === steps.length - 1 ? "Listo" : "Siguiente";
  }
}

function toggle(id) {
  if (id === "simple") state.simple = !state.simple;
  if (id === "c1") state.c1 = state.c1 === 1 ? 2 : 1;
  if (id === "c2") state.c2 = state.c2 === 1 ? 2 : 1;
  if (id === "d1") state.d1 = !state.d1;
  if (id === "d2") state.d2 = !state.d2;
  render();
}

function toggleBreaker() {
  state.breakerClosed = !state.breakerClosed;
  render();
}

function selectCircuit(id) {
  if (window.Hogar && window.Hogar.active) window.Hogar.leave();
  if (!CIRCUITS[id]) return;
  if (id === state.circuit && !window.__leftHome) {
    drawBoard();
    render();
    return;
  }
  window.__leftHome = false;
  state = freshState(id);
  if (id !== "simple") {
    state.breakerClosed = true;
    state.simple = false;
    state.d1 = false;
    state.d2 = false;
    state.c1 = 1;
    state.c2 = 2;
  }
  drawBoard();
  render();
}

document.querySelectorAll(".circuit-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.dataset.circuit === "hogar") {
      if (window.Hogar) window.Hogar.enter();
      return;
    }
    selectCircuit(btn.dataset.circuit);
  });
});

board.addEventListener("click", (event) => {
  if (window.Hogar && window.Hogar.active) return;
  const sw = event.target.closest("[data-toggle]");
  if (sw) {
    toggle(sw.dataset.toggle);
    return;
  }
  if (event.target.closest("#panel")) toggleBreaker();
});

board.addEventListener("keydown", (event) => {
  if (window.Hogar && window.Hogar.active) return;
  if (event.key !== "Enter" && event.key !== " ") return;
  const sw = event.target.closest("[data-toggle]");
  if (sw) {
    event.preventDefault();
    toggle(sw.dataset.toggle);
    return;
  }
  if (event.target.closest("#panel")) {
    event.preventDefault();
    toggleBreaker();
  }
});

document.getElementById("actions").addEventListener("click", (event) => {
  const sw = event.target.closest("[data-toggle]");
  if (sw) toggle(sw.dataset.toggle);
  if (event.target.closest("[data-breaker]")) toggleBreaker();
});

document.getElementById("btn-tour").addEventListener("click", () => {
  state.tour = 0;
  state.pin = null;
  render();
});
document.getElementById("btn-prev").addEventListener("click", () => {
  if (state.tour > 0) state.tour -= 1;
  render();
});
document.getElementById("btn-next").addEventListener("click", () => {
  if (state.tour === null) return;
  if (state.tour < current().steps.length - 1) state.tour += 1;
  else state.tour = null;
  render();
});
document.getElementById("btn-close-tour").addEventListener("click", () => {
  state.tour = null;
  render();
});

window.addEventListener("keydown", (event) => {
  if (window.Hogar && window.Hogar.active) return;
  const tag = document.activeElement && document.activeElement.tagName;
  if (tag === "BUTTON" || tag === "INPUT" || tag === "TEXTAREA") return;
  if (event.key === "b" || event.key === "B") {
    toggleBreaker();
    return;
  }
  if (state.circuit === "simple" && event.code === "Space") {
    event.preventDefault();
    toggle("simple");
  }
  if (state.circuit !== "simple" && (event.key === "1" || event.key === "2")) {
    if (state.circuit === "conmutacion") toggle(event.key === "1" ? "c1" : "c2");
    else toggle(event.key === "1" ? "d1" : "d2");
  }
});

board.addEventListener("pointerover", (event) => {
  const host = event.target.closest("[data-tip]");
  if (!host) return;
  tip.textContent = host.dataset.tip;
  tip.classList.add("show");
});
board.addEventListener("pointermove", (event) => {
  if (!tip.classList.contains("show")) return;
  tip.style.left = Math.min(event.clientX + 14, window.innerWidth - 260) + "px";
  tip.style.top = Math.min(event.clientY + 16, window.innerHeight - 72) + "px";
});
board.addEventListener("pointerout", (event) => {
  const host = event.target.closest("[data-tip]");
  if (!host) return;
  if (event.relatedTarget && host.contains(event.relatedTarget)) return;
  tip.classList.remove("show");
});

drawBoard();
render();
