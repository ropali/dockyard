import React from 'react';
import {useLocation, useNavigate} from "react-router-dom";
import {CircleAlert, RefreshCw} from "lucide-react";

const ErrorScreen: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const errorMessage = (location.state as { message?: string } | null)?.message || "An unexpected error occurred";

    return (
        <div className="app-panel items-center justify-center p-8">
            <div className="mx-auto max-w-md text-center">
                <div className="mx-auto grid size-16 place-items-center rounded-2xl border border-error/20 bg-error/10 text-error">
                    <CircleAlert className="size-8" />
                </div>
                <h1 className="mt-5 font-display text-2xl font-medium tracking-tight text-base-content">
                    Docker is not reachable
                </h1>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-base-content/55">
                    {errorMessage}
                </p>
                <button
                    type="button"
                    onClick={() => navigate("/")}
                    className="btn btn-primary mt-6 h-10 gap-2 px-5 text-sm"
                >
                    <RefreshCw className="size-4" />
                    Retry connection
                </button>
            </div>
        </div>
    );
};

export default ErrorScreen;
