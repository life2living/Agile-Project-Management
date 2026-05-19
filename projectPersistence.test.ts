import { describe, expect, it } from 'vitest';
import type { ProjectState } from './types';
import {
  parseProjectSnapshot,
  serializeProjectSnapshot,
} from './projectPersistence';

const project: ProjectState = {
  productVision: 'Make agile planning portable',
  epics: [{ id: 'e1', name: 'Discovery', order: 1 }],
  stories: [],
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
});
