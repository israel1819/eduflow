import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createAnnouncement } from '../../services/announcements';
import type { AnnouncementCreateRequest } from '../../services/announcements';
import { toast } from 'react-toastify';
import { useForm } from 'react-hook-form';
import { Bell, Send, Users, Shield, Clock } from 'lucide-react';

const Announcements = () => {
    const queryClient = useQueryClient();
    const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<AnnouncementCreateRequest>({
        defaultValues: {
            target_role: 'ALL',
        }
    });

    const [scheduleEnabled, setScheduleEnabled] = useState(false);

    const createMutation = useMutation({
        mutationFn: createAnnouncement,
        onSuccess: () => {
            toast.success('Announcement broadcast successfully!');
            reset();
            setScheduleEnabled(false);
            queryClient.invalidateQueries({ queryKey: ['adminAnnouncements'] });
        },
        onError: (e: any) => {
            toast.error(e?.response?.data?.detail || 'Failed to dispatch announcement');
        }
    });

    const onSubmit = (data: AnnouncementCreateRequest) => {
        const payload = { ...data };
        if (!scheduleEnabled) {
            delete payload.scheduled_at;
        } else if (payload.scheduled_at) {
            // Convert to proper ISO
            payload.scheduled_at = new Date(payload.scheduled_at).toISOString();
        }
        createMutation.mutate(payload);
    };

    const selectedRole = watch('target_role');

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500 max-w-4xl mx-auto">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2">
                    <Bell className="w-6 h-6 text-indigo-600" /> Broadcast Center
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                    Create and dispatch system-wide or role-specific announcements.
                </p>
            </div>

            <div className="bg-white shadow sm:rounded-lg overflow-hidden border border-gray-200">
                <div className="px-4 py-5 sm:p-6">
                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                        <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-6">

                            <div className="sm:col-span-4">
                                <label className="block text-sm font-medium leading-6 text-gray-900">Broadcast Title</label>
                                <div className="mt-2">
                                    <input
                                        type="text"
                                        {...register('title', { required: 'Title is required', minLength: { value: 3, message: 'Minimum 3 characters' } })}
                                        placeholder="e.g. End of Semester Exam Schedule"
                                        className="block w-full rounded-md border-0 py-2 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6"
                                    />
                                    {errors.title && <p className="mt-2 text-sm text-red-600">{errors.title.message}</p>}
                                </div>
                            </div>

                            <div className="sm:col-span-2">
                                <label className="block text-sm font-medium leading-6 text-gray-900">Target Audience</label>
                                <div className="mt-2">
                                    <select
                                        {...register('target_role')}
                                        className="block w-full rounded-md border-0 py-2 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6"
                                    >
                                        <option value="ALL">Everyone (All Users)</option>
                                        <option value="USER">Students Only</option>
                                        <option value="ADMIN">Faculty Only</option>
                                    </select>
                                </div>
                            </div>

                            <div className="sm:col-span-6">
                                <label className="block text-sm font-medium leading-6 text-gray-900">Message Body</label>
                                <div className="mt-2">
                                    <textarea
                                        rows={4}
                                        {...register('body', { required: 'Message cannot be empty' })}
                                        placeholder="Write your announcement here..."
                                        className="block w-full rounded-md border-0 py-2 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6"
                                    />
                                    {errors.body && <p className="mt-2 text-sm text-red-600">{errors.body.message}</p>}
                                </div>
                            </div>

                            <div className="sm:col-span-6 border-t border-gray-900/10 pt-6">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="text-sm font-medium leading-6 text-gray-900 flex items-center gap-2">
                                            <Clock className="w-4 h-4 text-indigo-500" /> Schedule Delivery (Optional)
                                        </h3>
                                        <p className="mt-1 text-sm text-gray-500">Delay this broadcast to a specific date and time.</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setScheduleEnabled(!scheduleEnabled)}
                                        className={`${scheduleEnabled ? 'bg-indigo-600' : 'bg-gray-200'} relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2`}
                                    >
                                        <span className="sr-only">Use setting</span>
                                        <span className={`${scheduleEnabled ? 'translate-x-5' : 'translate-x-0'} pointer-events-none relative inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out`}></span>
                                    </button>
                                </div>

                                {scheduleEnabled && (
                                    <div className="mt-4 max-w-sm">
                                        <input
                                            type="datetime-local"
                                            {...register('scheduled_at', { required: scheduleEnabled ? 'Date required' : false })}
                                            className="block w-full rounded-md border-0 py-2 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6"
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="mt-8 flex items-center justify-end border-t border-gray-900/10 pt-6">
                            <button
                                type="submit"
                                disabled={createMutation.isPending}
                                className="inline-flex items-center justify-center rounded-md bg-indigo-600 px-8 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50 transition-colors"
                            >
                                {createMutation.isPending ? 'Dispatching...' : (
                                    <>
                                        <Send className="w-4 h-4 mr-2" /> Dispatch Announcement
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                <div className="rounded-md bg-blue-50 p-4 border border-blue-200 flex">
                    <Users className="h-5 w-5 text-blue-400 mr-3 shrink-0" />
                    <p className="text-sm text-blue-700">
                        <strong>Targeting "{selectedRole}":</strong> This will notify exactly the users matching that profile. All users will see it on their dash if applicable.
                    </p>
                </div>
                <div className="rounded-md bg-purple-50 p-4 border border-purple-200 flex">
                    <Shield className="h-5 w-5 text-purple-400 mr-3 shrink-0" />
                    <p className="text-sm text-purple-700">
                        <strong>Email & Push Integration:</strong> Announcements are wired directly into the Celery task queue for mass-delivery.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Announcements;
