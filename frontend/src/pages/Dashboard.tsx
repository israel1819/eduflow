import { useAuth } from '../context/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { getStudentFees } from '../services/fees';
import { getStudentAttendanceSummary, getDepartmentAttendanceReport } from '../services/attendance';
import { getUpcomingExams } from '../services/exams';
import { getPendingLeaves, getAllLeaves } from '../services/leave';
import { BookOpen, IndianRupee, PieChart, AlertCircle, Users } from 'lucide-react';

const Dashboard = () => {
    const { user } = useAuth();

    // Fetch Student Dashboard Metrics
    const { data: feesData, isLoading: feesLoading } = useQuery({
        queryKey: ['studentFees'],
        queryFn: getStudentFees,
        enabled: user?.role === 'USER',
    });

    const { data: attendanceData, isLoading: attendanceLoading } = useQuery({
        queryKey: ['studentAttendance', user?.id],
        queryFn: () => getStudentAttendanceSummary(user?.id || ''),
        enabled: user?.role === 'USER' && !!user?.id,
    });

    const { data: examsData, isLoading: examsLoading } = useQuery({
        queryKey: ['upcomingExams'],
        queryFn: getUpcomingExams,
        enabled: user?.role === 'USER',
    });

    // Calculate pending fees total
    const totalPendingFees = feesData?.data
        ? feesData.data.reduce((sum, fee) => fee.status === 'PENDING' ? sum + Number(fee.amount) : sum, 0)
        : 0;

    // Fetch Admin Dashboard Metrics
    const { data: pendingLeavesData, isLoading: leavesLoading } = useQuery({
        queryKey: ['pendingLeaves'],
        queryFn: getPendingLeaves,
        enabled: user?.role === 'ADMIN',
    });

    const totalPendingLeaves = pendingLeavesData?.length || 0;

    // Fetch Super Admin Metrics
    const { data: attendanceReport, isLoading: saAttendanceLoading } = useQuery({
        queryKey: ['saAttendanceReport'],
        queryFn: getDepartmentAttendanceReport,
        enabled: user?.role === 'SUPER_ADMIN',
    });

    const { data: allLeaves, isLoading: saLeavesLoading } = useQuery({
        queryKey: ['saAllLeaves'],
        queryFn: getAllLeaves,
        enabled: user?.role === 'SUPER_ADMIN',
    });

    const totalStudents = attendanceReport?.length || 0;
    const totalPresentClasses = attendanceReport?.reduce((sum: number, r: any) => sum + r.present, 0) || 0;
    const totalScheduledClasses = attendanceReport?.reduce((sum: number, r: any) => sum + r.total, 0) || 0;
    const avgAttendance = totalScheduledClasses > 0 ? (totalPresentClasses / totalScheduledClasses) * 100 : 0;

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900">Dashboard</h1>
                <p className="mt-1 text-sm text-gray-500">
                    Overview of your recent activity and pending items.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {/* Global Role Card */}
                <div className="card p-6 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium text-gray-500">Your Role</h3>
                        <div className="p-2 bg-blue-50 rounded-full text-blue-600">
                            <BookOpen className="w-5 h-5" />
                        </div>
                    </div>
                    <p className="mt-4 text-3xl font-bold text-gray-900">
                        {user?.role === 'USER' ? 'STUDENT' : user?.role.replace('_', ' ')}
                    </p>
                </div>

                {/* Student specific widgets */}
                {user?.role === 'USER' && (
                    <>
                        <div className="card p-6 flex flex-col justify-between hover:-translate-y-1 transition-transform cursor-pointer">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-medium text-gray-500">Pending Fees</h3>
                                <div className="p-2 bg-red-50 rounded-full text-red-600">
                                    <IndianRupee className="w-5 h-5" />
                                </div>
                            </div>
                            <p className="mt-4 text-3xl font-bold text-gray-900">
                                {feesLoading ? <span className="text-gray-300 animate-pulse">Loading...</span> : `₹${totalPendingFees.toLocaleString()}`}
                            </p>
                            {totalPendingFees > 0 && (
                                <p className="mt-2 text-xs text-red-500 flex items-center">
                                    <AlertCircle className="w-3 h-3 mr-1" />
                                    Payment due soon
                                </p>
                            )}
                        </div>

                        <div className="card p-6 flex flex-col justify-between hover:-translate-y-1 transition-transform cursor-pointer">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-medium text-gray-500">Attendance</h3>
                                <div className="p-2 bg-green-50 rounded-full text-green-600">
                                    <PieChart className="w-5 h-5" />
                                </div>
                            </div>
                            <p className="mt-4 text-3xl font-bold text-gray-900">
                                {attendanceLoading ? (
                                    <span className="text-gray-300 animate-pulse">Loading...</span>
                                ) : (
                                    <span className={attendanceData?.status === 'Good' ? 'text-green-600' : 'text-amber-500'}>
                                        {attendanceData?.attendance_percentage.toFixed(1)}%
                                    </span>
                                )}
                            </p>
                            {attendanceData && (
                                <p className="mt-2 text-xs text-gray-500">
                                    {attendanceData.attended_classes} of {attendanceData.total_classes} classes attended
                                </p>
                            )}
                        </div>

                        {/* Upcoming Exams Widget */}
                        <div className="card p-6 flex flex-col justify-between sm:col-span-2 lg:col-span-3">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-bold text-gray-900">Upcoming Exams</h3>
                            </div>
                            {examsLoading ? (
                                <p className="text-sm text-gray-500 animate-pulse">Loading exams...</p>
                            ) : examsData?.data && examsData.data.length > 0 ? (
                                <div className="space-y-3">
                                    {examsData.data.map((exam) => (
                                        <div key={exam.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-100">
                                            <div>
                                                <p className="font-medium text-gray-900">{exam.title}</p>
                                                <p className="text-xs text-gray-500 mt-1">{new Date(exam.start_time).toLocaleString()}</p>
                                            </div>
                                            <div className="text-right">
                                                <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-700/10">
                                                    {exam.duration_minutes} Mins
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-gray-500 italic">No upcoming exams scheduled.</p>
                            )}
                        </div>
                    </>
                )}

                {/* Faculty Specific Widgets */}
                {user?.role === 'ADMIN' && (
                    <>
                        {/* Pending Leaves Action Card */}
                        <div className="card p-6 flex flex-col justify-between hover:-translate-y-1 transition-transform cursor-pointer">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-medium text-gray-500">Action Required</h3>
                                <div className="p-2 bg-orange-50 rounded-full text-orange-600">
                                    <AlertCircle className="w-5 h-5" />
                                </div>
                            </div>
                            <p className="mt-4 text-3xl font-bold text-gray-900">
                                {leavesLoading ? <span className="text-gray-300 animate-pulse">...</span> : totalPendingLeaves}
                            </p>
                            <p className="mt-2 text-xs text-orange-500 flex items-center">
                                Pending leave requests to approve
                            </p>
                        </div>

                        {/* Recent Exams Overview */}
                        <div className="card p-6 flex flex-col justify-between sm:col-span-2">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-bold text-gray-900">Your Managed Exams</h3>
                            </div>
                            {examsLoading ? (
                                <p className="text-sm text-gray-500 animate-pulse">Loading exams...</p>
                            ) : examsData?.data && examsData.data.length > 0 ? (
                                <div className="space-y-3">
                                    {examsData.data.slice(0, 3).map((exam) => (
                                        <div key={exam.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-100">
                                            <div>
                                                <p className="font-medium text-gray-900">{exam.title}</p>
                                                <p className="text-xs text-gray-500 mt-1 text-indigo-500">{exam.status}</p>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-sm font-semibold text-gray-900">
                                                    {exam.total_marks} Marks
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-gray-500 italic">No recent exams.</p>
                            )}
                        </div>
                    </>
                )}

                {/* Super Admin Specific Widgets */}
                {user?.role === 'SUPER_ADMIN' && (
                    <>
                        <div className="card p-6 flex flex-col justify-between hover:-translate-y-1 transition-transform cursor-pointer">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-medium text-gray-500">Total Users</h3>
                                <div className="p-2 bg-indigo-50 rounded-full text-indigo-600">
                                    <Users className="w-5 h-5" />
                                </div>
                            </div>
                            <p className="mt-4 text-3xl font-bold text-gray-900">
                                {saAttendanceLoading ? <span className="text-gray-300 animate-pulse">...</span> : totalStudents}
                            </p>
                            <p className="mt-2 text-xs text-gray-500">
                                Active students across departments
                            </p>
                        </div>

                        <div className="card p-6 flex flex-col justify-between hover:-translate-y-1 transition-transform cursor-pointer">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-medium text-gray-500">Global Attendance</h3>
                                <div className="p-2 bg-green-50 rounded-full text-green-600">
                                    <PieChart className="w-5 h-5" />
                                </div>
                            </div>
                            <p className="mt-4 text-3xl font-bold text-gray-900">
                                {saAttendanceLoading ? (
                                    <span className="text-gray-300 animate-pulse">...</span>
                                ) : (
                                    <span className={avgAttendance >= 75 ? 'text-green-600' : 'text-amber-500'}>
                                        {totalPresentClasses} / {totalScheduledClasses}
                                    </span>
                                )}
                            </p>
                            <p className="mt-2 text-xs text-gray-500">
                                Total classes attended system-wide
                            </p>
                        </div>

                        <div className="card p-6 flex flex-col justify-between hover:-translate-y-1 transition-transform cursor-pointer">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-medium text-gray-500">Historical Leaves</h3>
                                <div className="p-2 bg-purple-50 rounded-full text-purple-600">
                                    <BookOpen className="w-5 h-5" />
                                </div>
                            </div>
                            <p className="mt-4 text-3xl font-bold text-gray-900">
                                {saLeavesLoading ? <span className="text-gray-300 animate-pulse">...</span> : (allLeaves?.length || 0)}
                            </p>
                            <p className="mt-2 text-xs text-gray-500">
                                Total leave records logged
                            </p>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default Dashboard;
