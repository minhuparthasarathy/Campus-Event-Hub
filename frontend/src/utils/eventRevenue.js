export function calculateEventRevenue(event) {
    const registrationFee = Number(event.price) || 0;
    if (String(event.type).toLowerCase() === 'free' || registrationFee <= 0) return null;

    return (parseInt(event.current_registrations, 10) || 0) * registrationFee;
}

export function formatEventRevenue(event) {
    const revenue = calculateEventRevenue(event);
    return revenue === null ? 'Free Event' : `Rs. ${revenue.toLocaleString('en-IN')}`;
}
