import React, {useEffect, useState} from 'react';

import {useContainers} from '../../state/ContainerContext';
import {useVolumes} from '../../state/VolumesContext';

import {Container} from '../../models';

const VolumeAttachedContainers = () => {

    const { selectedVolume } = useVolumes();

    const [containerList, setContainerList] = useState<Container[]>([])

    const { containers, loadContainers, isLoading } = useContainers()


    function filterContainersByVolume() {
        let result = Array.isArray(containers) ? containers.filter((container) => {
            let matched = false
            if (container && container.Mounts) {

                container.Mounts.forEach((mount) => {
                    if (mount.Name === selectedVolume?.Name) {
                        matched = true
                    }
                })
            }

            return matched
        }) : [];

        return result
    }


    useEffect(() => {
        // Load containers if not already loaded
        if (!containers.length) {
            loadContainers();
        } else {
            // Filter containers once they are loaded
            setContainerList(filterContainersByVolume());
        }
    }, [selectedVolume, containers, loadContainers]);

    if (isLoading && containers.length === 0) {
        return (
            <div className="flex justify-center py-12">
                <span className="loading loading-spinner loading-md text-primary"></span>
            </div>
        );
    }

    if (containerList.length === 0) {
        return (
            <div className="flex justify-center py-12 text-sm text-base-content/45">
                No containers are attached to this volume.
            </div>
        );
    }

    return (
        <div className="overflow-x-auto h-full">
            <table className="data-table table-fixed">
                <thead>
                    <tr>
                        <th className="w-10">#</th>
                        <th className="w-[30%]">Name</th>
                        <th>ID</th>
                        <th className="w-[26%]">Status</th>
                    </tr>
                </thead>
                <tbody>
                    {containerList.map((container, idx) => (
                        <tr key={idx + 1}>
                            <td className="text-base-content/45">{idx + 1}</td>
                            <td className="truncate font-medium text-base-content" title={container.Names[0]?.replace("/", "")}>
                                {container.Names[0]?.replace("/", "")}
                            </td>
                            <td className="truncate font-mono" title={container.Id}>
                                {container.Id}
                            </td>
                            <td className="truncate" title={container.Status || 'N/A'}>
                                {container.Status || 'N/A'}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default VolumeAttachedContainers;
