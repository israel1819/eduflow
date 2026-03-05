import apiClient from '@/utils/axios';
import type { PaginatedResponse } from '@/types';

export interface LeaveRequest {
    id: string;
    from_date: string;
    to_date: string;
    reason: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    admin_remark?: string;
    attachment_url?: string;
    created_at: string;
}

export interface PendingLeaveDto {
    id: string;
    student_name: string;
    student_email: string;
    from_date: string;
    to_date: string;
    reason: string;
    attachment_url?: string;
    applied_at: string;
}

export interface LeaveReviewRequest {
    status: 'APPROVED' | 'REJECTED';
    admin_remark?: string;
}

export interface CreateLeaveDto {
    from_date: string;  // YYYY-MM-DD
    to_date: string;    // YYYY-MM-DD
    reason: string;
}

export const getMyLeaves = async (): Promise<PaginatedResponse<LeaveRequest>> => {
    const response = await apiClient.get('/leave/my-leaves');
    return response.data;
};

export const applyForLeave = async (data: CreateLeaveDto): Promise<LeaveRequest> => {
    const response = await apiClient.post('/leave/apply', data);
    return response.data;
};

export const getPendingLeaves = async (): Promise<PendingLeaveDto[]> => {
    const response = await apiClient.get('/leave/pending');
    return response.data;
};

export const reviewLeave = async (leaveId: string, data: LeaveReviewRequest): Promise<any> => {
    const response = await apiClient.patch(`/leave/${leaveId}/review`, data);
    return response.data;
};

export const getAllLeaves = async (): Promise<PendingLeaveDto[]> => {
    const response = await apiClient.get('/leave/all');
    return response.data;
};
