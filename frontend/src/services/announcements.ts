import apiClient from '../utils/axios';

export interface AnnouncementCreateRequest {
    title: string;
    body: string;
    target_role: 'ALL' | 'USER' | 'ADMIN' | 'SUPER_ADMIN';
    target_department_id?: string;
    scheduled_at?: string;
    attachment_url?: string;
}

export interface AnnouncementResponse {
    id: string;
    title: string;
    body: string;
    target_role: string;
    attachment_url?: string;
    created_at: string;
    is_read: boolean;
}

export const createAnnouncement = async (data: AnnouncementCreateRequest): Promise<any> => {
    const response = await apiClient.post('/announcements', data);
    return response.data;
};

export const getAnnouncements = async (): Promise<AnnouncementResponse[]> => {
    const response = await apiClient.get('/announcements');
    return response.data;
};

export const markAnnouncementRead = async (id: string): Promise<any> => {
    const response = await apiClient.patch(`/announcements/${id}/read`);
    return response.data;
};
