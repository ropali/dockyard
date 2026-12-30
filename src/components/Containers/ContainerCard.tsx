import React from 'react';

import { Container } from '../../models/Container';
import { ChevronRight } from 'lucide-react';
import { SelectionCheckbox } from '../ui';

interface ContainerCardProps {
    container: Container;
    onClick: () => void;
    isSelected: boolean;
    selectionMode?: boolean;
    isChecked?: boolean;
    onToggleCheck?: () => void;
    disabled?: boolean;
}

const ContainerCard = ({
    container,
    onClick,
    isSelected,
    selectionMode = false,
    isChecked = false,
    onToggleCheck,
    disabled = false,
}: ContainerCardProps) => {
    const isRunning = container.isRunning();
    const isComposeContainer = container.isDockerComposeContainer();
    const composeService = container.getDockerComposeService();
    const firstPort = container.Ports?.find((port) => port.PublicPort && port.PublicPort > 0);
    const statusLabel = container.Status?.split(' ')[0] || (isRunning ? 'Up' : 'Exited');
    const highlighted = selectionMode ? isChecked : isSelected;

    const handleClick = () => {
        if (selectionMode) {
            onToggleCheck?.();
        } else {
            onClick();
        }
    };

    return (
        <button
            type="button"
            className="list-card group disabled:cursor-not-allowed disabled:opacity-60"
            data-selected={highlighted}
            aria-pressed={selectionMode ? undefined : isSelected}
            role={selectionMode ? 'checkbox' : undefined}
            aria-checked={selectionMode ? isChecked : undefined}
            onClick={handleClick}
            disabled={disabled}
        >
            <div className={`flex items-start gap-3 ${selectionMode ? 'pr-0' : 'pr-5'}`}>
                {selectionMode ? (
                    <SelectionCheckbox checked={isChecked} />
                ) : (
                    <span
                        className={`mt-1.5 size-2 shrink-0 rounded-full ${isRunning ? 'bg-success' : 'bg-base-content/25'}`}
                        aria-hidden="true"
                    />
                )}
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-base-content">{container.getName()}</span>
                        {isComposeContainer && composeService && (
                            <span className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-[13px] font-medium text-primary">
                                {composeService}
                            </span>
                        )}
                    </div>
                    <p className="mt-0.5 truncate text-[13px] text-base-content/45" title={container.Image}>
                        {container.Image || container.getImageName()}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-base-content/45">
                        <span className="font-mono">{container.Id.slice(0, 7)}</span>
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
                    className={`absolute right-3 top-1/2 size-4 -translate-y-1/2 transition-colors ${
                        isSelected ? 'text-primary' : 'text-base-content/25 group-hover:text-base-content/60'
                    }`}
                />
            )}
        </button>
    );
};

export default ContainerCard;
