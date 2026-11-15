import { getStoredUser } from './client';

const KEY = 'tripleg1d_programs';

const read = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; }
};

// all programs (the end-user programs page will use this later)
export async function getAllPrograms() {
    return read();
}

// only the logged-in coach's programs
export async function getMyPrograms() {
    const me = getStoredUser();
    return read().filter((p) => p.coachId === (me?.id ?? me?.email ?? 'coach'));
}

export async function createProgram(data) {
    const me = getStoredUser();
    const program = {
        ...data,
        id: crypto.randomUUID(),
        coachId: me?.id ?? me?.email ?? 'coach',
        coachName: me?.fullName ?? me?.name ?? '',
        createdAt: new Date().toISOString(),
    };
    try {
        localStorage.setItem(KEY, JSON.stringify([program, ...read()]));
    } catch {
        throw new Error('Could not save the program. The picture may be too large.');
    }
    return program;
}