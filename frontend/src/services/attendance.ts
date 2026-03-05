import apiClient from '@/utils/axios';

export interface SubjectAttendanceSummary {
    subject_id: string;
    subject_name: string;
    subject_code: string;
    total_classes: number;
    attended_classes: number;
}

export interface AttendanceStats {
    total_classes: number;
    attended_classes: number;
    attendance_percentage: number;
    status: string;
}

export interface DepartmentAttendanceReport {
    student_name: string;
    email: string;
    present: number;
    total: number;
    percentage: number;
}

export const getStudentSubjectAttendance = async (studentId: string): Promise<SubjectAttendanceSummary[]> => {
    const response = await apiClient.get(`/attendance/student/${studentId}`);
    return response.data || [];
};

export const getDepartmentAttendanceReport = async (): Promise<DepartmentAttendanceReport[]> => {
    const response = await apiClient.get('/attendance/report');
    return response.data;
};

export const getStudentAttendanceSummary = async (studentId: string): Promise<AttendanceStats> => {
    const subjectSummaries = await getStudentSubjectAttendance(studentId);

    let totalClasses = 0;
    let attendedClasses = 0;

    subjectSummaries.forEach((subject) => {
        totalClasses += subject.total_classes || 0;
        attendedClasses += subject.attended_classes || 0;
    });

    const attendancePercentage = totalClasses > 0 ? (attendedClasses / totalClasses) * 100 : 0;

    return {
        total_classes: totalClasses,
        attended_classes: attendedClasses,
        attendance_percentage: attendancePercentage,
        status: totalClasses > 0 && attendancePercentage >= 75 ? 'Good' : 'Needs Improvement'
    };
};
