// Peças das motos, feitas em código. Uma base comum (balança, bengalas, kit relação, freios, elétrica)
// e o motor de cada moto: 1 cilindro arrefecido a ar (street tipo CG), V2 com radiador (naked)
// e 4 cilindros em linha com radiador (esportiva carenada).
// Quadro padrão: chão em y = 0, frente em z +, esquerda em x +. Medidas tiradas de cada modelo.
import * as THREE from 'three';
import { MAT, v, malha, caixa, cilindro, tubo, mola, correia, texturaColmeia } from './geo.js';

const PERFIS = {
  street: {
    motor: 'mono', rodaD: [0.6865, 0.278], rodaT: [-0.6865, 0.278], cabeca: [0.41, 0.95], pivo: [-0.23, 0.47],
    carter: { c: [0.05, 0.42], tam: [0.22, 0.2, 0.36] }, garfoX: 0.085, discoD: 0.12, freioT: 'tambor', amortecedor: 'duplo',
    radiador: false, pneusEmCodigo: true, guidao: 'alto', banco: -0.25,
  },
  naked: {
    motor: 'v2', rodaD: [0.6915, 0.3], rodaT: [-0.6915, 0.3], cabeca: [0.4, 1.02], pivo: [-0.28, 0.46],
    carter: { c: [0.0, 0.42], tam: [0.24, 0.2, 0.4] }, garfoX: 0.095, discoD: 0.15, freioT: 'disco', amortecedor: 'mono',
    radiador: true, guidao: 'alto', banco: -0.32,
  },
  esportiva: {
    motor: '4cil', rodaD: [0.6995, 0.31], rodaT: [-0.6995, 0.364], cabeca: [0.5, 0.95], pivo: [-0.28, 0.48],
    carter: { c: [0.02, 0.43], tam: [0.4, 0.2, 0.38] }, garfoX: 0.1, discoD: 0.155, discoDuplo: true, freioT: 'disco', amortecedor: 'mono',
    radiador: true, invertido: true, guidao: 'semiguidao', banco: -0.35,
  },
};

const EX = v(1, 0, 0);
const molaLaranja = new THREE.MeshStandardMaterial({ color: 0xd98a1e, metalness: 0.4, roughness: 0.45 });
const dourado = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.9, roughness: 0.25 });
const pintado = new THREE.MeshStandardMaterial({ color: 0x26292e, metalness: 0.5, roughness: 0.5 });
const aletas = new THREE.MeshStandardMaterial({ color: 0x8c9096, metalness: 0.8, roughness: 0.45 });

let P = PERFIS.street;

// disco de moto: fino, com furos sugeridos por anéis e uma aranha no meio
function discoMoto(c, raio, g) {
  const anel = malha(new THREE.RingGeometry(raio * 0.62, raio, 48), MAT.disco);
  anel.material = MAT.disco.clone();
  anel.material.side = THREE.DoubleSide;
  anel.position.copy(c);
  anel.rotation.y = Math.PI / 2;
  g.add(anel);
  g.add(cilindro(c.clone().add(v(-0.003, 0, 0)), c.clone().add(v(0.003, 0, 0)), raio, MAT.disco, 48, raio, true));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(cilindro(c.clone().add(v(0, Math.sin(a) * 0.035, Math.cos(a) * 0.035)), c.clone().add(v(0, Math.sin(a) * raio * 0.64, Math.cos(a) * raio * 0.64)), 0.007, MAT.aluminio, 8));
  }
}

// cilindro com aletas de arrefecimento a ar, ao longo de uma direção
function cilindroAletado(base, dir, comp, raio, g, aleta = true) {
  const topo = base.clone().addScaledVector(dir, comp);
  g.add(cilindro(base, topo, raio, MAT.aluminio, 24));
  if (!aleta) return;
  const n = Math.round(comp / 0.018);
  for (let i = 1; i < n; i++) {
    const p = base.clone().addScaledVector(dir, (i / n) * comp);
    const a = malha(new THREE.BoxGeometry(raio * 2.6, 0.004, raio * 2.4), aletas);
    a.position.copy(p);
    a.quaternion.setFromUnitVectors(v(0, 1, 0), dir);
    g.add(a);
  }
}

