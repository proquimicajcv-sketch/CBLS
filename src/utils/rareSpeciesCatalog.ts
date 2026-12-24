import type { SpeciesRecord } from '../types/cbls';

export const RARE_SPECIES_LABEL = 'Raro / Baja detectabilidad';
export const RARE_SPECIES_BADGE = '◆ Registro raro';

export function normalizeRareSpeciesKey(scientificName?: string | null): string {
  return (scientificName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Géneros estrictamente fosoriales, crípticos o de altísimo valor de monitoreo
 * en Costa Rica / CBLS (salamandras musgosas, salamandras lombriz, cecilias,
 * ranas arlequín, culebras minadoras/hojarasca y matabuey).
 */
const RARE_SPECIES_GENERA = new Set<string>([
  'nototriton',
  'oedipina',
  'caecilia',
  'oscaecilia',
  'gymnopis',
  'dermophis',
  'atelopus',
  'geophis',
  'urotheca',
  'lachesis',
]);

/**
 * Lista depurada de especies de baja detectabilidad, elusivas, fosoriales,
 * de dosel o de altísimo valor de monitoreo en el CBLS y Costa Rica.
 * Excluye deliberadamente especies comunes o de avistamiento frecuente.
 */
const RARE_SPECIES_EXACT = new Set<string>([
  // Mamíferos elusivos, fosoriales, de dosel o de altísimo valor de monitoreo
  'speothos venaticus',
  'leopardus tigrinus',
  'leopardus pardinoides',
  'leopardus guttulus',
  'leopardus wiedii',
  'panthera onca',
  'tapirus bairdii',
  'cabassous centralis',
  'cyclopes didactylus',
  'myrmecophaga tridactyla',
  'chironectes minimus',
  'caluromys derbianus',
  'bassaricyon gabbii',
  'bassaricyon lasius',
  'bassariscus sumichrasti',
  'galictis vittata',
  'tayassu pecari',
  'trichechus manatus',
  'mazama temama',

  // Anfibios críticos, de dosel, crípticos o fosoriales
  'agalychnis lemur',
  'cruziohyla calcarifer',
  'cruziohyla sylviae',
  'ecnomiohyla miliaria',
  'ecnomiohyla sukia',
  'ecnomiohyla fimbrimembra',
  'triprion spinosus',
  'tlalocohyla celeste',
  'sachatamia ilex',
  'duellmanohyla rufioculis',
  'duellmanohyla uranochroa',
  'rhinophrynus dorsalis',
  'craugastor fleischmanni',
  'craugastor angelicus',
  'craugastor escoces',
  'craugastor taurus',
  'incilius fastidiosus',
  'incilius chompipe',
  'incilius epioticus',
  'incilius holdridgei',
  'incilius periglenes',
  'bolitoglossa obscura',
  'bolitoglossa splendida',
  'bolitoglossa chiquitica',
  'bolitoglossa silentium',
  'bolitoglossa gracilis',
  'bolitoglossa chirripoensis',
  'bolitoglossa schizodactyla',
  'bolitoglossa diminuta',
  'bolitoglossa minutula',
  'bolitoglossa sooyorum',
  'bolitoglossa robinsoni',

  // Aves de altísimo valor de monitoreo, dosel cerrado o extremadamente crípticas
  'harpia harpyja',
  'morphnus guianensis',
  'spizaetus ornatus',
  'spizaetus tyrannus',
  'spizaetus melanoleucus',
  'cephalopterus glabricollis',
  'procnias tricarunculatus',
  'ara ambiguus',
  'jabiru mycteria',
  'crax rubra',
  'nyctibius grandis',
  'nyctibius griseus',
  'nyctibius jamaicensis',
  'glaucidium griseiceps',

  // Reptiles fosoriales, de dosel, crípticos o de muy baja detectabilidad
  'micrurus mipartitus',
  'micrurus alleni',
  'micrurus multifasciatus',
  'micrurus clarki',
  'micrurus mosquitensis',
  'corytophanes cristatus',
  'corytophanes hernandesii',
  'polychrus gutturosus',
  'diploglossus monotropis',
  'diploglossus bilobatus',
  'celestus hylaius',
  'celestus orobius',
  'corallus annulatus',
  'ungaliophis panamensis',
  'loxocemus bicolor',
  'bothriechis supraciliaris',
  'bothriechis nubestris',
  'nothopsis rugosus',
  'hydromorphus concolor',
  'dipsas articulata',
  'scaphiodontophis annulatus',
  'rhadinaea decorata',
  'stenorrhina degenhardtii',
  'senticolis triaspis',
  'coleonyx mitratus',
  'hydrophis platurus',
  'dermochelys coriacea',
  'eretmochelys imbricata',
]);

/**
 * Determina si un nombre científico corresponde a la lista curada de especies
 * de baja detectabilidad / muy poco observadas en el CBLS y Costa Rica.
 */
export function esEspecieRaraPorCatalogoCBLS(
  scientificName?: string | null,
): boolean {
  const key = normalizeRareSpeciesKey(scientificName);
  if (!key) return false;
  if (RARE_SPECIES_EXACT.has(key)) return true;

  const firstToken = key.split(' ')[0] || '';
  if (RARE_SPECIES_GENERA.has(firstToken)) {
    return true;
  }

  return false;
}

/**
 * Evalúa si una especie está marcada como Registro raro / Baja detectabilidad.
 * Respeta el valor explícito guardado por el ADMIN (`true` o `false`);
 * si aún no está definido, aplica el criterio curado por nombre científico.
 */
export function esEspecieRegistroRaroCBLS(
  species?: Pick<SpeciesRecord, 'scientificName' | 'registroRaro'> | null,
): boolean {
  if (!species) return false;
  if (typeof species.registroRaro === 'boolean') {
    return species.registroRaro;
  }
  return esEspecieRaraPorCatalogoCBLS(species.scientificName);
}

/**
 * Genera un parche no destructivo con `registroRaro: true` únicamente cuando
 * la especie pertenece a la lista depurada y no tiene un valor explícito previo.
 */
export function computeRegistroRaroPatch(
  species: Pick<SpeciesRecord, 'scientificName' | 'registroRaro'>,
): Partial<SpeciesRecord> {
  if (typeof species.registroRaro === 'boolean') {
    return {};
  }
  if (esEspecieRaraPorCatalogoCBLS(species.scientificName)) {
    return { registroRaro: true };
  }
  return {};
}
