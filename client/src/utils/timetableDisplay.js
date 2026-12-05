// Display-only helpers for timetable schedules. They never modify the schedule that is sent to or received from the API.

// Sunday is not shown to users; the underlying weekSchedule (and anything sent to the backend) is left untouched.
export const getVisibleDays = (weekSchedule) => (Array.isArray(weekSchedule) ? weekSchedule : []).filter((day) => day?.day !== 'Sunday');

export const sessionCountLabel = (count) => `${count} ${count === 1 ? 'Session' : 'Sessions'}`;
