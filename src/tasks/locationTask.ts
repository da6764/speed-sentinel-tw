import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { LOCATION_TASK } from '../lib/constants';
import { ingestLocations } from '../lib/radar';

if (Platform.OS !== 'web' && !TaskManager.isTaskDefined(LOCATION_TASK)) {
  TaskManager.defineTask<{ locations?: import('expo-location').LocationObject[] }>(
    LOCATION_TASK,
    async ({ data, error }) => {
      if (error || !data?.locations?.length) {
        return;
      }
      await ingestLocations(data.locations);
    },
  );
}
