


import React, { useState, useEffect, useMemo, useRef } from 'react';
import { OrienteeringEvent, Student, StudentStatus, EventTemplate } from '../types';
import { EventCreator } from './EventCreator';
import { EventMap } from './EventMap';
import { PlayIcon, PauseIcon, ClockIcon, RunnerIcon, FlagIcon, PencilIcon, TrashIcon, CopyIcon, CheckIcon, ChartBarIcon } from './icons';
import { Chat } from './Chat';
import { EventStatistics } from './EventStatistics';

interface TeacherDashboardProps {
  events: OrienteeringEvent[];
  addEvent: (event: OrienteeringEvent) => void;
  updateEvent: (event: OrienteeringEvent) => void;
  templates: EventTemplate[];
  addTemplate: (template: Omit<EventTemplate, 'id'>) => void;
  renameTemplate: (templateId: string, newName: string) => void;
  deleteTemplate: (templateId: string) => void;
}

const StatusIndicator: React.FC<{ status: StudentStatus }> = ({ status }) => {
    const statusStyles: { [key in StudentStatus]: { dot: string; text: string } } = {
        'Not Started': { dot: 'bg-gray-400', text: 'text-gray-500' },
        'Running': { dot: 'bg-green-500 animate-pulse', text: 'text-green-600' },
        'Finished': { dot: 'bg-blue-500', text: 'text-blue-600' },
    };

    return (
        <span className={`w-2.5 h-2.5 rounded-full inline-block ${statusStyles[status].dot}`} title={status}></span>
    );
};

