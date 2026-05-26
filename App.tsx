import React, { useEffect, useRef, useState } from 'react';
import { ProjectState, Story, Sprint, Epic, Feature, ComponentGoal, StoryStatus, ViewMode, Language, HistoryEntry, BurndownPoint } from './types';
import { UserStoryMap } from './components/UserStoryMap';
import { BacklogCatalogue } from './components/BacklogCatalogue';
import { SprintBoard } from './components/SprintBoard';
import { Dashboard } from './components/Dashboard';
import { Map, List, Layout, BarChart3, Rocket, Globe, User, X, Download, Upload, RotateCcw } from 'lucide-react';
import { translations } from './translations';
import { parseProjectSnapshot, serializeProjectSnapshot } from './projectPersistence';

const STORAGE_KEY = 'agileflow-project-state-v1';

// --- MOCK INITIAL DATA ---
const INITIAL_COMPONENT_GOALS: ComponentGoal[] = [
  { id: 'cg1', name: 'Grow Activated Users', order: 1 },
  { id: 'cg2', name: 'Increase Purchase Confidence', order: 2 },
];

const INITIAL_FEATURES: Feature[] = [
  { id: 'f1', componentGoalId: 'cg1', name: 'Account Access', order: 1 },
  { id: 'f2', componentGoalId: 'cg1', name: 'Product Discovery', order: 2 },
  { id: 'f3', componentGoalId: 'cg2', name: 'Checkout Experience', order: 1 },
  { id: 'f4', componentGoalId: 'cg2', name: 'Customer Account Hub', order: 2 },
];

