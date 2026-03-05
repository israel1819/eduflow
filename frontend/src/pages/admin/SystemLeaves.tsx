import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAllLeaves, reviewLeave } from '../../services/leave';
import { BookOpen, CalendarMinus, Check, X, FileText } from 'lucide-react';
import { toast } from 'react-toastify';
import { useState } from 'react';

const SystemLeaves = () => {
    const queryClient = useQueryClient();
    const [selectedLeave, setSelectedLeave] = useState<any>(null);
    const [adminRemark, setAdminRemark] = useState('');

    const { data: leaves, isLoading } = useQuery({
        queryKey: ['saAllLeaves'],
        queryFn: getAllLeaves,
    });

    const reviewMutation = useMutation({
        mutationFn: ({ id, status, remark }: { id: string, status: 'APPROVED' | 'REJECTED', remark?: string }) =>
            reviewLeave(id, { status, admin_remark: remark }),
        onSuccess: () => {
            toast.success('Leave reviewed successfully');
            queryClient.invalidateQueries({ queryKey: ['saAllLeaves'] });
            setSelectedLeave(null);
            setAdminRemark('');
        },
        onError: () => toast.error('Failed to review leave application'),
    });

    const handleReview = (id: string, status: 'APPROVED' | 'REJECTED') => {
        reviewMutation.mutate({ id, status, remark: adminRemark });
    };

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500 max-w-7xl mx-auto">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2">
                        <BookOpen className="w-6 h-6 text-indigo-600" /> System-Wide Leave Overview
                    </h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Monitor all leave applications across every department in real-time.
                    </p>
                </div>
            </div>

            <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-300">
                        <thead className="bg-gray-50">
                            <tr>
                                <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900 sm:pl-6">Student</th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Dates</th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Reason</th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Status</th>
                                <th scope="col" className="px-3 py-3.5 text-right text-sm font-semibold text-gray-900">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 bg-white">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-sm text-gray-500 animate-pulse">
                                        Loading historical leave records...
                                    </td>
                                </tr>
                            ) : leaves?.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-sm text-gray-500">
                                        No leave records found in the system.
                                    </td>
                                </tr>
                            ) : (
                                leaves?.map((leave: any) => (
                                    <tr key={leave.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 sm:pl-6">
                                            <div className="flex flex-col">
                                                <span>{leave.student_name || 'Student ID: ' + leave.student_id}</span>
                                                <span className="text-xs text-gray-500 font-normal">{leave.student_email || ''}</span>
                                            </div>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 flex items-center gap-1.5">
                                            <CalendarMinus className="w-4 h-4 text-gray-400" />
                                            {leave.start_date || leave.from_date} to {leave.end_date || leave.to_date}
                                        </td>
                                        <td className="px-3 py-4 text-sm text-gray-500 max-w-xs truncate" title={leave.reason}>
                                            {leave.reason}
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                            <StatusBadge status={leave.status || 'PENDING'} />
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-right text-sm font-medium">
                                            {leave.status === 'PENDING' && (
                                                <button
                                                    onClick={() => setSelectedLeave(leave)}
                                                    className="text-indigo-600 hover:text-indigo-900 bg-indigo-50 px-3 py-1.5 rounded-md"
                                                >
                                                    Review
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Review Modal */}
            {selectedLeave && (
                <div className="fixed inset-0 z-50 overflow-y-auto">
                    <div className="flex min-h-screen items-center justify-center px-4 pt-4 pb-20 text-center sm:block sm:p-0">
                        <div className="fixed inset-0 transition-opacity" aria-hidden="true" onClick={() => setSelectedLeave(null)}>
                            <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
                        </div>

                        <span className="hidden sm:inline-block sm:h-screen sm:align-middle" aria-hidden="true">&#8203;</span>

                        <div className="inline-block transform overflow-hidden rounded-lg bg-white px-4 pt-5 pb-4 text-left align-bottom shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg sm:p-6 sm:align-middle p-8 border border-gray-200">
                            <div>
                                <h3 className="text-lg font-medium leading-6 text-gray-900 mb-4 flex items-center">
                                    <FileText className="w-5 h-5 mr-2 text-indigo-500" />
                                    Review Leave Application
                                </h3>
                                <div className="mt-2 space-y-3">
                                    <p className="text-sm text-gray-500"><strong className="text-gray-700">Faculty:</strong> {selectedLeave.student_name} ({selectedLeave.student_email})</p>
                                    <p className="text-sm text-gray-500"><strong className="text-gray-700">Dates:</strong> {selectedLeave.from_date} to {selectedLeave.to_date}</p>
                                    <p className="text-sm text-gray-500"><strong className="text-gray-700">Reason:</strong> {selectedLeave.reason}</p>

                                    <div className="mt-4">
                                        <label htmlFor="admin_remark" className="block text-sm font-medium text-gray-700">
                                            Remarks (Optional)
                                        </label>
                                        <div className="mt-1">
                                            <textarea
                                                id="admin_remark"
                                                rows={3}
                                                className="block w-full rounded-md border-0 py-1.5 text-gray-900 ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6 shadow-sm"
                                                placeholder="Provide a reason for approval/rejection..."
                                                value={adminRemark}
                                                onChange={(e) => setAdminRemark(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="mt-8 flex gap-3 justify-end">
                                <button
                                    type="button"
                                    className="inline-flex justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:w-auto sm:text-sm"
                                    onClick={() => setSelectedLeave(null)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={reviewMutation.isPending}
                                    className="inline-flex justify-center rounded-md border border-transparent bg-red-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 sm:w-auto sm:text-sm disabled:opacity-50"
                                    onClick={() => handleReview(selectedLeave.id, 'REJECTED')}
                                >
                                    <X className="w-4 h-4 mr-1.5 mt-0.5" /> Reject
                                </button>
                                <button
                                    type="button"
                                    disabled={reviewMutation.isPending}
                                    className="inline-flex justify-center rounded-md border border-transparent bg-green-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 sm:w-auto sm:text-sm disabled:opacity-50"
                                    onClick={() => handleReview(selectedLeave.id, 'APPROVED')}
                                >
                                    <Check className="w-4 h-4 mr-1.5 mt-0.5" /> Approve
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const StatusBadge = ({ status }: { status: string }) => {
    switch (status) {
        case 'APPROVED': return <span className="inline-flex items-center gap-1 rounded-md bg-green-50 px-2 py-1 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20"><Check className="w-3 h-3" /> Approved</span>;
        case 'REJECTED': return <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/10"><X className="w-3 h-3" /> Rejected</span>;
        default: return <span className="inline-flex items-center rounded-md bg-yellow-50 px-2 py-1 text-xs font-medium text-yellow-800 ring-1 ring-inset ring-yellow-600/20">Pending</span>;
    }
}

export default SystemLeaves;
