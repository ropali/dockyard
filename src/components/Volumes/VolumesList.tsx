import React, { useState, useEffect, useMemo } from "react";
import {Database} from "lucide-react";
import {invoke} from "@tauri-apps/api/core";
import Swal from "sweetalert2";
import {useVolumes} from "../../state/VolumesContext"
import VolumesTopBar from "./VolumesTopBar";
import VolumeCard from "./VolumeCard";
import {PaneTitle, SelectionBar, SelectionFooter, SelectionToggle} from "../ui";
import LogoScreen from "../LogoScreen";
import toast from "../../utils/toast";
import {escapeHtml} from "../../utils";

function summarizeFailure(reason: unknown): string {
    const message = reason instanceof Error ? reason.message : typeof reason === 'string' ? reason : String(reason);
    return message.length > 140 ? `${message.slice(0, 137)}...` : message;
}

export default function VolumesList() {
    const { volumes, loadVolumes, setSelectedVolume, selectedVolume } = useVolumes();
    const [searchQuery, setSearchQuery] = useState('');
    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [selectedNames, setSelectedNames] = useState<Set<string>>(new Set());
    const [isDeleting, setIsDeleting] = useState(false);

    const filteredVolumes = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return Array.isArray(volumes) ? volumes.filter((volume) => (
            query === '' || volume.Name.toLowerCase().includes(query)
        )) : [];
    }, [volumes, searchQuery]);

    const selectedVolumes = useMemo(
        () => volumes.filter((volume) => selectedNames.has(volume.Name)),
        [volumes, selectedNames],
    );
    const selectedCount = selectedVolumes.length;
    const allVisibleSelected =
        filteredVolumes.length > 0 &&
        filteredVolumes.every((volume) => selectedNames.has(volume.Name));

    useEffect(() => {
        loadVolumes();
    }, [loadVolumes]);

    useEffect(() => {
        setSelectedNames((previous) => {
            if (previous.size === 0) {
                return previous;
            }

            const validNames = new Set(volumes.map((volume) => volume.Name));
            let changed = false;
            const next = new Set<string>();

            previous.forEach((name) => {
                if (validNames.has(name)) {
                    next.add(name);
                } else {
                    changed = true;
                }
            });

            return changed ? next : previous;
        });
    }, [volumes]);

    const toggleSelectionMode = () => {
        setIsSelectionMode((previous) => !previous);
        setSelectedNames(new Set());
    };

    const toggleVolumeSelection = (name: string) => {
        setSelectedNames((previous) => {
            const next = new Set(previous);
            if (next.has(name)) {
                next.delete(name);
            } else {
                next.add(name);
            }
            return next;
        });
    };

    const toggleVisibleSelection = () => {
        setSelectedNames((previous) => {
            const next = new Set(previous);
            if (allVisibleSelected) {
                filteredVolumes.forEach((volume) => next.delete(volume.Name));
            } else {
                filteredVolumes.forEach((volume) => next.add(volume.Name));
            }
            return next;
        });
    };

    const handleDeleteSelected = async () => {
        const targets = selectedVolumes;
        if (targets.length === 0) {
            return;
        }

        const preview = targets
            .slice(0, 5)
            .map(
                (volume) =>
                    `<li class="truncate font-mono text-[13px] text-base-content">${escapeHtml(volume.Name)}</li>`,
            )
            .join('');
        const moreCount = targets.length - 5;
        const moreItem = moreCount > 0 ? `<li class="text-[13px] text-base-content/50">+${moreCount} more</li>` : '';

        const result = await Swal.fire({
            title: `Delete ${targets.length} volume${targets.length === 1 ? '' : 's'}?`,
            showCancelButton: true,
            confirmButtonText: 'Delete',
            cancelButtonText: 'Cancel',
            icon: 'warning',
            html: `
                <p class="mb-2 text-[13px] text-base-content/60">This permanently deletes the selected volumes. Volumes in use by a container cannot be deleted.</p>
                <ul class="mb-1 max-h-36 space-y-1 overflow-y-auto rounded-lg border border-base-300 bg-base-200/50 p-2 text-left">
                    ${preview}${moreItem}
                </ul>
            `,
            focusConfirm: false,
        });

        if (!result.isConfirmed) {
            return;
        }

        setIsDeleting(true);

        try {
            const settled = await Promise.allSettled(
                targets.map((volume) => invoke('delete_volume', { name: volume.Name })),
            );

            const deletedNames = new Set<string>();
            const failures: { volume: (typeof targets)[number]; message: string }[] = [];

            settled.forEach((outcome, index) => {
                const volume = targets[index];
                if (outcome.status === 'fulfilled') {
                    deletedNames.add(volume.Name);
                } else {
                    failures.push({ volume, message: summarizeFailure(outcome.reason) });
                }
            });

            if (selectedVolume && deletedNames.has(selectedVolume.Name)) {
                setSelectedVolume(null);
            }

            if (failures.length === 0) {
                toast.success(`Deleted ${targets.length} volume${targets.length === 1 ? '' : 's'}.`);
                setSelectedNames(new Set());
                setIsSelectionMode(false);
            } else {
                setSelectedNames(new Set(failures.map((failure) => failure.volume.Name)));
                if (deletedNames.size === 0) {
                    const detail = failures.length === 1 ? `: ${escapeHtml(failures[0].message)}` : '';
                    toast.error(
                        `Failed to delete ${failures.length} volume${failures.length === 1 ? '' : 's'}${detail}`,
                        6000,
                    );
                } else {
                    toast.error(
                        `Deleted ${deletedNames.size} of ${targets.length} volumes. ${failures.length} failed.`,
                        6000,
                    );
                }
            }

            await loadVolumes();
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <div className="flex h-full flex-col">
            <header className="px-4 pb-3 pt-4">
                <div className="mb-3">
                    <PaneTitle
                        title="Volumes"
                        count={volumes.length}
                        action={
                            <SelectionToggle
                                active={isSelectionMode}
                                onClick={toggleSelectionMode}
                                disabled={isDeleting || (!isSelectionMode && volumes.length === 0)}
                            />
                        }
                    />
                </div>
                <VolumesTopBar
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                />
                {isSelectionMode && (
                    <div className="mt-2">
                        <SelectionBar
                            selectedCount={selectedCount}
                            allSelected={allVisibleSelected}
                            onToggleAll={toggleVisibleSelection}
                            onClear={() => setSelectedNames(new Set())}
                            disabled={isDeleting}
                        />
                    </div>
                )}
            </header>
            <div className="flex-1 overflow-y-auto px-3 pb-3">
                {filteredVolumes.length === 0 ? (
                    <LogoScreen
                        icon={<Database className="size-6" />}
                        message={volumes.length === 0 ? 'No volumes found' : 'No matching volumes'}
                        hint={volumes.length === 0 ? 'Create a volume and it will appear here.' : 'Try a different search.'}
                    />
                ) : (
                    <div className="space-y-2">
                        {filteredVolumes.map(volume => (
                            <VolumeCard
                                key={volume.Name}
                                volume={volume}
                                onClick={() => setSelectedVolume(volume)}
                                isSelected={selectedVolume != null && selectedVolume.Name === volume.Name}
                                selectionMode={isSelectionMode}
                                isChecked={selectedNames.has(volume.Name)}
                                onToggleCheck={() => toggleVolumeSelection(volume.Name)}
                                disabled={isDeleting}
                            />
                        ))}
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
}
