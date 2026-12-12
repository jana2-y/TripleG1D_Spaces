// the home page of each role
const HOME_BY_ROLE = {
    COACH: '/coach/home',
    ADMIN: '/admin/home',
    FACILITY_STAFF: '/facility/home',
};

export const homeForRole = (role) => HOME_BY_ROLE[role] ?? '/home';