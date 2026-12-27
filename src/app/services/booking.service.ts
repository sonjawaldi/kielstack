import { Injectable, inject } from "@angular/core";
import { HttpClient, HttpErrorResponse } from "@angular/common/http";
import { Observable, map } from "rxjs";
import { environment } from "../../environments/environment";

/** Antwort des CRM auf GET /api/public/booking/:slug. */
interface PublicBookingResponse {
  durationMinutes: number;
  slots: { start: string; end: string }[];
}

export interface BookingSlots {
  timeZone: string;
  slotMinutes: number;
  /** Startzeiten als ISO-Strings, aufsteigend. */
  slots: string[];
}

export interface BookingRequest {
  name: string;
  email: string;
  start: string;
  message: string;
  /** Honeypot - bleibt leer, außer ein Bot füllt ihn aus. */
  website?: string;
}

@Injectable({ providedIn: "root" })
export class BookingService {
  private readonly http = inject(HttpClient);
  private readonly url = bookingUrl();

  loadSlots(): Observable<BookingSlots> {
    return this.http.get<PublicBookingResponse>(this.url).pipe(
      map((response) => ({
        // Das CRM liefert UTC-Zeiten; angezeigt wird immer Berliner Zeit.
        timeZone: "Europe/Berlin",
        slotMinutes: response.durationMinutes,
        slots: response.slots.map((slot) => slot.start),
      })),
    );
  }

  requestAppointment(request: BookingRequest): Observable<unknown> {
    return this.http.post(this.url, request);
  }
}

/** Das CRM meldet einen vergebenen Termin als 400 ohne Feldfehler. */
export function isSlotTaken(error: HttpErrorResponse): boolean {
  const body = error.error as { message?: unknown; issues?: unknown } | null;
  return (
    error.status === 400 &&
    !body?.issues &&
    typeof body?.message === "string" &&
    body.message.includes("nicht mehr frei")
  );
}

/**
 * Beschreibt, warum das Laden der freien Termine fehlschlug, für die
 * Browser-Konsole. Status 0 heißt: Der Browser hat keine Antwort bekommen oder
 * sie verworfen – meist CORS (Origin nicht freigegeben), Netzwerk oder Mixed Content.
 */
export function describeLoadError(error: unknown): Record<string, unknown> {
  if (error instanceof HttpErrorResponse) {
    return {
      url: error.url ?? bookingUrl(),
      status: error.status,
      statusText: error.statusText,
      type:
        error.status === 0
          ? "network/cors (keine Antwort im Browser lesbar)"
          : "http",
      message: error.message,
      body: error.error,
    };
  }
  return {
    url: bookingUrl(),
    type: "unexpected",
    message: error instanceof Error ? error.message : String(error),
    error,
  };
}

function bookingUrl(): string {
  return `${environment.bookingApiUrl}/api/public/booking/${environment.bookingSlug}`;
}
