import React from 'react';
import { OrienteeringEvent, Point, StudentStatus, PathPoint } from '../types';
import { RunnerIcon } from './icons';

interface EventMapProps {
  event: OrienteeringEvent;
  mode: 'live' | 'student' | 'replay';
  selectedStudentIds: string[];
  replayProgress?: number; // 0 to 1
  eventStartTime?: number;
  eventEndTime?: number;
}

const StudentMarker: React.FC<{ position: Point; color: string; name: string; status: StudentStatus; mode: EventMapProps['mode'] }> = ({ position, color, name, status, mode }) => (
    <div className="absolute transform -translate-x-1/2 -translate-y-1/2" style={{ left: `${position.x}%`, top: `${position.y}%`, transition: 'left 1s linear, top 1s linear'}}>
        <div className="relative flex items-center justify-center w-7 h-7">
            {/* Pulsing ring for active students to enhance live tracking visibility */}
            {status === 'Running' && mode === 'live' && (
                <div 
                    className="absolute w-full h-full rounded-full animate-pulse-ring" 
                    style={{ border: `3px solid ${color}` }}
                ></div>
            )}
             <RunnerIcon className="w-7 h-7 drop-shadow-lg relative" style={{ color }} />
        </div>
        <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-xs font-bold bg-white/80 px-1.5 py-0.5 rounded" style={{ color }}>{name}</span>
    </div>
);

// A drop shadow filter to make lines stand out
const SvgPathFilters = () => (
    <defs>
        <filter id="path-shadow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0.2" dy="0.2" stdDeviation="0.2" floodColor="#000000" floodOpacity="0.6" />
        </filter>
    </defs>
);

const PathLine: React.FC<{ path: Point[]; color: string; }> = ({ path, color }) => {
    if (path.length < 2) return null;
    const points = path.map(p => `${p.x},${p.y}`).join(' ');
    return (
        <polyline
            points={points}
            fill="none"
            stroke={color}
            strokeWidth="1"
            strokeLinejoin="round"
            strokeLinecap="round"
            style={{ filter: 'url(#path-shadow)' }}
        />
    );
};

export const EventMap: React.FC<EventMapProps> = ({ event, mode, selectedStudentIds, replayProgress = 1, eventStartTime = 0, eventEndTime = 0 }) => {
  const mapContainerRef = React.useRef<HTMLDivElement>(null);
  
  const getReplayPosition = (studentPath: PathPoint[], studentStartTime: number, studentFinishTime: number): Point => {
      const duration = eventEndTime - eventStartTime;
      const currentTime = eventStartTime + (duration * replayProgress);

      if (currentTime <= studentStartTime || studentPath.length < 1) {
          return studentPath[0] || { x: 50, y: 95 };
      }
      if (currentTime >= studentFinishTime) {
          return studentPath[studentPath.length - 1];
      }

      for (let i = 0; i < studentPath.length - 1; i++) {
          const p1 = studentPath[i];
          const p2 = studentPath[i + 1];
          if (currentTime >= p1.timestamp && currentTime <= p2.timestamp) {
              const segmentDuration = p2.timestamp - p1.timestamp;
              if (segmentDuration === 0) return p1; // Avoid division by zero
              
              const progressInSegment = (currentTime - p1.timestamp) / segmentDuration;
              const interpolatedX = p1.x + (p2.x - p1.x) * progressInSegment;
              const interpolatedY = p1.y + (p2.y - p1.y) * progressInSegment;
              return { x: interpolatedX, y: interpolatedY };
          }
      }
      return studentPath[studentPath.length - 1];
  };

  return (
    <div ref={mapContainerRef} className="relative w-full aspect-[4/3] bg-gray-200 rounded-lg overflow-hidden shadow-inner">
      {event.mapImageUrl ? (
        <img src={event.mapImageUrl} alt="Event Map" className="w-full h-full object-contain" />
      ) : (
        <div className="flex items-center justify-center h-full text-gray-500">No map uploaded</div>
      )}
      
      {/* Start Banner */}
       <div className="absolute transform -translate-x-1/2" style={{left: '50%', bottom: '1%'}}>
          <div className="bg-green-600 text-white font-bold text-sm px-4 py-1 rounded-full shadow-lg">START</div>
      </div>
      
      {/* SVG Overlay for Paths */}
      <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute top-0 left-0 pointer-events-none">
        <SvgPathFilters />
        {event.students
          .filter(s => selectedStudentIds.includes(s.id))
          .map(student => {
            const pathToShow = (mode === 'replay' || mode === 'student')
              ? student.path.slice(0, Math.ceil(student.path.length * replayProgress))
              : student.path;
            return <PathLine key={student.id} path={pathToShow} color={student.color} />;
        })}
      </svg>
      
      {/* Student Markers */}
      {event.students
        .filter(s => selectedStudentIds.includes(s.id))
        .map(student => {
            let position = student.currentPosition;
            if (mode === 'replay' && student.path.length > 0 && student.startTime && student.finishTime) {
                position = getReplayPosition(student.path, student.startTime, student.finishTime);
            }
            if (mode === 'student' && student.status === 'Finished' && student.path.length > 0) {
                 const replayIndex = Math.min(student.path.length - 1, Math.floor(student.path.length * replayProgress));
                 position = student.path[replayIndex] || student.currentPosition;
            }
            return <StudentMarker key={student.id} position={position} color={student.color} name={student.name} status={student.status} mode={mode} />;
      })}

    </div>
  );
};