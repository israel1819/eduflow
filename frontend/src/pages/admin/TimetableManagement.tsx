import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getTimetables, createTimetable, deleteTimetable } from '../../services/timetables';
import type { TimetableCreate, TimetableResponse } from '../../services/timetables';
import { Calendar, FileText, Plus, Trash2, Link as LinkIcon, BookOpen } from 'lucide-react';
import { toast } from 'react-toastify';
import { useForm } from 'react-hook-form';

const TimetableManagement = () => {
    const queryClient = useQueryClient();
    const [isCreating, setIsCreating] = useState(false);

    const { data: timetables, isLoading } = useQuery({
        queryKey: ['adminTimetables'],
        queryFn: () => getTimetables(),
    });

    const deleteMutation = useMutation({
        mutationFn: deleteTimetable,
        onSuccess: () => {
            toast.success('Timetable deleted');
            queryClient.invalidateQueries({ queryKey: ['adminTimetables'] });
        },
        onError: () => toast.error('Failed to delete timetable'),
    });

    const handleDelete = (id: string) => {
        if (window.confirm('Are you sure you want to delete this timetable?')) {
            deleteMutation.mutate(id);
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500 max-w-7xl mx-auto">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2">
                        <Calendar className="w-6 h-6 text-indigo-600" /> Timetable Management
                    </h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Create and manage class and examination timetables.
                    </p>
                </div>
                {!isCreating && (
                    <button
                        onClick={() => setIsCreating(true)}
                        className="inline-flex items-center rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-colors"
                    >
                        <Plus className="-ml-0.5 mr-1.5 h-5 w-5" aria-hidden="true" />
                        Create Timetable
                    </button>
                )}
            </div>

            {isCreating ? (
                <CreateTimetableForm
                    onCancel={() => setIsCreating(false)}
                    onSuccess={() => {
                        setIsCreating(false);
                        queryClient.invalidateQueries({ queryKey: ['adminTimetables'] });
                    }}
                />
            ) : (
                <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden flex flex-col">
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-300">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900 sm:pl-6">Title</th>
                                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Type</th>
                                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Semester</th>
                                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Document</th>
                                    <th scope="col" className="px-3 py-3.5 text-right text-sm font-semibold text-gray-900">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 bg-white">
                                {isLoading ? (
                                    <tr>
                                        <td colSpan={5} className="py-12 text-center text-sm text-gray-500">
                                            Loading timetables...
                                        </td>
                                    </tr>
                                ) : timetables?.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-12 text-center text-sm text-gray-500">
                                            No timetables found.
                                        </td>
                                    </tr>
                                ) : (
                                    timetables?.map((tt: TimetableResponse) => (
                                        <tr key={tt.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 sm:pl-6 flex items-center gap-3">
                                                <div className={`h-8 w-8 rounded-full flex items-center justify-center ${tt.type === 'EXAM' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>
                                                    {tt.type === 'EXAM' ? <BookOpen className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
                                                </div>
                                                {tt.title}
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                                <span className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${tt.type === 'EXAM' ? 'bg-red-50 text-red-700 ring-red-600/10' : 'bg-blue-50 text-blue-700 ring-blue-600/10'}`}>
                                                    {tt.type}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                                {tt.semester || 'N/A'}
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                                {tt.file_url ? (
                                                    <a href={tt.file_url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:text-indigo-900 flex items-center gap-1">
                                                        <LinkIcon className="w-4 h-4" /> View PDF
                                                    </a>
                                                ) : (
                                                    <span className="text-gray-400">No URL provided</span>
                                                )}
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-4 text-right text-sm font-medium">
                                                <button
                                                    onClick={() => handleDelete(tt.id)}
                                                    className="text-red-600 hover:text-red-900 bg-red-50 px-3 py-1.5 rounded-md"
                                                    disabled={deleteMutation.isPending}
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

const CreateTimetableForm = ({ onCancel, onSuccess }: { onCancel: () => void, onSuccess: () => void }) => {
    const { register, handleSubmit } = useForm<TimetableCreate>({
        defaultValues: {
            type: 'CLASS'
        }
    });

    const createMutation = useMutation({
        mutationFn: createTimetable,
        onSuccess: () => {
            toast.success('Timetable created successfully!');
            onSuccess();
        },
        onError: (e: any) => {
            toast.error(e?.response?.data?.detail || 'Failed to create timetable');
        }
    });

    const onSubmit = (data: TimetableCreate) => {
        createMutation.mutate(data);
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="bg-white shadow sm:rounded-lg p-6 ring-1 ring-gray-200">
            <h2 className="text-base font-semibold leading-7 text-gray-900 border-b border-gray-900/10 pb-4 mb-6 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-500" />
                Publish New Timetable
            </h2>

            <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2">
                <div>
                    <label className="block text-sm font-medium leading-6 text-gray-900">Title</label>
                    <div className="mt-2">
                        <input type="text" required {...register('title')} placeholder="e.g. Midterms Fall 2024" className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6" />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium leading-6 text-gray-900">Type</label>
                    <select {...register('type')} className="mt-2 block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6">
                        <option value="CLASS">Class Timetable</option>
                        <option value="EXAM">Examination Timetable</option>
                    </select>
                </div>

                <div>
                    <label className="block text-sm font-medium leading-6 text-gray-900">Semester / Term (Optional)</label>
                    <div className="mt-2 text-sm text-gray-500 italic mb-2">e.g. "2024-SEM1"</div>
                    <div className="mt-1">
                        <input type="text" {...register('semester')} className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6" />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium leading-6 text-gray-900">Document Link (PDF URL)</label>
                    <div className="mt-2 text-sm text-gray-500 italic mb-2">Link to a Google Drive or S3 PDF.</div>
                    <div className="mt-1">
                        <input type="url" {...register('file_url')} placeholder="https://..." className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6" />
                    </div>
                </div>
            </div>

            <div className="mt-8 flex items-center justify-end gap-x-6 border-t border-gray-900/10 pt-6">
                <button type="button" onClick={onCancel} className="text-sm font-semibold leading-6 text-gray-900 hover:text-gray-600 transition-colors">
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={createMutation.isPending}
                    className="inline-flex items-center justify-center rounded-md bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50 transition-colors"
                >
                    {createMutation.isPending ? 'Publishing...' : 'Publish Timetable'}
                </button>
            </div>
        </form>
    );
};

export default TimetableManagement;
