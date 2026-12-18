import React, {useEffect, useState} from 'react';
import {Award, Download, Maximize2, X} from 'lucide-react';
import type {Certificate} from '../types/isports';

export const CertificatePreview: React.FC<{certificate: Certificate}> = ({certificate}) => {
  const [imageError, setImageError] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  const safeFileName = `iSPORTS_${certificate.rollNumber}_${certificate.eventName}`
    .replace(/[^a-zA-Z0-9_\-]+/g, '_')
    .slice(0, 64);

  return (
    <>
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
        <div className="aspect-[4/3] bg-slate-100 border-b border-slate-200 relative overflow-hidden group">
          {!imageError && certificate.imageUrl ? (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label={`Enlarge ${certificate.eventName} certificate`}
              className="w-full h-full block focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <img
                src={certificate.imageUrl}
                alt={`${certificate.eventName} — ${certificate.position} certificate for ${certificate.studentName}`}
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
              />
            </button>
          ) : (
            <div className="w-full h-full p-6 flex flex-col justify-between bg-slate-50 text-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  Govt. Polytechnic College, Nalgonda
                </span>
                <Award className="w-5 h-5 text-amber-600" aria-hidden="true" />
              </div>
              <div className="text-center py-2">
                <p className="text-xs text-slate-500">Certificate of Achievement</p>
                <p className="mt-1 font-display-athletic text-2xl font-bold text-slate-900">
                  {certificate.studentName}
                </p>
                <p className="mt-1 text-sm font-semibold text-blue-700">{certificate.position}</p>
                <p className="mt-1 text-xs text-slate-600">
                  {certificate.eventName} · {certificate.sportName}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-200 pt-2">
                <span className="font-mono">{certificate.rollNumber}</span>
                <span>{certificate.awardedDate}</span>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between">
          <div>
            <h4 className="text-base font-semibold text-slate-900">{certificate.eventName}</h4>
            <p className="mt-1 text-xs text-slate-600">
              {certificate.position} · {certificate.sportName} · {certificate.awardedDate}
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              {certificate.studentName} ({certificate.rollNumber})
            </span>
            {!imageError && certificate.imageUrl && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                >
                  <Maximize2 className="w-3 h-3" aria-hidden="true" />
                  Enlarge
                </button>
                <a
                  href={certificate.imageUrl}
                  download={safeFileName}
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-900 hover:underline"
                >
                  <Download className="w-3 h-3" aria-hidden="true" />
                  Download
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {lightboxOpen && !imageError && certificate.imageUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${certificate.eventName} certificate preview`}
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="bg-white rounded-xl max-w-3xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {certificate.eventName} — {certificate.position}
                </h3>
                <p className="text-xs text-slate-500">
                  {certificate.studentName} ({certificate.rollNumber}) · {certificate.awardedDate}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={certificate.imageUrl}
                  download={safeFileName}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Close certificate preview"
                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="bg-slate-900 flex items-center justify-center max-h-[75vh] overflow-auto p-4">
              <img
                src={certificate.imageUrl}
                alt={`${certificate.eventName} — ${certificate.position} certificate for ${certificate.studentName}`}
                className="max-w-full max-h-[68vh] object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
