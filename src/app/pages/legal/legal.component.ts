import { DOCUMENT } from '@angular/common';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  computed,
  DestroyRef,
  Inject,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';

/** Die drei rechtlichen Seiten, in der Reihenfolge des Footers. */
export const LEGAL_PAGES = [
  { path: 'impressum', title: 'Impressum', widget: 'imprint' },
  { path: 'datenschutz', title: 'Datenschutzerklärung', widget: 'privacy' },
  {
    path: 'barrierefreiheit',
    title: 'Erklärung zur Barrierefreiheit',
    widget: null,
  },
] as const;

export type LegalPage = (typeof LEGAL_PAGES)[number]['path'];

type WidgetKey = 'imprint' | 'privacy';

/**
 * Impressum und Datenschutzerklaerung werden bei PrivacyBee gepflegt. Jedes
 * Skript registriert ein Custom Element, das sich den Text selbst holt.
 */
export const PRIVACYBEE_WIDGETS: readonly {
  key: WidgetKey;
  src: string;
  element: string;
}[] = [
  {
    key: 'imprint',
    src: 'https://app.privacybee.io/imprint-widget.js',
    element: 'imprint-widget',
  },
  {
    key: 'privacy',
    src: 'https://app.privacybee.io/widget.js',
    element: 'privacybee-widget',
  },
];

/** Impressum (§ 5 DDG), Datenschutzerklaerung und Barrierefreiheit, je auf einer eigenen Seite. */
@Component({
  selector: 'app-legal',
  standalone: true,
  imports: [RouterLink],
  // <imprint-widget> und <privacybee-widget> kommen aus den PrivacyBee-Skripten.
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './legal.component.html',
})
export class LegalComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly destroyRef = inject(DestroyRef);

  /** Stand der eigenen Texte; bei jeder inhaltlichen Aenderung mitziehen. */
  readonly updated = 'November 2026';

  /** Widgets, deren Skript nicht geladen werden konnte - dann zeigt die Seite einen Ersatz. */
  readonly failed = signal<Record<WidgetKey, boolean>>({
    imprint: false,
    privacy: false,
  });

  /** Die angezeigte Seite; /impressum, /datenschutz und /barrierefreiheit teilen sich die Instanz. */
  readonly page = signal<LegalPage>('impressum');

  readonly heading = computed(() => LEGAL_PAGES.find((p) => p.path === this.page())!.title);

  /** Links zu den beiden anderen Seiten unter dem Text. */
  readonly others = computed(() => LEGAL_PAGES.filter((p) => p.path !== this.page()));

  constructor(@Inject(DOCUMENT) private readonly document: Document) {}

  ngOnInit(): void {
    // Die anderen Seiten setzen keinen Titel, also beim Verlassen den aus index.html zurueckholen.
    const pageTitle = this.title.getTitle();
    this.destroyRef.onDestroy(() => this.title.setTitle(pageTitle));

    // Wie auf der Startseite: Wechsel zwischen /impressum und /datenschutz
    // bauen die Seite nicht neu auf, also bei jeder Navigation selbst umschalten.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.show(this.route.snapshot.params['section']));

    this.show(this.route.snapshot.params['section']);
  }

  /**
   * Laedt ein Widget-Skript nur hier statt in index.html: Die uebrigen Seiten
   * sollen keine Verbindung zu PrivacyBee aufbauen.
   *
   * Beim zweiten Besuch der Seite gilt: Ist das Element schon als Custom
   * Element registriert, rendert sich das neue Element von selbst. Sonst wird
   * das Skript neu eingefuegt, falls es die Seite nur beim Laden durchsucht.
   */
  private loadWidget({ key, src, element }: (typeof PRIVACYBEE_WIDGETS)[number]): void {
    if (this.document.defaultView?.customElements?.get(element)) return;

    this.document.querySelector(`script[src="${src}"]`)?.remove();

    const script = this.document.createElement('script');
    script.src = src;
    script.defer = true;
    script.onerror = () => this.failed.update((failed) => ({ ...failed, [key]: true }));
    this.document.head.appendChild(script);
  }

  private show(section: string | undefined): void {
    const page = LEGAL_PAGES.find((p) => p.path === section) ?? LEGAL_PAGES[0];
    this.page.set(page.path);
    this.title.setTitle(`${page.title} | Kielstack`);

    // Nur das Widget dieser Seite laden: Barrierefreiheit braucht PrivacyBee gar nicht.
    const widget = PRIVACYBEE_WIDGETS.find((w) => w.key === page.widget);
    if (widget) this.loadWidget(widget);

    // Der Router stellt keine Scrollposition her: wer vom Footer kommt, stuende sonst mitten im Text.
    this.document.defaultView?.scrollTo({ top: 0, behavior: 'instant' });
  }
}
