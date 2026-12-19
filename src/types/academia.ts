export type AcademiaStationId =
  | 'estacion-1'
  | 'estacion-2'
  | 'estacion-3'
  | 'estacion-4'
  | 'estacion-5';

export interface AcademiaCardItem {
  id: string;
  titulo: string;
  subtitulo?: string;
  etiqueta?: string;
  rangoAltitudinal?: string;
  descripcion: string;
  notasCampo?: string;
  imagenUrl?: string;
  imagenCredito?: string;
  /** Optional structured attributes used by genus comparator cards */
  tamano?: string;
  extremidades?: string;
  surcosCostales?: string;
  microhabitat?: string;
  generoKey?: 'bolitoglossa' | 'nototriton' | 'oedipina' | 'otro';
}

export interface AcademiaSimulatorCase {
  id: string;
  titulo: string;
  contexto: string;
  altitud?: string;
  evidenciaDisponible: string;
  opciones: Array<{
    id: string;
    texto: string;
    esCorrecta: boolean;
    retroalimentacion: string;
  }>;
  imagenUrl?: string;
  imagenCredito?: string;
}

export interface AcademiaBiosecurityItem {
  id: string;
  titulo: string;
  descripcion: string;
  notasCampo?: string;
}

export interface AcademiaMythCard {
  id: string;
  afirmacion: string;
  esVerdadero: boolean;
  explicacion: string;
  notasCampo?: string;
}

export interface AcademiaAltitudeBand {
  id: string;
  nombre: string;
  minM: number;
  maxM: number;
  clima: string;
  vegetacion: string;
  especiesClave: string;
  notasCampo: string;
}

export interface AcademiaStationMeta {
  id: AcademiaStationId;
  numero: string;
  titulo: string;
  subtitulo: string;
  resumen: string;
  notaDestacada?: string;
}

export interface AcademiaSalamandrasContent {
  id: 'salamandras_content_v1';
  tituloGeneral: string;
  subtituloGeneral: string;
  ejeGeografico: string;
  updatedAt: string;
  stations: Record<AcademiaStationId, AcademiaStationMeta>;
  altitudeBands: AcademiaAltitudeBand[];
  estacion1Anatomia: AcademiaCardItem[];
  estacion2Generos: AcademiaCardItem[];
  estacion2NotaSurcos: {
    titulo: string;
    descripcion: string;
    notasCampo: string;
  };
  estacion3Bolitoglossa: AcademiaCardItem[];
  estacion4GuiaCautela: AcademiaCardItem[];
  estacion4SimuladorCasos: AcademiaSimulatorCase[];
  estacion5BioseguridadImagenUrl?: string;
  estacion5BioseguridadImagenCredito?: string;
  estacion5BioseguridadChecklist: AcademiaBiosecurityItem[];
  estacion5FotografiaPasos: AcademiaCardItem[];
  estacion5Mitos: AcademiaMythCard[];
}

export interface AcademiaSalamandrasProgress {
  id: 'salamandras_progress_v1';
  checklistDoneIds: string[];
  simulatorAnswers: Record<string, string>;
  mythAnswers: Record<string, boolean>;
  visitedStations: AcademiaStationId[];
  updatedAt: string;
}

export interface AcademiaNavigationTarget {
  stationId: AcademiaStationId;
  highlightGenus?: 'bolitoglossa' | 'nototriton' | 'oedipina';
  highlightSpeciesName?: string;
}
