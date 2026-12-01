import type { IucnCategory, SpeciesRecord } from '../types/cbls';
import { getKingdomSchema, isBlankOrDefaultBioNote } from './ecology';

// =========================================================================
// MODO EDUCATIVO ("EN PALABRAS SENCILLAS"), RESUMEN FÁCIL Y GLOSARIO — CBLS
// =========================================================================

export interface GlossaryEntryCBLS {
  id: string;
  label: string;
  definition: string;
  patterns: string[];
}

/**
 * Glosario base en español sencillo para términos biológicos y ecológicos
 * frecuentes en las fichas del Corredor Biológico Los Santos.
 */
export const GLOSARIO_BIOLOGIA_CBLS: Record<string, string> = {
  folívoro: 'Animal que se alimenta principalmente de hojas.',
  frugívoro: 'Animal que basa su dieta sobre todo en frutos y ayuda a dispersar semillas.',
  arbóreo: 'Que vive, se alimenta o se desplaza habitualmente en las ramas de los árboles.',
  dosel: 'La capa superior formada por las copas de los árboles más altos del bosque.',
  sotobosque:
    'La vegetación que crece bajo las copas de los árboles, entre arbustos, helechos y plantas jóvenes.',
  platirrino:
    'Grupo de monos de América con nariz ancha y fosas nasales separadas hacia los lados.',
  hioides:
    'Pequeño hueso en la garganta que, en especies como el mono congo, ayuda a amplificar el sonido de su aullido.',
  poliginandria:
    'Sistema en el que machos y hembras de un grupo pueden aparearse con más de una pareja.',
  bioindicador:
    'Especie cuya presencia, abundancia o salud refleja el buen estado (o alteración) de un ecosistema.',
  endémica:
    'Especie que de forma natural solo vive en una región o país específico y en ningún otro lugar del mundo.',
  epífita:
    'Planta que crece encima de otra planta (como musgos, bromelias u orquídeas en ramas) sin alimentarse de su savia.',
  ectomicorrícico:
    'Hongo que forma una asociación benéfica con las raíces de ciertos árboles, ayudándoles a absorber agua y nutrientes.',
  micorriza:
    'Asociación de ayuda mutua entre un hongo y las raíces de un árbol o planta para intercambiar agua y nutrientes.',
  'uicn vu':
    'Categoría "Vulnerable" de la UICN: enfrenta riesgo alto de amenaza en estado silvestre si no se protege su hábitat.',
  'uicn lc':
    'Categoría "Preocupación Menor" de la UICN: actualmente no está bajo amenaza inmediata grave, aunque requiere seguimiento continuo.',
  'uicn en':
    'Categoría "En Peligro" de la UICN: sus poblaciones silvestres corren un riesgo muy alto de desaparecer si continúan las presiones.',
  'uicn cr':
    'Categoría "En Peligro Crítico" de la UICN: enfrenta un riesgo extremadamente alto de extinción en vida silvestre.',
  'uicn nt':
    'Categoría "Casi Amenazada" de la UICN: podría pasar a una categoría de riesgo pronto si se degrada su hábitat.',
  insectívoro: 'Animal que se alimenta principalmente de insectos y otros pequeños invertebrados.',
  nectarívoro: 'Animal que se alimenta del néctar de las flores y suele ayudar a polinizarlas.',
  omnívoro: 'Animal con dieta variada que consume tanto alimentos de origen vegetal como animal.',
  carnívoro: 'Animal que obtiene su alimento cazando o consumiendo otros animales.',
  crepuscular: 'Activo principalmente al amanecer y al atardecer, cuando baja la intensidad de la luz.',
  'dimorfismo sexual':
    'Diferencias visibles de color, tamaño o forma entre machos y hembras de la misma especie.',
  ripario: 'Que vive o crece en las orillas de ríos, quebradas y nacientes de agua.',
  saprófito:
    'Organismo (como muchos hongos) que descompone hojas y madera muerta, devolviendo nutrientes fértiles al suelo.',
  simbiosis: 'Relación estrecha y duradera entre dos especies distintas que suelen beneficiarse mutuamente.',
  polinización:
    'Transporte de polen entre flores (por abejas, aves, murciélagos o viento) que permite formar frutos y semillas.',
  páramo:
    'Ecosistema frío y abierto de las cumbres más altas (>3 000 m), con arbustos bajos, neblina y gran retención de agua.',
  turbera:
    'Humedal de montaña con musgos espesos que actúa como esponja natural almacenando agua y carbono.',
  fenología:
    'Calendario natural de una planta: cuándo florece, da frutos o renueva sus hojas a lo largo del año.',
  aposemática:
    'Coloración llamativa (amarillo, rojo, negro o naranja) que advierte a depredadores sobre veneno o mal sabor.',
  'fosetas loreales':
    'Pequeños orificios sensibles al calor ubicados entre el ojo y la nariz de víboras como la bocaracá o terciopelo.',
  hemotóxico:
    'Tipo de veneno que afecta los tejidos y la coagulación de la sangre; requiere atención médica inmediata.',
  neurotóxico:
    'Tipo de veneno que afecta el sistema nervioso; requiere atención médica urgente.',
  caducifolio: 'Árbol o arbusto que pierde todas o casi todas sus hojas durante una época del año.',
  perennifolio: 'Árbol o planta que conserva sus hojas verdes durante todo el año.',
};

