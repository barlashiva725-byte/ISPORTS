import React from 'react';
import {ArrowLeft} from 'lucide-react';
import {GoogleWorkspaceHub} from '../components/GoogleWorkspaceHub';
import type {MeetDataState} from '../lib/useMeetData';

interface WorkspacePortalProps {
  meetData: MeetDataState;
  navigate: (path: string) => void;
}

export const WorkspacePortal: React.FC<WorkspacePortalProps> = ({meetData, navigate}) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Home
          </button>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
            Google Calendar &amp; Drive
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Sync iSPORTS schedules to Google Calendar and manage meet files, certificates, and reports in Google Drive.
          </p>
        </div>
      </div>

      <GoogleWorkspaceHub meetData={meetData} mode="public" />
    </div>
  );
};
