import apiClient from '../utils/axios';

export interface FeeCreateRequest {
    student_id: string;
    amount: number;
    description: string;
    due_date: string;
}

export const generateFee = async (data: FeeCreateRequest): Promise<any> => {
    const response = await apiClient.post('/fees', data);
    return response.data;
};
