const courseList = document.querySelector('#course-list');
const status = document.querySelector('#catalog-status');
const search = document.querySelector('#search');
const filters = document.querySelector('#filters');
const term = document.querySelector('#term');
const program = document.querySelector('#program');
const exampleRequirements = { 'S27:13422': 'core', 'S27:13342': 'elective' };
const requirementNames = { core: 'Core requirement', elective: 'Elective', unknown: 'Requirement unconfirmed' };
function requirementFor(course) { return exampleRequirements[course.id] || 'unknown'; }
const dialog = document.querySelector('#course-dialog');
const planBookmarks = document.querySelector('#plan-bookmarks');
const bookmarkStatus = document.querySelector('#bookmark-status');
const storageKey = 'coursecompass.bookmarks';
const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const state = {
  courses: [],
  loaded: false,
  activePage: 'explore',
  exploreView: 'all',
  bookmarkIds: readBookmarks(),
  activeScheduleId: 'schedule-a',
  schedules: [{ id: 'schedule-a', name: 'Schedule A', courses: {}, commitments: [] }],
};

function readBookmarks() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function isBookmarked(course) {
  return state.bookmarkIds.includes(course.id);
}

function toggleBookmark(course) {
  const wasBookmarked = isBookmarked(course);
  state.bookmarkIds = wasBookmarked
    ? state.bookmarkIds.filter(id => id !== course.id)
    : [...state.bookmarkIds, course.id];

  const message = wasBookmarked ? 'Bookmark removed.' : 'Course bookmarked.';
  try {
    localStorage.setItem(storageKey, JSON.stringify(state.bookmarkIds));
    bookmarkStatus.textContent = message;
  } catch {
    bookmarkStatus.textContent = `${message} Changes could not be saved for your next visit.`;
    bookmarkStatus.classList.remove('visually-hidden');
  }
}

async function loadCourseData() {
  const response = await fetch('./data/courses.json');
  if (!response.ok) {
    throw new Error(`Course data request failed (${response.status}).`);
  }

  const courses = await response.json();
  if (!Array.isArray(courses)) {
    throw new Error('Course data must be an array.');
  }
  return courses;
}

function formatCredits({ min, max }) {
  if (min !== max) return `${min}–${max} credits`;
  return min === 1 ? '1 credit' : `${min} credits`;
}

function formatTime(time) {
  const [hours, minutes] = time.split(':');
  const hour = Number(hours);
  const period = hour < 12 ? 'AM' : 'PM';
  return `${hour % 12 || 12}:${minutes} ${period}`;
}

const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dateLabel = date => shortDate.format(new Date(date));

// Expand only the listed weekdays. UTC keeps dates stable across time zones and DST.
function meetingDates(meeting, day) {
  if (!meeting.dateRanges?.length) return null;
  const dates = new Set();
  for (const range of meeting.dateRanges) {
    if (!range.start || !range.end) return null;
    const cursor = new Date(range.start);
    const offset = (daysOfWeek.indexOf(day) + 8 - cursor.getUTCDay()) % 7;
    cursor.setUTCDate(cursor.getUTCDate() + offset);
    while (cursor <= Date.parse(range.end)) {
      dates.add(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 7);
    }
  }
  return [...dates].sort();
}

function meetingCount(n) {
  return n === 1 ? '1 meeting only' : n + ' meetings only';
}

