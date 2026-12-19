import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudUpload,
  Lock,
  Save,
  Send,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {ResilientPhoto} from '../components/ArenaGraphic';
import {BracketView} from '../components/BracketView';
import {PortalAuthCard} from '../components/PortalAuthCard';
import {SpecializedScoringEditor} from '../components/SpecializedScoringEditor';
import {useAuth} from '../context/AuthContext';
import {db, OperationType, reportFirestoreActionError} from '../lib/firebase';
import {
  cacheEventScoringSnapshot,
  getCachedMatchesForEvent,
  getCachedScoresForEvent,
  getOfflineDraftForMatch,
  getOfflineDrafts,
  hasDraftConflict,
  removeOfflineDraft,
  saveOfflineDraft,
  type OfflineScoreDraft,
} from '../lib/offlineQueue';
import {
  computeHeadToHeadWinner,
  isHeatEngine,
  isScoreEffectivelyLocked,
  SCORING_ENGINE_LABELS,
  sortHeatEntries,
} from '../lib/scoringEngine';
import {formatCountdown, getTrustedNowMs, useTrustedClock} from '../lib/serverTime';
import {
  COMPETITION_LEVEL_GUIDE,
  computeSpecializedMatchOutcome,
  getSportProfile,
} from '../lib/sportProfiles';
import {APP_IMAGES} from '../lib/sportTheme';
import {formatDateTime, type MeetDataState} from '../lib/useMeetData';
import {useOnlineStatus} from '../lib/usePWAInstall';
import {VALIDATION_LIMITS} from '../lib/validation';
import type {
  AlertType,
  BracketNode,
  HeatEntry,
  Match,
  Registration,
  ScoreAudit,
  ScoreDetailsMap,
  ScoreRecord,
  SportEvent,
} from '../types/isports';

interface InChargePortalProps {
  meetData: MeetDataState;
  selectedEventIdFromRoute?: string;
  navigate: (path: string) => void;
}

