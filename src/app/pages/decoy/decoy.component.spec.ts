import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { decoyMatcher, routes } from '../../app.routes';
import { DECOY_GREETING, DECOY_PATHS, DECOY_WAIT_MS, DecoyComponent } from './decoy.component';

describe('DecoyComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DecoyComponent],
      providers: [provideRouter(routes)],
    }).compileComponents();
  });

  it('faengt die typischen Admin-Pfade ab, aber keine echten Seiten', () => {
    const match = (path: string) =>
      decoyMatcher(path.split('/').map((p) => ({ path: p, parameters: {} }) as never));

    for (const path of DECOY_PATHS) expect(match(path)).withContext(path).not.toBeNull();
    expect(match('WP-Login.php')).not.toBeNull();
    for (const path of ['kontakt', 'impressum', 'admin/x']) {
      expect(match(path)).withContext(path).toBeNull();
    }
  });

  it('zeigt auf /wp-login.php einen Login und gruesst in der Konsole', async () => {
    spyOn(console, 'info');
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/wp-login.php', DecoyComponent);
    harness.detectChanges();
    const page = harness.routeNativeElement!;

    expect(page.querySelector('h1')!.textContent).toContain('Verwaltung');
    expect(page.querySelector('input[type="password"]')).not.toBeNull();
    expect(console.info).toHaveBeenCalledWith(DECOY_GREETING);
    expect(TestBed.inject(Title).getTitle()).toBe('Anmeldung | Verwaltung');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex, nofollow');
  });

  it('schickt nichts ab und laedt nach dem Absenden endlos', async () => {
    const fetchSpy = spyOn(window, 'fetch');
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin', DecoyComponent);
    harness.detectChanges();
    const page = harness.routeNativeElement!;

    const form = page.querySelector('form')!;
    expect(form.getAttribute('action')).toBeNull();
    (page.querySelector('#decoy-user') as HTMLInputElement).value = 'admin';
    (page.querySelector('#decoy-pass') as HTMLInputElement).value = 'geheim';
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    harness.detectChanges();

    expect(page.querySelector('form')).toBeNull();
    expect(page.querySelector('[role="status"]')!.textContent).toContain('wird geprüft');
    expect(page.textContent).not.toContain('geheim');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('loest nach zehn Minuten mit "Netter Versuch" auf', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin', DecoyComponent);
    harness.detectChanges();
    const page = harness.routeNativeElement!;

    jasmine.clock().install();
    try {
      page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      harness.detectChanges();

      jasmine.clock().tick(DECOY_WAIT_MS - 1000);
      harness.detectChanges();
      expect(page.textContent).not.toContain('Netter Versuch');

      jasmine.clock().tick(1000);
      harness.detectChanges();
      expect(page.textContent).toContain('Netter Versuch');
      expect(page.textContent).not.toContain('wird geprüft');
    } finally {
      jasmine.clock().uninstall();
    }
  });
});
