import apiClient from '@/utils/axios';

export interface AttendanceUploadResponse {
    saved: number;
    absent_notified: number;
    errors: any[];
}

export interface ManualAttendanceDto {
    student_id: string;
    subject_id: string;
    date: string;
    status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
}

export const uploadAttendanceCsv = async (file: File): Promise<AttendanceUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);

    // Use multi-part form data for file upload
    const response = await apiClient.post('/attendance/upload', formData, {
        headers: {
            'Content-Type': 'multipart/form-data',
        },
    });
    return response.data;
};

export const markManualAttendance = async (data: ManualAttendanceDto): Promise<{ message: string }> => {
    const response = await apiClient.post('/attendance/manual', data);
    return response.data;
};
