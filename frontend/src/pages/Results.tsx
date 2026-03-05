import { useAuth } from '../context/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { getMyResults } from '../services/results';
import { Award, Trophy, Target, TrendingUp, BookOpen, FileText } from 'lucide-react';

const Results = () => {
    const { user } = useAuth();
    const { data: results, isLoading } = useQuery({
        queryKey: ['myResults'],
        queryFn: getMyResults,
        enabled: user?.role === 'USER',
    });

    const getGradeColor = (grade: string) => {
        switch (grade) {
            case 'A+':
            case 'A':
                return 'text-green-600 bg-green-50 ring-green-600/20';
            case 'B':
                return 'text-blue-600 bg-blue-50 ring-blue-600/20';
            case 'C':
                return 'text-amber-600 bg-amber-50 ring-amber-600/20';
            case 'D':
                return 'text-orange-600 bg-orange-50 ring-orange-600/20';
            default:
                return 'text-red-600 bg-red-50 ring-red-600/20';
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900">My Results</h1>
                <p className="mt-1 text-sm text-gray-500">
                    View your academic performance, grades, and class rankings here.
                </p>
            </div>

            <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden h-fit">
                <div className="px-4 py-5 sm:px-6 border-b border-gray-200 bg-gray-50">
                    <h3 className="text-lg font-medium leading-6 text-gray-900 flex items-center">
                        <Award className="w-5 h-5 mr-2 text-indigo-500" />
                        Published Results
                    </h3>
                </div>
                {/* Results Table */}
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-300">
                        <thead className="bg-gray-50">
                            <tr>
                                <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900 sm:pl-6">Exam & Subject</th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Score</th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Grade</th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Class Avg</th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Rank</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 bg-white">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-gray-500">
                                        <div className="animate-pulse space-y-3">
                                            <div className="h-4 bg-gray-200 rounded w-1/4 mx-auto"></div>
                                            <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto"></div>
                                        </div>
                                    </td>
                                </tr>
                            ) : !results || results.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-12 sm:px-6 text-center">
                                        <FileText className="mx-auto h-12 w-12 text-gray-300 mb-3" />
                                        <p className="text-lg font-medium text-gray-900">No results found.</p>
                                        <p className="text-sm text-gray-500">Once your exams are graded and published, they will appear here.</p>
                                    </td>
                                </tr>
                            ) : (
                                results.map((result, idx) => (
                                    <tr key={idx} className="hover:bg-gray-50 transition-colors">
                                        <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm sm:pl-6">
                                            <div className="font-medium text-gray-900 flex items-center">
                                                <BookOpen className="w-4 h-4 mr-2 text-indigo-400" />
                                                {result.subject_name}
                                            </div>
                                            <div className="text-gray-500 mt-1 pl-6">{result.exam_title}</div>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                            <div className="flex items-center space-x-2">
                                                <Target className="w-4 h-4 text-gray-400" />
                                                <span className="font-semibold text-gray-900">{result.marks_obtained}</span>
                                                <span>/ {result.max_marks}</span>
                                            </div>
                                            {/* Progress bar for visualization */}
                                            <div className="mt-2 w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
                                                <div className="bg-indigo-600 h-1.5 rounded-full" style={{ width: `${(result.marks_obtained / result.max_marks) * 100}%` }}></div>
                                            </div>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-sm">
                                            <span className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${getGradeColor(result.grade)}`}>
                                                {result.grade}
                                            </span>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                            <div className="flex items-center space-x-2">
                                                <TrendingUp className="w-4 h-4 text-gray-400" />
                                                <span>{result.class_average}</span>
                                            </div>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                            <div className="flex items-center space-x-2">
                                                <Trophy className={`w-4 h-4 ${result.rank === 1 ? 'text-yellow-500' : result.rank === 2 ? 'text-gray-400' : result.rank === 3 ? 'text-amber-700' : 'text-gray-300'}`} />
                                                <span className="font-medium text-gray-900">Rank {result.rank}</span>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default Results;
