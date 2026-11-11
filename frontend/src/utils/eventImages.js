const DEFAULT_EVENT_IMAGES = {
    hackathon: 'https://edison365.com/wp-content/uploads/2021/10/how-to-run-a-hackathon.webp',
    onlineHackathon: 'https://watforum.org/virtual-hackathon-platforms/',
    online: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80',
    offline: 'https://www.vevox.com/getmedia/a46979ef-7ae7-431f-b37d-ab4caf32a42e/Artboard-1-copy-3.png'
};

export function getDefaultEventImage({ category, mode }) {
    const normalizedCategory = String(category || '').trim().toLowerCase();
    const normalizedMode = String(mode || '').trim().toLowerCase();
    if (normalizedCategory === 'hackathon' && normalizedMode === 'online') {
        return DEFAULT_EVENT_IMAGES.onlineHackathon;
    }

    if (normalizedCategory === 'hackathon') {
        return DEFAULT_EVENT_IMAGES.hackathon;
    }

    return normalizedMode === 'online'
        ? DEFAULT_EVENT_IMAGES.online
        : DEFAULT_EVENT_IMAGES.offline;
}

export function getEventImage(event) {
    return event.banner_url || getDefaultEventImage(event);
}