function specialSchedule(course) {
  const entries = [];
  for (const meeting of course.meetings) {
    const time = meeting.start && meeting.end
      ? formatTime(meeting.start) + '–' + formatTime(meeting.end) : 'Time TBA';
    for (const day of meeting.days) {
      for (const date of meetingDates(meeting, day) || []) {
        entries.push({ date, text: day + ', ' + dateLabel(date) + ' · ' + time });
      }
    }
  }
  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

function formatMeetings(course) {
  const { meetings } = course;
  if (course.scheduleType === 'asynchronous') return 'Asynchronous · No fixed meeting time';
  if (course.specialDates) {
    const count = specialSchedule(course).length;
    if (count) return meetingCount(count) + ' · Select dates';
  }
  const times = meetings
    .filter(({ days, start, end }) => days.length && start && end)
    .map(({ days, start, end }) => `${days.join(', ')} · ${formatTime(start)}–${formatTime(end)}`);
  return times.length ? times.join(' / ') : 'Meeting time TBA';
}

function addFilterOptions(name, values) {
  const select = filters.elements.namedItem(name);
  for (const value of new Set(values)) {
    select.add(new Option(value, value));
  }
}

function populateFilters(courses) {
  addFilterOptions('subject', courses.map(course => course.subject).sort());
  addFilterOptions('instructor', courses.map(course => course.instructor).sort());
  addFilterOptions('modality', courses.map(course => course.modality).filter(Boolean).sort());
  addFilterOptions('day', daysOfWeek);
  const credits = new Set();
  for (const course of courses) {
    for (let credit = course.credits.min; credit <= course.credits.max; credit += 1) {
      credits.add(credit);
    }
  }
  addFilterOptions('credits', [...credits].sort((a, b) => a - b));
  const terms = new Set(courses.map(course => course.term).filter(Boolean).sort());
  if (terms.size) {
    term.options[0].textContent = 'All semesters';
    for (const value of terms) term.add(new Option(value, value));
  }
}

function normalizeSearch(value) {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

function matchesSearch(course, query) {
  const fields = [course.title, course.code, course.code.replace(/\s/g, ''),
    course.instructor, course.description].map(normalizeSearch);
  return query.split(' ').every(word => fields.some(field => field.includes(word)));
}

function matchesFilters(course, selected) {
  if (selected.subject && course.subject !== selected.subject) return false;
  if (selected.instructor && course.instructor !== selected.instructor) return false;
  if (selected.modality && course.modality !== selected.modality) return false;
  if (selected.credits) {
    const credits = Number(selected.credits);
    if (credits < course.credits.min || credits > course.credits.max) return false;
  }

  if (!selected.day && !selected.start && !selected.end) return true;
  return course.meetings.some(({ days, start, end }) => {
    return (!selected.day || days.includes(selected.day))
      && (!selected.start || (start && start >= selected.start))
      && (!selected.end || (end && end <= selected.end));
  });
}

function showCourseDetails(course, fromSchedule = false) {
  document.querySelector('#course-title').textContent = course.title;
  document.querySelector('#course-description').textContent = course.description;
  const facts = [
    ['Course section', `${course.code} · Section ${course.section}`],
    ['CRN', course.crn],
    ['Instructor', course.instructor],
    ['Credits', formatCredits(course.credits)],
    ['Enrollment count', course.enrollmentCount],
    ['Course dates', course.dates.label],
    ['Meeting days and times', formatMeetings(course)],
    ['Location', course.location],
    ['Modality', course.modality],
    ['Additional fee', course.additionalFeeUSD == null ? null : `$${course.additionalFeeUSD}`],
    ['Restrictions', course.restrictions.join(' ')],
    ['Instructor approval', course.instructorApprovalRequired === true ? 'Required' : null],
    ['Meeting dates', course.specialDates
      ? specialSchedule(course).map(entry => entry.text).join('\n') || course.meetingText : null],
  ];

  if (fromSchedule && course.credits.min !== course.credits.max) {
    facts.splice(4, 0, ['Selected credits', activeSchedule().courses[course.id]]);
  }

  const factList = document.querySelector('#course-facts');
  factList.replaceChildren();
  for (const [label, value] of facts) {
    if (value == null || value === '') continue;
    const name = document.createElement('dt');
    const detail = document.createElement('dd');
    name.textContent = label;
    detail.textContent = value;
    factList.append(name, detail);
  }
  const removeButton = document.querySelector('#remove-course');
  removeButton.hidden = !fromSchedule;

  removeButton.onclick = () => {
    dialog.close();
    updateSchedule(course, false);
    document.querySelector('#schedule-title').focus();
  };
  dialog.showModal();
}

function setBookmarkButton(button, course) {
  const bookmarked = isBookmarked(course);
  button.textContent = bookmarked ? 'Bookmarked' : 'Bookmark';
  button.setAttribute('aria-pressed', String(bookmarked));
}

function renderCourseCard(course, fromSchedule = false) {
  const item = document.createElement('li');
  const content = document.createElement('div');
  const code = document.createElement('p');
  const heading = document.createElement('h2');
  const title = document.createElement('button');
  const details = document.createElement('p');
  const meetings = document.createElement('p');

  item.className = 'course-card';
  item.dataset.courseId = course.id;
  code.className = details.className = meetings.className = 'course-meta';
  code.textContent = `${course.code} · Section ${course.section}`;
  title.textContent = course.title;
  title.className = 'course-title-button';
  title.addEventListener('click', () => showCourseDetails(course, fromSchedule));
  item.addEventListener('click', event => {
    if (!event.target.closest('button')) title.click();
  });
  heading.append(title);
  details.textContent = [course.instructor, formatCredits(course.credits), course.modality]
    .filter(Boolean).join(' · ');
  meetings.textContent = formatMeetings(course);
  if (fromSchedule) {
    const credits = activeSchedule().courses[course.id];
    details.textContent = `Selected: ${formatCredits({ min: credits, max: credits })}`;
  }

  if (!fromSchedule && state.activePage === 'explore' && program.value === 'example') {
    const codeRow = document.createElement('div');
    codeRow.className = 'course-code-row';
    const badge = document.createElement('span');
    badge.className = 'requirement-badge';
    badge.textContent = requirementNames[requirementFor(course)];
    codeRow.append(code, badge);
    content.append(codeRow, heading, details, meetings);
    if (requirementFor(course) !== 'unknown') {
      const detailsButton = document.createElement('button');
      detailsButton.type = 'button';
      detailsButton.className = 'requirement-details';
      detailsButton.textContent = 'See requirement details';
      detailsButton.setAttribute('aria-label', `See requirement details for ${course.title}`);
      detailsButton.addEventListener('click', () => {
        showCourseDetails(course);
        const message = document.createElement('p');
        message.className = 'requirement-notice';
        message.textContent = `${requirementNames[requirementFor(course)]}. This is fictional preview data; verify requirements with your program.`;
        document.querySelector('#course-facts').before(message);
        dialog.addEventListener('close', () => message.remove(), { once: true });
      });
      content.append(detailsButton);
    }
  } else content.append(code, heading, details, meetings);
  item.append(content);
  if (!fromSchedule) {
    const button = document.createElement('button');
    button.className = 'bookmark-button';
    button.setAttribute('aria-label', `Bookmark ${course.title}, section ${course.section}`);
    setBookmarkButton(button, course);
    button.addEventListener('click', () => {
      toggleBookmark(course);
      if (state.exploreView === 'bookmarked') {
        renderResults();
        document.querySelector('[data-view="bookmarked"]').focus();
      } else {
        setBookmarkButton(button, course);
      }
    });
    const addButton = document.createElement('button');
    addButton.className = 'add-course-button';
    const schedule = activeSchedule();
    const alreadyAdded = Object.hasOwn(schedule.courses, course.id);
    const canChoose = state.schedules.length > 1;
    addButton.textContent = canChoose ? 'Add to schedule' : alreadyAdded ? 'Added' : 'Add to schedule';
    addButton.disabled = alreadyAdded && !canChoose;
    addButton.setAttribute('aria-label', `${addButton.textContent}: ${course.title}, section ${course.section}`);
    addButton.addEventListener('click', () => {
      if (canChoose || course.credits.min !== course.credits.max) {
        openAddCourse(course, canChoose);
      } else {
        addCourse(course, schedule, course.credits.min);
      }
    });
    const actions = document.createElement('div');
    actions.className = 'course-actions';
    actions.append(button, addButton);
    item.append(actions);
  }
  return item;
}

function renderResults() {
  if (!state.loaded) return;

  const selected = Object.fromEntries(new FormData(filters));
  const query = normalizeSearch(search.value);
  const courses = state.courses.filter(course => {
    return (state.exploreView !== 'bookmarked' || isBookmarked(course))
      && (!term.value || course.term === term.value)
      && (!selected.requirement || (program.value === 'example' && requirementFor(course) === selected.requirement))
      && matchesSearch(course, query)
      && matchesFilters(course, selected);
  });

  courseList.replaceChildren(...courses.map(course => renderCourseCard(course)));
  status.textContent = courses.length === 1 ? '1 course section' : `${courses.length} course sections`;
  if (!courses.length) {
    status.textContent = state.exploreView === 'bookmarked' && !state.bookmarkIds.length
      ? 'No bookmarks yet. Bookmark courses from All Courses.'
      : '0 course sections. Try adjusting your search or filters.';
  }
  if (selected.start && selected.end && selected.start > selected.end) {
    status.textContent = '0 course sections. Enter an end time after the start time.';
  }
}

function renderPlanBookmarks() {
  const courses = state.courses.filter(isBookmarked);
  planBookmarks.replaceChildren(...courses.map(createPlannerChecklistItem));
  document.querySelector('#plan-status').textContent = courses.length
    ? '' : 'Bookmark a course in Explore to see it here.';
  renderScheduleTabs();
  renderSchedule();
}

function createPlannerChecklistItem(course) {
  const item = document.createElement('li');
  const label = document.createElement('label');
  const checkbox = document.createElement('input');
  const summary = document.createElement('span');
  const title = document.createElement('strong');
  const details = document.createElement('small');

  checkbox.type = 'checkbox';
  checkbox.value = course.id;
  checkbox.checked = Object.hasOwn(activeSchedule().courses, course.id);
  checkbox.addEventListener('change', () => {
    if (!checkbox.checked) {
      updateSchedule(course, false);
    } else if (course.credits.min !== course.credits.max) {
      checkbox.checked = false;
      openAddCourse(course, false);
    } else {
      addCourse(course, activeSchedule(), course.credits.min);
    }
  });
  title.textContent = `${course.code} · ${course.title}`;
  details.textContent = `${formatCredits(course.credits)} · ${formatMeetings(course)}`;
  summary.append(title, details);
  label.append(checkbox, summary);
  item.append(label);
  return item;
}

function activeSchedule() {
  return state.schedules.find(schedule => schedule.id === state.activeScheduleId);
}

function updateSchedule(course, included, schedule = activeSchedule(), credits = course.credits.min) {
  if (included && !Object.hasOwn(schedule.courses, course.id)) {
    schedule.courses[course.id] = credits;
  } else if (!included) {
    delete schedule.courses[course.id];
  }

  if (schedule !== activeSchedule()) return;
  for (const checkbox of planBookmarks.querySelectorAll('input')) {
    if (checkbox.value === course.id) checkbox.checked = included;
  }
  renderSchedule();
}

function addCourse(course, schedule, credits) {
  if (!isBookmarked(course)) toggleBookmark(course);
  updateSchedule(course, true, schedule, credits);
  if (state.activePage === 'for-you') renderRecommendations();
  if (state.activePage === 'explore') {
    const card = [...courseList.children].find(item => item.dataset.courseId === course.id);
    const restoreFocus = card?.contains(document.activeElement);
    const feedback = document.querySelector('#add-course-status');
    feedback.textContent = `${course.title} added to ${schedule.name}.`;
    feedback.hidden = false;
    renderResults();
    if (restoreFocus) {
      [...courseList.children].find(item => item.dataset.courseId === course.id)
        ?.querySelector('.bookmark-button').focus();
    }
  }
}

function minutesAfterMidnight(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function getCalendarEvents(courses) {
  return courses.flatMap(course => {
    const slots = new Map();
    for (const meeting of course.meetings) {
      const { days, start, end } = meeting;
      if (!start || !end || start >= end) continue;
      for (const day of days) {
        const dates = meetingDates(meeting, day);
        if (dates?.length === 0) continue;
        const key = [day, start, end].join('/');
        const prior = slots.get(key);
        if (prior && dates && prior.dates) prior.dates = [...new Set([...prior.dates, ...dates])].sort();
        else slots.set(key, { course, day, start, end, dates, label: course.code });
      }
    }
    return [...slots.values()];
  });
}

function asyncRow(courses) {
  const row = document.createElement('div');
  row.className = 'async-row';
  const heading = document.createElement('strong');
  heading.textContent = 'Asynchronous';
  const hint = document.createElement('span');
  hint.textContent = 'No fixed meeting time';
  row.append(heading, hint);
  for (const course of courses) {
    const chip = document.createElement('button');
    chip.className = 'async-chip';
    chip.style.setProperty('--course-hue', Number(course.crn) * 47 % 360);
    chip.textContent = course.code + ' · ' + activeSchedule().courses[course.id] + ' cr';
    chip.title = course.title + ' · Section ' + course.section;
    chip.setAttribute('aria-label', chip.textContent + ', ' + chip.title + ', asynchronous');
    chip.onclick = () => showCourseDetails(course, true);
    row.append(chip);
  }
  return row;
}

function createCalendarBlock(event, startHour, hourCount, lane, laneCount) {
  const { course, commitment, day, start, end, label } = event;
  const button = document.createElement('button');
  const title = document.createElement('span');
  const time = document.createElement('small');
  const duration = minutesAfterMidnight(end) - minutesAfterMidnight(start);
  const offset = minutesAfterMidnight(start) - startHour * 60;

  button.className = 'calendar-block';
  button.style.top = `${offset / (hourCount * 60) * 100}%`;
  button.style.height = `${duration / (hourCount * 60) * 100}%`;
  button.style.left = `${lane / laneCount * 100}%`;
  button.style.width = `${100 / laneCount}%`;
  if (course) button.style.setProperty('--course-hue', Number(course.crn) * 47 % 360);
  else button.classList.add('commitment-block');
  button.textContent = label;
  title.textContent = course?.title ?? '';
  time.textContent = `${formatTime(start)}–${formatTime(end)}`;
  const conflictLabel = event.conflict ? ', scheduling overlap' : '';
  button.setAttribute('aria-label', `${label} ${title.textContent}, ${day}, ${time.textContent}${conflictLabel}`);
  if (course?.specialDates) {
    button.classList.add('special-block');
    const badge = document.createElement('small');
    badge.textContent = event.dates ? meetingCount(event.dates.length) : 'Select dates';
    const dates = event.dates?.map(dateLabel).join(', ') || '';
    button.title = button.getAttribute('aria-label') + ', ' + badge.textContent + ' · ' + dates;
    button.setAttribute('aria-label', button.title);
    button.append(badge);
  } else if (course) button.append(title);
  button.append(time);
  if (event.conflict) {
    button.classList.add('conflict-block');
    const marker = document.createElement('small');
    marker.textContent = '⚠ Overlap';
    button.append(marker);
  }
  button.addEventListener('click', () => {
    if (course) showCourseDetails(course, true);
    else openCommitment(commitment);
  });
  return button;
}

function renderWeeklyCalendar(events, asynchronous) {
  const calendar = document.querySelector('#weekly-calendar');
  const days = daysOfWeek.filter((day, index) => index < 5 || events.some(event => event.day === day));
  const startHour = Math.floor(Math.min(480, ...events.map(event => minutesAfterMidnight(event.start))) / 60);
  const endHour = Math.ceil(Math.max(1320, ...events.map(event => minutesAfterMidnight(event.end))) / 60);
  const hourCount = endHour - startHour;
  const headings = document.createElement('div');
  const grid = document.createElement('div');
  const times = document.createElement('div');

  calendar.style.setProperty('--day-count', days.length);
  calendar.style.setProperty('--hour-count', hourCount);
  headings.className = 'calendar-row calendar-headings';
  headings.append(document.createElement('span'));
  grid.className = 'calendar-row calendar-grid';
  times.className = 'calendar-times';
  for (let hour = startHour; hour < endHour; hour += 1) {
    const label = document.createElement('span');
    label.textContent = formatTime(`${hour}:00`).replace(':00', '');
    times.append(label);
  }
  grid.append(times);

  for (const day of days) {
    const label = document.createElement('span');
    label.textContent = day;
    headings.append(label);
    const column = document.createElement('div');
    column.className = 'calendar-day';

    // Put overlapping blocks in separate lanes so both stay clickable.
    const dayEvents = events.filter(event => event.day === day)
      .sort((first, second) => first.start.localeCompare(second.start));
    const laneEnds = [];
    const lanes = dayEvents.map(event => {
      const available = laneEnds.findIndex(end => end <= event.start);
      const lane = available === -1 ? laneEnds.length : available;
      laneEnds[lane] = event.end;
      return lane;
    });
    dayEvents.forEach((event, index) => {
      column.append(createCalendarBlock(event, startHour, hourCount, lanes[index], laneEnds.length));
    });
    grid.append(column);
  }
  calendar.replaceChildren(headings, grid);
  if (asynchronous.length) calendar.prepend(asyncRow(asynchronous));
}

function renderSchedule() {
  const schedule = activeSchedule();
  const courses = state.courses.filter(course => Object.hasOwn(schedule.courses, course.id));
  const credits = courses.reduce((total, course) => total + schedule.courses[course.id], 0);
  const events = getCalendarEvents(courses);
  const scheduledIds = new Set(events.map(event => event.course.id));
  const asynchronous = courses.filter(course => course.scheduleType === 'asynchronous');
  const unscheduled = courses.filter(course => course.scheduleType !== 'asynchronous' && !scheduledIds.has(course.id));
  for (const commitment of schedule.commitments) {
    events.push({ ...commitment, commitment, label: commitment.title });
  }

  document.querySelector('#schedule-title').textContent = schedule.name;
  document.querySelector('#schedule-credits').textContent = formatCredits({ min: credits, max: credits });
  document.querySelector('#schedule-status').textContent = events.length || courses.length
    ? '' : 'Select bookmarked courses or add a personal commitment.';
  document.querySelector('#unscheduled').hidden = unscheduled.length === 0;
  document.querySelector('#unscheduled-list').replaceChildren(...unscheduled.map(course => renderCourseCard(course, true)));
  renderConflicts(events, unscheduled);
  renderWeeklyCalendar(events, asynchronous);
}

function setActiveButton(selector, active) {
  for (const button of document.querySelectorAll(selector)) {
    button.setAttribute('aria-pressed', String(button === active));
  }
}

for (const button of document.querySelectorAll('[data-page]')) {
  button.addEventListener('click', () => {
    state.activePage = button.dataset.page;
    setActiveButton('[data-page]', button);
    document.querySelector('#explore').hidden = state.activePage !== 'explore';
    document.querySelector('#plan').hidden = state.activePage !== 'plan';
    document.querySelector('#for-you').hidden = state.activePage !== 'for-you';
    if (state.activePage === 'plan') renderPlanBookmarks();
    else renderResults();
  });
}

for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => {
    state.exploreView = button.dataset.view;
    setActiveButton('[data-view]', button);
    renderResults();
  });
}


const interestForm = document.querySelector('#interest-form');
const interestInput = document.querySelector('#interests');
const recommendationList = document.querySelector('#recommendation-list');
const recommendationStatus = document.querySelector('#recommendation-status');
let submittedPreferences = null;
let aiRecommendations = [];
let keywordMode = false;
function renderRecommendations() {
  if (!submittedPreferences || !state.loaded) return;
  const { day, format } = submittedPreferences;
  const matches = aiRecommendations.map(result => {
    const course = state.courses.find(item => item.id === result.id);
    if (!course) return null;
    const hasDay = day && course.meetings.some(meeting => meeting.days.includes(day));
    const hasFormat = format && (course.modality || '').toLowerCase() === format.toLowerCase();
    return { course, reason: result.reason, relevance: result.relevance, hasDay, hasFormat,
      score: result.relevance * 2 + (hasDay ? 1 : 0) + (hasFormat ? 1 : 0) };
  }).filter(Boolean).sort((a, b) => b.score - a.score || b.relevance - a.relevance);
  recommendationList.replaceChildren(...matches.map(({ course, reason, hasDay, hasFormat }) => {
    const card = renderCourseCard(course);
    const explanation = document.createElement('p');
    explanation.className = 'match-reason';
    const reasons = [`${keywordMode ? 'Keyword match' : 'AI suggestion'}: ${reason}`];
    if (day) reasons.push(hasDay ? `Meets your ${day} preference.` : (course.meetings.some(meeting => meeting.days.length) ? `Not listed on ${day}.` : course.scheduleType === 'asynchronous' ? 'Asynchronous with no fixed day.' : 'Meeting day is unavailable.'));
    if (format) reasons.push(hasFormat ? `Matches your ${format.toLowerCase()} preference.` : (course.modality ? `Listed format: ${course.modality}.` : 'Format is not specified.'));
    if (course.restrictions.length || course.instructorApprovalRequired) reasons.push('Restrictions or instructor approval may apply; open the course details.');
    explanation.textContent = reasons.join(' ');
    card.firstElementChild.append(explanation);
    return card;
  }));
  recommendationStatus.textContent = matches.length ? `${matches.length} suggested course ${matches.length === 1 ? 'section' : 'sections'}. ${keywordMode ? 'Local AI unavailable. Showing keyword matches.' : 'Ranked with local AI and your preferences.'}`
    : 'No matches found. Try different keywords from the Spring 2027 catalog.';
}
interestForm.addEventListener('submit', async event => {
  event.preventDefault();
  const interests = interestInput.value.trim();
  if (!interests || !state.loaded) return;
  const button = interestForm.querySelector('[type="submit"]');
  button.disabled = true;
  recommendationList.replaceChildren();
  recommendationStatus.textContent = 'Searching the Spring 2027 catalog. This may take a moment…';
  try {
    const response = await fetch('/api/recommend', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ interests }) });
    const data = await response.json();
    if (!response.ok || !Array.isArray(data.recommendations)) throw new Error(data.error || 'Unable to get recommendations.');
    keywordMode = data.mode === "keyword";
    const seen = new Set();
    aiRecommendations = data.recommendations.filter(item => {
      if (!item || typeof item.id !== 'string' || typeof item.reason !== 'string' || !Number.isFinite(item.relevance) || item.relevance < 3 || item.relevance > 5 || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
    submittedPreferences = { day: document.querySelector('#preferred-day').value, format: document.querySelector('#preferred-format').value };
    renderRecommendations();
  } catch (error) {
    recommendationStatus.textContent = error.message || 'The local AI is unavailable. Please try again.';
  } finally {
    button.disabled = false;
  }
});

search.addEventListener('input', renderResults);
term.addEventListener('change', renderResults);
program.addEventListener('change', () => {
  const requirementFilter = document.querySelector('#requirement-filter');
  requirementFilter.disabled = !program.value;
  if (!program.value) requirementFilter.value = '';
  renderResults();
});
filters.addEventListener('input', renderResults);
filters.addEventListener('submit', event => event.preventDefault());
document.querySelector('#clear-filters').addEventListener('click', () => {
  filters.reset();
  renderResults();
});

async function initialize() {
  try {
    state.courses = await loadCourseData();
    populateFilters(state.courses);
    state.loaded = true;
    renderResults();
    if (state.activePage === 'plan') renderPlanBookmarks();
  } catch (error) {
    console.error(error);
    status.textContent = 'The course listings could not load. Open this page through a local web server and try again.';
  }
}

function detectScheduleConflicts(events) {
  const conflicts = [];
  for (const [index, first] of events.entries()) {
    for (const second of events.slice(index + 1)) {
      if (first.day !== second.day || first.start >= second.end || second.start >= first.end) continue;
      if (first.course && first.course.id === second.course?.id) continue;

      // Personal commitments recur every week. Unknown course dates remain tentative.
      const potential = [first, second].some(event => event.course && !event.dates);
      const shared = first.dates && second.dates
        ? first.dates.filter(date => second.dates.includes(date)) : first.dates || second.dates;
      if (shared?.length === 0) continue;
      const selected = first.course?.specialDates || second.course?.specialDates;
      conflicts.push({ first, second, potential, dates: selected && !potential ? shared : null });
    }
  }
  return conflicts;
}

function renderConflicts(events, unscheduled) {
  const panel = document.querySelector('#schedule-conflicts');
  const list = document.createElement('ul');
  for (const { first, second, potential, dates } of detectScheduleConflicts(events)) {
    first.conflict = second.conflict = true;
    const message = document.createElement('li');
    const label = potential ? 'Potential conflict' : 'Conflict';
    const when = dates ? dates.map(dateLabel).join(', ') : first.day;
    const note = potential ? ' Exact course dates are unavailable.' : '';
    message.textContent = `${label}: ${first.label} and ${second.label} overlap on ${when}.${note}`;
    list.append(message);
  }
  for (const course of unscheduled) {
    const message = document.createElement('li');
    message.textContent = `${course.code}: Conflicts cannot be evaluated because the meeting time is TBA.`;
    list.append(message);
  }
  panel.hidden = list.childElementCount === 0;
  panel.replaceChildren(list);
}

const scheduleDialog = document.querySelector('#schedule-dialog');
const scheduleForm = document.querySelector('#schedule-form');
const scheduleNameInput = scheduleForm.elements.namedItem('scheduleName');
const addCourseDialog = document.querySelector('#add-course-dialog');
const addCourseForm = document.querySelector('#add-course-form');
const destination = addCourseForm.elements.namedItem('scheduleId');
const creditInput = addCourseForm.elements.namedItem('credits');
const commitmentDialog = document.querySelector('#commitment-dialog');
const commitmentForm = document.querySelector('#commitment-form');
const commitmentTitle = commitmentForm.elements.namedItem('commitmentTitle');
const commitmentDay = commitmentForm.elements.namedItem('day');
const commitmentStart = commitmentForm.elements.namedItem('start');
const commitmentEnd = commitmentForm.elements.namedItem('end');
const deleteCommitment = document.querySelector('#delete-commitment');

let pendingCourse = null;
let editingCommitment = null;
let scheduleMode = 'create';

function renderScheduleTabs() {
  const tabs = document.querySelector('#schedule-tabs');
  tabs.replaceChildren();
  for (const schedule of state.schedules) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = schedule.name;
    button.dataset.scheduleId = schedule.id;
    button.setAttribute('aria-pressed', String(schedule === activeSchedule()));
    button.addEventListener('click', () => switchSchedule(schedule.id));
    tabs.append(button);
  }
  const add = document.createElement('button');
  add.type = 'button';
  add.textContent = 'New schedule';
  add.addEventListener('click', () => openScheduleEditor('create'));
  tabs.append(add);
  document.querySelector('#delete-schedule').disabled = state.schedules.length === 1;
}

