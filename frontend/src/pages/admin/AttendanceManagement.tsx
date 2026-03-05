import { useState, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { uploadAttendanceCsv, markManualAttendance } from '../../services/attendanceAdmin';
import type { ManualAttendanceDto } from '../../services/attendanceAdmin';
import { toast } from 'react-toastify';
import { Upload, FileText, CheckCircle, AlertCircle, CalendarCheck } from 'lucide-react';

const AttendanceManagement = () => {
    const [activeTab, setActiveTab] = useState<'upload' | 'manual'>('upload');
    const [file, setFile] = useState<File | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [manualData, setManualData] = useState<ManualAttendanceDto>({
        student_id: '',
        subject_id: '',
        date: new Date().toISOString().split('T')[0],
        status: 'PRESENT'
    });

    const uploadMutation = useMutation({
        mutationFn: uploadAttendanceCsv,
        onSuccess: (data) => {
            toast.success(`Successfully recorded ${data.saved} attendance records.`);
            if (data.absent_notified > 0) {
                toast.info(`${data.absent_notified} absence alerts sent.`);
            }
            if (data.errors && data.errors.length > 0) {
                toast.warning(`${data.errors.length} rows encountered errors.`);
                console.warn('Upload errors:', data.errors);
            }
            setFile(null);
        },
        onError: (error: any) => {
            toast.error(error?.response?.data?.detail || 'Failed to upload CSV file');
        }
    });

    const manualMutation = useMutation({
        mutationFn: markManualAttendance,
        onSuccess: () => {
            toast.success('Attendance recorded successfully.');
            setManualData(prev => ({ ...prev, student_id: '' })); // clear just the student ID for fast entry
        },
        onError: (error: any) => {
            toast.error(error?.response?.data?.detail || 'Failed to record attendance');
        }
    });

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            const selected = e.target.files[0];
            if (!selected.name.endsWith('.csv')) {
                toast.error("Please upload a valid CSV file.");
                return;
            }
            setFile(selected);
        }
    };

    const handleUploadSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!file) return;
        uploadMutation.mutate(file);
    };

    const handleManualSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!manualData.student_id || !manualData.subject_id) {
            toast.error("Student ID and Subject ID are required.");
            return;
        }
        manualMutation.mutate(manualData);
    };

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500 max-w-4xl mx-auto">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900">Attendance Management</h1>
                <p className="mt-1 text-sm text-gray-500">
                    Upload class CSV sheets or record daily presence for individual students.
                </p>
            </div>

            <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden">
                <div className="border-b border-gray-200">
                    <nav className="-mb-px flex" aria-label="Tabs">
                        <button
                            onClick={() => setActiveTab('upload')}
                            className={`${activeTab === 'upload' ? 'border-primary-500 text-primary-600 bg-primary-50/50' : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'} w-1/2 py-4 px-1 text-center border-b-2 font-medium text-sm flex items-center justify-center transition-colors`}
                        >
                            <Upload className="w-4 h-4 mr-2" />
                            Upload CSV Tracker
                        </button>
                        <button
                            onClick={() => setActiveTab('manual')}
                            className={`${activeTab === 'manual' ? 'border-primary-500 text-primary-600 bg-primary-50/50' : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'} w-1/2 py-4 px-1 text-center border-b-2 font-medium text-sm flex items-center justify-center transition-colors`}
                        >
                            <CalendarCheck className="w-4 h-4 mr-2" />
                            Manual Entry
                        </button>
                    </nav>
                </div>

                <div className="p-6">
                    {/* Upload Section */}
                    {activeTab === 'upload' && (
                        <div className="space-y-6">
                            <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4">
                                <div className="flex">
                                    <div className="flex-shrink-0">
                                        <AlertCircle className="h-5 w-5 text-yellow-400" aria-hidden="true" />
                                    </div>
                                    <div className="ml-3">
                                        <p className="text-sm text-yellow-700">
                                            Please ensure your CSV follows the exact format: <br />
                                            <code className="bg-yellow-100 px-1 py-0.5 rounded text-xs">student_email,date,status,subject_id</code>
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <form onSubmit={handleUploadSubmit} className="space-y-4">
                                <div
                                    className="mt-2 flex justify-center rounded-lg border border-dashed border-gray-900/25 px-6 py-10 hover:bg-gray-50 transition-colors cursor-pointer"
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    <div className="text-center">
                                        <FileText className="mx-auto h-12 w-12 text-gray-300" aria-hidden="true" />
                                        <div className="mt-4 flex text-sm leading-6 text-gray-600 justify-center">
                                            <label
                                                htmlFor="file-upload"
                                                className="relative cursor-pointer rounded-md bg-transparent font-semibold text-primary-600 focus-within:outline-none focus-within:ring-2 focus-within:ring-primary-600 focus-within:ring-offset-2 hover:text-primary-500"
                                            >
                                                <span>Upload a file</span>
                                                <input id="file-upload" name="file-upload" type="file" className="sr-only" ref={fileInputRef} onChange={handleFileChange} accept=".csv" />
                                            </label>
                                            <p className="pl-1">or drag and drop</p>
                                        </div>
                                        <p className="text-xs leading-5 text-gray-600">CSV up to 5MB</p>
                                    </div>
                                </div>

                                {file && (
                                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-md border border-gray-200">
                                        <div className="flex items-center">
                                            <CheckCircle className="w-5 h-5 text-green-500 mr-2" />
                                            <span className="text-sm font-medium text-gray-700">{file.name}</span>
                                        </div>
                                        <button type="button" onClick={() => setFile(null)} className="text-sm text-red-600 hover:text-red-800">Remove</button>
                                    </div>
                                )}

                                <div className="mt-5 sm:mt-6">
                                    <button
                                        type="submit"
                                        disabled={!file || uploadMutation.isPending}
                                        className="inline-flex w-full justify-center rounded-md bg-primary-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-50 transition-colors"
                                    >
                                        {uploadMutation.isPending ? 'Processing Upload...' : 'Upload & Sync Attendance'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {/* Manual Entry Section */}
                    {activeTab === 'manual' && (
                        <form onSubmit={handleManualSubmit} className="space-y-6">
                            <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2">
                                <div>
                                    <label htmlFor="student_id" className="block text-sm font-medium leading-6 text-gray-900">Student ID</label>
                                    <div className="mt-2">
                                        <input
                                            type="text"
                                            id="student_id"
                                            required
                                            value={manualData.student_id}
                                            onChange={(e) => setManualData({ ...manualData, student_id: e.target.value })}
                                            className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6"
                                            placeholder="e.g. uuid-of-student"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="subject_id" className="block text-sm font-medium leading-6 text-gray-900">Subject ID</label>
                                    <div className="mt-2">
                                        <input
                                            type="text"
                                            id="subject_id"
                                            required
                                            value={manualData.subject_id}
                                            onChange={(e) => setManualData({ ...manualData, subject_id: e.target.value })}
                                            className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="date" className="block text-sm font-medium leading-6 text-gray-900">Date</label>
                                    <div className="mt-2">
                                        <input
                                            type="date"
                                            id="date"
                                            required
                                            value={manualData.date}
                                            onChange={(e) => setManualData({ ...manualData, date: e.target.value })}
                                            className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="status" className="block text-sm font-medium leading-6 text-gray-900">Status</label>
                                    <div className="mt-2">
                                        <select
                                            id="status"
                                            required
                                            value={manualData.status}
                                            onChange={(e) => setManualData({ ...manualData, status: e.target.value as any })}
                                            className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6"
                                        >
                                            <option value="PRESENT">Present</option>
                                            <option value="ABSENT">Absent</option>
                                            <option value="LATE">Late</option>
                                            <option value="EXCUSED">Excused</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-gray-50 border-t border-gray-200 -mx-6 -mb-6 px-6 py-4 flex justify-end">
                                <button
                                    type="submit"
                                    disabled={manualMutation.isPending}
                                    className="inline-flex justify-center rounded-md bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-50 transition-colors"
                                >
                                    {manualMutation.isPending ? 'Saving...' : 'Record Attendance'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AttendanceManagement;
