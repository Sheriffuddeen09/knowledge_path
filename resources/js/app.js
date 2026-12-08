
import React from 'react';
import { createRoot } from 'react-dom/client';

import './index.css';
import App from './Main';

import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GoogleOAuthProvider } from '@react-oauth/google';

import AuthProvider from './layout/AuthProvider';
import { CartProvider } from './pages/sales/cart/CartContext';
import { WishlistProvider } from './pages/sales/cart/WishlistContext';

const queryClient = new QueryClient();

const clientId = "YOUR_GOOGLE_CLIENT_ID";

const rootElement = document.getElementById('root');

if (rootElement) {
    const root = createRoot(rootElement);

    root.render(
        <React.StrictMode>
            <Router>
                <CartProvider>
                    <WishlistProvider>
                        <QueryClientProvider client={queryClient}>
                            <GoogleOAuthProvider clientId={clientId}>
                                <AuthProvider>
                                    <Routes>
                                        <Route path="/*" element={<App />} />
                                    </Routes>
                                </AuthProvider>
                            </GoogleOAuthProvider>
                        </QueryClientProvider>
                    </WishlistProvider>
                </CartProvider>
            </Router>
        </React.StrictMode>
    );
}
