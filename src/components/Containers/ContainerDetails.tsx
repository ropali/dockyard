import { invoke } from '@tauri-apps/api/core';
import React, { useEffect, useRef, useState } from 'react';
import { listen, Event, type UnlistenFn } from '@tauri-apps/api/event';

import LogsViewer from '../LogsViewer';
import { Box, CirclePlay, CircleStop, Copy, Ellipsis, Globe, RotateCw, Terminal, Trash2, Upload } from 'lucide-react';

import { useContainers } from '../../state/ContainerContext';
import LogoScreen from '../LogoScreen';
import ContainerStats from './ContainerStats';
import JSONSyntaxHighlighter from '../JSONSyntaxHighlighter';
import ContainerNameWidget from './ContainerNameWidget';
import Swal, { SweetAlertResult } from 'sweetalert2';
import toast from '../../utils/toast';
import ContainerProcesses from './ContainerProcesses';
import ContainerEnvVars from './ContainerEnvVars';
import TerminalComponent from '../Terminal';
import { IconButton, StatusPill, TabBar } from '../ui';
import { copyToClipboard } from '../../utils';


type LoadingButtonType =
  | 'delete'
  | 'export'
  | 'stop'
  | 'start'
  | 'restart'
  | 'web'
  | 'exec'
  | null;

type Tab = 'LOGS' | 'INFO' | 'STATS' | 'PROCESSES' | 'ENV_VARS' | 'TERMINAL'

type ActionType = 'start' | 'stop' | 'restart' | 'exec' | 'web';

const MAX_LOG_LINES = 5000;

