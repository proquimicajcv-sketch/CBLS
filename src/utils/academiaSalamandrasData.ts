import type {
  AcademiaNavigationTarget,
  AcademiaSalamandrasContent,
  AcademiaSalamandrasProgress,
} from '../types/academia';
import type { SpeciesRecord } from '../types/cbls';

export const ACADEMIA_CONTENT_KEY = 'salamandras_content_v1' as const;
export const ACADEMIA_PROGRESS_KEY = 'salamandras_progress_v1' as const;

export function createDefaultAcademiaSalamandrasContent(): AcademiaSalamandrasContent {
  return {
    id: ACADEMIA_CONTENT_KEY,
    tituloGeneral: 'Academia CBLS: Salamandras',
    subtituloGeneral: 'Laboratorio Plethodontidae',
    ejeGeografico:
      'Eje El Empalme – Zona de los Santos – Cerro de la Muerte – Pérez Zeledón',
    updatedAt: '2026-12-19T00:00:00.000Z',
    stations: {
      'estacion-1': {
        id: 'estacion-1',
        numero: '01',
        titulo: 'Gradiente Altitudinal y Anatomía',
        subtitulo: '«Islas en el Cielo» y biología Plethodontidae',
        resumen:
          'Explora cómo cambia el ensamblaje de salamandras desde los valles húmedos de Los Santos hasta el páramo del Cerro de la Muerte y domina sus 5 rasgos anatómicos clave.',
        notaDestacada:
          'Todas las salamandras de Costa Rica pertenecen a la familia Plethodontidae: carecen de pulmones y dependen de piel húmeda intacta para sobrevivir.',
      },
      'estacion-2': {
        id: 'estacion-2',
        numero: '02',
        titulo: 'Comparador de Géneros y Microhábitats',
        subtitulo: 'Bolitoglossa · Nototriton · Oedipina',
        resumen:
          'Distingue en segundos los tres géneros del corredor por morfología corporal, proporción de patas, microhábitat y conteo de surcos costales.',
        notaDestacada:
          'El microhábitat y la silueta corporal separan el género antes de intentar asignar especie.',
      },
      'estacion-3': {
        id: 'estacion-3',
        numero: '03',
        titulo: 'Bolitoglossa de Altura y Bosque Nuboso',
        subtitulo: 'Fichas diagnósticas comparadas del corredor',
        resumen:
          'Compara las cuatro especies clave de altura y transición nubosa. Recuerda: el color dorsal por sí solo nunca basta para confirmar especie.',
        notaDestacada:
          'Combina siempre localidad + altitud + grado de palmadura + vista dorsal, lateral y ventral.',
      },
      'estacion-4': {
        id: 'estacion-4',
        numero: '04',
        titulo: 'Especies Crípticas y Curaduría sp.',
        subtitulo: 'Cautela taxonómica y simulador de decisiones en campo',
        resumen:
          'Aprende cuándo detener la identificación a nivel de género (Bolitoglossa sp. o Nototriton sp.) para mantener la calidad científica de la base de datos CBLS.',
        notaDestacada:
          'Un registro honesto como género sp. con buena foto vale más que un epíteto forzado y erróneo.',
      },
      'estacion-5': {
        id: 'estacion-5',
        numero: '05',
        titulo: 'Bioseguridad, Muestreo Ético y Fotografía',
        subtitulo: 'Prevención Bd / Bsal, protocolo de 60 s y reto de vereda',
        resumen:
          'Aplica la bioseguridad mínima entre cuencas, ejecuta la secuencia de 4 fotos diagnósticas sin estresar al individuo y pon a prueba los mitos más frecuentes.',
        notaDestacada:
          'Cero químicos en manos, guantes húmedos solo si es imprescindible reubicar y reposición exacta de troncos y musgo.',
      },
    },
    altitudeBands: [
      {
        id: 'band-santos-rivas',
        nombre: 'Zona de los Santos / San Gerardo de Rivas',
        minM: 1200,
        maxM: 2050,
        clima: 'Templado húmedo a muy húmedo · 14–21 °C · neblina vespertina',
        vegetacion:
          'Bosque premontano y montano bajo, bordes de quebrada, cafetales con sombra densa y parches de bosque secundario húmedo.',
        especiesClave:
          'Bolitoglossa tica (transición), Bolitoglossa subpalmata (sectores altos), Oedipina en hojarasca profunda y madera podrida.',
        notasCampo:
          'Revisa nocturnamente hojas anchas cerca de quebradas y troncos caídos muy húmedos; registra siempre altitud y vertiente.',
      },
      {
        id: 'band-empalme',
        nombre: 'El Empalme y Robledales Montanos',
        minM: 2051,
        maxM: 2850,
        clima: 'Frío y saturado de neblina · 9–15 °C · alta humedad epífita',
        vegetacion:
          'Robledales de altura (Quercus costaricensis / Q. copeyensis), sotobosque de bambú (Chusquea), bromelias y cojines gruesos de briófitas.',
        especiesClave:
          'Bolitoglossa pesrubra, Bolitoglossa nigrescens, Bolitoglossa subpalmata, Nototriton sp. en cojines densos de musgo.',
        notasCampo:
          'Zona de contacto altitudinal crítica: coexisten varias Bolitoglossa con coloración solapada. Fotografía siempre patas y costado.',
      },
      {
        id: 'band-cerro-muerte',
        nombre: 'Macizo del Cerro de la Muerte y Páramo',
        minM: 2851,
        maxM: 3500,
        clima: 'Frío extremo nocturno · 2–10 °C · radiación alta diurna y escarcha ocasional',
        vegetacion:
          'Bosque enano nuboso, turberas, macollas de Chusquea subtessellata, sombrilla de pobre (Gunnera) y páramo subalpino («islas en el cielo»).',
        especiesClave:
          'Bolitoglossa pesrubra (muy abundante bajo piedras/troncos) y poblaciones de altura de Bolitoglossa nigrescens / B. subpalmata.',
        notasCampo:
          'Microhábitats térmicos bajo rocas planas y bases de bambú son vitales; devuelve cada refugio exactamente a su posición original.',
      },
    ],
    estacion1Anatomia: [
      {
        id: 'anat-respiracion',
        titulo: 'Respiración cutánea y bucofaríngea (sin pulmones)',
        subtitulo: 'Intercambio gaseoso directo por piel húmeda',
        etiqueta: 'Fisiología crítica',
        rangoAltitudinal: 'Todo el gradiente (1.200–3.400+ m)',
        descripcion:
          'Los pletodóntidos carecen por completo de pulmones. El oxígeno se difunde a través de una piel sumamente delgada, vascularizada y cubierta por una película mucosa constante, complementada por el revestimiento bucofaríngeo.',
        notasCampo:
          'Si la piel se reseca por viento, flash prolongado, calor de la mano o residuos de DEET/bloqueador, el animal sufre asfixia rápida o intoxicación cutánea.',
        imagenUrl: '/assets/aistudio/image_cb9c9fd1.png',
        imagenCredito: 'reynerfoto_naturalistacr',
      },
      {
        id: 'anat-surco-nasolabial',
        titulo: 'Surco nasolabial',
        subtitulo: 'Ranura vertical de la narina al labio superior',
        etiqueta: 'Carácter diagnóstico Plethodontidae',
        rangoAltitudinal: 'Presente en los 3 géneros',
        descripcion:
          'Pequeña hendidura capilar que desciende desde cada orificio nasal hasta el borde del labio superior. Conduce moléculas químicas hacia el órgano vomeronasal para detectar feromonas, límites territoriales y rastros de presas.',
        notasCampo:
          'En fotografía macro lateral del rostro se aprecia como una fina línea brillante vertical bajo la narina; es la firma diagnóstica de la familia.',
        imagenUrl: '/assets/aistudio/surco-nasolabial_eb63b789.jpeg',
        imagenCredito: 'reynerfoto_naturalistacr',
      },
      {
        id: 'anat-desarrollo-directo',
        titulo: 'Desarrollo directo (sin renacuajos)',
        subtitulo: 'Huevos terrestres y cuidado parental',
        etiqueta: 'Reproducción terrestre',
        rangoAltitudinal: 'Bosque húmedo a páramo',
        descripcion:
          'No requieren charcos ni quebradas para reproducirse: depositan racimos de huevos gelatinosos en musgo saturado, interior de troncos podridos o axilas de bromelias. De cada huevo nace una salamandra en miniatura completamente formada.',
        notasCampo:
          'La hembra suele permanecer enroscada sobre la puesta protegiéndola contra hongos y depredadores. Si descubres una puesta, toma una sola foto sin tocarla y cierra suavemente el refugio.',
        imagenUrl: '/assets/aistudio/image_e51f1f8f.png',
        imagenCredito: 'reynerfoto_naturalistacr',
      },
      {
        id: 'anat-lengua-balistica',
        titulo: 'Lengua proyectable balística',
        subtitulo: 'Aparato hioides de disparo en milisegundos',
        etiqueta: 'Alimentación',
        rangoAltitudinal: 'Depredadores de microfauna',
        descripcion:
          'Al liberarse de la función respiratoria pulmonar, el esqueleto hioides evolucionó en un mecanismo elástico que proyecta la lengua pegajosa a gran velocidad para capturar colémbolos, ácaros, hormigas y pequeños dípteros.',
        notasCampo:
          'Observarlas de noche en quietud sobre hojas húmedas (VES) permite presenciar su postura de acecho sin perturbarlas.',
        imagenUrl:
          '/assets/aistudio/Gemini_Generated_Image_ce66edf86658d7ee_12c97017.jpeg',
        imagenCredito: 'Generada con IA',
      },
      {
        id: 'anat-autotomia-caudal',
        titulo: 'Autotomía caudal',
        subtitulo: 'Desprendimiento defensivo y regeneración',
        etiqueta: 'Defensa y curaduría',
        rangoAltitudinal: 'Frecuente en adultos de altura',
        descripcion:
          'Ante un depredador pueden desprender la cola mediante planos de fractura especializados; la cola sigue moviéndose como distractor mientras el individuo escapa. Luego regeneran tejido caudal, frecuentemente más corto, liso o con cambio brusco de grosor/color.',
        notasCampo:
          'NUNCA sujetes una salamandra por la cola. En Captura Express anota siempre si la cola está intacta, truncada o regenerada para evitar errores de medición en curaduría.',
        imagenUrl: '/assets/aistudio/image_a066d325.png',
        imagenCredito: 'Abraham Otoya',
      },
    ],
    estacion2Generos: [
      {
        id: 'gen-bolitoglossa',
        titulo: 'Bolitoglossa',
        subtitulo: 'Salamandras trepadoras y de páramo',
        etiqueta: 'Género más diverso en CBLS',
        rangoAltitudinal: '~1.200–3.400+ m s. n. m.',
        generoKey: 'bolitoglossa',
        tamano: '4 a >12 cm LHC (cuerpo robusto a moderado)',
        extremidades: 'Patas bien desarrolladas; dedos palmados o parcialmente palmados',
        surcosCostales: 'Típicamente 13 surcos costales',
        microhabitat:
          'Terrestres y semi-arbóreas: bajo troncos, piedras, bases de Chusquea o activas de noche sobre bromelias y hojas anchas (p. ej. Gunnera).',
        descripcion:
          'Cuerpo robusto a moderadamente esbelto con dedos anchos unidos por membrana interdigital que facilita adherirse a superficies húmedas verticales durante la noche.',
        notasCampo:
          'Alta variabilidad de color dentro de una misma especie: prioriza foto de palma/dedos, vista lateral y altitud exacta.',
        imagenUrl: '/assets/aistudio/image_6772b35f.png',
        imagenCredito: 'Reynerfoto_naturalistacr · Bolitoglossa colonnea',
      },
      {
        id: 'gen-nototriton',
        titulo: 'Nototriton',
        subtitulo: 'Salamandras musgueras diminutas',
        etiqueta: 'Especialistas de briófitas',
        rangoAltitudinal: '~1.400–2.800 m s. n. m.',
        generoKey: 'nototriton',
        tamano: '2–4 cm de longitud total (diminutas y gráciles)',
        extremidades: 'Extremidades y dedos muy cortos; orificios nasales proporcionalmente grandes',
        surcosCostales: 'Usualmente 13 surcos costales (cuerpo fino)',
        microhabitat:
          'Estrictamente dependientes de cojines densos de musgo, hepáticas y bromelias con humus saturado en bosques muy húmedos.',
        descripcion:
          'Salamandras crípticas de tamaño minúsculo, adaptadas a microespacios dentro de tapetes de musgo y epífitas. Muy sensibles a la fragmentación y desecación del dosel.',
        notasCampo:
          'Por su tamaño y parecido entre especies crípticas, suele ser más responsable curarlas como Nototriton sp. salvo confirmación experta.',
        imagenUrl: '/assets/aistudio/image_831c7116.png',
        imagenCredito: 'Reynerfoto_naturalistacr · Nototriton tapanti',
      },
      {
        id: 'gen-oedipina',
        titulo: 'Oedipina',
        subtitulo: 'Salamandras lombriz (fosoriales)',
        etiqueta: 'Especialistas subterráneas',
        rangoAltitudinal: '~1.200–2.600 m s. n. m.',
        generoKey: 'oedipina',
        tamano: 'Cuerpo cilíndrico muy alargado y cola extraordinariamente larga',
        extremidades: 'Patas diminutas muy separadas entre sí',
        surcosCostales: '17 a 21+ surcos costales bien marcados',
        microhabitat:
          'Subterráneas y fosoriales en hojarasca profunda, entramados de raíces y troncos podridos en avanzado estado de descomposición.',
        descripcion:
          'Silueta vermiforme inconfundible que permite desplazarse por galerías húmedas del suelo. Suelen aparecer tras lluvias intensas o al revisar materia orgánica descompuesta.',
        notasCampo:
          'Una foto lateral nítida que permita contar ≥17 surcos costales confirma el género de inmediato; evita exponerlas a luz fuerte o aire seco.',
        imagenUrl: '/assets/aistudio/image_31a91dbf.png',
        imagenCredito: 'Reynerfoto_naturalistacr · Oedipina poelzi',
      },
    ],
    estacion2NotaSurcos: {
      titulo: 'Clave de campo: conteo de surcos costales',
      descripcion:
        'Los surcos costales son las hendiduras verticales paralelas a lo largo del flanco entre la inserción de la pata delantera (axila) y la pata trasera (ingle). Contarlos sobre una fotografía lateral nítida separa limpiamente Oedipina (17–21+) de Bolitoglossa y Nototriton (~13).',
      notasCampo:
        'Consejo fotográfico: coloca la cámara paralela al costado del animal con luz difusa lateral suave para que las hendiduras proyecten micro-sombras claras sin manipular al ejemplar.',
    },
    estacion3Bolitoglossa: [
      {
        id: 'sp-b-pesrubra',
        titulo: 'Bolitoglossa pesrubra',
        subtitulo: 'Salamandra de patas rojas / altura',
        etiqueta: 'Polimórfica de alta montaña',
        rangoAltitudinal: '~2.000–3.400+ m s. n. m.',
        generoKey: 'bolitoglossa',
        descripcion:
          'Especie robusta y notablemente polimórfica: puede presentar dorso pardo, rojizo, anaranjado, ocre o moteado oscuro, a menudo con tonos rojizos en extremidades o flancos. Abundante a lo largo de El Empalme, Zona de los Santos alta y Macizo del Cerro de la Muerte.',
        notasCampo:
          'NUNCA identifiques solo por coloración roja o parda. Documenta la localidad, altitud, vista lateral y grado de membrana interdigital.',
        imagenUrl:
          '/assets/aistudio/WhatsApp_Image_2026-12-19_at_17.31.46_6954a639.jpeg',
        imagenCredito: '@ElProfeCaminos',
      },
      {
        id: 'sp-b-tica',
        titulo: 'Bolitoglossa tica',
        subtitulo: 'Salamandra tica de transición nubosa',
        etiqueta: 'Bosque nuboso y transición',
        rangoAltitudinal: '~1.400–2.600 m s. n. m.',
        generoKey: 'bolitoglossa',
        descripcion:
          'De complexión esbelta a moderada, con tonalidades pardas a pardo-rojizas y patrón dorsal sutil. Habita bosques muy húmedos montanos bajos y la franja de transición nubosa hacia Pérez Zeledón.',
        notasCampo:
          'Requiere secuencia completa (foto dorsal + lateral + ventral cuando sea posible sin estrés + coordenadas/altitud verificadas) para distinguirla en zonas de solapamiento.',
        imagenUrl: '/assets/aistudio/image_c421c08d.png',
        imagenCredito: 'Reptiles y Anfibios del Rodeo - ZPC Escazú',
      },
      {
        id: 'sp-b-nigrescens',
        titulo: 'Bolitoglossa nigrescens',
        subtitulo: 'Salamandra negruzca de robledal',
        etiqueta: 'Robledales y madera podrida',
        rangoAltitudinal: '~1.800–3.100 m s. n. m.',
        generoKey: 'bolitoglossa',
        descripcion:
          'Especie compacta de coloración oscura a negruzca, frecuentemente asociada a robledales maduros (Quercus), corteza suelta, musgo grueso y troncos en descomposición en el corredor montano.',
        notasCampo:
          'Presta atención a marcas de regeneración caudal (colas más cortas o de textura distinta) y fotografía la mano/pie para verificar la forma de los dedos.',
        imagenUrl: '/assets/aistudio/image_eb0d67f9.png',
        imagenCredito: 'tavomurilloo',
      },
      {
        id: 'sp-b-subpalmata',
        titulo: 'Bolitoglossa subpalmata',
        subtitulo: 'Salamandra subpalmada',
        etiqueta: 'Membrana interdigital marcada',
        rangoAltitudinal: '~1.500–3.300 m s. n. m.',
        generoKey: 'bolitoglossa',
        descripcion:
          'Reconocible por sus dedos marcadamente palmados (membrana interdigital notoria) y dorso oscuro que puede presentar líneas, bandas o manchas claras o cálidas.',
        notasCampo:
          'Una foto macro nítida de una extremidad apoyada sobre musgo o corteza es la evidencia clave para evaluar el grado de palmadura sin sujetar al individuo.',
        imagenUrl: '/assets/aistudio/image_1fddd1a2.png',
        imagenCredito: 'kevinvenegas_wildlife',
      },
    ],
    estacion4GuiaCautela: [
      {
        id: 'cautela-efecto-borde',
        titulo: 'Zonas de contacto altitudinal y efecto borde',
        subtitulo: 'Solapamiento entre 1.800 y 2.600 m',
        etiqueta: 'Curaduría CBLS',
        descripcion:
          'En sectores de transición como El Empalme y cabeceras hacia Pérez Zeledón coexisten varias especies de Bolitoglossa con coloraciones solapadas. Además, bajo dosel cerrado el GPS puede derivar decenas de metros en altitud.',
        notasCampo:
          'Verifica siempre la altitud en el mapa topográfico o altímetro y evita asumir una especie únicamente por la cota aproximada del teléfono.',
      },
      {
        id: 'cautela-cripticas',
        titulo: 'Cuándo etiquetar Nototriton sp. u Oedipina sp.',
        subtitulo: 'Integridad científica ante especies crípticas',
        etiqueta: 'Regla de oro taxonómica',
        descripcion:
          'Las salamandras musgueras (Nototriton) y lombriz (Oedipina) presentan especies crípticas que requieren caracteres finos (dentición, proporciones o genética) imposibles de confirmar en una foto rápida de vereda.',
        notasCampo:
          'Guardar el registro como género sp. con fotos claras, altitud y microhábitat permite que especialistas y curadores validen el dato sin contaminar el catálogo con falsos positivos.',
      },
    ],
    estacion4SimuladorCasos: [
      {
        id: 'sim-caso-1',
        titulo: 'Caso 1 · Salamandra rojiza en hoja sin foto de patas',
        contexto:
          'Observas de noche a 2.250 m en El Empalme una salamandra robusta con dorso rojizo-anaranjado. Solo lograste una foto dorsal rápida antes de que entrara al musgo; no hay foto de extremidades ni vista lateral.',
        altitud: '2.250 m s. n. m.',
        evidenciaDisponible: '1 foto dorsal borrosa de patas, color rojizo, localidad El Empalme.',
        imagenUrl:
          '/assets/aistudio/Gemini_Generated_Image_fd5357b953902595_10608497.jpeg',
        imagenCredito: 'Generada con IA',
        opciones: [
          {
            id: 'opt-1a',
            texto: 'Confirmarla de inmediato como Bolitoglossa pesrubra por el color rojizo.',
            esCorrecta: false,
            retroalimentacion:
              'Incorrecto. B. pesrubra es polimórfica y en esa franja altitudinal (2.250 m) coexiste con otras Bolitoglossa que también pueden mostrar tonos rojizos o pardos. El color aislado nunca confirma especie.',
          },
          {
            id: 'opt-1b',
            texto: 'Registrarla como Bolitoglossa sp. (Pendiente de curaduría) anotando altitud y microhábitat.',
            esCorrecta: true,
            retroalimentacion:
              'Correcto. Sin vista clara de la palmadura interdigital ni flanco, lo científicamente riguroso es etiquetar Bolitoglossa sp. y aportar altitud, microhábitat y la foto dorsal para revisión curatorial.',
          },
          {
            id: 'opt-1c',
            texto: 'Capturarla y llevarla al campamento para fotografiarla al día siguiente.',
            esCorrecta: false,
            retroalimentacion:
              'Incorrecto. Extraer o retener salamandras sin pulmones provoca estrés térmico, deshidratación y riesgo sanitario. Nunca se colectan ni retienen ejemplares en monitoreo participativo.',
          },
        ],
      },
      {
        id: 'sim-caso-2',
        titulo: 'Caso 2 · Ejemplar diminuto (~3 cm) dentro de musgo saturado',
        contexto:
          'En un robledal muy húmedo a 2.100 m observas una salamandra minúscula de unos 3 cm de longitud total, dedos muy cortos y narinas grandes asomándose entre hepáticas.',
        altitud: '2.100 m s. n. m.',
        evidenciaDisponible: 'Foto dorsal con escala aproximada; tamaño 3 cm; cojín de musgo.',
        imagenUrl:
          '/assets/aistudio/Gemini_Generated_Image_a9f57ce9099eaf2a_0f74e651.jpeg',
        imagenCredito: 'Generada con IA',
        opciones: [
          {
            id: 'opt-2a',
            texto: 'Asignarla a una especie específica de Nototriton solo por la provincia.',
            esCorrecta: false,
            retroalimentacion:
              'Incorrecto. Las especies de Nototriton son altamente crípticas y microendémicas; asignar un epíteto solo por mapa sin diagnóstico fino introduce errores en la base de datos.',
          },
          {
            id: 'opt-2b',
            texto: 'Etiquetarla como Nototriton sp. con foto nítida, altitud y detalle del musgo.',
            esCorrecta: true,
            retroalimentacion:
              'Correcto. El tamaño diminuto, patas muy cortas, narinas grandes y microhábitat de musgo confirman el género Nototriton, mientras que sp. respeta la cautela taxonómica ante especies crípticas.',
          },
          {
            id: 'opt-2c',
            texto: 'Clasificarla como juvenil recién nacido de Oedipina.',
            esCorrecta: false,
            retroalimentacion:
              'Incorrecto. Oedipina presenta cuerpo sumamente alargado con 17–21+ surcos costales y hábitos fosoriales en hojarasca/madera podrida, no el cuerpo corto de musgo típico de Nototriton.',
          },
        ],
      },
      {
        id: 'sim-caso-3',
        titulo: 'Caso 3 · Individuo oscuro con cola regenerada en zona de contacto',
        contexto:
          'A 2.400 m en zona de borde entre cafetal con sombra y robledal encuentras una Bolitoglossa oscura cuya cola presenta un cambio abrupto de grosor y textura lisa en el tercio final.',
        altitud: '2.400 m s. n. m.',
        evidenciaDisponible: 'Foto dorsal y lateral; GPS con ±65 m bajo dosel denso.',
        imagenUrl:
          '/assets/aistudio/Gemini_Generated_Image_f6e1f3f48029a97e_8a948e47.jpeg',
        imagenCredito: 'Generada con IA',
        opciones: [
          {
            id: 'opt-3a',
            texto: 'Descartar B. nigrescens porque la cola parece demasiado corta.',
            esCorrecta: false,
            retroalimentacion:
              'Incorrecto. El cambio brusco de grosor y textura delata autotomía y regeneración caudal: la longitud de una cola regenerada nunca debe usarse para descartar ni confirmar especie.',
          },
          {
            id: 'opt-3b',
            texto: 'Anotar «cola regenerada» y precisión GPS, sumar foto de dedos y dejar Bolitoglossa sp. si hay duda.',
            esCorrecta: true,
            retroalimentacion:
              'Correcto. Documentar la regeneración caudal, la deriva del GPS bajo dosel y el grado de palmadura permite a curaduría evaluar entre B. nigrescens, B. pesrubra o B. subpalmata sin sesgos.',
          },
          {
            id: 'opt-3c',
            texto: 'Omitir la nota de la cola para que el registro se vea «normal».',
            esCorrecta: false,
            retroalimentacion:
              'Incorrecto. La autotomía caudal es un dato ecológico valioso (presión de depredación) y clave para que el curador no malinterprete proporciones corporales.',
          },
        ],
      },
      {
        id: 'sim-caso-4',
        titulo: 'Caso 4 · Foto lateral borrosa sin surcos costales visibles',
        contexto:
          'Un brigadista sube una foto movida tomada con flash directo sobre una salamandra muy delgada y alargada entre raíces podridas; los brillos impiden contar los surcos costales.',
        altitud: '1.750 m s. n. m.',
        evidenciaDisponible: 'Foto lateral borrosa y sobreexpuesta; microhábitat de tronco podrido.',
        imagenUrl:
          '/assets/aistudio/Gemini_Generated_Image_0e7b460b3af4eba1_4fc9bda7.jpeg',
        imagenCredito: 'Generada con IA',
        opciones: [
          {
            id: 'opt-4a',
            texto: 'Confirmar especie exacta de Oedipina adivinando el número de surcos.',
            esCorrecta: false,
            retroalimentacion:
              'Incorrecto. Sin conteo verificable de surcos costales ni vista clara de patas/rostro, forzar especie exacta compromete la confiabilidad científica.',
          },
          {
            id: 'opt-4b',
            texto: 'Mantener como Oedipina sp. (o Por identificar si ni el género es seguro) y recomendar difusor en próximas salidas.',
            esCorrecta: true,
            retroalimentacion:
              'Correcto. Si la morfología vermiforme y patas diminutas respaldan el género, Oedipina sp. es el límite honesto; si la foto no permite ni eso, se deja Por identificar y se refuerza fotografía con difusor.',
          },
          {
            id: 'opt-4c',
            texto: 'Borrar el registro del brigadista para no revisar fotos borrosas.',
            esCorrecta: false,
            retroalimentacion:
              'Incorrecto. El registro conserva valor educativo y de presencia en el microhábitat; debe curarse con nivel taxonómico conservador y retroalimentación constructiva.',
          },
        ],
      },
    ],
    estacion5BioseguridadImagenUrl: '',
    estacion5BioseguridadImagenCredito: '',
    estacion5BioseguridadChecklist: [
      {
        id: 'bio-1',
        titulo: '1. Cepillar y lavar barro y materia orgánica',
        descripcion:
          'Antes de cambiar de sendero, finca o cuenca, retira todo rastro de lodo y hojas adheridas a suelas de botas, bastones y parte inferior de la mochila.',
        notasCampo:
          'Las zoosporas de hongos quitridios (Bd / Bsal) viajan en películas húmedas de barro entre microcuencas.',
      },
      {
        id: 'bio-2',
        titulo: '2. Desinfectar equipo y secar por completo al sol',
        descripcion:
          'Aplica alcohol al 70% (o solución desinfectante recomendada por la coordinación) en suelas y herramientas, y deja secar totalmente antes de ingresar al siguiente sitio.',
        notasCampo:
          'El secado completo potencia la inactivación de esporas y evita transportar restos de alcohol al siguiente microhábitat húmedo.',
      },
      {
        id: 'bio-3',
        titulo: '3. Piel libre de químicos y guantes húmedos solo si es imprescindible',
        descripcion:
          'No manipules anfibios con DEET, bloqueador solar, perfumes, cremas ni alcohol en las manos. Solo si es estrictamente necesario apartar un individuo de un camino, usa guantes de nitrilo sin polvo humedecidos con agua del sitio.',
        notasCampo:
          'Un par de guantes por individuo; nunca reutilices guantes entre distintos animales o quebradas.',
      },
      {
        id: 'bio-4',
        titulo: '4. Priorizar encuentro visual (VES) y devolver cada refugio',
        descripcion:
          'Observa y fotografía in situ con luz cálida o difusa sin levantar al animal. Si revisaste un tronco o corteza, devuélvelo con suavidad a su posición exacta y jamás perturbes hembras con puestas.',
        notasCampo:
          'Dejar un tronco volteado destruye en minutos el microclima húmedo que tardó meses en estabilizarse.',
      },
    ],
    estacion5FotografiaPasos: [
      {
        id: 'foto-1',
        titulo: '1. Dorsal completa (perpendicular)',
        subtitulo: 'Patrón general, proporciones y estado de la cola',
        etiqueta: 'Toma 1 de 4',
        descripcion:
          'Fotografía desde arriba en ángulo perpendicular abarcando desde la punta del hocico hasta el extremo de la cola, permitiendo apreciar simetría, patrón dorsal y posible regeneración caudal.',
        notasCampo: 'Evita perspectivas muy oblicuas que distorsionen el largo relativo de cuerpo y cola.',
        imagenUrl: '/assets/aistudio/Gemini_Generated_Image_5db6d0c547ac0160_2c3bcd19.jpeg',
        imagenCredito: 'Generada con IA',
      },
      {
        id: 'foto-2',
        titulo: '2. Lateral limpia (surcos costales y nasolabial)',
        subtitulo: 'Flanco enfocado entre axila e ingle',
        etiqueta: 'Toma 2 de 4',
        descripcion:
          'Baja la cámara al nivel del sustrato para capturar el perfil completo: permite contar surcos costales y apreciar la forma del hocico y el surco nasolabial.',
        notasCampo: 'Esta es la foto decisiva para separar Oedipina de Bolitoglossa y Nototriton.',
        imagenUrl: '/assets/aistudio/Gemini_Generated_Image_f7360c9993a2c770_55a9b4c4.jpeg',
        imagenCredito: 'Generada con IA',
      },
      {
        id: 'foto-3',
        titulo: '3. Macro de extremidad (palmadura interdigital)',
        subtitulo: 'Grado de membrana entre dedos',
        etiqueta: 'Toma 3 de 4',
        descripcion:
          'Acerca el lente (modo macro o 2x) a una mano o pie apoyado sobre hoja, musgo o corteza para documentar si los dedos son libres, parcialmente palmados o ampliamente palmados.',
        notasCampo: 'No levantes la pata manualmente; espera unos segundos a que se apoye sobre una superficie plana.',
        imagenUrl: '/assets/aistudio/Gemini_Generated_Image_3d1d1ff5ff06ced1_217f0579.jpeg',
        imagenCredito: 'Generada con IA',
      },
      {
        id: 'foto-4',
        titulo: '4. Escala discreta y flash con difusor',
        subtitulo: 'Referencia de tamaño sin reflejos quemados',
        etiqueta: 'Toma 4 de 4',
        descripcion:
          'Coloca una regla milimetrada limpia o referencia discreta junto al animal sin tocarlo y suaviza la luz con difusor (tela blanca o papel traslúcido) para eliminar brillos húmedos que borran los surcos.',
        notasCampo: 'Tres o cuatro disparos limpios en <30 segundos bastan; luego apaga la luz y deja continuar al animal.',
        imagenUrl: '/assets/aistudio/Gemini_Generated_Image_2bbfafa7599bbc69_615ebd61.jpeg',
        imagenCredito: 'Generada con IA',
      },
    ],
    estacion5Mitos: [
      {
        id: 'mito-1',
        afirmacion:
          '«Si una salamandra del Cerro de la Muerte es rojiza o anaranjada, se puede confirmar automáticamente como Bolitoglossa pesrubra sin ver patas ni costado.»',
        esVerdadero: false,
        explicacion:
          'Falso. B. pesrubra es altamente polimórfica y en la franja de contacto altitudinal otras especies pueden mostrar tonos rojizos o pardos. El color por sí solo nunca basta para confirmar especie.',
      },
      {
        id: 'mito-2',
        afirmacion:
          '«Las salamandras de Costa Rica no tienen pulmones y respiran a través de su piel húmeda y cavidad bucofaríngea.»',
        esVerdadero: true,
        explicacion:
          'Verdadero. Todas pertenecen a la familia Plethodontidae; por eso la desecación o los químicos en nuestras manos (DEET, bloqueador, alcohol) resultan letales.',
      },
      {
        id: 'mito-3',
        afirmacion:
          '«Las salamandras de bosque nuboso necesitan charcos o quebradas para poner huevos y pasar por fase de renacuajo.»',
        esVerdadero: false,
        explicacion:
          'Falso. Tienen desarrollo directo: ponen huevos terrestres en musgo, bromelias o troncos podridos y de ellos nacen juveniles ya formados, sin fase de renacuajo.',
      },
      {
        id: 'mito-4',
        afirmacion:
          '«Cuando una foto de campo no muestra patas ni surcos costales claros, es mejor registrar Bolitoglossa sp. o Nototriton sp. que adivinar el epíteto exacto.»',
        esVerdadero: true,
        explicacion:
          'Verdadero. Mantener el nivel taxonómico respaldado por la evidencia protege la rigurosidad científica del inventario del CBLS.',
      },
      {
        id: 'mito-5',
        afirmacion:
          '«Sujetar brevemente una salamandra por la cola facilita medirla y no le causa mayor problema porque siempre le vuelve a crecer igual.»',
        esVerdadero: false,
        explicacion:
          'Falso. Sujetarla por la cola induce autotomía defensiva, pérdida de reservas energéticas y estrés severo; además, la cola regenerada suele cambiar de grosor y patrón.',
      },
    ],
  };
}

