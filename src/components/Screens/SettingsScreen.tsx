import React, {useCallback, useEffect, useId, useState} from 'react';
import {capitalizeFirstLetter, escapeHtml} from '../../utils';
import {ALL_THEMES, DEFAULT_THEME, DOCKER_HOST, DOCKER_HOST_CHANGED_EVENT, DOCKER_TERMINAL, Theme} from '../../constants';
import {useSettings} from '../../state/SettingsContext';
import {getVersion} from '@tauri-apps/api/app';
import {check, type Update} from '@tauri-apps/plugin-updater';
import {relaunch} from '@tauri-apps/plugin-process';
import {FaGithub} from 'react-icons/fa6';
import {RefreshCw} from 'lucide-react';
import Swal from 'sweetalert2';
import {invoke} from '@tauri-apps/api/core';
import {reteriveValue, storeValue} from '../../utils/storage';
import toast from '../../utils/toast';

interface SettingsItemProps {
    label: string;
    type: 'select' | 'toggle' | 'input' | 'range' | 'button';
    options?: string[];
    placeholder?: string;
    storageKey?: string;
    value: string;
    onChange: (value: string) => void;
}

const SettingsItem: React.FC<SettingsItemProps> = ({
    label,
    type,
    options,
    placeholder,
    storageKey,
    value,
    onChange,
}) => {
    const [inputValue, setInputValue] = useState(value);
    const inputId = useId();

    useEffect(() => {
        setInputValue(value);
    }, [value]);

    useEffect(() => {
        const loadStoredValue = async () => {
            if (storageKey) {
                const storedValue = await reteriveValue(storageKey);
                if (storedValue) {
                    setInputValue(storedValue as string);
                }
            }
        };
        loadStoredValue();
    }, [storageKey]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const newValue = e.target.value;
        setInputValue(newValue);

        if (typeof newValue === 'string') {
            onChange(newValue);
        } else {
            console.error('Invalid value type for onChange:', typeof newValue);
        }
    };

    const handleInputBlur = async () => {
        if (storageKey) {
            await storeValue(storageKey, inputValue);
        }
    };

    const renderInput = () => {
        switch (type) {
            case 'select':
                return (
                    <select
                        id={inputId}
                        className="form-select"
                        value={inputValue}
                        onChange={handleInputChange}
                        onBlur={handleInputBlur}
                    >
                        {options && options.length > 0 ? (
                            options.map(option => (
                                <option key={option} value={option}>
                                    {option}
                                </option>
                            ))
                        ) : (
                            <option value="" disabled>No supported terminals found</option>
                        )}
                    </select>
                );
            case 'toggle':
                return <input id={inputId} type="checkbox" className="toggle toggle-sm" />;
            case 'input':
                return (
                    <input
                        id={inputId}
                        type="text"
                        className="input input-sm h-9 min-h-9 w-full rounded-lg border-base-300 bg-base-100 text-sm"
                        placeholder={placeholder}
                        value={inputValue}
                        onChange={handleInputChange}
                        onBlur={handleInputBlur}
                    />
                );
            case 'range':
                return <input id={inputId} type="range" min={0} max={100} value={25} className="range range-sm" step={1} />;
            case 'button':
                return (
                    <button type="button" className="btn btn-error btn-sm h-9 text-sm">
                        Restart Docker
                    </button>
                );
            default:
                return null;
        }
    };

    if (type === 'toggle' || type === 'button') {
        return (
            <div className="flex items-center justify-between gap-6">
                <label htmlFor={inputId} className="text-sm font-medium text-base-content">{label}</label>
                {renderInput()}
            </div>
        );
    }

    return (
        <div className="flex items-center justify-between gap-6">
            <label htmlFor={inputId} className="text-sm font-medium text-base-content">{label}</label>
            <div className="w-64 max-w-[62%]">{renderInput()}</div>
        </div>
    );
};

