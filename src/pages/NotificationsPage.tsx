import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  Trash2,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { DualProductLabels } from '../components/ProductBadges';
import { ProductThumbnail } from '../components/ProductThumbnail';
import { formatCountdown } from '../utils/expiryLogic';
import type { NotificationItem, Product } from '../types/expiryguard';

export const NotificationsPage: React.FC = () => {
  const {
    state,
    now,
    navigate,
    consumeProduct,
    partialConsumeProduct,
    handleNotYet,
    handleSnooze,
    clearCompletedNotifications,
    triggerReminderPreview,
    requestBrowserNotificationPermission,
    browserPermission,
  } = useInventory();

  const [tab, setTab] = useState<'pending' | 'snoozed' | 'history'>('pending');
  const [snoozeOpenId, setSnoozeOpenId] = useState<string | null>(null);
  const [dismissingIds, setDismissingIds] = useState<Record<string, boolean>>({});
  const [partialTarget, setPartialTarget] = useState<Product | null>(null);
  const [partialQty, setPartialQty] = useState('');
  const [previewProductId, setPreviewProductId] = useState<string>(() => {
    const active = state.products.find((p) => p.status === 'Active');
    return active?.id || '';
  });

  const dismissTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = dismissTimersRef.current;
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  useEffect(() => {
    if (!snoozeOpenId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSnoozeOpenId(null);
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-snooze-menu]')) {
        setSnoozeOpenId(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [snoozeOpenId]);

  const dismissWithAction = (notifId: string, action: () => void) => {
    setSnoozeOpenId(null);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      action();
      return;
    }
    setDismissingIds((prev) => ({ ...prev, [notifId]: true }));
    const timer = window.setTimeout(() => {
      action();
      setDismissingIds((prev) => {
        const next = { ...prev };
        delete next[notifId];
        return next;
      });
    }, 180);
    dismissTimersRef.current.push(timer);
  };

  const pendingList = state.notifications.filter((n) => n.status === 'Pending');
  const snoozedList = state.notifications.filter((n) => n.status === 'Snoozed');
  const historyList = state.notifications.filter(
    (n) => n.status === 'Responded' || n.status === 'Cancelled',
  );

  const visibleList: NotificationItem[] =
    tab === 'pending' ? pendingList : tab === 'snoozed' ? snoozedList : historyList;

  const activeProducts = state.products.filter((p) => p.status === 'Active');
  const effectivePreviewProductId = activeProducts.some((p) => p.id === previewProductId)
    ? previewProductId
    : activeProducts[0]?.id || '';

  const openPartial = (prod: Product) => {
    setPartialTarget(prod);
    setPartialQty(String(Math.max(0.1, Number((prod.quantity / 2).toFixed(2)))));
  };

  return (
    <div className="space-y-6 saas-panel-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#13221B]">
            Notifications &amp; Reminders
          </h1>
          <p className="text-sm text-[#47564D]">
            Respond to reminders to stop countdowns, log partial consumption, or snooze alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeProducts.length > 0 && (
            <div className="flex items-center gap-1.5 bg-white border border-[#D4DDD6] rounded-xl p-1">
              <select
                aria-label="Select active product to preview reminder"
                value={effectivePreviewProductId}
                onChange={(e) => setPreviewProductId(e.target.value)}
                className="text-xs px-2 py-1.5 bg-transparent focus:outline-none max-w-[160px]"
              >
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => effectivePreviewProductId && triggerReminderPreview(effectivePreviewProductId)}
                className="saas-btn px-3 py-1.5 rounded-lg bg-[#14452F] text-white text-xs font-semibold hover:bg-[#0F3524] whitespace-nowrap cursor-pointer"
              >
                Preview Reminder
              </button>
            </div>
          )}

          {historyList.length > 0 && (
            <button
              type="button"
              onClick={clearCompletedNotifications}
              className="saas-btn px-3 py-2 rounded-xl border border-[#D4DDD6] bg-white text-xs font-medium text-[#47564D] hover:text-[#18221D] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear Completed</span>
            </button>
          )}
        </div>
      </div>

      {/* Browser Notification Permission Banner */}
      <div className="bg-white border border-[#E2E8E3] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          {browserPermission === 'granted' ? (
            <BellRing className="w-5 h-5 text-[#14452F] shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <BellOff className="w-5 h-5 text-[#5C6B62] shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div className="text-xs text-[#47564D]">
            <div className="font-semibold text-[#18221D]">
              {browserPermission === 'granted'
                ? 'Browser notifications enabled (active while app is open)'
                : browserPermission === 'denied'
                  ? 'Browser notifications blocked — using in-app Notification Centre'
                  : 'In-app Notification Centre active'}
            </div>
            <p className="mt-0.5">
              Configured schedule: {state.settings.reminderIntervals.join(', ')} days before expiry. Background push when closed requires a backend push service in Phase-II.
            </p>
          </div>
        </div>

        {browserPermission !== 'granted' && browserPermission !== 'unsupported' && (
          <button
            type="button"
            onClick={requestBrowserNotificationPermission}
            className="saas-btn self-start sm:self-auto px-3.5 py-2 rounded-xl border border-[#14452F] text-[#14452F] text-xs font-semibold hover:bg-[#EEF3EF] whitespace-nowrap cursor-pointer"
          >
            Enable Browser Alerts
          </button>
        )}
      </div>

      {/* Segmented Tabs */}
      <div className="flex items-center gap-1.5 bg-[#E9EFEA] p-1 rounded-xl w-fit">
        {(
          [
            ['pending', `Pending (${pendingList.length})`],
            ['snoozed', `Snoozed (${snoozedList.length})`],
            ['history', `History (${historyList.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setSnoozeOpenId(null);
            }}
            className={`saas-btn px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              tab === key
                ? 'bg-white text-[#14452F] shadow-xs'
                : 'text-[#47564D] hover:text-[#18221D]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Notification Cards */}
      {visibleList.length === 0 ? (
        <div className="bg-white border border-[#E2E8E3] rounded-2xl p-10 text-center">
          <Bell className="w-8 h-8 text-[#5C6B62] mx-auto mb-2 opacity-60" aria-hidden="true" />
          <div className="text-sm font-semibold text-[#18221D]">
            No {tab} notifications
          </div>
          <p className="text-xs text-[#5C6B62] mt-1">
            Use &ldquo;Preview Reminder&rdquo; above to simulate a reminder for any active product.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleList.map((notif) => {
            const product = state.products.find((p) => p.id === notif.productId);
            const countdown = product ? formatCountdown(product, now) : null;
            const isActionable = notif.status === 'Pending' || notif.status === 'Snoozed';
            const isDismissing = Boolean(dismissingIds[notif.id]);

            return (
              <article
                key={notif.id}
                data-testid={`notification-${notif.id}`}
                className={`bg-white border border-[#E2E8E3] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5 transition-all duration-200 ease-out ${
                  isDismissing
                    ? 'opacity-0 translate-x-3 scale-[0.99] pointer-events-none'
                    : 'hover:border-[#C8D3CB]'
                }`}
              >
                <div className="flex items-start gap-4 min-w-0">
                  <ProductThumbnail
                    name={notif.productName}
                    category={notif.category}
                    storageType={notif.storageType}
                    imageUrl={notif.productImageUrl}
                    size="sm"
                  />

                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => navigate('details', notif.productId)}
                        className="font-display text-base font-bold text-[#18221D] hover:text-[#14452F] hover:underline text-left cursor-pointer"
                      >
                        {notif.productName}
                      </button>
                      <span className="text-xs font-mono text-[#5C6B62] tabular-nums">
                        {countdown ? countdown.headline : notif.notificationType}
                      </span>
                    </div>

                    {product && <DualProductLabels product={product} />}

                    {isActionable ? (
                      <p className="text-sm font-semibold text-[#14452F] pt-1">
                        Have you used this product?
                      </p>
                    ) : (
                      <p className="text-xs text-[#5C6B62] pt-1">
                        Response: <span className="font-semibold text-[#18221D]">{notif.userResponse || notif.status}</span>
                        {notif.responseTimestamp
                          ? ` · ${new Date(notif.responseTimestamp).toLocaleString()}`
                          : ''}
                      </p>
                    )}

                    {notif.status === 'Snoozed' && notif.snoozeUntil && (
                      <div className="inline-flex items-center gap-1 text-xs text-amber-800">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Snoozed until {new Date(notif.snoozeUntil).toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </div>

                {isActionable && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isDismissing}
                      onClick={() => dismissWithAction(notif.id, () => consumeProduct(notif.productId))}
                      className="saas-btn min-h-[38px] px-3.5 py-2 rounded-xl bg-[#14452F] text-white text-xs font-semibold hover:bg-[#0F3524] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Yes, Used It</span>
                    </button>

                    <button
                      type="button"
                      disabled={isDismissing}
                      onClick={() => dismissWithAction(notif.id, () => handleNotYet(notif.id))}
                      className="saas-btn min-h-[38px] px-3.5 py-2 rounded-xl border border-[#D4DDD6] bg-white text-[#18221D] text-xs font-semibold hover:bg-[#F3F6F4] whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      Not Yet
                    </button>

                    <div className="relative" data-snooze-menu>
                      <button
                        type="button"
                        disabled={isDismissing}
                        aria-expanded={snoozeOpenId === notif.id}
                        aria-haspopup="menu"
                        onClick={() => setSnoozeOpenId(snoozeOpenId === notif.id ? null : notif.id)}
                        className="saas-btn min-h-[38px] px-3.5 py-2 rounded-xl border border-[#D4DDD6] bg-white text-[#18221D] text-xs font-semibold hover:bg-[#F3F6F4] whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        Remind Me Later
                      </button>

                      {snoozeOpenId === notif.id && (
                        <div
                          role="menu"
                          className="absolute right-0 mt-1.5 w-44 bg-white border border-[#DCE4DE] rounded-xl shadow-lg p-1.5 z-20 space-y-1 saas-dropdown-enter"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => dismissWithAction(notif.id, () => handleSnooze(notif.id, 3))}
                            className="saas-btn w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-[#EEF3EF] cursor-pointer"
                          >
                            In 3 hours
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => dismissWithAction(notif.id, () => handleSnooze(notif.id, 18))}
                            className="saas-btn w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-[#EEF3EF] cursor-pointer"
                          >
                            Tomorrow morning
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => dismissWithAction(notif.id, () => handleSnooze(notif.id, 24))}
                            className="saas-btn w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-[#EEF3EF] cursor-pointer"
                          >
                            In 1 day
                          </button>
                        </div>
                      )}
                    </div>

                    {product && (
                      <button
                        type="button"
                        disabled={isDismissing}
                        onClick={() => openPartial(product)}
                        className="saas-btn min-h-[38px] px-3.5 py-2 rounded-xl border border-[#D4DDD6] bg-[#F9FBF9] text-[#14452F] text-xs font-semibold hover:bg-[#EEF3EF] whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        Partially Used
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Partial Consumption Modal */}
      {partialTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const num = Number(partialQty);
              if (!Number.isNaN(num) && num >= 0) {
                partialConsumeProduct(partialTarget.id, num);
                setPartialTarget(null);
              }
            }}
            className="saas-modal-enter bg-white rounded-2xl border border-[#DCE4DE] max-w-sm w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold">
              Partially Used — {partialTarget.name}
            </h3>
            <p className="text-xs text-[#5C6B62]">
              Current stock: {partialTarget.quantity} {partialTarget.unit}. How much remains?
            </p>
            <input
              type="number"
              step="0.01"
              min="0"
              max={partialTarget.quantity}
              required
              value={partialQty}
              onChange={(e) => setPartialQty(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] font-mono text-sm tabular-nums focus:outline-none focus:border-[#14452F]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPartialTarget(null)}
                className="saas-btn px-4 py-2 rounded-lg border border-[#DCE4DE] text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="saas-btn px-4 py-2 rounded-lg bg-[#14452F] hover:bg-[#0F3524] text-white text-sm font-medium cursor-pointer"
              >
                Update Inventory
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
