import React, { useEffect, useState } from 'react';
import { Bell, RotateCcw, Save } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';

export const SettingsPage: React.FC = () => {
  const {
    user,
    state,
    updateSettings,
    resetDemoData,
    requestBrowserNotificationPermission,
    browserPermission,
  } = useInventory();

  const [userName, setUserName] = useState(state.settings.userName);
  const [householdLabel, setHouseholdLabel] = useState(state.settings.householdLabel);
  const [intervals, setIntervals] = useState<number[]>(state.settings.reminderIntervals);
  const [safeMinDays, setSafeMinDays] = useState(String(state.settings.thresholds.safeMinDays));
  const [approachingMinDays, setApproachingMinDays] = useState(
    String(state.settings.thresholds.approachingMinDays),
  );
  const [defaultViewMode, setDefaultViewMode] = useState<'grid' | 'list'>(
    state.settings.defaultViewMode,
  );
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setUserName(state.settings.userName);
    setHouseholdLabel(state.settings.householdLabel);
    setIntervals(state.settings.reminderIntervals);
    setSafeMinDays(String(state.settings.thresholds.safeMinDays));
    setApproachingMinDays(String(state.settings.thresholds.approachingMinDays));
    setDefaultViewMode(state.settings.defaultViewMode);
  }, [state.settings]);

  const toggleInterval = (day: number) => {
    setIntervals((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => b - a),
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const safeNum = Math.max(2, Number(safeMinDays) || 8);
    const appNum = Math.max(1, Math.min(safeNum - 1, Number(approachingMinDays) || 4));
    updateSettings({
      userName: userName.trim() || 'User',
      householdLabel: householdLabel.trim() || 'Kitchen',
      reminderIntervals: intervals.length > 0 ? intervals : [0],
      defaultViewMode,
      thresholds: {
        safeMinDays: safeNum,
        approachingMinDays: appNum,
        nearExpiryMinDays: 1,
      },
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#13221B]">
          Settings &amp; Preferences
        </h1>
        <p className="text-sm text-[#47564D]">
          Customize reminder schedules, colour-coded status thresholds, and demo storage.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#E2E8E3] rounded-2xl p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-name" className="block text-xs font-semibold mb-1">
              Display Name
            </label>
            <input
              id="set-name"
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm"
            />
          </div>
          <div>
            <label htmlFor="set-house" className="block text-xs font-semibold mb-1">
              Household / Kitchen Label
            </label>
            <input
              id="set-house"
              type="text"
              value={householdLabel}
              onChange={(e) => setHouseholdLabel(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#EEF2EE] space-y-2.5">
          <div className="text-xs font-semibold text-[#18221D]">
            Reminder Intervals (Days Before Expiry)
          </div>
          <div className="flex flex-wrap gap-2">
            {[14, 7, 3, 1, 0].map((day) => {
              const active = intervals.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleInterval(day)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${
                    active
                      ? 'bg-[#14452F] text-white border-[#14452F]'
                      : 'bg-white text-[#47564D] border-[#D4DDD6]'
                  }`}
                >
                  {day === 0 ? 'On Expiry Day (0d)' : `${day} ${day === 1 ? 'day' : 'days'} before`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-[#EEF2EE] grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="set-safe" className="block text-xs font-semibold mb-1">
              Safe Minimum Days (Green)
            </label>
            <input
              id="set-safe"
              type="number"
              min="2"
              value={safeMinDays}
              onChange={(e) => setSafeMinDays(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono"
            />
          </div>
          <div>
            <label htmlFor="set-app" className="block text-xs font-semibold mb-1">
              Approaching Min Days (Yellow)
            </label>
            <input
              id="set-app"
              type="number"
              min="1"
              value={approachingMinDays}
              onChange={(e) => setApproachingMinDays(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono"
            />
          </div>
          <div>
            <label htmlFor="set-view" className="block text-xs font-semibold mb-1">
              Default Inventory View
            </label>
            <select
              id="set-view"
              value={defaultViewMode}
              onChange={(e) => setDefaultViewMode(e.target.value as 'grid' | 'list')}
              className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm bg-white"
            >
              <option value="grid">Grid Cards</option>
              <option value="list">Table List</option>
            </select>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EEF2EE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#18221D]">Browser Notifications</div>
            <div className="text-xs text-[#5C6B62]">
              Permission status: <span className="font-mono">{browserPermission}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={requestBrowserNotificationPermission}
            className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-[#D4DDD6] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Request Browser Permission</span>
          </button>
        </div>

        <div className="pt-4 border-t border-[#EEF2EE] flex justify-end">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#14452F] text-white text-sm font-semibold hover:bg-[#0F3524] inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>Save Preferences</span>
          </button>
        </div>
      </form>

      {/* Persistence & Reset Demo Data */}
      <section className="bg-white border border-[#E2E8E3] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#18221D]">
            Persistent Storage &amp; Demo Data
          </h2>
          <p className="text-xs text-[#5C6B62] mt-1">
            {user
              ? 'All products, reminders, and analytics persist in browser localStorage and sync to your Google account in Cloud Firestore.'
              : 'All products, reminders, consumption history, and settings persist automatically in browser localStorage across page refreshes.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="self-start sm:self-auto px-4 py-2.5 rounded-xl border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset Demo Data</span>
        </button>
      </section>

      {confirmReset && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#DCE4DE] max-w-sm w-full p-6 space-y-4">
            <h3 className="font-display text-lg font-bold">Reset Demo Data?</h3>
            <p className="text-sm text-[#47564D]">
              This restores the preloaded sample pantry items (Nandini Milk, Britannia Bread, Amul Butter, Tomatoes, Basmati Rice, Orange Juice, Paneer, Cooking Oil) with expiry dates relative to today.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-4 py-2 rounded-lg border border-[#DCE4DE] text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setConfirmReset(false);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
