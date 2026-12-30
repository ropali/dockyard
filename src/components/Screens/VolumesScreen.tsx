import React from 'react';
import {useVolumes} from '../../state/VolumesContext';
import VolumesList from '../Volumes/VolumesList';
import VolumeDetails from '../Volumes/VolumeDetails';
import {MasterDetail} from '../ui';


export default function VolumesScreen(): JSX.Element {
    const {selectedVolume} = useVolumes();

    return (
        <MasterDetail list={<VolumesList/>}>
            <VolumeDetails key={selectedVolume?.Name ?? 'empty'}/>
        </MasterDetail>
    );
}
