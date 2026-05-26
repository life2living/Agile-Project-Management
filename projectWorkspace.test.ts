import { describe, expect, it } from 'vitest';
import type { ProjectState, ProjectWorkspace } from './types';
import {
  appendProject,
  createWorkspace,
  getActiveProjectRecord,
  renameActiveProject,
  updateActiveProject,
} from './projectWorkspace';

const baseProject: ProjectState = {
  productVision: 'Build one focused product',
  epics: [{ id: 'e1', name: 'Discovery', order: 1 }],
  stories: [],
  sprints: [],
  activeSprintId: null,
};

describe('project workspace helpers', () => {
  it('creates a workspace around an initial project', () => {
    const workspace = createWorkspace(baseProject, 100);

    expect(workspace.activeProjectId).toBe('project-100');
    expect(workspace.projects).toHaveLength(1);
    expect(workspace.projects[0]).toMatchObject({
      id: 'project-100',
      name: 'Demo Project',
      project: baseProject,
      updatedAt: 100,
    });
  });

  it('adds a new project and switches to it', () => {
    const workspace = appendProject(
      createWorkspace(baseProject, 100),
      'Mobile App',
      { ...baseProject, productVision: 'Launch the mobile app' },
      200,
    );

    expect(workspace.activeProjectId).toBe('project-200');
    expect(workspace.projects.map(project => project.name)).toEqual([
      'Demo Project',
      'Mobile App',
    ]);
  });

  it('updates only the active project', () => {
    const workspace = appendProject(
      createWorkspace(baseProject, 100),
      'Second Project',
      { ...baseProject, productVision: 'Second vision' },
      200,
    );

    const updated = updateActiveProject(workspace, project => ({
      ...project,
      productVision: 'Updated second vision',
    }), 300);

    expect(updated.projects[0].project.productVision).toBe('Build one focused product');
    expect(updated.projects[1].project.productVision).toBe('Updated second vision');
    expect(updated.projects[1].updatedAt).toBe(300);
  });

  it('renames only the active project', () => {
    const workspace: ProjectWorkspace = appendProject(
      createWorkspace(baseProject, 100),
      'Second Project',
      { ...baseProject, productVision: 'Second vision' },
      200,
    );

    const renamed = renameActiveProject(workspace, 'Customer Portal', 300);

    expect(getActiveProjectRecord(renamed).name).toBe('Customer Portal');
    expect(renamed.projects[0].name).toBe('Demo Project');
  });
});
