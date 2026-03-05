import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getMyLeaves, applyForLeave } from '../services/leave';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'react-toastify';
import { CalendarDays, Plus, Clock, CheckCircle2, XCircle, FileText } from 'lucide-react';
import clsx from 'clsx';
import { format } from 'date-fns';

const leaveSchema = z.object({
    subject: z.string().min(3, 'Subject is required'),
    reason: z.string().min(10, 'Please provide a detailed reason'),
    from_date: z.string().min(1, 'Start date is required'),
    to_date: z.string().min(1, 'End date is required'),
}).refine((data) => new Date(data.to_date) >= new Date(data.from_date), {
    message: "End date must be after or equal to start date",
    path: ["to_date"],
});

type LeaveFormValues = z.infer<typeof leaveSchema>;

const Leave = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);

    const { data: leaves, isLoading } = useQuery({
        queryKey: ['myLeaves'],
        queryFn: getMyLeaves,
        enabled: user?.role === 'USER',
    });

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = useForm<LeaveFormValues>({
        resolver: zodResolver(leaveSchema),
    });

    const applyMutation = useMutation({
        mutationFn: applyForLeave,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['myLeaves'] });
            toast.success('Leave application submitted successfully!');
            setIsApplyModalOpen(false);
            reset();
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.detail || 'Failed to submit leave application');
        },
    });

    const onSubmit = (data: LeaveFormValues) => {
        applyMutation.mutate({
            from_date: data.from_date,
            to_date: data.to_date,
            reason: `${data.subject}\n\n${data.reason}`,
        });
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'APPROVED':
                return (
                    <span className="inline-flex items-center rounded-full bg-green-50 px-2.5 py-1.5 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20">
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Approved
                    </span>
                );
            case 'REJECTED':
                return (
                    <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/20">
                        <XCircle className="w-3.5 h-3.5 mr-1" /> Rejected
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
                        <Clock className="w-3.5 h-3.5 mr-1" /> Pending
                    </span>
                );
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500">
            <div className="sm:flex sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Leave Management</h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Apply for leave and view your application history.
                    </p>
                </div>
                <div className="mt-4 sm:ml-16 sm:mt-0 sm:flex-none">
                    <button
                        type="button"
                        onClick={() => setIsApplyModalOpen(true)}
                        className="btn-primary flex items-center"
                    >
                        <Plus className="w-4 h-4 mr-2" />
                        Apply for Leave
                    </button>
                </div>
            </div>

            {/* Leave History Table */}
            <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-300">
                        <thead className="bg-gray-50">
                            <tr>
                                <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900 sm:pl-6">Subject</th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Duration</th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Status</th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Admin Remark</th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Applied On</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 bg-white">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-gray-500">
                                        <div className="animate-pulse flex flex-col items-center">
                                            <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
                                            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                                        </div>
                                    </td>
                                </tr>
                            ) : !leaves?.data || leaves.data.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-gray-500">
                                        <FileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                                        <p className="text-lg font-medium text-gray-900">No leave applications found.</p>
                                        <p className="mt-1 text-sm text-gray-500">You haven't applied for any leave yet.</p>
                                    </td>
                                </tr>
                            ) : (
                                leaves.data.map((leave: any) => (
                                    <tr key={leave.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 sm:pl-6">
                                            <div className="max-w-xs truncate" title={leave.reason}>
                                                {/* In the future backend should return a unique subject or summarize reason */}
                                                Leave application
                                            </div>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                            <div className="flex items-center">
                                                <CalendarDays className="w-4 h-4 mr-2 text-gray-400" />
                                                <span>
                                                    {format(new Date(leave.from_date), 'MMM d')} - {format(new Date(leave.to_date), 'MMM d, yyyy')}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-sm">
                                            {getStatusBadge(leave.status)}
                                        </td>
                                        <td className="px-3 py-4 text-sm text-gray-500 max-w-xs truncate">
                                            {leave.admin_remark || <span className="text-gray-400 italic">None</span>}
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                            {format(new Date(leave.created_at), 'MMM d, yyyy')}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Apply Leave Modal */}
            {isApplyModalOpen && (
                <div className="relative z-50">
                    <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm transition-opacity" onClick={() => !isSubmitting && setIsApplyModalOpen(false)} />
                    <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
                        <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
                            <div className="relative transform overflow-hidden rounded-xl bg-white text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg">
                                <form onSubmit={handleSubmit(onSubmit)}>
                                    <div className="bg-white px-4 pb-4 pt-5 sm:p-6 sm:pb-4">
                                        <div className="sm:flex sm:items-start">
                                            <div className="mt-3 text-center sm:ml-4 sm:mt-0 sm:text-left w-full">
                                                <h3 className="text-xl font-bold leading-6 text-gray-900 mb-6">
                                                    Apply for Leave
                                                </h3>

                                                <div className="space-y-4">
                                                    <div>
                                                        <label htmlFor="subject" className="block text-sm font-medium text-gray-700">Subject / Category</label>
                                                        <input
                                                            type="text"
                                                            id="subject"
                                                            className={clsx("input-field mt-1", errors.subject && "ring-red-500 border-red-500 focus:ring-red-500")}
                                                            placeholder="e.g. Medical Leave"
                                                            {...register('subject')}
                                                        />
                                                        {errors.subject && <p className="mt-1 text-sm text-red-600">{errors.subject.message}</p>}
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <label htmlFor="from_date" className="block text-sm font-medium text-gray-700">Start Date</label>
                                                            <input
                                                                type="date"
                                                                id="from_date"
                                                                className={clsx("input-field mt-1", errors.from_date && "ring-red-500 border-red-500 focus:ring-red-500")}
                                                                {...register('from_date')}
                                                            />
                                                            {errors.from_date && <p className="mt-1 text-sm text-red-600">{errors.from_date.message}</p>}
                                                        </div>
                                                        <div>
                                                            <label htmlFor="to_date" className="block text-sm font-medium text-gray-700">End Date</label>
                                                            <input
                                                                type="date"
                                                                id="to_date"
                                                                className={clsx("input-field mt-1", errors.to_date && "ring-red-500 border-red-500 focus:ring-red-500")}
                                                                {...register('to_date')}
                                                            />
                                                            {errors.to_date && <p className="mt-1 text-sm text-red-600">{errors.to_date.message}</p>}
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <label htmlFor="reason" className="block text-sm font-medium text-gray-700">Detailed Reason</label>
                                                        <textarea
                                                            id="reason"
                                                            rows={4}
                                                            className={clsx("input-field mt-1 resize-none", errors.reason && "ring-red-500 border-red-500 focus:ring-red-500")}
                                                            placeholder="Please explain the reason for your leave..."
                                                            {...register('reason')}
                                                        />
                                                        {errors.reason && <p className="mt-1 text-sm text-red-600">{errors.reason.message}</p>}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="bg-gray-50 px-4 py-3 pb-6 sm:flex sm:flex-row-reverse sm:px-6">
                                        <button
                                            type="submit"
                                            disabled={isSubmitting}
                                            className="btn-primary w-full sm:ml-3 sm:w-auto"
                                        >
                                            {isSubmitting ? 'Submitting...' : 'Submit Application'}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={isSubmitting}
                                            onClick={() => {
                                                setIsApplyModalOpen(false);
                                                reset();
                                            }}
                                            className="btn-secondary mt-3 w-full sm:mt-0 sm:w-auto"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Leave;
