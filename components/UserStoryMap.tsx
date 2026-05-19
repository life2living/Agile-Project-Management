import React, { useState } from 'react';
import { Epic, Story } from '../types';
import { Plus, Wand2, CheckCircle2, Target, Trash2, X, AlertTriangle, History } from 'lucide-react';
import { enhanceStoryWithAI } from '../services/geminiService';

interface UserStoryMapProps {
  epics: Epic[];
  stories: Story[];
  productVision: string;
  t: any;
  onUpdateVision: (vision: string) => void;
  onAddEpic: (name: string) => void;
  onAddStory: (epicId: string, title: string) => void;
  onUpdateStory: (story: Story) => void;
  onDeleteStory: (storyId: string) => void;
  onDeleteEpic: (epicId: string) => void;
  onViewHistory: (storyId: string) => void;
}

export const UserStoryMap: React.FC<UserStoryMapProps> = ({ 
  epics, 
  stories, 
  productVision,
  t,
  onUpdateVision,
  onAddEpic,
  onAddStory, 
  onUpdateStory,
  onDeleteStory,
  onDeleteEpic,
  onViewHistory
}) => {
  const [newStoryTitles, setNewStoryTitles] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);

  // Modal States
  const [isAddEpicModalOpen, setIsAddEpicModalOpen] = useState(false);
  const [newEpicName, setNewEpicName] = useState("");
  
  const [epicToDelete, setEpicToDelete] = useState<Epic | null>(null);

  const handleAddStory = (epicId: string) => {
    if (newStoryTitles[epicId]?.trim()) {
      onAddStory(epicId, newStoryTitles[epicId]);
      setNewStoryTitles(prev => ({ ...prev, [epicId]: '' }));
    }
  };

  const submitAddEpic = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (newEpicName.trim()) {
      onAddEpic(newEpicName.trim());
      setNewEpicName("");
      setIsAddEpicModalOpen(false);
    }
  };

  const confirmDeleteEpic = () => {
    if (epicToDelete) {
      onDeleteEpic(epicToDelete.id);
      setEpicToDelete(null);
    }
  };

  const handleAIUpdate = async (story: Story, epicName: string) => {
    setLoadingId(story.id);
    try {
      const result = await enhanceStoryWithAI(story.title, epicName);
      onUpdateStory({
        ...story,
        description: result.description,
        acceptanceCriteria: result.acceptanceCriteria,
        technicalPath: result.technicalPath,
        priorityScore: result.suggestedPriorityScore,
        effort: result.suggestedEffort
      });
    } catch (e) {
      alert("Failed to enhance story. Check API configuration.");
    } finally {
      setLoadingId(null);
    }
  };

  // Helper to check if epic has stories for delete warning
  const getEpicStoryCount = (epicId: string) => stories.filter(s => s.epicId === epicId).length;

  return (
    <div className="flex flex-col h-full bg-gray-50 relative">
      {/* Product Vision Bar */}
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
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto overflow-y-hidden p-6">
        <div className="flex gap-6 min-w-max h-full">
          {epics.map(epic => {
            const epicStories = stories
              .filter(s => s.epicId === epic.id)
              .sort((a, b) => b.priorityScore - a.priorityScore);

            return (
              <div key={epic.id} className="w-80 flex flex-col bg-gray-100 rounded-xl shadow-sm border border-gray-200 h-full max-h-[80vh]">
                {/* Header */}
                <div className="p-4 bg-white border-b border-gray-200 rounded-t-xl sticky top-0 z-10 flex justify-between items-start group/header">
                  <div>
                    <h3 className="font-bold text-gray-800 text-lg">{epic.name}</h3>
                    <span className="text-xs text-gray-500 font-medium">{epicStories.length} {t.stories}</span>
                  </div>
                  <button 
                    onClick={() => setEpicToDelete(epic)}
                    className="text-gray-400 hover:text-red-500 opacity-0 group-hover/header:opacity-100 transition-opacity p-1"
                    title={t.deleteEpicTitle}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                {/* Stories List */}
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {epicStories.map(story => {
                    const isDone = story.status === 'Done';
                    return (
                      <div 
                        key={story.id} 
                        className={`group relative p-4 rounded-lg border transition-all duration-200 
                          ${isDone 
                            ? 'bg-gray-200 border-gray-300 opacity-60 grayscale' 
                            : 'bg-white border-gray-200 shadow-sm hover:shadow-md hover:border-blue-300'
                          }`}
                      >
                        {/* Delete Button (Visible on Hover) */}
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
                              if(window.confirm(t.deleteStoryConfirm)) onDeleteStory(story.id);
                            }}
                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full"
                            title={t.delete}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        <div className="flex justify-between items-start mb-2 pr-6">
                          <span className={`text-xs font-bold px-2 py-1 rounded-full 
                            ${isDone ? 'bg-gray-300 text-gray-600' : 'bg-blue-100 text-blue-700'}`}>
                            {story.status}
                          </span>
                          
                          {/* Effort Input */}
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
                            {/* Priority Input */}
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

                        {/* Hover Actions */}
                        {!isDone && (
                          <div className="mt-3 pt-3 border-t border-gray-100 flex gap-2">
                             <button
                              onClick={() => handleAIUpdate(story, epic.name)}
                              disabled={!!loadingId}
                              className="flex items-center justify-center w-full gap-1.5 py-1.5 text-xs font-medium text-purple-700 bg-purple-50 hover:bg-purple-100 rounded-md transition-colors"
                            >
                              {loadingId === story.id ? (
                                <span className="animate-pulse">...</span>
                              ) : (
                                <Wand2 size={12} />
                              )}
                              {t.aiEnhance}
                            </button>
                          </div>
                        )}
                        
                        {story.description && (
                           <div className="mt-2 text-xs text-gray-500 line-clamp-2">
                             {story.description}
                           </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Input Footer */}
                <div className="p-3 bg-white border-t border-gray-200 rounded-b-xl sticky bottom-0">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newStoryTitles[epic.id] || ''}
                      onChange={(e) => setNewStoryTitles(prev => ({ ...prev, [epic.id]: e.target.value }))}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddStory(epic.id)}
                      placeholder={t.newStory}
                      className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button 
                      onClick={() => handleAddStory(epic.id)}
                      className="p-2 bg-gray-900 text-white rounded-md hover:bg-gray-800 transition-colors"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          
          {/* Add Epic Button */}
          <div 
            onClick={() => setIsAddEpicModalOpen(true)}
            className="w-80 flex-shrink-0 flex flex-col items-center justify-center bg-gray-50 rounded-xl border-2 border-dashed border-gray-300 hover:border-blue-400 hover:bg-blue-50 transition-all cursor-pointer h-full max-h-[80vh] min-h-[200px]"
          >
            <Plus className="w-12 h-12 text-gray-300 mb-2" />
            <span className="text-gray-500 font-medium">{t.addEpic}</span>
          </div>
        </div>
      </div>

      {/* --- ADD EPIC MODAL --- */}
      {isAddEpicModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 transform transition-all">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">{t.createEpicTitle}</h3>
              <button onClick={() => setIsAddEpicModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={submitAddEpic}>
              <input
                autoFocus
                type="text"
                value={newEpicName}
                onChange={(e) => setNewEpicName(e.target.value)}
                placeholder={t.enterEpicName}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-6"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddEpicModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={!newEpicName.trim()}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {t.create}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- DELETE EPIC MODAL --- */}
      {epicToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 transform transition-all">
            <div className="flex items-center gap-3 mb-4 text-red-600">
              <div className="p-2 bg-red-100 rounded-full">
                <AlertTriangle size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900">{t.deleteEpicTitle}</h3>
            </div>
            
            <p className="text-gray-600 mb-6">
              {getEpicStoryCount(epicToDelete.id) > 0 
                ? t.deleteEpicWithStoriesConfirm 
                : t.deleteEpicConfirm}
            </p>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setEpicToDelete(null)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
              >
                {t.cancel}
              </button>
              <button
                onClick={confirmDeleteEpic}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700"
              >
                {t.delete}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
