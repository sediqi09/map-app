// this file configures how local notifications behave
// user enters a markers 100m radius, proximity.ts schedules a notification
// then this file tells expo to display that notification as a banner with sound, 
// show in the list, leave the app badge unchanged.

import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});