export function createDefaultAcademiaProgress(): AcademiaSalamandrasProgress {
  return {
    id: ACADEMIA_PROGRESS_KEY,
    checklistDoneIds: [],
    simulatorAnswers: {},
    mythAnswers: {},
    visitedStations: ['estacion-1'],
    updatedAt: new Date().toISOString(),
  };
}

export function esEspecieSalamandraCBLS(
  species?: Pick<SpeciesRecord, 'scientificName' | 'commonName' | 'taxon'> | null,
): boolean {
  if (!species) return false;
  const sci = (species.scientificName || '').trim().toLowerCase();
  const com = (species.commonName || '').trim().toLowerCase();
  return (
    sci.startsWith('bolitoglossa') ||
    sci.startsWith('nototriton') ||
    sci.startsWith('oedipina') ||
    com.includes('salamandra')
  );
}

export function resolverDestinoAcademiaPorEspecie(
  species?: Pick<SpeciesRecord, 'scientificName' | 'commonName' | 'taxon'> | null,
): AcademiaNavigationTarget {
  const sci = (species?.scientificName || '').trim().toLowerCase();
  if (
    sci.includes('pesrubra') ||
    sci.includes('tica') ||
    sci.includes('nigrescens') ||
    sci.includes('subpalmata')
  ) {
    return {
      stationId: 'estacion-3',
      highlightGenus: 'bolitoglossa',
      highlightSpeciesName: species?.scientificName,
    };
  }
  if (sci.startsWith('nototriton')) {
    return {
      stationId: 'estacion-2',
      highlightGenus: 'nototriton',
      highlightSpeciesName: species?.scientificName,
    };
  }
  if (sci.startsWith('oedipina')) {
    return {
      stationId: 'estacion-2',
      highlightGenus: 'oedipina',
      highlightSpeciesName: species?.scientificName,
    };
  }
  if (sci.startsWith('bolitoglossa')) {
    return {
      stationId: 'estacion-3',
      highlightGenus: 'bolitoglossa',
      highlightSpeciesName: species?.scientificName,
    };
  }
  return {
    stationId: 'estacion-1',
    highlightSpeciesName: species?.scientificName,
  };
}

