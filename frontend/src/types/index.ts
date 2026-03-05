export interface User {
    id: string;
    name: string;
    email: string;
    role: 'SUPER_ADMIN' | 'ADMIN' | 'FINANCE' | 'USER';
    department_id?: string;
    is_active: boolean;
    created_at?: string;
}

export interface AuthResponse {
    access_token: string;
    token_type: string;
}

export interface PaginatedResponse<T> {
    data: T[];
    total: number;
    page: number;
    size: number;
}
