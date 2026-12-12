import { useEffect, useRef, useState } from 'react';
import { CircleCheck, ImagePlus, X } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { DatePicker, TimePicker } from '../../components/CoachDateTimePickers';
import { createProgram } from '../../api/programs';
import '../../styles/coach.css';

const UNIVERSITIES = [
    { value: 'GIU', label: 'GIU' },
    { value: 'GUC', label: 'GUC' },
    { value: 'BERLIN', label: 'GIU Berlin' },
    { value: 'ULM', label: 'GU in Ulm' },
];

/* ---------------- location data ---------------- */

const CATEGORY_LIST = [
    { value: 'SPORT', label: 'Sports facilities' },
    { value: 'TUTORIAL', label: 'Tutorial rooms and labs' },
    { value: 'LABS', label: 'Laboratories' },
    { value: 'LECTURE', label: 'Lecture and exam halls' },
    { value: 'EVENT', label: 'Event halls' },
    { value: 'WORKSPACES', label: 'Work spaces' },
    { value: 'THEATER', label: 'Theater and music studio' },
    { value: 'TABLE_TENNIS', label: 'Table tennis area' },
    { value: 'WORKSHOP', label: 'Workshop' },
];

const cats = (...values) => values.map((v) => CATEGORY_LIST.find((c) => c.value === v));

// which categories each university has
const UNI_CATEGORIES = {
    GIU: cats('SPORT', 'TUTORIAL', 'LABS', 'LECTURE', 'EVENT', 'WORKSPACES'),
    GUC: cats('SPORT', 'TUTORIAL', 'LABS', 'LECTURE', 'EVENT', 'WORKSPACES', 'THEATER'),
    BERLIN: cats('SPORT', 'TUTORIAL', 'LECTURE', 'EVENT', 'WORKSPACES'),
    ULM: cats('WORKSHOP'),
};

const SPORT_FACILITIES = [
    { value: 'PADDLE', label: 'Paddle' },
    { value: 'TENNIS', label: 'Tennis' },
    { value: 'BASKETBALL', label: 'Basketball' },
    { value: 'VOLLEYBALL', label: 'Volleyball' },
    { value: 'FOOTBALL', label: 'Football' },
    { value: 'GYM', label: 'Gym' },
    { value: 'SWIMMING', label: 'Swimming' },
    { value: 'TABLE_TENNIS', label: 'Table tennis' },
];

const BUILDINGS = ['A', 'M', 'S', 'U', 'I', 'C'].map((b) => ({ value: `BUILDING_${b}`, label: `Building ${b}` }));

const FLOOR = {
    BASEMENT: { value: 'BASEMENT', label: 'Basement' },
    GROUND: { value: 'GROUND', label: 'Ground floor' },
    F1: { value: 'F1', label: '1st floor' },
    F2: { value: 'F2', label: '2nd floor' },
    F3: { value: 'F3', label: '3rd floor' },
    F4: { value: 'F4', label: '4th floor' },
    F5: { value: 'F5', label: '5th floor' },
    F6: { value: 'F6', label: '6th floor' },
};

const floorList = (...keys) => keys.map((k) => FLOOR[k]);

