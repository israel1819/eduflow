import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getUpcomingExams, startExamSession, submitExam } from '../services/exams';
import type { ExamSessionDetails, AnswerSubmit } from '../services/exams';
import { toast } from 'react-toastify';
import { Clock, Play, GraduationCap, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';
import LiveLeaderboard from '../components/common/LiveLeaderboard';

const ExamsPortal = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();

    const [activeExamSession, setActiveExamSession] = useState<ExamSessionDetails | null>(null);
    const [answers, setAnswers] = useState<Record<string, AnswerSubmit>>({});

    const { data: upcomingExamsData, isLoading: isLoadingExams } = useQuery({
        queryKey: ['upcomingExams'],
        queryFn: getUpcomingExams,
        enabled: user?.role === 'USER' && !activeExamSession,
    });

    const upcomingExams = upcomingExamsData?.data || [];

    const startSessionMutation = useMutation({
        mutationFn: startExamSession,
        onSuccess: (data) => {
            setActiveExamSession(data);
            setAnswers({});
            toast.success(`Started exam: ${data.title}`);
        },
        onError: (error: any) => {
            toast.error(error?.response?.data?.detail || 'Failed to start exam session');
        }
    });

    const submitExamMutation = useMutation({
        mutationFn: (payload: { examId: string; answers: AnswerSubmit[] }) => submitExam(payload.examId, { answers: payload.answers }),
        onSuccess: () => {
            setActiveExamSession(null);
            setAnswers({});
            toast.success('Exam submitted successfully!');
            queryClient.invalidateQueries({ queryKey: ['upcomingExams'] });
        },
        onError: (error: any) => {
            toast.error(error?.response?.data?.detail || 'Failed to submit exam');
        }
    });

    const handleOptionSelect = (questionId: string, optionId: string) => {
        setAnswers(prev => ({
            ...prev,
            [questionId]: { question_id: questionId, selected_option_id: optionId, descriptive_answer: null }
        }));
    };

    const handleDescriptiveChange = (questionId: string, text: string) => {
        setAnswers(prev => ({
            ...prev,
            [questionId]: { question_id: questionId, selected_option_id: null, descriptive_answer: text }
        }));
    };

    const handleFinalSubmit = () => {
        if (!activeExamSession) return;

        const answerList = Object.values(answers);
        if (answerList.length < activeExamSession.questions.length) {
            const confirm = window.confirm("You haven't answered all questions. Are you sure you want to submit?");
            if (!confirm) return;
        }

        submitExamMutation.mutate({
            examId: activeExamSession.exam_id,
            answers: answerList
        });
    };

    if (activeExamSession) {
        return (
            <div className="space-y-6 max-w-6xl mx-auto animate-in slide-in-from-bottom-4 duration-500">
                <div className="bg-white px-6 py-5 border-b border-gray-200 shadow rounded-lg sticky top-4 z-10 flex justify-between items-center">
                    <div>
                        <h2 className="text-xl font-bold leading-6 text-gray-900">{activeExamSession.title}</h2>
                        <p className="mt-1 text-sm text-gray-500 flex items-center">
                            <Clock className="w-4 h-4 mr-1" />
                            Duration: {activeExamSession.duration_minutes} Minutes
                        </p>
                    </div>
                    <button
                        onClick={handleFinalSubmit}
                        disabled={submitExamMutation.isPending}
                        className="inline-flex items-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50"
                    >
                        {submitExamMutation.isPending ? 'Submitting...' : 'Submit Exam'}
                    </button>
                </div>

                <div className="flex flex-col lg:flex-row gap-8">
                    {/* Questions Area */}
                    <div className="flex-1 space-y-8">
                        {activeExamSession.questions.map((q, index) => (
                            <div key={q.id} className="bg-white shadow sm:rounded-lg overflow-hidden ring-1 ring-gray-200 p-6">
                                <div className="flex justify-between items-start mb-4">
                                    <h3 className="text-lg font-medium text-gray-900">
                                        <span className="text-indigo-600 mr-2">Q{index + 1}.</span>
                                        {q.text}
                                    </h3>
                                    <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-800">
                                        {q.marks} Marks
                                    </span>
                                </div>

                                {q.type === 'MCQ' && (
                                    <div className="mt-4 space-y-3 pl-7">
                                        {q.options.map((option) => (
                                            <label
                                                key={option.id}
                                                className={`relative flex cursor-pointer rounded-lg border bg-white p-4 shadow-sm focus:outline-none transition-all ${answers[q.id]?.selected_option_id === option.id
                                                        ? 'border-indigo-600 ring-2 ring-indigo-600 bg-indigo-50/50'
                                                        : 'border-gray-300 hover:border-gray-400'
                                                    }`}
                                            >
                                                <input
                                                    type="radio"
                                                    name={`question-${q.id}`}
                                                    value={option.id}
                                                    checked={answers[q.id]?.selected_option_id === option.id}
                                                    onChange={() => handleOptionSelect(q.id, option.id)}
                                                    className="sr-only"
                                                />
                                                <span className="flex flex-1">
                                                    <span className="flex flex-col">
                                                        <span className={`block text-sm font-medium ${answers[q.id]?.selected_option_id === option.id ? 'text-indigo-900' : 'text-gray-900'}`}>
                                                            {option.text}
                                                        </span>
                                                    </span>
                                                </span>
                                                <CheckCircle
                                                    className={`h-5 w-5 text-indigo-600 ${answers[q.id]?.selected_option_id === option.id ? 'opacity-100' : 'opacity-0'
                                                        }`}
                                                />
                                            </label>
                                        ))}
                                    </div>
                                )}

                                {q.type === 'DESCRIPTIVE' && (
                                    <div className="mt-4 pl-7">
                                        <textarea
                                            rows={5}
                                            className="block w-full rounded-md border-0 py-2.5 px-3 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6"
                                            placeholder="Type your answer here..."
                                            value={answers[q.id]?.descriptive_answer || ''}
                                            onChange={(e) => handleDescriptiveChange(q.id, e.target.value)}
                                        />
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* Leaderboard Area */}
                    <div className="lg:w-80 flex-shrink-0">
                        <div className="sticky top-28">
                            <LiveLeaderboard examId={activeExamSession.exam_id} />
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-in fade-in zoom-in duration-500">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900">Exams Portal</h1>
                <p className="mt-1 text-sm text-gray-500">
                    View upcoming exams and start your active exam sessions here.
                </p>
            </div>

            <div className="bg-white shadow ring-1 ring-gray-200 sm:rounded-lg overflow-hidden h-fit">
                <div className="px-4 py-5 sm:px-6 border-b border-gray-200 bg-gray-50">
                    <h3 className="text-lg font-medium leading-6 text-gray-900 flex items-center">
                        <GraduationCap className="w-5 h-5 mr-2 text-indigo-500" />
                        Available Exams
                    </h3>
                </div>
                <ul role="list" className="divide-y divide-gray-200 bg-white">
                    {isLoadingExams ? (
                        <li className="py-12 text-center text-gray-500">
                            <div className="animate-pulse space-y-3">
                                <div className="h-4 bg-gray-200 rounded w-1/4 mx-auto"></div>
                                <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto"></div>
                            </div>
                        </li>
                    ) : upcomingExams.length === 0 ? (
                        <li className="px-4 py-12 sm:px-6 text-center">
                            <GraduationCap className="mx-auto h-12 w-12 text-gray-300 mb-3" />
                            <p className="text-lg font-medium text-gray-900">No active exams.</p>
                            <p className="text-sm text-gray-500">Wait for your instructors to schedule and publish an exam.</p>
                        </li>
                    ) : (
                        upcomingExams.map((exam) => (
                            <li key={exam.id} className="px-4 py-5 sm:px-6 hover:bg-gray-50 transition-colors">
                                <div className="flex items-center justify-between">
                                    <div className="flex-1">
                                        <h4 className="text-lg font-semibold text-gray-900">{exam.title}</h4>
                                        <div className="mt-1 flex flex-col sm:flex-row sm:space-x-4 text-sm text-gray-500">
                                            <div className="flex items-center mt-1 sm:mt-0">
                                                <Clock className="flex-shrink-0 mr-1.5 h-4 w-4 text-gray-400" />
                                                <p>Duration: {exam.duration_minutes} mins</p>
                                            </div>
                                            <div className="flex items-center mt-1 sm:mt-0">
                                                <div className="flex-shrink-0 mr-1.5 h-4 w-4 rounded-full border-2 border-gray-400" />
                                                <p>Total Marks: {exam.total_marks}</p>
                                            </div>
                                            <div className="flex items-center mt-1 sm:mt-0">
                                                <p>Starts: {format(new Date(exam.start_time), 'MMM d, yyyy h:mm a')}</p>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="ml-4 flex-shrink-0">
                                        <button
                                            onClick={() => startSessionMutation.mutate(exam.id)}
                                            disabled={startSessionMutation.isPending}
                                            className="inline-flex items-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-all disabled:opacity-50"
                                        >
                                            <Play className="w-4 h-4 mr-2" />
                                            {startSessionMutation.isPending ? 'Starting...' : 'Start Exam'}
                                        </button>
                                    </div>
                                </div>
                            </li>
                        ))
                    )}
                </ul>
            </div>
        </div>
    );
};

export default ExamsPortal;
