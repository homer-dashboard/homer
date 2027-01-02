export default function resolveUrl(url) {
  return /^:\d/.test(url) ? `//${window.location.hostname}${url}` : url;
}
