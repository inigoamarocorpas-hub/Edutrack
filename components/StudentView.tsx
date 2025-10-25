
import React, { useState, useEffect, useCallback } from 'react';
import { OrienteeringEvent, Student, PathPoint } from '../types';
import { EventMap } from './EventMap';
import { Chat } from './Chat';
import { FlagIcon, RunnerIcon } from './icons';

interface StudentViewProps {
  events: OrienteeringEvent[];
  updateEvent: (event: OrienteeringEvent) => void;
}

// Dummy function for geolocation transformation. In a real app, this would be a complex calculation.
const transformGpsToMapPoint = (lat: number, lon: number): PathPoint['gps'] => {
  // In a real application, you would use the calibration points to transform GPS to map coordinates.
  // For this simulation, we'll just return a random-ish point and store the GPS.
  console.log(`Received GPS: ${lat}, ${lon}. Transformation logic needed.`);
  return { lat, lon };
};

export const StudentView: React.FC<StudentViewProps> = ({ events, updateEvent }) => {
  const [eventCodeInput, setEventCodeInput] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<OrienteeringEvent | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [watchId, setWatchId] = useState<number | null>(null);

  const currentStudent = selectedEvent?.students.find(s => s.id === selectedStudentId);

  const handleJoinEvent = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const event = events.find(ev => ev.id.toLowerCase() === eventCodeInput.toLowerCase().trim());
    if (event) {
      setSelectedEvent(event);
    } else {
      setError('Event not found. Please check the code and try again.');
    }
  };

  const handleSelectStudent = (studentId: string) => {
    setSelectedStudentId(studentId);
  };

  const handleLeaveEvent = () => {
    if (watchId) {
      navigator.geolocation.clearWatch(watchId);
      setWatchId(null);
    }
    setSelectedEvent(null);
    setSelectedStudentId(null);
    setEventCodeInput('');
    setError('');
  };

  const updateStudent = useCallback((studentUpdater: (student: Student) => Student) => {
    if (!selectedEvent || !selectedStudentId) return;

    const updatedStudents = selectedEvent.students.map(s =>
      s.id === selectedStudentId ? studentUpdater(s) : s
    );

    updateEvent({ ...selectedEvent, students: updatedStudents });
  }, [selectedEvent, selectedStudentId, updateEvent]);


  const handleStart = () => {
    updateStudent(s => ({
      ...s,
      status: 'Running',
      startTime: Date.now(),
      path: [{ ...s.currentPosition, timestamp: Date.now() }],
    }));
  };

  const handleFinish = () => {
    if (watchId) {
        navigator.geolocation.clearWatch(watchId);
        setWatchId(null);
    }
    updateStudent(s => ({
      ...s,
      status: 'Finished',
      finishTime: Date.now(),
    }));
  };

  useEffect(() => {
    if (currentStudent?.status === 'Running' && !watchId) {
      if ('geolocation' in navigator) {
        const id = navigator.geolocation.watchPosition(
          (position) => {
            const { latitude, longitude } = position.coords;
            const gpsData = transformGpsToMapPoint(latitude, longitude);

            updateStudent(student => {
              // This is a placeholder for real GPS to map coordinate transformation
              const newPosition = {
                x: Math.max(0, Math.min(100, student.currentPosition.x + (Math.random() - 0.5) * 1.5)),
                y: Math.max(0, Math.min(100, student.currentPosition.y + (Math.random() - 0.5) * 1.5)),
              };
              const newPathPoint: PathPoint = { ...newPosition, timestamp: Date.now(), gps: gpsData };
              
              return {
                ...student,
                currentPosition: newPosition,
                path: [...student.path, newPathPoint],
              };
            });
          },
          (err) => {
            console.error('Geolocation error:', err);
            setError(`Geolocation error: ${err.message}`);
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
        setWatchId(id);
      } else {
        setError("Geolocation is not available on this device.");
      }
    } else if (currentStudent?.status !== 'Running' && watchId) {
      navigator.geolocation.clearWatch(watchId);
      setWatchId(null);
    }

    // Cleanup on unmount or when student changes
    return () => {
      if (watchId) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [currentStudent?.status, watchId, updateStudent]);


  const handleSendMessage = (text: string) => {
    if (!selectedEvent || !currentStudent) return;
    const newMessage = {
      id: `msg-${Date.now()}`,
      senderId: currentStudent.id,
      senderName: currentStudent.name,
      text,
      timestamp: Date.now(),
    };

    updateEvent({
      ...selectedEvent,
      messages: [...(selectedEvent.messages || []), newMessage]
    });
  };

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const seconds = (totalSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  };

  // Timer effect
  const [elapsedTime, setElapsedTime] = useState(0);
  // Fix: Refactored useEffect to correctly handle interval creation and cleanup, 
  // removing the incorrect NodeJS.Timeout type and preventing potential runtime errors.
  useEffect(() => {
      if (currentStudent?.status === 'Running' && currentStudent.startTime) {
          const interval = setInterval(() => {
              setElapsedTime(Date.now() - currentStudent.startTime!);
          }, 1000);
          return () => clearInterval(interval);
      } else if (currentStudent?.status === 'Finished' && currentStudent.startTime && currentStudent.finishTime) {
          setElapsedTime(currentStudent.finishTime - currentStudent.startTime);
      } else {
          setElapsedTime(0);
      }
  }, [currentStudent]);


  // RENDER LOGIC

  if (!selectedEvent) {
    return (
      <div className="max-w-md mx-auto mt-10 text-center">
        <h2 className="text-2xl font-bold mb-4">Join an Event</h2>
        <form onSubmit={handleJoinEvent} className="flex flex-col gap-4">
          <input
            type="text"
            value={eventCodeInput}
            onChange={(e) => setEventCodeInput(e.target.value)}
            placeholder="Enter Event Code"
            className="w-full text-center p-3 border-2 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 bg-slate-800 text-white border-sky-500 placeholder-gray-400"
            autoFocus
          />
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button type="submit" className="px-6 py-3 bg-sky-500 text-white rounded-md font-medium hover:bg-sky-600">
            Join
          </button>
        </form>
      </div>
    );
  }

  if (!selectedStudentId) {
    return (
      <div className="max-w-lg mx-auto mt-10 text-center">
        <h2 className="text-2xl font-bold mb-1">Welcome to <span className="text-sky-600">{selectedEvent.name}</span></h2>
        <p className="text-gray-600 mb-6">Please select your name to continue.</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {selectedEvent.students.map(student => (
            <button
              key={student.id}
              onClick={() => handleSelectStudent(student.id)}
              className="p-4 rounded-lg shadow-md font-semibold text-white transition-transform transform hover:scale-105"
              style={{ backgroundColor: student.color }}
            >
              {student.name}
            </button>
          ))}
        </div>
        <button onClick={handleLeaveEvent} className="mt-8 text-sm text-gray-500 hover:underline">
          Back to event selection
        </button>
      </div>
    );
  }

  if (currentStudent) {
    return (
      <div className="flex flex-col md:flex-row gap-6 h-[calc(100vh-100px)]">
        <div className="w-full md:w-3/4 flex flex-col gap-4">
          <div className="bg-white p-4 rounded-lg shadow-sm flex-grow flex flex-col">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">{selectedEvent.name} - {currentStudent.name}</h2>
            <div className="flex-grow relative">
                <EventMap event={selectedEvent} mode="student" selectedStudentIds={[currentStudent.id]} />
            </div>
          </div>
        </div>
        <div className="w-full md:w-1/4 flex flex-col gap-4">
          <div className="bg-white p-4 rounded-lg shadow-sm">
            <h3 className="text-lg font-bold mb-2">Controls</h3>
            <div className="flex items-center justify-between p-3 bg-gray-100 rounded-lg mb-4">
              <span className="font-semibold text-gray-700">Status:</span>
              <span className="font-bold text-lg" style={{ color: currentStudent.color }}>{currentStudent.status}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-100 rounded-lg mb-4">
                <span className="font-semibold text-gray-700">Time:</span>
                <span className="font-mono text-lg font-bold">{formatTime(elapsedTime)}</span>
            </div>
            <div className="flex flex-col gap-3">
              <button
                onClick={handleStart}
                disabled={currentStudent.status !== 'Not Started'}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-green-500 text-white rounded-md font-semibold hover:bg-green-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                <RunnerIcon className="w-5 h-5" /> Start Race
              </button>
              <button
                onClick={handleFinish}
                disabled={currentStudent.status !== 'Running'}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-red-500 text-white rounded-md font-semibold hover:bg-red-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                <FlagIcon className="w-5 h-5" /> Finish Race
              </button>
            </div>
            <button onClick={handleLeaveEvent} className="w-full text-center mt-6 text-sm text-gray-500 hover:underline">
                Leave Event
            </button>
          </div>
          <div className="bg-white rounded-lg shadow-sm overflow-hidden flex flex-col flex-grow">
            <h3 className="text-lg font-bold p-4 border-b flex-shrink-0">Chat with Teacher</h3>
            <div className="flex-grow overflow-hidden">
                <Chat 
                    messages={selectedEvent.messages || []}
                    currentUserId={currentStudent.id}
                    onSendMessage={handleSendMessage}
                    placeholder="Type a message..."
                    buttonText="Send"
                />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
