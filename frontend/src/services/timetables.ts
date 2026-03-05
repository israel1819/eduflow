import apiClient from '../utils/axios';

export interface TimetableResponse {
    id: string;
    title: string;
    type: 'CLASS' | 'EXAM';
    department_id?: string;
    semester?: string;
    file_url?: string;
    created_at: string;
}

export interface TimetableCreate {
    title: string;
    type: 'CLASS' | 'EXAM';
    department_id?: string;
    semester?: string;
    file_url?: string;
}

export const getTimetables = async (type?: 'CLASS' | 'EXAM'): Promise<TimetableResponse[]> => {
    const params = type ? { type } : {};
    const response = await apiClient.get('/timetables/', { params });
    return response.data;
};

export const createTimetable = async (data: TimetableCreate): Promise<TimetableResponse> => {
    const response = await apiClient.post('/timetables/', data);
    return response.data;
};

export const deleteTimetable = async (id: string): Promise<void> => {
    await apiClient.delete(`/timetables/${id}`);
};
