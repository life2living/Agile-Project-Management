import type { ProjectState } from './types';

const PROJECT_FILE_ERROR = 'Invalid project file';

export const serializeProjectSnapshot = (project: ProjectState): string => {
  return JSON.stringify(project, null, 2);
};

export const parseProjectSnapshot = (raw: string): ProjectState => {
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(PROJECT_FILE_ERROR);
  }

  if (!isProjectState(parsed)) {
    throw new Error(PROJECT_FILE_ERROR);
  }

  return parsed;
};

const isProjectState = (value: unknown): value is ProjectState => {
  if (!value || typeof value !== 'object') return false;

  const candidate = value as Partial<ProjectState>;
  return (
    typeof candidate.productVision === 'string' &&
    Array.isArray(candidate.componentGoals) &&
    Array.isArray(candidate.features) &&
    Array.isArray(candidate.epics) &&
    Array.isArray(candidate.stories) &&
    Array.isArray(candidate.sprints) &&
    (candidate.activeSprintId === null || typeof candidate.activeSprintId === 'string')
  );
};
