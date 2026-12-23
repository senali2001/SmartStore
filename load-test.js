import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL;
const USERNAME = __ENV.TEST_USERNAME;
const PASSWORD = __ENV.TEST_PASSWORD;

export const options = {
  // Keep each VU's login cookies for later iterations, like a signed-in user.
  noCookiesReset: true,
  stages: [
    { duration: '30s', target: 5 },
    { duration: '90s', target: 5 },
    { duration: '30s', target: 10 },
    { duration: '90s', target: 10 },
    { duration: '30s', target: 15 },
    { duration: '90s', target: 15 },
    { duration: '30s', target: 20 },
    { duration: '90s', target: 20 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<5000'],
  },
};

let loggedIn = false;

export default function () {
  if (!BASE_URL || !USERNAME || !PASSWORD) {
    throw new Error('Set BASE_URL, TEST_USERNAME, and TEST_PASSWORD before running k6.');
  }

  if (!loggedIn) {
    const csrf = http.get(`${BASE_URL}/api/csrf`, { tags: { name: 'csrf' } });
    if (!check(csrf, { 'CSRF session started': (response) => response.status === 200 })) return;

    const csrfCookie = http.cookieJar().cookiesForURL(BASE_URL)['XSRF-TOKEN']?.[0];
    if (!csrfCookie) {
      console.error('CSRF endpoint returned no XSRF-TOKEN cookie.');
      sleep(10);
      return;
    }

    const login = http.post(
      `${BASE_URL}/api/login`,
      JSON.stringify({ username: USERNAME, password: PASSWORD }),
      {
        headers: {
          'Content-Type': 'application/json',
          'X-XSRF-TOKEN': decodeURIComponent(csrfCookie),
        },
        tags: { name: 'login' },
      },
    );
    if (!check(login, { 'login succeeded': (response) => response.status === 200 })) return;

    loggedIn = true;
  }

  const session = http.get(`${BASE_URL}/api/session`, { tags: { name: 'session' } });
  check(session, { 'session verified': (response) => response.status === 200 });

  const products = http.get(`${BASE_URL}/api/products`, { tags: { name: 'products' } });
  check(products, { 'products loaded': (response) => response.status === 200 });

  sleep(2);
}
