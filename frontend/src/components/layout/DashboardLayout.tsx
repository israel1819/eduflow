import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import Chatbot from '../common/Chatbot';
import ErrorBoundary from '../common/ErrorBoundary';

const DashboardLayout = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    return (
        <div className="flex min-h-screen w-full bg-gray-50">
            <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
            <div className="flex flex-1 flex-col lg:pl-64">
                <Topbar onOpenSidebar={() => setIsSidebarOpen(true)} />

                {/* Main Content Area */}
                <main className="flex-1 p-6 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both">
                    <div className="mx-auto max-w-7xl">
                        <ErrorBoundary>
                            <Outlet />
                        </ErrorBoundary>
                    </div>
                </main>
            </div>
            <Chatbot />
        </div>
    );
};

export default DashboardLayout;