const GLOSSARY_ENTRIES: GlossaryEntryCBLS[] = [
  {
    id: 'uicn-cr',
    label: 'UICN CR (En Peligro Crítico)',
    definition: GLOSARIO_BIOLOGIA_CBLS['uicn cr'],
    patterns: ['uicn cr', 'uicn: cr', 'iucn cr'],
  },
  {
    id: 'uicn-en',
    label: 'UICN EN (En Peligro)',
    definition: GLOSARIO_BIOLOGIA_CBLS['uicn en'],
    patterns: ['uicn en', 'uicn: en', 'iucn en'],
  },
  {
    id: 'uicn-vu',
    label: 'UICN VU (Vulnerable)',
    definition: GLOSARIO_BIOLOGIA_CBLS['uicn vu'],
    patterns: ['uicn vu', 'uicn: vu', 'iucn vu'],
  },
  {
    id: 'uicn-nt',
    label: 'UICN NT (Casi Amenazada)',
    definition: GLOSARIO_BIOLOGIA_CBLS['uicn nt'],
    patterns: ['uicn nt', 'uicn: nt', 'iucn nt'],
  },
  {
    id: 'uicn-lc',
    label: 'UICN LC (Preocupación Menor)',
    definition: GLOSARIO_BIOLOGIA_CBLS['uicn lc'],
    patterns: ['uicn lc', 'uicn: lc', 'iucn lc'],
  },
  {
    id: 'dimorfismo-sexual',
    label: 'Dimorfismo sexual',
    definition: GLOSARIO_BIOLOGIA_CBLS['dimorfismo sexual'],
    patterns: ['dimorfismo sexual'],
  },
  {
    id: 'fosetas-loreales',
    label: 'Fosetas loreales',
    definition: GLOSARIO_BIOLOGIA_CBLS['fosetas loreales'],
    patterns: ['fosetas loreales', 'foseta loreal', 'fosetas termorreceptoras'],
  },
  {
    id: 'ectomicorricico',
    label: 'Ectomicorrícico',
    definition: GLOSARIO_BIOLOGIA_CBLS.ectomicorrícico,
    patterns: [
      'ectomicorrícico',
      'ectomicorrícicos',
      'ectomicorrícica',
      'ectomicorrícicas',
      'ectomicorricico',
      'ectomicorrizas',
      'ectomicorriza',
    ],
  },
  {
    id: 'micorriza',
    label: 'Micorriza',
    definition: GLOSARIO_BIOLOGIA_CBLS.micorriza,
    patterns: [
      'micorriza',
      'micorrizas',
      'micorrícico',
      'micorrícicos',
      'micorrícica',
      'micorrícicas',
      'micorricico',
    ],
  },
  {
    id: 'folivoro',
    label: 'Folívoro',
    definition: GLOSARIO_BIOLOGIA_CBLS.folívoro,
    patterns: ['folívoro', 'folívoros', 'folívora', 'folívoras', 'folivoro', 'folivoros'],
  },
  {
    id: 'frugivoro',
    label: 'Frugívoro',
    definition: GLOSARIO_BIOLOGIA_CBLS.frugívoro,
    patterns: ['frugívoro', 'frugívoros', 'frugívora', 'frugívoras', 'frugivoro', 'frugivoros'],
  },
  {
    id: 'insectivoro',
    label: 'Insectívoro',
    definition: GLOSARIO_BIOLOGIA_CBLS.insectívoro,
    patterns: ['insectívoro', 'insectívoros', 'insectívora', 'insectívoras', 'insectivoro'],
  },
  {
    id: 'nectarivoro',
    label: 'Nectarívoro',
    definition: GLOSARIO_BIOLOGIA_CBLS.nectarívoro,
    patterns: ['nectarívoro', 'nectarívoros', 'nectarívora', 'nectarívoras', 'nectarivoro'],
  },
  {
    id: 'omnivoro',
    label: 'Omnívoro',
    definition: GLOSARIO_BIOLOGIA_CBLS.omnívoro,
    patterns: ['omnívoro', 'omnívoros', 'omnívora', 'omnívoras', 'omnivoro'],
  },
  {
    id: 'carnivoro',
    label: 'Carnívoro',
    definition: GLOSARIO_BIOLOGIA_CBLS.carnívoro,
    patterns: ['carnívoro', 'carnívoros', 'carnívora', 'carnívoras', 'carnivoro'],
  },
  {
    id: 'arboreo',
    label: 'Arbóreo',
    definition: GLOSARIO_BIOLOGIA_CBLS.arbóreo,
    patterns: ['arbóreo', 'arbórea', 'arbóreos', 'arbóreas', 'arboreo', 'arborea', 'arborícola', 'arborícolas'],
  },
  {
    id: 'dosel',
    label: 'Dosel',
    definition: GLOSARIO_BIOLOGIA_CBLS.dosel,
    patterns: ['dosel', 'subdosel'],
  },
  {
    id: 'sotobosque',
    label: 'Sotobosque',
    definition: GLOSARIO_BIOLOGIA_CBLS.sotobosque,
    patterns: ['sotobosque'],
  },
  {
    id: 'platirrino',
    label: 'Platirrino',
    definition: GLOSARIO_BIOLOGIA_CBLS.platirrino,
    patterns: ['platirrino', 'platirrinos'],
  },
  {
    id: 'hioides',
    label: 'Hioides',
    definition: GLOSARIO_BIOLOGIA_CBLS.hioides,
    patterns: ['hioides'],
  },
  {
    id: 'poliginandria',
    label: 'Poliginandria',
    definition: GLOSARIO_BIOLOGIA_CBLS.poliginandria,
    patterns: ['poliginandria', 'poliginándrico', 'poliginándrica'],
  },
  {
    id: 'bioindicador',
    label: 'Bioindicador',
    definition: GLOSARIO_BIOLOGIA_CBLS.bioindicador,
    patterns: ['bioindicador', 'bioindicadora', 'bioindicadores', 'bioindicadoras'],
  },
  {
    id: 'endemica',
    label: 'Endémica / Endémico',
    definition: GLOSARIO_BIOLOGIA_CBLS.endémica,
    patterns: ['endémica', 'endémico', 'endémicas', 'endémicos', 'endemica', 'endemico', 'endemismo'],
  },
  {
    id: 'epifita',
    label: 'Epífita',
    definition: GLOSARIO_BIOLOGIA_CBLS.epífita,
    patterns: ['epífita', 'epífitas', 'epífito', 'epífitos', 'epifita', 'epifitas'],
  },
  {
    id: 'crepuscular',
    label: 'Crepuscular',
    definition: GLOSARIO_BIOLOGIA_CBLS.crepuscular,
    patterns: ['crepuscular', 'crepusculares'],
  },
  {
    id: 'ripario',
    label: 'Ripario / Ribereño',
    definition: GLOSARIO_BIOLOGIA_CBLS.ripario,
    patterns: ['ripario', 'riparia', 'riparios', 'riparias', 'ribereño', 'ribereña', 'ribereños'],
  },
  {
    id: 'saprofito',
    label: 'Saprófito / Saprobio',
    definition: GLOSARIO_BIOLOGIA_CBLS.saprófito,
    patterns: ['saprófito', 'saprófitos', 'saprófita', 'saprobio', 'saprobios', 'saprótrofo', 'saprótrofos'],
  },
  {
    id: 'simbiosis',
    label: 'Simbiosis',
    definition: GLOSARIO_BIOLOGIA_CBLS.simbiosis,
    patterns: ['simbiosis', 'simbiótico', 'simbiótica', 'simbionte', 'simbiontes'],
  },
  {
    id: 'polinizacion',
    label: 'Polinización',
    definition: GLOSARIO_BIOLOGIA_CBLS.polinización,
    patterns: ['polinización', 'polinizacion', 'polinizador', 'polinizadora', 'polinizadores'],
  },
  {
    id: 'paramo',
    label: 'Páramo',
    definition: GLOSARIO_BIOLOGIA_CBLS.páramo,
    patterns: ['páramo', 'páramos', 'paramo'],
  },
  {
    id: 'turbera',
    label: 'Turbera',
    definition: GLOSARIO_BIOLOGIA_CBLS.turbera,
    patterns: ['turbera', 'turberas'],
  },
  {
    id: 'fenologia',
    label: 'Fenología',
    definition: GLOSARIO_BIOLOGIA_CBLS.fenología,
    patterns: ['fenología', 'fenologia', 'fenológico', 'fenológica'],
  },
  {
    id: 'aposematica',
    label: 'Coloración aposemática',
    definition: GLOSARIO_BIOLOGIA_CBLS.aposemática,
    patterns: ['aposemática', 'aposemático', 'aposemáticas', 'aposemáticos', 'aposematismo'],
  },
  {
    id: 'hemotoxico',
    label: 'Hemotóxico',
    definition: GLOSARIO_BIOLOGIA_CBLS.hemotóxico,
    patterns: ['hemotóxico', 'hemotóxica', 'hemotoxico', 'hemorrágico'],
  },
  {
    id: 'neurotoxico',
    label: 'Neurotóxico',
    definition: GLOSARIO_BIOLOGIA_CBLS.neurotóxico,
    patterns: ['neurotóxico', 'neurotóxica', 'neurotoxico'],
  },
  {
    id: 'caducifolio',
    label: 'Caducifolio',
    definition: GLOSARIO_BIOLOGIA_CBLS.caducifolio,
    patterns: ['caducifolio', 'caducifolia', 'caducifolios'],
  },
  {
    id: 'perennifolio',
    label: 'Perennifolio',
    definition: GLOSARIO_BIOLOGIA_CBLS.perennifolio,
    patterns: ['perennifolio', 'perennifolia', 'perennifolios'],
  },
];

