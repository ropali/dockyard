import React from 'react';
import {useLocation, useNavigate} from "react-router-dom";
import {IconBxErrorCircle} from "../../Icons";

const ErrorScreen: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const errorMessage = (location.state as { message?: string } | null)?.message || "An unexpected error occurred";

    return (
        <div className="flex items-center justify-center h-screen w-screen bg-base-200">
            <div className="text-center">
                <div className="text-6xl mb-4 text-gray-600">
                    <IconBxErrorCircle className="mx-auto h-20 w-20 text-red-500"/>
                </div>
                <h1 className="text-3xl font-semibold text-base-content">Oops, something went wrong!</h1>
                <p className="text-lg text-base-content/70 mt-2 whitespace-pre-line">{errorMessage}</p>
                <button
                    onClick={() => navigate("/")}
                    className="btn btn-primary mt-10 ">
                    Retry
                </button>
            </div>
        </div>
    );
};

export default ErrorScreen;