// the floors each building has
const FLOORS_BY_BUILDING = {
    BUILDING_A: floorList('GROUND', 'F1', 'F2', 'F3', 'F4', 'F5'),
    BUILDING_M: floorList('BASEMENT', 'GROUND', 'F1', 'F2', 'F3', 'F4', 'F5'),
    BUILDING_S: floorList('BASEMENT', 'GROUND', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6'),
    BUILDING_U: floorList('GROUND', 'F1', 'F2', 'F3', 'F4'),
    BUILDING_I: floorList('GROUND', 'F1', 'F2', 'F3', 'F4'),
    BUILDING_C: floorList('GROUND', 'F1', 'F2', 'F3', 'F4'),
};

const WORKSPACE_FLOORS_A = floorList('F4', 'F5');
const WORKSPACE_ROOMS = [1, 2, 3, 4, 5].map((n) => ({ value: `R${n}`, label: `Room ${n}` }));

// rooms, in order
const ROOMS = ['TC01', 'TC02', 'TC03', 'TC04', 'TC05'].map((r) => ({ value: r, label: r }));

// laboratories: Building S (floors 4-6 only) or one of the TC labs
const LAB_FLOORS = floorList('F4', 'F5', 'F6');

const LAB_ROOMS = {
    F4: [
        { value: 'R419', label: 'Room 419 "Electric Circuits and Electronics Lab"' },
        { value: 'R420', label: 'Room 420 "Sensors and Metrology Lab"' },
    ],
    F5: [
        { value: 'R524', label: 'Room 524 "Electrotherapy Lab"' },
    ],
    F6: [
        { value: 'R635', label: 'Room 635 "Cell Culture Lab"' },
        { value: 'R625', label: 'Room 625 "Pharmaceutical Technology Lab"' },
        { value: 'R624', label: 'Room 624 "Microbiology Lab"' },
        { value: 'R621', label: 'Room 621 "Chemistry Lab"' },
        { value: 'R619', label: 'Room 619 "Preparation Room"' },
    ],
};

const LABS_FLOW = {
    label: 'Location',
    placeholder: 'Select a location',
    options: [
        { value: 'BUILDING_S', label: 'Building S' },
        { value: 'TC07', label: 'TC07 "Mechatronics"' },
        { value: 'TC09', label: 'TC09 "Autonomous Driving"' },
        { value: 'TC11', label: 'TC11 "Electric Machines"' },
        { value: 'TC12', label: 'TC12 "Engineering Projects"' },
    ],
    floors: (place) => (place === 'BUILDING_S' ? LAB_FLOORS : null),
    rooms: (place, floor) => LAB_ROOMS[floor] ?? [],
};

// lecture and exam halls: rooms for each building and floor
const hall = (code, kind) => ({ value: code, label: `${code} "${kind}"` });
const LECTURE = (code) => hall(code, 'Lecture Hall');
const EXAM = (code) => hall(code, 'Exam Hall');
const UPPER = ['F1', 'F2', 'F3', 'F4', 'F5'];

const LECTURE_ROOMS = {
    BUILDING_A: {
        GROUND: [LECTURE('A.028')],
        ...Object.fromEntries(UPPER.map((f, i) => [f, [EXAM(`A.${i + 1}01`), LECTURE(`A.${i + 1}28`)]])),
    },
    BUILDING_M: {
        BASEMENT: [EXAM('M.031'), EXAM('M.014')],
        GROUND: [LECTURE('M.105')],
        ...Object.fromEntries(UPPER.map((f, i) => [f, [LECTURE(`M.${i + 2}05`)]])),
    },
    BUILDING_S: {
        BASEMENT: [EXAM('S.016'), EXAM('S.017'), EXAM('S.006')],
        GROUND: [EXAM('S.106')],
        ...Object.fromEntries(UPPER.map((f, i) => [f, [LECTURE(`S.${i + 1}34`)]])),
    },
};

// Building S has no 6th floor for lecture halls
const LECTURE_FLOORS = {
    ...FLOORS_BY_BUILDING,
    BUILDING_S: floorList('BASEMENT', 'GROUND', 'F1', 'F2', 'F3', 'F4', 'F5'),
};

const LECTURE_FLOW = {
    label: 'Building',
    placeholder: 'Select a building',
    options: BUILDINGS,
    floors: (place) => LECTURE_FLOORS[place] ?? null,
    // buildings without their own room list keep the default rooms
    rooms: (place, floor) => LECTURE_ROOMS[place]?.[floor] ?? ROOMS,
};

const BUILDING_FLOW = {
    label: 'Building',
    placeholder: 'Select a building',
    options: BUILDINGS,
    floors: (place) => FLOORS_BY_BUILDING[place] ?? null,
};

// GIU: what comes after each category:
//   label / options  -> the second dropdown
//   floors(place)    -> list of floors for that choice, or null when there is no floor/room step
const GIU_FLOW = {
    SPORT: { label: 'Sport facility', placeholder: 'Select a sport facility', options: SPORT_FACILITIES, floors: () => null },
    TUTORIAL: BUILDING_FLOW,
    LABS: LABS_FLOW,
    LECTURE: LECTURE_FLOW,
    EVENT: {
        label: 'Event hall',
        placeholder: 'Select an event hall',
        options: [
            { value: 'PANORAMA', label: 'Panorama' },
            { value: 'M031', label: 'M.031' },
            { value: 'M014', label: 'M.014' },
            { value: 'S017', label: 'S.017' },
            { value: 'A001', label: 'A.001' },
        ],
        floors: () => null,
    },
    WORKSPACES: {
        label: 'Location',
        placeholder: 'Select a location',
        options: [
            { value: 'PANORAMA', label: 'Panorama' },
            { value: 'LIBRARY', label: 'Library' },
            { value: 'BUILDING_A', label: 'Building A' },
            { value: 'TC01', label: 'TC01' },
            { value: 'TC02', label: 'TC02' },
            { value: 'TC03', label: 'TC03 "Gerber Lab"' },
            { value: 'TC04', label: 'TC04' },
            { value: 'TC05', label: 'TC05' },
        ],
        floors: (place) => (place === 'BUILDING_A' ? WORKSPACE_FLOORS_A : null),
        rooms: () => WORKSPACE_ROOMS,
    },
};

// GIU Berlin: temporary structure until their real buildings and rooms are decided.
// One building ("Building 1") with 5 floors and 5 rooms; sports facilities depend on the university.
const PLACEHOLDER_BUILDING = [{ value: 'BUILDING_1', label: 'Building 1' }];
const PLACEHOLDER_FLOORS = floorList('GROUND', 'F1', 'F2', 'F3', 'F4');

const placeholderBuildingFlow = (extra = {}) => ({
    label: 'Building',
    placeholder: 'Select a building',
    options: PLACEHOLDER_BUILDING,
    floors: () => PLACEHOLDER_FLOORS,
    rooms: () => WORKSPACE_ROOMS,
    ...extra,
});

const placeholderFlows = (sportOptions) => {
    const building = placeholderBuildingFlow();
    return {
        SPORT: { label: 'Sport facility', placeholder: 'Select a sport facility', options: sportOptions, floors: () => null },
        TUTORIAL: building,
        LABS: building,
        // every floor has one lecture hall and one exam hall
        LECTURE: placeholderBuildingFlow({
            roomLabel: 'Hall',
            rooms: () => [
                { value: 'LECTURE_HALL', label: 'Lecture hall' },
                { value: 'EXAM_HALL', label: 'Exam hall' },
            ],
        }),
        // one event hall only: Building 1, ground floor
        EVENT: {
            label: 'Location',
            placeholder: 'Select a location',
            options: [{ value: 'BUILDING_1_GROUND', label: 'Building 1, Ground floor' }],
            floors: () => null,
        },
        // no building: the library and the PC pool
        WORKSPACES: {
            label: 'Location',
            placeholder: 'Select a location',
            options: [
                { value: 'LIBRARY', label: 'Library' },
                { value: 'PC_POOL', label: 'PC pool' },
            ],
            floors: () => null,
        },
    };
};

// GUC
const GUC_BUILDINGS = ['A', 'B', 'C', 'D'].map((b) => ({ value: `BUILDING_${b}`, label: `Building ${b}` }));

// Building A: ground, 1st, 2nd.  Buildings B, C, D: basement, ground, 1st, 2nd.
const GUC_FLOORS = {
    BUILDING_A: floorList('GROUND', 'F1', 'F2'),
    BUILDING_B: floorList('BASEMENT', 'GROUND', 'F1', 'F2'),
    BUILDING_C: floorList('BASEMENT', 'GROUND', 'F1', 'F2'),
    BUILDING_D: floorList('BASEMENT', 'GROUND', 'F1', 'F2'),
};

// tutorial rooms and labs: 8 per floor, e.g. A.001-A.004 rooms, A.005-A.008 labs.
// The digit after the dot is the floor's position in its building (A: ground = 0; B, C, D: basement = 0, ground = 1 ...)
const gucClassrooms = (place, floor) => {
    const letter = place.slice(-1);
    const digit = GUC_FLOORS[place].findIndex((f) => f.value === floor);
    return Array.from({ length: 8 }, (_, i) => {
        const code = `${letter}.${digit}${String(i + 1).padStart(2, '0')}`;
        return { value: code, label: `${code} "${i < 4 ? 'Room' : 'Lab'}"` };
    });
};

// laboratories: Building A and B only, 3 labs on every floor (ground = P.01-P.03, 1st = P.11-P.13, 2nd = P.21-P.23)
const GUC_LAB_FLOOR_DIGIT = { BASEMENT: 'B', GROUND: '0', F1: '1', F2: '2' };
const gucLabs = (place, floor) =>
    [1, 2, 3].map((n) => {
        const code = `P.${GUC_LAB_FLOOR_DIGIT[floor]}${n}`;
        return { value: code, label: code };
    });

// lecture and exam halls: exam halls H1-H5 are chosen directly, the lecture halls depend on the building (then the floor)
const hallOptions = (codes, kind) => codes.map((c) => ({ value: c, label: kind ? `${c} "${kind}"` : c }));
const GUC_EXAM_HALLS = hallOptions(['H1', 'H2', 'H3', 'H4', 'H5'], 'Exam Hall');
const GUC_LECTURE_HALLS = {
    BUILDING_A: hallOptions(['H20', 'H21', 'H23'], 'Lecture Hall'),
    BUILDING_B: hallOptions(['H1', 'H6'], 'Lecture Hall'),
    BUILDING_C: hallOptions(['H15', 'H10', 'H8', 'H12'], 'Lecture Hall'),
    BUILDING_D: hallOptions(['H16', 'H17', 'H18', 'H19'], 'Lecture Hall'),
};

const GUC_SPORTS = [
    { value: 'TENNIS_1', label: 'Tennis court 1' },
    { value: 'TENNIS_2', label: 'Tennis court 2 "Red Clay"' },
    { value: 'TENNIS_3', label: 'Tennis court 3 "Red Clay"' },
    { value: 'HANDBALL_1', label: 'Handball court 1' },
    { value: 'HANDBALL_2', label: 'Handball court 2' },
    { value: 'BASKETBALL_1', label: 'Basketball court 1' },
    { value: 'BASKETBALL_2', label: 'Basketball court 2' },
    { value: 'FOOTBALL_1', label: 'Football court 1' },
    { value: 'FOOTBALL_2', label: 'Football court 2' },
    { value: 'GYM', label: 'Gym' },
    { value: 'OUTDOOR_TRACK', label: 'Outdoor track' },
    { value: 'TABLE_TENNIS', label: 'Table tennis' },
];

const GUC_FLOW = {
    SPORT: { label: 'Sport facility', placeholder: 'Select a sport facility', options: GUC_SPORTS, floors: () => null },

    TUTORIAL: {
        label: 'Building',
        placeholder: 'Select a building',
        options: GUC_BUILDINGS,
        floors: (place) => GUC_FLOORS[place] ?? null,
        rooms: gucClassrooms,
    },

    LABS: {
        label: 'Building',
        placeholder: 'Select a building',
        options: GUC_BUILDINGS.filter((b) => b.value === 'BUILDING_A' || b.value === 'BUILDING_B'),
        floors: (place) => GUC_FLOORS[place] ?? null,
        rooms: gucLabs,
    },

    // exam halls and the 4 buildings are all "locations"; a building leads to its floors, then its lecture halls
    LECTURE: {
        label: 'Location',
        placeholder: 'Select a location',
        options: [...GUC_EXAM_HALLS, ...GUC_BUILDINGS],
        floors: (place) => GUC_FLOORS[place] ?? null,
        roomLabel: 'Lecture hall',
        rooms: (place) => GUC_LECTURE_HALLS[place] ?? [],
    },

    EVENT: {
        label: 'Event hall',
        placeholder: 'Select an event hall',
        options: [...hallOptions(['H1', 'H2', 'H3', 'H4', 'H5']), { value: 'PLATFORM', label: 'Platform' }],
        floors: () => null,
    },

    WORKSPACES: {
        label: 'Location',
        placeholder: 'Select a location',
        options: [{ value: 'LIBRARY', label: 'Library (C1)' }],
        floors: () => null,
    },

    THEATER: {
        label: 'Location',
        placeholder: 'Select a location',
        options: hallOptions(['H3', 'H4', 'H5']),
        floors: () => null,
    },
};

// what comes after the category, for each university.
// GU in Ulm only has "Workshop", with nothing after it.
const UNI_FLOWS = {
    GIU: GIU_FLOW,
    GUC: GUC_FLOW,
    BERLIN: placeholderFlows([{ value: 'TABLE_TENNIS_AREA', label: 'Table tennis area' }]),
    ULM: {},
};

const pad2 = (n) => String(n).padStart(2, '0');
const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const labelOf = (list, value) => list.find((x) => x.value === value)?.label ?? '';

// shrink the picture so it can be stored easily
const fileToDataUrl = (file, max = 1000) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => {
            const img = new Image();
            img.onerror = reject;
            img.onload = () => {
                const scale = Math.min(1, max / Math.max(img.width, img.height));
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.82));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });

