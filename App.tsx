import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { ProjectState, ProjectWorkspace, Story, Sprint, Epic, StoryStatus, ViewMode, Language, HistoryEntry, BurndownPoint } from './types';
import { UserStoryMap } from './components/UserStoryMap';
import { BacklogCatalogue } from './components/BacklogCatalogue';
import { SprintBoard } from './components/SprintBoard';
import { Dashboard } from './components/Dashboard';
import { Map, List, Layout, BarChart3, Rocket, Globe, User, X, Download, Upload, RotateCcw, FolderKanban, Plus } from 'lucide-react';
import { translations } from './translations';
import { parseProjectSnapshot, serializeProjectSnapshot } from './projectPersistence';
import {
  appendProject,
  createWorkspace,
  getActiveProjectRecord,
  renameActiveProject,
  switchActiveProject,
  updateActiveProject,
} from './projectWorkspace';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { createProjectDocumentStore } from './supabaseProjectStore';
import { completeAuthRedirect, getRememberedEmail, rememberEmail } from './authSession';
import { SIGN_IN_COOLDOWN_SECONDS, sendMagicLinkWithTimeout, verifyEmailOtp } from './authEmail';

const STORAGE_KEY = 'agileflow-project-state-v1';
const WORKSPACE_STORAGE_KEY = 'agileflow-project-workspace-v1';

// --- MOCK INITIAL DATA ---
const INITIAL_EPICS: Epic[] = [
  { id: 'e1', name: 'User Onboarding', order: 1 },
  { id: 'e2', name: 'Search & Discovery', order: 2 },
  { id: 'e3', name: 'Checkout Process', order: 3 },
  { id: 'e4', name: 'Account Management', order: 4 },
];

const INITIAL_STORIES: Story[] = [
  { 
    id: 's1', epicId: 'e1', title: 'Sign up with Email', 
    description: 'As a user I want to sign up via email.', 
    acceptanceCriteria: ['Valid email check', 'Password strength meter'], 
    technicalPath: 'Use Firebase Auth', priorityScore: 90, effort: 3, 
    status: 'Done', sprintId: 'sp-old-1', createdAt: Date.now(),
    completedAt: Date.now() - 50000,
    history: [{ id: 'h1', timestamp: Date.now() - 100000, user: 'System', action: 'Created', details: 'Initial Import' }]
  },
  { 
    id: 's2', epicId: 'e1', title: 'Google Login', 
    description: '', acceptanceCriteria: [], technicalPath: '', 
    priorityScore: 85, effort: 2, status: 'Backlog', sprintId: null, createdAt: Date.now(),
    completedAt: null,
    history: [{ id: 'h2', timestamp: Date.now() - 80000, user: 'System', action: 'Created', details: 'Initial Import' }]
  },
  { 
    id: 's3', epicId: 'e2', title: 'Product Search Bar', 
    description: '', acceptanceCriteria: [], technicalPath: '', 
    priorityScore: 95, effort: 5, status: 'Backlog', sprintId: null, createdAt: Date.now(),
    completedAt: null,
    history: [{ id: 'h3', timestamp: Date.now() - 60000, user: 'System', action: 'Created', details: 'Initial Import' }]
  },
  { 
    id: 's4', epicId: 'e2', title: 'Filter by Price', 
    description: '', acceptanceCriteria: [], technicalPath: '', 
    priorityScore: 60, effort: 8, status: 'Backlog', sprintId: null, createdAt: Date.now(),
    completedAt: null,
    history: [{ id: 'h4', timestamp: Date.now() - 40000, user: 'System', action: 'Created', details: 'Initial Import' }]
  },
];

const INITIAL_SPRINTS: Sprint[] = [
  {
    id: 'sp-old-1', name: 'Sprint 1: Foundation', goal: 'Setup Auth',
    status: 'Completed', startDate: '2023-01-01', endDate: '2023-01-14',
    totalPoints: 20, completedPoints: 18,
    totalValue: 450, completedValue: 400,
    totalStaff: 5, availableStaff: 5, availableDays: 5, duration: 5, currentDay: 5,
    burndownHistory: []
  },
  {
    id: 'sp-old-2', name: 'Sprint 2: Core UI', goal: 'Build Layouts',
    status: 'Completed', startDate: '2023-01-15', endDate: '2023-01-28',
    totalPoints: 22, completedPoints: 20,
    totalValue: 500, completedValue: 480,
    totalStaff: 5, availableStaff: 5, availableDays: 5, duration: 5, currentDay: 5,
    burndownHistory: []
  },
  {
    id: 'sp-old-3', name: 'Sprint 3: API Integ', goal: 'Connect Backend',
    status: 'Completed', startDate: '2023-01-29', endDate: '2023-02-10',
    totalPoints: 25, completedPoints: 24,
    totalValue: 550, completedValue: 530,
    totalStaff: 5, availableStaff: 5, availableDays: 5, duration: 5, currentDay: 5,
    burndownHistory: []
  }
];

const createInitialProject = (): ProjectState => ({
  productVision: "Build the most intuitive and intelligent Agile project management platform powered by AI.",
  epics: INITIAL_EPICS,
  stories: INITIAL_STORIES,
  sprints: INITIAL_SPRINTS,
  activeSprintId: null,
});

