import React, { useState, useRef, useEffect } from 'react';
import { OrienteeringEvent, Student, Point, CalibrationPoint, Geolocation, EventTemplate } from '../types';
import { STUDENT_COLORS } from '../constants';
import { SpinnerIcon, MapPinIcon } from './icons';
import { GoogleGenAI } from '@google/genai';


interface EventCreatorProps {
  onSave: (event: OrienteeringEvent) => void;
  onCancel: () => void;
  templates: EventTemplate[];
}

// Interface for the auto-saved draft
interface EventDraft {
  name: string;
  eventCode: string;
  mapImageUrl: string | null;
  studentsRaw: string;
  calibrationPoints: CalibrationPoint[];
}

const DRAFT_STORAGE_KEY = 'edutrack-event-creator-draft';

const CalibrationMarker: React.FC<{ point: Point; index: number }> = ({ point, index }) => (
    <div className="absolute transform -translate-x-1/2 -translate-y-1/2 pointer-events-none" style={{ left: `${point.x}%`, top: `${point.y}%`}}>
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-purple-600 drop-shadow-lg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-3-3v6" />
        </svg>
        <span className="absolute -top-5 left-1/2 -translate-x-1/2 bg-purple-600 text-white text-xs font-bold px-1.5 py-0.5 rounded-full">{index + 1}</span>
    </div>
);


