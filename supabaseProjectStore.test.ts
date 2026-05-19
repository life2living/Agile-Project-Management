import { describe, expect, it, vi } from 'vitest';
import type { ProjectState } from './types';
import {
  PROJECT_DOCUMENT_ID,
  createProjectDocumentStore,
} from './supabaseProjectStore';

const project: ProjectState = {
  productVision: 'Shared backlog',
  epics: [],
  stories: [],
  sprints: [],
  activeSprintId: null,
};

describe('createProjectDocumentStore', () => {
  it('loads the shared project document by stable id', async () => {
    const select = vi.fn().mockReturnThis();
    const eq = vi.fn().mockReturnThis();
    const maybeSingle = vi.fn().mockResolvedValue({ data: { data: project }, error: null });
    const from = vi.fn(() => ({ select, eq, maybeSingle }));

    const store = createProjectDocumentStore({ from } as any);
    const result = await store.load();

    expect(from).toHaveBeenCalledWith('project_documents');
    expect(select).toHaveBeenCalledWith('data');
    expect(eq).toHaveBeenCalledWith('id', PROJECT_DOCUMENT_ID);
    expect(result).toEqual(project);
  });

  it('upserts the shared project document with the current user id', async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn(() => ({ upsert }));

    const store = createProjectDocumentStore({ from } as any);
    await store.save(project, 'user-1');

    expect(upsert).toHaveBeenCalledWith({
      id: PROJECT_DOCUMENT_ID,
      data: project,
      updated_by: 'user-1',
    });
  });
});