const createBlankProject = (name: string): ProjectState => ({
  productVision: `Define the product vision for ${name.trim() || 'this project'}.`,
  epics: [],
  stories: [],
  sprints: [],
  activeSprintId: null,
});

const loadProject = (): ProjectState => {
  if (typeof window === 'undefined') return createInitialProject();

  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (!saved) return createInitialProject();

  try {
    return parseProjectSnapshot(saved);
  } catch {
    return createInitialProject();
  }
};

const loadWorkspace = (): ProjectWorkspace => {
  if (typeof window === 'undefined') return createWorkspace(createInitialProject());

  const savedWorkspace = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
  if (savedWorkspace) {
    try {
      const parsed = JSON.parse(savedWorkspace);
      if (
        parsed &&
        typeof parsed === 'object' &&
        typeof parsed.activeProjectId === 'string' &&
        Array.isArray(parsed.projects) &&
        parsed.projects.length > 0
      ) {
        return parsed as ProjectWorkspace;
      }
    } catch {
      // Fall back to the legacy single-project state below.
    }
  }

  return createWorkspace(loadProject());
};

export default function App() {
  const [view, setView] = useState<ViewMode>('map');
  const [lang, setLang] = useState<Language>('en');
  const [currentUser, setCurrentUser] = useState("Product Owner");
  const [workspace, setWorkspace] = useState<ProjectWorkspace>(loadWorkspace);
  const [newProjectName, setNewProjectName] = useState('');

  const [viewingStoryHistoryId, setViewingStoryHistoryId] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [authUser, setAuthUser] = useState<SupabaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState(getRememberedEmail);
  const [otpCode, setOtpCode] = useState('');
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [hasRequestedCode, setHasRequestedCode] = useState(false);
  const [emailSending, setEmailSending] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);
  const [authMessage, setAuthMessage] = useState('');
  const [cloudLoading, setCloudLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const hasLoadedCloudProject = useRef(false);
  const hasSkippedInitialCloudSave = useRef(false);

  const t = translations[lang];
  const isLocalPreview = !isSupabaseConfigured;
  const activeProjectRecord = getActiveProjectRecord(workspace);
  const project = activeProjectRecord.project;
  const setProject = (updater: React.SetStateAction<ProjectState>) => {
    setWorkspace(prev => updateActiveProject(
      prev,
      currentProject => typeof updater === 'function'
        ? (updater as (project: ProjectState) => ProjectState)(currentProject)
        : updater,
    ));
  };
  const projectStore = useMemo(
    () => (supabase ? createProjectDocumentStore(supabase) : null),
    [],
  );

  useEffect(() => {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
    window.localStorage.setItem(STORAGE_KEY, serializeProjectSnapshot(project));
  }, [workspace, project]);

  useEffect(() => {
    if (resendCountdown <= 0) return;

    const timeoutId = window.setTimeout(() => {
      setResendCountdown(prev => Math.max(prev - 1, 0));
    }, 1000);

    return () => window.clearTimeout(timeoutId);
  }, [resendCountdown]);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    completeAuthRedirect(supabase, window.location.href)
      .then(({ data }) => {
        setAuthUser(data.session?.user ?? null);
      })
      .catch(() => {
        setAuthMessage(t.signInFailed);
      })
      .finally(() => setAuthLoading(false));

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user ?? null);
      hasLoadedCloudProject.current = false;
      hasSkippedInitialCloudSave.current = false;
    });

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!authUser || !projectStore || hasLoadedCloudProject.current) return;

    const loadSharedProject = async () => {
      setCloudLoading(true);
      try {
        const sharedProject = await projectStore.load();
        if (sharedProject) {
          setProject(sharedProject);
        } else {
          await projectStore.save(project, authUser.id);
        }
        hasLoadedCloudProject.current = true;
      } catch {
        setSyncStatus('error');
      } finally {
        setCloudLoading(false);
      }
    };

    loadSharedProject();
  }, [authUser, projectStore]);

  useEffect(() => {
    if (!authUser || !projectStore || !hasLoadedCloudProject.current) return;

    if (!hasSkippedInitialCloudSave.current) {
      hasSkippedInitialCloudSave.current = true;
      return;
    }

    const timeoutId = window.setTimeout(async () => {
      setSyncStatus('saving');
      try {
        await projectStore.save(project, authUser.id);
        setSyncStatus('saved');
      } catch {
        setSyncStatus('error');
      }
    }, 700);

    return () => window.clearTimeout(timeoutId);
  }, [project, authUser, projectStore]);

  // --- ACTIONS ---

  const createProjectEntry = () => {
    const name = newProjectName.trim() || `Project ${workspace.projects.length + 1}`;
    setWorkspace(prev => appendProject(prev, name, createBlankProject(name)));
    setNewProjectName('');
    setView('map');
  };

  const selectProjectEntry = (projectId: string) => {
    setWorkspace(prev => switchActiveProject(prev, projectId));
    setViewingStoryHistoryId(null);
    setView('map');
  };

  const renameCurrentProject = (name: string) => {
    setWorkspace(prev => renameActiveProject(prev, name));
  };

  const createHistoryEntry = (action: string, details?: string): HistoryEntry => ({
    id: `h-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    timestamp: Date.now(),
    user: currentUser,
    action,
    details
  });

  const setProductVision = (vision: string) => {
    setProject(prev => ({ ...prev, productVision: vision }));
  };

  const addEpic = (name: string) => {
    const newEpic: Epic = {
      id: `e-${Date.now()}`,
      name,
      order: project.epics.length + 1
    };
    setProject(prev => ({ ...prev, epics: [...prev.epics, newEpic] }));
  };

  const addStory = (epicId: string, title: string) => {
    const newStory: Story = {
      id: `s-${Date.now()}`,
      epicId,
      title,
      description: '',
      acceptanceCriteria: [],
      technicalPath: '',
      priorityScore: 50, // Default
      effort: 0,
      status: 'Backlog',
      sprintId: null,
      createdAt: Date.now(),
      completedAt: null,
      history: [createHistoryEntry('Created', 'Story created')]
    };
    setProject(prev => ({ ...prev, stories: [...prev.stories, newStory] }));
  };

  const updateStory = (updatedStory: Story) => {
    setProject(prev => {
      const oldStory = prev.stories.find(s => s.id === updatedStory.id);
      if (!oldStory) return prev;

      // Calculate Diffs for History
      const changes: string[] = [];
      if (oldStory.title !== updatedStory.title) changes.push(`Title: ${oldStory.title} -> ${updatedStory.title}`);
      if (oldStory.effort !== updatedStory.effort) changes.push(`Effort: ${oldStory.effort} -> ${updatedStory.effort}`);
      if (oldStory.priorityScore !== updatedStory.priorityScore) changes.push(`Priority: ${oldStory.priorityScore} -> ${updatedStory.priorityScore}`);
      if (oldStory.description !== updatedStory.description) changes.push(`Description updated`);
      
      let newHistory = oldStory.history;
      if (changes.length > 0) {
        newHistory = [...newHistory, createHistoryEntry('Updated', changes.join(', '))];
      }
      const storyWithHistory = { ...updatedStory, history: newHistory };
      const newStories = prev.stories.map(s => s.id === updatedStory.id ? storyWithHistory : s);

      // Update Sprint Stats if in active sprint
      let newSprints = prev.sprints;
      if (oldStory.sprintId && oldStory.sprintId === prev.activeSprintId) {
        newSprints = prev.sprints.map(sp => {
          if (sp.id === oldStory.sprintId) {
             const effortDiff = updatedStory.effort - oldStory.effort;
             const valueDiff = updatedStory.priorityScore - oldStory.priorityScore;
             const isDone = updatedStory.status === 'Done';

             const newTotalPoints = sp.totalPoints + effortDiff;
             const newCompletedPoints = isDone ? sp.completedPoints + effortDiff : sp.completedPoints;
             const newTotalValue = sp.totalValue + valueDiff;
             const newCompletedValue = isDone ? sp.completedValue + valueDiff : sp.completedValue;

             return {
               ...sp,
               totalPoints: newTotalPoints,
               totalValue: newTotalValue,
               completedPoints: newCompletedPoints,
               completedValue: newCompletedValue
             };
          }
          return sp;
        });
      }

      return {
        ...prev,
        stories: newStories,
        sprints: newSprints
      };
    });
  };

  const deleteStory = (storyId: string) => {
    setProject(prev => {
      const story = prev.stories.find(s => s.id === storyId);
      if (!story) return prev;

      const remainingStories = prev.stories.filter(s => s.id !== storyId);
      let updatedSprints = prev.sprints;

      if (story.sprintId && prev.activeSprintId === story.sprintId) {
         updatedSprints = prev.sprints.map(sp => {
           if (sp.id === story.sprintId) {
               const isDone = story.status === 'Done';
               const newTotal = sp.totalPoints - story.effort;
               const newCompleted = isDone ? sp.completedPoints - story.effort : sp.completedPoints;
               
               return {
                 ...sp,
                 totalPoints: newTotal,
                 totalValue: sp.totalValue - story.priorityScore,
                 completedPoints: newCompleted,
                 completedValue: isDone ? sp.completedValue - story.priorityScore : sp.completedValue
               };
           }
           return sp;
         });
      }

      return {
        ...prev,
        stories: remainingStories,
        sprints: updatedSprints
      };
    });
  };

  const deleteEpic = (epicId: string) => {
    setProject(prev => {
      const epicStories = prev.stories.filter(s => s.epicId === epicId);
      let updatedSprints = prev.sprints;
      if (prev.activeSprintId) {
         const activeSprintId = prev.activeSprintId;
         const storiesInActive = epicStories.filter(s => s.sprintId === activeSprintId);
         if (storiesInActive.length > 0) {
            updatedSprints = prev.sprints.map(sp => {
               if (sp.id === activeSprintId) {
                  const pointsToRemove = storiesInActive.reduce((sum, s) => sum + s.effort, 0);
                  const completedPointsToRemove = storiesInActive.filter(s => s.status === 'Done').reduce((sum, s) => sum + s.effort, 0);
                  
                  const newTotal = sp.totalPoints - pointsToRemove;
                  const newCompleted = sp.completedPoints - completedPointsToRemove;

                  return {
                     ...sp,
                     totalPoints: newTotal,
                     completedPoints: newCompleted,
                  };
               }
               return sp;
            });
         }
      }
      return {
         ...prev,
         epics: prev.epics.filter(e => e.id !== epicId),
         stories: prev.stories.filter(s => s.epicId !== epicId),
         sprints: updatedSprints
      };
    });
  };

  const createSprint = () => {
    const id = `sp-${Date.now()}`;
    const startDate = new Date();
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 5); 

    const newSprint: Sprint = {
      id,
      name: `Sprint ${project.sprints.length + 1}`,
      goal: 'Deliver high priority items',
      status: 'Active',
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      totalPoints: 0,
      completedPoints: 0,
      totalValue: 0,
      completedValue: 0,
      totalStaff: 5,
      availableStaff: 5,
      availableDays: 5,
      duration: 5, // Default Duration
      currentDay: 1, // Start at Day 1
      burndownHistory: [] // Will be populated manually
    };
    setProject(prev => ({
      ...prev,
      sprints: [...prev.sprints, newSprint],
      activeSprintId: id
    }));
  };

  const updateSprintConfig = (totalStaff: number, availableStaff: number, availableDays: number, duration?: number) => {
    if (!project.activeSprintId) return;
    setProject(prev => ({
      ...prev,
      sprints: prev.sprints.map(sp => 
        sp.id === prev.activeSprintId
          ? { ...sp, totalStaff, availableStaff, availableDays, duration: duration || sp.duration }
          : sp
      )
    }));
  };

  const confirmSprintDay = (sprintId: string, day: number) => {
    setProject(prev => {
       const updatedSprints = prev.sprints.map(sp => {
          if (sp.id === sprintId) {
             const remaining = sp.totalPoints - sp.completedPoints;
             // Update history: Remove existing entry for this day if exists, add new one
             const newHistory = sp.burndownHistory.filter(h => h.day !== day);
             newHistory.push({ day, remainingPoints: remaining, timestamp: Date.now() });
             newHistory.sort((a, b) => a.day - b.day);

             return {
                ...sp,
                burndownHistory: newHistory,
                currentDay: day 
             };
          }
          return sp;
       });

       return { ...prev, sprints: updatedSprints };
    });
  };

  const restoreSprintDay = (sprintId: string, day: number) => {
     setProject(prev => {
        const sprint = prev.sprints.find(s => s.id === sprintId);
        if (!sprint) return prev;

        const restorePoint = sprint.burndownHistory.find(h => h.day === day);
        if (!restorePoint) return prev;
        const restoreTime = restorePoint.timestamp;

        // Update Stories: Revert status and history for stories in this sprint
        const updatedStories = prev.stories.map(story => {
           if (story.sprintId === sprintId) {
              const newHistory = story.history.filter(h => h.timestamp <= restoreTime);
              
              let restoredStatus: StoryStatus = 'Todo';
              let restoredSprintId: string | null = sprintId;
              let restoredCompletedAt: number | null = null;

              // Sort history to be safe
              const sorted = [...newHistory].sort((a, b) => a.timestamp - b.timestamp);
              
              if (sorted.length === 0) {
                 restoredStatus = 'Backlog';
                 restoredSprintId = null;
                 restoredCompletedAt = null;
              } else {
                 const lastAction = sorted[sorted.length - 1];
                 
                 // If the last effective action implies it wasn't in the sprint yet
                 if (['Created', 'Sprint Rollover', 'Sprint Completed', 'Removed from Sprint'].includes(lastAction.action)) {
                     restoredStatus = 'Backlog';
                     restoredSprintId = null;
                     restoredCompletedAt = null;
                 } else {
                     // Determine status
                     let found = false;
                     for (let i = sorted.length - 1; i >= 0; i--) {
                        const entry = sorted[i];
                        if (entry.action === 'Status Changed') {
                             const parts = entry.details?.split(' to ');
                             if (parts && parts.length > 1) {
                                restoredStatus = parts[1] as StoryStatus;
                                if (restoredStatus === 'Done') {
                                    restoredCompletedAt = entry.timestamp;
                                }
                                found = true;
                                break;
                             }
                        } else if (entry.action === 'Added to Sprint') {
                             restoredStatus = 'Todo';
                             found = true;
                             break;
                        }
                     }
                     if (!found) restoredStatus = 'Todo'; // Fallback
                 }
              }

              return {
                 ...story,
                 status: restoredStatus,
                 sprintId: restoredSprintId,
                 completedAt: restoredCompletedAt,
                 history: newHistory
              };
           }
           return story;
        });

        // Recalculate Sprint Metrics
        const activeStories = updatedStories.filter(s => s.sprintId === sprintId);
        const newTotalPoints = activeStories.reduce((sum, s) => sum + s.effort, 0);
        const newTotalValue = activeStories.reduce((sum, s) => sum + s.priorityScore, 0);
        const newCompletedPoints = activeStories.filter(s => s.status === 'Done').reduce((sum, s) => sum + s.effort, 0);
        const newCompletedValue = activeStories.filter(s => s.status === 'Done').reduce((sum, s) => sum + s.priorityScore, 0);

        const updatedSprints = prev.sprints.map(sp => {
           if (sp.id === sprintId) {
              const newBurndownHistory = sp.burndownHistory.filter(h => h.day <= day);
              
              return {
                 ...sp,
                 totalPoints: newTotalPoints,
                 totalValue: newTotalValue,
                 completedPoints: newCompletedPoints,
                 completedValue: newCompletedValue,
                 burndownHistory: newBurndownHistory,
                 currentDay: day
              };
           }
           return sp;
        });

        return { ...prev, stories: updatedStories, sprints: updatedSprints };
     });
  };

  const addStoriesToSprint = (storyIds: string[]) => {
    if (!project.activeSprintId) return;

    setProject(prev => {
      const storiesToAdd = prev.stories.filter(s => storyIds.includes(s.id));
      const effortToAdd = storiesToAdd.reduce((sum, s) => sum + s.effort, 0);
      const valueToAdd = storiesToAdd.reduce((sum, s) => sum + s.priorityScore, 0);

      const updatedStories = prev.stories.map(s => {
         if (storyIds.includes(s.id)) {
           return { 
             ...s, 
             status: 'Todo' as StoryStatus, 
             sprintId: prev.activeSprintId,
             completedAt: null,
             history: [...s.history, createHistoryEntry('Updated', 'Added to Sprint')] 
           };
         }
         return s;
      });

      const updatedSprints = prev.sprints.map(sp => {
        if (sp.id === prev.activeSprintId) {
            const newTotal = sp.totalPoints + effortToAdd;
            // Initialize Day 0 if not present
            let newHistory = sp.burndownHistory;
            if (newHistory.length === 0) {
               newHistory = [{ day: 0, remainingPoints: newTotal, timestamp: Date.now() }];
            } else {
               // If Day 0 exists, update it if we are still planning (assuming planning happens before day 1 starts)
               const hasDay1 = newHistory.some(h => h.day >= 1);
               if (!hasDay1) {
                  newHistory = newHistory.map(h => h.day === 0 ? { ...h, remainingPoints: newTotal } : h);
               }
            }
            
            return { 
              ...sp, 
              totalPoints: newTotal,
              totalValue: sp.totalValue + valueToAdd,
              burndownHistory: newHistory
            };
        }
        return sp;
      });

      return {
        ...prev,
        stories: updatedStories,
        sprints: updatedSprints
      };
    });
  };

  const removeStoriesFromSprint = (storyIds: string[]) => {
    if (!project.activeSprintId) return;

    setProject(prev => {
      const storiesToRemove = prev.stories.filter(s => storyIds.includes(s.id));
      const effortToRemove = storiesToRemove.reduce((sum, s) => sum + s.effort, 0);
      const valueToRemove = storiesToRemove.reduce((sum, s) => sum + s.priorityScore, 0);
      const completedEffortToRemove = storiesToRemove
        .filter(s => s.status === 'Done')
        .reduce((sum, s) => sum + s.effort, 0);

      const updatedStories = prev.stories.map(s => {
         if (storyIds.includes(s.id)) {
           return { 
             ...s, 
             status: 'Backlog' as StoryStatus, 
             sprintId: null,
             completedAt: null,
             history: [...s.history, createHistoryEntry('Updated', 'Removed from Sprint')] 
           };
         }
         return s;
      });

      const updatedSprints = prev.sprints.map(sp => {
        if (sp.id === prev.activeSprintId) {
            const newTotal = sp.totalPoints - effortToRemove;
            const newCompleted = sp.completedPoints - completedEffortToRemove;
            
            // If we are removing items, we should update Day 0 if it exists and we haven't started (optional but good)
            let newHistory = sp.burndownHistory;
            if (newHistory.length > 0) {
               const hasDay1 = newHistory.some(h => h.day >= 1);
               if (!hasDay1) {
                  newHistory = newHistory.map(h => h.day === 0 ? { ...h, remainingPoints: newTotal } : h);
               }
            }
            
            return { 
              ...sp, 
              totalPoints: newTotal,
              totalValue: sp.totalValue - valueToRemove,
              completedPoints: newCompleted,
              burndownHistory: newHistory
            };
        }
        return sp;
      });

      return {
        ...prev,
        stories: updatedStories,
        sprints: updatedSprints
      };
    });
  };

  const updateStoryStatus = (storyId: string, status: StoryStatus) => {
    setProject(prev => {
      const story = prev.stories.find(s => s.id === storyId);
      if (!story) return prev;
      const isComplete = status === 'Done';
      
      const newHistory = [...story.history, createHistoryEntry('Status Changed', `Status changed from ${story.status} to ${status}`)];

      let newCompletedAt = story.completedAt;
      if (isComplete && story.status !== 'Done') {
          newCompletedAt = Date.now();
      } else if (!isComplete && story.status === 'Done') {
          newCompletedAt = null;
      }

      const updatedStories = prev.stories.map(s => 
        s.id === storyId ? { ...s, status, completedAt: newCompletedAt, history: newHistory } : s
      );

      let updatedSprints = prev.sprints;
      if (story && story.sprintId === prev.activeSprintId) {
         updatedSprints = prev.sprints.map(sp => {
           if (sp.id === story.sprintId) {
             const points = story.effort;
             const value = story.priorityScore;
             
             let pointDelta = 0;
             let valueDelta = 0;

             if (isComplete && story.status !== 'Done') {
                 pointDelta = points;
                 valueDelta = value;
             } 
             else if (!isComplete && story.status === 'Done') {
                 pointDelta = -points;
                 valueDelta = -value;
             }
             
             const newCompleted = sp.completedPoints + pointDelta;
             
             return {
               ...sp,
               completedPoints: newCompleted,
               completedValue: sp.completedValue + valueDelta,
             };
           }
           return sp;
         });
      }

      return {
        ...prev,
        stories: updatedStories,
        sprints: updatedSprints
      };
    });
  };

  const completeSprint = () => {
    if (!project.activeSprintId) return;

    setProject(prev => {
      const activeSprintId = prev.activeSprintId;
      if (!activeSprintId) return prev;

      // 1. Update Stories
      // Incomplete stories moved back to Backlog.
      // Completed stories stay in the sprint history (status Done).
      const updatedStories = prev.stories.map(story => {
        if (story.sprintId === activeSprintId) {
          if (story.status === 'Done') {
            return {
              ...story,
              history: [...story.history, createHistoryEntry('Sprint Completed', `Sprint ${activeSprintId} completed.`)]
            };
          } else {
             return {
               ...story,
               status: 'Backlog' as StoryStatus,
               sprintId: null,
               completedAt: null,
               history: [...story.history, createHistoryEntry('Sprint Rollover', `Moved back to backlog from incomplete sprint ${activeSprintId}`)]
             };
          }
        }
        return story;
      });

      // 2. Mark Sprint as Completed
      const updatedSprints = prev.sprints.map(s => 
        s.id === activeSprintId ? { ...s, status: 'Completed' as const } : s
      );

      return {
        ...prev,
        stories: updatedStories,
        sprints: updatedSprints,
        activeSprintId: null
      };
    });
  };

  const exportProject = () => {
    const blob = new Blob([serializeProjectSnapshot(project)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'agileflow-project.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const importProject = async (file: File | null) => {
    if (!file) return;

    try {
      const importedProject = parseProjectSnapshot(await file.text());
      setProject(importedProject);
      setViewingStoryHistoryId(null);
    } catch {
      window.alert(t.importProjectFailed);
    } finally {
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const resetProject = () => {
    if (!window.confirm(t.resetProjectConfirm)) return;

    setProject(createInitialProject());
    setViewingStoryHistoryId(null);
  };

  const sendSignInLink = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase || !email.trim() || resendCountdown > 0) return;

    setEmailSending(true);
    setAuthMessage('');
    rememberEmail(email);
    setHasRequestedCode(true);
    setResendCountdown(SIGN_IN_COOLDOWN_SECONDS);

    try {
      const { error } = await sendMagicLinkWithTimeout(
        supabase,
        email.trim(),
        window.location.href.split('#')[0].split('?')[0],
      );
      setAuthMessage(error ? `${t.signInFailed} ${error.message}` : t.magicLinkSent);
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : t.signInFailed);
      setResendCountdown(0);
    } finally {
      setEmailSending(false);
    }
  };

  const verifyCode = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase || !email.trim() || !otpCode.trim()) return;

    setOtpVerifying(true);
    setAuthMessage('');
    const { data, error } = await verifyEmailOtp(supabase, email.trim(), otpCode.trim());
    setOtpVerifying(false);

    if (error) {
      setAuthMessage(`${t.verifyCodeFailed} ${error.message}`);
      return;
    }

    setAuthUser(data.user);
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  // --- VIEW HELPERS ---
  const activeSprint = project.sprints.find(s => s.id === project.activeSprintId) || null;
  const activeSprintStories = project.stories.filter(s => s.sprintId === project.activeSprintId);
  
  // Calculate Velocity History (Points & Value)
  const velocityHistory = project.sprints
    .filter(s => s.status === 'Completed')
    .map(s => ({ 
      name: s.name.split(':')[0], 
      points: s.completedPoints,
      value: s.completedValue 
    }));

  const last3Sprints = velocityHistory.slice(-3);
  const weatherVelocity = last3Sprints.length 
    ? Math.round(last3Sprints.reduce((acc, curr) => acc + curr.points, 0) / last3Sprints.length)
    : 0;

  const viewingStory = viewingStoryHistoryId ? project.stories.find(s => s.id === viewingStoryHistoryId) : null;

  if (authLoading || cloudLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-sm font-medium text-gray-500">{t.syncLoading}</div>
      </div>
    );
  }

  if (!authUser && !isLocalPreview) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-gray-200 rounded-lg shadow-sm p-8">
          <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center text-white mb-6">
            <Rocket size={26} />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{t.signInTitle}</h1>
          <p className="text-sm text-gray-500 mt-2 mb-6">{t.signInDesc}</p>
          <form onSubmit={sendSignInLink} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">{t.stepEmail}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="name@company.com"
              />
            </div>
            <button
              type="submit"
              disabled={emailSending || resendCountdown > 0}
              className="w-full py-2.5 bg-gray-900 text-white rounded-md font-medium hover:bg-gray-800 disabled:opacity-60"
            >
              {emailSending
                ? t.sending
                : resendCountdown > 0
                  ? `${t.resendIn} ${resendCountdown}s`
                  : t.sendMagicLink}
              </button>
          </form>
          <form onSubmit={verifyCode} className="space-y-3 mt-5 pt-5 border-t border-gray-100">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">{t.stepCode}</label>
              <input
                type="text"
                inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otpCode}
                  onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-center text-xl tracking-[0.35em] font-mono disabled:bg-gray-50 disabled:text-gray-400"
                  placeholder="000000"
                />
            </div>
            <button
              type="submit"
              disabled={otpVerifying || otpCode.length < 6 || !hasRequestedCode}
              className="w-full py-2.5 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 disabled:opacity-60"
            >
              {otpVerifying ? t.verifying : t.verifyCode}
            </button>
          </form>
          <p className="text-xs text-gray-400 mt-3">{t.rememberedEmailNote}</p>
          {authMessage && <p className="text-sm text-blue-700 mt-4">{authMessage}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-gray-50 text-gray-900 font-sans">
      {/* Sidebar Navigation */}
      <nav className="w-20 bg-gray-900 flex flex-col items-center py-8 gap-8 shrink-0 relative">
        <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white mb-4 shadow-lg shadow-blue-900/50">
          <Rocket size={24} />
        </div>

        <NavBtn icon={<Map />} label={t.map} active={view === 'map'} onClick={() => setView('map')} />
        <NavBtn icon={<List />} label={t.backlog} active={view === 'backlog'} onClick={() => setView('backlog')} />
        <NavBtn icon={<Layout />} label={t.board} active={view === 'board'} onClick={() => setView('board')} />
        <NavBtn icon={<BarChart3 />} label={t.stats} active={view === 'dashboard'} onClick={() => setView('dashboard')} />

        <div className="mt-auto flex flex-col items-center gap-4 mb-4 w-full">
           <div className="group relative flex justify-center w-full">
              <div className="p-2 rounded-lg bg-gray-800 text-gray-400 hover:text-white cursor-pointer transition-colors">
                <User size={20} />
              </div>
              <div className="absolute left-16 bottom-0 bg-white p-3 rounded-lg shadow-xl border border-gray-200 hidden group-hover:block w-48 z-50">
                 <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">{t.currentUser}</label>
                 <input 
                   className="w-full text-sm border-b border-gray-300 pb-1 focus:outline-none focus:border-blue-500" 
                   value={currentUser} 
                   onChange={(e) => setCurrentUser(e.target.value)}
                 />
                 <div className="mt-2 pt-2 border-t border-gray-100">
                   <div className="text-xs text-gray-500 truncate mb-2">
                     {authUser?.email ?? 'Local preview mode'}
                   </div>
                   {authUser && (
                     <button
                       onClick={signOut}
                       className="w-full text-left text-xs font-medium text-red-600 hover:text-red-700"
                     >
                       {t.signOut}
                     </button>
                   )}
                 </div>
              </div>
           </div>

           <button 
             onClick={() => setLang(prev => prev === 'en' ? 'zh' : 'en')}
             className="flex flex-col items-center gap-1 text-gray-400 hover:text-white transition-colors"
          >
             <div className="p-2 rounded-lg bg-gray-800">
               <Globe size={20} />
             </div>
             <span className="text-[10px] font-medium">{t.switchLang}</span>
          </button>

          <div className="flex flex-col items-center gap-2 pt-3 border-t border-gray-800 w-full">
            <button
              onClick={exportProject}
              className="p-2 rounded-lg bg-gray-800 text-gray-400 hover:text-white transition-colors"
              title={t.exportProject}
            >
              <Download size={18} />
            </button>
            <button
              onClick={() => importInputRef.current?.click()}
              className="p-2 rounded-lg bg-gray-800 text-gray-400 hover:text-white transition-colors"
              title={t.importProject}
            >
              <Upload size={18} />
            </button>
            <button
              onClick={resetProject}
              className="p-2 rounded-lg bg-gray-800 text-gray-400 hover:text-white transition-colors"
              title={t.resetProject}
            >
              <RotateCcw size={18} />
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => importProject(event.target.files?.[0] ?? null)}
            />
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden h-full flex flex-col relative">
        <div className="shrink-0 border-b border-gray-200 bg-white px-6 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-3 pr-36">
            <div className="flex items-center gap-2 text-gray-700">
              <FolderKanban size={18} className="text-blue-600" />
              <span className="text-xs font-bold uppercase tracking-wide text-gray-500">Project</span>
            </div>
            <select
              value={workspace.activeProjectId}
              onChange={(event) => selectProjectEntry(event.target.value)}
              className="h-10 min-w-52 rounded-md border border-gray-200 bg-white px-3 text-sm font-semibold text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              aria-label="Switch project"
            >
              {workspace.projects.map(projectRecord => (
                <option key={projectRecord.id} value={projectRecord.id}>
                  {projectRecord.name}
                </option>
              ))}
            </select>
            <input
              value={activeProjectRecord.name}
              onChange={(event) => renameCurrentProject(event.target.value)}
              className="h-10 min-w-56 flex-1 rounded-md border border-gray-200 px-3 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              aria-label="Rename current project"
            />
            <div className="flex min-w-72 gap-2">
              <input
                value={newProjectName}
                onChange={(event) => setNewProjectName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') createProjectEntry();
                }}
                className="h-10 min-w-0 flex-1 rounded-md border border-gray-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                placeholder="New project name"
                aria-label="New project name"
              />
              <button
                onClick={createProjectEntry}
                className="flex h-10 items-center gap-2 rounded-md bg-gray-900 px-3 text-sm font-medium text-white hover:bg-gray-800"
              >
                <Plus size={16} />
                Create
              </button>
            </div>
          </div>
        </div>
        <div className="flex-1 min-h-0 relative">
        <div className="absolute top-4 right-4 z-40 flex items-center gap-2 bg-white/90 border border-gray-200 rounded-full px-3 py-1.5 shadow-sm">
          <span className="w-2 h-2 rounded-full bg-green-500" />
          <span className="text-xs font-medium text-gray-600">
            {isLocalPreview
              ? 'Local preview'
              : syncStatus === 'saving' ? t.syncSaving : syncStatus === 'error' ? t.syncError : t.syncSaved}
          </span>
        </div>
        {view === 'map' && (
          <UserStoryMap 
            epics={project.epics} 
            stories={project.stories} 
            productVision={project.productVision}
            t={t}
            onUpdateVision={setProductVision}
            onAddEpic={addEpic}
            onAddStory={addStory}
            onUpdateStory={updateStory}
            onDeleteStory={deleteStory}
            onDeleteEpic={deleteEpic}
            onViewHistory={setViewingStoryHistoryId}
          />
        )}
        {view === 'backlog' && (
          <BacklogCatalogue 
            epics={project.epics}
            stories={project.stories} 
            activeSprint={activeSprint}
            weatherVelocity={weatherVelocity}
            t={t}
            onAddToSprint={addStoriesToSprint}
            onRemoveFromSprint={removeStoriesFromSprint}
            onCreateSprint={createSprint}
            onUpdateSprintConfig={updateSprintConfig}
            onViewHistory={setViewingStoryHistoryId}
          />
        )}
        {view === 'board' && (
          <SprintBoard 
            stories={activeSprintStories}
            sprint={activeSprint}
            t={t}
            onStatusChange={updateStoryStatus}
            onCompleteSprint={completeSprint}
            onConfirmDay={confirmSprintDay}
            onRestoreDay={restoreSprintDay}
            onViewHistory={setViewingStoryHistoryId}
          />
        )}
        {view === 'dashboard' && (
          <Dashboard 
            sprints={project.sprints}
            currentSprint={activeSprint}
            velocityHistory={velocityHistory}
            t={t}
          />
        )}

        {/* --- HISTORY MODAL --- */}
        {viewingStory && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col transform transition-all">
              <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-xl">
                 <div>
                   <h3 className="text-xl font-bold text-gray-900">{t.history}</h3>
                   <p className="text-sm text-gray-500 mt-1">{viewingStory.title}</p>
                 </div>
                 <button onClick={() => setViewingStoryHistoryId(null)} className="p-2 bg-white rounded-full text-gray-400 hover:text-gray-600 shadow-sm border border-gray-200">
                   <X size={20} />
                 </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-0">
                <table className="w-full text-left">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">{t.time}</th>
                      <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">{t.user}</th>
                      <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">{t.action}</th>
                      <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">{t.details}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {[...viewingStory.history].reverse().map(entry => (
                      <tr key={entry.id} className="hover:bg-gray-50/50">
                        <td className="p-4 text-sm text-gray-500 whitespace-nowrap">
                          {new Date(entry.timestamp).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US')}
                        </td>
                        <td className="p-4 text-sm font-medium text-gray-900">{entry.user}</td>
                        <td className="p-4">
                           <span className={`inline-flex px-2 py-1 rounded text-xs font-medium 
                             ${entry.action === 'Created' ? 'bg-green-100 text-green-700' : 
                               entry.action === 'Status Changed' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                             {entry.action}
                           </span>
                        </td>
                        <td className="p-4 text-sm text-gray-600">{entry.details || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-4 border-t border-gray-100 bg-gray-50 rounded-b-xl flex justify-end">
                <button 
                  onClick={() => setViewingStoryHistoryId(null)}
                  className="px-4 py-2 bg-white border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 shadow-sm"
                >
                  {t.close}
                </button>
              </div>
            </div>
          </div>
        )}

        </div>
      </main>
    </div>
  );
}

const NavBtn = ({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) => (
  <button 
    onClick={onClick}
    className={`flex flex-col items-center gap-1 w-full py-2 transition-all relative
      ${active ? 'text-blue-400' : 'text-gray-400 hover:text-gray-200'}
    `}
  >
    <div className={`p-2 rounded-lg transition-all ${active ? 'bg-gray-800' : ''}`}>
      {icon}
    </div>
    <span className="text-[10px] font-medium tracking-wide">{label}</span>
    {active && <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-blue-500 rounded-l-full" />}
  </button>
);
