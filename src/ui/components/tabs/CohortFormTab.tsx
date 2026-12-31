import React, { useState, type DragEvent } from 'react';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';
import {
  ChevronLeftIcon,
  FilePdfIcon,
  MoonIcon,
  SunIcon,
  TrashIcon,
  UploadIcon,
  WeekendIcon,
} from '../common/Icons';

const cohortRepo = new CohortRepositoryIpc();
const deckRepo = new DeckRepositoryIpc();

type SessionType = 'Day' | 'Evening' | 'Weekend';
type DaySession = 'morning' | 'afternoon' | 'all-day';

interface CohortFormTabProps {
  onCohortCreated: (cohortId: string, cohortName: string) => void;
  onCancel: () => void;
}

export function CohortFormTab({ onCohortCreated, onCancel }: CohortFormTabProps) {
  const [name, setName] = useState('');
  const [sessionType, setSessionType] = useState<SessionType>('Day');
  const [daySession, setDaySession] = useState<DaySession>('morning');
  const [startTime, setStartTime] = useState('');
  const [room, setRoom] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<{ name: string; path: string }[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);

  const handleSelectFiles = async () => {
    const result = await deckRepo.selectFiles();
    if (result.success && result.filePaths) {
      const files = result.filePaths.map((path, i) => ({
        name: result.fileNames?.[i] || path,
        path,
      }));
      setSelectedFiles((prev) => [...prev, ...files]);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files)
      .filter((f) => f.name.toLowerCase().endsWith('.pdf'))
      .map((f) => ({ name: f.name, path: (f as File & { path?: string }).path || '' }))
      .filter((f) => f.path);
    if (dropped.length > 0) {
      setSelectedFiles((prev) => [...prev, ...dropped]);
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setMessage('Cohort name is required.');
      return;
    }

    setCreating(true);
    setMessage('');

    try {
      const baseId =
        name
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'cohort';

      const existing = await cohortRepo.list();
      const existingIds = new Set(existing.map((c) => c.id));
      let id = baseId;
      let counter = 1;
      while (existingIds.has(id)) {
        id = `${baseId}-${counter}`;
        counter += 1;
      }

      const scheduleDate = sessionType === 'Day' ? daySession : undefined;
      const scheduleTime = sessionType === 'Evening' || sessionType === 'Weekend' ? startTime : undefined;

      await cohortRepo.create({
        id,
        name: name.trim(),
        type: sessionType,
        scheduleDate,
        scheduleTime,
        room: room.trim() || undefined,
      });

      if (selectedFiles.length > 0) {
        const filePaths = selectedFiles.map((f) => f.path);
        await deckRepo.importFiles(id, filePaths);
      }

      onCohortCreated(id, name.trim());
    } catch (err) {
      setMessage('Error creating cohort: ' + (err as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const typeMeta: Array<{ type: SessionType; icon: React.ReactNode }> = [
    { type: 'Day', icon: <SunIcon className="w-5 h-5" /> },
    { type: 'Evening', icon: <MoonIcon className="w-5 h-5" /> },
    { type: 'Weekend', icon: <WeekendIcon className="w-5 h-5" /> },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-[#f3f6fa] p-6">
      <div className="max-w-2xl mx-auto pb-8">
        <div className="flex items-center gap-3 mb-5">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 text-xs font-medium px-2 py-1 rounded-md hover:bg-white transition"
          >
            <ChevronLeftIcon className="w-4 h-4" />
            Back
          </button>
          <h1 className="text-xl font-semibold text-slate-900">New Cohort</h1>
        </div>

        <form onSubmit={(e) => void handleCreate(e)} className="bg-white p-6 rounded-xl border border-[#d8e0ea] space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Cohort Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Year 4 Software Engineering (Day)"
              className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-600/15 transition"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">Session Type</label>
            <div className="grid grid-cols-3 gap-2.5">
              {typeMeta.map(({ type, icon }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSessionType(type)}
                  className={`flex flex-col items-center justify-center p-3.5 rounded-xl border transition ${
                    sessionType === type
                      ? 'border-accent-600 bg-sky-50 text-accent-700'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span className="mb-1.5">{icon}</span>
                  <span className="text-xs font-medium">{type}</span>
                </button>
              ))}
            </div>
          </div>

          {sessionType === 'Day' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">When during the day?</label>
              <div className="flex gap-2">
                {(['morning', 'afternoon', 'all-day'] as const).map((session) => (
                  <button
                    key={session}
                    type="button"
                    onClick={() => setDaySession(session)}
                    className={`flex-1 px-3 py-2 rounded-lg border text-xs font-medium capitalize transition ${
                      daySession === session
                        ? 'border-accent-600 bg-sky-50 text-accent-700'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {session.replace('-', ' ')}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(sessionType === 'Evening' || sessionType === 'Weekend') && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Class starts at</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3.5 py-2 text-sm focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-600/15 transition"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Room (optional)</label>
            <input
              type="text"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="e.g., Room 205, Lecture Hall A"
              className="w-full border border-slate-300 rounded-lg px-3.5 py-2 text-sm focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-600/15 transition"
            />
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-xl border border-dashed p-4 transition ${
              isDragging
                ? 'border-accent-600 bg-sky-50'
                : 'border-[#cbd5e1] bg-[#f8fafc]'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <UploadIcon className="w-4 h-4 text-slate-500" />
                Starting PDF Materials (optional)
              </div>
              <button
                type="button"
                onClick={() => void handleSelectFiles()}
                className="text-xs text-accent-700 hover:underline font-medium"
              >
                Browse files
              </button>
            </div>
            <p className="text-[11px] text-slate-500 mb-2">
              Drag and drop PDF files here, or browse from your computer.
            </p>
            {selectedFiles.length > 0 && (
              <div className="space-y-1.5 mt-3">
                {selectedFiles.map((file, index) => (
                  <div
                    key={`${file.path}-${index}`}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-md border border-slate-200 bg-white"
                  >
                    <span className="flex items-center gap-2 text-xs text-slate-700 truncate">
                      <FilePdfIcon className="w-4 h-4 text-[#dc2626] shrink-0" />
                      <span className="truncate">{file.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      className="p-1 text-slate-400 hover:text-red-600"
                      title="Remove"
                    >
                      <TrashIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={creating || !name.trim()}
            className="w-full bg-[#0f172a] text-white px-5 py-2.5 rounded-lg hover:bg-[#1e293b] disabled:opacity-50 transition text-sm font-medium"
          >
            {creating ? 'Creating Cohort…' : 'Create Cohort'}
          </button>
        </form>

        {message && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
            {message}
          </div>
        )}
      </div>
    </div>
  );
}
