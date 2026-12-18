const courseList = document.querySelector('#course-list');
const resultsScroll = document.querySelector('#course-results-scroll');
const catalogPagination = document.querySelector('#catalog-pagination');
const catalogPageCount = document.querySelector('#catalog-page-count');
const previousCourses = document.querySelector('#previous-courses');
const nextCourses = document.querySelector('#next-courses');
const coursesPerPage = 25;
const status = document.querySelector('#catalog-status');
const search = document.querySelector('#search');
const filters = document.querySelector('#filters');
const term = document.querySelector('#term');
const program = document.querySelector('#program');
const requirementSource = 'https://www.tc.columbia.edu/mathematics-science-and-technology/technology-media-and-learning/degrees--requirements/technology-media-and-learning-ma/';
const foundationalAreas = {
  'MSTU 4133': 'Cognitive issues and technology', 'MSTU 4088': 'Cognitive issues and technology',
  'MSTU 4005': 'Social issues and technology', 'MSTU 4020': 'Social issues and technology',
  'MSTU 4504': 'Social issues and technology', 'MSTU 5512': 'Social issues and technology',
  'MSTU 4028': 'Cultural issues and technology', 'MSTU 5002': 'Cultural issues and technology',
  'MSTU 4001': 'Educational practice and design', 'MSTU 4050': 'Educational practice and design',
  'MSTU 4083': 'Educational practice and design',
};
const programmingExamples = ['MSTU 5003', 'MSTU 5013', 'MSTU 5007'];
const gameOptions = ['MSTU 4039', 'MSTU 4040', 'MSTU 5000', 'MSTU 5015', 'MSTU 6000'];
const concentrationSummaries = {
  media: '<li>MSTU 4016 is required; 13 additional points of MSTU courses are listed.</li>',
  learning: '<li>MSTU 4083 is required and also counts toward foundational knowledge.</li><li>Two programming courses (for example, MSTU 5003 and 5013), plus 10 additional points of MSTU courses.</li>',
  games: '<li>Six points selected from three programming courses; examples include MSTU 5003, 5013 and 5007, or advisor-approved alternatives. Confirm the selection rule with an advisor.</li><li>Nine points in game design and development, plus 1–3 additional points of MSTU courses.</li>',
};
function requirementFor(course) {
  if (!program.value) return [];
  const code = course.code.toUpperCase().replace(/\s+/g, ' ').trim();
  const results = [];
  if (code === 'MSTU 4000') results.push({type:'required', label:'Required · Core Seminar', detail:'MSTU 4000 Core Seminar is required for 1 point.'});
  if (code === 'MSTU 4900') results.push({type:'required', label:'Required · Integrative seminar', detail:'MSTU 4900 Integrative Project Seminar is required in the final semester (0 or 1 point).'});
  if (program.value === 'media' && code === 'MSTU 4016') results.push({type:'required', label:'Required · Concentration', detail:'MSTU 4016 is required for Media, Culture & Society.'});
  if (program.value === 'learning' && code === 'MSTU 4083') results.push({type:'required', label:'Required · Concentration', detail:'MSTU 4083 is required for Design of Learning Technologies and also counts toward foundational knowledge.'});
  if (foundationalAreas[code]) results.push({type:'foundational', label:'Foundational knowledge', detail:`Listed under ${foundationalAreas[code]}. Students need at least 9 points across at least three foundational areas; not every listed course is individually required.`});
  if (program.value === 'learning' && ['MSTU 5003','MSTU 5013'].includes(code)) results.push({type:'programming', label:'Programming · example', detail:'Listed as an example toward the two-course programming requirement; consult an advisor about eligible courses.'});
  if (program.value === 'games' && programmingExamples.includes(code)) results.push({type:'programming', label:'Programming · example', detail:'Listed as an example within the programming requirement; advisor-approved alternatives may be available.'});
  if (program.value === 'games' && gameOptions.includes(code)) results.push({type:'games', label:'Game design & development', detail:'Listed as an option in the 9-point game design and development requirement.'});
  if (course.subject === 'MSTU') results.push({type:'additional', label:'Additional MSTU · may count', detail:'This MSTU course may count toward the additional MSTU points for this concentration. Eligibility and how points are applied should be confirmed with your advisor.'});
  else if (course.subject) results.push({type:'breadth', label:'Outside-program breadth · may count', detail:'This course is outside the MSTU subject area and may count toward the breadth requirement. Confirm its eligibility and your individual plan with your advisor.'});
  return results;
}
const requirementFilterOptions = {
  required: 'Required course', foundational: 'Foundational knowledge', programming: 'Programming',
  games: 'Game design & development', additional: 'Additional MSTU courses',
  breadth: 'Outside-program breadth', unknown: 'No specific requirement identified',
};
function updateRequirementOptions() {
  const select = document.querySelector('#requirement-filter');
  const choices = ['required', 'foundational'];
  if (program.value === 'learning' || program.value === 'games') choices.push('programming');
  if (program.value === 'games') choices.push('games');
  choices.push('additional', 'breadth', 'unknown');
  select.replaceChildren(new Option('Any requirement', ''), ...choices.map(key => new Option(requirementFilterOptions[key], key)));
  select.disabled = !program.value;
}
function renderRequirementSummary() {}
const dialog = document.querySelector('#course-dialog');
const planBookmarks = document.querySelector('#plan-bookmarks');
const bookmarkStatus = document.querySelector('#bookmark-status');
const storageKey = 'coursecompass.bookmarks';
const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const sampleInterestsAndGoals = "I'm interested in educational technology and hope to become an instructional designer.";
const initialSampleSummary = 'You’re interested in educational technology, and your career goal is to work as an instructional designer.';
const state = {
  courses: [],
  loaded: false,
  catalogPage: 1,
  activePage: 'explore',
  recommendations: null,
  preferences: {
    interestsAndGoals: sampleInterestsAndGoals,
    summary: initialSampleSummary,
    requirements: '',
    progress: '',
    filenames: {},
  },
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

  const requirements = !fromSchedule && state.activePage === 'explore' && program.value
    ? requirementFor(course)
    : [];
  const requirementNotice = document.querySelector('#course-requirement-notice');
  requirementNotice.hidden = requirements.length === 0;
  requirementNotice.querySelector('a').href = requirementSource;
  requirementNotice.querySelector('div').replaceChildren(...requirements.map(requirement => {
    const line = document.createElement('p');
    line.textContent = requirement.detail;
    return line;
  }));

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
  button.setAttribute('aria-pressed', String(bookmarked));
}

