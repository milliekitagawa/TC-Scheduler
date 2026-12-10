# Development log

## Phase 1 · Data modeling and project setup

The repository began with only `.gitattributes`. The first problem was turning prose listings into information the browser can consistently read. The project uses one static HTML document, one stylesheet, one JavaScript module, and a separate JSON catalog. JavaScript fetches the catalog and iterates over the array with `map` to build one list item per section. Each section object supplies the values for its code, title, and summary. A conditional in `formatCredits` selects a single value or a range. The module starts when the document is parsed. Later phases will use input and click events to update the view.

### Course records

- `id` identifies a section. Use `term:crn` when the academic term is known. The five records use `sample:crn` because the source omits the term. Both section numbers and CRNs are strings.
- `credits` contains `min` and `max`. Equal bounds represent fixed credits.
- `meetings` is an array of meeting patterns. Each pattern has a `days` array and start and end times in 24-hour format. Separate patterns can represent different times on different days. An empty array represents a course with TBA meetings.
- `dates` holds the original label and nullable ISO start and end dates. `specialDates` records the source flag separately.
- `null` marks unspecified scalar data. Source labels such as “TBA” remain where explicitly provided. Descriptions are verbatim, and explicitly stated restrictions are also available in a separate array.

Study `loadCourseData`, `formatCredits`, and `renderCourseList` in `app.js`. Run the local server using the README. Check that all five listings appear, leading zeros remain visible, and MSTU 4901 shows a credit range. To exercise the error state without changing the project files, block the JSON request in browser developer tools and refresh.

### Proposed application state

Keep the loaded catalog separate from user state. Store stable section IDs in bookmarks and schedules, so multiple sections of the same course can coexist.

```js
{
  activePage: 'explore',
  exploreTab: 'all',
  selectedTerm: null,
  query: '',
  filters: { subject: '', instructor: '', credits: null, days: [], start: '', end: '', modality: '' },
  bookmarkIds: [],
  preferences: { interests: [], days: [], modality: '', start: '', end: '' },
  activeScheduleId: 'schedule-a',
  schedules: [{ id: 'schedule-a', name: 'Schedule A', courses: [], commitments: [] }]
}
```

A schedule course entry will store `courseId` and chosen `credits`. A commitment will store `id`, `title`, `day`, `start`, and `end`. Save bookmarks, preferences, schedules, and the active schedule in localStorage. Compute credit totals and conflicts from the active schedule whenever it changes.

### Reusable interface components

- Shared header with Explore and Plan navigation.
- Explore search, semester selector, tab row, and filter form. The same filter form can move into a drawer on small screens.
- Compact course card and shared course detail dialog, opened from Explore or from a calendar block.
- Schedule switcher, bookmark checklist, credit tally, and weekly grid with a single-day mode.
- Shared status messages and form patterns for schedule and commitment editing.

### Scheduling and conflict rules

Convert each meeting time to minutes after midnight. Render one block per applicable day. Compute its vertical offset from the start of the displayed day and its height from the meeting duration. Start with weekdays and an 8 AM–10 PM range, adding weekend columns when scheduled. Place TBA courses in Unscheduled Courses, include their chosen credits, and indicate that conflict checks are unavailable for them.

Compare event pairs on the same day. Their times overlap when the first start is earlier than the second end and the second start is earlier than the first end. This permits back-to-back events. If both date ranges are known and disjoint, suppress the conflict. When the dates are incomplete or special, flag overlapping meeting patterns as potential conflicts and surface the date uncertainty. This is how MSTU 4001 and MSTU 4700 should be handled.

### Implementation sequence

1. **Setup.** Load the five JSON records and verify the preview.
2. **Explore.** Add navigation, dynamic search, combined filters, course details, and bookmarks. Verify title, code, instructor, and description matches.
3. **Plan.** Connect bookmarks to one schedule and build the time grid and credit tally. Verify adding and removing courses.
4. **Scheduling logic.** Add schedule management, commitments, variable credits, TBA handling, and conflicts. Verify schedule independence, credit bounds, and potential practicum overlaps.
5. **Personalization and storage.** Rank by explicit preference matches, explain each match, and verify that user data survives refresh.
6. **Refinement.** Check desktop and narrow layouts, keyboard navigation, focus management, and empty and error states.

### Reflection questions

- Why is a section identifier different from a course code?
- What additional information would let the planner distinguish a confirmed conflict from a potential one?
- How does representing credits as a range change the planner interaction?

## Phase 2 · Course exploration

Explore narrows a list of section records in response to user input. The application reads the current search and filter values from the controls, then uses array predicates to decide which courses to show. Search splits the query into words and checks each word against the title, code, instructor, and description. Results must pass every active filter. A meeting needs to satisfy the day and time conditions together. The credit filter includes a variable-credit section when its range contains the selected number.

