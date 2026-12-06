import { COR } from '../components/TutoriaUI';

const VISUAL_AREAS = [
  { trecho: 'matem', cor: COR.roxo, barra: 'p' },
  { trecho: 'lingua', cor: COR.menta, barra: 'k' },
  { trecho: 'natureza', cor: COR.coral, barra: 's' },
  { trecho: 'human', cor: COR.ambar, barra: 'w' },
];

function visualDaArea(nome, indice) {
  const normalizado = nome.toLowerCase();
  return VISUAL_AREAS.find((v) => normalizado.includes(v.trecho)) ?? VISUAL_AREAS[indice % VISUAL_AREAS.length];
}

export function montarAreas(dominio) {
  return (dominio?.areas ?? []).map((area, indice) => ({
    nome: area.areaName,
    pct: Math.round(area.averageProbability * 100),
    ...visualDaArea(area.areaName, indice),
  }));
}

export function dominioGeral(dominio) {
  const assuntos = (dominio?.areas ?? []).flatMap((area) => area.subjects ?? []);
  if (assuntos.length === 0) return null;
  const soma = assuntos.reduce((total, assunto) => total + assunto.probability, 0);
  return Math.round((soma / assuntos.length) * 100);
}
