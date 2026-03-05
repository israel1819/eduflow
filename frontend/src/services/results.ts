import apiClient from '@/utils/axios';

export interface ResultRecord {
    exam_title: string;
    subject_name: string;
    marks_obtained: number;
    max_marks: number;
    grade: string;
    rank: number;
    class_average: number;
}

export const getMyResults = async (): Promise<ResultRecord[]> => {
    const response = await apiClient.get('/results/my');
    return response.data;
};

export interface ClassResult {
    student_name: string;
    student_email: string;
    subject: string;
    marks_obtained: number;
    max_marks: number;
    grade: string;
    is_published: boolean;
}

export const getClassResults = async (examId: string): Promise<ClassResult[]> => {
    const response = await apiClient.get(`/results/class/${examId}`);
    return response.data;
};

export const addExamResultsComment = async (examId: string, comment: string): Promise<{ message: string }> => {
    const response = await apiClient.patch(`/exams/${examId}/results_comment?comment=${encodeURIComponent(comment)}`);
    return response.data;
};
