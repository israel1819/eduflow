import apiClient from '../utils/axios';

export interface Department {
    id: string;
    name: string;
    code: string;
}

export interface UserResponse {
    id: string;
    email: string;
    name: string;
    role: 'USER' | 'ADMIN' | 'FINANCE' | 'SUPER_ADMIN';
    department_id?: string;
    is_active: boolean;
    created_at: string;
}

export interface RegisterRequest {
    email: string;
    password?: string;
    name: string;
    role: 'USER' | 'ADMIN' | 'FINANCE' | 'SUPER_ADMIN';
    department_id?: string;
}

export const getAllUsers = async (): Promise<UserResponse[]> => {
    const response = await apiClient.get('/auth/users');
    return response.data;
};

export const registerUser = async (data: RegisterRequest): Promise<UserResponse> => {
    const response = await apiClient.post('/auth/register', data);
    return response.data;
};

export const getDepartments = async (): Promise<Department[]> => {
    const response = await apiClient.get('/departments');
    return response.data;
};

export const registerBulkUsers = async (file: File): Promise<{ saved: number; errors: string[] }> => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post('/auth/register/bulk', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
};
