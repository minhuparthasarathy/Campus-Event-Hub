export function isPaidEvent(event) {
    return Boolean(event && event.type === 'paid' && Number(event.price) > 0);
}

export function calculateEventRevenue(event) {
    if (!isPaidEvent(event)) return 0;
    const price = Number(event.price) || 0;
    const registrationsCount = Math.max(0, Number(event.current_registrations) || 0);
    return Number((price * registrationsCount).toFixed(2));
}

export function formatRupees(amount) {
    const value = Number(amount) || 0;
    return `Rs. ${value.toLocaleString('en-IN', {
        minimumFractionDigits: value % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2
    })}`;
}

export function formatEventPrice(event) {
    if (!isPaidEvent(event)) return 'Free';
    return formatRupees(event.price);
}

export function formatEventRevenue(event) {
    if (!isPaidEvent(event)) return 'Free Event';
    return formatRupees(calculateEventRevenue(event));
}
