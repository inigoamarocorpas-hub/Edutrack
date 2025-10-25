import React, { useState, useCallback } from 'react';
import { TeacherDashboard } from './components/TeacherDashboard';
import { StudentView } from './components/StudentView';
import { OrienteeringEvent, EventTemplate } from './types';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';

type View = 'home' | 'teacher' | 'student';

const TEACHER_PIN = '2024';

const App: React.FC = () => {
  const [view, setView] = useState<View>('home');
  const [events, setEvents] = useState<OrienteeringEvent[]>([]);
  const [templates, setTemplates] = useState<EventTemplate[]>([]);

  // State for PIN modal
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const addEvent = useCallback((newEvent: OrienteeringEvent) => {
    if (events.some(event => event.id === newEvent.id)) {
      throw new Error(`An event with code "${newEvent.id}" already exists.`);
    }
    setEvents(prevEvents => [...prevEvents, newEvent]);
  }, [events]);

  const updateEvent = useCallback((updatedEvent: OrienteeringEvent) => {
    setEvents(prevEvents =>
      prevEvents.map(event =>
        event.id === updatedEvent.id ? updatedEvent : event
      )
    );
  }, []);

  const addTemplate = useCallback((newTemplate: Omit<EventTemplate, 'id'>) => {
    setTemplates(prev => [
      ...prev,
      { ...newTemplate, id: `template-${Date.now()}` }
    ]);
  }, []);

  const renameTemplate = useCallback((templateId: string, newName: string) => {
    setTemplates(prev =>
      prev.map(t => (t.id === templateId ? { ...t, name: newName } : t))
    );
  }, []);

  const deleteTemplate = useCallback((templateId: string) => {
    setTemplates(prev => prev.filter(t => t.id !== templateId));
  }, []);

  const handleTeacherNavClick = () => {
    // If user is already authenticated this session, go straight to teacher view
    if (sessionStorage.getItem('isTeacherAuthenticated') === 'true') {
        setView('teacher');
    } else {
        // Otherwise, open the PIN modal
        setIsPinModalOpen(true);
    }
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput === TEACHER_PIN) {
        sessionStorage.setItem('isTeacherAuthenticated', 'true');
        setView('teacher');
        setIsPinModalOpen(false);
        setPinInput('');
        setPinError('');
    } else {
        setPinError('Incorrect PIN. Please try again.');
        setPinInput('');
    }
  };

  const renderContent = () => {
    switch (view) {
      case 'teacher':
        return <TeacherDashboard 
                  events={events} 
                  addEvent={addEvent} 
                  updateEvent={updateEvent} 
                  templates={templates} 
                  addTemplate={addTemplate}
                  renameTemplate={renameTemplate}
                  deleteTemplate={deleteTemplate} 
                />;
      case 'student':
        return <StudentView events={events} updateEvent={updateEvent} />;
      case 'home':
      default:
        return <HomePage setView={setView} />;
    }
  };

  return (
    <div className="min-h-screen text-gray-800">
      <Header setView={setView} onTeacherClick={handleTeacherNavClick} currentView={view} />
      <main className="p-4 sm:p-6 md:p-8">
        {renderContent()}
      </main>

      {isPinModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-sm text-center">
            <h3 className="text-xl font-bold mb-4">Teacher Access</h3>
            <p className="text-gray-600 mb-6">Please enter the PIN to continue.</p>
            <form onSubmit={handlePinSubmit}>
              <input 
                type="password"
                value={pinInput}
                onChange={(e) => {
                    setPinInput(e.target.value);
                    if(pinError) setPinError('');
                }}
                maxLength={4}
                className={`w-full text-center text-2xl tracking-[1em] p-3 border-2 rounded-md ${pinError ? 'border-red-500' : 'border-gray-300'} focus:outline-none focus:ring-2 focus:ring-sky-500`}
                autoFocus
              />
              {pinError && <p className="text-red-500 text-sm mt-2">{pinError}</p>}
              <div className="mt-6 flex justify-center gap-4">
                <button type="button" onClick={() => setIsPinModalOpen(false)} className="px-6 py-2 bg-gray-200 text-gray-800 rounded-md font-medium hover:bg-gray-300">
                  Cancel
                </button>
                <button type="submit" className="px-6 py-2 bg-sky-500 text-white rounded-md font-medium hover:bg-sky-600">
                  Enter
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;