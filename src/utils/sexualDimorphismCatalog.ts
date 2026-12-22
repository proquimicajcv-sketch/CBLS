import type { SpeciesRecord, TaxonGroup } from '../types/cbls';

export type GrupoDimorfismoCBLS =
  | 'Aves'
  | 'Mamíferos'
  | 'Reptiles'
  | 'Anfibios'
  | 'Invertebrados';

export interface SexualDimorphismDefaultEntry {
  grupo: GrupoDimorfismoCBLS;
  taxon: TaxonGroup;
  scientificName: string;
  diferenciasSexuales: string;
}

export function normalizeSexualDimorphismKey(value?: string | null): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Catálogo científico de especies con dimorfismo sexual confirmado presentes en
 * el Corredor Biológico Los Santos (CBLS) y el inventario nacional de Costa Rica.
 * Indexado por nombre científico normalizado; se aplica de forma no destructiva
 * sin sobrescribir `id`, `photoUrl`, `huellaUrl`, `sonidoUrl` ni ediciones del ADMIN.
 */
export const SEXUAL_DIMORPHISM_DEFAULTS: Record<
  string,
  SexualDimorphismDefaultEntry
> = {
  // =========================================================================
  // AVES (Trogones, Pavones, Colibríes, Reinitas, Tangaras, Bolseros, Carpinteros, etc.)
  // =========================================================================
  'pharomachrus mocinno': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Pharomachrus mocinno',
    diferenciasSexuales:
      '♂ Macho: verde esmeralda iridiscente brillante, pecho rojo carmesí intenso, cresta erizada y largas plumas supracaudales en cola de hasta 60–90 cm; pico amarillo. ♀ Hembra: cabeza pardo-grisácea opaca sin cresta prominente, vientre rojo más reducido, pico negruzco y cola corta barrada sin plumas colgantes.',
  },
  'trogon collaris': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Trogon collaris',
    diferenciasSexuales:
      '♂ Macho: cabeza, dorso y pecho verde metálico, collar pectoral blanco nítido, vientre rojo y pico amarillo. ♀ Hembra: dorso y pecho pardo cálido, anillo ocular blanco incompleto, collar blanco más tenue y vientre rojo rosáceo.',
  },
  'trogon melanocephalus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Trogon melanocephalus',
    diferenciasSexuales:
      '♂ Macho: cabeza y pecho negros contrastados con anillo ocular azul celeste brillante, dorso verde azulado y vientre amarillo intenso. ♀ Hembra: cabeza, pecho y dorso gris pizarra uniforme en lugar de negro/verde, con anillo ocular más pálido.',
  },
  'trogon massena': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Trogon massena',
    diferenciasSexuales:
      '♂ Macho: dorso y pecho verde metálico brillante, pico anaranjado-rojizo y coberteras alares vermiculadas en gris. ♀ Hembra: cabeza, pecho y dorso gris pizarra opaco con mandíbula superior oscura.',
  },
  'trogon bairdii': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Trogon bairdii',
    diferenciasSexuales:
      '♂ Macho: cabeza y pecho azul violáceo metálico, vientre rojo bermellón y cola mayormente blanca por debajo. ♀ Hembra: dorso, cabeza y pecho gris pizarra con barrado oscuro en la parte ventral de la cola.',
  },
  'trogon caligatus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Trogon caligatus',
    diferenciasSexuales:
      '♂ Macho: cabeza negra, pecho azul violáceo, anillo ocular amarillo intenso y dorso verde brillante. ♀ Hembra: cabeza y dorso gris oscuro, anillo ocular blanco partido y vientre amarillo más apagado.',
  },
  'crax rubra': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Crax rubra',
    diferenciasSexuales:
      '♂ Macho: plumaje negro brillante con vientre blanco, cresta rizada negra y prominente protuberancia nasal (cera) amarillo brillante sobre el pico. ♀ Hembra: carece de cera amarilla; presenta morfos rufo, barrado o oscuro con cola barrada y cresta manchada de blanco.',
  },
  'selasphorus flammula': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Selasphorus flammula',
    diferenciasSexuales:
      '♂ Macho: garganta (gorjal) iridiscente rosado-violácea o magenta brillante y flancos acanelados. ♀ Hembra: garganta blanquecina con fino punteado oscuro y base de la cola rufa con puntas claras.',
  },
  'selasphorus scintilla': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Selasphorus scintilla',
    diferenciasSexuales:
      '♂ Macho: gorjal rojo-anaranjado chispeante muy vivo y cola rufa con listas negras. ♀ Hembra: garganta anteada con finas motas oscuras y puntas claras en las rectrices externas.',
  },
  'lampornis calolaemus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Lampornis calolaemus',
    diferenciasSexuales:
      '♂ Macho: garganta púrpura iridiscente, corona verde azulada y línea posocular blanca contrastada con antifaz oscuro. ♀ Hembra: partes inferiores completamente canela-anaranjado uniforme sin parche púrpura.',
  },
  'lampornis castaneoventris': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Lampornis castaneoventris',
    diferenciasSexuales:
      '♂ Macho: garganta blanco puro brillante, corona verde turquesa y vientre grisáceo verdoso. ♀ Hembra: garganta y vientre completamente castaño-canela sin blanco en la garganta.',
  },
  'eugenes spectabilis': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Eugenes spectabilis',
    diferenciasSexuales:
      '♂ Macho: corona violeta brillante, gorjal verde esmeralda luminoso y pecho verde oscuro aterciopelado. ♀ Hembra: corona verdosa opaca, garganta y pecho gris anteado moteado sin brillo violeta ni gorjal verde.',
  },
  'campylopterus hemileucurus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Campylopterus hemileucurus',
    diferenciasSexuales:
      '♂ Macho: cabeza, cuello y cuerpo violeta profundo iridiscente con amplias puntas blancas en la cola. ♀ Hembra: dorso verde metálico, garganta violeta reducida y pecho/vientre gris pálido.',
  },
  'heliodoxa jacula': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Heliodoxa jacula',
    diferenciasSexuales:
      '♂ Macho: plumaje verde esmeralda intenso con pequeña mancha azul violeta en el centro de la garganta y cola azul oscuro ahorquillada. ♀ Hembra: partes inferiores blancas densamente moteadas de verde y bigotera blanca marcada.',
  },
  'thalurania colombica': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Thalurania colombica',
    diferenciasSexuales:
      '♂ Macho: corona violeta, garganta y pecho verde brillante, vientre y hombros violeta profundo y cola azul oscuro bifurcada. ♀ Hembra: dorso verde brillante, garganta y pecho gris blanquecino y cola corta con puntas blancas.',
  },
  'florisuga mellivora': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Florisuga mellivora',
    diferenciasSexuales:
      '♂ Macho: cabeza y pecho azul cobalto iridiscente, nuca blanca y vientre y cola mayormente blancos. ♀ Hembra: dorso verde, partes inferiores escamadas en verde y blanco (o morfo andromorfo poco frecuente) y cola verde azulada.',
  },
  'phainoptila melanoxantha': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Phainoptila melanoxantha',
    diferenciasSexuales:
      '♂ Macho: cabeza, dorso y cola negro brillante con flancos y rabadilla amarillo intenso. ♀ Hembra: cabeza gris pizarra, dorso verde oliva y flancos amarillos más suaves.',
  },
  'ptiliogonys caudatus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Ptiliogonys caudatus',
    diferenciasSexuales:
      '♂ Macho: cresta y cabeza amarillo vivo, dorso gris azulado, cola muy larga negra con blanco y flancos amarillos. ♀ Hembra: coloración más apagada con tono gris-oliváceo en cabeza y dorso y cola más corta.',
  },
  'procnias tricarunculatus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Procnias tricarunculatus',
    diferenciasSexuales:
      '♂ Macho: cabeza, cuello y manto blanco puro, cuerpo castaño rufo y tres largas carúnculas negras colgantes en la base del pico. ♀ Hembra: verde oliva por encima, partes inferiores amarillentas con denso estriado verde oliva y sin carúnculas.',
  },
  'cephalopterus glabricollis': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Cephalopterus glabricollis',
    diferenciasSexuales:
      '♂ Macho: negro azabache con enorme cresta en paraguas y saco gular desnudo rojo escarlata inflable con carúncula colgante. ♀ Hembra: más pequeña, cresta mucho menor y garganta emplumada sin saco rojo.',
  },
  'chiroxiphia linearis': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Chiroxiphia linearis',
    diferenciasSexuales:
      '♂ Macho: cuerpo negro con manto azul cielo, coronilla rojo escarlata y dos larguísimas rectrices centrales negras. ♀ Hembra: verde oliva uniforme con cola más corta y puntas centrales apenas alargadas.',
  },
  'corapipo altera': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Corapipo altera',
    diferenciasSexuales:
      '♂ Macho: plumaje negro azulado brillante con babero blanco nítido en garganta y lados del cuello. ♀ Hembra: verde oliva en el dorso con garganta grisácea y vientre oliva amarillento.',
  },
  'manacus candei': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Manacus candei',
    diferenciasSexuales:
      '♂ Macho: corona, alas y cola negras contrastadas con garganta y collar blanco puro ("barba" eréctil), vientre amarillo y patas anaranjadas. ♀ Hembra: verde oliva uniforme con vientre amarillo verdoso.',
  },
  'manacus aurantiacus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Manacus aurantiacus',
    diferenciasSexuales:
      '♂ Macho: corona y alas negras con garganta, cuello y pecho anaranjado dorado intenso y vientre amarillo. ♀ Hembra: verde oliva discreto con vientre amarillento.',
  },
  'ceratopipra mentalis': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Ceratopipra mentalis',
    diferenciasSexuales:
      '♂ Macho: cuerpo negro aterciopelado, cabeza completa rojo escarlata brillante, ojos blancos y muslos amarillos. ♀ Hembra: verde oliva uniforme con ojos oscuros y vientre más claro.',
  },
  'thamnophilus doliatus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Thamnophilus doliatus',
    diferenciasSexuales:
      '♂ Macho: completamente barrado en blanco y negro con cresta negra eréctil y ojo amarillo pálido. ♀ Hembra: corona y dorso castaño rufo brillante, mejillas estriadas y vientre ocre acanelado.',
  },
  'dysithamnus mentalis': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Dysithamnus mentalis',
    diferenciasSexuales:
      '♂ Macho: cabeza gris pizarra con parche auricular oscuro, dorso gris verdoso y barras alares blancas. ♀ Hembra: corona pardo-rufa, dorso pardo oliváceo y vientre anteado amarillento.',
  },
  'setophaga ruticilla': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Setophaga ruticilla',
    diferenciasSexuales:
      '♂ Macho adulto: negro azabache con intensos parches anaranjados en flancos, alas y base de la cola. ♀ Hembra: cabeza gris, dorso oliva y parches amarillo limón en alas, flancos y cola.',
  },
  'setophaga caerulescens': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Setophaga caerulescens',
    diferenciasSexuales:
      '♂ Macho: dorso azul pizarra, cara, garganta y flancos negro sólido, vientre blanco y mancha blanca nítida en el ala. ♀ Hembra: dorso pardo oliváceo, ceja clara fina, partes inferiores anteadas y pequeña mancha blanca alar.',
  },
  'setophaga petechia': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Setophaga petechia',
    diferenciasSexuales:
      '♂ Macho: amarillo dorado intenso con finas estrías castaño-rojizas en pecho y flancos (y capucha rufa en poblaciones residentes de manglar). ♀ Hembra: amarillo verdoso más suave sin estrías pectorales marcadas.',
  },
  'setophaga pensylvanica': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Setophaga pensylvanica',
    diferenciasSexuales:
      '♂ Macho (reproductivo): corona amarillo vivo, máscara negra y flancos castaño oscuro bien definidos. ♀ Hembra (y plumaje básico): tonalidad más pálida con menos negro facial y flancos castaños reducidos o ausentes.',
  },
  'setophaga virens': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Setophaga virens',
    diferenciasSexuales:
      '♂ Macho: mejillas amarillo brillante enmarcando garganta y pecho negro sólido con flancos estriados. ♀ Hembra: garganta blanquecina o amarillenta con mucho menos negro en pecho y cabeza más opaca.',
  },
  'setophaga magnolia': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Setophaga magnolia',
    diferenciasSexuales:
      '♂ Macho: espalda negra, amplio parche blanco alar y pecho amarillo con gruesas rayas negras; banda caudal blanca a media cola. ♀ Hembra: dorso gris verdoso más apagado, dos barras alares finas y estriado pectoral más leve.',
  },
  'setophaga fusca': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Setophaga fusca',
    diferenciasSexuales:
      '♂ Macho (reproductivo): garganta y cara anaranjado fuego intenso contrastado con máscara y espalda negras. ♀ Hembra: garganta amarillo pálido o anaranjado tenue y dorso pardo-grisáceo estriado.',
  },
  'setophaga townsendi': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Setophaga townsendi',
    diferenciasSexuales:
      '♂ Macho: cabeza con diseño negro y amarillo brillante y garganta negra sólida. ♀ Hembra: patrón facial más grisáceo-oliva y garganta amarilla con bordes oscuros.',
  },
  'mniotilta varia': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Mniotilta varia',
    diferenciasSexuales:
      '♂ Macho: mejillas y garganta negras con contraste blanco y negro muy marcado. ♀ Hembra: garganta blanca limpia y mejillas grisáceas más pálidas.',
  },
  'geothlypis formosa': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Geothlypis formosa',
    diferenciasSexuales:
      '♂ Macho: corona anterior y "patillas" faciales negro azabache contrastadas con anteojos y vientre amarillo brillante. ♀ Hembra: áreas negras de la cara más reducidas, difusas y teñidas de oliva.',
  },
  'geothlypis philadelphia': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Geothlypis philadelphia',
    diferenciasSexuales:
      '♂ Macho: capucha gris azulada completa con babero negro aterciopelado en el pecho y sin anillo ocular completo. ♀ Hembra: cabeza gris parduzco más pálido, garganta blanquecina-amarillenta y anillo ocular fino incompleto.',
  },
  'geothlypis tolmiei': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Geothlypis tolmiei',
    diferenciasSexuales:
      '♂ Macho: capucha gris oscura con lorum negro, pecho oscuro escamado y arcos oculares blancos muy nítidos. ♀ Hembra: capucha gris parduzca clara, garganta pálida y pecho sin negro.',
  },
  'cardellina pusilla': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Cardellina pusilla',
    diferenciasSexuales:
      '♂ Macho: gorra negra lustrosa muy bien definida sobre frente y cara amarillo brillante. ♀ Hembra: gorra negra reducida, difusa con bordes verdosos o completamente ausente.',
  },
  'cardellina canadensis': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Cardellina canadensis',
    diferenciasSexuales:
      '♂ Macho: collar pectoral de estrías negras nítidas sobre pecho amarillo brillante y lorum negro marcado. ♀ Hembra: collar pectoral tenue, difuso o casi ausente sobre pecho amarillo suave.',
  },
  'vermivora cyanoptera': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Vermivora cyanoptera',
    diferenciasSexuales:
      '♂ Macho: frente y vientre amarillo brillante con fina línea ocular negra bien marcada y alas gris azulado con dos barras blancas. ♀ Hembra: corona verdosa más opaca y línea ocular oscura más tenue.',
  },
  'piranga rubra': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Piranga rubra',
    diferenciasSexuales:
      '♂ Macho adulto: completamente rojo rosado uniforme desde la cabeza hasta la cola con pico claro grueso. ♀ Hembra: completamente amarillo verdoso por encima y amarillo mostaza brillante por debajo.',
  },
  'piranga olivacea': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Piranga olivacea',
    diferenciasSexuales:
      '♂ Macho: plumaje reproductivo rojo escarlata con alas y cola negro azabache (en migración muda a cuerpo verde amarillento conservando alas y cola negras). ♀ Hembra: dorso verde oliva, vientre amarillo verdoso y alas/cola pardo-grisáceas.',
  },
  'piranga ludoviciana': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Piranga ludoviciana',
    diferenciasSexuales:
      '♂ Macho: cuerpo amarillo vivo, espalda, alas y cola negras con dos barras alares claras y cabeza teñida de rojo anaranjado (más intenso en época reproductiva). ♀ Hembra: dorso gris verdoso, vientre amarillo pálido y dos barras alares blanquecinas sin rojo cefálico.',
  },
  'piranga bidentata': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Piranga bidentata',
    diferenciasSexuales:
      '♂ Macho: cabeza y partes inferiores rojo anaranjado fuego, dorso rojo oscuro estriado y alas negruzcas con barras blancas. ♀ Hembra: cabeza y vientre amarillo intenso con dorso verde oliva estriado.',
  },
  'piranga leucoptera': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Piranga leucoptera',
    diferenciasSexuales:
      '♂ Macho: rojo brillante uniforme con antifaz, alas y cola negros y dos llamativas barras alares blancas. ♀ Hembra: verde oliva por encima, amarillo brillante por debajo y dos barras alares blancas.',
  },
  'pheucticus ludovicianus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Pheucticus ludovicianus',
    diferenciasSexuales:
      '♂ Macho: cabeza y dorso negros, pecho con triángulo rojo rosado intenso y coberteras subalares rosadas (en plumaje no reproductivo conserva blanco alar y tono rosado). ♀ Hembra: pardo estriado con ceja blanca marcada y coberteras subalares amarillas.',
  },
  'pheucticus tibialis': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Pheucticus tibialis',
    diferenciasSexuales:
      '♂ Macho: cabeza y partes inferiores amarillo dorado brillante contrastadas con dorso, alas, cola y muslos negro intenso. ♀ Hembra: coloración más opaca con dorso pardo-oliváceo y amarillo más apagado.',
  },
  'passerina cyanea': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Passerina cyanea',
    diferenciasSexuales:
      '♂ Macho: azul índigo brillante completo en plumaje reproductivo (moteado de pardo y azul en invierno). ♀ Hembra: pardo cálido uniforme con garganta blanquecina y leves estrías en el pecho.',
  },
  'passerina ciris': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Passerina ciris',
    diferenciasSexuales:
      '♂ Macho adulto: cabeza azul cobalto, espalda verde lima y vientre/rabadilla rojo carmesí inconfundibles. ♀ Hembra: completamente verde limón brillante con anillo ocular pálido.',
  },
  'volatinia jacarina': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Volatinia jacarina',
    diferenciasSexuales:
      '♂ Macho: completamente negro azulado lustroso con pequeño parche blanco oculto en el hombro (visible en sus saltos de cortejo). ♀ Hembra: pardo cálido con pecho anteado finamente estriado de oscuro.',
  },
  'sporophila corvina': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Sporophila corvina',
    diferenciasSexuales:
      '♂ Macho: negro azabache (con vientre y collar blanco en poblaciones del Pacífico) y pequeño espejo alar blanco. ♀ Hembra: pardo oliváceo uniforme con vientre anteado claro y pico oscuro.',
  },
  'sporophila morelleti': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Sporophila morelleti',
    diferenciasSexuales:
      '♂ Macho: corona, espalda, collar pectoral y alas negras con garganta, rabadilla y vientre blancos y dos barras alares blancas. ♀ Hembra: pardo cálido por encima y anteado ocráceo uniforme por debajo.',
  },
  'tiaris olivaceus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Tiaris olivaceus',
    diferenciasSexuales:
      '♂ Macho: ceja y garganta amarillo dorado intenso enmarcadas por cara y pecho negros. ♀ Hembra: verde oliva apagado con marcas faciales amarillas tenues y sin pecho negro.',
  },
  'diglossa plumbea': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Diglossa plumbea',
    diferenciasSexuales:
      '♂ Macho: gris azulado pizarra uniforme con pico ganchudo característico. ♀ Hembra: pardo oliváceo mate por encima y gris parduzco pálido por debajo.',
  },
  'ramphocelus passerinii': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Ramphocelus passerinii',
    diferenciasSexuales:
      '♂ Macho: negro aterciopelado con rabadilla rojo escarlata encendido y pico gris plateado. ♀ Hembra: cabeza gris parduzco, dorso oliva y pecho/rabadilla amarillo anaranjado cálido.',
  },
  'ramphocelus costaricensis': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Ramphocelus costaricensis',
    diferenciasSexuales:
      '♂ Macho: negro aterciopelado con rabadilla rojo escarlata brillante y pico gris plateado. ♀ Hembra: pecho y rabadilla anaranjado vivo contrastados con cabeza gris y dorso oliva.',
  },
  'chlorophonia callophrys': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Chlorophonia callophrys',
    diferenciasSexuales:
      '♂ Macho: corona azul celeste, ceja amarilla gruesa, dorso verde esmeralda, collar azul y vientre amarillo oro. ♀ Hembra: carece de ceja y vientre amarillo brillante; partes inferiores verde amarillento con corona azul reducida.',
  },
  'euphonia elegantissima': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Euphonia elegantissima',
    diferenciasSexuales:
      '♂ Macho: capucha azul turquesa, frente rufa, garganta y dorso azul-negro brillante y vientre canela dorado. ♀ Hembra: dorso verde oliva, frente rufa, corona azul celeste y vientre oliva amarillento.',
  },
  'euphonia luteicapilla': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Euphonia luteicapilla',
    diferenciasSexuales:
      '♂ Macho: corona amarilla brillante, garganta y dorso negro azulado lustroso y vientre amarillo intenso. ♀ Hembra: verde oliva por encima y amarillo verdoso uniforme por debajo.',
  },
  'euphonia anneae': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Euphonia anneae',
    diferenciasSexuales:
      '♂ Macho: corona castaño-rufa brillante, garganta y dorso negro violáceo y vientre amarillo intenso. ♀ Hembra: frente rufa más tenue, dorso verde oliva y pecho grisáceo.',
  },
  'euphonia hirundinacea': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Euphonia hirundinacea',
    diferenciasSexuales:
      '♂ Macho: frente amarilla, corona y dorso azul-negro lustroso y garganta y vientre completamente amarillos. ♀ Hembra: dorso verde oliva y partes inferiores blanquecinas con flancos amarillentos.',
  },
  'dacnis cayana': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Dacnis cayana',
    diferenciasSexuales:
      '♂ Macho: azul turquesa brillante con antifaz, garganta, espalda y cola negros. ♀ Hembra: verde brillante uniforme con cabeza azul turquesa y garganta gris.',
  },
  'chlorophanes spiza': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Chlorophanes spiza',
    diferenciasSexuales:
      '♂ Macho: plumaje verde azulado turquesa brillante con capucha negro azabache y pico amarillo vivo. ♀ Hembra: completamente verde hierba brillante sin capucha negra.',
  },
  'cyanerpes cyaneus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Cyanerpes cyaneus',
    diferenciasSexuales:
      '♂ Macho (reproductivo): azul violáceo intenso, corona turquesa brillante, espalda/alas negras y patas rojo brillante. ♀ Hembra: verde por encima, pecho verde pálido estriado y patas rojizas opacas.',
  },
  'icterus galbula': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Icterus galbula',
    diferenciasSexuales:
      '♂ Macho adulto: cabeza, espalda y alas negras contrastadas con pecho, vientre y rabadilla anaranjado fuego brillante y barra alar blanca. ♀ Hembra: dorso oliva parduzco, partes inferiores amarillo-anaranjado apagado y dos barras alares blancas.',
  },
  'icterus spurius': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Icterus spurius',
    diferenciasSexuales:
      '♂ Macho adulto: cabeza, espalda y cola negras con pecho, vientre y rabadilla castaño oscuro profundo. ♀ Hembra: dorso verde oliva y partes inferiores amarillo verdoso uniforme con dos barras alares blancas.',
  },
  'quiscalus mexicanus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Quiscalus mexicanus',
    diferenciasSexuales:
      '♂ Macho: mucho más grande, negro azabache con iridiscencia violácea/azulada, ojos amarillos y cola muy larga en quilla. ♀ Hembra: notablemente más pequeña, plumaje pardo chocolate oscuro con garganta y pecho más claros y cola más corta.',
  },
  'molothrus aeneus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Molothrus aeneus',
    diferenciasSexuales:
      '♂ Macho: negro lustroso con fuerte brillo bronceado en el cuerpo, collar nucal eréctil y ojos rojo intenso. ♀ Hembra: negro parduzco mate con poco brillo y collar menos marcado.',
  },
  'psarocolius montezuma': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Psarocolius montezuma',
    diferenciasSexuales:
      '♂ Macho: notablemente mayor (~50 cm), con pico negro y naranja más robusto y mejillas celestes más amplias. ♀ Hembra: de menor tamaño (~38 cm) y complexión más estilizada, conservando el patrón castaño y cola amarilla.',
  },
  'melanerpes hoffmannii': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Melanerpes hoffmannii',
    diferenciasSexuales:
      '♂ Macho: corona roja extensa que conecta con la nuca amarillo-dorada brillante. ♀ Hembra: corona grisácea o blanquecina sin parche rojo, manteniendo únicamente la nuca amarilla.',
  },
  'melanerpes formicivorus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Melanerpes formicivorus',
    diferenciasSexuales:
      '♂ Macho: parche rojo de la corona se extiende directamente hasta la banda frontal blanca. ♀ Hembra: una banda negra separa la frente blanca del parche rojo posterior de la corona.',
  },
  'melanerpes pucherani': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Melanerpes pucherani',
    diferenciasSexuales:
      '♂ Macho: corona y nuca completamente rojas desde la frente amarilla. ♀ Hembra: corona anterior negra separando la frente amarilla de la nuca roja.',
  },
  'dryobates villosus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Dryobates villosus',
    diferenciasSexuales:
      '♂ Macho: presenta parche rojo nítido en la parte posterior de la cabeza (nuca). ♀ Hembra: corona y nuca completamente negras sin mancha roja.',
  },
  'campephilus guatemalensis': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Campephilus guatemalensis',
    diferenciasSexuales:
      '♂ Macho: cabeza, cresta y garganta completamente rojo carmesí intenso. ♀ Hembra: frente, corona central y garganta negras, conservando rojo solo en los costados de la cabeza y cresta.',
  },
  'dryocopus lineatus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Dryocopus lineatus',
    diferenciasSexuales:
      '♂ Macho: frente, corona, cresta y bigotera malar rojo brillante. ♀ Hembra: frente y bigotera malar negras, manteniendo rojo únicamente en la parte posterior de la corona y cresta.',
  },
  'colaptes rubiginosus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Colaptes rubiginosus',
    diferenciasSexuales:
      '♂ Macho: franja malar (bigotera) rojo vivo además de la nuca roja. ♀ Hembra: carece de rojo en la bigotera (solo gris/oscuro moteado).',
  },
  'chloroceryle americana': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Chloroceryle americana',
    diferenciasSexuales:
      '♂ Macho: amplia banda pectoral castaño-rufa brillante sobre el pecho blanco. ♀ Hembra: carece de banda rufa; presenta una o dos bandas de manchas verde oscuro sobre el pecho blanco.',
  },
  'megaceryle torquata': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Megaceryle torquata',
    diferenciasSexuales:
      '♂ Macho: pecho y vientre completamente rufo canela uniforme debajo del collar blanco. ♀ Hembra: presenta una ancha banda gris azulada en el pecho separada del vientre rufo por una línea blanca.',
  },
  'tyrannus forficatus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Tyrannus forficatus',
    diferenciasSexuales:
      '♂ Macho adulto: cola ahorquillada extraordinariamente larga (hasta 20–25 cm) y flancos rosado salmón más intensos. ♀ Hembra: cola ahorquillada notablemente más corta y tono rosado más suave.',
  },
  'patagioenas speciosa': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Patagioenas speciosa',
    diferenciasSexuales:
      '♂ Macho: cabeza, cuello y manto castaño púrpura brillante con escamado blanco y negro muy contrastado; pico rojo vivo con punta blanca. ♀ Hembra: tono pardo grisáceo más apagado sin brillo púrpura intenso.',
  },
  'columbina talpacoti': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Columbina talpacoti',
    diferenciasSexuales:
      '♂ Macho: cuerpo castaño rojizo vino intenso con corona gris azulada contrastada. ♀ Hembra: plumaje pardo grisáceo uniforme más pálido.',
  },
  'falco peregrinus': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Falco peregrinus',
    diferenciasSexuales:
      'Dimorfismo de tamaño invertido (típico en rapaces): ♀ Hembra hasta un 25–30% más grande y pesada, con pecho más robusto. ♂ Macho ("torzuelo") notablemente más pequeño, esbelto y ágil.',
  },
  'falco columbarius': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Falco columbarius',
    diferenciasSexuales:
      '♂ Macho adulto: dorso gris azulado pizarra y talla más pequeña. ♀ Hembra: dorso pardo oscuro uniforme y tamaño corporal mayor (dimorfismo invertido).',
  },
  'falco sparverius': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Falco sparverius',
    diferenciasSexuales:
      '♂ Macho: coberteras alares gris azulado pizarra, espalda rufa poco barrada y cola rufa con una sola banda subterminal negra. ♀ Hembra: alas y dorso pardo rojizo densamente barrados de negro y cola con múltiples barras oscuras.',
  },
  'actitis macularius': {
    grupo: 'Aves',
    taxon: 'Aves',
    scientificName: 'Actitis macularius',
    diferenciasSexuales:
      'Dimorfismo sexual invertido (poliandria): ♀ Hembra ligeramente más grande y, en plumaje reproductivo, con manchas ventrales negras más densas y comportamiento territorial más activo que el ♂ Macho.',
  },

  // =========================================================================
  // MAMÍFEROS (Venados, Primates, Felinos, Mustélidos, Murciélagos, Marsupiales)
  // =========================================================================
  'odocoileus virginianus': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Odocoileus virginianus',
    diferenciasSexuales:
      '♂ Macho: desarrolla astas óseas ramificadas que muda anualmente, cuello más grueso en época de celo y mayor masa corporal. ♀ Hembra: carece de astas y presenta constitución más esbelta.',
  },
  'mazama temama': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Mazama temama',
    diferenciasSexuales:
      '♂ Macho: posee un par de astas cortas, rectas y sin ramificar (en forma de dagas de 8–12 cm) y cuello ligeramente más robusto. ♀ Hembra: sin astas y perfil cefálico más fino.',
  },
  'alouatta palliata': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Alouatta palliata',
    diferenciasSexuales:
      '♂ Macho: 20–30% más pesado, hueso hioides muy agrandado (garganta abultada y barba más densa para amplificar aullidos), caninos mayores y escroto blanco visible. ♀ Hembra: más liviana, garganta menos abultada y manto dorado lateral menos pronunciado.',
  },
  'saimiri oerstedii': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Saimiri oerstedii',
    diferenciasSexuales:
      '♂ Macho: ligeramente más grande, caninos más desarrollados y marcado aumento estacional de volumen en hombros y brazos durante la época reproductiva ("macho engordado"). ♀ Hembra: constitución más grácil y menor desarrollo muscular estacional.',
  },
  'cebus imitator': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Cebus imitator',
    diferenciasSexuales:
      '♂ Macho: hasta 25–30% más pesado, cabeza más ancha y caninos notablemente más largos y robustos. ♀ Hembra: menor tamaño corporal y frente blanca con mechón frontal más marcado.',
  },
  'puma concolor': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Puma concolor',
    diferenciasSexuales:
      '♂ Macho: 25–35% más pesado que la hembra, con hombros, cuello y cabeza más macizos y patas anteriores más anchas. ♀ Hembra: cuerpo más esbelto y ágil.',
  },
  'leopardus pardalis': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Leopardus pardalis',
    diferenciasSexuales:
      '♂ Macho: 15–25% más pesado, con cabeza más ancha y extremidades anteriores más gruesas. ♀ Hembra: talla menor y silueta más ligera.',
  },
  'eira barbara': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Eira barbara',
    diferenciasSexuales:
      '♂ Macho: hasta un 25–30% más grande y musculoso, con cuello más grueso y caninos más robustos. ♀ Hembra: cuerpo más delgado y cabeza más estrecha.',
  },
  'nasua narica': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Nasua narica',
    diferenciasSexuales:
      '♂ Macho adulto: mayor tamaño y peso, cabeza más ancha, caninos largos y comportamiento mayormente solitario ("pizote solo"). ♀ Hembra: más pequeña, esbelta y vive en grupos familiares junto a juveniles.',
  },
  'procyon lotor': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Procyon lotor',
    diferenciasSexuales:
      '♂ Macho: 10–20% más pesado con cráneo más ancho y cuello más grueso. ♀ Hembra: más liviana y de hocico ligeramente más fino.',
  },
  'didelphis marsupialis': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Didelphis marsupialis',
    diferenciasSexuales:
      '♀ Hembra: presenta marsupio (bolsa abdominal) con pezones internos para transportar a las crías. ♂ Macho: mayor tamaño promedio, cabeza más ancha y caninos más prominentes.',
  },
  'cuniculus paca': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Cuniculus paca',
    diferenciasSexuales:
      '♂ Macho: arcos cigomáticos (mejillas óseas) más expandidos y abultados que forman cámaras de resonancia, además de mayor peso promedio. ♀ Hembra: cabeza ligeramente más estrecha.',
  },
  'sturnira lilium': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Sturnira lilium',
    diferenciasSexuales:
      '♂ Macho adulto: glándulas odoríferas en los hombros muy activas con mechones de pelo anaranjado-rojizo o amarillo muy marcados (epaulettes). ♀ Hembra: manchas de los hombros más pálidas, reducidas o poco evidentes.',
  },
  'phyllostomus hastatus': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Phyllostomus hastatus',
    diferenciasSexuales:
      '♂ Macho: notablemente más pesado y robusto, con glándula gular en la garganta muy desarrollada (secreción olorosa para marcar territorio/harén). ♀ Hembra: menor tamaño y glándula gular pequeña o vestigial.',
  },
  'noctilio leporinus': {
    grupo: 'Mamíferos',
    taxon: 'Mamíferos',
    scientificName: 'Noctilio leporinus',
    diferenciasSexuales:
      '♂ Macho: más grande y pesado, con pelaje frecuentemente más anaranjado brillante y glándulas subaxilares muy desarrolladas. ♀ Hembra: más pequeña y de pelaje pardo-grisáceo más discreto.',
  },

  // =========================================================================
  // REPTILES (Iguanas, Basiliscos, Anolis, Gecos, Ameivas, Tortugas, Cocodrilos)
  // =========================================================================
  'iguana iguana': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Iguana iguana',
    diferenciasSexuales:
      '♂ Macho: cresta dorsal de espinas muy altas, papada gular grande, placa subtimpánica prominente, poros femorales muy marcados y coloración anaranjada intensa en época reproductiva. ♀ Hembra: espinas dorsales más bajas, papada menor y tono mayormente verde.',
  },
  'ctenosaura similis': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Ctenosaura similis',
    diferenciasSexuales:
      '♂ Macho: mayor tamaño corporal, cabeza y papada más anchas, cresta dorsal espinosa prominente, poros femorales grandes y manchas anaranjadas en temporada de apareamiento. ♀ Hembra: más pequeña, cresta baja y coloración más uniforme.',
  },
  'basiliscus plumifrons': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Basiliscus plumifrons',
    diferenciasSexuales:
      '♂ Macho: exhibe tres grandes crestas erguidas (en cabeza doble, dorso y base de la cola) de verde esmeralda intenso con puntos celestes. ♀ Hembra: carece de crestas dorsal y caudal, conservando solo un pequeño reborde cefálico.',
  },
  'basiliscus vittatus': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Basiliscus vittatus',
    diferenciasSexuales:
      '♂ Macho: cresta cefálica triangular alta y pronunciada hacia atrás y reborde dorsal desarrollado. ♀ Hembra: cresta cefálica muy reducida o casi ausente y dorso liso.',
  },
  'anolis cupreus': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Anolis cupreus',
    diferenciasSexuales:
      '♂ Macho: ligeramente mayor y despliega un llamativo abanico gular (papada) bicolor anaranjado en la base y amarillo en el borde. ♀ Hembra: sin abanico gular funcional (solo pliegue mínimo) y suele presentar banda dorsal clara.',
  },
  'anolis biporcatus': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Anolis biporcatus',
    diferenciasSexuales:
      '♂ Macho: abanico gular grande y colorido (blanco azulado con base anaranjada-rojiza) y base de la cola engrosada. ♀ Hembra: abanico gular mucho más reducido o ausente.',
  },
  'anolis pachypus': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Anolis pachypus',
    diferenciasSexuales:
      '♂ Macho: abanico gular grande de color rojo-anaranjado brillante con borde amarillento usado en despliegues territoriales. ♀ Hembra: abanico gular ausente o rudimentario y patrón dorsal frecuentemente con banda vertebral.',
  },
  'anolis tropidolepis': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Anolis tropidolepis',
    diferenciasSexuales:
      '♂ Macho: posee un abanico gular rojo púrpura intenso que extiende en el sotobosque del bosque nuboso. ♀ Hembra: carece de abanico gular desarrollado y muestra tonos pardos más crípticos.',
  },
  'sceloporus malachiticus': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Sceloporus malachiticus',
    diferenciasSexuales:
      '♂ Macho: verde esmeralda brillante en el dorso con parches ventrales azul turquesa intenso bordeados de negro y garganta azulada. ♀ Hembra: dorso verde oliva o pardo con manchas oscuras y vientre claro sin azul intenso.',
  },
  'gonatodes albogularis': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Gonatodes albogularis',
    diferenciasSexuales:
      '♂ Macho: cabeza y cuello amarillo dorado o anaranjado brillante contrastado con cuerpo gris azulado oscuro y garganta con línea azul. ♀ Hembra: cuerpo y cabeza completamente gris-pardo moteado críptico sin cabeza amarilla.',
  },
  'polychrus gutturosus': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Polychrus gutturosus',
    diferenciasSexuales:
      '♀ Hembra: notablemente más grande y robusta, con tonos verdes más uniformes. ♂ Macho: más pequeño y estilizado, con poros femorales más marcados y base caudal abultada.',
  },
  'holcosus festivus': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Holcosus festivus',
    diferenciasSexuales:
      '♂ Macho: mayor tamaño, cabeza más ancha y flancos/garganta con tonos azulados o rojizos metálicos más intensos en época reproductiva. ♀ Hembra: más pequeña con banda dorsal clara más definida.',
  },
  'holcosus undulatus': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Holcosus undulatus',
    diferenciasSexuales:
      '♂ Macho: cabeza más robusta, garganta anaranjada o roja intensa y barras laterales azul turquesa muy vistosas. ♀ Hembra: colores más sobrios en tonos pardos y garganta blanquecina.',
  },
  'holcosus quadrilineatus': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Holcosus quadrilineatus',
    diferenciasSexuales:
      '♂ Macho: cabeza más ancha, garganta con matiz anaranjado/amarillento y flancos más contrastados. ♀ Hembra: talla ligeramente menor y líneas longitudinales más uniformes.',
  },
  'trachemys venusta': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Trachemys venusta',
    diferenciasSexuales:
      '♀ Hembra: caparazón significativamente más grande y abombado con cola corta. ♂ Macho: más pequeño, cola más larga y gruesa (cloaca más allá del borde del caparazón) y con la edad suele oscurecerse (melanismo).',
  },
  'kinosternon scorpioides': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Kinosternon scorpioides',
    diferenciasSexuales:
      '♂ Macho: plastrón ligeramente cóncavo, cola larga y gruesa terminada en uña córnea y parches de escamas rugosas en las patas traseras. ♀ Hembra: plastrón plano y cola muy corta.',
  },
  'rhinoclemmys pulcherrima': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Rhinoclemmys pulcherrima',
    diferenciasSexuales:
      '♂ Macho: plastrón cóncavo y cola más larga y gruesa con cloaca distal. ♀ Hembra: caparazón ligeramente más grande y alto, plastrón plano y cola corta.',
  },
  'chelydra acutirostris': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Chelydra acutirostris',
    diferenciasSexuales:
      '♂ Macho: alcanza mayor tamaño corporal y presenta cola más larga con la abertura cloacal más alejada del borde del plastrón. ♀ Hembra: menor peso máximo y cloaca más cercana a la base caudal.',
  },
  'chelonia mydas': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Chelonia mydas',
    diferenciasSexuales:
      '♂ Macho adulto: cola muy larga y prensil que sobresale ampliamente del caparazón y uña curva larga en cada aleta delantera para sujetarse durante el apareamiento. ♀ Hembra: cola corta que apenas rebasa el caparazón y uñas cortas.',
  },
  'lepidochelys olivacea': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Lepidochelys olivacea',
    diferenciasSexuales:
      '♂ Macho adulto: cola larga y gruesa, plastrón ligeramente más suave/cóncavo y uñas curvas más largas en las aletas anteriores. ♀ Hembra: cola corta y caparazón ligeramente más abombado.',
  },
  'eretmochelys imbricata': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Eretmochelys imbricata',
    diferenciasSexuales:
      '♂ Macho adulto: cola mucho más larga y gruesa, plastrón cóncavo y uñas delanteras más largas y curvadas. ♀ Hembra: cola corta y plastrón plano.',
  },
  'dermochelys coriacea': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Dermochelys coriacea',
    diferenciasSexuales:
      '♂ Macho adulto: cola significativamente más larga que las aletas posteriores y cuerpo ligeramente más estrecho en la parte posterior. ♀ Hembra: cola corta y abdomen más voluminoso en época de anidación.',
  },
  'crocodylus acutus': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Crocodylus acutus',
    diferenciasSexuales:
      '♂ Macho adulto: alcanza longitudes mucho mayores (hasta 4–5 m), con cráneo y hocico más anchos y robustos. ♀ Hembra: talla máxima notablemente menor (~2.5–3.2 m) y perfil más estilizado.',
  },
  'caiman crocodilus': {
    grupo: 'Reptiles',
    taxon: 'Reptiles',
    scientificName: 'Caiman crocodilus',
    diferenciasSexuales:
      '♂ Macho adulto: supera los 2–2.5 m con cabeza más ancha y gruesa. ♀ Hembra: rara vez supera 1.4–1.6 m y presenta complexión más ligera.',
  },

  // =========================================================================
  // ANFIBIOS (Sapos, Ranas arborícolas, Venenosas, de Cristal, Salamandras)
  // =========================================================================
  'incilius luetkenii': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Incilius luetkenii',
    diferenciasSexuales:
      '♂ Macho: durante las primeras lluvias reproductivas cambia espectacularmente a color amarillo limón brillante y posee saco vocal y callosidades nupciales oscuras en el pulgar. ♀ Hembra: más grande y permanece pardo-grisácea con manchas oscuras todo el año.',
  },
  'incilius valliceps': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Incilius valliceps',
    diferenciasSexuales:
      '♂ Macho: más pequeño, garganta oscurecida con saco vocal inflable y callosidades nupciales en los dedos internos. ♀ Hembra: notablemente más grande y robusta, con garganta clara.',
  },
  'incilius fastidiosus': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Incilius fastidiosus',
    diferenciasSexuales:
      '♂ Macho: menor talla corporal, antebrazos ligeramente más gruesos y almohadillas nupciales en el pulgar durante el amplexo. ♀ Hembra: más grande y con abdomen más amplio.',
  },
  'agalychnis callidryas': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Agalychnis callidryas',
    diferenciasSexuales:
      '♀ Hembra: claramente más grande (~65–75 mm) y robusta. ♂ Macho: más pequeño (~50–58 mm), con saco vocal subgular y almohadillas nupciales oscuras en la base del pulgar.',
  },
  'agalychnis lemur': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Agalychnis lemur',
    diferenciasSexuales:
      '♀ Hembra: notablemente mayor (~40–52 mm) y más ancha. ♂ Macho: más pequeño (~30–40 mm), con saco vocal y callosidades nupciales discretas.',
  },
  'agalychnis saltator': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Agalychnis saltator',
    diferenciasSexuales:
      '♀ Hembra: mayor longitud corporal (~54–66 mm). ♂ Macho: más pequeño (~34–54 mm), con saco vocal y almohadillas nupciales oscuras en época de lluvias.',
  },
  'agalychnis spurrelli': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Agalychnis spurrelli',
    diferenciasSexuales:
      '♀ Hembra: más grande (~60–72 mm) y pesada. ♂ Macho: más estilizado (~48–56 mm), con saco vocal subgular y almohadillas nupciales en el primer dedo.',
  },
  'cruziohyla calcarifer': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Cruziohyla calcarifer',
    diferenciasSexuales:
      '♀ Hembra: mayor tamaño corporal (~75–87 mm). ♂ Macho: más pequeño (~56–81 mm), con saco vocal y almohadillas nupciales en la base del pulgar.',
  },
  'cruziohyla sylviae': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Cruziohyla sylviae',
    diferenciasSexuales:
      '♀ Hembra: mayor talla y cuerpo más ancho. ♂ Macho: más pequeño, con saco vocal y callosidades nupciales para el amplexo en el dosel.',
  },
  'ecnomiohyla miliaria': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Ecnomiohyla miliaria',
    diferenciasSexuales:
      '♂ Macho: desarrolla antebrazos muy hipertrofiados y una espina prepólica ósea puntiaguda y queratinizada en el pulgar usada en combates y amplexo, además de saco vocal. ♀ Hembra: antebrazos normales sin espina prepólica prominente.',
  },
  'ecnomiohyla sukia': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Ecnomiohyla sukia',
    diferenciasSexuales:
      '♂ Macho: antebrazos engrosados con espina prepólica queratinizada en el pulgar y saco vocal activo desde huecos de árboles. ♀ Hembra: carece de espina prepólica desarrollada y de saco vocal.',
  },
  'triprion spinosus': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Triprion spinosus',
    diferenciasSexuales:
      '♂ Macho: espinas occipitales/cefálicas más desarrolladas y agudas, almohadillas nupciales oscuras y saco vocal. ♀ Hembra: ligeramente más grande con espinas cefálicas más cortas.',
  },
  'smilisca baudinii': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Smilisca baudinii',
    diferenciasSexuales:
      '♂ Macho: más pequeño (~50–70 mm) con sacos vocales bilobulados oscuros muy dilatables en la garganta. ♀ Hembra: notablemente más grande (~60–90 mm) y con garganta lisa clara.',
  },
  'trachycephalus typhonius': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Trachycephalus typhonius',
    diferenciasSexuales:
      '♂ Macho: posee un par de grandes sacos vocales laterales oscuros que se inflan detrás de las comisuras de la boca al cantar. ♀ Hembra: más grande y carece de sacos vocales laterales.',
  },
  'dendropsophus ebraccatus': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Dendropsophus ebraccatus',
    diferenciasSexuales:
      '♂ Macho: más pequeño (~22–28 mm) con gran saco vocal amarillo translúcido bajo la garganta. ♀ Hembra: visiblemente más grande (~30–37 mm) y sin saco vocal.',
  },
  'duellmanohyla rufioculis': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Duellmanohyla rufioculis',
    diferenciasSexuales:
      '♀ Hembra: de mayor talla corporal (~35–42 mm). ♂ Macho: más pequeño (~26–32 mm), con saco vocal subgular y almohadillas nupciales en el pulgar.',
  },
  'leptodactylus pentadactylus': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Leptodactylus pentadactylus',
    diferenciasSexuales:
      '♂ Macho adulto: antebrazos muy musculosos e hipertrofiados, prominente espina negra en cada pulgar y par de espinas queratinizadas en el pecho. ♀ Hembra: brazos más delgados y sin espinas nupciales en pulgares ni pecho.',
  },
  'leptodactylus melanonotus': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Leptodactylus melanonotus',
    diferenciasSexuales:
      '♂ Macho: dos pequeñas espinas negras queratinizadas en la base de cada pulgar, saco vocal oscuro y talla menor. ♀ Hembra: ligeramente más grande y sin espinas en el pulgar.',
  },
  'lithobates vaillanti': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Lithobates vaillanti',
    diferenciasSexuales:
      '♂ Macho: tímpano visiblemente más grande que el diámetro del ojo, almohadillas nupciales en el pulgar y sacos vocales internos. ♀ Hembra: mayor tamaño corporal con tímpano igual o menor al ojo.',
  },
  'rhinophrynus dorsalis': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Rhinophrynus dorsalis',
    diferenciasSexuales:
      '♂ Macho: garganta extensible con saco vocal y finas espículas nupciales en hocico y antebrazos durante las explosiones reproductivas. ♀ Hembra: ligeramente mayor y sin saco vocal.',
  },
  'oophaga pumilio': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Oophaga pumilio',
    diferenciasSexuales:
      '♂ Macho: presenta garganta oscurecida (saco vocal subgular) muy visible al vocalizar en perchas territoriales. ♀ Hembra: garganta del mismo color que el pecho/vientre, sin saco vocal oscuro.',
  },
  'oophaga granulifera': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Oophaga granulifera',
    diferenciasSexuales:
      '♂ Macho: garganta ligeramente oscurecida y plegada por el saco vocal; comportamiento territorial activo. ♀ Hembra: garganta lisa sin pliegue vocal y ligeramente más robusta.',
  },
  'dendrobates auratus': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Dendrobates auratus',
    diferenciasSexuales:
      '♀ Hembra: ligeramente más grande y de abdomen más redondeado. ♂ Macho: más esbelto, con puntas de los dedos (discos digitales) proporcionalmente más anchas y saco vocal discreto.',
  },
  'phyllobates vittatus': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Phyllobates vittatus',
    diferenciasSexuales:
      '♀ Hembra: ligeramente mayor (~26–31 mm) y más ancha. ♂ Macho: menor talla (~22–26 mm) con pliegue vocal subgular al emitir trinos.',
  },
  'sachatamia ilex': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Sachatamia ilex',
    diferenciasSexuales:
      '♂ Macho: desarrolla una espina humeral visible al tacto/perfil en el brazo superior y saco vocal activo. ♀ Hembra: más grande y carece de espina humeral externa.',
  },
  'craugastor rugulosus': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Craugastor rugulosus',
    diferenciasSexuales:
      '♀ Hembra: alcanza casi el doble de tamaño que el macho (~60–85 mm) con tímpano menor al ojo. ♂ Macho: mucho más pequeño (~35–45 mm) con tímpano grande (igual o mayor al ojo) y almohadillas nupciales.',
  },
  'craugastor fleischmanni': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Craugastor fleischmanni',
    diferenciasSexuales:
      '♀ Hembra: marcadamente más grande y robusta, con tímpano pequeño. ♂ Macho: notablemente más pequeño con tímpano agrandado y callosidades nupciales.',
  },
  'craugastor gollmeri': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Craugastor gollmeri',
    diferenciasSexuales:
      '♀ Hembra: mucho más grande (~45–60 mm) con tímpano moderado. ♂ Macho: talla notablemente menor (~28–38 mm) con tímpano proporcionalmente mayor.',
  },
  'pristimantis cerasinus': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Pristimantis cerasinus',
    diferenciasSexuales:
      '♀ Hembra: mayor tamaño corporal (~25–35 mm). ♂ Macho: más pequeño (~17–24 mm), con saco vocal subgular translúcido.',
  },
  'bolitoglossa robusta': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Bolitoglossa robusta',
    diferenciasSexuales:
      '♂ Macho adulto: posee glándula mentoniana (abultamiento bajo la barbilla) y cirros nasolabiales prominentes, con menor talla promedio. ♀ Hembra: significativamente más grande y corpulenta, sin glándula mentoniana.',
  },
  'bolitoglossa pesrubra': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Bolitoglossa pesrubra',
    diferenciasSexuales:
      '♂ Macho: más estilizado, con glándula mentoniana submandibular y hocico ligeramente más cuadrado por los cirros nasolabiales. ♀ Hembra: más grande, cuerpo más ancho y sin glándula mentoniana.',
  },
  'bolitoglossa subpalmata': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Bolitoglossa subpalmata',
    diferenciasSexuales:
      '♂ Macho: presenta glándula mentoniana bajo la barbilla y menor longitud hocico-cloaca. ♀ Hembra: mayor tamaño corporal y abdomen más amplio durante la gravidez.',
  },
  'bolitoglossa lignicolor': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Bolitoglossa lignicolor',
    diferenciasSexuales:
      '♂ Macho: menor talla, con glándula mentoniana visible bajo la mandíbula y cirros nasolabiales cortos. ♀ Hembra: más grande y robusta, sin glándula mentoniana.',
  },
  'bolitoglossa schizodactyla': {
    grupo: 'Anfibios',
    taxon: 'Anfibios',
    scientificName: 'Bolitoglossa schizodactyla',
    diferenciasSexuales:
      '♂ Macho: presencia de glándula mentoniana y talla corporal algo menor. ♀ Hembra: más grande y carece de glándula mentoniana.',
  },

  // =========================================================================
  // INVERTEBRADOS (Insectos, Arácnidos y Crustáceos)
  // =========================================================================
  'phanaeus pyrois': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Phanaeus pyrois',
    diferenciasSexuales:
      '♂ Macho mayor: desarrolla un conspicuo cuerno cefálico curvo hacia atrás y pronoto ancho con prominencias laterales. ♀ Hembra: carece de cuerno cefálico (solo una quilla transversal baja) y pronoto redondeado.',
  },
  'dynastes hercules': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Dynastes hercules',
    diferenciasSexuales:
      '♂ Macho: posee enormes cuernos cefálico y pronotal (en forma de pinza) y élitros verde-oliva amarillentos con manchas negras. ♀ Hembra: completamente desprovista de cuernos, más corta y con élitros rugosos pardo-negruzcos cubiertos de fina pilosidad.',
  },
  'megasoma elephas': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Megasoma elephas',
    diferenciasSexuales:
      '♂ Macho: largo cuerno cefálico bifurcado en la punta y dos cuernos pronotales anteriores; gran tamaño. ♀ Hembra: sin cuernos y cuerpo más compacto.',
  },
  'chrysina chrysargyrea': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Chrysina chrysargyrea',
    diferenciasSexuales:
      '♂ Macho: uñas tarsales anteriores más gruesas y desiguales, tarsos más robustos y abdomen ligeramente cóncavo en el perfil ventral. ♀ Hembra: abdomen más convexo y pigidio más ancho para la oviposición.',
  },
  'chrysina resplendens': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Chrysina resplendens',
    diferenciasSexuales:
      '♂ Macho: tarsos y uñas anteriores engrosados y curvados para sujeción durante el apareamiento; perfil abdominal ventral algo aplanado. ♀ Hembra: abdomen más redondeado y uñas tarsales simétricas.',
  },
  'quesada gigas': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Quesada gigas',
    diferenciasSexuales:
      '♂ Macho: posee órganos productores de sonido (tímbalos) y amplios opérculos ventrales en la base del abdomen para emitir su potente canto crepuscular. ♀ Hembra: silenciosa (sin tímbalos) y presenta un ovipositor puntiagudo en el extremo abdominal.',
  },
  'fidicina mannifera': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Fidicina mannifera',
    diferenciasSexuales:
      '♂ Macho: cuenta con tímbalos y cubiertas operculares ventrales para cantar desde troncos y ramas altas. ♀ Hembra: carece de aparato estridulador y tiene extremo abdominal afilado con ovipositor.',
  },
  'bombus ephippiatus': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Bombus ephippiatus',
    diferenciasSexuales:
      '♀ Reina y obreras: poseen canastillas de polen (corbículas) en las patas traseras y aguijón; reinas notoriamente más grandes. ♂ Macho (zángano): sin aguijón ni corbículas, antenas más largas (13 segmentos) y pelaje facial más amarillento.',
  },
  'photinus sp.': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Photinus sp.',
    diferenciasSexuales:
      '♂ Macho: vuela emitiendo destellos específicos con órgano luminoso que ocupa dos segmentos abdominales completos y ojos compuestos más grandes. ♀ Hembra: responde desde la vegetación con órgano luminoso reducido a una mancha central en un solo segmento.',
  },
  'spartocera gigantea': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Spartocera gigantea',
    diferenciasSexuales:
      '♀ Hembra: ligeramente más grande con abdomen más ancho y placas genitales hendidas en el extremo ventral para la puesta de huevos. ♂ Macho: abdomen más estrecho terminado en cápsula genital redondeada (pigóforo).',
  },
  'morpho helenor': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Morpho helenor',
    diferenciasSexuales:
      '♂ Macho: banda dorsal azul metálico brillante más ancha y uniforme con bordes negros más estrechos. ♀ Hembra: ligeramente mayor, franja azul más angosta y márgenes negros más amplios con doble hilera de puntos blancos.',
  },
  'morpho menelaus': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Morpho menelaus',
    diferenciasSexuales:
      '♂ Macho: cara dorsal de las alas completamente azul iridiscente brillante con fino borde negro. ♀ Hembra: alas con amplios márgenes pardo-negruzcos decorados con manchas blancas y tono azul más restringido.',
  },
  'morpho cypris': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Morpho cypris',
    diferenciasSexuales:
      '♂ Macho: azul metálico deslumbrante atravesado por una banda transversal blanca nítida. ♀ Hembra: presenta morfo amarillo-anaranjado cálido con bordes oscuros (o morfo azul pálido mucho menos iridiscente).',
  },
  'rothschildia lebeau': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Rothschildia lebeau',
    diferenciasSexuales:
      '♂ Macho: antenas ampliamente plumosas (bipectinadas) para detectar feromonas a gran distancia y abdomen más delgado. ♀ Hembra: antenas finas casi filiformes y abdomen mucho más voluminoso.',
  },
  'danaus plexippus': {
    grupo: 'Invertebrados',
    taxon: 'Insectos',
    scientificName: 'Danaus plexippus',
    diferenciasSexuales:
      '♂ Macho: presenta dos puntos negros abultados (androconias) sobre una vena de cada ala posterior y venación negra más fina. ♀ Hembra: carece de puntos androconiales y muestra venas negras notablemente más gruesas.',
  },
  'pamphobeteus sp.': {
    grupo: 'Invertebrados',
    taxon: 'Arácnidos',
    scientificName: 'Pamphobeteus sp.',
    diferenciasSexuales:
      '♂ Macho adulto: patas proporcionalmente mucho más largas, espolones tibiales en el primer par de patas, bulbos copuladores en pedipalpos y marcado brillo violáceo/púrpura iridiscente en caparazón y fémures. ♀ Hembra: más robusta, abdomen grande y tonos pardo-negruzcos más sobrios.',
  },
  'psalmopoeus reduncus': {
    grupo: 'Invertebrados',
    taxon: 'Arácnidos',
    scientificName: 'Psalmopoeus reduncus',
    diferenciasSexuales:
      '♂ Macho adulto: patas largas y estilizadas, espolones tibiales, bulbos pedipalpales y coloración pardo-dorada más uniforme y pilosa. ♀ Hembra: cuerpo más macizo, patas más cortas y contraste más oscuro.',
  },
  'brachypelma / sericopelma sp.': {
    grupo: 'Invertebrados',
    taxon: 'Arácnidos',
    scientificName: 'Brachypelma / Sericopelma sp.',
    diferenciasSexuales:
      '♂ Macho adulto: patas notoriamente más largas, abdomen pequeño, ganchos tibiales y bulbos en la punta de los pedipalpos; vida adulta más corta tras la muda de madurez. ♀ Hembra: cuerpo más corpulento y pesado, pedipalpos simples y gran longevidad.',
  },
  'cupiennius salei': {
    grupo: 'Invertebrados',
    taxon: 'Arácnidos',
    scientificName: 'Cupiennius salei',
    diferenciasSexuales:
      '♀ Hembra: notablemente más grande y pesada, con abdomen voluminoso y coloración pardo-ocrácea cálida. ♂ Macho: más pequeño y liviano, con patas proporcionalmente más largas y pedipalpos con bulbos copuladores oscuros.',
  },
  'trichonephila clavipes': {
    grupo: 'Invertebrados',
    taxon: 'Arácnidos',
    scientificName: 'Trichonephila clavipes',
    diferenciasSexuales:
      'Dimorfismo extremo de tamaño: ♀ Hembra enorme (hasta 25–40 mm de cuerpo) con abdomen alargado dorado y penachos negros en las patas. ♂ Macho diminuto (4–6 mm), pardo oscuro y suele observarse en el borde de la tela de la hembra.',
  },
  'nephila clavipes': {
    grupo: 'Invertebrados',
    taxon: 'Arácnidos',
    scientificName: 'Nephila clavipes',
    diferenciasSexuales:
      'Dimorfismo extremo de tamaño: ♀ Hembra muy grande (25–40 mm) con abdomen dorado alargado y cepillos pilosos en las patas. ♂ Macho minúsculo (4–6 mm) de tono oscuro en la periferia de la telaraña.',
  },
  'argiope argentata': {
    grupo: 'Invertebrados',
    taxon: 'Arácnidos',
    scientificName: 'Argiope argentata',
    diferenciasSexuales:
      '♀ Hembra: grande, abdomen lobulado plateado con marcas amarillas y negras, dispuesta en forma de "X" en el centro de la tela. ♂ Macho: diminuto (4–5 veces menor), parduzco y discreto.',
  },
  'gasteracantha cancriformis': {
    grupo: 'Invertebrados',
    taxon: 'Arácnidos',
    scientificName: 'Gasteracantha cancriformis',
    diferenciasSexuales:
      '♀ Hembra: abdomen ancho, aplanado, blanco/amarillo o rojo con seis espinas puntiagudas muy llamativas. ♂ Macho: diminuto (~2–3 mm), sin espinas largas y con abdomen alargado pardo oscuro.',
  },
  'potamocarcinus magnus': {
    grupo: 'Invertebrados',
    taxon: 'Crustáceos',
    scientificName: 'Potamocarcinus magnus',
    diferenciasSexuales:
      '♂ Macho: abdomen ventral (pleon) estrecho y triangular en forma de "T" invertida y quela mayor notablemente más robusta y voluminosa. ♀ Hembra: abdomen ventral ancho y redondeado para incubar huevos y crías, con pinzas más simétricas.',
  },
  'ptychophallus spp.': {
    grupo: 'Invertebrados',
    taxon: 'Crustáceos',
    scientificName: 'Ptychophallus spp.',
    diferenciasSexuales:
      '♂ Macho: pleon ventral estrecho triangular (alberga los gonópodos diagnósticos) y quela mayor ligeramente más gruesa. ♀ Hembra: pleon ventral ancho y cupuliforme que cubre casi todo el esternón para proteger huevos y juveniles.',
  },
  'macrobrachium heterochirus': {
    grupo: 'Invertebrados',
    taxon: 'Crustáceos',
    scientificName: 'Macrobrachium heterochirus',
    diferenciasSexuales:
      '♂ Macho adulto: mayor tamaño corporal y segundo par de quelípedos (pinzas) extraordinariamente largos, gruesos, espinosos y robustos. ♀ Hembra: más pequeña, pinzas cortas y delgadas, y pleuras abdominales anchas para llevar huevos.',
  },
  'atya scabra': {
    grupo: 'Invertebrados',
    taxon: 'Crustáceos',
    scientificName: 'Atya scabra',
    diferenciasSexuales:
      '♂ Macho adulto: alcanza mayor talla con tercer par de patas caminadoras muy robustas, curvadas y cubiertas de tubérculos/espinas. ♀ Hembra: patas más estilizadas y abdomen más amplio para portar huevos en los rápidos.',
  },
};

