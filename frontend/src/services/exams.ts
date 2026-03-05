import apiClient from '@/utils/axios';
import type { PaginatedResponse } from '@/types';

export interface Exam {
    id: string;
    title: string;
    description: string;
    department_id: string;
    created_by: string;
    start_time: string;
    duration_minutes: number;
    total_marks: number;
    status: 'DRAFT' | 'PUBLISHED' | 'COMPLETED';
    admin_comment?: string | null;
    admin_results_comment?: string | null;
    created_at: string;
}

export const getUpcomingExams = async (): Promise<PaginatedResponse<Exam>> => {
    const response = await apiClient.get('/exams');
    // The backend returns an array of exams directly, we need to wrap it into PaginatedResponse
    return {
        data: response.data,
        total: response.data.length,
        page: 1,
        size: response.data.length,
    };
};

export interface ExamOption {
    id: string;
    text: string;
}

export interface ExamQuestion {
    id: string;
    text: string;
    type: 'MCQ' | 'DESCRIPTIVE';
    marks: number;
    order: number;
    options: ExamOption[];
}

export interface ExamSessionDetails {
    exam_id: string;
    title: string;
    duration_minutes: number;
    questions: ExamQuestion[];
}

export interface AnswerSubmit {
    question_id: string;
    selected_option_id?: string | null;
    descriptive_answer?: string | null;
}

export interface ExamSubmitPayload {
    answers: AnswerSubmit[];
}

export interface SubmissionResponse {
    id: string;
    total_score: number | null;
    is_pending_review: boolean;
    submitted_at: string;
}

export const startExamSession = async (examId: string): Promise<ExamSessionDetails> => {
    const response = await apiClient.get(`/exams/${examId}/start`);
    return response.data;
};

export const submitExam = async (examId: string, payload: ExamSubmitPayload): Promise<SubmissionResponse> => {
    const response = await apiClient.post(`/exams/${examId}/submit`, payload);
    return response.data;
};

// --- Admin Exam Management ---

export interface OptionCreateRequest {
    text: string;
    is_correct: boolean;
}

export interface QuestionCreateRequest {
    text: string;
    type: 'MCQ' | 'DESCRIPTIVE';
    marks: number;
    order: number;
    options: OptionCreateRequest[];
}

export interface ExamCreateRequest {
    title: string;
    description?: string;
    start_time: string; // ISO String
    duration_minutes: number;
    total_marks: number;
    department_id?: string;
    questions: QuestionCreateRequest[];
}

export const createExam = async (data: ExamCreateRequest): Promise<{ id: string; title: string; status: string }> => {
    const response = await apiClient.post('/exams', data);
    return response.data;
};

export const publishExam = async (examId: string): Promise<{ message: string }> => {
    const response = await apiClient.patch(`/exams/${examId}/publish`);
    return response.data;
};

export const addExamComment = async (examId: string, comment: string): Promise<{ message: string }> => {
    const response = await apiClient.patch(`/exams/${examId}/comment?comment=${encodeURIComponent(comment)}`);
    return response.data;
};
