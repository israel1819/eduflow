import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import apiClient, { setAccessToken } from '../utils/axios';
import type { User } from '../types';

interface AuthContextType {
    user: User | null;
    isLoading: boolean;
    login: (token: string) => Promise<void>;
    logout: () => Promise<void>;
    checkAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // Fetch current user details using the access token
    const checkAuth = async () => {
        try {
            const response = await apiClient.get<User>('/auth/me');
            setUser(response.data);
        } catch (error) {
            setUser(null);
            setAccessToken(null);
        } finally {
            setIsLoading(false);
        }
    };

    // Called after a successful login API request logs you in
    const login = async (token: string) => {
        setAccessToken(token);
        await checkAuth();
    };

    // Logout clears the httpOnly cookie on backend and global state here
    const logout = async () => {
        try {
            await apiClient.post('/auth/logout');
        } catch (error) {
            console.error('Logout failed:', error);
        } finally {
            setUser(null);
            setAccessToken(null);
            window.location.href = '/login';
        }
    };

    // On mount, we don't know the token. But we might have a refresh cookie.
    // The backend doesn't give us a /refresh automatically on load if we don't hit it.
    // Wait, our axios interceptor handles 401s by hitting /auth/refresh.
    // Let's just try to hit /auth/me without a token. It will 401, trigger refresh,
    // get a new access token, and retry /auth/me successfully if cookie is valid.
    useEffect(() => {
        checkAuth();
    }, []);

    return (
        <AuthContext.Provider value={{ user, isLoading, login, logout, checkAuth }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
