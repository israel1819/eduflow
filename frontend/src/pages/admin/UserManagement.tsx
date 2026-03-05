import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAllUsers, registerUser, getDepartments, registerBulkUsers } from '../../services/superAdmin';
import type { RegisterRequest, UserResponse, Department } from '../../services/superAdmin';
import { toast } from 'react-toastify';
import { useForm } from 'react-hook-form';
import { Users, UserPlus, Mail, Shield, ShieldAlert, BadgeCheck, FileText, UploadCloud, AlertCircle, Banknote } from 'lucide-react';

const UserManagement = () => {
    const queryClient = useQueryClient();
    const [creationMode, setCreationMode] = useState<'single' | 'bulk' | null>(null);

    const { data: users, isLoading } = useQuery({
        queryKey: ['adminUsers'],
        queryFn: getAllUsers,
    });

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500 max-w-7xl mx-auto">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2">
                        <Users className="w-6 h-6 text-indigo-600" /> User Management
                    </h1>
                    <p className="mt-1 text-sm text-gray-500">
                        View active members and register new accounts.
                    </p>
                </div>
                <div className="flex gap-3">
                    {!creationMode && (
                        <>
                            <button
                                onClick={() => setCreationMode('single')}
                                className="inline-flex items-center rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-colors"
                            >
                                <UserPlus className="-ml-0.5 mr-1.5 h-5 w-5" aria-hidden="true" />
                                Single User
                            </button>
                            <button
                                onClick={() => setCreationMode('bulk')}
                                className="inline-flex items-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50 transition-colors"
                            >
                                <UploadCloud className="-ml-0.5 mr-1.5 h-5 w-5" aria-hidden="true" />
                                Bulk Upload
                            </button>
                        </>
                    )}
                </div>
            </div>

            {creationMode === 'single' ? (
                <RegisterUserForm onCancel={() => setCreationMode(null)} onSuccess={() => {
                    setCreationMode(null);
                    queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
                }} />
            ) : creationMode === 'bulk' ? (
                <BulkUploadUserForm onCancel={() => setCreationMode(null)} onSuccess={() => {
                    setCreationMode(null);
                    queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
                }} />
            ) : (
                <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-300">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900 sm:pl-6">Name</th>
                                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Email</th>
                                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Role</th>
                                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Status</th>
                                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Joined</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 bg-white">
                                {isLoading ? (
                                    <tr>
                                        <td colSpan={5} className="py-12 text-center text-sm text-gray-500">
                                            Loading users...
                                        </td>
                                    </tr>
                                ) : users?.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-12 text-center text-sm text-gray-500">
                                            No users found.
                                        </td>
                                    </tr>
                                ) : (
                                    users?.map((user: UserResponse) => (
                                        <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 sm:pl-6 flex items-center gap-3">
                                                <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold">
                                                    {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                                                </div>
                                                {user?.name || 'Unknown User'}
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 flex items-center gap-2">
                                                <Mail className="w-4 h-4 text-gray-400" /> {user.email}
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                                <RoleBadge role={user.role} />
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                                <span className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${user.is_active ? 'bg-green-50 text-green-700 ring-green-600/20' : 'bg-red-50 text-red-700 ring-red-600/10'}`}>
                                                    {user.is_active ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                                {new Date(user.created_at).toLocaleDateString()}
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

const RoleBadge = ({ role }: { role: string }) => {
    switch (role) {
        case 'SUPER_ADMIN':
            return <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium bg-purple-50 text-purple-700 ring-1 ring-inset ring-purple-600/20"><ShieldAlert className="w-3.5 h-3.5" /> Management</span>;
        case 'ADMIN':
            return <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20"><Shield className="w-3.5 h-3.5" /> Faculty</span>;
        case 'FINANCE':
            return <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"><Banknote className="w-3.5 h-3.5" /> Finance</span>;
        default:
            return <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20"><BadgeCheck className="w-3.5 h-3.5" /> Student</span>;
    }
}

// Form Component
const RegisterUserForm = ({ onCancel, onSuccess }: { onCancel: () => void, onSuccess: () => void }) => {
    const { register, handleSubmit, watch } = useForm<RegisterRequest>({
        defaultValues: {
            role: 'USER',
            password: 'password123'
        }
    });

    const selectedRole = watch('role');

    const { data: departments } = useQuery({
        queryKey: ['departments'],
        queryFn: getDepartments,
    });

    const createMutation = useMutation({
        mutationFn: registerUser,
        onSuccess: () => {
            toast.success('User registered successfully!');
            onSuccess();
        },
        onError: (e: any) => {
            toast.error(e?.response?.data?.detail || 'Failed to register user');
        }
    });

    const onSubmit = (data: RegisterRequest) => {
        createMutation.mutate(data);
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="bg-white shadow sm:rounded-lg p-6 ring-1 ring-gray-200">
            <h2 className="text-base font-semibold leading-7 text-gray-900 border-b border-gray-900/10 pb-4 mb-6 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-indigo-500" />
                Register New Account
            </h2>

            <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2">
                <div>
                    <label className="block text-sm font-medium leading-6 text-gray-900">Full Name</label>
                    <div className="mt-2">
                        <input type="text" required {...register('name')} className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6" />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium leading-6 text-gray-900">Email Address</label>
                    <div className="mt-2">
                        <input type="email" required {...register('email')} className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6" />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium leading-6 text-gray-900">System Role</label>
                    <select {...register('role')} className="mt-2 block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6">
                        <option value="USER">Student (USER)</option>
                        <option value="ADMIN">Faculty (ADMIN)</option>
                        <option value="FINANCE">Finance Dept (FINANCE)</option>
                        <option value="SUPER_ADMIN">Management (SUPER_ADMIN)</option>
                    </select>
                </div>

                {selectedRole !== 'SUPER_ADMIN' && selectedRole !== 'FINANCE' && (
                    <div>
                        <label className="block text-sm font-medium leading-6 text-gray-900">Department</label>
                        <select {...register('department_id')} className="mt-2 block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6">
                            <option value="">Select Department</option>
                            {departments?.map((dept: Department) => (
                                <option key={dept.id} value={dept.id}>{dept.name} ({dept.code})</option>
                            ))}
                        </select>
                    </div>
                )}

                <div>
                    <label className="block text-sm font-medium leading-6 text-gray-900">Default Password</label>
                    <div className="mt-2 text-sm text-gray-500 italic mb-2">Defaults to 'password123' if left blank.</div>
                    <div className="mt-1">
                        <input type="text" {...register('password')} placeholder="password123" className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6" />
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
                    {createMutation.isPending ? 'Registering...' : 'Complete Registration'}
                </button>
            </div>
        </form>
    );
};

const BulkUploadUserForm = ({ onCancel, onSuccess }: { onCancel: () => void, onSuccess: () => void }) => {
    const [file, setFile] = useState<File | null>(null);
    const [results, setResults] = useState<{ saved: number; errors: string[] } | null>(null);

    const uploadMutation = useMutation({
        mutationFn: registerBulkUsers,
        onSuccess: (data) => {
            setResults(data);
            if (data.saved > 0 && data.errors.length === 0) {
                toast.success(`Successfully registered ${data.saved} users!`);
                setTimeout(onSuccess, 3000);
            } else if (data.saved > 0) {
                toast.warning(`Registered ${data.saved} users, but encountered ${data.errors.length} errors.`);
            } else {
                toast.error(`Failed to register any users. ${data.errors.length} errors found.`);
            }
        },
        onError: (e: any) => {
            toast.error(e?.response?.data?.detail || 'Failed to process bulk upload');
        }
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!file) return;
        uploadMutation.mutate(file);
    };

    return (
        <div className="bg-white shadow sm:rounded-lg overflow-hidden ring-1 ring-gray-200">
            <div className="p-6 border-b border-gray-200">
                <h2 className="text-base font-semibold leading-7 text-gray-900 flex items-center gap-2">
                    <UploadCloud className="w-5 h-5 text-indigo-500" />
                    Bulk Register Users from CSV
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                    Upload a CSV file containing user details to register multiple accounts simultaneously.
                </p>
            </div>

            <div className="p-6">
                <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mb-6">
                    <div className="flex">
                        <div className="flex-shrink-0">
                            <AlertCircle className="h-5 w-5 text-blue-400" aria-hidden="true" />
                        </div>
                        <div className="ml-3">
                            <p className="text-sm text-blue-700">
                                Required Columns: <code className="bg-blue-100 px-1 py-0.5 rounded text-xs">name, email, password, role</code><br />
                                Optional Columns: <code className="bg-blue-100 px-1 py-0.5 rounded text-xs">department_id</code><br />
                                Valid Roles: <code className="bg-blue-100 px-1 py-0.5 rounded text-xs">USER, ADMIN, FINANCE, SUPER_ADMIN</code>
                            </p>
                        </div>
                    </div>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="mt-2 flex justify-center rounded-lg border border-dashed border-gray-900/25 px-6 py-10 hover:bg-gray-50 transition-colors cursor-pointer relative">
                        <input
                            type="file"
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            onChange={(e) => {
                                if (e.target.files && e.target.files.length > 0) {
                                    setFile(e.target.files[0]);
                                    setResults(null);
                                }
                            }}
                            accept=".csv"
                        />
                        <div className="text-center">
                            <FileText className="mx-auto h-12 w-12 text-gray-300" aria-hidden="true" />
                            <div className="mt-4 flex text-sm leading-6 text-gray-600 justify-center">
                                <span className="relative rounded-md bg-transparent font-semibold text-indigo-600 hover:text-indigo-500">
                                    Upload CSV file
                                </span>
                                <p className="pl-1">or drag and drop</p>
                            </div>
                            <p className="text-xs leading-5 text-gray-600">CSV up to 10MB</p>
                        </div>
                    </div>

                    {file && (
                        <div className="mt-4 flex items-center justify-between p-3 bg-gray-50 rounded-md border border-gray-200">
                            <div className="flex items-center">
                                <FileText className="w-5 h-5 text-indigo-500 mr-2" />
                                <span className="text-sm font-medium text-gray-700">{file.name}</span>
                            </div>
                            <button type="button" onClick={() => { setFile(null); setResults(null); }} className="text-sm text-red-600 hover:text-red-800">Clear</button>
                        </div>
                    )}

                    {results && (
                        <div className="mt-6 space-y-4">
                            <div className={`p-4 rounded-md border ${results.errors.length > 0 ? (results.saved > 0 ? 'bg-yellow-50 border-yellow-200' : 'bg-red-50 border-red-200') : 'bg-green-50 border-green-200'}`}>
                                <h4 className={`text-sm font-semibold mb-2 ${results.errors.length > 0 ? (results.saved > 0 ? 'text-yellow-800' : 'text-red-800') : 'text-green-800'}`}>
                                    Import Results
                                </h4>
                                <p className="text-sm font-medium text-gray-700">Successfully created: <span className="text-green-600 font-bold">{results.saved}</span> users</p>
                                <p className="text-sm font-medium text-gray-700 mt-1">Errors encountered: <span className="text-red-600 font-bold">{results.errors.length}</span></p>
                            </div>

                            {results.errors.length > 0 && (
                                <div className="bg-white border border-red-200 rounded-md shadow-sm max-h-60 overflow-y-auto">
                                    <div className="bg-red-50 px-4 py-2 border-b border-red-200">
                                        <h5 className="text-xs font-semibold text-red-800 uppercase">Error Log</h5>
                                    </div>
                                    <ul className="divide-y divide-gray-200">
                                        {results.errors.map((err, idx) => (
                                            <li key={idx} className="px-4 py-3 text-sm text-gray-600 font-mono text-xs">{err}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="mt-8 flex items-center justify-end gap-x-6 border-t border-gray-900/10 pt-6">
                        <button type="button" onClick={onCancel} className="text-sm font-semibold leading-6 text-gray-900 hover:text-gray-600 transition-colors">
                            Return
                        </button>
                        <button
                            type="submit"
                            disabled={!file || uploadMutation.isPending}
                            className="inline-flex items-center justify-center rounded-md bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50 transition-colors"
                        >
                            {uploadMutation.isPending ? 'Processing Upload...' : 'Process CSV Upload'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default UserManagement;
