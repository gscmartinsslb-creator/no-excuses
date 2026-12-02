/** Minúsculas, sem acentos e sem espaços nas pontas: para pesquisar sem ligar a acentos nem a maiúsculas. */
export const normalizar = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