const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const seconds = (totalSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
};

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({ events, addEvent, updateEvent, templates, addTemplate, renameTemplate, deleteTemplate }) => {
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [replayProgress, setReplayProgress] = useState(0);
  const [viewMode, setViewMode] = useState<'live' | 'replay' | 'stats'>('live');
  const [isComparisonView, setIsComparisonView] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState(1);
  const [sidebarView, setSidebarView] = useState<'events' | 'templates'>('events');
  const [isCopied, setIsCopied] = useState(false);

  // State for template management
  const [showSaveTemplateModal, setShowSaveTemplateModal] = useState(false);
  const [templateNameInput, setTemplateNameInput] = useState('');
  const [renamingTemplate, setRenamingTemplate] = useState<EventTemplate | null>(null);
  const [deletingTemplate, setDeletingTemplate] = useState<EventTemplate | null>(null);


  const animationFrameId = useRef<number>();
  const lastFrameTime = useRef<number>();

  const selectedEvent = events.find(e => e.id === selectedEventId);

  // Effect to select the first event by default
  useEffect(() => {
    if (!selectedEventId && events.length > 0) {
      setSelectedEventId(events[0].id);
    }
  }, [events, selectedEventId]);
  
  // Effect to select all students when an event is selected
  useEffect(() => {
    if (selectedEvent) {
      setSelectedStudentIds(selectedEvent.students.map(s => s.id));
    } else {
      setSelectedStudentIds([]);
    }
  }, [selectedEvent]);
  
  const { eventStartTime, eventEndTime, totalDuration, hasFinishedStudents } = useMemo(() => {
    if (!selectedEvent) return { eventStartTime: 0, eventEndTime: 0, totalDuration: 0, hasFinishedStudents: false };
    
    const finishedStudents = selectedEvent.students.filter(s => s.status === 'Finished' && s.startTime && s.finishTime);
    if (finishedStudents.length === 0) return { eventStartTime: 0, eventEndTime: 0, totalDuration: 0, hasFinishedStudents: false };

    // FIX: Using Math.min/max with a spread operator was being incorrectly flagged by static analysis.
    // Switched to a reduce function, which is safe because the array is guaranteed to be non-empty.
    const startTime = finishedStudents.reduce((min, s) => Math.min(min, s.startTime!), finishedStudents[0].startTime!);
    const endTime = finishedStudents.reduce((max, s) => Math.max(max, s.finishTime!), finishedStudents[0].finishTime!);
    
    return { eventStartTime: startTime, eventEndTime: endTime, totalDuration: endTime - startTime, hasFinishedStudents: true };
  }, [selectedEvent]);

  const progressSummary = useMemo(() => {
    if (!selectedEvent) return { notStarted: 0, running: 0, finished: 0 };
    return selectedEvent.students.reduce((acc, student) => {
        if (student.status === 'Not Started') acc.notStarted++;
        else if (student.status === 'Running') acc.running++;
        else if (student.status === 'Finished') acc.finished++;
        return acc;
    }, { notStarted: 0, running: 0, finished: 0 });
  }, [selectedEvent]);

  // Live Simulation logic
  useEffect(() => {
    let simulationInterval: number;
    if (isSimulating && viewMode === 'live' && selectedEvent) {
      simulationInterval = window.setInterval(() => {
        const updatedEvent = { ...selectedEvent };
        updatedEvent.students = updatedEvent.students.map(student => {
          if (student.status !== 'Running') return student;
          
          const lastPoint = student.path[student.path.length - 1];
          if (lastPoint?.gps) return student;

          const currentPos = student.currentPosition;
          const newPosition = {
            x: Math.max(0, Math.min(100, currentPos.x + (Math.random() - 0.5) * 2)),
            y: Math.max(0, Math.min(100, currentPos.y + (Math.random() - 0.5) * 2)),
          };
          const newPathPoint = { ...newPosition, timestamp: Date.now() };

          return {
            ...student,
            currentPosition: newPosition,
            path: [...student.path, newPathPoint],
          };
        });
        updateEvent(updatedEvent);
      }, 1000);
    }
    return () => clearInterval(simulationInterval);
  }, [isSimulating, selectedEvent, updateEvent, viewMode]);

  // Replay animation logic
  useEffect(() => {
    const animateReplay = (timestamp: number) => {
        if (lastFrameTime.current === undefined) {
            lastFrameTime.current = timestamp;
        }
        const elapsed = timestamp - lastFrameTime.current;
        lastFrameTime.current = timestamp;

        if (totalDuration > 0) {
            const progressIncrement = (elapsed / totalDuration) * replaySpeed;
            setReplayProgress(prev => {
                const newProgress = prev + progressIncrement;
                if (newProgress >= 1) {
                    setIsSimulating(false);
                    return 1;
                }
                return newProgress;
            });
        }
        animationFrameId.current = requestAnimationFrame(animateReplay);
    };

    if (isSimulating && viewMode === 'replay') {
        lastFrameTime.current = undefined;
        animationFrameId.current = requestAnimationFrame(animateReplay);
    }

    return () => {
        if (animationFrameId.current) {
            cancelAnimationFrame(animationFrameId.current);
        }
    };
  }, [isSimulating, viewMode, totalDuration, replaySpeed]);


  const handleSelectStudent = (studentId: string) => {
    setSelectedStudentIds(prev =>
      prev.includes(studentId)
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleSaveEvent = (newEvent: OrienteeringEvent) => {
    addEvent(newEvent);
    setIsCreatingEvent(false);
    setSelectedEventId(newEvent.id);
  };

  const handleSaveAsTemplate = () => {
    if (!selectedEvent || !templateNameInput.trim()) {
        alert("Please enter a name for the template.");
        return;
    }
    const template: Omit<EventTemplate, 'id'> = {
        name: templateNameInput.trim(),
        mapImageUrl: selectedEvent.mapImageUrl,
        students: selectedEvent.students.map(s => ({ name: s.name })),
        calibrationPoints: selectedEvent.calibrationPoints,
    };
    addTemplate(template);
    setShowSaveTemplateModal(false);
    setTemplateNameInput('');
  };

  const handleRenameTemplate = () => {
      if (!renamingTemplate || !templateNameInput.trim()) return;
      renameTemplate(renamingTemplate.id, templateNameInput.trim());
      setRenamingTemplate(null);
      setTemplateNameInput('');
  };

  const handleDeleteTemplate = () => {
      if (!deletingTemplate) return;
      deleteTemplate(deletingTemplate.id);
      setDeletingTemplate(null);
  };


  const toggleSimulation = () => {
    if (viewMode === 'replay' && !isSimulating && replayProgress >= 1) {
        setReplayProgress(0);
    }
    setIsSimulating(!isSimulating);
  }

  const handleBroadcast = (text: string) => {
    if (!selectedEvent) return;

    const newMessage = {
        id: `msg-${Date.now()}`,
        senderId: 'teacher',
        senderName: 'Teacher',
        text,
        timestamp: Date.now(),
    };

    const updatedEvent = {
        ...selectedEvent,
        messages: [...(selectedEvent.messages || []), newMessage]
    };
    updateEvent(updatedEvent);
  };
  
  const handleViewModeChange = (mode: 'live' | 'replay' | 'stats') => {
      setIsSimulating(false);
      if (mode !== 'replay') {
          setIsComparisonView(false);
      }
      if (mode !== 'live' && viewMode === 'live') {
          // If switching away from live, ensure simulation stops
          setIsSimulating(false);
      }
      setReplayProgress(0);
      setViewMode(mode);
  }

  const handleCopyEventCode = () => {
    if (!selectedEvent) return;
    navigator.clipboard.writeText(selectedEvent.id).then(() => {
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    }).catch(err => {
        console.error('Failed to copy text: ', err);
    });
  };

  const selectedStudentsForCompare = useMemo(() => {
      if (!selectedEvent) return [];
      return selectedEvent.students.filter(s => selectedStudentIds.includes(s.id));
  }, [selectedEvent, selectedStudentIds]);

  return (
    <div className="flex flex-col md:flex-row gap-6 h-[calc(100vh-100px)]">
      {isCreatingEvent && (
        <EventCreator
          onSave={handleSaveEvent}
          onCancel={() => setIsCreatingEvent(false)}
          templates={templates}
        />
      )}

      {/* --- Modals --- */}
      {showSaveTemplateModal && selectedEvent && (
         <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-sm">
                <h3 className="text-lg font-bold mb-4">Save as Template</h3>
                <label htmlFor="template-name" className="block text-sm font-medium text-gray-700">Template Name</label>
                <input 
                    type="text" 
                    id="template-name"
                    value={templateNameInput} 
                    onChange={e => setTemplateNameInput(e.target.value)} 
                    placeholder="e.g., Forest Loop - 10 Controls" 
                    className="mt-1 w-full p-2 border border-gray-300 rounded-md"
                />
                <div className="mt-6 flex justify-end gap-3">
                    <button onClick={() => setShowSaveTemplateModal(false)} className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md text-sm font-medium hover:bg-gray-300">Cancel</button>
                    <button onClick={handleSaveAsTemplate} className="px-4 py-2 bg-sky-500 text-white rounded-md text-sm font-medium hover:bg-sky-600 disabled:bg-gray-400" disabled={!templateNameInput.trim()}>Save</button>
                </div>
            </div>
        </div>
      )}

      {renamingTemplate && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-sm">
                <h3 className="text-lg font-bold mb-4">Rename Template</h3>
                <label htmlFor="rename-template-name" className="block text-sm font-medium text-gray-700">New Name</label>
                <input 
                    type="text" 
                    id="rename-template-name"
                    value={templateNameInput} 
                    onChange={e => setTemplateNameInput(e.target.value)} 
                    className="mt-1 w-full p-2 border border-gray-300 rounded-md"
                />
                <div className="mt-6 flex justify-end gap-3">
                    <button onClick={() => setRenamingTemplate(null)} className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md text-sm font-medium hover:bg-gray-300">Cancel</button>
                    <button onClick={handleRenameTemplate} className="px-4 py-2 bg-sky-500 text-white rounded-md text-sm font-medium hover:bg-sky-600 disabled:bg-gray-400" disabled={!templateNameInput.trim()}>Rename</button>
                </div>
            </div>
        </div>
      )}

      {deletingTemplate && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-sm">
                <h3 className="text-lg font-bold mb-4">Delete Template</h3>
                <p className="text-sm text-gray-600">Are you sure you want to delete the template "{deletingTemplate.name}"? This action cannot be undone.</p>
                <div className="mt-6 flex justify-end gap-3">
                    <button onClick={() => setDeletingTemplate(null)} className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md text-sm font-medium hover:bg-gray-300">Cancel</button>
                    <button onClick={handleDeleteTemplate} className="px-4 py-2 bg-red-600 text-white rounded-md text-sm font-medium hover:bg-red-700">Delete</button>
                </div>
            </div>
        </div>
      )}


      {/* Sidebar */}
      <div className="w-full md:w-1/4 bg-white p-4 rounded-lg shadow-sm flex flex-col">
        <div className="flex-shrink-0">
            <div className="flex border-b mb-4">
                <button onClick={() => setSidebarView('events')} className={`flex-1 text-center py-2 font-semibold text-sm ${sidebarView === 'events' ? 'border-b-2 border-sky-500 text-sky-600' : 'text-gray-500 hover:text-sky-500'}`}>Events</button>
                <button onClick={() => setSidebarView('templates')} className={`flex-1 text-center py-2 font-semibold text-sm ${sidebarView === 'templates' ? 'border-b-2 border-sky-500 text-sky-600' : 'text-gray-500 hover:text-sky-500'}`}>Templates</button>
            </div>
             {sidebarView === 'events' && (
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-lg font-bold">Events</h2>
                    <button onClick={() => setIsCreatingEvent(true)} className="px-4 py-2 bg-sky-500 text-white rounded-md hover:bg-sky-600 text-sm font-semibold shadow-sm">
                        New Event
                    </button>
                </div>
             )}
             {sidebarView === 'templates' && (
                <div className="flex justify-between items-center mb-4">
                     <h2 className="text-lg font-bold">Templates</h2>
                </div>
             )}
        </div>
        <div className="flex-grow overflow-y-auto -mr-2 pr-2">
            {sidebarView === 'events' && (
                <ul className="space-y-1">
                {events.map(event => (
                    <li
                    key={event.id}
                    onClick={() => setSelectedEventId(event.id)}
                    className={`p-2 rounded-md cursor-pointer font-medium ${
                        selectedEventId === event.id ? 'bg-sky-100 text-sky-800' : 'text-gray-600 hover:bg-gray-100'
                    }`}
                    >
                    {event.name}
                    <span className="text-xs text-gray-500 ml-2">({event.students.length} students)</span>
                    </li>
                ))}
                {events.length === 0 && <p className="text-gray-500 text-sm mt-4 text-center p-4">No events created yet. Click 'New Event' to start.</p>}
                </ul>
            )}
            {sidebarView === 'templates' && (
                <ul className="space-y-1">
                    {templates.map(template => (
                        <li key={template.id} className="p-2 rounded-md hover:bg-gray-100 flex justify-between items-center group">
                            <span className="text-sm font-medium text-gray-700">{template.name}</span>
                            <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => { setTemplateNameInput(template.name); setRenamingTemplate(template); }} className="text-gray-500 hover:text-sky-600" title="Rename Template"><PencilIcon className="w-4 h-4" /></button>
                                <button onClick={() => setDeletingTemplate(template)} className="text-gray-500 hover:text-red-600" title="Delete Template"><TrashIcon className="w-4 h-4" /></button>
                            </div>
                        </li>
                    ))}
                    {templates.length === 0 && <p className="text-gray-500 text-sm mt-4 text-center p-4">No templates saved yet.</p>}
                </ul>
            )}
        </div>
      </div>

      {/* Main Content */}
      <div className="w-full md:w-3/4 flex flex-col gap-6">
        {selectedEvent ? (
          <>
            <div className="bg-white p-4 rounded-lg shadow-sm flex-grow flex flex-col">
              <div className="flex justify-between items-start mb-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">{selectedEvent.name}</h2>
                    <div className="flex items-center gap-2 mt-1">
                        <p className="text-sm text-gray-500">Event Code: <span className="font-mono bg-gray-100 px-2 py-1 rounded-md">{selectedEvent.id}</span></p>
                        <button
                            onClick={handleCopyEventCode}
                            className="p-1 rounded-full hover:bg-gray-200 transition-colors"
                            title={isCopied ? "Copied!" : "Copy code"}
                            aria-label={isCopied ? "Event code copied" : "Copy event code"}
                        >
                            {isCopied ? (
                                <CheckIcon className="w-5 h-5 text-green-500" />
                            ) : (
                                <CopyIcon className="w-5 h-5 text-gray-500" />
                            )}
                        </button>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button onClick={() => { setTemplateNameInput(selectedEvent.name); setShowSaveTemplateModal(true); }} className="px-3 py-1.5 text-sm bg-white border border-gray-300 hover:bg-gray-100 rounded-md font-medium text-gray-700">
                        Save as template
                    </button>
                    <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-full">
                        <button className={`px-3 py-1 text-sm rounded-full font-semibold ${viewMode === 'live' ? 'bg-white shadow' : 'text-gray-600 hover:bg-gray-200'}`} onClick={() => handleViewModeChange('live')}>Live</button>
                        <button className={`px-3 py-1 text-sm rounded-full font-semibold ${viewMode === 'replay' ? 'bg-white shadow' : 'text-gray-600 hover:bg-gray-200'}`} onClick={() => handleViewModeChange('replay')}>Replay</button>
                        <button 
                          className={`px-3 py-1 text-sm rounded-full font-semibold disabled:opacity-50 disabled:cursor-not-allowed ${viewMode === 'stats' ? 'bg-white shadow' : 'text-gray-600 hover:bg-gray-200'}`} 
                          onClick={() => handleViewModeChange('stats')}
                          disabled={!hasFinishedStudents}
                          title={!hasFinishedStudents ? "Statistics available after students finish" : "View Event Statistics"}
                        >
                          Stats
                        </button>
                    </div>
                     {viewMode === 'replay' && (
                        <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-full">
                            <button onClick={() => setIsComparisonView(false)} className={`px-3 py-1 text-sm rounded-full font-semibold ${!isComparisonView ? 'bg-white shadow' : 'text-gray-600 hover:bg-gray-200'}`}>
                                Overlay
                            </button>
                            <button
                                onClick={() => setIsComparisonView(true)}
                                disabled={selectedStudentIds.length < 2}
                                className={`px-3 py-1 text-sm rounded-full font-semibold ${isComparisonView ? 'bg-white shadow' : 'text-gray-600 hover:bg-gray-200'} disabled:opacity-50 disabled:cursor-not-allowed`}
                                title={selectedStudentIds.length < 2 ? "Select at least 2 students to compare" : ""}
                            >
                                Compare
                            </button>
                        </div>
                    )}
                    {viewMode !== 'stats' && (
                      <button onClick={toggleSimulation} className="p-2 rounded-full bg-gray-100 hover:bg-gray-200" disabled={viewMode === 'replay' && totalDuration <= 0}>
                          {isSimulating ? <PauseIcon className="w-6 h-6 text-gray-700" /> : <PlayIcon className="w-6 h-6 text-gray-700" />}
                      </button>
                    )}
                </div>
              </div>
              
                <div className="mb-4 p-3 border rounded-lg bg-gray-50">
                    <div className="grid grid-cols-3 gap-4 text-center">
                        <div className="p-2 rounded-lg">
                            <div className="flex items-center justify-center gap-2">
                                <ClockIcon className="w-5 h-5 text-gray-500" />
                                <span className="text-2xl font-bold text-gray-700">{progressSummary.notStarted}</span>
                            </div>
                            <p className="text-xs text-gray-500 font-medium tracking-wide uppercase">Not Started</p>
                        </div>
                        <div className="p-2 rounded-lg">
                             <div className="flex items-center justify-center gap-2">
                                <RunnerIcon className="w-5 h-5 text-green-600" />
                                <span className="text-2xl font-bold text-green-700">{progressSummary.running}</span>
                            </div>
                            <p className="text-xs text-green-600 font-medium tracking-wide uppercase">Running</p>
                        </div>
                        <div className="p-2 rounded-lg">
                             <div className="flex items-center justify-center gap-2">
                                <FlagIcon className="w-5 h-5 text-blue-600" />
                                <span className="text-2xl font-bold text-blue-700">{progressSummary.finished}</span>
                            </div>
                            <p className="text-xs text-blue-600 font-medium tracking-wide uppercase">Finished</p>
                        </div>
                    </div>
                </div>

              {viewMode === 'replay' && (
                <div className="mb-4">
                    <div className="flex items-center gap-4 mb-2">
                        <div className="flex-grow">
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.001"
                                value={replayProgress}
                                onChange={(e) => setReplayProgress(parseFloat(e.target.value))}
                                className="w-full"
                                disabled={isSimulating || totalDuration <= 0}
                            />
                            <div className="flex justify-between text-xs font-mono text-gray-500">
                                <span>{formatTime(totalDuration * replayProgress)}</span>
                                <span>{formatTime(totalDuration)}</span>
                            </div>
                        </div>
                        <div className="flex items-center border border-gray-200 rounded-lg">
                            {[1, 2, 5, 10].map(speed => (
                                <button key={speed} onClick={() => setReplaySpeed(speed)} className={`px-3 py-1 text-sm font-semibold ${replaySpeed === speed ? 'bg-sky-500 text-white' : 'hover:bg-gray-100 text-gray-700'} first:rounded-l-md last:rounded-r-md transition-colors`}>
                                    {speed}x
                                </button>
                            ))}
                        </div>
                    </div>
                     {totalDuration <= 0 && <p className="text-center text-sm text-gray-500">No finished student tracks to replay.</p>}
                </div>
              )}

              <div className="flex-grow relative">
                 {viewMode === 'replay' && isComparisonView ? (
                    <div className="absolute inset-0 grid grid-cols-1 md:grid-cols-2 gap-2 p-1 overflow-y-auto bg-gray-100 rounded-md">
                        {selectedStudentsForCompare.map(student => (
                            <div key={student.id} className="border rounded-lg p-2 bg-white shadow-sm flex flex-col">
                                <h4 className="font-bold text-center text-sm mb-1" style={{ color: student.color }}>{student.name}</h4>
                                <div className="flex-grow">
                                    <EventMap
                                        event={selectedEvent}
                                        mode="replay"
                                        selectedStudentIds={[student.id]}
                                        replayProgress={replayProgress}
                                        eventStartTime={eventStartTime}
                                        eventEndTime={eventEndTime}
                                    />
                                </div>
                            </div>
                        ))}
                        {selectedStudentsForCompare.length === 0 && (
                            <div className="col-span-full flex items-center justify-center h-full">
                                <p className="text-gray-500">Select students to compare their paths.</p>
                            </div>
                        )}
                    </div>
                 ) : viewMode === 'stats' ? (
                    <EventStatistics event={selectedEvent} />
                 ) : (
                    <EventMap 
                        event={selectedEvent} 
                        mode={viewMode} 
                        selectedStudentIds={selectedStudentIds} 
                        replayProgress={replayProgress} 
                        eventStartTime={eventStartTime}
                        eventEndTime={eventEndTime}
                    />
                 )}
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-h-[300px]">
              <div className="bg-white p-4 rounded-lg shadow-sm overflow-y-auto flex flex-col">
                <h3 className="text-lg font-bold mb-4 flex-shrink-0">Students ({selectedStudentIds.length} / {selectedEvent.students.length} selected)</h3>
                <div className="flex-grow overflow-y-auto -mr-2 pr-2">
                    <div className="flex flex-wrap gap-2">
                    {selectedEvent.students.map(student => (
                      <div
                        key={student.id}
                        onClick={() => handleSelectStudent(student.id)}
                        className={`px-3 py-1.5 rounded-full text-sm border-2 flex items-center gap-2 transition-all duration-200 cursor-pointer ${
                          selectedStudentIds.includes(student.id)
                            ? 'text-white shadow-md'
                            : 'bg-white text-gray-800'
                        }`}
                        style={{
                            backgroundColor: selectedStudentIds.includes(student.id) ? student.color : 'white',
                            borderColor: student.color,
                            transform: selectedStudentIds.includes(student.id) ? 'scale(1.05)' : 'scale(1)',
                        }}
                      >
                        <StatusIndicator status={student.status} />
                        <span className="font-medium">{student.name}</span>
                      </div>
                    ))}
                    {selectedEvent.students.length === 0 && <p className="text-gray-500 text-sm">No students have joined this event yet.</p>}
                    </div>
                </div>
              </div>
              <div className="bg-white rounded-lg shadow-sm overflow-hidden flex flex-col">
                <h3 className="text-lg font-bold p-4 border-b flex-shrink-0">Event Chat</h3>
                <div className="flex-grow overflow-hidden">
                    <Chat 
                        messages={selectedEvent.messages || []}
                        currentUserId="teacher"
                        onSendMessage={handleBroadcast}
                        placeholder="Broadcast a message..."
                        buttonText="Send"
                    />
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="bg-white p-6 rounded-lg shadow-sm flex items-center justify-center h-full">
            <p className="text-gray-500">{sidebarView === 'events' ? 'Select an event to view details or create a new one.' : 'Manage your event templates.'}</p>
          </div>
        )}
      </div>
    </div>
  );
};