Study `matchesSearch`, `matchesFilters`, and `renderResults` to follow the flow from an input event to the results count and cards. Review `toggleBookmark` to see how adding an ID to an array updates app state and how JSON lets localStorage save that array. The detail dialog builds a definition list from label-value pairs and skips missing values. Its Open and Close controls use the browser's native dialog behavior.

The semester selector displays Sample listings because the source has no named term. The availability filter requires capacity data. Plan previews the shared bookmarks array, while For You indicates that recommendations are forthcoming.

### Manual checks

- Search for `Technology and school change`, `mstu4016`, `Fleurimond`, and `media archaeology` individually.
- Combine Thursday, 3 credits, and Online to isolate MSTU 4001. Clear Filters to reset the form. Search remains independent of those filters.
- Open MSTU 4700 and check that it shows zero enrollment, a $45 fee, a restriction, required approval, and special dates. Close the dialog with Escape.
- Bookmark a course, find it under Bookmarked and Plan, then refresh to check persistence. Remove the bookmark and check both views again.

### Reflection questions

- What changes if a course must match any filter instead of every selected filter?
- Why is storing section IDs simpler than storing entire course records in a bookmark?

## Phase 3 · Plan and weekly calendar

Schedule A stores course section IDs in `state.schedule.courseIds`. A checkbox change or the Add to Schedule A button calls `updateSchedule`. The function uses a Set so that a section can only appear once. Removing a course from the schedule leaves its bookmark in place. The calendar and total are derived from the IDs each time they change.

Study `getCalendarEvents` and `createCalendarBlock`. The first function expands each meeting into one event per day. The second converts the time strings into minutes and divides the start offset and duration by the number of minutes in the grid to set block position and height. The day loop renders weekday columns plus any weekend with a meeting. Simultaneous blocks occupy separate lanes so each remains selectable. These lanes are a layout choice. Date-aware conflict warnings come in Phase 4.

Study `renderSchedule` for the credit total. It uses `reduce` to add each selected course's minimum credits. MSTU 4901 appears under Unscheduled Courses and contributes 1 credit for now. Credit selection and multiple schedules follow in Phase 4. Schedule persistence follows in Phase 5.

### Manual checks

- Add MSTU 4001 from Explore. Verify its bookmark, disabled add button, checked box in Plan, Thursday block at 5:10 PM, and 3-credit total.
- Check a second bookmarked course and verify the total. Open a calendar block and remove the course from the dialog. Verify its checkbox clears while its bookmark remains.
- Add both Thursday courses to check that their blocks remain independently selectable. Add MSTU 4901 and verify its placement under Unscheduled Courses and the minimum-credit note.

### Reflection questions

- Why does the planner store section IDs instead of calendar positions?
- What happens to the calculated top and height if the calendar starts two hours earlier?

## Phase 4 · Scheduling logic

Students can now compare alternatives without losing the selections and commitments in another schedule. Study `activeSchedule`, `switchSchedule`, and the schedule form handlers. The schedules array holds objects with a name, a stable ID, a course lookup keyed by section ID, and a commitments array. The course lookup stores the selected number of credits and provides a single entry per course. Duplicating uses `structuredClone` so edits to the copy stay independent.

Study `openAddCourse` and `updateSchedule`. The add form starts on the active schedule, disables adding a duplicate in the selected schedule, and generates credit choices from the course's inclusive bounds. The total sums those chosen values. MSTU 4901 remains in Unscheduled Courses and gets a text notice that its conflicts cannot be evaluated.

Calendar blocks share a day, start, and end regardless of whether they represent a course or a commitment. Study `detectScheduleConflicts` for the pairwise comparison. The two strict inequalities allow adjacent events, and known disjoint date bounds exclude an overlap. The sample catalog lacks exact dates, so overlaps involving its courses are potential conflicts. MSTU 4700 adds a special-dates note. Personal commitments recur each week on their chosen day, so two overlapping commitments receive a definite conflict warning. Conflicts stay visible and can remain in the schedule.

The commitment form handles add and edit events, validates that the end follows the start, and removes its selected commitment when requested. Time ranges stay within one day. Schedules and commitments use in-memory state in this phase.

### Checks

- Add MSTU 4001 and MSTU 4700 and look for the potential Thursday conflict and special-dates note.
- Add MSTU 4901 at 6 credits. It appears below the calendar and brings the total for all three courses to 12.
- Add overlapping Thursday commitments at 5:00–6:00 PM and 5:45–6:15 PM. Check both the commitment pair and the potential course overlap.
- Duplicate the schedule, rename it, and edit or delete a commitment in the copy. Switch back to see that the original is intact.
- Create an empty schedule. Add a course in Explore and check that the dialog starts with the active schedule and disables adding to a schedule that already contains the section.

### Reflection questions

- How does an inclusive date range differ from a time interval where neighboring classes can meet back to back?
- What would break if a duplicate schedule reused the original commitments array?
