import {useCallback, useEffect, useState} from 'react';
import {collection, getDocs, limit, orderBy, query} from 'firebase/firestore';
import {db, OperationType, reportFirestoreActionError} from './firebase';
import type {
  AppSettings,
  Institution,
  Match,
  ScoreRecord,
  Sport,
  SportEvent,
  TournamentBracket,
} from '../types/isports';

export interface MeetDataState {
  sports: Sport[];
  events: SportEvent[];
  matches: Match[];
  scores: ScoreRecord[];
  brackets: TournamentBracket[];
  institutions: Institution[];
  appSettings: AppSettings | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useMeetData(): MeetDataState {
  const [sports, setSports] = useState<Sport[]>([]);
  const [events, setEvents] = useState<SportEvent[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [scores, setScores] = useState<ScoreRecord[]>([]);
  const [brackets, setBrackets] = useState<TournamentBracket[]>([]);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    const failedPaths: string[] = [];
    let firstFriendlyError: string | null = null;

    const loadCollection = async <T,>(
      path: string,
      loader: () => Promise<T[]>,
    ): Promise<T[] | null> => {
      try {
        return await loader();
      } catch (err) {
        const msg = reportFirestoreActionError(
          err,
          OperationType.LIST,
          path,
          `Unable to load ${path}.`,
        );
        failedPaths.push(path);
        if (!firstFriendlyError) {
          firstFriendlyError = msg;
        }
        return null;
      }
    };

    try {
      const [
        sportsData,
        eventsData,
        matchesData,
        scoresData,
        bracketsData,
        instData,
        settingsData,
      ] = await Promise.all([
        loadCollection('sports', async () => {
          const snap = await getDocs(
            query(collection(db, 'sports'), orderBy('name'), limit(120)),
          );
          return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Sport, 'id'>)}));
        }),
        loadCollection('events', async () => {
          const snap = await getDocs(
            query(collection(db, 'events'), orderBy('eventDate', 'asc'), limit(100)),
          );
          return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<SportEvent, 'id'>)}));
        }),
        loadCollection('matches', async () => {
          const snap = await getDocs(
            query(collection(db, 'matches'), orderBy('matchNumber', 'asc'), limit(150)),
          );
          return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Match, 'id'>)}));
        }),
        loadCollection('scores', async () => {
          const snap = await getDocs(query(collection(db, 'scores'), limit(150)));
          return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<ScoreRecord, 'id'>)}));
        }),
        loadCollection('brackets', async () => {
          const snap = await getDocs(query(collection(db, 'brackets'), limit(50)));
          return snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TournamentBracket, 'id'>),
          }));
        }),
        loadCollection('institutions', async () => {
          const snap = await getDocs(query(collection(db, 'institutions'), limit(50)));
          return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Institution, 'id'>)}));
        }),
        loadCollection('app_settings', async () => {
          const snap = await getDocs(query(collection(db, 'app_settings'), limit(5)));
          return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<AppSettings, 'id'>)}));
        }),
      ]);

      if (sportsData !== null) setSports(sportsData);
      if (eventsData !== null) setEvents(eventsData);
      if (matchesData !== null) setMatches(matchesData);
      if (scoresData !== null) setScores(scoresData);
      if (bracketsData !== null) setBrackets(bracketsData);
      if (instData !== null) setInstitutions(instData);
      if (settingsData !== null) setAppSettings(settingsData[0] ?? null);

      if (failedPaths.length > 0) {
        setError(
          failedPaths.length === 7
            ? (firstFriendlyError ?? 'Unable to load sports meet data.')
            : `Some meet data (${failedPaths.join(', ')}) could not be refreshed. ${firstFriendlyError ?? ''}`.trim(),
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    sports,
    events,
    matches,
    scores,
    brackets,
    institutions,
    appSettings,
    loading,
    error,
    refresh,
  };
}

export function formatShortDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
