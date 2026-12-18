import {useCallback, useEffect, useState} from 'react';
import {collection, getDocs, limit, orderBy, query} from 'firebase/firestore';
import {
  db,
  isOfflineOrUnavailableError,
  OperationType,
  queryFirestoreCollectionRest,
  reportFirestoreActionError,
  withFirestoreRetry,
  type RestCollectionQueryOptions,
} from './firebase';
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

    const loadCollection = async <T extends {id: string}>(
      path: string,
      loader: () => Promise<T[]>,
      restOptions?: RestCollectionQueryOptions,
    ): Promise<T[] | null> => {
      try {
        return await withFirestoreRetry(loader);
      } catch (err) {
        if (isOfflineOrUnavailableError(err)) {
          try {
            return await queryFirestoreCollectionRest<T>(path, restOptions);
          } catch (restErr) {
            const msg = reportFirestoreActionError(
              restErr,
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
        }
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
        loadCollection<Sport>(
          'sports',
          async () => {
            const snap = await getDocs(
              query(collection(db, 'sports'), orderBy('name'), limit(120)),
            );
            return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Sport, 'id'>)}));
          },
          {orderByField: 'name', orderByDirection: 'ASCENDING', limitCount: 120},
        ),
        loadCollection<SportEvent>(
          'events',
          async () => {
            const snap = await getDocs(
              query(collection(db, 'events'), orderBy('eventDate', 'asc'), limit(100)),
            );
            return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<SportEvent, 'id'>)}));
          },
          {orderByField: 'eventDate', orderByDirection: 'ASCENDING', limitCount: 100},
        ),
        loadCollection<Match>(
          'matches',
          async () => {
            const snap = await getDocs(
              query(collection(db, 'matches'), orderBy('matchNumber', 'asc'), limit(150)),
            );
            return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Match, 'id'>)}));
          },
          {orderByField: 'matchNumber', orderByDirection: 'ASCENDING', limitCount: 150},
        ),
        loadCollection<ScoreRecord>(
          'scores',
          async () => {
            const snap = await getDocs(query(collection(db, 'scores'), limit(150)));
            return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<ScoreRecord, 'id'>)}));
          },
          {limitCount: 150},
        ),
        loadCollection<TournamentBracket>(
          'brackets',
          async () => {
            const snap = await getDocs(query(collection(db, 'brackets'), limit(50)));
            return snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<TournamentBracket, 'id'>),
            }));
          },
          {limitCount: 50},
        ),
        loadCollection<Institution>(
          'institutions',
          async () => {
            const snap = await getDocs(query(collection(db, 'institutions'), limit(50)));
            return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Institution, 'id'>)}));
          },
          {limitCount: 50},
        ),
        loadCollection<AppSettings>(
          'app_settings',
          async () => {
            const snap = await getDocs(query(collection(db, 'app_settings'), limit(5)));
            return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<AppSettings, 'id'>)}));
          },
          {limitCount: 5},
        ),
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
