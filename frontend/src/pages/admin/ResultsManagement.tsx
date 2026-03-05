import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../utils/axios';
import { toast } from 'react-toastify';
import { FileText, CheckCircle, AlertCircle, Activity, GraduationCap, Eye, MessageSquare } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getUpcomingExams } from '../../services/exams';
import { getClassResults, addExamResultsComment } from '../../services/results';

const ResultsManagement = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [file, setFile] = useState<File | null>(null);
    const [examPublishId, setExamPublishId] = useState('');
    const [selectedViewExamId, setSelectedViewExamId] = useState<string | null>(null);

    const { data: examsData, isLoading: examsLoading } = useQuery({
        queryKey: ['adminExams'],
        queryFn: getUpcomingExams,
    });
    const exams = examsData?.data || [];

    const { data: classResults, isLoading: resultsLoading } = useQuery({
        queryKey: ['classResults', selectedViewExamId],
        queryFn: () => getClassResults(selectedViewExamId!),
        enabled: !!selectedViewExamId,
    });

    const uploadMutation = useMutation({
        mutationFn: async (csvFile: File) => {
            const formData = new FormData();
            formData.append('file', csvFile);
            const response = await apiClient.post('/results/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            return response.data;
        },
        onSuccess: (data) => {
            toast.success(`Successfully uploaded ${data.saved} result records.`);
            if (data.errors && data.errors.length > 0) {
                toast.warning(`${data.errors.length} rows encountered errors.`);
                console.warn('Upload errors:', data.errors);
            }
            setFile(null);
            queryClient.invalidateQueries({ queryKey: ['adminExams'] });
        },
        onError: (error: any) => {
            toast.error(error?.response?.data?.detail || 'Failed to upload CSV file');
        }
    });

    const publishMutation = useMutation({
        mutationFn: async (id: string) => {
            const response = await apiClient.patch(`/results/${id}/publish`);
            return response.data;
        },
        onSuccess: () => {
            toast.success('Results published successfully!');
            setExamPublishId('');
            queryClient.invalidateQueries({ queryKey: ['adminExams'] });
        },
        onError: (error: any) => {
            toast.error(error?.response?.data?.detail || 'Failed to publish results');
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

    const commentMutation = useMutation({
        mutationFn: ({ id, comment }: { id: string, comment: string }) => addExamResultsComment(id, comment),
        onSuccess: () => {
            toast.success('Remark added successfully!');
            queryClient.invalidateQueries({ queryKey: ['adminExams'] });
        },
        onError: () => toast.error('Failed to add remark')
    });

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500 max-w-4xl mx-auto">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900">Results & Grading</h1>
                <p className="mt-1 text-sm text-gray-500">
                    Upload student marks via CSV or publish calculated results.
                </p>
            </div>

            {/* Conditional Roles View */}
            {user?.role !== 'SUPER_ADMIN' && (
                <>
                    {/* Upload Section */}
                    <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden p-6 hidden">
                        <div className="flex items-center mb-4">
                            <GraduationCap className="w-5 h-5 mr-2 text-indigo-500" />
                            <h3 className="text-lg font-medium leading-6 text-gray-900">Upload External Marks (CSV)</h3>
                        </div>
                    </div>

                    <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden p-6">
                        <div className="flex items-center mb-4">
                            <GraduationCap className="w-5 h-5 mr-2 text-indigo-500" />
                            <h3 className="text-lg font-medium leading-6 text-gray-900">Upload External Marks (CSV)</h3>
                        </div>

                        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6">
                            <div className="flex">
                                <div className="flex-shrink-0">
                                    <AlertCircle className="h-5 w-5 text-yellow-400" aria-hidden="true" />
                                </div>
                                <div className="ml-3">
                                    <p className="text-sm text-yellow-700">
                                        Please ensure your CSV follows the exact format: <br />
                                        <code className="bg-yellow-100 px-1 py-0.5 rounded text-xs">student_email, subject_name, marks_obtained, max_marks, exam_id</code>
                                    </p>
                                </div>
                            </div>
                        </div>

                        <form onSubmit={handleUploadSubmit} className="space-y-4">
                            <div className="mt-2 flex justify-center rounded-lg border border-dashed border-gray-900/25 px-6 py-10 hover:bg-gray-50 transition-colors cursor-pointer relative">
                                <input id="file-upload" name="file-upload" type="file" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" onChange={handleFileChange} accept=".csv" />
                                <div className="text-center">
                                    <FileText className="mx-auto h-12 w-12 text-gray-300" aria-hidden="true" />
                                    <div className="mt-4 flex text-sm leading-6 text-gray-600 justify-center">
                                        <span className="relative rounded-md bg-transparent font-semibold text-primary-600 hover:text-primary-500">
                                            Upload a file
                                        </span>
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
                                    {uploadMutation.isPending ? 'Processing Upload...' : 'Upload & Sync Marks'}
                                </button>
                            </div>
                        </form>
                    </div>

                    {/* Publish Section */}
                    <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-medium leading-6 text-gray-900">Publish Final Results</h3>
                        </div>
                        <p className="text-sm text-gray-500 mb-4">
                            Publishing results makes them visible on the Student Portal. This will also send email and push notifications to all students who participated.
                        </p>
                        <div className="flex items-end gap-4">
                            <div className="flex-1">
                                <label className="block text-sm font-medium leading-6 text-gray-900">Target Exam UUID</label>
                                <input
                                    type="text"
                                    value={examPublishId}
                                    onChange={(e) => setExamPublishId(e.target.value)}
                                    placeholder="e.g. 123e4567-e89b-12d3..."
                                    className="mt-2 block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    if (!examPublishId.trim()) return;
                                    if (confirm('Are you sure you want to publish the results for this exam?')) {
                                        publishMutation.mutate(examPublishId.trim());
                                    }
                                }}
                                disabled={publishMutation.isPending || !examPublishId.trim()}
                                className="inline-flex items-center justify-center rounded-md bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm ring-1 ring-inset ring-indigo-300 hover:bg-indigo-500 transition-colors disabled:opacity-50"
                            >
                                {publishMutation.isPending && <Activity className="w-4 h-4 mr-2 animate-spin" />}
                                Publish To Students
                            </button>
                        </div>
                    </div>
                </>
            )}

            {/* Shared Viewer Section */}
            <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden p-6">
                <div className="flex items-center mb-4">
                    <Eye className="w-5 h-5 mr-2 text-indigo-500" />
                    <h3 className="text-lg font-medium leading-6 text-gray-900">View Examination Results</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Exam List */}
                    <div className="md:col-span-1 border-r border-gray-200 pr-4">
                        <label className="block text-sm font-medium leading-6 text-gray-900 mb-2">Select Exam</label>
                        {examsLoading ? (
                            <p className="text-sm text-gray-500 animate-pulse">Loading exams...</p>
                        ) : exams.length === 0 ? (
                            <p className="text-sm text-gray-500">No exams available to show results.</p>
                        ) : (
                            <ul className="space-y-2 max-h-96 overflow-y-auto">
                                {exams.map((exam: any) => (
                                    <li
                                        key={exam.id}
                                        onClick={() => setSelectedViewExamId(exam.id)}
                                        className={`p-3 rounded-md cursor-pointer text-sm font-medium transition-colors ${selectedViewExamId === exam.id ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-transparent'
                                            }`}
                                    >
                                        <div className="truncate mb-1">{exam.title}</div>
                                        <div className="text-xs text-gray-500 font-normal">
                                            Status: <span className={exam.status === 'PUBLISHED' ? 'text-green-600' : 'text-gray-500'}>{exam.status}</span>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    {/* Results Table & Comments */}
                    <div className="md:col-span-2 space-y-4">
                        {!selectedViewExamId ? (
                            <div className="h-full flex flex-col items-center justify-center text-gray-400 p-8 border-2 border-dashed border-gray-200 rounded-lg">
                                <GraduationCap className="w-12 h-12 mb-2 opacity-50" />
                                <p>Select an exam to view its class results.</p>
                            </div>
                        ) : resultsLoading ? (
                            <div className="p-8 text-center text-sm text-gray-500 animate-pulse">Loading results...</div>
                        ) : classResults?.length === 0 ? (
                            <div className="p-8 text-center text-sm text-gray-500">No results have been uploaded for this exam yet.</div>
                        ) : (
                            <div className="space-y-6">
                                {/* Table */}
                                <div className="ring-1 ring-gray-200 rounded-lg overflow-hidden">
                                    <table className="min-w-full divide-y divide-gray-300">
                                        <thead className="bg-gray-50">
                                            <tr>
                                                <th className="px-3 py-3 text-left text-xs font-semibold text-gray-900">Student</th>
                                                <th className="px-3 py-3 text-left text-xs font-semibold text-gray-900">Subject</th>
                                                <th className="px-3 py-3 text-left text-xs font-semibold text-gray-900">Score</th>
                                                <th className="px-3 py-3 text-left text-xs font-semibold text-gray-900">Grade</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-200 bg-white">
                                            {classResults?.slice(0, 10).map((r, idx) => (
                                                <tr key={idx}>
                                                    <td className="px-3 py-3 text-sm text-gray-900 truncate">
                                                        <div className="font-medium">{r.student_name}</div>
                                                        <div className="text-gray-500 text-xs">{r.student_email}</div>
                                                    </td>
                                                    <td className="px-3 py-3 text-sm text-gray-500">{r.subject}</td>
                                                    <td className="px-3 py-3 text-sm text-gray-500">{r.marks_obtained}/{r.max_marks}</td>
                                                    <td className="px-3 py-3 text-sm text-gray-500 font-medium">{r.grade}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                    {(classResults?.length || 0) > 10 && (
                                        <div className="bg-gray-50 p-2 text-center text-xs text-gray-500 border-t border-gray-200">
                                            Showing first 10 results. Export functionality coming soon.
                                        </div>
                                    )}
                                </div>

                                {/* Super Admin Comments */}
                                {(() => {
                                    const selectedExamData = exams.find((e: any) => e.id === selectedViewExamId);
                                    if (!selectedExamData) return null;

                                    if (user?.role === 'SUPER_ADMIN') {
                                        return (
                                            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                                                <label className="flex items-center text-xs font-medium text-gray-700 mb-2">
                                                    <MessageSquare className="w-4 h-4 mr-1 text-gray-400" /> Super Admin Assessment Remarks
                                                </label>
                                                <textarea
                                                    defaultValue={selectedExamData.admin_results_comment || ''}
                                                    onBlur={(e) => {
                                                        if (e.target.value !== (selectedExamData.admin_results_comment || '')) {
                                                            commentMutation.mutate({ id: selectedExamData.id, comment: e.target.value });
                                                        }
                                                    }}
                                                    rows={3}
                                                    className="block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6"
                                                    placeholder="Add a remark on the class performance..."
                                                />
                                            </div>
                                        );
                                    } else if (selectedExamData.admin_results_comment) {
                                        return (
                                            <div className="bg-blue-50 text-blue-800 text-sm px-4 py-3 rounded-md flex items-start">
                                                <MessageSquare className="w-5 h-5 mr-2 text-blue-500 mt-0.5" />
                                                <div>
                                                    <p className="font-semibold text-xs mb-0.5 text-blue-600">SUPER ADMIN REMARK</p>
                                                    <p>{selectedExamData.admin_results_comment}</p>
                                                </div>
                                            </div>
                                        );
                                    }
                                    return null;
                                })()}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ResultsManagement;
