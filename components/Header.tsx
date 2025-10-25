import React from 'react';
import { EduTrackIcon } from './icons';

interface HeaderProps {
    setView: (view: 'home' | 'teacher' | 'student') => void;
    onTeacherClick: () => void;
    currentView: 'home' | 'teacher' | 'student';
}

export const Header: React.FC<HeaderProps> = ({ setView, onTeacherClick, currentView }) => {
    
    const navLinkClasses = "relative font-medium text-slate-300 hover:text-white transition-colors px-1 py-2";
    const activeNavLinkClasses = "text-white after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-sky-400";

    return (
        <header className="bg-slate-800 sticky top-0 z-40 border-b border-slate-700">
            <nav className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-16">
                    <button onClick={() => setView('home')} className="flex items-center gap-3 group">
                        <EduTrackIcon className="w-8 h-8 text-sky-400" />
                        <h1 
                            className="text-2xl font-bold text-white group-hover:text-sky-400 transition-colors"
                        >
                            EduTrack
                        </h1>
                    </button>
                    <div className="flex items-center space-x-6">
                        <button onClick={onTeacherClick} className={`${navLinkClasses} ${currentView === 'teacher' ? activeNavLinkClasses : ''}`}>
                            Teacher
                        </button>
                        <button onClick={() => setView('student')} className={`${navLinkClasses} ${currentView === 'student' ? activeNavLinkClasses : ''}`}>
                            Student
                        </button>
                    </div>
                </div>
            </nav>
        </header>
    );
};