export default function NotificationBell({ count }: { count: number }) {
  return <span className="notification-bell" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-2 7-2 9h16c0-2-2-2-2-9Z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg><span>{count}</span></span>;
}