import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPendingLeaves, reviewLeave } from '../../services/leave';
import type { LeaveReviewRequest } from '../../services/leave';
import { toast } from 'react-toastify';
import { CalendarMinus, Check, FileText, User } from 'lucide-react';
import { useState } from 'react';

const LeaveApprovals = () => {
    const queryClient = useQueryClient();
    const [actioningId, setActioningId] = useState<string | null>(null);
    const [remark, setRemark] = useState<string>('');

    const { data: leaves, isLoading } = useQuery({
        queryKey: ['pendingLeaves'],
        queryFn: getPendingLeaves,
    });

    const reviewMutation = useMutation({
        mutationFn: ({ id, data }: { id: string, data: LeaveReviewRequest }) => reviewLeave(id, data),
        onSuccess: () => {
            toast.success('Leave review submitted successfully');
            queryClient.invalidateQueries({ queryKey: ['pendingLeaves'] });
            setActioningId(null);
            setRemark('');
        },
        onError: (error: any) => {
            toast.error(error?.response?.data?.detail || 'Failed to submit review');
            setActioningId(null);
        }
    });

    const handleReview = (id: string, status: 'APPROVED' | 'REJECTED') => {
        reviewMutation.mutate({
            id,
            data: { status, admin_remark: remark.trim() || undefined }
        });
    };

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900">Leave Approvals</h1>
                <p className="mt-1 text-sm text-gray-500">
                    Review and process pending leave requests from students in your department.
                </p>
            </div>

            <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden">
                <div className="px-4 py-5 sm:px-6 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
                    <h3 className="text-lg font-medium leading-6 text-gray-900 flex items-center">
                        <CalendarMinus className="w-5 h-5 mr-2 text-indigo-500" />
                        Pending Requests
                    </h3>
                    <span className="inline-flex items-center rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-medium text-orange-800">
                        {leaves?.length || 0} Pending
                    </span>
                </div>

                <ul role="list" className="divide-y divide-gray-200">
                    {isLoading ? (
                        <li className="p-6 text-center text-gray-500">
                            <div className="animate-pulse space-y-4 max-w-xl mx-auto">
                                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                                <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                            </div>
                        </li>
                    ) : !leaves || leaves.length === 0 ? (
                        <li className="px-4 py-12 text-center sm:px-6">
                            <CalendarMinus className="mx-auto h-12 w-12 text-gray-300 mb-3" />
                            <p className="text-sm font-medium text-gray-900">No pending leave requests</p>
                            <p className="text-sm text-gray-500">All caught up! There are no students currently awaiting leave approval.</p>
                        </li>
                    ) : (
                        leaves.map((leave) => (
                            <li key={leave.id} className="p-4 sm:p-6 hover:bg-gray-50 transition-colors">
                                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-3">
                                            <div className="flex-shrink-0">
                                                <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center">
                                                    <User className="h-5 w-5 text-indigo-600" />
                                                </div>
                                            </div>
                                            <div>
                                                <h4 className="text-lg font-medium text-gray-900">{leave.student_name}</h4>
                                                <p className="text-sm text-gray-500">{leave.student_email}</p>
                                            </div>
                                        </div>

                                        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <dt className="text-sm font-medium text-gray-500">Duration</dt>
                                                <dd className="mt-1 text-sm font-semibold text-gray-900">
                                                    {new Date(leave.from_date).toLocaleDateString()} to {new Date(leave.to_date).toLocaleDateString()}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-sm font-medium text-gray-500">Applied On</dt>
                                                <dd className="mt-1 text-sm text-gray-900">
                                                    {new Date(leave.applied_at).toLocaleString()}
                                                </dd>
                                            </div>
                                        </div>

                                        <div className="mt-4">
                                            <dt className="text-sm font-medium text-gray-500">Reason for Leave</dt>
                                            <dd className="mt-1 text-sm text-gray-900 bg-white p-3 rounded-md border border-gray-200 shadow-sm">
                                                {leave.reason}
                                            </dd>
                                        </div>

                                        {leave.attachment_url && (
                                            <div className="mt-3">
                                                <a href={leave.attachment_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center text-sm font-medium text-indigo-600 hover:text-indigo-500">
                                                    <FileText className="w-4 h-4 mr-1" />
                                                    View Attachment
                                                </a>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex flex-col space-y-3 min-w-[200px]">
                                        {actioningId === leave.id ? (
                                            <div className="flex flex-col space-y-2 animate-in slide-in-from-right-4">
                                                <textarea
                                                    rows={2}
                                                    className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6"
                                                    placeholder="Add an optional remark..."
                                                    value={remark}
                                                    onChange={(e) => setRemark(e.target.value)}
                                                />
                                                <div className="flex space-x-2">
                                                    <button
                                                        onClick={() => handleReview(leave.id, 'APPROVED')}
                                                        className="flex-1 inline-flex justify-center items-center rounded-md bg-green-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-green-500"
                                                    >
                                                        Approve
                                                    </button>
                                                    <button
                                                        onClick={() => handleReview(leave.id, 'REJECTED')}
                                                        className="flex-1 inline-flex justify-center items-center rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-500"
                                                    >
                                                        Reject
                                                    </button>
                                                </div>
                                                <button
                                                    onClick={() => setActioningId(null)}
                                                    className="mt-1 text-xs text-center text-gray-500 hover:text-gray-900"
                                                >
                                                    Cancel Action
                                                </button>
                                            </div>
                                        ) : (
                                            <>
                                                <button
                                                    onClick={() => { setActioningId(leave.id); setRemark(''); }}
                                                    disabled={reviewMutation.isPending && reviewMutation.variables?.id === leave.id}
                                                    className="inline-flex items-center justify-center rounded-md bg-white px-3 py-2.5 text-sm font-semibold text-green-700 shadow-sm ring-1 ring-inset ring-green-300 hover:bg-green-50 transition-colors"
                                                >
                                                    <Check className="w-4 h-4 mr-2" />
                                                    Review Request
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </li>
                        ))
                    )}
                </ul>
            </div>
        </div>
    );
};

export default LeaveApprovals;
