export interface Point {
  x: number; // percentage width
  y: number; // percentage height
}

export interface Geolocation {
    lat: number;
    lon: number;
}

export interface CalibrationPoint {
    id: string;
    map: Point;
    gps: Geolocation;
}

export interface PathPoint extends Point {
  timestamp: number;
  gps?: Geolocation;
}

export type StudentStatus = 'Not Started' | 'Running' | 'Finished';

export interface Student {
  id:string;
  name: string;
  color: string;
  status: StudentStatus;
  path: PathPoint[];
  currentPosition: Point;
  startTime: number | null;
  finishTime: number | null;
}

export interface ChatMessage {
  id: string;
  senderId: string; // 'teacher' or student.id
  senderName: string;
  text: string;
  timestamp: number;
}

export interface OrienteeringEvent {
  id:string;
  name: string;
  mapImageUrl: string | null;
  students: Student[];
  calibrationPoints: CalibrationPoint[];
  messages: ChatMessage[];
}

export interface EventTemplate {
  id: string;
  name: string;
  mapImageUrl: string | null;
  students: { name: string }[];
  calibrationPoints: CalibrationPoint[];
}