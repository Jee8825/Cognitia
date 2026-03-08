/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState } from 'react';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [token, setToken] = useState(() => localStorage.getItem('token'));
    const [user, setUser] = useState(() => {
        try {
            const storedToken = localStorage.getItem('token');
            if (!storedToken) return null;
            const savedUser = JSON.parse(localStorage.getItem('user'));
            return savedUser || null;
        } catch (error) {
            console.error('Failed to parse user from local storage', error);
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            return null;
        }
    });
    const [isLoading] = useState(false);

    const logout = () => {
        setToken(null);
        setUser(null);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
    };

    const login = (newToken, userData) => {
        setToken(newToken);
        setUser(userData);
        localStorage.setItem('token', newToken);
        localStorage.setItem('user', JSON.stringify(userData));
    };

    const value = {
        user,
        token,
        login,
        logout,
        isAuthenticated: !!token,
        isLoading
    };

    return (
        <AuthContext.Provider value={value}>
            {!isLoading && children}
        </AuthContext.Provider>
    );
};
