import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));

function loadEnvironmentFile(filePath) {
    let contents;
    try {
        contents = readFileSync(filePath, 'utf8');
    } catch (error) {
        if (error.code === 'ENOENT') return;
        throw error;
    }

    contents.split(/\r?\n/).forEach((line) => {
        const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
        if (!match || match[1] in process.env) return;

        let value = match[2];
        if ((value.startsWith('"') && value.endsWith('"'))
            || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        } else {
            value = value.replace(/\s+#.*$/, '');
        }
        process.env[match[1]] = value;
    });
}

[
    resolve(scriptDirectory, '..', '.env'),
    resolve(scriptDirectory, '..', 'frontend', '.env'),
    resolve(scriptDirectory, '..', 'frontend', '.env.local')
].forEach(loadEnvironmentFile);

const DEFAULT_EVENT_IMAGES = {
    onlineHackathon: 'https://watforum.org/virtual-hackathon-platforms/',
    onlineSession: 'https://www.magnific.com/vectors/online-sessions',
    offlineSession: 'https://www.vevox.com/getmedia/a46979ef-7ae7-431f-b37d-ab4caf32a42e/Artboard-1-copy-3.png'
};

const eventTemplates = [
    { title: 'Campus CodeSprint: Sustainable Tech', category: 'Hackathon', mode: 'online', price: 0, certificate: true, day: 1, start: '09:00', end: '17:00', venue: 'Online', capacity: 120, club: 'Coding Club' },
    { title: 'React Essentials Workshop', category: 'Workshop', mode: 'online', price: 150, certificate: true, day: 2, start: '10:00', end: '13:00', venue: 'Online', capacity: 80, club: 'Web Development Club' },
    { title: 'Building Better Student Startups', category: 'Tech Talk', mode: 'offline', price: 0, certificate: false, day: 3, start: '14:00', end: '15:30', venue: 'Seminar Hall A', capacity: 100, club: 'Entrepreneurship Cell' },
    { title: 'Campus Cultural Showcase', category: 'Cultural', mode: 'offline', price: 100, certificate: false, day: 4, start: '17:00', end: '20:00', venue: 'Open-Air Auditorium', capacity: 300, club: 'Fine Arts Society' },
    { title: 'Inter-Department Badminton Cup', category: 'Sports', mode: 'offline', price: 50, certificate: true, day: 5, start: '08:00', end: '12:00', venue: 'Indoor Sports Complex', capacity: 64, club: 'Sports Council' },
    { title: 'AI for Everyday Campus Life', category: 'Workshop', mode: 'online', price: 0, certificate: true, day: 6, start: '11:00', end: '13:00', venue: 'Online', capacity: 90, club: 'AI Society' },
    { title: 'Open Source Spring Hackathon', category: 'Hackathon', mode: 'offline', price: 250, certificate: true, day: 7, start: '09:00', end: '18:00', venue: 'Innovation Lab', capacity: 150, club: 'Open Source Community' },
    { title: 'Designing Accessible Digital Products', category: 'Tech Talk', mode: 'online', price: 0, certificate: false, day: 8, start: '16:00', end: '17:30', venue: 'Online', capacity: 110, club: 'Design Collective' },
    { title: 'Photography Walk: Campus Stories', category: 'Cultural', mode: 'offline', price: 0, certificate: false, day: 9, start: '07:00', end: '10:00', venue: 'Main Campus Gate', capacity: 35, club: 'Photography Club' },
    { title: 'Beginner-Friendly Futsal Meetup', category: 'Sports', mode: 'offline', price: 30, certificate: false, day: 10, start: '16:00', end: '18:00', venue: 'North Field', capacity: 40, club: 'Football Club' },
    { title: 'Git and GitHub in Practice', category: 'Workshop', mode: 'offline', price: 75, certificate: true, day: 11, start: '13:00', end: '16:00', venue: 'Computer Lab 2', capacity: 55, club: 'Coding Club' },
    { title: 'HealthTech Innovation Challenge', category: 'Hackathon', mode: 'online', price: 0, certificate: true, day: 12, start: '10:00', end: '18:00', venue: 'Online', capacity: 180, club: 'Biomedical Engineering Society' },
    { title: 'Careers in Cloud Engineering', category: 'Tech Talk', mode: 'offline', price: 0, certificate: true, day: 13, start: '15:00', end: '16:30', venue: 'Auditorium B', capacity: 140, club: 'Cloud Computing Club' },
    { title: 'Acoustic Evening on the Quad', category: 'Cultural', mode: 'offline', price: 80, certificate: false, day: 14, start: '18:00', end: '21:00', venue: 'Central Quad', capacity: 250, club: 'Music Society' },
    { title: 'Campus 5K Fun Run', category: 'Sports', mode: 'offline', price: 100, certificate: true, day: 15, start: '06:30', end: '09:00', venue: 'Campus Track', capacity: 200, club: 'Athletics Club' },
    { title: 'Data Visualization with Python', category: 'Workshop', mode: 'online', price: 200, certificate: true, day: 16, start: '10:00', end: '13:00', venue: 'Online', capacity: 75, club: 'Data Science Society' },
    { title: 'FinTech for Good Hackathon', category: 'Hackathon', mode: 'offline', price: 150, certificate: true, day: 17, start: '09:30', end: '18:30', venue: 'Startup Studio', capacity: 100, club: 'FinTech Society' },
    { title: 'Responsible AI: From Research to Product', category: 'Tech Talk', mode: 'online', price: 0, certificate: false, day: 18, start: '14:00', end: '15:30', venue: 'Online', capacity: 130, club: 'AI Society' },
    { title: 'Student Theatre: New Voices', category: 'Cultural', mode: 'offline', price: 60, certificate: false, day: 19, start: '18:30', end: '20:30', venue: 'Black Box Theatre', capacity: 120, club: 'Drama Society' },
    { title: 'Table Tennis Doubles Challenge', category: 'Sports', mode: 'offline', price: 40, certificate: true, day: 20, start: '10:00', end: '14:00', venue: 'Recreation Center', capacity: 48, club: 'Table Tennis Club' },
    { title: 'Modern CSS Layouts Lab', category: 'Workshop', mode: 'offline', price: 0, certificate: true, day: 21, start: '13:30', end: '16:00', venue: 'Design Lab 1', capacity: 45, club: 'Web Development Club' },
    { title: 'Green Campus Innovation Hack', category: 'Hackathon', mode: 'online', price: 100, certificate: true, day: 22, start: '09:00', end: '17:00', venue: 'Online', capacity: 160, club: 'Environment Club' },
    { title: 'Cybersecurity: A Student Perspective', category: 'Tech Talk', mode: 'offline', price: 0, certificate: true, day: 23, start: '11:00', end: '12:30', venue: 'Lecture Theatre 4', capacity: 90, club: 'Cybersecurity Club' },
    { title: 'International Food and Culture Fair', category: 'Cultural', mode: 'offline', price: 120, certificate: false, day: 24, start: '12:00', end: '17:00', venue: 'Student Center Courtyard', capacity: 350, club: 'International Students Association' },
    { title: 'Volleyball Mixed Teams Meetup', category: 'Sports', mode: 'offline', price: 0, certificate: false, day: 26, start: '15:00', end: '18:00', venue: 'South Volleyball Courts', capacity: 60, club: 'Volleyball Club' },
    { title: 'Product Thinking for Engineers', category: 'Workshop', mode: 'online', price: 175, certificate: true, day: 29, start: '15:00', end: '17:00', venue: 'Online', capacity: 85, club: 'Product Community' }
];

function dateAfterDays(days) {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() + days);
    return date;
}

