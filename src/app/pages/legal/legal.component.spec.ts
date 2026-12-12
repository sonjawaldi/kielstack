import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { LegalComponent, PRIVACYBEE_WIDGETS } from './legal.component';

describe('LegalComponent', () => {
  // RouterTestingHarness erlaubt nur eine Instanz pro Test.
  let current: RouterTestingHarness | undefined;

  beforeEach(async () => {
    current = undefined;
    await TestBed.configureTestingModule({
      imports: [LegalComponent],
      providers: [provideRouter(routes)],
    }).compileComponents();
  });

  function scripts(src: string): HTMLScriptElement[] {
    return Array.from(document.querySelectorAll<HTMLScriptElement>(`script[src="${src}"]`));
  }

  afterEach(() => {
    for (const { src } of PRIVACYBEE_WIDGETS) scripts(src).forEach((script) => script.remove());
  });

  async function open(path: string): Promise<{ harness: RouterTestingHarness; page: HTMLElement }> {
    const harness = (current ??= await RouterTestingHarness.create());
    await harness.navigateByUrl(path, LegalComponent);
    harness.detectChanges();
    return { harness, page: harness.routeNativeElement! };
  }

  const imprintSrc = PRIVACYBEE_WIDGETS[0].src;
  const privacySrc = PRIVACYBEE_WIDGETS[1].src;

  it('zeigt auf jedem Pfad nur die eigene Seite mit eigener Hauptueberschrift', async () => {
    const cases = [
      ['/impressum', 'impressum', 'Impressum'],
      ['/datenschutz', 'datenschutz', 'Datenschutzerklärung'],
      ['/barrierefreiheit', 'barrierefreiheit', 'Erklärung zur Barrierefreiheit'],
    ] as const;

    for (const [path, id, heading] of cases) {
      const { page } = await open(path);

      expect(page.querySelectorAll('h1').length).withContext(path).toBe(1);
      expect(page.querySelector('h1')!.textContent!.trim()).withContext(path).toBe(heading);
      expect(page.querySelectorAll('article').length).withContext(path).toBe(1);
      expect(page.querySelector(`article#${id}`))
        .withContext(path)
        .not.toBeNull();
    }
  });

  it('verlinkt unter dem Text die beiden anderen Seiten', async () => {
    const { page } = await open('/datenschutz');
    const links = Array.from(page.querySelectorAll('.legal-toc a')).map((a) =>
      a.getAttribute('href'),
    );

    expect(links).toEqual(['/impressum', '/barrierefreiheit']);
  });

  it('leitet den frueheren Sammelpfad /rechtliches aufs Impressum um', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/rechtliches');
    harness.detectChanges();

    expect(harness.routeNativeElement!.querySelector('h1')!.textContent!.trim()).toBe('Impressum');
  });

  it('bindet das Impressum ueber das PrivacyBee-Widget ein', async () => {
    const widget = (await open('/impressum')).page.querySelector('#impressum imprint-widget')!;

    expect(widget).not.toBeNull();
    expect(widget.getAttribute('website-id')).toBe('cmwayyilz00a22zq998xmrt48');
    expect(widget.getAttribute('lang')).toBe('de');
    expect(widget.getAttribute('hide-title')).toBe('true');
  });

  it('zeigt das eigene Impressum nach § 5 DDG, wenn PrivacyBee nicht erreichbar ist', async () => {
    const { harness, page } = await open('/impressum');
    const imprint = () => page.querySelector('#impressum')!.textContent as string;

    expect(imprint()).not.toContain('§ 5 DDG');

    scripts(imprintSrc)[0].onerror!(new Event('error'));
    harness.detectChanges();

    expect(imprint()).toContain('§ 5 DDG');
    expect(imprint()).toContain('Sonja Waldenspuhl');
    expect(imprint()).toContain('24113 Kiel');
    expect(imprint()).toContain('business@kielstack.de');
  });

  it('bindet die Datenschutzerklaerung ueber das PrivacyBee-Widget ein', async () => {
    const widget = (await open('/datenschutz')).page.querySelector(
      '#datenschutz privacybee-widget',
    )!;

    expect(widget).not.toBeNull();
    expect(widget.getAttribute('website-id')).toBe('cmwayyilz00a22zq998xmrt48');
    expect(widget.getAttribute('type')).toBe('dsgvo');
    expect(widget.getAttribute('lang')).toBe('de');
  });

  it('zeigt einen Hinweis, wenn die Datenschutzerklaerung nicht geladen werden kann', async () => {
    const { harness, page } = await open('/datenschutz');

    scripts(privacySrc)[0].onerror!(new Event('error'));
    harness.detectChanges();

    expect(page.querySelector('#datenschutz')!.textContent).toContain(
      'kann gerade nicht geladen werden',
    );
  });

  it('laedt nur das Skript, das die Seite braucht', async () => {
    await open('/barrierefreiheit');
    expect(scripts(imprintSrc).length).toBe(0);
    expect(scripts(privacySrc).length).toBe(0);

    await open('/impressum');
    expect(scripts(imprintSrc).length).toBe(1);
    expect(scripts(privacySrc).length).toBe(0);
  });

  it('laedt jedes PrivacyBee-Skript genau einmal, auch beim zweiten Besuch', async () => {
    await open('/impressum');
    await open('/impressum');
    await open('/datenschutz');
    await open('/datenschutz');

    for (const { src } of PRIVACYBEE_WIDGETS) {
      expect(scripts(src).length).withContext(src).toBe(1);
    }
  });

  it('setzt den Seitentitel je Seite und stellt ihn beim Verlassen wieder her', async () => {
    const title = TestBed.inject(Title);
    title.setTitle('Kielstack');

    const { harness } = await open('/barrierefreiheit');
    expect(title.getTitle()).toBe('Erklärung zur Barrierefreiheit | Kielstack');

    await harness.navigateByUrl('/datenschutz');
    expect(title.getTitle()).toBe('Datenschutzerklärung | Kielstack');

    harness.fixture.destroy();
    expect(title.getTitle()).toBe('Kielstack');
  });

  it('verweist nicht mehr auf die Texte von sonjawaldenspuhl.de', async () => {
    for (const path of ['/impressum', '/datenschutz', '/barrierefreiheit']) {
      const links = Array.from((await open(path)).page.querySelectorAll('a')).map((a) =>
        a.getAttribute('href'),
      );

      expect(links.filter((href) => href?.startsWith('https://sonjawaldenspuhl.de')))
        .withContext(path)
        .toEqual([]);
    }
  });
});
