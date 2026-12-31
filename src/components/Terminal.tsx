import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Terminal, type ITheme} from '@xterm/xterm';
import {FitAddon} from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import {invoke} from '@tauri-apps/api/core';
import {listen, type UnlistenFn} from '@tauri-apps/api/event';
import {CircleAlert, Eraser, RotateCw, Terminal as TerminalIcon} from 'lucide-react';
import {useContainers} from '../state/ContainerContext';
import LogoScreen from './LogoScreen';
import {StatusPill} from './ui';

interface TerminalOutputPayload {
    sessionId: string;
    data: string;
}

interface TerminalExitPayload {
    sessionId: string;
    exitCode?: number | null;
    message?: string | null;
}

type TerminalStatus = 'idle' | 'connecting' | 'connected' | 'exited' | 'error';

const TERMINAL_THEME: ITheme = {
    background: '#0b1220',
    foreground: '#e2e8f0',
    cursor: '#7dd3fc',
    cursorAccent: '#0b1220',
    selectionBackground: 'rgba(125, 211, 252, 0.25)',
    black: '#1e293b',
    red: '#f87171',
    green: '#4ade80',
    yellow: '#facc15',
    blue: '#60a5fa',
    magenta: '#c084fc',
    cyan: '#22d3ee',
    white: '#e2e8f0',
    brightBlack: '#64748b',
    brightRed: '#fca5a5',
    brightGreen: '#86efac',
    brightYellow: '#fde047',
    brightBlue: '#93c5fd',
    brightMagenta: '#d8b4fe',
    brightCyan: '#67e8f9',
    brightWhite: '#f8fafc',
};

function decodeBase64(value: string): Uint8Array {
    const binary = window.atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
}

function createSessionId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function errorMessage(error: unknown): string {
    if (typeof error === 'string') return error;
    if (error instanceof Error) return error.message;
    return String(error);
}

