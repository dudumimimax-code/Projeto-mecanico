// Lista dos veículos do Oficina 3D.
// Todo veículo é colocado no mesmo "quadro": chão em y = 0, frente para z +, lado esquerdo em x +,
// meio do entre-eixos em z = 0. As peças de cada um são montadas em código (pecas*.js).
//
// tipo de mecânica:
//   'carro'  → pecas.js (motor transversal, tração dianteira), ajustado ao tamanho de cada carro
//   'picape' → pecas_picape.js (diesel longitudinal, chassi, 4x4, feixe de molas)
//   'moto'   → pecas_moto.js (motor de cada moto: 1 cilindro, V2 ou 4 cilindros)

const PACOTE = '../assets/modelos/pacote_carros.glb';
const CRED_PACOTE = '“Generic passenger car pack”, de Comrade1280 (Sketchfab, CC-BY 4.0)';

// Peças que já vêm no hatch baixado: ligamos pelo nome da malha.
function pecaDoHatch(nome) {
  const n = nome.toLowerCase().replace(/_/g, ' ');
  const lado = n.includes('left') ? 'esquerdo' : n.includes('right') ? 'direito' : null;
  const eixo = n.includes('back') ? 'traseiro' : 'dianteiro';
  if (n.includes('tire')) {
    const id = 'pneu_' + (eixo === 'dianteiro' ? 'd' : 't') + (lado === 'esquerdo' ? 'e' : 'd');
    return { id, base: 'pneu', lado: `${eixo} ${lado}`, pneu: true };
  }
  if (n.startsWith('front light') || n.startsWith('interior headlight') || n.startsWith('interior front light')) return { id: 'farois', base: 'farol' };
  if (n.startsWith('rear light') || n.startsWith('interior rear light') || n.startsWith('breaking rear light') || n.includes('reverse light') || n.includes('signal light') || n.includes('signallight')) return { id: 'lanternas', base: 'lanterna' };
  if (n.startsWith('windshield wiper')) return { id: 'palhetas', base: 'palheta' };
  if (n.startsWith('brake pedal')) return { id: 'pedal_freio', base: 'pedal_freio' };
  if (n.startsWith('clutch pedal')) return { id: 'pedal_embreagem', base: 'pedal_embreagem' };
  if (n.startsWith('hand brake')) return { id: 'freio_mao_alavanca', base: 'freio_mao' };
  if (n.startsWith('steering wheel')) return { id: 'volante', base: 'volante' };
  return null;
}

function classificarHatch(o) {
  if (o.name.startsWith('Circle')) return { tipo: 'ocultar' }; // disco de chão que veio junto
  let interior = false;
  for (let a = o.parent; a; a = a.parent) if (a.name === 'Car_Interior') interior = true;
  const peca = pecaDoHatch(o.name);
  if (peca) return { tipo: 'peca', peca, interior };
  const mat = (o.material.name || '').toLowerCase();
  if (/glass|window|windshield|mirror/.test(mat) && !/black/.test(mat)) return { tipo: 'vidro' };
  return { tipo: interior ? 'interior' : 'corpo' };
}

// carros do pacote: vidro some no raio-X, o resto vira "fantasma"
function classificarPacote(o) {
  if (o.userData.roda) return { tipo: 'peca', peca: o.userData.roda };
  if (/_Glass_/i.test(o.name)) return { tipo: 'vidro' };
  return { tipo: 'corpo' };
}