export function montarPecas(cfg) {
  P = PERFIS[cfg.perfil] || PERFIS.street;
  const pecas = [];
  const peca = (id, base, lado, construir, extra = {}) => {
    const g = new THREE.Group();
    g.name = id;
    construir(g);
    g.userData.peca = { id, base, lado: lado || null };
    Object.assign(g.userData, extra);
    pecas.push(g);
    return g;
  };

  const A = v(0, P.rodaD[1], P.rodaD[0]);     // eixo da roda da frente
  const T = v(0, P.rodaT[1], P.rodaT[0]);     // eixo da roda de trás
  const H = v(0, P.cabeca[1], P.cabeca[0]);   // caixa de direção (cabeça do quadro)
  const S = v(0, P.pivo[1], P.pivo[0]);       // pivô da balança
  const C = v(0, P.carter.c[1], P.carter.c[0]);
  const [cw, ch, cl] = P.carter.tam;
  const garfo = A.clone().sub(H).normalize(); // direção do garfo, para baixo e para a frente
  const cima = garfo.clone().negate();

  // =====================================================================
  // MOTOR
  // =====================================================================
  const cabecotes = []; // { topo, dir, x } para velas, escape e admissão
  if (P.motor === 'mono') {
    peca('motor', 'motor_mono', null, (g) => {
      g.add(caixa(C, [cw, ch, cl], MAT.aluminio, 0.04));
      const base = v(0, C.y + ch / 2 - 0.02, C.z + 0.12);
      const dir = v(0, Math.cos(0.35), Math.sin(0.35));
      cilindroAletado(base, dir, 0.17, 0.05, g);
      const cab = base.clone().addScaledVector(dir, 0.21);
      g.add(caixa(cab, [0.13, 0.08, 0.13], MAT.aluminio, 0.02));
      for (let i = 0; i < 3; i++) g.add(caixa(cab.clone().add(v(0, -0.02 + i * 0.02, 0)), [0.16, 0.004, 0.15], aletas, 0.001));
      g.add(caixa(cab.clone().addScaledVector(dir, 0.06), [0.1, 0.04, 0.1], MAT.aluminio, 0.015)); // tampa de válvulas
      cabecotes.push({ topo: cab, dir, x: 0 });
    });
  } else if (P.motor === 'v2') {
    peca('motor', 'motor_v2', null, (g) => {
      g.add(caixa(C, [cw, ch, cl], pintado, 0.04));
      for (const [dz, ang] of [[0.1, 0.6], [-0.08, -0.6]]) {
        const base = v(0, C.y + ch / 2 - 0.02, C.z + dz);
        const dir = v(0, Math.cos(ang), Math.sin(ang));
        cilindroAletado(base, dir, 0.17, 0.055, g, false);
        g.add(cilindro(base, base.clone().addScaledVector(dir, 0.17), 0.065, pintado, 24)); // camisa d'água
        const cab = base.clone().addScaledVector(dir, 0.22);
        const tampa = caixa(cab, [0.15, 0.07, 0.15], MAT.aluminio, 0.025);
        tampa.quaternion.setFromUnitVectors(v(0, 1, 0), dir);
        g.add(tampa);
        cabecotes.push({ topo: cab, dir, x: 0 });
      }
    });
  } else {
    peca('motor', 'motor_4cil', null, (g) => {
      g.add(caixa(C, [cw, ch, cl], pintado, 0.04));
      const dir = v(0, Math.cos(0.5), Math.sin(0.5));
      const base = v(0, C.y + ch / 2 - 0.02, C.z + 0.1);
      const bloco = caixa(base.clone().addScaledVector(dir, 0.09), [0.36, 0.18, 0.14], pintado, 0.02);
      bloco.quaternion.setFromUnitVectors(v(0, 1, 0), dir);
      g.add(bloco);
      const cab = base.clone().addScaledVector(dir, 0.22);
      const cabecote = caixa(cab, [0.36, 0.08, 0.15], MAT.aluminio, 0.02);
      cabecote.quaternion.setFromUnitVectors(v(0, 1, 0), dir);
      g.add(cabecote);
      const tampa = caixa(cab.clone().addScaledVector(dir, 0.055), [0.32, 0.035, 0.12], MAT.plasticoCinza, 0.015);
      tampa.quaternion.setFromUnitVectors(v(0, 1, 0), dir);
      g.add(tampa);
      for (const x of [-0.135, -0.045, 0.045, 0.135]) cabecotes.push({ topo: cab.clone().setX(x), dir, x });
    });
  }

  peca('velas', 'vela_moto', null, (g) => {
    for (const c of cabecotes) {
      const p = c.topo.clone().addScaledVector(c.dir, P.motor === '4cil' ? 0.07 : 0.04);
      if (P.motor === '4cil') {
        g.add(cilindro(p, p.clone().addScaledVector(c.dir, 0.05), 0.012, MAT.plastico, 12)); // bobina no cachimbo
      } else {
        const lado = p.clone().add(v(0.075, 0, 0));
        g.add(cilindro(lado, lado.clone().add(v(0.03, 0.01, 0)), 0.014, MAT.plastico, 12)); // cachimbo
        g.add(tubo([lado.clone().add(v(0.03, 0.01, 0)), lado.clone().add(v(0.05, 0.08, -0.05)), v(0.04, 0.78, C.z + 0.05)], 0.005, MAT.plastico, 24));
      }
    }
    if (P.motor !== '4cil') g.add(caixa(v(0.04, 0.79, C.z + 0.05), [0.04, 0.05, 0.07], MAT.plastico, 0.008)); // bobina
  });

  peca('injecao', 'injecao_moto', null, (g) => {
    if (P.motor === '4cil') {
      for (const c of cabecotes) {
        const a = c.topo.clone().add(v(0, 0.01, -0.09));
        g.add(cilindro(a, a.clone().add(v(0, 0.06, -0.06)), 0.02, MAT.aluminio, 16));
      }
      g.add(cilindro(v(-0.19, 0.79, C.z + 0.13), v(0.19, 0.79, C.z + 0.13), 0.008, MAT.aco, 10)); // flauta
    } else if (P.motor === 'v2') {
      const a = v(0, C.y + 0.32, C.z + 0.02);
      g.add(cilindro(a, a.clone().add(v(0, 0.1, 0)), 0.026, MAT.aluminio, 20));
      g.add(caixa(a.clone().add(v(0.035, 0.05, 0)), [0.02, 0.03, 0.03], MAT.plastico, 0.004));
    } else {
      const a = cabecotes[0].topo.clone().add(v(0, -0.01, -0.08));
      g.add(cilindro(a, a.clone().add(v(0, 0.0, -0.1)), 0.022, MAT.aluminio, 20));
      g.add(cilindro(a.clone().add(v(0, 0.022, -0.05)), a.clone().add(v(0, 0.05, -0.05)), 0.007, MAT.plastico, 10)); // bico
    }
  });

  peca('filtro_ar', 'filtro_ar_moto', null, (g) => {
    if (P.motor === 'mono') {
      g.add(caixa(v(0, 0.66, C.z - 0.16), [0.16, 0.13, 0.15], MAT.plastico, 0.03));
      g.add(tubo([v(0, 0.66, C.z - 0.08), v(0, 0.68, C.z + 0.0), cabecotes[0].topo.clone().add(v(0, -0.01, -0.18))], 0.025, MAT.borracha, 24));
    } else {
      g.add(caixa(v(0, 0.84, C.z + 0.04), [0.22, 0.09, 0.26], MAT.plastico, 0.03));
    }
  });

  peca('oleo', 'oleo_moto', null, (g) => {
    g.add(cilindro(v(0, C.y - ch / 2, C.z - 0.05), v(0, C.y - ch / 2 - 0.012, C.z - 0.05), 0.012, MAT.aco, 8)); // bujão
    if (P.motor === 'mono') {
      g.add(cilindro(v(-cw / 2 - 0.035, C.y + 0.08, C.z - 0.1), v(-cw / 2 - 0.035, C.y + 0.12, C.z - 0.1), 0.012, MAT.amarelo, 12)); // tampa com vareta
    } else {
      g.add(cilindro(v(0.04, C.y - 0.05, C.z + cl / 2), v(0.04, C.y - 0.05, C.z + cl / 2 + 0.07), 0.035, MAT.laranja, 20)); // filtro
    }
  });

  peca('embreagem', 'embreagem_moto', null, (g) => {
    const c = v(-cw / 2, C.y + 0.01, C.z - 0.03);
    g.add(cilindro(c, c.clone().add(v(-0.035, 0, 0)), 0.085, MAT.aluminio, 32));
    g.add(cilindro(c.clone().add(v(-0.035, 0, 0)), c.clone().add(v(-0.045, 0, 0)), 0.05, MAT.aluminio, 24));
  });

  peca('estator', 'estator', null, (g) => {
    const c = v(cw / 2, C.y + 0.0, C.z + 0.04);
    g.add(cilindro(c, c.clone().add(v(0.035, 0, 0)), 0.075, P.motor === 'mono' ? MAT.aluminio : pintado, 32));
  });

  peca('partida', 'partida_moto', null, (g) => {
    const c = v(0, C.y + ch / 2 + 0.03, C.z - (P.motor === 'v2' ? -0.01 : 0.06));
    g.add(cilindro(c.clone().add(v(-0.06, 0, 0)), c.clone().add(v(0.06, 0, 0)), 0.032, MAT.ferro, 20));
  });

  if (P.radiador) {
    peca('radiador', 'radiador_moto', null, (g) => {
      const mat = new THREE.MeshStandardMaterial({ map: texturaColmeia(), metalness: 0.6, roughness: 0.45 });
      const z = P.motor === 'v2' ? 0.37 : 0.4, alt = P.motor === 'v2' ? 0.24 : 0.3, larg = P.motor === 'v2' ? 0.3 : 0.38;
      const r = caixa(v(0, 0.6, z), [larg, alt, 0.035], mat, 0.004);
      r.rotation.x = -0.25;
      g.add(r);
      for (const s of [1, -1]) g.add(caixa(v(s * (larg / 2 + 0.015), 0.6, z), [0.03, alt + 0.02, 0.05], MAT.plastico, 0.006));
      g.add(tubo([v(-larg / 2, 0.68, z), v(-0.08, 0.66, z - 0.1), v(0, C.y + 0.2, C.z + 0.15)], 0.014, MAT.borracha, 24));
      g.add(tubo([v(larg / 2, 0.5, z), v(0.1, 0.42, z - 0.12), v(cw / 2, C.y, C.z + 0.15)], 0.014, MAT.borracha, 24));
      g.add(caixa(v(-0.1, 0.42, z - 0.08), [0.04, 0.08, 0.06], MAT.reservatorio, 0.01)); // reservatório
    });
  }

  peca('escape', 'escape_moto', null, (g) => {
    if (P.motor === 'mono') {
      const p = cabecotes[0].topo.clone().add(v(-0.02, -0.03, 0.06));
      g.add(tubo([p, v(-0.05, 0.45, p.z + 0.05), v(-0.08, 0.24, C.z + 0.18), v(-0.1, 0.2, C.z), v(-0.13, 0.25, S.z + 0.05)], 0.02, MAT.escapeQuente, 64));
      g.add(cilindro(v(-0.14, 0.26, S.z + 0.03), v(-0.15, 0.42, S.z - 0.4), 0.05, MAT.escape, 28, 0.045));
      g.add(cilindro(v(-0.15, 0.42, S.z - 0.4), v(-0.151, 0.425, S.z - 0.43), 0.02, MAT.cromado, 16));
      g.add(caixa(v(-0.19, 0.33, S.z - 0.18), [0.012, 0.08, 0.28], MAT.plastico, 0.006)); // protetor de calor
    } else if (P.motor === 'v2') {
      const f = cabecotes[0].topo.clone().add(v(0, -0.02, 0.07)), t = cabecotes[1].topo.clone().add(v(0, -0.02, -0.07));
      g.add(tubo([f, v(-0.03, 0.48, f.z + 0.06), v(-0.05, 0.2, C.z + 0.2), v(-0.06, 0.16, C.z - 0.05)], 0.022, MAT.escapeQuente, 64));
      g.add(tubo([t, v(-0.06, 0.5, t.z - 0.04), v(-0.08, 0.28, C.z - 0.18), v(-0.06, 0.18, C.z - 0.08)], 0.022, MAT.escapeQuente, 64));
      g.add(cilindro(v(-0.07, 0.17, C.z - 0.08), v(-0.14, 0.26, S.z - 0.16), 0.06, MAT.escape, 28, 0.04));
    } else {
      for (const c of cabecotes) {
        const p = c.topo.clone().add(v(0, -0.04, 0.08));
        g.add(tubo([p, v(c.x * 0.9, 0.5, p.z + 0.08), v(c.x * 0.6, 0.22, C.z + 0.24), v(c.x * 0.2, 0.16, C.z + 0.05), v(-0.03, 0.16, C.z - 0.05)], 0.017, MAT.escapeQuente, 48));
      }
      g.add(tubo([v(-0.03, 0.16, C.z - 0.05), v(-0.1, 0.22, C.z - 0.25), v(-0.17, 0.4, S.z - 0.2)], 0.032, MAT.escape, 32));
      g.add(cilindro(v(-0.18, 0.43, S.z - 0.2), v(-0.23, 0.62, S.z - 0.58), 0.065, MAT.escape, 28, 0.055));
    }
  });

  // =====================================================================
  // ELÉTRICA E COMBUSTÍVEL
  // =====================================================================
  peca('bateria', 'bateria_moto', null, (g) => {
    g.add(caixa(v(0, 0.68, P.banco), [0.08, 0.1, 0.13], MAT.bateria, 0.008));
    g.add(caixa(v(0, 0.735, P.banco), [0.08, 0.01, 0.13], MAT.bateriaTopo, 0.003));
  });
  peca('regulador', 'regulador_retificador', null, (g) => {
    const c = v(-0.085, 0.64, P.banco - 0.1);
    g.add(caixa(c, [0.012, 0.06, 0.08], MAT.aluminio, 0.003));
    for (let i = 0; i < 5; i++) g.add(caixa(c.clone().add(v(-0.01, 0, -0.03 + i * 0.015)), [0.012, 0.055, 0.003], aletas, 0.001));
  });
  peca('bomba_combustivel', 'bomba_combustivel_moto', null, (g) => {
    const z = P.motor === 'mono' ? 0.12 : -0.08;
    g.add(cilindro(v(0, 0.8, z), v(0, 0.86, z), 0.04, MAT.plastico, 20));
    g.add(tubo([v(0, 0.8, z), v(0.04, 0.76, z - 0.03), cabecotes[0].topo.clone().add(v(0.03, 0.03, -0.1))], 0.004, MAT.borracha, 24));
  });

  // =====================================================================
  // DIREÇÃO E SUSPENSÃO DIANTEIRA
  // =====================================================================
  const topoGarfo = H.clone().addScaledVector(cima, 0.07);
  const mesaBaixo = H.clone().addScaledVector(garfo, 0.12);
  peca('caixa_direcao', 'caixa_direcao_moto', null, (g) => {
    g.add(cilindro(topoGarfo, mesaBaixo, 0.024, MAT.aco, 18));
    for (const p of [topoGarfo, mesaBaixo]) {
      const mesa = caixa(p, [P.garfoX * 2 + 0.07, 0.025, 0.07], MAT.aluminio, 0.01);
      mesa.quaternion.setFromUnitVectors(v(0, 1, 0), cima);
      g.add(mesa);
    }
    // guidão
    if (P.guidao === 'alto') {
      g.add(tubo([v(0.36, H.y + 0.14, H.z - 0.1), v(0.15, H.y + 0.1, H.z - 0.06), v(0, H.y + 0.09, H.z - 0.04), v(-0.15, H.y + 0.1, H.z - 0.06), v(-0.36, H.y + 0.14, H.z - 0.1)], 0.011, MAT.aco, 48));
    } else {
      for (const s of [1, -1]) g.add(cilindro(v(s * P.garfoX, topoGarfo.y - 0.04, topoGarfo.z + 0.02), v(s * 0.33, topoGarfo.y - 0.07, topoGarfo.z - 0.12), 0.011, MAT.aco, 12));
    }
  });
  for (const [s, sufixo, nome] of [[1, 'e', 'esquerda'], [-1, 'd', 'direita']]) {
    peca('bengala_' + sufixo, 'bengala', nome, (g) => {
      const topo = topoGarfo.clone().setX(s * P.garfoX);
      const eixo = A.clone().setX(s * P.garfoX);
      const meio = eixo.clone().addScaledVector(cima, 0.34);
      if (P.invertido) {
        g.add(cilindro(topo, meio, 0.03, MAT.ferro, 20));
        g.add(cilindro(meio.clone().addScaledVector(cima, 0.03), eixo, 0.02, dourado, 20));
        g.add(cilindro(meio, meio.clone().addScaledVector(garfo, 0.012), 0.032, MAT.borracha, 20)); // retentor
      } else {
        g.add(cilindro(topo, meio, 0.019, MAT.cromado, 20));
        g.add(cilindro(meio.clone().addScaledVector(cima, 0.01), eixo, 0.026, MAT.aluminio, 20));
        g.add(cilindro(meio, meio.clone().addScaledVector(cima, 0.012), 0.027, MAT.borracha, 20)); // retentor
      }
      g.add(cilindro(eixo, eixo.clone().add(v(-s * 0.02, 0, 0)), 0.022, MAT.aluminio, 16));
    });
  }

  // =====================================================================
  // FREIOS
  // =====================================================================
  const lados = P.discoDuplo ? [[1, 'e', 'dianteiro esquerdo'], [-1, 'd', 'dianteiro direito']] : [[1, '', 'dianteiro']];
  for (const [s, sufixo, nome] of lados) {
    peca('freio_d' + (sufixo ? '_' + sufixo : ''), 'freio_disco_moto', nome, (g) => {
      const xd = s * (P.garfoX - 0.035);
      discoMoto(A.clone().setX(xd), P.discoD, g);
      const c = v(s * (P.garfoX - 0.02), A.y + P.discoD * 0.45, A.z - P.discoD * 0.78);
      g.add(caixa(c, [0.045, 0.1, 0.05], P.motor === '4cil' ? dourado : MAT.pinca, 0.012));
      g.add(tubo([c.clone().add(v(0, 0.05, 0)), H.clone().add(v(s * 0.06, 0.0, 0.02)), v(-0.25, H.y + 0.12, H.z - 0.08)], 0.005, MAT.plastico, 48));
    });
  }
  if (P.freioT === 'disco') {
    peca('freio_t', 'freio_disco_moto', 'traseiro', (g) => {
      discoMoto(T.clone().setX(-0.085), 0.11, g);
      const c = v(-0.09, T.y - 0.07, T.z + 0.07);
      g.add(caixa(c, [0.04, 0.06, 0.07], MAT.pinca, 0.01));
      g.add(tubo([c, v(-0.12, 0.3, S.z - 0.1), v(-0.12, 0.34, S.z + 0.05)], 0.005, MAT.plastico, 32));
      g.add(cilindro(v(-0.12, 0.3, S.z + 0.05), v(-0.12, 0.38, S.z + 0.06), 0.012, MAT.aluminio, 12)); // cilindro mestre
    });
  } else {
    peca('freio_t', 'freio_tambor_moto', 'traseiro', (g) => {
      g.add(cilindro(T.clone().setX(-0.03), T.clone().setX(-0.085), 0.075, MAT.aluminio, 32));
      g.add(cilindro(T.clone().setX(-0.085), T.clone().setX(-0.092), 0.06, MAT.aco, 24));
      const braco = T.clone().add(v(-0.095, 0.05, 0.03));
      g.add(cilindro(T.clone().setX(-0.095), braco, 0.008, MAT.aco, 8));
      g.add(cilindro(braco, v(-0.1, 0.3, S.z + 0.02), 0.004, MAT.aco, 8)); // vareta até o pedal
    });
  }
  peca('manete_freio', 'cilindro_mestre_moto', null, (g) => {
    const c = v(-0.25, H.y + 0.13, H.z - 0.08);
    g.add(caixa(c, [0.05, 0.035, 0.04], MAT.plastico, 0.008));
    g.add(caixa(c.clone().add(v(0, 0.03, 0)), [0.04, 0.025, 0.035], MAT.reservatorio, 0.008));
    g.add(cilindro(c.clone().add(v(-0.03, -0.01, 0.0)), c.clone().add(v(-0.13, -0.01, 0.06)), 0.006, MAT.aluminio, 8)); // manete
  });

  // =====================================================================
  // TRANSMISSÃO E SUSPENSÃO TRASEIRA
  // =====================================================================
  const pinhao = v(0.11, S.y - 0.01, S.z + 0.08);
  peca('kit_relacao', 'kit_relacao', null, (g) => {
    const rCoroa = P.motor === 'mono' ? 0.105 : 0.095;
    // coroa (com furos de alívio) e pinhão
    g.add(cilindro(T.clone().setX(0.105), T.clone().setX(0.115), rCoroa, MAT.aluminio, 40));
    g.add(cilindro(pinhao.clone().setX(0.105), pinhao.clone().setX(0.115), 0.035, MAT.aco, 20));
    const c = correia(0.11, [[pinhao.y, pinhao.z, 0.035], [T.y, T.z, rCoroa]], 0.006, MAT.aco);
    c.scale.set(2.2, 1, 1);
    c.position.x = 0.11 * (1 - 2.2);
    g.add(c);
    g.add(caixa(v(0.13, (pinhao.y + T.y) / 2 + 0.06, (pinhao.z + T.z) / 2), [0.006, 0.03, Math.abs(pinhao.z - T.z) * 0.55], MAT.plastico, 0.004)); // protetor
  });
  peca('balanca', 'balanca', null, (g) => {
    for (const s of [1, -1]) {
      const de = S.clone().setX(s * 0.1), ate = T.clone().setX(s * 0.095);
      const d = ate.clone().sub(de);
      const braco = malha(new THREE.BoxGeometry(0.03, 0.06, d.length()), P.motor === 'mono' ? pintado : MAT.aluminio);
      braco.position.copy(de).addScaledVector(d, 0.5);
      braco.quaternion.setFromUnitVectors(v(0, 0, 1), d.normalize());
      g.add(braco);
      g.add(caixa(ate.clone().add(v(0, 0, 0.02)), [0.035, 0.035, 0.06], MAT.aluminio, 0.005)); // esticador
    }
    g.add(cilindro(S.clone().setX(-0.11), S.clone().setX(0.11), 0.018, MAT.aco, 14)); // eixo do pivô
    g.add(cilindro(T.clone().setX(-0.12), T.clone().setX(0.12), 0.01, MAT.aco, 10)); // eixo da roda
    const cruz = S.clone().lerp(T, 0.25);
    g.add(cilindro(cruz.clone().setX(-0.1), cruz.clone().setX(0.1), 0.016, P.motor === 'mono' ? pintado : MAT.aluminio, 12));
  });
  if (P.amortecedor === 'duplo') {
    for (const [s, sufixo, nome] of [[1, 'e', 'esquerdo'], [-1, 'd', 'direito']]) {
      peca('amortecedor_' + sufixo, 'amortecedor_moto', nome, (g) => {
        const a = v(s * 0.115, T.y + 0.05, T.z + 0.08), b = v(s * 0.11, 0.8, T.z + 0.26);
        g.add(cilindro(a, a.clone().lerp(b, 0.55), 0.018, MAT.aco, 16));
        g.add(mola(a.clone().lerp(b, 0.12), a.clone().lerp(b, 0.85), 0.03, 0.005, 9, MAT.mola));
        for (const p of [a, b]) g.add(cilindro(p.clone().add(v(-0.012, 0, 0)), p.clone().add(v(0.012, 0, 0)), 0.014, MAT.borracha, 12));
      });
    }
  } else {
    peca('amortecedor', 'amortecedor_moto', 'monoamortecedor', (g) => {
      const a = S.clone().lerp(T, 0.2).add(v(0, -0.03, 0)), b = v(0, S.y + 0.2, S.z + 0.07);
      g.add(cilindro(a, a.clone().lerp(b, 0.6), 0.02, MAT.aco, 16));
      g.add(cilindro(b, b.clone().lerp(a, 0.25), 0.032, MAT.aluminio, 16)); // reservatório
      g.add(mola(a.clone().lerp(b, 0.12), a.clone().lerp(b, 0.75), 0.034, 0.006, 6, P.motor === 'v2' ? molaLaranja : MAT.mola));
    });
  }
  peca('cabos', 'cabos_moto', null, (g) => {
    // acelerador (manopla direita) e embreagem (manete esquerda até a tampa da direita)
    g.add(tubo([v(-0.3, H.y + 0.13, H.z - 0.1), v(-0.12, H.y + 0.02, H.z - 0.12), v(-0.04, 0.82, C.z + 0.1), cabecotes[0].topo.clone().add(v(-0.03, 0.0, -0.1))], 0.004, MAT.plastico, 48));
    g.add(tubo([v(0.3, H.y + 0.13, H.z - 0.1), v(0.12, H.y + 0.0, H.z - 0.05), v(0.08, 0.55, H.z - 0.2), v(-0.02, C.y + 0.12, C.z + cl / 2), v(-cw / 2 - 0.03, C.y + 0.06, C.z)], 0.004, MAT.plastico, 64));
  });

  // =====================================================================
  // PNEUS EM CÓDIGO (para o escaneamento, que é uma peça só)
  // =====================================================================
  if (P.pneusEmCodigo) {
    for (const [id, c, larg, lado] of [['pneu_d', A, 0.04, 'dianteiro'], ['pneu_t', T, 0.05, 'traseiro']]) {
      peca(id, 'pneu_moto', lado, (g) => {
        const raio = c.y - larg;
        const pneu = malha(new THREE.TorusGeometry(raio, larg, 16, 64), MAT.borracha);
        pneu.position.copy(c);
        pneu.rotation.y = Math.PI / 2;
        g.add(pneu);
        const aro = malha(new THREE.TorusGeometry(raio - larg * 0.9, 0.008, 8, 64), MAT.aluminio);
        aro.position.copy(c);
        aro.rotation.y = Math.PI / 2;
        g.add(aro);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          g.add(cilindro(c.clone().add(v(0, Math.sin(a) * 0.04, Math.cos(a) * 0.04)), c.clone().add(v(0, Math.sin(a + 0.2) * (raio - larg), Math.cos(a + 0.2) * (raio - larg))), 0.01, MAT.aluminio, 8));
        }
        g.add(cilindro(c.clone().add(v(-0.04, 0, 0)), c.clone().add(v(0.04, 0, 0)), 0.04, MAT.aluminio, 20)); // cubo
      }, { pneu: true });
    }
  }

  return pecas;
}

// Vista explodida: cada peça sai para o lado em que está; as do meio sobem um pouco.
export function explodir(c) {
  const C = new THREE.Vector3(0, P.carter.c[1], P.carter.c[0]);
  const lado = Math.abs(c.x) < 0.03 ? 0 : Math.sign(c.x);
  return new THREE.Vector3(lado * 0.22 + c.x * 1.2, (c.y - C.y) * 0.35 + (lado ? 0.02 : 0.1), (c.z - C.z) * 0.3);
}
