import React, { useState } from 'react';
import { ComponentGoal, Epic, Feature, Story } from '../types';
import { Plus, Wand2, CheckCircle2, Target, Trash2, X, AlertTriangle, History, Flag, Layers3 } from 'lucide-react';
import { enhanceStoryWithAI } from '../services/geminiService';

type StoryParent = { epicId?: string | null; featureId?: string | null; componentGoalId?: string | null };
type EpicParent = { featureId?: string | null; componentGoalId?: string | null };
type CreateMode =
  | { type: 'componentGoal' }
  | { type: 'feature'; componentGoalId: string | null }
  | { type: 'epic'; parent: EpicParent };

interface UserStoryMapProps {
  componentGoals: ComponentGoal[];
  features: Feature[];
  epics: Epic[];
  stories: Story[];
  productVision: string;
  t: any;
  onUpdateVision: (vision: string) => void;
  onAddComponentGoal: (name: string) => void;
  onAddFeature: (componentGoalId: string | null, name: string) => void;
  onAddEpic: (parent: EpicParent, name: string) => void;
  onAddStory: (parent: StoryParent, title: string) => void;
  onUpdateStory: (story: Story) => void;
  onDeleteStory: (storyId: string) => void;
  onDeleteComponentGoal: (componentGoalId: string) => void;
  onDeleteFeature: (featureId: string) => void;
  onDeleteEpic: (epicId: string) => void;
  onViewHistory: (storyId: string) => void;
}

const storyKey = (parent: StoryParent) => `${parent.componentGoalId ?? 'root'}:${parent.featureId ?? 'root'}:${parent.epicId ?? 'root'}`;

