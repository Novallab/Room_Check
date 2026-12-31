import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { AppNotification, NotifData, setupAndroidChannels, toAppNotification } from './notificationService';

/**
 * Menghubungkan 3 kondisi aplikasi (slide 9) + interaksi tap (slide 10, Task 03):
 *  - FOREGROUND  : addNotificationReceivedListener  → onReceive
 *  - BACKGROUND  : user tap → addNotificationResponseReceivedListener → onTap
 *  - TERMINATED  : user tap saat app mati → getLastNotificationResponseAsync saat start → onTap
 */
export function useNotifications(opts: {
  onReceive: (n: AppNotification) => void;
  onTap: (n: AppNotification, data: NotifData) => void;
}) {
  const cb = useRef(opts);
  cb.current = opts;
  const handled = useRef<Set<string>>(new Set());

  useEffect(() => {
    setupAndroidChannels().catch(() => {});

    const handleResponse = (r: Notifications.NotificationResponse) => {
      // Hanya aksi default (tap pada notifikasi); hindari proses ganda untuk notifikasi yang sama.
      if (r.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const key = r.notification.request.identifier;
      if (handled.current.has(key)) return;
      handled.current.add(key);
      const n = toAppNotification(r.notification);
      cb.current.onTap(n, n.data);
    };

    const recv = Notifications.addNotificationReceivedListener((n) => cb.current.onReceive(toAppNotification(n)));
    const resp = Notifications.addNotificationResponseReceivedListener(handleResponse);

    // Kasus TERMINATED: app dibuka dari tap notifikasi
    Notifications.getLastNotificationResponseAsync().then((r) => { if (r) handleResponse(r); }).catch(() => {});

    return () => { recv.remove(); resp.remove(); };
  }, []);
}
