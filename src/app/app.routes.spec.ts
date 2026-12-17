import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlSegment,
  convertToParamMap,
} from '@angular/router';
import {
  HOME_TITLE,
  LEGAL_SECTIONS,
  SECTIONS,
  homeMatcher,
  homeTitle,
  legalMatcher,
  routes,
} from './app.routes';

function segments(...paths: string[]): UrlSegment[] {
  return paths.map((path) => new UrlSegment(path, {}));
}

describe('homeMatcher', () => {
  it('matcht die Startseite ohne Segment zu verbrauchen', () => {
    expect(homeMatcher(segments())).toEqual({ consumed: [] });
  });

  it('matcht jeden Abschnitt und reicht ihn als section-Param weiter', () => {
    for (const section of SECTIONS) {
      const result = homeMatcher(segments(section));

      expect(result).withContext(section).not.toBeNull();
      expect(result!.posParams!['section'].path).toBe(section);
    }
  });

  it('matcht unbekannte Pfade nicht, damit die 404-Seite greift', () => {
    expect(homeMatcher(segments('gibtsnicht'))).toBeNull();
  });

  it('matcht keine tieferen Pfade', () => {
    expect(homeMatcher(segments('kontakt', 'formular'))).toBeNull();
  });
});

describe('legalMatcher', () => {
  it('matcht /rechtliches nicht mehr (das leitet die Route aufs Impressum um)', () => {
    expect(legalMatcher(segments('rechtliches'))).toBeNull();
  });

  it('matcht Impressum, Datenschutz und Barrierefreiheit als Abschnitt', () => {
    for (const section of LEGAL_SECTIONS) {
      const result = legalMatcher(segments(section));

      expect(result).withContext(section).not.toBeNull();
      expect(result!.posParams!['section'].path).toBe(section);
    }
  });

  it('ueberschneidet sich nicht mit der Startseite', () => {
    expect(legalMatcher(segments())).toBeNull();
    expect(legalMatcher(segments('kontakt'))).toBeNull();
    expect(legalMatcher(segments('impressum', 'alt'))).toBeNull();
  });
});

describe('Seitentitel', () => {
  function titleFor(section: string | null): unknown {
    const route = {
      paramMap: convertToParamMap(section ? { section } : {}),
    } as unknown as ActivatedRouteSnapshot;
    return homeTitle(route, {} as RouterStateSnapshot);
  }

  it('gibt der Startseite und jedem Abschnitt einen eigenen Titel', () => {
    expect(titleFor(null)).toBe(HOME_TITLE);
    const titles = SECTIONS.map((section) => titleFor(section));
    expect(new Set(titles).size).toBe(SECTIONS.length);
    expect(titleFor('kontakt')).toBe('Kontakt | Kielstack');
  });

  it('benennt die 404-Seite', () => {
    expect(routes.find((route) => route.path === '**')?.title).toBe(
      'Seite nicht gefunden | Kielstack',
    );
  });
});
