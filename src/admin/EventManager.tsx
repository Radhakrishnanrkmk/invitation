import { useState } from 'react';
import { ExternalLink, MapPin, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import { hydrateWeddingContent } from '../data/defaultContent.ts';
import type { Language, WeddingContent, WeddingEvent } from '../types/wedding.ts';
import { BilingualToggleBar } from './BilingualToggleBar.tsx';

interface EventManagerProps {
  draft: WeddingContent;
  onChange: (next: WeddingContent) => void;
  onUploadFile: (file: File) => Promise<string>;
}

export function EventManager({ draft, onChange, onUploadFile }: EventManagerProps) {
  const [editLang, setEditLang] = useState<Language>('en');
  const hydrated = hydrateWeddingContent(draft);
  const ta = hydrated.translations!.ta;

  const activeCeremonies = editLang === 'en' ? hydrated.ceremonies : ta.ceremonies;
  const events = [...activeCeremonies.events].sort((a, b) => a.sortOrder - b.sortOrder);

  const commitCeremonies = (
    nextCeremonies: WeddingContent['ceremonies'],
    mirrorSharedEventPatch?: { id: string; patch: Partial<WeddingEvent> },
  ) => {
    if (editLang === 'en') {
      const nextTaEvents = mirrorSharedEventPatch
        ? ta.ceremonies.events.map((ev) =>
            ev.id === mirrorSharedEventPatch.id
              ? { ...ev, ...mirrorSharedEventPatch.patch }
              : ev,
          )
        : ta.ceremonies.events;
      onChange({
        ...hydrated,
        ceremonies: nextCeremonies,
        translations: {
          ta: {
            ...ta,
            ceremonies: { ...ta.ceremonies, events: nextTaEvents },
          },
        },
      });
    } else {
      const nextEnEvents = mirrorSharedEventPatch
        ? hydrated.ceremonies.events.map((ev) =>
            ev.id === mirrorSharedEventPatch.id
              ? { ...ev, ...mirrorSharedEventPatch.patch }
              : ev,
          )
        : hydrated.ceremonies.events;
      onChange({
        ...hydrated,
        ceremonies: { ...hydrated.ceremonies, events: nextEnEvents },
        translations: {
          ta: {
            ...ta,
            ceremonies: nextCeremonies,
          },
        },
      });
    }
  };

  const setEvents = (
    nextEvents: WeddingEvent[],
    mirrorSharedEventPatch?: { id: string; patch: Partial<WeddingEvent> },
  ) => {
    const normalized = nextEvents.map((ev, i) => ({ ...ev, sortOrder: i }));
    commitCeremonies({ ...activeCeremonies, events: normalized }, mirrorSharedEventPatch);
  };

  const updateEvent = (id: string, patch: Partial<WeddingEvent>) => {
    const sharedPatch: Partial<WeddingEvent> = {};
    if ('imageUrl' in patch) sharedPatch.imageUrl = patch.imageUrl;
    if ('mapUrl' in patch) sharedPatch.mapUrl = patch.mapUrl;
    if ('atmosphere' in patch) sharedPatch.atmosphere = patch.atmosphere;
    if ('kind' in patch) sharedPatch.kind = patch.kind;

    setEvents(
      events.map((ev) => (ev.id === id ? { ...ev, ...patch } : ev)),
      Object.keys(sharedPatch).length ? { id, patch: sharedPatch } : undefined,
    );
  };

  const addEvent = () => {
    const id = `event-${Date.now()}`;
    const num = hydrated.ceremonies.events.length + 1;
    const newEn: WeddingEvent = {
      id,
      kind: 'custom',
      dayLabel: `DAY ${num}`,
      title: 'Sangeet & Celebration',
      overlayTitle: 'Sangeet',
      dateDisplay: 'TUESDAY · 29 DECEMBER 2026',
      dayOfWeek: 'Tue',
      dayNumber: '29',
      monthYear: 'December 2026',
      timeRange: '7:00 PM Onwards',
      timeHeadline: 'FROM 7:00 PM ONWARDS',
      venueName: 'Grand Courtyard Pavilion',
      venueAddress: 'Vellore',
      description: 'An evening of music, laughter, and family celebration.',
      imageUrl: '/src/assets/images/ceremony_reception_night_1797331649042.jpg',
      mapUrl: 'https://maps.google.com/?q=Vellore',
      atmosphere: 'starry_night',
      sortOrder: num - 1,
      schedule: [
        { id: `sch-${Date.now()}-1`, time: '7:00 PM', label: 'Arrival & Welcome' },
        { id: `sch-${Date.now()}-2`, time: '8:00 PM', label: 'Music & Dinner' },
      ],
    };
    const newTa: WeddingEvent = {
      ...newEn,
      dayLabel: `நாள் ${num}`,
      title: 'இசை & கொண்டாட்டம்',
      overlayTitle: 'கொண்டாட்டம்',
      dateDisplay: 'செவ்வாய்க்கிழமை · 29 டிசம்பர் 2026',
      dayOfWeek: 'செவ்வாய்',
      monthYear: 'டிசம்பர் 2026',
      timeRange: 'இரவு 7:00 மணி முதல்',
      timeHeadline: 'இரவு 7:00 மணி முதல்',
      venueName: 'மண்டபம்',
      venueAddress: 'வேலூர்',
      description: 'இசையும் மகிழ்ச்சியும் நிறைந்த குடும்பக் கொண்டாட்ட மாலை.',
      schedule: [
        { id: `sch-${Date.now()}-1`, time: 'இரவு 7:00', label: 'வரவேற்பு' },
        { id: `sch-${Date.now()}-2`, time: 'இரவு 8:00', label: 'இசை & இரவு விருந்து' },
      ],
    };
    onChange({
      ...hydrated,
      ceremonies: {
        ...hydrated.ceremonies,
        events: [...hydrated.ceremonies.events, newEn],
      },
      translations: {
        ta: {
          ...ta,
          ceremonies: {
            ...ta.ceremonies,
            events: [...ta.ceremonies.events, newTa],
          },
        },
      },
    });
  };

  const deleteEvent = (id: string) => {
    onChange({
      ...hydrated,
      ceremonies: {
        ...hydrated.ceremonies,
        events: hydrated.ceremonies.events
          .filter((item) => item.id !== id)
          .map((ev, i) => ({ ...ev, sortOrder: i })),
      },
      translations: {
        ta: {
          ...ta,
          ceremonies: {
            ...ta.ceremonies,
            events: ta.ceremonies.events
              .filter((item) => item.id !== id)
              .map((ev, i) => ({ ...ev, sortOrder: i })),
          },
        },
      },
    });
  };

  return (
    <div className="space-y-6">
      <BilingualToggleBar
        activeLang={editLang}
        onChange={setEditLang}
        contextLabel="Edit English and Tamil ceremony titles, venues, descriptions, and schedules independently."
      />

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-slate-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Sacred Ceremonies &amp; Events ({editLang === 'en' ? 'English' : 'தமிழ்'})
              </h2>
              <p className="text-xs text-slate-500">
                Artwork and Google Maps links sync across both languages automatically.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={addEvent}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Ceremony / Event
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Section Kicker</label>
            <input
              type="text"
              value={activeCeremonies.kicker}
              onChange={(e) =>
                commitCeremonies({ ...activeCeremonies, kicker: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Section Heading</label>
            <input
              type="text"
              value={activeCeremonies.heading}
              onChange={(e) =>
                commitCeremonies({ ...activeCeremonies, heading: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {events.map((ev) => (
        <section key={ev.id} className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <span className="font-admin-mono text-xs text-slate-500">{ev.dayLabel}</span>
              <h3 className="text-base font-semibold text-slate-900">{ev.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => deleteEvent(ev.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Event
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[200px_1fr]">
            <div className="space-y-2.5">
              <div className="aspect-[3/4] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                {ev.imageUrl ? (
                  <img
                    src={ev.imageUrl}
                    alt={ev.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              <label className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
                <Upload className="h-3.5 w-3.5" />
                Upload Event Art
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const url = await onUploadFile(file);
                    updateEvent(ev.id, { imageUrl: url });
                  }}
                />
              </label>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  Card Atmosphere
                </label>
                <select
                  value={ev.atmosphere}
                  onChange={(e) =>
                    updateEvent(ev.id, {
                      atmosphere: e.target.value as WeddingEvent['atmosphere'],
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="daylight">Daylight Mandapam</option>
                  <option value="starry_night">Starry Night (with Flying Doves)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  Visibility Group
                </label>
                <select
                  value={ev.kind || 'wedding'}
                  onChange={(e) =>
                    updateEvent(ev.id, {
                      kind: e.target.value as WeddingEvent['kind'],
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="wedding">Wedding Ceremony</option>
                  <option value="reception">Reception</option>
                  <option value="custom">Custom Ceremony</option>
                </select>
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Day Label</label>
                  <input
                    type="text"
                    value={ev.dayLabel}
                    onChange={(e) => updateEvent(ev.id, { dayLabel: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Event Title</label>
                  <input
                    type="text"
                    value={ev.title}
                    onChange={(e) => updateEvent(ev.id, { title: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Overlay Heading
                  </label>
                  <input
                    type="text"
                    value={ev.overlayTitle}
                    onChange={(e) => updateEvent(ev.id, { overlayTitle: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Day of Week</label>
                  <input
                    type="text"
                    value={ev.dayOfWeek}
                    onChange={(e) => updateEvent(ev.id, { dayOfWeek: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Date Number</label>
                  <input
                    type="text"
                    value={ev.dayNumber}
                    onChange={(e) => updateEvent(ev.id, { dayNumber: e.target.value })}
                    className="font-admin-mono mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">Month &amp; Year</label>
                  <input
                    type="text"
                    value={ev.monthYear}
                    onChange={(e) => updateEvent(ev.id, { monthYear: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Full Date Header</label>
                  <input
                    type="text"
                    value={ev.dateDisplay}
                    onChange={(e) => updateEvent(ev.id, { dateDisplay: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Overlay Time</label>
                  <input
                    type="text"
                    value={ev.timeRange}
                    onChange={(e) => updateEvent(ev.id, { timeRange: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Card Time Headline</label>
                  <input
                    type="text"
                    value={ev.timeHeadline}
                    onChange={(e) => updateEvent(ev.id, { timeHeadline: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Venue Name</label>
                  <input
                    type="text"
                    value={ev.venueName}
                    onChange={(e) => updateEvent(ev.id, { venueName: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Venue Address</label>
                  <input
                    type="text"
                    value={ev.venueAddress}
                    onChange={(e) => updateEvent(ev.id, { venueAddress: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Event Description</label>
                <textarea
                  rows={2}
                  value={ev.description}
                  onChange={(e) => updateEvent(ev.id, { description: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <MapPin className="h-3.5 w-3.5" />
                  Google Maps Location URL
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="url"
                    value={ev.mapUrl}
                    onChange={(e) => updateEvent(ev.id, { mapUrl: e.target.value })}
                    placeholder="https://maps.google.com/?q=..."
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                  />
                  {ev.mapUrl.startsWith('http') && (
                    <a
                      href={ev.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      Test
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">Ceremony Schedule Rows</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateEvent(ev.id, {
                        schedule: [
                          ...ev.schedule,
                          {
                            id: `sch-${Date.now()}`,
                            time: editLang === 'en' ? '7:00 PM' : 'இரவு 7:00',
                            label: editLang === 'en' ? 'New Program' : 'புதிய நிகழ்வு',
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Plus className="h-3 w-3" />
                    Add Time Slot
                  </button>
                </div>
                <div className="mt-3 space-y-2">
                  {ev.schedule.map((row) => (
                    <div key={row.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={row.time}
                        placeholder="Time"
                        onChange={(e) =>
                          updateEvent(ev.id, {
                            schedule: ev.schedule.map((s) =>
                              s.id === row.id ? { ...s, time: e.target.value } : s,
                            ),
                          })
                        }
                        className="font-admin-mono w-36 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={row.label}
                        placeholder="Program name"
                        onChange={(e) =>
                          updateEvent(ev.id, {
                            schedule: ev.schedule.map((s) =>
                              s.id === row.id ? { ...s, label: e.target.value } : s,
                            ),
                          })
                        }
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateEvent(ev.id, {
                            schedule: ev.schedule.filter((s) => s.id !== row.id),
                          })
                        }
                        aria-label="Remove schedule row"
                        className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