/**
 * Optimizes an uploaded image file into a compact offline DataURL stored in IndexedDB.
 */
export async function comprimirImagenAcademiaDataUrl(
  file: File,
  maxDimension = 1200,
  quality = 0.82,
): Promise<string> {
  if (file.type === 'image/svg+xml') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('No se pudo leer el archivo SVG.'));
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('No se pudo inicializar el lienzo de compresión.');
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo decodificar la imagen seleccionada.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Non-destructively backfills newly bundled default images into an existing
 * IndexedDB Academia record whenever a matching card still has an empty image.
 * Never overwrites custom Admin text, custom images, or added/deleted cards.
 */
export function mergeDefaultAcademiaMedia(
  saved: AcademiaSalamandrasContent,
): { merged: AcademiaSalamandrasContent; changed: boolean } {
  const defaults = createDefaultAcademiaSalamandrasContent();
  let changed = false;

  const mergeList = <
    T extends { id: string; imagenUrl?: string; imagenCredito?: string },
  >(
    savedList: T[],
    defaultList: T[],
  ): T[] => {
    const defaultById = new Map(defaultList.map((item) => [item.id, item]));
    return savedList.map((item) => {
      const def = defaultById.get(item.id);
      if (!def) return item;
      const savedImg = (item.imagenUrl || '').trim();
      const defImg = (def.imagenUrl || '').trim();
      const savedCredit = (item.imagenCredito || '').trim();
      const defCredit = (def.imagenCredito || '').trim();
      // One-time cleanup if the caudal autotomy image was temporarily saved on card #4
      if (
        item.id === 'anat-lengua-balistica' &&
        savedImg === '/assets/aistudio/image_a066d325.png'
      ) {
        changed = true;
        return {
          ...item,
          imagenUrl: defImg || undefined,
          imagenCredito: defCredit || undefined,
        };
      }
      if (!savedImg && defImg) {
        changed = true;
        return {
          ...item,
          imagenUrl: defImg,
          imagenCredito: savedCredit || defCredit || undefined,
        };
      }
      if (savedImg && savedImg === defImg && !savedCredit && defCredit) {
        changed = true;
        return {
          ...item,
          imagenCredito: defCredit,
        };
      }
      return item;
    });
  };

  let estacion5BioseguridadImagenUrl = saved.estacion5BioseguridadImagenUrl;
  let estacion5BioseguridadImagenCredito = saved.estacion5BioseguridadImagenCredito;
  if (
    !(estacion5BioseguridadImagenUrl || '').trim() &&
    (defaults.estacion5BioseguridadImagenUrl || '').trim()
  ) {
    estacion5BioseguridadImagenUrl = defaults.estacion5BioseguridadImagenUrl;
    estacion5BioseguridadImagenCredito =
      estacion5BioseguridadImagenCredito ||
      defaults.estacion5BioseguridadImagenCredito;
    changed = true;
  }

  const merged: AcademiaSalamandrasContent = {
    ...saved,
    estacion1Anatomia: mergeList(
      saved.estacion1Anatomia || [],
      defaults.estacion1Anatomia,
    ),
    estacion2Generos: mergeList(
      saved.estacion2Generos || [],
      defaults.estacion2Generos,
    ),
    estacion3Bolitoglossa: mergeList(
      saved.estacion3Bolitoglossa || [],
      defaults.estacion3Bolitoglossa,
    ),
    estacion4GuiaCautela: mergeList(
      saved.estacion4GuiaCautela || [],
      defaults.estacion4GuiaCautela,
    ),
    estacion4SimuladorCasos: mergeList(
      saved.estacion4SimuladorCasos || [],
      defaults.estacion4SimuladorCasos,
    ),
    estacion5FotografiaPasos: mergeList(
      saved.estacion5FotografiaPasos || [],
      defaults.estacion5FotografiaPasos,
    ),
    estacion5BioseguridadImagenUrl,
    estacion5BioseguridadImagenCredito,
  };

  return { merged, changed };
}