function createBookmarkButton(course, label = 'Bookmark') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'bookmark-button';
  button.setAttribute('aria-label', `${label} ${course.title}, section ${course.section}`);
  button.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path d="M6 4h12v16l-6-4-6 4z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  setBookmarkButton(button, course);
  return button;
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

  content.append(code, heading, details, meetings);
  item.append(content);
  if (!fromSchedule) {
    const button = createBookmarkButton(course);
    button.addEventListener('click', () => {
      toggleBookmark(course);
      setBookmarkButton(button, course);
    });
    item.append(button);
  }
  return item;
}

function renderResults() {
  if (!state.loaded) return;

  resultsScroll.scrollTop = 0;
  const selected = Object.fromEntries(new FormData(filters));
  const query = normalizeSearch(search.value);
  const courses = state.courses.filter(course => {
    return (!term.value || course.term === term.value)
      && (!selected.requirement || (program.value && (selected.requirement === 'unknown' ? !requirementFor(course).some(item => !['additional', 'breadth'].includes(item.type)) : requirementFor(course).some(item => item.type === selected.requirement))))
      && matchesSearch(course, query)
      && matchesFilters(course, selected);
  });

  const recommendations = state.recommendations ?? new Map();
  if (recommendations.size) {
    courses.sort((first, second) =>
      (recommendations.get(second.id)?.rank ?? 0) - (recommendations.get(first.id)?.rank ?? 0));
  }
  const pageCount = Math.max(1, Math.ceil(courses.length / coursesPerPage));
  state.catalogPage = Math.min(state.catalogPage, pageCount);
  const start = (state.catalogPage - 1) * coursesPerPage;
  const page = courses.slice(start, start + coursesPerPage);

  catalogPagination.hidden = pageCount === 1;
  catalogPageCount.textContent = `Page ${state.catalogPage} of ${pageCount}`;
  previousCourses.disabled = state.catalogPage === 1;
  nextCourses.disabled = state.catalogPage === pageCount;

  courseList.replaceChildren(...page.map(course => {
    const card = renderCourseCard(course);
    const match = recommendations.get(course.id);
    if (match) card.append(renderSuggestion(match));
    return card;
  }));
  const shown = courses.some(course => recommendations.has(course.id));
  const label = document.querySelector('#personalized-status');
  label.hidden = state.recommendations === null || courses.length === 0 || shown;
  status.textContent = courses.length === 1 ? '1 course section' : `${courses.length} course sections`;
  if (pageCount > 1) {
    status.textContent = `Showing ${start + 1}–${start + page.length} of ${courses.length} course sections`;
  }
  if (!courses.length) status.textContent = '0 course sections. Try adjusting your search or filters.';
  if (selected.start && selected.end && selected.start > selected.end) {
    status.textContent = '0 course sections. Enter an end time after the start time.';
  }
}

function resetCatalogPage() {
  state.catalogPage = 1;
  renderResults();
}

for (const [button, offset] of [[previousCourses, -1], [nextCourses, 1]]) {
  button.addEventListener('click', () => {
    state.catalogPage += offset;
    renderResults();
    status.focus({ preventScroll: true });
  });
}

function renderPlanBookmarks() {
  const courses = state.courses.filter(isBookmarked);
  planBookmarks.replaceChildren(...courses.map(createPlannerChecklistItem));
  updatePlanBookmarkStatus();
  renderScheduleTabs();
  renderSchedule();
}

function updatePlanBookmarkStatus() {
  document.querySelector('#plan-status').textContent = planBookmarks.childElementCount
    ? '' : 'Bookmark a course in Explore to see it here.';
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
      openAddCourse(course);
    } else {
      addCourse(course, activeSchedule(), course.credits.min);
    }
  });
  title.textContent = `${course.code} · ${course.title}`;
  details.textContent = `${formatCredits(course.credits)} · ${formatMeetings(course)}`;
  summary.append(title, details);
  label.append(checkbox, summary);
  const unbookmark = createBookmarkButton(course, 'Unbookmark');
  unbookmark.removeAttribute('aria-pressed');
  unbookmark.classList.add('remove-bookmark');
  unbookmark.addEventListener('click', () => {
    const focusRow = item.nextElementSibling ?? item.previousElementSibling;
    toggleBookmark(course);
    item.remove();
    updatePlanBookmarkStatus();
    const focusTarget = focusRow?.querySelector('.remove-bookmark')
      ?? document.querySelector('#plan-bookmark-title');
    focusTarget.focus();
  });
  item.append(label, unbookmark);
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
  const otherCourses = state.courses.filter(item => Object.hasOwn(schedule.courses, item.id));
  const events = getCalendarEvents([...otherCourses, course]);
  for (const commitment of schedule.commitments) events.push({ ...commitment, commitment, label: commitment.title });
  const conflicts = detectScheduleConflicts(events).filter(({first, second}) => first.course?.id === course.id || second.course?.id === course.id);
  if (conflicts.length && !window.confirm(`This course has a possible schedule conflict in ${schedule.name}. Add it anyway?`)) return;
  if (!isBookmarked(course)) toggleBookmark(course);
  updateSchedule(course, true, schedule, credits);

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

function renderWeeklyCalendar(events, asynchronous, calendar = document.querySelector('#weekly-calendar')) {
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
  document.querySelector('#unscheduled').hidden = unscheduled.length === 0;
  document.querySelector('#unscheduled-list').replaceChildren(...unscheduled.map(course => renderCourseCard(course, true)));
  renderConflicts(events, unscheduled);
  renderWeeklyCalendar(events, asynchronous);
  renderDashboard();
}

function setActiveButton(selector, active) {
  for (const button of document.querySelectorAll(selector)) {
    button.setAttribute('aria-pressed', String(button === active));
  }
}

const pageSwitcher = document.querySelector('.switcher');
function updatePageIndicator() {
  const active = pageSwitcher.querySelector('[data-page][aria-pressed="true"]');
  if (!active) return;
  pageSwitcher.style.setProperty('--indicator-left', `${active.offsetLeft}px`);
  pageSwitcher.style.setProperty('--indicator-width', `${active.offsetWidth}px`);
  pageSwitcher.style.setProperty('--indicator-top', `${active.offsetTop}px`);
  pageSwitcher.style.setProperty('--indicator-height', `${active.offsetHeight}px`);
  pageSwitcher.classList.add('has-indicator');
}
updatePageIndicator();
window.addEventListener('resize', updatePageIndicator);

for (const button of document.querySelectorAll('[data-page]')) {
  button.addEventListener('click', () => {
    state.activePage = button.dataset.page;
    setActiveButton('[data-page]', button);
    updatePageIndicator();
    document.querySelector('#explore').hidden = state.activePage !== 'explore';
    document.querySelector('#plan').hidden = state.activePage !== 'plan';
    document.querySelector('#my-degree').hidden = state.activePage !== 'my-degree';
    if (state.activePage === 'plan') renderPlanBookmarks();
    else { renderResults(); if (state.activePage === 'my-degree') renderDashboard(); }
  });
}

