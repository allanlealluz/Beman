export type NotificationPermissionState =
  | NotificationPermission
  | 'unsupported';

export function notificationPermissionState(): NotificationPermissionState {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export function canNotify(): boolean {
  return notificationPermissionState() === 'granted';
}

export function notify(title: string, body: string): void {
  if (!canNotify()) return;

  try {
    new Notification(title, {
      body,
      icon: './favicon.svg',
      tag: 'beman-session',
      silent: true,
    });
  } catch {
    // Alguns navegadores só permitem notificações via service worker.
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  const current = notificationPermissionState();
  if (current !== 'default') return current;

  try {
    return await Notification.requestPermission();
  } catch {
    return notificationPermissionState();
  }
}
