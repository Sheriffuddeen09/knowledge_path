import axios from "axios";
import { toast } from "react-hot-toast";

const api = axios.create({
    baseURL: process.env.REACT_APP_API_URL || "http://127.0.0.1:8000",

    withCredentials: true,
    withXSRFToken: true,

    xsrfCookieName: "XSRF-TOKEN",
    xsrfHeaderName: "X-XSRF-TOKEN",

    headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
    },
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (!error.response) {
            toast.error("You are offline, please check your network");
        } else {
            toast.error(error.response.data?.message || "Something went wrong");
        }

        return Promise.reject(error);
    }
);

export default api;

export const getLiveRequests = () => {
    return api.get("/api/live-class/requests");
};

export const respondToRequest = (id, action) => {
    return api.post(`/api/live-class/respond/${id}`, { action });
};