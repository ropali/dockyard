import React, {useEffect, useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {Container as ContainerIcon} from 'lucide-react';
import toast from '../../utils/toast';
import {useContainers} from '../../state/ContainerContext';
import LogoScreen from '../LogoScreen';
import {ContainerProcess} from "../../models";


const ContainerProcesses = () => {
    const {selectedContainer} = useContainers();
    const [processes, setProcess] = useState<ContainerProcess[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const isContainerRunning = () => {
        return (
            selectedContainer != null &&
            selectedContainer?.Status.toLowerCase().includes('up')
        );
    };

    const getProcesses = async () => {
        try {
            const response: string[][] = await invoke('get_container_processes', {
                container: selectedContainer?.getName() || '',
            });

            setProcess(response.map((process: string[]) => {
                return new ContainerProcess(
                    {
                        uuid: process[0],
                        pid: process[1],
                        ppid: process[2],
                        c: process[3],
                        tty: process[4],
                        time: process[5],
                        cmd: process[6],
                    }
                )
            }));
        } catch (error) {
            toast.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        let intervalId: number | undefined;

        if (isContainerRunning()) {
            setIsLoading(true);
            getProcesses();
            intervalId = window.setInterval(() => {
                getProcesses();
            }, 10000); // Calls getProcesses every 10 seconds
        }

        return () => {
            if (intervalId) {
                clearInterval(intervalId);
            }
        }
    }, [selectedContainer]);

    if (!isContainerRunning()) {
        return (
            <LogoScreen
                icon={<ContainerIcon className="size-7"/>}
                message="Container is not running"
                hint="Start the container to view its processes."
            />
        );
    }

    if (isLoading && processes.length === 0) {
        return (
            <div className="flex justify-center py-12">
                <span className="loading loading-spinner loading-md text-primary"></span>
            </div>
        );
    }

    if (processes.length === 0) {
        return (
            <div className="flex justify-center py-12 text-sm text-base-content/45">
                No processes found.
            </div>
        );
    }

    return (
        <div className="overflow-x-auto h-full">
            <table className="data-table">
                <thead>
                <tr>
                    <th>UUID</th>
                    <th>PID</th>
                    <th>PPID</th>
                    <th>C</th>
                    <th>TTY</th>
                    <th>Time</th>
                    <th>Command</th>
                </tr>
                </thead>
                <tbody>
                {processes.map((process, index) => (
                    <tr key={index}>
                        <td className="font-mono text-base-content/50">{process.uuid}</td>
                        <td className="font-mono">{process.pid}</td>
                        <td className="font-mono">{process.ppid}</td>
                        <td>{process.c}</td>
                        <td>{process.tty}</td>
                        <td className="font-mono">{process.time}</td>
                        <td className="max-w-md truncate font-mono" title={process.cmd}>{process.cmd}</td>
                    </tr>
                ))}
                </tbody>
            </table>
        </div>
    );
};

export default ContainerProcesses;
