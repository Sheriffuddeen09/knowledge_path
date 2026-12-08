import { Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import api from "./Api/axios";

export default function ProtectedRoute({
  allowedRoles,
  children,
}) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [progress, setProgress] = useState(0);

  // Loading progress animation
  useEffect(() => {
    if (!loading) return;

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 95) {
          clearInterval(interval);
          return 95;
        }

        return Math.min(prev + 2, 95);
      });
    }, 100);

    return () => clearInterval(interval);
  }, [loading]);

  useEffect(() => {
    let mounted = true;

    const checkUser = async () => {
      try {
        await api.get("/sanctum/csrf-cookie");

        const response = await api.get(
          "/api/user-status",
          {
            withCredentials: true,
          }
        );

         

        if (
          mounted &&
          response.data?.status === "logged_in" &&
          response.data?.user
        ) {
          setUser(response.data.user);
        } else if (mounted) {
          setUser(null);
        }
      } catch (error) {
        if (mounted) {
          setUser(null);
        }
      } finally {
        if (mounted) {
          setProgress(100);

          // Small delay so the line can visibly complete
          setTimeout(() => {
            if (mounted) {
              setLoading(false);
            }
          }, 250);
        }
      }
    };

    checkUser();

    return () => {
      mounted = false;
    };
  }, []);

  
if (loading) {
   return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-color)] text-[var(--text-color)] px-4">

            <div className="w-44">

                {/* DIAMOND */}
                <div className="flex justify-center mb-2">
                    <div className="diamond-roll">
                        <svg
                            width="65"
                            height="65"
                            viewBox="0 0 100 100"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                        >
                            <path
                                d="M50 5 L95 38 L50 95 L5 38 Z"
                                fill="#3B82F6"
                                stroke="#93C5FD"
                                strokeWidth="3"
                            />
                            <path d="M5 38 L95 38 L50 95 Z" fill="#60A5FA" />
                            <path d="M50 5 L50 95 L5 38 Z" fill="#BFDBFE" />
                            <path d="M50 5 L95 38 L50 38 Z" fill="#DBEAFE" />
                            <path d="M50 38 L95 38 L50 95 Z" fill="#2563EB" />
                        </svg>
                    </div>
                </div>

                {/* APP NAME */} 
            <div className="text-center mb-2">
                <span
                    className="text-4xl font-bold italic"
                    style={{
                        fontFamily: "'Brush Script MT', cursive",
                    }}
                >
                    An-Nuvia
                </span>
            </div>

                {/* PROGRESS BAR */}
                <div className="relative h-2 w-full rounded-full bg-blue-100/20 border border-blue-400/40 overflow-hidden">

                    <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-700 via-blue-400 to-cyan-300 transition-all duration-300 ease-out"
                        style={{
                            width: `${progress}%`,
                        }}
                    />
                </div>
            </div>
        </div>
    );
}

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  let roles = [];

  if (Array.isArray(allowedRoles)) {
    roles = allowedRoles;
  } else if (
    typeof allowedRoles === "string" &&
    allowedRoles.trim() !== ""
  ) {
    roles = [allowedRoles];
  }

 
  if (
    roles.length > 0 &&
    !roles.includes(user?.role)
  ) {
    return (
      <Navigate
        to="/"
        replace
      />
    );
  }

  return children;
}