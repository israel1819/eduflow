import apiClient from '@/utils/axios';
import type { PaginatedResponse } from '@/types';

export interface FeeRecord {
    id: string;
    student_id: string;
    fee_type: string;
    amount: number;
    due_date: string;
    semester: string;
    status: 'PENDING' | 'PAID' | 'OVERDUE';
    payment_id?: string;
    created_at: string;
    updated_at?: string;
}

export const getStudentFees = async (): Promise<PaginatedResponse<FeeRecord>> => {
    const response = await apiClient.get('/fees/my');
    // The backend returns { total_pending: ..., total_paid: ..., fee_records: [...] }
    // We need to return the fee_records array wrapped as a paginated response for consistency
    return {
        data: response.data.fee_records,
        total: response.data.fee_records.length,
        page: 1,
        size: response.data.fee_records.length,
    };
};