// Build lookup map & single longest-match-first regex for fast, non-overlapping tokenization
const PATTERN_TO_ENTRY = new Map<string, GlossaryEntryCBLS>();
const ALL_PATTERNS: string[] = [];

for (const entry of GLOSSARY_ENTRIES) {
  for (const pat of entry.patterns) {
    const key = pat.toLowerCase();
    if (!PATTERN_TO_ENTRY.has(key)) {
      PATTERN_TO_ENTRY.set(key, entry);
      ALL_PATTERNS.push(pat);
    }
  }
}

ALL_PATTERNS.sort((a, b) => b.length - a.length);

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Use Unicode letter lookbehind/lookahead so accented Spanish letters (í, ó, á, ñ) behave as word boundaries
const GLOSSARY_MATCH_REGEX = new RegExp(
  `(?<![\\p{L}\\p{N}_])(${ALL_PATTERNS.map(escapeRegex).join('|')})(?![\\p{L}\\p{N}_])`,
  'giu',
);

export interface GlossaryTextSegment {
  text: string;
  entry?: GlossaryEntryCBLS;
}

/**
 * Divide un texto en segmentos planos y términos del glosario para renderizado seguro en React
 * (sin inyección HTML cruda) con soporte de hover en escritorio y toque en móvil.
 */