function switchSchedule(id) {
  state.activeScheduleId = id;
  renderPlanBookmarks();
  document.querySelector('#schedule-tabs [aria-pressed="true"]').focus();
}

function openScheduleEditor(mode) {
  scheduleMode = mode;
  const headings = { create: 'New schedule', rename: 'Rename schedule', duplicate: 'Duplicate schedule' };
  document.querySelector('#schedule-dialog-title').textContent = headings[mode];
  const name = activeSchedule().name;
  const nextLetter = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find(letter =>
    !state.schedules.some(schedule => schedule.name.toLowerCase() === `schedule ${letter.toLowerCase()}`));
  const defaultName = nextLetter ? `Schedule ${nextLetter}` : '';
  scheduleNameInput.value = mode === 'create' ? defaultName
    : mode === 'duplicate' ? `${name.slice(0, 45)} copy` : name;
  scheduleNameInput.setCustomValidity('');
  scheduleDialog.showModal();
  scheduleNameInput.select();
}

scheduleNameInput.addEventListener('input', () => scheduleNameInput.setCustomValidity(''));
scheduleForm.addEventListener('submit', event => {
  event.preventDefault();
  const schedule = activeSchedule();
  const name = scheduleNameInput.value.trim();
  const nameTaken = state.schedules.some(candidate =>
    (scheduleMode !== 'rename' || candidate !== schedule) && candidate.name.toLowerCase() === name.toLowerCase());
  if (!name || nameTaken) {
    scheduleNameInput.setCustomValidity(nameTaken ? 'Use a different schedule name.' : 'Enter a schedule name.');
    scheduleNameInput.reportValidity();
    return;
  }

  if (scheduleMode === 'rename') {
    schedule.name = name;
    scheduleDialog.close();
    switchSchedule(schedule.id);
    return;
  }
  const draft = scheduleMode === 'duplicate'
    ? structuredClone(schedule)
    : { courses: {}, commitments: [] };
  draft.id = crypto.randomUUID();
  draft.name = name;
  state.schedules.push(draft);
  scheduleDialog.close();
  switchSchedule(draft.id);
});

