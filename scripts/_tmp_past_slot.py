from pathlib import Path

# tokens ts
tokens = Path("src/frontend/src/app/pages/calendar/calendar-visual-tokens.ts")
t = tokens.read_text(encoding="utf-8")
t = t.replace(
    "'booked' | 'open_slot' | 'canceled_booking' | 'canceled_slot';",
    "'booked' | 'open_slot' | 'past_slot' | 'canceled_booking' | 'canceled_slot';",
)
t = t.replace(
    """  open_slot: {
    key: 'open_slot',
    label: 'Available slot',
    cardLabel: 'Available Slot',
    className: 'state-open-slot'
  },
  canceled_booking: {""",
    """  open_slot: {
    key: 'open_slot',
    label: 'Available slot',
    cardLabel: 'Available Slot',
    className: 'state-open-slot'
  },
  past_slot: {
    key: 'past_slot',
    label: 'Past unfilled slot',
    cardLabel: 'Past Slot',
    className: 'state-past-slot'
  },
  canceled_booking: {""",
)
tokens.write_text(t, encoding="utf-8")
print("tokens ts ok")

# tokens css
css = Path("src/frontend/src/app/pages/calendar/calendar-visual-tokens.css")
c = css.read_text(encoding="utf-8")
if "state-past-slot" not in c:
    c = c.replace(
        """.state-open-slot {
  --state-fill: #e0f2fe;
  --state-border: #bfdbfe;
  --status-pill-fill: #2563eb;
  --status-pill-ink: #fff;
}

.state-canceled-booking {""",
        """.state-open-slot {
  --state-fill: #e0f2fe;
  --state-border: #bfdbfe;
  --status-pill-fill: #2563eb;
  --status-pill-ink: #fff;
}

/* Unfilled slot whose start time has passed — muted, not canceled. */
.state-past-slot {
  --state-fill: #f1f5f9;
  --state-border: #cbd5e1;
  --status-pill-fill: #94a3b8;
  --status-pill-ink: #fff;
}

.state-canceled-booking {""",
    )
    css.write_text(c, encoding="utf-8")
print("tokens css ok")

# event css — softer presence for past slots
event_css = Path("src/frontend/src/app/pages/calendar/calendar-event.component.css")
e = event_css.read_text(encoding="utf-8")
if "state-past-slot" not in e:
    e = e.replace(
        """.state-canceled-booking > .event-title,
.state-canceled-slot > .event-title {
  text-decoration: line-through;
  text-decoration-color: #71717a;
  text-decoration-thickness: 1px;
}""",
        """.state-past-slot {
  border-style: dashed;
  opacity: .78;
  box-shadow: none;
  color: #64748b;
}

.state-past-slot:hover {
  box-shadow: none;
}

.state-past-slot > .event-title,
.state-past-slot > time {
  color: #64748b;
  font-weight: 600;
}

.state-canceled-booking > .event-title,
.state-canceled-slot > .event-title {
  text-decoration: line-through;
  text-decoration-color: #71717a;
  text-decoration-thickness: 1px;
}""",
    )
    event_css.write_text(e, encoding="utf-8")
print("event css ok")

# calendar stateOf
comp = Path("src/frontend/src/app/pages/calendar/calendar.component.ts")
ct = comp.read_text(encoding="utf-8")
old = """  private stateOf(item: CalendarItem): CalendarVisualState {
    if (item.status === 'Available') return 'open_slot';
    if (item.status !== 'Canceled') return 'booked';
    return this.relationshipOf(item) === 'provider-slot'
      ? 'canceled_slot'
      : 'canceled_booking';
  }"""
new = """  private stateOf(item: CalendarItem): CalendarVisualState {
    if (item.status === 'Available') {
      // Start already passed: still on the calendar, but no longer bookable.
      return Date.parse(item.startDateTime) <= Date.now() ? 'past_slot' : 'open_slot';
    }
    if (item.status !== 'Canceled') return 'booked';
    return this.relationshipOf(item) === 'provider-slot'
      ? 'canceled_slot'
      : 'canceled_booking';
  }"""
assert old in ct
comp.write_text(ct.replace(old, new), encoding="utf-8")
print("component ok")

# spec
spec = Path("src/frontend/src/app/pages/calendar/calendar.component.spec.ts")
s = spec.read_text(encoding="utf-8")
if "marks past unfilled slots" not in s:
    insert = """
  it('marks past unfilled slots as Past Slot instead of Available Slot', () => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 11, 8, 12, 0, 0));
    const fixture = TestBed.createComponent(CalendarComponent);
    const pastStart = new Date(2026, 11, 1, 9, 0, 0);
    const futureStart = new Date(2026, 11, 20, 9, 0, 0);
    fixture.componentInstance.days = [{
      date: new Date(2026, 11, 1),
      isCurrentMonth: true,
      isToday: false,
      items: [
        {
          id: 'past-open',
          title: 'Open massage',
          category: 'Beauty',
          status: 'Available',
          startDateTime: pastStart.toISOString(),
          endDateTime: new Date(pastStart.getTime() + 3600000).toISOString()
        },
        {
          id: 'future-open',
          title: 'Open facial',
          category: 'Beauty',
          status: 'Available',
          startDateTime: futureStart.toISOString(),
          endDateTime: new Date(futureStart.getTime() + 3600000).toISOString()
        }
      ]
    }];
    fixture.componentInstance.view = 'agenda';
    fixture.detectChanges();

    const cards = Array.from(
      fixture.nativeElement.querySelectorAll('app-calendar-event')
    ) as HTMLElement[];
    const past = cards.find((card) => card.textContent?.includes('Open massage'));
    const future = cards.find((card) => card.textContent?.includes('Open facial'));
    expect(past?.querySelector('.status-badge')?.textContent).toContain('Past Slot');
    expect(past?.querySelector('.calendar-event')?.classList.contains('state-past-slot')).toBeTrue();
    expect(future?.querySelector('.status-badge')?.textContent).toContain('Available Slot');
    jasmine.clock().uninstall();
  });
"""
    # insert before final closing of describe - find last it block end
    if s.rstrip().endswith("});"):
        # find the outer describe close
        trimmed = s.rstrip()
        # last `});` closes describe
        idx = trimmed.rfind("\n});")
        body = trimmed[:idx]
        spec.write_text(body + "\n" + insert + "});\n", encoding="utf-8")
        print("spec ok")
    else:
        print("spec end unexpected")
else:
    print("spec already present")
