import { X } from 'lucide-react';

function NotificationBanner({ notifications, onDismiss }) {
    const activeNotification = notifications.find((notification) => !notification.dismissed && !notification.read);

    if (!activeNotification) return null;

    return (
        <div className="notification-modal-backdrop">
            <section
                className={`notification-modal notification-modal--${activeNotification.type}`}
                role="dialog"
                aria-modal="true"
                aria-labelledby="dashboard-notification-title"
                aria-describedby="dashboard-notification-message"
            >
                <button
                    className="notification-dismiss"
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() => onDismiss(activeNotification.id)}
                >
                    <X aria-hidden="true" size={20} />
                </button>
                <h2 id="dashboard-notification-title">{activeNotification.title}</h2>
                <p id="dashboard-notification-message">{activeNotification.message}</p>
            </section>
        </div>
    );
}

export default NotificationBanner;