const ContainerDetails: React.FC = () => {
  const { selectedContainer, refreshSelectedContainer, setSelectedContainer } =
    useContainers();

  const [activeTab, setActiveTab] = useState<Tab>('LOGS');
  const [terminalMounted, setTerminalMounted] = useState(false);

  const [info, setInfo] = useState<any>('');
  const [logs, setLogs] = useState<string[]>([]);

  const [isContainerRunning, setIsContainerRunning] = useState<boolean>(false);

  const [loadingButton, setLoadingButton] = useState<LoadingButtonType>(null);
  const pendingLogsRef = useRef<string[]>([]);

  // @ts-ignore
  useEffect(() => {
    if (selectedContainer) {
      setIsContainerRunning(
        selectedContainer.Status.toLowerCase().includes('up')
      );
    }
  }, [selectedContainer]);

  useEffect(() => {
    if (activeTab !== 'LOGS' || !selectedContainer) {
      return;
    }

    let cancelled = false;
    let unlistenLogs: UnlistenFn | null = null;
    let flushFrame: number | null = null;
    const pendingLogs = pendingLogsRef.current;
    pendingLogs.length = 0;
    setLogs([]);

    const flushLogs = () => {
      flushFrame = null;
      if (pendingLogs.length === 0) return;
      const batch = pendingLogs.splice(0, pendingLogs.length);
      setLogs((previousLogs) => {
        const nextLogs = previousLogs.concat(batch);
        return nextLogs.length > MAX_LOG_LINES
          ? nextLogs.slice(nextLogs.length - MAX_LOG_LINES)
          : nextLogs;
      });
    };

    const scheduleFlush = () => {
      if (flushFrame !== null) return;
      flushFrame = window.requestAnimationFrame(flushLogs);
    };

    const setupLogStream = async () => {
      try {
        const off = await listen<string>('log_chunk', (event: Event<string>) => {
          pendingLogs.push(sanitizeLog(event.payload));
          scheduleFlush();
        });
        if (cancelled) {
          off();
          return;
        }
        unlistenLogs = off;
        await invoke('stream_docker_logs', {
          containerName: selectedContainer.getName(),
        });
      } catch (error) {
        if (!cancelled) {
          console.error('Error streaming logs:', error);
        }
      }
    };

    void setupLogStream();

    return () => {
      cancelled = true;
      if (flushFrame !== null) {
        window.cancelAnimationFrame(flushFrame);
      }
      pendingLogs.length = 0;
      unlistenLogs?.();
      invoke('cancel_stream', { streamType: 'logs' }).catch(() => {});
    };
  }, [selectedContainer, activeTab]);

  useEffect(() => {
    if (activeTab === 'INFO' && selectedContainer) {
      getInfo();
    }
  }, [activeTab, selectedContainer]);

  // @ts-ignore
  useEffect(() => {
    if (selectedContainer) {
      const intervalId = setInterval(() => {
        refreshSelectedContainer();
      }, 60000); // 60000 milliseconds = 1 minute

      return () => {
        clearInterval(intervalId);
      };
    }
  }, [selectedContainer]);

  function getInfo() {
    if (!selectedContainer) return;

    invoke('fetch_container_info', { cId: selectedContainer.Id })
      .then((info) => {
        setInfo(info);
      })
      .catch((error) => {
        console.error('Error fetching container info:', error);
      });
  }

  function sanitizeLog(log: string): string {
    return log.replace(/[\x00-\x1F\x7F]/g, '');
  }

  const isWeb = (): boolean => {
    return (
      selectedContainer?.Ports != null &&
      selectedContainer.Ports.length > 0 &&
      selectedContainer.Ports[0].PublicPort !== null
    );
  };

  // @ts-ignore
  const deleteContainer = async () => {
    let result: SweetAlertResult<any> = await Swal.fire({
      title: 'Delete container?',
      showCancelButton: true,
      confirmButtonText: 'Delete',
      cancelButtonText: 'Cancel',
      icon: 'warning',
      html: `
        <label class="flex w-full cursor-pointer items-center justify-between gap-2 py-1.5 text-left">
          <span class="font-medium">Force</span>
          <input type="checkbox" checked="checked" class="checkbox checkbox-sm" id="force-delete" />
        </label>
        <label class="flex w-full cursor-pointer items-center justify-between gap-2 py-1.5 text-left">
          <span class="font-medium">Delete volumes</span>
          <input type="checkbox" checked="checked" class="checkbox checkbox-sm" id="delete-vol"/>
        </label>
        `,
      focusConfirm: false,
      preConfirm: () => {
        return [
          (document.getElementById('force-delete') as HTMLInputElement).checked,
          (document.getElementById('delete-vol') as HTMLInputElement).checked,
        ];
      },
    });

    if (result.isDenied || result.isDismissed) {
      setLoadingButton(null);
      return null;
    }

    setLoadingButton('delete');

    invoke('delete_container', {
      containerName: selectedContainer?.getName(),
      force: result.value[0],
      delVolume: result.value[1],
    })
      .then((res) => {
        if (res) {
          toast.success(res as string);
          setSelectedContainer(null);
        }
      })
      .catch((e) => {
        toast.error(e);
      })
      .finally(() => {
        setLoadingButton(null);
      });
  };

  async function containerOperation(actionType: ActionType) {
    if (loadingButton === actionType) {
      return;
    }

    setLoadingButton(actionType);
    const startedAt = Date.now();
    // Terminal startup can lag behind the spawn call; keep the button busy
    // long enough for the user to see that something is happening.
    const minimumFeedbackMs = actionType === 'exec' ? 900 : 0;

    invoke('container_operation', {
      containerName: selectedContainer?.getName(),
      opType: actionType,
    })
      .then((res) => {
        if (res) {
          toast.success(res as string);
          refreshSelectedContainer();
        }
      })
      .catch((e) => {
        toast.error(e);
      })
      .finally(() => {
        const remaining = Math.max(0, minimumFeedbackMs - (Date.now() - startedAt));
        if (remaining > 0) {
          window.setTimeout(() => {
            setLoadingButton((current) => (current === actionType ? null : current));
          }, remaining);
        } else {
          setLoadingButton(null);
        }
      });
  }

  const exportContainer = () => {
    setLoadingButton('export');
    invoke('export_container', {
      name: selectedContainer?.getName(),
    })
      .then((res) => {
        if (res) {
          toast.success(res as string);
          refreshSelectedContainer();
        }
      })
      .catch((e) => {
        toast.error(e);
      })
      .finally(() => {
        setLoadingButton(null);
      });
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'LOGS':
        return <LogsViewer logs={logs} />;
      case 'INFO':
        return (
          <JSONSyntaxHighlighter id="json-pretty" json={info}></JSONSyntaxHighlighter>
        );
      case 'STATS':
        return <ContainerStats selectedContainer={selectedContainer} />;

      case 'PROCESSES':
        return <ContainerProcesses />;
      case 'ENV_VARS':
        return <ContainerEnvVars />;
      default:
        return null;
    }
  };

  if (selectedContainer == null) {
    return (
      <LogoScreen
        icon={<Box className="size-7" />}
        message="Select a container"
        hint="Choose a container from the list to view logs, stats, processes and configuration."
      />
    );
  }

  const statusLabel = selectedContainer.Status || (isContainerRunning ? 'Running' : 'Stopped');

  return (
    <div className="flex h-full min-w-0 flex-col">
      <header className="px-6 pt-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <ContainerNameWidget />
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-base-content/45">
              <StatusPill tone={isContainerRunning ? 'success' : 'muted'}>{statusLabel}</StatusPill>
              <span className="inline-flex items-center gap-1 font-mono">
                {selectedContainer.Id.slice(0, 7)}
                <button
                  type="button"
                  className="inline-flex size-5 items-center justify-center rounded text-base-content/35 transition hover:bg-base-200 hover:text-base-content"
                  aria-label="Copy container ID"
                  title="Copy container ID"
                  onClick={() => copyToClipboard(selectedContainer.Id)}
                >
                  <Copy className="size-3.5" />
                </button>
              </span>
              {selectedContainer.Image && (
                <span className="max-w-[240px] truncate" title={selectedContainer.Image}>
                  {selectedContainer.Image}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            <IconButton
              label="Open in browser"
              disabled={!isWeb() || !isContainerRunning}
              loading={loadingButton === 'web'}
              onClick={() => containerOperation('web')}
            >
              <Globe className="size-4" />
            </IconButton>
            <IconButton
              label={loadingButton === 'exec' ? 'Opening terminal…' : 'Open terminal'}
              disabled={!isContainerRunning}
              loading={loadingButton === 'exec'}
              onClick={() => containerOperation('exec')}
            >
              <Terminal className="size-4" />
            </IconButton>
            {isContainerRunning ? (
              <IconButton
                label="Stop container"
                variant="primary"
                loading={loadingButton === 'stop'}
                onClick={() => containerOperation('stop')}
              >
                <CircleStop className="size-4" />
              </IconButton>
            ) : (
              <IconButton
                label="Start container"
                variant="primary"
                loading={loadingButton === 'start'}
                onClick={() => containerOperation('start')}
              >
                <CirclePlay className="size-4" />
              </IconButton>
            )}
            <IconButton
              label="Restart container"
              disabled={!isContainerRunning}
              loading={loadingButton === 'restart'}
              onClick={() => containerOperation('restart')}
            >
              <RotateCw className="size-4" />
            </IconButton>
            <IconButton
              label="Delete container"
              variant="danger"
              loading={loadingButton === 'delete'}
              onClick={() => deleteContainer()}
            >
              <Trash2 className="size-4" />
            </IconButton>

            {loadingButton === 'export' ? (
              <IconButton label="Exporting container" loading disabled />
            ) : (
              <div className="dropdown dropdown-end">
                <div
                  tabIndex={0}
                  role="button"
                  aria-label="More actions"
                  className="icon-button"
                >
                  <Ellipsis className="size-4" />
                </div>
                <ul
                  tabIndex={0}
                  className="dropdown-content menu z-20 mt-2 w-48 rounded-lg border border-base-300 bg-base-100 p-1.5 text-sm shadow-lg"
                >
                  <li>
                    <button
                      type="button"
                      className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-base-content hover:bg-base-200"
                      onClick={() => {
                        (document.activeElement as HTMLElement | null)?.blur();
                        exportContainer();
                      }}
                    >
                      <Upload className="size-4" />
                      Export container
                    </button>
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 -mx-6 px-6">
          <TabBar
            tabs={[
              { id: 'LOGS', label: 'Logs' },
              { id: 'INFO', label: 'Inspect' },
              { id: 'STATS', label: 'Stats' },
              { id: 'PROCESSES', label: 'Processes' },
              { id: 'ENV_VARS', label: 'Env vars' },
              {
                id: 'TERMINAL',
                label: 'Terminal',
                onIntent: () => setTerminalMounted(true),
              },
            ]}
            active={activeTab}
            onChange={setActiveTab}
          />
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col">
        {activeTab !== 'TERMINAL' && (
          <div className="pane-body pt-5">{renderContent()}</div>
        )}
        {activeTab === 'TERMINAL' ? (
          <div className="flex min-h-0 flex-1 flex-col px-6 pb-6 pt-5">
            <TerminalComponent active />
          </div>
        ) : terminalMounted ? (
          <div className="pointer-events-none invisible absolute inset-0 flex min-h-0 flex-col px-6 pb-6 pt-5">
            <TerminalComponent active={false} />
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default ContainerDetails;
