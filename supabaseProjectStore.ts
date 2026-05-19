import type { SupabaseClient } from '@supabase/supabase-js';
import type { ProjectState } from './types';

export const PROJECT_DOCUMENT_ID = 'default-project';

export const createProjectDocumentStore = (client: Pick<SupabaseClient, 'from'>) => ({
  async load(): Promise<ProjectState | null> {
    const { data, error } = await client
      .from('project_documents')
      .select('data')
      .eq('id', PROJECT_DOCUMENT_ID)
      .maybeSingle();

    if (error) throw error;
    return (data?.data as ProjectState | undefined) ?? null;
  },

  async save(project: ProjectState, userId?: string): Promise<void> {
    const { error } = await client
      .from('project_documents')
      .upsert({
        id: PROJECT_DOCUMENT_ID,
        data: project,
        updated_by: userId ?? null,
      });

    if (error) throw error;
  },
});
