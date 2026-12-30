import React, { useEffect, useState, useMemo } from 'react';
import {Box} from 'lucide-react';
import ContainersTopBar from './ContainersTopBar';
import ContainerCard from './ContainerCard';
import ComposeContainerGroup from './ComposeContainerGroup';
import { useContainers } from '../../state/ContainerContext';
import { groupContainersByComposeProject } from '../../utils/docker-compose';
import { PaneTitle } from '../ui';
import LogoScreen from '../LogoScreen';

enum ContainerFilterType {
    All = 'All',
    Running = 'Running',
    Stopped = 'Stopped'
}

const ContainersList = () => {
    const { containers, loadContainers, selectedContainer, setSelectedContainer, isLoading, error } = useContainers();
    const [searchQuery, setSearchQuery] = useState('');
    const [containerFilter, setContainerFilter] = useState<ContainerFilterType>(ContainerFilterType.All);

    const filteredContainers = useMemo(() => {
        return containers.filter((container) => {
            const matchesSearchQuery = container.getName().toLowerCase().includes(searchQuery.toLowerCase());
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

    useEffect(() => {
        loadContainers();
        const interval = setInterval(loadContainers, 3000);
        return () => clearInterval(interval);
    }, [loadContainers]);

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
                    <PaneTitle title="Containers" count={containers.length} />
                </div>
                <ContainersTopBar
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    filter={containerFilter}
                    onFilterChange={(value) => setContainerFilter(value as ContainerFilterType)}
                />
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
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default ContainersList;