export const InChargePortal: React.FC<InChargePortalProps> = ({
  meetData,
  selectedEventIdFromRoute,
  navigate,
}) => {
  const {
    authReady,
    user,
    inChargeAccount,
    inChargeActive,
    inChargeExpired,
  } = useAuth();

  const isOnline = useOnlineStatus();
  const trustedNow = useTrustedClock(1000);

  const [activeEventId, setActiveEventId] = useState<string>(selectedEventIdFromRoute || '');
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');
  const [approvedEntries, setApprovedEntries] = useState<Registration[]>([]);
  const [eventAudits, setEventAudits] = useState<ScoreAudit[]>([]);
  const [allAssignedAudits, setAllAssignedAudits] = useState<ScoreAudit[]>([]);
  const [offlineDrafts, setOfflineDrafts] = useState<OfflineScoreDraft[]>(() =>
    getOfflineDrafts(),
  );
  const autoAttemptedDraftsRef = useRef<Set<string>>(new Set());

  // Scoring editor state
  const [scoreA, setScoreA] = useState<number>(0);
  const [scoreB, setScoreB] = useState<number>(0);
  const [metricLabel, setMetricLabel] = useState<string>('');
  const [details, setDetails] = useState<ScoreDetailsMap>({});
  const [heatEntries, setHeatEntries] = useState<HeatEntry[]>([]);
  const [correctionReason, setCorrectionReason] = useState<string>('');
  const [walkoverWinner, setWalkoverWinner] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(null);

  useEffect(() => {
    if (selectedEventIdFromRoute) {
      setActiveEventId(selectedEventIdFromRoute);
    }
  }, [selectedEventIdFromRoute]);

  // Cache live matches & scores locally whenever online data refreshes
  useEffect(() => {
    if (isOnline && (meetData.matches.length > 0 || meetData.scores.length > 0)) {
      cacheEventScoringSnapshot(meetData.matches, meetData.scores);
    }
  }, [isOnline, meetData.matches, meetData.scores]);

  const assignedEvents: SportEvent[] = useMemo(() => {
    if (!inChargeAccount) return [];
    const allowed = new Set(inChargeAccount.assignedEventIds);
    return meetData.events.filter((e) => allowed.has(e.id));
  }, [inChargeAccount, meetData.events]);

  const activeEvent = useMemo(() => {
    if (!assignedEvents.length) return null;
    return assignedEvents.find((e) => e.id === activeEventId) ?? assignedEvents[0];
  }, [assignedEvents, activeEventId]);

  const eventMatches: Match[] = useMemo(() => {
    if (!activeEvent || !inChargeAccount) return [];
    const allowedMatches = inChargeAccount.assignedMatchIds ?? [];
    const matchAllowed = (id: string) =>
      allowedMatches.length === 0 || allowedMatches.includes(id);

    const live = meetData.matches.filter(
      (m) => m.eventId === activeEvent.id && matchAllowed(m.id),
    );
    if (live.length > 0 || isOnline) return live;

    return getCachedMatchesForEvent(activeEvent.id)
      .filter((m) => matchAllowed(m.id))
      .map((cm) => ({
        ...cm,
        scheduledAt: activeEvent.eventDate,
        createdBy: '',
        createdAt: activeEvent.createdAt,
        updatedAt: activeEvent.updatedAt,
      }));
  }, [activeEvent, inChargeAccount, meetData.matches, isOnline]);

  const activeMatch: Match | null = useMemo(() => {
    if (!eventMatches.length) return null;
    return eventMatches.find((m) => m.id === selectedMatchId) ?? eventMatches[0];
  }, [eventMatches, selectedMatchId]);

  const existingScore: ScoreRecord | null = useMemo(() => {
    if (!activeMatch) return null;
    const live = meetData.scores.find((s) => s.matchId === activeMatch.id);
    if (live) return live;
    if (!isOnline && activeEvent) {
      const cached = getCachedScoresForEvent(activeEvent.id).find(
        (s) => s.matchId === activeMatch.id,
      );
      if (cached) {
        return {
          ...cached,
          submittedAt: null,
          lockedAt: null,
          lastUpdatedByUid: user?.uid || '',
          lastUpdatedByName: inChargeAccount?.name || 'Cached',
          createdAt: activeEvent.createdAt,
          updatedAt: activeEvent.updatedAt,
        };
      }
    }
    return null;
  }, [activeMatch, meetData.scores, isOnline, activeEvent, user, inChargeAccount]);

  const activeDraft = useMemo(
    () => (activeMatch ? getOfflineDraftForMatch(activeMatch.id) : null),
    [activeMatch, offlineDrafts],
  );

  const activeDraftConflict = useMemo(
    () => Boolean(activeDraft && hasDraftConflict(activeDraft, existingScore)),
    [activeDraft, existingScore],
  );

  const eventBracket = useMemo(() => {
    if (!activeEvent) return null;
    return meetData.brackets.find((b) => b.eventId === activeEvent.id) ?? null;
  }, [activeEvent, meetData.brackets]);

  // Populate editor when activeMatch or existingScore changes
  useEffect(() => {
    if (!activeMatch) return;
    if (existingScore) {
      setScoreA(existingScore.scoreA);
      setScoreB(existingScore.scoreB);
      setMetricLabel(existingScore.metricLabel);
      setDetails(existingScore.details ?? {});
      setHeatEntries(existingScore.heatEntries ?? []);
    } else {
      setScoreA(0);
      setScoreB(0);
      setMetricLabel('');
      setDetails({});
      if (isHeatEngine(activeMatch.scoringEngine)) {
        const participants =
          activeMatch.heatParticipants.length > 0
            ? activeMatch.heatParticipants
            : [activeMatch.participantAName];
        setHeatEntries(
          participants.map((name, idx) => ({
            participantName: name,
            numericValue: 0,
            displayValue: '',
            tieBreakerValue: 0,
            statusFlag: 'OK',
            rank: idx + 1,
          })),
        );
      } else {
        setHeatEntries([]);
      }
    }
    setWalkoverWinner(activeMatch.winnerName || activeMatch.participantAName);
    setCorrectionReason('');
  }, [activeMatch, existingScore]);

  const loadAssignedEventExtras = useCallback(async () => {
    if (!authReady || !user || !inChargeActive || !activeEvent || !inChargeAccount || !isOnline) {
      return;
    }

    try {
      const assignedIds = Array.from(
        new Set([activeEvent.id, ...inChargeAccount.assignedEventIds]),
      ).slice(0, 20);

      const [regSnap, ...auditSnaps] = await Promise.all([
        getDocs(
          query(
            collection(db, 'registrations'),
            where('eventId', '==', activeEvent.id),
            where('status', '==', 'Approved'),
            limit(50),
          ),
        ).catch((err) => {
          reportFirestoreActionError(err, OperationType.LIST, 'registrations');
          return null;
        }),
        ...assignedIds.map((evtId) =>
          getDocs(
            query(
              collection(db, 'score_audit'),
              where('eventId', '==', evtId),
              limit(50),
            ),
          ).catch((err) => {
            reportFirestoreActionError(err, OperationType.LIST, 'score_audit');
            return null;
          }),
        ),
      ]);

      if (regSnap) {
        setApprovedEntries(
          regSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Registration, 'id'>)})),
        );
      }

      const combinedAudits = auditSnaps
        .filter((snap): snap is NonNullable<typeof snap> => snap !== null)
        .flatMap((snap) =>
          snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<ScoreAudit, 'id'>)})),
        )
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));

      setAllAssignedAudits(combinedAudits);
      setEventAudits(combinedAudits.filter((a) => a.eventId === activeEvent.id));
    } catch (err) {
      reportFirestoreActionError(err, OperationType.LIST, 'incharge_extras');
    }
  }, [authReady, user, inChargeActive, activeEvent, inChargeAccount, isOnline]);

  useEffect(() => {
    void loadAssignedEventExtras();
  }, [loadAssignedEventExtras]);

  const cleanDetailsMap = (raw: ScoreDetailsMap): ScoreDetailsMap => {
    const out: ScoreDetailsMap = {};
    for (const [k, v] of Object.entries(raw)) {
      if (k === 'lastAuditId' || k === 'lastCorrectionId') continue;
      if (Object.keys(out).length >= 22) break;
      if (v !== undefined && v !== null) {
        out[k] = typeof v === 'string' ? v.slice(0, 64) : v;
      }
    }
    return out;
  };

  const commitScorePayload = async (params: {
    match: Match;
    event: SportEvent;
    existing: ScoreRecord | null;
    nextScoreA: number;
    nextScoreB: number;
    nextMetricLabel: string;
    nextDetails: ScoreDetailsMap;
    nextHeatEntries: HeatEntry[];
    targetStatus: 'Draft' | 'Submitted' | 'Corrected';
    reasonText: string;
  }) => {
    if (!user || !inChargeAccount) return;

    const {
      match,
      event,
      existing,
      nextScoreA,
      nextScoreB,
      nextMetricLabel,
      nextDetails,
      nextHeatEntries,
      targetStatus,
      reasonText,
    } = params;

    const sportProfile = getSportProfile(
      match.sportKey || event.sportKey,
      event.scoringEngine,
    );
    const isHeat = isHeatEngine(event.scoringEngine);
    const rankedHeat = isHeat
      ? sortHeatEntries(nextHeatEntries, event.scoringEngine, sportProfile.sportKey)
      : [];

    const outcome = isHeat
      ? {
          scoreA: 0,
          scoreB: 0,
          winnerName: rankedHeat[0]?.participantName || '',
          summaryLabel: nextMetricLabel,
        }
      : computeSpecializedMatchOutcome(
          sportProfile.sportKey,
          event.scoringEngine,
          match.participantAName,
          match.participantBName,
          nextScoreA,
          nextScoreB,
          nextDetails,
        );

    const computedWinner = isHeat
      ? outcome.winnerName
      : outcome.winnerName ||
        computeHeadToHeadWinner(
          match.participantAName,
          match.participantBName,
          outcome.scoreA,
          outcome.scoreB,
        );

    const finalMetric = (nextMetricLabel.trim() || outcome.summaryLabel || '').slice(
      0,
      VALIDATION_LIMITS.METRIC_LABEL_MAX,
    );

    const summaryStr = isHeat
      ? rankedHeat
          .slice(0, 3)
          .map((h) => `#${h.rank} ${h.participantName}: ${h.displayValue}`)
          .join(' | ') || 'Heat recorded'
      : `${match.participantAName} ${outcome.scoreA} - ${outcome.scoreB} ${match.participantBName}${finalMetric ? ` (${finalMetric})` : ''}`;

    const prevSummary = existing
      ? isHeat
        ? existing.heatEntries
            .slice(0, 3)
            .map((h) => `#${h.rank} ${h.participantName}: ${h.displayValue}`)
            .join(' | ') || 'Previous heat'
        : `${match.participantAName} ${existing.scoreA} - ${existing.scoreB} ${match.participantBName}`
      : 'Initial entry';

    const scoreId = match.id;
    const actorName = (
      inChargeAccount.name ||
      user.displayName ||
      user.email ||
      'In-Charge'
    ).slice(0, VALIDATION_LIMITS.NAME_MAX);
    const batch = writeBatch(db);
    const scoreRef = doc(db, 'scores', scoreId);
    const auditId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const corrId =
      targetStatus === 'Corrected'
        ? `cor_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
        : '';
    const detailsWithAudit: ScoreDetailsMap = {
      ...cleanDetailsMap(nextDetails),
      lastAuditId: auditId,
      ...(corrId ? {lastCorrectionId: corrId} : {}),
    };
    const nextCorrectionCount =
      targetStatus === 'Corrected' ? (existing?.correctionCount ?? 0) + 1 : 0;

    if (existing) {
      const updateFields: Record<string, unknown> = {
        scoreA: outcome.scoreA,
        scoreB: outcome.scoreB,
        metricLabel: finalMetric,
        details: detailsWithAudit,
        heatEntries: rankedHeat.slice(0, 12),
        winnerName: computedWinner.slice(0, VALIDATION_LIMITS.NAME_MAX),
        status: targetStatus,
        correctionCount: nextCorrectionCount,
        lockedAt: null,
        lastUpdatedByUid: user.uid,
        lastUpdatedByName: actorName,
        updatedAt: serverTimestamp(),
      };
      if (targetStatus === 'Submitted' && existing.status === 'Draft') {
        updateFields.submittedAt = serverTimestamp();
      } else if (targetStatus === 'Draft') {
        updateFields.submittedAt = null;
      } else {
        updateFields.submittedAt = existing.submittedAt;
      }
      batch.update(scoreRef, updateFields);
    } else {
      batch.set(scoreRef, {
        matchId: match.id,
        eventId: event.id,
        sportKey: sportProfile.sportKey,
        scoringEngine: event.scoringEngine,
        scoreA: outcome.scoreA,
        scoreB: outcome.scoreB,
        metricLabel: finalMetric,
        details: detailsWithAudit,
        heatEntries: rankedHeat.slice(0, 12),
        winnerName: computedWinner.slice(0, VALIDATION_LIMITS.NAME_MAX),
        status: targetStatus,
        correctionCount: 0,
        submittedAt: targetStatus === 'Submitted' ? serverTimestamp() : null,
        lockedAt: null,
        lastUpdatedByUid: user.uid,
        lastUpdatedByName: actorName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (targetStatus === 'Submitted' || targetStatus === 'Corrected') {
      batch.update(doc(db, 'matches', match.id), {
        status: 'Completed',
        winnerName: computedWinner.slice(0, VALIDATION_LIMITS.NAME_MAX),
        updatedAt: serverTimestamp(),
      });
    }

    const auditAction =
      targetStatus === 'Draft'
        ? 'DRAFT_SAVED'
        : targetStatus === 'Submitted'
          ? 'SUBMITTED'
          : 'CORRECTED';

    batch.set(doc(db, 'score_audit', auditId), {
      scoreId,
      matchId: match.id,
      eventId: event.id,
      action: auditAction,
      previousSummary: prevSummary.slice(0, VALIDATION_LIMITS.AUDIT_SUMMARY_MAX),
      newSummary: summaryStr.slice(0, VALIDATION_LIMITS.AUDIT_SUMMARY_MAX),
      reason:
        targetStatus === 'Corrected'
          ? reasonText.trim().slice(0, VALIDATION_LIMITS.REASON_MAX)
          : '',
      actorUid: user.uid,
      actorName,
      actorRole: 'InCharge',
      createdAt: serverTimestamp(),
    });

    if (targetStatus === 'Corrected') {
      batch.set(doc(db, 'score_corrections', corrId), {
        scoreId,
        matchId: match.id,
        eventId: event.id,
        previousSummary: prevSummary.slice(0, VALIDATION_LIMITS.AUDIT_SUMMARY_MAX),
        newSummary: summaryStr.slice(0, VALIDATION_LIMITS.AUDIT_SUMMARY_MAX),
        reason: reasonText.trim().slice(0, VALIDATION_LIMITS.REASON_MAX),
        actorUid: user.uid,
        actorName,
        actorRole: 'InCharge',
        createdAt: serverTimestamp(),
      });

      const addAlert = (
        alertType: AlertType,
        severity: 'Medium' | 'High' | 'Critical',
        message: string,
      ) => {
        const alertId = `alt_${alertType.toLowerCase().slice(0, 6)}_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 6)}`;
        batch.set(doc(db, 'audit_alerts', alertId), {
          eventId: event.id,
          matchId: match.id,
          scoreId,
          alertType,
          severity,
          message: message.slice(0, 320),
          triggeredByUid: user.uid,
          triggeredByName: actorName,
          status: 'Open',
          resolvedBy: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      };

      // Trigger 1: Post-submission correction
      addAlert(
        'POST_SUBMIT_CORRECTION',
        'High',
        `Post-submit correction by ${actorName}: ${prevSummary} -> ${summaryStr}. Reason: ${reasonText.trim()}`,
      );

      // Trigger 2: 3+ corrections on same match
      if (nextCorrectionCount >= 3) {
        addAlert(
          'THREE_PLUS_CORRECTIONS_MATCH',
          'Critical',
          `Match ${match.participantAName} reached ${nextCorrectionCount} post-submission corrections.`,
        );
      }

      // Trigger 3: Rapid corrections within 10 minutes
      const tenMinsAgo = getTrustedNowMs() - 10 * 60 * 1000;
      const recentMatchCorrections = eventAudits.filter(
        (a) =>
          a.matchId === match.id &&
          a.action === 'CORRECTED' &&
          (a.createdAt?.toMillis?.() ?? 0) >= tenMinsAgo,
      ).length;
      if (recentMatchCorrections >= 1) {
        addAlert(
          'RAPID_CORRECTIONS_10M',
          'Critical',
          `Rapid corrections (${recentMatchCorrections + 1} within 10 mins) on ${match.participantAName} by ${actorName}.`,
        );
      }

      // Trigger 4: 5+ corrections by same In-Charge official across all assigned events
      const auditSource = allAssignedAudits.length > 0 ? allAssignedAudits : eventAudits;
      const inChargeCorrections = auditSource.filter(
        (a) => a.actorUid === user.uid && a.action === 'CORRECTED',
      ).length;
      if (inChargeCorrections + 1 >= 5) {
        addAlert(
          'FIVE_PLUS_CORRECTIONS_INCHARGE',
          'Critical',
          `Official ${actorName} has reached ${inChargeCorrections + 1} corrections across assigned events.`,
        );
      }
    }

    await batch.commit();
  };

  const handleSaveOrSubmitScore = async (targetStatus: 'Draft' | 'Submitted' | 'Corrected') => {
    if (!user || !activeEvent || !activeMatch || !inChargeActive) return;

    if (existingScore?.status === 'Locked') {
      setFeedback({type: 'err', text: 'This score is locked by Admin and cannot be modified.'});
      return;
    }

    if (targetStatus === 'Corrected') {
      const submittedMs = existingScore?.submittedAt?.toMillis?.();
      if (!submittedMs || getTrustedNowMs() > submittedMs + 45 * 60 * 1000) {
        setFeedback({
          type: 'err',
          text: 'The 45-minute post-submission correction window has expired. Contact Meet Admin.',
        });
        return;
      }
      if (correctionReason.trim().length < 5) {
        setFeedback({
          type: 'err',
          text: 'Please provide a clear correction reason (at least 5 characters) for the audit log.',
        });
        return;
      }
    }

    const sportKey =
      activeMatch.sportKey || activeEvent.sportKey || getSportProfile(undefined, activeEvent.scoringEngine).sportKey;

    // Offline queueing path
    if (!isOnline) {
      const next = saveOfflineDraft({
        matchId: activeMatch.id,
        eventId: activeEvent.id,
        sportKey,
        scoringEngine: activeEvent.scoringEngine,
        scoreA,
        scoreB,
        metricLabel,
        details: cleanDetailsMap(details),
        heatEntries,
        winnerName: activeMatch.winnerName || '',
        targetStatus,
        correctionReason,
        baseUpdatedAtMs: existingScore?.updatedAt?.toMillis?.() ?? 0,
        savedAtMs: Date.now(),
      });
      setOfflineDrafts(next);
      setFeedback({
        type: 'ok',
        text: 'Offline Mode: Score saved to local sync queue. It will sync without overwriting newer server edits once online.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      await commitScorePayload({
        match: activeMatch,
        event: activeEvent,
        existing: existingScore,
        nextScoreA: scoreA,
        nextScoreB: scoreB,
        nextMetricLabel: metricLabel,
        nextDetails: details,
        nextHeatEntries: heatEntries,
        targetStatus,
        reasonText: correctionReason,
      });
      setOfflineDrafts(removeOfflineDraft(activeMatch.id));
      await Promise.all([meetData.refresh(), loadAssignedEventExtras()]);
      setFeedback({
        type: 'ok',
        text:
          targetStatus === 'Draft'
            ? 'Draft score saved privately (not visible in public standings yet).'
            : targetStatus === 'Submitted'
              ? 'Official score submitted to live standings and audit trail.'
              : 'Correction logged in score_corrections, score_audit, and flagged for Admin review.',
      });
      setCorrectionReason('');
    } catch (error) {
      const msg = reportFirestoreActionError(
        error,
        OperationType.WRITE,
        `scores/${activeMatch.id}`,
        'Could not save score. Verify match window and permissions.',
      );
      setFeedback({type: 'err', text: msg});
    } finally {
      setSaving(false);
    }
  };

  const handleSyncOfflineDrafts = useCallback(
    async (isAuto: boolean = false) => {
      if (!isOnline || !inChargeActive || offlineDrafts.length === 0 || saving) return;

      const candidates = offlineDrafts.filter((draft) => {
        const key = `${draft.matchId}:${draft.savedAtMs}`;
        return !isAuto || !autoAttemptedDraftsRef.current.has(key);
      });
      if (candidates.length === 0) return;

      setSaving(true);
      if (!isAuto) {
        setFeedback(null);
      }

      let syncedCount = 0;
      let skippedConflicts = 0;
      const syncErrors: string[] = [];

      try {
        for (const draft of candidates) {
          const key = `${draft.matchId}:${draft.savedAtMs}`;
          autoAttemptedDraftsRef.current.add(key);

          const match = meetData.matches.find((m) => m.id === draft.matchId);
          const event = meetData.events.find((e) => e.id === draft.eventId);
          const serverScore = meetData.scores.find((s) => s.matchId === draft.matchId) ?? null;
          if (!match || !event) {
            syncErrors.push(`Fixture ${draft.matchId} is not available in current schedule.`);
            continue;
          }

          if (
            hasDraftConflict(draft, serverScore) ||
            isScoreEffectivelyLocked(serverScore, getTrustedNowMs())
          ) {
            skippedConflicts++;
            continue;
          }

          try {
            await commitScorePayload({
              match,
              event,
              existing: serverScore,
              nextScoreA: draft.scoreA,
              nextScoreB: draft.scoreB,
              nextMetricLabel: draft.metricLabel,
              nextDetails: draft.details,
              nextHeatEntries: draft.heatEntries,
              targetStatus: draft.targetStatus,
              reasonText: draft.correctionReason || 'Offline queued sync',
            });
            setOfflineDrafts(removeOfflineDraft(draft.matchId));
            syncedCount++;
          } catch (draftErr) {
            syncErrors.push(
              draftErr instanceof Error
                ? `${match.participantAName}: ${draftErr.message}`
                : `${match.participantAName}: Failed to sync`,
            );
          }
        }

        if (syncedCount > 0) {
          await Promise.all([meetData.refresh(), loadAssignedEventExtras()]);
        }

        if (syncErrors.length > 0 || skippedConflicts > 0) {
          setFeedback({
            type: 'err',
            text: `Offline sync summary: ${syncedCount} synced, ${skippedConflicts} conflict/locked skipped${
              syncErrors.length > 0 ? `, ${syncErrors.length} error(s): ${syncErrors[0]}` : '.'
            }`,
          });
        } else if (syncedCount > 0) {
          setFeedback({
            type: 'ok',
            text: isAuto
              ? `Connection restored: Automatically synced ${syncedCount} offline score draft(s) to Firestore.`
              : `Successfully synced ${syncedCount} offline score draft(s) to Firestore.`,
          });
        }
      } finally {
        setSaving(false);
      }
    },
    [
      isOnline,
      inChargeActive,
      offlineDrafts,
      saving,
      meetData,
      loadAssignedEventExtras,
    ],
  );

  // Automatic synchronization when connection is restored
  useEffect(() => {
    if (isOnline && inChargeActive && !meetData.loading && offlineDrafts.length > 0) {
      void handleSyncOfflineDrafts(true);
    }
  }, [isOnline, inChargeActive, meetData.loading, offlineDrafts.length, handleSyncOfflineDrafts]);

  const handleMatchSpecialStatus = async (status: 'Walkover' | 'Withdrawn') => {
    if (!activeMatch || !inChargeActive || !isOnline) return;
    const winner =
      status === 'Walkover' ? walkoverWinner.trim() || activeMatch.participantAName : '';
    try {
      await updateDoc(doc(db, 'matches', activeMatch.id), {
        status,
        winnerName: winner.slice(0, VALIDATION_LIMITS.NAME_MAX),
        updatedAt: serverTimestamp(),
      });
      await meetData.refresh();
      setFeedback({
        type: 'ok',
        text:
          status === 'Walkover'
            ? `Fixture marked Walkover (${winner} advances).`
            : 'Fixture marked Withdrawn.',
      });
    } catch (error) {
      const msg = reportFirestoreActionError(
        error,
        OperationType.UPDATE,
        `matches/${activeMatch.id}`,
        'Could not update match status.',
      );
      setFeedback({type: 'err', text: msg});
    }
  };

  const handleAdvanceBracket = async (slotId: string, winnerName: string) => {
    if (!eventBracket || !inChargeActive || !isOnline) return;
    const nodes: BracketNode[] = eventBracket.nodes.map((n) => ({...n}));
    const idx = nodes.findIndex((n) => n.slotId === slotId);
    if (idx === -1) return;

    const target = nodes[idx];
    target.winnerName = winnerName;
    target.scoreLabel = 'Verified';

    let nextChampion = eventBracket.championName;
    if (target.roundIndex + 1 < eventBracket.totalRounds) {
      const nextMatchIdx = Math.floor(target.matchIndex / 2);
      const nextNode = nodes.find(
        (n) => n.roundIndex === target.roundIndex + 1 && n.matchIndex === nextMatchIdx,
      );
      if (nextNode) {
        if (target.matchIndex % 2 === 0) nextNode.participantA = winnerName;
        else nextNode.participantB = winnerName;
      }
    } else {
      nextChampion = winnerName;
    }

    try {
      await updateDoc(doc(db, 'brackets', eventBracket.id), {
        nodes,
        championName: nextChampion,
        updatedAt: serverTimestamp(),
      });
      await meetData.refresh();
      setFeedback({type: 'ok', text: `Bracket updated: ${winnerName} advances.`});
    } catch (error) {
      const msg = reportFirestoreActionError(
        error,
        OperationType.UPDATE,
        `brackets/${eventBracket.id}`,
        'Failed to advance bracket winner.',
      );
      setFeedback({type: 'err', text: msg});
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-slate-600">
        Verifying Scoring In-Charge credentials...
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden bg-slate-950 text-white border border-slate-800 flex flex-col justify-between min-h-[340px]">
            <ResilientPhoto
              src={APP_IMAGES.liveScoring}
              alt="Trackside scoring officials reviewing digital match scoreboard"
              className="absolute inset-0 w-full h-full object-cover opacity-50"
              fallbackTitle="Scoring In-Charge Desk"
            />
            <div className="relative z-10 bg-gradient-to-t from-slate-950 via-slate-950/75 to-orange-950/40 p-6 sm:p-8 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-orange-300">Scoring In-Charge Portal</p>
                <h1 className="mt-2 font-display-athletic text-4xl font-bold text-white tracking-tight leading-tight">
                  Official Match &amp; Track Heat Scoring
                </h1>
              </div>

              <div className="space-y-2 text-xs text-slate-200 pt-6 border-t border-white/15">
                <p className="font-semibold text-white">Scoring Official Controls:</p>
                <ul className="space-y-1.5 list-disc list-inside">
                  <li>Scoped exclusively to your Admin-assigned events &amp; matches</li>
                  <li>Offline-first local score queue with conflict detection</li>
                  <li>45-minute trusted server-clock post-submission correction lock</li>
                  <li>Automatic audit trail &amp; suspicious activity alerts</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <PortalAuthCard
              initialRole="incharge"
              initialMode="login"
              allowRoleSwitch={true}
              navigate={navigate}
            />
          </div>
        </div>
      </div>
    );
  }

  if (!inChargeAccount) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
          <ShieldAlert className="w-7 h-7 text-amber-600" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-slate-900">No Scoring In-Charge Assignment Found</h1>
          <p className="text-sm text-slate-600">
            The account <span className="font-mono font-semibold">{user.email}</span> is not assigned as a Scoring In-Charge for any active event. Ask the Meet Admin to create an expiring In-Charge account for your email.
          </p>
          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={() => navigate('/admin/dashboard')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Go to Admin Console
            </button>
            <button
              type="button"
              onClick={() => navigate('/events')}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
            >
              Public Events
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (inChargeExpired || !inChargeActive) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white border border-red-200 rounded-xl p-8 space-y-4">
          <Clock className="w-7 h-7 text-red-600" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-slate-900">In-Charge Account Expired or Revoked</h1>
          <p className="text-sm text-slate-600">
            Access for <span className="font-semibold">{inChargeAccount.name}</span> ({inChargeAccount.assignedEmail}) expired on{' '}
            <span className="font-mono font-semibold">
              {formatDateTime(inChargeAccount.expiresAt.toMillis())}
            </span>{' '}
            or was deactivated by the Admin.
          </p>
          <button
            type="button"
            onClick={() => navigate('/results')}
            className="px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200"
          >
            View Public Results
          </button>
        </div>
      </div>
    );
  }

  const accountRemainingMs = Math.max(0, inChargeAccount.expiresAt.toMillis() - trustedNow);
  const isLocked = existingScore?.status === 'Locked';
  const isSubmittedOrCorrected =
    existingScore?.status === 'Submitted' || existingScore?.status === 'Corrected';

  const submittedAtMs = existingScore?.submittedAt?.toMillis?.() ?? null;
  const correctionDeadlineMs = submittedAtMs ? submittedAtMs + 45 * 60 * 1000 : null;
  const correctionRemainingMs = correctionDeadlineMs
    ? Math.max(0, correctionDeadlineMs - trustedNow)
    : 0;
  const isCorrectionWindowExpired = Boolean(
    isSubmittedOrCorrected && correctionDeadlineMs !== null && correctionRemainingMs <= 0,
  );
  const editorDisabled = isLocked || isCorrectionWindowExpired;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Terracotta & Stadium Slate Official Header */}
      <section className="relative rounded-2xl overflow-hidden bg-slate-950 text-white border border-slate-800">
        <ResilientPhoto
          src={APP_IMAGES.liveScoring}
          alt="Scoring official at trackside"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
          fallbackTitle="Scoring In-Charge Desk"
        />
        <div className="relative z-10 bg-gradient-to-r from-slate-950/95 via-slate-950/85 to-orange-950/80 p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-orange-300">Scoring In-Charge Desk</p>
            <h1 className="mt-1 text-3xl sm:text-4xl font-bold text-white tracking-tight">
              {inChargeAccount.name}
            </h1>
            <p className="mt-1 text-sm text-slate-200">
              Assigned Events: {assignedEvents.length} · Verified Email: {inChargeAccount.assignedEmail}
            </p>
          </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isOnline && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-amber-800">
              <WifiOff className="w-4 h-4 shrink-0" />
              Offline Scoring Queue Active
            </div>
          )}

          {isOnline && offlineDrafts.length > 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSyncOfflineDrafts(false)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
            >
              <CloudUpload className="w-4 h-4" />
              Sync {offlineDrafts.length} Offline Draft(s)
            </button>
          )}

          <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 flex items-center gap-3">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
            <div className="text-xs">
              <p className="text-slate-500">Account Auto-Expiry (Server Clock)</p>
              <p className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatCountdown(accountRemainingMs)} remaining
              </p>
            </div>
          </div>
        </div>
        </div>
      </section>

      {feedback && (
        <div
          className={`rounded-lg border p-4 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Event Selector */}
      <div className="flex flex-wrap items-center gap-2">
        {assignedEvents.map((evt) => (
          <button
            key={evt.id}
            type="button"
            onClick={() => {
              setActiveEventId(evt.id);
              setSelectedMatchId('');
              navigate(`/scoring/${evt.id}`);
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              activeEvent?.id === evt.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {evt.name} ({evt.sportName})
          </button>
        ))}
      </div>

      {!activeEvent ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          Your assigned events have not been published yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Fixtures & Approved Competitors */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 space-y-0.5">
                <h2 className="text-lg font-bold text-slate-900">Assigned Fixtures</h2>
                <p className="text-xs text-slate-500">
                  {activeEvent.scoringSystemLabel ||
                    getSportProfile(activeEvent.sportKey, activeEvent.scoringEngine)
                      .scoringSystemLabel}{' '}
                  ({SCORING_ENGINE_LABELS[activeEvent.scoringEngine].shortName})
                </p>
                <p className="text-[11px] font-medium text-blue-700">
                  {activeEvent.governingBody ||
                    getSportProfile(activeEvent.sportKey, activeEvent.scoringEngine)
                      .governingBody}{' '}
                  · {COMPETITION_LEVEL_GUIDE[activeEvent.competitionLevel]?.title || activeEvent.competitionLevel}
                </p>
              </div>
              {eventMatches.length === 0 ? (
                <div className="p-6 text-xs text-slate-600">
                  No fixtures assigned for this event yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {eventMatches.map((m) => {
                    const mScore = meetData.scores.find((s) => s.matchId === m.id);
                    const hasOffline = offlineDrafts.some((d) => d.matchId === m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMatchId(m.id)}
                        className={`w-full text-left px-5 py-3.5 transition-colors ${
                          activeMatch?.id === m.id ? 'bg-blue-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>
                            Match #{m.matchNumber} · {m.roundName}
                          </span>
                          <span className="font-semibold text-slate-700">
                            {hasOffline ? 'Queued Offline' : mScore ? mScore.status : m.status}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                          {isHeatEngine(m.scoringEngine)
                            ? m.participantAName
                            : `${m.participantAName} vs ${m.participantBName}`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-slate-900">
                Approved Competitors ({approvedEntries.length})
              </h3>
              {approvedEntries.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">No approved entries loaded.</p>
              ) : (
                <ul className="mt-3 space-y-2 text-xs text-slate-700">
                  {approvedEntries.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between border-b border-slate-100 pb-1.5"
                    >
                      <span className="font-medium text-slate-900">
                        {entry.registrationType === 'Team' && entry.teamName
                          ? entry.teamName
                          : entry.studentName}
                      </span>
                      <span className="font-mono text-slate-500">{entry.department}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Right: Sport-Specific Scoring Console */}
          <div className="lg:col-span-8 space-y-6">
            {!activeMatch ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                Select a fixture on the left to record scores.
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {activeEvent.name} · Match #{activeMatch.matchNumber} ({activeMatch.roundName}) ·{' '}
                      {activeEvent.competitionLevel}
                      {activeEvent.ageDivision ? ` (${activeEvent.ageDivision})` : ''}
                    </p>
                    <h2 className="mt-1 text-2xl font-bold text-slate-900">
                      {isHeatEngine(activeEvent.scoringEngine)
                        ? activeMatch.participantAName
                        : `${activeMatch.participantAName} vs ${activeMatch.participantBName}`}
                    </h2>
                  </div>

                  <div className="text-xs font-semibold">
                    {isLocked ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                        <Lock className="w-3.5 h-3.5" />
                        Locked by Admin
                      </span>
                    ) : isCorrectionWindowExpired ? (
                      <span className="inline-flex items-center gap-1.5 text-red-700 bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg">
                        <Lock className="w-3.5 h-3.5" />
                        Auto-Locked (45-Min Window)
                      </span>
                    ) : existingScore ? (
                      <span className="inline-flex items-center gap-1.5 text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {existingScore.status}
                        {correctionDeadlineMs
                          ? ` · Edit window ${formatCountdown(correctionRemainingMs)}`
                          : ''}
                      </span>
                    ) : (
                      <span className="text-slate-500">New Score Entry</span>
                    )}
                  </div>
                </div>

                {/* Offline Draft Conflict Banner */}
                {activeDraft && (
                  <div
                    className={`rounded-lg border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                      activeDraftConflict
                        ? 'bg-red-50 border-red-200 text-red-900'
                        : 'bg-blue-50 border-blue-200 text-blue-900'
                    }`}
                  >
                    <div>
                      <p className="font-bold">
                        {activeDraftConflict
                          ? 'Sync Conflict Detected: Server score changed since offline draft was saved'
                          : 'Offline Draft Available for This Match'}
                      </p>
                      <p className="mt-0.5">
                        Saved locally at {formatDateTime(activeDraft.savedAtMs)} ({activeDraft.targetStatus}).
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setScoreA(activeDraft.scoreA);
                          setScoreB(activeDraft.scoreB);
                          setMetricLabel(activeDraft.metricLabel);
                          setDetails(activeDraft.details);
                          setHeatEntries(activeDraft.heatEntries);
                          setCorrectionReason(activeDraft.correctionReason);
                        }}
                        className="px-3 py-1.5 font-semibold bg-white border border-slate-300 rounded-lg text-slate-900 hover:bg-slate-50"
                      >
                        Load into Editor
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setOfflineDrafts(removeOfflineDraft(activeMatch.id))
                        }
                        className="px-3 py-1.5 font-semibold text-red-700 hover:underline"
                      >
                        Discard Draft
                      </button>
                    </div>
                  </div>
                )}

                {/* Specialized Sport Editor */}
                <SpecializedScoringEditor
                  sportKey={activeMatch.sportKey || activeEvent.sportKey}
                  scoringEngine={activeEvent.scoringEngine}
                  competitionLevel={activeEvent.competitionLevel}
                  participantA={activeMatch.participantAName}
                  participantB={activeMatch.participantBName}
                  scoreA={scoreA}
                  scoreB={scoreB}
                  metricLabel={metricLabel}
                  details={details}
                  heatEntries={heatEntries}
                  disabled={editorDisabled}
                  onChangeScoreA={setScoreA}
                  onChangeScoreB={setScoreB}
                  onChangeMetricLabel={setMetricLabel}
                  onChangeDetails={setDetails}
                  onChangeHeatEntries={setHeatEntries}
                />

                {/* Correction Reason & 45-Minute Window Countdown */}
                {!editorDisabled && isSubmittedOrCorrected && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-amber-900">
                      <span className="inline-flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        Post-submission correction ({existingScore?.correctionCount ?? 0} prior). Triggers Admin Audit Alert.
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatCountdown(correctionRemainingMs)} left
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={VALIDATION_LIMITS.REASON_MAX}
                      value={correctionReason}
                      onChange={(e) => setCorrectionReason(e.target.value)}
                      placeholder="Mandatory reason for score correction (min 5 chars)"
                      className="w-full px-3 py-2 text-sm bg-white border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                    />
                  </div>
                )}

                {isCorrectionWindowExpired && !isLocked && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-xs text-red-900 font-medium">
                    The 45-minute post-submission correction window has closed (enforced by server time). Ask the Meet Administrator to perform an exceptional Admin correction or unlock the match.
                  </div>
                )}

                {/* Walkover / Withdrawal Controls */}
                {!editorDisabled && !isHeatEngine(activeEvent.scoringEngine) && isOnline && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-700">Special Match Status:</span>
                      <select
                        value={walkoverWinner}
                        onChange={(e) => setWalkoverWinner(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      >
                        <option value={activeMatch.participantAName}>
                          {activeMatch.participantAName}
                        </option>
                        {activeMatch.participantBName && (
                          <option value={activeMatch.participantBName}>
                            {activeMatch.participantBName}
                          </option>
                        )}
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleMatchSpecialStatus('Walkover')}
                        className="px-3 py-1.5 font-semibold bg-white border border-slate-300 rounded-lg text-slate-800 hover:bg-slate-100 disabled:opacity-60"
                      >
                        Mark Walkover
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleMatchSpecialStatus('Withdrawn')}
                        className="px-3 py-1.5 font-semibold bg-white border border-slate-300 rounded-lg text-slate-800 hover:bg-slate-100 disabled:opacity-60"
                      >
                        Mark Withdrawn
                      </button>
                    </div>
                  </div>
                )}

                {/* Lifecycle Actions */}
                {!editorDisabled && (
                  <div className="pt-2 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200">
                    {!isSubmittedOrCorrected && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveOrSubmitScore('Draft')}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-60"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {isOnline ? 'Save Draft' : 'Queue Offline Draft'}
                      </button>
                    )}

                    {!isSubmittedOrCorrected ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveOrSubmitScore('Submitted')}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {isOnline ? 'Submit Official Score' : 'Queue Official Submit'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveOrSubmitScore('Corrected')}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-amber-700 rounded-lg hover:bg-amber-800 disabled:opacity-60"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Submit Score Correction
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Bracket progression if event has a knockout bracket */}
            {eventBracket && (
              <BracketView
                bracket={eventBracket}
                canEdit={isOnline}
                onSelectWinner={(slotId, winner) => void handleAdvanceBracket(slotId, winner)}
              />
            )}

            {/* Audit Trail for Assigned Event */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="text-lg font-bold text-slate-900">Event Score Audit Trail</h3>
              </div>
              {eventAudits.length === 0 ? (
                <div className="p-6 text-xs text-slate-500">No scoring actions logged yet.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {eventAudits.slice(0, 15).map((aud) => (
                    <div
                      key={aud.id}
                      className="px-6 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{aud.action}</span>
                        <span className="text-slate-500"> · {aud.newSummary}</span>
                        {aud.reason && (
                          <p className="text-amber-800 mt-0.5">Reason: {aud.reason}</p>
                        )}
                      </div>
                      <span className="font-mono text-slate-500 shrink-0">
                        {aud.actorName} ·{' '}
                        {aud.createdAt ? formatDateTime(aud.createdAt.toMillis()) : 'Just now'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
