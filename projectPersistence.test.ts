import { describe, expect, it } from 'vitest';
import type { ProjectState } from './types';
import {
  parseProjectSnapshot,
  serializeProjectSnapshot,
} from './projectPersistence';

const project: ProjectState = {
  productVision: 'Make agile planning portable',
  componentGoals: [{ id: 'cg1', name: 'Customer Growth', order: 1 }],
  features: [{ id: 'f1', componentGoalId: 'cg1', name: 'Acquisition', order: 1 }],
  epics: [{ id: 'e1', featureId: 'f1', name: 'Discovery', order: 1 }],
  stories: [
    {
      id: 's1',
      title: 'Capture early demand',
      componentGoalId: 'cg1',
      featureId: null,
      epicId: null,
      description: '',
      acceptanceCriteria: [],
      technicalPath: '',
      priorityScore: 50,
      effort: 1,
      status: 'Backlog',
      sprintId: null,
      createdAt: 1,
      history: [],
    },
  ],
  sprints: [],
  activeSprintId: null,
};

describe('project persistence helpers', () => {
  it('serializes and parses a valid project snapshot', () => {
    const serialized = serializeProjectSnapshot(project);

    expect(parseProjectSnapshot(serialized)).toEqual(project);
  });

  it('rejects JSON that is missing required project collections', () => {
    expect(() => parseProjectSnapshot('{"productVision":"x"}')).toThrow(
      'Invalid project file',
    );
  });

  it('rejects snapshots without component goals and features', () => {
    const legacyProject = {
      productVision: 'Make agile planning portable',
      epics: [{ id: 'e1', name: 'Discovery', order: 1 }],
      stories: [],
      sprints: [],
      activeSprintId: null,
    };

    expect(() => parseProjectSnapshot(JSON.stringify(legacyProject))).toThrow(
      'Invalid project file',
    );
  });
});