export function findSexualDimorphismDefault(
  scientificName?: string | null,
): SexualDimorphismDefaultEntry | null {
  const key = normalizeSexualDimorphismKey(scientificName);
  if (!key) return null;
  return SEXUAL_DIMORPHISM_DEFAULTS[key] ?? null;
}

/**
 * Calcula un parche estrictamente no destructivo para especies con dimorfismo sexual
 * confirmado:
 * - Nunca sobrescribe `id`, `photoUrl`, `huellaUrl`, `sonidoUrl` ni ediciones previas del ADMIN.
 * - Si el ADMIN desactivó explícitamente `dimorfismoSexual: false`, lo respeta.
 * - Inicializa `fotoMachoUrl`/`fotoHembraUrl` y sus créditos con `photoUrl`/`fotoCredito`
 *   únicamente como respaldo temporal cuando aún no se han cargado fotos específicas.
 */
export function computeSexualDimorphismPatch(
  sp: SpeciesRecord,
): Partial<
  Pick<
    SpeciesRecord,
    | 'dimorfismoSexual'
    | 'fotoMachoUrl'
    | 'fotoMachoCredito'
    | 'fotoHembraUrl'
    | 'fotoHembraCredito'
    | 'diferenciasSexuales'
  >
> {
  const entry = findSexualDimorphismDefault(sp.scientificName);
  if (!entry) return {};

  // Si el ADMIN desactivó explícitamente el dimorfismo, respetar su decisión.
  if (sp.dimorfismoSexual === false) {
    return {};
  }

  const patch: Partial<
    Pick<
      SpeciesRecord,
      | 'dimorfismoSexual'
      | 'fotoMachoUrl'
      | 'fotoMachoCredito'
      | 'fotoHembraUrl'
      | 'fotoHembraCredito'
      | 'diferenciasSexuales'
    >
  > = {};

  if (sp.dimorfismoSexual !== true) {
    patch.dimorfismoSexual = true;
  }

  const fallbackPhotoUrl = (sp.photoUrl || '').trim();
  const fallbackPhotoCredit = (sp.fotoCredito || '').trim();

  if (!sp.fotoMachoUrl?.trim() && fallbackPhotoUrl) {
    patch.fotoMachoUrl = fallbackPhotoUrl;
  }
  if (!sp.fotoHembraUrl?.trim() && fallbackPhotoUrl) {
    patch.fotoHembraUrl = fallbackPhotoUrl;
  }
  if (!sp.fotoMachoCredito?.trim() && fallbackPhotoCredit) {
    patch.fotoMachoCredito = fallbackPhotoCredit;
  }
  if (!sp.fotoHembraCredito?.trim() && fallbackPhotoCredit) {
    patch.fotoHembraCredito = fallbackPhotoCredit;
  }
  if (!sp.diferenciasSexuales?.trim()) {
    patch.diferenciasSexuales = entry.diferenciasSexuales;
  }

  return patch;
}