interface SettingsGroupProps {
    title: string;
    description?: string;
    children: React.ReactNode;
    className?: string;
}

const SettingsGroup: React.FC<SettingsGroupProps> = ({title, description, children, className = ''}) => (
    <section className={`rounded-xl border border-base-300 bg-base-100 p-5 ${className}`}>
        <h2 className="font-display text-base font-medium tracking-tight text-base-content">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-base-content/50">{description}</p>}
        <div className="mt-4 space-y-4">{children}</div>
    </section>
);

const installUpdate = async (update: Update) => {
    let downloaded = 0;
    let contentLength: number | undefined = 0;
    await update.downloadAndInstall((event) => {
        switch (event.event) {
        case 'Started':
            contentLength = event.data.contentLength;
            console.debug(`started downloading ${event.data.contentLength} bytes`);
            break;
        case 'Progress':
            downloaded += event.data.chunkLength;
            console.debug(`downloaded ${downloaded} from ${contentLength}`);
            break;
        case 'Finished':
            console.debug('download finished');
            break;
        }
    });
}

const SettingsScreen = () => {
    const [theme, setTheme] = useState(DEFAULT_THEME);
    const [appVersion, setAppVersion] = useState<string | null>(null);
    const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
    const {settings, setSettingsValue} = useSettings();
    const [terminal, setTerminal] = useState('');
    const [availableTerminals, setAvailableTerminals] = useState<string[]>([]);
    const [dockerHost, setDockerHost] = useState('');
    const [savedDockerHost, setSavedDockerHost] = useState('');
    const [isApplyingDockerHost, setIsApplyingDockerHost] = useState(false);
    const themeSelectId = useId();
    const dockerHostId = useId();

    const changeTheme = useCallback(async (newTheme: string) => {
        setTheme(newTheme as Theme);
        document.documentElement.setAttribute('data-theme', newTheme.toLowerCase());
        await setSettingsValue('theme', newTheme.toLowerCase());
    }, [setSettingsValue]);

    const getAppVersion = useCallback(async () => {
        const version = await getVersion();
        setAppVersion(version);
    }, []);

    const loadDefaultTheme = useCallback(async () => {
        const storedTheme = settings?.theme;
        if (storedTheme) {
            setTheme(storedTheme);
            document.documentElement.setAttribute('data-theme', storedTheme);
        }
    }, [settings?.theme]);

    const updater = useCallback(async () => {
        setIsCheckingUpdate(true);
        try {
            const update = await check();
            if (!update) {
                toast.success('Your app is up to date.');
                return;
            }
            await installUpdate(update);
            await relaunch();
        } catch (error) {
            console.error(error);
            Swal.fire({
                icon: 'error',
                title: 'Update check failed',
                text: error instanceof Error && error.message
                    ? error.message
                    : 'Failed to automatically update. Please install the update manually.',
                footer: '<a target="_blank" href="https://github.com/ropali/dockyard/releases/latest">Visit the latest release</a>',
            });
        } finally {
            setIsCheckingUpdate(false);
        }
    }, []);

    const loadAvailableTerminals = useCallback(async () => {
        try {
            const terminals = await invoke<string[]>('get_available_terminals');
            setAvailableTerminals(terminals);

            const storedTerminal = await reteriveValue<string>(DOCKER_TERMINAL);
            if (terminals.length > 0 && (!storedTerminal || !terminals.includes(storedTerminal))) {
                await storeValue(DOCKER_TERMINAL, terminals[0]);
                setTerminal(terminals[0]);
            } else if (storedTerminal) {
                setTerminal(storedTerminal);
            }
        } catch (error) {
            console.error('Failed to load available terminals:', error);
        }
    }, []);

    const saveTerminal = useCallback(async (newTerminal: string) => {
        try {
            await storeValue(DOCKER_TERMINAL, newTerminal);
            setTerminal(newTerminal);
        } catch (error) {
            console.error('Failed to save terminal:', error);
        }
    }, []);

    const loadDockerHost = useCallback(async () => {
        try {
            const storedHost = await reteriveValue<string>(DOCKER_HOST);
            const value = typeof storedHost === 'string' ? storedHost : '';
            setDockerHost(value);
            setSavedDockerHost(value);
        } catch (error) {
            console.error('Failed to load Docker host:', error);
        }
    }, []);

    const applyDockerHost = useCallback(async () => {
        const value = dockerHost.trim();
        setIsApplyingDockerHost(true);
        try {
            await invoke('set_docker_host', { host: value === '' ? null : value });
            await storeValue(DOCKER_HOST, value);
            setDockerHost(value);
            setSavedDockerHost(value);
            window.dispatchEvent(new Event(DOCKER_HOST_CHANGED_EVENT));
            toast.success(value ? 'Docker connection updated.' : 'Using the default Docker daemon.');
        } catch (error) {
            const message = typeof error === 'string' ? error : error instanceof Error ? error.message : String(error);
            toast.error(escapeHtml(message), 6000);
        } finally {
            setIsApplyingDockerHost(false);
        }
    }, [dockerHost]);

    useEffect(() => {
        getAppVersion();
        loadDefaultTheme();
        loadAvailableTerminals();
        loadDockerHost();
    }, [getAppVersion, loadDefaultTheme, loadAvailableTerminals, loadDockerHost]);

    return (
        <div className="flex h-full w-full justify-center overflow-y-auto rounded-xl border border-base-300 bg-base-100 shadow-xs">
            <div className="flex min-h-full w-full max-w-4xl flex-col px-8 py-8">
                <header className="mb-7">
                    <h1 className="font-display text-3xl font-medium tracking-tight text-base-content">Settings</h1>
                    <p className="mt-1 text-sm text-base-content/50">
                        Docker connection, appearance, terminal and update preferences.
                    </p>
                </header>

                <div className="grid gap-4 md:grid-cols-2">
                    <SettingsGroup
                        title="Docker connection"
                        description="Connect to a Docker daemon using a custom socket or remote host. Leave empty to use the default Docker socket or context."
                        className="md:col-span-2"
                    >
                        <div className="space-y-2">
                            <label htmlFor={dockerHostId} className="block text-sm font-medium text-base-content">
                                Docker host
                            </label>
                            <div className="flex flex-col gap-2 sm:flex-row">
                                <input
                                    id={dockerHostId}
                                    type="text"
                                    className="input input-sm h-9 min-h-9 min-w-0 flex-1 rounded-lg border-base-300 bg-base-100 font-mono text-sm"
                                    placeholder="Default Docker daemon"
                                    value={dockerHost}
                                    onChange={(e) => setDockerHost(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && dockerHost.trim() !== savedDockerHost && !isApplyingDockerHost) {
                                            e.preventDefault();
                                            void applyDockerHost();
                                        }
                                    }}
                                    spellCheck={false}
                                    autoComplete="off"
                                    disabled={isApplyingDockerHost}
                                />
                                <button
                                    type="button"
                                    className="btn btn-primary h-9 min-h-9 shrink-0 gap-2 px-4 text-sm"
                                    onClick={applyDockerHost}
                                    disabled={isApplyingDockerHost || dockerHost.trim() === savedDockerHost}
                                >
                                    {isApplyingDockerHost && <span className="loading loading-spinner loading-xs" />}
                                    {isApplyingDockerHost ? 'Testing…' : 'Apply'}
                                </button>
                            </div>
                            <p className="text-[13px] leading-5 text-base-content/50">
                                Examples:{' '}
                                <code className="rounded bg-base-200 px-1 py-0.5 font-mono text-[12px] text-base-content/70">unix:///var/run/docker.sock</code>{' '}
                                <code className="rounded bg-base-200 px-1 py-0.5 font-mono text-[12px] text-base-content/70">tcp://192.168.1.10:2375</code>{' '}
                                <code className="rounded bg-base-200 px-1 py-0.5 font-mono text-[12px] text-base-content/70">ssh://user@server</code>{' '}
                                <code className="rounded bg-base-200 px-1 py-0.5 font-mono text-[12px] text-base-content/70">https://server:2376</code>{' '}
                                <code className="rounded bg-base-200 px-1 py-0.5 font-mono text-[12px] text-base-content/70">npipe:////./pipe/docker_engine</code>.
                                For TLS, place <code className="rounded bg-base-200 px-1 py-0.5 font-mono text-[12px] text-base-content/70">ca.pem</code>,{' '}
                                <code className="rounded bg-base-200 px-1 py-0.5 font-mono text-[12px] text-base-content/70">cert.pem</code> and{' '}
                                <code className="rounded bg-base-200 px-1 py-0.5 font-mono text-[12px] text-base-content/70">key.pem</code> in{' '}
                                <code className="rounded bg-base-200 px-1 py-0.5 font-mono text-[12px] text-base-content/70">~/.docker</code> or set{' '}
                                <code className="rounded bg-base-200 px-1 py-0.5 font-mono text-[12px] text-base-content/70">DOCKER_CERT_PATH</code>.
                            </p>
                        </div>
                    </SettingsGroup>

                    <SettingsGroup title="Appearance" description="Choose how the interface looks.">
                        <div className="flex items-center justify-between gap-6">
                            <label htmlFor={themeSelectId} className="text-sm font-medium text-base-content">
                                Theme
                            </label>
                            <div className="flex w-64 max-w-[62%] items-center gap-2">
                                <div className="flex shrink-0 items-center gap-1" aria-hidden="true">
                                    <span className="size-5 rounded-md border border-base-300 bg-base-200" />
                                    <span className="size-5 rounded-md bg-primary" />
                                    <span className="size-5 rounded-md bg-accent" />
                                    <span className="size-5 rounded-md bg-secondary" />
                                </div>
                                <select
                                    id={themeSelectId}
                                    className="form-select min-w-0 flex-1"
                                    value={theme}
                                    onChange={(e) => changeTheme(e.target.value)}
                                >
                                    {ALL_THEMES.map(option => (
                                        <option key={option} value={option}>
                                            {capitalizeFirstLetter(option)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </SettingsGroup>

                    <SettingsGroup title="Docker" description="Set how Dockyard opens container terminals.">
                        <SettingsItem
                            label="Terminal"
                            type="select"
                            options={availableTerminals}
                            value={terminal}
                            onChange={saveTerminal}
                        />
                    </SettingsGroup>

                    <SettingsGroup
                        title="Updates"
                        description="Check for a new version and install it automatically."
                        className="md:col-span-2"
                    >
                        <div className="flex items-center justify-end gap-4">
                            <button
                                type="button"
                                className="btn btn-primary h-9 min-h-9 shrink-0 gap-2 px-4 text-sm"
                                onClick={updater}
                                disabled={isCheckingUpdate}
                            >
                                {isCheckingUpdate ? (
                                    <span className="loading loading-spinner loading-xs" />
                                ) : (
                                    <RefreshCw className="size-4" />
                                )}
                                {isCheckingUpdate ? 'Checking for updates' : 'Check for updates'}
                            </button>
                        </div>
                    </SettingsGroup>
                </div>

                <footer className="mt-auto flex items-center justify-between border-t border-base-300 pt-5 text-[13px] text-base-content/45">
                    <span>Version {appVersion ?? '—'}</span>
                    <a
                        href="https://github.com/ropali/dockyard"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-base-content/55 transition hover:bg-base-200 hover:text-base-content"
                    >
                        <FaGithub className="size-4" />
                        GitHub
                    </a>
                </footer>
            </div>
        </div>
    );
};

export default SettingsScreen;
