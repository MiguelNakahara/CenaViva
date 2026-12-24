// Dados mockados de eventos culturais.
// Estrutura pensada para refletir exatamente o que a API deve retornar —
// trocar a origem dos dados (ver services/eventosService.js) não deve exigir
// nenhuma mudança nos componentes que consomem esses objetos.

// Categorias disponíveis no filtro. Centralizadas aqui para reuso em
// FiltroEventos e em qualquer outro lugar que precise listar categorias.
export const CATEGORIES = [
  { id: 'musica', label: 'Música' },
  { id: 'teatro', label: 'Teatro' },
  { id: 'feira', label: 'Feira de arte' },
  { id: 'danca', label: 'Dança' },
  { id: 'literatura', label: 'Literatura' },
  { id: 'gastronomia', label: 'Gastronomia' },
];
export const CATEGORIAS = CATEGORIES;

function getRelativeDate(daysFromToday, time) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  const [hours, minutes] = time.split(':');
  date.setHours(Number(hours), Number(minutes), 0, 0);
  return date.toISOString();
}

export const MOCK_EVENTS = [
  {
    id: 'evt-001',
    titulo: 'Roda de samba na Vila Madalena',
    categoria: 'musica',
    dataHora: getRelativeDate(0, '19:30'),
    local: {
      nome: 'Bar do Zeca',
      cidade: 'São Paulo',
      bairro: 'Vila Madalena',
      lat: -23.5558,
      lng: -46.6896,
    },
    preco: { tipo: 'pago', valor: 25 },
    imagem: '/assets/eventos/roda-de-samba.jpg',
    artista: { id: 'art-010', nome: 'Grupo Raiz Paulista' },
    distanciaKm: 1.8,
  },
  {
    id: 'evt-002',
    titulo: 'Feira de artesanato e arte urbana',
    categoria: 'feira',
    dataHora: getRelativeDate(0, '10:00'),
    local: {
      nome: 'Praça Benedito Calixto',
      cidade: 'São Paulo',
      bairro: 'Pinheiros',
      lat: -23.5631,
      lng: -46.6878,
    },
    preco: { tipo: 'gratuito', valor: 0 },
    imagem: '/assets/eventos/feira-arte.jpg',
    artista: null,
    distanciaKm: 2.4,
  },
  {
    id: 'evt-003',
    titulo: 'Stand-up e poesia falada',
    categoria: 'teatro',
    dataHora: getRelativeDate(1, '20:00'),
    local: {
      nome: 'Teatro Imprensa',
      cidade: 'São Paulo',
      bairro: 'Bela Vista',
      lat: -23.5572,
      lng: -46.6498,
    },
    preco: { tipo: 'pago', valor: 40 },
    imagem: '/assets/eventos/standup-poesia.jpg',
    artista: { id: 'art-022', nome: 'Coletivo Voz Alta' },
    distanciaKm: 5.1,
  },
  {
    id: 'evt-004',
    titulo: 'Sarau literário e troca de livros',
    categoria: 'literatura',
    dataHora: getRelativeDate(2, '18:00'),
    local: {
      nome: 'Biblioteca Comunitária Mário de Andrade',
      cidade: 'São Paulo',
      bairro: 'Vila Mariana',
      lat: -23.5891,
      lng: -46.6354,
    },
    preco: { tipo: 'gratuito', valor: 0 },
    imagem: '/assets/eventos/sarau.jpg',
    artista: null,
    distanciaKm: 6.7,
  },
  {
    id: 'evt-005',
    titulo: 'Noite de forró pé de serra',
    categoria: 'musica',
    dataHora: getRelativeDate(0, '21:00'),
    local: {
      nome: 'Espaço Cultural Triângulo',
      cidade: 'São Paulo',
      bairro: 'Lapa',
      lat: -23.5275,
      lng: -46.7028,
    },
    preco: { tipo: 'pago', valor: 30 },
    imagem: '/assets/eventos/forro.jpg',
    artista: { id: 'art-031', nome: 'Trio Asa Branca' },
    distanciaKm: 3.9,
  },
  {
    id: 'evt-006',
    titulo: 'Espetáculo de dança contemporânea',
    categoria: 'danca',
    dataHora: getRelativeDate(3, '19:00'),
    local: {
      nome: 'Centro Cultural São Paulo',
      cidade: 'São Paulo',
      bairro: 'Paraíso',
      lat: -23.5754,
      lng: -46.6396,
    },
    preco: { tipo: 'pago', valor: 20 },
    imagem: '/assets/eventos/danca-contemporanea.jpg',
    artista: { id: 'art-044', nome: 'Núcleo Corpo Aberto' },
    distanciaKm: 4.3,
  },
  {
    id: 'evt-007',
    titulo: 'Festival gastronômico de rua',
    categoria: 'gastronomia',
    dataHora: getRelativeDate(1, '12:00'),
    local: {
      nome: 'Largo da Batata',
      cidade: 'São Paulo',
      bairro: 'Pinheiros',
      lat: -23.5670,
      lng: -46.6995,
    },
    preco: { tipo: 'gratuito', valor: 0 },
    imagem: '/assets/eventos/festival-gastronomico.jpg',
    artista: null,
    distanciaKm: 2.1,
  },
  {
    id: 'evt-008',
    titulo: 'Jazz instrumental ao vivo',
    categoria: 'musica',
    dataHora: getRelativeDate(4, '20:30'),
    local: {
      nome: 'Clube do Jazz',
      cidade: 'São Paulo',
      bairro: 'Itaim Bibi',
      lat: -23.5840,
      lng: -46.6780,
    },
    preco: { tipo: 'pago', valor: 60 },
    imagem: '/assets/eventos/jazz.jpg',
    artista: { id: 'art-052', nome: 'Trio Marcos Lima' },
    distanciaKm: 7.2,
  },
];

export const EVENTOS_MOCK = MOCK_EVENTS;