export function getSexualDimorphismCatalogCounts(): Record<
  GrupoDimorfismoCBLS,
  number
> {
  const counts: Record<GrupoDimorfismoCBLS, number> = {
    Aves: 0,
    Mamíferos: 0,
    Reptiles: 0,
    Anfibios: 0,
    Invertebrados: 0,
  };
  for (const entry of Object.values(SEXUAL_DIMORPHISM_DEFAULTS)) {
    counts[entry.grupo] += 1;
  }
  return counts;
}

export interface MelanismDefaultEntry {
  scientificName: string;
  fotoMelanismoUrl: string;
  fotoMelanismoCredito?: string;
  notaMelanismo: string;
  /** Texto previo de dimorfismo que se limpia automáticamente si fue asignado antes */
  legacyDimorphismText?: string;
}

export const MELANISM_SPECIES_DEFAULTS: Record<string, MelanismDefaultEntry> = {
  'panthera onca': {
    scientificName: 'Panthera onca',
    fotoMelanismoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTTnRhHVYi1CE1uWg5HpxrFsW-HY-WlqwUmIwFv9IMF9tSsYWxhPqq3Rzrv&s=10',
    notaMelanismo:
      'El melanismo es una condición genética natural —no corresponde a otra especie ni a dimorfismo sexual— causada por una mutación dominante en el gen MC1R que produce un exceso de pigmento oscuro (melanina) en la piel y el pelaje. En el jaguar (Panthera onca), estos individuos, conocidos popularmente como «panteras negras», conservan bajo el pelaje oscuro el mismo patrón de rosetas (visible con luz directa o en ángulo), se presentan tanto en machos como en hembras y conviven y se reproducen normalmente con jaguares de pelaje manchado típico. En bosques húmedos y nubosos densos puede brindar ventaja de camuflaje en sotobosque sombrío y actividad nocturna.',
    legacyDimorphismText:
      '♂ Macho: 15–25% más grande y pesado, con cabeza visiblemente más ancha, cuello musculoso y huellas ligeramente mayores. ♀ Hembra: complexión más estilizada y cráneo más estrecho.',
  },
};