export const VEICULOS = {
  // ------------------------------------------------------------------ carros
  hatch: {
    nome: 'Hatch', grupo: 'Carros', artigo: 'do seu carro', mecanica: 'carro', interior: true,
    modelo: '../assets/modelos/hatch.glb',
    ajuste: { escala: 1, rotY: 0, centro: [0, -0.687, -0.0485] },
    medidas: { entreEixos: 2.313, bitola: 1.292, raio: 0.318 },
    classificar: classificarHatch,
    credito: '“Car Generic Hatchback GameReady with interior”, de Kinetic Vehicles (Sketchfab, licença Standard)',
  },
  sedan: {
    nome: 'Sedã', grupo: 'Carros', artigo: 'do seu carro', mecanica: 'carro',
    modelo: PACOTE, doPacote: 'Sedan_Body', inverter: true,
    classificar: classificarPacote, credito: CRED_PACOTE,
  },
  suv: {
    nome: 'SUV', grupo: 'Carros', artigo: 'do seu carro', mecanica: 'carro',
    modelo: PACOTE, doPacote: 'SUV_Body', inverter: true,
    classificar: classificarPacote, credito: CRED_PACOTE,
  },
  minivan: {
    nome: 'Minivan / utilitário', grupo: 'Carros', artigo: 'do seu carro', mecanica: 'carro',
    modelo: PACOTE, doPacote: 'minivan_body', inverter: false,
    classificar: classificarPacote, credito: CRED_PACOTE,
  },
  picape: {
    nome: 'Picape diesel 4x4', grupo: 'Carros', artigo: 'da sua picape', mecanica: 'picape',
    modelo: PACOTE, doPacote: 'Pickup_Body', inverter: false,
    classificar: classificarPacote, credito: CRED_PACOTE,
  },

  // ------------------------------------------------------------------ motos
  moto_street: {
    nome: 'Moto street 160 (tipo CG)', grupo: 'Motos', artigo: 'da sua moto', mecanica: 'moto', perfil: 'street',
    modelo: '../assets/modelos/moto_street.glb',
    // escaneamento 3D: veio de frente para z −, numa calçada. Giramos e tiramos o chão e o meio-fio.
    ajuste: { escala: 4.8, rotY: Math.PI, centro: [-0.067, 0.004, 0.025] },
    recortar: (p) => p.y < 0.0085 || (p.x > -0.012 && p.y < 0.042) || (p.y < 0.045 && p.x < -0.13)
      || (p.y < 0.03 && (p.z < -0.178 || p.z > 0.228 || (p.z > -0.055 && p.z < 0.105))), // sobras da calçada fora dos pneus
    medidas: { entreEixos: 1.373, raio: 0.278 },
    classificar: () => ({ tipo: 'corpo' }),
    credito: '“MOTOLAND Motorcycle”, de Neo_minigan (Sketchfab, CC-BY 4.0)',
  },
  moto_naked: {
    nome: 'Moto naked V2', grupo: 'Motos', artigo: 'da sua moto', mecanica: 'moto', perfil: 'naked',
    modelo: '../assets/modelos/moto_naked.glb',
    ajuste: { escala: 0.736, rotY: 0, centro: [0, -0.357, 0.173] },
    medidas: { entreEixos: 1.383, raio: 0.3 },
    classificar: (o) => {
      const n = o.name.toLowerCase();
      if (n.includes('pneu')) return { tipo: 'peca', peca: { id: 'pneus', base: 'pneu_moto', lado: 'dianteiro e traseiro', pneu: true } };
      if (n.includes('farol')) return { tipo: 'peca', peca: { id: 'farol', base: 'farol' } };
      if (n.includes('luzes')) return { tipo: 'peca', peca: { id: 'lanterna', base: 'lanterna' } };
      return { tipo: 'corpo' };
    },
    credito: '“Motorcycle”, de eriklys (Sketchfab, CC-BY 4.0)',
  },
  moto_esportiva: {
    nome: 'Moto esportiva carenada 600', grupo: 'Motos', artigo: 'da sua moto', mecanica: 'moto', perfil: 'esportiva',
    modelo: '../assets/modelos/moto_esportiva.glb',
    // veio com a frente para x +: giramos 90°
    ajuste: { escala: 1, rotY: -Math.PI / 2, centro: [0.0075, -0.011, 0] },
    medidas: { entreEixos: 1.399, raio: 0.31 },
    classificar: (o) => {
      const m = (o.material.name || '').toLowerCase();
      if (m.includes('fronttyre')) return { tipo: 'peca', peca: { id: 'pneu_d', base: 'pneu_moto', lado: 'dianteiro', pneu: true } };
      if (m.includes('backtyre')) return { tipo: 'peca', peca: { id: 'pneu_t', base: 'pneu_moto', lado: 'traseiro', pneu: true } };
      if (m.includes('light516')) return { tipo: 'peca', peca: { id: 'farol', base: 'farol' } };
      if (m.includes('glass') || m.includes('mirrorview')) return { tipo: 'vidro' };
      return { tipo: 'corpo' };
    },
    credito: '“2017 SUZUKI GSX-R 600”, de dragos12_ (Sketchfab, CC-BY 4.0)',
  },
};

export const PADRAO = 'hatch';