document.querySelector('#rename-schedule').addEventListener('click', () => openScheduleEditor('rename'));
document.querySelector('#duplicate-schedule').addEventListener('click', () => openScheduleEditor('duplicate'));
const deleteScheduleDialog = document.querySelector('#delete-schedule-dialog');
document.querySelector('#delete-schedule').addEventListener('click', () => {
  deleteScheduleDialog.returnValue = '';
  document.querySelector('#delete-schedule-message').textContent =
    `Delete ${activeSchedule().name} and its course selections and commitments?`;
  deleteScheduleDialog.showModal();
});
deleteScheduleDialog.addEventListener('close', () => {
  if (deleteScheduleDialog.returnValue !== 'delete' || state.schedules.length === 1) return;
  state.schedules = state.schedules.filter(schedule => schedule !== activeSchedule());
  switchSchedule(state.schedules[0].id);
});

function updateAddCourseAvailability() {
  const schedule = state.schedules.find(item => item.id === destination.value);
  const alreadyAdded = Object.hasOwn(schedule.courses, pendingCourse.id);
  const feedback = document.querySelector('#add-course-error');
  feedback.hidden = !alreadyAdded;
  feedback.textContent = alreadyAdded ? `This course is already in ${schedule.name}.` : '';
  addCourseForm.querySelector('[type="submit"]').disabled = alreadyAdded;
}

