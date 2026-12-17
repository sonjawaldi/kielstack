import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

/**
 * Pfade, die echte Besucher nie aufrufen, Scanner aber immer: Admin-Logins
 * gaengiger Systeme. Die Website hat keinen Login.
 */
export const DECOY_PATHS = [
  'admin',
  'administrator',
  'wp-admin',
  'wp-login.php',
  'login.php',
  'user/login',
  'phpmyadmin',
] as const;

/** So lange laedt der Schein-Login, bevor er aufloest. */
export const DECOY_WAIT_MS = 10 * 60_000;

/** Der kleine Gruss fuer alle, die in die Entwicklertools schauen. */
export const DECOY_GREETING =
  'Hallo! Hier gibt es keinen Login und nichts zu holen. Wer eine Sicherheitslücke gefunden hat, schreibt bitte an business@kielstack.de.';

/**
 * Ein Schein-Login: Er sieht aus wie eine Anmeldung, schickt aber nichts ab
 * und speichert nichts. Nach dem Absenden laedt er endlos. Scanner und
 * Ausprobierer verlieren hier Zeit, echte Besucher kommen nie hierher.
 */
@Component({
  selector: 'app-decoy',
  standalone: true,
  templateUrl: './decoy.component.html',
})
export class DecoyComponent implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly destroyRef = inject(DestroyRef);

  /** Nach dem Absenden: Lade-Anzeige, bis die Geduld aufgebraucht ist. */
  readonly checking = signal(false);

  /** Nach zehn Minuten Laden: der Hinweis, dass es hier nichts gibt. */
  readonly caught = signal(false);

  ngOnInit(): void {
    const pageTitle = this.title.getTitle();
    this.title.setTitle('Anmeldung | Verwaltung');
    this.meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
    this.destroyRef.onDestroy(() => {
      this.title.setTitle(pageTitle);
      this.meta.removeTag('name="robots"');
    });

    console.info(DECOY_GREETING);
  }

  /**
   * Die Eingaben werden bewusst nicht gelesen: Es gibt kein Model und keinen
   * Request. Das Formular wird nur zurueckgesetzt, damit nichts im DOM bleibt.
   */
  submit(event: Event): void {
    event.preventDefault();
    (event.target as HTMLFormElement).reset();
    this.checking.set(true);

    const timer = setTimeout(() => this.caught.set(true), DECOY_WAIT_MS);
    this.destroyRef.onDestroy(() => clearTimeout(timer));
  }
}