const TerminalComponent: React.FC = () => {
    const {selectedContainer} = useContainers();
    const containerName = selectedContainer?.getName() ?? '';
    const isRunning = selectedContainer?.isRunning() ?? false;

    const hostRef = useRef<HTMLDivElement>(null);
    const terminalRef = useRef<Terminal | null>(null);
    const fitAddonRef = useRef<FitAddon | null>(null);
    const sessionIdRef = useRef<string | null>(null);
    const statusRef = useRef<TerminalStatus>('idle');

    const [status, setStatus] = useState<TerminalStatus>('idle');
    const [error, setError] = useState<string | null>(null);
    const [reconnectKey, setReconnectKey] = useState(0);

    const changeStatus = useCallback((next: TerminalStatus) => {
        statusRef.current = next;
        setStatus(next);
    }, []);

    useEffect(() => {
        if (!isRunning) return;

        const host = hostRef.current;
        if (!host) return;

        const terminal = new Terminal({
            cursorBlink: true,
            fontSize: 13,
            fontFamily: '"RedHatMonoVF", "RedHatMono", ui-monospace, SFMono-Regular, Menlo, monospace',
            scrollback: 5000,
            theme: TERMINAL_THEME,
        });
        const fitAddon = new FitAddon();

        terminal.loadAddon(fitAddon);
        terminal.open(host);
        fitAddon.fit();

        const inputDisposable = terminal.onData((data) => {
            const sessionId = sessionIdRef.current;
            if (!sessionId || statusRef.current !== 'connected') return;
            invoke('write_terminal', {sessionId, data}).catch((writeError) => {
                console.error('Failed to write to terminal:', writeError);
            });
        });

        terminalRef.current = terminal;
        fitAddonRef.current = fitAddon;

        const animationFrame = window.requestAnimationFrame(() => {
            try {
                fitAddon.fit();
            } catch {
                // Ignore transient layout measurement errors.
            }
        });

        return () => {
            window.cancelAnimationFrame(animationFrame);
            inputDisposable.dispose();
            terminal.dispose();
            terminalRef.current = null;
            fitAddonRef.current = null;
        };
    }, [isRunning]);

    useEffect(() => {
        if (!isRunning || !containerName) {
            changeStatus('idle');
            return;
        }

        const terminal = terminalRef.current;
        if (!terminal) return;

        let disposed = false;
        let unlistenOutput: UnlistenFn | null = null;
        let unlistenExit: UnlistenFn | null = null;
        let resizeTimer: number | null = null;

        const setup = async () => {
            terminal.reset();
            changeStatus('connecting');
            setError(null);

            const sessionId = createSessionId();

            try {
                // Subscribe before starting the shell so its first prompt is not lost.
                const [offOutput, offExit] = await Promise.all([
                    listen<TerminalOutputPayload>('terminal_output', (event) => {
                        if (event.payload.sessionId !== sessionIdRef.current) return;
                        terminalRef.current?.write(decodeBase64(event.payload.data));
                    }),
                    listen<TerminalExitPayload>('terminal_exit', (event) => {
                        if (event.payload.sessionId !== sessionIdRef.current) return;
                        sessionIdRef.current = null;

                        if (event.payload.message) {
                            const message = event.payload.message;
                            terminalRef.current?.write(
                                `\r\n\x1b[31m${message.replace(/\n/g, '\r\n')}\x1b[0m\r\n`,
                            );
                            setError(message);
                            changeStatus('error');
                        } else if (
                            typeof event.payload.exitCode === 'number' &&
                            event.payload.exitCode !== 0
                        ) {
                            terminalRef.current?.write(
                                `\r\n\x1b[90m[process exited with code ${event.payload.exitCode}]\x1b[0m\r\n`,
                            );
                            changeStatus('exited');
                        } else {
                            terminalRef.current?.write('\r\n\x1b[90m[session ended]\x1b[0m\r\n');
                            changeStatus('exited');
                        }
                    }),
                ]);

                if (disposed) {
                    offOutput();
                    offExit();
                    return;
                }

                unlistenOutput = offOutput;
                unlistenExit = offExit;
                sessionIdRef.current = sessionId;

                fitAddonRef.current?.fit();

                await invoke('start_terminal', {
                    sessionId,
                    containerName,
                    cols: terminal.cols,
                    rows: terminal.rows,
                });

                if (disposed) {
                    invoke('close_terminal', {sessionId}).catch(() => {
                        // Session is already being torn down.
                    });
                    return;
                }

                // The shell may have exited during startup; the exit handler
                // already updated the status in that case.
                if (sessionIdRef.current !== sessionId) return;

                changeStatus('connected');
                terminal.focus();
            } catch (setupError) {
                if (disposed) return;
                sessionIdRef.current = null;
                const message = errorMessage(setupError);
                setError(message);
                changeStatus('error');
                terminalRef.current?.write(
                    `\r\n\x1b[31m${message.replace(/\n/g, '\r\n')}\x1b[0m\r\n`,
                );
            }
        };

        void setup();

        const fitAndResize = () => {
            const fitAddon = fitAddonRef.current;
            if (!fitAddon) return;

            try {
                fitAddon.fit();
            } catch {
                return;
            }

            const sessionId = sessionIdRef.current;
            if (!sessionId || statusRef.current !== 'connected') return;

            if (resizeTimer !== null) {
                window.clearTimeout(resizeTimer);
            }
            resizeTimer = window.setTimeout(() => {
                resizeTimer = null;
                const currentSessionId = sessionIdRef.current;
                const currentTerminal = terminalRef.current;
                if (
                    !currentSessionId ||
                    !currentTerminal ||
                    statusRef.current !== 'connected'
                ) {
                    return;
                }
                invoke('resize_terminal', {
                    sessionId: currentSessionId,
                    cols: currentTerminal.cols,
                    rows: currentTerminal.rows,
                }).catch((resizeError) => {
                    console.error('Failed to resize terminal:', resizeError);
                });
            }, 80);
        };

        const resizeObserver = new ResizeObserver(fitAndResize);
        if (hostRef.current) {
            resizeObserver.observe(hostRef.current);
        }

        return () => {
            disposed = true;
            resizeObserver.disconnect();
            if (resizeTimer !== null) {
                window.clearTimeout(resizeTimer);
            }
            unlistenOutput?.();
            unlistenExit?.();

            const sessionId = sessionIdRef.current;
            sessionIdRef.current = null;
            if (sessionId) {
                invoke('close_terminal', {sessionId}).catch(() => {
                    // Session is already closed.
                });
            }
        };
    }, [containerName, isRunning, reconnectKey, changeStatus]);

    const reconnect = () => {
        setReconnectKey((key) => key + 1);
    };

    const clear = () => {
        terminalRef.current?.clear();
        terminalRef.current?.focus();
    };

    if (!isRunning) {
        return (
            <LogoScreen
                icon={<TerminalIcon className="size-7"/>}
                message="Container is not running"
                hint="Start the container to open an interactive terminal."
            />
        );
    }

    const statusMeta: Record<
        TerminalStatus,
        {label: string; tone: 'success' | 'warning' | 'danger' | 'muted'}
    > = {
        idle: {label: 'Idle', tone: 'muted'},
        connecting: {label: 'Connecting…', tone: 'warning'},
        connected: {label: 'Connected', tone: 'success'},
        exited: {label: 'Session ended', tone: 'muted'},
        error: {label: 'Terminal error', tone: 'danger'},
    };
    const currentStatus = statusMeta[status];

    return (
        <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-base-300 bg-base-100">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-base-300 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-base-300 bg-base-200/60 text-base-content/55">
                        <TerminalIcon className="size-3.5"/>
                    </span>
                    <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-base-content">
                            {containerName}
                        </p>
                        <p className="truncate font-mono text-[11px] text-base-content/40">
                            interactive shell
                        </p>
                    </div>
                    <StatusPill tone={currentStatus.tone}>{currentStatus.label}</StatusPill>
                </div>

                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-base-300 bg-base-100 px-2.5 text-[13px] font-medium text-base-content/65 transition hover:bg-base-200 hover:text-base-content"
                        onClick={clear}
                    >
                        <Eraser className="size-3.5"/>
                        Clear
                    </button>
                    <button
                        type="button"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-base-300 bg-base-100 px-2.5 text-[13px] font-medium text-base-content/65 transition hover:bg-base-200 hover:text-base-content disabled:pointer-events-none disabled:opacity-40"
                        onClick={reconnect}
                        disabled={status === 'connecting'}
                    >
                        <RotateCw className="size-3.5"/>
                        Reconnect
                    </button>
                </div>
            </div>

            {error && (
                <div className="flex items-start gap-2 border-b border-error/20 bg-error/10 px-3 py-2 text-[13px] text-error">
                    <CircleAlert className="mt-0.5 size-4 shrink-0"/>
                    <span className="min-w-0 break-words">{error}</span>
                </div>
            )}

            <div
                className="min-h-0 flex-1 bg-[#0b1220]"
                onClick={() => terminalRef.current?.focus()}
            >
                <div ref={hostRef} className="terminal-host h-full w-full"/>
            </div>
        </div>
    );
};

export default TerminalComponent;
