import React, { useState } from 'react';
import { Story, Sprint, Epic, Feature, ComponentGoal } from '../types';
import { Calendar, ChevronRight, Layers, ArrowRightCircle, Trophy, History, Users, AlertCircle, Trash2, RotateCcw, XCircle } from 'lucide-react';

interface BacklogCatalogueProps {
  stories: Story[];
  componentGoals?: ComponentGoal[];
  features?: Feature[];
  epics: Epic[];
  activeSprint: Sprint | null;
  weatherVelocity: number;
  t: any;
  onAddToSprint: (storyIds: string[]) => void;
  onRemoveFromSprint: (storyIds: string[]) => void;
  onCreateSprint: () => void;
  onUpdateSprintConfig: (totalStaff: number, availableStaff: number, availableDays: number, duration?: number) => void;
  onViewHistory: (storyId: string) => void;
}

export const BacklogCatalogue: React.FC<BacklogCatalogueProps> = ({ 
  stories, 
  componentGoals = [],
  features = [],
  epics, 
  activeSprint, 
  weatherVelocity,
  t,
  onAddToSprint,
  onRemoveFromSprint,
  onCreateSprint,
  onUpdateSprintConfig,
  onViewHistory
}) => {
  const [selectedStoryIds, setSelectedStoryIds] = useState<Set<string>>(new Set());

  // Filter only backlog items (not in a sprint yet)
  const backlogStories = stories.filter(s => s.status === 'Backlog' && !s.sprintId);

  const getWorkItemPath = (story: Story) => {
    const epic = story.epicId ? epics.find(e => e.id === story.epicId) : null;
    const featureId = story.featureId ?? epic?.featureId ?? null;
    const feature = featureId ? features.find(f => f.id === featureId) : null;
    const componentGoalId = story.componentGoalId ?? epic?.componentGoalId ?? feature?.componentGoalId ?? null;
    const componentGoal = componentGoalId ? componentGoals.find(goal => goal.id === componentGoalId) : null;

    return [componentGoal?.name, feature?.name, epic?.name].filter(Boolean).join(' / ') || t.productVision;
  };
  
  // Get items in the active sprint for the "Sprint Backlog" view
  const sprintStories = activeSprint ? stories.filter(s => s.sprintId === activeSprint.id) : [];

  const toggleSelect = (id: string) => {
    const newSet = new Set(selectedStoryIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedStoryIds(newSet);
  };

  const handlePlanSprint = () => {
    onAddToSprint(Array.from(selectedStoryIds));
    setSelectedStoryIds(new Set());
  };

  const handleResetSprint = () => {
    if (window.confirm(t.confirmReset)) {
      onRemoveFromSprint(sprintStories.map(s => s.id));
    }
  };

  const totalSelectedEffort = Array.from(selectedStoryIds).reduce((acc, id) => {
    const story = stories.find(s => s.id === id);
    return acc + (story?.effort || 0);
  }, 0);

  // --- CAPACITY CALCULATION ---
  const availableStaff = activeSprint?.availableStaff || 5;
  const totalStaff = activeSprint?.totalStaff || 5;
  const availableDays = activeSprint?.availableDays || 5;

  // Capacity = Yesterday's Velocity * (Avail / Total) * (Days / 5)
  const staffRatio = totalStaff > 0 ? availableStaff / totalStaff : 1;
  const daysRatio = availableDays / 5;
  const calculatedCapacity = Math.round(weatherVelocity * staffRatio * daysRatio);
  
  const currentTotal = (activeSprint?.totalPoints || 0) + totalSelectedEffort;
  const isOverCapacity = currentTotal > calculatedCapacity;

  // Global Priority Check:
  // Combine Sprint Items + Selected Backlog Items.
  // Sort by Priority Descending.
  // Mark items that fall outside the capacity cut-off.
  const selectedBacklogItems = backlogStories.filter(s => selectedStoryIds.has(s.id));
  const allPlanningItems = [...sprintStories, ...selectedBacklogItems];
  
  const sortedPlanningItems = [...allPlanningItems].sort((a, b) => {
     // Robust Priority Handling: Default to 0 if missing/null/undefined
     const pA = typeof a.priorityScore === 'number' ? a.priorityScore : 0;
     const pB = typeof b.priorityScore === 'number' ? b.priorityScore : 0;

     // Primary: Priority High -> Low
     const priDiff = pB - pA;
     if (priDiff !== 0) return priDiff;
     // Secondary: Effort Low -> High (Fit smaller items first if priority matches)
     return (a.effort || 0) - (b.effort || 0);
  });

  let accumulatedEffort = 0;
  const globalOverCapacityIds = new Set<string>();

  sortedPlanningItems.forEach(s => {
    accumulatedEffort += s.effort;
    if (accumulatedEffort > calculatedCapacity) {
      globalOverCapacityIds.add(s.id);
    }
  });

  return (
    <div className="flex h-full gap-6 p-6">
      {/* Main Backlog List */}
      <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col">
        <div className="p-6 border-b border-gray-200 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
              <Layers className="text-blue-600" />
              {t.backlogCatalogue}
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              {t.backlogDesc}
            </p>
          </div>
          <div className="text-right">
             <span className="text-sm font-medium text-gray-500">{t.totalBacklogItems}</span>
             <p className="text-2xl font-bold text-gray-900">{backlogStories.length}</p>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-0">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 sticky top-0 z-10">
              <tr>
                <th className="p-4 w-12 border-b border-gray-200">
                  <input 
                    type="checkbox" 
                    onChange={(e) => {
                      if (e.target.checked) setSelectedStoryIds(new Set(backlogStories.map(s => s.id)));
                      else setSelectedStoryIds(new Set());
                    }}
                    checked={backlogStories.length > 0 && selectedStoryIds.size === backlogStories.length}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                </th>
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-200">{t.story}</th>
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-200">{t.workItemPath ?? t.epic}</th>
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-200 text-right">{t.priority}</th>
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-200 text-right">{t.effort}</th>
                <th className="p-4 w-10 border-b border-gray-200"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {backlogStories.map(story => {
                const isRedLight = globalOverCapacityIds.has(story.id);
                const workItemPath = getWorkItemPath(story);

                return (
                  <tr 
                    key={story.id} 
                    className={`
                      hover:bg-blue-50 transition-colors cursor-pointer group
                      ${selectedStoryIds.has(story.id) ? 'bg-blue-50' : ''}
                      ${isRedLight ? 'bg-red-50 hover:bg-red-100' : ''}
                    `}
                    onClick={() => toggleSelect(story.id)}
                  >
                    <td className="p-4 relative" onClick={(e) => e.stopPropagation()}>
                      {isRedLight && (
                        <div className="absolute inset-y-0 left-0 w-1 bg-red-500" />
                      )}
                      <input 
                        type="checkbox" 
                        checked={selectedStoryIds.has(story.id)}
                        onChange={() => toggleSelect(story.id)}
                        className={`rounded border-gray-300 focus:ring-blue-500 ${isRedLight ? 'text-red-600 focus:ring-red-500' : 'text-blue-600'}`}
                      />
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        {isRedLight && <AlertCircle size={14} className="text-red-500" />}
                        <div className={`font-medium ${isRedLight ? 'text-red-700' : 'text-gray-900'}`}>{story.title}</div>
                      </div>
                      <div className="text-xs text-gray-500 truncate max-w-md">{story.description || t.noDescription}</div>
                    </td>
                    <td className="p-4 text-sm text-gray-600">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800">
                        {workItemPath}
                      </span>
                    </td>
                    <td className={`p-4 text-right font-mono text-sm ${isRedLight ? 'text-red-700 font-bold' : 'text-gray-600'}`}>
                       {story.priorityScore !== undefined && story.priorityScore !== null ? story.priorityScore : 0}
                    </td>
                    <td className="p-4 text-right font-mono text-sm text-gray-600">
                      {story.effort > 0 ? (
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${isRedLight ? 'bg-red-200 text-red-800' : 'bg-blue-100 text-blue-800'}`}>
                          {story.effort} {t.pts}
                        </span>
                      ) : '-'}
                    </td>
                    <td className="p-4 text-center">
                       <button 
                         onClick={(e) => {
                            e.stopPropagation();
                            onViewHistory(story.id);
                         }}
                         className="text-gray-400 hover:text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity p-1"
                         title={t.viewHistory}
                       >
                         <History size={16} />
                       </button>
                    </td>
                  </tr>
                );
              })}
              {backlogStories.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-gray-500">
                    {t.noBacklogItems}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Planning Sidebar */}
      <div className="w-80 flex flex-col gap-6">
        {/* Active Sprint Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col h-full">
          <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
            <Calendar className="text-green-600" size={20} />
            {t.sprintPlanning}
          </h3>
          
          {activeSprint ? (
            <div className="flex flex-col gap-4 h-full overflow-hidden">
              <div className="p-4 bg-green-50 border border-green-100 rounded-lg flex-shrink-0">
                <div className="text-xs font-semibold text-green-700 uppercase mb-1">{t.activeTargetSprint}</div>
                <div className="font-bold text-gray-900">{activeSprint.name}</div>
                <div className="text-sm text-gray-600 mt-1">{activeSprint.goal}</div>
                
                {/* --- CAPACITY PLANNING INPUTS --- */}
                <div className="mt-4 pt-4 border-t border-green-200 space-y-3">
                  <div className="text-xs font-semibold text-green-700 uppercase">{t.capacitySettings}</div>
                  
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-600">{t.yesterdayVelocity}:</span>
                    <span className="font-mono font-bold text-gray-800">{weatherVelocity}</span>
                  </div>

                  {/* Duration Selector */}
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-gray-500 uppercase block">{t.sprintDuration}</label>
                    <select 
                      className="w-full text-xs p-1 border border-green-300 rounded focus:ring-1 focus:ring-green-500 bg-white"
                      value={activeSprint.duration || 5}
                      onChange={(e) => onUpdateSprintConfig(activeSprint.totalStaff, activeSprint.availableStaff, activeSprint.availableDays, parseInt(e.target.value))}
                    >
                      <option value={5}>5 {t.days}</option>
                      <option value={10}>10 {t.days}</option>
                      <option value={15}>15 {t.days}</option>
                      <option value={20}>20 {t.days}</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-gray-500 uppercase block">{t.totalStaff}</label>
                      <input 
                        type="number" 
                        min="1"
                        className="w-full text-xs p-1 border border-green-300 rounded focus:ring-1 focus:ring-green-500"
                        value={activeSprint.totalStaff}
                        onChange={(e) => onUpdateSprintConfig(parseInt(e.target.value) || 0, activeSprint.availableStaff, activeSprint.availableDays)}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-gray-500 uppercase block">{t.availStaff}</label>
                      <input 
                        type="number" 
                        min="0"
                        className="w-full text-xs p-1 border border-green-300 rounded focus:ring-1 focus:ring-green-500"
                        value={activeSprint.availableStaff}
                        onChange={(e) => onUpdateSprintConfig(activeSprint.totalStaff, parseInt(e.target.value) || 0, activeSprint.availableDays)}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-gray-500 uppercase block">{t.availDays}</label>
                      <div className="flex items-center">
                        <input 
                          type="number" 
                          min="0"
                          max={activeSprint.duration || 5}
                          className="w-full text-xs p-1 border border-green-300 rounded focus:ring-1 focus:ring-green-500"
                          value={activeSprint.availableDays}
                          onChange={(e) => onUpdateSprintConfig(activeSprint.totalStaff, activeSprint.availableStaff, parseFloat(e.target.value) || 0)}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-green-200 flex justify-between items-center">
                  <span className="text-xs text-green-700 font-medium">{t.capacity}</span>
                  <span className="text-lg font-bold text-gray-900">{calculatedCapacity} {t.pts}</span>
                </div>
              </div>
              
              <div className="space-y-2 border-t border-gray-100 pt-2 flex-shrink-0">
                <div className="text-xs font-semibold text-gray-400 uppercase mb-2">{t.selection}</div>
                
                <div className="bg-gray-50 p-3 rounded-lg mt-2">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">{t.currentCommitment}:</span>
                    <span className={`font-bold ${isOverCapacity ? 'text-red-600' : 'text-blue-600'}`}>
                      {currentTotal} {t.pts}
                    </span>
                  </div>
                  
                  {/* Progress Bar for Capacity */}
                  <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-300 ${isOverCapacity ? 'bg-red-500' : 'bg-blue-500'}`}
                      style={{ width: `${Math.min((currentTotal / calculatedCapacity) * 100, 100)}%` }}
                    ></div>
                  </div>
                  {isOverCapacity && (
                     <div className="flex items-center gap-1 mt-1 text-xs text-red-600 font-bold">
                       <AlertCircle size={12} /> {t.overCapacity} (+{currentTotal - calculatedCapacity})
                     </div>
                  )}
                </div>
              </div>

              <button
                disabled={selectedStoryIds.size === 0}
                onClick={handlePlanSprint}
                className={`w-full py-2.5 text-white rounded-lg font-medium shadow-sm transition-all flex items-center justify-center gap-2 flex-shrink-0
                  ${isOverCapacity ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}
                  disabled:bg-gray-300 disabled:cursor-not-allowed
                `}
              >
                 {isOverCapacity ? t.warning : t.moveToSprint} <ArrowRightCircle size={16} />
              </button>

              {/* Sprint Backlog List (Planned Items) */}
              <div className="flex-1 flex flex-col min-h-0 border-t border-gray-100 pt-3">
                 <div className="flex justify-between items-center mb-2">
                   <div className="text-xs font-semibold text-gray-400 uppercase">{t.sprintBacklog}</div>
                   <span className="text-xs text-gray-500 font-medium">{sprintStories.length} {t.items}</span>
                 </div>
                 
                 <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                    {sprintStories.map(story => {
                       const isRedLight = globalOverCapacityIds.has(story.id);
                       return (
                        <div key={story.id} className={`flex justify-between items-center p-2 rounded border border-gray-100 group ${isRedLight ? 'bg-red-50 border-red-200' : 'bg-gray-50'}`}>
                          <div className={`truncate text-sm max-w-[180px] flex items-center gap-1 ${isRedLight ? 'text-red-700 font-medium' : 'text-gray-700'}`} title={story.title}>
                              {isRedLight && <AlertCircle size={10} className="text-red-500 flex-shrink-0" />}
                              {story.title}
                          </div>
                          <div className="flex items-center gap-2">
                              <span className={`text-xs font-mono px-1 rounded border border-gray-200 ${isRedLight ? 'text-red-600 bg-white' : 'text-gray-500 bg-white'}`}>{story.effort}</span>
                              <button 
                                onClick={() => onRemoveFromSprint([story.id])}
                                className="text-gray-400 hover:text-red-500 p-0.5 rounded hover:bg-red-50"
                                title={t.removeFromSprint}
                              >
                                <XCircle size={14} />
                              </button>
                          </div>
                        </div>
                       );
                    })}
                    {sprintStories.length === 0 && (
                      <div className="text-center py-4 text-xs text-gray-400 italic">
                        {t.noItems}
                      </div>
                    )}
                 </div>

                 {sprintStories.length > 0 && (
                   <button 
                     onClick={handleResetSprint}
                     className="mt-3 w-full py-2 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg flex items-center justify-center gap-2 transition-colors flex-shrink-0"
                   >
                     <RotateCcw size={12} />
                     {t.resetSprint}
                   </button>
                 )}
              </div>
            </div>
          ) : (
            <div className="text-center py-6">
              <p className="text-sm text-gray-500 mb-4">{t.noActiveSprint}</p>
              <button
                onClick={onCreateSprint}
                className="w-full py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
              >
                {t.startNextSprint}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
