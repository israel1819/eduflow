import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

const Unauthorized = () => {
    const navigate = useNavigate();

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-red-100">
                <ShieldAlert className="h-12 w-12 text-red-600" />
            </div>
            <h2 className="mt-6 text-center text-3xl font-bold tracking-tight text-gray-900">
                Access Denied
            </h2>
            <p className="mt-2 text-center text-sm text-gray-600 max-w-sm">
                You don't have the required permissions to view this page. If you believe this is a mistake, contact your administrator.
            </p>
            <div className="mt-8 flex gap-4">
                <button
                    onClick={() => navigate(-1)}
                    className="btn-secondary"
                >
                    Go Back
                </button>
                <button
                    onClick={() => navigate('/dashboard')}
                    className="btn-primary"
                >
                    Go to Dashboard
                </button>
            </div>
        </div>
    );
};

export default Unauthorized;
