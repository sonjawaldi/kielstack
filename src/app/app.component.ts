import { DOCUMENT } from '@angular/common';
import {
  Component,
  ElementRef,
  HostListener,
  Inject,
  afterNextRender,
  computed,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

/** Derselbe Schluessel steht im Inline-Skript in index.html. */
const THEME_KEY = 'kielstack-theme';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterLink, RouterOutlet],
  templateUrl: './app.component.html',
})
export class AppComponent {
  readonly menuOpen = signal(false);
  readonly darkMode = signal(false);
  /** Der farbige Schriftzug ist auf dunklem Grund kaum lesbar, dort steht er weiss. */
  readonly logoSrc = computed(() =>
    this.darkMode() ? 'assets/brand/kielstack-logo-dark.png' : 'assets/brand/kielstack-logo.png',
  );

  private readonly injector = inject(Injector);
  private readonly burger = viewChild<ElementRef<HTMLButtonElement>>('burger');
  private readonly menu = viewChild<ElementRef<HTMLElement>>('menu');

  constructor(@Inject(DOCUMENT) private readonly document: Document) {
    const systemDark = this.document.defaultView?.matchMedia('(prefers-color-scheme: dark)');
    const stored = this.readStoredTheme();

    this.applyTheme(stored ? stored === 'dark' : (systemDark?.matches ?? false));

    // Solange niemand selbst gewaehlt hat, folgt die Seite dem Geraet - auch
    // wenn es abends bei offenem Tab in den Dunkelmodus wechselt.
    systemDark?.addEventListener('change', (event) => {
      if (!this.readStoredTheme()) this.applyTheme(event.matches);
    });
  }

  toggleTheme(): void {
    const dark = !this.darkMode();
    this.applyTheme(dark);

    try {
      this.document.defaultView?.localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    } catch {
      // Gesperrter Speicher (privates Fenster): gilt dann nur bis zum Neuladen.
    }
  }

  /** Beim Oeffnen springt der Fokus auf den ersten Menuepunkt, sonst stuende er hinter dem Menue. */
  toggleMenu(): void {
    if (this.menuOpen()) {
      this.closeMenu(true);
      return;
    }
    this.menuOpen.set(true);
    afterNextRender(() => this.menu()?.nativeElement.querySelector<HTMLElement>('a')?.focus(), {
      injector: this.injector,
    });
  }

  /**
   * Schliesst das Menue. `returnFocus` gibt den Fokus an den Menue-Knopf zurueck,
   * damit er nicht mit dem entfernten Menue verloren geht (Escape, Knopf).
   * Nach einem Link-Klick bleibt er, wo die Navigation ihn hinsetzt.
   */
  closeMenu(returnFocus = false): void {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    if (returnFocus) this.burger()?.nativeElement.focus();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeMenu(true);
  }

  /** Nach einem Mausklick kein Fokusrahmen ums Logo; Enter (detail 0) behaelt den Fokus. */
  onLogoClick(event: MouseEvent): void {
    this.closeMenu();
    if (event.detail > 0) (event.currentTarget as HTMLElement).blur();
  }

  private applyTheme(dark: boolean): void {
    this.darkMode.set(dark);
    this.document.documentElement.classList.toggle('dark', dark);
  }

  private readStoredTheme(): 'dark' | 'light' | null {
    try {
      const stored = this.document.defaultView?.localStorage.getItem(THEME_KEY);
      return stored === 'dark' || stored === 'light' ? stored : null;
    } catch {
      return null;
    }
  }
}
