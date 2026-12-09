// controls nearby-marker notifications using the Haversine formula to calculate distance between the user and each saved marker
// sends one notification when user enters a 100  zone, disimisses it after leaving 150m radius.
// tracks active/pending notificationsto prevent duplicates.
import * as Notifications from 'expo-notifications';
import type { MarkerData } from '../types';

export const ENTRY_RADIUS_METERS = 100;
export const EXIT_RADIUS_METERS = 150;

export interface ActiveNotification {
  markerId: number;
  notificationId: string;
  timestamp: number;
}

export function calculateDistanceMeters(
  latitude1: number,
  longitude1: number,
  latitude2: number,
  longitude2: number,
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(latitude2 - latitude1);
  const longitudeDelta = toRadians(longitude2 - longitude1);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(latitude1)) *
      Math.cos(toRadians(latitude2)) *
      Math.sin(longitudeDelta / 2) ** 2;

  return 2 * 6_371_000 * Math.asin(Math.sqrt(Math.min(1, haversine))); // haversine formula
}

class ProximityNotificationManager {
  private readonly activeNotifications = new Map<number, ActiveNotification>();
  private readonly pendingNotifications = new Map<number, Promise<void>>();
  private readonly insideZones = new Set<number>();

  async restorePresentedNotifications(): Promise<void> {
    const presented = await Notifications.getPresentedNotificationsAsync();
    for (const notification of presented) {
      const markerId = notification.request.content.data?.markerId;
      if (typeof markerId === 'number') {
        this.activeNotifications.set(markerId, {
          markerId,
          notificationId: notification.request.identifier,
          timestamp: Date.now(),
        });
        this.insideZones.add(markerId);
      }
    }
  }

  async evaluateLocation(
    latitude: number,
    longitude: number,
    markers: MarkerData[],
  ): Promise<void> {
    const existingIds = new Set(markers.map((marker) => marker.id));
    const knownIds = new Set([
      ...this.activeNotifications.keys(),
      ...this.insideZones,
      ...this.pendingNotifications.keys(),
    ]);

    await Promise.all(
      [...knownIds]
        .filter((markerId) => !existingIds.has(markerId))
        .map((markerId) => this.leaveZone(markerId)),
    );

    await Promise.all(
      markers.map(async (marker) => {
        const distance = calculateDistanceMeters(
          latitude,
          longitude,
          marker.coordinate.latitude,
          marker.coordinate.longitude,
        );
        const isInside = this.insideZones.has(marker.id);
        const hasActiveNotification = this.activeNotifications.has(marker.id);

        if ((isInside || hasActiveNotification) && distance > EXIT_RADIUS_METERS) {
          await this.leaveZone(marker.id);
        } else if (!isInside && distance <= ENTRY_RADIUS_METERS) {
          await this.enterZone(marker);
        }
      }),
    );
  }

  async enterZone(marker: MarkerData): Promise<void> {
    if (this.insideZones.has(marker.id)) {
      return;
    }
    this.insideZones.add(marker.id);

    if (this.activeNotifications.has(marker.id)) {
      return;
    }

    const pending = this.pendingNotifications.get(marker.id);
    if (pending) {
      return pending;
    }

    const schedule = async () => {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: `You're near ${marker.title}`,
          body: 'You are close to a saved place on your map.',
          data: { markerId: marker.id },
          sound: true,
        },
        trigger: { channelId: 'marker-proximity' },
      });

      const activeNotification: ActiveNotification = {
        markerId: marker.id,
        notificationId,
        timestamp: Date.now(),
      };
      this.activeNotifications.set(marker.id, activeNotification);

      if (!this.insideZones.has(marker.id)) {
        await this.dismiss(marker.id);
      }
    };

    const operation = schedule()
      .catch((error: unknown) => {
        this.insideZones.delete(marker.id);
        throw error;
      })
      .finally(() => {
        this.pendingNotifications.delete(marker.id);
      });
    this.pendingNotifications.set(marker.id, operation);
    return operation;
  }

  async leaveZone(markerId: number): Promise<void> {
    this.insideZones.delete(markerId);
    const pending = this.pendingNotifications.get(markerId);
    if (pending) {
      await pending;
    }
    await this.dismiss(markerId);
  }

  private async dismiss(markerId: number): Promise<void> {
    const active = this.activeNotifications.get(markerId);
    if (!active) {
      return;
    }
    await Notifications.dismissNotificationAsync(active.notificationId);
    this.activeNotifications.delete(markerId);
  }
}

export const proximityNotifications = new ProximityNotificationManager();