term.addEventListener('change', resetCatalogPage);
program.addEventListener('change', () => {
  updateRequirementOptions();
  renderRequirementSummary();
  resetCatalogPage();
  document.querySelector('#personal-program').value = program.value;
  renderDashboard();
});
filters.addEventListener('input', resetCatalogPage);
filters.addEventListener('submit', event => event.preventDefault());
document.querySelector('#clear-filters').addEventListener('click', () => {
  for (const field of filters.querySelectorAll('select, input[type=time], input[type=search]')) field.value = '';
  resetCatalogPage();
});

const personalizationToggle = document.querySelector('#personalization-toggle');
const personalizationMode = document.querySelector('#personalization-mode');
const editPreferencesButton = document.querySelector('#edit-preferences');

function setPersonalization(active) {
  state.recommendations = active ? mockRecommendations(state.preferences) : null;
  personalizationToggle.checked = active;
  personalizationMode.textContent = active ? 'Active' : 'Inactive';
  personalizationMode.classList.toggle('is-active', active);
  resetCatalogPage();
}

personalizationToggle.addEventListener('change', () => {
  setPersonalization(personalizationToggle.checked);
});

const preferencesDialog = document.querySelector('#preferences-dialog');
const preferencesForm = document.querySelector('#preferences-form');
const preferenceFields = preferencesForm.elements;
const confirmPreferences = document.querySelector('#confirm-preferences');

function updateConfirmPreferences() {
  confirmPreferences.disabled = !preferenceFields.summary.value.trim();
}

preferencesForm.addEventListener('input', updateConfirmPreferences);
const preferencesEdit = document.querySelector('#preferences-edit');
const preferencesReview = document.querySelector('#preferences-review');
const sampleAcademicInformation = {
  requirements: 'MSTU 4083 — Instructional Design of Educational Technology',
  progress: 'MSTU 4000 — Core Seminar · completed',
};
const sampleProfileIntro = 'You’re interested in educational technology and aspire to become an instructional designer.';
const sampleProfileAcademic = 'Having completed your Core Seminar, you still need foundational knowledge courses, MSTU 4083, two programming courses, additional MSTU electives, breadth coursework, and an integrative project.';
const academicComposer = document.querySelector('.academic-composer');
const academicDrop = document.querySelector('#academic-drop');
const academicAttachments = document.querySelector('#academic-attachments');
const academicFiles = document.querySelector('#academic-files');
let draftFilenames = [];
let reviewedAcademic;

