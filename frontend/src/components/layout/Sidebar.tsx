import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
    LayoutDashboard,
    CalendarCheck,
    CalendarMinus,
    CreditCard,
    GraduationCap,
    BookOpen,
    MessageSquare,
    Users,
    Megaphone,
    X,
    Banknote,
    Calendar
} from 'lucide-react';
import { clsx } from 'clsx';

const Sidebar = ({ isOpen = false, onClose }: { isOpen?: boolean, onClose?: () => void }) => {
    const { user } = useAuth();
    if (!user) return null;

    // Define links based on roles.
    const commonLinks = [
        { name: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
        { name: 'AI Chatbot', to: '/chatbot', icon: MessageSquare },
    ];

    const studentLinks = [
        { name: 'Attendance', to: '/attendance', icon: CalendarCheck },
        { name: 'Leave', to: '/leave', icon: CalendarMinus },
        { name: 'Exams Portal', to: '/exams', icon: BookOpen },
        { name: 'My Results', to: '/results', icon: GraduationCap },
        { name: 'Fees', to: '/fees', icon: CreditCard },
    ];

    const adminLinks = [
        { name: 'Class Attendance', to: '/admin/attendance', icon: CalendarCheck },
        { name: 'Leave Approvals', to: '/admin/leaves', icon: CalendarMinus },
        { name: 'Exam Management', to: '/admin/exams', icon: BookOpen },
        { name: 'Results & Grading', to: '/admin/results', icon: GraduationCap },
    ];

    const superAdminLinks = [
        { name: 'User Management', to: '/superadmin/users', icon: Users },
        { name: 'System Leaves', to: '/superadmin/leaves', icon: CalendarMinus },
        { name: 'Announcements', to: '/superadmin/announcements', icon: Megaphone },
        { name: 'Fee Generation', to: '/superadmin/fees', icon: CreditCard },
        { name: 'Timetable Mgmt', to: '/superadmin/timetables', icon: Calendar },
    ];

    const financeLinks = [
        { name: 'Fee Management', to: '/finance/fees', icon: Banknote },
    ];

    const navLinks = [
        ...commonLinks,
        ...(user.role === 'USER' ? studentLinks : []),
        ...(user.role === 'ADMIN' ? adminLinks : []),
        ...(user.role === 'FINANCE' ? financeLinks : []),
        ...(user.role === 'SUPER_ADMIN' ? [...adminLinks, ...superAdminLinks] : []),
    ];

    return (
        <>
            {/* Mobile backdrop */}
            {isOpen && (
                <div
                    className="fixed inset-0 z-40 bg-gray-900/80 backdrop-blur-sm transition-opacity lg:hidden"
                    onClick={onClose}
                />
            )}

            <aside className={clsx(
                "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-gray-200 bg-white shadow-sm transition-transform duration-300 lg:translate-x-0 lg:static lg:flex",
                isOpen ? "translate-x-0" : "-translate-x-full"
            )}>
                <div className="flex h-16 shrink-0 items-center justify-between px-6">
                    <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded bg-primary-600 text-white font-bold">
                            E
                        </div>
                        <span className="text-xl font-bold tracking-tight text-gray-900">EduFlow</span>
                    </div>
                    {/* Mobile close button */}
                    <button onClick={onClose} className="lg:hidden -mr-2 p-2 text-gray-500 hover:text-gray-900">
                        <X className="h-6 w-6" />
                    </button>
                </div>

                <nav className="flex flex-1 flex-col gap-1 p-4 overflow-y-auto">
                    {navLinks.map((link) => {
                        const Icon = link.icon;
                        return (
                            <NavLink
                                key={link.to}
                                to={link.to}
                                onClick={onClose}
                                className={({ isActive }) =>
                                    clsx(
                                        'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-all group',
                                        isActive
                                            ? 'bg-primary-50 text-primary-700'
                                            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                    )
                                }
                            >
                                {({ isActive }) => (
                                    <>
                                        <Icon
                                            className={clsx(
                                                'h-5 w-5 shrink-0 transition-colors',
                                                isActive ? 'text-primary-600' : 'text-gray-400 group-hover:text-gray-500'
                                            )}
                                        />
                                        {link.name}
                                    </>
                                )}
                            </NavLink>
                        );
                    })}
                </nav>

                <div className="p-4 border-t border-gray-100">
                    <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-3">
                        <div className="h-2 w-2 rounded-full bg-green-500 ring-2 ring-green-100 animate-pulse"></div>
                        <span className="text-xs font-medium text-gray-600">System Online</span>
                    </div>
                </div>
            </aside>
        </>
    );
};

export default Sidebar;
