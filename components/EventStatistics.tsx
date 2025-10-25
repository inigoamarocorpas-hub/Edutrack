import React, { useMemo, useState } from 'react';
import { OrienteeringEvent, Student } from '../types';
import { calculatePathDistance, formatDistance, formatTime as formatTimeUtil, formatSpeed } from '../utils';
import { TrophyIcon, ClockIcon, RunnerIcon, ArrowUpIcon, ArrowDownIcon, ChartBarIcon } from './icons';

interface EventStatisticsProps {
    event: OrienteeringEvent;
}

interface StudentStat {
    id: string;
    name: string;
    color: string;
    rank: number;
    totalTime: number; // in ms
    distance: number; // in map units
    avgSpeed: number; // in map units per ms
}

const StatCard: React.FC<{ icon: React.ReactNode; title: string; value: string; }> = ({ icon, title, value }) => (
    <div className="bg-white p-4 rounded-lg shadow flex items-center gap-4">
        <div className="bg-sky-100 text-sky-600 p-3 rounded-full">
            {icon}
        </div>
        <div>
            <p className="text-sm text-gray-500 font-medium">{title}</p>
            <p className="text-2xl font-bold text-gray-800">{value}</p>
        </div>
    </div>
);


export const EventStatistics: React.FC<EventStatisticsProps> = ({ event }) => {
    const [sortConfig, setSortConfig] = useState<{ key: keyof StudentStat; direction: 'asc' | 'desc' }>({ key: 'rank', direction: 'asc' });

    const studentStats = useMemo<StudentStat[]>(() => {
        const finishedStudents = event.students.filter(s => s.status === 'Finished' && s.startTime && s.finishTime);

        const stats = finishedStudents.map(student => {
            const totalTime = student.finishTime! - student.startTime!;
            const distance = calculatePathDistance(student.path);
            const avgSpeed = totalTime > 0 ? distance / totalTime : 0;
            return {
                id: student.id,
                name: student.name,
                color: student.color,
                totalTime,
                distance,
                avgSpeed,
                rank: 0, // temp rank
            };
        });
        
        // Sort by time to assign ranks
        stats.sort((a, b) => a.totalTime - b.totalTime);
        
        return stats.map((stat, index) => ({...stat, rank: index + 1 }));

    }, [event]);

    const eventSummary = useMemo(() => {
        if (studentStats.length === 0) {
            return { fastestTime: 0, averageTime: 0 };
        }
        const totalTime = studentStats.reduce((acc, stat) => acc + stat.totalTime, 0);
        const averageTime = totalTime / studentStats.length;
        const fastestTime = studentStats[0].totalTime; // Already sorted by time

        return { fastestTime, averageTime };
    }, [studentStats]);

    const sortedStudentStats = useMemo(() => {
        let sortableItems = [...studentStats];
        sortableItems.sort((a, b) => {
            if (a[sortConfig.key] < b[sortConfig.key]) {
                return sortConfig.direction === 'asc' ? -1 : 1;
            }
            if (a[sortConfig.key] > b[sortConfig.key]) {
                return sortConfig.direction === 'asc' ? 1 : -1;
            }
            return 0;
        });
        return sortableItems;
    }, [studentStats, sortConfig]);

    const requestSort = (key: keyof StudentStat) => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const SortableHeader: React.FC<{ title: string; sortKey: keyof StudentStat; className?: string }> = ({ title, sortKey, className }) => {
        const isSorted = sortConfig.key === sortKey;
        const Icon = sortConfig.direction === 'asc' ? ArrowUpIcon : ArrowDownIcon;
        return (
            <th className={`p-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider ${className || ''}`}>
                <button onClick={() => requestSort(sortKey)} className="flex items-center gap-1 hover:text-gray-800">
                    {title}
                    {isSorted && <Icon className="w-3 h-3" />}
                </button>
            </th>
        );
    };

    if (studentStats.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center bg-gray-50 rounded-lg p-8">
                <ChartBarIcon className="w-16 h-16 text-gray-300 mb-4" />
                <h3 className="text-xl font-bold text-gray-700">No Statistics Available Yet</h3>
                <p className="text-gray-500 mt-2">Results and analytics will appear here once students finish the event.</p>
            </div>
        );
    }

    return (
        <div className="p-1 h-full flex flex-col gap-4 overflow-y-auto">
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <StatCard 
                    icon={<RunnerIcon className="w-6 h-6" />}
                    title="Finishers"
                    value={`${studentStats.length} / ${event.students.length}`}
                />
                 <StatCard 
                    icon={<TrophyIcon className="w-6 h-6" />}
                    title="Fastest Time"
                    value={formatTimeUtil(eventSummary.fastestTime)}
                />
                <StatCard 
                    icon={<ClockIcon className="w-6 h-6" />}
                    title="Average Time"
                    value={formatTimeUtil(eventSummary.averageTime)}
                />
            </div>

            {/* Student Leaderboard */}
            <div className="bg-white rounded-lg shadow flex-grow overflow-hidden">
                <div className="overflow-x-auto h-full">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50 sticky top-0">
                            <tr>
                                <th className="p-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Rank</th>
                                <SortableHeader title="Student" sortKey="name" />
                                <SortableHeader title="Time" sortKey="totalTime" />
                                <SortableHeader title="Distance" sortKey="distance" />
                                <SortableHeader title="Avg. Speed" sortKey="avgSpeed" />
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {sortedStudentStats.map(stat => (
                                <tr key={stat.id} className="hover:bg-gray-50">
                                    <td className="p-3 whitespace-nowrap">
                                        <span className={`text-sm font-bold ${stat.rank <= 3 ? 'text-yellow-600' : 'text-gray-700'}`}>#{stat.rank}</span>
                                    </td>
                                    <td className="p-3 whitespace-nowrap">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: stat.color }}></span>
                                            <span className="text-sm font-medium text-gray-900">{stat.name}</span>
                                        </div>
                                    </td>
                                    <td className="p-3 whitespace-nowrap font-mono text-sm text-gray-600">{formatTimeUtil(stat.totalTime)}</td>
                                    <td className="p-3 whitespace-nowrap font-mono text-sm text-gray-600">{formatDistance(stat.distance)}</td>
                                    <td className="p-3 whitespace-nowrap font-mono text-sm text-gray-600">{formatSpeed(stat.avgSpeed)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
