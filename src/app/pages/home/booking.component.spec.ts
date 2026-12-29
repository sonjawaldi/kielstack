import { HttpErrorResponse } from "@angular/common/http";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { NgForm } from "@angular/forms";
import { Subject, of, throwError } from "rxjs";
import { BookingService, BookingSlots } from "../../services/booking.service";
import { BookingComponent } from "./booking.component";

const RESPONSE = {
  timeZone: "Europe/Berlin",
  slotMinutes: 30,
  slots: [
    "2026-11-09T09:00:00.000Z",
    "2026-11-09T09:30:00.000Z",
    "2026-11-10T14:00:00.000Z",
  ],
};

describe("BookingComponent", () => {
  let fixture: ComponentFixture<BookingComponent>;
  let component: BookingComponent;
  let loadSlots: jasmine.Spy;
  let requestAppointment: jasmine.Spy;

  const validForm = { controls: {} } as unknown as NgForm;

  function create(): void {
    fixture = TestBed.createComponent(BookingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? "";
  }

  function statusRegions(): HTMLElement[] {
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        '[role="status"]',
      ),
    );
  }

  function statusRegion(): HTMLElement {
    const regions = statusRegions();
    expect(regions.length).toBe(1);
    return regions[0];
  }

  function slotTakenError(): HttpErrorResponse {
    return new HttpErrorResponse({
      status: 400,
      error: {
        message:
          "Dieser Termin ist leider nicht mehr frei – bitte einen anderen wählen",
      },
    });
  }

  beforeEach(async () => {
    loadSlots = jasmine.createSpy("loadSlots").and.returnValue(of(RESPONSE));
    requestAppointment = jasmine
      .createSpy("requestAppointment")
      .and.returnValue(of({ ok: true }));

    await TestBed.configureTestingModule({
      imports: [BookingComponent],
      providers: [
        {
          provide: BookingService,
          useValue: { loadSlots, requestAppointment },
        },
      ],
    }).compileComponents();
  });

  it("gruppiert Slots nach Tag und zeigt sie in Berliner Zeit", () => {
    create();

    expect(component.days().length).toBe(2);
    expect(component.days()[0].slots.map((slot) => slot.time)).toEqual([
      "10:00",
      "10:30",
    ]);
    expect(text()).toContain("10:30");
  });

  it("zeigt die Kontaktfelder erst nach der Wahl einer Uhrzeit", () => {
    create();
    expect(fixture.nativeElement.querySelector("#booking-email")).toBeNull();

    component.start.set(RESPONSE.slots[0]);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector("#booking-email"),
    ).not.toBeNull();
  });

  it("verwirft die Uhrzeit beim Wechsel des Tages", () => {
    create();
    component.start.set(RESPONSE.slots[0]);

    component.chooseDay(component.days()[1].key);

    expect(component.start()).toBeNull();
  });

  it("sendet den gewaehlten Termin und bedankt sich", () => {
    create();
    component.start.set(RESPONSE.slots[1]);
    component.name = "Erika Muster";
    component.email = "erika@example.com";

    component.submit(validForm);
    fixture.detectChanges();

    expect(requestAppointment).toHaveBeenCalledWith(
      jasmine.objectContaining({
        name: "Erika Muster",
        start: RESPONSE.slots[1],
      }),
    );
    expect(text()).toContain("ist eingegangen");
    expect(text()).toContain("per Mail");
    expect(text()).toContain("10:30");
  });

  it("laedt neu und behaelt die Eingaben, wenn der Termin vergeben wurde", () => {
    create();
    component.start.set(RESPONSE.slots[0]);
    component.name = "Erika Muster";
    requestAppointment.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              message:
                "Dieser Termin ist leider nicht mehr frei – bitte einen anderen wählen",
            },
          }),
      ),
    );

    component.submit(validForm);
    fixture.detectChanges();

    expect(loadSlots).toHaveBeenCalledTimes(2);
    expect(component.start()).toBeNull();
    expect(component.name).toBe("Erika Muster");
    expect(text()).toContain("vergeben");
  });

  it("zeigt Feldfehler des CRM, ohne die Termine neu zu laden", () => {
    create();
    component.start.set(RESPONSE.slots[0]);
    requestAppointment.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { issues: [{ path: "email", message: "Ungültig" }] },
          }),
      ),
    );

    component.submit(validForm);

    expect(loadSlots).toHaveBeenCalledTimes(1);
    expect(component.fieldErrors()).toEqual({ email: "Ungültig" });
  });

  it("meldet sich freundlich bei zu vielen Anfragen", () => {
    create();
    component.start.set(RESPONSE.slots[0]);
    requestAppointment.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 429 })),
    );

    component.submit(validForm);

    expect(component.errorMessage()).toContain("später");
  });

  it("zeigt neutral 'keine freien Termine', wenn der Kalender nicht antwortet", () => {
    spyOn(console, "error");
    loadSlots.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 503 })),
    );
    create();
    const switched = jasmine.createSpy("switched");
    component.switchToInquiry.subscribe(switched);
    const notice = fixture.nativeElement.querySelector(
      ".notice",
    ) as HTMLElement;

    expect(notice.textContent?.trim()).toBe(
      "Aktuell gibt es keine freien Termine.",
    );
    expect(notice.hasAttribute("role")).toBeFalse();
    expect(statusRegion().textContent?.trim()).toBe(
      "Aktuell gibt es keine freien Termine.",
    );
    expect(notice.classList).not.toContain("bad");
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    expect(text()).not.toContain("Erneut versuchen");
    expect(console.error).toHaveBeenCalled();

    const buttons = fixture.nativeElement.querySelectorAll("button");
    expect(buttons.length).toBe(1);
    (buttons[0] as HTMLButtonElement).click();

    expect(buttons[0].textContent.trim()).toBe("Anfrage schreiben");
    expect(switched).toHaveBeenCalled();
  });

  it("zeigt denselben Hinweis, wenn kein Termin frei ist", () => {
    loadSlots.and.returnValue(of({ ...RESPONSE, slots: [] }));
    create();
    const switched = jasmine.createSpy("switched");
    component.switchToInquiry.subscribe(switched);
    const notice = fixture.nativeElement.querySelector(
      ".notice",
    ) as HTMLElement;

    expect(notice.textContent?.trim()).toBe(
      "Aktuell gibt es keine freien Termine.",
    );
    expect(notice.className).toBe("notice");
    expect(notice.hasAttribute("role")).toBeFalse();
    expect(statusRegion().textContent?.trim()).toBe(
      "Aktuell gibt es keine freien Termine.",
    );

    (
      fixture.nativeElement.querySelector(".btn-p") as HTMLButtonElement
    ).click();
    expect(switched).toHaveBeenCalled();
  });

  it("schreibt die Ursache eines fehlgeschlagenen Abrufs in die Konsole", () => {
    const log = spyOn(console, "error");
    loadSlots.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 0,
            statusText: "Unknown Error",
            url: "https://crm.sonjawaldenspuhl.de/api/public/booking/kielstack",
          }),
      ),
    );
    create();

    expect(component.state()).toBe("failed");
    expect(log).toHaveBeenCalledWith(
      jasmine.stringContaining("nicht geladen"),
      jasmine.objectContaining({
        status: 0,
        url: "https://crm.sonjawaldenspuhl.de/api/public/booking/kielstack",
      }),
    );
  });

  it("sagt es offen, wenn kein Termin frei ist", () => {
    const log = spyOn(console, "error");
    loadSlots.and.returnValue(of({ ...RESPONSE, slots: [] }));
    create();

    expect(component.state()).toBe("ready");
    expect(text()).toContain("Aktuell gibt es keine freien Termine.");
    expect(log).not.toHaveBeenCalled();
  });

  it("setzt den Fokus auf die Überschrift, wenn das Neuladen scheitert", async () => {
    spyOn(console, "error");
    create();
    document.body.appendChild(fixture.nativeElement);
    component.state.set("sent");
    fixture.detectChanges();
    loadSlots.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 503 })),
    );

    (
      fixture.nativeElement.querySelector(".linkbtn") as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    await new Promise((resolve) => requestAnimationFrame(resolve));

    expect(document.activeElement?.id).toBe("booking-heading");
    expect(text()).toContain("Aktuell gibt es keine freien Termine.");
    fixture.nativeElement.remove();
  });

  it("setzt den Fokus nach erneutem Laden auf die Überschrift", async () => {
    create();
    document.body.appendChild(fixture.nativeElement);
    component.state.set("sent");
    fixture.detectChanges();

    (
      fixture.nativeElement.querySelector(".linkbtn") as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    await new Promise((resolve) => requestAnimationFrame(resolve));

    expect(document.activeElement?.id).toBe("booking-heading");
    expect(text()).toContain("Wann passt es Ihnen?");
    fixture.nativeElement.remove();
  });

  it("zeigt nur den neutralen Hinweis, wenn der letzte Termin vergeben wurde", () => {
    create();
    component.start.set(RESPONSE.slots[0]);
    requestAppointment.and.returnValue(throwError(slotTakenError));
    loadSlots.and.returnValue(of({ ...RESPONSE, slots: [] }));

    component.submit(validForm);
    fixture.detectChanges();

    expect(loadSlots).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    expect(fixture.nativeElement.querySelector(".notice.bad")).toBeNull();
    expect(text()).not.toContain("vergeben");
    const notices = fixture.nativeElement.querySelectorAll(".notice");
    expect(notices.length).toBe(1);
    expect(notices[0].textContent.trim()).toBe(
      "Aktuell gibt es keine freien Termine.",
    );
    expect(statusRegion().textContent?.trim()).toBe(
      "Aktuell gibt es keine freien Termine.",
    );
  });

  it("zeigt den Konflikthinweis, wenn es noch andere Termine gibt", () => {
    create();
    component.start.set(RESPONSE.slots[0]);
    requestAppointment.and.returnValue(throwError(slotTakenError));

    component.submit(validForm);
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector(
      '[role="alert"]',
    ) as HTMLElement;
    expect(alert.textContent).toContain("vergeben");
    expect(component.days().length).toBe(2);
  });

  for (const scenario of [
    {
      name: "fehlgeschlagener Abfrage",
      settle: (pending: Subject<BookingSlots>) =>
        pending.error(new HttpErrorResponse({ status: 503 })),
    },
    {
      name: "leerer Terminliste",
      settle: (pending: Subject<BookingSlots>) => {
        pending.next({ ...RESPONSE, slots: [] });
        pending.complete();
      },
    },
  ]) {
    it(`behaelt die Statusregion und aktualisiert ihren Text bei ${scenario.name}`, () => {
      spyOn(console, "error");
      const pending = new Subject<BookingSlots>();
      loadSlots.and.returnValue(pending);
      create();

      const region = statusRegion();
      expect(region.textContent?.trim()).toBe("Freie Termine werden geladen …");

      scenario.settle(pending);
      fixture.detectChanges();

      // Dasselbe Element bleibt stehen, nur der Text wechselt: so wird angesagt.
      expect(statusRegion()).toBe(region);
      expect(region.isConnected).toBeTrue();
      expect(region.textContent?.trim()).toBe(
        "Aktuell gibt es keine freien Termine.",
      );
    });
  }

  it("behaelt die Statusregion auch beim Neuladen nach 'Weiteren Termin anfragen'", () => {
    spyOn(console, "error");
    create();
    component.state.set("sent");
    fixture.detectChanges();
    const region = statusRegion();
    expect(region.textContent).toContain("ist eingegangen");

    const pending = new Subject<BookingSlots>();
    loadSlots.and.returnValue(pending);
    (
      fixture.nativeElement.querySelector(".linkbtn") as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(statusRegion()).toBe(region);
    expect(region.textContent?.trim()).toBe("Freie Termine werden geladen …");

    pending.error(new HttpErrorResponse({ status: 503 }));
    fixture.detectChanges();
    expect(statusRegion()).toBe(region);
    expect(region.textContent?.trim()).toBe(
      "Aktuell gibt es keine freien Termine.",
    );
  });

  it("laesst die Statusregion leer, wenn Termine zur Auswahl stehen", () => {
    create();

    expect(statusRegion().textContent?.trim()).toBe("");
  });

  it("markiert den gewählten Tag mit aria-pressed", () => {
    create();
    const pressed = fixture.nativeElement.querySelectorAll(
      '.chips button[aria-pressed="true"]',
    );

    expect(pressed.length).toBe(1);
  });
});
