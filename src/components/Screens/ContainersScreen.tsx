import React from 'react'
import ContainersList from '../Containers/ContainersList'
import ContainerDetails from '../Containers/ContainerDetails'
import {useContainers} from '../../state/ContainerContext'
import {MasterDetail} from '../ui'

export default function ContainersScreen(): JSX.Element {
    const {selectedContainer} = useContainers();

    return (
        <MasterDetail list={<ContainersList/>}>
            <ContainerDetails key={selectedContainer?.Id ?? 'empty'}/>
        </MasterDetail>
    )
}