export function segmentarTextoConGlosarioCBLS(
  textoPlano: string,
): GlossaryTextSegment[] {
  if (!textoPlano) return [];

  const segments: GlossaryTextSegment[] = [];
  let lastIndex = 0;
  GLOSSARY_MATCH_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = GLOSSARY_MATCH_REGEX.exec(textoPlano)) !== null) {
    const matchedText = match[0];
    const startIdx = match.index;
    const entry = PATTERN_TO_ENTRY.get(matchedText.toLowerCase());

    if (startIdx > lastIndex) {
      segments.push({ text: textoPlano.slice(lastIndex, startIdx) });
    }

    if (entry) {
      segments.push({ text: matchedText, entry });
    } else {
      segments.push({ text: matchedText });
    }

    lastIndex = startIdx + matchedText.length;
  }

  if (lastIndex < textoPlano.length) {
    segments.push({ text: textoPlano.slice(lastIndex) });
  }

  return segments;
}

/**
 * Resalta términos técnicos conocidos en un texto HTML seguro (escapado) para compatibilidad.
 */
export function anotarTerminosEnTextoCBLS(textoPlano = ''): string {
  if (!textoPlano) return '';
  const escaparHtml = (str: string) =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  return segmentarTextoConGlosarioCBLS(textoPlano)
    .map((seg) => {
      const safeText = escaparHtml(seg.text);
      if (!seg.entry) return safeText;
      const safeDef = escaparHtml(seg.entry.definition);
      return `<span class="glosario-cbls underline decoration-dotted decoration-emerald-400/80 underline-offset-4 cursor-help text-emerald-100" data-definicion="${safeDef}" title="${safeDef}">${safeText}</span>`;
    })
    .join('');
}

