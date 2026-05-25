import type { ProjectRecord, ProjectState, ProjectWorkspace } from './types';

const DEFAULT_PROJECT_NAME = 'Demo Project';

export const createWorkspace = (
  project: ProjectState,
  now = Date.now(),
  name = DEFAULT_PROJECT_NAME,
): ProjectWorkspace => {
  const id = `project-${now}`;

  return {
    activeProjectId: id,
    projects: [
      {
        id,
        name,
        updatedAt: now,
        project,
      },
    ],
  };
};

export const getActiveProjectRecord = (workspace: ProjectWorkspace): ProjectRecord => {
  return (
    workspace.projects.find(project => project.id === workspace.activeProjectId) ??
    workspace.projects[0]
  );
};

export const switchActiveProject = (
  workspace: ProjectWorkspace,
  projectId: string,
): ProjectWorkspace => {
  if (!workspace.projects.some(project => project.id === projectId)) return workspace;

  return {
    ...workspace,
    activeProjectId: projectId,
  };
};

export const appendProject = (
  workspace: ProjectWorkspace,
  name: string,
  project: ProjectState,
  now = Date.now(),
): ProjectWorkspace => {
  const id = `project-${now}`;

  return {
    activeProjectId: id,
    projects: [
      ...workspace.projects,
      {
        id,
        name: name.trim() || `Project ${workspace.projects.length + 1}`,
        updatedAt: now,
        project,
      },
    ],
  };
};

export const updateActiveProject = (
  workspace: ProjectWorkspace,
  updater: (project: ProjectState) => ProjectState,
  now = Date.now(),
): ProjectWorkspace => {
  return {
    ...workspace,
    projects: workspace.projects.map(projectRecord => {
      if (projectRecord.id !== workspace.activeProjectId) return projectRecord;

      return {
        ...projectRecord,
        updatedAt: now,
        project: updater(projectRecord.project),
      };
    }),
  };
};

export const renameActiveProject = (
  workspace: ProjectWorkspace,
  name: string,
  now = Date.now(),
): ProjectWorkspace => {
  const nextName = name.trim();
  if (!nextName) return workspace;

  return {
    ...workspace,
    projects: workspace.projects.map(projectRecord => {
      if (projectRecord.id !== workspace.activeProjectId) return projectRecord;

      return {
        ...projectRecord,
        name: nextName,
        updatedAt: now,
      };
    }),
  };
};