function renderAcademicFiles() {
  academicDrop.hidden = draftFilenames.length > 0;
  academicAttachments.hidden = draftFilenames.length === 0;
  preferenceFields.academicNotes.placeholder = draftFilenames.length
    ? 'Enter or paste additional academic information…'
    : 'Enter or paste your academic information here…';
  academicFiles.replaceChildren(...draftFilenames.map(name => {
    const row = document.createElement('li');
    const filename = document.createElement('span');
    filename.textContent = name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Remove ${name}`);
    remove.addEventListener('click', () => {
      draftFilenames = draftFilenames.filter(filename => filename !== name);
      renderAcademicFiles();
      (draftFilenames.length ? academicAttachments : academicDrop).querySelector('button').focus();
    });
    row.append(filename, remove);
    return row;
  }));
}

function addAcademicFiles(files) {
  draftFilenames = [...new Set([...draftFilenames, ...Array.from(files, file => file.name)])];
  renderAcademicFiles();
}

for (const button of academicComposer.querySelectorAll('[data-browse-academic]')) {
  button.addEventListener('click', () => preferenceFields.academicFiles.click());
}
preferenceFields.academicFiles.addEventListener('change', () => {
  addAcademicFiles(preferenceFields.academicFiles.files);
  preferenceFields.academicFiles.value = '';
});
academicComposer.addEventListener('dragover', event => {
  if (event.dataTransfer.types.includes('Files')) event.preventDefault();
});
academicComposer.addEventListener('drop', event => {
  if (!event.dataTransfer.files.length) return;
  event.preventDefault();
  addAcademicFiles(event.dataTransfer.files);
});
document.querySelector('#sample-academic').addEventListener('click', () => {
  addAcademicFiles([{ name: 'degree-requirements.pdf' }, { name: 'academic-progress.pdf' }]);
});

let reviewSummary;
let reviewedInterestsAndGoals;

function renderPreferenceSummary() {
  const summary = document.querySelector('#personal-preference-summary');
  summary.textContent = state.preferences.summary || 'Based on your confirmed academic information.';
  summary.hidden = false;
  document.querySelector('#personalization-intro').setAttribute('aria-hidden', 'true');
}

function showPreferenceStep(reviewing) {
  preferencesEdit.hidden = reviewing;
  preferencesReview.hidden = !reviewing;
  preferencesDialog.setAttribute('aria-labelledby', reviewing ? 'preferences-review-title' : 'preferences-title');
  (reviewing ? preferenceFields.summary : preferenceFields.interestsAndGoals).focus();
}

editPreferencesButton.addEventListener('click', () => {
  preferencesForm.reset();
  document.querySelector('#preferences-academic').open = false;
  preferenceFields.interestsAndGoals.value = state.preferences.interestsAndGoals;
  reviewSummary = state.preferences.summary;
  reviewedInterestsAndGoals = state.preferences.interestsAndGoals;
  preferenceFields.academicNotes.value = state.preferences.academicNotes || '';
  draftFilenames = Object.values(state.preferences.filenames);
  reviewedAcademic = {
    notes: preferenceFields.academicNotes.value,
    filenames: draftFilenames.join('\n'),
    requirements: state.preferences.requirements,
    progress: state.preferences.progress,
  };
  renderAcademicFiles();
  preferencesEdit.hidden = false;
  preferencesReview.hidden = true;
  preferencesDialog.setAttribute('aria-labelledby', 'preferences-title');
  preferencesDialog.showModal();
  showPreferenceStep(false);
});

// Keep edits to the visible profile as the source of confirmed academic data.
function splitReviewedProfile(text) {
  const sampleAcademic = text.trim().match(/(?:^|\s)Having completed your Core Seminar, you still need (.+)$/s);
  if (sampleAcademic) {
    return {
      summary: text.trim().slice(0, sampleAcademic.index).trim(),
      requirements: sampleAcademic[1],
      progress: sampleAcademicInformation.progress,
    };
  }
  const [summary, ...sections] = text.trim().split(/(?:^|\n\n)(Academic information|Completed courses)\n/);
  return {
    summary: summary.trim(),
    requirements: sections.includes('Academic information')
      ? sections[sections.indexOf('Academic information') + 1].trim()
      : '',
    progress: sections.includes('Completed courses')
      ? sections[sections.indexOf('Completed courses') + 1].trim()
      : '',
  };
}

document.querySelector('#review-preferences').addEventListener('click', () => {
  const interestsAndGoals = preferenceFields.interestsAndGoals.value.trim();
  if (interestsAndGoals !== reviewedInterestsAndGoals) {
    reviewSummary = interestsAndGoals;
    reviewedInterestsAndGoals = interestsAndGoals;
  }
  const notes = preferenceFields.academicNotes.value.trim();
  const notesChanged = notes !== reviewedAcademic.notes;
  const filesChanged = draftFilenames.join('\n') !== reviewedAcademic.filenames;
  const mockProgress = draftFilenames.some(name => /progress|transcript|audit|completed/i.test(name));
  const mockRequirements = draftFilenames.some(name => !/progress|transcript|audit|completed/i.test(name));
  const requirements = notesChanged || filesChanged
    ? [notes, mockRequirements && sampleAcademicInformation.requirements].filter(Boolean).join('\n')
    : reviewedAcademic.requirements;
  const progress = filesChanged
    ? (mockProgress ? sampleAcademicInformation.progress : '')
    : reviewedAcademic.progress;
  const sampleRequirements = sampleProfileAcademic.split('you still need ')[1];
  const usesSampleAcademic = progress === sampleAcademicInformation.progress &&
    [sampleAcademicInformation.requirements, sampleRequirements].includes(requirements);
  const usesSampleInterests = interestsAndGoals === sampleInterestsAndGoals &&
    reviewSummary === initialSampleSummary;
  preferenceFields.summary.value = usesSampleAcademic
    ? [usesSampleInterests ? sampleProfileIntro : reviewSummary, sampleProfileAcademic].filter(Boolean).join(' ')
    : [
    reviewSummary,
    requirements && `Academic information\n${requirements}`,
    progress && `Completed courses\n${progress}`,
  ].filter(Boolean).join('\n\n');
  updateConfirmPreferences();
  showPreferenceStep(true);
});

document.querySelector('#back-to-preferences').addEventListener('click', () => {
  const { summary, requirements, progress } = splitReviewedProfile(preferenceFields.summary.value);
  reviewSummary = summary;
  reviewedAcademic = {
    notes: preferenceFields.academicNotes.value.trim(),
    filenames: draftFilenames.join('\n'),
    requirements,
    progress,
  };
  showPreferenceStep(false);
});

preferencesForm.addEventListener('submit', event => event.preventDefault());
confirmPreferences.addEventListener('click', () => {
  const profile = splitReviewedProfile(preferenceFields.summary.value);
  state.preferences = {
    interestsAndGoals: preferenceFields.interestsAndGoals.value.trim(),
    ...profile,
    academicNotes: preferenceFields.academicNotes.value.trim(),
    filenames: [...draftFilenames],
  };
  renderPreferenceSummary();
  preferencesDialog.close();
  personalizationToggle.disabled = false;
  personalizationToggle.hidden = false;
  editPreferencesButton.textContent = 'Edit preferences';
  setPersonalization(true);
});


function mockRecommendations(preferences) {
  const summary = normalizeSearch(preferences.summary);
  const interestMatch = summary.includes('educational technology');
  const careerMatch = summary.includes('instructional design');
  const matches = new Map();
  if (interestMatch && !/\bMSTU\s*4001\b/i.test(preferences.progress)) {
    matches.set('S27:13422', {
      rank: 1,
      tags: ['Interest match'],
      reason: 'Explore how technology can support school improvement, connecting to your interest in educational technology.',
    });
  }
  const tags = [];
  if (interestMatch) tags.push('Interest match');
  if (careerMatch) tags.push('Career match');
  if (/\bMSTU\s*4083\b/i.test(preferences.requirements)) tags.push('Potential requirement match');
  if (tags.length && !/\bMSTU\s*4083\b/i.test(preferences.progress)) {
    const reason = careerMatch
      ? 'Practice designing learning experiences for varied learners, which fits your goal of becoming an instructional designer.'
      : interestMatch ? 'Explore how educational technology can support the design of learning experiences.'
        : 'This course appears in the requirements you confirmed.';
    matches.set('S27:12552', { rank: 2, tags, reason });
  }
  return matches;
}

function renderSuggestion({ tags, reason }) {
  const section = document.createElement('section');
  section.className = 'course-suggestion';
  section.setAttribute('aria-label', 'Why this course');
  const tagRow = document.createElement('div');
  tagRow.className = 'suggestion-tags';
  const icon = document.createElement('span');
  icon.className = 'suggestion-icon';
  icon.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 5l1.9 5.1L17 12l-5.1 1.9L10 19l-1.9-5.1L3 12l5.1-1.9L10 5zM19 3v4m-2-2h4"/></svg>';
  const tagList = document.createElement('ul');
  for (const tag of tags) {
    const item = document.createElement('li');
    item.textContent = tag;
    item.dataset.match = tag;
    tagList.append(item);
  }
  const explanation = document.createElement('p');
  explanation.textContent = reason;
  tagRow.append(icon, tagList);
  section.append(tagRow, explanation);
  return section;
}

const progressStorageKeys = { completed: 'coursecompass.completedCourses', planned: 'coursecompass.plannedCourses' };
function readProgressCourses(kind) {
  try {
    const saved = JSON.parse(localStorage.getItem(progressStorageKeys[kind]) || '[]');
    return Array.isArray(saved) ? saved.filter(item => typeof item.code === 'string' && Number.isFinite(item.credits) && item.credits >= 0) : [];
  } catch { return []; }
}
const progressCourses = { completed: readProgressCourses('completed'), planned: readProgressCourses('planned') };
const degreeCourseNames = {
  'MSTU 4000': 'Core Seminar', 'MSTU 4900': 'Integrative Project Seminar',
  'MSTU 4016': 'The History of Communication', 'MSTU 4083': 'Instructional Design of Educational Technology',
  'MSTU 4133': 'Cognition and Computers', 'MSTU 4088': 'Introduction to Learning Sciences and Educational Technology',
  'MSTU 4005': 'Equity, Ethical, and Social Issues in Educational Technology', 'MSTU 4020': 'Social and Communicative Aspects of the Internet',
  'MSTU 4504': 'Ethical Issues in Technology Design', 'MSTU 5512': 'AI and Society',
  'MSTU 4028': 'Technology and Culture', 'MSTU 5002': 'Culture, Media, and Education',
  'MSTU 4001': 'Technology and School Change', 'MSTU 4050': 'Online Schools and Online Schooling K-12',
  'MSTU 5003': 'Theory and Programming of Interactive Media I', 'MSTU 5013': 'Theory and Programming of Interactive Media II',
  'MSTU 5007': 'Development of XR and Games', 'MSTU 4039': 'Game Design Fundamentals',
  'MSTU 4040': 'Mobile Learning', 'MSTU 5000': 'Virtual, Augmented, Mixed Reality and Games as Learning Tools',
  'MSTU 5015': 'Research/Programming in Serious Games', 'MSTU 6000': 'Advanced Design of Educational Games',
};
const degreeFixedCredits = { 'MSTU 4000': 1, 'MSTU 4005': 3, 'MSTU 4050': 3, 'MSTU 5003': 3, 'MSTU 5013': 3 };
const tmlMaCatalog = {
  degreeType: 'M.A.',
  catalogYear: '2026–2027',
  minimumCredits: 32,
};
const degreePrograms = {
  media: { ...tmlMaCatalog, name: 'M.A. TML (Media, Culture & Society)' },
  learning: { ...tmlMaCatalog, name: 'M.A. TML (Design of Learning Technologies)' },
  games: { ...tmlMaCatalog, name: 'M.A. TML (Design of Games for Learning)' },
};

function matchesDegreeRequirement(item, group, listedCodes) {
  if (['Additional MSTU courses', 'Outside-program breadth'].includes(group.category)) {
    return item.category?.trim().toLowerCase() === group.category.toLowerCase();
  }
  return group.codes.includes(item.code) ||
    (group.acceptsCategory && item.category?.toLowerCase() === group.category.toLowerCase() &&
      !listedCodes.has(item.code) &&
      (group.category !== 'Additional MSTU courses' || item.code.startsWith('MSTU ')));
}

function degreeRequirementGroups() {
  const common = [
    { title: 'Required courses', description: 'Core Seminar (1 point) and Integrative Project Seminar (0 or 1 point). Complete your integrative project in the final semester while taking MSTU 4900.', target: 2, unit: 'courses', category: 'Required course', codes: ['MSTU 4000', 'MSTU 4900'] },
    { title: 'Foundational knowledge', description: 'At least 9 points across at least three of the four areas below. The listed courses are options; you do not need to take all of them.', target: 9, unit: 'credits', minAreas: 3, category: 'Foundational knowledge', codes: Object.keys(foundationalAreas) },
  ];
  const byProgram = {
    media: [{ title: 'Media, Culture & Society', description: 'MSTU 4016 is required, plus 13 additional points of MSTU courses.', target: 1, unit: 'course', category: 'Required course', codes: ['MSTU 4016'] }],
    learning: [
      { title: 'Design of Learning Technologies', description: 'MSTU 4083 is required and also counts toward foundational knowledge; take two programming courses and 10 additional points of MSTU courses.', target: 1, unit: 'course', category: 'Required course', codes: ['MSTU 4083'] },
      { title: 'Programming', description: 'Two programming courses; the following are examples, not the only possible choices.', target: 2, unit: 'courses', acceptsCategory: true, category: 'Programming', codes: ['MSTU 5003', 'MSTU 5013'] },
    ],
    games: [
      { title: 'Programming', description: '6 points selected from programming courses; the official page lists these examples and advisor-approved alternatives. Confirm the selection rule with your advisor.', target: 6, unit: 'credits', acceptsCategory: true, category: 'Programming', codes: programmingExamples },
      { title: 'Game design & development', description: '9 points from game design and development courses, plus 1–3 additional points of MSTU courses. These are options, not all individually required.', target: 9, unit: 'credits', category: 'Game design & development', codes: gameOptions },
    ],
  };
  const additionalMinimum = { media: 13, learning: 10, games: 1 }[program.value];
  return [
    ...common,
    ...byProgram[program.value],
    { title: 'Additional MSTU courses', description: program.value === 'games'
      ? 'The catalog lists 1–3 additional credits. Confirm how many you need with your advisor.'
      : 'Assign eligible MSTU courses to this category in Your courses.',
      target: additionalMinimum, unit: 'credits', acceptsCategory: true, category: 'Additional MSTU courses', codes: [] },
    { title: 'Breadth', description: 'Assign eligible Teachers College courses outside TML to Outside-program breadth in Your courses.',
      target: 6, unit: 'credits', acceptsCategory: true, category: 'Outside-program breadth', codes: [] },
  ];
}

function renderDegreeChecklist() {
  const panel = document.querySelector('#degree-checklist');
  const previousProgress = new Map([...panel.querySelectorAll('.degree-requirement-card')].map(card => [card.dataset.requirement, Number(card.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow'))]));
  const openGroups = new Set([...panel.querySelectorAll('details[open]')].map(card => card.dataset.requirement));
  const focused = document.activeElement;
  const focusedGroup = panel.contains(focused) ? focused.closest('details')?.dataset.requirement : null;
  const focusedCode = focusedGroup ? focused.dataset.courseCode : null;
  panel.replaceChildren();
  if (!program.value) { const hint = document.createElement('p'); hint.className = 'notice'; hint.textContent = 'Choose a program above to see its requirements.'; panel.append(hint); return; }
  const completed = new Map(progressCourses.completed.map(item => [item.code, item]));
  const groups = degreeRequirementGroups();
  const listedCodes = new Set(groups.flatMap(group => group.codes));
  for (const group of groups) {
    const assignedCompleted = [...completed.values()].filter(item => matchesDegreeRequirement(item, group, listedCodes));
    const matches = group.category === 'Additional MSTU courses' ? assignedCompleted.filter(item => item.code.startsWith('MSTU ')) : assignedCompleted;
    const isOpenCategory = ['Additional MSTU courses', 'Outside-program breadth'].includes(group.category);
    const plannedMatches = isOpenCategory ? progressCourses.planned.filter(item => !completed.has(item.code) && matchesDegreeRequirement(item, group, listedCodes)) : [];
    const areas = new Set(matches.map(item => foundationalAreas[item.code])).size;
    const amount = group.unit === 'credits'
      ? matches.reduce((sum, item) => sum + item.credits, 0)
      : matches.length;
    const complete = amount >= group.target && (!group.minAreas || areas >= group.minAreas);
    const card = document.createElement('details');
    card.className = 'degree-requirement-card';
    card.dataset.requirement = group.title;
    card.open = openGroups.has(group.title);

    const summary = document.createElement('summary');
    const title = document.createElement('strong');
    title.textContent = group.title;
    const description = document.createElement('span');
    description.className = 'degree-requirement-description';
    description.textContent = group.description;
    const meter = document.createElement('span');
    meter.className = 'degree-requirement-meter';
    const progress = document.createElement('span');
    progress.className = 'requirement-progress';
    progress.setAttribute('role', 'progressbar');
    progress.setAttribute('aria-label', group.title);
    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', String(group.target));
    const nextValue = Math.min(amount, group.target);
    progress.setAttribute('aria-valuenow', String(nextValue));
    const fill = document.createElement('span');
    fill.className = 'requirement-progress-fill';
    const previousValue = previousProgress.get(group.title);
    const initialValue = previousValue == null || !Number.isFinite(previousValue) ? nextValue : Math.min(previousValue, group.target);
    fill.style.width = `${initialValue / group.target * 100}%`;
    progress.append(fill);
    if (previousValue != null && previousValue !== nextValue) requestAnimationFrame(() => requestAnimationFrame(() => { if (fill.isConnected) fill.style.width = `${nextValue / group.target * 100}%`; }));
    const status = document.createElement('span');
    const gamesAdditional = program.value === 'games' && group.category === 'Additional MSTU courses';
    status.textContent = `${amount} of ${gamesAdditional ? '1–3' : group.target} ${group.unit}`
      + (group.minAreas ? ` · ${areas} areas (${group.minAreas} required)` : '')
      + (complete ? (gamesAdditional ? ' · Minimum met' : ' · Complete') : '')
      + (isOpenCategory ? ` · ${plannedMatches.filter(item => group.category !== 'Additional MSTU courses' || item.code.startsWith('MSTU ')).reduce((sum, item) => sum + item.credits, 0)} credits planned` : '');
    progress.setAttribute('aria-valuetext', status.textContent);
    meter.append(progress, status);
    summary.append(title, description, meter);
    card.append(summary);

    const entries = document.createElement('div');
    entries.className = 'degree-requirement-entries';
    const areaSections = new Map();
    for (const code of group.codes) {
      const area = group.minAreas ? foundationalAreas[code] : null;
      if (area && !areaSections.has(area)) {
        const section = document.createElement('section');
        section.className = 'degree-foundation-area';
        const heading = document.createElement('h4');
        heading.textContent = area;
        section.append(heading);
        entries.append(section);
        areaSections.set(area, section);
      }
      const label = document.createElement('label'); label.className = 'degree-check';
      const box = document.createElement('input'); box.type = 'checkbox'; box.checked = completed.has(code);
      box.dataset.courseCode = code;
      box.setAttribute('aria-label', `Mark ${code} ${degreeCourseNames[code]} as completed`);
      const text = document.createElement('span'); const courseCode = document.createElement('strong'); courseCode.textContent = code;
      text.append(courseCode, document.createTextNode(` · ${degreeCourseNames[code]}`));
      const sections = state.courses.filter(item => item.code.toUpperCase().replace(/\s+/g, ' ').trim() === code);
      const earned = completed.get(code)?.credits;
      const credits = earned != null ? { min: earned, max: earned }
        : degreeFixedCredits[code] != null ? { min: degreeFixedCredits[code], max: degreeFixedCredits[code] }
        : code === 'MSTU 4900' ? { min: 0, max: 1 }
        : sections.length ? {
          min: Math.min(...sections.map(section => section.credits.min)),
          max: Math.max(...sections.map(section => section.credits.max)),
        } : null;
      const creditLabel = document.createElement('span');
      creditLabel.className = 'degree-check-credits';
      creditLabel.textContent = credits ? formatCredits(credits) : 'Credits unavailable';
      box.addEventListener('change', () => {
        if (box.checked) {
          const catalog = sections[0];
          const fixedCredits = degreeFixedCredits[code] ?? (code === 'MSTU 4900' ? null : catalog && catalog.credits.min === catalog.credits.max ? catalog.credits.min : null);
          let credits = fixedCredits;
          if (credits === null) {
            const input = window.prompt(`How many credits did you earn for ${code}?`, '');
            if (input === null || !input.trim() || !Number.isFinite(Number(input)) || Number(input) < 0 || Number(input) > 20) { box.checked = false; document.querySelector('#checklist-status').textContent = 'Enter earned credits between 0 and 20 to add this course.'; return; }
            credits = Number(input);
          }
          progressCourses.completed.push({ code, credits, category: group.category, name: degreeCourseNames[code] });
        } else {
          progressCourses.completed = progressCourses.completed.filter(item => item.code !== code);
        }
        document.querySelector('#checklist-status').textContent = '';
        saveProgress('completed'); renderDashboard();
      });
      label.append(box, text, creditLabel);
      (areaSections.get(area) || entries).append(label);
    }
    if (isOpenCategory) {
      for (const [kind, items] of [['Completed', assignedCompleted], ['Planned', plannedMatches]]) {
        for (const entry of items) {
          const line = document.createElement('p');
          const catalog = state.courses.find(course => course.code.toUpperCase().replace(/\s+/g, ' ').trim() === entry.code);
          const name = entry.name || catalog?.title || '';
          line.textContent = `${entry.code}${name ? ` · ${name}` : ''} · ${formatCredits({ min: entry.credits, max: entry.credits })} · ${kind}`;
          entries.append(line);
          if (group.category === 'Additional MSTU courses' && !entry.code.startsWith('MSTU ')) {
            const note = document.createElement('p');
            note.textContent = 'This course is not an MSTU course and is not counted here. Confirm its eligibility with your advisor.';
            entries.append(note);
          }
        }
      }
    } else {
      for (const entry of matches.filter(item => !group.codes.includes(item.code))) {
        const line = document.createElement('p');
        line.textContent = `${entry.code} · ${formatCredits({ min: entry.credits, max: entry.credits })}`;
        entries.append(line);
      }
    }
    if (!entries.childElementCount) {
      entries.textContent = isOpenCategory ? 'No completed or planned courses assigned to this category.' : 'No completed courses assigned to this category.';
    }
    card.append(entries);
    panel.append(card);
    if (group.title === focusedGroup) {
      const nextFocus = [...entries.querySelectorAll('input')].find(box => box.dataset.courseCode === focusedCode);
      (nextFocus || summary).focus();
    }
  }
}
function saveProgress(kind) {
  try { localStorage.setItem(progressStorageKeys[kind], JSON.stringify(progressCourses[kind])); }
  catch { document.querySelector(`#${kind}-message`).textContent = 'Could not save courses for your next visit.'; }
}
function renderDegreeProgress() {
  const selected = degreePrograms[program.value];
  const content = document.querySelector('#degree-progress-content');
  const summary = document.querySelector('#progress-summary');
  const review = document.querySelector('#degree-credit-review');
  const completedSegment = document.querySelector('#degree-completed-segment');
  const plannedSegment = document.querySelector('#degree-planned-segment');
  content.classList.toggle('degree-progress-placeholder', !selected);
  document.querySelector('#degree-progress-program').textContent = selected?.name ?? 'No program selected';
  if (!selected) {
    for (const id of ['completed-credits', 'planned-credits', 'minimum-degree-credits']) {
      document.getElementById(id).textContent = '—';
    }
    completedSegment.style.width = plannedSegment.style.width = '0%';
    summary.textContent = '— of — credits completed (—%) · — more planned';
    review.hidden = true;
    return;
  }

  const groups = degreeRequirementGroups();
  const listedCodes = new Set(groups.flatMap(group => group.codes));
  const completed = new Map(progressCourses.completed.map(item => [item.code, item]));
  const planned = new Map(progressCourses.planned
    .filter(item => !completed.has(item.code)).map(item => [item.code, item]));
  const applicable = item => groups.some(group => matchesDegreeRequirement(item, group, listedCodes));
  const totalCredits = entries => [...entries.values()]
    .filter(applicable).reduce((sum, item) => sum + item.credits, 0);
  const earned = totalCredits(completed);
  const upcoming = totalCredits(planned);
  const minimum = selected.minimumCredits;
  const percent = earned / minimum * 100;
  const completedWidth = Math.min(percent, 100);
  const plannedWidth = Math.min(upcoming / minimum * 100, 100 - completedWidth);

  document.querySelector('#completed-credits').textContent = earned;
  document.querySelector('#planned-credits').textContent = upcoming;
  document.querySelector('#minimum-degree-credits').textContent = minimum;
  completedSegment.style.width = `${completedWidth}%`;
  plannedSegment.style.width = `${plannedWidth}%`;
  summary.textContent =
    `${earned} of ${minimum} credits completed (${Math.round(percent)}%) · ${upcoming} more planned`;
  review.hidden =
    [...completed.values(), ...planned.values()].every(applicable);
}

function updateCategoryPickers(options) {
  for (const kind of ['completed', 'planned']) {
    const menu = document.querySelector(`#${kind}-category-options`);
    const field = document.querySelector(`#${kind}-category`);
    const toggle = document.querySelector(`.category-toggle[aria-controls="${kind}-category-options"]`);
    menu.replaceChildren();
    if (!options.length) {
      const hint = document.createElement('p');
      hint.textContent = 'Select a program to see suggested categories, or type your own.';
      menu.append(hint);
    }
    for (const option of options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option;
      button.addEventListener('click', () => {
        field.value = option;
        menu.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        field.focus();
      });
      menu.append(button);
    }
  }
}
for (const toggle of document.querySelectorAll('.category-toggle')) {
  const menu = document.getElementById(toggle.getAttribute('aria-controls'));
  toggle.addEventListener('click', () => {
    const willOpen = menu.hidden;
    for (const other of document.querySelectorAll('.category-toggle')) {
      document.getElementById(other.getAttribute('aria-controls')).hidden = true;
      other.setAttribute('aria-expanded', 'false');
    }
    menu.hidden = !willOpen;
    toggle.setAttribute('aria-expanded', String(willOpen));
  });
}
document.addEventListener('click', event => {
  if (event.target.closest('.category-input-wrap')) return;
  for (const toggle of document.querySelectorAll('.category-toggle')) {
    document.getElementById(toggle.getAttribute('aria-controls')).hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  for (const toggle of document.querySelectorAll('.category-toggle')) {
    const menu = document.getElementById(toggle.getAttribute('aria-controls'));
    if (!menu.hidden) { menu.hidden = true; toggle.setAttribute('aria-expanded', 'false'); toggle.focus(); }
  }
});

function renderDashboard() {
  const categories = document.querySelector('#degree-categories');
  const options = program.value ? [...new Set([...degreeRequirementGroups().map(group => group.category), 'Additional MSTU courses'])] : [];
  categories.replaceChildren(...options.map(value => new Option(value, value)));
  updateCategoryPickers(options);
  const completedCodes = new Set(progressCourses.completed.map(item => item.code));
  renderDegreeProgress();
  for (const kind of ['completed', 'planned']) renderProgressTable(kind, completedCodes);
  renderDegreeChecklist();
}
function renderProgressTable(kind, completedCodes) {
  const container = document.querySelector(`#${kind}-list`);
  const entries = progressCourses[kind];
  container.replaceChildren();
  if (!entries.length) {
    const empty = document.createElement('p'); empty.className = 'notice'; empty.textContent = `No ${kind} courses added yet.`; container.append(empty); return;
  }
  const scroll = document.createElement('div'); scroll.className = 'progress-table-scroll';
  const table = document.createElement('table'); table.className = 'progress-table';
  const head = document.createElement('thead'); const headerRow = document.createElement('tr');
  for (const text of ['Category', 'Course', 'Credits', '']) {
    const cell = document.createElement('th'); cell.scope = 'col'; cell.textContent = text; headerRow.append(cell);
  }
  head.append(headerRow); table.append(head);
  const body = document.createElement('tbody');
  for (const entry of entries) {
    const row = document.createElement('tr');
    const code = entry.code.toUpperCase().replace(/\s+/g, ' ').trim();
    const course = state.courses.find(item => item.code.toUpperCase().replace(/\s+/g, ' ').trim() === code);
    const categoryCell = document.createElement('td');
    const category = document.createElement('input'); category.type = 'text'; category.setAttribute('list', 'degree-categories');
    category.setAttribute('aria-label', `Category for ${code} (${kind})`); category.placeholder = 'Choose category'; category.value = entry.category || '';
    category.addEventListener('change', () => { entry.category = category.value.trim();
      saveProgress(kind);
      renderDegreeProgress();
      renderDegreeChecklist(); });
    categoryCell.append(category); row.append(categoryCell);
    const courseCell = document.createElement('td'); courseCell.textContent = `${code}${entry.name || course?.title ? ` · ${entry.name || course.title}` : ''}`;
    if (kind === 'planned' && completedCodes.has(code)) { const note = document.createElement('small'); note.textContent = 'Already counted as completed'; courseCell.append(note); }
    row.append(courseCell);
    const creditCell = document.createElement('td'); creditCell.textContent = entry.credits; row.append(creditCell);
    const actionCell = document.createElement('td'); const remove = document.createElement('button');
    remove.type = 'button'; remove.textContent = 'Remove'; remove.setAttribute('aria-label', `Remove ${code} from ${kind} courses`);
    remove.onclick = () => { progressCourses[kind] = progressCourses[kind].filter(item => item !== entry); saveProgress(kind); renderDashboard(); };
    actionCell.append(remove); row.append(actionCell); body.append(row);
  }
  table.append(body); scroll.append(table); container.append(scroll);
}
function normalizeCourseCode(value) {
  return value.toUpperCase().trim().replace(/\s+/g, ' ').replace(/^([A-Z&]{2,6})\s*(\d{4}[A-Z]?)$/, '$1 $2');
}
for (const kind of ['completed', 'planned']) {
  const codeField = document.querySelector(`#${kind}-code`);
  const nameField = document.querySelector(`#${kind}-name`);
  const categoryField = document.querySelector(`#${kind}-category`);
  const creditsField = document.querySelector(`#${kind}-credit-input`);
  const lookupStatus = document.querySelector(`#${kind}-lookup`);
  let lastCode = '';
  let autoName = '';
  let autoCredits = '';
  let autoCategory = '';
  function lookUpCourse() {
    const code = normalizeCourseCode(codeField.value);
    if (code !== lastCode) {
      if (autoName && nameField.value === autoName) nameField.value = '';
      if (autoCredits && creditsField.value === autoCredits) creditsField.value = '';
      if (autoCategory && categoryField.value === autoCategory) categoryField.value = '';
      autoName = ''; autoCredits = ''; autoCategory = ''; lastCode = code;
    }
    lookupStatus.textContent = '';
    if (!/^[A-Z&]{2,6} \d{4}[A-Z]?$/.test(code)) return;
    if (!state.loaded) { lookupStatus.textContent = 'Course catalog is not available yet. You can enter the details manually.'; return; }
    const sections = state.courses.filter(course => normalizeCourseCode(course.code) === code);
    const names = [...new Set(sections.map(course => course.title).filter(Boolean))];
    const fallbackName = degreeCourseNames[code];
    const name = names.length === 1 ? names[0] : names.length === 0 ? fallbackName : null;
    const fixedCredits = degreeFixedCredits[code];
    const creditValues = [...new Set(sections.flatMap(course => [course.credits.min, course.credits.max]).filter(Number.isFinite))];
    const credits = fixedCredits != null ? fixedCredits : creditValues.length === 1 ? creditValues[0] : null;
    if (name && !nameField.value) { nameField.value = name; autoName = name; }
    if (credits != null && !creditsField.value) { creditsField.value = String(credits); autoCredits = String(credits); }
    const categoryMatches = program.value ? [...new Set(degreeRequirementGroups().filter(group => group.codes.includes(code)).map(group => group.category))] : [];
    if (categoryMatches.length === 1 && !categoryField.value) { categoryField.value = categoryMatches[0]; autoCategory = categoryMatches[0]; }
    if (!sections.length && !fallbackName) lookupStatus.textContent = 'Course not found in the current catalog. Enter its name and credits manually.';
    else if (names.length > 1) lookupStatus.textContent = 'Multiple course names found. Please enter the correct name and check the credits.';
    else if (credits == null) lookupStatus.textContent = 'Credits vary or are unavailable. Please enter the credits for your course.';
    else lookupStatus.textContent = 'Course details filled in. You can edit them if needed.';
    if (!program.value) lookupStatus.textContent += ' Select a program to see category suggestions.';
    else if (categoryMatches.length > 1 && !categoryField.value) lookupStatus.textContent += ' This course may fit multiple categories; please choose one.';
    else if (!categoryMatches.length && !categoryField.value) lookupStatus.textContent += ' Choose or enter a category.';
  }
  codeField.addEventListener('input', lookUpCourse);
  codeField.addEventListener('change', lookUpCourse);
  program.addEventListener('change', () => {
    if (autoCategory && categoryField.value === autoCategory) categoryField.value = '';
    autoCategory = '';
    if (codeField.value.trim()) lookUpCourse();
  });
  document.querySelector(`#add-${kind}`).addEventListener('click', () => {
    const codeInput = document.querySelector(`#${kind}-code`);
    const creditInput = document.querySelector(`#${kind}-credit-input`);
    const categoryInput = document.querySelector(`#${kind}-category`);
    const nameInput = document.querySelector(`#${kind}-name`);
    const code = normalizeCourseCode(codeInput.value);
    const credits = Number(creditInput.value);
    const message = document.querySelector(`#${kind}-message`);
    if (!/^[A-Z&]{2,6} \d{4}[A-Z]?$/.test(code) || !creditInput.value || !Number.isFinite(credits) || credits < 0 || credits > 20) { message.textContent = 'Enter a course code such as MSTU 4000 and credits between 0 and 20.'; return; }
    if (progressCourses[kind].some(item => item.code === code)) { message.textContent = `This course is already in your ${kind} list.`; return; }
    progressCourses[kind].push({code, credits, category: categoryInput.value.trim(), name: nameInput.value.trim()});
    message.textContent = `${code} added.`; saveProgress(kind);
    codeInput.value = ''; categoryInput.value = ''; nameInput.value = ''; creditInput.value = ''; lookupStatus.textContent = ''; lastCode = ''; autoName = ''; autoCredits = ''; autoCategory = ''; renderDashboard();
  });
}
const degreeProgramField = document.querySelector('#personal-program');
degreeProgramField.append(...Object.entries(degreePrograms).map(([id, degree]) => new Option(degree.name, id)));
degreeProgramField.value = program.value;
degreeProgramField.addEventListener('change', () => {
  program.value = degreeProgramField.value;
  program.dispatchEvent(new Event('change'));
});

async function initialize() {
  try {
    state.courses = await loadCourseData();
    populateFilters(state.courses);
    state.loaded = true;
    renderResults();
    renderDashboard();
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

const scheduleMenu = document.querySelector('#schedule-menu');
const scheduleMenuTrigger = scheduleMenu.querySelector('summary');
document.addEventListener('click', event => {
  if (scheduleMenu.open && !scheduleMenu.contains(event.target)) scheduleMenu.open = false;
});
scheduleMenu.addEventListener('keydown', event => {
  if (event.key === 'Escape' && scheduleMenu.open) {
    scheduleMenu.open = false;
    scheduleMenuTrigger.focus();
  }
});
scheduleMenu.addEventListener('click', event => {
  if (event.target.closest('button')) {
    scheduleMenu.open = false;
    scheduleMenuTrigger.focus();
  }
}, { capture: true });

function renderScheduleTabs() {
  const tabs = document.querySelector('#schedule-tabs');
  scheduleMenu.open = false;
  tabs.replaceChildren();
  for (const schedule of state.schedules) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = schedule.name;
    button.dataset.scheduleId = schedule.id;
    button.setAttribute('aria-pressed', String(schedule === activeSchedule()));
    button.addEventListener('click', () => switchSchedule(schedule.id));
    const tab = document.createElement('div');
    tab.className = 'schedule-tab';
    tab.append(button);
    if (schedule === activeSchedule()) {
      tab.append(scheduleMenu);
    }
    tabs.append(tab);
  }
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'new-schedule-button';
  add.textContent = '+';
  add.setAttribute('aria-label', 'New schedule');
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

function openAddCourse(course) {
  pendingCourse = course;
  document.querySelector('#add-course-name').textContent = `${course.code} · ${course.title}`;
  const schedule = activeSchedule();
  destination.replaceChildren(new Option(schedule.name, schedule.id));
  destination.disabled = true;
  creditInput.replaceChildren();
  for (let value = course.credits.min; value <= course.credits.max; value += 1) {
    creditInput.add(new Option(value, value));
  }
  document.querySelector('#choose-credits').hidden = course.credits.min === course.credits.max;
  updateAddCourseAvailability();
  addCourseDialog.showModal();
}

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
