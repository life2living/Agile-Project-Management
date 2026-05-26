export type StoryStatus = 'Backlog' | 'Todo' | 'Doing' | 'Done';
export type Language = 'en' | 'zh';

export interface HistoryEntry {
  id: string;
  timestamp: number;
  user: string;
  action: string;
  details?: string;
}

export interface Epic {
  id: string;
  featureId?: string | null;
  componentGoalId?: string | null;
  name: string;
  order: number;
}

export interface Feature {
  id: string;
  componentGoalId?: string | null;
  name: string;
  order: number;
}

export interface ComponentGoal {
  id: string;
  name: string;
  order: number;
}

export interface Story {
  id: string;
  epicId?: string | null;
  featureId?: string | null;
  componentGoalId?: string | null;
  title: string;
  description: string;
  acceptanceCriteria: string[];
  technicalPath: string;
  priorityScore: number; // 1-100
  effort: number; // Story Points
  status: StoryStatus;
  sprintId: string | null;
  createdAt: number;
  completedAt?: number | null; // New: Timestamp when status moved to Done
  history: HistoryEntry[]; // Audit logs
}

export interface BurndownPoint {
  day: number;
  remainingPoints: number;
  timestamp: number;
}

export interface Sprint {
  id: string;
  name: string;
  goal: string;
  status: 'Active' | 'Completed' | 'Planned';
  startDate: string;
  endDate: string;
  totalPoints: number;
  completedPoints: number;
  totalValue: number;      // New: Planned Value (Sum of Priority Scores)
  completedValue: number;  // New: Delivered Value
  // Capacity Planning
  totalStaff: number;
  availableStaff: number;
  availableDays: number; // Used for capacity calculation (Total * Days)
  duration: number; // New: Sprint Cycle Length (5, 10, 15, 20)
  currentDay: number; // New: Manual tracker for current day in sprint
  // Burndown Tracking
  burndownHistory: BurndownPoint[];
}

export interface ProjectState {
  productVision: string; // New field
  componentGoals: ComponentGoal[];
  features: Feature[];
  epics: Epic[];
  stories: Story[];
  sprints: Sprint[];
  activeSprintId: string | null;
}

export type ViewMode = 'map' | 'backlog' | 'board' | 'dashboard';
