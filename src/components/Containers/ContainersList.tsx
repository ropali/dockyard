import React, { useEffect, useState, useMemo } from 'react';
import {Box} from 'lucide-react';
import {invoke} from '@tauri-apps/api/core';
import Swal from 'sweetalert2';
import ContainersTopBar from './ContainersTopBar';
import ContainerCard from './ContainerCard';
import ComposeContainerGroup from './ComposeContainerGroup';
import { useContainers } from '../../state/ContainerContext';
import { groupContainersByComposeProject } from '../../utils/docker-compose';
import { PaneTitle, SelectionBar, SelectionFooter, SelectionToggle } from '../ui';
import LogoScreen from '../LogoScreen';
import toast from '../../utils/toast';
import { escapeHtml } from '../../utils';

enum ContainerFilterType {
    All = 'All',
    Running = 'Running',
    Stopped = 'Stopped'
}

function summarizeFailure(reason: unknown): string {
    const message = reason instanceof Error ? reason.message : typeof reason === 'string' ? reason : String(reason);
    return message.length > 140 ? `${message.slice(0, 137)}...` : message;
}

const ContainersList = () => {
    const { containers, loadContainers, selectedContainer, setSelectedContainer, isLoading, error } = useContainers();
    const [searchQuery, setSearchQuery] = useState('');
    const [containerFilter, setContainerFilter] = useState<ContainerFilterType>(ContainerFilterType.All);
    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isDeleting, setIsDeleting] = useState(false);

    const filteredContainers = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return containers.filter((container) => {
            const matchesSearchQuery =
                query === '' || container.getName().toLowerCase().includes(query);
            let matchesFilter = true;
            switch (containerFilter) {
                case ContainerFilterType.Running:
                    matchesFilter = container.isRunning();
                    break;
                case ContainerFilterType.Stopped:
                    matchesFilter = !container.isRunning();
                    break;
            }

            return matchesSearchQuery && matchesFilter;
        });
    }, [containers, searchQuery, containerFilter]);

    const { composeProjects, standaloneContainers } = useMemo(() => {
        return groupContainersByComposeProject(filteredContainers);
    }, [filteredContainers]);

    const selectedContainers = useMemo(
        () => containers.filter((container) => selectedIds.has(container.Id)),
        [containers, selectedIds],
    );
    const selectedCount = selectedContainers.length;
    const allVisibleSelected =
        filteredContainers.length > 0 &&
        filteredContainers.every((container) => selectedIds.has(container.Id));

    useEffect(() => {
        loadContainers();
        const interval = setInterval(loadContainers, 3000);
        return () => clearInterval(interval);
    }, [loadContainers]);

    useEffect(() => {
        setSelectedIds((previous) => {
            if (previous.size === 0) {
                return previous;
            }

            const validIds = new Set(containers.map((container) => container.Id));
            let changed = false;
            const next = new Set<string>();

            previous.forEach((id) => {
                if (validIds.has(id)) {
                    next.add(id);
                } else {
                    changed = true;
                }
            });

            return changed ? next : previous;
        });
    }, [containers]);

    const toggleSelectionMode = () => {
        setIsSelectionMode((previous) => !previous);
        setSelectedIds(new Set());
    };

    const toggleContainerSelection = (id: string) => {
        setSelectedIds((previous) => {
            const next = new Set(previous);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    const toggleVisibleSelection = () => {
        setSelectedIds((previous) => {
            const next = new Set(previous);
            if (allVisibleSelected) {
                filteredContainers.forEach((container) => next.delete(container.Id));
            } else {
                filteredContainers.forEach((container) => next.add(container.Id));
            }
            return next;
        });
    };

    const handleDeleteSelected = async () => {
        const targets = selectedContainers;
        if (targets.length === 0) {
            return;
        }

        const preview = targets
            .slice(0, 5)
            .map(
                (container) =>
                    `<li class="truncate font-mono text-[13px] text-base-content">${escapeHtml(container.getName())}</li>`,
            )
            .join('');
        const moreCount = targets.length - 5;
        const moreItem = moreCount > 0 ? `<li class="text-[13px] text-base-content/50">+${moreCount} more</li>` : '';

        const result = await Swal.fire({
            title: `Delete ${targets.length} container${targets.length === 1 ? '' : 's'}?`,
            showCancelButton: true,
            confirmButtonText: 'Delete',
            cancelButtonText: 'Cancel',
            icon: 'warning',
            html: `
                <p class="mb-2 text-[13px] text-base-content/60">This permanently deletes the selected containers.</p>
                <ul class="mb-3 max-h-32 space-y-1 overflow-y-auto rounded-lg border border-base-300 bg-base-200/50 p-2 text-left">
                    ${preview}${moreItem}
                </ul>
                <label class="flex w-full cursor-pointer items-center justify-between gap-2 py-1.5 text-left">
                    <span class="font-medium">Force</span>
                    <input type="checkbox" checked="checked" class="checkbox checkbox-sm" id="bulk-force-delete" />
                </label>
                <label class="flex w-full cursor-pointer items-center justify-between gap-2 py-1.5 text-left">
                    <span class="font-medium">Delete volumes</span>
                    <input type="checkbox" checked="checked" class="checkbox checkbox-sm" id="bulk-delete-vol" />
                </label>
            `,
            focusConfirm: false,
            preConfirm: () => {
                const force = document.getElementById('bulk-force-delete') as HTMLInputElement | null;
                const delVolume = document.getElementById('bulk-delete-vol') as HTMLInputElement | null;
                return [Boolean(force?.checked), Boolean(delVolume?.checked)];
            },
        });

        if (!result.isConfirmed || !Array.isArray(result.value)) {
            return;
        }

        const [force, delVolume] = result.value as [boolean, boolean];
        setIsDeleting(true);

        try {
            const settled = await Promise.allSettled(
                targets.map((container) =>
                    invoke('delete_container', {
                        containerName: container.getName(),
                        force,
                        delVolume,
                    }),
                ),
            );

            const deletedIds = new Set<string>();
            const failures: { container: (typeof targets)[number]; message: string }[] = [];

            settled.forEach((outcome, index) => {
                const container = targets[index];
                if (outcome.status === 'fulfilled') {
                    deletedIds.add(container.Id);
                } else {
                    failures.push({ container, message: summarizeFailure(outcome.reason) });
                }
            });

            if (selectedContainer && deletedIds.has(selectedContainer.Id)) {
                setSelectedContainer(null);
            }

            if (failures.length === 0) {
                toast.success(`Deleted ${targets.length} container${targets.length === 1 ? '' : 's'}.`);
                setSelectedIds(new Set());
                setIsSelectionMode(false);
            } else {
                setSelectedIds(new Set(failures.map((failure) => failure.container.Id)));
                if (deletedIds.size === 0) {
                    const detail = failures.length === 1 ? `: ${escapeHtml(failures[0].message)}` : '';
                    toast.error(
                        `Failed to delete ${failures.length} container${failures.length === 1 ? '' : 's'}${detail}`,
                        6000,
                    );
                } else {
                    toast.error(
                        `Deleted ${deletedIds.size} of ${targets.length} containers. ${failures.length} failed.`,
                        6000,
                    );
                }
            }

            await loadContainers();
        } finally {
            setIsDeleting(false);
        }
    };

    if (error) {
        return (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                <p className="text-sm text-error">Error loading containers: {error}</p>
                <button className="btn btn-primary btn-sm h-9" onClick={loadContainers}>
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div className="flex h-full flex-col">
            <header className="px-4 pb-3 pt-4">
                <div className="mb-3">
                    <PaneTitle
                        title="Containers"
                        count={containers.length}
                        action={
                            <SelectionToggle
                                active={isSelectionMode}
                                onClick={toggleSelectionMode}
                                disabled={isDeleting || (!isSelectionMode && containers.length === 0)}
                            />
                        }
                    />
                </div>
                <ContainersTopBar
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    filter={containerFilter}
                    onFilterChange={(value) => setContainerFilter(value as ContainerFilterType)}
                />
                {isSelectionMode && (
                    <div className="mt-2">
                        <SelectionBar
                            selectedCount={selectedCount}
                            allSelected={allVisibleSelected}
                            onToggleAll={toggleVisibleSelection}
                            onClear={() => setSelectedIds(new Set())}
                            disabled={isDeleting}
                        />
                    </div>
                )}
            </header>
            <div className="flex-1 overflow-y-auto px-3 pb-3">
                {isLoading && containers.length === 0 ? (
                    <div className="flex h-full items-center justify-center">
                        <span className="loading loading-spinner loading-md text-primary"></span>
                    </div>
                ) : filteredContainers.length === 0 ? (
                    <LogoScreen
                        icon={<Box className="size-6" />}
                        message="No containers found"
                        hint={
                            searchQuery || containerFilter !== ContainerFilterType.All
                                ? 'Try a different search or filter.'
                                : 'Start a container and it will appear here.'
                        }
                    />
                ) : (
                    <div>
                        {/* Docker Compose Groups */}
                        {composeProjects.map((project) => (
                            <ComposeContainerGroup
                                key={project.name}
                                project={project}
                                onContainerSelect={setSelectedContainer}
                                selectedContainer={selectedContainer}
                                selectionMode={isSelectionMode}
                                selectedIds={selectedIds}
                                onToggleContainer={(container) => toggleContainerSelection(container.Id)}
                                disabled={isDeleting}
                            />
                        ))}

                        {/* Standalone Containers */}
                        {standaloneContainers.length > 0 && (
                            <div className="space-y-2">
                                {standaloneContainers.map((container) => (
                                    <ContainerCard
                                        key={container.Id}
                                        container={container}
                                        onClick={() => setSelectedContainer(container)}
                                        isSelected={selectedContainer?.Id === container.Id}
                                        selectionMode={isSelectionMode}
                                        isChecked={selectedIds.has(container.Id)}
                                        onToggleCheck={() => toggleContainerSelection(container.Id)}
                                        disabled={isDeleting}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
            {isSelectionMode && (
                <SelectionFooter
                    label={selectedCount > 0 ? `Delete selected (${selectedCount})` : 'Delete selected'}
                    onClick={handleDeleteSelected}
                    disabled={selectedCount === 0}
                    busy={isDeleting}
                />
            )}
        </div>
    );
};

export default ContainersList;
