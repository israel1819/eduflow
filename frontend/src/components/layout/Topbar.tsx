import { useState, useRef, useEffect } from 'react';
import { LogOut, User as UserIcon, Bell, CheckCircle2, Megaphone } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAnnouncements, markAnnouncementRead } from '../../services/announcements';
import type { AnnouncementResponse } from '../../services/announcements';

const Topbar = ({ onOpenSidebar }: { onOpenSidebar?: () => void }) => {
    const { user, logout } = useAuth();
    const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const queryClient = useQueryClient();

    const { data: announcements, isLoading } = useQuery({
        queryKey: ['announcements'],
        queryFn: getAnnouncements,
        refetchInterval: 30000, // refresh every 30s
    });

    const markReadMutation = useMutation({
        mutationFn: markAnnouncementRead,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['announcements'] });
        }
    });

    // Close dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsNotificationsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const unreadCount = announcements?.filter(a => !a.is_read).length || 0;

    const handleRead = (id: string, is_read: boolean) => {
        if (!is_read) {
            markReadMutation.mutate(id);
        }
    };

    return (
        <header className="sticky top-0 z-10 flex h-16 w-full items-center justify-between border-b border-gray-200 bg-white/80 px-6 backdrop-blur-md">
            <div className="flex items-center gap-4 lg:hidden">
                <button onClick={onOpenSidebar} className="-m-2.5 p-2.5 text-gray-700 hover:text-indigo-600 transition-colors">
                    <span className="sr-only">Open sidebar</span>
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                    </svg>
                </button>
                <span className="text-xl font-bold tracking-tight text-primary-600">EduFlow</span>
            </div>

            <div className="hidden lg:flex flex-col">
                <h2 className="text-sm font-semibold text-gray-800">Welcome back, {user?.name?.split(' ')[0]} 👋</h2>
                <span className="text-xs text-gray-500">{user?.role.replace('_', ' ')} Portal</span>
            </div>

            <div className="flex items-center gap-5">
                <div className="relative" ref={dropdownRef}>
                    <button
                        onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                        className="relative p-2 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded-full transition-colors"
                    >
                        <Bell className="h-5 w-5" />
                        {unreadCount > 0 && (
                            <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                            </span>
                        )}
                    </button>

                    {/* Notifications Dropdown */}
                    {isNotificationsOpen && (
                        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-lg bg-white shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none z-50 animate-in fade-in slide-in-from-top-2">
                            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-gray-900">Notifications</h3>
                                {unreadCount > 0 && (
                                    <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-1 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/10">
                                        {unreadCount} new
                                    </span>
                                )}
                            </div>
                            <div className="max-h-96 overflow-y-auto">
                                {isLoading ? (
                                    <div className="p-4 text-center text-sm text-gray-500 animate-pulse">Loading...</div>
                                ) : announcements?.length === 0 ? (
                                    <div className="p-8 text-center text-sm text-gray-500 flex flex-col items-center">
                                        <CheckCircle2 className="w-8 h-8 text-gray-300 mb-2" />
                                        You're all caught up!
                                    </div>
                                ) : (
                                    <div className="divide-y divide-gray-100 border-b border-gray-100">
                                        {announcements?.map((ann: AnnouncementResponse) => (
                                            <div
                                                key={ann.id}
                                                onClick={() => handleRead(ann.id, ann.is_read)}
                                                className={`p-4 hover:bg-gray-50 transition-colors cursor-pointer flex gap-4 ${!ann.is_read ? 'bg-indigo-50/30' : ''}`}
                                            >
                                                <div className="mt-1 flex-shrink-0">
                                                    <div className={`flex h-8 w-8 items-center justify-center rounded-full ${!ann.is_read ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 text-gray-500'}`}>
                                                        <Megaphone className="h-4 w-4" />
                                                    </div>
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className={`text-sm ${!ann.is_read ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}`}>
                                                        {ann.title}
                                                    </p>
                                                    <p className="mt-1 text-sm text-gray-500 line-clamp-2">
                                                        {ann.body}
                                                    </p>
                                                    <p className="mt-1 text-xs text-gray-400">
                                                        {new Date(ann.created_at).toLocaleDateString()}
                                                    </p>
                                                </div>
                                                {!ann.is_read && (
                                                    <div className="flex-shrink-0 flex items-center">
                                                        <div className="h-2 w-2 rounded-full bg-indigo-600" />
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div className="p-2 text-center">
                                <button
                                    onClick={() => setIsNotificationsOpen(false)}
                                    className="text-xs font-medium text-indigo-600 hover:text-indigo-500"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <div className="h-6 w-px bg-gray-200" />

                <div className="group relative flex items-center gap-3 cursor-pointer">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-100 text-primary-700">
                        <UserIcon className="h-5 w-5" />
                    </div>
                    <div className="hidden flex-col sm:flex">
                        <span className="text-sm font-medium text-gray-700">{user?.name}</span>
                        <span className="text-xs text-gray-500">{user?.email}</span>
                    </div>

                    {/* Simple logout dropdown */}
                    <div className="absolute right-0 top-full mt-2 hidden w-48 rounded-lg border border-gray-100 bg-white p-2 shadow-lg group-hover:block animate-in fade-in slide-in-from-top-2">
                        <button
                            onClick={() => logout()}
                            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                        >
                            <LogOut className="h-4 w-4" />
                            Sign out
                        </button>
                    </div>
                </div>
            </div>
        </header>
    );
};

export default Topbar;