export function describeIucnPlain(code: IucnCategory): {
  shortName: string;
  explanation: string;
  isRisk: boolean;
} {
  switch (code) {
    case 'CR':
      return {
        shortName: 'En Peligro Crítico (UICN CR)',
        explanation:
          'Esta especie enfrenta un riesgo muy alto de desaparecer si no se protege estrictamente su hábitat y se evita cualquier daño o extracción.',
        isRisk: true,
      };
    case 'EN':
      return {
        shortName: 'En Peligro (UICN EN)',
        explanation:
          'Sus poblaciones silvestres están muy amenazadas. Conservar bosques conectados y reportar su presencia ayuda a protegerla.',
        isRisk: true,
      };
    case 'VU':
      return {
        shortName: 'Vulnerable (UICN VU)',
        explanation:
          'Enfrenta riesgo importante en vida silvestre si disminuye su hábitat. Mantener árboles nativos, quebradas limpias y cero cacería es clave.',
        isRisk: true,
      };
    case 'NT':
      return {
        shortName: 'Casi Amenazada (UICN NT)',
        explanation:
          'Aún se observa en la región, pero podría entrar en riesgo pronto si se fragmentan los bosques y cafetales arbolados.',
        isRisk: false,
      };
    case 'LC':
    default:
      return {
        shortName: 'Preocupación Menor (UICN LC)',
        explanation:
          'Hoy no está en peligro inmediato, pero sigue siendo valiosa y necesita seguimiento para que continúe saludable en Los Santos.',
        isRisk: false,
      };
  }
}

