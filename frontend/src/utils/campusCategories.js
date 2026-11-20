import {
    CalendarDays, Dumbbell, BookOpen, FlaskConical, Library, Users,
    Briefcase, Printer, Music, Monitor, Trophy,
} from 'lucide-react';

export const CAMPUSES = [
    { value: 'GIU', label: 'GIU' },
    { value: 'GUC', label: 'GUC' },
    { value: 'BERLIN', label: 'GIU Berlin' },
];

export const campusName = (v) => CAMPUSES.find((c) => c.value === v)?.label ?? v;

export const CATEGORY = {
    sport: { title: 'Sport Facilities', text: 'Courts, swimming pool, gym and more', Icon: Dumbbell },
    tutorial: { title: 'Tutorial Rooms and Labs', text: 'Tutorial rooms and learning spaces', Icon: BookOpen },
    labs: { title: 'Laboratories', text: 'Scientific and specialized laboratories', Icon: FlaskConical },
    study: { title: 'Study Rooms & Library', text: 'Quiet study rooms and library spaces', Icon: Library },
    lecture: { title: 'Lecture and Exam Halls', text: 'Lecture halls and examination spaces', Icon: Users },
    events: { title: 'Event Halls', text: 'Halls for university events and activities', Icon: CalendarDays },
    work: { title: 'Work Spaces', text: 'Study, meeting and collaborative spaces', Icon: Briefcase },
    print: { title: 'Stationery & Printing Space', text: 'Printing, copying and stationery', Icon: Printer },
    music: { title: 'Theater & Music Studio', text: 'Rehearsal, theater and recording spaces', Icon: Music },
    tabletennis: { title: 'Table Tennis Area', text: 'Table tennis tables and play area', Icon: Trophy },
    pcpool: { title: 'PC Pool', text: 'Computer lab workstations', Icon: Monitor },
};

export const CAMPUS_CATEGORIES = {
    GIU: ['sport', 'tutorial', 'labs', 'study', 'lecture', 'events', 'work'],
    GUC: ['sport', 'tutorial', 'labs', 'lecture', 'events', 'work', 'print', 'music'],
    BERLIN: ['tabletennis', 'tutorial', 'lecture', 'events', 'work', 'pcpool'],
};

// which category a facility belongs to (read from the text saved on it)
const KEYWORDS = [
    ['tabletennis', ['table tennis', 'table_tennis', 'tabletennis']],
    ['pcpool', ['pc pool', 'pc_pool', 'pcpool']],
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