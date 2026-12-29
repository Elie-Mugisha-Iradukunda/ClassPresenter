import React, { useState, useCallback } from 'react';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';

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
      const baseId = name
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

      // Upload selected files after cohort is created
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

  return (
    <div className="min-h-screen bg-brand-50 p-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <button
            type="button"
            onClick={onCancel}
            className="text-brand-600 hover:text-brand-900 hover:underline flex items-center gap-2 text-sm font-medium"
          >
            ← Back to Home
          </button>
          <h1 className="text-2xl font-bold text-brand-900">New Cohort</h1>
        </div>

        <form onSubmit={handleCreate} className="bg-white p-8 rounded-2xl shadow border border-brand-200 space-y-6">
          {/* Cohort Name */}
          <div>
            <label className="block text-sm font-medium text-brand-700 mb-2">
              Cohort Name <span className="text-brand-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Day Cohort 2027"
              className="w-full border border-brand-300 rounded-xl px-4 py-3 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition"
              autoFocus
            />
          </div>

          {/* Session Type */}
          <div>
            <label className="block text-sm font-medium text-brand-700 mb-3">
              Session Type
            </label>
            <div className="grid grid-cols-3 gap-3">
              {['Day', 'Evening', 'Weekend'].map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSessionType(type as SessionType)}
                  className={`flex flex-col items-center justify-center p-4 rounded-xl border ${
                    sessionType === type
                      ? 'border-brand-500 bg-brand-50 text-brand-900'
                      : 'border-brand-200 text-brand-600 hover:border-brand-400'
                  } transition`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 ${
                    sessionType === type ? 'bg-brand-500 text-white' : 'bg-brand-100 text-brand-600'
                  }`}>
                    {type === 'Day' ? '☀' : type === 'Evening' ? '🌙' : '🏷'}
                  </div>
                  <span className="text-sm font-medium">{type}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Day Session (only for Day type) */}
          {sessionType === 'Day' && (
            <div>
              <label className="block text-sm font-medium text-brand-700 mb-3">
                When during the day?
              </label>
              <div className="flex gap-3">
                {['morning', 'afternoon', 'all-day'].map((session) => (
                  <button
                    key={session}
                    type="button"
                    onClick={() => setDaySession(session as DaySession)}
                    className={`flex-1 px-4 py-3 rounded-xl border ${
                      daySession === session
                        ? 'border-brand-500 bg-brand-50 text-brand-900'
                        : 'border-brand-200 text-brand-600 hover:border-brand-400'
                    } transition text-sm font-medium capitalize`}
                  >
                    {session}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Start Time (only for Evening and Weekend) */}
          {(sessionType === 'Evening' || sessionType === 'Weekend') && (
            <div>
              <label className="block text-sm font-medium text-brand-700 mb-2">
                Class starts at
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full border border-brand-300 rounded-xl px-4 py-3 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition"
              />
              <p className="text-xs text-brand-500 mt-1">
                End time is optional — leave blank if not known
              </p>
            </div>
          )}

          {/* Room */}
          <div>
            <label className="block text-sm font-medium text-brand-700 mb-2">
              Room (optional)
            </label>
            <input
              type="text"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="e.g., Room 205, Lecture Hall A"
              className="w-full border border-brand-300 rounded-xl px-4 py-3 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition"
            />
            <p className="text-xs text-brand-500 mt-1">
              Room can change — this is just for reference
            </p>
          </div>

          {/* Starting Materials */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="block text-sm font-medium text-brand-700">
                Starting Materials (optional)
              </label>
              <button
                type="button"
                onClick={handleSelectFiles}
                className="text-sm text-brand-600 hover:text-brand-900 hover:underline"
              >
                Select PDF files
              </button>
            </div>
            <p className="text-xs text-brand-500 mb-3">
              Upload PDF files to use with this cohort. You can skip this and add materials later.
            </p>
            {selectedFiles.length > 0 ? (
              <div className="space-y-2">
                {selectedFiles.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-2 rounded border border-brand-200 bg-brand-50"
                  >
                    <span className="text-sm text-brand-700 truncate max-w-[200px]">
                      📄 {file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      className="text-brand-400 hover:text-red-600 ml-2"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-brand-400 italic">
                No files selected
              </div>
            )}
          </div>

          <div className="pt-6">
            <button
              type="submit"
              disabled={creating || !name.trim()}
              className="w-full bg-brand-900 text-white px-6 py-3.5 rounded-xl hover:bg-brand-800 disabled:opacity-50 transition font-medium"
            >
              {creating ? 'Creating Cohort...' : 'Create Cohort'}
            </button>
          </div>
        </form>

        {message && (
          <div className="mt-6 p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {message}
          </div>
        )}
      </div>
    </div>
  );
}