export function findMelanismDefault(
  scientificName?: string | null,
): MelanismDefaultEntry | null {
  const key = normalizeSexualDimorphismKey(scientificName);
  if (!key) return null;
  return MELANISM_SPECIES_DEFAULTS[key] ?? null;
}

/**
 * Calcula un parche no destructivo para especies con variación cromática por melanismo
 * (por ejemplo, Panthera onca):
 * - Asegura que NO se muestre como dimorfismo sexual cuando el registro aún conservaba el ajuste previo.
 * - Nunca sobrescribe `id`, `photoUrl`, `huellaUrl`, `sonidoUrl` ni ediciones personalizadas del ADMIN.
 */
export function computeMelanismPatch(
  sp: SpeciesRecord,
): Partial<
  Pick<
    SpeciesRecord,
    | 'dimorfismoSexual'
    | 'diferenciasSexuales'
    | 'tieneMelanismo'
    | 'fotoMelanismoUrl'
    | 'fotoMelanismoCredito'
    | 'notaMelanismo'
  >
> {
  const entry = findMelanismDefault(sp.scientificName);
  if (!entry) return {};

  const patch: Partial<
    Pick<
      SpeciesRecord,
      | 'dimorfismoSexual'
      | 'diferenciasSexuales'
      | 'tieneMelanismo'
      | 'fotoMelanismoUrl'
      | 'fotoMelanismoCredito'
      | 'notaMelanismo'
    >
  > = {};

  if (sp.dimorfismoSexual === true) {
    patch.dimorfismoSexual = false;
  }
  if (
    entry.legacyDimorphismText &&
    sp.diferenciasSexuales?.trim() === entry.legacyDimorphismText
  ) {
    patch.diferenciasSexuales = '';
  }

  // Si el ADMIN desactivó explícitamente el melanismo, respetar su decisión.
  if (sp.tieneMelanismo === false) {
    return patch;
  }

  if (sp.tieneMelanismo !== true) {
    patch.tieneMelanismo = true;
  }
  if (!sp.fotoMelanismoUrl?.trim() && entry.fotoMelanismoUrl) {
    patch.fotoMelanismoUrl = entry.fotoMelanismoUrl;
  }
  if (!sp.fotoMelanismoCredito?.trim() && entry.fotoMelanismoCredito) {
    patch.fotoMelanismoCredito = entry.fotoMelanismoCredito;
  }
  if (!sp.notaMelanismo?.trim() && entry.notaMelanismo) {
    patch.notaMelanismo = entry.notaMelanismo;
  }

  return patch;
}