/**
 * Suaviza tecnicismos frecuentes en un texto científico para lectura cotidiana sin inventar hechos.
 */
function suavizarTecnicismos(raw: string): string {
  const clean = (raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';

  const replacements: Array<[RegExp, string]> = [
    [/\bfolívoro(s)?\b/gi, 'come principalmente hojas'],
    [/\bfrugívoro(s)?\b/gi, 'come principalmente frutas'],
    [/\binsectívoro(s)?\b/gi, 'come insectos'],
    [/\bnectarívoro(s)?\b/gi, 'se alimenta del néctar de las flores'],
    [/\bectomicorrícic[oa]s?\b/gi, 'aliado en las raíces de los árboles (ectomicorrícico)'],
    [/\bsaprófit[oa]s?\b/gi, 'reciclador de hojas y madera caída (saprófito)'],
    [/\bdimorfismo sexual\b/gi, 'diferencia visible entre macho y hembra'],
    [/\bpoliginandria\b/gi, 'apareamiento con varias parejas dentro del grupo'],
    [/\bcrepuscular(es)?\b/gi, 'activo al amanecer y atardecer'],
    [/\bripario(s)?\b/gi, 'de orillas de ríos y quebradas'],
    [/\briparia(s)?\b/gi, 'de orillas de ríos y quebradas'],
    [/\barborícola(s)?\b/gi, 'que vive en los árboles'],
    [/\barbóre[oa]s?\b/gi, 'que vive en los árboles'],
    [/\bsotobosque\b/gi, 'vegetación baja del bosque (sotobosque)'],
    [/\bdosel\b/gi, 'copas altas de los árboles (dosel)'],
    [/\bepífit[oa]s?\b/gi, 'planta que crece sobre ramas sin dañar al árbol (epífita)'],
    [/\baposemátic[oa]s?\b/gi, 'de colores llamativos que advierten peligro'],
    [/\bcaducifoli[oa]s?\b/gi, 'que bota sus hojas en época seca'],
    [/\bperennifoli[oa]s?\b/gi, 'que se mantiene verde todo el año'],
  ];

  let out = clean;
  for (const [regex, replacement] of replacements) {
    out = out.replace(regex, replacement);
  }
  return out;
}

function extractClearSnippet(raw: string, maxSentences = 2, maxChars = 260): string {
  const clean = (raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
  let picked = sentences.slice(0, maxSentences).join(' ');
  if (picked.length > maxChars) {
    picked = `${picked.slice(0, maxChars - 1).trimEnd()}…`;
  }
  if (picked && !/[.!?…]$/.test(picked)) {
    picked += '.';
  }
  return picked;
}

export interface EasySummaryPointCBLS {
  id: string;
  etiqueta: string;
  texto: string;
}

export interface EasySummaryCBLS {
  titulo: string;
  subtitulo: string;
  iucnLabel: string;
  iucnIsRisk: boolean;
  puntos: EasySummaryPointCBLS[];
}

/**
 * Construye un resumen sencillo de 4 puntos a partir de los datos reales de la ficha
 * sin modificar ni borrar ningún campo científico original.
 */
export function generarResumenSencilloEspecieCBLS(
  especie: SpeciesRecord,
): EasySummaryCBLS {
  const nombre = especie.commonName || 'Esta especie';
  const grupo = (especie.taxon || 'vida silvestre').toLowerCase();
  const schema = getKingdomSchema(especie.taxon);
  const iucnInfo = describeIucnPlain(especie.iucn);

  const queEsDetalle = especie.botanicalGroup
    ? ` (${especie.botanicalGroup})`
    : '';
  const actividadCue = especie.activityCycle
    ? schema.isPlant
      ? ` Su ciclo natural es de tipo ${especie.activityCycle.toLowerCase()}.`
      : ` Suele observarse principalmente en horario ${especie.activityCycle.toLowerCase()}.`
    : '';

  const rasgoCrudo =
    especie.ecology.chromaticsAnatomy ||
    (!isBlankOrDefaultBioNote(especie.bioacoustics.notes)
      ? especie.bioacoustics.notes
      : '') ||
    especie.initialAbundanceNote ||
    '';

  const rasgoTexto = rasgoCrudo
    ? extractClearSnippet(suavizarTecnicismos(rasgoCrudo), 1, 210)
    : 'Presenta rasgos propios que vale la pena observar con calma y sin molestarla.';

  const sonidoExtra =
    !schema.isPlant &&
    !isBlankOrDefaultBioNote(especie.bioacoustics.notes) &&
    rasgoCrudo === especie.ecology.chromaticsAnatomy
      ? ` En cuanto a su sonido: ${extractClearSnippet(suavizarTecnicismos(especie.bioacoustics.notes), 1, 130)}`
      : '';

  const rolCrudo =
    especie.ecology.interIntraRelations ||
    especie.ecology.ethologyBehavior ||
    '';

  const rolTexto = rolCrudo
    ? extractClearSnippet(suavizarTecnicismos(rolCrudo), 1, 210)
    : 'Cumple un papel importante en el equilibrio de los bosques, cafetales y quebradas de Los Santos.';

  const alertaMedicaTexto = especie.medicalAlert
    ? schema.isPlant
      ? ' Precaución: no ingerir ni manipular sin guía experta.'
      : ' Precaución: observar siempre a distancia segura sin intentar tocarla ni atraparla.'
    : '';

  const mensajeConservacion = `${iucnInfo.shortName}: ${iucnInfo.explanation}${alertaMedicaTexto}`;

  return {
    titulo: `Resumen fácil · ${nombre}`,
    subtitulo: especie.scientificName
      ? `${nombre} (${especie.scientificName})`
      : nombre,
    iucnLabel: iucnInfo.shortName,
    iucnIsRisk: iucnInfo.isRisk,
    puntos: [
      {
        id: 'que-es',
        etiqueta: '1. En pocas palabras',
        texto: `${nombre} forma parte del grupo de ${grupo}${queEsDetalle} registrados en el Corredor Biológico Los Santos.${actividadCue}`,
      },
      {
        id: 'como-reconocerlo',
        etiqueta: '2. Cómo reconocerlo',
        texto: `${rasgoTexto}${sonidoExtra}`,
      },
      {
        id: 'papel-los-santos',
        etiqueta: '3. Su papel en Los Santos',
        texto: rolTexto,
      },
      {
        id: 'cuidado-conservacion',
        etiqueta: '4. Cuidado y conservación',
        texto: mensajeConservacion,
      },
    ],
  };
}

export interface PlainLanguageSectionCBLS {
  id: string;
  title: string;
  subtitle: string;
  body: string;
  highlightTone?: 'emerald' | 'amber';
}

/**
 * Traduce los bloques científicos de una especie a secciones claras en lenguaje cotidiano
 * para el modo de lectura "En palabras sencillas", preservando intacta la ficha original.
 */
export function generarLecturaSencillaSeccionesCBLS(
  sp: SpeciesRecord,
): PlainLanguageSectionCBLS[] {
  const schema = getKingdomSchema(sp.taxon);
  const iucnInfo = describeIucnPlain(sp.iucn);

  const queEsIntro = schema.isFungi
    ? `${sp.commonName} es un hongo del Corredor Biológico Los Santos${sp.botanicalGroup ? ` (${sp.botanicalGroup})` : ''}.`
    : schema.isPlant
      ? `${sp.commonName} es una planta de la flora de Los Santos${sp.botanicalGroup ? ` (${sp.botanicalGroup})` : ''}, con ciclo de ${sp.activityCycle.toLowerCase()}.`
      : `${sp.commonName} es una especie de ${sp.taxon.toLowerCase()} presente en el Corredor Biológico Los Santos, con mayor actividad de tipo ${sp.activityCycle.toLowerCase()}.`;

  const aparienciaBase = sp.ecology.chromaticsAnatomy
    ? suavizarTecnicismos(sp.ecology.chromaticsAnatomy)
    : 'Sus rasgos principales se aprecian en la fotografía de referencia.';

  const sonidoBase = !isBlankOrDefaultBioNote(sp.bioacoustics.notes)
    ? suavizarTecnicismos(sp.bioacoustics.notes)
    : '';

  const comoViveBase = sp.ecology.ethologyBehavior
    ? suavizarTecnicismos(sp.ecology.ethologyBehavior)
    : schema.isPlant
      ? 'Se adapta a las condiciones de humedad, luz y altitud de los bosques y fincas de Los Santos.'
      : 'Se desplaza por los bosques, bordes y cafetales arbolados buscando alimento y refugio.';

  const reproduccionBase = sp.ecology.courtshipReproduction
    ? suavizarTecnicismos(sp.ecology.courtshipReproduction)
    : schema.isPlant
      ? 'Se reproduce mediante flores, frutos o esporas según la época del año.'
      : 'Requiere hábitat tranquilo y bien conservado para reproducirse y sacar adelante a sus crías.';

  const relacionesBase = sp.ecology.interIntraRelations
    ? suavizarTecnicismos(sp.ecology.interIntraRelations)
    : 'Ayuda a mantener el equilibrio natural entre bosques, quebradas y fincas de la zona.';

  const cuidadoTexto = `${iucnInfo.shortName}. ${iucnInfo.explanation}${
    sp.medicalAlert
      ? schema.isPlant
        ? ' Nota de cuidado: observar sin cortar ni consumir.'
        : ' Nota de seguridad: admirarla siempre a distancia sin molestarla ni manipularla.'
      : ' Proteger los árboles conectores, las nacientes de agua y evitar extraer fauna o flora ayuda a cuidarla.'
  }`;

  const sections: PlainLanguageSectionCBLS[] = [
    {
      id: 'que-es-y-como-se-ve',
      title: schema.isPlant
        ? '¿Qué es y cómo reconocerla?'
        : '¿Qué es y cómo se ve o suena?',
      subtitle: 'Guía visual y de campo sin tecnicismos',
      body: `${queEsIntro} ${aparienciaBase}${
        sonidoBase
          ? schema.isPlant
            ? ` Dónde crece: ${sonidoBase}`
            : ` Sonido o voz: ${sonidoBase}`
          : ''
      }`,
    },
    {
      id: 'como-vive',
      title: schema.isPlant
        ? '¿Dónde vive y cómo crece?'
        : '¿Cómo vive y qué hace cada día?',
      subtitle: schema.isPlant ? 'Hábitat y ciclo natural' : 'Alimentación y hábitos',
      body: comoViveBase,
    },
    {
      id: 'reproduccion',
      title: schema.isFungi
        ? '¿Cómo se multiplica en el bosque?'
        : schema.isPlant
          ? 'Flores, frutos y semillas'
          : 'Reproducción y crías',
      subtitle: 'Ciclo de vida',
      body: reproduccionBase,
    },
    {
      id: 'por-que-importa',
      title: '¿Por qué importa en Los Santos?',
      subtitle: 'Su papel en el ecosistema',
      body: relacionesBase,
    },
    {
      id: 'como-cuidarlo',
      title: 'Estado de conservación y cómo cuidarlo',
      subtitle: iucnInfo.shortName,
      body: cuidadoTexto,
      highlightTone: iucnInfo.isRisk || sp.medicalAlert ? 'amber' : 'emerald',
    },
  ];

  return sections;
}
