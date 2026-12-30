import React, { useEffect, useState } from 'react';
import { Container } from '../../models/Container';
import { ComposeProject } from '../../utils/docker-compose';
import { ChevronDown, ChevronRight, Layers } from 'lucide-react';
import { SelectionCheckbox } from '../ui';

interface ComposeContainerGroupProps {
    project: ComposeProject;
    onContainerSelect: (container: Container) => void;
    selectedContainer: Container | null;
    selectionMode?: boolean;
    selectedIds?: Set<string>;
    onToggleContainer?: (container: Container) => void;
    disabled?: boolean;
}

// Smaller variant of ContainerCard for child containers
const SmallContainerCard = ({
    container,
    onClick,
    isSelected,
    selectionMode,
    isChecked,
    onToggleCheck,
    disabled,
}: {
    container: Container;
    onClick: () => void;
    isSelected: boolean;
    selectionMode: boolean;
    isChecked: boolean;
    onToggleCheck: () => void;
    disabled: boolean;
}) => {
    const isRunning = container.isRunning();
    const composeService = container.getDockerComposeService();
    const firstPort = container.Ports?.find((port) => port.PublicPort && port.PublicPort > 0);
    const statusLabel = container.Status?.split(' ')[0] || (isRunning ? 'Up' : 'Exited');
    const highlighted = selectionMode ? isChecked : isSelected;

    const handleClick = () => {
        if (selectionMode) {
            onToggleCheck();
        } else {
            onClick();
        }
    };

    return (
        <button
            type="button"
            className="list-card group p-2.5 disabled:cursor-not-allowed disabled:opacity-60"
            data-selected={highlighted}
            aria-pressed={selectionMode ? undefined : isSelected}
            role={selectionMode ? 'checkbox' : undefined}
            aria-checked={selectionMode ? isChecked : undefined}
            onClick={handleClick}
            disabled={disabled}
        >
            <div className={`flex items-start gap-2.5 ${selectionMode ? 'pr-0' : 'pr-4'}`}>
                {selectionMode ? (
                    <SelectionCheckbox checked={isChecked} />
                ) : (
                    <span
                        className={`mt-1.5 size-1.5 shrink-0 rounded-full ${isRunning ? 'bg-success' : 'bg-base-content/25'}`}
                        aria-hidden="true"
                    />
                )}
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-medium text-base-content">
                            {container.getName()}
                        </span>
                        {composeService && (
                            <span className="shrink-0 text-[13px] text-primary">{composeService}</span>
                        )}
                    </div>
                    <p className="mt-0.5 truncate text-[13px] text-base-content/45" title={container.Image}>
                        {container.Image || container.getImageName()}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[13px] text-base-content/45">
                        <span>{statusLabel}</span>
                        {firstPort && (
                            <span className="font-mono">
                                {firstPort.PublicPort} → {firstPort.PrivatePort}
                            </span>
                        )}
                    </div>
                </div>
            </div>
            {!selectionMode && (
                <ChevronRight
                    className={`absolute right-2.5 top-1/2 size-4 -translate-y-1/2 transition-colors ${
                        isSelected ? 'text-primary' : 'text-base-content/25 group-hover:text-base-content/60'
                    }`}
                />
            )}
        </button>
    );
};

const ComposeContainerGroup = ({
    project,
    onContainerSelect,
    selectedContainer,
    selectionMode = false,
    selectedIds,
    onToggleContainer,
    disabled = false,
}: ComposeContainerGroupProps) => {
    const [isExpanded, setIsExpanded] = useState(false);

    useEffect(() => {
        if (selectionMode) {
            setIsExpanded(true);
        }
    }, [selectionMode]);

    return (
        <div className="mb-3">
            <button
                type="button"
                className="list-card group"
                aria-expanded={isExpanded}
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-start gap-3 pr-5">
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                        <Layers className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium text-base-content">{project.name}</span>
                            <span className="shrink-0 rounded-md border border-base-300 bg-base-200 px-1.5 py-0.5 text-[13px] text-base-content/50">
                                Compose
                            </span>
                        </div>
                        <p className="mt-1 text-[13px] text-base-content/45">
                            {project.runningCount}/{project.totalCount} running · {project.containers.length} services
                        </p>
                    </div>
                </div>
                <ChevronDown
                    className={`absolute right-3 top-1/2 size-4 -translate-y-1/2 text-base-content/35 transition-transform ${
                        isExpanded ? 'rotate-180' : ''
                    }`}
                />
            </button>

            {isExpanded && (
                <div className="ml-4 mt-2 space-y-1.5 border-l border-base-300 pl-2.5">
                    {project.containers.map((container) => (
                        <SmallContainerCard
                            key={container.Id}
                            container={container}
                            onClick={() => onContainerSelect(container)}
                            isSelected={selectedContainer?.Id === container.Id}
                            selectionMode={selectionMode}
                            isChecked={selectedIds?.has(container.Id) ?? false}
                            onToggleCheck={() => onToggleContainer?.(container)}
                            disabled={disabled}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

export default ComposeContainerGroup;