export interface SpeciesPhotoSlideItem {
  label: string;
  src: string;
  credit?: string;
  license?: string;
  sourceUrl?: string;
  alt?: string;
}

export interface SpeciesPhotoGalleryConfig {
  slides?: SpeciesPhotoSlideItem[];
  noteTitle?: string;
  noteBody?: string;
  variantKind: 'dimorfismo' | 'melanismo' | 'none';
}

/**
 * Construye las vistas del carrusel fotográfico (Macho/Hembra para dimorfismo sexual,
 * o Pelaje típico / Melánico para variación cromática como el jaguar) y la nota explicativa
 * correspondiente para mostrar debajo de las fotos en Colección, Ficha y Visor ampliado.
 */
export function buildSpeciesPhotoGallery(
  sp: SpeciesRecord | null | undefined,
  options?: { includePhotoTagInAlt?: boolean },
): SpeciesPhotoGalleryConfig {
  if (!sp) {
    return { variantKind: 'none' };
  }

  const altSuffix =
    options?.includePhotoTagInAlt && sp.photoTag ? ` — ${sp.photoTag}` : '';
  const fallbackPhotoUrl = (sp.photoUrl || '').trim();

  if (sp.dimorfismoSexual) {
    const machoUrl = (sp.fotoMachoUrl || '').trim() || fallbackPhotoUrl;
    const hembraUrl = (sp.fotoHembraUrl || '').trim() || fallbackPhotoUrl;
    const slides: SpeciesPhotoSlideItem[] = [];
    if (machoUrl && hembraUrl) {
      slides.push(
        {
          label: 'Macho',
          src: machoUrl,
          credit: sp.fotoMachoCredito?.trim() || sp.fotoCredito,
          license: sp.fotoLicencia,
          sourceUrl: sp.fotoFuenteUrl,
          alt: `${sp.commonName} (Macho)${altSuffix}`,
        },
        {
          label: 'Hembra',
          src: hembraUrl,
          credit: sp.fotoHembraCredito?.trim() || sp.fotoCredito,
          license: sp.fotoLicencia,
          sourceUrl: sp.fotoFuenteUrl,
          alt: `${sp.commonName} (Hembra)${altSuffix}`,
        },
      );
      if (sp.tieneMelanismo && sp.fotoMelanismoUrl?.trim()) {
        slides.push({
          label: 'Melánico',
          src: sp.fotoMelanismoUrl.trim(),
          credit: sp.fotoMelanismoCredito?.trim() || sp.fotoCredito,
          license: sp.fotoLicencia,
          sourceUrl: sp.fotoFuenteUrl,
          alt: `${sp.commonName} (Melánico)${altSuffix}`,
        });
      }
    }
    return {
      slides: slides.length >= 2 ? slides : undefined,
      noteTitle: 'Diferencias físicas (♂ / ♀)',
      noteBody: sp.diferenciasSexuales?.trim() || undefined,
      variantKind: 'dimorfismo',
    };
  }

  if (sp.tieneMelanismo) {
    const melanismoUrl = (sp.fotoMelanismoUrl || '').trim();
    const slides: SpeciesPhotoSlideItem[] =
      fallbackPhotoUrl && melanismoUrl
        ? [
            {
              label: 'Pelaje típico',
              src: fallbackPhotoUrl,
              credit: sp.fotoCredito,
              license: sp.fotoLicencia,
              sourceUrl: sp.fotoFuenteUrl,
              alt: `${sp.commonName} (Pelaje típico)${altSuffix}`,
            },
            {
              label: 'Melánico',
              src: melanismoUrl,
              credit: sp.fotoMelanismoCredito?.trim() || sp.fotoCredito,
              license: sp.fotoLicencia,
              sourceUrl: sp.fotoFuenteUrl,
              alt: `${sp.commonName} (Melánico)${altSuffix}`,
            },
          ]
        : [];
    return {
      slides: slides.length >= 2 ? slides : undefined,
      noteTitle: 'Condición de melanismo',
      noteBody: sp.notaMelanismo?.trim() || undefined,
      variantKind: 'melanismo',
    };
  }

  return { variantKind: 'none' };
}