function openAddCourse(course, allowScheduleChoice) {
  pendingCourse = course;
  document.querySelector('#add-course-name').textContent = `${course.code} · ${course.title}`;
  const schedules = allowScheduleChoice ? state.schedules : [activeSchedule()];
  destination.replaceChildren(...schedules.map(schedule => new Option(schedule.name, schedule.id)));
  destination.value = state.activeScheduleId;
  destination.disabled = !allowScheduleChoice;
  creditInput.replaceChildren();
  for (let value = course.credits.min; value <= course.credits.max; value += 1) {
    creditInput.add(new Option(value, value));
  }
  document.querySelector('#choose-credits').hidden = course.credits.min === course.credits.max;
  updateAddCourseAvailability();
  addCourseDialog.showModal();
}

destination.addEventListener('change', updateAddCourseAvailability);
addCourseForm.addEventListener('submit', event => {
  event.preventDefault();
  const schedule = state.schedules.find(item => item.id === destination.value);
  const credits = Number(creditInput.value);
  if (Object.hasOwn(schedule.courses, pendingCourse.id)) return;
  if (!Number.isInteger(credits) || credits < pendingCourse.credits.min || credits > pendingCourse.credits.max) return;
  addCourseDialog.close();
  addCourse(pendingCourse, schedule, credits);
});

