import { useState, useEffect, useCallback } from 'react';
import type { Schedule } from '../../../domain/schedules/schedule.entity';
import { ScheduleRepositoryIpc } from '../../../adapters/ipc/schedule.ipc';
import { scheduleDurationHours } from '../../utils/format';
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from '../common/Icons';
import { HelpTip } from '../common/HelpTip';
import { useT } from '../../../i18n/LanguageProvider';

const scheduleRepo = new ScheduleRepositoryIpc();

const START_HOUR = 6;
const END_HOUR = 22;
const ROW_PX = 44;
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);
const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type CalView = 'day' | 'week' | 'month';

interface PopoverState {
  id: string | null; // null = new
  date: string; // YYYY-MM-DD
  start: string;
  end: string;
  title: string;
  description: string;
  remind: boolean;
  repeatWeeks: number;
  left: number;
  top: number;
}

function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function parseDate(s: string): Date {
  return new Date(`${s}T00:00:00`);
}
function addDays(s: string, n: number): string {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}
function startOfWeek(s: string): string {
  const d = parseDate(s);
  const offset = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - offset);
  return toDateStr(d);
}
function padHour(h: number): string {
  return `${String(h).padStart(2, '0')}:00`;
}
function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

const POPOVER_W = 320;
function placePopover(rect: DOMRect): { left: number; top: number } {
  const margin = 8;
  let left = rect.right + 8;
  if (left + POPOVER_W > window.innerWidth - margin) left = rect.left - POPOVER_W - 8;
  if (left < margin) left = Math.min(Math.max(margin, rect.left), window.innerWidth - POPOVER_W - margin);
  const top = Math.min(Math.max(margin, rect.top), window.innerHeight - 120);
  return { left, top };
}

interface ScheduleManagerProps {
  cohortId: string;
}

