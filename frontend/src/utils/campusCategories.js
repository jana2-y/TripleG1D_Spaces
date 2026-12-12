import {
    CalendarDays, Dumbbell, BookOpen, FlaskConical, Library, Users,
    Briefcase, Printer, Music,
} from 'lucide-react';

export const CAMPUSES = [
    { value: 'GIU', label: 'GIU' },
    { value: 'GUC', label: 'GUC' },
    { value: 'BERLIN', label: 'GIU Berlin' },
];

export const campusName = (v) => CAMPUSES.find((c) => c.value === v)?.label ?? v;

export const CATEGORY = {
    sport: { title: 'Sports Facilities', text: 'Courts, swimming pool, gym and more', Icon: Dumbbell },
    tutorial: { title: 'Tutorial Rooms and Labs', text: 'Tutorial rooms and learning spaces', Icon: BookOpen },
    labs: { title: 'Laboratories', text: 'Scientific and specialized laboratories', Icon: FlaskConical },
    study: { title: 'Study Rooms & Library', text: 'Quiet study rooms and library spaces', Icon: Library },
    lecture: { title: 'Lecture and Exam Halls', text: 'Lecture halls and examination spaces', Icon: Users },
    events: { title: 'Event Halls', text: 'Halls for university events and activities', Icon: CalendarDays },
    work: { title: 'Work Spaces', text: 'Study, meeting and collaborative spaces', Icon: Briefcase },
    print: { title: 'Stationery & Printing Space', text: 'Printing, copying and stationery', Icon: Printer },
    music: { title: 'Theater & Music Studio', text: 'Rehearsal, theater and recording spaces', Icon: Music },
};

export const CAMPUS_CATEGORIES = {
    GIU: ['sport', 'tutorial', 'labs', 'lecture', 'events', 'work'],
    GUC: ['sport', 'tutorial', 'labs', 'lecture', 'events', 'work', 'print', 'music'],
    BERLIN: ['sport', 'tutorial', 'lecture', 'events', 'work'],
};

// which category a facility belongs to (read from the text saved on it)
const KEYWORDS = [
    ['sport', ['table tennis', 'table_tennis', 'tabletennis']],
    ['tutorial', ['tutorial']],
    ['labs', ['laborator', 'lab']],
    ['study', ['study', 'library']],
    ['lecture', ['lecture', 'exam']],
    ['events', ['event', 'hall', 'innovation', 'conference']],
    ['work', ['work']],
    ['print', ['print', 'stationery']],
    ['music', ['theater', 'theatre', 'music', 'studio']],
    ['sport', ['sport', 'court', 'pool', 'gym', 'pitch', 'padel', 'tennis', 'basket', 'football', 'turf']],
];

export const categoryOf = (f) => {
    const raw = f?.category ?? f?.categoryName ?? f?.categoryKey ?? f?.type ?? f?.facilityType ?? f?.kind;
    const text = String(raw ?? '').toLowerCase().replace(/_/g, ' ');
    if (!text) return null;
    return KEYWORDS.find(([, words]) => words.some((w) => text.includes(w)))?.[0] ?? null;
};
// ---- sports offered on each campus (used by Add Tournament) ----
const opt = (label) => ({ value: label.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, ''), label });

export const CAMPUS_SPORTS = {
    GIU: ['Padel', 'Tennis', 'Basketball', 'Volleyball', 'Football', 'Gym', 'Swimming', 'Table Tennis'].map(opt),
    GUC: [
        'Tennis Court 1', 'Tennis Court 2 (Red Clay)', 'Tennis Court 3 (Red Clay)',
        'Handball Court 1', 'Handball Court 2', 'Basketball Court 1', 'Basketball Court 2',
        'Football Court 1', 'Football Court 2', 'Gym', 'Outdoor Track', 'Table Tennis',
    ].map(opt),
    BERLIN: ['Table Tennis Area'].map(opt),
};

// ---- exact locations an event can take place in, per campus (used by Add Event) ----
export const CAMPUS_EVENT_LOCATIONS = {
    GIU: ['Panorama', 'M.0.31', 'M.014', 'S.017', 'A.001'],
    GUC: ['H3', 'H4', 'H5'],
    BERLIN: ['Lecture Hall', 'Event Hall', 'Meeting Room'],
};

// ---- shared by the Add Facility form and the Edit Facility window ----
export const BUILDINGS = ['M', 'S', 'A', 'I', 'C', 'U'];
export const FLOORS = [
    { value: 'BASEMENT', label: 'Basement' },
    { value: '1', label: '1st floor' },
    { value: '2', label: '2nd floor' },
    { value: '3', label: '3rd floor' },
    { value: '4', label: '4th floor' },
    { value: '5', label: '5th floor' },
];
// Every campus has its own buildings, and every building has its own floors.
// Used by the Add Facility form and by the booking page (Building > Floor > Room).
export const FLOOR_LABELS = {
    BASEMENT: 'Basement',
    GROUND: 'Ground floor',
    1: '1st floor',
    2: '2nd floor',
    3: '3rd floor',
    4: '4th floor',
    5: '5th floor',
    6: '6th floor',
};

export const CAMPUS_BUILDINGS = {
    GIU: {
        M: ['BASEMENT', 'GROUND', '1', '2', '4', '5'],
        S: ['BASEMENT', 'GROUND', '2', '3', '4', '5', '6'],
        A: ['GROUND', '1', '2', '3', '4', '5'],
        I: ['BASEMENT', 'GROUND', '1', '2', '3'],
        C: ['BASEMENT', 'GROUND', '1', '2', '3'],
        U: ['BASEMENT', 'GROUND', '1', '2', '3'],
    },
    GUC: {
        A: ['GROUND', '1', '2'],
        B: ['BASEMENT', 'GROUND', '1', '2'],
        C: ['BASEMENT', 'GROUND', '1', '2'],
        D: ['BASEMENT', 'GROUND', '1', '2'],
    },
    BERLIN: { 1: ['GROUND', '1', '2', '3', '4'] },
};

// the buildings of a campus, and the floors of one of its buildings
export const buildingsOf = (campus) => Object.keys(CAMPUS_BUILDINGS[campus] ?? {});
export const floorsOf = (campus, building) =>
    (CAMPUS_BUILDINGS[campus]?.[building] ?? []).map((value) => ({ value, label: FLOOR_LABELS[value] ?? value }));

// categories where the admin picks a building and a floor first
export const HAS_BUILDING = new Set(['tutorial', 'labs', 'lecture']);
// categories that have no capacity field
export const NO_CAPACITY = new Set(['print']);
// categories that are free for users (no prices, reservations only)
export const FREE_CATEGORIES = new Set(['print']);