import React, {useEffect, useRef} from 'react';
import {Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import Sidebar from './components/Sidebar';
import {useSettings} from './state/SettingsContext';
import {DEFAULT_THEME, DOCKER_SERVICE_PING_INTERVAL} from './constants';
import {invoke} from "@tauri-apps/api/core";
import ErrorScreen from "./components/Screens/ErrorScreen";
import ContainersScreen from './components/Screens/ContainersScreen';
import ImagesScreen from "./components/Screens/ImagesScreen";
import VolumesScreen from "./components/Screens/VolumesScreen";
import NetworkScreen from "./components/Screens/NetworkScreen";
import SettingsScreen from "./components/Screens/SettingsScreen";

const App: React.FC = () => {
    const {settings} = useSettings();
    const navigate = useNavigate();
    const location = useLocation();
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    const loadTheme = (): void => {
        document.documentElement.setAttribute('data-theme', settings?.theme || DEFAULT_THEME);
    }

    const ping = (): void => {
        invoke("ping").then((_: unknown) => {
            // DO NOTHING
        }).catch((e: unknown) => {
            const reason = typeof e === "string" ? e : e instanceof Error ? e.message : String(e);
            navigate("/error", {state: {message: `Make sure Docker is running and the configured socket is available.\n\n${reason}`}});
        });
    }

    useEffect(() => {
        loadTheme();

        if (location.pathname === '/error') {
            return;
        }

        // Check if service is running at the time of page load
        ping();
        intervalRef.current = setInterval(ping, DOCKER_SERVICE_PING_INTERVAL);

        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
                intervalRef.current = null;
            }
        };

    }, [settings?.theme, navigate, location.pathname]);

    return (
        <div className="flex h-screen w-screen overflow-hidden bg-base-200 text-base-content">
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                <main className="flex min-h-0 flex-1 overflow-hidden p-4">
                    <Routes>
                        <Route path="/" element={<ContainersScreen/>}/>
                        <Route path="/images" element={<ImagesScreen/>}/>
                        <Route path="/volumes" element={<VolumesScreen/>}/>
                        <Route path="/networks" element={<NetworkScreen/>}/>
                        <Route path="/settings" element={<SettingsScreen/>}/>
                        <Route path="/error" element={<ErrorScreen/>}/>
                    </Routes>
                </main>
            </div>
        </div>
    );
}

export default App;
