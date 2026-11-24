// Campus filter used by the Programs pages
export const PROGRAM_CAMPUSES = [
    { key: 'ALL', label: 'All Campuses' },
    { key: 'GIU', label: 'GIU' },
    { key: 'GUC', label: 'GUC' },
    { key: 'BERLIN', label: 'GIU Berlin' },
    { key: 'ULM', label: 'ULM Research Center' },
];

// does this program belong to the chosen campus filter?
export const matchCampus = (program, key) => {
    if (key === 'ALL') return true;
    const u = String(program.university ?? '').toUpperCase();
    if (key === 'ULM') return u.includes('ULM');
    if (key === 'BERLIN') return u.includes('BERLIN');
    if (key === 'GUC') return u.includes('GUC');
    return u.includes('GIU') && !u.includes('BERLIN');
};