import React from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, LabelList, ReferenceLine
} from 'recharts';
import { Sprint } from '../types';
import { CloudRain, TrendingUp, CheckCircle, Zap, CalendarClock } from 'lucide-react';

interface DashboardProps {
  sprints: Sprint[];
  currentSprint: Sprint | null;
  velocityHistory: { name: string; points: number; value: number }[];
  t: any;
}

export const Dashboard: React.FC<DashboardProps> = ({ sprints, currentSprint, velocityHistory, t }) => {
  // Calculate Yesterday's Weather (Rolling Average of last 3 sprints)
  const last3Sprints = velocityHistory.slice(-3);
  
  const weatherVelocity = last3Sprints.length 
    ? Math.round(last3Sprints.reduce((acc, curr) => acc + curr.points, 0) / last3Sprints.length)
    : 0;

  const weatherValue = last3Sprints.length 
    ? Math.round(last3Sprints.reduce((acc, curr) => acc + curr.value, 0) / last3Sprints.length)
    : 0;

  const totalValueDelivered = sprints.reduce((acc, s) => acc + (s.completedValue || 0), 0);

  // --- BURNDOWN & PROJECTION LOGIC ---
  const sprintDuration = currentSprint?.duration || 5; 
  const totalPoints = currentSprint?.totalPoints || 0;
  
  // Current status for KPI cards only
  const currentCompleted = currentSprint?.completedPoints || 0;
  
  // Build Chart Data from Manual History
  const history = currentSprint?.burndownHistory || [];
  
  // Find the last recorded day
  let lastRecordedDay = 0;
  let lastRecordedPoints = totalPoints;

  if (history.length > 0) {
    const last = history[history.length - 1];
    lastRecordedDay = last.day;
    lastRecordedPoints = last.remainingPoints;
  } else {
    lastRecordedPoints = totalPoints;
  }

  // Calculate Burn Rate
  let burnRate = 0; // Points per day
  if (lastRecordedDay > 0) {
     const burned = totalPoints - lastRecordedPoints;
     burnRate = burned / lastRecordedDay;
  }

  // Estimated Days Remaining
  const estimatedRemainingDays = burnRate > 0 ? lastRecordedPoints / burnRate : 0;
  const projectedTotalDays = Math.ceil(lastRecordedDay + estimatedRemainingDays);
  
  const chartLength = Math.max(sprintDuration, projectedTotalDays);

  const burndownData = Array.from({ length: chartLength + 1 }).map((_, i) => {
    // 1. Ideal Line
    let ideal = null;
    if (i <= sprintDuration) {
      ideal = Math.max(0, totalPoints - (totalPoints / sprintDuration) * i);
    }

    // 2. Actual Line
    let actual = null;
    const historyEntry = history.find(h => h.day === i);
    
    if (i === 0) {
      if (historyEntry) actual = historyEntry.remainingPoints;
      else actual = totalPoints;
    } else {
      if (historyEntry) actual = historyEntry.remainingPoints;
    }

    // 3. Projection Line
    let projected = null;
    if (lastRecordedDay > 0 && i >= lastRecordedDay) {
        if (i === lastRecordedDay) {
            projected = lastRecordedPoints;
        } else {
            const val = lastRecordedPoints - (burnRate * (i - lastRecordedDay));
            projected = Math.max(0, val);
            const prevVal = lastRecordedPoints - (burnRate * (i - 1 - lastRecordedDay));
            if (prevVal <= 0) projected = null;
        }
    }

    return {
      day: i,
      name: `${t.day} ${i}`,
      ideal: ideal !== null ? Math.round(ideal) : null,
      actual: actual !== null ? Math.round(actual) : null,
      projected: projected !== null ? Math.round(projected) : null
    };
  });

  const isDelayed = projectedTotalDays > sprintDuration;

  return (
    <div className="p-8 h-full overflow-y-auto bg-gray-50">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">{t.dashboard}</h2>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
              <CloudRain size={20} />
            </div>
            <span className="text-sm font-medium text-gray-500">{t.yesterdaysWeather}</span>
          </div>
          <div className="flex gap-6">
             <div>
                <div className="text-3xl font-bold text-gray-900">{weatherVelocity} <span className="text-sm font-normal text-gray-400">{t.pts}</span></div>
                <div className="text-xs text-gray-400 mt-1">{t.points}</div>
             </div>
             <div className="w-px bg-gray-100 h-10"></div>
             <div>
                <div className="text-3xl font-bold text-gray-900">{weatherValue}</div>
                <div className="text-xs text-gray-400 mt-1">{t.value}</div>
             </div>
          </div>
          <p className="text-xs text-gray-400 mt-3">{t.rollingAvg}</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-purple-100 text-purple-600 rounded-lg">
              <Zap size={20} />
            </div>
            <span className="text-sm font-medium text-gray-500">{t.currentVelocity}</span>
          </div>
          <div className="text-3xl font-bold text-gray-900">
            {currentCompleted} 
            <span className="text-lg text-gray-400 font-normal"> / {totalPoints}</span>
          </div>
          <p className="text-xs text-gray-400 mt-1">{t.activeSprintPoints}</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-green-100 text-green-600 rounded-lg">
              <CheckCircle size={20} />
            </div>
            <span className="text-sm font-medium text-gray-500">{t.completionRate}</span>
          </div>
          <div className="text-3xl font-bold text-gray-900">
             {totalPoints > 0 
               ? Math.round((currentCompleted / totalPoints) * 100) 
               : 0}%
          </div>
          <p className="text-xs text-gray-400 mt-1">{t.deliveredOnTime}</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-amber-100 text-amber-600 rounded-lg">
              <TrendingUp size={20} />
            </div>
            <span className="text-sm font-medium text-gray-500">{t.valueDelivered}</span>
          </div>
          <div className="text-3xl font-bold text-gray-900">{totalValueDelivered}</div>
          <p className="text-xs text-gray-400 mt-1">{t.totalPriorityScore}</p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Velocity Chart */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 h-96">
          <h3 className="font-bold text-gray-800 mb-4">{t.sprintVelocityHistory}</h3>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={velocityHistory} margin={{ top: 30, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#6b7280', fontSize: 12}} dy={10} />
              <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{fill: '#3b82f6', fontSize: 12}} />
              <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{fill: '#10b981', fontSize: 12}} />
              <Tooltip 
                cursor={{fill: '#f9fafb'}}
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
              />
              <Legend />
              <Bar yAxisId="left" dataKey="points" name={t.points} fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={20}>
                <LabelList dataKey="points" position="top" fill="#3b82f6" fontSize={12} formatter={(v:any) => v > 0 ? v : ''} />
              </Bar>
              <Bar yAxisId="right" dataKey="value" name={t.value} fill="#10b981" radius={[4, 4, 0, 0]} barSize={20}>
                <LabelList dataKey="value" position="top" fill="#10b981" fontSize={12} formatter={(v:any) => v > 0 ? v : ''} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Burndown Chart */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 h-96 flex flex-col">
          <div className="flex justify-between items-start mb-2">
             <div>
               <h3 className="font-bold text-gray-800">{t.currentSprintBurndown}</h3>
               {currentSprint && (
                 <div className="flex gap-3 mt-1 text-xs">
                    <span className="bg-gray-100 px-2 py-0.5 rounded text-gray-600">
                      {t.sprintDay}: <b>{currentSprint.currentDay}</b> / {sprintDuration}
                    </span>
                    <span className={`px-2 py-0.5 rounded font-medium ${isDelayed ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                      {isDelayed ? t.delayed : t.onTrack}
                    </span>
                 </div>
               )}
             </div>
             {currentSprint && isDelayed && (
               <div className="text-right">
                  <div className="text-[10px] text-gray-500 uppercase">{t.estimatedCompletion}</div>
                  <div className="text-sm font-bold text-gray-900 flex items-center justify-end gap-1">
                    <CalendarClock size={14} className="text-red-500"/>
                    <span>Day {projectedTotalDays}</span>
                  </div>
               </div>
             )}
          </div>

          {currentSprint ? (
            <div className="flex-1 min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={burndownData} margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fill: '#6b7280', fontSize: 12}} dy={10} type="number" domain={[0, 'dataMax']} ticks={burndownData.map(d => d.day)}/>
                  <YAxis axisLine={false} tickLine={false} tick={{fill: '#6b7280', fontSize: 12}} domain={[0, 'dataMax + 5']} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }} labelFormatter={(v) => `${t.day} ${v}`} />
                  <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px' }} />
                  
                  {/* Ideal Line */}
                  <Line type="linear" dataKey="ideal" name={t.idealRemaining} stroke="#e5e7eb" strokeDasharray="3 3" strokeWidth={2} dot={false} connectNulls={false} />
                  
                  {/* Actual Line (Solid) */}
                  <Line type="linear" dataKey="actual" name={t.actualRemaining} stroke="#3b82f6" strokeWidth={3} dot={{ r: 4, fill: '#3b82f6', strokeWidth: 2, stroke: '#fff' }} connectNulls={false} />
                  
                  {/* Projected Line (Dashed) */}
                  <Line type="linear" dataKey="projected" name={t.projectedRemaining} stroke="#f59e0b" strokeDasharray="5 5" strokeWidth={2} dot={false} connectNulls={true} />
                </LineChart>
              </ResponsiveContainer>
              <div className="text-center text-[10px] text-gray-400 mt-2">{t.projectionNote}</div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400 text-sm">
              {t.noActiveSprintTitle}
            </div>
          )}
        </div>

      </div>
    </div>
  );
};