function getDefaultEventImage(category, mode) {
    if (mode === 'online' && category === 'Hackathon') {
        return DEFAULT_EVENT_IMAGES.onlineHackathon;
    }
    return mode === 'online'
        ? DEFAULT_EVENT_IMAGES.onlineSession
        : DEFAULT_EVENT_IMAGES.offlineSession;
}

async function requestSupabase(supabaseUrl, serviceRoleKey, resource, options = {}) {
    const response = await fetch(new URL(resource, `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/`), {
        method: options.method || 'GET',
        headers: {
            apikey: serviceRoleKey,
            Authorization: `Bearer ${serviceRoleKey}`,
            Accept: 'application/json',
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
            ...(options.prefer ? { Prefer: options.prefer } : {})
        },
        ...(options.body ? { body: JSON.stringify(options.body) } : {})
    });

    if (!response.ok) {
        const responseBody = await response.text();
        throw new Error(`Supabase request failed (${response.status}): ${responseBody || response.statusText}`);
    }

    if (response.status === 204) return null;
    const responseBody = await response.text();
    return responseBody ? JSON.parse(responseBody) : null;
}

async function seedEvents() {
    const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) {
        throw new Error(
            'Set SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY before running this script.'
        );
    }

    let parsedUrl;
    try {
        parsedUrl = new URL(supabaseUrl);
    } catch {
        throw new Error('SUPABASE_URL must be a valid absolute URL.');
    }
    const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(parsedUrl.hostname);
    if (parsedUrl.protocol !== 'https:' && !isLoopback) {
        throw new Error('SUPABASE_URL must use HTTPS except when connecting to localhost.');
    }

    const profileParams = new URLSearchParams({
        select: 'id,name',
        role: 'eq.organiser',
        limit: '1'
    });
    const organisers = await requestSupabase(
        supabaseUrl,
        serviceRoleKey,
        `profiles?${profileParams.toString()}`
    );
    const organiser = organisers?.[0];
    if (!organiser?.id) {
        throw new Error('No organiser profile was found. Create an organiser account before seeding events.');
    }

    const titleFilter = `in.(${eventTemplates.map(({ title }) => `"${title}"`).join(',')})`;
    const existingParams = new URLSearchParams({ select: 'title', title: titleFilter });
    const existingEvents = await requestSupabase(
        supabaseUrl,
        serviceRoleKey,
        `events?${existingParams.toString()}`
    );
    const existingTitles = new Set((existingEvents || []).map(({ title }) => title));
    const eventsToInsert = eventTemplates
        .filter(({ title }) => !existingTitles.has(title))
        .map((template) => {
            const eventDate = dateAfterDays(template.day + 4);
            const deadline = dateAfterDays(template.day);
            deadline.setUTCHours(23, 59, 0, 0);
            const certificateProvided = template.certificate;

            return {
                title: template.title,
                description: `${template.title} brings students together for a practical, welcoming campus experience. Meet peers, learn from one another, and take part in an activity organized by ${template.club}.`,
                category: template.category,
                organiser_id: organiser.id,
                organiser_name: organiser.name || 'Campus Event Organizer',
                clubs: template.club,
                date: eventDate.toISOString().slice(0, 10),
                start_time: template.start,
                end_time: template.end,
                mode: template.mode,
                venue: template.venue,
                max_participants: template.capacity,
                registration_deadline: deadline.toISOString(),
                contact_email: 'events@campus.example',
                contact_phone: '9876543210',
                banner_url: getDefaultEventImage(template.category, template.mode),
                type: template.price === 0 ? 'free' : 'paid',
                price: template.price,
                certificate_provided: certificateProvided,
                certificate_available: certificateProvided
            };
        });

    if (eventsToInsert.length === 0) {
        console.info(`All ${eventTemplates.length} sample events already exist; nothing to insert.`);
        return;
    }

    await requestSupabase(supabaseUrl, serviceRoleKey, 'events', {
        method: 'POST',
        body: eventsToInsert,
        prefer: 'return=minimal'
    });

    console.info(`Inserted ${eventsToInsert.length} sample events (${existingTitles.size} already existed).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    seedEvents().catch((error) => {
        console.error(`Event seeding failed: ${error.message}`);
        process.exitCode = 1;
    });
}
