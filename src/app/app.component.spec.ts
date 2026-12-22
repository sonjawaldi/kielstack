import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';

describe('AppComponent Farbschema', () => {
  const KEY = 'kielstack-theme';
  let systemDark: boolean;
  let systemListener: ((event: { matches: boolean }) => void) | undefined;

  beforeEach(() => {
    localStorage.removeItem(KEY);
    systemDark = false;
    systemListener = undefined;

    spyOn(window, 'matchMedia').and.callFake(
      () =>
        ({
          matches: systemDark,
          addEventListener: (_: string, listener: (event: { matches: boolean }) => void) =>
            (systemListener = listener),
        }) as unknown as MediaQueryList,
    );

    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([])],
    });
  });

  afterEach(() => {
    localStorage.removeItem(KEY);
    document.documentElement.classList.remove('dark');
  });

  function create(): AppComponent {
    return TestBed.createComponent(AppComponent).componentInstance;
  }

  it('folgt ohne eigene Wahl dem System', () => {
    systemDark = true;

    expect(create().darkMode()).toBeTrue();
    expect(document.documentElement.classList.contains('dark')).toBeTrue();
  });

  it('folgt auch einem spaeteren Wechsel im System', () => {
    const app = create();

    systemListener!({ matches: true });

    expect(app.darkMode()).toBeTrue();
  });

  it('merkt sich die eigene Wahl und laesst sich vom System nicht mehr umstellen', () => {
    const app = create();

    app.toggleTheme();
    systemListener!({ matches: false });

    expect(localStorage.getItem(KEY)).toBe('dark');
    expect(app.darkMode()).toBeTrue();
  });

  it('zieht die gespeicherte Wahl dem System vor', () => {
    localStorage.setItem(KEY, 'light');
    systemDark = true;

    expect(create().darkMode()).toBeFalse();
  });

  it('zeigt im dunklen Modus das Logo mit weissem Schriftzug', () => {
    localStorage.setItem(KEY, 'light');
    const app = create();
    expect(app.logoSrc()).toBe('assets/brand/kielstack-logo.png');

    app.toggleTheme();

    expect(app.logoSrc()).toBe('assets/brand/kielstack-logo-dark.png');
  });

  describe('Klick aufs Logo', () => {
    function clickLogo(detail: number): boolean {
      const fixture = TestBed.createComponent(AppComponent);
      fixture.detectChanges();
      const logo = fixture.nativeElement.querySelector('.logo') as HTMLElement;
      document.body.appendChild(fixture.nativeElement);
      logo.focus();
      logo.dispatchEvent(new MouseEvent('click', { detail, cancelable: true, bubbles: true }));
      const focused = document.activeElement === logo;
      fixture.nativeElement.remove();
      return focused;
    }

    it('nimmt nach einem Mausklick den Fokus weg', () => {
      expect(clickLogo(1)).toBeFalse();
    });

    it('behaelt den Fokus bei Bedienung per Tastatur', () => {
      expect(clickLogo(0)).toBeTrue();
    });
  });

  describe('Mobilmenü', () => {
    function setup() {
      const fixture = TestBed.createComponent(AppComponent);
      document.body.appendChild(fixture.nativeElement);
      fixture.detectChanges();
      const burger = fixture.nativeElement.querySelector('.burger') as HTMLButtonElement;
      return { fixture, burger };
    }

    it('setzt beim Öffnen den Fokus auf den ersten Menüpunkt', () => {
      const { fixture, burger } = setup();

      burger.click();
      fixture.detectChanges();

      const first = fixture.nativeElement.querySelector('#mobile-menu a') as HTMLElement;
      expect(document.activeElement).toBe(first);
      expect(burger.getAttribute('aria-controls')).toBe('mobile-menu');
      fixture.nativeElement.remove();
    });

    it('schließt mit Escape und gibt den Fokus an den Knopf zurück', () => {
      const { fixture, burger } = setup();
      burger.click();
      fixture.detectChanges();

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();

      expect(fixture.componentInstance.menuOpen()).toBeFalse();
      expect(fixture.nativeElement.querySelector('#mobile-menu')).toBeNull();
      expect(document.activeElement).toBe(burger);
      fixture.nativeElement.remove();
    });
  });
});
