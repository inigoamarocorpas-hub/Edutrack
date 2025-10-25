import React from 'react';

interface HomePageProps {
    setView: (view: 'teacher' | 'student') => void;
}

export const HomePage: React.FC<HomePageProps> = ({ setView }) => {
    return (
        <div className="text-center py-12 md:py-20">
            <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl md:text-6xl">
                Welcome to <span className="text-sky-500">EduTrack</span>
            </h1>
            <p className="mt-6 max-w-md mx-auto text-lg text-gray-600 sm:text-xl md:mt-8 md:max-w-3xl">
                The modern tool for school orienteering. Track progress live and analyze routes with ease.
            </p>
            <div className="mt-8 max-w-md mx-auto sm:flex sm:justify-center md:mt-10">
                <div className="rounded-md shadow-lg">
                    <button
                        onClick={() => setView('teacher')}
                        className="w-full flex items-center justify-center px-8 py-3 border border-transparent text-base font-medium rounded-md text-white bg-sky-500 hover:bg-sky-600 md:py-4 md:text-lg md:px-10 transition-transform transform hover:scale-105"
                    >
                        I'm a Teacher
                    </button>
                </div>
                <div className="mt-3 rounded-md shadow-lg sm:mt-0 sm:ml-3">
                    <button
                        onClick={() => setView('student')}
                        className="w-full flex items-center justify-center px-8 py-3 border border-transparent text-base font-medium rounded-md text-sky-600 bg-white hover:bg-sky-50 md:py-4 md:text-lg md:px-10 transition-transform transform hover:scale-105"
                    >
                        I'm a Student
                    </button>
                </div>
            </div>
             <div className="mt-12 lg:mt-16 relative max-w-5xl mx-auto aspect-video rounded-2xl shadow-2xl ring-1 ring-gray-900/10 overflow-hidden group" role="img" aria-label="An orienteering map superimposed on a photo of a lush forest path.">
                {/* Forest Background */}
                <div 
                    className="absolute inset-0 bg-cover bg-center transition-transform duration-500 ease-in-out group-hover:scale-105"
                    style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1448375240586-882707db888b?q=80&w=1200&auto=format&fit=crop")' }}
                    aria-hidden="true"
                ></div>
                {/* Vignette/Frame effect */}
                <div className="absolute inset-0 shadow-[inset_0_0_80px_40px_rgba(0,0,0,0.7)]" aria-hidden="true"></div>
                {/* Map Image */}
                <div className="absolute inset-0 flex items-center justify-center p-8 md:p-16">
                    <img 
                        src="https://upload.wikimedia.org/wikipedia/commons/8/87/Topographic_map_example.png"
                        alt="" 
                        className="w-full h-full object-contain shadow-2xl"
                        style={{ 
                            opacity: 0.8,
                            filter: 'invert(1) sepia(1) saturate(8) hue-rotate(50deg) brightness(0.8) contrast(1.5)',
                        }} 
                    />
                </div>
            </div>
        </div>
    );
};