// a labelled dropdown with a placeholder option
function Pick({ id, label, placeholder, value, onChange, options }) {
    return (
        <Field label={label} htmlFor={id}>
            <SelectInput id={id} value={value} onChange={onChange}>
                <option value="">{placeholder}</option>
                {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </SelectInput>
        </Field>
    );
}

// a fresh, empty form (used at the start and after a program is posted)
const emptyForm = () => ({
    title: '', description: '',
    sessions: '', capacity: '',
    startDate: '', endDate: '',
    days: [], startTime: '', endTime: '',
    university: '', category: '', place: '', floor: '', room: '',
    cost: '', externalCost: '',
});

export default function AddProgram() {
    const [image, setImage] = useState('');
    const [form, setForm] = useState(emptyForm);
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const [posted, setPosted] = useState(false);
    const toastTimer = useRef(null);

    useEffect(() => () => clearTimeout(toastTimer.current), []);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    // picking a start date after the current end date clears the end date
    const setStartDate = (e) => {
        const value = e.target.value;
        setForm((f) => ({ ...f, startDate: value, endDate: f.endDate && f.endDate < value ? '' : f.endDate }));
    };

    // every choice clears the choices that come after it
    const setUniversity = (e) => setForm((f) => ({ ...f, university: e.target.value, category: '', place: '', floor: '', room: '' }));
    const setCategory = (e) => setForm((f) => ({ ...f, category: e.target.value, place: '', floor: '', room: '' }));
    const setPlace = (e) => setForm((f) => ({ ...f, place: e.target.value, floor: '', room: '' }));
    const setFloor = (e) => setForm((f) => ({ ...f, floor: e.target.value, room: '' }));

    const categories = UNI_CATEGORIES[form.university] ?? [];
    // GIU Berlin and GU in Ulm use euros, the others use EGP
    const currency = form.university === 'BERLIN' || form.university === 'ULM' ? 'EUR' : 'EGP';
    const flow = UNI_FLOWS[form.university]?.[form.category];
    const floors = flow && form.place ? flow.floors(form.place) : null;
    const rooms = flow?.rooms && form.place ? flow.rooms(form.place, form.floor) : ROOMS;
    // some choices lead straight to a room list, with no floor step (e.g. GUC lecture halls)
    const direct = flow?.direct && form.place ? flow.direct(form.place) : null;
    const hasRoom = Boolean(floors || direct);
    const roomOptions = direct ?? rooms;
    const roomName = (flow?.roomLabel ?? 'Room').toLowerCase();
    const article = /^[aeiou]/.test(roomName) ? 'an' : 'a';

    const toggleDay = (d) =>
        setForm((f) => ({
            ...f,
            days: f.days.includes(d) ? f.days.filter((x) => x !== d) : DAYS.filter((x) => x === d || f.days.includes(x)),
        }));

    const pickImage = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) return setError('Please choose an image file.');
        try {
            setImage(await fileToDataUrl(file));
            setError(null);
        } catch {
            setError('Could not read that image. Try another one.');
        }
    };

    const submit = async (e) => {
        e.preventDefault();
        setError(null);

        if (!form.university) return setError('Please choose a university.');
        if (!form.category) return setError('Please choose a category.');
        if (flow && !form.place) return setError(`Please choose a ${flow.label.toLowerCase()}.`);
        if (floors && !form.floor) return setError('Please choose a floor.');
        if (hasRoom && !form.room) return setError(`Please choose ${article} ${roomName}.`);
        if (!image) return setError('Please add a program picture.');
        if (!form.startDate) return setError('Please choose a start date.');
        if (form.startDate < todayISO()) return setError('The start date cannot be in the past.');
        if (!form.endDate) return setError('Please choose an end date.');
        if (form.days.length === 0) return setError('Please choose at least one day.');
        if (!form.startTime) return setError('Please choose a start time.');
        if (!form.endTime) return setError('Please choose an end time.');
        if (form.endDate < form.startDate) return setError('The end date must be after the start date.');
        if (form.endTime <= form.startTime) return setError('The end time must be after the start time.');
        if (Number(form.sessions) < 1) return setError('Sessions must be at least 1.');
        if (Number(form.capacity) < 1) return setError('Capacity must be at least 1.');
        if (Number(form.cost) < 0) return setError('The student and staff cost cannot be negative.');
        if (Number(form.externalCost) < 0) return setError('The external user cost cannot be negative.');

        const categoryLabel = labelOf(CATEGORY_LIST, form.category);
        const placeLabel = flow ? labelOf(flow.options, form.place) : '';
        // text shown as the location on the schedule / details pages
        const whereLabel = flow ? placeLabel : categoryLabel;

        setBusy(true);
        try {
            await createProgram({
                image,
                title: form.title.trim(),
                description: form.description.trim(),
                sessions: Number(form.sessions),
                capacity: Number(form.capacity),
                startDate: form.startDate,
                endDate: form.endDate,
                daysPerWeek: form.days.length,
                days: form.days,
                startTime: form.startTime,
                endTime: form.endTime,
                university: form.university,
                category: form.category,
                categoryLabel,
                where: form.place || form.category,
                whereLabel,
                floor: floors ? labelOf(floors, form.floor) : '',
                room: hasRoom ? labelOf(roomOptions, form.room) : '',
                cost: Number(form.cost),
                externalCost: Number(form.externalCost),
                currency,
            });

            // stay on this page: clear the whole form and show a message for 4 seconds
            setForm(emptyForm());
            setImage('');
            setBusy(false);
            setPosted(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            clearTimeout(toastTimer.current);
            toastTimer.current = setTimeout(() => setPosted(false), 4000);
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    return (
        <div className="coach">
            <Header homePath="/coach/home" />

            {posted && (
                <div className="coach-toast" role="status">
                    <CircleCheck size={18} /> Program posted successfully.
                </div>
            )}

            <main className="container coach__main">
                <header className="coach__head">
                    <h1>Add program</h1>
                    <p>Fill in the details. Once you post it, students will see it on the programs page.</p>
                </header>

                <form className="coach-form" onSubmit={submit}>
                    {/* ----- location ----- */}
                    <section className="coach-card">
                        <h2>Location</h2>
                        <div className="coach-grid">
                            <Pick
                                id="p-uni" label="University" placeholder="Select a university"
                                value={form.university} onChange={setUniversity} options={UNIVERSITIES}
                            />

                            {form.university && (
                                <Pick
                                    id="p-cat" label="Category" placeholder="Select a category"
                                    value={form.category} onChange={setCategory} options={categories}
                                />
                            )}

                            {flow && (
                                <Pick
                                    id="p-place" label={flow.label} placeholder={flow.placeholder}
                                    value={form.place} onChange={setPlace} options={flow.options}
                                />
                            )}

                            {floors && (
                                <Pick
                                    id="p-floor" label="Floor" placeholder="Select a floor"
                                    value={form.floor} onChange={setFloor} options={floors}
                                />
                            )}

                            {(direct || (floors && form.floor)) && (
                                <Pick
                                    id="p-room" label={flow.roomLabel ?? 'Room'} placeholder={`Select ${article} ${roomName}`}
                                    value={form.room} onChange={set('room')} options={roomOptions}
                                />
                            )}
                        </div>
                    </section>

                    {/* ----- picture ----- */}
                    <section className="coach-card">
                        <h2>Program picture</h2>
                        {image ? (
                            <div className="coach-upload coach-upload--filled" style={{ backgroundImage: `url(${image})` }}>
                                <button type="button" className="coach-upload__remove" onClick={() => setImage('')} aria-label="Remove picture">
                                    <X size={16} />
                                </button>
                            </div>
                        ) : (
                            <label className="coach-upload">
                                <ImagePlus size={30} strokeWidth={1.6} />
                                <strong>Click to upload a picture</strong>
                                <span>JPG or PNG</span>
                                <input type="file" accept="image/*" onChange={pickImage} hidden />
                            </label>
                        )}
                    </section>

                    {/* ----- basics ----- */}
                    <section className="coach-card">
                        <h2>Basics</h2>
                        <div className="coach-grid">
                            <div className="coach-span">
                                <Field label="Program title" htmlFor="p-title">
                                    <TextInput id="p-title" required value={form.title} onChange={set('title')} />
                                </Field>
                            </div>

                            <div className="coach-span">
                                <Field label="Description" htmlFor="p-desc">
                                    <textarea id="p-desc" className="auth-input coach-textarea" required rows={4}
                                        value={form.description} onChange={set('description')} />
                                </Field>
                            </div>

                            <Field label={`Cost for student and staff (${currency})`} htmlFor="p-cost">
                                <TextInput id="p-cost" type="number" min="0" step="0.01" required
                                    value={form.cost} onChange={set('cost')} />
                            </Field>

                            <Field label={`Cost for external user (${currency})`} htmlFor="p-ext-cost">
                                <TextInput id="p-ext-cost" type="number" min="0" step="0.01" required
                                    value={form.externalCost} onChange={set('externalCost')} />
                            </Field>

                            <Field label="Number of sessions" htmlFor="p-sessions">
                                <TextInput id="p-sessions" type="number" min="1" required
                                    value={form.sessions} onChange={set('sessions')} />
                            </Field>

                            <Field label="Capacity (students)" htmlFor="p-cap">
                                <TextInput id="p-cap" type="number" min="1" required
                                    value={form.capacity} onChange={set('capacity')} />
                            </Field>
                        </div>
                    </section>

                    {/* ----- schedule ----- */}
                    <section className="coach-card">
                        <h2>Schedule</h2>
                        <div className="coach-grid">
                            <Field label="Start date" htmlFor="p-start">
                                <DatePicker id="p-start" min={todayISO()} value={form.startDate} onChange={setStartDate} />
                            </Field>

                            <Field label="End date" htmlFor="p-end">
                                <DatePicker id="p-end" min={form.startDate || todayISO()}
                                    value={form.endDate} onChange={set('endDate')} />
                            </Field>

                            <div className="coach-span">
                                <div className="auth-field">
                                    <label>
                                        Days of the week
                                        <span className="coach-hint"> · {form.days.length} {form.days.length === 1 ? 'day' : 'days'} per week</span>
                                    </label>
                                    <div className="day-chips">
                                        {DAYS.map((d) => (
                                            <button
                                                key={d}
                                                type="button"
                                                className={`day-chip${form.days.includes(d) ? ' day-chip--on' : ''}`}
                                                aria-pressed={form.days.includes(d)}
                                                onClick={() => toggleDay(d)}
                                            >
                                                {d}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <Field label="Start time" htmlFor="p-st">
                                <TimePicker id="p-st" value={form.startTime} onChange={set('startTime')} />
                            </Field>

                            <Field label="End time" htmlFor="p-et">
                                <TimePicker id="p-et" value={form.endTime} onChange={set('endTime')} />
                            </Field>
                        </div>
                    </section>

                    {error && <p className="auth__error" role="alert">{error}</p>}

                    <button type="submit" className="auth__submit coach-post" disabled={busy}>
                        {busy ? 'Posting…' : 'Post program'}
                    </button>
                </form>
            </main>

            <Footer />
        </div>
    );
}