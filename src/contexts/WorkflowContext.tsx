import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getUserFabrics } from '@/lib/fabricUploadApi';
import { getLatestDesignResult } from '@/lib/designResultsApi';

interface WorkflowContextType {
  completedSteps: Set<number>;
  markStepComplete: (step: number) => void;
  markStepIncomplete: (step: number) => void;
  /** Wipe all completed steps — call when user deletes their project */
  resetWorkflow: () => void;
}

const WorkflowContext = createContext<WorkflowContextType | undefined>(undefined);

const LS_KEY      = (uid: string) => `stichmate_workflow_steps_${uid}`;

const persist = (uid: string, steps: Set<number>) => {
  try {
    localStorage.setItem(LS_KEY(uid), JSON.stringify([...steps]));
  } catch { /* storage full — non-critical */ }
};

export const WorkflowProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());

  // ── On mount: auto-detect completion state from DB / localStorage ──────────
  useEffect(() => {
    if (!user?.id) return;
    const uid = user.id as string;

    const detect = async () => {
      // Seed from persisted data first
      let initial: Set<number> = new Set();
      try {
        const raw = localStorage.getItem(LS_KEY(uid));
        if (raw) initial = new Set(JSON.parse(raw) as number[]);
      } catch { /* ignore */ }

      // Step 1 — fabric exists in DB
      let hasFabric = false;
      try {
        const { pieces } = await getUserFabrics();
        if (pieces.length > 0) { initial.add(1); hasFabric = true; }
        else initial.delete(1);
      } catch { /* network issue — keep whatever localStorage says */ }

      // Steps 2, 3 and 5 require an active project.
      // If fabric is gone, wipe them regardless of localStorage/DB.
      if (!hasFabric) {
        initial.delete(2);
        initial.delete(3);
        initial.delete(4);
        try {
          localStorage.removeItem(`stichmate_tryon_v1_${uid}`);
        } catch {
          /* ignore */
        }
      } else {
        // Steps 2–4: fabric → design journey (preference submitted + feasibility saved in DB)
        try {
          const result = await getLatestDesignResult(null);
          if (result) {
            initial.add(2);
            initial.add(3);
            initial.add(4);
          } else {
            initial.delete(2);
            initial.delete(3);
            initial.delete(4);
          }
        } catch {
          /* keep localStorage for 2–4 if network fails */
        }
      }

      setCompletedSteps(new Set(initial));
      persist(uid, initial);
    };

    detect();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const markStepComplete = useCallback(
    (step: number) => {
      setCompletedSteps((prev) => {
        if (prev.has(step)) return prev;
        const next = new Set(prev);
        next.add(step);
        if (user?.id) persist(user.id as string, next);
        return next;
      });
    },
    [user?.id]
  );

  const markStepIncomplete = useCallback(
    (step: number) => {
      setCompletedSteps((prev) => {
        if (!prev.has(step)) return prev;
        const next = new Set(prev);
        next.delete(step);
        if (user?.id) persist(user.id as string, next);
        return next;
      });
    },
    [user?.id]
  );

  const resetWorkflow = useCallback(() => {
    const empty = new Set<number>();
    setCompletedSteps(empty);
    if (user?.id) {
      try {
        localStorage.removeItem(LS_KEY(user.id as string));
        // Also wipe the try-on cache so step 3 re-evaluates correctly
        localStorage.removeItem(`stichmate_tryon_v1_${user.id}`);
      } catch { /* non-critical */ }
    }
  }, [user?.id]);

  return (
    <WorkflowContext.Provider value={{ completedSteps, markStepComplete, markStepIncomplete, resetWorkflow }}>
      {children}
    </WorkflowContext.Provider>
  );
};

export const useWorkflow = (): WorkflowContextType => {
  const ctx = useContext(WorkflowContext);
  if (!ctx) throw new Error('useWorkflow must be used inside WorkflowProvider');
  return ctx;
};
