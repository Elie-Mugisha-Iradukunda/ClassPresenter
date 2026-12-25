import { useState, useCallback } from 'react';

interface StandalonePresenterProps {}

export function StandalonePresenter({}: StandalonePresenterProps) {
  const [message, setMessage] = useState('');
  const [presenting, setPresenting] = useState(false);

  const electronAPI = window.electronAPI as unknown as {
    pdfPresentFile: () => Promise<{
      success: boolean;
      cancelled?: boolean;
      windowId?: number;
      fileName?: string;
      totalSlides?: number;
    }>;
  };

  const handlePresentFile = useCallback(async () => {
    setPresenting(true);
    setMessage('');
    try {
      const result = await electronAPI.pdfPresentFile();
      if (result.cancelled) return;
      if (result.success) {
        setMessage(
          `Presenting: ${result.fileName} (${
            result.totalSlides !== undefined ? result.totalSlides : '?'
          } pages)`
        );
      } else {
        setMessage('No file selected.');
      }
    } catch (err) {
      setMessage('Error opening file: ' + (err as Error).message);
    } finally {
      setPresenting(false);
    }
  }, []);

  return (
    <div className="bg-white p-6 rounded-lg shadow mb-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-brand-900">
            Present a File (Standalone)
          </h2>
          <p className="text-sm text-brand-600">
            Open any PDF or PowerPoint file to present it without saving
            it to a cohort. No tracking is recorded for standalone sessions.
          </p>
        </div>
        <button
          onClick={handlePresentFile}
          disabled={presenting}
          className="bg-brand-900 text-white px-4 py-2 rounded hover:bg-brand-800 transition text-sm disabled:opacity-50"
        >
          {presenting ? 'Opening...' : '+ Select File to Present'}
        </button>
      </div>
      {message && <p className="mt-4 text-brand-600 text-sm">{message}</p>}
    </div>
  );
}