export function ScheduleManager({ cohortId }: ScheduleManagerProps) {
  const { t, lang } = useT();
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [view, setView] = useState<CalView>('day');
  const [anchor, setAnchor] = useState<string>(() => toDateStr(new Date()));
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const [message, setMessage] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);

  const today = toDateStr(new Date());

  const notify = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setMessage({ text, kind });
    setTimeout(() => setMessage((prev) => (prev?.text === text ? null : prev)), 3200);
  }, []);

  const load = useCallback(async () => {
    try {
      setSchedules(await scheduleRepo.listByCohort(cohortId));
    } catch (err) {
      notify(t('schedule.errorLoad', { msg: (err as Error).message }), 'err');
    }
  }, [cohortId, notify, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const eventsForDate = useCallback(
    (dateStr: string): Schedule[] => {
      const dow = parseDate(dateStr).getDay();
      return schedules
        .filter((s) => s.eventDate === dateStr || (s.eventDate === null && s.dayOfWeek === dow))
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
    },
    [schedules]
  );

  const openNew = (date: string, startHour: number, rect: DOMRect) => {
    const pos = placePopover(rect);
    setPopover({
      id: null,
      date,
      start: padHour(startHour),
      end: padHour(Math.min(startHour + 1, END_HOUR)),
      title: '',
      description: '',
      remind: true,
      repeatWeeks: 1,
      ...pos,
    });
  };

  const openEdit = (s: Schedule, rect: DOMRect) => {
    const pos = placePopover(rect);
    setPopover({
      id: s.id,
      date: s.eventDate ?? anchor,
      start: s.startTime,
      end: s.endTime,
      title: s.title ?? '',
      description: s.description ?? '',
      remind: s.remind,
      repeatWeeks: 1,
      ...pos,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!popover) return;
    if (scheduleDurationHours(popover.start, popover.end) <= 0) {
      notify('End time must be after start time.', 'err');
      return;
    }
    try {
      if (popover.id) {
        await scheduleRepo.update(popover.id, {
          eventDate: popover.date,
          startTime: popover.start,
          endTime: popover.end,
          title: popover.title.trim() || null,
          description: popover.description.trim() || null,
          remind: popover.remind,
        });
        notify(t('schedule.updated'));
      } else {
        const weeks = Math.max(1, Math.min(52, Math.floor(popover.repeatWeeks) || 1));
        for (let w = 0; w < weeks; w += 1) {
          await scheduleRepo.create({
            id: `sched-${Date.now()}-${w}-${Math.random().toString(36).slice(2, 6)}`,
            cohortId,
            eventDate: addDays(popover.date, w * 7),
            startTime: popover.start,
            endTime: popover.end,
            title: popover.title.trim() || null,
            description: popover.description.trim() || null,
            remind: popover.remind,
          });
        }
        notify(weeks > 1 ? `${weeks} classes added.` : 'Class added.');
      }
      setPopover(null);
      await load();
    } catch (err) {
      notify('Error saving class: ' + (err as Error).message, 'err');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await scheduleRepo.delete(id);
      setPopover(null);
      notify('Class deleted.');
      await load();
    } catch (err) {
      notify('Error deleting class: ' + (err as Error).message, 'err');
    }
  };

  const shift = (dir: 1 | -1) => {
    if (view === 'month') {
      const d = parseDate(anchor);
      d.setMonth(d.getMonth() + dir);
      setAnchor(toDateStr(d));
    } else if (view === 'week') {
      setAnchor(addDays(anchor, dir * 7));
    } else {
      setAnchor(addDays(anchor, dir));
    }
  };

  const headerLabel = (() => {
    if (view === 'month') {
      return parseDate(anchor).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    }
    if (view === 'week') {
      const start = startOfWeek(anchor);
      const end = addDays(start, 6);
      return `${parseDate(start).toLocaleDateString(locale, { day: 'numeric', month: 'short' })} – ${parseDate(end).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}`;
    }
    return parseDate(anchor).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  })();

  const renderHourGutter = () => (
    <div>
      {HOURS.map((h) => (
        <div key={h} className="pr-2 text-right text-[10px] text-faint" style={{ height: ROW_PX }}>
          <span className="relative -top-1.5">{padHour(h)}</span>
        </div>
      ))}
      {/* End-of-range label so the grid reads up to END_HOUR */}
      <div className="pr-2 text-right text-[10px] text-faint" style={{ height: 0 }}>
        <span className="relative -top-1.5">{padHour(END_HOUR)}</span>
      </div>
    </div>
  );

  const renderDayColumn = (dateStr: string) => {
    const dayEvents = eventsForDate(dateStr);
    return (
      <div className="relative border-l border-line">
        {HOURS.map((h) => (
          <button
            key={h}
            type="button"
            onClick={(e) => openNew(dateStr, h, e.currentTarget.getBoundingClientRect())}
            style={{ height: ROW_PX }}
            className="group block w-full border-b border-line transition hover:bg-surface-2"
            aria-label={t('schedule.addAria', { date: dateStr, time: padHour(h) })}
          >
            <span className="flex h-full items-center justify-center text-faint opacity-0 transition group-hover:opacity-100">
              <PlusIcon className="w-3.5 h-3.5" />
            </span>
          </button>
        ))}
        {dayEvents.map((s) => {
          const topPx = Math.max(0, ((toMinutes(s.startTime) - START_HOUR * 60) / 60) * ROW_PX);
          const heightPx = Math.max(24, ((toMinutes(s.endTime) - toMinutes(s.startTime)) / 60) * ROW_PX);
          return (
            <button
              key={s.id}
              type="button"
              onClick={(e) => openEdit(s, e.currentTarget.getBoundingClientRect())}
              style={{ top: topPx + 1, height: heightPx - 2 }}
              className="absolute inset-x-0.5 z-10 overflow-hidden rounded-md border border-accent-600/40 bg-sky-soft px-1.5 py-1 text-left text-[10px] leading-tight text-fg transition hover:border-accent-600"
              title={`${s.title ?? t('schedule.classWord')} · ${s.startTime}–${s.endTime}${s.remind ? ' · reminder' : ''}`}
            >
              <span className="block truncate font-semibold text-fg">{s.title || t('schedule.classWord')}</span>
              <span className="block font-mono text-accent-600">
                {s.startTime}–{s.endTime}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="bg-surface rounded-xl border border-line p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-1.5 text-base font-semibold text-fg">
            {t('schedule.title')}
            <HelpTip label={t('schedule.title')}>{t('schedule.help')}</HelpTip>
          </h2>
          <p className="mt-0.5 text-xs text-muted">{t('schedule.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-line bg-surface-2 p-0.5 text-xs">
            {(['day', 'week', 'month'] as CalView[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`rounded px-2.5 py-1 font-medium capitalize transition ${
                  view === v ? 'bg-surface text-fg shadow-xs' : 'text-muted hover:text-fg'
                }`}
              >
                {t(`schedule.view.${v}` as 'schedule.view.day')}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={(e) =>
              setPopover({
                id: null,
                date: anchor,
                start: '08:00',
                end: '10:00',
                title: '',
                description: '',
                remind: true,
                repeatWeeks: 1,
                ...placePopover(e.currentTarget.getBoundingClientRect()),
              })
            }
            className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white transition hover:bg-primary-hover"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            Add Class
          </button>
        </div>
      </div>

      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => shift(-1)} className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label={t('common.prev')}>
            <ChevronLeftIcon className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => setAnchor(today)} className="rounded-md border border-line px-2.5 py-1 text-xs font-medium text-fg-soft hover:bg-surface-2">
            {t('common.today')}
          </button>
          <button type="button" onClick={() => shift(1)} className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label={t('common.next')}>
            <ChevronRightIcon className="w-4 h-4" />
          </button>
        </div>
        <span className="text-sm font-medium text-fg">{headerLabel}</span>
      </div>

      {view === 'day' && (
        <div className="overflow-x-auto">
          <div className="min-w-[280px]">
            <div className="grid" style={{ gridTemplateColumns: '56px minmax(0, 1fr)' }}>
              {renderHourGutter()}
              {renderDayColumn(anchor)}
            </div>
          </div>
        </div>
      )}

      {view === 'week' && (
        <div className="overflow-x-auto">
          <div className="min-w-[760px]">
            <div className="grid border-b border-line" style={{ gridTemplateColumns: '56px repeat(7, minmax(0, 1fr))' }}>
              <div />
              {DAY_SHORT.map((label, i) => {
                const dateStr = addDays(startOfWeek(anchor), i);
                const isToday = dateStr === today;
                return (
                  <div key={label} className={`px-2 py-1.5 text-center text-[11px] font-semibold ${isToday ? 'text-accent-600' : 'text-muted'}`}>
                    {t(`weekdayShort.${i === 6 ? 0 : i + 1}` as 'weekdayShort.0')}{' '}
                    <span className="font-normal text-faint">{parseDate(dateStr).getDate()}</span>
                  </div>
                );
              })}
            </div>
            <div className="grid" style={{ gridTemplateColumns: '56px repeat(7, minmax(0, 1fr))' }}>
              {renderHourGutter()}
              {DAY_SHORT.map((_, i) => (
                <div key={`col${i}`} className="contents">
                  {renderDayColumn(addDays(startOfWeek(anchor), i))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {view === 'month' && (
        <MonthGrid
          anchor={anchor}
          today={today}
          eventsForDate={eventsForDate}
          onPickDay={(dateStr) => {
            setAnchor(dateStr);
            setView('day');
          }}
          onAddAt={(dateStr, hour, rect) => openNew(dateStr, hour, rect)}
        />
      )}

      {message && (
        <p className={`mt-3 rounded-md border px-3 py-1.5 text-xs ${message.kind === 'err' ? 'border-danger-border bg-danger-soft text-danger' : 'border-accent-600/20 bg-sky-soft/60 text-sky'}`}>
          {message.text}
        </p>
      )}

      {popover && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setPopover(null)} />
          <form
            onSubmit={(e) => void handleSubmit(e)}
            style={{ position: 'fixed', left: popover.left, top: popover.top, width: POPOVER_W, maxHeight: 'calc(100vh - 24px)' }}
            className="z-50 overflow-y-auto rounded-xl border border-line bg-surface p-4 shadow-2xl"
          >
            <input
              autoFocus
              type="text"
              value={popover.title}
              onChange={(e) => setPopover({ ...popover, title: e.target.value })}
              placeholder={t('schedule.addTitle')}
              className="mb-2 w-full border-b border-line pb-1.5 text-base font-medium text-fg focus:border-accent-600 focus:outline-none"
            />
            <textarea
              value={popover.description}
              onChange={(e) => setPopover({ ...popover, description: e.target.value })}
              placeholder={t('schedule.addDescription')}
              rows={2}
              className="mb-3 w-full resize-none rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-sm text-fg focus:border-accent-600 focus:outline-none"
            />

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-4 text-muted">🗓</span>
                <input type="date" value={popover.date} onChange={(e) => setPopover({ ...popover, date: e.target.value })}
                  className="min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-2 py-1 text-sm focus:border-accent-600 focus:outline-none" />
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 text-muted">🕐</span>
                <input type="time" value={popover.start} onChange={(e) => setPopover({ ...popover, start: e.target.value })}
                  className="rounded-md border border-line-strong bg-surface px-2 py-1 text-sm focus:border-accent-600 focus:outline-none" />
                <span className="text-muted">–</span>
                <input type="time" value={popover.end} onChange={(e) => setPopover({ ...popover, end: e.target.value })}
                  className="rounded-md border border-line-strong bg-surface px-2 py-1 text-sm focus:border-accent-600 focus:outline-none" />
              </div>
              {!popover.id && (
                <div className="flex items-center gap-2">
                  <span className="w-4 text-muted">🔁</span>
                  <label className="text-xs text-fg-soft">{t('schedule.repeatFor')}</label>
                  <input type="number" min={1} max={52} value={popover.repeatWeeks}
                    onChange={(e) => setPopover({ ...popover, repeatWeeks: Number(e.target.value) })}
                    className="w-14 rounded-md border border-line-strong bg-surface px-2 py-1 text-sm tabular-nums focus:border-accent-600 focus:outline-none" />
                  <span className="text-xs text-fg-soft">{t('schedule.weeks')}</span>
                </div>
              )}
              <label className="flex items-center gap-2 text-xs text-fg-soft">
                <input type="checkbox" checked={popover.remind} onChange={(e) => setPopover({ ...popover, remind: e.target.checked })}
                  className="h-3.5 w-3.5 accent-accent-600" />
                {t('schedule.remind')}
              </label>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button type="submit" className="rounded-md bg-primary px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-primary-hover">
                {popover.id ? t('common.save') : t('common.add')}
              </button>
              <button type="button" onClick={() => setPopover(null)} className="rounded-md bg-line px-3.5 py-1.5 text-xs font-medium text-fg-soft transition hover:bg-line-strong">
                {t('common.cancel')}
              </button>
              {popover.id && (
                <button type="button" onClick={() => void handleDelete(popover.id!)}
                  className="ml-auto rounded-md border border-danger-border px-3 py-1.5 text-xs font-medium text-danger transition hover:bg-danger-soft">
                  {t('common.delete')}
                </button>
              )}
            </div>
          </form>
        </>
      )}
    </div>
  );
}

interface MonthGridProps {
  anchor: string;
  today: string;
  eventsForDate: (dateStr: string) => Schedule[];
  onPickDay: (dateStr: string) => void;
  onAddAt: (dateStr: string, hour: number, rect: DOMRect) => void;
}

function MonthGrid({ anchor, today, eventsForDate, onPickDay, onAddAt }: MonthGridProps) {
  const { t } = useT();
  const first = parseDate(`${anchor.slice(0, 7)}-01`);
  const gridStart = startOfWeek(toDateStr(first));
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const month = first.getMonth();

  return (
    <div className="grid grid-cols-7 gap-1">
      {DAY_SHORT.map((_, i) => (
        <div key={i} className="pb-1 text-center text-[10px] font-semibold uppercase tracking-wider text-muted">
          {t(`weekdayShort.${i === 6 ? 0 : i + 1}` as 'weekdayShort.0')}
        </div>
      ))}
      {cells.map((dateStr) => {
        const inMonth = parseDate(dateStr).getMonth() === month;
        const isToday = dateStr === today;
        const events = eventsForDate(dateStr);
        return (
          <div
            key={dateStr}
            className={`group min-h-[68px] rounded-lg border p-1.5 text-left ${
              inMonth ? 'border-line bg-surface-2/60' : 'border-transparent bg-transparent opacity-50'
            } ${isToday ? 'ring-1 ring-accent-600' : ''}`}
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => onPickDay(dateStr)}
                className={`text-[11px] font-semibold tabular-nums ${isToday ? 'text-accent-600' : 'text-fg-soft'}`}
                title={`Open ${dateStr}`}
              >
                {parseDate(dateStr).getDate()}
              </button>
              <button
                type="button"
                onClick={(e) => onAddAt(dateStr, 8, e.currentTarget.getBoundingClientRect())}
                className="text-faint opacity-0 transition group-hover:opacity-100 hover:text-fg"
                aria-label={t('schedule.addAria', { date: dateStr, time: padHour(8) })}
              >
                <PlusIcon className="w-3 h-3" />
              </button>
            </div>
            <div className="mt-1 space-y-0.5">
              {events.slice(0, 2).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={(e) => onPickDay(dateStr)}
                  className="block w-full truncate rounded bg-sky-soft px-1 py-0.5 text-left text-[10px] text-fg hover:bg-sky-soft/70"
                  title={`${s.title ?? t('schedule.classWord')} ${s.startTime}`}
                >
                  <span className="font-mono text-accent-600">{s.startTime}</span> {s.title || t('schedule.classWord')}
                </button>
              ))}
              {events.length > 2 && <span className="block px-1 text-[10px] text-faint">+{events.length - 2} more</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
