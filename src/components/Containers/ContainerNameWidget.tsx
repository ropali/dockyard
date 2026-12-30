import {Check, SquarePen, X} from "lucide-react";
import React, {useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {useContainers} from "../../state/ContainerContext";
import toast from "../../utils/toast";

export default function ContainerNameWidget(): JSX.Element {
    const {selectedContainer, refreshSelectedContainer} = useContainers();

    const [isEditingName, setIsEditingName] = useState(false);
    const [newContainerName, setNewContainerName] = useState<string>(
        selectedContainer?.getName() ?? ''
    );

    const handleNameUpdate = (): void => {
        if (!selectedContainer) {
            setIsEditingName(false);
            return;
        }

        if (newContainerName.trim() === selectedContainer.getName() || !newContainerName.trim()) {
            setIsEditingName(false);
            return;
        }

        invoke('rename_container', {
            name: selectedContainer.getName(),
            newName: newContainerName.trim()
        })
            .then((res: unknown) => {
                refreshSelectedContainer();
                setIsEditingName(false);
                toast.success(res as string);
            })
            .catch((error: unknown) => {
                toast.error('Failed to update container name');
                console.error(error);
            })
            .finally(() => setIsEditingName(false));
    };

    const startEditing = (): void => {
        setNewContainerName(selectedContainer?.getName() ?? '');
        setIsEditingName(true);
    };

    const cancelEditing = (): void => {
        setNewContainerName(selectedContainer?.getName() ?? '');
        setIsEditingName(false);
    };

    return (
        <div className="flex min-w-0 items-center gap-1.5">
            {isEditingName ? (
                <>
                    <input
                        type="text"
                        value={newContainerName}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewContainerName(e.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') handleNameUpdate();
                            if (event.key === 'Escape') cancelEditing();
                        }}
                        aria-label="Container name"
                        className="h-8 w-64 max-w-full rounded-lg border border-primary bg-base-100 px-2.5 font-display text-lg font-medium tracking-tight text-base-content focus:outline-hidden"
                        autoFocus
                        onBlur={() => setTimeout(() => setIsEditingName(false), 100)}
                    />
                    <button
                        type="button"
                        className="inline-flex size-7 items-center justify-center rounded-md text-success transition hover:bg-success/10"
                        aria-label="Save container name"
                        title="Save"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={handleNameUpdate}
                    >
                        <Check className="size-4" />
                    </button>
                    <button
                        type="button"
                        className="inline-flex size-7 items-center justify-center rounded-md text-base-content/45 transition hover:bg-base-200 hover:text-base-content"
                        aria-label="Cancel renaming"
                        title="Cancel"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={cancelEditing}
                    >
                        <X className="size-4" />
                    </button>
                </>
            ) : (
                <>
                    <h1 className="truncate font-display text-xl font-medium tracking-tight text-base-content">
                        {selectedContainer?.getName()}
                    </h1>
                    <button
                        type="button"
                        className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-base-content/35 transition hover:bg-base-200 hover:text-base-content"
                        aria-label="Rename container"
                        title="Rename container"
                        onClick={startEditing}
                    >
                        <SquarePen className="size-4" />
                    </button>
                </>
            )}
        </div>
    );
}
