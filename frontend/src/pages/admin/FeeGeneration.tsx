import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { generateFee } from '../../services/feesAdmin';
import type { FeeCreateRequest } from '../../services/feesAdmin';
import { toast } from 'react-toastify';
import { useForm } from 'react-hook-form';
import { IndianRupee, FilePlus, User, Calendar, FileText } from 'lucide-react';

const FeeGeneration = () => {
    const queryClient = useQueryClient();
    const { register, handleSubmit, reset, formState: { errors } } = useForm<FeeCreateRequest>({
        defaultValues: {
            amount: 5000,
            due_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10) // 30 days from now
        }
    });

    const createMutation = useMutation({
        mutationFn: generateFee,
        onSuccess: () => {
            toast.success('Fee record generated successfully! The student has been notified.');
            reset();
            queryClient.invalidateQueries({ queryKey: ['adminFees'] });
        },
        onError: (e: any) => {
            toast.error(e?.response?.data?.detail || 'Failed to generate fee record');
        }
    });

    const onSubmit = (data: FeeCreateRequest) => {
        createMutation.mutate({
            ...data,
            amount: Number(data.amount)
        });
    };

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500 max-w-4xl mx-auto">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2">
                    <IndianRupee className="w-6 h-6 text-indigo-600" /> Fee Generation
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                    Assign new tuition, exam, or miscellaneous fees to individual students.
                </p>
            </div>

            <div className="bg-white shadow sm:rounded-lg overflow-hidden border border-gray-200">
                <div className="px-4 py-5 sm:p-6">
                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                        <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-6">

                            <div className="sm:col-span-6">
                                <label className="block text-sm font-medium leading-6 text-gray-900 flex items-center gap-2">
                                    <User className="w-4 h-4 text-gray-400" /> Student UUID
                                </label>
                                <div className="mt-2">
                                    <input
                                        type="text"
                                        {...register('student_id', { required: 'Student UUID is required' })}
                                        placeholder="Enter the unique student ID..."
                                        className="block w-full rounded-md border-0 py-2 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6"
                                    />
                                    {errors.student_id && <p className="mt-2 text-sm text-red-600">{errors.student_id.message}</p>}
                                </div>
                            </div>

                            <div className="sm:col-span-3">
                                <label className="block text-sm font-medium leading-6 text-gray-900 flex items-center gap-2">
                                    <IndianRupee className="w-4 h-4 text-gray-400" /> Amount (₹)
                                </label>
                                <div className="mt-2 text-sm text-gray-500 italic mb-2">Example: 5000</div>
                                <div className="mt-2">
                                    <input
                                        type="number"
                                        min="1"
                                        {...register('amount', { required: 'Amount is required', min: 1 })}
                                        className="block w-full rounded-md border-0 py-2 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6"
                                    />
                                    {errors.amount && <p className="mt-2 text-sm text-red-600">{errors.amount.message}</p>}
                                </div>
                            </div>

                            <div className="sm:col-span-3">
                                <label className="block text-sm font-medium leading-6 text-gray-900 flex items-center gap-2">
                                    <Calendar className="w-4 h-4 text-gray-400" /> Due Date
                                </label>
                                <div className="mt-2 text-sm text-transparent select-none mb-2">Placeholder</div>
                                <div className="mt-2">
                                    <input
                                        type="date"
                                        {...register('due_date', { required: 'Due Date is required' })}
                                        className="block w-full rounded-md border-0 py-2 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6"
                                    />
                                    {errors.due_date && <p className="mt-2 text-sm text-red-600">{errors.due_date.message}</p>}
                                </div>
                            </div>

                            <div className="sm:col-span-6">
                                <label className="block text-sm font-medium leading-6 text-gray-900 flex items-center gap-2">
                                    <FileText className="w-4 h-4 text-gray-400" /> Description / Reason
                                </label>
                                <div className="mt-2">
                                    <input
                                        type="text"
                                        {...register('description', { required: 'Description is required' })}
                                        placeholder="e.g. Fall Semester Tuition Fee"
                                        className="block w-full rounded-md border-0 py-2 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6"
                                    />
                                    {errors.description && <p className="mt-2 text-sm text-red-600">{errors.description.message}</p>}
                                </div>
                            </div>

                        </div>

                        <div className="mt-8 flex items-center justify-end border-t border-gray-900/10 pt-6">
                            <button
                                type="submit"
                                disabled={createMutation.isPending}
                                className="inline-flex items-center justify-center rounded-md bg-indigo-600 px-8 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50 transition-colors"
                            >
                                {createMutation.isPending ? 'Processing...' : (
                                    <>
                                        <FilePlus className="w-4 h-4 mr-2" /> Issue Fee Record
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            <div className="rounded-md bg-blue-50 p-4 border border-blue-200 mt-6">
                <div className="flex">
                    <div className="flex-shrink-0">
                        <IndianRupee className="h-5 w-5 text-blue-400" aria-hidden="true" />
                    </div>
                    <div className="ml-3 flex-1 md:flex md:justify-between">
                        <p className="text-sm text-blue-700">
                            <strong>Note:</strong> Generating a fee record automatically flags the student's dashboard. Ensure the UUID corresponds directly to the targeted student.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default FeeGeneration;
