// Las categorías del póster de la Posada Primas 2026, más "Corazón de oro".
// El id es la llave con la que se guardan los votos: no lo cambies o se pierden.

export type Categoria = {
  id: string;
  nombre: string;
  descripcion: string;
  icono: string;
};

export const CATEGORIAS: Categoria[] = [
  {
    id: 'alma-fiesta',
    nombre: 'El alma de la fiesta',
    descripcion: 'Siempre pone el mejor ambiente y no deja que la fiesta se acabe.',
    icono: '👑',
  },
  {
    id: 'reina-chisme',
    nombre: 'La reina del chisme cito',
    descripcion: 'Siempre está al tanto de todo y hace la plática más divertida.',
    icono: '🎄',
  },
  {
    id: 'evolucion',
    nombre: 'Evolución del año',
    descripcion: 'Ha aprendido, crecido y se ha superado este año.',
    icono: '⛄',
  },
  {
    id: 'persona-refugio',
    nombre: 'La persona refugio',
    descripcion: 'Siempre está para apoyarte, escucha, abraza y te hace sentir en casa.',
    icono: '🎁',
  },
  {
    id: 'plot-twist',
    nombre: 'Plot twist 2026',
    descripcion: 'La sorpresa del año, la que nadie esperaba.',
    icono: '⭐',
  },
  {
    id: 'espontanea',
    nombre: 'La más espontánea',
    descripcion: 'Hace las cosas sin pensarlo y se lanza a la aventura.',
    icono: '☕',
  },
  {
    id: 'que-resuelve',
    nombre: 'La que resuelve',
    descripcion: 'Siempre encuentra una solución y saca las cosas adelante.',
    icono: '🎅',
  },
  {
    id: 'inspiradora',
    nombre: 'La más inspiradora',
    descripcion: 'Motiva, da buenos consejos y nos inspira a ser nuestra mejor versión.',
    icono: '💡',
  },
  {
    id: 'dupla',
    nombre: 'La dupla del año',
    descripcion: 'Juntas (o juntos) hacen la vida más divertida y son un equipo increíble.',
    icono: '🥂',
  },
  {
    id: 'comprometidos',
    nombre: 'Los más comprometidos',
    descripcion: 'Porque el amor (y el compromiso) se nota.',
    icono: '💍',
  },
  {
    id: 'personaje-revelacion',
    nombre: 'El personaje revelación',
    descripcion: 'Nos sorprendió con su talento, personalidad y gran energía.',
    icono: '🌟',
  },
  {
    id: 'corazon-de-oro',
    nombre: 'Corazón de oro',
    descripcion: 'Por su bondad y su gran corazón.',
    icono: '💛',
  },
];
