export function generateTicketNumber(branchName: string): string {
    let initials: string;

    if (branchName.includes('-')) {
        const parts = branchName.split('-');
        initials = parts.map(p => p.charAt(0)).join('');
    } else {
        initials = branchName.slice(0, 3);
    }

    const formatted = initials.charAt(0).toUpperCase() + initials.slice(1).toLowerCase();
    const now = new Date();
    const yyyymmdd = now.toISOString().slice(0, 10).replace(/-/g, '');

    return `${formatted}${yyyymmdd}`;
}