function openCommitment(commitment) {
  editingCommitment = commitment ?? null;
  document.querySelector('#commitment-title').textContent = commitment ? 'Edit commitment' : 'Add commitment';
  commitmentTitle.value = commitment?.title ?? '';
  commitmentDay.value = commitment?.day ?? daysOfWeek[0];
  commitmentStart.value = commitment?.start ?? '';
  commitmentEnd.value = commitment?.end ?? '';
  commitmentTitle.setCustomValidity('');
  commitmentEnd.setCustomValidity('');
  deleteCommitment.hidden = !commitment;
  commitmentDialog.showModal();
}

commitmentDay.replaceChildren(...daysOfWeek.map(day => new Option(day, day)));
document.querySelector('#add-commitment').addEventListener('click', () => openCommitment());
commitmentTitle.addEventListener('input', () => commitmentTitle.setCustomValidity(''));
for (const field of [commitmentStart, commitmentEnd]) {
  field.addEventListener('input', () => commitmentEnd.setCustomValidity(''));
}
commitmentForm.addEventListener('submit', event => {
  event.preventDefault();
  const title = commitmentTitle.value.trim();
  if (!title) {
    commitmentTitle.setCustomValidity('Enter a commitment title.');
    commitmentTitle.reportValidity();
    return;
  }
  if (commitmentEnd.value <= commitmentStart.value) {
    commitmentEnd.setCustomValidity('Enter an end time after the start time.');
    commitmentEnd.reportValidity();
    return;
  }

  const details = { title, day: commitmentDay.value, start: commitmentStart.value, end: commitmentEnd.value };
  if (editingCommitment) Object.assign(editingCommitment, details);
  else activeSchedule().commitments.push({ id: crypto.randomUUID(), ...details });
  commitmentDialog.close();
  renderSchedule();
  document.querySelector('#add-commitment').focus();
});

deleteCommitment.addEventListener('click', () => {
  const schedule = activeSchedule();
  schedule.commitments = schedule.commitments.filter(item => item !== editingCommitment);
  commitmentDialog.close();
  renderSchedule();
  document.querySelector('#add-commitment').focus();
});

for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => document.getElementById(button.dataset.close).close());
}

initialize();