export const UserStoryMap: React.FC<UserStoryMapProps> = ({
  componentGoals,
  features,
  epics,
  stories,
  productVision,
  t,
  onUpdateVision,
  onAddComponentGoal,
  onAddFeature,
  onAddEpic,
  onAddStory,
  onUpdateStory,
  onDeleteStory,
  onDeleteComponentGoal,
  onDeleteFeature,
  onDeleteEpic,
  onViewHistory
}) => {
  const [newStoryTitles, setNewStoryTitles] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [createMode, setCreateMode] = useState<CreateMode | null>(null);
  const [newName, setNewName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'componentGoal' | 'feature' | 'epic'; id: string; name: string } | null>(null);

  const labels = {
    componentGoal: t.componentGoal ?? 'Component Goal',
    feature: t.feature ?? 'Feature',
    epic: t.epic ?? 'Epic',
    directStories: t.directStories ?? 'Direct Stories',
  };

  const directVisionStories = stories.filter(story => !story.componentGoalId && !story.featureId && !story.epicId);

  const featureStories = (featureId: string) => stories
    .filter(story => story.featureId === featureId && !story.epicId)
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const epicStories = (epicId: string) => stories
    .filter(story => story.epicId === epicId)
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const goalStories = (componentGoalId: string) => stories
    .filter(story => story.componentGoalId === componentGoalId && !story.featureId && !story.epicId)
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const submitCreate = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!createMode || !newName.trim()) return;

    if (createMode.type === 'componentGoal') onAddComponentGoal(newName.trim());
    if (createMode.type === 'feature') onAddFeature(createMode.componentGoalId, newName.trim());
    if (createMode.type === 'epic') onAddEpic(createMode.parent, newName.trim());

    setNewName('');
    setCreateMode(null);
  };

  const handleAddStory = (parent: StoryParent) => {
    const key = storyKey(parent);
    if (!newStoryTitles[key]?.trim()) return;

    onAddStory(parent, newStoryTitles[key].trim());
    setNewStoryTitles(prev => ({ ...prev, [key]: '' }));
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;

    if (deleteTarget.type === 'componentGoal') onDeleteComponentGoal(deleteTarget.id);
    if (deleteTarget.type === 'feature') onDeleteFeature(deleteTarget.id);
    if (deleteTarget.type === 'epic') onDeleteEpic(deleteTarget.id);
    setDeleteTarget(null);
  };

  const handleAIUpdate = async (story: Story, contextName: string) => {
    setLoadingId(story.id);
    try {
      const result = await enhanceStoryWithAI(story.title, contextName);
      onUpdateStory({
        ...story,
        description: result.description,
        acceptanceCriteria: result.acceptanceCriteria,
        technicalPath: result.technicalPath,
        priorityScore: result.suggestedPriorityScore,
        effort: result.suggestedEffort
      });
    } catch {
      alert("Failed to enhance story. Check API configuration.");
    } finally {
      setLoadingId(null);
    }
  };

  const storyList = (items: Story[], parent: StoryParent, contextName: string) => (
    <div className="space-y-3">
      {items.map(story => {
        const isDone = story.status === 'Done';
        return (
          <div
            key={story.id}
            className={`group relative p-4 rounded-lg border transition-all duration-200 ${
              isDone
                ? 'bg-gray-200 border-gray-300 opacity-60 grayscale'
                : 'bg-white border-gray-200 shadow-sm hover:shadow-md hover:border-blue-300'
            }`}
          >
            <div className="absolute top-2 right-2 flex gap-1 z-20 opacity-0 group-hover:opacity-100 transition-all">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onViewHistory(story.id);
                }}
                className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-full"
                title={t.viewHistory}
              >
                <History size={14} />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.confirm(t.deleteStoryConfirm)) onDeleteStory(story.id);
                }}
                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full"
                title={t.delete}
              >
                <Trash2 size={14} />
              </button>
            </div>

            <div className="flex justify-between items-start mb-2 pr-6">
              <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                isDone ? 'bg-gray-300 text-gray-600' : 'bg-blue-100 text-blue-700'
              }`}>
                {story.status}
              </span>
              <div className="flex items-center bg-gray-100 rounded px-1">
                <input
                  type="number"
                  min="0"
                  className="w-8 text-xs font-mono text-gray-600 bg-transparent text-right focus:outline-none focus:text-blue-600"
                  value={story.effort}
                  onChange={(e) => onUpdateStory({ ...story, effort: parseInt(e.target.value) || 0 })}
                />
                <span className="text-[10px] text-gray-400 ml-0.5">{t.pts}</span>
              </div>
            </div>

            <h4 className="text-sm font-semibold text-gray-900 mb-2 leading-tight pr-4">{story.title}</h4>

            <div className="space-y-1">
              <div className="flex items-center gap-1 text-xs text-gray-500">
                <span className="font-medium">{t.priority}:</span>
                <input
                  type="number"
                  min="0"
                  className="w-10 text-xs border-b border-gray-300 focus:border-blue-500 focus:outline-none bg-transparent"
                  value={story.priorityScore}
                  onChange={(e) => onUpdateStory({ ...story, priorityScore: parseInt(e.target.value) || 0 })}
                />
              </div>
              {story.sprintId && (
                <div className="flex items-center gap-1 text-xs text-indigo-600 font-medium">
                  <CheckCircle2 size={12} /> {t.plannedInSprint}
                </div>
              )}
            </div>

            {!isDone && (
              <div className="mt-3 pt-3 border-t border-gray-100 flex gap-2">
                <button
                  onClick={() => handleAIUpdate(story, contextName)}
                  disabled={!!loadingId}
                  className="flex items-center justify-center w-full gap-1.5 py-1.5 text-xs font-medium text-purple-700 bg-purple-50 hover:bg-purple-100 rounded-md transition-colors"
                >
                  {loadingId === story.id ? <span className="animate-pulse">...</span> : <Wand2 size={12} />}
                  {t.aiEnhance}
                </button>
              </div>
            )}

            {story.description && (
              <div className="mt-2 text-xs text-gray-500 line-clamp-2">{story.description}</div>
            )}
          </div>
        );
      })}

      <div className="flex gap-2">
        <input
          type="text"
          value={newStoryTitles[storyKey(parent)] || ''}
          onChange={(e) => setNewStoryTitles(prev => ({ ...prev, [storyKey(parent)]: e.target.value }))}
          onKeyDown={(e) => e.key === 'Enter' && handleAddStory(parent)}
          placeholder={t.newStory}
          className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          onClick={() => handleAddStory(parent)}
          className="p-2 bg-gray-900 text-white rounded-md hover:bg-gray-800 transition-colors"
          title={t.newStory}
        >
          <Plus size={16} />
        </button>
      </div>
    </div>
  );

  const epicColumn = (epic: Epic) => {
    const items = epicStories(epic.id);
    return (
      <div key={epic.id} className="w-80 flex-shrink-0 flex flex-col bg-gray-100 rounded-lg border border-gray-200 max-h-[58vh]">
        <div className="p-4 bg-white border-b border-gray-200 rounded-t-lg flex justify-between items-start group/header">
          <div>
            <div className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">{labels.epic}</div>
            <h3 className="font-bold text-gray-800 text-lg">{epic.name}</h3>
            <span className="text-xs text-gray-500 font-medium">{items.length} {t.stories}</span>
          </div>
          <button
            onClick={() => setDeleteTarget({ type: 'epic', id: epic.id, name: epic.name })}
            className="text-gray-400 hover:text-red-500 opacity-0 group-hover/header:opacity-100 transition-opacity p-1"
            title={t.deleteEpicTitle}
          >
            <Trash2 size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          {storyList(items, { epicId: epic.id, featureId: epic.featureId ?? null, componentGoalId: epic.componentGoalId ?? null }, epic.name)}
        </div>
      </div>
    );
  };

  const rootFeatures = features.filter(feature => !feature.componentGoalId).sort((a, b) => a.order - b.order);
  const rootEpics = epics.filter(epic => !epic.componentGoalId && !epic.featureId).sort((a, b) => a.order - b.order);

  return (
    <div className="flex flex-col h-full bg-gray-50 relative">
      <div className="bg-white border-b border-gray-200 p-6 shadow-sm z-20">
        <div className="flex items-start gap-3 max-w-5xl">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg mt-1">
            <Target size={24} />
          </div>
          <div className="flex-1">
            <label className="block text-xs font-bold text-gray-500 uppercase mb-1 tracking-wider">{t.productVision}</label>
            <input
              className="w-full text-2xl font-bold text-gray-900 border-none focus:ring-0 p-0 placeholder-gray-300 bg-transparent"
              placeholder={t.visionPlaceholder}
              value={productVision}
              onChange={(e) => onUpdateVision(e.target.value)}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={() => setCreateMode({ type: 'componentGoal' })} className="px-3 py-1.5 text-xs font-semibold rounded-md bg-indigo-50 text-indigo-700 hover:bg-indigo-100">{t.addComponentGoal ?? 'Add Component Goal'}</button>
              <button onClick={() => setCreateMode({ type: 'feature', componentGoalId: null })} className="px-3 py-1.5 text-xs font-semibold rounded-md bg-teal-50 text-teal-700 hover:bg-teal-100">{t.addFeature ?? 'Add Feature'}</button>
              <button onClick={() => setCreateMode({ type: 'epic', parent: {} })} className="px-3 py-1.5 text-xs font-semibold rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100">{t.addEpic}</button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6 space-y-6">
        <section className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-bold text-gray-900">{t.productVision}</h2>
                <p className="text-xs text-gray-500">{t.skipHierarchyHint ?? 'Use only the levels this project needs.'}</p>
              </div>
            </div>
            <div className="flex gap-4 overflow-x-auto pb-2">
              {directVisionStories.length > 0 && (
                <div className="w-80 flex-shrink-0 bg-gray-50 rounded-lg border border-gray-200 p-3">
                  <div className="text-xs font-bold text-gray-600 mb-3 uppercase tracking-wider">{labels.directStories}</div>
                  {storyList(directVisionStories, {}, productVision)}
                </div>
              )}
              {rootFeatures.map(feature => (
                <div key={feature.id} className="w-[680px] flex-shrink-0 bg-teal-50 rounded-lg border border-teal-100 p-3">
                  <div className="flex justify-between items-start mb-3 group/header">
                    <div>
                      <div className="flex items-center gap-2 text-[10px] font-bold text-teal-700 uppercase tracking-wider"><Layers3 size={12} /> {labels.feature}</div>
                      <h3 className="font-bold text-gray-900">{feature.name}</h3>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => setCreateMode({ type: 'epic', parent: { featureId: feature.id } })} className="text-teal-700 hover:bg-white rounded p-1" title={t.addEpic}><Plus size={16} /></button>
                      <button onClick={() => setDeleteTarget({ type: 'feature', id: feature.id, name: feature.name })} className="text-gray-400 hover:text-red-500 rounded p-1" title={t.delete}><Trash2 size={16} /></button>
                    </div>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-1">
                    <div className="w-72 flex-shrink-0 bg-white/80 rounded-lg border border-teal-100 p-3">
                      <div className="text-xs font-bold text-gray-600 mb-3 uppercase tracking-wider">{labels.directStories}</div>
                      {storyList(featureStories(feature.id), { featureId: feature.id }, feature.name)}
                    </div>
                    {epics.filter(epic => epic.featureId === feature.id).sort((a, b) => a.order - b.order).map(epicColumn)}
                  </div>
                </div>
              ))}
              {rootEpics.map(epicColumn)}
              {directVisionStories.length === 0 && (
                <div className="w-80 flex-shrink-0 bg-gray-50 rounded-lg border border-gray-200 p-3">
                  <div className="text-xs font-bold text-gray-600 mb-3 uppercase tracking-wider">{labels.directStories}</div>
                  {storyList([], {}, productVision)}
                </div>
              )}
            </div>
        </section>

        {[...componentGoals].sort((a, b) => a.order - b.order).map(goal => {
          const goalFeatures = features.filter(feature => feature.componentGoalId === goal.id).sort((a, b) => a.order - b.order);
          const goalDirectEpics = epics.filter(epic => epic.componentGoalId === goal.id && !epic.featureId).sort((a, b) => a.order - b.order);

          return (
            <section key={goal.id} className="bg-white rounded-lg border border-gray-200">
              <div className="p-4 border-b border-gray-200 flex justify-between items-start group/header">
                <div>
                  <div className="flex items-center gap-2 text-[10px] font-bold text-indigo-700 uppercase tracking-wider"><Flag size={12} /> {labels.componentGoal}</div>
                  <h2 className="text-xl font-bold text-gray-900">{goal.name}</h2>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setCreateMode({ type: 'feature', componentGoalId: goal.id })} className="px-3 py-1.5 text-xs font-semibold rounded-md bg-teal-50 text-teal-700 hover:bg-teal-100">{t.addFeature ?? 'Add Feature'}</button>
                  <button onClick={() => setCreateMode({ type: 'epic', parent: { componentGoalId: goal.id } })} className="px-3 py-1.5 text-xs font-semibold rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100">{t.addEpic}</button>
                  <button onClick={() => setDeleteTarget({ type: 'componentGoal', id: goal.id, name: goal.name })} className="text-gray-400 hover:text-red-500 rounded p-1" title={t.delete}><Trash2 size={16} /></button>
                </div>
              </div>
              <div className="p-4 flex gap-4 overflow-x-auto">
                <div className="w-80 flex-shrink-0 bg-gray-50 rounded-lg border border-gray-200 p-3">
                  <div className="text-xs font-bold text-gray-600 mb-3 uppercase tracking-wider">{labels.directStories}</div>
                  {storyList(goalStories(goal.id), { componentGoalId: goal.id }, goal.name)}
                </div>

                {goalFeatures.map(feature => (
                  <div key={feature.id} className="w-[680px] flex-shrink-0 bg-teal-50 rounded-lg border border-teal-100 p-3">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <div className="flex items-center gap-2 text-[10px] font-bold text-teal-700 uppercase tracking-wider"><Layers3 size={12} /> {labels.feature}</div>
                        <h3 className="font-bold text-gray-900">{feature.name}</h3>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => setCreateMode({ type: 'epic', parent: { featureId: feature.id, componentGoalId: goal.id } })} className="text-teal-700 hover:bg-white rounded p-1" title={t.addEpic}><Plus size={16} /></button>
                        <button onClick={() => setDeleteTarget({ type: 'feature', id: feature.id, name: feature.name })} className="text-gray-400 hover:text-red-500 rounded p-1" title={t.delete}><Trash2 size={16} /></button>
                      </div>
                    </div>
                    <div className="flex gap-3 overflow-x-auto pb-1">
                      <div className="w-72 flex-shrink-0 bg-white/80 rounded-lg border border-teal-100 p-3">
                        <div className="text-xs font-bold text-gray-600 mb-3 uppercase tracking-wider">{labels.directStories}</div>
                        {storyList(featureStories(feature.id), { featureId: feature.id, componentGoalId: goal.id }, feature.name)}
                      </div>
                      {epics.filter(epic => epic.featureId === feature.id).sort((a, b) => a.order - b.order).map(epicColumn)}
                    </div>
                  </div>
                ))}

                {goalDirectEpics.map(epicColumn)}
              </div>
            </section>
          );
        })}
      </div>

      {createMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 transform transition-all">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">
                {createMode.type === 'componentGoal'
                  ? (t.createComponentGoalTitle ?? 'Create Component Goal')
                  : createMode.type === 'feature'
                    ? (t.createFeatureTitle ?? 'Create Feature')
                    : t.createEpicTitle}
              </h3>
              <button onClick={() => setCreateMode(null)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={submitCreate}>
              <input
                autoFocus
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={createMode.type === 'componentGoal'
                  ? (t.enterComponentGoalName ?? 'Enter component goal')
                  : createMode.type === 'feature'
                    ? (t.enterFeatureName ?? 'Enter feature name')
                    : t.enterEpicName}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-6"
              />
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setCreateMode(null)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200">
                  {t.cancel}
                </button>
                <button type="submit" disabled={!newName.trim()} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed">
                  {t.create}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 transform transition-all">
            <div className="flex items-center gap-3 mb-4 text-red-600">
              <div className="p-2 bg-red-100 rounded-full">
                <AlertTriangle size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900">{t.delete}</h3>
            </div>
            <p className="text-gray-600 mb-6">
              {(t.deleteHierarchyConfirm ?? 'Deleting this item will remove all nested work items. Continue?')} <span className="font-semibold">{deleteTarget.name}</span>
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200">
                {t.cancel}
              </button>
              <button onClick={confirmDelete} className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700">
                {t.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
