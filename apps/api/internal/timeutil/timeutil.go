package timeutil

import "time"

// Location is the time zone used for persisted timestamps and calendar-day aggregation.
var Location = time.FixedZone("CST", 8*60*60)

// Now returns the current time in Location.
func Now() time.Time {
	return time.Now().In(Location)
}

// Date formats value as a calendar date in Location.
func Date(value time.Time) string {
	return value.In(Location).Format(time.DateOnly)
}

// ParseDate parses a YYYY-MM-DD date as midnight in Location.
func ParseDate(value string) (time.Time, error) {
	return time.ParseInLocation(time.DateOnly, value, Location)
}
