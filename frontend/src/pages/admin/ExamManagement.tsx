import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getUpcomingExams as getExams, createExam, publishExam, addExamComment } from '../../services/exams';
import type { ExamCreateRequest } from '../../services/exams';
import { toast } from 'react-toastify';
import { BookOpen, Plus, Activity, Clock, X, Check, MessageSquare } from 'lucide-react';
import { useForm, useFieldArray } from 'react-hook-form';
import { useAuth } from '../../context/AuthContext';

const ExamManagement = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [isCreating, setIsCreating] = useState(false);

    const { data: examsData, isLoading } = useQuery({
        queryKey: ['adminExams'],
        queryFn: getExams,
        refetchInterval: 10000 // Refetch every 10s
    });

    const exams = examsData?.data || [];

    const publishMutation = useMutation({
        mutationFn: publishExam,
        onSuccess: () => {
            toast.success('Exam published successfully! Students can now see it.');
            queryClient.invalidateQueries({ queryKey: ['adminExams'] });
        },
        onError: (e: any) => {
            toast.error(e?.response?.data?.detail || 'Failed to publish exam');
        }
    });

    const handlePublish = (id: string) => {
        if (confirm('Are you sure you want to publish this exam? Once published, students will see it.')) {
            publishMutation.mutate(id);
        }
    };

    const commentMutation = useMutation({
        mutationFn: ({ id, comment }: { id: string, comment: string }) => addExamComment(id, comment),
        onSuccess: () => {
            toast.success('Remark added successfully!');
            queryClient.invalidateQueries({ queryKey: ['adminExams'] });
        },
        onError: () => toast.error('Failed to add remark')
    });

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500 max-w-7xl mx-auto">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Exam Management</h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Create, configure, and publish tests for your department.
                    </p>
                </div>
                {!isCreating && user?.role !== 'SUPER_ADMIN' && (
                    <button
                        onClick={() => setIsCreating(true)}
                        className="inline-flex items-center rounded-md bg-primary-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 transition-colors"
                    >
                        <Plus className="-ml-0.5 mr-1.5 h-5 w-5" aria-hidden="true" />
                        Create New Exam
                    </button>
                )}
            </div>

            {isCreating ? (
                <CreateExamForm onCancel={() => setIsCreating(false)} onSuccess={() => {
                    setIsCreating(false);
                    queryClient.invalidateQueries({ queryKey: ['adminExams'] });
                }} />
            ) : (
                <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden">
                    <ul role="list" className="divide-y divide-gray-200">
                        {isLoading ? (
                            <li className="p-6 text-center text-gray-500">Loading exams...</li>
                        ) : exams.length === 0 ? (
                            <li className="p-12 text-center text-gray-500">
                                <BookOpen className="mx-auto h-12 w-12 text-gray-300" />
                                <h3 className="mt-2 text-sm font-semibold text-gray-900">No exams</h3>
                                <p className="mt-1 text-sm text-gray-500">Get started by creating a new exam.</p>
                            </li>
                        ) : (
                            exams.map((exam: any) => (
                                <li key={exam.id} className="p-4 sm:p-6 hover:bg-gray-50 transition-colors">
                                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-3">
                                                <h4 className="text-lg font-bold text-gray-900">{exam.title}</h4>
                                                <span className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-medium ${exam.status === 'PUBLISHED' ? 'bg-green-50 text-green-700 ring-1 ring-inset ring-green-600/20' : 'bg-gray-50 text-gray-600 ring-1 ring-inset ring-gray-500/10'
                                                    }`}>
                                                    {exam.status}
                                                </span>
                                            </div>

                                            <div className="mt-2 flex items-center gap-5 text-sm text-gray-500">
                                                <div className="flex items-center gap-1.5">
                                                    <Clock className="w-4 h-4 text-gray-400" />
                                                    Started mapping from {new Date(exam.start_time).toLocaleString()}
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <Activity className="w-4 h-4 text-gray-400" />
                                                    {exam.duration_minutes} Mins
                                                </div>
                                                <div className="flex items-center gap-1.5 text-indigo-600 font-medium">
                                                    {exam.total_marks} Marks
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-col space-y-3 min-w-[200px]">
                                            {exam.status === 'DRAFT' && user?.role !== 'SUPER_ADMIN' && (
                                                <button
                                                    onClick={() => handlePublish(exam.id)}
                                                    disabled={publishMutation.isPending && publishMutation.variables === exam.id}
                                                    className="inline-flex items-center justify-center rounded-md bg-white px-3 py-2.5 text-sm font-semibold text-indigo-600 shadow-sm ring-1 ring-inset ring-indigo-300 hover:bg-indigo-50 transition-colors"
                                                >
                                                    <Check className="w-4 h-4 mr-2" />
                                                    Publish Exam
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Super Admin Comments UI */}
                                    {user?.role === 'SUPER_ADMIN' && (
                                        <div className="mt-4 pt-4 border-t border-gray-100">
                                            <label className="flex items-center text-xs font-medium text-gray-700 mb-2">
                                                <MessageSquare className="w-4 h-4 mr-1 text-gray-400" /> Super Admin Remarks
                                            </label>
                                            <input
                                                type="text"
                                                defaultValue={exam.admin_comment || ''}
                                                onBlur={(e) => {
                                                    if (e.target.value !== (exam.admin_comment || '')) {
                                                        commentMutation.mutate({ id: exam.id, comment: e.target.value });
                                                    }
                                                }}
                                                className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6"
                                                placeholder="Add a remark on this exam structure..."
                                            />
                                        </div>
                                    )}
                                    {user?.role !== 'SUPER_ADMIN' && exam.admin_comment && (
                                        <div className="mt-4 pt-4 border-t border-gray-100">
                                            <div className="bg-blue-50 text-blue-800 text-sm px-4 py-3 rounded-md flex items-start">
                                                <MessageSquare className="w-5 h-5 mr-2 text-blue-500 mt-0.5" />
                                                <div>
                                                    <p className="font-semibold text-xs mb-0.5 text-blue-600">SUPER ADMIN REMARK</p>
                                                    <p>{exam.admin_comment}</p>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </li>
                            ))
                        )}
                    </ul>
                </div>
            )}
        </div>
    );
};

// --- Form Component Separated for Readability ---

const CreateExamForm = ({ onCancel, onSuccess }: { onCancel: () => void, onSuccess: () => void }) => {
    const { register, handleSubmit, control, watch } = useForm<ExamCreateRequest>({
        defaultValues: {
            title: '',
            description: '',
            start_time: new Date(Date.now() + 86400000).toISOString().slice(0, 16), // Tomorrow default
            duration_minutes: 60,
            total_marks: 100,
            questions: []
        }
    });

    const { fields, append, remove } = useFieldArray({ control, name: "questions" });

    const createMutation = useMutation({
        mutationFn: createExam,
        onSuccess: () => {
            toast.success('Exam created in DRAFT status successfully!');
            onSuccess();
        },
        onError: (e: any) => {
            toast.error(e?.response?.data?.detail || 'Failed to create exam');
        }
    });

    const onSubmit = (data: ExamCreateRequest) => {
        // Prepare payload correctly (format dates)
        const payload = {
            ...data,
            start_time: new Date(data.start_time).toISOString(),
            total_marks: Number(data.total_marks),
            duration_minutes: Number(data.duration_minutes),
            questions: data.questions.map((q, idx) => ({
                ...q,
                marks: Number(q.marks),
                order: idx,
                options: q.type === 'MCQ' ? q.options : []
            }))
        };
        createMutation.mutate(payload);
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 bg-white shadow sm:rounded-lg p-6 ring-1 ring-gray-200">
            <div className="border-b border-gray-900/10 pb-12">
                <h2 className="text-base font-semibold leading-7 text-gray-900 flex items-center">
                    <BookOpen className="w-5 h-5 mr-2 text-indigo-500" />
                    Exam Settings
                </h2>

                <div className="mt-6 flex flex-col gap-6">
                    <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                            <label className="block text-sm font-medium leading-6 text-gray-900">Exam Title</label>
                            <div className="mt-2">
                                <input type="text" required {...register('title')} className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6" />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium leading-6 text-gray-900">Start Time</label>
                            <div className="mt-2 text-sm text-gray-500 italic mb-2">Note: UTC offset applies to local input.</div>
                            <input type="datetime-local" required {...register('start_time')} className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6" />
                        </div>

                        <div>
                            <label className="block text-sm font-medium leading-6 text-gray-900">Duration (Minutes)</label>
                            <div className="mt-8">
                                <input type="number" required min="5" max="300" {...register('duration_minutes', { valueAsNumber: true })} className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6" />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium leading-6 text-gray-900">Total Marks</label>
                            <div className="mt-2">
                                <input type="number" required min="1" {...register('total_marks', { valueAsNumber: true })} className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="pb-12">
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold leading-7 text-gray-900">Builder: Questions</h2>
                    <button
                        type="button"
                        onClick={() => append({ text: '', type: 'MCQ', marks: 5, order: 0, options: [{ text: '', is_correct: false }] })}
                        className="inline-flex items-center text-sm font-medium text-primary-600 hover:text-primary-500"
                    >
                        <Plus className="w-4 h-4 mr-1" /> Add Question
                    </button>
                </div>

                <div className="mt-6 space-y-6">
                    {fields.length === 0 && (
                        <p className="text-sm text-gray-500 italic p-6 text-center border-2 border-dashed rounded-lg">No questions added yet. Click 'Add Question' to begin.</p>
                    )}
                    {fields.map((field, index) => (
                        <div key={field.id} className="relative p-6 bg-gray-50 border border-gray-200 rounded-lg">
                            <button
                                type="button"
                                onClick={() => remove(index)}
                                className="absolute top-4 right-4 text-gray-400 hover:text-red-500"
                            >
                                <X className="w-5 h-5" />
                            </button>

                            <div className="flex items-center gap-4 mb-4">
                                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-100 text-primary-700 font-bold shrink-0">{index + 1}</span>
                                <div className="flex-1">
                                    <input placeholder="Question Text" required {...register(`questions.${index}.text` as const)} className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6" />
                                </div>
                            </div>

                            <div className="pl-12 grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-medium text-gray-500">Type</label>
                                    <select {...register(`questions.${index}.type` as const)} className="mt-1 block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6">
                                        <option value="MCQ">Multiple Choice</option>
                                        <option value="DESCRIPTIVE">Descriptive Answer</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-gray-500">Marks</label>
                                    <input type="number" required min="1" {...register(`questions.${index}.marks` as const, { valueAsNumber: true })} className="mt-1 block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6" />
                                </div>
                            </div>

                            {/* Options block for MCQ */}
                            {watch(`questions.${index}.type`) === 'MCQ' && (
                                <div className="pl-12 mt-4">
                                    <label className="block text-xs font-medium text-gray-900 mb-2">Options (Check the correct answer)</label>
                                    <div className="space-y-2">
                                        {/* Simplistic pre-filled approach for demo instead of nested useFieldArray */}
                                        {[0, 1, 2, 3].map((optIdx) => (
                                            <div key={optIdx} className="flex items-center gap-2">
                                                <input
                                                    type="checkbox"
                                                    {...register(`questions.${index}.options.${optIdx}.is_correct` as const)}
                                                    className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-600"
                                                />
                                                <input
                                                    type="text"
                                                    placeholder={`Option ${optIdx + 1}`}
                                                    {...register(`questions.${index}.options.${optIdx}.text` as const)}
                                                    className="block w-full rounded-md border-0 py-1 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                        </div>
                    ))}
                </div>
            </div>

            <div className="flex items-center justify-end gap-x-6">
                <button type="button" onClick={onCancel} className="text-sm font-semibold leading-6 text-gray-900">
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={createMutation.isPending}
                    className="inline-flex items-center justify-center rounded-md bg-primary-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-50"
                >
                    {createMutation.isPending && <Activity className="w-4 h-4 mr-2 animate-spin" />}
                    Save Draft Exam
                </button>
            </div>
        </form>
    );
};

export default ExamManagement;
