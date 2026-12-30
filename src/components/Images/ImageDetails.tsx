import {invoke} from '@tauri-apps/api/core';
import React, {useEffect, useState} from 'react';
import toast from '../../utils/toast';
import {useImages} from "../../state/ImagesContext";
import {Copy, Layers, Trash2, Upload} from 'lucide-react';
import {copyToClipboard, formatDockerDate, formatSize} from '../../utils';
import LogoScreen from '../LogoScreen';
import JSONSyntaxHighlighter from "../JSONSyntaxHighlighter";
import ImageHistory from "./ImageHistory";
import Swal, {SweetAlertResult} from "sweetalert2";
import {TabBar, TagChips} from "../ui";

type ImageTab = 'INSPECT' | 'HISTORY';

function ImageDetails() {
    const {selectedImage, setSelectedImage, loadImages} = useImages();
    const [activeTab, setActiveTab] = useState<ImageTab>('INSPECT');
    const [info, setInfo] = useState("");
    const [loadingButton, setLoadingButton] = useState<string | null>(null);

    useEffect(() => {
        if (selectedImage && activeTab === 'INSPECT') {
            getInfo();
        }
    }, [activeTab, selectedImage]);

    function getInfo() {
        invoke('image_info', {name: selectedImage?.getName()}).then((info) => {
            setInfo(info as string);
        }).catch((error) => {
            console.error("Error fetching image info:", error);
            toast.error(error as string);
        });
    }

    const renderContent = () => {
        switch (activeTab) {
            case 'INSPECT':
                return <JSONSyntaxHighlighter id="json-pretty" json={info}></JSONSyntaxHighlighter>;
            case 'HISTORY':
                return <ImageHistory/>;
            default:
                return null;
        }
    };

    const handleDelete = async (event: React.MouseEvent<HTMLButtonElement>): Promise<void> => {
        event.preventDefault();
        let result: SweetAlertResult = await Swal.fire({
            title: 'Delete image?',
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
              <span class="font-medium">Prune</span>
              <input type="checkbox" checked="checked" class="checkbox checkbox-sm" id="prune"/>
            </label>
        `,
            focusConfirm: false,
            preConfirm: () => {
                return [
                    (document.getElementById('force-delete') as HTMLInputElement).checked,
                    (document.getElementById('prune') as HTMLInputElement).checked,
                ];
            },
        });

        if (result.isDenied || result.isDismissed) {
            setLoadingButton(null);
            return;
        }

        setLoadingButton("delete-btn");

        invoke("delete_image", {
            imageName: selectedImage?.getName(),
            force: result.value[0],
            noPrune: result.value[1],
        }).then((_: unknown) => {
            toast.success('Image successfully deleted!');
            setSelectedImage(null);
            loadImages();
        }).catch((err) => {
            toast.error(err);
        }).finally(() => {
            setLoadingButton(null);
        });
    };

    const exportImage = () => {
        setLoadingButton("export-btn");

        invoke("export_image", {imageName: selectedImage?.getName()}).then((res) => {
            toast.success(res as string);
        }).catch((err) => {
            toast.error(err);
        }).finally(() => {
            setLoadingButton(null);
        });
    }


    if (selectedImage == null) {
        return (
            <LogoScreen
                icon={<Layers className="size-7"/>}
                message="Select an image"
                hint="Choose an image from the list to inspect its configuration and layer history."
            />
        );
    }

    const name = selectedImage.getName();
    const isExporting = loadingButton === 'export-btn';
    const isDeleting = loadingButton === 'delete-btn';

    return (
        <div className="flex h-full min-w-0 flex-col">
            <header className="px-6 pt-5">
                <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <div className="flex min-w-0 items-center gap-1.5">
                            <h1 className="truncate font-display text-xl font-medium tracking-tight text-base-content" title={name}>
                                {name}
                            </h1>
                            <button
                                type="button"
                                className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-base-content/35 transition hover:bg-base-200 hover:text-base-content"
                                onClick={() => copyToClipboard(name)}
                                aria-label="Copy image name"
                                title="Copy image name"
                            >
                                <Copy className="size-4"/>
                            </button>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-base-content/45">
                            <span className="inline-flex items-center gap-1 font-mono">
                                {selectedImage.getShortId()}
                                <button
                                    type="button"
                                    className="inline-flex size-5 items-center justify-center rounded text-base-content/35 transition hover:bg-base-200 hover:text-base-content"
                                    onClick={() => copyToClipboard(selectedImage.Id)}
                                    aria-label="Copy full image ID"
                                    title="Copy full ID"
                                >
                                    <Copy className="size-3.5"/>
                                </button>
                            </span>
                            <span>{formatSize(selectedImage.Size)}</span>
                            <span>Created {formatDockerDate(selectedImage.Created)}</span>
                        </div>
                        <TagChips tags={(selectedImage.RepoTags ?? []).slice(1)} />
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                        <button
                            type="button"
                            className="inline-flex h-9 items-center gap-2 rounded-lg border border-base-300 bg-base-100 px-3 text-sm font-medium text-base-content/75 transition hover:bg-base-200 hover:text-base-content active:translate-y-px disabled:opacity-50"
                            onClick={exportImage}
                            disabled={isExporting || isDeleting}
                        >
                            {isExporting ? <span className="loading loading-spinner loading-xs"/> : <Upload className="size-4"/>}
                            Export
                        </button>
                        <button
                            type="button"
                            className="inline-flex h-9 items-center gap-2 rounded-lg border border-base-300 bg-base-100 px-3 text-sm font-medium text-base-content/75 transition hover:border-error/30 hover:bg-error/10 hover:text-error active:translate-y-px disabled:opacity-50"
                            onClick={handleDelete}
                            disabled={isExporting || isDeleting}
                        >
                            {isDeleting ? <span className="loading loading-spinner loading-xs"/> : <Trash2 className="size-4"/>}
                            Delete
                        </button>
                    </div>
                </div>

                <div className="mt-4 -mx-6 px-6">
                    <TabBar
                        tabs={[
                            {id: 'INSPECT', label: 'Inspect'},
                            {id: 'HISTORY', label: 'History'},
                        ]}
                        active={activeTab}
                        onChange={setActiveTab}
                    />
                </div>
            </header>
            <div className="pane-body pt-5">
                {renderContent()}
            </div>
        </div>
    );
}

export default ImageDetails;