const INITIAL_EPICS: Epic[] = [
  { id: 'e1', featureId: 'f1', name: 'User Onboarding', order: 1 },
  { id: 'e2', featureId: 'f2', name: 'Search & Discovery', order: 1 },
  { id: 'e3', featureId: 'f3', name: 'Checkout Process', order: 1 },
  { id: 'e4', featureId: 'f4', name: 'Account Management', order: 1 },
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
  componentGoals: INITIAL_COMPONENT_GOALS,
  features: INITIAL_FEATURES,
  epics: INITIAL_EPICS,
  stories: INITIAL_STORIES,
  sprints: INITIAL_SPRINTS,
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

export default function App() {
  const [view, setView] = useState<ViewMode>('map');
  const [lang, setLang] = useState<Language>('en');
  const [currentUser, setCurrentUser] = useState("Product Owner");
  const [project, setProject] = useState<ProjectState>(loadProject);

  const [viewingStoryHistoryId, setViewingStoryHistoryId] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const t = translations[lang];

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, serializeProjectSnapshot(project));
  }, [project]);

  // --- ACTIONS ---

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

  const addComponentGoal = (name: string) => {
    const newComponentGoal: ComponentGoal = {
      id: `cg-${Date.now()}`,
      name,
      order: project.componentGoals.length + 1
    };
    setProject(prev => ({ ...prev, componentGoals: [...prev.componentGoals, newComponentGoal] }));
  };

  const addFeature = (componentGoalId: string | null, name: string) => {
    const siblingFeatures = project.features.filter(feature => feature.componentGoalId === componentGoalId);
    const newFeature: Feature = {
      id: `f-${Date.now()}`,
      componentGoalId,
      name,
      order: siblingFeatures.length + 1
    };
    setProject(prev => ({ ...prev, features: [...prev.features, newFeature] }));
  };

  const addEpic = (parent: { featureId?: string | null; componentGoalId?: string | null }, name: string) => {
    const siblingEpics = project.epics.filter(epic => (
      (parent.featureId && epic.featureId === parent.featureId) ||
      (!parent.featureId && epic.componentGoalId === (parent.componentGoalId ?? null))
    ));
    const newEpic: Epic = {
      id: `e-${Date.now()}`,
      featureId: parent.featureId ?? null,
      componentGoalId: parent.componentGoalId ?? null,
      name,
      order: siblingEpics.length + 1
    };
    setProject(prev => ({ ...prev, epics: [...prev.epics, newEpic] }));
  };

  const addStory = (parent: { epicId?: string | null; featureId?: string | null; componentGoalId?: string | null }, title: string) => {
    const newStory: Story = {
      id: `s-${Date.now()}`,
      epicId: parent.epicId ?? null,
      featureId: parent.featureId ?? null,
      componentGoalId: parent.componentGoalId ?? null,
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

  const deleteFeature = (featureId: string) => {
    setProject(prev => {
      const featureEpicIds = prev.epics.filter(e => e.featureId === featureId).map(e => e.id);
      const featureStories = prev.stories.filter(s => (
        s.featureId === featureId || (s.epicId ? featureEpicIds.includes(s.epicId) : false)
      ));
      let updatedSprints = prev.sprints;

      if (prev.activeSprintId) {
        const activeSprintId = prev.activeSprintId;
        const storiesInActive = featureStories.filter(s => s.sprintId === activeSprintId);
        if (storiesInActive.length > 0) {
          updatedSprints = prev.sprints.map(sp => {
            if (sp.id !== activeSprintId) return sp;

            const pointsToRemove = storiesInActive.reduce((sum, s) => sum + s.effort, 0);
            const completedPointsToRemove = storiesInActive.filter(s => s.status === 'Done').reduce((sum, s) => sum + s.effort, 0);
            const valueToRemove = storiesInActive.reduce((sum, s) => sum + s.priorityScore, 0);
            const completedValueToRemove = storiesInActive.filter(s => s.status === 'Done').reduce((sum, s) => sum + s.priorityScore, 0);

            return {
              ...sp,
              totalPoints: sp.totalPoints - pointsToRemove,
              completedPoints: sp.completedPoints - completedPointsToRemove,
              totalValue: sp.totalValue - valueToRemove,
              completedValue: sp.completedValue - completedValueToRemove,
            };
          });
        }
      }

      return {
        ...prev,
        features: prev.features.filter(f => f.id !== featureId),
        epics: prev.epics.filter(e => e.featureId !== featureId),
        stories: prev.stories.filter(s => s.featureId !== featureId && !(s.epicId ? featureEpicIds.includes(s.epicId) : false)),
        sprints: updatedSprints
      };
    });
  };

  const deleteComponentGoal = (componentGoalId: string) => {
    setProject(prev => {
      const goalFeatureIds = prev.features.filter(f => f.componentGoalId === componentGoalId).map(f => f.id);
      const goalEpicIds = prev.epics.filter(e => (
        e.componentGoalId === componentGoalId || (e.featureId ? goalFeatureIds.includes(e.featureId) : false)
      )).map(e => e.id);
      const goalStories = prev.stories.filter(s => (
        s.componentGoalId === componentGoalId ||
        (s.featureId ? goalFeatureIds.includes(s.featureId) : false) ||
        (s.epicId ? goalEpicIds.includes(s.epicId) : false)
      ));
      let updatedSprints = prev.sprints;

      if (prev.activeSprintId) {
        const activeSprintId = prev.activeSprintId;
        const storiesInActive = goalStories.filter(s => s.sprintId === activeSprintId);
        if (storiesInActive.length > 0) {
          updatedSprints = prev.sprints.map(sp => {
            if (sp.id !== activeSprintId) return sp;

            const pointsToRemove = storiesInActive.reduce((sum, s) => sum + s.effort, 0);
            const completedPointsToRemove = storiesInActive.filter(s => s.status === 'Done').reduce((sum, s) => sum + s.effort, 0);
            const valueToRemove = storiesInActive.reduce((sum, s) => sum + s.priorityScore, 0);
            const completedValueToRemove = storiesInActive.filter(s => s.status === 'Done').reduce((sum, s) => sum + s.priorityScore, 0);

            return {
              ...sp,
              totalPoints: sp.totalPoints - pointsToRemove,
              completedPoints: sp.completedPoints - completedPointsToRemove,
              totalValue: sp.totalValue - valueToRemove,
              completedValue: sp.completedValue - completedValueToRemove,
            };
          });
        }
      }

      return {
        ...prev,
        componentGoals: prev.componentGoals.filter(goal => goal.id !== componentGoalId),
        features: prev.features.filter(f => f.componentGoalId !== componentGoalId),
        epics: prev.epics.filter(e => e.componentGoalId !== componentGoalId && !(e.featureId ? goalFeatureIds.includes(e.featureId) : false)),
        stories: prev.stories.filter(s => (
          s.componentGoalId !== componentGoalId &&
          !(s.featureId ? goalFeatureIds.includes(s.featureId) : false) &&
          !(s.epicId ? goalEpicIds.includes(s.epicId) : false)
        )),
        sprints: updatedSprints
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

  return (
    <div className="flex h-screen w-full bg-gray-50 text-gray-900 font-sans">
      {/* Sidebar Navigation */}
      <nav className="w-20 bg-gray-900 flex flex-col items-center py-8 gap-8 shrink-0">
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
        {view === 'map' && (
          <UserStoryMap 
            componentGoals={project.componentGoals}
            features={project.features}
            epics={project.epics} 
            stories={project.stories} 
            productVision={project.productVision}
            t={t}
            onUpdateVision={setProductVision}
            onAddComponentGoal={addComponentGoal}
            onAddFeature={addFeature}
            onAddEpic={addEpic}
            onAddStory={addStory}
            onUpdateStory={updateStory}
            onDeleteStory={deleteStory}
            onDeleteComponentGoal={deleteComponentGoal}
            onDeleteFeature={deleteFeature}
            onDeleteEpic={deleteEpic}
            onViewHistory={setViewingStoryHistoryId}
          />
        )}
        {view === 'backlog' && (
          <BacklogCatalogue 
            componentGoals={project.componentGoals}
            features={project.features}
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
