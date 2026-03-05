import { useAuth } from '../context/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { getStudentSubjectAttendance } from '../services/attendance';
import { AlertCircle, CalendarDays, BookOpen, CheckCircle } from 'lucide-react';
import clsx from 'clsx';

const AttendanceItem = ({ subject }: { subject: any }) => {
    const attendancePercentage = subject.total_classes > 0
        ? Math.round((subject.attended_classes / subject.total_classes) * 100)
        : 0;

    const isGood = attendancePercentage >= 75;
    const isWarning = attendancePercentage >= 60 && attendancePercentage < 75;
    const isDanger = attendancePercentage < 60;

    return (
        <div className="card p-6 flex flex-col justify-between hover:border-blue-300 transition-colors">
            <div>
                <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center space-x-3">
                        <div className={clsx(
                            "p-2 rounded-lg",
                            isGood && "bg-green-100 text-green-700",
                            isWarning && "bg-amber-100 text-amber-700",
                            isDanger && "bg-red-100 text-red-700"
                        )}>
                            <BookOpen className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-gray-900">{subject.subject_name}</h3>
                            <p className="text-sm text-gray-500">{subject.subject_code}</p>
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="flex justify-between items-end">
                        <div>
                            <p className="text-3xl font-bold" style={{
                                color: isGood ? '#16a34a' : isWarning ? '#d97706' : '#dc2626'
                            }}>
                                {attendancePercentage}%
                            </p>
                            <p className="text-sm text-gray-500 mt-1">
                                {subject.attended_classes} / {subject.total_classes} Classes Attended
                            </p>
                        </div>
                        <div>
                            {isGood ? (
                                <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-1 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20">
                                    <CheckCircle className="w-3 h-3 mr-1" /> On Track
                                </span>
                            ) : (
                                <span className={clsx(
                                    "inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset",
                                    isWarning ? "bg-amber-50 text-amber-700 ring-amber-600/20" : "bg-red-50 text-red-700 ring-red-600/20"
                                )}>
                                    <AlertCircle className="w-3 h-3 mr-1" /> Requires Attention
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-gray-200 rounded-full h-2.5">
                        <div
                            className={clsx(
                                "h-2.5 rounded-full",
                                isGood && "bg-green-600",
                                isWarning && "bg-amber-500",
                                isDanger && "bg-red-600"
                            )}
                            style={{ width: `${Math.min(attendancePercentage, 100)}%` }}
                        ></div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const Attendance = () => {
    const { user } = useAuth();

    const { data: subjectSummaries, isLoading, error } = useQuery({
        queryKey: ['studentSubjectAttendance', user?.id],
        queryFn: () => getStudentSubjectAttendance(user?.id || ''),
        enabled: user?.role === 'USER' && !!user?.id,
    });

    if (isLoading) {
        return <div className="animate-pulse space-y-6">
            <div className="h-10 bg-gray-200 rounded w-1/4"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map(i => <div key={i} className="h-48 bg-gray-200 rounded border border-gray-100"></div>)}
            </div>
        </div>;
    }

    if (error) {
        return (
            <div className="p-4 bg-red-50 text-red-700 rounded-lg flex items-center">
                <AlertCircle className="w-5 h-5 mr-2" />
                Failed to load attendance records. Please try again.
            </div>
        );
    }

    // Default empty state message if no subjects are assigned/attended
    if (!subjectSummaries || subjectSummaries.length === 0) {
        return (
            <div className="space-y-6 animate-in fade-in zoom-in duration-500">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Attendance Tracker</h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Your subject-wise attendance breakdown and history.
                    </p>
                </div>
                <div className="flex flex-col items-center justify-center p-12 bg-gray-50 rounded-xl border border-gray-200 border-dashed text-center">
                    <CalendarDays className="w-12 h-12 text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900">No Attendance Records Found</h3>
                    <p className="text-sm text-gray-500 mt-1 max-w-sm">
                        You do not have any recorded attendance yet. Once your professors mark attendance, it will appear here.
                    </p>
                </div>
            </div>
        )
    }

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900">Attendance Tracker</h1>
                <p className="mt-1 text-sm text-gray-500">
                    Your subject-wise attendance breakdown and history.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {subjectSummaries.map((subject) => (
                    <AttendanceItem key={subject.subject_id} subject={subject} />
                ))}
            </div>
        </div>
    );
};

export default Attendance;
