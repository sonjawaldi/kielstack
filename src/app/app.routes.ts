import {
  ActivatedRouteSnapshot,
  ResolveFn,
  Routes,
  UrlMatchResult,
  UrlSegment,
} from '@angular/router';
import { HomeComponent } from './pages/home/home.component';
import { ErrorComponent } from './pages/error/error.component';
import { LegalComponent } from './pages/legal/legal.component';
import { DECOY_PATHS, DecoyComponent } from './pages/decoy/decoy.component';

/** Die Abschnitte der Startseite, die einen eigenen Pfad haben. */
export const SECTIONS = ['angebot', 'leistungen', 'prozess', 'ueber-mich', 'kontakt'] as const;

/**
 * Matcht die Startseite und jeden Abschnittspfad mit *einem* Route-Eintrag.
 *
 * Einzelne Eintraege waeren lesbarer, wuerden die Seite aber bei jedem
 * Klick in der Navigation neu aufbauen: Angulars Standard-RouteReuseStrategy
 * vergleicht die routeConfig, und die ist bei jedem Eintrag eine andere. Auf
 * einem Einseiter sieht man das als Flackern, und eine halb ausgefuellte
 * Kontaktanfrage waere weg. Mit einem Eintrag bleibt die Instanz stehen und es
 * wird nur gescrollt.
 */
export function homeMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments.length === 0) return { consumed: [] };

  if (segments.length === 1 && (SECTIONS as readonly string[]).includes(segments[0].path)) {
    return { consumed: segments, posParams: { section: segments[0] } };
  }

  return null;
}

/**
 * Impressum, Datenschutz und Barrierefreiheit sind drei eigene Seiten.
 * Der fruehere Sammelpfad /rechtliches leitet aufs Impressum um.
 */
export const LEGAL_SECTIONS = ['impressum', 'datenschutz', 'barrierefreiheit'] as const;

/** Ein Eintrag fuer alle Pfade, aus demselben Grund wie bei homeMatcher. */
export function legalMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments.length !== 1) return null;

  const [segment] = segments;
  if ((LEGAL_SECTIONS as readonly string[]).includes(segment.path)) {
    return { consumed: segments, posParams: { section: segment } };
  }

  return null;
}

/** Admin-Pfade, die Scanner abklappern, landen auf dem Schein-Login. */
export function decoyMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  const path = segments.map((s) => s.path.toLowerCase()).join('/');
  return (DECOY_PATHS as readonly string[]).includes(path) ? { consumed: segments } : null;
}

/** Seitentitel der Startseite: je Abschnitt ein eigener, damit Tab und Verlauf sagen, wo man ist. */
export const HOME_TITLE = 'Kielstack | Digitale Lösungen für Unternehmen';
const SECTION_TITLES: Record<(typeof SECTIONS)[number], string> = {
  angebot: 'Kennenlernaktion',
  leistungen: 'Leistungen',
  prozess: 'Zusammenarbeit',
  'ueber-mich': 'Über Kielstack',
  kontakt: 'Kontakt',
};

export const homeTitle: ResolveFn<string> = (route: ActivatedRouteSnapshot) => {
  const section = route.paramMap.get('section') as (typeof SECTIONS)[number] | null;
  return section ? `${SECTION_TITLES[section]} | Kielstack` : HOME_TITLE;
};

export const routes: Routes = [
  { matcher: homeMatcher, component: HomeComponent, title: homeTitle },
  { path: 'rechtliches', redirectTo: 'impressum' },
  { matcher: legalMatcher, component: LegalComponent },
  { matcher: decoyMatcher, component: DecoyComponent },
  { path: '**', component: ErrorComponent, title: 'Seite nicht gefunden | Kielstack' },
];
