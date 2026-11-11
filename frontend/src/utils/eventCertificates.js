export function isCertificateProvided(event) {
    return Boolean(event?.certificate_provided ?? event?.certificate_available);
}