export const EventCreator: React.FC<EventCreatorProps> = ({ onSave, onCancel, templates }) => {
  const [name, setName] = useState('');
  const [eventCode, setEventCode] = useState('');
  const [eventCodeError, setEventCodeError] = useState('');
  const [mapImageUrl, setMapImageUrl] = useState<string | null>(null);
  const [studentsRaw, setStudentsRaw] = useState('');
  const [calibrationPoints, setCalibrationPoints] = useState<CalibrationPoint[]>([]);
  const [draftToRestore, setDraftToRestore] = useState<EventDraft | null>(null);
  
  // State for map interaction and calibration
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panSensitivity, setPanSensitivity] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const isPanning = useRef(false);
  const currentPan = useRef({ x: 0, y: 0 });
  const panMovement = useRef({ x: 0, y: 0 });
  const mapContainerRef = useRef<HTMLDivElement>(null);
  
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [showCalibrationModal, setShowCalibrationModal] = useState(false);
  const [pendingMapPoint, setPendingMapPoint] = useState<Point | null>(null);
  const [pendingGps, setPendingGps] = useState<Partial<Geolocation>>({});
  const [gpsFetchStatus, setGpsFetchStatus] = useState<'idle' | 'fetching' | 'success' | 'error'>('idle');
  const [gpsFetchError, setGpsFetchError] = useState('');

  // State for Gemini location ideas
  const [locationIdeas, setLocationIdeas] = useState<string | null>(null);
  const [locationSources, setLocationSources] = useState<any[]>([]);
  const [isFetchingLocations, setIsFetchingLocations] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Effect to save draft to localStorage on change
  useEffect(() => {
    const draft: EventDraft = {
      name,
      eventCode,
      mapImageUrl,
      studentsRaw,
      calibrationPoints,
    };
    // Avoid saving a completely empty draft.
    if (name || eventCode || mapImageUrl || studentsRaw || calibrationPoints.length > 0) {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } else {
      // If user clears the form, remove the draft
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    }
  }, [name, eventCode, mapImageUrl, studentsRaw, calibrationPoints]);

  // Effect to check for a draft on component mount
  useEffect(() => {
    const savedDraftJson = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (savedDraftJson) {
      try {
        const savedDraft = JSON.parse(savedDraftJson);
        // A simple check to see if the draft has any meaningful data
        if (savedDraft.name || savedDraft.eventCode || savedDraft.mapImageUrl || savedDraft.studentsRaw || (savedDraft.calibrationPoints && savedDraft.calibrationPoints.length > 0)) {
          setDraftToRestore(savedDraft);
        }
      } catch (error) {
        console.error('Could not parse event creator draft:', error);
        localStorage.removeItem(DRAFT_STORAGE_KEY); // Clear corrupted draft
      }
    }
  }, []); // Run only on mount

  // Sync pan state to a ref to avoid stale closures in event handlers
  useEffect(() => {
    currentPan.current = pan;
  }, [pan]);

  const handleRestoreDraft = () => {
    if (!draftToRestore) return;
    setName(draftToRestore.name || '');
    setEventCode(draftToRestore.eventCode || '');
    setMapImageUrl(draftToRestore.mapImageUrl || null);
    setStudentsRaw(draftToRestore.studentsRaw || '');
    setCalibrationPoints(draftToRestore.calibrationPoints || []);
    setDraftToRestore(null);
  };

  const handleDiscardDraft = () => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setDraftToRestore(null);
  };


  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        setMapImageUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    setEventCodeError('');
    if (!name.trim()) {
      alert('Please enter an event name.');
      return;
    }
    if (!eventCode.trim()) {
      setEventCodeError('Please enter an event code.');
      return;
    }

    const studentNames = studentsRaw.split('\n').filter(name => name.trim() !== '');
    const students: Student[] = studentNames.map((studentName, index) => ({
      id: `student-${Date.now()}-${index}`,
      name: studentName.trim(),
      color: STUDENT_COLORS[index % STUDENT_COLORS.length],
      status: 'Not Started',
      path: [],
      currentPosition: { x: 50, y: 95 }, // Default start position
      startTime: null,
      finishTime: null,
    }));

    const newEvent: OrienteeringEvent = {
      id: eventCode.trim(),
      name: name.trim(),
      mapImageUrl,
      students,
      calibrationPoints,
      messages: [],
    };
    
    try {
        onSave(newEvent);
        localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch (error) {
        if (error instanceof Error) {
            setEventCodeError(error.message);
        } else {
            setEventCodeError('An unknown error occurred.');
        }
    }
  };
  
  const handleCancel = () => {
    // We only clear the draft on explicit cancel, not on successful save.
    // The save function will handle clearing the draft.
    // However, if the user cancels, the draft should be cleared.
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    onCancel();
  };
  
  // Map Interaction handlers
  const applyCenteredZoom = (newZoom: number) => {
    if (!mapContainerRef.current) return;
    
    const oldZoom = zoom;
    newZoom = Math.max(1, Math.min(newZoom, 5));
    if (newZoom === oldZoom) return;

    const rect = mapContainerRef.current.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    
    const newPanX = centerX - ((centerX - pan.x) / oldZoom) * newZoom;
    const newPanY = centerY - ((centerY - pan.y) / oldZoom) * newZoom;
    
    const minX = rect.width * (1 - newZoom);
    const minY = rect.height * (1 - newZoom);

    setPan({
      x: Math.max(minX, Math.min(0, newPanX)),
      y: Math.max(minY, Math.min(0, newPanY)),
    });
    setZoom(newZoom);
  }

  const handleZoomIn = (e: React.MouseEvent) => {
      e.stopPropagation();
      applyCenteredZoom(zoom * 1.2);
  };

  const handleZoomOut = (e: React.MouseEvent) => {
      e.stopPropagation();
      applyCenteredZoom(zoom / 1.2);
  };
  
  const handleResetView = (e: React.MouseEvent) => {
      e.stopPropagation();
      setZoom(1);
      setPan({ x: 0, y: 0 });
  };
  
  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!mapImageUrl || !mapContainerRef.current) return;
    e.preventDefault();

    const zoomSpeed = 0.1;
    const oldZoom = zoom;
    const delta = -e.deltaY * (zoomSpeed / 50);
    const newZoom = Math.max(1, Math.min(oldZoom + delta * oldZoom, 5));

    if (newZoom === oldZoom) return;

    const rect = mapContainerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const newPanX = mouseX - ((mouseX - pan.x) / oldZoom) * newZoom;
    const newPanY = mouseY - ((mouseY - pan.y) / oldZoom) * newZoom;
    
    const minX = rect.width * (1 - newZoom);
    const minY = rect.height * (1 - newZoom);

    setPan({
      x: Math.max(minX, Math.min(0, newPanX)),
      y: Math.max(minY, Math.min(0, newPanY)),
    });
    setZoom(newZoom);
  };
  
  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.control-point-marker')) {
        return;
    }
    if (!mapContainerRef.current) return;

    const rect = mapContainerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const pointX = (mouseX - pan.x) / zoom;
    const pointY = (mouseY - pan.y) / zoom;
    
    const xPercent = (pointX / rect.width) * 100;
    const yPercent = (pointY / rect.height) * 100;
    
    if (xPercent < 0 || xPercent > 100 || yPercent < 0 || yPercent > 100) return;
    
    const mapPoint = { x: xPercent, y: yPercent };
    
    if (isCalibrating) {
        setPendingMapPoint(mapPoint);
        setShowCalibrationModal(true);
        setGpsFetchStatus('idle');
        setGpsFetchError('');
    }
  };
  
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !mapImageUrl) return;
    e.preventDefault();
    setIsDragging(true);
    isPanning.current = true;
    panMovement.current = { x: 0, y: 0 };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isPanning.current || !mapImageUrl || !mapContainerRef.current) return;
    e.preventDefault();

    const newX = currentPan.current.x + e.movementX * panSensitivity;
    const newY = currentPan.current.y + e.movementY * panSensitivity;

    const rect = mapContainerRef.current.getBoundingClientRect();
    const minX = rect.width * (1 - zoom);
    const minY = rect.height * (1 - zoom);
    
    setPan({
      x: Math.max(minX, Math.min(0, newX)),
      y: Math.max(minY, Math.min(0, newY)),
    });

    panMovement.current.x += Math.abs(e.movementX);
    panMovement.current.y += Math.abs(e.movementY);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isPanning.current || !mapImageUrl) return;
    
    setIsDragging(false);
    isPanning.current = false;

    if (panMovement.current.x < 5 && panMovement.current.y < 5) {
        handleMapClick(e);
    }
  };
  
  const handleMouseLeave = () => {
    if (isPanning.current) {
        setIsDragging(false);
        isPanning.current = false;
    }
  };

  const handleFetchGps = () => {
    if (!('geolocation' in navigator)) {
        setGpsFetchStatus('error');
        setGpsFetchError('Geolocation is not supported by your browser.');
        return;
    }

    setGpsFetchStatus('fetching');
    setGpsFetchError('');

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const { latitude, longitude } = position.coords;
            setPendingGps({ lat: latitude, lon: longitude });
            setGpsFetchStatus('success');
        },
        (error) => {
            setGpsFetchStatus('error');
            setGpsFetchError(error.message);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSaveCalibrationPoint = () => {
      if (pendingMapPoint && pendingGps.lat != null && pendingGps.lon != null) {
          const newPoint: CalibrationPoint = {
              id: `cal-${Date.now()}`,
              map: pendingMapPoint,
              gps: pendingGps as Geolocation
          };
          setCalibrationPoints(prev => [...prev, newPoint]);
          setShowCalibrationModal(false);
          setPendingMapPoint(null);
          setPendingGps({});
          setIsCalibrating(false);
      } else {
          alert("Please enter valid latitude and longitude.");
      }
  };
  
  const handleDeleteCalibrationPoint = (idToDelete: string) => {
    setCalibrationPoints(prev => prev.filter(p => p.id !== idToDelete));
  };

  const handleLoadTemplate = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const templateId = e.target.value;
    const selectedTemplate = templates.find(t => t.id === templateId);

    if (selectedTemplate) {
        setName(`${selectedTemplate.name} - ${new Date().toLocaleDateString()}`);
        const suggestedCode = selectedTemplate.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20) + '-' + new Date().toISOString().slice(2, 10).replace(/-/g, '');
        setEventCode(suggestedCode);
        setMapImageUrl(selectedTemplate.mapImageUrl);
        setStudentsRaw(selectedTemplate.students.map(s => s.name).join('\n'));
        setCalibrationPoints(selectedTemplate.calibrationPoints);
    } else {
        // Reset to a blank slate
        setName('');
        setEventCode('');
        setMapImageUrl(null);
        setStudentsRaw('');
        setCalibrationPoints([]);
    }
  };
  
  const handleFindLocations = async () => {
    setIsFetchingLocations(true);
    setLocationError(null);
    setLocationIdeas(null);
    setLocationSources([]);

    if (!('geolocation' in navigator)) {
      setLocationError('Geolocation is not supported by your browser.');
      setIsFetchingLocations(false);
      return;
    }

    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        });
      });
      
      const { latitude, longitude } = position.coords;

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: "Suggest some good parks or large forested areas suitable for a school orienteering event near me. Provide a brief description for each.",
        config: {
          tools: [{googleMaps: {}}],
        },
        toolConfig: {
          retrievalConfig: {
            latLng: {
              latitude: latitude,
              longitude: longitude
            }
          }
        }
      });

      setLocationIdeas(response.text);
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      setLocationSources(chunks);

    } catch (err: any) {
      console.error("Error fetching location ideas:", err);
      let message = "An error occurred while fetching suggestions.";
      if (err.message) {
        message = err.message;
      }
      if (err.code === 1) { // Geolocation permission denied
        message = "Please allow location access to find nearby places."
      }
      setLocationError(message);
    } finally {
      setIsFetchingLocations(false);
    }
  };

  const mapCursorStyle = !mapImageUrl ? 'default' : (isCalibrating ? 'crosshair' : (isDragging ? 'grabbing' : 'grab'));

  const RestoreDraftPrompt = (
    <div className="absolute inset-0 bg-white/90 backdrop-blur-sm flex items-center justify-center z-30 rounded-lg">
      <div className="bg-white p-8 rounded-lg shadow-2xl text-center border-2 border-dashed">
        <h3 className="text-xl font-bold mb-2">Unsaved Draft Found!</h3>
        <p className="text-gray-600 mb-6">Do you want to restore your previous session?</p>
        <div className="flex justify-center gap-4">
          <button
            onClick={handleDiscardDraft}
            className="px-6 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            Discard & Start New
          </button>
          <button
            onClick={handleRestoreDraft}
            className="px-6 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-sky-500 hover:bg-sky-600"
          >
            Restore Draft
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-2xl p-6 w-full max-w-6xl max-h-[90vh] flex flex-col relative">
        {draftToRestore && RestoreDraftPrompt}
        <h2 className="text-2xl font-bold mb-4">Create New Event</h2>
        
        <div className="flex-grow overflow-y-auto pr-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Column: Details */}
            <div className="flex flex-col gap-4">
                <div>
                    <label htmlFor="template-select" className="block text-sm font-medium text-gray-700">Load from Template</label>
                    <select 
                        id="template-select" 
                        onChange={handleLoadTemplate} 
                        className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-sky-500 focus:border-sky-500 sm:text-sm rounded-md bg-white text-gray-900"
                        defaultValue=""
                    >
                        <option value="">Start from Scratch</option>
                        {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                </div>
                <div>
                    <label htmlFor="event-name" className="block text-sm font-medium text-gray-700">Event Name</label>
                    <input type="text" id="event-name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-sky-500 focus:border-sky-500 bg-white text-gray-900" placeholder="e.g., School Championship 2024" />
                </div>
                <div>
                    <label htmlFor="event-code" className="block text-sm font-medium text-gray-700">Event Code</label>
                    <input 
                      type="text" 
                      id="event-code" 
                      value={eventCode} 
                      onChange={(e) => {
                        setEventCode(e.target.value);
                        if (eventCodeError) setEventCodeError('');
                      }} 
                      className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-sky-500 focus:border-sky-500 bg-white text-gray-900 ${eventCodeError ? 'border-red-500' : 'border-gray-300'}`} 
                      placeholder="e.g., forest-run-1" 
                    />
                    {eventCodeError && <p className="text-red-500 text-sm mt-1">{eventCodeError}</p>}
                </div>
                <div>
                    <label htmlFor="map-image-upload" className="block text-sm font-medium text-gray-700">Upload Map Image</label>
                    <input type="file" id="map-image-upload" accept="image/*" onChange={handleImageUpload} className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-sky-50 file:text-sky-600 hover:file:bg-sky-100" />
                </div>
                <div>
                    <label htmlFor="students" className="block text-sm font-medium text-gray-700">Students (one per line)</label>
                    <textarea id="students" rows={5} value={studentsRaw} onChange={(e) => setStudentsRaw(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-sky-500 focus:border-sky-500 bg-white text-gray-900" placeholder="Alice Smith&#10;Bob Johnson&#10;Charlie Brown" />
                </div>
                 <div>
                  <h3 className="text-sm font-medium text-gray-700">Need location ideas?</h3>
                  <p className="text-xs text-gray-500 mb-2">Use Gemini to find suitable orienteering locations near you.</p>
                  <button 
                    type="button"
                    onClick={handleFindLocations}
                    disabled={isFetchingLocations}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 disabled:bg-gray-200 disabled:cursor-wait"
                  >
                    {isFetchingLocations ? (
                      <>
                        <SpinnerIcon className="w-4 h-4" />
                        Searching...
                      </>
                    ) : (
                      <>
                        <MapPinIcon className="w-4 h-4" />
                        Find nearby locations
                      </>
                    )}
                  </button>
                  {locationError && <p className="text-red-500 text-sm mt-2">{locationError}</p>}
                  {locationIdeas && (
                    <div className="mt-4 p-4 bg-gray-50 rounded-md border max-h-48 overflow-y-auto">
                      <h4 className="font-semibold text-gray-800 mb-2">Suggestions from Gemini</h4>
                      <div className="text-sm text-gray-700 space-y-2 whitespace-pre-wrap">{locationIdeas}</div>
                      {locationSources.length > 0 && (
                        <div className="mt-4">
                          <h5 className="text-xs font-bold text-gray-500 uppercase">Sources</h5>
                          <div className="flex flex-wrap gap-2 mt-2">
                            {locationSources.map((chunk, i) => 
                              chunk.maps?.uri && (
                                <a 
                                  key={i}
                                  href={chunk.maps.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2 py-1 bg-sky-100 text-sky-700 text-xs font-medium rounded-full hover:bg-sky-200"
                                >
                                  {chunk.maps.title || 'View on Map'}
                                </a>
                              )
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="p-3 border rounded-md bg-gray-50 space-y-3">
                    <h3 className="font-semibold text-gray-800">Georeferencing / Map Calibration</h3>
                    <p className="text-xs text-gray-500">Connect points on the map image to real-world GPS coordinates. At least 2 points are needed to enable live GPS tracking.</p>
                     <ul className="text-xs space-y-1">
                        {calibrationPoints.map((p, i) => (
                            <li key={p.id} className="flex justify-between items-center bg-white p-1.5 rounded group">
                                <div className="flex items-center gap-2">
                                    <span className="font-bold bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded-full text-xs">P{i + 1}</span>
                                    <span className="font-mono text-gray-600">{p.gps.lat.toFixed(4)}, {p.gps.lon.toFixed(4)}</span>
                                </div>
                                <button 
                                    onClick={() => handleDeleteCalibrationPoint(p.id)}
                                    className="opacity-0 group-hover:opacity-100 text-red-500 hover:text-red-700 transition-opacity"
                                    title="Delete calibration point"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clipRule="evenodd" />
                                    </svg>
                                </button>
                            </li>
                        ))}
                    </ul>
                    <div className="flex gap-2">
                        <button onClick={() => setIsCalibrating(true)} disabled={isCalibrating || !mapImageUrl} className="w-full px-4 py-2 text-sm font-medium rounded-md text-white bg-sky-500 hover:bg-sky-600 disabled:bg-gray-400 disabled:cursor-not-allowed">
                            {isCalibrating ? 'Click on map...' : 'Add Calibration Point'}
                        </button>
                        <button onClick={() => setCalibrationPoints([])} className="w-full px-4 py-2 text-sm font-medium rounded-md text-white bg-red-600 hover:bg-red-700">
                            Reset All ({calibrationPoints.length})
                        </button>
                    </div>
                </div>
            </div>

            {/* Right Column: Map */}
            <div>
                <div className="flex justify-between items-center mb-1">
                    <p className="text-sm font-medium text-gray-700">Pan, zoom, and calibrate the map.</p>
                    <div className="flex items-center gap-2">
                        <label htmlFor="pan-sensitivity" className="text-sm font-medium text-gray-700 whitespace-nowrap">Pan Speed:</label>
                        <input
                            id="pan-sensitivity"
                            type="range"
                            min="0.2"
                            max="2.5"
                            step="0.1"
                            value={panSensitivity}
                            onChange={(e) => setPanSensitivity(parseFloat(e.target.value))}
                            className="w-24 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                            title={`Pan Sensitivity: ${Math.round(panSensitivity * 100)}%`}
                        />
                    </div>
                </div>
                <div className="relative w-full aspect-[4/3] bg-gray-200 rounded-lg overflow-hidden shadow-inner touch-none" ref={mapContainerRef} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseLeave} onWheel={handleWheelZoom} style={{ cursor: mapCursorStyle }}>
                    <div className="absolute top-2 right-2 flex flex-col gap-1 z-20">
                        <button onClick={handleZoomIn} className="w-8 h-8 bg-white/80 rounded-full shadow-md text-xl font-bold hover:bg-white flex items-center justify-center" title="Zoom In">+</button>
                        <div className="w-8 h-8 bg-white/80 rounded-full shadow-md text-xs flex items-center justify-center font-semibold" title="Current Zoom">{Math.round(zoom * 100)}%</div>
                        <button onClick={handleZoomOut} className="w-8 h-8 bg-white/80 rounded-full shadow-md text-xl font-bold hover:bg-white flex items-center justify-center" title="Zoom Out">-</button>
                        <button onClick={handleResetView} className="w-8 h-8 bg-white/80 rounded-full shadow-md text-sm flex items-center justify-center hover:bg-white mt-1" title="Reset View">
                           <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h5M20 20v-5h-5" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 9a9 9 0 0114.13-5.13M20 15a9 9 0 01-14.13 5.13" /></svg>
                        </button>
                    </div>
                    <div className="w-full h-full" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: '0 0', transition: isDragging ? 'none' : 'transform 0.2s ease-out', willChange: 'transform' }}>
                      {mapImageUrl ? (
                          <img src={mapImageUrl} alt="Event Map Preview" className="w-full h-full object-contain pointer-events-none" />
                      ) : (
                          <div className="flex items-center justify-center h-full text-gray-500 pointer-events-none">Upload a map to get started</div>
                      )}
                      {calibrationPoints.map((cp, index) => <CalibrationMarker key={cp.id} point={cp.map} index={index} />)}
                    </div>
                </div>
            </div>
            </div>
        </div>
        
        <div className="mt-6 flex justify-end gap-4 border-t pt-4">
          <button type="button" onClick={handleCancel} className="px-6 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">Cancel</button>
          <button type="button" onClick={handleSave} className="px-6 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-sky-500 hover:bg-sky-600">Save Event</button>
        </div>
      </div>
       {showCalibrationModal && (
            <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
                <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-sm">
                    <h3 className="text-lg font-bold mb-4">Enter GPS Coordinates</h3>
                    <p className="text-sm text-gray-600 mb-4">For map point: ({pendingMapPoint?.x.toFixed(1)}%, {pendingMapPoint?.y.toFixed(1)}%)</p>
                    <div className="mb-4">
                        <button
                            type="button"
                            onClick={handleFetchGps}
                            disabled={gpsFetchStatus === 'fetching'}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 disabled:bg-gray-200 disabled:cursor-wait"
                        >
                            {gpsFetchStatus === 'fetching' ? (
                                <>
                                    <SpinnerIcon className="w-4 h-4" />
                                    Fetching location...
                                </>
                            ) : (
                                'Use Current Location'
                            )}
                        </button>
                        {gpsFetchStatus === 'error' && <p className="text-red-500 text-xs mt-1 text-center">{gpsFetchError}</p>}
                    </div>
                    <div className="space-y-4">
                        <div>
                            <label htmlFor="lat" className="block text-sm font-medium text-gray-700">Latitude</label>
                            <input type="number" id="lat" value={pendingGps.lat || ''} onChange={(e) => setPendingGps(p => ({...p, lat: parseFloat(e.target.value)}))} className="mt-1 w-full p-2 border rounded-md bg-white text-gray-900" placeholder="e.g., 59.3293"/>
                        </div>
                        <div>
                            <label htmlFor="lon" className="block text-sm font-medium text-gray-700">Longitude</label>
                            <input type="number" id="lon" value={pendingGps.lon || ''} onChange={(e) => setPendingGps(p => ({...p, lon: parseFloat(e.target.value)}))} className="mt-1 w-full p-2 border rounded-md bg-white text-gray-900" placeholder="e.g., 18.0686"/>
                        </div>
                    </div>
                    <div className="mt-6 flex justify-end gap-3">
                        <button onClick={() => setShowCalibrationModal(false)} className="px-4 py-2 bg-gray-200 rounded-md text-sm">Cancel</button>
                        <button onClick={handleSaveCalibrationPoint} className="px-4 py-2 bg-sky-500 text-white rounded-md text-sm">Save Point</button>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};