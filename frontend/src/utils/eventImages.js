const DEFAULT_EVENT_IMAGES = {
    onlineHackathon: 'https://watforum.org/virtual-hackathon-platforms/',
    online: 'https://www.magnific.com/vectors/online-sessions',
    offline: 'https://www.vevox.com/getmedia/a46979ef-7ae7-431f-b37d-ab4caf32a42e/Artboard-1-copy-3.png'
};

export function getDefaultEventImage({ category, mode }) {
    const normalizedCategory = String(category || '').trim().toLowerCase();
    const normalizedMode = String(mode || '').trim().toLowerCase();
    if (normalizedCategory === 'hackathon' && normalizedMode === 'online') {
        return DEFAULT_EVENT_IMAGES.onlineHackathon;
    }

    return normalizedMode === 'online'
        ? DEFAULT_EVENT_IMAGES.online
        : DEFAULT_EVENT_IMAGES.offline;
}

export function getEventImage(event) {
    return event.banner_url || getDefaultEventImage(event);
}
