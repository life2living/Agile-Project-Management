import React, { useState } from 'react';
import { Story, Sprint, StoryStatus } from '../types';
import { MoreHorizontal, AlertCircle, History, CalendarCheck, Check, Info, RotateCcw } from 'lucide-react';

interface SprintBoardProps {
  stories: Story[];
  sprint: Sprint | null;
  t: any;
  onStatusChange: (storyId: string, status: StoryStatus) => void;
  onCompleteSprint: () => void;
  onConfirmDay: (sprintId: string, day: number) => void;
  onRestoreDay: (sprintId: string, day: number) => void;
  onViewHistory: (storyId: string) => void;
}

const Column: React.FC<{
  title: string;
  status: StoryStatus;
  stories: Story[];
  color: string;
  t: any;
  onMove: (id: string, s: StoryStatus) => void;
  onViewHistory: (id: string) => void;
}> = ({ title, status, stories, color, t, onMove, onViewHistory }) => (
  <div className="flex-1 flex flex-col h-full bg-gray-50/50 rounded-xl border border-gray-200/50">
    <div className={`p-4 border-b border-gray-200 flex justify-between items-center rounded-t-xl ${color}`}>
      <h3 className="font-bold text-gray-800">{title}</h3>
      <span className="bg-white/50 text-gray-700 px-2 py-0.5 rounded text-xs font-mono font-bold">
        {stories.length}
      </span>
    </div>
    <div className="flex-1 p-3 overflow-y-auto space-y-3">
      {stories.map(story => (
        <div key={story.id} className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow group">
          <div className="flex justify-between items-start mb-2">
            <span className="text-xs font-mono text-gray-500 px-1.5 py-0.5 bg-gray-100 rounded">
              {story.effort} {t.pts}
            </span>
            <button 
              onClick={() => onViewHistory(story.id)}
              className="text-gray-400 hover:text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity"
              title={t.viewHistory}
            >
              <History size={16} />
            </button>
          </div>
          <h4 className="font-medium text-gray-900 mb-2">{story.title}</h4>
          
          {story.acceptanceCriteria && story.acceptanceCriteria.length > 0 && (
            <div className="mb-3">
              <div className="text-[10px] uppercase text-gray-400 font-bold tracking-wider mb-1">{t.criteria}</div>
              <div className="flex items-center gap-1.5 text-xs text-gray-600">
                 <div className="w-1.5 h-1.5 rounded-full bg-blue-400"></div>
                 <span className="truncate">{story.acceptanceCriteria[0]}</span>
              </div>
            </div>
          )}
          
          {status === 'Done' && story.completedAt && (
             <div className="mt-2 pt-2 border-t border-gray-100">
               <div className="flex items-center gap-1 text-[10px] text-gray-400">
                 <Check size={10} className="text-green-500"/>
                 <span>{t.completedAt}: {new Date(story.completedAt).toLocaleString([], { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
               </div>
             </div>
          )}

          <div className="flex gap-2 mt-4">
            {status !== 'Todo' && (
              <button 
                onClick={() => onMove(story.id, status === 'Done' ? 'Doing' : 'Todo')}
                className="flex-1 py-1.5 text-xs font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 rounded border border-gray-200"
              >
                Prev
              </button>
            )}
            {status !== 'Done' && (
              <button 
                onClick={() => onMove(story.id, status === 'Todo' ? 'Doing' : 'Done')}
                className="flex-1 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded shadow-sm"
              >
                Next
              </button>
            )}
          </div>
        </div>
      ))}
      {stories.length === 0 && (
        <div className="h-24 border-2 border-dashed border-gray-200 rounded-lg flex items-center justify-center text-gray-400 text-sm">
          {t.noItems}
        </div>
      )}
    </div>
  </div>
);

export const SprintBoard: React.FC<SprintBoardProps> = ({ stories, sprint, t, onStatusChange, onCompleteSprint, onConfirmDay, onRestoreDay, onViewHistory }) => {
  const [selectedDay, setSelectedDay] = useState<number>(sprint?.currentDay || 1);
  const [confirmSuccess, setConfirmSuccess] = useState(false);

  if (!sprint) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-50">
        <div className="text-center max-w-md p-8 bg-white rounded-xl shadow border border-gray-200">
          <AlertCircle className="w-12 h-12 text-yellow-500 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-gray-900 mb-2">{t.noActiveSprintTitle}</h3>
          <p className="text-gray-600">{t.noActiveSprintDesc}</p>
        </div>
      </div>
    );
  }

  const todo = stories.filter(s => s.status === 'Todo');
  const doing = stories.filter(s => s.status === 'Doing');
  const done = stories.filter(s => s.status === 'Done');

  const progress = done.length / stories.length * 100 || 0;
  
  // Calculate current remaining points
  const currentCompletedPoints = done.reduce((sum, s) => sum + s.effort, 0);
  const currentRemainingPoints = sprint.totalPoints - currentCompletedPoints;

  const handleConfirmDay = () => {
    onConfirmDay(sprint.id, selectedDay);
    setConfirmSuccess(true);
    setTimeout(() => setConfirmSuccess(false), 2000);
  };

  const handleRestore = (day: number) => {
    if (window.confirm(t.restoreConfirm)) {
      onRestoreDay(sprint.id, day);
      setSelectedDay(day);
    }
  }

  const dayOptions = Array.from({ length: sprint.duration || 5 }, (_, i) => i + 1);

  // Check if current selected day is already confirmed in history
  const isDayConfirmed = sprint.burndownHistory?.some(h => h.day === selectedDay);

  return (
    <div className="flex flex-col h-full overflow-hidden bg-white">
      <div className="p-6 border-b border-gray-200 bg-white z-10 flex flex-col gap-4">
        {/* Top Header Row */}
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{sprint.name}</h2>
            <div className="flex items-center gap-4 mt-1">
               <span className="text-sm text-gray-500">{t.sprintGoal}: <span className="text-gray-900 font-medium">{sprint.goal}</span></span>
               <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">{t.active}</span>
            </div>
          </div>
          <div className="flex items-center gap-6">
             <div className="text-right">
               <div className="text-xs text-gray-500 font-medium uppercase mb-1">{t.sprintProgress}</div>
               <div className="w-48 h-2 bg-gray-100 rounded-full overflow-hidden">
                 <div className="h-full bg-green-500 transition-all duration-500" style={{ width: `${progress}%` }}></div>
               </div>
             </div>
             <button 
               onClick={onCompleteSprint}
               className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors text-sm font-medium"
             >
               {t.completeSprint}
             </button>
          </div>
        </div>

        {/* Day Management Row */}
        <div className="flex items-center gap-6 p-4 bg-gray-50 rounded-xl border border-gray-200">
           <div className="flex items-center gap-3">
             <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
               <CalendarCheck size={18} />
             </div>
             <div className="flex flex-col">
               <span className="text-xs font-bold text-gray-500 uppercase">{t.selectDay}</span>
               <div className="flex items-start gap-2 mt-1">
                 {dayOptions.map(d => {
                    const isConfirmed = sprint.burndownHistory?.some(h => h.day === d);
                    return (
                      <div key={d} className="flex flex-col items-center gap-1">
                        <button
                          onClick={() => setSelectedDay(d)}
                          className={`w-8 h-8 text-sm font-bold rounded-full transition-all flex items-center justify-center relative
                            ${selectedDay === d 
                              ? 'bg-blue-600 text-white shadow-md scale-110' 
                              : isConfirmed 
                                ? 'bg-green-100 text-green-700 border border-green-200' 
                                : 'bg-white text-gray-500 border border-gray-300 hover:border-blue-400'
                            }`}
                        >
                          {d}
                          {isConfirmed && selectedDay !== d && (
                            <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-white"></div>
                          )}
                        </button>
                        {isConfirmed && (
                           <button 
                             onClick={() => handleRestore(d)}
                             className="text-gray-300 hover:text-red-500 transition-colors p-0.5"
                             title={t.restoreToDay}
                           >
                              <RotateCcw size={10} />
                           </button>
                        )}
                      </div>
                    );
                 })}
               </div>
             </div>
           </div>

           <div className="h-10 w-px bg-gray-300" />

           <div className="flex items-center gap-6 flex-1">
              <div className="flex flex-col">
                 <span className="text-xs font-bold text-gray-500 uppercase">{t.currentRemaining}</span>
                 <span className="text-lg font-bold text-gray-900 font-mono">{currentRemainingPoints} {t.pts}</span>
              </div>

              <div className="flex-1 flex justify-end">
                <button 
                  onClick={handleConfirmDay}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-bold transition-all shadow-sm
                    ${confirmSuccess 
                       ? 'bg-green-600 text-white hover:bg-green-700' 
                       : isDayConfirmed
                         ? 'bg-white border-2 border-blue-600 text-blue-600 hover:bg-blue-50'
                         : 'bg-blue-600 text-white hover:bg-blue-700'
                    }
                  `}
                >
                  {confirmSuccess ? <Check size={18} /> : (isDayConfirmed ? <Check size={18} /> : <Info size={18} />)}
                  {confirmSuccess ? t.dayUpdated : (isDayConfirmed ? `${t.updateBurndown} (${t.day} ${selectedDay})` : `${t.confirmDay} ${selectedDay}`)}
                </button>
              </div>
           </div>
        </div>
      </div>

      <div className="flex-1 p-6 overflow-hidden">
        <div className="flex gap-6 h-full">
          <Column 
            title={t.todo} 
            status="Todo" 
            stories={todo} 
            color="bg-red-50"
            t={t}
            onMove={onStatusChange} 
            onViewHistory={onViewHistory}
          />
          <Column 
            title={t.doing} 
            status="Doing" 
            stories={doing} 
            color="bg-yellow-50"
            t={t}
            onMove={onStatusChange} 
            onViewHistory={onViewHistory}
          />
          <Column 
            title={t.done} 
            status="Done" 
            stories={done} 
            color="bg-green-50"
            t={t}
            onMove={onStatusChange} 
            onViewHistory={onViewHistory}
          />
        </div>
      </div>
    </div>
  );
};
